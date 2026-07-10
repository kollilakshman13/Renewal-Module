
frappe.pages['customcalendar'].on_page_load = function (wrapper) {
	new customcalendarpage(wrapper);
};

frappe.pages['customcalendar'].on_page_show = function (wrapper) {
	//console.log("🔄 Tickets page showing", wrapper);
	console.log("🔄 customcalendar page showing");
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	const ensureFullCalendarCss = () => {
		if (!document.querySelector('link[data-fullcalendar-css="1"]')) {
			const link = document.createElement("link");
			link.rel = "stylesheet";
			link.href = "https://cdn.jsdelivr.net/npm/fullcalendar@6.1.7/index.global.min.css";
			link.setAttribute("data-fullcalendar-css", "1");
			document.head.appendChild(link);
		}
	};
	const ensureSupportLayoutLoaded = (cb) => {
		const scriptsToLoad = [];
		if (typeof loadSupportLayout !== "function") {
			scriptsToLoad.push("/assets/renewal_module/js/issue_themes/support_layout2.js");
		}
		if (typeof FullCalendar === "undefined") {
			scriptsToLoad.push("https://cdn.jsdelivr.net/npm/fullcalendar@6.1.7/index.global.min.js");
		}

		if (!scriptsToLoad.length) {
			ensureFullCalendarCss();
			return cb();
		}

		frappe.require(scriptsToLoad, () => {
			ensureFullCalendarCss();
			setTimeout(cb, 10);
		});
		frappe.require([
			"/assets/renewal_module/css/issue_themes/support_theme2.css"
		]);
	};
	ensureSupportLayoutLoaded(() => {
		loadSupportLayout(pageWrapper, () => {
			if (!frappe.customcalendar_page || frappe.customcalendar_page.wrapper !== pageWrapper) {
				frappe.customcalendar_page = new customcalendarpage(pageWrapper);
			}
			frappe.customcalendar_page.render();
		});
	});
};

class customcalendarpage {
	constructor(wrapper) {
		this.wrapper = wrapper;
		this.calendar = null;
		this.draggable = null;
		this.source_keys = ["holidays", "appointments", "call_lists", "tasks"];
		this.selectedUsers = [frappe.session.user];
		this.userControl = null;
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "Calendar",
			single_column: true,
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
			$content.empty().append(frappe.customcalendar_page_template.body);
			this.userControl = null;
			this.initUserFilter();
			this.handleRoute();

		};

		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "customcalendar"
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

	handleRoute() {
		this.setActiveSidebar();
		this.calendarview();
	}

	getSelectedUsers() {
		const users = Array.from(
			new Set(
				(this.selectedUsers || [])
					.map((user) => String(user || "").trim())
					.filter(Boolean)
			)
		);
		return users.length ? users : [frappe.session.user];
	}

	getUserDisplayName(user) {
		const info = frappe.boot?.user_info?.[user] || frappe.user_info?.[user] || {};
		return info.full_name || info.fullname || user;
	}

	renderSelectedUsers() {
		const wrap = document.getElementById("calendar-selected-users");
		if (!wrap) return;

		const esc = frappe.utils.escape_html;
		const users = this.getSelectedUsers();
		wrap.innerHTML = users.map((user) => `
			<span class="badge bg-light text-dark border d-inline-flex align-items-center gap-1 me-1 mb-1 px-2 py-1">
				<span>${esc(this.getUserDisplayName(user))}</span>
				<button type="button" class="btn btn-link p-0 text-muted text-decoration-none remove-calendar-user" data-user="${esc(user)}" aria-label="Remove user">&times;</button>
			</span>
		`).join("");

		wrap.querySelectorAll(".remove-calendar-user").forEach((btn) => {
			btn.onclick = () => {
				const user = btn.getAttribute("data-user");
				this.selectedUsers = this.getSelectedUsers().filter((item) => item !== user);
				if (!this.selectedUsers.length) {
					this.selectedUsers = [frappe.session.user];
				}
				this.renderSelectedUsers();
				if (this.calendar) this.calendar.refetchEvents();
			};
		});
	}

