(function patchBootstrapTip() {
	if (window._bsTipPatched) return;
	window._bsTipPatched = true;
	["tooltip", "popover"].forEach((plugin) => {
		try {
			if (window.jQuery && jQuery.fn && jQuery.fn[plugin] && jQuery.fn[plugin].Constructor) {
				const proto = jQuery.fn[plugin].Constructor.prototype;
				const origGetTipElement = proto.getTipElement;
				if (typeof origGetTipElement === "function") {
					proto.getTipElement = function () {
						if (!this.tip && !this._config && !this.config) {
							return document.createElement("div");
						}
						try {
							return origGetTipElement.apply(this, arguments);
						} catch (e) {
							return this.tip || document.createElement("div");
						}
					};
				}
			}
		} catch (e) { }
	});
})();

frappe.pages['cof-list'].on_page_load = function (wrapper) {
	frappe.coflist_page = new CofListPage(wrapper);
};

frappe.pages['cof-list'].on_page_show = function (wrapper) {
	if (!frappe._cofFilterPopoverCleanup) {
		frappe._cofFilterPopoverCleanup = true;
		const sweep = () => {
			$("body > .popover.filter-popover, body > .popover.show").off().remove();
			try {
				$("#cofOpenFilters").each(function () {
					const pop = $(this).data("bs.popover");
					if (pop && pop.tip) $(pop.tip).off();
					$(this).popover("dispose");
				});
			} catch (e) { }
		};
		if (frappe.router && frappe.router.on) frappe.router.on("change", sweep);
		$(window).on("popstate.cofFilterSweep", sweep);

		$(window).off("popstate.cofFilterSync").on("popstate.cofFilterSync", () => {
			const route = (frappe.get_route && frappe.get_route()) || [];
			if (route[0] === "cof-list" && (!route[1] || route[1] === "list")) {
				if (frappe.coflist_page && !frappe.coflist_page.isLoading) {
					frappe.coflist_page.applyUrlFilters().then(() => {
						frappe.coflist_page.renderListView();
					});
				}
			}
		});
	}

	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "cof-list");
	ensureCofListAssets();

	const ensureSupportLayoutLoaded = (cb) => {
		if (typeof loadSupportLayout === "function") return cb();
		frappe.require(["/assets/renewal_module/js/issue_themes/support_layout2.js"], () => {
			setTimeout(cb, 10);
		});
		frappe.require(["/assets/renewal_module/css/issue_themes/support_theme2.css"]);
	};

	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.coflist_page || frappe.coflist_page.wrapper !== pageWrapper) {
				frappe.coflist_page = new CofListPage(pageWrapper);
			}
			frappe.coflist_page.render();
		});
	});
};

function ensureCofListAssets() {
	const stylesheets = [
		"https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700&family=DM+Sans:wght@300;400;500&display=swap",
		"https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css",
	];

	stylesheets.forEach((href) => {
		if (document.querySelector(`link[href="${href}"]`)) return;
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = href;
		document.head.appendChild(link);
	});
}

