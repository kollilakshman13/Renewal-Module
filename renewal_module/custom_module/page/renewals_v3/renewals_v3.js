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

// ============================================================================
// Renewal List page (route: renewal-list) — List / Detail / New-Edit wizard
// Markup: renewal_list.html (frappe.templates["renewal_list"])
// Styles: renewal_list.css (scoped under .rl-wrap)
// Server: renewal_list.py (whitelisted methods)
// The template uses inline handlers that call window.rlPage (this page instance).
// ============================================================================
// Change this if your page methods live elsewhere (e.g. renewal_module.api).
const RN_API = "renewal_module.custom_module.page.renewals_v3.renewals_v3";
// Custom pages the Connections menu opens (anything else opens the standard form).
const RN_ROUTES = {
	"Opportunity": "opp-list-v3",
	"Quotation": "quote-list-v3",
	"Sales Order": "sales-order",
	"COF": "cof-list-v3",
};
const RN_BADGE = {
	"Active": "rn-b-active",
	"New Opp": "rn-b-newopp",
	"Cofed": "rn-b-cofed",
	"Renewed": "rn-b-renewed",
	"Lost": "rn-b-lost",
};
const RN_ACT = {
	Note: { c: "var(--rn-blue)", bg: "var(--rn-blue-bg)", ic: "note" },
	Call: { c: "var(--rn-green)", bg: "var(--rn-green-bg)", ic: "phone" },
	Appointment: { c: "var(--rn-purple)", bg: "var(--rn-purple-bg)", ic: "cal" },
	Task: { c: "var(--rn-amber)", bg: "var(--rn-amber-bg)", ic: "task" },
};
const RN_CARDS = [
	{ key: "due", label: "Due this month", sub: "Active, end date this month", ic: "cal", c: "var(--rn-accent-dark)", bg: "var(--rn-accent-light)" },
	{ key: "overdue", label: "Overdue Today", sub: "End date passed, not closed", ic: "alert", c: "var(--rn-red)", bg: "var(--rn-red-bg)" },
	{ key: "renewed", label: "Renewed this month", sub: "Marked renewed this month", ic: "trophy", c: "var(--rn-orange)", bg: "var(--rn-orange-bg)" },
	{ key: "lost", label: "Lost this month", sub: "Lost to competitor", ic: "flag", c: "var(--rn-red)", bg: "var(--rn-red-bg)" },
];
// Multi-select toolbar dropdowns: key → label, server option key, filter key
const RN_MS = {
	id: { label: "ID", key: "name", filter: "ids" },
	customer: { label: "Customer", key: "customer_name", filter: "customers" },
	owner: { label: "Owner", key: "renewal_owner", filter: "owners" },
};
const RN_SOURCES = ["Sales Invoice", "Lost Opportunity", "Manual"];
const RN_STEPS = [
	["Customer & Source", "Who and where from"],
	["Item & Term", "Product, qty, dates"],
	["Contacts", "Customer contacts"],
	["Review", "Check and save"],
];
frappe.pages['renewals-v3'].on_page_load = function (wrapper) {
	new renewalsv3page(wrapper);
};
frappe.pages['renewals-v3'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "renewals-v3");
	ensurerenewalsv3Assets();
	bindrenewalsv3ModalCloseHandlers();
	bindrenewalsv3RouterHandler();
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
			if (!frappe.renewal_list_page || frappe.renewal_list_page.wrapper !== pageWrapper) {
				frappe.renewal_list_page = new renewalsv3page(pageWrapper);
			}
			frappe.renewal_list_page.render();
		});
	});
};
function ensurerenewalsv3Assets() {
	if (!document.querySelector('link[data-renewals-v3-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-renewals-v3-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-renewals-v3-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-renewals-v3-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}
const ensureRenewalListAssets = ensurerenewalsv3Assets;
let renewalsv3RouterBound = false;

function bindrenewalsv3RouterHandler() {
	if (renewalsv3RouterBound) return;
	renewalsv3RouterBound = true;
	if (frappe.router && frappe.router.on) {
		frappe.router.on("change", () => {
			const route = (frappe.get_route && frappe.get_route()) || [];
			if (route && route[0] === "renewals-v3") {
				const page = frappe.renewals_v3_page || frappe.renewal_list_page;
				if (page) {
					page.setActiveSidebar();
					page.handleRoute();
				}
			}
		});
	}

	$(window).off("popstate.rnv3RouteSync").on("popstate.rnv3RouteSync", () => {
		const route = (frappe.get_route && frappe.get_route()) || [];
		if (route && route[0] === "renewals-v3") {
			const page = frappe.renewals_v3_page || frappe.renewal_list_page;
			if (page) {
				if (!route[1] || route[1] === "list") {
					page.showView("list");
					page.applyUrlFilters().then(() => {
						page.fetchList(false);
					});
				} else {
					page.handleRoute();
				}
			}
		}
	});
}

let renewalsv3ModalCloseHandlersBound = false;
/**
Global click and Escape handlers that close Bootstrap modals / Frappe msgprint
dialogs on this page. Bound once.
*/
function bindrenewalsv3ModalCloseHandlers() {
	if (renewalsv3ModalCloseHandlersBound) return;
	renewalsv3ModalCloseHandlersBound = true;
	$(document)
		.off("click.msgprintclose")
		.on("click.msgprintclose", ".msgprint-dialog .btn-modal-close, .msgprint-dialog .modal-header .close, .msgprint-dialog .btn-close, .msgprint-dialog [data-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();
			if (frappe.msg_dialog && typeof frappe.msg_dialog.hide === "function") {
				frappe.msg_dialog.hide();
				return;
			}
			$(this).closest(".msgprint-dialog").remove();
			$(".modal-backdrop").remove();
		});
	$(document)
		.off("click.renewalListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.renewalListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const $modal = $(this).closest(".modal");
			if ($modal.length && $modal.modal) $modal.modal("hide");
			else if ($modal.length) $modal.removeClass("show").hide();
			$(".modal-backdrop").remove();
		});
}
class renewalsv3page {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
	}
	// ======================================================================
	// Setup + helpers
	// ======================================================================
	handleRoute() {
		const route = (frappe.get_route && frappe.get_route()) || [];
		if (route[0] !== "renewals-v3") return;

		this.setActiveSidebar();

		const ro = frappe.route_options;
		let target = null;
		if (ro && ro.name) {
			target = ro.name;
			frappe.route_options = null;
		} else if (route[1] && route[1] !== "list") {
			target = route[1];
		}

		if (target === "new") {
			this.openForm(null);
			return;
		}

		if (target) {
			this.openDetail(target);
			return;
		}

		// Show List view
		this.showView("list");
		this.applyUrlFilters().then(() => {
			this.fetchList(false);
		});
	}
	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().html(frappe.render_template("renewals_v3", {}));
			this.$content = $content;
			window.rlPage = this;
			this.initState();
			this.bindDocumentEvents();
			this.bindDetailInlineEvents();
			this.setActiveSidebar();
			this.loadMeta().then(() => {
				Object.keys(RN_MS).forEach((k) => this.renderMS(k));
				this.renderStatusSelect();
				this.handleRoute();
			});
		};
		waitForContent();
	}
	initState() {
		this.L = {
			rows: [], total: 0, stats: {}, page: 1, pageSize: 20,
			ms: { id: new Map(), customer: new Map(), owner: new Map() },
			status: "", more: { brand: "", source: "", from: "", to: "" },
			adv: [], advLabels: [],
			card: "", activeSaved: null, activeSig: null, selected: new Set(),
		};
		this.savedFilters = null;
		this.msPending = { id: new Map(), customer: new Map(), owner: new Map() };
		this.msDirty = { id: false, customer: false, owner: false };
		this.msOpts = { id: [], customer: [], owner: [] };
		this.meta = { statuses: ["Draft", "Active", "New Opp", "Cofed", "Renewed", "Lost"], brands: [], has_source: false, sources: [], has_competitor: false, has_contacts: true, owner_doctype: "User" };
		this.listDirty = false;
		this.detail = null;
		this.actTab = "Activity";
		this.actFF = "Scheduled";
		this.W = null;
		this.mentions = {};
		this.chips = [];
		this.editingItemIdx = null;
	}
	$(sel) {
		return this.$content.find(sel);
	}
	el(id) {
		return this.$content.find(`#${id}`)[0];
	}
	call(method, args) {
		return frappe.call({ method: `${RN_API}.${method}`, args: args || {} }).then((r) => r.message);
	}
	esc(v) {
		return frappe.utils.escape_html(v == null ? "" : String(v));
	}
	ic(name, style) {
		return `<svg class="rn-ic"${style ? ` style="${style}"` : ""}><use href="#rl-i-${name}"/></svg>`;
	}
	inr(n) {
		return format_currency(n || 0, "INR");
	}
	fmtDate(d) {
		if (!d) return "—";
		try {
			return frappe.datetime.str_to_user(d);
		} catch (e) {
			return String(d);
		}
	}
	today() {
		return frappe.datetime.get_today();
	}
	daysLeft(d) {
		return frappe.datetime.get_day_diff(d, this.today());
	}
	badge(s) {
		return `<span class="rn-badge ${RN_BADGE[s] || "rn-b-other"}">${this.esc(s || "—")}</span>`;
	}
	urgency(r) {
		if (r.status !== "Active" || !r.end_date) {
			return { cls: "none", text: r.status === "Renewed" ? __("Renewed") : r.status === "Lost" ? __("Lost") : "—" };
		}
		const d = this.daysLeft(r.end_date);
		if (d < 0) return { cls: "red", text: __("{0} day(s) overdue", [-d]) };
		if (d === 0) return { cls: "red", text: __("Due today") };
		if (d <= 7) return { cls: "red", text: __("in {0} day(s)", [d]) };
		if (d <= 30) return { cls: "orange", text: __("in {0} days", [d]) };
		return { cls: "green", text: __("in {0} days", [d]) };
	}
	toast(message, indicator) {
		frappe.show_alert({ message, indicator: indicator || "green" });
	}
	showView(name) {
		this.$(".rn-view").removeClass("rn-active");
		this.$(`#rn-view-${name}`).addClass("rn-active");
		this.closePops();
		window.scrollTo(0, 0);
	}
	loadMeta() {
		return this.call("get_form_meta").then((m) => {
			if (!m) return;
			Object.assign(this.meta, m);
			const brands = this.el("rn-f-brand");
			brands.innerHTML = `<option value="">${__("Any")}</option>` + (m.brands || []).map((b) => `<option value="${this.esc(b)}">${this.esc(b)}</option>`).join("");
			const sources = (m.sources && m.sources.length) ? m.sources : RN_SOURCES;
			this.el("rn-f-source").innerHTML = `<option value="">${__("Any")}</option>` + sources.map((s) => `<option value="${this.esc(s)}">${this.esc(s)}</option>`).join("");
			this.$("#rn-f-source-row").toggle(!!m.has_source);
		}).catch(() => { });
	}
	bindDocumentEvents() {
		this.$("#rn-saved-name").off("keydown.rnsaved").on("keydown.rnsaved", (e) => {
			if (e.key === "Enter") {
				e.preventDefault();
				this.saveFilter();
			}
		});
		this.$("#rn-saved-q").off("input.rnsavedq").on("input.rnsavedq", () => {
			const val = this.$("#rn-saved-q").val() || "";
			this.$("#rn-saved-q-clear").toggle(Boolean(val.length > 0));
			this.renderSavedRows();
		});
		this.$("#rn-saved-q-clear").off("click.rnsavedq").on("click.rnsavedq", (e) => {
			e.stopPropagation();
			this.$("#rn-saved-q").val("").trigger("focus");
			this.$("#rn-saved-q-clear").hide();
			this.renderSavedRows();
		});
		$(document).off("click.renewalList").on("click.renewalList", (e) => {
			if (!$(e.target).closest(".rd-ie-link-wrap, .rd-ie-ac").length) {
				if (this.$content) this.$(".rd-ie-ac").removeClass("open");
			}
			if ($(e.target).closest(".rn-pop, .olv3-pop, .olv3-adv, .olv3-f-drop, .olv3-v-link-wrap, .rn-multi-trigger, [data-pop], .rn-tb button, .rd-bbtn, .rd-ie-ac").length) {
				return;
			}
			this.closePops();
		});
		$(document).off("keydown.renewalList").on("keydown.renewalList", (e) => {
			if (e.key !== "Escape") return;
			if ($(".modal.show:visible").length) return;
			if (!this.$content || $("body").attr("data-route") !== "renewals-v3") return;
			if (this.$(".rd-ie-ac.open").length) {
				this.$(".rd-ie-ac").removeClass("open");
				return;
			}
			const $editingField = this.$(".rd-inline-field.is-editing");
			if ($editingField.length) {
				this.cancelInlineEditField($editingField.first());
				return;
			}
			if (this.editingItemIdx !== null && this.editingItemIdx !== undefined) {
				const it = this.detail && this.detail.view && (this.detail.view.items || [])[this.editingItemIdx];
				if (it && it._is_new) this.detail.view.items.splice(this.editingItemIdx, 1);
				this.editingItemIdx = null;
				this.renderDetailItems();
				return;
			}
			if (this.$(".rn-pop.rn-open, .olv3-pop").length) {
				this.closePops();
				return;
			}
			if (this.$("#rn-view-detail").hasClass("rn-active")) this.back();
		});
	}
	closePops(applyPending = false) {
		if (this.$content) {
			Object.keys(RN_MS).forEach((k) => {
				if (this.msDirty && this.msDirty[k]) {
					if (this.msPending) this.msPending[k] = new Map(this.L.ms[k]);
					this.msDirty[k] = false;
				}
			});
			this.$(".rn-pop").removeClass("rn-open");
			this.$(".olv3-pop").remove();
		}
	}
	togglePop(name, e) {
		if (e) e.stopPropagation();
		if (name && typeof name !== "string") {
			name = name.dataset ? name.dataset.pop : $(name).data("pop");
		}
		if (name === "filter" || name === "adv") {
			return this.toggleAdv(null, e);
		}
		const $p = this.$(`#rn-pop-${name}`);
		const was = $p.hasClass("rn-open");
		this.closePops();
		if (was) return;
		if (name === "saved") {
			const $sq = this.$("#rn-saved-q");
			if ($sq.length) {
				$sq.val("");
				this.$("#rn-saved-q-clear").hide();
				setTimeout(() => $sq.trigger("focus"), 0);
			}
			this.renderSaved();
		}
		$p.addClass("rn-open");
		if (name.startsWith("ms-")) {
			const k = name.slice(3);
			this.msPending[k] = new Map(this.L.ms[k]);
			this.msDirty[k] = false;
			const inp = $p.find(".rn-ms-search input")[0];
			if (inp) {
				inp.value = "";
				setTimeout(() => inp.focus(), 0);
			}
			this.msLoad(k, "");
		}
	}
	toggleAdv(btn, e) {
		if (e) {
			e.preventDefault();
			e.stopPropagation();
		}
		const $host = this.$("#rn-filter-tb");
		const $existing = $host.find(".olv3-adv");
		const wasOpen = $existing.length > 0;
		this.closePops();
		if (!wasOpen) {
			this.openAdv($host);
		}
	}
	adjustPopupPosition($pop) {
		if (!$pop || !$pop.length) return;
		const winW = $(window).width() || window.innerWidth || 1200;
		if (winW <= 768) {
			$pop.css({ left: "", right: "", "max-width": "", width: "" });
			return;
		}
		$pop.css({ left: "", right: "", "max-width": "" });

		const rect = $pop[0].getBoundingClientRect();
		if (rect.right > winW - 12) {
			$pop.css({ left: "auto", right: "0" });
		}
		const r2 = $pop[0].getBoundingClientRect();
		if (r2.left < 10) {
			const maxW = Math.min(500, winW - 20);
			$pop.css({ left: "0", right: "auto", "max-width": maxW + "px" });
		}
	}
	async advFieldList() {
		if (this.advFields) return this.advFields;
		await new Promise((res) => frappe.model.with_doctype("Renewal List", res));
		const OK = ["Data", "Link", "Select", "Date", "Datetime", "Currency", "Int", "Float", "Percent", "Check", "Small Text", "Text", "Long Text", "Dynamic Link", "Autocomplete", "Duration", "Rating"];
		const meta = frappe.get_meta("Renewal List");

		const stdParentFields = [
			{ doctype: "Renewal List", fieldname: "name", key: "name", label: "ID", fieldtype: "Link", options: "Renewal List" },
			{ doctype: "Renewal List", fieldname: "owner", key: "owner", label: "Created By", fieldtype: "Link", options: "User" },
			{ doctype: "Renewal List", fieldname: "creation", key: "creation", label: "Created Date", fieldtype: "Datetime" },
			{ doctype: "Renewal List", fieldname: "modified", key: "modified", label: "Last Modified Date", fieldtype: "Datetime" },
			{ doctype: "Renewal List", fieldname: "modified_by", key: "modified_by", label: "Last Modified By", fieldtype: "Link", options: "User" },
		];
		const stdFieldNames = new Set(stdParentFields.map((f) => f.fieldname));

		const parentFields = stdParentFields.concat(
			(meta.fields || [])
				.filter((f) => OK.includes(f.fieldtype) && f.label && !f.hidden && !stdFieldNames.has(f.fieldname))
				.map((f) => ({
					doctype: "Renewal List",
					fieldname: f.fieldname,
					key: f.fieldname,
					label: f.label,
					fieldtype: f.fieldtype,
					options: f.options
				}))
		).sort((a, b) => a.label.localeCompare(b.label));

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
		const L = this.L;
		const fields = await this.advFieldList();
		const fmeta = (fn) => fields.find((f) => f.key === fn || f.fieldname === fn || (f.doctype + ":" + f.fieldname) === fn) || fields[0];

		// working copy: [key, op, value]
		const rows = (L.adv || []).map((c) => {
			let key = c[0];
			let op = c[1];
			let val = c[2];
			if (c.length >= 4 && c[0] && c[1]) {
				if (c[0] !== "Renewal List") {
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
		if (!rows.length) rows.push(["end_date", ">=", ""]);

		const $p = $(`<span class="olv3-pop olv3-adv rn-adv-pop">
			<span class="hd"><b>Advanced filter</b><span>All conditions must match</span></span>
			<span class="rows"></span>
			<span class="af">
				<button class="clr" type="button">Clear all</button>
				<span class="olv3-adv-acts">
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
				const fys = (frappe.boot && frappe.boot.fiscal_years) || ["2026-2027", "2025-2026", "2024-2025", "2023-2024", "2022-2023"];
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
					["next 6 months", "Next 6 Months"],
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
				const hasCur = spans.some(([sp]) => sp === curSpan);
				const optsHtml = (hasCur ? spans : spans.concat([[curSpan, curSpan]])).map(([sp, lbl]) => `<option value="${esc(sp)}" ${sp === curSpan ? "selected" : ""}>${esc(lbl)}</option>`).join("");
				return `<select data-k="v">${optsHtml}</select>`;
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
			const targetDoc = (f.fieldtype === "Link" && f.options) ? f.options : (f.fieldname === "name" ? "Renewal List" : null);
			if (targetDoc && !["between", "timespan", "fiscal year", "is"].includes(opLower)) {
				const valStr = Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined && x !== "").join(", ") : (v === undefined || v === null ? "" : v);
				return `<div class="olv3-v-link-wrap">
					<input type="text" data-k="v" class="olv3-v-link-input" data-doctype="${esc(targetDoc)}" value="${esc(valStr)}" placeholder="${["in", "not in"].includes(opLower) ? "Select or enter comma-separated" : "Select " + esc(f.label || targetDoc)}" autocomplete="off">
					<div class="olv3-v-link-menu">
						<div class="olv3-v-link-list"></div>
					</div>
				</div>`;
			}
			if (["in", "not in"].includes(opLower)) {
				const valStr = Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined && x !== "").join(", ") : (v === undefined || v === null ? "" : v);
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
					<button class="rm" type="button" data-rm="${i}" aria-label="Remove condition">×</button>
				</span>`;
			}).join("") + `<button class="add" type="button">+ Add condition</button>`);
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
				const fys = (frappe.boot && frappe.boot.fiscal_years) || ["2026-2027", "2025-2026", "2024-2025"];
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
					const fys = (frappe.boot && frappe.boot.fiscal_years) || ["2026-2027", "2025-2026", "2024-2025"];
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
			rows.push(["status", "=", "Active"]);
			draw();
		});
		$p.find(".cc").on("click", () => $p.remove());
		$p.find(".clr").on("click", () => {
			L.adv = [];
			L.advLabels = [];
			L.page = 1;
			$p.remove();
			this.fetchList(true);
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
			L.adv = ok.map((r) => {
				const f = fmeta(r[0]);
				let val = r[2];
				const opL = String(r[1] || "").toLowerCase();
				if (["like", "not like"].includes(opL) && typeof val === "string") {
					val = `%${val}%`;
				}
				return [f.doctype || "Renewal List", f.fieldname, r[1], val, f.key];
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
					v = String(v || "");
				} else if (opL === "fiscal year") {
					v = String(v || "");
				} else {
					if (f.fieldtype === "Currency" && v !== "") v = format_currency(v);
					else if (["Date", "Datetime"].includes(f.fieldtype) && opL !== "is") v = frappe.datetime.str_to_user(v);
					else if (f.fieldtype === "Check") v = v == 1 ? "Yes" : "No";
					else if (Array.isArray(v)) v = v.filter((x) => x !== null && x !== undefined && x !== "").join(", ");
				}
				return [`${f.label} ${opTxt}`, String(v)];
			});
			L.page = 1;
			return ok;
		};

		$p.find(".ap").on("click", () => {
			syncAndApplyAdv();
			$p.remove();
			this.fetchList(true);
		});

		$p.find(".sv").on("click", () => {
			syncAndApplyAdv();
			const filtersToSave = this.getListFiltersForSave();
			if (!filtersToSave.length) {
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
					await this.persistListFilter(filter_name, filtersToSave);
					$p.remove();
					this.fetchList(true);
					this.toast(__('Saved "{0}"', [filter_name]));
				},
				__("Save Filter"),
				__("Save")
			);
		});
	}
	// ======================================================================
	// LIST
	// ======================================================================
	listFilters() {
		const L = this.L;
		return {
			ids: [...L.ms.id.keys()],
			customers: [...L.ms.customer.keys()],
			owners: [...L.ms.owner.keys()],
			status: L.status,
			brand: L.more.brand,
			source: L.more.source,
			end_from: L.more.from,
			end_to: L.more.to,
			card: L.card,
			adv: L.adv || [],
		};
	}
	fetchList(reset) {
		const L = this.L;
		if (reset) L.page = 1;
		const start = (L.page - 1) * L.pageSize;
		this.updateUrlWithFilters();
		this.$("#rn-body").html(`<tr><td colspan="9" class="rn-loading">${__("Loading renewals…")}</td></tr>`);
		return this.call("get_list_data", { filters: this.listFilters(), start, page_length: L.pageSize }).then((res) => {
			res = res || { rows: [], total: 0 };
			L.rows = res.rows || [];
			L.total = res.total || 0;
			if (res.stats) L.stats = res.stats;
			this.listDirty = false;
			this.renderList();
		});
	}
	async refreshList(btn) {
		if (btn) {
			const $b = $(btn);
			if ($b.hasClass("is-refreshing")) return;
			$b.addClass("is-refreshing");
			try {
				await this.fetchList(true);
			} finally {
				$b.removeClass("is-refreshing");
			}
			return;
		}
		clearTimeout(this._listTimer);
		this._listTimer = setTimeout(() => this.fetchList(true), 200);
	}
	renderStats() {
		this.$("#rn-stats").html(RN_CARDS.map((c) => `
<div class="rn-stat ${this.L.card === c.key ? "rn-on" : ""}" onclick="rlPage.setCard('${c.key}')">
<div class="rn-stat-top"><span class="rn-stat-label">${c.label}</span><span class="rn-stat-ic" style="background:${c.bg};color:${c.c};">${this.ic(c.ic)}</span></div>
<div class="rn-stat-val" style="color:${c.c};">${this.L.stats[c.key] != null ? this.L.stats[c.key] : "—"}</div>
<div class="rn-stat-sub">${c.sub}</div>
</div>`).join(""));
	}
	renderList() {
		const L = this.L;
		this.$("#rn-body").html(L.rows.map((r, i) => {
			const u = this.urgency(r);
			const sub = (r.source && String(r.source).trim().toLowerCase() !== "manual") ? r.source : "";
			return `<tr onclick="rlPage.openDetail(${i})">
<td class="rn-c-cb" onclick="event.stopPropagation()"><input type="checkbox" class="rn-cb" ${L.selected.has(r.name) ? "checked" : ""} onchange="rlPage.toggleOne(${i}, this.checked)"></td>
<td><div class="rn-id"><span class="rn-dot ${u.cls}"></span>${this.esc(r.name)}</div>${sub ? `<div class="rn-sub">${this.esc(sub)}</div>` : ""}</td>
<td>${this.esc(r.customer_name || "—")}</td>
<td><div class="rn-prod" title="${this.esc(r.product_name)}">${this.esc(r.product_name || r.item_code || "—")}</div>${r.brand ? `<span class="rn-brand">${this.esc(r.brand)}</span>` : ""}</td>
<td>${this.fmtDate(r.end_date)}<div class="rn-due ${u.cls}">${u.text}</div></td>
<td class="rn-num">${flt(r.total_quantity)}</td>
<td class="rn-num"><b>${this.inr(r.total_amount)}</b></td>
<td>${this.esc(r.owner_name || r.renewal_owner || "—")}</td>
<td>${this.badge(r.status)}</td>
</tr>`;
		}).join(""));
		this.$("#rn-empty").toggle(L.rows.length === 0);
		this.renderListMeta();
		this.renderStats();
		this.renderChips();
	}
	renderListMeta() {
		const L = this.L;
		const total = L.total || 0;
		const pages = Math.max(1, Math.ceil(total / L.pageSize));
		if (L.page > pages) L.page = pages;
		const from = total ? (L.page - 1) * L.pageSize + 1 : 0;
		const to = Math.min(L.page * L.pageSize, total);

		const sel = L.selected.size ? ` · ${L.selected.size} ${__("selected")}` : "";
		this.$("#rn-result-count").text(`${total} ${total === 1 ? __("renewal") : __("renewals")}`);
		this.$("#rn-count").text(`Showing ${from}–${to} of ${total} renewals${sel}`);

		const nums = [];
		for (let p = Math.max(1, L.page - 2); p <= Math.min(pages, L.page + 2); p++) {
			nums.push(p);
		}

		this.$("#rn-pagination").html(`
			<button type="button" class="rn-pg-btn" data-pg="${L.page - 1}" ${L.page <= 1 ? "disabled" : ""}>‹</button>
			${nums.map((p) => `<button type="button" class="rn-pg-btn ${p === L.page ? "rn-on" : ""}" data-pg="${p}">${p}</button>`).join("")}
			<button type="button" class="rn-pg-btn" data-pg="${L.page + 1}" ${L.page >= pages ? "disabled" : ""}>›</button>
		`);

		this.$("#rn-pagination").off("click.rnpg").on("click.rnpg", "[data-pg]", (e) => {
			e.preventDefault();
			const p = Number($(e.currentTarget).data("pg"));
			if (p >= 1 && p <= pages && p !== L.page) {
				L.page = p;
				this.fetchList(false);
			}
		});

		this.$("#rn-cb-all").prop("checked", L.rows.length > 0 && L.rows.every((r) => L.selected.has(r.name)));
	}

	setPageSize(sz) {
		sz = Number(sz) || 20;
		if (sz !== this.L.pageSize) {
			this.L.pageSize = sz;
			this.L.page = 1;
			this.fetchList(false);
		}
	}

	setPage(n) {
		this.setPageSize(n);
	}
	setCard(k) {
		this.L.card = this.L.card === k ? "" : k;
		this.fetchList(true);
	}
	setStatus(v) {
		this.L.status = v;
		this.$("#rn-status").toggleClass("rn-has", Boolean(v));
		this.fetchList(true);
	}
	renderStatusSelect() {
		this.el("rn-status").innerHTML = `<option value="">${__("Status")}</option>` +
			this.meta.statuses.map((s) => `<option value="${this.esc(s)}" ${this.L.status === s ? "selected" : ""}>${this.esc(s)}</option>`).join("");
		this.$("#rn-status").toggleClass("rn-has", Boolean(this.L.status));
	}
	setPage(n) {
		this.L.pageSize = n;
		this.$(".rn-pg").each((i, b) => $(b).toggleClass("rn-on", Number($(b).data("size")) === n));
		this.fetchList(true);
	}
	loadMore() {
		this.fetchList(false);
	}
	toggleOne(i, on) {
		const r = this.L.rows[i];
		if (!r) return;
		if (on) this.L.selected.add(r.name);
		else this.L.selected.delete(r.name);
		this.renderListMeta();
	}
	toggleAll(on) {
		this.L.rows.forEach((r) => (on ? this.L.selected.add(r.name) : this.L.selected.delete(r.name)));
		this.renderList();
	}
	// ---- multi-select dropdowns (server-side search)
	renderMS(k) {
		const m = RN_MS[k];
		const n = this.L.ms[k].size;
		const ph = k === "customer" ? __("Search customer, manager, territory...") : __("Search {0}...", [m.label.toLowerCase()]);
		this.el(`rn-ms-${k}`).innerHTML = `
<div class="rn-multi">
<button type="button" class="rn-multi-trigger ${n ? "rn-has" : ""}" data-pop="ms-${k}" onclick="rlPage.togglePop(this, event)"><span>${m.label}${n ? ` (${n})` : ""}</span>${this.ic("down")}</button>
<div class="rn-pop" id="rn-pop-ms-${k}" onclick="event.stopPropagation()">
<div class="rn-ms-search"><input placeholder="${ph}" oninput="rlPage.msSearch('${k}', this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();rlPage.msApply('${k}');}"></div>
<div class="rn-ms-list" id="rn-ms-list-${k}"><div class="rn-sub" style="padding:8px;">${__("Loading…")}</div></div>
<div class="rn-ms-foot">
<button type="button" class="rn-ms-clear" onclick="rlPage.msClear('${k}')">${__("Clear")}</button>
<button type="button" class="rn-ms-done" onclick="rlPage.msApply('${k}')">${__("Done")}</button>
</div>
</div>
</div>`;
	}
	msLoad(k, txt) {
		const sel = this.msPending[k] || this.L.ms[k];
		return this.call("get_filter_options", { key: RN_MS[k].key, txt, selected: [...sel.keys()] }).then((opts) => {
			opts = opts || [];
			opts.sort((a, b) => (sel.has(b.value) - sel.has(a.value)));
			this.msOpts[k] = opts;
			this.msList(k);
		});
	}
	msList(k) {
		const sel = this.msPending[k] || this.L.ms[k];
		const opts = this.msOpts[k] || [];
		this.el(`rn-ms-list-${k}`).innerHTML = opts.length
			? opts.map((o, i) => {
				const tipParts = [o.label];
				if (o.am) tipParts.push(`Account Manager: ${o.am}`);
				if (o.territory) tipParts.push(`Territory: ${o.territory}`);
				return `<label class="rn-ms-opt" title="${this.esc(tipParts.join(" · "))}"><input type="checkbox" ${sel.has(o.value) ? "checked" : ""} onchange="rlPage.msToggle('${k}', ${i}, this.checked)"><span class="rn-ms-opt-text"><span class="rn-ms-opt-main">${this.esc(o.label)}</span>${o.sub ? `<span class="rn-ms-opt-sub">${this.esc(o.sub)}</span>` : ""}</span></label>`;
			}).join("")
			: `<div class="rn-sub" style="padding:8px;">${__("No matches")}</div>`;
	}
	msSearch(k, q) {
		clearTimeout(this._msTimer);
		this._msTimer = setTimeout(() => this.msLoad(k, q || ""), 250);
	}
	msToggle(k, i, on) {
		const o = (this.msOpts[k] || [])[i];
		if (!o) return;
		if (!this.msPending[k]) this.msPending[k] = new Map(this.L.ms[k]);
		if (on) this.msPending[k].set(o.value, o.label);
		else this.msPending[k].delete(o.value);
		this.msDirty[k] = true;
	}
	msApply(k) {
		if (this.msPending[k]) {
			this.L.ms[k] = new Map(this.msPending[k]);
		}
		this.msDirty[k] = false;
		this.msUpdateTrigger(k);
		this.closePops();
		this.fetchList(true);
	}
	msClear(k) {
		if (this.msPending[k]) this.msPending[k].clear();
		this.L.ms[k].clear();
		this.msDirty[k] = false;
		this.msList(k);
		this.msUpdateTrigger(k);
		this.closePops();
		this.fetchList(true);
	}
	msUpdateTrigger(k) {
		const n = this.L.ms[k].size;
		const $t = this.$(`#rn-ms-${k} .rn-multi-trigger`);
		$t.toggleClass("rn-has", n > 0);
		$t.find("span").text(RN_MS[k].label + (n ? ` (${n})` : ""));
	}
	// ---- more filters + chips
	applyMore() {
		this.L.more = {
			brand: this.el("rn-f-brand").value,
			source: this.el("rn-f-source").value,
			from: this.el("rn-f-from").value,
			to: this.el("rn-f-to").value,
		};
		this.closePops();
		this.fetchList(true);
	}
	clearMore() {
		this.L.more = { brand: "", source: "", from: "", to: "" };
		if (this.el("rn-f-brand")) this.el("rn-f-brand").value = "";
		if (this.el("rn-f-source")) this.el("rn-f-source").value = "";
		if (this.el("rn-f-from")) this.el("rn-f-from").value = "";
		if (this.el("rn-f-to")) this.el("rn-f-to").value = "";
		this.closePops();
		this.fetchList(true);
	}
	clearAll() {
		const L = this.L;
		Object.values(L.ms).forEach((m) => m.clear());
		Object.keys(this.msPending).forEach((k) => this.msPending[k].clear());
		Object.keys(this.msDirty).forEach((k) => (this.msDirty[k] = false));
		L.status = "";
		L.more = { brand: "", source: "", from: "", to: "" };
		if (this.el("rn-f-brand")) this.el("rn-f-brand").value = "";
		if (this.el("rn-f-source")) this.el("rn-f-source").value = "";
		if (this.el("rn-f-from")) this.el("rn-f-from").value = "";
		if (this.el("rn-f-to")) this.el("rn-f-to").value = "";
		L.adv = [];
		L.advLabels = [];
		L.card = "";
		L.activeSaved = null;
		L.activeSig = null;
		Object.keys(RN_MS).forEach((k) => this.renderMS(k));
		this.renderStatusSelect();
		localStorage.removeItem("renewals_v3_last_filters");
		this.fetchList(true);
	}
	renderChips() {
		const L = this.L;
		const chips = [];
		Object.keys(RN_MS).forEach((k) => L.ms[k].forEach((label, value) => {
			chips.push({ kind: "ms", k, value, label: RN_MS[k].label, text: label, onRemove: () => { L.ms[k].delete(value); this.msUpdateTrigger(k); } });
		}));
		if (L.status) {
			chips.push({ kind: "status", label: __("Status"), text: L.status, onRemove: () => { L.status = ""; this.renderStatusSelect(); } });
		}
		if (L.card) {
			const cardDef = RN_CARDS.find((c) => c.key === L.card);
			chips.push({ kind: "card", label: __("View"), text: cardDef ? cardDef.label : L.card, onRemove: () => { L.card = ""; } });
		}
		if (L.more && L.more.brand) {
			chips.push({ kind: "more", label: __("Brand"), text: L.more.brand, onRemove: () => { L.more.brand = ""; if (this.el("rn-f-brand")) this.el("rn-f-brand").value = ""; } });
		}
		if (L.more && L.more.source) {
			chips.push({ kind: "more", label: __("Source"), text: L.more.source, onRemove: () => { L.more.source = ""; if (this.el("rn-f-source")) this.el("rn-f-source").value = ""; } });
		}
		if (L.more && (L.more.from || L.more.to)) {
			const txt = (L.more.from && L.more.to) ? `${L.more.from} to ${L.more.to}` : (L.more.from ? `From ${L.more.from}` : `To ${L.more.to}`);
			chips.push({ kind: "more", label: __("Date"), text: txt, onRemove: () => { L.more.from = ""; L.more.to = ""; if (this.el("rn-f-from")) this.el("rn-f-from").value = ""; if (this.el("rn-f-to")) this.el("rn-f-to").value = ""; } });
		}
		(L.advLabels || []).forEach((lab, i) => {
			chips.push({
				kind: "adv",
				label: lab[0],
				text: lab[1],
				onRemove: () => {
					L.adv.splice(i, 1);
					L.advLabels.splice(i, 1);
				}
			});
		});

		this.chips = chips;
		const $c = this.$("#rn-chips");
		if (!chips.length) {
			$c.empty().removeClass("rn-chips-visible");
			this.$("#rn-filter-cnt").text(0);
			this.$("#rn-filter-tb").removeClass("rn-has");
			return;
		}

		$c.addClass("rn-chips-visible").html(
			chips.map((c, i) => `<span class="rn-chip"><em>${this.esc(c.label)}:</em> ${this.esc(c.text)}<button type="button" data-chip="${i}">×</button></span>`).join("")
			+ `<button type="button" class="rn-chip-clrall" data-act="clrall">${__("Clear all")}</button>`
		);

		$c.off("click").on("click", "[data-chip]", (e) => {
			e.stopPropagation();
			const idx = +$(e.currentTarget).data("chip");
			if (chips[idx] && chips[idx].onRemove) {
				chips[idx].onRemove();
				this.fetchList(true);
			}
		}).on("click", '[data-act="clrall"]', (e) => {
			e.stopPropagation();
			this.clearAll();
		});

		const advN = (L.adv || []).length;
		this.$("#rn-filter-cnt").text(advN);
		this.$("#rn-filter-tb").toggleClass("rn-has", advN > 0);
		this.renderSavedButton();
	}
	removeChip(i) {
		const c = this.chips[i];
		if (!c || !c.onRemove) return;
		c.onRemove();
		this.fetchList(true);
	}
	// ---- saved filters (List Filter DocType integration)
	getListFiltersForSave() {
		const L = this.L;
		const f = [];
		const ids = [...L.ms.id.keys()];
		const customers = [...L.ms.customer.keys()];
		const owners = [...L.ms.owner.keys()];
		if (ids.length) f.push(["Renewal List", "name", "in", ids]);
		if (customers.length) f.push(["Renewal List", "customer_name", "in", customers]);
		if (owners.length) f.push(["Renewal List", "renewal_owner", "in", owners]);
		if (L.status) f.push(["Renewal List", "status", "=", L.status]);
		if (L.more && L.more.from) f.push(["Renewal List", "end_date", ">=", L.more.from]);
		if (L.more && L.more.to) f.push(["Renewal List", "end_date", "<=", L.more.to]);
		if (L.card === "due") {
			f.push(["Renewal List", "status", "=", "Active"]);
			f.push(["Renewal List", "end_date", "Timespan", "this month"]);
		} else if (L.card === "overdue") {
			f.push(["Renewal List", "end_date", "<", this.today()]);
			f.push(["Renewal List", "status", "not in", ["Renewed", "Lost"]]);
		} else if (L.card === "renewed") {
			f.push(["Renewal List", "status", "=", "Renewed"]);
			f.push(["Renewal List", "modified", "Timespan", "this month"]);
		} else if (L.card === "lost") {
			f.push(["Renewal List", "status", "=", "Lost"]);
			f.push(["Renewal List", "modified", "Timespan", "this month"]);
		}
		(L.adv || []).forEach((c) => {
			if (Array.isArray(c)) {
				if (c.length >= 4) f.push([c[0] || "Renewal List", c[1], c[2], c[3]]);
				else f.push(["Renewal List", c[0], c[1], c[2]]);
			}
		});
		return f;
	}
	async loadSavedFilters(force) {
		if (this.savedFilters && !force) return this.savedFilters;
		this.savedFilters = await frappe.db.get_list("List Filter", {
			fields: ["name", "filter_name", "filters", "for_user"],
			filters: { reference_doctype: "Renewal List" },
			or_filters: [["for_user", "=", frappe.session.user], ["for_user", "is", "not set"]],
			order_by: "filter_name asc",
			limit: 100
		}).catch(() => []);
		return this.savedFilters;
	}
	renderSavedButton() {
		const L = this.L;
		if (!L) return;
		const sig = JSON.stringify(this.getListFiltersForSave());
		if (L.activeSaved && L.activeSig !== sig) {
			L.activeSaved = null;
			L.activeSig = null;
		}
		const $btn = this.$('[data-pop="saved"]');
		const $tb = $btn.closest(".rn-tb");
		$tb.toggleClass("rn-has", Boolean(L.activeSaved));
		const $lbl = $btn.find(".lbl");
		if ($lbl.length) {
			$lbl.text(L.activeSaved || __("Saved Filters"));
		}
	}
	async persistListFilter(filter_name, filtersArr) {
		const me = frappe.session.user;
		const filters = JSON.stringify(filtersArr);
		await this.loadSavedFilters();
		const existing = (this.savedFilters || []).find((x) => x.filter_name === filter_name && x.for_user === me);
		if (existing) {
			await frappe.db.set_value("List Filter", existing.name, "filters", filters);
		} else {
			await frappe.db.insert({
				doctype: "List Filter",
				reference_doctype: "Renewal List",
				filter_name,
				for_user: me,
				filters
			});
		}
		this.L.activeSaved = filter_name;
		this.L.activeSig = filters;
		await this.loadSavedFilters(true);
		this.renderSavedButton();
	}
	renderSavedRows() {
		const $list = this.$("#rn-saved-list");
		const saved = this.savedFilters || [];
		if (!saved.length) {
			$list.html(`<div class="rn-sub" style="padding:4px 2px 8px;">${__("No saved filters yet")}</div>`);
			return;
		}
		const fields = this.advFields || [];
		const me = frappe.session.user;
		const q = (this.$("#rn-saved-q").val() || "").trim().toLowerCase();
		const labelOf = (dt, fn) => {
			const key = dt && dt !== "Renewal List" ? `${dt}:${fn}` : fn;
			const match = fields.find((x) => x.key === key || x.fieldname === fn);
			return match ? match.label : fn;
		};
		const descOf = (arr) => {
			if (!Array.isArray(arr) || !arr.length) return __("No conditions");
			return arr.map((c) => {
				if (!Array.isArray(c) || c.length < 3) return "";
				const dt = (c.length >= 4 ? c[0] : "Renewal List") || "Renewal List";
				const fn = c.length >= 4 ? c[1] : c[0];
				const op = c.length >= 4 ? c[2] : c[1];
				const v = c.length >= 4 ? c[3] : c[2];
				let valStr = "";
				if (Array.isArray(v)) {
					const clean = v.filter((x) => x !== null && x !== undefined && x !== "");
					valStr = clean.length > 2 ? `${clean.length} selected` : clean.join(", ");
				} else {
					valStr = String(v === null || v === undefined ? "" : v).replace(/^%|%$/g, "");
				}
				return `${labelOf(dt, fn)} ${op} ${valStr}`.trim();
			}).filter(Boolean).join(" · ") || __("No conditions");
		};
		const rowsHtml = saved.reduce((acc, s) => {
			let arr = [];
			try { arr = JSON.parse(s.filters || "[]"); } catch (e) { arr = []; }
			const desc = descOf(arr);
			if (q && !String(s.filter_name || "").toLowerCase().includes(q) && !desc.toLowerCase().includes(q)) {
				return acc;
			}
			const isActive = this.L.activeSaved === s.filter_name;
			const mine = s.for_user === me;
			acc.push(`<div class="rn-saved-i ${isActive ? "rn-on" : ""}" data-saved-name="${this.esc(s.name)}" onclick="rlPage.useSaved(this.dataset.savedName)">
				<span class="rn-saved-dot"></span>
				<span class="rn-saved-meta">
					<span class="rn-saved-title">${this.esc(s.filter_name)}${mine ? "" : `<span class="rn-saved-sh">SHARED</span>`}</span>
					<span class="rn-saved-desc">${this.esc(desc)}</span>
				</span>
				${mine ? `<small data-saved-del="${this.esc(s.name)}" onclick="event.stopPropagation();rlPage.delSaved(this.dataset.savedDel)">✕</small>` : ""}
			</div>`);
			return acc;
		}, []);
		$list.html(rowsHtml.length ? rowsHtml.join("") : `<div class="rn-sub" style="padding:4px 2px 8px;">${__("No saved filters match")}</div>`);
	}
	async renderSaved(force) {
		const $list = this.$("#rn-saved-list");
		$list.html(`<div class="rn-sub" style="padding:8px 4px;">${__("Loading…")}</div>`);
		await Promise.all([
			this.advFieldList().catch(() => []),
			this.loadSavedFilters(force)
		]);
		this.renderSavedRows();
	}
	async saveFilter() {
		const name = (this.el("rn-saved-name").value || "").trim();
		if (!name) return this.toast(__("Give the filter a name"), "orange");
		const filtersToSave = this.getListFiltersForSave();
		if (!filtersToSave.length) return this.toast(__("Apply some filters first"), "orange");
		await this.persistListFilter(name, filtersToSave);
		this.el("rn-saved-name").value = "";
		await this.renderSaved(true);
		this.toast(__('Saved "{0}"', [name]));
	}
	async useSaved(docName) {
		const list = await this.loadSavedFilters();
		const s = (list || []).find((x) => x.name === docName);
		if (!s) return;
		let arr = [];
		try { arr = JSON.parse(s.filters || "[]"); } catch (e) { arr = []; }
		const fields = await this.advFieldList().catch(() => []);
		const getFieldLabel = (dt, fn) => {
			const key = dt && dt !== "Renewal List" ? `${dt}:${fn}` : fn;
			const match = (fields || []).find((f) => (f.doctype === dt && f.fieldname === fn) || f.key === key || f.fieldname === fn);
			return match ? match.label : fn;
		};

		const L = this.L;
		Object.keys(RN_MS).forEach((k) => L.ms[k].clear());
		L.status = "";
		L.more = { brand: "", source: "", from: "", to: "" };
		if (this.el("rn-f-brand")) this.el("rn-f-brand").value = "";
		if (this.el("rn-f-source")) this.el("rn-f-source").value = "";
		if (this.el("rn-f-from")) this.el("rn-f-from").value = "";
		if (this.el("rn-f-to")) this.el("rn-f-to").value = "";
		L.adv = [];
		L.advLabels = [];
		L.card = "";

		(Array.isArray(arr) ? arr : []).forEach((c) => {
			if (!Array.isArray(c) || c.length < 3) return;
			const dt = (c.length >= 4 ? c[0] : "Renewal List") || "Renewal List";
			const fn = c.length >= 4 ? c[1] : c[0];
			const op = c.length >= 4 ? c[2] : c[1];
			const val = c.length >= 4 ? c[3] : c[2];
			const opL = String(op || "").toLowerCase().trim();

			if (dt === "Renewal List" && (fn === "name" || fn === "id") && ["=", "in"].includes(opL)) {
				[].concat(val || []).map((x) => String(x || "").trim()).filter(Boolean).forEach((id) => L.ms.id.set(id, id));
			} else if (dt === "Renewal List" && (fn === "customer_name" || fn === "customer") && ["=", "in"].includes(opL)) {
				[].concat(val || []).map((x) => String(x || "").trim()).filter(Boolean).forEach((cu) => L.ms.customer.set(cu, cu));
			} else if (dt === "Renewal List" && (fn === "renewal_owner" || fn === "owner") && ["=", "in"].includes(opL)) {
				[].concat(val || []).map((x) => String(x || "").trim()).filter(Boolean).forEach((ow) => L.ms.owner.set(ow, ow));
			} else if (dt === "Renewal List" && fn === "status" && opL === "=") {
				L.status = String(val || "").trim();
			} else {
				const key = dt !== "Renewal List" ? `${dt}:${fn}` : fn;
				L.adv.push([dt, fn, op, val, key]);
				const valDisplay = Array.isArray(val)
					? val.filter((x) => x !== null && x !== undefined && x !== "").join(", ")
					: String(val === null || val === undefined ? "" : val).replace(/^%|%$/g, "");
				L.advLabels.push([`${getFieldLabel(dt, fn)} ${op}`, valDisplay]);
			}
		});

		if (L.ms.owner.size && frappe.db && this.meta.owner_doctype === "User") {
			const owners = [...L.ms.owner.keys()];
			const users = await frappe.db.get_list("User", {
				fields: ["name", "full_name"],
				filters: { name: ["in", owners] },
				limit: owners.length
			}).catch(() => []);
			(users || []).forEach((u) => {
				if (L.ms.owner.has(u.name)) L.ms.owner.set(u.name, u.full_name || u.name);
			});
		}

		L.activeSaved = s.filter_name;
		L.activeSig = JSON.stringify(this.getListFiltersForSave());
		Object.keys(RN_MS).forEach((k) => this.renderMS(k));
		this.renderStatusSelect();
		this.renderSavedButton();
		this.closePops();
		this.fetchList(true);
	}
	delSaved(docName) {
		const s = (this.savedFilters || []).find((x) => x.name === docName);
		const fName = s ? s.filter_name : docName;
		frappe.confirm(
			__("Are you sure you want to delete filter {0}?", [`<b>${this.esc(fName)}</b>`]),
			async () => {
				await frappe.db.delete_doc("List Filter", docName);
				if (this.L.activeSaved === fName) {
					this.L.activeSaved = null;
					this.L.activeSig = null;
					this.renderSavedButton();
				}
				await this.loadSavedFilters(true);
				this.toast(__("Filter deleted"));
			}
		);
	}
	updateUrlWithFilters() {
		try {
			const route = (frappe.get_route && frappe.get_route()) || [];
			if (route[0] !== "renewals-v3" || (route[1] && route[1] !== "list")) return;

			const newUrl = new URL(window.location.href);
			const L = this.L;
			if (!L) return;

			// IDs
			const idKeys = [...(L.ms && L.ms.id ? L.ms.id.keys() : [])];
			if (idKeys.length) {
				newUrl.searchParams.set("id", idKeys.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("id");
				newUrl.searchParams.delete("name");
			}

			// Customers
			const custKeys = [...(L.ms && L.ms.customer ? L.ms.customer.keys() : [])];
			if (custKeys.length) {
				newUrl.searchParams.set("customer", custKeys.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("customer");
				newUrl.searchParams.delete("customer_name");
			}

			// Owners
			const ownerKeys = [...(L.ms && L.ms.owner ? L.ms.owner.keys() : [])];
			if (ownerKeys.length) {
				newUrl.searchParams.set("owner", ownerKeys.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("owner");
				newUrl.searchParams.delete("renewal_owner");
			}

			// Status
			if (L.status) {
				newUrl.searchParams.set("status", L.status);
			} else {
				newUrl.searchParams.delete("status");
			}

			// KPI card
			if (L.card) {
				newUrl.searchParams.set("card", L.card);
			} else {
				newUrl.searchParams.delete("card");
			}

			// More filters
			if (L.more && L.more.brand) {
				newUrl.searchParams.set("brand", L.more.brand);
			} else {
				newUrl.searchParams.delete("brand");
			}
			if (L.more && L.more.source) {
				newUrl.searchParams.set("source", L.more.source);
			} else {
				newUrl.searchParams.delete("source");
			}
			if (L.more && L.more.from) {
				newUrl.searchParams.set("from", L.more.from);
			} else {
				newUrl.searchParams.delete("from");
			}
			if (L.more && L.more.to) {
				newUrl.searchParams.set("to", L.more.to);
			} else {
				newUrl.searchParams.delete("to");
			}

			// Advanced filters
			if (L.adv && L.adv.length) {
				const standardAdvFilters = L.adv.map((c) => {
					if (c.length >= 4) return [c[0] || "Renewal List", c[1], c[2], c[3]];
					return ["Renewal List", c[0], c[1], c[2]];
				});
				newUrl.searchParams.set("filters", JSON.stringify(standardAdvFilters));
			} else {
				newUrl.searchParams.delete("filters");
			}

			const newSearch = newUrl.search;
			if (newSearch) {
				localStorage.setItem("renewals_v3_last_filters", newSearch);
			} else {
				localStorage.removeItem("renewals_v3_last_filters");
			}

			window.history.replaceState({}, "", newUrl.toString());
		} catch (err) {
			console.error("Failed to update URL with filters:", err);
		}
	}

	async applyUrlFilters() {
		// Restore saved filters when returning from detail view (no URL params present).
		if (!window.location.search) {
			const savedQs = localStorage.getItem("renewals_v3_last_filters") || "";
			if (savedQs) {
				window.history.replaceState({}, "", window.location.pathname + savedQs);
				localStorage.removeItem("renewals_v3_last_filters");
			}
		}

		const params = new URLSearchParams(window.location.search);
		const hasFilterParams = params.has("filters") || params.has("customer") || params.has("customer_name") ||
			params.has("id") || params.has("name") || params.has("owner") || params.has("renewal_owner") ||
			params.has("status") || params.has("card") || params.has("brand") || params.has("source") ||
			params.has("from") || params.has("to");

		const L = this.L;
		if (!L) return;

		if (hasFilterParams) {
			L.ms.id.clear();
			L.ms.customer.clear();
			L.ms.owner.clear();
			L.status = "";
			L.card = "";
			L.more = { brand: "", source: "", from: "", to: "" };
			L.adv = [];
			L.advLabels = [];
			L.page = 1;

			// IDs
			const idRaw = params.get("id") || params.get("name") || "";
			if (idRaw) {
				idRaw.split(",").map((s) => {
					try { return decodeURIComponent(s.trim()); } catch (e) { return s.trim(); }
				}).filter(Boolean).forEach((id) => L.ms.id.set(id, id));
			}

			// Customers
			const custRaw = params.get("customer") || params.get("customer_name") || "";
			if (custRaw) {
				const custs = custRaw.split(",").map((s) => {
					try { return decodeURIComponent(s.trim()); } catch (e) { return s.trim(); }
				}).filter(Boolean);
				custs.forEach((c) => L.ms.customer.set(c, c));
			}

			// Owners
			const ownerRaw = params.get("owner") || params.get("renewal_owner") || "";
			if (ownerRaw) {
				const owners = ownerRaw.split(",").map((s) => {
					try { return decodeURIComponent(s.trim()); } catch (e) { return s.trim(); }
				}).filter(Boolean);
				owners.forEach((o) => L.ms.owner.set(o, o));
				if (owners.length && frappe.db) {
					frappe.db.get_list("User", {
						fields: ["name", "full_name"],
						filters: { name: ["in", owners] },
						limit: owners.length
					}).then((users) => {
						(users || []).forEach((u) => {
							if (L.ms.owner.has(u.name)) {
								L.ms.owner.set(u.name, u.full_name || u.name);
							}
						});
						this.msUpdateTrigger("owner");
						this.renderChips();
					}).catch(() => {});
				}
			}

			// Status
			const statusRaw = params.get("status") || "";
			if (statusRaw) {
				try { L.status = decodeURIComponent(statusRaw).trim(); } catch (e) { L.status = statusRaw.trim(); }
			}

			// KPI card
			const cardRaw = params.get("card") || "";
			if (cardRaw) {
				L.card = cardRaw.trim();
			}

			// More filters
			L.more.brand = params.get("brand") || "";
			L.more.source = params.get("source") || "";
			L.more.from = params.get("from") || "";
			L.more.to = params.get("to") || "";
			if (this.el("rn-f-brand")) this.el("rn-f-brand").value = L.more.brand;
			if (this.el("rn-f-source")) this.el("rn-f-source").value = L.more.source;
			if (this.el("rn-f-from")) this.el("rn-f-from").value = L.more.from;
			if (this.el("rn-f-to")) this.el("rn-f-to").value = L.more.to;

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
						const match = (fields || []).find((f) => (f.doctype === dt && f.fieldname === fn) || f.fieldname === fn || f.key === fn);
						return match ? match.label : fn;
					};

					parsed.forEach((c) => {
						if (!c) return;
						let dt = "Renewal List", fn = "", op = "=", val = "";
						if (Array.isArray(c)) {
							if (c.length >= 4) {
								dt = c[0] || "Renewal List";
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
							dt = c.doctype || "Renewal List";
							fn = c.fieldname || "";
							op = c.operator || "=";
							val = c.value;
						}

						if (!fn) return;
						const opLower = String(op).toLowerCase().trim();
						let cleanVal = val;
						if (typeof cleanVal === "string") cleanVal = cleanVal.trim();

						if ((fn === "customer_name" || fn === "customer") && ["=", "in", "equals", "=="].includes(opLower)) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach((item) => {
								const s = String(item || "").trim();
								if (s) L.ms.customer.set(s, s);
							});
						} else if ((fn === "name" || fn === "id") && ["=", "in", "equals", "=="].includes(opLower)) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach((item) => {
								const s = String(item || "").trim();
								if (s) L.ms.id.set(s, s);
							});
						} else if ((fn === "renewal_owner" || fn === "owner") && ["=", "in", "equals", "=="].includes(opLower)) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach((item) => {
								const s = String(item || "").trim();
								if (s) L.ms.owner.set(s, s);
							});
						} else if (fn === "status" && ["=", "equals", "=="].includes(opLower)) {
							L.status = String(cleanVal || "").trim();
						} else {
							const key = dt && dt !== "Renewal List" ? `${dt}:${fn}` : fn;
							const exists = L.adv.some((a) => (a[0] === dt || (!a[0] && dt === "Renewal List")) && a[1] === fn && a[2] === op && a[3] == cleanVal);
							if (!exists) {
								L.adv.push([dt || "Renewal List", fn, op, cleanVal, key]);
								const valDisplay = Array.isArray(cleanVal)
									? cleanVal.filter((x) => x !== null && x !== undefined && x !== "").join(", ")
									: String(cleanVal || "");
								L.advLabels.push([`${getFieldLabel(dt, fn)} ${op}`, valDisplay]);
							}
						}
					});
				}
			}

			Object.keys(RN_MS).forEach((k) => this.msUpdateTrigger(k));
			this.renderStatusSelect();
			this.renderChips();
			this.renderStats();
		}

		this.updateUrlWithFilters();
	}

	back() {
		this.editingItemIdx = null;
		const currentRoute = (frappe.get_route && frappe.get_route()) || [];
		if (currentRoute[0] === "renewals-v3" && currentRoute[1]) {
			frappe.set_route("renewals-v3");
			return;
		}
		this.showView("list");
		this.applyUrlFilters().then(() => {
			this.fetchList(false);
		});
	}
	// ======================================================================
	// DETAIL
	// ======================================================================
	openNew() {
		const currentRoute = (frappe.get_route && frappe.get_route()) || [];
		if (currentRoute[0] === "renewals-v3" && currentRoute[1] !== "new") {
			frappe.set_route("renewals-v3", "new");
			return;
		}
		this.openForm(null);
	}
	openDetail(arg) {
		const name = typeof arg === "number" ? (this.L.rows[arg] || {}).name : arg;
		if (!name) return Promise.resolve();
		if (window.location.search) {
			localStorage.setItem("renewals_v3_last_filters", window.location.search);
		}
		const currentRoute = (frappe.get_route && frappe.get_route()) || [];
		if (currentRoute[0] === "renewals-v3" && currentRoute[1] !== name) {
			frappe.set_route("renewals-v3", name);
			return Promise.resolve();
		}
		this.editingItemIdx = null;
		this.showView("detail");
		this.$("#rd-crumb").text(name);
		return this.call("get_doc_detail", { name }).then((res) => {
			if (!res) return;
			this.detail = res;
			this.renderDetail();
		}).catch(() => this.back());
	}
	reloadDetail() {
		this.listDirty = true;
		return this.openDetail(this.detail.view.name);
	}
	async refreshDetail(btn) {
		const name = (this.detail && this.detail.view && this.detail.view.name) || (frappe.get_route && frappe.get_route()[1]);
		if (!name || name === "list" || name === "new") return;
		const $b = btn ? $(btn) : $();
		if ($b.hasClass("is-refreshing")) return;
		$b.addClass("is-refreshing");
		try {
			this.listDirty = true;
			await this.openDetail(name);
		} finally {
			$b.removeClass("is-refreshing");
		}
	}
	bindDetailInlineEvents() {
		const $c = this.$content;
		if (!$c || !$c.length) return;
		$c.off(".rdInline");

		// ---- inline field editing (matching orc_list_v3 model)
		$c.on("click.rdInline", ".rd-inline-field .rd-inline-edit-btn", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const $field = $(e.currentTarget).closest(".rd-inline-field");
			this.startInlineEditField($field);
		});
		$c.on("click.rdInline", ".rd-inline-field .rd-val-text.editable", (e) => {
			if ($(e.target).closest("a, .rd-link-open").length) {
				return; // allow opening linked Customer
			}
			e.preventDefault();
			e.stopPropagation();
			const $field = $(e.currentTarget).closest(".rd-inline-field");
			this.startInlineEditField($field);
		});
		$c.on("click.rdInline", ".rd-inline-field .rd-btn-cancel", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const $field = $(e.currentTarget).closest(".rd-inline-field");
			this.cancelInlineEditField($field);
		});
		$c.on("click.rdInline", ".rd-inline-field .rd-btn-save", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const $field = $(e.currentTarget).closest(".rd-inline-field");
			this.saveInlineEditField($field);
		});
		$c.on("keydown.rdInline", ".rd-inline-field .rd-inline-input", (e) => {
			const $field = $(e.currentTarget).closest(".rd-inline-field");
			if (e.key === "Enter") {
				e.preventDefault();
				$field.find(".rd-ie-ac").removeClass("open");
				this.saveInlineEditField($field);
			} else if (e.key === "Escape") {
				e.preventDefault();
				e.stopPropagation();
				$field.find(".rd-ie-ac").removeClass("open");
				this.cancelInlineEditField($field);
			}
		});

		// ---- Link search autocomplete for inline fields & item_code
		let acTimer = null;
		const loadLinkMenu = ($inp, txt) => {
			const dt = $inp.data("doctype");
			const $menu = $inp.closest(".rd-ie-link-wrap").find(".rd-ie-ac");
			if (!dt || !$menu.length) return;
			frappe.call({
				type: "GET",
				method: "frappe.desk.search.search_link",
				args: { doctype: dt, txt: txt || "", page_length: 15 },
				callback: (r) => {
					const items = (r && r.message) || [];
					if (!items.length) {
						$menu.html(`<div class="rd-ie-ac-empty">${__("No matches")}</div>`).addClass("open");
						return;
					}
					$menu.html(items.map((it) => `
						<div class="rd-ie-ac-item" data-val="${this.esc(it.value)}" data-desc="${this.esc(it.description || "")}">
							<b>${this.esc(it.value)}</b>
							${it.description && it.description !== it.value ? `<small>${this.esc(it.description)}</small>` : ""}
						</div>
					`).join("")).addClass("open");
				}
			});
		};
		$c.on("focus.rdInline", ".rd-ie-link-wrap input[data-doctype]", (e) => {
			const $inp = $(e.currentTarget);
			$c.find(".rd-ie-ac").not($inp.closest(".rd-ie-link-wrap").find(".rd-ie-ac")).removeClass("open");
			loadLinkMenu($inp, ($inp.val() || "").trim());
		});
		$c.on("input.rdInline", ".rd-ie-link-wrap input[data-doctype]", (e) => {
			const $inp = $(e.currentTarget);
			$inp.removeData("val").attr("data-val", "");
			clearTimeout(acTimer);
			acTimer = setTimeout(() => {
				loadLinkMenu($inp, ($inp.val() || "").trim());
			}, 200);
		});
		$c.on("mousedown.rdInline click.rdInline", ".rd-ie-ac-item", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const $opt = $(e.currentTarget);
			const $wrap = $opt.closest(".rd-ie-link-wrap");
			const $inp = $wrap.find("input[data-doctype]");
			const val = String($opt.attr("data-val") || "");
			const desc = String($opt.attr("data-desc") || "");
			const dt = $inp.data("doctype");
			$wrap.find(".rd-ie-ac").removeClass("open");

			if ($inp.hasClass("rd-item-code-input")) {
				$inp.val(val).data("val", val).attr("data-val", val);
				const $tr = $inp.closest("tr");
				frappe.db.get_value("Item", val, ["item_name", "brand", "standard_rate"], (r) => {
					const m = (r && r.message) || r;
					if (!m) return;
					if (m.item_name) $tr.find(".rd-item-name-input").val(m.item_name);
					if (m.brand) $tr.find(".rd-item-brand-input").val(m.brand);
					if (m.standard_rate && !flt($tr.find(".rd-item-rate-input").val())) {
						$tr.find(".rd-item-rate-input").val(flt(m.standard_rate));
					}
					updateItemLiveAmt($tr);
				});
			} else if (dt === "User") {
				$inp.data("val", val).attr("data-val", val).val(desc && desc !== val ? desc : val);
			} else {
				$inp.data("val", val).attr("data-val", val).val(val);
			}
		});

		// ---- inline item row editing (matching orc_list_v3 model)
		const updateItemLiveAmt = ($tr) => {
			const qty = flt($tr.find(".rd-item-qty-input").val()) || 0;
			const rate = flt($tr.find(".rd-item-rate-input").val()) || 0;
			$tr.find(".rd-item-live-amt").text(this.inr(qty * rate));
		};

		$c.on("click.rdInline", "#rd-add-item-btn", (e) => {
			e.preventDefault();
			if (!this.detail || !this.detail.view) return;
			if (!this.detail.can_write || this.detail.view.docstatus !== 0) {
				return this.toast(__("You don't have permission to edit this renewal"), "red");
			}
			const v = this.detail.view;
			if (!v.items) v.items = (v.item && v.item.item_code) ? [Object.assign({}, v.item)] : [];
			const newIdx = v.items.length;
			v.items.push({
				item_code: "",
				item_name: "",
				brand: "",
				invoice_no: "",
				start_date: v.start_date || this.today(),
				end_date: v.end_date || this.today(),
				qty: 1,
				rate: 0,
				amount: 0,
				_is_new: true,
			});
			this.editingItemIdx = newIdx;
			this.renderDetailItems();
			setTimeout(() => {
				this.$content.find(`.rd-item-editing[data-idx="${newIdx}"] .rd-item-code-input`).focus();
			}, 50);
		});
		$c.on("click.rdInline", '[data-act="edit-item"]', (e) => {
			e.preventDefault();
			e.stopPropagation();
			if (!this.detail || !this.detail.can_write || this.detail.view.docstatus !== 0) {
				return this.toast(__("You don't have permission to edit this renewal"), "red");
			}
			const idx = Number($(e.currentTarget).data("idx"));
			this.editingItemIdx = idx;
			this.renderDetailItems();
			setTimeout(() => {
				this.$content.find(`.rd-item-editing[data-idx="${idx}"] .rd-item-code-input`).focus();
			}, 50);
		});
		$c.on("click.rdInline", '[data-act="cancel-item"]', (e) => {
			e.preventDefault();
			e.stopPropagation();
			const idx = Number($(e.currentTarget).data("idx"));
			const items = (this.detail && this.detail.view && this.detail.view.items) || [];
			const it = items[idx];
			if (it && it._is_new) {
				items.splice(idx, 1);
			}
			this.editingItemIdx = null;
			this.renderDetailItems();
		});
		$c.on("click.rdInline", '[data-act="save-item"]', (e) => {
			e.preventDefault();
			e.stopPropagation();
			const idx = Number($(e.currentTarget).data("idx"));
			const $tr = $(e.currentTarget).closest("tr");
			const item_code = ($tr.find(".rd-item-code-input").val() || "").trim();
			const item_name = ($tr.find(".rd-item-name-input").val() || "").trim();
			const brand = $tr.find(".rd-item-brand-input").val() || "";
			const start_date = $tr.find(".rd-item-start-input").val() || this.detail.view.start_date;
			const end_date = $tr.find(".rd-item-end-input").val() || this.detail.view.end_date;
			const invoice_no = ($tr.find(".rd-item-inv-input").val() || "").trim();
			const qty = flt($tr.find(".rd-item-qty-input").val()) || 0;
			const rate = flt($tr.find(".rd-item-rate-input").val()) || 0;

			if (!item_code) {
				this.toast(__("Item Code is required"), "orange");
				$tr.find(".rd-item-code-input").focus();
				return;
			}
			if (start_date && end_date && end_date <= start_date) {
				this.toast(__("End Date must be after Start Date"), "orange");
				return;
			}

			const items = this.detail.view.items || [];
			if (items[idx]) {
				Object.assign(items[idx], {
					item_code, item_name, brand, start_date, end_date, invoice_no, qty, rate, amount: qty * rate,
				});
				delete items[idx]._is_new;
			}

			this.call("save_renewal_items", {
				name: this.detail.view.name,
				items: JSON.stringify(items),
			}).then((res) => {
				if (res) {
					this.editingItemIdx = null;
					this.detail = res;
					this.listDirty = true;
					this.renderDetail();
					this.toast(__("Items saved successfully"));
				}
			});
		});
		$c.on("click.rdInline", '[data-act="del-item"]', (e) => {
			e.preventDefault();
			e.stopPropagation();
			const idx = Number($(e.currentTarget).data("idx"));
			const items = this.detail.view.items || [];
			const it = items[idx];
			if (!it) return;

			frappe.confirm(__("Delete item <b>{0}</b>?", [this.esc(it.item_code || "item")]), () => {
				const next = items.slice();
				next.splice(idx, 1);
				this.call("save_renewal_items", {
					name: this.detail.view.name,
					items: JSON.stringify(next),
				}).then((res) => {
					if (res) {
						this.editingItemIdx = null;
						this.detail = res;
						this.listDirty = true;
						this.renderDetail();
						this.toast(__("Item removed"));
					}
				});
			});
		});
		$c.on("click.rdInline", '[data-act="desc-item"]', (e) => {
			e.preventDefault();
			e.stopPropagation();
			const idx = Number($(e.currentTarget).data("idx"));
			this.openDesc(idx);
		});
		$c.on("input.rdInline change.rdInline", ".rd-item-qty-input, .rd-item-rate-input", (e) => {
			updateItemLiveAmt($(e.currentTarget).closest("tr"));
		});
	}
	renderDetail() {
		const v = this.detail.view;
		if (!v.items) v.items = (v.item && v.item.item_code) ? [v.item] : [];
		const it = v.item || v.items[0] || {};
		const u = this.urgency(v);
		const poc = (v.contacts || []).find((c) => c.poc) || (v.contacts || [])[0];
		const canEdit = !!(this.detail.can_write && v.docstatus === 0);
		this.$("#rd-crumb").text(v.product_name);
		const endColor = u.cls === "red" ? "var(--rn-red)" : u.cls === "orange" ? "var(--rn-amber)" : "inherit";

		if (this.editingItemIdx !== null && this.editingItemIdx !== undefined && this.editingItemIdx >= v.items.length) {
			this.editingItemIdx = null;
		}

		const renderInlineField = (fieldname, label, displayHtml, rawVal, opts = {}) => {
			const type = opts.type || "text";
			const inputVal = rawVal !== undefined && rawVal !== null ? this.esc(rawVal) : "";
			if (!canEdit) {
				return `<span class="rd-val-text ${opts.extraCls || ""}">${displayHtml}</span>`;
			}
			let inputHtml = "";
			if (type === "link") {
				const dispVal = opts.inputDisplay !== undefined && opts.inputDisplay !== null ? this.esc(opts.inputDisplay) : inputVal;
				inputHtml = `<div class="rd-ie-link-wrap"><input type="text" class="rd-inline-input rd-link-input" data-doctype="${this.esc(opts.doctype || "")}" data-val="${inputVal}" value="${dispVal}" placeholder="${this.esc(label)}" autocomplete="off" /><div class="rd-ie-ac"></div></div>`;
			} else if (type === "select") {
				inputHtml = `<select class="rd-inline-input">${(opts.options || []).map((o) => `<option value="${this.esc(o)}" ${String(rawVal || "") === String(o) ? "selected" : ""}>${this.esc(o)}</option>`).join("")}</select>`;
			} else {
				inputHtml = `<input type="${type}" class="rd-inline-input ${opts.isBigTitle ? "rd-inline-input-title" : ""}" value="${inputVal}" placeholder="${this.esc(label)}" />`;
			}
			return `
				<div class="rd-inline-field ${opts.isBigTitle ? "rd-inline-title" : ""}" data-fieldname="${this.esc(fieldname)}" data-type="${type}">
					<div class="rd-kv-display">
						<span class="rd-val-text editable ${opts.extraCls || ""}" title="${__("Click to edit")}">${displayHtml}</span>
						<button type="button" class="rd-inline-edit-btn" title="${__("Edit {0}", [label])}">${this.ic("edit")}</button>
					</div>
					<div class="rd-kv-editor" style="display:none;">
						${inputHtml}
						<button type="button" class="rd-btn-save" title="${__("Save")}">${this.ic("check")}</button>
						<button type="button" class="rd-btn-cancel" title="${__("Cancel")}">${this.ic("x")}</button>
					</div>
				</div>`;
		};

		this.$("#rd-hc-product").html(`
<div class="rd-hc-lbl">${this.ic("box")}${__("Product")}</div>
<div class="rd-hc-title"><h2>${renderInlineField("product_name", __("Product Name"), this.esc(v.product_name), v.product_name, { isBigTitle: true })}</h2>${this.badge(v.status)}</div>
<div class="rd-hc-tags">
<span class="rd-idchip">${this.esc(v.name)}</span>
<button class="rd-copy" title="${__("Copy ID")}" onclick="rlPage.copyId()">${this.ic("copy", "width:13px;height:13px;")}</button>
${it.item_code ? `<span class="rd-chip" style="margin:0;">${this.esc(it.item_code)}</span>` : ""}
${it.brand ? `<span class="rn-brand">${this.esc(it.brand)}</span>` : ""}
</div>
<div class="rd-meta-row">
<div><div class="rd-mi-l">${__("Start Date")}</div><div class="rd-mi-v">${renderInlineField("start_date", __("Start Date"), this.fmtDate(v.start_date), String(v.start_date || "").slice(0, 10), { type: "date" })}</div></div>
<div><div class="rd-mi-l">${__("End Date")}</div><div class="rd-mi-v" style="color:${endColor};">${renderInlineField("end_date", __("End Date"), this.fmtDate(v.end_date), String(v.end_date || "").slice(0, 10), { type: "date" })}</div></div>
<div><div class="rd-mi-l">${__("Qty")}</div><div class="rd-mi-v">${flt(v.total_quantity)}</div></div>
<div><div class="rd-mi-l">${__("Amount")}</div><div class="rd-mi-v" style="color:var(--rn-accent-dark);">${this.inr(v.total_amount)}</div></div>
</div>`);

		const ref = v.reference;
		const custLinkHtml = `<a class="rn-link rd-link-open" href="/app/customer/${encodeURIComponent(v.customer_name || "")}" title="${this.esc(v.customer_name)}">${this.esc(v.customer_name || "—")}</a>`;
		this.$("#rd-hc-customer").html(`
<div class="rd-hc-lbl">${this.ic("user")}${__("Customer")}</div>
<div class="rd-hc-title"><h3>${renderInlineField("customer_name", __("Customer"), custLinkHtml, v.customer_name || "", { type: "link", doctype: "Customer", isBigTitle: true })}</h3></div>
<div class="rd-cust-rows">
<div class="rd-cust-row">${this.ic("user")}<span class="l">${__("Owner")}</span><div class="rd-cust-val">${renderInlineField("renewal_owner", __("Owner"), this.esc(v.owner_name || v.renewal_owner || "—"), v.renewal_owner || "", { type: "link", doctype: this.meta.owner_doctype || "User", inputDisplay: v.owner_name || v.renewal_owner || "" })}</div></div>
<div class="rd-cust-row">${this.ic("users")}<span class="l">${__("POC")}</span><b>${poc ? this.esc(poc.full_name) + (poc.designation ? " · " + this.esc(poc.designation) : "") : "—"}</b></div>
<div class="rd-cust-row">${this.ic("phone")}<span class="l">${__("Mobile")}</span><b class="rn-mono">${poc ? this.esc(poc.mobile_no || "—") : "—"}</b></div>
<div class="rd-cust-row">${this.ic("link")}<span class="l">${__("Source")}</span><b>${this.esc(v.source)}${ref ? ` · <span class="rn-link rn-mono" onclick="rlPage.openRef()">${this.esc(ref.name)}</span>` : ""}${v.competitor ? ` · ${this.esc(v.competitor)}` : ""}</b></div>
</div>`);

		this.$("#rd-add-item-btn").toggle(canEdit);
		this.renderDetailItems();

		// time to renewal
		let ttr = "";
		if (v.start_date && v.end_date) {
			const d = this.daysLeft(v.end_date);
			const total = Math.max(1, frappe.datetime.get_day_diff(v.end_date, v.start_date));
			const elapsed = Math.min(total, Math.max(0, frappe.datetime.get_day_diff(this.today(), v.start_date)));
			const pct = Math.round((elapsed / total) * 100);
			const bar = u.cls === "red" ? "var(--rn-red)" : u.cls === "orange" ? "#f59e0b" : u.cls === "green" ? "var(--rn-green)" : "var(--rn-gray)";
			const big = v.status === "Active" ? (d < 0 ? __("{0}d overdue", [-d]) : d === 0 ? __("Today") : __("{0} days", [d])) : this.esc(v.status);
			ttr = `<div class="rd-lbl">${__("Time to renewal")}</div>
<div class="rd-ttr-big ${u.cls}">${big}</div>
<div class="rn-sub">${__("End date")} ${this.fmtDate(v.end_date)}</div>
<div class="rd-bar"><span style="width:${pct}%;background:${bar};"></span></div>
<div class="rd-bar-l"><span>${this.fmtDate(v.start_date)}</span><span>${pct}% ${__("of term")}</span></div>`;
		}
		this.$("#rd-ttr").html(ttr || `<div class="rd-lbl">${__("Time to renewal")}</div><div class="rd-empty">${__("No dates set")}</div>`);
		this.renderDetailContacts();
		this.renderTeamAccess(v);
		this.renderConnections();
		this.renderStatusMenu();
		this.renderActivity();
	}
	renderTeamAccess(doc) {
		const $box = this.$("#rd-team-access");
		if (!$box.length || !doc) return;

		const API_TA = `${RN_API}.`;
		const esc = this.esc.bind(this);
		const ownerUid = doc.owner_user || doc.renewal_owner || doc.owner || "";
		let ownerName = doc.owner_name || (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "";
		if (ownerName === "You" || ownerName === __("You")) {
			ownerName = (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "";
		}
		const ownerIni = ownerName.split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2) || "RN";

		const canWrite = !!(this.detail && this.detail.can_write && doc.docstatus === 0);
		const canShare = !!(this.detail && this.detail.can_share && doc.docstatus === 0);
		const canManageAccess = canWrite || canShare;

		const vis = doc.siq_visibility || "Private";
		const teams = (doc.siq_teams || []).map((t) => {
			if (typeof t === "string") return { team: t, read: 1, write: 0, share: 0 };
			return {
				team: t.team,
				read: t.read != null ? (parseInt(t.read, 10) || 0) : 1,
				write: parseInt(t.write, 10) || 0,
				share: parseInt(t.share, 10) || 0,
			};
		}).filter((x) => x.team);

		const VIS_ICON = {
			Private: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>',
			Team: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>',
			Global: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>',
		};
		const VIS_HINT = {
			Private: __("Only the owner and their managers"),
			Team: __("Owner, managers and everyone in these teams"),
			Global: __("Everyone whose role allows Renewal List"),
		};
		const segBtn = (v) => {
			const on = v === vis;
			return `<button type="button" class="rnv3-ta-seg-btn ${on ? "active" : ""}" data-vis="${esc(v)}" style="display:inline-flex;align-items:center;gap:4px;border-radius:6px;padding:3px 9px;font-size:11px;cursor:pointer;white-space:nowrap;${on
				? "background:#fff;color:#1e40af;border:1px solid #e2e8f0;box-shadow:0 1px 2px rgba(0,0,0,0.05);font-weight:600;"
				: "background:transparent;color:#64748b;border:1px solid transparent;font-weight:500;"}">${VIS_ICON[v]} ${esc(v)}</button>`;
		};
		const teamCanTxt = (t) => {
			const rights = ["View", "Read"];
			if (t.write) rights.push("Edit");
			if (t.share) rights.push("Share");
			return rights.join(", ");
		};
		const teamChip = (t) => {
			const tName = typeof t === "string" ? t : t.team;
			const tObj = typeof t === "object" ? t : (teams.find((x) => x.team === tName) || { team: tName, read: 1, write: 0, share: 0 });
			return `<span class="rnv3-ta-team-chip" data-team="${esc(tName)}" title="${esc(tName)} · ${canManageAccess ? __("click to change permissions") : __("view permissions")}" style="display:inline-flex;align-items:center;gap:5px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">
				<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
				${esc(tName)} · ${esc(teamCanTxt(tObj))}
				<button type="button" class="rnv3-ta-team-eye" data-team="${esc(tName)}" title="${__("View team members")}" style="width:16px;height:16px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;border:none;cursor:pointer;padding:0;margin-left:2px;">
					<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
				</button>
				${canManageAccess ? `<button type="button" class="rnv3-ta-team-x" title="${__("Remove team")}" style="width:14px;height:14px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}
			</span>`;
		};
		const opt = (key, title, text, on, locked) => `<label class="rnv3-sp-opt" style="display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid ${on ? "#c7d2fe" : "#e2e8f0"};background:${on ? "#eef2ff" : "#fff"};border-radius:9px;cursor:${locked ? "default" : "pointer"};margin:0;">
				<input type="checkbox" data-k="${esc(key)}" ${on ? "checked" : ""} ${locked ? "disabled" : ""} style="width:16px;height:16px;margin-top:2px;accent-color:#2f4de0;flex-shrink:0;">
				<span><b style="font-size:12.5px;color:#0f172a;">${esc(title)}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${esc(text)}</span></span></label>`;

		$box.html(`
			<div class="rnv3-team-access-head" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
				<b style="font-size:14px;font-weight:700;color:#0f172a;">${__("Team & Access")}</b>
				${canWrite ? `
					<button type="button" class="rnv3-btn-reassign" style="display:inline-flex;align-items:center;gap:5px;background:#eff6ff;color:#2563eb;border:1px solid #bfdbfe;border-radius:6px;padding:3px 10px;font-size:11.5px;font-weight:600;cursor:pointer;">
						<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
						${__("Reassign")}
					</button>
				` : ""}
			</div>
			<div class="rnv3-ta-body" style="display:flex;flex-direction:column;gap:11px;font-size:12.5px;">
				<div class="rnv3-ta-row" style="display:flex;align-items:center;">
					<span class="rnv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;">${__("Owner")}</span>
					<div class="rnv3-ta-val" style="display:inline-flex;align-items:center;gap:7px;min-width:0;">
						<span style="width:22px;height:22px;border-radius:50%;background:#fce7f3;color:#db2777;font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ownerIni)}</span>
						<b style="color:#0f172a;font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(ownerName || "—")}</b>
					</div>
				</div>

				<div class="rnv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="rnv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;">${__("Reports to")}</span>
					<div class="rnv3-ta-val rnv3-ta-reports" style="color:#334155;font-size:12.5px;font-weight:500;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<div class="rnv3-ta-row rnv3-ta-row-sales" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="rnv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">${__("Sales team")}</span>
					<div class="rnv3-ta-val rnv3-ta-sales" style="color:#334155;font-size:12.5px;font-weight:500;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="rnv3-ta-members-box rnv3-ta-sales-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<div class="rnv3-ta-row rnv3-ta-row-cust" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="rnv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">${__("Customer team")}</span>
					<div class="rnv3-ta-val rnv3-ta-cust" style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="rnv3-ta-members-box rnv3-ta-cust-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<div class="rnv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="rnv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">${__("Pre-sales")}</span>
					<div class="rnv3-ta-val rnv3-ta-presales" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<div class="rnv3-ta-row rnv3-ta-row-vis" style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:6px;">
					<span class="rnv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:5px;">${__("Visibility")}</span>
					<div class="rnv3-ta-val" style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1 1 160px;max-width:100%;">
						<div class="rnv3-ta-segmented" style="display:inline-flex;align-items:center;background:#f1f5f9;border-radius:8px;padding:3px;gap:2px;width:max-content;max-width:100%;flex-wrap:wrap;box-sizing:border-box;${canManageAccess ? "" : "pointer-events:none;opacity:0.8;"}">
							${segBtn("Private")}${segBtn("Team")}${segBtn("Global")}
						</div>
						<div class="rnv3-ta-teams-wrap" style="display:${vis === "Team" ? "flex" : "none"};align-items:center;gap:6px;flex-wrap:wrap;">
							<div class="rnv3-ta-teams" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
								${teams.map(teamChip).join("")}
							</div>
							${canManageAccess ? `<button type="button" class="rnv3-ta-add-team" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ ${__("Add team")}</button>` : ""}
						</div>
						<div class="rnv3-ta-members-box rnv3-ta-vis-members-box" style="display:none;width:100%;margin-top:6px;"></div>
						<div class="rnv3-ta-team-find" style="display:none;max-width:240px;"></div>
						<div class="rnv3-ta-team-panel"></div>
						<span class="rnv3-ta-vis-hint" style="font-size:11px;color:#64748b;line-height:1.35;">${esc(VIS_HINT[vis] || VIS_HINT.Private)}</span>
					</div>
				</div>

				<div class="rnv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="rnv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">${__("Shared with")}</span>
					<div class="rnv3-ta-val rnv3-ta-shared" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;flex:1;">
						<span style="font-size:11px;color:#94a3b8;">${__("Loading…")}</span>
					</div>
				</div>

				<div class="rnv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="rnv3-ta-label" style="width:96px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">${__("Brand")}</span>
					<div class="rnv3-ta-val rnv3-ta-brand" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
				</div>
			</div>

			<div class="rnv3-ta-foot" style="border-top:1px solid #f1f5f9;margin-top:14px;padding-top:12px;display:flex;align-items:center;justify-content:space-between;font-size:12px;">
				<span class="rnv3-ta-count" style="color:#94a3b8;">${__("Counting who can see this renewal…")}</span>
				<a href="javascript:void(0)" class="rnv3-ta-view-list" style="color:#2563eb;font-weight:600;text-decoration:none;cursor:pointer;">${__("View list →")}</a>
			</div>
			<div class="rnv3-ta-seelist" style="display:none;"></div>
		`);

		const saveVis = (newVis, newTeams) => {
			frappe.call({
				method: API_TA + "set_renewal_visibility",
				args: { name: doc.name, visibility: newVis, teams: JSON.stringify(newTeams) },
				freeze: true,
			}).then((r) => {
				const m = r.message || {};
				doc.siq_visibility = m.visibility;
				doc.siq_teams = (m.teams || []).map((t) => (typeof t === "string" ? { team: t, read: 1, write: 0, share: 0 } : t));
				if (this.detail && this.detail.view && this.detail.view.name === doc.name) {
					this.detail.view.siq_visibility = doc.siq_visibility;
					this.detail.view.siq_teams = doc.siq_teams;
				}
				this.renderTeamAccess(doc);
				this.toast(__("Visibility: {0}", [m.visibility]));
			});
		};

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
				if (kind === "team" && vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length) && !$box.find(".rnv3-ta-team-panel").children().length) {
					this.renderTeamAccess(doc);
				}
			};
			$(`<button type="button" title="${__("Close")}" style="width:20px;height:20px;border-radius:50%;border:none;background:#eff6ff;color:#2563eb;font-size:12px;line-height:1;cursor:pointer;padding:0;flex-shrink:0;">×</button>`)
				.appendTo($f).on("click", closePicker);
			const $list = $(`<div style="display:none;position:absolute;left:0;top:31px;z-index:30;width:${kind === "team" ? 240 : 280}px;max-width:calc(100vw - 32px);background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,0.12);padding:4px;max-height:260px;overflow-y:auto;box-sizing:border-box;"></div>`).appendTo($f);

			const teamRow = (t) => {
				const added = exclude.includes(t.name);
				return `<div class="rnv3-pick-it" data-v="${esc(t.name)}" data-label="${esc(t.label)}" data-off="${added ? 1 : 0}" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:${added ? "default" : "pointer"};${added ? "opacity:.55;" : ""}">
					<span style="width:22px;height:22px;border-radius:6px;background:#dbeafe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${TEAM_IC}</span>
					<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;">${esc(t.label)}</b><span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.lead ? __("Lead: {0}", [esc(t.lead)]) : __("No lead")}</span></span>
					${added ? `<span style="font-size:10.5px;color:#16a34a;font-weight:700;white-space:nowrap;">✓ ${__("added")}</span>`
						: `<span style="font-size:10.5px;color:#94a3b8;white-space:nowrap;">${t.members} ${t.members === 1 ? __("person") : __("people")}</span>`}
				</div>`;
			};
			const personRow = (p) => {
				const c = AVC[[...p.user].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVC.length];
				const ini = (p.full_name || p.user).split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
				return `<div class="rnv3-pick-it" data-v="${esc(p.user)}" data-label="${esc(p.full_name)}" data-off="0" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:pointer;">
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
			$list.on("mouseenter", '.rnv3-pick-it[data-off="0"]', (e) => $(e.currentTarget).css("background", "#eff6ff"))
				.on("mouseleave", ".rnv3-pick-it", (e) => $(e.currentTarget).css("background", ""))
				.on("mousedown", ".rnv3-pick-it", (e) => {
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
							<span class="rnv3-mb-count" style="font-size:10.5px;background:#e2e8f0;color:#475569;border-radius:999px;padding:1px 7px;font-weight:600;">${__("Loading…")}</span>
						</div>
						<button type="button" class="rnv3-mb-close" style="background:none;border:none;color:#94a3b8;font-size:16px;line-height:1;cursor:pointer;padding:0 4px;" title="${__("Close")}">×</button>
					</div>
					<div class="rnv3-mb-list" style="display:flex;flex-direction:column;gap:5px;max-height:180px;overflow-y:auto;">
						<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("Loading team members…")}</span>
					</div>
				</div>
			`).slideDown(150);

			$container.find(".rnv3-mb-close").on("click", (e) => {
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
				$container.find(".rnv3-mb-count").text(`${data.count || members.length} ${members.length === 1 ? __("member") : __("members")}`);
				if (!members.length) {
					$container.find(".rnv3-mb-list").html(`<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("No members found in this team.")}</span>`);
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
				$container.find(".rnv3-mb-list").html(html);
			});
		};

		const openTeamPanel = (teamName) => {
			const cur = teams.find((x) => x.team === teamName) || { team: teamName, read: 1, write: 0, share: 0 };
			$box.find(".rnv3-ta-team-panel").html(`<div style="margin-top:8px;border:1.5px solid #2f4de0;background:#f8fafc;border-radius:12px;padding:12px;box-sizing:border-box;">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
					<b style="font-size:13px;color:#0f172a;">${__("Set access for {0}", [esc(teamName)])}</b>
					<span style="font-size:11px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px;font-weight:600;">${__("Team")}</span>
				</div>
				<div style="font-size:11.5px;color:#64748b;margin-bottom:10px;">${__("Tick what members of {0} can do on this renewal. Their role can still limit it.", [esc(teamName)])}</div>
				<div class="rnv3-tp-members" style="margin-bottom:10px;background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;">
					<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
						<span style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.04em;">${__("Team Members")}</span>
						<span class="rnv3-tp-members-count" style="font-size:10.5px;color:#64748b;">${__("Loading…")}</span>
					</div>
					<div class="rnv3-tp-members-list" style="display:flex;flex-direction:column;gap:4px;max-height:120px;overflow-y:auto;font-size:11.5px;color:#64748b;">
						${__("Loading…")}
					</div>
				</div>
				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", __("View · always"), __("See it in lists and reports: name, customer, status, amount"), true, true)}
					${opt("read", __("Read · always"), __("Open full details: items, contacts, notes, files, history"), true, true)}
					${opt("write", __("Edit"), __("Change status, items, dates, contacts; add notes and files"), !!cur.write, false)}
					${opt("share", __("Share"), __("Share this renewal with other people or teams"), !!cur.share, false)}
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
					<button type="button" class="rnv3-tp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="rnv3-tp-save" data-team="${esc(teamName)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12px;font-weight:600;cursor:pointer;">${__("Save Permissions")}</button>
				</div>
			</div>`);

			frappe.call({
				method: API_TA + "get_team_members",
				args: { team: teamName },
			}).then((r) => {
				const data = r.message || { count: 0, members: [] };
				const members = data.members || [];
				const $p = $box.find(".rnv3-ta-team-panel");
				$p.find(".rnv3-tp-members-count").text(`${members.length} ${members.length === 1 ? __("person") : __("people")}`);
				if (!members.length) {
					$p.find(".rnv3-tp-members-list").html(`<span style="color:#94a3b8;">${__("No members assigned to this team")}</span>`);
					return;
				}
				$p.find(".rnv3-tp-members-list").html(members.map((m) => {
					const isLead = (m.role || "").toLowerCase().includes("lead");
					return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 0;">
						<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><b style="color:#0f172a;">${esc(m.name || m.user)}</b>${m.designation ? ` <span style="color:#64748b;">(${esc(m.designation)})</span>` : ""}</span>
						<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:${isLead ? "#dcfce7" : "#f1f5f9"};color:${isLead ? "#15803d" : "#64748b"};font-weight:600;flex-shrink:0;">${esc(m.role || "Member")}</span>
					</div>`;
				}).join(""));
			});
		};

		$box.off(".rnv3ta");
		$box.on("change.rnv3ta", ".rnv3-ta-team-panel .rnv3-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".rnv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});
		$box.on("click.rnv3ta", ".rnv3-tp-cancel", () => {
			$box.find(".rnv3-ta-team-panel").empty();
			$box.find(".rnv3-ta-team-find").hide().empty();
			if (vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length)) {
				this.renderTeamAccess(doc);
			}
		});
		$box.on("click.rnv3ta", ".rnv3-tp-save", (e) => {
			const tName = $(e.currentTarget).attr("data-team");
			const w = $box.find('.rnv3-ta-team-panel input[data-k="write"]').is(":checked") ? 1 : 0;
			const s = $box.find('.rnv3-ta-team-panel input[data-k="share"]').is(":checked") ? 1 : 0;
			const existing = teams.find((x) => x.team === tName);
			if (existing) {
				existing.read = 1;
				existing.write = w;
				existing.share = s;
			} else {
				teams.push({ team: tName, read: 1, write: w, share: s });
			}
			$box.find(".rnv3-ta-team-panel").empty();
			saveVis("Team", teams);
		});
		$box.on("click.rnv3ta", ".rnv3-ta-team-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".rnv3-ta-team-x, .rnv3-ta-team-eye").length) return;
			openTeamPanel($(e.currentTarget).attr("data-team"));
		});
		$box.on("click.rnv3ta", ".rnv3-ta-team-eye", (e) => {
			e.stopPropagation();
			const t = $(e.currentTarget).attr("data-team") || $(e.currentTarget).closest(".rnv3-ta-team-chip").attr("data-team");
			showTeamMembersBox($box.find(".rnv3-ta-vis-members-box"), t);
		});

		const pickTeam = (cb) => inlinePicker($box.find(".rnv3-ta-team-find"), { kind: "team", exclude: teams.map((x) => x.team), onPick: cb });

		$box.on("click.rnv3ta", ".rnv3-ta-seg-btn", (e) => {
			if (!canManageAccess) return;
			const v = $(e.currentTarget).attr("data-vis");
			if (v === vis) {
				if (v === "Team") {
					pickTeam((t) => {
						if (!teams.find((x) => x.team === t)) {
							teams.push({ team: t, read: 1, write: 0, share: 0 });
						}
						openTeamPanel(t);
					});
				}
				return;
			}
			if (v === "Team") {
				if (!teams.length) {
					$box.find(".rnv3-ta-teams-wrap").show();
					$box.find(".rnv3-ta-seg-btn").removeClass("active").css({ background: "transparent", color: "#64748b", border: "1px solid transparent", "font-weight": "500" });
					$(e.currentTarget).addClass("active").css({ background: "#fff", color: "#1e40af", border: "1px solid #e2e8f0", "box-shadow": "0 1px 2px rgba(0,0,0,0.05)", "font-weight": "600" });
					$box.find(".rnv3-ta-vis-hint").text(VIS_HINT["Team"]);
					pickTeam((t) => {
						if (!teams.find((x) => x.team === t)) {
							teams.push({ team: t, read: 1, write: 0, share: 0 });
						}
						openTeamPanel(t);
					});
					return;
				}
				saveVis("Team", teams);
				return;
			}
			if (v === "Global") {
				frappe.confirm(__("Make this renewal <b>Global</b>? Everyone whose role allows Renewal List will see it."), () => saveVis("Global", teams));
				return;
			}
			saveVis(v, teams);
		});
		$box.on("click.rnv3ta", ".rnv3-ta-add-team", () => {
			if (!canManageAccess) return;
			pickTeam((t) => {
				if (!teams.find((x) => x.team === t)) {
					teams.push({ team: t, read: 1, write: 0, share: 0 });
				}
				openTeamPanel(t);
			});
		});
		$box.on("click.rnv3ta", ".rnv3-ta-team-x", (e) => {
			if (!canManageAccess) return;
			e.stopPropagation();
			const tName = $(e.currentTarget).closest(".rnv3-ta-team-chip").attr("data-team");
			const left = teams.filter((x) => x.team !== tName);
			if (!left.length) {
				frappe.msgprint(__("Team needs at least one team. Choose Private or Global instead."));
				return;
			}
			$box.find(".rnv3-ta-team-panel").empty();
			saveVis("Team", left);
		});
		$box.on("click.rnv3ta", ".rnv3-btn-reassign", () => {
			this.openReassignModal(doc);
		});

		const $shared = $box.find(".rnv3-ta-shared");
		$box.find(".rnv3-ta-body").after('<div class="rnv3-ta-share-panel"></div>');
		const $panel = $box.find(".rnv3-ta-share-panel");
		let shares = [];
		const canTxt = (s) => ["View", "Read"].concat(s.write ? ["Edit"] : [], s.share ? ["Share"] : []).join(", ");
		const drawShares = (list) => {
			shares = list || [];
			$shared.html(`${shares.filter((s) => !s.presales).map((s) => `<span class="rnv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.user)} · ${canManageAccess ? __("click to change") : __("shared user")}" style="display:inline-flex;align-items:center;gap:5px;background:#fef3c7;color:#b45309;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">${esc(s.name)} · ${esc(canTxt(s))}${canManageAccess ? `<button type="button" class="rnv3-ta-share-x" title="${__("Stop sharing")}" style="width:14px;height:14px;border-radius:50%;background:#fde68a;color:#b45309;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("")}
				${canManageAccess ? `<button type="button" class="rnv3-ta-btn-add-person" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ ${__("Add person")}</button>
				<div class="rnv3-ta-share-find" style="display:none;width:100%;"></div>` : (shares.filter((s) => !s.presales).length ? "" : '<span style="color:#94a3b8;">—</span>')}`);
			const ps = shares.filter((s) => s.presales);
			$box.find(".rnv3-ta-presales").html(ps.length ? ps.map((s) => `<span class="rnv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.role || "")} · ${canManageAccess ? __("click to change") : __("pre-sales user")}" style="display:inline-flex;align-items:center;gap:6px;background:#f3e8ff;color:#7c3aed;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">${esc(s.name)} · ${esc(canTxt(s))}${canManageAccess ? `<button type="button" class="rnv3-ta-share-x" title="${__("Stop sharing")}" style="width:14px;height:14px;border-radius:50%;background:#e9d5ff;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("") : '<span style="color:#94a3b8;">—</span>');
		};
		const openPanel = (user, label) => {
			const cur = shares.find((s) => s.user === user);
			const nm = cur ? cur.name : (label || this.userFullName(user) || user);
			$panel.html(`<div style="margin-top:12px;border:1.5px solid #2f4de0;border-radius:12px;padding:12px;">
				<b style="font-size:13px;color:#0f172a;">${cur ? __("Change access for {0}", [esc(nm)]) : __("Share with {0}", [esc(nm)])}</b>
				<div style="font-size:11.5px;color:#64748b;margin:2px 0 10px;">${__("Tick what {0} can do on this renewal. Their role can still limit it.", [esc(nm)])}</div>
				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", __("View · always"), __("See it in lists and reports: name, customer, status, amount"), true, true)}
					${opt("read", __("Read · always"), __("Open full details: items, contacts, notes, files, history"), true, true)}
					${opt("write", __("Edit"), __("Change status, items, dates, contacts; add notes and files"), cur ? !!cur.write : false, false)}
					${opt("share", __("Share"), __("Share this renewal with other people or teams"), cur ? !!cur.share : false, false)}
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
					<button type="button" class="rnv3-sp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12.5px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="rnv3-sp-save" data-user="${esc(user)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12.5px;font-weight:600;cursor:pointer;">${cur ? __("Save") : __("Share")}</button>
				</div></div>`);
		};

		$box.on("click.rnv3ta", ".rnv3-ta-btn-add-person", () => {
			if (!canManageAccess) return;
			inlinePicker($shared.find(".rnv3-ta-share-find"), { kind: "person", onPick: (u, label) => openPanel(u, label) });
		});
		$box.on("click.rnv3ta", ".rnv3-ta-share-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".rnv3-ta-share-x").length) return;
			openPanel($(e.currentTarget).attr("data-user"));
		});
		$box.on("click.rnv3ta", ".rnv3-ta-share-x", (e) => {
			if (!canManageAccess) return;
			e.stopPropagation();
			const user = $(e.currentTarget).closest(".rnv3-ta-share-chip").attr("data-user");
			frappe.call({ method: API_TA + "unshare_renewal", args: { name: doc.name, user } }).then((r) => {
				$panel.empty();
				drawShares(r.message);
				this.toast(__("Removed"), "orange");
			});
		});
		$box.on("change.rnv3ta", ".rnv3-ta-share-panel .rnv3-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".rnv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});
		$box.on("click.rnv3ta", ".rnv3-sp-cancel", () => {
			$panel.empty();
			$shared.find(".rnv3-ta-share-find").hide().empty();
		});
		$box.on("click.rnv3ta", ".rnv3-sp-save", (e) => {
			const user = $(e.currentTarget).attr("data-user");
			const k = (key) => ($panel.find(`input[data-k="${key}"]`).is(":checked") ? 1 : 0);
			frappe.call({ method: API_TA + "share_renewal", args: { name: doc.name, user, write: k("write"), share: k("share"), credit: 0 } })
				.then((r) => {
					$panel.empty();
					drawShares(r.message);
					this.toast(__("Saved"));
				});
		});

		frappe.call({ method: API_TA + "get_renewal_shares", args: { name: doc.name } }).then((r) => drawShares(r.message));

		const dash = '<span style="color:#94a3b8;">—</span>';
		frappe.call({ method: API_TA + "get_team_access", args: { name: doc.name } }).then((r) => {
			const m = r.message || {};
			$box.find(".rnv3-ta-reports").html((m.reports_to || []).length ? m.reports_to.map((n) => esc(n)).join(" → ") : dash);

			const ownerTeams = m.owner_teams || [];
			if (ownerTeams.length) {
				const badges = ownerTeams.map((t) => `
					<span class="rnv3-ta-sales-team-btn" data-team="${esc(t.name)}" title="${__("Click to view members of {0}", [esc(t.label || t.name)])}" style="display:inline-flex;align-items:center;gap:5px;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t.label || t.name)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#bae6fd;color:#0284c7;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				const splitInfo = (m.sales_team || []).length ? `<span style="color:#64748b;font-size:11.5px;margin-left:4px;">(${m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(", ")})</span>` : "";
				$box.find(".rnv3-ta-sales").html(`<div style="display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px;">${badges}${splitInfo}</div>`);
			} else if ((m.sales_team || []).length) {
				$box.find(".rnv3-ta-sales").html(m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(" · "));
			} else {
				$box.find(".rnv3-ta-sales").html(dash);
			}

			const custTeams = m.customer_teams || [];
			if (custTeams.length) {
				const custBadges = custTeams.map((t) => `
					<span class="rnv3-ta-cust-team-btn" data-team="${esc(t)}" title="${__("Click to view members of {0}", [esc(t)])}" style="display:inline-flex;align-items:center;gap:5px;background:#d1fae5;color:#047857;border:1px solid #a7f3d0;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#a7f3d0;color:#047857;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				$box.find(".rnv3-ta-cust").html(`<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${custBadges}</div><span style="font-size:11px;color:#64748b;line-height:1.35;">${__("Teams set on this customer")}</span>`);
			} else {
				$box.find(".rnv3-ta-cust").html(dash);
			}

			$box.find(".rnv3-ta-brand").html((m.brands || []).length
				? m.brands.map((b) => `<span style="background:#ffedd5;color:#c2410c;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;">${esc(b.brand)}</span>${b.head ? `<span style="color:#64748b;font-size:12px;">${__("head")}: <b style="color:#0f172a;font-weight:700;">${esc(b.head)}</b></span>` : ""}`).join(" ")
				: dash);
		});

		$box.on("click.rnv3ta", ".rnv3-ta-sales-team-btn", (e) => {
			showTeamMembersBox($box.find(".rnv3-ta-sales-members-box"), $(e.currentTarget).attr("data-team"));
		});
		$box.on("click.rnv3ta", ".rnv3-ta-cust-team-btn", (e) => {
			showTeamMembersBox($box.find(".rnv3-ta-cust-members-box"), $(e.currentTarget).attr("data-team"));
		});

		let seeData = null;
		const WHY = { "Own record": __("Owner"), "Their people": __("Manager"), "Team": __("Team"), "Global or shared": __("Global / shared"), "System Manager": __("Admin"), "Access engine": __("Role") };
		const WHY_C = { "Own record": ["#fce7f3", "#db2777"], "Their people": ["#e0e7ff", "#3730a3"], "Team": ["#dbeafe", "#1d4ed8"], "Global or shared": ["#dcfce7", "#15803d"], "System Manager": ["#fee2e2", "#b91c1c"] };
		const drawSeeList = () => {
			const cols = "display:grid;grid-template-columns:minmax(0,1fr) 86px 64px;gap:6px;";
			$box.find(".rnv3-ta-seelist").html(`<div style="margin-top:10px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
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
			$box.find(".rnv3-ta-count").css("color", "#475569").html(`<b style="color:#0f172a;font-weight:700;">${seeData.count} ${seeData.count === 1 ? __("person") : __("people")}</b> ${__("can see this renewal")}`);
		});
		$box.on("click.rnv3ta", ".rnv3-ta-view-list", (e) => {
			e.preventDefault();
			if (!seeData) return;
			const $l = $box.find(".rnv3-ta-seelist"), $a = $(e.currentTarget);
			if ($l.is(":visible")) {
				$l.hide();
				$a.text(__("View list →"));
				return;
			}
			drawSeeList();
			$l.show();
			$a.text(__("Hide ↑"));
		});
	}
	openReassignModal(doc) {
		const esc = this.esc.bind(this);
		const docId = doc.name || "";
		const cust = doc.customer_name || "";
		const brand = (doc.item && doc.item.brand) || ((doc.items || []).find((x) => x.brand) || {}).brand || "";
		const product = doc.product_name || "";
		const ownerUid = doc.owner_user || doc.renewal_owner || doc.owner || "";
		let currentOwner = doc.owner_name || (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "";
		if (currentOwner === "You" || currentOwner === __("You")) {
			currentOwner = (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "";
		}

		$(".rnv3-reassign-ov").remove();

		const $ov = $(`
			<div class="olv3-ov rnv3-reassign-ov" style="position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,0.48);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;">
				<div class="rnv3-reassign-dialog" style="background:#fff;width:540px;max-width:100%;border-radius:14px;box-shadow:0 20px 40px rgba(15,23,42,0.2);padding:24px;position:relative;animation:rnv3FadeIn 0.2s ease-out;box-sizing:border-box;">
					<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;">
						<div>
							<h3 style="font-size:17.5px;font-weight:700;color:#0f172a;margin:0 0 4px;">${__("Reassign {0}", [esc(docId)])}</h3>
							<div style="font-size:12.5px;color:#64748b;font-weight:500;">
								${[esc(cust), esc(brand), esc(product)].filter(Boolean).join(" · ")}
							</div>
						</div>
						<button type="button" class="rnv3-reassign-close" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;display:flex;align-items:center;justify-content:center;font-size:16px;cursor:pointer;padding:0;transition:all 0.15s;" title="${__("Close")}">
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
						</button>
					</div>

					<div style="display:grid;grid-template-columns:1fr 24px 1.25fr;align-items:center;gap:8px;margin-bottom:12px;">
						<div>
							<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">${__("From")}</label>
							<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:9px 12px;display:flex;align-items:center;gap:6px;min-height:40px;box-sizing:border-box;min-width:0;overflow:hidden;">
								<b style="font-size:13px;color:#0f172a;white-space:nowrap;">${esc(currentOwner)}</b>
								<span style="font-size:11.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(ownerUid)}</span>
							</div>
						</div>
						<div style="text-align:center;padding-top:20px;color:#94a3b8;font-size:16px;font-weight:600;">→</div>
						<div>
							<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">${__("To")}</label>
							<div class="rnv3-reassign-to-wrap"></div>
						</div>
					</div>

					<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:16px;">
						<span style="color:#64748b;">${__("New team")}</span>
						<span id="rnv3-reassign-team-chip" style="background:#eff6ff;color:#2563eb;font-weight:700;font-size:12px;padding:2px 10px;border-radius:999px;">—</span>
						<span style="color:#64748b;">${__("from the new owner")}</span>
					</div>

					<div style="background:#fffdf0;border:1px solid #fef08a;border-radius:10px;padding:12px 14px;display:flex;align-items:flex-start;gap:10px;margin-bottom:16px;">
						<input type="checkbox" id="rnv3-reassign-keep-chk" checked style="width:16px;height:16px;accent-color:#2563eb;cursor:pointer;margin-top:2px;">
						<label for="rnv3-reassign-keep-chk" style="margin:0;cursor:pointer;">
							<b style="display:block;font-size:13px;color:#78350f;font-weight:700;">${__("Keep {0}'s access", [esc(currentOwner)])}</b>
							<span style="display:block;font-size:11.5px;color:#92400e;margin-top:2px;line-height:1.35;">${__('Only for this renewal. They\'ll be added under "Shared with".')}</span>
						</label>
					</div>

					<div style="margin-bottom:16px;">
						<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">${__("Reason")}</label>
						<div style="position:relative;">
							<select id="rnv3-reassign-reason-select" style="width:100%;height:38px;border:1px solid #cbd5e1;border-radius:8px;padding:0 30px 0 12px;font-size:13px;color:#0f172a;background:#fff;appearance:none;cursor:pointer;outline:none;">
								<option value="Territory change" selected>${__("Territory change")}</option>
								<option value="Workload rebalancing">${__("Workload rebalancing")}</option>
								<option value="Leave of absence">${__("Leave of absence")}</option>
								<option value="Account reassignment">${__("Account reassignment")}</option>
								<option value="Escalation">${__("Escalation")}</option>
								<option value="Other">${__("Other")}</option>
							</select>
							<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="position:absolute;right:12px;top:13px;pointer-events:none;"><polyline points="6 9 12 15 18 9"></polyline></svg>
						</div>
					</div>

					<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:20px;">
						<div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:12px 14px;">
							<div style="font-size:11px;font-weight:700;color:#15803d;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">${__("GETS ACCESS")}</div>
							<div id="rnv3-gets-access-list" style="display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#166534;font-weight:500;">
								<span style="color:#64748b">${__("Pick a person")}</span>
							</div>
						</div>
						<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:12px 14px;">
							<div style="font-size:11px;font-weight:700;color:#b91c1c;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">${__("LOSES ACCESS")}</div>
							<div id="rnv3-loses-access-val" style="font-size:12.5px;color:#64748b;">
								${__("Nobody")}
							</div>
						</div>
					</div>

					<div style="border-top:1px solid #f1f5f9;padding-top:16px;display:flex;align-items:center;justify-content:flex-end;gap:10px;">
						<button type="button" class="rnv3-reassign-cancel-btn" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:8px 18px;font-size:13px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
						<button type="button" class="rnv3-reassign-submit-btn" style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:8px 22px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 1px 2px rgba(37,99,235,0.2);">${__("Reassign")}</button>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => {
			$ov.remove();
			$(document).off("keydown.rnv3reassign");
		};

		$ov.find(".rnv3-reassign-close, .rnv3-reassign-cancel-btn").on("click", close);
		$ov.on("click", (e) => {
			if ($(e.target).hasClass("rnv3-reassign-ov")) close();
		});
		$(document).off("keydown.rnv3reassign").on("keydown.rnv3reassign", (e) => {
			if (e.key === "Escape") close();
		});

		const API = `${RN_API}.`;
		const keep = () => $ov.find("#rnv3-reassign-keep-chk").is(":checked");
		const loadPreview = () => {
			const to = toCtl.get_value();
			if (!to) {
				$ov.find("#rnv3-reassign-team-chip").text("—");
				$ov.find("#rnv3-gets-access-list").html(`<span style="color:#64748b">${__("Pick a person")}</span>`);
				$ov.find("#rnv3-loses-access-val").text(__("Nobody"));
				return;
			}
			frappe.call({ method: API + "preview_reassign", args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0 } }).then((r) => {
				if (toCtl.get_value() !== to) return;
				const p = r.message || {};
				$ov.find("#rnv3-reassign-team-chip").text((p.teams || []).join(", ") || __("No team"));
				$ov.find("#rnv3-gets-access-list").html((p.gets || []).length
					? p.gets.map((n) => `<div class="rnv3-ga-item">✓ ${esc(n)}</div>`).join("")
					: `<span style="color:#64748b">${__("Nobody new")}</span>`);
				$ov.find("#rnv3-loses-access-val").html((p.loses || []).length
					? p.loses.map((n) => `<div style="color:#b91c1c;font-weight:600">✕ ${esc(n)}</div>`).join("")
					: __("Nobody"));
			});
		};

		const toCtl = frappe.ui.form.make_control({
			parent: $ov.find(".rnv3-reassign-to-wrap"),
			df: {
				fieldtype: "Link",
				fieldname: "to_user",
				options: "User",
				placeholder: __("Search a person…"),
				get_query: () => ({ filters: { enabled: 1, user_type: "System User" } }),
				change: () => loadPreview(),
			},
			render_input: true,
		});
		if (toCtl && toCtl.refresh) toCtl.refresh();
		$ov.find("#rnv3-reassign-keep-chk").on("change", loadPreview);

		$ov.find(".rnv3-reassign-submit-btn").on("click", () => {
			const to = toCtl.get_value();
			if (!to) {
				this.toast(__("Pick a person"), "orange");
				return;
			}
			const $btn = $ov.find(".rnv3-reassign-submit-btn").prop("disabled", true).text(__("Reassigning…"));
			frappe.call({
				method: API + "reassign_renewal",
				args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0, reason: $ov.find("#rnv3-reassign-reason-select").val() },
			}).then((r) => {
				const m = r.message || {};
				doc.owner = m.owner;
				doc.owner_user = m.owner;
				doc.renewal_owner = m.renewal_owner || m.owner;
				doc.owner_name = m.owner_name;
				close();
				this.reloadDetail();
				this.toast(__("Reassigned to {0}", [m.owner_name]));
			}).catch(() => {}).then(() => $btn.prop("disabled", false).text(__("Reassign")));
		});
	}
	renderContactRowsHtml(contacts, canEdit) {
		return contacts.map((c, idx) => {
			const cname = c.full_name || c.contact || "Contact";
			const ini = cname.replace(/[^a-zA-Z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((x) => x[0]).join("").toUpperCase() || "?";
			const contactUrl = c.contact ? `/app/contact/${encodeURIComponent(c.contact)}` : "";
			return `
			<div class="rd-crow ${c.poc ? "rd-poc" : ""}" data-ci="${idx}">
				<div class="rd-av">${this.esc(ini)}</div>
				<div style="min-width:0;flex:1;">
					<div class="rd-ct-top">
						<div style="min-width:0;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
							${contactUrl ? `<a class="rn-link" href="${contactUrl}" style="font-weight:700;font-size:13px;" title="${this.esc(cname)}">${this.esc(cname)}</a>` : `<b>${this.esc(cname)}</b>`}
							${c.poc ? `<span class="rd-poc-tag">POC</span>` : ""}
						</div>
						${canEdit ? `<div class="rd-ct-acts">
							${!c.poc ? `<button type="button" class="rd-ct-btn rd-ct-poc-btn" data-ci="${idx}" title="${__("Set as POC")}">${__("Set POC")}</button>` : ""}
							<button type="button" class="rd-ct-btn rd-ct-del-btn" data-ci="${idx}" title="${__("Remove contact")}">${this.ic("x")}</button>
						</div>` : ""}
					</div>
					${c.designation ? `<div class="rn-sub">${this.esc(c.designation)}</div>` : ""}
					<div class="rd-cline">
						${this.ic("phone")}
						<span>${this.esc(c.mobile_no || "—")}</span>
						${c.mobile_no ? `<button type="button" class="rd-ct-copy" data-copy="${this.esc(c.mobile_no)}" title="${__("Copy mobile")}">${this.ic("copy")}</button>` : ""}
					</div>
					<div class="rd-cline">
						${this.ic("mail")}
						<span style="overflow:hidden;text-overflow:ellipsis;">${this.esc(c.email_id || "—")}</span>
						${c.email_id ? `<button type="button" class="rd-ct-copy" data-copy="${this.esc(c.email_id)}" title="${__("Copy email")}">${this.ic("copy")}</button>` : ""}
					</div>
				</div>
			</div>`;
		}).join("");
	}
	renderDetailContacts() {
		const v = this.detail && this.detail.view;
		if (!v) return;
		const contacts = v.contacts || [];
		const canEdit = !!(this.detail.can_write && v.docstatus === 0);
		this.$("#rd-ctmeta").text(contacts.length);
		this.$("#rd-add-contact-btn").toggle(canEdit && this.meta.has_contacts !== false)
			.off("click.rdct").on("click.rdct", (e) => {
				e.preventDefault();
				this.openDetailContactPicker();
			});

		const $list = this.$("#rd-contacts");
		if (!contacts.length) {
			$list.html(`
				<div class="rd-empty">
					<div>${__("No contacts linked")}</div>
					${canEdit && this.meta.has_contacts !== false ? `<button type="button" class="rn-btn rn-btn-ghost" id="rd-add-contact-empty-btn" style="margin-top:8px;height:28px;font-size:12px;padding:0 10px;">+ ${__("Add Contact")}</button>` : ""}
				</div>`);
			$list.find("#rd-add-contact-empty-btn").on("click", (e) => {
				e.preventDefault();
				this.openDetailContactPicker();
			});
			return;
		}

		$list.html(this.renderContactRowsHtml(contacts, canEdit));

		$list.find(".rd-ct-poc-btn").on("click", (e) => {
			e.preventDefault();
			const ci = Number($(e.currentTarget).data("ci"));
			const next = contacts.map((row, i) => Object.assign({}, row, { poc: i === ci ? 1 : 0 }));
			this.saveDetailContacts(next);
		});

		$list.find(".rd-ct-del-btn").on("click", (e) => {
			e.preventDefault();
			const ci = Number($(e.currentTarget).data("ci"));
			const target = contacts[ci];
			if (!target) return;
			const label = target.full_name || target.contact || __("this contact");
			frappe.confirm(__("Remove contact <b>{0}</b> from this renewal?", [this.esc(label)]), () => {
				const next = contacts.map((row) => Object.assign({}, row));
				next.splice(ci, 1);
				if (next.length && !next.some((r) => r.poc)) next[0].poc = 1;
				this.saveDetailContacts(next);
			});
		});

		$list.find(".rd-ct-copy").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const txt = String($(e.currentTarget).data("copy") || "").trim();
			if (txt) frappe.utils.copy_to_clipboard(txt);
		});
	}
	saveDetailContacts(nextContacts) {
		const v = this.detail && this.detail.view;
		if (!v) return Promise.resolve();
		return this.call("save_renewal_contacts", {
			name: v.name,
			contacts: JSON.stringify(nextContacts || []),
		}).then((res) => {
			if (res) {
				this.detail = res;
				this.listDirty = true;
				this.renderDetail();
				this.toast(__("Contacts updated"));
			}
		});
	}
	openDetailContactPicker() {
		const v = this.detail && this.detail.view;
		if (!v) return;
		const cust = v.customer_name || "";
		const currentContacts = v.contacts || [];
		this.openContactPicker({
			customer: cust,
			currentContacts,
			onAdd: (contactRow) => {
				const next = currentContacts.map((row) => Object.assign({}, row));
				next.push(Object.assign({}, contactRow, { poc: next.length === 0 ? 1 : 0 }));
				this.saveDetailContacts(next);
			},
		});
	}
	openContactPicker({ customer, currentContacts, onAdd }) {
		const esc = this.esc.bind(this);
		const cust = (customer || "").trim();
		if (!cust) {
			return this.toast(__("Select a Customer first before adding contacts"), "orange");
		}
		$(".olv3-ov").remove();

		this.call("get_customer_available_contacts", { customer_name: cust }).then((all) => {
			all = all || [];
			const addedIds = new Set((currentContacts || []).map((c) => c.contact).filter(Boolean));
			const available = all.filter((c) => !addedIds.has(c.docname || c.name));

			const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-con-dlg" role="dialog" aria-label="${__("Add Contact")}">
					<div class="hd" style="background:#f8fafc;border-bottom:1px solid #e2e8f0;align-items:center;">
						<span class="ico" style="background:#eff6ff;color:#2563eb;">${this.ic("users")}</span>
						<div style="flex-grow:1;min-width:0;">
							<div class="ttl" style="color:#0f172a;">${__("Add Contact")}</div>
							<div style="font-size:12px;color:#64748b;margin-top:2px;">${esc(cust)}</div>
						</div>
						<button type="button" class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="rd-con-tabs">
						<button type="button" class="rd-con-tab active" data-tab="existing">${__("Existing Contacts")}</button>
						<button type="button" class="rd-con-tab" data-tab="new">+ ${__("Create New")}</button>
					</div>
					<div class="bd" style="padding:14px 20px;max-height:380px;">
						<div id="rdConExisting" style="display:flex;flex-direction:column;gap:8px;">
							${available.length ? available.map((c, i) => {
								const cname = c.full_name || c.name || "—";
								const ini = cname.replace(/[^a-zA-Z0-9 ]/g, "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "C";
								return `
								<div class="rd-con-pick" data-ci="${i}">
									<div class="rd-con-av">${esc(ini)}</div>
									<div style="flex:1;min-width:0;">
										<div style="font-size:13px;font-weight:700;color:#0f172a;">${esc(cname)}</div>
										${c.designation ? `<div style="font-size:11px;color:#64748b;">${esc(c.designation)}</div>` : ""}
										${c.email ? `<div style="font-size:11.5px;color:#2563eb;">${esc(c.email)}</div>` : ""}
										${c.phone ? `<div style="font-size:11px;color:#475569;">${esc(c.phone)}</div>` : ""}
									</div>
									<span class="rd-con-plus">${this.ic("plus")}</span>
								</div>`;
							}).join("") : `
								<div class="olv3-empty" style="padding:24px 12px;">
									<div>${all.length ? __("All customer contacts are already linked to this renewal.") : __("No contacts found for this customer.")}</div>
									<div style="font-size:11.5px;color:#94a3b8;margin-top:4px;">${__("Use + Create New to add a new contact.")}</div>
								</div>`}
						</div>
						<div id="rdConNew" style="display:none;">
							<div class="olv3-af">
								<div class="g2">
									<div><div class="sec">${__("FIRST NAME")} <span style="color:#be123c">*</span></div><input id="rdConFirstName" type="text" placeholder="${__("First name")}" /></div>
									<div><div class="sec">${__("LAST NAME")}</div><input id="rdConLastName" type="text" placeholder="${__("Last name")}" /></div>
								</div>
								<div style="margin-top:10px;"><div class="sec">${__("DESIGNATION / ROLE")}</div><input id="rdConRole" type="text" placeholder="${__("e.g. IT Manager, Procurement Lead")}" /></div>
								<div style="margin-top:10px;"><div class="sec">${__("EMAIL")}</div><input id="rdConEmail" type="email" placeholder="name@company.com" /></div>
								<div style="margin-top:10px;"><div class="sec">${__("MOBILE")}</div><input id="rdConPhone" type="tel" placeholder="+91 98765 43210" /></div>
							</div>
						</div>
					</div>
					<div class="ft">
						<button type="button" class="c" data-act="close">${__("Cancel")}</button>
						<button type="button" class="s" id="rdConSaveNew" style="display:none;background:#2563eb;">${__("Save & Add")}</button>
					</div>
				</div>
			</div>`).appendTo("body");

			const close = () => { $ov.remove(); $(document).off("keydown.rnv3con"); };
			$(document).on("keydown.rnv3con", (e) => { if (e.key === "Escape") close(); });
			$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
			$ov.on("click", '[data-act="close"]', close);

			$ov.on("click", ".rd-con-tab", function () {
				const tab = $(this).data("tab");
				$ov.find(".rd-con-tab").removeClass("active");
				$(this).addClass("active");
				if (tab === "existing") {
					$ov.find("#rdConExisting").show();
					$ov.find("#rdConNew, #rdConSaveNew").hide();
				} else {
					$ov.find("#rdConExisting").hide();
					$ov.find("#rdConNew, #rdConSaveNew").show();
					$ov.find("#rdConFirstName").trigger("focus");
				}
			});

			$ov.on("click", ".rd-con-pick", (e) => {
				const ci = Number($(e.currentTarget).data("ci"));
				const picked = available[ci];
				if (!picked) return;
				close();
				onAdd({
					contact: picked.docname || picked.name,
					full_name: picked.full_name || picked.name,
					designation: picked.designation || "",
					mobile_no: picked.phone || "",
					email_id: picked.email || "",
				});
			});

			$ov.on("click", "#rdConSaveNew", () => {
				const first_name = ($ov.find("#rdConFirstName").val() || "").trim();
				if (!first_name) {
					this.toast(__("First name is required"), "orange");
					$ov.find("#rdConFirstName").focus();
					return;
				}
				const last_name = ($ov.find("#rdConLastName").val() || "").trim();
				const designation = ($ov.find("#rdConRole").val() || "").trim();
				const email = ($ov.find("#rdConEmail").val() || "").trim();
				const phone = ($ov.find("#rdConPhone").val() || "").trim();

				const $btn = $ov.find("#rdConSaveNew").prop("disabled", true).text(__("Saving…"));
				this.call("create_customer_contact", {
					customer_name: cust,
					first_name,
					last_name,
					designation,
					email,
					phone,
				}).then((newC) => {
					if (!newC) return;
					close();
					onAdd({
						contact: newC.docname || newC.name,
						full_name: newC.full_name || `${first_name} ${last_name}`.trim(),
						designation: newC.designation || designation,
						mobile_no: newC.phone || phone,
						email_id: newC.email || email,
					});
				}).catch(() => {
					$btn.prop("disabled", false).text(__("Save & Add"));
				});
			});
		});
	}
	renderDetailItems() {
		const v = this.detail.view;
		const items = v.items || [];
		const canEdit = !!(this.detail.can_write && v.docstatus === 0);
		const $tbody = this.$("#rd-items");
		this.$("#rd-itemmeta").text(`${items.length} ${items.length === 1 ? __("item") : __("items")} · ${__("Qty")} ${flt(v.total_quantity)}`);

		if (!items.length) {
			$tbody.html(`<tr><td colspan="8" class="rd-empty">${__("No items")}</td></tr>`);
			return;
		}

		const plain = (h) => $("<div>").html(h || "").text().trim();
		const PEN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path><path d="M13.5 6.5l4 4"></path></svg>`;
		const DOC = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path><path d="M9 13h6M9 17h4"></path></svg>`;
		const BIN = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3"></path></svg>`;

		const brands = (this.meta.brands || []).slice();
		$tbody.html(items.map((it, idx) => {
			const isEditing = this.editingItemIdx === idx;
			const amt = flt(it.amount) || (flt(it.qty) * flt(it.rate));
			const itemCode = (it.item_code || "").trim();
			const itemName = (it.item_name || "").trim();
			const nm = itemName || itemCode || "Item";
			const bc = this.brandColor(it.brand || nm);
			const hasDesc = Boolean(plain(it.description));

			if (isEditing) {
				const brandOpts = brands.slice();
				if (it.brand && !brandOpts.includes(it.brand)) brandOpts.unshift(it.brand);
				return `
				<tr class="rd-item-editing" data-idx="${idx}">
					<td style="min-width:200px;">
						<div class="rd-ie-field-lbl">${__("Item Code")}</div>
						<div class="rd-ie-link-wrap" style="position:relative;width:100%;">
							<input type="text" class="rd-inline-input rd-item-code-input" data-doctype="Item" data-val="${this.esc(itemCode)}" value="${this.esc(itemCode)}" placeholder="${__("Item Code")}" style="width:100%;font-weight:600;" autocomplete="off" />
							<div class="rd-ie-ac"></div>
						</div>
						<div class="rd-ie-field-lbl" style="margin-top:6px;">${__("Item Name")}</div>
						<input type="text" class="rd-inline-input rd-item-name-input" value="${this.esc(itemName)}" placeholder="${__("Item Name")}" style="width:100%;font-size:12px;" />
					</td>
					<td style="min-width:100px;">
						<select class="rd-inline-input rd-item-brand-input" style="width:100%;">
							<option value="">—</option>
							${brandOpts.map((b) => `<option value="${this.esc(b)}" ${it.brand === b ? "selected" : ""}>${this.esc(b)}</option>`).join("")}
						</select>
					</td>
					<td style="min-width:135px;">
						<input type="date" class="rd-inline-input rd-item-start-input" value="${this.esc(String(it.start_date || v.start_date || "").slice(0, 10))}" style="width:100%;font-size:11.5px;" />
						<input type="date" class="rd-inline-input rd-item-end-input" value="${this.esc(String(it.end_date || v.end_date || "").slice(0, 10))}" style="width:100%;margin-top:4px;font-size:11.5px;" />
					</td>
					<td style="min-width:100px;">
						<input type="text" class="rd-inline-input rd-item-inv-input rn-mono" value="${this.esc(it.invoice_no || "")}" placeholder="${__("Invoice No")}" style="width:100%;" />
					</td>
					<td class="rn-num">
						<input type="number" step="any" min="0" class="rd-inline-input rd-item-qty-input" value="${flt(it.qty) || 1}" style="width:70px;text-align:right;" />
					</td>
					<td class="rn-num">
						<input type="number" step="any" min="0" class="rd-inline-input rd-item-rate-input" value="${it.rate !== undefined ? flt(it.rate) : 0}" style="width:90px;text-align:right;" />
					</td>
					<td class="rn-num">
						<b class="rd-item-live-amt" style="color:var(--rn-accent-dark);">${this.inr(amt)}</b>
					</td>
					<td style="white-space:nowrap;text-align:right;">
						<button type="button" class="rd-item-act-btn save" data-act="save-item" data-idx="${idx}" title="${__("Save Row")}">${this.ic("check")}</button>
						<button type="button" class="rd-item-act-btn cancel" data-act="cancel-item" data-idx="${idx}" title="${__("Cancel")}">${this.ic("x")}</button>
					</td>
				</tr>`;
			}
			return `
			<tr data-idx="${idx}">
				<td>
					<div class="rd-prod-cell">
						<span class="rd-prod-ic" style="background:${bc[0]};color:${bc[1]}">${this.esc((it.brand || nm || "?")[0].toUpperCase())}</span>
						<div class="rd-prod-meta">
							<div class="rd-item-name" title="${this.esc(nm)}">${this.esc(nm)}</div>
							${itemCode ? `<div class="rd-item-code-row"><span class="rd-chip">${this.esc(itemCode)}</span></div>` : ""}
						</div>
					</div>
				</td>
				<td>${it.brand ? `<span class="rn-brand">${this.esc(it.brand)}</span>` : "—"}</td>
				<td style="white-space:nowrap;">${this.fmtDate(it.start_date)}<div class="rn-sub">${__("to")} ${this.fmtDate(it.end_date)}</div></td>
				<td class="rn-mono">${this.esc(it.invoice_no || "—")}</td>
				<td class="rn-num">${flt(it.qty)}</td>
				<td class="rn-num">${this.inr(it.rate)}</td>
				<td class="rn-num"><b>${this.inr(amt)}</b></td>
				<td style="white-space:nowrap;text-align:right;">
					<div class="rd-item-acts">
						${canEdit ? `<button type="button" class="olv3-ib edit" data-act="edit-item" data-idx="${idx}" title="${__("Edit")}" aria-label="${__("Edit")}">${PEN}</button>` : ""}
						<button type="button" class="olv3-ib desc ${hasDesc ? "has" : ""}" data-act="desc-item" data-idx="${idx}" title="${__("Description")}" aria-label="${__("Description")}">${DOC}</button>
						${canEdit ? `<button type="button" class="olv3-ib del" data-act="del-item" data-idx="${idx}" title="${__("Remove")}" aria-label="${__("Remove")}">${BIN}</button>` : ""}
					</div>
				</td>
			</tr>`;
		}).join(""));
	}
	openDesc(idx) {
		const v = this.detail && this.detail.view;
		if (!v) return;
		const items = v.items || [];
		const r = items[idx];
		if (!r) return;
		const esc = frappe.utils.escape_html;
		const canEdit = !!(this.detail.can_write && v.docstatus === 0);
		const nm = r.item_name || r.item_code || __("Item");
		const bc = this.brandColor(r.brand || nm);

		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-desc-dlg" role="dialog" aria-label="${__("Item description")}">
					<div class="hd">
						<span class="ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path><path d="M9 13h6M9 17h4"></path></svg></span>
						<div style="flex-grow:1;min-width:0">
							<div class="ttl">${__("Item description")}</div>
							<div class="nm"><b>${esc(nm)}</b></div>
							<div class="olv3-chips" style="margin-top:6px">
								${r.item_code ? `<span class="olv3-chip" style="background:#eef2ff;color:#2f4de0">${esc(r.item_code)}</span>` : ""}
								${r.brand ? `<span class="olv3-chip" style="background:${bc[0]};color:${bc[1]}">${esc(r.brand)}</span>` : ""}
								<span class="olv3-chip" style="background:#fff;color:#4b5270">Qty ${flt(r.qty)} · ${esc(this.inr(r.rate || 0))}</span>
							</div>
						</div>
						<button type="button" class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd">
						<div class="lbl">${__("DESCRIPTION")} <span>· ${__("shown separately from item name and code")}</span></div>
						<div class="ed rm-rte">
							<div class="rnv3-desc-editor"></div>
						</div>
						<div style="text-align:right;font-size:11px;color:#94a3b8;margin-top:6px;" class="cnt"></div>
						${canEdit && r.item_code ? `<button type="button" class="reset" data-act="reset">${__("Reset to item master description")}</button>` : ""}
					</div>
					<div class="ft">
						<button type="button" class="c" data-act="close">${canEdit ? __("Cancel") : __("Close")}</button>
						${canEdit ? `<button type="button" class="s" data-act="save">${__("Save description")}</button>` : ""}
					</div>
				</div>
			</div>`).appendTo("body");

		const editor = rmMountDescEditor($ov.find(".rnv3-desc-editor"), frappe.dom.remove_script_and_style(r.description || ""), {
			readOnly: !canEdit,
			placeholder: canEdit ? __("Item description…") : __("No description set"),
			onChange: (html, txt) => $ov.find(".cnt").text(`${txt.length} ${__("characters")}`),
		});
		const count = () => $ov.find(".cnt").text(`${editor.text().length} ${__("characters")}`);
		count();
		editor.focus();

		const close = () => { $ov.remove(); $(document).off("keydown.rnv3desc"); };
		$(document).on("keydown.rnv3desc", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", "[data-act]", async (e) => {
			const act = $(e.currentTarget).data("act");
			if (act === "close") return close();
			if (act === "reset" && r.item_code) {
				const res = await frappe.db.get_value("Item", r.item_code, "description");
				editor.set((res.message && res.message.description) || r.item_name || "");
				count();
			}
			if (act === "save") {
				const $btn = $ov.find('[data-act="save"]').prop("disabled", true);
				const updatedItems = items.map((row, i) => (i === idx ? Object.assign({}, row, { description: editor.get() }) : row));
				this.call("save_renewal_items", {
					name: v.name,
					items: JSON.stringify(updatedItems),
				}).then((res) => {
					close();
					if (res) {
						this.detail = res;
						this.listDirty = true;
						this.renderDetail();
						this.toast(__("Description saved"));
					}
				}).catch(() => $btn.prop("disabled", false));
			}
		});
	}
	startInlineEditField($field) {
		if (!this.detail || !this.detail.can_write || this.detail.view.docstatus !== 0) return;
		this.$content.find(".rd-inline-field.is-editing").each((_, el) => {
			const $f = $(el);
			$f.removeClass("is-editing");
			$f.find(".rd-kv-editor").hide();
			$f.find(".rd-kv-display").show();
		});
		$field.addClass("is-editing");
		$field.find(".rd-kv-display").hide();
		const $editor = $field.find(".rd-kv-editor");
		$editor.css("display", "inline-flex").show();
		const $input = $editor.find(".rd-inline-input").first();
		$input.focus();
		if ($input.attr("type") !== "date" && typeof $input[0]?.select === "function") {
			$input.select();
		}
	}
	cancelInlineEditField($field) {
		$field.removeClass("is-editing");
		$field.find(".rd-ie-ac").removeClass("open");
		$field.find(".rd-kv-editor").hide();
		$field.find(".rd-kv-display").show();
	}
	saveInlineEditField($field) {
		const fieldname = $field.data("fieldname");
		const $input = $field.find(".rd-inline-input").first();
		let val = $input.data("val");
		if (val === undefined || val === null || val === "") {
			val = $input.val();
		}
		$field.removeClass("is-editing");
		$field.find(".rd-ie-ac").removeClass("open");
		this.saveFieldInline(fieldname, val);
	}
	saveFieldInline(fieldname, value) {
		if (!this.detail || !this.detail.view || !fieldname) return;
		const trimmed = typeof value === "string" ? value.trim() : value;
		this.call("update_renewal_field", {
			name: this.detail.view.name,
			fieldname,
			value: trimmed,
		}).then((res) => {
			if (res) {
				this.detail = res;
				this.listDirty = true;
				this.renderDetail();
				this.toast(__("Field updated successfully"));
			}
		}).catch(() => {
			this.renderDetail();
		});
	}
	copyId() {
		frappe.utils.copy_to_clipboard(this.detail.view.name);
	}
	routeTo(doctype, name) {
		const page = RN_ROUTES[doctype];
		if (page) {
			frappe.route_options = { name };
			frappe.set_route(page, name);
		} else {
			frappe.set_route("Form", doctype, name);
		}
	}
	openRef() {
		const ref = this.detail.view.reference;
		if (ref) this.routeTo(ref.doctype, ref.name);
	}
	// ---- connections
	renderConnections() {
		const conns = this.detail.connections || [];
		this.$("#rn-pop-conn").html(`<div class="rd-menu-h">${__("Linked documents")}</div>` + (conns.length
			? conns.map((c, i) => `<div class="rd-menu-i ${c.count ? "" : "rd-off"}" onclick="rlPage.openConnection(${i})"><span>${this.esc(c.label)}</span><small>${c.count}</small></div>`).join("")
			: `<div class="rd-empty">${__("Nothing linked")}</div>`));
	}
	openConnection(i) {
		const c = (this.detail.connections || [])[i];
		if (!c || !c.count) return;
		this.closePops();
		if (c.names.length === 1) return this.routeTo(c.doctype, c.names[0]);
		const page = RN_ROUTES[c.doctype];
		if (page) {
			frappe.route_options = { name: ["in", c.names] };
			frappe.set_route(page);
		} else {
			frappe.route_options = { name: ["in", c.names] };
			frappe.set_route("List", c.doctype);
		}
	}
	// ---- status
	renderStatusMenu() {
		const v = this.detail.view;
		this.stList = this.meta.statuses.filter((s) => s !== v.status && s !== "Draft");
		this.$("#rn-pop-st").html(`<div class="rd-menu-h">${__("Mark as")}</div>` + (this.detail.can_write
			? this.stList.map((s, i) => `<div class="rd-menu-i ${s === "Lost" ? "rd-danger" : ""}" onclick="rlPage.setRecStatus(${i})"><span>${this.esc(s)}</span>${this.badge(s)}</div>`).join("")
			: `<div class="rd-empty">${__("No write permission")}</div>`));
	}
	setRecStatus(i) {
		const s = this.stList[i];
		if (!s) return;
		this.closePops();
		const run = () => this.call("set_status", { name: this.detail.view.name, status: s }).then(() => {
			this.toast(__("Marked {0}", [s]));
			this.reloadDetail();
		});
		if (s === "Renewed" || s === "Lost") {
			frappe.confirm(__("Mark {0} as <b>{1}</b>?", [this.esc(this.detail.view.name), s]), run);
		} else {
			run();
		}
	}
	// ---- activity
	setActivity(act) {
		if (act && this.detail) this.detail.activity = act;
		this.renderActivity();
	}
	refreshActivity() {
		return this.call("get_doc_detail", { name: this.detail.view.name }).then((res) => {
			if (res) this.setActivity(res.activity);
		});
	}
	actTypes() {
		return {
			Note: ["#eef2ff", "#4338ca", "M14 3v4a1 1 0 0 0 1 1h4M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2zM9 13h6M9 17h4"],
			Call: ["#d9f7ea", "#047857", "M5 4h4l2 5l-2.5 1.5a11 11 0 0 0 5 5l1.5 -2.5l5 2v4a2 2 0 0 1 -2 2a16 16 0 0 1 -15 -15a2 2 0 0 1 2 -2"],
			Appointment: ["#fff0e2", "#c2410c", "M4 7a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2zM16 3v4M8 3v4M4 11h16"],
			Task: ["#ffe4e6", "#be123c", "M9 11l3 3l8 -8M20 12v6a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2v-12a2 2 0 0 1 2 -2h9"],
			Comment: ["#f1f3f9", "#4b5270", "M8 9h8M8 13h6M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z"],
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
		} catch (e) { }
		return uid === "Administrator" ? "Administrator" : uid;
	}
	async loadUsers() {
		if (this.users) return this.users;
		this.users = await frappe.db.get_list("User", {
			filters: { enabled: 1, user_type: "System User" },
			fields: ["name", "full_name"],
			order_by: "full_name asc",
			limit: 500
		}).catch(() => []);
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
				const c = this.brandColor(x.full_name || x.name);
				return `<span class="chip" style="background:${c[0]};color:${c[1]}"><span class="a">${esc(ini(x.full_name || x.name))}</span>${esc(x.full_name || x.name)}<button type="button" data-rm="${esc(u)}">×</button></span>`;
			}).join("");
			$host.find(".box").html(chips + `<input placeholder="${selected.length ? __("Add more") : esc(ph)}" value="${esc(q)}">`);
			const list = users.filter((u) => !q || ((u.full_name || "") + " " + u.name).toLowerCase().includes(q.toLowerCase())).slice(0, 50);
			$host.find(".list").html(list.map((u) => {
				const on = selected.includes(u.name), c = this.brandColor(u.full_name || u.name);
				return `<button type="button" class="opt ${on ? "on" : ""}" data-u="${esc(u.name)}"><span class="a" style="background:${c[0]};color:${c[1]}">${esc(ini(u.full_name || u.name))}</span>
					<span><b>${esc(u.full_name || u.name)}</b><span class="s">${esc(u.name)}</span></span><span class="ck">${on ? "✓" : ""}</span></button>`;
			}).join("") || `<div style="padding:12px;color:#8a90ad;font-size:12px">${__("No users found")}</div>`);
		};
		draw();
		$host.on("mousedown", ".opt", (e) => {
			e.preventDefault();
			const u = $(e.currentTarget).data("u");
			const i = selected.indexOf(u);
			i >= 0 ? selected.splice(i, 1) : selected.push(u);
			draw();
			$host.find("input").trigger("focus");
		});
		$host.on("click", "[data-rm]", (e) => {
			e.stopPropagation();
			selected.splice(selected.indexOf($(e.currentTarget).data("rm")), 1);
			draw();
		});
		$host.on("click", ".box", () => {
			$host.addClass("open");
			$host.find("input").trigger("focus");
		});
		$host.on("input", "input", (e) => {
			q = e.target.value;
			const pos = e.target.selectionStart;
			draw();
			const $inp = $host.find("input").trigger("focus");
			if ($inp[0] && typeof $inp[0].setSelectionRange === "function") $inp[0].setSelectionRange(pos, pos);
		});
		$host.on("focusout", () => setTimeout(() => {
			if ($host[0] && !$host[0].contains(document.activeElement)) $host.removeClass("open");
		}, 120));
		return selected;
	}
	_getCaretCoordinates(textarea, position) {
		try {
			const div = document.createElement("div");
			const computed = window.getComputedStyle(textarea);
			["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "paddingTop", "paddingLeft", "paddingRight", "borderTopWidth", "borderLeftWidth", "boxSizing", "width"].forEach((p) => {
				div.style[p] = computed[p];
			});
			div.style.position = "absolute";
			div.style.visibility = "hidden";
			div.style.whiteSpace = "pre-wrap";
			div.style.wordWrap = "break-word";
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
	renderActivity() {
		const esc = frappe.utils.escape_html;
		const AT = this.actTypes();
		const today = frappe.datetime.get_today();
		const act = (this.detail && this.detail.activity) || { feed: [], comments: [], files: [], audit: [] };
		const plain = (h) => $("<div>").html(h || "").text().trim();

		const A = [];
		(act.feed || []).forEach((e) => {
			A.push({
				type: e.type,
				id: e.id,
				title: e.title || e.type,
				body: e.text || "",
				when: e.when || "",
				by: e.by || e.who || "",
				who: e.who || this.userFullName(e.by),
				status: e.status === "Scheduled" ? "Scheduled" : "Completed",
				chips: Array.isArray(e.chips) ? e.chips : [],
			});
		});
		(act.comments || []).forEach((c) => {
			const author = c.who || this.userFullName(c.by);
			A.push({
				type: "Comment",
				id: c.id,
				title: `${author} ${__("commented")}`,
				body: plain(c.content),
				bodyHtml: frappe.dom.remove_script_and_style(c.content || ""),
				when: c.when || "",
				by: c.by || c.who || "",
				who: author,
				status: "Completed",
				chips: [],
			});
		});

		this.acts = A;
		this.actTab = this.actTab || "Activity";
		this.actFF = this.actFF || "Scheduled";

		const TABS = [
			["Activity", null],
			["Notes", "Note"],
			["Calls", "Call"],
			["Appointments", "Appointment"],
			["Tasks", "Task"],
			["Comments", "Comment"],
		];
		const tabType = (TABS.find((t) => t[0] === this.actTab) || [])[1];
		const showFF = ["Call", "Appointment", "Task"].includes(tabType);
		const vis = A.filter((a) => !tabType ? a.status === "Scheduled" : a.type === tabType && (!showFF || this.actFF === "All" || a.status === this.actFF));

		const ini = (name) => (name || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
		const fd = (s) => (s ? frappe.datetime.str_to_user(String(s).slice(0, 10)) : "");
		const tm = (s) => (String(s || "").length > 10 ? String(s).slice(11, 16) : "");
		const dayLabel = (s) => {
			const d = String(s || "").slice(0, 10);
			if (!d) return __("Other");
			if (d === today) return __("Today");
			if (d === frappe.datetime.add_days(today, -1)) return __("Yesterday");
			return (typeof moment === "function" && moment(d).isValid()) ? moment(d).format("ddd, DD MMM") : d;
		};
		const PEN = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path><path d="M13.5 6.5l4 4"></path></svg>`;

		const tabs = TABS.map(([k, t]) => {
			const on = this.actTab === k;
			const c = t ? AT[t][1] : "#7c3aed";
			const bg = t ? AT[t][0] : "#f5f3ff";
			const n = A.filter((a) => (t ? a.type === t : a.status === "Scheduled")).length;
			return `<button type="button" class="olv3-tab ${on ? "on" : ""}" data-tab="${k}" style="${on ? `border:1.5px solid ${c};background:${bg};color:${c}` : ""}">
				<i style="background:${c}"></i>${__(k)}<em style="${on ? `color:${c}` : ""}">${n}</em></button>`;
		}).join("");

		const item = (a, last) => {
			const t = AT[a.type] || AT.Note;
			const sched = a.status === "Scheduled";
			const whenStr = String(a.when || "");
			const overdue = sched && whenStr.slice(0, 10) && whenStr.slice(0, 10) < today;
			const card = overdue ? "border:1px solid #fecdd3;background:#fff7f8" : sched ? `border:1px solid ${t[1]}33;background:${t[0]}66` : "border:1px solid #eef1fb;background:#fff";
			const sts = overdue ? "background:#ffe4e6;color:#be123c" : sched ? "background:#fff1d6;color:#92400e" : "background:#e3f7ee;color:#065f46";
			const whoName = a.who || this.userFullName(a.by);
			const when = sched
				? (a.type === "Task" ? (overdue ? __("Overdue") : `${__("Due")} ${fd(whenStr)}`) : fd(whenStr) + (tm(whenStr) ? ` · ${tm(whenStr)}` : ""))
				: ((tm(whenStr) || fd(whenStr)) + (whoName && whoName !== "—" ? ` · ${whoName}` : ""));
			const pal = this.brandColor(a.by || whoName || "");
			return `<div class="olv3-fi">
				<span class="rail"><span class="ico" style="background:${t[0]};color:${t[1]}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg></span>${last ? "" : `<span class="ln"></span>`}</span>
				<div class="crd" style="${card}">
					${a.type === "Task" ? `<button type="button" class="tk ${sched ? "" : "done"}" data-task="${esc(a.id)}" title="${sched ? __("Mark done") : __("Re-open task")}">${sched ? "" : "✓"}</button>` : ""}
					<div style="flex-grow:1;min-width:0">
						<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
							<b class="ttl ${a.type === "Task" && !sched ? "strike" : ""}">${esc(a.title)}</b>
							<span class="tg" style="background:${t[0]};color:${t[1]}">${__(a.type)}</span>
							<span class="sts" style="${sts}">${overdue ? __("Overdue") : __(a.status)}</span>
							${a.type !== "Comment" ? `<button type="button" class="olv3-act-edit" data-act-type="${a.type}" data-act-id="${esc(a.id)}" title="${__("Edit {0}", [a.type])}">${PEN}</button>` : ""}
						</div>
						${a.type === "Comment" && a.bodyHtml ? `<div class="body">${a.bodyHtml}</div>` : (a.body ? `<div class="body">${esc(a.body)}</div>` : "")}
						${(a.chips || []).length ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">${a.chips.map((c) => `<span class="fch">${esc(c)}</span>`).join("")}</div>` : ""}
					</div>
					<span style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0">
						<span class="when">${esc(when)}</span>
						<span class="olv3-av2" style="background:${pal[0]};color:${pal[1]}" title="${esc(whoName)}">${esc(ini(whoName))}</span>
					</span>
				</div>
			</div>`;
		};

		const upcoming = vis.filter((a) => a.status === "Scheduled").sort((x, y) => (String(x.when) < String(y.when) ? -1 : 1));
		const done = vis.filter((a) => a.status !== "Scheduled").sort((x, y) => (String(x.when) < String(y.when) ? 1 : -1));
		const groups = [];
		if (upcoming.length) groups.push([__("Upcoming"), upcoming, "#92400e"]);
		done.forEach((a) => {
			const L = dayLabel(a.when);
			const g = groups.find((x) => x[0] === L);
			g ? g[1].push(a) : groups.push([L, [a], "#4b5270"]);
		});
		const feed = groups.map(([L, arr, c]) => `
			<div class="olv3-grp"><b style="color:${c}">${esc(L)}</b><hr><span>${arr.length} ${arr.length === 1 ? __("item") : __("items")}</span></div>
			${arr.map((a, k) => item(a, k === arr.length - 1)).join("")}`).join("")
			|| `<div class="olv3-empty">${!tabType ? __("No pending activities. You are all caught up.") : __("Nothing here for this filter.")}</div>`;

		const nUp = A.filter((a) => a.status === "Scheduled").length;
		const nDone = A.length - nUp;
		const addLabels = { Note: __("Add note"), Call: __("Log call"), Appointment: __("Schedule appointment"), Task: __("Add task"), Comment: __("Add comment") };

		const $box = this.$("#rd-activity").html(`
			<div class="olv3-head"><b>${__("Activity")}</b><span class="sub" style="font-size:11px">${nUp} ${__("upcoming")} · ${nDone} ${__("done")}</span></div>
			<div class="olv3-tabs">${tabs}</div>
			${showFF || tabType ? `<div class="olv3-sub">
				${showFF ? `<span style="font-size:12px;color:#8a90ad">${__("Show")}</span>
				<span class="olv3-ff">${["Scheduled", "Completed", "All"].map((k) => `<button type="button" data-ff="${k}" class="${this.actFF === k ? "on" : ""}">${__(k)}</button>`).join("")}</span>` : ""}
				${tabType ? `<button type="button" class="olv3-addact" data-addact="${tabType}" style="background:${AT[tabType][1]}">
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>
					${addLabels[tabType]}</button>` : ""}
			</div>` : ""}
			<div class="olv3-feed">${feed}</div>`);

		$box.find("[data-tab]").on("click", (e) => {
			this.actTab = $(e.currentTarget).data("tab");
			this.actFF = "Scheduled";
			this.renderActivity();
		});
		$box.find("[data-ff]").on("click", (e) => {
			this.actFF = $(e.currentTarget).data("ff");
			this.renderActivity();
		});
		$box.find("[data-addact]").on("click", (e) => {
			this.openActForm($(e.currentTarget).data("addact"));
		});
		$box.find(".olv3-act-edit").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const type = $(e.currentTarget).data("actType");
			const id = $(e.currentTarget).data("actId");
			this.openActForm(type, id);
		});
		$box.find("[data-task]").on("click", (e) => {
			const id = $(e.currentTarget).data("task");
			this.call("toggle_task_status", { name: this.detail.view.name, task_id: id }).then((updatedAct) => {
				if (updatedAct) this.setActivity(updatedAct);
			});
		});

		// Update Attachments & Audit Log cards
		this.$("#rd-c-attachments").text((act.files || []).length);
		this.$("#rd-c-audit").text((act.audit || []).length);
		this.$("#rd-files").html((act.files || []).length ? act.files.map((f) => `
<a class="rd-file" href="${this.esc(f.file_url)}" target="_blank" rel="noopener">
<div class="rd-file-ic">${this.esc(((f.file_name || "").split(".").pop() || "").toUpperCase().slice(0, 4))}</div>
<div style="flex:1;min-width:0;"><b style="font-size:13px;">${this.esc(f.file_name)}</b>
<div class="rn-sub">${f.file_size ? this.fileSize(f.file_size) + " · " : ""}${this.esc(f.who)} · ${this.esc(this.fmtDate(f.creation))}</div></div>
</a>`).join("") : `<div class="rd-empty">${__("No attachments.")}</div>`);

		this.$("#rd-audit").html((act.audit || []).length ? act.audit.map((x) => `
<div class="rd-ev">
<div class="rd-ev-ic" style="background:var(--rn-accent-light);color:var(--rn-accent-dark);">${this.ic("clock")}</div>
<div class="rd-ev-body">
<div class="rd-ev-top"><span class="rd-ev-title" style="font-weight:600;">${this.esc(x.text)}</span><span class="rd-ev-time">${this.esc(this.fmtDate(x.when))}</span></div>
${x.detail ? `<div class="rd-ev-text">${this.esc(x.detail)}</div>` : ""}
<div class="rd-ev-foot">${__("by")} ${this.esc(x.who)}</div>
</div>
</div>`).join("") : `<div class="rd-empty">${__("No audit entries yet.")}</div>`);
	}
	fileSize(bytes) {
		const b = Number(bytes) || 0;
		if (b >= 1048576) return `${(b / 1048576).toFixed(1)} MB`;
		if (b >= 1024) return `${Math.round(b / 1024)} KB`;
		return `${b} B`;
	}
	async openActForm(type, docId = null) {
		const isEdit = Boolean(docId);
		const esc = frappe.utils.escape_html;
		const AT = this.actTypes();
		const t = AT[type] || AT.Note;
		const v = this.detail.view;
		const poc = (v.contacts || []).find((c) => c.poc) || (v.contacts || [])[0];
		const today = frappe.datetime.get_today();
		const TITLE = isEdit ? __("Edit {0}", [__(type)]) : { Note: __("Add note"), Call: __("Log call"), Appointment: __("Schedule appointment"), Task: __("Add task"), Comment: __("Add comment") }[type];
		const BTN_LABEL = isEdit ? __("Save changes") : { Note: __("Save note"), Call: __("Log call"), Appointment: __("Schedule"), Task: __("Add task"), Comment: __("Post comment") }[type];
		const segs = (name, opts, on) => `<div class="seg" data-seg="${name}">${opts.map(([val, dot]) => `<button type="button" data-v="${val}" class="${val === on ? "on" : ""}">${dot ? `<i style="background:${dot}"></i>` : ""}${val}</button>`).join("")}</div>`;

		const nowTime = (typeof moment === "function") ? moment().format("HH:mm") : "10:00";
		const endTimeDef = (typeof moment === "function") ? moment().add(15, "minutes").format("HH:mm") : "10:15";
		if (type === "Call") {
			await new Promise((resolve) => frappe.require(["/assets/renewal_module/js/issue_themes/shared/call_contact_field.js"], resolve));
		}
		const BODY = {
			Note: `<div><div class="sec">${__("NOTE")} <span style="color:#be123c">*</span></div><textarea data-k="text" style="height:140px" placeholder="${__("Write a note about this renewal...")}"></textarea></div>`,
			Call: `
				<div><div class="sec">${__("CALL STATUS")}</div>${segs("callSt", [["Scheduled", "#2f4de0"], ["Held", "#047857"], ["Cancelled", "#be123c"]], "Held")}</div>
				<div style="margin-top:8px"><div class="sec">${__("DIRECTION")}</div>${segs("dir", [["Outbound"], ["Inbound"]], "Outbound")}</div>
				<div style="margin-top:8px"><div class="sec">${__("SUBJECT")} <span style="color:#be123c">*</span></div><input data-k="text" placeholder="${__("e.g. Follow-up call regarding renewal")}"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">${__("START DATE")}</div><input type="date" data-k="date" value="${today}"></div>
					<div><div class="sec">${__("START TIME")}</div><input type="time" data-k="time" value="${nowTime}"></div>
				</div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">${__("END DATE")}</div><input type="date" data-k="end_date" value="${today}"></div>
					<div><div class="sec">${__("END TIME")}</div><input type="time" data-k="end_time" value="${endTimeDef}"></div>
				</div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">${__("RELATED TO (CUSTOMER)")}</div><input data-k="related_to" value="${esc(v.customer_name || "")}" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
					<div><div class="sec">${__("SALES TEAM")}</div><input data-k="sales_team" value="${esc(v.call_sales_person || "")}" placeholder="${__("No sales person")}" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">${__("CONTACT PERSON")}</div><div data-contact-host></div></div>
				<div style="margin-top:8px"><div class="sec">${__("DESCRIPTION / SUMMARY")}</div><textarea data-k="body" placeholder="${__("Call notes, discussion summary, next steps…")}"></textarea></div>`,
			Appointment: `
				<div><div class="sec">${__("SUBJECT")} <span style="color:#be123c">*</span></div><input data-k="text" placeholder="${__("e.g. Renewal discussion")}"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">${__("DATE")} <span style="color:#be123c">*</span></div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
					<div><div class="sec">${__("TIME")} <span style="color:#be123c">*</span></div><input type="time" data-k="time" value="11:00"></div>
				</div>
				<div class="when"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">${__("CUSTOMER")}</div><div class="cust"><span class="av">${esc((v.customer_name || "?").slice(0, 2).toUpperCase())}</span><span><b>${esc(v.customer_name || "")}</b><div class="s">${esc((poc && poc.full_name) || "")}</div></span></div></div>
					<div><div class="sec">${__("CUSTOMER PHONE")}</div><input data-k="phone" value="${esc((poc && poc.mobile_no) || "")}" placeholder="${__("Phone number")}"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">${__("CUSTOMER EMAIL")}</div><input type="email" data-k="email" value="${esc((poc && poc.email_id) || "")}" placeholder="customer@email.com"></div>
				<div style="margin-top:8px"><div class="sec">${__("PARTICIPANTS")}</div><div data-ms="pp"></div></div>
				<div style="margin-top:8px"><div class="sec">${__("DETAILS / AGENDA")}</div><textarea data-k="body" placeholder="${__("Appointment agenda, location, meeting link…")}"></textarea></div>`,
			Task: `
				<div><div class="sec">${__("SUBJECT")} <span style="color:#be123c">*</span></div><input data-k="text" placeholder="${__("e.g. Send renewal quote")}"></div>
				<div style="margin-top:8px"><div class="sec">${__("PRIORITY")}</div>${segs("prio", [["Low", "#64748b"], ["Medium", "#b45309"], ["High", "#be123c"]], "Medium")}</div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">${__("EXPECTED END DATE")}</div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
					<div><div class="sec">${__("TIME")}</div><input type="time" data-k="time" value="18:00"></div>
				</div>
				<div class="when"></div>
				<div style="margin-top:8px"><div class="sec">${__("ASSIGN TO")}</div><div data-ms="as"></div></div>
				<div style="margin-top:8px"><div class="sec">${__("DESCRIPTION")}</div><textarea data-k="body" placeholder="${__("Task description and instructions…")}"></textarea></div>`,
			Comment: `
				<div class="rel-wrap" style="position:relative;">
					<div class="sec">${__("COMMENT")} <span style="color:#be123c">*</span></div>
					<textarea data-k="text" id="rnv3CommentText" style="height:140px" placeholder="${__("Write a comment… type @ to mention someone")}"></textarea>
					<div id="rnv3MentionDropdown" class="mention-dropdown hidden"></div>
				</div>`,
		};

		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-af" style="--ac:${t[1]};--acbg:${t[0]}" role="dialog" aria-label="${TITLE}">
					<div class="hd" style="background:${t[0]};border-bottom:none;align-items:center">
						<span class="ico" style="color:${t[1]}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg></span>
						<div style="flex-grow:1"><div class="ttl" style="color:${t[1]}">${TITLE}</div>
						<div style="font-size:13px;color:#5b6180;margin-top:2px">${esc(v.name)} · ${esc(v.customer_name || "")}</div></div>
						<button type="button" class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd">${BODY[type]}</div>
					<div class="ft"><button type="button" class="c" data-act="close">${__("Cancel")}</button><button type="button" class="s" data-act="save" style="background:${t[1]}">${BTN_LABEL}</button></div>
				</div>
			</div>`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.rnv3af"); };
		$(document).on("keydown.rnv3af", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", '[data-act="close"]', close);

		const val = (k) => ($ov.find(`[data-k="${k}"]`).val() || "").trim();
		const seg = (n) => $ov.find(`[data-seg="${n}"] button.on`).data("v");
		const syncBtn = () => {
			if (type === "Call" && !isEdit) $ov.find('[data-act="save"]').text(seg("callSt") === "Scheduled" ? __("Schedule call") : __("Log call"));
		};
		$ov.on("click", ".seg button", (e) => {
			$(e.currentTarget).addClass("on").siblings().removeClass("on");
			syncBtn();
		});
		const syncWhen = () => {
			const d = val("date"), tm = val("time");
			$ov.find(".when").text(d && typeof moment === "function" ? (type === "Task" ? `${__("Due")} ` : "") + moment(`${d} ${tm || "00:00"}`).format("ddd, DD MMM · h:mm A") : "");
		};
		$ov.on("input change", '[data-k="date"],[data-k="time"]', syncWhen);
		syncWhen();

		let pp = [], as = [frappe.session.user];
		if (type === "Appointment" || type === "Task") {
			const users = await this.loadUsers();
			if (type === "Appointment") pp = this.userPicker($ov.find('[data-ms="pp"]'), users, [frappe.session.user], __("Search & select participants"));
			if (type === "Task") as = this.userPicker($ov.find('[data-ms="as"]'), users, as, __("Search & select users"));
		}

		let callContact = null;
		if (type === "Call") {
			callContact = renewal_module.call_contact_field.create({
				$host: $ov.find("[data-contact-host]"),
				parties: [{ type: "Customer", name: v.customer_name }],
			});
			if (!isEdit && poc) callContact.set(poc.contact, poc.full_name);
		}

		// Pre-populate edit values
		if (isEdit) {
			if (type === "Note") {
				const existing = (this.acts || []).find((a) => a.type === "Note" && String(a.id) === String(docId));
				if (existing) $ov.find('[data-k="text"]').val(existing.body || existing.title || "");
			} else if (type === "Call") {
				frappe.call({
					method: "frappe.client.get",
					args: { doctype: "Call List", name: docId },
					callback: (r) => {
						const c = r.message;
						if (!c) return;
						$ov.find('[data-k="text"]').val(c.subject || "");
						if (c.start_date) $ov.find('[data-k="date"]').val(c.start_date);
						if (c.start_timing) $ov.find('[data-k="time"]').val(String(c.start_timing).slice(0, 5));
						if (c.end_date) $ov.find('[data-k="end_date"]').val(c.end_date);
						if (c.end_timing) $ov.find('[data-k="end_time"]').val(String(c.end_timing).slice(0, 5));
						if (c.description) $ov.find('[data-k="body"]').val(c.description);
						if (c.name1) $ov.find('[data-k="related_to"]').val(c.name1);
						if (c.custom_sales_person) $ov.find('[data-k="sales_team"]').val(c.custom_sales_person);
						callContact.set(c.contact);
						if (c.status) $ov.find('[data-seg="callSt"] button').removeClass("on").filter(`[data-v="${c.status}"]`).addClass("on");
						if (c.direction) $ov.find('[data-seg="dir"] button').removeClass("on").filter(`[data-v="${c.direction}"]`).addClass("on");
						syncWhen();
					}
				});
			} else if (type === "Appointment") {
				frappe.call({
					method: "frappe.client.get",
					args: { doctype: "Appointment", name: docId },
					callback: (r) => {
						const ap = r.message;
						if (!ap) return;
						$ov.find('[data-k="text"]').val(ap.subject || "");
						if (ap.scheduled_time) {
							$ov.find('[data-k="date"]').val(String(ap.scheduled_time).slice(0, 10));
							$ov.find('[data-k="time"]').val(String(ap.scheduled_time).slice(11, 16));
						}
						if (ap.customer_phone_number) $ov.find('[data-k="phone"]').val(ap.customer_phone_number);
						if (ap.customer_email) $ov.find('[data-k="email"]').val(ap.customer_email);
						if (ap.customer_details) $ov.find('[data-k="body"]').val(ap.customer_details);
						if (Array.isArray(ap.custom_participants) && ap.custom_participants.length) {
							pp = ap.custom_participants.map((row) => row.user).filter(Boolean);
							this.loadUsers().then((users) => {
								pp = this.userPicker($ov.find('[data-ms="pp"]'), users, pp, __("Search & select participants"));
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
							$ov.find('[data-k="date"]').val(String(tk.exp_end_date).slice(0, 10));
							$ov.find('[data-k="time"]').val(String(tk.exp_end_date).slice(11, 16) || "18:00");
						}
						if (tk.priority) $ov.find('[data-seg="prio"] button').removeClass("on").filter(`[data-v="${tk.priority}"]`).addClass("on");
						if (tk.description) $ov.find('[data-k="body"]').val(tk.description);
						if (Array.isArray(tk.custom_users) && tk.custom_users.length) {
							as = tk.custom_users.map((row) => row.user).filter(Boolean);
							this.loadUsers().then((users) => {
								as = this.userPicker($ov.find('[data-ms="as"]'), users, as, __("Search & select users"));
							});
						}
						syncWhen();
					}
				});
			}
		}

		// @-mention autocomplete for Comment modal
		const mentionMap = {};
		if (type === "Comment") {
			const $dd = $ov.find("#rnv3MentionDropdown");
			const $ta = $ov.find("#rnv3CommentText");
			let activeIndex = 0;
			let mentionList = [];

			const selectMention = (nameKey, email) => {
				if (!nameKey || !email) return;
				const ta = $ta[0];
				const caret = ta.selectionStart;
				const before = ta.value.slice(0, caret).replace(/@([^\s@]*)$/, `@${nameKey} `);
				ta.value = before + ta.value.slice(caret);
				mentionMap[nameKey] = email;
				$dd.addClass("hidden").hide();
				ta.focus();
				ta.setSelectionRange(before.length, before.length);
			};
			const updateActiveItem = () => {
				const $items = $dd.find(".mention-item");
				$items.removeClass("active");
				if ($items.length && activeIndex >= 0 && activeIndex < $items.length) {
					$items.eq(activeIndex).addClass("active");
				}
			};
			$ta.on("keydown", (e) => {
				if ($dd.is(":visible") && !$dd.hasClass("hidden") && mentionList.length) {
					if (e.key === "ArrowDown") { e.preventDefault(); activeIndex = (activeIndex + 1) % mentionList.length; updateActiveItem(); }
					else if (e.key === "ArrowUp") { e.preventDefault(); activeIndex = (activeIndex - 1 + mentionList.length) % mentionList.length; updateActiveItem(); }
					else if (e.key === "Enter" || e.key === "Tab") {
						e.preventDefault();
						const chosen = mentionList[activeIndex] || mentionList[0];
						if (chosen) selectMention(chosen.full_name || chosen.name, chosen.name);
					} else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); $dd.addClass("hidden").hide(); }
				}
			});
			$ta.on("input keyup", async (e) => {
				if (["ArrowDown", "ArrowUp", "Enter"].includes(e.key) && $dd.is(":visible")) return;
				const ta = e.currentTarget;
				const caret = ta.selectionStart;
				const m = (ta.value || "").slice(0, caret).match(/@([^\s@]*)$/);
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
				const coords = this._getCaretCoordinates(ta, caret);
				$dd.css({ top: ((ta.offsetTop || 28) + (coords.top || 8) + (coords.height || 18) + 4) + "px", left: Math.min(Math.max(10, (ta.offsetLeft || 0) + (coords.left || 8)), Math.max(10, (ta.offsetWidth || 500) - 310)) + "px" }).removeClass("hidden").show();
			});
			$ov.on("click", ".mention-item", (e) => {
				e.preventDefault(); e.stopPropagation();
				const $item = $(e.currentTarget);
				selectMention($item.data("name"), $item.data("email"));
			});
		}

		$ov.find('[data-k="text"]').trigger("focus");

		$ov.on("click", '[data-act="save"]', async () => {
			const text = val("text");
			if (!text) {
				this.toast(__("Please enter a subject"), "orange");
				return;
			}
			const $btn = $ov.find('[data-act="save"]').prop("disabled", true);

			if (type === "Comment") {
				let html = esc(text).replace(/\n/g, "<br>");
				Object.keys(mentionMap).forEach((nameKey) => {
					const email = mentionMap[nameKey];
					const span = `<span class="mention" data-id="${esc(email)}" data-value="${esc(nameKey)}" data-denotation-char="@"><span><span class="ql-mention-denotation-char">@</span>${esc(nameKey)}</span></span>`;
					html = html.split("@" + nameKey).join(span);
				});
				this.call("add_comment", { name: v.name, content: `<p>${html}</p>` }).then((act) => {
					close();
					this.toast(__("Comment posted"));
					this.setActivity(act);
				}).catch(() => $btn.prop("disabled", false));
				return;
			}

			let contact;
			if (type === "Call") {
				const picked = await callContact.resolve();
				if (!picked.ok) { $btn.prop("disabled", false); return; }
				contact = picked.value;
			}

			const payload = {
				doc_id: docId,
				contact,
				text,
				body: val("body"),
				date: val("date"),
				time: val("time"),
				end_date: val("end_date"),
				end_time: val("end_time"),
				call_status: seg("callSt"),
				direction: seg("dir"),
				phone: val("phone"),
				email: val("email"),
				priority: seg("prio"),
				participants: pp,
				assignees: as,
			};
			this.call("save_renewal_activity", {
				name: v.name,
				activity_type: type,
				payload: JSON.stringify(payload),
			}).then((act) => {
				close();
				this.toast(isEdit ? __("{0} updated", [__(type)]) : __("{0} added", [__(type)]));
				this.setActivity(act);
			}).catch(() => $btn.prop("disabled", false));
		});
	}
	addAttachment() {
		const name = this.detail.view.name;
		new frappe.ui.FileUploader({
			doctype: "Renewal List",
			docname: name,
			folder: "Home/Attachments",
			on_success: (file) => {
				this.call("log_attachment", { name, file_name: file.file_name }).then((act) => {
					this.toast(__("{0} attached", [file.file_name]));
					this.setActivity(act);
				});
			},
		});
	}
	// ======================================================================
	// NEW / EDIT WIZARD
	// ======================================================================
	ctrlDefs() {
		const cust = () => this.wval("customer_name");
		return {
			customer_name: {
				fieldtype: "Link", options: "Customer", label: __("Customer"), reqd: 1,
				onchange: () => this.onCustomer(),
			},
			renewal_owner: { fieldtype: "Link", options: this.meta.owner_doctype || "User", label: __("Renewal Owner"), reqd: 1 },
			status: { fieldtype: "Select", options: this.meta.statuses.join("\n"), label: __("Status") },
			invoice_no: {
				fieldtype: "Link", options: "Sales Invoice", label: __("Sales Invoice No."), reqd: 1,
				get_query: () => ({ filters: Object.assign({ docstatus: 1 }, cust() ? { customer: cust() } : {}) }),
				onchange: () => this.onInvoice(),
			},
			opportunity: {
				fieldtype: "Link", options: "Opportunity", label: __("Opportunity ID"), reqd: 1,
				get_query: () => ({
					query: `${RN_API}.search_source_opportunities`,
					filters: cust() ? { customer: cust() } : {},
				}),
				onchange: () => this.onOpportunity(),
			},
			competitor: { fieldtype: "Data", label: __("Competitor"), placeholder: __("Who is the customer renewing with?") },
			item_code: { fieldtype: "Link", options: "Item", label: __("Item Code"), reqd: 1, onchange: () => this.onItem() },
			product_name: { fieldtype: "Data", label: __("Product Name"), placeholder: __("Shown as the renewal title") },
			start_date: { fieldtype: "Date", label: __("Start Date"), reqd: 1, onchange: () => this.onStart() },
			end_date: { fieldtype: "Date", label: __("End Date"), reqd: 1 },
		};
	}
	wval(f) {
		const c = this.W && this.W.ctrls[f];
		if (!c) return "";
		if (c.$input) {
			const v = c.get_value();
			return (v != null ? String(v) : "").trim();
		}
		return ((this.W.doc && this.W.doc[f]) || "").toString().trim();
	}
	wset(f, val) {
		const c = this.W && this.W.ctrls[f];
		const v = val == null ? "" : String(val);
		if (!c) {
			if (this.W && this.W.doc) this.W.doc[f] = v;
			return Promise.resolve();
		}
		this.$(`[data-ctrl="${f}"]`).removeClass("rw-bad");
		if (this.wval(f) === v && this.W.doc && this.W.doc[f] === v) {
			return Promise.resolve();
		}
		return Promise.resolve(c.set_value(v, true));
	}
	openForm(name) {
		if (name && (!this.detail || this.detail.view.name !== name)) {
			return this.openDetail(name).then(() => this.openForm(name));
		}
		const v = name ? this.detail.view : null;
		const it = (v && v.item) || {};
		const today = this.today();
		this.W = {
			name: name || null, step: 0, ctrls: {}, doc: {}, dirty: false, loading: true, term: null,
			source: v ? v.source : "",
			sourceItems: [],
			sourceItemIdx: 0,
			showAllSourceItems: false,
			sourceCustomer: v ? (v.customer_name || "") : "",
			lastFetchedSource: "",
			sourcePromise: null,
			autoProduct: "",
			autoRate: null,
			syncingSource: false,
			applyingSourceItem: false,
			itemReq: 0,
			sourceReq: 0,
			contacts: v && v.contacts.length
				? v.contacts.map((c) => Object.assign({}, c))
				: [],
		};
		this.showView("form");
		this.$("#rw-crumb").text(name ? __("Edit {0}", [name]) : __("New Renewal"));
		const values = v ? {
			customer_name: v.customer_name, renewal_owner: v.renewal_owner, status: v.status,
			invoice_no: it.invoice_no, opportunity: v.opportunity, competitor: v.competitor,
			item_code: it.item_code, product_name: v.product_name, start_date: v.start_date, end_date: v.end_date,
		} : {
			status: "Active", start_date: today,
			end_date: frappe.datetime.add_days(frappe.datetime.add_months(today, 12), -1),
			renewal_owner: (this.meta.owner_doctype || "User") === "User" ? frappe.session.user : "",
		};
		const defs = this.ctrlDefs();
		const pending = [];
		let srcInputTimer = null;
		this.$("#rn-view-form [data-ctrl]").each((i, el) => {
			const f = $(el).data("ctrl");
			const df = Object.assign({ fieldname: f }, defs[f]);
			const userChange = df.onchange;
			df.onchange = () => {
				if (this.W.loading) return;
				this.W.dirty = true;
				$(el).removeClass("rw-bad");
				if (userChange) userChange();
			};
			$(el).empty().removeClass("rw-bad");
			const ctrl = frappe.ui.form.make_control({ df, doc: this.W.doc, parent: $(el), render_input: true });
			ctrl.refresh();
			this.W.ctrls[f] = ctrl;
			if ((f === "opportunity" || f === "invoice_no" || f === "item_code") && ctrl.$input) {
				ctrl.$input.on("awesomplete-selectcomplete", () => {
					setTimeout(() => {
						if (!this.W || this.W.loading) return;
						this.W.dirty = true;
						$(el).removeClass("rw-bad");
						if (userChange) userChange();
					}, 0);
				});
				ctrl.$input.on("keydown", (e) => {
					if (e.key !== "Enter") return;
					if (!ctrl.awesomplete || !ctrl.awesomplete.opened) {
						e.preventDefault();
					}
					setTimeout(() => {
						if (!this.W || this.W.loading) return;
						const raw = (ctrl.$input.val() || "").trim();
						if (!raw) return;
						this.W.dirty = true;
						$(el).removeClass("rw-bad");
						ctrl.set_value(raw, true);
						if (userChange) userChange();
					}, 0);
				});
				if (ctrl.$link_clear) {
					ctrl.$link_clear.on("click", () => {
						setTimeout(() => {
							if (!this.W || this.W.loading) return;
							if (this.W.doc) this.W.doc[f] = "";
							if (f === "opportunity" || f === "invoice_no") {
								this.W.lastFetchedSource = "";
								this.fetchSource(f === "opportunity" ? "Opportunity" : "Sales Invoice", "");
							} else if (f === "item_code") {
								this.onItem();
							}
						}, 0);
					});
				}
				if (f === "opportunity" || f === "invoice_no") {
					const srcType = f === "opportunity" ? "Opportunity" : "Sales Invoice";
					ctrl.$input.on("input", () => {
						if (!this.W || this.W.loading || this.W.syncingSource) return;
						clearTimeout(srcInputTimer);
						const raw = (ctrl.$input.val() || "").trim();
						if (!raw) {
							this.W.lastFetchedSource = "";
							this.fetchSource(srcType, "");
							return;
						}
						if (raw.length < 4) return;
						srcInputTimer = setTimeout(() => {
							if (!this.W || this.W.loading || this.W.syncingSource) return;
							const cur = (ctrl.$input.val() || "").trim();
							if (cur && cur.length >= 4) {
								this.fetchSource(srcType, cur, { silent: true });
							}
						}, 350);
					});
				}
			}
			if (values[f] != null && values[f] !== "") pending.push(ctrl.set_value(values[f], true));
		});
		this.el("rw-brand").value = it.brand || "";
		this.el("rw-qty").value = v ? flt(it.qty) || 1 : 1;
		this.el("rw-rate").value = v ? flt(it.rate) : 0;
		this.$("#rw-term button").removeClass("rn-on");
		this.$("input[name='rw-src']").each((i, r) => { r.checked = r.value === this.W.source; });
		this.setSource(this.W.source, true);
		this.setItemRenewalBadge(null);
		this.renderSourceItems();
		this.calc();
		this.renderContacts();
		this.goStep(0);
		Promise.all(pending).finally(() => setTimeout(() => { this.W.loading = false; }, 50));
	}
	setSource(src, silent) {
		this.W.source = src;
		this.$("#rw-src label").each((i, l) => $(l).toggleClass("rw-on", $(l).data("src") === src));
		this.$("[data-src-only]").each((i, el) => {
			const only = $(el).data("src-only");
			const ok = only === src && (only !== "Manual" || this.meta.has_competitor);
			$(el).toggleClass("rw-show", ok).removeClass("rw-bad");
		});
		this.renderSourceItems();
		if (!silent) this.W.dirty = true;
	}
	clearLinkCache(f) {
		const c = this.W && this.W.ctrls[f];
		if (c && c.$input) c.$input.cache = {};
	}
	onCustomer() {
		this.clearLinkCache("invoice_no");
		this.clearLinkCache("opportunity");
		const cust = this.wval("customer_name");
		if (!this.W.syncingSource && this.W.sourceCustomer && cust !== this.W.sourceCustomer) {
			this.W.sourceCustomer = "";
			this.W.sourceItems = [];
			this.renderSourceItems();
			if (this.wval("invoice_no")) this.wset("invoice_no", "");
			if (this.wval("opportunity")) this.wset("opportunity", "");
		}
		if (cust && !this.W.syncingSource && !this.W.contacts.some((c) => c.contact)) {
			this.call("get_customer_available_contacts", { customer_name: cust }).then((rows) => {
				if (!this.W || this.wval("customer_name") !== cust) return;
				if (this.W.contacts.some((c) => c.contact)) return;
				const mapped = (rows || []).slice(0, 2).map((c, idx) => ({
					contact: c.docname || c.name,
					full_name: c.full_name || c.docname || c.name,
					designation: c.designation || "",
					mobile_no: c.phone || "",
					email_id: c.email || "",
					poc: idx === 0 ? 1 : 0,
				}));
				if (mapped.length) {
					this.W.contacts = mapped;
					this.renderContacts();
				}
			}).catch(() => {});
		}
	}
	onInvoice() {
		if (this.W.syncingSource) return;
		const inv = this.wval("invoice_no");
		this.fetchSource("Sales Invoice", inv);
	}
	onOpportunity() {
		if (this.W.syncingSource) return;
		const opp = this.wval("opportunity");
		this.fetchSource("Opportunity", opp);
	}
	fetchSource(sourceType, docname, opts = {}) {
		const cleanName = (docname || "").trim();
		if (!cleanName) {
			this.W.sourceItems = [];
			this.W.sourceCustomer = "";
			this.W.lastFetchedSource = "";
			this.renderSourceItems();
			return Promise.resolve();
		}
		const key = `${sourceType}:${cleanName}`;
		if (key === this.W.lastFetchedSource && this.W.sourceItems.length) {
			return this.W.sourcePromise || Promise.resolve();
		}
		const reqId = ++this.W.sourceReq;
		const srcField = sourceType === "Opportunity" ? "opportunity" : "invoice_no";
		const p = this.call("get_source_details", {
			source_type: sourceType,
			name: cleanName,
			silent: opts.silent ? 1 : 0,
		}).then(async (res) => {
			if (!this.W || reqId !== this.W.sourceReq) return;
			if (!res || !res.name) {
				if (!opts.silent) {
					this.W.lastFetchedSource = "";
				}
				return;
			}
			this.W.lastFetchedSource = `${sourceType}:${res.name}`;
			this.W.syncingSource = true;
			try {
				if (this.W.doc) this.W.doc[srcField] = res.name;
				if (this.wval(srcField) !== res.name) {
					await this.wset(srcField, res.name);
				}
				this.W.sourceCustomer = res.customer_name || "";
				if (res.customer_name && this.wval("customer_name") !== res.customer_name) {
					await this.wset("customer_name", res.customer_name);
				}
				if (res.renewal_owner && !this.wval("renewal_owner")) {
					await this.wset("renewal_owner", res.renewal_owner);
				}
			} finally {
				this.W.syncingSource = false;
			}
			const rawItems = Array.isArray(res.items) ? res.items : [];
			const hasRenewal = rawItems.some((it) => !!it.is_renewal);
			this.W.showAllSourceItems = !hasRenewal;
			this.W.sourceItems = rawItems.map((it) => Object.assign({ selected: hasRenewal ? !!it.is_renewal : true }, it));
			const firstIdx = hasRenewal ? Math.max(0, this.W.sourceItems.findIndex((it) => !!it.is_renewal)) : 0;
			this.W.sourceItemIdx = firstIdx;
			this.renderSourceItems();
			this.updateStep2Hint();
			if (this.W.sourceItems.length) {
				await this.applySourceItem(firstIdx, true);
				const renCount = this.W.sourceItems.filter((it) => !!it.is_renewal).length;
				if (hasRenewal) {
					this.toast(renCount < rawItems.length
						? __("Found {0} renewal item(s) out of {1} on {2}", [renCount, rawItems.length, res.name])
						: __("Fetched {0} renewal item(s) from {1}", [renCount, res.name]));
				} else {
					this.toast(__("No renewal-flagged items on {0} — showing all {1} item(s)", [res.name, rawItems.length]), "orange");
				}
			} else {
				this.setItemRenewalBadge(null);
				this.toast(__("No items found on {0} — pick an item in Step 2", [res.name]), "orange");
			}
			if (Array.isArray(res.contacts) && res.contacts.length && !this.W.contacts.some((c) => c.contact)) {
				this.W.contacts = res.contacts.slice(0, 2).map((c) => Object.assign({}, c));
				this.renderContacts();
			}
		}).catch((err) => {
			this.W.syncingSource = false;
			console.error(err);
		}).finally(() => {
			if (this.W && this.W.sourcePromise === p) this.W.sourcePromise = null;
		});
		this.W.sourcePromise = p;
		return p;
	}
	setItemRenewalBadge(it) {
		const $b = this.$("#rw-item-ren-badge");
		if (!$b.length) return;
		if (!it || !it.item_code) {
			$b.empty();
			return;
		}
		$b.html(it.is_renewal
			? `<span class="rw-src-ren-tag">${__("Renewal Item")}</span>`
			: `<span class="rw-src-nonren-tag">${__("Non-Renewal Item")}</span>`);
	}
	updateStep2Hint() {
		const $h = this.$("#rw-step2-hint");
		if (!$h.length || !this.W) return;
		if (this.W.name) {
			$h.text(__("Update item details, rate, or renewal term for this renewal."));
			return;
		}
		const items = this.W.sourceItems || [];
		if ((this.W.source === "Sales Invoice" || this.W.source === "Lost Opportunity") && items.length) {
			const hasRen = items.some((it) => !!it.is_renewal);
			const nonRen = items.filter((it) => !it.is_renewal).length;
			const selCount = this.getSelectedSourceItems().length;
			if (selCount > 1) {
				$h.text(__("Check the renewal items to include — each checked item creates a separate renewal record."));
			} else if (hasRen && nonRen > 0 && !this.W.showAllSourceItems) {
				$h.text(__("Showing renewal items only. Click Show All Items if you also want to include non-renewal items."));
			} else {
				$h.text(__("Review the selected item details, rate, and renewal term."));
			}
			return;
		}
		$h.text(__("Pick an item and enter quantity, rate, and renewal dates."));
	}
	syncCurrentSourceItem() {
		if (!this.W || this.W.name || !Array.isArray(this.W.sourceItems) || !this.W.sourceItems.length) return;
		const it = this.W.sourceItems[this.W.sourceItemIdx];
		if (!it || !this.W.ctrls || !this.W.ctrls.item_code) return;
		const code = this.wval("item_code");
		if (code) it.item_code = code;
		it.brand = this.el("rw-brand") ? (this.el("rw-brand").value || "") : (it.brand || "");
		const prod = this.wval("product_name");
		if (prod) it.item_name = prod;
		if (this.el("rw-qty")) it.qty = flt(this.el("rw-qty").value) || 1;
		if (this.el("rw-rate")) it.rate = flt(this.el("rw-rate").value) || 0;
		const sd = this.wval("start_date");
		const ed = this.wval("end_date");
		if (sd) it.start_date = sd;
		if (ed) it.end_date = ed;
	}
	getSelectedSourceItems() {
		const items = (this.W && this.W.sourceItems) || [];
		return items.filter((it) => it.selected !== false);
	}
	toggleSourceItem(idx) {
		if (!this.W || !this.W.sourceItems[idx]) return;
		this.syncCurrentSourceItem();
		this.W.sourceItems[idx].selected = !(this.W.sourceItems[idx].selected !== false);
		this.W.dirty = true;
		this.renderSourceItems();
		this.updateStep2Hint();
	}
	toggleShowAllSourceItems() {
		if (!this.W) return;
		this.syncCurrentSourceItem();
		this.W.showAllSourceItems = !this.W.showAllSourceItems;
		this.renderSourceItems();
		this.updateStep2Hint();
	}
	toggleAllSourceItems(selectAll) {
		if (!this.W || !this.W.sourceItems.length) return;
		this.syncCurrentSourceItem();
		const hasRenewal = this.W.sourceItems.some((it) => !!it.is_renewal);
		this.W.sourceItems.forEach((it) => {
			if (this.W.showAllSourceItems || !hasRenewal || it.is_renewal) {
				it.selected = !!selectAll;
			}
		});
		this.W.dirty = true;
		this.renderSourceItems();
		this.updateStep2Hint();
	}
	renderSourceItems() {
		const $box = this.$("#rw-src-items");
		if (!$box.length) return;
		const items = (this.W && this.W.sourceItems) || [];
		const activeSrc = this.W && !this.W.name && (this.W.source === "Sales Invoice" || this.W.source === "Lost Opportunity");
		if (!activeSrc || !items.length) {
			$box.hide().empty();
			this.updateStep2Hint();
			return;
		}
		const hasRenewal = items.some((it) => !!it.is_renewal);
		const renCount = items.filter((it) => !!it.is_renewal).length;
		const visiblePairs = items
			.map((it, i) => ({ it, i }))
			.filter(({ it }) => this.W.showAllSourceItems || !hasRenewal || !!it.is_renewal);
		const showCheckboxes = items.length > 1 || visiblePairs.length > 1;
		const selCount = this.getSelectedSourceItems().length;
		const visibleSelected = visiblePairs.filter(({ it }) => it.selected !== false).length;
		const allVisibleSelected = visiblePairs.length > 0 && visibleSelected === visiblePairs.length;
		const label = this.W.source === "Sales Invoice" ? __("Items from Sales Invoice") : __("Items from Opportunity");
		const checkSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

		$box.html(`
<div class="rw-src-items-box">
<div class="rw-src-items-head">
<label style="margin:0;">${label} (${visiblePairs.length}${hasRenewal && renCount < items.length ? ` / ${items.length}` : ""}) · <span style="color:var(--rn-accent-dark);font-weight:700;">${selCount === 1 ? __("1 selected (creates 1 renewal)") : __("{0} selected (creates {0} separate renewals)", [selCount])}</span></label>
<div class="rw-src-items-acts">
${hasRenewal && renCount < items.length ? `<button type="button" class="rw-src-filter-btn ${!this.W.showAllSourceItems ? "rw-on" : ""}" onclick="rlPage.toggleShowAllSourceItems()">${this.W.showAllSourceItems ? __("Renewal Only ({0})", [renCount]) : __("Show All ({0})", [items.length])}</button>` : ""}
${visiblePairs.length > 1 ? `<button type="button" class="rn-link" style="background:none;border:none;font-size:11.5px;font-weight:700;cursor:pointer;padding:0;" onclick="rlPage.toggleAllSourceItems(${!allVisibleSelected})">${allVisibleSelected ? __("Deselect All") : __("Select All")}</button>` : ""}
</div>
</div>
<div class="rw-src-items-list">
${visiblePairs.map(({ it, i }) => {
	const checked = it.selected !== false;
	const active = i === this.W.sourceItemIdx;
	const renTag = it.is_renewal
		? `<span class="rw-src-ren-tag">${__("Renewal")}</span>`
		: `<span class="rw-src-nonren-tag">${__("Non-Renewal")}</span>`;
	const termStr = (it.start_date && it.end_date) ? `${this.fmtDate(it.start_date)} – ${this.fmtDate(it.end_date)}` : "";
	const amt = (flt(it.qty) || 1) * (flt(it.rate) || 0);
	return `
<div class="rw-src-item-wrap ${active ? "rw-on" : ""} ${checked ? "" : "rw-unchecked"}">
${showCheckboxes ? `<button type="button" role="checkbox" aria-checked="${checked ? "true" : "false"}" class="rw-src-chk-btn ${checked ? "is-checked" : ""}" title="${__("Include as separate renewal")}" onclick="rlPage.toggleSourceItem(${i})">${checked ? checkSvg : ""}</button>` : ""}
<button type="button" class="rw-src-item-btn" onclick="rlPage.applySourceItem(${i})">
<div class="rw-src-item-main">
<div class="rw-src-item-title"><span>${this.esc(it.item_name || it.item_code || __("Item"))}</span>${renTag}</div>
<div class="rw-src-item-sub">
<span class="rn-mono">${this.esc(it.item_code || "—")}</span>
${it.brand ? `<span>· ${this.esc(it.brand)}</span>` : ""}
<span>· ${__("Qty")} ${flt(it.qty) || 1} × ${this.inr(it.rate)}</span>
</div>
</div>
<div class="rw-src-item-right">
<span class="rw-src-item-amt">${this.inr(amt)}</span>
${termStr ? `<span class="rw-src-item-term">${termStr}</span>` : ""}
${active && visiblePairs.length > 1 ? `<span class="rw-src-edit-tag">${__("Editing")}</span>` : ""}
</div>
</button>
</div>`;
}).join("")}
</div>
</div>`).show();
		this.updateStep2Hint();
	}
	async applySourceItem(idx, skipSync) {
		const items = (this.W && this.W.sourceItems) || [];
		if (!skipSync && idx !== this.W.sourceItemIdx) {
			this.syncCurrentSourceItem();
		}
		const it = items[idx];
		if (!it) return;
		this.W.sourceItemIdx = idx;
		this.renderSourceItems();
		this.W.applyingSourceItem = true;
		try {
			if (it.item_code) {
				await this.wset("item_code", it.item_code);
			}
			this.el("rw-brand").value = it.brand || "";
			this.setItemRenewalBadge(it);
			const prodName = it.item_name || it.item_code || "";
			this.W.autoProduct = prodName;
			await this.wset("product_name", prodName);
			this.el("rw-qty").value = flt(it.qty) || 1;
			const rate = flt(it.rate) || 0;
			this.W.autoRate = rate;
			this.el("rw-rate").value = rate;
			if (it.start_date) await this.wset("start_date", it.start_date);
			if (it.end_date) await this.wset("end_date", it.end_date);
			this.calc();
		} finally {
			this.W.applyingSourceItem = false;
		}
	}
	onItem() {
		if (this.W.applyingSourceItem) return;
		const code = this.wval("item_code");
		if (!code) {
			this.el("rw-brand").value = "";
			this.setItemRenewalBadge(null);
			if (this.W.autoProduct && this.wval("product_name") === this.W.autoProduct) {
				this.wset("product_name", "");
			}
			this.W.autoProduct = "";
			if (this.W.autoRate != null && flt(this.el("rw-rate").value) === flt(this.W.autoRate)) {
				this.el("rw-rate").value = 0;
				this.calc();
			}
			this.W.autoRate = null;
			return;
		}
		const reqId = ++this.W.itemReq;
		this.call("get_item_details", { item_code: code, customer: this.wval("customer_name") }).then((m) => {
			if (!this.W || reqId !== this.W.itemReq || !m) return;
			this.el("rw-brand").value = m.brand || "";
			this.setItemRenewalBadge(m);
			if (this.W.sourceItems[this.W.sourceItemIdx]) {
				this.W.sourceItems[this.W.sourceItemIdx].is_renewal = m.is_renewal;
				this.W.sourceItems[this.W.sourceItemIdx].renewal_option = m.renewal_option;
			}
			const curProd = this.wval("product_name");
			const nextProd = m.item_name || code;
			if ((!curProd || curProd === this.W.autoProduct) && nextProd) {
				this.W.autoProduct = nextProd;
				this.wset("product_name", nextProd);
			}
			const curRate = flt(this.el("rw-rate").value);
			const nextRate = flt(m.rate) || 0;
			if (!curRate || (this.W.autoRate != null && curRate === flt(this.W.autoRate))) {
				this.W.autoRate = nextRate;
				this.el("rw-rate").value = nextRate;
				this.calc();
			}
		}).catch((err) => console.error(err));
	}
	calc() {
		const q = Number(this.el("rw-qty").value) || 0;
		const r = Number(this.el("rw-rate").value) || 0;
		this.$("#rw-total").text(this.inr(q * r));
		if (this.W && !this.W.loading) this.W.dirty = true;
	}
	onStart() {
		if (this.W.term) this.setTerm(this.W.term);
	}
	setTerm(m) {
		const s = this.wval("start_date");
		if (!s) return this.toast(__("Pick a start date first"), "orange");
		this.W.term = m;
		this.W.ctrls.end_date.set_value(frappe.datetime.add_days(frappe.datetime.add_months(s, m), -1));
		this.$("#rw-term button").each((i, b) => $(b).toggleClass("rn-on", Number($(b).data("m")) === m));
	}
	// ---- contacts step (opp_list_v3 Contacts UI)
	renderContacts() {
		const $wrap = this.$("#rw-contacts").empty();
		if (!this.meta.has_contacts) {
			$wrap.html(`<div class="rw-hint">${__("Renewal List has no Renewal Contacts table, so contacts are skipped.")}</div>`);
			return;
		}
		const contacts = (this.W && this.W.contacts ? this.W.contacts : []).filter((c) => c.contact);
		const $card = $(`
			<div class="rw-ct-card" style="border:1px solid var(--rn-border);border-radius:12px;padding:14px 16px;background:#fff;">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;">
					<div style="display:flex;align-items:center;gap:6px;">
						<b style="font-size:14px;color:var(--rn-ink);">${__("Contacts")}</b>
						<span style="font-size:11px;font-weight:700;background:#e2e8f0;color:#475569;border-radius:999px;padding:1px 7px;">${contacts.length}</span>
					</div>
					<button type="button" class="rn-btn rn-btn-ghost" id="rw-add-contact-btn" style="height:28px;font-size:12px;padding:0 10px;">+ ${__("Add Contact")}</button>
				</div>
				<div id="rw-ct-list" style="display:flex;flex-direction:column;gap:8px;"></div>
			</div>`);
		$wrap.append($card);
		$card.find("#rw-add-contact-btn").on("click", (e) => {
			e.preventDefault();
			this.addContact();
		});

		const $list = $card.find("#rw-ct-list");
		if (!contacts.length) {
			$list.html(`
				<div class="rd-empty">
					<div>${__("No contacts linked")}</div>
					<button type="button" class="rn-btn rn-btn-ghost" id="rw-add-contact-empty-btn" style="margin-top:8px;height:28px;font-size:12px;padding:0 10px;">+ ${__("Add Contact")}</button>
				</div>`);
			$list.find("#rw-add-contact-empty-btn").on("click", (e) => {
				e.preventDefault();
				this.addContact();
			});
			return;
		}

		$list.html(this.renderContactRowsHtml(contacts, true));
		$list.find(".rd-ct-poc-btn").on("click", (e) => {
			e.preventDefault();
			this.setPoc(Number($(e.currentTarget).data("ci")));
		});
		$list.find(".rd-ct-del-btn").on("click", (e) => {
			e.preventDefault();
			this.delContact(Number($(e.currentTarget).data("ci")));
		});
		$list.find(".rd-ct-copy").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const txt = String($(e.currentTarget).data("copy") || "").trim();
			if (txt) frappe.utils.copy_to_clipboard(txt);
		});
	}
	setPoc(i) {
		this.W.contacts.forEach((c, j) => { c.poc = j === i ? 1 : 0; });
		this.W.dirty = true;
		this.renderContacts();
	}
	delContact(i) {
		const target = this.W.contacts[i];
		if (!target) return;
		const label = target.full_name || target.contact || __("this contact");
		frappe.confirm(__("Remove contact <b>{0}</b> from this renewal?", [this.esc(label)]), () => {
			const wasPoc = this.W.contacts[i].poc;
			this.W.contacts.splice(i, 1);
			if (wasPoc && this.W.contacts[0]) this.W.contacts[0].poc = 1;
			this.W.dirty = true;
			this.renderContacts();
		});
	}
	addContact() {
		const cust = this.wval("customer_name");
		this.openContactPicker({
			customer: cust,
			currentContacts: this.W.contacts || [],
			onAdd: (contactRow) => {
				this.W.contacts = (this.W.contacts || []).filter((c) => c.contact);
				this.W.contacts.push(Object.assign({}, contactRow, { poc: this.W.contacts.length === 0 ? 1 : 0 }));
				this.W.dirty = true;
				this.renderContacts();
			},
		});
	}
	// ---- steps
	goStep(n) {
		if (this.W.step === 1 && n !== 1) this.syncCurrentSourceItem();
		this.W.step = n;
		this.$("#rw-steps").html(RN_STEPS.map(([t, s], i) => `
<div class="rw-step ${i < n ? "rw-done" : i === n ? "rw-now" : ""}" onclick="rlPage.jump(${i})">
<div class="rw-n">${i < n ? "✓" : i + 1}</div><div><b>${__(t)}</b><small>${__(s)}</small></div>
</div>`).join(""));
		this.$(".rw-panel").each((i, p) => $(p).toggleClass("rw-on", Number($(p).data("step")) === n));
		this.$("#rw-prev").css("visibility", n === 0 ? "hidden" : "visible");
		const selCount = !this.W.name && this.W.sourceItems.length ? this.getSelectedSourceItems().length : 1;
		this.$("#rw-next").text(
			n === RN_STEPS.length - 1
				? (this.W.name ? __("Save Changes") : (selCount > 1 ? __("Create {0} Renewals", [selCount]) : __("Create Renewal")))
				: __("Next")
		);
		this.$("#rw-stepnote").text(__("Step {0} of {1}", [n + 1, RN_STEPS.length]));
		if (n === 1) this.renderSourceItems();
		if (n === 3) this.renderReview();
	}
	bad(f, isBad) {
		this.$(`[data-ctrl="${f}"]`).toggleClass("rw-bad", isBad);
		return !isBad;
	}
	validate(n) {
		if (n === 0) {
			if (!this.W.source) {
				this.toast(__("Choose where this renewal comes from"), "orange");
				return false;
			}
			let ok = this.bad("customer_name", !this.wval("customer_name"));
			ok = this.bad("renewal_owner", !this.wval("renewal_owner")) && ok;
			if (this.W.source === "Sales Invoice") ok = this.bad("invoice_no", !this.wval("invoice_no")) && ok;
			if (this.W.source === "Lost Opportunity") ok = this.bad("opportunity", !this.wval("opportunity")) && ok;
			if (!ok) this.toast(__("Fill the highlighted fields"), "red");
			return ok;
		}
		if (n === 1) {
			this.syncCurrentSourceItem();
			if (!this.W.name && this.W.sourceItems.length) {
				const selected = this.getSelectedSourceItems();
				if (!selected.length) {
					this.toast(__("Select at least one item to create renewals"), "orange");
					return false;
				}
				for (const it of selected) {
					const s = it.start_date || this.wval("start_date");
					const e = it.end_date || this.wval("end_date");
					if (!it.item_code || !s || !e || e <= s) {
						const badIdx = this.W.sourceItems.indexOf(it);
						if (badIdx >= 0 && badIdx !== this.W.sourceItemIdx) {
							this.applySourceItem(badIdx, true);
						}
						this.bad("item_code", !it.item_code);
						this.bad("start_date", !s);
						this.bad("end_date", !e || (s && e <= s));
						this.toast(s && e && e <= s ? __("End Date must be after Start Date for {0}", [it.item_name || it.item_code || __("item")]) : __("Fill the highlighted fields"), "red");
						return false;
					}
				}
				return true;
			}
			const s = this.wval("start_date");
			const e = this.wval("end_date");
			let ok = this.bad("item_code", !this.wval("item_code"));
			ok = this.bad("start_date", !s) && ok;
			ok = this.bad("end_date", !e || (s && e <= s)) && ok;
			if (!ok) this.toast(s && e && e <= s ? __("End Date must be after Start Date") : __("Fill the highlighted fields"), "red");
			return ok;
		}
		if (n === 2 && this.meta.has_contacts && !this.W.contacts.some((c) => c.contact)) {
			this.toast(__("Pick at least one contact"), "orange");
			return false;
		}
		return true;
	}
	async ensureSourceReady() {
		if (!this.W) return;
		if (this.W.sourcePromise) {
			await this.W.sourcePromise;
		}
		if (this.W.source === "Lost Opportunity") {
			const opp = this.wval("opportunity");
			if (opp && this.W.lastFetchedSource !== `Opportunity:${opp}`) {
				await this.fetchSource("Opportunity", opp);
			}
		} else if (this.W.source === "Sales Invoice") {
			const inv = this.wval("invoice_no");
			if (inv && this.W.lastFetchedSource !== `Sales Invoice:${inv}`) {
				await this.fetchSource("Sales Invoice", inv);
			}
		}
	}
	async step(d) {
		if (d > 0 && this.W.step === 0) await this.ensureSourceReady();
		if (d > 0 && !this.validate(this.W.step)) return;
		if (d > 0 && this.W.step === RN_STEPS.length - 1) return this.save();
		this.goStep(Math.max(0, Math.min(RN_STEPS.length - 1, this.W.step + d)));
	}
	async jump(i) {
		if (i <= this.W.step) return this.goStep(i);
		if (this.W.step === 0) await this.ensureSourceReady();
		for (let s = this.W.step; s < i; s++) {
			if (!this.validate(s)) return this.goStep(s);
		}
		this.goStep(i);
	}
	formData() {
		const qty = Number(this.el("rw-qty").value) || 0;
		const rate = Number(this.el("rw-rate").value) || 0;
		const src = this.W.source;
		return {
			name: this.W.name,
			customer_name: this.wval("customer_name"),
			renewal_owner: this.wval("renewal_owner"),
			status: this.wval("status"),
			source: src,
			invoice_no: src === "Sales Invoice" ? this.wval("invoice_no") : "",
			opportunity: src === "Lost Opportunity" ? this.wval("opportunity") : "",
			competitor: src === "Manual" ? this.wval("competitor") : "",
			product_name: this.wval("product_name"),
			start_date: this.wval("start_date"),
			end_date: this.wval("end_date"),
			item: { item_code: this.wval("item_code"), qty, rate, brand: this.el("rw-brand").value || "" },
			contacts: this.W.contacts.filter((c) => c.contact),
		};
	}
	formPayloads() {
		this.syncCurrentSourceItem();
		const base = this.formData();
		if (!this.W.name && this.W.sourceItems.length) {
			const selected = this.getSelectedSourceItems();
			if (selected.length) {
				return selected.map((it) => ({
					name: null,
					customer_name: base.customer_name,
					renewal_owner: base.renewal_owner,
					status: base.status,
					source: base.source,
					invoice_no: base.invoice_no,
					opportunity: base.opportunity,
					competitor: base.competitor,
					product_name: (it.item_name || "").trim() || it.item_code,
					start_date: it.start_date || base.start_date,
					end_date: it.end_date || base.end_date,
					item: {
						item_code: it.item_code,
						qty: flt(it.qty) || 1,
						rate: flt(it.rate) || 0,
						brand: it.brand || "",
						invoice_no: base.invoice_no,
					},
					contacts: base.contacts,
				}));
			}
		}
		return [base];
	}
	renderReview() {
		const payloads = this.formPayloads();
		const f = payloads[0];
		const row = (l, v) => `<div class="rd-kv-row"><span>${l}</span><span>${v || "—"}</span></div>`;
		const ref = f.invoice_no || f.opportunity;
		const itemsCard = payloads.length > 1
			? `<div class="rw-rcard" style="grid-column:1/-1;"><h4>${__("Separate Renewals to Create")} (${payloads.length}) <span onclick="rlPage.jump(1)">${__("Edit")}</span></h4>
${payloads.map((p, idx) => row(
	`${idx + 1}. <span class="rn-mono">${this.esc(p.item.item_code)}</span> · ${this.esc(p.product_name)}`,
	`${p.item.qty} × ${this.inr(p.item.rate)} = <b style="color:var(--rn-accent-dark);">${this.inr(p.item.qty * p.item.rate)}</b> · ${this.fmtDate(p.start_date)} – ${this.fmtDate(p.end_date)}`
)).join("")}
</div>`
			: `<div class="rw-rcard"><h4>${__("Item & Term")} <span onclick="rlPage.jump(1)">${__("Edit")}</span></h4>
${row(__("Item"), `<span class="rn-mono">${this.esc(f.item.item_code)}</span>`)}
${row(__("Product"), this.esc(f.product_name))}
${row(__("Brand"), f.item.brand ? `<span class="rn-brand">${this.esc(f.item.brand)}</span>` : "")}
${row(__("Qty × Rate"), `${f.item.qty} × ${this.inr(f.item.rate)}`)}
${row(__("Total"), `<b style="color:var(--rn-accent-dark);">${this.inr(f.item.qty * f.item.rate)}</b>`)}
${row(__("Term"), `${this.fmtDate(f.start_date)} – ${this.fmtDate(f.end_date)}`)}
</div>`;
		this.$("#rw-review").html(`
<div class="rw-rcard"${payloads.length > 1 ? ' style="grid-column:1/-1;"' : ""}><h4>${__("Customer & Source")} <span onclick="rlPage.jump(0)">${__("Edit")}</span></h4>
${row(__("Customer"), this.esc(f.customer_name))}
${row(__("Source"), this.esc(f.source))}
${ref ? row(__("Reference"), `<span class="rn-mono">${this.esc(ref)}</span>`) : ""}
${f.competitor ? row(__("Competitor"), this.esc(f.competitor)) : ""}
${row(__("Owner"), this.esc(f.renewal_owner))}
${row(__("Status"), this.badge(f.status))}
</div>
${itemsCard}
${this.meta.has_contacts ? `<div class="rw-rcard" style="grid-column:1/-1;"><h4>${__("Contacts")} <span onclick="rlPage.jump(2)">${__("Edit")}</span></h4>
${f.contacts.map((c) => row(`${this.esc(c.full_name || c.contact)}${c.poc ? ' <span class="rd-poc-tag">POC</span>' : ""}`,
			[c.designation, c.mobile_no, c.email_id].filter(Boolean).map((x) => this.esc(x)).join(" · "))).join("")}
</div>` : ""}`);
	}
	save() {
		const $btn = this.$("#rw-next").prop("disabled", true);
		const isEdit = !!this.W.name;
		const payloads = this.formPayloads();
		if (!isEdit && payloads.length > 1) {
			this.call("save_renewals", { items: payloads }).then((names) => {
				names = Array.isArray(names) ? names : [names];
				this.toast(__("Created {0} separate renewals: {1}", [names.length, names.join(", ")]));
				this.W.dirty = false;
				this.listDirty = true;
				this.detail = null;
				if (names.length === 1 && names[0]) this.openDetail(names[0]);
				else this.back();
			}).finally(() => $btn.prop("disabled", false));
			return;
		}
		this.call("save_renewal", { data: payloads[0] }).then((name) => {
			this.toast(isEdit ? __("{0} updated", [name]) : __("{0} created", [name]));
			this.W.dirty = false;
			this.listDirty = true;
			this.detail = null;
			this.openDetail(name);
		}).finally(() => $btn.prop("disabled", false));
	}
	discard() {
		const leave = () => {
			const name = this.W && this.W.name;
			if (this.W) this.W.dirty = false;
			if (name) this.openDetail(name);
			else this.back();
		};
		if (!this.W || !this.W.dirty) return leave();
		frappe.confirm(__("Discard unsaved changes?"), leave);
	}
	// ======================================================================
	// Sidebar
	// ======================================================================
	setActiveSidebar() {
		const baseRoute = frappe.get_route()[0];
		$(".side-nav-link").removeClass("active-menu");
		$(".side-nav-item").removeClass("active-menu-item");
		$(".menu-parent").removeClass("active");
		$(".side-nav-link[data-page]").each(function () {
			const linkPage = $(this).data("page");
			if (!linkPage || linkPage !== baseRoute) return;
			$(this).addClass("active-menu");
			$(this).closest(".side-nav-item").addClass("active-menu-item");
			const $parent = $(this).closest(".menu-parent");
			if ($parent.length) {
				$parent.addClass("active");
				$parent.closest(".sub-menu").each((idx, el) => {
					const $ancestor = $(el).closest(".menu-parent");
					if ($ancestor.length) $ancestor.addClass("active");
				});
			}
		});
		if (window.syncSupportSidebarArrows) window.syncSupportSidebarArrows();
	}
}
window.RenewalListPage = renewalsv3page;