	initUserFilter() {
		const fieldWrapper = document.getElementById("calendar-user-link-field");
		const addBtn = document.getElementById("calendar-add-user-btn");
		const resetBtn = document.getElementById("calendar-reset-users-btn");
		if (!fieldWrapper || !addBtn || !resetBtn) return;

		fieldWrapper.innerHTML = "";
		this.userControl = frappe.ui.form.make_control({
			parent: fieldWrapper,
			df: {
				fieldname: "calendar_user",
				fieldtype: "Link",
				options: "User",
				placeholder: "Select user"
			},
			render_input: true
		});
		this.userControl.refresh();
		if (this.userControl.$input) {
			this.userControl.$input.attr("placeholder", "Select user to add");
		}

		addBtn.onclick = () => {
			const user = String(this.userControl?.get_value() || "").trim();
			if (!user) {
				frappe.show_alert({ message: __("Select a user first"), indicator: "orange" }, 4);
				return;
			}

			if (!this.getSelectedUsers().includes(user)) {
				this.selectedUsers = [...this.getSelectedUsers(), user];
				if (this.calendar) this.calendar.refetchEvents();
			}
			this.userControl.set_value("");
			this.renderSelectedUsers();
		};

		resetBtn.onclick = () => {
			this.selectedUsers = [frappe.session.user];
			if (this.userControl) this.userControl.set_value("");
			this.renderSelectedUsers();
			if (this.calendar) this.calendar.refetchEvents();
		};

		this.renderSelectedUsers();
	}

