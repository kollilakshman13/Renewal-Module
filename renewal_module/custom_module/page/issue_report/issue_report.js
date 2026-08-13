frappe.pages['issue-report'].on_page_load = function (wrapper) {
	new issuereportpage(wrapper);
};

frappe.pages['issue-report'].on_page_show = function (wrapper) {
	const pageWrapper = wrapper || $(".page")[0] || document.body;
	$("body").attr("data-route", "issue-report");
	ensureIssueReportAssets();
	bindIssueReportModalCloseHandlers();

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
			if (!frappe.issue_report_page || frappe.issue_report_page.wrapper !== pageWrapper) {
				frappe.issue_report_page = new issuereportpage(pageWrapper);
			}
			frappe.issue_report_page.render();
		});
	});
};

function ensureIssueReportAssets() {
	if (!document.querySelector('link[data-issue-report-fonts="1"]')) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
		link.setAttribute("data-issue-report-fonts", "1");
		document.head.appendChild(link);
	}

	if (!document.querySelector('link[data-issue-report-tabler-icons="1"]')) {
		const tabler = document.createElement("link");
		tabler.rel = "stylesheet";
		tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
		tabler.setAttribute("data-issue-report-tabler-icons", "1");
		document.head.appendChild(tabler);
	}
}

let issueReportModalCloseHandlersBound = false;

