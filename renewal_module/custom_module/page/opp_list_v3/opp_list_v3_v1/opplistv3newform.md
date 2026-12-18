<!doctype html>
<html lang="en">

<head>
  <meta charset="utf-8">
  <title>New Opportunity</title>
  <script src="./vendor/react.js"></script>
  <script src="./vendor/react-dom.js"></script>
  <script src="./support.js"></script>
</head>

<body>
  <x-dc>
    <helmet>
      <link rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Syne:wght@600;700;800&amp;family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&amp;display=swap">
      <style>
        body {
          margin: 0;
          font-family: "DM Sans", system-ui, sans-serif;
          background: #f6f8fc;
          color: #161a33
        }

        button {
          font-family: inherit;
          cursor: pointer
        }

        input,
        select,
        textarea {
          font-family: inherit
        }

        .ei {
          height: 34px;
          border: 1px solid #dfe3f0;
          border-radius: 8px;
          padding: 0 10px;
          font-size: 12px;
          color: #161a33;
          background: #ffffff;
          box-sizing: border-box;
          width: 100%;
          transition: border-color .12s, box-shadow .12s
        }

        .ei:hover {
          border-color: #b9c2e0
        }

        .ei:focus {
          outline: none;
          border-color: #2f4de0;
          box-shadow: 0 0 0 3px rgba(47, 77, 224, .12)
        }

        .ei::-webkit-inner-spin-button,
        .ei::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0
        }

        .ow-l {
          display: flex;
          flex-direction: column;
          gap: 5px;
          font-size: 11px;
          font-weight: 600;
          color: #6b7190
        }

        .ow-card {
          background: #ffffff;
          border: 1px solid #e6e9f2;
          border-radius: 12px;
          padding: 14px 16px
        }

        .ow-h {
          font-family: Syne, sans-serif;
          font-size: 15px;
          font-weight: 700;
          color: #161a33;
          margin: 0
        }

        .ow-sub {
          font-size: 11px;
          color: #6b7190;
          margin-top: 2px
        }

        .ow-err {
          font-size: 11px;
          font-weight: 600;
          color: #be123c
        }

        .ow-row:hover {
          border-color: #c7d2fe
        }
      </style>
    </helmet>
    <div
      style="position: relative; width: 1440px; min-height: 1180px; box-sizing: border-box; padding: 10px 16px 24px; background: #f6f8fc; font-size: 12px">

      <div style="height: 32px; display: flex; align-items: center; justify-content: space-between">
        <span style="font-size: 12px; color: #6b7190"><a href="OppListAccess.dc.html"
            style="color: #6b7190; text-decoration: none">‹ Opportunities</a><span style="margin: 0 8px">›</span><b
            style="color: #161a33">New Opportunity</b></span>
        <span style="display: flex; align-items: center; gap: 8px; font-size: 11px; color: #6b7190"><span
            style="width: 24px; height: 24px; border-radius: 50%; background: #e8edff; color: #2f4de0; font-size: 9px; font-weight: 700; display: flex; align-items: center; justify-content: center">NV</span>Creating
          as <b style="color: #161a33">Niveditha</b> · Sales User</span>
      </div>

      <div
        style="display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 12px; align-items: start; margin-top: 4px">

        <div style="display: flex; flex-direction: column; gap: 10px; min-width: 0">

          <div class="ow-card" style="display: flex; align-items: center; gap: 14px">
            <span
              style="width: 46px; height: 46px; border-radius: 12px; background: #2f4de0; color: #ffffff; display: flex; align-items: center; justify-content: center; font-family: Syne, sans-serif; font-size: 17px; font-weight: 700; flex-shrink: 0">{{headIni}}</span>
            <div style="flex: 1 1 auto; min-width: 0">
              <div
                style="font-family: Syne, sans-serif; font-size: 18px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">
                {{headTitle}}</div>
              <div style="font-size: 11px; color: #4b5270; margin-top: 2px">{{headSub}}</div>
            </div>
            <span style="font-size: 11px; color: #6b7190; white-space: nowrap">Step <b
                style="color: #161a33">{{stepNo}}</b> of 5</span>
          </div>

          <nav aria-label="Wizard steps" class="ow-card"
            style="padding: 10px 12px; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px">
            <sc-for list="{{steps}}" as="s" hint-placeholder-count="5">
              <button onClick="{{s.go}}" aria-current="{{s.current}}" disabled="{{s.locked}}" style="{{s.style}}">
                <span style="{{s.dot}}">{{s.mark}}</span>
                <span style="min-width: 0; text-align: left"><b
                    style="display: block; font-size: 12px; white-space: nowrap">{{s.t}}</b><span
                    style="display: block; font-size: 10.5px; color: #6b7190; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{s.sub}}</span></span>
              </button>
            </sc-for>
          </nav>

          <sc-if value="{{done}}" hint-placeholder-val="{{ false }}">
            <div role="status" class="ow-card"
              style="display: flex; align-items: center; gap: 14px; background: #ecfdf5; border-color: #a7f3d0">
              <span
                style="width: 34px; height: 34px; border-radius: 50%; background: #10b981; color: #ffffff; font-size: 16px; font-weight: 700; display: flex; align-items: center; justify-content: center">✓</span>
              <span style="flex: 1 1 auto"><b style="font-family: Syne, sans-serif; font-size: 15px">{{doneId}}
                  {{doneVerb}}</b><span
                  style="display: block; font-size: 12px; color: #2a3050; margin-top: 2px">{{doneText}}</span></span>
              <a href="OppDetailV6.dc.html"
                style="height: 34px; padding: 0 14px; border-radius: 8px; background: #2f4de0; color: #ffffff; font-size: 12px; font-weight: 700; display: inline-flex; align-items: center; text-decoration: none">Open
                opportunity</a>
              <button onClick="{{again}}"
                style="height: 34px; padding: 0 14px; border-radius: 8px; border: 1px solid #c7d2fe; background: #ffffff; color: #2f4de0; font-size: 12px; font-weight: 700">Create
                another</button>
            </div>
          </sc-if>

          <sc-if value="{{s1}}" hint-placeholder-val="{{ true }}">
            <section class="ow-card" aria-labelledby="h1">
              <h2 id="h1" class="ow-h">Customer &amp; contact</h2>
              <div class="ow-sub">Opportunity from: Customer. Pick the customer, then the contact person.</div>
              <div style="position: relative; margin-top: 12px">
                <sc-if value="{{noCust}}" hint-placeholder-val="{{ true }}">
                  <span style="{{cBox}}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad"
                      stroke-width="2" stroke-linecap="round">
                      <circle cx="10" cy="10" r="7"></circle>
                      <path d="M21 21l-6 -6"></path>
                    </svg><input role="combobox" aria-expanded="{{cExpanded}}" aria-label="Customer" value="{{cq}}"
                      onInput="{{setCq}}" onClick="{{openC}}"
                      placeholder="Search 70,412 customers by name, city, GSTIN or phone"
                      style="border: none; outline: none; background: transparent; font-size: 13px; color: #161a33; width: 100%"><svg
                      width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2.4"
                      stroke-linecap="round">
                      <path d="M6 9l6 6l6 -6"></path>
                    </svg></span>
                </sc-if>
                <sc-if value="{{hasCust}}" hint-placeholder-val="{{ false }}">
                  <div
                    style="display: flex; align-items: center; gap: 10px; padding: 9px 10px; border: 2px solid #2f4de0; border-radius: 10px; background: #ffffff">
                    <span
                      style="width: 34px; height: 34px; flex: 0 0 auto; border-radius: 9px; background: #2f4de0; color: #ffffff; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700">{{selIni}}</span>
                    <span style="flex: 1 1 auto; min-width: 0"><b
                        style="display: block; font-size: 13px">{{cust}}</b><span
                        style="display: block; font-size: 11px; color: #6b7190">{{selSub}}</span></span>
                    <span
                      style="background: #fff4d6; color: #92400e; border-radius: 5px; padding: 1px 7px; font-size: 10px; font-weight: 700">Existing
                      customer</span>
                    <button onClick="{{changeCust}}"
                      style="height: 28px; padding: 0 10px; border-radius: 7px; border: 1px solid #c7d2fe; background: #eef2ff; color: #2f4de0; font-size: 11px; font-weight: 700">Change</button>
                  </div>
                </sc-if>
                <sc-if value="{{cOpen}}" hint-placeholder-val="{{ false }}">
                  <div role="listbox" aria-label="Customers"
                    style="position: absolute; top: calc(100% + 6px); left: 0; right: 0; background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; box-shadow: 0 14px 36px rgba(29,43,134,0.16); z-index: 40; overflow: hidden">
                    <div
                      style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #f6f8fc; font-size: 11px; font-weight: 700; color: #6b7190">
                      <span>{{cHead}}</span><button onClick="{{closeC}}" aria-label="Close"
                        style="border: none; background: transparent; color: #8a90ad; font-size: 15px; padding: 0">×</button>
                    </div>
                    <sc-for list="{{cRows}}" as="c" hint-placeholder-count="5">
                      <button role="option" onClick="{{c.pick}}"
                        style="width: 100%; display: flex; align-items: center; gap: 10px; padding: 9px 12px; border: none; border-top: 1px solid #f1f3fa; background: #ffffff; text-align: left">
                        <span
                          style="width: 30px; height: 30px; flex: 0 0 auto; border-radius: 8px; background: #e8edff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700">{{c.ini}}</span>
                        <span style="flex: 1 1 auto; min-width: 0"><b
                            style="display: block; font-size: 12.5px; color: #161a33">{{c.name}}</b><span
                            style="display: block; font-size: 11px; color: #6b7190">{{c.sub}}</span></span>
                        <span style="font-size: 10.5px; color: #6b7190; white-space: nowrap">{{c.right}}</span>
                      </button>
                    </sc-for>
                    <sc-if value="{{cNone}}" hint-placeholder-val="{{ false }}">
                      <div style="padding: 14px 12px; font-size: 12px; color: #6b7190">No customer matches "{{cq}}".
                      </div>
                    </sc-if>
                    <div
                      style="display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; border-top: 1px solid #eef1fb; background: #fbfcff; font-size: 11px; color: #6b7190">
                      <span>{{cFoot}}</span><button onClick="{{newCust}}"
                        style="border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 12px; font-weight: 700">+
                        New customer</button></div>
                  </div>
                </sc-if>
              </div>
              <sc-if value="{{newCustMsg}}" hint-placeholder-val="{{ false }}">
                <div style="margin-top: 8px; font-size: 11px; color: #6b7190">Opens the Customer wizard; you come back
                  here with the new customer selected.</div>
              </sc-if>
              <sc-if value="{{e1c}}" hint-placeholder-val="{{ false }}">
                <div class="ow-err" style="margin-top: 8px">Select a customer</div>
              </sc-if>

              <sc-if value="{{hasCust}}" hint-placeholder-val="{{ true }}">
                <div style="margin-top: 14px; padding-top: 12px; border-top: 1px solid #eef0f6">
                  <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 11px">
                    <span style="color: #6b7190">Customer owner</span><b>{{custOwner}}</b><span
                      style="color: #c3c9de">|</span>
                    <span style="color: #6b7190">Customer team</span><sc-for list="{{custTeam}}" as="m"
                      hint-placeholder-count="3"><span
                        style="height: 20px; display: inline-flex; align-items: center; padding: 0 7px; border-radius: 999px; background: #e1f4ef; color: #0b5d52; font-size: 10.5px; font-weight: 700">{{m}}</span></sc-for>
                  </div>
                  <div style="display: flex; justify-content: space-between; align-items: baseline; margin-top: 14px">
                    <span style="font-size: 12px; font-weight: 700">Contact persons * <span
                        style="font-weight: 500; color: #6b7190">— pick one or more; mark one as
                        primary</span></span><span style="font-size: 11px; color: #6b7190">{{ctCount}}</span></div>
                  <div style="position: relative; display: flex; gap: 8px; margin-top: 6px">
                    <span style="{{ctBox}}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad"
                        stroke-width="2" stroke-linecap="round">
                        <circle cx="10" cy="10" r="7"></circle>
                        <path d="M21 21l-6 -6"></path>
                      </svg><input role="combobox" aria-expanded="{{ctExpanded}}" aria-label="Contacts" value="{{ctQ}}"
                        onInput="{{setCtQ}}" onClick="{{openCt}}" placeholder="{{ctPh}}"
                        style="border: none; outline: none; background: transparent; font-size: 13px; color: #161a33; width: 100%"><svg
                        width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2.4"
                        stroke-linecap="round">
                        <path d="M6 9l6 6l6 -6"></path>
                      </svg></span>
                    <button onClick="{{openAddContact}}"
                      style="flex: 0 0 auto; height: 40px; padding: 0 14px; border-radius: 10px; border: 1px dashed #9aa6c4; background: #ffffff; color: #2f4de0; font-size: 12px; font-weight: 700">+
                      Add contact</button>
                    <sc-if value="{{ctOpen}}" hint-placeholder-val="{{ false }}">
                      <div role="listbox" aria-multiselectable="true" aria-label="Contacts of the customer"
                        style="position: absolute; top: calc(100% + 6px); left: 0; right: 0; max-height: 300px; overflow-y: auto; background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; box-shadow: 0 14px 36px rgba(29,43,134,0.16); z-index: 40">
                        <div
                          style="position: sticky; top: 0; display: flex; justify-content: space-between; align-items: center; padding: 8px 12px; background: #f6f8fc; font-size: 11px; font-weight: 700; color: #6b7190">
                          <span>{{ctHead}}</span><button onClick="{{closeCt}}"
                            style="border: none; background: transparent; color: #2f4de0; font-size: 11px; font-weight: 700; padding: 0">Done</button>
                        </div>
                        <sc-for list="{{ctRows}}" as="c" hint-placeholder-count="5">
                          <button role="option" aria-selected="{{c.sel}}" onClick="{{c.toggle}}" style="{{c.row}}">
                            <span style="{{c.box}}">{{c.mark}}</span>
                            <span
                              style="width: 28px; height: 28px; flex: 0 0 auto; border-radius: 50%; background: #e8edff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700">{{c.ini}}</span>
                            <span style="flex: 1 1 auto; min-width: 0; text-align: left"><b
                                style="display: block; font-size: 12.5px; color: #161a33">{{c.name}}</b><span
                                style="display: block; font-size: 11px; color: #6b7190">{{c.des}}</span></span>
                            <span
                              style="text-align: right; font-size: 11px; color: #4b5270; line-height: 1.5">{{c.mob}}<span
                                style="display: block; color: #8a90ad">{{c.email}}</span></span>
                          </button>
                        </sc-for>
                        <sc-if value="{{ctNone}}" hint-placeholder-val="{{ false }}">
                          <div style="padding: 14px 12px; font-size: 12px; color: #6b7190">No contact matches. Use + Add
                            contact.</div>
                        </sc-if>
                      </div>
                    </sc-if>
                  </div>
                  <sc-if value="{{hasSelCt}}" hint-placeholder-val="{{ true }}">
                    <div style="display: flex; flex-direction: column; gap: 6px; margin-top: 8px">
                      <sc-for list="{{selCts}}" as="c" hint-placeholder-count="2">
                        <div style="{{c.card}}">
                          <span
                            style="width: 30px; height: 30px; flex: 0 0 auto; border-radius: 50%; background: #e8edff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700">{{c.ini}}</span>
                          <span style="flex: 1 1 auto; min-width: 0"><b style="font-size: 12.5px">{{c.name}}</b><span
                              style="font-size: 11px; color: #6b7190"> · {{c.des}}</span><span
                              style="display: block; font-size: 11px; color: #4b5270">{{c.mob}} ·
                              {{c.email}}</span></span>
                          <sc-if value="{{c.isPrimary}}" hint-placeholder-val="{{ true }}"><span
                              style="display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 9px; border-radius: 999px; background: #2f4de0; color: #ffffff; font-size: 11px; font-weight: 700">★
                              Primary</span></sc-if>
                          <sc-if value="{{c.notPrimary}}" hint-placeholder-val="{{ false }}"><button
                              onClick="{{c.makePrimary}}"
                              style="height: 24px; padding: 0 9px; border-radius: 999px; border: 1px solid #c7d2fe; background: #ffffff; color: #2f4de0; font-size: 11px; font-weight: 700">☆
                              Make primary</button></sc-if>
                          <button onClick="{{c.remove}}" aria-label="Remove {{c.name}}"
                            style="width: 24px; height: 24px; padding: 0; border-radius: 6px; border: 1px solid #fde2e2; background: #fff5f5; color: #be123c; font-size: 13px">×</button>
                        </div>
                      </sc-for>
                    </div>
                  </sc-if>
                  <sc-if value="{{e1p}}" hint-placeholder-val="{{ false }}">
                    <div class="ow-err" style="margin-top: 8px">Select or add at least one contact person</div>
                  </sc-if>
                </div>
              </sc-if>
            </section>
          </sc-if>

          <sc-if value="{{s2}}" hint-placeholder-val="{{ false }}">
            <section class="ow-card" aria-labelledby="h2">
              <h2 id="h2" class="ow-h">Opportunity details</h2>
              <div class="ow-sub">A short subject and anything the team should know.</div>
              <div style="display: flex; flex-direction: column; gap: 14px; margin-top: 14px; max-width: 760px">
                <label
                  style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050"><span>Subject
                    <span style="color: #be123c">*</span></span><input class="ei" type="text" value="{{title}}"
                    onInput="{{setTitle}}" placeholder="e.g. Firewall refresh for 3 branches"
                    style="{{eTitleStyle}}"></label>
                <sc-if value="{{e2t}}" hint-placeholder-val="{{ false }}">
                  <div class="ow-err" style="margin-top: -8px">Enter a subject</div>
                </sc-if>
                <label
                  style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050"><span>Notes</span><textarea
                    class="ei" rows="6" onInput="{{setNote}}"
                    placeholder="Requirement, users and sites, current setup, competitor, anything pre-sales should know…"
                    style="height: auto; padding: 10px 12px; font-size: 13px; line-height: 1.5; resize: vertical">{{note}}</textarea></label>
              </div>
            </section>
          </sc-if>

          <sc-if value="{{s3}}" hint-placeholder-val="{{ false }}">
            <section style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px" aria-labelledby="h3">
              <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px">
                <div>
                  <h2 id="h3" class="ow-h">Opportunity Items <span
                      style="color: #8a90ad; font-weight: 500; font-family: 'DM Sans', sans-serif; font-size: 13px">({{lineCount}})</span>
                  </h2>
                  <div class="ow-sub">Optional now — you can add items later from the opportunity.</div>
                </div>
                <span style="position: relative">
                  <button onClick="{{toggleAddMenu}}"
                    style="height: 28px; padding: 0 10px; border-radius: 7px; border: 1px solid #2f4de0; background: #ffffff; color: #2f4de0; font-size: 11px; font-weight: 700; display: flex; align-items: center; gap: 5px">+
                    Add Item<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                      stroke-width="2.4" stroke-linecap="round">
                      <path d="M6 9l6 6l6 -6"></path>
                    </svg></button>
                  <sc-if value="{{addMenuOpen}}" hint-placeholder-val="{{ false }}">
                    <span
                      style="position: absolute; top: calc(100% + 6px); right: 0; width: 270px; background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; box-shadow: 0 14px 36px rgba(29,43,134,0.16); z-index: 30; overflow: hidden; display: flex; flex-direction: column">
                      <sc-for list="{{addBtns}}" as="b" hint-placeholder-count="4">
                        <button onClick="{{b.go}}"
                          style="display: flex; align-items: center; gap: 10px; padding: 9px 12px; border: none; border-bottom: 1px solid #f1f3fa; background: #ffffff; text-align: left">
                          <span style="{{b.icon}}">{{b.glyph}}</span>
                          <span><span
                              style="display: block; font-size: 12px; font-weight: 700; color: #161a33">{{b.label}}</span><span
                              style="display: block; font-size: 11px; color: #8a90ad; margin-top: 1px">{{b.sub}}</span></span>
                        </button>
                      </sc-for>
                    </span>
                  </sc-if>
                </span>
              </div>
              <div
                style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 56px 104px 104px 100px 116px 28px; gap: 8px; padding: 7px 16px; background: #f6f8fc; border-top: 1px solid #eef1f6; border-bottom: 1px solid #eef1f6; font-size: 10px; font-weight: 600; color: #4b5270">
                <span>#</span><span>Product / Description</span><span style="text-align: right">Qty</span><span
                  style="text-align: right">Sell Price</span><span style="text-align: right">Buy Price</span><span
                  style="text-align: right">Margin</span><span style="text-align: center">Stage</span><span></span>
              </div>
              <sc-for list="{{lines}}" as="it" hint-placeholder-count="3">
                <div style="{{it.wrap}}">
                  <div style="{{it.grid}}">
                    <span style="color: #6b7190">{{it.n}}</span>
                    <span style="display: flex; align-items: flex-start; gap: 8px; min-width: 0"><span
                        style="{{it.thumb}}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                          stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <path d="{{it.icon}}"></path>
                        </svg></span><span style="min-width: 0; flex-grow: 1; white-space: normal"><b
                          style="display: block; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{it.name}}</b>
                        <sc-if value="{{it.viewing}}" hint-placeholder-val="{{ true }}"><span
                            style="display: block; font-size: 10.5px; color: #8a90ad; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{it.descr}}</span><span
                            style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 5px"><sc-for
                              list="{{it.chips}}" as="ch" hint-placeholder-count="5"><span
                                style="{{ch.s}}">{{ch.t}}</span></sc-for></span></sc-if>
                        <sc-if value="{{it.editing}}" hint-placeholder-val="{{ false }}"><span
                            style="display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 5px"><sc-for
                              list="{{it.viewChips}}" as="ch" hint-placeholder-count="2"><span
                                style="{{ch.s}}">{{ch.t}}</span></sc-for></span></sc-if>
                      </span></span>
                    <span style="text-align: right"><sc-if value="{{it.viewing}}"
                        hint-placeholder-val="{{ true }}">{{it.qty}}</sc-if><sc-if value="{{it.editing}}"
                        hint-placeholder-val="{{ false }}"><input class="ei" aria-label="Qty" type="number" min="1"
                          value="{{it.eQty}}" onInput="{{it.setEQty}}" style="{{it.inNum}}"></sc-if></span>
                    <span style="text-align: right"><sc-if value="{{it.viewing}}" hint-placeholder-val="{{ true }}"><b
                          style="display: block">{{it.sp}}</b><span
                          style="font-size: 10px; color: #8a90ad">{{it.spT}}</span></sc-if><sc-if value="{{it.editing}}"
                        hint-placeholder-val="{{ false }}"><input class="ei" aria-label="Sell price" type="number"
                          min="0" value="{{it.eRate}}" onInput="{{it.setERate}}" style="{{it.inNum}}"></sc-if></span>
                    <span style="text-align: right"><sc-if value="{{it.viewing}}"
                        hint-placeholder-val="{{ true }}"><span style="display: block">{{it.bp}}</span><span
                          style="font-size: 10px; color: #8a90ad">{{it.bpT}}</span></sc-if><sc-if value="{{it.editing}}"
                        hint-placeholder-val="{{ false }}"><input class="ei" aria-label="Buy price" type="number"
                          min="0" value="{{it.eBp}}" onInput="{{it.setEBp}}" placeholder="—"
                          style="{{it.inNum}}"></sc-if></span>
                    <span style="{{it.marginStyle}}">{{it.margin}}<span
                        style="display: block; font-size: 10px; font-weight: 600; color: #8a90ad">{{it.mp}}</span></span>
                    <span style="text-align: center"><sc-if value="{{it.viewing}}"
                        hint-placeholder-val="{{ true }}"><span
                          style="{{it.stageStyle}}">{{it.stage}}</span></sc-if><sc-if value="{{it.editing}}"
                        hint-placeholder-val="{{ false }}"><select class="ei" aria-label="Sales stage"
                          value="{{it.eStage}}" onChange="{{it.setEStage}}" style="{{it.inSel}}"><sc-for
                            list="{{stageOpts}}" as="o" hint-placeholder-count="5">
                            <option value="{{o}}">{{o}}</option>
                          </sc-for></select></sc-if></span>
                    <span style="display: flex; justify-content: flex-end"><sc-if value="{{it.viewing}}"
                        hint-placeholder-val="{{ true }}"><span
                          style="display: flex; flex-direction: column; gap: 4px"><button aria-label="Edit item"
                            title="Edit" onClick="{{it.startEdit}}"
                            style="width: 24px; height: 24px; padding: 0; border-radius: 6px; display: flex; align-items: center; justify-content: center; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0"><svg
                              width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                              stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path>
                              <path d="M13.5 6.5l4 4"></path>
                            </svg></button><button aria-label="Item description" title="Description"
                            onClick="{{it.openDesc}}" style="{{it.descBtn}}"><svg width="13" height="13"
                              viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                              stroke-linecap="round" stroke-linejoin="round">
                              <path d="M14 3v4a1 1 0 0 0 1 1h4"></path>
                              <path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path>
                              <path d="M9 13h6M9 17h4"></path>
                            </svg></button><button aria-label="Remove item" title="Remove" onClick="{{it.remove}}"
                            style="width: 24px; height: 24px; padding: 0; border-radius: 6px; display: flex; align-items: center; justify-content: center; border: 1px solid #fde2e6; background: #fff5f6; color: #be123c"><svg
                              width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                              stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                              <path d="M4 7h16"></path>
                              <path d="M10 11v6"></path>
                              <path d="M14 11v6"></path>
                              <path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12"></path>
                              <path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3"></path>
                            </svg></button></span></sc-if></span>
                  </div>
                  <sc-if value="{{it.editing}}" hint-placeholder-val="{{ false }}">
                    <div
                      style="display: flex; flex-wrap: wrap; justify-content: flex-end; align-items: center; gap: 8px; padding: 0 52px 10px 64px">
                      <span style="font-size: 10.5px; font-weight: 600; color: #6b7190">Forecast <span
                          style="color: #be123c">*</span></span>
                      <select class="ei" aria-label="Forecast" value="{{it.eFc}}" onChange="{{it.setEFc}}"
                        style="{{it.fcSel}}">
                        <option value="">Select…</option>
                        <option value="Include">Include</option>
                        <option value="Exclude">Exclude</option>
                      </select>
                      <span style="font-size: 10.5px; font-weight: 600; color: #6b7190">Expected date <span
                          style="color: #be123c">*</span></span>
                      <input class="ei" aria-label="Expected date" type="date" value="{{it.eExp}}"
                        onInput="{{it.setEExp}}" style="{{it.expSel}}">
                      <span
                        style="display: flex; align-items: center; gap: 6px; height: 28px; box-sizing: border-box; padding: 0 4px 0 8px; border: 1px solid #ccebe7; border-radius: 7px; background: #f3fbfa"><button
                          aria-label="ORC" title="ORC" onClick="{{it.toggleOrc}}" style="{{it.orcTrack}}"><span
                            style="width: 13px; height: 13px; border-radius: 50%; background: #ffffff; box-shadow: 0 1px 2px rgba(0,0,0,0.2)"></span></button><span
                          style="font-size: 10px; font-weight: 700; color: #0f766e">ORC</span>
                        <sc-if value="{{it.orcOn}}" hint-placeholder-val="{{ true }}"><span
                            style="display: flex; background: #e6f6f4; border-radius: 6px; padding: 1px"><sc-for
                              list="{{it.orcTypes}}" as="o" hint-placeholder-count="2"><button onClick="{{o.go}}"
                                style="{{o.style}}">{{o.label}}</button></sc-for></span><input class="ei"
                            aria-label="ORC value" type="number" min="0" value="{{it.eOrcVal}}"
                            onInput="{{it.setEOrcVal}}"
                            style="width: 62px; height: 24px; padding: 0 6px; text-align: right; font-size: 12px"><span
                            style="font-size: 10px; font-weight: 700; color: #0f766e">{{it.orcCalc}}</span></sc-if></span>
                    </div>
                    <div
                      style="display: flex; align-items: center; gap: 10px; margin: 0 16px 10px 64px; padding-top: 8px; border-top: 1px dashed #e3e7f3; font-size: 11px; color: #6b7190">
                      <span>Amount {{it.amtOld}} → <b style="color: #161a33">{{it.amtNew}}</b> <span
                          style="{{it.diffStyle}}">{{it.diff}}</span></span>
                      <span style="margin-left: auto; display: flex; gap: 6px"><button onClick="{{it.cancelEdit}}"
                          style="height: 28px; padding: 0 12px; border-radius: 7px; border: 1px solid #d5dbec; background: #ffffff; color: #2a3050; font-size: 12px; font-weight: 600">Cancel</button><button
                          onClick="{{it.saveEdit}}"
                          style="height: 28px; padding: 0 14px; border-radius: 7px; border: none; background: #2f4de0; color: #ffffff; font-size: 12px; font-weight: 700">Save</button></span>
                    </div>
                  </sc-if>
                </div>
              </sc-for>
              <sc-if value="{{e3f}}" hint-placeholder-val="{{ false }}">
                <div role="alert"
                  style="margin: 10px 16px 0; padding: 9px 12px; border-radius: 9px; background: #fff1f2; color: #be123c; font-size: 12px; font-weight: 600">
                  ⚠ {{e3fText}}</div>
              </sc-if>
              <sc-if value="{{noLines}}" hint-placeholder-val="{{ false }}">
                <div style="padding: 18px 16px; font-size: 12px; color: #6b7190">No items yet. Use <b
                    style="color: #2f4de0">+ Add Item</b> to pick New items from the item list, or Renewal / Additional
                  / Upgrade from this customer's renewals.</div>
              </sc-if>
              <sc-if value="{{hasLines}}" hint-placeholder-val="{{ true }}">
                <div
                  style="display: flex; justify-content: flex-end; gap: 22px; padding: 10px 16px; font-size: 12px; color: #4b5270">
                  <span>Sell <b style="color: #161a33">{{total}}</b></span><span>Buy <b
                      style="color: #161a33">{{buyTotal}}</b></span><span>Margin <b
                      style="{{mTotStyle}}">{{marginTotal}}</b></span></div>
              </sc-if>
            </section>
          </sc-if>

          <sc-if value="{{s4}}" hint-placeholder-val="{{ false }}">
            <section class="ow-card" aria-labelledby="h4">
              <h2 id="h4" class="ow-h">Team &amp; access</h2>
              <div class="ow-sub">Who owns the deal and who can see it. The panel on the right updates as you change
                these.</div>
              <div
                style="display: grid; grid-template-columns: 120px minmax(0, 1fr); gap: 12px 14px; align-items: center; margin-top: 14px">
                <span style="color: #6b7190">Owner</span>
                <select class="ei" value="{{owner}}" onChange="{{setOwner}}" style="max-width: 320px"><sc-for
                    list="{{owners}}" as="o" hint-placeholder-count="5">
                    <option value="{{o.v}}">{{o.t}}</option>
                  </sc-for></select>
                <span style="color: #6b7190">Reports to</span><span style="color: #2a3050">{{chain}}</span>
                <span style="color: #6b7190">Pre-sales</span>
                <span style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">
                  <sc-if value="{{hasPs}}" hint-placeholder-val="{{ true }}"><span
                      style="display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 4px 0 9px; border-radius: 999px; background: #f1e6fb; color: #7a2fb8; font-size: 11px; font-weight: 700">{{ps}}
                      · read + notes<button onClick="{{clearPs}}" aria-label="Remove pre-sales"
                        style="width: 16px; height: 16px; border-radius: 50%; border: none; background: #ffffff; color: #7a2fb8; padding: 0; font-size: 11px; line-height: 1">×</button></span><span
                      style="font-size: 11px; color: #6b7190">{{psWhy}}</span></sc-if>
                  <sc-if value="{{noPs}}" hint-placeholder-val="{{ false }}"><select value="" onChange="{{pickPs}}"
                      aria-label="Add pre-sales"
                      style="height: 24px; border: 1px dashed #b98ad9; border-radius: 999px; padding: 0 6px; font-size: 11px; font-weight: 700; color: #7a2fb8; background: #ffffff">
                      <option value="">+ Add pre-sales</option>
                      <option value="Chennaiah">Chennaiah</option>
                    </select></sc-if>
                </span>
                <span style="color: #6b7190">Sales team</span>
                <span style="display: flex; align-items: center; gap: 8px"><b>{{owner}}</b><input class="ei"
                    type="number" min="0" max="100" value="{{split}}" onInput="{{setSplit}}"
                    aria-label="Owner share percent" style="width: 64px"><span>%</span><sc-if value="{{hasSplit2}}"
                    hint-placeholder-val="{{ true }}"><span style="color: #6b7190">· {{split2}}</span></sc-if></span>
                <span style="color: #6b7190">Visibility</span>
                <span role="group" aria-label="Visibility"
                  style="display: inline-grid; grid-template-columns: repeat(2, 104px); gap: 3px; padding: 3px; background: #f1f3f9; border-radius: 8px; width: max-content">
                  <button onClick="{{setPrivate}}" aria-pressed="{{privPressed}}" style="{{privBtn}}">Private</button>
                  <button onClick="{{setGlobal}}" aria-pressed="{{globPressed}}" style="{{globBtn}}">Global</button>
                </span>
                <span style="color: #6b7190; align-self: start; padding-top: 4px">Share with</span>
                <span style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px">
                  <sc-if value="{{isGlobal}}" hint-placeholder-val="{{ false }}"><span
                      style="font-size: 11px; color: #6b7190">Everyone can see it (Global)</span></sc-if>
                  <sc-if value="{{isPrivate}}" hint-placeholder-val="{{ true }}">
                    <sc-for list="{{shared}}" as="t" hint-placeholder-count="1"><span
                        style="display: inline-flex; align-items: center; gap: 4px; height: 24px; padding: 0 4px 0 9px; border-radius: 999px; background: #fff1d6; color: #92400e; font-size: 11px; font-weight: 700">{{t.name}}<button
                          onClick="{{t.remove}}" aria-label="Stop sharing with {{t.name}}"
                          style="width: 16px; height: 16px; border-radius: 50%; border: none; background: #ffffff; color: #92400e; padding: 0; font-size: 11px; line-height: 1">×</button></span></sc-for>
                    <select value="" onChange="{{addShare}}" aria-label="Share with a person"
                      style="height: 24px; border: 1px dashed #9aa6c4; border-radius: 999px; padding: 0 6px; font-size: 11px; font-weight: 700; color: #2f4de0; background: #ffffff">
                      <option value="">+ Add person</option><sc-for list="{{shareOpts}}" as="o"
                        hint-placeholder-count="3">
                        <option value="{{o}}">{{o}}</option>
                      </sc-for>
                    </select>
                  </sc-if>
                </span>
              </div>
            </section>
          </sc-if>

          <sc-if value="{{s5}}" hint-placeholder-val="{{ false }}">
            <div style="display: flex; flex-direction: column; gap: 10px">
              <div class="ow-card"
                style="display: flex; align-items: center; gap: 14px; background: linear-gradient(180deg, #f5f7ff 0%, #ffffff 100%)">
                <span
                  style="width: 52px; height: 52px; border-radius: 12px; background: #2f4de0; color: #ffffff; display: flex; align-items: center; justify-content: center; font-family: Syne, sans-serif; font-size: 19px; font-weight: 700; flex-shrink: 0">{{headIni}}</span>
                <div style="flex: 1 1 auto; min-width: 0">
                  <span
                    style="background: #fff4d6; color: #92400e; border-radius: 5px; padding: 1px 7px; font-size: 10px; font-weight: 700">Ready
                    to create</span>
                  <div
                    style="font-family: Syne, sans-serif; font-size: 19px; font-weight: 700; margin-top: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">
                    {{rvSubject}}</div>
                  <div
                    style="display: flex; gap: 10px; margin-top: 3px; font-size: 11.5px; color: #4b5270; white-space: nowrap">
                    <b style="color: #2f4de0">{{cust}}</b><span
                      style="color: #c3c9de">|</span><span>{{rvPrimary}}</span><span
                      style="color: #c3c9de">|</span><span>Owner {{owner}}</span></div>
                </div>
                <div style="text-align: right; flex-shrink: 0">
                  <div style="font-size: 11px; color: #6b7190">Opportunity value</div>
                  <div style="font-family: Syne, sans-serif; font-size: 22px; font-weight: 700">{{total}}</div>
                  <div style="font-size: 11px; color: #6b7190">{{lineCount}} items</div>
                </div>
              </div>

              <div style="display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px">
                <div class="ow-card">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px">
                    <b style="font-size: 13px">Customer &amp; contacts</b><button onClick="{{edit1}}"
                      style="height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px"><svg
                        width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round">
                        <path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path>
                        <path d="M13.5 6.5l4 4"></path>
                      </svg>Edit</button></div>
                  <div style="display: flex; flex-direction: column; gap: 6px">
                    <sc-for list="{{rvContacts}}" as="c" hint-placeholder-count="2">
                      <div
                        style="display: flex; align-items: center; gap: 10px; padding: 7px 9px; border-radius: 9px; background: #f6f8fc">
                        <span
                          style="width: 28px; height: 28px; flex: 0 0 auto; border-radius: 50%; background: #e8edff; color: #2f4de0; display: flex; align-items: center; justify-content: center; font-size: 10px; font-weight: 700">{{c.ini}}</span>
                        <span style="flex: 1 1 auto; min-width: 0"><b
                            style="display: block; font-size: 12px">{{c.name}}</b><span
                            style="display: block; font-size: 11px; color: #6b7190; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{c.sub}}</span></span>
                        <sc-if value="{{c.primary}}" hint-placeholder-val="{{ true }}"><span
                            style="flex-shrink: 0; height: 20px; display: inline-flex; align-items: center; padding: 0 8px; border-radius: 999px; background: #2f4de0; color: #ffffff; font-size: 10px; font-weight: 700">★
                            Primary</span></sc-if>
                      </div>
                    </sc-for>
                  </div>
                  <div
                    style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 10px; font-size: 11px">
                    <span style="color: #6b7190">Customer team</span><sc-for list="{{custTeam}}" as="m"
                      hint-placeholder-count="3"><span
                        style="height: 20px; display: inline-flex; align-items: center; padding: 0 7px; border-radius: 999px; background: #e1f4ef; color: #0b5d52; font-size: 10.5px; font-weight: 700">{{m}}</span></sc-for>
                  </div>
                </div>

                <div class="ow-card">
                  <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px">
                    <b style="font-size: 13px">Team &amp; access</b><button onClick="{{edit4}}"
                      style="height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px"><svg
                        width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        stroke-linecap="round" stroke-linejoin="round">
                        <path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path>
                        <path d="M13.5 6.5l4 4"></path>
                      </svg>Edit</button></div>
                  <div
                    style="display: grid; grid-template-columns: 96px minmax(0, 1fr); gap: 9px 10px; font-size: 12px; align-items: center">
                    <span style="color: #6b7190">Owner</span><span><b>{{owner}}</b> <span style="color: #6b7190">·
                        {{rvSplitOwner}}</span></span>
                    <span style="color: #6b7190">Pre-sales</span><span>{{rvPs}}</span>
                    <span style="color: #6b7190">Reports to</span><span
                      style="color: #2a3050; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{chain}}</span>
                    <span style="color: #6b7190">Visibility</span><span><span
                        style="{{rvVisStyle}}">{{rvVis}}</span></span>
                    <span style="color: #6b7190">Shared with</span><span>{{rvShared}}</span>
                    <span style="color: #6b7190">Can see</span><span><b>{{seeCount}}</b></span>
                  </div>
                </div>
              </div>

              <div class="ow-card">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px"><b
                    style="font-size: 13px">Notes</b><button onClick="{{edit2}}"
                    style="height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px"><svg
                      width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                      stroke-linecap="round" stroke-linejoin="round">
                      <path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path>
                      <path d="M13.5 6.5l4 4"></path>
                    </svg>Edit</button></div>
                <div style="{{rvNotesStyle}}">{{rvNotes}}</div>
              </div>

              <div style="background: #ffffff; border: 1px solid #e6e9f2; border-radius: 12px; overflow: hidden">
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px 16px"><b
                    style="font-size: 13px">Opportunity Items <span
                      style="color: #8a90ad; font-weight: 500">({{lineCount}})</span></b><button onClick="{{edit3}}"
                    style="height: 26px; padding: 0 10px; border-radius: 7px; border: 1px solid #dfe5fb; background: #f3f5ff; color: #2f4de0; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; gap: 5px"><svg
                      width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                      stroke-linecap="round" stroke-linejoin="round">
                      <path d="M4 20h4l10.5 -10.5a2.8 2.8 0 0 0 -4 -4l-10.5 10.5v4"></path>
                      <path d="M13.5 6.5l4 4"></path>
                    </svg>Edit</button></div>
                <sc-if value="{{hasLines}}" hint-placeholder-val="{{ true }}">
                  <div
                    style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 60px 100px 100px 110px; gap: 8px; padding: 7px 16px; background: #f6f8fc; border-top: 1px solid #eef1f6; border-bottom: 1px solid #eef1f6; font-size: 10px; font-weight: 600; color: #4b5270">
                    <span>#</span><span>Product / Description</span><span style="text-align: right">Qty</span><span
                      style="text-align: right">Sell Price</span><span style="text-align: right">Amount</span><span
                      style="text-align: center">Stage</span></div>
                  <sc-for list="{{lines}}" as="it" hint-placeholder-count="2">
                    <div
                      style="display: grid; grid-template-columns: 16px minmax(0, 1fr) 60px 100px 100px 110px; gap: 8px; align-items: center; padding: 8px 16px; border-bottom: 1px solid #f1f3f8">
                      <span style="color: #6b7190">{{it.n}}</span>
                      <span style="display: flex; align-items: center; gap: 8px; min-width: 0"><span
                          style="{{it.thumb}}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none"
                            stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                            <path d="{{it.icon}}"></path>
                          </svg></span><span style="min-width: 0"><b
                            style="display: block; font-size: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{it.name}}</b><span
                            style="display: flex; align-items: center; gap: 5px; margin-top: 2px"><span
                              style="{{it.typeStyle}}">{{it.type}}</span><span style="{{it.brandChip}}"><span
                                style="{{it.brandDot}}"></span>{{it.brand}}</span></span><span
                            style="display: block; margin-top: 3px; font-size: 11px; color: #6b7190; white-space: normal">{{it.longOrShort}}</span></span></span>
                      <span style="text-align: right">{{it.qty}}</span>
                      <span style="text-align: right">{{it.rateText}}</span>
                      <b style="text-align: right">{{it.amtText}}</b>
                      <span style="text-align: center"><span style="{{it.stagePill}}">{{it.stage}}</span></span>
                    </div>
                  </sc-for>
                  <div
                    style="display: flex; justify-content: flex-end; gap: 22px; padding: 10px 16px; font-size: 12px; color: #4b5270">
                    <span>Sell <b style="color: #161a33">{{total}}</b></span><span>Buy <b
                        style="color: #161a33">{{buyTotal}}</b></span><span>Margin <b
                        style="{{mTotStyle}}">{{marginTotal}}</b></span></div>
                </sc-if>
                <sc-if value="{{noLines}}" hint-placeholder-val="{{ false }}">
                  <div
                    style="margin: 0 16px 14px; padding: 10px 12px; border-radius: 9px; background: #fff7e6; color: #92400e; font-size: 12px; font-weight: 600">
                    No items yet. You can still create it and add items from the opportunity.</div>
                </sc-if>
              </div>
            </div>
          </sc-if>

          <div class="ow-card"
            style="display: flex; align-items: center; gap: 10px; padding: 10px 14px; position: sticky; bottom: 12px">
            <button onClick="{{back}}" style="{{backStyle}}">‹ Back</button>
            <span style="flex: 1 1 auto; font-size: 11px; color: #6b7190">{{footHint}}</span>
            <a href="OppListAccess.dc.html"
              style="height: 34px; padding: 0 14px; border-radius: 8px; border: 1px solid #dfe3f0; background: #ffffff; color: #161a33; font-size: 12px; font-weight: 600; display: inline-flex; align-items: center; text-decoration: none">Cancel</a>
            <button onClick="{{next}}"
              style="height: 34px; padding: 0 18px; border-radius: 8px; border: none; background: #2f4de0; color: #ffffff; font-size: 12px; font-weight: 700">{{nextLabel}}</button>
          </div>
        </div>

        <aside aria-label="Who will see this deal"
          style="position: sticky; top: 12px; display: flex; flex-direction: column; gap: 10px">
          <div class="ow-card">
            <div style="display: flex; justify-content: space-between; align-items: baseline"><b
                style="font-size: 13px">Who will see this deal</b><span
                style="font-size: 11px; color: #6b7190">{{seeCount}}</span></div>
            <div style="display: flex; flex-direction: column; gap: 5px; margin-top: 10px">
              <sc-for list="{{see}}" as="p" hint-placeholder-count="6">
                <div
                  style="display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 8px; background: #f6f8fc">
                  <span
                    style="width: 22px; height: 22px; flex: 0 0 auto; border-radius: 50%; background: #e8edff; color: #2f4de0; font-size: 9px; font-weight: 700; display: flex; align-items: center; justify-content: center">{{p.ini}}</span>
                  <span
                    style="flex: 1 1 auto; min-width: 0; font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{p.name}}</span>
                  <span style="{{p.tag}}">{{p.why}}</span>
                </div>
              </sc-for>
            </div>
            <div style="margin-top: 8px; font-size: 11px; color: #6b7190">{{seeFoot}}</div>
          </div>
          <div class="ow-card" style="display: flex; flex-direction: column; gap: 7px">
            <b style="font-size: 13px">Summary</b>
            <sc-for list="{{summary}}" as="s" hint-placeholder-count="6">
              <div style="display: flex; justify-content: space-between; gap: 10px"><span
                  style="color: #6b7190">{{s.k}}</span><span style="font-weight: 600; text-align: right">{{s.v}}</span>
              </div>
            </sc-for>
          </div>
        </aside>
      </div>
      <sc-if value="{{addC}}" hint-placeholder-val="{{ false }}">
        <div
          style="position: absolute; inset: 0; background: rgba(22,26,51,0.42); z-index: 60; display: flex; justify-content: center; align-items: flex-start; padding-top: 150px">
          <div role="dialog" aria-label="Add contact"
            style="width: 600px; background: #ffffff; border-radius: 16px; box-shadow: 0 24px 60px rgba(22,26,51,0.28); overflow: hidden">
            <div
              style="display: flex; align-items: center; gap: 14px; padding: 18px 22px; border-bottom: 1px solid #eef1f6">
              <span
                style="width: 46px; height: 46px; flex: 0 0 auto; border-radius: 50%; background: #2f4de0; color: #ffffff; display: flex; align-items: center; justify-content: center; font-family: Syne, sans-serif; font-size: 16px; font-weight: 700">{{ncIni}}</span>
              <div style="flex: 1 1 auto; min-width: 0">
                <div
                  style="font-family: Syne, sans-serif; font-size: 17px; font-weight: 700; color: #161a33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">
                  {{ncTitle}}</div>
                <div
                  style="font-size: 12px; color: #6b7190; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">
                  {{ncSub}}</div>
              </div>
              <button aria-label="Close" onClick="{{closeAddContact}}"
                style="width: 32px; height: 32px; border: none; border-radius: 8px; background: #f4f6fb; color: #6b7190; font-size: 18px; padding: 0">×</button>
            </div>

            <div style="padding: 16px 22px 6px; display: flex; flex-direction: column; gap: 16px">
              <div>
                <div
                  style="font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; color: #8a90ad; margin-bottom: 8px">
                  NAME</div>
                <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">
                  <label
                    style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050"><span>First
                      name <span style="color: #be123c">*</span></span><input class="ei" type="text" value="{{ncF}}"
                      onInput="{{setNcF}}" placeholder="e.g. Ravi" style="{{ncFStyle}}"></label>
                  <label
                    style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050"><span>Last
                      name</span><input class="ei" type="text" value="{{ncL}}" onInput="{{setNcL}}"
                      placeholder="e.g. Teja" style="height: 38px; font-size: 13px"></label>
                </div>
              </div>

              <div>
                <div
                  style="font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; color: #8a90ad; margin-bottom: 8px">
                  ROLE</div>
                <label
                  style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050"><span>Designation</span><input
                    class="ei" type="text" value="{{ncD}}" onInput="{{setNcD}}" placeholder="Type or pick below"
                    style="height: 38px; font-size: 13px"></label>
                <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px"><sc-for list="{{ncDesChips}}"
                    as="d" hint-placeholder-count="6"><button onClick="{{d.go}}" aria-pressed="{{d.pressed}}"
                      style="{{d.style}}">{{d.t}}</button></sc-for></div>
              </div>

              <div>
                <div
                  style="font-size: 10.5px; font-weight: 700; letter-spacing: 0.06em; color: #8a90ad; margin-bottom: 8px">
                  CONTACT DETAILS</div>
                <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px">
                  <label
                    style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050"><span>Mobile
                      no <span style="color: #be123c">*</span></span>
                    <span style="{{ncMWrap}}"><span
                        style="padding: 0 10px; height: 100%; display: flex; align-items: center; background: #f4f6fb; border-right: 1px solid #dfe3f0; font-size: 13px; font-weight: 600; color: #4b5270">+91</span><input
                        type="tel" value="{{ncM}}" onInput="{{setNcM}}" placeholder="98490 12345"
                        aria-label="Mobile number"
                        style="flex: 1 1 auto; min-width: 0; border: none; outline: none; background: transparent; padding: 0 10px; font-size: 13px; color: #161a33"></span></label>
                  <label
                    style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #2a3050"><span>Email
                      id</span>
                    <span style="{{ncEWrap}}"><svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                        stroke="#8a90ad" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
                        style="margin-left: 10px; flex: 0 0 auto">
                        <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                        <path d="M3 7l9 6l9 -6"></path>
                      </svg><input type="email" value="{{ncE}}" onInput="{{setNcE}}" placeholder="name@company.com"
                        aria-label="Email id"
                        style="flex: 1 1 auto; min-width: 0; border: none; outline: none; background: transparent; padding: 0 10px; font-size: 13px; color: #161a33"></span></label>
                </div>
              </div>

              <div
                style="display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; background: #f5f7ff; border: 1px solid #e3e8ff">
                <button onClick="{{toggleNcPrimary}}" aria-pressed="{{ncPrimaryPressed}}" aria-label="Primary contact"
                  style="{{ncSwitch}}"><span style="{{ncKnob}}"></span></button>
                <span style="flex: 1 1 auto"><b style="display: block; font-size: 13px; color: #161a33">Primary
                    contact</b><span
                    style="display: block; font-size: 11.5px; color: #6b7190; margin-top: 1px">{{ncPrimaryHint}}</span></span>
              </div>

              <sc-if value="{{ncHasErr}}" hint-placeholder-val="{{ false }}">
                <div role="alert"
                  style="display: flex; align-items: center; gap: 8px; padding: 9px 12px; border-radius: 10px; background: #fff1f2; color: #be123c; font-size: 12px; font-weight: 600">
                  ⚠ {{ncErr}}</div>
              </sc-if>
            </div>

            <div
              style="display: flex; align-items: center; gap: 10px; padding: 14px 22px; margin-top: 10px; border-top: 1px solid #eef1f6; background: #fbfcff">
              <span style="flex: 1 1 auto"></span>
              <button onClick="{{closeAddContact}}"
                style="white-space: nowrap; flex: 0 0 auto; height: 38px; padding: 0 16px; border-radius: 9px; border: 1px solid #dfe3f0; background: #ffffff; color: #2a3050; font-size: 13px; font-weight: 600">Cancel</button>
              <button onClick="{{saveContactMore}}"
                style="white-space: nowrap; flex: 0 0 auto; height: 38px; padding: 0 14px; border-radius: 9px; border: 1px solid #c7d2fe; background: #eef2ff; color: #2f4de0; font-size: 13px; font-weight: 700">Save
                &amp; add another</button>
              <button onClick="{{saveContact}}"
                style="white-space: nowrap; flex: 0 0 auto; height: 38px; padding: 0 18px; border-radius: 9px; border: none; background: #2f4de0; color: #ffffff; font-size: 13px; font-weight: 700">Save
                contact</button>
            </div>
          </div>
        </div>
      </sc-if>
      <sc-if value="{{dOpen}}" hint-placeholder-val="{{ false }}">
        <div
          style="position: absolute; inset: 0; background: rgba(22,26,51,0.38); z-index: 60; display: flex; justify-content: center; align-items: flex-start; padding-top: 150px">
          <div role="dialog" aria-label="Item description"
            style="width: 660px; background: #ffffff; border-radius: 16px; box-shadow: 0 24px 60px rgba(22,26,51,0.25); overflow: hidden">
            <div
              style="display: flex; align-items: flex-start; gap: 12px; padding: 18px 22px; background: #f0fdf4; border-bottom: 1px solid #dcfce7">
              <span
                style="width: 38px; height: 38px; border-radius: 10px; background: #ffffff; color: #16a34a; display: flex; align-items: center; justify-content: center; flex-shrink: 0"><svg
                  width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                  stroke-linecap="round">
                  <path d="M14 3v4a1 1 0 0 0 1 1h4"></path>
                  <path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z"></path>
                  <path d="M9 13h6"></path>
                  <path d="M9 17h4"></path>
                </svg></span>
              <div style="flex-grow: 1; min-width: 0">
                <div style="font-family: Syne, sans-serif; font-size: 17px; font-weight: 700; color: #15803d">Item
                  description</div>
                <div
                  style="font-size: 13px; color: #2a3050; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">
                  <b>{{dItem.name}}</b></div>
                <div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; font-size: 12px"><span
                    style="{{dItem.typeChip}}">{{dItem.type}}</span><span style="{{dItem.brandChip}}"><span
                      style="{{dItem.brandDot}}"></span>{{dItem.brand}}</span><span
                    style="background: #ffffff; color: #4b5270; border-radius: 6px; padding: 2px 8px; font-weight: 600">Qty
                    {{dItem.qty}} · {{dItem.rate}}</span></div>
              </div>
              <button aria-label="Close" onClick="{{closeDesc}}"
                style="width: 32px; height: 32px; border: none; border-radius: 8px; background: transparent; color: #8a90ad; font-size: 20px; padding: 0">×</button>
            </div>
            <div style="padding: 18px 22px">
              <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.6px; color: #8a90ad; margin-bottom: 8px">
                DESCRIPTION <span style="font-weight: 500; letter-spacing: 0">· carried to the quotation, SO and
                  invoice</span></div>
              <div
                style="border: 1px solid #bbf7d0; border-radius: 10px; overflow: hidden; box-shadow: 0 0 0 3px rgba(22,163,74,0.08)">
                <div
                  style="display: flex; align-items: center; gap: 2px; padding: 4px 6px; border-bottom: 1px solid #eef1fb; background: #fbfcff">
                  <button aria-label="Bold"
                    style="width: 30px; height: 28px; border: none; border-radius: 6px; background: transparent; color: #4b5270; display: flex; align-items: center; justify-content: center; padding: 0"><b
                      style="font-size: 14px">B</b></button><button aria-label="Italic"
                    style="width: 30px; height: 28px; border: none; border-radius: 6px; background: transparent; color: #4b5270; display: flex; align-items: center; justify-content: center; padding: 0"><i
                      style="font-size: 14px; font-weight: 600">I</i></button><button aria-label="Underline"
                    style="width: 30px; height: 28px; border: none; border-radius: 6px; background: transparent; color: #4b5270; display: flex; align-items: center; justify-content: center; padding: 0"><u
                      style="font-size: 14px; font-weight: 600">U</u></button><span
                    style="width: 1px; height: 18px; background: #dde2f3; margin: 0 4px"></span>
                  <button aria-label="Bullet list"
                    style="width: 30px; height: 28px; border: none; border-radius: 6px; background: transparent; color: #4b5270; display: flex; align-items: center; justify-content: center; padding: 0"><svg
                      width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                      stroke-linecap="round" stroke-linejoin="round">
                      <path d="M9 6h11M9 12h11M9 18h11M5 6v.01M5 12v.01M5 18v.01"></path>
                    </svg></button><button aria-label="Numbered list"
                    style="width: 30px; height: 28px; border: none; border-radius: 6px; background: transparent; color: #4b5270; display: flex; align-items: center; justify-content: center; padding: 0"><svg
                      width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                      stroke-linecap="round" stroke-linejoin="round">
                      <path d="M11 6h9M11 12h9M12 18h8M4 16a2 2 0 1 1 4 0c0 .6-.5 1-1 1.5l-3 2.5h4M6 10v-6l-2 2"></path>
                    </svg></button>
                  <span style="margin-left: auto; font-size: 11px; color: #9aa1bd">{{dCount}} characters</span>
                </div>
                <textarea aria-label="Item description" onInput="{{setDText}}"
                  style="display: block; width: 100%; box-sizing: border-box; height: 160px; border: none; padding: 12px 14px; font-size: 14px; line-height: 1.6; color: #161a33; resize: none; outline: none">{{dText}}</textarea>
              </div>
              <button onClick="{{resetDesc}}"
                style="margin-top: 10px; border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 12px; font-weight: 700">Reset
                to item master description</button>
            </div>
            <div
              style="display: flex; justify-content: flex-end; gap: 10px; padding: 14px 22px; border-top: 1px solid #eef1fb; background: #fbfcff">
              <button onClick="{{closeDesc}}"
                style="height: 40px; padding: 0 16px; border-radius: 10px; border: 1px solid #cfd5ec; background: #ffffff; color: #2a3050; font-size: 14px; font-weight: 600">Cancel</button>
              <button onClick="{{saveDesc}}"
                style="height: 40px; padding: 0 18px; border-radius: 10px; border: none; background: #16a34a; color: #ffffff; font-size: 14px; font-weight: 600">Save
                description</button>
            </div>
          </div>
        </div>
      </sc-if>
      <sc-if value="{{adding}}" hint-placeholder-val="{{ false }}">
        <div
          style="position: absolute; inset: 0; background: rgba(22,26,51,0.38); z-index: 60; display: flex; justify-content: center; align-items: flex-start; padding-top: 140px">
          <div role="dialog" aria-label="{{addTitle}}"
            style="width: 860px; background: #ffffff; border-radius: 16px; box-shadow: 0 24px 60px rgba(22,26,51,0.25); overflow: hidden">
            <div style="{{popHead}}">
              <span style="{{addIcon}}; background: #ffffff">{{addGlyph}}</span>
              <div style="flex-grow: 1">
                <div style="{{popTitle}}">{{addTitle}}</div>
                <div style="font-size: 13px; color: #5b6180; margin-top: 2px">{{addHelp}}</div>
              </div>
              <button aria-label="Close" onClick="{{cancelPick}}"
                style="width: 32px; height: 32px; border: none; border-radius: 8px; background: transparent; color: #8a90ad; font-size: 20px; padding: 0">×</button>
            </div>
            <div style="padding: 16px 22px; min-height: 300px">
              <div
                style="display: grid; grid-template-columns: minmax(0, 2fr) 1fr 1fr 1fr; gap: 10px; align-items: end; margin-bottom: 12px">
                <label
                  style="display: flex; flex-direction: column; gap: 5px; font-size: 11px; font-weight: 700; letter-spacing: 0.4px; color: #6b7190">SEARCH
                  <span
                    style="display: flex; align-items: center; gap: 8px; height: 38px; box-sizing: border-box; border: 1px solid #dde2f3; border-radius: 9px; padding: 0 10px; background: #ffffff"><svg
                      width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#8a90ad" stroke-width="2"
                      stroke-linecap="round">
                      <circle cx="10" cy="10" r="7"></circle>
                      <path d="M21 21l-6 -6"></path>
                    </svg><input aria-label="Search by item code or name" value="{{pickQ}}" onInput="{{setPickQ}}"
                      placeholder="Item code, name or serial"
                      style="border: none; outline: none; background: transparent; font-size: 13px; font-weight: 500; color: #161a33; width: 100%"></span></label>
                <sc-for list="{{filters}}" as="f" hint-placeholder-count="3">
                  <label
                    style="display: flex; flex-direction: column; gap: 5px; font-size: 11px; font-weight: 700; letter-spacing: 0.4px; color: #6b7190">{{f.label}}
                    <select value="{{f.value}}" onChange="{{f.set}}" style="{{f.style}}"><sc-for list="{{f.opts}}"
                        as="o" hint-placeholder-count="4">
                        <option value="{{o}}">{{o}}</option>
                      </sc-for></select></label>
                </sc-for>
              </div>
              <div
                style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 12px; color: #5b6180">
                <span>{{resultText}}</span><button onClick="{{resetFilters}}"
                  style="border: none; background: transparent; padding: 0; color: #2f4de0; font-size: 12px; font-weight: 700">Reset
                  filters</button></div>
              <sc-if value="{{addNew}}" hint-placeholder-val="{{ true }}">
                <div
                  style="border: 1px solid #dde2f3; border-radius: 10px; overflow: hidden; max-height: 330px; overflow-y: auto">
                  <div style="{{thStyle}}; grid-template-columns: 22px minmax(0, 2.4fr) 1.1fr 1.1fr 0.8fr 1fr">
                    <span></span><span>ITEM</span><span>ITEM GROUP</span><span>BRAND</span><span>TENURE</span><span
                      style="text-align: right">PRICE</span></div>
                  <sc-for list="{{newRows}}" as="c" hint-placeholder-count="6">
                    <button onClick="{{c.toggle}}" style="{{c.row}}">
                      <span style="{{c.box}}">{{c.mark}}</span>
                      <span style="min-width: 0; text-align: left"><b
                          style="display: block; font-size: 13px; color: #161a33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{c.name}}</b><span
                          style="display: block; font-family: ui-monospace, monospace; font-size: 11px; color: #6b7190">{{c.code}}</span></span>
                      <span style="text-align: left; font-size: 12px; color: #2a3050">{{c.group}}</span>
                      <span style="text-align: left"><span style="{{c.brandChip}}"><span
                            style="{{c.brandDot}}"></span>{{c.brand}}</span></span>
                      <span style="text-align: left"><span style="{{c.tenureStyle}}">{{c.tenure}}</span></span>
                      <b style="text-align: right; font-size: 13px; color: #1d2b86">{{c.rateText}}</b>
                    </button>
                  </sc-for>
                  <sc-if value="{{newEmpty}}" hint-placeholder-val="{{ false }}">
                    <div style="padding: 20px; text-align: center; font-size: 13px; color: #8a90ad">No items match these
                      filters.</div>
                  </sc-if>
                </div>
              </sc-if>
              <sc-if value="{{addFromRenewal}}" hint-placeholder-val="{{ false }}">
                <div style="border: 1px solid #dde2f3; border-radius: 10px; background: #ffffff; overflow: hidden">
                  <div style="{{thStyle}}; grid-template-columns: 22px minmax(0, 2.2fr) 1fr 1.3fr 1fr 1fr">
                    <span></span><span>ITEM FROM RENEWAL LIST</span><span>BRAND</span><span>SERIAL /
                      CONTRACT</span><span>END DATE</span><span style="text-align: right">LAST VALUE</span></div>
                  <sc-for list="{{renewals}}" as="r" hint-placeholder-count="3">
                    <button onClick="{{r.toggle}}" style="{{r.row}}">
                      <span style="{{r.box}}">{{r.mark}}</span>
                      <span style="min-width: 0; text-align: left"><b
                          style="display: block; font-size: 13px; color: #161a33; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">{{r.name}}</b>
                        <span
                          style="display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 4px; font-size: 11px"><span
                            style="display: inline-flex; align-items: center; gap: 4px; background: #f5f3ff; color: #6d28d9; border: 1px solid #ddd6fe; border-radius: 6px; padding: 1px 7px; font-weight: 700">↻
                            {{r.id}}</span><span
                            style="background: #f1f3f9; color: #4b5270; border-radius: 6px; padding: 1px 7px; font-weight: 600">{{r.qtyText}}</span><span
                            style="background: #f1f3f9; color: #4b5270; border-radius: 6px; padding: 1px 7px; font-weight: 600">{{r.tenure}}</span></span></span>
                      <span style="text-align: left"><span style="{{r.brandChip}}"><span
                            style="{{r.brandDot}}"></span>{{r.brand}}</span></span>
                      <span
                        style="font-family: ui-monospace, monospace; font-size: 12px; color: #2a3050; text-align: left">{{r.serial}}</span>
                      <span style="text-align: left"><span style="{{r.endPill}}">Ends {{r.exp}}</span><span
                          style="{{r.daysStyle}}">{{r.days}}</span></span>
                      <b style="text-align: right; font-size: 13px; color: #161a33">{{r.valueText}}</b>
                    </button>
                  </sc-for>
                </div>
                <sc-if value="{{renEmpty}}" hint-placeholder-val="{{ false }}">
                  <div style="padding: 16px; text-align: center; font-size: 13px; color: #8a90ad">{{renEmptyText}}</div>
                </sc-if>
              </sc-if>
            </div>
            <div
              style="display: flex; justify-content: space-between; align-items: center; padding: 14px 22px; border-top: 1px solid #eef1fb; background: #fbfcff">
              <span style="font-size: 13px; color: #5b6180">{{pickedText}}</span>
              <span style="display: flex; gap: 10px">
                <button onClick="{{cancelPick}}"
                  style="height: 40px; padding: 0 16px; border-radius: 10px; border: 1px solid #cfd5ec; background: #ffffff; color: #2a3050; font-size: 14px; font-weight: 600">Cancel</button>
                <button onClick="{{addPicked}}" style="{{addBtnStyle}}">{{addBtnText}}</button>
              </span>
            </div>
          </div>
        </div>
      </sc-if>
    </div>
  </x-dc>
  <script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":1440,"height":1180}}'>
