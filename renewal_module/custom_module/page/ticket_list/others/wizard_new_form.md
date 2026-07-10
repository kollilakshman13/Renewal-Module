<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>New Ticket Wizard — AssetIQ</title>
    <link
        href="https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600&display=swap"
        rel="stylesheet" />
    <style>
        :root {
            --bg: #f0f3fb;
            --surface: #fff;
            --surface-2: #f5f7fd;
            --surface-3: #eaedfa;
            --border: #e0e5f2;
            --border-2: #cdd4ee;
            --accent: #2f4de0;
            --accent-2: #2240cc;
            --accent-soft: rgba(47, 77, 224, .08);
            --accent-glow: rgba(47, 77, 224, .18);
            --success: #1a8f5c;
            --success-bg: rgba(26, 143, 92, .09);
            --warn: #b87800;
            --warn-bg: rgba(184, 120, 0, .09);
            --danger: #c42b2b;
            --danger-bg: rgba(196, 43, 43, .08);
            --purple: #7c3aed;
            --purple-bg: rgba(124, 58, 237, .08);
            --orange: #c25e00;
            --orange-bg: rgba(194, 94, 0, .09);
            --teal: #0b8c78;
            --teal-bg: rgba(11, 140, 120, .09);
            --muted: #97a2bf;
            --muted-2: #68748f;
            --text: #141928;
            --text-soft: #3c4464;
            --font-h: 'Syne', sans-serif;
            --font-b: 'DM Sans', sans-serif;
            --r: 12px;
            --r-sm: 7px;
            --shadow: 0 1px 3px rgba(20, 25, 46, .07), 0 6px 20px rgba(20, 25, 46, .05);
            --shadow-lg: 0 8px 40px rgba(20, 25, 46, .13);
        }

        *,
        *::before,
        *::after {
            box-sizing: border-box;
            margin: 0;
            padding: 0;
        }

        body {
            font-family: var(--font-b);
            background: var(--bg);
            color: var(--text);
            font-size: 14px;
            line-height: 1.6;
            min-height: 100vh;
            display: flex;
            flex-direction: column;
        }

        ::-webkit-scrollbar {
            width: 5px;
        }

        ::-webkit-scrollbar-track {
            background: transparent;
        }

        ::-webkit-scrollbar-thumb {
            background: var(--border-2);
            border-radius: 10px;
        }

        @keyframes fadeUp {
            from {
                opacity: 0;
                transform: translateY(12px);
            }

            to {
                opacity: 1;
                transform: translateY(0);
            }
        }

        @keyframes fadeLeft {
            from {
                opacity: 0;
                transform: translateX(20px);
            }

            to {
                opacity: 1;
                transform: translateX(0);
            }
        }

        @keyframes fadeIn {
            from {
                opacity: 0;
            }

            to {
                opacity: 1;
            }
        }

        @keyframes shake {

            0%,
            100% {
                transform: translateX(0);
            }

            25%,
            75% {
                transform: translateX(-4px);
            }

            50% {
                transform: translateX(4px);
            }
        }

        @keyframes pop {
            0% {
                transform: scale(.82);
                opacity: 0;
            }

            70% {
                transform: scale(1.04);
            }

            100% {
                transform: scale(1);
                opacity: 1;
            }
        }

        @keyframes spin {
            to {
                transform: rotate(360deg);
            }
        }

        @keyframes checkDraw {
            from {
                stroke-dashoffset: 40;
            }

            to {
                stroke-dashoffset: 0;
            }
        }

        @keyframes pulse {

            0%,
            100% {
                opacity: 1;
            }

            50% {
                opacity: .45;
            }
        }

        /* TOPBAR */
        .topbar {
            height: 54px;
            background: var(--surface);
            border-bottom: 1px solid var(--border);
            display: flex;
            align-items: center;
            padding: 0 28px;
            gap: 14px;
            box-shadow: 0 1px 4px rgba(20, 25, 46, .04);
            position: sticky;
            top: 0;
            z-index: 50;
        }

        .tb-logo {
            display: flex;
            align-items: center;
            gap: 9px;
        }

        .tb-mark {
            width: 30px;
            height: 30px;
            border-radius: 8px;
            background: var(--accent);
            display: grid;
            place-items: center;
            font-family: var(--font-h);
            font-weight: 800;
            font-size: 13px;
            color: #fff;
        }

        .tb-name {
            font-family: var(--font-h);
            font-weight: 700;
            font-size: 15px;
            color: var(--text);
            letter-spacing: -.2px;
        }

        .tb-sep {
            width: 1px;
            height: 20px;
            background: var(--border);
        }

        .tb-page {
            font-size: 13.5px;
            font-weight: 600;
            color: var(--muted-2);
        }

        .tb-right {
            margin-left: auto;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .tb-back {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 6px 14px;
            border-radius: var(--r-sm);
            border: 1px solid var(--border);
            background: transparent;
            color: var(--muted-2);
            font-family: var(--font-b);
            font-size: 13px;
            cursor: pointer;
            transition: all .15s;
        }

        .tb-back:hover {
            background: var(--surface-2);
            color: var(--text);
        }

        .tb-back svg {
            width: 14px;
            height: 14px;
        }

        .tb-agent {
            display: flex;
            align-items: center;
            gap: 7px;
            padding: 4px 10px 4px 5px;
            background: var(--surface-2);
            border: 1px solid var(--border);
            border-radius: 20px;
        }

        .tb-av {
            width: 26px;
            height: 26px;
            border-radius: 50%;
            background: linear-gradient(135deg, #2f4de0, #6d88f8);
            display: grid;
            place-items: center;
            font-size: 10px;
            font-weight: 700;
            color: #fff;
        }

        .tb-aname {
            font-size: 13px;
            font-weight: 500;
            color: var(--text);
        }

        /* LAYOUT — no left sidebar */
        .wiz-layout {
            flex: 1;
            display: grid;
            grid-template-columns: 1fr 280px;
            min-height: calc(100vh - 108px);
        }

        /* TOP HORIZONTAL STEPPER */
        .step-header {
            background: var(--surface);
            border-bottom: 1px solid var(--border);
            padding: 0 40px;
            position: sticky;
            top: 54px;
            z-index: 40;
        }

        .step-track {
            display: flex;
            align-items: stretch;
            gap: 0;
            position: relative;
        }

        .si {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 14px 0 12px;
            flex: 1;
            cursor: pointer;
            position: relative;
        }

        .si::after {
            content: "";
            position: absolute;
            top: 24px;
            left: calc(50% + 17px);
            right: calc(-50% + 17px);
            height: 2px;
            background: var(--border);
            transition: background .3s;
            z-index: 0;
        }

        .si:last-child::after {
            display: none;
        }

        .si-circle {
            width: 30px;
            height: 30px;
            border-radius: 50%;
            border: 2px solid var(--border);
            display: grid;
            place-items: center;
            font-family: var(--font-h);
            font-size: 12px;
            font-weight: 700;
            color: var(--muted);
            background: var(--surface);
            transition: all .25s;
            position: relative;
            z-index: 1;
            flex-shrink: 0;
        }

        .si-circle .chk {
            display: none;
            width: 12px;
            height: 12px;
        }

        .si-label {
            font-size: 11.5px;
            font-weight: 600;
            color: var(--muted);
            transition: color .2s;
            margin-top: 6px;
            text-align: center;
            white-space: nowrap;
        }

        .si-sub {
            font-size: 10px;
            color: var(--muted);
            margin-top: 1px;
            text-align: center;
            white-space: nowrap;
        }

        .si.done .si-circle {
            border-color: var(--success);
            background: var(--success);
            color: #fff;
        }

        .si.done .si-circle .num {
            display: none;
        }

        .si.done .si-circle .chk {
            display: block;
            stroke: #fff;
        }

        .si.done::after {
            background: var(--success);
        }

        .si.done .si-label {
            color: var(--success);
        }

        .si.active .si-circle {
            border-color: var(--accent);
            background: var(--accent);
            color: #fff;
            box-shadow: 0 0 0 4px var(--accent-soft);
        }

        .si.active .si-label {
            color: var(--accent);
            font-weight: 700;
        }

        .si.active .si-sub {
            color: var(--muted-2);
        }

        .progress-bar-wrap {
            height: 3px;
            background: var(--surface-3);
        }

        .sp-fill {
            height: 100%;
            background: linear-gradient(90deg, var(--accent), #7b8ff8);
            transition: width .4s cubic-bezier(.4, 0, .2, 1);
        }

        /* FORM AREA */
        .form-area {
            padding: 28px 36px;
            overflow-y: auto;
        }

        .step-panel {
            display: none;
        }

        .step-panel.active {
            display: block;
            animation: fadeLeft .26s ease both;
        }

        .sph-eyebrow {
            font-size: 11px;
            font-weight: 700;
            letter-spacing: .09em;
            text-transform: uppercase;
            color: var(--accent);
            margin-bottom: 6px;
        }

        .sph-title {
            font-family: var(--font-h);
            font-size: 22px;
            font-weight: 800;
            color: var(--text);
            letter-spacing: -.4px;
            margin-bottom: 5px;
        }

        .sph-desc {
            font-size: 13.5px;
            color: var(--muted-2);
            line-height: 1.6;
            margin-bottom: 26px;
        }

        /* FORM PRIMITIVES */
        .fg {
            margin-bottom: 18px;
        }

        .fg:last-child {
            margin-bottom: 0;
        }

        .flabel {
            font-size: 12.5px;
            font-weight: 600;
            color: var(--muted-2);
            margin-bottom: 5px;
            display: block;
        }

        .flabel .req {
            color: var(--danger);
            margin-left: 2px;
        }

        .flabel .opt {
            font-size: 11px;
            font-weight: 400;
            color: var(--muted);
            margin-left: 5px;
        }

        .fhint {
            font-size: 11.5px;
            color: var(--muted);
            margin-top: 3px;
        }

        .ferr {
            font-size: 11.5px;
            color: var(--danger);
            margin-top: 3px;
            display: none;
        }

        .ferr.show {
            display: block;
        }

        .fi {
            width: 100%;
            background: var(--surface);
            border: 1.5px solid var(--border);
            border-radius: var(--r-sm);
            padding: 10px 13px;
            font-family: var(--font-b);
            font-size: 13.5px;
            color: var(--text);
            outline: none;
            transition: border-color .15s, box-shadow .15s;
        }

        .fi:focus {
            border-color: var(--accent);
            box-shadow: 0 0 0 3px var(--accent-soft);
        }

        .fi::placeholder {
            color: var(--muted);
        }

        .fi.err {
            border-color: var(--danger) !important;
            animation: shake .3s ease;
        }

        .sw {
            position: relative;
        }

        .sw::after {
            content: '';
            position: absolute;
            right: 12px;
            top: 50%;
            transform: translateY(-50%);
            width: 0;
            height: 0;
            border-left: 5px solid transparent;
            border-right: 5px solid transparent;
            border-top: 5px solid var(--muted);
            pointer-events: none;
        }

        .si2 {
            width: 100%;
            background: var(--surface);
            border: 1.5px solid var(--border);
            border-radius: var(--r-sm);
            padding: 10px 34px 10px 13px;
            font-family: var(--font-b);
            font-size: 13.5px;
            color: var(--text);
            appearance: none;
            cursor: pointer;
            outline: none;
            transition: border-color .15s, box-shadow .15s;
        }

        .si2:focus {
            border-color: var(--accent);
            box-shadow: 0 0 0 3px var(--accent-soft);
        }

        .ta {
            width: 100%;
            background: var(--surface);
            border: 1.5px solid var(--border);
            border-radius: var(--r-sm);
            padding: 10px 13px;
            font-family: var(--font-b);
            font-size: 13.5px;
            color: var(--text);
            resize: vertical;
            outline: none;
            transition: border-color .15s, box-shadow .15s;
            line-height: 1.6;
        }

        .ta:focus {
            border-color: var(--accent);
            box-shadow: 0 0 0 3px var(--accent-soft);
        }

        .ta::placeholder {
            color: var(--muted);
        }

        .ta.err {
            border-color: var(--danger) !important;
        }

        .two-col {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
        }

        /* CUSTOMER SEARCH */
        .cs-wrap {
            position: relative;
        }

        .cs-irow {
            position: relative;
        }

        .cs-ico {
            position: absolute;
            left: 12px;
            top: 50%;
            transform: translateY(-50%);
            color: var(--muted);
            pointer-events: none;
        }

        .cs-ico svg {
            width: 15px;
            height: 15px;
        }

        .cs-fi {
            padding-left: 38px !important;
        }

        .cs-dd {
            position: absolute;
            top: calc(100% + 5px);
            left: 0;
            right: 0;
            background: var(--surface);
            border: 1.5px solid var(--border);
            border-radius: var(--r);
            box-shadow: var(--shadow-lg);
            z-index: 100;
            overflow: hidden;
            display: none;
            max-height: 270px;
            overflow-y: auto;
        }

        .cs-dd.open {
            display: block;
            animation: fadeIn .13s ease;
        }

        .cs-di {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px 13px;
            cursor: pointer;
            transition: background .11s;
            border-bottom: 1px solid var(--border);
        }

        .cs-di:last-child {
            border-bottom: none;
        }

        .cs-di:hover {
            background: var(--surface-2);
        }

        .cs-dav {
            width: 32px;
            height: 32px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            font-size: 11px;
            font-weight: 700;
            color: #fff;
            flex-shrink: 0;
        }

        .cs-dn {
            font-size: 13px;
            font-weight: 600;
            color: var(--text);
        }

        .cs-dm {
            font-size: 11.5px;
            color: var(--muted);
        }

        .cs-dt {
            font-size: 11px;
            font-weight: 600;
            padding: 2px 8px;
            border-radius: 20px;
            white-space: nowrap;
            margin-left: auto;
        }

        .cust-card {
            display: none;
            align-items: center;
            gap: 12px;
            padding: 12px 14px;
            background: var(--accent-soft);
            border: 1.5px solid var(--accent-glow);
            border-radius: var(--r-sm);
            margin-top: 8px;
            animation: pop .22s ease;
        }

        .cust-card.show {
            display: flex;
        }

        .cc-av2 {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            font-size: 13px;
            font-weight: 700;
            color: #fff;
            flex-shrink: 0;
        }

        .cc-n {
            font-size: 13.5px;
            font-weight: 700;
            color: var(--text);
        }

        .cc-m {
            font-size: 12px;
            color: var(--muted-2);
        }

        .cc-lnk {
            font-size: 12px;
            color: var(--accent);
            text-decoration: none;
            font-weight: 500;
        }

        .cc-chg {
            margin-left: auto;
            font-size: 12px;
            color: var(--muted-2);
            cursor: pointer;
            padding: 5px 10px;
            border-radius: 5px;
            border: 1px solid var(--border);
            background: var(--surface);
            transition: all .13s;
        }

        .cc-chg:hover {
            color: var(--accent);
        }

        /* SUBSCRIPTION CARDS */
        .sub-grid {
            display: flex;
            flex-direction: column;
            gap: 8px;
        }

        .sub-card {
            display: flex;
            align-items: center;
            gap: 11px;
            padding: 12px 14px;
            background: var(--surface);
            border: 1.5px solid var(--border);
            border-radius: var(--r-sm);
            cursor: pointer;
            transition: all .14s;
        }

        .sub-card:hover {
            border-color: var(--accent);
            background: var(--accent-soft);
        }

        .sub-card.sel {
            border-color: var(--accent);
            background: var(--accent-soft);
        }

        .sub-ic {
            width: 34px;
            height: 34px;
            border-radius: 8px;
            display: grid;
            place-items: center;
            flex-shrink: 0;
        }

        .sub-ic svg {
            width: 15px;
            height: 15px;
        }

        .sub-nm {
            font-size: 13px;
            font-weight: 600;
            color: var(--text);
        }

        .sub-sr {
            font-size: 11.5px;
            color: var(--muted);
            margin-top: 1px;
        }

        .sub-exp {
            font-size: 11.5px;
            font-weight: 600;
            white-space: nowrap;
            text-align: right;
        }

        .sub-ty {
            font-size: 10px;
            font-weight: 600;
            padding: 2px 6px;
            border-radius: 20px;
        }

        .sub-radio {
            width: 16px;
            height: 16px;
            border-radius: 50%;
            border: 1.5px solid var(--border);
            margin-left: 8px;
            flex-shrink: 0;
            transition: all .14s;
            display: grid;
            place-items: center;
        }

        .sub-card.sel .sub-radio {
            border-color: var(--accent);
            background: var(--accent);
        }

        .sub-rdot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: #fff;
            display: none;
        }

        .sub-card.sel .sub-rdot {
            display: block;
        }

        .exp-ok {
            color: var(--success);
        }

        .exp-warn {
            color: var(--warn);
        }

        .exp-dead {
            color: var(--danger);
        }

        /* DEPT GRID */
        .dept-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 8px;
        }

        .dept-btn {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 12px 14px;
            border-radius: var(--r-sm);
            border: 1.5px solid var(--border);
            cursor: pointer;
            transition: all .15s;
            background: var(--surface);
        }

        .dept-btn:hover {
            border-color: var(--accent);
            background: var(--accent-soft);
        }

        .dept-btn.sel {
            border-color: var(--accent);
            background: var(--accent-soft);
        }

        .dept-ico {
            width: 30px;
            height: 30px;
            border-radius: 7px;
            display: grid;
            place-items: center;
            flex-shrink: 0;
        }

        .dept-ico svg {
            width: 14px;
            height: 14px;
        }

        .dept-nm {
            font-size: 13px;
            font-weight: 600;
            color: var(--text);
        }

        .dept-sb {
            font-size: 11px;
            color: var(--muted);
            margin-top: 1px;
        }

        .dept-btn.sel .dept-nm {
            color: var(--accent);
        }

        .dept-chk {
            width: 16px;
            height: 16px;
            border-radius: 50%;
            border: 1.5px solid var(--border);
            margin-left: auto;
            flex-shrink: 0;
            transition: all .14s;
            display: grid;
            place-items: center;
        }

        .dept-btn.sel .dept-chk {
            border-color: var(--accent);
            background: var(--accent);
        }

        .dept-cdot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: #fff;
            display: none;
        }

        .dept-btn.sel .dept-cdot {
            display: block;
        }

        /* PRIORITY */
        .prio-grid {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 9px;
        }

        .prio-card {
            padding: 14px 10px;
            border-radius: var(--r-sm);
            border: 1.5px solid var(--border);
            text-align: center;
            cursor: pointer;
            transition: all .15s;
            background: var(--surface);
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 6px;
        }

        .prio-card:hover {
            transform: translateY(-2px);
            box-shadow: var(--shadow);
        }

        .prio-em {
            font-size: 22px;
        }

        .prio-nm {
            font-size: 12.5px;
            font-weight: 700;
        }

        .prio-sl {
            font-size: 11px;
            color: var(--muted);
        }

        .prio-card.sel {
            transform: translateY(-2px);
            box-shadow: var(--shadow);
        }

        .plow.sel {
            border-color: var(--success);
            background: var(--success-bg);
        }

        .plow.sel .prio-nm {
            color: var(--success);
        }

        .pmed.sel {
            border-color: #e0a000;
            background: var(--warn-bg);
        }

        .pmed.sel .prio-nm {
            color: var(--warn);
        }

        .phigh.sel {
            border-color: var(--danger);
            background: var(--danger-bg);
        }

        .phigh.sel .prio-nm {
            color: var(--danger);
        }

        .pcrit.sel {
            border-color: #8b0000;
            background: rgba(139, 0, 0, .07);
        }

        .pcrit.sel .prio-nm {
            color: #8b0000;
        }

        /* OEM */
        .oem-tog {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 14px 16px;
            background: var(--orange-bg);
            border: 1.5px solid rgba(194, 94, 0, .2);
            border-radius: var(--r-sm);
            cursor: pointer;
            transition: all .14s;
            user-select: none;
            width: 100%;
        }

        .oem-tog:hover {
            background: rgba(194, 94, 0, .14);
        }

        .oem-tog.on {
            background: rgba(194, 94, 0, .14);
            border-color: rgba(194, 94, 0, .35);
        }

        .oem-togico {
            width: 34px;
            height: 34px;
            border-radius: 8px;
            background: rgba(194, 94, 0, .15);
            display: grid;
            place-items: center;
            color: var(--orange);
            flex-shrink: 0;
        }

        .oem-togico svg {
            width: 16px;
            height: 16px;
        }

        .oem-togl {
            font-size: 13.5px;
            font-weight: 600;
            color: var(--orange);
        }

        .oem-togs {
            font-size: 12px;
            color: var(--muted-2);
        }

        .oem-sw {
            width: 40px;
            height: 22px;
            border-radius: 20px;
            background: var(--border);
            position: relative;
            transition: background .2s;
            flex-shrink: 0;
            margin-left: auto;
        }

        .oem-sw::after {
            content: '';
            width: 16px;
            height: 16px;
            border-radius: 50%;
            background: #fff;
            position: absolute;
            top: 3px;
            left: 3px;
            transition: transform .2s;
            box-shadow: 0 1px 3px rgba(0, 0, 0, .2);
        }

        .oem-tog.on .oem-sw {
            background: var(--orange);
        }

        .oem-tog.on .oem-sw::after {
            transform: translateX(18px);
        }

        .oem-body {
            margin-top: 12px;
            padding: 18px;
            background: rgba(255, 250, 242, .8);
            border: 1.5px solid rgba(194, 94, 0, .18);
            border-radius: var(--r-sm);
            display: none;
            flex-direction: column;
            gap: 16px;
        }

        .oem-body.open {
            display: flex;
            animation: fadeUp .2s ease both;
        }

        .vend-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 8px;
        }

        .vend-btn {
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 7px;
            padding: 13px 8px;
            border: 1.5px solid var(--border);
            border-radius: var(--r-sm);
            cursor: pointer;
            transition: all .14s;
            background: var(--surface);
        }

        .vend-btn:hover {
            border-color: var(--accent);
        }

        .vend-btn.sel {
            border-color: var(--accent);
            background: var(--accent-soft);
        }

        .vend-logo {
            width: 38px;
            height: 38px;
            border-radius: 9px;
            display: grid;
            place-items: center;
            font-size: 10px;
            font-weight: 800;
            color: #fff;
            letter-spacing: -.5px;
        }

        .vend-nm {
            font-size: 12px;
            font-weight: 600;
            color: var(--text);
            text-align: center;
        }

        .vend-tp {
            font-size: 10px;
            color: var(--muted);
            text-align: center;
        }

        .oem-type-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 7px;
        }

        .oem-tb {
            padding: 9px 12px;
            border-radius: var(--r-sm);
            border: 1.5px solid var(--border);
            font-size: 12.5px;
            font-weight: 500;
            cursor: pointer;
            transition: all .13s;
            background: var(--surface);
            color: var(--text-soft);
        }

        .oem-tb:hover {
            border-color: var(--accent);
        }

        .oem-tb.sel {
            background: var(--accent-soft);
            border-color: var(--accent);
            color: var(--accent);
            font-weight: 600;
        }

        /* ATTACHMENTS */
        .az {
            border: 2px dashed var(--border-2);
            border-radius: var(--r-sm);
            padding: 24px;
            text-align: center;
            cursor: pointer;
            transition: all .15s;
            background: var(--surface-2);
        }

        .az:hover {
            border-color: var(--accent);
            background: var(--accent-soft);
        }

        .az-ico {
            width: 42px;
            height: 42px;
            border-radius: 10px;
            background: var(--surface-3);
            display: grid;
            place-items: center;
            margin: 0 auto 10px;
            color: var(--muted);
        }

        .az-ico svg {
            width: 20px;
            height: 20px;
        }

        .az-l {
            font-size: 13.5px;
            font-weight: 600;
            color: var(--muted-2);
        }

        .az-s {
            font-size: 12px;
            color: var(--muted);
            margin-top: 3px;
        }

        .flist {
            display: flex;
            flex-direction: column;
            gap: 7px;
            margin-top: 12px;
        }

        .frow {
            display: flex;
            align-items: center;
            gap: 9px;
            padding: 9px 12px;
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: var(--r-sm);
        }

        .frico {
            width: 30px;
            height: 30px;
            border-radius: 6px;
            display: grid;
            place-items: center;
            font-size: 9px;
            font-weight: 700;
            flex-shrink: 0;
        }

        .fi-img {
            background: rgba(47, 77, 224, .13);
            color: var(--accent);
        }

        .fi-pdf {
            background: var(--danger-bg);
            color: var(--danger);
        }

        .fr-nm {
            font-size: 12.5px;
            font-weight: 500;
            color: var(--text);
            flex: 1;
        }

        .fr-sz {
            font-size: 11px;
            color: var(--muted);
        }

        .fr-del {
            background: none;
            border: none;
            cursor: pointer;
            color: var(--muted);
            padding: 3px;
            border-radius: 4px;
            transition: all .12s;
            display: grid;
            place-items: center;
        }

        .fr-del:hover {
            color: var(--danger);
            background: var(--danger-bg);
        }

        .fr-del svg {
            width: 13px;
            height: 13px;
        }

        /* REVIEW */
        .rv-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            margin-bottom: 16px;
        }

        .rv-card {
            background: var(--surface-2);
            border: 1px solid var(--border);
            border-radius: var(--r-sm);
            padding: 13px 15px;
        }

        .rv-lbl {
            font-size: 10px;
            font-weight: 700;
            letter-spacing: .07em;
            text-transform: uppercase;
            color: var(--muted);
            margin-bottom: 6px;
        }

        .rv-val {
            font-size: 13.5px;
            font-weight: 600;
            color: var(--text);
        }

        .rv-sub {
            font-size: 12px;
            color: var(--muted-2);
            margin-top: 2px;
        }

        .rv-full {
            background: var(--surface-2);
            border: 1px solid var(--border);
            border-radius: var(--r-sm);
            padding: 13px 15px;
            margin-bottom: 12px;
        }

        .rv-fl {
            font-size: 10px;
            font-weight: 700;
            letter-spacing: .07em;
            text-transform: uppercase;
            color: var(--muted);
            margin-bottom: 6px;
        }

        .rv-fv {
            font-size: 13.5px;
            color: var(--text-soft);
            line-height: 1.65;
        }

        .oem-banner {
            background: var(--orange-bg);
            border: 1px solid rgba(194, 94, 0, .2);
            border-radius: var(--r-sm);
            padding: 11px 14px;
            display: flex;
            align-items: center;
            gap: 10px;
            font-size: 13px;
            font-weight: 600;
            color: var(--orange);
            margin-bottom: 12px;
        }

        .oem-banner svg {
            width: 15px;
            height: 15px;
            flex-shrink: 0;
        }

        /* NAV */
        .step-nav {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-top: 32px;
            padding-top: 20px;
            border-top: 1px solid var(--border);
        }

        .btn {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 10px 22px;
            border-radius: var(--r-sm);
            font-family: var(--font-b);
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            border: none;
            transition: all .15s;
        }

        .btn svg {
            width: 15px;
            height: 15px;
        }

        .btn-primary {
            background: var(--accent);
            color: #fff;
        }

        .btn-primary:hover {
            background: var(--accent-2);
            transform: translateY(-1px);
        }

        .btn-ghost {
            background: transparent;
            color: var(--muted-2);
            border: 1.5px solid var(--border);
        }

        .btn-ghost:hover {
            background: var(--surface-2);
            color: var(--text);
        }

        .btn-success {
            background: var(--success);
            color: #fff;
        }

        .btn-success:hover {
            background: #147a4e;
        }

        .spinner {
            width: 17px;
            height: 17px;
            border: 2.5px solid rgba(255, 255, 255, .3);
            border-top-color: #fff;
            border-radius: 50%;
            animation: spin .7s linear infinite;
        }

        /* RIGHT SUMMARY */
        .sum-panel {
            background: var(--surface);
            border-left: 1px solid var(--border);
            padding: 22px 18px;
            display: flex;
            flex-direction: column;
            gap: 14px;
            position: sticky;
            top: 54px;
            height: calc(100vh - 54px);
            overflow-y: auto;
        }

        .sum-h {
            font-family: var(--font-h);
            font-size: 14px;
            font-weight: 800;
            color: var(--text);
            letter-spacing: -.2px;
        }

        .sum-s {
            font-size: 12px;
            color: var(--muted-2);
            margin-top: 2px;
        }

        .sum-block {
            background: var(--surface-2);
            border: 1px solid var(--border);
            border-radius: var(--r-sm);
            overflow: hidden;
        }

        .sb-hd {
            padding: 9px 12px;
            border-bottom: 1px solid var(--border);
            display: flex;
            align-items: center;
            gap: 7px;
        }

        .sb-hico {
            width: 20px;
            height: 20px;
            border-radius: 5px;
            display: grid;
            place-items: center;
        }

        .sb-hico svg {
            width: 10px;
            height: 10px;
        }

        .sb-hl {
            font-size: 10.5px;
            font-weight: 700;
            letter-spacing: .06em;
            text-transform: uppercase;
            color: var(--muted-2);
        }

        .sb-bd {
            padding: 10px 12px;
            display: flex;
            flex-direction: column;
            gap: 8px;
        }

        .sbr {
            display: flex;
            flex-direction: column;
            gap: 2px;
        }

        .sbrl {
            font-size: 10px;
            color: var(--muted);
            font-weight: 600;
            letter-spacing: .03em;
        }

        .sbrv {
            font-size: 12.5px;
            color: var(--text);
            font-weight: 500;
        }

        .sbrv.ac {
            color: var(--accent);
        }

        .sbrv.mu {
            color: var(--muted);
        }

        .sla-tbl {
            padding: 10px 12px;
            background: var(--surface-2);
            border: 1px solid var(--border);
            border-radius: var(--r-sm);
        }

        .sla-r {
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 12px;
            padding: 5px 0;
            border-bottom: 1px solid var(--border);
        }

        .sla-r:last-child {
            border-bottom: none;
            padding-bottom: 0;
        }

        .sla-rn {
            color: var(--text-soft);
            font-weight: 500;
        }

        .sla-rv {
            color: var(--accent);
            font-weight: 700;
        }

        .oem-sum-block {
            display: none;
        }

        /* SUCCESS */
        .success-ov {
            position: fixed;
            inset: 0;
            background: rgba(240, 243, 251, .97);
            display: none;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            z-index: 200;
            animation: fadeIn .3s ease;
        }

        .success-ov.show {
            display: flex;
        }

        .suc-ring {
            width: 88px;
            height: 88px;
            border-radius: 50%;
            background: var(--success-bg);
            border: 3px solid rgba(26, 143, 92, .25);
            display: grid;
            place-items: center;
            margin-bottom: 18px;
            animation: pop .4s ease both;
        }

        .suc-ring svg {
            width: 36px;
            height: 36px;
            stroke: var(--success);
            stroke-dasharray: 40;
            stroke-dashoffset: 40;
            animation: checkDraw .5s .35s ease forwards;
            fill: none;
            stroke-width: 2.5;
            stroke-linecap: round;
            stroke-linejoin: round;
        }

        .suc-title {
            font-family: var(--font-h);
            font-size: 26px;
            font-weight: 800;
            color: var(--text);
            letter-spacing: -.4px;
            margin-bottom: 5px;
        }

        .suc-id {
            font-family: var(--font-h);
            font-size: 32px;
            font-weight: 800;
            color: var(--accent);
            letter-spacing: -.5px;
            margin-bottom: 7px;
        }

        .suc-sub {
            font-size: 14px;
            color: var(--muted-2);
            text-align: center;
            max-width: 350px;
            line-height: 1.6;
            margin-bottom: 26px;
        }

        .suc-acts {
            display: flex;
            gap: 10px;
        }
    </style>
