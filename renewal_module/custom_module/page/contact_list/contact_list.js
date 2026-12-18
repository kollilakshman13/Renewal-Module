frappe.pages['contact-list'].on_page_load = function (wrapper) {
	//localStorage.removeItem('tickets_page_length');
	new contactlistpage(wrapper);
};

frappe.pages['contact-list'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "contact-list");
	ensureContactListAssets();
	bindContactListModalCloseHandlers();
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

function ensureContactListAssets() {
	if (!document.querySelector('link[data-contact-list-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-contact-list-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-contact-list-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-contact-list-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let contactListModalCloseHandlersBound = false;

function bindContactListModalCloseHandlers() {
	if (contactListModalCloseHandlersBound) return;
	contactListModalCloseHandlersBound = true;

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
		.off("click.contactListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.contactListModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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



class contactlistpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: 'Contact List',
			single_column: true
		});
		this.pageSize = 20;
		this.search_txt = '';
		this.filter_type = 'All';
		this.active_filters = { contact_id: '', full_name: '', company_name: '', status: '' };
		this.saved_filters = [];
		this.all_contacts = [];
		this.active_contact = null;
		this.contactEmails = [];
		this.contactPhones = [];
		this.editing = false;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			this.$content = $content;

			$content.empty().append(frappe.render_template("contact_list", {}));
			this.setActiveSidebar();
			this.init_page_events($content);
			this.load_filters();
			this.handle_route();
		};

		waitForContent();
	}

	handle_route() {
		const route = frappe.get_route() || [];
		if (!route.length || route[0] !== "contact-list") {
			this.show_list_view();
			return;
		}

		if (route.length === 1) {
			this.show_list_view();
			return;
		}

		if (route[1] === "new") {
			this.show_new_view();
			return;
		}

		this.show_detail_view(route[1]);
	}

	setPageTitle(title) {
		document.title = title;
		if (this.page && typeof this.page.set_title === "function") {
			this.page.set_title(title);
		}
	}

	async show_list_view() {
		this.setPageTitle('Contact List');
		this.showView('list');
		this.closeWiz();
		this.restore_filters();
		await this.load_contacts({ reset: true });
	}

	show_new_view() {
		this.setPageTitle('New Contact');
		this.showView('new');
		this.openWiz();
	}

	show_detail_view(contact_name) {
		const self = this;
		self.setPageTitle(contact_name);
		self.showView('detail');
		self.closeWiz();
		frappe.call({
			method: "renewal_module.custom_module.page.contact_list.contact_list.get_contact_details",
			args: { contact_name: contact_name },
			callback: (r) => {
				if (r.message) {
					self.render_detail(r.message);
					self.showView('detail');
				} else {
					frappe.set_route('contact-list');
				}
			}
		});
	}

	load_filters() {
		// Filters are now handled inline via text inputs and status select in the controls-wrapper.
		// Restore any URL-based filters on load.
		this.restore_filters();
	}

	restore_filters() {
		const param = new URLSearchParams(window.location.search);

		const contact_id = param.get("contact_id") || "";
		const full_name = param.get("full_name") || "";
		const company_name = param.get("company_name") || "";
		const status = param.get("status") || "";
		const filtersParam = param.get("filters") || "";

		if (filtersParam) {
			try {
				const decoded = decodeURIComponent(filtersParam);
				const parsed = JSON.parse(decoded);
				if (Array.isArray(parsed)) {
					this.saved_filters = parsed;
				}
			} catch (e) {
				try {
					const parsed = JSON.parse(filtersParam);
					if (Array.isArray(parsed)) {
						this.saved_filters = parsed;
					}
				} catch (err) {
					console.warn("Error parsing filters from URL:", err);
				}
			}
		}

		this.active_filters = { contact_id, full_name, company_name, status };

		const idInput = document.getElementById('filter-contact-id');
		if (idInput) idInput.value = contact_id;

		const nameInput = document.getElementById('filter-full-name');
		if (nameInput) nameInput.value = full_name;

		const compInput = document.getElementById('filter-company');
		if (compInput) compInput.value = company_name;

		const statSelect = document.getElementById('filter-status');
		if (statSelect) {
			statSelect.value = status;
			this.syncPlaceholder(statSelect);
		}

		const $filterBtn = $('#open-filters');
		if ($filterBtn.length) {
			const count = this.saved_filters ? this.saved_filters.length : 0;
			$filterBtn.find('.button-label').text(count > 0 ? `Filter (${count})` : 'Filter');
		}
	}

	update_url_filters() {
		try {
			const url = new URL(window.location.href);

			const contact_id = document.getElementById('filter-contact-id')?.value || "";
			const full_name = document.getElementById('filter-full-name')?.value || "";
			const company_name = document.getElementById('filter-company')?.value || "";
			const status = document.getElementById('filter-status')?.value || "";

			contact_id ? url.searchParams.set("contact_id", contact_id) : url.searchParams.delete("contact_id");
			full_name ? url.searchParams.set("full_name", full_name) : url.searchParams.delete("full_name");
			company_name ? url.searchParams.set("company_name", company_name) : url.searchParams.delete("company_name");
			status ? url.searchParams.set("status", status) : url.searchParams.delete("status");

			if (this.saved_filters && this.saved_filters.length > 0) {
				url.searchParams.set("filters", JSON.stringify(this.saved_filters));
			} else {
				url.searchParams.delete("filters");
			}

			window.history.replaceState({}, "", url.toString());
		} catch (err) {
			console.error("update_url_filters error:", err);
		}
	}

	render_skeleton() {
		const container = document.getElementById('ct-list-body');
		if (!container) return;
		container.replaceChildren();

		const fragment = document.createDocumentFragment();
		for (let i = 0; i < 6; i++) {
			const row = document.createElement('div');
			row.className = 'ct-trow ct-skeleton-row';
			row.style.pointerEvents = 'none';

			const personDiv = document.createElement('div');
			personDiv.className = 'ct-person';
			personDiv.innerHTML = `
				<div class="ct-av ct-skeleton-pulse" style="background:var(--ct-line, #e2e8f0); width:36px; height:36px; border-radius:50%;"></div>
				<div class="ct-person-details" style="display:flex; flex-direction:column; gap:6px;">
					<div class="ct-skeleton-bar" style="width:110px; height:13px;"></div>
					<div class="ct-skeleton-bar" style="width:70px; height:10px;"></div>
				</div>
			`;

			const emailCell = document.createElement('div');
			emailCell.className = 'ct-cell c-mail m';
			emailCell.innerHTML = '<div class="ct-skeleton-bar" style="width:140px; height:12px;"></div>';

			const phoneCell = document.createElement('div');
			phoneCell.className = 'ct-cell c-phone m';
			phoneCell.innerHTML = '<div class="ct-skeleton-bar" style="width:95px; height:12px;"></div>';

			const linkedCell = document.createElement('div');
			linkedCell.innerHTML = '<div class="ct-skeleton-bar" style="width:110px; height:22px; border-radius:12px;"></div>';

			const statusCell = document.createElement('div');
			statusCell.className = 'ct-cell c-status';
			statusCell.innerHTML = '<div class="ct-skeleton-bar" style="width:55px; height:20px; border-radius:12px;"></div>';

			row.appendChild(personDiv);
			row.appendChild(emailCell);
			row.appendChild(phoneCell);
			row.appendChild(linkedCell);
			row.appendChild(statusCell);

			fragment.appendChild(row);
		}
		container.appendChild(fragment);
	}

	load_contacts({ reset = false } = {}) {
		if (reset) {
			this.all_contacts = [];
			this.render_skeleton();
		}

		this.active_filters.contact_id = document.getElementById('filter-contact-id')?.value || "";
		this.active_filters.full_name = document.getElementById('filter-full-name')?.value || "";
		this.active_filters.company_name = document.getElementById('filter-company')?.value || "";
		this.active_filters.status = document.getElementById('filter-status')?.value || "";

		this.update_url_filters();

		frappe.call({
			method: "renewal_module.custom_module.page.contact_list.contact_list.get_contact_list",
			args: {
				start: this.all_contacts.length,
				page_length: this.pageSize,
				contact_id: this.active_filters.contact_id,
				full_name: this.active_filters.full_name,
				company_name: this.active_filters.company_name,
				status: this.active_filters.status,
				filters: JSON.stringify(this.saved_filters || [])
			},
			callback: (r) => {
				if (r.message) {
					const { contacts = [], total = 0, stats = null } = r.message;
					if (reset) {
						this.all_contacts = contacts;
					} else {
						this.all_contacts = this.all_contacts.concat(contacts);
					}
					this.render_list(this.all_contacts);
					if (stats) {
						this.render_stats(stats);
					}

					// Update visible and total counts in list paging area
					const visibleCountSpan = document.getElementById('visible-count');
					const totalCountSpan = document.getElementById('total-count');
					if (visibleCountSpan) visibleCountSpan.textContent = this.all_contacts.length;
					if (totalCountSpan) totalCountSpan.textContent = total;

					// Show/hide the Load More button
					const $loadMore = document.querySelector('.btn-more');
					if ($loadMore) {
						$loadMore.style.display = total > this.all_contacts.length ? '' : 'none';
					}
				}
			}
		});
	}

	get_avatar_color(s) {
		const MONO = ["#3b7ef8", "#8b5cf6", "#0ea5e9", "#f59e0b", "#10b981", "#ec4899", "#7b54d4", "#d8533c"];
		let h = 2166136261;
		for (const c of (s || "")) {
			h ^= c.charCodeAt(0);
			h = Math.imul(h, 16777619);
		}
		return MONO[(h >>> 0) % MONO.length];
	}

	render_list(contacts) {
		const container = document.getElementById('ct-list-body');
		if (!container) return;
		container.replaceChildren();

		if (!contacts || contacts.length === 0) {
			const emptyRow = document.createElement('div');
			emptyRow.className = 'ct-trow';
			emptyRow.style.cssText = 'grid-column:1/-1;justify-content:center;color:var(--ct-ink-faint);';
			emptyRow.textContent = 'No contacts found.';
			container.appendChild(emptyRow);
			return;
		}

		contacts.forEach(c => {
			const row = document.createElement('div');
			row.className = 'ct-trow';
			row.setAttribute('data-id', c.name);

			const personDiv = document.createElement('div');
			personDiv.className = 'ct-person';

			const avDiv = document.createElement('div');
			avDiv.className = 'ct-av';
			const initials = ((c.first_name || '')[0] || '') + ((c.last_name || '')[0] || '');
			avDiv.textContent = initials.toUpperCase() || '?';
			if (c.image) {
				const img = document.createElement('img');
				img.src = c.image;
				img.className = 'img-fluid rounded-circle';
				img.style.width = '100%';
				img.style.height = '100%';
				img.style.objectFit = 'cover';
				avDiv.replaceChildren(img);
			} else {
				avDiv.style.background = this.get_avatar_color(c.full_name);
			}

			const detailsDiv = document.createElement('div');
			detailsDiv.className = 'ct-person-details';
			const nmDiv = document.createElement('div');
			nmDiv.className = 'ct-nm';
			nmDiv.textContent = c.full_name;

			const dsDiv = document.createElement('div');
			dsDiv.className = 'ct-ds';
			const dsText = [c.designation].filter(Boolean).join(' · ');
			dsDiv.textContent = dsText || '—';

			detailsDiv.appendChild(nmDiv);
			detailsDiv.appendChild(dsDiv);
			personDiv.appendChild(avDiv);
			personDiv.appendChild(detailsDiv);

			const emailCell = document.createElement('div');
			emailCell.className = 'ct-cell c-mail m';
			emailCell.textContent = c.email_id || '—';

			const phoneCell = document.createElement('div');
			phoneCell.className = 'ct-cell c-phone m';
			phoneCell.textContent = c.mobile_no || c.phone || '—';

			const linkedCell = document.createElement('div');
			if (c.links && c.links.length > 0) {
				const linkSpan = document.createElement('span');
				const isSupplier = c.links[0].link_doctype === 'Supplier';
				linkSpan.className = isSupplier ? 'ct-link-badge ct-badge-supplier' : 'ct-link-badge';

				const icon = document.createElement('i');
				if (c.links[0].link_doctype === 'Customer') {
					icon.className = 'ti ti-building';
				} else if (isSupplier) {
					icon.className = 'ti ti-truck-delivery';
				} else {
					icon.className = 'ti ti-link';
				}

				const nameSpan = document.createElement('span');
				nameSpan.textContent = c.links[0].link_name;

				linkSpan.appendChild(icon);
				linkSpan.appendChild(nameSpan);
				linkedCell.appendChild(linkSpan);
			} else {
				const badge = document.createElement('span');
				badge.className = 'ct-badge-unlinked';
				badge.textContent = 'Unlinked';
				linkedCell.appendChild(badge);
			}

			const statusCell = document.createElement('div');
			statusCell.className = 'ct-cell c-status';
			const statusBadge = document.createElement('span');
			const statusVal = c.status || 'Open';
			statusBadge.textContent = statusVal;

			const normalizedStatus = String(statusVal).trim().toLowerCase();
			let badgeClass = 'bg-secondary';
			if (normalizedStatus === 'open') {
				badgeClass = 'bg-success';
			} else if (normalizedStatus === 'replied') {
				badgeClass = 'bg-info';
			} else if (normalizedStatus === 'passive') {
				badgeClass = 'bg-warning text-dark';
			}
			statusBadge.className = `badge ${badgeClass} rounded-pill px-2.5 py-1 fw-medium`;
			statusCell.appendChild(statusBadge);

			row.appendChild(personDiv);
			row.appendChild(emailCell);
			row.appendChild(phoneCell);
			row.appendChild(linkedCell);
			row.appendChild(statusCell);

			row.addEventListener('click', () => {
				frappe.set_route('contact-list', c.name);
			});

			container.appendChild(row);
		});
	}

	render_stats(stats) {
		if (!stats) return;
		document.getElementById('stat-total').textContent = stats.total_contacts || 0;
		document.getElementById('stat-primary').textContent = stats.primary_contacts || 0;
		document.getElementById('stat-linked').textContent = stats.linked_accounts || 0;

		const monthStat = document.getElementById('stat-month');
		monthStat.replaceChildren();
		monthStat.textContent = stats.added_this_month || 0;
		const small = document.createElement('small');
		small.textContent = ' contacts';
		monthStat.appendChild(small);
	}

	render_detail(d) {
		this.active_contact = d;
		if (d && (d.full_name || d.name)) {
			this.setPageTitle(d.full_name || d.name);
		}

		const av = document.getElementById('det-av');
		av.replaceChildren();
		const initials = ((d.first_name || '')[0] || '') + ((d.last_name || '')[0] || '');
		av.textContent = initials.toUpperCase() || '?';
		if (d.image) {
			const img = document.createElement('img');
			img.src = d.image;
			img.className = 'img-fluid rounded-circle';
			img.style.width = '100%';
			img.style.height = '100%';
			img.style.objectFit = 'cover';
			av.replaceChildren(img);
		} else {
			av.style.background = this.get_avatar_color(d.full_name);
		}

		const nameContainer = document.getElementById('det-name');
		nameContainer.innerHTML = this.ed(d.full_name || '—', 'full_name');

		const roleWrap = document.getElementById('det-role-wrap');
		roleWrap.replaceChildren();
		const descSpan = document.createElement('span');
		descSpan.textContent = [d.designation, d.company_name].filter(Boolean).join(', ') || '—';
		roleWrap.appendChild(descSpan);

		if (d.is_primary_contact) {
			const badge = document.createElement('span');
			badge.className = 'ct-badge-primary';
			const star = document.createElement('i');
			star.className = 'ti ti-star-filled';
			star.style.fontSize = '11px';
			badge.appendChild(star);
			badge.appendChild(document.createTextNode(' Primary'));
			roleWrap.appendChild(badge);
		}

		const methodsContainer = document.getElementById('det-methods');
		methodsContainer.replaceChildren();

		d.emails.forEach((email, idx) => {
			const method = document.createElement('div');
			method.className = 'ct-method';

			const iconDiv = document.createElement('div');
			iconDiv.className = 'mi';
			const icon = document.createElement('i');
			icon.className = 'ti ti-mail';
			iconDiv.appendChild(icon);

			const infoDiv = document.createElement('div');
			infoDiv.style.flex = '1';
			const valDiv = document.createElement('div');
			valDiv.className = 'mv';
			valDiv.textContent = email.email_id;

			infoDiv.appendChild(valDiv);
			method.appendChild(iconDiv);
			method.appendChild(infoDiv);

			if (email.is_primary) {
				const badge = document.createElement('span');
				badge.className = 'ct-badge-pr';
				badge.textContent = 'Primary';
				method.appendChild(badge);
			}

			const actionsWrap = document.createElement('div');
			actionsWrap.style.cssText = 'display:flex; gap:10px; margin-left:10px; align-items:center;';

			const editIcon = document.createElement('i');
			editIcon.className = 'ti ti-pencil';
			editIcon.style.cssText = 'cursor:pointer; color:var(--ct-primary); font-size:14px;';
			editIcon.addEventListener('click', () => {
				this.openEmailAddEditDialog(email, idx);
			});

			const delIcon = document.createElement('i');
			delIcon.className = 'ti ti-trash';
			delIcon.style.cssText = 'cursor:pointer; color:var(--ct-danger); font-size:14px;';
			delIcon.addEventListener('click', () => {
				frappe.confirm('Are you sure you want to delete this email?', () => {
					d.emails.splice(idx, 1);
					this.save_contact_subdocs();
				});
			});

			actionsWrap.appendChild(editIcon);
			actionsWrap.appendChild(delIcon);
			method.appendChild(actionsWrap);

			methodsContainer.appendChild(method);
		});

		d.phones.forEach((phone, idx) => {
			const method = document.createElement('div');
			method.className = 'ct-method';

			const iconDiv = document.createElement('div');
			iconDiv.className = 'mi';
			const icon = document.createElement('i');
			icon.className = 'ti ti-phone';
			iconDiv.appendChild(icon);

			const infoDiv = document.createElement('div');
			infoDiv.style.flex = '1';
			const valDiv = document.createElement('div');
			valDiv.className = 'mv';
			valDiv.textContent = phone.phone;

			infoDiv.appendChild(valDiv);
			method.appendChild(iconDiv);
			method.appendChild(infoDiv);

			if (phone.is_primary_phone || phone.is_primary_mobile_no) {
				const badge = document.createElement('span');
				badge.className = 'ct-badge-pr';
				badge.textContent = 'Primary mobile';
				method.appendChild(badge);
			}

			const actionsWrap = document.createElement('div');
			actionsWrap.style.cssText = 'display:flex; gap:10px; margin-left:10px; align-items:center;';

			const editIcon = document.createElement('i');
			editIcon.className = 'ti ti-pencil';
			editIcon.style.cssText = 'cursor:pointer; color:var(--ct-primary); font-size:14px;';
			editIcon.addEventListener('click', () => {
				this.openPhoneAddEditDialog(phone, idx);
			});

			const delIcon = document.createElement('i');
			delIcon.className = 'ti ti-trash';
			delIcon.style.cssText = 'cursor:pointer; color:var(--ct-danger); font-size:14px;';
			delIcon.addEventListener('click', () => {
				frappe.confirm('Are you sure you want to delete this phone number?', () => {
					d.phones.splice(idx, 1);
					this.save_contact_subdocs();
				});
			});

			actionsWrap.appendChild(editIcon);
			actionsWrap.appendChild(delIcon);
			method.appendChild(actionsWrap);

			methodsContainer.appendChild(method);
		});

		const addButtonsWrap = document.createElement('div');
		addButtonsWrap.style.cssText = 'display:flex; gap:12px; margin-top:12px;';

		const addEmailBtn = document.createElement('button');
		addEmailBtn.type = 'button';
		addEmailBtn.className = 'ct-btn';
		addEmailBtn.style.cssText = 'height:30px; padding:0 10px; font-size:12px; border:1px solid var(--ct-line); background:white; border-radius:6px;';
		addEmailBtn.innerHTML = '<i class="ti ti-plus"></i> Add Email';
		addEmailBtn.addEventListener('click', () => {
			this.openEmailAddEditDialog(null, null);
		});

		const addPhoneBtn = document.createElement('button');
		addPhoneBtn.type = 'button';
		addPhoneBtn.className = 'ct-btn';
		addPhoneBtn.style.cssText = 'height:30px; padding:0 10px; font-size:12px; border:1px solid var(--ct-line); background:white; border-radius:6px;';
		addPhoneBtn.innerHTML = '<i class="ti ti-plus"></i> Add Phone';
		addPhoneBtn.addEventListener('click', () => {
			this.openPhoneAddEditDialog(null, null);
		});

		addButtonsWrap.appendChild(addEmailBtn);
		addButtonsWrap.appendChild(addPhoneBtn);
		methodsContainer.appendChild(addButtonsWrap);

		const linksContainer = document.getElementById('det-links');
		linksContainer.replaceChildren();

		d.links.forEach((link, idx) => {
			const row = document.createElement('div');
			row.className = 'ct-linkrow';

			const iconDiv = document.createElement('div');
			iconDiv.className = 'li';
			const icon = document.createElement('i');
			if (link.link_doctype === 'Customer') {
				icon.className = 'ti ti-building';
			} else if (link.link_doctype === 'Supplier') {
				icon.className = 'ti ti-truck-delivery';
				iconDiv.style.background = '#eef9f1';
				iconDiv.style.color = '#15803d';
			} else {
				icon.className = 'ti ti-link';
			}
			iconDiv.appendChild(icon);

			const infoDiv = document.createElement('div');
			infoDiv.style.flex = '1';
			const titleDiv = document.createElement('div');
			titleDiv.className = 'lt';
			titleDiv.textContent = link.link_name;
			const docDiv = document.createElement('div');
			docDiv.className = 'ld';
			docDiv.textContent = link.link_doctype;

			infoDiv.appendChild(titleDiv);
			infoDiv.appendChild(docDiv);

			row.appendChild(iconDiv);
			row.appendChild(infoDiv);

			const btnGroup = document.createElement('div');
			btnGroup.style.cssText = 'display:flex; gap:8px;';

			const extBtn = document.createElement('button');
			extBtn.className = 'ct-btn ghost';
			const extIcon = document.createElement('i');
			extIcon.className = 'ti ti-external-link';
			extBtn.appendChild(extIcon);
			extBtn.addEventListener('click', () => {
				frappe.set_route('Form', link.link_doctype, link.link_name);
			});

			const delBtn = document.createElement('button');
			delBtn.className = 'ct-btn ghost';
			const delIcon = document.createElement('i');
			delIcon.className = 'ti ti-trash';
			delIcon.style.color = 'var(--ct-danger)';
			delBtn.appendChild(delIcon);
			delBtn.addEventListener('click', (e) => {
				e.preventDefault();
				frappe.confirm('Are you sure you want to delete this link?', () => {
					d.links.splice(idx, 1);
					this.save_contact_subdocs();
				});
			});

			btnGroup.appendChild(extBtn);
			btnGroup.appendChild(delBtn);
			row.appendChild(btnGroup);

			linksContainer.appendChild(row);
		});

		const addLinkBtn = document.createElement('button');
		addLinkBtn.type = 'button';
		addLinkBtn.className = 'ct-btn';
		addLinkBtn.style.cssText = 'height: 34px; padding: 0 12px; font-size: 12.5px; display: inline-flex; align-items: center; gap: 4px; margin-top: 8px; border: 1px solid var(--ct-line); background: white; border-radius: 6px;';
		addLinkBtn.innerHTML = '<i class="ti ti-plus"></i> Add Link';
		addLinkBtn.addEventListener('click', () => {
			const lDialog = new frappe.ui.Dialog({
				title: 'Add Reference Link',
				fields: [
					{ fieldtype: 'Link', label: 'Link Document Type', fieldname: 'link_doctype', options: 'DocType', reqd: 1 },
					{ fieldtype: 'Dynamic Link', label: 'Link Name', fieldname: 'link_name', options: 'link_doctype', reqd: 1 }
				],
				primary_action_label: 'Add',
				primary_action: (values) => {
					if (d.links.some(l => l.link_doctype === values.link_doctype && l.link_name === values.link_name)) {
						frappe.msgprint('This reference link is already added.');
						return;
					}
					d.links.push({
						link_doctype: values.link_doctype,
						link_name: values.link_name,
						link_title: values.link_name
					});
					lDialog.hide();
					this.save_contact_subdocs();
				}
			});
			lDialog.show();
		});
		linksContainer.appendChild(addLinkBtn);

		const kvContainer = document.getElementById('det-kv-details');
		kvContainer.replaceChildren();

		const detailsMap = [
			{ label: 'Department', value: d.department, key: 'department' },
			{ label: 'Gender', value: d.gender, key: 'gender' },
			{ label: 'Salutation', value: d.salutation, key: 'salutation' },
			{ label: 'Company Name', value: d.company_name, key: 'company_name' },
			{ label: 'Designation', value: d.designation, key: 'designation' },
			{ label: 'Status', value: d.status, key: 'status' },
			{ label: 'Date of Birth', value: d.date_of_birth, key: 'date_of_birth' },
			{ label: 'Address', value: d.address, key: 'address' },
			{ label: 'User', value: d.user, key: 'user' },
			{ label: 'LinkedIn', value: d.custom_linked_in, key: 'custom_linked_in' }
		];

		detailsMap.forEach(item => {
			const wrapper = document.createElement('div');
			const kDiv = document.createElement('div');
			kDiv.className = 'k';
			kDiv.textContent = item.label;
			const vDiv = document.createElement('div');
			vDiv.className = 'v';
			vDiv.innerHTML = this.ed(item.value || '—', item.key);

			wrapper.appendChild(kDiv);
			wrapper.appendChild(vDiv);
			kvContainer.appendChild(wrapper);
		});

		const addressContainer = document.getElementById('det-address');
		addressContainer.replaceChildren();
		const fullAddress = d.address_display || d.address;
		if (fullAddress) {
			const lblDiv = document.createElement('div');
			lblDiv.className = 'lbl';
			lblDiv.textContent = 'Linked Address';
			addressContainer.appendChild(lblDiv);

			const addrText = document.createTextNode(fullAddress);
			addressContainer.appendChild(addrText);
		} else {
			addressContainer.textContent = 'No address linked.';
		}

		document.getElementById('det-snap-opps').textContent = d.open_opportunities || 0;
		document.getElementById('det-snap-renewals').textContent = d.linked_renewals || 0;
		document.getElementById('det-snap-created').textContent = d.creation ? frappe.datetime.global_date_format(d.creation) : '—';

		this.render_portal_access(d);
	}

	render_portal_access(d) {
		const self = this;
		const pa = d.portal_access || { status: 'none' };
		const banner = document.getElementById('det-portal-action-banner');
		const card = document.getElementById('det-portal-card');
		const badge = document.getElementById('det-portal-badge');
		const body = document.getElementById('det-portal-body');

		// 1. Render Top Action Banner ONLY if user has permission to manage and there is a pending request
		if (banner) {
			if (pa.can_manage && pa.status === 'access_requested') {
				banner.style.display = 'block';
				banner.innerHTML = `
					<div style="background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%); border: 1.5px solid #f59e0b; border-radius: 12px; padding: 16px 20px; box-shadow: 0 4px 14px rgba(245, 158, 11, 0.12);">
						<div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px; flex-wrap:wrap;">
							<div style="display:flex; gap:12px; align-items:flex-start; flex:1; min-width:280px;">
								<div style="width:40px; height:40px; border-radius:10px; background:#fde68a; color:#b45309; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">
									<i class="ti ti-bell-ringing"></i>
								</div>
								<div>
									<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
										<h4 style="margin:0; font-size:15px; font-weight:700; color:#92400e;">Customer Portal Access Requested</h4>
										<span style="font-size:11px; background:#fef3c7; color:#b45309; border:1px solid #fde68a; padding:2px 7px; border-radius:4px; font-weight:700;">Pending Approval</span>
									</div>
									<div style="font-size:12.5px; color:#78350f; margin-top:4px; line-height:1.45;">
										Customer requested portal access for <b>${frappe.utils.escape_html(d.full_name || d.name)}</b> (${pa.email || 'No email registered'}).
									</div>
									${pa.pending_action?.created ? `<div style="font-size:11.5px; color:#92400e; margin-top:4px;"><i class="ti ti-clock" style="font-size:12px;"></i> Requested: <b>${pa.pending_action.created}</b></div>` : ''}
									${pa.pending_action?.content ? `<div style="margin-top:8px; padding:8px 12px; background:#ffffff; border-radius:6px; font-size:12px; color:#451a03; border-left:3px solid #d97706; max-width:650px;">${frappe.utils.escape_html(pa.pending_action.content)}</div>` : ''}
								</div>
							</div>
							<div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-top:4px;">
								<button type="button" class="ct-btn" id="btn-approve-portal-access" style="background:#16a34a; color:#fff; border:none; height:34px; padding:0 14px; font-size:12px; font-weight:700; border-radius:8px; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 2px 6px rgba(220,38,38,0.3);">
									<i class="ti ti-check"></i> Approve & Grant Access
								</button>
								<button type="button" class="ct-btn" id="btn-reject-portal-access" style="background:#ffffff; color:#dc2626; border:1px solid #fca5a5; height:34px; padding:0 12px; font-size:12px; font-weight:600; border-radius:8px; cursor:pointer; display:inline-flex; align-items:center; gap:6px;">
									<i class="ti ti-x"></i> Reject Request
								</button>
							</div>
						</div>
					</div>
				`;
				banner.querySelector('#btn-approve-portal-access')?.addEventListener('click', () => self.approvePortalAccess(d.name));
				banner.querySelector('#btn-reject-portal-access')?.addEventListener('click', () => self.rejectPortalAccess(d.name));
			} else if (pa.can_manage && pa.status === 'revoke_requested') {
				banner.style.display = 'block';
				banner.innerHTML = `
					<div style="background: linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border: 1.5px solid #ef4444; border-radius: 12px; padding: 16px 20px; box-shadow: 0 4px 14px rgba(239, 68, 68, 0.12);">
						<div style="display:flex; align-items:flex-start; justify-content:space-between; gap:16px; flex-wrap:wrap;">
							<div style="display:flex; gap:12px; align-items:flex-start; flex:1; min-width:280px;">
								<div style="width:40px; height:40px; border-radius:10px; background:#fecaca; color:#b91c1c; display:flex; align-items:center; justify-content:center; font-size:20px; flex-shrink:0;">
									<i class="ti ti-user-x"></i>
								</div>
								<div>
									<div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
										<h4 style="margin:0; font-size:15px; font-weight:700; color:#991b1b;">Portal Access Revocation Requested</h4>
										<span style="font-size:11px; background:#fecaca; color:#991b1b; border:1px solid #fca5a5; padding:2px 7px; border-radius:4px; font-weight:700;">Action Required</span>
									</div>
									<div style="font-size:12.5px; color:#7f1d1d; margin-top:4px; line-height:1.45;">
										Customer requested to <b>remove / revoke portal access</b> for <b>${frappe.utils.escape_html(d.full_name || d.name)}</b>.
									</div>
									${pa.pending_action?.created ? `<div style="font-size:11.5px; color:#991b1b; margin-top:4px;"><i class="ti ti-clock" style="font-size:12px;"></i> Requested: <b>${pa.pending_action.created}</b></div>` : ''}
									${pa.pending_action?.content ? `<div style="margin-top:8px; padding:8px 12px; background:#ffffff; border-radius:6px; font-size:12px; color:#450a0a; border-left:3px solid #dc2626; max-width:650px;">${frappe.utils.escape_html(pa.pending_action.content)}</div>` : ''}
								</div>
							</div>
							<div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-top:4px;">
								<button type="button" class="ct-btn" id="btn-approve-portal-revoke" style="background:#dc2626; color:#fff; border:none; height:34px; padding:0 14px; font-size:12px; font-weight:700; border-radius:8px; cursor:pointer; display:inline-flex; align-items:center; gap:6px; box-shadow:0 2px 6px rgba(220,38,38,0.3);">
									<i class="ti ti-user-x"></i> Approve Revocation & Disable
								</button>
								<button type="button" class="ct-btn" id="btn-reject-portal-revoke" style="background:#ffffff; color:#475569; border:1px solid #cbd5e1; height:34px; padding:0 12px; font-size:12px; font-weight:600; border-radius:8px; cursor:pointer;">
									Dismiss
								</button>
							</div>
						</div>
					</div>
				`;
				banner.querySelector('#btn-approve-portal-revoke')?.addEventListener('click', () => self.approvePortalRevocation(d.name));
				banner.querySelector('#btn-reject-portal-revoke')?.addEventListener('click', () => self.rejectPortalRevocation(d.name));
			} else {
				banner.style.display = 'none';
				banner.innerHTML = '';
			}
		}

		if (!badge || !body) return;

		// If user cannot manage and portal access is not granted, hide the entire card
		if (card) {
			if (!pa.can_manage && pa.status === 'none') {
				card.style.display = 'none';
				return;
			} else {
				card.style.display = 'block';
			}
		}

		// 2. Render Sidebar Portal Access Card Badge
		badge.replaceChildren();
		const badgeSpan = document.createElement('span');
		badgeSpan.style.cssText = 'font-size:11px; padding:2px 8px; border-radius:6px; font-weight:700; display:inline-flex; align-items:center; gap:4px;';
		if (pa.status === 'active') {
			badgeSpan.style.background = '#ecfdf5';
			badgeSpan.style.color = '#059669';
			badgeSpan.style.border = '1px solid #a7f3d0';
			badgeSpan.innerHTML = '<i class="ti ti-shield-check"></i> Active';
		} else if (pa.status === 'access_requested') {
			badgeSpan.style.background = '#fffbeb';
			badgeSpan.style.color = '#b45309';
			badgeSpan.style.border = '1px solid #fde68a';
			badgeSpan.innerHTML = '<i class="ti ti-clock"></i> Requested';
		} else if (pa.status === 'revoke_requested') {
			badgeSpan.style.background = '#fef2f2';
			badgeSpan.style.color = '#dc2626';
			badgeSpan.style.border = '1px solid #fecaca';
			badgeSpan.innerHTML = '<i class="ti ti-user-x"></i> Revoke Req';
		} else if (pa.status === 'disabled') {
			badgeSpan.style.background = '#f1f5f9';
			badgeSpan.style.color = '#64748b';
			badgeSpan.style.border = '1px solid #e2e8f0';
			badgeSpan.innerHTML = '<i class="ti ti-ban"></i> Disabled';
		} else {
			badgeSpan.style.background = '#f8fafc';
			badgeSpan.style.color = '#94a3b8';
			badgeSpan.style.border = '1px solid #e2e8f0';
			badgeSpan.textContent = 'Not Granted';
		}
		badge.appendChild(badgeSpan);

		// 3. Render Sidebar Portal Card Body & Actions
		body.innerHTML = `
			<div style="display:flex; flex-direction:column; gap:8px; font-size:12.5px; color:var(--ct-ink-soft,#5b607c);">
				<div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px dashed var(--ct-line,#e7e9f3); padding-bottom:6px;">
					<span style="color:var(--ct-ink-faint,#9297b4); font-size:11.5px;">Login Email</span>
					<span style="font-weight:600; color:var(--ct-ink,#15162b);">${pa.email || '—'}</span>
				</div>
				<div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px dashed var(--ct-line,#e7e9f3); padding-bottom:6px;">
					<span style="color:var(--ct-ink-faint,#9297b4); font-size:11.5px;">User Account</span>
					<span style="font-weight:600; color:var(--ct-ink,#15162b);">${pa.user_name ? `<a href="/app/user/${encodeURIComponent(pa.user_name)}" style="color:var(--ct-primary); text-decoration:none;">${pa.user_name}</a>` : 'Not Created'}</span>
				</div>
			</div>

			${pa.can_manage ? '<div id="det-portal-side-actions" style="margin-top:14px; display:flex; flex-direction:column; gap:8px;"></div>' : ''}
		`;

		if (!pa.can_manage) {
			return;
		}

		const actionsBox = body.querySelector('#det-portal-side-actions');
		if (!actionsBox) return;

		if (pa.status === 'active') {
			actionsBox.innerHTML = `
				<div style="display:flex; gap:8px;">
					<button type="button" class="ct-btn" id="btn-side-toggle-portal" style="flex:1; height:32px; font-size:11.5px; font-weight:600; background:#fef2f2; color:#dc2626; border:1px solid #fecaca; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px;">
						<i class="ti ti-ban"></i> Disable Access
					</button>
					<button type="button" class="ct-btn" id="btn-side-reset-pwd" style="flex:1; height:32px; font-size:11.5px; font-weight:600; background:#f8fafc; color:var(--ct-ink); border:1px solid var(--ct-line); border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px;">
						<i class="ti ti-key"></i> Reset Pwd
					</button>
				</div>
			`;
			actionsBox.querySelector('#btn-side-toggle-portal')?.addEventListener('click', () => self.togglePortalAccess(d.name, false));
			actionsBox.querySelector('#btn-side-reset-pwd')?.addEventListener('click', () => self.sendPortalPasswordReset(d.name));
		} else if (pa.status === 'disabled') {
			actionsBox.innerHTML = `
				<button type="button" class="ct-btn" id="btn-side-toggle-portal" style="width:100%; height:32px; font-size:12px; font-weight:600; background:#ecfdf5; color:#059669; border:1px solid #a7f3d0; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px;">
					<i class="ti ti-refresh"></i> Enable Portal Access
				</button>
			`;
			actionsBox.querySelector('#btn-side-toggle-portal')?.addEventListener('click', () => self.togglePortalAccess(d.name, true));
		} else if (pa.status === 'access_requested') {
			actionsBox.innerHTML = `
				<div style="display:flex; gap:8px;">
					<button type="button" class="ct-btn" id="btn-side-approve" style="flex:1; height:32px; font-size:11.5px; font-weight:700; background:#16a34a; color:#fff; border:none; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:4px;">
						<i class="ti ti-check"></i> Approve
					</button>
					<button type="button" class="ct-btn" id="btn-side-reject" style="flex:1; height:32px; font-size:11.5px; font-weight:600; background:#fff; color:#dc2626; border:1px solid #fca5a5; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:4px;">
						<i class="ti ti-x"></i> Reject
					</button>
				</div>
			`;
			actionsBox.querySelector('#btn-side-approve')?.addEventListener('click', () => self.approvePortalAccess(d.name));
			actionsBox.querySelector('#btn-side-reject')?.addEventListener('click', () => self.rejectPortalAccess(d.name));
		} else if (pa.status === 'revoke_requested') {
			actionsBox.innerHTML = `
				<div style="display:flex; gap:8px;">
					<button type="button" class="ct-btn" id="btn-side-approve-revoke" style="flex:1; height:32px; font-size:11.5px; font-weight:700; background:#dc2626; color:#fff; border:none; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:4px;">
						<i class="ti ti-user-x"></i> Revoke
					</button>
					<button type="button" class="ct-btn" id="btn-side-reject-revoke" style="flex:1; height:32px; font-size:11.5px; font-weight:600; background:#fff; color:#475569; border:1px solid #cbd5e1; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:4px;">
						Dismiss
					</button>
				</div>
			`;
			actionsBox.querySelector('#btn-side-approve-revoke')?.addEventListener('click', () => self.approvePortalRevocation(d.name));
			actionsBox.querySelector('#btn-side-reject-revoke')?.addEventListener('click', () => self.rejectPortalRevocation(d.name));
		} else {
			actionsBox.innerHTML = `
				<button type="button" class="ct-btn" id="btn-side-grant" style="width:100%; height:32px; font-size:12px; font-weight:600; background:#eff6ff; color:var(--ct-primary,#2563eb); border:1px solid #bfdbfe; border-radius:6px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; gap:5px;">
					<i class="ti ti-plus"></i> Grant Portal Access
				</button>
			`;
			actionsBox.querySelector('#btn-side-grant')?.addEventListener('click', () => self.approvePortalAccess(d.name));
		}
	}

	approvePortalAccess(contactName) {
		const self = this;
		frappe.confirm(`Approve and grant Customer Portal access for <b>${frappe.utils.escape_html(contactName)}</b>?`, () => {
			frappe.dom.freeze(__('Provisioning Portal Access...'));
			frappe.call({
				method: 'renewal_module.custom_module.page.contact_list.contact_list.approve_portal_access',
				args: { contact_name: contactName },
				callback: (r) => {
					frappe.dom.unfreeze();
					if (r.message && r.message.status === 'success') {
						frappe.show_alert({ message: r.message.message, indicator: 'green' });
						self.show_detail_view(contactName);
					}
				},
				error: () => frappe.dom.unfreeze()
			});
		});
	}

	rejectPortalAccess(contactName) {
		const self = this;
		frappe.confirm(`Reject Customer Portal access request for <b>${frappe.utils.escape_html(contactName)}</b>?`, () => {
			frappe.dom.freeze(__('Rejecting request...'));
			frappe.call({
				method: 'renewal_module.custom_module.page.contact_list.contact_list.reject_portal_access',
				args: { contact_name: contactName },
				callback: (r) => {
					frappe.dom.unfreeze();
					if (r.message && r.message.status === 'success') {
						frappe.show_alert({ message: r.message.message, indicator: 'orange' });
						self.show_detail_view(contactName);
					}
				},
				error: () => frappe.dom.unfreeze()
			});
		});
	}

	approvePortalRevocation(contactName) {
		const self = this;
		frappe.confirm(`Are you sure you want to approve revocation and <b>disable portal login</b> for <b>${frappe.utils.escape_html(contactName)}</b>?`, () => {
			frappe.dom.freeze(__('Disabling portal login...'));
			frappe.call({
				method: 'renewal_module.custom_module.page.contact_list.contact_list.approve_portal_revocation',
				args: { contact_name: contactName },
				callback: (r) => {
					frappe.dom.unfreeze();
					if (r.message && r.message.status === 'success') {
						frappe.show_alert({ message: r.message.message, indicator: 'red' });
						self.show_detail_view(contactName);
					}
				},
				error: () => frappe.dom.unfreeze()
			});
		});
	}

	rejectPortalRevocation(contactName) {
		const self = this;
		frappe.confirm(`Dismiss revocation request and keep portal access active for <b>${frappe.utils.escape_html(contactName)}</b>?`, () => {
			frappe.dom.freeze(__('Dismissing request...'));
			frappe.call({
				method: 'renewal_module.custom_module.page.contact_list.contact_list.reject_portal_revocation',
				args: { contact_name: contactName },
				callback: (r) => {
					frappe.dom.unfreeze();
					if (r.message && r.message.status === 'success') {
						frappe.show_alert({ message: r.message.message, indicator: 'blue' });
						self.show_detail_view(contactName);
					}
				},
				error: () => frappe.dom.unfreeze()
			});
		});
	}

	togglePortalAccess(contactName, enable) {
		const self = this;
		const actionWord = enable ? 'enable' : 'disable';
		frappe.confirm(`Are you sure you want to <b>${actionWord}</b> Customer Portal access for <b>${frappe.utils.escape_html(contactName)}</b>?`, () => {
			frappe.dom.freeze(__('Updating portal access...'));
			frappe.call({
				method: 'renewal_module.custom_module.page.contact_list.contact_list.toggle_portal_access',
				args: { contact_name: contactName, enable: enable ? 1 : 0 },
				callback: (r) => {
					frappe.dom.unfreeze();
					if (r.message && r.message.status === 'success') {
						frappe.show_alert({ message: r.message.message, indicator: enable ? 'green' : 'orange' });
						self.show_detail_view(contactName);
					}
				},
				error: () => frappe.dom.unfreeze()
			});
		});
	}

	sendPortalPasswordReset(contactName) {
		frappe.confirm(`Send password reset email to <b>${frappe.utils.escape_html(contactName)}</b>?`, () => {
			frappe.dom.freeze(__('Sending password reset...'));
			frappe.call({
				method: 'renewal_module.custom_module.page.contact_list.contact_list.send_portal_password_reset',
				args: { contact_name: contactName },
				callback: (r) => {
					frappe.dom.unfreeze();
					if (r.message && r.message.status === 'success') {
						frappe.show_alert({ message: r.message.message, indicator: 'green' });
					}
				},
				error: () => frappe.dom.unfreeze()
			});
		});
	}

	save_contact_subdocs() {
		const self = this;
		const d = self.active_contact;

		const doc = {
			doctype: 'Contact',
			name: d.name,
			first_name: d.first_name,
			last_name: d.last_name,
			salutation: d.salutation,
			gender: d.gender,
			designation: d.designation,
			department: d.department,
			company_name: d.company_name,
			status: d.status,
			user: d.user,
			address: d.address,
			custom_linked_in: d.custom_linked_in,
			date_of_birth: d.date_of_birth,
			is_primary_contact: d.is_primary_contact,
			is_billing_contact: d.is_billing_contact,
			email_ids: d.emails.map(e => ({
				doctype: 'Contact Email',
				email_id: e.email_id,
				is_primary: e.is_primary ? 1 : 0
			})),
			phone_nos: d.phones.map(p => ({
				doctype: 'Contact Phone',
				phone: p.phone,
				is_primary_phone: p.is_primary_phone ? 1 : 0,
				is_primary_mobile_no: p.is_primary_mobile_no ? 1 : 0
			})),
			links: d.links.map(l => ({
				doctype: 'Dynamic Link',
				link_doctype: l.link_doctype,
				link_name: l.link_name,
				link_title: l.link_title
			}))
		};

		frappe.dom.freeze(__("Saving Contact..."));
		frappe.call({
			method: 'frappe.client.save',
			args: {
				doc: doc
			},
			callback: (r) => {
				frappe.dom.unfreeze();
				if (r.message) {
					frappe.show_alert({
						message: __("Contact updated successfully"),
						indicator: 'green'
					});
					self.show_detail_view(d.name);
				}
			},
			error: (err) => {
				frappe.dom.unfreeze();
				console.error("Save contact failed", err);
			}
		});
	}

	openEmailAddEditDialog(email, idx) {
		const self = this;
		const isEdit = (email !== null);

		const dialog = new frappe.ui.Dialog({
			title: isEdit ? __('Edit Email') : __('Add Email'),
			fields: [
				{ fieldtype: 'Data', label: 'Email Address', fieldname: 'email_id', reqd: 1, default: isEdit ? email.email_id : '' },
				{ fieldtype: 'Check', label: 'Primary Email', fieldname: 'is_primary', default: isEdit ? email.is_primary : 0 }
			],
			primary_action_label: isEdit ? __('Save') : __('Add'),
			primary_action(values) {
				if (values.is_primary) {
					self.active_contact.emails.forEach(e => e.is_primary = false);
				}
				if (isEdit) {
					self.active_contact.emails[idx] = {
						email_id: values.email_id,
						is_primary: values.is_primary
					};
				} else {
					self.active_contact.emails.push({
						email_id: values.email_id,
						is_primary: values.is_primary
					});
				}
				dialog.hide();
				self.save_contact_subdocs();
			}
		});
		dialog.show();
	}

	openPhoneAddEditDialog(phone, idx) {
		const self = this;
		const isEdit = (phone !== null);

		const dialog = new frappe.ui.Dialog({
			title: isEdit ? __('Edit Phone Number') : __('Add Phone Number'),
			fields: [
				{ fieldtype: 'Data', label: 'Phone Number', fieldname: 'phone', reqd: 1, default: isEdit ? phone.phone : '' },
				{ fieldtype: 'Check', label: 'Primary Phone', fieldname: 'is_primary_phone', default: isEdit ? phone.is_primary_phone : 0 },
				{ fieldtype: 'Check', label: 'Primary Mobile', fieldname: 'is_primary_mobile_no', default: isEdit ? phone.is_primary_mobile_no : 0 }
			],
			primary_action_label: isEdit ? __('Save') : __('Add'),
			primary_action(values) {
				if (values.is_primary_phone) {
					self.active_contact.phones.forEach(p => p.is_primary_phone = false);
				}
				if (values.is_primary_mobile_no) {
					self.active_contact.phones.forEach(p => p.is_primary_mobile_no = false);
				}
				if (isEdit) {
					self.active_contact.phones[idx] = {
						phone: values.phone,
						is_primary_phone: values.is_primary_phone,
						is_primary_mobile_no: values.is_primary_mobile_no
					};
				} else {
					self.active_contact.phones.push({
						phone: values.phone,
						is_primary_phone: values.is_primary_phone,
						is_primary_mobile_no: values.is_primary_mobile_no
					});
				}
				dialog.hide();
				self.save_contact_subdocs();
			}
		});
		dialog.show();
	}

	ed(v, k) {
		return `<span class="ct-ed" data-k="${frappe.utils.escape_html(k)}">${frappe.utils.escape_html(v)}</span>`;
	}

	getFieldConfig(fieldname) {
		const configs = {
			full_name: {
				title: 'Name',
				fields: [
					{ fieldtype: 'Data', label: 'First Name', fieldname: 'first_name', reqd: 1 },
					{ fieldtype: 'Data', label: 'Last Name', fieldname: 'last_name' }
				]
			},
			first_name: {
				title: 'First Name',
				fields: [{ fieldtype: 'Data', label: 'First Name', fieldname: 'first_name', reqd: 1 }]
			},
			last_name: {
				title: 'Last Name',
				fields: [{ fieldtype: 'Data', label: 'Last Name', fieldname: 'last_name' }]
			},
			company_name: {
				title: 'Company Name',
				fields: [{ fieldtype: 'Data', label: 'Company Name', fieldname: 'company_name' }]
			},
			designation: {
				title: 'Designation',
				fields: [{ fieldtype: 'Data', label: 'Designation', fieldname: 'designation' }]
			},
			department: {
				title: 'Department',
				fields: [{ fieldtype: 'Data', label: 'Department', fieldname: 'department' }]
			},
			status: {
				title: 'Status',
				fields: [{ fieldtype: 'Select', label: 'Status', fieldname: 'status', options: ['Open', 'Passive', 'Replied'] }]
			},
			gender: {
				title: 'Gender',
				fields: [{ fieldtype: 'Select', label: 'Gender', fieldname: 'gender', options: ['', 'Male', 'Female', 'Other'] }]
			},
			salutation: {
				title: 'Salutation',
				fields: [{ fieldtype: 'Link', label: 'Salutation', fieldname: 'salutation', options: 'Salutation' }]
			},
			date_of_birth: {
				title: 'Date of Birth',
				fields: [{ fieldtype: 'Date', label: 'Date of Birth', fieldname: 'date_of_birth' }]
			},
			address: {
				title: 'Address',
				fields: [{ fieldtype: 'Link', label: 'Address', fieldname: 'address', options: 'Address' }]
			},
			user: {
				title: 'User',
				fields: [{ fieldtype: 'Link', label: 'User', fieldname: 'user', options: 'User' }]
			},
			custom_linked_in: {
				title: 'LinkedIn',
				fields: [{ fieldtype: 'Data', label: 'LinkedIn Profile', fieldname: 'custom_linked_in' }]
			}
		};
		return configs[fieldname];
	}

	openFieldEditDialog(fieldname) {
		const self = this;
		const contactId = self.active_contact.name;
		const config = self.getFieldConfig(fieldname);
		if (!config) return;

		// Set defaults
		config.fields.forEach(f => {
			f.default = self.active_contact[f.fieldname] || '';
		});

		const dialog = new frappe.ui.Dialog({
			title: __("Set {0}", [config.title]),
			fields: config.fields,
			primary_action_label: __("Save"),
			primary_action: (values) => {
				dialog.disable_primary_action();
				frappe.call({
					method: "frappe.client.set_value",
					args: {
						doctype: "Contact",
						name: contactId,
						fieldname: values
					},
					callback: (r) => {
						dialog.hide();
						frappe.show_alert({
							indicator: "green",
							message: __("{0} updated successfully", [config.title])
						});
						self.show_detail_view(contactId);
					},
					error: (err) => {
						dialog.enable_primary_action();
						frappe.msgprint(__("Failed to update {0}.", [config.title]));
					}
				});
			}
		});
		dialog.show();
	}

	showView(id) {
		const listView = document.getElementById('ct-list-view');
		const detailView = document.getElementById('ct-detail-view');
		const wizView = document.getElementById('wiz');

		if (listView) listView.style.display = (id === 'list') ? '' : 'none';
		if (detailView) detailView.style.display = (id === 'detail') ? '' : 'none';
		if (wizView) {
			if (id === 'new') {
				wizView.style.display = 'block';
				wizView.classList.add('show');
			} else {
				wizView.style.display = 'none';
				wizView.classList.remove('show');
			}
		}
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}

	addLinkRow() {
		const self = this;
		const $el = $(`
			<div class="ct-repItem" style="display: flex; gap: 8px; align-items: center; margin-bottom: 8px; width: 100%;">
				<div class="rep-link-doctype-wrapper" style="width: 140px;"></div>
				<div class="rep-link-name-wrapper" style="flex: 1;"></div>
				<i class="ti ti-x rm-link" style="cursor: pointer; color: var(--ct-ink-faint); font-size: 16px;"></i>
			</div>
		`).appendTo(this.$content.find('#linkRep'));

		const doctypeWrapper = $el.find('.rep-link-doctype-wrapper')[0];
		const nameWrapper = $el.find('.rep-link-name-wrapper')[0];

		const doctypeControl = frappe.ui.form.make_control({
			parent: doctypeWrapper,
			df: {
				fieldtype: 'Link',
				fieldname: 'link_doctype',
				options: 'DocType',
				placeholder: 'Search DocType...',
				only_input: true
			},
			render_input: true
		});
		doctypeControl.refresh();

		const nameControl = frappe.ui.form.make_control({
			parent: nameWrapper,
			df: {
				fieldtype: 'Dynamic Link',
				fieldname: 'link_name',
				options: 'link_doctype',
				placeholder: 'Search record name...',
				only_input: true
			},
			render_input: true
		});
		nameControl.refresh();

		doctypeControl.on_change = function () {
			const dt = doctypeControl.get_value();
			nameControl.set_value('');
			nameControl.df.options = dt;
			nameControl.refresh();
		};

		$el.data('doctypeControl', doctypeControl);
		$el.data('nameControl', nameControl);
	}

	render_wiz_review() {
		const reviewDiv = document.getElementById("cm-review-summary");
		if (!reviewDiv) return;

		const firstName = document.getElementById("cm-first-name").value.trim();
		const lastName = document.getElementById("cm-last-name").value.trim();
		const designation = document.getElementById("cm-designation").value.trim();
		const department = document.getElementById("cm-department").value.trim();
		const status = document.getElementById("cm-status").value;
		const gender = document.getElementById("cm-gender").value;
		const linkedin = document.getElementById("cm-linkedin").value.trim();
		const dob = document.getElementById("cm-dob").value;
		const address = document.getElementById("cm-address") ? document.getElementById("cm-address").value.trim() : "";
		const user = document.getElementById("cm-user") ? document.getElementById("cm-user").value.trim() : "";
		const isPrimary = document.getElementById("cm-is-primary").checked;
		const isBilling = document.getElementById("cm-is-billing").checked;
		const companyName = document.getElementById("cm-company-name").value.trim();

		const fullName = [firstName, lastName].filter(Boolean).join(" ") || "—";
		const statusBadgeClass = status.toLowerCase() === "open" ? "status-open" : (status.toLowerCase() === "replied" ? "status-replied" : "status-passive");

		let links = [];
		$('#linkRep .ct-repItem').each(function () {
			const doctypeControl = $(this).data('doctypeControl');
			const nameControl = $(this).data('nameControl');
			if (doctypeControl && nameControl) {
				const dt = doctypeControl.get_value();
				const name = nameControl.get_value();
				if (name) links.push({ doctype: dt, name: name });
			}
		});
		const linksText = links.map(l => `${l.doctype} · ${l.name}`).join(', ') || "—";

		let emailsHtml = this.contactEmails.length
			? this.contactEmails.map(e => `
				<div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #fafbfe; border: 1px solid var(--ct-line); border-radius: 8px; font-size: 12.5px;">
					<span style="font-weight: 500; color: var(--ct-ink); display: flex; align-items: center; gap: 6px;"><i class="ti ti-mail" style="color: var(--ct-primary); font-size: 14px;"></i>${e.email_id}</span>
					${e.is_primary ? "<span class='status-badge status-open' style='font-size: 9px; padding: 2px 6px; font-weight: 700; text-transform: uppercase;'>Primary</span>" : ""}
				</div>
			`).join("")
			: `<div style="text-align: center; color: var(--ct-ink-faint); font-style: italic; padding: 16px; font-size: 12.5px; background: #fafbfe; border: 1px dashed var(--ct-line); border-radius: 8px; width: 100%;">No emails added.</div>`;

		let phonesHtml = this.contactPhones.length
			? this.contactPhones.map(p => {
				let details = [];
				if (p.is_primary_phone) details.push("Phone");
				if (p.is_primary_mobile_no) details.push("Mobile");
				const badge = details.length ? `<span class='status-badge status-open' style='font-size: 9px; padding: 2px 6px; font-weight: 700; text-transform: uppercase;'>Primary ${details.join("/")}</span>` : "";
				return `
				<div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #fafbfe; border: 1px solid var(--ct-line); border-radius: 8px; font-size: 12.5px;">
					<span style="font-weight: 500; color: var(--ct-ink); display: flex; align-items: center; gap: 6px;"><i class="ti ti-phone" style="color: var(--ct-primary); font-size: 14px;"></i>${p.phone}</span>
					${badge}
				</div>`;
			}).join("")
			: `<div style="text-align: center; color: var(--ct-ink-faint); font-style: italic; padding: 16px; font-size: 12.5px; background: #fafbfe; border: 1px dashed var(--ct-line); border-radius: 8px; width: 100%;">No phone numbers added.</div>`;

		reviewDiv.innerHTML = `
			<h4 style="margin: 0 0 16px 0; font-weight: 700; font-size: 14.5px; color: var(--ct-primary); display: flex; align-items: center; gap: 6px;"><i class="ti ti-circle-check" style="font-size: 17px; color: var(--ct-primary);"></i> Review details before saving</h4>
			
			<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;">
				<!-- Section: Profile Info -->
				<div style="background: var(--ct-surface); border: 1px solid var(--ct-line); border-radius: 12px; padding: 16px; box-shadow: var(--ct-shadow);">
					<h4 style="margin-top: 0; margin-bottom: 12px; font-weight: 700; font-size: 13.5px; color: var(--ct-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--ct-line); padding-bottom: 6px;"><i class="ti ti-user" style="font-size: 15px;"></i> General Info</h4>
					<div style="display: flex; flex-direction: column; gap: 10px; font-size: 13px;">
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Name:</span> <strong style="color: var(--ct-ink);">${fullName}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Company Name:</span> <strong style="color: var(--ct-ink);">${companyName || "—"}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Designation:</span> <strong style="color: var(--ct-ink);">${designation || "—"}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Department:</span> <strong style="color: var(--ct-ink);">${department || "—"}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Gender:</span> <strong style="color: var(--ct-ink);">${gender || "—"}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Address:</span> <strong style="color: var(--ct-ink);">${address || "—"}</strong></div>
						<div style="display: flex; justify-content: space-between; padding-bottom: 2px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">DOB:</span> <strong style="color: var(--ct-ink);">${dob || "—"}</strong></div>
					</div>
				</div>

				<!-- Section: Settings -->
				<div style="background: var(--ct-surface); border: 1px solid var(--ct-line); border-radius: 12px; padding: 16px; box-shadow: var(--ct-shadow);">
					<h4 style="margin-top: 0; margin-bottom: 12px; font-weight: 700; font-size: 13.5px; color: var(--ct-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--ct-line); padding-bottom: 6px;"><i class="ti ti-settings" style="font-size: 15px;"></i> Status & Settings</h4>
					<div style="display: flex; flex-direction: column; gap: 10px; font-size: 13px;">
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Status:</span> <span class="status-badge ${statusBadgeClass}">${status}</span></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Primary Contact:</span> <strong style="color: var(--ct-ink);">${isPrimary ? "Yes" : "No"}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Billing Contact:</span> <strong style="color: var(--ct-ink);">${isBilling ? "Yes" : "No"}</strong></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">Linked To:</span> <span style="color: var(--ct-ink); max-width: 180px; text-align: right; text-overflow: ellipsis; overflow: hidden; white-space: nowrap;" title="${linksText}">${linksText}</span></div>
						<div style="display: flex; justify-content: space-between; border-bottom: 1px dashed var(--ct-line); padding-bottom: 4px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">User:</span> <strong style="color: var(--ct-ink);">${user || "—"}</strong></div>
						<div style="display: flex; justify-content: space-between; padding-bottom: 2px;"><span style="color: var(--ct-ink-soft); font-weight: 500;">LinkedIn:</span> <strong style="color: var(--ct-ink); word-break: break-all;">${linkedin || "—"}</strong></div>
					</div>
				</div>
			</div>

			<!-- Emails & Phones Lists -->
			<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
				<div style="background: var(--ct-surface); border: 1px solid var(--ct-line); border-radius: 12px; padding: 16px; box-shadow: var(--ct-shadow);">
					<h4 style="margin-top: 0; margin-bottom: 12px; font-weight: 700; font-size: 13.5px; color: var(--ct-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--ct-line); padding-bottom: 6px;"><i class="ti ti-mail" style="font-size: 15px;"></i> Emails</h4>
					<div style="display: flex; flex-direction: column; gap: 8px;">${emailsHtml}</div>
				</div>
				<div style="background: var(--ct-surface); border: 1px solid var(--ct-line); border-radius: 12px; padding: 16px; box-shadow: var(--ct-shadow);">
					<h4 style="margin-top: 0; margin-bottom: 12px; font-weight: 700; font-size: 13.5px; color: var(--ct-primary); display: flex; align-items: center; gap: 6px; border-bottom: 1px solid var(--ct-line); padding-bottom: 6px;"><i class="ti ti-phone" style="font-size: 15px;"></i> Phone Numbers</h4>
					<div style="display: flex; flex-direction: column; gap: 8px;">${phonesHtml}</div>
				</div>
			</div>
		`;
	}

	create_contact() {
		const first_name = document.getElementById('cm-first-name').value.trim();
		const last_name = document.getElementById('cm-last-name').value.trim();
		const company_name = document.getElementById('cm-company-name').value.trim();
		const salutation = document.getElementById('wiz-salutation').value;
		const designation = document.getElementById('cm-designation').value.trim();
		const department = document.getElementById('cm-department').value.trim();
		const status = document.getElementById('cm-status').value;
		const gender = document.getElementById('cm-gender').value;
		const date_of_birth = document.getElementById('cm-dob').value;
		const address = document.getElementById('cm-address') ? document.getElementById('cm-address').value.trim() : '';
		const user = document.getElementById('cm-user') ? document.getElementById('cm-user').value.trim() : '';
		const custom_linked_in = document.getElementById('cm-linkedin').value.trim();
		const is_primary_contact = document.getElementById('cm-is-primary').checked ? 1 : 0;
		const is_billing_contact = document.getElementById('cm-is-billing').checked ? 1 : 0;

		if (!first_name) {
			frappe.msgprint(__("First name is required."));
			return;
		}

		let links = [];
		$('#linkRep .ct-repItem').each(function () {
			const doctypeControl = $(this).data('doctypeControl');
			const nameControl = $(this).data('nameControl');
			if (doctypeControl && nameControl) {
				const dt = doctypeControl.get_value();
				const name = nameControl.get_value();
				if (name) links.push({ link_doctype: dt, link_name: name });
			}
		});

		const payload = {
			salutation, gender, first_name, last_name, designation, department, company_name,
			status, custom_linked_in, user, address, date_of_birth,
			is_primary_contact, is_billing_contact,
			emails: this.contactEmails,
			phones: this.contactPhones.map(p => ({
				phone: p.phone,
				is_primary_phone: p.is_primary_phone ? 1 : 0,
				is_primary_mobile_no: p.is_primary_mobile_no ? 1 : 0
			})),
			links: links
		};

		const nextB = $('#wizNext');
		if (nextB.prop('disabled')) {
			console.warn("Contact creation in progress. Duplicate click ignored.");
			return;
		}
		nextB.prop('disabled', true);
		const originalText = nextB.html();
		nextB.html('<i class="ti ti-loader spin"></i> Creating...');

		const restoreBtn = () => {
			nextB.prop('disabled', false);
			nextB.html(originalText);
		};

		frappe.call({
			method: "renewal_module.custom_module.page.contact_list.contact_list.create_contact",
			args: { contact_data: payload },
			callback: (r) => {
				restoreBtn();
				if (r.message) {
					frappe.show_alert({
						message: __("Contact {0} created successfully", [r.message]),
						indicator: 'green'
					});
					this.closeWiz();
					frappe.set_route('contact-list', r.message);
				}
			},
			error: (err) => {
				restoreBtn();
				console.error("Create contact failed", err);
			}
		});
	}

	init_page_events($content) {
		const self = this;
		const root = $content.find('.ct-wrap')[0] || $content[0];

		function openWiz() {
			self.contactEmails = [];
			self.contactPhones = [];
			$content.find('#wiz input[type="text"], #wiz input[type="radio"], #wiz input[type="checkbox"], #wiz input[type="date"]').val('').prop('checked', false);
			$content.find('#wiz select').val('');
			self.renderModalEmails();
			self.renderModalPhones();

			// Clear and initialize links list
			const $linkRep = $content.find('#linkRep');
			$linkRep.empty();
			self.addLinkRow();

			$content.find('#wiz').addClass('show');
			goStep(0);
		}

		self.openWiz = openWiz;

		self.closeWiz = function () {
			self.contactEmails = [];
			self.contactPhones = [];
			$content.find('#wiz input[type="text"], #wiz input[type="radio"], #wiz input[type="checkbox"], #wiz input[type="date"]').val('').prop('checked', false);
			$content.find('#wiz select').val('');
			self.renderModalEmails();
			self.renderModalPhones();

			// Clear links list
			const $linkRep = $content.find('#linkRep');
			$linkRep.empty();

			$content.find('#wiz').removeClass('show');
		};

		$(root).on('click', '[data-go]', function (e) {
			const g = $(this).attr('data-go');
			if (g === 'wiz-open') {
				frappe.set_route('contact-list', 'new');
			} else if (g === 'wiz-close') {
				frappe.set_route('contact-list');
			} else if (g === 'list') {
				frappe.set_route('contact-list');
			} else if (g === 'detail') {
				if (self.active_contact) {
					frappe.set_route('contact-list', self.active_contact.name);
				} else {
					frappe.set_route('contact-list');
				}
			}
		});

		$content.find('#wiz').on('click', function (e) {
			if (e.target.id === 'wiz') {
				frappe.set_route('contact-list');
			}
		});

		$content.find('.ct-back').on('click', function () {
			frappe.set_route('contact-list');
		});

		// --- Filter inputs: debounced search on text input ---
		let debounce_timer;
		$content.find('#filter-contact-id, #filter-full-name, #filter-company').on('input', function () {
			clearTimeout(debounce_timer);
			debounce_timer = setTimeout(() => {
				self.load_contacts({ reset: true });
			}, 400);
		});

		$content.find('#filter-status').on('change', function () {
			self.syncPlaceholder(this);
			self.load_contacts({ reset: true });
		});

		// --- Clear Filters Button ---
		$content.find('#btn-clear-filters').on('click', function () {
			const idVal = document.getElementById('filter-contact-id');
			if (idVal) idVal.value = '';
			const nameVal = document.getElementById('filter-full-name');
			if (nameVal) nameVal.value = '';
			const compInput = document.getElementById('filter-company');
			if (compInput) compInput.value = '';
			const statSelect = document.getElementById('filter-status');
			if (statSelect) { statSelect.value = ''; self.syncPlaceholder(statSelect); }
			self.saved_filters = [];
			const $filterBtn = $content.find('.filter-button');
			if ($filterBtn.length) {
				$filterBtn.find('.button-label').text('Filter');
			}
			self.load_contacts({ reset: true });
		});

		// --- Advanced Filter Popover (datepicker-safe) ---
		let filter_group = null;
		const $filterBtn = $content.find('.filter-button');

		$filterBtn.off('click.filterPopover').on('click.filterPopover', async function (e) {
			e.preventDefault();
			e.stopPropagation();
			const $btn = $(this);

			if ($btn.data('bs.popover')) {
				teardownGuards($btn);
				$btn.popover('dispose');
				return;
			}

			let popover_wrapper = document.createElement('div');
			let popover_content = $('<div class="filter-area">');
			popover_wrapper.appendChild(popover_content[0]);

			await frappe.model.with_doctype('Contact');
			filter_group = new frappe.ui.FilterGroup({
				parent: popover_content,
				doctype: 'Contact',
				on_change: function () {
					self.saved_filters = filter_group.get_filters();
					self.load_contacts({ reset: true });
					update_filter_button_count($btn, self.saved_filters.length);
				}
			});
			filter_group.update_filter_button = function () { };

			// ── Datepicker guard state ──────────────────────────────────────
			let lastDownInsidePopover = false;
			let lastDownOnRemove = false;

			function isDatepickerNode(node) {
				if (!node) return false;
				return !!node.closest && !!node.closest(
					'.flatpickr-calendar, .ui-datepicker, .datepicker, .bootstrap-datetimepicker-widget, .pika-single, .daterangepicker, .datepickers-container, .datepicker--cell, .datepicker--nav, .datepicker--nav-title, .datepicker--nav-action, .datepicker--buttons, .datepicker--button'
				);
			}

			function onDocMouseDownCapture(ev) {
				const inside = !!ev.target.closest('.filter-popover');
				const onRemove = !!ev.target.closest('.filter-popover .filter-remove, .filter-popover .remove-filter');
				const clickedDatepicker =
					isDatepickerNode(ev.target) ||
					(ev.composedPath && ev.composedPath().some(n => n && n.classList && (
						n.classList.contains('flatpickr-calendar') ||
						n.classList.contains('ui-datepicker') ||
						n.classList.contains('datepicker') ||
						n.classList.contains('bootstrap-datetimepicker-widget') ||
						n.classList.contains('pika-single') ||
						n.classList.contains('daterangepicker') ||
						n.classList.contains('datepickers-container') ||
						n.classList.contains('datepicker--cell') ||
						n.classList.contains('datepicker--nav') ||
						n.classList.contains('datepicker--nav-title') ||
						n.classList.contains('datepicker--nav-action') ||
						n.classList.contains('datepicker--buttons') ||
						n.classList.contains('datepicker--button')
					)));
				lastDownInsidePopover = inside || clickedDatepicker;
				lastDownOnRemove = onRemove;
			}

			function onDatepickerPointerDown(ev) {
				if (isDatepickerNode(ev.target)) {
					lastDownInsidePopover = true;
				}
			}

			document.addEventListener('mousedown', onDocMouseDownCapture, true);
			document.addEventListener('pointerdown', onDatepickerPointerDown, true);

			popover_content.on('pointerdown', '.filter-remove, .remove-filter', function (ev) {
				ev.stopPropagation();
				lastDownInsidePopover = true;
				lastDownOnRemove = true;
			});

			setTimeout(() => {
				if (self.saved_filters && self.saved_filters.length) {
					filter_group.add_filters(self.saved_filters);
				} else {
					filter_group.add_filter('Contact', 'name', '=', '', false);
				}
			}, 0);

			const footer = $(`
				<div class="filter-action-buttons mt-1 flex justify-between items-center">
					<button class="text-muted add-filter btn btn-xs">+ Add a Filter</button>
					<div>
						<button class="btn btn-secondary btn-xs clear-filters mr-2">Clear</button>
						<button class="btn btn-primary btn-xs apply-filters">Apply</button>
					</div>
				</div>
			`);

			popover_content.find('.filter-action-buttons').remove();
			popover_content.append(footer);

			footer.find('.add-filter').off('click').on('click', () =>
				filter_group.add_filter('Contact', 'name', '=', '', false)
			);

			footer.find('.clear-filters').off('click').on('click', () => {
				if (filter_group) filter_group.clear_filters();
				self.saved_filters = [];
				self.load_contacts({ reset: true });
				update_filter_button_count($btn, 0);
				closePopover($btn);
			});

			footer.find('.apply-filters').off('click').on('click', () => {
				if (filter_group) {
					self.saved_filters = filter_group.get_filters();
					self.load_contacts({ reset: true });
					update_filter_button_count($btn, self.saved_filters.length);
				}
				closePopover($btn);
			});

			// Clean up any stale popover instance/data before initializing a new popover
			try { $btn.popover('dispose'); } catch (err) { }
			$btn.removeData('bs.popover');
			$btn.removeData('popover');
			$('.filter-popover').remove();

			$btn.popover({
				html: true,
				placement: 'bottom',
				content: function () { return popover_content[0]; },
				trigger: 'manual',
				container: document.body,
				template: `
					<div class="popover filter-popover fade bs-popover-bottom" role="tooltip">
						<div class="arrow"></div>
						<div class="popover-body popover-content"></div>
					</div>
				`,
				popperConfig: {
					modifiers: [
						{ name: 'offset', options: { offset: [0, 4] } },
						{ name: 'arrow', options: { element: '.arrow', padding: 6 } },
						{ name: 'preventOverflow', options: { padding: 10, altBoundary: true, tether: false } }
					]
				}
			}).popover('show');

			// Reinit flatpickr calendars inside popover to render outside the popover container
			setTimeout(() => {
				document.querySelectorAll('.filter-popover .flatpickr-input').forEach(input => {
					if (input._flatpickr) input._flatpickr.destroy();
					if (typeof flatpickr !== 'undefined') flatpickr(input, { appendTo: document.body });
				});
			}, 300);

			// ── Click-outside guard (respects datepicker) ──────────────────
			function isInsidePopoverOrBtn(event) {
				if ($(event.target).closest('.filter-popover, .filter-button').length) return true;
				const oe = event.originalEvent || event;
				if (oe && typeof oe.composedPath === 'function') {
					const path = oe.composedPath();
					if (path.some(node => node && node.classList && (
						node.classList.contains('filter-popover') ||
						node.classList.contains('filter-button') ||
						node.classList.contains('flatpickr-calendar') ||
						node.classList.contains('ui-datepicker') ||
						node.classList.contains('datepicker') ||
						node.classList.contains('bootstrap-datetimepicker-widget') ||
						node.classList.contains('pika-single') ||
						node.classList.contains('daterangepicker') ||
						node.classList.contains('datepickers-container') ||
						node.classList.contains('datepicker--cell') ||
						node.classList.contains('datepicker--nav') ||
						node.classList.contains('datepicker--nav-title') ||
						node.classList.contains('datepicker--nav-action') ||
						node.classList.contains('datepicker--buttons') ||
						node.classList.contains('datepicker--button')
					))) return true;
				}
				if (isDatepickerNode(event.target)) return true;
				return false;
			}

			const onDocClick = function (event) {
				const pathInside = isInsidePopoverOrBtn(event);
				if (lastDownOnRemove || lastDownInsidePopover || pathInside) {
					lastDownOnRemove = false;
					return;
				}
				closePopover($btn);
			};

			$(document).on('click.filterPopover', onDocClick);
			$btn.data('guardHandlers', { onDocClick, onDocMouseDownCapture, onDatepickerPointerDown });

			function closePopover($btn) {
				teardownGuards($btn);
				$btn.popover('dispose');
			}

			function teardownGuards($btn) {
				const guards = $btn.data('guardHandlers');
				if (guards) {
					$(document).off('click.filterPopover', guards.onDocClick);
					document.removeEventListener('mousedown', guards.onDocMouseDownCapture, true);
					document.removeEventListener('pointerdown', guards.onDatepickerPointerDown, true);
					$btn.removeData('guardHandlers');
				}
			}
		});

		function update_filter_button_count($btn, count) {
			$btn.find('.button-label').text(count > 0 ? `Filter (${count})` : 'Filter');
		}

		// ── Pagination: page-size buttons ──────────────────────────────────
		let pageButtons = $content.find('.btn-paging');
		pageButtons.each(function () {
			const btn = this;
			const $pagBtn = $(btn);
			$pagBtn.off('click.paging').on('click.paging', async function () {
				pageButtons.removeClass('btn-info active-pagination').css({ backgroundColor: '', color: '' });
				$pagBtn.addClass('btn-info active-pagination').css({ backgroundColor: '#6C5CE7', color: 'white' });
				self.pageSize = parseInt($pagBtn.data('value'), 10) || 20;
				localStorage.setItem('contact_list_page_length', self.pageSize);
				await self.load_contacts({ reset: true });
			});
		});

		// Restore saved page length and highlight correct button
		const savedPageLength = parseInt(localStorage.getItem('contact_list_page_length') || '20', 10);
		self.pageSize = savedPageLength || 20;
		const $activePageBtn = $content.find(`.btn-paging[data-value="${self.pageSize}"]`);
		if ($activePageBtn.length) {
			$activePageBtn.addClass('btn-info active-pagination').css({ backgroundColor: '#6C5CE7', color: 'white' });
		}

		// ── Load More button ───────────────────────────────────────────────
		const $loadMoreBtn = $content.find('.btn-more');
		$loadMoreBtn.off('click.loadmore').on('click.loadmore', async function () {
			$loadMoreBtn.addClass('active-pagination').css({ backgroundColor: '#E7E5F9', color: 'black' });
			await self.load_contacts({ reset: false });
			setTimeout(() => {
				$loadMoreBtn.removeClass('active-pagination').css({ backgroundColor: '', color: '' });
			}, 500);
		});

		$content.find('#ct-detail-view').on('click', '.ct-ed', function () {
			const key = $(this).attr('data-k');
			self.openFieldEditDialog(key);
		});

		$content.find('#det-delete-btn').on('click', function () {
			if (self.active_contact) {
				frappe.confirm('Are you sure you want to delete this contact?', () => {
					frappe.call({
						method: 'frappe.client.delete',
						args: {
							doctype: 'Contact',
							name: self.active_contact.name
						},
						callback: (r) => {
							frappe.show_alert({
								message: __('Contact deleted successfully'),
								indicator: 'red'
							});
							frappe.set_route('contact-list');
						}
					});
				});
			}
		});

		/* ---------- wizard stepper ---------- */
		self.renderModalEmails = function () {
			const list = $content.find('#cm-emails-list');
			list.empty();
			self.contactEmails.forEach((e, idx) => {
				const $item = $(`
					<div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #fafbfe; border: 1px solid var(--ct-line); border-radius: 8px; font-size: 12.5px;">
						<span style="font-weight: 500; color: var(--ct-ink); display: flex; align-items: center; gap: 6px;"><i class="ti ti-mail" style="color: var(--ct-primary); font-size: 14px;"></i>${e.email_id}</span>
						<div style="display: flex; align-items: center; gap: 10px;">
							${e.is_primary ? "<span class='status-badge status-open' style='font-size: 9px; padding: 2px 6px; font-weight: 700; text-transform: uppercase;'>Primary</span>" : ""}
							<i class="ti ti-x rm-email" data-idx="${idx}" style="cursor: pointer; color: var(--ct-ink-faint);"></i>
						</div>
					</div>
				`);
				list.append($item);
			});
		};

		self.renderModalPhones = function () {
			const list = $content.find('#cm-phones-list');
			list.empty();
			self.contactPhones.forEach((p, idx) => {
				let details = [];
				if (p.is_primary_phone) details.push("Phone");
				if (p.is_primary_mobile_no) details.push("Mobile");
				const badge = details.length ? `<span class='status-badge status-open' style='font-size: 9px; padding: 2px 6px; font-weight: 700; text-transform: uppercase;'>Primary ${details.join("/")}</span>` : "";
				const $item = $(`
					<div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #fafbfe; border: 1px solid var(--ct-line); border-radius: 8px; font-size: 12.5px;">
						<span style="font-weight: 500; color: var(--ct-ink); display: flex; align-items: center; gap: 6px;"><i class="ti ti-phone" style="color: var(--ct-primary); font-size: 14px;"></i>${p.phone}</span>
						<div style="display: flex; align-items: center; gap: 10px;">
							${badge}
							<i class="ti ti-x rm-phone" data-idx="${idx}" style="cursor: pointer; color: var(--ct-ink-faint);"></i>
						</div>
					</div>
				`);
				list.append($item);
			});
		};

		$content.find('#cm-new-email-add-btn').on('click', function () {
			const val = $content.find('#cm-new-email').val().trim();
			const isPri = $content.find('#cm-new-email-primary').is(':checked');
			if (!val) {
				frappe.msgprint(__('Please enter an email address.'));
				return;
			}
			if (isPri) {
				self.contactEmails.forEach(e => e.is_primary = false);
			}
			if (self.contactEmails.some(e => e.email_id.toLowerCase() === val.toLowerCase())) {
				frappe.msgprint(__('Email address already added.'));
				return;
			}
			self.contactEmails.push({ email_id: val, is_primary: isPri || (self.contactEmails.length === 0) });
			$content.find('#cm-new-email').val('');
			$content.find('#cm-new-email-primary').prop('checked', false);
			self.renderModalEmails();
		});

		$content.find('#cm-new-phone-add-btn').on('click', function () {
			const val = $content.find('#cm-new-phone').val().trim();
			const isPriPhone = $content.find('#cm-new-phone-primary-phone').is(':checked');
			const isPriMobile = $content.find('#cm-new-phone-primary-mobile').is(':checked');
			if (!val) {
				frappe.msgprint(__('Please enter a phone number.'));
				return;
			}
			if (isPriPhone) {
				self.contactPhones.forEach(p => p.is_primary_phone = false);
			}
			if (isPriMobile) {
				self.contactPhones.forEach(p => p.is_primary_mobile_no = false);
			}
			if (self.contactPhones.some(p => p.phone === val)) {
				frappe.msgprint(__('Phone number already added.'));
				return;
			}
			self.contactPhones.push({
				phone: val,
				is_primary_phone: isPriPhone || (self.contactPhones.length === 0),
				is_primary_mobile_no: isPriMobile || (self.contactPhones.length === 0)
			});
			$content.find('#cm-new-phone').val('');
			$content.find('#cm-new-phone-primary-phone').prop('checked', false);
			$content.find('#cm-new-phone-primary-mobile').prop('checked', false);
			self.renderModalPhones();
		});

		$content.find('#cm-emails-list').on('click', '.rm-email', function () {
			const idx = parseInt($(this).attr('data-idx'));
			self.contactEmails.splice(idx, 1);
			self.renderModalEmails();
		});

		$content.find('#cm-phones-list').on('click', '.rm-phone', function () {
			const idx = parseInt($(this).attr('data-idx'));
			self.contactPhones.splice(idx, 1);
			self.renderModalPhones();
		});

		$content.find('#cm-add-link-btn').on('click', function () {
			self.addLinkRow();
		});

		$content.find('#linkRep').on('click', '.rm-link', function () {
			if ($content.find('#linkRep .ct-repItem').length > 1) {
				$(this).closest('.ct-repItem').remove();
			} else {
				const $row = $(this).closest('.ct-repItem');
				const dtCtrl = $row.data('doctypeControl');
				const nmCtrl = $row.data('nameControl');
				if (dtCtrl) dtCtrl.set_value('');
				if (nmCtrl) nmCtrl.set_value('');
			}
		});

		let step = 0;
		const MAX = 4;
		const steps = $content.find('#steps .ct-step');
		const panes = $content.find('.ct-pane');
		const nextB = $content.find('#wizNext');
		const backB = $content.find('#wizBack');
		const stat = $content.find('#wizStat');

		function goStep(n) {
			step = Math.max(0, Math.min(MAX, n));
			steps.each(function (i) {
				$(this).toggleClass('ct-step-active', i === step);
				$(this).toggleClass('ct-step-done', i < step);
			});
			panes.each(function (i) {
				$(this).toggleClass('ct-pane-show', i === step);
			});
			if (step === 0) {
				backB.hide();
			} else {
				backB.show();
			}
			if (step === MAX) {
				nextB.html('<i class="ti ti-check"></i> Create contact');
			} else {
				nextB.html('Continue <i class="ti ti-arrow-right"></i>');
			}
			stat.text('Step ' + (step + 1) + ' of ' + (MAX + 1));
			if (step === 4) {
				self.render_wiz_review();
			}
		}

		nextB.on('click', function () {
			if (step === 0) {
				const fname = document.getElementById('cm-first-name').value.trim();
				if (!fname) {
					frappe.msgprint(__('First name is required.'));
					return;
				}
			}
			if (step === MAX) {
				self.create_contact();
				return;
			}
			goStep(step + 1);
		});

		backB.on('click', function () {
			goStep(step - 1);
		});

		steps.each(function () {
			$(this).on('click', function () {
				const destStep = parseInt($(this).attr('data-i'), 10);
				if (destStep > step) {
					const fname = document.getElementById('cm-first-name').value.trim();
					if (!fname) {
						frappe.msgprint(__('First name is required.'));
						return;
					}
				}
				goStep(destStep);
			});
		});

	}

	setPageTitle(title) {
		document.title = title;
		this.page.set_title(title);
	}

	bindActionDropdown() {
		$(document).off("click.msgclose");

		$(document).on("click.msgclose", ".btn-modal-close", function (e) {
			e.preventDefault();
			e.stopPropagation();

			if (frappe.msg_dialog && frappe.msg_dialog.hide) {
				frappe.msg_dialog.hide();
			}
		});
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

	syncPlaceholder(select) {
		if (!select) return;
		if (!select.value) select.classList.add('placeholder');
		else select.classList.remove('placeholder');
	}
}
