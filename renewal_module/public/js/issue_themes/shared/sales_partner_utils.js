frappe.provide("renewal_module.sales_partner_utils");

// Public entry point: opens the "Add Bank & Contact Details" flow for a
// given Sales Partner. Fetches Contacts already linked to that Sales
// Partner (via Dynamic Link) so the picker only shows relevant people.
// onAdded(newRow) is called with the saved bank_details child row
// (plus a _label convenience field) once saved.
renewal_module.sales_partner_utils.openAddBankDetailDialog = function (spName, onAdded) {
    frappe.call({
        method: "frappe.client.get_list",
        args: {
            doctype: "Contact",
            fields: ["name", "first_name", "last_name", "email_id", "mobile_no", "designation"],
            filters: [["Dynamic Link", "link_doctype", "=", "Sales Partner"], ["Dynamic Link", "link_name", "=", spName]],
            limit_page_length: 50,
        },
        callback: (r) => {
            const contacts = (r.message || []).map(c => ({
                docname: c.name,
                name: [c.first_name, c.last_name].filter(Boolean).join(" ") || c.name,
                email: c.email_id || "", phone: c.mobile_no || "", role: c.designation || "",
            }));
            renewal_module.sales_partner_utils._renderAddBankDetailDialog(spName, contacts, onAdded);
        },
        error: () => renewal_module.sales_partner_utils._renderAddBankDetailDialog(spName, [], onAdded),
    });
};

renewal_module.sales_partner_utils._escapeAttr = function (value) {
    return String(value || "").replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
};