class CofListPage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "",
			single_column: true,
		});
		this.view = "list";
		this.hasFetched = false;
		this.hasFetchedOwners = false;
		this.isLoading = false;
		this.searchText = "";
		this.statusFilter = "";
		this.selectedCustomers = [];
		this.selectedOwners = [];
		this.ownerOptions = [];
		this.saved_filters = [];
		this.filterDoctype = "Customer Order Form";
		this.activeFilterPopoverButton = null;
		this.amountSortDir = "";
		this.pageSize = 20;
		this.pageStep = 20;
		this.selectedRecord = null;
		this.records = [];
		this.detailRecord = null;
		this.detailActivities = [];
		this.detailAttachments = [];
		this.isLoadingDetail = false;
		this.activeTab = "notes";
		this.activeFilter = "scheduled";
		this.currentStage = 0;
		this.tabConfig = {
			notes: { label: "+ Add Note", icon: "ti-notes", inputId: "inputNotes" },
			calls: { label: "+ Log Call", icon: "ti-phone", inputId: "inputCalls" },
			appointments: { label: "+ Appointment", icon: "ti-calendar-event", inputId: "inputAppointments" },
			tasks: { label: "+ Add Task", icon: "ti-checklist", inputId: "inputTasks" },
			comments: { label: "+ Comment", icon: "ti-message-circle", inputId: "inputComments" },
			attachments: { label: null, icon: null, inputId: null },
		};
		this.wfStages = [
			{
				status: "Draft",
				dot: "#9ca3af",
				label: "Current Stage: Draft",
				actions: [
					{ label: "Proceed To Approval", action: "Proceed To Approval", desc: "Send for approval", icon: "ti-send", color: "#3b7ef8", bg: "rgba(59,126,248,0.1)", next: 1 },
				],
			},
			{
				status: "Waiting For Approval",
				dot: "#d97706",
				label: "Current Stage: Waiting For Approval",
				actions: [
					{ label: "Approve", action: "Approve", desc: "Mark as approved and proceed", icon: "ti-circle-check", color: "#16a34a", bg: "rgba(22,163,74,0.1)", next: 2 },
					{ label: "Reject", action: "Reject", desc: "Send back with comments", icon: "ti-circle-x", color: "#dc2626", bg: "rgba(220,38,38,0.1)", next: 3 },
					{ label: "Resubmit", action: "Resubmit", desc: "Send back to Draft", icon: "ti-refresh", color: "#d97706", bg: "rgba(217,119,6,0.1)", next: 0 },
				],
			},
			{
				status: "Approved",
				dot: "#16a34a",
				label: "Current Stage: Approved",
				actions: [
					{ label: "Proceed To Client Input", action: "Proceed To Client Input", desc: "Move to client input stage", icon: "ti-user-question", color: "#3b7ef8", bg: "rgba(59,126,248,0.1)", next: 4 },
					{ label: "Proceed To Waiting For Payment", action: "Proceed To Waiting For Payment", desc: "Move to payment stage", icon: "ti-cash", color: "#3b7ef8", bg: "rgba(59,126,248,0.1)", next: 5 },
					{ label: "Proceed To Sales Order", action: "Proceed To Sales Order", desc: "Move to sales order stage", icon: "ti-shopping-cart", color: "#16a34a", bg: "rgba(22,163,74,0.1)", next: 6 },
					{ label: "Duplicate", action: "Duplicate", desc: "Mark as duplicate", icon: "ti-copy", color: "#7c3aed", bg: "rgba(124,58,237,0.1)", next: 11 },
				],
			},
			{
				status: "Rejected",
				dot: "#dc2626",
				label: "Current Stage: Rejected",
				actions: [],
			},
			{
				status: "Pending Client Input",
				dot: "#d97706",
				label: "Current Stage: Pending Client Input",
				actions: [
					{ label: "Proceed To Sales Order", action: "Proceed To Sales Order", desc: "Move to sales order stage", icon: "ti-shopping-cart", color: "#16a34a", bg: "rgba(22,163,74,0.1)", next: 6 },
					{ label: "Duplicate", action: "Duplicate", desc: "Mark as duplicate", icon: "ti-copy", color: "#7c3aed", bg: "rgba(124,58,237,0.1)", next: 11 },
				],
			},
			{
				status: "Waiting For Payment",
				dot: "#d97706",
				label: "Current Stage: Waiting For Payment",
				actions: [
					{ label: "Proceed To Sales Order", action: "Proceed To Sales Order", desc: "Move to sales order stage", icon: "ti-shopping-cart", color: "#16a34a", bg: "rgba(22,163,74,0.1)", next: 6 },
					{ label: "Duplicate", action: "Duplicate", desc: "Mark as duplicate", icon: "ti-copy", color: "#7c3aed", bg: "rgba(124,58,237,0.1)", next: 11 },
				],
			},
			{
				status: "Pending Sales Order",
				dot: "#3b7ef8",
				label: "Current Stage: Pending Sales Order",
				actions: [
					{ label: "Proceed To Purchase Order", action: "Proceed To Purchase Order", desc: "Move to purchase order stage", icon: "ti-truck-delivery", color: "#3b7ef8", bg: "rgba(59,126,248,0.1)", next: 7 },
					{ label: "Duplicate", action: "Duplicate", desc: "Mark as duplicate", icon: "ti-copy", color: "#7c3aed", bg: "rgba(124,58,237,0.1)", next: 11 },
				],
			},
			{
				status: "Pending Purchase Order",
				dot: "#3b7ef8",
				label: "Current Stage: Pending Purchase Order",
				actions: [
					{ label: "Proceed To Inward Material", action: "Proceed To Inward Material", desc: "Move to inward material stage", icon: "ti-package", color: "#3b7ef8", bg: "rgba(59,126,248,0.1)", next: 8 },
					{ label: "Duplicate", action: "Duplicate", desc: "Mark as duplicate", icon: "ti-copy", color: "#7c3aed", bg: "rgba(124,58,237,0.1)", next: 11 },
				],
			},
			{
				status: "Pending Inward Material",
				dot: "#3b7ef8",
				label: "Current Stage: Pending Inward Material",
				actions: [
					{ label: "Proceed Customer Invoice", action: "Proceed Customer Invoice", desc: "Move to customer invoice stage", icon: "ti-file-invoice", color: "#3b7ef8", bg: "rgba(59,126,248,0.1)", next: 9 },
					{ label: "Duplicate", action: "Duplicate", desc: "Mark as duplicate", icon: "ti-copy", color: "#7c3aed", bg: "rgba(124,58,237,0.1)", next: 11 },
				],
			},
			{
				status: "Pending Customer Invoice",
				dot: "#3b7ef8",
				label: "Current Stage: Pending Customer Invoice",
				actions: [
					{ label: "Proceed To Closed", action: "Proceed To Closed", desc: "Close this order", icon: "ti-circle-check", color: "#16a34a", bg: "rgba(22,163,74,0.1)", next: 10 },
					{ label: "Duplicate", action: "Duplicate", desc: "Mark as duplicate", icon: "ti-copy", color: "#7c3aed", bg: "rgba(124,58,237,0.1)", next: 11 },
				],
			},
			{ status: "Closed", dot: "#16a34a", label: "Current Stage: Closed", actions: [] },
			{ status: "Duplicate", dot: "#7c3aed", label: "Current Stage: Duplicate", actions: [] },
		];
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}

			this.$content = $content;
			const route = (frappe.get_route && frappe.get_route()) || [];
			const routeName = route.length > 1 ? String(route[1] || "").trim() : "";

			this.loadDataAndRender(routeName);
			this.setActiveSidebar();
		};

		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "cof-list"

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


	loadDataAndRender(routeName = "") {
		if (routeName === "new") {
			this.selectedRecord = null;
			this.detailRecord = null;
			return this.renderNewView();
		}
		if (routeName && routeName !== "new") {
			this.selectedRecord = (this.records || []).find((row) => row.id === routeName) || { id: routeName };
			this.detailRecord = null;
			return this.renderDetailView();
		}

		if (this.isLoading) return;
		this.isLoading = true;
		this.renderListLoading();

		Promise.all([this.fetchRecords(), this.fetchOwnerOptions(), this.applyUrlFilters()])
			.then(() => {
				this.selectedRecord = null;
				this.detailRecord = null;
				this.renderListView();
			})
			.catch((err) => {
				console.error("Failed to load records:", err);
				this.renderListView();
			})
			.finally(() => {
				this.isLoading = false;
			});
	}

	fetchOwnerOptions() {
		if (this.hasFetchedOwners && this.ownerOptions && this.ownerOptions.length) {
			return Promise.resolve(this.ownerOptions);
		}

		return new Promise((resolve) => {
			frappe.call({
				method: "renewal_module.custom_module.page.cof_list.cof_list.get_system_users",
				callback: (response) => {
					const rows = (response && response.message) || [];
					this.ownerOptions = rows.map((row) => ({
						value: row.name,
						label: row.full_name ? `${row.full_name} (${row.name})` : row.name,
					}));
					this.hasFetchedOwners = true;
					resolve(this.ownerOptions);
				},
				error: () => {
					this.ownerOptions = [];
					resolve([]);
				},
			});
		});
	}

	renderListLoading() {
		this.page.set_title("Customer Order Forms");
		document.title = "Customer Order Forms";
		this.$content.html(
			`<div class="cof-list-view"><div class="card cof-list-card"><div class="cof-loading">Loading customer order forms...</div></div></div>`
		);
	}

	renderNewView() {
		this.view = "new";
		this.page.set_title("New Customer Order Form");
		document.title = "New Customer Order Form";

		const stash = frappe._cofFromQuotation;
		if (!stash || !stash.quotation_id) {
			frappe.show_alert({ message: "Open a Quotation and use “Create COF” to start.", indicator: "orange" });
			frappe.set_route("cof-list");
			return;
		}
		this.cofSource = stash;

		this.$content.html(frappe.cof_list_page_template.newForm);
		this.initCofWizard();
	}

	getCleanContactName(rawName, customerName) {
		const me = this;
		let name = String(rawName || "").trim();
		if (!name || name === "—") return "—";

		const cust = String(customerName || me.cofSource?.customer_name || me.cofSource?.customer || "").trim();
		if (cust) {
			const escapedCust = cust.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
			name = name.replace(new RegExp(`[-–—/\\s]+${escapedCust}\\s*$`, "i"), "").trim();
		}
		const comp = String(me.cofSource?.company || "").trim();
		if (comp) {
			const escapedComp = comp.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
			name = name.replace(new RegExp(`[-–—/\\s]+${escapedComp}\\s*$`, "i"), "").trim();
		}

		if (name.includes("-")) {
			const parts = name.split("-");
			if (parts.length >= 2) {
				const candidateName = parts[0].trim();
				const candidateCompany = parts.slice(1).join("-").trim();
				if (candidateName && candidateCompany && (
					/\b(ltd|pvt|inc|corp|enterprises|technologies|solutions|group|industries|foods|college|services|private|limited|llp)\b/i.test(candidateCompany)
					|| (cust && candidateCompany.toLowerCase().includes(cust.toLowerCase()))
				)) {
					name = candidateName;
				}
			}
		}

		return name || "—";
	}

	initCofWizard() {
		const me = this;
		const src = me.cofSource || {};
		me.cofStep = 1;
		me.cofContactPersonName = "";

		// carried-over data from the quote
		me.cofItems = (src.items || []).map(it => ({ ...it }));
		me.cofContacts = (src.contact_list || []).map(c => {
			const raw = c.name || c.user_name || "";
			const clean = me.getCleanContactName(raw, src.customer_name || src.customer);
			return {
				docname: c.user_name || c.docname || "",
				name: clean || raw || "—",
				email: c.email_id || c.email || "",
				phone: c.mobile_no || c.phone || "",
				role: c.designation || c.role || "",
				poc: Number(c.poc) || 0,
			};
		});
		me.cofPocIndex = Math.max(0, me.cofContacts.findIndex(c => c.poc === 1));
		me.cofPoFile = "";   // uploaded PO attachment URL

		// Query Contact doctype in background to fetch exact full_name, first_name, last_name
		const contactDocnames = me.cofContacts.map(c => c.docname)
			.concat(src.contact_person ? [src.contact_person] : [])
			.filter(Boolean);
		if (contactDocnames.length) {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "Contact",
					filters: { name: ["in", contactDocnames] },
					fields: ["name", "full_name", "first_name", "last_name"]
				},
				callback: (r) => {
					const map = {};
					(r.message || []).forEach(row => {
						const fn = (row.full_name || [row.first_name, row.last_name].filter(Boolean).join(" ") || "").trim();
						if (fn) map[row.name] = fn;
					});
					let changed = false;
					me.cofContacts.forEach(c => {
						if (map[c.docname]) {
							c.name = map[c.docname];
							changed = true;
						}
					});
					if (src.contact_person && map[src.contact_person]) {
						me.cofContactPersonName = map[src.contact_person];
						changed = true;
					}
					if (changed) {
						me.renderCofContacts();
						if (me.cofStep === 7) me.buildCofReview();
					}
				}
			});
		}

		// header summary
		me.$content.find("#cofWizQuote").text(src.quotation_id || "—");
		me.$content.find("#cofWizCustomer").text(src.customer_name || src.customer || "—");

		// Step 1 prefill
		me.$content.find("#cofFSubject").val(src.title || src.quotation_id || "");

		me.renderCofContacts();
		me.renderCofAddress();
		me.renderCofItems();
		me.renderCofTaxes();
		me.renderCofTerms();

		// ── nav ──
		me.$content.on("click.cofNew", ".ql-back-btn", () => frappe.set_route("cof-list"));
		me.$content.on("click.cofNew", ".ql-step", (e) => {
			const n = parseInt($(e.currentTarget).data("step"));
			if (n < me.cofStep) me.goCofStep(n);
		});
		me.$content.on("click.cofNew", "[data-wiz-next]", (e) => {
			const n = parseInt($(e.currentTarget).data("wizNext"));
			if (me.validateCofStep(me.cofStep)) me.goCofStep(n);
		});
		me.$content.on("click.cofNew", "[data-wiz-back]", (e) => me.goCofStep(parseInt($(e.currentTarget).data("wizBack"))));

		// PO attachment upload
		me.$content.on("click.cofNew", "#cofPoUploadZone", () => {
			new frappe.ui.FileUploader({
				on_success: (file) => {
					me.cofPoFile = file.file_url || "";
					me.$content.find("#cofPoFileName").text(file.file_name || file.file_url || "Uploaded");
					me.$content.find("#cofPoFileWrap").show();
					frappe.show_alert({ message: "PO attached.", indicator: "green" });
				},
			});
		});
		me.$content.on("click.cofNew", "#cofPoFileRemove", () => {
			me.cofPoFile = "";
			me.$content.find("#cofPoFileWrap").hide();
		});

		// Submit
		me.$content.on("click.cofNew", "#cofSubmitForm", () => me.submitCofWizard());
	}

	goCofStep(n) {
		const me = this;
		me.cofStep = n;
		me.$content.find(".ql-wiz-panel").removeClass("active");
		me.$content.find(`#cofPanel${n}`).addClass("active");
		me.$content.find(".ql-step").each(function () {
			const sn = parseInt($(this).data("step"));
			$(this).removeClass("active done");
			const $c = $(this).find(".ql-step-circle");
			if (sn === n) { $(this).addClass("active"); $c.html(sn); }
			else if (sn < n) { $(this).addClass("done"); $c.html('<i class="ti ti-check" style="font-size:13px;"></i>'); }
			else { $c.html(sn); }
		});
		me.$content.find("#cofProgressFill").css("width", (n / 7 * 100) + "%");
		if (n === 3) me.renderCofAddress();
		if (n === 5) me.renderCofTaxes();
		if (n === 6) me.buildCofPaymentTerms();
		if (n === 7) me.buildCofReview();
		$("#support-page-content").scrollTop(0);
	}

	validateCofStep(n) {
		const me = this;
		if (n === 1) {
			if (!me.$content.find("#cofFPoRef").val().trim()) {
				frappe.msgprint("Please enter the PO Ref No.");
				return false;
			}
			if (!me.cofPoFile) {
				frappe.msgprint("Please attach the PO copy.");
				return false;
			}
		}
		return true;
	}

	renderCofContacts() {
		const me = this;
		const $list = me.$content.find("#cofContactsList");
		if (!$list.length) return;
		if (!me.cofContacts.length) {
			$list.html(`<div style="font-size:12px;color:#9ca3af;padding:8px 0;">No contacts carried from the quotation.</div>`);
			return;
		}
		const colors = ["#3b7ef8", "#16a34a", "#d97706", "#7c3aed", "#dc2626"];
		$list.html(me.cofContacts.map((c, i) => {
			const isPoc = (i === me.cofPocIndex);
			const clr = colors[i % colors.length];
			return `<div style="background:${isPoc ? "rgba(59,126,248,0.05)" : "#fff"};border:${isPoc ? "2px solid #3b7ef8" : "1px solid rgba(0,0,0,0.09)"};border-radius:12px;padding:12px 14px;display:flex;align-items:center;gap:12px;">
				<div style="width:38px;height:38px;border-radius:50%;background:${clr}1a;color:${clr};display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;flex-shrink:0;">${me.escapeAttr((c.name || "?").substring(0, 2).toUpperCase())}</div>
				<div style="flex:1;min-width:0;">
					<div style="font-size:13px;font-weight:600;color:#111827;">${me.escapeAttr(c.name)}${isPoc ? ` <span style="font-size:9px;font-weight:700;color:#3b7ef8;background:rgba(59,126,248,0.12);padding:1px 7px;border-radius:10px;margin-left:4px;">PRIMARY</span>` : ""}</div>
					${c.role ? `<div style="font-size:10px;color:#9ca3af;margin-top:1px;">${me.escapeAttr(c.role)}</div>` : ""}
					${c.email ? `<div style="font-size:11px;color:#3b7ef8;margin-top:3px;">${me.escapeAttr(c.email)}</div>` : ""}
					${c.phone ? `<div style="font-size:11px;color:#374151;">${me.escapeAttr(c.phone)}</div>` : ""}
				</div>
			</div>`;
		}).join(""));
	}

	renderCofAddress() {
		const me = this;
		const src = me.cofSource || {};
		const slot = (cardId, name, rawDisplay, label, accent, icon) => {
			const $card = me.$content.find(`#${cardId}`);
			if (!$card.length) return;
			const addrName = String(name || "").trim();
			if (!addrName && !rawDisplay) {
				$card.html(`<div style="border:1.5px dashed rgba(0,0,0,0.12);border-radius:12px;padding:16px;text-align:center;color:#9ca3af;font-size:12px;">No ${me.escapeAttr(label.toLowerCase())}</div>`);
				return;
			}

			const renderCard = (a) => {
				const clr = accent;
				const cityLine = [a.city, a.state, a.pincode].filter(Boolean).join(", ");
				const badge = (txt, c) => `<span style="display:inline-flex;align-items:center;margin-left:6px;padding:1px 7px;border-radius:20px;background:${c}1a;font-size:9px;font-weight:700;letter-spacing:.04em;color:${c};">${txt}</span>`;
				let badges = "";
				if (a.primary) badges += badge("PRIMARY", "#16a34a");
				if (a.shipping) badges += badge("SHIPPING", "#3b7ef8");

				$card.html(`
					<div style="background:#fff;border:1px solid rgba(0,0,0,0.09);border-radius:14px;padding:14px 18px;display:flex;align-items:flex-start;gap:14px;box-shadow:0 1px 4px rgba(0,0,0,0.04);">
						<div style="width:40px;height:40px;border-radius:50%;background:${clr}1a;border:2px solid ${clr}33;display:flex;align-items:center;justify-content:center;color:${clr};flex-shrink:0;">
							<i class="ti ${icon}" style="font-size:18px;"></i>
						</div>
						<div style="flex:1;min-width:0;">
							<div style="font-size:13px;font-weight:600;color:#111827;">${me.escapeAttr(a.name || addrName || label)}${badges}</div>
							${a.line1 ? `<div style="font-size:12px;color:#374151;margin-top:4px;">${me.escapeAttr(a.line1)}</div>` : ""}
							${a.line2 ? `<div style="font-size:12px;color:#374151;margin-top:2px;">${me.escapeAttr(a.line2)}</div>` : ""}
							${cityLine ? `<div style="font-size:12px;color:#6b7280;margin-top:3px;display:flex;align-items:center;gap:6px;"><i class="ti ti-building-community" style="font-size:13px;color:#9ca3af;"></i>${me.escapeAttr(cityLine)}</div>` : ""}
							${(!a.line1 && !cityLine && a.rawHtml) ? `<div style="font-size:12px;color:#374151;margin-top:4px;line-height:1.5;">${a.rawHtml}</div>` : ""}
						</div>
					</div>`);
			};

			if (addrName) {
				frappe.call({
					method: "frappe.client.get_value",
					args: {
						doctype: "Address",
						filters: { name: addrName },
						fieldname: ["address_line1", "address_line2", "city", "state", "pincode", "is_primary_address", "is_shipping_address"]
					},
					callback: (r) => {
						const a = r.message || {};
						const addrData = {
							name: addrName,
							line1: a.address_line1 || "",
							line2: a.address_line2 || "",
							city: a.city || "",
							state: a.state || "",
							pincode: a.pincode || "",
							primary: !!a.is_primary_address,
							shipping: !!a.is_shipping_address
						};
						if (cardId === "cofBillingCard") me.cofBillingAddressData = addrData;
						if (cardId === "cofShippingCard") me.cofShippingAddressData = addrData;
						renderCard(addrData);
					},
					error: () => {
						const addrData = { name: addrName, rawHtml: rawDisplay || "" };
						if (cardId === "cofBillingCard") me.cofBillingAddressData = addrData;
						if (cardId === "cofShippingCard") me.cofShippingAddressData = addrData;
						renderCard(addrData);
					}
				});
			} else if (rawDisplay) {
				const addrData = { name: label, rawHtml: rawDisplay };
				if (cardId === "cofBillingCard") me.cofBillingAddressData = addrData;
				if (cardId === "cofShippingCard") me.cofShippingAddressData = addrData;
				renderCard(addrData);
			}
		};
		slot("cofBillingCard", src.customer_address, src.address_display, "Billing Address", "#3b7ef8", "ti-map-pin");
		slot("cofShippingCard", src.shipping_address_name, src.shipping_address, "Shipping Address", "#16a34a", "ti-truck-delivery");
		slot("cofCompanyCard", src.company_address, src.company_address_display, "Company Address", "#d97706", "ti-building");
	}

	renderCofItems() {
		const me = this;
		const $wrap = me.$content.find("#cofItemsBody");
		if (!$wrap.length) return;
		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		const typeLabel = { new: "New", renewal: "Renewal", additional: "Additional", "add-on": "Add-on", "monthly usage": "Monthly Usage" };
		const typeColor = { new: "#3b7ef8", renewal: "#16a34a", additional: "#d97706", "add-on": "#7c3aed", "monthly usage": "#0891b2" };

		if (!me.cofItems.length) {
			$wrap.html(`<div style="text-align:center;padding:36px;color:#9ca3af;font-size:12px;"><i class="ti ti-inbox" style="font-size:28px;display:block;margin-bottom:8px;"></i>No items carried from the quotation.</div>`);
			me.$content.find("#cofItemsQty").text("0");
			me.$content.find("#cofItemsGrand").text("₹ 0.00");
			return;
		}

		let cards = "";
		me.cofItems.forEach((item, idx) => {
			const qty = Number(item.qty || 0);
			const rate = Number(item.rate || 0);
			const amt = qty * rate;
			const rstat = String(item.renewal_status || item.opportunity_type || "new");
			const tkey = rstat.toLowerCase();
			const renewId = (tkey === "renewal" || tkey === "additional") ? (item.renewal_id || "") : "";
			const hasDesc = item.description && String(item.description).replace(/<[^>]*>/g, "").trim().length > 0;
			cards += `
<div class="ql-item-card2" data-idx="${idx}">
	<div class="ql-ic-row1">
		<div class="ql-ic-num">${idx + 1}</div>
		<div class="ql-ic-item" style="cursor:default;">
			<div class="ql-ic-name">${me.escapeAttr(item.item_name || item.item_code || "—")}</div>
			<div class="ql-ic-sub">
				${item.item_code ? me.escapeAttr(item.item_code) : ""}${item.item_code ? "  ·  " : ""}<span style="color:${typeColor[tkey] || "#3b7ef8"};font-weight:700;">${typeLabel[tkey] || me.escapeAttr(rstat)}</span>${renewId ? `<span class="ql-ic-renewid"><i class="ti ti-refresh"></i> ${me.escapeAttr(renewId)}</span>` : ""}
			</div>
		</div>
		<div class="ql-ic-field" style="width:64px;">
			<label class="ql-ic-label">Qty</label>
			<input class="ql-cof-qty ql-ic-input" type="number" min="1" step="1" value="${qty}" style="text-align:right;">
		</div>
		<div class="ql-ic-field" style="width:130px;">
			<label class="ql-ic-label">Rate (₹)</label>
			<input class="ql-cof-rate ql-ic-input" type="number" min="0" step="0.01" value="${rate}" style="text-align:right;">
		</div>
		<div class="ql-ic-field" style="width:150px;">
			<label class="ql-ic-label">Amount</label>
			<div class="ql-ic-sa ql-sa-cell ql-cof-amt" style="white-space:nowrap;border:1px solid rgba(0,0,0,0.10);border-radius:6px;padding:0 8px;height:32px;display:flex;align-items:center;justify-content:flex-end;background:#fff;width:100%;box-sizing:border-box;font-size:12px;font-weight:700;color:#111827;">₹${fmtINR(amt)}</div>
		</div>
		<div class="ql-ic-field" style="width:34px;align-items:center;margin-left:auto;">
			<label class="ql-ic-label">Desc</label>
			<button class="ql-cof-desc-btn ql-ic-desc-btn ${hasDesc ? "has-desc" : ""}" data-idx="${idx}" type="button" title="Edit description" style="width:32px;height:32px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:14px;border:1px solid rgba(22,163,74,0.28);background:rgba(22,163,74,0.10);color:#16a34a;box-sizing:border-box;margin:0;padding:0;"><i class="ti ${hasDesc ? "ti-file-check" : "ti-file-text"}"></i></button>
		</div>
		<div class="ql-ic-field" style="width:34px;align-items:center;">
			<label class="ql-ic-label">&nbsp;</label>
			<button class="ql-cof-del-btn ql-ic-del" data-idx="${idx}" type="button" title="Remove item" style="width:32px;height:32px;border-radius:6px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:14px;box-sizing:border-box;margin:0;padding:0;"><i class="ti ti-trash"></i></button>
		</div>
	</div>
</div>`;
		});
		$wrap.html(cards);

		me.$content.off("input.cofItem", "#cofItemsBody .ql-cof-qty, #cofItemsBody .ql-cof-rate")
			.on("input.cofItem", "#cofItemsBody .ql-cof-qty, #cofItemsBody .ql-cof-rate", (e) => {
				const $card = $(e.currentTarget).closest(".ql-item-card2");
				const idx = parseInt($card.data("idx"));
				if (!Number.isFinite(idx) || !me.cofItems[idx]) return;
				const q = parseFloat($card.find(".ql-cof-qty").val()) || 0;
				const r = parseFloat($card.find(".ql-cof-rate").val()) || 0;
				me.cofItems[idx].qty = q;
				me.cofItems[idx].rate = r;
				me.cofItems[idx].amount = q * r;
				$card.find(".ql-cof-amt").text("₹" + fmtINR(q * r));
				me.recalcCofTotals();
			});

		me.$content.off("click.cofItem", "#cofItemsBody .ql-cof-desc-btn")
			.on("click.cofItem", "#cofItemsBody .ql-cof-desc-btn", (e) => {
				e.stopPropagation();
				me.openCofDescModal(parseInt($(e.currentTarget).data("idx")));
			});

		me.$content.off("click.cofItem", "#cofItemsBody .ql-cof-del-btn")
			.on("click.cofItem", "#cofItemsBody .ql-cof-del-btn", (e) => {
				e.stopPropagation();
				const idx = parseInt($(e.currentTarget).data("idx"));
				const nm = (me.cofItems[idx] && (me.cofItems[idx].item_name || me.cofItems[idx].item_code)) || `Item ${idx + 1}`;
				frappe.confirm(`Remove <b>${frappe.utils.escape_html(nm)}</b>?`, () => { me.cofItems.splice(idx, 1); me.renderCofItems(); });
			});

		me.recalcCofTotals();
	}

	recalcCofTotals() {
		const me = this;
		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		let totQty = 0, totAmt = 0;
		(me.cofItems || []).forEach(it => {
			const q = Number(it.qty || 0), r = Number(it.rate || 0);
			totQty += q; totAmt += q * r;
		});
		me.$content.find("#cofItemsQty").text(totQty.toLocaleString("en-IN"));
		me.$content.find("#cofItemsGrand").text("₹ " + fmtINR(totAmt));
		me.renderCofTaxes();
	}

	openCofDescModal(idx) {
		const me = this;
		if (!me.cofItems[idx]) return;
		$("#cofDescModalOverlay").remove();
		const itemName = me.cofItems[idx].item_name || me.cofItems[idx].item_code || `Item ${idx + 1}`;
		const $overlay = $(`
		<div id="cofDescModalOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:640px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:16px 20px 12px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div>
						<div style="font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="ti ti-align-left" style="color:#3b7ef8;"></i> Description</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:560px;">${me.escapeAttr(itemName)}</div>
					</div>
					<button id="cofDescClose" style="width:28px;height:28px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
				</div>
				<div style="flex:1;overflow-y:auto;padding:16px 20px;"><div id="cofDescEditorHost"></div></div>
				<div style="padding:12px 20px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
					<button id="cofDescCancel" style="padding:7px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
					<button id="cofDescSave" style="padding:7px 18px;border-radius:6px;border:none;background:#3b7ef8;color:#fff;font-size:13px;font-weight:600;cursor:pointer;"><i class="ti ti-check" style="margin-right:4px;"></i> Save</button>
				</div>
			</div>
		</div>`);
		$("body").append($overlay);
		const ctrl = frappe.ui.form.make_control({
			parent: $overlay.find("#cofDescEditorHost").get(0),
			df: { fieldname: "cof_desc", fieldtype: "Text Editor", label: "" },
			render_input: true,
		});
		ctrl.set_value(me.cofItems[idx].description || "");
		const close = () => $overlay.remove();
		$overlay.on("click", "#cofDescClose, #cofDescCancel", close);
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) close(); });
		$overlay.on("click", "#cofDescSave", () => {
			me.cofItems[idx].description = ctrl.get_value() || "";
			const hasDesc = String(me.cofItems[idx].description).replace(/<[^>]*>/g, "").trim().length > 0;
			const $btn = me.$content.find(`#cofItemsBody .ql-cof-desc-btn[data-idx="${idx}"]`);
			$btn.toggleClass("has-desc", hasDesc);
			$btn.find("i").attr("class", `ti ${hasDesc ? "ti-file-check" : "ti-file-text"}`);
			close();
		});
	}

	renderCofTaxes() {
		const me = this;
		const src = me.cofSource || {};
		const $box = me.$content.find("#cofTaxesBody");
		if (!$box.length) return;
		const taxes = Array.isArray(src.taxes) ? src.taxes : [];
		const catVal = src.tax_category || "—";
		const tplVal = src.taxes_and_charges || "—";
		const $cat = me.$content.find("#cofTaxCategory");
		const $tpl = me.$content.find("#cofTaxTemplate");
		if ($cat.is("input")) { $cat.val(catVal); } else { $cat.text(catVal); }
		if ($tpl.is("input")) { $tpl.val(tplVal); } else { $tpl.text(tplVal); }

		if (!taxes.length) {
			$box.html(`<div style="font-size:12px;color:#9ca3af;padding:14px 0;">No taxes carried from the quotation.</div>`);
			return;
		}

		const fmt = n => "₹ " + Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		let netTotal = 0;
		(me.cofItems || []).forEach(it => {
			const q = Number(it.qty || 0);
			const r = Number(it.rate || 0);
			netTotal += q * r;
		});
		if (netTotal === 0 && src.net_total) {
			netTotal = Number(src.net_total || 0);
		}

		let cumulativeTax = 0;
		const rowsHtml = taxes.map((t, i) => {
			const rate = Number(t.rate || 0);
			const chargeType = t.charge_type || "On Net Total";
			let amount = 0;

			if (chargeType === "On Net Total") {
				amount = netTotal * rate / 100;
			} else if (chargeType === "Actual") {
				amount = Number(t.tax_amount || t.amount || 0);
			} else if (chargeType === "On Previous Row Total") {
				amount = (netTotal + cumulativeTax) * rate / 100;
			} else if (chargeType === "On Previous Row Amount") {
				const prevAmt = i > 0 ? (taxes[i - 1]._calcAmount || 0) : 0;
				amount = prevAmt * rate / 100;
			} else {
				amount = (t.tax_amount != null && Number(t.tax_amount) > 0 && Math.abs(netTotal - Number(src.net_total || 0)) < 0.01)
					? Number(t.tax_amount)
					: (netTotal * rate / 100);
			}

			t._calcAmount = amount;
			cumulativeTax += amount;
			const rowTotal = netTotal + cumulativeTax;
			t._calcTotal = rowTotal;

			return `
				<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
					<td style="padding:9px 10px;color:#9ca3af;font-size:11px;text-align:center;">${i + 1}</td>
					<td style="padding:9px 10px;font-size:12px;color:#111827;font-weight:500;">${me.escapeAttr(chargeType)}</td>
					<td style="padding:9px 10px;font-size:12px;color:#374151;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:180px;">${me.escapeAttr(t.account_head || t.description || "—")}</td>
					<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">${rate}</td>
					<td style="padding:9px 10px;font-size:12px;text-align:right;color:#6b7280;">${fmt(netTotal)}</td>
					<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:600;color:#3b7ef8;">${fmt(amount)}</td>
					<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#111827;">${fmt(rowTotal)}</td>
				</tr>`;
		}).join("");

		const grandTotal = netTotal + cumulativeTax;
		me._cofTaxAmount = cumulativeTax;
		me._cofGrandTotal = grandTotal;

		$box.html(`
			<div style="font-size:13px;font-weight:600;color:#111827;margin-top:18px;margin-bottom:10px;">Sales Taxes and Charges</div>
			<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;">
				<table style="width:100%;border-collapse:collapse;">
					<thead>
						<tr style="background:#f8fafc;">
							<th style="padding:10px;width:42px;border-bottom:1px solid rgba(0,0,0,0.08);font-size:11px;font-weight:600;color:#6b7280;text-align:center;">No.</th>
							<th style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);font-size:11px;font-weight:600;color:#6b7280;text-align:left;">Type</th>
							<th style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);font-size:11px;font-weight:600;color:#6b7280;text-align:left;">Account Head</th>
							<th style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Tax Rate</th>
							<th style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Net Amount</th>
							<th style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Amount (INR)</th>
							<th style="padding:10px;border-bottom:1px solid rgba(0,0,0,0.08);font-size:11px;font-weight:600;color:#6b7280;text-align:right;">Total (INR)</th>
						</tr>
					</thead>
					<tbody>${rowsHtml}</tbody>
					<tfoot>
						<tr style="background:#f8fafc;border-top:1px solid rgba(0,0,0,0.08);">
							<td colspan="5" style="padding:10px;text-align:right;font-size:11px;font-weight:600;color:#9ca3af;text-transform:uppercase;letter-spacing:.04em;">Total Taxes</td>
							<td style="padding:10px;text-align:right;font-weight:700;font-size:13px;color:#3b7ef8;">${fmt(cumulativeTax)}</td>
							<td style="padding:10px;text-align:right;font-weight:700;font-size:14px;color:#111827;">${fmt(grandTotal)}</td>
						</tr>
					</tfoot>
				</table>
			</div>
			<div style="display:flex;justify-content:space-between;align-items:center;padding:14px 18px;border:1px solid rgba(0,0,0,0.07);margin-top:12px;background:#f8fafc;border-radius:10px;">
				<div>
					<div style="font-size:11px;font-weight:600;text-transform:uppercase;color:#9ca3af;margin-bottom:3px;">Total Taxes</div>
					<div style="font-size:18px;font-weight:700;color:#3b7ef8;">${fmt(cumulativeTax)}</div>
				</div>
				<div style="text-align:right;">
					<div style="font-size:11px;font-weight:600;text-transform:uppercase;color:#9ca3af;margin-bottom:3px;">Grand Total</div>
					<div style="font-size:20px;font-weight:700;color:#111827;">${fmt(grandTotal)}</div>
				</div>
			</div>`);
	}

	renderCofTerms() {
		const me = this;
		const src = me.cofSource || {};
		me.$content.find("#cofPayTermsName").text(src.payment_terms_template || "Custom schedule from quotation");
		me.$content.find("#cofTcName").text(src.tc_name || "—");
		const $terms = me.$content.find("#cofTermsContent");
		if (src.terms) $terms.html(src.terms).show(); else $terms.hide();
	}

	buildCofReview() {
		const me = this;
		const src = me.cofSource || {};
		const $container = me.$content.find("#cofReviewContainer");
		if (!$container.length) return;

		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		const g = id => (me.$content.find(id).val() || "").trim();

		// Contacts
		const pocIdx = Number.isFinite(me.cofPocIndex) && me.cofPocIndex >= 0 ? me.cofPocIndex : 0;
		const primaryContact = (me.cofContacts || [])[pocIdx] || (me.cofContacts || [])[0] || {};
		const customerName = src.customer_name || src.customer || "—";
		let contactPerson = me.cofContactPersonName || primaryContact.name || src.contact_display || src.contact_person || "—";
		contactPerson = me.getCleanContactName(contactPerson, customerName);
		const contactEmail = primaryContact.email || src.contact_email || "—";
		const contactPhone = primaryContact.phone || src.contact_phone || src.contact_mobile || "—";

		// Fallback async fetch for contact person if still equal to raw docname
		if ((!me.cofContactPersonName || me.cofContactPersonName === contactPerson) && (primaryContact.docname || src.contact_person)) {
			const cDocname = primaryContact.docname || src.contact_person;
			frappe.call({
				method: "frappe.client.get_value",
				args: {
					doctype: "Contact",
					filters: { name: cDocname },
					fieldname: ["full_name", "first_name", "last_name"]
				},
				callback: (res) => {
					const val = res.message || {};
					const fn = (val.full_name || [val.first_name, val.last_name].filter(Boolean).join(" ") || "").trim();
					if (fn && fn !== contactPerson) {
						me.cofContactPersonName = fn;
						if (primaryContact) primaryContact.name = fn;
						me.$content.find("#cofReviewContactPerson").text(fn);
					}
				}
			});
		}

		// Quotation dates
		const quoteDate = src.transaction_date ? me.formatDate(src.transaction_date) : "—";

		// Totals & Taxes
		let netTotal = 0;
		(me.cofItems || []).forEach(it => {
			const q = Number(it.qty || 0);
			const r = Number(it.rate || 0);
			netTotal += q * r;
		});
		if (netTotal === 0 && src.net_total) {
			netTotal = Number(src.net_total || 0);
		}

		let taxLabel = "Tax";
		if (src.taxes && src.taxes.length) {
			const rates = src.taxes.map(t => Number(t.rate || 0)).filter(r => r > 0);
			if (rates.length) {
				taxLabel = `Tax (${rates.reduce((a, b) => a + b, 0)}%)`;
			} else if (src.taxes_and_charges) {
				taxLabel = `Tax (${src.taxes_and_charges})`;
			}
		} else if (src.taxes_and_charges) {
			taxLabel = `Tax (${src.taxes_and_charges})`;
		}

		const taxAmount = Number(me._cofTaxAmount != null ? me._cofTaxAmount : (src.total_taxes_and_charges || 0));
		const grandTotal = Number(me._cofGrandTotal != null ? me._cofGrandTotal : (netTotal + taxAmount));

		// Format Address Card
		const formatAddressCard = (label, data, fallbackRaw, defaultName, accent, icon) => {
			let name = defaultName || label;
			let line1 = "";
			let cityLine = "";
			let isPrimary = false;
			let isShipping = false;

			if (data && (data.line1 || data.city)) {
				name = data.name || defaultName || label;
				line1 = [data.line1, data.line2].filter(Boolean).join(", ");
				cityLine = [data.city, data.state, data.pincode].filter(Boolean).join(", ");
				isPrimary = !!data.primary;
				isShipping = !!data.shipping;
			} else if (fallbackRaw || (data && data.rawHtml)) {
				const clean = String(fallbackRaw || (data && data.rawHtml) || "").replace(/<br\s*[\/]?>/gi, "\n").replace(/<[^>]*>/g, "").trim();
				const lines = clean.split("\n").map(l => l.trim()).filter(Boolean);
				name = (data && data.name) || lines[0] || defaultName || label;
				line1 = lines.slice(1, 3).join(", ") || lines[0] || "—";
				cityLine = lines.slice(3).join(", ");
				isPrimary = true;
				isShipping = true;
			} else {
				line1 = "No address specified";
			}

			return `
			<div class="card" style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:14px;padding:18px 20px;margin-bottom:0;box-shadow:none;">
				<div style="font-size:11px;font-weight:700;letter-spacing:0.06em;color:#64748b;text-transform:uppercase;margin-bottom:12px;">${label}</div>
				<div style="display:flex;align-items:flex-start;gap:12px;">
					<div style="width:38px;height:38px;border-radius:10px;background:${accent}1a;color:${accent};display:flex;align-items:center;justify-content:center;flex-shrink:0;">
						<i class="ti ${icon}" style="font-size:18px;"></i>
					</div>
					<div style="flex:1;min-width:0;">
						<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
							<span style="font-size:13px;font-weight:700;color:#111827;">${me.escapeAttr(name)}</span>
							${isPrimary ? `<span style="display:inline-block;padding:1px 6px;border-radius:10px;background:rgba(22,163,74,0.1);color:#16a34a;font-size:9px;font-weight:700;">PRIMARY</span>` : ""}
							${isShipping ? `<span style="display:inline-block;padding:1px 6px;border-radius:10px;background:rgba(59,126,248,0.1);color:#3b7ef8;font-size:9px;font-weight:700;">SHIPPING</span>` : ""}
						</div>
						${line1 ? `<div style="font-size:12px;color:#475569;margin-top:4px;line-height:1.4;">${me.escapeAttr(line1)}</div>` : ""}
						${cityLine ? `<div style="font-size:12px;color:#64748b;margin-top:4px;display:flex;align-items:center;gap:4px;"><i class="ti ti-map-pin" style="font-size:12px;color:#94a3b8;"></i> ${me.escapeAttr(cityLine)}</div>` : ""}
					</div>
				</div>
			</div>`;
		};

		const billingCardHtml = formatAddressCard(
			"BILLING ADDRESS",
			me.cofBillingAddressData,
			src.address_display,
			src.customer_address,
			"#3b7ef8",
			"ti-map-pin"
		);

		const shippingCardHtml = formatAddressCard(
			"SHIPPING ADDRESS",
			me.cofShippingAddressData,
			src.shipping_address,
			src.shipping_address_name,
			"#16a34a",
			"ti-truck"
		);

		// Product Rows (only #, Product Name, Qty, Unit Price, Amount)
		const productRows = (me.cofItems || []).map((it, idx) => {
			const q = Number(it.qty || 0);
			const r = Number(it.rate || 0);
			const amt = Number(it.amount || (q * r));

			return `
			<tr style="border-bottom:1px solid rgba(0,0,0,0.05);">
				<td style="padding:11px 12px;text-align:center;color:#64748b;font-weight:600;">${idx + 1}</td>
				<td style="padding:11px 12px;">
					<div style="font-weight:700;color:#111827;font-size:13px;">${me.escapeAttr(it.item_name || it.item_code || "—")}</div>
					${it.item_code && it.item_name && it.item_code !== it.item_name ? `<div style="font-size:11px;color:#94a3b8;margin-top:2px;">${me.escapeAttr(it.item_code)}</div>` : ""}
				</td>
				<td style="padding:11px 12px;text-align:center;font-weight:600;color:#111827;">${q}</td>
				<td style="padding:11px 12px;text-align:right;font-weight:600;color:#111827;">₹${fmtINR(r)}</td>
				<td style="padding:11px 12px;text-align:right;font-weight:700;color:#111827;">₹${fmtINR(amt)}</td>
			</tr>`;
		}).join("") || `<tr><td colspan="5" style="text-align:center;padding:24px;color:#94a3b8;">No items in this order</td></tr>`;

		// Payment Schedule from quotation / payment step
		const schedule = Array.isArray(src.payment_schedule) ? src.payment_schedule : [];

		$container.html(`
			<div style="margin-bottom:20px;">
				<h2 style="font-size:18px;font-weight:700;color:#111827;margin:0 0 4px;">Review &amp; Save</h2>
				<div style="font-size:13px;color:#64748b;">Please review all the details before saving the customer order form.</div>
			</div>

			<div class="cof-review-layout" style="display:grid;grid-template-columns:1fr 340px;gap:20px;align-items:start;">
				<div class="cof-review-left" style="display:flex;flex-direction:column;gap:16px;">
					<!-- Row 1: Quotation Details & Customer Details -->
					<div class="cof-review-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
						<!-- Quotation Details (Valid Until & Currency removed) -->
						<div class="card" style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:14px;padding:20px;margin-bottom:0;box-shadow:none;">
							<div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;">
								<div style="width:26px;height:26px;border-radius:6px;background:rgba(59,126,248,0.1);color:#3b7ef8;display:flex;align-items:center;justify-content:center;">
									<i class="ti ti-file-text" style="font-size:15px;"></i>
								</div>
								<span style="font-size:14px;font-weight:700;color:#111827;">Quotation Details</span>
							</div>
							<div style="display:flex;flex-direction:column;gap:12px;">
								<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
									<span style="color:#64748b;">Quotation Number</span>
									<span style="font-weight:600;color:#111827;">${me.escapeAttr(src.quotation_id || "—")}</span>
								</div>
								<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
									<span style="color:#64748b;">Quotation Date</span>
									<span style="font-weight:600;color:#111827;">${me.escapeAttr(quoteDate)}</span>
								</div>
								<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
									<span style="color:#64748b;">Status</span>
									<span style="font-weight:700;color:#16a34a;background:rgba(22,163,74,0.1);padding:2px 10px;border-radius:12px;font-size:11px;">Draft</span>
								</div>
							</div>
						</div>

						<!-- Customer Details -->
						<div class="card" style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:14px;padding:20px;margin-bottom:0;box-shadow:none;">
							<div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;">
								<div style="width:26px;height:26px;border-radius:6px;background:rgba(59,126,248,0.1);color:#3b7ef8;display:flex;align-items:center;justify-content:center;">
									<i class="ti ti-user" style="font-size:15px;"></i>
								</div>
								<span style="font-size:14px;font-weight:700;color:#111827;">Customer Details</span>
							</div>
							<div style="display:flex;flex-direction:column;gap:10px;">
								<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
									<span style="color:#64748b;">Customer Name</span>
									<span style="font-weight:600;color:#111827;max-width:55%;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${me.escapeAttr(customerName)}">${me.escapeAttr(customerName)}</span>
								</div>
								<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
									<span style="color:#64748b;">Contact Person</span>
									<span id="cofReviewContactPerson" style="font-weight:600;color:#111827;">${me.escapeAttr(contactPerson)}</span>
								</div>
								<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
									<span style="color:#64748b;">Email</span>
									<span style="font-weight:600;color:#111827;max-width:55%;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${me.escapeAttr(contactEmail)}">${me.escapeAttr(contactEmail)}</span>
								</div>
								<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;">
									<span style="color:#64748b;">Phone</span>
									<span style="font-weight:600;color:#111827;">${me.escapeAttr(contactPhone)}</span>
								</div>
							</div>
						</div>
					</div>

					<!-- Row 2: Addresses (Change link removed) -->
					<div class="cof-review-grid-2" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
						${billingCardHtml}
						${shippingCardHtml}
					</div>

					<!-- Row 3: Product Details (Product Name, without description, tax, discount) -->
					<div class="card" style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:14px;padding:20px;margin-bottom:0;box-shadow:none;">
						<div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;">
							<div style="width:26px;height:26px;border-radius:6px;background:rgba(59,126,248,0.1);color:#3b7ef8;display:flex;align-items:center;justify-content:center;">
								<i class="ti ti-box" style="font-size:15px;"></i>
							</div>
							<span style="font-size:14px;font-weight:700;color:#111827;">Product Details</span>
						</div>
						<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow-x:auto;">
							<table style="width:100%;border-collapse:collapse;font-size:12px;">
								<thead>
									<tr style="background:#f8fafc;border-bottom:1px solid rgba(0,0,0,0.08);">
										<th style="padding:10px 12px;text-align:center;width:40px;color:#64748b;font-weight:700;">#</th>
										<th style="padding:10px 12px;text-align:left;color:#64748b;font-weight:700;">Product Name</th>
										<th style="padding:10px 12px;text-align:center;width:80px;color:#64748b;font-weight:700;">Qty</th>
										<th style="padding:10px 12px;text-align:right;width:140px;color:#64748b;font-weight:700;">Unit Price (₹)</th>
										<th style="padding:10px 12px;text-align:right;width:140px;color:#64748b;font-weight:700;">Amount (₹)</th>
									</tr>
								</thead>
								<tbody>
									${productRows}
								</tbody>
							</table>
						</div>
					</div>

					<!-- Row 4: Payment Schedule (Replaced Additional Information with Payment Schedule from Payment Step) -->
					<div class="card" style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:14px;padding:20px;margin-bottom:0;box-shadow:none;">
						<div style="display:flex;align-items:center;gap:8px;margin-bottom:16px;">
							<div style="width:26px;height:26px;border-radius:6px;background:rgba(59,126,248,0.1);color:#3b7ef8;display:flex;align-items:center;justify-content:center;">
								<i class="ti ti-calendar-event" style="font-size:15px;"></i>
							</div>
							<span style="font-size:14px;font-weight:700;color:#111827;">Payment Schedule</span>
							${src.payment_terms_template ? `<span style="font-size:11px;font-weight:600;color:#64748b;background:#f1f5f9;padding:2px 8px;border-radius:10px;margin-left:auto;">${me.escapeAttr(src.payment_terms_template)}</span>` : ""}
						</div>
						${schedule.length ? `
						<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow-x:auto;">
							<table style="width:100%;border-collapse:collapse;font-size:12px;">
								<thead>
									<tr style="background:#f8fafc;border-bottom:1px solid rgba(0,0,0,0.08);">
										<th style="padding:9px 12px;text-align:left;font-size:11px;color:#64748b;border-bottom:1px solid rgba(0,0,0,0.08);">#</th>
										<th style="padding:9px 12px;text-align:left;font-size:11px;color:#64748b;border-bottom:1px solid rgba(0,0,0,0.08);">Description</th>
										<th style="padding:9px 12px;text-align:left;font-size:11px;color:#64748b;border-bottom:1px solid rgba(0,0,0,0.08);">Due Date</th>
										<th style="padding:9px 12px;text-align:right;font-size:11px;color:#64748b;border-bottom:1px solid rgba(0,0,0,0.08);">Invoice %</th>
										<th style="padding:9px 12px;text-align:right;font-size:11px;color:#64748b;border-bottom:1px solid rgba(0,0,0,0.08);">Amount (₹)</th>
									</tr>
								</thead>
								<tbody>
									${schedule.map((p, i) => `
										<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
											<td style="padding:9px 12px;font-size:12px;color:#111827;">${i + 1}</td>
											<td style="padding:9px 12px;font-size:12px;color:#374151;font-weight:500;">${me.escapeAttr(p.description || p.payment_term || "—")}</td>
											<td style="padding:9px 12px;font-size:12px;color:#374151;">${me.escapeAttr(p.due_date ? me.formatDate(p.due_date) : "—")}</td>
											<td style="padding:9px 12px;font-size:12px;text-align:right;color:#374151;font-weight:600;">${Number(p.invoice_portion || 0)}%</td>
											<td style="padding:9px 12px;font-size:12px;text-align:right;color:#111827;font-weight:700;">₹${fmtINR(p.payment_amount)}</td>
										</tr>`).join("")}
								</tbody>
							</table>
						</div>` : `
						<div style="font-size:12px;color:#9ca3af;padding:8px 0;">
							${src.payment_terms_template ? `Payment Terms: <b style="color:#111827;">${me.escapeAttr(src.payment_terms_template)}</b>` : "No payment schedule carried from the quotation."}
						</div>`}
					</div>

					<div style="margin-top:4px;display:flex;align-items:center;gap:6px;font-size:12px;color:#94a3b8;">
						<i class="ti ti-info-circle"></i> Please ensure all details are correct before saving the customer order form.
					</div>
				</div>

				<!-- Right Column: Price Summary -->
				<div style="display:flex;flex-direction:column;gap:16px;">
					<div class="card" style="background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:14px;padding:20px;margin-bottom:0;box-shadow:none;">
						<div style="font-size:14px;font-weight:700;color:#111827;margin-bottom:16px;">Price Summary</div>
						<div style="display:flex;flex-direction:column;gap:12px;font-size:13px;">
							<div style="display:flex;justify-content:space-between;color:#64748b;">
								<span>Sub Total</span>
								<span style="font-weight:600;color:#111827;">₹${fmtINR(netTotal)}</span>
							</div>
							
							<div style="display:flex;justify-content:space-between;color:#64748b;">
								<span>${taxLabel}</span>
								<span style="font-weight:600;color:#111827;">₹${fmtINR(taxAmount)}</span>
							</div>
							<div style="border-top:1px solid rgba(0,0,0,0.08);padding-top:14px;display:flex;justify-content:space-between;align-items:baseline;">
								<span style="font-size:14px;font-weight:700;color:#111827;">Total</span>
								<span style="font-size:22px;font-weight:700;color:#2563eb;">₹ ${fmtINR(grandTotal)}</span>
							</div>
						</div>
					</div>

					<!-- Actions right below price summary -->
					<div style="display:flex;flex-direction:column;gap:10px;">
						<button class="btn btn-primary" id="cofSubmitForm" type="button" style="width:100%;height:44px;justify-content:center;background:#2563eb;border-color:transparent;color:#fff;font-size:14px;font-weight:600;border-radius:8px;">
							<i class="ti ti-device-floppy"></i> Save Customer Order Form
						</button>
						<button class="btn" data-wiz-back="6" type="button" style="width:100%;height:40px;justify-content:center;font-size:13px;font-weight:600;border-radius:8px;border:1px solid rgba(0,0,0,0.12);background:#fff;color:#374151;">
							<i class="ti ti-edit"></i> Edit COF
						</button>
					</div>
				</div>
			</div>
		`);
	}

	buildCofPaymentTerms() {
		const me = this;
		me.renderCofReviewPaymentSchedule();
		me.renderCofReviewMarginTable();
	}

	getCofItemMarginValue(item, keys) {
		if (!item) return 0;
		for (const key of keys) {
			if (!Object.prototype.hasOwnProperty.call(item, key)) continue;
			const v = Number(item[key]);
			if (Number.isFinite(v)) return v;
		}
		return 0;
	}

	renderCofReviewPaymentSchedule() {
		const me = this;
		const src = me.cofSource || {};
		const $box = me.$content.find("#cofRevPaymentSchedule");
		if (!$box.length) return;
		const schedule = Array.isArray(src.payment_schedule) ? src.payment_schedule : [];
		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		if (!schedule.length) {
			$box.html(`<div style="font-size:13px;font-weight:700;color:#111827;margin-bottom:8px;">Payment Schedule</div>
				<div style="font-size:12px;color:#9ca3af;padding:8px 0;">No payment schedule carried from the quotation.</div>`);
			return;
		}

		$box.html(`
			<div style="font-size:13px;font-weight:700;color:#111827;margin-bottom:8px;">Payment Schedule <span style="font-size:10px;font-weight:500;color:#9ca3af;">(read-only, from quotation)</span></div>
			<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;">
				<table style="width:100%;border-collapse:collapse;">
					<thead><tr style="background:#f8fafc;">
						<th style="padding:9px 10px;text-align:left;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">#</th>
						<th style="padding:9px 10px;text-align:left;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Description</th>
						<th style="padding:9px 10px;text-align:left;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Due Date</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Invoice %</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Amount</th>
					</tr></thead>
					<tbody>
						${schedule.map((p, i) => `
							<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
								<td style="padding:9px 10px;font-size:12px;color:#111827;">${i + 1}</td>
								<td style="padding:9px 10px;font-size:12px;color:#374151;">${me.escapeAttr(p.description || p.payment_term || "—")}</td>
								<td style="padding:9px 10px;font-size:12px;color:#374151;">${me.escapeAttr(p.due_date || "—")}</td>
								<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">${Number(p.invoice_portion || 0)}%</td>
								<td style="padding:9px 10px;font-size:12px;text-align:right;color:#111827;">₹${fmtINR(p.payment_amount)}</td>
							</tr>`).join("")}
					</tbody>
				</table>
			</div>
		`);
	}

	renderCofReviewMarginTable() {
		const me = this;
		const $box = me.$content.find("#cofRevMarginTable");
		if (!$box.length) return;
		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
		const items = me.cofItems || [];

		if (!items.length) {
			$box.html(`<div style="font-size:13px;font-weight:700;color:#111827;margin-bottom:8px;">Margin Summary</div>
				<div style="font-size:12px;color:#9ca3af;padding:8px 0;">No items to summarize.</div>`);
			return;
		}

		let totSell = 0, totBuy = 0, totOrc = 0, totProfit = 0;
		const rows = items.map((item, idx) => {
			const qty = Number(item.qty || 0);
			const rate = Number(item.rate || 0);
			const sellAmt = qty * rate;
			const buyRate = me.getCofItemMarginValue(item, ["buying_rate", "cost_rate", "buying_price", "purchase_rate"]);
			const buyAmt = me.getCofItemMarginValue(item, ["buying_amount", "buying_amt", "cost_amount", "purchase_amount", "total_cost"]) || (buyRate * qty);
			const orcAmt = me.getCofItemMarginValue(item, ["orc_amount", "custom_orc_amount", "total_orc_amount"]);
			const profit = me.getCofItemMarginValue(item, ["margin_amount", "gross_profit"]) || Math.max(0, sellAmt - buyAmt);

			totSell += sellAmt; totBuy += buyAmt; totOrc += orcAmt; totProfit += profit;

			return `<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
				<td style="padding:9px 10px;font-size:12px;color:#111827;">${idx + 1}</td>
				<td style="padding:9px 10px;font-size:12px;color:#374151;">${me.escapeAttr(item.item_name || item.item_code || "—")}</td>
				<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">₹${fmtINR(sellAmt)}</td>
				<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">₹${fmtINR(buyAmt)}</td>
				<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">₹${fmtINR(orcAmt)}</td>
				<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:600;color:#16a34a;">₹${fmtINR(profit)}</td>
			</tr>`;
		}).join("");

		$box.html(`
			<div style="font-size:13px;font-weight:700;color:#111827;margin-bottom:8px;">Margin Summary <span style="font-size:10px;font-weight:500;color:#9ca3af;">(read-only)</span></div>
			<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;">
				<table style="width:100%;border-collapse:collapse;">
					<thead><tr style="background:#f8fafc;">
						<th style="padding:9px 10px;text-align:left;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">#</th>
						<th style="padding:9px 10px;text-align:left;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Item</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Selling Amt</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Buying Amt</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">ORC Amt</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Profit</th>
					</tr></thead>
					<tbody>${rows}</tbody>
					<tfoot><tr style="background:#f8fafc;">
						<td colspan="2" style="padding:9px 10px;font-size:12px;font-weight:700;color:#111827;">Total</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#111827;">₹${fmtINR(totSell)}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#111827;">₹${fmtINR(totBuy)}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#111827;">₹${fmtINR(totOrc)}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#16a34a;">₹${fmtINR(totProfit)}</td>
					</tr></tfoot>
				</table>
			</div>
		`);
	}

	submitCofWizard() {
		const me = this;
		const src = me.cofSource || {};
		const normalize = (value) => String(value || "").trim();

		// validate PO Ref (also enforced on step 1)
		const poRef = me.$content.find("#cofFPoRef").val().trim();
		if (!poRef) { frappe.msgprint("Please enter the PO Ref No."); me.goCofStep(1); return; }
		if (!me.cofPoFile) { frappe.msgprint("Please attach the PO copy."); me.goCofStep(1); return; }

		const subject = me.$content.find("#cofFSubject").val().trim() || src.title || src.quotation_id || "";
		const priority = me.$content.find("#cofFPriority").val() || "";

		// contacts → contact_list rows (user_name = Contact docname, poc flag)
		const pocIdx = Number.isFinite(me.cofPocIndex) ? me.cofPocIndex : 0;
		const contactList = (me.cofContacts || []).map((c, i) => ({
			user_name: c.docname || "",
			email_id: c.email || "",
			mobile_no: c.phone || "",
			designation: c.role || "",
			poc: (i === pocIdx) ? 1 : 0,
		}));
		const primaryContact = (me.cofContacts || [])[pocIdx] || null;

		// items → Customer Order Form Item rows (all mandatory fields covered)
		const items = (me.cofItems || []).map(it => {
			const qty = Number(it.qty || 0);
			const rate = Number(it.rate || 0);
			const amt = Number(it.amount || qty * rate);
			return {
				item_code: it.item_code || "",
				item_name: it.item_name || it.item_code || "",
				description: it.description || it.item_name || it.item_code || "",  // reqd
				qty: qty,
				uom: it.uom || "Nos",
				opportunity_type: normalize(it?.renewal_status || it?.opportunity_type || it?.custom_opportunity_type || "New") || "New",
				conversion_factor: 1,                                                   // reqd
				rate: rate,
				price_list_rate: rate,
				amount: amt,
				base_rate: rate,
				base_amount: amt,
				item_group: it.item_group || it.group || undefined,
				brand: (it.brand && it.brand !== "—") ? it.brand : undefined,
				orc: it.orc ? 1 : 0,
			};
		});

		// taxes carried from the quote
		const taxRows = (Array.isArray(src.taxes) ? src.taxes : []).map(t => ({
			charge_type: t.charge_type,
			account_head: t.account_head,
			description: t.description,
			rate: t.rate,
			cost_center: t.cost_center,
			included_in_print_rate: t.included_in_print_rate,
			tax_amount: t._calcAmount != null ? t._calcAmount : (t.tax_amount || 0),
			total: t._calcTotal != null ? t._calcTotal : (t.total || 0),
		}));

		// payment schedule carried from the quote (already-built rows)
		const paymentSchedule = (Array.isArray(src.payment_schedule) ? src.payment_schedule : []).map(p => ({
			description: p.description || p.payment_term || "",
			due_date: p.due_date,
			invoice_portion: p.invoice_portion,
			payment_amount: p.payment_amount,
		}));

		// totals & quantity calculations
		const totalQuantity = items.reduce((sum, it) => sum + (Number(it.qty) || 0), 0) || Number(src.total_quantity || 0);
		const netTotal = items.reduce((sum, it) => sum + (Number(it.amount) || 0), 0) || Number(src.total || 0);
		const taxAmount = Number(me._cofTaxAmount != null ? me._cofTaxAmount : (src.total_taxes_and_charges || 0));
		const grandTotal = Number(me._cofGrandTotal != null ? me._cofGrandTotal : (src.grand_total != null ? src.grand_total : (netTotal + taxAmount)));
		const roundedTotal = me._cofGrandTotal != null ? Math.round(grandTotal) : Number(src.rounded_total != null ? src.rounded_total : Math.round(grandTotal));
		const roundingAdjustment = Number((roundedTotal - grandTotal).toFixed(2));

		const doc = {
			doctype: "Customer Order Form",
			// naming_series:          "COF-.YYYY.-.####",
			currency: "INR",
			selling_price_list: "Standard Selling",

			customer: src.customer || "",
			customer_name: src.customer_name || "",
			company_name: src.company || "",
			quotation_id: src.quotation_id || "",
			subject: subject,
			title: subject,
			status: "Draft",

			// PO details (entered in wizard)
			po_ref_number: poRef,
			customers_purchase_order: poRef,
			custom_po_attachment: me.cofPoFile || "",
			priority: priority,

			// addresses
			customer_address: src.customer_address || "",
			shipping_address_name: src.shipping_address_name || "",
			company_address: src.company_address || "",

			// contacts
			contact_person: primaryContact?.docname || src.contact_person || "",
			contact_display: me.cofContactPersonName || primaryContact?.name || src.contact_display || "",
			contact_email: primaryContact?.email || src.contact_email || "",
			contact_mobile: primaryContact?.phone || src.contact_mobile || "",
			contact_phone: primaryContact?.phone || src.contact_phone || "",
			contact_list: contactList,

			// sales team
			sales_team: Array.isArray(src.sales_team) ? src.sales_team : [],

			// totals & quantities
			total_quantity: totalQuantity,
			total: netTotal,
			net_total: netTotal,
			base_total: netTotal,
			base_net_total: netTotal,

			// taxes / terms
			tax_category: src.tax_category || "",
			taxes_and_charges: src.taxes_and_charges || "",
			taxes: taxRows,
			total_taxes_and_charges: taxAmount,
			base_total_taxes_and_charges: taxAmount,
			grand_total: grandTotal,
			base_grand_total: grandTotal,
			rounded_total: roundedTotal,
			base_rounded_total: roundedTotal,
			rounding_adjustment: roundingAdjustment,
			base_rounding_adjustment: roundingAdjustment,

			tc_name: src.tc_name || "",
			terms: src.terms || "",
			payment_terms_template: src.payment_terms_template || "",
			payment_schedule: paymentSchedule,

			items: items,
		};

		const $btn = me.$content.find("#cofSubmitForm");
		$btn.prop("disabled", true).html('<i class="ti ti-loader"></i> Creating…');

		frappe.call({
			method: "frappe.client.insert",
			args: { doc },
			callback: (r) => {
				if (r.message) {
					me.hasFetched = false;   // force list refetch
					frappe._cofFromQuotation = null;   // clear the stash
					frappe.show_alert({ message: `COF ${r.message.name} created!`, indicator: "green" });
					frappe.set_route("cof-list", r.message.name);
				} else {
					$btn.prop("disabled", false).html('<i class="ti ti-check"></i> Create COF');
				}
			},
			error: () => {
				$btn.prop("disabled", false).html('<i class="ti ti-check"></i> Create COF');
				frappe.show_alert({ message: "Failed to create COF.", indicator: "red" });
			},
		});
	}

	fetchRecords() {
		if (this.hasFetched && this.records && this.records.length) {
			return Promise.resolve(this.records);
		}

		return new Promise((resolve) => {
			frappe.call({
				method: "renewal_module.custom_module.page.cof_list.cof_list.get_all_cofs",
				callback: (response) => {
					const allRows = (response && response.message) || [];
					this.records = allRows.map((doc) => ({
						id: doc.name,
						name: doc.name,
						subject: doc.subject || doc.name,
						party: doc.customer || "-",
						status: doc.status || "Draft",
						amount: Number(doc.grand_total || 0),
						owner: doc.owner || "-",
						assigned_to: this.formatAge(doc.creation),
						creation_raw: doc.creation || "",
					}));
					this.hasFetched = true;
					resolve(this.records);
				},
				error: (err) => {
					console.error("get_all_cofs error:", err);
					this.records = [];
					this.hasFetched = false;
					resolve([]);
				},
			});
		});
	}

	fetchDetailRecord(recordId) {
		return new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get",
				args: {
					doctype: "Customer Order Form",
					name: recordId,
				},
				callback: (response) => {
					this.detailRecord = (response && response.message) || null;
					resolve(this.detailRecord);
				},
				error: () => {
					this.detailRecord = null;
					resolve(null);
				},
			});
		});
	}

	fetchDetailActivities(recordId) {
		const cofName = this.detailRecord?.name || recordId;
		if (!cofName) {
			this.detailActivities = [];
			return Promise.resolve([]);
		}

		return new Promise((resolve) => {
			frappe.call({
				method: "renewal_module.custom_module.page.cof_list.cof_list.get_cof_activities",
				args: { parent: cofName },
				callback: (r) => {
					const data = r.message || {};
					const notes = (data.notes || []).map(c => {
						let when = "Just now";
						if (c.added_on) {
							try {
								when = frappe.datetime.str_to_obj(c.added_on).toLocaleString("en-IN", {
									day: "2-digit", month: "short", year: "numeric",
									hour: "2-digit", minute: "2-digit"
								});
							} catch (e) { when = String(c.added_on).slice(0, 16); }
						}
						return {
							id: c.name,
							title: this._htmlToText ? this._htmlToText(c.note || "") : (c.note || ""),
							rawNote: c.note || "",
							type: "Note", tab: "notes",
							owner: c.added_by || "",
							created: when,
							status: "completed", meta: ""
						};
					});

					const comments = (data.comments || []).map(c => ({
						id: c.name,
						title: this._htmlToText ? this._htmlToText(c.content || "") : (c.content || ""),
						rawComment: c.content || "",
						type: "Comment", tab: "comments",
						owner: c.owner || "",
						created: this.formatActivityTime(c.creation),
						status: "completed", meta: "",
					}));

					const calls = (data.calls || []).map(c => ({
						id: c.name,
						title: c.subject || c.name,
						type: "Call", tab: "calls",
						owner: c.owner || "",
						created: this.formatActivityTime(c.creation),
						status: (c.status === "Scheduled" ? "scheduled" : "completed"),
						meta: c.start_date ? `${c.start_date}${c.start_timing ? " " + c.start_timing : ""}` : "",
					}));

					const appointments = (data.appointments || []).map(c => ({
						id: c.name,
						title: c.subject || c.name,
						type: "Appointment", tab: "appointments",
						owner: c.owner || "",
						created: this.formatActivityTime(c.scheduled_time || c.creation),
						status: c.status === "Closed" ? "completed" : "scheduled",
						meta: c.scheduled_time
							? new Date(c.scheduled_time).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })
							: "",
					}));

					const today = frappe.datetime ? frappe.datetime.get_today() : new Date().toISOString().slice(0, 10);
					const tasks = (data.tasks || []).map(c => {
						const endDay = c.exp_end_date ? String(c.exp_end_date).slice(0, 10) : "";
						return {
							id: c.name,
							title: c.subject || c.name,
							type: "Task",
							tab: "tasks",
							owner: c.owner || "",
							created: this.formatActivityTime(c.creation),
							status: (endDay && endDay >= today) ? "scheduled" : "completed",
							meta: [c.priority, c.exp_end_date ? this.formatDate(c.exp_end_date) : ""].filter(Boolean).join(" · "),
						};
					});

					this.detailActivities = [...notes, ...comments, ...calls, ...appointments, ...tasks];
					resolve(this.detailActivities);
				},
				error: () => {
					this.detailActivities = [];
					resolve([]);
				}
			});
		});
	}

	fetchDetailAttachments(recordId) {
		return new Promise((resolve) => {
			frappe.call({
				method: "frappe.client.get_list",
				args: {
					doctype: "File",
					fields: ["name", "file_name", "file_url", "creation", "owner"],
					filters: { attached_to_doctype: "Customer Order Form", attached_to_name: recordId },
					limit_page_length: 500,
					order_by: "creation desc",
				},
				callback: (response) => {
					const files = (response && response.message) || [];
					this.detailAttachments = files.map((file) => ({
						id: file.name,
						name: file.file_name || "",
						url: file.file_url || "",
						owner: file.owner || "",
						created: this.formatActivityTime(file.creation),
						description: "",
					}));

					if (!files.length) { resolve(this.detailAttachments); return; }

					const fileNames = files.map(f => f.name);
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
							limit_page_length: 500,
						},
						callback: (rc) => {
							const descMap = {};
							(rc.message || []).forEach(c => { descMap[c.reference_name] = c.content || ""; });
							this.detailAttachments.forEach(f => { f.description = descMap[f.id] || ""; });
							resolve(this.detailAttachments);
						},
						error: () => resolve(this.detailAttachments),
					});
				},
				error: () => {
					this.detailAttachments = [];
					resolve([]);
				},
			});
		});
	}

	mapActivityTypeToTab(type) {
		const map = {
			Note: "notes",
			Call: "calls",
			Appointment: "appointments",
			Comment: "comments",
		};
		return map[type] || "notes";
	}

	formatActivityTime(timestamp) {
		if (!timestamp) return "Just now";
		try {
			const created = frappe.datetime ? frappe.datetime.str_to_obj(timestamp) : new Date(timestamp);
			if (!created) return "Just now";
			const diffMs = Date.now() - created.getTime();
			const seconds = Math.floor(diffMs / 1000);
			const minutes = Math.floor(seconds / 60);
			const hours = Math.floor(minutes / 60);
			const days = Math.floor(hours / 24);

			if (seconds < 60) return "Just now";
			if (minutes < 60) return `${minutes}m ago`;
			if (hours < 24) return `${hours}h ago`;
			if (days < 7) return `${days}d ago`;

			const date = created.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
			return date;
		} catch (e) {
			return "Just now";
		}
	}

	formatDate(value) {
		if (!value) return "";
		try {
			const d = frappe.datetime ? frappe.datetime.str_to_obj(value) : new Date(value);
			if (!d) return "";
			return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
		} catch (e) {
			return "";
		}
	}

	renderListView() {
		this.view = "list";
		this.page.set_title("Customer Order Forms");
		document.title = "Customer Order Forms";

		// Clean up detail connections dropdown and scroll listeners
		$("#cofConnectionsDropdown").remove();
		$(document).off("click.cofConnDD");
		if (this._closeCofConnOnScroll) {
			window.removeEventListener("scroll", this._closeCofConnOnScroll, true);
			this._closeCofConnOnScroll = null;
		}
		$(window).off("scroll.cofConnDD");
		$("#support-page-content").off("scroll.cofConnDD");

		const customerSet = new Set(this.records.map((row) => String(row.party || "").trim()).filter((name) => name && name !== "-"));
		(this.selectedCustomers || []).forEach(c => customerSet.add(c));
		const customerOptions = Array.from(customerSet).sort();

		const ownerOptions = this.ownerOptions.length
			? this.ownerOptions
			: Array.from(new Set(this.records.map((row) => String(row.owner || "").trim()).filter(Boolean))).sort().map((owner) => ({ value: owner, label: owner }));
		const rows = this.getFilteredRows();
		const visibleRows = rows.slice(0, this.pageSize);
		const visibleCount = visibleRows.length;
		const appliedCount = (this.saved_filters || []).length;
		const amountSortIcon = this.amountSortDir === "asc" ? "ti-sort-ascending" : this.amountSortDir === "desc" ? "ti-sort-descending" : "ti-arrows-sort";
		const amountSortClass = this.amountSortDir ? "cof-sort-active" : "";

		const statusSet = new Set(this.records.map((row) => row.status).filter(Boolean));
		if (this.statusFilter) statusSet.add(this.statusFilter);
		const statusOptions = ["", ...Array.from(statusSet).sort()];
		const tableRows = visibleRows
			.map((row) => {
				const customerName = row.party || "-";
				const safeCustomerName = this.escapeAttr(customerName);
				const subject = row.subject || "-";
				const safeSubject = this.escapeAttr(subject);
				const owner = row.owner || "-";
				const safeOwner = this.escapeAttr(owner);
				const assignedTo = row.assigned_to || "-";
				const safeAssignedTo = this.escapeAttr(assignedTo);
				return `
					<tr class="cof-list-row" data-name="${row.id}">
						<td class="cof-id">${row.id}</td>
						<td class="cof-col-subject"><span class="cof-subject-text" title="${safeSubject}">${safeSubject}</span></td>
						<td class="cof-col-customer"><span class="cof-customer-text" title="${safeCustomerName}">${safeCustomerName}</span></td>
						<td><span class="cof-status ${this.getStatusClass(row.status)}">${row.status}</span></td>
						<td class="cof-amt">${this.formatCurrency(row.amount)}</td>
						<td class="cof-col-owner"><span class="cof-owner-text" title="${safeOwner}">${safeOwner}</span></td>
						<td>${safeAssignedTo}</td>
					</tr>
				`;
			})
			.join("");

		this.$content.html(`
			<div class="cof-list-view">
				<div class="card cof-list-card">
					<div class="cof-list-toolbar">
						${this.renderMultiFilter("customer", customerOptions.map((customer) => ({ value: customer, label: customer })), this.selectedCustomers, "Customer")}
						${this.renderMultiFilter("owner", ownerOptions, this.selectedOwners, "Owner")}
						<select id="cofStatusFilter" class="cof-input cof-select">
							${statusOptions
				.map((status) => {
					const label = status || "Status";
					const selected = this.statusFilter === status ? "selected" : "";
					return `<option value="${status}" ${selected}>${label}</option>`;
				})
				.join("")}
						</select>
						<div class="cof-list-toolbar-right">
							<div class="cof-filter-wrap">
								<button id="cofOpenFilters" class="btn cof-filter-trigger" type="button" style="white-space: nowrap; padding: 0; overflow: hidden;">
									<span class="cof-filter-btn-label" style="display:inline-flex; align-items:center; gap:6px; padding: 7px 12px;"><i class="ti ti-filter"></i> Filters${appliedCount ? ` (${appliedCount})` : ""}</span>
									<span class="cof-filter-btn-close" style="display:none; align-items:center; justify-content:center; min-width:28px; padding: 7px 10px; border-left:1px solid rgba(15,23,42,0.12); cursor:pointer;">×</span>
								</button>
							</div>
							<button id="cofClearFilters" class="btn" type="button"><i class="ti ti-filter-off"></i> Clear</button>
							<button id="cofNewDoc" class="btn btn-primary" type="button"><i class="ti ti-plus"></i> New Customer Order Form</button>
						</div>
					</div>
					<div class="table-wrap cof-list-table-wrap">
						<table class="cof-list-table">
							<thead>
								<tr>
									<th>ID</th>
									<th class="cof-col-subject">Subject</th>
									<th class="cof-col-customer">Customer</th>
									<th>Status</th>
									<th id="cofSortAmount" class="cof-sortable ${amountSortClass}">Amount <i class="ti ${amountSortIcon}"></i></th>
									<th class="cof-col-owner">Owner</th>
									<th>Assigned To</th>
								</tr>
							</thead>
							<tbody>${tableRows || '<tr><td colspan="7" class="cof-empty">No records found</td></tr>'}</tbody>
						</table>
					</div>
					<div class="cof-list-footer">
						<div class="page-size-btns">
							<button class="ps-btn ${this.pageSize === 20 ? "active" : ""}" data-size="20" type="button">20</button>
							<button class="ps-btn ${this.pageSize === 100 ? "active" : ""}" data-size="100" type="button">100</button>
							<button class="ps-btn ${this.pageSize === 500 ? "active" : ""}" data-size="500" type="button">500</button>
							<button class="ps-btn ${this.pageSize === 2500 ? "active" : ""}" data-size="2500" type="button">2500</button>
						</div>
						<div class="record-count">${visibleCount} of ${rows.length}</div>
						<button id="cofLoadMore" class="load-more-btn" type="button" ${visibleCount >= rows.length ? "disabled" : ""}>Load More</button>
					</div>
				</div>
			</div>
		`);

		this.bindListActions();
	}


	renderUserPickerOptions($dropdown, selectedSet, query) {
		const me = this;
		const q = String(query || "").trim().toLowerCase();
		const options = (me.ownerOptions || []).filter(o => !q || o.label.toLowerCase().includes(q));
		$dropdown.html(options.map(o => {
			const checked = selectedSet.has(o.value) ? "checked" : "";
			return `<label class="user-pick-row" style="display:flex;align-items:center;gap:10px;padding:9px 12px;cursor:pointer;font-size:13px;color:#111827;border-bottom:1px solid rgba(0,0,0,0.05);">
            <input type="checkbox" class="user-pick-check" value="${me.escapeAttr(o.value)}" ${checked} style="width:15px;height:15px;flex-shrink:0;margin:0;">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${me.escapeAttr(o.label)}</span>
        </label>`;
		}).join("") || `<div style="padding:12px;font-size:12px;color:#9ca3af;text-align:center;">No users found</div>`);

		$dropdown.find(".user-pick-row").off("mouseenter mouseleave")
			.on("mouseenter", function () { $(this).css("background", "#f8fafc"); })
			.on("mouseleave", function () { $(this).css("background", "transparent"); });
	}

	bindUserPicker(searchId, dropdownId, summaryId, selectedArr, placeholderText) {
		const me = this;
		const $search = me.$content.find(`#${searchId}`);
		const $dropdown = me.$content.find(`#${dropdownId}`);
		const $summary = me.$content.find(`#${summaryId}`);
		const selectedSet = new Set(selectedArr);

		const paintSummary = () => {
			$summary.text(selectedSet.size ? `${selectedSet.size} selected` : placeholderText);
			selectedArr.length = 0;
			selectedSet.forEach(v => selectedArr.push(v));
		};

		me.renderUserPickerOptions($dropdown, selectedSet, "");
		paintSummary();

		$search.off("focus.userPick").on("focus.userPick", () => $dropdown.removeClass("hidden").show());
		$search.off("input.userPick").on("input.userPick", () => {
			me.renderUserPickerOptions($dropdown, selectedSet, $search.val());
			$dropdown.removeClass("hidden").show();
		});

		$dropdown.off("change.userPick", ".user-pick-check").on("change.userPick", ".user-pick-check", (e) => {
			const val = e.currentTarget.value;
			if (e.currentTarget.checked) selectedSet.add(val); else selectedSet.delete(val);
			paintSummary();
		});

		$(document).off(`click.userPick_${dropdownId}`).on(`click.userPick_${dropdownId}`, (e) => {
			if (!$(e.target).closest(`#${searchId}, #${dropdownId}`).length) $dropdown.addClass("hidden").hide();
		});
	}

	renderMultiFilter(key, options, selectedValues, placeholder) {
		const selectedSet = new Set(selectedValues || []);
		const selectedCount = selectedSet.size;
		const triggerText = selectedCount ? `${placeholder} (${selectedCount})` : placeholder;
		const sortedOptions = [...(options || [])].sort((a, b) => {
			const aValue = String(a?.value || "").trim();
			const bValue = String(b?.value || "").trim();
			const aSelected = selectedSet.has(aValue) ? 0 : 1;
			const bSelected = selectedSet.has(bValue) ? 0 : 1;
			if (aSelected !== bSelected) return aSelected - bSelected;
			return String(a?.label || aValue).localeCompare(String(b?.label || bValue));
		});

		return `
			<div class="cof-multi-wrap">
				<div class="cof-multi" data-filter="${key}">
					<button type="button" class="cof-multi-trigger" data-filter-trigger="${key}">
						<span>${this.escapeAttr(triggerText)}</span>
						<i class="ti ti-chevron-down"></i>
					</button>
					<div class="cof-multi-menu" data-filter-menu="${key}">
						<div class="cof-multi-search-wrap">
							<input type="text" class="cof-multi-search" data-filter-search="${key}" placeholder="Search ${placeholder.toLowerCase()}..." />
						</div>
						<div class="cof-multi-options">
							${sortedOptions
				.map((option) => {
					const value = String(option.value || "").trim();
					const label = String(option.label || value).trim();
					if (!value) return "";
					const checked = selectedSet.has(value) ? "checked" : "";
					return `
										<label class="cof-multi-option" data-filter-option="${key}" data-label="${this.escapeAttr(label.toLowerCase())}">
											<input type="checkbox" class="cof-multi-checkbox" data-filter-check="${key}" value="${this.escapeAttr(value)}" ${checked}>
											<span>${this.escapeAttr(label)}</span>
										</label>
									`;
				})
				.join("")}
						</div>
					</div>
				</div>
			</div>
		`;
	}

	// ─── FILTER POPOVER ───────────────────────────────────
	closeStandardFilterPopover(button) {
		const candidates = [];
		if (button) candidates.push($(button));
		if (this.activeFilterPopoverButton?.length) candidates.push(this.activeFilterPopoverButton);
		candidates.push(this.$content ? this.$content.find("#cofOpenFilters") : $("#cofOpenFilters"));

		candidates.forEach(($btn) => {
			if (!$btn || !$btn.length) return;
			try {
				const pop = $btn.data("bs.popover");
				if (pop && pop.tip) $(pop.tip).off();
				$btn.popover("dispose");
			} catch (e) { }
			$btn.find(".cof-filter-btn-close").css("display", "none");
		});

		$("body > .popover.filter-popover, body > .popover.show").off().remove();
		this.activeFilterPopoverButton = null;
		$(document).off("mousedown.cofStandardFilter");
	}

	openStandardFilterPopover(button) {
		const me = this;
		const DOCTYPE = this.filterDoctype || "Customer Order Form";
		const $btn = $(button);

		if (this.activeFilterPopoverButton?.length && this.activeFilterPopoverButton[0] !== $btn[0]) {
			this.closeStandardFilterPopover(this.activeFilterPopoverButton);
		}

		const setFilterButtonState = (isOpen) => $btn.find(".cof-filter-btn-close").css("display", isOpen ? "inline-flex" : "none");
		const safeClose = () => { me.closeStandardFilterPopover($btn); setFilterButtonState(false); };

		const isAlreadyOpen = $btn.find(".cof-filter-btn-close").css("display") !== "none";
		if (isAlreadyOpen) { safeClose(); return; }

		frappe.model.with_doctype(DOCTYPE, () => {
			if (!$btn.length || !document.body.contains($btn[0])) return;
			try { $btn.popover("dispose"); } catch (e) { }

			const popover_content = $('<div class="filter-area">');
			const FG = new frappe.ui.FilterGroup({ parent: popover_content, doctype: DOCTYPE, on_change: function () { } });
			FG.update_filter_button = function () { };
			setTimeout(() => {
				if ((me.saved_filters || []).length) FG.add_filters(me.saved_filters);
				else FG.add_filter(DOCTYPE, "name", "=", "", false);
			}, 0);

			const footer = $(`
			<div class="filter-action-buttons cof-std-filter-footer mt-1 d-flex justify-content-between align-items-center">
				<button type="button" class="text-muted add-filter btn btn-xs cof-std-btn cof-std-btn-add">+ Add a Filter</button>
				<div class="filter-action-right">
					<button type="button" class="btn btn-secondary btn-xs clear-filters mr-2 cof-std-btn cof-std-btn-clear">Clear</button>
					<button type="button" class="btn btn-primary btn-xs apply-filters cof-std-btn cof-std-btn-apply">Apply</button>
				</div>
			</div>`);

			popover_content.find(".filter-action-buttons").remove();
			popover_content.append(footer);
			footer.css({ marginTop: "2px", paddingTop: "3px", borderTop: "none", gap: "4px" });
			footer.find(".filter-action-right").css({ display: "inline-flex", alignItems: "center", gap: "8px" });
			footer.find(".cof-std-btn").css({ height: "26px", padding: "0 9px", borderRadius: "8px", fontSize: "11px", fontWeight: "600", boxShadow: "none" });
			footer.find(".cof-std-btn-add").css({ background: "#f8fafc", color: "#334155", border: "1px solid rgba(15,23,42,0.14)" });
			footer.find(".cof-std-btn-clear").css({ background: "#fff", color: "#0f172a", border: "1px solid rgba(15,23,42,0.2)", marginRight: "0" });
			footer.find(".cof-std-btn-apply").css({ background: "#2f6fe5", color: "#fff", border: "1px solid #2f6fe5" });
			footer.find(".add-filter").on("click", () => FG.add_filter(DOCTYPE, "name", "=", "", false));
			footer.find(".clear-filters").on("click", () => {
				FG.clear_filters();
				me.saved_filters = [];
				me.pageSize = 20;
				me.updateUrlWithFilters();
				safeClose();
				me.renderListView();
			});
			footer.find(".apply-filters").on("click", () => {
				const rawFilters = FG.get_filters() || [];
				me.pageSize = 20;
				safeClose();
				me.saved_filters = me.normalizeFiltersFromFilterGroup(rawFilters);
				me.updateUrlWithFilters();
				me.resolveFiscalYearFilters(me.saved_filters).then((resolved) => {
					me.saved_filters = resolved;
					me.renderListView();
				});
			});

			try {
				$btn.popover({
					html: true,
					placement: "bottom",
					content: popover_content[0],
					trigger: "manual",
					animation: false,
					container: document.body,
					template: '<div class="popover filter-popover" role="tooltip"><div class="arrow"></div><h3 class="popover-header"></h3><div class="popover-body"></div></div>',
					popperConfig: {
						modifiers: [
							{ name: 'offset', options: { offset: [0, 4] } },
							{ name: 'arrow', options: { element: '.arrow', padding: 6 } },
							{ name: 'preventOverflow', options: { padding: 10, altBoundary: true, tether: false } }
						]
					}
				});
				if (!document.body.contains($btn[0])) { safeClose(); return; }
				$btn.popover("show");
				this.activeFilterPopoverButton = $btn;
				setFilterButtonState(true);
				const tipInstance = $btn.data("bs.popover");
				const tipElement = tipInstance?.getTipElement?.() || $("body > .popover.filter-popover").last()[0] || null;
				if (tipElement) {
					$(tipElement).addClass("filter-popover");
					$(tipElement).find(".popover-body").css({ padding: "6px 8px", overflow: "visible" });
					$(tipElement).find(".filter-area").css({ lineHeight: "1.15", width: "100%" });
					$(tipElement).find(".filter-group .form-control, .filter-group input, .filter-group select").css({ height: "26px", minHeight: "26px", paddingTop: "2px", paddingBottom: "2px", fontSize: "11px" });
					$(tipElement).find(".filter-group .filter-row, .filter-group .filter-field").css({ marginBottom: "2px" });
					$(tipElement).find(".filter-group .text-muted, .filter-group small").css({ display: "none" });
					$(tipElement).find("hr, .filter-group hr").css({ display: "none" });
				}
			} catch (err) { console.error("Filter popover error", err); safeClose(); return; }

			$(document).off("mousedown.cofStandardFilter").on("mousedown.cofStandardFilter", (e) => {
				// Also exclude .popover and all its children (inputs inside the filter popover), calendar datepickers, and select/autocomplete dropdown menus
				if (!$(e.target).closest(".popover, .filter-popover, #cofOpenFilters, .flatpickr-calendar, .ui-datepicker, .datepicker, .bootstrap-datetimepicker-widget, .pika-single, .daterangepicker, .awesomplete, .dropdown-menu").length) safeClose();
			});
		});
	}

	renderDetailView() {
		this.view = "detail";

		if (!this.selectedRecord) {
			this.$content.html('<div style="padding:20px;text-align:center;">Record not found</div>');
			return;
		}

		if (this.isLoadingDetail) return;
		this.isLoadingDetail = true;

		this.$content.empty().html(
			'<div style="padding:40px;text-align:center;"><div class="spinner-border" role="status"></div><p style="margin-top:15px;">Loading record details...</p></div>'
		);

		Promise.all([
			this.fetchDetailRecord(this.selectedRecord.id),
			this.fetchDetailActivities(this.selectedRecord.id),
			this.fetchDetailAttachments(this.selectedRecord.id),
		])
			.then(() => {
				this.$content.empty().append($(frappe.render_template("cof_list", {})));
				this.injectSelectedRecordInDetail();
				this.injectDetailActivities();
				this.injectDetailAttachments();
				this.setPageTitle();
				this.bindActivityFilters();
				this.bindEnhancedActions();
				this.renderWorkflow();
				// this._bindCofAttachmentUpload();

				// // force a full reflow/repaint after the detail view is fully built —
				// // fixes a rendering glitch where content stays unpainted until scroll
				// requestAnimationFrame(() => {
				//     const el = this.$content.get(0);
				//     if (el) {
				//         el.style.display = "none";
				//         void el.offsetHeight;
				//         el.style.display = "";
				//     }
				//     window.scrollBy(0, 1);
				//     window.scrollBy(0, -1);
				// });
			})
			.finally(() => {
				this.isLoadingDetail = false;
			});
	}

	injectDetailActivities() {
		const me = this;
		const $activityList = this.$content.find("#activityList");
		if (!$activityList.length) return;

		$activityList.empty();

		if (!this.detailActivities.length) {
			$activityList.html('<div style="padding:20px;text-align:center;color:#9ca3af;">No activities yet</div>');
			return;
		}

		const editableTypes = ["Note", "Call", "Appointment", "Task"];

		this.detailActivities.forEach((activity) => {
			const hasEdit = editableTypes.includes(activity.type);
			const titleHtml = activity.type === "Comment"
				? this._renderCommentHtml(activity.rawComment || activity.title)
				: `<span>${this.escapeAttr(activity.title)}</span>`;
			const $item = $(`
            <div class="act-item" data-tab="${activity.tab}" data-status="${activity.status}">
                <div class="act-icon note"><i class="ti ti-${this.getActivityIcon(activity.type)}"></i></div>
                <div class="act-body">
                    <div class="act-title" style="display:flex;align-items:flex-start;flex-wrap:wrap;gap:4px;">
                        ${titleHtml}
                        ${hasEdit ? `<button class="cof-act-edit" data-act-type="${activity.type}" data-act-id="${this.escapeAttr(activity.id)}" title="Edit" style="border:none;background:transparent;color:#2f4de0;cursor:pointer;padding:2px;display:inline-flex;margin-left:6px;"><i class="ti ti-pencil" style="font-size:13px;"></i></button>` : ""}
                    </div>
                    <div class="act-meta">${this.escapeAttr(activity.owner)} · ${activity.created}</div>
                </div>
                <span class="act-type">${activity.type}</span>
            </div>
        `);
			$activityList.append($item);
		});

		$activityList.off("click.cofActEdit", ".cof-act-edit").on("click.cofActEdit", ".cof-act-edit", function (e) {
			e.preventDefault();
			e.stopPropagation();
			me._openActivityEditModal($(this).data("actType"), $(this).data("actId"));
		});

		this.applyFilter();
	}


	uploadCofFileDirect(file, doctype, docname) {
		const formData = new FormData();
		formData.append("file", file);
		formData.append("is_private", 1);
		formData.append("doctype", doctype);
		formData.append("docname", docname);

		return fetch("/api/method/upload_file", {
			method: "POST",
			headers: { "X-Frappe-CSRF-Token": frappe.csrf_token },
			body: formData,
		}).then(r => r.json()).then(d => d.message);
	}


	_htmlToText(html) {
		if (!html) return "";
		const tmp = document.createElement("div");
		tmp.innerHTML = String(html).replace(/<br\s*\/?>/gi, "\n");
		return tmp.textContent || tmp.innerText || "";
	}

	_renderCommentHtml(content) {
		if (!content) return "";
		// If content contains HTML tags like <span class="mention" ...>
		if (/<[a-z][\s\S]*>/i.test(content)) {
			const div = document.createElement("div");
			div.innerHTML = content;
			// Style mention spans nicely
			div.querySelectorAll(".mention, span[data-id]").forEach(el => {
				const val = el.getAttribute("data-value") || el.textContent || "";
				const tag = val.startsWith("@") ? val : ("@" + val);
				el.className = "ql-mention-tag";
				el.setAttribute("style", "color:#2563eb;font-weight:600;background:rgba(37,99,235,0.08);padding:1px 6px;border-radius:4px;display:inline-block;");
				el.textContent = tag;
			});
			// Strip any dangerous script/iframe tags
			div.querySelectorAll("script, iframe, object, embed").forEach(el => el.remove());
			return div.innerHTML;
		}
		// If plain text with @mentions, highlight @username nicely
		const esc = this.escapeAttr(content);
		return esc.replace(/@([A-Za-z0-9._\s-]+?)(?=\s|$)/g, (match, p1) => {
			return `<span style="color:#2563eb;font-weight:600;background:rgba(37,99,235,0.08);padding:1px 6px;border-radius:4px;display:inline-block;">@${p1}</span>`;
		});
	}

	_openActivityEditModal(type, docname) {
		const me = this;
		if (!type || !docname) return;
		const dtMap = { Note: "CRM Note", Comment: "Comment", Call: "Call List", Appointment: "Appointment", Task: "Task" };
		const doctype = dtMap[type];
		if (!doctype) return;

		if (type === "Note") {
			// Check if note already exists in Customer Order Form's notes or detailActivities
			let noteDoc = (me.detailRecord?.notes || []).find((n) => String(n.name) === String(docname));
			if (!noteDoc) {
				const act = (me.detailActivities || []).find((a) => a.type === "Note" && String(a.id) === String(docname));
				if (act) {
					noteDoc = {
						name: docname,
						note: act.rawNote || act.title || "",
						doctype: "CRM Note",
					};
				}
			}
			if (noteDoc) {
				me._renderActivityEditModal(type, doctype, noteDoc);
				return;
			}
			// Fallback: fetch with parent: "Customer Order Form" to satisfy check_parent_permission
			frappe.call({
				method: "frappe.client.get",
				args: { doctype, name: docname, parent: "Customer Order Form" },
				callback: (r) => {
					const doc = r.message;
					if (!doc) { frappe.show_alert({ message: "Could not load record.", indicator: "red" }); return; }
					me._renderActivityEditModal(type, doctype, doc);
				},
				error: () => frappe.show_alert({ message: "Could not load record.", indicator: "red" }),
			});
			return;
		}

		frappe.call({
			method: "frappe.client.get",
			args: { doctype, name: docname },
			callback: (r) => {
				const doc = r.message;
				if (!doc) { frappe.show_alert({ message: "Could not load record.", indicator: "red" }); return; }
				me._renderActivityEditModal(type, doctype, doc);
			},
			error: () => frappe.show_alert({ message: "Could not load record.", indicator: "red" }),
		});
	}

	_renderActivityEditModal(type, doctype, doc) {
		const me = this;
		$("#cofActEditOverlay").remove();
		const esc = (v) => me.escapeAttr(v == null ? "" : String(v));
		let body = "";

		if (type === "Note") {
			const noteText = me._htmlToText(doc.note);
			body = `
				<div class="act-field">
					<label class="act-field-label">Note</label>
					<textarea class="act-input" id="aeCofNote" rows="5" style="resize:vertical;">${esc(noteText)}</textarea>
				</div>
			`;
		} else if (type === "Call") {
			const opts = ["Scheduled", "Held", "Cancelled", "Not Responding"];
			body = `
            <div class="act-field"><label class="act-field-label">Subject</label>
                <input class="act-input" id="aeCofSubject" value="${esc(doc.subject)}"></div>
            <div class="act-field" style="margin-top:10px;"><label class="act-field-label">Status</label>
                <select class="act-input" id="aeCofStatus">
                    ${opts.map(o => `<option value="${o}" ${doc.status === o ? "selected" : ""}>${o}</option>`).join("")}
                </select></div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">
                <div class="act-field"><label class="act-field-label">Start Date</label>
                    <input type="date" class="act-input" id="aeCofStartDate" value="${esc(doc.start_date)}"></div>
                <div class="act-field"><label class="act-field-label">Start Time</label>
                    <input type="time" class="act-input" id="aeCofStartTime" value="${esc(doc.start_timing)}"></div>
                <div class="act-field"><label class="act-field-label">End Date</label>
                    <input type="date" class="act-input" id="aeCofEndDate" value="${esc(doc.end_date)}"></div>
                <div class="act-field"><label class="act-field-label">End Time</label>
                    <input type="time" class="act-input" id="aeCofEndTime" value="${esc(doc.end_timing)}"></div>
            </div>
            <div class="act-field" style="margin-top:10px;"><label class="act-field-label">Description</label>
                <textarea class="act-input" id="aeCofDesc" rows="3" style="resize:vertical;">${esc(doc.description)}</textarea></div>`;
		} else if (type === "Appointment") {
			const dt = (doc.scheduled_time || "").replace(" ", "T").slice(0, 16);
			body = `
        <div class="act-field"><label class="act-field-label">Subject</label>
            <input class="act-input" id="aeCofSubject" value="${esc(doc.subject)}"></div>
        <div class="act-field" style="margin-top:10px;"><label class="act-field-label">Scheduled Time</label>
            <input type="datetime-local" class="act-input" id="aeCofSched" value="${esc(dt)}"></div>
        <div class="act-field" style="margin-top:10px;"><label class="act-field-label">Details</label>
            <textarea class="act-input" id="aeCofDetails" rows="3" style="resize:vertical;">${esc(doc.customer_details)}</textarea></div>
        <div class="act-field" style="margin-top:10px;">
            <label class="act-field-label">Participants</label>
            <div id="aeApptParticipantsSummary" style="font-size:12px;color:#9ca3af;margin-bottom:6px;">No participants selected</div>
            <div style="position:relative;">
                <input id="aeApptParticipantsSearch" type="text" class="act-input" placeholder="Search & select participants…" autocomplete="off">
                <div id="aeApptParticipantsDropdown" class="hidden" style="position:absolute;top:calc(100% + 4px);left:0;right:0;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);max-height:200px;overflow-y:auto;z-index:200;"></div>
            </div>
        </div>`;
		} else if (type === "Task") {
			const prio = ["Low", "Medium", "High"];
			const end = (doc.exp_end_date || "").replace(" ", "T").slice(0, 16);
			body = `
        <div class="act-field"><label class="act-field-label">Subject</label>
            <input class="act-input" id="aeCofSubject" value="${esc(doc.subject)}"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">
            <div class="act-field"><label class="act-field-label">Priority</label>
                <select class="act-input" id="aeCofPriority">
                    ${prio.map(p => `<option value="${p}" ${doc.priority === p ? "selected" : ""}>${p}</option>`).join("")}
                </select></div>
            <div class="act-field"><label class="act-field-label">Expected End</label>
                <input type="datetime-local" class="act-input" id="aeCofEnd" value="${esc(end)}"></div>
        </div>
        <div class="act-field" style="margin-top:10px;"><label class="act-field-label">Description</label>
            <textarea class="act-input" id="aeCofDesc" rows="3" style="resize:vertical;">${esc(doc.description)}</textarea></div>
        <div class="act-field" style="margin-top:10px;">
            <label class="act-field-label">Assign To</label>
            <div id="aeTaskAssignSummary" style="font-size:12px;color:#9ca3af;margin-bottom:6px;">No users assigned</div>
            <div style="position:relative;">
                <input id="aeTaskAssignSearch" type="text" class="act-input" placeholder="Search & select users…" autocomplete="off">
                <div id="aeTaskAssignDropdown" class="hidden" style="position:absolute;top:calc(100% + 4px);left:0;right:0;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,0.12);max-height:200px;overflow-y:auto;z-index:200;"></div>
            </div>
        </div>`;
		}

		const $ov = $(`
    <div id="cofActEditOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9200;display:flex;align-items:center;justify-content:center;padding:20px;">
        <div style="background:#fff;border-radius:16px;width:100%;max-width:520px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
            <div style="padding:16px 22px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
                <div style="font-size:15px;font-weight:700;color:#111827;">Edit ${esc(type)}</div>
                <button id="aeCofClose" style="width:30px;height:30px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;display:flex;align-items:center;justify-content:center;"><i class="ti ti-x"></i></button>
            </div>
            <div style="flex:1;overflow-y:auto;padding:18px 22px;">${body}</div>
            <div style="padding:12px 22px;border-top:1px solid rgba(0,0,0,0.08);display:flex;justify-content:flex-end;gap:8px;background:#f8fafc;">
                <button id="aeCofCancel" style="padding:8px 16px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:13px;cursor:pointer;color:#374151;">Cancel</button>
                <button id="aeCofSave" class="btn btn-primary" style="padding:8px 20px;"><i class="ti ti-device-floppy" style="margin-right:4px;"></i>Save</button>
            </div>
        </div>
    </div>`);
		me.$content.append($ov);

		if (type === "Appointment") {
			const existing = (doc.custom_participants || []).map(r => r.user).filter(Boolean);
			me._aeApptSelectedParticipants = existing;
			me.bindUserPicker("aeApptParticipantsSearch", "aeApptParticipantsDropdown", "aeApptParticipantsSummary", me._aeApptSelectedParticipants, "No participants selected");
		}
		if (type === "Task") {
			const existing = (doc.custom_users || []).map(r => r.user).filter(Boolean);
			me._aeTaskSelectedUsers = existing;
			me.bindUserPicker("aeTaskAssignSearch", "aeTaskAssignDropdown", "aeTaskAssignSummary", me._aeTaskSelectedUsers, "No users assigned");
		}

		const close = () => $ov.remove();
		$ov.on("click", "#aeCofClose, #aeCofCancel", close);
		$ov.on("click", (e) => { if ($(e.target).is($ov)) close(); });

		$ov.on("click", "#aeCofSave", () => {
			const updates = {};
			if (type === "Note") {
				updates.note = $ov.find("#aeCofNote").val().trim().replace(/\n/g, "<br>");
			} else if (type === "Call") {
				updates.subject = $ov.find("#aeCofSubject").val().trim();
				updates.status = $ov.find("#aeCofStatus").val();
				updates.start_date = $ov.find("#aeCofStartDate").val();
				updates.start_timing = $ov.find("#aeCofStartTime").val();
				updates.end_date = $ov.find("#aeCofEndDate").val();
				updates.end_timing = $ov.find("#aeCofEndTime").val();
				updates.description = $ov.find("#aeCofDesc").val().trim();
			} else if (type === "Appointment") {
				updates.subject = $ov.find("#aeCofSubject").val().trim();
				updates.scheduled_time = ($ov.find("#aeCofSched").val() || "").replace("T", " ");
				updates.customer_details = $ov.find("#aeCofDetails").val().trim();
				updates.custom_participants = (me._aeApptSelectedParticipants || []).map(u => ({ user: u }));
			} else if (type === "Task") {
				updates.subject = $ov.find("#aeCofSubject").val().trim();
				updates.priority = $ov.find("#aeCofPriority").val();
				const end = $ov.find("#aeCofEnd").val();
				updates.exp_end_date = end ? end.replace("T", " ") + ":00" : "";
				updates.description = $ov.find("#aeCofDesc").val().trim();
				updates.custom_users = (me._aeTaskSelectedUsers || []).map(u => ({ user: u }));
			}

			const afterSave = () => {
				frappe.show_alert({ message: `${type} updated.`, indicator: "green" });
				close();
				const cofName = me.detailRecord?.name || me.selectedRecord?.id;
				const reload = () => me.fetchDetailActivities(cofName).then(() => me.injectDetailActivities());
				if (type === "Note") {
					frappe.call({
						method: "frappe.client.get",
						args: { doctype: "Customer Order Form", name: cofName },
						callback: (r2) => { if (r2.message) me.detailRecord = r2.message; reload(); },
						error: reload,
					});
				} else {
					reload();
				}
			};

			if (type === "Note") {
				frappe.call({
					method: "renewal_module.custom_module.page.cof_list.cof_list.update_crm_note",
					args: { name: doc.name, note: updates.note },
					callback: (r) => {
						if (r.message) {
							if (me.detailRecord?.notes) {
								const nRow = me.detailRecord.notes.find((n) => String(n.name) === String(doc.name));
								if (nRow) nRow.note = updates.note;
							}
							const act = (me.detailActivities || []).find((a) => a.type === "Note" && String(a.id) === String(doc.name));
							if (act) {
								act.rawNote = updates.note;
								act.title = me._htmlToText(updates.note);
							}
							afterSave();
						} else {
							frappe.show_alert({ message: "Failed to update Note.", indicator: "red" });
						}
					},
					error: () => frappe.show_alert({ message: "Failed to update Note.", indicator: "red" }),
				});
				return;
			}

			frappe.call({
				method: "frappe.client.set_value",
				args: { doctype, name: doc.name, fieldname: updates },
				callback: (r) => { if (r.message) afterSave(); },
				error: () => frappe.show_alert({ message: `Failed to update ${type}.`, indicator: "red" }),
			});
		});
	}

	injectDetailAttachments() {
		const $attachPanel = this.$content.find("#attachmentsPanel");
		if (!$attachPanel.length) return;

		$attachPanel.empty();

		const uploadZoneHtml = `
        <div style="padding:12px 16px;border-bottom:1px solid rgba(0,0,0,0.06);">
            <div id="cofAttUploadZone" style="border:2px dashed rgba(0,0,0,0.12);border-radius:10px;padding:20px;text-align:center;cursor:pointer;transition:all .15s;background:#fafafa;">
                <i class="ti ti-cloud-upload" style="font-size:26px;color:#9ca3af;display:block;margin-bottom:5px;"></i>
                <div style="font-size:13px;font-weight:600;color:#374151;">Click to upload (you can select multiple)</div>
                <div style="font-size:11px;color:#9ca3af;margin-top:2px;">PDF, DOCX, XLSX, PNG, JPG</div>
            </div>
            <input type="file" id="cofAttFileInput" multiple style="display:none;">
        </div>
        <div id="cofAttPendingList" style="padding:0 16px;display:flex;flex-direction:column;gap:8px;"></div>
    `;

		const attachmentsList = this.detailAttachments.length
			? this.detailAttachments.map((file) => `
    <div style="display:flex;align-items:center;gap:12px;padding:12px;border-bottom:1px solid rgba(15,23,42,0.08);">
        <i class="ti ti-file" style="font-size:18px;color:#64748b;"></i>
        <div style="flex:1;min-width:0;">
            <div style="font-size:13px;font-weight:500;color:#0f172a;word-break:break-word;"><a href="${this.escapeAttr(file.url)}" target="_blank">${this.escapeAttr(file.name)}</a></div>
            <div style="font-size:12px;color:#9ca3af;margin-top:2px;">${this.escapeAttr(file.owner)} · ${file.created}</div>
            ${file.description ? `<div style="font-size:11px;color:#374151;margin-top:3px;font-style:italic;">${this.escapeAttr(file.description)}</div>` : ""}
        </div>
    </div>
`).join("")
			: '<div style="padding:20px;text-align:center;color:#9ca3af;">No attachments yet</div>';

		$attachPanel.html(uploadZoneHtml + `<div id="cofAttFileList">${attachmentsList}</div>`);

		this._bindCofAttachmentUpload();
	}

	_bindCofAttachmentUpload() {
		const me = this;
		const record = me.detailRecord || me.selectedRecord;

		me.$content.off("click.cofAttUpload", "#cofAttUploadZone")
			.on("click.cofAttUpload", "#cofAttUploadZone", () => {
				me.$content.find("#cofAttFileInput").trigger("click");
			});

		me.$content.off("change.cofAttUpload", "#cofAttFileInput")
			.on("change.cofAttUpload", "#cofAttFileInput", (e) => {
				const files = Array.from(e.target.files || []);
				e.target.value = ""; // allow re-selecting the same file later
				if (!files.length) return;
				me._cofPendingFiles = files;
				me._renderCofPendingFiles();
			});
	}

	_renderCofPendingFiles() {
		const me = this;
		const $wrap = me.$content.find("#cofAttPendingList");
		if (!$wrap.length) return;

		if (!me._cofPendingFiles || !me._cofPendingFiles.length) {
			$wrap.html("");
			return;
		}

		const rows = me._cofPendingFiles.map((file, idx) => `
        <div class="cof-att-pending-row" data-idx="${idx}" style="border:1px solid rgba(59,126,248,0.25);background:rgba(59,126,248,0.04);border-radius:8px;padding:10px 12px;display:flex;align-items:center;gap:10px;">
            <i class="ti ti-file" style="font-size:18px;color:#3b7ef8;flex-shrink:0;"></i>
            <div style="flex:1;min-width:0;">
                <div style="font-size:12px;font-weight:600;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${me.escapeAttr(file.name)}</div>
                <input type="text" class="act-input cof-att-desc-input" data-idx="${idx}" placeholder="Description (required)…" style="margin-top:6px;height:32px;font-size:12px;">
            </div>
            <button class="cof-att-pending-remove" data-idx="${idx}" type="button" title="Remove" style="border:none;background:transparent;color:#9ca3af;cursor:pointer;padding:4px;flex-shrink:0;"><i class="ti ti-x"></i></button>
        </div>
    `).join("");

		$wrap.html(rows + `
        <div style="display:flex;justify-content:flex-end;gap:8px;padding:4px 0 8px;">
            <button id="cofAttUploadCancel" class="btn" type="button" style="height:30px;padding:0 12px;font-size:12px;">Cancel</button>
            <button id="cofAttUploadConfirm" class="btn btn-primary" type="button" style="height:30px;padding:0 14px;font-size:12px;"><i class="ti ti-upload"></i> Upload ${me._cofPendingFiles.length} File(s)</button>
        </div>
    `);

		$wrap.off("click.cofAttPendRemove", ".cof-att-pending-remove")
			.on("click.cofAttPendRemove", ".cof-att-pending-remove", (e) => {
				const idx = parseInt($(e.currentTarget).data("idx"));
				me._cofPendingFiles.splice(idx, 1);
				me._renderCofPendingFiles();
			});

		$wrap.off("click.cofAttCancel", "#cofAttUploadCancel")
			.on("click.cofAttCancel", "#cofAttUploadCancel", () => {
				me._cofPendingFiles = [];
				me._renderCofPendingFiles();
			});

		$wrap.off("click.cofAttConfirm", "#cofAttUploadConfirm")
			.on("click.cofAttConfirm", "#cofAttUploadConfirm", () => {
				me._confirmCofAttachmentUpload();
			});
	}

	_confirmCofAttachmentUpload() {
		const me = this;
		const record = me.detailRecord || me.selectedRecord;
		if (!record || !record.name) return;

		const $wrap = me.$content.find("#cofAttPendingList");
		const descriptions = [];
		let hasEmpty = false;

		$wrap.find(".cof-att-desc-input").each(function () {
			const idx = parseInt($(this).data("idx"));
			const val = ($(this).val() || "").trim();
			if (!val) hasEmpty = true;
			descriptions[idx] = val;
		});

		if (hasEmpty) {
			frappe.show_alert({ message: "Please add a description for every file before uploading.", indicator: "orange" });
			return;
		}

		const $confirmBtn = $wrap.find("#cofAttUploadConfirm");
		$confirmBtn.prop("disabled", true).html('<i class="ti ti-loader"></i> Uploading…');

		const files = me._cofPendingFiles || [];
		let completed = 0;

		const uploadNext = (i) => {
			if (i >= files.length) {
				me._cofPendingFiles = [];
				me._renderCofPendingFiles();
				me.injectDetailAttachments();
				frappe.show_alert({ message: `${files.length} file(s) uploaded.`, indicator: "green" });
				return;
			}
			const file = files[i];
			const description = descriptions[i] || "";

			me.uploadCofFileDirect(file, "Customer Order Form", record.name)
				.then((uploadedFile) => {
					if (description && uploadedFile.name) {
						frappe.call({
							method: "frappe.client.insert",
							args: {
								doc: {
									doctype: "Comment",
									comment_type: "Info",
									reference_doctype: "File",
									reference_name: uploadedFile.name,
									content: description,
								}
							},
						});
					}
					me.detailAttachments.unshift({
						id: uploadedFile.name,
						name: uploadedFile.file_name || uploadedFile.name,
						url: uploadedFile.file_url || "",
						owner: frappe.session.user,
						created: "Just now",
						description: description,
					});
					completed++;
					uploadNext(i + 1);
				})
				.catch(() => {
					frappe.show_alert({ message: `Failed to upload ${file.name}.`, indicator: "red" });
					uploadNext(i + 1);
				});
		};

		uploadNext(0);
	}

	getActivityIcon(type) {
		const map = {
			Note: "notes",
			Call: "phone",
			Appointment: "calendar-event",
			Task: "checklist",
			Comment: "message-circle",
		};
		return map[type] || "notes";
	}

	bindListActions() {
		this.$content
			.off("click.cofList", "[data-filter-trigger]")
			.on("click.cofList", "[data-filter-trigger]", (event) => {
				event.preventDefault();
				event.stopPropagation();
				const key = String($(event.currentTarget).data("filterTrigger") || "");
				const $currentMenu = this.$content.find(`[data-filter-menu='${key}']`);
				const willOpen = !$currentMenu.hasClass("open");
				this.$content.find("[data-filter-menu]").removeClass("open");
				if (willOpen) $currentMenu.addClass("open");
			});

		this.$content
			.off("change.cofList", ".cof-multi-checkbox")
			.on("change.cofList", ".cof-multi-checkbox", (event) => {
				const key = String($(event.currentTarget).data("filterCheck") || "");
				const values = this.$content
					.find(`.cof-multi-checkbox[data-filter-check='${key}']:checked`)
					.map((_, el) => String(el.value || "").trim())
					.get()
					.filter(Boolean);

				if (key === "customer") this.selectedCustomers = values;
				if (key === "owner") this.selectedOwners = values;
				this.pageSize = 20;
				this.updateUrlWithFilters();
				this.renderListView();
				const $menu = this.$content.find(`[data-filter-menu='${key}']`);
				if ($menu.length) $menu.addClass("open");
			});

		this.$content
			.off("input.cofList", ".cof-multi-search")
			.on("input.cofList", ".cof-multi-search", (event) => {
				const key = String($(event.currentTarget).data("filterSearch") || "");
				const query = String($(event.currentTarget).val() || "").trim().toLowerCase();
				this.$content.find(`[data-filter-option='${key}']`).each((_, item) => {
					const label = String($(item).data("label") || "").toLowerCase();
					$(item).toggle(!query || label.includes(query));
				});
			});

		this.$content
			.off("click.cofList", "#cofOpenFilters .cof-filter-btn-close")
			.on("click.cofList", "#cofOpenFilters .cof-filter-btn-close", (event) => {
				event.preventDefault();
				event.stopPropagation();
				this.closeStandardFilterPopover(this.$content.find("#cofOpenFilters"));
			});

		this.$content
			.off("click.cofList", "#cofOpenFilters")
			.on("click.cofList", "#cofOpenFilters", (event) => {
				event.preventDefault();
				event.stopPropagation();
				if ($(event.target).closest(".cof-filter-btn-close").length) {
					this.closeStandardFilterPopover(event.currentTarget);
					return;
				}
				this.openStandardFilterPopover(event.currentTarget);
			});

		this.$content
			.off("change.cofList", "#cofStatusFilter")
			.on("change.cofList", "#cofStatusFilter", (event) => {
				this.statusFilter = String($(event.currentTarget).val() || "").trim();
				this.updateUrlWithFilters();
				this.renderListView();
			});

		this.$content
			.off("click.cofList", "#cofClearFilters")
			.on("click.cofList", "#cofClearFilters", () => {
				this.selectedCustomers = [];
				this.selectedOwners = [];
				this.statusFilter = "";
				this.saved_filters = [];
				this.amountSortDir = "";
				this.pageSize = 20;
				this.updateUrlWithFilters();
				try { localStorage.removeItem("cof_list_last_filters"); } catch (e) { }
				this.renderListView();
			});

		this.$content
			.off("click.cofList", "#cofSortAmount")
			.on("click.cofList", "#cofSortAmount", (event) => {
				event.preventDefault();
				if (!this.amountSortDir) {
					this.amountSortDir = "asc";
				} else if (this.amountSortDir === "asc") {
					this.amountSortDir = "desc";
				} else {
					this.amountSortDir = "";
				}
				this.updateUrlWithFilters();
				this.renderListView();
			});

		this.$content
			.off("click.cofList", ".ps-btn")
			.on("click.cofList", ".ps-btn", (event) => {
				const size = Number($(event.currentTarget).data("size") || 20);
				if (!Number.isFinite(size) || size <= 0) return;
				this.pageSize = size;
				this.renderListView();
			});

		this.$content
			.off("click.cofList", "#cofLoadMore")
			.on("click.cofList", "#cofLoadMore", () => {
				this.pageSize += this.pageStep;
				this.renderListView();
			});

		this.$content
			.off("click.cofList", "#cofNewDoc")
			.on("click.cofList", "#cofNewDoc", () => {
				this.saveCurrentFiltersToStorage();
				frappe.set_route("cof-list", "new");
			});

		this.$content
			.off("click.cofList", ".cof-list-row")
			.on("click.cofList", ".cof-list-row", (event) => {
				const name = String($(event.currentTarget).data("name") || "");
				const selected = this.records.find((row) => row.id === name) || { id: name };
				this.selectedRecord = selected;
				this.currentStage = 0;
				this.saveCurrentFiltersToStorage();
				frappe.set_route("cof-list", name);
			});

		$(document)
			.off("click.cofListFilters")
			.on("click.cofListFilters", (event) => {
				if (!$(event.target).closest(".cof-multi").length) {
					this.$content.find("[data-filter-menu]").removeClass("open");
				}
			});
	}

	// ─── FILTER URL & STORAGE LOGIC ───────────────────────────────
	normalizeFiltersFromFilterGroup(rawFilters) {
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

				normalized[opIdx] = op;
				return normalized;
			}
			return f;
		});
	}

	saveCurrentFiltersToStorage() {
		try {
			const qs = window.location.search || "";
			if (qs) {
				localStorage.setItem("cof_list_last_filters", qs);
			}
		} catch (err) {
			console.warn("Failed to save cof list filters before navigation:", err);
		}
	}

	updateUrlWithFilters() {
		try {
			const newUrl = new URL(window.location.href);

			if (this.selectedCustomers && this.selectedCustomers.length) {
				newUrl.searchParams.set("customer", this.selectedCustomers.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("customer");
			}

			if (this.selectedOwners && this.selectedOwners.length) {
				newUrl.searchParams.set("owner", this.selectedOwners.map(encodeURIComponent).join(","));
			} else {
				newUrl.searchParams.delete("owner");
			}

			if (this.statusFilter) {
				newUrl.searchParams.set("status", this.statusFilter);
			} else {
				newUrl.searchParams.delete("status");
			}

			if (this.amountSortDir) {
				newUrl.searchParams.set("sort", this.amountSortDir);
			} else {
				newUrl.searchParams.delete("sort");
			}

			if (this.saved_filters && this.saved_filters.length) {
				const encoded = encodeURIComponent(JSON.stringify(this.saved_filters));
				newUrl.searchParams.set("filters", encoded);
			} else {
				newUrl.searchParams.delete("filters");
			}

			window.history.replaceState({}, "", newUrl.toString());
		} catch (err) {
			console.error("Failed to update URL with filters:", err);
		}
	}

	applyUrlFilters() {
		// Restore saved filters when returning from detail view (no URL params present).
		if (!window.location.search) {
			const savedQs = localStorage.getItem("cof_list_last_filters") || "";
			if (savedQs) {
				window.history.replaceState({}, "", window.location.pathname + savedQs);
				localStorage.removeItem("cof_list_last_filters");
			}
		}

		const params = new URLSearchParams(window.location.search);

		// Customer multi-filter
		const customerRaw = params.get("customer") || "";
		this.selectedCustomers = customerRaw
			? customerRaw.split(",").map(c => {
				try { return decodeURIComponent(c.trim()); } catch (e) { return c.trim(); }
			}).filter(Boolean)
			: [];

		// Owner multi-filter
		const ownerRaw = params.get("owner") || "";
		this.selectedOwners = ownerRaw
			? ownerRaw.split(",").map(o => {
				try { return decodeURIComponent(o.trim()); } catch (e) { return o.trim(); }
			}).filter(Boolean)
			: [];

		// Status dropdown
		const statusRaw = params.get("status") || "";
		this.statusFilter = statusRaw ? decodeURIComponent(statusRaw).trim() : "";

		// Sort
		const sortRaw = params.get("sort") || "";
		if (sortRaw === "asc" || sortRaw === "desc") {
			this.amountSortDir = sortRaw;
		}

		// Advanced filters
		const filters_encoded = params.get("filters") || "";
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
				if (parsed && Array.isArray(parsed)) {
					restored_saved_filters = this.normalizeFiltersFromFilterGroup(parsed);
				}
			} catch (e) {
				console.error("Failed to decode advanced filters:", e);
			}
		}

		if (restored_saved_filters.length) {
			this.saved_filters = restored_saved_filters;
			return this.resolveFiscalYearFilters(this.saved_filters)
				.then((resolved) => {
					this.saved_filters = resolved;
				});
		} else {
			this.saved_filters = [];
			return Promise.resolve();
		}
	}

	getFilteredRows() {
		const selectedCustomers = new Set(this.selectedCustomers);
		const selectedOwners = new Set(this.selectedOwners);
		const filtered = this.records.filter((row) => {
			if (this.statusFilter && row.status !== this.statusFilter) return false;
			if (selectedCustomers.size && !selectedCustomers.has(String(row.party || ""))) return false;
			if (selectedOwners.size && !selectedOwners.has(String(row.owner || ""))) return false;
			if ((this.saved_filters || []).length) {
				const matchesAll = this.saved_filters.every((rawFilter) => this.matchStandardFilter(row, rawFilter));
				if (!matchesAll) return false;
			}
			return true;
		});

		if (!this.amountSortDir) return filtered;

		return filtered.sort((a, b) => {
			const amountA = Number(a.amount || 0);
			const amountB = Number(b.amount || 0);
			if (this.amountSortDir === "asc") return amountA - amountB;
			return amountB - amountA;
		});
	}

	getFilterFieldValue(row, field) {
		if (field === "name" || field === "id") return row.id;
		if (field === "subject") return row.subject;
		if (field === "customer") return row.party;
		if (field === "status") return row.status;
		if (field === "owner") return row.owner;
		if (field === "grand_total" || field === "amount") return row.amount;
		if (field === "creation") return row.creation_raw || "";
		return "";
	}

	normalizeStandardFilter(rawFilter) {
		if (Array.isArray(rawFilter)) {
			if (rawFilter.length >= 4) {
				return {
					field: String(rawFilter[1] || "").trim(),
					op: String(rawFilter[2] || "=").trim().toLowerCase(),
					value: rawFilter[3],
				};
			}
			if (rawFilter.length >= 3) {
				return {
					field: String(rawFilter[0] || "").trim(),
					op: String(rawFilter[1] || "=").trim().toLowerCase(),
					value: rawFilter[2],
				};
			}
		}

		if (rawFilter && typeof rawFilter === "object") {
			return {
				field: String(rawFilter.fieldname || rawFilter.field || "").trim(),
				op: String(rawFilter.operator || rawFilter.op || "=").trim().toLowerCase(),
				value: rawFilter.value,
			};
		}

		return { field: "", op: "=", value: "" };
	}


	getTimespanRange(span) {
		const today = new Date(); today.setHours(0, 0, 0, 0);
		const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
		const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
		const addMonths = (d, n) => { const r = new Date(d); r.setMonth(r.getMonth() + n); return r; };
		const startOfWeek = (d) => addDays(d, -d.getDay());
		const endOfWeek = (d) => addDays(startOfWeek(d), 6);
		const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
		const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
		const startOfQuarter = (d) => { const q = Math.floor(d.getMonth() / 3); return new Date(d.getFullYear(), q * 3, 1); };
		const endOfQuarter = (d) => { const s = startOfQuarter(d); return new Date(s.getFullYear(), s.getMonth() + 3, 0); };
		const startOfYear = (d) => new Date(d.getFullYear(), 0, 1);
		const endOfYear = (d) => new Date(d.getFullYear(), 11, 31);
		const map = {
			"today": [today, today],
			"yesterday": [addDays(today, -1), addDays(today, -1)],
			"tomorrow": [addDays(today, 1), addDays(today, 1)],
			"this week": [startOfWeek(today), endOfWeek(today)],
			"last week": [addDays(startOfWeek(today), -7), addDays(endOfWeek(today), -7)],
			"next week": [addDays(startOfWeek(today), 7), addDays(endOfWeek(today), 7)],
			"this month": [startOfMonth(today), endOfMonth(today)],
			"last month": [startOfMonth(addMonths(today, -1)), endOfMonth(addMonths(today, -1))],
			"next month": [startOfMonth(addMonths(today, 1)), endOfMonth(addMonths(today, 1))],
			"last 6 months": [addMonths(today, -6), today],
			"this quarter": [startOfQuarter(today), endOfQuarter(today)],
			"last quarter": [startOfQuarter(addMonths(today, -3)), endOfQuarter(addMonths(today, -3))],
			"next quarter": [startOfQuarter(addMonths(today, 3)), endOfQuarter(addMonths(today, 3))],
			"this year": [startOfYear(today), endOfYear(today)],
			"last year": [startOfYear(addMonths(today, -12)), endOfYear(addMonths(today, -12))],
			"next year": [startOfYear(addMonths(today, 12)), endOfYear(addMonths(today, 12))],
		};
		const pair = map[span];
		if (pair) return { from: fmt(pair[0]), to: fmt(pair[1]) };
		const m = span.match(/^(last|next)\s+(\d+)\s+days?$/);
		if (m) {
			const dir = m[1];
			const n = parseInt(m[2], 10);
			if (dir === "last") return { from: fmt(addDays(today, -n)), to: fmt(today) };
			return { from: fmt(today), to: fmt(addDays(today, n)) };
		}
		return null;
	}

	toIsoDate(d) {
		const s = String(d || "").trim();
		if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
		const m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
		if (m) return `${m[3]}-${m[2]}-${m[1]}`;
		return s;
	}

	toUserDateStr(d) {
		const s = String(d || "").trim();
		const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
		if (m) return `${m[3]}-${m[2]}-${m[1]}`;
		return s;
	}

	resolveFiscalYearFilters(filters) {
		const me = this;
		const fyFilters = (filters || []).filter((f) => {
			const norm = me.normalizeStandardFilter(f);
			return norm.op === "fiscal year";
		});
		if (!fyFilters.length) return Promise.resolve(filters);

		const lookups = fyFilters.map((f) => {
			const norm = me.normalizeStandardFilter(f);
			const fyName = String(norm.value || "").trim();
			return new Promise((resolve) => {
				if (!fyName) { resolve(null); return; }
				frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Fiscal Year",
						fields: ["name", "year_start_date", "year_end_date"],
						filters: [["Fiscal Year", "name", "=", fyName]],
						limit_page_length: 1,
					},
					callback: (r) => {
						const fy = (r.message || [])[0];
						if (!fy) { resolve(null); return; }
						resolve({
							original: f,
							replacement: [me.filterDoctype || "Customer Order Form", norm.field, "between", [fy.year_start_date, fy.year_end_date], false],
						});
					},
					error: () => resolve(null),
				});
			});
		});

		return Promise.all(lookups).then((resolved) => {
			return filters.map((f) => {
				const hit = resolved.find((r) => r && r.original === f);
				return hit ? hit.replacement : f;
			});
		});
	}

	matchStandardFilter(row, rawFilter) {
		const { field, op, value } = this.normalizeStandardFilter(rawFilter);
		if (!field) return true;

		const left = this.getFilterFieldValue(row, field);
		const isAmountField = field === "amount" || field === "grand_total";
		const leftText = String(left || "").toLowerCase();

		const normalizeArrayValue = (val) => {
			if (Array.isArray(val)) return val.map((item) => String(item || "").trim()).filter(Boolean);
			return String(val || "")
				.split(",")
				.map((item) => item.trim())
				.filter(Boolean);
		};

		if (op === "set") return left !== null && left !== undefined && String(left).trim() !== "";
		if (op === "not set") return left === null || left === undefined || String(left).trim() === "";

		if (op === "in") {
			const list = normalizeArrayValue(value).map((item) => item.toLowerCase());
			return list.includes(leftText);
		}

		if (op === "not in") {
			const list = normalizeArrayValue(value).map((item) => item.toLowerCase());
			return !list.includes(leftText);
		}

		if (op === "timespan") {
			const range = this.getTimespanRange(String(value || "").trim().toLowerCase());
			if (!range) return true;
			const leftDate = this.toIsoDate(String(left || "").slice(0, 10));
			if (!leftDate) return false;
			if (range.from && leftDate < range.from) return false;
			if (range.to && leftDate > range.to) return false;
			return true;
		}

		if (op === "between") {
			const vals = normalizeArrayValue(value);
			if (vals.length < 2) return true;
			if (isAmountField) {
				const lhs = Number(left || 0);
				const low = Number(vals[0]);
				const high = Number(vals[1]);
				if (!Number.isFinite(low) || !Number.isFinite(high)) return true;
				return lhs >= low && lhs <= high;
			}
			const leftDate = this.toIsoDate(String(left || "").slice(0, 10));
			const fromDate = this.toIsoDate(String(vals[0] || "").trim().slice(0, 10));
			const toDate = this.toIsoDate(String(vals[1] || "").trim().slice(0, 10));
			if (!leftDate) return false;
			if (fromDate && leftDate < fromDate) return false;
			if (toDate && leftDate > toDate) return false;
			return true;
		}

		if (isAmountField && [">", ">=", "<", "<=", "=", "!="].includes(op)) {
			const lhs = Number(left || 0);
			const rhs = Number(value);
			if (!Number.isFinite(rhs)) return true;
			if (op === ">") return lhs > rhs;
			if (op === ">=") return lhs >= rhs;
			if (op === "<") return lhs < rhs;
			if (op === "<=") return lhs <= rhs;
			if (op === "=") return lhs === rhs;
			if (op === "!=") return lhs !== rhs;
		}

		const rightText = String(value || "").toLowerCase();
		if (!rightText && op !== "=" && op !== "!=") return true;

		if (op === "=") return leftText === rightText;
		if (op === "!=") return leftText !== rightText;
		if (op === "like") {
			const pattern = rightText.replace(/%/g, "").trim();
			return !pattern || leftText.includes(pattern);
		}
		if (op === "not like") {
			const pattern = rightText.replace(/%/g, "").trim();
			return !pattern || !leftText.includes(pattern);
		}
		if (op === ">") return leftText > rightText;
		if (op === ">=") return leftText >= rightText;
		if (op === "<") return leftText < rightText;
		if (op === "<=") return leftText <= rightText;

		return true;
	}

	formatAge(value) {
		if (!value) return "-";
		try {
			const created = frappe.datetime ? frappe.datetime.str_to_obj(value) : new Date(value);
			if (!created) return "-";
			const diffMs = Date.now() - created.getTime();
			const days = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
			return `${days}d`;
		} catch (e) {
			return "-";
		}
	}

	formatCurrency(value) {
		const number = Number(value || 0);
		return `₹${number.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	}

	getStatusClass(status) {
		const map = {
			Draft: "cof-status-draft",
			"Waiting For Approval": "cof-status-waiting",
			Approved: "cof-status-approved",
			Rejected: "cof-status-rejected",
			"Order Created": "cof-status-order",
		};
		return map[status] || "cof-status-draft";
	}

	escapeAttr(value) {
		return String(value || "").replace(/&/g, "&amp;").replace(/\"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
	}

	getCustomerAvatarText(customerName) {
		const raw = String(customerName || "").trim();
		if (!raw || raw === "-") return "NA";

		const parts = raw
			.split(/\s+/)
			.map((part) => part.replace(/[^A-Za-z0-9]/g, ""))
			.filter(Boolean);

		if (!parts.length) return "NA";
		if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

		return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
	}

	injectSelectedRecordInDetail() {
		if (!this.selectedRecord) return;

		const record = this.detailRecord || this.selectedRecord;
		const customerName = record.customer || this.selectedRecord.party || "-";
		const avatarText = this.getCustomerAvatarText(customerName);

		this.$content.find(".subject-label").text(`Subject · ${record.name || this.selectedRecord.id}`);
		this.$content.find("#cofBreadcrumbId").text(record.name || this.selectedRecord.id || "—");
		this.$content.find(".customer-avatar").text(avatarText).attr("title", customerName);
		this.$content.find(".customer-name").text(customerName).attr("title", customerName);
		this.$content.find(".customer-sub").text(`Owner · ${record.owner || this.selectedRecord.owner}`);
		this.injectDetailMeta(record);
		this.injectDetailFinancials(record);
		this.injectItemsTable(record);
		this.injectCofMarginTable(record);
		this.injectCofPaymentTerms(record);

		const status = record.status || record.workflow_state || this.selectedRecord.status || "Draft";
		this.$content.find("#statusBadge").html(`<i class="ti ti-circle-dot"></i> ${status}`);
	}

	injectCofPaymentTerms(record) {
		const me = this;
		const schedule = Array.isArray(record.payment_schedule) ? record.payment_schedule : [];
		const $wrap = me.$content.find("#cofPayTermsWrap");
		if (!$wrap.length) return;

		const fmt = n => me.formatCurrency(n);
		const grandTotal = Number(record.grand_total || record.rounded_total || 0);

		const header = `
			<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
				<div style="font-size:15px;font-weight:700;color:#111827;">Payment Terms</div>
			</div>`;

		if (!schedule.length) {
			$wrap.html(header + `<div style="font-size:12px;color:#9ca3af;padding:8px 0;">No payment schedule on this Customer Order Form.</div>`);
			return;
		}

		const count = schedule.length;
		const total = schedule.reduce((s, p) => {
			const portion = Number(p.invoice_portion || 0);
			const amt = Number(p.payment_amount || 0) > 0 ? Number(p.payment_amount) : (grandTotal * portion / 100);
			return s + amt;
		}, 0);

		const lines = schedule.map(p => {
			const days = Number(p.credit_days || 0);
			const label = p.description || p.payment_term || "Milestone";
			const daysTxt = days > 0 ? ` (${days} days)` : "";
			return `<span style="color:#3b7ef8;font-weight:600;">${me.escapeAttr(label)}${daysTxt} · ${Number(p.invoice_portion || 0)}%</span>`;
		}).join(`<span style="color:#cbd5e1;"> / </span>`);

		$wrap.html(header + `
			<div style="background:#f8fafc;border-radius:10px;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;">
				<div style="min-width:0;">
					<div style="font-size:11px;font-weight:600;color:#9ca3af;text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px;">Payment Schedule</div>
					<div style="font-size:12px;white-space:normal;word-break:break-word;">${count} milestone${count !== 1 ? "s" : ""} · ${lines}</div>
				</div>
				<div style="text-align:right;flex-shrink:0;">
					<div style="font-size:22px;font-weight:700;color:#3b7ef8;">${fmt(total)}</div>
					<div style="font-size:11px;color:#9ca3af;">grand total, incl. tax</div>
				</div>
			</div>`);
	}


	_openCofConnectionsDropdown(btnEl, record) {
		const me = this;
		const closeDD = () => {
			$("#cofConnectionsDropdown").remove();
			$(document).off("click.cofConnDD");
			$(window).off("scroll.cofConnDD");
			$("#support-page-content").off("scroll.cofConnDD");
			if (me._closeCofConnOnScroll) {
				window.removeEventListener("scroll", me._closeCofConnOnScroll, true);
				me._closeCofConnOnScroll = null;
			}
		};

		closeDD();

		const items = [];
		if (record.quotation_id) {
			items.push({ route: "quote-list", name: record.quotation_id, icon: "ti-file-invoice", color: "#3b7ef8", label: "Quotation" });
		}

		const cofName = record.name || (me.selectedRecord && me.selectedRecord.id) || "";
		const rect = btnEl.getBoundingClientRect();

		const renderWithExtras = (extraItems) => {
			const allItems = items.concat(extraItems);
			me._paintCofConnectionsDropdown(rect, allItems);
		};

		if (!cofName) { renderWithExtras([]); return; }

		Promise.all([
			new Promise((resolve) => {
				frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Supplier Quotation",
						filters: { cof_id: cofName },
						fields: ["name"],
						limit_page_length: 50,
					},
					callback: (r) => resolve((r.message || []).map(row => row.name)),
					error: () => resolve([]),
				});
			}),
			new Promise((resolve) => {
				frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "ORC List",
						filters: { cof_id: cofName },
						fields: ["name"],
						limit_page_length: 50,
					},
					callback: (r) => resolve((r.message || []).map(row => row.name)),
					error: () => resolve([]),
				});
			}),
			new Promise((resolve) => {
				frappe.call({
					method: "frappe.client.get_list",
					args: {
						doctype: "Sales Order",
						filters: { cof_id: cofName },
						fields: ["name"],
						limit_page_length: 50,
					},
					callback: (r) => resolve((r.message || []).map(row => row.name)),
					error: () => resolve([]),
				});
			}),
		]).then(([sqNames, orcNames, soNames]) => {
			const extra = [];
			sqNames.forEach(n => extra.push({ route: "sq-list", name: n, icon: "ti-shopping-cart", color: "#d97706", label: "Supplier Quotation" }));
			orcNames.forEach(n => extra.push({ route: "orc-list", name: n, icon: "ti-receipt-2", color: "#7c3aed", label: "ORC" }));
			soNames.forEach(n => extra.push({ route: "Form|Sales Order", name: n, icon: "ti-clipboard-check", color: "#16a34a", label: "Sales Order" }));
			renderWithExtras(extra);
		});
	}

	_paintCofConnectionsDropdown(rect, items) {
		const me = this;
		const closeDD = () => {
			$("#cofConnectionsDropdown").remove();
			$(document).off("click.cofConnDD");
			$(window).off("scroll.cofConnDD");
			$("#support-page-content").off("scroll.cofConnDD");
			if (me._closeCofConnOnScroll) {
				window.removeEventListener("scroll", me._closeCofConnOnScroll, true);
				me._closeCofConnOnScroll = null;
			}
		};

		const inner = items.length
			? items.map(it => `
				<div class="cof-conn-item" data-route="${it.route}" data-name="${me.escapeAttr(it.name)}"
					style="display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;transition:background .12s;border-bottom:1px solid rgba(0,0,0,0.05);">
					<i class="ti ${it.icon}" style="color:${it.color};font-size:16px;flex-shrink:0;"></i>
					<div style="min-width:0;">
						<div style="font-size:12px;font-weight:600;color:#111827;white-space:nowrap;">${me.escapeAttr(it.name)}</div>
						<div style="font-size:10px;color:#9ca3af;">${it.label}</div>
					</div>
				</div>`).join("")
			: `<div style="padding:18px 16px;text-align:center;color:#9ca3af;font-size:12px;">No linked documents</div>`;

		const $dd = $(`
			<div id="cofConnectionsDropdown" style="position:fixed;top:${rect.bottom + 6}px;left:${rect.left}px;min-width:220px;max-width:300px;background:#fff;border:1px solid rgba(0,0,0,0.1);border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,0.15);z-index:9999;">
				${inner}
			</div>`);
		$("body").append($dd);

		const ddRect = $dd[0].getBoundingClientRect();
		if (ddRect.right > window.innerWidth - 8) {
			$dd.css({ left: "auto", right: (window.innerWidth - rect.right) + "px" });
		}

		$dd.on("mouseenter", ".cof-conn-item", function () { $(this).css("background", "#f1f5f9"); });
		$dd.on("mouseleave", ".cof-conn-item", function () { $(this).css("background", "transparent"); });
		$dd.on("click", ".cof-conn-item", function () {
			const route = $(this).data("route");
			const name = $(this).data("name");
			closeDD();
			if (route === "Form|Sales Order") {
				frappe.set_route("Form", "Sales Order", name);
			} else {
				frappe.set_route(route, name);
			}
		});

		setTimeout(() => {
			$(document).on("click.cofConnDD", (ev) => {
				if (!$(ev.target).closest("#cofConnectionsDropdown, #cofBtnConnections").length) {
					closeDD();
				}
			});
		}, 0);

		// close on scroll so it never stays floating detached when page scrolls
		const onScroll = (e) => {
			if (e && e.target && $(e.target).closest("#cofConnectionsDropdown").length) {
				return;
			}
			closeDD();
		};
		me._closeCofConnOnScroll = onScroll;
		window.addEventListener("scroll", onScroll, true);
		$(window).off("scroll.cofConnDD").on("scroll.cofConnDD", onScroll);
		$("#support-page-content").off("scroll.cofConnDD").on("scroll.cofConnDD", onScroll);
	}

	injectDetailMeta(record) {
		const firstNonEmpty = (...values) => {
			for (const value of values) {
				const text = String(value ?? "").trim();
				if (text) return text;
			}
			return "-";
		};

		const getUserDisplayName = (userId) => {
			const user = String(userId || "").trim();
			if (!user) return "";
			const ownerOption = (this.ownerOptions || []).find(
				(option) => String(option?.value || "").trim().toLowerCase() === user.toLowerCase()
			);
			if (ownerOption) {
				const label = String(ownerOption.label || "").trim();
				const suffix = ` (${user})`;
				if (label.endsWith(suffix)) return label.slice(0, -suffix.length).trim();
				return label;
			}
			return "";
		};

		const quotationId = firstNonEmpty(record.quotation_id);
		const salesperson = firstNonEmpty(
			record.sales_person_name,
			record.sales_person,
			getUserDisplayName(record.owner),
			getUserDisplayName(this.selectedRecord?.owner)
		);
		const poRefNo = firstNonEmpty(record.po_ref_number, record.customers_purchase_order, record.customer_purchase_order, record.po_ref_no);
		const poAttachmentUrl = String(record.custom_po_attachment || "").trim();

		const $cofPoAttachment = this.$content.find("#cofPoAttachment");
		if (poAttachmentUrl) {
			$cofPoAttachment.html(
				`<a href="${this.escapeAttr(poAttachmentUrl)}" target="_blank" style="color:#3b7ef8;display:inline-flex;align-items:center;justify-content:flex-end;">
					<i class="ti ti-paperclip" style="font-size:15px;"></i>
				</a>`
			).attr("title", "Open PO attachment");
		} else {
			$cofPoAttachment.text("-").attr("title", "");
		}

		this.$content.find("#cofQuotationId").text(quotationId).attr("title", quotationId);

		const $cofQuotationId = this.$content.find("#cofQuotationId");
		if (quotationId && quotationId !== "-") {
			$cofQuotationId
				.text(quotationId)
				.attr("title", quotationId)
				.css({ color: "#3b7ef8", fontWeight: "600", cursor: "pointer" })
				.off("click.cofQuoteLink")
				.on("click.cofQuoteLink", () => frappe.set_route("quote-list", quotationId));
		} else {
			$cofQuotationId.text(quotationId).attr("title", quotationId).css({ color: "", fontWeight: "", cursor: "" });
		}
		this.$content.find("#cofSalesperson").text(salesperson).attr("title", salesperson);
		this.$content.find("#cofPoRefNo").text(poRefNo).attr("title", poRefNo);
	}

	injectDetailFinancials(record) {
		const me = this;
		const toNumber = (value) => {
			const parsed = Number(value);
			return Number.isFinite(parsed) ? parsed : 0;
		};

		const pickFirstNumber = (source, keys) => {
			if (!source || !Array.isArray(keys)) return null;
			for (const key of keys) {
				if (!Object.prototype.hasOwnProperty.call(source, key)) continue;
				const raw = source[key];
				if (raw === null || raw === undefined || raw === "") continue;
				const parsed = Number(raw);
				if (Number.isFinite(parsed)) return parsed;
			}
			return null;
		};

		const items = Array.isArray(record?.items)
			? record.items
			: (Array.isArray(me.detailRecord?.items) ? me.detailRecord.items : []);

		let itemsSellingTotal = 0;
		let itemsBuyingTotal = 0;
		let itemsOrcTotal = 0;
		let itemsMarginTotal = 0;

		items.forEach((item) => {
			const qty = pickFirstNumber(item, ["qty", "stock_qty", "quantity", "stock_quantity", "ordered_qty"]) || 1;
			const sellingRate = pickFirstNumber(item, ["rate", "base_rate", "selling_rate", "price", "price_list_rate", "net_rate"]) || 0;
			let itemSell = pickFirstNumber(item, ["amount", "base_net_amount", "net_amount", "base_amount", "total_amount", "subtotal"]);
			if (itemSell === null || itemSell === undefined) {
				itemSell = sellingRate * qty;
			}

			const buyRate = pickFirstNumber(item, ["buying_rate", "cost_rate", "buying_price", "purchase_rate", "spq_rate"]) || 0;
			let itemBuy = pickFirstNumber(item, ["purchase_amount", "buying_amount", "buying_amt", "cost_amount", "total_cost", "amount_buying", "p_amount"]);
			if (itemBuy === null || itemBuy === undefined) {
				if (buyRate > 0) {
					itemBuy = buyRate * qty;
				}
			}

			const itemOrc = pickFirstNumber(item, ["orc_amount", "custom_orc_amount", "total_orc_amount"]) || 0;
			const itemMargin = pickFirstNumber(item, ["margin_amount", "gross_profit"]) || 0;

			if ((!itemBuy || itemBuy === 0) && itemMargin > 0 && itemSell > 0) {
				itemBuy = Math.max(0, itemSell - itemOrc - itemMargin);
			}

			itemsSellingTotal += toNumber(itemSell);
			itemsBuyingTotal += toNumber(itemBuy);
			itemsOrcTotal += toNumber(itemOrc);
			itemsMarginTotal += toNumber(itemMargin);
		});

		// Selling Amount: sum of item selling amounts, or record total fallback
		const sellingAmount = itemsSellingTotal > 0
			? itemsSellingTotal
			: (pickFirstNumber(record, [
				"total",
				"net_total",
				"base_total",
				"base_net_total",
				"rounded_total",
				"grand_total",
				"base_grand_total",
			]) ?? me.selectedRecord?.amount ?? 0);

		// Buying Amount: sum of item purchase/buying amounts, or record buying fallback
		const explicitBuying = pickFirstNumber(record, [
			"buying_amount",
			"buying_amt",
			"total_buying_amount",
			"purchase_amount",
			"total_purchase_amount",
			"cost_amount",
			"total_cost",
		]);
		let buyingAmount = itemsBuyingTotal > 0
			? itemsBuyingTotal
			: (explicitBuying !== null ? explicitBuying : 0);

		// ORC Amount: sum of item ORC amounts, or record orc fallback
		const explicitOrc = pickFirstNumber(record, ["orc_amount", "total_orc_amount", "custom_orc_amount"]);
		const orcAmount = itemsOrcTotal > 0
			? itemsOrcTotal
			: (explicitOrc !== null ? explicitOrc : 0);

		// Profit Amount: selling - (buying + orc) or sum of item margins
		let profitAmount = 0;
		if (sellingAmount > 0 && buyingAmount > 0) {
			profitAmount = sellingAmount - (buyingAmount + orcAmount);
		} else if (itemsMarginTotal > 0) {
			profitAmount = itemsMarginTotal;
		} else {
			const explicitProfit = pickFirstNumber(record, ["profit", "total_profit", "gross_profit", "margin_amount", "total_margin_amount"]);
			profitAmount = explicitProfit !== null ? explicitProfit : Math.max(0, sellingAmount - buyingAmount);
		}

		if (buyingAmount === 0 && profitAmount > 0 && sellingAmount > 0) {
			buyingAmount = Math.max(0, sellingAmount - profitAmount - orcAmount);
		}

		this.$content.find("#cofSellingAmt").text(this.formatCurrency(sellingAmount));
		this.$content.find("#cofBuyingAmt").text(this.formatCurrency(buyingAmount));
		this.$content.find("#cofOrcAmt").text(this.formatCurrency(orcAmount));

		const $profit = this.$content.find("#cofProfitAmt");
		$profit.text(this.formatCurrency(profitAmount));
		if (profitAmount < 0) {
			$profit.css("color", "#dc2626");
		} else {
			$profit.css("color", "#16a34a");
		}
	}

	getFirstItemValue(item, keys) {
		if (!item || typeof item !== "object") return 0;
		for (const key of keys) {
			if (!Object.prototype.hasOwnProperty.call(item, key)) continue;
			const value = Number(item[key]);
			if (Number.isFinite(value)) return value;
		}
		return 0;
	}

	formatItemNumber(value, digits = 0) {
		const number = Number(value || 0);
		if (!Number.isFinite(number)) return "0";
		return number.toLocaleString("en-IN", {
			minimumFractionDigits: digits,
			maximumFractionDigits: digits,
		});
	}

	injectItemsTable(record) {
		const me = this;
		const items = Array.isArray(record?.items) ? record.items : [];
		const $wrap = me.$content.find("#cofItemsTableBody");
		const getValue = (item, keys) => me.getFirstItemValue(item, keys);
		const getText = (item, keys) => {
			for (const k of keys) {
				if (Object.prototype.hasOwnProperty.call(item, k) && item[k]) return String(item[k]);
			}
			return "";
		};
		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		if (!items.length) {
			$wrap.html(`<div style="text-align:center;padding:32px;color:#9ca3af;font-size:12px;">
				<i class="ti ti-inbox" style="font-size:26px;display:block;margin-bottom:8px;"></i>No items on this Customer Order Form
			</div>`);
			this.$content.find("#cofItemsTotalQty").text("0");
			this.injectItemsTotalsSummary(record, [], getValue);
			return;
		}

		let cards = "";
		items.forEach((item, idx) => {
			const qty = getValue(item, ["qty", "stock_qty", "quantity", "stock_quantity", "ordered_qty"]) || 1;
			const sellingPrice = getValue(item, ["rate", "base_rate", "selling_rate", "price", "price_list_rate", "net_rate"]);
			let sellAmount = getValue(item, ["amount", "base_net_amount", "net_amount", "base_amount", "total_amount", "subtotal"]);
			if (!sellAmount && sellingPrice) sellAmount = sellingPrice * qty;

			const sqId = getText(item, ["supplier_quotation", "supplier_quotation_id", "sq_id", "spq_id"]);
			const purchaseRate = getValue(item, ["buying_rate", "cost_rate", "buying_price", "purchase_rate", "spq_rate"]);
			let purchaseAmount = getValue(item, ["purchase_amount", "buying_amount", "buying_amt", "cost_amount", "total_cost", "amount_buying", "p_amount"]);
			if (!purchaseAmount && purchaseRate) purchaseAmount = purchaseRate * qty;

			const orcId = getText(item, ["orc_id", "orc", "custom_orc_id"]);
			const orcAmount = getValue(item, ["orc_amount", "custom_orc_amount", "total_orc_amount"]);

			const itemMargin = getValue(item, ["margin_amount", "gross_profit"]);
			if (!purchaseAmount && itemMargin && sellAmount) {
				purchaseAmount = Math.max(0, sellAmount - orcAmount - itemMargin);
			}

			const margin = sellAmount - (purchaseAmount + orcAmount);
			const marginColor = margin >= 0 ? "#16a34a" : "#dc2626";
			const hasDesc = item.description && String(item.description).replace(/<[^>]*>/g, "").trim().length > 0;

			const brand = item.brand || item.item_brand || "";
			const typeLabel = { new: "New", renewal: "Renewal", additional: "Additional", "add-on": "Add-on", "monthly usage": "Monthly Usage" };
			const typeColor = { new: "#3b7ef8", renewal: "#16a34a", additional: "#d97706", "add-on": "#7c3aed", "monthly usage": "#0891b2" };
			const rstat = String(item.renewal_status || item.opportunity_type || "new");
			const tkey = rstat.toLowerCase();
			const renewId = (tkey === "renewal" || tkey === "additional") ? (item.renewal_id || "") : "";

			cards += `
<div class="ql-di-card" data-idx="${idx}">
	<div class="ql-ic-row1" style="flex-wrap:wrap;row-gap:8px;">
		<div class="ql-ic-num">${idx + 1}</div>
		<div class="ql-ic-item" style="cursor:default;flex:1 1 220px;">
			<div class="ql-ic-name">${me.escapeAttr(item.item_name || item.item_code || "—")}</div>
			<div class="ql-ic-sub">
				${item.item_code ? me.escapeAttr(item.item_code) : ""}${item.item_code && brand ? "  ·  " : ""}${brand ? me.escapeAttr(brand) : ""}${(item.item_code || brand) ? "  ·  " : ""}<span style="color:${typeColor[tkey] || "#3b7ef8"};font-weight:700;">${typeLabel[tkey] || me.escapeAttr(rstat)}</span>${renewId ? `<span class="ql-ic-renewid"><i class="ti ti-refresh"></i> ${me.escapeAttr(renewId)}</span>` : ""}
				${sqId ? `<span style="margin-left:8px;color:#9ca3af;">· SQ: ${me.escapeAttr(sqId)}</span>` : ""}
				${orcId ? `<span style="margin-left:8px;color:#9ca3af;">· ORC: ${me.escapeAttr(orcId)}</span>` : ""}
			</div>
		</div>
		<div class="ql-ic-field" style="width:52px;">
			<label class="ql-ic-label">Qty</label>
			<div class="ql-ic-roval" style="text-align:right;">${me.formatItemNumber(qty)}</div>
		</div>
		<div class="ql-ic-field" style="width:100px;">
			<label class="ql-ic-label">Rate (₹)</label>
			<div class="ql-ic-roval" style="text-align:right;">₹${fmtINR(sellingPrice)}</div>
		</div>
		<div class="ql-ic-field" style="width:110px;">
			<label class="ql-ic-label">Sell Amt</label>
			<div class="ql-ic-roval ql-ic-amt" style="text-align:right;">₹${fmtINR(sellAmount)}</div>
		</div>
		<div class="ql-ic-field" style="width:110px;">
			<label class="ql-ic-label">Buy Amt</label>
			<div class="ql-ic-roval" style="text-align:right;">₹${fmtINR(purchaseAmount)}</div>
		</div>
		<div class="ql-ic-field" style="width:90px;">
			<label class="ql-ic-label">ORC Amt</label>
			<div class="ql-ic-roval" style="text-align:right;">${orcId ? "₹" + fmtINR(orcAmount) : "—"}</div>
		</div>
		<div class="ql-ic-field" style="width:110px;">
			<label class="ql-ic-label">Margin</label>
			<div class="ql-ic-roval" style="text-align:right;font-weight:700;color:${marginColor};">₹${fmtINR(margin)}</div>
		</div>
		<div class="ql-ic-field" style="width:34px;align-items:center;">
			<label class="ql-ic-label">Desc</label>
			<button class="ql-di-desc-btn ql-ic-desc-btn ${hasDesc ? "has-desc" : ""}" data-idx="${idx}" type="button" title="View description"><i class="ti ${hasDesc ? "ti-file-check" : "ti-file-text"}"></i></button>
		</div>
	</div>
</div>`;
		});

		$wrap.html(cards);

		me.$content.off("click.cofDIDesc", "#cofItemsTableBody .ql-di-desc-btn, #cofItemsTableBody .ql-ic-desc-btn")
			.on("click.cofDIDesc", "#cofItemsTableBody .ql-di-desc-btn, #cofItemsTableBody .ql-ic-desc-btn", (e) => {
				e.stopPropagation();
				const idx = parseInt($(e.currentTarget).data("idx"));
				me.openDetailDescModal(idx);
			});

		const totalQty = items.reduce((s, it) => s + getValue(it, ["qty", "stock_qty", "quantity", "stock_quantity", "ordered_qty"]), 0);
		this.$content.find("#cofItemsTotalQty").text(this.formatItemNumber(totalQty));

		this.injectItemsTotalsSummary(record, items, getValue);
	}

	injectItemsTotalsSummary(record, items, getValue) {
		let totalSell = items.reduce((sum, item) => {
			const qty = getValue(item, ["qty", "stock_qty", "quantity", "stock_quantity", "ordered_qty"]) || 1;
			const rate = getValue(item, ["rate", "base_rate", "selling_rate", "price", "price_list_rate", "net_rate"]);
			const amt = getValue(item, ["amount", "base_net_amount", "net_amount", "base_amount", "total_amount", "subtotal"]);
			return sum + (amt || (rate * qty) || 0);
		}, 0);
		if (!totalSell) {
			totalSell = this.getFirstItemValue(record, ["total", "net_total", "base_total", "base_net_total", "grand_total"]);
		}
		const recordTaxAmount = this.getFirstItemValue(record, ["total_taxes", "total_tax", "tax_amount", "tax_total"]);
		const itemTaxTotal = items.reduce((sum, item) => sum + getValue(item, ["tax_amount", "tax"]), 0);
		const actualTaxAmount = recordTaxAmount || itemTaxTotal;

		const taxNameValues = Array.isArray(record?.taxes)
			? record.taxes.map((tax) => String(tax?.account_head || tax?.tax_type || tax?.description || "").toUpperCase())
			: [];
		const hasIGST = taxNameValues.some((value) => value.includes("IGST"));
		const hasCGST = taxNameValues.some((value) => value.includes("CGST"));
		const hasSGST = taxNameValues.some((value) => value.includes("SGST"));

		let taxAmount = 0;
		let taxTypeLabel = "0%";
		if (hasIGST) {
			taxAmount = totalSell * 0.18;
			taxTypeLabel = "IGST 18%";
		} else if (hasCGST && hasSGST) {
			taxAmount = totalSell * 0.18;
			taxTypeLabel = "CGST 9% + SGST 9%";
		}
		if (actualTaxAmount > 0) {
			taxAmount = actualTaxAmount;
		}

		const grandTotal = Number(record?.grand_total ?? (totalSell + taxAmount)) || totalSell + taxAmount;

		this.$content.find("#cofItemsSellAmt").text(`₹${this.formatItemNumber(totalSell, 2)}`);
		this.$content.find("#cofItemsTaxLabel").text(`Tax (${taxTypeLabel})`);
		this.$content.find("#cofItemsTax").text(`₹${this.formatItemNumber(taxAmount, 2)}`);
		this.$content.find("#cofItemsGrandTotal").text(this.formatCurrency(grandTotal));
	}

	openDetailDescModal(idx) {
		const me = this;
		const record = me.detailRecord || me.selectedRecord || {};
		const items = Array.isArray(record.items) ? record.items : [];
		const item = items[idx];
		if (!item) return;
		$("#qlDIDescOverlay, #cofDIDescOverlay").remove();
		const itemName = item.item_name || item.item_code || `Item ${idx + 1}`;

		const hasContent = item.description && String(item.description).replace(/<[^>]*>/g, "").trim().length > 0;
		let bodyHtml = "";
		if (hasContent) {
			const div = document.createElement("div");
			div.innerHTML = item.description;
			div.querySelectorAll("script, iframe, object, embed").forEach(el => el.remove());
			bodyHtml = `<div class="cof-desc-content" style="background:#f8fafc;border:1px solid rgba(0,0,0,0.06);border-radius:10px;padding:16px 18px;min-height:100px;word-break:break-word;font-size:13px;line-height:1.65;color:#334155;">${div.innerHTML}</div>`;
		} else {
			bodyHtml = `
			<div style="text-align:center;padding:44px 20px;color:#9ca3af;background:#f8fafc;border:1px dashed rgba(0,0,0,0.1);border-radius:10px;">
				<i class="ti ti-file-text" style="font-size:32px;display:block;margin-bottom:8px;opacity:0.45;"></i>
				<div style="font-size:13px;font-weight:500;">No description provided for this item</div>
			</div>`;
		}

		const $overlay = $(`
		<div id="cofDIDescOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9000;display:flex;align-items:center;justify-content:center;padding:20px;">
			<div style="background:#fff;border-radius:16px;width:100%;max-width:640px;max-height:85vh;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
				<div style="padding:16px 20px 12px;border-bottom:1px solid rgba(0,0,0,0.08);display:flex;align-items:center;justify-content:space-between;">
					<div>
						<div style="font-size:15px;font-weight:700;color:#111827;display:flex;align-items:center;gap:8px;"><i class="ti ti-align-left" style="color:#3b7ef8;"></i> Description</div>
						<div style="font-size:11px;color:#9ca3af;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:560px;">${me.escapeAttr(itemName)}</div>
					</div>
					<button id="cofDIDescClose" style="width:28px;height:28px;border-radius:50%;border:1px solid rgba(0,0,0,0.1);background:transparent;color:#9ca3af;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;transition:all .15s;"><i class="ti ti-x"></i></button>
				</div>
				<div style="flex:1;overflow-y:auto;padding:18px 20px;">
					${bodyHtml}
				</div>
				<div style="padding:12px 20px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
					<button id="cofDIDescOk" style="padding:7px 20px;border-radius:6px;border:1px solid rgba(0,0,0,0.12);background:#fff;font-size:13px;font-weight:600;cursor:pointer;color:#374151;transition:all .15s;">Close</button>
				</div>
			</div>
		</div>`);
		$("body").append($overlay);

		const close = () => $overlay.remove();
		$overlay.on("click", "#cofDIDescClose, #cofDIDescOk", close);
		$overlay.on("click", (e) => { if ($(e.target).is($overlay)) close(); });
	}

	openCofDetailDescView(idx, item) {
		this.openDetailDescModal(idx);
	}

	openDetailDescEdit(idx) {
		this.openDetailDescModal(idx);
	}

	setPageTitle() {
		if (this.view === "list") {
			document.title = "Customer Order Forms";
			this.page.set_title("Customer Order Forms");
			if (this.page && this.page.clear_secondary_action) {
				this.page.clear_secondary_action();
			}
			return;
		}

		const customerName = this.$content.find(".customer-name").text().trim();
		const title = customerName ? `COF Detail — ${customerName}` : "COF Detail";
		document.title = title;
		this.page.set_title(title);
		if (this.page && this.page.clear_secondary_action) {
			this.page.clear_secondary_action();
		}
	}


	injectCofMarginTable(record) {
		const me = this;
		const items = Array.isArray(record?.items) ? record.items : [];
		const $wrap = me.$content.find("#cofMarginTableWrap");
		if (!$wrap.length) return;

		const getValue = (item, keys) => me.getFirstItemValue(item, keys);
		const fmtINR = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

		const header = `<div style="font-size:15px;font-weight:700;color:#111827;margin-bottom:12px;">Margin Summary</div>`;

		if (!items.length) {
			$wrap.html(header + `<div style="font-size:12px;color:#9ca3af;padding:8px 0;">No items to summarize.</div>`);
			return;
		}

		let totSell = 0, totBuy = 0, totOrc = 0, totMargin = 0;
		const rows = items.map((item, idx) => {
			const qty = getValue(item, ["qty", "stock_qty", "quantity", "stock_quantity", "ordered_qty"]) || 1;
			const sellingPrice = getValue(item, ["rate", "base_rate", "selling_rate", "price", "price_list_rate", "net_rate"]);
			let sellAmount = getValue(item, ["amount", "base_net_amount", "net_amount", "base_amount", "total_amount", "subtotal"]);
			if (!sellAmount && sellingPrice) sellAmount = sellingPrice * qty;

			const purchaseRate = getValue(item, ["buying_rate", "cost_rate", "buying_price", "purchase_rate", "spq_rate"]);
			let purchaseAmount = getValue(item, ["purchase_amount", "buying_amount", "buying_amt", "cost_amount", "total_cost", "amount_buying", "p_amount"]);
			if (!purchaseAmount && purchaseRate) purchaseAmount = purchaseRate * qty;

			const orcAmount = getValue(item, ["orc_amount", "custom_orc_amount", "total_orc_amount"]);
			const itemMargin = getValue(item, ["margin_amount", "gross_profit"]);
			if (!purchaseAmount && itemMargin && sellAmount) {
				purchaseAmount = Math.max(0, sellAmount - orcAmount - itemMargin);
			}

			const margin = sellAmount - (purchaseAmount + orcAmount);

			totSell += sellAmount; totBuy += purchaseAmount; totOrc += orcAmount; totMargin += margin;

			return `<tr style="border-bottom:1px solid rgba(0,0,0,0.06);">
				<td style="padding:9px 10px;font-size:12px;color:#111827;">${idx + 1}</td>
				<td style="padding:9px 10px;font-size:12px;color:#374151;">${me.escapeAttr(item.item_name || item.item_code || "—")}</td>
				<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">₹${fmtINR(sellAmount)}</td>
				<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">₹${fmtINR(purchaseAmount)}</td>
				<td style="padding:9px 10px;font-size:12px;text-align:right;color:#374151;">₹${fmtINR(orcAmount)}</td>
				<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:600;color:${margin >= 0 ? "#16a34a" : "#dc2626"};">₹${fmtINR(margin)}</td>
			</tr>`;
		}).join("");

		$wrap.html(header + `
			<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;overflow:hidden;">
				<table style="width:100%;border-collapse:collapse;table-layout:fixed;">
					<colgroup>
						<col style="width:36px;">
						<col>
						<col style="width:130px;">
						<col style="width:130px;">
						<col style="width:110px;">
						<col style="width:130px;">
					</colgroup>
					<thead><tr style="background:#f8fafc;">
						<th style="padding:9px 10px;text-align:left;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">#</th>
						<th style="padding:9px 10px;text-align:left;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Item</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Selling Amt</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Purchase Amt</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">ORC Amt</th>
						<th style="padding:9px 10px;text-align:right;font-size:11px;color:#6b7280;border-bottom:1px solid rgba(0,0,0,0.08);">Margin</th>
					</tr></thead>
					<tbody>${rows}</tbody>
					<tfoot><tr style="background:#f8fafc;">
						<td colspan="2" style="padding:9px 10px;font-size:12px;font-weight:700;color:#111827;">Total</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#111827;">₹${fmtINR(totSell)}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#111827;">₹${fmtINR(totBuy)}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:#111827;">₹${fmtINR(totOrc)}</td>
						<td style="padding:9px 10px;font-size:12px;text-align:right;font-weight:700;color:${totMargin >= 0 ? "#16a34a" : "#dc2626"};">₹${fmtINR(totMargin)}</td>
					</tr></tfoot>
				</table>
			</div>`);
	}

	bindActivityFilters() {
		const me = this;
		const $tabs = this.$content.find("#actTabs");
		const $filter = this.$content.find("#actFilter");
		const $actHeader = $tabs.closest(".card");

		const paintTabs = () => {
			$actHeader.find(".act-tab").each(function () {
				const isActive = $(this).data("tab") === me.activeTab;
				$(this).toggleClass("active", isActive).css({
					color: isActive ? "#3b7ef8" : "#9ca3af",
					borderBottom: "2px solid transparent",
					boxShadow: isActive ? "inset 0 -2px 0 #3b7ef8" : "none",
					fontWeight: (this.dataset.tab === "activity") ? "700" : (isActive ? "600" : "600"),
				});
			});
		};

		$actHeader.off("click.cofTab", ".act-tab").on("click.cofTab", ".act-tab", (e) => {
			const tab = String($(e.currentTarget).data("tab") || "notes");
			me.activeTab = tab;
			paintTabs();
			me.applyFilter();
		});

		$filter.off("click.cof", ".act-filter").on("click.cof", ".act-filter", (e) => {
			const $f = $(e.currentTarget);
			$filter.find(".act-filter").css({ background: "#f1f5f9", color: "#6b7280", border: "1px solid rgba(0,0,0,0.08)" });
			$f.css({ background: "rgba(59,126,248,0.1)", color: "#3b7ef8", border: "1px solid rgba(59,126,248,0.2)" });
			me.activeFilter = String($f.data("filter") || "all");
			me.applyFilter();
		});

		paintTabs();

		$filter.find(".act-filter").css({ background: "#f1f5f9", color: "#6b7280", border: "1px solid rgba(0,0,0,0.08)" });
		$filter.find(`.act-filter[data-filter="${me.activeFilter}"]`)
			.css({ background: "rgba(59,126,248,0.1)", color: "#3b7ef8", border: "1px solid rgba(59,126,248,0.2)" });

		this.applyFilter();
	}

	bindEnhancedActions() {
		this.$content.off("click.coflistActions");

		this.$content.on("click.coflistActions", ".ql-back-btn", (e) => {
			e.preventDefault();
			frappe.set_route("cof-list");
		});

		this.$content.on("click.coflistActions", "[data-action='toggle-workflow']", (event) => {
			event.stopPropagation();
			const $dropdown = this.$content.find("#wfDropdown");
			const isOpen = $dropdown.hasClass("open");
			$dropdown.removeClass("open");
			if (isOpen) return;

			const rect = event.currentTarget.getBoundingClientRect();
			$dropdown.css({
				position: "fixed",
				top: (rect.bottom + 6) + "px",
				left: rect.left + "px",
				right: "auto",
				zIndex: 9999,
			}).addClass("open");

			// keep within viewport
			const ddRect = $dropdown[0].getBoundingClientRect();
			if (ddRect.right > window.innerWidth - 8) {
				$dropdown.css({ left: "auto", right: (window.innerWidth - rect.right) + "px" });
			}
			if (ddRect.bottom > window.innerHeight - 8) {
				$dropdown.css({ top: (rect.top - ddRect.height - 6) + "px" });
			}
		});

		this.$content.on("click.coflistActions", "#cofBtnConnections", (event) => {
			event.stopPropagation();
			const me = this;
			if ($("#cofConnectionsDropdown").length) {
				$("#cofConnectionsDropdown").remove();
				$(document).off("click.cofConnDD");
				if (me._closeCofConnOnScroll) {
					window.removeEventListener("scroll", me._closeCofConnOnScroll, true);
					me._closeCofConnOnScroll = null;
				}
				$(window).off("scroll.cofConnDD");
				$("#support-page-content").off("scroll.cofConnDD");
				return;
			}
			const record = this.detailRecord || this.selectedRecord;
			if (!record) return;
			this._openCofConnectionsDropdown(event.currentTarget, record);
		});

		$(document).off("click.cofWf").on("click.cofWf", (ev) => {
			if (!$(ev.target).closest("#wfDropdown, [data-action='toggle-workflow']").length) {
				this.$content.find("#wfDropdown").removeClass("open");
			}
		});

		this.$content.on("click.coflistActions", "[data-action='save-note']", () => {
			window.saveNote();
		});

		this.$content.on("click.coflistActions", "[data-action='save-comment']", () => {
			window.saveComment();
		});

		this.$content.on("click.coflistActions", "[data-action='save-call']", () => this.saveCofCall());
		this.$content.on("click.coflistActions", "[data-action='save-appointment']", () => this.saveCofAppointment());
		this.$content.on("click.coflistActions", "[data-action='save-task']", () => this.saveCofTask());

		this.$content.on("click.coflistActions", "[data-close-tab]", (event) => {
			const tab = String($(event.currentTarget).data("closeTab") || "");
			if (tab) window.closeInput(tab);
		});

		this.$content.on("click.coflistActions", ".mention-item[data-email]", (event) => {
			const email = String($(event.currentTarget).data("email") || "");
			const name = String($(event.currentTarget).data("name") || "");
			if (email && name) window.insertMention(email, name);
		});

		this.$content.on("click.coflistActions", "#cofBtnCreateSO", () => {
			this.createSalesOrderFromCof();
		});

		this.$content.on("input.coflistActions", "#commentText", (event) => {
			window.handleMention(event.currentTarget);
		});

		this.$content.on("click.coflistActions", "[data-toggle-input]", (event) => {
			const tab = String($(event.currentTarget).data("toggleInput") || "");
			if (tab) window.toggleInput(tab);
		});

		window.toggleInput = (tab) => {
			const cfg = this.tabConfig[tab];
			if (!cfg || !cfg.inputId) return;
			const $el = this.$content.find(`#${cfg.inputId}`);
			const isOpen = $el.is(":visible");
			this.closeAllInputs();
			if (!isOpen) {
				$el.removeClass("hidden").show();
				const first = $el.find("textarea,input").get(0);
				if (first) first.focus();

				const record = this.detailRecord || this.selectedRecord;
				const custName = record?.customer || record?.customer_name || this.selectedRecord?.party || "";

				if (tab === "calls") {
					const today = new Date().toISOString().split("T")[0];
					const now = new Date().toTimeString().slice(0, 5);
					if (!this.$content.find("#callStartDate").val()) this.$content.find("#callStartDate").val(today);
					if (!this.$content.find("#callStartTime").val()) this.$content.find("#callStartTime").val(now);
					if (!this.$content.find("#callEndDate").val()) this.$content.find("#callEndDate").val(today);
					this.$content.find("#callRelatedTo").val(custName);
					this.$content.find("#callSalesTeam").val(frappe.session.user_fullname || frappe.session.user || "");
				}
				if (tab === "appointments") {
					const record = this.detailRecord || this.selectedRecord || {};
					const custName = record.customer || record.customer_name || record.party_name || this.selectedRecord?.party || "";
					this.$content.find("#apptCustomerName").val(custName);

					const now = new Date();
					now.setHours(now.getHours() + 1, 0, 0, 0);
					const pad = n => String(n).padStart(2, "0");
					const dt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:00`;
					if (!this.$content.find("#apptScheduledTime").val()) this.$content.find("#apptScheduledTime").val(dt);

					// Determine email and phone from contact_list / record
					const contacts = (Array.isArray(record.contact_list) ? record.contact_list : [])
						.concat(Array.isArray(this.cofContacts) ? this.cofContacts : []);
					const pocContact = contacts.find(c => c.poc === 1 || c.poc === "1") || contacts[0];

					let custEmail = (pocContact?.email_id || pocContact?.email || record.contact_email || "").trim();
					let custPhone = (pocContact?.mobile_no || pocContact?.phone || record.contact_mobile || "").trim();

					if (custEmail && !this.$content.find("#apptCustomerEmail").val()) {
						this.$content.find("#apptCustomerEmail").val(custEmail);
					}
					if (custPhone && !this.$content.find("#apptCustomerPhone").val()) {
						this.$content.find("#apptCustomerPhone").val(custPhone);
					}

					// Fallback: if still missing email or phone, query Contact document by contact_person
					if ((!custEmail || !custPhone) && record.contact_person) {
						frappe.call({
							method: "frappe.client.get_value",
							args: {
								doctype: "Contact",
								filters: { name: record.contact_person },
								fieldname: ["email_id", "mobile_no", "phone"]
							},
							callback: (r) => {
								const c = r.message || {};
								if (!this.$content.find("#apptCustomerEmail").val() && c.email_id) {
									this.$content.find("#apptCustomerEmail").val(c.email_id);
								}
								const ph = c.mobile_no || c.phone;
								if (!this.$content.find("#apptCustomerPhone").val() && ph) {
									this.$content.find("#apptCustomerPhone").val(ph);
								}
							}
						});
					}

					this._apptSelectedParticipants = this._apptSelectedParticipants || [];
					this.bindUserPicker("apptParticipantsSearch", "apptParticipantsDropdown", "apptParticipantsSummary", this._apptSelectedParticipants, "No participants selected");
				}
				if (tab === "tasks") {
					this._taskSelectedUsers = this._taskSelectedUsers || [];
					this.bindUserPicker("taskAssignSearch", "taskAssignDropdown", "taskAssignSummary", this._taskSelectedUsers, "No users assigned");
				}


			}


		};

		window.closeInput = (tab) => {
			const cfg = this.tabConfig[tab];
			if (!cfg || !cfg.inputId) return;
			this.$content.find(`#${cfg.inputId}`).addClass("hidden").hide();
		};

		window.saveNote = () => {
			const me = this;
			const record = me.detailRecord || me.selectedRecord;
			const $note = me.$content.find("#noteText");
			const txt = ($note.val() || "").trim();
			const txtHtml = txt.replace(/\n/g, "<br>");
			if (!txt) return;
			frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "CRM Note",
						note: txtHtml,
						added_by: frappe.session.user,
						added_on: frappe.datetime.now_datetime(),
						parenttype: "Customer Order Form",
						parentfield: "notes",
						parent: record?.name || "",
					}
				},
				callback: (r) => {
					if (r.message) {
						me.detailActivities.unshift({
							id: r.message.name, title: txt, rawNote: txtHtml, type: "Note", tab: "notes",
							owner: frappe.session.user, created: "Just now",
							status: "completed", meta: ""
						});
						me.injectDetailActivities();
						frappe.show_alert({ message: "Note saved!", indicator: "green" });
					}
					$note.val("");
					me.$content.find("#inputNotes").addClass("hidden").hide();
					me.applyFilter();
				},
				error: () => frappe.show_alert({ message: "Failed to save note.", indicator: "red" }),
			});
		};

		window.saveComment = () => {
			const me = this;
			const record = me.detailRecord || me.selectedRecord;
			const $comment = me.$content.find("#commentText");
			const txt = ($comment.val() || "").trim();
			if (!txt) return;
			const mentionMap = me._mentionMap || {};
			let html = frappe.utils.escape_html ? frappe.utils.escape_html(txt) : txt;
			Object.keys(mentionMap).forEach(nameKey => {
				const email = mentionMap[nameKey];
				const span = `<span class="mention" data-id="${email}" data-value="${frappe.utils.escape_html(nameKey)}" data-denotation-char="@">@${frappe.utils.escape_html(nameKey)}</span>`;
				html = html.split("@" + nameKey).join(span);
			});

			frappe.call({
				method: "frappe.desk.form.utils.add_comment",
				args: {
					reference_doctype: "Customer Order Form",
					reference_name: record?.name || "",
					content: html,
					comment_email: frappe.session.user,
					comment_by: frappe.session.user_fullname || frappe.session.user,
				},
				callback: (r) => {
					if (r.message) {
						me.detailActivities.unshift({
							id: r.message.name,
							title: me._htmlToText ? me._htmlToText(html) : txt,
							rawComment: html,
							type: "Comment", tab: "comments",
							owner: frappe.session.user, created: "Just now", status: "completed", meta: ""
						});
						me.injectDetailActivities();
						frappe.show_alert({ message: "Comment posted!", indicator: "green" });
					}
					$comment.val("");
					me._mentionMap = {};
					me.$content.find("#mentionDropdown").addClass("hidden").hide();
					window.closeInput("comments");
					me.applyFilter();
				},
				error: () => frappe.show_alert({ message: "Failed to post comment.", indicator: "red" }),
			});
		};

		window.handleMention = (el) => {
			const me = this;
			if (!me._mentionMap) me._mentionMap = {};
			const $dd = me.$content.find("#mentionDropdown");
			const before = (el.value || "").slice(0, el.selectionStart);
			const m = before.match(/@([^\s@]*)$/);
			if (!m) { $dd.addClass("hidden").hide(); return; }
			const q = (m[1] || "").toLowerCase();

			const paint = (list) => {
				if (!list.length) { $dd.addClass("hidden").hide(); return; }
				$dd.html(list.slice(0, 8).map(u => `
        <div class="mention-item" data-email="${me.escapeAttr(u.email)}" data-name="${me.escapeAttr(u.label)}" style="padding:8px 12px;cursor:pointer;font-size:13px;color:#111827;">
            ${me.escapeAttr(u.email)}
        </div>
    `).join("")).removeClass("hidden").show();
			};
			const filterAndPaint = () => {
				const users = me._mentionUsers || [];
				const filtered = q ? users.filter(u => u.label.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) : users;
				paint(filtered);
			};

			if (me._mentionUsers) { filterAndPaint(); }
			else {
				frappe.call({
					method: "frappe.client.get_list",
					args: { doctype: "User", filters: { enabled: 1, user_type: "System User" }, fields: ["name", "full_name"], limit_page_length: 0, order_by: "full_name asc" },
					callback: (r) => {
						me._mentionUsers = (r.message || []).filter(u => u.name && !["Administrator", "Guest"].includes(u.name)).map(u => ({ email: u.name, label: u.full_name || u.name }));
						filterAndPaint();
					},
				});
			}
		};

		window.insertMention = (email, name) => {
			const me = this;
			const $ta = me.$content.find("#commentText");
			if (!email || !name) return;
			const val = String($ta.val() || "");
			const caret = $ta[0].selectionStart;
			const before = val.slice(0, caret).replace(/@([^\s@]*)$/, "@" + name + " ");
			const after = val.slice(caret);
			$ta.val(before + after);
			if (!me._mentionMap) me._mentionMap = {};
			me._mentionMap[name] = email;
			me.$content.find("#mentionDropdown").addClass("hidden").hide();
			$ta.trigger("focus");
		};

		$(document)
			.off("click.coflist")
			.on("click.coflist", (e) => {
				const wfWrap = this.$content.find("#wfWrap").get(0);
				if (!wfWrap || !wfWrap.contains(e.target)) {
					this.$content.find("#wfDropdown").removeClass("open");
				}
				const mentionDropdown = this.$content.find("#mentionDropdown").get(0);
				if ((!mentionDropdown || !mentionDropdown.contains(e.target)) && e.target.id !== "commentText") {
					this.$content.find("#mentionDropdown").addClass("hidden").hide();
				}
			});
	}

	closeAllInputs() {
		this.$content.find(".act-input-area").addClass("hidden").hide();
	}

	renderBottomBtn() {
		const cfg = this.tabConfig[this.activeTab];
		const $bottom = this.$content.find("#actBottom");
		if (!cfg || !cfg.label) {
			$bottom.empty();
			return;
		}
		$bottom.html(
			`<button class="add-btn" type="button" data-toggle-input="${this.activeTab}"><i class="ti ${cfg.icon}"></i> ${cfg.label}</button>`
		);
	}


	saveCofCall() {
		const me = this;
		const record = me.detailRecord || me.selectedRecord;
		const $btn = me.$content.find("[data-action='save-call']");
		if ($btn.prop("disabled")) return;

		const subject = me.$content.find("#callSubject").val().trim();
		if (!subject) { frappe.show_alert({ message: "Subject is required.", indicator: "orange" }); return; }

		$btn.prop("disabled", true);

		frappe.call({
			method: "frappe.client.insert",
			args: {
				doc: {
					doctype: "Call List",
					custom_date: new Date().toISOString().split("T")[0],
					subject: subject,
					start_date: me.$content.find("#callStartDate").val().trim(),
					start_timing: me.$content.find("#callStartTime").val().trim(),
					end_date: me.$content.find("#callEndDate").val().trim(),
					end_timing: me.$content.find("#callEndTime").val().trim(),
					related_to: "Customer",
					name1: me.$content.find("#callRelatedTo").val().trim(),
					status: me.$content.find("#callStatus").val() || "Scheduled",
					description: me.$content.find("#callDescription").val().trim(),
					reference: "Customer Order Form",
					reference_to: record?.name || "",
				}
			},
			callback: (r) => {
				if (r.message) {
					const status = me.$content.find("#callStatus").val() || "Scheduled";
					const startDate = me.$content.find("#callStartDate").val().trim();
					const startTime = me.$content.find("#callStartTime").val().trim();
					me.detailActivities.unshift({
						id: r.message.name, title: subject, type: "Call", tab: "calls",
						owner: frappe.session.user, created: "Just now",
						status: (status === "Scheduled" ? "scheduled" : "completed"),
						meta: startDate ? `${startDate}${startTime ? " " + startTime : ""}` : "",
					});
					me.injectDetailActivities();
					frappe.show_alert({ message: "Call logged!", indicator: "green" });
				}
				me.$content.find("#callSubject,#callStartDate,#callStartTime,#callEndDate,#callEndTime,#callDescription").val("");
				me.$content.find("#callStatus").val("Scheduled");
				me.$content.find("#inputCalls").addClass("hidden").hide();
				$btn.prop("disabled", false);
				me.applyFilter();
			},
			error: () => {
				$btn.prop("disabled", false);
				frappe.show_alert({ message: "Failed to log call.", indicator: "red" });
			},
		});
	}

	saveCofAppointment() {
		const me = this;
		const record = me.detailRecord || me.selectedRecord;
		const subject = me.$content.find("#apptSubject").val().trim();
		const scheduledTime = me.$content.find("#apptScheduledTime").val().trim();
		if (!subject) { frappe.show_alert({ message: "Subject is required.", indicator: "orange" }); return; }
		if (!scheduledTime) { frappe.show_alert({ message: "Scheduled time is required.", indicator: "orange" }); return; }

		frappe.call({
			method: "frappe.client.insert",
			args: {
				doc: {
					doctype: "Appointment",
					appointment_with: "Customer",
					party: me.$content.find("#apptCustomerName").val().trim(),
					subject: subject,
					customer_name: me.$content.find("#apptCustomerName").val().trim(),
					customer_phone_number: me.$content.find("#apptCustomerPhone").val().trim(),
					customer_email: me.$content.find("#apptCustomerEmail").val().trim(),
					customer_details: me.$content.find("#apptDetails").val().trim(),
					scheduled_time: scheduledTime.replace("T", " "),
					reference: "Customer Order Form",
					reference_to: record?.name || "",
					custom_participants: (me._apptSelectedParticipants || []).map(u => ({ user: u })),
				}
			},
			callback: (r) => {
				if (r.message) {
					const displayTime = new Date(scheduledTime).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
					me.detailActivities.unshift({
						id: r.message.name, title: subject, type: "Appointment", tab: "appointments",
						owner: frappe.session.user, created: "Just now", status: "scheduled", meta: displayTime,
					});
					me.injectDetailActivities();
					frappe.show_alert({ message: "Appointment scheduled!", indicator: "green" });
				}
				me.$content.find("#apptSubject,#apptScheduledTime,#apptCustomerPhone,#apptCustomerEmail,#apptDetails").val("");
				me.$content.find("#inputAppointments").addClass("hidden").hide();
				me._apptSelectedParticipants = [];
				me.applyFilter();
			},
			error: () => frappe.show_alert({ message: "Failed to schedule appointment.", indicator: "red" }),
		});
	}

	saveCofTask() {
		const me = this;
		const record = me.detailRecord || me.selectedRecord;
		const subject = me.$content.find("#taskSubject").val().trim();
		if (!subject) { frappe.show_alert({ message: "Subject is required.", indicator: "orange" }); return; }
		const priority = me.$content.find("#taskPriority").val() || "Medium";
		const endRaw = me.$content.find("#taskEndDate").val();
		const endVal = endRaw ? endRaw.replace("T", " ") + ":00" : "";
		const desc = me.$content.find("#taskDescription").val().trim();

		frappe.call({
			method: "frappe.client.insert",
			args: {
				doc: {
					doctype: "Task", subject, priority,
					exp_end_date: endVal, description: desc,
					reference: "Customer Order Form", reference_to: record?.name || "",
					status: "Open",
					custom_users: (me._taskSelectedUsers || []).map(u => ({ user: u })),
				}
			},
			callback: (r) => {
				if (r.message) {
					const today = frappe.datetime.get_today();
					const endDay = endVal ? endVal.slice(0, 10) : "";
					me.detailActivities.unshift({
						id: r.message.name, title: subject, type: "Task", tab: "tasks",
						owner: frappe.session.user, created: "Just now",
						status: (endDay && endDay >= today) ? "scheduled" : "completed",
						meta: [priority, endVal ? me.formatDate(endVal) : ""].filter(Boolean).join(" · "),
					});
					me.injectDetailActivities();
					frappe.show_alert({ message: "Task created!", indicator: "green" });
				}
				me.$content.find("#taskSubject,#taskEndDate,#taskDescription").val("");
				me.$content.find("#inputTasks").addClass("hidden").hide();
				me._taskSelectedUsers = [];
				me.applyFilter();
			},
			error: () => frappe.show_alert({ message: "Failed to create task.", indicator: "red" }),
		});
	}


	createSalesOrderFromCof() {
		const me = this;
		const record = me.detailRecord || me.selectedRecord;
		if (!record || !record.name) {
			frappe.show_alert({ message: "COF record not loaded.", indicator: "red" });
			return;
		}

		const items = Array.isArray(record.items) ? record.items : [];
		if (!items.length) {
			frappe.msgprint("This COF has no items to create a Sales Order from.");
			return;
		}

		frappe.confirm(
			`Create a Sales Order from ${frappe.utils.escape_html(record.name)}?`,
			() => {
				const today = frappe.datetime.get_today();

				const soItems = items.map(it => ({
					item_code: it.item_code || "",
					item_name: it.item_name || it.item_code || "",
					description: it.description || it.item_name || it.item_code || "",
					qty: Number(it.qty || 0),
					uom: it.uom || "Nos",
					conversion_factor: 1,
					rate: Number(it.rate || 0),
					amount: Number(it.amount || (Number(it.qty || 0) * Number(it.rate || 0))),
					delivery_date: today,
				}));

				const taxRows = Array.isArray(record.taxes) ? record.taxes.map(t => ({
					charge_type: t.charge_type,
					account_head: t.account_head,
					description: t.description,
					rate: t.rate,
					cost_center: t.cost_center,
					included_in_print_rate: t.included_in_print_rate,
				})) : [];

				const paymentSchedule = Array.isArray(record.payment_schedule) ? record.payment_schedule.map(p => ({
					description: p.description,
					due_date: p.due_date,
					invoice_portion: p.invoice_portion,
					payment_amount: p.payment_amount,
				})) : [];

				const doc = {
					doctype: "Sales Order",
					customer: record.customer || "",
					customer_name: record.customer_name || "",
					company: record.company_name || record.company || "",
					order_type: "Sales",
					transaction_date: today,
					delivery_date: today,
					cof_id: record.name,
					quotation_id: record.quotation_id || "",
					customer_address: record.customer_address || "",
					shipping_address_name: record.shipping_address_name || "",
					contact_person: record.contact_person || "",
					contact_email: record.contact_email || "",
					po_no: record.po_ref_number || record.customers_purchase_order || "",
					tax_category: record.tax_category || "",
					taxes_and_charges: record.taxes_and_charges || "",
					taxes: taxRows,
					payment_terms_template: record.payment_terms_template || "",
					payment_schedule: paymentSchedule,
					items: soItems,
				};

				const $btn = me.$content.find("#cofBtnCreateSO");
				$btn.prop("disabled", true).html('<i class="ti ti-loader"></i> Creating…');

				frappe.call({
					method: "frappe.client.insert",
					args: { doc },
					callback: (r) => {
						$btn.prop("disabled", false).html('<i class="ti ti-shopping-cart"></i> Create Sales Order');
						if (r.message) {
							frappe.show_alert({ message: `Sales Order ${r.message.name} created!`, indicator: "green" });
							frappe.set_route("Form", "Sales Order", r.message.name);
						}
					},
					error: () => {
						$btn.prop("disabled", false).html('<i class="ti ti-shopping-cart"></i> Create Sales Order');
						frappe.show_alert({ message: "Failed to create Sales Order.", indicator: "red" });
					},
				});
			}
		);
	}

	applyFilter() {
		if (!this.activeFilter) this.activeFilter = "scheduled";
		const isAttach = this.activeTab === "attachments";
		const isActivity = this.activeTab === "activity";

		this.$content.find("#activityList").toggle(!isAttach);
		this.$content.find("#attachmentsPanel").toggleClass("hidden", !isAttach).toggle(isAttach);
		this.$content.find("#actFilter").toggle(isActivity || this.activeTab === "calls" || this.activeTab === "appointments" || this.activeTab === "tasks");
		this.$content.find("#actBottom").toggle(!isAttach);

		if (!isAttach) {
			this.$content.find("#activityList .act-item").each((_, item) => {
				const $item = $(item);
				const tabOk = isActivity || $item.data("tab") === this.activeTab;
				const isNoteOrComment = (this.activeTab === "notes" || this.activeTab === "comments");
				const filtOk = isNoteOrComment || this.activeFilter === "all" || $item.data("status") === this.activeFilter;
				$item.css("display", tabOk && filtOk ? "flex" : "none");
			});
		}

		this.closeAllInputs();
		this.renderBottomBtn();
	}

	renderWorkflow() {
		const record = this.detailRecord || this.selectedRecord;
		const status = record?.workflow_state || record?.status || this.selectedRecord?.status || "Draft";

		// Map status to stage index
		const statusToStageMap = {
			"Draft": 0,
			"Waiting For Approval": 1,
			"Approved": 2,
			"Rejected": 3,
			"Pending Client Input": 4,
			"Waiting For Payment": 5,
			"Pending Sales Order": 6,
			"Pending Purchase Order": 7,
			"Pending Inward Material": 8,
			"Pending Customer Invoice": 9,
			"Closed": 10,
			"Duplicate": 11,
		};

		this.currentStage = Object.prototype.hasOwnProperty.call(statusToStageMap, status) ? statusToStageMap[status] : 0;
		const stage = this.wfStages[this.currentStage];

		const $dot = this.$content.find("#wfDot");
		const $stageLabel = this.$content.find("#wfStageLabel");
		const $statusBadge = this.$content.find("#statusBadge");
		const $actions = this.$content.find("#wfActions");

		$dot.css("background", stage.dot);
		$stageLabel.text(stage.label);
		$statusBadge
			.html(`<i class="ti ti-circle-dot"></i> ${status}`)
			.css({
				background: `${stage.dot}1a`,
				color: stage.dot,
				border: `1px solid ${stage.dot}33`,
			});

		$actions.empty();
		if (!stage.actions.length) {
			$actions.html('<div style="padding:10px;font-size:12px;color:#9ca3af;text-align:center;">No further actions</div>');
			return;
		}

		const userRoles = frappe.user_roles || [];
		const isSystemManager = userRoles.includes("System Manager") || frappe.session.user === "Administrator";
		const isCofApproval = userRoles.includes("COF Approval");
		const isAccountsUser = userRoles.includes("Accounts User");

		// Stage-specific role requirements (System Manager can always act as override):
		// Stage 0 (Draft)              → COF Approval
		// Stage 1 (Waiting For Approval) → System Manager only
		// Stage 2+ (Approved onward)    → Accounts User
		let isAuthorized;
		if (this.currentStage === 0) {
			isAuthorized = isSystemManager || isCofApproval;
		} else if (this.currentStage === 1) {
			isAuthorized = isSystemManager;
		} else {
			isAuthorized = isSystemManager || isAccountsUser;
		}

		if (!isAuthorized) {
			const neededRoleMap = { 0: "COF Approval", 1: "System Manager" };
			const neededRole = neededRoleMap[this.currentStage] || "Accounts User";
			$actions.html(`<div style="padding:12px;font-size:12px;color:#9ca3af;text-align:center;"><i class="ti ti-lock" style="margin-right:5px;"></i>Only ${neededRole} can change status</div>`);
			return;
		}

		stage.actions.forEach((action) => {
			const $item = $(
				`<div class="wf-action-item">
            <div class="wf-icon" style="background:${action.bg};color:${action.color};"><i class="ti ${action.icon}"></i></div>
            <div><div>${action.label}</div><div class="wf-desc">${action.desc}</div></div>
        </div>`
			);
			$item.on("click", () => {
				const me = this;
				const record = me.detailRecord || me.selectedRecord;
				if (!record || !record.name || !action.action) return;

				$item.css({ opacity: 0.5, pointerEvents: "none" });

				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: {
						doc: record,
						action: action.action,
					},
					callback: () => {
						// re-fetch the full, latest doc so status/workflow_state/everything else is accurate
						frappe.call({
							method: "frappe.client.get",
							args: { doctype: "Customer Order Form", name: record.name },
							callback: (r2) => {
								const updatedDoc = r2.message;
								if (!updatedDoc) return;
								const newState = updatedDoc.workflow_state || updatedDoc.status;
								if (me.detailRecord) me.detailRecord = updatedDoc;
								if (me.selectedRecord) me.selectedRecord.status = newState;
								me.currentStage = action.next;
								me.renderWorkflow();
								me.$content.find("#wfDropdown").removeClass("open");
								frappe.show_alert({ message: `Status updated to ${newState}`, indicator: "green" });
							},
						});
					},
					error: () => {
						$item.css({ opacity: 1, pointerEvents: "auto" });
						frappe.show_alert({ message: "Failed to apply workflow action. Check the action name matches your Workflow exactly.", indicator: "red" });
					},
				});
			});
			$actions.append($item);
		});
	}
}