class Component extends DCLogic {
  constructor(props) {
    super(props);
    this.state = Object.assign(this.blank(), { seq: 1541 });
  }
  blank() {
    return { step: 1, max: 1, tried: {}, cq: '', newCustMsg: false, cust: '', cts: [], primary: '', ctOpen: false, ctQ: '', addC: false, nc: { f: '', l: '', d: '', m: '', e: '', p: false }, ncTried: false, extraContacts: {},
      title: '', brands: [], otype: 'New business', source: 'Existing customer', stage: 'Qualification', prob: '20', close: '', reqDate: '', forecast: 'Pipeline', note: '',
      lines: [], addMenu: false, adding: false, addMode: 'New', picked: {}, pickQ: '', fGroup: 'All', fBrand: 'All', fTenure: 'All', cOpen: false,
      owner: 'Niveditha', ps: '', psAuto: false, split: '100', vis: 'Private', shared: [], done: null };
  }
  renderVals() {
    const S = this.state;
    const TEAMC = ['Chennaiah', 'Geetha Pudi', 'Niveditha'];
    const CL = [
      ['Lakeview Hospitals', 'Hyderabad', 'Chennaiah', 2021, 14, [['Dr. Srinivas Rao', 'IT Head'], ['Suresh Kumar', 'Admin Manager'], ['Anitha Reddy', 'Procurement'], ['Rahul Varma', 'Network Engineer'], ['Kavya Sharma', 'Accounts'], ['Mohan Das', 'CFO'], ['Priya Nair', 'System Admin'], ['Vikram Singh', 'Security Lead'], ['Lalitha Devi', 'Purchase Officer'], ['Arjun Patel', 'IT Executive'], ['Sneha Kulkarni', 'Front Office'], ['Dr. Ramesh Babu', 'Medical Director']]],
      ['Sunrise Pharma', 'Hyderabad', 'Chennaiah', 2022, 6, [['Meena', 'CIO']]],
      ['Pearl City Bank', 'Hyderabad', 'Chennaiah', 2019, 9, [['Ramesh', 'CISO']]],
      ['Greenpark Hotels', 'Hyderabad', 'Geetha Pudi', 2022, 4, [['Anil', 'IT Manager']]],
      ['Orchid Schools', 'Secunderabad', 'Geetha Pudi', 2024, 2, [['Principal office', 'Admin']]],
      ['Blue Lotus Hotels', 'Vijayawada', 'Kavitha Pindi', 2023, 3, [['Farhan', 'IT']]],
      ['Lakshmi Textiles', 'Guntur', 'Kavitha Pindi', 2020, 11, [['Prasad', 'Owner']]],
      ['Lakeside Residency', 'Hyderabad', 'Abisheck', 2025, 1, [['Front office', 'Admin']]],
      ['Lakshya Logistics', 'Warangal', 'Harsha V', 2021, 5, [['Kiran', 'IT Lead']]],
      ['Laxmi Steel Industries', 'Visakhapatnam', 'User A', 2018, 22, [['Venkat', 'GM IT']]],
      ['Lala Hospitals', 'Nellore', 'Harsha V', 2023, 2, [['Dr. Shah', 'Director']]],
      ['Sunshine Diagnostics', 'Hyderabad', 'Abisheck', 2024, 3, [['Ravi', 'IT']]],
      ['Sundaram Motors', 'Chennai', 'Geetha Pudi', 2019, 17, [['Karthik', 'CIO']]],
      ['Sunrise Schools', 'Karimnagar', 'User A', 2022, 4, [['Office', 'Admin']]],
      ['Pearl Agro Foods', 'Kurnool', 'Kavitha Pindi', 2021, 6, [['Mahesh', 'Finance']]],
      ['Green Valley Resorts', 'Araku', 'Harsha V', 2024, 1, [['Manager', 'Ops']]],
      ['Greenfield Infra', 'Hyderabad', 'Niveditha', 2023, 5, [['Sravan', 'IT Head']]],
      ['Orbit Pharma', 'Hyderabad', 'Abisheck', 2020, 8, [['Deepa', 'IT']]],
      ['Bluestar Retail', 'Hyderabad', 'User A', 2022, 7, [['Naveen', 'IT']]]
    ];
    const CUST = {};
    CL.forEach(([n, city, owner, since, orders, cl], i) => { const slug = n.toLowerCase().replace(/[^a-z]/g, '').slice(0, 10); const contacts = cl.map(([nm, des], k) => ({ id: n + ':' + k, name: nm, des, mob: '98' + String(48 + i).padStart(2, '0') + String(100000 + k * 7919 + i * 31).slice(-6), email: nm.toLowerCase().replace(/^dr\. /, '').split(' ')[0] + '@' + slug + '.in' })); CUST[n] = { city, owner, since, orders, contacts, team: owner === 'Chennaiah' ? TEAMC : [owner], gst: '36AAB' + (1000 + i * 37) + 'C1Z' + (i % 9) }; });
    const RECENT = ['Lakeview Hospitals', 'Greenpark Hotels', 'Sunrise Pharma', 'Pearl City Bank', 'Blue Lotus Hotels'];
    const CAT = [
      { code: 'FG-200F', name: 'Fortinet FortiGate 200F', brand: 'Fortinet', group: 'Firewall', tenure: 'Perpetual', rate: 476000, desc: 'NGFW appliance, 18 x GE RJ45' },
      { code: 'FG-400F', name: 'Fortinet FortiGate 400F', brand: 'Fortinet', group: 'Firewall', tenure: 'Perpetual', rate: 812000, desc: 'NGFW appliance, 16 x GE RJ45, 8 x 10GE SFP+' },
      { code: 'FC-FG200F-UTP-1Y', name: 'FortiGate 200F UTP bundle, 1 yr', brand: 'Fortinet', group: 'Subscriptions', tenure: '1 year', rate: 86000, desc: 'Unified threat protection + FortiCare' },
      { code: 'FC-FG200F-UTP-3Y', name: 'FortiGate 200F UTP bundle, 3 yr', brand: 'Fortinet', group: 'Subscriptions', tenure: '3 years', rate: 210000, desc: 'Unified threat protection + FortiCare' },
      { code: 'C9200L-24P-4G', name: 'Catalyst 9200L 24-port PoE+', brand: 'Cisco', group: 'Switching', tenure: 'Perpetual', rate: 142000, desc: '24 x GE PoE+, 4 x 1G uplinks' },
      { code: 'PA-440', name: 'PA-440 next-gen firewall', brand: 'Palo Alto', group: 'Firewall', tenure: 'Perpetual', rate: 168000, desc: '8 x GE, 2.4 Gbps firewall' },
      { code: 'M365-BP-M', name: 'Microsoft 365 Business Premium', brand: 'Microsoft', group: 'Cloud services', tenure: 'Monthly', rate: 1800, desc: 'Per user per month' },
      { code: 'SOPH-IX-ADV-1Y', name: 'Sophos Intercept X Advanced', brand: 'Sophos', group: 'Subscriptions', tenure: '1 year', rate: 2100, desc: 'Per seat, endpoint protection' },
      { code: 'XGS-2100', name: 'Sophos XGS 2100 firewall', brand: 'Sophos', group: 'Firewall', tenure: 'Perpetual', rate: 210000, desc: 'Desktop firewall, 8 x GE' },
      { code: 'SFP-10G-SR', name: '10GE SFP+ SR transceiver', brand: 'Fortinet', group: 'Accessories', tenure: 'Perpetual', rate: 9800, desc: 'Short range, multimode' }
    ];
    const RENS = {
      'Lakeview Hospitals': [
        { id: 'RNL-00311', name: 'FortiGate 100F UTP bundle, 1 yr', brand: 'Fortinet', group: 'Subscriptions', tenure: '1 year', serial: 'FG100FTK21009981', qty: 2, unit: 'units', exp: '2026-12-31', value: 172000 },
        { id: 'RNL-00312', name: 'Sophos Intercept X Advanced, 1 yr', brand: 'Sophos', group: 'Subscriptions', tenure: '1 year', serial: 'SOPH-LIC-88120', qty: 250, unit: 'seats', exp: '2027-01-15', value: 525000 }
      ],
      'Sunrise Pharma': [{ id: 'RNL-00290', name: 'FortiCare 24x7 for FortiGate 60F, 1 yr', brand: 'Fortinet', group: 'Support', tenure: '1 year', serial: 'FGT60FTK2200417', qty: 3, unit: 'units', exp: '2026-11-20', value: 96000 }],
      'Pearl City Bank': [{ id: 'RNL-00270', name: 'FortiAnalyzer VM license, 1 yr', brand: 'Fortinet', group: 'Subscriptions', tenure: '1 year', serial: 'FAZ-VM0000102231', qty: 1, unit: 'license', exp: '2027-02-28', value: 118000 }],
      'Greenpark Hotels': [
        { id: 'RNL-00198', name: 'FortiCare 24x7 for FortiGate 100F, 1 yr', brand: 'Fortinet', group: 'Support', tenure: '1 year', serial: 'FG100FTK21004512', qty: 1, unit: 'unit', exp: '2026-11-30', value: 112000 },
        { id: 'RNL-00211', name: 'Microsoft 365 Business Premium', brand: 'Microsoft', group: 'Cloud services', tenure: 'Monthly', serial: 'Tenant greenparkhotels', qty: 40, unit: 'users', exp: '2026-12-31', value: 216000 }
      ],
      'Blue Lotus Hotels': [{ id: 'RNL-00301', name: 'Microsoft 365 Business Premium', brand: 'Microsoft', group: 'Cloud services', tenure: 'Monthly', serial: 'Tenant bluelotus', qty: 40, unit: 'users', exp: '2027-03-31', value: 234000 }]
    };
    const CHAIN = { 'Niveditha': ['Chennaiah', 'Srikanth Mandala', 'Aravind'], 'Geetha Pudi': ['Srikanth Mandala', 'Aravind'], 'Abisheck': ['Geetha Pudi', 'Srikanth Mandala', 'Aravind'], 'User A': ['Geetha Pudi', 'Srikanth Mandala', 'Aravind'], 'Kavitha Pindi': ['Srikanth Mandala', 'Aravind'], 'Harsha V': ['Kavitha Pindi', 'Srikanth Mandala', 'Aravind'] };
    const NOREP = { 'Chennaiah': true };
    const BRANDS = ['Fortinet', 'Sophos', 'Cisco', 'Microsoft', 'Palo Alto'];
    const BHEAD = { Fortinet: 'Harish Menon', Sophos: 'Lakshmi Prasad', Cisco: 'Srikanth Mandala', Microsoft: 'Srikanth Mandala', 'Palo Alto': 'Srikanth Mandala' };
    const TYPEC = { New: ['#e8edff', '#2f4de0', '+', 'From the item list, with brand and price'], Renewal: ['#d9f7ea', '#047857', '↻', 'Renew an active renewal as it is'], Additional: ['#e6f6f4', '#0f766e', '⊕', 'More qty on an existing subscription'], Upgrade: ['#f3e8ff', '#6d28d9', '↑', 'Move an existing item to a higher edition'] };
    const STC = { 'Initial Analysis': ['#f1f3f9', '#4b5270'], Qualification: ['#e0f2fe', '#0369a1'], Proposal: ['#e8edff', '#2f4de0'], Negotiation: ['#fff1d6', '#92400e'], 'Order Committed': ['#ecfeff', '#0e7490'] };
    const IC = { fw: 'M3 7a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v4a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2zM7 9h.01M11 9h.01M15 17h.01M3 15h18v4h-18z', sh: 'M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3', mod: 'M7 9h10v6h-10zM4 12h3M17 12h3M10 9v-3M14 9v-3' };
    const PAL = [['#fff1f2', '#c81e3a'], ['#e0f2fe', '#0369a1'], ['#eef2ff', '#3730a3'], ['#ecfdf5', '#047857'], ['#fff7ed', '#c2410c'], ['#fdf4ff', '#a21caf'], ['#f0fdfa', '#0f766e'], ['#fefce8', '#a16207']];
    const brandCol = (b) => { if (!b) return ['#f1f3f9', '#4b5270']; let h = 0; for (let i = 0; i < b.length; i++) h = (h * 31 + b.charCodeAt(i)) % 997; return PAL[h % PAL.length]; };
    const bChip = (b, sm) => { const c = brandCol(b); return 'display: inline-flex; align-items: center; gap: 5px; border-radius: 6px; padding: ' + (sm ? '1px 6px' : '2px 8px') + '; font-size: ' + (sm ? '10px' : '12px') + '; font-weight: 700; white-space: nowrap; background: ' + c[0] + '; color: ' + c[1]; };
    const bDot = (b) => 'width: 7px; height: 7px; border-radius: 50%; background: ' + brandCol(b)[1];
    const ckBox = (on, c) => 'width: 18px; height: 18px; border-radius: 5px; flex-shrink: 0; box-sizing: border-box; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: #ffffff; border: 1.5px solid ' + (on ? c : '#c3c9de') + '; background: ' + (on ? c : '#ffffff');
    const set = (o) => this.setState(o);
    const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
    const ini = (n) => n.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
    const C = CUST[S.cust];
    const contactsOf = (c) => (CUST[c] ? CUST[c].contacts : []).concat(S.extraContacts[c] || []);
    const ctById = {}; contactsOf(S.cust).forEach((x) => { ctById[x.id] = x; });
    const ncErr = (f) => !f.f.trim() ? 'First name is required' : !/^[6-9][0-9]{9}$/.test(f.m.replace(/\D/g, '').slice(-10)) ? 'Enter a valid 10-digit mobile number' : (f.e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.e)) ? 'Enter a valid email id' : '';
    const saveNc = (more) => { const st = this.state, f = st.nc; if (ncErr(f)) { this.setState({ ncTried: true }); return; }
      const id = st.cust + ':new' + Date.now(); const x = { id, name: (f.f.trim() + ' ' + f.l.trim()).trim(), des: f.d.trim() || 'Contact', mob: f.m.replace(/\D/g, '').slice(-10), email: f.e.trim() || '—' };
      const ex = Object.assign({}, st.extraContacts); ex[st.cust] = (ex[st.cust] || []).concat([x]);
      this.setState({ extraContacts: ex, cts: st.cts.concat([id]), primary: f.p || !st.primary ? id : st.primary, addC: more, ncTried: false, nc: { f: '', l: '', d: '', m: '', e: '', p: false } }); };
    const primName = S.primary && ctById[S.primary] ? ctById[S.primary].name : '';
    const lineAmt = (l) => (parseFloat(l.qty) || 0) * (parseFloat(l.rate) || 0);
    const lineBuy = (l) => (parseFloat(l.qty) || 0) * (parseFloat(l.bp) || 0);
    const total = S.lines.reduce((t, l) => t + lineAmt(l), 0);
    const isGlobal = S.vis === 'Global';
    const chainAll = CHAIN[S.owner] || [];
    const bad = 'border-color:#fca5a5;background:#fff7f7';