	getActivityDateTimeDefaults(type = "General") {
		const base = new Date();
		base.setSeconds(0, 0);
		const end = new Date(base.getTime() + ((type === "Calls" ? 30 : 60) * 60000));
		const pad = (value) => String(value).padStart(2, "0");
		const fmtDate = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
		const fmtTime = (dt) => `${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
		return {
			start_date: fmtDate(base),
			start_time: fmtTime(base),
			end_date: fmtDate(end),
			end_time: fmtTime(end),
			scheduled_time: `${fmtDate(base)} ${fmtTime(base)}:00`
		};
	}

	async getEnabledUsers() {
		if (Array.isArray(this._enabledUsersCache) && this._enabledUsersCache.length) {
			return this._enabledUsersCache;
		}

		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.ticketss.ticketss.get_enabled_users",
				silent: true
			});
			this._enabledUsersCache = Array.isArray(res?.message) ? res.message : [];
		} catch (err) {
			console.error("Failed to load enabled users:", err);
			this._enabledUsersCache = [];
		}

		return this._enabledUsersCache;
	}

	async getCustomerSalesPerson(customer) {
		if (!customer) return "";
		try {
			const res = await frappe.call({
				method: "renewal_module.custom_module.page.ticketss.ticketss.get_customer_sales_person",
				args: { customer },
				silent: true
			});
			return res?.message || "";
		} catch (err) {
			console.error("Failed to load sales person:", err);
			return "";
		}
	}

	async openNewTaskDialog() {
		const me = this;
		const users = await this.getEnabledUsers();
		const defaults = this.getActivityDateTimeDefaults("Tasks");

		const d = frappe.prompt([
			{ label: "Subject", fieldname: "subject", fieldtype: "Data", reqd: true },
			{
				label: "Assign To",
				fieldname: "assign_to",
				fieldtype: "MultiSelect",
				options: users.map((u) => ({
					label: u.full_name || u.name || u.email,
					value: u.email,
					description: u.name
				}))
			},
			{ label: "Description", fieldname: "description", fieldtype: "Small Text" },
			{ label: "Expected End Date", fieldname: "exp_end_date", fieldtype: "Date", default: defaults.end_date }
		], async function (values) {
			let selected = values.assign_to || [];
			if (typeof selected === "string") {
				selected = selected.split(",").map((v) => v.trim()).filter(Boolean);
			}

			const childRows = selected.map((email) => ({ user: email }));
			await frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "Task",
						subject: values.subject,
						description: values.description || "",
						exp_start_date: defaults.start_date,
						exp_end_date: values.exp_end_date || defaults.end_date,
						custom_users: childRows
					}
				}
			});

			frappe.show_alert({ message: __("Task created"), indicator: "green" }, 4);
			if (me.calendar) me.calendar.refetchEvents();
		}, "New Task");

		return d;
	}

	async openNewCallDialog() {
		const me = this;
		const defaults = this.getActivityDateTimeDefaults("Calls");
		let selectedCustomer = "";
		let callNameControl = null;

		const d = new frappe.ui.Dialog({
			title: "New Call List",
			fields: [
				{ label: "Subject", fieldname: "subject", fieldtype: "Data", reqd: true },
				{ fieldtype: "Section Break" },
				{ label: "Related To", fieldname: "related_to", fieldtype: "Select", options: ["Customer", "Contact"], default: "Customer" },
				{ fieldtype: "Column Break" },
				{ label: "Full Name", fieldname: "name1_html", fieldtype: "HTML" },
				{ fieldtype: "Section Break" },
				{ label: "Start Date", fieldname: "start_date", fieldtype: "Date", default: defaults.start_date },
				{ fieldtype: "Column Break" },
				{ label: "Start Time", fieldname: "start_timing", fieldtype: "Time", default: defaults.start_time },
				{ fieldtype: "Section Break" },
				{ label: "End Date", fieldname: "end_date", fieldtype: "Date", default: defaults.end_date },
				{ fieldtype: "Column Break" },
				{ label: "End Time", fieldname: "end_timing", fieldtype: "Time", default: defaults.end_time },
				{ fieldtype: "Section Break" },
				{ label: "Status", fieldname: "status", fieldtype: "Select", options: ["Held", "Scheduled", "Cancelled"], default: "Held" },
				{ fieldtype: "Section Break" },
				{ label: "Description", fieldname: "description", fieldtype: "Small Text" }
			],
			primary_action_label: "Create",
			primary_action: async () => {
				const v = d.get_values();
				if (!v) return;

				const relatedTo = v.related_to || "Customer";
				const name1 = callNameControl?.get_value?.() || "";
				if (!v.subject || !name1) {
					frappe.msgprint(__((relatedTo === "Contact") ? "Please select a contact." : "Please select a customer."));
					return;
				}

				if (relatedTo === "Customer") {
					selectedCustomer = name1;
				}
				const salesPerson = relatedTo === "Customer"
					? await me.getCustomerSalesPerson(name1)
					: (selectedCustomer ? await me.getCustomerSalesPerson(selectedCustomer) : "");

				const insert = await frappe.call({
					method: "frappe.client.insert",
					args: {
						doc: {
							doctype: "Call List",
							subject: v.subject,
							name1,
							related_to: relatedTo,
							status: v.status || "Held",
							description: v.description || "",
							custom_date: frappe.datetime.get_today(),
							start_date: v.start_date || defaults.start_date,
							end_date: v.end_date || defaults.end_date,
							start_timing: v.start_timing || defaults.start_time,
							end_timing: v.end_timing || defaults.end_time,
							custom_sales_person: salesPerson
						}
					}
				});

				const callName = insert?.message?.name;
				if (callName) {
					try {
						const userInfo = await frappe.call({
							method: "frappe.client.get_value",
							args: {
								doctype: "User",
								filters: { name: frappe.session.user },
								fieldname: ["full_name", "email", "mobile_no", "phone"]
							},
							silent: true
						});
						const u = userInfo?.message || {};
						await frappe.call({
							method: "frappe.client.insert",
							args: {
								doc: {
									parent: callName,
									parenttype: "Call List",
									parentfield: "sales_team",
									doctype: "Sales Team",
									sales_person: u.full_name || frappe.session.user,
									mobile_no: u.mobile_no || u.phone,
									email_id: u.email
								}
							},
							silent: true
						});
					} catch (err) {
						console.warn("Sales team row was not added:", err);
					}
				}

				d.hide();
				frappe.show_alert({ message: __("Call created"), indicator: "green" }, 4);
				if (me.calendar) me.calendar.refetchEvents();
			}
		});

		const renderDialogNameControl = () => {
			const relatedTo = d.get_value("related_to") || "Customer";
			const wrapper = d.fields_dict.name1_html.wrapper;
			wrapper.innerHTML = "";

			callNameControl = frappe.ui.form.make_control({
				parent: wrapper,
				df: {
					fieldtype: "Link",
					fieldname: "name1",
					label: "",
					options: relatedTo,
					reqd: true,
					onchange: () => {
						if (relatedTo === "Customer") {
							selectedCustomer = callNameControl?.get_value?.() || selectedCustomer;
						}
					}
				},
				render_input: true,
			});
			callNameControl.refresh();

			if (relatedTo === "Contact") {
				callNameControl.get_query = function () {
					const filters = {};
					if (selectedCustomer) {
						filters.link_doctype = "Customer";
						filters.link_name = selectedCustomer;
					}
					return {
						query: "frappe.contacts.doctype.contact.contact.contact_query",
						filters,
					};
				};
				callNameControl.set_value("");
			} else {
				callNameControl.set_value(selectedCustomer || "");
			}
		};

		d.show();
		renderDialogNameControl();
		d.fields_dict.related_to.$input.off("change.customcalendarCall").on("change.customcalendarCall", () => {
			renderDialogNameControl();
		});
	}

	async openNewAppointmentDialog() {
		const me = this;
		const users = await this.getEnabledUsers();
		const defaults = this.getActivityDateTimeDefaults("Appointments");

		const d = frappe.prompt([
			{ label: "Appointment With", fieldname: "appointment_with", fieldtype: "Select", options: ["Customer", "Lead"], default: "Customer" },
			{ fieldtype: "Column Break" },
			{ label: "Party", fieldname: "party", fieldtype: "Dynamic Link", options: "appointment_with" },
			{ fieldtype: "Section Break" },
			{ label: "Name", fieldname: "customer_name", fieldtype: "Data", reqd: true },
			{ label: "Email", fieldname: "customer_email", fieldtype: "Data", reqd: true },
			{ fieldtype: "Column Break" },
			{ label: "Phone Number", fieldname: "customer_phone_number", fieldtype: "Data" },
			{ fieldtype: "Section Break" },
			{ label: "Start Date", fieldname: "custom_start_date", fieldtype: "Date", reqd: true, default: defaults.start_date },
			{ fieldtype: "Column Break" },
			{ label: "Start Time", fieldname: "custom_start_time", fieldtype: "Time", reqd: true, default: defaults.start_time },
			{ fieldtype: "Section Break" },
			{ label: "End Date", fieldname: "custom_end_date", fieldtype: "Date", reqd: true, default: defaults.end_date },
			{ fieldtype: "Column Break" },
			{ label: "End Time", fieldname: "custom_end_time", fieldtype: "Time", reqd: true, default: defaults.end_time },
			{ fieldtype: "Section Break" },
			{
				label: "Participants",
				fieldname: "custom_participants",
				fieldtype: "MultiSelect",
				options: users.map((u) => ({ label: u.full_name || u.name || u.email, value: u.email, description: u.name })),
				reqd: true,
			},
			{ fieldtype: "Section Break" },
			{ label: "Details", fieldname: "customer_details", fieldtype: "Long Text" }
		], async function (values) {
			const rawParticipants = Array.isArray(values.custom_participants)
				? values.custom_participants
				: String(values.custom_participants || "").split(",").map((value) => value.trim()).filter(Boolean);
			const participants = rawParticipants.map((user) => ({ user }));

			await frappe.call({
				method: "frappe.client.insert",
				args: {
					doc: {
						doctype: "Appointment",
						appointment_with: values.appointment_with,
						party: values.party,
						customer_name: values.customer_name,
						customer_phone_number: values.customer_phone_number,
						customer_email: values.customer_email,
						scheduled_time: `${values.custom_start_date || defaults.start_date} ${values.custom_start_time || defaults.start_time}:00`,
						custom_participants: participants,
						customer_details: values.customer_details,
						custom_start_date: values.custom_start_date || defaults.start_date,
						custom_start_time: values.custom_start_time || defaults.start_time,
						custom_end_date: values.custom_end_date || defaults.end_date,
						custom_end_time: values.custom_end_time || defaults.end_time,
					}
				}
			});

			frappe.show_alert({ message: __("Appointment created"), indicator: "green" }, 4);
			if (me.calendar) me.calendar.refetchEvents();
		}, "New Appointment");

		return d;
	}

	getSelectedSources() {
		const selected = [];
		this.source_keys.forEach((key) => {
			const el = document.querySelector(`#cal-source-${key}`);
			if (el && el.checked) selected.push(key);
		});
		return selected.length ? selected : this.source_keys.slice();
	}

	updateSourceSummary(summary = {}) {
		const map = {
			holidays: "calendar-count-holidays",
			appointments: "calendar-count-appointments",
			call_lists: "calendar-count-call_lists",
			tasks: "calendar-count-tasks"
		};

		Object.keys(map).forEach((key) => {
			const el = document.getElementById(map[key]);
			if (el) el.textContent = String(summary[key] || 0);
		});
	}

	renderUpcomingItems(events) {
		const list = document.getElementById("external-events");
		if (!list) return;

		const sorted = (events || [])
			.filter(ev => ev && ev.start)
			.sort((a, b) => new Date(a.start) - new Date(b.start))
			.slice(0, 8);

		if (!sorted.length) {
			list.innerHTML = `<div class="text-muted small">No events in selected range.</div>`;
			return;
		}

		const esc = (s) => String(s || "")
			.replace(/&/g, "&amp;")
			.replace(/</g, "&lt;")
			.replace(/>/g, "&gt;")
			.replace(/\"/g, "&quot;")
			.replace(/'/g, "&#039;");

		const sourceLabelMap = {
			holiday: "Holiday",
			appointment: "Appointment",
			call_list: "Call",
			task: "Task"
		};

		list.innerHTML = sorted.map((ev) => {
			const route = ev.extendedProps?.route || "";
			const source = ev.extendedProps?.source || "";
			const sourceLabel = sourceLabelMap[source] || "Event";
			const dt = new Date(ev.start);
			const hasTime = !!(ev.start && String(ev.start).includes("T"));
			const when = isNaN(dt.getTime()) ? "" : (hasTime
				? dt.toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })
				: dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }));
			return `
				<div class="external-event dynamic-calendar-event" data-route="${esc(route)}" title="${esc(ev.title)}">
					<div class="calendar-upcoming-topline">
						<span class="calendar-source-badge src-${esc(source)}">${esc(sourceLabel)}</span>
					</div>
					<div class="fw-semibold calendar-upcoming-title">${esc(ev.title)}</div>
					<div class="text-muted small">${esc(when)}</div>
				</div>
			`;
		}).join("");
	}

	async fetchCalendarEvents(fetchInfo, successCallback, failureCallback) {
		try {
			const selectedSources = this.getSelectedSources();
			const r = await frappe.call({
				method: "renewal_module.custom_module.page.customcalendar.customcalendar.get_calendar_events",
				args: {
					start: fetchInfo.startStr,
					end: fetchInfo.endStr,
					sources: JSON.stringify(selectedSources),
					users: JSON.stringify(this.getSelectedUsers())
				}
			});

			const payload = r?.message || {};
			const events = Array.isArray(payload.events) ? payload.events : [];
			this.updateSourceSummary(payload.summary || {});
			this.renderUpcomingItems(events);
			successCallback(events);
		} catch (e) {
			console.error("Calendar events fetch error:", e);
			frappe.show_alert({ message: __("Unable to load calendar events"), indicator: "red" });
			failureCallback(e);
		}
	}

	bindCalendarActions() {
		const refreshBtn = document.getElementById("customcalendar-refresh-btn");
		if (refreshBtn) {
			refreshBtn.onclick = () => {
				if (this.calendar) this.calendar.refetchEvents();
			};
		}

		const createAppointmentBtn = document.getElementById("customcalendar-create-appointment");
		if (createAppointmentBtn) {
			createAppointmentBtn.onclick = async (e) => {
				e.preventDefault();
				await this.openNewAppointmentDialog();
			};
		}

		const createCallBtn = document.getElementById("customcalendar-create-call");
		if (createCallBtn) {
			createCallBtn.onclick = async (e) => {
				e.preventDefault();
				await this.openNewCallDialog();
			};
		}

		const createTaskBtn = document.getElementById("customcalendar-create-task");
		if (createTaskBtn) {
			createTaskBtn.onclick = async (e) => {
				e.preventDefault();
				await this.openNewTaskDialog();
			};
		}

		const createBtn = document.getElementById("customcalendar-create-event");
		if (createBtn && !createAppointmentBtn && !createCallBtn && !createTaskBtn) {
			createBtn.onclick = async () => {
				await this.openNewAppointmentDialog();
			};
		}

		this.source_keys.forEach((key) => {
			const el = document.getElementById(`cal-source-${key}`);
			if (!el) return;
			el.onchange = () => {
				if (this.calendar) this.calendar.refetchEvents();
			};
		});

		const list = document.getElementById("external-events");
		if (list) {
			list.onclick = (e) => {
				const row = e.target.closest(".dynamic-calendar-event");
				if (!row) return;
				const route = row.getAttribute("data-route");
				if (route) window.location.href = route;
			};
		}
	}

	calendarview() {
		const calendarEl = document.getElementById("calendar");

		if (!calendarEl || typeof FullCalendar === "undefined") {
			return;
		}

		if (this.calendar) {
			this.calendar.destroy();
			this.calendar = null;
		}

		this.bindCalendarActions();

		this.calendar = new FullCalendar.Calendar(calendarEl, {
			initialView: "dayGridMonth",
			editable: false,
			droppable: false,
			nowIndicator: true,
			expandRows: true,
			height: "auto",
			dayMaxEvents: true,
			dayMaxEventRows: 3,
			moreLinkClick: "popover",
			slotEventOverlap: false,
			eventMaxStack: 2,
			eventTimeFormat: {
				hour: "2-digit",
				minute: "2-digit",
				hour12: false,
				meridiem: false
			},
			views: {
				dayGridMonth: {
					dayMaxEvents: 3,
					dayMaxEventRows: 3,
				},
				timeGridWeek: {
					slotMinTime: "07:00:00",
					slotMaxTime: "21:00:00",
					dayMaxEvents: 4,
				},
				timeGridDay: {
					slotMinTime: "07:00:00",
					slotMaxTime: "21:00:00",
					dayMaxEvents: 5,
				}
			},
			headerToolbar: {
				left: "prev,next today",
				center: "title",
				right: "dayGridMonth,timeGridWeek,timeGridDay,listMonth"
			},
			events: (fetchInfo, successCallback, failureCallback) => {
				this.fetchCalendarEvents(fetchInfo, successCallback, failureCallback);
			},
			eventClick: (info) => {
				const props = info.event.extendedProps || {};
				if (props.route) {
					window.location.href = props.route;
				}
			},
			eventDidMount: (info) => {
				const startText = info.event.start ? frappe.datetime.str_to_user(info.event.start) : "";
				info.el.setAttribute("title", `${info.event.title}${startText ? `\n${startText}` : ""}`);
			}
		});

		this.calendar.render();
	}

}

