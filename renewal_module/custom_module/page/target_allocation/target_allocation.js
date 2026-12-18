frappe.pages['target-allocation'].on_page_load = function (wrapper) {
    new targetallocationpage(wrapper);
};

frappe.pages['target-allocation'].on_page_show = function (wrapper) {
    const pageWrapper = wrapper || $(".page")[0] || document.body;
    $("body").attr("data-route", "target-allocation");
    ensuretargetallocationAssets();
    bindtargetallocationModalCloseHandlers();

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
            if (!frappe.target_allocation_page || frappe.target_allocation_page.wrapper !== pageWrapper) {
                frappe.target_allocation_page = new targetallocationpage(pageWrapper);
            }
            frappe.target_allocation_page.render();
        });
    });
};

function ensuretargetallocationAssets() {
    if (!document.querySelector('link[data-target-allocation-fonts="1"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap";
        link.setAttribute("data-target-allocation-fonts", "1");
        document.head.appendChild(link);
    }

    if (!document.querySelector('link[data-target-allocation-tabler-icons="1"]')) {
        const tabler = document.createElement("link");
        tabler.rel = "stylesheet";
        tabler.href = "https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css";
        tabler.setAttribute("data-target-allocation-tabler-icons", "1");
        document.head.appendChild(tabler);
    }
}

let targetallocationModalCloseHandlersBound = false;

/**
 * Attaches global click and keyboard (Escape) handlers to close any open
 * Bootstrap modals or Frappe msgprint dialogs that appear on this page.
 * Guards against double-binding with the `targetallocationModalCloseHandlersBound` flag.
 */
function bindtargetallocationModalCloseHandlers() {
    if (targetallocationModalCloseHandlersBound) return;
    targetallocationModalCloseHandlersBound = true;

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
        .off("click.targetallocationModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']")
        .on("click.targetallocationModalClose", ".modal .btn-modal-close, .modal .btn-close, .modal [data-dismiss='modal']", function (e) {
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

class targetallocationpage {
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
            $content.empty().append(frappe.render_template("target_allocation", {}));
            this.$content = $content;
            this.setActiveSidebar();
            // Sales Targets app — mounts into #support-page-content (loads data, then draws the page)
            if (!this.stg) this.stg = new STGApp($content[0]);
            else this.stg.attach($content[0]);
        };
        waitForContent();
    }

    setActiveSidebar() {
        const route = frappe.get_route();
        const baseRoute = route[0]; // "target-allocation"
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
}

// ===================================================================================
// Target allocation — Sales Targets app (port of the approved prototype)
// Views: Tree (org chart by region / by team, list tree), Cards, Person × Brand, Brand split, Summary,
//        Target list + detail. Forms: Assign / Edit / Revise, Add person, Company target, Set node target, Copy last FY.
// Data: sales_targets.py (get_target_data, get_achieved, get_basis) · amounts shown in ₹ Lakhs / Crores.

const STG_API = "renewal_module.custom_module.page.target_allocation.target_allocation.";
const STG_ACT_MAP = { call: "Calls", meet: "Meetings", visit: "Site visits", demo: "Demos / POCs", opp: "New opportunities", quote: "Quotes sent" };

class STGApp {
	constructor(host) {
		this.host = host;
		this.keep = {};
		this.msg(__("Loading targets…"));
		frappe.db.get_list("Fiscal Year", { fields: ["name", "year_start_date", "year_end_date"], order_by: "year_start_date desc", limit: 20 })
			.then((rows) => {
				if (!rows.length) return this.msg(__("No Fiscal Year found — create one in Accounting › Fiscal Year."), 1);
				this.fys = rows.map((r) => r.name);
				const today = frappe.datetime.get_today();
				const cur = rows.find((r) => r.year_start_date <= today && r.year_end_date >= today);
				const def = frappe.defaults.get_user_default("fiscal_year");
				this.load(this.fys.includes(def) ? def : (cur && cur.name) || rows[0].name);
			})
			.catch((e) => this.fail("Fiscal Year list", e));
	}
	// message inside the page (loading / errors)
	msg(text, err) {
		this.host.innerHTML = `<div class="stg-wrap"><div class="stg-loading" style="${err ? "color:#dc2626" : ""}">${text}</div></div>`;
	}
	fail(step, e) {
		console.error("[Target allocation] " + step + " failed", e);
		const detail = (e && (e.message || e.exc_type || e.statusText)) || "";
		this.msg(`<b>${__("Could not load targets")}</b> — ${step}${detail ? ": " + frappe.utils.escape_html(String(detail)) : ""}<br><small>${__("Open the browser console (F12) for details.")}</small>`, 1);
	}
	load(fy) {
		this.fy = fy;
		if (!this.mounted) this.msg(__("Loading targets…"));
		const args = { fiscal_year: fy };
		const call = (m) => frappe.xcall(STG_API + m, args).catch((e) => { e = e || {}; e.step = m; throw e; });
		return Promise.all([call("get_target_data"), call("get_achieved"), call("get_basis")])
			.then(([D, A, B]) => {
				try {
					stg_mount(this, { D, A, B, fy });
					this.mounted = true;
				} catch (e) {
					this.fail("drawing the page", e);
				}
			})
			.catch((e) => this.fail(e.step || "loading data", e));
	}
	// page shown again (support layout re-renders #support-page-content) → mount into the new host
	attach(host) {
		this.host = host;
		this.mounted = false;
		return this.fy ? this.load(this.fy) : null;
	}
	reload() {
		if (this.snap) this.snap();
		return this.load(this.fy);
	}
	// call a save API, then reload the page data (UI state is kept)
	save(method, args, msg) {
		return frappe.xcall(STG_API + method, args).then((r) => {
			return this.reload().then(() => {
				if (msg) frappe.show_alert({ message: msg, indicator: "green" });
				return r;
			});
		});
	}
}

/* ---------- ERPNext data → the page's data model (amounts in ₹ Lakhs) ---------- */
function stg_adapt(P, app) {
	const { D, A, B } = P;
	const L = (v) => Math.round((flt(v) / 1e5) * 100) / 100;
	const COLORS = ["#3b7ef8", "#7c5cff", "#0ea5a4", "#f59e0b", "#ef4466", "#16a34a", "#2f4de0", "#c026d3", "#0891b2"];
	const out = { BID: {}, BNAME: {}, TID: {}, TNAME: {}, CID: {}, CNAME: {}, TEAMID: {}, TEAMREF: {} };

	// brands that appear anywhere (targets, node splits, achieved, last year)
	const used = new Set();
	D.people.forEach((p) => p.versions.forEach((v) => ["top", "bot"].forEach((t) => Object.keys(v[t]).forEach((b) => b !== "_all" && used.add(b)))));
	D.nodes.forEach((n) => n.splits.forEach((s) => s.brand && used.add(s.brand)));
	Object.values(A.data || {}).forEach((br) => Object.keys(br).forEach((b) => b !== "_none" && used.add(b)));
	Object.values(B.data || {}).forEach((br) => Object.keys(br).forEach((b) => b !== "_none" && used.add(b)));
	const bnames = D.brands.filter((b) => used.has(b));
	[...used].forEach((b) => !bnames.includes(b) && bnames.push(b));
	const company = D.nodes.find((n) => n.node_type === "Company");
	out.brands = bnames.map((name, i) => {
		const id = "b_" + i;
		out.BID[name] = id;
		out.BNAME[id] = name;
		const s = company ? company.splits.find((x) => x.brand === name) : null;
		const tt = { top: s ? L(s.topline) : 0, bot: s ? L(s.bottomline) : 0, qty: 0 };
		return { id, name, t: tt.top, tt };
	});
	const mapB = (o) => {
		const r = {};
		Object.entries(o || {}).forEach(([k, v]) => {
			const id = k === "_all" ? "_all" : out.BID[k];
			if (id && flt(v)) r[id] = Math.round((r[id] || 0) * 100 + L(v) * 100) / 100;
		});
		return r;
	};

	// categories (Item Group) → brands
	const catOf = {};
	D.people.forEach((p) => p.versions.forEach((v) => Object.entries(v.category || {}).forEach(([b, c]) => c && b !== "_all" && (catOf[b] = c))));
	D.nodes.forEach((n) => n.splits.forEach((s) => s.brand && s.category && (catOf[s.brand] = catOf[s.brand] || s.category)));
	bnames.forEach((b) => (catOf[b] = catOf[b] || D.brand_category[b] || __("Other")));
	const cnames = [...new Set([...bnames.map((b) => catOf[b]), ...D.nodes.flatMap((n) => n.splits.filter((s) => !s.brand).map((s) => s.category))])];
	out.CATS = cnames.map((name, i) => {
		const id = "c_" + i;
		out.CID[name] = id;
		out.CNAME[id] = name;
		return { id, name, brands: bnames.filter((b) => catOf[b] === name).map((b) => out.BID[b]) };
	});
	out.BCAT = catOf;

	// Territory tree → company › zones › states › territories
	const tk = {};
	D.territories.forEach((t) => (tk[t.parent_territory || ""] = tk[t.parent_territory || ""] || []).push(t));
	const root = D.territories.find((t) => !t.parent_territory) || { name: "All Territories" };
	let ti = 0;
	const geoNode = (t, depth) => {
		const kids = tk[t.name] || [];
		const id = (depth === 1 ? "z_" : "t_") + ti++;
		out.TID[t.name] = id;
		out.TNAME[id] = t.name;
		const n = { id, name: t.territory_name || t.name };
		if (kids.length) n.kids = kids.map((k) => geoNode(k, depth + 1));
		else n.terr = 1;
		return n;
	};
	out.GEO = { id: "co", name: D.company || __("Company"), kids: (tk[root.name] || []).map((k) => geoNode(k, 1)) };
	out.TNAME.co = root.name;

	// Sales Person tree → teams (group sales persons); a group with people AND sub-teams gets a "(direct)" team
	const spk = {};
	D.sales_persons.forEach((s) => (spk[s.parent_sales_person || ""] = spk[s.parent_sales_person || ""] || []).push(s));
	let mi = 0;
	const orgNode = (g) => {
		const kids = (spk[g.name] || []).filter((s) => s.is_group);
		const direct = (spk[g.name] || []).some((s) => !s.is_group && s.enabled);
		const n = { id: "tm_" + mi++, name: g.sales_person_name || g.name, head: g.name };
		out.TEAMREF[n.id] = g.name;
		if (kids.length) {
			n.kids = kids.map(orgNode);
			if (direct) {
				const d = { id: n.id + "_d", name: n.name + " " + __("(direct)"), head: g.name };
				out.TEAMREF[d.id] = g.name;
				n.kids.unshift(d);
			}
			delete n.head;
		}
		return n;
	};
	const roots = D.sales_persons.filter((s) => s.is_group && !(D.sales_persons.find((p) => p.name === s.parent_sales_person)));
	out.ORG = roots.length === 1 ? Object.assign(orgNode(roots[0]), { id: "root" }) : { id: "root", name: __("Sales Team"), kids: roots.map(orgNode) };
	if (!out.ORG.kids) {
		out.TEAMREF.tm_x = out.ORG.head;
		out.ORG = { id: "root", name: out.ORG.name, kids: [{ id: "tm_x", name: out.ORG.name, head: out.ORG.head }] };
	}

	// months
	out.YTDM = [...Array(A.months_done || 0).keys()];
	out.CURM = A.current_month != null ? A.current_month : A.months_done >= 12 ? 11 : 0;
	out.inProgress = A.current_month != null;

	// people (every enabled sales person who is not a group)
	const byP = {};
	D.people.forEach((p) => (byP[p.sales_person] = p));
	const ACTID = Object.fromEntries(Object.entries(STG_ACT_MAP).map(([k, v]) => [v, k]));
	out.users = D.sales_persons.filter((s) => s.enabled && !s.is_group).map((s, i) => {
		const p = byP[s.name] || { versions: [], activities: {} };
		const act = p.versions.filter((v) => !v.draft), drafts = p.versions.filter((v) => v.draft);
		const vs = (act.length ? act : drafts).slice().sort((a, b) => a.from - b.from || a.v - b.v);
		let revs = vs.map((v) => ({ v: v.v, from: v.from, top: mapB(v.top), bot: mapB(v.bot), by: frappe.user.full_name(v.by),
			on: frappe.datetime.str_to_user((v.on || "").slice(0, 10)), reason: v.reason || "", doc: v.name }));
		if (revs.length && revs[0].from > 0) revs.unshift({ v: 0, from: 0, top: {}, bot: {}, by: "", on: "", reason: "Before joining" });
		if (!revs.length) revs = [{ v: 1, from: 0, top: {}, bot: {}, by: "", on: "", reason: "" }];
		const last = revs[revs.length - 1];
		const achRaw = (A.data || {})[s.name] || {}, achMon = { top: {}, bot: {} }, ach = { top: {}, bot: {} };
		Object.entries(achRaw).forEach(([b, months]) => {
			const id = b === "_none" ? "_none" : out.BID[b];
			[0, 1].forEach((j) => {
				const t = j ? "bot" : "top";
				achMon[t][id] = months.map((m) => L(m[j]));
				ach[t][id] = Math.round(out.YTDM.reduce((a, m) => a + achMon[t][id][m], 0) * 100) / 100;
			});
		});
		const basis = {};
		Object.entries((B.data || {})[s.name] || {}).forEach(([b, v]) => {
			if (b === "_none" || !out.BID[b]) return;
			basis[out.BID[b]] = { ly: L(v.ly), lyRen: L(v.ly_renewed), ren: L(v.renewals), lyB: L(v.ly_bot), mg: v.ly ? flt(v.ly_bot) / flt(v.ly) : 0.15 };
		});
		const actT = {};
		Object.entries(p.activities || {}).forEach(([k, n]) => ACTID[k] && (actT[ACTID[k]] = cint(n)));
		const data = { top: { alloc: { ...last.top }, ach: ach.top }, bot: { alloc: { ...last.bot }, ach: ach.bot }, qty: { alloc: {}, ach: {} } };
		const latest = vs[vs.length - 1];
		return {
			id: s.name, name: s.sales_person_name || s.name, role: s.designation || __("Sales Person"), head: s.parent_sales_person || "",
			emp: s.employee || "", color: COLORS[i % COLORS.length], geo: out.TID[p.territory] || null, terrName: p.territory || "",
			data, alloc: data.top.alloc, ach: data.top.ach, achMon, revs, basis, pat: "seasonal",
			act: { t: actT, a: {} }, isNew: vs.some((v) => v.is_new_joiner), joinM: vs.length ? vs[0].from : 0,
			draft: !act.length && drafts.length > 0, doc: latest ? latest.name : "", modified: latest ? frappe.datetime.str_to_user((latest.on || "").slice(0, 10)) : "",
		};
	});

	// top-down node targets
	out.GEOT = {}; out.GEOC = {}; out.GEOB = {}; out.TEAMT = {};
	D.nodes.forEach((n) => {
		if (n.node_type === "Territory" && out.TID[n.node_name]) {
			const id = out.TID[n.node_name];
			out.GEOT[id] = { top: L(n.topline), bot: L(n.bottomline) };
			n.splits.forEach((s) => {
				if (s.brand && out.BID[s.brand]) (out.GEOB[id] = out.GEOB[id] || {})[out.BID[s.brand]] = { top: L(s.topline), bot: L(s.bottomline) };
				else if (!s.brand && out.CID[s.category]) (out.GEOC[id] = out.GEOC[id] || {})[out.CID[s.category]] = { top: L(s.topline), bot: L(s.bottomline) };
			});
		}
		if (n.node_type === "Team") {
			const ids = Object.keys(out.TEAMREF).filter((k) => out.TEAMREF[k] === n.node_name);
			const id = ids.find((k) => k.endsWith("_d")) || ids[0];
			if (!id) return;
			const t = {};
			n.splits.forEach((s) => s.brand && out.BID[s.brand] && (t[out.BID[s.brand]] = L(s.topline)));
			const rest = Math.round((L(n.topline) - Object.values(t).reduce((a, v) => a + v, 0)) * 100) / 100;
			if (rest > 0.05) t._all = rest;
			out.TEAMT[id] = t;
		}
	});
	out.MG = {};
	out.brands.forEach((b) => {
		let ly = 0, lb = 0;
		out.users.forEach((x) => { const v = x.basis[b.id]; if (v) { ly += v.ly; lb += v.lyB; } });
		out.MG[b.id] = ly ? lb / ly : 0.15;
	});

	// activity pace — working days (Mon–Fri) only
	const today = frappe.datetime.str_to_obj(frappe.datetime.get_today());
	const wd = (y, m) => { let n = 0; const d = new Date(y, m, 1); while (d.getMonth() === m) { const w = d.getDay(); if (w && w < 6) n++; d.setDate(d.getDate() + 1); } return n; };
	let done = 0; { const d = new Date(today.getFullYear(), today.getMonth(), 1); while (d < today) { const w = d.getDay(); if (w && w < 6) done++; d.setDate(d.getDate() + 1); } }
	const total = wd(today.getFullYear(), today.getMonth()) || 22;
	const dow = today.getDay(), weekDone = dow === 0 || dow === 6 ? 5 : dow - 1;
	const lastWD = new Date(today); do { lastWD.setDate(lastWD.getDate() - 1); } while (lastWD.getDay() === 0 || lastWD.getDay() === 6);
	out.PACE = out.inProgress ? Math.max(done, 1) / total : 1;
	const mon = today.toLocaleString("en-IN", { month: "long" }), lw = lastWD.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
	out.PER_TXT = { day: lw, week: __("This week"), month: mon, monthYear: mon + " " + today.getFullYear(), weekPace: Math.max(weekDone, 1) / 5,
		note: done + " " + __("of") + " " + total + " " + __("working days"), yearPace: (out.YTDM.length + out.PACE) / 12 };
	out.PREVFY = B.previous_fy ? "FY " + B.previous_fy : __("last year");
	out.FY = P.fy;
	out.FYLIST = app.fys || [P.fy];
	out.Y1 = cint(String(D.fy.start).slice(0, 4));
	return out;
}

/* ---------- mount: the approved prototype, running on ERPNext data ---------- */
function stg_mount(APP, P) {
	APP.host.innerHTML = frappe.render_template("target_allocation", {});
	const ROOT = APP.host.querySelector(".stg-wrap");
	const STG = stg_adapt(P, APP);
	STG.keepS = APP.keep.S; STG.keepLS = APP.keep.LS; STG.keepSM = APP.keep.SM;
	const ml = (a, b) => (a === b ? MONTHS_[a] : MONTHS_[a] + "–" + MONTHS_[b]);
	const MONTHS_ = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
	STG.YTDLBL = STG.YTDM.length ? ml(0, STG.YTDM.length - 1) : __("none yet");
	STG.LEFTLBL = ml(Math.min(STG.YTDM.length, 11), 11);
	ROOT.querySelector("#tgb-fy").innerHTML = STG.FYLIST.map((f) => `<option value="${f}" ${f === STG.FY ? "selected" : ""}>FY ${f}</option>`).join("");
	ROOT.querySelector("#tgb-fylbl").textContent = "FY " + STG.FY;
	const heads = [...new Set(STG.users.map((x) => x.head).filter(Boolean))];
	ROOT.querySelector("#tgb-head").innerHTML = `<option value="">${__("All teams")}</option>` + heads.map((h) => `<option value="${frappe.utils.escape_html(h)}">${frappe.utils.escape_html(h)}</option>`).join("");

/* ===== PART 1 — Target tree ===== */

const $=s=>ROOT.querySelector(s);
const QW=[.22,.24,.25,.29],YTD=STG.YTDM.reduce((a,m)=>a+QW[Math.floor(m/3)]/3,0),CURQ=Math.floor(STG.CURM/3);   // YTD = share of the year's target already due
const COLORS=['#3b7ef8','#7c5cff','#0ea5a4','#f59e0b','#ef4466','#16a34a','#2f4de0','#c026d3','#0891b2'];
const r1=v=>Math.round(v*10)/10;
const fmt=v=>{v=r1(v);if(S.type==='qty')return Math.round(v).toLocaleString('en-IN')+' Nos';return Math.abs(v)>=100?'₹'+(v/100).toFixed(2)+' Cr':'₹'+v.toFixed(1)+' L'};
const num=v=>{v=r1(v);return v?v.toLocaleString('en-IN',{maximumFractionDigits:1}):''};
const ini=n=>n.split(' ').map(x=>x[0]).join('').slice(0,2);
let seed=5;const rnd=()=>{seed=(seed*9301+49297)%233280;return seed/233280};

const terrs=[];
const brands=STG.brands;
const TYPES={top:{name:'Topline',sub:'Revenue / order value',unit:'Values in ₹ Lakhs'},bot:{name:'Bottom line',sub:'Gross margin',unit:'Values in ₹ Lakhs (gross margin)'},
  qty:{name:'Quantity',sub:'Units sold',unit:'Values in units (Nos)'},act:{name:'Activity',sub:'Calls, meetings, demos',unit:'Activity counts · day / week / month / year'}};
const ACTS=[{id:'call',name:'Calls',icon:'phone'},{id:'meet',name:'Meetings',icon:'users'},{id:'visit',name:'Site visits',icon:'map-pin'},
  {id:'demo',name:'Demos / POCs',icon:'presentation'},{id:'opp',name:'New opportunities',icon:'bulb'},{id:'quote',name:'Quotes sent',icon:'file-invoice'}];
const ROLE_T={'Sr. Account Manager':{call:80,meet:16,visit:12,demo:4,opp:8,quote:10},'Account Manager':{call:100,meet:14,visit:10,demo:3,opp:8,quote:10},
  'Channel Manager':{call:80,meet:12,visit:8,demo:2,opp:6,quote:6},'Inside Sales':{call:250,meet:10,demo:2,opp:12,quote:12}};
const PACE=STG.PACE; // working days (Mon–Fri) done this month ÷ working days in the month
const MG=STG.MG;
const users=STG.users;
/* target versions — each revision applies from a month onward; earlier months keep the old target */
const MONTHS=['Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar'];
const MW=QW.flatMap(q=>[q/3,q/3,q/3]);           // seasonal weight of each month
const ALLM=[...Array(12).keys()];let YTDM=STG.YTDM,CURM=STG.CURM;
/* target basis — last year (FY 2025-26) achieved, split renewal vs new business, and renewals due this FY (from Renewal List) */
const BASIS={g:15,rr:90};   // default growth on new business %, expected renewal conversion %
/* brand × territory pool — used when a person has no history in that cell:
   open renewals = renewals due there with no owner; avgNew = average last-year new business per person there */
const CELL={};brands.forEach(bd=>{const k=bd.id,own=users.map(x=>x.basis[k]).filter(b=>b&&b.ly);
  CELL[k]={renOpen:0,avgNew:own.length?r1(own.reduce((a,b)=>a+b.ly-b.lyRen,0)/own.length*.6):30}});
function bOf(x,k){const mg=MG[k.split('@')[0]]||.15,c=CELL[k]||{renOpen:0,avgNew:0},b=x.basis[k];
  if(b&&b.ly)return{...b,src:'own'};
  return{ly:0,lyRen:0,lyB:0,mg,ren:r1((b?b.ren:0)+c.renOpen),newBase:c.avgNew,src:'pool'}}
// suggested topline: own history → renewals due × rate + LY new business × (1 + growth)
//                    no history   → (own + open) renewals × rate + team-average new business
// own history → last year × (1+growth) + extra renewals this year (expected renewals above last year's renewal sales) — never below LY × (1+growth)
const sugT=(b,g,rr)=>r1(b.src==='pool'?b.ren*rr/100+b.newBase:b.ly*(1+g/100)+Math.max(0,b.ren*rr/100-b.lyRen));
const sugB=(b,g,rr)=>r1(sugT(b,g,rr)*(b.ly?b.lyB/b.ly:b.mg));
// basis totals for a person, for the selected type and territory/brand filter
function basisSum(x,t=S.type,key=S.terr){let ly=0,ren=0;Object.entries(x.basis).forEach(([k,b])=>{if(key!=='all'&&!match(k,key))return;const f=t==='bot'?(b.ly?b.lyB/b.ly:b.mg):1;ly+=t==='bot'?b.lyB:b.ly;ren+=b.ren*f});return{ly:r1(ly),ren:r1(ren)}}
// brand basis for a person; brands with no history use the open-renewal pool + team average
const basisV=(x,k)=>x.basis[k]||{ly:0,lyRen:0,lyB:0,ren:bOf(x,k).ren,mg:MG[k]||.15,pool:1};
const sugKey=(x,k)=>{const v=x.basis[k];return !v||!v.ly&&!v.ren?sugT(bOf(x,k),BASIS.g,BASIS.rr):v.ly?sugT(bOf(x,k),BASIS.g,BASIS.rr):r1(v.ren*BASIS.rr/100)};
const sugKeyB=(x,k)=>{const v=basisV(x,k);return r1(sugKey(x,k)*(v.ly?v.lyB/v.ly:v.mg))};
const sugKeys=x=>[...new Set([...Object.keys(x.basis),...(M&&M.rows?M.rows.map(r=>r.key).filter(Boolean):[])])];
const vsLY=(T,ly)=>ly?Math.round((T-ly)/ly*100):null;
function sugLine(x){if(S.type==='act')return '';const b=basisSum(x),prevFY=STG.PREVFY;
  return `<div class="tgb-sug"><div><small>Last year · ${prevFY}</small><b>${b.ly?fmt(b.ly):'—'}</b></div><div><small>Renewals this year</small><b>${fmt(b.ren)}</b></div></div>`}
function lyLine(x,T){const b=basisSum(x),d=vsLY(T,b.ly),cov=T?Math.round(b.ren/T*100):0;
  return `<div class="tgb-ly"><span title="${STG.PREVFY} achieved">LY <b>${fmt(b.ly)}</b>${d!==null?` <em class="${d>=0?'up':'dn'}">${d>=0?'+':''}${d}%</em>`:' <em>new</em>'}</span><span title="Renewals due this FY (from Renewal List)">Renewals <b>${fmt(b.ren)}</b> <em class="mu">${cov}% of target</em></span></div>`}
const verAt=(x,m)=>{let v=x.revs[0];x.revs.forEach(r=>{if(r.from<=m)v=r});return v};
const vRange=(x,i)=>{const r=x.revs[i],nx=x.revs[i+1];return [r.from,nx?nx.from-1:11]};
// effective target over a set of months = each month's own version × that month's weight
const effT=(x,months,t=S.type,key=S.terr)=>r1(months.reduce((s,m)=>{const o=verAt(x,m)[t]||{};return s+(key==='all'?sumO(o):sumM(o,key))*MW[m]},0));
const S={type:'top',dim:'brand',hier:'region',smode:'cat',sclosed:new Set(),per:'month',tord:'team',tstyle:'org',ocz:'.85',ocOpen:new Set(),topen:new Set(),view:'tree',terr:'all',head:'',q:'',sort:'t',locked:false};
Object.assign(S,STG.keepS||{});if(S.terr!=='all'&&!brands.some(b=>b.id===S.terr))S.terr='all';
let M=null;

const sumO=o=>r1(Object.values(o).reduce((a,b)=>a+(+b||0),0));
// keys: 'hyd' = territory only, 'b_fort' = brand only, 'b_fort@hyd' = brand + territory
const kB=k=>k.includes('@')?k.split('@')[0]:k.startsWith('b_')?k:null;
const kT=k=>k.includes('@')?k.split('@')[1]:k.startsWith('b_')?null:k;
const basOf=k=>k.includes('@')?'bxt':k.startsWith('b_')?'brand':'terr';
const match=(k,id)=>id.startsWith('b_')?kB(k)===id:kT(k)===id;
const sumM=(o,id)=>r1(Object.entries(o).reduce((s,[k,v])=>s+(match(k,id)?(+v||0):0),0));
const uT=(x,t=S.terr)=>effT(x,ALLM,S.type,t);   // FY target, month-wise across versions
const uY=(x,t=S.terr)=>effT(x,YTDM,S.type,t);   // Apr–Sep target
const uA=(x,t=S.terr)=>t==='all'?sumO(x.ach):sumM(x.ach,t);
const tAssigned=id=>r1(users.reduce((s,x)=>s+effT(x,ALLM,S.type,id),0));
const tAch=id=>r1(users.reduce((s,x)=>s+sumM(x.ach,id),0));
const notSplit=dim=>r1(users.reduce((s,x)=>s+Object.entries(x.alloc).reduce((a,[k,v])=>a+((dim==='terr'?kT(k):kB(k))?0:(+v||0)),0),0));
const pct=(a,t)=>t?Math.round(a/t*100):0;
const cls=p=>p>=100?'g':p>=75?'a':'r';
const gapChip=g=>Math.abs(g)<.1?'<span class="tgb-chip c-ok"><i class="ti ti-check"></i>Fully assigned</span>':g>0?`<span class="tgb-chip c-un">${fmt(g)} open</span>`:`<span class="tgb-chip c-ov">${fmt(-g)} over</span>`;
const findDim=id=>id==='_all'?{id,name:'Not split by brand'}:terrs.find(t=>t.id===id)||brands.find(t=>t.id===id);
const tName=id=>id.includes('@')?findDim(kB(id)).name+' · '+findDim(kT(id)).name:findDim(id).name;
const isBrand=id=>id.startsWith('b_');
const dimList=()=>S.dim==='terr'?terrs:brands;
const DL=()=>S.dim!=='terr'?{one:'brand',many:'brands',Many:'Brands',icon:'tag'}:{one:'territory',many:'territories',Many:'Territories',icon:'map-pin'};
const fmtT=(v,t)=>t==='qty'?Math.round(v).toLocaleString('en-IN')+' Nos':(Math.abs(v)>=100?'₹'+(v/100).toFixed(2)+' Cr':'₹'+r1(v).toFixed(1)+' L');
function toast(m,i='circle-check'){const t=$('#tgb-toast');t.innerHTML=`<i class="ti ti-${i}"></i>${m}`;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2600)}

function renderKPIs(){
  const terrs=dimList(),L=DL(),T=r1(terrs.reduce((s,t)=>s+t.t,0)),A=r1(terrs.reduce((s,t)=>s+tAssigned(t.id),0)),AC=r1(terrs.reduce((s,t)=>s+tAch(t.id),0));
  const none=users.filter(x=>!sumO(x.alloc)).length,gaps=terrs.filter(t=>Math.abs(t.t-tAssigned(t.id))>=.1).length,p=pct(AC,A*YTD);
  $('#tgb-kpis').innerHTML=`
  <div class="tgb-kpi"><span>Company target (by ${L.one})</span><b>${fmt(T)}</b><small>${terrs.length} ${L.many}</small></div>
  <div class="tgb-kpi"><span>Assigned to people</span><b>${fmt(A)}</b><small class="${A<T?'wn':'up'}">${pct(A,T)}% of ${L.one} targets${(()=>{const v=oaOf(users);return v.a?` · <b class="kad">+${fmt(v.a)} added</b>`:''})()}</small></div>
  <div class="tgb-kpi"><span>YTD achieved (${STG.YTDLBL})</span><b>${fmt(AC)}</b><small class="${p>=90?'up':'wn'}">${p}% of YTD target</small></div>
  <div class="tgb-kpi"><span>${L.Many} with a gap</span><b>${gaps}</b><small>Assigned ≠ ${L.one} target</small></div>
  <div class="tgb-kpi"><span>Users without target</span><b>${none}</b><small>${none?users.filter(x=>!sumO(x.alloc)).map(x=>x.name).join(', '):'Everyone assigned'}</small></div>`;
}

function nsCard(){const d=S.dim==='terr'?'terr':'brand',ns=notSplit(d);if(ns<.1)return '';
  return `<div class="tgb-terr ns" title="Counted once here so totals don't double up"><div class="h"><span>Not split by ${d==='terr'?'territory':'brand'}</span><i class="ti ti-arrows-join"></i></div>
  <div class="amt">${fmt(ns)}</div><small>${d==='terr'?'Brand-only targets':'Territory-only targets'}</small></div>`}
function renderTerrs(){
  const terrs=dimList(),L=DL(),T=r1(terrs.reduce((s,t)=>s+t.t,0)),A=r1(terrs.reduce((s,t)=>s+tAssigned(t.id),0)),AC=r1(terrs.reduce((s,t)=>s+tAch(t.id),0));
  const card=(id,name,icon,t,a,ac,n)=>`<div class="tgb-terr ${S.terr===id?'on':''}" data-terr="${id}">
    <div class="h"><span>${name}</span><i class="ti ti-${icon}"></i></div>
    <div class="amt">${fmt(t)}</div><small>${n} people · ${pct(ac,a*YTD)}% YTD</small>
    <div class="tgb-stack"><i class="as" style="width:${Math.min(100,pct(a,t))}%"></i></div>${gapChip(r1(t-a))}</div>`;
  $('#tgb-terrs').innerHTML=card('all','All '+L.many,'world',T,A,AC,users.filter(x=>terrs.some(t=>sumM(x.alloc,t.id))).length)+
    terrs.map(t=>card(t.id,t.name,L.icon,t.t,tAssigned(t.id),tAch(t.id),users.filter(x=>sumM(x.alloc,t.id)).length)).join('')+nsCard();
}

function list(){
  let L=users.filter(x=>(!S.head||x.head===S.head)&&(!S.q||x.name.toLowerCase().includes(S.q.toLowerCase())));
  const k={t:x=>-uT(x),p:x=>S.type==='act'?-actScore(x):-pct(uA(x),uT(x)*YTD),n:x=>x.name};
  return L.sort((a,b)=>{const A=k[S.sort](a),B=k[S.sort](b);return A<B?-1:A>B?1:0});
}

function ring(p,base=100){if(p===null)return `<div class="tgb-ring" title="Year not started"><svg width="56" height="56"><circle cx="28" cy="28" r="23" fill="none" stroke="#e9edf5" stroke-width="6"/></svg><span style="color:#a3abc0">—</span></div>`;const c=2*Math.PI*23,col=p>=base?'#16a34a':p>=base*.75?'#f59e0b':'#ef4444';
  return `<div class="tgb-ring"><svg width="56" height="56"><circle cx="28" cy="28" r="23" fill="none" stroke="#e9edf5" stroke-width="6"/><circle cx="28" cy="28" r="23" fill="none" stroke="${col}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-Math.min(p,100)/100)}"/></svg><span>${p}%</span></div>`}

function renderCards(){
  const L=list();
  if(!L.length)return `<div class="tgb-cards"><div class="tgb-empty">No sales person matches the filters.</div></div>`;
  return `<div class="tgb-cards">${L.map(x=>{
    const T=uT(x),A=uA(x),YT=uY(x),p=pct(A,YT),has=Object.keys(x.alloc).length;
    if(!T){const msg=has||S.terr==='all'?'No target assigned yet':`No target in ${tName(S.terr)}`;
      return `<div class="tgb-card none"><div class="tgb-ch"><span class="tgb-av" style="background:${x.color}">${ini(x.name)}</span><div><b>${x.name}</b><small>${x.role}</small></div></div>
      <div style="color:var(--mu);display:flex;align-items:center;gap:8px"><i class="ti ti-target-off" style="font-size:20px"></i>${msg}</div>
      ${sugLine(x)}
      <div class="tgb-cf"><span>Reports to ${x.head}</span><button class="tgb-btn pri sm" data-edit="${x.id}" ${S.locked?'disabled':''}><i class="ti ti-plus"></i>Assign</button></div></div>`}
    const qs=QW.map((w,i)=>{const qt=effT(x,[i*3,i*3+1,i*3+2]),qa=i*3<YTDM.length?A*(i?.53:.47):0,qp=pct(qa,qt);
      return `<div class="tgb-q"><small><span>Q${i+1}</span><span>${num(qt)}</span></small><div class="t"><i class="${i*3<YTDM.length?cls(qp):(YTDM.length&&i*3===YTDM.length)?'cur':''}" style="width:${i*3<YTDM.length?Math.min(qp,100):(YTDM.length&&i*3===YTDM.length)?35:0}%"></i><em>${i*3<YTDM.length?qp+'%':(YTDM.length&&i*3===YTDM.length)?'Live':'—'}</em></div></div>`}).join('');
    const chips=Object.entries(x.alloc).filter(([,v])=>v).map(([k,v])=>`<span class="tgb-tchip ${S.terr===k?'hl':''} ${k==='_all'?'ns':''}"><i class="ti ti-${k.includes('@')?'tags':isBrand(k)?'tag':'map-pin'}"></i>${tName(k)} <b>${fmt(v)}</b></span>`).join('');
    return `<div class="tgb-card"><div class="tgb-ch"><span class="tgb-av" style="background:${x.color}">${ini(x.name)}</span><div><b>${x.name}</b><small>${x.role}</small></div>${ring(YT?p:null)}</div>
      ${tbFig([x])}
      ${lyLine(x,T)}
      ${x.isNew?`<div class="tgb-rev new"><span>New joiner · target from <b>${MONTHS[x.joinM||0]}</b> · ${fmt(S.terr==='all'?sumO(x.revs[x.revs.length-1][S.type]||{}):sumM(x.revs[x.revs.length-1][S.type]||{},S.terr))} /yr</span><button data-hist="${x.id}">History</button></div>`:x.revs.length>1?(()=>{const a=x.revs[x.revs.length-2],b=x.revs[x.revs.length-1],ra=S.terr==='all'?sumO(a[S.type]):sumM(a[S.type],S.terr),rb=S.terr==='all'?sumO(b[S.type]):sumM(b[S.type],S.terr);
        return `<div class="tgb-rev"><i class="ti ti-history"></i><span>Revised from <b>${MONTHS[b.from]}</b> · ${fmt(ra)} → ${fmt(rb)} /yr</span><button data-hist="${x.id}">History</button></div>`})():''}
      <div class="tgb-tchips">${chips}</div><div class="tgb-qs">${qs}</div>
      <div class="tgb-cf"><span><i class="ti ti-user-up"></i> ${x.head}</span><span style="display:flex;gap:6px">${x.revs.length>1?'':`<button class="tgb-btn sm" data-hist="${x.id}" title="Target history"><i class="ti ti-history"></i></button>`}<button class="tgb-btn sm" data-edit="${x.id}" ${S.locked?'disabled':''}><i class="ti ti-pencil"></i>Edit targets</button></span></div></div>`}).join('')}</div>`;
}

function renderMatrix(){
  const terrs=dimList(),D=DL(),L=list(),dis=S.locked?'disabled':'',hl=id=>S.terr===id?'hl':'';
  const cell=(k,v)=>`<input class="tgb-cell" data-k="${k}" value="${num(v)}" placeholder="—" inputmode="decimal" readonly title="Use Edit on the person to change">`;
  let h=`<div class="tgb-panel tgb-mx"><table class="tgb-t"><thead><tr><th>Sales person</th>${terrs.map(t=>`<th class="${hl(t.id)}">${t.name}</th>`).join('')}<th>Total</th><th>YTD %</th></tr></thead><tbody>
  <tr class="tt"><td><i class="ti ti-${D.icon}"></i> ${D.one==='brand'?'Brand':'Territory'} target</td>${terrs.map(t=>`<td class="${hl(t.id)}">${cell('t|'+t.id,t.t)}</td>`).join('')}<td>${fmt(terrs.reduce((s,t)=>s+t.t,0))}</td><td></td></tr>`;
  L.forEach(x=>{const T=r1(terrs.reduce((s,t)=>s+effT(x,ALLM,S.type,t.id),0)),p=pct(terrs.reduce((s,t)=>s+sumM(x.ach,t.id),0),r1(terrs.reduce((s,t)=>s+effT(x,YTDM,S.type,t.id),0)));
    h+=`<tr><td><div class="tgb-who"><span class="tgb-av" style="background:${x.color}">${ini(x.name)}</span><div><b>${x.name}</b><small>${x.role} · ${x.head}</small></div></div></td>`+
    terrs.map(t=>{const v=sumM(x.alloc,t.id),ex=x.alloc[t.id]||0,pp=pct(sumM(x.ach,t.id),v*YTD);return `<td class="${hl(t.id)}">${v!==ex?`<span class="tgb-ro" title="Includes brand + territory targets — edit in the form">${num(v)}</span>`:cell(`u|${x.id}|${t.id}`,v)}${v?`<i class="tgb-hm ${cls(pp)}" title="${pp}% YTD"></i>`:''}</td>`}).join('')+
    `<td><b>${T?fmt(T):'<span class="tgb-chip c-un">No target</span>'}</b></td><td class="${T?'g-'+(p>=100?'ok':p>=75?'un':'ov'):''}">${T?p+'%':'—'}</td></tr>`});
  h+=`<tr class="sum"><td>Assigned</td>${terrs.map(t=>`<td class="${hl(t.id)}">${fmt(tAssigned(t.id))}</td>`).join('')}<td>${fmt(terrs.reduce((s,t)=>s+tAssigned(t.id),0))}</td><td></td></tr>
  <tr class="gap"><td>Gap vs ${D.one} target</td>${terrs.map(t=>{const g=r1(t.t-tAssigned(t.id));return `<td class="${hl(t.id)} ${g>0?'g-un':g<0?'g-ov':'g-ok'}">${Math.abs(g)<.1?'<i class="ti ti-check"></i>':(g>0?'+':'')+num(g)}</td>`}).join('')}<td></td><td></td></tr>
  </tbody></table>
  <div class="tgb-leg"><span><i class="ti ti-history"></i> Cells = current target · Total = FY target month-wise across revisions</span><span><i class="sw" style="background:#bfead0"></i>≥100% YTD</span><span><i class="sw" style="background:#ffe0a8"></i>75–99%</span><span><i class="sw" style="background:#fbc9c9"></i>&lt;75%</span><span class="g-un">+ = still open to assign</span><span class="g-ov">− = over-assigned</span></div></div>`;
  return h;
}

/* activity targets */
// activity targets are stored monthly; shown per day / week / month / year
// 5 working days a week (Mon–Fri), 4.33 weeks a month → ≈21.65 working days a month
const WD_MONTH=5*4.33;
const PER={day:{f:1/WD_MONTH,pace:1,lbl:STG.PER_TXT.day,sfx:'per working day',note:'last working day'},week:{f:1/4.33,pace:STG.PER_TXT.weekPace,lbl:'This week',sfx:'per week (5 days)',note:'Mon–Fri'},
  month:{f:1,pace:PACE,lbl:STG.PER_TXT.month,sfx:'per month',note:STG.PER_TXT.note},year:{f:12,pace:STG.PER_TXT.yearPace,lbl:'FY '+STG.FY,sfx:'per year',note:'Apr–Mar'}};
const an=v=>v>=10?Math.round(v):Math.round(v*10)/10;
const pace=()=>PER[S.per].pace;
const tP=(x,id)=>x.act.t[id]?an(x.act.t[id]*PER[S.per].f):0;
const aP=(x,id)=>{const t=x.act.t[id];if(!t)return 0;const r=(x.act.a[id]||0)/(t*PACE);return Math.round(t*PER[S.per].f*pace()*r)};
const actScore=x=>{const ks=ACTS.filter(a=>x.act.t[a.id]);if(!ks.length)return 0;return Math.round(ks.reduce((s,a)=>s+Math.min(aP(x,a.id)/tP(x,a.id),1.5),0)/ks.length*100)};
const paceCls=p=>p>=pace()*100?'g':p>=pace()*80?'a':'r';
const fN=v=>an(v).toLocaleString('en-IN');
function renderKPIsAct(){let T=0,A=0;users.forEach(x=>ACTS.forEach(a=>{T+=tP(x,a.id);A+=aP(x,a.id)}));const P=PER[S.per];
  const behind=users.filter(x=>actScore(x)<pace()*90),p=pct(A,T),calls=users.reduce((s,x)=>s+aP(x,'call'),0),top=[...users].sort((a,b)=>actScore(b)-actScore(a))[0];
  $('#tgb-kpis').innerHTML=`
  <div class="tgb-kpi"><span>Activities planned · ${P.lbl}</span><b>${fN(T)}</b><small>${users.length} people · ${ACTS.length} activity types</small></div>
  <div class="tgb-kpi"><span>Done so far · ${P.lbl}</span><b>${fN(A)}</b><small class="${p>=pace()*100?'up':'wn'}">${p}% · expected pace ${Math.round(pace()*100)}%</small></div>
  <div class="tgb-kpi"><span>Calls logged · ${P.lbl}</span><b>${fN(calls)}</b><small>From call list / activity log</small></div>
  <div class="tgb-kpi"><span>Behind pace</span><b>${behind.length}</b><small>${behind.slice(0,3).map(x=>x.name.split(' ')[0]).join(', ')||'Everyone on track'}</small></div>
  <div class="tgb-kpi"><span>Top performer · ${P.lbl}</span><b style="font-size:17px">${top.name}</b><small class="up">${actScore(top)}% of targets</small></div>`}
function renderActCards(){const L=list(),dis=S.locked?'disabled':'';
  if(!L.length)return `<div class="tgb-cards"><div class="tgb-empty">No sales person matches the filters.</div></div>`;
  return `<div class="tgb-cards">${L.map(x=>{const sc=actScore(x);
    return `<div class="tgb-card"><div class="tgb-ch"><span class="tgb-av" style="background:${x.color}">${ini(x.name)}</span><div><b>${x.name}</b><small>${x.role}</small></div>${ring(sc,Math.round(pace()*100))}</div>
    <div class="tgb-acts2">${ACTS.filter(a=>x.act.t[a.id]).map(a=>{const t=tP(x,a.id),v=aP(x,a.id),p=pct(v,t);
      return `<div class="tgb-arow"><i class="ti ti-${a.icon}"></i><span>${a.name}</span><span class="v"><b>${v}</b> / ${t}</span><div class="tgb-abar"><i class="${paceCls(p)}" style="width:${Math.min(p,100)}%"></i><s style="left:${pace()*100}%" title="Expected pace (${PER[S.per].note})"></s></div></div>`}).join('')}</div>
    <div class="tgb-cf"><span><i class="ti ti-user-up"></i> ${x.head}</span><button class="tgb-btn sm" data-aedit="${x.id}" ${dis}><i class="ti ti-pencil"></i>Edit targets</button></div></div>`}).join('')}</div>`}
function renderActMatrix(){const L=list(),dis=S.locked?'disabled':'',tt={},ta={};
  let h=`<div class="tgb-panel tgb-mx"><table class="tgb-t"><thead><tr><th>Sales person</th>${ACTS.map(a=>`<th><i class="ti ti-${a.icon}"></i> ${a.name}</th>`).join('')}<th>Score</th></tr></thead><tbody>`;
  L.forEach(x=>{const sc=actScore(x);
    h+=`<tr><td><div class="tgb-who"><span class="tgb-av" style="background:${x.color}">${ini(x.name)}</span><div><b>${x.name}</b><small>${x.role} · ${x.head}</small></div></div></td>`+
    ACTS.map(a=>{const t=tP(x,a.id),v=aP(x,a.id);tt[a.id]=(tt[a.id]||0)+t;ta[a.id]=(ta[a.id]||0)+v;
      return `<td><input class="tgb-cell" data-a="${x.id}|${a.id}" value="${t||''}" placeholder="—" inputmode="decimal" ${dis}><small class="tgb-done">${t?v+' done':''}</small>${t?`<i class="tgb-hm ${paceCls(pct(v,t))}"></i>`:''}</td>`}).join('')+
    `<td class="g-${sc>=pace()*100?'ok':sc>=pace()*80?'un':'ov'}"><b>${sc}%</b></td></tr>`});
  h+=`<tr class="sum"><td>Team total</td>${ACTS.map(a=>`<td>${fN(ta[a.id]||0)} / ${fN(tt[a.id]||0)}</td>`).join('')}<td></td></tr></tbody></table>
  <div class="tgb-leg"><span>Cells are targets ${PER[S.per].sfx} · "done" = logged ${PER[S.per].lbl.toLowerCase()}</span><span><i class="sw" style="background:#bfead0"></i>On or ahead of pace (${Math.round(pace()*100)}%, ${PER[S.per].note})</span><span><i class="sw" style="background:#ffe0a8"></i>Slightly behind</span><span><i class="sw" style="background:#fbc9c9"></i>Behind</span></div></div>`;
  return h}

function setType(t){S.type=t;if(t!=='act'){users.forEach(x=>{x.alloc=x.data[t].alloc;x.ach=x.data[t].ach});[...terrs,...brands].forEach(z=>z.t=z.tt[t])}
  ROOT.querySelectorAll('#tgb-types button').forEach(b=>b.classList.toggle('on',b.dataset.type===t));$('#tgb-unitlbl').textContent=TYPES[t].unit;render()}
/* ===== Tree view — targets rolled up level by level ===== */
const TORD={team:['team','person','brand'],brand:['brand','person'],tp:['team','person']};
const LV={team:{l:'Team',ic:'👥'},person:{l:'Sales person'},brand:{l:'Brand',ic:'🏷'},terr:{l:'Territory',ic:'📍'}};
const effK=(x,months,t,k)=>r1(months.reduce((s,m)=>s+((verAt(x,m)[t]||{})[k]||0)*MW[m],0));
function treeRecs(){const t=S.type,q=S.q.toLowerCase(),out=[];
  users.filter(x=>(!S.head||x.head===S.head)&&(!q||x.name.toLowerCase().includes(q))).forEach(x=>{
    const keys=new Set();x.revs.forEach(r=>Object.keys(r[t]||{}).forEach(k=>keys.add(k)));
    if(!keys.size){out.push({x,team:x.head,person:x.id,brand:null,terr:null,T:0,Y:0,A:0,none:true});return}
    keys.forEach(k=>{if(S.terr!=='all'&&!match(k,S.terr))return;
      out.push({x,team:x.head,person:x.id,brand:kB(k),terr:kT(k),T:effK(x,ALLM,t,k),Y:effK(x,YTDM,t,k),A:(x.data[t].ach||{})[k]||0})})});
  return out}
function treeBuild(recs,levels,path=''){const lv=levels[0];if(!lv)return [];const g=new Map();
  recs.forEach(r=>{const id=r[lv]??'—';if(!g.has(id))g.set(id,[]);g.get(id).push(r)});
  return [...g.entries()].map(([id,rs])=>{const p=path+'/'+lv+':'+id,leafNone=rs.every(r=>r.none);
    return{id,lv,p,rs,T:r1(rs.reduce((s,r)=>s+r.T,0)),Y:r1(rs.reduce((s,r)=>s+r.Y,0)),A:r1(rs.reduce((s,r)=>s+r.A,0)),
      kids:leafNone?[]:treeBuild(rs.filter(r=>!r.none),levels.slice(1),p),none:leafNone}}).sort((a,b)=>b.T-a.T)}
function nodeLabel(n){const r=n.rs[0];
  if(n.lv==='person'){const x=r.x;return `<span class="tgb-av" style="background:${x.color}">${ini(x.name)}</span><span class="tt-nm"><b>${x.name}</b><small>${x.role}${x.revs.length>1?' · <em class="tt-rev">revised '+MONTHS[x.revs[x.revs.length-1].from]+'</em>':''}</small></span>`}
  if(n.lv==='team'){const n2=new Set(n.rs.map(r=>r.person)).size;return `<span class="tt-ic team">${ini(n.id)}</span><span class="tt-nm"><b>${n.id}'s team</b><small>${n2} sales ${n2>1?'people':'person'}</small></span>`}
  if(n.id==='—')return `<span class="tt-ic">–</span><span class="tt-nm"><b class="mu">Not set</b></span>`;
  return `<span class="tt-ic ${n.lv}">${n.lv==='brand'?'B':'T'}</span><span class="tt-nm"><b>${tName(n.id)}</b><small>${LV[n.lv].l}</small></span>`}
function treeRows(nodes,depth,out){nodes.forEach(n=>{const open=S.topen.has(n.p),has=n.kids.length>0,p=pct(n.A,n.Y);
  out.push(`<div class="tt-row d${Math.min(depth,3)} ${n.lv}" style="--d:${depth}">
    <div class="tt-name">${has?`<button class="tt-tg ${open?'open':''}" data-tt="${esc(n.p)}" aria-label="${open?'Collapse':'Expand'}">▸</button>`:'<span class="tt-tg sp"></span>'}${nodeLabel(n)}
      ${n.lv==='person'?`<button class="tt-act" data-edit="${n.rs[0].x.id}" ${S.locked?'disabled':''}>Edit</button><button class="tt-act" data-hist="${n.rs[0].x.id}">History</button>`:''}</div>
    ${n.none?`<div class="tt-none">No target assigned</div>`:`<div class="tt-v">${fmt(n.T)}</div><div class="tt-v mu">${fmt(n.Y)}</div><div class="tt-v">${fmt(n.A)}</div>
    <div class="tt-p"><div class="tt-bar"><i class="${cls(p)}" style="width:${Math.min(p,100)}%"></i></div><b class="g-${p>=100?'ok':p>=75?'un':'ov'}">${n.Y?p+'%':'—'}</b></div>`}</div>`);
  if(has&&open)treeRows(n.kids,depth+1,out)})}
function renderTree(){const lv=TORD[S.tord],recs=treeRecs(),root=treeBuild(recs,lv);
  const T=r1(recs.reduce((s,r)=>s+r.T,0)),Y=r1(recs.reduce((s,r)=>s+r.Y,0)),A=r1(recs.reduce((s,r)=>s+r.A,0)),p=pct(A,Y),out=[];
  treeRows(root,0,out);
  return `<div class="tgb-panel tt">
    <div class="tt-tools">${tstyleSeg()}<span class="tt-path">${lv.map(l=>`<span>${LV[l].l}</span>`).join('<i>›</i>')}</span><span class="tt-sp"></span>
      <button class="tgb-btn sm" data-act="tt-exp">Expand all</button><button class="tgb-btn sm" data-act="tt-col">Collapse all</button></div>
    <div class="tt-tbl"><div class="tt-row tt-h"><div>${TYPES[S.type].name}${S.terr!=='all'?' · '+tName(S.terr):''}</div><div class="tt-v">FY target</div><div class="tt-v">YTD target</div><div class="tt-v">YTD achieved</div><div class="tt-p">Achievement</div></div>
      <div class="tt-row tt-root"><div class="tt-name"><span class="tt-tg sp"></span><span class="tt-ic root">∑</span><span class="tt-nm"><b>Company total</b><small>All teams · ${FYL()}</small></span></div>
        <div class="tt-v">${fmt(T)}</div><div class="tt-v mu">${fmt(Y)}</div><div class="tt-v">${fmt(A)}</div><div class="tt-p"><div class="tt-bar"><i class="${cls(p)}" style="width:${Math.min(p,100)}%"></i></div><b>${Y?p+'%':'—'}</b></div></div>
      ${out.join('')||'<div class="tgb-empty">No sales person matches the filters.</div>'}</div>
    <div class="tgb-leg"><span>FY target and YTD target follow each month's target version</span><span><i class="sw" style="background:#bfead0"></i>≥100%</span><span><i class="sw" style="background:#ffe0a8"></i>75–99%</span><span><i class="sw" style="background:#fbc9c9"></i>&lt;75%</span></div></div>`}
function renderActTree(){const L=list(),teams=[...new Set(L.map(x=>x.head))],out=[],row=(d,cls2,name,t,v,extra='')=>{const p=pct(v,t);
    return `<div class="tt-row d${d} ${cls2}" style="--d:${d}"><div class="tt-name">${name}${extra}</div><div class="tt-v">${t?fN(t):'—'}</div><div class="tt-v">${fN(v)}</div>
    <div class="tt-p"><div class="tt-bar"><i class="${paceCls(p)}" style="width:${Math.min(p,100)}%"></i><s style="left:${pace()*100}%"></s></div><b>${t?p+'%':'—'}</b></div></div>`};
  teams.forEach(h=>{const ms=L.filter(x=>x.head===h),pt='/team:'+h,op=S.topen.has(pt);
    const tt=ms.reduce((s,x)=>s+ACTS.reduce((a,c)=>a+tP(x,c.id),0),0),tv=ms.reduce((s,x)=>s+ACTS.reduce((a,c)=>a+aP(x,c.id),0),0);
    out.push(row(0,'team',`<button class="tt-tg ${op?'open':''}" data-tt="${esc(pt)}">▸</button><span class="tt-ic team">${ini(h)}</span><span class="tt-nm"><b>${h}'s team</b><small>${ms.length} people · all activities</small></span>`,tt,tv));
    if(op)ms.forEach(x=>{const pp=pt+'/person:'+x.id,o2=S.topen.has(pp),t2=ACTS.reduce((a,c)=>a+tP(x,c.id),0),v2=ACTS.reduce((a,c)=>a+aP(x,c.id),0);
      out.push(row(1,'person',`<button class="tt-tg ${o2?'open':''}" data-tt="${esc(pp)}">▸</button><span class="tgb-av" style="background:${x.color}">${ini(x.name)}</span><span class="tt-nm"><b>${x.name}</b><small>${x.role} · score ${actScore(x)}%</small></span>`,t2,v2,
        `<button class="tt-act" data-edit="${x.id}">Edit</button>`));
      if(o2)ACTS.filter(a=>x.act.t[a.id]).forEach(a=>out.push(row(2,'leaf',`<span class="tt-tg sp"></span><span class="tt-ic act">${a.name[0]}</span><span class="tt-nm"><b>${a.name}</b></span>`,tP(x,a.id),aP(x,a.id))))})});
  return `<div class="tgb-panel tt act">
    <div class="tt-tools">${tstyleSeg()}<span class="tt-path"><span>Team</span><i>›</i><span>Sales person</span><i>›</i><span>Activity</span></span><span class="tt-sp"></span>
      <button class="tgb-btn sm" data-act="tt-exp">Expand all</button><button class="tgb-btn sm" data-act="tt-col">Collapse all</button></div>
    <div class="tt-tbl"><div class="tt-row tt-h"><div>Activity · ${PER[S.per].lbl}</div><div class="tt-v">Target</div><div class="tt-v">Done</div><div class="tt-p">Progress · line = expected pace</div></div>${out.join('')}</div></div>`}
/* ===== Org-chart tree (Teams-page style) ===== */
// hierarchy mirrors the Sales Person tree: parent sales person = team head; leaf teams hold the reps
const ORG=STG.ORG;
const hueOf=n=>COLORS[[...n].reduce((s,c)=>s+c.charCodeAt(0),0)%COLORS.length];
const tstyleSeg=()=>`<div class="tgb-seg" id="tgb-tsty"><button data-v="org" class="${S.tstyle==='org'?'on':''}">Org chart</button><button data-v="list" class="${S.tstyle==='list'?'on':''}">List</button></div>`;
function ocMembers(n){return [...ocDirect(n),...(n.kids||[]).flatMap(ocMembers)]}
// people sitting directly on this node (territory people, or zone / state-level people like a zonal manager)
function ocDirect(n){const q=S.q.toLowerCase(),reg=n.terr||n.id.startsWith('z_')||n.id.startsWith('t_');if(n.kids&&!reg)return [];
  return users.filter(x=>(reg?x.geo===n.id:x.head===n.head)&&(!S.head||x.head===S.head)&&(!q||x.name.toLowerCase().includes(q)))}
function ocMetric(xs){if(S.type==='act'){const t=xs.reduce((s,x)=>s+ACTS.reduce((a,c)=>a+tP(x,c.id),0),0),v=xs.reduce((s,x)=>s+ACTS.reduce((a,c)=>a+aP(x,c.id),0),0);return{act:1,t,v,p:pct(v,t)}}
  const T=r1(xs.reduce((s,x)=>s+uT(x),0)),Y=r1(xs.reduce((s,x)=>s+uY(x),0)),A=r1(xs.reduce((s,x)=>s+uA(x),0));return{T,Y,A,p:pct(A,Y)}}
// both topline & bottom line for a set of people: FY target, YTD achieved / YTD target, %
function tbOf(xs,t){const k=S.terr;const T=r1(xs.reduce((a,x)=>a+effT(x,ALLM,t,k),0)),Y=r1(xs.reduce((a,x)=>a+effT(x,YTDM,t,k),0)),
  A=r1(xs.reduce((a,x)=>a+(k==='all'?sumO(x.data[t].ach||{}):sumM(x.data[t].ach||{},k)),0));return{T,Y,A,p:pct(A,Y)}}
function tbFig(xs,dark,compact){if(compact)return `<div class="tbc">${['top','bot'].map(t=>{const m=tbOf(xs,t),c=cls(m.p);
    return `<div class="tbc-r ${t}"><div class="l1"><span>${t==='top'?'Topline':'Bottom line'}</span><b>${fmtT(m.T,t)}</b><em class="${m.Y?'g-'+(c==='g'?'ok':c==='a'?'un':'ov'):''}">${m.Y?m.p+'%':'—'}</em></div>
      <div class="tb-bar"><i class="${c}" style="width:${Math.min(m.p,100)}%"></i></div><div class="l3">YTD <b>${fmtT(m.A,t)}</b> of ${fmtT(m.Y,t)}</div></div>`}).join('')}</div>`;
  return `<div class="tb ${dark?'dk':''}"><div class="tb-h"><span></span><span>FY target</span><span>YTD achieved</span><span></span></div>
  ${['top','bot'].map(t=>{const m=tbOf(xs,t),c=cls(m.p);return `<div class="tb-r ${t}"><span class="tb-l">${t==='top'?'Topline':'Bottom line'}</span><b>${fmtT(m.T,t)}</b>
    <span class="tb-a"><b>${fmtT(m.A,t)}</b><em> / ${fmtT(m.Y,t)}</em></span><span class="tb-p ${m.Y?'g-'+(c==='g'?'ok':c==='a'?'un':'ov'):''}">${m.Y?m.p+'%':'—'}</span>
    <div class="tb-bar"><i class="${c}" style="width:${Math.min(m.p,100)}%"></i></div></div>`}).join('')}</div>`}
function ocFig(m,dark,xs){if(!m.act&&xs)return tbFig(xs,dark,!dark);const c=m.act?paceCls(m.p):cls(m.p);
  return `<div class="oc-fig">${m.act?`<div><small>Target · ${PER[S.per].lbl}</small><b>${fN(m.t)}</b></div><div><small>Done</small><b>${fN(m.v)}</b></div>`
    :`<div><small>FY target</small><b>${fmt(m.T)}</b></div><div><small>YTD achieved</small><b>${fmt(m.A)}<em> / ${fmt(m.Y)}</em></b></div>`}</div>
    <div class="oc-pr"><div class="oc-pb"><i class="${c}" style="width:${Math.min(m.p,100)}%"></i>${m.act?`<s style="left:${pace()*100}%"></s>`:''}</div><b class="${dark?'':'g-'+(c==='g'?'ok':c==='a'?'un':'ov')}">${(m.act?m.t:m.Y)?m.p+'%':'—'}</b></div>`}
function ocPerson(x){const isAct=S.type==='act',m=ocMetric([x]),keys=isAct?[]:Object.keys(x.alloc).filter(k=>S.terr==='all'||match(k,S.terr));
  const none=isAct?!ACTS.some(a=>x.act.t[a.id]):!uT(x);
  return `<div class="oc-p ${none?'none':''}"><div class="oc-ph"><span class="tgb-av" style="background:${x.color}">${ini(x.name)}</span>
    <div class="oc-pn"><b>${x.name}</b><small>${x.role}</small></div>${x.isNew?`<span class="oc-tag new" title="Added after the original plan">NEW · ${MONTHS[x.joinM||0].toUpperCase()}</span>`:x.revs.length>1&&!isAct?`<span class="oc-tag rev" title="Target revised">REV ${MONTHS[x.revs[x.revs.length-1].from].toUpperCase()}</span>`:''}</div>
    ${none?`<div class="oc-nt">No target assigned</div>${isAct?'':sugLine(x)}`:ocFig(m,0,[x])+(isAct?'':lyLine(x,uT(x)))}
    ${keys.length?`<div class="oc-chips">${keys.slice(0,2).map(k=>`<span>${tName(k)}</span>`).join('')}${keys.length>2?`<span class="more">+${keys.length-2}</span>`:''}</div>`:''}
    <div class="oc-pa"><button data-open="${x.id}" title="Open target document">Open</button><button data-edit="${x.id}" ${S.locked?'disabled':''}>${none?'Assign':'Edit'}</button>${isAct?'':`<button data-hist="${x.id}">History</button>`}</div></div>`}
// Original (approved v1) + Added (new joiners) ± Revised (changes to existing people) = Current
function oaOf(xs){const t=S.type,o=r1(xs.reduce((a,x)=>a+(x.isNew?0:(S.terr==='all'?sumO(x.revs[0][t]||{}):sumM(x.revs[0][t]||{},S.terr))),0));
  const c=r1(xs.reduce((a,x)=>a+uT(x),0)),ad=r1(xs.filter(x=>x.isNew).reduce((a,x)=>a+uT(x),0));return{o,a:ad,r:r1(c-o-ad),c}}
function oaBlock(xs){if(S.type==='act')return '';const v=oaOf(xs);if(!v.c&&!v.o)return '';
  return `<div class="oc-oa">${v.o?`<div class="o"><small>Original</small><b>${fmt(v.o)}</b></div>`:''}${v.a?`<div class="a"><small>+ Added</small><b>${fmt(v.a)}</b></div>`:''}${Math.abs(v.r)>=.1?`<div class="r"><small>${v.r>0?'+':'−'} Revised</small><b>${fmt(Math.abs(v.r))}</b></div>`:''}<div class="c"><small>= Current</small><b>${fmt(v.c)}</b></div></div>`}
function ocNode(n,root){const xs=ocMembers(n),m=ocMetric(xs),leaf=!n.kids,open=S.ocOpen.has(n.id),reg=S.hier==='region',dx=leaf?xs:ocDirect(n),zl=GEO.kids.includes(n)?'zone':'state';
  if(!xs.length&&!root&&!reg)return '';
  const money=S.type!=='act',cur=r1(xs.reduce((a,x)=>a+uT(x),0));
  let setT=0,lbl='';
  if(root){setT=r1(brands.reduce((a,b)=>a+(b.tt[S.type]||0),0));lbl='Company target'}
  else if(reg){setT=((GEOT[n.id]||{})[S.type])||0;lbl='Top-down target'}
  else if(S.type==='top'){setT=leaf?teamTop(n.id):r1(TEAMS().reduce((a,t)=>a+teamTop(t.id),0));lbl='Team target'}
  const gap=r1(setT-cur),edit=reg&&money&&S.terr==='all'?`<button class="oc-edit" data-geo="${n.id}" title="Set top-down target / split to the level below">✎ ${setT?'Set':'Set target'}</button>`:'';
  const setLine=money&&(setT||edit)?`<div class="oc-set"><span>${lbl} <b>${setT?fmt(setT):'—'}</b></span>${edit}
    ${setT?`<span class="gp ${Math.abs(gap)<.5?'ok':gap>0?'un':'ov'}">${Math.abs(gap)<.5?'✓ people match':gap>0?fmt(gap)+' not given yet':fmt(-gap)+' over'}</span>`:''}</div>`:'';
  const card=root?`<div class="oc-card root"><b>${reg?'Company':n.name}</b><small>${reg?'All regions':'Company total'} · ${xs.length} people · ${FYL()}</small>${setLine}${money?oaBlock(xs):''}${ocFig(m,1,xs)}</div>`
   :`<div class="oc-card ${leaf?'leaf':''} ${open?'open':''} ${reg?'geo':''}"><div class="oc-top"><b>${n.name}</b><span class="oc-cnt">${xs.length}</span></div>
     ${n.head?`<div class="oc-hd"><span class="tgb-av" style="background:${hueOf(n.head)}">${ini(n.head)}</span>Head · ${n.head}</div>`:`<div class="oc-hd"><span class="oc-geo">${n.terr?'Territory':GEO.kids.includes(n)?'Zone':'State'}</span></div>`}
     ${setLine}${xs.length?(money?oaBlock(xs):'')+ocFig(m,0,xs):'<div class="oc-empty">No people in this territory yet</div>'}
     ${!leaf&&reg&&!root?(dx.length?`<div class="oc-foot"><button class="oc-show" data-ocp="${n.id}">${open?'Hide ▴':`${dx.length} at ${zl} level ▾`}</button><button class="oc-add" data-addp="${n.id}" title="Add a person at ${zl} level">+ Add</button></div>`:`<button class="oc-show sub" data-addp="${n.id}">+ Add ${zl}-level person</button>`):''}
     ${leaf?(xs.length?`<div class="oc-foot"><button class="oc-show" data-ocp="${n.id}">${open?'Hide people ▴':`Show ${xs.length} ${xs.length>1?'people':'person'} ▾`}</button><button class="oc-add" ${n.terr?`data-addp="${n.id}"`:`data-addt="${n.head}"`} title="Add a new person here with a target">+ Add</button></div>`:`<button class="oc-show" data-addp="${n.id}">+ Add person here</button>`):''}</div>`;
  const kids=n.kids?n.kids.map(k=>ocNode(k)).filter(Boolean):[];
  return `<li>${card}${open&&dx.length&&(leaf||reg)?`<div class="oc-people">${!leaf?`<div class="oc-plbl">${n.name} · ${zl}-level people</div>`:''}${dx.map(ocPerson).join('')}<button class="oc-p oc-pnew" ${n.terr||reg?`data-addp="${n.id}"`:`data-addt="${n.head}"`}>+ Add new person ${n.terr?'in '+n.name:!leaf&&reg?'at '+n.name+' '+zl+' level':'to '+n.name}</button></div>`:''}${kids.length?`<ul>${kids.join('')}</ul>`:''}</li>`}
function renderOrg(){const R=S.hier==='region'?GEO:ORG;
  return `<div class="tgb-panel oc-wrap"><div class="tt-tools">${tstyleSeg()}<div class="tgb-seg" id="tgb-hier"><button data-v="region" class="${S.hier==='region'?'on':''}">By region</button><button data-v="team" class="${S.hier==='team'?'on':''}">By team</button></div>
    <span class="oc-lg">${S.type==='act'?`Activity · ${PER[S.per].lbl}`:`${TYPES[S.type].name}${S.terr!=='all'?' · '+tName(S.terr):''} · top-down vs bottom-up`}</span><span class="tt-sp"></span>
    <button class="tgb-btn sm" data-act="addp">+ Add person</button><button class="tgb-btn sm" data-act="oc-all">Show all people</button><button class="tgb-btn sm" data-act="oc-none">Hide people</button>
    <span class="tgb-seg oc-z">${[['.7','70%'],['.85','85%'],['1','100%']].map(([v,l])=>`<button data-ocz="${v}" class="${S.ocz==v?'on':''}">${l}</button>`).join('')}</span></div>
    <div class="oc-scroll"><div class="oc" style="zoom:${S.ocz}"><ul>${ocNode(R,1)}</ul></div></div></div>`}

/* ===== Region hierarchy — company → zone → territory → people ===== */
const GEO=STG.GEO;
const geoFind=(id,n=GEO)=>n.id===id?n:(n.kids||[]).map(k=>geoFind(id,k)).find(Boolean);
const geoLeaves=(n=GEO)=>n.kids?n.kids.flatMap(geoLeaves):[n];
const geoAll=(n=GEO)=>[n,...(n.kids||[]).flatMap(geoAll)];
const zoneOf=g=>GEO.kids.find(z=>geoAll(z).some(l=>l.id===g));
let GEOT=STG.GEOT;   // top-down targets per zone / territory: {id:{top,bot}} (₹ L)
const geoLY=(n,t)=>r1(ocMembers(n).reduce((a,x)=>a+Object.values(x.basis).reduce((c,v)=>c+(t==='bot'?v.lyB:v.ly),0),0));
/* set / split a top-down target */
function openGeo(id){const n=geoFind(id),g=k=>({top:(GEOT[k]||{}).top||0,bot:(GEOT[k]||{}).bot||0});
  M={geo:id,val:id==='co'?null:g(id),kids:Object.fromEntries((n.kids||[]).map(k=>[k.id,g(k.id)]))};
  $('#tgb-ov').classList.remove('drw');drawGeo();$('#tgb-ov').classList.add('on')}
const geoTop=(id,t)=>id==='co'?r1(brands.reduce((a,b)=>a+(b.tt[t]||0),0)):r1(((M&&M.geo===id&&M.val)?M.val[t]:(GEOT[id]||{})[t])||0);
function drawGeo(){const n=geoFind(M.geo),root=M.geo==='co',ks=n.kids||[],xs=ocMembers(n),dk=root?[]:ocDirect(n),dkT=t=>r1(dk.reduce((a,x)=>a+sumO(x.data[t].alloc),0));
  const tot=t=>root?geoTop('co',t):(+M.val[t]||0),sumK=t=>r1(ks.reduce((a,k)=>a+(+M.kids[k.id][t]||0),0)+dkT(t)),bu=t=>r1(xs.reduce((a,x)=>a+(x.data[t]?sumO(x.data[t].alloc):0),0));
  const gp=t=>{const g=r1(tot(t)-sumK(t));return Math.abs(g)<.5?'<span class="ok">✓ matched</span>':g>0?`<span class="un">${fmtT(g,t)} not split</span>`:`<span class="ov">${fmtT(-g,t)} over</span>`};
  const inp=(key,t,v)=>`<input data-gv="${key}|${t}" value="${num(v)}" placeholder="—" inputmode="decimal">`;
  $('#tgb-md').innerHTML=`<div class="tgb-mh"><h3>${n.name} · overall target<button data-act="close">✕</button></h3></div>
  <div class="tgb-mb">
    <p class="cp-p">Set the overall topline and bottom line here. Split it by category and brand in the <b>Brand split</b> view.</p>
    <div class="gx2-top">
      ${['top','bot'].map(t=>`<div class="${t}"><small>${t==='top'?'Topline':'Bottom line'} target</small>${root?`<b>${fmtT(tot(t),t)}</b>`:`<span class="gx-in">${inp('self',t,tot(t))}<i>₹ L</i></span>`}
        <em>Last year ${fmtT(geoLY(n,t),t)} · people now ${fmtT(bu(t),t)}</em></div>`).join('')}
      <div class="mg"><small>Margin</small><b>${tot('top')?Math.round(tot('bot')/tot('top')*100)+'%':'—'}</b>${root?'<button class="tw-link" data-act="org">Change in Company target</button>':''}</div></div>
    ${ks.length?`<div class="gx-h"><b>Split to ${ks.every(k=>k.terr)?'territories':'the level below'}</b><button class="tw-link" data-act="geo-split">Split by last-year share</button></div>
    <div class="gx2-t"><div class="h"><div>${ks.every(k=>k.terr)?'Territory':'Region'}</div><div>LY topline</div><div>Topline</div><div>Bottom line</div><div>Margin</div></div>
      ${ks.map(k=>{const v=M.kids[k.id];return `<div><div>${k.name}</div><div class="mu">${fmtT(geoLY(k,'top'),'top')}</div><div>${inp(k.id,'top',v.top)}</div><div>${inp(k.id,'bot',v.bot)}</div><div class="mu">${+v.top?Math.round(v.bot/v.top*100)+'%':'—'}</div></div>`}).join('')}
      ${dk.length?`<div class="zl"><div>${GEO.kids.includes(n)?'Zone':'State'}-level people<small>${dk.map(x=>x.name).join(', ')}</small></div><div class="mu">${fmtT(r1(dk.reduce((a,x)=>a+Object.values(x.basis).reduce((c,v)=>c+v.ly,0),0)),'top')}</div><div>${fmtT(dkT('top'),'top')}</div><div>${fmtT(dkT('bot'),'bot')}</div><div class="mu">${dkT('top')?Math.round(dkT('bot')/dkT('top')*100)+'%':'—'}</div></div>`:''}
      <div class="t"><div>Total split</div><div class="mu">${fmtT(geoLY(n,'top'),'top')}</div><div>${fmtT(sumK('top'),'top')}</div><div>${fmtT(sumK('bot'),'bot')}</div><div class="mu">${sumK('top')?Math.round(sumK('bot')/sumK('top')*100)+'%':'—'}</div></div>
      <div class="gg"><div>vs ${n.name}</div><div></div><div>${gp('top')}</div><div>${gp('bot')}</div><div></div></div></div>`:'<p class="gx-msg">People in this territory get their own targets from their cards (Edit / Assign).</p>'}</div>
  <div class="tgb-mf"><button class="tgb-btn" data-act="close">Cancel</button><button class="tgb-btn pri" data-act="geo-save">Save</button></div>`}
function geoSplit(){const n=geoFind(M.geo),ks=n.kids||[];if(!ks.length)return;
  ['top','bot'].forEach(t=>{const top=M.geo==='co'?geoTop('co',t):r1((+M.val[t]||0)-ocDirect(n).reduce((a,x)=>a+sumO(x.data[t].alloc),0)),ly=ks.map(k=>geoLY(k,t)),tot=ly.reduce((a,v)=>a+v,0);
    ks.forEach((k,i)=>M.kids[k.id][t]=tot?Math.round(top*ly[i]/tot):Math.round(top/ks.length));
    const big=ly.indexOf(Math.max(...ly));M.kids[ks[big].id][t]=r1(M.kids[ks[big].id][t]+top-ks.reduce((a,k)=>a+M.kids[k.id][t],0))});drawGeo()}

/* ===== Brand split — each region's overall target divided by category, then brand ===== */
const CATS=STG.CATS;
let GEOC=STG.GEOC,GEOB=STG.GEOB;   // per FY: GEOC[node][cat]={top,bot}, GEOB[node][brand]={top,bot}
const bName=id=>brands.find(b=>b.id===id).name;
function nodeMix(n,t){const xs=ocMembers(n),m={};brands.forEach(b=>m[b.id]=xs.reduce((a,x)=>a+((x.basis[b.id]||{})[t==='bot'?'lyB':'ly']||0),0));
  if(!Object.values(m).some(Boolean))brands.forEach(b=>m[b.id]=b.tt[t]||0);return m}   // no history → company brand mix
function splitVals(n,mode,t){const root=n.id==='co';
  if(mode==='brand')return Object.fromEntries(brands.map(b=>[b.id,root?(b.tt[t]||0):(((GEOB[n.id]||{})[b.id]||{})[t]||0)]));
  return Object.fromEntries(CATS.map(c=>[c.id,root?r1(c.brands.reduce((a,bid)=>a+(brands.find(x=>x.id===bid).tt[t]||0),0)):(((GEOC[n.id]||{})[c.id]||{})[t]||0)]))}
function autoSplit(id,t){const n=geoFind(id),tot=geoTop(id,t),mix=nodeMix(n,t),mt=Object.values(mix).reduce((a,v)=>a+v,0);if(!tot||!mt)return;
  const bv={};brands.forEach(b=>bv[b.id]=Math.round(tot*mix[b.id]/mt));const big=brands.reduce((m,b)=>mix[b.id]>mix[m.id]?b:m,brands[0]);bv[big.id]=r1(bv[big.id]+tot-Object.values(bv).reduce((a,v)=>a+v,0));
  brands.forEach(b=>((GEOB[id]=GEOB[id]||{})[b.id]=GEOB[id][b.id]||{})[t]=bv[b.id]);
  CATS.forEach(c=>((GEOC[id]=GEOC[id]||{})[c.id]=GEOC[id][c.id]||{})[t]=r1(c.brands.reduce((a,bid)=>a+bv[bid],0)))}
function renderSplit(){const t=S.type==='act'?'top':S.type,mode=S.smode,rows=[];
  const walk=(n,d)=>{rows.push([n,d]);if(n.kids&&!S.sclosed.has(n.id))n.kids.forEach(k=>walk(k,d+1))};walk(GEO,0);
  const cols=mode==='cat'?CATS.map(c=>({id:c.id,name:c.name,cat:1})):CATS.flatMap(c=>[...c.brands.map(bid=>({id:bid,name:bName(bid),cat:c})),{id:c.id,name:c.name+' total',sub:c}]);
  const head=mode==='brand'?`<div class="sp-r sp-g" style="--c:${cols.length}"><div></div><div></div>${CATS.map(c=>`<div class="g" style="grid-column:span ${c.brands.length+1}">${c.name}</div>`).join('')}<div></div></div>`:'';
  const body=rows.map(([n,d])=>{const root=n.id==='co',tot=geoTop(n.id,t),vals=splitVals(n,mode,t),catv=splitVals(n,'cat',t);
    const sum=r1(mode==='cat'?Object.values(vals).reduce((a,v)=>a+v,0):brands.reduce((a,b)=>a+vals[b.id],0)),g=r1(tot-sum);
    const cells=cols.map(c=>{if(c.sub){const s2=r1(c.sub.brands.reduce((a,bid)=>a+vals[bid],0)),cv=catv[c.sub.id],bad=cv&&Math.abs(s2-cv)>=.5;
        return `<div class="sub ${bad?'bad':''}" title="${cv?'Category target '+fmtT(cv,t):'No category target'}">${s2?fmtT(s2,t):'—'}${bad?`<small>cat ${fmtT(cv,t)}</small>`:''}</div>`}
      const v=vals[c.id]||0;return root?`<div class="ro">${v?fmtT(v,t):'—'}</div>`:`<div><input data-sv="${n.id}|${mode}|${c.id}" value="${num(v)}" placeholder="—" inputmode="decimal" ${S.locked?'disabled':''}></div>`}).join('');
    return `<div class="sp-r ${root?'root':''} d${d}" style="--c:${cols.length};--d:${d}">
      <div class="nm">${n.kids?`<button class="tt-tg ${S.sclosed.has(n.id)?'':'open'}" data-sc="${n.id}">▸</button>`:'<span class="tt-tg sp"></span>'}<span><b>${n.name}</b><small>${root?'Company':n.terr?'Territory':GEO.kids.includes(n)?'Zone':'State'}</small></span></div>
      <div class="tot">${tot?fmtT(tot,t):`<button class="tw-link" data-geo="${n.id}">Set total</button>`}</div>${cells}
      <div class="gp">${!tot?'<span class="mu">—</span>':Math.abs(g)<.5?'<span class="ok">✓</span>':g>0?`<span class="un">${fmtT(g,t)} left</span>`:`<span class="ov">${fmtT(-g,t)} over</span>`}${!root&&tot?`<button class="sp-mix" data-smix="${n.id}" title="Split this row (topline & bottom line) by its last-year brand mix">↻ LY mix</button>`:''}</div></div>`}).join('');
  return `<div class="tgb-panel sp">
    <div class="tt-tools"><div class="tgb-seg" id="tgb-smode"><button data-v="cat" class="${mode==='cat'?'on':''}">By category</button><button data-v="brand" class="${mode==='brand'?'on':''}">By brand</button></div>
      <span class="oc-lg">${TYPES[t].name} · each row's overall target divided into ${mode==='cat'?'categories':'brands'}</span><span class="tt-sp"></span>
      <button class="tgb-btn sm" data-act="sp-all">Split all rows by last-year mix</button></div>
    <div class="sp-scroll"><div class="sp-tbl">${head}<div class="sp-r h" style="--c:${cols.length}"><div>Region</div><div class="tot">Overall target</div>${cols.map(c=>`<div class="${c.sub?'sub':''}">${c.sub?'Total':c.name}</div>`).join('')}<div class="gp">Left to split</div></div>${body}</div></div>
    <div class="tgb-leg"><span>Overall targets come from the region tree (✎ Set) · company row comes from Company target</span>${mode==='brand'?'<span>Red category total = brands don’t add up to the category target</span>':''}</div></div>`}

/* add a new person mid-year — their target shows as "Added" all the way up */
/* Sales Person master — in Frappe this is the Sales Person doctype (link field); designation comes from Employee, reports to = parent_sales_person */
const SP_EXTRA=[];
function spList(){return [...users.map((x,i)=>({name:x.name,emp:x.emp||'HR-EMP-'+String(11+i*2).padStart(5,'0'),desig:x.role.replace(' (new)',''),parent:x.head,geo:x.geo,uid:x.id,has:hasT(x)})),
  ...SP_EXTRA.filter(p=>!users.some(u=>u.name===p.name))]}
function spSug(){const q=(M.q||'').toLowerCase(),L=spList().filter(p=>!q||(p.name+' '+p.emp+' '+p.desig).toLowerCase().includes(q)).sort((a,b)=>(a.has?1:0)-(b.has?1:0));
  return `${L.length?L.map(p=>`<button class="sp-o ${p.has?'dis':''}" ${p.has?'disabled':''} data-spick="${esc(p.name)}"><span class="tgb-av sm" style="background:${hueOf(p.name)}">${ini(p.name)}</span>
    <span><b>${p.name}</b><small>${p.emp} · ${p.desig} · Reports to ${p.parent}</small></span>${p.has?'<em>Has a target</em>':''}</button>`).join(''):'<div class="sp-none">No sales person found</div>'}
    <button class="sp-o new" data-spnew="1"><i class="ti ti-plus"></i><span><b>Create a new Sales Person${M.q?' “'+esc(M.q)+'”':''}</b><small>Opens the Sales Person quick entry</small></span></button>`}
function openAddP(geo,head){M={addp:1,name:'',q:'',sp:null,role:'Account Manager',head:head||(TEAMS()[0]||{}).head||'',geo:geo||'',from:STG.inProgress?Math.min(CURM+1,11):0,rows:{},ov:{top:'',bot:''}};
  $('#tgb-ov').classList.remove('drw');drawAddP();$('#tgb-ov').classList.add('on')}
function drawAddP(){const fw=MW.slice(M.from).reduce((a,b)=>a+b,0),T=+M.ov.top||0,ok=!!M.sp&&M.geo&&T>0&&!(+M.ov.bot>T);
  const path=M.geo?(zoneOf(M.geo).id===M.geo?zoneOf(M.geo).name+' › whole zone':[zoneOf(M.geo).name,geoFind(M.geo).name].join(' › ')):'';
  $('#tgb-md').innerHTML=`<div class="tgb-mh"><h3>Add person to targets<button data-act="close">✕</button></h3></div>
  <div class="tgb-mb"><div class="tgb-f">
    <label class="full"><span>Sales Person <span class="req">*</span></span><div class="sp-link"><i class="ti ti-search"></i><input data-apl="1" value="${esc(M.sp?M.sp.name:M.q)}" placeholder="Search sales person by name or employee ID" autocomplete="off">${M.sp?'<button class="sp-x" data-spclr="1" title="Clear">✕</button>':''}
      <div class="sp-dd" id="sp-dd" style="display:none"></div></div><small class="sp-hint">Link to <b>Sales Person</b> · designation, reports to and territory are fetched from it</small></label>
    ${M.sp?`<label>Designation<input value="${esc(M.sp.desig)}" readonly class="ro"></label><label>Employee<input value="${esc(M.sp.emp)}" readonly class="ro"></label><label>Reports to<input value="${esc(M.sp.parent)} · ${esc((TEAMS().find(t=>t.head===M.sp.parent)||{}).name||'')}" readonly class="ro"></label>`:''}
    <label>Territory<select data-ap="geo"><option value="">Select…</option>${GEO.kids.map(z=>`<optgroup label="${z.name}">${geoAll(z).map(l=>`<option value="${l.id}" ${l.id===M.geo?'selected':''}>${l===z?'Whole '+z.name+' zone (zone level)':l.kids?'Whole '+l.name+' (state level)':(geoAll(z).some(p=>p.kids&&p!==z&&p.kids.includes(l))?'— ':'')+l.name}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <label>Target starts from<select data-ap="from">${MONTHS.map((m,i)=>`<option value="${i}" ${i===M.from?'selected':''}>${m} ${i<9?STG.Y1:STG.Y1+1}</option>`).join('')}</select></label></div>
    <div class="ap-h"><b>Overall annual target</b><small>${M.from?`Counts ${Math.round(fw*100)}% of the year (from ${MONTHS[M.from]})`:'Full year'}</small></div>
    <div class="ap-ov">
      <label class="top"><small>Topline</small><span class="gx-in"><input data-apo="top" value="${M.ov.top||''}" placeholder="0" inputmode="decimal"><i>₹ L</i></span><em>${+M.ov.top?fmtT(M.ov.top*fw,'top')+' this FY':''}</em></label>
      <label class="bot"><small>Bottom line</small><span class="gx-in"><input data-apo="bot" value="${M.ov.bot||''}" placeholder="0" inputmode="decimal"><i>₹ L</i></span><em>${+M.ov.bot?fmtT(M.ov.bot*fw,'bot')+' this FY':''}</em></label>
      <div class="mg"><small>Margin</small><b>${+M.ov.top&&+M.ov.bot?Math.round(M.ov.bot/M.ov.top*100)+'%':'—'}</b></div></div>
    <p class="cp-p" style="margin-top:10px">Brands are decided later — use <b>Edit</b> on this person's card to split the overall target by brand.</p>
    ${ok?`<p class="gx-msg ok">${fmtT(T*fw,'top')} will show as <b>Added</b> on ${path} › Company</p>`:''}</div>
  <div class="tgb-mf"><button class="tgb-btn" data-act="close">Cancel</button><button class="tgb-btn pri" data-act="ap-save" ${ok?'':'disabled'}>Add person</button></div>`}
function saveAddP(){const sp=M.sp,from=M.from,geo=M.geo,top=+M.ov.top||0,bot=+M.ov.bot||0;closeWiz();
  APP.save('save_person_target',{fiscal_year:STG.FY,sales_person:sp.uid||sp.name,rows:JSON.stringify([{brand:'',top,bot}]),from_month:from,
    territory:STG.TNAME[geo]||'',is_new_joiner:1,reason:'New joiner target'},`${sp.name} added — target shows as Added up to Company`)}

function ttAll(open){S.topen.clear();if(!open)return;
  if(S.type==='act'){list().forEach(x=>{S.topen.add('/team:'+x.head);S.topen.add('/team:'+x.head+'/person:'+x.id)});return}
  const walk=ns=>ns.forEach(n=>{if(n.kids.length){S.topen.add(n.p);walk(n.kids)}});walk(treeBuild(treeRecs(),TORD[S.tord]))}

let PG='tree';
function setPage(pg){PG=pg;ROOT.querySelectorAll('#pg-tabs button').forEach(b=>b.classList.toggle('on',b.dataset.pg===pg));
  $('.tgb-hero').style.display=$('.tgb-main').style.display=pg==='tree'?'':'none';$('#tl-root').style.display=pg==='list'?'':'none';window.scrollTo(0,0);render()}
ROOT.addEventListener('focusin',e=>{if(e.target.dataset&&e.target.dataset.apl){const d=$('#sp-dd');d.innerHTML=spSug();d.style.display=''}});
ROOT.addEventListener('input',e=>{if(e.target.dataset&&e.target.dataset.apl){M.q=e.target.value;M.sp=null;const d=$('#sp-dd');d.innerHTML=spSug();d.style.display=''}});
ROOT.addEventListener('mousedown',e=>{const p=e.target.closest('[data-spick],[data-spnew],[data-spclr]');if(!p){const d=$('#sp-dd');if(d&&!e.target.closest('.sp-link'))d.style.display='none';return}e.preventDefault();
  if(p.dataset.spclr){M.sp=null;M.q='';drawAddP();return setTimeout(()=>$('[data-apl]').focus(),0)}
  if(p.dataset.spnew){$('#sp-dd').style.display='none';closeWiz();return frappe.new_doc('Sales Person',{sales_person_name:M&&M.q||''})}
  const sp=spList().find(x=>x.name===p.dataset.spick);if(!sp||sp.has)return;M.sp=sp;M.q='';if(sp.geo)M.geo=sp.geo;M.head=sp.parent;drawAddP()});
ROOT.addEventListener('click',e=>{const o=e.target.closest('[data-open]');if(o){setPage('list');return TLIST.open(o.dataset.open)}const b=e.target.closest('[data-pg]');if(b){if(b.dataset.pg==='list'&&window.TLIST)TLIST.open(null);setPage(b.dataset.pg)}});
function render(){if(PG==='list'&&window.TLIST)return TLIST.render();const act=S.type==='act',sm=S.view==='summary';$('#tgb-terrwrap').style.display=act||sm?'none':'';
  ['#tgb-head','#tgb-sort','.tgb-search'].forEach(q=>$(q).style.display=sm?'none':'');
  if(sm&&window.SUMM){act?renderKPIsAct():renderKPIs();$('#tgb-ttl').textContent='Summary · topline & bottom line';$('#tgb-per').style.display='none';$('#tgb-tord').style.display='none';return SUMM.render()}
  const tree=S.view==='tree',org=tree&&S.tstyle==='org';$('#tgb-tord').style.display=tree&&!act&&!org?'':'none';
  $('#tgb-view button[data-v=matrix]').lastChild.textContent=act?'Person × Activity':S.dim==='bxt'?'Brand × Territory grid':S.dim==='brand'?'Person × Brand':'Person × Territory';
  $('#tgb-dim').style.display='none';$('#tgb-per').style.display=act?'':'none';
  if(act){renderKPIsAct();$('#tgb-ttl').textContent='Activity targets · '+{day:STG.PER_TXT.day+' (last working day)',week:STG.PER_TXT.week,month:STG.PER_TXT.monthYear,year:FYL()}[S.per];$('#tgb-body').innerHTML=org?renderOrg():tree?renderActTree():S.view==='cards'?renderActCards():renderActMatrix();return}
  renderKPIs();renderTerrs();$('#tgb-ttl').textContent=TYPES[S.type].name+' · '+(S.terr==='all'?'All '+DL().many:tName(S.terr));
  if(S.dim==='bxt')$('#tgb-ttl').textContent=TYPES[S.type].name+' · Brand × Territory';
  if(tree)$('#tgb-ttl').textContent=TYPES[S.type].name+' · Tree';
  if(S.view==='split'){$('#tgb-ttl').textContent=TYPES[S.type].name+' · Brand split';$('#tgb-body').innerHTML=renderSplit();return}
  $('#tgb-body').innerHTML=org?renderOrg():tree?renderTree():S.view==='cards'?renderCards():S.dim==='bxt'?renderBxT():renderMatrix()}
function renderBxT(){const sumK=k=>r1(users.reduce((s,x)=>s+(x.alloc[k]||0),0));
  let h=`<div class="tgb-panel tgb-mx"><table class="tgb-t"><thead><tr><th>Brand</th>${terrs.map(t=>`<th>${t.name}</th>`).join('')}<th>Not split</th><th>Total</th></tr></thead><tbody>`;
  brands.forEach(b=>{let tot=0;
    h+=`<tr><td><div class="tgb-who"><span class="tgb-av" style="background:var(--soft);color:var(--acc2)"><i class="ti ti-tag"></i></span><div><b>${b.name}</b><small>Brand target ${fmt(b.t)}</small></div></div></td>`;
    terrs.forEach(t=>{const k=b.id+'@'+t.id,v=sumK(k),n=users.filter(x=>x.alloc[k]).length;tot+=v;
      h+=`<td>${v?`<button class="tgb-bx" data-bx="${k}"><b>${num(v)}</b><small>${n} ${n>1?'people':'person'}</small></button>`:'<span class="tgb-fut">—</span>'}</td>`});
    const ns=sumK(b.id);tot+=ns;
    h+=`<td>${ns?`<button class="tgb-bx ns" data-bx="${b.id}"><b>${num(ns)}</b><small>all territories</small></button>`:'<span class="tgb-fut">—</span>'}</td><td><b>${fmt(tot)}</b></td></tr>`});
  let tt=0;
  h+=`<tr class="gap"><td>Not split by brand</td>${terrs.map(t=>{const v=sumK(t.id);tt+=v;return `<td>${v?`<button class="tgb-bx ns" data-bx="${t.id}"><b>${num(v)}</b><small>all brands</small></button>`:'—'}</td>`}).join('')}<td></td><td><b>${fmt(tt)}</b></td></tr>
  <tr class="sum"><td>Territory total</td>${terrs.map(t=>`<td>${fmt(tAssigned(t.id))}</td>`).join('')}<td>${fmt(notSplit('terr'))}</td><td>${fmt(users.reduce((s,x)=>s+sumO(x.alloc),0))}</td></tr></tbody></table>
  <div class="tgb-leg"><span><i class="ti ti-tags"></i> Cells = brand + territory targets · click to see who holds them</span><span>Not split = set on only one of brand or territory</span></div></div>`;
  return h}

/* wizard — every row is Brand + Territory with Topline & Bottom line; activity in the same form */
const MT=['top','bot'];
const TL={top:'Topline (₹ L)',bot:'Bottom line (₹ L)'};
const PATS={even:[.25,.25,.25,.25],seasonal:QW,q4:[.2,.22,.26,.32]};
const STEPS=['Sales person','Topline & bottom line','Activity','Quarterly split'];
const blankRow=()=>({key:'',t2:'',top:'',bot:''});
const rowKey=r=>r.key||'';
const selMT=()=>MT;
const colTot=t=>r1(M.rows.reduce((s,r)=>s+(parseFloat(r[t])||0),0));
function loadRows(x){const keys=new Set();MT.forEach(t=>Object.keys(x.data[t].alloc).forEach(k=>keys.add(k)));
  M.ov=null;if(keys.has('_all')){M.ov={top:sumO(x.data.top.alloc),bot:sumO(x.data.bot.alloc)};keys.delete('_all');M.from=x.revs[x.revs.length-1].from}
  M.rows=[...keys].map(k=>({key:k,t2:'',top:x.data.top.alloc[k]||'',bot:x.data.bot.alloc[k]||''}));
  if(!M.rows.length)M.rows=[blankRow()]}
function openWiz(uid,type){const x=users.find(y=>y.id===uid);
  M={uid:uid||'',from:x&&hasT(x)?CURM:0,reason:'',rows:[blankRow()],act:x?{...x.act.t}:{},aper:S.type==='act'?S.per:'month',role:false,pat:x?x.pat:'seasonal',appr:'Reporting manager',g:BASIS.g,rr:BASIS.rr};
  if(x)loadRows(x);
  $('#tgb-ov').classList.add('drw');drawWiz();$('#tgb-ov').classList.add('on');
  if(type==='act'){const s=$('#tw-act');if(s)s.scrollIntoView({block:'start'})}}
function closeWiz(){$('#tgb-ov').classList.remove('on','drw');M=null}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function drawWiz(){
  const keep=$('#tw-main')?$('#tw-main').scrollTop:0;
  const x=users.find(y=>y.id===M.uid),rev=x&&hasT(x),T=colTot('top'),B=colTot('bot'),mg=T?Math.round(B/T*100):0;
  const full=M.rows.filter(r=>rowKey(r)&&parseFloat(r.top)>0),part=M.rows.filter(r=>(r.key||r.t2||r.top||r.bot)&&!(rowKey(r)&&parseFloat(r.top)>0));
  const botHigh=M.rows.filter(r=>(parseFloat(r.bot)||0)>(parseFloat(r.top)||0)&&parseFloat(r.top)>0);
  const openFor=id=>{const other=users.filter(y=>y.id!==M.uid).reduce((s,y)=>s+sumM(y.data.top.alloc,id),0),mine=M.rows.filter(r=>r.key===id).reduce((s,r)=>s+(parseFloat(r.top)||0),0),b=brands.find(d=>d.id===id);return r1(b.tt.top-other-mine)};
  const overB=[...new Set(M.rows.map(r=>r.key).filter(Boolean))].filter(id=>openFor(id)<0);
  const needReason=rev&&!M.ov&&M.from>0&&!M.reason.trim();
  const ovLeft=M.ov?{top:r1(M.ov.top-T),bot:r1(M.ov.bot-B)}:null;
  const ok=!!x&&(full.length>0||!!M.ov)&&!needReason&&!botHigh.length&&!(ovLeft&&(ovLeft.top<-.05||ovLeft.bot<-.05));
  const checks=[
    [!!x,x?'Sales person selected':'Select a sales person'],
    [full.length>0?true:M.ov?null:false,full.length?`${full.length} brand${full.length>1?'s':''} complete`:M.ov?'Not split by brand yet — you can save and split later':'Add at least one brand'],
    ...(ovLeft&&(ovLeft.top<-.05||ovLeft.bot<-.05)?[[false,'Brands add up to more than the overall target']]:[]),
    ...(part.length?[[null,`${part.length} row${part.length>1?'s are':' is'} incomplete — will be skipped`]]:[]),
    ...(botHigh.length?[[false,'Bottom line is higher than topline on a row']]:[]),
    ...(rev?[[!needReason,needReason?'Reason for change is required':'Reason recorded']]:[]),
    ...overB.map(id=>[null,`${tName(id)} is over its brand target`])];

  const head=`<div class="tw-h">
    ${x?`<span class="tgb-av" style="background:${x.color}">${ini(x.name)}</span>`:'<span class="tgb-av tw-new">+</span>'}
    <div class="tw-ht"><h3>${x?(rev?'Edit targets':'Assign targets')+' · '+x.name:'Assign targets'}</h3>
      <small>${x?`${x.role} · reports to ${x.head} · ${FYL()}`:'Choose a sales person to start · '+FYL()}</small></div>
    ${x?`<select class="tw-person" data-w="uid" title="Switch sales person">${users.map(y=>`<option value="${y.id}" ${y.id===M.uid?'selected':''}>${y.name} — ${y.role}</option>`).join('')}</select>`:''}
    <button class="tw-x" data-act="close" title="Close">✕</button></div>`;

  const ovCard=M.ov?`<div class="tw-ov"><div class="i">◔</div><div class="t"><b>Overall target — split it by brand</b><small>Added as an overall target. Divide it into brands below; anything not split stays as “Not split by brand”.</small></div>
    ${['top','bot'].map(t=>`<div class="n"><small>${t==='top'?'Topline':'Bottom line'}</small><b>${fmtT(M.ov[t],t)}</b><em class="${ovLeft[t]<-.05?'ov':Math.abs(ovLeft[t])<.05?'ok':'un'}">${ovLeft[t]<-.05?fmtT(-ovLeft[t],t)+' over':Math.abs(ovLeft[t])<.05?'✓ fully split':fmtT(ovLeft[t],t)+' left'}</em></div>`).join('')}
    <button class="tw-link" data-act="ov-mix">Split by company brand mix</button></div>`:'';
  const revCard=rev&&!M.ov?`<div class="tw-rev">
    <div class="tw-rev-i">⟲</div>
    <div class="tw-rev-b"><b>Changing an existing target</b>
      <small>${M.from===0?`Replaces v${x.revs[x.revs.length-1].v} for the whole year — no history kept.`:`Saves as v${x.revs[x.revs.length-1].v+1}. ${MONTHS[0]}–${MONTHS[M.from-1]} keep the old target; the new one applies from ${MONTHS[M.from]}.`}</small></div>
    <label>Effective from<select data-w="from">${MONTHS.map((m,i)=>`<option value="${i}" ${M.from===i?'selected':''}>${m} ${i<9?STG.Y1:STG.Y1+1}${i===0?' · whole year':i===CURM?' · this month':''}</option>`).join('')}</select></label>
    <label class="grow"><span>Reason${M.from>0?' <i>*</i>':''}</span><input data-w="reason" value="${esc(M.reason)}" placeholder="e.g. took over Cisco Bengaluru accounts" class="${needReason?'err':''}"></label></div>`:'';

  // person-level basis: total last-year topline and this year's renewals (all brands & territories)
  const LYp=x?r1(Object.values(x.basis).reduce((t,v)=>t+v.ly,0)):0,RNp=x?r1(sugKeys(x).reduce((t,k)=>t+basisV(x,k).ren,0)):0;
  const prevFY=STG.PREVFY;
  const rows=M.rows.map((r,i)=>{const tp=parseFloat(r.top)||0,bt=parseFloat(r.bot)||0,bad=bt>tp&&tp>0;
    return `<div class="tw-tr">
      <div class="tw-c" data-l="Brand"><select data-r="key" data-i="${i}" class="${r.key?'':'ph'}"><option value="">Select brand</option>${brands.map(o=>`<option value="${o.id}" ${o.id===r.key?'selected':''} ${M.rows.some((q,j)=>j!==i&&q.key===o.id)?'disabled':''}>${o.name}</option>`).join('')}</select></div>
      <div class="tw-c num" data-l="Topline"><input data-r="top" data-i="${i}" value="${r.top}" inputmode="decimal" placeholder="0"></div>
      <div class="tw-c num" data-l="Bottom line"><input data-r="bot" data-i="${i}" value="${r.bot}" inputmode="decimal" placeholder="0" class="${bad?'err':''}"></div>
      <div class="tw-c mg ${bad?'bad':''}" data-l="Margin">${tp&&bt?Math.round(bt/tp*100)+'%':'—'}</div>
      <div class="tw-c rm"><button data-rm="${i}" title="Remove row">✕</button></div></div>`}).join('');

  const money=`<section class="tw-sec">
    <div class="tw-sh"><div><h4>Topline &amp; bottom line</h4><small>By brand · annual · ₹ Lakhs</small></div></div>
    <div class="tw-tbl"><div class="tw-tr tw-th"><div>Brand</div><div class="rt">Topline</div><div class="rt">Bottom line</div><div class="rt">Margin</div><div></div></div>
      ${rows}
      <div class="tw-tr tw-ft"><div class="add b1"><button class="tw-link" data-act="addrow" ${M.rows.length>=brands.length?'disabled':''}>+ Add row</button></div>
        <div class="rt strong" data-l="Topline">${fmtT(T,'top')}</div><div class="rt strong" data-l="Bottom line">${fmtT(B,'bot')}</div><div class="rt" data-l="Margin">${T&&B?mg+'%':'—'}</div><div></div></div></div></section>`;

  const role=x?x.role.replace(' (new)',''):'',f=PER[M.aper].f,unit={day:'/day',week:'/wk',month:'/mo',year:'/yr'}[M.aper];
  const act=`<section class="tw-sec" id="tw-act">
    <div class="tw-sh"><div><h4>Activity targets</h4><small>Working days only · Mon–Fri · optional</small></div>
      <div class="tgb-seg" id="tgb-aper">${['day','week','month','year'].map(k=>`<button data-v="${k}" class="${M.aper===k?'on':''}">${k==='day'?'Day':k==='week'?'Week':k==='month'?'Month':'Year'}</button>`).join('')}</div></div>
    <div class="tw-acts">${ACTS.map(a=>{const m=M.act[a.id]||0;return `<label class="tw-a ${m?'set':''}"><span class="tw-ai">${a.name.slice(0,1)}</span>
      <span class="tw-an">${a.name}<small>${m?(M.aper==='month'?'≈ '+an(m/WD_MONTH)+' per working day':'≈ '+an(m)+' per month'):'Not set'}</small></span>
      <span class="tw-ain"><input data-at="${a.id}" value="${m?an(m*f):''}" placeholder="0" inputmode="decimal"><em>${unit}</em></span></label>`}).join('')}</div>
    ${x?`<div class="tw-arow"><button class="tw-link" data-act="tpl">Use ${role} template</button>
      <label class="tw-chk"><input type="checkbox" data-aw="role" ${M.role?'checked':''}>Apply to everyone with role “${role}”</label></div>`:''}</section>`;

  const w=PATS[M.pat],qmax=Math.max(...w);
  const phase=`<section class="tw-sec">
    <div class="tw-sh"><div><h4>Quarterly phasing</h4><small>How the annual numbers spread across the year</small></div>
      <div class="tgb-seg">${[['even','Even'],['seasonal','Seasonal'],['q4','Q4-heavy']].map(([k,l])=>`<button data-pat="${k}" class="${M.pat===k?'on':''}">${l}</button>`).join('')}</div></div>
    <div class="tw-qs">${w.map((q,i)=>`<div class="tw-q"><div class="tw-qb"><i style="height:${q/qmax*100}%"></i></div><b>Q${i+1}</b><small>${['Apr–Jun','Jul–Sep','Oct–Dec','Jan–Mar'][i]}</small>
      <span>${T?fmtT(T*q,'top'):'—'}</span><span class="mu">${B?fmtT(B*q,'bot'):'—'}</span></div>`).join('')}</div></section>`;

  // separate section: last year (brand-wise topline & bottom line), this year's renewals, and what we're giving this time
  const LYBp=x?r1(Object.values(x.basis).reduce((t,v)=>t+v.lyB,0)):0,dLY=T&&LYp?vsLY(T,LYp):null,cov=T?Math.round(RNp/T*100):0;
  // suggestion per brand: own history → renewals × rate + LY new business × (1+growth); renewals only when no LY sales
  const sgK=k=>sugKey(x,k),allK=x?sugKeys(x):[];
  const SGp=x?r1(allK.reduce((t,k)=>t+sgK(k),0)):0;
  const byB=x?brands.map(bd=>{const ks=allK.filter(k=>k===bd.id),rs=M.rows.filter(r=>r.key===bd.id);
      const ly=r1(ks.reduce((t,k)=>t+basisV(x,k).ly,0)),lyB=r1(ks.reduce((t,k)=>t+basisV(x,k).lyB,0)),ren=r1(ks.reduce((t,k)=>t+basisV(x,k).ren,0)),sg=r1(ks.reduce((t,k)=>t+sgK(k),0)),
        tt=r1(rs.reduce((t,r)=>t+(parseFloat(r.top)||0),0)),tb=r1(rs.reduce((t,r)=>t+(parseFloat(r.bot)||0),0));
      return{id:bd.id,n:bd.name,ly,lyB,ren,sg,tt,tb,ks}}).filter(o=>o.ly||o.ren||o.tt):[];
  const g=(a,b)=>{const d=vsLY(a,b);return d===null||!a?'<span class="mu">—</span>':`<span class="${d>=0?'up':'dn'}">${d>=0?'▲':'▼'} ${Math.abs(d)}%</span>`};
  const used=o=>o.sg&&Math.abs(o.tt-o.sg)<.15;
  const basisSec=x?`<section class="tw-sec tw-bsec">
    <div class="tw-sh"><div><h4>Last year &amp; this year</h4><small>${prevFY} sales vs what we're giving in ${FYL()}</small></div>
      ${SGp?`<span class="tw-fx">Suggested = <i class="c-ly">last year</i> + ${BASIS.g}% growth + <i class="c-rn">extra renewals</i> this year</span>`:''}</div>
    <div class="tw-tiles t5">
      <div class="k-ly"><small>Last year topline</small><b>${LYp?fmtT(LYp,'top'):'—'}</b><em>${LYp?prevFY+' achieved':'No sales in '+prevFY}</em></div>
      <div class="k-lb"><small>Last year bottom line</small><b>${LYBp?fmtT(LYBp,'bot'):'—'}</b><em>${LYp?Math.round(LYBp/LYp*100)+'% margin':''}</em></div>
      <div class="k-rn"><small>Renewals this year</small><b>${fmtT(RNp,'top')}</b><em>Due in ${FYL()}</em></div>
      <div class="k-sg"><small>Suggested</small><b>${SGp?fmtT(SGp,'top'):'—'}</b>${SGp?`<button class="tw-use" data-bsug="all">${byB.length&&byB.every(used)?'✓ In use':'Use suggestion'}</button>`:'<em>No history to suggest from</em>'}</div>
      <div class="k-ty"><small>Giving this time</small><b>${fmtT(M.ov?Math.max(M.ov.top,T):T,'top')}</b><em>${M.ov&&M.ov.top-T>.05?`${fmtT(M.ov.top-T,'top')} not split by brand yet`:T?`${dLY===null?'':(dLY>=0?'▲ ':'▼ ')+Math.abs(dLY)+'% vs last year · '}${cov}% renewals`:'Enter targets below'}</em></div></div>
    ${byB.length?`<div class="tw-btbl">
      <div class="h"><div class="nm">Brand</div><div class="c-ly"><i></i>LY topline</div><div class="c-lb"><i></i>LY bottom line</div><div>LY margin</div><div class="c-rn"><i></i>Renewals</div><div class="c-sg"><i></i>Suggested</div><div class="hl">This year topline</div><div class="hl">This year bottom line</div><div>Growth</div></div>
      ${byB.map(o=>`<div><div class="nm"><span class="tw-bd">${o.n.slice(0,1)}</span>${o.n}</div><div class="c-ly">${o.ly?fmtT(o.ly,'top'):'—'}</div><div class="c-lb">${o.lyB?fmtT(o.lyB,'bot'):'—'}</div><div class="mu">${o.ly?Math.round(o.lyB/o.ly*100)+'%':'—'}</div><div class="c-rn">${fmtT(o.ren,'top')}</div>
        <div class="c-sg">${o.sg?`<button class="tw-sgb ${used(o)?'ok':''}" data-bsug="${o.id}" title="${used(o)?'Suggestion in use':'Fill this brand’s rows with the suggestion'}">${fmtT(o.sg,'top')}</button>`:'—'}</div>
        <div class="hl">${o.tt?fmtT(o.tt,'top'):'—'}</div><div class="hl">${o.tb?fmtT(o.tb,'bot'):'—'}</div><div>${g(o.tt,o.ly)}</div></div>`).join('')}
      <div class="t"><div class="nm">Total</div><div class="c-ly">${fmtT(LYp,'top')}</div><div class="c-lb">${fmtT(LYBp,'bot')}</div><div class="mu">${LYp?Math.round(LYBp/LYp*100)+'%':'—'}</div><div class="c-rn">${fmtT(RNp,'top')}</div><div class="c-sg">${fmtT(SGp,'top')}</div>
        <div class="hl">${fmtT(T,'top')}</div><div class="hl">${fmtT(B,'bot')}</div><div>${g(T,LYp)}</div></div></div>`:'<p class="tw-empty">No brand sales last year for this person.</p>'}</section>`:'';
  const strip='';
  const block=checks.find(c=>c[0]===false),warn=checks.filter(c=>c[0]===null);
  const pick=!x?`<div class="tw-pick"><b>Who is this target for?</b><small>Pick a sales person to load their current brand targets.</small>
    <select data-w="uid"><option value="">Select sales person…</option>${users.map(y=>`<option value="${y.id}">${y.name} — ${y.role} · ${y.head}</option>`).join('')}</select></div>`:'';

  $('#tgb-md').innerHTML=head+strip+`<div class="tw-body"><div class="tw-main" id="tw-main"><div class="tw-col">${pick}${x?ovCard+revCard+basisSec+money+act+phase:''}</div></div></div>
    <div class="tw-f">
      <span class="tw-msg ${block?'no':warn.length?'warn':'ok'}">${block?block[1]:warn.length?warn.map(w=>w[1]).join(' · '):x?'Ready to save':''}</span>
      <button class="tgb-btn" data-act="close">Cancel</button>
      <button class="tgb-btn pri" data-act="save" ${ok?'':'disabled'}>Save targets</button></div>`;
  const mm=$('#tw-main');if(mm)mm.scrollTop=keep;
}
const hasT=x=>x.revs.some(r=>sumO(r.top)||sumO(r.bot));
function saveWiz(){const x=users.find(y=>y.id===M.uid);if(!x)return;const rows=[];
  M.rows.forEach(r=>{const k=rowKey(r),t=parseFloat(r.top)||0;if(k&&t)rows.push({brand:STG.BNAME[k]||'',top:t,bot:parseFloat(r.bot)||0})});
  if(M.ov){const rt=r1(M.ov.top-rows.reduce((a,r)=>a+r.top,0)),rb=r1(M.ov.bot-rows.reduce((a,r)=>a+r.bot,0));if(rt>.05)rows.push({brand:'',top:rt,bot:Math.max(rb,0)})}
  const acts={};for(const k in M.act)if(M.act[k])acts[STG_ACT_MAP[k]]=Math.round(M.act[k]);
  const people=M.role?users.filter(y=>y.role===x.role&&y.id!==x.id).map(y=>y.id):[];
  const had=hasT(x),from=had?M.from:(x.isNew?x.joinM:0),reason=M.reason||'';closeWiz();
  APP.save('save_person_target',{fiscal_year:STG.FY,sales_person:x.id,rows:JSON.stringify(rows),from_month:from,reason,territory:x.terrName||'',
    activities:JSON.stringify(acts),activity_people:JSON.stringify(people)},`Saved target for ${x.name}${had&&from>(x.revs[x.revs.length-1].from)?' — applies from '+MONTHS[from]:''}`)}

/* target history — shows every version, the months it covered, and achievement judged against it */
function openHist(id){M={hist:id};$('#tgb-ov').classList.remove('drw');drawHist(users.find(y=>y.id===id));$('#tgb-ov').classList.add('on')}
function drawHist(x){const t=S.type==='act'?'top':S.type,ach=sumO(x.data[t].ach),ytdW=YTDM.reduce((s,m)=>s+MW[m],0),vc=['#b9ccfb','#2f4de0','#7c5cff','#0ea5a4','#f59e0b'];
  const monT=m=>r1(sumO(verAt(x,m)[t])*MW[m]),ytdT=effT(x,YTDM,t,'all'),rate=ytdT?ach/ytdT:0;
  const achM=m=>m<YTDM.length?r1(Object.values(x.achMon[t]||{}).reduce((a,arr)=>a+(arr[m]||0),0)):0;   // invoices, month-wise
  const mx=Math.max(...ALLM.map(monT),...ALLM.map(achM),1);
  const vers=x.revs.map((r,i)=>{const [a,b]=vRange(x,i),ms=ALLM.filter(m=>m>=a&&m<=b),tt=r1(ms.reduce((s,m)=>s+monT(m),0)),past=ms.filter(m=>m<YTDM.length),pt=r1(past.reduce((s,m)=>s+monT(m),0)),pa=r1(past.reduce((s,m)=>s+achM(m),0));
    return `<div class="tgb-ver"><span class="dot" style="background:${vc[i]}"></span><div class="vb"><div class="vh"><b>v${r.v} · ${MONTHS[a]}–${MONTHS[b]}</b>${i===x.revs.length-1?'<span class="tgb-chip c-ok">Current</span>':'<span class="tgb-chip c-mu">Superseded</span>'}</div>
      <small>${r.reason} · ${r.by}, ${r.on}</small>
      <div class="vn"><span>Annual rate<b>${fmtT(sumO(r[t]),t)}</b></span><span>Target for these months<b>${fmtT(tt,t)}</b></span><span>Achieved (to ${YTDM.length?MONTHS[YTDM.length-1]:'—'})<b>${past.length?`${fmtT(pa,t)} · <i class="${pct(pa,pt)>=100?'g-ok':pct(pa,pt)>=75?'g-un':'g-ov'}">${pct(pa,pt)}%</i>`:'— not started'}</b></span></div></div></div>`}).join('');
  let cmp='';if(x.revs.length>1){const A=x.revs[x.revs.length-2],B=x.revs[x.revs.length-1],keys=[...new Set([...Object.keys(A[t]),...Object.keys(B[t])])];
    cmp=`<div class="tgb-sec"><h5>What changed · v${A.v} → v${B.v} (${TYPES[t].name.toLowerCase()}, annual rate)</h5><table class="tgb-split"><thead><tr><th>Brand · Territory</th><th>v${A.v}</th><th>v${B.v}</th><th>Change</th></tr></thead><tbody>
    ${keys.map(k=>{const a=A[t][k]||0,b=B[t][k]||0,d=r1(b-a);return `<tr><td>${tName(k)}${!a?' <span class="tgb-chip c-ok">new</span>':!b?' <span class="tgb-chip c-ov">removed</span>':''}</td><td>${a?num(a):'—'}</td><td>${b?num(b):'—'}</td><td class="${d>0?'g-ok':d<0?'g-ov':''}">${d?(d>0?'+':'')+num(d):'—'}</td></tr>`}).join('')}</tbody></table></div>`}
  const fy=r1(ALLM.reduce((s,m)=>s+monT(m),0)),curOnly=sumO(x.revs[x.revs.length-1][t]);
  $('#tgb-md').innerHTML=`<div class="tgb-mh"><h3>Target history · ${x.name}<button data-act="close"><i class="ti ti-x"></i></button></h3></div>
  <div class="tgb-mb">
    <div class="tgb-sec"><h5>${TYPES[t].name} by month <span>bar colour = version in force · green = achieved</span></h5>
      <div class="tgb-chart h">${ALLM.map(m=>{const v=x.revs.indexOf(verAt(x,m));return `<div class="tgb-col"><em>${num(monT(m))}</em><div class="b" style="height:${monT(m)/mx*80}%;background:${vc[v]}">${m<YTDM.length&&monT(m)?`<i style="height:${Math.min(100,achM(m)/monT(m)*100)}%"></i>`:''}</div><small>${MONTHS[m]}</small></div>`}).join('')}</div>
      <p class="tgb-note"><i class="ti ti-calculator"></i> FY target = <b>&nbsp;${fmtT(fy,t)}&nbsp;</b>${x.revs.length>1?` (${x.revs.map((r,i)=>{const [a,b]=vRange(x,i);return `${MONTHS[a]}–${MONTHS[b]} at v${r.v}`}).join(' + ')}) · if v${x.revs[x.revs.length-1].v} applied all year it would be ${fmtT(curOnly,t)}`:''}</p></div>
    <div class="tgb-sec"><h5>Versions</h5>${vers}</div>${cmp}
  </div>
  <div class="tgb-mf"><button class="tgb-btn" data-act="close">Close</button><button class="tgb-btn pri" data-edit="${x.id}" ${S.locked?'disabled':''}><i class="ti ti-pencil"></i>Revise target</button></div>`}


/* ===== Company (organisation) target — top-down: company → teams → people ===== */
const TEAMS=()=>{const out=[];const w=n=>n.kids?n.kids.forEach(w):out.push(n);w(ORG);return out};
const teamMembers=t=>users.filter(x=>x.head===t.head);
let TEAMT=STG.TEAMT;   // team target topline by brand (Team nodes)
const peopleTop=(xs,b)=>r1(xs.reduce((a,x)=>a+(b?(x.data.top.alloc[b]||0):sumO(x.data.top.alloc)),0));
const teamTop=(id,b)=>r1(b?((TEAMT[id]||{})[b]||0):sumO(TEAMT[id]||{}));
const coLY=(b,f='ly')=>r1(users.reduce((a,x)=>a+Object.entries(x.basis).reduce((c,[k,v])=>c+(!b||k===b?v[f]:0),0),0));
function openOrg(){M={org:1,tt:Object.fromEntries(brands.map(b=>[b.id,{top:b.tt.top,bot:b.tt.bot}])),team:JSON.parse(JSON.stringify(TEAMT)),g:15};
  $('#tgb-ov').classList.add('drw');drawOrg();$('#tgb-ov').classList.add('on')}
function drawOrg(){const keep=$('#tw-main')?$('#tw-main').scrollTop:0,TS=TEAMS(),prevFY=STG.PREVFY;
  const CT=r1(brands.reduce((a,b)=>a+(+M.tt[b.id].top||0),0)),CB=r1(brands.reduce((a,b)=>a+(+M.tt[b.id].bot||0),0)),LY=coLY(),LYB=coLY(null,'lyB');
  const tT=(id,b)=>r1(b?(+(M.team[id]||{})[b]||0):brands.reduce((a,bd)=>a+(+(M.team[id]||{})[bd.id]||0),0)),TT=r1(TS.reduce((a,t)=>a+tT(t.id),0)),PT=peopleTop(users);
  const d=vsLY(CT,LY),pc=(a,b)=>b?Math.round(a/b*100):0;
  const gp=(a,b)=>{const g=r1(a-b);return Math.abs(g)<.5?'<span class="ok">✓ matched</span>':g>0?`<span class="un">${fmtT(g,'top')} not given</span>`:`<span class="ov">${fmtT(-g,'top')} over</span>`};
  const tiles=`<div class="tw-tiles t5">
    <div class="k-ly"><small>Last year topline</small><b>${fmtT(LY,'top')}</b><em>${prevFY} · company</em></div>
    <div class="k-lb"><small>Last year bottom line</small><b>${fmtT(LYB,'bot')}</b><em>${LY?Math.round(LYB/LY*100)+'% margin':''}</em></div>
    <div class="k-ty"><small>Company target</small><b>${fmtT(CT,'top')}</b><em>${d===null?'':(d>=0?'▲ ':'▼ ')+Math.abs(d)+'% vs last year'}</em></div>
    <div class="k-sg"><small>Given to teams</small><b>${fmtT(TT,'top')}</b><em>${pc(TT,CT)}% of company</em></div>
    <div class="k-rn"><small>Given to people</small><b>${fmtT(PT,'top')}</b><em>${pc(PT,CT)}% of company</em></div></div>`;
  const brandSec=`<section class="tw-sec"><div class="tw-sh"><div><h4>1 · Company target by brand</h4><small>${FYL()} · annual · ₹ Lakhs</small></div>
      <span class="tw-ctl"><label>Growth<input data-og="g" value="${M.g}" inputmode="decimal"><i>%</i></label><button class="tw-link" data-act="org-ly">Set last year + ${M.g}%</button></span></div>
    <div class="tw-btbl og1"><div class="h"><div class="nm">Brand</div><div class="c-ly"><i></i>LY topline</div><div class="c-lb"><i></i>LY bottom line</div><div class="hl">Target topline</div><div class="hl">Target bottom line</div><div>Margin</div><div>Growth</div></div>
      ${brands.map(b=>{const t=+M.tt[b.id].top||0,bt=+M.tt[b.id].bot||0,ly=coLY(b.id),lb=coLY(b.id,'lyB'),g=vsLY(t,ly);
        return `<div><div class="nm"><span class="tw-bd">${b.name[0]}</span>${b.name}</div><div class="c-ly">${fmtT(ly,'top')}</div><div class="c-lb">${fmtT(lb,'bot')}</div>
          <div class="hl in"><input data-o="top|${b.id}" value="${num(t)}" inputmode="decimal"></div><div class="hl in"><input data-o="bot|${b.id}" value="${num(bt)}" inputmode="decimal"></div>
          <div class="mu">${t&&bt?Math.round(bt/t*100)+'%':'—'}</div><div>${g===null||!t?'<span class="mu">—</span>':`<span class="${g>=0?'up':'dn'}">${g>=0?'▲':'▼'} ${Math.abs(g)}%</span>`}</div></div>`}).join('')}
      <div class="t"><div class="nm">Total</div><div class="c-ly">${fmtT(LY,'top')}</div><div class="c-lb">${fmtT(LYB,'bot')}</div><div class="hl">${fmtT(CT,'top')}</div><div class="hl">${fmtT(CB,'bot')}</div><div class="mu">${CT?Math.round(CB/CT*100)+'%':'—'}</div><div>${d===null?'—':`<span class="${d>=0?'up':'dn'}">${d>=0?'▲':'▼'} ${Math.abs(d)}%</span>`}</div></div></div></section>`;
  const teamSec=`<section class="tw-sec"><div class="tw-sh"><div><h4>2 · Split to teams</h4><small>Topline by brand for each team · people are assigned from the team target</small></div>
      <button class="tw-link" data-act="org-split">Split by last-year share</button></div>
    <div class="tw-btbl og2" style="--n:${brands.length}"><div class="h"><div class="nm">Team</div>${brands.map(b=>`<div>${b.name}</div>`).join('')}<div class="hl">Team total</div><div>Given to people</div></div>
      ${TS.map(t=>{const ms=teamMembers(t),tot=tT(t.id),pp=peopleTop(ms);
        return `<div><div class="nm"><span class="tgb-av sm" style="background:${hueOf(t.head)}">${ini(t.head)}</span><span>${t.name}<small>${t.head} · ${ms.length} people</small></span></div>
          ${brands.map(b=>`<div class="in"><input data-ot="${t.id}|${b.id}" value="${num(tT(t.id,b.id))}" placeholder="—" inputmode="decimal"></div>`).join('')}
          <div class="hl">${fmtT(tot,'top')}</div><div><b>${fmtT(pp,'top')}</b><small class="mu">${pc(pp,tot)}%</small></div></div>`}).join('')}
      <div class="t"><div class="nm">Given to teams</div>${brands.map(b=>`<div>${fmtT(TS.reduce((a,t)=>a+tT(t.id,b.id),0),'top')}</div>`).join('')}<div class="hl">${fmtT(TT,'top')}</div><div>${fmtT(PT,'top')}</div></div>
      <div class="gap"><div class="nm">vs company target</div>${brands.map(b=>`<div>${gp(+M.tt[b.id].top||0,TS.reduce((a,t)=>a+tT(t.id,b.id),0))}</div>`).join('')}<div class="hl">${gp(CT,TT)}</div><div></div></div></div></section>`;
  const flow=`<section class="tw-sec"><div class="tw-sh"><div><h4>3 · Allocation status</h4><small>How much of the company target has reached teams and people</small></div></div>
    <div class="og-flow">${[['Company target',CT,'ty'],['Given to teams',TT,'sg'],['Given to people',PT,'rn']].map(([l,v,c])=>`<div class="og-fr"><span>${l}</span><div><i class="${c}" style="width:${Math.min(100,pc(v,CT))}%"></i></div><b>${fmtT(v,'top')}</b><em>${pc(v,CT)}%</em></div>`).join('')}</div></section>`;
  $('#tgb-md').innerHTML=`<div class="tw-h"><span class="tgb-av tw-new">◎</span><div class="tw-ht"><h3>Company target · ${FYL()}</h3><small>Set the organisation target, split it to teams, then assign people from each team's share</small></div>
      <button class="tw-x" data-act="close" title="Close">✕</button></div>
    <div class="tw-body"><div class="tw-main" id="tw-main"><div class="tw-col"><section class="tw-sec">${tiles}</section>${brandSec}${teamSec}${flow}</div></div></div>
    <div class="tw-f"><span class="tw-msg ${Math.abs(CT-TT)<.5?'ok':'warn'}">${Math.abs(CT-TT)<.5?'Teams add up to the company target':'Teams '+(TT<CT?fmtT(CT-TT,'top')+' short of':fmtT(TT-CT,'top')+' over')+' the company target'}</span>
      <button class="tgb-btn" data-act="close">Cancel</button><button class="tgb-btn pri" data-act="org-save" ${S.locked?'disabled':''}>Save company target</button></div>`;
  const mm=$('#tw-main');if(mm)mm.scrollTop=keep}
function orgSplit(){TEAMS().forEach(t=>{M.team[t.id]=M.team[t.id]||{}});
  brands.forEach(b=>{const ct=+M.tt[b.id].top||0,shares=TEAMS().map(t=>({t,ly:teamMembers(t).reduce((a,x)=>a+((x.basis[b.id]||{}).ly||0),0)})),tot=shares.reduce((a,o)=>a+o.ly,0);
    shares.forEach(o=>{M.team[o.t.id][b.id]=tot?Math.round(ct*o.ly/tot):Math.round(ct/shares.length)});
    const big=shares.reduce((m,o)=>o.ly>m.ly?o:m,shares[0]),diff=r1(ct-shares.reduce((a,o)=>a+M.team[o.t.id][b.id],0));M.team[big.t.id][b.id]=r1(M.team[big.t.id][b.id]+diff)});drawOrg()}
/* ===== Fiscal years — loaded from the server; Copy last FY copies the previous FY's targets ===== */
S.fy=STG.FY;
const FYL=()=>'FY '+S.fy;
const blankData=()=>({top:{alloc:{},ach:{}},bot:{alloc:{},ach:{}},qty:{alloc:{},ach:{}}});
const curType=()=>S.type==='act'?'top':S.type;
function switchFY(fy){if(fy===S.fy)return;APP.snap();APP.load(fy)}
function openCopy(){frappe.xcall(STG_API+'get_copy_preview',{fiscal_year:STG.FY}).then(r=>{if(!r.previous_fy)return toast('No previous fiscal year to copy from','calendar');
  M={copy:1,g:10,act:true,mode:'empty',prev:r.previous_fy,people:r.people};$('#tgb-ov').classList.remove('drw');drawCopy();$('#tgb-ov').classList.add('on')})}
function copySrc(){return M.people.map(p=>({x:users.find(u=>u.id===p.sales_person)||{name:p.sales_person,color:'#94a3b8'},top:p.top,has:p.has_now}))}
function drawCopy(){const src=copySrc(),tg=src.filter(o=>M.mode==='all'||!o.has),T=r1(tg.reduce((a,o)=>a+o.top,0)*(1+M.g/100));
  $('#tgb-md').innerHTML=`<div class="tgb-mh"><h3>Copy FY ${M.prev} targets<button data-act="close">✕</button></h3></div>
  <div class="tgb-mb"><p class="cp-p">Copies each person's FY ${M.prev} brand targets (the version in force at year end) into ${FYL()} as version 1. You can still edit anyone afterwards.</p>
    <div class="cp-g"><label class="cp-f"><span>Growth on topline &amp; bottom line</span><span class="cp-in"><input data-cp="g" value="${M.g}" inputmode="decimal"><i>%</i></span></label>
      <div class="cp-f"><span>Copy to</span><label class="cp-r"><input type="radio" name="cpm" data-cp="mode" value="empty" ${M.mode==='empty'?'checked':''}>Only people without a ${FYL()} target</label>
        <label class="cp-r"><input type="radio" name="cpm" data-cp="mode" value="all" ${M.mode==='all'?'checked':''}>Everyone (replaces existing ${FYL()} targets)</label></div>
      <label class="cp-r"><input type="checkbox" data-cp="act" ${M.act?'checked':''}>Also copy activity targets</label></div>
    <div class="cp-sum"><div><b>${tg.length}</b><small>people</small></div><div><b>${fmtT(T,'top')}</b><small>topline after +${M.g}%</small></div></div>
    <div class="cp-list">${tg.map(o=>`<div><span class="tgb-av" style="background:${o.x.color}">${ini(o.x.name)}</span><span>${o.x.name}</span><em>${fmtT(o.top,'top')} → <b>${fmtT(o.top*(1+M.g/100),'top')}</b></em></div>`).join('')||'<p class="tw-empty">Everyone already has a target — choose “Everyone” to replace.</p>'}</div></div>
  <div class="tgb-mf"><button class="tgb-btn" data-act="close">Cancel</button><button class="tgb-btn pri" data-act="cp-do" ${tg.length?'':'disabled'}>Copy ${tg.length} target${tg.length===1?'':'s'}</button></div>`}
function doCopy(){const a={fiscal_year:STG.FY,growth:M.g,mode:M.mode,with_activity:M.act?1:0};closeWiz();
  APP.save('copy_previous_fy',a).then(r=>frappe.show_alert({message:`Copied ${r.copied} target${r.copied===1?'':'s'} into ${FYL()}`,indicator:'green'}))}
/* Brand split — save a node's category / brand split */
function splitPayload(id){const cats={},brs={};
  Object.entries(GEOC[id]||{}).forEach(([c,v])=>cats[STG.CNAME[c]]={top:+v.top||0,bot:+v.bot||0});
  Object.entries(GEOB[id]||{}).forEach(([b,v])=>brs[STG.BNAME[b]]={top:+v.top||0,bot:+v.bot||0,category:STG.BCAT[STG.BNAME[b]]});
  return {node_type:'Territory',ref:STG.TNAME[id],cats,brands:brs}}
function saveSplits(ids,msg){const ok=ids.filter(id=>id!=='co'&&GEOT[id]&&GEOT[id].top);
  if(!ok.length){render();return toast('Set the overall target (✎ Set) for this row first','alert-circle')}
  APP.save('save_splits',{fiscal_year:STG.FY,nodes:JSON.stringify(ok.map(splitPayload))},msg)}

/* events */
ROOT.addEventListener('change',e=>{const el=e.target;
  if(el.dataset.k){const v=parseFloat(el.value.replace(/,/g,''))||0,p=el.dataset.k.split('|');
    if(p[0]==='t'){const z=terrs.find(t=>t.id===p[1]);z.t=v;z.tt[S.type]=v}
    else{const x=users.find(y=>y.id===p[1]);if(v){x.alloc[p[2]]=v;if(x.ach[p[2]]==null)x.ach[p[2]]=0}else{delete x.alloc[p[2]];delete x.ach[p[2]]}}
    return render()}
  if(el.dataset.a){const [uid,aid]=el.dataset.a.split('|'),v=parseFloat(el.value.replace(/,/g,''))||0;return APP.save('set_activity',{fiscal_year:STG.FY,sales_person:uid,activity_type:STG_ACT_MAP[aid],monthly_target:Math.round(v/PER[S.per].f)},'Activity target saved')}
  if(el.dataset.aw){M.role=el.checked;return drawWiz()}
  if(el.dataset.at){M.act[el.dataset.at]=r1((parseFloat(el.value)||0)/PER[M.aper].f);return drawWiz()}
  if(el.dataset.w==='appr'){M.appr=el.value;return}
  if(el.dataset.w==='g'||el.dataset.w==='rr'){M[el.dataset.w]=parseFloat(el.value)||0;return drawWiz()}
  if(el.dataset.w==='from'||el.dataset.w==='reason'){M[el.dataset.w]=el.dataset.w==='from'?+el.value:el.value;return drawWiz()}
  if(el.dataset.w==='uid'){M.uid=el.value;const x=users.find(y=>y.id===el.value);M.from=x&&hasT(x)?CURM:0;M.reason='';if(x){M.act={...x.act.t};M.pat=x.pat;loadRows(x)}else M.rows=[blankRow()];return drawWiz()}
  if(el.dataset.r){M.rows[el.dataset.i][el.dataset.r]=el.value;return drawWiz()}
  if(el.id==='tgb-head'){S.head=el.value;render()}
  if(el.id==='tgb-sort'){S.sort=el.value;render()}
  if(el.id==='tgb-tord'){S.tord=el.value;ttAll(false);treeBuild(treeRecs(),TORD[S.tord]).forEach(n=>S.topen.add(n.p));render()}
  if(el.id==='tgb-fy')switchFY(el.value);
  if(el.dataset.gv){const v=parseFloat(el.value.replace(/,/g,''))||0,[k,t]=el.dataset.gv.split('|');if(k==='self')M.val[t]=v;else M.kids[k][t]=v;return drawGeo()}
  if(el.dataset.sv){const [id,mode,c]=el.dataset.sv.split('|'),t=S.type==='act'?'top':S.type,v=parseFloat(el.value.replace(/,/g,''))||0,st=mode==='cat'?GEOC:GEOB;((st[id]=st[id]||{})[c]=st[id][c]||{})[t]=v;return saveSplits([id],'Split saved')}
  if(el.dataset.ap){M[el.dataset.ap]=el.dataset.ap==='from'?+el.value:el.value;return drawAddP()}
  if(el.dataset.apo){M.ov[el.dataset.apo]=parseFloat(el.value.replace(/,/g,''))||'';return drawAddP()}
  if(el.dataset.apb){const [bd,f]=el.dataset.apb.split('|');(M.rows[bd]=M.rows[bd]||{})[f]=parseFloat(el.value)||0;return drawAddP()}
  if(el.dataset.o){const [f,b]=el.dataset.o.split('|');M.tt[b][f]=parseFloat(el.value.replace(/,/g,''))||0;return drawOrg()}
  if(el.dataset.ot){const [t,b]=el.dataset.ot.split('|');(M.team[t]=M.team[t]||{})[b]=parseFloat(el.value.replace(/,/g,''))||0;return drawOrg()}
  if(el.dataset.og){M.g=parseFloat(el.value)||0;return drawOrg()}
  if(el.dataset.cp){M[el.dataset.cp]=el.type==='checkbox'?el.checked:el.type==='radio'?el.value:parseFloat(el.value)||0;return drawCopy()}
});
$('#tgb-q').addEventListener('input',e=>{S.q=e.target.value;render()});
ROOT.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList.contains('tgb-cell'))e.target.blur();if(e.key==='Escape'&&M)closeWiz()});
ROOT.addEventListener('click',e=>{
  if(e.target.id==='tgb-ov')return closeWiz();
  const b=e.target.closest('[data-addt],[data-sc],[data-smix],#tgb-smode button,[data-geo],[data-addp],#tgb-hier button,[data-bsug],[data-sug],[data-ocp],[data-ocz],#tgb-tsty button,[data-tt],[data-hist],#tgb-per button,#tgb-aper button,[data-bx],[data-type],[data-aedit],[data-terr],[data-edit],[data-act],[data-rm],[data-pat],[data-wt],[data-wb],#tgb-view button,#tgb-dim button');if(!b)return;
  if(b.dataset.hist)return openHist(b.dataset.hist);
  if(b.dataset.sug!=null||b.dataset.act==='sug-all'){const x=users.find(y=>y.id===M.uid),idx=b.dataset.sug!=null?[+b.dataset.sug]:M.rows.map((_,i)=>i);
    idx.forEach(i=>{const r=M.rows[i],k=rowKey(r);if(!k)return;const bs=bOf(x,k);r.top=sugT(bs,M.g,M.rr);r.bot=sugB(bs,M.g,M.rr)});return drawWiz()}
  if(b.dataset.bsug){const x=users.find(y=>y.id===M.uid),one=b.dataset.bsug;
    const ks=sugKeys(x).filter(k=>one==='all'||k===one);M.rows=M.rows.filter(r=>r.key||r.t2||r.top||r.bot);
    ks.forEach(k=>{const top=sugKey(x,k);if(!top)return;
      let r=M.rows.find(q=>q.key===k);if(!r){r={key:k,t2:'',top:'',bot:''};M.rows.push(r)}
      r.top=top;r.bot=sugKeyB(x,k)});
    if(!M.rows.length)M.rows=[blankRow()];return drawWiz()}
  if(b.dataset.geo)return openGeo(b.dataset.geo);
  if(b.dataset.sc){const k=b.dataset.sc;S.sclosed.has(k)?S.sclosed.delete(k):S.sclosed.add(k);return render()}
  if(b.dataset.smix){autoSplit(b.dataset.smix,'top');autoSplit(b.dataset.smix,'bot');return saveSplits([b.dataset.smix],'Split by last-year mix')}
  if(b.parentElement&&b.parentElement.id==='tgb-smode'){S.smode=b.dataset.v;return render()}
  if(b.dataset.act==='sp-all'){const w=n=>{if(n.id!=='co'){autoSplit(n.id,'top');autoSplit(n.id,'bot')}(n.kids||[]).forEach(w)};w(GEO);return saveSplits(geoAll().map(n=>n.id),'Every row split by its last-year mix (topline & bottom line)')}
  if(b.dataset.addp)return openAddP(b.dataset.addp);
  if(b.dataset.addt)return openAddP('',b.dataset.addt);
  if(b.parentElement&&b.parentElement.id==='tgb-hier'){S.hier=b.dataset.v;return render()}
  if(b.dataset.ocp){const k=b.dataset.ocp;S.ocOpen.has(k)?S.ocOpen.delete(k):S.ocOpen.add(k);return render()}
  if(b.dataset.ocz){S.ocz=b.dataset.ocz;return render()}
  if(b.parentElement.id==='tgb-tsty'){S.tstyle=b.dataset.v;return render()}
  if(b.dataset.act==='oc-all'||b.dataset.act==='oc-none'){S.ocOpen.clear();if(b.dataset.act==='oc-all'){const w=n=>{if(n.kids){n.kids.forEach(w);if(S.hier==='region'&&ocDirect(n).length)S.ocOpen.add(n.id)}else S.ocOpen.add(n.id)};w(S.hier==='region'?GEO:ORG)}return render()}
  if(b.dataset.tt!=null){const k=b.dataset.tt;S.topen.has(k)?S.topen.delete(k):S.topen.add(k);return render()}
  if(b.dataset.act==='tt-exp'||b.dataset.act==='tt-col'){ttAll(b.dataset.act==='tt-exp');return render()}
  if(b.dataset.type)return setType(b.dataset.type);
  if(b.dataset.bx){const k=b.dataset.bx,who=users.filter(x=>x.alloc[k]).map(x=>`${x.name} ${fmt(x.alloc[k])}`);return toast(`${tName(k)}${basOf(k)==='bxt'?'':' (not split)'}: ${who.join(', ')}`,'users')}
  if(b.dataset.aedit)return openWiz(b.dataset.aedit,'act');
  if(b.dataset.terr){S.terr=b.dataset.terr;return render()}
  if(b.dataset.edit)return openWiz(b.dataset.edit);
  if(b.dataset.rm!=null){M.rows.splice(+b.dataset.rm,1);if(!M.rows.length)M.rows.push(blankRow());return drawWiz()}
  if(b.dataset.pat){M.pat=b.dataset.pat;return drawWiz()}
  if(b.parentElement.id==='tgb-view'){[...b.parentElement.children].forEach(x=>x.classList.toggle('on',x===b));S.view=b.dataset.v;return render()}
  if(b.parentElement.id==='tgb-per'){[...b.parentElement.children].forEach(x=>x.classList.toggle('on',x===b));S.per=b.dataset.v;return render()}
  if(b.parentElement.id==='tgb-aper'){M.aper=b.dataset.v;return drawWiz()}
  if(b.parentElement.id==='tgb-dim'){[...b.parentElement.children].forEach(x=>x.classList.toggle('on',x===b));S.dim=b.dataset.v;S.terr='all';return render()}
  const a=b.dataset.act;
  if(a==='new'){if(S.locked)return toast('Targets are locked while pending approval','lock');openWiz('')}
  if(a==='tpl'){const x=users.find(y=>y.id===M.uid);M.act={...(ROLE_T[x.role.replace(' (new)','')]||ROLE_T['Inside Sales'])};drawWiz()}
  if(a==='close')closeWiz();
  if(a==='next'){M.step++;drawWiz()}
  if(a==='back'){M.step--;drawWiz()}
  if(a==='addrow'){M.rows.push(blankRow());drawWiz()}
  if(a==='save')saveWiz();
  if(a==='copy')openCopy();
  if(a==='org')openOrg();
  if(a==='addp')openAddP('');
  if(a==='ap-save')saveAddP();
  if(a==='ov-mix'){M.rows=M.rows.filter(r=>r.key);const tt=brands.reduce((q,b)=>q+(b.tt.top||0),0);
    ['top','bot'].forEach(t=>{const left=r1(M.ov[t]-M.rows.reduce((q,r)=>q+(parseFloat(r[t])||0),0));if(left<=.05)return;let given=0;
      brands.forEach((b,i)=>{let r=M.rows.find(q=>q.key===b.id);if(!r){r={key:b.id,t2:'',top:'',bot:''};M.rows.push(r)}
        const add=i===brands.length-1?r1(left-given):r1(left*(b.tt.top||0)/tt);given=r1(given+add);r[t]=r1((parseFloat(r[t])||0)+add)})});
    if(!M.rows.length)M.rows=[blankRow()];drawWiz()}
  if(a==='geo-split')geoSplit();
  if(a==='geo-save'){const nodes=[];if(M.geo!=='co')nodes.push({node_type:'Territory',ref:STG.TNAME[M.geo],top:+M.val.top||0,bot:+M.val.bot||0});Object.entries(M.kids).forEach(([k,v])=>nodes.push({node_type:'Territory',ref:STG.TNAME[k],top:+v.top||0,bot:+v.bot||0}));const nm=geoFind(M.geo).name;closeWiz();APP.save('save_nodes',{fiscal_year:STG.FY,nodes:JSON.stringify(nodes)},'Top-down target saved · '+nm)}
  if(a==='org-ly'){brands.forEach(b=>{M.tt[b.id].top=Math.round(coLY(b.id)*(1+M.g/100));M.tt[b.id].bot=Math.round(coLY(b.id,'lyB')*(1+M.g/100))});drawOrg()}
  if(a==='org-split')orgSplit();
  if(a==='org-save'){const bt={};brands.forEach(b=>bt[b.name]={top:+M.tt[b.id].top||0,bot:+M.tt[b.id].bot||0});const tm={};Object.entries(M.team).forEach(([id,o])=>{const ref=STG.TEAMREF[id];if(!ref)return;const r={};Object.entries(o||{}).forEach(([b,v])=>{if(+v)r[b==='_all'?'_all':STG.BNAME[b]]=+v});tm[ref]=r});closeWiz();APP.save('save_company_target',{fiscal_year:STG.FY,brands:JSON.stringify(bt),teams:JSON.stringify(tm)},'Company target saved · '+FYL())}
  if(a==='cp-do')doCopy();
});
render();

/* ===== PART 2 — Target list + detail ===== */

/* ===== Target list + detail (one document per sales person per FY) ===== */
(function(){

/* ===== data (same people & numbers as the Target Assignment tree) ===== */
const BRANDS=brands;
const CATS=STG.CATS;
const ACTS=[{id:'call',name:'Calls',icon:'phone'},{id:'meet',name:'Meetings',icon:'users'},{id:'visit',name:'Site visits',icon:'map-pin'},{id:'demo',name:'Demos / POCs',icon:'presentation'},{id:'opp',name:'New opportunities',icon:'bulb'},{id:'quote',name:'Quotes sent',icon:'file-invoice'}];
const MONTHS=['Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar'];
const QW=[.22,.24,.25,.29],MW=QW.flatMap(q=>[q/3,q/3,q/3]);
const PACE=STG.PACE;
const PER={day:{f:1/22,pace:1,lbl:STG.PER_TXT.day},week:{f:1/4.33,pace:STG.PER_TXT.weekPace,lbl:'This week'},month:{f:1,pace:PACE,lbl:STG.PER_TXT.month},year:{f:12,pace:STG.PER_TXT.yearPace,lbl:'FY '+STG.FY}};
// target status: Active (given) · Draft (saved in the form, not given yet) · Not set
const STAT={},MOD={},APPROVER='';
/* ===== helpers ===== */
const $=s=>ROOT.querySelector(s);
const r1=v=>Math.round(v*10)/10;
const sumO=o=>r1(Object.values(o||{}).reduce((a,b)=>a+(+b||0),0));
const fmt=v=>Math.abs(v)>=100?'₹'+(v/100).toFixed(2)+' Cr':'₹'+r1(v).toFixed(1)+' L';
const pct=(a,t)=>t?Math.round(a/t*100):0;
const cls=p=>p>=100?'g':p>=75?'a':'r';
const ini=n=>n.split(' ').map(x=>x[0]).join('').slice(0,2);
const COLORS=['#3b7ef8','#7c5cff','#0ea5a4','#f59e0b','#ef4466','#16a34a','#2f4de0','#c026d3','#0891b2'];
const hueOf=n=>COLORS[[...n].reduce((s,c)=>s+c.charCodeAt(0),0)%COLORS.length];
const bName=id=>id==='_all'?'Not split by brand':(BRANDS.find(b=>b.id===id)||{name:id}).name;
const an=v=>v>=10?Math.round(v):Math.round(v*10)/10;
/* targets by month across versions */
const verAt=(x,m)=>{let v=x.revs[0];x.revs.forEach(r=>{if(r.from<=m)v=r});return v};
const mT=(x,m,t,b)=>{const o=verAt(x,m)[t]||{};return (b?(+o[b]||0):sumO(o))*MW[m]};
const effT=(x,ms,t,b)=>r1(ms.reduce((s,m)=>s+mT(x,m,t,b),0));
const brandsOf=x=>{const s=new Set();x.revs.forEach(r=>['top','bot'].forEach(t=>Object.keys(r[t]||{}).forEach(k=>s.add(k))));return [...BRANDS.map(b=>b.id),'_all'].filter(id=>s.has(id))};
// achieved per month — from Sales Invoices (get_achieved)
function achM(x,t,b){const u=users.find(y=>y.id===x.id),src=(u&&u.achMon||{})[t]||{};return ALLM.map(m=>m<YTDM.length?r1(Object.entries(src).reduce((a,[k,arr])=>a+(!b||k===b?(arr[m]||0):0),0)):null)}
function fig(x,t){const T=effT(x,ALLM,t),Y=effT(x,YTDM,t),A=sumO(x.ach[t]);return{T,Y,A,p:pct(A,Y),left:r1(Math.max(T-A,0))}}
const actScore=x=>{const ks=ACTS.filter(a=>x.act.t[a.id]);if(!ks.length)return null;return Math.round(ks.reduce((s,a)=>s+Math.min((x.act.a[a.id]||0)/(x.act.t[a.id]*PACE),1.5),0)/ks.length*100)};
const DOC={},PEND={};let P=[];
function buildP(){P=users.map((u,i)=>{const z=u.geo?zoneOf(u.geo):null,g=u.geo?geoFind(u.geo):null,tm=TEAMS().find(t=>t.head===u.head);
    const revs=u.revs&&u.revs.length?u.revs:[{v:1,from:0,top:u.data.top.alloc||{},bot:u.data.bot.alloc||{},by:u.head,on:'—',reason:'Draft'}];
    const x={id:u.id,name:u.name,role:u.role.replace(' (new)',''),head:u.head,team:tm?tm.name:'',color:u.color,zone:z?z.name:'',terr:g?g.name:'',geoLvl:!g||g.terr?'Territory':z===g?'Zone':'State',
      isNew:!!u.isNew,revs,ach:{top:u.data.top.ach||{},bot:u.data.bot.ach||{}},act:u.act||{t:{},a:{}},basis:u.basis||{},
      doc:u.doc||'—',st:{s:u.draft?'Draft':hasT(u)?'Active':'Not set'},mod:u.modified||'',pend:null,geo:u.geo};
    x.F={top:fig(x,'top'),bot:fig(x,'bot')};x.as=actScore(x);x.hasT=x.F.top.T>0;x.ver=x.revs[x.revs.length-1];return x})}
let LS={q:'',team:'',zone:'',desig:'',ach:'',ver:'',menu:null,saved:[],st:'all',sort:'top',dir:-1,size:20,tab:'brand',per:'month',id:null};
const pill=s=>`<span class="tl-pill ${s.replace(/ /g,'')}">${s}</span>`;
const prog=(f,t)=>f.T?`<div class="tl-prog"><div class="l"><em class="${cls(f.p)}">${f.p}%</em><span>${fmt(f.A)} / ${fmt(f.Y)}</span></div><div class="tl-pb"><i class="${cls(f.p)}" style="width:${Math.min(f.p,100)}%"></i></div></div>`:'<span class="tl-mu">—</span>';
/* ===== LIST ===== */
function filtered(){const q=LS.q.toLowerCase();
  return P.filter(x=>(!q||(x.name+' '+x.doc+' '+x.terr).toLowerCase().includes(q))&&(!LS.team||x.team===LS.team)&&(!LS.zone||x.zone===LS.zone)&&(!LS.desig||x.role===LS.desig)&&(LS.st==='all'||x.st.s===LS.st)&&achOk(x)&&verOk(x))}
const achOk=x=>{const p=x.F.top.p;return !LS.ach||(LS.ach==='none'?!x.hasT:x.hasT&&(LS.ach==='g'?p>=100:LS.ach==='a'?p>=75&&p<100:LS.ach==='below'?p<100:p<75))};
const verOk=x=>!LS.ver||(LS.ver==='rev'?x.revs.length>1:LS.ver==='orig'?x.hasT&&x.revs.length===1:!!x.pend);
const FKEYS=['team','zone','desig','ach','ver'],nAct=()=>FKEYS.filter(k=>LS[k]).length+(LS.st!=='all'?1:0);
const PRESETS=[{n:'Below target YTD (under 100%)',f:{ach:'below'}},{n:'Drafts (not given yet)',f:{st:'Draft'}},{n:'Revised this FY',f:{ver:'rev'}},{n:'No target yet',f:{ach:'none'}},{n:'South zone',f:{zone:'South'}},{n:'Inside Sales team',f:{desig:'Inside Sales'}}];
function applyF(f){FKEYS.forEach(k=>LS[k]='');LS.st='all';Object.assign(LS,f);LS.menu=null}
function exportCSV(rows){const h=['ID','Sales person','Designation','Reports to','Team','Zone','Territory','Version','Topline target','Topline achieved YTD','Topline %','Bottom line target','Bottom line achieved YTD','Bottom line %','Activity %','Status'];
  const q=v=>'"'+String(v).replace(/"/g,'""')+'"',L=rows.map(x=>[x.doc,x.name,x.role,x.head,x.team,x.zone,x.terr,x.hasT?'v'+x.ver.v:'',x.F.top.T,x.F.top.A,x.F.top.p,x.F.bot.T,x.F.bot.A,x.F.bot.p,x.as??'',x.st.s]);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([[h,...L].map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}));a.download='Sales Targets FY '+S.fy+'.csv';a.click()}
const SORTS={name:x=>x.name,top:x=>x.F.top.T,topp:x=>x.F.top.p,bot:x=>x.F.bot.T,botp:x=>x.F.bot.p,act:x=>x.as??-1,mod:x=>Date.parse(x.mod)};
function renderList(){const all=filtered(),L=[...all].sort((a,b)=>{const f=SORTS[LS.sort],va=f(a),vb=f(b);return (va>vb?1:va<vb?-1:0)*LS.dir}),show=L.slice(0,LS.size);
  const tT=r1(all.reduce((a,x)=>a+x.F.top.T,0)),tY=r1(all.reduce((a,x)=>a+x.F.top.Y,0)),tA=r1(all.reduce((a,x)=>a+x.F.top.A,0));
  const bT=r1(all.reduce((a,x)=>a+x.F.bot.T,0)),bY=r1(all.reduce((a,x)=>a+x.F.bot.Y,0)),bA=r1(all.reduce((a,x)=>a+x.F.bot.A,0));
  const cnt=s=>P.filter(x=>s==='all'||x.st.s===s).length,pend=P.filter(x=>x.st.s==='Draft'),nt=all.filter(x=>!x.hasT);
  const uniq=k=>[...new Set(P.map(x=>x[k]).filter(Boolean))];
  const th=(k,l,r)=>`<th class="${r?'r':''}" data-lsort="${k}">${l} ${LS.sort===k?`<i class="ti ti-arrow-${LS.dir>0?'up':'down'}"></i>`:''}</th>`;
  $('#tl-head').innerHTML=`<div class="tl-top"><div><h1><i class="ti ti-target-arrow"></i>Sales Targets</h1><p>One target document per sales person per fiscal year · ${FYL()} · Values in ₹ Lakhs</p></div>
    <div class="tl-acts"><button class="tl-btn" data-lact="tree"><i class="ti ti-binary-tree-2"></i>Target tree</button><button class="tl-btn" data-lact="export"><i class="ti ti-download"></i>Export</button><button class="tl-btn" data-lact="addp"><i class="ti ti-user-plus"></i>Add person</button><button class="tl-btn pri" data-lact="new"><i class="ti ti-plus"></i>New target</button></div></div>
    <div class="tl-kpis">
      <div class="tl-kpi"><span>Target documents</span><b>${all.length}</b><small>${all.length-nt.length} with targets · ${nt.length} without</small></div>
      <div class="tl-kpi top"><span>Topline target · FY</span><b>${fmt(tT)}</b><small class="${cls(pct(tA,tY))}">YTD ${fmt(tA)} · ${pct(tA,tY)}% of ${fmt(tY)}</small></div>
      <div class="tl-kpi bot"><span>Bottom line target · FY</span><b>${fmt(bT)}</b><small class="${cls(pct(bA,bY))}">YTD ${fmt(bA)} · ${pct(bA,bY)}% of ${fmt(bY)}</small></div>
      <div class="tl-kpi"><span>Margin (bottom ÷ topline)</span><b>${tT?Math.round(bT/tT*100):0}%</b><small>Achieved so far ${tA?Math.round(bA/tA*100):0}%</small></div>
      <div class="tl-kpi"><span>Drafts · not given yet</span><b>${pend.length}</b><small class="${pend.length?'a':''}">${pend.map(x=>x.name.split(' ')[0]).join(', ')||'All targets given'}</small></div></div>`;
  $('#tl-body').innerHTML=`<div class="tl-bar">
    <div class="tl-search"><i class="ti ti-search"></i><input id="tl-q" placeholder="Search person, ID or territory" value="${LS.q}"></div>
    <select class="tl-sel" data-lf="fy">${STG.FYLIST.map(f=>`<option value="${f}" ${S.fy===f?"selected":""}>FY ${f}</option>`).join("")}</select>
    <select class="tl-sel" data-lf="team"><option value="">All teams</option>${uniq('team').map(v=>`<option ${LS.team===v?'selected':''}>${v}</option>`).join('')}</select>
    <select class="tl-sel" data-lf="zone"><option value="">All zones</option>${uniq('zone').map(v=>`<option ${LS.zone===v?'selected':''}>${v}</option>`).join('')}</select>
    <select class="tl-sel" data-lf="desig"><option value="">All designations</option>${uniq('role').map(v=>`<option ${LS.desig===v?'selected':''}>${v}</option>`).join('')}</select>
    <div class="tl-chips">${[['all','All'],['Active','Active'],['Draft','Draft'],['Not set','Not set']].map(([k,l])=>`<button data-lst="${k}" class="${LS.st===k?'on':''}">${l}<em>${cnt(k)}</em></button>`).join('')}</div>
    <span class="tl-sp"></span><div class="tl-dd"><button class="tl-btn sm ${LS.menu==='filter'||nAct()?'on':''}" data-lact="filter"><i class="ti ti-filter"></i>Filter${nAct()?` <em class="tl-cnt">${nAct()}</em>`:''}</button></div>
    <div class="tl-dd"><button class="tl-btn sm ${LS.menu==='saved'?'on':''}" data-lact="saved"><i class="ti ti-bookmark"></i>Saved filters</button>
      ${LS.menu==='saved'?`<div class="tl-menu"><small>Saved filters</small>${[...PRESETS,...LS.saved].map((f,i)=>`<button data-lsave="${i}"><i class="ti ti-${i<PRESETS.length?'bookmark':'star'}"></i>${f.n}</button>`).join('')}
        <hr><button data-lact="savecur" ${nAct()?'':'disabled'}><i class="ti ti-device-floppy"></i>Save current filters</button></div>`:''}</div></div>
  ${LS.menu==='filter'?`<div class="tl-fp"><label>Topline achieved (YTD)<select class="tl-sel" data-lf="ach"><option value="">Any</option><option value="g" ${LS.ach==='g'?'selected':''}>On or above target (100%+)</option><option value="a" ${LS.ach==='a'?'selected':''}>Slightly behind (75–99%)</option><option value="below" ${LS.ach==='below'?'selected':''}>Below target (under 100%)</option><option value="r" ${LS.ach==='r'?'selected':''}>Behind (below 75%)</option><option value="none" ${LS.ach==='none'?'selected':''}>No target yet</option></select></label>
    <label>Version<select class="tl-sel" data-lf="ver"><option value="">Any</option><option value="orig" ${LS.ver==='orig'?'selected':''}>Original only (v1)</option><option value="rev" ${LS.ver==='rev'?'selected':''}>Revised</option></select></label>
    <label>Status<select class="tl-sel" data-lf="st"><option value="all">Any</option>${['Active','Draft','Not set'].map(v=>`<option ${LS.st===v?'selected':''}>${v}</option>`).join('')}</select></label>
    <span class="tl-sp"></span><button class="tl-btn sm" data-lact="clearf" ${nAct()?'':'disabled'}><i class="ti ti-x"></i>Clear all</button><button class="tl-btn sm pri" data-lact="filter">Done</button></div>`:''}
  <div class="tl-panel"><div class="tl-scroll"><table class="tl-t"><thead><tr>
    ${th('name','Sales person')}<th>Reports to · Team</th><th>Territory</th><th>Version</th>${th('top','Topline target',1)}${th('topp','Topline achieved (YTD)')}${th('bot','Bottom line target',1)}${th('botp','Bottom line achieved (YTD)')}${th('act','Activity · '+STG.PER_TXT.month.slice(0,3),1)}<th>Status</th>${th('mod','Modified')}</tr></thead><tbody>
    ${show.length?show.map(x=>{const rv=x.revs.length>1;
      return `<tr data-lid="${x.id}"><td><div class="tl-who"><span class="tl-av" style="background:${x.color}">${ini(x.name)}</span><div><b>${x.name}</b><small>${x.role}</small> <span class="tl-id">· ${x.doc}</span></div></div></td>
      <td><b style="font-weight:600">${x.head}</b><div class="tl-mu">${x.team}</div></td>
      <td class="tl-terr"><b>${x.terr}</b><small>${x.zone}${x.geoLvl!=='Territory'?' · '+x.geoLvl.toLowerCase()+' level':''}</small></td>
      <td>${x.hasT?`<span class="tl-ver ${rv?'rev':''}">v${x.ver.v}${rv?' · from '+MONTHS[x.ver.from]:''}</span>${x.pend?`<div class="tl-mu" style="margin-top:3px">v${x.pend.v} waiting</div>`:''}`:'<span class="tl-mu">—</span>'}</td>
      <td class="r"><span class="tl-num top">${x.hasT?fmt(x.F.top.T):'—'}</span></td><td>${prog(x.F.top,'top')}</td>
      <td class="r"><span class="tl-num bot">${x.hasT?fmt(x.F.bot.T):'—'}</span></td><td>${prog(x.F.bot,'bot')}</td>
      <td class="r">${x.as==null?'<span class="tl-mu">—</span>':`<b class="${x.as>=100?'g':x.as>=80?'a':'r'}">${x.as}%</b>`}</td>
      <td>${pill(x.st.s)}</td><td class="tl-mu">${x.mod}</td></tr>`}).join('')
      +`<tr class="sum"><td>Total · ${all.length} people</td><td></td><td></td><td></td><td class="r"><span class="tl-num top">${fmt(tT)}</span></td><td>${prog({T:tT,Y:tY,A:tA,p:pct(tA,tY)})}</td><td class="r"><span class="tl-num bot">${fmt(bT)}</span></td><td>${prog({T:bT,Y:bY,A:bA,p:pct(bA,bY)})}</td><td></td><td></td><td></td></tr>`
      :`<tr><td colspan="11" class="tl-empty">No targets match these filters.</td></tr>`}</tbody></table></div>
    <div class="tl-foot"><div class="tl-pg">${[20,100,500,1000].map(n=>`<button data-lsize="${n}" class="${LS.size===n?'on':''}">${n}</button>`).join('')}</div>
      <span class="tl-mu">Showing ${show.length} of ${all.length}</span><span class="tl-sp"></span><button class="tl-btn sm" data-lact="more" ${show.length>=all.length?'disabled':''}>Load more</button></div></div>
  <p class="tl-mu" style="margin:10px 2px 30px"><i class="ti ti-info-circle"></i> Achieved = ${STG.YTDLBL} invoices (topline) and margin (bottom line), compared with the target for the same months. Activity = ${STG.PER_TXT.month} so far vs pace (${STG.PER_TXT.note}).</p>`}
/* ===== DETAIL ===== */
function renderDetail(){const x=P.find(y=>y.id===LS.id);if(!x){LS.id=null;return tlRender()}
  const T=x.F.top,B=x.F.bot,left=12-CURM,st=x.st.s;
  const card=(f,t)=>{const need=left?r1(Math.max(f.T-f.A,0)/left):0,ly=sumO(Object.fromEntries(Object.entries(x.basis).map(([k,v])=>[k,t==='top'?v.ly:v.lyB])));
    return `<div class="tl-card ${t}"><h4><span><i class="ti ti-${t==='top'?'currency-rupee':'chart-pie'}"></i>${t==='top'?'Topline':'Bottom line'}</span>${f.T?`<span class="tl-ring ${cls(f.p)}"><span class="${cls(f.p)}">${f.p}% YTD</span></span>`:''}</h4>
      <div class="tl-big"><b>${fmt(f.T)}</b><small>FY target</small></div>
      <div class="tl-pb" style="height:7px;margin-top:10px"><i class="${cls(f.p)}" style="width:${Math.min(pct(f.A,f.T),100)}%"></i></div>
      <div class="tl-kv"><span>Achieved YTD (${STG.YTDLBL})</span><b class="${cls(f.p)}">${fmt(f.A)}</b><span>Target YTD</span><b>${fmt(f.Y)}</b>
        <span>Still to achieve this FY</span><b>${fmt(f.left)}</b><span>Needed per month (${STG.LEFTLBL})</span><b>${fmt(need)}</b>
        <span>Last year</span><b>${ly?fmt(ly)+` <small class="${f.T>=ly?'g':'r'}">${f.T>=ly?'+':''}${pct(f.T-ly,ly)}%</small>`:'—'}</b></div></div>`};
  const as=x.as,aks=ACTS.filter(a=>x.act.t[a.id]);
  const actCard=`<div class="tl-card act"><h4><span><i class="ti ti-activity"></i>Activity · ${STG.PER_TXT.month}</span>${as!=null?`<span class="tl-ring ${as>=100?'g':as>=80?'a':'r'}"><span class="${as>=100?'g':as>=80?'a':'r'}">${as}% of pace</span></span>`:''}</h4>
    ${aks.length?`<div class="tl-kv" style="margin-top:0">${aks.map(a=>`<span><i class="ti ti-${a.icon}"></i> ${a.name}</span><b>${x.act.a[a.id]||0} <small class="tl-mu">/ ${x.act.t[a.id]}</small></b>`).join('')}</div>`:'<p class="tl-mu">No activity targets yet.</p>'}</div>`;
  const nRev=x.revs.length+(x.pend?1:0);
  $('#tl-head').innerHTML=`<div class="tl-crumb"><a data-lact="back"><i class="ti ti-arrow-left"></i> Sales Targets</a><span>/</span><span>${x.doc}</span></div>
    <div class="tl-dh"><span class="tl-av lg" style="background:${x.color}">${ini(x.name)}</span>
      <div class="nm"><h2>${x.name} ${pill(st)}</h2>
        <div class="tl-meta"><span><i class="ti ti-id-badge-2"></i><b>${x.role}</b></span><span><i class="ti ti-user-up"></i>Reports to <b>${x.head}</b></span><span><i class="ti ti-users-group"></i>${x.team}</span>
          <span><i class="ti ti-map-pin"></i>${x.zone} › <b>${x.terr}</b>${x.geoLvl!=='Territory'?' ('+x.geoLvl.toLowerCase()+' level)':''}</span><span><i class="ti ti-calendar"></i>FY ${STG.FY}</span><span><i class="ti ti-versions"></i>${x.hasT?'v'+x.ver.v+(x.revs.length>1?' · effective from '+MONTHS[x.ver.from]:''):'No version yet'}</span></div></div>
      <div class="tl-acts">${st==='Draft'?`<button class="tl-btn" data-lact="edit"><i class="ti ti-pencil"></i>Edit</button><button class="tl-btn" data-lact="form"><i class="ti ti-file-text"></i>Open form</button><button class="tl-btn pri" data-lact="give" ${x.hasT?'':'disabled'}><i class="ti ti-send"></i>Give target</button>`
        :st==='Not set'?`<button class="tl-btn pri" data-lact="edit"><i class="ti ti-plus"></i>Assign target</button>`
        :`<button class="tl-btn" data-lact="form"><i class="ti ti-file-text"></i>Open form</button><button class="tl-btn" data-lact="tree"><i class="ti ti-binary-tree-2"></i>Show in tree</button><button class="tl-btn pri" data-lact="revise"><i class="ti ti-git-branch"></i>Revise target</button>`}</div></div>
    ${st==='Draft'?`<div class="tl-note draft"><i class="ti ti-pencil"></i><div class="sp"><b>Draft</b> — saved but not given yet. Click <b>Give target</b> to make it final.</div></div>`
     :st==='Not set'?`<div class="tl-note draft"><i class="ti ti-pencil"></i><div class="sp"><b>No target set yet</b> — add an overall topline and bottom line first; brands can be decided later.</div></div>`:''}`;
  const tabs=[['brand','Brand-wise','tag',brandsOf(x).length],['month','Month-wise','calendar-month'],['act','Activity','activity',aks.length],['rev','Revisions','history',nRev]];
  let body='';
  if(!x.hasT)body=`<div class="tl-panel tl-empty"><i class="ti ti-target-off" style="font-size:30px"></i><p>No topline or bottom line target for this FY yet.</p><button class="tl-btn pri" data-lact="edit"><i class="ti ti-plus"></i>Set overall target</button></div>`;
  else if(LS.tab==='brand'){const bs=brandsOf(x);let gT={top:0,bot:0,ly:0,at:0,ab:0,yt:0,yb:0};
    body=`<div class="tl-sec-h"><b>Targets by brand</b><span class="tl-mu">Current version · grouped by category</span></div><div class="tl-panel"><div class="tl-scroll"><table class="tl-t mx" style="min-width:900px"><thead><tr><th>Brand</th><th class="r">LY topline</th><th class="r">Topline target</th><th class="r">vs LY</th><th>Topline achieved (YTD)</th><th class="r">Bottom line target</th><th>Bottom line achieved (YTD)</th><th class="r">Margin</th></tr></thead><tbody>
    ${[...CATS,{name:'Not split by brand yet',brands:['_all']}].map(c=>{const cb=c.brands.filter(b=>bs.includes(b));if(!cb.length)return '';
      return `<tr class="grp"><td colspan="8">${c.name}</td></tr>`+cb.map(b=>{const tT=effT(x,ALLM,'top',b),tY=effT(x,YTDM,'top',b),tA=+x.ach.top[b]||0,bT=effT(x,ALLM,'bot',b),bY=effT(x,YTDM,'bot',b),bA=+x.ach.bot[b]||0,ly=(x.basis[b]||{}).ly||0;
        gT.top+=tT;gT.bot+=bT;gT.ly+=ly;gT.at+=tA;gT.ab+=bA;gT.yt+=tY;gT.yb+=bY;
        return `<tr><td><b>${bName(b)}</b></td><td class="r tl-mu">${ly?fmt(ly):'—'}</td><td class="r"><span class="tl-num top">${fmt(tT)}</span></td><td class="r">${ly?`<span class="${tT>=ly?'g':'r'}">${tT>=ly?'+':''}${pct(tT-ly,ly)}%</span>`:'<span class="tl-mu">new</span>'}</td>
          <td>${prog({T:tT,Y:tY,A:tA,p:pct(tA,tY)})}</td><td class="r"><span class="tl-num bot">${fmt(bT)}</span></td><td>${prog({T:bT,Y:bY,A:bA,p:pct(bA,bY)})}</td><td class="r">${tT?Math.round(bT/tT*100)+'%':'—'}</td></tr>`}).join('')}).join('')}
    <tr class="sum"><td>Total</td><td class="r">${fmt(gT.ly)}</td><td class="r"><span class="tl-num top">${fmt(gT.top)}</span></td><td class="r">${gT.ly?`<span class="${gT.top>=gT.ly?'g':'r'}">${gT.top>=gT.ly?'+':''}${pct(gT.top-gT.ly,gT.ly)}%</span>`:''}</td><td>${prog({T:gT.top,Y:gT.yt,A:gT.at,p:pct(gT.at,gT.yt)})}</td><td class="r"><span class="tl-num bot">${fmt(gT.bot)}</span></td><td>${prog({T:gT.bot,Y:gT.yb,A:gT.ab,p:pct(gT.ab,gT.yb)})}</td><td class="r">${gT.top?Math.round(gT.bot/gT.top*100)+'%':'—'}</td></tr></tbody></table></div></div>
    ${x.revs.length>1?`<p class="tl-mu" style="margin-top:8px"><i class="ti ti-info-circle"></i> FY target per brand blends both versions: v1 for ${MONTHS[0]}–${MONTHS[x.ver.from-1]}, v${x.ver.v} from ${MONTHS[x.ver.from]}. See Month-wise.</p>`:''}`}
  else if(LS.tab==='month'){const tm=ALLM.map(m=>r1(mT(x,m,'top'))),bm=ALLM.map(m=>r1(mT(x,m,'bot'))),ta=achM(x,'top'),ba=achM(x,'bot');
    const mx=Math.max(...tm,...ta.filter(v=>v!=null))*1.12,W=1100,H=170,pl=40,bw=(W-pl)/12;
    const svg=`<svg viewBox="0 0 ${W} ${H+24}">${[0,.5,1].map(f=>`<line x1="${pl}" x2="${W}" y1="${H-f*H*.92}" y2="${H-f*H*.92}" stroke="#eef1f7"/><text x="${pl-6}" y="${H-f*H*.92+4}" font-size="10" fill="#6b7590" text-anchor="end">${Math.round(mx*f*.92)}</text>`).join('')}
      ${ALLM.map(m=>{const x0=pl+m*bw,h=tm[m]/mx*H,ha=ta[m]==null?0:ta[m]/mx*H,c=ta[m]==null?'':ta[m]>=tm[m]?'#16a34a':ta[m]>=tm[m]*.75?'#f59e0b':'#dc2626';
        return `<rect x="${x0+bw*.18}" y="${H-h}" width="${bw*.3}" height="${h}" rx="3" fill="#c9d6fb"/>${ta[m]!=null?`<rect x="${x0+bw*.52}" y="${H-ha}" width="${bw*.3}" height="${ha}" rx="3" fill="${c}"/>`:''}
        <text x="${x0+bw/2}" y="${H+16}" font-size="11" fill="${m===CURM?'#2f4de0':'#6b7590'}" font-weight="${m===CURM?700:400}" text-anchor="middle">${MONTHS[m]}</text>`}).join('')}
      ${x.revs.slice(1).map(r=>`<line x1="${pl+r.from*bw}" x2="${pl+r.from*bw}" y1="0" y2="${H}" stroke="#7c3aed" stroke-dasharray="4 3"/><text x="${pl+r.from*bw+4}" y="11" font-size="10.5" fill="#7c3aed" font-weight="700">v${r.v} from ${MONTHS[r.from]}</text>`).join('')}</svg>`;
    const vcls=m=>x.revs.length>1&&m>=x.ver.from?'v2':'';
    const row=(l,arr,t,ach,tg)=>`<tr><td class="lbl">${l}</td>${ALLM.map(m=>{const v=arr[m],c=vcls(m)+(m===CURM?' cur':'');
      if(ach){if(v==null)return `<td class="r fut ${c}">—</td>`;const p=pct(v,tg[m]);return `<td class="r ${c}"><b class="${cls(p)}">${fmt(v).replace('₹','')}</b><div class="tl-mu" style="font-size:10.5px">${p}%</div></td>`}
      return `<td class="r ${c}"><span class="tl-num ${t}">${fmt(v).replace('₹','')}</span></td>`}).join('')}<td class="r"><b>${fmt(arr.reduce((a,v)=>a+(v||0),0))}</b></td></tr>`;
    body=`<div class="tl-chart"><div class="tl-sec-h" style="margin:0 0 6px"><b>Topline · target vs achieved by month (₹ L)</b><span class="tl-mu">${STG.inProgress?MONTHS[CURM]+' is in progress':''}</span></div>${svg}
      <div class="tl-leg"><span><i style="background:#c9d6fb"></i>Target</span><span><i style="background:#16a34a"></i>Achieved ≥ target</span><span><i style="background:#f59e0b"></i>75–99%</span><span><i style="background:#dc2626"></i>Below 75%</span>${x.revs.length>1?'<span><i style="background:#7c3aed"></i>Revision starts</span>':''}</div></div>
    <div class="tl-panel"><div class="tl-scroll"><table class="tl-t mx"><thead><tr><th>₹ L</th>${ALLM.map(m=>`<th class="r ${vcls(m)} ${m===CURM?'cur':''}">${MONTHS[m]}${x.revs.length>1&&(m===0||m===x.ver.from)?`<small>v${verAt(x,m).v}</small>`:''}</th>`).join('')}<th class="r">FY</th></tr></thead><tbody>
      <tr class="grp"><td colspan="14">Topline</td></tr>${row('Target',tm,'top')}${row('Achieved',ta,'top',1,tm)}
      <tr class="grp"><td colspan="14" style="color:var(--teal)">Bottom line</td></tr>${row('Target',bm,'bot')}${row('Achieved',ba,'bot',1,bm)}</tbody></table></div></div>
    <p class="tl-mu" style="margin-top:8px"><i class="ti ti-info-circle"></i> Monthly target = annual target × seasonal weight (Q1 22%, Q2 24%, Q3 25%, Q4 29%).${x.revs.length>1?` Shaded months use v${x.ver.v}.`:''}</p>`}
  else if(LS.tab==='act'){const pr=PER[LS.per];
    body=`<div class="tl-sec-h"><b>Activity targets</b><div class="tl-chips">${[['day','Day'],['week','Week'],['month','Month'],['year','Year']].map(([k,l])=>`<button data-lper="${k}" class="${LS.per===k?'on':''}">${l}</button>`).join('')}</div></div>
    ${aks.length?`<div class="tl-acts2">${aks.map(a=>{const t=an(x.act.t[a.id]*pr.f),r=(x.act.a[a.id]||0)/(x.act.t[a.id]*PACE),d=an(t*pr.pace*r),p=pct(d,t),c=p>=pr.pace*100?'g':p>=pr.pace*80?'a':'r';
      return `<div class="tl-arow"><div class="h"><i class="ti ti-${a.icon}"></i><span>${a.name}</span><b class="${c}">${d}</b><small>/ ${t}</small></div>
        <div class="tl-pb"><i class="${c}" style="width:${Math.min(p,100)}%"></i><s style="left:${pr.pace*100}%"></s></div><div class="f"><span>${pr.lbl}</span><span>${x.act.t[a.id]} per month</span></div></div>`}).join('')}</div>
      <p class="tl-mu" style="margin-top:10px"><i class="ti ti-info-circle"></i> Working days only (Mon–Fri). The dark tick is where you should be by now (${Math.round(pr.pace*100)}% of the ${LS.per}). Done counts come from the Call List and Appointments.</p>`
      :`<div class="tl-panel tl-empty">No activity targets set.</div>`}`}
  else{const evs=[];
    x.revs.forEach((r,i)=>{const prev=x.revs[i-1];if(r.reason==='Before joining'){evs.push({c:'sb',h:`<b>Before joining</b><small>${MONTHS[r.from]}–${MONTHS[x.revs[i+1].from-1]}</small>`,p:'No target for these months'});return}evs.push({c:i?'v2':'',h:`<b>v${r.v} · ${i?'Revised':'Original target'}</b><span class="tl-ver ${i?'rev':''}">from ${MONTHS[r.from]}</span><small>${r.on} · ${r.by}</small>`,p:r.reason,
      chg:['top','bot'].map(t=>`<span>${t==='top'?'Topline':'Bottom line'} <b>${fmt(sumO(r[t]))}</b>/yr${prev?` <span class="${sumO(r[t])>=sumO(prev[t])?'g':'r'}">${sumO(r[t])>=sumO(prev[t])?'+':''}${fmt(sumO(r[t])-sumO(prev[t]))}</span>`:''}</span>`).join('')+(prev?Object.keys(r.top).filter(b=>(r.top[b]||0)!==(prev.top[b]||0)).map(b=>`<span>${bName(b)} ${fmt(prev.top[b]||0)} → <b>${fmt(r.top[b])}</b></span>`).join(''):'')});
      if(st!=='Draft'&&r.reason!=='Before joining')evs.push({c:'ap',h:`<b>Given v${r.v}</b><small>${r.on} · ${r.by}</small>`,p:''})});
    if(x.pend){const p=x.pend,prev=x.ver;evs.push({c:'pd',h:`<b>v${p.v} · Revision submitted</b><span class="tl-ver rev">from ${MONTHS[p.from]}</span><small>${p.on} · ${p.by}</small>`,p:p.reason,
      chg:Object.keys(p.top).filter(b=>(p.top[b]||0)!==(prev.top[b]||0)).map(b=>`<span>${bName(b)} ${fmt(prev.top[b]||0)} → <b>${fmt(p.top[b])}</b></span>`).join('')});
      evs.push({c:'pd',h:`<b>Waiting for ${APPROVER}</b><small>since ${p.on}</small>`,p:''})}
    if(st==='Draft')evs.push({c:'sb',h:`<b>Draft — not submitted</b><small>${x.mod}</small>`,p:x.hasT?'Give target to make it final.':''});
    body=`<div class="tl-2col"><div><div class="tl-sec-h"><b>Timeline</b><span class="tl-mu">Newest last</span></div><div class="tl-tl">${evs.map(e=>`<div class="tl-ev ${e.c}"><div class="h">${e.h}</div>${e.p?`<p>${e.p}</p>`:''}${e.chg?`<div class="chg">${e.chg}</div>`:''}</div>`).join('')}</div></div>
      <div><div class="tl-sec-h"><b>Which target applies when</b></div><div class="tl-panel"><table class="tl-t mx" style="min-width:0"><thead><tr><th>Months</th><th>Version</th><th class="r">Topline / yr</th><th class="r">Bottom line / yr</th></tr></thead><tbody>
        ${x.revs.map((r,i)=>{const to=(x.revs[i+1]||{from:12}).from-1;return `<tr><td>${MONTHS[r.from]}–${MONTHS[to]}</td><td><span class="tl-ver ${i?'rev':''}">v${r.v}</span></td><td class="r tl-num top">${fmt(sumO(r.top))}</td><td class="r tl-num bot">${fmt(sumO(r.bot))}</td></tr>`}).join('')}
        <tr class="sum"><td colspan="2">Effective FY target</td><td class="r tl-num top">${fmt(T.T)}</td><td class="r tl-num bot">${fmt(B.T)}</td></tr></tbody></table></div>
        <p class="tl-mu" style="margin-top:8px">Each version applies from its month onward; earlier months keep the old target, so achieved % is always measured against the target that was in force.</p></div></div>`}
  $('#tl-body').innerHTML=`${x.hasT?`<div class="tl-sum">${card(T,'top')}${card(B,'bot')}${actCard}</div>`:''}
    <div class="tl-tabs">${tabs.map(([k,l,ic,n])=>`<button data-ltab="${k}" class="${LS.tab===k?'on':''}"><i class="ti ti-${ic}"></i>${l}${n!=null?`<em>${n}</em>`:''}</button>`).join('')}</div><div class="tl-sec">${body}</div>`}
/* ===== routing & events ===== */
function tlRender(){buildP();LS.id?renderDetail():renderList();}
function go(id){LS.id=id;LS.tab='brand';window.scrollTo(0,0);tlRender()}
ROOT.addEventListener('click',e=>{if(!e.target.closest('#tl-root'))return;if(LS.menu==='saved'&&!e.target.closest('.tl-dd')){LS.menu=null;tlRender()}const b=e.target.closest('[data-lsave],[data-lid],[data-lsort],[data-lst],[data-lsize],[data-ltab],[data-lper],[data-lact]');if(!b)return;
  if(b.dataset.lid)return go(b.dataset.lid);
  if(b.dataset.lsave!=null){const f=[...PRESETS,...LS.saved][+b.dataset.lsave];applyF(f.f);tlRender();return toast('Filter: '+f.n,'filter')}
  if(b.dataset.lsort){const k=b.dataset.lsort;LS.dir=LS.sort===k?-LS.dir:(k==='name'?1:-1);LS.sort=k;return tlRender()}
  if(b.dataset.lst){LS.st=b.dataset.lst;return tlRender()}
  if(b.dataset.lsize){LS.size=+b.dataset.lsize;return tlRender()}
  if(b.dataset.ltab){LS.tab=b.dataset.ltab;return tlRender()}
  if(b.dataset.lper){LS.per=b.dataset.lper;return tlRender()}
  const a=b.dataset.lact,x=P.find(y=>y.id===LS.id);
  if(a==='back')return go(null);
  if(a==='more'){LS.size+=20;return tlRender()}
  if(a==='give')return APP.save('give_target',{name:x.doc},'Target given to '+x.name);
  if(a==='form')return frappe.set_route('Form','Sales Target',x.doc);
  if(a==='new')return openWiz();if(a==='addp')return openAddP();if(a==='edit'||a==='revise')return openWiz(x.id);
  if(a==='filter'||a==='saved'){LS.menu=LS.menu===a?null:a;return tlRender()}
  if(a==='clearf'){applyF({});return tlRender()}
  if(a==='savecur'){const f={};FKEYS.forEach(k=>{if(LS[k])f[k]=LS[k]});if(LS.st!=='all')f.st=LS.st;LS.saved.push({n:'My filter '+(LS.saved.length+1),f});LS.menu=null;tlRender();return toast('Saved as “My filter '+LS.saved.length+'”','star')}
  if(a==='export'){const rows=filtered();exportCSV(rows);return toast('Exported '+rows.length+' rows (opens in Excel)','download')}
  if(a==='tree'){if(x&&x.geo!==undefined){}const u=x&&users.find(y=>y.id===x.id);if(u&&u.geo){let n=geoFind(u.geo);S.ocOpen.add(u.geo)}return setPage('tree')}
  toast({new:'Opens the Assign target form',export:'Exports the filtered list to Excel',filter:'Opens more filters',saved:'Opens saved filters',edit:'Opens the target form',revise:'Opens the revision form (new version + effective month + reason)'}[a]||a,'info-circle')});
ROOT.addEventListener('input',e=>{if(e.target.id==='tl-q'){LS.q=e.target.value;const p=e.target.selectionStart;tlRender();const q=$('#tl-q');q.focus();q.setSelectionRange(p,p)}});
ROOT.addEventListener('change',e=>{const f=e.target.dataset.lf;if(!f)return;if(f==='fy'){return switchFY(e.target.value)}LS[f]=e.target.value;tlRender()});
Object.assign(LS,STG.keepLS||{});LS.menu=null;
window.TLIST={render:tlRender,open:go,state:()=>LS};

})();

/* ===== PART 3 — Summary ===== */

/* ===== Summary — topline & bottom line by any level (company, zone, territory, team, designation, category, brand, employee) ===== */
(function(){
const $=q=>ROOT.querySelector(q);
const DIMS={company:'Company',zone:'Zone',terr:'Territory / State',team:'Team',desig:'Designation',cat:'Category',brand:'Brand',emp:'Employee'};
const SM={g1:'zone',g2:'',sort:'top',open:new Set()};
const catOf=b=>b==='_all'?{id:'_none',name:'Not split by brand yet'}:(CATS.find(c=>c.brands.includes(b))||{id:'_x',name:'Other'});
const brN=b=>b==='_all'?'Not split by brand':(brands.find(x=>x.id===b)||{name:b}).name;
// one fact row per person × brand: FY target, YTD target, YTD achieved for topline & bottom line
function facts(){const out=[];users.forEach(x=>{if(!x.revs||!x.revs.length)return;const ks=new Set();x.revs.forEach(r=>['top','bot'].forEach(t=>Object.keys(r[t]||{}).forEach(k=>ks.add(k))));
  const z=x.geo?zoneOf(x.geo):null,g=x.geo?geoFind(x.geo):null,tm=TEAMS().find(t=>t.head===x.head);
  ks.forEach(b=>{const f={x,b,key:{company:'All company',zone:z?z.name:'—',terr:g?(g===z?g.name+' (zone level)':g.name):'—',team:tm?tm.name:'—',desig:x.role.replace(' (new)',''),cat:catOf(b).name,brand:brN(b),emp:x.name}};
    ['top','bot'].forEach(t=>{f[t]={T:ALLM.reduce((a,m)=>a+(+(verAt(x,m)[t]||{})[b]||0)*MW[m],0),Y:YTDM.reduce((a,m)=>a+(+(verAt(x,m)[t]||{})[b]||0)*MW[m],0),A:+((x.data[t].ach||{})[b])||0}});out.push(f)})});return out}
function agg(fs){const o={n:new Set(fs.map(f=>f.x.id)).size,ids:[...new Set(fs.map(f=>f.x.id))]};['top','bot'].forEach(t=>{o[t]={T:r1(fs.reduce((a,f)=>a+f[t].T,0)),Y:r1(fs.reduce((a,f)=>a+f[t].Y,0)),A:r1(fs.reduce((a,f)=>a+f[t].A,0))};o[t].p=pct(o[t].A,o[t].Y)});return o}
function group(fs,d){const m=new Map();fs.forEach(f=>{const k=f.key[d];if(!m.has(k))m.set(k,[]);m.get(k).push(f)});
  const sk={top:o=>o.top.T,topp:o=>o.top.p,bot:o=>o.bot.T,botp:o=>o.bot.p,mg:o=>o.top.T?o.bot.T/o.top.T:0,name:o=>o.name};
  return [...m.entries()].map(([name,f])=>({name,f,...agg(f)})).sort((a,b)=>{const va=sk[SM.sort](a),vb=sk[SM.sort](b);return SM.sort==='name'?(va>vb?1:-1):vb-va})}
const prog=o=>o.T?`<div class="tl-prog"><div class="l"><em class="${cls(o.p)}">${o.Y?o.p+'%':'—'}</em><span>${fmtT(o.A,'top')} / ${fmtT(o.Y,'top')}</span></div><div class="tl-pb"><i class="${cls(o.p)}" style="width:${Math.min(o.p,100)}%"></i></div></div>`:'<span class="tl-mu">—</span>';
const mg=o=>`<div class="sm-mg">${o.top.T?Math.round(o.bot.T/o.top.T*100)+'%':'—'}<small>achieved ${o.top.A?Math.round(o.bot.A/o.top.A*100)+'%':'—'}</small></div>`;
function row(o,lvl,tot,has,open,key){const emp=lvl==='l2'?SM.g2==='emp':SM.g1==='emp',x=emp?users.find(u=>u.name===o.name):null;
  return `<tr class="${lvl} ${has?'has':''} ${emp&&x?'emp':''}" ${has?`data-smo="${key}"`:''} ${emp&&x?`data-smp="${x.id}"`:''}>
    <td class="nm"><div class="nmw">${lvl==='l1'?`<span class="sm-tg ${has?'':'sp'} ${open?'open':''}">▸</span>`:''}${x?`<span class="tl-av" style="background:${x.color}">${ini(x.name)}</span>`:''}<span>${o.name}${x?`<div class="tl-mu" style="font-weight:400">${x.role.replace(' (new)','')}</div>`:''}</span></div></td>
    <td class="r tl-mu">${o.n}</td>
    <td class="r"><span class="tl-num top">${fmtT(o.top.T,'top')}</span></td><td>${prog(o.top)}</td>
    <td class="r"><span class="tl-num bot">${fmtT(o.bot.T,'bot')}</span></td><td>${prog(o.bot)}</td>
    <td class="r">${mg(o)}</td>
    <td><div class="sm-share"><i style="width:${tot?Math.max(Math.round(o.top.T/tot*60),2):0}px"></i><span class="tl-mu">${tot?Math.round(o.top.T/tot*100):0}%</span></div></td></tr>`}
function render(){const fs=facts(),all=agg(fs),tot=all.top.T,L1=group(fs,SM.g1);
  const sel=(k,v,blank)=>`<select class="tl-sel" data-sm="${k}">${blank?'<option value="">— none —</option>':''}${Object.entries(DIMS).filter(([d])=>k==='g1'||d!==SM.g1).map(([d,l])=>`<option value="${d}" ${v===d?'selected':''}>${l}</option>`).join('')}</select>`;
  const QUICK=[['company',''],['zone',''],['terr',''],['team',''],['cat',''],['brand',''],['emp',''],['zone','cat'],['team','brand'],['cat','brand'],['zone','emp']];
  const has2=!!SM.g2;
  $('#tgb-body').innerHTML=`<div class="sm-root"><div class="sm-ctl"><label>Group by${sel('g1',SM.g1)}</label><label>Then by${sel('g2',SM.g2,1)}</label>
      <label>Sort by<select class="tl-sel" data-sm="sort">${[['top','Topline target'],['topp','Topline achieved %'],['bot','Bottom line target'],['botp','Bottom line achieved %'],['mg','Margin %'],['name','Name']].map(([k,l])=>`<option value="${k}" ${SM.sort===k?'selected':''}>${l}</option>`).join('')}</select></label>
      ${has2?`<button class="tl-btn sm" data-smact="all">Expand all</button><button class="tl-btn sm" data-smact="none">Collapse all</button>`:''}<span class="tl-sp"></span><button class="tl-btn sm" data-smact="export"><i class="ti ti-download"></i>Export</button></div>
    <div class="sm-quick">${QUICK.map(([a,b])=>`<button data-smq="${a}|${b}" class="${SM.g1===a&&SM.g2===b?'on':''}">${DIMS[a].split(' /')[0]}${b?' › '+DIMS[b].split(' /')[0]:''}</button>`).join('')}</div>
    <div class="tl-panel" style="margin-top:12px"><div class="tl-scroll"><table class="tl-t sm-t" style="min-width:1050px" title="Summary always shows topline and bottom line together"><thead><tr><th>${DIMS[SM.g1]}${has2?' › '+DIMS[SM.g2]:''}</th><th class="r">People</th><th class="r">Topline target</th><th>Topline achieved (YTD)</th><th class="r">Bottom line target</th><th>Bottom line achieved (YTD)</th><th class="r">Margin</th><th>Share of topline</th></tr></thead><tbody>
    ${L1.length?'':`<tr><td colspan="8" class="tl-empty">No targets in ${FYL()} yet — set them in the Target tree.</td></tr>`}${L1.map(o=>{const open=has2&&SM.open.has(o.name);return row(o,'l1',tot,has2,open,o.name)+(open?group(o.f,SM.g2).map(c=>row(c,'l2',o.top.T,0,0)).join(''):'')}).join('')}
    <tr class="sum"><td>Total</td><td class="r">${all.n}</td><td class="r"><span class="tl-num top">${fmtT(all.top.T,'top')}</span></td><td>${prog(all.top)}</td><td class="r"><span class="tl-num bot">${fmtT(all.bot.T,'bot')}</span></td><td>${prog(all.bot)}</td><td class="r">${mg(all)}</td><td></td></tr></tbody></table></div></div>
    <p class="tl-mu" style="margin:10px 2px 30px"><i class="ti ti-info-circle"></i> Built from each person's brand targets (all versions, month by month) and achieved figures. People counts can add up to more than the total when one person sells several brands or categories. ${has2?'Share in the second level is of its parent row.':''} Click an employee row to open their target.</p></div>`}
ROOT.addEventListener('click',e=>{if(!e.target.closest('.sm-root'))return;const b=e.target.closest('[data-smp],[data-smo],[data-smq],[data-smact]');if(!b)return;
  if(b.dataset.smp){setPage('list');return TLIST.open(b.dataset.smp)}
  if(b.dataset.smo!=null){const k=b.dataset.smo;SM.open.has(k)?SM.open.delete(k):SM.open.add(k);return render()}
  if(b.dataset.smq){const[a,c]=b.dataset.smq.split('|');SM.g1=a;SM.g2=c;SM.open=new Set(group(facts(),a).slice(0,2).map(o=>o.name));return render()}
  const a=b.dataset.smact;
  if(a==='all'){SM.open=new Set(group(facts(),SM.g1).map(o=>o.name));return render()}
  if(a==='none'){SM.open.clear();return render()}
  if(a==='export'){const fs=facts(),rows=[];group(fs,SM.g1).forEach(o=>{const push=(n1,n2,v)=>rows.push([n1,n2,v.n,v.top.T,v.top.Y,v.top.A,v.top.p,v.bot.T,v.bot.Y,v.bot.A,v.bot.p,v.top.T?Math.round(v.bot.T/v.top.T*100):'']);
      push(o.name,'',o);if(SM.g2)group(o.f,SM.g2).forEach(c=>push(o.name,c.name,c))});
    const h=[DIMS[SM.g1],SM.g2?DIMS[SM.g2]:'','People','Topline target','Topline YTD target','Topline achieved','Topline %','Bottom line target','Bottom line YTD target','Bottom line achieved','Bottom line %','Margin %'];
    const q=v=>'"'+String(v).replace(/"/g,'""')+'"',el=document.createElement('a');el.href=URL.createObjectURL(new Blob([[h,...rows].map(r=>r.map(q).join(',')).join('\n')],{type:'text/csv'}));el.download='Target summary FY '+S.fy+'.csv';el.click();return toast('Exported '+rows.length+' rows','download')}});
ROOT.addEventListener('change',e=>{const k=e.target.dataset.sm;if(!k)return;SM[k]=e.target.value;if(k==='g1'){if(SM.g2===SM.g1)SM.g2='';SM.open.clear()}if(k==='g2')SM.open=new Set(group(facts(),SM.g1).slice(0,2).map(o=>o.name));render()});
Object.assign(SM,STG.keepSM||{});
window.SUMM={render,state:()=>SM};
})();

	// keep the UI where it was after a save / reload
	APP.snap = () => {
		APP.keep = { S: { type: S.type, dim: S.dim, hier: S.hier, smode: S.smode, sclosed: S.sclosed, per: S.per, tord: S.tord, tstyle: S.tstyle,
			ocz: S.ocz, ocOpen: S.ocOpen, topen: S.topen, view: S.view, terr: S.terr, head: S.head, sort: S.sort, q: S.q },
			PG, LS: window.TLIST.state(), SM: window.SUMM.state() };
	};
	ROOT.querySelectorAll("#tgb-view button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.view));
	ROOT.querySelectorAll("#tgb-per button").forEach((b) => b.classList.toggle("on", b.dataset.v === S.per));
	ROOT.querySelectorAll("#tgb-types button").forEach((b) => b.classList.toggle("on", b.dataset.type === S.type));
	if (S.head) ROOT.querySelector("#tgb-head").value = S.head;
	if (S.type !== "act") { users.forEach((x) => { x.alloc = x.data[S.type].alloc; x.ach = x.data[S.type].ach; }); brands.forEach((z) => (z.t = z.tt[S.type])); }
	ROOT.querySelector("#tgb-unitlbl").textContent = TYPES[S.type].unit;
	if (S.q) ROOT.querySelector("#tgb-q").value = S.q;
	render();
	if (APP.keep.PG === "list") setPage("list");
}