</head>

<body>

    <!-- TOPBAR -->
    <div class="topbar">
        <div class="tb-logo">
            <div class="tb-mark">A</div>
            <div class="tb-name">AssetIQ</div>
        </div>
        <div class="tb-sep"></div>
        <div class="tb-page">New Support Ticket</div>
        <div class="tb-right">
            <button class="tb-back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="15 18 9 12 15 6" />
                </svg>Back to Queue</button>
            <div class="tb-agent">
                <div class="tb-av">SB</div><span class="tb-aname">Suresh Babu</span>
            </div>
        </div>
    </div>

    <!-- TOP STEPPER -->
    <div class="step-header">
        <div class="step-track" id="steps-list">
            <div class="si active" data-step="1">
                <div class="si-circle"><span class="num">1</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="3">
                        <polyline points="20 6 9 17 4 12" />
                    </svg></div>
                <div class="si-label">Ticket Info</div>
                <div class="si-sub">Subject &amp; date</div>
            </div>
            <div class="si" data-step="2">
                <div class="si-circle"><span class="num">2</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="3">
                        <polyline points="20 6 9 17 4 12" />
                    </svg></div>
                <div class="si-label">Customer</div>
                <div class="si-sub">Customer &amp; subscription</div>
            </div>
            <div class="si" data-step="3">
                <div class="si-circle"><span class="num">3</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="3">
                        <polyline points="20 6 9 17 4 12" />
                    </svg></div>
                <div class="si-label">Classification</div>
                <div class="si-sub">Dept, category &amp; priority</div>
            </div>
            <div class="si" data-step="4">
                <div class="si-circle"><span class="num">4</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="3">
                        <polyline points="20 6 9 17 4 12" />
                    </svg></div>
                <div class="si-label">OEM Escalation</div>
                <div class="si-sub">Vendor case &amp; details</div>
            </div>
            <div class="si" data-step="5">
                <div class="si-circle"><span class="num">5</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="3">
                        <polyline points="20 6 9 17 4 12" />
                    </svg></div>
                <div class="si-label">Attachments</div>
                <div class="si-sub">Screenshots &amp; docs</div>
            </div>
            <div class="si" data-step="6">
                <div class="si-circle"><span class="num">6</span><svg class="chk" viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="3">
                        <polyline points="20 6 9 17 4 12" />
                    </svg></div>
                <div class="si-label">Review &amp; Submit</div>
                <div class="si-sub">Confirm and create</div>
            </div>
        </div>
        <div class="progress-bar-wrap">
            <div class="sp-fill" id="sp-fill" style="width:17%;"></div>
        </div>
    </div>

    <div class="wiz-layout">

        <!-- FORM AREA -->
        <div class="form-area">

            <!-- STEP 1 -->
            <div class="step-panel active" id="p1">
                <div class="sph-eyebrow">Step 1 of 6</div>
                <div class="sph-title">Ticket Information</div>
                <div class="sph-desc">Start with a clear subject and thorough description — it helps the team resolve
                    faster.</div>
                <div class="fg"><label class="flabel">Subject <span class="req">*</span></label><input class="fi"
                        id="f-subject" type="text"
                        placeholder="e.g. Dell Latitude 5540 — battery not charging beyond 42%" /><span class="ferr"
                        id="e-subject">Subject is required.</span></div>
                <div class="fg"><label class="flabel">Description <span class="req">*</span></label><textarea class="ta"
                        id="f-desc" style="min-height:120px;"
                        placeholder="Describe the issue — when it started, what was tried, error messages seen, frequency…"></textarea><span
                        class="ferr" id="e-desc">Description is required.</span></div>
                <div class="two-col">
                    <div class="fg"><label class="flabel">Date Reported <span class="req">*</span></label><input
                            class="fi" id="f-date" type="date" /></div>
                    <div class="fg"><label class="flabel">Time <span class="opt">(optional)</span></label><input
                            class="fi" id="f-time" type="time" /></div>
                </div>
                <div class="fg"><label class="flabel">Raised via Channel <span class="req">*</span></label>
                    <div class="sw"><select class="si2" id="f-channel">
                            <option value="">— How was this ticket raised? —</option>
                            <option>Customer Portal</option>
                            <option>Phone Call</option>
                            <option>Email</option>
                            <option>WhatsApp</option>
                            <option>Walk-in</option>
                            <option>Agent Created</option>
                        </select></div>
                </div>
                <div class="step-nav">
                    <div></div><button class="btn btn-primary" onclick="goNext(1)">Continue<svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2.5">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                        </svg></button>
                </div>
            </div>

            <!-- STEP 2 -->
            <div class="step-panel" id="p2">
                <div class="sph-eyebrow">Step 2 of 6</div>
                <div class="sph-title">Customer &amp; Subscription</div>
                <div class="sph-desc">Link this ticket to a customer and the product or subscription it relates to.
                </div>
                <div class="fg">
                    <label class="flabel">Customer <span class="req">*</span></label>
                    <div class="cs-wrap">
                        <div class="cs-irow">
                            <div class="cs-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                    stroke-width="2">
                                    <circle cx="11" cy="11" r="8" />
                                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                </svg></div><input class="fi cs-fi" id="f-csearch" type="text"
                                placeholder="Search by name, company or email…" oninput="searchC(this.value)"
                                onfocus="if(this.value.trim())searchC(this.value)" autocomplete="off" />
                        </div>
                        <div class="cs-dd" id="cs-dd"></div>
                    </div>
                    <div class="cust-card" id="cust-card">
                        <div class="cc-av2" id="cc-av2">KR</div>
                        <div style="flex:1;">
                            <div class="cc-n" id="cc-n">Karthik Reddy</div>
                            <div class="cc-m" id="cc-m">Infosys</div><a class="cc-lnk" id="cc-lnk" href="#"
                                onclick="return false;">↗ View Profile</a>
                        </div><button class="cc-chg" onclick="clearC()">Change</button>
                    </div>
                    <span class="ferr" id="e-cust">Please select a customer.</span>
                </div>
                <div class="fg" id="contact-grp" style="display:none;"><label class="flabel">Contact Person <span
                            class="opt">(if different)</span></label><input class="fi" id="f-contact" type="text"
                        placeholder="Name of person reporting the issue" /></div>
                <div class="fg" id="sub-grp" style="display:none;"><label class="flabel">Active Subscription / Asset
                        <span class="req">*</span></label>
                    <div class="sub-grid" id="sub-grid"></div><span class="ferr" id="e-sub">Please select a subscription
                        or asset.</span>
                </div>
                <div style="padding:14px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-sm);display:flex;align-items:center;gap:10px;"
                    id="sub-ph"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--muted)"
                        stroke-width="2">
                        <rect x="2" y="7" width="20" height="14" rx="2" />
                        <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
                    </svg><span style="font-size:13px;color:var(--muted);">Select a customer to see their active
                        subscriptions</span></div>
                <div class="step-nav"><button class="btn btn-ghost" onclick="goBack(2)"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2.5">
                            <polyline points="19 12 5 12" />
                            <polyline points="12 19 5 12 12 5" />
                        </svg>Back</button><button class="btn btn-primary" onclick="goNext(2)">Continue<svg
                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                        </svg></button></div>
            </div>

            <!-- STEP 3 -->
            <div class="step-panel" id="p3">
                <div class="sph-eyebrow">Step 3 of 6</div>
                <div class="sph-title">Classification &amp; Priority</div>
                <div class="sph-desc">Route the ticket to the right team and set urgency so SLA kicks in correctly.
                </div>
                <div class="fg">
                    <label class="flabel">Department <span class="req">*</span></label>
                    <div class="dept-grid">
                        <div class="dept-btn" data-dept="Technical" onclick="selDept(this)">
                            <div class="dept-ico" style="background:var(--accent-soft);color:var(--accent);"><svg
                                    viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path
                                        d="M14.7 6.3a1 1 0 000 1.4l1.6 1.6a1 1 0 001.4 0l3.77-3.77a6 6 0 01-7.94 7.94l-6.91 6.91a2.12 2.12 0 01-3-3l6.91-6.91a6 6 0 017.94-7.94l-3.76 3.76z" />
                                </svg></div>
                            <div>
                                <div class="dept-nm">Technical</div>
                                <div class="dept-sb">Hardware, software, network</div>
                            </div>
                            <div class="dept-chk">
                                <div class="dept-cdot"></div>
                            </div>
                        </div>
                        <div class="dept-btn" data-dept="Accounts" onclick="selDept(this)">
                            <div class="dept-ico" style="background:var(--teal-bg);color:var(--teal);"><svg
                                    viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <line x1="12" y1="1" x2="12" y2="23" />
                                    <path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
                                </svg></div>
                            <div>
                                <div class="dept-nm">Accounts &amp; Billing</div>
                                <div class="dept-sb">Invoices, payments</div>
                            </div>
                            <div class="dept-chk">
                                <div class="dept-cdot"></div>
                            </div>
                        </div>
                        <div class="dept-btn" data-dept="Sales" onclick="selDept(this)">
                            <div class="dept-ico" style="background:var(--purple-bg);color:var(--purple);"><svg
                                    viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                                </svg></div>
                            <div>
                                <div class="dept-nm">Sales</div>
                                <div class="dept-sb">Quotes, orders, renewals</div>
                            </div>
                            <div class="dept-chk">
                                <div class="dept-cdot"></div>
                            </div>
                        </div>
                        <div class="dept-btn" data-dept="Demo" onclick="selDept(this)">
                            <div class="dept-ico" style="background:var(--warn-bg);color:var(--warn);"><svg
                                    viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <rect x="2" y="3" width="20" height="14" rx="2" />
                                    <line x1="8" y1="21" x2="16" y2="21" />
                                    <line x1="12" y1="17" x2="12" y2="21" />
                                </svg></div>
                            <div>
                                <div class="dept-nm">Demo</div>
                                <div class="dept-sb">Product demonstrations</div>
                            </div>
                            <div class="dept-chk">
                                <div class="dept-cdot"></div>
                            </div>
                        </div>
                        <div class="dept-btn" data-dept="Licence" onclick="selDept(this)">
                            <div class="dept-ico" style="background:var(--orange-bg);color:var(--orange);"><svg
                                    viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <rect x="3" y="11" width="18" height="11" rx="2" />
                                    <path d="M7 11V7a5 5 0 0110 0v4" />
                                </svg></div>
                            <div>
                                <div class="dept-nm">Licence Activation</div>
                                <div class="dept-sb">Keys, activation, provisioning</div>
                            </div>
                            <div class="dept-chk">
                                <div class="dept-cdot"></div>
                            </div>
                        </div>
                        <div class="dept-btn" data-dept="Other" onclick="selDept(this)">
                            <div class="dept-ico" style="background:var(--surface-3);color:var(--muted-2);"><svg
                                    viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <circle cx="12" cy="12" r="10" />
                                    <line x1="12" y1="8" x2="12" y2="12" />
                                    <line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg></div>
                            <div>
                                <div class="dept-nm">Other</div>
                                <div class="dept-sb">Anything else</div>
                            </div>
                            <div class="dept-chk">
                                <div class="dept-cdot"></div>
                            </div>
                        </div>
                    </div>
                    <span class="ferr" id="e-dept">Please select a department.</span>
                </div>
                <div class="two-col">
                    <div class="fg"><label class="flabel">Issue Category <span class="req">*</span></label>
                        <div class="sw"><select class="si2" id="f-cat" onchange="onCatChg()">
                                <option value="">— Select category —</option>
                                <option>Hardware Fault</option>
                                <option>Software / License Issue</option>
                                <option>SaaS / Subscription Access</option>
                                <option>Network / Connectivity</option>
                                <option>Performance / Slowness</option>
                                <option>Configuration Support</option>
                                <option>Billing / Invoice Query</option>
                                <option>Renewal Request</option>
                                <option>Warranty Claim</option>
                                <option>OEM / Vendor Escalation</option>
                                <option>Other</option>
                            </select></div>
                    </div>
                    <div class="fg"><label class="flabel">Assign To</label>
                        <div class="sw"><select class="si2" id="f-assign">
                                <option selected>Suresh Babu (me)</option>
                                <option>Ananya Sharma</option>
                                <option>Ravi Menon</option>
                                <option>Deepak Nair</option>
                                <option>Kavitha Iyer</option>
                            </select></div>
                    </div>
                </div>
                <div class="fg">
                    <label class="flabel">Priority <span class="req">*</span></label>
                    <div class="prio-grid">
                        <div class="prio-card plow" onclick="selPrio(this,'Low')">
                            <div class="prio-em">🟢</div>
                            <div class="prio-nm">Low</div>
                            <div class="prio-sl">SLA 24h</div>
                        </div>
                        <div class="prio-card pmed sel" onclick="selPrio(this,'Medium')">
                            <div class="prio-em">🟡</div>
                            <div class="prio-nm">Medium</div>
                            <div class="prio-sl">SLA 8h</div>
                        </div>
                        <div class="prio-card phigh" onclick="selPrio(this,'High')">
                            <div class="prio-em">🔴</div>
                            <div class="prio-nm">High</div>
                            <div class="prio-sl">SLA 4h</div>
                        </div>
                        <div class="prio-card pcrit" onclick="selPrio(this,'Critical')">
                            <div class="prio-em">🚨</div>
                            <div class="prio-nm">Critical</div>
                            <div class="prio-sl">SLA 2h</div>
                        </div>
                    </div>
                </div>
                <div class="step-nav"><button class="btn btn-ghost" onclick="goBack(3)"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2.5">
                            <polyline points="19 12 5 12" />
                            <polyline points="12 19 5 12 12 5" />
                        </svg>Back</button><button class="btn btn-primary" onclick="goNext(3)">Continue<svg
                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                        </svg></button></div>
            </div>

            <!-- STEP 4 -->
            <div class="step-panel" id="p4">
                <div class="sph-eyebrow">Step 4 of 6</div>
                <div class="sph-title">OEM / Vendor Escalation</div>
                <div class="sph-desc">If this needs vendor involvement, enable the toggle and fill in escalation
                    details.</div>
                <div class="oem-tog" id="oem-tog" onclick="togOEM()">
                    <div class="oem-togico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                            <line x1="12" y1="2" x2="12" y2="12" />
                        </svg></div>
                    <div>
                        <div class="oem-togl">Requires OEM / Vendor Escalation</div>
                        <div class="oem-togs">Raise a case with Dell, Cisco, Microsoft, Fortinet, HP or others</div>
                    </div>
                    <div class="oem-sw"></div>
                </div>
                <div class="oem-body" id="oem-body">
                    <div class="fg" style="margin-bottom:0;"><label class="flabel">Select Vendor / OEM <span
                                class="req">*</span></label>
                        <div class="vend-grid">
                            <div class="vend-btn sel" onclick="selVend(this,'Dell')">
                                <div class="vend-logo" style="background:#0076CE;">DELL</div>
                                <div class="vend-nm">Dell Technologies</div>
                                <div class="vend-tp">ProSupport</div>
                            </div>
                            <div class="vend-btn" onclick="selVend(this,'Cisco')">
                                <div class="vend-logo" style="background:#049FD9;">CSCO</div>
                                <div class="vend-nm">Cisco Systems</div>
                                <div class="vend-tp">SmartNet</div>
                            </div>
                            <div class="vend-btn" onclick="selVend(this,'Microsoft')">
                                <div class="vend-logo" style="background:#00A4EF;">MSFT</div>
                                <div class="vend-nm">Microsoft</div>
                                <div class="vend-tp">Partner Support</div>
                            </div>
                            <div class="vend-btn" onclick="selVend(this,'HP')">
                                <div class="vend-logo" style="background:#003087;">HP</div>
                                <div class="vend-nm">HP / HPE</div>
                                <div class="vend-tp">Care Pack</div>
                            </div>
                            <div class="vend-btn" onclick="selVend(this,'Fortinet')">
                                <div class="vend-logo" style="background:#EE3124;">FNET</div>
                                <div class="vend-nm">Fortinet</div>
                                <div class="vend-tp">FortiCare</div>
                            </div>
                            <div class="vend-btn" onclick="selVend(this,'Other')">
                                <div class="vend-logo" style="background:#6b7a99;">OEM</div>
                                <div class="vend-nm">Other</div>
                                <div class="vend-tp">Specify below</div>
                            </div>
                        </div>
                    </div>
                    <div class="fg" id="other-vend-row" style="display:none;margin-bottom:0;"><label
                            class="flabel">Vendor Name <span class="req">*</span></label><input class="fi"
                            id="f-othervend" type="text" placeholder="Enter vendor name" /></div>
                    <div class="two-col">
                        <div class="fg" style="margin-bottom:0;"><label class="flabel">Contract / Support
                                ID</label><input class="fi" id="f-contract" type="text"
                                placeholder="e.g. DELLPS-9823-HYD" /><span class="fhint">ProSupport / SmartNet / Care
                                Pack number</span></div>
                        <div class="fg" style="margin-bottom:0;"><label class="flabel">Existing Vendor Case No. <span
                                    class="opt">(if any)</span></label><input class="fi" id="f-vcase" type="text"
                                placeholder="e.g. DS-78234" /></div>
                    </div>
                    <div class="fg" style="margin-bottom:0;"><label class="flabel">Escalation Type <span
                                class="req">*</span></label>
                        <div class="oem-type-grid">
                            <div class="oem-tb sel" onclick="selOEMType(this)">🔧 Hardware Replacement</div>
                            <div class="oem-tb" onclick="selOEMType(this)">🧑‍💻 On-site Technician Visit</div>
                            <div class="oem-tb" onclick="selOEMType(this)">📦 Part / Component Dispatch</div>
                            <div class="oem-tb" onclick="selOEMType(this)">🔑 License / Key Issue</div>
                            <div class="oem-tb" onclick="selOEMType(this)">☁️ Cloud / SaaS Issue</div>
                            <div class="oem-tb" onclick="selOEMType(this)">📋 Configuration / Firmware</div>
                        </div>
                    </div>
                    <div class="fg" style="margin-bottom:0;"><label class="flabel">Escalation Status</label>
                        <div class="sw"><select class="si2" id="f-oemstatus">
                                <option>Not Yet Raised</option>
                                <option selected>Case Raised — Awaiting Vendor Response</option>
                                <option>Vendor Acknowledged — SLA Running</option>
                                <option>On-site Visit Scheduled</option>
                                <option>Parts Ordered / In Transit</option>
                                <option>Part Replaced — Pending Verification</option>
                                <option>Vendor Resolved — Verifying with Customer</option>
                                <option>Closed by Vendor</option>
                            </select></div>
                    </div>
                    <div class="two-col">
                        <div class="fg" style="margin-bottom:0;"><label class="flabel">Visit Date <span class="opt">(if
                                    scheduled)</span></label><input class="fi" id="f-vdate" type="date" /></div>
                        <div class="fg" style="margin-bottom:0;"><label class="flabel">Visit Slot</label>
                            <div class="sw"><select class="si2">
                                    <option value="">— Select —</option>
                                    <option>Morning (9 AM – 12 PM)</option>
                                    <option>Afternoon (12 – 2 PM)</option>
                                    <option selected>Afternoon (2 – 5 PM)</option>
                                    <option>Evening (5 – 7 PM)</option>
                                    <option>Full Day</option>
                                </select></div>
                        </div>
                    </div>
                    <div class="two-col">
                        <div class="fg" style="margin-bottom:0;"><label class="flabel">RMA Number <span class="opt">(if
                                    any)</span></label><input class="fi" id="f-rma" type="text"
                                placeholder="e.g. RMA-DELL-20250512" /></div>
                        <div class="fg" style="margin-bottom:0;"><label class="flabel">Replacement Part</label><input
                                class="fi" id="f-part" type="text" placeholder="e.g. Dell 68Wh Battery Pack" /></div>
                    </div>
                    <div class="fg" style="margin-bottom:0;"><label class="flabel">Internal OEM Notes <span
                                class="opt">(not visible to customer)</span></label><textarea class="ta" id="f-oemnotes"
                            style="min-height:80px;background:#fffbeb;border-color:#fde68a;"
                            placeholder="Vendor SLA commitments, case history, internal tracking…"></textarea></div>
                </div>
                <div class="step-nav"><button class="btn btn-ghost" onclick="goBack(4)"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2.5">
                            <polyline points="19 12 5 12" />
                            <polyline points="12 19 5 12 12 5" />
                        </svg>Back</button><button class="btn btn-primary" onclick="goNext(4)">Continue<svg
                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                        </svg></button></div>
            </div>

            <!-- STEP 5 -->
            <div class="step-panel" id="p5">
                <div class="sph-eyebrow">Step 5 of 6</div>
                <div class="sph-title">Attachments</div>
                <div class="sph-desc">Upload screenshots, diagnostic logs or supporting documents. Optional but
                    recommended.</div>
                <div class="az" onclick="document.getElementById('file-in').click()">
                    <div class="az-ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                            <path
                                d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
                        </svg></div>
                    <div class="az-l">Click to attach or drag &amp; drop</div>
                    <div class="az-s">Screenshots, PDFs, logs — up to 10 MB each</div>
                </div>
                <input type="file" id="file-in" multiple style="display:none;" onchange="handleFiles(this.files)" />
                <div class="flist" id="flist">
                    <div class="frow">
                        <div class="frico fi-img">IMG</div>
                        <div class="fr-nm">battery_screenshot.png</div>
                        <div class="fr-sz">842 KB</div><button class="fr-del" onclick="remFile(this)"><svg
                                viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg></button>
                    </div>
                    <div class="frow">
                        <div class="frico fi-pdf">PDF</div>
                        <div class="fr-nm">dell_diagnostics.pdf</div>
                        <div class="fr-sz">1.2 MB</div><button class="fr-del" onclick="remFile(this)"><svg
                                viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <line x1="18" y1="6" x2="6" y2="18" />
                                <line x1="6" y1="6" x2="18" y2="18" />
                            </svg></button>
                    </div>
                </div>
                <div class="step-nav"><button class="btn btn-ghost" onclick="goBack(5)"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2.5">
                            <polyline points="19 12 5 12" />
                            <polyline points="12 19 5 12 12 5" />
                        </svg>Back</button><button class="btn btn-primary" onclick="goNext(5)">Review Ticket<svg
                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                            <line x1="5" y1="12" x2="19" y2="12" />
                            <polyline points="12 5 19 12 12 19" />
                        </svg></button></div>
            </div>

            <!-- STEP 6 REVIEW -->
            <div class="step-panel" id="p6">
                <div class="sph-eyebrow">Step 6 of 6</div>
                <div class="sph-title">Review &amp; Submit</div>
                <div class="sph-desc">Everything looks good? Submit to create the ticket and notify the customer.</div>
                <div class="rv-grid">
                    <div class="rv-card">
                        <div class="rv-lbl">Subject</div>
                        <div class="rv-val" id="r-subject">—</div>
                    </div>
                    <div class="rv-card">
                        <div class="rv-lbl">Date &amp; Channel</div>
                        <div class="rv-val" id="r-date">—</div>
                        <div class="rv-sub" id="r-channel">—</div>
                    </div>
                    <div class="rv-card">
                        <div class="rv-lbl">Customer</div>
                        <div class="rv-val" id="r-cust">—</div>
                        <div class="rv-sub" id="r-co">—</div>
                    </div>
                    <div class="rv-card">
                        <div class="rv-lbl">Subscription / Asset</div>
                        <div class="rv-val" id="r-sub">—</div>
                    </div>
                    <div class="rv-card">
                        <div class="rv-lbl">Department</div>
                        <div class="rv-val" id="r-dept">—</div>
                    </div>
                    <div class="rv-card">
                        <div class="rv-lbl">Category</div>
                        <div class="rv-val" id="r-cat">—</div>
                    </div>
                    <div class="rv-card">
                        <div class="rv-lbl">Priority</div>
                        <div class="rv-val" id="r-prio">Medium</div>
                    </div>
                    <div class="rv-card">
                        <div class="rv-lbl">Assigned To</div>
                        <div class="rv-val" id="r-assign">Suresh Babu</div>
                    </div>
                </div>
                <div class="rv-full">
                    <div class="rv-fl">Description</div>
                    <div class="rv-fv" id="r-desc">—</div>
                </div>
                <div class="oem-banner" id="r-oem" style="display:none;"><svg viewBox="0 0 24 24" fill="none"
                        stroke="currentColor" stroke-width="2">
                        <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                        <line x1="12" y1="2" x2="12" y2="12" />
                    </svg>OEM Escalation included — <span id="r-vend" style="margin-left:4px;"></span></div>
                <div style="padding:11px 13px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-sm);font-size:12.5px;color:var(--muted-2);"
                    id="r-att">📎 No attachments added</div>
                <div class="step-nav"><button class="btn btn-ghost" onclick="goBack(6)"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2.5">
                            <polyline points="19 12 5 12" />
                            <polyline points="12 19 5 12 12 5" />
                        </svg>Back</button><button class="btn btn-success" id="sub-btn" onclick="submitTkt()"><svg
                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <line x1="22" y1="2" x2="11" y2="13" />
                            <polygon points="22 2 15 22 11 13 2 9 22 2" />
                        </svg>Create Ticket</button></div>
            </div>

        </div><!-- /form-area -->

        <!-- RIGHT SUMMARY -->
        <div class="sum-panel">
            <div>
                <div class="sum-h">Ticket Summary</div>
                <div class="sum-s">Updates as you fill the form</div>
            </div>
            <div class="sum-block">
                <div class="sb-hd">
                    <div class="sb-hico" style="background:var(--accent-soft);color:var(--accent);"><svg
                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                        </svg></div>
                    <div class="sb-hl">Ticket Info</div>
                </div>
                <div class="sb-bd">
                    <div class="sbr">
                        <div class="sbrl">Subject</div>
                        <div class="sbrv" id="s-subj">—</div>
                    </div>
                    <div class="sbr">
                        <div class="sbrl">Channel</div>
                        <div class="sbrv mu" id="s-ch">—</div>
                    </div>
                    <div class="sbr">
                        <div class="sbrl">Date</div>
                        <div class="sbrv mu" id="s-dt">—</div>
                    </div>
                </div>
            </div>
            <div class="sum-block">
                <div class="sb-hd">
                    <div class="sb-hico" style="background:var(--teal-bg);color:var(--teal);"><svg viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                        </svg></div>
                    <div class="sb-hl">Customer</div>
                </div>
                <div class="sb-bd">
                    <div class="sbr">
                        <div class="sbrl">Name</div>
                        <div class="sbrv" id="s-cust">—</div>
                    </div>
                    <div class="sbr">
                        <div class="sbrl">Subscription</div>
                        <div class="sbrv mu" id="s-sub">—</div>
                    </div>
                </div>
            </div>
            <div class="sum-block">
                <div class="sb-hd">
                    <div class="sb-hico" style="background:var(--purple-bg);color:var(--purple);"><svg
                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg></div>
                    <div class="sb-hl">Classification</div>
                </div>
                <div class="sb-bd">
                    <div class="sbr">
                        <div class="sbrl">Department</div>
                        <div class="sbrv" id="s-dept">—</div>
                    </div>
                    <div class="sbr">
                        <div class="sbrl">Priority</div>
                        <div class="sbrv ac" id="s-prio">Medium · SLA 8h</div>
                    </div>
                    <div class="sbr">
                        <div class="sbrl">Assigned To</div>
                        <div class="sbrv mu" id="s-assign">Suresh Babu</div>
                    </div>
                </div>
            </div>
            <div class="sum-block oem-sum-block" id="s-oem-blk">
                <div class="sb-hd">
                    <div class="sb-hico" style="background:var(--orange-bg);color:var(--orange);"><svg
                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                            <line x1="12" y1="2" x2="12" y2="12" />
                        </svg></div>
                    <div class="sb-hl">OEM Escalation</div>
                </div>
                <div class="sb-bd">
                    <div class="sbr">
                        <div class="sbrl">Vendor</div>
                        <div class="sbrv" id="s-vend">Dell Technologies</div>
                    </div>
                    <div class="sbr">
                        <div class="sbrl">Type</div>
                        <div class="sbrv mu" id="s-oemt">Hardware Replacement</div>
                    </div>
                </div>
            </div>
            <div style="margin-top:auto;">
                <div class="sum-h" style="font-size:12px;margin-bottom:8px;">SLA Reference</div>
                <div class="sla-tbl">
                    <div class="sla-r"><span class="sla-rn">🚨 Critical</span><span class="sla-rv">2 hours</span></div>
                    <div class="sla-r"><span class="sla-rn">🔴 High</span><span class="sla-rv">4 hours</span></div>
                    <div class="sla-r"><span class="sla-rn">🟡 Medium</span><span class="sla-rv">8 hours</span></div>
                    <div class="sla-r"><span class="sla-rn">🟢 Low</span><span class="sla-rv">24 hours</span></div>
                </div>
            </div>
        </div>

    </div><!-- /wiz-layout -->

    <!-- SUCCESS OVERLAY -->
    <div class="success-ov" id="suc-ov">
        <div class="suc-ring"><svg viewBox="0 0 24 24">
                <polyline points="20 6 9 17 4 12" />
            </svg></div>
        <div class="suc-title">Ticket Created!</div>
        <div class="suc-id" id="suc-id">TKT-2845</div>
        <div class="suc-sub">The ticket is now in the queue and the customer has been notified. SLA clock is running.
        </div>
        <div class="suc-acts"><button class="btn btn-primary" onclick="resetWiz()"><svg viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" stroke-width="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                </svg>New Ticket</button><button class="btn btn-ghost">View Ticket</button></div>
    </div>

    <script>
        const CUSTS = [
            {
                id: 'C1', name: 'Karthik Reddy', company: 'Infosys Ltd', email: 'karthik@infosys.com', ini: 'KR', col: 'linear-gradient(135deg,#2f4de0,#6d88f8)', tier: 'Enterprise', subs: [
                    { id: 'S1', name: 'Dell Latitude 5540 Core i7', type: 'Hardware', serial: 'AST-00412', expiry: '12 Jan 2027', days: 606, st: 'ok' },
                    { id: 'S2', name: 'Microsoft 365 Business Premium (25 users)', type: 'SaaS', serial: 'LIC-M365-0041', expiry: '14 Jun 2025', days: 31, st: 'warn' },
                    { id: 'S3', name: 'Kaspersky Endpoint Security (50 nodes)', type: 'Software', serial: 'KES-50-0031', expiry: '20 Dec 2025', days: 220, st: 'ok' },
                    { id: 'S4', name: 'Dell PowerEdge R740 Server', type: 'Hardware', serial: 'AST-00344', expiry: '05 Jun 2025', days: 22, st: 'warn' },
                ]
            },
            {
                id: 'C2', name: 'Meera Joshi', company: 'TechMahindra', email: 'meera@techmahindra.com', ini: 'MJ', col: 'linear-gradient(135deg,#1a9464,#2ecc95)', tier: 'SMB', subs: [
                    { id: 'S5', name: 'HP ProLiant DL380 Gen10', type: 'Hardware', serial: 'AST-00388', expiry: '18 Mar 2026', days: 308, st: 'ok' },
                    { id: 'S6', name: 'Zoom Workplace Pro (10 hosts)', type: 'SaaS', serial: 'LIC-ZM-0022', expiry: '01 Mar 2026', days: 291, st: 'ok' },
                    { id: 'S7', name: 'Adobe Creative Cloud Teams', type: 'Software', serial: 'LIC-ACC-0019', expiry: '01 Nov 2025', days: 171, st: 'ok' },
                ]
            },
            {
                id: 'C3', name: 'Sandeep Rao', company: 'HCL Technologies', email: 'sandeep@hcl.com', ini: 'SR', col: 'linear-gradient(135deg,#7c3aed,#a78bfa)', tier: 'Enterprise', subs: [
                    { id: 'S8', name: 'Cisco Catalyst 9200 Switch', type: 'Networking', serial: 'AST-00401', expiry: '22 Aug 2026', days: 465, st: 'ok' },
                    { id: 'S9', name: 'Fortinet FortiGate 60F', type: 'Networking', serial: 'AST-00419', expiry: '03 Feb 2027', days: 635, st: 'ok' },
                ]
            },
            {
                id: 'C4', name: 'Preethi Nair', company: 'Wipro Ltd', email: 'preethi@wipro.com', ini: 'PN', col: 'linear-gradient(135deg,#b87800,#f5a623)', tier: 'Enterprise', subs: [
                    { id: 'S10', name: 'Microsoft Azure Pay-As-You-Go', type: 'SaaS', serial: 'AZ-PAYG-0038', expiry: '31 Dec 2025', days: 231, st: 'ok' },
                    { id: 'S11', name: 'Tally Prime Multi-User', type: 'Software', serial: 'TALLYP-0008', expiry: 'Perpetual', days: 9999, st: 'ok' },
                ]
            },
            {
                id: 'C5', name: 'Arjun Pillai', company: 'Mphasis', email: 'arjun@mphasis.com', ini: 'AP', col: 'linear-gradient(135deg,#0b8c78,#34d399)', tier: 'SMB', subs: [
                    { id: 'S12', name: 'Adobe Creative Cloud (5 seats)', type: 'Software', serial: 'LIC-ACC-0019', expiry: '01 Nov 2025', days: 171, st: 'ok' },
                ]
            },
        ];
        const SUBIC = { Hardware: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/>', Software: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>', SaaS: '<path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z"/>', Networking: '<rect x="2" y="2" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/><rect x="9" y="16" width="6" height="6" rx="1"/><line x1="5" y1="8" x2="5" y2="14"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="5" y1="14" x2="12" y2="19"/><line x1="19" y1="14" x2="12" y2="19"/>' };
        const SUBBG = { Hardware: 'rgba(47,77,224,.1)', Software: 'rgba(18,119,196,.1)', SaaS: 'rgba(26,143,92,.1)', Networking: 'rgba(184,120,0,.1)' };
        const SUBCOL = { Hardware: '#2f4de0', Software: '#1277c4', SaaS: '#1a8f5c', Networking: '#b87800' };

        let cs = 1, activeCust = null, activeSub = null, activeDept = null, activePrio = 'Medium', oemOn = false, activeVend = 'Dell', tktN = 2845;

        function setStep(s) {
            document.querySelectorAll('.step-panel').forEach(p => p.classList.remove('active'));
            document.getElementById('p' + s).classList.add('active');
            document.querySelectorAll('.si').forEach(item => {
                const n = parseInt(item.dataset.step);
                item.classList.remove('active', 'done');
                if (n < s) item.classList.add('done');
                else if (n === s) item.classList.add('active');
            });
            const pct = Math.round(s / 6 * 100);
            document.getElementById('sp-fill').style.width = pct + '%';
            cs = s;
            document.querySelector('.form-area').scrollTop = 0;
            if (s === 6) buildReview();
        }

        function goNext(s) { if (validate(s)) setStep(s + 1); }
        function goBack(s) { setStep(s - 1); }

        function gv(id) { return document.getElementById(id).value.trim(); }
        function shErr(fid, eid) { const el = document.getElementById(fid); if (el) { el.classList.add('err'); setTimeout(() => el.classList.remove('err'), 800); } document.getElementById(eid).classList.add('show'); }
        function clErr(fid, eid) { if (fid && document.getElementById(fid)) document.getElementById(fid).classList.remove('err'); if (eid && document.getElementById(eid)) document.getElementById(eid).classList.remove('show'); }
        function upd(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }

        function validate(s) {
            let ok = true;
            if (s === 1) {
                if (!gv('f-subject')) { shErr('f-subject', 'e-subject'); ok = false; } else clErr('f-subject', 'e-subject');
                if (!gv('f-desc')) { shErr('f-desc', 'e-desc'); ok = false; } else clErr('f-desc', 'e-desc');
                if (ok) {
                    const sub = gv('f-subject');
                    upd('s-subj', sub.length > 38 ? sub.slice(0, 38) + '…' : sub);
                    upd('s-ch', gv('f-channel') || '—');
                    upd('s-dt', document.getElementById('f-date').value || '—');
                }
            }
            if (s === 2) {
                if (!activeCust) { document.getElementById('e-cust').classList.add('show'); ok = false; } else clErr(null, 'e-cust');
                if (!activeSub) { document.getElementById('e-sub').classList.add('show'); ok = false; } else clErr(null, 'e-sub');
                if (ok) { upd('s-cust', activeCust.name); upd('s-sub', activeSub ? activeSub.name.slice(0, 28) + '…' : '—'); }
            }
            if (s === 3) {
                if (!activeDept) { document.getElementById('e-dept').classList.add('show'); ok = false; } else clErr(null, 'e-dept');
                if (ok) {
                    upd('s-dept', activeDept);
                    const slaM = { Low: '24h', Medium: '8h', High: '4h', Critical: '2h' };
                    upd('s-prio', activePrio + ' · SLA ' + slaM[activePrio]);
                    upd('s-assign', document.getElementById('f-assign').value);
                }
            }
            if (s === 4) { document.getElementById('s-oem-blk').style.display = oemOn ? 'block' : 'none'; }
            return ok;
        }

        /* CUSTOMER */
        function searchC(q) {
            const dd = document.getElementById('cs-dd');
            if (!q.trim()) { dd.classList.remove('open'); return; }
            const res = CUSTS.filter(c => c.name.toLowerCase().includes(q.toLowerCase()) || c.company.toLowerCase().includes(q.toLowerCase()) || c.email.toLowerCase().includes(q.toLowerCase()));
            dd.innerHTML = res.length ? res.map(c => `<div class="cs-di" onclick="pickC('${c.id}')"><div class="cs-dav" style="background:${c.col};">${c.ini}</div><div><div class="cs-dn">${c.name}</div><div class="cs-dm">${c.company} · ${c.email}</div></div><span class="cs-dt" style="background:${c.tier === 'Enterprise' ? 'var(--accent-soft)' : 'var(--success-bg)'};color:${c.tier === 'Enterprise' ? 'var(--accent)' : 'var(--success)'};">${c.tier}</span></div>`).join('') : '<div style="padding:12px 14px;font-size:13px;color:var(--muted);">No customers found</div>';
            dd.classList.add('open');
        }

        function pickC(id) {
            activeCust = CUSTS.find(c => c.id === id); activeSub = null;
            document.getElementById('f-csearch').style.display = 'none';
            document.getElementById('cs-dd').classList.remove('open');
            const card = document.getElementById('cust-card'); card.classList.add('show');
            document.getElementById('cc-av2').textContent = activeCust.ini; document.getElementById('cc-av2').style.background = activeCust.col;
            document.getElementById('cc-n').textContent = activeCust.name;
            document.getElementById('cc-m').textContent = `${activeCust.company} · ${activeCust.email}`;
            document.getElementById('cc-lnk').textContent = '↗ View ' + activeCust.name + "'s Profile";
            document.getElementById('contact-grp').style.display = 'flex';
            document.getElementById('sub-ph').style.display = 'none';
            document.getElementById('sub-grp').style.display = 'flex';
            clErr(null, 'e-cust');
            buildSubs();
        }

        function clearC() {
            activeCust = null; activeSub = null;
            document.getElementById('f-csearch').style.display = 'block'; document.getElementById('f-csearch').value = '';
            document.getElementById('cust-card').classList.remove('show');
            document.getElementById('contact-grp').style.display = 'none';
            document.getElementById('sub-grp').style.display = 'none';
            document.getElementById('sub-ph').style.display = 'flex';
        }

        function buildSubs() {
            const g = document.getElementById('sub-grid');
            g.innerHTML = activeCust.subs.map(s => {
                const expL = s.days >= 9999 ? 'Perpetual' : s.days < 0 ? 'EXPIRED' : s.days <= 60 ? '⚠ ' + s.days + 'd left' : 'Valid till ' + s.expiry;
                const expC = s.days >= 9999 || s.st === 'ok' ? 'exp-ok' : s.days <= 60 ? 'exp-warn' : 'exp-dead';
                return `<div class="sub-card" onclick="pickSub(this,'${s.id}')">
      <div class="sub-ic" style="background:${SUBBG[s.type]};color:${SUBCOL[s.type]};"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${SUBIC[s.type]}</svg></div>
      <div style="flex:1;"><div class="sub-nm">${s.name}</div><div class="sub-sr">${s.serial}</div></div>
      <div style="text-align:right;"><span class="sub-ty" style="background:${SUBBG[s.type]};color:${SUBCOL[s.type]};">${s.type}</span><div class="sub-exp ${expC}" style="margin-top:4px;">${expL}</div></div>
      <div class="sub-radio"><div class="sub-rdot"></div></div>
    </div>`;
            }).join('');
        }

        function pickSub(el, id) {
            document.querySelectorAll('.sub-card').forEach(c => c.classList.remove('sel'));
            el.classList.add('sel');
            activeSub = activeCust.subs.find(s => s.id === id);
            clErr(null, 'e-sub');
        }

        document.addEventListener('click', e => { if (!e.target.closest('.cs-wrap')) document.getElementById('cs-dd').classList.remove('open'); });

        /* DEPT */
        function selDept(el) {
            document.querySelectorAll('.dept-btn').forEach(b => b.classList.remove('sel'));
            el.classList.add('sel'); activeDept = el.dataset.dept;
            clErr(null, 'e-dept'); upd('s-dept', activeDept);
        }

        /* PRIORITY */
        function selPrio(el, n) {
            document.querySelectorAll('.prio-card').forEach(c => c.classList.remove('sel'));
            el.classList.add('sel'); activePrio = n;
            const m = { Low: '24h', Medium: '8h', High: '4h', Critical: '2h' };
            upd('s-prio', n + ' · SLA ' + m[n]);
        }

        /* OEM */
        function togOEM() {
            oemOn = !oemOn;
            document.getElementById('oem-tog').classList.toggle('on', oemOn);
            document.getElementById('oem-body').classList.toggle('open', oemOn);
            document.getElementById('s-oem-blk').style.display = oemOn ? 'block' : 'none';
        }
        function selVend(el, n) {
            document.querySelectorAll('.vend-btn').forEach(b => b.classList.remove('sel'));
            el.classList.add('sel'); activeVend = n;
            document.getElementById('other-vend-row').style.display = n === 'Other' ? 'flex' : 'none';
            upd('s-vend', n === 'Other' ? 'Other / Specify' : n);
        }
        function selOEMType(el) {
            document.querySelectorAll('.oem-tb').forEach(b => b.classList.remove('sel'));
            el.classList.add('sel'); upd('s-oemt', el.textContent.trim());
        }
        function onCatChg() {
            if (document.getElementById('f-cat').value === 'OEM / Vendor Escalation' && !oemOn) togOEM();
        }

        /* FILES */
        function handleFiles(files) {
            const list = document.getElementById('flist');
            Array.from(files).forEach(f => {
                const ext = f.name.split('.').pop().toLowerCase();
                const isI = ['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext);
                const d = document.createElement('div'); d.className = 'frow';
                d.innerHTML = `<div class="frico ${isI ? 'fi-img' : 'fi-pdf'}">${ext.toUpperCase().slice(0, 3)}</div><div class="fr-nm">${f.name}</div><div class="fr-sz">${(f.size / 1024).toFixed(0)} KB</div><button class="fr-del" onclick="remFile(this)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>`;
                list.appendChild(d);
            });
        }
        function remFile(btn) { btn.closest('.frow').remove(); }

        /* REVIEW */
        function buildReview() {
            upd('r-subject', gv('f-subject') || '—');
            upd('r-date', document.getElementById('f-date').value || '—');
            upd('r-channel', gv('f-channel') || '—');
            if (activeCust) { upd('r-cust', activeCust.name); upd('r-co', activeCust.company); }
            upd('r-sub', activeSub ? activeSub.name : '—');
            upd('r-dept', activeDept || '—');
            upd('r-cat', document.getElementById('f-cat').value || '—');
            upd('r-prio', activePrio); upd('r-assign', document.getElementById('f-assign').value);
            upd('r-desc', gv('f-desc') || '—');
            const fc = document.querySelectorAll('.frow').length;
            upd('r-att', fc ? '📎 ' + fc + ' file(s) attached' : '📎 No attachments added');
            const ob = document.getElementById('r-oem');
            ob.style.display = oemOn ? 'flex' : 'none';
            if (oemOn) upd('r-vend', activeVend + ' support');
        }

        /* SUBMIT */
        function submitTkt() {
            const btn = document.getElementById('sub-btn');
            btn.innerHTML = '<div class="spinner"></div> Creating…'; btn.disabled = true;
            setTimeout(() => {
                document.getElementById('suc-id').textContent = 'TKT-' + tktN++;
                document.getElementById('suc-ov').classList.add('show');
            }, 1500);
        }

        function resetWiz() {
            document.getElementById('suc-ov').classList.remove('show');
            const btn = document.getElementById('sub-btn');
            btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>Create Ticket';
            btn.disabled = false;
            ['f-subject', 'f-desc', 'f-time', 'f-contact', 'f-contract', 'f-vcase', 'f-rma', 'f-part', 'f-oemnotes'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
            document.getElementById('f-date').valueAsDate = new Date();
            document.getElementById('f-channel').selectedIndex = 0;
            document.getElementById('f-cat').selectedIndex = 0;
            clearC();
            activeDept = null; activePrio = 'Medium'; oemOn = false; activeVend = 'Dell';
            document.querySelectorAll('.dept-btn,.prio-card,.vend-btn,.oem-tb').forEach(el => el.classList.remove('sel'));
            document.querySelector('.pmed').classList.add('sel');
            document.querySelector('.vend-btn').classList.add('sel');
            document.querySelector('.oem-tb').classList.add('sel');
            document.getElementById('oem-tog').classList.remove('on');
            document.getElementById('oem-body').classList.remove('open');
            document.getElementById('s-oem-blk').style.display = 'none';
            document.getElementById('flist').innerHTML = '';
            ['s-subj', 's-ch', 's-dt', 's-cust', 's-sub', 's-dept'].forEach(id => upd(id, '—'));
            upd('s-prio', 'Medium · SLA 8h'); upd('s-assign', 'Suresh Babu');
            setStep(1);
        }

        document.getElementById('f-date').valueAsDate = new Date();
    </script>
</body>

</html>