renewal_module.sales_partner_utils._renderAddBankDetailDialog = function (spName, contacts, onAdded) {
    const me = renewal_module.sales_partner_utils;
    const esc = me._escapeAttr;
    const state = { person: "", person_label: "" };

    const colors = ["#3b7ef8", "#16a34a", "#d97706", "#7c3aed", "#dc2626", "#0891b2"];
    const contactCard = (c, i) => {
        const av = (c.name || "?").split(" ").map(w => w[0]).join("").substring(0, 2).toUpperCase();
        const clr = colors[i % colors.length];
        return `
		<div class="ql-bank-con-pick" data-docname="${esc(c.docname)}" data-label="${esc(c.name)}"
			style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:1.5px solid rgba(0,0,0,0.08);border-radius:10px;cursor:pointer;transition:.12s;margin-bottom:8px;">
			<div style="width:32px;height:32px;border-radius:50%;background:${clr}1a;color:${clr};display:flex;align-items:center;justify-content:center;font-family:Syne,sans-serif;font-size:12px;font-weight:700;flex-shrink:0;">${esc(av)}</div>
			<div style="flex:1;min-width:0;">
				<div style="font-size:13px;font-weight:600;color:#111827;">${esc(c.name)}</div>
				<div style="display:flex;gap:10px;margin-top:2px;flex-wrap:wrap;">
					${c.role ? `<span style="font-size:10px;color:#9ca3af;">${esc(c.role)}</span>` : ""}
					${c.email ? `<span style="font-size:10px;color:#3b7ef8;">${esc(c.email)}</span>` : ""}
					${c.phone ? `<span style="font-size:10px;color:#374151;">${esc(c.phone)}</span>` : ""}
				</div>
			</div>
			<i class="ti ti-circle" style="font-size:16px;color:#d1d5db;flex-shrink:0;"></i>
		</div>`;
    };

    const bodyHtml = `
		<label style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:#9ca3af;display:block;margin-bottom:10px;">Contact Person <span style="color:#dc2626;">*</span></label>
		<div id="qlBankConList">
			${contacts.length ? contacts.map(contactCard).join("") : `
			<div style="text-align:center;padding:20px;border:2px dashed rgba(0,0,0,0.1);border-radius:10px;color:#9ca3af;">
				<i class="ti ti-user-off" style="font-size:22px;display:block;margin-bottom:6px;"></i>
				<div style="font-size:12px;">No contacts linked to this Sales Partner yet.</div>
			</div>`}
		</div>
		<button type="button" id="qlBankConCreate" style="margin-top:4px;padding:7px 14px;border-radius:6px;border:1px solid rgba(59,126,248,0.3);background:rgba(59,126,248,0.04);color:#3b7ef8;font-size:12px;font-weight:600;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
			<i class="ti ti-user-plus" style="font-size:13px;"></i> Create New Contact
		</button>

		<div id="qlBankFieldsWrap" style="display:none;margin-top:20px;padding-top:18px;border-top:1px solid rgba(0,0,0,0.06);">
			<div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;padding:8px 12px;background:rgba(59,126,248,0.05);border-radius:8px;">
				<i class="ti ti-user-check" style="color:#3b7ef8;font-size:14px;"></i>
				<span style="font-size:12px;color:#374151;">Selected: <strong id="qlBankSelectedLabel" style="color:#111827;"></strong></span>
			</div>
			<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;">
				<div class="ql-field">
					<label class="ql-field-label">Account Name</label>
					<input class="ql-field-input" id="qlBankAccName" type="text" placeholder="As per bank record" style="height:38px;width:100%;">
				</div>
				<div class="ql-field">
					<label class="ql-field-label">Bank Name <span style="color:#dc2626;">*</span></label>
					<input class="ql-field-input" id="qlBankName" type="text" placeholder="e.g. State Bank of India" style="height:38px;width:100%;">
				</div>
				<div class="ql-field">
					<label class="ql-field-label">A/C Number <span style="color:#dc2626;">*</span></label>
					<input class="ql-field-input" id="qlBankAccNo" type="text" placeholder="Bank account number" style="height:38px;width:100%;">
				</div>
				<div class="ql-field">
					<label class="ql-field-label">Branch <span style="color:#dc2626;">*</span></label>
					<input class="ql-field-input" id="qlBankBranch" type="text" placeholder="Branch name" style="height:38px;width:100%;">
				</div>
				<div class="ql-field">
					<label class="ql-field-label">IFSC Code <span style="color:#dc2626;">*</span></label>
					<input class="ql-field-input" id="qlBankIfsc" type="text" placeholder="e.g. HDFC0001234" style="height:38px;width:100%;text-transform:uppercase;">
				</div>
				<div class="ql-field">
					<label class="ql-field-label">PAN Number <span style="color:#dc2626;">*</span></label>
					<input class="ql-field-input" id="qlBankPanNumber" type="text" placeholder="ABCDE1234F" style="height:38px;width:100%;text-transform:uppercase;">
				</div>
				<div class="ql-field" style="grid-column:1/-1;">
					<label class="ql-field-label">PAN Card <span style="color:#dc2626;">*</span></label>
					<div id="qlBankPanCardHost" style="margin-top:2px;"></div>
				</div>
			</div>
		</div>`;

    const d = new frappe.ui.Dialog({
        title: "Add Bank & Contact Details",
        size: "large",
        fields: [{ fieldtype: "HTML", fieldname: "bank_detail_html", options: bodyHtml }],
        primary_action_label: "Save",
        primary_action: () => {
            const accName = d.$wrapper.find("#qlBankAccName").val().trim();
            const bankName = d.$wrapper.find("#qlBankName").val().trim();
            const accNo = d.$wrapper.find("#qlBankAccNo").val().trim();
            const branch = d.$wrapper.find("#qlBankBranch").val().trim();
            const ifsc = d.$wrapper.find("#qlBankIfsc").val().trim();
            const panNumber = d.$wrapper.find("#qlBankPanNumber").val().trim();
            const panCard = panCardCtrl.get_value() || "";

            if (!state.person) { frappe.show_alert({ message: "Please select a Contact Person.", indicator: "orange" }); return; }
            if (!bankName) { frappe.show_alert({ message: "Bank Name is required.", indicator: "orange" }); return; }
            if (!accNo) { frappe.show_alert({ message: "A/C Number is required.", indicator: "orange" }); return; }
            if (!branch) { frappe.show_alert({ message: "Branch is required.", indicator: "orange" }); return; }
            if (!ifsc) { frappe.show_alert({ message: "IFSC Code is required.", indicator: "orange" }); return; }
            if (!panNumber) { frappe.show_alert({ message: "PAN Number is required.", indicator: "orange" }); return; }
            if (!panCard) { frappe.show_alert({ message: "PAN Card is required.", indicator: "orange" }); return; }

            d.get_primary_btn().prop("disabled", true).html('<i class="ti ti-loader-2"></i> Saving…');

            frappe.call({
                method: "frappe.client.get",
                args: { doctype: "Sales Partner", name: spName },
                callback: (r) => {
                    const sp = r.message;
                    if (!sp) { d.get_primary_btn().prop("disabled", false).text("Save"); return; }
                    sp.bank_details = sp.bank_details || [];
                    sp.bank_details.push({
                        person: state.person,
                        account_name: accName,
                        bank_name: bankName,
                        ac_number: accNo,
                        branch: branch,
                        ifsc_code: ifsc,
                        pan_number: panNumber,
                        pan_card: panCard,
                    });
                    frappe.call({
                        method: "frappe.client.save",
                        args: { doc: sp },
                        callback: (r2) => {
                            if (r2.message) {
                                const savedRow = r2.message.bank_details[r2.message.bank_details.length - 1];
                                frappe.show_alert({ message: "Bank details added.", indicator: "green" });
                                d.hide();
                                onAdded({ ...savedRow, _label: state.person_label });
                            }
                        },
                        error: () => {
                            frappe.show_alert({ message: "Failed to save bank details.", indicator: "red" });
                            d.get_primary_btn().prop("disabled", false).text("Save");
                        },
                    });
                },
            });
        },
    });

    d.get_primary_btn().css({ background: "#16a34a", "border-color": "#16a34a" });
    d.show();

    // PAN Card attach control — built after show() so the host div exists in the DOM
    const panCardCtrl = frappe.ui.form.make_control({
        parent: d.$wrapper.find("#qlBankPanCardHost").get(0),
        df: { fieldname: "pan_card", fieldtype: "Attach", label: "" },
        render_input: true,
    });

    const selectContact = (docname, label) => {
        state.person = docname;
        state.person_label = label;
        d.$wrapper.find(".ql-bank-con-pick").css({ "border-color": "rgba(0,0,0,0.08)", background: "#fff" })
            .find("i").attr("class", "ti ti-circle").css("color", "#d1d5db");
        const $picked = d.$wrapper.find(`.ql-bank-con-pick[data-docname="${$.escapeSelector(docname)}"]`);
        $picked.css({ "border-color": "#3b7ef8", background: "rgba(59,126,248,0.04)" });
        $picked.find("i").attr("class", "ti ti-circle-check-filled").css("color", "#3b7ef8");
        d.$wrapper.find("#qlBankSelectedLabel").text(label);
        d.$wrapper.find("#qlBankFieldsWrap").slideDown(150);
    };

    d.$wrapper.on("click", ".ql-bank-con-pick", function () {
        selectContact($(this).data("docname"), $(this).data("label"));
    });
    d.$wrapper.on("mouseenter", ".ql-bank-con-pick", function () { if ($(this).data("docname") !== state.person) $(this).css("background", "rgba(59,126,248,0.03)"); })
        .on("mouseleave", ".ql-bank-con-pick", function () { if ($(this).data("docname") !== state.person) $(this).css("background", "#fff"); });

    d.$wrapper.on("click", "#qlBankConCreate", () => {
        me._openQuickCreateContactForSalesPartner(spName, (newContact) => {
            const cardHtml = `
			<div class="ql-bank-con-pick" data-docname="${esc(newContact.docname)}" data-label="${esc(newContact.name)}" style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:1.5px solid rgba(0,0,0,0.08);border-radius:10px;cursor:pointer;margin-bottom:8px;">
				<div style="width:32px;height:32px;border-radius:50%;background:rgba(59,126,248,0.1);color:#3b7ef8;display:flex;align-items:center;justify-content:center;font-family:Syne,sans-serif;font-size:12px;font-weight:700;flex-shrink:0;">${esc((newContact.name || "?").substring(0, 2).toUpperCase())}</div>
				<div style="flex:1;min-width:0;"><div style="font-size:13px;font-weight:600;color:#111827;">${esc(newContact.name)}</div></div>
				<i class="ti ti-circle" style="font-size:16px;color:#d1d5db;flex-shrink:0;"></i>
			</div>`;
            if (d.$wrapper.find(".ql-bank-con-pick").length === 0) d.$wrapper.find("#qlBankConList").html("");
            d.$wrapper.find("#qlBankConList").append(cardHtml);
            selectContact(newContact.docname, newContact.name);
        });
    });
};

