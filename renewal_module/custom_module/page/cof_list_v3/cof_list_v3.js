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

frappe.pages['cof-list-v3'].on_page_load = function (wrapper) {
	frappe.cof_list_v3_page = new coflistv3page(wrapper);
};

let coflistv3RouterBound = false;
function bindcoflistv3RouterHandler() {
	if (coflistv3RouterBound) return;
	coflistv3RouterBound = true;
	if (frappe.router && frappe.router.on) {
		frappe.router.on("change", () => {
			const route = frappe.get_route();
			if (route && route[0] === "cof-list-v3" && frappe.cof_list_v3_page) {
				frappe.cof_list_v3_page.setActiveSidebar();
				const $content = $("#support-page-content");
				if ($content.find("#cofv3-list-wrap").length) {
					frappe.cof_list_v3_page.$content = $content;
					frappe.cof_list_v3_page.load();
				}
			}
		});
	}

	$(window).off("popstate.cofv3FilterSync").on("popstate.cofv3FilterSync", () => {
		const route = (frappe.get_route && frappe.get_route()) || [];
		if (route[0] === "cof-list-v3" && (!route[1] || route[1] === "list")) {
			if (frappe.cof_list_v3_page) {
				frappe.cof_list_v3_page.applyUrlFilters().then(() => {
					frappe.cof_list_v3_page.fetchAndRender();
				});
			}
		}
	});
}

frappe.pages['cof-list-v3'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "cof-list-v3");
	ensurecoflistv3Assets();
	bindcoflistv3ModalCloseHandlers();
	bindcoflistv3RouterHandler();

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
			if (!frappe.cof_list_v3_page || frappe.cof_list_v3_page.wrapper !== pageWrapper) {
				frappe.cof_list_v3_page = new coflistv3page(pageWrapper);
			}
			frappe.cof_list_v3_page.render();
		});
	});
};

function ensurecoflistv3Assets() {
	if (!document.querySelector('link[data-cof-list-v3-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap";
		link.setAttribute("data-cof-list-v3-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-cof-list-v3-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-cof-list-v3-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let coflistv3ModalCloseHandlersBound = false;

function bindcoflistv3ModalCloseHandlers() {
	if (coflistv3ModalCloseHandlersBound) return;
	coflistv3ModalCloseHandlersBound = true;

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
		.off("click.coflistv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.coflistv3ModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

const COFV3_CUST_PALETTE = [
	["#2f4de0", "#ffffff"],
	["#0f766e", "#ffffff"],
	["#c2410c", "#ffffff"],
	["#7c3aed", "#ffffff"],
	["#be185d", "#ffffff"],
	["#0284c7", "#ffffff"]
];

class coflistv3page {
	constructor(wrapper) {
		this.wrapper = wrapper;
		frappe.cof_list_v3_page = this;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});

		this.PAL = [
			['#e8edff', '#2f4de0'],
			['#d9f7ea', '#047857'],
			['#fff0e2', '#c2410c'],
			['#fce7f3', '#be185d'],
			['#f3e8ff', '#6d28d9'],
			['#e0f2fe', '#0369a1']
		];

		this.STC = {
			'Draft': ['#eef0f5', '#4b5270'],
			'Waiting For Approval': ['#fff1d6', '#92400e'],
			'Approved': ['#d9f7ea', '#065f46'],
			'Rejected': ['#ffe0e3', '#9f1239'],
			'Pending Client Input': ['#e8edff', '#2f4de0'],
			'Waiting For Payment': ['#e6f6f4', '#0f766e'],
			'Pending Sales Order': ['#e8edff', '#2f4de0'],
			'Pending Purchase Order': ['#fce7f3', '#be185d'],
			'Pending Inward Material': ['#e0f2fe', '#0369a1'],
			'Pending Customer Invoice': ['#fff0e2', '#c2410c'],
			'Closed': ['#e5e7eb', '#374151']
		};

		this.STS = {
			'Not due': '#c3c9de',
			'Advance pending': '#f59e0b',
			'Advance received': '#2f4de0',
			'Fully paid': '#10b981'
		};

		// Saved filters are loaded from Frappe's List Filter DocType
		this.savedFilters = null;

		this.state = {
			stage: 'All',
			ids: [],
			custs: [],
			sort: { k: 'modified', d: -1 },
			page: 1,
			per: 20,
			sel: {},
			dd: null,
			ddQ: '',
			adv: [['Customer Order Form', 'grand_total', '>=', '500000', 'grand_total']],
			advApplied: [],
			svName: '',
			active: null,
			activeSig: null,
			saved: []
		};

		this.data = {
			rows: [],
			total: 0,
			total_all: 0,
			kpis: {},
			stage_counts: {},
			id_opts: [],
			cust_opts: []
		};
	}

	col(s) {
		let h = 0;
		s = String(s || '');
		for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997;
		return this.PAL[Math.abs(h) % this.PAL.length];
	}

	ini(s) {
		return String(s || '?').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
	}

	inr(n) {
		return '₹' + Number(n || 0).toLocaleString('en-IN');
	}

	short(n) {
		n = Number(n || 0);
		if (n >= 1e7) return '₹' + (n / 1e7).toFixed(2) + ' Cr';
		if (n >= 1e5) return '₹' + (n / 1e5).toFixed(1) + 'L';
		return this.inr(n);
	}

	fd(iso) {
		if (!iso) return '—';
		const d = new Date(iso);
		return isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
	}

	days(iso) {
		if (!iso) return 0;
		const t = new Date();
		const d = new Date(iso);
		return Math.max(0, Math.round((t - d) / 86400000));
	}

	/* ------------------------------------------------------------------
	   Item description (rich text) – shared by new form & detail view
	   ------------------------------------------------------------------ */
	cofPlain(html) {
		return $("<div>").html(String(html || "")).text().replace(/\s+/g, " ").trim();
	}

	cofDescBtn(i, html, attr) {
		const has = !!this.cofPlain(html) || /<(table|img)\b/i.test(String(html || ""));
		return `<button type="button" class="cofv3-desc-btn ${has ? "has" : ""}" ${attr}="${i}" title="${has ? __("View / edit description") : __("Add description")}" aria-label="${__("Description")}">
			<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path><path d="M9 13h6M9 17h4"></path></svg>
		</button>`;
	}

	/**
	 * opts: { itemName, itemCode, html, editable, sub, onSave(html) -> Promise|void }
	 */
	openCofDescModal(opts) {
		const esc = frappe.utils.escape_html;
		$("#cofv3-desc-ov").remove();
		const editable = !!opts.editable;
		const $ov = $(`
			<div id="cofv3-desc-ov" class="cofv3-desc-ov">
				<div class="cofv3-desc-dlg" role="dialog" aria-label="${__("Item description")}">
					<div class="hd">
						<span class="ico"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"></path><path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path><path d="M9 13h6M9 17h4"></path></svg></span>
						<div style="flex-grow:1;min-width:0">
							<div class="ttl">${__("Item description")}</div>
							<div class="nm"><b>${esc(opts.itemName || "")}</b>${opts.itemCode && opts.itemCode !== opts.itemName ? ` <span style="color:#8a90ad">(${esc(opts.itemCode)})</span>` : ""}</div>
						</div>
						<button type="button" class="x" data-act="close" aria-label="${__("Close")}">×</button>
					</div>
					<div class="bd">
						<div class="lbl">${__("DESCRIPTION")} <span>· ${esc(opts.sub || __("carried to the sales order and invoice"))}</span></div>
						<div class="rm-rte"><div class="cofv3-desc-editor"></div></div>
						<div class="meta">
							${editable && opts.itemCode ? `<button type="button" class="reset" data-act="reset">${__("Reset to item master description")}</button>` : "<span></span>"}
							<span class="cnt"></span>
						</div>
					</div>
					<div class="ft">
						<button type="button" class="c" data-act="close">${editable ? __("Cancel") : __("Close")}</button>
						${editable ? `<button type="button" class="s" data-act="save">${__("Save description")}</button>` : ""}
					</div>
				</div>
			</div>`).appendTo("body");

		const setCount = (txt) => $ov.find(".cnt").text(`${txt.length} ${__("characters")}`);
		const editor = rmMountDescEditor($ov.find(".cofv3-desc-editor"), opts.html || "", {
			readOnly: !editable,
			placeholder: editable ? __("Item description…") : __("No description set"),
			onChange: (html, txt) => setCount(txt),
		});
		setCount(editor.text());
		editor.focus();

		const close = () => { $ov.remove(); $(document).off("keydown.cofv3desc"); };
		$(document).on("keydown.cofv3desc", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", "[data-act]", async (e) => {
			const act = $(e.currentTarget).data("act");
			if (act === "close") return close();
			if (act === "reset" && opts.itemCode) {
				const res = await frappe.db.get_value("Item", opts.itemCode, "description");
				editor.set((res && res.message && res.message.description) || opts.itemName || "");
				setCount(editor.text());
			}
			if (act === "save") {
				const $btn = $(e.currentTarget).prop("disabled", true).text(__("Saving…"));
				try {
					await (opts.onSave && opts.onSave(editor.get()));
					close();
				} catch (err) {
					console.error("Save description failed:", err);
					$btn.prop("disabled", false).text(__("Save description"));
				}
			}
		});
	}

	canWrite(doc) {
		doc = doc || (this.detailData && this.detailData.doc) || {};
		if (doc._can_write !== undefined) return Boolean(doc._can_write);
		if (frappe.session.user === "Administrator" || (frappe.user_roles || []).includes("System Manager")) return true;
		if (doc.owner && doc.owner === frappe.session.user) return true;
		return false;
	}

	canShare(doc) {
		doc = doc || (this.detailData && this.detailData.doc) || {};
		if (doc._can_share !== undefined) return Boolean(doc._can_share);
		if (frappe.session.user === "Administrator" || (frappe.user_roles || []).includes("System Manager")) return true;
		if (doc.owner && doc.owner === frappe.session.user) return true;
		return false;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			if ($content.find("#cofv3-list-wrap").length) {
				this.$content = $content;
				this.setActiveSidebar();
				this.load();
				return;
			}
			$content.empty().append(frappe.render_template("cof_list_v3", {}));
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
		const $root = this.$content ? this.$content.find(".cofv3-container") : $(".cofv3-container");
		if (!$root.length) return;

		const updateSize = (w) => {
			const width = w || $root.width() || $(window).width() || 1200;
			let mode = "desktop";
			if (width < 768) {
				mode = "mobile";
			} else if (width < 1200) {
				mode = "tablet";
			} else if (width >= 1600) {
				mode = "wide";
			}
			$root.attr("data-win-mode", mode);
			$root.toggleClass("cofv3-win-mobile", mode === "mobile");
			$root.toggleClass("cofv3-win-tablet", mode === "tablet");
			$root.toggleClass("cofv3-win-desktop", mode === "desktop");
			$root.toggleClass("cofv3-win-wide", mode === "wide");

			const $listWrap = this.$content ? this.$content.find("#cofv3-list-wrap") : $("#cofv3-list-wrap");
			if ($listWrap.length) {
				$listWrap.attr("data-win-mode", mode);
				$listWrap.toggleClass("cofv3-win-mobile", mode === "mobile");
				$listWrap.toggleClass("cofv3-win-tablet", mode === "tablet");
				$listWrap.toggleClass("cofv3-win-desktop", mode === "desktop");
				$listWrap.toggleClass("cofv3-win-wide", mode === "wide");
			}

			const $detailWrap = this.$content ? this.$content.find("#cofv3-detail-wrap") : $("#cofv3-detail-wrap");
			if ($detailWrap.length) {
				$detailWrap.attr("data-win-mode", mode);
				$detailWrap.toggleClass("cofv3-win-mobile", mode === "mobile");
				$detailWrap.toggleClass("cofv3-win-tablet", mode === "tablet");
				$detailWrap.toggleClass("cofv3-win-desktop", mode === "desktop");
				$detailWrap.toggleClass("cofv3-win-wide", mode === "wide");
			}

			const $newWrap = this.$content ? this.$content.find("#cofv3-new-wrap") : $("#cofv3-new-wrap");
			if ($newWrap.length) {
				$newWrap.attr("data-win-mode", mode);
				$newWrap.toggleClass("cofv3-win-mobile", mode === "mobile");
				$newWrap.toggleClass("cofv3-win-tablet", mode === "tablet");
				$newWrap.toggleClass("cofv3-win-desktop", mode === "desktop");
				$newWrap.toggleClass("cofv3-win-wide", mode === "wide");
			}

			$("body").attr("data-cofv3-win-mode", mode);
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

		$(window).off("resize.cofv3win").on("resize.cofv3win", () => updateSize());
		updateSize();
	}

	getCOFName() {
		const r = frappe.get_route();
		if (r && r[0] === "cof-list-v3" && r[1]) {
			return decodeURIComponent(r[1]);
		}
		return null;
	}

	saveCurrentFiltersToStorage() {
		try {
			const qs = window.location.search || "";
			if (qs) {
				localStorage.setItem("cof_list_v3_last_filters", qs);
			}
		} catch (err) {
			console.warn("Failed to save cof list v3 filters before navigation:", err);
		}
	}

	updateUrlWithFilters() {
		try {
			const route = (frappe.get_route && frappe.get_route()) || [];
			if (route[0] !== "cof-list-v3" || (route[1] && route[1] !== "list")) {
				return;
			}
			const S = this.state;
			if (!S) return;
			const newUrl = new URL(window.location.href);

			if (S.ids && S.ids.length) {
				newUrl.searchParams.set("id", S.ids.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("id");
			}

			if (S.custs && S.custs.length) {
				newUrl.searchParams.set("customer", S.custs.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("customer");
			}

			if (S.stage && S.stage !== "All") {
				newUrl.searchParams.set("stage", S.stage);
			} else {
				newUrl.searchParams.delete("stage");
			}

			if (S.sort && S.sort.k && S.sort.k !== "modified") {
				newUrl.searchParams.set("sort", S.sort.k);
				newUrl.searchParams.set("dir", S.sort.d === 1 ? "asc" : "desc");
			} else if (S.sort && S.sort.d === 1) {
				newUrl.searchParams.set("dir", "asc");
			} else {
				newUrl.searchParams.delete("sort");
				newUrl.searchParams.delete("dir");
			}

			if (S.advApplied && S.advApplied.length) {
				const standardAdvFilters = S.advApplied.map(c => {
					if (c.length >= 4) return [c[0] || "Customer Order Form", c[1], c[2], c[3]];
					return ["Customer Order Form", c[0], c[1], c[2]];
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
			const savedQs = localStorage.getItem("cof_list_v3_last_filters") || "";
			if (savedQs) {
				window.history.replaceState({}, "", window.location.pathname + savedQs);
				localStorage.removeItem("cof_list_v3_last_filters");
			}
		}

		const params = new URLSearchParams(window.location.search);
		const hasFilterParams = params.has("filters") || params.has("customer") || params.has("party_name") || params.has("customer_name") || params.has("id") || params.has("name") || params.has("stage") || params.has("status") || params.has("sort") || params.has("dir");

		const S = this.state;
		if (!S) return;

		if (hasFilterParams) {
			S.ids = [];
			S.custs = [];
			S.stage = "All";
			S.advApplied = [];
			S.page = 1;

			// Direct params: id / name
			const idRaw = params.get("id") || params.get("name") || "";
			if (idRaw) {
				S.ids = idRaw.split(",").map(i => {
					try { return decodeURIComponent(i.trim()); } catch (e) { return i.trim(); }
				}).filter(Boolean);
			}

			// Direct params: customer / party_name / customer_name
			const customerRaw = params.get("customer") || params.get("party_name") || params.get("customer_name") || "";
			if (customerRaw) {
				S.custs = customerRaw.split(",").map(c => {
					try { return decodeURIComponent(c.trim()); } catch (e) { return c.trim(); }
				}).filter(Boolean);
			}

			// Direct params: stage / status
			const stageRaw = params.get("stage") || params.get("status") || "";
			if (stageRaw) {
				try { S.stage = decodeURIComponent(stageRaw).trim() || "All"; } catch (e) { S.stage = stageRaw.trim() || "All"; }
			}

			// Direct params: sort and dir
			const sortRaw = params.get("sort") || "";
			if (sortRaw) S.sort.k = sortRaw.trim();
			const dirRaw = params.get("dir") || "";
			if (dirRaw === "asc") S.sort.d = 1;
			else if (dirRaw === "desc") S.sort.d = -1;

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
					const getFieldMeta = (dt, fn) => {
						return (fields || []).find(f => (f.doctype === dt && f.fieldname === fn) || f.fieldname === fn || f.key === fn);
					};

					parsed.forEach(c => {
						if (!c) return;
						let dt = "Customer Order Form", fn = "", op = "=", val = "";
						if (Array.isArray(c)) {
							if (c.length >= 4) {
								dt = c[0] || "Customer Order Form";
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
							dt = c.doctype || "Customer Order Form";
							fn = c.fieldname || "";
							op = c.operator || "=";
							val = c.value;
						}

						if (!fn) return;
						const opLower = String(op).toLowerCase().trim();
						let cleanVal = val;
						if (typeof cleanVal === "string") cleanVal = cleanVal.trim();

						if ((fn === "customer" || fn === "party_name" || fn === "customer_name") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach(item => {
								const s = String(item || "").trim();
								if (s && !S.custs.includes(s)) S.custs.push(s);
							});
						} else if ((fn === "name" || fn === "id") && (opLower === "=" || opLower === "in" || opLower === "equals" || opLower === "==")) {
							const arr = Array.isArray(cleanVal) ? cleanVal : [cleanVal];
							arr.forEach(item => {
								const s = String(item || "").trim();
								if (s && !S.ids.includes(s)) S.ids.push(s);
							});
						} else if ((fn === "workflow_state" || fn === "stage") && (opLower === "=" || opLower === "equals" || opLower === "==")) {
							S.stage = String(cleanVal || "").trim() || "All";
						} else {
							const fMeta = getFieldMeta(dt, fn);
							const key = fMeta ? fMeta.key : (dt && dt !== "Customer Order Form" ? `${dt}:${fn}` : fn);
							const exists = S.advApplied.some(a => (a[0] === dt || (!a[0] && dt === "Customer Order Form")) && a[1] === fn && a[2] === op && a[3] == cleanVal);
							if (!exists) {
								S.advApplied.push([dt || "Customer Order Form", fn, op, cleanVal, key]);
							}
						}
					});
				}
			}

			this.updateUrlWithFilters();
		}
	}

	async load(nameOverride) {
		if (this.updateResponsiveMode) this.updateResponsiveMode();
		const name = nameOverride || this.getCOFName() || "list";

		if (!this.$content || !this.$content.length || !this.$content.find("#cofv3-list-wrap").length) {
			this.$content = $("#support-page-content");
		}
		if (!this.$content || !this.$content.length) return;

		// Deduplicate immediate repeat calls for the same route (e.g. from simultaneous router and on_page_show events)
		const routeKey = name + (window.location.search || "");
		const now = Date.now();
		if (this._lastLoadedRoute === routeKey && (now - (this._lastLoadTime || 0)) < 300) {
			return;
		}
		this._lastLoadedRoute = routeKey;
		this._lastLoadTime = now;

		if (name === "list") {
			this.$content.find("#cofv3-detail-wrap").hide().empty();
			this.$content.find("#cofv3-new-wrap").hide().empty();
			this.$content.find("#cofv3-list-wrap").show();
			await this.applyUrlFilters();
			this.fetchAndRender();
			return;
		}

		if (name === "new") {
			this.$content.find("#cofv3-list-wrap").hide();
			this.$content.find("#cofv3-detail-wrap").hide().empty();
			this.$content.find("#cofv3-new-wrap").show();
			await this.renderNewForm();
			return;
		}

		this.$content.find("#cofv3-list-wrap").hide();
		this.$content.find("#cofv3-new-wrap").hide().empty();
		this.$content.find("#cofv3-detail-wrap").show();
		this.renderDetail(name);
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

	bindGlobalEvents() {
		const me = this;
		const esc = frappe.utils.escape_html;
		const $root = this.$content;

		// New COF button
		$root.find('[data-l="new-cof"]').off("click").on("click", (e) => {
			e.preventDefault();
			me.saveCurrentFiltersToStorage();
			me.promptSelectQuotationForNewCof(false);
		});

		// Refresh List button
		$root.find('[data-act="refresh-list"]').off("click").on("click", async (e) => {
			e.preventDefault();
			const $rBtn = $(e.currentTarget);
			if ($rBtn.hasClass("is-refreshing")) return;
			$rBtn.addClass("is-refreshing");
			try {
				await me.fetchAndRender();
			} finally {
				$rBtn.removeClass("is-refreshing");
			}
		});

		// Outside click to close popovers
		$(document).off("click.cofv3pop").on("click.cofv3pop", (e) => {
			if (!$(e.target).closest(".cofv3-fpop-anchor, .cofv3-popover, .cofv3-f-menu, .cofv3-v-link-menu").length) {
				this.closeDropdowns(true);
			}
		});

		// Header filters trigger buttons
		$root.find('[data-act="open-id"]').off("click").on("click", (e) => {
			e.stopPropagation();
			this.toggleDropdown('id');
		});

		$root.find('[data-act="open-cust"]').off("click").on("click", (e) => {
			e.stopPropagation();
			this.toggleDropdown('cust');
		});

		$root.find('[data-act="open-status"]').off("click").on("click", (e) => {
			e.stopPropagation();
			this.toggleDropdown('status');
		});

		$root.find('[data-act="open-adv"]').off("click").on("click", (e) => {
			e.stopPropagation();
			this.toggleDropdown('adv');
		});

		$root.find('[data-act="open-saved"]').off("click").on("click", (e) => {
			e.stopPropagation();
			this.toggleDropdown('saved');
		});

		// Clear all chips
		$root.off("click.cofv3clr", ".cofv3-chips-clear-all").on("click.cofv3clr", ".cofv3-chips-clear-all", (e) => {
			e.preventDefault();
			this.state.ids = [];
			this.state.custs = [];
			this.state.stage = 'All';
			this.state.advApplied = [];
			this.state.adv = [['Customer Order Form', 'grand_total', '>=', '500000', 'grand_total']];
			this.state.active = null;
			this.state.activeSig = null;
			this.state.page = 1;
			this.fetchAndRender();
		});

		// Single chip removal
		$root.off("click.cofv3chip", "[data-chip-remove]").on("click.cofv3chip", "[data-chip-remove]", (e) => {
			e.preventDefault();
			const type = $(e.currentTarget).data("chip-type");
			const val = $(e.currentTarget).data("chip-val");
			if (type === "id") {
				this.state.ids = this.state.ids.filter(x => x !== String(val));
			} else if (type === "cust") {
				this.state.custs = this.state.custs.filter(x => x !== String(val));
			} else if (type === "stage") {
				this.state.stage = 'All';
			} else if (type === "adv") {
				const idx = parseInt(val, 10);
				this.state.advApplied = this.state.advApplied.filter((_, i) => i !== idx);
			}
			this.state.page = 1;
			this.fetchAndRender();
		});

		// Select all rows checkbox
		$root.off("click.cofv3selall", '[data-act="select-all"]').on("click.cofv3selall", '[data-act="select-all"]', (e) => {
			e.preventDefault();
			const rows = this.data.rows || [];
			const allSelected = rows.length > 0 && rows.every(r => this.state.sel[r.id]);
			rows.forEach(r => {
				this.state.sel[r.id] = !allSelected;
			});
			this.renderTableBody();
		});

		// Select individual row checkbox
		$root.off("click.cofv3selrow", '[data-act="select-row"]').on("click.cofv3selrow", '[data-act="select-row"]', (e) => {
			e.stopPropagation();
			const id = $(e.currentTarget).data("id");
			this.state.sel[id] = !this.state.sel[id];
			this.renderTableBody();
		});

		// Click row opens Customer Order Form Detail View
		$root.off("click.cofv3row", '.cofv3-row').on("click.cofv3row", '.cofv3-row', (e) => {
			if ($(e.target).closest('[data-act="select-row"]').length) return;
			const id = $(e.currentTarget).data("id");
			if (id) {
				this.saveCurrentFiltersToStorage();
				frappe.set_route("cof-list-v3", id);
			}
		});

		// Column sort clicks (Sorts currently visible rows only; only on id, cust, close, value)
		const SORTABLE_COLS = new Set(['id', 'cust', 'close', 'value']);
		$root.off("click.cofv3sort", '[data-sort-col]').on("click.cofv3sort", '[data-sort-col]', (e) => {
			e.preventDefault();
			const col = $(e.currentTarget).data("sort-col");
			if (!SORTABLE_COLS.has(col)) return;

			if (this.state.sort.k === col) {
				this.state.sort.d = this.state.sort.d === 1 ? -1 : 1;
			} else {
				this.state.sort.k = col;
				this.state.sort.d = (col === 'value' || col === 'close') ? -1 : 1;
			}
			this.sortVisibleRows(col, this.state.sort.d);
			this.renderTable();
			this.updateUrlWithFilters();
		});

		// Pagination controls
		$root.off("click.cofv3pg", '[data-page-go]').on("click.cofv3pg", '[data-page-go]', (e) => {
			e.preventDefault();
			const p = parseInt($(e.currentTarget).data("page-go"), 10);
			if (p && p !== this.state.page) {
				this.state.page = p;
				this.fetchAndRender();
			}
		});
	}

	sortVisibleRows(col, dir) {
		if (!this.data || !Array.isArray(this.data.rows) || !this.data.rows.length) return;
		this.data.rows.sort((a, b) => {
			let va = a ? (a[col] !== undefined ? a[col] : a.modified) : '';
			let vb = b ? (b[col] !== undefined ? b[col] : b.modified) : '';
			if (col === 'value') {
				va = parseFloat(va) || 0;
				vb = parseFloat(vb) || 0;
				return (va - vb) * dir;
			}
			if (col === 'close' || col === 'modified') {
				const da = (a && (a.modified || a.close)) ? new Date(a.modified || a.close).getTime() : 0;
				const db = (b && (b.modified || b.close)) ? new Date(b.modified || b.close).getTime() : 0;
				return (da - db) * dir;
			}
			va = String(va || '').trim();
			vb = String(vb || '').trim();
			return va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' }) * dir;
		});
	}

	async fetchAndRender() {
		const S = this.state;
		const $root = this.$content;

		// Convert sort key to backend expected fields
		const sortFieldMap = {
			id: "name",
			cust: "customer_name",
			stage: "workflow_state",
			status: "status",
			value: "grand_total",
			close: "modified",
			modified: "modified",
			owner: "sales_person"
		};
		const sortField = sortFieldMap[S.sort.k] || "modified";
		const sortDir = S.sort.d === 1 ? "asc" : "desc";

		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_cof_list_data",
				args: {
					sort: sortField,
					dir: sortDir,
					page: S.page,
					per: S.per,
					stage: S.stage,
					ids: JSON.stringify(S.ids || []),
					custs: JSON.stringify(S.custs || []),
					adv_filters: JSON.stringify(S.advApplied || [])
				}
			});
			if (res && res.message) {
				this.data = res.message;
				if (S.sort && S.sort.k) {
					this.sortVisibleRows(S.sort.k, S.sort.d);
				}
			}
		} catch (err) {
			console.error("Failed to load Customer Order Form list data:", err);
		}

		this.renderHeader();
		this.renderKPIs();
		this.renderFilterBarButtons();
		this.renderChips();
		this.renderTable();
		this.renderFooter();

		if (S.dd) {
			this.renderDropdownContent(S.dd);
		}

		this.updateUrlWithFilters();
	}

	renderHeader() {
		// Duplicate countText beside title removed as requested
	}

	renderKPIs() {
		const k = this.data.kpis || {};
		const esc = frappe.utils.escape_html;
		const S = this.state;

		const kpiCtx = this.data.kpi_context || "this_month";
		const kpiCtxLabel = this.data.kpi_context_label || "This Month · Nov 2026";

		// Build context badge: icon + label (matching quote-list-v3)
		const ctxIcon = kpiCtx === "this_month"
			? `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
			: `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>`;
		const ctxClass = kpiCtx === "this_month" ? "cofv3-kpi-ctx-month" : "cofv3-kpi-ctx-filtered";

		const kpis = [
			{ val: String(k.appr_count || 0), lbl: 'Waiting For Approval', sub: `${this.short(k.appr_val)} to approve`, bg: '#fff4e6', col: '#c2410c', filter: 'Waiting For Approval' },
			{ val: this.short(k.live_val), lbl: 'Open Order Value', sub: `${k.live_count || 0} COFs · SO pending`, bg: '#eef2ff', col: '#1d2b86', filter: 'Open Order Value' },
			{ val: this.short(k.payp_val), lbl: 'Advance Pending', sub: `${k.payp_count || 0} COFs`, bg: '#fff7ed', col: '#9a3412', filter: 'Advance Pending' },
			{ val: this.short(k.exec_val), lbl: 'In Execution', sub: `${k.exec_count || 0} COFs · SO to invoice`, bg: '#f0f9ff', col: '#0369a1', filter: 'In Execution' },
			{ val: this.short(k.closed_val), lbl: 'Closed', sub: `${k.closed_count || 0} COFs`, bg: '#ecfdf5', col: '#065f46', filter: 'Closed' }
		];

		const html = `
			<div class="cofv3-kpi-ctx-bar">
				<span class="cofv3-kpi-ctx-badge ${ctxClass}">${ctxIcon}${esc(kpiCtxLabel)}</span>
			</div>
			${kpis.map(item => {
				const isActive = S.stage === item.filter;
				return `
					<div class="cofv3-kpi-card ${isActive ? 'is-active active' : ''}" style="background: ${item.bg}" data-kpi-filter="${esc(item.filter)}" title="Click to filter by ${esc(item.lbl)}">
						<div class="cofv3-kpi-val" style="color: ${item.col}">${esc(item.val)}</div>
						<div class="cofv3-kpi-label">${esc(item.lbl)}</div>
						<div class="cofv3-kpi-sub">${esc(item.sub)}</div>
					</div>
				`;
			}).join('')}
		`;

		const $kpis = this.$content.find('[data-l="kpis"]');
		$kpis.html(html);

		$kpis.find('.cofv3-kpi-card').off('click').on('click', (e) => {
			const filter = $(e.currentTarget).data('kpi-filter');
			if (!filter) return;
			S.stage = (S.stage === filter) ? 'All' : filter;
			S.page = 1;
			this.fetchAndRender();
		});
	}

	renderFilterBarButtons() {
		const S = this.state;
		const $fbar = this.$content.find('[data-l="fbar"]');
		const esc = frappe.utils.escape_html;

		// ID Button
		const $idBtn = $fbar.find('[data-act="open-id"]');
		$idBtn.toggleClass("active", S.ids.length > 0 || S.dd === 'id');
		const $idBadge = $fbar.find('[data-badge="id"]');
		if (S.ids.length > 0) {
			$idBadge.text(S.ids.length).show();
		} else {
			$idBadge.hide();
		}

		// Customer Button
		const $custBtn = $fbar.find('[data-act="open-cust"]');
		$custBtn.toggleClass("active", S.custs.length > 0 || S.dd === 'cust');
		const $custBadge = $fbar.find('[data-badge="cust"]');
		if (S.custs.length > 0) {
			$custBadge.text(S.custs.length).show();
		} else {
			$custBadge.hide();
		}

		// Status Button
		const $stBtn = $fbar.find('[data-act="open-status"]');
		$stBtn.toggleClass("active", S.stage !== 'All' || S.dd === 'status');
		const statusText = S.stage === 'All' ? 'Workflow' : `Workflow: ${S.stage}`;
		$fbar.find('[data-label="status"]').text(statusText).attr('title', statusText);

		// Advanced Filter Button
		const $advBtn = $fbar.find('[data-act="open-adv"]');
		$advBtn.toggleClass("active", S.advApplied.length > 0 || S.dd === 'adv');
		const $advBadge = $fbar.find('[data-badge="adv"]');
		if (S.advApplied.length > 0) {
			$advBadge.text(S.advApplied.length).show();
		} else {
			$advBadge.hide();
		}

		// Saved Filters Button
		if (S.active && S.activeSig && JSON.stringify(this.getListFiltersForSave()) !== S.activeSig) {
			S.active = null;
			S.activeSig = null;
		}
		const $svBtn = $fbar.find('[data-act="open-saved"]');
		$svBtn.toggleClass("active", Boolean(S.active) || S.dd === 'saved');
		const savedText = S.active ? S.active : 'Saved filters';
		$fbar.find('[data-label="saved"]').text(savedText).attr('title', savedText);

		// Results text
		const count = this.data.total || 0;
		$fbar.find('[data-l="resultText"]').text(`${count.toLocaleString()} result${count === 1 ? '' : 's'}`);
	}

	renderChips() {
		const S = this.state;
		const chips = [];
		const esc = frappe.utils.escape_html;

		S.ids.forEach(v => {
			chips.push({ type: 'id', val: v, k: 'ID', v });
		});

		S.custs.forEach(v => {
			chips.push({ type: 'cust', val: v, k: 'Customer', v });
		});

		if (S.stage && S.stage !== 'All') {
			chips.push({ type: 'stage', val: S.stage, k: 'Workflow', v: S.stage });
		}

		const fields = this.advFields || [];
		const fmeta = (fn) => fields.find((f) => f.key === fn || f.fieldname === fn || (f.doctype + ":" + f.fieldname) === fn);

		S.advApplied.forEach((c, idx) => {
			let label = "Filter";
			let displayVal = "";
			if (Array.isArray(c)) {
				const key = (typeof c[4] === "string" && c[4]) ? c[4] : ((c[0] && c[0] !== "Customer Order Form") ? `${c[0]}:${c[1]}` : c[1]);
				const f = fmeta(key);
				const fLabel = f ? f.label : (c[1] || "Filter");
				const op = c[2];
				const val = c[3];
				const opL = String(op || "").toLowerCase();
				let vStr = val;
				if (opL === "between") {
					let v0 = Array.isArray(val) ? val[0] : "";
					let v1 = Array.isArray(val) ? val[1] : "";
					if (f && ["Date", "Datetime"].includes(f.fieldtype)) {
						v0 = v0 ? frappe.datetime.str_to_user(v0) : "";
						v1 = v1 ? frappe.datetime.str_to_user(v1) : "";
					} else if (f && f.fieldtype === "Currency") {
						v0 = v0 !== "" ? this.inr(v0) : "";
						v1 = v1 !== "" ? this.inr(v1) : "";
					}
					vStr = `${v0 || "…"} to ${v1 || "…"}`;
				} else if (f && f.fieldtype === "Currency" && val !== "") {
					vStr = this.inr(val);
				} else if (f && ["Date", "Datetime"].includes(f.fieldtype) && !["is", "timespan", "fiscal year"].includes(opL)) {
					vStr = frappe.datetime.str_to_user(val);
				} else if (Array.isArray(val)) {
					vStr = val.filter((x) => x !== null && x !== undefined && x !== "").join(", ");
				}
				label = `${fLabel} ${op}`;
				displayVal = String(vStr === undefined ? "" : vStr);
			} else if (c && typeof c === "object") {
				const f = c.f || "Filter";
				const op = c.op || "=";
				const v = c.v;
				label = `${f} ${op}`;
				displayVal = (f === "Value" || f === "Grand Total") ? this.inr(v) : String(v || "");
			}
			chips.push({ type: 'adv', val: idx, k: label, v: displayVal });
		});

		const $chipsBar = this.$content.find('[data-l="chips"]');
		if (!chips.length) {
			$chipsBar.hide().empty();
			return;
		}

		const html = `
			${chips.map(c => `
				<span class="cofv3-chip">
					<span class="k">${esc(c.k)}</span>
					<span>${esc(c.v)}</span>
					<button class="del" data-chip-remove="1" data-chip-type="${esc(c.type)}" data-chip-val="${esc(c.val)}" aria-label="Remove filter">×</button>
				</span>
			`).join('')}
			<button class="cofv3-chips-clear-all">Clear all</button>
		`;
		$chipsBar.html(html).show();
	}

	renderTable() {
		const esc = frappe.utils.escape_html;
		const S = this.state;
		const rows = this.data.rows || [];
		const allOn = rows.length > 0 && rows.every(r => S.sel[r.id]);

		const COLS = [
			['id', 'ID', 'left'],
			['cust', 'Customer', 'left'],
			['stage', 'Workflow', 'left'],
			['status', 'Payment', 'left'],
			['value', 'Order Value', 'right'],
			['prob', 'Margin', 'left'],
			['close', 'Raised On', 'left'],
			['owner', 'Sales Person', 'left']
		];

		const SORTABLE_COLS = new Set(['id', 'cust', 'close', 'modified', 'value']);

		const headHtml = `
			<div class="cofv3-grid cofv3-table-head">
				<button class="cofv3-ckbox ${allOn ? 'checked' : ''}" data-act="select-all" aria-label="Select all">${allOn ? '✓' : ''}</button>
				${COLS.map(([k, l, a]) => {
					const isSortable = SORTABLE_COLS.has(k);
					if (!isSortable) {
						return `
							<span class="cofv3-th-btn cofv3-th-static" style="justify-content: ${a === 'right' ? 'flex-end' : 'flex-start'}">
								<span>${l}</span>
							</span>
						`;
					}
					const on = S.sort.k === k || (k === 'close' && S.sort.k === 'modified') || (k === 'modified' && S.sort.k === 'close');
					const arrow = on ? (S.sort.d > 0 ? '↑' : '↓') : '↕';
					return `
						<button class="cofv3-th-btn ${on ? 'active' : ''}" data-sort-col="${k}" style="justify-content: ${a === 'right' ? 'flex-end' : 'flex-start'}">
							<span>${l}</span>
							<span class="ar">${arrow}</span>
						</button>
					`;
				}).join('')}
			</div>
			<div class="cofv3-rows-container" data-l="rows-container"></div>
		`;

		this.$content.find('[data-l="table"]').html(headHtml);
		this.renderTableBody();
	}

	renderTableBody() {
		const esc = frappe.utils.escape_html;
		const S = this.state;
		const rows = this.data.rows || [];
		const $body = this.$content.find('[data-l="rows-container"]');

		// Sync select all checkbox
		const allOn = rows.length > 0 && rows.every(r => S.sel[r.id]);
		this.$content.find('[data-act="select-all"]').toggleClass('checked', allOn).text(allOn ? '✓' : '');

		if (!rows.length) {
			$body.html(`<div class="cofv3-empty">No Customer Order Forms match these filters.</div>`);
			return;
		}

		const html = rows.map(r => {
			const on = Boolean(S.sel[r.id]);
			const d = this.days(r.close);
			const done = r.stage === 'Closed';
			const sc = this.STC[r.stage] || this.STC.Draft;
			const pc = this.col(r.cust);
			const oc = this.col(r.owner);
			const prob = parseFloat(r.prob || 0);

			const daysText = done ? 'Closed' : (d === 0 ? 'Today' : `${d} day${d > 1 ? 's' : ''} open`);
			const daysColor = done ? '#8a90ad' : (d > 14 ? '#be123c' : (d > 7 ? '#b45309' : '#6b7190'));

			const probBarColor = prob >= 20 ? '#10b981' : (prob >= 10 ? '#f59e0b' : '#e11d48');
			const probBarWidth = Math.min(100, Math.max(0, prob * 3));

			const statusDotColor = this.STS[r.status] || '#c3c9de';

			return `
				<div class="cofv3-grid cofv3-row ${on ? 'selected' : ''}" data-id="${esc(r.id)}">
					<button class="cofv3-ckbox ${on ? 'checked' : ''}" data-act="select-row" data-id="${esc(r.id)}" aria-label="Select row">${on ? '✓' : ''}</button>
					<b class="cofv3-cell-id" title="${esc(r.id)}">${esc(r.id)}</b>
					<span class="cofv3-cell-cust">
						<span class="cofv3-av" style="background: ${pc[0]}; color: ${pc[1]}">${esc(this.ini(r.cust))}</span>
						<span style="min-width: 0; flex-grow: 1">
							<b class="cofv3-cust-name" title="${esc(r.cust)}">${esc(r.cust)}</b>
							<span class="cofv3-cust-sub" title="${esc(r.sub)}">${esc(r.sub)}</span>
						</span>
					</span>
					<span>
						<span class="cofv3-pill-stage" style="background: ${sc[0]}; color: ${sc[1]}">${esc(r.stage)}</span>
					</span>
					<span class="cofv3-cell-status">
						<span class="cofv3-status-dot" style="background: ${statusDotColor}"></span>
						<span>${esc(r.status)}</span>
					</span>
					<b class="cofv3-cell-val">${esc(this.inr(r.value))}</b>
					<span class="cofv3-cell-prob">
						<span class="cofv3-prob-track">
							<span class="cofv3-prob-bar" style="width: ${probBarWidth}%; background: ${probBarColor}"></span>
						</span>
						<span class="cofv3-prob-num">${prob.toFixed(1)}%</span>
					</span>
					<span class="cofv3-cell-close">
						<span class="cofv3-close-date" title="Modified: ${esc(this.fd(r.modified))}">${esc(this.fd(r.modified || r.close))}</span>
						<span class="cofv3-close-days" style="color: ${daysColor}">${esc(daysText)}</span>
					</span>
					<span class="cofv3-cell-owner">
						<span class="cofv3-oav" style="background: ${oc[0]}; color: ${oc[1]}">${esc(this.ini(r.owner))}</span>
						<span class="cofv3-owner-name" title="${esc(r.owner)}">${esc(r.owner)}</span>
					</span>
				</div>
			`;
		}).join('');

		$body.html(html);
	}

	renderFooter() {
		const total = this.data.total || 0;
		const S = this.state;
		const pages = Math.max(1, Math.ceil(total / S.per));
		const page = Math.min(S.page, pages);

		const from = total ? (page - 1) * S.per + 1 : 0;
		const to = Math.min(page * S.per, total);
		const pageText = total ? `Showing ${from}–${to} of ${total}` : 'Showing 0 of 0';

		const nums = [];
		for (let i = Math.max(1, page - 2); i <= Math.min(pages, page + 2); i++) {
			nums.push(i);
		}

		const html = `
			<span class="cofv3-footer-text">${pageText}</span>
			<span class="cofv3-pg-wrap">
				<button class="cofv3-pg-btn" data-page-go="${page - 1}" ${page <= 1 ? 'disabled' : ''} aria-label="Previous page">‹</button>
				${nums.map(n => `
					<button class="cofv3-pg-btn ${n === page ? 'active' : ''}" data-page-go="${n}">${n}</button>
				`).join('')}
				<button class="cofv3-pg-btn" data-page-go="${page + 1}" ${page >= pages ? 'disabled' : ''} aria-label="Next page">›</button>
			</span>
		`;

		this.$content.find('[data-l="footer"]').html(html);
	}

	/* ========================================================
	   Dropdown Handling & Popover Contents
	   ======================================================== */
	closeDropdowns(applyPending = false) {
		const wasDirty = this._dropdownDirty;
		this._dropdownDirty = false;
		this.state.dd = null;
		this.state.ddQ = '';
		this.$content.find('.cofv3-popover').hide().empty();
		this.renderFilterBarButtons();
		if (applyPending && wasDirty) {
			this.fetchAndRender();
		}
	}

	toggleDropdown(name) {
		if (this.state.dd === name) {
			this.closeDropdowns(true);
		} else {
			this.closeDropdowns(true);
			this.state.dd = name;
			this.state.ddQ = '';
			this.renderDropdownContent(name);
			this.renderFilterBarButtons();
		}
	}

	getListFiltersForSave() {
		const S = this.state;
		const f = [];
		if (S.ids && S.ids.length) f.push(["Customer Order Form", "name", "in", S.ids.slice()]);
		if (S.custs && S.custs.length) f.push(["Customer Order Form", "customer_name", "in", S.custs.slice()]);
		if (S.stage && S.stage !== 'All') f.push(["Customer Order Form", "workflow_state", "=", S.stage]);
		(S.advApplied || []).forEach((c) => {
			if (Array.isArray(c)) {
				if (c.length >= 4) f.push([c[0] || "Customer Order Form", c[1], c[2], c[3]]);
				else f.push(["Customer Order Form", c[0], c[1], c[2]]);
			}
		});
		return f;
	}

	async loadSavedFilters(force) {
		if (this.savedFilters && !force) return this.savedFilters;
		this.savedFilters = await frappe.db.get_list("List Filter", {
			fields: ["name", "filter_name", "filters", "for_user"],
			filters: { reference_doctype: "Customer Order Form" },
			or_filters: [["for_user", "=", frappe.session.user], ["for_user", "is", "not set"]],
			order_by: "filter_name asc",
			limit: 100
		}).catch(() => []);
		this.state.saved = this.savedFilters;
		return this.savedFilters;
	}

	renderDropdownContent(name) {
		const esc = frappe.utils.escape_html;
		const S = this.state;
		const $anchor = this.$content.find(`[data-anchor="${name}"]`);
		const $pop = $anchor.find(`[data-pop="${name}"]`);

		if (name === 'id') {
			const html = `
				<div class="cofv3-pop-search-wrap">
					<input class="cofv3-pop-search-input" data-pop-input="id" placeholder="Search ID, customer, creator, owner" value="${esc(S.ddQ || '')}" autocomplete="off">
				</div>
				<div class="cofv3-pop-list"></div>
				<div class="cofv3-pop-footer">
					<button class="cofv3-pop-btn-clear" data-act="clear-id">Clear</button>
					<button class="cofv3-pop-btn-done" data-act="done-pop">Done</button>
				</div>
			`;
			$pop.html(html).show();
			this.adjustPopupPosition($pop);

			let idSearchTimer = null;
			const doServerSearch = async (query) => {
				try {
					const r = await frappe.call({
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.search_cof_ids",
						args: { txt: (query || "").trim() }
					});
					if (r && r.message && Array.isArray(r.message)) {
						if (!this.data.id_opts) this.data.id_opts = [];
						r.message.forEach((m) => {
							const idStr = String(m.name);
							const existing = this.data.id_opts.find((o) => String(o.id) === idStr);
							const itemObj = {
								id: idStr,
								cust: m.customer_name || m.customer || "",
								sub: m.customer_name || m.customer || "",
								created_by: m.owner_name || m.owner || "",
								owner: m.owner_name || m.owner || "",
							};
							if (!existing) {
								this.data.id_opts.push(itemObj);
							} else {
								Object.assign(existing, itemObj);
							}
						});
					}
				} catch (e) {
					console.warn("Failed to search COF IDs:", e);
				}
				updateIdList();
			};

			const updateIdList = () => {
				const q = (S.ddQ || '').toLowerCase().trim();
				let opts = (this.data.id_opts || []).slice();

				// Ensure all already-picked items are in opts (if matching search or no search query)
				(S.ids || []).forEach((id) => {
					if (!opts.some((o) => String(o.id) === String(id))) {
						const idStr = String(id);
						if (!q || idStr.toLowerCase().includes(q)) {
							opts.push({ id: idStr, cust: "", sub: "", created_by: "", owner: "" });
						}
					}
				});

				if (q) {
					opts = opts.filter(o => {
						const searchStr = (
							String(o.id || '') + ' ' +
							String(o.cust || o.sub || '') + ' ' +
							String(o.created_by || '') + ' ' +
							String(o.owner || '')
						).toLowerCase();
						return searchStr.includes(q);
					});
				}

				// Show SELECTED options first at the top, followed by remaining options in orderwise sequence
				const selectedItems = [];
				const unselectedItems = [];
				opts.forEach((o) => {
					if (S.ids.includes(String(o.id))) {
						selectedItems.push(o);
					} else {
						unselectedItems.push(o);
					}
				});

				const sortFn = (a, b) => (a.id || "").localeCompare(b.id || "", undefined, { numeric: true, sensitivity: "base" });
				selectedItems.sort(sortFn);
				unselectedItems.sort(sortFn);

				const finalOpts = selectedItems.concat(unselectedItems);

				const listHtml = finalOpts.length ? finalOpts.map(o => {
					const checked = S.ids.includes(String(o.id));
					const custName = o.cust || o.sub || '';
					const createdBy = o.created_by || '';
					const ownerName = o.owner || '';
					return `
						<button class="cofv3-pop-opt-btn ${checked ? 'active' : ''}" data-toggle-id="${esc(o.id)}" style="align-items: flex-start; padding: 8px 12px; border-bottom: 1px solid #f1f3f8;">
							<span class="cofv3-ckbox ${checked ? 'checked' : ''}" style="margin-top: 2px;">${checked ? '✓' : ''}</span>
							<span style="min-width: 0; text-align: left; flex-grow: 1; display: flex; flex-direction: column; gap: 2px;">
								<b style="display: block; font-size: 12px; font-weight: 700; color: #2f4de0">${esc(o.id)}</b>
								<span style="display: block; font-size: 11px; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis"><span style="color: #8a90ad; font-weight: 500">Customer: </span>${esc(custName || '—')}</span>
								<span style="display: block; font-size: 11px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis"><span style="color: #8a90ad; font-weight: 500">Created by: </span>${esc(createdBy || '—')}</span>
								<span style="display: block; font-size: 11px; color: #475569; white-space: nowrap; overflow: hidden; text-overflow: ellipsis"><span style="color: #8a90ad; font-weight: 500">Owner: </span>${esc(ownerName || '—')}</span>
							</span>
						</button>
					`;
				}).join('') : `<div style="padding: 16px; text-align: center; color: #8a90ad; font-size: 11px">No matching IDs</div>`;

				$pop.find('.cofv3-pop-list').html(listHtml);
			};

			updateIdList();
			doServerSearch(S.ddQ || "");

			const $inp = $pop.find('[data-pop-input="id"]');
			$inp.focus();

			$inp.off("input").on("input", (e) => {
				S.ddQ = $(e.target).val();
				updateIdList();
				clearTimeout(idSearchTimer);
				idSearchTimer = setTimeout(() => {
					doServerSearch(S.ddQ);
				}, 250);
			});

			$pop.off("click", "[data-toggle-id]").on("click", "[data-toggle-id]", (e) => {
				e.preventDefault();
				e.stopPropagation();
				const id = String($(e.currentTarget).data("toggle-id") || "");
				const idx = S.ids.indexOf(id);
				const on = idx < 0;
				if (on) {
					S.ids.push(id);
				} else {
					S.ids.splice(idx, 1);
				}
				this._dropdownDirty = true;
				S.page = 1;
				$(e.currentTarget).toggleClass("active", on);
				$(e.currentTarget).find(".cofv3-ckbox").toggleClass("checked", on).text(on ? "✓" : "");
				this.renderFilterBarButtons();
			});

			$pop.find('[data-act="clear-id"]').off("click").on("click", () => {
				S.ids = [];
				S.ddQ = '';
				$inp.val('');
				this._dropdownDirty = false;
				S.page = 1;
				updateIdList();
				this.renderFilterBarButtons();
				this.fetchAndRender();
			});

			$pop.find('[data-act="done-pop"]').off("click").on("click", () => {
				this._dropdownDirty = false;
				this.closeDropdowns();
				this.fetchAndRender();
			});

		} else if (name === 'cust') {
			const html = `
				<div class="cofv3-pop-search-wrap">
					<input class="cofv3-pop-search-input" data-pop-input="cust" placeholder="Search customer, manager, territory" value="${esc(S.ddQ || '')}" autocomplete="off">
				</div>
				<div class="cofv3-pop-list"></div>
				<div class="cofv3-pop-footer">
					<button class="cofv3-pop-btn-clear" data-act="clear-cust">Clear</button>
					<button class="cofv3-pop-btn-done" data-act="done-pop">Done</button>
				</div>
			`;
			$pop.html(html).show();
			this.adjustPopupPosition($pop);

			const mergeCustResults = (items) => {
				if (!this.data.cust_opts) this.data.cust_opts = [];
				(items || []).forEach((c) => {
					const cName = c.name || c.value || c.customer_name;
					if (!cName) return;
					const existing = this.data.cust_opts.find((o) => String(o.name) === String(cName) || (c.customer_name && String(o.name) === String(c.customer_name)));
					if (existing) {
						if (c.am && !existing.am) existing.am = c.am;
						if (c.territory && !existing.territory) existing.territory = c.territory;
						if (c.sub && !existing.sub) existing.sub = c.sub;
					} else {
						this.data.cust_opts.push({
							name: String(cName),
							count: 0,
							am: c.am || "",
							territory: c.territory || "",
							sub: c.sub || ""
						});
					}
				});
			};

			let custSearchTimer = null;
			const doServerCustSearch = async (query) => {
				if (!query || !query.trim()) return;
				try {
					const r = await frappe.call({
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.search_customers_v3",
						args: { query: (query || "").trim() }
					});
					if (r && r.message && Array.isArray(r.message)) {
						mergeCustResults(r.message);
					}
				} catch (e) {
					console.warn("Failed to search customers:", e);
				}
				updateCustList();
			};

			const preloadPickedMeta = async () => {
				const missing = (S.custs || []).filter((c) => {
					const existing = (this.data.cust_opts || []).find((o) => String(o.name) === String(c));
					return !existing || (!existing.am && !existing.territory && !existing.sub);
				});
				if (!missing.length) return;
				try {
					const r = await frappe.call({
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.search_customers_v3",
						args: { names: JSON.stringify(missing) }
					});
					if (r && r.message && Array.isArray(r.message)) {
						mergeCustResults(r.message);
						updateCustList();
					}
				} catch (e) { }
			};

			const updateCustList = () => {
				const q = (S.ddQ || '').toLowerCase().trim();
				let opts = (this.data.cust_opts || []).slice();

				// Ensure all already-picked items are in opts (if matching search or no search query)
				(S.custs || []).forEach((c) => {
					if (!opts.some((o) => String(o.name) === String(c))) {
						const cStr = String(c);
						if (!q || cStr.toLowerCase().includes(q)) {
							opts.push({ name: cStr, count: 0, am: "", territory: "", sub: "" });
						}
					}
				});

				if (q) {
					opts = opts.filter(c => {
						const hay = [c.name, c.am, c.territory, c.sub].filter(Boolean).join(" ").toLowerCase();
						return hay.includes(q);
					});
				}

				// Show SELECTED options first at the top, followed by remaining options in orderwise sequence
				const selectedItems = [];
				const unselectedItems = [];
				opts.forEach((o) => {
					if (S.custs.includes(String(o.name))) {
						selectedItems.push(o);
					} else {
						unselectedItems.push(o);
					}
				});

				const sortFn = (a, b) => (a.name || "").localeCompare(b.name || "", undefined, { numeric: true, sensitivity: "base" });
				selectedItems.sort(sortFn);
				unselectedItems.sort(sortFn);

				const finalOpts = selectedItems.concat(unselectedItems);

				const listHtml = finalOpts.length ? finalOpts.map(o => {
					const checked = S.custs.includes(String(o.name));
					const pc = this.col(o.name);
					const subParts = [o.am, o.territory, (o.count ? `${o.count} COF${o.count > 1 ? 's' : ''}` : '')].filter(Boolean);
					const subText = subParts.join(' · ');
					const tipParts = [o.name];
					if (o.am) tipParts.push(`Account Manager: ${o.am}`);
					if (o.territory) tipParts.push(`Territory: ${o.territory}`);
					if (o.count) tipParts.push(`${o.count} COF${o.count > 1 ? 's' : ''}`);
					return `
						<button class="cofv3-pop-opt-btn ${checked ? 'active' : ''}" data-toggle-cust="${esc(o.name)}" title="${esc(tipParts.join(' · '))}">
							<span class="cofv3-ckbox ${checked ? 'checked' : ''}">${checked ? '✓' : ''}</span>
							<span class="cofv3-av" style="width: 26px; height: 26px; font-size: 10px; background: ${pc[0]}; color: ${pc[1]}">${esc(this.ini(o.name))}</span>
							<span style="min-width: 0; text-align: left; flex-grow: 1">
								<b style="display: block; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #161a33">${esc(o.name)}</b>
								${subText ? `<span style="display: block; font-size: 11px; color: #6b7190; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(subText)}</span>` : ''}
							</span>
						</button>
					`;
				}).join('') : `<div style="padding: 16px; text-align: center; color: #8a90ad; font-size: 11px">No matching customers</div>`;

				$pop.find('.cofv3-pop-list').html(listHtml);
			};

			updateCustList();
			preloadPickedMeta();

			const $inp = $pop.find('[data-pop-input="cust"]');
			$inp.focus();

			$inp.off("input").on("input", (e) => {
				S.ddQ = $(e.target).val();
				updateCustList();
				clearTimeout(custSearchTimer);
				custSearchTimer = setTimeout(() => {
					doServerCustSearch(S.ddQ);
				}, 250);
			});

			$pop.off("click", "[data-toggle-cust]").on("click", "[data-toggle-cust]", (e) => {
				e.preventDefault();
				e.stopPropagation();
				const cust = String($(e.currentTarget).data("toggle-cust") || "");
				const idx = S.custs.indexOf(cust);
				const on = idx < 0;
				if (on) {
					S.custs.push(cust);
				} else {
					S.custs.splice(idx, 1);
				}
				this._dropdownDirty = true;
				S.page = 1;
				$(e.currentTarget).toggleClass("active", on);
				$(e.currentTarget).find(".cofv3-ckbox").toggleClass("checked", on).text(on ? "✓" : "");
				this.renderFilterBarButtons();
			});

			$pop.find('[data-act="clear-cust"]').off("click").on("click", () => {
				S.custs = [];
				S.ddQ = '';
				$inp.val('');
				this._dropdownDirty = false;
				S.page = 1;
				updateCustList();
				this.renderFilterBarButtons();
				this.fetchAndRender();
			});

			$pop.find('[data-act="done-pop"]').off("click").on("click", () => {
				this._dropdownDirty = false;
				this.closeDropdowns();
				this.fetchAndRender();
			});

		} else if (name === 'status') {
			const stages = Object.keys(this.STC);
			const stageCounts = this.data.stage_counts || {};
			const totalAll = this.data.total_all || 0;

			// Show selected status at the top after All, then remaining statuses in order
			let orderedStages = [];
			if (S.stage && S.stage !== 'All') {
				const sel = stages.filter(s => s === S.stage);
				const rest = stages.filter(s => s !== S.stage);
				orderedStages = ['All', ...sel, ...rest];
			} else {
				orderedStages = ['All', ...stages];
			}

			const html = `
				<div style="padding: 4px 0">
					${orderedStages.map(st => {
						const isAll = st === 'All';
						const count = isAll ? totalAll : (stageCounts[st] || 0);
						const dotColor = isAll ? '#c3c9de' : (this.STC[st] ? this.STC[st][1] : '#4b5270');
						const on = S.stage === st;
						return `
							<button class="cofv3-pop-opt-btn ${on ? 'active' : ''}" data-choose-stage="${esc(st)}" style="font-size: 12px; font-weight: 600; color: #2a3050; padding: 7px 12px">
								<span style="width: 8px; height: 8px; border-radius: 50%; background: ${dotColor}; flex-shrink: 0"></span>
								<span>${isAll ? 'All stages' : esc(st)}</span>
								<span style="margin-left: auto; color: #8a90ad; font-size: 11px; font-weight: 500">${count}</span>
							</button>
						`;
					}).join('')}
				</div>
			`;
			$pop.html(html).show();
			this.adjustPopupPosition($pop);

			$pop.find('[data-choose-stage]').off("click").on("click", (e) => {
				const stage = $(e.currentTarget).data("choose-stage");
				S.stage = (stage === S.stage) ? 'All' : stage;
				S.page = 1;
				this.closeDropdowns();
				this.fetchAndRender();
			});

		} else if (name === 'adv') {
			this.renderAdvFilterDialog($pop);

		} else if (name === 'saved') {
			const me = frappe.session.user;
			const currentFilters = this.getListFiltersForSave();
			const hasActiveFilters = currentFilters.length > 0;

			const html = `
				<div style="padding: 8px 12px; font-size: 10px; font-weight: 700; letter-spacing: 0.5px; color: #8a90ad; border-bottom: 1px solid #f1f3f8">SAVED FILTERS</div>
				<div class="cofv3-saved-search-wrap">
					<input class="cofv3-saved-q" placeholder="Search saved filters..." autocomplete="off">
					<button class="cofv3-saved-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
				</div>
				<div class="cofv3-pop-list cofv3-saved-list" style="max-height: 240px">
					<div style="padding: 14px 12px; font-size: 12px; color: #8a90ad">Loading…</div>
				</div>
				<div style="border-top: 1px solid #f1f3f8; padding: 10px 12px; background: #fbfcff; display: flex; flex-direction: column; gap: 6px">
					<span style="font-size: 11px; font-weight: 600; color: #4b5270">Save current filters</span>
					<div style="display: flex; gap: 6px">
						<input class="cofv3-saved-name" placeholder="${hasActiveFilters ? 'e.g. My Q4 deals' : 'Apply some filters first'}" value="${esc(S.svName || '')}" style="flex-grow: 1; min-width: 0; height: 30px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 7px; padding: 0 8px; font-size: 12px; outline: none">
						<button class="cofv3-saved-save-btn" style="height: 30px; padding: 0 12px; border-radius: 7px; border: none; font-size: 12px; font-weight: 700; ${hasActiveFilters && (S.svName || '').trim() ? 'background: #2f4de0; color: #ffffff; cursor: pointer;' : 'background: #e3e7f3; color: #9aa1bd; cursor: not-allowed;'}">Save</button>
					</div>
				</div>
			`;
			$pop.html(html).show();
			this.adjustPopupPosition($pop);

			const $q = $pop.find('.cofv3-saved-q');
			const $qClr = $pop.find('.cofv3-saved-q-clear');
			setTimeout(() => $q.trigger("focus"), 0);

			const labelOf = (fields, dt, fn) => {
				const key = dt && dt !== "Customer Order Form" ? `${dt}:${fn}` : fn;
				const fObj = (fields || []).find((x) => x.key === key || x.fieldname === fn);
				return fObj ? fObj.label : fn;
			};

			const descOf = (fields, arr) => {
				if (!Array.isArray(arr) || !arr.length) return 'No conditions';
				return arr.map((c) => {
					if (!Array.isArray(c)) return '';
					const dt = (c.length >= 4 ? c[0] : "Customer Order Form") || "Customer Order Form";
					const fn = c.length >= 4 ? c[1] : c[0];
					const op = c.length >= 4 ? c[2] : c[1];
					const v = c.length >= 4 ? c[3] : c[2];
					let valStr = '';
					if (Array.isArray(v)) {
						const clean = v.filter((x) => x !== null && x !== undefined && x !== "");
						valStr = clean.length > 2 ? `${clean.length} selected` : clean.join(", ");
					} else {
						valStr = String(v === null || v === undefined ? "" : v).replace(/^%|%$/g, "");
					}
					return `${labelOf(fields, dt, fn)} ${op} ${valStr}`.trim();
				}).filter(Boolean).join(' · ') || 'No conditions';
			};

			let cachedFields = this.advFields || [];
			const renderSavedRows = () => {
				if (this.state.dd !== 'saved') return;
				const list = this.savedFilters || [];
				const $list = $pop.find('.cofv3-saved-list');
				if (!list.length) {
					$list.html(`<div style="padding: 14px 12px; font-size: 12px; color: #8a90ad">No saved filters yet.</div>`);
					return;
				}
				const q = ($q.val() || '').trim().toLowerCase();
				const rowsHtml = list.reduce((acc, f) => {
					let arr = [];
					try { arr = JSON.parse(f.filters || "[]"); } catch (e) { arr = []; }
					const desc = descOf(cachedFields, arr);
					if (q && !String(f.filter_name || '').toLowerCase().includes(q) && !desc.toLowerCase().includes(q)) {
						return acc;
					}
					const isActive = S.active === f.filter_name;
					const mine = f.for_user === me;
					acc.push(`
						<div class="cofv3-saved-item" style="display: flex; align-items: center; gap: 8px; padding: 8px 10px; border-bottom: 1px solid #f1f3f8; flex-shrink: 0; background: ${isActive ? '#f5f7ff' : '#ffffff'}">
							<button class="cofv3-saved-apply" data-saved-name="${esc(f.name)}" style="flex-grow: 1; min-width: 0; display: flex; align-items: center; gap: 8px; border: none; background: transparent; padding: 0; text-align: left; cursor: pointer">
								<span style="width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; background: ${isActive ? '#2f4de0' : '#c3c9de'}"></span>
								<span style="min-width: 0; overflow: hidden; flex: 1">
									<b style="display: block; font-size: 12px; color: #161a33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(f.filter_name)} ${mine ? '' : `<span class="cofv3-saved-sh">SHARED</span>`}</b>
									<span style="display: block; font-size: 10px; color: #8a90ad; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(desc)}</span>
								</span>
							</button>
							${mine ? `<button class="cofv3-saved-del" data-saved-del="${esc(f.name)}" aria-label="Delete filter" style="width: 22px; height: 22px; border-radius: 6px; border: none; background: transparent; color: #9aa1bd; padding: 0; font-size: 14px; cursor: pointer; flex-shrink: 0">×</button>` : ''}
						</div>
					`);
					return acc;
				}, []);
				$list.html(rowsHtml.length ? rowsHtml.join('') : `<div style="padding: 14px 12px; font-size: 12px; color: #8a90ad">No saved filters match.</div>`);
			};

			const drawSavedList = async (force) => {
				const [fields] = await Promise.all([
					this.advFieldList().catch(() => []),
					this.loadSavedFilters(force)
				]);
				cachedFields = fields || [];
				renderSavedRows();
			};
			drawSavedList();

			$q.off("input").on("input", () => {
				$qClr.toggle(Boolean(($q.val() || '').length > 0));
				renderSavedRows();
			});

			$qClr.off("click").on("click", (e) => {
				e.stopPropagation();
				$q.val('').trigger("focus");
				$qClr.hide();
				renderSavedRows();
			});

			$pop.off("click.cofv3saved");

			$pop.on("click.cofv3saved", '.cofv3-saved-apply', async (e) => {
				const docName = $(e.currentTarget).data("saved-name");
				const f = (this.savedFilters || []).find((x) => x.name === docName);
				if (!f) return;
				let arr = [];
				try { arr = JSON.parse(f.filters || "[]"); } catch (err) { arr = []; }
				const fields = await this.advFieldList().catch(() => []);

				S.ids = [];
				S.custs = [];
				S.stage = 'All';
				S.advApplied = [];
				S.adv = [];
				S.page = 1;

				(Array.isArray(arr) ? arr : []).forEach((c) => {
					if (!Array.isArray(c) || c.length < 3) return;
					const dt = (c.length >= 4 ? c[0] : "Customer Order Form") || "Customer Order Form";
					const fn = c.length >= 4 ? c[1] : c[0];
					const op = c.length >= 4 ? c[2] : c[1];
					const v = c.length >= 4 ? c[3] : c[2];
					const opL = String(op || "").toLowerCase().trim();

					if (dt === "Customer Order Form" && fn === "name" && (opL === "in" || opL === "=")) {
						S.ids = [].concat(v || []).map(String).filter(Boolean);
					} else if (dt === "Customer Order Form" && (fn === "customer" || fn === "customer_name" || fn === "party_name") && (opL === "in" || opL === "=")) {
						S.custs = [].concat(v || []).map(String).filter(Boolean);
					} else if (dt === "Customer Order Form" && fn === "workflow_state" && opL === "=") {
						S.stage = String(v || "All");
					} else {
						const fObj = (fields || []).find((x) => (x.doctype === dt && x.fieldname === fn) || x.fieldname === fn || x.key === fn);
						const key = fObj ? fObj.key : (dt !== "Customer Order Form" ? `${dt}:${fn}` : fn);
						S.advApplied.push([dt, fn, op, v, key]);
						S.adv.push([dt, fn, op, v, key]);
					}
				});

				S.active = f.filter_name;
				S.activeSig = JSON.stringify(this.getListFiltersForSave());
				this.closeDropdowns();
				this.fetchAndRender();
			});

			$pop.on("click.cofv3saved", '.cofv3-saved-del', (e) => {
				e.stopPropagation();
				const docName = $(e.currentTarget).data("saved-del");
				const f = (this.savedFilters || []).find((x) => x.name === docName);
				const fName = f ? f.filter_name : docName;
				frappe.confirm(
					__("Are you sure you want to delete filter {0}?", [`<b>${esc(fName)}</b>`]),
					async () => {
						await frappe.db.delete_doc("List Filter", docName);
						if (S.active === fName) {
							S.active = null;
							S.activeSig = null;
						}
						await drawSavedList(true);
						this.renderFilterBarButtons();
						frappe.show_alert({ message: __("Filter deleted"), indicator: "green" });
					}
				);
			});

			$pop.find('.cofv3-saved-name').off("input").on("input", (e) => {
				S.svName = $(e.target).val();
				const isValid = hasActiveFilters && S.svName.trim().length > 0;
				$pop.find('.cofv3-saved-save-btn').css({
					background: isValid ? '#2f4de0' : '#e3e7f3',
					color: isValid ? '#ffffff' : '#9aa1bd',
					cursor: isValid ? 'pointer' : 'not-allowed'
				});
			});

			const saveFilter = async () => {
				const nameVal = (S.svName || '').trim();
				if (!nameVal || !hasActiveFilters) return;

				const filters = JSON.stringify(this.getListFiltersForSave());
				await this.loadSavedFilters();
				const existing = (this.savedFilters || []).find((x) => x.filter_name === nameVal && x.for_user === me);
				if (existing) {
					await frappe.db.set_value("List Filter", existing.name, "filters", filters);
				} else {
					await frappe.db.insert({
						doctype: "List Filter",
						reference_doctype: "Customer Order Form",
						filter_name: nameVal,
						for_user: me,
						filters
					});
				}
				await this.loadSavedFilters(true);
				S.svName = '';
				S.active = nameVal;
				S.activeSig = filters;
				this.closeDropdowns();
				this.fetchAndRender();
				frappe.show_alert({ message: __("Filter saved"), indicator: "green" });
			};

			$pop.find('.cofv3-saved-save-btn').off("click").on("click", saveFilter);
			$pop.find('.cofv3-saved-name').off("keydown").on("keydown", (e) => {
				if (e.key === "Enter") saveFilter();
			});
		}
	}

	/* ========================================================
	   Advanced Filters (Fields, Operators, Values & Dynamic Form)
	   ======================================================== */
	async advFieldList() {
		if (this.advFields) return this.advFields;
		await new Promise((res) => frappe.model.with_doctype("Customer Order Form", res));
		const OK = ["Data", "Link", "Select", "Date", "Datetime", "Currency", "Int", "Float", "Percent", "Check", "Small Text", "Text", "Long Text", "Dynamic Link", "Autocomplete", "Duration", "Rating"];
		const meta = frappe.get_meta("Customer Order Form");

		const stdParentFields = [
			{ doctype: "Customer Order Form", fieldname: "name", key: "name", label: "ID", fieldtype: "Link", options: "Customer Order Form" },
			{ doctype: "Customer Order Form", fieldname: "customer_name", key: "customer_name", label: "Customer Name", fieldtype: "Data" },
			{ doctype: "Customer Order Form", fieldname: "customer", key: "customer", label: "Customer", fieldtype: "Link", options: "Customer" },
			{ doctype: "Customer Order Form", fieldname: "workflow_state", key: "workflow_state", label: "Workflow Stage", fieldtype: "Select", options: "Draft\nWaiting For Approval\nApproved\nRejected\nPending Sales Order\nPending Purchase Order\nPending Client Input\nWaiting For Payment\nPending Inward Material\nPending Customer Invoice\nDuplicate\nClosed" },
			{ doctype: "Customer Order Form", fieldname: "status", key: "status", label: "Status / Payment", fieldtype: "Select", options: "Draft\nWaiting For Approval\nApproved\nRejected\nPending Sales Order\nPending Purchase Order\nPending Client Input\nWaiting For Payment\nPending Inward Material\nPending Customer Invoice\nDuplicate\nClosed" },
			{ doctype: "Customer Order Form", fieldname: "grand_total", key: "grand_total", label: "Grand Total", fieldtype: "Currency" },
			{ doctype: "Customer Order Form", fieldname: "total", key: "total", label: "Net Total", fieldtype: "Currency" },
			{ doctype: "Customer Order Form", fieldname: "margin_percent", key: "margin_percent", label: "Margin %", fieldtype: "Percent" },
			{ doctype: "Customer Order Form", fieldname: "po_ref_number", key: "po_ref_number", label: "PO Ref Number", fieldtype: "Data" },
			{ doctype: "Customer Order Form", fieldname: "customers_purchase_order", key: "customers_purchase_order", label: "Customer's PO", fieldtype: "Data" },
			{ doctype: "Customer Order Form", fieldname: "quotation_id", key: "quotation_id", label: "Quotation ID", fieldtype: "Link", options: "Quotation" },
			{ doctype: "Customer Order Form", fieldname: "sales_person", key: "sales_person", label: "Sales Person", fieldtype: "Link", options: "User" },
			{ doctype: "Customer Order Form", fieldname: "priority", key: "priority", label: "Priority", fieldtype: "Select", options: "Normal [10 Days]\nMedium [1 Week]\nHigh [3-4 Days]\nSame Day [Today]\nOffer Priority\nBack to Back [4-6 Weeks]" },
			{ doctype: "Customer Order Form", fieldname: "company_name", key: "company_name", label: "Company", fieldtype: "Link", options: "Company" },
			{ doctype: "Customer Order Form", fieldname: "owner", key: "owner", label: "Created By", fieldtype: "Link", options: "User" },
			{ doctype: "Customer Order Form", fieldname: "creation", key: "creation", label: "Created Date", fieldtype: "Datetime" },
			{ doctype: "Customer Order Form", fieldname: "modified", key: "modified", label: "Last Modified Date", fieldtype: "Datetime" },
			{ doctype: "Customer Order Form", fieldname: "modified_by", key: "modified_by", label: "Last Modified By", fieldtype: "Link", options: "User" },
		];
		const stdFieldNames = new Set(stdParentFields.map((f) => f.fieldname));

		const parentFields = stdParentFields.concat(
			(meta.fields || [])
				.filter((f) => OK.includes(f.fieldtype) && f.label && !f.hidden && !stdFieldNames.has(f.fieldname))
				.map((f) => ({
					doctype: "Customer Order Form",
					fieldname: f.fieldname,
					key: f.fieldname,
					label: f.label,
					fieldtype: f.fieldtype,
					options: f.options
				}))
		).sort((a, b) => a.label.localeCompare(b.label));

		// Child table fields (Customer Order Form Item, Payment Schedule, etc.)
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

	adjustPopupPosition($pop) {
		if (!$pop || !$pop.length) return;
		const winW = $(window).width() || window.innerWidth || 1200;
		if (winW <= 768) {
			$pop.css({ left: "", right: "", "max-width": "", width: "" });
			return;
		}
		$pop.css({ left: "", right: "" });

		const rect = $pop[0].getBoundingClientRect();
		if (rect.right > winW - 16) {
			$pop.css({ left: "auto", right: "0" });
		}
		const r2 = $pop[0].getBoundingClientRect();
		if (r2.left < 16) {
			$pop.css({ left: "0", right: "auto" });
		}
	}

	async renderAdvFilterDialog($pop) {
		const esc = frappe.utils.escape_html;
		const S = this.state;
		if (!this.fiscalYears) {
			this.fiscalYears = await frappe.db.get_list("Fiscal Year", {
				fields: ["name", "year_start_date", "year_end_date"],
				order_by: "year_start_date desc",
				limit: 10
			}).catch(() => []);
		}

		const fields = await this.advFieldList();
		const fmeta = (fn) => {
			const fnStr = String(fn || "");
			const fnLower = fnStr.toLowerCase();
			if (fnLower in { "value": 1, "order value": 1, "grand total": 1 }) fn = "grand_total";
			else if (fnLower in { "margin %": 1, "margin": 1, "prob": 1 }) fn = "margin_percent";
			else if (fnLower in { "workflow": 1, "stage": 1 }) fn = "workflow_state";
			else if (fnLower in { "payment": 1, "status": 1 }) fn = "status";
			else if (fnLower in { "sales person": 1, "sales_person": 1 }) fn = "sales_person";
			else if (fnLower in { "raised on": 1, "created on": 1 }) fn = "creation";
			else if (fnLower in { "customer": 1, "client": 1 }) fn = "customer";
			else if (fnLower in { "id": 1, "cof id": 1 }) fn = "name";

			return fields.find((f) => f.key === fn || f.fieldname === fn || (f.doctype + ":" + f.fieldname) === fn) || fields[0];
		};

		// working copy: [key, op, value]
		const sourceRows = (S.advApplied && S.advApplied.length) ? S.advApplied : (S.adv || []);
		const rows = sourceRows.map((c) => {
			if (Array.isArray(c)) {
				let key = c[0];
				let op = c[1];
				let val = c[2];
				if (c.length >= 4 && c[0] && c[1]) {
					if (c[0] !== "Customer Order Form") {
						key = `${c[0]}:${c[1]}`;
					} else {
						key = (typeof c[4] === "string" && c[4]) ? c[4] : c[1];
					}
					op = c[2];
					val = c[3];
				}
				const vClean = typeof val === "string" ? val.replace(/^%|%$/g, "") : val;
				const f = fmeta(key);
				return [f ? f.key : key, op, vClean];
			} else if (c && typeof c === "object") {
				const f = fmeta(c.f);
				let op = c.op || "=";
				if (op === "is not") op = "!=";
				return [f ? f.key : (c.f || "grand_total"), op, c.v];
			}
			return ["grand_total", ">=", "500000"];
		});
		if (!rows.length) rows.push(["grand_total", ">=", "500000"]);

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
			const targetDoc = (f.fieldtype === "Link" && f.options) ? f.options : (f.fieldname === "name" ? "Customer Order Form" : null);
			if (targetDoc && !["between", "timespan", "fiscal year", "is"].includes(opLower)) {
				const valStr = Array.isArray(v) ? v.join(", ") : (v === undefined ? "" : v);
				return `<div class="cofv3-v-link-wrap">
					<input type="text" data-k="v" class="cofv3-v-link-input" data-doctype="${esc(targetDoc)}" value="${esc(valStr)}" placeholder="${["in", "not in"].includes(opLower) ? "Select or enter comma-separated" : "Select " + esc(f.label || targetDoc)}" autocomplete="off">
					<div class="cofv3-v-link-menu">
						<div class="cofv3-v-link-list"></div>
					</div>
				</div>`;
			}
			if (["in", "not in"].includes(opLower)) {
				const valStr = Array.isArray(v)
					? v.filter((x) => x !== null && x !== undefined && x !== "").join(", ")
					: (v === undefined || v === null ? "" : v);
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
			const rowsHtml = rows.map((r, i) => {
				const f = fmeta(r[0]);
				const ops = this.advOps(f.fieldtype);
				if (!ops.some((o) => o[0].toLowerCase() === String(r[1] || "").toLowerCase())) r[1] = ops[0][0];
				return `<div class="cr" data-i="${i}">
					<span class="lead">${i ? "and" : "where"}</span>
					<div class="cofv3-f-drop">
						<button type="button" class="cofv3-f-btn" data-act="toggle-f">
							<span class="f-txt">${esc(f.label)}</span>
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 9l6 6l6 -6"></path></svg>
						</button>
						<div class="cofv3-f-menu">
							<div class="cofv3-f-search-wrap">
								<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" stroke-width="2.5"><circle cx="11" cy="11" r="8"></circle><path d="M21 21l-4.35-4.35"></path></svg>
								<input type="text" class="cofv3-f-q" placeholder="Search field..." autocomplete="off">
								<button class="cofv3-f-q-clear" type="button" style="display:none;" title="Clear search" aria-label="Clear search">×</button>
							</div>
							<div class="cofv3-f-list">
								${fields.map((x) => {
									let name = x.label;
									let tag = "";
									if (x.label && x.label.includes(": ")) {
										const parts = x.label.split(": ");
										tag = parts[0];
										name = parts.slice(1).join(": ");
									}
									const isSel = x.key === f.key;
									return `<div class="cofv3-f-opt ${isSel ? 'on' : ''}" data-val="${esc(x.key)}" title="${esc(x.label)}">
										<span class="f-name">${esc(name)}</span>
										${tag ? `<span class="f-tag">${esc(tag)}</span>` : ""}
										${isSel ? `<span class="f-chk">✓</span>` : ""}
									</div>`;
								}).join("")}
								<div class="cofv3-f-empty">No fields match</div>
							</div>
						</div>
					</div>
					<select data-k="op">${ops.map((o) => `<option value="${esc(o[0])}" ${o[0].toLowerCase() === String(r[1] || "").toLowerCase() ? "selected" : ""}>${esc(o[1])}</option>`).join("")}</select>
					${valInput(f, r[1], r[2])}
					<button class="rm cofv3-adv-del" data-rm="${i}" aria-label="Remove condition">×</button>
				</div>`;
			}).join("") + `<button class="add cofv3-adv-add">+ Add condition</button>`;

			$pop.find(".rows").html(rowsHtml);
		};

		const html = `
			<div class="hd">
				<b>Advanced filter</b>
				<span>All conditions must match</span>
			</div>
			<div class="rows"></div>
			<div class="af">
				<button class="clr cofv3-adv-clear">Clear all</button>
				<span class="cofv3-adv-acts">
					<button class="cc cofv3-adv-cancel">Cancel</button>
					<button class="ap cofv3-adv-apply">Apply</button>
				</span>
			</div>
		`;
		$pop.html(html).show();
		this.adjustPopupPosition($pop);
		draw();

		$pop.off("click").on("click", (e) => {
			if (!$(e.target).closest(".cofv3-f-drop").length) {
				$pop.find(".cofv3-f-menu.open").removeClass("open");
			}
			if (!$(e.target).closest(".cofv3-v-link-wrap").length) {
				$pop.find(".cofv3-v-link-menu.open").removeClass("open");
			}
			if (!$(e.target).closest(".cofv3-f-drop, .cofv3-v-link-wrap").length) {
				$pop.find(".cr").css("z-index", "");
			}
		});

		$pop.on("click", '[data-act="toggle-f"]', (e) => {
			e.stopPropagation();
			const $drop = $(e.currentTarget).closest(".cofv3-f-drop");
			const $cr = $(e.currentTarget).closest(".cr");
			const $menu = $drop.find(".cofv3-f-menu");
			const wasOpen = $menu.hasClass("open");
			$pop.find(".cofv3-f-menu, .cofv3-v-link-menu").removeClass("open");
			$pop.find(".cr").css("z-index", "");
			if (!wasOpen) {
				$cr.css("z-index", "100");
				$menu.addClass("open");
				$menu.find(".cofv3-f-q").val("").trigger("focus");
				$menu.find(".cofv3-f-q-clear").hide();
				$menu.find(".cofv3-f-opt").show();
			}
		});

		$pop.on("click", ".cofv3-f-menu", (e) => e.stopPropagation());

		$pop.on("input", ".cofv3-f-q", (e) => {
			const raw = String(e.target.value || "");
			const q = raw.toLowerCase().trim();
			const $menu = $(e.currentTarget).closest(".cofv3-f-menu");
			$menu.find(".cofv3-f-q-clear").toggle(Boolean(raw.length > 0));
			const $list = $menu.find(".cofv3-f-list");
			let count = 0;
			$list.find(".cofv3-f-opt").each(function () {
				const val = String($(this).data("val") || "").toLowerCase();
				const txt = $(this).text().toLowerCase();
				const match = !q || txt.includes(q) || val.includes(q);
				$(this).toggle(match);
				if (match) count++;
			});
			$list.find(".cofv3-f-empty").toggle(count === 0);
		});

		$pop.on("click", ".cofv3-f-q-clear", (e) => {
			e.stopPropagation();
			const $wrap = $(e.currentTarget).closest(".cofv3-f-search-wrap");
			const $inp = $wrap.find(".cofv3-f-q");
			$inp.val("").trigger("focus");
			$(e.currentTarget).hide();
			const $menu = $wrap.closest(".cofv3-f-menu");
			$menu.find(".cofv3-f-opt").show();
			$menu.find(".cofv3-f-empty").hide();
		});

		$pop.on("click", ".cofv3-f-opt", (e) => {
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

		// Link field search & select
		let linkSearchTimer = null;
		const fetchLinkOptions = ($wrap, q) => {
			const $inp = $wrap.find(".cofv3-v-link-input");
			const dt = $inp.data("doctype");
			const $menu = $wrap.find(".cofv3-v-link-menu");
			const $list = $wrap.find(".cofv3-v-link-list");
			$list.html(`<div class="cofv3-v-link-loading">Loading...</div>`);
			$menu.addClass("open");
			$wrap.closest(".cr").css("z-index", "100");

			frappe.call({
				type: "GET",
				method: "frappe.desk.search.search_link",
				args: { doctype: dt, txt: q || "", page_length: 25 },
				callback: (r) => {
					const items = (r && r.message) || [];
					if (!items.length) {
						$list.html(`<div class="cofv3-v-link-empty">No results found</div>`);
						return;
					}
					$list.html(items.map((item) => `
						<div class="cofv3-v-link-opt" data-val="${esc(item.value)}">
							<div class="opt-val">${esc(item.value)}</div>
							${item.description && item.description !== item.value ? `<div class="opt-desc">${esc(item.description)}</div>` : ""}
						</div>
					`).join(""));
				}
			});
		};

		$pop.on("focus click", ".cofv3-v-link-input", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".cofv3-v-link-wrap");
			$pop.find(".cofv3-f-menu").removeClass("open");
			$pop.find(".cofv3-v-link-menu").not($wrap.find(".cofv3-v-link-menu")).removeClass("open");
			fetchLinkOptions($wrap, $(this).val());
		});

		$pop.on("click", ".cofv3-v-link-menu", (e) => e.stopPropagation());

		$pop.on("input", ".cofv3-v-link-input", function () {
			const $wrap = $(this).closest(".cofv3-v-link-wrap");
			const i = +$(this).closest(".cr").data("i");
			const val = $(this).val();
			rows[i][2] = val;
			clearTimeout(linkSearchTimer);
			linkSearchTimer = setTimeout(() => {
				const lastWord = val.includes(",") ? val.split(",").pop().trim() : val.trim();
				fetchLinkOptions($wrap, lastWord);
			}, 250);
		});

		$pop.on("click", ".cofv3-v-link-opt", function (e) {
			e.stopPropagation();
			const $wrap = $(this).closest(".cofv3-v-link-wrap");
			const $inp = $wrap.find(".cofv3-v-link-input");
			const $menu = $wrap.find(".cofv3-v-link-menu");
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

		$pop.on("change input", "[data-k]", (e) => {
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

		$pop.on("click", "[data-rm]", (e) => {
			rows.splice(+$(e.currentTarget).data("rm"), 1);
			if (!rows.length) rows.push(["grand_total", ">=", ""]);
			draw();
		});

		$pop.on("click", ".add, .cofv3-adv-add", () => {
			rows.push(["workflow_state", "=", "Waiting For Approval"]);
			draw();
		});

		$pop.find(".cc, .cofv3-adv-cancel").on("click", () => {
			this.closeDropdowns();
		});

		$pop.find(".clr, .cofv3-adv-clear").on("click", () => {
			S.adv = [];
			S.advApplied = [];
			S.page = 1;
			S.active = null;
			S.activeSig = null;
			this.closeDropdowns();
			this.fetchAndRender();
		});

		const syncAndApplyAdv = () => {
			// Ensure all values currently in DOM inputs are synced into rows
			$pop.find(".rows .cr").each(function () {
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

			S.adv = rows;
			S.advApplied = ok.map((r) => {
				const f = fmeta(r[0]);
				let val = r[2];
				const opL = String(r[1] || "").toLowerCase();
				if (["like", "not like"].includes(opL) && typeof val === "string") {
					val = val.replace(/^%|%$/g, "");
				}
				return [f.doctype || "Customer Order Form", f.fieldname, r[1], val, f.key];
			});

			S.page = 1;
			S.active = null;
			S.activeSig = null;
			return ok;
		};

		$pop.find(".ap, .cofv3-adv-apply").on("click", () => {
			syncAndApplyAdv();
			this.closeDropdowns();
			this.fetchAndRender();
		});
	}

	// ========================================================
	// Detail View Methods (from coflistv3list.md)
	// ========================================================

	async renderDetail(name) {
		if (!name) return;
		this._currentDetailName = name;
		const $wrap = this.$content.find("#cofv3-detail-wrap");
		$wrap.empty().html(`
			<div style="padding: 48px; text-align: center; color: #6b7190; font-size: 13px;">
				<div class="spinner-border text-primary" role="status" style="width: 2rem; height: 2rem; margin-bottom: 12px; display: inline-block;"></div>
				<div>Loading Customer Order Form <b>${frappe.utils.escape_html(name)}</b>…</div>
			</div>
		`).show();

		let res;
		try {
			res = await frappe.call({
				method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_cof_detail",
				args: { name }
			});
		} catch (e) {
			console.error("Failed to fetch COF detail:", e);
			$wrap.html(`
				<div style="padding: 40px; text-align: center; color: #be123c;">
					<p style="margin-bottom: 12px; font-size: 14px; font-weight: 600;">Failed to load Customer Order Form ${frappe.utils.escape_html(name)}.</p>
					<button class="cofv3-btn-subtle" onclick="frappe.set_route('cof-list-v3')">‹ Back to list</button>
				</div>
			`);
			return;
		}

		const data = res.message;
		if (!data || !data.doc) {
			$wrap.html(`
				<div style="padding: 40px; text-align: center; color: #be123c;">
					<p style="margin-bottom: 12px; font-size: 14px; font-weight: 600;">Customer Order Form not found.</p>
					<button class="cofv3-btn-subtle" onclick="frappe.set_route('cof-list-v3')">‹ Back to list</button>
				</div>
			`);
			return;
		}

		this.detailData = data;
		if (this.detailData.doc) {
			this.detailData.doc._activities = data._activities || {};
			this.detailData.doc._audit_logs = data._audit_logs || (data._activities && data._activities.audit_logs) || [];
		}
		this.detailState = {
			wf: data.doc.workflow_state || 'Draft',
			wfOpen: false,
			createOpen: false,
			moreOpen: false,
			actTab: 'Activity',
			actFF: 'Scheduled'
		};

		this.renderDetailUI();
	}

	renderDetailUI() {
		const me = this;
		const canWrite = this.canWrite();
		const esc = frappe.utils.escape_html;
		const $wrap = this.$content.find("#cofv3-detail-wrap");
		const data = this.detailData;
		const doc = data.doc;
		const S = this.detailState;
		const wf = S.wf;

		const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
		const r0 = (n) => '₹' + Math.round(Number(n || 0)).toLocaleString('en-IN');
		const lakh = (n) => {
			const num = Number(n || 0);
			if (num >= 1e7) return '₹' + (num / 1e7).toFixed(2) + ' Cr';
			if (num >= 1e5) return '₹' + (num / 1e5).toFixed(2) + 'L';
			return r0(num);
		};

		const chip = (c) => 'font-size: 10px; font-weight: 600; border-radius: 5px; padding: 1px 6px; background: ' + c[0] + '; color: ' + c[1];
		const ic = (bg, c, s) => 'width: ' + (s || 30) + 'px; height: ' + (s || 30) + 'px; border-radius: 8px; background: ' + bg + '; color: ' + c + '; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex-shrink: 0';

		const rawItems = data.items || [];

		const TY = {
			New: ['#e8edff', '#2f4de0'],
			Renewal: ['#d9f7ea', '#065f46'],
			Additional: ['#fff0e2', '#c2410c'],
			'Add-on': ['#fff0e2', '#c2410c']
		};
		const DV = {
			Hardware: ['#fff0e2', '#c2410c'],
			Subscription: ['#f3e8ff', '#7c3aed'],
			'Perpetual license': ['#e8edff', '#2f4de0'],
			'Cloud service': ['#e6f6f4', '#0f766e']
		};

		let net = 0, tB = 0, tO = 0;
		const items = rawItems.map((it, i) => {
			const qty = Number(it.qty) || 1;
			const rate = Number(it.rate) || 0;
			const sell = it.sell !== undefined ? Number(it.sell) : (qty * rate);
			const buy = it.buy !== undefined ? Number(it.buy) : (qty * (Number(it.purchase_rate) || 0));
			const orcAmt = it.orcAmt !== undefined ? Number(it.orcAmt) : Number(it.orc_amount || 0);
			const m = it.margin !== undefined ? Number(it.margin) : (sell - buy - orcAmt);
			const mp = sell ? (m / sell * 100) : 0;
			net += sell;
			tB += buy;
			tO += orcAmt;
			const tone = mp >= 20 ? ['#047857', '#d9f7ea'] : (mp >= 10 ? ['#b45309', '#fff1d6'] : ['#be123c', '#ffe0e3']);
			const typeTone = TY[it.type] || ['#e8edff', '#2f4de0'];
			const delivTone = DV[it.deliv] || ['#fff0e2', '#c2410c'];

			return {
				idx: i + 1,
				name: it.name || it.item_name || it.item_code || 'Item',
				descHtml: it.description || '',
				brand: it.brand || '—',
				type: it.type || 'New',
				deliv: it.deliv || 'Hardware',
				sq: it.sq || it.supplier_quotation || '',
				orc: it.orc || it.orc_id || '',
				hasOrc: !!(it.orc || it.orc_id || orcAmt),
				qty: qty,
				rateText: inr(rate),
				sellText: inr(sell),
				buyText: inr(buy),
				orcText: orcAmt ? inr(orcAmt) : '—',
				marginText: r0(m),
				mpText: mp.toFixed(1) + '%',
				typeStyle: chip(typeTone),
				delStyle: chip(delivTone),
				mCell: 'text-align: right; color: ' + tone[0],
				barBuy: 'width: ' + (sell ? (buy / sell * 100) : 0) + '%; background: #f59e0b',
				barOrc: 'width: ' + (sell ? (orcAmt / sell * 100) : 0) + '%; background: #8b5cf6',
				barMargin: 'width: ' + (sell ? (m / sell * 100) : 0) + '%; background: #10b981',
				mStyle: 'display: block; color: ' + tone[0],
				mpStyle: 'display: inline-block; margin-top: 2px; font-size: 10px; font-weight: 700; border-radius: 999px; padding: 0 6px; background: ' + tone[1] + '; color: ' + tone[0]
			};
		});

		const tM = net - tB - tO;
		const grand = Number(doc.grand_total) || (net * 1.18);
		const taxAmt = Number(doc.total_taxes_and_charges) || (net * 0.18);
		const qtyTotal = items.reduce((t, x) => t + Number(x.qty || 0), 0);
		const totMarginPct = net ? (tM / net * 100).toFixed(1) : '0.0';
		const NUM = "font-family: 'DM Sans', system-ui, sans-serif; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; font-size: 18px; font-weight: 700; white-space: nowrap; color: ";

		const kpis = [
			[lakh(net), 'Total selling', '#eef2ff', '#1d2b86'],
			[lakh(tB), 'Total buying', '#fff0e2', '#7c2d12'],
			[lakh(tM), 'Margin · ' + totMarginPct + '%', '#d9f7ea', '#065f46'],
			[r0(tO), 'ORC payable', '#e6f6f4', '#134e4a'],
			[lakh(grand), 'Grand total incl. GST', '#f3e8ff', '#5b21b6'],
			[r0(doc.paid_amount || 0), 'Payment received', '#fff7ed', '#9a3412']
		].map(k => ({
			v: k[0],
			l: k[1],
			box: 'min-width: 0; background: ' + k[2] + '; border-radius: 10px; padding: 10px 12px;',
			valStyle: NUM + k[3]
		}));

		// Workflow config
		const FLOW = ['Draft', 'Waiting For Approval', 'Approved', 'Pending Client Input', 'Waiting For Payment', 'Pending Sales Order', 'Pending Purchase Order', 'Pending Inward Material', 'Pending Customer Invoice', 'Closed'];
		const SHORT = {
			'Draft': 'Draft',
			'Waiting For Approval': 'Approval',
			'Approved': 'Approved',
			'Pending Client Input': 'Client input',
			'Waiting For Payment': 'Payment',
			'Pending Sales Order': 'Sales order',
			'Pending Purchase Order': 'Purchase order',
			'Pending Inward Material': 'Inward',
			'Pending Customer Invoice': 'Invoice',
			'Closed': 'Closed',
			'Rejected': 'Rejected',
			'Duplicate': 'Duplicate'
		};
		const tone = (st) => ({
			'Draft': ['#eef0f5', '#4b5270'],
			'Waiting For Approval': ['#fff1d6', '#92400e'],
			'Approved': ['#d9f7ea', '#065f46'],
			'Rejected': ['#ffe0e3', '#9f1239'],
			'Duplicate': ['#ebe4ff', '#6d28d9'],
			'Closed': ['#e5e7eb', '#374151']
		}[st] || ['#e8edff', '#2f4de0']);

		const A = (label, to, sub, kind) => ({ label, to, sub, kind });
		const ACT = {
			'Draft': [A('Send For Approval', 'Waiting For Approval', 'Move to approval stage', 'go'), A('Duplicate', 'Duplicate', 'Mark as duplicate', 'dup')],
			'Waiting For Approval': [A('Approve', 'Approved', 'Approve and submit the COF', 'ok'), A('Reject', 'Rejected', 'Reject with a remark', 'no'), A('Resubmit', 'Draft', 'Send back to sales for changes', 'back')],
			'Rejected': [A('Resubmit', 'Draft', 'Back to draft for changes', 'back')],
			'Approved': [A('Proceed To Client Input', 'Pending Client Input', 'Move to client input stage', 'client'), A('Proceed To Waiting For Payment', 'Waiting For Payment', 'Move to payment stage', 'pay'), A('Proceed To Sales Order', 'Pending Sales Order', 'Move to sales order stage', 'so')],
			'Pending Client Input': [A('Proceed To Waiting For Payment', 'Waiting For Payment', 'Move to payment stage', 'pay'), A('Proceed To Sales Order', 'Pending Sales Order', 'Move to sales order stage', 'so')],
			'Waiting For Payment': [A('Proceed To Sales Order', 'Pending Sales Order', 'Move to sales order stage', 'so')],
			'Pending Sales Order': [A('Proceed To Purchase Order', 'Pending Purchase Order', 'Sales order created, raise POs', 'po')],
			'Pending Purchase Order': [A('Proceed To Inward Material', 'Pending Inward Material', 'POs raised, wait for material', 'inward')],
			'Pending Inward Material': [A('Proceed To Customer Invoice', 'Pending Customer Invoice', 'Material received, invoice the customer', 'inv')],
			'Pending Customer Invoice': [A('Close', 'Closed', 'Invoice raised, close the COF', 'close')],
			'Duplicate': [], 'Closed': []
		};
		const KIND = {
			go: ['#fff0e2', '#c2410c', '→'],
			ok: ['#d9f7ea', '#047857', '✓'],
			no: ['#ffe0e3', '#be123c', '✕'],
			back: ['#fff1d6', '#b45309', '↩'],
			client: ['#e8edff', '#2f4de0', '◔'],
			pay: ['#e6f6f4', '#0f766e', '₹'],
			so: ['#d9f7ea', '#047857', 'SO'],
			po: ['#fce7f3', '#be185d', 'PO'],
			inward: ['#e0f2fe', '#0369a1', '⇣'],
			inv: ['#fff0e2', '#c2410c', 'IN'],
			close: ['#e5e7eb', '#374151', '■'],
			dup: ['#ebe4ff', '#6d28d9', '⧉']
		};

		const t = tone(wf);
		const side = wf === 'Rejected' || wf === 'Duplicate';
		const stageDays = Math.max(0, this.days(doc.modified));
		const stageShort = SHORT[wf] || wf;
		const stageDaysText = side ? 'action needed' : (wf === 'Closed' ? 'completed' : (stageDays === 0 ? 'today' : 'day ' + stageDays + ' in stage'));
		const docStatus = (doc.docstatus === 1 || wf === 'Approved') ? 'Submitted' : (doc.docstatus === 2 ? 'Cancelled' : 'Draft');
		const ownerName = data.owner_name || doc.owner || 'Sales';
		const approverName = data.approver_name || doc.sales_person || ownerName;
		const creationFormatted = this.fd(doc.creation);
		const modifiedFormatted = this.fd(doc.modified);
		const wfMeta = {
			'Draft': 'Not sent yet · created ' + creationFormatted + ' by ' + ownerName,
			'Waiting For Approval': 'Sent by ' + ownerName + ' on ' + creationFormatted + ' · waiting for approver',
			'Rejected': 'Rejected by ' + approverName + (data.rejection_remark ? ': ' + data.rejection_remark : ''),
			'Duplicate': 'Marked duplicate'
		}[wf] || ('Approved by ' + approverName + ' · ' + modifiedFormatted);

		// Stage-specific role authorization (matching cof_list.js)
		// Stage 0 (Draft)              → COF Approval or System Manager
		// Stage 1 (Waiting For Approval) → System Manager only
		// Stage 2+ (Approved onward)    → Accounts User or System Manager
		const userRoles = frappe.user_roles || [];
		const isSystemManager = userRoles.includes("System Manager") || frappe.session.user === "Administrator";
		const isCofApproval = userRoles.includes("COF Approval");
		const isAccountsUser = userRoles.includes("Accounts User");

		let isAuthorized = false;
		let neededRole = "System Manager";
		if (wf === "Draft") {
			isAuthorized = isSystemManager || isCofApproval;
			neededRole = "COF Approval";
		} else if (wf === "Waiting For Approval") {
			isAuthorized = isSystemManager;
			neededRole = "System Manager";
		} else {
			isAuthorized = isSystemManager || isAccountsUser;
			neededRole = "Accounts User";
		}

		const actions = (ACT[wf] || []).map(a => ({
			label: a.label,
			to: a.to,
			sub: a.sub,
			kind: a.kind,
			glyph: (KIND[a.kind] || ['#eef', '#333', '→'])[2],
			iconStyle: 'width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0; background: ' + (KIND[a.kind] || ['#eef', '#333'])[0] + '; color: ' + (KIND[a.kind] || ['#eef', '#333'])[1] + '; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700'
		}));

		const wfChips = ['Draft', 'Waiting For Approval', 'Approved', 'Rejected', 'Pending Sales Order', 'Pending Inward Material', 'Closed'];

		// Payment terms
		const rawPay = data.pay_terms || [];
		const payColors = ['#2f4de0', '#14b8a6', '#f59e0b', '#8b5cf6'];
		const payTerms = rawPay.map((p, i) => {
			const c = payColors[i % payColors.length];
			const isPending = p.st === 'Pending';
			const portion = Number(p.portion) || (100 / (rawPay.length || 1));
			const dispLabel = (p.label && p.label !== 'Term') ? p.label : (p.desc || (portion ? portion + '%' : 'Milestone'));
			return {
				label: dispLabel,
				due: p.due || '',
				pctText: Math.round(portion) + '%',
				desc: p.desc || dispLabel,
				amt: r0(p.amt),
				st: p.st,
				portion: portion,
				bar: 'width: ' + portion + '%; background: ' + c + '; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700',
				sw: 'width: 9px; height: 9px; border-radius: 3px; background: ' + c,
				stStyle: 'font-size: 10px; font-weight: 700; border-radius: 999px; padding: 1px 7px; ' + (isPending ? 'background: #fff7ed; color: #b45309' : 'background: #f1f3f9; color: #6b7190')
			};
		});

		// Deliverables
		const delivData = data.deliverables || {};
		const hwCount = (delivData.hardware && delivData.hardware.count) || 0;
		const hwTotal = (delivData.hardware && delivData.hardware.total) || 0;
		const subCount = (delivData.subscription && delivData.subscription.count) || 0;
		const subTotal = (delivData.subscription && delivData.subscription.total) || 0;
		const licCount = (delivData.license && delivData.license.count) || 0;
		const licTotal = (delivData.license && delivData.license.total) || 0;
		const cldCount = (delivData.cloud && delivData.cloud.count) || 0;
		const cldTotal = (delivData.cloud && delivData.cloud.total) || 0;

		const deliv = [
			['Hardware delivered', hwCount, hwTotal, '#f59e0b', hwTotal ? ('Inward ' + hwCount + ' / ' + hwTotal) : 'None on this COF'],
			['Subscriptions active', subCount, subTotal, '#8b5cf6', subTotal ? ('Active ' + subCount + ' / ' + subTotal) : 'None on this COF'],
			['Licenses delivered', licCount, licTotal, '#2f4de0', licTotal ? ('Delivered ' + licCount + ' / ' + licTotal) : 'None on this COF'],
			['Cloud services live', cldCount, cldTotal, '#14b8a6', cldTotal ? ('Live ' + cldCount + ' / ' + cldTotal) : 'None on this COF']
		].map(d => ({
			label: d[0],
			text: d[2] ? (d[1] + ' / ' + d[2]) : '—',
			sub: d[4],
			box: 'border-radius: 9px; padding: 8px 10px; border: 1px solid #eef1f6; box-shadow: inset 3px 0 0 ' + d[3],
			bar: 'height: 100%; border-radius: 999px; width: ' + (d[2] ? (d[1] / d[2] * 100) : 0) + '%; background: ' + d[3]
		}));

		// Contacts
		const rawContacts = data.contacts || [];
		const contacts = rawContacts.map((c, i) => {
			const ini = (c.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
			const col = this.col(c.name);
			return {
				ini,
				name: c.name,
				email: c.email,
				meta: c.meta,
				is_primary: !!c.is_primary,
				av: 'width: 34px; height: 34px; border-radius: 50%; background: ' + col[0] + '; color: ' + col[1] + '; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; flex-shrink: 0',
				tagStyle: c.is_primary ? 'background: #2f4de0; color: #ffffff; font-size: 9px; font-weight: 700; padding: 1px 6px; border-radius: 999px; margin-left: 4px' : 'display: none',
				box: 'display: flex; gap: 10px; align-items: center; margin-top: 8px; padding: 9px 10px; border-radius: 10px; ' + (c.is_primary ? 'border: 1px solid #c7d2fe; background: #f5f7ff' : 'border: 1px solid #eef1f6')
			};
		});

		// Addresses
		const rawAddrs = data.addrs || [];
		const addrs = rawAddrs.map(a => ({
			short: a.short,
			label: a.label,
			name: a.name,
			line: a.line,
			iconStyle: ic(a.bg || '#e8edff', a.c || '#2f4de0', 34)
		}));

		// Customer Insights
		const ci = data.customer_insights || {};
		const insights = [
			[ci.lifetime_rev ? lakh(ci.lifetime_rev) : '₹0', 'Lifetime Revenue', 'M12 3v18M17 7.5c0-1.9-2.2-3.5-5-3.5s-5 1.6-5 3.5s2.2 3.5 5 3.5s5 1.6 5 3.5s-2.2 3.5-5 3.5s-5-1.6-5-3.5', '#eef2ff', '#2f4de0'],
			[String(ci.orders_count !== undefined ? ci.orders_count : 0), 'Orders', 'M4 5h16v14h-16zM8 9h8M8 13h5', '#eef2ff', '#2f4de0'],
			[String(ci.invoices_count !== undefined ? ci.invoices_count : 0), 'Invoices', 'M6 3h12v18l-3-2l-3 2l-3-2l-3 2zM9 8h6M9 12h6', '#eef2ff', '#2f4de0'],
			[String(ci.open_deals_count !== undefined ? ci.open_deals_count : 0), 'Open Deals', 'M12 12m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', '#eef2ff', '#2f4de0'],
			[ci.avg_margin || '0.0%', 'Average Margin', 'M19 5l-14 14M7 7m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0M17 17m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0', '#d9f7ea', '#047857'],
			[ci.avg_delay || '0 Days', 'Avg. Payment Delay', 'M12 7v5l3 3M12 12m-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0', '#ffe4e6', '#be123c']
		].map(n => ({
			v: n[0],
			l: n[1],
			path: n[2],
			ico: 'width: 26px; height: 26px; border-radius: 7px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: ' + n[3] + '; color: ' + n[4]
		}));

		// Approval timeline
		const tl = [
			['Quotation confirmed', doc.quotation_id ? (doc.quotation_id + ' · ' + ownerName) : 'Quotation not linked', doc.quotation_id ? '#10b981' : '#c3c9de', false],
			['COF created', creationFormatted + ' · ' + ownerName, '#10b981', false],
			['Sent for approval', wf === 'Draft' ? 'Draft stage' : ('Awaiting ' + approverName), wf !== 'Draft' ? '#10b981' : '#2f4de0', wf === 'Draft'],
			['Approved and submitted', ['Approved', 'Pending Client Input', 'Waiting For Payment', 'Pending Sales Order', 'Pending Purchase Order', 'Pending Inward Material', 'Pending Customer Invoice', 'Closed'].includes(wf) ? ('Approved by ' + approverName) : 'Pending approval', ['Approved', 'Pending Client Input', 'Waiting For Payment', 'Pending Sales Order', 'Pending Purchase Order', 'Pending Inward Material', 'Pending Customer Invoice', 'Closed'].includes(wf) ? '#10b981' : '#c3c9de', wf === 'Waiting For Approval'],
			['Sales Order status', (data.order_flow && data.order_flow[3] && data.order_flow[3].id !== 'Not created') ? data.order_flow[3].id : 'Not created yet', (data.order_flow && data.order_flow[3] && data.order_flow[3].id !== 'Not created') ? '#10b981' : '#2f4de0', ['Approved', 'Pending Sales Order'].includes(wf)]
		];
		const timeline = tl.map((x, i) => ({
			title: x[0],
			sub: x[1],
			dotStyle: 'width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0; margin-top: 3px; box-sizing: border-box; ' + (x[3] ? 'background: #ffffff; border: 2px solid ' + x[2] : 'background: ' + x[2]),
			lineStyle: 'width: 2px; flex-grow: 1; background: ' + (i === tl.length - 1 ? 'transparent' : '#e6e9f2')
		}));

		// Order Flow
		const orderFlow = data.order_flow || [];

		// Comments & Files
		const comments = data.comments || [];
		const latestComments = comments.slice(0, 3);
		const files = data.attachments || [];

		const createItems = [
			{ g: 'SO', l: 'Sales Order', s: 'From this COF', n: 'From COF', ic: ic('#d9f7ea', '#047857'), type: 'so' },
			{ g: 'PO', l: 'Purchase Order', s: 'For supplier lines', n: 'Supplier PO', ic: ic('#fce7f3', '#be185d'), type: 'po' },
			{ g: 'DN', l: 'Delivery Note', s: 'Deliver hardware lines', n: 'Dispatch', ic: ic('#fff0e2', '#c2410c'), type: 'dn' },
			{ g: 'INV', l: 'Sales Invoice', s: 'Bill the customer', n: 'Billing', ic: ic('#e8edff', '#2f4de0'), type: 'inv' },
			{ g: 'PE', l: 'Payment Entry', s: 'Record advance received', n: 'Payment', ic: ic('#e6f6f4', '#0f766e'), type: 'pe' }
		];

		// Find current row index in list for breadcrumb
		const currRowIdx = (this.data && this.data.rows) ? this.data.rows.findIndex(r => r.id === doc.name) : -1;
		const currIdxText = (currRowIdx >= 0) ? `${currRowIdx + 1} of ${this.data.total || this.data.rows.length}` : (this.data.total ? `COF of ${this.data.total}` : '');

		const customerDisplayName = doc.customer_name || doc.customer || 'Customer';
		const isRejected = (wf === 'Rejected');
		const isWaiting = (wf === 'Waiting For Approval');
		const isDraft = (wf === 'Draft');
		const hideCreateBtn = isDraft || isWaiting || isRejected || (wf === 'Duplicate');

		// Render the full HTML
		const html = `
			<div class="cofv3-detail-root">
				<div class="cofv3-detail-grid">
					<!-- LEFT COLUMN -->
					<div class="cofv3-det-col-main" style="display: flex; flex-direction: column; gap: 10px; min-width: 0;">
						
						<!-- Breadcrumb Navigation -->
						<div class="cofv3-det-crumb" style="min-height: 32px; display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12px; color: #6b7190;">
							<div style="display: flex; align-items: center; min-width: 0; flex-wrap: wrap;">
								<span data-act="back-to-list" style="cursor: pointer; display: inline-flex; align-items: center; gap: 4px; color: #2f4de0; font-weight: 600;">
									‹ Customer Order Forms
								</span>
								<span style="margin: 0 8px; color: #8a90ad;">›</span>
								<b style="color: #161a33;">${esc(doc.name)}</b>
								${currIdxText ? `<span style="margin-left: 12px; color: #8a90ad;">${esc(currIdxText)}</span>` : ''}
							</div>
							<button type="button" class="cofv3-btn-subtle cofv3-refresh-btn" data-act="refresh-detail" title="Refresh details">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0 1 18.8-4.3M22 12.5a10 10 0 0 1-18.8 4.2"/></svg>
								<span>Refresh</span>
							</button>
						</div>

						<!-- Header Card -->
						<div class="cofv3-det-hero" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 14px 16px; display: flex; gap: 14px; align-items: flex-start;">
							<span class="cofv3-det-hero-icon" style="width: 58px; height: 58px; border-radius: 12px; background: #ea7a1a; color: #ffffff; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
								<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
									<path d="M14 3v4a1 1 0 0 0 1 1h4"></path>
									<path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path>
									<path d="M9 13h6"></path>
									<path d="M9 17h4"></path>
								</svg>
							</span>
							<div class="cofv3-det-hero-body" style="flex-grow: 1; min-width: 0;">
								<span style="display: flex; gap: 6px; align-items: center; flex-wrap: wrap;">
									<span style="background: ${t[0]}; color: ${t[1]}; border-radius: 5px; padding: 1px 8px; font-size: 10px; font-weight: 700;">${esc(wf)}</span>
									<span style="background: #eef1fb; color: #4b5270; border-radius: 5px; padding: 1px 7px; font-size: 10px; font-weight: 700;">${esc(docStatus)}</span>
									<span style="font-size: 11px; color: #6b7190;">${esc(wfMeta)}</span>
								</span>
								<div style="font-family: Syne, sans-serif; font-size: 19px; font-weight: 700; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${esc(customerDisplayName)}">
									${esc(customerDisplayName)}
								</div>
								<div class="cofv3-det-subject" style="display: flex; align-items: center; gap: 6px; margin-top: 2px; font-size: 12px; color: #4b5270; min-width: 0;">
									<span style="font-size: 10px; font-weight: 700; letter-spacing: 0.4px; color: #8a90ad;">SUBJECT</span>
									${doc.subject
										? `<b style="color: #161a33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${esc(doc.subject)}">${esc(doc.subject)}</b>`
										: `<span style="color: #b45309; font-style: italic;">${__("Not set")}</span>`}
									${canWrite && Number(doc.docstatus) !== 2 ? `<button type="button" data-act="cof-edit-subject" title="${doc.subject ? __("Edit subject") : __("Add subject")}" style="border: none; background: transparent; padding: 0 2px; color: #2f4de0; font-size: 11px; font-weight: 700; cursor: pointer;">${doc.subject ? "✎ " + __("Edit") : "+ " + __("Add subject")}</button>` : ''}
								</div>
								<div style="display: flex; gap: 10px; margin-top: 3px; font-size: 11px; color: #4b5270; white-space: nowrap; flex-wrap: wrap;">
									<b style="color: #2f4de0;">${esc(doc.name)}</b>
									${doc.quotation_id ? `<b style="color: #2f4de0; cursor: pointer;" data-open-qtn="${esc(doc.quotation_id)}" title="Open Quotation">${esc(doc.quotation_id)} ↗</b>` : ''}
									${data.order_flow && data.order_flow[0] && data.order_flow[0].id && data.order_flow[0].id !== '—' ? `<b style="color: #2f4de0; cursor: pointer;" data-open-opp="${esc(data.order_flow[0].id)}" title="Open Opportunity">${esc(data.order_flow[0].id)} ↗</b>` : ''}
									<span style="color: #c3c9de;">|</span>
									<span>Customer PO: <b style="color: #161a33;">${esc(doc.po_ref_number || '—')}</b></span>
								</div>
								<div style="display: flex; gap: 10px; margin-top: 5px; font-size: 11px; color: #4b5270; white-space: nowrap; flex-wrap: wrap;">
									<span>Raised by <b class="cofv3-hero-owner-val" style="color: #161a33;">${esc(ownerName)}</b> on ${esc(creationFormatted)}</span>
									<span style="color: #c3c9de;">|</span>
									<span>Company: ${esc(doc.company_name || '64 Network Security Pvt Ltd')}</span>
									<span style="color: #c3c9de;">|</span>
									<span>Approver: <b style="color: #161a33;">${esc(approverName)}</b></span>
								</div>
							</div>
							<div class="cofv3-det-hero-aside" style="display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex-shrink: 0; font-size: 11px; white-space: nowrap;">
								<span style="font-weight: 700; border-radius: 999px; padding: 3px 10px; background: ${t[0]}; color: ${t[1]};">
									● ${esc(stageShort)} · ${esc(stageDaysText)}
								</span>
								<span style="color: #4b5270;">Order value <b style="color: #161a33;">${lakh(grand)}</b> incl. GST</span>
							</div>
						</div>

						<!-- 6 KPI Cards Grid -->
						<div class="cofv3-det-kpis" style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px;">
							${kpis.map(k => `
								<div class="cofv3-det-kpi-card" style="${k.box}">
									<div class="cofv3-det-kpi-val" style="${k.valStyle}">${k.v}</div>
									<div class="cofv3-det-kpi-lbl" style="font-size: 11px; color: #4b5270; margin-top: 2px; white-space: nowrap;">${k.l}</div>
								</div>
							`).join('')}
						</div>

						<!-- Rejection / Waiting Banners -->
						${isRejected ? `
							<div style="background: #fff1f2; border: 1px solid #fecdd3; color: #9f1239; border-radius: 10px; padding: 9px 14px; font-size: 12px;">
								<b>Rejected by ${esc(approverName)}:</b> ${data.rejection_remark ? esc(data.rejection_remark) : 'Please revise and resubmit the form.'}
							</div>
						` : ''}
						${isWaiting ? `
							<div style="background: #fffaf0; border: 1px solid #fde7cf; color: #8a4b08; border-radius: 10px; padding: 9px 14px; font-size: 12px;">
								Waiting for approval for ${stageDays} days. Reject and Resubmit need a remark; Approve submits the COF.
							</div>
						` : ''}

						<!-- Margin Details Card -->
						<div class="cofv3-det-card cofv3-det-margin-card" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
							<div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px;">
								<b style="font-size: 13px;">Margin Details</b>
								<span style="display: flex; gap: 12px; font-size: 11px; color: #6b7190; flex-wrap: wrap;">
									<span style="display: flex; align-items: center; gap: 5px;"><span style="width: 9px; height: 9px; border-radius: 2px; background: #f59e0b;"></span>Buying</span>
									<span style="display: flex; align-items: center; gap: 5px;"><span style="width: 9px; height: 9px; border-radius: 2px; background: #8b5cf6;"></span>ORC</span>
									<span style="display: flex; align-items: center; gap: 5px;"><span style="width: 9px; height: 9px; border-radius: 2px; background: #10b981;"></span>Margin</span>
								</span>
							</div>
							<div class="cofv3-det-table-wrap">
								<div class="cofv3-det-margin-grid cofv3-det-margin-head" style="display: grid; grid-template-columns: minmax(0, 2.2fr) 40px 104px 104px 84px 104px 70px minmax(0, 1.5fr); gap: 10px; padding: 8px 0; margin-top: 6px; font-size: 10px; font-weight: 600; letter-spacing: 0.3px; color: #6b7190; border-bottom: 1px solid #eef1f6;">
									<span>ITEM</span>
									<span style="text-align: right;">QTY</span>
									<span style="text-align: right;">SELLING</span>
									<span style="text-align: right;">BUYING</span>
									<span style="text-align: right;">ORC</span>
									<span style="text-align: right;">MARGIN</span>
									<span style="text-align: right;">MARGIN %</span>
									<span>SPLIT OF SELLING</span>
								</div>
								${items.length === 0 ? `
									<div style="padding: 16px 0; text-align: center; color: #8a90ad; font-size: 12px;">No items found in this Customer Order Form.</div>
								` : items.map(it => `
									<div class="cofv3-det-margin-grid cofv3-det-margin-row" style="display: grid; grid-template-columns: minmax(0, 2.2fr) 40px 104px 104px 84px 104px 70px minmax(0, 1.5fr); gap: 10px; align-items: center; padding: 9px 0; border-bottom: 1px solid #f3f5fa; font-size: 12px; font-variant-numeric: tabular-nums;">
										<b style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${esc(it.name)}">${esc(it.name)}</b>
										<span style="text-align: right;">${it.qty}</span>
										<span style="text-align: right;">${it.sellText}</span>
										<span style="text-align: right; color: #4b5270;">${it.buyText}</span>
										<span style="text-align: right; color: #4b5270;">${it.orcText}</span>
										<b style="${it.mCell}">${it.marginText}</b>
										<span style="text-align: right;"><span style="${it.mpStyle}">${it.mpText}</span></span>
										<span style="display: flex; height: 10px; border-radius: 4px; overflow: hidden; gap: 1px; background: #eef1f6;">
											<span style="${it.barBuy}"></span>
											<span style="${it.barOrc}"></span>
											<span style="${it.barMargin}"></span>
										</span>
									</div>
								`).join('')}
								<div class="cofv3-det-margin-grid cofv3-det-margin-total" style="display: grid; grid-template-columns: minmax(0, 2.2fr) 40px 104px 104px 84px 104px 70px minmax(0, 1.5fr); gap: 10px; align-items: center; padding: 10px 0 2px; font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums;">
									<span>Total</span>
									<span style="text-align: right;">${qtyTotal}</span>
									<span style="text-align: right;">${inr(net)}</span>
									<span style="text-align: right;">${inr(tB)}</span>
									<span style="text-align: right;">${inr(tO)}</span>
									<span style="text-align: right; color: #047857;">${r0(tM)}</span>
									<span style="text-align: right;">
										<span style="display: inline-block; font-size: 10px; font-weight: 700; border-radius: 999px; padding: 0 6px; background: #d9f7ea; color: #047857;">${totMarginPct}%</span>
									</span>
									<span style="display: flex; height: 10px; border-radius: 4px; overflow: hidden; gap: 1px; background: #eef1f6;">
										<span style="width: ${net ? (tB / net * 100) : 0}%; background: #f59e0b;"></span>
										<span style="width: ${net ? (tO / net * 100) : 0}%; background: #8b5cf6;"></span>
										<span style="width: ${net ? (tM / net * 100) : 0}%; background: #10b981;"></span>
									</span>
								</div>
							</div>
						</div>

						<!-- Order Items Card -->
						<div class="cofv3-det-card cofv3-det-items-card" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; overflow: hidden;">
							<div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 16px; flex-wrap: wrap; gap: 6px;">
								<b style="font-size: 13px;">Order Items <span style="color: #8a90ad; font-weight: 500;">(${items.length})</span></b>
								<span style="font-size: 11px; color: #6b7190;">${items.length} items · ${qtyTotal} qty · margin ${totMarginPct}%</span>
							</div>
							<div class="cofv3-det-table-wrap">
								<div class="cofv3-det-items-grid cofv3-det-items-head" style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 40px 96px 100px 100px 84px 108px 34px; gap: 8px; padding: 7px 16px; background: #f6f8fc; border-top: 1px solid #eef1f6; border-bottom: 1px solid #eef1f6; font-size: 10px; font-weight: 600; color: #6b7190; letter-spacing: 0.3px;">
									<span>#</span>
									<span>ITEM</span>
									<span style="text-align: right;">QTY</span>
									<span style="text-align: right;">RATE</span>
									<span style="text-align: right;">SELL AMT</span>
									<span style="text-align: right;">BUY AMT</span>
									<span style="text-align: right;">ORC</span>
									<span style="text-align: right;">MARGIN</span>
									<span style="text-align: center;">DESC</span>
								</div>
								${items.length === 0 ? `
									<div style="padding: 24px; text-align: center; color: #8a90ad; font-size: 12px;">No items found in this Customer Order Form.</div>
								` : items.map(it => `
									<div class="cofv3-det-items-grid cofv3-det-items-row" style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 40px 96px 100px 100px 84px 108px 34px; gap: 8px; align-items: center; padding: 9px 16px; border-bottom: 1px solid #f1f3f9; font-variant-numeric: tabular-nums;">
										<span style="color: #6b7190;">${it.idx}</span>
										<span style="min-width: 0;">
											<b style="display: block; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${esc(it.name)}">${esc(it.name)}</b>
											<span style="display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin-top: 4px;">
												<span style="font-size: 10.5px; color: #8a90ad;">${esc(it.brand)}</span>
												<span style="${it.typeStyle}">${esc(it.type)}</span>
												<span style="${it.delStyle}">${esc(it.deliv)}</span>
												${it.sq ? `<span style="font-size: 10px; font-weight: 600; border-radius: 5px; padding: 1px 6px; background: #eef2ff; color: #2f4de0;">SQ ${esc(it.sq)}</span>` : ''}
												${it.hasOrc ? `<span style="font-size: 10px; font-weight: 600; border-radius: 5px; padding: 1px 6px; background: #f3e8ff; color: #7c3aed;">ORC ${esc(it.orc)}</span>` : ''}
											</span>
										</span>
										<span style="text-align: right;">${it.qty}</span>
										<span style="text-align: right;">${it.rateText}</span>
										<b style="text-align: right; color: #2f4de0;">${it.sellText}</b>
										<span style="text-align: right; color: #4b5270;">${it.buyText}</span>
										<span style="text-align: right; color: #4b5270;">${it.orcText}</span>
										<span style="text-align: right;">
											<b style="${it.mStyle}">${it.marginText}</b>
											<span style="${it.mpStyle}">${it.mpText}</span>
										</span>
										<span style="display: flex; justify-content: center;">${me.cofDescBtn(it.idx - 1, it.descHtml, 'data-cof-det-desc')}</span>
									</div>
								`).join('')}
							</div>
							<div class="cofv3-det-items-totals" style="display: flex; justify-content: flex-end; padding: 10px 16px 12px;">
								<div style="width: 280px; max-width: 100%; font-size: 12px; font-variant-numeric: tabular-nums;">
									<div style="display: flex; justify-content: space-between; padding: 3px 0;"><span style="color: #6b7190;">Net total</span><b>${inr(net)}</b></div>
									<div style="display: flex; justify-content: space-between; padding: 3px 0;"><span style="color: #6b7190;">GST 18%</span><b>${inr(taxAmt)}</b></div>
									<div style="display: flex; justify-content: space-between; align-items: baseline; padding: 7px 0 0; margin-top: 4px; border-top: 1px solid #e6e9f2;"><span style="color: #6b7190;">Grand total</span><b style="font-size: 16px; color: #1d2b86;">${inr(grand)}</b></div>
								</div>
							</div>
						</div>

						<!-- Two Columns: Payment Terms & Deliverables -->
						<div class="cofv3-det-row-2col" style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px;">
							<!-- Payment Terms Card -->
							<div class="cofv3-det-card" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
								<div style="display: flex; justify-content: space-between;">
									<b style="font-size: 13px;">Payment Terms</b>
									<span style="font-size: 11px; color: #2f4de0; font-weight: 600;">Approved terms</span>
								</div>
								<div style="display: flex; height: 26px; border-radius: 7px; overflow: hidden; gap: 3px; margin-top: 10px;">
									${payTerms.map(p => `<div style="${p.bar}" title="${esc(p.label)} · ${esc(p.pctText)}">${esc(p.pctText)}</div>`).join('')}
								</div>
								<div style="display: flex; flex-direction: column; gap: 6px; margin-top: 10px;">
									${payTerms.length === 0 ? `<div style="padding: 8px 0; color: #8a90ad; font-size: 12px;">No payment terms specified.</div>` : payTerms.map(p => `
										<div style="display: grid; grid-template-columns: 9px minmax(0, 1fr) auto auto; gap: 8px; align-items: center; font-size: 11.5px;">
											<span style="${p.sw}"></span>
											<span style="min-width: 0;">
												<span style="color: #1e2340; font-weight: 600;">${esc(p.label)}</span>
												<span style="font-size: 10px; font-weight: 700; color: #475569; background: #e2e8f0; padding: 0 5px; border-radius: 4px; margin-left: 4px;">${esc(p.pctText)}</span>
												${p.due ? `<span style="display: block; font-size: 10.5px; color: #8a90ad;">${esc(p.due)}</span>` : ''}
											</span>
											<b style="font-variant-numeric: tabular-nums;">${p.amt}</b>
											<span style="${p.stStyle}">${esc(p.st)}</span>
										</div>
									`).join('')}
								</div>
							</div>

							<!-- Deliverables Card -->
							<div class="cofv3-det-card" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
								<div style="display: flex; justify-content: space-between;">
									<b style="font-size: 13px;">Deliverables</b>
									<span style="font-size: 11px; color: #2f4de0; font-weight: 600;">Open deliverables ↗</span>
								</div>
								<div class="cofv3-det-deliv-grid" style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px;">
									${deliv.map(d => `
										<div style="${d.box}">
											<div style="display: flex; justify-content: space-between; font-size: 11px;">
												<span style="color: #4b5270;">${esc(d.label)}</span>
												<b>${esc(d.text)}</b>
											</div>
											<div style="height: 5px; border-radius: 999px; background: #eef1f6; overflow: hidden; margin-top: 7px;">
												<div style="${d.bar}"></div>
											</div>
											<div style="font-size: 10px; color: #8a90ad; margin-top: 5px;">${esc(d.sub)}</div>
										</div>
									`).join('')}
								</div>
							</div>
						</div>

						<!-- Two Columns: Contacts & Addresses -->
						<div class="cofv3-det-row-2col" style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px;">
							<!-- Contacts Card -->
							<div class="cofv3-det-card" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
								<div style="display: flex; justify-content: space-between; align-items: center;">
									<b style="font-size: 13px;">Contacts <span style="color: #8a90ad; font-weight: 500;">${contacts.length}</span></b>
									${canWrite ? `<button data-act="add-contact" style="border: none; background: transparent; padding: 0; font-size: 11px; color: #2f4de0; font-weight: 600; cursor: pointer;">+ Add</button>` : ""}
								</div>
								${contacts.length === 0 ? `<div style="padding: 12px 0; color: #8a90ad; font-size: 12px;">No contacts linked.</div>` : contacts.map(c => `
									<div style="${c.box}">
										<span style="${c.av}">${esc(c.ini)}</span>
										<span style="min-width: 0; flex-grow: 1;">
											<b style="font-size: 12px;">${esc(c.name)}</b>
											<span style="${c.tagStyle}">PRIMARY</span>
											<span style="display: block; font-size: 11px; color: #2f4de0;">${esc(c.email)}</span>
											<span style="display: block; font-size: 11px; color: #6b7190;">${esc(c.meta)}</span>
										</span>
									</div>
								`).join('')}
							</div>

							<!-- Addresses Card -->
							<div class="cofv3-det-card" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
								<b style="font-size: 13px;">Addresses</b>
								${addrs.length === 0 ? `<div style="padding: 12px 0; color: #8a90ad; font-size: 12px;">No addresses linked.</div>` : addrs.map(a => `
									<div style="display: flex; gap: 10px; padding: 8px 0; border-bottom: 1px solid #f1f3f9;">
										<span style="${a.iconStyle}">${esc(a.short)}</span>
										<span style="min-width: 0;">
											<span style="display: block; font-size: 10.5px; color: #8a90ad;">${esc(a.label)}</span>
											<b style="display: block; font-size: 12px;">${esc(a.name)}</b>
											<span style="display: block; font-size: 11px; color: #6b7190;">${esc(a.line)}</span>
										</span>
									</div>
								`).join('')}
							</div>
						</div>

						<!-- Activity Section (Image 1 style) -->
						<div id="cofv3-activity-card" class="cofv3-card olv3-act" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 0; overflow: hidden;"></div>

						<!-- COF History Section (Image 1 style) -->
						<div id="cofv3-history-card" class="cofv3-card" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;"></div>

					</div>

					<!-- RIGHT COLUMN (SIDEBAR 360px) -->
					<div class="cofv3-det-col-side" style="display: flex; flex-direction: column; gap: 10px; min-width: 0;">
						
						<!-- Action Buttons Bar -->
						<div class="cofv3-det-actions-bar" style="min-height: 32px; display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 5px; position: relative;">
							<button class="cofv3-btn-subtle" data-act="pdf-view">PDF</button>
							<button class="cofv3-btn-subtle ${S.wfOpen ? 'active' : ''}" data-act="toggle-wf" title="Workflow: ${esc(wf)}">
								<span style="width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; background: ${wf === 'Rejected' ? '#e11d48' : (wf === 'Waiting For Approval' ? '#f59e0b' : (wf === 'Draft' ? '#9aa1bd' : '#10b981'))};"></span>
								<span>Workflow</span>
								<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>
							</button>
							<button class="cofv3-btn-subtle" data-act="connections-view">Connections</button>
							
							<!-- More Actions Button & Menu -->
							<span style="position: relative;">
								<button class="cofv3-btn-subtle" data-act="toggle-more" aria-label="More" style="width: 30px; padding: 0;">⋯</button>
								${S.moreOpen ? `
									<span style="position: absolute; top: calc(100% + 6px); right: 0; width: 180px; background: #ffffff; border: 1px solid #e6e9f2; border-radius: 10px; box-shadow: 0 10px 24px rgba(29,43,134,0.12); z-index: 100; overflow: hidden; display: flex; flex-direction: column;">
										<button data-act="reload-detail" style="padding: 8px 12px; text-align: left; border: none; background: #ffffff; font-size: 11.5px; color: #161a33; cursor: pointer;">Reload Details</button>
									</span>
								` : ''}
							</span>

							<!-- + Create Dropdown Button & Menu (Hidden for Draft, Waiting For Approval, Rejected, Duplicate) -->
							${!hideCreateBtn ? `
							<span style="position: relative;">
								<button class="cofv3-btn-primary" data-act="toggle-create">
									+ Create
									<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 9l6 6l6 -6"></path></svg>
								</button>
								${S.createOpen ? `
									<span class="cofv3-create-menu">
										${createItems.map(c => `
											<button class="cofv3-create-item" data-create-type="${esc(c.type)}">
												<span style="${c.ic}">${esc(c.g)}</span>
												<span style="flex-grow: 1;">
													<span style="display: block; font-size: 12px; font-weight: 700; color: #161a33;">${esc(c.l)}</span>
													<span style="display: block; font-size: 11px; color: #8a90ad;">${esc(c.s)}</span>
												</span>
												<span style="font-size: 10px; color: #8a90ad; white-space: nowrap;">${esc(c.n)}</span>
											</button>
										`).join('')}
									</span>
								` : ''}
							</span>
							` : ''}

							${S.wfOpen ? `
								<div class="cofv3-wf-menu">
									<div style="padding: 11px 14px; border-bottom: 1px solid #eef1f6; background: #fafbff;">
										<div style="font-size: 10px; font-weight: 700; letter-spacing: 0.5px; color: #8a90ad;">WORKFLOW · CURRENT STAGE</div>
										<div style="display: flex; align-items: center; gap: 8px; margin-top: 4px;">
											<b style="font-size: 13.5px; color: #161a33;">${esc(wf)}</b>
											<span style="width: 8px; height: 8px; border-radius: 50%; background: ${wf === 'Rejected' ? '#e11d48' : (wf === 'Waiting For Approval' ? '#f59e0b' : (wf === 'Draft' ? '#9aa1bd' : '#10b981'))};"></span>
										</div>
									</div>
									${!isAuthorized ? `
										<div style="padding: 12px 14px; font-size: 12px; color: #64748b; text-align: center; background: #f8fafc; display: flex; align-items: center; justify-content: center; gap: 6px;">
											<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color: #94a3b8;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
											<span>Only <b>${esc(neededRole)}</b> can change status</span>
										</div>
									` : (actions.length === 0 ? `
										<div style="padding: 12px 14px; font-size: 12px; color: #8a90ad;">No further actions. This COF is ${esc(wf)}.</div>
									` : actions.map(a => `
										<button class="cofv3-act-btn" data-run-action="${esc(a.label)}" data-run-to="${esc(a.to)}" data-run-kind="${esc(a.kind)}">
											<span style="${a.iconStyle}">${esc(a.glyph)}</span>
											<span>
												<span style="display: block; font-size: 12px; font-weight: 700; color: #161a33;">${esc(a.label)}</span>
												<span style="display: block; font-size: 11px; color: #8a90ad;">${esc(a.sub)}</span>
											</span>
										</button>
									`).join(''))}
									${isSystemManager ? `
										<div style="display: flex; flex-wrap: wrap; gap: 4px; padding: 10px 14px; background: #fbfcff; border-top: 1px solid #f1f3f9;">
											<span style="font-size: 10px; color: #8a90ad; width: 100%;">Preview another stage</span>
											${wfChips.map(c => `
												<button data-pick-stage="${esc(c)}" style="border: none; border-radius: 6px; padding: 3px 8px; font-size: 10.5px; font-weight: 600; cursor: pointer; ${wf === c ? 'background: #eef2ff; color: #1d2b86;' : 'background: #ffffff; color: #6b7190; box-shadow: inset 0 0 0 1px #e6e9f2;'}">
													${esc(SHORT[c] || c)}
												</button>
											`).join('')}
										</div>
									` : ''}
								</div>
							` : ''}
						</div>

						<!-- Customer Insights Card -->
						<div class="cofv3-det-card" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
							<div style="display: flex; justify-content: space-between; align-items: center;">
								<b style="font-size: 13px;">Customer Insights</b>
								<span data-act="view-customer" style="font-size: 11px; color: #2f4de0; font-weight: 700; cursor: pointer;">View Customer →</span>
							</div>
							<div class="cofv3-det-insights-grid" style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px 8px; margin-top: 10px;">
								${insights.map(n => `
									<div style="display: flex; gap: 8px; align-items: flex-start; min-width: 0;">
										<span style="${n.ico}">
											<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
												<path d="${n.path}"></path>
											</svg>
										</span>
										<span style="min-width: 0;">
											<b style="display: block; font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap;">${esc(n.v)}</b>
											<span style="display: block; font-size: 10.5px; color: #6b7190; line-height: 1.3;">${esc(n.l)}</span>
										</span>
									</div>
								`).join('')}
							</div>
						</div>

						<!-- Approval Timeline Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
							<b style="font-size: 13px;">Approval Timeline</b>
							<div style="margin-top: 10px;">
								${timeline.map(s => `
									<div style="display: flex; gap: 10px;">
										<div style="display: flex; flex-direction: column; align-items: center;">
											<span style="${s.dotStyle}"></span>
											<span style="${s.lineStyle}"></span>
										</div>
										<div style="padding-bottom: 12px;">
											<b style="display: block; font-size: 12px;">${esc(s.title)}</b>
											<span style="font-size: 11px; color: #8a90ad;">${esc(s.sub)}</span>
										</div>
									</div>
								`).join('')}
							</div>
						</div>

						<!-- Order Flow Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
							<b style="font-size: 13px;">Order Flow</b>
							<div style="display: flex; flex-direction: column; margin-top: 8px;">
								${orderFlow.map(f => {
									const isClickable = f.id && f.id !== '—' && f.id !== 'None' && f.id !== 'Not created';
									return `
									<div class="cof-order-flow-row" data-order-flow-tag="${esc(f.tag)}" data-order-flow-id="${esc(f.id)}" style="display: flex; align-items: center; gap: 10px; padding: 7px 0; border-bottom: 1px solid #f1f3f9; ${isClickable ? 'cursor: pointer;' : ''}">
										<span style="width: 34px; text-align: center; flex-shrink: 0; background: ${f.bg}; color: ${f.c}; border-radius: 6px; padding: 2px 0; font-size: 10px; font-weight: 700;">${esc(f.tag)}</span>
										<span style="flex-grow: 1; min-width: 0;">
											<b style="display: block; font-size: 12px;">${esc(f.label)}</b>
											<span style="display: block; font-size: 11px; color: ${isClickable ? '#2f4de0; text-decoration: underline;' : '#8a90ad;'}">${esc(f.id)}${isClickable ? ' ↗' : ''}</span>
										</span>
										<span style="font-size: 11px; font-weight: 600; white-space: nowrap; color: ${f.stc};">${esc(f.state)}</span>
									</div>
								`}).join('')}
							</div>
						</div>

						<!-- Team & Access Card -->
						<div class="cofv3-side-card" id="cofv3-team-access" style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 14px 16px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.05);"></div>

						<!-- Comments Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
							<div style="display: flex; justify-content: space-between; align-items: baseline;">
								<b style="font-size: 13px; color: #161a33;">Comments</b>
								<span style="font-size: 11px; color: #8a90ad; font-weight: 500;">${comments.length} total</span>
							</div>
							<div class="cofv3-comments-list" style="display: flex; flex-direction: column; gap: 6px; margin-top: 8px;">
								${comments.length === 0 ? `<div style="color: #8a90ad; font-size: 12px; padding: 6px 0;">No comments yet.</div>` : latestComments.map(c => `
									<div style="background: #f5f7ff; border-radius: 9px; padding: 8px 10px; font-size: 12px; line-height: 1.5; color: #2a3050;">
										<div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 2px;">
											<b>${esc(c.author)}</b>
											<span style="font-size: 11px; color: #8a90ad;">${esc(c.when)}</span>
										</div>
										<div style="font-size: 12px; color: #334155; word-break: break-word;">${me.formatComment ? me.formatComment(c.content || c.text) : esc(c.text)}</div>
									</div>
								`).join('')}
							</div>
							${comments.length > 3 ? `
								<button class="cofv3-btn-subtle" data-act="view-all-comments-activity" style="margin-top: 6px; padding: 0; font-size: 11.5px; color: #2f4de0; background: none; border: none; font-weight: 600; cursor: pointer; text-align: left; display: inline-flex; align-items: center; gap: 4px;">
									View all ${comments.length} comments in Activity →
								</button>
							` : ''}
							<div class="rel-wrap" style="position: relative; margin-top: 8px; display: flex; flex-direction: column; gap: 6px;">
								<textarea id="cofv3-comment-input" placeholder="Write a comment… type @ to mention someone" style="width: 100%; border: 1px solid #d5dbec; border-radius: 9px; padding: 8px 10px; font-size: 12px; color: #161a33; height: 56px; box-sizing: border-box; resize: none;"></textarea>
								<div id="cofv3InlineMentionDropdown" class="mention-dropdown hidden"></div>
								<button data-act="post-comment" style="align-self: flex-end; height: 26px; padding: 0 10px; border-radius: 6px; border: none; background: #2f4de0; color: #ffffff; font-size: 11px; font-weight: 600; cursor: pointer;">Post Comment</button>
							</div>
						</div>

						<!-- Attachments Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px;">
							<div style="display: flex; justify-content: space-between; align-items: center;">
								<b style="font-size: 13px;">Attachments</b>
								<span data-act="upload-file" style="font-size: 11px; color: #2f4de0; font-weight: 600; cursor: pointer;">Upload</span>
							</div>
							${files.length === 0 ? `<div style="color: #8a90ad; font-size: 12px; padding: 8px 0;">No files attached.</div>` : files.map(f => {
								const ext = (f.name || f.file_name || "").split('.').pop().toUpperCase().slice(0, 4) || "FILE";
								const isPdf = ext === 'PDF';
								const iconBg = isPdf ? '#ffe4e6' : '#eff6ff';
								const iconColor = isPdf ? '#be123c' : '#2563eb';
								return `
								<div class="cofv3-att-row" data-file-url="${esc(f.url || '')}" style="display: flex; align-items: center; gap: 10px; padding: 7px 9px; background: #f8f9fe; border-radius: 8px; margin-top: 6px;">
									<span style="width: 28px; height: 28px; border-radius: 7px; background: ${iconBg}; color: ${iconColor}; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; flex-shrink: 0;">${esc(ext)}</span>
									<span class="cofv3-att-info" style="flex: 1; min-width: 0; cursor: pointer;" title="Click to view file">
										<b style="display: block; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: #161a33;" title="${esc(f.name)}">${esc(f.name)}</b>
										<span style="font-size: 10.5px; color: #8a90ad;">${esc(f.meta || '')}</span>
									</span>
									<button type="button" class="cofv3-att-del-btn" data-file-id="${esc(f.id || f.file_id || '')}" data-file-url="${esc(f.url || '')}" data-file-title="${esc(f.name)}" title="Delete attachment" style="background: none; border: none; padding: 4px; border-radius: 6px; color: #94a3b8; cursor: pointer; display: flex; align-items: center; justify-content: center; transition: color 0.15s ease;" onmouseover="this.style.color='#ef4444';" onmouseout="this.style.color='#94a3b8';">
										<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
											<polyline points="3 6 5 6 21 6"></polyline>
											<path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
											<line x1="10" y1="11" x2="10" y2="17"></line>
											<line x1="14" y1="11" x2="14" y2="17"></line>
										</svg>
									</button>
								</div>
							`;}).join('')}
						</div>

					</div>
				</div>
			</div>
		`;

		$wrap.html(html);
		this.renderDetailActivitySection(doc);
		this.renderDetailHistorySection(doc);
		this.bindDetailEvents();
		if (this.updateResponsiveMode) {
			this.updateResponsiveMode();
		}
	}

	bindDetailEvents() {
		const me = this;
		const esc = frappe.utils.escape_html;
		const $wrap = this.$content.find("#cofv3-detail-wrap");
		const doc = this.detailData ? this.detailData.doc : {};

		// Back to List
		$wrap.find('[data-act="back-to-list"]').off("click").on("click", (e) => {
			e.preventDefault();
			frappe.set_route("cof-list-v3");
		});

		// Item description (rich text) – detail view
		$wrap.find('[data-cof-det-desc]').off("click").on("click", (e) => {
			e.preventDefault();
			e.stopPropagation();
			const i = Number($(e.currentTarget).attr("data-cof-det-desc"));
			const dd = this.detailData || {};
			const row = (dd.items || [])[i];
			if (!row) return;
			const ddoc = dd.doc || {};
			const editable = this.canWrite(ddoc) && Number(ddoc.docstatus) !== 2 && !!row.row_name;
			this.openCofDescModal({
				itemName: row.name || row.item_code,
				itemCode: row.item_code,
				html: row.description || "",
				editable,
				onSave: async (html) => {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.update_cof_item_description",
						args: { name: ddoc.name, item_row_name: row.row_name, description: html },
					});
					if (res && res.message && res.message.status === "success") {
						row.description = res.message.description;
						frappe.show_alert({ message: __("Item description saved"), indicator: "green" });
						this.renderDetail(ddoc.name);
					}
				},
			});
		});

		// Subject – detail view
		$wrap.find('[data-act="cof-edit-subject"]').off("click").on("click", (e) => {
			e.preventDefault();
			const ddoc = (this.detailData && this.detailData.doc) || {};
			const d = new frappe.ui.Dialog({
				title: __("COF Subject"),
				fields: [{ fieldname: "subject", fieldtype: "Data", label: __("Subject"), reqd: 1, default: ddoc.subject || "" }],
				primary_action_label: __("Save"),
				primary_action: async (v) => {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.update_cof_subject",
						args: { name: ddoc.name, subject: v.subject },
					});
					if (res && res.message && res.message.status === "success") {
						d.hide();
						frappe.show_alert({ message: __("Subject updated"), indicator: "green" });
						this.renderDetail(ddoc.name);
					}
				},
			});
			d.show();
		});

		// Open Quotation
		$wrap.find('[data-open-qtn]').off("click").on("click", (e) => {
			const qtnId = $(e.currentTarget).data("open-qtn");
			if (qtnId) {
				frappe.set_route("quote-list-v3", qtnId);
			}
		});

		// Open Opportunity
		$wrap.find('[data-open-opp]').off("click").on("click", (e) => {
			const oppId = $(e.currentTarget).data("open-opp");
			if (oppId) {
				frappe.set_route("opp-list-v3", oppId);
			}
		});

		// Order Flow row clicks
		$wrap.find('.cof-order-flow-row').off("click").on("click", (e) => {
			const tag = $(e.currentTarget).data("order-flow-tag");
			const id = $(e.currentTarget).data("order-flow-id");
			if (!id || id === '—' || id === 'None' || id === 'Not created') return;
			if (tag === 'OPP') {
				frappe.set_route("opp-list-v3", id);
			} else if (tag === 'QTN') {
				frappe.set_route("quote-list-v3", id);
			} else if (tag === 'SO') {
				frappe.set_route("Form", "Sales Order", id);
			} else if (tag === 'PO') {
				frappe.set_route("Form", "Purchase Order", id);
			} else if (tag === 'INV') {
				frappe.set_route("Form", "Sales Invoice", id);
			}
		});

		// Stage chips preview
		$wrap.find('[data-pick-stage]').off("click").on("click", (e) => {
			e.stopPropagation();
			const picked = $(e.currentTarget).data("pick-stage");
			if (picked) {
				this.detailState.wf = picked;
				this.renderDetailUI();
			}
		});

		// Toggle Workflow Dropdown
		$wrap.find('[data-act="toggle-wf"]').off("click").on("click", (e) => {
			e.stopPropagation();
			this.detailState.wfOpen = !this.detailState.wfOpen;
			this.detailState.createOpen = false;
			this.detailState.moreOpen = false;
			this.renderDetailUI();
		});

		// Toggle More Menu
		$wrap.find('[data-act="toggle-more"]').off("click").on("click", (e) => {
			e.stopPropagation();
			this.detailState.moreOpen = !this.detailState.moreOpen;
			this.detailState.wfOpen = false;
			this.detailState.createOpen = false;
			this.renderDetailUI();
		});

		
		// Reload Detail / Refresh Detail
		$wrap.find('[data-act="reload-detail"]').off("click").on("click", () => {
			if (doc.name) {
				this.renderDetail(doc.name);
			}
		});
		$wrap.find('[data-act="refresh-detail"]').off("click").on("click", async (e) => {
			e.preventDefault();
			const $rBtn = $(e.currentTarget);
			if ($rBtn.hasClass("is-refreshing") || !doc.name) return;
			$rBtn.addClass("is-refreshing");
			try {
				this._lastLoadedRoute = null;
				await this.renderDetail(doc.name);
			} finally {
				$rBtn.removeClass("is-refreshing");
			}
		});

		// Toggle + Create Dropdown
		$wrap.find('[data-act="toggle-create"]').off("click").on("click", (e) => {
			e.stopPropagation();
			this.detailState.createOpen = !this.detailState.createOpen;
			this.detailState.wfOpen = false;
			this.detailState.moreOpen = false;
			this.renderDetailUI();
		});

		// Close detail menus on click outside
		$(document).off("click.cofv3detpop").on("click.cofv3detpop", (e) => {
			if (!$(e.target).closest('[data-act="toggle-create"], .cofv3-create-menu, [data-act="toggle-more"], [data-act="toggle-wf"], .cofv3-wf-menu').length) {
				if (this.detailState && (this.detailState.createOpen || this.detailState.moreOpen || this.detailState.wfOpen)) {
					this.detailState.createOpen = false;
					this.detailState.moreOpen = false;
					this.detailState.wfOpen = false;
					this.renderDetailUI();
				}
			}
		});

		// Create document actions
		$wrap.find('[data-create-type]').off("click").on("click", (e) => {
			const type = $(e.currentTarget).data("create-type");
			this.detailState.createOpen = false;
			const custParam = encodeURIComponent(doc.customer || '');
			if (type === 'so') {
				frappe.set_route("Form", "Sales Order", "new", { cof_id: doc.name, customer: doc.customer });
			} else if (type === 'po') {
				frappe.set_route("Form", "Purchase Order", "new", { cof_id: doc.name });
			} else if (type === 'dn') {
				frappe.set_route("Form", "Delivery Note", "new", { customer: doc.customer });
			} else if (type === 'inv') {
				frappe.set_route("Form", "Sales Invoice", "new", { customer: doc.customer });
			} else if (type === 'pe') {
				frappe.set_route("Form", "Payment Entry", "new", { party_type: "Customer", party: doc.customer });
			}
		});

		// Run Workflow Actions
		$wrap.find('[data-run-action]').off("click").on("click", (e) => {
			const actionLabel = $(e.currentTarget).data("run-action");
			const actionTo = $(e.currentTarget).data("run-to");
			const actionKind = $(e.currentTarget).data("run-kind");
			this.detailState.wfOpen = false;
			this.renderDetailUI();
			this.runWorkflowAction(actionLabel, actionTo, actionKind);
		});

		// Setup inline comment @-mention autocomplete
		const inlineMentionMap = {};
		const $inlineTa = $wrap.find("#cofv3-comment-input");
		const $inlineDd = $wrap.find("#cofv3InlineMentionDropdown");
		this.setupMentionAutocomplete($inlineTa, $inlineDd, inlineMentionMap);

		// View all comments in Activity section
		$wrap.find('[data-act="view-all-comments-activity"]').off("click").on("click", (e) => {
			e.preventDefault();
			this.renderDetailActivitySection(doc, "Comments");
			const $act = this.$content.find("#cofv3-activity-card");
			if ($act.length) {
				$act[0].scrollIntoView({ behavior: "smooth", block: "start" });
			}
		});

		// Post Comment
		$wrap.find('[data-act="post-comment"]').off("click").on("click", async () => {
			const text = $inlineTa.val().trim();
			if (!text) {
				frappe.msgprint(__("Please write a comment first."));
				return;
			}
			const $btn = $wrap.find('[data-act="post-comment"]');
			$btn.prop("disabled", true).text(__("Posting…"));
			try {
				let html = text;
				Object.keys(inlineMentionMap).forEach((nameKey) => {
					const email = inlineMentionMap[nameKey];
					const span = `<span class="mention" data-id="${esc(email)}" data-value="${esc(nameKey)}" data-denotation-char="@">@${esc(nameKey)}</span>`;
					html = html.split("@" + nameKey).join(span);
				});

				await new Promise((resolve, reject) => {
					frappe.call({
						method: "frappe.desk.form.utils.add_comment",
						args: {
							reference_doctype: "Customer Order Form",
							reference_name: doc.name,
							content: html,
							comment_email: frappe.session.user,
							comment_by: frappe.session.user_fullname || frappe.session.user
						},
						callback: (r) => (r && r.message ? resolve(r.message) : reject(new Error("Failed to post comment")))
					});
				});

				frappe.show_alert({ message: __("Comment added"), indicator: "green" });
				$inlineTa.val("");
				await this.reloadDetailActivities(doc);
				this.renderDetail(doc.name);
			} catch (err) {
				console.error("Error adding comment:", err);
				frappe.show_alert({ message: __("Failed to post comment"), indicator: "red" });
				$btn.prop("disabled", false).text(__("Post Comment"));
			}
		});

		// Upload File
		$wrap.find('[data-act="upload-file"]').off("click").on("click", () => {
			new frappe.ui.FileUploader({
				doctype: "Customer Order Form",
				docname: doc.name,
				on_success: () => {
					frappe.show_alert({ message: __("File uploaded"), indicator: "green" });
					this.renderDetail(doc.name);
				}
			});
		});

		// View Attachment
		$wrap.find(".cofv3-att-info").off("click").on("click", function (e) {
			e.preventDefault();
			const url = $(this).closest(".cofv3-att-row").data("file-url");
			if (url) window.open(url, "_blank");
		});

		// Delete Attachment with confirmation
		$wrap.find(".cofv3-att-del-btn").off("click").on("click", function (e) {
			e.preventDefault();
			e.stopPropagation();
			const fileId = $(this).data("file-id");
			const fileUrl = $(this).data("file-url");
			const fileTitle = $(this).data("file-title") || "this file";

			frappe.confirm(
				__("Are you sure you want to delete attachment <b>{0}</b>?", [frappe.utils.escape_html(fileTitle)]),
				async () => {
					try {
						await frappe.call({
							method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.delete_cof_attachment",
							args: {
								cof_name: doc.name,
								file_id: fileId,
								file_url: fileUrl
							}
						});
						frappe.show_alert({ message: __("Attachment deleted successfully!"), indicator: "green" });
						me.renderDetail(doc.name);
					} catch (err) {
						console.error("Error deleting attachment:", err);
						frappe.show_alert({
							message: __("Failed to delete attachment: {0}", [(err && err.message) || "Error"]),
							indicator: "red"
						});
					}
				}
			);
		});

		// Render Team & Access Card dynamically (parity with opp_list_v3 & quote_list_v3)
		this.renderTeamAccess(doc);

		// PDF View / Download
		$wrap.find('[data-act="pdf-view"]').off("click").on("click", () => {
			if (doc.name) {
				const pdfUrl = frappe.urllib.get_full_url(
					'/api/method/frappe.utils.print_format.download_pdf?doctype=Customer%20Order%20Form&name=' +
					encodeURIComponent(doc.name) +
					'&format=COF%20Pdf%20-%202024'
				);
				window.open(pdfUrl, '_blank');
			}
		});

		// Connections View
		$wrap.find('[data-act="connections-view"]').off("click").on("click", () => {
			this.showConnectionsDialog();
		});

		// View Customer
		$wrap.find('[data-act="view-customer"]').off("click").on("click", () => {
			if (doc.customer) {
				frappe.set_route("Form", "Customer", doc.customer);
			}
		});

		// Add Activity
		$wrap.find('[data-act="add-activity"]').off("click").on("click", () => {
			this.openActForm("Call");
		});

		// Add Contact Dialog
		$wrap.find('[data-act="add-contact"]').off("click").on("click", () => {
			this.showAddContactDialog();
		});
	}

	runWorkflowAction(label, to, kind) {
		const doc = this.detailData ? this.detailData.doc : {};
		if (!doc.name) return;
		if (!this.canWrite(doc)) {
			frappe.msgprint({
				title: __("Not Authorized"),
				message: __("You do not have write permission for this Customer Order Form."),
				indicator: "orange"
			});
			return;
		}

		// Stage-specific role authorization check
		const userRoles = frappe.user_roles || [];
		const isSystemManager = userRoles.includes("System Manager") || frappe.session.user === "Administrator";
		const isCofApproval = userRoles.includes("COF Approval");
		const isAccountsUser = userRoles.includes("Accounts User");

		const wf = doc.workflow_state || doc.status || "Draft";
		let isAuthorized = false;
		let neededRole = "System Manager";
		if (wf === "Draft") {
			isAuthorized = isSystemManager || isCofApproval;
			neededRole = "COF Approval";
		} else if (wf === "Waiting For Approval") {
			isAuthorized = isSystemManager;
			neededRole = "System Manager";
		} else {
			isAuthorized = isSystemManager || isAccountsUser;
			neededRole = "Accounts User";
		}

		if (!isAuthorized) {
			frappe.msgprint({
				title: __("Not Authorized"),
				message: __("Only {0} can change status for this stage.", [neededRole]),
				indicator: "orange"
			});
			return;
		}

		const executeAction = (remark) => {
			frappe.call({
				method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.apply_cof_workflow_action",
				args: {
					name: doc.name,
					action: label,
					remark: remark || null
				},
				freeze: true,
				freeze_message: __("Updating workflow stage…"),
				callback: (r) => {
					if (r && !r.exc) {
						frappe.show_alert({
							message: __("Workflow updated to " + to),
							indicator: "green"
						});
						this.renderDetail(doc.name);
					}
				}
			});
		};

		if (kind === 'no') {
			frappe.prompt(
				{
					fieldname: 'remark',
					fieldtype: 'Small Text',
					label: __('Rejection Remark'),
					reqd: 1
				},
				(vals) => executeAction(vals.remark),
				__('Reject Customer Order Form'),
				__('Reject')
			);
		} else if (kind === 'back') {
			frappe.prompt(
				{
					fieldname: 'remark',
					fieldtype: 'Small Text',
					label: __('Resubmit Remark / Instructions'),
					reqd: 1
				},
				(vals) => executeAction(vals.remark),
				__('Resubmit Customer Order Form'),
				__('Resubmit')
			);
		} else {
			executeAction(null);
		}
	}

	showConnectionsDialog() {
		const data = this.detailData;
		const doc = data ? data.doc : {};
		const orderFlow = (data && data.order_flow) || [];

		const d = new frappe.ui.Dialog({
			title: __("Linked Documents for {0}", [doc.name || 'COF']),
			fields: [
				{
					fieldtype: "HTML",
					fieldname: "connections_html"
				}
			]
		});

		const content = `
			<div style="display: flex; flex-direction: column; gap: 8px; font-size: 13px;">
				${orderFlow.map(f => {
					const isClickable = f.id && f.id !== '—' && f.id !== 'None' && f.id !== 'Not created';
					return `
					<div class="cof-connection-item" data-flow-tag="${f.tag}" data-flow-id="${f.id}" style="display: flex; align-items: center; justify-content: space-between; padding: 10px 12px; border: 1px solid #eef1f6; border-radius: 8px; ${isClickable ? 'cursor: pointer; background: #fafbff;' : ''}">
						<div style="display: flex; align-items: center; gap: 10px;">
							<span style="font-weight: 700; border-radius: 6px; padding: 2px 7px; font-size: 11px; background: ${f.bg}; color: ${f.c};">${f.tag}</span>
							<div>
								<b>${f.label}</b>
								<div style="font-size: 11px; color: ${isClickable ? '#2f4de0; text-decoration: underline;' : '#8a90ad;'}">${f.id}${isClickable ? ' ↗' : ''}</div>
							</div>
						</div>
						<span style="font-size: 12px; font-weight: 600; color: ${f.stc};">${f.state}</span>
					</div>
				`}).join('')}
			</div>
		`;

		d.fields_dict.connections_html.$wrapper.html(content);
		d.fields_dict.connections_html.$wrapper.find('.cof-connection-item').on('click', (e) => {
			const tag = $(e.currentTarget).data('flow-tag');
			const id = $(e.currentTarget).data('flow-id');
			if (!id || id === '—' || id === 'None' || id === 'Not created') return;
			d.hide();
			if (tag === 'OPP') {
				frappe.set_route("opp-list-v3", id);
			} else if (tag === 'QTN') {
				frappe.set_route("quote-list-v3", id);
			} else if (tag === 'SO') {
				frappe.set_route("Form", "Sales Order", id);
			} else if (tag === 'PO') {
				frappe.set_route("Form", "Purchase Order", id);
			} else if (tag === 'INV') {
				frappe.set_route("Form", "Sales Invoice", id);
			}
		});
		d.show();
	}

	brandColor(s) {
		const pal = COFV3_CUST_PALETTE;
		return pal[Math.abs((s || "").length) % pal.length];
	}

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
				method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_cof_activities",
				args: { name: doc.name }
			});
			if (res && res.message) {
				doc._activities = res.message;
				doc._audit_logs = res.message.audit_logs || doc._audit_logs || [];
				if (res.message.history) {
					if (me.detailData) {
						me.detailData.history = res.message.history;
					}
					doc.history = res.message.history;
				}
				me.renderDetailActivitySection(doc);
				me.renderDetailHistorySection(doc);
			}
		} catch (e) {
			console.error("Failed to reload COF activities:", e);
		}
	}

	renderDetailActivitySection(doc, targetTab) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const $box = me.$content.find("#cofv3-activity-card");
		if (!$box.length) return;

		me.actDoc = doc;
		if (targetTab !== undefined) me.actTab = targetTab;
		me.actTab = me.actTab || "Activity";
		me.actFF = me.actFF || "Scheduled";

		const AT = me.actTypes();
		const today = frappe.datetime.get_today();
		const acts = doc._activities || (me.detailData && me.detailData._activities) || {};
		const notesList = acts.notes || [];
		const callsList = acts.calls || [];
		const apptsList = acts.appointments || [];
		const tasksList = acts.tasks || [];
		const commentsList = acts.comments || [];

		const plain = (h) => $("<div>").html(h || "").text().trim();
		const ini = (u) => me.userFullName(u || "").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
		const fd = (s) => (s ? frappe.datetime.str_to_user((s || "").slice(0, 10)) : "");
		const tm = (s) => ((s || "").length > 10 ? s.slice(11, 16) : "");
		const dayLabel = (s) => {
			const d = (s || "").slice(0, 10);
			if (d === today) return "Today";
			if (d === frappe.datetime.add_days(today, -1)) return "Yesterday";
			return moment(d).isValid() ? moment(d).format("ddd, DD MMM") : (d || "Other");
		};
		const PEN = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path><path d="M13.5 6.5l4 4"></path></svg>`;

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
			["Comments", "Comment"]
		];

		const tabType = (TABS.find((t) => t[0] === me.actTab) || [])[1];
		const showFF = ["Call", "Appointment", "Task"].includes(tabType);

		const vis = A.filter((a) => !tabType ? a.status === "Scheduled" : a.type === tabType && (!showFF || me.actFF === "All" || a.status === me.actFF));

		const tabs = TABS.map(([k, t]) => {
			const on = me.actTab === k, c = t ? AT[t][1] : "#7c3aed", bg = t ? AT[t][0] : "#f5f3ff";
			const n = A.filter((a) => (t ? a.type === t : a.status === "Scheduled")).length;
			return `<button class="olv3-tab ${on ? "on" : ""}" data-tab="${k}" style="${on ? `border:1.5px solid ${c};background:${bg};color:${c}` : ""}">
				<i style="background:${c}"></i>${k}<em style="${on ? `color:${c}` : ""}">${n}</em></button>`;
		}).join("");

		const item = (a, last) => {
			const t = AT[a.type] || ["#f1f5f9", "#4b5270", "M12 5v14M5 12h14"];
			const sched = a.status === "Scheduled";
			const overdue = sched && (a.when || "").slice(0, 10) < today;
			const card = overdue ? "border:1px solid #fecdd3;background:#fff7f8" : sched ? `border:1px solid ${t[1]}33;background:${t[0]}66` : "border:1px solid #eef1fb;background:#fff";
			const sts = overdue ? "background:#ffe4e6;color:#be123c" : sched ? "background:#fff1d6;color:#92400e" : "background:#e3f7ee;color:#065f46";
			const when = sched ? (a.type === "Task" ? (overdue ? "Overdue" : "Due " + fd(a.when)) : fd(a.when) + (tm(a.when) ? " · " + tm(a.when) : "")) : (tm(a.when) || fd(a.when)) + " · " + me.userFullName(a.by);
			const pal = me.brandColor(a.by || "");
			return `<div class="olv3-fi">
				<span class="rail"><span class="ico" style="background:${t[0]};color:${t[1]}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg></span>${last ? "" : `<span class="ln"></span>`}</span>
				<div class="crd" style="${card}">
					${a.type === "Task" ? `<button class="tk ${sched ? "" : "done"}" data-task="${esc(a.id)}" title="${sched ? "Mark done" : "Re-open task"}">${sched ? "" : "✓"}</button>` : ""}
					<div style="flex-grow:1;min-width:0">
						<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
							<b class="ttl ${a.type === "Task" && !sched ? "strike" : ""}">${esc(a.title)}</b>
							<span class="tg" style="background:${t[0]};color:${t[1]}">${a.type}</span>
							<span class="sts" style="${sts}">${overdue ? "Overdue" : a.status}</span>
							${a.type !== "Comment" ? `<button class="olv3-act-edit" data-act-type="${a.type}" data-act-id="${esc(a.id)}" title="Edit ${a.type}">${PEN}</button>` : ""}
						</div>
						${a.body ? `<div class="body">${a.type === 'Comment' && a.bodyHtml ? a.bodyHtml : esc(a.body)}</div>` : ""}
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

		const feed = groups.map(([L, arr, c]) => `
			<div class="olv3-grp"><b style="color:${c}">${esc(L)}</b><hr><span>${arr.length} item${arr.length > 1 ? "s" : ""}</span></div>
			${arr.map((a, k) => item(a, k === arr.length - 1)).join("")}`).join("")
			|| `<div class="olv3-empty">${!tabType ? "No pending activities. You are all caught up." : "Nothing here for this filter."}</div>`;

		const nUp = A.filter((a) => a.status === "Scheduled").length;
		const nDone = A.length - nUp;

		const subBarHtml = (showFF || tabType) ? `
			<div class="olv3-sub">
				${showFF ? `
					<span style="font-size:12px;color:#8a90ad">Show</span>
					<span class="olv3-ff">
						${["Scheduled", "Completed", "All"].map((k) => `<button data-ff="${k}" class="${me.actFF === k ? "on" : ""}">${k}</button>`).join("")}
					</span>
				` : ""}
				${tabType ? `
					<button class="olv3-addact" data-addact="${tabType}" style="background:${AT[tabType][1]}">
						<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"></path></svg>
						${{ Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" }[tabType]}
					</button>
				` : ""}
			</div>
		` : "";

		$box.html(`
			<div class="olv3-head">
				<b>Activity</b>
				<span class="sub">${nUp} upcoming · ${nDone} done</span>
			</div>
			<div class="olv3-tabs">${tabs}</div>
			${subBarHtml}
			<div class="olv3-feed">${feed}</div>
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
			e.preventDefault();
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
			const a = me.acts.find((x) => x.type === "Task" && x.id === id);
			if (!a) return;
			const newStatus = a.status === "Scheduled" ? "Completed" : "Open";
			try {
				await frappe.db.set_value("Task", id, "status", newStatus);
				a.status = newStatus === "Completed" ? "Completed" : "Scheduled";
				frappe.show_alert({
					message: __(`Task marked ${newStatus.toLowerCase()}`),
					indicator: newStatus === "Completed" ? "green" : "blue"
				});
				me.renderDetailActivitySection(doc);
			} catch (err) {
				console.error("Failed to update task status:", err);
			}
		});

		$box.find(".crd").on("click", (e) => {
			if ($(e.target).closest("button, a, input").length) return;
			const $edit = $(e.currentTarget).find(".olv3-act-edit");
			if ($edit.length) {
				const type = $edit.data("actType");
				const id = $edit.data("actId");
				if (type && id) me.openActForm(type, id);
			}
		});
	}

	renderDetailHistorySection(doc, targetTab) {
		const me = this;
		const esc = frappe.utils.escape_html;
		const $box = me.$content.find("#cofv3-history-card");
		if (!$box.length) return;

		if (targetTab !== undefined) me.histTab = targetTab;
		me.histTab = me.histTab || "All";

		let rawHistory = doc.history || (me.detailData && me.detailData.history) || [];

		// If rawHistory is empty, fallback to building basic history from doc details
		if (!rawHistory.length) {
			rawHistory = [
				{
					category: "Workflow",
					title: doc.workflow_state ? `COF status: ${doc.workflow_state}` : "COF created",
					scope: "COF",
					text: doc.quotation_id ? `Linked to quotation ${doc.quotation_id}` : "Customer Order Form initialized",
					when: doc.creation ? moment(doc.creation).format("DD MMM, HH:mm") : "Recently",
					by: me.userFullName(doc.owner || "Sales")
				}
			];
		}

		const HIST_TABS = ["All", "Workflow", "Items", "Payments", "Documents"];
		const HT = {
			Workflow: ["#e8edff", "#2f4de0", "→"],
			Items: ["#fff0e2", "#c2410c", "±"],
			Payments: ["#e6f6f4", "#0f766e", "₹"],
			Documents: ["#f3e8ff", "#7c3aed", "⧉"]
		};

		const filteredHist = (me.histTab && me.histTab !== "All")
			? rawHistory.filter(h => h.category === me.histTab)
			: rawHistory;

		const histCountText = `${filteredHist.length} ${filteredHist.length === 1 ? 'change' : 'changes'} logged`;

		$box.html(`
			<div style="display: flex; align-items: baseline; gap: 8px; margin-bottom: 12px;">
				<b style="font-size: 13.5px; font-weight: 700; color: #161a33;">COF History</b>
				<span style="font-size: 11px; color: #6b7190;">${histCountText}</span>
			</div>

			<!-- Filter Tabs Pills -->
			<div class="cofv3-hist-filter-tabs" style="display: flex; gap: 6px; margin-bottom: 12px; flex-wrap: wrap;">
				${HIST_TABS.map(l => {
					const on = me.histTab === l;
					return `
					<button data-hist-tab="${l}" style="height: 26px; padding: 0 12px; border-radius: 7px; font-size: 11px; font-weight: 600; cursor: pointer; transition: all 0.15s ease; ${on ? 'border: 1.5px solid #2f4de0; background: #eef2ff; color: #1d2b86;' : 'border: 1px solid #e6e9f2; background: #ffffff; color: #4b5270;'}">
						${l}
					</button>
					`;
				}).join('')}
			</div>

			<!-- Timeline Entries List -->
			<div class="cofv3-hist-list" style="display: flex; flex-direction: column;">
				${filteredHist.length === 0 ? `
					<div style="padding: 24px 0; text-align: center; color: #8a90ad; font-size: 12px; font-style: italic;">No changes logged for this category.</div>
				` : filteredHist.map((h, i) => {
					const isLast = i === filteredHist.length - 1;
					const ht = HT[h.category] || HT.Workflow;
					return `
					<div style="display: flex; gap: 10px; align-items: stretch;">
						<span style="display: flex; flex-direction: column; align-items: center; width: 26px; flex-shrink: 0;">
							<span style="width: 26px; height: 26px; border-radius: 8px; background: ${ht[0]}; color: ${ht[1]}; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; flex-shrink: 0;">
								${ht[2]}
							</span>
							${isLast ? '' : '<span style="flex-grow: 1; width: 2px; background: #eef1fb; margin: 4px 0; min-height: 18px;"></span>'}
						</span>
						<div style="flex-grow: 1; min-width: 0; margin-bottom: 8px; padding: 8px 12px; border-radius: 10px; border: 1px solid #eef1fb; background: #ffffff;">
							<div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
								<b style="font-size: 12px; color: #161a33;">${esc(h.title)}</b>
								<span style="font-size: 10px; font-weight: 600; color: #8a90ad; background: #f8f9fe; padding: 1px 6px; border-radius: 4px;">${esc(h.scope || 'COF')}</span>
								<span style="margin-left: auto; font-size: 10.5px; color: #8a90ad; white-space: nowrap;">${esc(h.when || '')}${h.by ? ' · ' + esc(h.by) : ''}</span>
							</div>
							<div style="font-size: 11.5px; color: #4b5270; margin-top: 3px; line-height: 1.4; word-break: break-word;">
								${esc(h.text || '')}
							</div>
						</div>
					</div>
					`;
				}).join('')}
			</div>
		`);

		$box.find("[data-hist-tab]").on("click", (e) => {
			me.histTab = $(e.currentTarget).data("histTab");
			me.renderDetailHistorySection(doc);
		});
	}

	formatComment(raw) {
		if (!raw) return "";
		let text = String(raw).trim();
		if (text.includes("&lt;") && text.includes("&gt;")) {
			text = $("<div>").html(text).text();
		}
		if (/<span[^>]*class=["']mention["'][^>]*>/i.test(text)) {
			text = text.replace(/<span[^>]*class=["']mention["'][^>]*>(.*?)<\/span>/gi, '<span class="mention">$1</span>');
			text = text.replace(/<\/?(?:div|p)[^>]*>/gi, " ");
			text = text.replace(new RegExp("<(?!\\/?(?:span|a|br)\\b)[^>]+>", "gi"), "");
			return text.replace(/\s+/g, " ").trim();
		}
		if (/<[a-z][\s\S]*>/i.test(text)) {
			const plain = $("<div>").html(text).text().trim();
			return frappe.utils.escape_html(plain).replace(/\n/g, "<br>");
		}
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

		$ta.off("keydown.cofv3m").on("keydown.cofv3m", (e) => {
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

		$ta.off("input.cofv3m keyup.cofv3m").on("input.cofv3m keyup.cofv3m", async (e) => {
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

			const coords = me._getCaretCoordinates(ta, caret);
			const taOffsetTop = ta.offsetTop || 0;
			const taOffsetLeft = ta.offsetLeft || 0;
			const rect = ta.getBoundingClientRect();
			const spaceBelow = window.innerHeight - rect.bottom;
			let ddTop;
			if (spaceBelow < 210 && rect.top > 210) {
				ddTop = Math.max(10, taOffsetTop - 195);
			} else {
				ddTop = taOffsetTop + (ta.offsetHeight || 54) + 4;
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

		const ns = "cofv3mClose_" + ($ta.attr("id") || Math.random().toString(36).substring(2, 7));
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
		const t = AT[type] || ["#f1f5f9", "#2f4de0", "M12 5v14M5 12h14"];
		const doc = (me.detailData && me.detailData.doc) || me.currentDoc || {};
		const today = frappe.datetime.get_today();

		const TITLE = isEdit ? `Edit ${type}` : { Note: "Add note", Call: "Log call", Appointment: "Schedule appointment", Task: "Add task", Comment: "Add comment" }[type] || `Add ${type}`;
		const BTN_LABEL = isEdit ? "Save changes" : (type === "Call" ? "Log call" : { Note: "Save note", Appointment: "Schedule", Task: "Add task", Comment: "Post comment" }[type] || "Save");
		const contact = doc.contact_display || doc.contact_person || (doc.contact_list && doc.contact_list[0] ? (doc.contact_list[0].user_name) : "");
		const segs = (name, optsList, on) => `<div class="seg" data-seg="${name}">${optsList.map(([v, dot]) => `<button data-v="${v}" class="${v === on ? "on" : ""}">${dot ? `<i style="background:${dot}"></i>` : ""}${v}</button>`).join("")}</div>`;

		let currentSP = doc._current_sales_person || doc.custom_sales_person || doc.sales_person || "";
		if (!currentSP && type === "Call") {
			try {
				const spRes = await frappe.call({
					method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_user_sales_person"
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
			Note: `<div><div class="sec">NOTE <span style="color:#be123c">*</span></div><textarea data-k="text" style="height:140px" placeholder="Write a note about this Customer Order Form..."></textarea></div>`,
			Call: `
				<div><div class="sec">CALL STATUS</div>${segs("callSt", [["Scheduled", "#2f4de0"], ["Held", "#047857"], ["Cancelled", "#be123c"]], "Held")}</div>
				<div style="margin-top:8px"><div class="sec">DIRECTION</div>${segs("dir", [["Outbound"], ["Inbound"]], "Outbound")}</div>
				<div style="margin-top:8px"><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Follow-up call regarding COF delivery / payment"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">START DATE</div><input type="date" data-k="date" value="${today}"></div>
					<div><div class="sec">START TIME</div><input type="time" data-k="time" value="${moment().format("HH:mm")}"></div>
				</div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">END DATE</div><input type="date" data-k="end_date" value="${today}"></div>
					<div><div class="sec">END TIME</div><input type="time" data-k="end_time" value="${moment().add(15, "minutes").format("HH:mm")}"></div>
				</div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">RELATED TO (CUSTOMER)</div><input value="${esc(doc.customer_name || doc.customer || "")}" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
					<div><div class="sec">SALES TEAM</div><input data-k="sales_team" value="${esc(currentSP || doc.sales_person || frappe.session.user_fullname || frappe.session.user)}" readonly style="background:#f8fafc;color:#6b7280;cursor:default;"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">CONTACT PERSON</div><div data-contact-host></div></div>
				<div style="margin-top:8px"><div class="sec">DESCRIPTION / SUMMARY</div><textarea data-k="body" placeholder="Call notes, discussion summary, next steps…"></textarea></div>`,
			Appointment: `
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. COF review meeting, delivery alignment"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">DATE <span style="color:#be123c">*</span></div><input type="date" data-k="date" value="${frappe.datetime.add_days(today, 1)}"></div>
					<div><div class="sec">TIME <span style="color:#be123c">*</span></div><input type="time" data-k="time" value="11:00"></div>
				</div>
				<div class="when"></div>
				<div class="g2" style="margin-top:8px">
					<div><div class="sec">CUSTOMER</div><div class="cust"><span class="av">${esc((doc.customer_name || doc.customer || "?").slice(0, 2).toUpperCase())}</span>
						<span><b style="color:#2f4de0">${esc(doc.customer_name || doc.customer || "")}</b><div class="s">${esc(contact)}</div></span></div></div>
					<div><div class="sec">CUSTOMER PHONE</div><input data-k="phone" value="${esc(doc.contact_mobile || (doc.contact_list && doc.contact_list[0] ? doc.contact_list[0].mobile_no : ""))}" placeholder="Phone number"></div>
				</div>
				<div style="margin-top:8px"><div class="sec">CUSTOMER EMAIL <span style="color:#be123c">*</span></div><input type="email" data-k="email" value="${esc(doc.contact_email || (doc.contact_list && doc.contact_list[0] ? doc.contact_list[0].email_id : ""))}" placeholder="customer@email.com"></div>
				<div style="margin-top:8px"><div class="sec">PARTICIPANTS</div><div data-ms="pp"></div></div>
				<div style="margin-top:8px"><div class="sec">DETAILS / AGENDA</div><textarea data-k="body" placeholder="Appointment agenda, location, meeting link…"></textarea></div>`,
			Task: `
				<div><div class="sec">SUBJECT <span style="color:#be123c">*</span></div><input data-k="text" placeholder="e.g. Check inward material, verify payment receipt"></div>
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
					<textarea data-k="text" id="cofv3CommentText" style="height:140px" placeholder="Write a comment… type @ to mention someone"></textarea>
					<div id="cofv3MentionDropdown" class="mention-dropdown hidden"></div>
				</div>`,
		};

		$(".olv3-ov").remove();
		const $ov = $(`
			<div class="olv3-ov">
				<div class="olv3-dlg olv3-af ${type === 'Comment' ? 'olv3-af-comment' : ''}" style="--ac:${t[1]};--acbg:${t[0]}" role="dialog" aria-label="${TITLE}">
					<div class="hd" style="background:${t[0]};border-bottom:none;align-items:center">
						<span class="ico" style="color:${t[1]}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${t[2]}"></path></svg></span>
						<div style="flex-grow:1"><div class="ttl" style="color:${t[1]}">${TITLE}</div>
						<div style="font-size:13px;color:#5b6180;margin-top:2px">${esc(doc.name)} · ${esc(doc.customer_name || doc.customer || "")}</div></div>
						<button class="x" data-act="close" aria-label="Close">×</button>
					</div>
					<div class="bd">${BODY[type] || ""}</div>
					<div class="ft">
						<button class="c" data-act="close">Cancel</button>
						<button class="s" data-act="save" style="background:${t[1]}">${BTN_LABEL}</button>
					</div>
				</div>
			</div>`).appendTo("body");

		const close = () => { $ov.remove(); $(document).off("keydown.cofv3af"); };
		$(document).on("keydown.cofv3af", (e) => { if (e.key === "Escape") close(); });
		$ov.on("mousedown", (e) => { if (e.target === $ov[0]) close(); });
		$ov.on("click", '[data-act="close"]', close);

		const val = (k) => ($ov.find(`[data-k="${k}"]`).val() || "").trim();
		const seg = (n) => $ov.find(`[data-seg="${n}"] button.on`).data("v");
		$ov.on("click", ".seg button", (e) => { $(e.currentTarget).addClass("on").siblings().removeClass("on"); syncBtn(); });
		const syncWhen = () => {
			const d = val("date"), tmVal = val("time");
			$ov.find(".when").text(d ? (type === "Task" ? "Due " : "") + moment(`${d} ${tmVal || "00:00"}`).format("ddd, DD MMM · h:mm A") : "");
		};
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
				parties: [{ type: "Customer", name: doc.customer || doc.customer_name }],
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
			const $dd = $ov.find("#cofv3MentionDropdown");
			const $ta = $ov.find("#cofv3CommentText");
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
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.save_cof_crm_note",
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
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.save_cof_call",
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
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.save_cof_appointment",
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
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.save_cof_task",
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
								reference_doctype: "Customer Order Form",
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

	showAddContactDialog() {
		const doc = this.detailData ? this.detailData.doc : {};
		const d = new frappe.ui.Dialog({
			title: __("Add Contact"),
			fields: [
				{
					label: __("Contact Name"),
					fieldname: "name",
					fieldtype: "Data",
					reqd: 1
				},
				{
					label: __("Email"),
					fieldname: "email",
					fieldtype: "Data"
				},
				{
					label: __("Phone"),
					fieldname: "phone",
					fieldtype: "Data"
				},
				{
					label: __("Designation"),
					fieldname: "designation",
					fieldtype: "Data"
				}
			],
			primary_action_label: __("Add Contact"),
			primary_action: async (vals) => {
				try {
					await frappe.call({
						method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.add_cof_contact",
						args: {
							name: doc.name,
							contact_name: vals.name,
							email: vals.email || "",
							phone: vals.phone || "",
							designation: vals.designation || ""
						}
					});
					d.hide();
					frappe.show_alert({ message: __("Contact added"), indicator: "green" });
					this.renderDetail(doc.name);
				} catch (err) {
					console.error("Failed to add contact:", err);
				}
			}
		});
		d.show();
	}

	/* ==========================================================================
	   New Customer Order Form (COF) 6-Step Wizard (from coflistv3list.md)
	   ========================================================================== */
	async renderNewForm() {
		const me = this;
		const $content = (this.$content && this.$content.length) ? this.$content : $("#support-page-content");
		this.$content = $content;
		const $wrap = $content.find("#cofv3-new-wrap");
		if ($wrap.length) {
			$wrap.html(`<div class="cofv3-loading" style="padding:40px;text-align:center;font-size:14px;color:#6b7190;">Loading New COF…</div>`).show();
		}

		// Default initial state
		const today = frappe.datetime ? frappe.datetime.get_today() : new Date().toISOString().split("T")[0];
		const defaultState = {
			step: 1,
			poNo: "",
			subject: "",
			subjectTouched: false,
			poDate: today,
			delDate: "",
			priority: "Medium [1 Week]",
			pay: "adv",
			quotation_pay_preset: "adv",
			quotation_pay_label: "100% advance",
			quotation_milestones: [["Advance", 100, "on order", "#2f4de0"]],
			custom_schedule: [["Advance", 100, "on order", "#2f4de0"]],
			payment_terms_template: "",
			payment_terms: "",
			note: "",
			contacts: [],
			customer_contacts: [],
			billing_address: null,
			shipping_address: null,
			company_address: null,
			customer_addresses: [],
			company_addresses: [],
			tax: "Output GST In-state - 64NS TG",
			quotation_id: "",
			opportunity_id: "",
			customer: "",
			customer_title: "",
			sales_person: (frappe.session && frappe.session.user_fullname) || (frappe.user && frappe.user.full_name()) || "Sales",
			company: (frappe.defaults && frappe.defaults.get_default("company")) || "64 Network Security Pvt Ltd - TG",
			company_address_line: "Madhapur, Hyderabad, Telangana 500081",
			approver: "Suresh M.",
			poAttachment: null,
			rawItems: [],
			cData: [],
			aData: [],
			extraAttachments: [],
			availableQuotations: [],
			taxOptions: ["Output GST In-state - 64NS TG", "Output GST Out-state - 64NS TG"]
		};

		me.newFormState = Object.assign({}, defaultState);

		// Helper to format address lines
		const cleanAddr = (txt) => String(txt || "").replace(/<br\s*\/?>/gi, ", ").replace(/\n+/g, ", ").trim();

		// Check URL parameters for customer or quotation prefill
		const urlParams = new URLSearchParams(window.location.search || "");
		let urlQuote = urlParams.get("quotation") || urlParams.get("quotation_id") || "";
		let customerParam = urlParams.get("customer") || urlParams.get("party_name") || urlParams.get("customer_name") || "";

		// Also check JSON ?filters= in case opened via standard Frappe filter URL
		const filtersRaw = urlParams.get("filters");
		if (filtersRaw && (!urlQuote || !customerParam)) {
			try {
				let parsedFilters = JSON.parse(filtersRaw);
				if (!Array.isArray(parsedFilters)) parsedFilters = JSON.parse(decodeURIComponent(filtersRaw));
				if (Array.isArray(parsedFilters)) {
					parsedFilters.forEach(f => {
						if (!f) return;
						let fn = "", val = "";
						if (Array.isArray(f)) {
							if (f.length >= 4) { fn = f[1]; val = f[3]; }
							else if (f.length === 3) { fn = f[0]; val = f[2]; }
						} else if (typeof f === "object") {
							fn = f.fieldname; val = f.value;
						}
						if ((fn === "customer" || fn === "party_name" || fn === "customer_name") && !customerParam) {
							customerParam = Array.isArray(val) ? val[0] : val;
						} else if ((fn === "quotation" || fn === "quotation_id") && !urlQuote) {
							urlQuote = Array.isArray(val) ? val[0] : val;
						}
					});
				}
			} catch (e) {}
		}

		if (urlParams.get("po_no") || urlParams.get("po_number")) {
			me.newFormState.poNo = urlParams.get("po_no") || urlParams.get("po_number");
		}
		if (urlParams.get("priority")) {
			me.newFormState.priority = urlParams.get("priority");
		}

		// 1. Check if passed from quote_list_v3 stash or state or URL
		const stash = frappe._cofFromQuotation;
		let quotationToFetch = stash ? (stash.quotation_id || stash.name) : (urlQuote || (me.newFormState ? me.newFormState.quotation_id : null));

		if (!quotationToFetch && customerParam) {
			await me.selectNewCofCustomer(customerParam);
			return;
		}

		if (!quotationToFetch) {
			// A quotation is strictly required to create a COF
			me.promptSelectQuotationForNewCof(true);
			return;
		}

		// Immediately map fields from stash so quotation data is directly bound
		if (stash) {
			if (stash.quotation_id) me.newFormState.quotation_id = stash.quotation_id;
			if (stash.subject) me.newFormState.subject = stash.subject;
			if (stash.customer) me.newFormState.customer = stash.customer;
			if (stash.customer_name || stash.customer_title || stash.customer) {
				me.newFormState.customer_title = stash.customer_name || stash.customer_title || stash.customer;
			}
			if (stash.company) me.newFormState.company = stash.company;
			if (stash.sales_person) me.newFormState.sales_person = stash.sales_person;
			if (stash.opportunity) me.newFormState.opportunity_id = stash.opportunity;

			if (stash.items && stash.items.length) {
				me.newFormState.rawItems = stash.items.map(it => {
					const qty = Number(it.qty) || 1;
					const rate = Number(it.rate) || 0;
					const buyRate = Number(it.buy != null ? it.buy : (it.purchase_rate != null ? it.purchase_rate : rate * 0.7));
					const orcAmt = Number(it.orc != null ? it.orc : (it.orc_amount != null ? it.orc_amount : 0));
					return {
						item_code: it.item_code || "",
						name: it.name || it.item_name || it.item_code || "Item",
						desc: it.desc || it.description || "",
						brand: it.brand || "Fortinet",
						type: it.type || it.opportunity_type || it.renewal_status || "New",
						deliv: it.deliv || "Hardware",
						sq: (it.sq && it.sq !== "—") ? it.sq : (it.supplier_quotation || ""),
						qty: qty,
						rate: rate,
						buy: buyRate,
						orc: orcAmt
					};
				});
			}

			if (stash.contact_list && stash.contact_list.length) {
				me.newFormState.contacts = stash.contact_list.map((c, idx) => {
					const fn = c.full_name || c.user_name || c.name || "Contact";
					const words = String(fn).split(" ").filter(Boolean);
					const ini = (words[0] ? words[0][0] : "") + (words[1] ? words[1][0] : "");
					return {
						name: c.user_name || c.name || fn,
						docname: c.user_name || c.name || "",
						full_name: fn,
						initials: ini.toUpperCase() || "CT",
						email: c.email_id || "",
						role: c.designation || "Contact",
						phone: c.mobile_no || "",
						is_primary: !!(c.poc || (stash.contact_person && (c.user_name === stash.contact_person || c.name === stash.contact_person))),
						selected: true
					};
				});
				if (!me.newFormState.contacts.some(c => c.is_primary) && me.newFormState.contacts.length) {
					me.newFormState.contacts[0].is_primary = true;
				}
				me.newFormState.customer_contacts = me.newFormState.contacts.slice();
			}

			if (stash.customer_address || stash.address_display) {
				const disp = cleanAddr(stash.address_display) || stash.customer_address || "";
				me.newFormState.billing_address = {
					name: stash.customer_address || "",
					title: stash.customer_name || stash.customer || "Billing Address",
					display: disp,
					line: disp,
					gstin: "",
					is_primary: true
				};
				me.newFormState.customer_addresses = [me.newFormState.billing_address];
			}
			if (stash.shipping_address_name || stash.shipping_address) {
				const sdisp = cleanAddr(stash.shipping_address) || (me.newFormState.billing_address ? me.newFormState.billing_address.display : "");
				me.newFormState.shipping_address = {
					name: stash.shipping_address_name || (me.newFormState.billing_address ? me.newFormState.billing_address.name : ""),
					title: stash.customer_name || stash.customer || "Shipping Address",
					display: sdisp,
					line: sdisp,
					gstin: "",
					is_shipping: true
				};
				if (stash.shipping_address_name && (!me.newFormState.billing_address || stash.shipping_address_name !== me.newFormState.billing_address.name)) {
					me.newFormState.customer_addresses.push(me.newFormState.shipping_address);
				}
			} else if (me.newFormState.billing_address) {
				me.newFormState.shipping_address = me.newFormState.billing_address;
			}

			if (stash.company_address || stash.company_address_display) {
				const cdisp = cleanAddr(stash.company_address_display) || stash.company || "Madhapur, Hyderabad, Telangana 500081";
				me.newFormState.company_address = {
					name: stash.company_address || "",
					title: stash.company || "Company Address",
					display: cdisp,
					line: cdisp,
					gstin: "36AAACZ3151C1ZO",
					is_primary: true
				};
				me.newFormState.company_addresses = [me.newFormState.company_address];
			}
			me.applyQuotationPaymentTerms(stash);
		}

		// 2. Fetch metadata from backend
		try {
			const metaRes = await frappe.call({
				method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_new_cof_meta",
				args: { quotation: quotationToFetch }
			});
			if (metaRes && metaRes.message) {
				const m = metaRes.message;
				if (m.approver) me.newFormState.approver = m.approver;
				if (m.quotations) me.newFormState.availableQuotations = m.quotations;
				if (m.tax_templates && m.tax_templates.length) me.newFormState.taxOptions = m.tax_templates;
				if (m.quote_data) {
					const qd = m.quote_data;
					if (qd.quotation_id) me.newFormState.quotation_id = qd.quotation_id;
					if (qd.subject && !me.newFormState.subjectTouched) me.newFormState.subject = qd.subject;
					if (qd.opportunity) me.newFormState.opportunity_id = qd.opportunity;
					if (qd.customer) me.newFormState.customer = qd.customer;
					if (qd.customer_title) me.newFormState.customer_title = qd.customer_title;
					if (qd.sales_person) me.newFormState.sales_person = qd.sales_person;
					if (qd.company) me.newFormState.company = qd.company;
					if (qd.company_address_line) me.newFormState.company_address_line = qd.company_address_line;
					if (qd.tax_template) me.newFormState.tax = qd.tax_template;

					if (qd.items && qd.items.length) {
						me.newFormState.rawItems = qd.items;
					}

					// Contacts
					if (qd.contacts && qd.contacts.length) {
						me.newFormState.contacts = qd.contacts.map(c => Object.assign({}, c, {
							full_name: c.full_name || c.name,
							initials: c.initials || me.ini(c.full_name || c.name),
							selected: c.selected !== undefined ? !!c.selected : true
						}));
					}
					if (qd.customer_contacts && qd.customer_contacts.length) {
						me.newFormState.customer_contacts = qd.customer_contacts.map(c => Object.assign({}, c, {
							full_name: c.full_name || c.name,
							initials: c.initials || me.ini(c.full_name || c.name)
						}));
					} else if (me.newFormState.contacts && me.newFormState.contacts.length) {
						me.newFormState.customer_contacts = me.newFormState.contacts.slice();
					}

					// Addresses
					if (qd.billing_address) me.newFormState.billing_address = qd.billing_address;
					if (qd.shipping_address) me.newFormState.shipping_address = qd.shipping_address;
					if (qd.company_address) me.newFormState.company_address = qd.company_address;
					if (qd.customer_addresses) me.newFormState.customer_addresses = qd.customer_addresses;
					if (qd.company_addresses) me.newFormState.company_addresses = qd.company_addresses;

					if (qd.files && qd.files.length) {
						me.newFormState.extraAttachments = qd.files.map(f => ({
							name: f.file_name,
							size: `${f.file_size} · from the quotation`
						}));
					}

					me.applyQuotationPaymentTerms(qd);
				}
			}
		} catch (e) {
			console.warn("Could not load new cof meta:", e);
		}

		// Ensure clean arrays and default company address without fake mock data
		if (!me.newFormState.rawItems) me.newFormState.rawItems = [];
		if (!me.newFormState.contacts) me.newFormState.contacts = [];
		if (!me.newFormState.customer_contacts) me.newFormState.customer_contacts = [];
		if (!me.newFormState.customer_addresses) me.newFormState.customer_addresses = [];
		if (!me.newFormState.company_address) {
			me.newFormState.company_address = {
				name: "Company Address",
				title: me.newFormState.company || "64 Network Security Pvt Ltd - TG",
				display: "5th Floor, Kolluri House, JayaPrakash Nagar, Hyderabad, Telangana 500073",
				line: "5th Floor, Kolluri House, JayaPrakash Nagar, Hyderabad, Telangana 500073",
				gstin: "36AAACZ3151C1ZO",
				is_primary: true
			};
		}
		if (!me.newFormState.company_addresses || !me.newFormState.company_addresses.length) {
			me.newFormState.company_addresses = [me.newFormState.company_address];
		}

		// If customer is set, ensure customerQuotations are loaded
		if (me.newFormState.customer) {
			try {
				const qres = await frappe.call({
					method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_customer_quotations",
					args: { customer: me.newFormState.customer }
				});
				if (qres && qres.message) {
					me.newFormState.customerQuotations = qres.message;
				}
			} catch (e) {}
		}

		if (frappe._cofFromQuotation) {
			frappe._cofFromQuotation = null;
		}

		me.renderNewFormDOM();
	}

	renderNewFormDOM() {
		try {
			const me = this;
			const S = me.newFormState;
			if (!S) return;
			const esc = frappe.utils.escape_html;
			const $wrap = (this.$content && this.$content.length ? this.$content : $("#support-page-content")).find("#cofv3-new-wrap");
			if (!$wrap.length) return;

			const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
			const r0 = (n) => "₹" + Math.round(Number(n || 0)).toLocaleString("en-IN");
			const lakh = (n) => "₹" + (Number(n || 0) / 100000).toFixed(2) + "L";

			const TY = { New: ["#e8edff", "#2f4de0"], Renewal: ["#d9f7ea", "#065f46"] };
			const DV = { Hardware: ["#fff0e2", "#c2410c"], Subscription: ["#f3e8ff", "#7c3aed"], "Cloud service": ["#e0f2fe", "#0369a1"], "Perpetual license": ["#fce7f3", "#be185d"] };
			const chip = (c) => `font-size: 10px; font-weight: 600; border-radius: 5px; padding: 1px 6px; background: ${(c && c[0]) || "#f1f3f9"}; color: ${(c && c[1]) || "#4b5270"};`;

			let net = 0, tB = 0, tO = 0;
			const rawItems = (S.rawItems && S.rawItems.length) ? S.rawItems : [];
			const items = rawItems.map((it, i) => {
				const qty = Number(it.qty) || 1;
				const rate = Number(it.rate) || 0;
				const buyRate = Number(it.buy != null ? it.buy : (it.purchase_rate != null ? it.purchase_rate : rate * 0.7));
				const orc = Number(it.orc || it.orc_amount || 0);
				const sell = qty * rate;
				const buy = qty * buyRate;
				const m = sell - buy - orc;
				const mp = sell > 0 ? (m / sell * 100) : 0;
				net += sell;
				tB += buy;
				tO += orc;
				const tone = mp >= 20 ? ["#047857", "#d9f7ea"] : mp >= 10 ? ["#b45309", "#fff1d6"] : ["#be123c", "#ffe0e3"];
				const itemType = it.type || it.opportunity_type || "New";
				const itemDeliv = it.deliv || "Hardware";
				return {
					idx: i + 1,
					name: it.name || it.item_name || it.item_code || "Item",
					desc: me.cofPlain(it.desc || it.description || ""),
					descHtml: it.desc || it.description || "",
					rawIdx: i,
					brand: it.brand || "Fortinet",
					type: itemType,
					deliv: itemDeliv,
					sq: (it.sq && it.sq !== "—") ? it.sq : (it.supplier_quotation || ""),
					qty: qty,
					rateText: inr(rate),
					sellText: inr(sell),
					buyText: inr(buy),
					orcText: orc ? inr(orc) : "—",
					marginText: r0(m),
					mpText: mp.toFixed(1) + "%",
					typeStyle: chip(TY[itemType] || TY.New),
					delStyle: chip(DV[itemDeliv] || DV.Hardware),
					mStyle: `display: block; color: ${tone[0]}`,
					mpStyle: `display: inline-block; margin-top: 2px; font-size: 10px; font-weight: 700; border-radius: 999px; padding: 0 6px; background: ${tone[1]}; color: ${tone[0]}`
				};
			});

			const tM = net - tB - tO;
			const gst = net * 0.18;
			const grand = net + gst;

			const NUM = "font-family: 'DM Sans', system-ui, sans-serif; font-variant-numeric: tabular-nums; letter-spacing: -0.01em; font-size: 18px; font-weight: 700; white-space: nowrap; color: ";
			const kpis = [
				{ v: lakh(net), l: "Net total", box: "min-width: 0; background: #eef2ff; border-radius: 10px; padding: 10px 12px", valStyle: NUM + "#1d2b86" },
				{ v: lakh(gst), l: "GST 18%", box: "min-width: 0; background: #f1f3f9; border-radius: 10px; padding: 10px 12px", valStyle: NUM + "#2a3050" },
				{ v: lakh(grand), l: "Grand total", box: "min-width: 0; background: #f3e8ff; border-radius: 10px; padding: 10px 12px", valStyle: NUM + "#5b21b6" },
				{ v: lakh(tB), l: "Total buying", box: "min-width: 0; background: #fff0e2; border-radius: 10px; padding: 10px 12px", valStyle: NUM + "#7c2d12" },
				{ v: lakh(tM), l: "Margin · " + (net > 0 ? (tM / net * 100).toFixed(1) : "0.0") + "%", box: "min-width: 0; background: #d9f7ea; border-radius: 10px; padding: 10px 12px", valStyle: NUM + "#065f46" },
				{ v: r0(tO), l: "ORC payable", box: "min-width: 0; background: #e6f6f4; border-radius: 10px; padding: 10px 12px", valStyle: NUM + "#134e4a" }
			];

			const customLabel = S.quotation_pay_label && S.quotation_pay_preset === "custom"
				? S.quotation_pay_label
				: "Custom";
			const customMilestones = (S.custom_schedule && S.custom_schedule.length)
				? S.custom_schedule
				: [["Advance", 30, "on order", "#2f4de0"], ["On delivery", 50, "on delivery", "#14b8a6"], ["After install", 20, "30 days after install", "#f59e0b"]];

			const qDelDays = S.delDays || 15;
			const qDelDue = `${qDelDays} days after delivery`;

			const PAY = {
				adv: ["100% advance", [["Advance", 100, "on order", "#2f4de0"]]],
				del: [
					(S.quotation_pay_preset === "del" && S.quotation_pay_label) ? S.quotation_pay_label : (S.delDays ? `100% on delivery (${S.delDays} days)` : "100% on delivery"),
					(S.quotation_pay_preset === "del" && S.quotation_milestones && S.quotation_milestones.length)
						? S.quotation_milestones
						: [["On delivery", 100, qDelDue, "#14b8a6"]]
				],
				split: [
					(S.quotation_pay_preset === "split" && S.quotation_pay_label) ? S.quotation_pay_label : (S.delDays ? `50% advance · 50% on delivery (${S.delDays} days)` : "50% advance · 50% on delivery"),
					(S.quotation_pay_preset === "split" && S.quotation_milestones && S.quotation_milestones.length)
						? S.quotation_milestones
						: [["Advance", 50, "on order", "#2f4de0"], ["On delivery", 50, qDelDue, "#14b8a6"]]
				],
				custom: [
					(S.quotation_pay_preset === "custom" && S.quotation_pay_label) ? S.quotation_pay_label : customLabel,
					(S.quotation_pay_preset === "custom" && S.quotation_milestones && S.quotation_milestones.length)
						? S.quotation_milestones
						: customMilestones
				]
			};
			const payKey = (PAY[S.pay] ? S.pay : (S.quotation_pay_preset || "adv"));
			const payDiffers = payKey !== (S.quotation_pay_preset || "adv");
			const schedule = (PAY[payKey] || PAY[S.quotation_pay_preset] || PAY.adv)[1].map(r => ({
				label: r[0],
				pct: r[1],
				pctText: r[1] + "%",
				due: r[2],
				amt: r0(grand * r[1] / 100),
				due_date: r[4] || null,
				sw: `width: 9px; height: 9px; border-radius: 3px; background: ${r[3] || '#2f4de0'}`,
				bar: `width: ${r[1]}%; background: ${r[3] || '#2f4de0'}; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700`
			}));

			const contacts = S.contacts || [];
			const incl = contacts.filter(c => c.selected).length;

			// Validation checks
			const primaryContactObj = contacts.find(c => c.is_primary && c.selected) || contacts.find(c => c.is_primary) || contacts.find(c => c.selected) || contacts[0] || {};
			const hasPrimary = !!(primaryContactObj && (primaryContactObj.full_name || primaryContactObj.name));
			const billAddr = S.billing_address;
			const shipAddr = S.shipping_address;
			const compAddr = S.company_address;
			const hasBillAddr = !!(billAddr && (billAddr.title || billAddr.name || billAddr.display));
			const hasShipAddr = !!(shipAddr && (shipAddr.title || shipAddr.name || shipAddr.display));

			const CK = [
				["Subject", !!(S.subject || "").trim(), ""],
				["Customer PO number", !!(S.poNo || "").trim(), ""],
				["PO date", !!S.poDate, ""],
				["PO attachment", !!S.poAttachment, (S.poAttachment ? S.poAttachment.name : "")],
				["Primary contact", hasPrimary, (primaryContactObj.full_name || primaryContactObj.name || "")],
				["Billing & shipping address", !!(hasBillAddr && hasShipAddr), ""],
				["Payment terms", true, payDiffers ? "needs extra approval" : "same as quotation", payDiffers]
			];
		const okN = CK.filter(c => c[1]).length;
		const ready = okN === CK.length;
		const missing = CK.filter(c => !c[1]).map(c => c[0]);

		const pill = (ok) => `font-size: 11px; font-weight: 700; border-radius: 999px; padding: 2px 9px; background: ${ok ? "#d9f7ea" : "#fff1d6"}; color: ${ok ? "#065f46" : "#92400e"}; white-space: nowrap;`;
		const readyPill = pill(ready);
		const readyText = ready ? "● Ready to send" : `● ${CK.length - okN} required field${CK.length - okN > 1 ? "s" : ""} missing`;

		const cur = S.step || 1;
		const M = [
			["Order", "Order details", [0, 1, 2]],
			["Contacts", "Contacts", [3]],
			["Address", "Addresses", [4]],
			["Items", "Items & taxes", []],
			["Payment", "Payment terms", [5]],
			["Review", "Review", []]
		];

		const stepsHtml = M.map((m, i) => {
			const n = i + 1;
			const miss = m[2].some(k => !CK[k][1]);
			const warn = m[2].some(k => CK[k][3]);
			const done = n < cur;
			const now = n === cur;
			const mark = miss && !now ? "!" : done ? "✓" : now ? "●" : String(n);
			const sub = miss ? "Missing" : warn ? "Needs approval" : done ? "Done" : now ? "In progress" : "";
			const subColor = miss ? "#be123c" : warn ? "#b45309" : done ? "#047857" : "#2f4de0";

			const lineStyle = i ? `position: absolute; top: 10px; right: 50%; width: 100%; height: 2px; background: ${n <= cur ? '#10b981' : '#e3e7f3'};` : `display: none;`;
			const dotStyle = `position: relative; z-index: 1; width: 20px; height: 20px; border-radius: 50%; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; ${miss && !now ? 'background: #e11d48; color: #ffffff;' : done ? 'background: #10b981; color: #ffffff;' : now ? 'background: #ffffff; color: #2f4de0; border: 2px solid #2f4de0; box-shadow: 0 0 0 4px rgba(47,77,224,0.12);' : 'background: #f1f3f9; color: #9aa1bd;'}`;
			const labelColor = now ? "#2f4de0" : done ? "#161a33" : "#6b7190";

			return `
				<button data-go-step="${n}" style="flex: 1; display: flex; flex-direction: column; align-items: center; position: relative; min-width: 0; text-align: center; border: none; background: transparent; padding: 0; cursor: pointer;">
					<span style="${lineStyle}"></span>
					<span style="${dotStyle}">${mark}</span>
					<span style="font-size: 11px; margin-top: 5px; font-weight: 600; white-space: nowrap; color: ${labelColor};">${m[0]}</span>
					<span style="font-size: 10px; font-weight: 700; margin-top: 2px; color: ${subColor};">${sub}</span>
				</button>
			`;
		}).join("");

		// Format date helper
		const fd = (d) => {
			if (!d) return "";
			const dt = new Date(d);
			return isNaN(dt.getTime()) ? d : dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
		};

		// Step HTML generation
		let stepContentHtml = "";
		if (cur === 1) {
			// Step 1: Locked Quotation & Customer + Order Details
			const inPoNoBorder = (S.poNo || "").trim() ? "#dde2f3" : "#fda4af; background: #fff5f6";
			const inSubjectBorder = (S.subject || "").trim() ? "#dde2f3" : "#fda4af; background: #fff5f6";
			const inPoDateBorder = S.poDate ? "#dde2f3" : "#fda4af; background: #fff5f6";

			stepContentHtml = `
				<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 14px 16px;">
					<!-- Section 1: Linked Quotation & Customer (Locked/Read-Only) -->
					<div id="cof-quotation-summary-card" style="margin-bottom: 14px; padding: 12px 14px; border: 1.5px solid #dbeafe; border-radius: 10px; background: #f8faff;">
						<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
							<div style="display: flex; align-items: center; gap: 8px;">
								<span style="display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; border-radius: 6px; background: #eff6ff; color: #2563eb; font-size: 11px;">🔒</span>
								<b style="font-size: 13px; color: #1e3a8a;">Quotation &amp; Customer Information</b>
							</div>
							<span style="font-size: 10.5px; font-weight: 700; color: #1d4ed8; background: #dbeafe; padding: 2px 8px; border-radius: 4px;">FROM SUBMITTED QUOTATION</span>
						</div>
						<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px 14px; font-size: 11.5px;">
							<div>
								<span style="display: block; font-size: 10.5px; color: #64748b; font-weight: 600;">Quotation ID</span>
								<b style="color: #2563eb; cursor: pointer; display: inline-flex; align-items: center; gap: 3px;" data-act="open-qtn">${esc(S.quotation_id || '—')} ↗</b>
							</div>
							<div style="grid-column: span 2;">
								<span style="display: block; font-size: 10.5px; color: #64748b; font-weight: 600;">Customer</span>
								<b style="color: #0f172a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; display: block;" title="${esc(S.customer_title || S.customer)}">${esc(S.customer_title || S.customer || '—')}</b>
							</div>
							<div>
								<span style="display: block; font-size: 10.5px; color: #64748b; font-weight: 600;">Linked Opportunity</span>
								${S.opportunity_id ? `<b style="color: #2563eb; cursor: pointer;" data-act="open-opp">${esc(S.opportunity_id)} ↗</b>` : `<span style="color: #94a3b8;">—</span>`}
							</div>
						</div>
					</div>

					<!-- Section 2: Order Details -->
					<div style="display: flex; justify-content: space-between; align-items: center">
						<b style="font-size: 13px">Order Details</b>
						<span style="font-size: 11px; color: #8a90ad"><span style="color: #be123c">*</span> required</span>
					</div>
					<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px 12px; margin-top: 12px">
						<label style="grid-column: 1 / -1; display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190">
							<span>Subject <span style="color: #be123c">*</span> <span style="font-weight: 500; color: #8a90ad">· ${S.quotation_id ? "from " + esc(S.quotation_id) + ", editable" : "short title for this order"}</span></span>
							<input class="ei" id="cof-in-subject" value="${esc(S.subject || '')}" maxlength="140" placeholder="e.g. FortiGate 200F renewal with 3-year UTP bundle" style="height: 32px; box-sizing: border-box; border-radius: 8px; padding: 0 9px; font-size: 12px; color: #161a33; background: #ffffff; border: 1px solid ${inSubjectBorder}">
						</label>
						<label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190">
							<span>Customer PO number <span style="color: #be123c">*</span></span>
							<input class="ei" id="cof-in-pono" value="${esc(S.poNo || '')}" placeholder="e.g. PO-2025-001" style="height: 32px; box-sizing: border-box; border-radius: 8px; padding: 0 9px; font-size: 12px; color: #161a33; background: #ffffff; border: 1px solid ${inPoNoBorder}">
						</label>
						<label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190">
							<span>PO date <span style="color: #be123c">*</span></span>
							<input class="ei" type="date" id="cof-in-podate" value="${esc(S.poDate || '')}" style="height: 32px; box-sizing: border-box; border-radius: 8px; padding: 0 9px; font-size: 12px; color: #161a33; background: #ffffff; border: 1px solid ${inPoDateBorder}">
						</label>
						<label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190">
							Expected delivery
							<input class="ei" type="date" id="cof-in-deldate" value="${esc(S.delDate || '')}" style="height: 32px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 8px; padding: 0 9px; font-size: 12px; color: #161a33; background: #ffffff">
						</label>
						<label style="display: flex; flex-direction: column; gap: 4px; font-size: 11px; font-weight: 600; color: #6b7190">
							Priority
							<select class="ei" id="cof-in-priority" style="height: 32px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 8px; padding: 0 8px; font-size: 12px; color: #161a33; background: #ffffff">
								<option value="Normal [10 Days]" ${S.priority === 'Normal [10 Days]' || S.priority === 'Low' ? 'selected' : ''}>Normal [10 Days]</option>
								<option value="Medium [1 Week]" ${S.priority === 'Medium [1 Week]' || S.priority === 'Medium' ? 'selected' : ''}>Medium [1 Week]</option>
								<option value="High [3-4 Days]" ${S.priority === 'High [3-4 Days]' || S.priority === 'High' ? 'selected' : ''}>High [3-4 Days]</option>
								<option value="Same Day [Today]" ${S.priority === 'Same Day [Today]' ? 'selected' : ''}>Same Day [Today]</option>
								<option value="Offer Priority" ${S.priority === 'Offer Priority' ? 'selected' : ''}>Offer Priority</option>
								<option value="Back to Back [4-6 Weeks]" ${S.priority === 'Back to Back [4-6 Weeks]' ? 'selected' : ''}>Back to Back [4-6 Weeks]</option>
							</select>
						</label>
					</div>

					<!-- Section 3: PO Attachment (Mandatory) -->
					${S.poAttachment ? `
						<div style="display: flex; align-items: center; gap: 10px; margin-top: 14px; padding: 10px 14px; border: 1.5px solid #bfdbfe; border-radius: 9px; background: #eff6ff">
							<span style="width: 32px; height: 32px; border-radius: 8px; background: #fee2e2; color: #be123c; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex-shrink: 0">PDF</span>
							<span style="flex-grow: 1; min-width: 0">
								<b style="display: block; font-size: 12px; color: #1e3a8a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(S.poAttachment.name)}</b>
								<span style="font-size: 10.5px; color: #64748b">Customer PO · ${esc(S.poAttachment.size || 'Attached')} · <span style="color: #059669; font-weight: 700;">✓ Attached</span></span>
							</span>
							<button id="cof-btn-replace-po" style="height: 28px; padding: 0 12px; border-radius: 6px; border: 1px solid #cbd5e1; background: #ffffff; color: #2a3050; font-size: 11px; font-weight: 600; cursor: pointer">Replace</button>
							<button id="cof-btn-remove-po" style="height: 28px; padding: 0 10px; border-radius: 6px; border: 1px solid #fecdd3; background: #fff1f2; color: #e11d48; font-size: 11px; font-weight: 600; cursor: pointer" title="Remove PO file">Remove</button>
						</div>
					` : `
						<div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 14px; padding: 12px 14px; border: 1.5px dashed #f87171; border-radius: 9px; background: #fff1f2">
							<div style="display: flex; align-items: center; gap: 10px">
								<span style="width: 32px; height: 32px; border-radius: 8px; background: #fee2e2; color: #be123c; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; flex-shrink: 0">PDF</span>
								<div>
									<b style="display: block; font-size: 12px; color: #991b1b">Customer Purchase Order (PO) <span style="color: #be123c">*</span></b>
									<span style="font-size: 11px; color: #b91c1c">Upload customer confirmed PO copy · <span style="font-weight: 700;">Mandatory attachment</span></span>
								</div>
							</div>
							<button id="cof-btn-upload-po" style="height: 30px; padding: 0 14px; border-radius: 7px; border: 1.5px solid #2f4de0; background: #2f4de0; color: #ffffff; font-size: 11.5px; font-weight: 700; cursor: pointer; display: flex; align-items: center; gap: 6px">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
								Upload PO Copy *
							</button>
						</div>
					`}
				</div>
			`;
		} else if (cur === 2) {
			// Step 2: Contacts
			const contactsListHtml = contacts.length ? contacts.map((c, idx) => {
				const isSel = !!c.selected;
				const isPrim = !!c.is_primary;
				return `
					<div class="new-wiz-contact-card ${isSel ? 'selected' : ''}" data-c-idx="${idx}">
						<input type="checkbox" class="new-wiz-contact-chk" data-c-idx="${idx}" ${isSel ? 'checked' : ''} />
						<div class="new-wiz-contact-avatar">${esc(c.initials || me.ini(c.full_name || c.name || 'CT'))}</div>
						<div class="new-wiz-contact-info">
							<div class="new-wiz-contact-name-row">
								<span class="new-wiz-contact-name">${esc(c.full_name || c.name)}</span>
								${isPrim ? '<span class="new-wiz-primary-badge">PRIMARY</span>' : ''}
							</div>
							<div class="new-wiz-contact-email">${esc(c.email || '—')}</div>
							<div class="new-wiz-contact-phone">${esc(c.phone || '')}${c.phone && c.role ? ' · ' : ''}${esc(c.role || '')}</div>
						</div>
						${!isPrim ? `<button type="button" class="new-wiz-btn-primary-set" data-set-prim="${idx}">Set primary</button>` : ''}
						<button type="button" class="new-wiz-contact-remove" data-del-con="${idx}" title="Remove contact">&times;</button>
					</div>
				`;
			}).join("") : `
				<div style="grid-column: 1 / -1; border: 2px dashed #cbd5e1; border-radius: 12px; padding: 32px 20px; text-align: center; color: #94a3b8; background: #f8fafc;">
					<div style="font-size: 26px; margin-bottom: 6px;">👥</div>
					<div style="font-size: 13.5px; font-weight: 600; color: #475569;">No contacts added to this order form yet</div>
					<div style="font-size: 12px; margin-top: 4px; color: #94a3b8;">Click <b>+ Add contact</b> above to pick contacts from the customer profile.</div>
				</div>
			`;

			stepContentHtml = `
				<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 14px 16px;">
					<div class="new-wiz-subhead-row">
						<span class="new-wiz-subhead-text">Contacts linked to the customer. Pick who should receive order updates.</span>
						<button type="button" class="new-wiz-btn-outline-sm" id="new-wiz-add-contact">+ Add contact</button>
					</div>
					<div class="new-wiz-contacts-grid" id="new-wiz-contacts-grid">
						${contactsListHtml}
					</div>
				</div>
			`;
		} else if (cur === 3) {
			// Step 3: Addresses
			const formatAddrCard = (addr, placeholder) => {
				if (!addr || (!addr.title && !addr.name && !addr.display && !addr.line)) {
					return `<div class="new-wiz-addr-placeholder" style="color:#94a3b8;font-size:12px;font-style:italic;">${esc(placeholder)}</div>`;
				}
				const title = esc(addr.title || addr.name || "");
				const lines = me._formatAddressDisplay(addr.display || addr.line || "");
				const gstin = addr.gstin ? `<div class="new-wiz-addr-gstin">GSTIN ${esc(addr.gstin)}</div>` : "";
				return `
					<div class="new-wiz-addr-name">${title}</div>
					<div class="new-wiz-addr-lines">${lines}</div>
					${gstin}
				`;
			};

			const billBody = formatAddrCard(S.billing_address, 'No billing address selected. Click "Change" to select.');
			const shipBody = formatAddrCard(S.shipping_address, 'No shipping address selected. Click "Change" to select.');
			const compBody = formatAddrCard(S.company_address, 'No company address selected. Click "Change" to select.');

			stepContentHtml = `
				<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 14px 16px;">
					<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
						<b style="font-size: 13px;">Addresses</b>
						<span style="font-size: 11px; color: #8a90ad;">Billing, shipping and company address</span>
					</div>
					<div class="new-wiz-addresses-row">
						<!-- Billing Address Card -->
						<div class="new-wiz-addr-card" id="new-wiz-billing-card">
							<div class="new-wiz-addr-card-top">
								<div class="new-wiz-addr-type-tag">
									<span class="new-wiz-addr-icon billing">
										<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
									</span>
									<span>BILLING ADDRESS</span>
								</div>
								<button type="button" class="new-wiz-addr-change" data-addr-slot="billing">Change</button>
							</div>
							<div class="new-wiz-addr-body" id="new-wiz-billing-body">
								${billBody}
							</div>
						</div>

						<!-- Shipping Address Card -->
						<div class="new-wiz-addr-card" id="new-wiz-shipping-card">
							<div class="new-wiz-addr-card-top">
								<div class="new-wiz-addr-type-tag">
									<span class="new-wiz-addr-icon shipping">
										<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
									</span>
									<span>SHIPPING ADDRESS</span>
								</div>
								<button type="button" class="new-wiz-addr-change" data-addr-slot="shipping">Change</button>
							</div>
							<div class="new-wiz-addr-body" id="new-wiz-shipping-body">
								${shipBody}
							</div>
						</div>

						<!-- Company Address Card -->
						<div class="new-wiz-addr-card" id="new-wiz-company-card">
							<div class="new-wiz-addr-card-top">
								<div class="new-wiz-addr-type-tag">
									<span class="new-wiz-addr-icon company">
										<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><line x1="9" y1="22" x2="9" y2="22.01"></line><line x1="15" y1="22" x2="15" y2="22.01"></line><line x1="9" y1="18" x2="9" y2="18.01"></line><line x1="15" y1="18" x2="15" y2="18.01"></line><line x1="9" y1="14" x2="9" y2="14.01"></line><line x1="15" y1="14" x2="15" y2="14.01"></line><line x1="9" y1="10" x2="9" y2="10.01"></line><line x1="15" y1="10" x2="15" y2="10.01"></line><line x1="9" y1="6" x2="9" y2="6.01"></line><line x1="15" y1="6" x2="15" y2="6.01"></line></svg>
									</span>
									<span>COMPANY ADDRESS</span>
								</div>
								<button type="button" class="new-wiz-addr-change" data-addr-slot="company">Change</button>
							</div>
							<div class="new-wiz-addr-body" id="new-wiz-company-body">
								${compBody}
							</div>
						</div>
					</div>
				</div>
			`;
		} else if (cur === 4) {
			// Step 4: Items & taxes
			if (!items.length) {
				stepContentHtml = `
					<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 40px 20px; text-align: center;">
						<div style="font-size: 32px; margin-bottom: 8px;">📦</div>
						<div style="font-size: 14px; font-weight: 700; color: #161a33;">No order items loaded yet</div>
						<div style="font-size: 12px; color: #6b7190; margin-top: 4px; max-width: 420px; margin-left: auto; margin-right: auto;">
							Select a confirmed Quotation in Step 1 to automatically load all line items, rates, buy rates, and calculate margins &amp; taxes.
						</div>
						<button data-go-step="1" style="margin-top: 14px; height: 32px; padding: 0 16px; border-radius: 8px; border: none; background: #2f4de0; color: #ffffff; font-size: 12px; font-weight: 700; cursor: pointer;">
							← Go to Step 1 &amp; Select Quotation
						</button>
					</div>
				`;
			} else {
				const taxOptionsHtml = (S.taxOptions || ["Output GST In-state - 64NS TG", "Output GST Out-state - 64NS TG"]).map(v => `<option value="${esc(v)}" ${v === S.tax ? 'selected' : ''}>${esc(v)}</option>`).join("");
				const isOutState = String(S.tax || '').includes("Out-state") || String(S.tax || '').includes("IGST");
				const taxRowsHtml = isOutState ? `
					<div style="display: flex; justify-content: space-between; padding: 3px 0"><span style="color: #6b7190">IGST 18%</span><b>${r0(net * 0.18)}</b></div>
				` : `
					<div style="display: flex; justify-content: space-between; padding: 3px 0"><span style="color: #6b7190">CGST 9%</span><b>${r0(net * 0.09)}</b></div>
					<div style="display: flex; justify-content: space-between; padding: 3px 0"><span style="color: #6b7190">SGST 9%</span><b>${r0(net * 0.09)}</b></div>
				`;

				const itemsRowsHtml = items.map(it => `
					<div style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 40px 96px 104px 104px 84px 108px 34px; gap: 8px; align-items: center; padding: 9px 16px; border-bottom: 1px solid #f1f3f9; font-variant-numeric: tabular-nums">
						<span style="color: #6b7190">${it.idx}</span>
						<span style="min-width: 0">
							<b style="display: block; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(it.name)}</b>
							<span style="display: block; font-size: 11px; color: #6b7190; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(it.desc)}</span>
							<span style="display: flex; flex-wrap: wrap; gap: 4px; align-items: center; margin-top: 4px">
								<span style="font-size: 10.5px; color: #8a90ad">${esc(it.brand)}</span>
								<span style="${it.typeStyle}">${esc(it.type)}</span>
								<span style="${it.delStyle}">${esc(it.deliv)}</span>
								${it.sq && it.sq !== '—' ? `<span style="font-size: 10px; font-weight: 600; border-radius: 5px; padding: 1px 6px; background: #eef2ff; color: #2f4de0">SQ ${esc(it.sq)}</span>` : ''}
							</span>
						</span>
						<span style="text-align: right">${it.qty}</span>
						<span style="text-align: right">${it.rateText}</span>
						<b style="text-align: right; color: #2f4de0">${it.sellText}</b>
						<span style="text-align: right; color: #4b5270">${it.buyText}</span>
						<span style="text-align: right; color: #4b5270">${it.orcText}</span>
						<span style="text-align: right">
							<b style="${it.mStyle}">${it.marginText}</b>
							<span style="${it.mpStyle}">${it.mpText}</span>
						</span>
						<span style="display: flex; justify-content: center">${me.cofDescBtn(it.rawIdx, it.descHtml, 'data-cof-new-desc')}</span>
					</div>
				`).join("");

				stepContentHtml = `
					<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; overflow: hidden">
						<div style="display: flex; justify-content: space-between; align-items: center; padding: 10px 16px">
							<b style="font-size: 13px">Order Items <span style="color: #8a90ad; font-weight: 500">(${items.length})</span> <span style="font-size: 11px; font-weight: 500; color: #6b7190">· fetched from ${esc(S.quotation_id || 'Quotation')}</span></b>
							<label style="display: flex; align-items: center; gap: 8px; font-size: 11px; font-weight: 600; color: #6b7190">
								Tax template
								<select class="ei" id="cof-sel-tax" style="height: 28px; border: 1px solid #dde2f3; border-radius: 7px; padding: 0 8px; font-size: 11px; font-weight: 600; color: #161a33; background: #ffffff">
									${taxOptionsHtml}
								</select>
							</label>
						</div>
						<div style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 40px 96px 104px 104px 84px 108px 34px; gap: 8px; padding: 7px 16px; background: #f6f8fc; border-top: 1px solid #eef1f6; border-bottom: 1px solid #eef1f6; font-size: 10px; font-weight: 600; color: #6b7190; letter-spacing: 0.3px">
							<span>#</span><span>ITEM</span><span style="text-align: right">QTY</span><span style="text-align: right">RATE</span><span style="text-align: right">SELL AMT</span><span style="text-align: right">BUY AMT</span><span style="text-align: right">ORC</span><span style="text-align: right">MARGIN</span><span style="text-align: center">DESC</span>
						</div>
						${itemsRowsHtml}
						<div style="display: flex; justify-content: flex-end; padding: 10px 16px 12px">
							<div style="width: 280px; font-size: 12px; font-variant-numeric: tabular-nums">
								<div style="display: flex; justify-content: space-between; padding: 3px 0"><span style="color: #6b7190">Net total</span><b>${inr(net)}</b></div>
								${taxRowsHtml}
								<div style="display: flex; justify-content: space-between; align-items: baseline; padding: 7px 0 0; margin-top: 4px; border-top: 1px solid #e6e9f2">
									<span style="color: #6b7190">Grand total</span>
									<b style="font-size: 16px; color: #1d2b86">${inr(grand)}</b>
								</div>
							</div>
						</div>
					</div>
				`;
			}
		} else if (cur === 5) {
			// Step 5: Payment Terms
			const payButtonsHtml = Object.keys(PAY).map(k => {
				const isSel = S.pay === k;
				const btnStyle = isSel
					? "height: 30px; padding: 0 12px; border-radius: 8px; font-size: 11.5px; font-weight: 600; border: 1.5px solid #2f4de0; background: #eef2ff; color: #1d2b86; cursor: pointer"
					: "height: 30px; padding: 0 12px; border-radius: 8px; font-size: 11.5px; font-weight: 600; border: 1px solid #e6e9f2; background: #ffffff; color: #4b5270; cursor: pointer";
				return `<button data-pick-pay="${k}" style="${btnStyle}">${PAY[k][0]}</button>`;
			}).join("");

			const barHtml = schedule.map(s => `<div style="${s.bar}">${s.pctText}</div>`).join("");
			const rowsHtml = schedule.map(s => `
				<div style="display: grid; grid-template-columns: 9px minmax(0, 1fr) auto; gap: 8px; align-items: center; font-size: 11.5px">
					<span style="${s.sw}"></span>
					<span style="color: #4b5270"><b style="color: #161a33">${s.label}</b> · ${s.pct}% · ${s.due}</span>
					<b style="font-variant-numeric: tabular-nums">${s.amt}</b>
				</div>
			`).join("");

			stepContentHtml = `
				<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 14px 16px;">
					<div style="display: flex; justify-content: space-between; align-items: center">
						<b style="font-size: 13px">Payment Terms</b>
						<span style="font-size: 11px; color: #6b7190">Quotation had: <b>${esc(S.quotation_pay_label || PAY[S.quotation_pay_preset || 'adv']?.[0] || '100% advance')}</b></span>
					</div>
					<div style="display: flex; gap: 6px; margin-top: 10px; flex-wrap: wrap">
						${payButtonsHtml}
					</div>
					<div style="display: flex; height: 26px; border-radius: 7px; overflow: hidden; gap: 3px; margin-top: 12px">
						${barHtml}
					</div>
					<div style="display: flex; flex-direction: column; gap: 8px; margin-top: 12px">
						${rowsHtml}
					</div>
					${payDiffers ? `
						<div style="margin-top: 12px; background: #fffaf0; border: 1px solid #fde7cf; color: #8a4b08; border-radius: 9px; padding: 8px 12px; font-size: 11.5px">
							Different from the quotation (which had <b>${esc(S.quotation_pay_label || '100% advance')}</b>), so this COF will require <b>payment terms approval</b>.
						</div>
					` : `
						<div style="margin-top: 12px; background: #f0fdf4; border: 1px solid #bbf7d0; color: #166534; border-radius: 9px; padding: 8px 12px; font-size: 11.5px">
							✓ Matches the submitted quotation payment terms (<b>${esc(S.quotation_pay_label || PAY[payKey][0])}</b>).
						</div>
					`}
				</div>
			`;
		} else if (cur === 6) {
			// Step 6: Review
			const rvBannerBg = ready ? "background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46" : "background: #fff1f2; border: 1px solid #fecdd3; color: #9f1239";
			const rvBannerIcoBg = ready ? "#10b981" : "#e11d48";
			const rvBannerMark = ready ? "✓" : "!";
			const rvBannerTitle = ready ? "Ready to save as draft" : `${missing.length} required field${missing.length > 1 ? 's' : ''} missing`;
			const rvBannerSub = ready
				? `COF will be saved as Draft. You can review all details and submit for approval from the COF details view.`
				: `Fill in: ${missing.join(', ')}. Use Edit on the card below.`;

			const badge = (keys) => {
				const miss = keys.some(k => !CK[k][1]);
				const warn = keys.some(k => CK[k][3]);
				return {
					badge: miss ? "Missing" : warn ? "Needs approval" : "✓ Complete",
					badgeStyle: `font-size: 10px; font-weight: 700; border-radius: 999px; padding: 1px 8px; ${miss ? 'background: #ffe0e3; color: #9f1239' : warn ? 'background: #fff1d6; color: #92400e' : 'background: #d9f7ea; color: #065f46'}`
				};
			};

			const bOrd = badge([0, 1, 2]);
			const bPay = badge([5]);
			const bCon = badge([3]);
			const bAdr = badge([4]);
			const bItm = badge([]);

			const vsOk = "display: block; font-size: 12px; margin-top: 1px; color: #161a33";
			const vsBad = "display: block; font-size: 12px; margin-top: 1px; color: #be123c";

			const orderRowsHtml = [
				["Subject", (S.subject || "").trim()],
				["Customer PO number", (S.poNo || "").trim()],
				["PO date", fd(S.poDate)],
				["Expected delivery", fd(S.delDate) || "—"],
				["Priority", S.priority]
			].map(f => `
				<span style="min-width: 0">
					<span style="display: block; font-size: 10.5px; font-weight: 600; color: #8a90ad">${f[0]}</span>
					<b style="${f[1] ? vsOk : vsBad}">${esc(f[1] || 'Missing')}</b>
				</span>
			`).join("");

			const rvContactsHtml = (S.contacts || []).filter(c => c.selected).map(c => {
				const prim = !!c.is_primary;
				const contactSub = [c.role, c.email || c.phone].filter(Boolean).join(" · ") || "—";
				return `
					<div style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f1f3f9">
						<span class="new-wiz-contact-avatar" style="width: 26px; height: 26px; font-size: 9.5px;">${esc(c.initials || me.ini(c.full_name || c.name || 'CT'))}</span>
						<span style="flex-grow: 1; min-width: 0">
							<b style="font-size: 12px">${esc(c.full_name || c.name)}</b>
							<span style="display: block; font-size: 11px; color: #6b7190; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(contactSub)}</span>
						</span>
						${prim ? `<span class="new-wiz-primary-badge" style="font-size: 8.5px; padding: 1px 6px;">PRIMARY</span>` : ''}
					</div>
				`;
			}).join("") || `<div style="padding: 8px 0; color: #94a3b8; font-size: 11px; font-style: italic;">No contacts selected</div>`;

			const billAddrObj = S.billing_address || { title: "Billing Address", display: "—" };
			const shipAddrObj = S.shipping_address || { title: "Shipping Address", display: "—" };

			const scheduleBarReview = schedule.map(s => `<div style="${s.bar}">${s.pctText}</div>`).join("");
			const scheduleRowsReview = schedule.map(s => `
				<div style="display: grid; grid-template-columns: 9px minmax(0, 1fr) auto; gap: 8px; align-items: center; font-size: 11.5px">
					<span style="${s.sw}"></span>
					<span style="color: #4b5270"><b style="color: #161a33">${s.label}</b> · ${s.due}</span>
					<b style="font-variant-numeric: tabular-nums">${s.amt}</b>
				</div>
			`).join("");

			const condensedItemsHtml = items.map(it => `
				<div style="display: grid; grid-template-columns: minmax(0, 1fr) 50px 120px 80px; gap: 10px; align-items: center; padding: 7px 0; border-bottom: 1px solid #f6f7fb; font-size: 12px; font-variant-numeric: tabular-nums">
					<span style="min-width: 0">
						<span style="display: flex; align-items: center; gap: 6px; min-width: 0">
							<b style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(it.name)}</b>
							<span style="${it.typeStyle}">${esc(it.type)}</span>
						</span>
						<span style="display: block; font-size: 10.5px; color: #8a90ad; margin-top: 1px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(it.desc)}</span>
					</span>
					<span style="text-align: right">${it.qty}</span>
					<b style="text-align: right">${it.sellText}</b>
					<span style="text-align: right"><span style="${it.mpStyle}">${it.mpText}</span></span>
				</div>
			`).join("");

			const isOutState = String(S.tax || '').includes("Out-state") || String(S.tax || '').includes("IGST");
			const taxLinesReview = isOutState
				? `<span style="color: #6b7190">IGST 18% <b style="color: #161a33">${r0(net * 0.18)}</b></span>`
				: `<span style="color: #6b7190">CGST 9% <b style="color: #161a33">${r0(net * 0.09)}</b></span><span style="color: #6b7190">SGST 9% <b style="color: #161a33">${r0(net * 0.09)}</b></span>`;

			stepContentHtml = `
				<div style="display: flex; flex-direction: column; gap: 10px">
					<div style="display: flex; align-items: center; gap: 12px; border-radius: 12px; padding: 12px 14px; ${rvBannerBg}">
						<span style="width: 30px; height: 30px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 700; color: #ffffff; background: ${rvBannerIcoBg}">${rvBannerMark}</span>
						<span style="flex-grow: 1">
							<b style="display: block; font-size: 13px">${esc(rvBannerTitle)}</b>
							<span style="display: block; font-size: 11.5px; margin-top: 1px">${esc(rvBannerSub)}</span>
						</span>
					</div>

					<div style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px">
						<!-- Card 1: Order details -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
							<div style="display: flex; align-items: center; gap: 8px">
								<span style="width: 26px; height: 26px; border-radius: 7px; background: #eef2ff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">PO</span>
								<b style="font-size: 13px">Order details</b>
								<span style="${bOrd.badgeStyle}">${bOrd.badge}</span>
								<button data-go-step="1" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700; cursor: pointer">✎ Edit</button>
							</div>
							<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px 14px; margin-top: 10px">
								${orderRowsHtml}
							</div>
							${S.poAttachment ? `
								<div style="display: flex; align-items: center; gap: 8px; margin-top: 10px; padding: 6px 8px; border-radius: 8px; background: #f8f9fe">
									<span style="width: 22px; height: 22px; border-radius: 6px; background: #ffe4e6; color: #be123c; display: flex; align-items: center; justify-content: center; font-size: 8px; font-weight: 700">PDF</span>
									<span style="font-size: 11.5px; font-weight: 600">${esc(S.poAttachment.name)}</span>
									<span style="font-size: 10.5px; color: #8a90ad">${esc(S.poAttachment.size || 'Attached')}</span>
								</div>
							` : `
								<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; padding: 6px 8px; border-radius: 8px; background: #fff1f2; border: 1px dashed #fecdd3">
									<span style="font-size: 11px; color: #be123c; font-weight: 600">PO copy not attached</span>
									<button data-go-step="1" style="border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700; cursor: pointer">+ Upload</button>
								</div>
							`}
						</div>

						<!-- Card 2: Payment terms -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
							<div style="display: flex; align-items: center; gap: 8px">
								<span style="width: 26px; height: 26px; border-radius: 7px; background: #d9f7ea; color: #047857; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">PAY</span>
								<b style="font-size: 13px">Payment terms</b>
								<span style="${bPay.badgeStyle}">${bPay.badge}</span>
								<button data-go-step="5" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700; cursor: pointer">✎ Edit</button>
							</div>
							<div style="display: flex; height: 22px; border-radius: 6px; overflow: hidden; gap: 3px; margin-top: 10px">
								${scheduleBarReview}
							</div>
							<div style="display: flex; flex-direction: column; gap: 6px; margin-top: 10px">
								${scheduleRowsReview}
							</div>
							${payDiffers ? `<div style="margin-top: 8px; font-size: 11px; color: #b45309; font-weight: 600">Differs from the quotation · needs payment terms approval</div>` : ''}
						</div>

						<!-- Card 3: Contacts -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
							<div style="display: flex; align-items: center; gap: 8px">
								<span style="width: 26px; height: 26px; border-radius: 7px; background: #fff0e2; color: #c2410c; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">CT</span>
								<b style="font-size: 13px">Contacts</b>
								<span style="${bCon.badgeStyle}">${bCon.badge}</span>
								<button data-go-step="2" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700; cursor: pointer">✎ Edit</button>
							</div>
							<div style="display: flex; flex-direction: column; margin-top: 6px">
								${rvContactsHtml}
							</div>
						</div>

						<!-- Card 4: Addresses -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
							<div style="display: flex; align-items: center; gap: 8px">
								<span style="width: 26px; height: 26px; border-radius: 7px; background: #e0f2fe; color: #0369a1; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">AD</span>
								<b style="font-size: 13px">Addresses</b>
								<span style="${bAdr.badgeStyle}">${bAdr.badge}</span>
								<button data-go-step="3" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700; cursor: pointer">✎ Edit</button>
							</div>
							<div style="display: flex; flex-direction: column; margin-top: 6px">
								<div style="display: flex; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f1f3f9">
									<span style="width: 30px; height: 30px; border-radius: 7px; background: #e8edff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; flex-shrink: 0">BILL</span>
									<span style="min-width: 0">
										<span style="display: block; font-size: 10.5px; color: #8a90ad">Billing address</span>
										<b style="display: block; font-size: 12px">${esc(billAddrObj.title || billAddrObj.name || '—')}</b>
										<span style="font-size: 11px; color: #6b7190">${me._formatAddressDisplay(billAddrObj.display || billAddrObj.line || '—')}</span>
										${billAddrObj.gstin ? `<span style="display: block; font-size: 10px; color: #94a3b8">GSTIN: ${esc(billAddrObj.gstin)}</span>` : ''}
									</span>
								</div>
								<div style="display: flex; gap: 8px; padding: 6px 0;">
									<span style="width: 30px; height: 30px; border-radius: 7px; background: #d9f7ea; color: #047857; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; flex-shrink: 0">SHIP</span>
									<span style="min-width: 0">
										<span style="display: block; font-size: 10.5px; color: #8a90ad">Shipping address</span>
										<b style="display: block; font-size: 12px">${esc(shipAddrObj.title || shipAddrObj.name || '—')}</b>
										<span style="font-size: 11px; color: #6b7190">${me._formatAddressDisplay(shipAddrObj.display || shipAddrObj.line || '—')}</span>
										${shipAddrObj.gstin ? `<span style="display: block; font-size: 10px; color: #94a3b8">GSTIN: ${esc(shipAddrObj.gstin)}</span>` : ''}
									</span>
								</div>
							</div>
						</div>
					</div>

					<!-- Card 5: Items & taxes review -->
					<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
						<div style="display: flex; align-items: center; gap: 8px">
							<span style="width: 26px; height: 26px; border-radius: 7px; background: #f3e8ff; color: #7c3aed; display: flex; align-items: center; justify-content: center; font-size: 9.5px; font-weight: 700; flex-shrink: 0">IT</span>
							<b style="font-size: 13px">Items &amp; taxes</b>
							<span style="${bItm.badgeStyle}">${bItm.badge}</span>
							<button data-go-step="4" style="margin-left: auto; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 11px; font-weight: 700; cursor: pointer">✎ Edit</button>
						</div>
						<div style="display: grid; grid-template-columns: minmax(0, 1fr) 50px 120px 80px; gap: 10px; padding: 8px 0 6px; margin-top: 6px; border-bottom: 1px solid #eef1f6; font-size: 10px; font-weight: 600; color: #6b7190; letter-spacing: 0.3px">
							<span>ITEM</span><span style="text-align: right">QTY</span><span style="text-align: right">AMOUNT</span><span style="text-align: right">MARGIN</span>
						</div>
						${condensedItemsHtml}
						<div style="display: flex; justify-content: flex-end; gap: 18px; padding-top: 8px; font-size: 12px; font-variant-numeric: tabular-nums">
							<span style="color: #6b7190">Net <b style="color: #161a33">${inr(net)}</b></span>
							${taxLinesReview}
							<span style="color: #6b7190">Grand total <b style="color: #1d2b86; font-size: 14px">${inr(grand)}</b></span>
						</div>
					</div>
				</div>
			`;
		}

		// Checklist items for right sidebar
		const checksHtml = CK.map(c => {
			const isOk = c[1];
			const isWarn = c[3];
			const mark = isOk ? (isWarn ? "!" : "✓") : "✕";
			const icoBg = !isOk ? "#e11d48" : isWarn ? "#f59e0b" : "#10b981";
			const noteColor = !isOk ? "#be123c" : isWarn ? "#b45309" : "#8a90ad";
			const note = isOk ? c[2] : "missing";
			return `
				<div style="display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #f1f3f9">
					<span style="width: 18px; height: 18px; border-radius: 50%; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700; color: #ffffff; background: ${icoBg}">${mark}</span>
					<span style="flex-grow: 1; font-size: 12px; color: #2a3050">${c[0]}</span>
					<span style="font-size: 10.5px; font-weight: 600; white-space: nowrap; color: ${noteColor}">${esc(note)}</span>
				</div>
			`;
		}).join("");

		// Attachments list for right sidebar
		const extraAtts = S.extraAttachments || [];
		const attsHtml = extraAtts.map(a => `
			<div style="display: flex; align-items: center; gap: 10px; padding: 7px 9px; background: #f8f9fe; border-radius: 8px; margin-top: 6px">
				<span style="width: 28px; height: 28px; border-radius: 7px; background: #ffe4e6; color: #be123c; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: 700; flex-shrink: 0">PDF</span>
				<span style="min-width: 0">
					<b style="display: block; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${esc(a.name)}</b>
					<span style="font-size: 10.5px; color: #8a90ad">${esc(a.size)}</span>
				</span>
			</div>
		`).join("");

		// Bottom navigation controls
		const backVisibility = cur === 1 ? "visibility: hidden" : "";
		const nextStepLabel = cur < 6 ? M[cur][1] : "";
		const nextButtonHtml = cur < 6
			? `<button data-act="next-step" style="height: 32px; padding: 0 16px; border-radius: 8px; border: none; background: #2f4de0; color: #ffffff; font-size: 12px; font-weight: 700; cursor: pointer">Next: ${nextStepLabel} →</button>`
			: `<button data-act="save-draft" style="height: 32px; padding: 0 16px; border-radius: 8px; border: none; font-size: 12px; font-weight: 700; background: #2f4de0; color: #ffffff; cursor: pointer;">Save</button>`;

		// Right top actions
		const saveDraftBtnStyle = `height: 32px; padding: 0 16px; border-radius: 8px; border: none; font-size: 11px; font-weight: 700; background: #2f4de0; color: #ffffff; cursor: pointer;`;

		const custInitials = S.customer_initials || me.ini(S.customer_title || S.customer || "CU");

		const html = `
			<div style="position: relative; width: 100%; min-height: 100vh; box-sizing: border-box; background: #f6f8fc; font-family: 'DM Sans', system-ui, sans-serif; color: #161a33; font-size: 12px">
				<div class="cofv3-new-grid">
					<!-- Left Main Column -->
					<div style="display: flex; flex-direction: column; gap: 10px; min-width: 0">
						<!-- Breadcrumb -->
						<div style="height: 32px; display: flex; align-items: center; font-size: 12px; color: #6b7190">
							<span data-act="back-to-list" style="cursor: pointer; display: inline-flex; align-items: center;">‹ Customer Order Forms</span>
							<span style="margin: 0 8px">›</span>
							<b style="color: #161a33">New COF</b>
						</div>

						<!-- Banner Hero Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 14px 16px; display: flex; gap: 14px; align-items: flex-start">
							<span style="width: 58px; height: 58px; border-radius: 12px; background: #ea7a1a; color: #ffffff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; font-size: 20px; font-weight: 700;">
								${esc(custInitials)}
							</span>
							<div style="flex-grow: 1; min-width: 0">
								<span style="display: flex; gap: 6px; align-items: center">
									<span style="background: #eef0f5; color: #4b5270; border-radius: 5px; padding: 1px 8px; font-size: 10px; font-weight: 700">New · not saved</span>
									<span style="font-size: 11px; color: #6b7190">${S.quotation_id ? 'Fetched from submitted quotation' : 'New Customer Order Form'}</span>
								</span>
								<div style="font-family: Syne, sans-serif; font-size: 19px; font-weight: 700; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">
									${esc(S.customer_title || S.customer || 'Customer Order Form')}
								</div>
								<div style="display: flex; gap: 8px; align-items: center; margin-top: 3px; font-size: 11px; color: #4b5270; flex-wrap: wrap">
									${S.quotation_id ? `<span>From <b style="color: #2f4de0; cursor: pointer" data-act="open-qtn">${esc(S.quotation_id)} ↗</b></span>` : `<span style="color: #94a3b8">No quotation selected</span>`}
									${S.opportunity_id ? `<b style="color: #2f4de0; cursor: pointer" data-act="open-opp">${esc(S.opportunity_id)} ↗</b> <span style="color: #c3c9de">|</span>` : ''}
									<span>Sales person <b style="color: #161a33">${esc(S.sales_person || '—')}</b></span>
									<span style="color: #c3c9de">|</span>
									<span>Company: ${esc(S.company || '—')}</span>
								</div>
							</div>
							<div style="display: flex; flex-direction: column; align-items: flex-end; gap: 6px; flex-shrink: 0; font-size: 11px; white-space: nowrap">
								<span style="${readyPill}">${readyText}</span>
								<span style="color: #4b5270">Order value <b style="color: #161a33">${lakh(grand)}</b> incl. GST</span>
							</div>
						</div>

						<!-- 6 KPI Cards Grid -->
						<div style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px">
							${kpis.map(k => `
								<div style="${k.box}">
									<div style="${k.valStyle}">${k.v}</div>
									<div style="font-size: 11px; color: #4b5270; margin-top: 2px; white-space: nowrap">${k.l}</div>
								</div>
							`).join("")}
						</div>

						<!-- Stepper Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
							<div style="display: flex; justify-content: space-between; align-items: center">
								<b style="font-size: 13px">New COF · Step ${cur} of 6</b>
								<span style="font-size: 11px; color: #6b7190">Click a step to jump to it</span>
							</div>
							<div style="display: flex; align-items: flex-start; margin-top: 12px">
								${stepsHtml}
							</div>
						</div>

						<!-- Step Dynamic Content -->
						${stepContentHtml}

						<!-- Bottom Navigation Card -->
						<div style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 10px 14px">
							<button data-act="prev-step" style="height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid #e6e9f2; background: #ffffff; color: #2a3050; font-size: 12px; font-weight: 600; cursor: pointer; ${backVisibility}">← Back</button>
							<span style="font-size: 11px; color: #6b7190">Step ${cur} of 6 · ${M[cur - 1][1]}</span>
							${nextButtonHtml}
						</div>
					</div>

					<!-- Right Sidebar Column -->
					<div style="display: flex; flex-direction: column; gap: 10px">
						<!-- Top Actions -->
						<div style="height: 32px; display: flex; justify-content: flex-end; gap: 6px">
							<button data-act="back-to-list" style="height: 32px; padding: 0 12px; border-radius: 8px; border: 1px solid #e6e9f2; background: #ffffff; font-size: 11px; font-weight: 600; color: #6b7190; cursor: pointer">Cancel</button>
							<button data-act="save-draft" style="${saveDraftBtnStyle}">Save </button>
						</div>

						<!-- Before Sending Checklist Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
							<div style="display: flex; justify-content: space-between; align-items: center">
								<b style="font-size: 13px">Before Sending</b>
								<span style="${readyPill}">${okN} of ${CK.length}</span>
							</div>
							<div style="display: flex; flex-direction: column; margin-top: 8px">
								${checksHtml}
							</div>
						</div>

						<!-- Summary Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
							<b style="font-size: 13px">Summary</b>
							<div style="display: flex; flex-direction: column; margin-top: 6px; font-size: 12px; font-variant-numeric: tabular-nums">
								<div style="display: flex; justify-content: space-between; padding: 5px 0">
									<span style="color: #6b7190">Customer</span>
									<b style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 180px">${esc(S.customer_title || S.customer)}</b>
								</div>
								<div style="display: flex; justify-content: space-between; padding: 5px 0">
									<span style="color: #6b7190">Items</span>
									<b>${S.rawItems.length} items · ${S.rawItems.reduce((t, x) => t + (Number(x.qty) || 1), 0)} qty</b>
								</div>
								<div style="display: flex; justify-content: space-between; padding: 5px 0">
									<span style="color: #6b7190">Net total</span>
									<b>${r0(net)}</b>
								</div>
								<div style="display: flex; justify-content: space-between; padding: 5px 0">
									<span style="color: #6b7190">GST</span>
									<b>${r0(gst)}</b>
								</div>
								<div style="display: flex; justify-content: space-between; padding: 5px 0">
									<span style="color: #6b7190">Margin</span>
									<b style="color: #047857">${(net > 0 ? (tM / net * 100).toFixed(1) : "0.0")}%</b>
								</div>
								<div style="display: flex; justify-content: space-between; padding: 5px 0">
									<span style="color: #6b7190">Payment</span>
									<b style="font-size: 11px">${(PAY[S.pay] || PAY.split)[0]}</b>
								</div>
								<div style="display: flex; justify-content: space-between; align-items: baseline; padding: 8px 0 0; margin-top: 4px; border-top: 1px solid #e6e9f2">
									<span style="color: #6b7190">Grand total</span>
									<b style="font-size: 18px; color: #1d2b86">${r0(grand)}</b>
								</div>
							</div>
						</div>

						<!-- Note to Approver Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
							<b style="font-size: 13px">Note to Approver</b>
							<textarea class="ei" id="cof-in-note" placeholder="e.g. Customer confirmed PO, ORC for Artha Data as agreed" style="display: block; width: 100%; height: 72px; margin-top: 8px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 9px; padding: 8px 10px; font-size: 12px; color: #161a33; resize: none">${esc(S.note || '')}</textarea>
							<span style="display: block; font-size: 10.5px; color: #8a90ad; margin-top: 4px">
								Approver: <b style="color: #4b5270">${esc(S.approver)}</b> · shown with the approval request
							</span>
						</div>

						<!-- Attachments Card -->
						<div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; padding: 12px 14px">
							<div style="display: flex; justify-content: space-between; align-items: center">
								<b style="font-size: 13px">Attachments</b>
								<span data-act="upload-attachment" style="font-size: 11px; color: #2f4de0; font-weight: 600; cursor: pointer">+ Upload</span>
							</div>
							${attsHtml}
						</div>
					</div>
				</div>
			</div>
		`;

		$wrap.html(html);
		me.bindNewFormEvents();
		} catch (err) {
			console.error("Error rendering new COF form:", err);
			const $wrap = (this.$content && this.$content.length ? this.$content : $("#support-page-content")).find("#cofv3-new-wrap");
			if ($wrap && $wrap.length) {
				$wrap.html(`
					<div style="padding: 40px; text-align: center; color: #be123c;">
						<b style="font-size: 15px;">Error loading New COF view</b>
						<p style="margin-top: 8px; color: #6b7190; font-size: 12px;">${frappe.utils.escape_html(err.message || String(err))}</p>
						<button class="btn btn-sm btn-primary" onclick="frappe.set_route('cof-list-v3')" style="margin-top: 12px;">Back to COF List</button>
					</div>
				`).show();
			}
		}
	}

	bindNewFormEvents() {
		const me = this;
		const S = me.newFormState;
		const $wrap = this.$content.find("#cofv3-new-wrap");

		// Back to list
		$wrap.find('[data-act="back-to-list"]').on("click", () => {
			frappe.set_route("cof-list-v3");
		});

		// Go to specific step
		$wrap.find("[data-go-step]").on("click", function () {
			const step = parseInt($(this).data("go-step"), 10);
			if (step > 1 && !S.poAttachment) {
				frappe.msgprint({
					title: __("Customer PO Attachment Mandatory"),
					message: __("Customer PO attachment is mandatory. Please upload the customer PO copy in Step 1 first."),
					indicator: "red"
				});
				S.step = 1;
				me.renderNewFormDOM();
				return;
			}
			if (step >= 1 && step <= 6) {
				S.step = step;
				me.renderNewFormDOM();
			}
		});

		// Prev / Next step
		$wrap.find('[data-act="prev-step"]').on("click", () => {
			if (S.step > 1) {
				S.step--;
				me.renderNewFormDOM();
			}
		});
		$wrap.find('[data-act="next-step"]').on("click", () => {
			if (S.step === 1) {
				const missing = [];
				if (!(S.subject || "").trim()) missing.push(__("Subject"));
				if (!(S.poNo || "").trim()) missing.push(__("Customer PO number"));
				if (!S.poDate) missing.push(__("PO date"));
				if (!S.poAttachment) missing.push(__("Customer PO attachment (Mandatory)"));
				if (missing.length) {
					frappe.msgprint({
						title: __("Missing Mandatory Fields"),
						message: __("Please provide the required PO details before proceeding:<br>• {0}", [missing.join("<br>• ")]),
						indicator: "red"
					});
					return;
				}
			}
			if (S.step < 6) {
				S.step++;
				me.renderNewFormDOM();
			}
		});

		// Item description (rich text) – new form
		$wrap.find("[data-cof-new-desc]").off("click").on("click", function (e) {
			e.preventDefault();
			const i = Number($(this).attr("data-cof-new-desc"));
			const it = (S.rawItems || [])[i];
			if (!it) return;
			me.openCofDescModal({
				itemName: it.name || it.item_name || it.item_code,
				itemCode: it.item_code,
				html: it.desc || it.description || "",
				editable: true,
				sub: __("saved with the COF items"),
				onSave: (html) => {
					S.rawItems[i] = Object.assign({}, it, { desc: html, description: html });
					me.renderNewFormDOM();
				},
			});
		});

		// Step 1: Inputs
		$wrap.find("#cof-in-subject").on("input", function () {
			S.subject = $(this).val();
			S.subjectTouched = true;
		}).on("blur", function () {
			S.subject = $(this).val();
			me.renderNewFormDOM();
		});

		$wrap.find("#cof-in-pono").on("input", function () {
			S.poNo = $(this).val();
			// live update sidebar checklist & banner without full re-render
		}).on("blur", function () {
			S.poNo = $(this).val();
			me.renderNewFormDOM();
		});

		$wrap.find("#cof-in-podate").on("change", function () {
			S.poDate = $(this).val();
			me.renderNewFormDOM();
		});

		$wrap.find("#cof-in-deldate").on("change", function () {
			S.delDate = $(this).val();
		});

		$wrap.find("#cof-in-priority").on("change", function () {
			S.priority = $(this).val();
		});

		// Replace / Upload / Remove PO
		$wrap.find("#cof-btn-upload-po, #cof-btn-replace-po").off("click").on("click", () => {
			me.openNewCofAttachmentUploader(true);
		});
		$wrap.find("#cof-btn-remove-po").off("click").on("click", () => {
			if (S.poAttachment) {
				const oldName = S.poAttachment.name;
				S.poAttachment = null;
				if (S.extraAttachments) {
					S.extraAttachments = S.extraAttachments.filter(a => a.name !== oldName);
				}
				frappe.show_alert({ message: __("PO attachment removed"), indicator: "orange" });
				me.renderNewFormDOM();
			}
		});

		// Step 2: Contacts
		$wrap.find(".new-wiz-contact-chk").off("change").on("change", function (e) {
			e.stopPropagation();
			const idx = parseInt($(this).data("cIdx"), 10);
			if (S.contacts && S.contacts[idx]) {
				S.contacts[idx].selected = $(this).prop("checked");
				me.renderNewFormDOM();
			}
		});

		$wrap.find(".new-wiz-contact-card").off("click").on("click", function (e) {
			if ($(e.target).closest(".new-wiz-btn-primary-set, .new-wiz-contact-chk, .new-wiz-contact-remove").length) return;
			const idx = parseInt($(this).data("cIdx"), 10);
			if (S.contacts && S.contacts[idx]) {
				S.contacts[idx].selected = !S.contacts[idx].selected;
				me.renderNewFormDOM();
			}
		});

		$wrap.find("[data-set-prim]").off("click").on("click", function (e) {
			e.stopPropagation();
			const idx = parseInt($(this).data("setPrim"), 10);
			if (S.contacts) {
				S.contacts.forEach((c, i) => {
					c.is_primary = (i === idx);
					if (i === idx) c.selected = true;
				});
				me.renderNewFormDOM();
			}
		});

		$wrap.find("[data-del-con]").off("click").on("click", function (e) {
			e.stopPropagation();
			const idx = parseInt($(this).data("delCon"), 10);
			if (S.contacts) {
				const removed = S.contacts.splice(idx, 1)[0];
				if (removed && removed.is_primary && S.contacts.length) {
					S.contacts[0].is_primary = true;
					S.contacts[0].selected = true;
				}
				me.renderNewFormDOM();
			}
		});

		$wrap.find("#new-wiz-add-contact").off("click").on("click", () => {
			me.openNewCofContactPickerModal();
		});

		// Step 3: Addresses
		$wrap.find(".new-wiz-addr-change").off("click").on("click", function () {
			const slotKey = $(this).data("addrSlot") || "billing";
			me.openNewCofAddressPickerModal(slotKey);
		});

		// Step 4: Tax template
		$wrap.find("#cof-sel-tax").on("change", function () {
			S.tax = $(this).val();
			me.renderNewFormDOM();
		});

		// Step 5: Payment option pick
		$wrap.find("[data-pick-pay]").on("click", function () {
			S.pay = $(this).data("pick-pay");
			me.renderNewFormDOM();
		});

		// Note to Approver
		$wrap.find("#cof-in-note").on("input", function () {
			S.note = $(this).val();
		});

		// Upload generic attachment
		$wrap.find('[data-act="upload-attachment"]').on("click", () => {
			me.openNewCofAttachmentUploader(false);
		});

		// Change / Select Quotation
		$wrap.find('[data-act="change-quotation"]').on("click", () => {
			me.openNewCofQuotationPicker();
		});

		// Links
		$wrap.find('[data-act="open-qtn"]').on("click", () => {
			if (S.quotation_id) frappe.set_route("quote-list-v3", S.quotation_id);
		});
		$wrap.find('[data-act="open-opp"]').on("click", () => {
			if (S.opportunity_id) frappe.set_route("opp-list-v3", S.opportunity_id);
		});

		// Actions: Save Draft and Submit
		$wrap.find('[data-act="save-draft"]').on("click", () => {
			me.submitCof("draft");
		});

		$wrap.find('[data-act="submit-approval"]').on("click", () => {
			me.submitCof("approval");
		});
	}

	openNewCofAttachmentUploader(isPO) {
		const me = this;
		const S = me.newFormState;
		new frappe.ui.FileUploader({
			dialog_title: isPO ? __("Upload Customer PO") : __("Upload Attachment"),
			allow_multiple: false,
			on_success: (file_doc) => {
				const fName = file_doc.file_name || "Attachment.pdf";
				const fSize = file_doc.file_size ? `${Math.round(file_doc.file_size / 1024)} KB` : "150 KB";
				if (isPO) {
					const oldPoName = S.poAttachment ? S.poAttachment.name : null;
					S.poAttachment = {
						name: fName,
						size: fSize,
						file_url: file_doc.file_url,
						file_name: file_doc.file_name || fName,
						file_id: file_doc.name
					};
					if (!S.extraAttachments) S.extraAttachments = [];
					if (oldPoName) {
						S.extraAttachments = S.extraAttachments.filter(a => a.name !== oldPoName);
					}
					// Also add to extra attachments if not present
					if (!S.extraAttachments.some(a => a.name === fName)) {
						S.extraAttachments.unshift({ name: fName, size: `${fSize} · Customer PO` });
					}
				} else {
					S.extraAttachments.push({ name: fName, size: `${fSize} · uploaded` });
				}
				frappe.show_alert({ message: __("File attached successfully"), indicator: "green" });
				me.renderNewFormDOM();
			}
		});
	}

	extractPaymentTerms(doc) {
		if (!doc) return null;
		const cpt = Array.isArray(doc.custom_payment_terms) ? doc.custom_payment_terms : [];
		const sched = Array.isArray(doc.payment_schedule) ? doc.payment_schedule : [];
		const tpl = doc.payment_terms_template || "";

		let adv = 0, del = 0, after = 0, delDays = 0, afterDays = 0;
		let foundCpt = false;

		if (cpt.length) {
			const pctRow = cpt.find(r => String(r.type || "").toLowerCase() === "percentage");
			const dayRow = cpt.find(r => String(r.type || "").toLowerCase() === "days");
			if (pctRow) {
				adv = Number(pctRow.advance) || 0;
				del = Number(pctRow.on_delivery) || 0;
				after = Number(pctRow.after_delivery) || 0;
				if (dayRow) {
					delDays = Number(dayRow.on_delivery) || 0;
					afterDays = Number(dayRow.after_delivery) || 0;
				}
				if (adv > 0 || del > 0 || after > 0) {
					foundCpt = true;
				}
			}
		}

		if (!foundCpt && sched.length) {
			sched.forEach((p, idx) => {
				const desc = String(p.description || p.payment_term || "").toLowerCase();
				const portion = Number(p.invoice_portion) || 0;
				const dayMatch = String(p.description || "").match(/\((\d+)\s*days?\)/i);
				const days = dayMatch ? Number(dayMatch[1]) : (Number(p.credit_days) || 0);

				if (desc.includes("advance") || (idx === 0 && sched.length > 1 && !desc.includes("delivery") && !desc.includes("credit"))) {
					adv += portion;
				} else if (/^\d+\s*days?\s+after\s+delivery$/.test(desc.trim()) && del === 0) {
					// older COFs saved the due text: first "N days after delivery" row = On delivery
					del += portion;
					if (!delDays) delDays = Number((desc.match(/(\d+)/) || [])[1]) || days;
				} else if (desc.includes("after delivery") || desc.includes("after install") || (desc.includes("after") && !desc.includes("on delivery"))) {
					// check "after" before "delivery" – "After delivery" also contains "delivery"
					if (!days && /(\d+)\s*days?/.test(desc)) afterDays = afterDays || Number(desc.match(/(\d+)\s*days?/)[1]);
					after += portion;
					if (!afterDays) afterDays = days;
				} else if (desc.includes("on delivery") || desc.includes("delivery")) {
					del += portion;
					if (!delDays) delDays = days;
				} else {
					if (sched.length === 1 && portion === 100) {
						if (desc.includes("advance")) adv = 100;
						else del = 100;
					} else {
						del += portion;
					}
					if (!delDays) delDays = days;
				}
			});
		}

		const advDueDate = sched.find(s => String(s.description || s.payment_term || "").toLowerCase().includes("advance"))?.due_date || (sched.length === 1 && adv === 100 ? sched[0].due_date : null);
		const delDueDate = sched.find(s => String(s.description || s.payment_term || "").toLowerCase().includes("delivery"))?.due_date || (sched.length === 1 && del === 100 ? sched[0].due_date : null);
		const afterDueDate = sched.find(s => String(s.description || s.payment_term || "").toLowerCase().includes("after"))?.due_date || null;

		let preset = "split";
		let label = "50% advance · 50% on delivery";
		let milestones = [];

		if (adv === 100 && del === 0 && after === 0) {
			preset = "adv";
			label = "100% advance";
			milestones = [["Advance", 100, "on order", "#2f4de0", advDueDate]];
		} else if (del === 100 && adv === 0 && after === 0) {
			preset = "del";
			const dStr = delDays ? `${delDays} days after delivery` : (delDueDate ? `due on ${delDueDate}` : "15 days after delivery");
			label = delDays ? `100% on delivery (${delDays} days)` : "100% on delivery";
			milestones = [["On delivery", 100, dStr, "#14b8a6", delDueDate]];
		} else if (adv === 50 && del === 50 && after === 0) {
			preset = "split";
			const dStr = delDays ? `${delDays} days after delivery` : "15 days after delivery";
			label = delDays ? `50% advance · 50% on delivery (${delDays} days)` : "50% advance · 50% on delivery";
			milestones = [
				["Advance", 50, "on order", "#2f4de0", advDueDate],
				["On delivery", 50, dStr, "#14b8a6", delDueDate]
			];
		} else if (adv > 0 || del > 0 || after > 0) {
			preset = "custom";
			const parts = [];
			milestones = [];
			if (adv > 0) {
				parts.push(`${adv}% advance`);
				milestones.push(["Advance", adv, "on order", "#2f4de0", advDueDate]);
			}
			if (del > 0) {
				const dStr = delDays ? `${delDays} days after delivery` : "on delivery";
				parts.push(`${del}% on delivery${delDays ? ` (${delDays} days)` : ''}`);
				milestones.push(["On delivery", del, dStr, "#14b8a6", delDueDate]);
			}
			if (after > 0) {
				const dStr = afterDays ? `${afterDays} days after delivery` : "after delivery";
				parts.push(`${after}% after delivery${afterDays ? ` (${afterDays} days)` : ''}`);
				milestones.push(["After delivery", after, dStr, "#f59e0b", afterDueDate]);
			}
			label = parts.join(" · ") || "Custom";
		} else if (sched.length) {
			milestones = sched.map((s, idx) => {
				const portion = Number(s.invoice_portion) || 0;
				const desc = s.payment_term || s.description || `Milestone ${idx + 1}`;
				const color = idx === 0 ? "#2f4de0" : (idx === 1 ? "#14b8a6" : "#f59e0b");
				// same due wording as the quotation page
				const lc = String(desc).toLowerCase();
				const creditDays = parseInt(s.credit_days, 10) || 0;
				let dueText;
				if (idx === 0 || lc.includes("advance")) dueText = "on order";
				else if (creditDays > 0) dueText = `${creditDays} days after ${lc.includes("install") ? "install" : "delivery"}`;
				else dueText = "on delivery";
				return [desc, portion, dueText, color, s.due_date || null];
			});
			preset = "custom";
			label = milestones.map(m => `${m[1]}% ${m[0]}`).join(" · ");
		} else if (tpl) {
			if (tpl.toLowerCase().includes("advance")) {
				preset = "adv";
				label = "100% advance";
				milestones = [["Advance", 100, "on order", "#2f4de0", null]];
			} else {
				preset = "del";
				label = tpl;
				milestones = [[tpl, 100, tpl, "#14b8a6", null]];
			}
		}

		return {
			preset,
			label,
			adv,
			del,
			after,
			delDays,
			afterDays,
			milestones: milestones.length ? milestones : [
				["Advance", 100, "on order", "#2f4de0", null]
			],
			payment_terms_template: tpl,
			payment_schedule: sched,
			custom_payment_terms: cpt,
			terms: doc.terms || ""
		};
	}

	applyQuotationPaymentTerms(qd) {
		const me = this;
		const S = me.newFormState;
		if (!S || !qd) return;

		const payData = me.extractPaymentTerms(qd);
		if (payData) {
			S.quotation_pay_preset = payData.preset;
			S.quotation_pay_label = payData.label;
			S.quotation_milestones = payData.milestones;
			S.custom_schedule = payData.milestones;
			S.pay = payData.preset;
			S.delDays = payData.delDays;
			S.afterDays = payData.afterDays;
			if (payData.payment_terms_template) S.payment_terms_template = payData.payment_terms_template;
			if (payData.terms || qd.terms) S.payment_terms = payData.terms || qd.terms;
		}
	}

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

	openNewCofContactPickerModal() {
		const me = this;
		$("#new-wiz-con-picker-overlay").remove();

		const S = me.newFormState;
		const all = S.customer_contacts || [];
		const addedNames = new Set((S.contacts || []).map(c => c.docname || c.name || c.full_name));
		let available = all.filter(c => !addedNames.has(c.docname || c.name || c.full_name));

		const customerTitle = S.customer_title || S.customer || "Customer";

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
					<div style="width:34px;height:34px;border-radius:50%;background:#eff6ff;color:#2563eb;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${frappe.utils.escape_html(c.initials || me.ini(c.full_name || c.name || 'CT'))}</div>
					<div style="flex:1;min-width:0;">
						<div style="font-size:13px;font-weight:700;color:#0f172a;">${frappe.utils.escape_html(c.full_name || c.name)}</div>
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
				((c.full_name || c.name) && (c.full_name || c.name).toLowerCase().includes(q)) ||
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
			const idx = parseInt($(this).data("pickIdx"), 10);
			const picked = available[idx];
			if (picked) {
				const hasPrimary = (S.contacts || []).some(x => x.is_primary && x.selected);
				const toAdd = Object.assign({}, picked, {
					selected: true,
					is_primary: !hasPrimary
				});
				if (!S.contacts) S.contacts = [];
				S.contacts.push(toAdd);
				me.renderNewFormDOM();
				frappe.show_alert({ message: `Contact ${picked.full_name || picked.name} added.`, indicator: "green" });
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
				const custDocname = S.customer;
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
				const hasPrimary = (S.contacts || []).some(x => x.is_primary && x.selected);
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

				if (!S.contacts) S.contacts = [];
				S.contacts.push(newContactItem);
				if (!S.customer_contacts) S.customer_contacts = [];
				S.customer_contacts.push(newContactItem);

				me.renderNewFormDOM();
				frappe.show_alert({ message: `Contact ${fn} created and added!`, indicator: "green" });
				$overlay.remove();
			} catch (e) {
				console.error("Failed to create contact:", e);
				frappe.msgprint("Could not save new contact. Please check details.");
			}
		});

		$overlay.on("click", "#new-wiz-con-close, #new-wiz-con-cancel", () => $overlay.remove());
	}

	async openNewCofAddressPickerModal(slotKey) {
		const me = this;
		$("#new-wiz-addr-overlay").remove();

		const S = me.newFormState;
		const isCompany = slotKey === "company";
		const isShipping = slotKey === "shipping";
		const slotTitle = isCompany ? "Company" : (isShipping ? "Shipping" : "Billing");

		if (isCompany && (!S.company_addresses || !S.company_addresses.length)) {
			const comp = S.company || frappe.defaults.get_default("Company") || "";
			if (comp) {
				try {
					const res = await frappe.call({
						method: "renewal_module.custom_module.page.quote_list_v3.quote_list_v3.get_company_quote_details",
						args: { company: comp }
					});
					if (res && res.message && res.message.company_addresses) {
						S.company_addresses = res.message.company_addresses;
					}
				} catch (e) {
					console.error("Failed to load company addresses:", e);
				}
			}
		}

		let addrs = isCompany
			? (S.company_addresses || [])
			: (S.customer_addresses || []);

		if (isCompany && (!addrs || !addrs.length) && S.company_address) {
			addrs = [S.company_address];
		}

		const currentName = S[`${slotKey}_address`]?.name || "";

		const rows = addrs.length
			? addrs.map((a, i) => `
				<div class="new-wiz-addr-pick-row ${a.name === currentName ? 'active' : ''}" data-addr-pick="${i}" style="display:flex;align-items:flex-start;gap:12px;padding:12px 14px;border:1.5px solid ${a.name === currentName ? '#2563eb' : '#e2e8f0'};border-radius:10px;cursor:pointer;margin-bottom:8px;background:${a.name === currentName ? '#f8faff' : '#fff'};">
					<div style="flex:1;">
						<div style="font-weight:700;font-size:13px;color:#0f172a;">${frappe.utils.escape_html(a.title || a.name)} ${a.is_primary ? '<span style="font-size:10px;color:#059669;font-weight:700;">• PRIMARY</span>' : ''}</div>
						<div style="font-size:12px;color:#64748b;margin-top:2px;line-height:1.4;">${me._formatAddressDisplay(a.display || a.line)}</div>
						<div style="font-size:11px;color:#94a3b8;margin-top:2px;">GSTIN: ${frappe.utils.escape_html(a.gstin || '—')}</div>
					</div>
					<button type="button" class="new-wiz-btn-primary" style="padding:4px 12px;font-size:11px;background:#2563eb;color:#fff;border:none;border-radius:6px;cursor:pointer;">Select</button>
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
						<button id="new-wiz-addr-cancel" style="padding:7px 16px;border-radius:6px;border:1px solid #cbd5e1;background:#fff;font-size:12.5px;cursor:pointer;color:#334155;">Cancel</button>
					</div>
				</div>
			</div>
		`);

		$("body").append($modal);

		$modal.on("click", "#new-wiz-addr-close, #new-wiz-addr-cancel", () => $modal.remove());
		$modal.on("click", "[data-addr-pick]", function () {
			const idx = parseInt($(this).data("addrPick"), 10);
			const picked = addrs[idx];
			if (picked) {
				S[`${slotKey}_address`] = picked;
				me.renderNewFormDOM();
			}
			$modal.remove();
		});
	}

	async selectNewCofCustomer(customerDocname) {
		const me = this;
		if (!customerDocname) return;
		const S = me.newFormState;
		try {
			frappe.show_alert({ message: __("Loading customer details…"), indicator: "blue" });
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_customer_details",
				args: { customer: customerDocname }
			});
			if (res && res.message) {
				const ctx = res.message;
				S.customer = ctx.customer || customerDocname;
				S.customer_title = ctx.customer_title || customerDocname;
				S.customer_initials = ctx.customer_initials || me.ini(S.customer_title);
				S.customer_contacts = ctx.customer_contacts || [];
				S.contacts = (ctx.contacts || []).map(c => Object.assign({}, c, {
					full_name: c.full_name || c.name,
					initials: c.initials || me.ini(c.full_name || c.name),
					selected: c.selected !== undefined ? !!c.selected : true
				}));
				S.customer_addresses = ctx.customer_addresses || [];
				S.billing_address = ctx.billing_address || null;
				S.shipping_address = ctx.shipping_address || null;
				S.customerQuotations = ctx.quotations || [];

				// If the customer has quotations, auto-load the most recent one
				if (S.customerQuotations.length) {
					await me.loadNewCofQuotation(S.customerQuotations[0].name, false);
				} else {
					S.quotation_id = "";
					S.opportunity_id = "";
					S.rawItems = [];
					frappe.show_alert({ message: __("Customer loaded. No open quotations found."), indicator: "orange" });
					me.renderNewFormDOM();
				}
			}
		} catch (err) {
			console.error("Error selecting customer:", err);
			frappe.msgprint(__("Could not load customer details: {0}", [err.message || String(err)]));
		}
	}

	promptSelectQuotationForNewCof(isFromDirectRoute = false) {
		const me = this;
		$("#cof-new-prompt-modal").remove();

		const $modal = $(`
			<div id="cof-new-prompt-modal" style="position:fixed;inset:0;background:rgba(15,23,42,0.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;backdrop-filter:blur(2px);">
				<div style="background:#ffffff;border-radius:14px;width:100%;max-width:520px;box-shadow:0 24px 60px rgba(0,0,0,0.25);overflow:hidden;font-family:'DM Sans',system-ui,sans-serif;">
					<!-- Header -->
					<div style="padding:16px 20px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;background:#f8fafc;">
						<div style="display:flex;align-items:center;gap:10px;">
							<span style="width:34px;height:34px;border-radius:8px;background:#eff6ff;color:#2563eb;display:flex;align-items:center;justify-content:center;font-size:16px;">📋</span>
							<div>
								<div style="font-weight:700;font-size:15px;color:#0f172a;">New Customer Order Form</div>
								<div style="font-size:11.5px;color:#64748b;">Quotation verification check</div>
							</div>
						</div>
						<button id="cof-prompt-btn-close" style="background:none;border:none;font-size:20px;line-height:1;color:#94a3b8;cursor:pointer;padding:4px 8px;">&times;</button>
					</div>

					<!-- Step 1: Confirmation / Notice Screen -->
					<div id="cof-prompt-step1" style="padding:20px 24px;">
						<div style="display:flex;align-items:flex-start;gap:12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:12px 14px;color:#1e40af;">
							<span style="font-size:18px;line-height:1;">ℹ️</span>
							<div style="font-size:12.5px;line-height:1.5;">
								A Customer Order Form (COF) cannot be created directly without a Quotation.<br>
								A <b>submitted Quotation</b> is required to generate a COF.
							</div>
						</div>

						<div style="margin-top:16px;font-size:13.5px;font-weight:600;color:#0f172a;text-align:center;">
							Do you want to select a submitted Quotation to proceed?
						</div>

						<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:22px;">
							<button id="cof-prompt-btn-no" style="padding:8px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#475569;font-size:12.5px;font-weight:600;cursor:pointer;">No / Cancel</button>
							<button id="cof-prompt-btn-yes" style="padding:8px 18px;border-radius:8px;border:none;background:#2563eb;color:#ffffff;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 2px 6px rgba(37,99,235,0.25);">Yes, Select Quotation →</button>
						</div>
					</div>

					<!-- Step 2: Dropdown Screen (Shown when Yes is clicked) -->
					<div id="cof-prompt-step2" style="display:none;padding:20px 24px;">
						<div style="font-size:12px;color:#64748b;margin-bottom:12px;line-height:1.4;">
							Select an approved &amp; submitted Quotation. Items, rates, customer details, and addresses will be carried into the new order form automatically.
						</div>

						<label style="display:block;font-size:11.5px;font-weight:700;color:#334155;margin-bottom:6px;">
							Submitted Quotation <span style="color:#e11d48;">*</span>
						</label>
						<select id="cof-prompt-qtn-select" style="width:100%;height:38px;border-radius:8px;border:1.5px solid #cbd5e1;padding:0 10px;font-size:12.5px;color:#0f172a;background:#ffffff;">
							<option value="">Loading submitted quotations…</option>
						</select>

						<!-- Preview details card -->
						<div id="cof-prompt-qtn-preview" style="display:none;margin-top:14px;padding:12px 14px;background:#f8fafc;border:1.5px solid #e2e8f0;border-radius:10px;">
							<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
								<b id="cof-prev-qtn-id" style="font-size:13px;color:#2563eb;"></b>
								<span id="cof-prev-qtn-total" style="font-size:13px;font-weight:700;color:#0f172a;"></span>
							</div>
							<div style="font-size:12px;color:#334155;">
								Customer: <b id="cof-prev-cust-name"></b>
							</div>
							<div style="display:flex;gap:12px;margin-top:4px;font-size:11px;color:#64748b;">
								<span id="cof-prev-qtn-date"></span>
								<span id="cof-prev-qtn-opp"></span>
							</div>
						</div>

						<div style="display:flex;justify-content:space-between;align-items:center;margin-top:22px;">
							<button id="cof-prompt-btn-back" style="background:none;border:none;color:#64748b;font-size:12px;font-weight:600;cursor:pointer;padding:0;">← Back</button>
							<div style="display:flex;gap:10px;">
								<button id="cof-prompt-btn-cancel" style="padding:8px 16px;border-radius:8px;border:1px solid #cbd5e1;background:#ffffff;color:#475569;font-size:12.5px;font-weight:600;cursor:pointer;">Cancel</button>
								<button id="cof-prompt-btn-create" disabled style="padding:8px 18px;border-radius:8px;border:none;background:#cbd5e1;color:#ffffff;font-size:12.5px;font-weight:700;cursor:not-allowed;">Create COF →</button>
							</div>
						</div>
					</div>
				</div>
			</div>
		`);

		$("body").append($modal);

		let submittedQuotesCache = [];

		const closeModal = () => {
			$modal.remove();
			if (isFromDirectRoute && (!me.newFormState || !me.newFormState.quotation_id)) {
				frappe.set_route("cof-list-v3");
			}
		};

		$modal.on("click", "#cof-prompt-btn-close, #cof-prompt-btn-no, #cof-prompt-btn-cancel", closeModal);

		$modal.on("click", "#cof-prompt-btn-back", () => {
			$modal.find("#cof-prompt-step2").hide();
			$modal.find("#cof-prompt-step1").show();
		});

		$modal.on("click", "#cof-prompt-btn-yes", async () => {
			$modal.find("#cof-prompt-step1").hide();
			$modal.find("#cof-prompt-step2").show();
			const $sel = $modal.find("#cof-prompt-qtn-select");

			try {
				const res = await frappe.call({
					method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_submitted_quotations"
				});
				submittedQuotesCache = (res && res.message) || [];
				if (!submittedQuotesCache.length) {
					$sel.html('<option value="">No submitted quotations found</option>');
					return;
				}

				let opts = '<option value="">— Select a Submitted Quotation —</option>';
				submittedQuotesCache.forEach(q => {
					const cust = q.customer_name || q.party_name || "";
					const amt = q.grand_total ? " · ₹" + Number(q.grand_total).toLocaleString("en-IN") : "";
					opts += `<option value="${frappe.utils.escape_html(q.name)}">${frappe.utils.escape_html(q.name)} — ${frappe.utils.escape_html(cust)}${amt}</option>`;
				});
				$sel.html(opts);
			} catch (err) {
				console.error("Failed to load submitted quotations:", err);
				$sel.html('<option value="">Failed to load quotations</option>');
			}
		});

		$modal.on("change", "#cof-prompt-qtn-select", function () {
			const qName = $(this).val();
			const $btn = $modal.find("#cof-prompt-btn-create");
			const $prev = $modal.find("#cof-prompt-qtn-preview");
			if (!qName) {
				$btn.prop("disabled", true).css({ background: "#cbd5e1", cursor: "not-allowed", "box-shadow": "none" });
				$prev.hide();
				return;
			}

			const quoteObj = submittedQuotesCache.find(q => q.name === qName);
			if (quoteObj) {
				$modal.find("#cof-prev-qtn-id").text(quoteObj.name);
				$modal.find("#cof-prev-qtn-total").text(quoteObj.grand_total ? "₹" + Number(quoteObj.grand_total).toLocaleString("en-IN") : "");
				$modal.find("#cof-prev-cust-name").text(quoteObj.customer_name || quoteObj.party_name || "—");
				$modal.find("#cof-prev-qtn-date").text(quoteObj.transaction_date ? "Date: " + quoteObj.transaction_date : "");
				$modal.find("#cof-prev-qtn-opp").text(quoteObj.opportunity ? "Opp: " + quoteObj.opportunity : "");
				$prev.show();
			}

			$btn.prop("disabled", false).css({ background: "#2563eb", cursor: "pointer", "box-shadow": "0 2px 6px rgba(37,99,235,0.25)" });
		});

		$modal.on("click", "#cof-prompt-btn-create", () => {
			const qName = $modal.find("#cof-prompt-qtn-select").val();
			if (!qName) return;
			$modal.remove();

			frappe._cofFromQuotation = { quotation_id: qName };

			const curRoute = frappe.get_route();
			if (curRoute && curRoute[0] === "cof-list-v3" && curRoute[1] === "new") {
				me.renderNewForm();
			} else {
				frappe.set_route("cof-list-v3", "new");
			}
		});
	}

	async loadNewCofQuotation(qtnName, showAlert = true) {
		const me = this;
		if (!qtnName) return;
		const S = me.newFormState;
		try {
			if (showAlert) frappe.show_alert({ message: __("Fetching quotation details…"), indicator: "blue" });
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_new_cof_meta",
				args: { quotation: qtnName }
			});
			if (res && res.message && res.message.quote_data) {
				const qd = res.message.quote_data;
				S.quotation_id = qd.quotation_id;
				S.opportunity_id = qd.opportunity;
				if (!S.subjectTouched) S.subject = qd.subject || "";
				S.customer = qd.customer;
				S.customer_title = qd.customer_title;
				S.customer_initials = me.ini(qd.customer_title || qd.customer);
				if (qd.sales_person) S.sales_person = qd.sales_person;
				if (qd.company) S.company = qd.company;
				if (qd.company_address_line) S.company_address_line = qd.company_address_line;
				if (qd.tax_template) S.tax = qd.tax_template;
				if (qd.items && qd.items.length) S.rawItems = qd.items;
				if (qd.contacts && qd.contacts.length) {
					S.contacts = qd.contacts.map(c => Object.assign({}, c, {
						full_name: c.full_name || c.name,
						initials: c.initials || me.ini(c.full_name || c.name),
						selected: c.selected !== undefined ? !!c.selected : true
					}));
				}
				if (qd.customer_contacts && qd.customer_contacts.length) {
					S.customer_contacts = qd.customer_contacts.map(c => Object.assign({}, c, {
						full_name: c.full_name || c.name,
						initials: c.initials || me.ini(c.full_name || c.name)
					}));
				} else if (S.contacts && S.contacts.length) {
					S.customer_contacts = S.contacts.slice();
				}
				if (qd.billing_address) S.billing_address = qd.billing_address;
				if (qd.shipping_address) S.shipping_address = qd.shipping_address;
				if (qd.company_address) S.company_address = qd.company_address;
				if (qd.customer_addresses) S.customer_addresses = qd.customer_addresses;
				if (qd.company_addresses) S.company_addresses = qd.company_addresses;
				me.applyQuotationPaymentTerms(qd);

				// Also ensure customerQuotations are loaded if not already
				if (!S.customerQuotations || !S.customerQuotations.length) {
					try {
						const qres = await frappe.call({
							method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.get_customer_quotations",
							args: { customer: S.customer }
						});
						if (qres && qres.message) {
							S.customerQuotations = qres.message;
						}
					} catch (e) {}
				}

				if (showAlert) frappe.show_alert({ message: __("Quotation {0} loaded successfully", [qtnName]), indicator: "green" });
				me.renderNewFormDOM();
			}
		} catch (err) {
			console.error("Failed to load quotation:", err);
			frappe.msgprint(__("Could not load quotation details: {0}", [err.message || "Error"]));
		}
	}

	openNewCofQuotationPicker() {
		const me = this;
		const S = me.newFormState;
		const d = new frappe.ui.Dialog({
			title: __("Select Quotation for COF"),
			fields: [
				{
					label: __("Quotation"),
					fieldname: "quotation",
					fieldtype: "Link",
					options: "Quotation",
					default: S.quotation_id,
					reqd: 1,
					get_query: () => {
						return {
							filters: {
								docstatus: ["<", 2]
							}
						};
					}
				}
			],
			primary_action_label: __("Load Quotation"),
			primary_action: async (vals) => {
				const qtn = vals.quotation;
				d.hide();
				if (!qtn) return;
				await me.loadNewCofQuotation(qtn, true);
			}
		});
		d.show();
	}

	async submitCof(action) {
		const me = this;
		const S = me.newFormState;

		const selectedContacts = (S.contacts || []).filter(c => c.selected);
		const primaryContact = selectedContacts.find(c => c.is_primary) || selectedContacts[0] || (S.contacts || [])[0] || {};
		const billAddr = S.billing_address || {};
		const shipAddr = S.shipping_address || {};
		const compAddr = S.company_address || {};

		// Validate required fields
		const missing = [];
		if (!S.customer) missing.push(__("Customer"));
		if (!S.quotation_id) missing.push(__("Quotation"));
		if (!(S.subject || "").trim()) missing.push(__("Subject"));
		if (!(S.poNo || "").trim()) missing.push(__("Customer PO number"));
		if (!S.poDate) missing.push(__("PO date"));
		if (!S.poAttachment) missing.push(__("Customer PO attachment (Mandatory)"));

		if (action === "approval") {
			if (!primaryContact || (!primaryContact.full_name && !primaryContact.name)) missing.push(__("Primary contact"));
			if (!billAddr.name && !billAddr.display && !billAddr.title) missing.push(__("Billing address"));
			if (!shipAddr.name && !shipAddr.display && !shipAddr.title) missing.push(__("Shipping address"));
			if (!S.rawItems || !S.rawItems.length) missing.push(__("Order items from quotation"));
		}

		if (missing.length) {
			frappe.msgprint({
				title: __("Missing Required Fields"),
				message: __("Please provide the following before proceeding:<br>• {0}", [missing.join("<br>• ")]),
				indicator: "red"
			});
			return;
		}

		const grandAmt = S.rawItems.reduce((t, x) => t + ((Number(x.qty) || 1) * (Number(x.rate) || 0)), 0) * 1.18;
		const customMilestones = (S.custom_schedule && S.custom_schedule.length)
			? S.custom_schedule
			: [["Advance", 30, "on order", "#2f4de0"], ["On delivery", 50, "on delivery", "#14b8a6"], ["After install", 20, "30 days after install", "#f59e0b"]];

		const qDelDays = S.delDays || 15;
		const qDelDue = `${qDelDays} days after delivery`;

		const PAY = {
			adv: [["Advance", 100, "on order", "#2f4de0", null]],
			del: (S.quotation_pay_preset === "del" && S.quotation_milestones && S.quotation_milestones.length)
				? S.quotation_milestones
				: [["On delivery", 100, qDelDue, "#14b8a6", null]],
			split: (S.quotation_pay_preset === "split" && S.quotation_milestones && S.quotation_milestones.length)
				? S.quotation_milestones
				: [["Advance", 50, "on order", "#2f4de0", null], ["On delivery", 50, qDelDue, "#14b8a6", null]],
			custom: (S.quotation_pay_preset === "custom" && S.quotation_milestones && S.quotation_milestones.length)
				? S.quotation_milestones
				: customMilestones
		};
		const schedule = (PAY[S.pay] || PAY[S.quotation_pay_preset] || PAY.adv).map(r => ({
			label: r[0],
			pct: r[1],
			due: r[2],
			due_date: r[4] || null,
			amt: Math.round(grandAmt * r[1] / 100)
		}));

		const payload = {
			action: action,
			po_no: (S.poNo || "").trim(),
			subject: (S.subject || "").trim(),
			po_date: S.poDate,
			del_date: S.delDate,
			priority: S.priority,
			customer: S.customer,
			customer_name: S.customer_title || S.customer,
			quotation_id: S.quotation_id,
			company: S.company,
			sales_person: S.sales_person,
			tax_template: S.tax,
			payment_terms_template: S.payment_terms_template || "",
			terms: S.payment_terms || "",
			po_attachment: S.poAttachment,
			bill_address_name: billAddr.name || billAddr.title || "",
			bill_address_text: billAddr.display || billAddr.line || "",
			ship_address_name: shipAddr.name || shipAddr.title || "",
			ship_address_text: shipAddr.display || shipAddr.line || "",
			company_address_name: compAddr.name || compAddr.title || S.company || "",
			company_address_text: compAddr.display || compAddr.line || S.company_address_line || "",
			contact_person: primaryContact.docname || primaryContact.name || "",
			note: S.note || "",
			items: S.rawItems.map(it => ({
				item_code: it.item_code || it.name,
				name: it.name,
				desc: it.desc,
				brand: it.brand,
				type: it.type,
				qty: it.qty,
				rate: it.rate,
				buy: it.buy,
				orc: it.orc,
				opportunity_item: it.opportunity_item || "",
				sq: (it.sq && it.sq !== "—") ? it.sq : ""
			})),
			contacts: selectedContacts.map(c => ({
				name: c.name,
				docname: c.docname || c.name,
				full_name: c.full_name || c.name,
				role: c.role || "Contact",
				email: c.email || "",
				phone: c.phone || "",
				is_primary: !!c.is_primary
			})),
			schedule: schedule
		};

		frappe.show_alert({
			message: action === "approval" ? __("Sending COF for approval…") : __("Saving COF as draft…"),
			indicator: "blue"
		});

		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.create_new_cof",
				args: { data: payload }
			});

			if (res && res.message && res.message.status === "success") {
				const docName = res.message.name;
				frappe.show_alert({
					message: action === "approval" ? __("COF {0} sent for approval!", [docName]) : __("COF {0} saved as draft!", [docName]),
					indicator: "green"
				});
				frappe.set_route("cof-list-v3", docName);
			} else {
				throw new Error((res && res.message && res.message.message) || "Failed to create COF");
			}
		} catch (err) {
			console.error("Error creating COF:", err);
			frappe.msgprint({
				title: __("Failed to Create COF"),
				message: err.message || __("An error occurred while creating Customer Order Form."),
				indicator: "red"
			});
		}
	}

	renderTeamAccess(doc) {
		const $box = this.$content.find("#cofv3-team-access");
		if (!$box.length) return;
		const canManageAccess = this.canShare(doc) || this.canWrite(doc);

		const API_TA = "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.";
		const esc = frappe.utils.escape_html;
		const ownerUid = doc.owner || "";
		let ownerName = (this.detailData && this.detailData.owner_name) || doc._owner_full_name || (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "";
		if (ownerName === "You" || ownerName === __("You")) {
			ownerName = (this.detailData && this.detailData.owner_name)
				|| doc._owner_full_name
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
			Global: "Everyone whose role allows Customer Order Form",
		};
		const segBtn = (v) => {
			const on = v === vis;
			return `<button type="button" class="cofv3-ta-seg-btn ${on ? "active" : ""}" data-vis="${v}" style="display:inline-flex;align-items:center;gap:5px;border-radius:6px;padding:3px 12px;font-size:11.5px;cursor:${canManageAccess ? "pointer" : "default"};opacity:${canManageAccess ? "1" : "0.85"};${on
				? "background:#fff;color:#1e40af;border:1px solid #e2e8f0;box-shadow:0 1px 2px rgba(0,0,0,0.05);font-weight:600;"
				: "background:transparent;color:#64748b;border:1px solid transparent;font-weight:500;"}">${VIS_ICON[v]} ${v}</button>`;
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
			return `<span class="cofv3-ta-team-chip" data-team="${esc(tName)}" title="${esc(tName)}${canManageAccess ? ` · ${__("click to change permissions")}` : ""}" style="display:inline-flex;align-items:center;gap:5px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">
				<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
				${esc(tName)} · ${esc(teamCanTxt(tObj))}
				<button type="button" class="cofv3-ta-team-eye" data-team="${esc(tName)}" title="${__("View team members")}" style="width:16px;height:16px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:10px;line-height:1;border:none;cursor:pointer;padding:0;margin-left:2px;">
					<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
				</button>
				${canManageAccess ? `<button type="button" class="cofv3-ta-team-x" title="${__("Remove team")}" style="width:14px;height:14px;border-radius:50%;background:#bfdbfe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}
			</span>`;
		};

		$box.html(`
			<div class="cofv3-team-access-head" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
				<b style="font-size:14px;font-weight:700;color:#0f172a;">Team & Access</b>
				${canManageAccess ? `
				<button type="button" class="cofv3-btn-reassign" style="display:inline-flex;align-items:center;gap:5px;background:#eff6ff;color:#2563eb;border:1px solid #bfdbfe;border-radius:6px;padding:3px 10px;font-size:11.5px;font-weight:600;cursor:pointer;">
					<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
					Reassign
				</button>` : ""}
			</div>
			<div class="cofv3-ta-body" style="display:flex;flex-direction:column;gap:11px;font-size:12.5px;">
				<!-- Row 1: Owner -->
				<div class="cofv3-ta-row" style="display:flex;align-items:center;">
					<span class="cofv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;">Owner</span>
					<div class="cofv3-ta-val" style="display:inline-flex;align-items:center;gap:7px;">
						<span style="width:22px;height:22px;border-radius:50%;background:#fce7f3;color:#db2777;font-size:10px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ownerIni)}</span>
						<b style="color:#0f172a;font-size:13px;font-weight:700;">${esc(ownerName)}</b>
					</div>
				</div>

				<!-- Row 2: Reports to -->
				<div class="cofv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="cofv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;">Reports to</span>
					<div class="cofv3-ta-val cofv3-ta-reports" style="color:#334155;font-size:12.5px;font-weight:500;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<!-- Row 3: Sales team -->
				<div class="cofv3-ta-row cofv3-ta-row-sales" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="cofv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">Sales team</span>
					<div class="cofv3-ta-val cofv3-ta-sales" style="color:#334155;font-size:12.5px;font-weight:500;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="cofv3-ta-members-box cofv3-ta-sales-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<!-- Row 4: Customer team -->
				<div class="cofv3-ta-row cofv3-ta-row-cust" style="display:flex;align-items:flex-start;flex-wrap:wrap;">
					<span class="cofv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Customer team</span>
					<div class="cofv3-ta-val cofv3-ta-cust" style="display:flex;flex-direction:column;gap:4px;min-width:0;flex:1;"><span style="color:#94a3b8;">…</span></div>
					<div class="cofv3-ta-members-box cofv3-ta-cust-members-box" style="display:none;width:100%;margin-top:6px;"></div>
				</div>

				<!-- Row 5: Pre-sales -->
				<div class="cofv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="cofv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Pre-sales</span>
					<div class="cofv3-ta-val cofv3-ta-presales" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="color:#94a3b8;">…</span></div>
				</div>

				<!-- Row 6: Visibility -->
				<div class="cofv3-ta-row cofv3-ta-row-vis" style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:6px;">
					<span class="cofv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:5px;">Visibility</span>
					<div class="cofv3-ta-val" style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1 1 180px;max-width:100%;">
						<div class="cofv3-ta-segmented" style="display:inline-flex;align-items:center;background:#f1f5f9;border-radius:8px;padding:3px;gap:2px;width:max-content;max-width:100%;flex-wrap:wrap;box-sizing:border-box;">
							${segBtn("Private")}${segBtn("Team")}${segBtn("Global")}
						</div>
						<div class="cofv3-ta-teams-wrap" style="display:${vis === "Team" ? "flex" : "none"};align-items:center;gap:6px;flex-wrap:wrap;">
							<div class="cofv3-ta-teams" style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
								${teams.map(teamChip).join("")}
							</div>
							${canManageAccess ? `<button type="button" class="cofv3-ta-add-team" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ Add team</button>` : ""}
						</div>
						<div class="cofv3-ta-members-box cofv3-ta-vis-members-box" style="display:none;width:100%;margin-top:6px;"></div>
						<div class="cofv3-ta-team-find" style="display:none;max-width:240px;"></div>
						<div class="cofv3-ta-team-panel"></div>
						<span class="cofv3-ta-vis-hint" style="font-size:11px;color:#64748b;line-height:1.35;">${VIS_HINT[vis]}</span>
					</div>
				</div>

				<!-- Row 7: Shared with -->
				<div class="cofv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="cofv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:3px;">Shared with</span>
					<div class="cofv3-ta-val cofv3-ta-shared" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0;">
						<span style="font-size:11px;color:#94a3b8;">Loading…</span>
					</div>
				</div>

				<!-- Row 8: Brand -->
				<div class="cofv3-ta-row" style="display:flex;align-items:flex-start;">
					<span class="cofv3-ta-label" style="width:105px;flex-shrink:0;color:#64748b;font-size:12px;margin-top:2px;">Brand</span>
					<div class="cofv3-ta-val cofv3-ta-brand" style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;"><span style="color:#94a3b8;">…</span></div>
				</div>
			</div>

			<!-- Footer -->
			<div class="cofv3-ta-foot" style="border-top:1px solid #f1f5f9;margin-top:14px;padding-top:12px;display:flex;align-items:center;justify-content:space-between;font-size:12px;">
				<span class="cofv3-ta-count" style="color:#94a3b8;">Counting who can see this Customer Order Form…</span>
				<a href="javascript:void(0)" class="cofv3-ta-view-list" style="color:#2563eb;font-weight:600;text-decoration:none;cursor:pointer;">View list →</a>
			</div>
			<div class="cofv3-ta-seelist" style="display:none;"></div>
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
							<span class="cofv3-mb-count" style="font-size:10.5px;background:#e2e8f0;color:#475569;border-radius:999px;padding:1px 7px;font-weight:600;">Loading…</span>
						</div>
						<button type="button" class="cofv3-mb-close" style="background:none;border:none;color:#94a3b8;font-size:16px;line-height:1;cursor:pointer;padding:0 4px;" title="${__("Close")}">×</button>
					</div>
					<div class="cofv3-mb-list" style="display:flex;flex-direction:column;gap:5px;max-height:180px;overflow-y:auto;">
						<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("Loading team members…")}</span>
					</div>
				</div>
			`).slideDown(150);

			$container.find(".cofv3-mb-close").on("click", (e) => {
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
				$container.find(".cofv3-mb-count").text(`${data.count || members.length} ${members.length === 1 ? __("member") : __("members")}`);
				if (!members.length) {
					$container.find(".cofv3-mb-list").html(`<span style="font-size:11.5px;color:#94a3b8;padding:4px 0;">${__("No members found in this team.")}</span>`);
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
				$container.find(".cofv3-mb-list").html(html);
			});
		};

		// Visibility: save Private / Team / Global and the teams
		const saveVis = (newVis, newTeams) => {
			frappe.call({
				method: "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.set_cof_visibility",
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
				if (kind === "team" && vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length) && !$box.find(".cofv3-ta-team-panel").children().length) {
					this.renderTeamAccess(doc);
				}
			};
			$(`<button type="button" title="${__("Close")}" style="width:20px;height:20px;border-radius:50%;border:none;background:#eff6ff;color:#2563eb;font-size:12px;line-height:1;cursor:pointer;padding:0;flex-shrink:0;">×</button>`)
				.appendTo($f).on("click", closePicker);
			const $list = $(`<div style="display:none;position:absolute;left:0;top:31px;z-index:20;width:${kind === "team" ? 240 : 290}px;max-width:calc(100vw - 32px);background:#fff;border:1px solid #e2e8f0;border-radius:10px;box-shadow:0 8px 24px rgba(15,23,42,0.12);padding:4px;max-height:260px;overflow-y:auto;box-sizing:border-box;"></div>`).appendTo($f);

			const teamRow = (t) => {
				const added = exclude.includes(t.name);
				return `<div class="cofv3-pick-it" data-v="${esc(t.name)}" data-label="${esc(t.label)}" data-off="${added ? 1 : 0}" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:${added ? "default" : "pointer"};${added ? "opacity:.55;" : ""}">
					<span style="width:22px;height:22px;border-radius:6px;background:#dbeafe;color:#1d4ed8;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${TEAM_IC}</span>
					<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;">${esc(t.label)}</b><span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${t.lead ? __("Lead: {0}", [esc(t.lead)]) : __("No lead")}</span></span>
					${added ? `<span style="font-size:10.5px;color:#16a34a;font-weight:700;white-space:nowrap;">✓ ${__("added")}</span>`
						: `<span style="font-size:10.5px;color:#94a3b8;white-space:nowrap;">${t.members} ${t.members === 1 ? __("person") : __("people")}</span>`}
				</div>`;
			};
			const personRow = (p) => {
				const c = AVC[[...p.user].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVC.length];
				const ini = (p.full_name || p.user).split(" ").filter(Boolean).map((w) => w[0]).join("").toUpperCase().slice(0, 2);
				return `<div class="cofv3-pick-it" data-v="${esc(p.user)}" data-label="${esc(p.full_name)}" data-off="0" style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:7px;cursor:pointer;">
					<span style="width:22px;height:22px;border-radius:50%;background:${c[0]};color:${c[1]};font-size:9.5px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(ini)}</span>
					<span style="flex:1;min-width:0;line-height:1.25;"><b style="display:block;font-size:12px;font-weight:600;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.full_name)}</b>
						<span style="display:block;font-size:10.5px;color:#1d4ed8;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc((p.teams || []).join(", ") || __("No team"))}</span>
						<span style="display:block;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.user)}</span></span>
					${p.role ? `<span title="${esc(p.role)}" style="font-size:10px;font-weight:600;color:#475569;background:#f1f5f9;border-radius:999px;padding:1px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:92px;flex-shrink:0;">${esc(p.role)}</span>` : ""}
				</div>`;
			};

			let seq = 0;
			const method = "renewal_module.custom_module.page.cof_list_v3.cof_list_v3." + (kind === "team" ? "search_teams_for_access" : "search_people_for_access");
			const search = frappe.utils.debounce(() => {
				const q = ($in.val() || "").trim(), my = ++seq;
				frappe.call({ method, args: { txt: q } }).then((r) => {
					if (my !== seq) return;
					const res = r.message || [];
					$list.html(res.length ? res.map(kind === "team" ? teamRow : personRow).join("")
						: `<div style="padding:9px 10px;font-size:11.5px;color:#94a3b8;">${q ? __("No {0} matches “{1}”", [kind === "team" ? __("team") : __("person"), esc(q)]) : __("Nothing to show")}</div>`).show();
				});
			}, 250);
			$list.on("mouseenter", '.cofv3-pick-it[data-off="0"]', (e) => $(e.currentTarget).css("background", "#eff6ff"))
				.on("mouseleave", ".cofv3-pick-it", (e) => $(e.currentTarget).css("background", ""))
				.on("mousedown", ".cofv3-pick-it", (e) => {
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
			$box.find(".cofv3-ta-team-panel").html(`<div style="margin-top:8px;border:1.5px solid #2f4de0;background:#f8fafc;border-radius:12px;padding:12px;box-sizing:border-box;">
				<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;">
					<b style="font-size:13px;color:#0f172a;">${__("Set access for {0}", [esc(teamName)])}</b>
					<span style="font-size:11px;background:#dbeafe;color:#1d4ed8;border-radius:999px;padding:2px 8px;font-weight:600;">${__("Team")}</span>
				</div>
				<div style="font-size:11.5px;color:#64748b;margin-bottom:10px;">${__("Tick what members of {0} can do on this Customer Order Form. Their role can still limit it.", [esc(teamName)])}</div>
				
				<!-- Team members preview inside panel -->
				<div class="cofv3-tp-members" style="margin-bottom:10px;background:#fff;border:1px solid #e2e8f0;border-radius:9px;padding:8px 10px;">
					<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
						<span style="font-size:11px;font-weight:700;color:#475569;text-transform:uppercase;letter-spacing:.04em;">${__("Team Members")}</span>
						<span class="cofv3-tp-members-count" style="font-size:10.5px;color:#64748b;">Loading…</span>
					</div>
					<div class="cofv3-tp-members-list" style="display:flex;flex-direction:column;gap:4px;max-height:120px;overflow-y:auto;font-size:11.5px;color:#64748b;">
						${__("Loading…")}
					</div>
				</div>

				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", "View · always", "See it in lists and reports: name, customer, status, amount", true, true)}
					${opt("read", "Read · always", "Open full details: items, prices, notes, files, history", true, true)}
					${opt("write", "Edit", "Change items, prices, terms, validity; add notes and files", !!cur.write, false)}
					${opt("share", "Share", "Share this Customer Order Form with other people or teams", !!cur.share, false)}
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
					<button type="button" class="cofv3-tp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="cofv3-tp-save" data-team="${esc(teamName)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12px;font-weight:600;cursor:pointer;">${__("Save Permissions")}</button>
				</div>
			</div>`);

			frappe.call({
				method: API_TA + "get_team_members",
				args: { team: teamName },
			}).then((r) => {
				const data = r.message || { count: 0, members: [] };
				const members = data.members || [];
				const $p = $box.find(".cofv3-ta-team-panel");
				$p.find(".cofv3-tp-members-count").text(`${members.length} ${members.length === 1 ? __("person") : __("people")}`);
				if (!members.length) {
					$p.find(".cofv3-tp-members-list").html(`<span style="color:#94a3b8;">${__("No members assigned to this team")}</span>`);
					return;
				}
				$p.find(".cofv3-tp-members-list").html(members.map((m) => {
					const isLead = (m.role || "").toLowerCase().includes("lead");
					return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 0;">
						<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"><b style="color:#0f172a;">${esc(m.name || m.user)}</b>${m.designation ? ` <span style="color:#64748b;">(${esc(m.designation)})</span>` : ""}</span>
						<span style="font-size:9.5px;padding:1px 6px;border-radius:999px;background:${isLead ? "#dcfce7" : "#f1f5f9"};color:${isLead ? "#15803d" : "#64748b"};font-weight:600;flex-shrink:0;">${esc(m.role || "Member")}</span>
					</div>`;
				}).join(""));
			});
		};

		$box.off("change.cofv3tpopt").on("change", ".cofv3-ta-team-panel .cofv3-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".cofv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});

		$box.off("click.cofv3tpcancel").on("click", ".cofv3-tp-cancel", () => {
			$box.find(".cofv3-ta-team-panel").empty();
			$box.find(".cofv3-ta-team-find").hide().empty();
			if (vis !== "Team" && (!doc.siq_teams || !doc.siq_teams.length)) {
				this.renderTeamAccess(doc);
			}
		});

		$box.off("click.cofv3tpsave").on("click", ".cofv3-tp-save", (e) => {
			const tName = $(e.currentTarget).attr("data-team");
			const w = $box.find('.cofv3-ta-team-panel input[data-k="write"]').is(":checked") ? 1 : 0;
			const s = $box.find('.cofv3-ta-team-panel input[data-k="share"]').is(":checked") ? 1 : 0;

			const existing = teams.find((x) => x.team === tName);
			if (existing) {
				existing.read = 1;
				existing.write = w;
				existing.share = s;
			} else {
				teams.push({ team: tName, read: 1, write: w, share: s });
			}
			$box.find(".cofv3-ta-team-panel").empty();
			saveVis("Team", teams);
		});

		$box.off("click.cofv3teamchip").on("click", ".cofv3-ta-team-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".cofv3-ta-team-x, .cofv3-ta-team-eye").length) return;
			const t = $(e.currentTarget).attr("data-team");
			openTeamPanel(t);
		});

		$box.off("click.cofv3teameye").on("click", ".cofv3-ta-team-eye", (e) => {
			e.stopPropagation();
			const t = $(e.currentTarget).attr("data-team") || $(e.currentTarget).closest(".cofv3-ta-team-chip").attr("data-team");
			showTeamMembersBox($box.find(".cofv3-ta-vis-members-box"), t);
		});

		const pickTeam = (cb) => inlinePicker($box.find(".cofv3-ta-team-find"), { kind: "team", exclude: teams.map((x) => x.team), onPick: cb });

		$box.find(".cofv3-ta-seg-btn").on("click", (e) => {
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
					$box.find(".cofv3-ta-teams-wrap").show();
					$box.find(".cofv3-ta-seg-btn").removeClass("active").css({ background: "transparent", color: "#64748b", border: "1px solid transparent", "font-weight": "500" });
					$(e.currentTarget).addClass("active").css({ background: "#fff", color: "#1e40af", border: "1px solid #e2e8f0", "box-shadow": "0 1px 2px rgba(0,0,0,0.05)", "font-weight": "600" });
					$box.find(".cofv3-ta-vis-hint").text(VIS_HINT["Team"]);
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
				frappe.confirm(__("Make this Customer Order Form <b>Global</b>? Everyone whose role allows Customer Order Form will see it."), () => saveVis("Global", teams));
				return;
			}
			saveVis(v, teams);
		});

		$box.off("click.cofv3addteam").on("click", ".cofv3-ta-add-team", () => {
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

		$box.off("click.cofv3teamx").on("click", ".cofv3-ta-team-x", (e) => {
			e.stopPropagation();
			if (!canManageAccess) return;
			const tName = $(e.currentTarget).closest(".cofv3-ta-team-chip").attr("data-team");
			const left = teams.filter((x) => x.team !== tName);
			if (!left.length) { frappe.msgprint(__("Team needs at least one team. Choose Private or Global instead.")); return; }
			$box.find(".cofv3-ta-team-panel").empty();
			saveVis("Team", left);
		});

		$box.find(".cofv3-btn-reassign").on("click", () => {
			if (!canManageAccess) return;
			this.openReassignModal(doc);
		});

		// Shared with: real shares, inline add / change
		const $shared = $box.find(".cofv3-ta-shared");
		$box.find(".cofv3-ta-body").after('<div class="cofv3-ta-share-panel"></div>');
		const $panel = $box.find(".cofv3-ta-share-panel");
		let shares = [];
		const canTxt = (s) => ["View", "Read"].concat(s.write ? ["Edit"] : [], s.share ? ["Share"] : []).join(", ") + (flt(s.credit) ? ` · ${flt(s.credit)}%` : "");
		const drawShares = (list) => {
			shares = list || [];
			$shared.html(`${shares.filter((s) => !s.presales).map((s) => `<span class="cofv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.user)}${canManageAccess ? " · click to change" : ""}" style="display:inline-flex;align-items:center;gap:5px;background:#fef3c7;color:#b45309;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">${esc(s.name)} · ${canTxt(s)}${canManageAccess ? `<button type="button" class="cofv3-ta-share-x" title="Stop sharing" style="width:14px;height:14px;border-radius:50%;background:#fde68a;color:#b45309;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("")}
				${canManageAccess ? `<button type="button" class="cofv3-ta-btn-add-person" style="display:inline-flex;align-items:center;gap:4px;border:1.5px dashed #93c5fd;background:#fff;color:#2563eb;border-radius:999px;padding:2px 10px;font-size:11px;font-weight:600;cursor:pointer;">+ Add person</button>` : ""}
				<div class="cofv3-ta-share-find" style="display:none;width:100%;"></div>`);
			const ps = shares.filter((s) => s.presales);
			$box.find(".cofv3-ta-presales").html(ps.length ? ps.map((s) => `<span class="cofv3-ta-share-chip" data-user="${esc(s.user)}" title="${esc(s.role)}${canManageAccess ? " · click to change" : ""}" style="display:inline-flex;align-items:center;gap:6px;background:#f3e8ff;color:#7c3aed;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:${canManageAccess ? "pointer" : "default"};">${esc(s.name)} · ${canTxt(s)}${canManageAccess ? `<button type="button" class="cofv3-ta-share-x" title="Stop sharing" style="width:14px;height:14px;border-radius:50%;background:#e9d5ff;color:#7c3aed;display:inline-flex;align-items:center;justify-content:center;font-size:11px;line-height:1;border:none;cursor:pointer;padding:0;">×</button>` : ""}</span>`).join("") : '<span style="color:#94a3b8;">—</span>');
		};
		const opt = (key, title, text, on, locked) => `<label class="cofv3-sp-opt" style="display:flex;gap:10px;align-items:flex-start;padding:9px 11px;border:1px solid ${on ? "#c7d2fe" : "#e2e8f0"};background:${on ? "#eef2ff" : "#fff"};border-radius:9px;cursor:${locked ? "default" : "pointer"};margin:0;">
				<input type="checkbox" data-k="${key}" ${on ? "checked" : ""} ${locked ? "disabled" : ""} style="width:16px;height:16px;margin-top:2px;accent-color:#2f4de0;flex-shrink:0;">
				<span><b style="font-size:12.5px;color:#0f172a;">${title}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${text}</span></span></label>`;
		const openPanel = (user, label) => {
			const cur = shares.find((s) => s.user === user);
			const nm = cur ? cur.name : (label || frappe.user.full_name(user) || user);
			$panel.html(`<div style="margin-top:12px;border:1.5px solid #2f4de0;border-radius:12px;padding:12px;">
				<b style="font-size:13px;color:#0f172a;">${cur ? __("Change access for {0}", [esc(nm)]) : __("Share with {0}", [esc(nm)])}</b>
				<div style="font-size:11.5px;color:#64748b;margin:2px 0 10px;">${__("Tick what {0} can do on this Customer Order Form. Their role can still limit it.", [esc(nm)])}</div>
				<div style="display:flex;flex-direction:column;gap:6px;">
					${opt("view", "View · always", "See it in lists and reports: name, customer, status, amount", true, true)}
					${opt("read", "Read · always", "Open full details: items, prices, notes, files, history", true, true)}
					${opt("write", "Edit", "Change items, prices, terms, validity; add notes and files", cur ? !!cur.write : false, false)}
					${opt("share", "Share", "Share this Customer Order Form with other people or teams", cur ? !!cur.share : false, false)}
					
					<div style="display:flex;align-items:center;gap:10px;padding:9px 11px;border:1px solid #e2e8f0;border-radius:9px;">
						<span style="flex:1;min-width:0;"><b style="font-size:12.5px;color:#0f172a;">${__("Sales team credit")}</b><span style="display:block;font-size:11.5px;color:#64748b;line-height:1.35;">${__("Their share of this Customer Order Form. It comes from the owner's share. 0 = access only.")}</span></span>
						<input type="number" class="cofv3-sp-pct" min="0" max="100" step="5" value="${cur ? flt(cur.credit) : 50}" style="width:64px;height:30px;border:1px solid #cbd5e1;border-radius:7px;padding:0 6px;font-size:13px;text-align:right;"><b style="font-size:12.5px;color:#334155;">%</b>
					</div>
				</div>
				<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:10px;">
					<button type="button" class="cofv3-sp-cancel" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:6px 14px;font-size:12.5px;font-weight:600;cursor:pointer;">${__("Cancel")}</button>
					<button type="button" class="cofv3-sp-save" data-user="${esc(user)}" style="background:#2f4de0;color:#fff;border:none;border-radius:8px;padding:6px 16px;font-size:12.5px;font-weight:600;cursor:pointer;">${cur ? __("Save") : __("Share")}</button>
				</div></div>`);
		};

		$shared.on("click", ".cofv3-ta-btn-add-person", () => {
			if (!canManageAccess) return;
			inlinePicker($shared.find(".cofv3-ta-share-find"), { kind: "person", onPick: (u, label) => openPanel(u, label) });
		});

		$box.off("click.cofv3chip").on("click.cofv3chip", ".cofv3-ta-share-chip", (e) => {
			if (!canManageAccess) return;
			if ($(e.target).closest(".cofv3-ta-share-x").length) return;
			openPanel($(e.currentTarget).attr("data-user"));
		});
		$box.off("click.cofv3x").on("click.cofv3x", ".cofv3-ta-share-x", (e) => {
			e.stopPropagation();
			if (!canManageAccess) return;
			const user = $(e.currentTarget).closest(".cofv3-ta-share-chip").attr("data-user");
			frappe.call({ method: API_TA + "unshare_cof", args: { name: doc.name, user } }).then((r) => {
				$panel.empty();
				drawShares(r.message);
				frappe.show_alert({ message: __("Removed"), indicator: "orange" });
			});
		});
		$panel.on("change", ".cofv3-sp-opt input", (e) => {
			const on = e.currentTarget.checked;
			$(e.currentTarget).closest(".cofv3-sp-opt").css({ background: on ? "#eef2ff" : "#fff", "border-color": on ? "#c7d2fe" : "#e2e8f0" });
		});
		$panel.on("click", ".cofv3-sp-cancel", () => {
			$panel.empty();
			$shared.find(".cofv3-ta-share-find").hide().empty();
		});
		$panel.on("click", ".cofv3-sp-save", (e) => {
			const user = $(e.currentTarget).attr("data-user");
			const k = (key) => ($panel.find(`input[data-k="${key}"]`).is(":checked") ? 1 : 0);
			frappe.call({ method: API_TA + "share_cof", args: { name: doc.name, user, write: k("write"), share: k("share"), credit: $panel.find(".cofv3-sp-pct").val() || 0 } })
				.then((r) => {
					$panel.empty();
					drawShares(r.message);
					frappe.show_alert({ message: __("Saved"), indicator: "green" });
				});
		});
		frappe.call({ method: API_TA + "get_cof_shares", args: { name: doc.name } }).then((r) => drawShares(r.message));

		// Reports to, Sales team, Customer team, Brand: real data
		const dash = '<span style="color:#94a3b8;">—</span>';
		frappe.call({ method: API_TA + "get_team_access", args: { name: doc.name } }).then((r) => {
			const m = r.message || {};
			$box.find(".cofv3-ta-reports").html((m.reports_to || []).length ? m.reports_to.map((n) => esc(n)).join(" → ") : dash);

			// Sales team row: owner's team with member preview + credit split
			const ownerTeams = m.owner_teams || [];
			if (ownerTeams.length) {
				const badges = ownerTeams.map((t) => `
					<span class="cofv3-ta-sales-team-btn" data-team="${esc(t.name)}" title="${__("Click to view members of {0}", [esc(t.label || t.name)])}" style="display:inline-flex;align-items:center;gap:5px;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t.label || t.name)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#bae6fd;color:#0284c7;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				const splitInfo = (m.sales_team || []).length ? `<span style="color:#64748b;font-size:11.5px;margin-left:4px;">(${m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(", ")})</span>` : "";
				$box.find(".cofv3-ta-sales").html(`<div style="display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px;">${badges}${splitInfo}</div>`);
			} else if ((m.sales_team || []).length) {
				$box.find(".cofv3-ta-sales").html(m.sales_team.map((s) => `${esc(s.name)} ${flt(s.pct)}%`).join(" · "));
			} else {
				$box.find(".cofv3-ta-sales").html(dash);
			}

			// Customer team row
			const custTeams = m.customer_teams || [];
			if (custTeams.length) {
				const custBadges = custTeams.map((t) => `
					<span class="cofv3-ta-cust-team-btn" data-team="${esc(t)}" title="${__("Click to view members of {0}", [esc(t)])}" style="display:inline-flex;align-items:center;gap:5px;background:#d1fae5;color:#047857;border:1px solid #a7f3d0;border-radius:999px;padding:2px 8px 2px 10px;font-size:11px;font-weight:600;cursor:pointer;">
						<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M23 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>
						${esc(t)}
						<span style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border-radius:50%;background:#a7f3d0;color:#047857;font-size:10px;">
							<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
						</span>
					</span>
				`).join("");
				$box.find(".cofv3-ta-cust").html(`<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">${custBadges}</div><span style="font-size:11px;color:#64748b;line-height:1.35;">${__("Teams set on this customer")}</span>`);
			} else {
				$box.find(".cofv3-ta-cust").html(dash);
			}

			$box.find(".cofv3-ta-brand").html((m.brands || []).length
				? m.brands.map((b) => `<span style="background:#ffedd5;color:#c2410c;border-radius:6px;padding:2px 8px;font-size:11px;font-weight:700;">${esc(b.brand)}</span>${b.head ? `<span style="color:#64748b;font-size:12px;">head: <b style="color:#0f172a;font-weight:700;">${esc(b.head)}</b></span>` : ""}`).join("")
				: dash);
		});

		$box.off("click.cofv3salesview").on("click", ".cofv3-ta-sales-team-btn", (e) => {
			const teamName = $(e.currentTarget).attr("data-team");
			showTeamMembersBox($box.find(".cofv3-ta-sales-members-box"), teamName);
		});
		$box.off("click.cofv3custview").on("click", ".cofv3-ta-cust-team-btn", (e) => {
			const teamName = $(e.currentTarget).attr("data-team");
			showTeamMembersBox($box.find(".cofv3-ta-cust-members-box"), teamName);
		});

		// Footer: who can see this Customer Order Form
		let seeData = null;
		const WHY = { "Own record": __("Owner"), "Their people": __("Manager"), "Team": __("Team"), "Global or shared": __("Global / shared"), "System Manager": __("Admin"), "Access engine": __("Role") };
		const WHY_C = { "Own record": ["#fce7f3", "#db2777"], "Their people": ["#e0e7ff", "#3730a3"], "Team": ["#dbeafe", "#1d4ed8"], "Global or shared": ["#dcfce7", "#15803d"], "System Manager": ["#fee2e2", "#b91c1c"] };
		const drawSeeList = () => {
			const cols = "display:grid;grid-template-columns:minmax(0,1fr) 92px 70px;gap:6px;";
			$box.find(".cofv3-ta-seelist").html(`<div style="margin-top:10px;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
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
			$box.find(".cofv3-ta-count").css("color", "#475569").html(`<b style="color:#0f172a;font-weight:700;">${seeData.count} ${seeData.count === 1 ? __("person") : __("people")}</b> ${__("can see this Customer Order Form")}`);
		});
		$box.find(".cofv3-ta-view-list").on("click", (e) => {
			e.preventDefault();
			if (!seeData) return;
			const $l = $box.find(".cofv3-ta-seelist"), $a = $(e.currentTarget);
			if ($l.is(":visible")) { $l.hide(); $a.text(__("View list →")); return; }
			drawSeeList(); $l.show(); $a.text(__("Hide ↑"));
		});
	}

	openReassignModal(doc) {
		if (!this.canShare(doc) && !this.canWrite(doc)) {
			frappe.msgprint(__("You do not have permission to reassign this Customer Order Form."));
			return;
		}
		const esc = frappe.utils.escape_html;
		const docId = doc.name || "";
		const cust = doc.customer_name || doc.customer || "";
		const items = (this.detailData && this.detailData.items) || doc.items || [];
		const brand = (items && items.find((x) => x.brand && x.brand !== "—") && items.find((x) => x.brand && x.brand !== "—").brand) || (items && items[0] && items[0].brand && items[0].brand !== "—" ? items[0].brand : "") || "Fortinet";
		const subject = (doc.custom_subject || doc.subject || (doc.title && doc.title !== doc.customer_name ? doc.title : "") || "").trim();
		const ownerUid = doc.owner || "";
		let currentOwner = (this.detailData && this.detailData.owner_name) || doc._owner_full_name || (ownerUid ? this.userFullName(ownerUid) : null) || ownerUid || "";
		if (currentOwner === "You" || currentOwner === __("You")) {
			currentOwner = (this.detailData && this.detailData.owner_name)
				|| doc._owner_full_name
				|| (frappe.boot && frappe.boot.user && (frappe.boot.user.fullname || frappe.boot.user.full_name))
				|| (typeof frappe.user_info === "function" && frappe.user_info(ownerUid) && frappe.user_info(ownerUid).fullname)
				|| (ownerUid === "Administrator" ? "Administrator" : ownerUid)
				|| "";
		}

		$(".cofv3-reassign-ov").remove();

		const $ov = $(`
			<div class="cofv3-ov cofv3-reassign-ov" style="position:fixed;inset:0;z-index:2000;background:rgba(15,23,42,0.48);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;">
				<div class="cofv3-reassign-dialog" style="background:#fff;width:540px;max-width:100%;border-radius:14px;box-shadow:0 20px 40px rgba(15,23,42,0.2);padding:24px;position:relative;animation:cofv3FadeIn 0.2s ease-out;box-sizing:border-box;">
					<!-- Header -->
					<div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:18px;">
						<div>
							<h3 style="font-size:17.5px;font-weight:700;color:#0f172a;margin:0 0 4px;">Reassign ${esc(docId)}</h3>
							<div style="font-size:12.5px;color:#64748b;font-weight:500;">
								${[esc(cust), esc(brand), esc(subject)].filter(Boolean).join(" · ")}
							</div>
						</div>
						<button type="button" class="cofv3-reassign-close" style="width:28px;height:28px;border-radius:8px;border:1px solid #e2e8f0;background:#fff;color:#64748b;display:flex;align-items:center;justify-content:center;font-size:16px;cursor:pointer;padding:0;transition:all 0.15s;" title="Close">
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
							<div class="cofv3-reassign-to-wrap"></div>
						</div>
					</div>

					<!-- New Team Row -->
					<div style="display:flex;align-items:center;gap:8px;font-size:12.5px;margin-bottom:16px;">
						<span style="color:#64748b;">New team</span>
						<span id="cofv3-reassign-team-chip" style="background:#eff6ff;color:#2563eb;font-weight:700;font-size:12px;padding:2px 10px;border-radius:999px;">—</span>
						<span style="color:#64748b;">from the new owner</span>
					</div>

					<!-- Keep Access Notice Box -->
					<div style="background:#fffdf0;border:1px solid #fef08a;border-radius:10px;padding:12px 14px;display:flex;align-items:flex-start;gap:10px;margin-bottom:16px;">
						<input type="checkbox" id="cofv3-reassign-keep-chk" checked style="width:16px;height:16px;accent-color:#2563eb;cursor:pointer;margin-top:2px;">
						<label for="cofv3-reassign-keep-chk" style="margin:0;cursor:pointer;">
							<b style="display:block;font-size:13px;color:#78350f;font-weight:700;">Keep ${esc(currentOwner)}'s access</b>
							<span style="display:block;font-size:11.5px;color:#92400e;margin-top:2px;line-height:1.35;">Only for this Customer Order Form. They'll be added under "Shared with".</span>
						</label>
					</div>

					<!-- Reason Row -->
					<div style="margin-bottom:16px;">
						<label style="display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:6px;">Reason</label>
						<div style="position:relative;">
							<select id="cofv3-reassign-reason-select" style="width:100%;height:38px;border:1px solid #cbd5e1;border-radius:8px;padding:0 30px 0 12px;font-size:13px;color:#0f172a;background:#fff;appearance:none;cursor:pointer;outline:none;">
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
							<div id="cofv3-gets-access-list" style="display:flex;flex-direction:column;gap:5px;font-size:12.5px;color:#166534;font-weight:500;">
								<span style="color:#64748b">Pick a person</span>
							</div>
						</div>

						<!-- Loses Access -->
						<div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:12px 14px;">
							<div style="font-size:11px;font-weight:700;color:#b91c1c;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:8px;">LOSES ACCESS</div>
							<div id="cofv3-loses-access-val" style="font-size:12.5px;color:#64748b;">
								Nobody
							</div>
						</div>
					</div>

					<!-- Footer Actions -->
					<div style="border-top:1px solid #f1f5f9;padding-top:16px;display:flex;align-items:center;justify-content:flex-end;gap:10px;">
						<button type="button" class="cofv3-reassign-cancel-btn" style="border:1px solid #cbd5e1;background:#fff;color:#334155;border-radius:8px;padding:8px 18px;font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
						<button type="button" class="cofv3-reassign-submit-btn" style="background:#2563eb;color:#fff;border:none;border-radius:8px;padding:8px 22px;font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 1px 2px rgba(37,99,235,0.2);">Reassign</button>
					</div>
				</div>
			</div>
		`).appendTo("body");

		const close = () => {
			$ov.remove();
			$(document).off("keydown.cofv3reassign");
		};

		// Event listeners inside modal
		$ov.find(".cofv3-reassign-close, .cofv3-reassign-cancel-btn").on("click", close);
		$ov.on("click", (e) => {
			if ($(e.target).hasClass("cofv3-reassign-ov")) close();
		});
		$(document).off("keydown.cofv3reassign").on("keydown.cofv3reassign", (e) => {
			if (e.key === "Escape") close();
		});

		// Live: pick a person, preview access, save
		const API = "renewal_module.custom_module.page.cof_list_v3.cof_list_v3.";
		const keep = () => $ov.find("#cofv3-reassign-keep-chk").is(":checked");
		const loadPreview = () => {
			const to = toCtl.get_value();
			if (!to) {
				$ov.find("#cofv3-reassign-team-chip").text("—");
				$ov.find("#cofv3-gets-access-list").html(`<span style="color:#64748b">${__("Pick a person")}</span>`);
				$ov.find("#cofv3-loses-access-val").text(__("Nobody"));
				return;
			}
			frappe.call({ method: API + "preview_reassign", args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0 } }).then((r) => {
				if (toCtl.get_value() !== to) return;
				const p = r.message || {};
				$ov.find("#cofv3-reassign-team-chip").text((p.teams || []).join(", ") || __("No team"));
				$ov.find("#cofv3-gets-access-list").html((p.gets || []).length
					? p.gets.map((n) => `<div class="cofv3-ga-item">✓ ${esc(n)}</div>`).join("")
					: `<span style="color:#64748b">${__("Nobody new")}</span>`);
				$ov.find("#cofv3-loses-access-val").html((p.loses || []).length
					? p.loses.map((n) => `<div style="color:#b91c1c;font-weight:600">✕ ${esc(n)}</div>`).join("")
					: __("Nobody"));
			});
		};
		const toCtl = frappe.ui.form.make_control({
			parent: $ov.find(".cofv3-reassign-to-wrap"),
			df: {
				fieldtype: "Link", fieldname: "to_user", options: "User", placeholder: __("Search a person…"),
				get_query: () => ({ filters: { enabled: 1, user_type: "System User" } }),
				change: () => loadPreview(),
			},
			render_input: true,
		});
		$ov.find("#cofv3-reassign-keep-chk").on("change", loadPreview);

		$ov.find(".cofv3-reassign-submit-btn").on("click", () => {
			const to = toCtl.get_value();
			if (!to) { frappe.show_alert({ message: __("Pick a person"), indicator: "orange" }); return; }
			const $btn = $ov.find(".cofv3-reassign-submit-btn").prop("disabled", true).text(__("Reassigning…"));
			frappe.call({
				method: API + "reassign_cof",
				args: { name: doc.name, to_user: to, keep_access: keep() ? 1 : 0, reason: $ov.find("#cofv3-reassign-reason-select").val() },
			}).then((r) => {
				const m = r.message || {};
				doc.owner = m.owner;
				if (this.detailData) {
					this.detailData.owner_name = m.owner_name;
				}
				this.$content.find(".cofv3-hero-owner-val").text(m.owner_name);
				this.renderTeamAccess(doc);
				close();
				frappe.show_alert({ message: __("Reassigned to {0}", [m.owner_name]), indicator: "green" });
			}).catch(() => {}).then(() => $btn.prop("disabled", false).text(__("Reassign")));
		});
	}

}