    const errs = {
      1: [!S.cust && 'c', S.cust && !S.cts.length && 'p'].filter(Boolean),
      2: [!S.title.trim() && 't'].filter(Boolean),
      3: [S.lines.some((l) => !l.fc || !l.exp) && 'f'].filter(Boolean), 4: [], 5: []
    };
    const show = (st, k) => !!S.tried[st] && errs[st].indexOf(k) >= 0;
    const stepOk = (n) => errs[n].length === 0;

    const see = [];
    const add = (name, why, kind) => { if (!see.some((x) => x.name === name)) see.push({ name, why, kind }); };
    add(S.owner, 'Owner', 'own');
    if (isGlobal) add('Everyone', 'Global record', 'glob');
    else {
      chainAll.forEach((p) => { if (!NOREP[p]) add(p, 'Reports to', 'rep'); });
      if (C) C.team.forEach((p) => add(p, 'Customer team', 'ct'));
      if (S.ps) add(S.ps, 'Pre-sales', 'ps');
      S.shared.forEach((p) => add(p, 'Shared', 'sh'));
      add('Aravind', 'Global', 'rep');
      add('Accounts User / Manager', 'Role', 'rep');
    }
    const TAG = { own: ['#e3f5ea', '#0f6b3a'], rep: ['#eef2ff', '#2f4de0'], ct: ['#e1f4ef', '#0b5d52'], ps: ['#f1e6fb', '#7a2fb8'], sh: ['#fff1d6', '#92400e'], glob: ['#e3f5ea', '#0f6b3a'] };

