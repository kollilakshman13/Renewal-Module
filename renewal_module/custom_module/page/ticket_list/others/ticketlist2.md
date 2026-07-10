<!DOCTYPE html>
<html lang="en">

<head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Agent Portal — AssetIQ Support</title>
    <link
        href="https://fonts.googleapis.com/css2?family=Syne:wght@400;500;600;700;800&family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,600;1,9..40,400&display=swap"
        rel="stylesheet" />
    <style>
        /* ═══════════════════════ TOKENS ═══════════════════════ */
        :root {
            --bg: #f1f4fa;
            --surface: #ffffff;
            --surface-2: #f6f8fd;
            --surface-3: #edf0f9;
            --border: #e2e7f3;
            --border-2: #d8dff0;
            --accent: #2f4de0;
            --accent-2: #2240cc;
            --accent-soft: rgba(47, 77, 224, 0.07);
            --accent-glow: rgba(47, 77, 224, 0.14);
            --teal: #0f8f7a;
            --teal-bg: rgba(15, 143, 122, 0.08);
            --warn: #b87800;
            --warn-bg: rgba(224, 160, 0, 0.09);
            --danger: #c42b2b;
            --danger-bg: rgba(196, 43, 43, 0.08);
            --success: #1a8f5c;
            --success-bg: rgba(26, 143, 92, 0.09);
            --purple: #7c3aed;
            --purple-bg: rgba(124, 58, 237, 0.08);
            --muted: #97a2bf;
            --muted-2: #68748f;
            --text: #141928;
            --text-soft: #3c4464;
            --font-h: 'Syne', sans-serif;
            --font-b: 'DM Sans', sans-serif;
            --r: 10px;
            --r-sm: 6px;
            --r-lg: 14px;
            --shadow: 0 1px 3px rgba(20, 25, 40, 0.07), 0 4px 14px rgba(20, 25, 40, 0.04);
            --shadow-md: 0 4px 20px rgba(20, 25, 40, 0.10);
            --shadow-lg: 0 8px 32px rgba(20, 25, 40, 0.13);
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
        }

        ::-webkit-scrollbar {
            width: 5px;
            height: 5px;
        }

        ::-webkit-scrollbar-track {
            background: transparent;
        }

        ::-webkit-scrollbar-thumb {
            background: var(--border-2);
            border-radius: 10px;
        }

        /* ─── PAGE SWITCHING ─── */
        .page {
            display: none;
        }

        .page.active {
            display: flex;
        }

        /* ─── ANIMATIONS ─── */
        @keyframes fadeUp {
            from {
                opacity: 0;
                transform: translateY(10px);
            }

            to {
                opacity: 1;
                transform: translateY(0);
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

        @keyframes pulse {

            0%,
            100% {
                opacity: 1;
            }

            50% {
                opacity: .5;
            }
        }

        .au {
            animation: fadeUp .32s ease both;
        }

        .ai {
            animation: fadeIn .25s ease both;
        }

        /* ─── SHARED PRIMITIVES ─── */
        .btn {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            padding: 8px 16px;
            border-radius: var(--r-sm);
            font-family: var(--font-b);
            font-size: 13.5px;
            font-weight: 500;
            cursor: pointer;
            border: none;
            transition: all .16s;
            text-decoration: none;
        }

        .btn svg {
            width: 14px;
            height: 14px;
            flex-shrink: 0;
        }

        .btn-primary {
            background: var(--accent);
            color: #fff;
        }

        .btn-primary:hover {
            background: var(--accent-2);
        }

        .btn-ghost {
            background: transparent;
            color: var(--text-soft);
            border: 1px solid var(--border);
        }

        .btn-ghost:hover {
            background: var(--surface-2);
            color: var(--text);
        }

        .btn-soft {
            background: var(--accent-soft);
            color: var(--accent);
            border: 1px solid var(--accent-glow);
        }

        .btn-soft:hover {
            background: var(--accent-glow);
        }

        .btn-success {
            background: var(--success-bg);
            color: var(--success);
            border: 1px solid rgba(26, 143, 92, .18);
        }

        .btn-success:hover {
            background: rgba(26, 143, 92, .14);
        }

        .btn-warn {
            background: var(--warn-bg);
            color: var(--warn);
            border: 1px solid rgba(224, 160, 0, .2);
        }

        .btn-danger {
            background: var(--danger-bg);
            color: var(--danger);
            border: 1px solid rgba(196, 43, 43, .18);
        }

        .btn-sm {
            padding: 5px 12px;
            font-size: 12.5px;
        }

        .btn-lg {
            padding: 11px 26px;
            font-size: 15px;
            font-weight: 600;
        }

        .btn-full {
            width: 100%;
            justify-content: center;
        }

        .btn-icon {
            width: 32px;
            height: 32px;
            padding: 0;
            justify-content: center;
            border-radius: var(--r-sm);
            border: 1px solid var(--border);
            background: transparent;
            color: var(--muted-2);
            cursor: pointer;
            transition: all .15s;
        }

        .btn-icon:hover {
            background: var(--surface-2);
            color: var(--accent);
            border-color: var(--accent);
        }

        .btn-icon svg {
            width: 14px;
            height: 14px;
        }

        .badge {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 3px 10px;
            border-radius: 20px;
            font-size: 11.5px;
            font-weight: 600;
        }

        .badge-dot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
        }

        .b-open {
            background: var(--accent-soft);
            color: var(--accent);
        }

        .b-open .badge-dot {
            background: var(--accent);
        }

        .b-inprog {
            background: var(--warn-bg);
            color: var(--warn);
        }

        .b-inprog .badge-dot {
            background: #e0a000;
            animation: pulse 1.8s infinite;
        }

        .b-resolved {
            background: var(--success-bg);
            color: var(--success);
        }

        .b-resolved .badge-dot {
            background: var(--success);
        }

        .b-closed {
            background: var(--surface-3);
            color: var(--muted-2);
        }

        .b-closed .badge-dot {
            background: var(--muted);
        }

        .b-pending {
            background: var(--purple-bg);
            color: var(--purple);
        }

        .b-pending .badge-dot {
            background: var(--purple);
        }

        .p-high {
            background: var(--danger-bg);
            color: var(--danger);
        }

        .p-medium {
            background: var(--warn-bg);
            color: var(--warn);
        }

        .p-low {
            background: var(--success-bg);
            color: var(--success);
        }

        .p-critical {
            background: rgba(196, 43, 43, .15);
            color: #a01010;
            border: 1px solid rgba(196, 43, 43, .25);
        }

        .card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: var(--r);
            box-shadow: var(--shadow);
        }

        .card-head {
            padding: 13px 20px;
            border-bottom: 1px solid var(--border);
            display: flex;
            align-items: center;
            justify-content: space-between;
        }

        .card-title {
            font-family: var(--font-h);
            font-size: 13.5px;
            font-weight: 700;
            color: var(--text);
        }

        .form-input {
            width: 100%;
            background: var(--surface);
            border: 1.5px solid var(--border);
            border-radius: var(--r-sm);
            padding: 10px 14px;
            font-family: var(--font-b);
            font-size: 14px;
            color: var(--text);
            outline: none;
            transition: border-color .15s, box-shadow .15s;
        }

        .form-input:focus {
            border-color: var(--accent);
            box-shadow: 0 0 0 3px var(--accent-soft);
        }

        .form-input::placeholder {
            color: var(--muted);
        }

        .form-label {
            display: block;
            font-size: 12.5px;
            font-weight: 500;
            color: var(--muted-2);
            margin-bottom: 5px;
        }

        .form-group {
            margin-bottom: 16px;
        }

        .select-input {
            width: 100%;
            background: var(--surface);
            border: 1.5px solid var(--border);
            border-radius: var(--r-sm);
            padding: 9px 12px;
            font-family: var(--font-b);
            font-size: 13.5px;
            color: var(--text);
            appearance: none;
            cursor: pointer;
            outline: none;
            transition: border-color .15s;
        }

        .select-input:focus {
            border-color: var(--accent);
        }

        .textarea-input {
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
            min-height: 88px;
            transition: border-color .15s;
        }

        .textarea-input:focus {
            border-color: var(--accent);
        }

        .textarea-input::placeholder {
            color: var(--muted);
        }

        .tag {
            background: var(--surface-3);
            border: 1px solid var(--border);
            border-radius: 4px;
            padding: 2px 9px;
            font-size: 11.5px;
            color: var(--muted-2);
            font-weight: 500;
        }

        /* ═══════════════════════════════════════════
   PAGE 1 — AGENT LOGIN
═══════════════════════════════════════════ */
        #page-login {
            min-height: 100vh;
            flex-direction: row;
        }

        .login-left {
            width: 42%;
            background: var(--surface);
            border-right: 1px solid var(--border);
            display: flex;
            flex-direction: column;
            padding: 48px 52px;
            position: relative;
        }

        .login-left-deco {
            position: absolute;
            top: 0;
            right: 0;
            bottom: 0;
            width: 1px;
            background: linear-gradient(180deg, transparent, var(--accent-glow) 40%, var(--accent-glow) 60%, transparent);
        }

        .login-logo {
            display: flex;
            align-items: center;
            gap: 11px;
            margin-bottom: 52px;
        }

        .login-logo-mark {
            width: 38px;
            height: 38px;
            border-radius: 10px;
            background: var(--accent);
            display: grid;
            place-items: center;
            font-family: var(--font-h);
            font-weight: 800;
            font-size: 17px;
            color: #fff;
            box-shadow: 0 4px 16px var(--accent-glow);
        }

        .login-logo-name {
            font-family: var(--font-h);
            font-weight: 700;
            font-size: 19px;
            color: var(--text);
            letter-spacing: -.3px;
        }

        .login-logo-tag {
            font-size: 10px;
            font-weight: 600;
            letter-spacing: .06em;
            text-transform: uppercase;
            color: var(--accent);
            background: var(--accent-soft);
            border: 1px solid var(--accent-glow);
            border-radius: 20px;
            padding: 2px 9px;
        }

        .login-heading {
            font-family: var(--font-h);
            font-size: 30px;
            font-weight: 800;
            color: var(--text);
            line-height: 1.2;
            margin-bottom: 10px;
            letter-spacing: -.5px;
        }

        .login-sub {
            font-size: 14px;
            color: var(--muted-2);
            margin-bottom: 36px;
            line-height: 1.6;
        }

        .login-form-wrap {
            flex: 1;
        }

        .demo-agents {
            display: flex;
            flex-direction: column;
            gap: 8px;
            margin-top: 6px;
        }

        .demo-agent-btn {
            display: flex;
            align-items: center;
            gap: 11px;
            padding: 11px 14px;
            border-radius: var(--r);
            background: var(--surface-2);
            border: 1.5px solid var(--border);
            cursor: pointer;
            transition: all .16s;
        }

        .demo-agent-btn:hover {
            border-color: var(--accent);
            background: var(--accent-soft);
        }

        .demo-agent-av {
            width: 34px;
            height: 34px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            font-size: 12px;
            font-weight: 700;
            color: #fff;
            flex-shrink: 0;
        }

        .demo-agent-name {
            font-size: 13.5px;
            font-weight: 600;
            color: var(--text);
        }

        .demo-agent-role {
            font-size: 11.5px;
            color: var(--muted);
        }

        .demo-agent-meta {
            display: flex;
            align-items: center;
            gap: 6px;
            margin-left: auto;
        }

        .login-divider {
            text-align: center;
            font-size: 12px;
            color: var(--muted);
            margin: 20px 0;
            position: relative;
        }

        .login-divider::before,
        .login-divider::after {
            content: '';
            position: absolute;
            top: 50%;
            height: 1px;
            background: var(--border);
            width: 38%;
        }

        .login-divider::before {
            left: 0;
        }

        .login-divider::after {
            right: 0;
        }

        /* Right panel: stats preview */
        .login-right {
            flex: 1;
            background: linear-gradient(155deg, #1a2770 0%, #2638b8 55%, #3a52d8 100%);
            display: flex;
            flex-direction: column;
            justify-content: center;
            padding: 60px 52px;
            position: relative;
            overflow: hidden;
        }

        .login-right::before {
            content: '';
            position: absolute;
            inset: 0;
            background: radial-gradient(ellipse at 80% 20%, rgba(255, 255, 255, .08) 0%, transparent 55%),
                radial-gradient(ellipse at 15% 85%, rgba(255, 255, 255, .05) 0%, transparent 45%);
        }

        .login-right-grid {
            position: absolute;
            inset: 0;
            background-image: linear-gradient(rgba(255, 255, 255, .04) 1px, transparent 1px),
                linear-gradient(90deg, rgba(255, 255, 255, .04) 1px, transparent 1px);
            background-size: 44px 44px;
        }

        .login-right-content {
            position: relative;
            z-index: 1;
        }

        .login-right-tag {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            background: rgba(255, 255, 255, .12);
            border: 1px solid rgba(255, 255, 255, .2);
            border-radius: 20px;
            padding: 5px 14px;
            font-size: 12px;
            font-weight: 600;
            color: rgba(255, 255, 255, .9);
            letter-spacing: .04em;
            margin-bottom: 24px;
        }

        .login-right-tag span {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: #4ade80;
            animation: pulse 1.5s infinite;
        }

        .login-right-h {
            font-family: var(--font-h);
            font-size: 32px;
            font-weight: 800;
            color: #fff;
            line-height: 1.2;
            margin-bottom: 14px;
            letter-spacing: -.5px;
        }

        .login-right-h em {
            color: rgba(255, 255, 255, .45);
            font-style: normal;
        }

        .login-right-p {
            font-size: 14.5px;
            color: rgba(255, 255, 255, .65);
            line-height: 1.7;
            max-width: 360px;
            margin-bottom: 40px;
        }

        .stat-cards {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 12px;
            margin-bottom: 32px;
        }

        .stat-card {
            background: rgba(255, 255, 255, .1);
            border: 1px solid rgba(255, 255, 255, .15);
            border-radius: var(--r);
            padding: 16px 18px;
            backdrop-filter: blur(6px);
        }

        .stat-card-val {
            font-family: var(--font-h);
            font-size: 28px;
            font-weight: 800;
            color: #fff;
            letter-spacing: -.5px;
        }

        .stat-card-label {
            font-size: 12px;
            color: rgba(255, 255, 255, .6);
            font-weight: 500;
            margin-top: 2px;
        }

        .stat-card-sub {
            font-size: 11px;
            color: rgba(255, 255, 255, .4);
            margin-top: 6px;
        }

        .stat-card-sub .hi {
            color: #4ade80;
            font-weight: 600;
        }

        .stat-card-sub .lo {
            color: #fbbf24;
            font-weight: 600;
        }

        .sla-bar {
            background: rgba(255, 255, 255, .1);
            border: 1px solid rgba(255, 255, 255, .15);
            border-radius: var(--r);
            padding: 14px 16px;
            backdrop-filter: blur(6px);
        }

        .sla-bar-label {
            font-size: 12px;
            color: rgba(255, 255, 255, .6);
            margin-bottom: 8px;
            font-weight: 500;
        }

        .sla-bar-track {
            height: 6px;
            background: rgba(255, 255, 255, .15);
            border-radius: 10px;
            overflow: hidden;
        }

        .sla-bar-fill {
            height: 100%;
            border-radius: 10px;
            background: linear-gradient(90deg, #4ade80, #86efac);
        }

        .sla-bar-meta {
            display: flex;
            justify-content: space-between;
            margin-top: 5px;
            font-size: 11px;
            color: rgba(255, 255, 255, .5);
        }

        /* ═══════════════════════════════════════════
   AGENT SHELL (pages 2 & 3)
═══════════════════════════════════════════ */
        .agent-shell {
            flex-direction: row;
            min-height: 100vh;
        }

        /* Sidebar */
        .agent-sidebar {
            width: 228px;
            flex-shrink: 0;
            background: var(--surface);
            border-right: 1px solid var(--border);
            display: flex;
            flex-direction: column;
            position: sticky;
            top: 0;
            height: 100vh;
            overflow-y: auto;
        }

        .sb-logo {
            padding: 20px 18px 16px;
            border-bottom: 1px solid var(--border);
            display: flex;
            align-items: center;
            gap: 10px;
        }

        .sb-logo-mark {
            width: 32px;
            height: 32px;
            border-radius: 8px;
            background: var(--accent);
            display: grid;
            place-items: center;
            font-family: var(--font-h);
            font-weight: 800;
            font-size: 14px;
            color: #fff;
        }

        .sb-logo-name {
            font-family: var(--font-h);
            font-weight: 700;
            font-size: 16px;
            color: var(--text);
            letter-spacing: -.2px;
        }

        .sb-logo-tag {
            font-size: 9.5px;
            color: var(--muted);
            font-weight: 500;
            letter-spacing: .04em;
        }

        .sb-nav {
            padding: 14px 10px;
            flex: 1;
        }

        .sb-section {
            font-size: 10px;
            font-weight: 700;
            letter-spacing: .08em;
            text-transform: uppercase;
            color: var(--muted);
            padding: 10px 8px 5px;
        }

        .sb-item {
            display: flex;
            align-items: center;
            gap: 9px;
            padding: 9px 10px;
            border-radius: var(--r-sm);
            color: var(--muted-2);
            cursor: pointer;
            font-size: 13.5px;
            font-weight: 400;
            transition: all .14s;
            margin-bottom: 1px;
            border: none;
            background: transparent;
            width: 100%;
            text-align: left;
        }

        .sb-item svg {
            width: 16px;
            height: 16px;
            flex-shrink: 0;
        }

        .sb-item:hover {
            background: var(--surface-2);
            color: var(--text);
        }

        .sb-item.active {
            background: var(--accent-soft);
            color: var(--accent);
            font-weight: 500;
        }

        .sb-badge {
            margin-left: auto;
            background: var(--accent);
            color: #fff;
            font-size: 10px;
            font-weight: 700;
            padding: 1px 7px;
            border-radius: 20px;
        }

        .sb-badge.warn {
            background: var(--danger);
        }

        .sb-footer {
            padding: 12px 10px;
            border-top: 1px solid var(--border);
        }

        .sb-agent-row {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 8px 10px;
            border-radius: var(--r-sm);
            cursor: pointer;
        }

        .sb-agent-row:hover {
            background: var(--surface-2);
        }

        .sb-agent-av {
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

        .sb-agent-name {
            font-size: 13px;
            font-weight: 600;
            color: var(--text);
        }

        .sb-agent-role {
            font-size: 11px;
            color: var(--muted);
        }

        .online-dot {
            width: 8px;
            height: 8px;
            border-radius: 50%;
            background: #22c55e;
            border: 2px solid var(--surface);
            margin-left: auto;
        }

        /* Main content */
        .agent-main {
            flex: 1;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            min-height: 100vh;
        }

        /* Topbar */
        .agent-topbar {
            height: 56px;
            background: var(--surface);
            border-bottom: 1px solid var(--border);
            display: flex;
            align-items: center;
            padding: 0 24px;
            gap: 12px;
            position: sticky;
            top: 0;
            z-index: 20;
            box-shadow: 0 1px 4px rgba(20, 25, 40, 0.04);
        }

        .topbar-title {
            font-family: var(--font-h);
            font-size: 16px;
            font-weight: 700;
            color: var(--text);
            letter-spacing: -.2px;
        }

        .topbar-breadcrumb {
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 13px;
            color: var(--muted-2);
        }

        .topbar-breadcrumb a {
            color: var(--muted-2);
            text-decoration: none;
            cursor: pointer;
        }

        .topbar-breadcrumb a:hover {
            color: var(--accent);
        }

        .topbar-breadcrumb .sep {
            opacity: .4;
        }

        .topbar-breadcrumb .cur {
            color: var(--text);
            font-weight: 500;
        }

        .topbar-right {
            margin-left: auto;
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .notif-btn {
            width: 34px;
            height: 34px;
            border-radius: 8px;
            border: 1px solid var(--border);
            display: grid;
            place-items: center;
            cursor: pointer;
            background: transparent;
            color: var(--muted-2);
            position: relative;
            transition: all .15s;
        }

        .notif-btn:hover {
            background: var(--surface-2);
            color: var(--text);
        }

        .notif-btn svg {
            width: 16px;
            height: 16px;
        }

        .notif-dot {
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: var(--danger);
            position: absolute;
            top: 6px;
            right: 6px;
            border: 2px solid var(--surface);
        }

        .agent-chip {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 5px 10px 5px 6px;
            background: var(--surface-2);
            border: 1px solid var(--border);
            border-radius: 20px;
            cursor: pointer;
        }

        .agent-chip-av {
            width: 26px;
            height: 26px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            font-size: 10px;
            font-weight: 700;
            color: #fff;
        }

        .agent-chip-name {
            font-size: 13px;
            font-weight: 500;
            color: var(--text);
        }

        /* Content area */
        .agent-content {
            flex: 1;
            padding: 24px;
            overflow-y: auto;
            display: flex;
            flex-direction: column;
            gap: 20px;
        }

        /* ═══════════════════════════════════════════
   PAGE 2 — AGENT DASHBOARD
═══════════════════════════════════════════ */

        /* KPI row */
        .kpi-row {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: 13px;
        }

        .kpi {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: var(--r);
            padding: 16px 18px;
            box-shadow: var(--shadow);
            display: flex;
            flex-direction: column;
            gap: 8px;
            position: relative;
            overflow: hidden;
            animation: fadeUp .32s ease both;
        }

        .kpi::before {
            content: '';
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            height: 3px;
            border-radius: var(--r) var(--r) 0 0;
        }

        .kpi.k-blue::before {
            background: var(--accent);
        }

        .kpi.k-red::before {
            background: var(--danger);
        }

        .kpi.k-amber::before {
            background: #e0a000;
        }

        .kpi.k-green::before {
            background: var(--success);
        }

        .kpi.k-purple::before {
            background: var(--purple);
        }

        .kpi-ic {
            width: 34px;
            height: 34px;
            border-radius: 8px;
            display: grid;
            place-items: center;
        }

        .kpi-ic svg {
            width: 16px;
            height: 16px;
        }

        .ic-blue {
            background: var(--accent-soft);
            color: var(--accent);
        }

        .ic-red {
            background: var(--danger-bg);
            color: var(--danger);
        }

        .ic-amber {
            background: var(--warn-bg);
            color: var(--warn);
        }

        .ic-green {
            background: var(--success-bg);
            color: var(--success);
        }

        .ic-purple {
            background: var(--purple-bg);
            color: var(--purple);
        }

        .kpi-val {
            font-family: var(--font-h);
            font-size: 26px;
            font-weight: 700;
            color: var(--text);
            letter-spacing: -.5px;
        }

        .kpi-label {
            font-size: 12px;
            color: var(--muted);
            font-weight: 500;
        }

        .kpi-trend {
            font-size: 11px;
            font-weight: 600;
        }

        .kpi-trend.up {
            color: var(--success);
        }

        .kpi-trend.dn {
            color: var(--danger);
        }

        .kpi-trend.nt {
            color: var(--muted);
        }

        /* My tickets strip */
        .my-tickets-strip {
            background: linear-gradient(135deg, var(--accent) 0%, #3a5af0 100%);
            border-radius: var(--r);
            padding: 16px 22px;
            display: flex;
            align-items: center;
            gap: 16px;
            box-shadow: 0 4px 20px var(--accent-glow);
            animation: fadeUp .32s .06s ease both;
        }

        .mts-label {
            font-size: 13.5px;
            font-weight: 600;
            color: rgba(255, 255, 255, .85);
        }

        .mts-count {
            font-family: var(--font-h);
            font-size: 24px;
            font-weight: 800;
            color: #fff;
            margin-right: 4px;
        }

        .mts-actions {
            margin-left: auto;
            display: flex;
            gap: 8px;
        }

        .mts-btn {
            background: rgba(255, 255, 255, .15);
            border: 1px solid rgba(255, 255, 255, .25);
            color: #fff;
            padding: 6px 14px;
            border-radius: var(--r-sm);
            font-size: 12.5px;
            font-weight: 600;
            cursor: pointer;
            transition: all .15s;
        }

        .mts-btn:hover {
            background: rgba(255, 255, 255, .25);
        }

        /* Queue table */
        .queue-filters {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
        }

        .qf-chip {
            padding: 5px 14px;
            border-radius: 20px;
            font-size: 12.5px;
            font-weight: 500;
            background: var(--surface);
            border: 1.5px solid var(--border);
            color: var(--muted-2);
            cursor: pointer;
            transition: all .15s;
        }

        .qf-chip:hover {
            border-color: var(--accent);
            color: var(--accent);
        }

        .qf-chip.active {
            background: var(--accent);
            border-color: var(--accent);
            color: #fff;
        }

        .qf-chip .cnt {
            display: inline-block;
            margin-left: 4px;
            opacity: .75;
        }

        .queue-table-wrap {
            overflow-x: auto;
        }

        table {
            width: 100%;
            border-collapse: collapse;
        }

        thead th {
            padding: 9px 14px;
            text-align: left;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: .06em;
            text-transform: uppercase;
            color: var(--muted);
            border-bottom: 1px solid var(--border);
            background: var(--surface-2);
            white-space: nowrap;
        }

        tbody tr {
            border-bottom: 1px solid var(--border);
            transition: background .12s;
            cursor: pointer;
        }

        tbody tr:last-child {
            border-bottom: none;
        }

        tbody tr:hover {
            background: var(--surface-2);
        }

        tbody tr.selected-row {
            background: #f0f3fd;
            border-left: 3px solid var(--accent);
        }

        tbody td {
            padding: 13px 14px;
            font-size: 13px;
            color: var(--text-soft);
            vertical-align: middle;
        }

        .tkt-id {
            font-size: 11.5px;
            font-weight: 700;
            color: var(--accent);
            letter-spacing: .03em;
        }

        .tkt-title-cell .tkt-title {
            font-size: 13px;
            font-weight: 600;
            color: var(--text);
            margin-bottom: 2px;
        }

        .tkt-title-cell .tkt-customer {
            font-size: 11.5px;
            color: var(--muted);
        }

        .tkt-asset-chip {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            background: var(--surface-3);
            border: 1px solid var(--border);
            border-radius: 4px;
            padding: 2px 8px;
            font-size: 11.5px;
            color: var(--muted-2);
            font-weight: 500;
        }

        .tkt-asset-chip svg {
            width: 11px;
            height: 11px;
        }

        .sla-chip {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            font-size: 12px;
            font-weight: 600;
            border-radius: 5px;
            padding: 3px 9px;
        }

        .sla-ok {
            background: var(--success-bg);
            color: var(--success);
        }

        .sla-warn {
            background: var(--warn-bg);
            color: var(--warn);
        }

        .sla-over {
            background: var(--danger-bg);
            color: var(--danger);
        }

        .assignee-cell {
            display: flex;
            align-items: center;
            gap: 7px;
        }

        .mini-av {
            width: 24px;
            height: 24px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            font-size: 9px;
            font-weight: 700;
            color: #fff;
            flex-shrink: 0;
        }

        .unassigned-av {
            background: var(--surface-3);
            border: 1.5px dashed var(--border-2);
            color: var(--muted);
        }

        .row-actions {
            display: flex;
            align-items: center;
            gap: 5px;
        }

        /* SLA donut mini */
        .sla-mini-wrap {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .sla-mini-bar {
            flex: 1;
            height: 4px;
            background: var(--surface-3);
            border-radius: 10px;
            overflow: hidden;
        }

        .sla-mini-fill {
            height: 100%;
            border-radius: 10px;
        }

        /* ═══════════════════════════════════════════
   PAGE 3 — TICKET DETAIL (AGENT VIEW)
═══════════════════════════════════════════ */
        .detail-layout {
            display: grid;
            grid-template-columns: 1fr 300px;
            gap: 18px;
            align-items: start;
        }

        /* Left: main content */
        .detail-main {
            display: flex;
            flex-direction: column;
            gap: 16px;
        }

        .detail-header {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: var(--r);
            padding: 22px 24px;
            box-shadow: var(--shadow);
            animation: fadeUp .3s ease both;
        }

        .dh-top {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 14px;
        }

        .dh-id {
            font-size: 12px;
            font-weight: 700;
            color: var(--accent);
            letter-spacing: .05em;
            margin-bottom: 6px;
        }

        .dh-title {
            font-family: var(--font-h);
            font-size: 20px;
            font-weight: 700;
            color: var(--text);
            line-height: 1.3;
            letter-spacing: -.3px;
        }

        .dh-badges {
            display: flex;
            gap: 7px;
            flex-wrap: wrap;
            margin-top: 10px;
        }

        .dh-meta {
            display: flex;
            align-items: center;
            gap: 18px;
            flex-wrap: wrap;
            margin-top: 14px;
            padding-top: 14px;
            border-top: 1px solid var(--border);
        }

        .dh-meta-item {
            display: flex;
            align-items: center;
            gap: 6px;
            font-size: 12.5px;
            color: var(--muted-2);
        }

        .dh-meta-item svg {
            width: 13px;
            height: 13px;
        }

        .dh-meta-item strong {
            color: var(--text-soft);
            font-weight: 500;
        }

        .dh-actions {
            display: flex;
            gap: 7px;
            flex-shrink: 0;
        }

        /* Description */
        .desc-body {
            padding: 18px 20px;
            font-size: 13.5px;
            color: var(--text-soft);
            line-height: 1.75;
        }

        .desc-body p {
            margin-bottom: 10px;
        }

        .desc-body p:last-child {
            margin-bottom: 0;
        }

        .inline-code {
            font-family: monospace;
            font-size: 12.5px;
            background: var(--surface-3);
            border: 1px solid var(--border);
            border-radius: 4px;
            padding: 1px 6px;
            color: var(--accent);
        }

        /* Checklist */
        .checklist {
            display: flex;
            flex-direction: column;
            gap: 9px;
        }

        .cl-item {
            display: flex;
            align-items: center;
            gap: 10px;
            font-size: 13px;
            color: var(--text-soft);
        }

        .cl-item.done {
            color: var(--muted);
            text-decoration: line-through;
        }

        .cl-box {
            width: 17px;
            height: 17px;
            border-radius: 4px;
            border: 1.5px solid var(--border-2);
            display: grid;
            place-items: center;
            flex-shrink: 0;
            cursor: pointer;
            transition: all .15s;
        }

        .cl-box.checked {
            background: var(--success);
            border-color: var(--success);
        }

        .cl-box svg {
            display: none;
            width: 10px;
            height: 10px;
            color: #fff;
        }

        .cl-box.checked svg {
            display: block;
        }

        .progress-track {
            height: 5px;
            background: var(--surface-3);
            border-radius: 10px;
            overflow: hidden;
            margin-bottom: 12px;
        }

        .progress-fill {
            height: 100%;
            border-radius: 10px;
            background: linear-gradient(90deg, var(--accent), #6d88f8);
        }

        /* Timeline */
        .timeline {
            display: flex;
            flex-direction: column;
        }

        .tl-item {
            display: flex;
            gap: 13px;
        }

        .tl-dot-col {
            display: flex;
            flex-direction: column;
            align-items: center;
            width: 26px;
        }

        .tl-dot {
            width: 26px;
            height: 26px;
            border-radius: 50%;
            display: grid;
            place-items: center;
            flex-shrink: 0;
            margin-top: 2px;
        }

        .tl-dot svg {
            width: 11px;
            height: 11px;
        }

        .td-create {
            background: var(--success-bg);
            color: var(--success);
        }

        .td-assign {
            background: var(--accent-soft);
            color: var(--accent);
        }

        .td-status {
            background: var(--warn-bg);
            color: var(--warn);
        }

        .td-comment {
            background: var(--surface-3);
            color: var(--muted-2);
        }

        .td-vendor {
            background: var(--purple-bg);
            color: var(--purple);
        }

        .td-resolve {
            background: var(--success-bg);
            color: var(--success);
        }

        .tl-connector {
            width: 1px;
            background: var(--border);
            flex: 1;
            margin: 3px 0;
            min-height: 10px;
        }

        .tl-body {
            flex: 1;
            padding-bottom: 20px;
        }

        .tl-hd {
            display: flex;
            align-items: baseline;
            flex-wrap: wrap;
            gap: 6px;
            margin-bottom: 4px;
        }

        .tl-author {
            font-size: 13px;
            font-weight: 600;
            color: var(--text);
        }

        .tl-action {
            font-size: 13px;
            color: var(--muted-2);
        }

        .tl-time {
            font-size: 11.5px;
            color: var(--muted);
            margin-left: auto;
            white-space: nowrap;
        }

        .tl-pill {
            display: inline-flex;
            align-items: center;
            gap: 4px;
            background: var(--surface-3);
            border: 1px solid var(--border);
            border-radius: 4px;
            padding: 1px 8px;
            font-size: 11.5px;
            color: var(--text-soft);
            font-weight: 500;
        }

        .tl-comment-box {
            background: var(--surface-2);
            border: 1px solid var(--border);
            border-radius: var(--r-sm);
            padding: 12px 14px;
            font-size: 13px;
            color: var(--text-soft);
            line-height: 1.65;
            margin-top: 5px;
        }

        /* Internal note */
        .tl-note-box {
            background: #fffbeb;
            border: 1px solid #fde68a;
            border-radius: var(--r-sm);
            padding: 12px 14px;
            font-size: 13px;
            color: #92400e;
            line-height: 1.65;
            margin-top: 5px;
        }

        .note-label {
            font-size: 10.5px;
            font-weight: 700;
            letter-spacing: .06em;
            text-transform: uppercase;
            color: #b45309;
            margin-bottom: 4px;
        }

        /* Compose */
        .compose-tabs {
            display: flex;
            gap: 0;
            border-bottom: 1px solid var(--border);
            margin-bottom: 14px;
        }

        .compose-tab {
            padding: 8px 14px;
            font-size: 13px;
            font-weight: 500;
            color: var(--muted-2);
            cursor: pointer;
            border-bottom: 2px solid transparent;
            margin-bottom: -1px;
            transition: all .15s;
        }

        .compose-tab.active {
            color: var(--accent);
            border-bottom-color: var(--accent);
        }

        .compose-footer {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-top: 10px;
        }

        .compose-tools {
            display: flex;
            gap: 4px;
        }

        .compose-tool-btn {
            width: 28px;
            height: 28px;
            border-radius: 5px;
            border: none;
            background: transparent;
            color: var(--muted-2);
            cursor: pointer;
            display: grid;
            place-items: center;
            transition: all .15s;
        }

        .compose-tool-btn:hover {
            background: var(--surface-2);
            color: var(--text);
        }

        .compose-tool-btn svg {
            width: 14px;
            height: 14px;
        }

        /* Attachments */
        .attach-item {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 9px 12px;
            background: var(--surface-2);
            border: 1px solid var(--border);
            border-radius: var(--r-sm);
            margin-bottom: 7px;
            cursor: pointer;
            transition: border-color .15s;
        }

        .attach-item:hover {
            border-color: var(--accent);
        }

        .attach-ic {
            width: 30px;
            height: 30px;
            border-radius: 6px;
            display: grid;
            place-items: center;
            font-size: 10px;
            font-weight: 700;
            flex-shrink: 0;
        }

        .aic-img {
            background: var(--accent-soft);
            color: var(--accent);
        }

        .aic-pdf {
            background: var(--danger-bg);
            color: var(--danger);
        }

        .aic-xls {
            background: var(--success-bg);
            color: var(--success);
        }

        .attach-name {
            font-size: 12.5px;
            font-weight: 500;
            color: var(--text);
        }

        .attach-sz {
            font-size: 11px;
            color: var(--muted);
        }

        /* Right panel */
        .detail-sidebar {
            display: flex;
            flex-direction: column;
            gap: 14px;
        }

        .ds-card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: var(--r);
            box-shadow: var(--shadow);
            overflow: hidden;
            animation: fadeUp .32s ease both;
        }

        .ds-head {
            padding: 12px 16px;
            border-bottom: 1px solid var(--border);
            font-family: var(--font-h);
            font-size: 12px;
            font-weight: 700;
            color: var(--muted);
            letter-spacing: .06em;
            text-transform: uppercase;
            background: var(--surface-2);
        }

        .ds-body {
            padding: 14px 16px;
        }

        .ds-field {
            margin-bottom: 12px;
        }

        .ds-field:last-child {
            margin-bottom: 0;
        }

        .ds-label {
            font-size: 11px;
            color: var(--muted);
            font-weight: 600;
            letter-spacing: .03em;
            margin-bottom: 4px;
        }

        .ds-val {
            font-size: 13px;
            color: var(--text);
            font-weight: 500;
        }

        .ds-val.accent {
            color: var(--accent);
        }

        .ds-val.warn {
            color: var(--warn);
        }

        .ds-val.danger {
            color: var(--danger);
        }

        .ds-val.success {
            color: var(--success);
        }

        .assignee-row-sm {
            display: flex;
            align-items: center;
            gap: 8px;
        }

        .action-btns {
            display: flex;
            flex-direction: column;
            gap: 6px;
        }

        /* Quick actions */
        .qa-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 7px;
        }

        .qa-btn {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 10px 12px;
            border-radius: var(--r-sm);
            background: var(--surface-2);
            border: 1.5px solid var(--border);
            cursor: pointer;
            transition: all .16s;
            font-size: 12.5px;
            font-weight: 500;
            color: var(--text-soft);
        }

        .qa-btn:hover {
            border-color: var(--accent);
            color: var(--accent);
            background: var(--accent-soft);
        }

        .qa-btn svg {
            width: 14px;
            height: 14px;
            flex-shrink: 0;
        }

        /* Warranty card */
        .warranty-row {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 10px 12px;
            background: var(--surface-2);
            border: 1px solid var(--border);
            border-radius: var(--r-sm);
        }

        .warranty-ic {
            width: 32px;
            height: 32px;
            border-radius: 7px;
            display: grid;
            place-items: center;
            flex-shrink: 0;
        }

        .warranty-ic svg {
            width: 15px;
            height: 15px;
        }

        .warranty-name {
            font-size: 12.5px;
            font-weight: 600;
            color: var(--text);
        }

        .warranty-exp {
            font-size: 11px;
            color: var(--muted);
        }

        /* Toast */
        .toast {
            position: fixed;
            bottom: 24px;
            right: 24px;
            background: var(--text);
            color: #fff;
            padding: 12px 18px;
            border-radius: var(--r);
            font-size: 13.5px;
            font-weight: 500;
            display: flex;
            align-items: center;
            gap: 10px;
            box-shadow: var(--shadow-lg);
            z-index: 999;
            animation: fadeUp .3s ease both;
        }

        .toast svg {
            width: 16px;
            height: 16px;
        }

        .toast.hidden {
            display: none;
        }
    </style>
</head>

<body>

    <!-- ═══════════════════════════════════════════
     PAGE 1 — AGENT LOGIN
═══════════════════════════════════════════ -->
    <div id="page-login" class="page active">

        <!-- Left: form -->
        <div class="login-left">
            <div class="login-left-deco"></div>

            <div class="login-logo au">
                <div class="login-logo-mark">A</div>
                <div>
                    <div class="login-logo-name">AssetIQ</div>
                    <div class="login-logo-tag">AGENT PORTAL</div>
                </div>
            </div>

            <div class="au" style="animation-delay:.06s">
                <div class="login-heading">Agent Sign In</div>
                <div class="login-sub">Access your ticket queue, manage customer assets and deliver support — all from
                    one
                    workspace.</div>
            </div>

            <div class="login-form-wrap au" style="animation-delay:.1s">
                <div class="form-group">
                    <label class="form-label">Work Email</label>
                    <input class="form-input" type="email" placeholder="suresh@assetiq.in" />
                </div>
                <div class="form-group">
                    <label class="form-label">Password</label>
                    <input class="form-input" type="password" placeholder="••••••••" />
                </div>
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;">
                    <label
                        style="display:flex;align-items:center;gap:7px;font-size:13px;color:var(--text-soft);cursor:pointer;">
                        <input type="checkbox" checked style="accent-color:var(--accent);width:14px;height:14px;" />
                        Remember me
                    </label>
                    <a href="#" style="font-size:13px;color:var(--accent);text-decoration:none;font-weight:500;">Forgot
                        password?</a>
                </div>
                <button class="btn btn-primary btn-lg btn-full"
                    onclick="agentLogin('Suresh Babu','SB','#2f4de0','Senior Technician')">
                    Sign In
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <line x1="5" y1="12" x2="19" y2="12" />
                        <polyline points="12 5 19 12 12 19" />
                    </svg>
                </button>

                <div class="login-divider">sign in as demo agent</div>

                <div class="demo-agents">
                    <div class="demo-agent-btn" onclick="agentLogin('Suresh Babu','SB','#2f4de0','Senior Technician')">
                        <div class="demo-agent-av" style="background:linear-gradient(135deg,#2f4de0,#6d88f8);">SB</div>
                        <div>
                            <div class="demo-agent-name">Suresh Babu</div>
                            <div class="demo-agent-role">Senior Technician · Hardware & Networking</div>
                        </div>
                        <div class="demo-agent-meta">
                            <span class="badge b-open" style="font-size:10.5px;padding:2px 8px;">5 open</span>
                        </div>
                    </div>
                    <div class="demo-agent-btn"
                        onclick="agentLogin('Ananya Sharma','AS','#7c3aed','Software Engineer')">
                        <div class="demo-agent-av" style="background:linear-gradient(135deg,#7c3aed,#a78bfa);">AS</div>
                        <div>
                            <div class="demo-agent-name">Ananya Sharma</div>
                            <div class="demo-agent-role">Software Support Engineer · Licenses & SaaS</div>
                        </div>
                        <div class="demo-agent-meta">
                            <span class="badge b-open" style="font-size:10.5px;padding:2px 8px;">3 open</span>
                        </div>
                    </div>
                    <div class="demo-agent-btn" onclick="agentLogin('Ravi Menon','RM','#0f8f7a','Team Lead')">
                        <div class="demo-agent-av" style="background:linear-gradient(135deg,#0f8f7a,#34d399);">RM</div>
                        <div>
                            <div class="demo-agent-name">Ravi Menon</div>
                            <div class="demo-agent-role">Support Team Lead · All Categories</div>
                        </div>
                        <div class="demo-agent-meta">
                            <span class="badge b-open" style="font-size:10.5px;padding:2px 8px;">Admin</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Right: live stats preview -->
        <div class="login-right">
            <div class="login-right-grid"></div>
            <div class="login-right-content">
                <div class="login-right-tag au" style="animation-delay:.1s">
                    <span></span> Live Support Dashboard
                </div>
                <div class="login-right-h au" style="animation-delay:.15s">
                    Every ticket resolved<br /><em>is a customer retained.</em>
                </div>
                <div class="login-right-p au" style="animation-delay:.2s">
                    Your team's ticket queue, warranty tracking, vendor escalations and SLA compliance — unified in one
                    agent
                    workspace.
                </div>
                <div class="stat-cards au" style="animation-delay:.25s">
                    <div class="stat-card">
                        <div class="stat-card-val">47</div>
                        <div class="stat-card-label">Total Open Tickets</div>
                        <div class="stat-card-sub"><span class="lo">12 breaching SLA</span></div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-card-val">8.4h</div>
                        <div class="stat-card-label">Avg. Resolution Time</div>
                        <div class="stat-card-sub"><span class="hi">↓ 1.2h vs last week</span></div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-card-val">94%</div>
                        <div class="stat-card-label">CSAT Score</div>
                        <div class="stat-card-sub"><span class="hi">↑ 3pts this month</span></div>
                    </div>
                    <div class="stat-card">
                        <div class="stat-card-val">218</div>
                        <div class="stat-card-label">Assets Under Support</div>
                        <div class="stat-card-sub">Across 34 customers</div>
                    </div>
                </div>
                <div class="sla-bar au" style="animation-delay:.3s">
                    <div class="sla-bar-label">Today's SLA Compliance</div>
                    <div class="sla-bar-track">
                        <div class="sla-bar-fill" style="width:79%;"></div>
                    </div>
                    <div class="sla-bar-meta"><span>79% within SLA</span><span>21% at risk</span></div>
                </div>
            </div>
        </div>
    </div>

    <!-- ═══════════════════════════════════════════
     PAGE 2 — AGENT DASHBOARD / QUEUE
═══════════════════════════════════════════ -->
    <div id="page-dashboard" class="page agent-shell">
        <aside class="agent-sidebar">
            <div class="sb-logo">
                <div class="sb-logo-mark">A</div>
                <div>
                    <div class="sb-logo-name">AssetIQ</div>
                    <div class="sb-logo-tag">Support Portal</div>
                </div>
            </div>
            <nav class="sb-nav">
                <div class="sb-section">Workspace</div>
                <button class="sb-item active" onclick="goTo('page-dashboard')">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="3" width="7" height="7" rx="1" />
                        <rect x="3" y="14" width="7" height="7" rx="1" />
                        <rect x="14" y="14" width="7" height="7" rx="1" />
                    </svg>
                    Dashboard
                </button>
                <button class="sb-item" onclick="goTo('page-dashboard')">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    My Tickets
                    <span class="sb-badge">5</span>
                </button>
                <button class="sb-item" onclick="goTo('page-dashboard')">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 00-3-3.87" />
                        <path d="M16 3.13a4 4 0 010 7.75" />
                    </svg>
                    All Tickets
                    <span class="sb-badge warn">47</span>
                </button>
                <div class="sb-section">Assets & Customers</div>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="2" y="7" width="20" height="14" rx="2" />
                        <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
                    </svg>
                    Asset Registry
                </button>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M20 7H4a2 2 0 00-2 2v6a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z" />
                        <circle cx="12" cy="12" r="2" />
                    </svg>
                    Customers
                </button>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                    </svg>
                    Warranty Tracker
                </button>
                <div class="sb-section">Escalations</div>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                        <line x1="12" y1="2" x2="12" y2="12" />
                    </svg>
                    Vendor Cases
                    <span class="sb-badge">3</span>
                </button>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="20" x2="18" y2="10" />
                        <line x1="12" y1="20" x2="12" y2="4" />
                        <line x1="6" y1="20" x2="6" y2="14" />
                    </svg>
                    Reports
                </button>
            </nav>
            <div class="sb-footer">
                <div class="sb-agent-row">
                    <div class="sb-agent-av" id="sb-av" style="background:linear-gradient(135deg,#2f4de0,#6d88f8);">SB
                    </div>
                    <div>
                        <div class="sb-agent-name" id="sb-name">Suresh Babu</div>
                        <div class="sb-agent-role" id="sb-role">Senior Technician</div>
                    </div>
                    <div class="online-dot"></div>
                </div>
            </div>
        </aside>

        <div class="agent-main">
            <div class="agent-topbar">
                <div class="topbar-title">Dashboard</div>
                <div class="topbar-right">
                    <button class="notif-btn">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9" />
                            <path d="M13.73 21a2 2 0 01-3.46 0" />
                        </svg>
                        <span class="notif-dot"></span>
                    </button>
                    <div class="agent-chip">
                        <div class="agent-chip-av" id="topbar-av"
                            style="background:linear-gradient(135deg,#2f4de0,#6d88f8);">SB
                        </div>
                        <span class="agent-chip-name" id="topbar-name">Suresh Babu</span>
                    </div>
                    <button class="btn btn-ghost btn-sm" onclick="goTo('page-login')">Sign Out</button>
                </div>
            </div>

            <div class="agent-content">

                <!-- KPI Row -->
                <div class="kpi-row">
                    <div class="kpi k-blue" style="animation-delay:.04s">
                        <div class="kpi-ic ic-blue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                                <polyline points="22 4 12 14.01 9 11.01" />
                            </svg></div>
                        <div class="kpi-val">47</div>
                        <div class="kpi-label">Total Open Tickets</div>
                        <div class="kpi-trend nt">All agents combined</div>
                    </div>
                    <div class="kpi k-red" style="animation-delay:.08s">
                        <div class="kpi-ic ic-red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <path
                                    d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                                <line x1="12" y1="9" x2="12" y2="13" />
                                <line x1="12" y1="17" x2="12.01" y2="17" />
                            </svg></div>
                        <div class="kpi-val">12</div>
                        <div class="kpi-label">SLA Breaches</div>
                        <div class="kpi-trend dn">↑ 3 from yesterday</div>
                    </div>
                    <div class="kpi k-amber" style="animation-delay:.12s">
                        <div class="kpi-ic ic-amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                            </svg></div>
                        <div class="kpi-val">5</div>
                        <div class="kpi-label">My Open Tickets</div>
                        <div class="kpi-trend nt">2 need action today</div>
                    </div>
                    <div class="kpi k-green" style="animation-delay:.16s">
                        <div class="kpi-ic ic-green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                            </svg></div>
                        <div class="kpi-val">8.4h</div>
                        <div class="kpi-label">Avg Resolution Time</div>
                        <div class="kpi-trend up">↓ 1.2h vs last week</div>
                    </div>
                    <div class="kpi k-purple" style="animation-delay:.2s">
                        <div class="kpi-ic ic-purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                stroke-width="2">
                                <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                                <line x1="12" y1="2" x2="12" y2="12" />
                            </svg></div>
                        <div class="kpi-val">3</div>
                        <div class="kpi-label">Vendor Escalations</div>
                        <div class="kpi-trend nt">Dell, Cisco, Fortinet</div>
                    </div>
                </div>

                <!-- My tickets strip -->
                <div class="my-tickets-strip au" style="animation-delay:.22s">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                        style="width:20px;height:20px;color:rgba(255,255,255,.7);flex-shrink:0;">
                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                    </svg>
                    <div>
                        <span class="mts-label">Assigned to you — </span>
                        <span class="mts-count" id="my-tkt-count">5</span>
                        <span class="mts-label"> open tickets</span>
                    </div>
                    <div style="flex:1;"></div>
                    <div class="mts-actions">
                        <button class="mts-btn"
                            onclick="filterQueue('mine',document.querySelector('[data-f=mine]'))">View My
                            Queue</button>
                        <button class="mts-btn" onclick="filterQueue('all',document.querySelector('[data-f=all]'))">All
                            Tickets</button>
                    </div>
                </div>

                <!-- Ticket queue -->
                <div class="card au" style="animation-delay:.26s;overflow:hidden;">
                    <div class="card-head">
                        <span class="card-title">Ticket Queue</span>
                        <div class="queue-filters" id="queue-filters">
                            <div class="qf-chip active" data-f="all" onclick="filterQueue('all',this)">All <span
                                    class="cnt">(18)</span></div>
                            <div class="qf-chip" data-f="mine" onclick="filterQueue('mine',this)">Mine <span
                                    class="cnt">(5)</span>
                            </div>
                            <div class="qf-chip" data-f="open" onclick="filterQueue('open',this)">Open</div>
                            <div class="qf-chip" data-f="inprog" onclick="filterQueue('inprog',this)">In Progress</div>
                            <div class="qf-chip" data-f="pending" onclick="filterQueue('pending',this)">Pending Vendor
                            </div>
                            <div class="qf-chip" data-f="resolved" onclick="filterQueue('resolved',this)">Resolved</div>
                        </div>
                    </div>
                    <div class="queue-table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>Ticket</th>
                                    <th>Customer / Asset</th>
                                    <th>Category</th>
                                    <th>Priority</th>
                                    <th>Status</th>
                                    <th>SLA</th>
                                    <th>Assigned</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody id="queue-tbody"></tbody>
                        </table>
                    </div>
                </div>

            </div><!-- /agent-content -->
        </div><!-- /agent-main -->
    </div>

    <!-- ═══════════════════════════════════════════
     PAGE 3 — TICKET DETAIL (AGENT VIEW)
═══════════════════════════════════════════ -->
    <div id="page-detail" class="page agent-shell">
        <!-- Same sidebar -->
        <aside class="agent-sidebar">
            <div class="sb-logo">
                <div class="sb-logo-mark">A</div>
                <div>
                    <div class="sb-logo-name">AssetIQ</div>
                    <div class="sb-logo-tag">Support Portal</div>
                </div>
            </div>
            <nav class="sb-nav">
                <div class="sb-section">Workspace</div>
                <button class="sb-item" onclick="goTo('page-dashboard')">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="3" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="3" width="7" height="7" rx="1" />
                        <rect x="3" y="14" width="7" height="7" rx="1" />
                        <rect x="14" y="14" width="7" height="7" rx="1" />
                    </svg>
                    Dashboard
                </button>
                <button class="sb-item active">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M22 11.08V12a10 10 0 11-5.93-9.14" />
                        <polyline points="22 4 12 14.01 9 11.01" />
                    </svg>
                    My Tickets <span class="sb-badge">5</span>
                </button>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 00-3-3.87" />
                        <path d="M16 3.13a4 4 0 010 7.75" />
                    </svg>
                    All Tickets <span class="sb-badge warn">47</span>
                </button>
                <div class="sb-section">Assets & Customers</div>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <rect x="2" y="7" width="20" height="14" rx="2" />
                        <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
                    </svg>
                    Asset Registry
                </button>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M20 7H4a2 2 0 00-2 2v6a2 2 0 002 2h16a2 2 0 002-2V9a2 2 0 00-2-2z" />
                        <circle cx="12" cy="12" r="2" />
                    </svg>
                    Customers
                </button>
                <div class="sb-section">Escalations</div>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                        <line x1="12" y1="2" x2="12" y2="12" />
                    </svg>
                    Vendor Cases <span class="sb-badge">3</span>
                </button>
                <button class="sb-item">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="20" x2="18" y2="10" />
                        <line x1="12" y1="20" x2="12" y2="4" />
                        <line x1="6" y1="20" x2="6" y2="14" />
                    </svg>
                    Reports
                </button>
            </nav>
            <div class="sb-footer">
                <div class="sb-agent-row">
                    <div class="sb-agent-av" id="sb-av-2" style="background:linear-gradient(135deg,#2f4de0,#6d88f8);">SB
                    </div>
                    <div>
                        <div class="sb-agent-name" id="sb-name-2">Suresh Babu</div>
                        <div class="sb-agent-role" id="sb-role-2">Senior Technician</div>
                    </div>
                    <div class="online-dot"></div>
                </div>
            </div>
        </aside>

        <div class="agent-main">
            <div class="agent-topbar">
                <div class="topbar-breadcrumb">
                    <a onclick="goTo('page-dashboard')">Dashboard</a>
                    <span class="sep">›</span>
                    <a onclick="goTo('page-dashboard')">Ticket Queue</a>
                    <span class="sep">›</span>
                    <span class="cur" id="breadcrumb-id">TKT-2841</span>
                </div>
                <div class="topbar-right">
                    <button class="btn btn-ghost btn-sm">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                            <line x1="12" y1="2" x2="12" y2="12" />
                        </svg>
                        Escalate
                    </button>
                    <button class="btn btn-ghost btn-sm">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="18" cy="5" r="3" />
                            <circle cx="6" cy="12" r="3" />
                            <circle cx="18" cy="19" r="3" />
                            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                        </svg>
                        Share
                    </button>
                    <button class="btn btn-success btn-sm" onclick="markResolved()">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="20 6 9 17 4 12" />
                        </svg>
                        Mark Resolved
                    </button>
                    <div class="agent-chip">
                        <div class="agent-chip-av" id="topbar-av-2"
                            style="background:linear-gradient(135deg,#2f4de0,#6d88f8);">SB
                        </div>
                        <span class="agent-chip-name" id="topbar-name-2">Suresh Babu</span>
                    </div>
                    <button class="btn btn-ghost btn-sm" onclick="goTo('page-login')">Sign Out</button>
                </div>
            </div>

            <div class="agent-content">
                <div class="detail-layout">

                    <!-- ── MAIN LEFT ── -->
                    <div class="detail-main">

                        <!-- Header -->
                        <div class="detail-header">
                            <div class="dh-top">
                                <div>
                                    <div class="dh-id" id="d-id">TKT-2841</div>
                                    <div class="dh-title" id="d-title">Dell Latitude 5540 — Battery not charging beyond
                                        42%, laptop
                                        overheating during video calls</div>
                                    <div class="dh-badges" id="d-badges">
                                        <span class="badge b-inprog"><span class="badge-dot"></span>In Progress</span>
                                        <span class="badge p-high">🔴 High Priority</span>
                                        <span class="badge" style="background:var(--purple-bg);color:var(--purple);">🔧
                                            Hardware</span>
                                    </div>
                                </div>
                                <div class="dh-actions">
                                    <button class="btn-icon" title="Previous ticket">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <polyline points="15 18 9 12 15 6" />
                                        </svg>
                                    </button>
                                    <button class="btn-icon" title="Next ticket">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <polyline points="9 18 15 12 9 6" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                            <div class="dh-meta">
                                <span class="dh-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                        stroke-width="2">
                                        <circle cx="12" cy="12" r="10" />
                                        <polyline points="12 6 12 12 16 14" />
                                    </svg>Opened <strong>11 May 2025, 10:34 AM</strong></span>
                                <span class="dh-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                        stroke-width="2">
                                        <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                                        <circle cx="12" cy="7" r="4" />
                                    </svg>Customer: <strong>Karthik Reddy, Infosys Ltd</strong></span>
                                <span class="dh-meta-item"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                        stroke-width="2">
                                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
                                        <circle cx="12" cy="10" r="3" />
                                    </svg><strong>Hyderabad HQ — Floor 3</strong></span>
                            </div>
                        </div>

                        <!-- Description -->
                        <div class="card au" style="animation-delay:.05s">
                            <div class="card-head"><span class="card-title">Issue Description</span></div>
                            <div class="desc-body">
                                <p>The assigned Dell Latitude 5540 (<span class="inline-code">AST-00412</span>) has been
                                    showing battery
                                    charging issues since 8 May 2025. The battery charges normally until ~42% and then
                                    stops completely.
                                    Charging indicator shows active but percentage does not increase.</p>
                                <p>Additionally, the laptop runs noticeably hot during Microsoft Teams calls — even with
                                    moderate CPU
                                    usage. The fan ramps up immediately but temperatures remain elevated. Performance
                                    throttling has been
                                    observed during back-to-back meetings.</p>
                                <p>Device is within warranty (expires Jan 2027). Dell ProSupport contract: <span
                                        class="inline-code">DELLPS-9823-HYD</span>. Remote diagnostics on 9 May flagged
                                    battery cell failure
                                    (cell 3 of 4 non-functional).</p>
                            </div>
                        </div>

                        <!-- Resolution Checklist -->
                        <div class="card au" style="animation-delay:.08s">
                            <div class="card-head">
                                <span class="card-title">Resolution Checklist</span>
                                <span style="font-size:12px;color:var(--muted);" id="cl-count">3 / 5 done</span>
                            </div>
                            <div style="padding:16px 20px;">
                                <div class="progress-track">
                                    <div class="progress-fill" id="cl-bar" style="width:60%;"></div>
                                </div>
                                <div class="checklist" id="checklist">
                                    <div class="cl-item done">
                                        <div class="cl-box checked"><svg viewBox="0 0 24 24" fill="none"
                                                stroke="currentColor" stroke-width="3">
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg></div>Run Dell SupportAssist diagnostics — completed 9 May
                                    </div>
                                    <div class="cl-item done">
                                        <div class="cl-box checked"><svg viewBox="0 0 24 24" fill="none"
                                                stroke="currentColor" stroke-width="3">
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg></div>Confirmed battery cell 3 failure via BIOS health report
                                    </div>
                                    <div class="cl-item done">
                                        <div class="cl-box checked"><svg viewBox="0 0 24 24" fill="none"
                                                stroke="currentColor" stroke-width="3">
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg></div>Raised Dell ProSupport case — Case #DS-78234
                                    </div>
                                    <div class="cl-item">
                                        <div class="cl-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                                stroke-width="3">
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg></div>Dell on-site technician visit (14 May 2025, 2:00–4:00 PM)
                                    </div>
                                    <div class="cl-item">
                                        <div class="cl-box"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
                                                stroke-width="3">
                                                <polyline points="20 6 9 17 4 12" />
                                            </svg></div>Verify fix, confirm with customer and close ticket
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Activity Timeline -->
                        <div class="card au" style="animation-delay:.11s;overflow:hidden;">
                            <div class="card-head">
                                <span class="card-title">Activity Timeline</span>
                                <div style="display:flex;gap:6px;">
                                    <span class="tag">5 events</span>
                                </div>
                            </div>
                            <div style="padding:20px;">
                                <div class="timeline">
                                    <!-- Create -->
                                    <div class="tl-item">
                                        <div class="tl-dot-col">
                                            <div class="tl-dot td-create"><svg viewBox="0 0 24 24" fill="none"
                                                    stroke="currentColor" stroke-width="2.5">
                                                    <line x1="12" y1="5" x2="12" y2="19" />
                                                    <line x1="5" y1="12" x2="19" y2="12" />
                                                </svg></div>
                                            <div class="tl-connector"></div>
                                        </div>
                                        <div class="tl-body">
                                            <div class="tl-hd"><span class="tl-author">Karthik Reddy</span><span
                                                    class="tl-action">created
                                                    this ticket via Customer Portal</span><span class="tl-time">11 May ·
                                                    10:34 AM</span></div>
                                        </div>
                                    </div>
                                    <!-- Assign -->
                                    <div class="tl-item">
                                        <div class="tl-dot-col">
                                            <div class="tl-dot td-assign"><svg viewBox="0 0 24 24" fill="none"
                                                    stroke="currentColor" stroke-width="2.5">
                                                    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                                                    <circle cx="12" cy="7" r="4" />
                                                </svg></div>
                                            <div class="tl-connector"></div>
                                        </div>
                                        <div class="tl-body">
                                            <div class="tl-hd"><span class="tl-author">Ravi Menon</span><span
                                                    class="tl-action">assigned
                                                    to</span><span class="tl-pill">Suresh Babu</span><span
                                                    class="tl-time">11 May · 11:02
                                                    AM</span></div>
                                        </div>
                                    </div>
                                    <!-- Status -->
                                    <div class="tl-item">
                                        <div class="tl-dot-col">
                                            <div class="tl-dot td-status"><svg viewBox="0 0 24 24" fill="none"
                                                    stroke="currentColor" stroke-width="2.5">
                                                    <polyline points="23 4 23 10 17 10" />
                                                    <path d="M20.49 15a9 9 0 11-2.12-9.36L23 10" />
                                                </svg></div>
                                            <div class="tl-connector"></div>
                                        </div>
                                        <div class="tl-body">
                                            <div class="tl-hd"><span class="tl-author">Suresh Babu</span><span
                                                    class="tl-action">changed
                                                    status</span><span class="tl-pill">Open</span><span
                                                    style="color:var(--muted);font-size:12px;">→</span><span
                                                    class="tl-pill"
                                                    style="color:var(--warn);border-color:rgba(224,160,0,.3);">In
                                                    Progress</span><span class="tl-time">11 May · 2:15 PM</span></div>
                                        </div>
                                    </div>
                                    <!-- Comment -->
                                    <div class="tl-item">
                                        <div class="tl-dot-col">
                                            <div class="tl-dot td-comment"><svg viewBox="0 0 24 24" fill="none"
                                                    stroke="currentColor" stroke-width="2.5">
                                                    <path
                                                        d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                                                </svg></div>
                                            <div class="tl-connector"></div>
                                        </div>
                                        <div class="tl-body">
                                            <div class="tl-hd"><span class="tl-author">Suresh Babu</span><span
                                                    class="tl-action">added
                                                    internal note</span><span class="tl-time">11 May · 3:40 PM</span>
                                            </div>
                                            <div class="tl-note-box">
                                                <div class="note-label">🔒 Internal Note</div>Dell SupportAssist
                                                confirms Cell 3 failure.
                                                Raising ProSupport case. Will need on-site visit. Customer should avoid
                                                extended calls until
                                                replacement. Consider loaner device from AST-00489.
                                            </div>
                                        </div>
                                    </div>
                                    <!-- Vendor -->
                                    <div class="tl-item">
                                        <div class="tl-dot-col">
                                            <div class="tl-dot td-vendor"><svg viewBox="0 0 24 24" fill="none"
                                                    stroke="currentColor" stroke-width="2.5">
                                                    <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                                                    <line x1="12" y1="2" x2="12" y2="12" />
                                                </svg></div>
                                            <div class="tl-connector"></div>
                                        </div>
                                        <div class="tl-body">
                                            <div class="tl-hd"><span class="tl-author">Suresh Babu</span><span
                                                    class="tl-action">escalated to
                                                    vendor</span><span class="tl-pill"
                                                    style="color:var(--purple);border-color:rgba(124,58,237,.25);">Dell
                                                    ProSupport
                                                    #DS-78234</span><span class="tl-time">12 May · 9:00 AM</span></div>
                                            <div class="tl-comment-box">Dell ProSupport case raised. On-site technician
                                                visit scheduled for 14
                                                May 2025, 2:00–4:00 PM at Hyderabad HQ. Battery replacement pack will be
                                                brought.</div>
                                        </div>
                                    </div>
                                    <!-- Last comment -->
                                    <div class="tl-item">
                                        <div class="tl-dot-col">
                                            <div class="tl-dot td-comment"><svg viewBox="0 0 24 24" fill="none"
                                                    stroke="currentColor" stroke-width="2.5">
                                                    <path
                                                        d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                                                </svg></div>
                                        </div>
                                        <div class="tl-body">
                                            <div class="tl-hd"><span class="tl-author">Suresh Babu</span><span
                                                    class="tl-action">replied to
                                                    customer</span><span class="tl-time">13 May · 8:30 AM</span></div>
                                            <div class="tl-comment-box">Hi Karthik, Dell technician is confirmed for 14
                                                May 2:00 PM at your
                                                floor. I'll be there in person. A loaner device (HP EliteBook,
                                                AST-00489) is reserved for you at
                                                IT helpdesk Floor 1 until this is resolved.</div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Compose -->
                        <div class="card au" style="animation-delay:.14s;overflow:hidden;">
                            <div class="card-head"><span class="card-title">Add Reply / Note</span></div>
                            <div style="padding:16px 20px 20px;">
                                <div class="compose-tabs">
                                    <div class="compose-tab active" onclick="switchTab(this,'reply')">Reply to Customer
                                    </div>
                                    <div class="compose-tab" onclick="switchTab(this,'note')">Internal Note 🔒</div>
                                </div>
                                <textarea class="textarea-input" id="compose-area"
                                    placeholder="Type your reply to the customer…" style="min-height:90px;"></textarea>
                                <div class="compose-footer">
                                    <div class="compose-tools">
                                        <button class="compose-tool-btn" title="Attach"><svg viewBox="0 0 24 24"
                                                fill="none" stroke="currentColor" stroke-width="2">
                                                <path
                                                    d="M21.44 11.05l-9.19 9.19a6 6 0 01-8.49-8.49l9.19-9.19a4 4 0 015.66 5.66l-9.2 9.19a2 2 0 01-2.83-2.83l8.49-8.48" />
                                            </svg></button>
                                        <button class="compose-tool-btn" title="Mention"><svg viewBox="0 0 24 24"
                                                fill="none" stroke="currentColor" stroke-width="2">
                                                <circle cx="12" cy="12" r="4" />
                                                <path d="M16 8v5a3 3 0 006 0v-1a10 10 0 10-3.92 7.94" />
                                            </svg></button>
                                    </div>
                                    <div style="display:flex;gap:7px;">
                                        <button class="btn btn-ghost btn-sm">Save Draft</button>
                                        <button class="btn btn-primary btn-sm" onclick="postReply()">
                                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                                <line x1="22" y1="2" x2="11" y2="13" />
                                                <polygon points="22 2 15 22 11 13 2 9 22 2" />
                                            </svg>
                                            Send Reply
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Attachments -->
                        <div class="card au" style="animation-delay:.17s">
                            <div class="card-head"><span class="card-title">Attachments</span><button
                                    class="btn btn-ghost btn-sm"><svg viewBox="0 0 24 24" fill="none"
                                        stroke="currentColor" stroke-width="2" style="width:12px;height:12px;">
                                        <line x1="12" y1="5" x2="12" y2="19" />
                                        <line x1="5" y1="12" x2="19" y2="12" />
                                    </svg> Add</button></div>
                            <div style="padding:14px 16px;">
                                <div class="attach-item">
                                    <div class="attach-ic aic-img">IMG</div>
                                    <div>
                                        <div class="attach-name">battery_report_screenshot.png</div>
                                        <div class="attach-sz">842 KB · Karthik Reddy · 11 May</div>
                                    </div><button class="btn-icon" style="margin-left:auto;" title="Download"><svg
                                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                                            <polyline points="7 10 12 15 17 10" />
                                            <line x1="12" y1="15" x2="12" y2="3" />
                                        </svg></button>
                                </div>
                                <div class="attach-item">
                                    <div class="attach-ic aic-pdf">PDF</div>
                                    <div>
                                        <div class="attach-name">dell_diagnostics_DS-78234.pdf</div>
                                        <div class="attach-sz">1.2 MB · Suresh Babu · 12 May</div>
                                    </div><button class="btn-icon" style="margin-left:auto;" title="Download"><svg
                                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                                            <polyline points="7 10 12 15 17 10" />
                                            <line x1="12" y1="15" x2="12" y2="3" />
                                        </svg></button>
                                </div>
                                <div class="attach-item">
                                    <div class="attach-ic aic-xls">XLS</div>
                                    <div>
                                        <div class="attach-name">warranty_tracker_Q2_2025.xlsx</div>
                                        <div class="attach-sz">64 KB · Ravi Menon · 13 May</div>
                                    </div><button class="btn-icon" style="margin-left:auto;" title="Download"><svg
                                            viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                                            <polyline points="7 10 12 15 17 10" />
                                            <line x1="12" y1="15" x2="12" y2="3" />
                                        </svg></button>
                                </div>
                            </div>
                        </div>

                    </div><!-- /detail-main -->

                    <!-- ── DETAIL RIGHT SIDEBAR ── -->
                    <div class="detail-sidebar">

                        <!-- Quick Actions -->
                        <div class="ds-card" style="animation-delay:.04s">
                            <div class="ds-head">Quick Actions</div>
                            <div class="ds-body">
                                <div class="action-btns">
                                    <button class="btn btn-success btn-full btn-sm" onclick="markResolved()">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <polyline points="20 6 9 17 4 12" />
                                        </svg>
                                        Mark as Resolved
                                    </button>
                                    <button class="btn btn-warn btn-full btn-sm">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <path d="M18.36 6.64a9 9 0 11-12.73 0" />
                                            <line x1="12" y1="2" x2="12" y2="12" />
                                        </svg>
                                        Escalate to Vendor
                                    </button>
                                    <button class="btn btn-ghost btn-full btn-sm">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <path d="M17 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                                            <circle cx="12" cy="7" r="4" />
                                            <path d="M23 21v-2a4 4 0 00-3-3.87" />
                                            <path d="M16 3.13a4 4 0 010 7.75" />
                                        </svg>
                                        Reassign Ticket
                                    </button>
                                    <button class="btn btn-ghost btn-full btn-sm">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <rect x="2" y="3" width="20" height="14" rx="2" />
                                            <line x1="8" y1="21" x2="16" y2="21" />
                                            <line x1="12" y1="17" x2="12" y2="21" />
                                        </svg>
                                        Schedule Technician Visit
                                    </button>
                                </div>
                            </div>
                        </div>

                        <!-- Ticket Info -->
                        <div class="ds-card" style="animation-delay:.08s">
                            <div class="ds-head">Ticket Details</div>
                            <div class="ds-body">
                                <div>
                                    <div class="ds-label">Status</div>
                                    <select class="select-input" style="font-size:12.5px;padding:7px 10px;"
                                        id="status-select">
                                        <option>Open</option>
                                        <option selected>In Progress</option>
                                        <option>Pending Vendor</option>
                                        <option>Pending Customer</option>
                                        <option>Resolved</option>
                                        <option>Closed</option>
                                    </select>
                                </div>
                                <div style="margin-top:12px;" class="ds-field">
                                    <div class="ds-label">Priority</div>
                                    <div><span class="badge p-high">🔴 High</span></div>
                                </div>
                                <div class="ds-field">
                                    <div class="ds-label">Category</div>
                                    <div class="ds-val">Hardware — Battery / Thermal</div>
                                </div>
                                <div class="ds-field">
                                    <div class="ds-label">Assigned To</div>
                                    <div class="assignee-row-sm">
                                        <div class="mini-av"
                                            style="background:linear-gradient(135deg,#2f4de0,#6d88f8);">SB</div>
                                        <span class="ds-val">Suresh Babu</span>
                                    </div>
                                </div>
                                <div class="ds-field">
                                    <div class="ds-label">Customer</div>
                                    <div class="ds-val">Karthik Reddy</div>
                                    <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">Infosys Ltd ·
                                        Enterprise</div>
                                </div>
                                <div class="ds-field">
                                    <div class="ds-label">Tags</div>
                                    <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:3px;">
                                        <span class="tag">battery</span>
                                        <span class="tag">dell</span>
                                        <span class="tag">thermal</span>
                                        <span class="tag">warranty</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- SLA & Dates -->
                        <div class="ds-card" style="animation-delay:.12s">
                            <div class="ds-head">SLA & Timeline</div>
                            <div class="ds-body">
                                <div class="ds-field">
                                    <div class="ds-label">SLA Due</div>
                                    <div class="ds-val warn">14 May 2025, 5:00 PM ⚠️</div>
                                </div>
                                <div style="margin-bottom:12px;">
                                    <div class="sla-mini-wrap">
                                        <div class="sla-mini-bar">
                                            <div class="sla-mini-fill" style="width:78%;background:#f59e0b;"></div>
                                        </div>
                                        <span
                                            style="font-size:11px;color:var(--warn);font-weight:600;white-space:nowrap;">~6h
                                            left</span>
                                    </div>
                                </div>
                                <div class="ds-field">
                                    <div class="ds-label">Opened</div>
                                    <div class="ds-val">11 May 2025, 10:34 AM</div>
                                </div>
                                <div class="ds-field">
                                    <div class="ds-label">Last Updated</div>
                                    <div class="ds-val">13 May 2025, 8:30 AM</div>
                                </div>
                                <div class="ds-field">
                                    <div class="ds-label">Vendor Visit</div>
                                    <div class="ds-val accent">14 May · 2:00–4:00 PM</div>
                                </div>
                                <div class="ds-field">
                                    <div class="ds-label">Vendor Case</div>
                                    <div class="ds-val accent">Dell #DS-78234</div>
                                </div>
                            </div>
                        </div>

                        <!-- Asset / Warranty -->
                        <div class="ds-card" style="animation-delay:.16s">
                            <div class="ds-head">Asset & Warranty</div>
                            <div class="ds-body">
                                <div class="warranty-row">
                                    <div class="warranty-ic ic-blue"><svg viewBox="0 0 24 24" fill="none"
                                            stroke="currentColor" stroke-width="2">
                                            <rect x="2" y="3" width="20" height="14" rx="2" />
                                            <line x1="8" y1="21" x2="16" y2="21" />
                                            <line x1="12" y1="17" x2="12" y2="21" />
                                        </svg></div>
                                    <div>
                                        <div class="warranty-name">Dell Latitude 5540 Core i7</div>
                                        <div class="warranty-exp">AST-00412 · Warranty till Jan 2027</div>
                                    </div>
                                </div>
                                <div style="margin-top:12px;">
                                    <div class="ds-label">Purchased</div>
                                    <div class="ds-val">12 Jan 2024 · ₹92,500</div>
                                </div>
                                <div class="ds-field" style="margin-top:10px;">
                                    <div class="ds-label">Purchase Order</div>
                                    <div class="ds-val accent">PO-2024-0118</div>
                                </div>
                                <div class="ds-field">
                                    <div class="ds-label">Invoice</div>
                                    <button class="btn btn-ghost btn-sm btn-full" style="margin-top:2px;">
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
                                            style="width:12px;height:12px;">
                                            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                                            <polyline points="7 10 12 15 17 10" />
                                            <line x1="12" y1="15" x2="12" y2="3" />
                                        </svg>
                                        Download INV-2024-0118.pdf
                                    </button>
                                </div>
                            </div>
                        </div>

                    </div><!-- /detail-sidebar -->
                </div><!-- /detail-layout -->
            </div><!-- /agent-content -->
        </div><!-- /agent-main -->
    </div><!-- /page-detail -->

    <!-- Toast -->
    <div class="toast hidden" id="toast">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="color:#22c55e;">
            <polyline points="20 6 9 17 4 12" />
        </svg>
        <span id="toast-msg">Done!</span>
    </div>

    <script>
        /* ─── AGENT DATA ─── */
        const QUEUE = [
            { id: 'TKT-2841', title: 'Dell Latitude 5540 — Battery not charging beyond 42%, overheating during calls', customer: 'Karthik Reddy', company: 'Infosys Ltd', asset: 'Dell Latitude 5540', assetType: 'Hardware', category: 'Hardware Fault', priority: 'High', status: 'In Progress', sla: '14 May, 5 PM', slaStatus: 'warn', assignee: 'SB', assigneeName: 'Suresh Babu', assigneeColor: '#2f4de0', mine: true, delay: 0 },
            { id: 'TKT-2844', title: 'HP ProLiant DL380 — RAID controller PERC H730 shows degraded state, disk 4 predictive failure', customer: 'Preethi Nair', company: 'Wipro Ltd', asset: 'HP ProLiant DL380', assetType: 'Hardware', category: 'Hardware Fault', priority: 'Critical', status: 'Open', sla: 'Today, 2 PM', slaStatus: 'over', assignee: 'SB', assigneeName: 'Suresh Babu', assigneeColor: '#2f4de0', mine: true, delay: .04 },
            { id: 'TKT-2839', title: 'Cisco Catalyst 9200 — PoE port 12 not powering IP phone after firmware v17.9.4 update', customer: 'Sandeep Rao', company: 'HCL Technologies', asset: 'Cisco 9200', assetType: 'Networking', category: 'Networking', priority: 'Medium', status: 'Pending Vendor', sla: '16 May, 5 PM', slaStatus: 'ok', assignee: 'SB', assigneeName: 'Suresh Babu', assigneeColor: '#2f4de0', mine: true, delay: .08 },
            { id: 'TKT-2830', title: 'Microsoft 365 — SharePoint Online inaccessible for 3 users, OneDrive sync stuck at 0%', customer: 'Meera Joshi', company: 'TechMahindra', asset: 'Microsoft 365', assetType: 'SaaS', category: 'Software / License', priority: 'High', status: 'In Progress', sla: '13 May, 5 PM', slaStatus: 'over', assignee: 'AS', assigneeName: 'Ananya Sharma', assigneeColor: '#7c3aed', mine: false, delay: .12 },
            { id: 'TKT-2828', title: 'Adobe Creative Cloud — License activation failing on 2 machines post-Win11 update', customer: 'Arjun Pillai', company: 'Infosys Ltd', asset: 'Adobe CC Teams', assetType: 'Software', category: 'Software / License', priority: 'Low', status: 'Open', sla: '17 May, 5 PM', slaStatus: 'ok', assignee: 'AS', assigneeName: 'Ananya Sharma', assigneeColor: '#7c3aed', mine: false, delay: .16 },
            { id: 'TKT-2821', title: 'Fortinet FortiGate 60F — VPN tunnel dropping every 4 hours; IPSec phase 2 renegotiation failure', customer: 'Lakshmi Devi', company: 'Mphasis', asset: 'FortiGate 60F', assetType: 'Networking', category: 'Networking', priority: 'High', status: 'Pending Vendor', sla: '15 May, 5 PM', slaStatus: 'warn', assignee: 'SB', assigneeName: 'Suresh Babu', assigneeColor: '#2f4de0', mine: true, delay: .20 },
            { id: 'TKT-2815', title: 'Kaspersky Endpoint Security — Policy deployment failing on 8 nodes; event log shows auth errors', customer: 'Vijay Kumar', company: 'Cognizant', asset: 'Kaspersky ES', assetType: 'Software', category: 'Software / License', priority: 'Medium', status: 'In Progress', sla: '18 May, 5 PM', slaStatus: 'ok', assignee: 'AS', assigneeName: 'Ananya Sharma', assigneeColor: '#7c3aed', mine: false, delay: .24 },
            { id: 'TKT-2800', title: 'Dell PowerEdge R740 — Fan modules 3 & 4 throwing critical alerts; chassis temp rising', customer: 'Shalini Verma', company: 'Infosys Ltd', asset: 'Dell PowerEdge R740', assetType: 'Hardware', category: 'Hardware Fault', priority: 'Critical', status: 'Resolved', sla: '12 May, 5 PM', slaStatus: 'ok', assignee: 'SB', assigneeName: 'Suresh Babu', assigneeColor: '#2f4de0', mine: true, delay: .28 },
        ];

        const STATUS_MAP = {
            'Open': 'b-open',
            'In Progress': 'b-inprog',
            'Pending Vendor': 'b-pending',
            'Resolved': 'b-resolved',
            'Closed': 'b-closed',
        };
        const PRIO_MAP = {
            'Critical': 'p-critical',
            'High': 'p-high',
            'Medium': 'p-medium',
            'Low': 'p-low',
        };
        const ASSET_TYPE_ICONS = {
            Hardware: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2"/>',
            Software: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
            SaaS: '<path d="M18 10h-1.26A8 8 0 109 20h9a5 5 0 000-10z"/>',
            Networking: '<rect x="2" y="2" width="6" height="6" rx="1"/><rect x="16" y="2" width="6" height="6" rx="1"/><rect x="9" y="16" width="6" height="6" rx="1"/><line x1="5" y1="8" x2="5" y2="14"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="5" y1="14" x2="12" y2="19"/><line x1="19" y1="14" x2="12" y2="19"/>',
        };
        const SLA_MAP = {
            ok: { cls: 'sla-ok', icon: '✓' },
            warn: { cls: 'sla-warn', icon: '⚠' },
            over: { cls: 'sla-over', icon: '!' },
        };

        let currentFilter = 'all';
        let currentAgent = { name: 'Suresh Babu', initials: 'SB', color: 'linear-gradient(135deg,#2f4de0,#6d88f8)', role: 'Senior Technician' };

        /* ─── NAV ─── */
        function goTo(pageId) {
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById(pageId).classList.add('active');
            window.scrollTo(0, 0);
        }

        function agentLogin(name, initials, color, role) {
            currentAgent = { name, initials, color: `linear-gradient(135deg,${color},${color}aa)`, role };
            ['sb-av', 'sb-av-2', 'topbar-av', 'topbar-av-2'].forEach(id => {
                const el = document.getElementById(id);
                if (el) { el.textContent = initials; el.style.background = currentAgent.color; }
            });
            ['sb-name', 'sb-name-2', 'topbar-name', 'topbar-name-2'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = name;
            });
            ['sb-role', 'sb-role-2'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.textContent = role;
            });
            goTo('page-dashboard');
        }

        /* ─── QUEUE ─── */
        function renderQueue(filter) {
            currentFilter = filter;
            let data = QUEUE;
            if (filter === 'mine') data = QUEUE.filter(t => t.mine);
            else if (filter === 'open') data = QUEUE.filter(t => t.status === 'Open');
            else if (filter === 'inprog') data = QUEUE.filter(t => t.status === 'In Progress');
            else if (filter === 'pending') data = QUEUE.filter(t => t.status === 'Pending Vendor');
            else if (filter === 'resolved') data = QUEUE.filter(t => t.status === 'Resolved');

            const tbody = document.getElementById('queue-tbody');
            tbody.innerHTML = data.map((t, i) => {
                const sla = SLA_MAP[t.slaStatus];
                const isSelected = t.id === 'TKT-2841';
                return `
    <tr class="${isSelected ? 'selected-row' : ''}" onclick="openDetail('${t.id}')" style="animation:fadeUp .28s ease ${i * .04}s both;">
      <td><div class="tkt-id">${t.id}</div></td>
      <td>
        <div class="tkt-title-cell">
          <div class="tkt-title">${t.title.length > 65 ? t.title.slice(0, 65) + '…' : t.title}</div>
          <div class="tkt-customer">${t.customer} · ${t.company}</div>
        </div>
      </td>
      <td>
        <div class="tkt-asset-chip">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${ASSET_TYPE_ICONS[t.assetType]}</svg>
          ${t.category}
        </div>
      </td>
      <td><span class="badge ${PRIO_MAP[t.priority]}">${t.priority}</span></td>
      <td><span class="badge ${STATUS_MAP[t.status]}"><span class="badge-dot"></span>${t.status}</span></td>
      <td><span class="sla-chip ${sla.cls}">${sla.icon} ${t.sla}</span></td>
      <td>
        <div class="assignee-cell">
          <div class="mini-av" style="background:linear-gradient(135deg,${t.assigneeColor},${t.assigneeColor}aa);">${t.assignee}</div>
          <span style="font-size:12.5px;color:var(--text-soft);">${t.assigneeName.split(' ')[0]}</span>
        </div>
      </td>
      <td>
        <div class="row-actions">
          <button class="btn-icon" title="Open ticket" onclick="event.stopPropagation();openDetail('${t.id}')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
          <button class="btn-icon" title="Assign to me" onclick="event.stopPropagation();showToast('Ticket ${t.id} assigned to you')">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </button>
        </div>
      </td>
    </tr>`;
            }).join('');
        }

        function filterQueue(filter, el) {
            document.querySelectorAll('.qf-chip').forEach(c => c.classList.remove('active'));
            el.classList.add('active');
            renderQueue(filter);
        }

        function openDetail(id) {
            const t = QUEUE.find(q => q.id === id);
            if (t) {
                document.getElementById('breadcrumb-id').textContent = t.id;
                document.getElementById('d-id').textContent = t.id;
                document.getElementById('d-title').textContent = t.title;
                document.getElementById('d-badges').innerHTML =
                    `<span class="badge ${STATUS_MAP[t.status]}"><span class="badge-dot"></span>${t.status}</span>
       <span class="badge ${PRIO_MAP[t.priority]}">${t.priority === 'Critical' ? '🚨' : t.priority === 'High' ? '🔴' : t.priority === 'Medium' ? '🟡' : '🟢'} ${t.priority} Priority</span>
       <span class="badge" style="background:var(--purple-bg);color:var(--purple);">🔧 ${t.assetType}</span>`;
            }
            goTo('page-detail');
        }

        /* ─── CHECKLIST ─── */
        document.addEventListener('click', e => {
            const box = e.target.closest('.cl-box');
            if (!box) return;
            const item = box.closest('.cl-item');
            const checked = box.classList.toggle('checked');
            box.querySelector('svg').style.display = checked ? 'block' : 'none';
            item.classList.toggle('done', checked);
            const total = document.querySelectorAll('.cl-item').length;
            const done = document.querySelectorAll('.cl-item.done').length;
            document.getElementById('cl-bar').style.width = (done / total * 100) + '%';
            document.getElementById('cl-count').textContent = `${done} / ${total} done`;
        });

        /* ─── COMPOSE TABS ─── */
        function switchTab(el, mode) {
            document.querySelectorAll('.compose-tab').forEach(t => t.classList.remove('active'));
            el.classList.add('active');
            const area = document.getElementById('compose-area');
            area.placeholder = mode === 'reply'
                ? 'Type your reply to the customer…'
                : '🔒 Internal note — visible only to your team…';
            area.style.background = mode === 'note' ? '#fffbeb' : '';
            area.style.borderColor = mode === 'note' ? '#fde68a' : '';
        }

        /* ─── ACTIONS ─── */
        function postReply() {
            const area = document.getElementById('compose-area');
            if (!area.value.trim()) { area.style.borderColor = 'var(--danger)'; setTimeout(() => area.style.borderColor = '', 1400); return; }
            showToast('Reply sent to customer');
            area.value = '';
            area.style.background = '';
            area.style.borderColor = '';
        }

        function markResolved() {
            document.getElementById('status-select').value = 'Resolved';
            showToast('Ticket marked as Resolved ✓');
        }

        /* ─── TOAST ─── */
        function showToast(msg) {
            const t = document.getElementById('toast');
            document.getElementById('toast-msg').textContent = msg;
            t.classList.remove('hidden');
            clearTimeout(t._timer);
            t._timer = setTimeout(() => t.classList.add('hidden'), 3200);
        }

        /* ─── INIT ─── */
        renderQueue('all');
    </script>
</body>

</html>