function bindIssueReportModalCloseHandlers() {
	if (issueReportModalCloseHandlersBound) return;
	issueReportModalCloseHandlersBound = true;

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
		.off("click.issueReportModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
		.on("click.issueReportModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

function escapeHTML(val) {
	if (val === undefined || val === null || val === '') return '';
	return val.toString()
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

class issuereportpage {
	constructor(wrapper) {
		this.wrapper = $(wrapper);
		this.page = frappe.ui.make_app_page({
			parent: wrapper,
			title: "Issue Report",
			single_column: true,
		});

		// Initialize global filter state
		const today = new Date();
		const year = today.getFullYear();
		const month = String(today.getMonth() + 1).padStart(2, '0');
		const lastDay = new Date(year, today.getMonth() + 1, 0).getDate();

		const isAdmin = (frappe.user_roles || []).includes("System Manager") || 
		                (frappe.user_roles || []).includes("Arya - Accounts Manager") || 
		                (frappe.user_roles || []).includes("Renewal Manager");

		this.filters = {
			from_date: `${year}-${month}-01`,
			to_date: `${year}-${month}-${String(lastDay).padStart(2, '0')}`,
			status: "All Statuses",
			priority: "All Priorities",
			assigned_to: isAdmin ? "All Agents" : "Me",
			salesperson: isAdmin ? "All Salespersons" : "Me",
			period: "This Month"
		};

		this.activeReport = "summary";
		this.summaryCardFilter = "all";
		this.data = null;
		this.pageSize = {
			summary: 20,
			sla: 20,
			resolution: 20,
			customer: 20
		};
		this.pageNumber = {
			summary: 1,
			sla: 1,
			resolution: 1,
			customer: 1
		};
	}

	getPageSize(reportId) {
		if (typeof this.pageSize === "object" && this.pageSize !== null) {
			return this.pageSize[reportId] || 20;
		}
		return this.pageSize || 20;
	}

	render() {
		const waitForContent = () => {
			const $content = $("#support-page-content");
			if (!$content.length) {
				setTimeout(waitForContent, 50);
				return;
			}
			$content.empty().append(frappe.render_template("issue_report", {}));
			$content.find("#rpt-summary .c-blue").addClass("selected");
			this.$content = $content;
			this.setActiveSidebar();
			this.initFilterValues();
			this.bindFilterEvents();
			this.loadData();
		};
		waitForContent();
	}

	setActiveSidebar() {
		const route = frappe.get_route();
		const baseRoute = route[0]; // "issue-report"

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

	initFilterValues() {
		$(".filter-from-date").val(this.filters.from_date);
		$(".filter-to-date").val(this.filters.to_date);
		$(".filter-status").val(this.filters.status);
		$(".filter-priority").val(this.filters.priority);
	}

	loadData() {
		frappe.call({
			method: "renewal_module.custom_module.page.issue_report.issue_report.get_report_data",
			args: {
				from_date: this.filters.from_date,
				to_date: this.filters.to_date,
				status: this.filters.status,
				priority: this.filters.priority,
				assigned_to: this.filters.assigned_to,
				salesperson: this.filters.salesperson,
				period: this.filters.period
			},
			callback: (r) => {
				if (r.message) {
					this.data = r.message;
					this.roleContext = r.message.role_context || { role: "agent", label: "My Tickets Only", user_name: "", team_members: [], user_email: "", user_sp_name: "" };

					if (this.filters.assigned_to === "Me") {
						if (this.roleContext.role === "admin") {
							this.filters.assigned_to = "All Agents";
						} else if (this.roleContext.is_technical_user) {
							this.filters.assigned_to = this.roleContext.user_email || frappe.session.user;
						} else {
							this.filters.assigned_to = "All Agents";
						}
					}
					if (this.filters.salesperson === "Me") {
						if (this.roleContext.role === "admin") {
							this.filters.salesperson = "All Salespersons";
						} else if (this.roleContext.user_sp_name) {
							this.filters.salesperson = this.roleContext.user_sp_name;
						} else {
							this.filters.salesperson = "All Salespersons";
						}
					}

					this.updateFiltersDropdowns();
					this.renderActiveReport();
					this.updateSummaryStrips();

				}
			}
		});
	}

	updateFiltersDropdowns() {
		if (!this.data) return;

		const role = (this.roleContext || {}).role || "agent";
		const assignedSelects = $(".filter-assigned");
		const currentAssigned = this.filters.assigned_to;

		assignedSelects.each((idx, select) => {
			const $el = $(select);
			const isTechFilter = this.activeReport === "tech";
			$el.empty().append(isTechFilter ? '<option value="All Agents">All Technicians</option>' : '<option value="All Agents">All Agents</option>');
			this.data.agents.forEach(agent => {
				$el.append(`<option value="${escapeHTML(agent.email)}">${escapeHTML(agent.name)}</option>`);
			});
			$el.val(currentAssigned);
		});

		const spSelects = $(".filter-salesperson");
		const currentSp = this.filters.salesperson;
		spSelects.each((idx, select) => {
			const $el = $(select);
			$el.empty().append('<option value="All Salespersons">All Salespersons</option>');
			(this.data.salespersons || []).forEach(sp => {
				if (sp) {
					$el.append(`<option value="${escapeHTML(sp)}">${escapeHTML(sp)}</option>`);
				}
			});
			$el.val(currentSp);
		});

		this.updateFilterVisibility(this.activeReport);
	}

	updateSummaryStrips() {
		if (!this.data) return;
		const s = this.data.summary;
		const r = this.data.resolution_stats;

		// Summary panel
		$("#summary-total").text(s.total);
		$("#summary-resolved").text(s.resolved);
		$("#summary-res-rate").text(`${s.total ? Math.round(s.resolved / s.total * 100) : 0}% resolution rate`);
		$("#summary-open").text(s.open);
		$("#summary-open-rate").text(`${s.total ? Math.round(s.open / s.total * 100) : 0}% open`);
		$("#summary-breached").text(s.breached);
		$("#summary-breached-trend").text(`${s.total ? Math.round(s.breached / s.total * 100) : 0}% breached`);
		$("#summary-progress").text(s.progress);

		// SLA panel
		$("#sla-card-compliance").text(`${s.sla_compliance}%`);
		$("#sla-card-breaches").text(s.breached);
		$("#sla-card-breaches-trend").text(`${s.total ? Math.round(s.breached / s.total * 100) : 0}% breaches`);
		$("#sla-card-duration").text(`${s.avg_breach_duration}h`);
		$("#sla-card-risk").text(s.at_risk);

		// Tech panel
		$("#tech-card-active").text(this.data.technicians.length);
		$("#tech-card-assigned").text(s.total);
		$("#tech-card-resolution").text(`${s.total ? Math.round(s.resolved / s.total * 100) : 0}%`);

		const techCsats = this.data.technicians.map(t => parseFloat(t.csat)).filter(v => !isNaN(v));
		const avgCsat = techCsats.length ? (techCsats.reduce((a, b) => a + b, 0) / techCsats.length).toFixed(1) : "0.0";
		$("#tech-card-csat").text(`${avgCsat} ★`);

		// Resolution panel
		$("#res-card-avg").text(`${r.avg}h`);
		$("#res-card-median").text(`${r.median}h`);
		$("#res-card-longest").text(r.longest);

		const longestTkt = this.data.tickets.filter(t => t.rh !== null).sort((a, b) => b.rh - a.rh)[0];
		$("#res-card-longest-ticket").text(longestTkt ? longestTkt.id : "No ticket");
		$("#res-card-fcr").text(`${r.fcr}%`);

		// Customer panel
		$("#cust-card-active").text(this.data.customers.length);
		const topCust = this.data.customers[0];
		$("#cust-card-top").text(topCust ? topCust.nm : "-");
		$("#cust-card-top-tickets").text(topCust ? `${topCust.total} tickets` : "0 tickets");

		const sortedSlaCusts = [...this.data.customers].sort((a, b) => b.sla - a.sla);
		const bestCust = sortedSlaCusts[0];
		$("#cust-card-best").text(bestCust ? bestCust.nm : "-");
		$("#cust-card-best-pct").text(bestCust ? `${bestCust.sla}% met` : "0% met");

		const sortedBreachCusts = [...this.data.customers].sort((a, b) => b.breach - a.breach);
		const worstCust = sortedBreachCusts[0];
		$("#cust-card-worst").text(worstCust ? worstCust.nm : "-");
		$("#cust-card-worst-breaches").text(worstCust ? `${worstCust.breach} breaches` : "0 breaches");
	}


	renderActiveReport() {
		if (this.activeReport === "summary") {
			this.renderSummary();
		} else if (this.activeReport === "sla") {
			this.renderSLA();
		} else if (this.activeReport === "tech") {
			this.renderTech();
		} else if (this.activeReport === "resolution") {
			this.renderResolution();
		} else if (this.activeReport === "customer") {
			this.renderCustomer();
		}
	}

	renderSummary() {
		if (!this.data) return;
		const query = ($("#rpt-summary .table-search").val() || "").toLowerCase();

		let filtered = this.data.tickets.filter(t => {
			return t.id.toLowerCase().includes(query) ||
				t.c.nm.toLowerCase().includes(query) ||
				t.c.co.toLowerCase().includes(query) ||
				t.a.toLowerCase().includes(query);
		});

		// Apply summary card filter
		if (this.summaryCardFilter === "open") {
			filtered = filtered.filter(t => ['Created', 'Open', 'Assigned'].includes(t.st));
		} else if (this.summaryCardFilter === "progress") {
			filtered = filtered.filter(t => ['OEM Escalated', 'Client Input Pending'].includes(t.st));
		} else if (this.summaryCardFilter === "resolved") {
			filtered = filtered.filter(t => ['Resolved', 'Closed'].includes(t.st));
		} else if (this.summaryCardFilter === "breached") {
			filtered = filtered.filter(t => t.slaMet === false);
		}

		$("#summary-records-count").text(`${filtered.length} records · sorted by date (newest first)`);
		$("#foot-summary-desc").text(`${filtered.length} tickets`);

		const open = filtered.filter(t => ['Created', 'Open', 'Assigned'].includes(t.st)).length;
		const progress = filtered.filter(t => ['OEM Escalated', 'Client Input Pending'].includes(t.st)).length;
		const resolved = filtered.filter(t => ['Resolved', 'Closed'].includes(t.st)).length;
		$("#foot-summary-breakdown").text(`Open:${open} · Pending:${progress} · Resolved:${resolved}`);

		const resolvedRh = filtered.filter(t => t.rh !== null).map(t => t.rh);
		const avgRh = resolvedRh.length ? (resolvedRh.reduce((a, b) => a + b, 0) / resolvedRh.length).toFixed(1) : "0.0";
		$("#foot-summary-avg").text(`Avg: ${avgRh}h`);

		const slaMetCount = filtered.filter(t => t.slaMet === true).length;
		const slaTotal = filtered.filter(t => t.slaMet !== null).length;
		const slaPct = slaTotal ? Math.round(slaMetCount / slaTotal * 100) : 100;
		$("#foot-summary-sla").html(`<span class="bdg b-ok">${slaPct}% Met</span> <span class="bdg b-dg">${100 - slaPct}% Breached</span>`);

		const page = this.pageNumber.summary;
		const pageSize = this.getPageSize("summary");
		const totalPages = Math.ceil(filtered.length / pageSize) || 1;
		this.renderPagination("summary", totalPages);

		const start = (page - 1) * pageSize;
		const pageTickets = filtered.slice(start, start + pageSize);

		const tbody = $("#body-summary");
		tbody.empty();

		if (!pageTickets.length) {
			tbody.append('<tr><td colspan="10" style="text-align:center;padding:20px;color:var(--mu);">No records found</td></tr>');
			return;
		}

		pageTickets.forEach(t => {
			const stBdgClass = {
				'Created': 'b-ac',
				'Open': 'b-ac',
				'Assigned': 'b-ac',
				'In Progress': 'b-wn',
				'Pending': 'b-wn',
				'On Hold': 'b-mu',
				'OEM Escalated': 'b-dg',
				'Client Input Pending': 'b-pu',
				'Overdue': 'b-dg',
				'Resolved': 'b-ok',
				'Duplicate': 'b-mu',
				'Closed': 'b-mu'
			}[t.st] || 'b-mu';

			const slaBdg = t.slaMet === null ? `<span class="bdg b-ac">Active</span>` :
				t.slaMet ? `<span class="bdg b-ok">Met</span>` : `<span class="bdg b-dg">Breached</span>`;

			const rhText = t.rh !== null ? `${t.rh}h` : '—';
			const rhStyle = t.rh !== null ? (t.rh > t.slaTarget ? 'color:var(--dg);font-weight:600;' : 'color:var(--ok);font-weight:600;') : 'color:var(--mu);';

			tbody.append(`
				<tr>
					<td><a href="/app/ticket-list/${escapeHTML(t.id)}" style="text-decoration:none;"><span class="tkt-id">${escapeHTML(t.id)}</span></a></td>
					<td>
						<div class="av-cell">
							<div class="av" style="background:${escapeHTML(t.c.col)};">${escapeHTML(t.c.av)}</div>
							<div>
								<div class="av-name">${escapeHTML(t.c.nm)}</div>
								<div class="av-sub">${escapeHTML(t.c.co)}</div>
							</div>
						</div>
					</td>
					<td><span class="bdg ${escapeHTML(t.p.cls)}">${escapeHTML(t.p.l)}</span></td>
					<td><span class="bdg ${stBdgClass}">${escapeHTML(t.st)}</span></td>
					<td style="font-size:12.5px;">${escapeHTML(t.a)}</td>
					<td style="font-size:12px;color:var(--m2);">${escapeHTML(this.formatDate(t.created))}</td>
					<td style="font-size:12px;color:var(--m2);">${t.resolved ? escapeHTML(this.formatDate(t.resolved)) : '—'}</td>
					<td style="${rhStyle}">${rhText}</td>
					<td>${slaBdg}</td>
				</tr>
			`);
		});
	}

	renderSLA() {
		if (!this.data) return;
		const query = ($("#rpt-sla .table-search").val() || "").toLowerCase();
		const slaStatus = $("#filter-sla-status").val();

		let filtered = this.data.tickets.filter(t => {
			const matchesSearch = t.id.toLowerCase().includes(query) ||
				t.c.nm.toLowerCase().includes(query) ||
				t.c.co.toLowerCase().includes(query) ||
				t.a.toLowerCase().includes(query);
			const matchesSla = slaStatus === "All" ||
				(slaStatus === "Met" && t.slaMet === true) ||
				(slaStatus === "Breached" && t.slaMet === false);
			return matchesSearch && matchesSla;
		});

		$("#sla-records-count").text(`${filtered.length} records · breached rows highlighted`);
		$("#foot-sla-desc").text(`${filtered.length} tickets across all priorities`);

		const breachedCount = filtered.filter(t => t.slaMet === false).length;
		$("#foot-sla-breaches").text(`${breachedCount} breached`);

		const distinctAgents = new Set(filtered.map(t => t.a));
		$("#foot-sla-agents").text(`${distinctAgents.size} agents`);

		const metCount = filtered.filter(t => t.slaMet === true).length;
		const totalSla = filtered.filter(t => t.slaMet !== null).length;
		const slaPct = totalSla ? Math.round(metCount / totalSla * 100) : 100;
		$("#foot-sla-status").html(`<span class="bdg b-ok">${slaPct}% Met</span> <span class="bdg b-dg">${100 - slaPct}% Breached</span>`);

		const page = this.pageNumber.sla;
		const pageSize = this.getPageSize("sla");
		const totalPages = Math.ceil(filtered.length / pageSize) || 1;
		this.renderPagination("sla", totalPages);

		const start = (page - 1) * pageSize;
		const pageTickets = filtered.slice(start, start + pageSize);

		const tbody = $("#body-sla");
		tbody.empty();

		if (!pageTickets.length) {
			tbody.append('<tr><td colspan="8" style="text-align:center;padding:20px;color:var(--mu);">No records found</td></tr>');
			return;
		}

		pageTickets.forEach(t => {
			const isBreached = t.slaMet === false;
			const rowStyle = isBreached ? 'background:rgba(196,43,43,.03);' : '';

			const breachByText = isBreached && t.rh !== null ? `+${(t.rh - t.slaTarget).toFixed(1)}h` : '—';
			const breachStyle = isBreached ? 'color:var(--dg);font-weight:700;' : 'color:var(--mu);';

			const slaBdg = t.slaMet === null ? `<span class="bdg b-ac">Active</span>` :
				t.slaMet ? `<span class="bdg b-ok">Met</span>` : `<span class="bdg b-dg">Breached</span>`;

			tbody.append(`
				<tr style="${rowStyle}">
					<td><a href="/app/ticket-list/${escapeHTML(t.id)}" style="text-decoration:none;"><span class="tkt-id">${escapeHTML(t.id)}</span></a></td>
					<td style="font-weight:500;">${escapeHTML(t.c.nm)}</td>
					<td><span class="bdg ${escapeHTML(t.p.cls)}">${escapeHTML(t.p.l)}</span></td>
					<td style="font-size:12px;color:var(--m2);">${escapeHTML(t.slaTarget)}h</td>
					<td style="font-size:12px;color:var(--m2);">${t.resolved ? escapeHTML(this.formatDate(t.resolved)) : '—'}</td>
					<td style="${breachStyle}">${breachByText}</td>
					<td style="font-size:12.5px;">${escapeHTML(t.a)}</td>
					<td>${slaBdg}</td>
				</tr>
			`);
		});
	}

	renderTech() {
		if (!this.data) return;
		const query = ($("#rpt-tech .table-search").val() || "").toLowerCase();

		let filtered = this.data.technicians.filter(t => {
			return t.nm.toLowerCase().includes(query) || t.role.toLowerCase().includes(query);
		});

		$("#tech-records-count").text(`${filtered.length} technicians · ranked by resolution rate`);

		const totalAssigned = filtered.reduce((sum, t) => sum + t.assigned, 0);
		const totalResolved = filtered.reduce((sum, t) => sum + t.res, 0);
		const avgRate = totalAssigned ? (totalResolved / totalAssigned * 100).toFixed(1) : "0.0";

		$("#foot-tech-assigned").text(totalAssigned);
		$("#foot-tech-resolved").text(totalResolved);
		$("#foot-tech-rate").html(`<span class="bdg b-ok">${avgRate}%</span>`);

		const csats = filtered.map(t => parseFloat(t.csat)).filter(v => !isNaN(v));
		const avgCsat = csats.length ? (csats.reduce((a, b) => a + b, 0) / csats.length).toFixed(1) : "0.0";
		$("#foot-tech-csat").text(`${avgCsat} ★ avg`);

		const totalBreaches = filtered.reduce((sum, t) => sum + t.breach, 0);
		$("#foot-tech-breaches").text(`${totalBreaches} total`);

		const tbody = $("#body-tech");
		tbody.empty();

		if (!filtered.length) {
			tbody.append('<tr><td colspan="10" style="text-align:center;padding:20px;color:var(--mu);">No records found</td></tr>');
			return;
		}

		filtered.forEach(t => {
			const slaCl = s => s >= 90 ? 'var(--ok)' : s >= 80 ? 'var(--ac)' : s >= 70 ? 'var(--wn)' : 'var(--dg)';
			const rateCl = r => r >= 90 ? 'b-ok' : r >= 80 ? 'b-wn' : 'b-dg';
			const avgHours = parseFloat(t.avg);
			const avgTimeStyle = avgHours > 7 ? 'color:var(--dg);font-weight:600;' : avgHours > 5 ? 'color:var(--ac);font-weight:600;' : 'color:var(--ok);font-weight:600;';

			tbody.append(`
				<tr>
					<td>
						<div class="av-cell">
							<div class="av" style="background:${escapeHTML(t.col)};">${escapeHTML(t.av)}</div>
							<div class="av-name">${escapeHTML(t.nm)}</div>
						</div>
					</td>
					<td style="font-size:12px;color:var(--m2);">${escapeHTML(t.role)}</td>
					<td style="font-weight:700;">${escapeHTML(t.assigned)}</td>
					<td style="font-weight:700;color:var(--ok);">${escapeHTML(t.res)}</td>
					<td><span class="bdg ${rateCl(t.rate)}">${escapeHTML(t.rate)}%</span></td>
					<td style="${avgTimeStyle}">${escapeHTML(t.avg)}</td>
					<td>
						<div class="bar-wrap">
							<div class="bar-track" style="width:55px;">
								<div class="bar-fill" style="width:${t.sla}%;background:${slaCl(t.sla)};"></div>
							</div>
							<span class="bar-val" style="color:${slaCl(t.sla)};">${t.sla}%</span>
						</div>
					</td>
					<td style="font-weight:700;${t.breach > 10 ? 'color:var(--dg);' : t.breach > 5 ? 'color:var(--wn);' : 'color:var(--ok);'}">${escapeHTML(t.breach)}</td>
					<td style="font-weight:600;">${escapeHTML(t.csat)}</td>
					<td>
						<div class="bar-wrap">
							<div class="bar-track" style="width:55px;">
								<div class="bar-fill" style="width:${t.score}%;background:${slaCl(t.score)};"></div>
							</div>
							<span class="bar-val" style="color:${slaCl(t.score)};">${t.score}</span>
						</div>
					</td>
				</tr>
			`);
		});
	}

	renderResolution() {
		if (!this.data) return;
		const query = ($("#rpt-resolution .table-search").val() || "").toLowerCase();

		const resolvedOnly = this.data.tickets.filter(t => ['Resolved', 'Closed'].includes(t.st));
		let filtered = resolvedOnly.filter(t => {
			return t.id.toLowerCase().includes(query) ||
				t.c.nm.toLowerCase().includes(query) ||
				t.a.toLowerCase().includes(query);
		});

		$("#res-records-count").text(`${filtered.length} resolved tickets · sorted by date (newest first)`);
		$("#foot-res-desc").text(`${filtered.length} resolved tickets`);

		const distinctAgents = new Set(filtered.map(t => t.a));
		$("#foot-res-agents").text(`${distinctAgents.size} agents`);

		const page = this.pageNumber.resolution;
		const pageSize = this.getPageSize("resolution");
		const totalPages = Math.ceil(filtered.length / pageSize) || 1;
		this.renderPagination("resolution", totalPages);

		const start = (page - 1) * pageSize;
		const pageTickets = filtered.slice(start, start + pageSize);

		const tbody = $("#body-res");
		tbody.empty();

		if (!pageTickets.length) {
			tbody.append('<tr><td colspan="10" style="text-align:center;padding:20px;color:var(--mu);">No records found</td></tr>');
			return;
		}

		pageTickets.forEach(t => {
			const rcl = h => h > 10 ? 'var(--dg)' : h > 5 ? 'var(--wn)' : 'var(--ok)';
			const isFcr = t.rh !== null && t.rh <= 2.0;

			tbody.append(`
				<tr>
					<td><a href="/app/ticket-list/${escapeHTML(t.id)}" style="text-decoration:none;"><span class="tkt-id">${escapeHTML(t.id)}</span></a></td>
					<td>
						<div class="av-cell">
							<div class="av" style="background:${escapeHTML(t.c.col)};">${escapeHTML(t.c.av)}</div>
							<div class="av-name">${escapeHTML(t.c.nm)}</div>
						</div>
					</td>
					<td><span class="bdg ${escapeHTML(t.p.cls)}">${escapeHTML(t.p.l)}</span></td>
					<td style="font-size:12.5px;color:var(--m2);">${escapeHTML(t.channel)}</td>
					<td style="font-size:12px;color:var(--m2);">${escapeHTML(this.formatDate(t.created))}</td>
					<td style="font-size:12px;color:var(--m2);">${t.resolved ? escapeHTML(this.formatDate(t.resolved)) : '—'}</td>
					<td style="font-weight:700;color:${rcl(t.rh)};">${t.rh !== null ? t.rh + 'h' : '—'}</td>
					<td style="font-size:12.5px;">${escapeHTML(t.a)}</td>
					<td><span class="bdg ${t.slaMet ? 'b-ok' : 'b-dg'}">${t.slaMet ? 'Met' : 'Breached'}</span></td>
					<td><span class="bdg ${isFcr ? 'b-ok' : 'b-dg'}">${isFcr ? 'Yes' : 'No'}</span></td>
				</tr>
			`);
		});
	}

	renderCustomer() {
		if (!this.data) return;
		const query = ($("#rpt-customer .table-search").val() || "").toLowerCase();

		let filtered = this.data.customers.filter(c => {
			return c.nm.toLowerCase().includes(query) || c.co.toLowerCase().includes(query);
		});

		$("#cust-records-count").text(`${filtered.length} customers · sorted by total tickets`);
		$("#foot-cust-count").text(`${filtered.length} customers`);

		const totalTickets = filtered.reduce((sum, c) => sum + c.total, 0);
		const totalOpen = filtered.reduce((sum, c) => sum + c.open, 0);
		const totalResolved = filtered.reduce((sum, c) => sum + c.res, 0);

		$("#foot-cust-total").text(totalTickets);
		$("#foot-cust-open").text(totalOpen);
		$("#foot-cust-resolved").text(totalResolved);

		const totalRate = totalTickets ? (totalResolved / totalTickets * 100).toFixed(1) : "0.0";
		$("#foot-cust-rate").html(`<span class="bdg b-ok">${totalRate}%</span>`);

		const slas = filtered.map(c => c.sla);
		const avgSla = slas.length ? Math.round(slas.reduce((a, b) => a + b, 0) / slas.length) : 0;
		$("#foot-cust-sla").html(`<span class="bdg b-wn">${avgSla}% avg</span>`);

		const totalBreaches = filtered.reduce((sum, c) => sum + c.breach, 0);
		$("#foot-cust-breaches").text(totalBreaches);

		const avgTimes = filtered.map(c => parseFloat(c.avg)).filter(v => !isNaN(v));
		const avgTimeTotal = avgTimes.length ? (avgTimes.reduce((a, b) => a + b, 0) / avgTimes.length).toFixed(1) : "0.0";
		$("#foot-cust-avg").text(`${avgTimeTotal}h avg`);

		const csats = filtered.map(c => parseFloat(c.csat)).filter(v => !isNaN(v));
		const avgCsat = csats.length ? (csats.reduce((a, b) => a + b, 0) / csats.length).toFixed(1) : "0.0";
		$("#foot-cust-csat").text(`${avgCsat} ★ avg`);

		const page = this.pageNumber.customer;
		const pageSize = this.getPageSize("customer");
		const totalPages = Math.ceil(filtered.length / pageSize) || 1;
		this.renderPagination("customer", totalPages);

		const start = (page - 1) * pageSize;
		const pageCusts = filtered.slice(start, start + pageSize);

		const tbody = $("#body-cust");
		tbody.empty();

		if (!pageCusts.length) {
			tbody.append('<tr><td colspan="9" style="text-align:center;padding:20px;color:var(--mu);">No records found</td></tr>');
			return;
		}

		pageCusts.forEach(c => {
			const slaCl = s => s >= 90 ? 'var(--ok)' : s >= 80 ? 'var(--wn)' : 'var(--dg)';
			const avgHours = parseFloat(c.avg);

			tbody.append(`
				<tr>
					<td>
						<div class="av-cell">
							<div class="av" style="background:${escapeHTML(c.col)};">${escapeHTML(c.av)}</div>
							<div><div class="av-name">${escapeHTML(c.nm)}</div></div>
						</div>
					</td>
					<td style="font-weight:700;">${escapeHTML(c.total)}</td>
					<td style="font-weight:600;color:var(--wn);">${escapeHTML(c.open)}</td>
					<td style="font-weight:600;color:var(--ok);">${escapeHTML(c.res)}</td>
					<td><span class="bdg ${c.res / c.total >= 0.8 ? 'b-ok' : 'b-wn'}">${escapeHTML(c.rate)}%</span></td>
					<td>
						<div class="bar-wrap">
							<div class="bar-track" style="width:55px;">
								<div class="bar-fill" style="width:${c.sla}%;background:${slaCl(c.sla)};"></div>
							</div>
							<span class="bar-val" style="color:${slaCl(c.sla)};">${c.sla}%</span>
						</div>
					</td>
					<td style="font-weight:700;color:${c.breach > 5 ? 'var(--dg)' : c.breach > 2 ? 'var(--wn)' : 'var(--ok)'};">${escapeHTML(c.breach)}</td>
					<td style="font-weight:600;color:${avgHours > 8 ? 'var(--dg)' : avgHours > 6 ? 'var(--wn)' : 'var(--ok)'};">${escapeHTML(c.avg)}</td>
					<td style="font-weight:600;">${escapeHTML(c.csat)}</td>
				</tr>
			`);
		});
	}

	renderPagination(reportId, totalPages) {
		const $el = $(`#pg-${reportId}`);
		if (!$el.length) return;
		$el.empty();

		const currentPage = this.pageNumber[reportId];
		const pageSize = this.getPageSize(reportId);
		const startIdx = (currentPage - 1) * pageSize + 1;

		let filteredLength = 0;
		if (reportId === "summary") {
			const query = ($("#rpt-summary .table-search").val() || "").toLowerCase();
			let filtered = this.data.tickets.filter(t => {
				return t.id.toLowerCase().includes(query) ||
					t.c.nm.toLowerCase().includes(query) ||
					t.c.co.toLowerCase().includes(query) ||
					t.a.toLowerCase().includes(query);
			});
			if (this.summaryCardFilter === "open") {
				filtered = filtered.filter(t => ['Created', 'Open', 'Assigned'].includes(t.st));
			} else if (this.summaryCardFilter === "progress") {
				filtered = filtered.filter(t => ['OEM Escalated', 'Client Input Pending'].includes(t.st));
			} else if (this.summaryCardFilter === "resolved") {
				filtered = filtered.filter(t => ['Resolved', 'Closed'].includes(t.st));
			} else if (this.summaryCardFilter === "breached") {
				filtered = filtered.filter(t => t.slaMet === false);
			}
			filteredLength = filtered.length;
		} else if (reportId === "sla") {
			const query = ($("#rpt-sla .table-search").val() || "").toLowerCase();
			const slaStatus = $("#filter-sla-status").val();
			filteredLength = this.data.tickets.filter(t => {
				const matchesSearch = t.id.toLowerCase().includes(query) ||
					t.c.nm.toLowerCase().includes(query) ||
					t.c.co.toLowerCase().includes(query);
				const matchesSla = slaStatus === "All" ||
					(slaStatus === "Met" && t.slaMet === true) ||
					(slaStatus === "Breached" && t.slaMet === false);
				return matchesSearch && matchesSla;
			}).length;
		} else if (reportId === "resolution") {
			const query = ($("#rpt-resolution .table-search").val() || "").toLowerCase();
			filteredLength = this.data.tickets.filter(t => ['Resolved', 'Closed'].includes(t.st)).filter(t => {
				return t.id.toLowerCase().includes(query) ||
					t.c.nm.toLowerCase().includes(query);
			}).length;
		} else if (reportId === "customer") {
			const query = ($("#rpt-customer .table-search").val() || "").toLowerCase();
			filteredLength = this.data.customers.filter(c => {
				return c.nm.toLowerCase().includes(query) || c.co.toLowerCase().includes(query);
			}).length;
		}

		const endIdx = Math.min(currentPage * pageSize, filteredLength);
		const infoText = filteredLength > 0 ? `Showing ${startIdx}–${endIdx} of ${filteredLength} records` : `Showing 0–0 of 0 records`;
		$el.append(`<span class="pg-info">${infoText}</span>`);

		const btns = $('<div class="pg-btns"></div>');

		const prevBtn = $(`<button class="pgb" ${currentPage === 1 ? "disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg></button>`);
		prevBtn.on("click", () => {
			if (this.pageNumber[reportId] > 1) {
				this.pageNumber[reportId]--;
				this.renderActiveReport();
			}
		});
		btns.append(prevBtn);

		for (let i = 1; i <= totalPages; i++) {
			if (totalPages > 5) {
				if (i !== 1 && i !== totalPages && Math.abs(i - currentPage) > 1) {
					if (i === 2 || i === totalPages - 1) {
						btns.append('<span style="padding:0 4px;color:var(--mu);">…</span>');
					}
					continue;
				}
			}

			const pageBtn = $(`<button class="pgb ${i === currentPage ? "act" : ""}">${i}</button>`);
			pageBtn.on("click", () => {
				this.pageNumber[reportId] = i;
				this.renderActiveReport();
			});
			btns.append(pageBtn);
		}

		const nextBtn = $(`<button class="pgb" ${currentPage === totalPages ? "disabled" : ""}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg></button>`);
		nextBtn.on("click", () => {
			if (this.pageNumber[reportId] < totalPages) {
				this.pageNumber[reportId]++;
				this.renderActiveReport();
			}
		});
		btns.append(nextBtn);

		$el.append(btns);
	}

	formatDate(dateStr) {
		if (!dateStr) return "—";
		const d = new Date(dateStr);
		if (isNaN(d.getTime())) return dateStr;
		return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
	}

	sortTbl(id, col) {
		const tbl = document.getElementById(id);
		if (!tbl) return;
		const tb = tbl.querySelector('tbody');
		const rows = [...tb.querySelectorAll('tr')];
		if (!rows.length || rows[0].textContent.includes("No records found")) return;

		const asc = tbl.dataset.sc == col && tbl.dataset.sd === 'asc';
		rows.sort((a, b) => {
			const av = (a.cells[col] || {}).textContent.trim() || '';
			const bv = (b.cells[col] || {}).textContent.trim() || '';
			const an = parseFloat(av), bn = parseFloat(bv);
			if (!isNaN(an) && !isNaN(bn)) return asc ? bn - an : an - bn;
			return asc ? bv.localeCompare(av) : av.localeCompare(bv);
		});
		rows.forEach(r => tb.appendChild(r));
		tbl.dataset.sc = col;
		tbl.dataset.sd = asc ? 'desc' : 'asc';

		tbl.querySelectorAll('thead th').forEach((th, i) => {
			th.classList.toggle('sorted', i === col);
			const ico = th.querySelector('.sort-ico');
			if (ico) ico.textContent = i === col ? (asc ? '↑' : '↓') : '⇅';
		});
	}

	switchReport(id, $el) {
		$(".report-panel").removeClass("on");
		$(".rnav-item").removeClass("active");
		$(`#rpt-${id}`).addClass("on");
		if ($el) $el.addClass("active");

		const rNames = {
			summary: 'Ticket Summary',
			sla: 'SLA Compliance',
			tech: 'Technician Performance',
			resolution: 'Resolution Time',
			customer: 'Customer-wise'
		};
		$("#tb-cur").text(rNames[id] || id);
		this.activeReport = id;

		if (id === "summary") {
			this.summaryCardFilter = "all";
			$("#rpt-summary .ss-card").removeClass("selected");
			$("#rpt-summary .c-blue").addClass("selected");
		}

		this.updateFilterVisibility(id);
		this.renderActiveReport();
	}

	updateFilterVisibility(reportId) {
		const config = {
			summary: ["from_date", "to_date", "status", "priority", "assigned", "salesperson"],
			sla: ["from_date", "to_date", "sla_status", "priority", "assigned", "salesperson"],
			tech: ["from_date", "to_date", "assigned", "salesperson"],
			resolution: ["from_date", "to_date", "priority", "salesperson"],
			customer: ["from_date", "to_date", "status", "salesperson"]
		};

		const visibleFilters = config[reportId] || [];
		const role = (this.roleContext || {}).role || "agent";

		this.wrapper.find(".filter-card .fg").each((idx, el) => {
			const $el = $(el);
			const name = $el.attr("data-filter");
			if (visibleFilters.includes(name)) {
				if (name === "assigned" && role === "agent") {
					$el.hide();
				} else {
					$el.show();
				}
			} else {
				$el.hide();
			}
		});

		// Dynamic label change for assigned/technician filter
		const $lblAssigned = $("#lbl-assigned");
		if ($lblAssigned.length) {
			if (reportId === "tech") {
				$lblAssigned.text("Technician");
				$(".filter-assigned option[value='All Agents']").text("All Technicians");
			} else {
				$lblAssigned.text("Assigned To");
				$(".filter-assigned option[value='All Agents']").text("All Agents");
			}
		}
	}

	bindFilterEvents() {
		// Tab switcher
		this.wrapper.on("click", ".rnav-item", (e) => {
			const $el = $(e.currentTarget);
			const reportId = $el.attr("data-report");
			this.switchReport(reportId, $el);
		});

		// Summary strip cards click to filter
		this.wrapper.on("click", "#rpt-summary .ss-card", (e) => {
			const $card = $(e.currentTarget);
			$("#rpt-summary .ss-card").removeClass("selected");
			$card.addClass("selected");

			if ($card.hasClass("c-blue")) {
				this.summaryCardFilter = "all";
			} else if ($card.hasClass("c-amber")) {
				this.summaryCardFilter = "open";
			} else if ($card.hasClass("c-purple")) {
				this.summaryCardFilter = "progress";
			} else if ($card.hasClass("c-green")) {
				this.summaryCardFilter = "resolved";
			} else if ($card.hasClass("c-red")) {
				this.summaryCardFilter = "breached";
			}

			this.pageNumber.summary = 1;
			this.renderSummary();
		});



		// Quick chips click
		this.wrapper.on("click", ".qchips .qc", (e) => {
			const $el = $(e.currentTarget);
			$el.closest(".qchips").find(".qc").removeClass("sel");
			$el.addClass("sel");

			const period = $el.attr("data-period");
			this.filters.period = period;

			// Update period chips in all panels
			$(`.qchips .qc[data-period="${period}"]`).addClass("sel");
			$(`.qchips .qc[data-period!="${period}"]`).removeClass("sel");

			this.toast(`Period set to: ${period}`);
			this.loadData();
		});

		// Search inputs
		this.wrapper.on("input", ".table-search", (e) => {
			this.renderActiveReport();
		});

		// Date changes
		this.wrapper.on("change", ".filter-from-date", (e) => {
			const val = $(e.currentTarget).val();
			this.filters.from_date = val;
			this.filters.period = "Custom";
			$(".qchips .qc").removeClass("sel");
			$(".filter-from-date").val(val);
			this.loadData();
		});

		this.wrapper.on("change", ".filter-to-date", (e) => {
			const val = $(e.currentTarget).val();
			this.filters.to_date = val;
			this.filters.period = "Custom";
			$(".qchips .qc").removeClass("sel");
			$(".filter-to-date").val(val);
			this.loadData();
		});

		// Select changes
		this.wrapper.on("change", ".filter-status", (e) => {
			const val = $(e.currentTarget).val();
			this.filters.status = val;
			$(".filter-status").val(val);
			this.loadData();
		});

		this.wrapper.on("change", ".filter-priority", (e) => {
			const val = $(e.currentTarget).val();
			this.filters.priority = val;
			$(".filter-priority").val(val);
			this.loadData();
		});


		this.wrapper.on("change", ".filter-assigned", (e) => {
			const val = $(e.currentTarget).val();
			this.filters.assigned_to = val;
			$(".filter-assigned").val(val);
			this.loadData();
		});

		this.wrapper.on("change", ".filter-salesperson", (e) => {
			const val = $(e.currentTarget).val();
			this.filters.salesperson = val;
			$(".filter-salesperson").val(val);
			this.loadData();
		});

		// SLA Compliance report specific filter select
		this.wrapper.on("change", "#filter-sla-status", (e) => {
			this.renderSLA();
		});

		// Export CSV
		this.wrapper.on("click", "#btn-export-csv", () => {
			this.exportCSV();
		});

		// Dynamic table sorting click handler
		this.wrapper.on("click", ".tbl thead th", (e) => {
			const th = e.currentTarget;
			const $th = $(th);
			const colIdx = $th.index();
			const tableId = $th.closest("table").attr("id");
			this.sortTbl(tableId, colIdx);
		});
	}

	exportCSV() {
		const active = $(".report-panel.on");
		if (!active.length) {
			this.toast('No active report to export');
			return;
		}
		const id = active.attr("id").replace('rpt-', '');
		const tb = active.find('table')[0];
		if (!tb) {
			this.toast('No table to export');
			return;
		}
		let csv = '';
		const heads = [...tb.querySelectorAll('thead th')].map(th => '"' + th.textContent.trim().replace(/⇅/g, '').trim() + '"').join(',');
		csv += heads + '\n';

		tb.querySelectorAll('tbody tr').forEach(r => {
			if (r.style.display !== 'none' && !r.textContent.includes("No records found")) {
				const row = [...r.cells].map(c => '"' + c.textContent.trim().replace(/"/g, '""') + '"').join(',');
				csv += row + '\n';
			}
		});

		const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `AssetIQ_${id}_Report.csv`;
		a.click();
		URL.revokeObjectURL(url);
		this.toast(`Exported: AssetIQ_${id}_Report.csv`);
	}

	toast(msg) {
		const el = document.getElementById('toast-el');
		if (!el) return;
		document.getElementById('toast-msg').textContent = msg;
		el.classList.remove('h');
		clearTimeout(el._t);
		el._t = setTimeout(() => el.classList.add('h'), 3000);
	}
}
