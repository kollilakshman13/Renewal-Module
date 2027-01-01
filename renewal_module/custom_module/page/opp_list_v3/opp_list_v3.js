frappe.pages['opp-list-v3'].on_page_load = function (wrapper) {
	$("body").attr("data-route", "opp-list-v3");
	frappe.opp_list_v3_page = new opplistv3page(wrapper);
};

frappe.pages['opp-list-v3'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "opp-list-v3");
	ensureopplistv3Assets();
	bindopplistv3ModalCloseHandlers();
	bindopplistv3RouterHandler();

	const ensureSupportLayoutLoaded = (cb) => {
		const themeCss = "/assets/renewal_module/css/issue_themes/support_theme2.css";
		const layoutJs = "/assets/renewal_module/js/issue_themes/support_layout2.js";
		if (typeof loadSupportLayout === "function" && window._olv3SupportThemeLoaded) return cb();
		frappe.require([themeCss, layoutJs], () => {
			window._olv3SupportThemeLoaded = true;
			setTimeout(cb, 10);
		});
	};

	ensureSupportLayoutLoaded(() => {
		const $existingContent = $("#support-page-content");
		if (
			$("#support-layout-root").length &&
			$existingContent.length &&
			$existingContent.find(".olv3").length &&
			frappe.opp_list_v3_page &&
			frappe.opp_list_v3_page.wrapper === pageWrapper
		) {
			$("#support-layout-root").show();
			frappe.opp_list_v3_page.$content = $existingContent;
			frappe.opp_list_v3_page.setActiveSidebar();
			frappe.opp_list_v3_page.load();
			return;
		}
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.opp_list_v3_page || frappe.opp_list_v3_page.wrapper !== pageWrapper) {
				frappe.opp_list_v3_page = new opplistv3page(pageWrapper);
			}
			frappe.opp_list_v3_page.render();
		});
	});
};

function ensureopplistv3Assets() {
	if (!document.querySelector('link[data-opp-list-v3-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-opp-list-v3-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-opp-list-v3-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-opp-list-v3-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

// Plain text (with newlines) -> HTML the Quill editor keeps line breaks for.
function olv3ToEditorHtml(str) {
	if (!str) return '';
	const s = String(str);
	if (/<[a-z][\s\S]*>/i.test(s)) return s; // already HTML
	return s.split(/\n/).map(l => `<p>${frappe.utils.escape_html(l) || '<br>'}</p>`).join('');
}

// Mounts Frappe's Text Editor (Quill, with table support) into $parent.
// Returns { control, get(), set(html), text() }.
function olv3MountDescEditor($parent, value, onChange) {
	$parent.empty();
	const control = frappe.ui.form.make_control({
		parent: $parent[0],
		df: {
			fieldtype: "Text Editor",
			fieldname: "olv3_item_description",
			placeholder: __("Item description…"),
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
	control.set_value(olv3ToEditorHtml(value));
	const text = () => (control.quill ? control.quill.getText().replace(/\n$/, '') : htmlToPlain(control.get_value()));
	const get = () => {
		const html = (control.quill ? control.get_input_value() : control.get_value()) || '';
		// an empty editor still returns "<p><br></p>" – store it as blank
		if (!text().trim() && !/<(table|img)\b/i.test(html)) return '';
		return html;
	};
	if (control.quill && onChange) {
		control.quill.on("text-change", () => onChange(get(), text()));
	}
	return { control, get, text, set: (html) => control.set_value(olv3ToEditorHtml(html)) };
}

function htmlToPlain(str) {
	if (!str) return '';
	let t = String(str)
		.replace(/<br\s*\/?>/gi, '\n')
		.replace(/<\/p>/gi, '\n')
		.replace(/<\/div>/gi, '\n')
		.replace(/<\/li>/gi, '\n')
		.replace(/<li[^>]*>/gi, '• ')
		.replace(/<[^>]*>/g, '')
		.replace(/&nbsp;/gi, ' ')
		.replace(/&amp;/gi, '&')
		.replace(/&lt;/gi, '<')
		.replace(/&gt;/gi, '>')
		.replace(/&quot;/gi, '"')
		.replace(/&#39;/gi, "'");
	return t.split('\n').map(l => l.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

let opplistv3ModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `opplistv3ModalCloseHandlersBound` flag.
 */
function bindopplistv3ModalCloseHandlers() {
	if (opplistv3ModalCloseHandlersBound) return;
	opplistv3ModalCloseHandlersBound = true;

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
		.off("click.opplistv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.opplistv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

let opplistv3RouterBound = false;
function bindopplistv3RouterHandler() {
	if (opplistv3RouterBound) return;
	opplistv3RouterBound = true;
	if (frappe.router && frappe.router.on) {
		frappe.router.on("change", () => {
			const route = frappe.get_route();
			if (route && route[0] === "opp-list-v3" && frappe.opp_list_v3_page) {
				frappe.opp_list_v3_page.setActiveSidebar();
				frappe.opp_list_v3_page.load();
			}
		});
	}

	$(window).off("popstate.olv3FilterSync").on("popstate.olv3FilterSync", () => {
		const route = (frappe.get_route && frappe.get_route()) || [];
		if (route[0] === "opp-list-v3" && (!route[1] || route[1] === "list")) {
			if (frappe.opp_list_v3_page) {
				frappe.opp_list_v3_page.applyUrlFilters().then(() => {
					frappe.opp_list_v3_page.renderList();
				});
			}
		}
	});
}


// Opportunity Item custom field names: change here only if yours differ
const OLV3_FIELDS = {
	buy: "spq_rate",                     // buying rate per unit
	forecast: "forecast",                // Include / Exclude
	orc: "orc",                          // check: ORC applies
	orcType: "commission_type",          // Rate / Value
	orcValue: "rate_value",              // commission value
	itemType: "opportunity_type",        // New / Renewal / Additional / Upgrade
	reqTable: "custom_business_requirements", // child table: requirement, is_met
	reqProdTable: "custom_requirement_products", // child table: requirement, item_code
	stage: "sales_stage",                // item-level sales stage
	expDate: "expected_date",            // item expected closing date
	renId: "renewal_id",                 // renewal reference
	renEnd: "custom_renewal_end_date",
	discPct: "custom_discount_percentage", // item discount %
	itemTenure: "custom_tenure",           // on Item master: Perpetual / Monthly / 1 year / 3 years
	priceList: "standard_selling",         // price list used for New items
	apprRefField: "reference_name",        // Approval Request → link to the Opportunity
	apprStatusField: "status",             // Approval Request status (Approved / Pending / Rejected)
	compNotes: "custom_competitive_notes", // Opportunity: Small Text
	winFactors: "custom_win_factors",      // Opportunity: Small Text, one factor per line
};

const OLV3_CLOSED_STAGES = ["Closed Won", "Closed Lost", "Dead"];



// Deal flow: doctype + field linking it back to the Opportunity (change if yours differ)
const OLV3_FLOW = {
	ren: ["Renewal List", "opportunity_id"],
	sq: ["Supplier Quotation", "opportunity"],
	qtn: ["Quotation", "opportunity"],
	orc: ["ORC List", "opportunity_id"],
	cof: ["Customer Order Form", "opportunity"],
};



// Legacy fallback categories
const OLV3_CROSS_FALLBACK = [
	["P", "PAM", "pam"],
	["Z", "ZTNA", "ztna"],
	["E", "Email Security", "email"],
	["B", "Backup", "backup"],
	["V", "Vulnerability Management", "vulnerab"],
];




class opplistv3page {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.editIdx = null;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
	}

	canWrite(doc) {
		const d = doc || this.doc;
		if (!d) return false;
		if (d._can_write !== undefined) {
			return Boolean(d._can_write);
		}
		return true;
	}

	canShare(doc) {
		const d = doc || this.doc;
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
			if ($content.find(".olv3").length) {
				this.$content = $content;
				this.setActiveSidebar();
				this.load();
				return;
			}
			$content.empty().append(frappe.render_template("opp_list_v3", {}));
			this.$content = $content;
			this._lastLoadedRouteKey = null;
			this._lastLoadTime = 0;
			this.setActiveSidebar();
			this.setupResponsiveObserver();
			this.initEllipsisTooltips();
			this.load();
		};
		waitForContent();
	}

	setupResponsiveObserver() {
		if (this.resizeObserver) {
			try { this.resizeObserver.disconnect(); } catch (e) { }
		}
		const $root = this.$content.find(".olv3");
		if (!$root.length) return;

		const updateSize = (w) => {
			const width = w || $root.width() || $(window).width() || 1200;
			let mode = "desktop";
			if (width < 768) {
				mode = "mobile";
			} else if (width < 1100) {
				mode = "tablet";
			}
			$root.attr("data-win-mode", mode);
			$root.toggleClass("olv3-win-mobile", mode === "mobile");
			$root.toggleClass("olv3-win-tablet", mode === "tablet");
			$root.toggleClass("olv3-win-desktop", mode === "desktop");
			if (this.centerActiveStage) {
				this.centerActiveStage(false);
			}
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

		$(window).off("resize.olv3win").on("resize.olv3win", () => updateSize());
		updateSize();
	}

	initEllipsisTooltips() {
		$("#olv3-ellipsis-tooltip").remove();
		$(document).off(".olv3_tip");
		$(window).off(".olv3_tip");

		const $tip = $(`<div id="olv3-ellipsis-tooltip" style="position:fixed;display:none;background:#1e2540;color:#ffffff;font-size:11.5px;font-weight:500;padding:6px 10px;border-radius:6px;box-shadow:0 8px 24px rgba(15,23,42,0.24);z-index:999999;pointer-events:none;max-width:380px;word-break:break-word;line-height:1.45;transition:opacity 0.12s ease;"></div>`).appendTo("body");

		$(document).on("mouseenter.olv3_tip", ".olv3-table [data-full-text]", function (e) {
			const $el = $(this);
			const fullText = $el.attr("data-full-text");
			if (!fullText || !fullText.trim()) return;

			$tip.text(fullText).css({ display: "block", opacity: 0 });

			const rect = this.getBoundingClientRect();
			const tipW = $tip.outerWidth();
			const tipH = $tip.outerHeight();
			let top = rect.bottom + 6;
			let left = rect.left;

			if (left + tipW > window.innerWidth - 12) {
				left = Math.max(12, window.innerWidth - tipW - 12);
			}
			if (top + tipH > window.innerHeight - 10) {
				top = Math.max(10, rect.top - tipH - 6);
			}

			$tip.css({ top: top + "px", left: left + "px", opacity: 1 });
		}).on("mouseleave.olv3_tip", ".olv3-table [data-full-text]", function () {
			$tip.css({ display: "none", opacity: 0 });
		});

		$(window).on("scroll.olv3_tip resize.olv3_tip", () => $tip.css({ display: "none", opacity: 0 }));
		$(document).on("scroll.olv3_tip", ".olv3-table-wrap, [data-l='table']", () => $tip.css({ display: "none", opacity: 0 }));
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "opp-list-v3"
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


	getOppName() {
		const route = frappe.get_route();
		return route[1] ? decodeURIComponent(route[1]) : null;
	}

	async load(nameOverride) {
		const name = nameOverride || this.getOppName() || "list";
		if (!this.$content || !this.$content.length || !document.body.contains(this.$content[0])) return;

		// Deduplicate immediate repeat calls for the same route and query string
		const now = Date.now();
		const routeKey = name + (window.location.search || "");
		if (this._lastLoadedRouteKey === routeKey && (now - (this._lastLoadTime || 0)) < 500) {
			return;
		}
		this._lastLoadedRouteKey = routeKey;
		this._lastLoadTime = now;
		this._loadSeq = (this._loadSeq || 0) + 1;
		const loadSeq = this._loadSeq;

		const $main = this.$content.find(".olv3-main");

		if (name === "list") {
			this.$content.find(".olv3-wrap").css("display", "none");
			this.$content.find("#olv3-new-wrap").hide();
			this.$content.find("#olv3-list").show();
			if (this.updateResponsiveMode) this.updateResponsiveMode();
			await this.applyUrlFilters();
			if (loadSeq !== this._loadSeq) return;
			this.renderList();
			return;
		}

		if (name === "new") {
			this.$content.find("#olv3-list").hide();
			this.$content.find(".olv3-wrap").css("display", "none");
			this.$content.find("#olv3-new-wrap").show();
			if (this.updateResponsiveMode) this.updateResponsiveMode();
			await this.renderNewForm();
			return;
		}

		this.$content.find("#olv3-list").hide();
		this.$content.find("#olv3-new-wrap").hide();
		const $detailWrap = this.$content.find(".olv3-wrap");
		const isSameLoadedDoc = Boolean(this.doc && this.doc.name === name && $detailWrap.is(":visible"));
		$detailWrap.css("display", "grid");
		if (this.updateResponsiveMode) this.updateResponsiveMode();

		if (isSameLoadedDoc) {
			$detailWrap.removeClass("is-initial-loading").addClass("is-refreshing");
		} else {
			$detailWrap.removeClass("is-refreshing").addClass("is-initial-loading");
			this.$content.find("#olv3-hero").html(`<div class="olv3-loading"><div class="olv3-loading-spinner"></div><span>Loading ${frappe.utils.escape_html(name)}…</span></div>`);
		}
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_opportunity_detail",
				args: { name: name }
			});
			if (loadSeq !== this._loadSeq) return;
			if (res && res.message) {
				this.doc = res.message;
			} else {
				this.doc = await frappe.db.get_doc("Opportunity", name);
			}
		} catch (e) {
			try {
				this.doc = await frappe.db.get_doc("Opportunity", name);
			} catch (err) {
				if (loadSeq !== this._loadSeq) return;
				$detailWrap.removeClass("is-initial-loading is-refreshing");
				$main.html(`<div class="olv3-card olv3-empty">Opportunity ${frappe.utils.escape_html(name)} not found or no permission.</div>`);
				return;
			}
		}
		if (loadSeq !== this._loadSeq) return;
		$detailWrap.removeClass("is-initial-loading is-refreshing");
		this.renderCrumb(this.doc);
		this.renderHero(this.doc);
		this.renderKpis(this.doc);
		this.renderStage(this.doc);
		this.renderRevFin(this.doc);
		this.renderPlan(this.doc);
		this.renderItems(this.doc);
		this.renderPriceRequests(this.doc);
		this.renderHealth(this.doc);
		this.loadActivity();
		this.renderDocFlow(this.doc);
		this.renderHistory(this.doc);
		this.renderSide(this.doc);
	}

	renderCrumb(doc) {
		const $crumb = this.$content.find("#olv3-crumb");
		$crumb.html(`
			<div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
				<div style="display:flex;align-items:center;gap:6px;">
					<a href="/app/opp-list-v3" class="olv3-crumb-back" data-act="back-to-list">‹ Opportunities</a>
					<span>›</span>
					<b>${frappe.utils.escape_html(doc.name)}</b>
				</div>
				<button type="button" class="olv3-refresh-btn" data-act="refresh-detail" title="Refresh details">
					<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/></svg>
					<span>Refresh</span>
				</button>
			</div>
		`);
		$crumb.find('[data-act="back-to-list"]').on("click", (e) => {
			e.preventDefault();
			frappe.set_route("opp-list-v3");
			this.load();
		});
		$crumb.find('[data-act="refresh-detail"]').on("click", async (e) => {
			e.preventDefault();
			const $btn = $(e.currentTarget);
			$btn.addClass("is-refreshing");
			try {
				this._lastLoadedRouteKey = null;
				await this.load(doc.name);
			} finally {
				$btn.removeClass("is-refreshing");
			}
		});
	}

	renderHero(doc) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const title = doc.customer_name || doc.party_name || doc.title || doc.name;
		const ini = title.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
		const closedStages = ["Closed Won", "Closed Lost", "Dead"];
		const isClosed = closedStages.includes(doc.sales_stage) || ["Closed", "Converted"].includes(doc.status);
		const days = doc.expected_closing ? frappe.datetime.get_day_diff(doc.expected_closing, frappe.datetime.get_today()) : null;
		let closeSuffix = "";
		if (doc.expected_closing) {
			if (isClosed) {
				closeSuffix = ` (${doc.sales_stage || "Closed"})`;
			} else {
				closeSuffix = ` (${days < 0 ? Math.abs(days) + " days overdue" : days + " days"})`;
			}
		}
		// const closeTxt = doc.expected_closing
		// 	? `${frappe.datetime.str_to_user(doc.expected_closing)}${closeSuffix}`
		// 	: "Not set";
		const closeTxt = `${frappe.datetime.str_to_user(doc.expected_closing)}`|| "-";
		const ownerUid = doc.opportunity_owner || doc.owner;
		let owner = (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "—";
		if (owner === "You" || owner === __("You")) {
			owner = (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "—";
		}
		const custTarget = (doc.opportunity_from === "Customer" && doc.party_name) ? doc.party_name : (doc.party_name || doc.customer_name);
		const isCust = (doc.opportunity_from === "Customer" || !doc.opportunity_from) && Boolean(custTarget);
		const titleHtml = isCust
			? `<h2 class="olv3-hero-title"><a href="/app/customer-list/${encodeURIComponent(custTarget)}" data-act="view-cust" title="${esc(title)}" data-full-text="${esc(title)}" style="color:inherit;text-decoration:none;">${esc(title)}</a></h2>`
			: `<h2 class="olv3-hero-title" title="${esc(title)}" data-full-text="${esc(title)}">${esc(title)}</h2>`;

		const canWrite = this.canWrite(doc);
		const canEditSubject = doc.docstatus !== 2 && canWrite;
		const subject = (doc.custom_subject || doc.subject || (doc.title && doc.title !== doc.customer_name && doc.title !== doc.party_name ? doc.title : "") || "").trim();
		const subjectHtml = `
			<div class="olv3-hero-subj-slot" style="margin:2px 0 4px;">
				<div class="olv3-hero-subj-display" style="display:inline-flex;align-items:center;gap:7px;flex-wrap:wrap;">
					${subject ? `
						<span class="olv3-hero-subj-val ${canEditSubject ? 'editable' : ''}" style="cursor:${canEditSubject ? 'pointer' : 'default'};" title="${canEditSubject ? 'Click to edit subject' : esc(subject)}" data-full-text="${esc(subject)}">${esc(subject)}</span>
					` : `
						<span class="olv3-hero-subj-val ${canEditSubject ? 'editable' : ''}" style="font-style:italic;color:#94a3b8;cursor:${canEditSubject ? 'pointer' : 'default'};" title="${canEditSubject ? 'Click to add subject' : ''}">+ Add subject</span>
					`}
					${canEditSubject ? `
						<button id="olv3-edit-subj-btn" class="olv3-subj-edit-btn" title="${subject ? 'Edit subject' : 'Add subject'}" type="button">
							<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;pointer-events:none;"><path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path><path d="M13.5 6.5l4 4"></path></svg>
						</button>
					` : ""}
				</div>
				${canEditSubject ? `
					<div class="olv3-hero-subj-edit" style="display:none;align-items:center;gap:6px;margin:3px 0;flex-wrap:wrap;">
						<input type="text" id="olv3-subj-input" class="olv3-ei" value="${esc(subject)}" placeholder="Enter opportunity subject…" style="height:28px;font-size:12.5px;padding:2px 10px;width:340px;max-width:100%;border-radius:6px;border:1px solid #2563eb;outline:none;background:#fff;box-shadow:0 0 0 2px rgba(37,99,235,0.12);" />
						<button id="olv3-save-subj-btn" class="olv3-btn-subj-save" type="button" style="height:28px;padding:0 10px;font-size:11.5px;font-weight:600;display:inline-flex;align-items:center;gap:4px;background:#2563eb;color:#fff;border:none;border-radius:6px;cursor:pointer;">
							<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="20 6 9 17 4 12"></polyline></svg> Save
						</button>
						<button id="olv3-cancel-subj-btn" class="olv3-btn-subj-cancel" type="button" style="height:28px;padding:0 8px;font-size:11.5px;color:#64748b;background:#f1f5f9;border:1px solid #cbd5e1;border-radius:6px;cursor:pointer;" title="Cancel">
							<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
						</button>
					</div>
				` : ""}
			</div>
		`;

		this.$content.find("#olv3-hero").html(`
			<div class="olv3-hero-left">
				<div class="olv3-av">${esc(ini)}</div>
				<div class="olv3-hero-info">
					${titleHtml}
					${subjectHtml}
					<div class="olv3-meta">
						<span class="id">${esc(doc.name)}</span>
						${doc.territory ? `<span>· ${esc(doc.territory)}</span>` : ""}
					</div>
				</div>
			</div>
			<div class="olv3-hero-right">
				<span class="olv3-hero-badges">
					<span class="olv3-pill status">${esc(doc.custom_status || "")}</span>
					
				</span>
				<span>Expected close: ${canWrite ? `
					<span class="olv3-close ${days !== null && days < 0 ? "late" : ""}" data-act="change-hero-date-btn" style="cursor:pointer;" title="Click to change expected close date">${esc(closeTxt)} <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;margin-left:2px;opacity:0.7;pointer-events:none;"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg></span>
				` : `
					<span class="olv3-close ${days !== null && days < 0 ? "late" : ""}" style="cursor:default;" title="Expected close date">${esc(closeTxt)}</span>
				`}</span>
				<span class="olv3-hero-owner-line" style="display:inline-flex;align-items:center;gap:6px;">
					<span>Owner: <b class="olv3-hero-owner-val">${esc(owner)}</b></span>
					${canWrite ? `
						<button type="button" class="olv3-hero-reassign-btn" title="Reassign Opportunity" style="width:20px;height:20px;border-radius:5px;border:1px solid #bfdbfe;background:#eff6ff;color:#2563eb;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;transition:all 0.15s;vertical-align:middle;">
							<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
						</button>
					` : ""}
				</span>
			</div>
		`);

		if (canWrite) {
			this.$content.find("#olv3-hero [data-act='change-hero-date-btn']").off("click").on("click", (e) => {
				e.preventDefault();
				e.stopPropagation();
				this.openChangeDateModal(doc);
			});

			this.$content.find("#olv3-hero .olv3-hero-reassign-btn").off("click").on("click", (e) => {
				e.preventDefault();
				e.stopPropagation();
				this.openReassignModal(doc);
			});
		}

		if (isCust && custTarget) {
			this.$content.find("#olv3-hero").find('[data-act="view-cust"]').on("click", (e) => {
				e.preventDefault();
				e.stopPropagation();
				frappe.set_route("customer-list", custTarget);
			});
		}

		if (canEditSubject) {
			const $hero = this.$content.find("#olv3-hero");
			const startSubjectEdit = () => {
				$hero.find(".olv3-hero-subj-display").hide();
				const $editWrap = $hero.find(".olv3-hero-subj-edit").css("display", "inline-flex");
				const curVal = (doc.custom_subject || doc.subject || (doc.title && doc.title !== doc.customer_name && doc.title !== doc.party_name ? doc.title : "") || "").trim();
				$editWrap.find("#olv3-subj-input").val(curVal).focus().select();
			};

			const cancelSubjectEdit = () => {
				$hero.find(".olv3-hero-subj-edit").hide();
				$hero.find(".olv3-hero-subj-display").css("display", "inline-flex");
			};

			const saveSubjectEdit = async () => {
				const $inp = $hero.find("#olv3-subj-input");
				const $btn = $hero.find("#olv3-save-subj-btn");
				const val = ($inp.val() || "").trim();
				const oldVal = (doc.custom_subject || doc.subject || (doc.title && doc.title !== doc.customer_name && doc.title !== doc.party_name ? doc.title : "") || "").trim();

				if (val === oldVal) {
					cancelSubjectEdit();
					return;
				}

				$btn.prop("disabled", true).text("Saving…");
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.update_opportunity_subject",
						args: { name: doc.name, subject: val }
					});
					if (res && res.message) {
						doc.subject = val;
						doc.custom_subject = val;
						if (val) doc.title = val;

						const $valSpan = $hero.find(".olv3-hero-subj-val");
						if (val) {
							$valSpan.text(val).attr("title", "Click to edit subject").attr("data-full-text", val).css({ "font-style": "normal", "color": "#2a3050" });
						} else {
							$valSpan.text("+ Add subject").attr("title", "Click to add subject").removeAttr("data-full-text").css({ "font-style": "italic", "color": "#94a3b8" });
						}

						if (Array.isArray(me.listData)) {
							const row = me.listData.find((x) => x.name === doc.name);
							if (row) {
								row.subject = val;
								row.title = val;
							}
						}

						cancelSubjectEdit();
						frappe.show_alert({ message: __("Subject updated successfully"), indicator: "green" });
					}
				} catch (e) {
					console.error("Failed to update opportunity subject:", e);
					frappe.show_alert({ message: __("Failed to update subject"), indicator: "red" });
				} finally {
					$btn.prop("disabled", false).html(`
						<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="20 6 9 17 4 12"></polyline></svg> Save
					`);
				}
			};

			$hero.off("click", "#olv3-edit-subj-btn, .olv3-hero-subj-val.editable").on("click", "#olv3-edit-subj-btn, .olv3-hero-subj-val.editable", (e) => {
				e.preventDefault();
				startSubjectEdit();
			});

			$hero.off("click", "#olv3-cancel-subj-btn").on("click", "#olv3-cancel-subj-btn", (e) => {
				e.preventDefault();
				cancelSubjectEdit();
			});

			$hero.off("click", "#olv3-save-subj-btn").on("click", "#olv3-save-subj-btn", (e) => {
				e.preventDefault();
				saveSubjectEdit();
			});

			$hero.off("keydown", "#olv3-subj-input").on("keydown", "#olv3-subj-input", (e) => {
				if (e.key === "Enter") {
					e.preventDefault();
					saveSubjectEdit();
				} else if (e.key === "Escape") {
					e.preventDefault();
					cancelSubjectEdit();
				}
			});
		}
	}

	renderKpis(doc) {
		const esc = frappe.utils.escape_html;
		const BUY_FIELD = OLV3_FIELDS.buy;
		const items = doc.items || [];
		const wonItems = items.filter(r => r.sales_stage === "Closed Won" && r.forecast === "Include");
		const calcVal = wonItems.reduce((t, r) => t + (flt(r.amount) || 0), 0);
		const value = (doc.opportunity_amount !== undefined && doc.opportunity_amount !== null && !isNaN(doc.opportunity_amount) && doc.opportunity_amount !== "")
			? flt(doc.opportunity_amount)
			: calcVal;
		const hasMissingBuy = !items.length || items.some((r) => !flt(r[BUY_FIELD]) || flt(r[BUY_FIELD]) <= 0);
		const hasMissingSell = !items.length || value <= 0 || items.some((r) => !flt(r.amount) || flt(r.amount) <= 0);
		const costKnown = !hasMissingBuy && !hasMissingSell;
		const cost = costKnown ? items.reduce((t, r) => t + (r.qty || 0) * (r[BUY_FIELD] || 0), 0) : 0;
		const gp = costKnown ? value - cost : null;
		const mPct = costKnown && value ? (gp / value) * 100 : null;
		const days = doc.expected_closing ? frappe.datetime.get_day_diff(doc.expected_closing, frappe.datetime.get_today()) : null;
		const prob = Math.max(0, Math.min(100, doc.probability || 0));

		const fmtCur = (v) => {
			if (v === null || v === undefined) return "₹0";
			const s = format_currency(v, doc.currency);
			return s.replace(/\.00$/, "");
		};

		const K = [
			[fmtCur(value), "Opportunity Value", "#eef2ff", "#1d2b86", format_currency(value, doc.currency)],
			[mPct === null ? "0.0%" : mPct.toFixed(1) + "%", "Expected Margin", "#ecfdf5", "#065f46", mPct === null ? "0.00%" : mPct.toFixed(2) + "%"],
			[gp === null ? "₹0" : fmtCur(gp), "Gross Profit", "#f5f0ff", "#6d28d9", gp === null ? "₹0" : format_currency(gp, doc.currency)],
			[days === null ? "Not set" : days < 0 ? Math.abs(days) + " Days late" : days + " Days", "To Expected Close", "#fff4e6", "#c2410c", ""],
		];

		const hs = doc._heat_score || { score: 0, tier: "Cold", color: "#2563eb", bg: "#dbeafe", icon: "🔵" };
		const hbd = hs.breakdown || {};
		const heatTooltip = `Opportunity Heat Score: ${hs.score}/100 (${hs.tier})
• Engagement: ${hbd.engagement || 0}/25 (${hbd.eng_note || '—'})
• Decision Maker: ${hbd.decision_maker || 0}/20 (${hbd.decision_maker_title || 'None'})
• Buying Signals: ${hbd.buying_signals || 0}/20 (${hbd.bs_note || '—'})
• Value: ${hbd.value || 0}/10 (${hbd.val_note || '—'})
• Company: ${hbd.company || 0}/10 (${hbd.comp_note || '—'})
• Freshness: ${hbd.freshness || 0}/15 (${hbd.fresh_note || '—'})`;

		this.$content.find("#olv3-kpis").html(
			K.map((k) => `
			<div class="olv3-kpi" style="background:${k[2]}">
				<div class="v" style="color:${k[3]}" title="${esc(k[4] || k[0])}">${esc(k[0])}</div>
				<div class="l" title="${esc(k[1])}">${k[1]}</div>
			</div>`).join("") + `
			<div class="olv3-tile olv3-heat-tile" title="${esc(heatTooltip)}" style="cursor:pointer;" onclick="$([document.documentElement, document.body]).animate({scrollTop: $('#olv3-health').offset().top - 70}, 300);">
				<span class="olv3-shield" style="background:${hs.color};color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:15px;line-height:1;">
					${hs.icon}
				</span>
				<span style="white-space:nowrap;min-width:0;overflow:hidden">
					<span class="olv3-hscore" style="color:${hs.color};font-weight:800;">${hs.score}/100</span>
					<span class="t" style="display:block">Heat Score</span>
					<span class="olv3-tag" style="background:${hs.bg};color:${hs.color};font-weight:700;">${esc(hs.tier)}</span>
				</span>
			</div>`
		);
	}

	async getStageHistory(doc) {
		if (doc && doc._stage_history && typeof doc._stage_history === "object" && Object.keys(doc._stage_history).length) {
			return doc._stage_history;
		}
		// { stageName: { date, by } } from Version log; first stage = creation
		const hist = {};
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_opportunity_stage_history",
				args: { name: doc.name }
			});
			if (res && res.message && typeof res.message === "object") {
				return res.message;
			}
		} catch (e) {
			console.warn("Could not load stage history:", e);
		}
		if (doc.sales_stage) {
			hist[doc.sales_stage] = { date: doc.modified || doc.creation, by: doc.modified_by || doc.owner };
		}
		return hist;
	}

	async renderStage(doc) {
		const esc = frappe.utils.escape_html;
		const $box = this.$content.find("#olv3-stage");
		$box.html(`<div class="olv3-head"><b>Sales Stage</b></div><div class="olv3-loading">Loading…</div>`);

		if (!this._cached_stages_records) {
			this._cached_stages_records = frappe.db.get_list("Sales Stage", {
				fields: ["name", "serial_no", "max_days"],
				order_by: "serial_no asc, creation asc",
				limit: 100
			}).then((r) => {
				return r.sort((a, b) => {
					const sa = (a.serial_no !== null && a.serial_no !== undefined && a.serial_no !== "") ? Number(a.serial_no) : 9999;
					const sb = (b.serial_no !== null && b.serial_no !== undefined && b.serial_no !== "") ? Number(b.serial_no) : 9999;
					if (sa !== sb) return sa - sb;
					return (a.name || "").localeCompare(b.name || "");
				});
			}).catch(async () => {
				try {
					const r = await frappe.db.get_list("Sales Stage", { fields: ["name", "serial_no"], order_by: "creation asc", limit: 100 });
					return r.map((x) => ({ name: x.name, serial_no: x.serial_no, max_days: 0 }));
				} catch (e) {
					const r = await frappe.db.get_list("Sales Stage", { fields: ["name"], order_by: "creation asc", limit: 100 });
					return r.map((x) => ({ name: x.name, max_days: 0 }));
				}
			});
		}

		const [stageRecords, hist] = await Promise.all([
			this._cached_stages_records,
			this.getStageHistory(doc),
		]);
		const stageDbMap = {};
		(stageRecords || []).forEach((st) => {
			stageDbMap[st.name] = st;
		});
		if (doc && doc._stage_max_days) {
			Object.entries(doc._stage_max_days).forEach(([k, v]) => {
				if (!stageDbMap[k]) stageDbMap[k] = { name: k, max_days: v };
				else if (!stageDbMap[k].max_days && v) stageDbMap[k].max_days = v;
			});
		}

		let stages = (stageRecords && stageRecords.length)
			? stageRecords.map((x) => x.name)
			: [
				"Initial Analysis", "Prospecting", "POC/Demos/Webinar/Session", "Proposal",
				"Negotiation", "Order Committed", "Closed Won", "Closed Lost", "Dead"
			];

		// Ensure Closed Lost and Dead are always included
		if (!stages.includes("Closed Lost")) {
			stages.push("Closed Lost");
		}
		if (!stages.includes("Dead")) {
			stages.push("Dead");
		}
		if (doc.sales_stage && !stages.includes(doc.sales_stage)) {
			stages.push(doc.sales_stage);
		}
		this.stageList = stages;

		const cur = stages.indexOf(doc.sales_stage);
		const items = doc.items || [];
		const F = OLV3_FIELDS;
		const closedStages = ["Closed Won", "Closed Lost", "Dead"];
		const isOppClosed = closedStages.includes(doc.sales_stage) || ["Closed", "Converted"].includes(doc.status);

		// Guide limits and standard timeline metadata per stage
		const STAGE_CONFIG = {
			"Initial Analysis": { guideDays: 3, guideLabel: "3 days", color: "#64748b" },
			"Qualification": { guideDays: 2, guideLabel: "2 days", color: "#0ea5e9" },
			"Proposal": { guideDays: 5, guideLabel: "3-5", color: "#2563eb" },
			"Prospecting": { guideDays: 10, guideLabel: "10 days", color: "#8b5cf6" },
			"POC/Demos/Webinar/Session": { guideDays: 5, guideLabel: "5 days", color: "#06b6d4" },
			"Negotiation": { guideDays: 10, guideLabel: "10 days", color: "#f97316" },
			"Order Committed": { guideDays: 7, guideLabel: "7 days", color: "#10b981" },
			"Closed Won": { guideDays: 0, guideLabel: "", color: "#059669" },
			"Closed Lost": { guideDays: 0, guideLabel: "", color: "#dc2626" },
			"Dead": { guideDays: 0, guideLabel: "", color: "#64748b" }
		};

		// 1. Line items counting by stage and value calculations
		const itemsByStage = {};
		const valueByStage = {};
		let totalOpenVal = 0;
		const sumWon = items.filter(r => r.sales_stage === "Closed Won" && r.forecast === "Include");
		const sumCalc = sumWon.reduce((sum, it) => sum + flt(it.amount || 0), 0);
		let totalAllVal = (doc.opportunity_amount !== undefined && doc.opportunity_amount !== null && !isNaN(doc.opportunity_amount) && doc.opportunity_amount !== "")
			? flt(doc.opportunity_amount)
			: sumCalc;

		let onTrackLines = 0;
		let nearLimitLines = 0;
		let overLines = 0;

		items.forEach((it) => {
			const st = it[F.stage] || it.sales_stage || (stages.includes(doc.sales_stage) ? doc.sales_stage : "") || stages[0] || "Initial Analysis";
			const amt = flt(it.amount || 0);
			const isItemClosed = closedStages.includes(st) || isOppClosed;

			// Count line items per stage
			itemsByStage[st] = (itemsByStage[st] || 0) + 1;

			if (!isItemClosed) {
				totalOpenVal += amt;
				valueByStage[st] = (valueByStage[st] || 0) + amt;

				const expDate = it[F.expDate] || it.expected_date || doc.expected_closing;
				if (expDate) {
					const diff = frappe.datetime.get_day_diff(expDate, frappe.datetime.get_today());
					if (diff < 0) {
						overLines++;
					} else if (diff <= 5) {
						nearLimitLines++;
					} else {
						onTrackLines++;
					}
				} else {
					onTrackLines++;
				}
			}
		});

		if (totalOpenVal === 0 && !isOppClosed) {
			totalOpenVal = totalAllVal;
		}

		// Indian format for Lakhs / Crores or standard currency format
		const fmtShort = (val) => {
			if (!val || val === 0) return "₹0";
			const curr = doc.currency || "INR";
			const sym = (curr === "INR") ? "₹" : (frappe.boot?.sysdefaults?.currency_symbol || "");
			if (val >= 10000000) {
				return `${sym}${(val / 10000000).toFixed(2)}Cr`;
			} else if (val >= 100000) {
				return `${sym}${(val / 100000).toFixed(2)}L`;
			} else if (val >= 1000) {
				return `${sym}${(val / 1000).toFixed(1)}k`;
			}
			return `${sym}${Math.round(val)}`;
		};

		// 2. Deal clock calculations
		const startDateRaw = doc.transaction_date || (doc.creation ? doc.creation.slice(0, 10) : frappe.datetime.get_today());
		const deadlineDateRaw = doc.expected_closing || frappe.datetime.add_days(startDateRaw, 30);
		let clockDays = Math.max(30, frappe.datetime.get_day_diff(deadlineDateRaw, startDateRaw));
		if (isNaN(clockDays) || clockDays <= 0) clockDays = 30;

		const daysElapsed = frappe.datetime.get_day_diff(frappe.datetime.get_today(), startDateRaw);
		const currentDay = Math.max(1, Math.min(clockDays, daysElapsed >= 0 ? daysElapsed + 1 : 1));
		const daysLeft = Math.max(0, clockDays - currentDay);

		const formatBrief = (d) => {
			if (!d) return "—";
			try {
				const dt = new Date(d);
				if (isNaN(dt.getTime())) return frappe.datetime.str_to_user(d);
				const day = dt.getDate();
				const mNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
				return `${day} ${mNames[dt.getMonth()]}`;
			} catch (e) {
				return frappe.datetime.str_to_user(d);
			}
		};

		const formatStageDate = (d) => {
			if (!d) return "—";
			try {
				const dt = new Date(d);
				if (isNaN(dt.getTime())) return frappe.datetime.str_to_user(d);
				const day = dt.getDate();
				const mNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
				const yr = dt.getFullYear();
				return `${day} ${mNames[dt.getMonth()]} ${yr}`;
			} catch (e) {
				return frappe.datetime.str_to_user(d);
			}
		};

		// 3. Stage duration & timeline calculation
		// Helper to fetch maximum days allowed in each stage from DocType configuration or fall back to guide
		const getStageMaxDays = (stageName) => {
			const dbRec = stageDbMap[stageName];
			const val = dbRec ? (Number(dbRec.max_days) || Number(dbRec.custom_max_days) || 0) : 0;
			if (val > 0) return val;
			return STAGE_CONFIG[stageName]?.guideDays || 7;
		};

		const stageData = stages.map((s, idx) => {
			const cfg = STAGE_CONFIG[s] || { guideDays: 7, guideLabel: "7 days", color: "#64748b" };
			const guideDays = (s === "Closed Won" || s === "Closed Lost" || s === "Dead") ? 0 : getStageMaxDays(s);
			let spentDays = 0;
			let isOver = false;
			const hCur = hist[s];
			const isVisited = Boolean(hCur && hCur.date);

			if (idx < cur) {
				// Completed or skipped stage prior to current stage
				if (isVisited) {
					// Find when the deal transitioned to the next visited stage
					let nextDate = null;
					const curDateStr = hCur.date.slice(0, 10);
					for (let j = idx + 1; j < stages.length; j++) {
						const hj = hist[stages[j]];
						if (hj && hj.date && hj.date.slice(0, 10) >= curDateStr) {
							nextDate = hj.date.slice(0, 10);
							break;
						}
					}
					if (!nextDate && doc.modified) {
						nextDate = doc.modified.slice(0, 10);
					}
					if (nextDate) {
						const diff = frappe.datetime.get_day_diff(nextDate, curDateStr);
						spentDays = Math.max(1, diff);
					} else {
						spentDays = 1;
					}
					isOver = guideDays > 0 && spentDays > guideDays;
				} else {
					// Stage was not stayed in / skipped
					spentDays = 0;
					isOver = false;
				}
			} else if (idx === cur) {
				// Current active stage
				const enterDate = (hCur && hCur.date) ? hCur.date.slice(0, 10) : (doc.modified ? doc.modified.slice(0, 10) : startDateRaw);
				const diff = frappe.datetime.get_day_diff(frappe.datetime.get_today(), enterDate);
				spentDays = Math.max(1, diff + 1);
				isOver = guideDays > 0 && spentDays > guideDays;
			}

			return {
				name: s,
				index: idx,
				config: cfg,
				guideDays,
				spentDays,
				isOver,
				isVisited,
				itemCount: itemsByStage[s] || 0
			};
		});

		// Timeline segments for row 3
		const pastAndActiveStages = stageData.filter((sd) => sd.index <= cur && sd.spentDays > 0);
		const totalSpentDays = pastAndActiveStages.reduce((sum, sd) => sum + sd.spentDays, 0);
		const timelineSegmentsHtml = pastAndActiveStages.map((sd) => {
			const pct = ((sd.spentDays / clockDays) * 100).toFixed(1);
			return `<div class="olv3-stage-tl-seg" style="width:${pct}%;background:${sd.config.color};" title="${esc(sd.name)}: ${sd.spentDays} days"></div>`;
		}).join("");
		const remainingPct = Math.max(0, 100 - ((totalSpentDays / clockDays) * 100)).toFixed(1);
		const remainingSegHtml = remainingPct > 0
			? `<div class="olv3-stage-tl-seg remaining" style="width:${remainingPct}%;" title="${daysLeft} days remaining"></div>`
			: "";

		// Breakdown mini bar & legend for row 2
		const stagesWithOpenItems = Object.keys(itemsByStage).filter((st) => (itemsByStage[st] || 0) > 0 && !closedStages.includes(st));
		const stageColorPalette = {
			"Proposal": "#2563eb",
			"Negotiation": "#f59e0b",
			"Prospecting": "#8b5cf6",
			"Initial Analysis": "#64748b",
			"Qualification": "#0ea5e9",
			"Order Committed": "#10b981",
			"POC/Demos/Webinar/Session": "#06b6d4"
		};

		let valBarSegs = "";
		let legendItems = "";
		if (stagesWithOpenItems.length > 0) {
			valBarSegs = stagesWithOpenItems.map((st) => {
				const val = valueByStage[st] || 0;
				const cnt = itemsByStage[st] || 0;
				const pct = totalOpenVal > 0 ? Math.max(6, (val / totalOpenVal) * 100).toFixed(1) : (100 / stagesWithOpenItems.length).toFixed(1);
				const col = stageColorPalette[st] || STAGE_CONFIG[st]?.color || "#2563eb";
				return `<div class="olv3-stage-val-seg" style="width:${pct}%;background:${col};" title="${esc(st)}: ${cnt} item(s) (${fmtShort(val)})"></div>`;
			}).join("");

			legendItems = stagesWithOpenItems.map((st) => {
				const cnt = itemsByStage[st] || 0;
				const col = stageColorPalette[st] || STAGE_CONFIG[st]?.color || "#2563eb";
				return `<span class="olv3-stage-legend-item">
					<span class="olv3-stage-legend-dot" style="background:${col};"></span>
					<b>${cnt}</b> ${esc(st)}
				</span>`;
			}).join("");
		} else {
			const curCol = stageColorPalette[doc.sales_stage] || "#2563eb";
			valBarSegs = `<div class="olv3-stage-val-seg" style="width:100%;background:${curCol};"></div>`;
			legendItems = `<span class="olv3-stage-legend-item">
				<span class="olv3-stage-legend-dot" style="background:${curCol};"></span>
				${esc(doc.sales_stage || "Open")}
			</span>`;
		}

		// Lines summary text
		let linesSummaryText = "";
		if (items.length > 0) {
			linesSummaryText = ` · lines: ${onTrackLines} on track, ${nearLimitLines} near limit, ${overLines} over`;
		}

		// 4. Stepper Nodes (Row 4)
		const CHECK_ICON = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l4 4L19 7"/></svg>`;

		const nodesHtml = stageData.map((sd) => {
			const i = sd.index;
			const isNow = (i === cur);
			const isDone = (i < cur) && sd.isVisited;
			const cfg = sd.config;

			let circleClass = "future";
			let circleContent = `${i + 1}`;
			let daysClass = "future";
			let daysText = "";

			if (isDone) {
				if (sd.isOver) {
					circleClass = "over";
					daysClass = "over";
					const guidePart = cfg.guideLabel ? ` (${cfg.guideLabel})` : "";
					daysText = `${sd.spentDays} / ${sd.guideDays}${guidePart} days`;
				} else {
					circleClass = "done";
					daysClass = "done";
					daysText = sd.guideDays > 0 ? `${sd.spentDays} / ${sd.guideDays} days` : `${sd.spentDays} day${sd.spentDays > 1 ? "s" : ""}`;
				}
				circleContent = CHECK_ICON;
			} else if (isNow) {
				const isTerminalLost = sd.name === "Closed Lost";
				const isTerminalDead = sd.name === "Dead";
				const isTerminalWon = sd.name === "Closed Won";
				circleClass = `now${isTerminalLost ? " lost" : isTerminalDead ? " dead" : isTerminalWon ? " won" : ""}`;
				daysClass = `now${isTerminalLost ? " lost" : isTerminalDead ? " dead" : isTerminalWon ? " won" : ""}`;
				daysText = sd.guideDays ? `${sd.spentDays} / ${sd.guideDays || 10} days` : (sd.spentDays ? `${sd.spentDays} day${sd.spentDays > 1 ? "s" : ""}` : "");
				circleContent = `<span class="olv3-stage-center-dot"></span>`;
			} else {
				circleClass = "future";
				circleContent = `${i + 1}`;
				daysText = "";
			}

			// LINE ITEM COUNT BADGE (Top-right black circle with item count)
			const countBadge = sd.itemCount > 0
				? `<span class="olv3-stage-item-badge" title="${sd.itemCount} line item${sd.itemCount > 1 ? "s" : ""} in ${esc(sd.name)}">${sd.itemCount}</span>`
				: "";

			// Stage Date & Created By (Audit info)
			const h = (hist && hist[sd.name]) ? hist[sd.name] : (isNow ? {
				date: doc.modified || doc.creation || startDateRaw,
				by: doc.modified_by || doc.owner || "",
				user_fullname: doc.owner_fullname || ""
			} : null);

			let auditHtml = "";
			if (h && h.date) {
				const dateFormatted = formatStageDate(h.date);
				let rawUser = h.user_fullname || h.by || "";
				if (!h.user_fullname && h.by && frappe.user_info && frappe.user_info(h.by)?.fullname) {
					rawUser = frappe.user_info(h.by).fullname;
				}
				if (!rawUser && h.by) {
					rawUser = h.by.split("@")[0].split(".").map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ");
				}
				auditHtml = `
					<div class="olv3-stage-node-audit ${isNow ? 'now' : isDone ? 'done' : ''}">
						<span class="olv3-stage-node-date" title="Stage Date: ${esc(h.date)}">${esc(dateFormatted)}</span>
						<span class="olv3-stage-node-by" title="Created/Updated by: ${esc(h.by || rawUser)}">${esc(rawUser || '')}</span>
					</div>
				`;
			} else {
				auditHtml = `
					<div class="olv3-stage-node-audit empty"></div>
				`;
			}

			// Active indicator underline
			const activeLine = isNow ? `<div class="olv3-stage-active-indicator"></div>` : "";
			const stageTitleHtml = esc(sd.name).replace(/\//g, "/<wbr>");

			return `<li class="olv3-stage-node ${isNow ? "now" : isDone ? (sd.isOver ? "over" : "done") : "future"}" data-stage="${esc(sd.name)}" data-index="${i}">
				<div class="olv3-stage-circle-wrap">
					<div class="olv3-stage-circle ${circleClass}">
						${circleContent}
					</div>
					${countBadge}
				</div>
				<span class="olv3-stage-node-title" title="${esc(sd.name)}">${stageTitleHtml}</span>
				<span class="olv3-stage-node-days ${daysClass}">${daysText || "&nbsp;"}</span>
				${auditHtml}
				${activeLine}
			</li>`;
		}).join("");

		// Calculate track line green fill percentage up to current stage
		const trackFillPct = stages.length > 1
			? Math.min(100, Math.max(0, (cur / (stages.length - 1)) * 100))
			: 0;

		$box.html(`
			<div class="olv3-stage-card-inner">
				<!-- ROW 1: Header -->
				<div class="olv3-stage-header-row">
					<div class="olv3-stage-title-left">
						<span class="olv3-stage-main-title">Sales Stage</span>
						<span class="olv3-stage-clock-sub">${clockDays}-day deal clock · stage limits are guides</span>
					</div>
					<div class="olv3-stage-header-right">
						<span class="olv3-stage-clock-pill">Day ${currentDay} of ${clockDays}</span>
						<a href="javascript:void(0)" class="olv3-stage-view-hist-btn" data-act="view-stage-history">View History</a>
					</div>
				</div>

				<!-- ROW 2: Overall Stage & Open Value Bar -->
				<div class="olv3-stage-meta-row">
					<div class="olv3-stage-meta-left">
						<span class="olv3-stage-overall-label">Overall stage</span>
						<span class="olv3-stage-overall-badge">${esc(doc.sales_stage || "Open")}</span>
						<span class="olv3-stage-val-text">${esc(fmtShort(totalOpenVal))} of ${esc(fmtShort(totalAllVal))} open value</span>
					</div>
					<div class="olv3-stage-meta-right">
						<div class="olv3-stage-value-bar-wrap">
							${valBarSegs}
						</div>
						<div class="olv3-stage-legend-list">
							${legendItems}
						</div>
					</div>
				</div>

				<!-- ROW 3: Deal Clock Timeline Progress Bar -->
				<div class="olv3-stage-timeline-box">
					<div class="olv3-stage-timeline-info">
						<span class="olv3-stage-tl-start">Started ${esc(formatBrief(startDateRaw))}</span>
						<span class="olv3-stage-tl-mid">${daysLeft} days left${esc(linesSummaryText)}</span>
						<span class="olv3-stage-tl-end">Deadline ${esc(formatBrief(deadlineDateRaw))}</span>
					</div>
					<div class="olv3-stage-timeline-track">
						${timelineSegmentsHtml}
						${remainingSegHtml}
					</div>
				</div>

				<!-- ROW 4: Pipeline Stepper Flow -->
				<div class="olv3-stage-pipeline-wrap">
					<ul class="olv3-stage-steps-row" style="--stage-count: ${stages.length};">
						${nodesHtml}
					</ul>
				</div>
			</div>
		`);

		// Event: View History
		$box.find('[data-act="view-stage-history"]').on("click", (e) => {
			e.preventDefault();
			this.showStageHistoryModal(doc, hist, stageData);
		});

		// Event: Click stage node to view info or filter items
		$box.find(".olv3-stage-node").on("click", (e) => {
			const st = $(e.currentTarget).data("stage");
			const cnt = itemsByStage[st] || 0;
			if (cnt > 0) {
				const $itemsBox = this.$content.find("#olv3-items");
				if ($itemsBox.length) {
					$("html, body").animate({ scrollTop: $itemsBox.offset().top - 80 }, 300);
					$itemsBox.find(".olv3-irow").each(function () {
						const rowSt = $(this).find(".olv3-stg").text().trim();
						if (rowSt === st) {
							$(this).css("outline", "2px solid #2563eb").css("background", "#f0f7ff");
							setTimeout(() => {
								$(this).css("outline", "").css("background", "");
							}, 2200);
						}
					});
				}
			}
		});

		this.centerActiveStage = (animate = true, targetIdx = cur) => {
			const $wrap = $box.find(".olv3-stage-pipeline-wrap");
			if (!$wrap.length) return;
			const wrapEl = $wrap[0];
			const $target = targetIdx >= 0
				? $box.find(`.olv3-stage-node[data-index="${targetIdx}"]`)
				: $box.find(".olv3-stage-node.now");
			if ($target.length && wrapEl.scrollWidth > wrapEl.clientWidth) {
				const activeEl = $target[0];
				const targetLeft = activeEl.offsetLeft - (wrapEl.clientWidth / 2) + (activeEl.clientWidth / 2);
				const clamped = Math.max(0, Math.min(wrapEl.scrollWidth - wrapEl.clientWidth, targetLeft));
				if (animate) {
					$wrap.stop().animate({ scrollLeft: clamped }, 250);
				} else {
					wrapEl.scrollLeft = clamped;
				}
			}
		};

		setTimeout(() => this.centerActiveStage(false), 60);
	}

	showStageHistoryModal(doc, hist, stageData) {
		const esc = frappe.utils.escape_html;
		const rows = (stageData || []).map((sd) => {
			const h = (hist && hist[sd.name]) || null;
			const dt = h && h.date ? frappe.datetime.str_to_user(h.date) : "—";
			const by = h && h.by ? esc(this.userFullName(h.by)) : "—";
			const days = sd.spentDays ? `${sd.spentDays} days` : "—";
			const maxDays = sd.guideDays ? `${sd.guideDays} days` : "—";
			const itemsCount = sd.itemCount ? `<span class="badge" style="background:#0f172a;color:#fff;padding:2px 8px;border-radius:999px">${sd.itemCount}</span>` : "—";
			return `<tr>
				<td style="font-weight:600">${esc(sd.name)}</td>
				<td>${dt}</td>
				<td>${by}</td>
				<td style="${sd.isOver ? 'color:#dc2626;font-weight:700' : ''}">${days}</td>
				<td style="color:#64748b;font-weight:600">${maxDays}</td>
				<td style="text-align:center">${itemsCount}</td>
			</tr>`;
		}).join("");

		const d = new frappe.ui.Dialog({
			title: __("Stage History — {0}", [esc(doc.name)]),
			size: "large",
			fields: [{
				fieldname: "history_html",
				fieldtype: "HTML",
				options: `
					<div style="margin-bottom:8px;font-size:12px;color:#64748b">
						Opportunity: <b>${esc(doc.name)}</b> · Overall stage: <b>${esc(doc.sales_stage || "—")}</b>
					</div>
					<table class="table table-bordered table-hover" style="font-size:12px;margin-bottom:12px">
						<thead style="background:#f8fafc">
							<tr>
								<th>Stage</th>
								<th>Date Entered</th>
								<th>Changed By</th>
								<th>Duration</th>
								<th>Max Stay Limit</th>
								<th style="text-align:center">Line Items</th>
							</tr>
						</thead>
						<tbody>
							${rows}
						</tbody>
					</table>
					<div style="text-align:right">
						<button type="button" class="btn btn-xs btn-default" id="olv3-scroll-to-audit">View Full Audit Log ↓</button>
					</div>
				`
			}],
			primary_action_label: __("Close"),
			primary_action() {
				d.hide();
			}
		});

		d.show();
		d.$wrapper.find("#olv3-scroll-to-audit").on("click", () => {
			d.hide();
			const $h = this.$content.find("#olv3-history");
			if ($h.length) {
				$("html, body").animate({ scrollTop: $h.offset().top - 80 }, 300);
			}
		});
	}

	async getItemStageList() {
		if (this.itemStageList && this.itemStageList.length) {
			return this.itemStageList;
		}
		if (this.stageList && this.stageList.length) {
			this.itemStageList = this.stageList.slice();
			return this.itemStageList;
		}
		const stageField = (typeof OLV3_FIELDS !== "undefined" && OLV3_FIELDS.stage) ? OLV3_FIELDS.stage : "sales_stage";
		try {
			await frappe.model.with_doctype("Opportunity Item");
			const field = frappe.meta.get_docfield("Opportunity Item", stageField) ||
				(frappe.get_meta("Opportunity Item")?.fields || []).find((f) => f.fieldname === stageField);
			if (field && field.options) {
				const opts = (typeof field.options === "string" ? field.options.split("\n") : field.options)
					.map((x) => (x || "").trim())
					.filter(Boolean);
				if (opts.length) {
					this.itemStageList = opts;
					return this.itemStageList;
				}
			}
		} catch (e) {
			console.warn("Could not load Opportunity Item sales_stage options from meta:", e);
		}

		try {
			const res = await frappe.db.get_value("Custom Field", { dt: "Opportunity Item", fieldname: stageField }, "options");
			const raw = res?.message?.options;
			if (raw) {
				const opts = raw.split("\n").map((x) => (x || "").trim()).filter(Boolean);
				if (opts.length) {
					this.itemStageList = opts;
					return this.itemStageList;
				}
			}
		} catch (e) {
			console.warn("Could not load Opportunity Item sales_stage options from Custom Field:", e);
		}

		this.itemStageList = [
			"Prospecting",
			"Initial Analysis",
			"POC/Demos/Webinar/Session",
			"Proposal",
			"Negotiation",
			"Order Committed",
			"Closed Won",
			"Closed Lost",
			"Dead"
		];
		return this.itemStageList;
	}

	getDefaultItemStage() {
		const stages = this.itemStageList || [];
		// A new item must not inherit a closed stage from the opportunity –
		// "Closed Won" would force forecast = Include and lock the selection.
		const CLOSED = ["Closed Won", "Closed Lost", "Dead"];
		const open = stages.filter((s) => !CLOSED.includes(s));
		if (this.doc && this.doc.sales_stage && open.includes(this.doc.sales_stage)) {
			return this.doc.sales_stage;
		}
		return open[0] || stages.find((s) => !CLOSED.includes(s)) || "Initial Analysis";
	}


	async renderRevFin(doc) {
		const esc = frappe.utils.escape_html;
		const F = OLV3_FIELDS;
		const cur = (v) => format_currency(v, doc.currency);
		const lakh = (v) => "₹" + (v / 100000).toFixed(2) + "L";
		const items = doc.items || [];

		// Ensure renewal_option is populated from Item master if not already present
		const missingCodes = items.filter((r) => r.item_code && !r.renewal_option).map((r) => r.item_code);
		if (missingCodes.length) {
			try {
				const itemRows = await frappe.db.get_list("Item", {
					filters: { name: ["in", missingCodes] },
					fields: ["name", "renewal_option"],
					limit: missingCodes.length,
				});
				const rMap = {};
				(itemRows || []).forEach((row) => { rMap[row.name] = row.renewal_option; });
				items.forEach((r) => {
					if (r.item_code && !r.renewal_option && rMap[r.item_code]) {
						r.renewal_option = rMap[r.item_code];
					}
				});
			} catch (e) {
				console.warn("Could not load item renewal_option:", e);
			}
		}

		const inFc = items.filter((r) => !r.__olv3_pending && (r[F.forecast] || r.forecast) === "Include"); // blank = not in forecast
		const revItems = inFc;
		const revTotal = revItems.reduce((t, r) => t + (r.amount || 0), 0);
		const total = items.reduce((t, r) => t + (r.amount || 0), 0);
		const PAL = ["#2f4de0", "#10b981", "#f59e0b", "#8b5cf6", "#0ea5e9", "#e11d48"];

		// ---- Revenue composition by item group (only in-forecast items)
		const groups = {};
		revItems.forEach((r) => { const g = r.item_group || "Others"; groups[g] = (groups[g] || 0) + (r.amount || 0); });
		const G = Object.entries(groups).sort((a, b) => b[1] - a[1]);
		const R = 44, CIRC = 2 * Math.PI * R;
		let acc = 0;
		const arcs = G.map(([g, v], i) => {
			const len = revTotal ? (v / revTotal) * CIRC : 0;
			const a = `<circle cx="58" cy="58" r="${R}" fill="none" stroke="${PAL[i % PAL.length]}" stroke-width="16"
				stroke-dasharray="${Math.max(len - 1, 0).toFixed(1)} ${CIRC.toFixed(1)}" stroke-dashoffset="${(-acc).toFixed(1)}" transform="rotate(-90 58 58)"></circle>`;
			acc += len;
			return a;
		}).join("");
		const legend = G.map(([g, v], i) => `
			<div class="olv3-leg"><span class="sw" style="background:${PAL[i % PAL.length]}"></span><span class="nm">${esc(g)}</span>
			<span class="pc">${revTotal ? ((v / revTotal) * 100).toFixed(1) : 0}%</span><b>${esc(cur(v))}</b></div>`).join("");

		const isRecurring = (r) => {
			const opt = (r.renewal_option || "").trim().toLowerCase();
			if (opt === "no") return false;
			if (opt === "yes" || opt === "pay per use") return true;

			// Dynamic fallback when renewal_option is blank on Item master:
			const hasTenure = !!(r.tenure || r.custom_tenure || r[F.itemTenure]);
			const isRenewalType = ["Renewal", "Additional", "Upgrade"].includes(r[F.itemType]);
			return hasTenure || isRenewalType;
		};
		const recur = revItems.filter(isRecurring).reduce((t, r) => t + (r.amount || 0), 0);
		const recurPct = revTotal ? (recur / revTotal) * 100 : 0;

		const revCard = `
			<div class="olv3-card">
				<div class="olv3-head"><b>Revenue Composition</b></div>
				<div class="olv3-donut">
					<svg width="104" height="104" viewBox="0 0 116 116">
						<circle cx="58" cy="58" r="${R}" fill="none" stroke="#eef1f6" stroke-width="16"></circle>${arcs}
						<text x="58" y="56" text-anchor="middle" font-size="16" font-weight="700" fill="#161a33">${lakh(revTotal)}</text>
						<text x="58" y="72" text-anchor="middle" font-size="10" fill="#6b7190">Total value</text>
					</svg>
					<div style="display:flex;flex-direction:column;gap:6px">
						${legend || `<span class="sub">${items.length ? "No forecast items" : "No items"}</span>`}
						<div class="olv3-recur">
							<span><span style="display:block;font-size:10px;color:#6b7190">Recurring revenue</span>
							<b style="font-size:15px">${esc(cur(recur))}</b> <span style="font-size:10px;color:#6b7190">${recurPct.toFixed(1)}%</span></span>
							<span class="bar"><span style="width:${recurPct.toFixed(1)}%"></span></span>
						</div>
					</div>
				</div>
			</div>`;

		// ---- Financial analysis
		const fcVal = revTotal;
		const weighted = fcVal * (doc.probability || 0) / 100;
		const orcLines = items.filter((r) => r[F.orc] || r.orc);
		const orcAmt = orcLines.reduce((t, r) => {
			const ct = r.commission_type || r[F.orcType];
			const val = flt(r.rate_value || r[F.orcValue]);
			return t + (ct === "Value" ? val : (r.qty || 1) * val);
		}, 0);
		const hasMissingBuy = !items.length || items.some((r) => !flt(r[F.buy]) || flt(r[F.buy]) <= 0);
		const hasMissingSell = !items.length || !total || total <= 0 || items.some((r) => !flt(r.amount) || flt(r.amount) <= 0);
		const canCalculateMargin = !hasMissingBuy && !hasMissingSell;
		const cost = canCalculateMargin ? items.reduce((t, r) => t + (r.qty || 0) * (r[F.buy] || 0), 0) : 0;
		const mPct = canCalculateMargin ? ((total - cost - orcAmt) / total) * 100 : null;
		const TARGET_MAX = 100, ARC = Math.PI * 50;
		const gFill = mPct === null ? 0 : Math.max(0, Math.min(mPct, TARGET_MAX)) / TARGET_MAX * ARC;
		const gCol = mPct === null ? "#c3c9de" : mPct >= 15 ? "#10b981" : mPct >= 10 ? "#f59e0b" : "#e11d48";
		const gTxt = mPct !== null
			? (mPct >= 15 ? "Within target range" : mPct >= 10 ? "Below target" : "Low margin")
			: (!items.length ? "No items" : (hasMissingBuy && hasMissingSell ? "Selling & buying rates missing" : (hasMissingBuy ? "Buying rates missing" : "Selling rates missing")));

		const finCard = `
			<div class="olv3-card">
				<div class="olv3-head"><b>Financial Analysis</b><span class="olv3-link" data-act="edit-opp">Edit</span></div>
				<div class="olv3-fin">
					<div class="olv3-fbox" style="background:#f0fdf4">
						<div class="k" style="color:#065f46">In forecast</div>
						<div class="big" style="color:#065f46">${lakh(fcVal)}</div>
						<div class="s">${inFc.length} of ${items.length} lines</div>
						<div class="s" style="margin-top:10px">Weighted <b style="color:#161a33">${lakh(weighted)}</b></div>
					</div>
					<div class="olv3-fbox" style="background:#f6f8fc">
						<div class="k" style="color:#4b5270">ORC payable</div>
						<div class="big">${esc(cur(orcAmt))}</div>
						<div class="s">${orcLines.length} line${orcLines.length === 1 ? "" : "s"}</div>
						<div class="s" style="margin-top:10px">${total ? ((orcAmt / total) * 100).toFixed(1) : 0}% of value</div>
					</div>
					<div class="olv3-gauge">
						<div class="k" style="font-size:10px;font-weight:700;color:#4b5270;text-align:left">Profitability</div>
						<svg width="100" height="58" viewBox="0 0 120 66">
							<path d="M10 60 A50 50 0 0 1 110 60" fill="none" stroke="#eef1f6" stroke-width="10" stroke-linecap="round"></path>
							<path d="M10 60 A50 50 0 0 1 110 60" fill="none" stroke="${gCol}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${gFill.toFixed(1)} ${ARC.toFixed(1)}"></path>
							<text x="60" y="54" text-anchor="middle" font-size="17" font-weight="700" fill="#161a33">${mPct === null ? "—" : mPct.toFixed(1) + "%"}</text>
						</svg>
						<div style="display:flex;justify-content:space-between;font-size:9px;color:#8a90ad"><span>0%</span><span>${TARGET_MAX}%</span></div>
						<div style="font-size:10px;font-weight:600;color:${gCol}">${gTxt}</div>
					</div>
				</div>
			</div>`;

		const $box = this.$content.find("#olv3-revfin").html(revCard + finCard);
		$box.find('[data-act="edit-opp"]').off("click").on("click", () => {
			const $items = this.$content.find("#olv3-items");
			if ($items.length) {
				$("html, body").animate({ scrollTop: $items.offset().top - 80 }, 300);
			}
		});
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

	brandColor(b) {
		const PAL = [["#fff1f2", "#c81e3a"], ["#e0f2fe", "#0369a1"], ["#eef2ff", "#3730a3"], ["#ecfdf5", "#047857"], ["#fff7ed", "#c2410c"], ["#fdf4ff", "#a21caf"], ["#f0fdfa", "#0f766e"]];
		if (!b) return ["#f1f3f9", "#4b5270"];
		let h = 0;
		for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997;
		return PAL[h % PAL.length];
	}

	async saveDoc() {
		// Pending (unsaved) item rows have no forecast / expected date yet –
		// keep them out of the save and put them back afterwards.
		const all = (this.doc && Array.isArray(this.doc.items)) ? this.doc.items : null;
		const pending = all ? all.filter((x) => x && x.__olv3_pending) : [];
		if (!pending.length) return this._saveDocCore();
		const positions = pending.map((p) => all.indexOf(p));
		this.doc.items = all.filter((x) => !(x && x.__olv3_pending));
		try {
			return await this._saveDocCore();
		} finally {
			const items = Array.isArray(this.doc.items) ? this.doc.items.slice() : [];
			pending.forEach((p, k) => {
				// a pending row that replaced a saved row: show it in that row's place
				const at = p.name ? items.findIndex((x) => x && x.name === p.name) : -1;
				if (at >= 0) items[at] = p;
				else items.splice(Math.min(positions[k], items.length), 0, p);
			});
			this.doc.items = items;
		}
	}

	async _saveDocCore() {
		if (!this.canWrite(this.doc)) {
			frappe.msgprint(__("You have View/Read-only permission for this Opportunity. Changes cannot be saved."));
			return this.doc;
		}

		// Validation: require at least 1 contact in contact_list
		if (!Array.isArray(this.doc.contact_list) || this.doc.contact_list.length < 1) {
			frappe.msgprint(__("You must have to add at least 1 contact detail in the contact list."));
			return this.doc;
		}

		// Naming series based on company (only for new docs)
		if (this.doc.__islocal || !this.doc.name) {
			if (this.doc.company === "VAARAAHI CAPITALS PRIVATE LIMITED") {
				this.doc.naming_series = "VC-OPP-.YY.-.####";
			} else {
				this.doc.naming_series = "OPP.2627.#####";
			}
		}

		const salesStagesMap = {
			"Initial Analysis": 10,
			"POC/Demos/Webinar/Session": 20,
			"Proposal": 40,
			"Negotiation": 50,
			"Order Committed": 80,
			"Closed Won": 100,
			"Closed Lost": 0,
			"Dead": 0
		};

		const expDate = frappe.datetime.add_days(frappe.datetime.get_today(), 15);
		const conv = Number(this.doc.conversion_rate) || 1;
		const itemDiscounts = {};
		if (Array.isArray(this.doc.items)) {
			this.doc.items.forEach((it, idx) => {
				const k = it.name || it.item_code || idx;
				const discVal = flt(it[OLV3_FIELDS.discPct] !== undefined && it[OLV3_FIELDS.discPct] !== null && it[OLV3_FIELDS.discPct] !== "" ? it[OLV3_FIELDS.discPct] : (it.custom_discount_percentage || it.discount_percentage || 0));
				it.custom_discount_percentage = discVal;
				it.discount_percentage = discVal;
				it[OLV3_FIELDS.discPct] = discVal;
				if (discVal) itemDiscounts[k] = discVal;

				if (!it.expected_date) it.expected_date = expDate;
				const r = it.rate !== undefined && it.rate !== null ? Number(it.rate) : (Number(it.amount) || 0);
				const q = Number(it.qty) || 1;
				const a = it.amount !== undefined && it.amount !== null ? Number(it.amount) : q * r;
				it.qty = q;
				it.rate = r;
				it.amount = a;
				if (it.base_rate === undefined || it.base_rate === null || isNaN(it.base_rate)) it.base_rate = r * conv;
				if (it.base_amount === undefined || it.base_amount === null || isNaN(it.base_amount)) it.base_amount = a * conv;
				if (!it.opportunity_type) it.opportunity_type = it.custom_item_type || "New";
				if (!it.sales_stage) it.sales_stage = this.getDefaultItemStage();
				if (typeof OLV3_FIELDS !== "undefined" && OLV3_FIELDS.stage && !it[OLV3_FIELDS.stage]) it[OLV3_FIELDS.stage] = it.sales_stage;

				// Client script rules for items
				if (it.sales_stage === "Closed Won") {
					it.forecast = "Include";
					it.custom_forecast = "Include";
				} else if (!it.forecast) {
					it.forecast = it.custom_forecast || ""; // blank stays blank (not Include)
				}
				if (it.sales_stage === "Closed Won" || it.sales_stage === "Closed Lost") {
					if (!it.custom_closure_date) {
						it.custom_closure_date = frappe.datetime.get_today();
					}
				}

				if (!it.doctype) it.doctype = "Opportunity Item";

				// Sanitize ORC and commission fields
				if (it.orc) {
					if (it.commission_type === "Rate" || !it.commission_type || (it.commission_type !== "Unit Rate" && it.commission_type !== "Value")) {
						it.commission_type = "Unit Rate";
					}
					if (it.rate_value === undefined || it.rate_value === null) {
						it.rate_value = "0";
					}
				} else {
					it.commission_type = "";
					if (it.rate_value === undefined || it.rate_value === null) {
						it.rate_value = "0";
					}
				}
			});

			// Highest stage & probability sync among items
			let maxStageVal = -1;
			let maxStageName = "";
			this.doc.items.forEach(it => {
				const val = salesStagesMap[it.sales_stage];
				if (val !== undefined && val > maxStageVal) {
					maxStageVal = val;
					maxStageName = it.sales_stage;
				}
			});
			if (maxStageName) {
				this.doc.sales_stage = maxStageName;
				this.doc.probability = maxStageVal;
			} else if (this.doc.sales_stage && salesStagesMap[this.doc.sales_stage] !== undefined) {
				this.doc.probability = salesStagesMap[this.doc.sales_stage];
			}

			// Opportunity Amount calculation (Option 2: only sum Closed Won items with forecast="Include")
			const wonList = [];
			this.doc.items.forEach(it => {
				const amt = Number(it.amount) || 0;
				const fc = it.forecast || "";
				if (it.sales_stage === "Closed Won" && fc === "Include") {
					wonList.push(amt);
				}
			});
			this.doc.opportunity_amount = wonList.reduce((acc, curr) => acc + curr, 0);

			// Sync expected_closing if parent does not have one and item has expected_date
			if (!this.doc.expected_closing) {
				const firstItemWithExp = this.doc.items.find(x => x.expected_date);
				if (firstItemWithExp && firstItemWithExp.expected_date) {
					this.doc.expected_closing = firstItemWithExp.expected_date;
				}
			}
		}
		const oldQuoted = this.doc ? this.doc._quoted_item_codes : [];
		const oldWon = this.doc ? this.doc._won_item_codes : [];
		const oldReqInfo = this.doc ? this.doc._req_product_info : {};
		const oldSQs = this.doc ? this.doc._supplier_quotations : [];
		const oldBest = this.doc ? this.doc._best_buy_prices : {};
		const oldActLogs = this.doc ? this.doc._activity_logs : [];

		const r = await frappe.call({ method: "frappe.client.save", args: { doc: this.doc } });
		this.doc = r.message;
		if (Array.isArray(this.doc.items)) {
			this.doc.items.forEach((it, idx) => {
				const k = it.name || it.item_code || idx;
				const savedDisc = itemDiscounts[k];
				if (savedDisc !== undefined && !flt(it[OLV3_FIELDS.discPct])) {
					it[OLV3_FIELDS.discPct] = savedDisc;
					it.custom_discount_percentage = savedDisc;
					it.discount_percentage = savedDisc;
				}
			});
		}
		this.doc._quoted_item_codes = oldQuoted;
		this.doc._won_item_codes = oldWon;
		this.doc._req_product_info = oldReqInfo;
		this.doc._supplier_quotations = oldSQs;
		this.doc._best_buy_prices = oldBest;
		this.doc._activity_logs = oldActLogs;

		// Immediately reload fresh activity logs from backend
		try {
			const logRes = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_opportunity_history_logs",
				args: { opportunity: this.doc.name }
			});
			if (logRes && logRes.message) {
				this.doc._activity_logs = logRes.message;
			}
		} catch (e) { }
		return this.doc;
	}

	getItemInfo(code) {
		if (!code) return { item_code: "", item_name: "" };
		if (this._item_info_cache && this._item_info_cache[code]) {
			return this._item_info_cache[code];
		}
		if (this.doc && this.doc._req_product_info && this.doc._req_product_info[code]) {
			return this.doc._req_product_info[code];
		}
		const inItems = (this.doc && this.doc.items ? this.doc.items : []).find((x) => x.item_code === code);
		if (inItems) return inItems;
		if (this.catalog) {
			const inCat = this.catalog.find((x) => x.name === code);
			if (inCat) return inCat;
		}
		return { item_code: code, item_name: code };
	}

	async loadOpportunityTasks(force = false) {
		if (!this.doc || !this.doc.name) return [];
		if (this._tasks && !force) return this._tasks;
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_opportunity_tasks",
				args: { opportunity: this.doc.name }
			});
			this._tasks = res && res.message ? res.message : [];
		} catch (e) {
			this._tasks = [];
		}
		return this._tasks;
	}

	renderPlan(doc) {
		const esc = frappe.utils.escape_html;
		const F = OLV3_FIELDS;
		const items = doc.items || [];
		const hasReq = Array.isArray(doc[F.reqTable]) || frappe.meta.has_field("Opportunity", F.reqTable);
		const reqs = hasReq ? (doc[F.reqTable] || []) : [];
		const reqProdTable = F.reqProdTable || "custom_requirement_products";
		const hasReqProd = Array.isArray(doc[reqProdTable]) || frappe.meta.has_field("Opportunity", reqProdTable);
		const reqProds = hasReqProd ? (doc[reqProdTable] || []) : [];

		const quotedCodes = new Set(doc._quoted_item_codes || []);
		const wonCodes = new Set(doc._won_item_codes || []);

		// Helper to get item display info (name, brand, item_group) even if not in doc.items
		const getItemInfo = (code) => this.getItemInfo(code);

		// Helper to detect if an item is accepted / won / quoted
		const getItemStatus = (itemCode) => {
			const it = items.find((x) => x.item_code === itemCode);
			const stage = it ? (it[F.stage] || it.sales_stage || "") : "";
			const isWon = stage === "Closed Won" || wonCodes.has(itemCode) || (doc.status === "Closed Won" && (wonCodes.has(itemCode) || quotedCodes.has(itemCode) || stage === "Closed Won"));
			if (isWon) return { type: "won", label: "✓ Accepted (Won)" };
			const isQuoted = quotedCodes.has(itemCode);
			if (isQuoted) return { type: "quoted", label: "✓ Accepted (Quoted)" };
			return null;
		};

		// Helper to check if a requirement has any accepted solution
		const isReqMet = (reqName) => {
			if (!reqName) return false;
			const linked = reqProds.filter((p) => p.requirement === reqName);
			return linked.some((p) => getItemStatus(p.item_code) !== null);
		};

		// Keep requirement rows in sync with accepted solution state
		reqs.forEach((r) => {
			const acc = isReqMet(r.requirement) ? 1 : 0;
			r.met = acc;
			r.is_met = acc;
			if (acc && !r.met_on) {
				r.met_on = (frappe.datetime.now_datetime ? frappe.datetime.now_datetime() : frappe.datetime.get_today());
				r.met_by = r.met_by || frappe.session.user;
			} else if (!acc) {
				r.met_on = null;
				r.met_by = null;
			}
		});

		// Active requirement selection state:
		// Default to null (show all). When clicked, filter by that requirement.
		if (this.activeReqIdx !== undefined && this.activeReqIdx !== null) {
			if (this.activeReqIdx >= reqs.length || this.activeReqIdx < 0) {
				this.activeReqIdx = null;
			}
		} else {
			this.activeReqIdx = null;
		}

		const activeReq = (this.activeReqIdx !== null && reqs[this.activeReqIdx]) ? reqs[this.activeReqIdx] : null;

		// Active proposed solution selection state:
		if (this.activeSolCode === undefined) {
			this.activeSolCode = null;
		}

		// Item amount map for revenue calculations
		const itemAmountMap = {};
		items.forEach((it) => {
			const a = flt(it.amount) || (flt(it.rate) * (flt(it.qty) || 1)) || 0;
			itemAmountMap[it.item_code] = (itemAmountMap[it.item_code] || 0) + a;
		});

		const fmtLakh = (v) => {
			const n = flt(v);
			if (!n) return "₹0L";
			const lk = n / 100000;
			return "₹" + parseFloat(lk.toFixed(2)) + "L";
		};

		// Trigger background task fetch if not loaded yet
		if (!this._tasks && !this._tasks_loading) {
			this._tasks_loading = true;
			this.loadOpportunityTasks(true).then(() => {
				this._tasks_loading = false;
				this.renderPlan(this.doc);
			});
		}

		const today = frappe.datetime.get_today();
		const allTasks = (this._tasks || []).map((t) => {
			const isDone = (t.status === "Completed" || t.status === "Closed");
			const dStr = t.exp_end_date ? String(t.exp_end_date).slice(0, 10) : "";
			const isOverdue = !isDone && Boolean(dStr && dStr < today);
			return {
				...t,
				isDone,
				isOverdue
			};
		});

		const isTaskForProduct = (t, prodCode, prodName) => {
			if (!t) return false;
			if (Array.isArray(t.products)) {
				if (t.products.some((p) => (typeof p === "object" ? (p.item_code || p.name) : p) === prodCode)) return true;
			}
			if (t.item_code === prodCode) return true;
			const codeLower = (prodCode || "").toLowerCase();
			const nameLower = (prodName || "").toLowerCase();
			const subjLower = (t.subject || t.title || "").toLowerCase();
			const descLower = (t.description || t.body || "").toLowerCase();
			if (nameLower && nameLower.length > 2 && (subjLower.includes(nameLower) || descLower.includes(nameLower))) return true;
			if (codeLower && (subjLower.includes(codeLower) || descLower.includes(codeLower))) return true;
			return false;
		};

		const isTaskForRequirement = (t, reqObj) => {
			if (!reqObj || !reqObj.requirement) return false;
			const reqText = reqObj.requirement.toLowerCase();
			const subjLower = (t.subject || t.title || "").toLowerCase();
			const descLower = (t.description || t.body || "").toLowerCase();
			if (subjLower.includes(reqText) || descLower.includes(reqText)) return true;

			const prodsInReq = reqProds.filter((p) => p.requirement === reqObj.requirement);
			return prodsInReq.some((p) => {
				const it = getItemInfo(p.item_code);
				return isTaskForProduct(t, p.item_code, it.item_name || p.item_code);
			});
		};

		// ---- CARD 1: Business Requirements
		const metCount = reqs.filter((r) => r.met || r.is_met).length;
		const withoutProdCount = reqs.filter((r) => !reqProds.some((p) => p.requirement === r.requirement)).length;

		const reqHtml = !hasReq
			? `<div class="sub" style="color:#6b7190">Add Table field <b>${F.reqTable}</b> on Opportunity to use this card.</div>`
			: (reqs.length ? reqs.map((r, i) => {
				const d = (v) => v ? moment(v).format("D MMM") : "";
				const who = r.added_by ? ((frappe.user_info(r.added_by) || {}).fullname || r.added_by) : "";
				const isMet = Boolean(r.met || r.is_met || isReqMet(r.requirement));
				const linkedProds = reqProds.filter((p) => p.requirement === r.requirement);
				const solCount = linkedProds.length;
				const isActive = (i === this.activeReqIdx);

				let reqAmt = 0;
				linkedProds.forEach((p) => {
					const itInfo = getItemInfo(p.item_code);
					const itemAmt = itemAmountMap[p.item_code] || flt(itInfo.amount) || (flt(itInfo.rate) * (flt(itInfo.qty) || 1)) || flt(itInfo.standard_rate) || 0;
					reqAmt += itemAmt;
				});

				let badgeHtml = "";
				if (solCount === 0) {
					badgeHtml = `<span class="olv3-req-badge none">No product</span>`;
				} else {
					const prodLabel = solCount === 1 ? "1 product" : `${solCount} products`;
					badgeHtml = `<span class="olv3-req-badge">${prodLabel}${reqAmt > 0 ? ` · ${fmtLakh(reqAmt)}` : ""}</span>`;
				}

				const metaParts = [];
				if (r.added_on) metaParts.push("Added " + d(r.added_on));
				if (who) metaParts.push(who);
				if (isMet) metaParts.push(`<span class="met">Met${r.met_on ? ' ' + d(r.met_on) : ''}</span>`);
				const meta = metaParts.join(" · ");

				return `
				<div class="olv3-req-item ${isMet ? "on" : ""} ${isActive ? "active" : ""}" data-req-idx="${i}">
					<button type="button" class="olv3-req-ck ${isMet ? "on" : ""}" data-act="req-ck-info" data-req-idx="${i}" title="${isMet ? 'Requirement met (solution accepted)' : 'Requirement unmet (no accepted solution)'}">
						${isMet ? `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>` : ""}
					</button>
					<div class="olv3-req-body">
						<div class="olv3-req-title">${esc(r.requirement || "")}</div>
						<div class="olv3-req-meta">${meta}</div>
					</div>
					<div class="olv3-req-aside">
						${badgeHtml}
					</div>
				</div>`;
			}).join("") : `<div class="sub" style="color:#6b7190;padding:8px 0">No requirements yet.</div>`)
			+ (this.canWrite(doc) ? `<div class="olv3-addrow olv3-req-form" style="display:none">
					<div class="olv3-req-form-fields">
						<input class="olv3-req-input" placeholder="Describe the business requirement...">
					</div>
					<div class="olv3-req-form-actions">
						<button type="button" class="olv3-btn ghost" data-act="req-cancel">Cancel</button>
						<button type="button" class="olv3-btn" data-act="req-save">Add</button>
					</div>
				</div>
				<button class="olv3-plan-add-btn" data-act="req-add"><span style="font-size:15px;line-height:1">+</span> Add requirement</button>` : "");

		// Helper to get brand avatar colors matching Image 2
		const getSolAvatar = (brand, name) => {
			const str = (brand || name || "").trim();
			const first = str ? str[0].toUpperCase() : "?";
			const lower = str.toLowerCase();
			if (lower.includes("forti")) return { char: "F", bg: "#fee2e2", color: "#dc2626" };
			if (lower.includes("sonic") || lower.includes("soc")) return { char: "S", bg: "#ffedd5", color: "#c2410c" };
			if (lower.includes("micro") || lower.includes("ms")) return { char: "M", bg: "#e0f2fe", color: "#0284c7" };
			if (lower.includes("ztna") || lower.includes("zero")) return { char: "Z", bg: "#f3e8ff", color: "#7c3aed" };
			if (lower.includes("cisco")) return { char: "C", bg: "#e0e7ff", color: "#4338ca" };

			const PAL = [
				["#fee2e2", "#dc2626"],
				["#ffedd5", "#c2410c"],
				["#e0f2fe", "#0284c7"],
				["#f3e8ff", "#7c3aed"],
				["#e0e7ff", "#4338ca"],
				["#dcfce7", "#15803d"]
			];
			let h = 0;
			for (let idx = 0; idx < str.length; idx++) h = (h * 31 + str.charCodeAt(idx)) % 997;
			const p = PAL[h % PAL.length];
			return { char: first, bg: p[0], color: p[1] };
		};

		// ---- CARD 2: Proposed Solution
		let displayedSolList = [];
		if (activeReq) {
			displayedSolList = reqProds.filter((p) => p.requirement === activeReq.requirement && p.item_code);
		} else {
			const seen = {};
			reqProds.forEach((p) => {
				if (!p.item_code) return;
				if (!seen[p.item_code]) {
					seen[p.item_code] = {
						item_code: p.item_code,
						requirement: p.requirement
					};
					displayedSolList.push(seen[p.item_code]);
				}
			});
		}

		let solHtml = "";
		if (displayedSolList.length) {
			solHtml = displayedSolList.map((p) => {
				const it = getItemInfo(p.item_code);
				const av = getSolAvatar(it.brand, it.item_name || p.item_code);
				const nm = it.item_name || it.item_code || p.item_code;
				const amt = itemAmountMap[p.item_code] || flt(it.amount) || (flt(it.rate) * (flt(it.qty) || 1)) || flt(it.standard_rate) || 0;

				// Tasks count for this product
				const prodTasks = allTasks.filter((t) => isTaskForProduct(t, p.item_code, nm));
				const openTasks = prodTasks.filter((t) => !t.isDone);
				const overdueTasks = openTasks.filter((t) => t.isOverdue);

				let taskBadge = "";
				if (openTasks.length > 0) {
					if (overdueTasks.length > 0) {
						taskBadge = `<span class="olv3-sol-task-pill overdue">${openTasks.length} task${openTasks.length > 1 ? "s" : ""} · ${overdueTasks.length} overdue</span>`;
					} else {
						taskBadge = `<span class="olv3-sol-task-pill">${openTasks.length} task${openTasks.length > 1 ? "s" : ""}</span>`;
					}
				} else {
					taskBadge = `<span class="olv3-sol-no-task">No open task</span>`;
				}

				const isSolActive = (p.item_code === this.activeSolCode);
				return `
				<div class="olv3-sol-row ${isSolActive ? 'active' : ''}" data-prod-code="${esc(p.item_code)}">
					<span class="olv3-sol-avatar" style="background:${av.bg};color:${av.color}">${esc(av.char)}</span>
					<div class="olv3-sol-info">
						<div class="olv3-sol-name">${esc(nm)}</div>
						<div class="olv3-sol-bottom">
							<span class="olv3-sol-cat">${esc(it.item_group || it.brand || "Product")}</span>
							${taskBadge}
						</div>
					</div>
					<div class="olv3-sol-val">${amt > 0 ? fmtLakh(amt) : "—"}</div>
				</div>`;
			}).join("");
		} else {
			solHtml = `<div class="sub" style="color:#6b7190;padding:8px 0">${activeReq ? 'No solutions linked to this requirement.' : 'No proposed solutions yet.'}</div>`;
		}

		// Calculate unlinked items total (only show footnote if requirements have been added)
		const linkedItemCodes = new Set(reqProds.map((p) => p.item_code).filter(Boolean));
		const unlinkedAmt = items.filter((it) => !linkedItemCodes.has(it.item_code) && !linkedItemCodes.has(it.item_name)).reduce((t, it) => t + (flt(it.amount) || (flt(it.rate) * (flt(it.qty) || 1))), 0);
		const showUnlinked = (reqs.length > 0 || reqProds.length > 0) && unlinkedAmt > 0;

		const solFootHtml = `
			<div class="olv3-sol-foot">
				${this.canWrite(doc) ? `<button class="olv3-plan-add-btn" data-act="add-product-btn"><span style="font-size:15px;line-height:1">+</span> Add product</button>` : ""}
				${showUnlinked ? `<span class="olv3-sol-unlinked">${fmtLakh(unlinkedAmt)} not linked to a requirement</span>` : ""}
			</div>`;

		// ---- CARD 3: Tasks
		let displayedTasks = [];
		let taskFilterContext = "";
		if (this.activeSolCode) {
			const it = getItemInfo(this.activeSolCode);
			const nm = it.item_name || it.item_code || this.activeSolCode;
			displayedTasks = allTasks.filter((t) => isTaskForProduct(t, this.activeSolCode, nm));
			taskFilterContext = `For: <b>${esc(nm)}</b>`;
		} else if (activeReq) {
			displayedTasks = allTasks.filter((t) => isTaskForRequirement(t, activeReq));
			taskFilterContext = `For: <b>${esc(activeReq.requirement)}</b>`;
		} else {
			displayedTasks = allTasks;
		}

		const totalOpenTasks = displayedTasks.filter((t) => !t.isDone).length;
		const totalOverdueTasks = displayedTasks.filter((t) => !t.isDone && t.isOverdue).length;

		let tasksHtml = "";
		if (displayedTasks.length) {
			tasksHtml = displayedTasks.map((t) => {
				const isDone = t.isDone;
				const isOverdue = t.isOverdue;

				// Determine product tag for task
				let prodTag = "";
				if (t.products && t.products.length) {
					const p0 = t.products[0];
					const pName = p0.item_name || p0.item_code || (typeof p0 === "string" ? p0 : "");
					if (pName) prodTag = `<span class="olv3-task-prod-pill">${esc(pName)}</span>`;
				} else {
					const matchIt = items.find((it) => (t.subject && t.subject.includes(it.item_name || it.item_code)) || (t.description && t.description.includes(it.item_code)));
					if (matchIt) {
						prodTag = `<span class="olv3-task-prod-pill">${esc(matchIt.item_name || matchIt.item_code)}</span>`;
					}
				}

				let dueHtml = "";
				if (isDone) {
					const dStr = t.completed_on || t.modified || t.creation;
					dueHtml = `<span class="olv3-task-due done">Done · ${moment(dStr).format("D MMM")}</span>`;
				} else if (isOverdue) {
					dueHtml = `<span class="olv3-task-due overdue">Overdue · ${moment(t.exp_end_date).format("D MMM")}</span>`;
				} else if (t.exp_end_date) {
					dueHtml = `<span class="olv3-task-due">Due ${moment(t.exp_end_date).format("D MMM")}</span>`;
				}

				const who = t.assignee || (t.owner ? ((frappe.user_info(t.owner) || {}).fullname || t.owner) : "");

				return `
				<div class="olv3-task-item ${isDone ? 'is-done' : ''}" data-task-id="${esc(t.name)}">
					<button type="button" class="olv3-task-ck ${isDone ? 'checked' : ''}" data-act="toggle-task" data-task-id="${esc(t.name)}" title="${isDone ? 'Mark as Open' : 'Mark as Completed'}">
						${isDone ? `<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>` : ''}
					</button>
					<div class="olv3-task-main">
						<div class="olv3-task-title ${isDone ? 'done' : ''}">${esc(t.subject || t.title)}</div>
						<div class="olv3-task-meta">
							${prodTag}
							${who ? `<span class="olv3-task-user">${esc(who)}</span>` : ""}
							${dueHtml}
						</div>
					</div>
				</div>`;
			}).join("");
		} else {
			const emptyMsg = this.activeSolCode
				? "No tasks linked to this product."
				: activeReq
					? "No tasks linked to this requirement."
					: "No tasks created yet.";
			tasksHtml = `<div class="sub" style="color:#6b7190;padding:8px 0">${emptyMsg}</div>`;
		}

		if (this.canWrite(doc)) {
			tasksHtml += `<button class="olv3-plan-add-btn" data-act="add-task-btn"><span style="font-size:15px;line-height:1">+</span> Add task</button>`;
		}

		// Full 3-card HTML layout
		const html = `
			<div class="olv3-card">
				<div class="olv3-plan-head">
					<div>
						<b class="olv3-plan-title">Business Requirements</b>
						${withoutProdCount > 0 ? `<div class="olv3-plan-sub">${withoutProdCount} without a product</div>` : ""}
					</div>
					${hasReq && reqs.length ? `<span class="olv3-rqcount">${metCount} of ${reqs.length} met</span>` : ""}
				</div>
				${reqHtml}
			</div>
			<div class="olv3-card">
				<div class="olv3-plan-head">
					<div style="min-width:0">
						<b class="olv3-plan-title">Proposed Solution</b>
						${activeReq ? `<div class="olv3-plan-sub-sol" title="${esc(activeReq.requirement)}" data-full-text="${esc(activeReq.requirement)}">For: <b>${esc(activeReq.requirement)}</b></div>` : ""}
					</div>
					${(activeReq || this.activeSolCode) ? `<button type="button" class="olv3-plan-link" data-act="edit-or-view-all">View all</button>` : (this.canWrite(doc) ? `<button type="button" class="olv3-plan-link" data-act="edit-or-view-all">Edit</button>` : "")}
				</div>
				${solHtml}
				${solFootHtml}
			</div>
			<div class="olv3-card">
				<div class="olv3-plan-head">
					<div style="min-width:0">
						<b class="olv3-plan-title">Tasks</b>
						${taskFilterContext ? `<div class="olv3-plan-sub-sol" title="${esc(taskFilterContext)}" data-full-text="${esc(taskFilterContext)}">${taskFilterContext}</div>` : ""}
					</div>
					${displayedTasks.length ? `
						<span class="olv3-task-count ${totalOverdueTasks > 0 ? 'overdue' : ''}">
							${totalOpenTasks} open${totalOverdueTasks > 0 ? ` · ${totalOverdueTasks} overdue` : ''}
						</span>
					` : ""}
				</div>
				${tasksHtml}
			</div>`;

		const $box = this.$content.find("#olv3-plan").html(html);

		// Selecting / toggling a requirement to filter proposed solutions and tasks
		$box.find(".olv3-req-item").on("click", (e) => {
			if ($(e.target).closest("button").length) return;
			const idx = +$(e.currentTarget).data("req-idx");
			if (this.activeReqIdx === idx) {
				this.activeReqIdx = null;
			} else {
				this.activeReqIdx = idx;
			}
			this.activeSolCode = null;
			this.renderPlan(this.doc);
		});

		// Selecting / toggling a proposed solution to filter tasks and auto-populate add task
		$box.find(".olv3-sol-row").on("click", (e) => {
			if ($(e.target).closest("button").length) return;
			const code = $(e.currentTarget).data("prod-code");
			if (this.activeSolCode === code) {
				this.activeSolCode = null;
			} else {
				this.activeSolCode = code;
			}
			this.renderPlan(this.doc);
		});

		// Edit or View all button click
		$box.find('[data-act="edit-or-view-all"]').on("click", () => {
			if (this.activeSolCode) {
				this.activeSolCode = null;
				this.renderPlan(this.doc);
			} else if (this.activeReqIdx !== null) {
				this.activeReqIdx = null;
				this.renderPlan(this.doc);
			} else {
				$box.find('[data-act="add-product-btn"]').trigger("click");
			}
		});

		// Informative click on requirement status check
		$box.find('[data-act="req-ck-info"]').on("click", (e) => {
			e.stopPropagation();
			const i = +$(e.currentTarget).data("req-idx");
			const row = (this.doc[F.reqTable] || [])[i];
			if (!row) return;
			const isMet = isReqMet(row.requirement);
			if (isMet) {
				frappe.show_alert({
					message: __("Requirement is met because a proposed solution has been accepted (Quoted or Won)."),
					indicator: "green"
				});
			} else {
				frappe.show_alert({
					message: __("Requirement is marked as met automatically when a proposed solution is accepted (Quoted or Won)."),
					indicator: "blue"
				});
			}
		});

		// Add product button in Proposed Solution card
		$box.find('[data-act="add-product-btn"]').on("click", () => {
			this.openPicker("New", null, {
				onAddBatch: async (itemsList) => {
					if (!itemsList || !itemsList.length) return;
					this._item_info_cache = this._item_info_cache || {};

					let reqTarget = activeReq ? activeReq.requirement : ((this.doc[F.reqTable] || [])[0] || {}).requirement || "";
					if (!reqTarget) {
						reqTarget = "General Requirement";
						if (!this.doc[F.reqTable]) this.doc[F.reqTable] = [];
						if (!this.doc[F.reqTable].some((r) => r.requirement === reqTarget)) {
							this.doc[F.reqTable].push({
								doctype: "Opportunity Requirement",
								requirement: reqTarget,
								met: 0,
								is_met: 0,
								added_on: (frappe.datetime.now_datetime ? frappe.datetime.now_datetime() : frappe.datetime.get_today()),
								added_by: frappe.session.user
							});
						}
					}

					let addedCount = 0;
					for (const itemRow of itemsList) {
						this._item_info_cache[itemRow.item_code] = itemRow;
						const alreadyLinked = (this.doc[reqProdTable] || []).some(
							(p) => p.requirement === reqTarget && p.item_code === itemRow.item_code
						);
						if (!alreadyLinked) {
							const reqProd = {
								doctype: "Opportunity Requirement Product",
								requirement: reqTarget,
								item_code: itemRow.item_code
							};
							this.doc[reqProdTable] = (this.doc[reqProdTable] || []).concat([reqProd]);
							addedCount++;
						}
					}

					await this.saveDoc();
					this.rerender();
					frappe.show_alert({
						message: addedCount === 1 ? __("Proposed solution added") : __("{0} proposed solutions added", [addedCount]),
						indicator: "green"
					});
				},
				onAdd: async (itemRow) => {
					this._item_info_cache = this._item_info_cache || {};
					this._item_info_cache[itemRow.item_code] = itemRow;

					let reqTarget = activeReq ? activeReq.requirement : ((this.doc[F.reqTable] || [])[0] || {}).requirement || "";
					if (!reqTarget) {
						reqTarget = "General Requirement";
						if (!this.doc[F.reqTable]) this.doc[F.reqTable] = [];
						if (!this.doc[F.reqTable].some((r) => r.requirement === reqTarget)) {
							this.doc[F.reqTable].push({
								doctype: "Opportunity Requirement",
								requirement: reqTarget,
								met: 0,
								is_met: 0,
								added_on: (frappe.datetime.now_datetime ? frappe.datetime.now_datetime() : frappe.datetime.get_today()),
								added_by: frappe.session.user
							});
						}
					}

					const alreadyLinked = (this.doc[reqProdTable] || []).some(
						(p) => p.requirement === reqTarget && p.item_code === itemRow.item_code
					);
					if (!alreadyLinked) {
						const reqProd = {
							doctype: "Opportunity Requirement Product",
							requirement: reqTarget,
							item_code: itemRow.item_code
						};
						this.doc[reqProdTable] = (this.doc[reqProdTable] || []).concat([reqProd]);
					}

					await this.saveDoc();
					this.rerender();
					frappe.show_alert({ message: __("Proposed solution added"), indicator: "green" });
				}
			});
		});

		// Unlink proposed solution from active requirement
		$box.find('[data-act="unlink-req-sol"]').on("click", (e) => {
			e.stopPropagation();
			if (!activeReq) return;
			const prodCode = String($(e.currentTarget).data("prod-code"));
			const it = getItemInfo(prodCode);
			const prodName = it ? (it.item_name || it.item_code) : prodCode;
			frappe.confirm(
				__("Remove <b>{0}</b> from requirement <i>{1}</i>?", [frappe.utils.escape_html(prodName), frappe.utils.escape_html(activeReq.requirement)]),
				async () => {
					this.doc[reqProdTable] = (this.doc[reqProdTable] || []).filter(
						(p) => !(p.requirement === activeReq.requirement && p.item_code === prodCode)
					);
					await this.saveDoc();
					this.rerender();
					frappe.show_alert({ message: __("Solution removed from requirement"), indicator: "green" });
				}
			);
		});

		// Remove solution from all requirements
		$box.find('[data-act="delete-all-sol-item"]').on("click", (e) => {
			e.stopPropagation();
			const prodCode = String($(e.currentTarget).data("prod-code"));
			const it = getItemInfo(prodCode);
			const prodName = it ? (it.item_name || it.item_code) : prodCode;
			frappe.confirm(
				__("Remove solution <b>{0}</b> from all requirements?", [frappe.utils.escape_html(prodName)]),
				async () => {
					this.doc[reqProdTable] = (this.doc[reqProdTable] || []).filter((p) => p.item_code !== prodCode);
					await this.saveDoc();
					this.rerender();
					frappe.show_alert({ message: __("Solution removed from all requirements"), indicator: "green" });
				}
			);
		});

		// Create Task for a proposed solution
		$box.find('[data-act="create-sol-task"]').on("click", (e) => {
			e.stopPropagation();
			const prodCode = String($(e.currentTarget).data("prod-code"));
			const it = this.getItemInfo(prodCode);
			const prodName = it ? (it.item_name || it.item_code) : prodCode;
			let reqText = "";
			if (activeReq) {
				reqText = activeReq.requirement || "";
			} else {
				const matching = reqProds.filter((p) => p.item_code === prodCode).map((p) => p.requirement).filter(Boolean);
				if (matching.length) reqText = matching.join(", ");
			}
			this.openActForm("Task", null, {
				item_code: prodCode,
				item_name: prodName,
				products: [prodCode],
				requirement: reqText,
				subject: `Follow up on ${prodName}`,
				body: `Proposed Solution: ${prodName} (${prodCode})${reqText ? '\nRequirement: ' + reqText : ''}`
			});
		});

		// Toggle task completion status
		$box.find('[data-act="toggle-task"]').on("click", async (e) => {
			e.stopPropagation();
			const taskId = String($(e.currentTarget).data("task-id"));
			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.toggle_task_status",
					args: { task_id: taskId }
				});
				if (res && res.message) {
					const updated = res.message;
					const tk = (this._tasks || []).find((t) => t.name === taskId);
					if (tk) {
						tk.status = updated.status;
						tk.completed_on = updated.completed_on;
					}
					frappe.show_alert({
						message: updated.status === "Completed" ? __("Task completed") : __("Task marked open"),
						indicator: "green"
					});
					this.renderPlan(this.doc);
					if (this.renderActivity) this.renderActivity();
				}
			} catch (err) {
				frappe.show_alert({ message: __("Failed to update task status"), indicator: "red" });
			}
		});

		// Add new Task button
		$box.find('[data-act="add-task-btn"]').on("click", () => {
			let opts = {};
			if (this.activeSolCode) {
				const it = getItemInfo(this.activeSolCode);
				const nm = it.item_name || it.item_code || this.activeSolCode;
				opts = {
					requirement: activeReq ? activeReq.requirement : "",
					item_code: this.activeSolCode,
					item_name: nm,
					products: [this.activeSolCode], // ONLY this one item!
					subject: `Follow up on ${nm}`,
					body: activeReq ? `Requirement: ${activeReq.requirement}\nProduct: ${nm}` : `Product: ${nm}`
				};
			} else if (activeReq) {
				const linked = reqProds.filter((p) => p.requirement === activeReq.requirement && p.item_code);
				const p0 = linked.length ? getItemInfo(linked[0].item_code) : null;
				opts = {
					requirement: activeReq.requirement,
					item_code: p0 ? p0.item_code : null,
					item_name: p0 ? (p0.item_name || p0.item_code) : null,
					products: p0 ? [p0.item_code] : [],
					subject: p0 ? `Follow up on ${p0.item_name || p0.item_code}` : `Task for ${activeReq.requirement}`,
					body: `Requirement: ${activeReq.requirement}${p0 ? '\nProduct: ' + (p0.item_name || p0.item_code) : ''}`
				};
			}
			this.openActForm("Task", null, opts);
		});

		// Edit existing Task
		$box.find(".olv3-task-main, [data-act='edit-task']").on("click", (e) => {
			e.stopPropagation();
			const taskId = String($(e.currentTarget).closest(".olv3-task-item").data("task-id"));
			if (taskId) this.openActForm("Task", taskId);
		});

		// Delete requirement
		$box.find('[data-act="del-req"]').on("click", (e) => {
			e.stopPropagation();
			const reqIdx = +$(e.currentTarget).data("req-idx");
			const reqObj = (this.doc[F.reqTable] || [])[reqIdx];
			if (!reqObj) return;

			frappe.confirm(
				__("Are you sure you want to delete requirement <b>{0}</b>?", [frappe.utils.escape_html(reqObj.requirement)]),
				async () => {
					this.doc[F.reqTable].splice(reqIdx, 1);
					this.doc[reqProdTable] = (this.doc[reqProdTable] || []).filter(
						(p) => p.requirement !== reqObj.requirement
					);
					if (this.activeReqIdx >= (this.doc[F.reqTable] || []).length) {
						this.activeReqIdx = null;
					}
					await this.saveDoc();
					this.rerender();
					frappe.show_alert({ message: __("Requirement removed"), indicator: "green" });
				}
			);
		});

		if (!hasReq || !this.canWrite(doc)) return;
		const $row = $box.find(".olv3-addrow"), $add = $box.find('[data-act="req-add"]');

		$add.on("click", () => {
			$row.show();
			$add.hide();
			$row.find(".olv3-req-input").val("").trigger("focus");
		});

		$box.find('[data-act="req-cancel"]').on("click", () => {
			$row.hide();
			$add.show();
		});

		const saveReq = async () => {
			const t = ($row.find(".olv3-req-input").val() || "").trim();
			if (!t) return;
			const newReq = {
				doctype: "Opportunity Requirement",
				requirement: t,
				met: 0,
				is_met: 0,
				added_on: (frappe.datetime.now_datetime ? frappe.datetime.now_datetime() : frappe.datetime.get_today()),
				added_by: frappe.session.user
			};
			this.doc[F.reqTable] = (this.doc[F.reqTable] || []).concat([newReq]);

			// Automatically select newly added requirement
			this.activeReqIdx = (this.doc[F.reqTable] || []).length - 1;
			await this.saveDoc();
			this.rerender();
		};

		$box.find('[data-act="req-save"]').on("click", saveReq);
		$row.find(".olv3-req-input").on("keydown", (e) => { if (e.key === "Enter") saveReq(); });
	}

	rerender() {
		this.renderHero(this.doc);
		this.renderKpis(this.doc);
		this.renderStage(this.doc);
		this.renderRevFin(this.doc);
		this.renderPlan(this.doc);
		this.renderItems(this.doc);
		this.renderPriceRequests(this.doc);
		this.renderHealth(this.doc);
		this.renderHistory(this.doc);
		this.renderTeamAccess(this.doc);
	}

	itemChips(r) {
		const esc = frappe.utils.escape_html, F = OLV3_FIELDS;
		const chip = (t, bg, fg) => `<span class="olv3-chip" style="background:${bg};color:${fg}">${esc(t)}</span>`;
		const days = (d) => frappe.datetime.get_day_diff(d, frappe.datetime.get_today());
		const type = r[F.itemType] || "New";
		const TC = { Renewal: ["#d9f7ea", "#047857"], Additional: ["#e6f6f4", "#0f766e"], Upgrade: ["#f3e8ff", "#6d28d9"] }[type] || ["#e8edff", "#2f4de0"];
		const bc = this.brandColor(r.brand);
		let h = chip(type, TC[0], TC[1]);
		if (r.brand) h += chip(r.brand, bc[0], bc[1]);
		if (r[F.renId]) {
			h += chip("↻ " + r[F.renId], "#f5f3ff", "#6d28d9");
			if (r[F.renEnd]) {
				const d = days(r[F.renEnd]);
				h += chip(`Ends ${frappe.datetime.str_to_user(r[F.renEnd])} · ${d}d`, d <= 30 ? "#ffe4e6" : d <= 60 ? "#fff1d6" : "#e3f7ee", d <= 30 ? "#be123c" : d <= 60 ? "#92400e" : "#065f46");
			}
		}
		// no default: an item without a chosen forecast shows "Forecast pending"
		const fc = r[F.forecast] || r.forecast || "";
		if (!fc) h += chip("Forecast pending", "#fff1d6", "#92400e");
		else h += chip(fc, fc === "Exclude" ? "#f1f3f9" : "#d9f7ea", fc === "Exclude" ? "#6b7190" : "#065f46");
		if (r[F.orc] || r.orc) {
			const ct = r[F.orcType] || r.commission_type || "Unit Rate";
			const rawVal = r[F.orcValue] !== undefined && r[F.orcValue] !== null ? r[F.orcValue] : (r.rate_value !== undefined && r.rate_value !== null ? r.rate_value : 0);
			const val = flt(rawVal);
			const amt = ct === "Value" ? val : (flt(r.qty) || 1) * val;
			h += chip(`ORC (${esc(ct)}): ${format_currency(amt)}`, "#e6f6f4", "#0f766e");
		}
		return h;
	}

	async renderItems(doc) {
		const me = this;
		const canWrite = this.canWrite(doc);
		const canReorder = doc.docstatus !== 2 && (this.editIdx === null || this.editIdx === undefined) && canWrite;
		const esc = frappe.utils.escape_html, F = OLV3_FIELDS, closedStages = OLV3_CLOSED_STAGES;
		const cur = (v) => format_currency(v, doc.currency);
		const $box = this.$content.find("#olv3-items");
		const itemStages = await this.getItemStageList();
		const defaultStage = this.getDefaultItemStage();
		const items = doc.items || [];
		const STC = {
			"Initial Analysis": ["#f1f3f9", "#4b5270"],
			"POC/Demos/Webinar/Session": ["#e0f2fe", "#0369a1"],
			"Proposal": ["#e8edff", "#2f4de0"],
			"Negotiation": ["#fff1d6", "#92400e"],
			"Order Committed": ["#d1fae5", "#047857"],
			"Closed Won": ["#d9f7ea", "#065f46"],
			"Closed Lost": ["#ffe4e6", "#be123c"],
			"Dead": ["#f1f5f9", "#64748b"],
			"Prospecting": ["#f1f3f9", "#4b5270"],
			"Qualification": ["#e0f2fe", "#0369a1"]
		};
		const plain = (html) => $("<div>").html(html || "").text().replace(/\s+/g, " ").trim();
		const PEN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path><path d="M13.5 6.5l4 4"></path></svg>`;
		const BIN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"></path></svg>`;
		const DOC = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path><path d="M9 13h6M9 17h4"></path></svg>`;
		const GRIP = `<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" style="display:block;pointer-events:none;"><circle cx="9" cy="5" r="1.5"></circle><circle cx="9" cy="12" r="1.5"></circle><circle cx="9" cy="19" r="1.5"></circle><circle cx="15" cy="5" r="1.5"></circle><circle cx="15" cy="12" r="1.5"></circle><circle cx="15" cy="19" r="1.5"></circle></svg>`;



		const rowHtml = (r, i) => {
			const editing = this.editIdx === i;
			const bc = this.brandColor(r.brand);
			const itemName = (r.item_name || "").trim();
			const itemCode = (r.item_code || "").trim();
			const nm = itemName || itemCode || "Item";
			const subCode = itemCode && itemCode !== itemName ? `<span class="olv3-sub-item-code" style="font-weight:600;color:#334155;font-size:11px;line-height:1.3;">${esc(itemCode)}</span>` : "";
			const buy = r[F.buy] || 0;
			const disc = flt(r[F.discPct] !== undefined && r[F.discPct] !== null && r[F.discPct] !== "" ? r[F.discPct] : (r.custom_discount_percentage || r.discount_percentage || 0));
			const listRate = disc > 0 && disc < 100 ? (r.rate || 0) / (1 - disc / 100) : (flt(r.price) > flt(r.rate) ? flt(r.price) : (r.rate || 0));
			const discAmt = (listRate - (r.rate || 0)) * (r.qty || 0);
			const mg = buy ? (r.qty || 0) * ((r.rate || 0) - buy) : null;
			const stage = r[F.stage] || r.sales_stage || (itemStages.includes(doc.sales_stage) ? doc.sales_stage : "") || defaultStage;
			const sc = STC[stage] || this.brandColor(stage) || ["#e8edff", "#2f4de0"];
			const best = (doc._best_buy_prices && (doc._best_buy_prices[r.item_code] || doc._best_buy_prices[r.item_name])) || null;
			const bestLine = best ? `<div class="olv3-item-best-price">
				<span class="olv3-best-badge">Best ${esc(cur(best.rate))}</span>
				<span class="olv3-best-sep">·</span>
				<span class="olv3-best-sup">${esc(best.supplier)}</span>
				<span class="olv3-best-sep">·</span>
				<span class="olv3-best-cnt">${best.quotes_count || 1} replied</span>
			</div>` : "";
			const lostText = [r.opp_lost, r.opp_lost_reason].filter(Boolean).join(" · ");
			const lostLine = stage === "Closed Lost" && !r.__olv3_pending && (lostText || canWrite)
				? `<span class="olv3-lost-line ${lostText ? "" : "empty"}">${lostText ? `<b>${__("Lost reason")}:</b> <span class="tx" title="${esc(lostText)}">${esc(lostText)}</span>` : ""}${canWrite ? `<button type="button" data-act="lost-reason">${lostText ? __("Edit") : "+ " + __("Add lost reason")}</button>` : ""}</span>`
				: "";
			const sqChip = best ? `<span class="olv3-chip" style="background:#e0f2fe;color:#0369a1;font-weight:600">SQ received</span>` : "";

			const prod = `<span class="olv3-prod">
				<span class="ic" style="background:${bc[0]};color:${bc[1]}">${esc((r.brand || nm || "?")[0].toUpperCase())}</span>
				<span class="pm"><b class="olv3-item-name" title="${esc(nm)}" data-full-text="${esc(nm)}">${esc(nm)}</b>${subCode ? `<span class="ds">${subCode}</span>` : ""}
				<span class="olv3-chips">${sqChip}${this.itemChips(r)}</span>
				${bestLine}${lostLine}</span></span>`;
			const mgCell = `<span class="r mg olv3-icell-margin" data-label="Margin" style="font-weight:700;color:${mg === null ? "#9aa1bd" : mg < 0 ? "#be123c" : "#047857"}">${mg === null ? "—" : esc(cur(mg))}<span class="sm">${mg !== null && r.amount ? ((mg / r.amount) * 100).toFixed(1) + "%" : ""}</span></span>`;

			const days = (d) => frappe.datetime.get_day_diff(d, frappe.datetime.get_today());
			const expDateRaw = r[F.expDate] || r.expected_date;
			const isItemClosed = closedStages.includes(stage) || closedStages.includes(doc.sales_stage) || ["Closed", "Converted"].includes(doc.status);
			let expCellHtml = `<span style="color:#9aa1bd">—</span>`;
			if (expDateRaw) {
				const d = days(expDateRaw);
				const dateStr = frappe.datetime.str_to_user(expDateRaw);
				if (isItemClosed) {
					const tagText = (stage === "Closed Won" || doc.sales_stage === "Closed Won") ? "Won" : (stage === "Closed Lost" || doc.sales_stage === "Closed Lost") ? "Lost" : "Closed";
					const tagColor = tagText === "Won" ? "#047857" : "#64748b";
					expCellHtml = `<span class="exp-d">${esc(dateStr)}</span><span class="sm" style="color:${tagColor};font-weight:600">${tagText}</span>`;
				} else {
					const diffStr = d < 0 ? `${Math.abs(d)}d overdue` : `${d}d`;
					const diffColor = d < 0 ? "#be123c" : d <= 7 ? "#b45309" : "#64748b";
					expCellHtml = `<span class="exp-d">${esc(dateStr)}</span><span class="sm" style="color:${diffColor};font-weight:600">${esc(diffStr)}</span>`;
				}
			}

			const isPending = !!r.__olv3_pending;
			if (isPending && !editing) {
				const pFc = r[F.forecast] || r.forecast || "";
				const isWon = stage === "Closed Won";
				expCellHtml = `<input class="olv3-ei olv3-pend-exp" type="date" name="pexp" title="${__("Expected date")}" value="${esc(expDateRaw || "")}" style="width:100%;max-width:118px;padding:0 3px;font-size:11px;height:26px;${expDateRaw ? "" : "border-color:#f59e0b;background:#fffbeb;"}">`;
				const pStages = [...(itemStages || [])];
				if (stage && !pStages.includes(stage)) pStages.push(stage);
				const pStageOpts = pStages.map((sv) => `<option ${sv === stage ? "selected" : ""}>${esc(sv)}</option>`).join("");
				var pendingStrip = `<div class="olv3-pend-strip">
					<span class="olv3-pend-tag">● ${__("New item · not saved")}</span>
					<label>${__("Stage")} <span class="rq">*</span>
						<select class="olv3-ei olv3-pend-stage" name="pstage" title="${__("Sales stage")}">${pStageOpts}</select>
					</label>
					<label>${__("Forecast")} <span class="rq">*</span>
						<select class="olv3-ei" name="pfc" title="${isWon ? __("Closed Won items are always included in forecast") : __("Forecast")}" ${isWon ? "disabled" : ""} style="${pFc ? "" : "border-color:#f59e0b;background:#fffbeb;"}">
							<option value="" ${!pFc ? "selected" : ""}>${__("Select…")}</option>
							<option ${pFc === "Include" ? "selected" : ""}>Include</option>
							<option ${pFc === "Exclude" ? "selected" : ""}>Exclude</option>
						</select>
					</label>
					<span class="olv3-pend-hint">${__("Expected date")} <span class="rq">*</span> ${__("in the row")} ↑</span>
					<span class="btns">
						<button type="button" class="olv3-pend-del" data-act="pend-del">${__("Remove")}</button>
						<button type="button" class="olv3-pend-save" data-act="pend-save">${__("Save item")}</button>
					</span>
				</div>`;
			} else {
				var pendingStrip = "";
			}

			if (!editing) {
				return `<div class="olv3-irow ${isPending ? "olv3-pending" : ""}" data-i="${i}" draggable="${canReorder && !isPending ? 'true' : 'false'}"><div class="olv3-igrid">
					<span class="n olv3-icell-num" style="display:inline-flex;align-items:center;gap:3px;">
						${canReorder ? `<span class="olv3-drag-handle" title="Drag row to reorder" style="cursor:grab;display:inline-flex;align-items:center;justify-content:center;color:#94a3b8;user-select:none;margin-right:2px;">${GRIP}</span>` : ""}
						<span class="olv3-row-idx">${i + 1}</span>
					</span>${prod}
					<span class="r olv3-icell-qty" data-label="Qty">${r.qty || 0}</span>
					<span class="r olv3-icell-rate" data-label="Sell Price"><b>${esc(cur(r.rate || 0))}</b><span class="sm">${r.qty > 1 ? esc(cur(r.amount || 0)) : ""}</span></span>
					<span class="r olv3-icell-disc" data-label="Discount">${disc ? `<span class="olv3-disc">${disc}%</span><span class="sm">−${esc(cur(discAmt))}</span>` : `<span style="color:#9aa1bd">—</span>`}</span>
					<span class="r olv3-icell-buy" data-label="Buy Price">${buy ? esc(cur(buy)) : "—"}<span class="sm">${buy && r.qty > 1 ? esc(cur(buy * r.qty)) : ""}</span></span>
					${mgCell}
					<span class="c olv3-icell-stage" data-label="Stage"><span class="olv3-stg" style="background:${sc[0]};color:${sc[1]}">${esc(stage)}</span></span>
					<span class="c olv3-icell-exp" data-label="Expected Date">${expCellHtml}</span>
					<span class="olv3-acts">
						${canWrite ? `<button type="button" class="olv3-ib edit" title="Edit" aria-label="Edit" data-act="edit">${PEN}</button>` : ""}
						<button type="button" class="olv3-ib desc ${plain(r.description) ? "has" : ""}" title="Description" aria-label="Description" data-act="desc">${DOC}</button>
						${canWrite ? `<button type="button" class="olv3-ib del" title="Remove" aria-label="Remove" data-act="${isPending ? "pend-del" : "del"}">${BIN}</button>` : ""}
					</span>
				</div>${pendingStrip}</div>`;
			}

			const orcOn = Boolean(r[F.orc] || r.orc);
			const rawOrcType = r[F.orcType] || r.commission_type || "Unit Rate";
			const orcType = rawOrcType === "Value" ? "Value" : "Unit Rate";
			const orcVal = r[F.orcValue] || r.rate_value || "";
			const availableStages = [...(itemStages || [])];
			if (stage && !availableStages.includes(stage)) availableStages.push(stage);
			const stageOpts = availableStages.map((s) => `<option ${s === stage ? "selected" : ""}>${esc(s)}</option>`).join("");
			const fc = r[F.forecast] || r.forecast || ""; // no default – user selects
			return `<div class="olv3-irow editing" data-i="${i}"><div class="olv3-igrid">
					<span class="n olv3-icell-num">${i + 1}</span>${prod}
					<span class="r olv3-icell-qty" data-label="Qty"><input class="olv3-ei num" type="number" name="qty" placeholder="Qty" title="Qty" value="${r.qty || 0}"></span>
					<span class="r olv3-icell-rate" data-label="Sell Price"><input class="olv3-ei num" type="number" name="rate" placeholder="Sell price" title="Sell price" value="${r.rate || 0}"></span>
					<span class="r olv3-icell-disc" data-label="Discount"><input class="olv3-ei num" type="number" name="disc" placeholder="Disc %" title="Discount %" value="${disc || ""}" data-list="${listRate}"></span>
					<span class="r olv3-icell-buy" data-label="Buy Price"><input class="olv3-ei num" type="number" name="buy" placeholder="Buy price" title="Buy price" value="${buy || ""}"></span>
					${mgCell}
					<span class="c olv3-icell-stage" data-label="Stage"><select class="olv3-ei" name="stage" title="Sales stage" style="padding:0 4px">${stageOpts}</select></span>
					<span class="c olv3-icell-exp" data-label="Expected Date"><input class="olv3-ei" type="date" name="exp" title="Expected date" value="${expDateRaw || ""}" style="width:100%;max-width:115px;padding:0 3px;font-size:11px;height:26px;${expDateRaw ? "" : "border-color:#f59e0b;background:#fffbeb;"}"></span>
					<span class="olv3-acts"></span>
				</div>
				<div class="olv3-ectl">
					<select class="olv3-ei" name="forecast" title="Forecast" style="width:96px;padding:0 4px;${fc ? "" : "border-color:#f59e0b;background:#fffbeb;"}">
						<option value="" ${!fc ? "selected" : ""}>Select…</option><option ${fc === "Include" ? "selected" : ""}>Include</option><option ${fc === "Exclude" ? "selected" : ""}>Exclude</option>
					</select>
					<span class="olv3-orc ${orcOn ? "on" : ""}">
						<button class="olv3-tgl" data-act="orc" title="Toggle ORC"><span></span></button>
						<span style="font-size:10px;font-weight:700;color:#0f766e;cursor:pointer" data-act="orc">ORC</span>
						<span class="opt" style="display:inline-flex;align-items:center;gap:6px">
							<span style="font-size:10.5px;font-weight:600;color:#0f766e">Commission Type</span>
							<select class="olv3-ei" name="orctype" title="Commission Type" style="height:26px;font-size:11px;padding:0 4px;width:95px">
								<option value="Unit Rate" ${orcType === "Unit Rate" ? "selected" : ""}>Unit Rate</option>
								<option value="Value" ${orcType === "Value" ? "selected" : ""}>Value</option>
							</select>
							<input class="olv3-ei num" type="number" name="orcval" placeholder="Rate / Value" title="Rate / Value" value="${orcVal}" style="width:85px;height:26px">
						</span>
					</span>
				</div>
				<div class="olv3-efoot">
					<span>Amount ${esc(cur(r.amount || 0))} → <b class="amt-new" style="color:#161a33">${esc(cur(r.amount || 0))}</b> <span class="amt-diff">no change</span></span>
					<span class="btns">
						<button class="cancel" data-act="cancel">Cancel</button>
						<button class="save" data-act="save">Save</button>
					</span>
				</div>
			</div>`;
		};

		const total = items.reduce((t, r) => t + (r.amount || 0), 0);
		$box.html(`
			<div class="olv3-head"><b>Opportunity Items <span style="color:#8a90ad;font-weight:500">(${items.length})</span></b>
				<span class="olv3-head-acts" style="display:flex;align-items:center;gap:8px">
					${canWrite ? `
						<span class="olv3-addwrap">
							<button class="olv3-addbtn" data-act="addmenu">+ Add Item <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg></button>
							<span class="olv3-menu">
								${Object.entries(this.addTypes()).map(([k, t]) => `
									<button data-act="addtype" data-type="${k}"><span class="mi" style="background:${t[0]};color:${t[1]}">${t[2]}</span>
									<span><b>${k}</b><span class="ms">${t[3]}</span></span></button>`).join("")}
							</span>
						</span>
						<button type="button" class="olv3-btn-req-price" data-act="request-price-btn" title="Request supplier prices for items">
							<span style="font-weight:700">₹</span> Request price
						</button>
					` : ""}
				</span>
			</div>
			<div class="olv3-itbl-wrap">
				<div class="olv3-itbl-inner">
					<div class="olv3-igrid olv3-ihead">
						<span class="n">#</span>
						<span>Product</span>
						<span class="r">Qty</span>
						<span class="r">Sell Price</span>
						<span class="r">Discount</span>
						<span class="r">Buy Price</span>
						<span class="r">Margin</span>
						<span class="c">Stage</span>
						<span class="c">Expected Date</span>
						<span></span>
					</div>
					<div class="olv3-items-list">
						${items.map(rowHtml).join("") || `<div class="olv3-empty">No items yet.</div>`}
					</div>
				</div>
			</div>
			<div class="olv3-itot"><span>${items.length} items</span><span>Total <b>${esc(cur(total))}</b></span></div>
		`);

		// Drag and Drop row reordering
		let draggedIdx = null;

		$box.off("dragstart.olv3Drag", ".olv3-irow").on("dragstart.olv3Drag", ".olv3-irow", function (e) {
			if (!canReorder) return;
			if ($(e.target).closest("button, input, select, textarea, a").length) {
				e.preventDefault();
				return;
			}
			draggedIdx = parseInt($(this).attr("data-i"), 10);
			$(this).addClass("olv3-row-dragging");
			if (e.originalEvent && e.originalEvent.dataTransfer) {
				e.originalEvent.dataTransfer.effectAllowed = "move";
				e.originalEvent.dataTransfer.setData("text/plain", String(draggedIdx));
			}
		});

		$box.off("dragend.olv3Drag", ".olv3-irow").on("dragend.olv3Drag", ".olv3-irow", function () {
			$(this).removeClass("olv3-row-dragging");
			$box.find(".olv3-irow").removeClass("olv3-drag-over-top olv3-drag-over-bottom");
		});

		$box.off("dragover.olv3Drag", ".olv3-irow").on("dragover.olv3Drag", ".olv3-irow", function (e) {
			if (!canReorder || draggedIdx === null) return;
			e.preventDefault();
			if (e.originalEvent && e.originalEvent.dataTransfer) {
				e.originalEvent.dataTransfer.dropEffect = "move";
			}
			const targetIdx = parseInt($(this).attr("data-i"), 10);
			if (targetIdx === draggedIdx || isNaN(targetIdx)) return;

			const rect = this.getBoundingClientRect();
			const relY = e.originalEvent.clientY - rect.top;
			const isBottom = relY > rect.height / 2;

			$box.find(".olv3-irow").removeClass("olv3-drag-over-top olv3-drag-over-bottom");
			if (isBottom) {
				$(this).addClass("olv3-drag-over-bottom");
			} else {
				$(this).addClass("olv3-drag-over-top");
			}
		});

		$box.off("dragleave.olv3Drag", ".olv3-irow").on("dragleave.olv3Drag", ".olv3-irow", function (e) {
			if (!this.contains(e.relatedTarget)) {
				$(this).removeClass("olv3-drag-over-top olv3-drag-over-bottom");
			}
		});

		$box.off("drop.olv3Drag", ".olv3-irow").on("drop.olv3Drag", ".olv3-irow", async function (e) {
			if (!canReorder || draggedIdx === null) return;
			e.preventDefault();
			e.stopPropagation();

			const targetIdx = parseInt($(this).attr("data-i"), 10);
			$box.find(".olv3-irow").removeClass("olv3-row-dragging olv3-drag-over-top olv3-drag-over-bottom");

			if (isNaN(draggedIdx) || isNaN(targetIdx) || draggedIdx === targetIdx) {
				draggedIdx = null;
				return;
			}

			// Move item from draggedIdx to targetIdx (reordering)
			const [moved] = me.doc.items.splice(draggedIdx, 1);
			me.doc.items.splice(targetIdx, 0, moved);
			me.doc.items.forEach((it, idx) => { it.idx = idx + 1; });
			draggedIdx = null;

			// Save and rerender items
			try {
				await me.saveDoc();
				await me.renderItems(me.doc);
				frappe.show_alert({ message: __("Items reordered successfully"), indicator: "green" });
			} catch (err) {
				console.error("Failed to save reordered items:", err);
				frappe.show_alert({ message: __("Failed to save reordered items"), indicator: "red" });
				await me.renderItems(me.doc);
			}
		});

		// ---- pending rows: remember inline forecast / expected date
		$box.off("change.olv3pend").on("change.olv3pend", '[name="pfc"], [name="pexp"], [name="pstage"]', (e) => {
			const $el = $(e.currentTarget);
			const pr = this.doc.items[+$el.closest(".olv3-irow").data("i")];
			if (!pr || !pr.__olv3_pending) return;
			const val = $el.val() || "";
			if ($el.attr("name") === "pstage") {
				// keep typed values, then redraw the row (stage pill, forecast lock)
				const $r = $el.closest(".olv3-irow");
				const curExp = $r.find('[name="pexp"]').val();
				if (curExp !== undefined) { pr.expected_date = curExp; pr[F.expDate] = curExp; }
				pr.sales_stage = val;
				pr[F.stage] = val;
				if (val === "Closed Won") {
					if (!pr.__olv3_fcForced && (pr.forecast || pr[F.forecast])) pr.__olv3_prevFc = pr.forecast || pr[F.forecast];
					pr.forecast = "Include"; pr[F.forecast] = "Include";
					pr.__olv3_fcForced = 1;
				} else if (pr.__olv3_fcForced) {
					// leaving Closed Won: give back what the user had chosen (or blank)
					const back = pr.__olv3_prevFc || "";
					pr.forecast = back; pr[F.forecast] = back;
					delete pr.__olv3_fcForced; delete pr.__olv3_prevFc;
				}
				this.renderItems(this.doc);
				return;
			}
			if ($el.attr("name") === "pfc") { pr.forecast = val; pr[F.forecast] = val; }
			else { pr.expected_date = val; pr[F.expDate] = val; }
			$el.css(val ? { "border-color": "", background: "" } : { "border-color": "#f59e0b", background: "#fffbeb" });
			if ($el.attr("name") === "pfc") {
				// refresh the row so the forecast chip shows the chosen value
				const $chips = $el.closest(".olv3-irow").find(".olv3-chips");
				if ($chips.length) {
					const best = $chips.find(".olv3-chip").first().text() === "SQ received" ? $chips.find(".olv3-chip").first()[0].outerHTML : "";
					$chips.html(best + this.itemChips(pr));
				}
			}
		});

		// ---- events
		$box.off("click.olv3").on("click.olv3", "[data-act]", async (e) => {
			e.preventDefault();
			const act = $(e.currentTarget).data("act");
			const $row = $(e.currentTarget).closest(".olv3-irow");
			const i = +$row.data("i");
			if (act === "request-price-btn") { this.startCreate("sq"); return; }
			if (act === "pend-del") {
				const pr = this.doc.items[i];
				if (pr && pr.__olv3_pending) {
					this.doc.items.splice(i, 1);
					this.rerender();
					frappe.show_alert({ message: __("New item removed"), indicator: "blue" });
				}
				return;
			}
			if (act === "pend-save") {
				const pr = this.doc.items[i];
				if (!pr) return;
				const pExp = $row.find('[name="pexp"]').val() || pr.expected_date || "";
				const pStage = $row.find('[name="pstage"]').val() || pr[F.stage] || pr.sales_stage || this.getDefaultItemStage();
				const isWon = pStage === "Closed Won";
				const pFc = isWon ? "Include" : ($row.find('[name="pfc"]').val() || pr.forecast || "");
				if (!pFc || !pExp) {
					frappe.show_alert({ message: __("Please select {0}", [[!pFc && __("Forecast"), !pExp && __("Expected date")].filter(Boolean).join(" & ")]), indicator: "orange" });
					const $bad = !pFc ? $row.find('[name="pfc"]') : $row.find('[name="pexp"]');
					$bad.css({ "border-color": "#ef4444", background: "#fef2f2" }).trigger("focus");
					return;
				}
				let pLost = null;
				if (pStage === "Closed Lost") {
					pLost = await this.promptLostItem(pr);
					if (!pLost) return; // cancelled: the row stays unsaved
				}
				this.applyLostItem(pr, pLost);
				pr.sales_stage = pStage; pr[F.stage] = pStage;
				if (pStage === "Closed Won" || pStage === "Closed Lost") {
					pr.custom_closure_date = pr.custom_closure_date || frappe.datetime.get_today();
				}
				pr.forecast = pFc; pr[F.forecast] = pFc;
				pr.expected_date = pExp; pr[F.expDate] = pExp;
				delete pr.__olv3_pending; delete pr.__olv3_fcForced; delete pr.__olv3_prevFc;
				const $btn = $(e.currentTarget).prop("disabled", true).text(__("Saving…"));
				try {
					await this.saveDoc();
					this.rerender();
					frappe.show_alert({ message: __("Item saved"), indicator: "green" });
				} catch (err) {
					pr.__olv3_pending = 1;
					$btn.prop("disabled", false).text(__("Save item"));
				}
				return;
			}
			if (act === "lost-reason") {
				const item = this.doc.items[i];
				const before = { opp_lost: item.opp_lost, opp_lost_reason: item.opp_lost_reason };
				const lost = await this.promptLostItem(item, true);
				if (!lost) return;
				this.applyLostItem(item, lost);
				try {
					await this.saveDoc();
					frappe.show_alert({ message: __("Lost reason saved"), indicator: "green" });
				} catch (err) {
					this.applyLostItem(item, null);
					Object.assign(item, before);
				}
				this.rerender();
				return;
			}
			if (act === "upgrade") { this.openPicker("Upgrade", i); return; }
			if (act === "edit") {
				this.editIdx = i;
				const curItem = this.doc.items[i];
				this._editing_item_prev_date = curItem ? (curItem[F.expDate] || curItem.expected_date) : null;
				this.renderItems(this.doc);
				return;
			}
			if (act === "cancel") {
				this.editIdx = null;
				this._editing_item_prev_date = null;
				this.renderItems(this.doc);
				return;
			}
			if (act === "desc") this.openDesc(i);
			if (act === "addmenu") { $box.find(".olv3-menu").toggleClass("open"); return; }
			if (act === "addtype") { $box.find(".olv3-menu").removeClass("open"); this.openPicker($(e.currentTarget).data("type")); return; }
			if (act === "orc") $row.find(".olv3-orc").toggleClass("on");
			if (act === "del") {
				const item = this.doc.items[i];
				const itemName = (item && (item.item_name || item.item_code)) || `Item #${i + 1}`;
				frappe.confirm(
					__("Are you sure you want to delete {0}?", [`<b>${frappe.utils.escape_html(itemName)}</b>`]),
					async () => {
						this.doc.items.splice(i, 1);
						this.editIdx = null;
						await this.saveDoc();
						this.rerender();
						frappe.show_alert({ message: __("Item removed successfully"), indicator: "green" });
					}
				);
			}
			if (act === "save") {
				const v = (n) => $row.find(`[name="${n}"]`).val();
				// forecast & expected date must be chosen by the user (no auto-fill)
				const needFc = v("stage") !== "Closed Won" && !v("forecast");
				const needExp = !v("exp");
				if (needFc || needExp) {
					frappe.show_alert({ message: __("Please select {0}", [[needFc && __("Forecast"), needExp && __("Expected date")].filter(Boolean).join(" & ")]), indicator: "orange" });
					if (needFc) $row.find('[name="forecast"]').css({ "border-color": "#ef4444", background: "#fef2f2" }).trigger("focus");
					else $row.find('[name="exp"]').css({ "border-color": "#ef4444", background: "#fef2f2" }).trigger("focus");
					return;
				}
				const r = this.doc.items[i];
				if (v("stage") !== "Closed Lost") {
					this.applyLostItem(r, null);
				} else if (r.sales_stage !== "Closed Lost") {
					// ask before changing anything, so Cancel leaves the row in edit mode as it was
					const lost = await this.promptLostItem(r);
					if (!lost) return;
					this.applyLostItem(r, lost);
				}
				const wasPending = !!r.__olv3_pending;
				delete r.__olv3_pending; delete r.__olv3_fcForced; delete r.__olv3_prevFc;
				const conv = Number(this.doc.conversion_rate) || 1;
				r.qty = flt(v("qty")) || 1;
				r.rate = flt(v("rate"));
				r.amount = r.qty * r.rate;
				r.base_rate = r.rate * conv;
				r.base_amount = r.amount * conv;
				const enteredDisc = flt(v("disc"));
				r[F.discPct] = enteredDisc;
				r.custom_discount_percentage = enteredDisc;
				r.discount_percentage = enteredDisc;
				const $discInput = $row.find('[name="disc"]');
				const listRateVal = flt($discInput.data("list")) || (enteredDisc > 0 && enteredDisc < 100 ? flt(r.rate / (1 - enteredDisc / 100), 2) : r.rate);
				if (listRateVal) r.price = listRateVal;
				r[F.buy] = flt(v("buy"));
				r.spq_rate = r[F.buy];
				r[F.stage] = v("stage");
				r.sales_stage = r[F.stage];
				if (r.sales_stage === "Closed Won") {
					r[F.forecast] = "Include";
					r.forecast = "Include";
				} else {
					r[F.forecast] = v("forecast");
					r.forecast = r[F.forecast];
				}
				if (r.sales_stage === "Closed Won" || r.sales_stage === "Closed Lost") {
					r.custom_closure_date = r.custom_closure_date || frappe.datetime.get_today();
				}
				const prevDate = String(this._editing_item_prev_date || r.expected_date || "").trim();
				const ed = String(v("exp") || r.expected_date || "").trim();
				const dateChanged = !wasPending && Boolean(prevDate && ed && prevDate !== ed);

				let dateReasonData = null;
				if (dateChanged) {
					const itemName = r.item_name || r.item_code || `Item #${i + 1}`;
					try {
						dateReasonData = await this.promptItemDateChangeReason(itemName, prevDate, ed);
					} catch (cancelErr) {
						// User cancelled the reason selection dialog, keep row in edit mode
						return;
					}
				}

				r.expected_date = ed;
				r[F.expDate] = ed;
				this.doc.expected_closing = ed;
				if (dateReasonData) {
					r._reason_category = dateReasonData.reason_category;
					r._reason = dateReasonData.reason;
					if (!this.doc._item_date_change_reasons) this.doc._item_date_change_reasons = {};
					const itKey = r.name || r.item_code || String(i);
					this.doc._item_date_change_reasons[itKey] = {
						reason_category: dateReasonData.reason_category,
						reason: dateReasonData.reason
					};
				}
				const isOrc = $row.find(".olv3-orc").hasClass("on") ? 1 : 0;
				r.orc = isOrc;
				r[F.orc] = isOrc;
				if (isOrc) {
					const cType = $row.find('[name="orctype"]').val() || "Unit Rate";
					r.commission_type = (cType === "Value") ? "Value" : "Unit Rate";
					r[F.orcType] = r.commission_type;
					const cVal = flt(v("orcval"));
					r.rate_value = String(cVal);
					r[F.orcValue] = cVal;
				} else {
					r.commission_type = "";
					r[F.orcType] = "";
					r.rate_value = "0";
					r[F.orcValue] = 0;
				}
				this.editIdx = null;
				this._editing_item_prev_date = null;

				await this.saveDoc();
				if (r.name && enteredDisc !== undefined) {
					try {
						await frappe.call({
							method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.save_opportunity_item_discount",
							args: {
								opportunity: this.doc.name,
								item_name: r.name,
								discount_percentage: enteredDisc
							}
						});
					} catch (e) { }
				}
				this.rerender();
			}
		});
		$box.off("click.olv3seg").on("click.olv3seg", ".olv3-seg button", (e) => {
			e.preventDefault();
			$(e.currentTarget).addClass("on").siblings().removeClass("on");
		});
		// live amount / margin while editing
		$box.off("input.olv3").on("input.olv3", ".olv3-irow.editing input", (e) => {
			const $row = $(e.currentTarget).closest(".olv3-irow");
			const r = this.doc.items[+$row.data("i")];
			const $rate = $row.find('[name="rate"]'), $disc = $row.find('[name="disc"]');
			const d = flt($disc.val());
			if (e.currentTarget.name === "disc") {
				// discount changed → recompute sell price from list price
				const baseList = flt($disc.data("list")) || (d > 0 && d < 100 ? flt($rate.val()) / (1 - d / 100) : flt($rate.val())) || 0;
				$rate.val(flt(baseList * (1 - d / 100), 2));
			} else if (e.currentTarget.name === "rate") {
				// sell price changed → keep %, move list price
				$disc.data("list", d > 0 && d < 100 ? flt($rate.val()) / (1 - d / 100) : flt($rate.val()));
			}
			const q = flt($row.find('[name="qty"]').val()), rt = flt($rate.val()), b = flt($row.find('[name="buy"]').val());
			const amt = q * rt, diff = amt - (r.amount || 0), mg = b ? q * (rt - b) : null;
			$row.find(".amt-new").text(cur(amt));
			$row.find(".amt-diff").text(diff ? (diff > 0 ? "+" : "−") + cur(Math.abs(diff)) : "no change")
				.css("color", diff > 0 ? "#047857" : diff < 0 ? "#be123c" : "#8a90ad").css("font-weight", 700);
			$row.find(".mg").html(`${mg === null ? "—" : cur(mg)}<span class="sm">${mg !== null && amt ? ((mg / amt) * 100).toFixed(1) + "%" : ""}</span>`)
				.css("color", mg === null ? "#9aa1bd" : mg < 0 ? "#be123c" : "#047857");
		});
	}

	renderPriceRequests(doc) {
		const esc = frappe.utils.escape_html;
		const cur = (v) => format_currency(v, doc.currency);
		const $box = this.$content.find("#olv3-price-requests");
		if (!$box.length) return;

		const sqs = doc._supplier_quotations || [];
		const totalRequests = sqs.length;
		const today = frappe.datetime.get_today();
		const pendingReplies = sqs.filter(s => s.status === "Draft" || (s.valid_till && frappe.datetime.get_day_diff(s.valid_till, today) < 0)).length;

		let cardsHtml = "";
		if (!sqs.length) {
			cardsHtml = `
				<div class="olv3-pr-empty">
					<div class="olv3-pr-empty-title">No Price Requests or Supplier Quotations yet</div>
					<div class="olv3-pr-empty-desc">Request pricing from distributors and OEMs to get the best buy rates for this opportunity.</div>
					<button type="button" class="olv3-pr-btn-add" data-act="request-price-btn" style="margin-top:8px">
						<span style="font-size:15px;line-height:1;margin-right:2px">+</span> Request price
					</button>
				</div>`;
		} else {
			const allItems = doc.items || [];
			const itemPillsHtml = allItems.map(it => `<span class="olv3-pr-pill">${esc(it.item_name || it.item_code)}</span>`).join("");

			const sqRowsHtml = sqs.map(s => {
				const supName = esc(s.supplier_name || s.supplier);
				const group = s.supplier_group || "Distributor";
				const isOem = group.toLowerCase().includes("oem");
				const badgeClass = isOem ? "olv3-pr-badge-oem" : "olv3-pr-badge-dist";

				let replyStatusHtml = "";
				if (s.status === "Draft") {
					replyStatusHtml = `<span class="olv3-pr-stat-waiting">Draft · Waiting for response</span>`;
				} else if (s.valid_till && frappe.datetime.get_day_diff(s.valid_till, today) < 0) {
					const diff = Math.abs(frappe.datetime.get_day_diff(s.valid_till, today));
					replyStatusHtml = `<span class="olv3-pr-stat-overdue">Expired · ${diff} days past validity date</span>`;
				} else {
					const itemCount = (s.items || []).length || allItems.length;
					const leadTime = s.items && s.items[0] && s.items[0].lead_time_days ? ` · ${s.items[0].lead_time_days} days` : "";
					const dateStr = s.transaction_date ? frappe.datetime.str_to_user(s.transaction_date) : "";
					replyStatusHtml = `<span class="olv3-pr-stat-replied">Replied ${esc(dateStr)} · ${itemCount} items${esc(leadTime)}</span>`;
				}

				return `
					<div class="olv3-pr-row" data-sq="${esc(s.name)}" title="Click to open ${esc(s.name)}">
						<div class="olv3-pr-col-sup">
							<span class="olv3-pr-sup-name">${supName}</span>
							<span class="olv3-pr-group-badge ${badgeClass}">${esc(group)}</span>
						</div>
						<div class="olv3-pr-col-meta">
							${replyStatusHtml}
						</div>
						<div class="olv3-pr-col-amt">
							<b>${esc(cur(s.grand_total || 0))}</b>
						</div>
					</div>`;
			}).join("");

			const latestDate = sqs[0] && sqs[0].transaction_date ? frappe.datetime.str_to_user(sqs[0].transaction_date) : "";
			const ownerName = sqs[0] && sqs[0].owner ? (((frappe.user_info && frappe.user_info(sqs[0].owner)) || {}).fullname || sqs[0].owner) : "";

			cardsHtml = `
				<div class="olv3-pr-card">
					<div class="olv3-pr-card-head">
						<div class="olv3-pr-card-info">
							<span class="olv3-pr-card-id">${esc((sqs[0].name || "SQ").split("-")[0])}-Quotes</span>
							<span class="olv3-pr-card-meta">Sent / Logged ${esc(latestDate)} · ${esc(ownerName)}</span>
							<span class="olv3-pr-card-badge">${sqs.length} quote${sqs.length > 1 ? "s" : ""} received</span>
						</div>
						<button type="button" class="olv3-pr-btn-compare" data-act="compare-prices-btn">Compare prices</button>
					</div>
					<div class="olv3-pr-pills">
						${itemPillsHtml}
					</div>
					<div class="olv3-pr-rows">
						${sqRowsHtml}
					</div>
				</div>`;
		}

		$box.html(`
			<div class="olv3-pr-header">
				<div class="olv3-pr-title-wrap">
					<b class="olv3-pr-title">Price Requests</b>
					<span class="olv3-pr-sub">${totalRequests} request${totalRequests === 1 ? "" : "s"} · ${pendingReplies} replies pending</span>
				</div>
				<button type="button" class="olv3-pr-btn-add" data-act="request-price-btn">
					<span style="font-size:15px;line-height:1;margin-right:2px">+</span> Request price
				</button>
			</div>
			${cardsHtml}
		`);

		// Event handlers
		$box.off("click.olv3_pr").on("click.olv3_pr", "[data-act]", (e) => {
			const act = $(e.currentTarget).data("act");
			if (act === "request-price-btn") {
				this.startCreate("sq");
			} else if (act === "compare-prices-btn") {
				this.openPriceComparisonModal(doc);
			}
		});

		$box.find(".olv3-pr-row").on("click", (e) => {
			const sqName = $(e.currentTarget).data("sq");
			if (sqName) {
				frappe.set_route("supplier-quote-list-", sqName);
			}
		});
	}

	openPriceComparisonModal(doc) {
		const esc = frappe.utils.escape_html;
		const cur = (v) => format_currency(v, doc.currency);
		const sqs = doc._supplier_quotations || [];
		const items = doc.items || [];

		if (!sqs.length) {
			frappe.msgprint(__("No Supplier Quotations available to compare."));
			return;
		}

		const suppliers = sqs.map(s => ({
			name: s.name,
			supplier: s.supplier_name || s.supplier,
			group: s.supplier_group || "Distributor",
			grand_total: s.grand_total,
			itemMap: (s.items || []).reduce((acc, it) => {
				if (it.item_code) acc[it.item_code] = it;
				if (it.item_name) acc[it.item_name] = it;
				return acc;
			}, {})
		}));

		let headerCols = suppliers.map(s => `
			<th style="text-align:right;min-width:140px;padding:10px 12px;background:#f8fafc;border-bottom:2px solid #e2e8f0;">
				<div style="font-size:13px;font-weight:700;color:#1e293b">${esc(s.supplier)}</div>
				<span style="font-size:10px;padding:2px 6px;border-radius:4px;background:#e6f6f4;color:#0f766e;font-weight:600">${esc(s.group)}</span>
			</th>
		`).join("");

		let rowsHtml = items.map((r) => {
			const code = r.item_code;
			const name = r.item_name || code;
			let minRate = Infinity;
			suppliers.forEach(s => {
				const qItem = s.itemMap[code] || s.itemMap[name];
				if (qItem && flt(qItem.rate) > 0 && flt(qItem.rate) < minRate) {
					minRate = flt(qItem.rate);
				}
			});

			let supplierCols = suppliers.map(s => {
				const qItem = s.itemMap[code] || s.itemMap[name];
				if (!qItem || !flt(qItem.rate)) {
					return `<td style="text-align:right;padding:10px 12px;border-bottom:1px solid #f1f5f9;color:#94a3b8">—</td>`;
				}
				const isLowest = flt(qItem.rate) === minRate;
				return `
					<td style="text-align:right;padding:10px 12px;border-bottom:1px solid #f1f5f9;${isLowest ? 'background:#ecfdf5;' : ''}">
						<div style="font-size:13px;font-weight:${isLowest ? '700' : '600'};color:${isLowest ? '#065f46' : '#1e293b'}">
							${esc(cur(qItem.rate))}
						</div>
						${isLowest ? '<span style="font-size:10px;color:#047857;font-weight:700;background:#d1fae5;padding:1px 5px;border-radius:3px">Lowest</span>' : ''}
					</td>`;
			}).join("");

			return `
				<tr>
					<td style="padding:10px 12px;border-bottom:1px solid #f1f5f9;">
						<div style="font-size:13px;font-weight:600;color:#1e293b">${esc(name)}</div>
						<div style="font-size:11px;color:#64748b">${esc(code)}</div>
					</td>
					<td style="text-align:center;padding:10px 12px;border-bottom:1px solid #f1f5f9;font-weight:600;color:#334155">${r.qty || 1}</td>
					${supplierCols}
				</tr>`;
		}).join("");

		let footerCols = suppliers.map(s => `
			<td style="text-align:right;padding:12px;border-top:2px solid #e2e8f0;font-size:13px;font-weight:700;color:#1e293b">
				${esc(cur(s.grand_total || 0))}
			</td>
		`).join("");

		const d = new frappe.ui.Dialog({
			title: __("Compare Supplier Quotations"),
			size: "extra-large",
			fields: [
				{
					fieldtype: "HTML",
					fieldname: "compare_html",
					options: `
						<div style="overflow-x:auto;max-height:65vh">
							<table style="width:100%;border-collapse:collapse;font-size:12px;">
								<thead>
									<tr>
										<th style="text-align:left;padding:10px 12px;background:#f8fafc;border-bottom:2px solid #e2e8f0;color:#475569;font-weight:600">Product</th>
										<th style="text-align:center;padding:10px 12px;background:#f8fafc;border-bottom:2px solid #e2e8f0;color:#475569;font-weight:600">Qty</th>
										${headerCols}
									</tr>
								</thead>
								<tbody>
									${rowsHtml}
								</tbody>
								<tfoot>
									<tr style="background:#f8fafc">
										<td colspan="2" style="padding:12px;border-top:2px solid #e2e8f0;font-weight:700;color:#1e293b">Total Quoted Amount</td>
										${footerCols}
									</tr>
								</tfoot>
							</table>
						</div>
					`
				}
			]
		});
		d.show();
	}

	openDesc(i) {
		const esc = frappe.utils.escape_html, F = OLV3_FIELDS;
		const r = this.doc.items[i];
		if (!r) return;
		const nm = r.item_name || r.item_code;
		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg" role="dialog" aria-label="Item description">
					<div class="hd">
						<span class="ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path><path d="M9 13h6M9 17h4"></path></svg></span>
						<div style="flex-grow:1;min-width:0">
							<div class="ttl">Item description</div>
							<div class="nm"><b>${esc(nm)}</b></div>
							<div class="olv3-chips" style="margin-top:6px">${this.itemChips(r).split('<span class="olv3-chip"').slice(0, 3).join('<span class="olv3-chip"')}
								<span class="olv3-chip" style="background:#fff;color:#4b5270">Qty ${r.qty || 0} · ${esc(format_currency(r.rate || 0, this.doc.currency))}</span></div>
						</div>
						<button class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd">
						<div class="lbl">DESCRIPTION <span>· carried to the quotation, SO and invoice</span></div>
						<div class="ed olv3-rte">
							<div class="olv3-desc-editor"></div>
						</div>
						<div style="display:flex;justify-content:space-between;align-items:center">
							<button class="reset" data-act="reset">Reset to item master description</button>
							<span class="cnt" style="margin-top:10px;font-size:11px;color:#9aa1bd"></span>
						</div>
					</div>
					<div class="ft">
						<button class="c" data-act="close">Cancel</button>
						<button class="s" data-act="save">Save description</button>
					</div>
				</div>
			</div>`).appendTo("body");

		const setCount = (txt) => $ov.find(".cnt").text(txt.length + " characters");
		const editor = olv3MountDescEditor($ov.find(".olv3-desc-editor"), r.description || "", (html, txt) => setCount(txt));
		setCount(editor.text());
		setTimeout(() => editor.control.quill && editor.control.quill.focus(), 50);

		const close = () => { $ov.remove(); $(document).off("keydown.olv3desc"); };
		$(document).on("keydown.olv3desc", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", "[data-act]", async (e) => {
			const act = $(e.currentTarget).data("act");
			if (act === "close") close();
			if (act === "reset") {
				const res = await frappe.db.get_value("Item", r.item_code, "description");
				editor.set((res.message && res.message.description) || r.item_name || "");
				setCount(editor.text());
			}
			if (act === "save") {
				this.doc.items[i].description = editor.get();
				close();
				await this.saveDoc();
				this.rerender();
			}
		});
	}


	/**
	 * New items get NO auto-filled forecast / expected date. They stay as
	 * unsaved "pending" rows in the items table until the user picks both
	 * inline (Expected date cell + Forecast select) and clicks Save.
	 * A replaced row keeps the previous row's values when it had them.
	 */
	markPendingFcExp(row, prevRow) {
		if (!row) return row;
		const F = OLV3_FIELDS;
		const pFc = prevRow ? (prevRow[F.forecast] || prevRow.forecast || "") : "";
		const pExp = prevRow ? (prevRow[F.expDate] || prevRow.expected_date || "") : "";
		const stg = row[F.stage] || row.sales_stage;
		const fc = stg === "Closed Won" ? "Include" : pFc;
		row.forecast = fc;
		row[F.forecast] = fc;
		row.expected_date = pExp;
		row[F.expDate] = pExp;
		if (!fc || !pExp) row.__olv3_pending = 1;
		else delete row.__olv3_pending;
		return row;
	}

	hasPendingItems() {
		return (this.doc && Array.isArray(this.doc.items) ? this.doc.items : []).some((x) => x && x.__olv3_pending);
	}

	async afterItemsAdded() {
		if (this.hasPendingItems()) {
			this.editIdx = null;
			this.rerender();
			const n = this.doc.items.filter((x) => x && x.__olv3_pending).length;
			frappe.show_alert({ message: n === 1 ? __("Select forecast & expected date on the new item, then Save") : __("Select forecast & expected date on the {0} new items, then Save", [n]), indicator: "orange" }, 6);
			setTimeout(() => {
				const el = document.querySelector(".olv3-irow.olv3-pending");
				if (el) {
					el.scrollIntoView({ behavior: "smooth", block: "center" });
					const inp = el.querySelector('[name="pfc"]') || el.querySelector('[name="pexp"]');
					if (inp) inp.focus();
				}
			}, 80);
			return;
		}
		await this.saveDoc();
		this.rerender();
	}

	addTypes() {
		return {
			New: ["#e8edff", "#2f4de0", "+", "From the item list, with brand and price"],
			Renewal: ["#d9f7ea", "#047857", "↻", "Renew an active renewal as it is"],
			Additional: ["#e6f6f4", "#0f766e", "⊕", "More qty on an existing subscription"],
			Upgrade: ["#f3e8ff", "#6d28d9", "↑", "Move an existing item to a higher edition"],
		};
	}

	async loadCatalog(forceRefresh = false) {
		if (this.catalog && this.catalog.length && !forceRefresh) return this.catalog;
		if (this.catalogPromise && !forceRefresh) return this.catalogPromise;

		this.catalogPromise = (async () => {
			const F = OLV3_FIELDS;
			let items = [];

			// 1. Try server-side search_items_catalog_for_opp (fast ~300ms POST, no URL length issues)
			try {
				const r = await frappe.call({
					method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.search_items_catalog_for_opp",
					args: { query: "" }
				});
				if (r && r.message && Array.isArray(r.message) && r.message.length) {
					items = r.message.map((it) => ({
						name: it.code || it.name,
						item_code: it.code || it.name,
						item_name: it.name || it.item_name || it.code,
						item_group: it.group || it.item_group || "",
						brand: (it.brand && it.brand !== "—") ? it.brand : "",
						tenure: it.tenure || "",
						rate: flt(it.rate || 0),
						stock_uom: it.uom || it.stock_uom || "Nos",
						description: it.desc || it.description || ""
					}));
				}
			} catch (err) {
				console.warn("search_items_catalog_for_opp failed, falling back to frappe.db:", err);
			}

			// 2. Fallback to frappe.db.get_list
			if (!items.length) {
				try {
					const hasTenure = await frappe.model.with_doctype("Item").then(() => frappe.meta.has_field("Item", F.itemTenure)).catch(() => false);
					const fields = ["name", "item_name", "item_group", "brand", "description", "stock_uom", "standard_rate"].concat(hasTenure ? [F.itemTenure] : []);
					const rawItems = await frappe.db.get_list("Item", {
						fields: fields,
						filters: { disabled: 0, is_sales_item: 1 },
						order_by: "item_name asc",
						limit: 1000
					}).catch(() => []);

					if (rawItems && rawItems.length) {
						items = rawItems.map((i) => ({
							...i,
							item_code: i.name,
							tenure: i[F.itemTenure] || "",
							rate: flt(i.standard_rate || 0)
						}));
					}
				} catch (err2) {
					console.warn("Fallback frappe.db catalog load failed:", err2);
				}
			}

			// 3. Fallback to newFormState itemCatalog cache if present
			if (!items.length && this.newFormState && Array.isArray(this.newFormState.itemCatalog) && this.newFormState.itemCatalog.length) {
				items = this.newFormState.itemCatalog.map((it) => ({
					name: it.code || it.name,
					item_code: it.code || it.name,
					item_name: it.name || it.item_name || it.code,
					item_group: it.group || it.item_group || "",
					brand: (it.brand && it.brand !== "—") ? it.brand : "",
					tenure: it.tenure || "",
					rate: flt(it.rate || 0),
					stock_uom: it.uom || "Nos",
					description: it.desc || ""
				}));
			}

			// 4. Fallback default items if database returned empty
			if (!items.length) {
				items = [
					{ name: "FG-200F", item_code: "FG-200F", item_name: "Fortinet FortiGate 200F", brand: "Fortinet", item_group: "Firewall", tenure: "Perpetual", rate: 476000, stock_uom: "Nos", description: "NGFW appliance, 18 x GE RJ45" },
					{ name: "FG-400F", item_code: "FG-400F", item_name: "Fortinet FortiGate 400F", brand: "Fortinet", item_group: "Firewall", tenure: "Perpetual", rate: 812000, stock_uom: "Nos", description: "NGFW appliance, 16 x GE RJ45, 8 x 10GE SFP+" },
					{ name: "FC-FG200F-UTP-1Y", item_code: "FC-FG200F-UTP-1Y", item_name: "FortiGate 200F UTP bundle, 1 yr", brand: "Fortinet", item_group: "Subscriptions", tenure: "1 year", rate: 86000, stock_uom: "Nos", description: "Unified threat protection + FortiCare" },
					{ name: "FC-FG200F-UTP-3Y", item_code: "FC-FG200F-UTP-3Y", item_name: "FortiGate 200F UTP bundle, 3 yr", brand: "Fortinet", item_group: "Subscriptions", tenure: "3 years", rate: 210000, stock_uom: "Nos", description: "Unified threat protection + FortiCare" },
					{ name: "C9200L-24P-4G", item_code: "C9200L-24P-4G", item_name: "Catalyst 9200L 24-port PoE+", brand: "Cisco", item_group: "Switching", tenure: "Perpetual", rate: 142000, stock_uom: "Nos", description: "24 x GE PoE+, 4 x 1G uplinks" },
					{ name: "PA-440", item_code: "PA-440", item_name: "PA-440 next-gen firewall", brand: "Palo Alto", item_group: "Firewall", tenure: "Perpetual", rate: 168000, stock_uom: "Nos", description: "8 x GE, 2.4 Gbps firewall" }
				];
			}

			this.catalog = items;
			return this.catalog;
		})().catch((e) => {
			this.catalogPromise = null;
			throw e;
		});

		return this.catalogPromise;
	}

	groupBadge(name) {
		if (!name) return "•";
		const m = {
			"Firewall": "FW",
			"ERP/EDR/MDR/NGAV": "EDR",
			"Identity Access Management (IAM)": "IAM",
			"Web Application Firewall (WAF)": "WAF",
			"Data Leakage Protection": "DLP",
			"Mobile Device Management (MDM)": "MDM",
			"Security Information & Event Management (SIEM)": "SIEM",
			"Cloud & Data Center Solutions": "DC",
			"Backup": "BK",
			"Network Monitoring Solutions": "NMS",
			"Vulnerability Assessment & Patch Management": "VA",
			"Email Security": "ES",
			"Email Solutions": "ES",
			"Information Rights Management (IRM)": "IRM",
			"Antispam": "AS",
			"SSL Certificate": "SSL",
			"Audio Video Solution": "AV",
			"Software Subscriptions": "SUB",
			"Software Applications": "APP",
			"Cybersecurity Services": "SEC",
			"Managed Services": "MSP",
			"Storage": "SAN",
			"Switches": "SW",
			"Servers": "SRV",
			"Wireless": "WIFI",
			"Virtualization": "VM",
			"Desktops": "PC",
			"Laptops": "NB",
		};
		if (m[name]) return m[name];
		const parts = name.split(/[\s/&-]+/).filter(Boolean);
		if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
		return name.slice(0, 2).toUpperCase();
	}

	async loadItemGroups() {
		if (this.itemGroups) return this.itemGroups;
		if (this.itemGroupsPromise) return this.itemGroupsPromise;
		this.itemGroupsPromise = (async () => {
			try {
				const r = await frappe.call({
					method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_item_groups"
				});
				this.itemGroups = r.message || [];
			} catch (e) {
				const list = await frappe.db.get_list("Item Group", {
					fields: ["name"],
					filters: { name: ["!=", "All Item Groups"] },
					order_by: "name asc",
					limit: 100
				}).catch(() => []);
				this.itemGroups = list.map((g) => ({ name: g.name, item_count: 0 }));
			}
			return this.itemGroups;
		})();
		return this.itemGroupsPromise;
	}

	async openPicker(type, replaceIdx = null, opts = {}) {
		if (type === "Upgrade") return this.openUpgradePicker(replaceIdx, opts);
		if (type !== "New") return this.openRenewalPicker(type, replaceIdx, opts);
		const esc = frappe.utils.escape_html;
		const T = this.addTypes()[type];
		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-pk" style="--pk:${T[1]};--pkbg:${T[0]}" role="dialog" aria-label="Add new item">
					<div class="hd" style="background:${T[0]}">
						<span class="ico" style="color:${T[1]};font-weight:800;font-size:16px">${T[2]}</span>
						<div style="flex-grow:1"><div class="ttl" style="color:${T[1]}">${Number.isFinite(replaceIdx) ? "Replace with new catalogue item" : "Add new item"}</div>
						<div style="font-size:13px;color:#5b6180;margin-top:2px">Pick from the item list. Brand and standard price are filled in.</div></div>
						<button class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd"><div class="olv3-loading">Loading items…</div></div>
					<div class="ft">
						<span class="cnt">Tick one or more items</span>
						<span style="display:flex;gap:10px"><button class="c" data-act="close">Cancel</button><button class="s" data-act="add" disabled>${Number.isFinite(replaceIdx) ? "Update item" : "Add items"}</button></span>
					</div>
				</div>
			</div>`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.olv3pk"); };
		$(document).on("keydown.olv3pk", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", '[data-act="close"]', close);

		let cat = [];
		try {
			cat = await this.loadCatalog();
			if (!Array.isArray(cat)) cat = [];
		} catch (catErr) {
			console.error("Failed to load catalog in openPicker:", catErr);
			$ov.find(".bd").html(`
				<div style="padding:48px 24px;text-align:center">
					<div style="font-size:14px;color:#dc2626;font-weight:600;margin-bottom:6px">Could not load catalogue items</div>
					<div style="font-size:12px;color:#6b7190;margin-bottom:16px">An error occurred while loading products from the server.</div>
					<button type="button" class="olv3-btn" data-act="retry-cat">Retry</button>
				</div>
			`);
			$ov.find('[data-act="retry-cat"]').on("click", async () => {
				$ov.find(".bd").html('<div class="olv3-loading">Loading items…</div>');
				this.catalogPromise = null;
				this.catalog = null;
				$ov.remove();
				await this.openPicker(type, replaceIdx, opts);
			});
			return;
		}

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
			<div class="res"><span class="rc"></span><button data-act="reset">Reset filters</button></div>
			<div class="tbl">
				<div class="th"><span></span><span>ITEM</span><span>ITEM GROUP</span><span>BRAND</span><span>TENURE</span><span style="text-align:right">PRICE</span></div>
				<div class="rows"></div>
			</div>`);

		const draw = () => {
			const q = st.q.toLowerCase();
			const list = cat.filter((c) => (!q || (c.name + " " + (c.item_name || "")).toLowerCase().includes(q))
				&& (st.group === "All" || c.item_group === st.group)
				&& (st.brand === "All" || c.brand === st.brand)
				&& (st.tenure === "All" || c.tenure === st.tenure)).slice(0, 200);
			$ov.find(".rows").html(list.length ? list.map((c) => {
				const bc = this.brandColor(c.brand);
				return `<button class="tr ${picked[c.name] ? "on" : ""}" data-code="${esc(c.name)}">
					<span class="ck">${picked[c.name] ? "✓" : ""}</span>
					<span style="min-width:0"><b>${esc(c.item_name || c.name)}</b><span class="code">${esc(c.name)}</span></span>
					<span style="font-size:12px;color:#2a3050">${esc(c.item_group || "")}</span>
					<span>${c.brand ? `<span class="bchip" style="background:${bc[0]};color:${bc[1]}"><i style="background:${bc[1]}"></i>${esc(c.brand)}</span>` : ""}</span>
					<span>${c.tenure ? `<span class="ten" style="${tenStyle(c.tenure)}">${esc(c.tenure)}</span>` : ""}</span>
					<b style="text-align:right;color:#1d2b86">${c.rate ? esc(format_currency(c.rate, this.doc.currency)) : "—"}</b>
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
		$ov.on("click", ".tr", (e) => {
			const c = $(e.currentTarget).data("code");
			if (Number.isFinite(replaceIdx)) {
				// Single select for replace
				Object.keys(picked).forEach((k) => delete picked[k]);
				picked[c] = true;
			} else {
				picked[c] = !picked[c];
			}
			draw();
		});
		$ov.on("click", '[data-act="add"]', async () => {
			const F = OLV3_FIELDS;
			const codes = Object.keys(picked).filter((k) => picked[k]);
			if (!codes.length) return;
			const expDate = frappe.datetime.add_days(frappe.datetime.get_today(), 15);
			const conv = Number(this.doc.conversion_rate) || 1;

			if (typeof opts.onAddBatch === "function") {
				const itemsToAdd = codes.map((code) => {
					const c = cat.find((x) => x.name === code);
					if (!c) return null;
					const rate = Number(c.rate) || 0;
					const qty = 1;
					const amt = qty * rate;
					return {
						doctype: "Opportunity Item",
						item_code: c.name, item_name: c.item_name, description: c.description, item_group: c.item_group,
						brand: c.brand, uom: c.stock_uom, qty: qty, rate: rate, amount: amt,
						base_rate: rate * conv, base_amount: amt * conv,
						expected_date: expDate,
						[F.expDate]: expDate,
						opportunity_type: "New",
						[F.itemType]: "New",
						sales_stage: this.getDefaultItemStage(),
						[F.stage]: this.getDefaultItemStage(),
						forecast: "Include",
						[F.forecast]: "Include",
					};
				}).filter(Boolean);
				close();
				await opts.onAddBatch(itemsToAdd);
				return;
			}

			if (typeof opts.onAdd === "function") {
				for (const code of codes) {
					const c = cat.find((x) => x.name === code);
					if (!c) continue;
					const rate = Number(c.rate) || 0;
					const qty = 1;
					const amt = qty * rate;
					await opts.onAdd({
						doctype: "Opportunity Item",
						item_code: c.name, item_name: c.item_name, description: c.description, item_group: c.item_group,
						brand: c.brand, uom: c.stock_uom, qty: qty, rate: rate, amount: amt,
						base_rate: rate * conv, base_amount: amt * conv,
						expected_date: expDate,
						[F.expDate]: expDate,
						opportunity_type: "New",
						[F.itemType]: "New",
						sales_stage: this.getDefaultItemStage(),
						[F.stage]: this.getDefaultItemStage(),
						forecast: "Include",
						[F.forecast]: "Include",
					});
				}
				close();
				return;
			}

			const isRepl = Number.isFinite(replaceIdx) && this.doc && this.doc.items && this.doc.items[replaceIdx] && codes.length === 1;
			const prevRow = isRepl ? Object.assign({}, this.doc.items[replaceIdx]) : null;
			const fcFrom = this.doc.items.length;
			if (isRepl) {
				const c = cat.find((x) => x.name === codes[0]);
				const rate = Number(c.rate) || 0;
				const qty = Number(this.doc.items[replaceIdx].qty) || 1;
				const amt = qty * rate;
				const row = {
					doctype: "Opportunity Item",
					item_code: c.name, item_name: c.item_name, description: c.description, item_group: c.item_group,
					brand: c.brand, uom: c.stock_uom, qty: qty, rate: rate, amount: amt,
					base_rate: rate * conv, base_amount: amt * conv,
					expected_date: expDate,
					[F.expDate]: expDate,
					opportunity_type: "New",
					[F.itemType]: "New",
					sales_stage: this.getDefaultItemStage(),
					[F.stage]: this.getDefaultItemStage(),
					forecast: "Include",
					[F.forecast]: "Include",
				};
				if (this.doc.items[replaceIdx].name) row.name = this.doc.items[replaceIdx].name;
				this.doc.items[replaceIdx] = row;
			} else {
				codes.forEach((code) => {
					const c = cat.find((x) => x.name === code);
					const rate = Number(c.rate) || 0;
					const qty = 1;
					const amt = qty * rate;
					this.doc.items.push({
						doctype: "Opportunity Item",
						item_code: c.name, item_name: c.item_name, description: c.description, item_group: c.item_group,
						brand: c.brand, uom: c.stock_uom, qty: qty, rate: rate, amount: amt,
						base_rate: rate * conv, base_amount: amt * conv,
						expected_date: expDate,
						[F.expDate]: expDate,
						opportunity_type: "New",
						[F.itemType]: "New",
						sales_stage: this.getDefaultItemStage(),
						[F.stage]: this.getDefaultItemStage(),
						forecast: "Include",
						[F.forecast]: "Include",
					});
				});
			}
			if (isRepl) this.markPendingFcExp(this.doc.items[replaceIdx], prevRow);
			else this.doc.items.slice(fcFrom).forEach((row) => this.markPendingFcExp(row));
			close();
			await this.afterItemsAdded();
		});
	}

	async loadRenewals() {
		const custId = (this.doc.opportunity_from === "Customer" && this.doc.party_name) ? this.doc.party_name : (this.doc.customer_name || this.doc.party_name);
		if (!custId) { this.renewals = []; this.renewalsFor = ""; return []; }
		if (this.renewals && this.renewalsFor === custId) return this.renewals;

		const rows = await new Promise((resolve) => {
			frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_customer_renewals",
				args: { customer: custId },
				callback: (r) => resolve(r && r.message ? r.message : []),
				error: () => resolve([])
			});
		});

		this.renewals = rows || [];
		this.renewalsFor = custId;
		return this.renewals;
	}

	async openRenewalPicker(type, replaceIdx = null, opts = {}) {
		const esc = frappe.utils.escape_html, F = OLV3_FIELDS;
		const T = this.addTypes()[type] || this.addTypes().Renewal;
		const cust = (opts && opts.customer) || this.doc.customer_name || this.doc.party_name;
		const HELP = {
			Renewal: `Active renewals for ${cust}. Adds the same item, qty and serial to renew it.`,
			Additional: `Active renewals for ${cust}. Adds more quantity to an existing subscription or license.`,
		};
		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-pk ren" style="--pk:${T[1]};--pkbg:${T[0]}" role="dialog" aria-label="Add ${type.toLowerCase()} item">
					<div class="hd" style="background:${T[0]}">
						<span class="ico" style="color:${T[1]};font-weight:800;font-size:16px">${T[2]}</span>
						<div style="flex-grow:1"><div class="ttl" style="color:${T[1]}">${Number.isFinite(replaceIdx) ? "Replace with " + type.toLowerCase() + " item" : "Add " + type.toLowerCase() + " item"}</div>
						<div style="font-size:13px;color:#5b6180;margin-top:2px">${esc(HELP[type] || HELP.Renewal)}</div></div>
						<button class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd"><div class="olv3-loading">Loading active renewals…</div></div>
					<div class="ft">
						<span class="cnt">Tick one or more items</span>
						<span style="display:flex;gap:10px"><button class="c" data-act="close">Cancel</button><button class="s" data-act="add" disabled>${Number.isFinite(replaceIdx) ? "Update item" : "Add items"}</button></span>
					</div>
				</div>
			</div>`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.olv3pk"); };
		$(document).on("keydown.olv3pk", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", '[data-act="close"]', close);

		const rows = await this.loadRenewals();
		if (!rows.length) {
			$ov.find(".bd").html(`<div class="empty">No active renewals found for ${esc(cust)}.</div>`);
			return;
		}
		const picked = {};
		const st = { q: "", group: "All", brand: "All", tenure: "All" };
		const uniq = (k) => ["All"].concat([...new Set(rows.map((c) => c[k]).filter(Boolean))].sort());
		const optsHtml = (arr, v) => arr.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("");
		const RSVG = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4"></path><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"></path></svg>`;

		$ov.find(".bd").html(`
			<div class="flt">
				<label>SEARCH<input data-f="q" placeholder="Item code, name, renewal ID or serial"></label>
				<label>ITEM GROUP<select data-f="group">${optsHtml(uniq("item_group"), "All")}</select></label>
				<label>BRAND<select data-f="brand">${optsHtml(uniq("brand"), "All")}</select></label>
				<label>TENURE<select data-f="tenure">${optsHtml(uniq("tenure"), "All")}</select></label>
			</div>
			<div class="res"><span class="rc"></span><button data-act="reset">Reset filters</button></div>
			<div class="tbl">
				<div class="th"><span></span><span>ITEM FROM RENEWAL LIST</span><span>BRAND</span><span>SERIAL / CONTRACT</span><span>END DATE</span><span style="text-align:right">LAST VALUE</span></div>
				<div class="rows"></div>
			</div>
			<div class="foot-note">Showing items from ${new Set(rows.map((r) => r.renId)).size} active renewals for ${esc(cust)}.</div>`);

		const draw = () => {
			const q = st.q.toLowerCase();
			const list = rows.map((r, i) => ({ r, i })).filter(({ r }) =>
				(!q || [r.item_code, r.item_name, r.renId, r.serial].join(" ").toLowerCase().includes(q))
				&& (st.group === "All" || r.item_group === st.group)
				&& (st.brand === "All" || r.brand === st.brand)
				&& (st.tenure === "All" || r.tenure === st.tenure));
			$ov.find(".rows").html(list.length ? list.map(({ r, i }) => {
				const bc = this.brandColor(r.brand);
				const d = r.end ? frappe.datetime.get_day_diff(r.end, frappe.datetime.get_today()) : null;
				const pc = d === null ? "background:#f1f3f9;color:#4b5270" : d <= 30 ? "background:#ffe4e6;color:#be123c" : d <= 60 ? "background:#fff1d6;color:#92400e" : "background:#e3f7ee;color:#065f46";
				const dc = d === null ? "#8a90ad" : d <= 30 ? "#be123c" : d <= 60 ? "#b45309" : "#047857";
				return `<button class="tr ${picked[i] ? "on" : ""}" data-i="${i}">
					<span class="ck ${Number.isFinite(replaceIdx) ? "radio" : ""}">${picked[i] ? "✓" : ""}</span>
					<span style="min-width:0"><b>${esc(r.item_name)}</b>
						<span class="rchips"><span class="rid">${RSVG}${esc(r.renId)}</span><span class="rq">Qty ${r.qty}${r.uom ? " " + esc(r.uom) : ""}</span>${r.tenure ? `<span class="rq">${esc(r.tenure)}</span>` : ""}</span></span>
					<span>${r.brand ? `<span class="bchip" style="background:${bc[0]};color:${bc[1]}"><i style="background:${bc[1]}"></i>${esc(r.brand)}</span>` : ""}</span>
					<span class="serial">${esc(r.serial || "—")}</span>
					<span>${r.end ? `<span class="endp" style="${pc}">Ends ${esc(frappe.datetime.str_to_user(r.end))}</span><span class="dl" style="color:${dc}">${d < 0 ? Math.abs(d) + " days ago" : d + " days left"}</span>` : "—"}</span>
					<b style="text-align:right">${esc(format_currency(r.amount, this.doc.currency))}</b>
				</button>`;
			}).join("") : `<div class="empty">No active renewals match these filters.</div>`);
			$ov.find(".rc").text(`${list.length} of ${rows.length} renewal lines`);
			$ov.find(".flt select").each((_, s) => $(s).toggleClass("act", $(s).val() !== "All"));
			const n = Object.keys(picked).filter((k) => picked[k]).length;
			$ov.find(".ft .cnt").text(n ? `${n} selected` : (Number.isFinite(replaceIdx) ? "Select a replacement renewal line" : "Tick one or more items"));
			$ov.find('[data-act="add"]').prop("disabled", !n).text(n ? (Number.isFinite(replaceIdx) ? "Update item" : `Add ${n} item${n > 1 ? "s" : ""}`) : (Number.isFinite(replaceIdx) ? "Update item" : "Add items"));
		};
		draw();

		$ov.on("input change", "[data-f]", (e) => { st[$(e.currentTarget).data("f")] = $(e.currentTarget).val(); draw(); });
		$ov.on("click", '[data-act="reset"]', () => {
			Object.assign(st, { q: "", group: "All", brand: "All", tenure: "All" });
			$ov.find('[data-f="q"]').val(""); $ov.find(".flt select").val("All");
			draw();
		});
		$ov.on("click", ".tr", (e) => {
			const i = +$(e.currentTarget).data("i");
			if (Number.isFinite(replaceIdx)) {
				Object.keys(picked).forEach((k) => delete picked[k]);
				picked[i] = true;
			} else {
				picked[i] = !picked[i];
			}
			draw();
		});
		$ov.on("click", '[data-act="add"]', async () => {
			const idx = Object.keys(picked).filter((k) => picked[k]).map(Number);
			if (!idx.length) return;
			const expDate = frappe.datetime.add_days(frappe.datetime.get_today(), 15);
			const conv = Number(this.doc.conversion_rate) || 1;

			if (typeof opts.onAdd === "function") {
				idx.forEach((i) => {
					const r = rows[i];
					const qty = type === "Additional" ? 1 : (Number(r.qty) || 1);
					const rate = Number(r.rate) || 0;
					const amt = qty * rate;
					const row = {
						doctype: "Opportunity Item",
						item_code: r.item_code, item_name: r.item_name, description: r.description, item_group: r.item_group,
						brand: r.brand, uom: r.uom, qty, rate, amount: amt,
						base_rate: rate * conv, base_amount: amt * conv,
						expected_date: expDate,
						[F.expDate]: expDate,
						opportunity_type: type,
						[F.itemType]: type,
						renewal_id: r.renId,
						[F.renId]: r.renId,
						[F.renEnd]: r.end,
						sales_stage: this.getDefaultItemStage(),
						[F.stage]: this.getDefaultItemStage(),
						forecast: "Include",
						[F.forecast]: "Include",
					};
					if (r.serial) { row.serial_no = r.serial; row.custom_serial_no = r.serial; }
					if (r.start_date) row.start_date = r.start_date;
					if (r.end) row.end_date = r.end;
					opts.onAdd(row);
				});
				close();
				return;
			}

			const isRepl = Number.isFinite(replaceIdx) && this.doc && this.doc.items && this.doc.items[replaceIdx] && idx.length === 1;
			const prevRow = isRepl ? Object.assign({}, this.doc.items[replaceIdx]) : null;
			const fcFrom = this.doc.items.length;
			if (isRepl) {
				const r = rows[idx[0]];
				const qty = type === "Additional" ? 1 : (Number(r.qty) || 1);
				const rate = Number(r.rate) || 0;
				const amt = qty * rate;
				const row = {
					doctype: "Opportunity Item",
					item_code: r.item_code, item_name: r.item_name, description: r.description, item_group: r.item_group,
					brand: r.brand, uom: r.uom, qty, rate, amount: amt,
					base_rate: rate * conv, base_amount: amt * conv,
					expected_date: expDate,
					[F.expDate]: expDate,
					opportunity_type: type,
					[F.itemType]: type,
					renewal_id: r.renId,
					[F.renId]: r.renId,
					[F.renEnd]: r.end,
					sales_stage: this.getDefaultItemStage(),
					[F.stage]: this.getDefaultItemStage(),
					forecast: "Include",
					[F.forecast]: "Include",
				};
				if (this.doc.items[replaceIdx].name) row.name = this.doc.items[replaceIdx].name;
				if (r.serial) { row.serial_no = r.serial; row.custom_serial_no = r.serial; }
				if (r.start_date) row.start_date = r.start_date;
				if (r.end) row.end_date = r.end;
				this.doc.items[replaceIdx] = row;
			} else {
				idx.forEach((i) => {
					const r = rows[i];
					const qty = type === "Additional" ? 1 : (Number(r.qty) || 1);
					const rate = Number(r.rate) || 0;
					const amt = qty * rate;
					const row = {
						doctype: "Opportunity Item",
						item_code: r.item_code, item_name: r.item_name, description: r.description, item_group: r.item_group,
						brand: r.brand, uom: r.uom, qty, rate, amount: amt,
						base_rate: rate * conv, base_amount: amt * conv,
						expected_date: expDate,
						[F.expDate]: expDate,
						opportunity_type: type,
						[F.itemType]: type,
						renewal_id: r.renId,
						[F.renId]: r.renId,
						[F.renEnd]: r.end,
						sales_stage: this.getDefaultItemStage(),
						[F.stage]: this.getDefaultItemStage(),
						forecast: "Include",
						[F.forecast]: "Include",
					};
					if (r.serial) { row.serial_no = r.serial; row.custom_serial_no = r.serial; }
					if (r.start_date) row.start_date = r.start_date;
					if (r.end) row.end_date = r.end;
					this.doc.items.push(row);
				});
			}
			if (isRepl) this.markPendingFcExp(this.doc.items[replaceIdx], prevRow);
			else this.doc.items.slice(fcFrom).forEach((row) => this.markPendingFcExp(row));
			close();
			await this.afterItemsAdded();
		});
	}

	async openUpgradePicker(replaceIdx = null, opts = {}) {
		const esc = frappe.utils.escape_html, F = OLV3_FIELDS;
		const T = this.addTypes().Upgrade;
		const cust = (opts && opts.customer) || this.doc.customer_name || this.doc.party_name;
		const conv = Number(this.doc.conversion_rate) || 1;

		if (!cust || (this.doc.opportunity_from && this.doc.opportunity_from !== "Customer")) {
			frappe.msgprint({
				title: __("Customer Required"),
				indicator: "orange",
				message: __("Please specify a Customer on this Opportunity to load existing renewals for upgrade.")
			});
			return;
		}

		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-pk ren" style="--pk:${T[1]};--pkbg:${T[0]}" role="dialog" aria-label="Upgrade item">
					<div class="hd" style="background:${T[0]}">
						<span class="ico" style="color:${T[1]};font-weight:800;font-size:16px">${T[2]}</span>
						<div style="flex-grow:1;min-width:0">
							<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
								<div class="ttl" style="color:${T[1]}">Upgrade Item</div>
								<span class="step-badge" style="background:#fff;color:${T[1]};border:1px solid #ddd6fe">Step 1 of 2: Select Renewal Contract</span>
							</div>
							<div class="sub" style="font-size:13px;color:#5b6180;margin-top:2px">Step 1 of 2: Select the existing renewal contract or product to upgrade.</div>
						</div>
						<button class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd"><div class="olv3-loading">Loading renewals &amp; catalog…</div></div>
					<div class="ft">
						<span class="cnt">Select a renewal contract to upgrade</span>
						<span style="display:flex;gap:10px">
							<button class="c" data-act="back" style="display:none">‹ Back</button>
							<button class="c" data-act="close">Cancel</button>
							<button class="s" data-act="next" disabled style="background:${T[1]};color:#fff">Next: Select Product →</button>
						</span>
					</div>
				</div>
			</div>`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.olv3pk"); };
		$(document).on("keydown.olv3pk", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", '[data-act="close"]', close);

		// Load data in parallel
		const [renewals, cat] = await Promise.all([this.loadRenewals(), this.loadCatalog()]);

		let upgradeStep = 1;
		let selectedUpgradeRenewal = null;
		let selectedCatItem = null;

		// If replacing an existing item that already links to a renewal, prefill and jump to step 2
		if (Number.isFinite(replaceIdx) && this.doc && this.doc.items && this.doc.items[replaceIdx]) {
			const it = this.doc.items[replaceIdx];
			const renId = it[F.renId] || it.renewal_id;
			if (renId) {
				const matchedRen = (renewals || []).find((r) => r.renId === renId);
				selectedUpgradeRenewal = matchedRen || {
					renId: renId,
					item_code: it.item_code || "",
					item_name: it.item_name || it.item_code || "Contract Item",
					qty: Number(it.qty) || 1,
					rate: Number(it[F.buy] || it.spq_rate || 0),
					amount: (Number(it.qty) || 1) * Number(it[F.buy] || it.spq_rate || 0),
					end: it[F.renEnd] || it.custom_renewal_end_date || it.expected_date || "",
					start_date: it.start_date || "",
					serial: it.serial_no || it.custom_serial_no || "",
					brand: it.brand || "",
					item_group: it.item_group || "",
					uom: it.uom || "Nos",
				};
				upgradeStep = 2;
			}
		}

		const RSVG = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4"></path><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4"></path></svg>`;
		const uniq = (arr, k) => ["All"].concat([...new Set(arr.map((c) => c[k]).filter(Boolean))].sort());
		const optsHtml = (arr, v) => arr.map((o) => `<option ${o === v ? "selected" : ""}>${esc(o)}</option>`).join("");
		const tenStyle = (t) => /perpetual/i.test(t) ? "background:#f1f3f9;color:#4b5270" : /month/i.test(t) ? "background:#e6f6f4;color:#0f766e" : "background:#f3e8ff;color:#6d28d9";

		// Step 1 filter state
		const st1 = { q: "", group: "All", brand: "All" };
		// Step 2 filter state
		const st2 = { q: "", group: "All", brand: "All", tenure: "All" };

		const renderStep1 = () => {
			$ov.find(".olv3-dlg").addClass("ren");
			$ov.find(".step-badge").text("Step 1 of 2: Select Renewal Contract");
			$ov.find(".sub").text(`Active renewals for ${cust}. Select the existing contract or product the customer currently has.`);
			$ov.find('[data-act="back"]').hide();
			$ov.find('[data-act="confirm"]').remove();
			$ov.find('[data-act="next"]').show().text("Next: Select Product →");

			if (!renewals.length) {
				$ov.find(".bd").html(`
					<div class="empty">
						<div style="font-size:15px;font-weight:700;color:#2a3050;margin-bottom:6px">No active renewals found for ${esc(cust)}</div>
						<div style="color:#6b7190;font-size:13px">An active renewal contract is required to perform an item upgrade.</div>
					</div>`);
				$ov.find(".ft .cnt").text("No renewals available");
				$ov.find('[data-act="next"]').prop("disabled", true);
				return;
			}

			$ov.find(".bd").html(`
				<div class="flt">
					<label>SEARCH<input data-f1="q" value="${esc(st1.q)}" placeholder="Item code, name, renewal ID or serial"></label>
					<label>ITEM GROUP<select data-f1="group">${optsHtml(uniq(renewals, "item_group"), st1.group)}</select></label>
					<label>BRAND<select data-f1="brand">${optsHtml(uniq(renewals, "brand"), st1.brand)}</select></label>
				</div>
				<div class="res"><span class="rc"></span><button data-act="reset1">Reset filters</button></div>
				<div class="tbl">
					<div class="th"><span></span><span>ITEM FROM RENEWAL LIST</span><span>BRAND</span><span>SERIAL / CONTRACT</span><span>END DATE</span><span style="text-align:right">LAST VALUE</span></div>
					<div class="rows"></div>
				</div>
				<div class="foot-note">Showing items from ${new Set(renewals.map((r) => r.renId)).size} active renewals for ${esc(cust)}. Single click to select.</div>`);

			const drawRows1 = () => {
				const q = st1.q.toLowerCase();
				const list = renewals.map((r, i) => ({ r, i })).filter(({ r }) =>
					(!q || [r.item_code, r.item_name, r.renId, r.serial].join(" ").toLowerCase().includes(q))
					&& (st1.group === "All" || r.item_group === st1.group)
					&& (st1.brand === "All" || r.brand === st1.brand));

				$ov.find(".rows").html(list.length ? list.map(({ r, i }) => {
					const isSel = selectedUpgradeRenewal && (selectedUpgradeRenewal === r || (selectedUpgradeRenewal.renId === r.renId && selectedUpgradeRenewal.item_code === r.item_code));
					const bc = this.brandColor(r.brand);
					const d = r.end ? frappe.datetime.get_day_diff(r.end, frappe.datetime.get_today()) : null;
					const pc = d === null ? "background:#f1f3f9;color:#4b5270" : d <= 30 ? "background:#ffe4e6;color:#be123c" : d <= 60 ? "background:#fff1d6;color:#92400e" : "background:#e3f7ee;color:#065f46";
					const dc = d === null ? "#8a90ad" : d <= 30 ? "#be123c" : d <= 60 ? "#b45309" : "#047857";
					return `<button class="tr ${isSel ? "on" : ""}" data-ri="${i}">
						<span class="ck radio">${isSel ? "✓" : ""}</span>
						<span style="min-width:0"><b>${esc(r.item_name)}</b>
							<span class="rchips"><span class="rid">${RSVG}${esc(r.renId)}</span><span class="rq">Qty ${r.qty}${r.uom ? " " + esc(r.uom) : ""}</span>${r.tenure ? `<span class="rq">${esc(r.tenure)}</span>` : ""}</span></span>
						<span>${r.brand ? `<span class="bchip" style="background:${bc[0]};color:${bc[1]}"><i style="background:${bc[1]}"></i>${esc(r.brand)}</span>` : ""}</span>
						<span class="serial">${esc(r.serial || "—")}</span>
						<span>${r.end ? `<span class="endp" style="${pc}">Ends ${esc(frappe.datetime.str_to_user(r.end))}</span><span class="dl" style="color:${dc}">${d < 0 ? Math.abs(d) + " days ago" : d + " days left"}</span>` : "—"}</span>
						<b style="text-align:right">${esc(format_currency(r.amount, this.doc.currency))}</b>
					</button>`;
				}).join("") : `<div class="empty">No active renewals match these filters.</div>`);

				$ov.find(".rc").text(`${list.length} of ${renewals.length} renewal lines`);
				$ov.find(".flt select").each((_, s) => $(s).toggleClass("act", $(s).val() !== "All"));

				if (selectedUpgradeRenewal) {
					$ov.find(".ft .cnt").html(`Selected: <b>${esc(selectedUpgradeRenewal.item_name || selectedUpgradeRenewal.item_code)}</b> (${esc(selectedUpgradeRenewal.renId)})`);
					$ov.find('[data-act="next"]').prop("disabled", false);
				} else {
					$ov.find(".ft .cnt").text("Select a renewal contract to upgrade");
					$ov.find('[data-act="next"]').prop("disabled", true);
				}
			};

			drawRows1();

			$ov.find(".bd").off("input change", "[data-f1]").on("input change", "[data-f1]", (e) => {
				st1[$(e.currentTarget).data("f1")] = $(e.currentTarget).val();
				drawRows1();
			});
			$ov.find(".bd").off("click", '[data-act="reset1"]').on("click", '[data-act="reset1"]', () => {
				Object.assign(st1, { q: "", group: "All", brand: "All" });
				$ov.find('[data-f1="q"]').val("");
				$ov.find('[data-f1="group"], [data-f1="brand"]').val("All");
				drawRows1();
			});
			$ov.find(".bd").off("click", ".tr[data-ri]").on("click", ".tr[data-ri]", (e) => {
				const idx = +$(e.currentTarget).data("ri");
				selectedUpgradeRenewal = renewals[idx];
				drawRows1();
			});
			$ov.find(".bd").off("dblclick", ".tr[data-ri]").on("dblclick", ".tr[data-ri]", (e) => {
				const idx = +$(e.currentTarget).data("ri");
				selectedUpgradeRenewal = renewals[idx];
				upgradeStep = 2;
				renderStep2();
			});
		};

		const renderStep2 = () => {
			$ov.find(".olv3-dlg").removeClass("ren");
			$ov.find(".step-badge").text("Step 2 of 2: Select Replacement Product");
			$ov.find(".sub").html(`Upgrading from: <b style="color:#111827">${esc(selectedUpgradeRenewal.item_name || selectedUpgradeRenewal.item_code)}</b> <span style="color:#6d28d9;font-weight:700">(Renewal ID: ${esc(selectedUpgradeRenewal.renId)})</span>. Select the new product from catalogue.`);
			$ov.find('[data-act="back"]').show();
			$ov.find('[data-act="next"]').hide();
			if (!$ov.find('[data-act="confirm"]').length) {
				$ov.find(".ft span:last-child").append(`<button class="s" data-act="confirm" style="background:${T[1]};color:#fff" disabled>${Number.isFinite(replaceIdx) ? "Update Upgraded Item" : "Add Upgraded Item"}</button>`);
			} else {
				$ov.find('[data-act="confirm"]').show();
			}

			$ov.find(".bd").html(`
				<div class="flt">
					<label>SEARCH<input data-f2="q" value="${esc(st2.q)}" placeholder="Item code or name to upgrade to..."></label>
					<label>ITEM GROUP<select data-f2="group">${optsHtml(uniq(cat, "item_group"), st2.group)}</select></label>
					<label>BRAND<select data-f2="brand">${optsHtml(uniq(cat, "brand"), st2.brand)}</select></label>
					<label>TENURE<select data-f2="tenure">${optsHtml(uniq(cat, "tenure"), st2.tenure)}</select></label>
				</div>
				<div class="res"><span class="rc"></span><button data-act="reset2">Reset filters</button></div>
				<div class="tbl">
					<div class="th"><span></span><span>REPLACEMENT ITEM</span><span>ITEM GROUP</span><span>BRAND</span><span>TENURE</span><span style="text-align:right">PRICE</span></div>
					<div class="rows"></div>
				</div>`);

			const drawRows2 = () => {
				const q = st2.q.toLowerCase();
				const list = cat.filter((c) => (!q || (c.name + " " + (c.item_name || "")).toLowerCase().includes(q))
					&& (st2.group === "All" || c.item_group === st2.group)
					&& (st2.brand === "All" || c.brand === st2.brand)
					&& (st2.tenure === "All" || c.tenure === st2.tenure)).slice(0, 200);

				$ov.find(".rows").html(list.length ? list.map((c) => {
					const isSel = selectedCatItem && selectedCatItem.name === c.name;
					const bc = this.brandColor(c.brand);
					return `<button class="tr ${isSel ? "on" : ""}" data-code="${esc(c.name)}">
						<span class="ck radio">${isSel ? "✓" : ""}</span>
						<span style="min-width:0"><b>${esc(c.item_name || c.name)}</b><span class="code">${esc(c.name)}</span></span>
						<span style="font-size:12px;color:#2a3050">${esc(c.item_group || "")}</span>
						<span>${c.brand ? `<span class="bchip" style="background:${bc[0]};color:${bc[1]}"><i style="background:${bc[1]}"></i>${esc(c.brand)}</span>` : ""}</span>
						<span>${c.tenure ? `<span class="ten" style="${tenStyle(c.tenure)}">${esc(c.tenure)}</span>` : ""}</span>
						<b style="text-align:right;color:#1d2b86">${c.rate ? esc(format_currency(c.rate, this.doc.currency)) : "—"}</b>
					</button>`;
				}).join("") : `<div class="empty">No items match these filters.</div>`);

				$ov.find(".rc").text(`${list.length} of ${cat.length} items`);
				$ov.find(".flt select").each((_, s) => $(s).toggleClass("act", $(s).val() !== "All"));

				if (selectedCatItem) {
					$ov.find(".ft .cnt").html(`Upgrading to: <b>${esc(selectedCatItem.item_name || selectedCatItem.name)}</b> (${selectedCatItem.rate ? esc(format_currency(selectedCatItem.rate, this.doc.currency)) : "—"})`);
					$ov.find('[data-act="confirm"]').prop("disabled", false);
				} else {
					$ov.find(".ft .cnt").text("Select a replacement catalogue item to upgrade to");
					$ov.find('[data-act="confirm"]').prop("disabled", true);
				}
			};

			drawRows2();

			$ov.find(".bd").off("input change", "[data-f2]").on("input change", "[data-f2]", (e) => {
				st2[$(e.currentTarget).data("f2")] = $(e.currentTarget).val();
				drawRows2();
			});
			$ov.find(".bd").off("click", '[data-act="reset2"]').on("click", '[data-act="reset2"]', () => {
				Object.assign(st2, { q: "", group: "All", brand: "All", tenure: "All" });
				$ov.find('[data-f2="q"]').val("");
				$ov.find(".flt select").val("All");
				drawRows2();
			});
			$ov.find(".bd").off("click", ".tr[data-code]").on("click", ".tr[data-code]", (e) => {
				const code = $(e.currentTarget).data("code");
				selectedCatItem = cat.find((x) => x.name === code);
				drawRows2();
			});
			$ov.find(".bd").off("dblclick", ".tr[data-code]").on("dblclick", ".tr[data-code]", (e) => {
				const code = $(e.currentTarget).data("code");
				selectedCatItem = cat.find((x) => x.name === code);
				$ov.find('[data-act="confirm"]').click();
			});
		};

		// Event handlers for navigation
		$ov.off("click", '[data-act="next"]').on("click", '[data-act="next"]', () => {
			if (!selectedUpgradeRenewal) {
				frappe.show_alert({ message: __("Please select a renewal contract to upgrade"), indicator: "orange" });
				return;
			}
			upgradeStep = 2;
			renderStep2();
		});

		$ov.off("click", '[data-act="back"]').on("click", '[data-act="back"]', () => {
			upgradeStep = 1;
			renderStep1();
		});

		$ov.off("click", '[data-act="confirm"]').on("click", '[data-act="confirm"]', async () => {
			if (!selectedUpgradeRenewal) {
				frappe.show_alert({ message: __("Please select a renewal to upgrade"), indicator: "orange" });
				upgradeStep = 1;
				renderStep1();
				return;
			}
			if (!selectedCatItem) {
				frappe.show_alert({ message: __("Please select a replacement catalogue item"), indicator: "orange" });
				return;
			}

			const qty = Number(selectedUpgradeRenewal.qty) || 1;
			const rate = Number(selectedCatItem.rate) || 0;
			const amt = qty * rate;
			const buyRate = Number(selectedUpgradeRenewal.rate) || 0;
			const expDate = selectedUpgradeRenewal.end || frappe.datetime.add_days(frappe.datetime.get_today(), 15);
			const descText = selectedCatItem.description || `Upgraded from ${selectedUpgradeRenewal.item_name || selectedUpgradeRenewal.item_code} (Renewal ID: ${selectedUpgradeRenewal.renId})`;

			const row = {
				doctype: "Opportunity Item",
				item_code: selectedCatItem.name,
				item_name: selectedCatItem.item_name || selectedCatItem.name,
				description: descText,
				item_group: selectedCatItem.item_group || "",
				brand: selectedCatItem.brand || "",
				uom: selectedCatItem.stock_uom || selectedUpgradeRenewal.uom || "Nos",
				qty: qty,
				rate: rate,
				amount: amt,
				base_rate: rate * conv,
				base_amount: amt * conv,
				[F.buy]: buyRate,
				spq_rate: buyRate,
				spq_amount: qty * buyRate,
				expected_date: expDate,
				[F.expDate]: expDate,
				opportunity_type: "Upgrade",
				[F.itemType]: "Upgrade",
				renewal_id: selectedUpgradeRenewal.renId,
				[F.renId]: selectedUpgradeRenewal.renId,
				[F.renEnd]: selectedUpgradeRenewal.end || "",
				sales_stage: this.getDefaultItemStage(),
				[F.stage]: this.getDefaultItemStage(),
				forecast: "Include",
				[F.forecast]: "Include",
			};

			if (selectedUpgradeRenewal.serial) {
				row.serial_no = selectedUpgradeRenewal.serial;
				row.custom_serial_no = selectedUpgradeRenewal.serial;
			}
			if (selectedUpgradeRenewal.start_date) {
				row.start_date = selectedUpgradeRenewal.start_date;
			}
			if (selectedUpgradeRenewal.end) {
				row.end_date = selectedUpgradeRenewal.end;
			}

			if (typeof opts.onAdd === "function") {
				close();
				opts.onAdd(row, selectedUpgradeRenewal, selectedCatItem);
				return;
			}

			const isUpRepl = Number.isFinite(replaceIdx) && this.doc && this.doc.items && this.doc.items[replaceIdx];
			this.markPendingFcExp(row, isUpRepl ? this.doc.items[replaceIdx] : null);

			if (isUpRepl) {
				if (this.doc.items[replaceIdx].name) row.name = this.doc.items[replaceIdx].name;
				this.doc.items[replaceIdx] = row;
			} else {
				this.doc.items.push(row);
			}

			close();
			if (row.__olv3_pending) {
				await this.afterItemsAdded();
				return;
			}
			await this.saveDoc();
			this.rerender();
			frappe.show_alert({
				message: __(`Upgraded item "{0}" added with Renewal ID {1}`, [row.item_name, selectedUpgradeRenewal.renId]),
				indicator: "green"
			});
		});

		// Initial display
		if (upgradeStep === 2 && selectedUpgradeRenewal) {
			renderStep2();
		} else {
			renderStep1();
		}
	}

	openDetailItemPopup(type, replaceIdx = null) {
		return this.openPicker(type, replaceIdx);
	}

	openNewFormItemPopup(type, replaceIdx = null, opts = {}) {
		return this.openPicker(type, replaceIdx, opts);
	}

	async renderHealth(doc) {
		const esc = frappe.utils.escape_html, F = OLV3_FIELDS;
		const $box = this.$content.find("#olv3-health");
		const today = frappe.datetime.get_today();
		const items = doc.items || [];
		const total = items.reduce((t, r) => t + (r.amount || 0), 0);
		const safe = (p) => p.catch(() => null);

		// ---- inputs
		const [appr, lastMail, invoices] = await Promise.all([
			safe(frappe.db.get_list("Approval Request", { filters: { [F.apprRefField]: doc.name }, fields: [F.apprStatusField], limit: 50 })),
			doc.contact_email ? safe(frappe.db.get_list("Communication", {
				filters: { reference_doctype: "Opportunity", reference_name: doc.name, sent_or_received: "Received" },
				fields: ["communication_date"], order_by: "communication_date desc", limit: 1,
			})) : Promise.resolve(null),
			doc.opportunity_from === "Customer" ? safe(frappe.db.get_list("Sales Invoice", {
				filters: { customer: doc.party_name, docstatus: 1, outstanding_amount: [">", 0] },
				fields: ["name", "outstanding_amount", "due_date"], limit: 500,
			})) : Promise.resolve([]),
		]);

		// 1 Margin (30)
		const hasMissingBuy = !items.length || items.some((r) => !flt(r[F.buy]) || flt(r[F.buy]) <= 0);
		const hasMissingSell = !items.length || total <= 0 || items.some((r) => !flt(r.amount) || flt(r.amount) <= 0);
		const hasCost = !hasMissingBuy && !hasMissingSell;
		const cost = hasCost ? items.reduce((t, r) => t + (r.qty || 0) * (r[F.buy] || 0), 0) : 0;
		const orc = items.filter((r) => r[F.orc] || r.orc).reduce((t, r) => {
			const ct = r.commission_type || r[F.orcType];
			const val = flt(r.rate_value || r[F.orcValue]);
			return t + (ct === "Value" ? val : (r.qty || 1) * val);
		}, 0);
		const mPct = hasCost && total ? ((total - cost - orc) / total) * 100 : null;
		const sM = mPct === null ? 15 : mPct >= 18 ? 30 : mPct >= 15 ? 27 : mPct >= 10 ? 20 : mPct >= 5 ? 12 : 5;
		const nM = mPct === null
			? (!items.length ? "No items" : (hasMissingBuy && hasMissingSell ? "Selling & buying rates missing" : (hasMissingBuy ? "Buying rates missing" : "Selling rates missing")))
			: `${mPct.toFixed(1)}%, ${mPct >= 15 ? "above floor" : "below floor"}`;

		// 2 Days to close (20)
		const isOppClosed = ["Closed Won", "Closed Lost", "Dead"].includes(doc.sales_stage) || ["Closed", "Converted"].includes(doc.status);
		const d = doc.expected_closing ? frappe.datetime.get_day_diff(doc.expected_closing, today) : null;
		const sD = isOppClosed ? 20 : d === null ? 8 : d < 0 ? 4 : d <= 7 ? 16 : d <= 30 ? 20 : 14;
		const nD = isOppClosed ? (doc.sales_stage || "Closed") : d === null ? "No close date" : d < 0 ? `${Math.abs(d)} days overdue` : `${d} days, on track`;

		// 3 Approvals (15)
		const st = (appr || []).map((a) => a[F.apprStatusField]);
		const sA = appr === null ? 10 : !st.length ? 12 : st.includes("Rejected") ? 3 : st.every((s) => s === "Approved") ? 15 : 9;
		const nA = appr === null ? "Not tracked" : !st.length ? "None needed yet" : st.includes("Rejected") ? "Rejected request" : st.every((s) => s === "Approved") ? "All approved" : `${st.filter((s) => s !== "Approved").length} pending`;

		// 4 Customer response (20)
		const lr = lastMail && lastMail[0] ? frappe.datetime.get_day_diff(today, lastMail[0].communication_date.slice(0, 10)) : null;
		const sR = lr === null ? 10 : lr <= 3 ? 20 : lr <= 7 ? 16 : lr <= 14 ? 12 : 6;
		const nR = lr === null ? "No reply recorded" : lr === 0 ? "Replied today" : `Last reply ${lr} days ago`;

		// 5 Competition (15)
		const comp = (doc.competitors || []).map((c) => c.competitor || c.name).filter(Boolean);
		const sC = !comp.length ? 15 : comp.length === 1 ? 12 : 8;
		const nC = !comp.length ? "No competitor" : comp.length === 1 ? `${comp[0]} in deal` : `${comp.length} competitors`;

		const H = [["Margin", nM, sM, 30, "#2f4de0"], ["Days to close", nD, sD, 20, "#10b981"], ["Approvals", nA, sA, 15, "#8b5cf6"], ["Customer response", nR, sR, 20, "#f59e0b"], ["Competition", nC, sC, 15, "#0ea5e9"]];
		const score = H.reduce((t, h) => t + h[2], 0);
		const label = score >= 75 ? ["Healthy", "#047857", "#10b981", "#d9f7ea", "#065f46"] : score >= 50 ? ["Watch", "#b45309", "#f59e0b", "#fff1d6", "#92400e"] : ["At risk", "#be123c", "#e11d48", "#ffe4e6", "#be123c"];
		const icon = (h) => (h[2] / h[3] >= 0.75 ? "✓" : h[2] / h[3] >= 0.5 ? "⏳" : "!");

		// ---- payment risk
		const inv = invoices || [];
		const outstanding = inv.reduce((t, i) => t + (i.outstanding_amount || 0), 0);
		const overdue = inv.filter((i) => i.due_date && i.due_date < today);
		const maxLate = overdue.reduce((m, i) => Math.max(m, frappe.datetime.get_day_diff(today, i.due_date)), 0);
		const risk = !overdue.length ? ["Low Risk", "#ecfdf5", "#065f46", "#10b981", "✓"]
			: maxLate <= 30 ? ["Medium Risk", "#fff7ed", "#9a3412", "#f59e0b", "!"]
				: ["High Risk", "#fff1f2", "#be123c", "#e11d48", "!"];
		const prLine1 = !inv.length ? "No outstanding invoices" : overdue.length ? `${overdue.length} overdue invoice${overdue.length > 1 ? "s" : ""} · oldest ${maxLate} days` : "Outstanding, but none overdue";
		const prLine2 = inv.length ? `Outstanding ${format_currency(outstanding, doc.currency)}` : "Good payment history";

		const hs = doc._heat_score || { score: 0, tier: "Cold", color: "#2563eb", bg: "#dbeafe", icon: "🔵", breakdown: {} };
		const hbd = hs.breakdown || {};

		$box.html(`
			<div class="olv3-card olv3-heat-card">
				<div class="olv3-head">
					<b>Opportunity Heat Score</b>
					<span style="font-size:11px;color:#4b5270">
						<b style="color:${hs.color};font-size:13px;">${hs.score}</b>/100 · <span style="background:${hs.bg};color:${hs.color};padding:2px 6px;border-radius:4px;font-weight:700;">${hs.icon} ${hs.tier}</span>
					</span>
				</div>
				<div class="olv3-hbar" style="margin-top:8px;">
					<span style="flex:25 1 0;background:#2563eb;opacity:${(0.45 + 0.55 * (hbd.engagement || 0) / 25).toFixed(2)}" title="Customer Engagement: ${hbd.engagement || 0}/25">${hbd.engagement || 0}/25</span>
					<span style="flex:20 1 0;background:#7c3aed;opacity:${(0.45 + 0.55 * (hbd.decision_maker || 0) / 20).toFixed(2)}" title="Decision Maker: ${hbd.decision_maker || 0}/20">${hbd.decision_maker || 0}/20</span>
					<span style="flex:20 1 0;background:#059669;opacity:${(0.45 + 0.55 * (hbd.buying_signals || 0) / 20).toFixed(2)}" title="Buying Signals: ${hbd.buying_signals || 0}/20">${hbd.buying_signals || 0}/20</span>
					<span style="flex:10 1 0;background:#d97706;opacity:${(0.45 + 0.55 * (hbd.value || 0) / 10).toFixed(2)}" title="Opportunity Value: ${hbd.value || 0}/10">${hbd.value || 0}/10</span>
					<span style="flex:10 1 0;background:#0891b2;opacity:${(0.45 + 0.55 * (hbd.company || 0) / 10).toFixed(2)}" title="Company Intelligence: ${hbd.company || 0}/10">${hbd.company || 0}/10</span>
					<span style="flex:15 1 0;background:#ea580c;opacity:${(0.45 + 0.55 * (hbd.freshness || 0) / 15).toFixed(2)}" title="Activity Freshness: ${hbd.freshness || 0}/15">${hbd.freshness || 0}/15</span>
				</div>
				<div class="olv3-hcap" style="grid-template-columns:repeat(3, 1fr);display:grid;gap:6px;margin-top:8px;">
					<span style="font-size:10.5px;color:#4b5270;"><b style="color:#1e2540;display:block;">Engagement (${hbd.engagement || 0}/25)</b>${esc(hbd.eng_note || '—')}</span>
					<span style="font-size:10.5px;color:#4b5270;"><b style="color:#1e2540;display:block;">Decision Maker (${hbd.decision_maker || 0}/20)</b>${esc(hbd.decision_maker_title || 'No key DM logged')}</span>
					<span style="font-size:10.5px;color:#4b5270;"><b style="color:#1e2540;display:block;">Buying Signals (${hbd.buying_signals || 0}/20)</b>${esc(hbd.bs_note || '—')}</span>
					<span style="font-size:10.5px;color:#4b5270;"><b style="color:#1e2540;display:block;">Value (${hbd.value || 0}/10)</b>${esc(hbd.val_note || '—')}</span>
					<span style="font-size:10.5px;color:#4b5270;"><b style="color:#1e2540;display:block;">Company (${hbd.company || 0}/10)</b>${esc(hbd.comp_note || '—')}</span>
					<span style="font-size:10.5px;color:#4b5270;"><b style="color:#1e2540;display:block;">Freshness (${hbd.freshness || 0}/15)</b>${esc(hbd.fresh_note || '—')}</span>
				</div>
			</div>
			<div class="olv3-card">
				<div class="olv3-head"><b>Deal Health</b><span style="font-size:11px;color:#4b5270"><b style="color:${label[1]}">${score}</b>/100 · ${label[0]}</span></div>
				<div class="olv3-hbar">${H.map((h) => `<span style="flex:${h[3]} 1 0;background:${h[4]};opacity:${(0.45 + 0.55 * h[2] / h[3]).toFixed(2)}">${h[2]}/${h[3]}</span>`).join("")}</div>
				<div class="olv3-hcap">${H.map((h) => `<span style="flex:${h[3]} 1 0"><b>${icon(h)} ${h[0]}</b>${esc(h[1])}</span>`).join("")}</div>
			</div>
			<div class="olv3-card">
				<div class="olv3-head" style="margin-bottom:0"><b>Payment Risk</b><span class="olv3-link" data-act="invoices">›</span></div>
				<span class="olv3-risk" style="background:${risk[1]};color:${risk[2]}"><i style="background:${risk[3]}">${risk[4]}</i>${risk[0]}</span>
				<div class="olv3-pr" style="margin-top:8px">${esc(prLine1)}</div>
				<div class="olv3-pr">${esc(prLine2)}</div>
			</div>`);
		$box.find('[data-act="invoices"]').on("click", () => frappe.set_route("List", "Sales Invoice", { customer: doc.party_name, outstanding_amount: [">", 0], docstatus: 1 }));

		// keep the KPI tile in sync with Heat Score
		const $k = this.$content.find("#olv3-kpis");
		if (hs && hs.score !== undefined) {
			$k.find(".olv3-hscore").text(`${hs.score}/100`).css("color", hs.color);
			$k.find(".olv3-shield").css("background", hs.color).html(hs.icon);
			$k.find(".olv3-tag").text(hs.tier).css({ background: hs.bg, color: hs.color });
		}
	}



	actTypes() {
		// [bg, colour, svg path]
		return {
			Note: ["#eef2ff", "#4338ca", "M14 3v4a1 1 0 0 0 1 1h4M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2zM9 13h6M9 17h4"],
			Call: ["#d9f7ea", "#047857", "M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"],
			Appointment: ["#fff0e2", "#c2410c", "M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM16 3v4M8 3v4M4 11h16"],
			Task: ["#ffe4e6", "#be123c", "M9 11l3 3l8 -8M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9"],
			Comment: ["#f1f3f9", "#4b5270", "M8 9h8M8 13h6M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z"],
		};
	}

	async loadActivity() {
		const doc = this.doc, safe = (p) => p.catch(() => null);
		const plain = (h) => $("<div>").html(h || "").text().trim();
		const today = frappe.datetime.get_today();

		// Fetch activities using backend get_opportunity_activities (matches opp_list.js)
		let actData = await new Promise((resolve) => {
			frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_opportunity_activities",
				args: { parent: doc.name },
				callback: (r) => resolve(r && r.message ? r.message : null),
				error: () => resolve(null)
			});
		});

		let notesList = [], callsList = [], apptsList = [], tasksList = [], commentsList = [];

		if (actData) {
			notesList = actData.notes || [];
			callsList = actData.calls || [];
			apptsList = actData.appointments || [];
			tasksList = actData.tasks || [];
			commentsList = actData.comments || [];
		} else {
			// Fallback: note is a child table (istable: 1), so read from doc.notes; query parents via get_list
			const [calls, appts, tasks, comments] = await Promise.all([
				safe(frappe.db.get_list("Call List", {
					filters: [["reference", "=", "Opportunity"], ["reference_to", "=", doc.name]],
					or_filters: [["custom_opportunity", "=", doc.name]],
					fields: ["*"], order_by: "creation desc", limit: 200
				})),
				safe(frappe.db.get_list("Appointment", {
					filters: [["reference", "=", "Opportunity"], ["reference_to", "=", doc.name]],
					or_filters: [["custom_opportunity_id", "=", doc.name]],
					fields: ["*"], order_by: "creation desc", limit: 200
				})),
				safe(frappe.db.get_list("Task", {
					filters: [["reference", "=", "Opportunity"], ["reference_to", "=", doc.name]],
					fields: ["*"], order_by: "creation desc", limit: 200
				})),
				safe(frappe.db.get_list("Comment", {
					filters: { reference_doctype: "Opportunity", reference_name: doc.name, comment_type: "Comment" },
					fields: ["name", "content", "owner", "creation"], order_by: "creation desc", limit: 200
				})),
			]);
			callsList = calls || [];
			apptsList = appts || [];
			tasksList = tasks || [];
			commentsList = comments || [];
			notesList = doc.notes || [];
		}

		if (!notesList.length && doc.notes && doc.notes.length) {
			notesList = doc.notes;
		}

		const A = [];
		notesList.forEach((n) => A.push({
			type: "Note", id: n.name, title: "Note", body: plain(n.note),
			when: n.added_on || n.creation, by: n.added_by || n.owner, status: "Completed"
		}));
		callsList.forEach((c) => {
			const st = c.status || c.call_status || "";
			A.push({
				type: "Call", id: c.name, title: c.subject || c.call_subject || "Call", body: plain(c.description || c.notes || ""),
				when: c.start_date ? (c.start_date + (c.start_timing ? " " + c.start_timing : "")) : (c.custom_date || c.date || c.creation),
				by: c.owner, status: st === "Scheduled" ? "Scheduled" : "Completed",
				chips: [c.contact_name || c.name1 || c.contact || c.contact_person, c.direction || c.call_direction, st].filter(Boolean)
			});
		});
		apptsList.forEach((a) => A.push({
			type: "Appointment", id: a.name, title: a.subject || a.custom_subject || "Appointment", body: plain(a.customer_details || a.details || a.description || ""),
			when: a.scheduled_time || a.starts_on || a.creation, by: a.owner, status: a.status === "Closed" ? "Completed" : "Scheduled",
			chips: [a.customer_name || a.party, a.customer_phone_number, a.customer_email].filter(Boolean)
		}));
		tasksList.forEach((t) => {
			const endDay = t.exp_end_date ? String(t.exp_end_date).slice(0, 10) : "";
			const prodChips = Array.isArray(t.products)
				? t.products.map((p) => (typeof p === "object" ? (p.item_code || p.name) : p)).filter(Boolean)
				: [];
			A.push({
				type: "Task", id: t.name, title: t.subject || "Task", body: plain(t.description || ""),
				when: t.exp_end_date || t.date || t.creation, by: t.owner,
				status: (t.status === "Completed" || t.status === "Closed") ? "Completed" : (endDay && endDay >= today ? "Scheduled" : (endDay ? "Scheduled" : "Completed")),
				chips: [t.priority ? t.priority + " priority" : "", t.status, ...prodChips.map((p) => "📦 " + p)].filter(Boolean)
			});
		});
		commentsList.forEach((c) => A.push({
			type: "Comment", id: c.name, title: this.userFullName(c.owner) + " commented", body: plain(c.content),
			when: c.creation, by: c.owner, status: "Completed"
		}));
		this.acts = A;
		this.actTab = this.actTab || "Activity";
		this.actFF = this.actFF || "Scheduled";
		this.renderActivity();
		this.renderCoach();
		this.loadOpportunityTasks(true).then(() => this.renderPlan(this.doc));
	}

	renderActivity() {
		const esc = frappe.utils.escape_html, AT = this.actTypes();
		const today = frappe.datetime.get_today();
		const A = this.acts || [];
		const TABS = [["Activity", null], ["Notes", "Note"], ["Calls", "Call"], ["Appointments", "Appointment"], ["Tasks", "Task"], ["Comments", "Comment"]];
		const tabType = (TABS.find((t) => t[0] === this.actTab) || [])[1];
		const showFF = ["Call", "Appointment", "Task"].includes(tabType);
		const vis = A.filter((a) => !tabType ? a.status === "Scheduled" : a.type === tabType && (!showFF || this.actFF === "All" || a.status === this.actFF));
		const ini = (u) => this.userFullName(u || "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
		const fd = (s) => frappe.datetime.str_to_user((s || "").slice(0, 10));
		const tm = (s) => (s || "").length > 10 ? s.slice(11, 16) : "";
		const dayLabel = (s) => {
			const d = (s || "").slice(0, 10);
			if (d === today) return "Today";
			if (d === frappe.datetime.add_days(today, -1)) return "Yesterday";
			return moment(d).format("ddd, DD MMM");
		};
		const PEN = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path><path d="M13.5 6.5l4 4"></path></svg>`;

		const tabs = TABS.map(([k, t]) => {
			const on = this.actTab === k, c = t ? AT[t][1] : "#7c3aed", bg = t ? AT[t][0] : "#f5f3ff";
			const n = A.filter((a) => (t ? a.type === t : a.status === "Scheduled")).length;
			return `<button class="olv3-tab ${on ? "on" : ""}" data-tab="${k}" style="${on ? `border:1.5px solid ${c};background:${bg};color:${c}` : ""}">
				<i style="background:${c}"></i>${k}<em style="${on ? `color:${c}` : ""}">${n}</em></button>`;
		}).join("");

		const item = (a, last) => {
			const t = AT[a.type], sched = a.status === "Scheduled";
			const overdue = sched && (a.when || "").slice(0, 10) < today;
			const card = overdue ? "border:1px solid #fecdd3;background:#fff7f8" : sched ? `border:1px solid ${t[1]}33;background:${t[0]}66` : "border:1px solid #eef1fb;background:#fff";
			const sts = overdue ? "background:#ffe4e6;color:#be123c" : sched ? "background:#fff1d6;color:#92400e" : "background:#e3f7ee;color:#065f46";
			const when = sched ? (a.type === "Task" ? (overdue ? "Overdue" : "Due " + fd(a.when)) : fd(a.when) + (tm(a.when) ? " · " + tm(a.when) : "")) : (tm(a.when) || fd(a.when)) + " · " + this.userFullName(a.by);
			const pal = this.brandColor(a.by || "");
			return `<div class="olv3-fi">
				<span class="rail"><span class="ico" style="background:${t[0]};color:${t[1]}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg></span>${last ? "" : `<span class="ln"></span>`}</span>
				<div class="crd" style="${card}">
					${a.type === "Task" ? `<button class="tk ${sched ? "" : "done"}" data-task="${esc(a.id)}" title="Mark done">${sched ? "" : "✓"}</button>` : ""}
					<div style="flex-grow:1;min-width:0">
						<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
							<b class="ttl ${a.type === "Task" && !sched ? "strike" : ""}">${esc(a.title)}</b>
							<span class="tg" style="background:${t[0]};color:${t[1]}">${a.type}</span>
							<span class="sts" style="${sts}">${overdue ? "Overdue" : a.status}</span>
							${a.type !== "Comment" ? `<button class="olv3-act-edit" data-act-type="${a.type}" data-act-id="${esc(a.id)}" title="Edit ${a.type}">${PEN}</button>` : ""}
						</div>
						${a.body ? `<div class="body">${esc(a.body)}</div>` : ""}
						${(a.chips || []).length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${a.chips.map((c) => `<span class="fch">${esc(c)}</span>`).join("")}</div>` : ""}
					</div>
					<span style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0">
						<span class="when">${esc(when)}</span>
						<span class="olv3-av2" style="background:${pal[0]};color:${pal[1]}" title="${esc(this.userFullName(a.by))}">${esc(ini(a.by))}</span>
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
		const feed = groups.map(([L, arr, c]) => `
			<div class="olv3-grp"><b style="color:${c}">${esc(L)}</b><hr><span>${arr.length} item${arr.length > 1 ? "s" : ""}</span></div>
			${arr.map((a, k) => item(a, k === arr.length - 1)).join("")}`).join("")
			|| `<div class="olv3-empty">${!tabType ? "No pending activities. You are all caught up." : "Nothing here for this filter."}</div>`;

		const nUp = A.filter((a) => a.status === "Scheduled").length, nDone = A.length - nUp;
		const $box = this.$content.find("#olv3-activity").html(`
			<div class="olv3-head"><b>Activity</b><span class="sub" style="font-size:11px">${nUp} upcoming · ${nDone} done</span></div>
			<div class="olv3-tabs">${tabs}</div>
			${showFF || tabType ? `<div class="olv3-sub">
				${showFF ? `<span style="font-size:12px;color:#8a90ad">Show</span>
				<span class="olv3-ff">${["Scheduled", "Completed", "All"].map((k) => `<button data-ff="${k}" class="${this.actFF === k ? "on" : ""}">${k}</button>`).join("")}</span>` : ""}
				${tabType ? `<button class="olv3-addact" data-addact="${tabType}" style="background:${AT[tabType][1]}">
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>
					${{ Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" }[tabType]}</button>` : ""}
			</div>` : ""}
			<div class="olv3-feed">${feed}</div>`);

		$box.find("[data-tab]").on("click", (e) => { this.actTab = $(e.currentTarget).data("tab"); this.actFF = "Scheduled"; this.renderActivity(); });
		$box.find("[data-ff]").on("click", (e) => { this.actFF = $(e.currentTarget).data("ff"); this.renderActivity(); });
		$box.find("[data-addact]").on("click", (e) => this.openActForm($(e.currentTarget).data("addact")));
		$box.find(".olv3-act-edit").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const type = $(e.currentTarget).data("actType");
			const id = $(e.currentTarget).data("actId");
			this.openActForm(type, id);
		});
		$box.find("[data-task]").on("click", async (e) => {
			const id = $(e.currentTarget).data("task");
			const a = this.acts.find((x) => x.type === "Task" && x.id === id);
			const newStatus = a.status === "Scheduled" ? "Completed" : "Open";
			await frappe.db.set_value("Task", id, "status", newStatus);
			a.status = newStatus === "Completed" ? "Completed" : "Scheduled";
			this.renderActivity();
		});
	}



	async loadUsers() {
		if (this.users) return this.users;
		this.users = await frappe.db.get_list("User", { filters: { enabled: 1, user_type: "System User" }, fields: ["name", "full_name"], order_by: "full_name asc", limit: 500 });
		return this.users;
	}

	// keep only fields that exist on the doctype (child rows / links stay)
	async pickFields(doctype, obj) {
		await frappe.model.with_doctype(doctype);
		const out = { doctype };
		Object.keys(obj).forEach((k) => { if (obj[k] !== undefined && obj[k] !== "" && frappe.meta.has_field(doctype, k)) out[k] = obj[k]; });
		return out;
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
					<span><b>${esc(u.full_name || u.name)}</b><span class="s">${esc(u.name)}</span></span><span class="ck">${on ? "✓" : ""}</span></button>`;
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

	/* Link-style Contact Person field: shows the full name, keeps the Contact ID for saving.
	   Returns { set(id), resolve() }, where resolve() gives { ok, value: Contact ID }. */
	setupCallContactField($ov, doc) {
		const esc = frappe.utils.escape_html;
		const $in = $ov.find('[data-k="contact"]'), $dd = $ov.find(".contact-dropdown");
		const norm = (v) => String(v || "").trim().toLowerCase().replace(/\s+/g, " ");
		const ini = (n) => (n || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
		let shown = [], active = -1, failed = false;
		let selectedId = "";	// Contact ID behind the displayed name; "" once the user types

		const loading = new Promise((resolve) => {
			frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_customer_available_contacts",
				args: { customer_name: doc.party_name || doc.customer_name, party_type: doc.opportunity_from || "Customer" },
				callback: (r) => resolve((r && r.message) || []),
				error: () => { failed = true; resolve([]); }
			});
		});

		const hide = () => { $dd.addClass("hidden"); $in.attr("aria-expanded", "false"); active = -1; };
		const mark = () => {
			const $items = $dd.find(".mention-item").removeClass("active");
			if (active >= 0 && $items[active]) {
				$items.eq(active).addClass("active");
				$items[active].scrollIntoView({ block: "nearest" });
			}
		};
		const pick = (c) => { selectedId = c.name; $in.val(c.full_name || c.name); hide(); };
		const set = async (id) => {
			selectedId = id || "";
			const isPrimary = id && id === doc.contact_person;
			$in.val((isPrimary && doc.contact_display) || id || "");
			if (!id) return;
			const hit = (await loading).find((c) => c.name === id);
			let label = hit && hit.full_name;
			if (!label) {
				// Contact no longer linked to this customer: read its name directly
				try {
					const r = await frappe.db.get_value("Contact", id, ["first_name", "last_name"]);
					const m = (r && r.message) || {};
					label = [m.first_name, m.last_name].filter(Boolean).join(" ");
				} catch (e) {}
			}
			// Skip if the user changed the field meanwhile
			if (label && selectedId === id) $in.val(label);
		};

		const show = async (query) => {
			const all = await loading;
			// The user may have left the field while contacts were loading
			if (document.activeElement !== $in[0]) return;
			const q = norm(query);
			shown = all.filter((c) => !q || norm([c.full_name, c.name, c.email, c.phone, c.designation].join(" ")).includes(q));
			const empty = failed ? __("Could not load contacts") : (all.length ? __("No matching contact") : __("No contacts found for this customer"));
			$dd.html(shown.length ? shown.map((c, i) => `
				<div class="mention-item" role="option" data-ci="${i}">
					<div class="mention-avatar">${esc(ini(c.full_name || c.name))}</div>
					<div style="flex-grow:1;min-width:0">
						<div class="mention-name">${esc(c.full_name || c.name)}</div>
						<div class="mention-role">${esc([c.designation, c.phone, c.email].filter(Boolean).join(" · ") || c.name)}</div>
					</div>
				</div>`).join("") : `<div class="mention-role" style="padding:8px 10px">${esc(empty)}</div>`);
			active = q && shown.length ? 0 : -1;
			$dd.removeClass("hidden");
			$in.attr("aria-expanded", "true");
			mark();
			$dd[0].scrollIntoView({ block: "nearest" });
		};

		// On focus list everyone, even when a contact is already selected; typing filters
		$in.on("focus click", () => { if ($dd.hasClass("hidden")) show(""); });
		$in.on("input", () => { selectedId = ""; show($in.val()); });
		$in.on("blur", hide);
		$in.on("keydown", (e) => {
			if ($dd.hasClass("hidden")) {
				if (e.key === "ArrowDown") { e.preventDefault(); show(""); }
				return;
			}
			if ((e.key === "ArrowDown" || e.key === "ArrowUp") && shown.length) {
				e.preventDefault();
				const step = e.key === "ArrowDown" ? 1 : -1;
				active = active < 0 ? (step > 0 ? 0 : shown.length - 1) : (active + step + shown.length) % shown.length;
				mark();
			} else if (e.key === "Enter" && shown[active]) {
				e.preventDefault();
				pick(shown[active]);
			} else if (e.key === "Escape") {
				// Close only the list, not the whole form
				e.stopPropagation();
				hide();
			}
		});
		// mousedown + preventDefault keeps focus in the input, so blur does not close the list first
		$dd.on("mousedown", (e) => {
			e.preventDefault();
			const c = shown[$(e.target).closest(".mention-item").data("ci")];
			if (c) pick(c);
		});
		$ov.find('[data-act="contact-clear"]').on("mousedown", (e) => e.preventDefault()).on("click", () => {
			selectedId = "";
			$in.val("").trigger("focus");
			show("");
		});

		const resolve = async () => {
			if (selectedId) return { ok: true, value: selectedId };
			const v = ($in.val() || "").trim();
			if (!v) return { ok: true, value: "" };
			const all = await loading;
			if (failed) return { ok: true, value: v };
			const hit = all.find((c) => norm(c.name) === norm(v));
			if (hit) return { ok: true, value: hit.name };
			const byName = all.filter((c) => norm(c.full_name) === norm(v));
			return byName.length === 1 ? { ok: true, value: byName[0].name } : { ok: false, value: v };
		};

		return { set, resolve };
	}

	async openActForm(type, docId = null, opts = {}) {
		const isEdit = Boolean(docId);
		const esc = frappe.utils.escape_html, AT = this.actTypes(), t = AT[type], doc = this.doc;
		const today = frappe.datetime.get_today();
		const TITLE = isEdit ? `Edit ${type}` : { Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" }[type];
		const BTN_LABEL = isEdit ? "Save changes" : (type === "Call" ? "Log call" : { Note: "Save note", Appointment: "Schedule", Task: "Add task", Comment: "Post comment" }[type]);
		const contact = doc.contact_display || doc.contact_person || "";
		const segs = (name, opts, on) => `<div class="seg" data-seg="${name}">${opts.map(([v, dot]) => `<button data-v="${v}" class="${v === on ? "on" : ""}">${dot ? `<i style="background:${dot}"></i>` : ""}${v}</button>`).join("")}</div>`;
		const quick = (arr) => `<div class="qk">${arr.map(([l, d, tm]) => `<button data-qd="${frappe.datetime.add_days(today, d)}" data-qt="${tm}">${l}</button>`).join("")}</div>`;
		const nextMon = ((8 - moment(today).isoWeekday()) % 7) || 7;

		let currentSP = doc._current_sales_person || "";
		if (!currentSP && type === "Call") {
			try {
				const spRes = await frappe.call({
					method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_user_sales_person"
				});
				if (spRes && spRes.message) {
					currentSP = spRes.message;
					doc._current_sales_person = currentSP;
				}
			} catch (e) {}
		}

		const BODY = {
			Note: `<div><div class="sec">NOTE <span style="color:#be123c">*</span></div><textarea data-k="text" style="height:140px" placeholder="Write a note about this opportunity..."></textarea></div>`,
			Call: `
				<div><div class="sec">CALL STATUS</div>${segs("callSt", [["Scheduled", "#2f4de0"], ["Held", "#047857"], ["Cancelled", "#be123c"]], "Held")}</div>
				<div><div class="sec">DIRECTION</div>${segs("dir", [["Outbound"], ["Inbound"]], "Outbound")}</div>
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Follow-up call regarding renewal / demo"></div>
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
					<div><div class="sec">SALES TEAM</div><input value="${esc(currentSP || doc.custom_sales_person || frappe.session.user_fullname || frappe.session.user)}" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">CONTACT PERSON</div>
					<div class="rel-wrap">
						<input data-k="contact" placeholder="Select a contact of this customer" autocomplete="off" role="combobox" aria-expanded="false" style="padding-right:34px">
						<button type="button" data-act="contact-clear" title="Clear contact" aria-label="Clear contact" style="position:absolute;right:8px;top:50%;transform:translateY(-50%);border:none;background:none;color:#94a3b8;font-size:18px;line-height:1;cursor:pointer;padding:2px 6px">×</button>
						<div class="mention-dropdown contact-dropdown hidden" role="listbox" style="top:calc(100% + 4px);left:0;right:0;width:auto"></div>
					</div></div>
				<div style="margin-top:8px"><div class="sec">DESCRIPTION / SUMMARY</div><textarea data-k="body" placeholder="Call notes, discussion summary, next steps…"></textarea></div>`,
			Appointment: `
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Product demo, Renewal discussion"></div>
				<div class="g2">
					<div><div class="sec">DATE <span style="color:#be123c">*</span></div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
					<div><div class="sec">TIME <span style="color:#be123c">*</span></div><input type="time" data-k="time" value="11:00"></div>
				</div>
				<div class="when"></div>
				<div class="g2">
					<div><div class="sec">CUSTOMER</div><div class="cust" data-act="view-cust-app" style="cursor:pointer" title="Open in customer list"><span class="av">${esc((doc.customer_name || doc.party_name || "?").slice(0, 2).toUpperCase())}</span>
						<span><b style="color:#2f4de0">${esc(doc.customer_name || doc.party_name || "")}</b><div class="s">${esc(contact)}</div></span></div></div>
					<div><div class="sec">CUSTOMER PHONE</div><input data-k="phone" value="${esc(doc.contact_mobile || "")}" placeholder="Phone number"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">CUSTOMER EMAIL <span style="color:#be123c">*</span></div><input type="email" data-k="email" value="${esc(doc.contact_email || "")}" placeholder="customer@email.com"></div>
				<div style="margin-top:8px"><div class="sec">PARTICIPANTS</div><div data-ms="pp"></div></div>
				<div style="margin-top:8px"><div class="sec">DETAILS / AGENDA</div><textarea data-k="body" placeholder="Appointment agenda, location, meeting link…"></textarea></div>`,
			Task: `
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Send proposal to client"></div>
				<div><div class="sec">PRIORITY</div>${segs("prio", [["Low", "#64748b"], ["Medium", "#b45309"], ["High", "#be123c"]], "Medium")}</div>
				<div class="g2">
					<div><div class="sec">EXPECTED END DATE</div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
					<div><div class="sec">TIME</div><input type="time" data-k="time" value="18:00"></div>
				</div>
				<div class="when"></div>
				<div><div class="sec">ASSIGN TO <span style="color:#be123c">*</span></div><div data-ms="as"></div></div>
				<div class="olv3-task-products-sec" style="margin-top:8px">
					<div class="sec" style="display:flex;align-items:center;justify-content:space-between">
						<span>PRODUCTS / SOLUTIONS</span>
						<button type="button" class="olv3-task-add-prod-btn" data-act="task-add-prod" style="font-size:11px;color:#2f4de0;background:none;border:none;cursor:pointer;font-weight:600">+ Add product</button>
					</div>
					<div class="olv3-task-products-list" style="display:flex;flex-wrap:wrap;gap:6px;min-height:28px;align-items:center;padding:4px 0">
						<span class="sub olv3-task-no-prods" style="color:#94a3b8;font-size:12px">No products linked</span>
					</div>
				</div>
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
					<div class="bd">${BODY[type]}</div>
					<div class="ft"><button class="c" data-act="close">Cancel</button><button class="s" data-act="save" style="background:${t[1]}">${BTN_LABEL}</button></div>
				</div>
			</div>`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.olv3af"); };
		$(document).on("keydown.olv3af", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", '[data-act="close"]', close);
		$ov.on("click", '[data-act="view-cust-app"]', () => {
			const cTarget = (doc.opportunity_from === "Customer" && doc.party_name) ? doc.party_name : (doc.party_name || doc.customer_name);
			if (cTarget) {
				close();
				frappe.set_route("customer-list", cTarget);
			}
		});

		const val = (k) => ($ov.find(`[data-k="${k}"]`).val() || "").trim();
		const seg = (n) => $ov.find(`[data-seg="${n}"] button.on`).data("v");
		$ov.on("click", ".seg button", (e) => { $(e.currentTarget).addClass("on").siblings().removeClass("on"); syncBtn(); });
		const syncWhen = () => {
			const d = val("date"), tm = val("time");
			$ov.find(".when").text(d ? (type === "Task" ? "Due " : "") + moment(`${d} ${tm || "00:00"}`).format("ddd, DD MMM · h:mm A") : "");
			$ov.find(".qk button").each((_, b) => $(b).toggleClass("on", $(b).data("qd") === d && $(b).data("qt") === tm));
		};
		$ov.on("click", ".qk button", (e) => { $ov.find('[data-k="date"]').val($(e.currentTarget).data("qd")); $ov.find('[data-k="time"]').val($(e.currentTarget).data("qt")); syncWhen(); });
		$ov.on("input change", '[data-k="date"],[data-k="time"]', syncWhen);
		syncWhen();
		const syncBtn = () => {
			if (type === "Call" && !isEdit) $ov.find('[data-act="save"]').text(seg("callSt") === "Scheduled" ? "Schedule call" : "Log call");
		};

		let pp = [], as = [frappe.session.user];
		if (type === "Appointment" || type === "Task") {
			const users = await this.loadUsers();
			if (type === "Appointment") pp = this.userPicker($ov.find('[data-ms="pp"]'), users, [frappe.session.user], "Search & select participants");
			if (type === "Task") as = this.userPicker($ov.find('[data-ms="as"]'), users, as, "Search & select users");
		}

		if (!isEdit && opts) {
			if (opts.subject) $ov.find('[data-k="text"]').val(opts.subject);
			if (opts.body) $ov.find('[data-k="body"]').val(opts.body);
		}

		let selectedProducts = [];
		let renderTaskProducts = null;
		if (type === "Task") {
			if (opts && opts.item_code) {
				const it = this.getItemInfo(opts.item_code);
				selectedProducts.push({
					item_code: opts.item_code,
					item_name: opts.item_name || it.item_name || opts.item_code,
					brand: it.brand || ""
				});
			} else if (opts && Array.isArray(opts.products)) {
				opts.products.forEach((p) => {
					const code = typeof p === "string" ? p : p.item_code;
					const it = this.getItemInfo(code);
					selectedProducts.push({
						item_code: code,
						item_name: (typeof p === "object" && p.item_name) || it.item_name || code,
						brand: it.brand || ""
					});
				});
			}

			const $prodList = $ov.find(".olv3-task-products-list");
			renderTaskProducts = () => {
				if (!selectedProducts.length) {
					$prodList.html(`<span class="sub olv3-task-no-prods" style="color:#94a3b8;font-size:12px">No products linked</span>`);
					return;
				}
				$prodList.html(selectedProducts.map((p, idx) => {
					const it = this.getItemInfo(p.item_code);
					const c = this.brandColor(it.brand);
					const nm = p.item_name || it.item_name || p.item_code;
					return `<span class="olv3-task-prod-pill" style="display:inline-flex;align-items:center;gap:6px;background:#fff;border:1px solid #cbd5e1;padding:3px 8px;border-radius:6px;font-size:12px;color:#1e293b">
						<span style="display:inline-block;width:16px;height:16px;line-height:16px;text-align:center;border-radius:4px;background:${c[0]};color:${c[1]};font-size:10px;font-weight:700">${esc((it.brand || nm || "?")[0].toUpperCase())}</span>
						<b style="font-weight:600">${esc(nm)}</b>
						<button type="button" class="olv3-task-prod-del" data-p-idx="${idx}" style="background:none;border:none;color:#94a3b8;cursor:pointer;padding:0 2px;font-size:14px;line-height:1;margin-left:2px" title="Remove product">×</button>
					</span>`;
				}).join(""));
			};
			renderTaskProducts();

			$ov.on("click", ".olv3-task-prod-del", (e) => {
				e.stopPropagation();
				const idx = +$(e.currentTarget).data("p-idx");
				if (!isNaN(idx) && idx >= 0 && idx < selectedProducts.length) {
					selectedProducts.splice(idx, 1);
					renderTaskProducts();
				}
			});

			$ov.on("click", '[data-act="task-add-prod"]', (e) => {
				e.stopPropagation();
				this.openPicker("New", null, {
					onAdd: (itemRow) => {
						this._item_info_cache = this._item_info_cache || {};
						this._item_info_cache[itemRow.item_code] = itemRow;
						if (!selectedProducts.some((x) => x.item_code === itemRow.item_code)) {
							selectedProducts.push({
								item_code: itemRow.item_code,
								item_name: itemRow.item_name || itemRow.item_code,
								brand: itemRow.brand || ""
							});
							renderTaskProducts();
						}
					}
				});
			});
		}

		$ov.find('[data-k="text"]').trigger("focus");

		// Contact Person link field: lists every contact of the opportunity's customer
		let callContact = null;
		if (type === "Call") {
			callContact = this.setupCallContactField($ov, doc);
			if (!isEdit) callContact.set(doc.contact_person);
		}

		// @-mention autocomplete for Comment
		const mentionMap = {};
		if (type === "Comment") {
			const $dd = $ov.find("#olv3MentionDropdown");
			const $ta = $ov.find("#olv3CommentText");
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

			$ta.on("keydown.olv3m", (e) => {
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

			$ta.on("input.olv3m keyup.olv3m", async (e) => {
				if (["ArrowDown", "ArrowUp", "Enter"].includes(e.key) && $dd.is(":visible")) return;
				const ta = e.currentTarget;
				const caret = ta.selectionStart;
				const before = (ta.value || "").slice(0, caret);
				const m = before.match(/@([^\s@]*)$/);
				if (!m) { $dd.addClass("hidden").hide(); return; }
				const q = (m[1] || "").toLowerCase();
				const users = await this.loadUsers();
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

				// Position dynamically near caret
				const coords = this._getCaretCoordinates(ta, caret);
				const taOffsetTop = ta.offsetTop || 28;
				const taOffsetLeft = ta.offsetLeft || 0;
				let ddTop = taOffsetTop + (coords.top || 8) + (coords.height || 18) + 4;
				let ddLeft = taOffsetLeft + (coords.left || 8);
				const maxLeft = Math.max(10, (ta.offsetWidth || 500) - 310);
				ddLeft = Math.min(Math.max(10, ddLeft), maxLeft);
				if ((coords.top || 0) > 75) {
					ddTop = Math.max(10, taOffsetTop + (coords.top || 8) - 195);
				}
				$dd.css({ top: ddTop + "px", left: ddLeft + "px" }).removeClass("hidden").show();
			});

			$ov.on("click", ".mention-item", (e) => {
				e.preventDefault();
				e.stopPropagation();
				const $item = $(e.currentTarget);
				selectMention($item.data("name"), $item.data("email"));
			});

			$ov.on("click", (e) => {
				if (!$(e.target).closest("#olv3CommentText, #olv3MentionDropdown").length) {
					$dd.addClass("hidden").hide();
				}
			});
		}

		// Pre-populate fields in Edit Mode
		if (isEdit) {
			if (type === "Note") {
				const existing = (doc.notes || []).find((n) => String(n.name) === String(docId)) || (this.acts || []).find((a) => a.type === "Note" && String(a.id) === String(docId));
				if (existing) {
					$ov.find('[data-k="text"]').val(existing.note || existing.body || existing.title || "");
				}
			} else if (type === "Call") {
				frappe.call({
					method: "frappe.client.get",
					args: { doctype: "Call List", name: docId },
					callback: (r) => {
						const c = r.message;
						if (!c) return;
						$ov.find('[data-k="text"]').val(c.subject || "");
						if (c.start_date) $ov.find('[data-k="date"]').val(c.start_date);
						if (c.start_timing) $ov.find('[data-k="time"]').val(c.start_timing);
						if (c.end_date) $ov.find('[data-k="end_date"]').val(c.end_date);
						if (c.end_timing) $ov.find('[data-k="end_time"]').val(c.end_timing);
						callContact.set(c.contact);
						if (c.description) $ov.find('[data-k="body"]').val(c.description);
						if (c.status) {
							$ov.find('[data-seg="callSt"] button').removeClass("on").filter(`[data-v="${c.status}"]`).addClass("on");
						}
						if (c.direction) {
							$ov.find('[data-seg="dir"] button').removeClass("on").filter(`[data-v="${c.direction}"]`).addClass("on");
						}
						if (c.duration) {
							$ov.find('[data-seg="mins"] button').removeClass("on").filter(`[data-v="${c.duration}"]`).addClass("on");
						}
						syncWhen();
						syncBtn();
					}
				});
			} else if (type === "Appointment") {
				frappe.call({
					method: "frappe.client.get",
					args: { doctype: "Appointment", name: docId },
					callback: (r) => {
						const a = r.message;
						if (!a) return;
						$ov.find('[data-k="text"]').val(a.subject || a.custom_subject || "");
						if (a.scheduled_time) {
							$ov.find('[data-k="date"]').val(a.scheduled_time.slice(0, 10));
							$ov.find('[data-k="time"]').val(a.scheduled_time.slice(11, 16));
						}
						if (a.customer_phone_number) $ov.find('[data-k="phone"]').val(a.customer_phone_number);
						if (a.customer_email) $ov.find('[data-k="email"]').val(a.customer_email);
						if (a.customer_details || a.details || a.description) $ov.find('[data-k="body"]').val(a.customer_details || a.details || a.description);
						if (Array.isArray(a.custom_participants) && a.custom_participants.length) {
							pp = a.custom_participants.map((r) => r.user).filter(Boolean);
							this.loadUsers().then((users) => {
								pp = this.userPicker($ov.find('[data-ms="pp"]'), users, pp, "Search & select participants");
							});
						}
						syncWhen();
					}
				});
			} else if (type === "Task") {
				frappe.call({
					method: "frappe.client.get",
					args: { doctype: "Task", name: docId },
					callback: (r) => {
						const tk = r.message;
						if (!tk) return;
						$ov.find('[data-k="text"]').val(tk.subject || "");
						if (tk.exp_end_date) {
							$ov.find('[data-k="date"]').val(tk.exp_end_date.slice(0, 10));
							$ov.find('[data-k="time"]').val(tk.exp_end_date.slice(11, 16) || "18:00");
						}
						if (tk.priority) {
							$ov.find('[data-seg="prio"] button').removeClass("on").filter(`[data-v="${tk.priority}"]`).addClass("on");
						}
						if (tk.description) $ov.find('[data-k="body"]').val(tk.description);
						if (Array.isArray(tk.products) && tk.products.length) {
							selectedProducts = tk.products.map((p) => {
								const code = p.item_code || p.name;
								const it = this.getItemInfo(code);
								return {
									item_code: code,
									item_name: it.item_name || code,
									brand: it.brand || ""
								};
							});
							if (typeof renderTaskProducts === "function") renderTaskProducts();
						}
						if (Array.isArray(tk.custom_users) && tk.custom_users.length) {
							as = tk.custom_users.map((r) => r.user).filter(Boolean);
							this.loadUsers().then((users) => {
								as = this.userPicker($ov.find('[data-ms="as"]'), users, as, "Search & select users");
							});
						}
						syncWhen();
					}
				});
			}
		}

		$ov.on("click", '[data-act="save"]', async () => {
			const text = val("text");
			if (!text) { frappe.show_alert({ message: __("Please enter a subject"), indicator: "orange" }); return; }
			const dt = `${val("date") || today} ${val("time") || "00:00"}:00`;
			const $btn = $ov.find('[data-act="save"]').prop("disabled", true);
			try {
				if (type === "Note") {
					if (isEdit) {
						await new Promise((resolve, reject) => {
							frappe.call({
								method: "renewal_module.custom_module.page.opp_list.opp_list.update_crm_note",
								args: { name: docId, note: text },
								callback: (r) => {
									if (r && r.message) {
										const nRow = (doc.notes || []).find((n) => String(n.name) === String(docId));
										if (nRow) nRow.note = text;
										resolve(r.message);
									} else fallbackNoteUpdate();
								},
								error: () => fallbackNoteUpdate()
							});
							function fallbackNoteUpdate() {
								frappe.call({
									method: "frappe.client.set_value",
									args: { doctype: "CRM Note", name: docId, fieldname: "note", value: text },
									callback: (r) => {
										if (r && r.message) {
											const nRow = (doc.notes || []).find((n) => String(n.name) === String(docId));
											if (nRow) nRow.note = text;
											resolve(r.message);
										} else reject(new Error("Failed to update note"));
									},
									error: reject
								});
							}
						});
					} else {
						await new Promise((resolve, reject) => {
							frappe.call({
								method: "renewal_module.custom_module.page.opp_list.opp_list.add_crm_note",
								args: { parent: doc.name, note: text },
								callback: (r) => {
									if (r && r.message) {
										doc.notes = doc.notes || [];
										doc.notes.unshift(r.message);
										resolve(r.message);
									} else fallbackNoteInsert();
								},
								error: () => fallbackNoteInsert()
							});
							function fallbackNoteInsert() {
								frappe.call({
									method: "frappe.client.insert",
									args: {
										doc: {
											doctype: "CRM Note",
											note: text,
											added_by: frappe.session.user,
											added_on: frappe.datetime.now_datetime(),
											parenttype: "Opportunity",
											parentfield: "notes",
											parent: doc.name,
										}
									},
									callback: (r) => {
										if (r && r.message) {
											doc.notes = doc.notes || [];
											doc.notes.unshift(r.message);
											resolve(r.message);
										} else reject(new Error("Failed to insert note"));
									},
									error: reject
								});
							}
						});
					}
				}
				if (type === "Call") {
					const picked = await callContact.resolve();
					if (!picked.ok) {
						frappe.show_alert({ message: __("Please select a Contact Person from the list"), indicator: "orange" });
						$btn.prop("disabled", false);
						$ov.find('[data-k="contact"]').trigger("focus");
						return;
					}
					const startDate = val("date") || today;
					const startTime = val("time") || moment().format("HH:mm");
					const endDate = val("end_date") || startDate;
					const endTime = val("end_time") || moment().add(15, "minutes").format("HH:mm");
					const custName = doc.party_name || doc.customer_name || "";
					if (isEdit) {
						await frappe.call({
							method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.update_opportunity_call",
							args: {
								name: docId,
								opportunity: doc.name,
								subject: text,
								start_date: startDate,
								start_timing: startTime,
								end_date: endDate,
								end_timing: endTime,
								status: seg("callSt") || "Held",
								direction: seg("dir") || "Outbound",
								contact: picked.value,
								description: val("body") || "",
							}
						});
					} else {
						await new Promise((resolve, reject) => {
							frappe.call({
								method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.add_opportunity_call",
								args: {
									opportunity: doc.name,
									subject: text,
									start_date: startDate,
									start_timing: startTime,
									end_date: endDate,
									end_timing: endTime,
									status: seg("callSt") || "Held",
									direction: seg("dir") || "Outbound",
									description: val("body") || "",
									contact: picked.value,
								},
								callback: (r) => {
									if (r && r.message) {
										resolve(r.message);
									} else {
										fallbackCallInsert();
									}
								},
								error: () => fallbackCallInsert()
							});

							async function fallbackCallInsert() {
								try {
									const spToUse = currentSP || doc._current_sales_person || (doc.custom_sales_person || null);
									const salesTeamRow = spToUse ? [{
										doctype: "Sales Team",
										sales_person: spToUse,
										team_name: spToUse,
										allocated_percentage: 100,
									}] : [];
									const callDoc = {
										doctype: "Call List",
										custom_date: startDate,
										subject: text,
										start_date: startDate,
										start_timing: startTime,
										end_date: endDate,
										end_timing: endTime,
										status: seg("callSt") || "Held",
										direction: seg("dir") || "Outbound",
										related_to: doc.opportunity_from || "Customer",
										name1: custName,
										description: val("body") || "",
										reference: "Opportunity",
										reference_to: doc.name,
										custom_opportunity: doc.name,
										duration: 15,
										contact: picked.value,
									};
									if (salesTeamRow.length) {
										callDoc.sales_team = salesTeamRow;
									}
									if (spToUse) {
										callDoc.custom_sales_person = spToUse;
									}
									const r = await frappe.call({
										method: "frappe.client.insert",
										args: { doc: callDoc }
									});
									resolve(r && r.message);
								} catch (err) {
									reject(err);
								}
							}
						});
					}
				}
				if (type === "Appointment") {
					const custName = doc.customer_name || doc.party_name || "Valued Customer";
					const custEmail = val("email") || doc.contact_email || frappe.session.user;
					const custPhone = val("phone") || doc.contact_mobile || "";
					const participants = (pp && pp.length ? pp : [frappe.session.user]).map((u) => ({ user: u }));
					if (isEdit) {
						await new Promise((resolve, reject) => {
							frappe.call({
								method: "frappe.client.get",
								args: { doctype: "Appointment", name: docId },
								callback: (r) => {
									const ap = r.message;
									if (!ap) return reject(new Error("Appointment not found"));
									ap.subject = text;
									ap.custom_subject = text;
									ap.scheduled_time = dt;
									ap.customer_phone_number = custPhone;
									ap.customer_email = custEmail;
									ap.customer_details = val("body") || "";
									ap.details = val("body") || "";
									ap.custom_participants = participants;
									frappe.call({
										method: "frappe.client.save",
										args: { doc: ap },
										callback: (r2) => (r2 && r2.message ? resolve(r2.message) : reject(new Error("Failed to save appointment"))),
										error: reject
									});
								},
								error: reject
							});
						});
					} else {
						await frappe.call({
							method: "frappe.client.insert",
							args: {
								doc: {
									doctype: "Appointment",
									subject: text,
									custom_subject: text,
									appointment_with: doc.opportunity_from || "Customer",
									party: doc.party_name || doc.customer_name || custName,
									customer_name: custName,
									customer_email: custEmail,
									customer_phone_number: custPhone,
									scheduled_time: dt,
									status: "Open",
									customer_details: val("body") || "",
									details: val("body") || "",
									description: val("body") || "",
									custom_participants: participants,
									reference: "Opportunity",
									reference_to: doc.name,
									custom_opportunity_id: doc.name,
								}
							}
						});
					}
				}
				if (type === "Task") {
					const users = (as && as.length ? as : [frappe.session.user]).map((u) => ({ user: u }));
					const taskProducts = (selectedProducts || []).map((p) => ({
						doctype: "Task Product",
						item_code: p.item_code
					}));
					if (isEdit) {
						await new Promise((resolve, reject) => {
							frappe.call({
								method: "frappe.client.get",
								args: { doctype: "Task", name: docId },
								callback: (r) => {
									const tk = r.message;
									if (!tk) return reject(new Error("Task not found"));
									tk.subject = text;
									tk.priority = seg("prio") || "Medium";
									tk.exp_end_date = dt;
									tk.description = val("body") || "";
									tk.custom_users = users;
									tk.products = taskProducts;
									frappe.call({
										method: "frappe.client.save",
										args: { doc: tk },
										callback: (r2) => (r2 && r2.message ? resolve(r2.message) : reject(new Error("Failed to save task"))),
										error: reject
									});
								},
								error: reject
							});
						});
					} else {
						await frappe.call({
							method: "frappe.client.insert",
							args: {
								doc: {
									doctype: "Task",
									subject: text,
									priority: seg("prio") || "Medium",
									status: "Open",
									exp_end_date: dt,
									description: val("body") || "",
									custom_users: users,
									reference: "Opportunity",
									reference_to: doc.name,
									products: taskProducts
								}
							}
						});
					}
				}
				if (type === "Comment") {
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
								reference_doctype: "Opportunity",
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
				frappe.show_alert({ message: __(isEdit ? `${type} updated successfully` : `${TITLE} saved successfully`), indicator: "green" });
				await this.loadActivity();
			} catch (e) {
				console.error("Failed to save activity:", e);
				frappe.show_alert({ message: __("Failed to save activity: " + (e.message || e.statusText || "Error")), indicator: "red" });
				$btn.prop("disabled", false);
			}
		});
	}



	async renderDocFlow(doc) {
		const esc = frappe.utils.escape_html, F = OLV3_FIELDS;
		const safe = (p) => p.catch(() => []);
		const $box = this.$content.find("#olv3-docflow");
		const fd = (s) => (s ? moment(s).format("DD MMM") : "");
		const itemRenIds = (doc.items || []).map((r) => r[F.renId] || r.renewal_id).filter(Boolean);

		let files = [], ren = [], sq = [], qtn = [], orc = [], cof = [], so = [], si = [];
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_opportunity_deal_flow",
				args: { name: doc.name }
			});
			const d = (res && res.message) || {};
			files = d.files || [];
			ren = d.ren || [];
			sq = d.sq || [];
			qtn = d.qtn || [];
			orc = d.orc || [];
			cof = d.cof || [];
			so = d.so || [];
			si = d.si || [];
		} catch (e) {
			const linkField = async (dt, guess) => {
				try { await frappe.model.with_doctype(dt); } catch (err) { return null; }
				if (frappe.meta.has_field(dt, guess)) return guess;
				const f = frappe.get_meta(dt).fields.find((x) => x.fieldtype === "Link" && x.options === "Opportunity");
				return f ? f.fieldname : null;
			};
			const L = async (key, fields) => {
				const [dt, guess] = OLV3_FLOW[key];
				const lf = await linkField(dt, guess);
				if (!lf) return [];
				const ok = fields.filter((f) => ["name", "creation"].includes(f) || frappe.meta.has_field(dt, f));
				return safe(frappe.db.get_list(dt, { filters: { [lf]: doc.name, docstatus: ["!=", 2] }, fields: ok, order_by: "creation desc", limit: 20 }));
			};

			let renByLink = [], renByItems = [];
			[files, renByLink, renByItems, sq, qtn, orc] = await Promise.all([
				safe(frappe.db.get_list("File", { filters: { attached_to_doctype: "Opportunity", attached_to_name: doc.name, is_folder: 0 }, fields: ["name", "file_name", "file_url", "file_size", "creation"], order_by: "creation desc", limit: 50 })),
				L("ren", ["name", "status", "creation", "start_date", "end_date"]),
				itemRenIds.length ? safe(frappe.db.get_list(OLV3_FLOW.ren[0], { filters: [["name", "in", itemRenIds], ["docstatus", "!=", 2]], fields: ["name", "status", "creation", "start_date", "end_date"], limit: 50 })) : Promise.resolve([]),
				L("sq", ["name", "status", "transaction_date", "supplier"]),
				L("qtn", ["name", "status", "transaction_date"]),
				L("orc", ["name", "creation", "workflow_state", "status"]),
			]);
			const renMap = new Map();
			(renByLink || []).concat(renByItems || []).forEach((r) => { if (r && r.name && !renMap.has(r.name)) renMap.set(r.name, r); });
			ren = Array.from(renMap.values());

			const qtnNames = qtn.map((q) => q.name).filter(Boolean);
			cof = qtnNames.length ? await safe(frappe.db.get_list("Customer Order Form", {
				filters: [["quotation_id", "in", qtnNames], ["docstatus", "!=", 2]],
				fields: ["name", "creation", "workflow_state", "status"],
				order_by: "creation desc",
				limit: 20
			})) : [];
			cof.forEach((c) => { c.status = c.workflow_state || c.status || "Created"; });

			so = qtn.length ? await safe(frappe.db.get_list("Sales Order", {
				filters: [["Sales Order Item", "prevdoc_docname", "in", qtn.map((q) => q.name)], ["docstatus", "!=", 2]],
				fields: ["name", "status", "transaction_date"], limit: 20
			})) : [];
			si = so.length ? await safe(frappe.db.get_list("Sales Invoice", {
				filters: [["Sales Invoice Item", "sales_order", "in", so.map((s) => s.name)], ["docstatus", "!=", 2]],
				fields: ["name", "status", "posting_date"], limit: 20
			})) : [];
		}

		// ---- Linked documents
		const TYPE = {
			pdf: ["PDF", "#ffe4e6", "#be123c"], xls: ["XLS", "#d9f7ea", "#047857"], xlsx: ["XLS", "#d9f7ea", "#047857"], csv: ["CSV", "#d9f7ea", "#047857"],
			doc: ["DOC", "#e8edff", "#2f4de0"], docx: ["DOC", "#e8edff", "#2f4de0"], png: ["IMG", "#fff1d6", "#92400e"], jpg: ["IMG", "#fff1d6", "#92400e"], jpeg: ["IMG", "#fff1d6", "#92400e"]
		};
		const size = (b) => (!b ? "" : b > 1048576 ? (b / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1024)) + " KB");
		const docsHtml = files.length ? files.map((f) => {
			const ext = ((f.file_name || "").split(".").pop() || "").toLowerCase();
			const T = TYPE[ext] || [ext.slice(0, 3).toUpperCase() || "FILE", "#f1f3f9", "#4b5270"];
			return `<div class="olv3-doc"><span class="t" style="background:${T[1]};color:${T[2]}">${esc(T[0])}</span>
				<span style="flex-grow:1;min-width:0"><a href="${esc(f.file_url)}" target="_blank" rel="noopener">${esc(f.file_name)}</a><span class="s">${esc(size(f.file_size))}</span></span>
				<span class="s" style="white-space:nowrap">${fd(f.creation)}</span></div>`;
		}).join("") : `<div class="sub" style="color:#8a90ad;padding:6px 0">No documents attached yet.</div>`;

		// ---- Deal flow
		const steps = [
			["Renewal list", OLV3_FLOW.ren[0], ren, (d) => d.creation, "renewals"],
			["Supplier quotes", "Supplier Quotation", sq, (d) => d.transaction_date, "supplier-quote-list-"],
			["Quotation", "Quotation", qtn, (d) => d.transaction_date, "quote-list-v3"],
			["ORC", OLV3_FLOW.orc[0], orc, (d) => d.creation, "orc-list-v3"],
			["Customer order form", OLV3_FLOW.cof[0], cof, (d) => d.creation, "cof-list-v3"],
			["Sales order", "Sales Order", so, (d) => d.transaction_date, "sales-order"],
			["Invoice", "Sales Invoice", si, (d) => d.posting_date, "sales-invoice"],
		];
		const hasRenewalContext = ren.length > 0 || doc.opportunity_type === "Renewal" || itemRenIds.length > 0;
		const firstPending = steps.findIndex((s, idx) => !s[2].length && (idx > 0 || hasRenewalContext));
		const flowHtml = steps.map(([label, dt, list, dateOf, customRoute], i) => {
			const done = list.length > 0, pend = i === firstPending, last = i === steps.length - 1;
			const nextDone = !last && steps[i + 1][2].length > 0;
			const dot = done ? "background:#10b981;color:#fff" : pend ? "border:2px solid #f59e0b;background:#fff" : "border:2px solid #e3e7f3;background:#fff";
			const route = customRoute || frappe.router.slug(dt);
			const links = done ? list.slice(0, 2).map((d) => `<a href="/app/${route}/${encodeURIComponent(d.name)}">${esc(d.name)}</a>`).join(", ") + (list.length > 2 ? ` <a href="/app/${route}" class="s">+${list.length - 2}</a>` : "") : `<span class="s">Not created yet</span>`;
			const st = done ? (list[0].status || "Created") : pend ? "Pending" : "";
			return `<div class="olv3-flow">
				<span class="rail"><span class="dt" style="${dot}">${done ? "✓" : ""}</span>${last ? "" : `<span class="ln" style="background:${done && nextDone ? "#a7f3d0" : "#e3e7f3"}"></span>`}</span>
				<span class="bd"><span style="min-width:0"><a href="/app/${route}" style="color:inherit;text-decoration:none"><b>${esc(label)}</b></a>${links}</span>
					<span style="text-align:right;white-space:nowrap"><span class="st ${pend ? "pend" : ""}" style="${done ? "color:#047857" : ""}">${esc(st)}</span>
					<span class="s" style="display:block">${done ? fd(dateOf(list[0])) : ""}</span></span></span>
			</div>`;
		}).join("");

		$box.html(`
			<div class="olv3-card">
				<div class="olv3-head"><b>Linked Documents <span style="color:#8a90ad;font-weight:500">(${files.length})</span></b><span class="olv3-link" data-act="upload">Upload</span></div>
				${docsHtml}
			</div>
			<div class="olv3-card">
				<div class="olv3-head"><b>Deal Flow</b></div>
				${flowHtml}
			</div>`);

		$box.find('[data-act="upload"]').on("click", () => {
			new frappe.ui.FileUploader({
				doctype: "Opportunity", docname: doc.name, folder: "Home/Attachments",
				on_success: () => this.renderDocFlow(this.doc),
			});
		});
	}

	renderHistory(doc) {
		const esc = frappe.utils.escape_html;
		const $box = this.$content.find("#olv3-history");
		if (!$box.length) return;

		const logs = doc._activity_logs || [];
		const today = frappe.datetime.get_today();

		// Calculate KPIs
		const dateChangeLogs = logs.filter(l => (l.event_type || "").toLowerCase().includes("date") || l.days_shifted);
		const timesPushed = dateChangeLogs.filter(l => (l.days_shifted || 0) > 0).length;
		const totalDrift = dateChangeLogs.reduce((acc, l) => acc + (l.days_shifted || 0), 0);

		const oldestLog = logs.length ? logs[logs.length - 1] : null;
		const firstCloseDate = oldestLog && oldestLog.old_date ? frappe.datetime.str_to_user(oldestLog.old_date) : (doc.expected_closing ? frappe.datetime.str_to_user(doc.expected_closing) : "Initial");

		const latestLog = logs.length ? logs[0] : null;
		const lastChangeDateStr = latestLog && latestLog.changed_on ? moment(latestLog.changed_on).format("DD MMM") : (doc.modified ? moment(doc.modified).format("DD MMM") : "Today");

		// Icons mapping
		const getEventIcon = (type) => {
			const t = (type || "").toLowerCase();
			if (t.includes("date") || t.includes("push") || t.includes("delay")) {
				return `<span class="olv3-hist-icon icon-date"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -5v5h5"/><path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 5v-5h-5"/></svg></span>`;
			}
			if (t.includes("team") || t.includes("access") || t.includes("add")) {
				return `<span class="olv3-hist-icon icon-add"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg></span>`;
			}
			if (t.includes("owner") || t.includes("user")) {
				return `<span class="olv3-hist-icon icon-swap"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10h14l-4 -4"/><path d="M17 14H3l4 4"/></svg></span>`;
			}
			if (t.includes("value") || t.includes("rate") || t.includes("amount") || t.includes("price")) {
				return `<span class="olv3-hist-icon icon-val"><span style="font-weight:700;font-size:13px">₹</span></span>`;
			}
			if (t.includes("item") && t.includes("remov")) {
				return `<span class="olv3-hist-icon icon-rem"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/></svg></span>`;
			}
			if (t.includes("probability") || t.includes("percent")) {
				return `<span class="olv3-hist-icon icon-prob"><span style="font-weight:700;font-size:12px">%</span></span>`;
			}
			return `<span class="olv3-hist-icon icon-stg"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg></span>`;
		};

		// Event items HTML
		let eventsHtml = "";
		if (!logs.length) {
			eventsHtml = `
				<div class="olv3-hist-empty">
					<div class="olv3-hist-empty-title">No Opportunity History Logged Yet</div>
					<div class="olv3-hist-empty-desc">Track close date shifts, scope changes, owner reassignments, and deal value revisions.</div>
					<button type="button" class="olv3-hist-btn-date" data-act="change-date-btn" style="margin-top:8px">
						Change close date
					</button>
				</div>`;
		} else {
			const titleMap = {
				"Date Change": "Close date pushed",
				"Owner Change": "Owner changed",
				"Value Change": "Deal value revised",
				"Probability Change": "Win probability changed",
				"Item Removed": "Item removed",
				"Item Added": "Item added",
				"Stage Change": "Stage changed",
				"Days Extended": "Days extended",
				"Status Change": "Status changed",
				"Closed Won": "Deal Closed Won",
				"Closed Lost": "Deal Closed Lost",
				"Dead": "Deal marked Dead",
			};
			eventsHtml = logs.map(l => {
				const evType = l.event_type || "Change";
				const evTitle = titleMap[evType] || evType;
				const iconHtml = getEventIcon(evType);
				const scope = l.scope || "Opportunity";
				const scopeLabel = l.item_name ? `Item · ${l.item_name}` : scope;
				const reasonCat = l.reason_category || "";
				const catBadge = reasonCat ? `<span class="olv3-hist-cat-badge">${esc(reasonCat)}</span>` : "";
				const scopeBadge = `<span class="olv3-hist-scope-badge">${esc(scopeLabel)}</span>`;

				let diffHtml = "";
				if (l.old_date && l.new_date) {
					const oldFmt = frappe.datetime.str_to_user(l.old_date);
					const newFmt = frappe.datetime.str_to_user(l.new_date);
					const shift = l.days_shifted || frappe.datetime.get_day_diff(l.new_date, l.old_date);
					const shiftClass = shift > 0 ? "shift-plus" : "shift-minus";
					diffHtml = `
						<div class="olv3-hist-diff">
							<span class="old-val">${esc(oldFmt)}</span>
							<span class="arr">→</span>
							<b class="new-val">${esc(newFmt)}</b>
							<span class="olv3-hist-shift-badge ${shiftClass}">${shift >= 0 ? "+" + shift : shift} days</span>
						</div>`;
				} else if (l.from_value || l.to_value) {
					const deltaClass = (l.value_delta || 0) >= 0 ? "shift-plus" : "shift-minus";
					const deltaSign = (l.value_delta || 0) >= 0 ? "+" : "-";
					const vDelta = l.value_delta ? `<span class="olv3-hist-shift-badge ${deltaClass}">${deltaSign}${esc(format_currency(Math.abs(l.value_delta), doc.currency))}</span>` : "";
					diffHtml = `
						<div class="olv3-hist-diff">
							${l.from_value ? `<span class="old-val">${esc(l.from_value)}</span> <span class="arr">→</span> ` : ""}
							<b class="new-val">${esc(l.to_value || "")}</b>
							${vDelta}
						</div>`;
				}

				const reasonNote = l.reason ? `<div class="olv3-hist-reason">${esc(l.reason)}</div>` : "";

				const user = l.changed_by || "";
				const uName = l.user_fullname || (((frappe.user_info && frappe.user_info(user)) || {}).fullname) || user || "System";
				const uIni = uName.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "U";
				const timeStr = l.changed_on ? moment(l.changed_on).format("DD MMM, h:mm a") : "";

				// Filter tags for easy filtering
				let filterTags = "all";
				const ltype = evType.toLowerCase();
				const lScope = (l.scope || "").toLowerCase();
				const lTo = (l.to_value || "").toLowerCase();
				const lCat = (l.reason_category || "").toLowerCase();

				if (ltype.includes("date")) filterTags += " close-date";
				if (ltype.includes("stage")) filterTags += " stage";
				if (ltype.includes("value") || ltype.includes("rate") || ltype.includes("price") || l.value_delta) filterTags += " value";
				if (ltype.includes("item") || lScope.includes("item") || l.item_name) filterTags += " items";
				if (ltype.includes("owner")) filterTags += " owner";
				if (ltype.includes("closed") || ltype.includes("dead") || ltype.includes("won") || ltype.includes("lost") ||
					lTo.includes("closed") || lTo.includes("dead") || lTo.includes("won") || lTo.includes("lost") ||
					lCat.includes("closure") || lCat.includes("closed")) {
					filterTags += " closures";
				}

				return `
					<div class="olv3-hist-item" data-ev="${esc(filterTags)}">
						<div class="olv3-hist-col-icon">
							${iconHtml}
						</div>
						<div class="olv3-hist-col-main">
							<div class="olv3-hist-main-head">
								<div class="olv3-hist-title-line">
									<b class="olv3-hist-ev-title">${esc(evTitle)}</b>
									${catBadge}
									${scopeBadge}
								</div>
								<span class="olv3-hist-time">${esc(timeStr)}</span>
							</div>
							${diffHtml}
							${reasonNote}
							<div class="olv3-hist-user-line">
								<span class="olv3-hist-u-avatar">${esc(uIni)}</span>
								<span class="olv3-hist-u-name">${esc(uName)}</span>
							</div>
						</div>
					</div>`;
			}).join("");
		}

		$box.html(`
			<div class="olv3-hist-header">
				<div class="olv3-hist-title-wrap">
					<b class="olv3-hist-title">Opportunity History</b>
					<span class="olv3-hist-sub">${logs.length} changes · first committed close ${esc(firstCloseDate)} · now ${totalDrift >= 0 ? totalDrift + " days later" : Math.abs(totalDrift) + " days earlier"}</span>
				</div>
				<div class="olv3-hist-header-acts">
					<div class="olv3-hist-filters">
						<button type="button" class="olv3-hist-pill active" data-filter="all">All</button>
						<button type="button" class="olv3-hist-pill" data-filter="close-date">Close date</button>
						<button type="button" class="olv3-hist-pill" data-filter="stage">Stage</button>
						<button type="button" class="olv3-hist-pill" data-filter="value">Value</button>
						<button type="button" class="olv3-hist-pill" data-filter="items">Items</button>
						<button type="button" class="olv3-hist-pill" data-filter="owner">Owner</button>
						<button type="button" class="olv3-hist-pill" data-filter="closures">Closures</button>
					</div>
					${this.canWrite(doc) ? `
						<button type="button" class="olv3-hist-btn-date" data-act="change-date-btn">
							Change date
						</button>
					` : ""}
				</div>
			</div>

			<div class="olv3-hist-kpis">
				<div class="olv3-hist-kpi-card kpi-pushed">
					<div class="olv3-hist-kpi-val">${timesPushed}×</div>
					<div class="olv3-hist-kpi-lbl">Times pushed</div>
				</div>
				<div class="olv3-hist-kpi-card kpi-drift">
					<div class="olv3-hist-kpi-val">${totalDrift >= 0 ? "+" + totalDrift : totalDrift} days</div>
					<div class="olv3-hist-kpi-lbl">Drift from first date</div>
				</div>
				<div class="olv3-hist-kpi-card kpi-changes">
					<div class="olv3-hist-kpi-val">${logs.length}</div>
					<div class="olv3-hist-kpi-lbl">Changes logged</div>
				</div>
				<div class="olv3-hist-kpi-card kpi-last">
					<div class="olv3-hist-kpi-val">${esc(lastChangeDateStr)}</div>
					<div class="olv3-hist-kpi-lbl">Last change</div>
				</div>
			</div>

			<div class="olv3-hist-timeline">
				${eventsHtml}
			</div>
		`);

		// Event handlers
		$box.find('[data-act="change-date-btn"]').on("click", (e) => {
			e.preventDefault();
			this.openChangeDateModal(doc);
		});

		$box.find(".olv3-hist-pill").on("click", (e) => {
			const $btn = $(e.currentTarget);
			$box.find(".olv3-hist-pill").removeClass("active");
			$btn.addClass("active");
			const filter = $btn.data("filter");
			if (filter === "all") {
				$box.find(".olv3-hist-item").show();
			} else {
				$box.find(".olv3-hist-item").each((idx, el) => {
					const tags = $(el).data("ev") || "";
					if (tags.includes(filter)) {
						$(el).show();
					} else {
						$(el).hide();
					}
				});
			}
		});
	}

	getReasonCategoryOptions() {
		try {
			const meta = frappe.get_meta("Opportunity Activity Log");
			const f = meta && meta.fields && meta.fields.find((x) => x.fieldname === "reason_category");
			if (f && f.options) {
				const opts = f.options.split("\n").map((x) => x.trim()).filter(Boolean);
				if (opts.length) return opts;
			}
		} catch (e) {}
		return [
			"Customer budget pending",
			"Approval pending at customer",
			"Technical evaluation",
			"Decision maker unavailable",
			"Legal / agreement review",
			"Competitor comparison",
			"Site survey pending",
			"PO process delay",
			"Other"
		];
	}

	// Put the popup's answers on the item row. The renewal dates are not item fields: the server
	// reads them and creates the renewal in the same save.
	applyLostItem(row, lost) {
		delete row._renewal_start_date;
		delete row._renewal_end_date;
		if (!lost) {
			if (row.opp_lost) row.opp_lost = "";
			if (row.opp_lost_reason) row.opp_lost_reason = "";
			return;
		}
		row.opp_lost = lost.type;
		row.opp_lost_reason = lost.reason;
		if (!this.doc.opp_lost_reason) this.doc.opp_lost_reason = lost.reason || lost.type;
		if (lost.start_date) {
			row._renewal_start_date = lost.start_date;
			row._renewal_end_date = lost.end_date;
		}
	}

	// Closed Lost popup: why the item was lost, and the product's dates for its renewal.
	// alreadyLost: only adding or changing the reason, so the renewal starts switched off.
	// Resolves to {type, reason, start_date?, end_date?}, or null when cancelled.
	async promptLostItem(row, alreadyLost = false) {
		const esc = frappe.utils.escape_html;
		const { message: def } = await frappe.call({
			method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_lost_renewal_defaults",
			args: { opportunity: this.doc.name, item_code: row.item_code, item_row: row.name || null },
		});
		const canRenew = !def.existing && !def.blocked;
		const endFor = (start) => frappe.datetime.add_days(frappe.datetime.add_months(start, def.months), -1);
		const [num, unit] = def.months % 12 ? [def.months, "month"] : [def.months / 12, "year"];
		const term = `${num} ${__(num === 1 ? unit : unit + "s")}`;
		const meta = [row.item_code !== row.item_name && row.item_code, __("Qty {0}", [row.qty || 1]), format_currency(flt(row.amount) || flt(row.qty) * flt(row.rate), this.doc.currency || "INR")].filter(Boolean).join(" · ");

		return new Promise((resolve) => {
			let result = null, type = row.opp_lost || "", autoEnd = endFor(def.start_date);
			const d = new frappe.ui.Dialog({
				title: alreadyLost ? __("Lost reason") : __("Mark item as Closed Lost"),
				fields: [{ fieldtype: "HTML", fieldname: "body" }],
				primary_action_label: __("Save"),
				primary_action: () => submit(),
				secondary_action_label: __("Cancel"),
				secondary_action: () => d.hide(),
			});
			d.$wrapper.addClass("olv3-lost-dlg");
			const $b = d.get_field("body").$wrapper.html(`
				<div class="ll-item"><b>${esc(row.item_name || row.item_code || "")}</b><span>${esc(meta)}</span></div>
				<div class="ll-sec">
					<div class="ll-h">${__("Why was it lost?")} <i>*</i></div>
					<div class="ll-pills">${def.reasons.map((x) => `<button type="button" class="${x === type ? "on" : ""}" data-type="${esc(x)}">${esc(x)}</button>`).join("")}</div>
					<label class="ll-l" for="ll-reason">${__("Details")} <i class="ll-dreq">*</i></label>
					<input id="ll-reason" class="ll-in" maxlength="140" value="${esc(row.opp_lost_reason || "")}" placeholder="${__("e.g. Competitor quoted a lower price")}">
				</div>
				<div class="ll-sec">${canRenew ? `
					<label class="ll-switch"><input type="checkbox" class="ll-ren" ${alreadyLost ? "" : "checked"}><span class="tr"></span>
						<span class="tx"><b>${__("Create a renewal")}</b><small>${__("Reminds you to follow up before the product's term ends")}</small></span></label>
					<div class="ll-dates">
						<div><label class="ll-l" for="ll-start">${__("Start date")} <i>*</i></label><input id="ll-start" type="date" class="ll-in" value="${def.start_date}"></div>
						<div><label class="ll-l" for="ll-end">${__("End date")} <i>*</i></label><input id="ll-end" type="date" class="ll-in" value="${autoEnd}"></div>
						<small>${__("Product term: {0}", [term])}</small>
					</div>` : `<div class="ll-info">${def.existing
						? __("Renewal {0} already exists for this item.", [`<a href="/app/renewal-list/${encodeURIComponent(def.existing)}" target="_blank">${esc(def.existing)}</a>`])
						: __("No renewal will be created: {0}.", [esc(def.blocked)])}</div>`}
				</div>
				<div class="ll-err" role="alert"></div>`);
			const wantsRenewal = () => $b.find(".ll-ren").is(":checked");
			const refresh = () => {
				$b.find(".ll-dreq").toggle(type === "Others");
				$b.find(".ll-dates").toggle(wantsRenewal());
				d.get_primary_btn().text(wantsRenewal() ? __("Save & Create Renewal") : __("Save"));
			};
			const fail = (msg, $el) => { $b.find(".ll-err").text(msg); if ($el) $el.addClass("bad").trigger("focus"); };
			const submit = () => {
				$b.find(".bad").removeClass("bad");
				const $reason = $b.find("#ll-reason"), $start = $b.find("#ll-start"), $end = $b.find("#ll-end");
				const reason = $reason.val().trim();
				if (!type) return fail(__("Please choose why the item was lost."), $b.find(".ll-pills"));
				if (type === "Others" && !reason) return fail(__("Please enter the details for Others."), $reason);
				const out = { type, reason };
				if (wantsRenewal()) {
					if (!$start.val()) return fail(__("Please select the start date."), $start);
					if (!$end.val()) return fail(__("Please select the end date."), $end);
					if ($end.val() <= $start.val()) return fail(__("End date must be after the start date."), $end);
					out.start_date = $start.val();
					out.end_date = $end.val();
				}
				result = out;
				d.hide();
			};
			$b.on("click", ".ll-pills button", (e) => {
				type = $(e.currentTarget).data("type");
				$(e.currentTarget).addClass("on").siblings().removeClass("on");
				$b.find(".ll-pills").removeClass("bad");
				$b.find(".ll-err").text("");
				refresh();
			});
			$b.on("input change", ".ll-in", (e) => { $(e.currentTarget).removeClass("bad"); $b.find(".ll-err").text(""); });
			$b.on("change", ".ll-ren", refresh);
			$b.on("change", "#ll-start", () => {
				// end date follows the product's term until another one is picked
				const start = $b.find("#ll-start").val(), $end = $b.find("#ll-end");
				if (!start || ($end.val() && $end.val() !== autoEnd)) return;
				autoEnd = endFor(start);
				$end.val(autoEnd);
			});
			d.onhide = () => resolve(result);
			refresh();
			d.show();
		});
	}

	promptItemDateChangeReason(itemName, prevDate, newDate) {
		return new Promise((resolve, reject) => {
			const reasonCats = this.getReasonCategoryOptions();
			let resolved = false;
			const d = new frappe.ui.Dialog({
				title: __("Reason for Expected Date Change"),
				fields: [
					{
						fieldtype: "HTML",
						fieldname: "info_html",
						options: `
							<div style="font-size:12.5px;color:#334155;background:#f8fafc;padding:10px 14px;border-radius:8px;border:1px solid #e2e8f0;margin-bottom:12px;">
								<div style="font-weight:600;margin-bottom:4px;color:#0f172a;">Item: ${frappe.utils.escape_html(itemName || "Item")}</div>
								<div style="display:flex;align-items:center;gap:8px;font-size:12px;">
									<span style="color:#64748b;">Previous Date: <b>${prevDate ? frappe.datetime.str_to_user(prevDate) : "Not set"}</b></span>
									<span style="color:#94a3b8;">→</span>
									<span style="color:#2563eb;">New Date: <b>${newDate ? frappe.datetime.str_to_user(newDate) : "Not set"}</b></span>
								</div>
							</div>
						`
					},
					{
						label: __("Reason Category"),
						fieldname: "reason_category",
						fieldtype: "Select",
						reqd: 1,
						options: reasonCats.join("\n"),
						default: reasonCats[0] || "Customer budget pending"
					},
					{
						label: __("Explanation / Reason Note"),
						fieldname: "reason",
						fieldtype: "Small Text",
						placeholder: __("Explain why the item expected date is being changed (required for 'Other')...")
					}
				],
				primary_action_label: __("Confirm & Save"),
				primary_action: (values) => {
					if (values.reason_category === "Other" && !(values.reason || "").trim()) {
						frappe.msgprint(__("Please enter an explanation / reason note when Reason Category is Other."));
						return;
					}
					resolved = true;
					d.hide();
					resolve(values);
				}
			});
			d.onhide = () => {
				setTimeout(() => {
					if (!resolved) {
						reject(new Error("cancelled"));
					}
				}, 100);
			};
			d.show();
		});
	}

	openChangeDateModal(doc, defaultScope = "Opportunity", defaultNewDate = null) {
		if (!this.canWrite(doc)) {
			frappe.msgprint(__("You have View/Read-only permission for this Opportunity."));
			return;
		}
		const curClose = defaultNewDate || doc.expected_closing || frappe.datetime.add_days(frappe.datetime.get_today(), 15);
		const items = doc.items || [];
		const itemOptions = items.map(it => it.item_name || it.item_code).filter(Boolean);
		const reasonCats = this.getReasonCategoryOptions();

		const d = new frappe.ui.Dialog({
			title: __("Change Expected Close Date"),
			fields: [
				{
					label: __("Current Close Date"),
					fieldname: "current_date",
					fieldtype: "Data",
					read_only: 1,
					default: doc.expected_closing ? frappe.datetime.str_to_user(doc.expected_closing) : __("Not set")
				},
				{
					label: __("New Expected Close Date"),
					fieldname: "new_date",
					fieldtype: "Date",
					reqd: 1,
					default: curClose
				},
				{
					label: __("Reason Category"),
					fieldname: "reason_category",
					fieldtype: "Select",
					reqd: 1,
					options: reasonCats.join("\n"),
					default: reasonCats[0] || "Customer budget pending"
				},
				{
					label: __("Scope"),
					fieldname: "scope",
					fieldtype: "Select",
					options: ["Opportunity", ...itemOptions].join("\n"),
					default: defaultScope || "Opportunity"
				},
				{
					label: __("Explanation / Reason Note"),
					fieldname: "reason",
					fieldtype: "Small Text",
					placeholder: __("Explain why the close date is being changed (required for 'Other')...")
				}
			],
			primary_action_label: __("Save & Log History"),
			primary_action: async (values) => {
				if (values.reason_category === "Other" && !(values.reason || "").trim()) {
					frappe.msgprint(__("Please enter an explanation / reason note when Reason Category is Other."));
					return;
				}
				d.hide();
				try {
					frappe.dom.freeze(__("Updating close date and logging history..."));
					await frappe.call({
						method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.log_opportunity_date_change",
						args: {
							opportunity: doc.name,
							new_date: values.new_date,
							reason_category: values.reason_category,
							reason: values.reason,
							scope: values.scope === "Opportunity" ? "Opportunity" : "Item",
							item_name: values.scope === "Opportunity" ? null : values.scope
						}
					});
					frappe.dom.unfreeze();
					frappe.show_alert({ message: __("Close date updated and logged in history"), indicator: "green" });
					this.load();
				} catch (err) {
					frappe.dom.unfreeze();
					frappe.msgprint(__("Error updating close date: ") + (err.message || err));
				}
			}
		});

		d.fields_dict.scope.$input.on("change", () => {
			const selScope = d.get_value("scope");
			if (selScope === "Opportunity") {
				d.set_value("current_date", doc.expected_closing ? frappe.datetime.str_to_user(doc.expected_closing) : __("Not set"));
			} else {
				const it = items.find((x) => (x.item_name || x.item_code) === selScope);
				const itDate = it ? (it.expected_date || doc.expected_closing) : null;
				d.set_value("current_date", itDate ? frappe.datetime.str_to_user(itDate) : __("Not set"));
			}
		});

		d.show();
	}




	async oppLinkField(dt) {
		try { await frappe.model.with_doctype(dt); } catch (e) { return null; }
		if (frappe.meta.has_field(dt, "opportunity")) return "opportunity";
		const f = frappe.get_meta(dt).fields.find((x) => x.fieldtype === "Link" && x.options === "Opportunity");
		return f ? f.fieldname : null;
	}

	createTypes() {
		return [
			["qtn", "Q", "Quotation", "New quotation from selected items", "#e8edff", "#2f4de0", "Quotation", "erpnext.crm.doctype.opportunity.opportunity.make_quotation"],
			["sq", "SQ", "Supplier Quotation", "Request supplier prices for items", "#e6f6f4", "#0f766e", "Supplier Quotation", "erpnext.crm.doctype.opportunity.opportunity.make_supplier_quotation"],
			["orc", "ORC", "ORC", "Partner commission for ORC lines", "#fff0e2", "#c2410c", OLV3_FLOW.orc[0], null],
			["ren", "RN", "Renewal", "Renewal entry for subscription lines", "#f3e8ff", "#6d28d9", OLV3_FLOW.ren[0], null],
		];
	}

	renderSide(doc) {
		const esc = frappe.utils.escape_html;
		const $s = this.$content.find("#olv3-side");
		$s.html(`
			<div class="olv3-bar">
				<button class="b" data-act="share">Share</button>
				<button class="b" data-act="clone">Clone</button>
				<button class="create" data-act="create">+ Create <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg></button>
				<span class="olv3-cm">
					<span class="cap">CREATE FROM ${esc(doc.name)}</span>
					${this.createTypes().map((c) => `<button data-create="${c[0]}"><span class="ic" style="background:${c[4]};color:${c[5]}">${c[1]}</span>
						<span><b>${c[2]}</b><span class="s">${c[3]}</span></span><span class="n" data-count="${c[0]}">…</span></button>`).join("")}
				</span>
			</div>
			<div id="olv3-coach"></div>
			<div class="olv3-card" id="olv3-insights"><div class="olv3-head"><b>Customer Insights</b></div><div class="olv3-loading">Loading…</div></div>
			<div class="olv3-card" id="olv3-team-access"></div>
			<div id="olv3-side-rest"></div>`);

		$s.find('[data-act="share"]').on("click", () => {
			frappe.utils.copy_to_clipboard(window.location.href);
		});
		$s.find('[data-act="clone"]').on("click", () => {
			frappe.model.with_doctype("Opportunity", () => {
				frappe.model.sync(this.doc);
				const n = frappe.model.copy_doc(locals["Opportunity"][this.doc.name]);
				frappe.set_route("opp-list-v3", n.name);
			});
		});
		$s.find('[data-act="create"]').on("click", async (e) => {
			e.stopPropagation();
			const $m = $s.find(".olv3-cm").toggleClass("open");
			if (!$m.hasClass("open")) return;
			for (const c of this.createTypes()) {
				let n = 0;
				if (c[0] === "ren") {
					n = doc.opportunity_from === "Customer" ? (this.renewals ? new Set(this.renewals.map((r) => r.renId)).size : 0) : 0;
				} else {
					const lf = await this.oppLinkField(c[6]);
					n = lf ? await frappe.db.count(c[6], { filters: { [lf]: doc.name, docstatus: ["!=", 2] } }).catch(() => 0) : 0;
				}
				$m.find(`[data-count="${c[0]}"]`).text(n ? `${n} existing` : "None yet").css("color", n ? "#4b5270" : "#9aa1bd");
			}
		});
		$(document).off("click.olv3cm").on("click.olv3cm", (e) => { if (!$(e.target).closest(".olv3-bar").length) $s.find(".olv3-cm").removeClass("open"); });
		$s.on("click", "[data-create]", (e) => { $s.find(".olv3-cm").removeClass("open"); this.startCreate($(e.currentTarget).data("create")); });

		this.renderCoach();
		this.renderInsights(doc);
		this.renderTeamAccess(doc);
		this.renderSideRest(doc);
	}

	async startCreate(key) {
		const esc = frappe.utils.escape_html;
		const c = this.createTypes().find((x) => x[0] === key);
		const doc = this.doc;

		// ORC / Renewal → new doc linked to this opportunity
		if (!c[7]) {
			const lf = await this.oppLinkField(c[6]);
			const opts = lf ? { [lf]: doc.name } : {};
			if (key === "orc") {
				frappe.route_options = Object.assign({
					opportunity_id: doc.name,
				}, opts);
				if (doc.opportunity_from === "Customer" && doc.party_name) {
					frappe.route_options.customer_name = doc.party_name;
				}
				if (doc.company) {
					frappe.route_options.company = doc.company;
				}
				frappe.set_route("orc-list-v3", "new");
				return;
			}
			if (key === "ren") {
				await frappe.model.with_doctype("Renewal List");
				const cf = (frappe.get_meta("Renewal List").fields.find((f) => f.fieldtype === "Link" && f.options === "Customer") || {}).fieldname;
				if (cf && doc.opportunity_from === "Customer") opts[cf] = doc.party_name;
			}
			frappe.new_doc(c[6], opts);
			return;
		}

		// Quotation / Supplier Quotation → pick items, then mapped doc with only those items
		const items = doc.items || [];
		const picked = items.map(() => true);
		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-pk olv3-sel" style="--pk:${c[5]};--pkbg:${c[4]};width:640px" role="dialog">
					<div class="hd" style="background:${c[4]}">
						<span class="ico" style="color:${c[5]};font-weight:800;font-size:12px">${c[1]}</span>
						<div style="flex-grow:1"><div class="ttl" style="color:${c[5]}">Create ${c[2]}</div>
						<div style="font-size:13px;color:#5b6180;margin-top:2px">Pick the items to include.</div></div>
						<button class="x" data-act="close">×</button>
					</div>
					<div class="bd" style="min-height:0"><div class="tbl">
						<div class="th"><span></span><span>ITEM</span><span style="text-align:right">QTY</span><span style="text-align:right">AMOUNT</span></div>
						<div class="rows"></div></div></div>
					<div class="ft"><span class="cnt"></span><span style="display:flex;gap:10px"><button class="c" data-act="close">Cancel</button><button class="s" data-act="go">Create</button></span></div>
				</div>
			</div>`).appendTo("body");
		const close = () => $ov.remove();
		$ov.on("click", '[data-act="close"]', close);
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		const draw = () => {
			$ov.find(".rows").html(items.map((r, i) => `<button class="tr ${picked[i] ? "on" : ""}" data-i="${i}">
				<span class="ck">${picked[i] ? "✓" : ""}</span><span style="min-width:0"><b>${esc(r.item_name || r.item_code)}</b><span class="code">${esc(r.item_code || "")}</span></span>
				<span style="text-align:right">${r.qty}</span><b style="text-align:right">${esc(format_currency(r.amount || 0, doc.currency))}</b></button>`).join(""));
			const n = picked.filter(Boolean).length;
			$ov.find(".cnt").text(`${n} of ${items.length} items`);
			$ov.find('[data-act="go"]').prop("disabled", !n).text(`Create ${c[2]}${n ? ` with ${n} item${n > 1 ? "s" : ""}` : ""}`);
		};
		draw();
		$ov.on("click", ".tr", (e) => { const i = +$(e.currentTarget).data("i"); picked[i] = !picked[i]; draw(); });
		$ov.on("click", '[data-act="go"]', async () => {
			if (key === "qtn") {
				const selectedItems = [];
				items.forEach((item, i) => {
					if (picked[i]) {
						selectedItems.push({
							...item,
							qty: item.qty || 1,
						});
					}
				});
				close();
				const oppId = doc.name || "";
				const custName = doc.customer_name || doc.party_name || "";
				const payload = {
					opportunity: oppId,
					customer: custName,
					items: selectedItems,
				};
				frappe._createFromOpportunity = payload;
				frappe._quoteFromOpportunity = payload;
				frappe.set_route("quote-list-v3", "new");
				return;
			}
			if (key === "sq") {
				const selectedItems = [];
				items.forEach((item, i) => {
					if (picked[i]) {
						selectedItems.push({
							item_code: item.item_code,
							item_name: item.item_name || item.item_code,
							description: item.description || "",
							qty: flt(item.qty || 1),
							uom: item.uom || "Nos",
							selling_rate: flt(item.rate || item.standard_rate || 0),
							rate: 0,
							amount: 0,
							opportunity_item: item.name,
							recommended_: 0,
						});
					}
				});
				close();
				const oppId = doc.name || "";
				const custName = doc.customer_name || doc.party_name || "";
				const payload = {
					opportunity: oppId,
					customer: custName,
					items: selectedItems,
					currency: doc.currency || "INR",
					company: doc.company,
				};
				frappe._supplierQuoteFromOpportunity = payload;
				frappe._createFromOpportunity = payload;
				frappe.set_route("supplier-quote-list-", "new", oppId);
				return;
			}
			const r = await frappe.call({ method: c[7], args: { source_name: doc.name } });
			const nd = frappe.model.sync(r.message)[0];
			nd.items = (nd.items || []).filter((_, i) => picked[i]);
			nd.items.forEach((it, k) => { it.idx = k + 1; });
			close();
			frappe.set_route("Form", nd.doctype, nd.name);
		});
	}

	renderCoach() {
		const esc = frappe.utils.escape_html, F = OLV3_FIELDS, doc = this.doc;
		const $c = this.$content.find("#olv3-coach");
		if (!$c.length) return;
		const today = frappe.datetime.get_today();
		const acts = this.acts || [];
		const sched = acts.filter((a) => a.status === "Scheduled");
		const overdueTasks = sched.filter((a) => a.type === "Task" && (a.when || "").slice(0, 10) < today);
		const lastTouch = acts.filter((a) => a.status !== "Scheduled").map((a) => (a.when || "").slice(0, 10)).sort().pop();
		const quiet = lastTouch ? frappe.datetime.get_day_diff(today, lastTouch) : null;
		const d = doc.expected_closing ? frappe.datetime.get_day_diff(doc.expected_closing, today) : null;
		const noCost = (doc.items || []).some((r) => !r[F.buy]);
		const contact = doc.contact_display || "the customer";

		const rules = [
			[overdueTasks.length, `${overdueTasks.length} task${overdueTasks.length > 1 ? "s are" : " is"} overdue: "${overdueTasks[0] && overdueTasks[0].title}".`, `Close out "${overdueTasks[0] && overdueTasks[0].title}" today.`],
			[d !== null && d < 0, `Expected close date passed ${d !== null ? Math.abs(d) : 0} days ago.`, `Confirm a new close date with ${contact}.`],
			[d !== null && d >= 0 && d <= 7 && !sched.length, `Closing in ${d} days with nothing scheduled.`, `Confirm the PO date with ${contact} before ${frappe.datetime.str_to_user(doc.expected_closing)}.`],
			[quiet !== null && quiet > 10, `No activity logged for ${quiet} days.`, `Call ${contact} for an update.`],
			[noCost, "Some items have no buying price, so margin is incomplete.", "Request supplier quotes for the missing items."],
			[!sched.length, "No upcoming activity on this opportunity.", `Schedule a follow-up with ${contact}.`],
		];
		const hit = rules.find((r) => r[0]) || [true, "Deal is on track. Next activity is scheduled.", `Keep ${contact} updated on the proposal.`];
		this.coachStep = hit[2];
		$c.html(`
			<div class="olv3-coach">
				<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:13px;color:#4c1d95"><span style="color:#7c3aed">✦</span> AI Deal Coach</b><span class="beta">BETA</span></div>
				<div style="font-size:11px;color:#4b5270;margin-top:6px">${esc(hit[1])}</div>
				<div style="font-size:11px;margin-top:4px"><b>Suggested next step:</b> ${esc(hit[2])}</div>
				<button class="f" data-act="followup">Create Follow-up ↗</button>
			</div>`);
		$c.find('[data-act="followup"]').on("click", async () => {
			await this.openActForm("Task");
			$(".olv3-af [data-k='text']").val(this.coachStep).trigger("focus");
		});
	}

	async renderInsights(doc) {
		const esc = frappe.utils.escape_html;
		const $box = this.$content.find("#olv3-insights");
		const cust = (doc.opportunity_from === "Customer" && doc.party_name) ? doc.party_name : (doc.party_name || doc.customer_name);
		if (doc.opportunity_from !== "Customer" && !cust) {
			$box.html(`<div class="olv3-head"><b>Customer Insights</b></div><div class="sub" style="color:#8a90ad">Available once the lead is converted to a customer.</div>`);
			return;
		}
		const safe = (p, d) => p.catch(() => d);
		const [inv, orders, openDeals, custDoc] = await Promise.all([
			safe(frappe.db.get_list("Sales Invoice", { filters: { customer: cust, docstatus: 1 }, fields: ["base_grand_total", "outstanding_amount"], limit: 5000 }), []),
			safe(frappe.db.count("Sales Order", { filters: { customer: cust, docstatus: 1 } }), 0),
			safe(frappe.db.count("Opportunity", { filters: { party_name: cust, status: ["in", ["Open", "Replied", "Quotation"]] } }), 0),
			safe(frappe.db.get_value("Customer", cust, "creation"), { message: {} }),
		]);
		const life = inv.reduce((t, i) => t + (i.base_grand_total || 0), 0);
		const out = inv.reduce((t, i) => t + (i.outstanding_amount || 0), 0);
		const short = (v) => (v >= 1e7 ? "₹" + (v / 1e7).toFixed(2) + " Cr" : v >= 1e5 ? "₹" + (v / 1e5).toFixed(2) + "L" : format_currency(v));
		const since = custDoc && custDoc.message && custDoc.message.creation ? moment(custDoc.message.creation).format("YYYY") : "—";
		const X = [["₹", short(life), "Lifetime Revenue", "#2f4de0"], ["▣", orders, "Orders", "#2f4de0"], ["≡", inv.length, "Invoices", "#2f4de0"],
		["◎", openDeals, "Open Deals", "#2f4de0"], ["◷", since, "Customer Since", "#047857"], ["!", short(out), "Outstanding", out ? "#be123c" : "#047857"]];
		$box.html(`
			<div class="olv3-head">
				<b style="cursor:pointer" data-act="cust" title="Open ${esc(cust)} in customer list">Customer Insights</b>
				<a href="/app/customer-list/${encodeURIComponent(cust)}" class="olv3-link" data-act="cust" style="text-decoration:none;">View Customer →</a>
			</div>
			<div class="olv3-ins">${X.map((x) => `<div><span class="ic" style="color:${x[3]}">${x[0]}</span><span style="min-width:0"><b>${esc(String(x[1]))}</b><span class="l">${x[2]}</span></span></div>`).join("")}</div>`);
		$box.find('[data-act="cust"]').on("click", (e) => {
			e.preventDefault();
			frappe.set_route("customer-list", cust);
		});
	}

	renderTeamAccess(doc) {
		const $box = this.$content.find("#olv3-team-access");
		if (!$box.length) return;

		const API_TA = "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.";
		const esc = frappe.utils.escape_html;
		const ownerUid = doc.opportunity_owner || doc.owner || "";
		let ownerName = (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "";
		if (ownerName === "You" || ownerName === __("You")) {
			ownerName = (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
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
			Global: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>',
		};
		const VIS_HINT = {
			Private: "Only the owner and their managers",
			Team: "Owner, managers and everyone in these teams",
			Global: "Everyone whose role allows Opportunity",
		};
		const segBtn = (v) => {
			const on = v === vis;
			return `<button type="button" class="olv3-ta-seg-btn ${on ? "active" : ""}" data-vis="${v}" style="display:inline-flex;align-items:center;gap:4px;border-radius:6px;padding:3px 9px;font-size:11px;cursor:pointer;white-space:nowrap;${on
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
			return `<span class="olv3-ta-team-chip" data-team="${esc(tName)}" title="${esc(tName)} · ${canManageAccess ? __("click to change permissions") : __("view permissions")}" style="display:inline-flex;align-items:center;gap:5px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">
				<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
				${esc(tName)} · ${esc(teamCanTxt(tObj))}
				<button type="button" class="olv3-ta-team-eye" data-team="${esc(tName)}" title="${__("View team members")}" style="width:16px;height:16px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;border:none;cursor:pointer;padding:0;margin-left:2px;">
					<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
				</button>
				${canManageAccess ? `<button type="button" class="olv3-ta-team-x" title="${__("Remove team")}" style="width:14px;height:14px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}
			</span>`;
		};
		const opt = (key, title, text, on, locked) => `<label class="olv3-sp-opt" style="display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid ${on ? "#c7d2fe" : "#e2e8f0"};background:${on ? "#eef2ff" : "#fff"};border-radius:9px;cursor:${locked ? "default" : "pointer"};margin:0;">
				<input type="checkbox" data-k="${key}" ${on ? "checked" : ""} ${locked ? "disabled" : ""} style="width:16px;height:16px;margin-top:2px;accent-color:#2f4de0;flex-shrink:0;">
				<span><b style="font-size:12.5px;color:#0f172a;">${title}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${text}</span></span></label>`;

		$box.html(`
			<div class="olv3-team-access-head" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
				<b style="font-size:14px;font-weight:700;color:#0f172a;">Team & Access</b>
				${this.canWrite(doc) ? `
					<button type="button" class="olv3-btn-reassign" style="display:inline-flex;align-items:center;gap:5px;background:#eff6ff;color:#2563eb;border:1px solid #bfdbfe;border-radius:6px;padding:3px 10px;font-size:11.5px;font-weight:600;cursor:pointer;">
						<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
						Reassign
					</button>
				` : ""}
			</div>
			<div class="olv3-ta-body" style="display:flex;flex-direction:column;gap:11px;font-size:12.5px;">
				<!-- Row 1: Owner -->
				<div class="olv3-ta-row" style="display:flex;align-items:center;">
					<span class="olv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;">Owner</span>
					<div class="olv3-ta-val" style="display:inline-flex;align-items:center;gap:7px;">
						<span style="width:22px;height:22px;border-radius:50%;background:#fce7f3;color:#db2777;font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ownerIni)}</span>
						<b style="color:#0f172a;font-size:13px;font-weight:700;">${esc(ownerName)}</b>
					</div>
				</div>

				<!-- Row 2: Reports to -->
				<div class="olv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="olv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;">Reports to</span>
					<div class="olv3-ta-val olv3-ta-reports" style="color:#334155;font-size:12.5px;font-weight:500;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<!-- Row 3: Sales team -->
				<div class="olv3-ta-row olv3-ta-row-sales" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="olv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">Sales team</span>
					<div class="olv3-ta-val olv3-ta-sales" style="color:#334155;font-size:12.5px;font-weight:500;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="olv3-ta-members-box olv3-ta-sales-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<!-- Row 4: Customer team -->
				<div class="olv3-ta-row olv3-ta-row-cust" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="olv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Customer team</span>
					<div class="olv3-ta-val olv3-ta-cust" style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="olv3-ta-members-box olv3-ta-cust-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<!-- Row 5: Pre-sales -->
				<div class="olv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="olv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Pre-sales</span>
					<div class="olv3-ta-val olv3-ta-presales" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<!-- Row 6: Visibility -->
				<div class="olv3-ta-row olv3-ta-row-vis" style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:6px;">
					<span class="olv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:5px;">Visibility</span>
					<div class="olv3-ta-val" style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1 1 180px;max-width:100%;">
						<div class="olv3-ta-segmented" style="display:inline-flex;align-items:center;background:#f1f5f9;border-radius:8px;padding:3px;gap:2px;width:max-content;max-width:100%;flex-wrap:wrap;box-sizing:border-box;${canManageAccess ? '' : 'pointer-events:none;opacity:0.8;'}">
							${segBtn("Private")}${segBtn("Team")}${segBtn("Global")}
						</div>
						<div class="olv3-ta-teams-wrap" style="display:${vis === "Team" ? "flex" : "none"};align-items:center;gap:6px;flex-wrap:wrap;">
							<div class="olv3-ta-teams" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
								${teams.map(teamChip).join("")}
							</div>
							${canManageAccess ? `<button type="button" class="olv3-ta-add-team" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ Add team</button>` : ""}
						</div>
						<div class="olv3-ta-members-box olv3-ta-vis-members-box" style="display:none;width:100%;margin-top:6px;"></div>
						<div class="olv3-ta-team-find" style="display:none;max-width:240px;"></div>
						<div class="olv3-ta-team-panel"></div>
						<span class="olv3-ta-vis-hint" style="font-size:11px;color:#64748b;line-height:1.35;">${VIS_HINT[vis]}</span>
					</div>
				</div>
						<div class="olv3-ta-members-box olv3-ta-vis-members-box" style="display:none;width:100%;margin-top:6px;"></div>
						<div class="olv3-ta-team-find" style="display:none;max-width:240px;"></div>
						<div class="olv3-ta-team-panel"></div>
						<span class="olv3-ta-vis-hint" style="font-size:11px;color:#64748b;line-height:1.35;">${VIS_HINT[vis]}</span>
					</div>
				</div>

				<!-- Row 7: Shared with -->
				<div class="olv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="olv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">Shared with</span>
					<div class="olv3-ta-val olv3-ta-shared" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;">
						<span style="font-size:11px;color:#94a3b8;">Loading…</span>
					</div>
				</div>
				</div>

				<!-- Row 8: Brand -->
				<div class="olv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="olv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Brand</span>
					<div class="olv3-ta-val olv3-ta-brand" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="color:#94a3b8;">…</span></div>
				</div>
			</div>

			<!-- Footer -->
			<div class="olv3-ta-foot" style="border-top:1px solid #f1f5f9;margin-top:14px;padding-top:12px;display:flex;align-items:center;justify-content:space-between;font-size:12px;">
				<span class="olv3-ta-count" style="color:#94a3b8;">Counting who can see this deal…</span>
				<a href="javascript:void(0)" class="olv3-ta-view-list" style="color:#2563eb;font-weight:600;text-decoration:none;cursor:pointer;">View list →</a>
			</div>
			<div class="olv3-ta-seelist" style="display:none;"></div>

		`);

		// Visibility: save Private / Team / Global and the teams
		const saveVis = (newVis, newTeams) => {
			frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.set_opportunity_visibility",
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

		// Search dropdown for + Add team / + Add person (board 2b)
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
				if (kind === "team" && vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length) && !$box.find(".olv3-ta-team-panel").children().length) {
					this.renderTeamAccess(doc);
				}
			};
			$(`<button type="button" title="${__("Close")}" style="width:20px;height:20px;border-radius:50%;border:none;background:#eff6ff;color:#2563eb;font-size:12px;line-height:1;cursor:pointer;padding:0;flex-shrink:0;">×</button>`)
				.appendTo($f).on("click", closePicker);
			const $list = $(`<div style="display:none;position:absolute;left:0;top:31px;z-index:20;width:${kind === "team" ? 240 : 290}px;max-width:calc(100vw - 32px);background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,0.12);padding:4px;max-height:260px;overflow-y:auto;box-sizing:border-box;"></div>`).appendTo($f);

			const teamRow = (t) => {
				const added = exclude.includes(t.name);
				return `<div class="olv3-pick-it" data-v="${esc(t.name)}" data-label="${esc(t.label)}" data-off="${added ? 1 : 0}" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:${added ? "default" : "pointer"};${added ? "opacity:.55;" : ""}">
					<span style="width:22px;height:22px;border-radius:6px;background:#dbeafe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${TEAM_IC}</span>
					<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;">${esc(t.label)}</b><span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.lead ? __("Lead: {0}", [esc(t.lead)]) : __("No lead")}</span></span>
					${added ? `<span style="font-size:10.5px;color:#16a34a;font-weight:700;white-space:nowrap;">✓ ${__("added")}</span>`
						: `<span style="font-size:10.5px;color:#94a3b8;white-space:nowrap;">${t.members} ${t.members === 1 ? __("person") : __("people")}</span>`}
				</div>`;
			};
			const personRow = (p) => {
				const c = AVC[[...p.user].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVC.length];
				const ini = (p.full_name || p.user).split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
				return `<div class="olv3-pick-it" data-v="${esc(p.user)}" data-label="${esc(p.full_name)}" data-off="0" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:pointer;">
					<span style="width:22px;height:22px;border-radius:50%;background:${c[0]};color:${c[1]};font-size:9.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ini)}</span>
					<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.full_name)}</b>
						<span style="display:block;font-size:10.5px;color:#1d4ed8;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc((p.teams || []).join(", ") || __("No team"))}</span>
						<span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.user)}</span></span>
					${p.role ? `<span title="${esc(p.role)}" style="font-size:10px;font-weight:600;color:#475569;background:#f1f5f9;border-radius:999px;padding:1px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:92px;flex-shrink:0;">${esc(p.role)}</span>` : ""}
				</div>`;
			};

			let seq = 0;
			const method = "renewal_module.custom_module.page.opp_list_v3.opp_list_v3." + (kind === "team" ? "search_teams_for_access" : "search_people_for_access");
			const search = frappe.utils.debounce(() => {
				const q = ($in.val() || "").trim(), my = ++seq;
				frappe.call({ method, args: { txt: q } }).then((r) => {
					if (my !== seq) return;
					const res = r.message || [];
					$list.html(res.length ? res.map(kind === "team" ? teamRow : personRow).join("")
						: `<div style="padding:9px 10px;font-size:11.5px;color:#94a3b8;">${q ? __("No {0} matches “{1}”", [kind === "team" ? __("team") : __("person"), esc(q)]) : __("Nothing to show")}</div>`).show();
				});
			}, 250);
			$list.on("mouseenter", '.olv3-pick-it[data-off="0"]', (e) => $(e.currentTarget).css("background", "#eff6ff"))
				.on("mouseleave", ".olv3-pick-it", (e) => $(e.currentTarget).css("background", ""))
				.on("mousedown", ".olv3-pick-it", (e) => {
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
							<span class="olv3-mb-count" style="font-size:10.5px;background:#e2e8f0;color:#475569;border-radius:999px;padding:1px 7px;font-weight:600;">Loading…</span>
						</div>
						<button type="button" class="olv3-mb-close" style="background:none;border:none;color:#94a3b8;font-size:16px;line-height:1;cursor:pointer;padding:0 4px;" title="${__("Close")}">×</button>
					</div>
					<div class="olv3-mb-list" style="display:flex;flex-direction:column;gap:5px;max-height:180px;overflow-y:auto;">
						<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("Loading team members…")}</span>
					</div>
				</div>
			`).slideDown(150);

			$container.find(".olv3-mb-close").on("click", (e) => {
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
				$container.find(".olv3-mb-count").text(`${data.count || members.length} ${members.length === 1 ? __("member") : __("members")}`);
				if (!members.length) {
					$container.find(".olv3-mb-list").html(`<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("No members found in this team.")}</span>`);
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
				$container.find(".olv3-mb-list").html(html);
			});
		};

		const openTeamPanel = (teamName) => {
			const cur = teams.find((x) => x.team === teamName) || { team: teamName, read: 1, write: 0, share: 0 };
			$box.find(".olv3-ta-team-panel").html(`<div style="margin-top:8px;border:1.5px solid #2f4de0;background:#f8fafc;border-radius:12px;padding:12px;box-sizing:border-box;">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
					<b style="font-size:13px;color:#0f172a;">${__("Set access for {0}", [esc(teamName)])}</b>
					<span style="font-size:11px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px;font-weight:600;">${__("Team")}</span>
				</div>
				<div style="font-size:11.5px;color:#64748b;margin-bottom:10px;">${__("Tick what members of {0} can do on this deal. Their role can still limit it.", [esc(teamName)])}</div>
				
				<!-- Team members preview inside panel -->
				<div class="olv3-tp-members" style="margin-bottom:10px;background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;">
					<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
						<span style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.04em;">${__("Team Members")}</span>
						<span class="olv3-tp-members-count" style="font-size:10.5px;color:#64748b;">Loading…</span>
					</div>
					<div class="olv3-tp-members-list" style="display:flex;flex-direction:column;gap:4px;max-height:120px;overflow-y:auto;font-size:11.5px;color:#64748b;">
						${__("Loading…")}
					</div>
				</div>

				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", "View · always", "See it in lists and reports: name, customer, stage, amount", true, true)}
					${opt("read", "Read · always", "Open full details: items, prices, notes, files, history", true, true)}
					${opt("write", "Edit", "Change stage, amount, items, close date; add notes and files", !!cur.write, false)}
					${opt("share", "Share", "Share this deal with other people or teams", !!cur.share, false)}
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
					<button type="button" class="olv3-tp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="olv3-tp-save" data-team="${esc(teamName)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12px;font-weight:600;cursor:pointer;">${__("Save Permissions")}</button>
				</div>
			</div>`);

			frappe.call({
				method: API_TA + "get_team_members",
				args: { team: teamName },
			}).then((r) => {
				const data = r.message || { count: 0, members: [] };
				const members = data.members || [];
				const $p = $box.find(".olv3-ta-team-panel");
				$p.find(".olv3-tp-members-count").text(`${members.length} ${members.length === 1 ? __("person") : __("people")}`);
				if (!members.length) {
					$p.find(".olv3-tp-members-list").html(`<span style="color:#94a3b8;">${__("No members assigned to this team")}</span>`);
					return;
				}
				$p.find(".olv3-tp-members-list").html(members.map((m) => {
					const isLead = (m.role || "").toLowerCase().includes("lead");
					return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 0;">
						<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><b style="color:#0f172a;">${esc(m.name || m.user)}</b>${m.designation ? ` <span style="color:#64748b;">(${esc(m.designation)})</span>` : ""}</span>
						<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:${isLead ? "#dcfce7" : "#f1f5f9"};color:${isLead ? "#15803d" : "#64748b"};font-weight:600;flex-shrink:0;">${esc(m.role || "Member")}</span>
					</div>`;
				}).join(""));
			});
		};

		$box.off("change.olv3tpopt").on("change", ".olv3-ta-team-panel .olv3-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".olv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});

		$box.off("click.olv3tpcancel").on("click", ".olv3-tp-cancel", () => {
			$box.find(".olv3-ta-team-panel").empty();
			$box.find(".olv3-ta-team-find").hide().empty();
			if (vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length)) {
				this.renderTeamAccess(doc);
			}
		});

		$box.off("click.olv3tpsave").on("click", ".olv3-tp-save", (e) => {
			const tName = $(e.currentTarget).attr("data-team");
			const w = $box.find('.olv3-ta-team-panel input[data-k="write"]').is(":checked") ? 1 : 0;
			const s = $box.find('.olv3-ta-team-panel input[data-k="share"]').is(":checked") ? 1 : 0;

			const existing = teams.find((x) => x.team === tName);
			if (existing) {
				existing.read = 1;
				existing.write = w;
				existing.share = s;
			} else {
				teams.push({ team: tName, read: 1, write: w, share: s });
			}
			$box.find(".olv3-ta-team-panel").empty();
			saveVis("Team", teams);
		});

		$box.off("click.olv3teamchip").on("click", ".olv3-ta-team-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".olv3-ta-team-x, .olv3-ta-team-eye").length) return;
			const t = $(e.currentTarget).attr("data-team");
			openTeamPanel(t);
		});

		$box.off("click.olv3teameye").on("click", ".olv3-ta-team-eye", (e) => {
			e.stopPropagation();
			const t = $(e.currentTarget).attr("data-team") || $(e.currentTarget).closest(".olv3-ta-team-chip").attr("data-team");
			showTeamMembersBox($box.find(".olv3-ta-vis-members-box"), t);
		});

		const pickTeam = (cb) => inlinePicker($box.find(".olv3-ta-team-find"), { kind: "team", exclude: teams.map((x) => x.team), onPick: cb });

		$box.find(".olv3-ta-seg-btn").on("click", (e) => {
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
					$box.find(".olv3-ta-teams-wrap").show();
					$box.find(".olv3-ta-seg-btn").removeClass("active").css({ background: "transparent", color: "#64748b", border: "1px solid transparent", "font-weight": "500" });
					$(e.currentTarget).addClass("active").css({ background: "#fff", color: "#1e40af", border: "1px solid #e2e8f0", "box-shadow": "0 1px 2px rgba(0,0,0,0.05)", "font-weight": "600" });
					$box.find(".olv3-ta-vis-hint").text(VIS_HINT["Team"]);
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
				frappe.confirm(__("Make this opportunity <b>Global</b>? Everyone whose role allows Opportunity will see it."), () => saveVis("Global", teams));
				return;
			}
			saveVis(v, teams);
		});

		$box.off("click.olv3addteam").on("click", ".olv3-ta-add-team", () => {
			pickTeam((t) => {
				let existing = teams.find((x) => x.team === t);
				if (!existing) {
					existing = { team: t, read: 1, write: 0, share: 0 };
					teams.push(existing);
				}
				openTeamPanel(t);
			});
		});

		$box.off("click.olv3teamx").on("click", ".olv3-ta-team-x", (e) => {
			e.stopPropagation();
			const tName = $(e.currentTarget).closest(".olv3-ta-team-chip").attr("data-team");
			const left = teams.filter((x) => x.team !== tName);
			if (!left.length) { frappe.msgprint(__("Team needs at least one team. Choose Private or Global instead.")); return; }
			$box.find(".olv3-ta-team-panel").empty();
			saveVis("Team", left);
		});
		$box.find(".olv3-ta-chip-close").on("click", function (e) {
			e.stopPropagation();
			$(this).closest("span").fadeOut(200);
		});
		$box.find(".olv3-btn-reassign").on("click", () => {
			this.openReassignModal(doc);
		});


		// Shared with: real shares, inline add / change (no popup)
		const $shared = $box.find(".olv3-ta-shared");
		$box.find(".olv3-ta-body").after('<div class="olv3-ta-share-panel"></div>');
		const $panel = $box.find(".olv3-ta-share-panel");
		let shares = [];
		const canTxt = (s) => ["View", "Read"].concat(s.write ? ["Edit"] : [], s.share ? ["Share"] : []).join(", ") + (flt(s.credit) ? ` · ${flt(s.credit)}%` : "");
		const drawShares = (list) => {
			shares = list || [];
			$shared.html(`${shares.filter((s) => !s.presales).map((s) => `<span class="olv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.user)} · ${canManageAccess ? 'click to change' : 'shared user'}" style="display:inline-flex;align-items:center;gap:5px;background:#fef3c7;color:#b45309;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? 'pointer' : 'default'};">${esc(s.name)} · ${canTxt(s)}${canManageAccess ? `<button type="button" class="olv3-ta-share-x" title="Stop sharing" style="width:14px;height:14px;border-radius:50%;background:#fde68a;color:#b45309;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("")}
				${canManageAccess ? `<button type="button" class="olv3-ta-btn-add-person" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ Add person</button>
				<div class="olv3-ta-share-find" style="display:none;width:100%;"></div>` : ""}`);
			const ps = shares.filter((s) => s.presales);
			$box.find(".olv3-ta-presales").html(ps.length ? ps.map((s) => `<span class="olv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.role)} · ${canManageAccess ? 'click to change' : 'pre-sales user'}" style="display:inline-flex;align-items:center;gap:6px;background:#f3e8ff;color:#7c3aed;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? 'pointer' : 'default'};">${esc(s.name)} · ${canTxt(s)}${canManageAccess ? `<button type="button" class="olv3-ta-share-x" title="Stop sharing" style="width:14px;height:14px;border-radius:50%;background:#e9d5ff;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("") : '<span style="color:#94a3b8;">—</span>');
		};
		const openPanel = (user, label) => {
			const cur = shares.find((s) => s.user === user);
			const nm = cur ? cur.name : (label || frappe.user.full_name(user) || user);
			$panel.html(`<div style="margin-top:12px;border:1.5px solid #2f4de0;border-radius:12px;padding:12px;">
				<b style="font-size:13px;color:#0f172a;">${cur ? __("Change access for {0}", [esc(nm)]) : __("Share with {0}", [esc(nm)])}</b>
				<div style="font-size:11.5px;color:#64748b;margin:2px 0 10px;">${__("Tick what {0} can do on this deal. Their role can still limit it.", [esc(nm)])}</div>
				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", "View · always", "See it in lists and reports: name, customer, stage, amount", true, true)}
					${opt("read", "Read · always", "Open full details: items, prices, notes, files, history", true, true)}
					${opt("write", "Edit", "Change stage, amount, items, close date; add notes and files", cur ? !!cur.write : false, false)}
					${opt("share", "Share", "Share this deal with other people or teams", cur ? !!cur.share : false, false)}
					
					<div style="display:flex;align-items:center;gap:10px;padding:9px 11px;border:1px solid #e2e8f0;border-radius:999px;">
						<span style="flex:1;min-width:0;"><b style="font-size:12.5px;color:#0f172a;">${__("Sales team credit")}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${__("Their share of this deal. It comes from the owner's share. 0 = access only.")}</span></span>
						<input type="number" class="olv3-sp-pct" min="0" max="100" step="5" value="${cur ? flt(cur.credit) : 50}" style="width:64px;height:30px;border:1px solid #cbd5e1;border-radius:7px;padding:0 6px;font-size:13px;text-align:right;"><b style="font-size:12.5px;color:#334155;">%</b>
					</div>

				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
					<button type="button" class="olv3-sp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12.5px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="olv3-sp-save" data-user="${esc(user)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12.5px;font-weight:600;cursor:pointer;">${cur ? __("Save") : __("Share")}</button>
				</div></div>`);
		};


		$shared.on("click", ".olv3-ta-btn-add-person", () => {
			inlinePicker($shared.find(".olv3-ta-share-find"), { kind: "person", onPick: (u, label) => openPanel(u, label) });
		});


		$box.off("click.olv3chip").on("click.olv3chip", ".olv3-ta-share-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".olv3-ta-share-x").length) return;
			openPanel($(e.currentTarget).attr("data-user"));
		});
		$box.off("click.olv3x").on("click.olv3x", ".olv3-ta-share-x", (e) => {
			e.stopPropagation();
			const user = $(e.currentTarget).closest(".olv3-ta-share-chip").attr("data-user");
			frappe.call({ method: API_TA + "unshare_opportunity", args: { name: doc.name, user } }).then((r) => {
				$panel.empty();
				drawShares(r.message);
				frappe.show_alert({ message: __("Removed"), indicator: "orange" });
			});
		});
		$panel.on("change", ".olv3-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".olv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});
		$panel.on("click", ".olv3-sp-cancel", () => {
			$panel.empty();
			$shared.find(".olv3-ta-share-find").hide().empty();
		});
		$panel.on("click", ".olv3-sp-save", (e) => {
			const user = $(e.currentTarget).attr("data-user");
			const k = (key) => ($panel.find(`input[data-k="${key}"]`).is(":checked") ? 1 : 0);
			frappe.call({ method: API_TA + "share_opportunity", args: { name: doc.name, user, write: k("write"), share: k("share"), credit: $panel.find(".olv3-sp-pct").val() || 0 } })
				.then((r) => {
					$panel.empty();
					drawShares(r.message);
					frappe.show_alert({ message: __("Saved"), indicator: "green" });
				});
		});
		frappe.call({ method: API_TA + "get_opportunity_shares", args: { name: doc.name } }).then((r) => drawShares(r.message));
		
		
		// Reports to, Sales team, Customer team, Brand: real data
		const dash = '<span style="color:#94a3b8;">—</span>';
		frappe.call({ method: API_TA + "get_team_access", args: { name: doc.name } }).then((r) => {
			const m = r.message || {};
			$box.find(".olv3-ta-reports").html((m.reports_to || []).length ? m.reports_to.map((n) => esc(n)).join(" → ") : dash);

			// Sales team row: owner's team with member preview + credit split
			const ownerTeams = m.owner_teams || [];
			if (ownerTeams.length) {
				const badges = ownerTeams.map((t) => `
					<span class="olv3-ta-sales-team-btn" data-team="${esc(t.name)}" title="${__("Click to view members of {0}", [esc(t.label || t.name)])}" style="display:inline-flex;align-items:center;gap:5px;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t.label || t.name)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#bae6fd;color:#0284c7;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				const splitInfo = (m.sales_team || []).length ? `<span style="color:#64748b;font-size:11.5px;margin-left:4px;">(${m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(", ")})</span>` : "";
				$box.find(".olv3-ta-sales").html(`<div style="display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px;">${badges}${splitInfo}</div>`);
			} else if ((m.sales_team || []).length) {
				$box.find(".olv3-ta-sales").html(m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(" · "));
			} else {
				$box.find(".olv3-ta-sales").html(dash);
			}

			// Customer team row
			const custTeams = m.customer_teams || [];
			if (custTeams.length) {
				const custBadges = custTeams.map((t) => `
					<span class="olv3-ta-cust-team-btn" data-team="${esc(t)}" title="${__("Click to view members of {0}", [esc(t)])}" style="display:inline-flex;align-items:center;gap:5px;background:#d1fae5;color:#047857;border:1px solid #a7f3d0;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#a7f3d0;color:#047857;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				$box.find(".olv3-ta-cust").html(`<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${custBadges}</div><span style="font-size:11px;color:#64748b;line-height:1.35;">${__("Teams set on this customer")}</span>`);
			} else {
				$box.find(".olv3-ta-cust").html(dash);
			}

			$box.find(".olv3-ta-brand").html((m.brands || []).length
				? m.brands.map((b) => `<span style="background:#ffedd5;color:#c2410c;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;">${esc(b.brand)}</span>${b.head ? `<span style="color:#64748b;font-size:12px;">head: <b style="color:#0f172a;font-weight:700;">${esc(b.head)}</b></span>` : ""}`).join("")
				: dash);
		});

		$box.off("click.olv3salesview").on("click", ".olv3-ta-sales-team-btn", (e) => {
			const teamName = $(e.currentTarget).attr("data-team");
			showTeamMembersBox($box.find(".olv3-ta-sales-members-box"), teamName);
		});
		$box.off("click.olv3custview").on("click", ".olv3-ta-cust-team-btn", (e) => {
			const teamName = $(e.currentTarget).attr("data-team");
			showTeamMembersBox($box.find(".olv3-ta-cust-members-box"), teamName);
		});

		// Footer: who can see this deal (access engine)
		let seeData = null;
		const WHY = { "Own record": __("Owner"), "Their people": __("Manager"), "Team": __("Team"), "Global or shared": __("Global / shared"), "System Manager": __("Admin"), "Access engine": __("Role") };
		const WHY_C = { "Own record": ["#fce7f3", "#db2777"], "Their people": ["#e0e7ff", "#3730a3"], "Team": ["#dbeafe", "#1d4ed8"], "Global or shared": ["#dcfce7", "#15803d"], "System Manager": ["#fee2e2", "#b91c1c"] };
		const drawSeeList = () => {
			const cols = "display:grid;grid-template-columns:minmax(0,1fr) 92px 70px;gap:6px;";
			$box.find(".olv3-ta-seelist").html(`<div style="margin-top:10px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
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
			$box.find(".olv3-ta-count").css("color", "#475569").html(`<b style="color:#0f172a;font-weight:700;">${seeData.count} ${seeData.count === 1 ? __("person") : __("people")}</b> ${__("can see this deal")}`);
		});
		$box.find(".olv3-ta-view-list").on("click", (e) => {
			e.preventDefault();
			if (!seeData) return;
			const $l = $box.find(".olv3-ta-seelist"), $a = $(e.currentTarget);
			if ($l.is(":visible")) { $l.hide(); $a.text(__("View list →")); return; }
			drawSeeList(); $l.show(); $a.text(__("Hide ↑"));
		});
	}

	openReassignModal(doc) {
		const esc = frappe.utils.escape_html;
		const oppId = doc.name || "OPP-00212";
		const cust = doc.customer_name || doc.party_name || "Greenpark Hotels and Resorts Limited";
		const brand = (doc.items && doc.items.find((x) => x.brand) && doc.items.find((x) => x.brand).brand) || "Fortinet";
		const subject = (doc.custom_subject || doc.subject || (doc.title && doc.title !== doc.customer_name && doc.title !== doc.party_name ? doc.title : "") || "Firewall refresh").trim();
		const ownerUid = doc.opportunity_owner || doc.owner || "";
		let currentOwner = (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "";
		if (currentOwner === "You" || currentOwner === __("You")) {
			currentOwner = (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "";
		}

		$(".olv3-reassign-ov").remove();

		const $ov = $(`
			<div class="olv3-ov olv3-reassign-ov" style="position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,0.48);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;">
				<div class="olv3-reassign-dialog" style="background:#fff;width:540px;max-width:100%;border-radius:14px;box-shadow:0 20px 40px rgba(15,23,42,0.2);padding:24px;position:relative;animation:olv3FadeIn 0.2s ease-out;box-sizing:border-box;">
					<!-- Header -->
					<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;">
						<div>
							<h3 style="font-size:17.5px;font-weight:700;color:#0f172a;margin:0 0 4px;">Reassign ${esc(oppId)}</h3>
							<div style="font-size:12.5px;color:#64748b;font-weight:500;">
								${esc(cust)} · ${esc(brand)} · ${esc(subject)}
							</div>
						</div>
						<button type="button" class="olv3-reassign-close" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;display:flex;align-items:center;justify-content:center;font-size:16px;cursor:pointer;padding:0;transition:all 0.15s;" title="Close">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
						</button>
					</div>

					<!-- From -> To Row -->
					<div style="display:grid;grid-template-columns:1fr 24px 1.25fr;align-items:center;gap:8px;margin-bottom:12px;">
						<div>
							<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">From</label>
							<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:6px;min-height:40px;box-sizing:border-box;">
								<b style="font-size:13px;color:#0f172a;white-space:nowrap;">${esc(currentOwner)}</b>
								<span style="font-size:11.5px;color:#64748b;white-space:nowrap;">${esc(ownerUid)}</span>
							</div>
						</div>
						<div style="text-align:center;padding-top:20px;color:#94a3b8;font-size:16px;font-weight:600;">→</div>
						<div>
							<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">To</label>
															<div class="olv3-reassign-to-wrap"></div>
						</div>
					</div>

					<!-- New Team Row -->
					<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:16px;">
						<span style="color:#64748b;">New team</span>
						<span id="olv3-reassign-team-chip" style="background:#eff6ff;color:#2563eb;font-weight:700;font-size:12px;padding:2px 10px;border-radius:999px;">—</span>
						<span style="color:#64748b;">from the new owner</span>
					</div>

					<!-- Keep Access Notice Box -->
					<div style="background:#fffdf0;border:1px solid #fef08a;border-radius:10px;padding:12px 14px;display:flex;align-items:flex-start;gap:10px;margin-bottom:16px;">
						<input type="checkbox" id="olv3-reassign-keep-chk" checked style="width:16px;height:16px;accent-color:#2563eb;cursor:pointer;margin-top:2px;">
						<label for="olv3-reassign-keep-chk" style="margin:0;cursor:pointer;">
							<b style="display:block;font-size:13px;color:#78350f;font-weight:700;">Keep ${esc(currentOwner)}'s access</b>
							<span style="display:block;font-size:11.5px;color:#92400e;margin-top:2px;line-height:1.35;">Only for this opportunity. They'll be added under "Shared with".</span>
						</label>
					</div>

					<!-- Reason Row -->
					<div style="margin-bottom:16px;">
						<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">Reason</label>
						<div style="position:relative;">
							<select id="olv3-reassign-reason-select" style="width:100%;height:38px;border:1px solid #cbd5e1;border-radius:8px;padding:0 30px 0 12px;font-size:13px;color:#0f172a;background:#fff;appearance:none;cursor:pointer;outline:none;">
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
							<div id="olv3-gets-access-list" style="display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#166534;font-weight:500;">
								<span style="color:#64748b">Pick a person</span>
							</div>
						</div>

						<!-- Loses Access -->
						<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:12px 14px;">
							<div style="font-size:11px;font-weight:700;color:#b91c1c;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">LOSES ACCESS</div>
							<div id="olv3-loses-access-val" style="font-size:12.5px;color:#64748b;">
								Nobody
							</div>
						</div>
					</div>

					<!-- Footer Actions -->
					<div style="border-top:1px solid #f1f5f9;padding-top:16px;display:flex;align-items:center;justify-content:flex-end;gap:10px;">
						<button type="button" class="olv3-reassign-cancel-btn" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:8px 18px;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
						<button type="button" class="olv3-reassign-submit-btn" style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:8px 22px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 1px 2px rgba(37,99,235,0.2);">Reassign</button>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => {
			$ov.remove();
			$(document).off("keydown.olv3reassign");
		};

		// Event listeners inside modal
		$ov.find(".olv3-reassign-close, .olv3-reassign-cancel-btn").on("click", close);
		$ov.on("click", (e) => {
			if ($(e.target).hasClass("olv3-reassign-ov")) close();
		});
		$(document).off("keydown.olv3reassign").on("keydown.olv3reassign", (e) => {
			if (e.key === "Escape") close();
		});

				// ---- Live: pick a person, preview access, save ----
		const API = "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.";
		const keep = () => $ov.find("#olv3-reassign-keep-chk").is(":checked");
		const loadPreview = () => {
			const to = toCtl.get_value();
			if (!to) {
				$ov.find("#olv3-reassign-team-chip").text("—");
				$ov.find("#olv3-gets-access-list").html(`<span style="color:#64748b">${__("Pick a person")}</span>`);
				$ov.find("#olv3-loses-access-val").text(__("Nobody"));
				return;
			}
			frappe.call({ method: API + "preview_reassign", args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0 } }).then((r) => {
				if (toCtl.get_value() !== to) return;
				const p = r.message || {};
				$ov.find("#olv3-reassign-team-chip").text((p.teams || []).join(", ") || __("No team"));
				$ov.find("#olv3-gets-access-list").html((p.gets || []).length
					? p.gets.map((n) => `<div class="olv3-ga-item">✓ ${esc(n)}</div>`).join("")
					: `<span style="color:#64748b">${__("Nobody new")}</span>`);
				$ov.find("#olv3-loses-access-val").html((p.loses || []).length
					? p.loses.map((n) => `<div style="color:#b91c1c;font-weight:600">✕ ${esc(n)}</div>`).join("")
					: __("Nobody"));
			});
		};
		const toCtl = frappe.ui.form.make_control({
			parent: $ov.find(".olv3-reassign-to-wrap"),
			df: {
				fieldtype: "Link", fieldname: "to_user", options: "User", placeholder: __("Search a person…"),
				get_query: () => ({ filters: { enabled: 1, user_type: "System User" } }),
				change: () => loadPreview(),
			},
			render_input: true,
		});
		if (toCtl && toCtl.refresh) toCtl.refresh();
		$ov.find("#olv3-reassign-keep-chk").on("change", loadPreview);

		$ov.find(".olv3-reassign-submit-btn").on("click", () => {
			const to = toCtl.get_value();
			if (!to) { frappe.show_alert({ message: __("Pick a person"), indicator: "orange" }); return; }
			const $btn = $ov.find(".olv3-reassign-submit-btn").prop("disabled", true).text(__("Reassigning…"));
			frappe.call({
				method: API + "reassign_opportunity",
				args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0, reason: $ov.find("#olv3-reassign-reason-select").val() },
			}).then((r) => {
				const m = r.message || {};
				doc.owner = m.owner;
				doc.opportunity_owner = m.owner;
				if (this.doc && this.doc.name === doc.name) {
					this.doc.owner = m.owner;
					this.doc.opportunity_owner = m.owner;
				}
				this.$content.find("#olv3-hero .olv3-hero-owner-val").text(m.owner_name);
				this.renderTeamAccess(doc);
				close();
				frappe.show_alert({ message: __("Reassigned to {0}", [m.owner_name]), indicator: "green" });
			}).catch(() => {}).then(() => $btn.prop("disabled", false).text(__("Reassign")));
		});
	}


	async renderSideRest(doc) {
		const esc = frappe.utils.escape_html, F = OLV3_FIELDS;
		const $box = this.$content.find("#olv3-side-rest");
		const items = doc.items || [];
		const ren = doc.opportunity_from === "Customer" ? await this.loadRenewals().catch(() => []) : [];
		const lakh = (v) => (v >= 1e5 ? "₹" + (v / 1e5).toFixed(2) + "L" : format_currency(v, doc.currency));

		// ---- Security Stack: what the customer has today (active renewals)
		const owned = [];
		ren.forEach((r) => { if (r.item_name && !owned.some((o) => o.n === r.item_name)) owned.push({ n: r.item_name, b: r.brand, g: r.item_group }); });
		const stackHtml = owned.length
			? owned.slice(0, 10).map((o) => { const c = this.brandColor(o.b); return `<span style="background:${c[0]};color:${c[1]}" title="${esc(o.n)}" data-full-text="${esc(o.n)}"><i style="background:${c[1]}"></i>${esc(o.n)}</span>`; }).join("")
			: `<span style="background:#f1f3f9;color:#6b7190">No active renewals</span>`;

		// Dynamic cross-sell opportunities from all system item groups
		const allGroups = await this.loadItemGroups().catch(() => []);
		const ownedGroupNames = new Set(
			ren.map((r) => (r.item_group || "").trim().toLowerCase())
				.concat(items.map((r) => (r.item_group || "").trim().toLowerCase()))
				.filter(Boolean)
		);
		const cross = allGroups.filter((g) => {
			const gn = (g.name || "").trim().toLowerCase();
			if (!gn || gn === "all item groups" || gn === "others") return false;
			return !ownedGroupNames.has(gn);
		});

		const initialLimit = 5;
		const crossHtml = cross.length
			? `
				<div class="olv3-xs-search-wrap" style="${cross.length > initialLimit ? '' : 'display:none;'}">
					<input class="olv3-xs-search-input" placeholder="Search from ${cross.length} available groups..." aria-label="Search cross-sell groups">
				</div>
				<div class="olv3-xs-list">
					${cross.map((g, idx) => {
				const badge = this.groupBadge(g.name);
				const isHidden = idx >= initialLimit ? 'olv3-xs-hidden' : '';
				return `<div class="olv3-xs ${isHidden}" data-cross-item="${esc(g.name.toLowerCase())}" title="${esc(g.name)}" data-full-text="${esc(g.name)}">
							<span class="g">${esc(badge)}</span>
							<b>${esc(g.name)}</b>
							${g.item_count ? `<span style="font-size:10px;color:#8a90ad;margin-right:2px;flex-shrink:0">${g.item_count} items</span>` : ''}
							<button data-cross="${esc(g.name)}" title="Add ${esc(g.name)}">+ Add</button>
						</div>`;
			}).join("")}
				</div>
				${cross.length > initialLimit ? `
					<div class="olv3-xs-more-btn" data-expanded="0">+ View all (${cross.length - initialLimit} more)</div>
				` : ''}
			`
			: `<div class="sub" style="color:#8a90ad;font-size:11px">Customer already covers all item groups.</div>`;

		// ---- Competition
		const comps = (doc.competitors || []).map((c) => c.competitor).filter(Boolean);
		const threat = !comps.length ? null : comps.length === 1 ? ["Medium Risk", "#fff1d6", "#92400e"] : ["High Risk", "#ffe4e6", "#be123c"];
		const notes = (doc[F.compNotes] || "").trim();
		const wins = (doc[F.winFactors] || "").split("\n").map((s) => s.trim()).filter(Boolean);
		const compHtml = comps.length ? comps.map((c, i) => {
			const col = this.brandColor(c);
			return `<div class="olv3-comp"><span class="lg" style="background:${col[0]};color:${col[1]}">${esc(c[0].toUpperCase())}</span>
				<span style="flex-grow:1"><span style="display:block;font-size:10px;color:#6b7190">${i ? "Competitor" : "Primary competitor"}</span><b>${esc(c)}</b></span>
				${i === 0 ? `<span style="background:${threat[1]};color:${threat[2]};border-radius:5px;padding:1px 7px;font-size:10px;font-weight:700">${threat[0]}</span>` : ""}</div>`;
		}).join("") : `<div class="sub" style="color:#8a90ad;font-size:11px;margin-top:4px">No competitor recorded.</div>`;

		// ---- Renewal & growth
		const current = items.reduce((t, r) => t + (r.amount || 0), 0);
		const annual = ren.reduce((t, r) => t + (r.amount || 0), 0);
		const upsell = items.filter((r) => ["Additional", "Upgrade"].includes(r[F.itemType])).reduce((t, r) => t + (r.amount || 0), 0);

		$box.html(`
			<div class="olv3-card">
				<div class="olv3-head" style="margin-bottom:0"><b>Security Stack</b><span class="olv3-link" data-act="renewals">View</span></div>
				<div class="olv3-sec" style="margin-top:8px">Current Products</div>
				<div class="olv3-sk">${stackHtml}</div>
				<div class="olv3-sec" style="display:flex;justify-content:space-between;align-items:center">
					<span>Cross-sell Opportunities</span>
					<span style="font-size:10px;color:#8a90ad;font-weight:600">${cross.length} available</span>
				</div>
				${crossHtml}
			</div>
			<div class="olv3-card">
				<div class="olv3-head" style="margin-bottom:0"><b>Competition</b></div>
				${compHtml}
				${notes ? `<div class="olv3-sec">Competitive Notes</div><div style="font-size:11px;color:#4b5270">${esc(notes)}</div>` : ""}
				${wins.length ? `<div class="olv3-sec">Win Factors</div>${wins.map((w) => `<div class="olv3-win"><i>✓</i>${esc(w)}</div>`).join("")}` : ""}
			</div>
			<div class="olv3-card">
				<div class="olv3-head"><b>Renewal &amp; Growth Opportunity</b><span class="olv3-link" data-act="renewals">View Details</span></div>
				<div class="olv3-gr">
					<div><b style="color:#2f4de0">${esc(lakh(current))}</b><div class="l">Current Deal</div></div>
					<div><b style="color:#047857">${esc(lakh(annual))}</b><div class="l">Annual Renewal</div></div>
					<div><b style="color:#c2410c">${esc(lakh(upsell))}</b><div class="l">Upsell Potential</div></div>
				</div>
			</div>
			<div class="olv3-card olv3-contacts-card qlv3-contacts-card" id="olv3-contacts-card"></div>
			<div class="olv3-card olv3-addresses-card qlv3-addresses-card" id="olv3-addresses-card"></div>`);

		$box.find('[data-act="renewals"]').on("click", () => {
			const cust = doc.opportunity_from === "Customer" ? (doc.customer_name || doc.party_name) : "";
			if (cust) {
				frappe.route_options = { customer: cust, customer_name: cust, search: cust };
			}
			frappe.set_route("renewals");
		});

		$box.find(".olv3-xs-more-btn").on("click", (e) => {
			const $btn = $(e.currentTarget);
			const isExp = $btn.attr("data-expanded") === "1";
			if (isExp) {
				$box.find(".olv3-xs-list .olv3-xs").each((idx, el) => {
					if (idx >= initialLimit) $(el).addClass("olv3-xs-hidden");
				});
				$btn.attr("data-expanded", "0").text(`+ View all (${cross.length - initialLimit} more)`);
			} else {
				$box.find(".olv3-xs-list .olv3-xs").removeClass("olv3-xs-hidden");
				$btn.attr("data-expanded", "1").text("▲ Show less");
			}
		});

		$box.find(".olv3-xs-search-input").on("input", (e) => {
			const q = $(e.currentTarget).val().trim().toLowerCase();
			const $moreBtn = $box.find(".olv3-xs-more-btn");
			if (q) {
				$moreBtn.hide();
				$box.find(".olv3-xs-list .olv3-xs").each((_, el) => {
					const name = $(el).data("cross-item") || "";
					$(el).toggleClass("olv3-xs-hidden", !name.includes(q));
				});
			} else {
				$moreBtn.show();
				const isExp = $moreBtn.attr("data-expanded") === "1";
				$box.find(".olv3-xs-list .olv3-xs").each((idx, el) => {
					$(el).toggleClass("olv3-xs-hidden", !isExp && idx >= initialLimit);
				});
			}
		});

		$box.find("[data-cross]").on("click", async (e) => {
			const groupName = $(e.currentTarget).data("cross");
			await this.openPicker("New", null, { group: groupName });
		});

		// Contacts Card
		this.renderDetailContacts(doc);

		// Addresses Card
		this.renderDetailAddresses(doc, $box);

	}

	escapeAttr(str) {
		return String(str || "").replace(/"/g, "&quot;").replace(/'/g, "&#39;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}

	_formatAddressDisplay(raw) {
		if (!raw) return "";
		const lines = String(raw)
			.replace(/&lt;br\s*\/?&gt;/gi, "\n")
			.replace(/<br\s*\/?>/gi, "\n")
			.replace(/\r\n/g, "\n")
			.split("\n")
			.map(l => l.trim())
			.filter(l => l && !/^GSTIN/i.test(l) && !/^Tax ID/i.test(l) && !/^Email/i.test(l));
		return lines.map(frappe.utils.escape_html).join(", ");
	}

	/* ==========================================================================
	   Detail View Contacts Management (Selected Contacts, Primary, Add, Remove)
	   ========================================================================== */
	renderDetailContacts(doc) {
		const esc = (s) => frappe.utils.escape_html(String(s || ""));
		const $wrap = this.$content.find(".olv3-wrap");
		const $contactsCard = $wrap.find("#olv3-contacts-card, #qlv3-contacts-card");
		if (!$contactsCard.length) return;

		const cust = doc.customer_name || doc.party_name || "Customer";
		const custInfo = doc._customer_info || {};
		const rawContacts = (doc._contacts && doc._contacts.length) ? doc._contacts : (doc.contact_list || []);
		const contacts = rawContacts.map((c) => {
			const uName = c.user_name || c.docname || c.name || "";
			const cName = c.full_name || (uName ? uName.split("-")[0].trim() : "Contact");
			return {
				name: uName,
				docname: uName,
				user_name: uName,
				full_name: cName,
				email: c.email_id || c.email || "",
				phone: c.mobile_no || c.phone || "",
				designation: c.designation || "Contact",
				is_primary: Boolean(c.is_primary || c.poc),
				poc: (c.is_primary || c.poc) ? 1 : 0
			};
		});
		const canEditContacts = doc.docstatus !== 2 && this.canWrite(doc);

		// Header customer info bar (preserving existing styling)
		const custInfoBarHtml = (custInfo.customer_group || custInfo.territory || custInfo.gstin || custInfo.tax_id) ? `
			<div class="olv3-cust-info-bar qlv3-cust-info-bar">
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
				const linkUrl = (c.docname || c.name) ? `/app/contact/${encodeURIComponent(c.docname || c.name)}` : null;

				contactsHtml += `
					<div class="olv3-contact-row qlv3-contact-row ${c.is_primary ? 'primary' : ''}" data-idx="${i}" data-docname="${esc(c.docname || c.name || '')}">
						<div class="olv3-contact-avatar qlv3-contact-avatar" style="${c.is_primary ? 'background:#dbeafe;color:#1e40af;' : ''}">${cIni}</div>
						<div class="olv3-contact-info qlv3-contact-info">
							<div class="olv3-contact-name-line qlv3-contact-name-line">
								${linkUrl ? `<a href="${linkUrl}" class="olv3-contact-name qlv3-contact-name" style="text-decoration:none;" title="Open Contact ${esc(cName)}">${esc(cName)}</a>` : `<span class="olv3-contact-name qlv3-contact-name">${esc(cName)}</span>`}
								${c.is_primary ? `<span class="olv3-pill qlv3-pill" style="background:#2563eb;color:#fff;font-size:9px;padding:1px 5px;font-weight:700;">PRIMARY</span>` : ""}
							</div>
							${c.email ? `
								<div style="font-size:11.5px;color:#2563eb;margin-top:2px;display:flex;align-items:center;gap:4px;">
									<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(c.email)}</span>
									<button class="olv3-copy-contact-btn qlv3-copy-contact-btn" data-copy="${esc(c.email)}" title="Copy email" style="border:none;background:transparent;cursor:pointer;color:#94a3b8;padding:0 2px;display:inline-flex;align-items:center;"><i class="ti ti-copy" style="font-size:12px;"></i></button>
								</div>
							` : ""}
							<div class="olv3-contact-meta qlv3-contact-meta" style="display:flex;align-items:center;gap:4px;">
								<span>${esc(c.phone || "—")} · ${esc(c.designation || "Contact")}</span>
								${c.phone ? `<button class="olv3-copy-contact-btn qlv3-copy-contact-btn" data-copy="${esc(c.phone)}" title="Copy mobile" style="border:none;background:transparent;cursor:pointer;color:#94a3b8;padding:0 2px;display:inline-flex;align-items:center;"><i class="ti ti-copy" style="font-size:12px;"></i></button>` : ""}
							</div>
						</div>
						<div style="display:flex;align-items:center;gap:6px;margin-left:auto;flex-shrink:0;">
							${(!c.is_primary && canEditContacts) ? `
								<button class="olv3-btn-subtle qlv3-btn-subtle olv3-set-primary-contact qlv3-set-primary-contact" data-ci="${i}" style="font-size:11px;padding:3px 8px;cursor:pointer;" title="Set as primary contact">
									<i class="ti ti-star" style="font-size:12px;margin-right:2px;"></i> Set Primary
								</button>
								<button class="olv3-btn-subtle qlv3-btn-subtle olv3-remove-contact qlv3-remove-contact" data-ci="${i}" style="font-size:11px;padding:3px 6px;color:#dc2626;cursor:pointer;" title="Remove contact">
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
					<div>No contacts linked to this opportunity.</div>
					${canEditContacts ? `
					<button class="olv3-btn-subtle qlv3-btn-subtle" id="olv3-add-contact-empty-btn" style="margin-top:8px;font-size:11.5px;cursor:pointer;">
						<i class="ti ti-plus" style="margin-right:3px;"></i> Add Contact
					</button>
					` : ""}
				</div>
			`;
		}

		$contactsCard.html(`
			<div class="olv3-sec-head qlv3-sec-head" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
				<div style="display:flex;align-items:center;gap:6px;">
					<h3 class="olv3-sec-title qlv3-sec-title" style="margin:0;font-size:14px;font-weight:700;color:var(--ink);">Contacts</h3>
					<span style="font-size:11px;font-weight:700;background:#e2e8f0;color:#475569;border-radius:999px;padding:1px 6px;">${contacts.length}</span>
				</div>
				${canEditContacts ? `
				<button class="olv3-btn-subtle qlv3-btn-subtle" id="olv3-add-contact-btn" style="font-size:11.5px;cursor:pointer;">
					<i class="ti ti-plus" style="margin-right:3px;"></i> Add Contact
				</button>
				` : ""}
			</div>
			${custInfoBarHtml}
			<div class="olv3-contacts-list qlv3-contacts-list">${contactsHtml}</div>
		`);

		// Bind events
		// 1. Add contact button
		$contactsCard.find("#olv3-add-contact-btn, #olv3-add-contact-empty-btn, #qlv3-add-contact-btn, #qlv3-add-contact-empty-btn").on("click", (e) => {
			e.preventDefault();
			this.openDetailContactPicker(cust, doc);
		});

		// 2. Set primary contact
		$contactsCard.find(".olv3-set-primary-contact, .qlv3-set-primary-contact").on("click", async (e) => {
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
		$contactsCard.find(".olv3-remove-contact, .qlv3-remove-contact").on("click", (e) => {
			e.preventDefault();
			const ci = parseInt($(e.currentTarget).data("ci"), 10);
			if (isNaN(ci) || !contacts[ci]) return;
			const targetName = contacts[ci].full_name || contacts[ci].name || "this contact";

			frappe.confirm(__("Are you sure you want to remove contact <b>{0}</b> from this opportunity?", [frappe.utils.escape_html(targetName)]), async () => {
				contacts.splice(ci, 1);
				if (contacts.length && !contacts.some(c => c.is_primary)) {
					contacts[0].is_primary = true;
					contacts[0].poc = 1;
				}
				await this.saveDetailContacts(doc, contacts);
			});
		});

		// 4. Copy email / phone buttons
		$contactsCard.find(".olv3-copy-contact-btn, .qlv3-copy-contact-btn").on("click", function (e) {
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
			frappe.msgprint(__("You do not have write permission for this opportunity."));
			return;
		}
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.save_opportunity_contacts",
				args: {
					name: doc.name,
					contacts: JSON.stringify(contacts || [])
				}
			});
			if (res && res.message) {
				me.doc = res.message;
				doc._contacts = res.message._contacts || [];
				doc.contact_list = res.message.contact_list || [];
				doc.contact_person = res.message.contact_person || "";
				doc.contact_email = res.message.contact_email || "";
				doc.contact_mobile = res.message.contact_mobile || "";
				doc.contact_display = res.message.contact_display || "";
				frappe.show_alert({ message: __("Contacts updated."), indicator: "green" });
				me.renderDetailContacts(doc);
			}
		} catch (err) {
			console.error("Failed to save opportunity contacts:", err);
			frappe.show_alert({ message: __("Failed to save contacts."), indicator: "red" });
		}
	}

	openDetailContactPicker(partyName, doc) {
		const me = this;
		$("#olv3ContactPickerOverlay, #qlv3ContactPickerOverlay").remove();

		frappe.call({
			method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_customer_available_contacts",
			args: { customer_name: partyName, party_type: doc.opportunity_from || "Customer" },
			callback: (r) => {
				const all = r.message || [];
				const currentContacts = (doc.contact_list && doc.contact_list.length) ? doc.contact_list : (doc._contacts || []);
				const addedDocnames = new Set(currentContacts.map(c => c.user_name || c.docname || c.name));
				const available = all.filter(c => !addedDocnames.has(c.docname || c.name));

				const $overlay = $(`
				<div id="olv3ContactPickerOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.45);backdrop-filter:blur(3px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
					<div style="background:#fff;border-radius:14px;width:100%;max-width:500px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;border:1px solid #e2e8f0;font-family:inherit;">
						<div style="padding:16px 20px 14px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<div>
								<div style="font-size:16px;font-weight:700;color:var(--ink, #0f172a);">Add Contact</div>
								<div style="font-size:12px;color:#64748b;margin-top:2px;">${me.escapeAttr(partyName || "Customer")}</div>
							</div>
							<button id="olv3ConClose" style="width:30px;height:30px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#64748b;cursor:font-size:14px;display:flex;align-items:center;justify-content:center;transition:background .15s;">
								<i class="ti ti-x"></i>
							</button>
						</div>
						<div style="display:flex;gap:6px;padding:10px 20px;border-bottom:1px solid #e2e8f0;background:#f8fafc;">
							<button class="olv3-con-tab active" data-tab="existing" style="padding:6px 14px;border-radius:6px;border:1.5px solid #2563eb;background:#fff;font-size:12px;font-weight:600;cursor:pointer;color:#2563eb;">Existing Contacts</button>
							<button class="olv3-con-tab" data-tab="new" style="padding:6px 14px;border-radius:6px;border:1.5px solid transparent;background:transparent;font-size:12px;font-weight:500;cursor:pointer;color:#64748b;">+ Create New</button>
						</div>
						<div id="olv3ConExisting" style="flex:1;overflow-y:auto;padding:14px 20px;display:flex;flex-direction:column;gap:8px;max-height:380px;">
							${available.length ? available.map((c, i) => {
								const cName = c.full_name || c.name || "—";
								const cIni = cName.replace(/[^a-zA-Z ]/g, "").split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "C";
								return `
								<div class="olv3-con-pick" data-ci="${i}" style="display:flex;align-items:center;gap:12px;padding:10px 14px;border:1px solid #e2e8f0;border-radius:10px;cursor:pointer;background:#fff;transition:all .15s;">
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
									${all.length ? "All contacts are already linked to this opportunity." : "No contacts found for this party."}<br>
									<span style="font-size:11.5px;color:#94a3b8;">Use <strong>+ Create New</strong> to add a new contact person.</span>
								</div>
							`}
						</div>
						<div id="olv3ConNew" style="display:none;flex:1;overflow-y:auto;padding:16px 20px;max-height:380px;">
							<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
								<div>
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">First Name <span style="color:#dc2626;">*</span></label>
									<input id="olv3ConFirstName" type="text" class="olv3-form-input" placeholder="First name" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
								<div>
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">Last Name</label>
									<input id="olv3ConLastName" type="text" class="olv3-form-input" placeholder="Last name" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
								<div style="grid-column:1/-1;">
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">Designation / Role</label>
									<input id="olv3ConRole" type="text" class="olv3-form-input" placeholder="e.g. IT Manager, Procurement Lead" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
								<div style="grid-column:1/-1;">
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">Email</label>
									<input id="olv3ConEmail" type="email" class="olv3-form-input" placeholder="name@company.com" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
								<div style="grid-column:1/-1;">
									<label style="font-size:11px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.04em;display:block;margin-bottom:5px;">Mobile</label>
									<input id="olv3ConPhone" type="tel" class="olv3-form-input" placeholder="+91 98765 43210" style="width:100%;height:36px;border:1px solid #cbd5e1;border-radius:6px;padding:0 10px;font-size:13px;" />
								</div>
							</div>
						</div>
						<div style="padding:12px 20px;border-top:1px solid #e2e8f0;background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
							<button id="olv3ConCancel" style="padding:7px 16px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;font-size:13px;cursor:pointer;color:#334155;">Cancel</button>
							<button id="olv3ConSaveNew" style="display:none;padding:7px 16px;border-radius:6px;border:none;background:#2563eb;color:#fff;font-size:13px;font-weight:600;cursor:pointer;">
								<i class="ti ti-check" style="margin-right:4px;"></i> Save & Add
							</button>
						</div>
					</div>
				</div>`);

				$("body").append($overlay);

				// Tab switching
				$overlay.on("click", ".olv3-con-tab", function () {
					const tab = $(this).data("tab");
					$overlay.find(".olv3-con-tab").css({ border: "1.5px solid transparent", background: "transparent", color: "#64748b", fontWeight: "500" });
					$(this).css({ border: "1.5px solid #2563eb", background: "#fff", color: "#2563eb", fontWeight: "600" });
					if (tab === "existing") {
						$overlay.find("#olv3ConExisting").show();
						$overlay.find("#olv3ConNew").hide();
						$overlay.find("#olv3ConSaveNew").hide();
					} else {
						$overlay.find("#olv3ConExisting").hide();
						$overlay.find("#olv3ConNew").show();
						$overlay.find("#olv3ConSaveNew").show();
						$overlay.find("#olv3ConFirstName").trigger("focus");
					}
				});

				// Hover effect on pick
				$overlay.on("mouseenter", ".olv3-con-pick", function () {
					$(this).css({ "border-color": "#2563eb", background: "#f8fbff" });
				}).on("mouseleave", ".olv3-con-pick", function () {
					$(this).css({ "border-color": "#e2e8f0", background: "#fff" });
				});

				// Click to pick existing
				$overlay.on("click", ".olv3-con-pick", async function () {
					const idx = parseInt($(this).data("ci"), 10);
					if (isNaN(idx) || !available[idx]) return;
					const picked = available[idx];

					const cur = ((doc.contact_list && doc.contact_list.length) ? doc.contact_list : (doc._contacts || [])).map(c => ({
						user_name: c.user_name || c.docname || c.name,
						docname: c.user_name || c.docname || c.name,
						name: c.user_name || c.docname || c.name,
						full_name: c.full_name || (c.user_name ? c.user_name.split("-")[0].trim() : (c.name || "Contact")),
						email: c.email_id || c.email || "",
						email_id: c.email_id || c.email || "",
						phone: c.mobile_no || c.phone || "",
						mobile_no: c.mobile_no || c.phone || "",
						designation: c.designation || "Contact",
						is_primary: Boolean(c.is_primary || c.poc),
						poc: (c.is_primary || c.poc) ? 1 : 0,
					}));
					const isFirst = cur.length === 0;
					cur.push({
						user_name: picked.docname || picked.name,
						name: picked.docname || picked.name,
						docname: picked.docname || picked.name,
						full_name: picked.full_name || picked.name,
						email: picked.email || "",
						email_id: picked.email || "",
						phone: picked.phone || "",
						mobile_no: picked.phone || "",
						designation: picked.designation || "Contact",
						is_primary: isFirst,
						poc: isFirst ? 1 : 0,
					});

					$overlay.remove();
					await me.saveDetailContacts(doc, cur);
				});

				// Click to create and add new
				$overlay.on("click", "#olv3ConSaveNew", async () => {
					const firstName = $overlay.find("#olv3ConFirstName").val().trim();
					if (!firstName) {
						frappe.show_alert({ message: __("First name is required."), indicator: "orange" });
						return;
					}
					const lastName = $overlay.find("#olv3ConLastName").val().trim();
					const role = $overlay.find("#olv3ConRole").val().trim();
					const email = $overlay.find("#olv3ConEmail").val().trim();
					const phone = $overlay.find("#olv3ConPhone").val().trim();

					const $btn = $overlay.find("#olv3ConSaveNew");
					$btn.html('<i class="ti ti-loader"></i> Saving…').prop("disabled", true);

					try {
						const res = await frappe.call({
							method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.create_customer_contact",
							args: {
								customer_name: partyName,
								first_name: firstName,
								last_name: lastName,
								designation: role,
								email: email,
								phone: phone,
								party_type: doc.opportunity_from || "Customer"
							}
						});

						if (res && res.message) {
							const newC = res.message;
							const cur = ((doc.contact_list && doc.contact_list.length) ? doc.contact_list : (doc._contacts || [])).map(c => ({
								user_name: c.user_name || c.docname || c.name,
								docname: c.user_name || c.docname || c.name,
								name: c.user_name || c.docname || c.name,
								full_name: c.full_name || (c.user_name ? c.user_name.split("-")[0].trim() : (c.name || "Contact")),
								email: c.email_id || c.email || "",
								email_id: c.email_id || c.email || "",
								phone: c.mobile_no || c.phone || "",
								mobile_no: c.mobile_no || c.phone || "",
								designation: c.designation || "Contact",
								is_primary: Boolean(c.is_primary || c.poc),
								poc: (c.is_primary || c.poc) ? 1 : 0,
							}));
							const isFirst = cur.length === 0;
							cur.push({
								user_name: newC.docname || newC.name,
								name: newC.docname || newC.name,
								docname: newC.docname || newC.name,
								full_name: newC.full_name || `${firstName} ${lastName}`.trim(),
								email: newC.email || email,
								email_id: newC.email || email,
								phone: newC.phone || phone,
								mobile_no: newC.phone || phone,
								designation: newC.designation || role || "Contact",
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

				$overlay.on("click", "#olv3ConClose, #olv3ConCancel", () => $overlay.remove());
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
		$wrap = $wrap || me.$content.find(".olv3-wrap");
		const $card = $wrap.find("#olv3-addresses-card, #qlv3-addresses-card");
		if (!$card.length) return;

		const esc = (s) => frappe.utils.escape_html(String(s || ""));
		const isLocked = doc.docstatus === 2 || !me.canWrite(doc);

		const bAddr = doc._billing_address || {};
		const sAddr = doc._shipping_address || {};
		const cAddr = doc._company_address_detail || {};

		const customerAddress = doc.customer_address || bAddr.name || "";
		const shippingAddress = sAddr.name || "";
		const companyAddress = cAddr.name || "";

		const slots = [
			{
				key: "billing",
				label: "Billing Address",
				badgeClass: "bill",
				badgeText: "BILL",
				name: customerAddress,
				addrTitle: bAddr.title || bAddr.name || "",
				display: bAddr.display || doc.address_display || "",
				gstin: bAddr.gstin || "",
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
				display: sAddr.display || "",
				gstin: sAddr.gstin || "",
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
				display: cAddr.display || doc._company_address || "",
				gstin: cAddr.gstin || "",
				emptyText: "No company address selected.",
				accent: "#9a3412",
			},
		];

		let rowsHtml = "";
		slots.forEach((s) => {
			const hasVal = Boolean(s.name || s.display);
			rowsHtml += `
				<div class="olv3-addr-row qlv3-addr-row" data-slot="${s.key}">
					<span class="olv3-addr-badge qlv3-addr-badge ${s.badgeClass}">${s.badgeText}</span>
					<div class="olv3-addr-text qlv3-addr-text">
						<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
							<div class="olv3-addr-title qlv3-addr-title">
								<span>${esc(s.label)}</span>
								${s.addrTitle && s.addrTitle !== s.label ? `<span style="font-weight:500;color:#64748b;font-size:11.5px;margin-left:6px;">(${esc(s.addrTitle)})</span>` : ""}
							</div>
							${!isLocked ? `
								<button type="button" class="olv3-addr-edit-btn qlv3-addr-edit-btn" data-slot="${s.key}" style="background:transparent;border:none;color:${s.accent};font-size:11px;font-weight:600;cursor:pointer;padding:0;display:inline-flex;align-items:center;gap:3px;" title="${hasVal ? 'Change ' + s.label : 'Add ' + s.label}">
									<i class="ti ${hasVal ? 'ti-switch-horizontal' : 'ti-plus'}" style="font-size:12px;"></i> ${hasVal ? 'Change' : 'Add'}
								</button>
							` : ""}
						</div>
						<div class="olv3-addr-desc qlv3-addr-desc" style="${!hasVal ? 'color:#94a3b8;font-style:italic;' : ''}">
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
			<div class="olv3-sec-head qlv3-sec-head" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
				<h3 class="olv3-sec-title qlv3-sec-title" style="margin:0;font-size:14px;font-weight:700;color:var(--ink);">Addresses</h3>
			</div>
			<div class="olv3-addr-list qlv3-addr-list">${rowsHtml}</div>
		`);

		$card.off("click", ".olv3-addr-edit-btn, .qlv3-addr-edit-btn").on("click", ".olv3-addr-edit-btn, .qlv3-addr-edit-btn", function (e) {
			e.preventDefault();
			const slotKey = $(this).data("slot");
			me.openDetailAddressPicker(slotKey, doc);
		});
	}

	openDetailAddressPicker(slotKey, doc) {
		const me = this;
		if (!this.canWrite(doc)) {
			frappe.msgprint(__("You do not have write permission for this opportunity."));
			return;
		}
		$("#olv3AddrPickerOverlay, #qlv3AddrPickerOverlay").remove();

		const isComp = slotKey === "company";
		const isShip = slotKey === "shipping";
		const slotLabel = isComp ? "Company Address" : (isShip ? "Shipping Address" : "Billing Address");
		const currentSelectedName = isComp ? (doc._company_address_detail && doc._company_address_detail.name) : (isShip ? (doc._shipping_address && doc._shipping_address.name) : doc.customer_address);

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
					<div class="olv3-addr-pick-item ${isCurrent ? 'selected' : ''}" data-idx="${i}" style="display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border:1.5px solid ${isCurrent ? '#2563eb' : '#e2e8f0'};border-radius:10px;cursor:pointer;background:${isCurrent ? '#f0f7ff' : '#fff'};transition:all .15s;margin-bottom:8px;">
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
				<div id="olv3AddrPickerOverlay" style="position:fixed;inset:0;background:rgba(15,23,42,0.45);backdrop-filter:blur(3px);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;">
					<div style="background:#fff;border-radius:14px;width:100%;max-width:520px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.2);overflow:hidden;border:1px solid #e2e8f0;font-family:inherit;">
						<div style="padding:16px 20px 14px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#fff;">
							<div>
								<div style="font-size:16px;font-weight:700;color:var(--ink, #0f172a);display:flex;align-items:center;gap:8px;">
									<i class="ti ${isComp ? 'ti-building' : (isShip ? 'ti-truck-delivery' : 'ti-map-pin')}" style="color:${isComp ? '#9a3412' : (isShip ? '#0f766e' : '#2563eb')};"></i>
									Select ${me.escapeAttr(slotLabel)}
								</div>
								<div style="font-size:12px;color:#64748b;margin-top:2px;">${me.escapeAttr(partyName || "Opportunity")}</div>
							</div>
							<button id="olv3AddrClose" style="width:30px;height:30px;border-radius:50%;border:1px solid #e2e8f0;background:transparent;color:#64748b;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;transition:background .15s;">
								<i class="ti ti-x"></i>
							</button>
						</div>
						<div style="flex:1;overflow-y:auto;padding:16px 20px;max-height:420px;">${rows}</div>
						<div style="padding:12px 20px;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
							${currentSelectedName ? `
								<button id="olv3AddrClear" style="padding:7px 14px;border-radius:6px;border:1px solid #fee2e2;background:#fff;font-size:12px;cursor:pointer;color:#dc2626;display:inline-flex;align-items:center;gap:4px;">
									<i class="ti ti-trash"></i> Clear Address
								</button>
							` : `<div></div>`}
							<button id="olv3AddrCancel" style="padding:7px 16px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;font-size:12px;cursor:pointer;color:#475569;font-weight:500;">
								Cancel
							</button>
						</div>
					</div>
				</div>
			`);
			$("body").append($overlay);

			const saveSelection = (addressName) => {
				frappe.call({
					method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.save_opportunity_address",
					args: {
						name: doc.name,
						slot: slotKey,
						address_name: addressName || ""
					},
					freeze: true,
					freeze_message: __("Updating address..."),
					callback: (r) => {
						$overlay.remove();
						if (r.message && (r.message.status === "success" || r.message.name)) {
							frappe.show_alert({ message: __(`${slotLabel} updated.`), indicator: "green" });
							const updatedDoc = r.message.doc || r.message;
							if (updatedDoc) {
								Object.assign(doc, updatedDoc);
								if (me.doc && me.doc.name === doc.name) {
									Object.assign(me.doc, updatedDoc);
								}
							}
							const $w = me.$content.find(".olv3-wrap");
							me.renderDetailAddresses(doc, $w);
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

			$overlay.on("click", ".olv3-addr-pick-item", function () {
				const idx = parseInt($(this).data("idx"), 10);
				const picked = addresses[idx];
				if (picked && picked.name) {
					saveSelection(picked.name);
				}
			});

			$overlay.on("click", "#olv3AddrClear", () => {
				saveSelection("");
			});

			$overlay.on("mouseenter", ".olv3-addr-pick-item:not(.selected)", function () {
				$(this).css({ "border-color": "#93c5fd", "background": "#f8fafc" });
			}).on("mouseleave", ".olv3-addr-pick-item:not(.selected)", function () {
				$(this).css({ "border-color": "#e2e8f0", "background": "#fff" });
			});

			$overlay.on("click", "#olv3AddrClose, #olv3AddrCancel", () => $overlay.remove());
			$overlay.on("click", (e) => {
				if ($(e.target).is($overlay)) $overlay.remove();
			});
		};

		if (cachedList && cachedList.length) {
			renderPickerModal(cachedList);
		} else {
			const doctype = isComp ? "Company" : (doc.opportunity_from || "Customer");
			frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_party_addresses",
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



	listState() {
		if (!this.ls) {
			let saved = null;
			try {
				const raw = sessionStorage.getItem("opp_list_v3_state") || localStorage.getItem("opp_list_v3_state");
				if (raw) saved = JSON.parse(raw);
			} catch (e) { }
			if (saved) {
				// Reset any legacy or stale sort to modified desc
				if (!saved.sort || saved.sort === "name" || saved.sort === "expected_closing") {
					saved.sort = "modified";
					saved.dir = "desc";
				}
			}
			this.ls = Object.assign({
				sort: "modified",
				dir: "desc",
				page: 1,
				per: 20,
				sel: {},
				ids: [],
				custs: [],
				custLabel: {},
				custMeta: {},
				owners: [],
				ownerLabel: {},
				status: "All",
				adv: [],
				advLabels: [],
				dash: null,
				period: "this_month"
			}, saved || {});

			if (!this.ls.sort) {
				this.ls.sort = "modified";
				this.ls.dir = "desc";
			}
		}
		return this.ls;
	}

	saveCurrentFiltersToStorage() {
		try {
			const qs = window.location.search || "";
			if (qs) {
				localStorage.setItem("opp_list_v3_last_filters", qs);
			}
		} catch (err) {
			console.warn("Failed to save opp list v3 filters before navigation:", err);
		}
	}

	updateUrlWithFilters() {
		try {
			const route = (frappe.get_route && frappe.get_route()) || [];
			if (route[0] !== "opp-list-v3" || (route[1] && route[1] !== "list")) {
				return;
			}
			const L = this.listState();
			const newUrl = new URL(window.location.href);

			if (L.ids && L.ids.length) {
				newUrl.searchParams.set("id", L.ids.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("id");
			}

			// Opportunity Dashboard filter ("View all in Opp List")
			if (L.dash) {
				newUrl.searchParams.set("dash", JSON.stringify(L.dash));
			} else {
				newUrl.searchParams.delete("dash");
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
					if (c.length >= 4) return [c[0] || "Opportunity", c[1], c[2], c[3]];
					return ["Opportunity", c[0], c[1], c[2]];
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
			const savedQs = localStorage.getItem("opp_list_v3_last_filters") || "";
			if (savedQs) {
				window.history.replaceState({}, "", window.location.pathname + savedQs);
				localStorage.removeItem("opp_list_v3_last_filters");
			}
		}

		const params = new URLSearchParams(window.location.search);
		const hasFilterParams = params.has("filters") || params.has("customer") || params.has("party_name") || params.has("customer_name") || params.has("id") || params.has("name") || params.has("owner") || params.has("opportunity_owner") || params.has("status") || params.has("sort") || params.has("dir") || params.has("dash");

		const L = this.listState();

		if (hasFilterParams) {
			L.ids = [];
			L.dash = null;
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

			// Opportunity Dashboard filter: ?dash={"scope":..,"period":..,"brands":[..],"sps":[..],"label":..}
			const dashRaw = params.get("dash") || "";
			if (dashRaw) {
				try {
					const d = JSON.parse(dashRaw);
					if (d && typeof d === "object") L.dash = d;
				} catch (e) { }
			}

			// Direct params: customer / party_name / customer_name
			const customerRaw = params.get("customer") || params.get("party_name") || params.get("customer_name") || "";
			if (customerRaw) {
				L.custs = customerRaw.split(",").map(c => {
					try { return decodeURIComponent(c.trim()); } catch (e) { return c.trim(); }
				}).filter(Boolean);
			}

			// Direct params: owner / opportunity_owner
			const ownerRaw = params.get("owner") || params.get("opportunity_owner") || "";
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
						let dt = "Opportunity", fn = "", op = "=", val = "";
						if (Array.isArray(c)) {
							if (c.length >= 4) {
								dt = c[0] || "Opportunity";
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
							dt = c.doctype || "Opportunity";
							fn = c.fieldname || "";
							op = c.operator || "=";
							val = c.value;
						}

						if (!fn) return;
						const opLower = String(op).toLowerCase().trim();
						let cleanVal = val;
						if (typeof cleanVal === "string") cleanVal = cleanVal.trim();

						if ((fn === "party_name" || fn === "customer") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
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
						} else if ((fn === "owner" || fn === "opportunity_owner") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach(item => {
								const s = String(item || "").trim();
								if (s && !L.owners.includes(s)) L.owners.push(s);
							});
						} else {
							// status and custom_status stay separate advanced filters; the Status dropdown has its own ?status= param
							const key = dt && dt !== "Opportunity" ? `${dt}:${fn}` : fn;
							const exists = L.adv.some(a => (a[0] === dt || (!a[0] && dt === "Opportunity")) && a[1] === fn && a[2] === op && a[3] == cleanVal);
							if (!exists) {
								L.adv.push([dt || "Opportunity", fn, op, cleanVal, key]);
								const valDisplay = Array.isArray(cleanVal) ? cleanVal.join(", ") : String(cleanVal || "");
								L.advLabels.push([`${getFieldLabel(dt, fn)} ${op}`, valDisplay]);
							}
						}
					});
				}
			}

			// Preload customer labels if needed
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
					} catch (e) { }
					missing.forEach(v => { if (!L.custLabel[v]) L.custLabel[v] = v; });
				}
			}

			// Preload owner labels if needed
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
					} catch (e) { }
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
				dash: this.ls.dash || null,
				period: this.ls.period || "this_month",
				activeSaved: this.ls.activeSaved || null
			};
			sessionStorage.setItem("opp_list_v3_state", JSON.stringify(data));
			localStorage.setItem("opp_list_v3_state", JSON.stringify(data));
			if (updateUrl) {
				this.updateUrlWithFilters();
			}
		} catch (e) { }
	}

	// filters in Frappe format; used for saved filters
	listFilters() {
		const L = this.listState(), f = [];
		if (L.ids && L.ids.length) f.push(["Opportunity", "name", "in", L.ids]);
		if (L.custs && L.custs.length) f.push(["Opportunity", "party_name", "in", L.custs]);
		if (L.owners && L.owners.length) f.push(["Opportunity", "owner", "in", L.owners]);
		if (L.status && L.status !== "All") f.push(["Opportunity", "custom_status", "=", L.status]);
		(L.adv || []).forEach((c) => {
			if (c.length >= 4) {
				f.push([c[0], c[1], c[2], c[3]]);
			} else {
				f.push(["Opportunity", c[0], c[1], c[2]]);
			}
		});
		return f;
	}

	async renderList() {
		const esc = frappe.utils.escape_html, L = this.listState();
		const $box = this.$content.find("#olv3-list");
		if (!$box.find('[data-l="new"]').data("bound")) {
			$box.find('[data-l="new"]').data("bound", true).on("click", (e) => {
				e.preventDefault();
				this.saveCurrentFiltersToStorage();
				frappe.set_route("opp-list-v3", "new");
			});
		}
		if (!$box.find('[data-act="refresh-list"]').data("bound")) {
			$box.find('[data-act="refresh-list"]').data("bound", true).on("click", async (e) => {
				e.preventDefault();
				const $rBtn = $(e.currentTarget);
				$rBtn.addClass("is-refreshing");
				try {
					await this.renderList();
				} finally {
					$rBtn.removeClass("is-refreshing");
				}
			});
		}

		this.renderListBar();

		// Fetch dynamic data from backend API
		let data = null;
		this._listFetchId = (this._listFetchId || 0) + 1;
		const currentFetchId = this._listFetchId;
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_opportunity_list_data",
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
					dash_filters: L.dash ? JSON.stringify(L.dash) : null,
				}
			});
			if (currentFetchId !== this._listFetchId) return;
			data = res.message;
		} catch (e) {
			if (currentFetchId !== this._listFetchId) return;
			console.error("Failed to load opportunity list:", e);
		}

		if (!data) {
			data = { rows: [], total: 0, kpis: {}, statuses: [] };
		}

		const rows = data.rows || [];
		const total = data.total || 0;
		const kpis = data.kpis || {};
		const statuses = data.statuses || [];
		const sysCurrency = data.sys_currency || frappe.boot.sysdefaults.currency || "INR";
		this.listRows = rows;
		this.dynamicStatuses = statuses;
		this.sysCurrency = sysCurrency;
		this.fiscalYears = data.fiscal_years || this.fiscalYears || [];

		// ---- header + dynamic KPIs
		$box.find('[data-l="count"]').text(`${kpis.total_all || total} opportunities`);
		const $kpis = $box.find('[data-l="kpis"]');
		const kpiCtx = data.kpi_context || "this_month";
		const kpiCtxLabel = data.kpi_context_label || "This Month";

		const ctxIcon = kpiCtx !== "filtered"
			? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
			: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`;
		const ctxClass = kpiCtx !== "filtered" ? "olv3-kpi-ctx-month" : "olv3-kpi-ctx-filtered";

		const short = (v) => {
			const sym = (sysCurrency === "INR" || !sysCurrency) ? "₹" : sysCurrency + " ";
			if (v >= 1e7) return sym + (v / 1e7).toFixed(2) + " Cr";
			if (v >= 1e5) return sym + (v / 1e5).toFixed(1) + "L";
			return format_currency(v, sysCurrency);
		};
		const K = [
			{ val: short(kpis.open_pipeline || 0), lbl: "Open Pipeline", sub: `${kpis.open_count || 0} open deals`, bg: "#eef2ff", col: "#1d2b86", filter: "Open Pipeline" },
			{ val: short(kpis.weighted_pipeline || 0), lbl: "Weighted Pipeline", sub: `${kpis.weighted_count || 0} weighted deals`, bg: "#f5f0ff", col: "#6d28d9", filter: "Weighted Pipeline" },
			{ val: short(kpis.month_val || 0), lbl: "Closing This Month", sub: `${kpis.month_count || 0} deals`, bg: "#fff4e6", col: "#c2410c", filter: "Closing This Month" },
			{ val: short(kpis.won_val || 0), lbl: "Won", sub: `${kpis.won_count || 0} deals`, bg: "#ecfdf5", col: "#065f46", filter: "Won" },
			{ val: `${kpis.win_rate || 0}%`, lbl: "Win Rate", sub: `${kpis.closed_count || 0} closed deals`, bg: "#f0f9ff", col: "#0369a1", filter: "Closed Deals" },
		];

		const kpisHtml = `
			<div class="olv3-kpi-ctx-bar">
				<span class="olv3-kpi-ctx-badge ${ctxClass}">${ctxIcon}${kpiCtxLabel}</span>
			</div>
			${K.map((k) => {
				const isActive = (L.status && L.status === k.filter);
				return `
					<div class="olv3-kpi ${isActive ? "is-active" : ""}" style="background:${k.bg}" data-kpi-filter="${esc(k.filter)}" title="Click to filter by ${esc(k.lbl)}">
						<div class="v" style="color:${k.col}">${esc(k.val)}</div>
						<div class="l">${esc(k.lbl)}</div>
						<div class="s">${esc(k.sub)}</div>
					</div>
				`;
			}).join("")}
		`;

		$kpis.html(kpisHtml);

		$kpis.find(".olv3-kpi").on("click", (e) => {
			const filter = $(e.currentTarget).data("kpi-filter");
			if (!filter) return;
			if (L.status === filter) {
				L.status = "All";
			} else {
				L.status = filter;
			}
			L.page = 1;
			this.saveListState();
			this.renderList();
		});

		$box.find('[data-l="rc"]').html(`<strong>${total}</strong>`);

		this.renderTableRows();

		// ---- footer / pagination
		const pages = Math.max(1, Math.ceil(total / L.per));
		const from = total ? (L.page - 1) * L.per + 1 : 0, to = Math.min(L.page * L.per, total);
		const nums = [];
		for (let p = Math.max(1, L.page - 2); p <= Math.min(pages, L.page + 2); p++) nums.push(p);
		$box.find('[data-l="foot"]').html(`<span>Showing ${from}–${to} of ${total}</span>
			<span class="olv3-pg"><button data-pg="${L.page - 1}" ${L.page <= 1 ? "disabled" : ""}>‹</button>
			${nums.map((p) => `<button data-pg="${p}" class="${p === L.page ? "on" : ""}">${p}</button>`).join("")}
			<button data-pg="${L.page + 1}" ${L.page >= pages ? "disabled" : ""}>›</button></span>`);

		this.renderListBar();
		this.renderListChips();

		// ---- events (re-bound each render)
		$box.off("click.olv3l")
			.on("click.olv3l", "[data-sort]", (e) => {
				e.preventDefault();
				const k = $(e.currentTarget).data("sort");
				this.sortVisibleRows(k);
			})
			.on("click.olv3l", "[data-pg]", (e) => {
				e.preventDefault();
				const p = +$(e.currentTarget).data("pg");
				if (p >= 1 && p <= pages) {
					L.page = p;
					this.saveListState();
					this.renderList();
				}
			})
			.on("click.olv3l", "[data-selrow]", (e) => {
				e.stopPropagation();
				const n = $(e.currentTarget).data("selrow");
				L.sel = L.sel || {};
				L.sel[n] = !L.sel[n];
				this.renderTableRows();
			})
			.on("click.olv3l", '[data-l="selall"]', () => {
				L.sel = L.sel || {};
				const allOn = this.listRows.length && this.listRows.every((r) => L.sel && L.sel[r.name]);
				this.listRows.forEach((r) => { L.sel[r.name] = !allOn; });
				this.renderTableRows();
			})
			.on("click.olv3l", "[data-act='view-cust-list']", (e) => {
				e.preventDefault();
				e.stopPropagation();
				const c = $(e.currentTarget).data("cust");
				if (c) frappe.set_route("customer-list", c);
			})
			.on("click.olv3l", "[data-open]", (e) => {
				this.saveCurrentFiltersToStorage();
				frappe.set_route("opp-list-v3", $(e.currentTarget).data("open"));
			});
	}

	sortVisibleRows(field) {
		if (!this.listRows || !this.listRows.length) return;
		const L = this.listState();
		if (L.sort === field) {
			L.dir = L.dir === "asc" ? "desc" : "asc";
		} else {
			L.sort = field;
			L.dir = (field === "modified") ? "desc" : "asc";
		}
		this.saveListState();

		const mul = L.dir === "asc" ? 1 : -1;
		this.listRows.sort((a, b) => {
			let va = a[field], vb = b[field];
			if (field === "customer_name") {
				va = va || a.party_name || "";
				vb = vb || b.party_name || "";
			}
			const aEmpty = va === null || va === undefined || va === "";
			const bEmpty = vb === null || vb === undefined || vb === "";
			if (aEmpty && bEmpty) return 0;
			if (aEmpty) return 1;
			if (bEmpty) return -1;

			if (field === "opportunity_amount" || field === "probability" || field === "heat_score") {
				return ((+va || 0) - (+vb || 0)) * mul;
			}
			return String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: "base" }) * mul;
		});

		this.renderTableRows();
	}

	renderTableRows() {
		const $box = this.$content.find("#olv3-list");
		const rows = this.listRows || [];
		const L = this.listState();
		const esc = frappe.utils.escape_html;
		const sysCurrency = this.sysCurrency || frappe.boot.sysdefaults.currency || "INR";
		const STC = { "Initial Analysis": ["#f1f3f9", "#4b5270"], Prospecting: ["#f1f3f9", "#4b5270"], Qualification: ["#e0f2fe", "#0369a1"], Proposal: ["#e8edff", "#2f4de0"], Negotiation: ["#fff1d6", "#92400e"], "Closed Won": ["#d9f7ea", "#065f46"], "Closed Lost": ["#ffe4e6", "#be123c"] };
		const statusColorMap = {};
		(this.dynamicStatuses || []).forEach((st) => { statusColorMap[st.status] = st.color; });

		const ini = (s) => (s || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
		const COLS = [
			{ key: "name", label: "ID", sortable: true, width: "14%", minWidth: "130px" },
			{ key: "customer_name", label: "Customer", sortable: true, width: "21%", minWidth: "180px" },
			{ key: "heat_score", label: "Heat Score", sortable: true, width: "12%", minWidth: "115px" },
			{ key: "custom_status", label: "Status", sortable: false, width: "9%", minWidth: "90px" },
			{ key: "opportunity_amount", label: "Value", sortable: true, align: "r", width: "13%", minWidth: "120px" },
			{ key: "expected_closing", label: "Expected Close", sortable: true, width: "11%", minWidth: "105px" },
			{ key: "opportunity_owner", label: "Owner", sortable: false, width: "11%", minWidth: "110px" },
			{ key: "modified", label: "Last Modified", sortable: true, width: "9%", minWidth: "90px" }
		];
		const allOn = rows.length && rows.every((r) => L.sel && L.sel[r.name]);

		const ths = COLS.map((col) => {
			const isRight = col.align === "r";
			const thStyle = `width:${col.width};min-width:${col.minWidth};${isRight ? "text-align:right;" : ""}`;
			if (col.sortable) {
				return `<th style="${thStyle}"><button data-sort="${col.key}" class="${L.sort === col.key ? "on" : ""} ${isRight ? "r" : ""}" style="${isRight ? "justify-content:flex-end;width:100%;" : ""}">${col.label}<i>${L.sort === col.key ? (L.dir === "asc" ? "↑" : "↓") : "↕"}</i></button></th>`;
			} else {
				return `<th style="${thStyle}"><span class="th-col ${isRight ? "r" : ""}" style="${isRight ? "justify-content:flex-end;width:100%;" : ""}">${col.label}</span></th>`;
			}
		}).join("");

		const colgroupHtml = `
			<colgroup>
				<col style="width:38px;">
				${COLS.map((c) => `<col style="width:${c.width};min-width:${c.minWidth};">`).join("")}
			</colgroup>
		`;

		const formatAgo = (dateStr) => {
			if (!dateStr) return "—";
			try {
				let dt = typeof dateStr === "string" ? (frappe.datetime.convert_to_user_tz ? frappe.datetime.convert_to_user_tz(dateStr) : dateStr) : dateStr;
				if (typeof dt === "string") {
					dt = new Date(dt.replace(/-/g, "/").replace(/[TZ]/g, " ").replace(/\.[0-9]*/, ""));
				}
				if (isNaN(dt.getTime())) return dateStr;

				let now = frappe.datetime && frappe.datetime.now_datetime ? frappe.datetime.now_datetime() : new Date();
				if (typeof now === "string") {
					now = new Date(now.replace(/-/g, "/").replace(/[TZ]/g, " ").replace(/\.[0-9]*/, ""));
				}

				const diffSec = Math.max(0, Math.floor((now.getTime() - dt.getTime()) / 1000));
				if (diffSec < 60) return "just now";
				const diffMin = Math.floor(diffSec / 60);
				if (diffMin < 60) return `${diffMin}m`;
				const diffHrs = Math.floor(diffMin / 60);
				if (diffHrs < 24) return `${diffHrs} ${diffHrs === 1 ? "hr" : "hrs"}`;
				const diffDays = Math.floor(diffHrs / 24);
				if (diffDays < 30) return `${diffDays} d`;
				const diffMonths = Math.floor(diffDays / 30);
				if (diffMonths < 12) return `${diffMonths}M`;
				const diffYears = Math.floor(diffDays / 365);
				return `${diffYears}y`;
			} catch (e) {
				return dateStr;
			}
		};

		let html = `
			<table class="olv3-table">
				${colgroupHtml}
				<thead>
					<tr>
						<th style="width:38px;text-align:center;"><button class="olv3-lck ${allOn ? "on" : ""}" data-l="selall">${allOn ? "✓" : ""}</button></th>
						${ths}
					</tr>
				</thead>
				<tbody>
		`;

		if (!rows.length) {
			html += `
				<tr>
					<td colspan="9" class="olv3-empty">No opportunities match these filters.</td>
				</tr>
			`;
		} else {
			html += rows.map((r) => {
				const cust = r.customer_name || r.party_name || "";
				const ownerUid = r.opportunity_owner || r.owner || "";
				const owner = (frappe.user_info && frappe.user_info(ownerUid)?.fullname)
					|| (frappe.boot && frappe.boot.user_info && frappe.boot.user_info[ownerUid]?.fullname)
					|| (frappe.user && typeof frappe.user.full_name === "function" ? frappe.user.full_name(ownerUid) : null)
					|| ownerUid
					|| "—";
				const pc = this.brandColor(cust), oc = this.brandColor(owner);
				const sc = STC[r.sales_stage] || this.brandColor(r.sales_stage);
				const prob = r.probability || 0;
				const statusVal = r.custom_status || r.status || "";
				const pCol = prob >= 70 ? "#10b981" : prob >= 40 ? "#2f4de0" : prob > 0 ? "#f59e0b" : "#c3c9de";
				const sub = [r.territory].filter(Boolean).join(" · ");
				const stColor = statusColorMap[statusVal] || (statusVal === "Closed" ? "#64748b" : statusVal === "Partially Closed" ? "#d97706" : "#2f4de0");
				const cur = r.currency || sysCurrency;
				const modFormatted = formatAgo(r.modified);
				const modFull = r.modified ? (frappe.datetime.str_to_user ? frappe.datetime.str_to_user(r.modified) : r.modified) : "—";
				const subject = r.subject || r.title || "";
				const custTarget = (r.opportunity_from === "Customer" && r.party_name) ? r.party_name : (r.party_name || r.customer_name);
				const isCustRow = (r.opportunity_from === "Customer" || !r.opportunity_from) && Boolean(custTarget);
				const bd = r.heat_breakdown || {};
				const heatTooltip = `Heat Score: ${r.heat_score !== undefined ? r.heat_score : 0}/100 (${r.heat_tier || 'Cold'})
• Engagement: ${bd.engagement || 0}/25 (${bd.eng_note || 'Stage'})
• Decision Maker: ${bd.decision_maker || 0}/20 (${bd.decision_maker_title || 'None'})
• Buying Signals: ${bd.buying_signals || 0}/20 (${bd.bs_note || 'Quotes'})
• Value: ${bd.value || 0}/10 (${bd.val_note || 'Deal size'})
• Company: ${bd.company || 0}/10 (${bd.comp_note || 'GST/Orders'})
• Freshness: ${bd.freshness || 0}/15 (${bd.fresh_note || 'Activity'})`;

				return `<tr class="olv3-lrow ${L.sel && L.sel[r.name] ? "sel" : ""}" data-open="${esc(r.name)}">
					<td style="width:38px;text-align:center;" onclick="event.stopPropagation();">
						<button class="olv3-lck ${L.sel && L.sel[r.name] ? "on" : ""}" data-selrow="${esc(r.name)}">${L.sel && L.sel[r.name] ? "✓" : ""}</button>
					</td>
					<td class="olv3-lid-cell" title="${esc(subject ? subject + ' (' + r.name + ')' : r.name)}" data-full-text="${esc(subject ? subject + ' (' + r.name + ')' : r.name)}">
						${subject ? `<span class="olv3-lsubj" title="${esc(subject)}" data-full-text="${esc(subject)}">${esc(subject)}</span>` : ""}
						<span class="id" title="${esc(r.name)}" data-full-text="${esc(r.name)}">${esc(r.name)}</span>
					</td>
					<td class="olv3-lcust-cell" title="${esc(cust)}${sub ? ' · ' + esc(sub) : ''}" data-full-text="${esc(cust)}${sub ? ' · ' + esc(sub) : ''}">
						<div class="olv3-lcust">
							<span class="av" style="background:${pc[0]};color:${pc[1]}">${esc(ini(cust))}</span>
							<div class="olv3-lcust-meta">
								${isCustRow ? `<a href="/app/customer-list/${encodeURIComponent(custTarget)}" data-act="view-cust-list" data-cust="${esc(custTarget)}" title="${esc(cust)}" data-full-text="${esc(cust)}" style="color:inherit;text-decoration:none;"><b title="${esc(cust)}" data-full-text="${esc(cust)}">${esc(cust)}</b></a>` : `<b title="${esc(cust)}" data-full-text="${esc(cust)}">${esc(cust)}</b>`}
								<span class="s" title="${esc(sub)}" data-full-text="${esc(sub)}">${esc(sub)}</span>
							</div>
						</div>
					</td>
					<td class="olv3-lheat-cell" title="${esc(heatTooltip)}" data-full-text="${esc(heatTooltip)}">
						<span class="olv3-heat-badge" style="background:${r.heat_bg || '#eff6ff'};color:${r.heat_color || '#2563eb'};border:1px solid ${r.heat_color ? r.heat_color + '33' : '#bfdbfe'};">
							<span class="olv3-heat-icon">${r.heat_icon || '🔵'}</span>
							<b class="olv3-heat-score">${r.heat_score !== undefined ? r.heat_score : 0}</b>
							<span class="olv3-heat-tier">${esc(r.heat_tier || 'Cold')}</span>
						</span>
					</td>
					<td class="olv3-lst-cell">
						<span class="olv3-lst" title="${esc(statusVal)}"><i style="background:${stColor}"></i>${esc(statusVal)}</span>
					</td>
					<td class="olv3-lamt-td" style="text-align:right;">
						<div class="olv3-lamt-cell" style="display:flex;flex-direction:column;align-items:flex-end;justify-content:center;text-align:right;min-width:0;line-height:1.25;">
							<b class="olv3-ltot" style="font-size:12px;font-weight:700;color:#1e2540;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;text-align:right;" title="Total: ${esc(format_currency(r.total || 0, cur))}">${esc(format_currency(r.total || 0, cur))}</b>
							<b class="olv3-lamt" style="font-size:11px;font-weight:600;color:var(--brand, #2563eb);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;width:100%;text-align:right;" title="Opportunity Amount: ${esc(format_currency(r.opportunity_amount || 0, cur))}">${esc(format_currency(r.opportunity_amount || 0, cur))}</b>
						</div>
					</td>
					<td class="olv3-lclose-cell">${r.expected_closing ? esc(frappe.datetime.str_to_user(r.expected_closing)) : "—"}</td>
					<td class="olv3-lown-cell">
						<span class="olv3-lown"><span class="av" style="background:${oc[0]};color:${oc[1]}">${esc(ini(owner))}</span><span title="${esc(owner)}${ownerUid && ownerUid !== owner ? ' (' + esc(ownerUid) + ')' : ''}" data-full-text="${esc(owner)}">${esc(owner)}</span></span>
					</td>
					<td class="olv3-lmod-cell">
						<span class="olv3-lmod" title="${esc(modFull)}">${esc(modFormatted)}</span>
					</td>
				</tr>`;
			}).join("");
		}

		html += `
				</tbody>
			</table>
		`;

		$box.find('[data-l="table"]').html(html);
		this.initEllipsisTooltips();
	}



	renderListBar() {
		const L = this.listState();
		const $f = this.$content.find('#olv3-list [data-l="fbtns"]');
		const chev = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;
		const bd = (n) => (n ? `<span class="bd">${n}</span>` : "");
		$f.html(`
			<span class="olv3-fb"><button class="olv3-fbtn ${L.ids && L.ids.length ? "on" : ""}" data-pick="id"><span class="lbl">ID</span>${bd(L.ids ? L.ids.length : 0)}${chev}</button></span>
			<span class="olv3-fb"><button class="olv3-fbtn ${L.custs && L.custs.length ? "on" : ""}" data-pick="cust"><span class="lbl">Customer</span>${bd(L.custs ? L.custs.length : 0)}${chev}</button></span>
			<span class="olv3-fb"><button class="olv3-fbtn ${L.owners && L.owners.length ? "on" : ""}" data-pick="owner"><span class="lbl">Owner</span>${bd(L.owners ? L.owners.length : 0)}${chev}</button></span>
			<span class="olv3-fb"><button class="olv3-fbtn ${L.status && L.status !== "All" ? "on" : ""}" data-pick="status"><span class="lbl">${(!L.status || L.status === "All") ? "Status" : "Status: " + frappe.utils.escape_html(L.status)}</span>${chev}</button></span>`);
		$f.off("click.olv3f").on("click.olv3f", "[data-pick]", (e) => {
			e.stopPropagation();
			const kind = $(e.currentTarget).data("pick");
			const $host = $(e.currentTarget).parent();
			const wasOpen = $host.find(".olv3-pop").length;
			this.closePopups(true);
			if (!wasOpen) this.openListPick(kind, $host);
		});
		$(document).off("click.olv3pop").on("click.olv3pop", (e) => {
			if (!$(e.target).closest(".olv3-fb").length) this.closePopups(true);
		});

		this.renderAdvButton();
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
		this.$content.find("#olv3-list .olv3-pop").remove();
	}

	async openListPick(kind, $host) {
		const esc = frappe.utils.escape_html, L = this.listState();
		const ini = (s) => (s || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
		L.custLabel = L.custLabel || {};
		L.custMeta = L.custMeta || {};
		L.ownerLabel = L.ownerLabel || {};

		// ---- Status: single choice with dynamic counts
		if (kind === "status") {
			let statuses = this.dynamicStatuses;
			if (!statuses || !statuses.length) {
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_opportunity_list_data",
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
				let sel = statuses.filter(s => s.status === L.status);
				if (!sel.length) {
					const ST_COLS = {
						"Open Pipeline": "#2563eb",
						"Weighted Pipeline": "#6d28d9",
						"Closing This Month": "#c2410c",
						"Won": "#10b981",
						"Closed Deals": "#64748b",
						"Partially Closed": "#d97706",
						"Quotation": "#8b5cf6"
					};
					sel = [{ status: L.status, color: ST_COLS[L.status] || "#3b82f6", count: "" }];
				}
				const rest = statuses.filter(s => s.status !== L.status);
				opts = [allOpt, ...sel, ...rest];
			} else {
				opts = [allOpt, ...statuses];
			}

			const $p = $(`<span class="olv3-pop olv3-pop-status">${opts.map((s) => `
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

		// ---- ID / Customer / Owner: searchable multi-select (server search)
		const key = kind === "id" ? "ids" : kind === "cust" ? "custs" : "owners";
		const picked = (L[key] || []).map((v) => String(v));
		let isDirty = false;

		// Preload any missing labels for picked items so they show their names properly
		if (kind === "cust" && picked.length) {
			const missing = picked.filter(v => !L.custLabel[v] || !L.custMeta[v]);
			if (missing.length) {
				let custs = [];
				try {
					const r = await frappe.call({
						method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.search_customers_for_list_filter",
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

		const placeholder = kind === "id" ? "Search ID or customer" : kind === "cust" ? "Search customer, manager, territory" : "Search owner or user";
		const $p = $(`<span class="olv3-pop">
			<span class="q">
				<input placeholder="${placeholder}" autocomplete="off">
				<button class="olv3-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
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
						method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.search_opportunity_ids",
						args: { txt: qTrim }
					});
					res = (r && r.message) ? r.message : [];
				} catch (e) {
					res = await frappe.db.get_list("Opportunity", {
						fields: ["name", "customer_name", "party_name"],
						or_filters: qTrim ? [["name", "like", `%${qTrim}%`], ["customer_name", "like", `%${qTrim}%`], ["party_name", "like", `%${qTrim}%`]] : [],
						order_by: "modified desc", limit: 50,
					}).catch(() => []);
					res = res.map((r) => ({ v: String(r.name), t: r.name, s: r.customer_name || r.party_name || "" }));
				}
			} else if (kind === "cust") {
				try {
					const r = await frappe.call({
						method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.search_customers_for_list_filter",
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
					if (!qLower || (v + "").toLowerCase().includes(qLower) || (t + "").toLowerCase().includes(qLower) || (s + "").toLowerCase().includes(qLower)) {
						res.push({
							v: String(v),
							t,
							s,
							am: meta ? (meta.am || "") : "",
							territory: meta ? (meta.territory || "") : ""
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
				const tipParts = [r.t];
				if (kind === "cust") {
					if (r.am) tipParts.push(`Account Manager: ${r.am}`);
					if (r.territory) tipParts.push(`Territory: ${r.territory}`);
					if (!r.am && !r.territory && r.s) tipParts.push(r.s);
				} else if (r.s) {
					tipParts.push(r.s);
				}
				return `<button class="op ${on ? "on" : ""}" data-v="${esc(r.v)}" title="${esc(tipParts.join(" · "))}">
					<span class="olv3-lck ${on ? "on" : ""}">${on ? "✓" : ""}</span>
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
			$(e.currentTarget).toggleClass("on", on).find(".olv3-lck").toggleClass("on", on).text(on ? "✓" : "");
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
		const $qClr = $p.find(".olv3-q-clear");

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

	renderListChips() {
		const esc = frappe.utils.escape_html, L = this.listState();
		const chips = []
			.concat(L.dash ? [["Dashboard", L.dash.label || "Committed deals", () => { L.dash = null; }]] : [])
			.concat(L.ids.map((v) => ["ID", v, () => { L.ids = L.ids.filter((x) => x !== v); }]))
			.concat(L.custs.map((v) => ["Customer", (L.custLabel || {})[v] || v, () => { L.custs = L.custs.filter((x) => x !== v); }]))
			.concat((L.owners || []).map((v) => ["Owner", (L.ownerLabel || {})[v] || v, () => { L.owners = L.owners.filter((x) => x !== v); }]))
			.concat((L.status && L.status !== "All") ? [["Status", L.status, () => { L.status = "All"; }]] : [])
			.concat((L.advLabels || []).map((lab, i) => [lab[0], lab[1], () => { L.adv.splice(i, 1); L.advLabels.splice(i, 1); }]));
		const $c = this.$content.find('#olv3-list [data-l="chips"]');
		if (!chips.length) { $c.empty().removeClass("olv3-lchips"); return; }
		$c.addClass("olv3-lchips").html(chips.map((c, i) => `<span class="olv3-lchip"><em>${esc(c[0])}</em>${esc(c[1])}<button data-chip="${i}" aria-label="Remove filter">×</button></span>`).join("")
			+ `<button class="clrall" data-l="clrall">Clear all</button>`);
		$c.off("click").on("click", "[data-chip]", (e) => { chips[+$(e.currentTarget).data("chip")][2](); L.page = 1; this.saveListState(); this.renderList(); })
			.on("click", '[data-l="clrall"]', () => {
				Object.assign(L, { ids: [], dash: null, custs: [], owners: [], status: "All", adv: [], advLabels: [], page: 1, activeSaved: null });
				this.saveListState();
				this.renderList();
			});
	}


	async advFieldList() {
		if (this.advFields) return this.advFields;
		await new Promise((res) => frappe.model.with_doctype("Opportunity", res));
		const OK = ["Data", "Link", "Select", "Date", "Datetime", "Currency", "Int", "Float", "Percent", "Check", "Small Text", "Text", "Long Text", "Dynamic Link", "Autocomplete", "Duration", "Rating"];
		const meta = frappe.get_meta("Opportunity");

		// 1. Standard + Opportunity parent fields
		const stdParentFields = [
			{ doctype: "Opportunity", fieldname: "name", key: "name", label: "ID", fieldtype: "Link", options: "Opportunity" },
			{ doctype: "Opportunity", fieldname: "owner", key: "owner", label: "Created By", fieldtype: "Link", options: "User" },
			{ doctype: "Opportunity", fieldname: "creation", key: "creation", label: "Created Date", fieldtype: "Datetime" },
			{ doctype: "Opportunity", fieldname: "modified", key: "modified", label: "Last Modified Date", fieldtype: "Datetime" },
			{ doctype: "Opportunity", fieldname: "modified_by", key: "modified_by", label: "Last Modified By", fieldtype: "Link", options: "User" },
		];
		const stdFieldNames = new Set(stdParentFields.map((f) => f.fieldname));

		const parentFields = stdParentFields.concat(
			(meta.fields || [])
				.filter((f) => OK.includes(f.fieldtype) && f.label && !f.hidden && !stdFieldNames.has(f.fieldname))
				.map((f) => ({
					doctype: "Opportunity",
					fieldname: f.fieldname,
					key: f.fieldname,
					label: f.label,
					fieldtype: f.fieldtype,
					options: f.options
				}))
		).sort((a, b) => a.label.localeCompare(b.label));

		// 2. Child table fields (matching Frappe / opp_list model)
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
		const $slot = this.$content.find('#olv3-list [data-l="more"]');
		const n = (L.adv || []).length;
		const chev = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>`;
		$slot.html(`<span class="olv3-fb" data-l="advwrap"><button class="olv3-fbtn ${n ? "on" : ""}" data-l="advbtn">
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>
			<span class="lbl">filter</span>${n ? `<span class="bd">${n}</span>` : ""}${chev}</button></span>`);
		$slot.find('[data-l="advbtn"]').on("click", (e) => {
			e.stopPropagation();
			const $w = $slot.find('[data-l="advwrap"]');
			const open = $w.find(".olv3-pop").length;
			this.$content.find("#olv3-list .olv3-pop").remove();
			if (!open) this.openAdv($w);
		});
		this.renderSavedButton();

	}

	async openAdv($host) {
		const esc = frappe.utils.escape_html, L = this.listState();
		const fields = await this.advFieldList();
		const fmeta = (fn) => fields.find((f) => f.key === fn || f.fieldname === fn || (f.doctype + ":" + f.fieldname) === fn) || fields[0];

		// working copy: [key, op, value]
		const rows = (L.adv || []).map((c) => {
			let key = c[0];
			let op = c[1];
			let val = c[2];
			if (c.length >= 4 && c[0] && c[1]) {
				if (c[0] !== "Opportunity") {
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
		if (!rows.length) rows.push(["opportunity_amount", ">=", ""]);

		const $p = $(`<span class="olv3-pop olv3-adv">
			<span class="hd"><b>Advanced filter</b><span>All conditions must match</span></span>
			<span class="rows"></span>
			<span class="af"><button class="clr">Clear all</button><span class="olv3-adv-acts"><button class="cc">Cancel</button><button class="sv" type="button"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>Save as Filter</button><button class="ap">Apply</button></span></span>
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
						<input type="date" data-k="v_start" value="${esc(v0)}" style="font-size:11px;padding:0 3px;height:28px;border:1px solid #dde2f3;border-radius:6px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
						<span style="font-size:11px;color:#8a90ad;flex-shrink:0;">to</span>
						<input type="date" data-k="v_end" value="${esc(v1)}" style="font-size:11px;padding:0 3px;height:28px;border:1px solid #dde2f3;border-radius:6px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
					</span>`;
				}
				return `<span style="display:inline-flex;align-items:center;gap:4px;width:100%;min-width:0;">
					<input ${isNum ? 'type="number"' : 'type="text"'} data-k="v_start" value="${esc(v0)}" placeholder="${isNum ? 'Min' : 'From'}" style="font-size:11.5px;padding:0 6px;height:28px;border:1px solid #dde2f3;border-radius:6px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
					<span style="font-size:11px;color:#8a90ad;flex-shrink:0;">to</span>
					<input ${isNum ? 'type="number"' : 'type="text"'} data-k="v_end" value="${esc(v1)}" placeholder="${isNum ? 'Max' : 'To'}" style="font-size:11.5px;padding:0 6px;height:28px;border:1px solid #dde2f3;border-radius:6px;width:calc(50% - 10px);min-width:0;box-sizing:border-box;">
				</span>`;
			}
			const targetDoc = (f.fieldtype === "Link" && f.options) ? f.options : (f.fieldname === "name" ? "Opportunity" : null);
			if (targetDoc && !["between", "timespan", "fiscal year", "is"].includes(opLower)) {
				const valStr = Array.isArray(v) ? v.join(", ") : (v === undefined ? "" : v);
				return `<div class="olv3-v-link-wrap">
					<input type="text" data-k="v" class="olv3-v-link-input" data-doctype="${esc(targetDoc)}" value="${esc(valStr)}" placeholder="${["in", "not in"].includes(opLower) ? "Select or enter comma-separated" : "Select " + esc(f.label || targetDoc)}" autocomplete="off">
					<div class="olv3-v-link-menu">
						<div class="olv3-v-link-list"></div>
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
					<div class="olv3-f-drop">
						<button type="button" class="olv3-f-btn" data-act="toggle-f">
							<span class="f-txt">${esc(f.label)}</span>
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 9l6 6l6 -6"></path></svg>
						</button>
						<div class="olv3-f-menu">
							<div class="olv3-f-search-wrap">
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><path d="M21 21l-4.35-4.35"></path></svg>
								<input type="text" class="olv3-f-q" placeholder="Search field..." autocomplete="off">
								<button class="olv3-f-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
							</div>
							<div class="olv3-f-list">
								${fields.map((x) => {
					let name = x.label;
					let tag = "";
					if (x.label && x.label.includes(": ")) {
						const parts = x.label.split(": ");
						tag = parts[0];
						name = parts.slice(1).join(": ");
					}
					const isSel = x.key === f.key;
					return `<div class="olv3-f-opt ${isSel ? 'on' : ''}" data-val="${esc(x.key)}" title="${esc(x.label)}">
										<span class="f-name">${esc(name)}</span>
										${tag ? `<span class="f-tag">${esc(tag)}</span>` : ""}
										${isSel ? `<span class="f-chk">✓</span>` : ""}
									</div>`;
				}).join("")}
								<div class="olv3-f-empty">No fields match</div>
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
			const $drop = $(e.currentTarget).closest(".olv3-f-drop");
			const $cr = $(e.currentTarget).closest(".cr");
			const $menu = $drop.find(".olv3-f-menu");
			const wasOpen = $menu.hasClass("open");
			$p.find(".olv3-f-menu, .olv3-v-link-menu").removeClass("open");
			$p.find(".cr").css("z-index", "");
			if (!wasOpen) {
				$cr.css("z-index", "100");
				$menu.addClass("open");
				$menu.find(".olv3-f-q").val("").trigger("focus");
				$menu.find(".olv3-f-q-clear").hide();
				$menu.find(".olv3-f-opt").show();
			}
		});

		$p.on("click", ".olv3-f-menu", (e) => e.stopPropagation());

		$p.on("input", ".olv3-f-q", (e) => {
			const raw = String(e.target.value || "");
			const q = raw.toLowerCase().trim();
			const $menu = $(e.currentTarget).closest(".olv3-f-menu");
			$menu.find(".olv3-f-q-clear").toggle(Boolean(raw.length > 0));
			const $list = $menu.find(".olv3-f-list");
			let count = 0;
			$list.find(".olv3-f-opt").each(function () {
				const val = String($(this).data("val") || "").toLowerCase();
				const txt = $(this).text().toLowerCase();
				const match = !q || txt.includes(q) || val.includes(q);
				$(this).toggle(match);
				if (match) count++;
			});
			$list.find(".olv3-f-empty").toggle(count === 0);
		});

		$p.on("click", ".olv3-f-q-clear", (e) => {
			e.stopPropagation();
			const $wrap = $(e.currentTarget).closest(".olv3-f-search-wrap");
			const $inp = $wrap.find(".olv3-f-q");
			$inp.val("").trigger("focus");
			$(e.currentTarget).hide();
			const $menu = $wrap.closest(".olv3-f-menu");
			$menu.find(".olv3-f-opt").show();
			$menu.find(".olv3-f-empty").hide();
		});

		$p.on("click", ".olv3-f-opt", (e) => {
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
			const $inp = $wrap.find(".olv3-v-link-input");
			const dt = $inp.data("doctype");
			const $menu = $wrap.find(".olv3-v-link-menu");
			const $list = $wrap.find(".olv3-v-link-list");
			$list.html(`<div class="olv3-v-link-loading">Loading...</div>`);
			$menu.addClass("open");
			$wrap.closest(".cr").css("z-index", "100");

			frappe.call({
				type: "GET",
				method: "frappe.desk.search.search_link",
				args: { doctype: dt, txt: q || "", page_length: 25 },
				callback: (r) => {
					const items = (r && r.message) || [];
					if (!items.length) {
						$list.html(`<div class="olv3-v-link-empty">No results found</div>`);
						return;
					}
					$list.html(items.map((item) => `
						<div class="olv3-v-link-opt" data-val="${esc(item.value)}">
							<div class="opt-val">${esc(item.value)}</div>
							${item.description && item.description !== item.value ? `<div class="opt-desc">${esc(item.description)}</div>` : ""}
						</div>
					`).join(""));
				}
			});
		};

		$p.on("focus click", ".olv3-v-link-input", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".olv3-v-link-wrap");
			$p.find(".olv3-f-menu").removeClass("open");
			$p.find(".olv3-v-link-menu").not($wrap.find(".olv3-v-link-menu")).removeClass("open");
			fetchLinkOptions($wrap, $(this).val());
		});

		$p.on("click", ".olv3-v-link-menu", (e) => e.stopPropagation());

		$p.on("input", ".olv3-v-link-input", function () {
			const $wrap = $(this).closest(".olv3-v-link-wrap");
			const i = +$(this).closest(".cr").data("i");
			const val = $(this).val();
			rows[i][2] = val;
			clearTimeout(linkSearchTimer);
			linkSearchTimer = setTimeout(() => {
				const lastWord = val.includes(",") ? val.split(",").pop().trim() : val.trim();
				fetchLinkOptions($wrap, lastWord);
			}, 250);
		});

		$p.on("click", ".olv3-v-link-opt", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".olv3-v-link-wrap");
			const $inp = $wrap.find(".olv3-v-link-input");
			const $menu = $wrap.find(".olv3-v-link-menu");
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
			if (!$(e.target).closest(".olv3-f-drop").length) {
				$p.find(".olv3-f-menu.open").removeClass("open");
			}
			if (!$(e.target).closest(".olv3-v-link-wrap").length) {
				$p.find(".olv3-v-link-menu.open").removeClass("open");
			}
			if (!$(e.target).closest(".olv3-f-drop, .olv3-v-link-wrap").length) {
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
		$p.on("click", "[data-rm]", (e) => { rows.splice(+$(e.currentTarget).data("rm"), 1); draw(); });
		$p.on("click", ".add", () => {
			const firstOpt = ((fields.find(f => f.fieldname === "status") || {}).options || "").split("\n").map(s => s.trim()).filter(Boolean)[0] || "Open";
			rows.push(["status", "=", firstOpt]);
			draw();
		});
		$p.find(".cc").on("click", () => $p.remove());
		$p.find(".clr").on("click", () => { L.adv = []; L.advLabels = []; L.page = 1; this.saveListState(); $p.remove(); this.renderList(); });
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
				return [f.doctype || "Opportunity", f.fieldname, r[1], val, f.key];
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
					else await frappe.db.insert({ doctype: "List Filter", reference_doctype: "Opportunity", filter_name, for_user: me, filters });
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


	async loadSavedFilters(force) {
		if (this.savedFilters && !force) return this.savedFilters;
		this.savedFilters = await frappe.db.get_list("List Filter", {
			fields: ["name", "filter_name", "filters", "for_user"],
			filters: { reference_doctype: "Opportunity" },
			or_filters: [["for_user", "=", frappe.session.user], ["for_user", "is", "not set"]],
			order_by: "filter_name asc", limit: 100,
		}).catch(() => []);
		return this.savedFilters;
	}

	renderSavedButton() {
		const L = this.listState();
		const $slot = this.$content.find('#olv3-list [data-l="more"]');
		// the saved label only stays while the filters still match it
		const sig = JSON.stringify(this.listFilters());
		if (L.activeSaved && L.activeSig !== sig) L.activeSaved = null;
		const $w = $(`<span class="olv3-fb" data-l="svwrap"><button class="olv3-fbtn ${L.activeSaved ? "on" : ""}" data-l="svbtn">
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 7v14l-6 -4l-6 4v-14a4 4 0 0 1 4 -4h4a4 4 0 0 1 4 4z"></path></svg>
			<span class="lbl">${frappe.utils.escape_html(L.activeSaved || "Saved filters")}</span>
			<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg></button></span>`).appendTo($slot);
		$w.find('[data-l="svbtn"]').on("click", (e) => {
			e.stopPropagation();
			const open = $w.find(".olv3-pop").length;
			this.$content.find("#olv3-list .olv3-pop").remove();
			if (!open) this.openSaved($w);
		});
	}

	async openSaved($host) {
		const esc = frappe.utils.escape_html, L = this.listState();
		const me = frappe.session.user;
		const $p = $(`<span class="olv3-pop olv3-sv"><span class="cap">SAVED FILTERS</span>
			<span class="q">
				<input class="olv3-sv-q" placeholder="Search saved filters..." autocomplete="off">
				<button class="olv3-q-clear olv3-sv-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
			</span>
			<span class="lst"><span class="none">Loading…</span></span>
			<span class="save"><span class="lb">Save current filters</span>
			<span class="olv3-sv-save-row"><input placeholder="${this.listFilters().length ? "e.g. My Q4 deals" : "Apply some filters first"}"><button disabled>Save</button></span></span></span>`).appendTo($host);
		this.adjustPopupPosition($p);
		$p.on("click", (e) => e.stopPropagation());
		const fields = await this.advFieldList();
		const label = (fn) => (fields.find((f) => f.fieldname === fn || f.key === fn) || { label: fn }).label;

		const describe = (arr) => arr.map((c) => {
			const [, fn, op, v] = c;
			const val = Array.isArray(v)
				? ((v.filter((x) => x !== null && x !== undefined && x !== "").length > 2)
					? `${v.filter((x) => x !== null && x !== undefined && x !== "").length} selected`
					: v.filter((x) => x !== null && x !== undefined && x !== "").join(", "))
				: String(v === null || v === undefined ? "" : v).replace(/^%|%$/g, "");
			return `${label(fn)} ${op} ${val}`;
		}).join(" · ") || "No conditions";

		const $q = $p.find(".olv3-sv-q");
		const $qClr = $p.find(".olv3-sv-q-clear");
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

		// apply a saved filter → split back into ID / Customer / Status / Advanced
		$p.on("click", "[data-apply]", async (e) => {
			const f = this.savedFilters.find((x) => x.name === $(e.currentTarget).data("apply"));
			let arr = [];
			try { arr = JSON.parse(f.filters || "[]"); } catch (er) { arr = []; }
			Object.assign(L, { ids: [], dash: null, custs: [], status: "All", adv: [], advLabels: [], page: 1 });
			arr.forEach((c) => {
				const [dt, fn, op, v] = c.length === 4 || c.length === 5 ? c : ["Opportunity"].concat(c);
				if (fn === "name" && op === "in") L.ids = [].concat(v);
				else if (fn === "party_name" && op === "in") L.custs = [].concat(v);
				// the Status dropdown is saved as custom_status; the status field is a separate advanced filter
				else if (fn === "custom_status" && op === "=" && L.status === "All") L.status = v;
				else {
					const key = dt && dt !== "Opportunity" ? `${dt}:${fn}` : fn;
					L.adv.push([dt || "Opportunity", fn, op, v, key]);
					L.advLabels.push([`${label(fn)} ${op}`, Array.isArray(v) ? v.join(", ") : String(v).replace(/^%|%$/g, "")]);
				}
			});
			if (L.custs.length) {
				const names = await frappe.db.get_list("Customer", { fields: ["name", "customer_name"], filters: { name: ["in", L.custs] }, limit: L.custs.length });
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

		// save current
		const $in = $p.find(".save input"), $btn = $p.find(".save button");
		const canSave = () => this.listFilters().length && ($in.val() || "").trim();
		$in.on("input", () => $btn.prop("disabled", !canSave()));
		const save = async () => {
			if (!canSave()) return;
			const filter_name = $in.val().trim();
			const filters = JSON.stringify(this.listFilters());
			const existing = (this.savedFilters || []).find((x) => x.filter_name === filter_name && x.for_user === me);
			if (existing) await frappe.db.set_value("List Filter", existing.name, "filters", filters);
			else await frappe.db.insert({ doctype: "List Filter", reference_doctype: "Opportunity", filter_name, for_user: me, filters });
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
	   New Opportunity 5-Step Wizard (from opplistv3newform.md)
	   ========================================================================== */
	async renderNewForm() {
		const me = this;
		const $wrap = this.$content.find("#olv3-new-wrap");
		$wrap.html(`<div class="olv3-loading" style="padding:40px;text-align:center;font-size:14px;color:#6b7190;">Loading wizard…</div>`);

		// Initial mock / fallback data
		const defaultUser = (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.name)) || frappe.session.user || "Niveditha";
		const defaultUserEmail = frappe.session.user || "nivedhitha.d@64network.com";

		const defaultState = {
			step: 1,
			max: 1,
			tried: {},
			cq: "",
			newCustMsg: false,
			cust: "",
			custOwner: "Chennaiah",
			custCity: "Hyderabad",
			custGst: "36AAB1000C1Z1",
			custOrders: 14,
			custSince: 2021,
			custTeam: ["Chennaiah", "Geetha Pudi", "Niveditha"],
			cts: [],
			contacts: [],
			primary: "",
			ctOpen: false,
			ctQ: "",
			addC: false,
			nc: { f: "", l: "", d: "", m: "", e: "", p: false },
			ncTried: false,
			title: "",
			brands: [],
			otype: "Sales",
			source: "Existing Customer",
			stage: "Initial Analysis",
			prob: "40",
			close: "",
			reqDate: "",
			forecast: "Include",
			note: "",
			lines: [],
			addMenu: false,
			adding: false,
			addMode: "New",
			upgradeStep: 0,
			upgradeRenewal: null,
			picked: {},
			pickQ: "",
			fGroup: "All",
			fBrand: "All",
			fTenure: "All",
			cOpen: false,
			editKey: null,
			eDraft: {},
			descKey: null,
			descDraft: "",
			owner: defaultUser,
			ownerEmail: defaultUserEmail,
			ps: "",
			psAuto: false,
			split: "100",
			vis: "Private",
			shared: [],
			done: null,
			company: "64 Network Security Pvt Ltd - TG",
			companiesList: ["64 Network Security Pvt Ltd - TG", "64 Network Security Pvt Ltd - TN", "VAARAAHI CAPITALS PRIVATE LIMITED"],
			recentCustomers: [],
			allCustomers: [],
			itemCatalog: [],
			renewals: [],
			availableUsers: [],
			stagesList: ["Initial Analysis", "POC/Demos/Webinar/Session", "Proposal", "Negotiation", "Order Committed"],
			itemStagesList: ["Initial Analysis", "POC/Demos/Webinar/Session", "Proposal", "Negotiation", "Order Committed", "Closed Won", "Closed Lost", "Dead"],
			typesList: ["Sales", "Maintenance", "Support", "Hub"],
			sourcesList: ["Existing Customer", "Reference", "Cold Calling", "Supplier Reference", "Advertisement", "Exhibition"],
			forecastList: ["Include", "Exclude"],
			brandsList: ["Fortinet", "Sophos", "Cisco", "Microsoft", "Palo Alto"],
			itemGroups: ["Firewall", "Subscriptions", "Switching", "Cloud services", "Accessories", "Support"],
			userRole: "Sales User",
			userIni: defaultUser.split(" ").filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase() || "U"
		};

		me.newFormState = Object.assign({}, defaultState);

		// Fetch meta from backend
		try {
			const metaRes = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_new_opp_meta"
			});
			if (metaRes && metaRes.message) {
				const m = metaRes.message;
				if (m.current_user) {
					me.newFormState.owner = m.current_user.fullname;
					me.newFormState.ownerEmail = m.current_user.email;
					me.newFormState.userRole = m.current_user.role || "Sales User";
					me.newFormState.userIni = m.current_user.ini || "U";
				}
				if (m.current_employee) {
					me.newFormState.current_employee = m.current_employee;
				}
				if (m.current_sales_person) {
					me.newFormState.current_sales_person = m.current_sales_person;
					me.newFormState.team_name = m.current_sales_person.parent_sales_person || "";
					me.newFormState.sales_person = m.current_employee ? m.current_employee.employee_name : (m.current_sales_person.sales_person_name || m.current_sales_person.name);
					me.newFormState.custom_sales_person = m.current_sales_person.name;
					me.newFormState.owner = me.newFormState.sales_person;
				}
				if (m.sales_persons && m.sales_persons.length) {
					me.newFormState.availableUsers = m.sales_persons;
				} else if (m.users && m.users.length) {
					me.newFormState.availableUsers = m.users;
				}
				if (m.recent_customers && m.recent_customers.length) {
					me.newFormState.recentCustomers = m.recent_customers;
				}
				if (m.brands && m.brands.length) {
					me.newFormState.brandsList = m.brands;
				}
				if (m.stages && m.stages.length) {
					me.newFormState.stagesList = m.stages;
					if (!m.stages.includes(me.newFormState.stage)) {
						me.newFormState.stage = m.stages.includes("Initial Analysis") ? "Initial Analysis" : m.stages[0];
					}
				}
				if (m.item_stages && m.item_stages.length) {
					me.newFormState.itemStagesList = m.item_stages;
				}
				if (m.types && m.types.length) {
					me.newFormState.typesList = m.types;
					if (!m.types.includes(me.newFormState.otype)) {
						me.newFormState.otype = m.types.includes("Sales") ? "Sales" : m.types[0];
					}
				}
				if (m.sources && m.sources.length) {
					me.newFormState.sourcesList = m.sources;
					if (!m.sources.includes(me.newFormState.source)) {
						me.newFormState.source = m.sources.includes("Existing Customer") ? "Existing Customer" : m.sources[0];
					}
				}
				if (m.forecast_options && m.forecast_options.length) {
					me.newFormState.forecastList = m.forecast_options;
				}
				if (m.companies && m.companies.length) {
					me.newFormState.companiesList = m.companies;
				}
				if (m.default_company) {
					me.newFormState.company = m.default_company;
				}
				if (m.item_groups && m.item_groups.length) {
					me.newFormState.itemGroups = m.item_groups;
				}
			}
		} catch (e) {
			console.warn("Could not load new opp meta:", e);
		}

		// Initial catalog items (fetches all items from Item doctype)
		try {
			const catRes = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.search_items_catalog_for_opp",
				args: { query: "" }
			});
			if (catRes && catRes.message && catRes.message.length) {
				me.newFormState.itemCatalog = catRes.message;
				const grps = Array.from(new Set(catRes.message.map(x => x.group).filter(Boolean))).sort();
				if (grps.length) me.newFormState.itemGroups = grps;
				const brs = Array.from(new Set(catRes.message.map(x => x.brand).filter(b => b && b !== '—'))).sort();
				if (brs.length) me.newFormState.brandsList = brs;
			}
		} catch (e) {
			console.warn("Could not load item catalog:", e);
		}

		// Fallback sample items if empty
		if (!me.newFormState.itemCatalog || !me.newFormState.itemCatalog.length) {
			me.newFormState.itemCatalog = [
				{ code: "FG-200F", name: "Fortinet FortiGate 200F", brand: "Fortinet", group: "Firewall", tenure: "Perpetual", rate: 476000, desc: "NGFW appliance, 18 x GE RJ45" },
				{ code: "FG-400F", name: "Fortinet FortiGate 400F", brand: "Fortinet", group: "Firewall", tenure: "Perpetual", rate: 812000, desc: "NGFW appliance, 16 x GE RJ45, 8 x 10GE SFP+" },
				{ code: "FC-FG200F-UTP-1Y", name: "FortiGate 200F UTP bundle, 1 yr", brand: "Fortinet", group: "Subscriptions", tenure: "1 year", rate: 86000, desc: "Unified threat protection + FortiCare" },
				{ code: "FC-FG200F-UTP-3Y", name: "FortiGate 200F UTP bundle, 3 yr", brand: "Fortinet", group: "Subscriptions", tenure: "3 years", rate: 210000, desc: "Unified threat protection + FortiCare" },
				{ code: "C9200L-24P-4G", name: "Catalyst 9200L 24-port PoE+", brand: "Cisco", group: "Switching", tenure: "Perpetual", rate: 142000, desc: "24 x GE PoE+, 4 x 1G uplinks" },
				{ code: "PA-440", name: "PA-440 next-gen firewall", brand: "Palo Alto", group: "Firewall", tenure: "Perpetual", rate: 168000, desc: "8 x GE, 2.4 Gbps firewall" },
				{ code: "M365-BP-M", name: "Microsoft 365 Business Premium", brand: "Microsoft", group: "Cloud services", tenure: "Monthly", rate: 1800, desc: "Per user per month" },
				{ code: "SOPH-IX-ADV-1Y", name: "Sophos Intercept X Advanced", brand: "Sophos", group: "Subscriptions", tenure: "1 year", rate: 2100, desc: "Per seat, endpoint protection" },
				{ code: "XGS-2100", name: "Sophos XGS 2100 firewall", brand: "Sophos", group: "Firewall", tenure: "Perpetual", rate: 210000, desc: "Desktop firewall, 8 x GE" },
				{ code: "SFP-10G-SR", name: "10GE SFP+ SR transceiver", brand: "Fortinet", group: "Accessories", tenure: "Perpetual", rate: 9800, desc: "Short range, multimode" }
			];
		}

		// Read URL query parameters to prefill the wizard (e.g. from Customer List)
		const params = new URLSearchParams(window.location.search);
		let customerParam = params.get("customer") || params.get("customer_name") || params.get("party_name") || params.get("name1") || "";
		let contactParam = params.get("contact") || params.get("contact_id") || params.get("user_name") || "";

		// Also check if filters=[["Opportunity","party_name","=","..."]] was passed to /new
		const filtersRaw = params.get("filters") || "";
		if (filtersRaw) {
			try {
				let parsed = null;
				try { parsed = JSON.parse(filtersRaw); } catch (e1) {
					try { parsed = JSON.parse(decodeURIComponent(filtersRaw)); } catch (e2) { }
				}
				if (parsed && Array.isArray(parsed)) {
					parsed.forEach(c => {
						if (!c) return;
						const fn = Array.isArray(c) ? (c.length >= 4 ? c[1] : c[0]) : (c.fieldname || "");
						const val = Array.isArray(c) ? (c.length >= 4 ? c[3] : c[c.length - 1]) : c.value;
						if ((fn === "party_name" || fn === "customer") && val && !customerParam) {
							customerParam = Array.isArray(val) ? val[0] : val;
						}
						if ((fn === "user_name" || fn === "contact") && val && !contactParam) {
							contactParam = Array.isArray(val) ? val[0] : val;
						}
					});
				}
			} catch (e) { }
		}

		if (customerParam) {
			try { customerParam = decodeURIComponent(customerParam).trim(); } catch (e) { customerParam = customerParam.trim(); }
		}
		if (contactParam) {
			try { contactParam = decodeURIComponent(contactParam).trim(); } catch (e) { contactParam = contactParam.trim(); }
		}

		if (customerParam) {
			await me.selectCustomerInNewForm(customerParam, contactParam);
		}

		// Optional other params from URL
		const titleParam = params.get("title") || params.get("subject") || "";
		if (titleParam) {
			try { me.newFormState.title = decodeURIComponent(titleParam).trim(); } catch (e) { me.newFormState.title = titleParam.trim(); }
		}
		const sourceParam = params.get("source") || "";
		if (sourceParam) {
			try { me.newFormState.source = decodeURIComponent(sourceParam).trim(); } catch (e) { me.newFormState.source = sourceParam.trim(); }
		}
		const companyParam = params.get("company") || "";
		if (companyParam) {
			try { me.newFormState.company = decodeURIComponent(companyParam).trim(); } catch (e) { me.newFormState.company = companyParam.trim(); }
		}

		me.renderNewFormDOM();
	}

	renderNewFormDOM() {
		const me = this;
		const S = me.newFormState;
		const esc = frappe.utils.escape_html;
		const $wrap = this.$content.find("#olv3-new-wrap");

		const PAL = [['#fff1f2', '#c81e3a'], ['#e0f2fe', '#0369a1'], ['#eef2ff', '#3730a3'], ['#ecfdf5', '#047857'], ['#fff7ed', '#c2410c'], ['#fdf4ff', '#a21caf'], ['#f0fdfa', '#0f766e'], ['#fefce8', '#a16207']];
		const brandCol = (b) => {
			if (!b) return ['#f1f3f9', '#4b5270'];
			let h = 0;
			for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997;
			return PAL[h % PAL.length];
		};
		const bChip = (b, sm) => {
			const c = brandCol(b);
			return `display: inline-flex; align-items: center; gap: 5px; border-radius: 6px; padding: ${sm ? '1px 6px' : '2px 8px'}; font-size: ${sm ? '10px' : '12px'}; font-weight: 700; white-space: nowrap; background: ${c[0]}; color: ${c[1]};`;
		};
		const bDot = (b) => `width: 7px; height: 7px; border-radius: 50%; background: ${brandCol(b)[1]};`;
		const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
		const ini = (n) => (n || '').replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'U';

		const SHORT = {
			Firewall: 'Next Gen Firewall',
			Subscriptions: 'Security subscription',
			Switching: 'Network switch',
			'Cloud services': 'Cloud licence',
			Accessories: 'Accessory',
			Support: 'Support contract'
		};
		const htmlToPlain = (str) => {
			if (!str) return '';
			let t = String(str)
				.replace(/<br\s*\/?>/gi, '\n')
				.replace(/<\/p>/gi, '\n')
				.replace(/<\/div>/gi, '\n')
				.replace(/<\/li>/gi, '\n')
				.replace(/<li[^>]*>/gi, '• ')
				.replace(/<[^>]*>/g, '')
				.replace(/&nbsp;/gi, ' ')
				.replace(/&amp;/gi, '&')
				.replace(/&lt;/gi, '<')
				.replace(/&gt;/gi, '>')
				.replace(/&quot;/gi, '"')
				.replace(/&#39;/gi, "'");
			return t.split('\n').map(l => l.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
		};

		const TYPEC = {
			New: ['#e8edff', '#2f4de0', '+', 'From the item list, with brand and price'],
			Renewal: ['#d9f7ea', '#047857', '↻', 'Renew an active renewal as it is'],
			Additional: ['#e6f6f4', '#0f766e', '⊕', 'More qty on an existing subscription'],
			Upgrade: ['#f3e8ff', '#6d28d9', '↑', 'Move an existing item to a higher edition']
		};

		const STC = {
			'Initial Analysis': ['#f1f3f9', '#4b5270'],
			Qualification: ['#e0f2fe', '#0369a1'],
			Proposal: ['#e8edff', '#2f4de0'],
			Negotiation: ['#fff1d6', '#92400e'],
			'Order Committed': ['#ecfeff', '#0e7490']
		};

		const IC = {
			fw: 'M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2zM7 9h.01M11 9h.01M15 17h.01M3 15h18v4h-18z',
			sh: 'M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3',
			mod: 'M7 9h10v6h-10zM4 12h3M17 12h3M10 9v-3M14 9v-3'
		};

		const CHAIN = {
			'Niveditha': ['Chennaiah', 'Srikanth Mandala', 'Aravind'],
			'Geetha Pudi': ['Srikanth Mandala', 'Aravind'],
			'Abisheck': ['Geetha Pudi', 'Srikanth Mandala', 'Aravind'],
			'User A': ['Geetha Pudi', 'Srikanth Mandala', 'Aravind'],
			'Kavitha Pindi': ['Srikanth Mandala', 'Aravind'],
			'Harsha V': ['Kavitha Pindi', 'Srikanth Mandala', 'Aravind']
		};
		const NOREP = { 'Chennaiah': true };

		const lineAmt = (l) => (parseFloat(l.qty) || 0) * (parseFloat(l.rate) || 0);
		const lineBuy = (l) => (parseFloat(l.qty) || 0) * (parseFloat(l.bp) || 0);
		const total = S.lines.reduce((t, l) => t + lineAmt(l), 0);
		const buyTotal = S.lines.reduce((t, l) => t + lineBuy(l), 0);
		const marginTotal = S.lines.filter(l => parseFloat(l.bp) > 0).reduce((t, l) => t + lineAmt(l) - lineBuy(l), 0);
		const isGlobal = S.vis === 'Global';
		const splitN = Math.max(0, Math.min(100, parseInt(S.split, 10) || 0));

		// Step validations
		const errs = {
			1: [!S.cust && 'c', S.cust && !S.cts.length && 'p'].filter(Boolean),
			2: [!S.title.trim() && 't'].filter(Boolean),
			3: [S.lines.some((l) => !l.fc || !l.exp) && 'f'].filter(Boolean),
			4: [],
			5: []
		};
		const isShowErr = (st, k) => !!S.tried[st] && errs[st].indexOf(k) >= 0;
		const stepOk = (n) => errs[n].length === 0;

		// Who will see this deal list
		const see = [];
		const addSee = (name, why, kind) => {
			if (!see.some((x) => x.name === name)) see.push({ name, why, kind });
		};
		addSee(S.owner, 'Owner', 'own');
		if (isGlobal) {
			addSee('Everyone', 'Global record', 'glob');
		} else {
			const chainAll = CHAIN[S.owner] || ['Srikanth Mandala', 'Aravind'];
			chainAll.forEach((p) => { if (!NOREP[p]) addSee(p, 'Reports to', 'rep'); });
			if (S.custTeam && S.custTeam.length) {
				S.custTeam.forEach((p) => addSee(p, 'Customer team', 'ct'));
			}
			if (S.ps) addSee(S.ps, 'Pre-sales', 'ps');
			(S.shared || []).forEach((p) => addSee(p, 'Shared', 'sh'));
			addSee('Accounts User / Manager', 'Role', 'rep');
		}

		const TAG = {
			own: ['#e3f5ea', '#0f6b3a'],
			rep: ['#eef2ff', '#2f4de0'],
			ct: ['#e1f4ef', '#0b5d52'],
			ps: ['#f1e6fb', '#7a2fb8'],
			sh: ['#fff1d6', '#92400e'],
			glob: ['#e3f5ea', '#0f6b3a']
		};

		const primContactObj = S.contacts.find(x => x.id === S.primary) || S.contacts[0] || null;
		const primName = primContactObj ? primContactObj.name : '';

		// Wizard Steps Meta
		const STEPS = [
			['Customer', S.cust || 'Customer & contact'],
			['Details', S.title || 'Subject & notes'],
			['Items', S.lines.length ? S.lines.length + ' items · ' + inr(total) : 'Optional'],
			['Team & access', S.owner + (S.ps ? ' + ' + S.ps : '')],
			['Review', 'Check & create']
		];

		const headIni = S.cust ? ini(S.cust) : '+';
		const headTitle = S.title || (S.cust ? 'New opportunity for ' + esc(S.cust) : 'New opportunity');
		const headSub = S.cust
			? `${esc(S.custOwner)}’s customer · ${esc(S.custCity)} · Customer since ${S.custSince} · ${S.custOrders} orders`
			: 'Start by choosing the customer';

		// Foot hint text
		const footHints = {
			1: 'Required: customer and at least 1 contact (primary)',
			2: 'Required: subject',
			3: 'Items are optional · forecast and expected date are required for each item',
			4: 'Defaults are filled from the customer team',
			5: 'Creating saves the opportunity and opens it'
		};
		const footHint = footHints[S.step] || '';

		const nextLabel = S.step === 5 ? 'Create opportunity' : (S.step === 3 && !S.lines.length ? 'Skip items ›' : 'Next ›');

		// Build HTML
		let html = `
		<div class="ow-topbar">
			<span class="ow-crumb">
				<a href="/app/opp-list-v3" class="ow-crumb-back" data-act="back-to-list">‹ Opportunities</a>
				<span>›</span>
				<b style="color: #161a33">New Opportunity</b>
			</span>
			<span class="ow-user-pill">
				<span class="ow-user-badge">${esc(S.userIni)}</span>
				Creating as <b style="color: #161a33">${esc(S.owner)}</b> · ${esc(S.userRole)}
			</span>
		</div>

		<div class="ow-layout">
			<div class="ow-col-main">
				<!-- Header Card -->
				<div class="ow-card ow-head-card">
					<span class="ow-head-avatar">${esc(headIni)}</span>
					<div style="flex: 1 1 auto; min-width: 0;">
						<div class="ow-head-title" style="font-family: Syne, sans-serif; font-size: 18px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(headTitle)}</div>
						<div class="ow-head-sub" style="font-size: 11px; color: #4b5270; margin-top: 2px">${esc(headSub)}</div>
					</div>
					<span class="ow-head-step" style="font-size: 11px; color: #6b7190; white-space: nowrap">Step <b style="color: #161a33">${S.step}</b> of 5</span>
				</div>

				<!-- Wizard steps nav -->
				<nav aria-label="Wizard steps" class="ow-card ow-steps-nav">
					${STEPS.map(([t, sub], i) => {
			const n = i + 1;
			const cur = S.step === n;
			const doneS = n < S.step || (n <= S.max && stepOk(n) && n !== S.step && n < S.max);
			const locked = n > S.max;
			const mark = doneS && !cur ? '✓' : String(n);
			return `
						<button class="ow-step-btn ${cur ? 'current' : ''} ${locked ? 'locked' : ''}" data-act="go-step" data-step="${n}" ${locked ? 'disabled' : ''}>
							<span class="ow-step-dot ${doneS && !cur ? 'done' : ''}">${mark}</span>
							<span class="ow-step-text" style="min-width: 0; text-align: left">
								<b class="ow-step-title" style="display: block; font-size: 12px; white-space: nowrap">${esc(t)}</b>
								<span class="ow-step-sub" style="display: block; font-size: 10.5px; color: #6b7190; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(sub)}</span>
							</span>
						</button>`;
		}).join('')}
				</nav>

				${S.done ? `
				<!-- Success Banner -->
				<div role="status" class="ow-card" style="display: flex; align-items: center; gap: 14px; background: #ecfdf5; border-color: #a7f3d0">
					<span style="width: 34px; height: 34px; border-radius: 50%; background: #10b981; color: #ffffff; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center">✓</span>
					<span style="flex: 1 1 auto">
						<b style="font-family: Syne, sans-serif; font-size: 15px">${esc(S.done.id)} ${esc(S.done.verb)}</b>
						<span style="display: block; font-size: 12px; color: #2a3050; margin-top: 2px">${esc(S.done.text)}</span>
					</span>
					<a href="/app/opp-list-v3/${encodeURIComponent(S.done.id)}" data-act="open-created-opp" style="height: 34px; padding: 0 14px; border-radius: 8px; background: #2f4de0; color: #ffffff; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; text-decoration: none">Open opportunity</a>
					<button data-act="create-another" style="height: 34px; padding: 0 14px; border-radius: 8px; border: 1px solid #c7d2fe; background: #ffffff; color: #2f4de0; font-size: 12px; font-weight: 700">Create another</button>
				</div>
				` : ''}

				<!-- STEP 1: Customer & contact -->
				${S.step === 1 ? `
				<section class="ow-card" aria-labelledby="h1">
					<h2 id="h1" class="ow-h">Customer &amp; contact</h2>
					<div class="ow-sub">Opportunity from: Customer. Pick the customer, then the contact person.</div>
					
					<div style="position: relative; margin-top: 12px">
						${!S.cust ? `
						<span class="ow-combobox ow-cq-box" style="display: flex; align-items: center; gap: 8px; height: 40px; box-sizing: border-box; border-radius: 10px; padding: 0 12px; background: #ffffff; border: 1px solid ${S.cOpen ? '#2f4de0; box-shadow: 0 0 0 3px rgba(47,77,224,.12)' : (isShowErr(1, 'c') ? '#fca5a5' : '#dfe3f0')}">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"></circle><path d="M21 21l-6 -6"></path></svg>
							<input role="combobox" aria-label="Customer" class="ow-cq-input" value="${esc(S.cq)}" placeholder="Search 70,412 customers by name, city, GSTIN or phone" style="border: none; outline: none; background: transparent; font-size: 13px; color: #161a33; width: 100%">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>
						</span>

						<div role="listbox" aria-label="Customers" class="ow-cust-dropdown" style="display: ${S.cOpen ? 'block' : 'none'}; position: absolute; top: calc(100% + 6px); left: 0; right: 0; background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; box-shadow: 0 14px 36px rgba(29,43,134,0.16); z-index: 40; overflow: hidden">
							<div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #f6f8fc; font-size: 11px; font-weight: 700; color: #6b7190">
								<span class="ow-cust-head">${S.cq.trim() ? `${(S.allCustomers && S.allCustomers.length ? S.allCustomers.length : 0)} matches for "${esc(S.cq.trim())}"` : 'RECENT CUSTOMERS'}</span>
								<button data-act="close-c" style="border: none; background: transparent; color: #8a90ad; font-size: 15px; padding: 0">×</button>
							</div>
							<div class="ow-cust-rows" style="max-height: 260px; overflow-y: auto;">
								${me.renderCustomerDropdownRows()}
							</div>
							<div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; border-top: 1px solid #eef1fb; background: #fbfcff; font-size: 11px; color: #6b7190">
								<span class="ow-cust-foot">${S.cq.trim().length >= 2 ? `Showing ${(S.allCustomers && S.allCustomers.length ? S.allCustomers.length : 0)} matches` : 'Type 2+ letters to search customers'}</span>
								<button data-act="new-cust-btn" style="border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 12px; font-weight: 700">+ New customer</button>
							</div>
						</div>
						` : `
						<div style="display: flex; align-items: center; gap: 10px; padding: 9px 10px; border: 2px solid #2f4de0; border-radius: 10px; background: #ffffff">
							<span style="width: 34px; height: 34px; flex: 0 0 auto; border-radius: 9px; background: #2f4de0; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700">${esc(ini(S.custName || S.cust))}</span>
							<span style="flex: 1 1 auto; min-width: 0">
								<b style="display: block; font-size: 13px; color: #161a33">${esc(S.custName || S.cust)}</b>
								<span style="display: block; font-size: 11px; color: #6b7190">${esc(S.custCity || 'Hyderabad')} · GSTIN ${esc(S.custGst || '36AAB1111C1Z3')} · ${S.custOrders || 0} orders · owner ${esc(S.custOwner)}</span>
							</span>
							<span style="background: #fff4d6; color: #92400e; border-radius: 5px; padding: 1px 7px; font-size: 10px; font-weight: 700">Existing customer</span>
							<button data-act="change-cust" style="height: 28px; padding: 0 10px; border-radius: 7px; border: 1px solid #c7d2fe; background: #eef2ff; color: #2f4de0; font-size: 11px; font-weight: 700">Change</button>
						</div>
						`}
					</div>

					${S.newCustMsg ? `
					<div style="margin-top: 8px; font-size: 11px; color: #6b7190">Opens the Customer form in a new tab; you can select it here once created.</div>
					` : ''}

					${isShowErr(1, 'c') ? `
					<div class="ow-err" style="margin-top: 8px">Select a customer</div>
					` : ''}

					${S.cust ? `
					<div style="margin-top: 14px; padding-top: 12px; border-top: 1px solid #eef0f6">
						<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 11px">
							<span style="color: #6b7190">Customer owner</span><b>${esc(S.custOwner)}</b>
							<span style="color: #c3c9de">|</span>
							<span style="color: #6b7190">Customer team</span>
							${(S.custTeam || []).map(m => `
								<span style="height: 20px; display: inline-flex; align-items: center; padding: 0 7px; border-radius: 999px; background: #e1f4ef; color: #0b5d52; font-size: 10.5px; font-weight: 700">${esc(m)}</span>
							`).join('')}
						</div>

						<div style="display: flex; justify-content: space-between; align-items: baseline; margin-top: 14px">
							<span style="font-size: 12px; font-weight: 700">Contact persons * <span style="font-weight: 500; color: #6b7190">— pick one or more; mark one as primary</span></span>
							<span style="font-size: 11px; color: #6b7190">${S.cts.length ? `${S.cts.length} selected ${primName ? `· primary ${esc(primName)}` : ''}` : `${S.contacts.length} contacts on file`}</span>
						</div>

						<div class="ow-ct-search-row" style="position: relative; display: flex; gap: 8px; margin-top: 6px">
							<span class="ow-combobox ow-ct-box" style="flex: 1 1 auto; display: flex; align-items: center; gap: 8px; height: 40px; box-sizing: border-box; border-radius: 10px; padding: 0 12px; background: #ffffff; border: 1px solid ${S.ctOpen ? '#2f4de0; box-shadow: 0 0 0 3px rgba(47,77,224,.12)' : (isShowErr(1, 'p') ? '#fca5a5' : '#dfe3f0')}">
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"></circle><path d="M21 21l-6 -6"></path></svg>
								<input role="combobox" aria-label="Contacts" class="ow-ctq-input" value="${esc(S.ctQ)}" placeholder="Search ${S.contacts.length} contacts by name, designation, mobile or email" style="border: none; outline: none; background: transparent; font-size: 13px; color: #161a33; width: 100%">
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>
							</span>
							<button data-act="open-add-contact" style="flex: 0 0 auto; height: 40px; padding: 0 14px; border-radius: 10px; border: 1px dashed #9aa6c4; background: #ffffff; color: #2f4de0; font-size: 12px; font-weight: 700">+ Add contact</button>

							<div role="listbox" aria-multiselectable="true" aria-label="Contacts of the customer" class="ow-ct-dropdown" style="display: ${S.ctOpen ? 'block' : 'none'}; position: absolute; top: calc(100% + 6px); left: 0; right: 0; max-height: 280px; overflow-y: auto; background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; box-shadow: 0 14px 36px rgba(29,43,134,0.16); z-index: 40">
								<div style="position: sticky; top: 0; display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #f6f8fc; font-size: 11px; font-weight: 700; color: #6b7190">
									<span class="ow-ct-head">${S.contacts.length} contacts · tick to select</span>
									<button data-act="close-ct" style="border: none; background: transparent; color: #2f4de0; font-size: 11px; font-weight: 700; padding: 0">Done</button>
								</div>
								<div class="ow-ct-rows">
									${me.renderContactDropdownRows()}
								</div>
							</div>
						</div>

						${S.cts.length ? `
						<div style="display: flex; flex-direction: column; gap: 6px; margin-top: 8px">
							${S.cts.map(id => {
			const c = S.contacts.find(x => x.id === id);
			if (!c) return '';
			const isPrim = (S.primary === id);
			return `
								<div style="display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; ${isPrim ? 'border: 2px solid #2f4de0; background: #f5f7ff' : 'border: 1px solid #e6e9f2; background: #ffffff'}">
									<span style="width: 30px; height: 30px; flex: 0 0 auto; border-radius: 50%; background: #e8edff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700">${esc(c.ini || ini(c.name))}</span>
									<span style="flex: 1 1 auto; min-width: 0">
										<b style="font-size: 12.5px">${esc(c.name)}</b>
										<span style="font-size: 11px; color: #6b7190"> · ${esc(c.des || '')}</span>
										<span style="display: block; font-size: 11px; color: #4b5270">${esc(c.mob || '')} · ${esc(c.email || '')}</span>
									</span>
									${isPrim ? `
									<span style="display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 9px; border-radius: 999px; background: #2f4de0; color: #ffffff; font-size: 11px; font-weight: 700">★ Primary</span>
									` : `
									<button data-act="make-primary" data-id="${esc(id)}" style="height: 24px; padding: 0 9px; border-radius: 999px; border: 1px solid #c7d2fe; background: #ffffff; color: #2f4de0; font-size: 11px; font-weight: 700">☆ Make primary</button>
									`}
									<button data-act="remove-contact" data-id="${esc(id)}" aria-label="Remove ${esc(c.name)}" style="width: 24px; height: 24px; padding: 0; border-radius: 6px; border: 1px solid #fde2e2; background: #fff5f5; color: #be123c; font-size: 13px">×</button>
								</div>`;
		}).join('')}
						</div>
						` : ''}

						${isShowErr(1, 'p') ? `
						<div class="ow-err" style="margin-top: 8px">You must have to add at least 1 contact detail in the contact list.</div>
						` : ''}
					</div>
					` : ''}
				</section>
				` : ''}

				<!-- STEP 2: Opportunity details -->
				${S.step === 2 ? `
				<section class="ow-card" aria-labelledby="h2">
					<h2 id="h2" class="ow-h">Opportunity details</h2>
					<div class="ow-sub">A short subject and anything the team should know.</div>
					
					<div style="display: flex; flex-direction: column; gap: 14px; margin-top: 14px; max-width: 760px">
						<label style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050">
							<span>Subject <span style="color: #be123c">*</span></span>
							<input class="ei ow-subject-input" type="text" value="${esc(S.title)}" placeholder="e.g. Firewall refresh for 3 branches" style="height: 38px; font-size: 13px; ${isShowErr(2, 't') ? 'border-color:#fca5a5;background:#fff7f7;' : ''}">
						</label>
						${isShowErr(2, 't') ? `
						<div class="ow-err" style="margin-top: -8px">Enter a subject</div>
						` : ''}

						<label style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050">
							<span>Company <span style="color: #be123c">*</span></span>
							<select class="ei ow-company-select" style="height: 38px; font-size: 13px; border-radius: 9px; padding: 0 10px; background: #ffffff; color: #161a33; border: 1px solid #dfe3f0">
								${(S.companiesList && S.companiesList.length ? S.companiesList : ['64 Network Security Pvt Ltd - TG', '64 Network Security Pvt Ltd - TN', 'VAARAAHI CAPITALS PRIVATE LIMITED']).map(comp => `
									<option value="${esc(comp)}" ${(S.company === comp) ? 'selected' : ''}>${esc(comp)}</option>
								`).join('')}
							</select>
						</label>

						<label style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050">
							<span>Notes</span>
							<textarea class="ei ow-note-input" rows="6" placeholder="Requirement, users and sites, current setup, competitor, anything pre-sales should know…" style="height: auto; padding: 10px 12px; font-size: 13px; line-height: 1.5; resize: vertical">${esc(typeof S.note === 'string' ? S.note : '')}</textarea>
						</label>
					</div>
				</section>
				` : ''}

				<!-- STEP 3: Opportunity Items -->
				${S.step === 3 ? `
				<section style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px" aria-labelledby="h3">
					<div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px">
						<div>
							<h2 id="h3" class="ow-h">Opportunity Items <span style="color: #8a90ad; font-weight: 500; font-family: 'DM Sans', sans-serif; font-size: 13px">(${S.lines.length})</span></h2>
							<div class="ow-sub">Optional now — you can add items later from the opportunity.</div>
						</div>
						<span style="position: relative">
							<button data-act="toggle-add-menu" style="height: 28px; padding: 0 10px; border-radius: 7px; border: 1px solid #2f4de0; background: #ffffff; color: #2f4de0; font-size: 11px; font-weight: 700; display: flex; align-items: center; gap: 5px">
								+ Add Item
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>
							</button>
							${S.addMenu ? `
							<span style="position: absolute; top: calc(100% + 6px); right: 0; width: 270px; background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; box-shadow: 0 14px 36px rgba(29,43,134,0.16); z-index: 30; overflow: hidden; display: flex; flex-direction: column">
								${Object.keys(TYPEC).map(k => `
								<button data-act="open-add-mode" data-mode="${esc(k)}" style="display: flex; align-items: center; gap: 10px; padding: 9px 12px; border: none; border-bottom: 1px solid #f1f3fa; background: #ffffff; text-align: left">
									<span style="width: 32px; height: 32px; border-radius: 9px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; background: ${TYPEC[k][0]}; color: ${TYPEC[k][1]}">${TYPEC[k][2]}</span>
									<span>
										<span style="display: block; font-size: 12px; font-weight: 700; color: #161a33">${esc(k)}</span>
										<span style="display: block; font-size: 11px; color: #8a90ad; margin-top: 1px">${esc(TYPEC[k][3])}</span>
									</span>
								</button>
								`).join('')}
							</span>
							` : ''}
						</span>
					</div>

					<div class="ow-table-scroll-wrap">
						<div class="ow-items-head-grid" style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 56px 104px 104px 100px 116px 28px; gap: 8px; padding: 7px 16px; background: #f6f8fc; border-top: 1px solid #eef1f6; border-bottom: 1px solid #eef1f6; font-size: 10px; font-weight: 600; color: #4b5270">
							<span>#</span><span>Product / Description</span><span style="text-align: right">Qty</span><span style="text-align: right">Sell Price</span><span style="text-align: right">Buy Price</span><span style="text-align: right">Margin</span><span style="text-align: center">Stage</span><span></span>
						</div>

						<div class="ow-items-body">
							${S.lines.length ? S.lines.map((it, idx) => me.renderItemRow(it, idx)).join('') : `
							<div style="padding: 18px 16px; font-size: 12px; color: #6b7190">
								No items yet. Use <b style="color: #2f4de0">+ Add Item</b> to pick New items from the item list, or Renewal / Additional / Upgrade from this customer's renewals.
							</div>
							`}
						</div>
					</div>

					${isShowErr(3, 'f') ? `
					<div role="alert" style="margin: 10px 16px; padding: 9px 12px; border-radius: 9px; background: #fff1f2; color: #be123c; font-size: 12px; font-weight: 600">
						⚠ Forecast and expected date are required for each item — click ✎ on the row
					</div>
					` : ''}

					${S.lines.length ? `
					<div class="ow-items-totals-bar" style="display: flex; justify-content: flex-end; gap: 22px; padding: 10px 16px; font-size: 12px; color: #4b5270; border-top: 1px solid #eef1f6;">
						<span>Sell <b style="color: #161a33">${inr(total)}</b></span>
						<span>Buy <b style="color: #161a33">${inr(buyTotal)}</b></span>
						<span>Margin <b style="color: ${marginTotal < 0 ? '#be123c' : '#047857'}">${inr(marginTotal)}</b></span>
					</div>
					` : ''}
				</section>
				` : ''}

				<!-- STEP 4: Team & access -->
				${S.step === 4 ? `
				<section class="ow-card" aria-labelledby="h4">
					<h2 id="h4" class="ow-h">Team &amp; access</h2>
					<div class="ow-sub">Who owns the deal and who can see it. The panel on the right updates as you change these.</div>
					
					<div class="ow-team-grid" style="display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 12px 14px; align-items: center; margin-top: 14px">
						<span style="color: #6b7190">Owner</span>
						<select class="ei ow-owner-select" style="max-width: 320px">
							${(S.availableUsers && S.availableUsers.length ? S.availableUsers : [
					{ name: 'nivedhitha.d@64network.com', fullname: 'Niveditha' },
					{ name: 'chennaiah.k@64network.com', fullname: 'Chennaiah' },
					{ name: 'geetha.p@64network.com', fullname: 'Geetha Pudi' },
					{ name: 'kavitha.p@64network.com', fullname: 'Kavitha Pindi' },
					{ name: 'harsha.v@64network.com', fullname: 'Harsha V' }
				]).map(u => `
								<option value="${esc(u.fullname)}" data-email="${esc(u.name)}" ${S.owner === u.fullname ? 'selected' : ''}>${esc(u.fullname)}</option>
							`).join('')}
						</select>

						<span style="color: #6b7190">Reports to</span>
						<span style="color: #2a3050">${esc((CHAIN[S.owner] || ['Srikanth Mandala', 'Aravind']).join(' → '))}</span>

						<span style="color: #6b7190">Pre-sales</span>
						<span style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
							${S.ps ? `
							<span style="display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 4px 0 9px; border-radius: 999px; background: #f1e6fb; color: #7a2fb8; font-size: 11px; font-weight: 700">
								${esc(S.ps)} · read + notes
								<button data-act="clear-ps" aria-label="Remove pre-sales" style="width: 16px; height: 16px; border-radius: 50%; border: none; background: #ffffff; color: #7a2fb8; padding: 0; font-size: 11px; line-height: 1">×</button>
							</span>
							<span style="font-size: 11px; color: #6b7190">${S.psAuto ? `Added automatically — ${esc(S.cust)} is in his customer team` : 'Added by you'}</span>
							` : `
							<select data-act="pick-ps" aria-label="Add pre-sales" style="height: 24px; border: 1px dashed #b98ad9; border-radius: 999px; padding: 0 6px; font-size: 11px; font-weight: 700; color: #7a2fb8; background: #ffffff">
								<option value="">+ Add pre-sales</option>
								${(S.availableUsers && S.availableUsers.length ? S.availableUsers : []).filter(u => u.fullname !== S.owner).map(u => `
									<option value="${esc(u.fullname)}">${esc(u.fullname)}</option>
								`).join('')}
							</select>
							`}
						</span>

						<span style="color: #6b7190">Sales team</span>
						<span style="display: flex; align-items: center; gap: 8px">
							<b>${esc(S.owner)}</b>
							<input class="ei ow-split-input" type="number" min="0" max="100" value="${esc(S.split)}" aria-label="Owner share percent" style="width: 64px">
							<span>%</span>
							${S.ps && splitN < 100 ? `
							<span style="color: #6b7190">· ${esc(S.ps)} ${100 - splitN}%</span>
							` : ''}
						</span>

						<span style="color: #6b7190">Visibility</span>
						<span role="group" aria-label="Visibility" style="display: inline-grid; grid-template-columns: repeat(2, 104px); gap: 3px; padding: 3px; background: #f1f3f9; border-radius: 8px; width: max-content">
							<button data-act="set-vis" data-val="Private" style="height: 28px; border: none; border-radius: 6px; font-size: 11px; font-weight: 700; ${!isGlobal ? 'background: #ffffff; color: #2f4de0; box-shadow: 0 1px 2px rgba(16,22,40,0.12)' : 'background: transparent; color: #6b7190'}">Private</button>
							<button data-act="set-vis" data-val="Global" style="height: 28px; border: none; border-radius: 6px; font-size: 11px; font-weight: 700; ${isGlobal ? 'background: #ffffff; color: #2f4de0; box-shadow: 0 1px 2px rgba(16,22,40,0.12)' : 'background: transparent; color: #6b7190'}">Global</button>
						</span>

						<span style="color: #6b7190; align-self: start; padding-top: 4px">Share with</span>
						<span style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px">
							${isGlobal ? `
							<span style="font-size: 11px; color: #6b7190">Everyone can see it (Global)</span>
							` : `
							${(S.shared || []).map(p => `
							<span style="display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 4px 0 9px; border-radius: 999px; background: #fff1d6; color: #92400e; font-size: 11px; font-weight: 700">
								${esc(p)}
								<button data-act="remove-share" data-val="${esc(p)}" style="width: 16px; height: 16px; border-radius: 50%; border: none; background: #ffffff; color: #92400e; padding: 0; font-size: 11px; line-height: 1">×</button>
							</span>
							`).join('')}
							<select data-act="add-share" aria-label="Share with a person" style="height: 24px; border: 1px dashed #9aa6c4; border-radius: 999px; padding: 0 6px; font-size: 11px; font-weight: 700; color: #2f4de0; background: #ffffff">
								<option value="">+ Add person</option>
								${['User A', 'Abisheck', 'Kavitha Pindi', 'Harsha V', 'Geetha Pudi', 'Chennaiah'].filter(p => p !== S.owner && S.shared.indexOf(p) < 0).map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('')}
							</select>
							`}
						</span>
					</div>
				</section>
				` : ''}

				<!-- STEP 5: Review -->
				${S.step === 5 ? `
				<div style="display: flex; flex-direction: column; gap: 10px">
					<!-- Hero Review banner -->
					<div class="ow-card ow-review-hero" style="display: flex; align-items: center; gap: 14px; background: linear-gradient(180deg, #f5f7ff 0%, #ffffff 100%)">
						<span style="width: 52px; height: 52px; border-radius: 12px; background: #2f4de0; color: #ffffff; display: flex; align-items: center; justify-content: center; font-family: Syne, sans-serif; font-size: 19px; font-weight: 700; flex-shrink: 0">${esc(headIni)}</span>
						<div style="flex: 1 1 auto; min-width: 0">
							<span style="background: #fff4d6; color: #92400e; border-radius: 5px; padding: 1px 7px; font-size: 10px; font-weight: 700">Ready to create</span>
							<div style="font-family: Syne, sans-serif; font-size: 19px; font-weight: 700; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(S.title || 'No subject')}</div>
							<div style="display: flex; flex-wrap: wrap; gap: 10px; margin-top: 3px; font-size: 11.5px; color: #4b5270">
								<b style="color: #2f4de0">${esc(S.cust || 'No customer')}</b>
								<span style="color: #c3c9de">|</span>
								<span>${primName ? `Primary: ${esc(primName)}` : 'No contact'}</span>
								<span style="color: #c3c9de">|</span>
								<span>Company: <b>${esc(S.company || '64 Network Security Pvt Ltd - TG')}</b></span>
								<span style="color: #c3c9de">|</span>
								<span>Owner ${esc(S.owner)}</span>
							</div>
						</div>
						<div style="text-align: right; flex-shrink: 0">
							<div style="font-size: 11px; color: #6b7190">Opportunity value</div>
							<div style="font-family: Syne, sans-serif; font-size: 22px; font-weight: 700">${inr(total)}</div>
							<div style="font-size: 11px; color: #6b7190">${S.lines.length} items</div>
						</div>
					</div>

					<!-- 2 Column Review Grid -->
					<div class="ow-review-grid" style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px">
						<div class="ow-card">
							<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px">
								<b style="font-size: 13px">Customer &amp; contacts</b>
								<button data-act="go-step" data-step="1" style="height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px">Edit</button>
							</div>
							<div style="display: flex; flex-direction: column; gap: 6px">
								${S.cts.map(id => {
					const c = S.contacts.find(x => x.id === id);
					if (!c) return '';
					const isPrim = (S.primary === id);
					return `
									<div style="display: flex; align-items: center; gap: 10px; padding: 7px 9px; border-radius: 9px; background: #f6f8fc">
										<span style="width: 28px; height: 28px; flex: 0 0 auto; border-radius: 50%; background: #e8edff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700">${esc(c.ini || ini(c.name))}</span>
										<span style="flex: 1 1 auto; min-width: 0">
											<b style="display: block; font-size: 12px">${esc(c.name)}</b>
											<span style="display: block; font-size: 11px; color: #6b7190; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(c.des || '')} · ${esc(c.mob || '')} · ${esc(c.email || '')}</span>
										</span>
										${isPrim ? `<span style="flex-shrink: 0; height: 20px; display: inline-flex; align-items: center; padding: 0 8px; border-radius: 999px; background: #2f4de0; color: #ffffff; font-size: 10px; font-weight: 700">★ Primary</span>` : ''}
									</div>`;
				}).join('')}
							</div>
						</div>

						<div class="ow-card">
							<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px">
								<b style="font-size: 13px">Team &amp; access</b>
								<button data-act="go-step" data-step="4" style="height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px">Edit</button>
							</div>
							<div style="display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 9px 10px; font-size: 12px; align-items: center">
								<span style="color: #6b7190">Owner</span><span><b>${esc(S.owner)}</b> <span style="color: #6b7190">· ${splitN}% share</span></span>
								<span style="color: #6b7190">Pre-sales</span><span>${S.ps ? `${esc(S.ps)} · read + notes` : '—'}</span>
								<span style="color: #6b7190">Reports to</span><span style="color: #2a3050; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc((CHAIN[S.owner] || ['Srikanth Mandala', 'Aravind']).join(' → '))}</span>
								<span style="color: #6b7190">Visibility</span><span><span style="border-radius: 999px; padding: 2px 9px; font-size: 11px; font-weight: 700; ${isGlobal ? 'background: #e3f5ea; color: #0f6b3a' : 'background: #eef0f5; color: #3a4258'}">${esc(S.vis)}</span></span>
								<span style="color: #6b7190">Shared with</span><span>${isGlobal ? 'Everyone (Global)' : (S.shared.join(', ') || '—')}</span>
							</div>
						</div>
					</div>

					<div class="ow-card">
						<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px">
							<b style="font-size: 13px">Notes</b>
							<button data-act="go-step" data-step="2" style="height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px">Edit</button>
						</div>
						<div style="font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; padding: 10px 12px; border-radius: 9px; background: #f6f8fc; color: ${S.note.trim() ? '#2a3050' : '#8a90ad'}">${esc(S.note.trim() || 'No notes added.')}</div>
					</div>

					<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; overflow: hidden">
						<div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px">
							<b style="font-size: 13px">Opportunity Items <span style="color: #8a90ad; font-weight: 500">(${S.lines.length})</span></b>
							<button data-act="go-step" data-step="3" style="height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px">Edit</button>
						</div>
						${S.lines.length ? `
						<div class="ow-table-scroll-wrap">
							<div class="ow-review-items-head-grid" style="display: grid; grid-template-columns: 24px minmax(0, 1fr) 60px 100px 100px 110px; gap: 8px; padding: 7px 16px; background: #f6f8fc; border-top: 1px solid #eef1f6; border-bottom: 1px solid #eef1f6; font-size: 10px; font-weight: 600; color: #4b5270">
								<span>#</span><span>Product / Description</span><span style="text-align: right">Qty</span><span style="text-align: right">Sell Price</span><span style="text-align: right">Amount</span><span style="text-align: center">Stage</span>
							</div>
							${S.lines.map((it, idx) => {
					const pal = TYPEC[it.type] || TYPEC.New;
					const bc = brandCol(it.brand);
					const amt = (parseFloat(it.qty) || 0) * (parseFloat(it.rate) || 0);
					return `
								<div class="ow-review-item-row" style="display: grid; grid-template-columns: 24px minmax(0, 1fr) 60px 100px 100px 110px; gap: 8px; align-items: center; padding: 8px 16px; border-bottom: 1px solid #f1f3f8">
									<span style="color: #6b7190">${idx + 1}</span>
									<span style="display: flex; align-items: center; gap: 8px; min-width: 0">
										<span style="width: 32px; height: 26px; border-radius: 6px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: ${bc[0]}; color: ${bc[1]}">
											<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="${/Firewall/.test(it.group) ? IC.fw : IC.sh}"></path></svg>
										</span>
										<span style="min-width: 0">
											<b style="display: block; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(it.name)}</b>
											<span style="display: flex; align-items: center; gap: 5px; margin-top: 2px">
												<span style="font-size: 10px; font-weight: 700; border-radius: 5px; padding: 1px 6px; background: ${pal[0]}; color: ${pal[1]}">${esc(it.type)}</span>
												<span style="${bChip(it.brand, true)}"><span style="${bDot(it.brand)}"></span>${esc(it.brand)}</span>
												${it.orc ? `<span style="font-size: 10px; font-weight: 700; border-radius: 5px; padding: 1px 6px; background: #e6f6f4; color: #0f766e">ORC (${esc(it.orc.type === 'Value' ? 'Value' : 'Unit Rate')}): ₹${esc(it.orc.val || 0)}</span>` : ''}
											</span>
										</span>
									</span>
									<span style="text-align: right">${esc(it.qty)}</span>
									<span style="text-align: right">${inr(it.rate)}</span>
									<b style="text-align: right">${inr(amt)}</b>
									<span style="text-align: center"><span style="border-radius: 5px; padding: 1px 7px; font-size: 10px; font-weight: 700; background: #e0f2fe; color: #0369a1">${esc(it.stage)}</span></span>
								</div>`;
				}).join('')}
						</div>
						<div class="ow-items-totals-bar" style="display: flex; justify-content: flex-end; gap: 22px; padding: 10px 16px; font-size: 12px; color: #4b5270">
							<span>Sell <b style="color: #161a33">${inr(total)}</b></span>
							<span>Buy <b style="color: #161a33">${inr(buyTotal)}</b></span>
							<span>Margin <b style="color: ${marginTotal < 0 ? '#be123c' : '#047857'}">${inr(marginTotal)}</b></span>
						</div>
						` : `
						<div style="margin: 0 16px 14px; padding: 10px 12px; border-radius: 9px; background: #fff7e6; color: #92400e; font-size: 12px; font-weight: 600">
							No items yet. You can still create it and add items from the opportunity.
						</div>
						`}
					</div>
				</div>
				` : ''}

				<!-- Sticky Footer -->
				<div class="ow-card ow-sticky-foot">
					<button class="ow-foot-back" data-act="step-back" style="height: 34px; padding: 0 14px; border-radius: 8px; border: 1px solid #dfe3f0; background: #ffffff; color: #161a33; font-size: 12px; font-weight: 600; ${S.step === 1 ? 'visibility: hidden;' : ''}">‹ Back</button>
					<span class="ow-foot-hint" style="flex: 1 1 auto; font-size: 11px; color: #6b7190">${esc(footHint)}</span>
					<button class="ow-foot-cancel" data-act="cancel-wizard" style="height: 34px; padding: 0 14px; border-radius: 8px; border: 1px solid #dfe3f0; background: #ffffff; color: #161a33; font-size: 12px; font-weight: 600">Cancel</button>
					<button class="ow-foot-next" data-act="step-next" style="height: 34px; padding: 0 18px; border-radius: 8px; border: none; background: #2f4de0; color: #ffffff; font-size: 12px; font-weight: 700">${esc(nextLabel)}</button>
				</div>
			</div>

			<!-- Right Column: Sidebar -->
			<aside aria-label="Who will see this deal" style="position: sticky; top: 12px; display: flex; flex-direction: column; gap: 10px">
				<div class="ow-card">
					<div style="display: flex; justify-content: space-between; align-items: baseline">
						<b style="font-size: 13px">Who will see this deal</b>
						<span style="font-size: 11px; color: #6b7190">${isGlobal ? 'Everyone' : `${see.length} people`}</span>
					</div>
					<div style="display: flex; flex-direction: column; gap: 5px; margin-top: 10px">
						${see.map(p => `
						<div style="display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; background: #f6f8fc">
							<span style="width: 22px; height: 22px; flex: 0 0 auto; border-radius: 50%; background: #e8edff; color: #2f4de0; font-size: 9px; font-weight: 700; display: flex; align-items: center; justify-content: center">${esc(p.name === 'Everyone' ? '∞' : ini(p.name))}</span>
							<span style="flex: 1 1 auto; min-width: 0; font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(p.name)}</span>
							<span style="flex: 0 0 auto; font-size: 10px; font-weight: 700; border-radius: 6px; padding: 2px 7px; background: ${TAG[p.kind][0]}; color: ${TAG[p.kind][1]}">${esc(p.why)}</span>
						</div>
						`).join('')}
					</div>
					<div style="margin-top: 8px; font-size: 11px; color: #6b7190">
						${isGlobal ? 'Global: every team member can see it.' : (S.cust ? 'Peers outside the customer team cannot see it unless shared.' : 'Pick a customer to see the customer team.')}
					</div>
				</div>

				<div class="ow-card" style="display: flex; flex-direction: column; gap: 7px">
					<b style="font-size: 13px">Summary</b>
					<div style="display: flex; justify-content: space-between; gap: 10px; font-size: 12px"><span style="color: #6b7190">Customer</span><span style="font-weight: 600; text-align: right">${esc(S.cust || '—')}</span></div>
					<div style="display: flex; justify-content: space-between; gap: 10px; font-size: 12px"><span style="color: #6b7190">Company</span><span style="font-weight: 600; text-align: right; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(S.company || '—')}</span></div>
					<div style="display: flex; justify-content: space-between; gap: 10px; font-size: 12px"><span style="color: #6b7190">Contacts</span><span style="font-weight: 600; text-align: right">${esc(primName ? `${primName} ${S.cts.length > 1 ? `(+${S.cts.length - 1})` : ''}` : '—')}</span></div>
					<div style="display: flex; justify-content: space-between; gap: 10px; font-size: 12px"><span style="color: #6b7190">Subject</span><span style="font-weight: 600; text-align: right; max-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(S.title || '—')}</span></div>
					<div style="display: flex; justify-content: space-between; gap: 10px; font-size: 12px"><span style="color: #6b7190">Items</span><span style="font-weight: 600; text-align: right">${esc(S.lines.length ? `${S.lines.length} · ${inr(total)}` : '—')}</span></div>
					<div style="display: flex; justify-content: space-between; gap: 10px; font-size: 12px"><span style="color: #6b7190">Owner</span><span style="font-weight: 600; text-align: right">${esc(S.owner + (S.ps ? ` + ${S.ps}` : ''))}</span></div>
				</div>
			</aside>
		</div>

		<!-- MODALS CONTAINER -->
		<div class="ow-modals-slot">
			${S.addC ? me.renderAddContactModal() : ''}
			${S.adding ? me.renderAddItemModal() : ''}
			${S.descKey ? me.renderItemDescModal() : ''}
		</div>
		`;

		$wrap.html(html);
		me.bindNewFormDOMEvents();
	}

	renderCustomerDropdownRows() {
		const me = this;
		const S = me.newFormState;
		const esc = frappe.utils.escape_html;
		const ini = (n) => (n || '').replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'C';

		const list = S.allCustomers && S.allCustomers.length ? S.allCustomers : S.recentCustomers;
		if (!list || !list.length) {
			return `<div style="padding: 14px 12px; font-size: 12px; color: #6b7190">No customers found.</div>`;
		}

		return list.map(c => {
			const docName = c.name;
			const name = c.customer_name || c.name;
			const city = c.territory || c.city || 'Hyderabad';
			const owner = c.owner || 'Sales Team';
			const orders = c.orders_count || c.orders || 0;
			return `
			<button data-act="pick-cust" data-cust="${esc(docName)}" style="width: 100%; display: flex; align-items: center; gap: 10px; padding: 9px 12px; border: none; border-top: 1px solid #f1f3fa; background: #ffffff; text-align: left; cursor: pointer">
				<span style="width: 30px; height: 30px; flex: 0 0 auto; border-radius: 8px; background: #e8edff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700">${esc(ini(name))}</span>
				<span style="flex: 1 1 auto; min-width: 0">
					<b style="display: block; font-size: 12.5px; color: #161a33">${esc(name)}</b>
					<span style="display: block; font-size: 11px; color: #6b7190">${esc(city)} · owner ${esc(owner)}</span>
				</span>
				<span style="font-size: 10.5px; color: #6b7190; white-space: nowrap">${orders} orders</span>
			</button>`;
		}).join('');
	}

	renderContactDropdownRows() {
		const me = this;
		const S = me.newFormState;
		const esc = frappe.utils.escape_html;
		const ini = (n) => (n || '').replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'C';

		const q = (S.ctQ || '').toLowerCase().trim();
		const list = S.contacts.filter(c => {
			if (!q) return true;
			return (c.name + ' ' + (c.des || '') + ' ' + (c.mob || '') + ' ' + (c.email || '')).toLowerCase().includes(q);
		});

		if (!list.length) {
			return `<div style="padding: 14px 12px; font-size: 12px; color: #6b7190">No contact matches. Use + Add contact.</div>`;
		}

		return list.map(c => {
			const on = S.cts.indexOf(c.id) >= 0;
			return `
			<button data-act="toggle-ct" data-id="${esc(c.id)}" role="option" aria-selected="${on}" style="width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: none; border-top: 1px solid #f1f3fa; background: ${on ? '#eef2ff' : '#ffffff'}; cursor: pointer; text-align: left;">
				<span style="width: 18px; height: 18px; border-radius: 5px; flex-shrink: 0; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: #ffffff; border: 1.5px solid ${on ? '#2f4de0' : '#c3c9de'}; background: ${on ? '#2f4de0' : '#ffffff'}">${on ? '✓' : ''}</span>
				<span style="width: 28px; height: 28px; flex: 0 0 auto; border-radius: 50%; background: #e8edff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700">${esc(c.ini || ini(c.name))}</span>
				<span style="flex: 1 1 auto; min-width: 0; text-align: left">
					<b style="display: block; font-size: 12.5px; color: #161a33">${esc(c.name)} ${S.primary === c.id ? '★' : ''}</b>
					<span style="display: block; font-size: 11px; color: #6b7190">${esc(c.des || '')}</span>
				</span>
				<span style="text-align: right; font-size: 11px; color: #4b5270; line-height: 1.5">
					${esc(c.mob || '')}
					<span style="display: block; color: #8a90ad">${esc(c.email || '')}</span>
				</span>
			</button>`;
		}).join('');
	}

	renderItemRow(it, idx) {
		const me = this;
		const S = me.newFormState;
		const esc = frappe.utils.escape_html;
		const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
		const PAL = [['#fff1f2', '#c81e3a'], ['#e0f2fe', '#0369a1'], ['#eef2ff', '#3730a3'], ['#ecfdf5', '#047857'], ['#fff7ed', '#c2410c'], ['#fdf4ff', '#a21caf'], ['#f0fdfa', '#0f766e'], ['#fefce8', '#a16207']];
		const brandCol = (b) => {
			if (!b) return ['#f1f3f9', '#4b5270'];
			let h = 0;
			for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997;
			return PAL[h % PAL.length];
		};
		const TYPEC = {
			New: ['#e8edff', '#2f4de0', '+'],
			Renewal: ['#d9f7ea', '#047857', '↻'],
			Additional: ['#e6f6f4', '#0f766e', '⊕'],
			Upgrade: ['#f3e8ff', '#6d28d9', '↑']
		};
		const STC = {
			'Initial Analysis': ['#f1f3f9', '#4b5270'],
			'POC/Demos/Webinar/Session': ['#fdf4ff', '#a21caf'],
			'Proposal': ['#e8edff', '#2f4de0'],
			'Negotiation': ['#fff1d6', '#92400e'],
			'Order Committed': ['#ecfeff', '#0e7490'],
			'Closed Won': ['#d9f7ea', '#047857'],
			'Closed Lost': ['#fff1f2', '#be123c'],
			'Dead': ['#f3f4f6', '#6b7280'],
			'Prospecting': ['#f1f3f9', '#4b5270'],
			'Qualification': ['#e0f2fe', '#0369a1']
		};

		const ed = (S.editKey === it.key);
		const ED = S.eDraft || {};
		const q = parseFloat(it.qty) || 0;
		const rt = parseFloat(it.rate) || 0;
		const bp = parseFloat(it.bp) || 0;
		const amt = q * rt;
		const mg = bp ? q * (rt - bp) : null;
		const pal = TYPEC[it.type] || TYPEC.New;
		const bc = brandCol(it.brand);
		const curStage = ed ? (ED.stage || it.stage || 'Initial Analysis') : (it.stage || 'Initial Analysis');
		const sc = STC[curStage] || ['#f1f3f9', '#4b5270'];

		return `
		<div class="ow-item-wrap" style="display: flex; flex-direction: column; border-bottom: 1px solid #f1f3f8; ${ed ? 'background: #fafbff; box-shadow: inset 3px 0 0 #2f4de0;' : ''}">
			<div class="ow-item-row-grid" style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 56px 104px 104px 100px 116px 28px; gap: 8px; align-items: ${ed ? 'start' : 'center'}; padding: 10px 16px;">
				<span style="color: #6b7190">${idx + 1}</span>
				<span style="display: flex; align-items: flex-start; gap: 8px; min-width: 0">
					<span style="width: 32px; height: 26px; border-radius: 6px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: ${bc[0]}; color: ${bc[1]}">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3"></path></svg>
					</span>
					<span style="min-width: 0; flex-grow: 1; white-space: normal">
						<b style="display: block; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${esc(it.name)}</b>
						<span style="display: block; font-size: 10.5px; color: #8a90ad; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(it.descr || SHORT[it.group] || it.group || it.item_group || '')}</span>
						<span style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 5px">
							<span style="display: inline-flex; align-items: center; height: 17px; padding: 0 6px; border-radius: 5px; font-size: 10px; font-weight: 700; background: ${pal[0]}; color: ${pal[1]}">${esc(it.type || 'New')}</span>
							<span style="display: inline-flex; align-items: center; height: 17px; padding: 0 6px; border-radius: 5px; font-size: 10px; font-weight: 700; background: ${bc[0]}; color: ${bc[1]}">${esc(it.brand || 'Fortinet')}</span>
							${it.fc ? `<span style="display: inline-flex; align-items: center; height: 17px; padding: 0 6px; border-radius: 5px; font-size: 10px; font-weight: 700; background: ${it.fc === 'Exclude' ? '#f1f3f9' : '#d9f7ea'}; color: ${it.fc === 'Exclude' ? '#6b7190' : '#065f46'}">${esc(it.fc)}</span>` : '<span style="display: inline-flex; align-items: center; height: 17px; padding: 0 6px; border-radius: 5px; font-size: 10px; font-weight: 700; background: #fff1d6; color: #92400e">Forecast pending</span>'}
							${it.exp ? `<span style="display: inline-flex; align-items: center; height: 17px; padding: 0 6px; border-radius: 5px; font-size: 10px; font-weight: 700; background: #f1f3f9; color: #4b5270">${esc(it.expText || (it.exp ? `${it.exp} · ${Math.round((new Date(it.exp) - new Date()) / 86400000)}d` : 'Date pending'))}</span>` : '<span style="display: inline-flex; align-items: center; height: 17px; padding: 0 6px; border-radius: 5px; font-size: 10px; font-weight: 700; background: #fff1d6; color: #92400e">Date pending</span>'}
							${it.orc ? `<span style="display: inline-flex; align-items: center; height: 17px; padding: 0 6px; border-radius: 5px; font-size: 10px; font-weight: 700; background: #e6f6f4; color: #0f766e">ORC (${esc(it.orc.type === 'Value' ? 'Value' : 'Unit Rate')}): ₹${esc(it.orc.val || 0)}</span>` : ''}
						</span>
					</span>
				</span>

				<span style="text-align: right">
					${!ed ? esc(it.qty) : `<input class="ei ow-ed-qty" type="number" min="1" value="${esc(ED.qty || it.qty)}" style="height: 28px; padding: 0 6px; text-align: right; font-size: 12px; font-weight: 600">`}
				</span>

				<span style="text-align: right">
					${!ed ? `<b>${inr(rt)}</b><span style="display:block;font-size:10px;color:#8a90ad">= ${inr(amt)}</span>` : `<input class="ei ow-ed-rate" type="number" min="0" value="${esc(ED.rate || it.rate)}" style="height: 28px; padding: 0 6px; text-align: right; font-size: 12px; font-weight: 600">`}
				</span>

				<span style="text-align: right">
					${!ed ? `<span>${bp ? inr(bp) : '—'}</span><span style="display:block;font-size:10px;color:#8a90ad">${bp ? `= ${inr(q * bp)}` : ''}</span>` : `<input class="ei ow-ed-bp" type="number" min="0" value="${esc(ED.bp !== undefined ? ED.bp : it.bp)}" placeholder="—" style="height: 28px; padding: 0 6px; text-align: right; font-size: 12px; font-weight: 600">`}
				</span>

				<span style="text-align: right; font-weight: 700; color: ${mg == null ? '#9aa1bd' : (mg < 0 ? '#be123c' : '#047857')}">
					${mg == null ? '—' : inr(mg)}
					<span style="display: block; font-size: 10px; font-weight: 600; color: #8a90ad">${mg == null ? 'add buy price' : (amt ? (mg / amt * 100).toFixed(1) + '%' : '')}</span>
				</span>

				<span style="text-align: center">
					${!ed ? `<span style="border-radius: 5px; padding: 1px 7px; font-size: 10px; font-weight: 700; background: ${sc[0]}; color: ${sc[1]}">${esc(it.stage || 'Initial Analysis')}</span>` : `
					<select class="ei ow-ed-stage" style="height: 28px; padding: 0 4px; font-size: 11px; font-weight: 700; background: ${sc[0]}; color: ${sc[1]}; border-color: transparent">
						${(S.itemStagesList && S.itemStagesList.length ? S.itemStagesList : ['Initial Analysis', 'POC/Demos/Webinar/Session', 'Proposal', 'Negotiation', 'Order Committed', 'Closed Won', 'Closed Lost', 'Dead']).map(o => `<option value="${esc(o)}" ${(ED.stage || it.stage || 'Initial Analysis') === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
					</select>`}
				</span>

				<span style="display: flex; flex-direction: column; gap: 4px; align-items: flex-end">
					${!ed ? `
					<button data-act="start-edit-item" data-key="${esc(it.key)}" title="Edit" style="width: 24px; height: 24px; padding: 0; border-radius: 6px; display: flex; align-items: center; justify-content: center; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0">
						<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path></svg>
					</button>
					<button data-act="open-desc-item" data-key="${esc(it.key)}" title="Description" style="width: 24px; height: 24px; padding: 0; border-radius: 6px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; ${it.long ? 'border: 1px solid #bbf7d0; background: #f0fdf4; color: #16a34a;' : 'border: 1px dashed #c3c9de; background: #ffffff; color: #9aa1bd;'}">
						<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path></svg>
					</button>
					<button data-act="remove-item" data-key="${esc(it.key)}" title="Remove" style="width: 24px; height: 24px; padding: 0; border-radius: 6px; display: flex; align-items: center; justify-content: center; border: 1px solid #fde2e6; background: #fff5f6; color: #be123c">
						<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"></path></svg>
					</button>
					` : ''}
				</span>
			</div>

			${!ed && (!it.fc || !it.exp) ? (() => {
				const stList = (S.itemStagesList && S.itemStagesList.length ? S.itemStagesList : ['Initial Analysis', 'POC/Demos/Webinar/Session', 'Proposal', 'Negotiation', 'Order Committed', 'Closed Won', 'Closed Lost', 'Dead']).slice();
				if (curStage && !stList.includes(curStage)) stList.push(curStage);
				const isWonL = curStage === 'Closed Won';
				const fcList = (S.forecastList && S.forecastList.length ? S.forecastList : ['Include', 'Exclude']);
				return `
			<div class="ow-inl-strip" data-key="${esc(it.key)}">
				<span class="ow-inl-tag">● ${__("Set before continuing")}</span>
				<label>${__("Stage")} <span class="rq">*</span>
					<select class="ei ow-inl-stage" data-key="${esc(it.key)}" title="${__("Sales stage")}">
						${stList.map(o => `<option value="${esc(o)}" ${curStage === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
					</select>
				</label>
				<label>${__("Forecast")} <span class="rq">*</span>
					<select class="ei ow-inl-fc ${it.fc ? '' : 'need'}" data-key="${esc(it.key)}" ${isWonL ? 'disabled' : ''} title="${isWonL ? __("Closed Won items are always included in forecast") : __("Forecast")}">
						<option value="" ${!it.fc ? 'selected' : ''}>${__("Select…")}</option>
						${fcList.map(o => `<option value="${esc(o)}" ${it.fc === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
					</select>
				</label>
				<label>${__("Expected date")} <span class="rq">*</span>
					<input class="ei ow-inl-exp ${it.exp ? '' : 'need'}" type="date" data-key="${esc(it.key)}" value="${esc(it.exp || '')}">
				</label>
			</div>`;
			})() : ''}

			${ed ? `
			<div class="ow-item-edit-drawer" style="display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 8px; padding: 0 52px 10px 64px">
				<span style="font-size: 10.5px; font-weight: 600; color: #6b7190">Forecast <span style="color: #be123c">*</span></span>
				<select class="ei ow-ed-fc" style="width: 104px; height: 28px; padding: 0 4px; font-size: 12px; ${!ED.fc ? 'border-color: #f59e0b; background: #fffbeb;' : ''}">
					<option value="">Select…</option>
					${(S.forecastList && S.forecastList.length ? S.forecastList : ['Include', 'Exclude']).map(fcOpt => `
						<option value="${esc(fcOpt)}" ${(ED.fc || it.fc) === fcOpt ? 'selected' : ''}>${esc(fcOpt)}</option>
					`).join('')}
				</select>

				<span style="font-size: 10.5px; font-weight: 600; color: #6b7190">Expected date <span style="color: #be123c">*</span></span>
				<input class="ei ow-ed-exp" type="date" value="${esc(ED.exp || '')}" style="width: 136px; height: 28px; font-size: 12px; ${!ED.exp ? 'border-color: #f59e0b; background: #fffbeb;' : ''}">

				<span style="display: flex; align-items: center; gap: 6px; height: 28px; box-sizing: border-box; padding: 0 6px 0 8px; border: 1px solid #ccebe7; border-radius: 7px; background: #f3fbfa">
					<button data-act="toggle-orc-edit" type="button" style="width: 30px; height: 18px; border-radius: 999px; border: none; padding: 2px; display: flex; align-items: center; flex-shrink: 0; background: ${ED.orcOn ? '#14b8a6' : '#d7dbe8'}; justify-content: ${ED.orcOn ? 'flex-end' : 'flex-start'}">
						<span style="width: 13px; height: 13px; border-radius: 50%; background: #ffffff; box-shadow: 0 1px 2px rgba(0,0,0,0.2)"></span>
					</button>
					<span style="font-size: 10px; font-weight: 700; color: #0f766e">ORC</span>
					${ED.orcOn ? `
					<span style="font-size: 10.5px; font-weight: 600; color: #0f766e; margin-left: 2px">Commission Type:</span>
					<select class="ei ow-ed-orc-type" style="height: 24px; font-size: 11px; padding: 0 4px; width: 95px; border-radius: 5px; border: 1px solid #99d5cf; background: #ffffff; color: #0f766e; font-weight: 600">
						<option value="Unit Rate" ${ED.orcType === 'Value' ? '' : 'selected'}>Unit Rate</option>
						<option value="Value" ${ED.orcType === 'Value' ? 'selected' : ''}>Value</option>
					</select>
					<input class="ei ow-ed-orc-val" type="number" min="0" placeholder="Rate / Value" value="${esc(ED.orcVal || '')}" style="width: 78px; height: 24px; padding: 0 6px; text-align: right; font-size: 12px">
					` : ''}
				</span>
			</div>

			<div class="ow-item-edit-actions" style="display: flex; align-items: center; gap: 10px; margin: 0 16px 10px 64px; padding-top: 8px; border-top: 1px dashed #e3e7f3; font-size: 11px; color: #6b7190">
				<span>Amount ${inr(amt)} → <b style="color: #161a33">${inr((parseFloat(ED.qty) || 0) * (parseFloat(ED.rate) || 0))}</b></span>
				<span style="margin-left: auto; display: flex; gap: 6px">
					<button data-act="cancel-edit-item" style="height: 28px; padding: 0 12px; border-radius: 7px; border: 1px solid #d5dbec; background: #ffffff; color: #2a3050; font-size: 12px; font-weight: 600">Cancel</button>
					<button data-act="save-edit-item" data-key="${esc(it.key)}" style="height: 28px; padding: 0 14px; border-radius: 7px; border: none; background: #2f4de0; color: #ffffff; font-size: 12px; font-weight: 700">Save</button>
				</span>
			</div>
			` : ''}
		</div>`;
	}

	renderAddContactModal() {
		const me = this;
		const S = me.newFormState;
		const esc = frappe.utils.escape_html;
		const nc = S.nc || {};
		const ncIni = (nc.f.trim()[0] || '') + (nc.l.trim()[0] || '') ? ((nc.f.trim()[0] || '') + (nc.l.trim()[0] || '')).toUpperCase() : '+';
		const ncTitle = (nc.f.trim() + ' ' + nc.l.trim()).trim() || 'Add contact';
		const ncSub = `New contact for ${esc(S.cust || 'the customer')}${nc.d.trim() ? ` · ${esc(nc.d.trim())}` : ''}`;

		const desChips = ['IT Head', 'IT Manager', 'CIO', 'CISO', 'Procurement', 'Accounts', 'Admin'];

		let errMsg = '';
		if (S.ncTried) {
			if (!nc.f.trim()) errMsg = 'First name is required';
			else if (!/^[6-9][0-9]{9}$/.test(nc.m.replace(/\D/g, '').slice(-10))) errMsg = 'Enter a valid 10-digit mobile number';
			else if (nc.e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(nc.e)) errMsg = 'Enter a valid email id';
		}

		return `
		<div class="ow-modal-overlay" data-act="close-modal-backdrop">
			<div role="dialog" aria-label="Add contact" class="ow-modal-content ow-modal-contact" style="width: 600px; max-width: calc(100vw - 24px); background: #ffffff; border-radius: 16px; box-shadow: 0 24px 60px rgba(22,26,51,0.28); overflow: hidden; margin: auto;">
				<div class="ow-modal-header" style="display: flex; align-items: center; gap: 14px; padding: 18px 22px; border-bottom: 1px solid #eef1f6">
					<span style="width: 46px; height: 46px; flex: 0 0 auto; border-radius: 50%; background: #2f4de0; color: #ffffff; display: flex; align-items: center; justify-content: center; font-family: Syne, sans-serif; font-size: 16px; font-weight: 700">${esc(ncIni)}</span>
					<div style="flex: 1 1 auto; min-width: 0">
						<div style="font-family: Syne, sans-serif; font-size: 17px; font-weight: 700; color: #161a33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(ncTitle)}</div>
						<div style="font-size: 12px; color: #6b7190; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(ncSub)}</div>
					</div>
					<button data-act="close-add-contact" style="width: 32px; height: 32px; border: none; border-radius: 8px; background: #f4f6fb; color: #6b7190; font-size: 18px; padding: 0">×</button>
				</div>

				<div class="ow-modal-body" style="padding: 16px 22px 6px; display: flex; flex-direction: column; gap: 16px; flex: 1 1 auto; min-height: 0; overflow-y: auto;">
					<div>
						<div style="font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; color: #8a90ad; margin-bottom: 8px">NAME</div>
						<div class="ow-modal-grid-2" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">
							<label style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050">
								<span>First name <span style="color: #be123c">*</span></span>
								<input class="ei ow-ncf-input" type="text" value="${esc(nc.f)}" placeholder="e.g. Ravi" style="height: 38px; font-size: 13px; ${S.ncTried && !nc.f.trim() ? 'border-color:#fca5a5;background:#fff7f7;' : ''}">
							</label>
							<label style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050">
								<span>Last name</span>
								<input class="ei ow-ncl-input" type="text" value="${esc(nc.l)}" placeholder="e.g. Teja" style="height: 38px; font-size: 13px">
							</label>
						</div>
					</div>

					<div>
						<div style="font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; color: #8a90ad; margin-bottom: 8px">ROLE</div>
						<label style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050">
							<span>Designation</span>
							<input class="ei ow-ncd-input" type="text" value="${esc(nc.d)}" placeholder="Type or pick below" style="height: 38px; font-size: 13px">
						</label>
						<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px">
							${desChips.map(ch => {
			const on = nc.d.trim().toLowerCase() === ch.toLowerCase();
			return `
								<button data-act="pick-des-chip" data-des="${esc(ch)}" style="height: 26px; padding: 0 10px; border-radius: 999px; font-size: 11.5px; ${on ? 'border: 1px solid #2f4de0; background: #2f4de0; color: #ffffff; font-weight: 700;' : 'border: 1px solid #e3e7f3; background: #f8f9fd; color: #4b5270; font-weight: 600;'}">${esc(ch)}</button>
								`;
		}).join('')}
						</div>
					</div>

					<div>
						<div style="font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; color: #8a90ad; margin-bottom: 8px">CONTACT DETAILS</div>
						<div class="ow-modal-grid-2" style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">
							<label style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050">
								<span>Mobile no <span style="color: #be123c">*</span></span>
								<span style="display: flex; align-items: center; height: 38px; box-sizing: border-box; border-radius: 8px; overflow: hidden; background: #ffffff; border: 1px solid #dfe3f0">
									<span style="padding: 0 10px; height: 100%; display: flex; align-items: center; background: #f4f6fb; border-right: 1px solid #dfe3f0; font-size: 13px; font-weight: 600; color: #4b5270">+91</span>
									<input class="ow-ncm-input" type="tel" value="${esc(nc.m)}" placeholder="98490 12345" style="flex: 1 1 auto; min-width: 0; border: none; outline: none; background: transparent; padding: 0 10px; font-size: 13px; color: #161a33">
								</span>
							</label>

							<label style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050">
								<span>Email id</span>
								<span style="display: flex; align-items: center; height: 38px; box-sizing: border-box; border-radius: 8px; background: #ffffff; border: 1px solid #dfe3f0">
									<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2" stroke-linecap="round" style="margin-left: 10px; flex: 0 0 auto"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="M3 7l9 6l9 -6"></path></svg>
									<input class="ow-nce-input" type="email" value="${esc(nc.e)}" placeholder="name@company.com" style="flex: 1 1 auto; min-width: 0; border: none; outline: none; background: transparent; padding: 0 10px; font-size: 13px; color: #161a33">
								</span>
							</label>
						</div>
					</div>

					<div style="display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; background: #f5f7ff; border: 1px solid #e3e8ff">
						<button data-act="toggle-nc-primary" type="button" style="position: relative; width: 42px; height: 24px; flex: 0 0 auto; border-radius: 999px; border: none; padding: 0; background: ${nc.p ? '#2f4de0' : '#c9cfe0'}">
							<span style="position: absolute; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #ffffff; box-shadow: 0 1px 2px rgba(0,0,0,0.2); left: ${nc.p ? '21px' : '3px'}"></span>
						</button>
						<span style="flex: 1 1 auto">
							<b style="display: block; font-size: 13px; color: #161a33">Primary contact</b>
							<span style="display: block; font-size: 11.5px; color: #6b7190; margin-top: 1px">${nc.p ? 'This person becomes the main contact for the opportunity' : 'Turn on to make this the main contact'}</span>
						</span>
					</div>

					${errMsg ? `
					<div role="alert" style="display: flex; align-items: center; gap: 8px; padding: 9px 12px; border-radius: 10px; background: #fff1f2; color: #be123c; font-size: 12px; font-weight: 600">
						⚠ ${esc(errMsg)}
					</div>
					` : ''}
				</div>

				<div class="ow-modal-contact-footer" style="display: flex; align-items: center; gap: 10px; padding: 14px 22px; margin-top: 10px; border-top: 1px solid #eef1f6; background: #fbfcff">
					<span class="ow-modal-foot-spacer" style="flex: 1 1 auto"></span>
					<button data-act="close-add-contact" style="white-space: nowrap; flex: 0 0 auto; height: 38px; padding: 0 16px; border-radius: 9px; border: 1px solid #dfe3f0; background: #ffffff; color: #2a3050; font-size: 13px; font-weight: 600">Cancel</button>
					<button data-act="save-contact-more" style="white-space: nowrap; flex: 0 0 auto; height: 38px; padding: 0 14px; border-radius: 9px; border: 1px solid #c7d2fe; background: #eef2ff; color: #2f4de0; font-size: 13px; font-weight: 700">Save &amp; add another</button>
					<button data-act="save-contact" style="white-space: nowrap; flex: 0 0 auto; height: 38px; padding: 0 18px; border-radius: 9px; border: none; background: #2f4de0; color: #ffffff; font-size: 13px; font-weight: 700">Save contact</button>
				</div>
			</div>
		</div>
		`;
	}

	renderAddItemModal() {
		const me = this;
		const S = me.newFormState;
		const esc = frappe.utils.escape_html;
		const TYPEC = {
			New: ['#e8edff', '#2f4de0', '+'],
			Renewal: ['#d9f7ea', '#047857', '↻'],
			Additional: ['#e6f6f4', '#0f766e', '⊕'],
			Upgrade: ['#f3e8ff', '#6d28d9', '↑']
		};

		const isUpgrade = (S.addMode === 'Upgrade');
		const upgradeStep = isUpgrade ? (S.upgradeStep || 1) : 0;
		const isRenewalOnly = (S.addMode === 'Renewal' || S.addMode === 'Additional');
		const isRenewalView = isRenewalOnly || (isUpgrade && upgradeStep === 1);
		const isCatalogView = (S.addMode === 'New') || (isUpgrade && upgradeStep === 2);
		const pal = TYPEC[S.addMode] || TYPEC.New;
		const pq = (S.pickQ || '').toLowerCase().trim();

		// Source items
		const src = isCatalogView ? (S.itemCatalog || []) : (S.renewals || []);

		const filtered = src.filter(x => {
			if (pq) {
				const match = (x.name + ' ' + (x.code || x.id || x.renId || '') + ' ' + (x.serial || '') + ' ' + (x.group || x.item_group || '') + ' ' + (x.brand || '') + ' ' + (x.desc || x.item_name || '')).toLowerCase().includes(pq);
				if (!match) return false;
			}
			if (isCatalogView) {
				if (S.fGroup !== 'All' && x.group !== S.fGroup) return false;
				if (S.fBrand !== 'All' && x.brand !== S.fBrand) return false;
				if (S.fTenure !== 'All' && x.tenure !== S.fTenure) return false;
			}
			return true;
		});

		const pickedCount = Object.keys(S.picked || {}).filter(k => S.picked[k]).length;

		let modalTitle = `Add ${esc(S.addMode.toLowerCase())} item`;
		let modalSub = isCatalogView
			? 'Pick from the item list. Standard price and brand are filled in.'
			: `Active renewals for ${esc(S.cust || 'the customer')}.`;

		if (isUpgrade) {
			if (upgradeStep === 1) {
				modalTitle = 'Upgrade Item - Select Renewal';
				modalSub = `Step 1 of 2: Select the existing renewal contract to upgrade for ${esc(S.cust || 'the customer')}.`;
			} else {
				modalTitle = 'Upgrade Item - Select New Product';
				const upRenName = S.upgradeRenewal ? (S.upgradeRenewal.item_name || S.upgradeRenewal.name) : 'renewal';
				const upRenId = S.upgradeRenewal ? (S.upgradeRenewal.renId || S.upgradeRenewal.id || '—') : '—';
				modalSub = `Step 2 of 2: Upgrading from ${esc(upRenName)} (Renewal ID: ${esc(upRenId)})`;
			}
		}

		return `
		<div class="ow-modal-overlay" data-act="close-modal-backdrop">
			<div role="dialog" aria-label="Add item" class="ow-modal-content ow-modal-item" style="width: 860px; max-width: calc(100vw - 24px); background: #ffffff; border-radius: 16px; box-shadow: 0 24px 60px rgba(22,26,51,0.25); overflow: hidden; margin: auto;">
				<div class="ow-modal-header" style="display: flex; align-items: center; gap: 12px; padding: 18px 22px; background: ${pal[0]}; border-bottom: 1px solid #eef1fb">
					<span style="width: 38px; height: 38px; border-radius: 10px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 800; color: ${pal[1]}; background: #ffffff">${pal[2]}</span>
					<div style="flex-grow: 1">
						<div style="font-family: Syne, sans-serif; font-size: 17px; font-weight: 700; color: ${pal[1]}">${modalTitle}</div>
						<div style="font-size: 13px; color: #5b6180; margin-top: 2px">${modalSub}</div>
					</div>
					<button data-act="cancel-pick" style="width: 32px; height: 32px; border: none; border-radius: 8px; background: transparent; color: #8a90ad; font-size: 20px; padding: 0; cursor: pointer;">×</button>
				</div>

				<div class="ow-modal-body" style="padding: 16px 22px; flex: 1 1 auto; min-height: 0; overflow-y: auto;">
					${(isUpgrade && upgradeStep === 2 && S.upgradeRenewal) ? `
					<div style="margin-bottom: 12px; padding: 10px 14px; background: #f5f3ff; border: 1px solid #ddd6fe; border-radius: 9px; display: flex; align-items: center; justify-content: space-between; font-size: 13px;">
						<div style="display: flex; align-items: center; gap: 8px; min-width: 0;">
							<span style="font-weight: 700; color: #6d28d9; flex-shrink: 0;">Upgrading Contract:</span>
							<b style="color: #1f2937; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${esc(S.upgradeRenewal.item_name || S.upgradeRenewal.name)}</b>
							<span style="font-family: ui-monospace, monospace; color: #7c3aed; background: #ffffff; padding: 1px 7px; border-radius: 4px; font-weight: 700; font-size: 11.5px; border: 1px solid #c4b5fd; flex-shrink: 0;">↻ ${esc(S.upgradeRenewal.renId || S.upgradeRenewal.id)}</span>
						</div>
						<div style="font-size: 12px; color: #4b5563; flex-shrink: 0; margin-left: 12px;">
							Qty: <b>${esc(S.upgradeRenewal.qty || 1)}</b> · Ends: <b>${esc(S.upgradeRenewal.end || '—')}</b>
						</div>
					</div>
					` : ''}

					${isCatalogView ? `
					<div class="ow-modal-filter-grid" style="display: grid; grid-template-columns: minmax(0, 2fr) 1fr 1fr 1fr; gap: 10px; align-items: end; margin-bottom: 12px">
						<label style="display: flex; flex-direction: column; gap: 5px; font-size: 11px; font-weight: 700; letter-spacing: 0.4px; color: #6b7190">
							SEARCH
							<span style="display: flex; align-items: center; gap: 8px; height: 38px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 9px; padding: 0 10px; background: #ffffff">
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"></circle><path d="M21 21l-6 -6"></path></svg>
								<input class="ow-pick-q-input" value="${esc(S.pickQ)}" placeholder="${isUpgrade ? 'Search item name or code to upgrade to...' : 'Item code, name or serial'}" style="border: none; outline: none; background: transparent; font-size: 13px; font-weight: 500; color: #161a33; width: 100%">
							</span>
						</label>

						<label style="display: flex; flex-direction: column; gap: 5px; font-size: 11px; font-weight: 700; letter-spacing: 0.4px; color: #6b7190">
							ITEM GROUP
							<select class="ow-filter-group" style="height: 38px; border-radius: 9px; padding: 0 10px; font-size: 13px; font-weight: 600; outline: none; border: 1px solid #dde2f3; background: #ffffff; color: #161a33">
								<option value="All">All</option>
								${(S.itemGroups || ['Firewall', 'Subscriptions', 'Switching', 'Cloud services', 'Accessories', 'Support']).map(g => `<option value="${esc(g)}" ${S.fGroup === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
							</select>
						</label>

						<label style="display: flex; flex-direction: column; gap: 5px; font-size: 11px; font-weight: 700; letter-spacing: 0.4px; color: #6b7190">
							BRAND
							<select class="ow-filter-brand" style="height: 38px; border-radius: 9px; padding: 0 10px; font-size: 13px; font-weight: 600; outline: none; border: 1px solid #dde2f3; background: #ffffff; color: #161a33">
								<option value="All">All</option>
								${(S.brandsList || ['Fortinet', 'Sophos', 'Cisco', 'Microsoft', 'Palo Alto']).map(b => `<option value="${esc(b)}" ${S.fBrand === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}
							</select>
						</label>

						<label style="display: flex; flex-direction: column; gap: 5px; font-size: 11px; font-weight: 700; letter-spacing: 0.4px; color: #6b7190">
							TENURE
							<select class="ow-filter-tenure" style="height: 38px; border-radius: 9px; padding: 0 10px; font-size: 13px; font-weight: 600; outline: none; border: 1px solid #dde2f3; background: #ffffff; color: #161a33">
								<option value="All">All</option>
								${['Perpetual', 'Monthly', '1 year', '3 years'].concat([...new Set((S.itemCatalog || []).map(i => i.tenure).filter(Boolean))].filter(t => !['Perpetual', 'Monthly', '1 year', '3 years'].includes(t))).map(t => `<option value="${esc(t)}" ${S.fTenure === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
							</select>
						</label>
					</div>
					` : `
					<div style="display: flex; gap: 10px; align-items: end; margin-bottom: 12px">
						<label style="display: flex; flex-direction: column; gap: 5px; font-size: 11px; font-weight: 700; letter-spacing: 0.4px; color: #6b7190; flex: 1;">
							SEARCH
							<span style="display: flex; align-items: center; gap: 8px; height: 38px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 9px; padding: 0 10px; background: #ffffff">
								<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="10" r="7"></circle><path d="M21 21l-6 -6"></path></svg>
								<input class="ow-pick-q-input" value="${esc(S.pickQ)}" placeholder="${isUpgrade ? 'Search renewals by ID or product name to upgrade...' : 'Search renewals...'}" style="border: none; outline: none; background: transparent; font-size: 13px; font-weight: 500; color: #161a33; width: 100%">
							</span>
						</label>
					</div>
					`}

					<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 12px; color: #5b6180">
						<span class="ow-item-modal-count">${filtered.length} of ${src.length} items</span>
						<button data-act="reset-pick-filters" style="border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 12px; font-weight: 700; cursor: pointer;">Reset filters</button>
					</div>

					<div class="ow-modal-table-scroll" style="overflow-x: auto; -webkit-overflow-scrolling: touch;">
						<div class="ow-item-modal-list-box" style="min-width: 620px; border: 1px solid #dde2f3; border-radius: 10px; overflow: hidden; max-height: 330px; overflow-y: auto">
							${me.renderItemModalListRows(filtered, isCatalogView, isUpgrade, upgradeStep)}
						</div>
					</div>
				</div>

				<div class="ow-item-modal-footer" style="display: flex; justify-content: space-between; align-items: center; padding: 14px 22px; border-top: 1px solid #eef1fb; background: #fbfcff">
					<span class="ow-item-picked-summary" style="font-size: 13px; color: #5b6180">
						${isUpgrade
				? (upgradeStep === 1
					? (pickedCount ? '1 renewal selected' : 'Select a renewal contract to upgrade')
					: (pickedCount ? '1 product selected' : 'Select a catalogue item to upgrade to'))
				: (pickedCount ? `${pickedCount} selected` : 'Tick one or more items')}
					</span>
					<span class="ow-item-modal-btns" style="display: flex; gap: 10px; align-items: center;">
						${(isUpgrade && upgradeStep === 2) ? `
						<button data-act="back-upgrade-step" style="height: 40px; padding: 0 16px; border-radius: 10px; border: 1px solid #cfd5ec; background: #ffffff; color: #2a3050; font-size: 14px; font-weight: 600; cursor: pointer;">‹ Back</button>
						` : ''}
						<button data-act="cancel-pick" style="height: 40px; padding: 0 16px; border-radius: 10px; border: 1px solid #cfd5ec; background: #ffffff; color: #2a3050; font-size: 14px; font-weight: 600; cursor: pointer;">Cancel</button>
						${isUpgrade ? `
							${upgradeStep === 1 ? `
							<button class="ow-add-picked-btn" data-act="next-upgrade-step" style="height: 40px; padding: 0 18px; border-radius: 10px; border: none; font-size: 14px; font-weight: 600; ${pickedCount ? 'background: #6d28d9; color: #ffffff; cursor: pointer;' : 'background: #e3e7f3; color: #9aa1bd; cursor: not-allowed;'}" ${pickedCount ? '' : 'disabled'}>Next: Select Product ›</button>
							` : `
							<button class="ow-add-picked-btn" data-act="add-picked" style="height: 40px; padding: 0 18px; border-radius: 10px; border: none; font-size: 14px; font-weight: 600; ${pickedCount ? 'background: #6d28d9; color: #ffffff; cursor: pointer;' : 'background: #e3e7f3; color: #9aa1bd; cursor: not-allowed;'}" ${pickedCount ? '' : 'disabled'}>Add Upgraded Item</button>
							`}
						` : `
						<button class="ow-add-picked-btn" data-act="add-picked" style="height: 40px; padding: 0 18px; border-radius: 10px; border: none; font-size: 14px; font-weight: 600; ${pickedCount ? `background: ${pal[1]}; color: #ffffff; cursor: pointer;` : 'background: #e3e7f3; color: #9aa1bd; cursor: not-allowed;'}" ${pickedCount ? '' : 'disabled'}>${pickedCount ? `Add ${pickedCount} item${pickedCount > 1 ? 's' : ''}` : 'Add items'}</button>
						`}
					</span>
				</div>
			</div>
		</div>
		`;
	}

	renderItemModalListRows(filtered, isCatalogView, isUpgrade, upgradeStep) {
		const me = this;
		const S = me.newFormState;
		const esc = frappe.utils.escape_html;
		const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
		const PAL = [['#fff1f2', '#c81e3a'], ['#e0f2fe', '#0369a1'], ['#eef2ff', '#3730a3'], ['#ecfdf5', '#047857'], ['#fff7ed', '#c2410c'], ['#fdf4ff', '#a21caf'], ['#f0fdfa', '#0f766e'], ['#fefce8', '#a16207']];
		const brandCol = (b) => {
			if (!b) return ['#f1f3f9', '#4b5270'];
			let h = 0;
			for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997;
			return PAL[h % PAL.length];
		};
		const bChip = (b, sm) => {
			const c = brandCol(b);
			return `display: inline-flex; align-items: center; gap: 5px; border-radius: 6px; padding: ${sm ? '1px 6px' : '2px 8px'}; font-size: ${sm ? '10px' : '12px'}; font-weight: 700; white-space: nowrap; background: ${c[0]}; color: ${c[1]};`;
		};
		const bDot = (b) => `width: 7px; height: 7px; border-radius: 50%; background: ${brandCol(b)[1]};`;

		const TYPEC = {
			New: ['#e8edff', '#2f4de0', '+'],
			Renewal: ['#d9f7ea', '#047857', '↻'],
			Additional: ['#e6f6f4', '#0f766e', '⊕'],
			Upgrade: ['#f3e8ff', '#6d28d9', '↑']
		};
		const pal = TYPEC[S.addMode] || TYPEC.New;

		if (isCatalogView) {
			return `
			<div style="display: grid; gap: 12px; padding: 9px 14px; font-size: 11px; font-weight: 700; letter-spacing: 0.5px; background: ${pal[0]}; color: ${pal[1]}; grid-template-columns: 22px minmax(0, 2.4fr) 1.1fr 1.1fr 0.8fr 1fr">
				<span></span><span>ITEM</span><span>ITEM GROUP</span><span>BRAND</span><span>TENURE</span><span style="text-align: right">PRICE</span>
			</div>
			${filtered.length ? filtered.map((c) => {
				const itemKey = 'c:' + c.code;
				const on = !!(S.picked || {})[itemKey];
				return `
				<button type="button" data-act="toggle-pick" data-key="${esc(itemKey)}" style="width: 100%; display: grid; grid-template-columns: 22px minmax(0, 2.4fr) 1.1fr 1.1fr 0.8fr 1fr; gap: 12px; padding: 10px 14px; border: none; border-top: 1px solid #f1f3fa; align-items: center; background: ${on ? '#f5f3ff' : '#ffffff'}; cursor: pointer;">
					<span class="ow-pick-check" style="width: 18px; height: 18px; border-radius: ${isUpgrade ? '50%' : '5px'}; flex-shrink: 0; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: #ffffff; border: 1.5px solid ${on ? pal[1] : '#c3c9de'}; background: ${on ? pal[1] : '#ffffff'}">${on ? (isUpgrade ? '●' : '✓') : ''}</span>
					<span style="min-width: 0; text-align: left">
						<b style="display: block; font-size: 13px; color: #161a33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(c.name)}</b>
						<span style="display: block; font-family: ui-monospace, monospace; font-size: 11px; color: #6b7190">${esc(c.code)}</span>
					</span>
					<span style="text-align: left; font-size: 12px; color: #2a3050">${esc(c.group)}</span>
					<span style="text-align: left"><span style="${bChip(c.brand)}"><span style="${bDot(c.brand)}"></span>${esc(c.brand)}</span></span>
					<span style="text-align: left"><span style="font-size: 12px; font-weight: 600; border-radius: 999px; padding: 2px 8px; background: #f1f3f9; color: #4b5270">${esc(c.tenure || 'Perpetual')}</span></span>
					<b style="text-align: right; font-size: 13px; color: #1d2b86">${inr(c.rate)}</b>
				</button>`;
			}).join('') : '<div style="padding: 20px; text-align: center; font-size: 13px; color: #8a90ad">No items match these filters.</div>'}
			`;
		} else {
			return `
			<div style="display: grid; gap: 12px; padding: 9px 14px; font-size: 11px; font-weight: 700; letter-spacing: 0.5px; background: ${pal[0]}; color: ${pal[1]}; grid-template-columns: 22px minmax(0, 2.2fr) 1fr 1.3fr 1fr 1fr">
				<span></span><span>ITEM FROM RENEWAL LIST</span><span>BRAND</span><span>SERIAL / CONTRACT</span><span>END DATE</span><span style="text-align: right">LAST VALUE</span>
			</div>
			${filtered.length ? filtered.map((r) => {
				const itemKey = 'r:' + (r.renId || r.id);
				const on = !!(S.picked || {})[itemKey];
				return `
				<button type="button" data-act="toggle-pick" data-key="${esc(itemKey)}" style="width: 100%; display: grid; grid-template-columns: 22px minmax(0, 2.2fr) 1fr 1.3fr 1fr 1fr; gap: 12px; padding: 11px 12px; border: none; border-top: 1px solid #f1f3fa; align-items: center; background: ${on ? pal[0] : '#ffffff'}; cursor: pointer;">
					<span class="ow-pick-check" style="width: 18px; height: 18px; border-radius: ${isUpgrade ? '50%' : '5px'}; flex-shrink: 0; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: #ffffff; border: 1.5px solid ${on ? pal[1] : '#c3c9de'}; background: ${on ? pal[1] : '#ffffff'}">${on ? (isUpgrade ? '●' : '✓') : ''}</span>
					<span style="min-width: 0; text-align: left">
						<b style="display: block; font-size: 13px; color: #161a33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(r.item_name || r.name)}</b>
						<span style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 4px; font-size: 11px">
							<span style="display: inline-flex; align-items: center; gap: 4px; background: #f5f3ff; color: #6d28d9; border: 1px solid #ddd6fe; border-radius: 6px; padding: 1px 7px; font-weight: 700">↻ ${esc(r.renId || r.id)}</span>
							<span style="background: #f1f3f9; color: #4b5270; border-radius: 6px; padding: 1px 7px; font-weight: 600">${esc(r.qty)} ${esc(r.uom || 'units')}</span>
						</span>
					</span>
					<span style="text-align: left"><span style="${bChip(r.brand)}"><span style="${bDot(r.brand)}"></span>${esc(r.brand)}</span></span>
					<span style="font-family: ui-monospace, monospace; font-size: 12px; color: #2a3050; text-align: left">${esc(r.serial || '—')}</span>
					<span style="text-align: left"><span style="display: inline-block; border-radius: 6px; padding: 2px 8px; font-size: 12px; font-weight: 700; background: #e3f7ee; color: #065f46">Ends ${esc(r.end || '')}</span></span>
					<b style="text-align: right; font-size: 13px; color: #161a33">${inr(r.amount || r.value || r.rate)}</b>
				</button>`;
			}).join('') : `<div style="padding: 16px; text-align: center; font-size: 13px; color: #8a90ad">${S.cust ? 'No active renewals found for this customer.' : 'Pick a customer in Step 1 to see their active renewals.'}</div>`}
			`;
		}
	}

	refreshItemModalList() {
		const me = this;
		const S = me.newFormState;
		if (!S) return;
		const $wrap = me.$content.find("#olv3-new-wrap");
		const isUpgrade = (S.addMode === 'Upgrade');
		const upgradeStep = isUpgrade ? (S.upgradeStep || 1) : 0;
		const isRenewalOnly = (S.addMode === 'Renewal' || S.addMode === 'Additional');
		const isRenewalView = isRenewalOnly || (isUpgrade && upgradeStep === 1);
		const isCatalogView = (S.addMode === 'New') || (isUpgrade && upgradeStep === 2);
		const pq = (S.pickQ || '').toLowerCase().trim();
		const src = isCatalogView ? (S.itemCatalog || []) : (S.renewals || []);
		const terms = pq.split(/\s+/).filter(Boolean);

		const filtered = src.filter(x => {
			if (terms.length) {
				const fullStr = (x.name + ' ' + (x.code || x.id || x.renId || '') + ' ' + (x.serial || '') + ' ' + (x.group || x.item_group || '') + ' ' + (x.brand || '') + ' ' + (x.desc || x.item_name || '')).toLowerCase();
				const match = terms.every(t => fullStr.includes(t));
				if (!match) return false;
			}
			if (isCatalogView) {
				if (S.fGroup !== 'All' && (x.group || x.item_group) !== S.fGroup) return false;
				if (S.fBrand !== 'All' && x.brand !== S.fBrand) return false;
				if (S.fTenure !== 'All' && x.tenure !== S.fTenure) return false;
			}
			return true;
		});

		$wrap.find(".ow-item-modal-count").text(`${filtered.length} of ${src.length} items`);
		$wrap.find(".ow-item-modal-list-box").html(me.renderItemModalListRows(filtered, isCatalogView, isUpgrade, upgradeStep));
		me.bindItemModalRowEvents();
		me.updateItemModalSummaryAndBtns();
	}

	updateItemModalSummaryAndBtns() {
		const me = this;
		const S = me.newFormState;
		if (!S) return;
		const $wrap = me.$content.find("#olv3-new-wrap");
		const isUpgrade = (S.addMode === 'Upgrade');
		const upgradeStep = isUpgrade ? (S.upgradeStep || 1) : 0;
		const TYPEC = {
			New: ['#e8edff', '#2f4de0', '+'],
			Renewal: ['#d9f7ea', '#047857', '↻'],
			Additional: ['#e6f6f4', '#0f766e', '⊕'],
			Upgrade: ['#f3e8ff', '#6d28d9', '↑']
		};
		const pal = TYPEC[S.addMode] || TYPEC.New;
		const pickedCount = Object.keys(S.picked || {}).filter(key => S.picked[key]).length;

		if (isUpgrade) {
			if (upgradeStep === 1) {
				$wrap.find(".ow-item-picked-summary").text(pickedCount ? '1 renewal selected' : 'Select a renewal contract to upgrade');
				const $nextBtn = $wrap.find('[data-act="next-upgrade-step"]');
				if (pickedCount > 0) {
					$nextBtn.css({ "background": "#6d28d9", "color": "#ffffff", "cursor": "pointer" }).prop("disabled", false);
				} else {
					$nextBtn.css({ "background": "#e3e7f3", "color": "#9aa1bd", "cursor": "not-allowed" }).prop("disabled", true);
				}
			} else {
				$wrap.find(".ow-item-picked-summary").text(pickedCount ? '1 product selected' : 'Select a catalogue item to upgrade to');
				const $addBtn = $wrap.find('[data-act="add-picked"]');
				if (pickedCount > 0) {
					$addBtn.css({ "background": "#6d28d9", "color": "#ffffff", "cursor": "pointer" }).prop("disabled", false);
				} else {
					$addBtn.css({ "background": "#e3e7f3", "color": "#9aa1bd", "cursor": "not-allowed" }).prop("disabled", true);
				}
			}
		} else {
			$wrap.find(".ow-item-picked-summary").text(pickedCount ? `${pickedCount} selected` : 'Tick one or more items');
			const $addBtn = $wrap.find(".ow-add-picked-btn");
			if (pickedCount > 0) {
				$addBtn.text(`Add ${pickedCount} item${pickedCount > 1 ? 's' : ''}`);
				$addBtn.css({ "background": pal[1], "color": "#ffffff", "cursor": "pointer" }).prop("disabled", false);
			} else {
				$addBtn.text("Add items");
				$addBtn.css({ "background": "#e3e7f3", "color": "#9aa1bd", "cursor": "not-allowed" }).prop("disabled", true);
			}
		}
	}

	bindItemModalRowEvents() {
		const me = this;
		const S = me.newFormState;
		const $wrap = me.$content.find("#olv3-new-wrap");
		const isUpgrade = (S.addMode === 'Upgrade');
		const upgradeStep = isUpgrade ? (S.upgradeStep || 1) : 0;
		const TYPEC = {
			New: ['#e8edff', '#2f4de0', '+'],
			Renewal: ['#d9f7ea', '#047857', '↻'],
			Additional: ['#e6f6f4', '#0f766e', '⊕'],
			Upgrade: ['#f3e8ff', '#6d28d9', '↑']
		};
		const pal = TYPEC[S.addMode] || TYPEC.New;

		$wrap.find('[data-act="toggle-pick"]').off("click").on("click", function (e) {
			e.preventDefault();
			const k = $(this).data("key");
			if (isUpgrade) {
				const wasPicked = !!(S.picked || {})[k];
				S.picked = wasPicked ? {} : { [k]: true };
			} else {
				S.picked = S.picked || {};
				S.picked[k] = !S.picked[k];
			}

			// Update all rows visually
			$wrap.find('[data-act="toggle-pick"]').each(function () {
				const rowKey = $(this).data("key");
				const on = !!(S.picked || {})[rowKey];
				$(this).css("background", on ? (S.addMode === 'New' ? '#eef2ff' : pal[0]) : '#ffffff');
				const $chk = $(this).find(".ow-pick-check");
				$chk.text(on ? (isUpgrade ? '●' : '✓') : '');
				$chk.css({
					"background": on ? pal[1] : '#ffffff',
					"border-color": on ? pal[1] : '#c3c9de'
				});
			});

			// Update footer summary and button
			me.updateItemModalSummaryAndBtns();
		});

		// Double-click to advance or confirm
		$wrap.find('[data-act="toggle-pick"]').off("dblclick").on("dblclick", function (e) {
			e.preventDefault();
			const k = $(this).data("key");
			if (isUpgrade) {
				S.picked = { [k]: true };
				if (upgradeStep === 1) {
					$wrap.find('[data-act="next-upgrade-step"]').trigger("click");
				} else if (upgradeStep === 2) {
					$wrap.find('[data-act="add-picked"]').trigger("click");
				}
			}
		});
	}

	renderItemDescModal() {
		const me = this;
		const S = me.newFormState;
		const esc = frappe.utils.escape_html;
		const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
		const it = S.lines.find(x => x.key === S.descKey);
		if (!it) return '';

		const PAL = [['#fff1f2', '#c81e3a'], ['#e0f2fe', '#0369a1'], ['#eef2ff', '#3730a3'], ['#ecfdf5', '#047857']];
		const bc = PAL[0];
		const dCount = htmlToPlain(S.descDraft || '').length;

		return `
		<div class="ow-modal-overlay" data-act="close-modal-backdrop">
			<div role="dialog" aria-label="Item description" class="ow-modal-content ow-modal-desc" style="width: 660px; max-width: calc(100vw - 24px); background: #ffffff; border-radius: 16px; box-shadow: 0 24px 60px rgba(22,26,51,0.25); overflow: hidden; margin: auto;">
				<div class="ow-modal-header" style="display: flex; align-items: flex-start; gap: 12px; padding: 18px 22px; background: #f0fdf4; border-bottom: 1px solid #dcfce7">
					<span style="width: 38px; height: 38px; border-radius: 10px; background: #ffffff; color: #16a34a; display: flex; align-items: center; justify-content: center; flex-shrink: 0">
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path></svg>
					</span>
					<div style="flex-grow: 1; min-width: 0">
						<div style="font-family: Syne, sans-serif; font-size: 17px; font-weight: 700; color: #15803d">Item description</div>
						<div style="font-size: 13px; color: #2a3050; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis"><b>${esc(it.name)}</b></div>
						<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; font-size: 12px">
							<span style="background: #ffffff; color: #4b5270; border-radius: 6px; padding: 2px 8px; font-weight: 600">Qty ${esc(it.qty)} · ${inr(it.rate)}</span>
						</div>
					</div>
					<button data-act="close-desc-modal" style="width: 32px; height: 32px; border: none; border-radius: 8px; background: transparent; color: #8a90ad; font-size: 20px; padding: 0">×</button>
				</div>

				<div class="ow-modal-body" style="padding: 18px 22px; flex: 1 1 auto; min-height: 0; overflow-y: auto;">
					<div style="font-size: 11px; font-weight: 700; letter-spacing: 0.6px; color: #8a90ad; margin-bottom: 8px">
						DESCRIPTION <span style="font-weight: 500; letter-spacing: 0">· carried to the quotation and order</span>
					</div>
					<div class="olv3-rte" style="border: 1px solid #bbf7d0; border-radius: 10px; box-shadow: 0 0 0 3px rgba(22,163,74,0.08)">
						<div class="ow-desc-editor" aria-label="Item description"></div>
					</div>
					<div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px;">
						<button data-act="reset-desc-master" style="border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 12px; font-weight: 700">Reset to item master description</button>
						<span class="ow-desc-count" style="font-size: 11px; color: #9aa1bd">${dCount} characters</span>
					</div>
				</div>

				<div class="ow-modal-desc-footer" style="display: flex; justify-content: flex-end; gap: 10px; padding: 14px 22px; border-top: 1px solid #eef1fb; background: #fbfcff">
					<div class="ow-item-modal-btns" style="display: flex; gap: 10px; align-items: center;">
						<button data-act="close-desc-modal" style="height: 40px; padding: 0 16px; border-radius: 10px; border: 1px solid #cfd5ec; background: #ffffff; color: #2a3050; font-size: 14px; font-weight: 600">Cancel</button>
						<button data-act="save-desc-modal" style="height: 40px; padding: 0 18px; border-radius: 10px; border: none; background: #16a34a; color: #ffffff; font-size: 14px; font-weight: 600">Save description</button>
					</div>
				</div>
			</div>
		</div>
		`;
	}

	bindNewFormDOMEvents() {
		const me = this;
		const S = me.newFormState;
		const $wrap = this.$content.find("#olv3-new-wrap");

		// Breadcrumb / cancel back to list
		$wrap.find('[data-act="back-to-list"], [data-act="cancel-wizard"]').on("click", (e) => {
			e.preventDefault();
			me._lastLoadedRoute = null;
			me._lastLoadedRouteKey = null;
			frappe.set_route("opp-list-v3");
			me.load("list");
		});

		// Open created opportunity
		$wrap.find('[data-act="open-created-opp"]').on("click", function (e) {
			e.preventDefault();
			const id = S.done ? S.done.id : '';
			if (id) {
				me._lastLoadedRoute = null;
				frappe.set_route("opp-list-v3", id);
				me.load(id);
			}
		});

		// Create another button
		$wrap.find('[data-act="create-another"]').on("click", (e) => {
			e.preventDefault();
			me.renderNewForm();
		});

		// Modal backdrop click
		$wrap.find(".ow-modal-overlay").on("click", function (e) {
			if ($(e.target).hasClass("ow-modal-overlay")) {
				S.addC = false;
				S.adding = false;
				S.descKey = null;
				me.renderNewFormDOM();
			}
		});

		// Go to step
		$wrap.find('[data-act="go-step"]').on("click", function (e) {
			e.preventDefault();
			const targetStep = parseInt($(this).data("step"), 10);
			if (targetStep <= S.max) {
				S.step = targetStep;
				S.done = null;
				me.renderNewFormDOM();
			}
		});

		// Back step
		$wrap.find('[data-act="step-back"]').on("click", () => {
			if (S.step > 1) {
				S.step -= 1;
				S.done = null;
				me.renderNewFormDOM();
			}
		});

		// Next step / finish
		$wrap.find('[data-act="step-next"]').on("click", () => {
			me.handleWizardNext(false);
		});

		// Save draft
		$wrap.find('[data-act="save-draft"]').on("click", () => {
			me.handleWizardNext(true);
		});

		// STEP 1: Customer search combobox input
		const $cq = $wrap.find(".ow-cq-input");
		let cqTimer = null;
		$cq.off("focus click").on("focus click", function () {
			S.cOpen = true;
			$wrap.find(".ow-cust-dropdown").show();
			$wrap.find(".ow-cq-box").css({ "border-color": "#2f4de0", "box-shadow": "0 0 0 3px rgba(47,77,224,.12)" });
		}).off("input").on("input", function () {
			S.cq = $(this).val();
			S.cOpen = true;
			$wrap.find(".ow-cust-dropdown").show();
			$wrap.find(".ow-cq-box").css({ "border-color": "#2f4de0", "box-shadow": "0 0 0 3px rgba(47,77,224,.12)" });
			clearTimeout(cqTimer);
			cqTimer = setTimeout(async () => {
				if (S.cq.trim().length >= 2) {
					try {
						const res = await frappe.call({
							method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.search_customers_for_opp",
							args: { query: S.cq.trim() }
						});
						if (res && res.message) {
							S.allCustomers = res.message;
						}
					} catch (e) { }
				} else {
					S.allCustomers = S.recentCustomers;
				}
				const count = (S.allCustomers && S.allCustomers.length) ? S.allCustomers.length : 0;
				$wrap.find(".ow-cust-head").text(S.cq.trim() ? `${count} matches for "${S.cq.trim()}"` : 'RECENT CUSTOMERS');
				$wrap.find(".ow-cust-foot").text(S.cq.trim().length >= 2 ? `Showing ${count} matches` : 'Type 2+ letters to search customers');
				$wrap.find(".ow-cust-rows").html(me.renderCustomerDropdownRows());
				me.bindCustomerPickEvents();
			}, 250);
		});

		$wrap.find('[data-act="close-c"]').off("click").on("click", (e) => {
			e.stopPropagation();
			S.cOpen = false;
			$wrap.find(".ow-cust-dropdown").hide();
			$wrap.find(".ow-cq-box").css({ "border-color": "#dfe3f0", "box-shadow": "none" });
		});

		me.bindCustomerPickEvents();

		$wrap.find('[data-act="change-cust"]').off("click").on("click", () => {
			S.cust = "";
			S.cts = [];
			S.primary = "";
			S.contacts = [];
			S.cq = "";
			S.cOpen = true;
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="new-cust-btn"]').off("click").on("click", () => {
			S.newCustMsg = true;
			S.cOpen = false;
			window.open('/app/customer/new-customer-1', '_blank');
			me.renderNewFormDOM();
		});

		// Contacts dropdown & selection
		const $ctq = $wrap.find(".ow-ctq-input");
		$ctq.off("focus click").on("focus click", function () {
			S.ctOpen = true;
			$wrap.find(".ow-ct-dropdown").show();
			$wrap.find(".ow-ct-box").css({ "border-color": "#2f4de0", "box-shadow": "0 0 0 3px rgba(47,77,224,.12)" });
		}).off("input").on("input", function () {
			S.ctQ = $(this).val();
			S.ctOpen = true;
			$wrap.find(".ow-ct-dropdown").show();
			$wrap.find(".ow-ct-box").css({ "border-color": "#2f4de0", "box-shadow": "0 0 0 3px rgba(47,77,224,.12)" });
			$wrap.find(".ow-ct-rows").html(me.renderContactDropdownRows());
			me.bindContactDropdownEvents();
		});

		$wrap.find('[data-act="close-ct"]').off("click").on("click", (e) => {
			e.stopPropagation();
			S.ctOpen = false;
			$wrap.find(".ow-ct-dropdown").hide();
			$wrap.find(".ow-ct-box").css({ "border-color": "#dfe3f0", "box-shadow": "none" });
		});

		// Outside click to close combobox dropdowns
		$(document).off("click.olv3_combobox").on("click.olv3_combobox", function (e) {
			if (!$(e.target).closest(".ow-cq-box, .ow-cust-dropdown").length) {
				S.cOpen = false;
				$wrap.find(".ow-cust-dropdown").hide();
				$wrap.find(".ow-cq-box").css({ "border-color": "#dfe3f0", "box-shadow": "none" });
			}
			if (!$(e.target).closest(".ow-ct-box, .ow-ct-dropdown").length) {
				S.ctOpen = false;
				$wrap.find(".ow-ct-dropdown").hide();
				$wrap.find(".ow-ct-box").css({ "border-color": "#dfe3f0", "box-shadow": "none" });
			}
		});

		me.bindContactDropdownEvents();

		$wrap.find('[data-act="make-primary"]').on("click", function () {
			const id = $(this).data("id");
			S.primary = id;
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="remove-contact"]').on("click", function () {
			const id = $(this).data("id");
			S.cts = S.cts.filter(y => y !== id);
			if (S.primary === id) {
				S.primary = S.cts[0] || "";
			}
			me.renderNewFormDOM();
		});

		// Add contact modal triggers
		$wrap.find('[data-act="open-add-contact"]').on("click", () => {
			S.addC = true;
			S.ctOpen = false;
			S.ncTried = false;
			S.nc = { f: '', l: '', d: '', m: '', e: '', p: !S.cts.length };
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="close-add-contact"]').on("click", () => {
			S.addC = false;
			me.renderNewFormDOM();
		});

		// Add contact fields
		$wrap.find(".ow-ncf-input").on("input", function () { S.nc.f = $(this).val(); });
		$wrap.find(".ow-ncl-input").on("input", function () { S.nc.l = $(this).val(); });
		$wrap.find(".ow-ncd-input").on("input", function () { S.nc.d = $(this).val(); });
		$wrap.find(".ow-ncm-input").on("input", function () { S.nc.m = $(this).val(); });
		$wrap.find(".ow-nce-input").on("input", function () { S.nc.e = $(this).val(); });
		$wrap.find('[data-act="pick-des-chip"]').on("click", function () {
			const des = $(this).data("des");
			S.nc.d = (S.nc.d.toLowerCase() === des.toLowerCase()) ? '' : des;
			me.renderNewFormDOM();
		});
		$wrap.find('[data-act="toggle-nc-primary"]').on("click", () => {
			S.nc.p = !S.nc.p;
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="save-contact"]').on("click", () => {
			me.saveNewContactModal(false);
		});
		$wrap.find('[data-act="save-contact-more"]').on("click", () => {
			me.saveNewContactModal(true);
		});

		// STEP 2: Details
		$wrap.find(".ow-subject-input").on("input", function () { S.title = $(this).val(); });
		$wrap.find(".ow-company-select").on("change", function () { S.company = $(this).val(); });
		$wrap.find('[data-act="toggle-brand"]').on("click", function () {
			const b = $(this).data("brand");
			if (S.brands.indexOf(b) >= 0) {
				S.brands = S.brands.filter(x => x !== b);
			} else {
				S.brands.push(b);
			}
			me.renderNewFormDOM();
		});
		$wrap.find(".ow-otype-select").on("change", function () { S.otype = $(this).val(); });
		$wrap.find(".ow-source-select").on("change", function () { S.source = $(this).val(); });
		$wrap.find(".ow-stage-select").on("change", function () {
			S.stage = $(this).val();
			const salesStagesMap = {
				"Initial Analysis": 10,
				"POC/Demos/Webinar/Session": 20,
				"Proposal": 40,
				"Negotiation": 50,
				"Order Committed": 80,
				"Closed Won": 100,
				"Closed Lost": 0,
				"Dead": 0
			};
			S.prob = String(salesStagesMap[S.stage] !== undefined ? salesStagesMap[S.stage] : 10);
			if (S.stage === "Closed Lost") {
				let d = new frappe.ui.Dialog({
					title: __('Enter details'),
					fields: [
						{
							label: __('Lost Reason'),
							fieldname: 'lost_reason',
							fieldtype: 'Data',
							reqd: 1
						}
					],
					primary_action_label: __('Submit'),
					primary_action(values) {
						d.hide();
						S.lost_reason = values.lost_reason;
						S.opp_lost_reason = values.lost_reason;
					}
				});
				d.show();
			}
		});
		$wrap.find(".ow-close-input").on("change", function () { S.close = $(this).val(); });
		$wrap.find(".ow-note-input").on("input", function () { S.note = $(this).val(); });

		// STEP 3: Items menu & actions
		$wrap.find('[data-act="toggle-add-menu"]').on("click", () => {
			S.addMenu = !S.addMenu;
			me.renderNewFormDOM();
		});
		$wrap.find('[data-act="open-add-mode"]').on("click", function () {
			const mode = $(this).data("mode");
			S.addMode = mode;
			S.addMenu = false;
			S.adding = true;
			S.picked = {};
			S.pickQ = '';
			S.fGroup = 'All';
			S.fBrand = (mode === 'New' && S.brands.length === 1) ? S.brands[0] : 'All';
			S.fTenure = 'All';
			if (mode === 'Upgrade') {
				S.upgradeStep = 1;
				S.upgradeRenewal = null;
			} else {
				S.upgradeStep = 0;
				S.upgradeRenewal = null;
			}
			me.renderNewFormDOM();
		});

		// Inline Item Edit
		$wrap.find('[data-act="start-edit-item"]').on("click", function () {
			const key = $(this).data("key");
			const it = S.lines.find(x => x.key === key);
			if (it) {
				S.editKey = key;
				S.eDraft = {
					qty: it.qty,
					rate: it.rate,
					bp: it.bp || '',
					stage: it.stage,
					fc: it.fc || '',
					exp: it.exp || '',
					orcOn: !!it.orc,
					orcType: it.orc ? (it.orc.type === 'Value' ? 'Value' : 'Unit Rate') : 'Unit Rate',
					orcVal: it.orc ? (it.orc.val !== undefined ? it.orc.val : '') : ''
				};
				me.renderNewFormDOM();
			}
		});

		$wrap.find(".ow-ed-qty").on("input", function () { S.eDraft.qty = $(this).val(); });
		$wrap.find(".ow-ed-rate").on("input", function () { S.eDraft.rate = $(this).val(); });
		$wrap.find(".ow-ed-bp").on("input", function () { S.eDraft.bp = $(this).val(); });
		$wrap.find(".ow-ed-stage").on("change", function () {
			S.eDraft.stage = $(this).val();
			if (S.eDraft.stage === "Closed Won") {
				S.eDraft.fc = "Include";
				$wrap.find(".ow-ed-fc").val("Include");
			} else if (S.eDraft.stage === "Closed Lost") {
				let d = new frappe.ui.Dialog({
					title: __('Enter details'),
					fields: [
						{
							label: __('Lost Reason'),
							fieldname: 'lost_reason',
							fieldtype: 'Data',
							reqd: 1
						}
					],
					primary_action_label: __('Submit'),
					primary_action(values) {
						d.hide();
						S.lost_reason = values.lost_reason;
						S.opp_lost_reason = values.lost_reason;
					}
				});
				d.show();
			}
		});
		$wrap.find(".ow-ed-fc").on("change", function () { S.eDraft.fc = $(this).val(); });
		$wrap.find(".ow-ed-exp").on("change", function () { S.eDraft.exp = $(this).val(); });

		// ---- inline Stage / Forecast / Expected date on newly added lines (no ✎ needed)
		const patchLine = (key, patch) => {
			S.lines = S.lines.map(x => (x.key === key ? Object.assign({}, x, patch) : x));
		};
		$wrap.find(".ow-inl-stage").on("change", function () {
			const key = $(this).data("key");
			const it = S.lines.find(x => x.key === key);
			if (!it) return;
			const v = $(this).val();
			// keep a date typed on the same strip
			const typedExp = $wrap.find(`.ow-inl-exp[data-key="${key}"]`).val();
			const patch = { stage: v };
			if (typedExp !== undefined && typedExp !== null) patch.exp = typedExp;
			if (v === "Closed Won") {
				if (!it.__fcForced) patch.__prevFc = it.fc || "";
				patch.fc = "Include";
				patch.__fcForced = 1;
			} else if (it.__fcForced) {
				patch.fc = it.__prevFc || "";
				patch.__fcForced = 0;
				patch.__prevFc = "";
			}
			patchLine(key, patch);
			if (v === "Closed Lost" && !S.opp_lost_reason) {
				const d = new frappe.ui.Dialog({
					title: __("Enter details"),
					fields: [{ label: __("Lost Reason"), fieldname: "lost_reason", fieldtype: "Data", reqd: 1 }],
					primary_action_label: __("Submit"),
					primary_action(values) {
						d.hide();
						S.lost_reason = values.lost_reason;
						S.opp_lost_reason = values.lost_reason;
					}
				});
				d.show();
			}
			me.renderNewFormDOM();
		});
		$wrap.find(".ow-inl-fc").on("change", function () {
			patchLine($(this).data("key"), { fc: $(this).val() || "" });
			me.renderNewFormDOM();
		});
		$wrap.find(".ow-inl-exp").on("change", function () {
			patchLine($(this).data("key"), { exp: $(this).val() || "" });
			me.renderNewFormDOM();
		});
		$wrap.find(".ow-ed-orc-val").on("input", function () { S.eDraft.orcVal = $(this).val(); });
		$wrap.find(".ow-ed-orc-type").on("change", function () { S.eDraft.orcType = $(this).val(); });
		$wrap.find('[data-act="toggle-orc-edit"]').on("click", () => {
			S.eDraft.orcOn = !S.eDraft.orcOn;
			me.renderNewFormDOM();
		});
		$wrap.find('[data-act="set-orc-type"]').on("click", function () {
			const t = $(this).data("type");
			S.eDraft.orcType = (t === "Value") ? "Value" : "Unit Rate";
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="cancel-edit-item"]').on("click", () => {
			S.editKey = null;
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="save-edit-item"]').on("click", function () {
			const key = $(this).data("key");
			const d = S.eDraft || {};
			const $rowWrap = $(this).closest(".ow-item-wrap");
			const selectedOrcType = $rowWrap.find(".ow-ed-orc-type").val() || d.orcType;
			const finalOrcType = (selectedOrcType === "Value") ? "Value" : "Unit Rate";
			const rawOrcVal = $rowWrap.find(".ow-ed-orc-val").length ? $rowWrap.find(".ow-ed-orc-val").val() : d.orcVal;
			const finalOrcVal = parseFloat(rawOrcVal) || 0;

			S.lines = S.lines.map(x => {
				if (x.key !== key) return x;
				const stg = d.stage || x.stage;
				const fc = (stg === "Closed Won") ? "Include" : (d.fc || x.fc || "");
				const closureDate = (stg === "Closed Won" || stg === "Closed Lost") ? (x.custom_closure_date || frappe.datetime.get_today()) : null;
				return Object.assign({}, x, {
					qty: String(Math.max(1, parseFloat(d.qty) || 1)),
					rate: String(parseFloat(d.rate) || 0),
					bp: d.bp === '' ? '' : String(parseFloat(d.bp) || 0),
					stage: stg,
					fc: fc,
					exp: d.exp || '',
					custom_closure_date: closureDate,
					orc: d.orcOn ? { type: finalOrcType, val: finalOrcVal } : null,
					commission_type: d.orcOn ? finalOrcType : '',
					rate_value: d.orcOn ? finalOrcVal : 0
				});
			});
			S.editKey = null;
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="remove-item"]').on("click", function () {
			const key = $(this).data("key");
			S.lines = S.lines.filter(x => x.key !== key);
			if (S.editKey === key) S.editKey = null;
			me.renderNewFormDOM();
		});

		// Description modal
		$wrap.find('[data-act="open-desc-item"]').off("click").on("click", async function () {
			const key = $(this).data("key");
			const it = S.lines.find(x => x.key === key);
			if (it) {
				S.descKey = key;
				if (!it.long && !it.description && it.code) {
					try {
						const res = await frappe.db.get_value("Item", it.code, ["description", "item_name"]);
						if (res && res.message && res.message.description) {
							// keep the item master's rich text (tables, lists…)
							const richDesc = res.message.description;
							it.description = htmlToPlain(richDesc);
							it.master = richDesc;
							it.long = richDesc;
						}
					} catch (e) {
						console.warn("Could not fetch item description:", e);
					}
				}
				S.descDraft = it.long || it.description || it.master || '';
				S.editKey = null;
				me.renderNewFormDOM();
			}
		});

		// Rich text editor (Frappe Text Editor / Quill) for the item description
		me._newDescEditor = null;
		const $descEd = $wrap.find(".ow-desc-editor");
		if ($descEd.length) {
			me._newDescEditor = olv3MountDescEditor($descEd, S.descDraft || '', (html, txt) => {
				S.descDraft = html;
				$wrap.find(".ow-desc-count").text(txt.length + " characters");
			});
			setTimeout(() => me._newDescEditor && me._newDescEditor.control.quill && me._newDescEditor.control.quill.focus(), 50);
		}

		$wrap.find('[data-act="reset-desc-master"]').off("click").on("click", async () => {
			const it = S.lines.find(x => x.key === S.descKey);
			if (it) {
				if (!it.master && it.code) {
					try {
						const res = await frappe.db.get_value("Item", it.code, ["description", "item_name"]);
						if (res && res.message && res.message.description) {
							it.master = res.message.description;
						}
					} catch (e) { }
				}
				S.descDraft = it.master || it.description || '';
				if (me._newDescEditor) me._newDescEditor.set(S.descDraft);
			}
		});

		$wrap.find('[data-act="close-desc-modal"]').off("click").on("click", () => {
			S.descKey = null;
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="save-desc-modal"]').off("click").on("click", () => {
			if (me._newDescEditor) S.descDraft = me._newDescEditor.get();
			S.lines = S.lines.map(x => {
				if (x.key !== S.descKey) return x;
				return Object.assign({}, x, {
					long: S.descDraft,
					description: htmlToPlain(S.descDraft)
				});
			});
			S.descKey = null;
			me.renderNewFormDOM();
		});

		// Add item modal filters & selection
		let pickTimer = null;
		$wrap.find(".ow-pick-q-input").off("input").on("input", function () {
			S.pickQ = $(this).val();
			me.refreshItemModalList();
			const isCat = (S.addMode === 'New') || (S.addMode === 'Upgrade' && S.upgradeStep === 2);
			if (isCat && S.pickQ.trim().length >= 1) {
				clearTimeout(pickTimer);
				pickTimer = setTimeout(async () => {
					try {
						const res = await frappe.call({
							method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.search_items_catalog_for_opp",
							args: { query: S.pickQ.trim(), group: S.fGroup, brand: S.fBrand, tenure: S.fTenure }
						});
						if (res && res.message) {
							const map = new Map((S.itemCatalog || []).map(i => [i.code, i]));
							res.message.forEach(i => map.set(i.code, i));
							S.itemCatalog = Array.from(map.values());
							me.refreshItemModalList();
						}
					} catch (e) { }
				}, 200);
			}
		});
		const triggerServerSearch = () => {
			const isCat = (S.addMode === 'New') || (S.addMode === 'Upgrade' && S.upgradeStep === 2);
			if (isCat) {
				clearTimeout(pickTimer);
				pickTimer = setTimeout(async () => {
					try {
						const res = await frappe.call({
							method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.search_items_catalog_for_opp",
							args: { query: (S.pickQ || '').trim(), group: S.fGroup, brand: S.fBrand, tenure: S.fTenure }
						});
						if (res && res.message) {
							const map = new Map((S.itemCatalog || []).map(i => [i.code, i]));
						res.message.forEach(i => map.set(i.code, i));
							S.itemCatalog = Array.from(map.values());
							me.refreshItemModalList();
						}
					} catch (e) { }
				}, 200);
			}
		};

		$wrap.find(".ow-filter-group").off("change").on("change", function () {
			S.fGroup = $(this).val();
			me.refreshItemModalList();
			triggerServerSearch();
		});
		$wrap.find(".ow-filter-brand").off("change").on("change", function () {
			S.fBrand = $(this).val();
			me.refreshItemModalList();
			triggerServerSearch();
		});
		$wrap.find(".ow-filter-tenure").off("change").on("change", function () {
			S.fTenure = $(this).val();
			me.refreshItemModalList();
			triggerServerSearch();
		});
		$wrap.find('[data-act="reset-pick-filters"]').off("click").on("click", () => {
			S.pickQ = '';
			S.fGroup = 'All';
			S.fBrand = 'All';
			S.fTenure = 'All';
			$wrap.find(".ow-pick-q-input").val('');
			$wrap.find(".ow-filter-group").val('All');
			$wrap.find(".ow-filter-brand").val('All');
			$wrap.find(".ow-filter-tenure").val('All');
			me.refreshItemModalList();
		});

		me.bindItemModalRowEvents();

		$wrap.find('[data-act="cancel-pick"]').off("click").on("click", () => {
			S.adding = false;
			S.picked = {};
			S.upgradeStep = 0;
			S.upgradeRenewal = null;
			me.renderNewFormDOM();
		});

		// Upgrade Next step (Step 1 -> Step 2)
		$wrap.find('[data-act="next-upgrade-step"]').off("click").on("click", () => {
			const pickedKey = Object.keys(S.picked || {}).find(k => S.picked[k]);
			if (!pickedKey) {
				frappe.show_alert({ message: "Please select a renewal to upgrade", indicator: "orange" });
				return;
			}
			const renId = pickedKey.replace(/^r:/, '');
			const renewal = (S.renewals || []).find(r => String(r.renId || r.id) === renId);
			if (!renewal) {
				frappe.show_alert({ message: "Could not find selected renewal", indicator: "orange" });
				return;
			}

			S.upgradeRenewal = renewal;
			S.upgradeStep = 2;
			S.picked = {};
			S.pickQ = '';
			S.fGroup = 'All';
			S.fBrand = 'All';
			S.fTenure = 'All';
			me.renderNewFormDOM();
		});

		// Upgrade Back step (Step 2 -> Step 1)
		$wrap.find('[data-act="back-upgrade-step"]').off("click").on("click", () => {
			S.upgradeStep = 1;
			S.picked = {};
			if (S.upgradeRenewal) {
				S.picked['r:' + (S.upgradeRenewal.renId || S.upgradeRenewal.id)] = true;
			}
			S.pickQ = '';
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="add-picked"]').off("click").on("click", () => {
			const adds = [];
			const isUpgrade = (S.addMode === 'Upgrade');
			const isNew = (S.addMode === 'New');
			const SHORT = { Firewall: 'Next Gen Firewall', Subscriptions: 'Security subscription', Switching: 'Network switch', 'Cloud services': 'Cloud licence', Accessories: 'Accessory', Support: 'Support contract' };

			if (isUpgrade && S.upgradeStep === 2) {
				const pickedKey = Object.keys(S.picked || {}).find(k => S.picked[k]);
				if (!pickedKey) {
					frappe.show_alert({ message: "Please select a catalogue item to upgrade to", indicator: "orange" });
					return;
				}
				const code = pickedKey.replace(/^c:/, '');
				const item = (S.itemCatalog || []).find(i => String(i.code) === code);
				if (!item) {
					frappe.show_alert({ message: "Could not find selected item", indicator: "orange" });
					return;
				}

				const ren = S.upgradeRenewal || {};
				const itemDesc = htmlToPlain(item.desc || item.description || '') || item.name;
				const itemRich = (item.desc || item.description || '') || item.name;
				const grpText = SHORT[item.group] || item.group || item.item_group || 'Upgrade';
				adds.push({
					key: 'l' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
					renId: ren.renId || ren.id || '',
					end: ren.end || ren.end_date || '',
					code: item.code || item.item_code || '',
					name: item.name || item.item_name || '',
					descr: grpText,
					description: itemDesc,
					master: itemRich,
					long: itemRich,
					brand: item.brand || '—',
					group: item.group || item.item_group || 'General',
					type: 'Upgrade',
					rate: String(item.rate || 0),
					qty: String(ren.qty || 1),
					bp: String(ren.rate || ren.amount || ren.bp || 0),
					stage: S.stage,
					fc: '',   // user must choose forecast
					exp: '',  // user must choose expected date
					orc: null
				});

				S.lines = S.lines.concat(adds);
				S.adding = false;
				S.picked = {};
				S.upgradeStep = 0;
				S.upgradeRenewal = null;
				frappe.show_alert({
					message: `Upgraded item "${item.name}" added with Renewal ID ${ren.renId || ren.id || ''}`,
					indicator: "green"
				});
				me.renderNewFormDOM();
				return;
			}

			const pickedKeys = Object.keys(S.picked || {}).filter(k => S.picked[k]);
			pickedKeys.forEach(k => {
				if (isNew) {
					const code = k.replace(/^c:/, '');
					const item = (S.itemCatalog || []).find(i => String(i.code) === code);
					if (!item) return;

					const itemDesc = htmlToPlain(item.desc || item.description || '') || item.name;
					const itemRich = (item.desc || item.description || '') || item.name;
					const grpText = SHORT[item.group] || item.group || item.item_group || 'General';
					adds.push({
						key: 'l' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
						code: item.code,
						name: item.name,
						descr: grpText,
						description: itemDesc,
						master: itemRich,
						long: itemRich,
						brand: item.brand,
						group: item.group,
						type: 'New',
						rate: String(item.rate || 0),
						qty: '1',
						bp: '',
						stage: S.stage,
						fc: '',   // user must choose forecast
						exp: '',  // user must choose expected date
						orc: null
					});
				} else {
					const renId = k.replace(/^r:/, '');
					const item = (S.renewals || []).find(r => String(r.renId || r.id) === renId);
					if (!item) return;

					const itemDesc = htmlToPlain(item.description || item.desc || item.item_name || item.name || '') || item.name;
					const itemRich = (item.description || item.desc || '') || item.item_name || item.name;
					const grpText = SHORT[item.item_group || item.group] || item.item_group || item.group || S.addMode;
					adds.push({
						key: 'l' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
						renId: item.renId || item.id,
						end: item.end,
						code: item.item_code || item.code,
						name: (S.addMode === 'Additional' ? 'Additional: ' : '') + (item.item_name || item.name),
						descr: grpText,
						description: itemDesc,
						master: itemRich,
						long: itemRich,
						brand: item.brand,
						group: item.item_group || item.group,
						type: S.addMode,
						rate: String(item.rate || 0),
						qty: String(S.addMode === 'Additional' ? 1 : (item.qty || 1)),
						bp: '',
						stage: S.stage,
						fc: '',   // user must choose forecast
						exp: '',  // user must choose expected date
						orc: null
					});
				}
			});

			S.lines = S.lines.concat(adds);
			S.adding = false;
			S.picked = {};
			S.upgradeStep = 0;
			S.upgradeRenewal = null;
			me.renderNewFormDOM();
		});

		// STEP 4: Team & access events
		$wrap.find(".ow-owner-select").on("change", function () {
			S.owner = $(this).val();
			const opt = $(this).find('option:selected');
			S.ownerEmail = opt.data("email") || S.owner;
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="clear-ps"]').on("click", () => {
			S.ps = '';
			S.psAuto = false;
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="pick-ps"]').on("change", function () {
			const v = $(this).val();
			if (v) {
				S.ps = v;
				S.psAuto = false;
				me.renderNewFormDOM();
			}
		});

		$wrap.find(".ow-split-input").on("input", function () {
			S.split = $(this).val();
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="set-vis"]').on("click", function () {
			S.vis = $(this).data("val");
			me.renderNewFormDOM();
		});

		$wrap.find('[data-act="add-share"]').on("change", function () {
			const p = $(this).val();
			if (p && S.shared.indexOf(p) < 0) {
				S.shared.push(p);
				me.renderNewFormDOM();
			}
		});

		$wrap.find('[data-act="remove-share"]').on("click", function () {
			const p = $(this).data("val");
			S.shared = S.shared.filter(x => x !== p);
			me.renderNewFormDOM();
		});
	}

	async selectCustomerInNewForm(cName, contactId) {
		const me = this;
		const S = me.newFormState;
		if (!S || !cName) return;

		S.cust = cName;
		S.cq = '';
		S.cOpen = false;
		S.newCustMsg = false;
		S.cts = [];
		S.contacts = [];
		S.primary = '';

		try {
			const cRes = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_customer_detail_for_opp",
				args: { customer: cName }
			});
			if (cRes && cRes.message) {
				const cd = cRes.message;
				S.cust = cd.name || cName;
				S.custName = cd.customer_name || cName;
				S.custCity = cd.city || cd.territory || "Hyderabad";
				if (cd.gstin) S.custGst = cd.gstin;
				if (cd.since) S.custSince = cd.since;
				S.custOwner = cd.owner || (cd.sales_team && cd.sales_team[0] ? cd.sales_team[0].sales_person : "Sales Team");
				S.custTeam = (cd.sales_team && cd.sales_team.length) ? cd.sales_team.map(st => st.sales_person) : [S.custOwner];
				S.owner = S.custOwner;
				S.sales_team = cd.sales_team || [];
				if (cd.orders !== undefined) S.custOrders = cd.orders;
				if (cd.company) S.company = cd.company;
				if (cd.contacts && cd.contacts.length) {
					S.contacts = cd.contacts;
					let matched = null;
					if (contactId) {
						matched = cd.contacts.find(c => c.id === contactId || c.name === contactId || c.email === contactId);
					}
					if (matched) {
						S.cts = [matched.id];
						S.primary = matched.id;
					} else {
						S.cts = [cd.contacts[0].id];
						S.primary = cd.contacts[0].id;
					}
				}
				if (cd.renewals) {
					S.renewals = cd.renewals;
				}
			}
		} catch (e) {
			console.error("Error fetching customer detail:", e);
		}

		// Auto assign pre-sales if Chennaiah customer
		if (S.custOwner === 'Chennaiah') {
			S.ps = 'Chennaiah';
			S.psAuto = true;
		}
	}

	bindCustomerPickEvents() {
		const me = this;
		const $wrap = this.$content.find("#olv3-new-wrap");

		$wrap.find('[data-act="pick-cust"]').off("click").on("click", async function () {
			const cName = $(this).data("cust");
			frappe.dom.freeze(__("Loading customer details…"));
			try {
				await me.selectCustomerInNewForm(cName);
			} finally {
				frappe.dom.unfreeze();
			}
			me.renderNewFormDOM();
		});
	}

	bindContactDropdownEvents() {
		const me = this;
		const S = me.newFormState;
		const $wrap = this.$content.find("#olv3-new-wrap");

		$wrap.find('[data-act="toggle-ct"]').off("click").on("click", function () {
			const id = $(this).data("id");
			const idx = S.cts.indexOf(id);
			if (idx >= 0) {
				S.cts.splice(idx, 1);
				if (S.primary === id) {
					S.primary = S.cts[0] || '';
				}
			} else {
				S.cts.push(id);
				if (!S.primary) S.primary = id;
			}
			me.renderNewFormDOM();
		});
	}

	async saveNewContactModal(addMore) {
		const me = this;
		const S = me.newFormState;
		const f = S.nc || {};
		S.ncTried = true;

		if (!f.f.trim()) {
			me.renderNewFormDOM();
			return;
		}
		if (!/^[6-9][0-9]{9}$/.test(f.m.replace(/\D/g, '').slice(-10))) {
			me.renderNewFormDOM();
			return;
		}

		let createdContact = null;
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.create_customer_contact_for_opp",
				args: {
					customer: S.cust,
					first_name: f.f.trim(),
					last_name: f.l.trim(),
					designation: f.d.trim(),
					email: f.e.trim(),
					phone: f.m.replace(/\D/g, '').slice(-10)
				}
			});
			if (res && res.message) {
				createdContact = res.message;
			}
		} catch (e) {
			console.warn("Could not save contact to backend:", e);
		}

		if (!createdContact) {
			const fn = (f.f.trim() + ' ' + f.l.trim()).trim();
			createdContact = {
				id: S.cust + ':new_' + Date.now(),
				name: fn,
				des: f.d.trim() || 'Contact',
				mob: f.m.replace(/\D/g, '').slice(-10),
				email: f.e.trim() || '',
				status: 'Open',
				ini: fn.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'C'
			};
		}

		S.contacts.push(createdContact);
		S.cts.push(createdContact.id);
		if (f.p || !S.primary) {
			S.primary = createdContact.id;
		}

		S.ncTried = false;
		S.nc = { f: '', l: '', d: '', m: '', e: '', p: false };
		S.addC = !!addMore;
		me.renderNewFormDOM();
	}

	async handleWizardNext(isDraft) {
		const me = this;
		const S = me.newFormState;

		const errs = {
			1: [!S.cust && 'c', (S.cust && (!S.cts || S.cts.length < 1)) && 'p'].filter(Boolean),
			2: [!S.title.trim() && 't'].filter(Boolean),
			3: [S.lines.some((l) => !l.fc || !l.exp) && 'f'].filter(Boolean),
			4: [],
			5: []
		};
		const stepOk = (n) => errs[n].length === 0;

		if (isDraft) {
			if (!S.cust) {
				S.step = 1;
				S.tried[1] = true;
				me.renderNewFormDOM();
				return;
			}
		} else {
			if (S.step === 1 && (!S.cts || S.cts.length < 1)) {
				frappe.msgprint(__("You must have to add at least 1 contact detail in the contact list."));
				S.tried[1] = true;
				me.renderNewFormDOM();
				return;
			}
			if (!stepOk(S.step)) {
				S.tried[S.step] = true;
				me.renderNewFormDOM();
				return;
			}
			if (S.step < 5) {
				S.step += 1;
				S.max = Math.max(S.max, S.step);
				S.done = null;
				me.renderNewFormDOM();
				return;
			}
		}

		// Save opportunity to backend
		frappe.dom.freeze(isDraft ? __("Saving draft opportunity…") : __("Creating opportunity…"));
		try {
			const payload = {
				customer: S.cust,
				company: S.company,
				title: S.title,
				subject: S.title,
				note: S.note,
				stage: S.stage,
				otype: S.otype,
				source: S.source,
				close: S.close,
				prob: S.prob,
				lost_reason: S.lost_reason || S.opp_lost_reason || "",
				opp_lost_reason: S.opp_lost_reason || S.lost_reason || "",
				owner: S.owner,
				owner_email: S.ownerEmail,
				sales_person: S.sales_person || S.owner,
				custom_sales_person: S.custom_sales_person || "",
				team_name: S.team_name || "",
				split: S.split,
				sales_team: (S.sales_team && S.sales_team.length) ? S.sales_team : [{
					sales_person: S.sales_person || S.custom_sales_person || S.owner,
					team_name: S.team_name || "",
					allocated_percentage: Number(S.split) || 100
				}],
				primary: S.primary,
				contacts: S.contacts.filter(c => S.cts.includes(c.id)),
				lines: (S.lines || []).map(l => {
					const itemStage = l.stage || S.stage;
					const itemFc = (itemStage === "Closed Won") ? "Include" : (l.fc || "");
					const itemCloseDate = (itemStage === "Closed Won" || itemStage === "Closed Lost") ? (l.custom_closure_date || frappe.datetime.get_today()) : null;
					if (l.orc) {
						const finalType = (l.orc.type === "Value" || l.commission_type === "Value") ? "Value" : "Unit Rate";
						const finalVal = parseFloat(l.orc.val !== undefined ? l.orc.val : l.rate_value) || 0;
						return Object.assign({}, l, {
							stage: itemStage,
							fc: itemFc,
							custom_closure_date: itemCloseDate,
							orc: { type: finalType, val: finalVal },
							commission_type: finalType,
							rate_value: finalVal
						});
					}
					return Object.assign({}, l, {
						stage: itemStage,
						fc: itemFc,
						custom_closure_date: itemCloseDate
					});
				}),
				is_draft: !!isDraft
			};

			const res = await frappe.call({
				method: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.create_new_opportunity_record",
				args: { data: JSON.stringify(payload) }
			});

			frappe.dom.unfreeze();

			if (res && res.message && res.message.success) {
				const oppId = res.message.name;
				frappe.show_alert({
					message: __("Opportunity {0} {1} successfully!", [oppId, isDraft ? "saved as draft" : "created"]),
					indicator: "green"
				});

				// Reset new form state
				me.newFormState = null;

				// Seamlessly redirect to the Opportunity detail view
				me._lastLoadedRoute = null;
				frappe.set_route("opp-list-v3", oppId);
				me.load(oppId);
				window.scrollTo({ top: 0, behavior: "smooth" });
			} else {
				throw new Error("Creation returned unsuccessful response");
			}
		} catch (err) {
			frappe.dom.unfreeze();
			console.error("Opportunity creation error:", err);
			frappe.msgprint({
				title: __("Error"),
				indicator: "red",
				message: err.message || __("Could not create opportunity. Please check required fields.")
			});
		}
	}

}