    const STEPS = [['Customer', S.cust || 'Customer & contact'], ['Details', S.title || 'Subject & notes'], ['Items', S.lines.length ? S.lines.length + ' items · ' + inr(total) : 'Optional'], ['Team & access', S.owner + (S.ps ? ' + ' + S.ps : '')], ['Review', 'Check & create']];
    const goStep = (n) => { if (n <= this.state.max) this.setState({ step: n, done: null }); };
    const next = () => {
      const st = this.state.step;
      if (!stepOk(st)) { this.setState({ tried: Object.assign({}, this.state.tried, { [st]: true }) }); return; }
      if (st < 5) this.setState({ step: st + 1, max: Math.max(this.state.max, st + 1), done: null });
      else finish(false);
    };
    const finish = (draft) => {
      if (draft) { if (!S.cust) { this.setState({ step: 1, tried: Object.assign({}, S.tried, { 1: true }) }); return; } }
      else { for (let n = 1; n <= 4; n++) { if (!stepOk(n)) { this.setState({ step: n, tried: Object.assign({}, S.tried, { [n]: true }) }); return; } } }
      const id = 'OPP-2026-0' + S.seq;
      this.setState({ seq: S.seq + 1, done: { id, verb: draft ? 'saved as draft' : 'created', text: S.cust + (S.title ? ' · ' + S.title : '') + ' · owner ' + S.owner + (S.ps ? ' · pre-sales ' + S.ps : '') + ' · ' + S.lines.length + ' items · ' + (total ? inr(total) : 'no value yet') + ' · ' + see.length + ' can see it' } });
    };