// Small helper: quick-create a Contact linked to this Sales Partner
// (used when the picker has no existing contacts, or the user wants
// to add a new one instead of picking from the list).
renewal_module.sales_partner_utils._openQuickCreateContactForSalesPartner = function (spName, onCreated) {
    const me = renewal_module.sales_partner_utils;
    $("#qlQuickConOverlay").remove();
    const $ov = $(`
	<div id="qlQuickConOverlay" style="position:fixed;inset:0;background:rgba(0,0,0,0.45);z-index:9600;display:flex;align-items:center;justify-content:center;padding:20px;">
		<div style="background:#fff;border-radius:14px;width:100%;max-width:420px;box-shadow:0 24px 64px rgba(0,0,0,0.18);">
			<div style="padding:16px 20px;border-bottom:1px solid rgba(0,0,0,0.08);font-family:Syne,sans-serif;font-size:14px;font-weight:700;color:#111827;">New Contact</div>
			<div style="padding:18px 20px;display:grid;grid-template-columns:1fr 1fr;gap:12px;">
				<div><label style="font-size:11px;font-weight:600;color:#6b7280;display:block;margin-bottom:4px;">First Name <span style="color:#dc2626;">*</span></label><input id="qcFirstName" class="ql-field-input" style="height:34px;"></div>
				<div><label style="font-size:11px;font-weight:600;color:#6b7280;display:block;margin-bottom:4px;">Last Name</label><input id="qcLastName" class="ql-field-input" style="height:34px;"></div>
				<div style="grid-column:1/-1;"><label style="font-size:11px;font-weight:600;color:#6b7280;display:block;margin-bottom:4px;">Email</label><input id="qcEmail" type="email" class="ql-field-input" style="height:34px;"></div>
				<div style="grid-column:1/-1;"><label style="font-size:11px;font-weight:600;color:#6b7280;display:block;margin-bottom:4px;">Mobile</label><input id="qcPhone" type="tel" class="ql-field-input" style="height:34px;"></div>
			</div>
			<div style="padding:12px 20px;border-top:1px solid rgba(0,0,0,0.08);background:#f8fafc;display:flex;justify-content:flex-end;gap:8px;">
				<button id="qcCancel" style="padding:7px 14px;border-radius:6px;border:1px solid rgba(0,0,0,0.1);background:#fff;font-size:12px;cursor:pointer;">Cancel</button>
				<button id="qcSave" style="padding:7px 16px;border-radius:6px;border:none;background:#3b7ef8;color:#fff;font-size:12px;font-weight:600;cursor:pointer;">Create</button>
			</div>
		</div>
	</div>`);
    $("body").append($ov);
    $ov.on("click", "#qcCancel", () => $ov.remove());
    $ov.on("click", "#qcSave", () => {
        const firstName = $ov.find("#qcFirstName").val().trim();
        if (!firstName) { frappe.show_alert({ message: "First name is required.", indicator: "orange" }); return; }
        frappe.call({
            method: "frappe.client.insert",
            args: {
                doc: {
                    doctype: "Contact",
                    first_name: firstName,
                    last_name: $ov.find("#qcLastName").val().trim(),
                    email_ids: $ov.find("#qcEmail").val().trim() ? [{ email_id: $ov.find("#qcEmail").val().trim(), is_primary: 1 }] : [],
                    phone_nos: $ov.find("#qcPhone").val().trim() ? [{ phone: $ov.find("#qcPhone").val().trim(), is_primary_mobile_no: 1 }] : [],
                    links: [{ link_doctype: "Sales Partner", link_name: spName }],
                },
            },
            callback: (r) => {
                if (r.message) {
                    $ov.remove();
                    onCreated({ docname: r.message.name, name: [firstName, $ov.find("#qcLastName").val().trim()].filter(Boolean).join(" ") || r.message.name });
                }
            },
            error: () => frappe.show_alert({ message: "Failed to create contact.", indicator: "red" }),
        });
    });
};