// ═══════════════════════════════════════════════════════════
//  COF NEW-FORM TEMPLATE
// ═══════════════════════════════════════════════════════════
frappe.cof_list_page_template = {
	newForm: `
	<div class="ql-page">
		<div class="page-wrap">

			<ol class="breadcrumb" style="background:transparent;padding:0;margin-bottom:16px;">
				<li class="breadcrumb-item"><a href="javascript:void(0)">CRM</a></li>
				<li class="breadcrumb-item" style="padding-left:5px;"><a href="javascript:void(0)" class="ql-back-btn">Customer Order Forms</a></li>
				<li class="breadcrumb-item" style="padding-left:5px;">New COF</li>
			</ol>

			<!-- Source banner -->
			<div style="background:linear-gradient(135deg,#3b7ef8 0%,#2563eb 100%);border-radius:12px;padding:14px 18px;color:#fff;margin-bottom:18px;display:flex;align-items:center;gap:16px;">
				<i class="ti ti-file-import" style="font-size:22px;"></i>
				<div>
					<div style="font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;opacity:.8;">Creating COF from Quotation</div>
					<div style="font-size:15px;font-weight:700;margin-top:2px;"><span id="cofWizQuote">—</span> · <span id="cofWizCustomer">—</span></div>
				</div>
			</div>

			<!-- Progress -->
			<div style="margin-bottom:20px;">
				<div style="height:4px;background:rgba(0,0,0,0.08);border-radius:2px;overflow:hidden;">
					<div id="cofProgressFill" style="height:100%;width:16.66%;background:#3b7ef8;border-radius:2px;transition:width 0.4s ease;"></div>
				</div>
			</div>

			<!-- Stepper -->
			<div style="display:flex;align-items:flex-start;margin-bottom:28px;">
				<div class="ql-step active" data-step="1" style="display:flex;flex-direction:column;align-items:center;flex:1;cursor:pointer;"><div class="ql-step-circle">1</div><div class="ql-step-label">Info</div></div>
				<div class="ql-step" data-step="2" style="display:flex;flex-direction:column;align-items:center;flex:1;cursor:pointer;"><div class="ql-step-circle">2</div><div class="ql-step-label">Contacts</div></div>
				<div class="ql-step" data-step="3" style="display:flex;flex-direction:column;align-items:center;flex:1;cursor:pointer;"><div class="ql-step-circle">3</div><div class="ql-step-label">Address</div></div>
				<div class="ql-step" data-step="4" style="display:flex;flex-direction:column;align-items:center;flex:1;cursor:pointer;"><div class="ql-step-circle">4</div><div class="ql-step-label">Items</div></div>
				<div class="ql-step" data-step="5" style="display:flex;flex-direction:column;align-items:center;flex:1;cursor:pointer;"><div class="ql-step-circle">5</div><div class="ql-step-label">Taxes</div></div>
				<div class="ql-step" data-step="6" style="display:flex;flex-direction:column;align-items:center;flex:1;cursor:pointer;"><div class="ql-step-circle">6</div><div class="ql-step-label">Payment</div></div>
				<div class="ql-step" data-step="7" style="display:flex;flex-direction:column;align-items:center;flex:1;cursor:pointer;"><div class="ql-step-circle">7</div><div class="ql-step-label">Review</div></div>
			</div>

			<!-- STEP 1: INFO -->
			<div class="ql-wiz-panel active" id="cofPanel1">
				<div class="card">
					<div class="card-title">Order Information</div>
					<div class="card-subtitle">Enter the PO details. Customer info carries over from the quotation.</div>

					<div class="ql-field" style="margin-bottom:16px;">
						<label class="ql-field-label">Subject</label>
						<input class="ql-field-input" id="cofFSubject" placeholder="Subject" style="height:42px;">
					</div>

					<div class="ql-wiz-grid" style="margin-bottom:16px;">
						<div class="ql-field">
							<label class="ql-field-label">PO Ref No <span class="ql-req">*</span></label>
							<input class="ql-field-input" id="cofFPoRef" placeholder="Customer PO reference">
						</div>
						<div class="ql-field">
							<label class="ql-field-label">Priority</label>
							<select class="ql-field-input" id="cofFPriority">
								<option value="">Select priority…</option>
								<option>Normal [10 Days]</option>
								<option>Medium [1 Week]</option>
								<option>High [3-4 Days]</option>
								<option>Same Day [Today]</option>
								<option>Offer Priority</option>
								<option>Back to Back [4-6 Weeks]</option>
							</select>
						</div>
					</div>

					<div class="ql-field">
						<label class="ql-field-label">PO Attachment <span class="ql-req">*</span></label>
						<div id="cofPoUploadZone" style="border:2px dashed rgba(0,0,0,0.14);border-radius:12px;padding:22px;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;background:#f7f8fa;text-align:center;">
							<i class="ti ti-cloud-upload" style="font-size:28px;color:#9ca3af;"></i>
							<p style="font-size:13px;color:#6b7280;font-weight:500;margin:0;">Click to upload PO copy</p>
							<span style="font-size:11px;color:#9ca3af;">PDF, image, or document</span>
						</div>
						<div id="cofPoFileWrap" style="display:none;margin-top:10px;align-items:center;gap:10px;padding:8px 12px;background:#fff;border:1px solid rgba(0,0,0,0.08);border-radius:8px;">
							<i class="ti ti-file-check" style="font-size:18px;color:#16a34a;"></i>
							<span id="cofPoFileName" style="flex:1;font-size:12px;font-weight:500;color:#111827;"></span>
							<i class="ti ti-x" id="cofPoFileRemove" style="font-size:14px;color:#9ca3af;cursor:pointer;"></i>
						</div>
					</div>
				</div>
				<div class="ql-wiz-footer">
					<button class="btn ql-back-btn" type="button"><i class="ti ti-arrow-left"></i> Cancel</button>
					<button class="btn btn-primary" data-wiz-next="2" type="button">Next: Contacts <i class="ti ti-arrow-right"></i></button>
				</div>
			</div>

			<!-- STEP 2: CONTACTS -->
			<div class="ql-wiz-panel" id="cofPanel2">
				<div class="card">
					<div class="card-title">Contacts</div>
					<div class="card-subtitle">Carried over from the quotation.</div>
					<div id="cofContactsList" style="display:flex;flex-direction:column;gap:10px;margin-top:12px;"></div>
				</div>
				<div class="ql-wiz-footer">
					<button class="btn" data-wiz-back="1" type="button"><i class="ti ti-arrow-left"></i> Back</button>
					<button class="btn btn-primary" data-wiz-next="3" type="button">Next: Address <i class="ti ti-arrow-right"></i></button>
				</div>
			</div>

			<!-- STEP 3: ADDRESS -->
			<div class="ql-wiz-panel" id="cofPanel3">
				<div class="card">
					<div class="card-title">Address</div>
					<div class="card-subtitle">Carried over from the quotation.</div>
					<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:12px;">
						<div><label class="ql-field-label" style="display:block;margin-bottom:8px;">Billing Address</label><div id="cofBillingCard"></div></div>
						<div><label class="ql-field-label" style="display:block;margin-bottom:8px;">Shipping Address</label><div id="cofShippingCard"></div></div>
						<div style="grid-column:1/-1;"><label class="ql-field-label" style="display:block;margin-bottom:8px;">Company Address</label><div id="cofCompanyCard"></div></div>
					</div>
				</div>
				<div class="ql-wiz-footer">
					<button class="btn" data-wiz-back="2" type="button"><i class="ti ti-arrow-left"></i> Back</button>
					<button class="btn btn-primary" data-wiz-next="4" type="button">Next: Items <i class="ti ti-arrow-right"></i></button>
				</div>
			</div>

			<!-- STEP 4: ITEMS -->
			<div class="ql-wiz-panel" id="cofPanel4">
				<div class="card">
					<div class="card-title">Items</div>
					<div class="card-subtitle">Carried over from the quotation.</div>
					<div style="border:1px solid rgba(0,0,0,0.08);border-radius:10px;background:#f8fafc;margin-top:12px;">
						<div id="cofItemsBody" style="max-height:420px;overflow-y:auto;padding:10px;display:flex;flex-direction:column;gap:8px;"></div>
					</div>
					<div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid rgba(0,0,0,0.08);">
						<div style="display:flex;align-items:center;gap:12px;"><span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#9ca3af;">Total Qty</span><span id="cofItemsQty" style="font-size:18px;font-weight:700;color:#111827;">0</span></div>
						<div style="text-align:right;"><div style="font-size:11px;font-weight:600;text-transform:uppercase;color:#9ca3af;margin-bottom:3px;">Total</div><div id="cofItemsGrand" style="font-size:20px;font-weight:700;color:#3b7ef8;">₹ 0.00</div></div>
					</div>
				</div>
				<div class="ql-wiz-footer">
					<button class="btn" data-wiz-back="3" type="button"><i class="ti ti-arrow-left"></i> Back</button>
					<button class="btn btn-primary" data-wiz-next="5" type="button">Next: Taxes <i class="ti ti-arrow-right"></i></button>
				</div>
			</div>

			<!-- STEP 5: TAXES -->
			<div class="ql-wiz-panel" id="cofPanel5">
				<div class="card">
					<div class="card-title">Taxes &amp; Charges</div>
					<div class="card-subtitle">Carried over from the quotation. The template determines GST rates.</div>
					<!-- Two columns: Tax Category | Taxes & Charges Template -->
					<div class="ql-wiz-grid" style="margin-top:8px;">
						<div class="ql-field">
							<label class="ql-field-label">Tax Category</label>
							<input class="ql-field-input" id="cofTaxCategory" placeholder="Tax Category" readonly style="background:#f8fafc;color:#6b7280;cursor:default;">
						</div>
						<div class="ql-field">
							<label class="ql-field-label">Taxes &amp; Charges Template</label>
							<div class="ql-link-wrap">
								<input class="ql-field-input" id="cofTaxTemplate" placeholder="Tax Template" readonly style="background:#f8fafc;color:#6b7280;cursor:default;padding-right:34px;">
								<i class="ti ti-percentage ql-link-icon"></i>
							</div>
						</div>
					</div>
					<div id="cofTaxesBody"></div>
				</div>
				<div class="ql-wiz-footer">
					<button class="btn" data-wiz-back="4" type="button"><i class="ti ti-arrow-left"></i> Back</button>
					<button class="btn btn-primary" data-wiz-next="6" type="button">Next: Payment &amp; Terms <i class="ti ti-arrow-right"></i></button>
				</div>
			</div>

			<!-- STEP 6: PAYMENT & TERMS -->
			<div class="ql-wiz-panel" id="cofPanel6">
				<div class="card">
					<div class="card-title">Payment &amp; Terms</div>
					<div class="card-subtitle">Carried over from the quotation (read-only).</div>
					<div style="margin-top:10px;font-size:12px;color:#6b7280;">Payment terms: <span id="cofPayTermsName">—</span> · T&amp;C: <span id="cofTcName">—</span></div>
					<div id="cofTermsContent" style="margin-top:14px;font-size:12px;color:#374151;line-height:1.6;border:1px solid rgba(0,0,0,0.08);border-radius:10px;padding:12px 14px;background:#f8fafc;max-height:200px;overflow-y:auto;display:none;"></div>
					<div id="cofRevPaymentSchedule" style="margin-top:16px;"></div>
					<div id="cofRevMarginTable" style="margin-top:16px;"></div>
				</div>
				<div class="ql-wiz-footer">
					<button class="btn" data-wiz-back="5" type="button"><i class="ti ti-arrow-left"></i> Back</button>
					<button class="btn btn-primary" data-wiz-next="7" type="button">Review &amp; Submit <i class="ti ti-arrow-right"></i></button>
				</div>
			</div>

			<!-- STEP 7: REVIEW -->
			<div class="ql-wiz-panel" id="cofPanel7">
				<div id="cofReviewContainer"></div>
			</div>

		</div>
	</div>`,
};