    const addLines = (ls) => this.setState({ lines: this.state.lines.concat(ls.map((l, n) => Object.assign({ key: 'l' + Date.now() + '_' + n, bp: '', stage: this.state.stage, fc: '', exp: '', orc: null }, l))) });
    const cq = S.cq.trim().toLowerCase();
    const allC = Object.keys(CUST);
    const cMatches = cq.length >= 2 ? allC.filter((c) => (c + ' ' + CUST[c].city + ' ' + CUST[c].gst).toLowerCase().indexOf(cq) >= 0) : [];
    const cShow = cq.length >= 2 ? cMatches.slice(0, 8) : RECENT;
    const pickCust = (c) => { const cc = CUST[c]; const auto = cc.team.indexOf('Chennaiah') >= 0; const cs = contactsOf(c); this.setState({ cust: c, cq: '', cOpen: false, cts: cs.length === 1 ? [cs[0].id] : [], primary: cs.length === 1 ? cs[0].id : '', ctQ: '', ctOpen: false, ps: auto ? 'Chennaiah' : (this.state.psAuto ? '' : this.state.ps), psAuto: auto, lines: c === this.state.cust ? this.state.lines : this.state.lines.filter((l) => l.type === 'New') }); };
    const REN = RENS[S.cust] || [];
    const nPicked = Object.keys(S.picked || {}).filter((k) => S.picked[k]).length;
    const togglePick = (key) => this.setState({ picked: Object.assign({}, this.state.picked, { [key]: !this.state.picked[key] }) });
    const pq = (S.pickQ || '').toLowerCase();
    const passF = (x) => (!pq || (x.name + ' ' + (x.code || x.id || '') + ' ' + (x.serial || '')).toLowerCase().indexOf(pq) >= 0) && (S.fGroup === 'All' || x.group === S.fGroup) && (S.fBrand === 'All' || x.brand === S.fBrand) && (S.fTenure === 'All' || x.tenure === S.fTenure);
    const uniq = (arr) => arr.filter((v, i) => arr.indexOf(v) === i);
    const SRC = S.addMode === 'New' ? CAT : REN;
    const mkOpts = (key) => ['All'].concat(uniq(SRC.map((x) => x[key])).sort());
    const TODAY = '2026-10-28';
    const fd = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    const newRows = CAT.map((c, ci) => ({ c, ci })).filter((o) => passF(o.c)).map(({ c, ci }) => { const on = !!(S.picked || {})['c:' + ci];
      return { name: c.name, code: c.code, group: c.group, tenure: c.tenure, brand: c.brand, rateText: inr(c.rate), mark: on ? '✓' : '', box: ckBox(on, '#2f4de0'),
        toggle: () => togglePick('c:' + ci), brandChip: bChip(c.brand), brandDot: bDot(c.brand),
        row: 'width: 100%; display: grid; grid-template-columns: 22px minmax(0, 2.4fr) 1.1fr 1.1fr 0.8fr 1fr; gap: 12px; padding: 10px 14px; border: none; border-top: 1px solid #f1f3fa; align-items: center; background: ' + (on ? '#eef2ff' : '#ffffff'),
        tenureStyle: 'font-size: 12px; font-weight: 600; border-radius: 999px; padding: 2px 8px; ' + (c.tenure === 'Perpetual' ? 'background: #f1f3f9; color: #4b5270' : c.tenure === 'Monthly' ? 'background: #e6f6f4; color: #0f766e' : 'background: #f3e8ff; color: #6d28d9') }; });
    const renewals = REN.map((r, ri) => ({ r, ri })).filter((o) => passF(o.r)).map(({ r, ri }) => { const d = Math.round((new Date(r.exp) - new Date(TODAY)) / 86400000); const c = TYPEC[S.addMode][1]; const on = !!(S.picked || {})['r:' + ri];
      return { id: r.id, name: r.name, brand: r.brand, serial: r.serial, qtyText: r.qty + ' ' + r.unit, valueText: inr(r.value), tenure: r.tenure,
        exp: fd(r.exp), days: d + ' days left',
        daysStyle: 'display: block; font-size: 11px; font-weight: 700; margin-top: 4px; color: ' + (d <= 30 ? '#be123c' : d <= 60 ? '#b45309' : '#047857'),
        endPill: 'display: inline-block; border-radius: 6px; padding: 2px 8px; font-size: 12px; font-weight: 700; white-space: nowrap; ' + (d <= 30 ? 'background: #ffe4e6; color: #be123c' : d <= 60 ? 'background: #fff1d6; color: #92400e' : 'background: #e3f7ee; color: #065f46'),
        mark: on ? '✓' : '', box: ckBox(on, c), toggle: () => togglePick('r:' + ri), brandChip: bChip(r.brand), brandDot: bDot(r.brand),
        row: 'width: 100%; display: grid; grid-template-columns: 22px minmax(0, 2.2fr) 1fr 1.3fr 1fr 1fr; gap: 12px; padding: 11px 12px; border: none; border-top: 1px solid #f1f3fa; align-items: center; background: ' + (on ? TYPEC[S.addMode][0] : '#ffffff') }; });
    const mkNew = (c) => ({ descr: SHORT[c.group] || c.group, master: c.name + '. ' + c.desc + '. Tenure: ' + c.tenure + '.', long: '', code: c.code, name: c.name, desc: c.code, brand: c.brand, group: c.group, type: 'New', rate: String(c.rate), qty: '1' });
    const mkRen = (r, mode) => ({ end: r.exp, descr: (SHORT[r.group] || r.group) + ' · ' + mode.toLowerCase(), long: '', master: r.name + (mode === 'Additional' ? ' — additional quantity' : mode === 'Upgrade' ? ' — upgrade' : ' — renewal') + ', ' + r.tenure + '. Serial / contract: ' + r.serial, name: (mode === 'Upgrade' ? 'Upgrade: ' : mode === 'Additional' ? 'Additional: ' : '') + r.name, desc: r.id + ' · ends ' + fd(r.exp), brand: r.brand, group: r.group, type: mode, renId: r.id, qty: String(mode === 'Additional' ? 1 : r.qty), rate: String(Math.round(r.value / r.qty)) });
    const SHORT = { Firewall: 'Next Gen Firewall', Subscriptions: 'Security subscription', Switching: 'Network switch', 'Cloud services': 'Cloud licence', Accessories: 'Accessory', Support: 'Support contract' };
    const dd = (iso) => Math.round((new Date(iso) - new Date(TODAY)) / 86400000);
    const orcAmt = (o, amt) => !o ? 0 : o.type === 'Value' ? Number(o.val || 0) : amt * Number(o.val || 0) / 100;
    const buyTotal = S.lines.reduce((t, l) => t + lineBuy(l), 0);
    const mTot = S.lines.filter((l) => parseFloat(l.bp) > 0).reduce((t, l) => t + lineAmt(l) - lineBuy(l), 0);
    const btnOn = 'height: 28px; border: none; border-radius: 6px; font-size: 11px; font-weight: 700; background: #ffffff; color: #2f4de0; box-shadow: 0 1px 2px rgba(16,22,40,0.12)';
    const btnOff = 'height: 28px; border: none; border-radius: 6px; font-size: 11px; font-weight: 600; background: transparent; color: #6b7190';
    const splitN = Math.max(0, Math.min(100, parseInt(S.split, 10) || 0));