frappe.customcalendar_page_template = {
	body: `
		<div class="customcalendar-page">

			<div class="page-title-head d-flex align-items-center mb-3">
				<div class="flex-grow-1">
					<h4 class="fw-bold m-0">Calendar</h4>
				</div>
				<div class="text-end">
					<ol class="breadcrumb m-0">
						<li class="breadcrumb-item active">Calendar</li>
					</ol>
				</div>
			</div>

			<!-- Content Row -->
			<div class="d-flex gap-2 flex-wrap flex-lg-nowrap customcalendar-content-row">

				<!-- LEFT PANEL -->
				<div class="card rounded-end-0 customcalendar-left-panel">
					<div class="card-body">

						<div class="dropdown mb-3">
							<button id="customcalendar-create-event" class="btn btn-primary w-100 dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false">
								+ Create New Event
							</button>
							<div class="dropdown-menu w-100">
								<button id="customcalendar-create-appointment" class="dropdown-item" type="button">New Appointment</button>
								<button id="customcalendar-create-call" class="dropdown-item" type="button">New Call List</button>
								<button id="customcalendar-create-task" class="dropdown-item" type="button">New Task</button>
							</div>
						</div>

						<button id="customcalendar-refresh-btn" class="btn btn-light w-100 mb-3" type="button">
							Refresh Data
						</button>

						<div class="mb-3">
							<label class="form-label fw-semibold mb-1">Users</label>
							<div id="calendar-user-link-field"></div>
							<div class="d-flex gap-2 mt-2">
								<button id="calendar-add-user-btn" class="btn btn-sm btn-outline-primary" type="button">Add User</button>
								<button id="calendar-reset-users-btn" class="btn btn-sm btn-outline-secondary" type="button">Reset</button>
							</div>
							<div id="calendar-selected-users" class="mt-2"></div>
							<div class="text-muted small mt-1">Show holidays, appointments, calls and tasks for selected users.</div>
						</div>

						<div class="mb-3">
							<label class="d-flex align-items-center gap-2 mb-1"><input id="cal-source-holidays" type="checkbox" checked> Holidays <span id="calendar-count-holidays" class="badge bg-light text-dark">0</span></label>
							<label class="d-flex align-items-center gap-2 mb-1"><input id="cal-source-appointments" type="checkbox" checked> Appointments <span id="calendar-count-appointments" class="badge bg-light text-dark">0</span></label>
							<label class="d-flex align-items-center gap-2 mb-1"><input id="cal-source-call_lists" type="checkbox" checked> Calls <span id="calendar-count-call_lists" class="badge bg-light text-dark">0</span></label>
							<label class="d-flex align-items-center gap-2"><input id="cal-source-tasks" type="checkbox" checked> Tasks <span id="calendar-count-tasks" class="badge bg-light text-dark">0</span></label>
						</div>

						<div id="external-events">
							<div class="text-muted small">Loading upcoming events...</div>
						</div>

					</div>
				</div>

				<!-- CALENDAR -->
				<div class="card flex-grow-1 rounded-start-0 border-start-0 customcalendar-right-panel">
					<div class="card-body">
						<div id="calendar"></div>
					</div>
				</div>

			</div>

		</div>

		
	`
};