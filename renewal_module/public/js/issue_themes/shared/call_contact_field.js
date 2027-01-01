frappe.provide("renewal_module.call_contact_field");

// Contact Person field for the "Log call" forms (Quote, COF, ORC and Supplier Quote lists).
// Works like a Link field: lists the party's contacts, shows the full name and
// keeps the Contact ID, which is what Call List.contact stores.
(function (ns) {
	const esc = (v) => frappe.utils.escape_html(String(v == null ? "" : v));
	const norm = (v) => String(v || "").trim().toLowerCase().replace(/\s+/g, " ");
	const initials = (n) => (n || "?").split(" ").filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

	function addStyles() {
		if (document.getElementById("rm-ccf-style")) return;
		$("head").append(`<style id="rm-ccf-style">
			.rm-ccf { position: relative; }
			.rm-ccf input { padding-right: 34px !important; }
			.rm-ccf-clear { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); border: none; background: none; color: #94a3b8; font-size: 18px; line-height: 1; cursor: pointer; padding: 2px 6px; }
			.rm-ccf-dd { position: absolute; top: calc(100% + 4px); left: 0; right: 0; max-height: 200px; overflow-y: auto; background: #fff; border: 1px solid #dbeafe; border-radius: 12px; box-shadow: 0 16px 38px -4px rgba(15,23,42,.22); z-index: 10050; padding: 6px; }
			.rm-ccf-dd[hidden] { display: none; }
			.rm-ccf-item { display: flex; align-items: center; gap: 10px; padding: 7px 10px; cursor: pointer; border-radius: 8px; }
			.rm-ccf-item:hover, .rm-ccf-item.active { background: #eef2ff; }
			.rm-ccf-av { width: 28px; height: 28px; border-radius: 50%; background: rgba(47,77,224,.12); color: #2f4de0; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
			.rm-ccf-nm, .rm-ccf-sub { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
			.rm-ccf-nm { font-size: 12px; font-weight: 600; color: #111827; }
			.rm-ccf-sub { font-size: 11px; color: #64748b; }
		</style>`);
	}

	// parties: [{ type: "Customer" | "Supplier" | "Sales Partner" | ..., name }]
	// Rejects when a request fails, so callers can tell "none" from "not loaded".
	ns.load = function (parties) {
		const seen = new Set();
		return Promise.all((parties || []).filter((p) => p && p.name).map((p) => new Promise((resolve, reject) => {
			const isSupplier = p.type === "Supplier";
			frappe.call({
				method: isSupplier
					? "renewal_module.custom_module.page.supplier_quote_list_.supplier_quote_list_.get_supplier_contacts"
					: "renewal_module.custom_module.page.opp_list_v3.opp_list_v3.get_customer_available_contacts",
				args: isSupplier ? { supplier: p.name } : { customer_name: p.name, party_type: p.type || "Customer" },
				callback: (r) => resolve(((r && r.message) || []).map((c) => ({
					name: c.docname || c.name,
					full_name: c.full_name || c.name,
					phone: c.phone || "",
					email: c.email || "",
					designation: c.designation || c.role || "",
				}))),
				error: reject,
			});
		}))).then((lists) => [].concat(...lists).filter((c) => !seen.has(c.name) && seen.add(c.name)));
	};

	// opts: { $host, parties, inputClass }
	// Returns { set(id, text), resolve() }; resolve() gives { ok, value: Contact ID, label }.
	ns.create = function (opts) {
		addStyles();
		const $host = opts.$host;
		$host.html(`<div class="rm-ccf">
			<input type="text" data-k="contact" class="${esc(opts.inputClass || "")}" placeholder="${esc(__("Select a contact"))}" autocomplete="off" role="combobox" aria-expanded="false">
			<button type="button" class="rm-ccf-clear" title="${esc(__("Clear contact"))}" aria-label="${esc(__("Clear contact"))}">×</button>
			<div class="rm-ccf-dd" role="listbox" hidden></div>
		</div>`);
		const $in = $host.find("input"), $dd = $host.find(".rm-ccf-dd");
		let shown = [], active = -1, failed = false;
		let selectedId = "";	// Contact ID behind the displayed name; "" once the user types

		const loading = ns.load(opts.parties).catch(() => { failed = true; return []; });
		const isOpen = () => !$dd.prop("hidden");
		const hide = () => { $dd.prop("hidden", true); $in.attr("aria-expanded", "false"); active = -1; };
		const mark = () => {
			const $items = $dd.find(".rm-ccf-item").removeClass("active");
			if (active >= 0 && $items[active]) {
				$items.eq(active).addClass("active");
				$items[active].scrollIntoView({ block: "nearest" });
			}
		};
		const pick = (c) => { selectedId = c.name; $in.val(c.full_name); hide(); };

		const show = async (query) => {
			const all = await loading;
			// The user may have left the field while contacts were loading
			if (document.activeElement !== $in[0]) return;
			const q = norm(query);
			shown = all.filter((c) => !q || norm([c.full_name, c.name, c.email, c.phone, c.designation].join(" ")).includes(q));
			const empty = failed ? __("Could not load contacts") : (all.length ? __("No matching contact") : __("No contacts found"));
			$dd.html(shown.length ? shown.map((c, i) => `
				<div class="rm-ccf-item" role="option" data-ci="${i}">
					<div class="rm-ccf-av">${esc(initials(c.full_name))}</div>
					<div style="flex-grow:1;min-width:0">
						<div class="rm-ccf-nm">${esc(c.full_name)}</div>
						<div class="rm-ccf-sub">${esc([c.designation, c.phone, c.email].filter(Boolean).join(" · ") || c.name)}</div>
					</div>
				</div>`).join("") : `<div class="rm-ccf-sub" style="padding:8px 10px">${esc(empty)}</div>`);
			active = q && shown.length ? 0 : -1;
			$dd.prop("hidden", false);
			$in.attr("aria-expanded", "true");
			mark();
			$dd[0].scrollIntoView({ block: "nearest" });
		};

		// On focus list everyone, even when a contact is already selected; typing filters
		$in.on("focus click", () => { if (!isOpen()) show(""); });
		$in.on("input", () => { selectedId = ""; show($in.val()); });
		$in.on("blur", hide);
		$in.on("keydown", (e) => {
			if (!isOpen()) {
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
			const c = shown[$(e.target).closest(".rm-ccf-item").data("ci")];
			if (c) pick(c);
		});
		$host.find(".rm-ccf-clear").on("mousedown", (e) => e.preventDefault()).on("click", () => {
			selectedId = "";
			$in.val("").trigger("focus");
			show("");
		});

		return {
			// text: known name, or the text of an old call that has no linked Contact
			async set(id, text) {
				selectedId = id || "";
				$in.val(text || id || "");
				if (!id) return;
				const hit = (await loading).find((c) => c.name === id);
				let label = hit && hit.full_name;
				if (!label) {
					// Contact is not linked to this party (any more): read its name directly
					try {
						const r = await frappe.db.get_value("Contact", id, ["first_name", "last_name"]);
						const m = (r && r.message) || {};
						label = [m.first_name, m.last_name].filter(Boolean).join(" ");
					} catch (e) {}
				}
				// Skip if the user changed the field meanwhile
				if (label && selectedId === id) $in.val(label);
			},
			async resolve() {
				const v = ($in.val() || "").trim();
				if (selectedId) return { ok: true, value: selectedId, label: v };
				if (!v) return { ok: true, value: "", label: "" };
				const all = await loading;
				const byId = all.find((c) => norm(c.name) === norm(v));
				const byName = all.filter((c) => norm(c.full_name) === norm(v));
				const hit = byId || (byName.length === 1 ? byName[0] : null);
				if (hit) return { ok: true, value: hit.name, label: hit.full_name };
				frappe.show_alert({ message: __("Please select a Contact Person from the list"), indicator: "orange" });
				$in.trigger("focus");
				return { ok: false, value: "", label: v };
			},
		};
	};
})(renewal_module.call_contact_field);