    return {
      stepNo: S.step,
      headIni: S.cust ? ini(S.cust) : '+', headTitle: S.title || (S.cust ? 'New opportunity for ' + S.cust : 'New opportunity'),
      headSub: S.cust ? (C.owner === 'Chennaiah' ? 'Chennaiah’s customer' : C.owner + '’s customer') + ' · ' + C.city + ' · Customer since ' + C.since + ' · ' + C.orders + ' orders' : 'Start by choosing the customer',
      steps: STEPS.map(([t, sub], i) => {
        const n = i + 1, cur = S.step === n, doneS = n < S.step || (n <= S.max && stepOk(n) && n !== S.step && n < S.max), locked = n > S.max;
        return { t, sub, current: cur ? 'step' : 'false', locked, go: () => goStep(n), mark: doneS && !cur ? '✓' : String(n),
          style: 'display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 9px; border: none; min-width: 0; ' + (cur ? 'background: #eef2ff' : 'background: transparent') + (locked ? '; opacity: 0.5; cursor: not-allowed' : ''),
          dot: 'width: 24px; height: 24px; flex: 0 0 auto; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; ' + (cur ? 'background: #2f4de0; color: #ffffff' : doneS ? 'background: #10b981; color: #ffffff' : 'background: #eef0f6; color: #6b7190') };
      }),
      s1: S.step === 1, s2: S.step === 2, s3: S.step === 3, s4: S.step === 4, s5: S.step === 5,
      done: !!S.done, doneId: S.done ? S.done.id : '', doneVerb: S.done ? S.done.verb : '', doneText: S.done ? S.done.text : '',
      again: () => this.setState(Object.assign(this.blank(), { seq: this.state.seq })),

      cq: S.cq, setCq: (e) => set({ cq: e.target.value, cOpen: true, newCustMsg: false }), openC: () => set({ cOpen: true }), closeC: () => set({ cOpen: false }),
      cOpen: S.cOpen, cExpanded: S.cOpen ? 'true' : 'false', noCust: !S.cust,
      cBox: 'display: flex; align-items: center; gap: 8px; height: 40px; box-sizing: border-box; border-radius: 10px; padding: 0 12px; background: #ffffff; ' + (S.cOpen ? 'border: 1px solid #2f4de0; box-shadow: 0 0 0 3px rgba(47,77,224,.12)' : 'border: 1px solid ' + (show(1, 'c') ? '#fca5a5' : '#dfe3f0')),
      cHead: cq.length >= 2 ? cMatches.length + ' match' + (cMatches.length === 1 ? '' : 'es') + ' for "' + S.cq.trim() + '"' : 'RECENT CUSTOMERS',
      cRows: cShow.map((c) => ({ name: c, ini: ini(c), sub: CUST[c].city + ' · owner ' + CUST[c].owner + ' · GSTIN ' + CUST[c].gst, right: CUST[c].orders + ' orders', pick: () => pickCust(c) })),
      cNone: cq.length >= 2 && cMatches.length === 0,
      cFoot: cq.length >= 2 ? (cMatches.length > 8 ? 'Showing 8 of ' + cMatches.length + ' — keep typing to narrow' : 'Searched all 70,412 customers') : 'Type 2+ letters to search all 70,412 customers',
      changeCust: () => set({ cust: '', cts: [], primary: '', cOpen: true, cq: '' }),
      selIni: S.cust ? ini(S.cust) : '', selSub: C ? C.city + ' · GSTIN ' + C.gst + ' · ' + C.orders + ' orders · owner ' + C.owner : '',
      newCust: () => set({ newCustMsg: true, cOpen: false }), newCustMsg: S.newCustMsg,
      e1c: show(1, 'c'), e1p: show(1, 'p'),
      hasCust: !!C, custOwner: C ? C.owner : '', custTeam: C ? C.team : [],
      ctCount: S.cts.length ? S.cts.length + ' selected' + (primName ? ' · primary ' + primName : '') : contactsOf(S.cust).length + ' contacts on file',
      ctQ: S.ctQ, setCtQ: (e) => set({ ctQ: e.target.value, ctOpen: true }), openCt: () => set({ ctOpen: true }), closeCt: () => set({ ctOpen: false, ctQ: '' }),
      ctOpen: S.ctOpen, ctExpanded: S.ctOpen ? 'true' : 'false', ctPh: 'Search ' + contactsOf(S.cust).length + ' contacts by name, designation, mobile or email',
      ctBox: 'flex: 1 1 auto; display: flex; align-items: center; gap: 8px; height: 40px; box-sizing: border-box; border-radius: 10px; padding: 0 12px; background: #ffffff; ' + (S.ctOpen ? 'border: 1px solid #2f4de0; box-shadow: 0 0 0 3px rgba(47,77,224,.12)' : 'border: 1px solid ' + (show(1, 'p') ? '#fca5a5' : '#dfe3f0')),
      ctHead: (() => { const all = contactsOf(S.cust); const q = S.ctQ.trim().toLowerCase(); const n = q ? all.filter((x) => (x.name + ' ' + x.des + ' ' + x.mob + ' ' + x.email).toLowerCase().indexOf(q) >= 0).length : all.length; return n + ' of ' + all.length + ' contacts · tick to select'; })(),
      ctRows: (() => { const q = S.ctQ.trim().toLowerCase(); return contactsOf(S.cust).filter((x) => !q || (x.name + ' ' + x.des + ' ' + x.mob + ' ' + x.email).toLowerCase().indexOf(q) >= 0).map((x) => { const on = S.cts.indexOf(x.id) >= 0;
        return { name: x.name + (S.primary === x.id ? '  ★' : ''), des: x.des, mob: x.mob, email: x.email, ini: ini(x.name.replace(/^Dr\. /, '')), mark: on ? '✓' : '', box: ckBox(on, '#2f4de0'), sel: on ? 'true' : 'false',
          row: 'width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 12px; border: none; border-top: 1px solid #f1f3fa; background: ' + (on ? '#eef2ff' : '#ffffff'),
          toggle: () => { const st = this.state; const cts = on ? st.cts.filter((y) => y !== x.id) : st.cts.concat([x.id]); const primary = on ? (st.primary === x.id ? (cts[0] || '') : st.primary) : (st.primary || x.id); this.setState({ cts, primary }); } }; }); })(),
      ctNone: contactsOf(S.cust).filter((x) => { const q = S.ctQ.trim().toLowerCase(); return !q || (x.name + ' ' + x.des + ' ' + x.mob + ' ' + x.email).toLowerCase().indexOf(q) >= 0; }).length === 0,
      hasSelCt: S.cts.length > 0,
      selCts: S.cts.filter((id) => ctById[id]).map((id) => { const x = ctById[id], pr = S.primary === id;
        return { name: x.name, des: x.des, mob: x.mob, email: x.email, ini: ini(x.name.replace(/^Dr\. /, '')), isPrimary: pr, notPrimary: !pr,
          card: 'display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; ' + (pr ? 'border: 2px solid #2f4de0; background: #f5f7ff' : 'border: 1px solid #e6e9f2; background: #ffffff'),
          makePrimary: () => set({ primary: id }),
          remove: () => { const cts = this.state.cts.filter((y) => y !== id); this.setState({ cts, primary: this.state.primary === id ? (cts[0] || '') : this.state.primary }); } }; }),
      addC: S.addC, openAddContact: () => set({ addC: true, ctOpen: false, ncTried: false, nc: { f: '', l: '', d: '', m: '', e: '', p: !this.state.cts.length } }), closeAddContact: () => set({ addC: false }),
      ncF: S.nc.f, ncL: S.nc.l, ncD: S.nc.d, ncM: S.nc.m, ncE: S.nc.e,
      setNcF: (e) => set({ nc: Object.assign({}, this.state.nc, { f: e.target.value }) }), setNcL: (e) => set({ nc: Object.assign({}, this.state.nc, { l: e.target.value }) }),
      setNcD: (e) => set({ nc: Object.assign({}, this.state.nc, { d: e.target.value }) }), setNcM: (e) => set({ nc: Object.assign({}, this.state.nc, { m: e.target.value }) }),
      setNcE: (e) => set({ nc: Object.assign({}, this.state.nc, { e: e.target.value }) }),
      ncIni: (S.nc.f.trim()[0] || '') + (S.nc.l.trim()[0] || '') ? ((S.nc.f.trim()[0] || '') + (S.nc.l.trim()[0] || '')).toUpperCase() : '+',
      ncTitle: (S.nc.f.trim() + ' ' + S.nc.l.trim()).trim() || 'Add contact',
      ncSub: 'New contact for ' + (S.cust || 'the customer') + (S.nc.d.trim() ? ' · ' + S.nc.d.trim() : ''),
      ncDesChips: ['IT Head', 'IT Manager', 'CIO', 'CISO', 'Procurement', 'Accounts', 'Admin'].map((t) => { const on = S.nc.d.trim().toLowerCase() === t.toLowerCase();
        return { t, pressed: on ? 'true' : 'false', go: () => set({ nc: Object.assign({}, this.state.nc, { d: on ? '' : t }) }),
          style: 'height: 26px; padding: 0 10px; border-radius: 999px; font-size: 11.5px; ' + (on ? 'border: 1px solid #2f4de0; background: #2f4de0; color: #ffffff; font-weight: 700' : 'border: 1px solid #e3e7f3; background: #f8f9fd; color: #4b5270; font-weight: 600') }; }),
      ncMWrap: 'display: flex; align-items: center; height: 38px; box-sizing: border-box; border-radius: 8px; overflow: hidden; background: #ffffff; border: 1px solid ' + (S.ncTried && !/^[6-9][0-9]{9}$/.test(S.nc.m.replace(/\D/g, '').slice(-10)) ? '#fca5a5' : '#dfe3f0'),
      ncEWrap: 'display: flex; align-items: center; height: 38px; box-sizing: border-box; border-radius: 8px; background: #ffffff; border: 1px solid ' + (S.ncTried && S.nc.e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(S.nc.e) ? '#fca5a5' : '#dfe3f0'),
      ncSwitch: 'position: relative; width: 42px; height: 24px; flex: 0 0 auto; border-radius: 999px; border: none; padding: 0; background: ' + (S.nc.p ? '#2f4de0' : '#c9cfe0'),
      ncKnob: 'position: absolute; top: 3px; width: 18px; height: 18px; border-radius: 50%; background: #ffffff; box-shadow: 0 1px 2px rgba(0,0,0,0.2); left: ' + (S.nc.p ? '21px' : '3px'),
      ncPrimaryHint: S.nc.p ? 'This person becomes the main contact for the opportunity' + (primName ? ' (instead of ' + primName + ')' : '') : (primName ? primName + ' stays primary' : 'Turn on to make this the main contact'),
      toggleNcPrimary: () => set({ nc: Object.assign({}, this.state.nc, { p: !this.state.nc.p }) }), ncPrimaryPressed: S.nc.p ? 'true' : 'false', ncPrimaryMark: S.nc.p ? '✓' : '', ncPrimaryBox: ckBox(S.nc.p, '#2f4de0') + '; padding: 0',
      ncHasErr: S.ncTried && !!ncErr(S.nc), ncErr: ncErr(S.nc),
      ncFStyle: 'height: 38px; font-size: 13px;' + (S.ncTried && !S.nc.f.trim() ? bad : ''), ncMStyleOld: S.ncTried && !/^[6-9][0-9]{9}$/.test(S.nc.m.replace(/\D/g, '').slice(-10)) ? bad : '', ncEStyle: S.ncTried && S.nc.e && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(S.nc.e) ? bad : '',
      saveContact: () => saveNc(false), saveContactMore: () => saveNc(true),

      title: S.title, setTitle: (e) => set({ title: e.target.value }), e2t: show(2, 't'), eTitleStyle: 'height: 38px; font-size: 13px;' + (show(2, 't') ? bad : ''),
      brands: BRANDS.map((b) => { const on = S.brands.indexOf(b) >= 0; return { t: b, pressed: on ? 'true' : 'false', go: () => set({ brands: on ? this.state.brands.filter((x) => x !== b) : this.state.brands.concat([b]) }),
        style: 'height: 28px; padding: 0 12px; border-radius: 999px; font-size: 11px; ' + (on ? 'border: 1px solid #2f4de0; background: #2f4de0; color: #ffffff; font-weight: 700' : 'border: 1px solid ' + (show(2, 'b') ? '#fca5a5' : '#dfe3f0') + '; background: #ffffff; color: #2a3050; font-weight: 600') }; }),
      hasBrand: S.brands.length > 0, brandHead: 'Brand head: ' + S.brands.map((b) => b + ' → ' + BHEAD[b]).join(', '), e2b: show(2, 'b'),
      otype: S.otype, types: ['New business', 'Upgrade / expansion', 'Renewal'], setType: (e) => set({ otype: e.target.value }),
      source: S.source, sources: ['Existing customer', 'Cold call', 'Referral', 'OEM lead', 'Website', 'Event'], setSource: (e) => set({ source: e.target.value }),
      stage: S.stage, stages: ['Qualification', 'Needs analysis', 'Proposal', 'Negotiation'], setStage: (e) => { const P = { Qualification: '20', 'Needs analysis': '40', Proposal: '60', Negotiation: '80' }; set({ stage: e.target.value, prob: P[e.target.value] }); },
      prob: S.prob, setProb: (e) => set({ prob: e.target.value }),
      close: S.close, setClose: (e) => set({ close: e.target.value }), e2d: show(2, 'd'), eCloseStyle: show(2, 'd') ? bad : '',
      reqDate: S.reqDate, setReq: (e) => set({ reqDate: e.target.value }),
      forecast: S.forecast, forecasts: ['Pipeline', 'Best case', 'Commit'], setForecast: (e) => set({ forecast: e.target.value }),
      note: S.note, setNote: (e) => set({ note: e.target.value }),

      addMenuOpen: S.addMenu, toggleAddMenu: () => set({ addMenu: !this.state.addMenu }),
      addBtns: Object.keys(TYPEC).map((k) => ({ label: k, glyph: TYPEC[k][2], sub: TYPEC[k][3],
        go: () => this.setState({ adding: true, addMenu: false, addMode: k, picked: {}, fGroup: 'All', fBrand: k === 'New' && this.state.brands.length === 1 ? this.state.brands[0] : 'All', fTenure: 'All', pickQ: '' }),
        icon: 'width: 32px; height: 32px; border-radius: 9px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; background: ' + TYPEC[k][0] + '; color: ' + TYPEC[k][1] })),
      adding: S.adding, addNew: S.addMode === 'New', addFromRenewal: S.addMode !== 'New',
      addIcon: 'width: 38px; height: 38px; border-radius: 10px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 800; color: ' + TYPEC[S.addMode][1], addGlyph: TYPEC[S.addMode][2],
      addTitle: 'Add ' + S.addMode.toLowerCase() + ' item',
      addHelp: { New: 'Pick from the item list. Brand and standard price are filled in.', Renewal: 'Active renewals for ' + (S.cust || 'the customer') + '. Adds the same item, qty and serial to renew it.', Additional: 'Active renewals for ' + (S.cust || 'the customer') + '. Adds more quantity to an existing subscription or license.', Upgrade: 'Active renewals for ' + (S.cust || 'the customer') + '. Pick what the customer has today; the line is marked as an upgrade of it.' }[S.addMode],
      popHead: 'display: flex; align-items: center; gap: 12px; padding: 18px 22px; background: ' + TYPEC[S.addMode][0] + '; border-bottom: 1px solid #eef1fb',
      popTitle: 'font-family: Syne, sans-serif; font-size: 17px; font-weight: 700; color: ' + TYPEC[S.addMode][1],
      thStyle: 'display: grid; gap: 12px; padding: 9px 14px; font-size: 11px; font-weight: 700; letter-spacing: 0.5px; background: ' + TYPEC[S.addMode][0] + '; color: ' + TYPEC[S.addMode][1],
      pickQ: S.pickQ, setPickQ: (e) => set({ pickQ: e.target.value }),
      filters: [['ITEM GROUP', 'fGroup', mkOpts('group')], ['BRAND', 'fBrand', mkOpts('brand')], ['TENURE', 'fTenure', mkOpts('tenure')]].map(([l, k, o]) => ({ label: l, value: S[k], opts: o, set: (e) => this.setState({ [k]: e.target.value }),
        style: 'height: 38px; border-radius: 9px; padding: 0 10px; font-size: 13px; font-weight: 600; outline: none; ' + (S[k] !== 'All' ? 'border: 1.5px solid ' + TYPEC[S.addMode][1] + '; background: ' + TYPEC[S.addMode][0] + '; color: ' + TYPEC[S.addMode][1] : 'border: 1px solid #dde2f3; background: #ffffff; color: #161a33') })),
      resetFilters: () => set({ pickQ: '', fGroup: 'All', fBrand: 'All', fTenure: 'All' }),
      resultText: S.addMode === 'New' ? newRows.length + ' of ' + CAT.length + ' items' : renewals.length + ' of ' + REN.length + ' active renewals',
      newRows, newEmpty: newRows.length === 0, renewals, renEmpty: renewals.length === 0,
      renEmptyText: !S.cust ? 'Pick the customer in step 1 to see their renewals.' : REN.length ? 'No active renewals match these filters.' : S.cust + ' has no active renewals.',
      pickedText: nPicked ? nPicked + ' selected' : 'Tick one or more items',
      addBtnText: nPicked ? 'Add ' + nPicked + ' item' + (nPicked > 1 ? 's' : '') : 'Add items',
      addBtnStyle: 'height: 40px; padding: 0 18px; border-radius: 10px; border: none; font-size: 14px; font-weight: 600; ' + (nPicked ? 'background: ' + TYPEC[S.addMode][1] + '; color: #ffffff' : 'background: #e3e7f3; color: #9aa1bd; cursor: not-allowed'),
      addPicked: () => { if (!nPicked) return; const adds = []; Object.keys(S.picked).filter((k) => S.picked[k]).forEach((k) => { const [src, i] = k.split(':'); adds.push(src === 'c' ? mkNew(CAT[+i]) : mkRen(REN[+i], S.addMode)); }); addLines(adds); this.setState({ picked: {}, adding: false, pickQ: '' }); },
      cancelPick: () => set({ adding: false, addMenu: false, picked: {}, pickQ: '' }),
      stageOpts: Object.keys(STC),
      lines: S.lines.map((l, i) => {
        const ed = S.editKey === l.key, ED = S.eDraft || {};
        const setD = (k) => (e) => this.setState({ eDraft: Object.assign({}, this.state.eDraft, { [k]: e.target.value }) });
        const q = parseFloat(l.qty) || 0, rt = parseFloat(l.rate) || 0, bp = parseFloat(l.bp) || 0;
        const amt = q * rt, mg = bp ? q * (rt - bp) : null, pal = TYPEC[l.type], bc = brandCol(l.brand);
        const out = [], ch = (t, bg, fg) => out.push({ t, s: 'display: inline-flex; align-items: center; height: 17px; padding: 0 6px; border-radius: 5px; font-size: 10px; font-weight: 700; white-space: nowrap; background: ' + bg + '; color: ' + fg });
        ch(l.type, pal[0], pal[1]); ch(l.brand, bc[0], bc[1]);
        if (l.renId) { const d = dd(l.end); ch('↻ ' + l.renId, '#f5f3ff', '#6d28d9'); ch('Ends ' + fd(l.end) + ' · ' + d + 'd', d <= 30 ? '#ffe4e6' : d <= 60 ? '#fff1d6' : '#e3f7ee', d <= 30 ? '#be123c' : d <= 60 ? '#92400e' : '#065f46'); }
        const viewChips = out.slice();
        if (l.fc) ch(l.fc, l.fc === 'Exclude' ? '#f1f3f9' : '#d9f7ea', l.fc === 'Exclude' ? '#6b7190' : '#065f46'); else ch('Select forecast', show(3, 'f') ? '#ffe4e6' : '#fff1d6', show(3, 'f') ? '#be123c' : '#92400e');
        if (l.exp) { const d = dd(l.exp); ch(fd(l.exp) + ' · ' + (d < 0 ? Math.abs(d) + 'd overdue' : d + 'd'), d < 0 ? '#ffe4e6' : d <= 7 ? '#fff1d6' : '#f1f3f9', d < 0 ? '#be123c' : d <= 7 ? '#92400e' : '#4b5270'); } else ch('Set expected date', show(3, 'f') ? '#ffe4e6' : '#fff1d6', show(3, 'f') ? '#be123c' : '#92400e');
        if (l.orc) ch('ORC ' + (l.orc.type === 'Value' ? inr(l.orc.val) + ' · fixed' : l.orc.val + '% · ' + inr(orcAmt(l.orc, amt))), '#e6f6f4', '#0f766e');
        const sc = STC[ed ? ED.stage : l.stage] || STC.Qualification, orcOn = ed ? !!ED.orcOn : !!l.orc;
        const newAmt = (parseFloat(ED.qty) || 0) * (parseFloat(ED.rate) || 0), diff = newAmt - amt;
        const inp = 'height: 28px; padding: 0 6px; text-align: right; font-size: 12px; font-weight: 600; margin-top: 0';
        return { n: String(i + 1), name: l.name, descr: l.descr || '—', qty: l.qty, sp: inr(rt), spT: '= ' + inr(amt), bp: bp ? inr(bp) : '—', bpT: bp ? '= ' + inr(q * bp) : '',
          margin: mg == null ? '—' : inr(mg), mp: mg == null ? 'add buy price' : amt ? (mg / amt * 100).toFixed(1) + '%' : '',
          marginStyle: 'text-align: right; font-weight: 700; color: ' + (mg == null ? '#9aa1bd' : mg < 0 ? '#be123c' : '#047857'),
          stage: l.stage, stageStyle: 'border-radius: 5px; padding: 1px 7px; font-size: 10px; font-weight: 700; background: ' + sc[0] + '; color: ' + sc[1],
          icon: IC[/Firewall/.test(l.group) ? 'fw' : /Support|Subscriptions|Cloud/.test(l.group) ? 'sh' : 'mod'],
          thumb: 'width: 32px; height: 26px; border-radius: 6px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; background: ' + bc[0] + '; color: ' + bc[1],
          chips: out, viewChips, editing: ed, viewing: !ed,
          wrap: 'display: flex; flex-direction: column; border-bottom: 1px solid #f1f3f8; ' + (ed ? 'background: #fafbff; box-shadow: inset 3px 0 0 #2f4de0' : ''),
          grid: 'display: grid; grid-template-columns: 16px minmax(0, 1fr) 56px 104px 104px 100px 116px 28px; gap: 8px; align-items: ' + (ed ? 'start' : 'center') + '; padding: 10px 16px; white-space: nowrap',
          openDesc: () => this.setState({ descKey: l.key, descDraft: l.long || l.master || '', editKey: null }),
          descBtn: 'width: 24px; height: 24px; padding: 0; border-radius: 6px; box-sizing: border-box; display: flex; align-items: center; justify-content: center; ' + (S.descKey === l.key ? 'border: 1px solid #16a34a; background: #16a34a; color: #ffffff' : l.long ? 'border: 1px solid #bbf7d0; background: #f0fdf4; color: #16a34a' : 'border: 1px dashed #c3c9de; background: #ffffff; color: #9aa1bd'),
          startEdit: () => this.setState({ editKey: l.key, eDraft: { qty: l.qty, rate: l.rate, bp: l.bp || '', stage: l.stage, fc: l.fc, exp: l.exp || '', orcOn: !!l.orc, orcType: l.orc ? l.orc.type : 'Rate', orcVal: l.orc ? l.orc.val : '', } }),
          remove: () => this.setState({ lines: this.state.lines.filter((x) => x.key !== l.key), editKey: null }),
          eQty: ED.qty, eRate: ED.rate, eBp: ED.bp, eStage: ED.stage, eFc: ED.fc, eExp: ED.exp, eOrcVal: ED.orcVal, eDescr: ED.descr,
          setEQty: setD('qty'), setERate: setD('rate'), setEBp: setD('bp'), setEStage: setD('stage'), setEFc: setD('fc'), setEExp: setD('exp'), setEOrcVal: setD('orcVal'), setEDescr: setD('descr'),
          fcSel: 'width: 104px; height: 28px; padding: 0 4px; font-size: 12px; ' + (!ED.fc ? 'border-color: #f59e0b; background: #fffbeb' : ''),
          expSel: 'width: 136px; height: 28px; font-size: 12px; ' + (!ED.exp ? 'border-color: #f59e0b; background: #fffbeb' : ''),
          inNum: inp, inSel: 'height: 28px; padding: 0 4px; font-size: 11px; font-weight: 700; background: ' + sc[0] + '; color: ' + sc[1] + '; border-color: transparent',
          orcOn, toggleOrc: () => this.setState({ eDraft: Object.assign({}, this.state.eDraft, { orcOn: !this.state.eDraft.orcOn }) }),
          orcTrack: 'width: 30px; height: 18px; border-radius: 999px; border: none; padding: 2px; display: flex; align-items: center; flex-shrink: 0; background: ' + (orcOn ? '#14b8a6' : '#d7dbe8') + '; justify-content: ' + (orcOn ? 'flex-end' : 'flex-start'),
          orcTypes: ['Rate', 'Value'].map((t) => ({ label: t === 'Rate' ? '%' : '₹', go: () => this.setState({ eDraft: Object.assign({}, this.state.eDraft, { orcType: t }) }),
            style: 'height: 22px; min-width: 26px; padding: 0 6px; border: none; border-radius: 5px; font-size: 12px; font-weight: 700; ' + (ED.orcType === t ? 'background: #ffffff; color: #0f766e; box-shadow: 0 1px 2px rgba(0,0,0,0.08)' : 'background: transparent; color: #4b8a84') })),
          orcCalc: ED.orcOn ? '= ' + inr(orcAmt({ type: ED.orcType, val: ED.orcVal }, newAmt)) : '',
          amtOld: inr(amt), amtNew: inr(newAmt), diff: diff ? (diff > 0 ? '+' : '−') + inr(Math.abs(diff)) : 'no change',
          diffStyle: 'font-weight: 700; color: ' + (diff > 0 ? '#047857' : diff < 0 ? '#be123c' : '#8a90ad'),
          cancelEdit: () => this.setState({ editKey: null }),
          saveEdit: () => { const d = this.state.eDraft; this.setState({ editKey: null, lines: this.state.lines.map((x) => x.key !== l.key ? x : Object.assign({}, x, { qty: String(Math.max(1, parseFloat(d.qty) || 1)), rate: String(parseFloat(d.rate) || 0), bp: d.bp === '' ? '' : String(parseFloat(d.bp) || 0), stage: d.stage, fc: d.fc, exp: d.exp, orc: d.orcOn ? { type: d.orcType, val: parseFloat(d.orcVal) || 0 } : null})) }); },
          // review helpers
          longOrShort: l.long || l.descr || '', type: l.type, brand: l.brand, typeStyle: 'font-size: 10px; font-weight: 700; border-radius: 5px; padding: 1px 6px; background: ' + pal[0] + '; color: ' + pal[1],
          brandChip: bChip(l.brand, true), brandDot: bDot(l.brand), rateText: inr(rt), amtText: amt ? inr(amt) : '—', stagePill: 'border-radius: 5px; padding: 1px 7px; font-size: 10px; font-weight: 700; background: ' + sc[0] + '; color: ' + sc[1] };
      }),
      dOpen: !!S.descKey && S.lines.some((x) => x.key === S.descKey),
      dItem: (() => { const l = S.lines.find((x) => x.key === S.descKey); if (!l) return {}; const pal = TYPEC[l.type], bc = brandCol(l.brand);
        return { name: l.name, type: l.type, brand: l.brand, qty: l.qty, rate: inr(parseFloat(l.rate) || 0),
          typeChip: 'border-radius: 6px; padding: 2px 7px; font-weight: 700; background: ' + pal[0] + '; color: ' + pal[1],
          brandChip: 'display: flex; align-items: center; gap: 5px; border-radius: 6px; padding: 2px 8px; font-weight: 700; background: ' + bc[0] + '; color: ' + bc[1], brandDot: 'width: 7px; height: 7px; border-radius: 50%; background: ' + bc[1] }; })(),
      dText: S.descDraft || '', dCount: (S.descDraft || '').length,
      setDText: (e) => set({ descDraft: e.target.value }), closeDesc: () => set({ descKey: null }),
      resetDesc: () => { const l = this.state.lines.find((x) => x.key === this.state.descKey); if (l) set({ descDraft: l.master || '' }); },
      saveDesc: () => this.setState({ lines: this.state.lines.map((x) => x.key === this.state.descKey ? Object.assign({}, x, { long: this.state.descDraft }) : x), descKey: null }),
      e3f: show(3, 'f'), e3fText: (() => { const nf = S.lines.filter((l) => !l.fc).length, ne = S.lines.filter((l) => !l.exp).length; const parts = []; if (nf) parts.push('forecast for ' + nf + (nf === 1 ? ' item' : ' items')); if (ne) parts.push('expected date for ' + ne + (ne === 1 ? ' item' : ' items')); return 'Select ' + parts.join(' and ') + ' — click ✎ on the row'; })(),
      lineCount: S.lines.length, hasLines: S.lines.length > 0, noLines: S.lines.length === 0, total: total ? inr(total) : '—',
      buyTotal: buyTotal ? inr(buyTotal) : '—', marginTotal: buyTotal ? inr(mTot) : '—', mTotStyle: 'color: ' + (mTot < 0 ? '#be123c' : '#047857'),

      owner: S.owner, owners: Object.keys(CHAIN).map((o) => ({ v: o, t: o + (o === 'Niveditha' ? ' (me)' : '') })), setOwner: (e) => set({ owner: e.target.value }),
      chain: chainAll.map((p) => p + (NOREP[p] ? ' (no Reports to access)' : '')).join(' → ') || '—',
      hasPs: !!S.ps, noPs: !S.ps, ps: S.ps, psWhy: S.psAuto ? 'Added automatically — ' + S.cust + ' is in his customer team' : 'Added by you',
      clearPs: () => set({ ps: '', psAuto: false }), pickPs: (e) => { if (e.target.value) set({ ps: e.target.value, psAuto: false }); },
      split: S.split, setSplit: (e) => set({ split: e.target.value }), hasSplit2: !!S.ps && splitN < 100, split2: S.ps + ' ' + (100 - splitN) + '%',
      isGlobal, isPrivate: !isGlobal, privPressed: isGlobal ? 'false' : 'true', globPressed: isGlobal ? 'true' : 'false', privBtn: isGlobal ? btnOff : btnOn, globBtn: isGlobal ? btnOn : btnOff,
      setPrivate: () => set({ vis: 'Private' }), setGlobal: () => set({ vis: 'Global' }),
      shared: S.shared.map((p) => ({ name: p, remove: () => set({ shared: this.state.shared.filter((x) => x !== p) }) })),
      shareOpts: ['User A', 'Abisheck', 'Kavitha Pindi', 'Harsha V', 'Geetha Pudi', 'Chennaiah'].filter((p) => p !== S.owner && S.shared.indexOf(p) < 0 && !(C && C.team.indexOf(p) >= 0)),
      addShare: (e) => { const v = e.target.value; if (v) set({ shared: this.state.shared.concat([v]) }); },

      review: [
        { t: '1 · Customer', edit: () => goStep(1), rows: [{ k: 'Customer', v: S.cust || '—' }, { k: 'Primary contact', v: primName || '—' }, { k: 'Other contacts', v: S.cts.filter((x) => x !== S.primary && ctById[x]).map((x) => ctById[x].name).join(', ') || '—' }, { k: 'Customer team', v: C ? C.team.join(', ') : '—' }] },
        { t: '2 · Details', edit: () => goStep(2), rows: [{ k: 'Title', v: S.title || '—' }, { k: 'Brand', v: S.brands.join(', ') || '—' }, { k: 'Stage', v: S.stage + ' · ' + (S.prob || 0) + '% · ' + S.forecast }, { k: 'Expected closing', v: S.close || '—' }, { k: 'Type / source', v: S.otype + ' · ' + S.source }] },
        { t: '3 · Items', edit: () => goStep(3), rows: S.lines.length ? S.lines.slice(0, 4).map((l) => ({ k: l.type + ' · ' + l.name, v: lineAmt(l) ? inr(lineAmt(l)) : '—' })).concat(S.lines.length > 4 ? [{ k: '+' + (S.lines.length - 4) + ' more', v: '' }] : []).concat([{ k: 'Total', v: total ? inr(total) : '—' }]) : [{ k: 'Items', v: 'None yet' }] },
        { t: '4 · Team & access', edit: () => goStep(4), rows: [{ k: 'Owner', v: S.owner + ' ' + splitN + '%' }, { k: 'Pre-sales', v: S.ps ? S.ps + (splitN < 100 ? ' ' + (100 - splitN) + '%' : '') : '—' }, { k: 'Visibility', v: S.vis }, { k: 'Shared with', v: isGlobal ? 'Everyone' : (S.shared.join(', ') || '—') }] }
      ],
      noItemsWarn: S.lines.length === 0,
      edit1: () => goStep(1), edit2: () => goStep(2), edit3: () => goStep(3), edit4: () => goStep(4),
      rvSubject: S.title || 'No subject', rvPrimary: primName ? 'Primary: ' + primName + (S.cts.length > 1 ? ' +' + (S.cts.length - 1) : '') : 'No contact',
      rvContacts: S.cts.filter((id) => ctById[id]).sort((a, b) => (a === S.primary ? -1 : b === S.primary ? 1 : 0)).map((id) => { const x = ctById[id]; return { name: x.name, ini: ini(x.name.replace(/^Dr\. /, '')), sub: x.des + ' · ' + x.mob + ' · ' + x.email, primary: id === S.primary }; }),
      rvNotes: S.note.trim() || 'No notes added.', rvNotesStyle: 'font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; padding: 10px 12px; border-radius: 9px; background: #f6f8fc; color: ' + (S.note.trim() ? '#2a3050' : '#8a90ad'),
      rvSplitOwner: splitN + '% share', rvPs: S.ps ? S.ps + ' · read + notes' + (splitN < 100 ? ' · ' + (100 - splitN) + '% share' : '') : '—',
      rvVis: S.vis, rvVisStyle: 'border-radius: 999px; padding: 2px 9px; font-size: 11px; font-weight: 700; ' + (isGlobal ? 'background: #e3f5ea; color: #0f6b3a' : 'background: #eef0f5; color: #3a4258'),
      rvShared: isGlobal ? 'Everyone (Global)' : (S.shared.join(', ') || '—'),

      back: () => { if (this.state.step > 1) this.setState({ step: this.state.step - 1, done: null }); },
      backStyle: 'height: 34px; padding: 0 14px; border-radius: 8px; border: 1px solid #dfe3f0; background: #ffffff; color: #161a33; font-size: 12px; font-weight: 600; ' + (S.step === 1 ? 'visibility: hidden' : ''),
      next, nextLabel: S.step === 5 ? 'Create opportunity' : S.step === 3 && !S.lines.length ? 'Skip items ›' : 'Next ›',
      footHint: S.step === 1 ? 'Required: customer and at least one contact (one is primary)' : S.step === 2 ? 'Required: subject' : S.step === 3 ? 'Items are optional · forecast and expected date are required for each item' : S.step === 4 ? 'Defaults are filled from the customer team' : 'Creating saves the opportunity and opens it',
      saveDraft: () => finish(true),

      see: see.map((p) => ({ name: p.name, ini: p.name === 'Everyone' ? '∞' : ini(p.name), why: p.why, tag: 'flex: 0 0 auto; font-size: 10px; font-weight: 700; border-radius: 6px; padding: 2px 7px; background: ' + TAG[p.kind][0] + '; color: ' + TAG[p.kind][1] })),
      seeCount: isGlobal ? 'Everyone' : see.length + ' people',
      seeFoot: isGlobal ? 'Global: every team member can see it.' : (C ? 'Peers outside the customer team (e.g. Abisheck, User A) cannot see it unless shared.' : 'Pick a customer to see the customer team.'),
      summary: [
        { k: 'Customer', v: S.cust || '—' }, { k: 'Contacts', v: S.cts.length ? primName + (S.cts.length > 1 ? ' +' + (S.cts.length - 1) : '') : '—' },
        { k: 'Subject', v: S.title || '—' }, { k: 'Items', v: S.lines.length ? S.lines.length + ' · ' + inr(total) : '—' }, { k: 'Owner', v: S.owner + (S.ps ? ' + ' + S.ps : '') }
      ]
    };
  }
}
</script>
</body>

</html>