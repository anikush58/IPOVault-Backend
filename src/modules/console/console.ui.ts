import { FAVICON_DATA_URI } from './console.favicon';

const CONSOLE_REGISTRAR_CHIPS: ReadonlyArray<{ code: string; label: string }> = [
  { code: 'KFINTECH', label: 'KFin Technologies Limited' },
  { code: 'MUFG_INTIME', label: 'MUFG Intime India / Link Intime' },
  { code: 'BIGSHARE', label: 'Bigshare Services Pvt Ltd' },
  { code: 'MAASHITLA', label: 'Maashitla Securities Pvt Ltd' },
  { code: 'SKYLINE', label: 'Skyline Financial Services Pvt Ltd' },
  { code: 'PURVA', label: 'Purva Sharegistry (India) Pvt Ltd' },
  { code: 'CAMEO', label: 'Cameo Corporate Services Ltd' },
  { code: 'INTEGRATED', label: 'Integrated Registry Management Services' },
  { code: 'MAS', label: 'MAS Services Limited' },
  { code: 'ALANKIT', label: 'Alankit Assignments Limited' },
  { code: 'BEETAL', label: 'Beetal Financial & Computer Services' },
  { code: 'MUDRA', label: 'Mudra RTA Private Limited' },
  { code: 'DATAMATICS', label: 'Datamatics Business Solutions' },
  { code: 'VCCIPL', label: 'Venture Capital & Corporate Investments' },
  { code: 'ANKIT', label: 'Ankit Consultancy Private Limited' },
  { code: 'SK_INFO', label: 'S.K. Info Solutions Private Limited' },
  { code: 'SHAREX', label: 'Sharex Dynamic (India) Pvt Ltd' },
  { code: 'MCS', label: 'MCS Share Transfer Agent Limited' },
  { code: 'NICHE', label: 'Niche Technologies Private Limited' },
  { code: 'MAHESHWARI', label: 'Maheshwari Datamatics Pvt Ltd' },
  { code: 'SATELLITE', label: 'Satellite Corporate Services Pvt Ltd' },
  { code: 'ACCURATE', label: 'Accurate Securities & Registry Pvt Ltd' },
];

function renderRegistrarChipsHtml(targetField: 'part' | 'allot'): string {
  return CONSOLE_REGISTRAR_CHIPS.map(
    (chip) =>
      `<button type="button" class="registrar-chip" data-reg-chip="${chip.code}" data-reg-target="${targetField}" title="${chip.label}" onclick="selectRegistrarCodeChip('${chip.code}', '${targetField}')">${chip.code}</button>`,
  ).join('');
}

export function renderConsoleHtml(_baseUrl = '/api/v1/console/api'): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>IPOVault — Backend Admin Console</title>
  <link rel="icon" type="image/png" href="${FAVICON_DATA_URI}" />
  <link rel="shortcut icon" type="image/png" href="${FAVICON_DATA_URI}" />
  <link rel="apple-touch-icon" href="${FAVICON_DATA_URI}" />
  
  <!-- Google Fonts: Google Sans Flex, JetBrains Mono -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@300;400;500;600;700&family=Google+Sans:wght@400;500;700&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet" />
  
  <!-- Feather Icons CDN -->
  <script src="https://unpkg.com/feather-icons"></script>
  
  <style>
    /* IPOVault Modern SaaS Application Theme */
    :root {
      --bg-app: #F8FAFC;
      --bg-sidebar: #0F172A;
      --bg-surface: #FFFFFF;
      --bg-hover: #F1F5F9;
      --bg-active: #E2E8F0;
      
      --border-color: #E2E8F0;
      --border-subtle: #F1F5F9;
      
      --text-main: #0F172A;
      --text-muted: #64748B;
      --text-subtle: #94A3B8;
      
      --primary: #4F46E5;
      --primary-light: #EEF2FF;
      --primary-hover: #4338CA;
      
      /* Status Colors */
      --status-open-bg: #DCFCE7;
      --status-open-fg: #15803D;
      
      --status-upcoming-bg: #FEF3C7;
      --status-upcoming-fg: #D97706;
      
      --status-closed-bg: #F1F5F9;
      --status-closed-fg: #64748B;

      --status-published-bg: #EEF2FF;
      --status-published-fg: #4F46E5;

      --shadow-card: 0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.03);
    }

    body.dark-mode {
      --bg-app: #090D16;
      --bg-sidebar: #0B0F19;
      --bg-surface: #0F172A;
      --bg-hover: #1E293B;
      --bg-active: #334155;
      
      --border-color: #1E293B;
      --border-subtle: #0F172A;
      
      --text-main: #F8FAFC;
      --text-muted: #94A3B8;
      --text-subtle: #64748B;
      
      --primary: #818CF8;
      --primary-light: #1E1B4B;
      --primary-hover: #6366F1;
      
      --shadow-card: 0 4px 12px rgba(0, 0, 0, 0.3);
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    html, body, button, input, select, textarea {
      font-family: 'Google Sans Flex', 'Google Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }

    html, body {
      width: 100%;
      max-width: 100vw;
      height: 100vh;
      height: 100dvh;
      margin: 0;
      padding: 0;
      overflow: hidden;
      background-color: var(--bg-app);
      color: var(--text-main);
      -webkit-text-size-adjust: 100%;
    }

    /* SaaS Application Root Layout */
    .app-root {
      display: flex;
      width: 100vw;
      max-width: 100vw;
      height: 100vh;
      height: 100dvh;
      overflow: hidden;
      position: relative;
    }

    /* Mobile Sidebar Backdrop Overlay */
    .sidebar-backdrop {
      display: none;
      position: fixed;
      inset: 0;
      background-color: rgba(15, 23, 42, 0.65);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      z-index: 998;
      opacity: 0;
      transition: opacity 0.25s ease;
      pointer-events: none;
    }

    body.mobile-sidebar-open .sidebar-backdrop {
      display: block;
      opacity: 1;
      pointer-events: auto;
    }

    /* Sidebar Styling (Dark Modern SaaS Sidebar) */
    .sidebar {
      width: 250px;
      background-color: var(--bg-sidebar);
      display: flex;
      flex-direction: column;
      padding: 20px 14px;
      flex-shrink: 0;
      color: #94A3B8;
      transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1), padding 0.25s cubic-bezier(0.4, 0, 0.2, 1), transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
      position: relative;
      z-index: 999;
    }

    .mobile-sidebar-close {
      display: none !important;
    }

    .sidebar.collapsed {
      width: 72px;
      padding: 20px 10px;
    }

    .sidebar.collapsed .brand-title,
    .sidebar.collapsed .workspace-picker,
    .sidebar.collapsed .nav-group-title,
    .sidebar.collapsed .nav-item span,
    .sidebar.collapsed .user-info {
      display: none !important;
    }

    .sidebar.collapsed .brand-logo {
      justify-content: center;
    }

    .sidebar.collapsed .nav-item {
      width: 40px;
      height: 40px;
      padding: 0;
      margin: 2px auto;
      justify-content: center;
      border-radius: 10px;
    }

    .sidebar.collapsed .nav-item i,
    .sidebar.collapsed .nav-item svg {
      width: 16px;
      height: 16px;
    }

    .sidebar.collapsed .user-profile {
      justify-content: center;
      padding: 6px 0;
    }

    .sidebar-brand { margin-bottom: 24px; }
    .brand-logo { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; }
    .logo-box {
      width: 32px;
      height: 32px;
      background-color: var(--primary);
      color: #FFFFFF;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-family: 'Google Sans Flex', 'Google Sans', sans-serif;
    }
    .brand-title { font-family: 'Google Sans Flex', 'Google Sans', sans-serif; font-weight: 700; font-size: 18px; color: #F8FAFC; letter-spacing: -0.3px; }

    .workspace-picker {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 12px;
      background-color: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 8px;
      cursor: pointer;
      font-size: 12px;
      font-weight: 600;
      color: #E2E8F0;
    }
    .workspace-picker i,
    .workspace-picker svg { width: 13px; height: 13px; color: #94A3B8; }

    /* Navigation Menu */
    .sidebar-nav { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 9px 12px;
      border-radius: 8px;
      color: #94A3B8;
      text-decoration: none;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
      background: transparent;
      border: none;
      width: 100%;
      text-align: left;
    }
    .nav-item:hover { background-color: rgba(255, 255, 255, 0.07); color: #F8FAFC; }
    .nav-item.active { background-color: var(--primary); color: #FFFFFF; font-weight: 600; box-shadow: 0 2px 8px rgba(79, 70, 229, 0.3); }
    .nav-item i,
    .nav-item svg { width: 16px; height: 16px; min-width: 16px; flex-shrink: 0; }

    .nav-group-title {
      font-size: 11px;
      font-weight: 700;
      color: #64748B;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      padding: 16px 10px 6px 10px;
    }

    /* Sidebar User Profile Footer */
    .sidebar-footer { border-top: 1px solid rgba(255, 255, 255, 0.08); padding-top: 14px; margin-top: 8px; }
    .user-profile { display: flex; align-items: center; gap: 10px; padding: 6px 8px; border-radius: 8px; }
    .user-avatar-box {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background-color: var(--primary);
      color: #FFFFFF;
      font-weight: 700;
      font-size: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .user-info { display: flex; flex-direction: column; flex: 1; min-width: 0; }
    .user-name { font-size: 12px; font-weight: 600; color: #F8FAFC; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .user-email { font-size: 11px; color: #64748B; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    /* Main Workspace Area */
    .main-workspace { flex: 1; min-width: 0; display: flex; flex-direction: column; background-color: var(--bg-app); overflow: hidden; }

    /* Top Breadcrumb & Actions Bar */
    .top-bar {
      min-height: 60px;
      height: auto;
      background-color: var(--bg-surface);
      border-bottom: 1px solid var(--border-color);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 24px;
      flex-shrink: 0;
      flex-wrap: wrap;
      gap: 12px;
    }

    .breadcrumbs { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 500; color: var(--text-muted); flex-wrap: wrap; min-width: 0; }
    .breadcrumb-active { color: var(--text-main); font-weight: 600; }
    .breadcrumbs i,
    .breadcrumbs svg { width: 13px; height: 13px; color: var(--text-subtle); flex-shrink: 0; }

    .top-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }

    .search-input-box {
      display: flex;
      align-items: center;
      gap: 8px;
      background-color: var(--bg-hover);
      border: 1px solid var(--border-color);
      border-radius: 8px;
      padding: 7px 14px;
      width: 220px;
      max-width: 100%;
    }
    .search-input-box i,
    .search-input-box svg { width: 13px; height: 13px; color: var(--text-muted); flex-shrink: 0; }
    .search-input-box input {
      border: none;
      background: none;
      font-size: 13px;
      color: var(--text-main);
      outline: none;
      width: 100%;
    }

    .icon-btn {
      background: var(--bg-hover);
      border: 1px solid var(--border-color);
      color: var(--text-muted);
      cursor: pointer;
      padding: 8px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      min-width: 36px;
      min-height: 36px;
      transition: background-color 0.15s ease, color 0.15s ease;
    }
    .icon-btn i,
    .icon-btn svg { width: 16px; height: 16px; }
    .icon-btn:hover { background-color: var(--bg-active); color: var(--text-main); }

    /* Section View Tab Switching */
    .section-view {
      display: none !important;
    }
    .section-view.active {
      display: flex !important;
      flex-direction: column;
      gap: 20px;
    }

    /* Content Area */
    .workspace-content {
      flex: 1;
      overflow-y: auto;
      padding: 28px;
      display: flex;
      flex-direction: column;
      gap: 24px;
      -webkit-overflow-scrolling: touch;
    }

    /* KPI Grid */
    .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 18px; margin-bottom: 8px; }
    .stat-card {
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: 12px;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      box-shadow: var(--shadow-card);
    }
    .stat-title { font-size: 12px; font-weight: 600; color: var(--text-muted); }
    .stat-value { font-size: 28px; font-weight: 700; color: var(--text-main); }

    /* Status Pills & Badges */
    .status-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
    }
    .status-pill.open { background-color: var(--status-open-bg); color: var(--status-open-fg); }
    .status-pill.closing_today, .status-pill.closing-today { background-color: #FEF3C7; color: #D97706; }
    .status-pill.upcoming { background-color: var(--status-upcoming-bg); color: var(--status-upcoming-fg); }
    .status-pill.closed, .status-pill.allotment-completed, .status-pill.allotment_completed, .status-pill.allotment-pending, .status-pill.allotment_pending { background-color: var(--status-closed-bg); color: var(--status-closed-fg); }
    .status-pill.published, .status-pill.listed, .status-pill.listing-pending, .status-pill.listing_pending { background-color: var(--status-published-bg); color: var(--status-published-fg); }

    /* In-Row Interactive Status Select */
    .status-pill-select {
      display: inline-flex;
      align-items: center;
      padding: 4px 22px 4px 9px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
      border: 1px solid rgba(0, 0, 0, 0.08);
      cursor: pointer;
      appearance: none;
      -webkit-appearance: none;
      -moz-appearance: none;
      background-repeat: no-repeat;
      background-position: right 6px center;
      background-size: 11px;
      transition: all 0.18s ease;
      outline: none;
    }
    .status-pill-select:hover {
      filter: brightness(0.96);
      border-color: rgba(0, 0, 0, 0.22);
    }
    body.dark-mode .status-pill-select {
      border-color: rgba(255, 255, 255, 0.12);
    }
    body.dark-mode .status-pill-select:hover {
      filter: brightness(1.12);
      border-color: rgba(255, 255, 255, 0.28);
    }
    .status-pill-select:focus {
      box-shadow: 0 0 0 2px var(--primary);
    }
    .status-pill-select.open {
      background-color: var(--status-open-bg);
      color: var(--status-open-fg);
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2315803D' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    }
    .status-pill-select.closing_today, .status-pill-select.closing-today {
      background-color: #FEF3C7;
      color: #D97706;
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23D97706' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    }
    .status-pill-select.upcoming {
      background-color: var(--status-upcoming-bg);
      color: var(--status-upcoming-fg);
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23D97706' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    }
    .status-pill-select.closed, .status-pill-select.allotment-completed, .status-pill-select.allotment_completed, .status-pill-select.allotment-pending, .status-pill-select.allotment_pending {
      background-color: var(--status-closed-bg);
      color: var(--status-closed-fg);
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    }
    .status-pill-select.published, .status-pill-select.listed, .status-pill-select.listing-pending, .status-pill-select.listing_pending {
      background-color: var(--status-published-bg);
      color: var(--status-published-fg);
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%234F46E5' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    }
    .status-pill-select.draft {
      background-color: var(--bg-hover);
      color: var(--text-muted);
      background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2364748B' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
    }
    .status-pill-select option {
      background-color: var(--bg-surface);
      color: var(--text-main);
      font-weight: 500;
    }
    .status-pill-select.saving {
      opacity: 0.5;
      pointer-events: none;
    }

    .status-filter-pills {
      display: flex;
      gap: 8px;
      align-items: center;
      overflow-x: auto;
      white-space: nowrap;
      padding: 4px 2px 8px 2px;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
    }
    .status-filter-pills::-webkit-scrollbar {
      display: none;
    }
    .filter-pill {
      padding: 6px 14px;
      border-radius: 20px;
      border: 1px solid var(--border-color);
      background-color: var(--bg-hover);
      color: var(--text-muted);
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s ease;
      flex-shrink: 0;
      white-space: nowrap;
    }
    .filter-pill:hover {
      background-color: var(--bg-active);
      color: var(--text-main);
    }
    .filter-pill.active {
      background-color: var(--primary);
      color: #FFFFFF;
      border-color: var(--primary);
      font-weight: 600;
      box-shadow: 0 2px 6px rgba(79, 70, 229, 0.25);
    }
    .filter-pill .pill-badge {
      font-size: 11px;
      padding: 1px 6px;
      border-radius: 10px;
      background: rgba(0, 0, 0, 0.08);
      color: inherit;
      font-weight: 700;
      margin-left: 6px;
      display: inline-block;
      vertical-align: middle;
    }
    body.dark-mode .filter-pill .pill-badge {
      background: rgba(255, 255, 255, 0.12);
    }
    .filter-pill.active .pill-badge {
      background: rgba(255, 255, 255, 0.28) !important;
      color: #FFFFFF !important;
    }

    /* Grid Table System */
    .grid-table-box {
      width: 100%;
      max-width: 100%;
      border: 1px solid var(--border-color);
      border-radius: 12px;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      background: var(--bg-surface);
      box-shadow: var(--shadow-card);
    }

    table { width: 100%; border-collapse: collapse; text-align: left; min-width: 620px; }
    th {
      background: var(--bg-hover);
      padding: 12px 18px;
      font-size: 12px;
      color: var(--text-muted);
      font-weight: 600;
      border-bottom: 1px solid var(--border-color);
      white-space: nowrap;
    }
    td {
      padding: 14px 18px;
      border-bottom: 1px solid var(--border-subtle);
      font-size: 13px;
      color: var(--text-main);
    }
    tr:last-child td { border-bottom: none; }
    tr:hover td { background-color: var(--bg-hover); }

    /* Controls & Buttons */
    .btn-primary {
      background-color: var(--primary);
      color: #FFFFFF;
      border: none;
      padding: 9px 18px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      transition: all 0.15s ease;
      min-height: 38px;
      white-space: nowrap;
    }
    .btn-primary:hover { background-color: var(--primary-hover); transform: translateY(-1px); }

    .btn-secondary {
      background-color: var(--bg-surface);
      color: var(--text-main);
      border: 1px solid var(--border-color);
      padding: 8px 16px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      min-height: 38px;
      white-space: nowrap;
    }
    .btn-secondary:hover { background-color: var(--bg-hover); }

    .btn-success { background-color: #10B981; color: #FFFFFF; border: none; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; min-height: 38px; }
    .btn-danger { background-color: #EF4444; color: #FFFFFF; border: none; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; min-height: 38px; }
    .btn-warning { background-color: #F59E0B; color: #FFFFFF; border: none; padding: 8px 16px; border-radius: 8px; font-size: 13px; font-weight: 600; cursor: pointer; min-height: 38px; }

    /* Clickable Table Row */
    .clickable-row {
      cursor: pointer;
      transition: background-color 0.15s ease;
    }
    .clickable-row:hover td {
      background-color: var(--bg-hover) !important;
    }

    /* Pagination Styles */
    .manual-pagination-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      padding: 12px 18px;
      background: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-top: none;
      border-radius: 0 0 12px 12px;
      font-size: 13px;
    }
    .pagination-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 32px;
      height: 32px;
      padding: 0 10px;
      border-radius: 6px;
      border: 1px solid var(--border-color);
      background: var(--bg-surface);
      color: var(--text-main);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.15s ease;
      user-select: none;
    }
    .pagination-btn:hover:not(:disabled):not(.active) {
      background: var(--bg-hover);
      border-color: var(--text-muted);
    }
    .pagination-btn.active {
      background: var(--primary) !important;
      border-color: var(--primary) !important;
      color: #FFFFFF !important;
      cursor: default;
    }
    .pagination-btn:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
    .pagination-ellipsis {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 24px;
      height: 32px;
      color: var(--text-muted);
      font-size: 13px;
    }

    /* Segmented Actions Icon Group (Table: 212px for 5 icons, Form: 212px for 5 icons) */
    .table-action-group {
      display: inline-flex;
      align-items: center;
      width: 212px;
      height: 36px;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      overflow: hidden;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
      vertical-align: middle;
      flex-shrink: 0;
    }

    .form-action-group {
      display: inline-flex;
      align-items: center;
      width: 212px;
      height: 36px;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      overflow: hidden;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
      vertical-align: middle;
      flex-shrink: 0;
    }

    .table-action-btn, .form-action-btn {
      flex: 1;
      height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      background: transparent;
      border: none;
      border-right: 1px solid #E2E8F0;
      cursor: pointer;
      padding: 0;
      transition: background-color 0.15s ease, transform 0.1s ease;
    }

    .table-action-btn:last-child, .form-action-btn:last-child {
      border-right: none;
    }

    .table-action-btn:hover, .form-action-btn:hover {
      background-color: #F8FAFC;
    }

    .table-action-btn:active, .form-action-btn:active {
      background-color: #F1F5F9;
      transform: scale(0.95);
    }

    body.dark-mode .table-action-group, body.dark-mode .form-action-group {
      background: #0F172A;
      border-color: #1E293B;
    }

    body.dark-mode .table-action-btn, body.dark-mode .form-action-btn {
      border-right-color: #1E293B;
    }

    body.dark-mode .table-action-btn:hover, body.dark-mode .form-action-btn:hover {
      background-color: #1E293B;
    }

    /* Back Button & Edit Header Buttons */
    .btn-back-manual {
      height: 36px;
      padding: 0 16px;
      background-color: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 6px;
      color: #0F172A;
      font-weight: 600;
      font-size: 13px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      cursor: pointer;
      transition: all 0.15s ease;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
      white-space: nowrap;
    }

    .btn-back-manual:hover {
      background-color: #F8FAFC;
      border-color: #CBD5E1;
    }

    body.dark-mode .btn-back-manual {
      background-color: #0F172A;
      border-color: #1E293B;
      color: #F8FAFC;
    }

    body.dark-mode .btn-back-manual svg {
      stroke: #F8FAFC;
    }

    body.dark-mode .btn-back-manual:hover {
      background-color: #1E293B;
    }

    /* Form Header Actions Bar */
    .form-header-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      margin-bottom: 4px;
    }

    .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; }
    .form-group { display: flex; flex-direction: column; gap: 6px; width: 100%; }
    .form-group label { font-size: 12px; font-weight: 600; color: var(--text-muted); }
    .form-group input, .form-group select, .form-group textarea {
      background: var(--bg-hover);
      border: 1px solid var(--border-color);
      border-radius: 8px;
      padding: 9px 12px;
      color: var(--text-main);
      font-size: 13px;
      outline: none;
      width: 100%;
      box-sizing: border-box;
      min-height: 38px;
    }
    .form-group input:focus, .form-group select:focus, .form-group textarea:focus { border-color: var(--primary); }

    .alert-box { padding: 12px 16px; border-radius: 8px; font-size: 13px; display: flex; flex-direction: column; gap: 4px; }
    .alert-box.success { background: #ECFDF5; border: 1px solid #10B981; color: #065F46; }
    .alert-box.danger { background: #FEF2F2; border: 1px solid #EF4444; color: #991B1B; }

    .mono { font-family: 'JetBrains Mono', monospace; }

    /* Responsive Breakpoints */
    @media (max-width: 1100px) {
      .workspace-content { padding: 20px 16px; gap: 18px; }
      .top-bar { padding: 10px 16px; }
      .search-input-box { width: 180px; }
      .form-grid { grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); }
    }

    @media (max-width: 768px) {
      /* Off-canvas mobile navigation drawer */
      .sidebar {
        position: fixed;
        top: 0;
        bottom: 0;
        left: 0;
        width: 270px;
        height: 100vh;
        height: 100dvh;
        z-index: 1000;
        transform: translateX(-100%);
        transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
        box-shadow: none;
      }

      body.mobile-sidebar-open .sidebar {
        transform: translateX(0);
        box-shadow: 4px 0 24px rgba(0, 0, 0, 0.45);
      }

      .mobile-sidebar-close {
        display: flex !important;
      }

      .sidebar.collapsed {
        width: 270px !important;
        padding: 20px 14px !important;
      }

      .sidebar.collapsed .brand-title,
      .sidebar.collapsed .workspace-picker,
      .sidebar.collapsed .nav-group-title,
      .sidebar.collapsed .nav-item span,
      .sidebar.collapsed .user-info {
        display: block !important;
      }

      .sidebar.collapsed .brand-logo {
        justify-content: flex-start !important;
      }

      .sidebar.collapsed .nav-item {
        width: 100% !important;
        height: auto !important;
        padding: 9px 12px !important;
        margin: 0 !important;
        justify-content: flex-start !important;
        border-radius: 8px !important;
      }

      .sidebar.collapsed .user-profile {
        justify-content: flex-start !important;
        padding: 6px 8px !important;
      }

      .top-bar {
        min-height: 52px;
        padding: 8px 12px;
        gap: 8px;
      }

      .breadcrumbs {
        font-size: 13px;
        gap: 6px;
      }

      .breadcrumb-active {
        max-width: 140px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .workspace-content {
        padding: 14px 12px;
        gap: 14px;
      }

      .stats-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 10px;
      }

      .stat-card {
        padding: 14px;
        border-radius: 10px;
        gap: 4px;
      }

      .stat-title {
        font-size: 11px;
      }

      .stat-value {
        font-size: 20px;
      }

      .form-grid {
        grid-template-columns: 1fr;
        gap: 12px;
      }

      .form-group input,
      .form-group select,
      .form-group textarea {
        font-size: 14px;
        padding: 9px 12px;
        border-radius: 8px;
        min-height: 40px;
      }

      .form-header-bar {
        flex-direction: row;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
      }

      .form-action-group {
        width: 200px;
        height: 36px;
      }

      .manual-toolbar {
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 10px !important;
      }

      .manual-toolbar-actions {
        width: 100%;
        display: flex;
        gap: 8px;
      }

      .manual-toolbar-actions .btn-primary,
      .manual-toolbar-actions .btn-secondary {
        flex: 1;
        justify-content: center;
      }

      .manual-toolbar-filters {
        width: 100%;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .manual-toolbar-filters input,
      .manual-toolbar-filters select {
        width: 100% !important;
        box-sizing: border-box;
      }

      .accordion-header {
        flex-direction: column !important;
        align-items: flex-start !important;
        gap: 10px !important;
      }

      .accordion-header > div:last-child {
        width: 100%;
        display: flex;
        gap: 8px;
        justify-content: flex-start;
        flex-wrap: wrap;
      }

      th {
        padding: 10px 12px;
        font-size: 11px;
      }

      td {
        padding: 10px 12px;
        font-size: 12px;
      }

      #json-import-modal-overlay {
        padding: 8px !important;
      }

      #json-import-modal-overlay > div {
        width: 100% !important;
        max-width: 100% !important;
        max-height: 94vh !important;
        max-height: 94dvh !important;
      }
    }

    @media (max-width: 480px) {
      .top-bar {
        padding: 6px 10px;
      }

      .search-input-box {
        display: none;
      }

      .stats-grid {
        grid-template-columns: repeat(2, 1fr);
        gap: 8px;
      }

      .form-header-bar {
        gap: 6px;
      }

      .btn-back-manual {
        height: 36px;
        padding: 0 10px;
        font-size: 12px;
      }

      .form-action-group {
        width: 190px;
        height: 36px;
      }

      .auth-overlay {
        padding: 12px;
      }

      .auth-card {
        padding: 22px 16px;
        border-radius: 14px;
        gap: 16px;
      }

      .auth-title {
        font-size: 18px;
      }

      .btn-primary, .btn-secondary {
        min-height: 40px;
        padding: 8px 12px;
        font-size: 12px;
      }
    }

    @media (max-width: 360px) {
      .stats-grid {
        grid-template-columns: 1fr;
      }
    }

    /* Authentication Modal Overlay */
    .auth-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-color: rgba(15, 23, 42, 0.82);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      z-index: 99999;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      opacity: 1;
      visibility: visible;
      transition: opacity 0.25s ease, visibility 0.25s ease;
    }
    .auth-overlay.hidden {
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
    }
    .auth-card {
      width: 100%;
      max-width: 400px;
      background-color: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: 16px;
      padding: 32px 28px;
      box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35);
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .auth-header {
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 12px;
    }
    .auth-logo {
      width: 48px;
      height: 48px;
      object-fit: contain;
      filter: drop-shadow(0 4px 8px rgba(0,0,0,0.2));
    }
    .auth-title {
      font-size: 20px;
      font-weight: 700;
      color: var(--text-main);
      margin: 0;
    }
    .auth-subtitle {
      font-size: 13px;
      color: var(--text-muted);
      margin: 4px 0 0 0;
    }
    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .auth-input-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .auth-input-group label {
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
    }
    .auth-input-group input {
      background: var(--bg-hover);
      border: 1px solid var(--border-color);
      border-radius: 8px;
      padding: 10px 14px;
      color: var(--text-main);
      font-size: 14px;
      outline: none;
      transition: border-color 0.15s ease;
      width: 100%;
      box-sizing: border-box;
    }
    .auth-input-group input:focus {
      border-color: var(--primary);
    }
    .auth-btn-submit {
      background-color: var(--primary);
      color: #FFFFFF;
      font-size: 14px;
      font-weight: 600;
      padding: 11px 16px;
      border-radius: 8px;
      border: none;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: background-color 0.15s ease;
      margin-top: 4px;
    }
    .auth-btn-submit:hover {
      background-color: var(--primary-hover);
    }
    .auth-btn-submit:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .auth-error-alert {
      padding: 10px 14px;
      background-color: #FEF2F2;
      border: 1px solid #EF4444;
      color: #991B1B;
      border-radius: 8px;
      font-size: 12px;
      font-weight: 500;
      display: none;
    }

    /* Quick-Choose Registrar Code Chips */
    .registrar-chip-row {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 8px;
    }
    .registrar-chip {
      padding: 4px 10px;
      border-radius: 14px;
      border: 1px solid var(--border-color);
      background-color: var(--bg-hover);
      color: var(--text-muted);
      font-size: 11px;
      font-weight: 600;
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;
      cursor: pointer;
      transition: all 0.15s ease;
      line-height: 1.3;
    }
    .registrar-chip:hover {
      background-color: var(--bg-active);
      color: var(--text-main);
      border-color: var(--primary);
    }
    .registrar-chip.active {
      background-color: var(--primary);
      color: #FFFFFF;
      border-color: var(--primary);
      box-shadow: 0 1px 4px rgba(79, 70, 229, 0.28);
    }

    /* Field Provenance Visual Coding System */
    .prov-indicator {
      display: flex;
      align-items: center;
      margin-top: 5px;
      font-size: 11px;
      position: relative;
    }
    
    .prov-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 500;
      line-height: 1.4;
      cursor: pointer;
      user-select: none;
      transition: all 0.15s ease;
      border: 1px solid transparent;
      width: fit-content;
    }
    
    .prov-badge:hover {
      filter: brightness(0.95);
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
    }
    
    body.dark-mode .prov-badge:hover {
      filter: brightness(1.15);
      box-shadow: 0 1px 6px rgba(0, 0, 0, 0.3);
    }
    
    .prov-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
    }
    
    /* 🟢 IPOGuru */
    .prov-badge.IPOGURU {
      background-color: #DCFCE7;
      color: #15803D;
      border-color: #86EFAC;
    }
    .prov-badge.IPOGURU .prov-dot { background-color: #16A34A; }
    body.dark-mode .prov-badge.IPOGURU {
      background-color: rgba(22, 163, 74, 0.18);
      color: #86EFAC;
      border-color: rgba(134, 239, 172, 0.3);
    }
    
    /* 🔵 AI Enriched */
    .prov-badge.AI_ENRICHED {
      background-color: #DBEAFE;
      color: #1D4ED8;
      border-color: #93C5FD;
    }
    .prov-badge.AI_ENRICHED .prov-dot { background-color: #2563EB; }
    body.dark-mode .prov-badge.AI_ENRICHED {
      background-color: rgba(37, 99, 235, 0.18);
      color: #93C5FD;
      border-color: rgba(147, 197, 253, 0.3);
    }
    
    /* 🟣 Official Source */
    .prov-badge.OFFICIAL_SOURCE {
      background-color: #F3E8FF;
      color: #7E22CE;
      border-color: #D8B4FE;
    }
    .prov-badge.OFFICIAL_SOURCE .prov-dot { background-color: #9333EA; }
    body.dark-mode .prov-badge.OFFICIAL_SOURCE {
      background-color: rgba(147, 51, 234, 0.18);
      color: #D8B4FE;
      border-color: rgba(216, 180, 254, 0.3);
    }
    
    /* 🟠 Manual */
    .prov-badge.MANUAL {
      background-color: #FFEDD5;
      color: #C2410C;
      border-color: #FDBA74;
    }
    .prov-badge.MANUAL .prov-dot { background-color: #EA580C; }
    body.dark-mode .prov-badge.MANUAL {
      background-color: rgba(234, 88, 12, 0.18);
      color: #FDBA74;
      border-color: rgba(253, 186, 116, 0.3);
    }
    
    /* ⚪ No Verified Data */
    .prov-badge.NO_VERIFIED_DATA {
      background-color: #F1F5F9;
      color: #64748B;
      border-color: #CBD5E1;
    }
    .prov-badge.NO_VERIFIED_DATA .prov-dot { background-color: #94A3B8; }
    body.dark-mode .prov-badge.NO_VERIFIED_DATA {
      background-color: rgba(148, 163, 184, 0.12);
      color: #94A3B8;
      border-color: rgba(148, 163, 184, 0.25);
    }
    
    /* 🔴 Conflict / Review */
    .prov-badge.CONFLICT_REVIEW {
      background-color: #FEE2E2;
      color: #B91C1C;
      border-color: #FCA5A5;
    }
    .prov-badge.CONFLICT_REVIEW .prov-dot { background-color: #DC2626; }
    body.dark-mode .prov-badge.CONFLICT_REVIEW {
      background-color: rgba(220, 38, 38, 0.18);
      color: #FCA5A5;
      border-color: rgba(252, 165, 165, 0.3);
    }
    
    /* Provenance Popover Floating Card */
    .prov-popover {
      display: none;
      position: absolute;
      bottom: calc(100% + 6px);
      left: 0;
      z-index: 1050;
      min-width: 280px;
      max-width: 360px;
      background-color: var(--bg-surface);
      border: 1px solid var(--border-color);
      border-radius: 8px;
      padding: 10px 14px;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15), 0 4px 10px rgba(0, 0, 0, 0.08);
      color: var(--text-main);
      font-size: 11px;
      pointer-events: auto;
      animation: provFadeIn 0.15s ease;
    }
    
    body.dark-mode .prov-popover {
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.5), 0 4px 10px rgba(0, 0, 0, 0.3);
    }
    
    @keyframes provFadeIn {
      from { opacity: 0; transform: translateY(4px); }
      to { opacity: 1; transform: translateY(0); }
    }
    
    .prov-popover-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--border-color);
      padding-bottom: 6px;
      margin-bottom: 6px;
      font-weight: 700;
      font-size: 12px;
    }
    
    .prov-popover-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      padding: 2.5px 0;
      font-size: 11px;
    }
    
    .prov-popover-label {
      color: var(--text-muted);
      font-weight: 500;
      flex-shrink: 0;
    }
    
    .prov-popover-val {
      color: var(--text-main);
      font-weight: 600;
      text-align: right;
      word-break: break-word;
    }
    
    .prov-popover-val a {
      color: var(--primary);
      text-decoration: underline;
    }
  </style>
</head>
<body>

  <!-- Authentication Modal Overlay -->
  <div id="login-overlay" class="auth-overlay">
    <div class="auth-card">
      <div class="auth-header">
        <img src="${FAVICON_DATA_URI}" alt="IPOVault Logo" class="auth-logo" />
        <div>
          <h2 class="auth-title">IPOVault Console</h2>
          <p class="auth-subtitle">Sign in to access admin console and tools</p>
        </div>
      </div>

      <div id="login-error-alert" class="auth-error-alert"></div>

      <form class="auth-form" onsubmit="handleLogin(event); return false;">
        <div class="auth-input-group">
          <label for="login-username">Username</label>
          <input type="text" id="login-username" name="username" placeholder="Enter admin username" autocomplete="username" required autofocus />
        </div>
        <div class="auth-input-group">
          <label for="login-password">Password</label>
          <input type="password" id="login-password" name="password" placeholder="Enter password" autocomplete="current-password" required />
        </div>
        <button type="submit" id="login-submit-btn" class="auth-btn-submit">
          <span>Sign In</span>
        </button>
      </form>
    </div>
  </div>

  <!-- SaaS Root Container -->
  <div class="app-root">
    <!-- Mobile Sidebar Backdrop Overlay -->
    <div id="sidebar-backdrop" class="sidebar-backdrop" onclick="closeMobileSidebar()"></div>

    <!-- Left Sidebar Navigation -->
    <aside class="sidebar">
      <div class="sidebar-brand">
        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:16px;">
          <div class="brand-logo" style="display:flex; align-items:center; gap:10px; margin-bottom:0;">
            <img src="${FAVICON_DATA_URI}" alt="IPOVault" style="width:32px; height:32px; object-fit:contain; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.15));" />
            <span class="brand-title">IPOVault</span>
          </div>
          <button type="button" class="mobile-sidebar-close icon-btn" onclick="closeMobileSidebar()" title="Close navigation menu" style="background:transparent; border:none; color:#94A3B8; cursor:pointer;">
            <i data-feather="x"></i>
          </button>
        </div>
        <div class="workspace-picker">
          <span>Production API (v1)</span>
          <i data-feather="chevron-down"></i>
        </div>
      </div>

      <!-- Navigation Menu -->
      <nav class="sidebar-nav">
        <div class="nav-group-title">Console Modules</div>

        <button class="nav-item active" id="nav-btn-dashboard" title="Dashboard" onclick="switchTab('dashboard')">
          <i data-feather="grid"></i>
          <span>Dashboard</span>
        </button>
        <button class="nav-item" id="nav-btn-manual" title="Manual IPO Manager" onclick="switchTab('manual')">
          <i data-feather="edit-3"></i>
          <span>Manual IPO Manager</span>
          <span class="nav-badge" id="nav-manual-count" style="margin-left:auto; font-size:11px; padding:2px 7px; border-radius:10px; background:var(--bg-hover); color:var(--text-muted); font-weight:700;"></span>
        </button>
        <button class="nav-item" id="nav-btn-explorer" title="IPO Explorer" onclick="switchTab('explorer')">
          <i data-feather="search"></i>
          <span>IPO Explorer</span>
        </button>
        <button class="nav-item" id="nav-btn-quality" title="Data Quality" onclick="switchTab('quality')">
          <i data-feather="shield"></i>
          <span>Data Quality</span>
        </button>
        <button class="nav-item" id="nav-btn-sources" title="Source Health" onclick="switchTab('sources')">
          <i data-feather="server"></i>
          <span>Source Health</span>
        </button>
        <button class="nav-item" id="nav-btn-notifications" title="Notification Ops" onclick="switchTab('notifications')">
          <i data-feather="bell"></i>
          <span>Notification Ops</span>
        </button>
        <button class="nav-item" id="nav-btn-allotment" title="Allotment Ops" onclick="switchTab('allotment')">
          <i data-feather="check-square"></i>
          <span>Allotment Ops</span>
        </button>
        <button class="nav-item" id="nav-btn-ipo-guru" title="IPO Guru" onclick="switchTab('ipo-guru')">
          <i data-feather="database"></i>
          <span>IPO Guru</span>
        </button>
        <button class="nav-item" id="nav-btn-sync-logs" title="Sync Activity Logs" onclick="switchTab('sync-logs')">
          <i data-feather="activity"></i>
          <span>Sync Logs</span>
        </button>
        <button class="nav-item" id="nav-btn-users" title="User Management" onclick="switchTab('users')">
          <i data-feather="users"></i>
          <span>User Management</span>
          <span class="nav-badge" id="nav-users-pro-count" style="margin-left:auto; font-size:11px; padding:2px 7px; border-radius:10px; background:rgba(16,185,129,0.15); color:#10B981; font-weight:700;"></span>
        </button>
        <button class="nav-item" id="nav-btn-pro-plans" title="Pro Plan Management" onclick="switchTab('pro-plans')">
          <i data-feather="package"></i>
          <span>Pro Plans</span>
          <span class="nav-badge" id="nav-pro-plans-count" style="margin-left:auto; font-size:11px; padding:2px 7px; border-radius:10px; background:rgba(99,102,241,0.15); color:#6366F1; font-weight:700;"></span>
        </button>
        <button class="nav-item" id="nav-btn-feedback" title="User Feedback &amp; Messages" onclick="switchTab('feedback')">
          <i data-feather="message-square"></i>
          <span>User Feedback</span>
          <span class="nav-badge" id="nav-feedback-open-count" style="margin-left:auto; font-size:11px; padding:2px 7px; border-radius:10px; background:rgba(245,158,11,0.16); color:#F59E0B; font-weight:700;"></span>
        </button>
      </nav>


      <!-- Sidebar User Profile Footer -->
      <div class="sidebar-footer">
        <div class="user-profile">
          <div class="user-avatar-box">ADM</div>
          <div class="user-info">
            <span class="user-name" id="sidebar-user-name">IPOVault Admin</span>
            <span class="user-email">admin@getipovault.in</span>
          </div>
          <button class="icon-btn" onclick="handleLogout()" title="Log out from console" style="background:transparent; border:none; color:#94A3B8; cursor:pointer; padding:6px; border-radius:6px; display:flex; align-items:center; justify-content:center;">
            <i data-feather="log-out"></i>
          </button>
        </div>
      </div>
    </aside>

    <!-- Main Workspace Area -->
    <main class="main-workspace">
      <!-- Top Bar Header -->
      <div class="top-bar">
        <div class="breadcrumbs">
          <button class="icon-btn" onclick="toggleSidebar()" title="Toggle Menu" style="margin-right:6px;">
            <i data-feather="menu"></i>
          </button>
          <span>Console</span>
          <i data-feather="chevron-right"></i>
          <span class="breadcrumb-active" id="active-breadcrumb-title">Dashboard</span>
        </div>
        <div class="top-actions">
          <div class="search-input-box">
            <i data-feather="search"></i>
            <input type="text" id="global-search-input" placeholder="Search IPOs or symbols..." oninput="debounceFetchManualIpos()" />
          </div>
          <button class="icon-btn" id="themeToggleBtn" title="Toggle Theme" onclick="toggleTheme()">
            <i data-feather="moon"></i>
          </button>
        </div>
      </div>

      <!-- Workspace Scrollable Content -->
      <div class="workspace-content">

        <!-- 1. DASHBOARD OVERVIEW TAB -->
        <div id="tab-dashboard" class="section-view active">
          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-title">Total Manual IPOs</div>
              <div class="stat-value" id="kpi-total">-</div>
            </div>
            <div class="stat-card">
              <div class="stat-title">Published to Mobile App</div>
              <div class="stat-value" style="color:#10B981" id="kpi-published">-</div>
            </div>
            <div class="stat-card">
              <div class="stat-title">Currently Open IPOs</div>
              <div class="stat-value" style="color:#4F46E5" id="kpi-open">-</div>
            </div>
            <div class="stat-card">
              <div class="stat-title">Drafts & Pending</div>
              <div class="stat-value" style="color:#F59E0B" id="kpi-drafts">-</div>
            </div>
          </div>

          <div class="grid-table-box">
            <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <span style="font-weight:600; font-size:14px; color:var(--text-main);">Recent Manual IPOs</span>
              <button class="btn-secondary" onclick="switchTab('manual')" style="font-size:12px; padding:4px 10px;">Manage All IPOs →</button>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Symbol / Legal Name</th>
                  <th>Segment</th>
                  <th>Lifecycle Status</th>
                  <th>Publication Status</th>
                  <th>Price Band</th>
                  <th>Bidding Dates</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody id="dashboard-recent-table-body">
                <tr><td colspan="7" style="text-align:center; padding: 24px;">Loading IPO Vault records...</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 2. MANUAL IPOs MANAGER TAB -->
        <div id="tab-manual" class="section-view">
          <div class="manual-toolbar" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <div class="manual-toolbar-actions" style="display:flex; gap:10px; flex-wrap:wrap;">
              <button class="btn-primary" onclick="openCreateModal()"><i data-feather="plus"></i> <span>Add Manual IPO</span></button>
              <button class="btn-secondary" id="btn-bulk-import-jsons" onclick="triggerBulkJsonImport()" style="border-color:#6366F1; color:#4F46E5; font-size:13px; font-weight:600; display:inline-flex; align-items:center; gap:6px;" title="Select and import multiple Master IPO JSON files at once without overwriting existing data">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" y1="3" x2="12" y2="15"></line>
                </svg>
                <span>Import IPO JSONs</span>
              </button>
              <input type="file" id="bulk-json-files-input" accept=".json,application/json" multiple onchange="handleBulkJsonFilesSelect(event)" style="display:none;" />
              <input type="file" id="json-row-file-input" accept=".json,application/json" onchange="handleJsonDetailFileSelect(event)" style="display:none;" />
              <button class="btn-secondary" onclick="openBackfillProvenanceModal('ALL')" style="border-color:#F59E0B; color:#D97706; font-size:13px; font-weight:600;" title="Backfill missing IPOGuru provenance across all eligible IPOs"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle; margin-right:4px;"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg><span>Backfill IPOGuru Provenance</span></button>
            </div>
            <div class="manual-toolbar-filters" style="display:flex; gap:10px; flex-wrap:wrap; align-items:center;">
              <input type="text" id="man-search-q" placeholder="Search company or symbol..." oninput="debounceFetchManualIpos()" style="padding:7px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:13px;" />
              <select id="man-filter-pub" onchange="onManualPubFilterChange()" style="padding:7px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:13px;">
                <option value="">All Publication States</option>
                <option value="PUBLISHED">Published</option>
                <option value="DRAFT">Draft</option>
                <option value="ARCHIVED">Archived</option>
              </select>
              <select id="man-filter-status" onchange="onStatusSelectChange(this.value)" style="padding:7px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:13px;">
                <option value="OPEN" selected>Open</option>
                <option value="UPCOMING">Upcoming</option>
                <option value="CLOSED">Closed</option>
                <option value="ALLOTMENT_PENDING">Allotment Awaiting</option>
                <option value="ALLOTMENT_COMPLETED">Allotment Out</option>
                <option value="LISTED">Listed</option>
                <option value="ALL">All Statuses</option>
              </select>
              <div class="sort-control-group" style="display:flex; align-items:center; gap:6px;">
                <select id="man-sort-by" onchange="onManualSortChange()" style="padding:7px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:13px;" title="Sort IPOs">
                  <option value="smart">⚡ Smart Sort</option>
                  <option value="updatedAt">🕒 Last Updated</option>
                  <option value="closeDate">📅 Closing Date</option>
                  <option value="openDate">🚀 Opening Date</option>
                  <option value="allotmentDate">🎯 Allotment Date</option>
                  <option value="listingDate">🔔 Listing Date</option>
                  <option value="gmp">📈 GMP</option>
                  <option value="companyName">🏢 Company Name</option>
                  <option value="issueSize">💰 Issue Size</option>
                  <option value="createdAt">🕒 Date Added</option>
                </select>
                <button type="button" class="btn-secondary" id="btn-sort-order" onclick="toggleManualSortOrder()" title="Toggle Sort Order (Ascending / Descending)" style="padding:7px 10px; font-size:13px; display:flex; align-items:center; gap:4px;">
                  <span id="sort-order-icon">↓</span>
                  <span id="sort-order-text">Desc</span>
                </button>
              </div>
              <div class="page-size-group" style="display:flex; align-items:center; gap:6px;">
                <label for="man-page-size" style="font-size:12px; font-weight:600; color:var(--text-muted);">Show:</label>
                <select id="man-page-size" onchange="onManualPageSizeChange(this.value)" style="padding:7px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:13px;" title="Records per page">
                  <option value="25">25 / page</option>
                  <option value="50" selected>50 / page</option>
                  <option value="100">100 / page</option>
                  <option value="200">200 / page</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Status Filter Pills -->
          <div class="status-filter-pills" style="margin-top:14px; margin-bottom:4px;">
            <button type="button" class="filter-pill active" id="pill-filter-OPEN" onclick="setStatusFilter('OPEN')">
              <span>Open</span><span class="pill-badge" id="count-pill-OPEN">0</span>
            </button>
            <button type="button" class="filter-pill" id="pill-filter-UPCOMING" onclick="setStatusFilter('UPCOMING')">
              <span>Upcoming</span><span class="pill-badge" id="count-pill-UPCOMING">0</span>
            </button>
            <button type="button" class="filter-pill" id="pill-filter-CLOSED" onclick="setStatusFilter('CLOSED')">
              <span>Closed</span><span class="pill-badge" id="count-pill-CLOSED">0</span>
            </button>
            <button type="button" class="filter-pill" id="pill-filter-ALLOTMENT_PENDING" onclick="setStatusFilter('ALLOTMENT_PENDING')">
              <span>Allotment Awaiting</span><span class="pill-badge" id="count-pill-ALLOTMENT_PENDING">0</span>
            </button>
            <button type="button" class="filter-pill" id="pill-filter-ALLOTMENT_COMPLETED" onclick="setStatusFilter('ALLOTMENT_COMPLETED')">
              <span>Allotment Out</span><span class="pill-badge" id="count-pill-ALLOTMENT_COMPLETED">0</span>
            </button>
            <button type="button" class="filter-pill" id="pill-filter-LISTED" onclick="setStatusFilter('LISTED')">
              <span>Listed</span><span class="pill-badge" id="count-pill-LISTED">0</span>
            </button>
            <button type="button" class="filter-pill" id="pill-filter-ALL" onclick="setStatusFilter('ALL')">
              <span>All Statuses</span><span class="pill-badge" id="count-pill-ALL">0</span>
            </button>
            <button type="button" id="btn-check-allotment-awaited" class="btn-primary" onclick="triggerCheckAllotmentAwaited()" style="display:none; margin-left:auto; padding:6px 14px; font-size:12px; height:32px; min-height:32px; background:#4F46E5; border-color:#4F46E5; align-items:center; gap:6px; border-radius:20px; font-weight:600;" title="Check registrar allotment availability for all Allotment Awaited IPOs">
              <i data-feather="refresh-cw"></i><span>Check Allotment Status</span>
            </button>
          </div>

          <!-- Bulk Actions Toolbar (Visible when 1+ rows are selected) -->
          <div id="manual-bulk-bar" class="bulk-action-bar" style="display:none; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:12px; padding:12px 18px; background:var(--bg-surface); border:1px solid var(--primary); border-radius:10px; margin-top:12px; box-shadow:0 4px 14px rgba(79,70,229,0.12);">
            <div style="display:flex; align-items:center; gap:12px;">
              <span id="bulk-selected-count-badge" style="background:var(--primary); color:#fff; font-weight:700; font-size:12px; padding:4px 10px; border-radius:6px;">0 Selected</span>
              <button type="button" class="btn-secondary" onclick="clearManualIpoSelection()" style="padding:4px 10px; font-size:12px; height:30px; min-height:30px;">Deselect All</button>
            </div>
            <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
              <!-- Lifecycle Status Dropdown -->
              <div style="display:flex; align-items:center; gap:6px;">
                <label style="font-size:12px; font-weight:600; color:var(--text-muted);">Lifecycle Status:</label>
                <select id="bulk-lifecycle-select" onchange="onBulkStatusChange(this.value)" style="padding:6px 12px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; font-weight:600; cursor:pointer;">
                  <option value="" disabled selected>Change Status...</option>
                  <option value="OPEN">🟢 Live Now</option>
                  <option value="CLOSING_TODAY">🟠 Closing Today</option>
                  <option value="UPCOMING">🟡 Upcoming</option>
                  <option value="CLOSED">⚪ Closed</option>
                  <option value="ALLOTMENT_PENDING">⏳ Allotment Awaiting</option>
                  <option value="ALLOTMENT_COMPLETED">🎯 Allotment Out</option>
                  <option value="LISTED">🔔 Listed</option>
                  <option value="DRAFT">📝 Draft</option>
                </select>
              </div>

              <!-- Publish Button -->
              <button type="button" class="btn-primary" onclick="bulkPublishSelectedIpos()" style="background:#8B5CF6; border-color:#8B5CF6; padding:6px 14px; font-size:12px; height:32px; min-height:32px; gap:6px;" title="Publish selected IPOs">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"></path>
                  <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"></path>
                  <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"></path>
                  <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"></path>
                </svg>
                <span>Publish</span>
              </button>

              <!-- Unpublish Button -->
              <button type="button" class="btn-secondary" onclick="bulkUnpublishSelectedIpos()" style="padding:6px 14px; font-size:12px; height:32px; min-height:32px; gap:6px;" title="Unpublish selected IPOs (revert to Draft)">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0050E5" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                </svg>
                <span>Unpublish</span>
              </button>

              <!-- Archive Button -->
              <button type="button" class="btn-secondary" onclick="bulkArchiveSelectedIpos()" style="padding:6px 14px; font-size:12px; height:32px; min-height:32px; gap:6px;" title="Archive selected IPOs">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#FB9816" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="21 8 21 21 3 21 3 8"></polyline>
                  <rect x="1" y="3" width="22" height="5" rx="1"></rect>
                  <line x1="10" y1="12" x2="14" y2="12"></line>
                </svg>
                <span>Archive</span>
              </button>

              <!-- Delete Button -->
              <button type="button" class="btn-danger" onclick="bulkDeleteSelectedIpos()" style="padding:6px 14px; font-size:12px; height:32px; min-height:32px; gap:6px;" title="Permanently delete selected IPOs">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  <line x1="10" y1="11" x2="10" y2="17"></line>
                  <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
                <span>Delete</span>
              </button>
            </div>
          </div>

          <div class="grid-table-box" style="margin-top:8px;">
            <table>
              <thead>
                <tr>
                  <th style="width:40px; text-align:center;">
                    <input type="checkbox" id="bulk-select-all" title="Select All" onchange="toggleSelectAllManualIpos(this.checked)" style="cursor:pointer; width:16px; height:16px;" />
                  </th>
                  <th>Symbol / Company Name</th>
                  <th>Segment</th>
                  <th>Lifecycle Status</th>
                  <th>Publication Status</th>
                  <th>Price Band</th>
                  <th>Last Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="manual-ipos-table-body">
                <tr><td colspan="8" style="text-align:center; padding: 24px;">Loading Manual IPOs...</td></tr>
              </tbody>
            </table>
          </div>

          <!-- Pagination Bar for Manual IPOs -->
          <div id="manual-pagination-container" class="manual-pagination-bar" style="display:none;">
            <div id="manual-pagination-info" style="color:var(--text-muted); font-size:13px; font-weight:500;">
              Showing 1 to 50 of 165 records (Page 1 of 4)
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <div id="manual-pagination-controls" style="display:flex; align-items:center; gap:5px;">
                <!-- Dynamic page navigation buttons -->
              </div>
              <div style="display:flex; align-items:center; gap:6px; margin-left:6px; border-left:1px solid var(--border-color); padding-left:12px;">
                <label for="man-page-size-bottom" style="font-size:12px; color:var(--text-muted); font-weight:500;">Per page:</label>
                <select id="man-page-size-bottom" onchange="onManualPageSizeChange(this.value)" style="padding:5px 10px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; cursor:pointer;">
                  <option value="25">25</option>
                  <option value="50" selected>50</option>
                  <option value="100">100</option>
                  <option value="200">200</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <!-- 3. MANUAL IPO EDIT / CREATE TAB -->
        <div id="tab-manual-edit" class="section-view">
          <div class="form-header-bar" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
            <button type="button" class="btn-back-manual" onclick="switchTab('manual')">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F172A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="19" y1="12" x2="5" y2="12"></line>
                <polyline points="12 19 5 12 12 5"></polyline>
              </svg>
              <span>Back</span>
            </button>
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <button type="button" class="btn-secondary" id="btn-import-json-detail" onclick="triggerJsonImportForCurrentIpo()" style="display:inline-flex; align-items:center; gap:6px; padding:7px 14px; font-size:13px; font-weight:600; border-radius:8px;" title="Upload JSON to fill empty or missing data for this IPO without overwriting existing data">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" y1="3" x2="12" y2="15"></line>
                </svg>
                <span>Upload JSON (Fill Missing Data)</span>
              </button>
              <button type="button" class="btn-secondary" id="btn-backfill-single-prov" onclick="openBackfillProvenanceModal('SINGLE')" style="display:inline-flex; align-items:center; gap:6px; padding:7px 14px; font-size:13px; font-weight:600; border-radius:8px; border-color:#F59E0B; color:#D97706;" title="Backfill missing IPOGuru provenance for this IPO">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
                </svg>
                <span>Backfill IPOGuru Provenance</span>
              </button>
              <button type="button" class="btn-secondary" id="btn-enrich-ai" onclick="triggerAiResearchForCurrentIpo()" style="display:inline-flex; align-items:center; gap:6px; padding:7px 14px; font-size:13px; font-weight:600; border-radius:8px; border-color:#818CF8; color:#4F46E5; background:rgba(99,102,241,0.08);" title="Research live official SEBI, NSE, BSE, & Registrar data and reconcile updates">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <span id="btn-enrich-ai-text">AI Research & Update</span>
              </button>
              <input type="file" id="json-detail-file-input" accept=".json,application/json" onchange="handleJsonDetailFileSelect(event)" style="display:none;" />
              <div class="form-action-group">
                <button type="button" class="form-action-btn" id="btn-save-action" title="Save IPO" onclick="saveManualIpo()">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00A870" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                    <polyline points="17 21 17 13 7 13 7 21"></polyline>
                    <polyline points="7 3 7 8 15 8"></polyline>
                  </svg>
                </button>
                <button type="button" class="form-action-btn" id="btn-publish-action" title="Publish to Mobile App" onclick="publishCurrentIpo()">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9F4AFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"></path>
                    <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"></path>
                    <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"></path>
                    <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"></path>
                  </svg>
                </button>
                <button type="button" class="form-action-btn" id="btn-unpublish-action" title="Unpublish (Draft)" onclick="unpublishCurrentIpo()">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0050E5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                  </svg>
                </button>
                <button type="button" class="form-action-btn" id="btn-archive-action" title="Archive IPO" onclick="archiveCurrentIpo()">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FB9816" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="21 8 21 21 3 21 3 8"></polyline>
                    <rect x="1" y="3" width="22" height="5" rx="1"></rect>
                    <line x1="10" y1="12" x2="14" y2="12"></line>
                  </svg>
                </button>
                <button type="button" class="form-action-btn" id="btn-delete-action" title="Delete IPO" onclick="deleteCurrentIpo()">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                    <line x1="10" y1="11" x2="10" y2="17"></line>
                    <line x1="14" y1="11" x2="14" y2="17"></line>
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <div id="validation-banner" style="display:none;" class="alert-box"></div>

          <div class="stat-card" style="padding:24px;">
            <div class="stat-title" style="margin-bottom:16px; font-size:14px; color:var(--primary);">Canonical IPO Information</div>
            <form id="manual-ipo-form" autocomplete="off" onsubmit="event.preventDefault(); saveManualIpo();" style="display:flex; flex-direction:column; gap:16px;">
              <input type="hidden" id="form-ipo-id" />

              <div class="form-grid">
                <div class="form-group">
                  <label>Legal Company Name *</label>
                  <input type="text" id="form-legalName" autocomplete="off" required />
                  <div class="prov-indicator" id="prov-for-legalName"></div>
                </div>
                <div class="form-group">
                  <label>Display Name</label>
                  <input type="text" id="form-displayName" autocomplete="off" />
                  <div class="prov-indicator" id="prov-for-displayName"></div>
                </div>
                <div class="form-group">
                  <label>CIN</label>
                  <input type="text" id="form-cin" autocomplete="off" placeholder="e.g. U12345MH2024PLC000001" />
                  <div class="prov-indicator" id="prov-for-cin"></div>
                </div>
                <div class="form-group">
                  <label>Trading Symbol</label>
                  <input type="text" id="form-symbol" autocomplete="off" placeholder="e.g. SYMBOL" />
                  <div class="prov-indicator" id="prov-for-symbol"></div>
                </div>
              </div>

              <div class="form-grid">
                <div class="form-group">
                  <label>Market Segment</label>
                  <select id="form-marketSegment">
                    <option value="MAINBOARD">MAINBOARD</option>
                    <option value="SME">SME</option>
                  </select>
                  <div class="prov-indicator" id="prov-for-marketSegment"></div>
                </div>
                <div class="form-group">
                  <label>Exchange Listing</label>
                  <select id="form-exchange">
                    <option value="NSE">NSE</option>
                    <option value="BSE">BSE</option>
                    <option value="BOTH">BOTH</option>
                  </select>
                  <div class="prov-indicator" id="prov-for-exchange"></div>
                </div>
                <div class="form-group">
                  <label>Lifecycle Status</label>
                  <select id="form-status" onchange="updateFormStatusSections()">
                    <option value="DRAFT">DRAFT</option>
                    <option value="UPCOMING">UPCOMING</option>
                    <option value="OPEN">OPEN</option>
                    <option value="CLOSING_TODAY">CLOSING TODAY</option>
                    <option value="CLOSED">CLOSED</option>
                    <option value="ALLOTMENT_PENDING">ALLOTMENT AWAITING</option>
                    <option value="ALLOTMENT_COMPLETED">Allotment Out</option>
                    <option value="LISTING_PENDING">LISTING PENDING</option>
                    <option value="LISTED">LISTED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                  <div class="prov-indicator" id="prov-for-status"></div>
                </div>
                <div class="form-group">
                  <label>Publication Status</label>
                  <select id="form-publicationStatus">
                    <option value="DRAFT">DRAFT (Hidden from Mobile App)</option>
                    <option value="PUBLISHED">PUBLISHED (Live on Mobile App)</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                  <div class="prov-indicator" id="prov-for-publicationStatus"></div>
                </div>
              </div>

              <div class="form-grid">
                <div class="form-group">
                  <label>Price Band Low (₹)</label>
                  <input type="number" step="0.01" id="form-priceBandLow" />
                  <div class="prov-indicator" id="prov-for-priceBandLow"></div>
                </div>
                <div class="form-group">
                  <label>Price Band High (₹)</label>
                  <input type="number" step="0.01" id="form-priceBandHigh" />
                  <div class="prov-indicator" id="prov-for-priceBandHigh"></div>
                </div>
                <div class="form-group">
                  <label>Lot Size (Shares)</label>
                  <input type="number" id="form-lotSize" />
                  <div class="prov-indicator" id="prov-for-lotSize"></div>
                </div>
                <div class="form-group">
                  <label>Total Issue Size (₹ Cr)</label>
                  <input type="number" step="0.01" id="form-issueSize" />
                  <div class="prov-indicator" id="prov-for-issueSize"></div>
                </div>
                <div class="form-group">
                  <label>Fresh Issue Size (₹ Cr)</label>
                  <input type="number" step="0.01" id="form-freshIssueSize" placeholder="e.g. 500.00" />
                  <div class="prov-indicator" id="prov-for-freshIssueSize"></div>
                </div>
                <div class="form-group">
                  <label>Offer for Sale Size (₹ Cr)</label>
                  <input type="number" step="0.01" id="form-ofsSize" placeholder="e.g. 200.00" />
                  <div class="prov-indicator" id="prov-for-ofsSize"></div>
                </div>
                <div class="form-group" style="grid-column: 1 / -1; margin-top: 10px;">
                  <h4 style="margin: 0; font-size: 13px; color: var(--primary); font-weight: 700; text-transform: uppercase;">Pre & Post IPO Metrics (Valuation & Shareholding)</h4>
                </div>
                <div class="form-group">
                  <label>Pre-IPO EPS (₹)</label>
                  <input type="number" step="0.01" id="form-preIpoEps" placeholder="e.g. 9.00" />
                  <div class="prov-indicator" id="prov-for-preIpoEps"></div>
                </div>
                <div class="form-group">
                  <label>Post-IPO EPS (₹)</label>
                  <input type="number" step="0.01" id="form-postIpoEps" placeholder="e.g. 7.97" />
                  <div class="prov-indicator" id="prov-for-postIpoEps"></div>
                </div>
                <div class="form-group">
                  <label>Pre-IPO P/E (x)</label>
                  <input type="number" step="0.01" id="form-preIpoPe" placeholder="e.g. 47.11" />
                  <div class="prov-indicator" id="prov-for-preIpoPe"></div>
                </div>
                <div class="form-group">
                  <label>Post-IPO P/E (x)</label>
                  <input type="number" step="0.01" id="form-postIpoPe" placeholder="e.g. 53.20" />
                  <div class="prov-indicator" id="prov-for-postIpoPe"></div>
                </div>
                <div class="form-group">
                  <label>Pre-IPO Promoter Holding (%)</label>
                  <input type="number" step="0.01" id="form-preIpoPromoterHolding" placeholder="e.g. 75.74" />
                  <div class="prov-indicator" id="prov-for-preIpoPromoterHolding"></div>
                </div>
                <div class="form-group">
                  <label>Post-IPO Promoter Holding (%)</label>
                  <input type="number" step="0.01" id="form-postIpoPromoterHolding" placeholder="e.g. 0.00" />
                  <div class="prov-indicator" id="prov-for-postIpoPromoterHolding"></div>
                </div>
                <div class="form-group">
                  <label>Pre-IPO Market Cap (₹ Cr)</label>
                  <input type="number" step="0.01" id="form-preIpoMarketCap" placeholder="e.g. 2500.00" />
                  <div class="prov-indicator" id="prov-for-preIpoMarketCap"></div>
                </div>
                <div class="form-group">
                  <label>Post-IPO Market Cap (₹ Cr)</label>
                  <input type="number" step="0.01" id="form-postIpoMarketCap" placeholder="e.g. 3153.36" />
                  <div class="prov-indicator" id="prov-for-postIpoMarketCap"></div>
                </div>
              </div>

              <div class="form-grid">
                <div class="form-group">
                  <label>Issue Open Date</label>
                  <input type="date" id="form-openDate" />
                  <div class="prov-indicator" id="prov-for-openDate"></div>
                </div>
                <div class="form-group">
                  <label>Issue Close Date</label>
                  <input type="date" id="form-closeDate" />
                  <div class="prov-indicator" id="prov-for-closeDate"></div>
                </div>
                <div class="form-group">
                  <label>Allotment Date</label>
                  <input type="date" id="form-allotmentDate" />
                  <div class="prov-indicator" id="prov-for-allotmentDate"></div>
                </div>
                <div class="form-group">
                  <label>Refund Initiation Date</label>
                  <input type="date" id="form-refundDate" />
                  <div class="prov-indicator" id="prov-for-refundDate"></div>
                </div>
                <div class="form-group">
                  <label>Listing Date</label>
                  <input type="date" id="form-listingDate" />
                  <div class="prov-indicator" id="prov-for-listingDate"></div>
                </div>
              </div>

              <div class="form-group">
                <label>Company Logo URL</label>
                <input type="url" id="form-logoUrl" placeholder="https://example.com/logo.png" />
                <div class="prov-indicator" id="prov-for-logoUrl"></div>
              </div>

              <!-- Offer Breakup & Retail Category Terms -->
              <div style="border-top:1px solid var(--border-color); margin:12px 0; padding-top:12px;">
                <strong style="color:var(--primary); font-size:14px;">Offer Breakup & Retail Category Terms</strong>
              </div>

              <div class="form-grid">
                <div class="form-group">
                  <label>QIB Allocation (%)</label>
                  <input type="number" step="0.01" id="cat-qib-pct" placeholder="e.g. 50" />
                  <div class="prov-indicator" id="prov-for-qibAllocationPct"></div>
                </div>
                <div class="form-group">
                  <label>NII Allocation (%)</label>
                  <input type="number" step="0.01" id="cat-nii-pct" placeholder="e.g. 15" />
                  <div class="prov-indicator" id="prov-for-niiAllocationPct"></div>
                </div>
                <div class="form-group">
                  <label>Retail Allocation (%)</label>
                  <input type="number" step="0.01" id="cat-retail-pct" placeholder="e.g. 35" />
                  <div class="prov-indicator" id="prov-for-retailAllocationPct"></div>
                </div>
              </div>

              <div class="form-grid">
                <div class="form-group">
                  <label>Retail Min Lots</label>
                  <input type="number" id="cat-retail-min-lots" placeholder="e.g. 1" />
                  <div class="prov-indicator" id="prov-for-retailMinLots"></div>
                </div>
                <div class="form-group">
                  <label>Retail Max Lots</label>
                  <input type="number" id="cat-retail-max-lots" placeholder="e.g. 13" />
                  <div class="prov-indicator" id="prov-for-retailMaxLots"></div>
                </div>
                <div class="form-group">
                  <label>Retail Min Shares</label>
                  <input type="number" id="cat-retail-min-shares" placeholder="e.g. 100" />
                  <div class="prov-indicator" id="prov-for-retailMinShares"></div>
                </div>
                <div class="form-group">
                  <label>Retail Max Shares</label>
                  <input type="number" id="cat-retail-max-shares" placeholder="e.g. 1300" />
                  <div class="prov-indicator" id="prov-for-retailMaxShares"></div>
                </div>
              </div>

              <div class="form-grid">
                <div class="form-group">
                  <label>Retail Min Amount (₹)</label>
                  <input type="number" step="0.01" id="cat-retail-min-amount" placeholder="e.g. 14800" />
                  <div class="prov-indicator" id="prov-for-retailMinAmount"></div>
                </div>
                <div class="form-group">
                  <label>Retail Max Amount (₹)</label>
                  <input type="number" step="0.01" id="cat-retail-max-amount" placeholder="e.g. 192400" />
                  <div class="prov-indicator" id="prov-for-retailMaxAmount"></div>
                </div>
              </div>

              <!-- Participants (Registrar & Lead Managers) -->
              <div style="border-top:1px solid var(--border-color); margin:12px 0; padding-top:12px;">
                <strong style="color:var(--primary); font-size:14px;">Participants (Registrar & Lead Managers)</strong>
              </div>

              <div class="form-grid">
                <div class="form-group">
                  <label>Registrar Name</label>
                  <input type="text" id="part-reg-name" placeholder="e.g. MUFG Intime India Pvt Ltd / KFintech" oninput="syncRegistrarChipsFromInput()" />
                  <div class="registrar-chip-row" id="part-reg-chips">${renderRegistrarChipsHtml('part')}</div>
                  <div class="prov-indicator" id="prov-for-registrarName"></div>
                </div>
                <div class="form-group">
                  <label>Registrar Phone</label>
                  <input type="text" id="part-reg-phone" placeholder="e.g. +91 22 4918 6270" />
                </div>
                <div class="form-group">
                  <label>Registrar Email</label>
                  <input type="email" id="part-reg-email" placeholder="e.g. ipo@linkintime.co.in" />
                </div>
                <div class="form-group">
                  <label>Registrar Website</label>
                  <input type="url" id="part-reg-website" placeholder="https://..." />
                </div>
              </div>

              <div class="form-group">
                <label>Lead Manager / BRLM Name(s)</label>
                <input type="text" id="part-brlm-name" placeholder="e.g. ICICI Securities, Axis Capital (comma-separated)" />
                <div class="prov-indicator" id="prov-for-leadManagers"></div>
              </div>

              <!-- Company Financial Ratios & Performance (Multi-Period Table) -->
              <div style="border-top:1px solid var(--border-color); margin:12px 0; padding-top:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <strong style="color:var(--primary); font-size:14px;">Company Financial Ratios & Performance</strong>
                    <span id="financials-count-badge" style="font-size:11px; padding:2px 8px; background:var(--primary-light); color:var(--primary); border-radius:12px; font-weight:600;">0 periods</span>
                    <div class="prov-indicator" id="prov-for-financials"></div>
                  </div>
                  <button type="button" class="btn-secondary" onclick="addFinancialRow()" style="font-size:12px; padding:4px 10px;">+ Add Financial Period</button>
                </div>

                <div class="grid-table-box" style="margin-bottom:12px; overflow-x:auto;">
                  <table id="financials-table" style="min-width:1150px;">
                    <thead>
                      <tr>
                        <th style="width:35px; text-align:center;">#</th>
                        <th style="width:110px;">Fiscal Period</th>
                        <th style="width:100px;">Period Type</th>
                        <th style="width:85px; text-align:right;">ROE (%)</th>
                        <th style="width:95px; text-align:right;">PAT Margin (%)</th>
                        <th style="width:105px; text-align:right;">EBITDA Margin (%)</th>
                        <th style="width:80px; text-align:right;">EPS (₹)</th>
                        <th style="width:85px; text-align:right;">ROCE (%)</th>
                        <th style="width:105px; text-align:right;">Total Assets (₹ Cr)</th>
                        <th style="width:110px; text-align:right;">Total Revenue (₹ Cr)</th>
                        <th style="width:110px; text-align:right;">PAT / Net Profit (₹ Cr)</th>
                        <th style="width:100px; text-align:right;">EBITDA (₹ Cr)</th>
                        <th style="width:105px; text-align:right;">Net Worth (₹ Cr)</th>
                        <th style="width:50px; text-align:center;">Action</th>
                      </tr>
                    </thead>
                    <tbody id="financials-tbody">
                      <tr id="no-financials-row"><td colspan="14" style="text-align:center; padding:16px; color:var(--text-muted); font-size:12px;">No financial periods added yet. Click "+ Add Financial Period".</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Manual GMP & Subscriptions -->
              <div id="section-gmp-box">
                <div style="border-top:1px solid var(--border-color); margin:12px 0; padding-top:12px;">
                  <strong style="color:var(--primary); font-size:14px;">Manual GMP & Subscription Observations</strong>
                </div>

                <div class="form-grid">
                  <div class="form-group">
                    <label>GMP Amount (₹)</label>
                    <input type="number" step="0.01" id="gmp-amount" placeholder="e.g. 25.00" />
                    <div class="prov-indicator" id="prov-for-gmp"></div>
                  </div>
                  <div class="form-group">
                    <label>GMP Percentage (%)</label>
                    <input type="number" step="0.01" id="gmp-percentage" placeholder="e.g. 23.15" />
                  </div>
                  <div class="form-group">
                    <label>Est Profit / Lot (₹)</label>
                    <input type="number" step="0.01" id="gmp-est-profit" placeholder="e.g. 3500.00" />
                  </div>
                </div>

                <div class="form-grid" style="margin-top:12px;">
                  <div class="form-group">
                    <label>QIB Sub (x)</label>
                    <input type="number" step="0.01" id="sub-qib" placeholder="e.g. 4.5" />
                  </div>
                  <div class="form-group">
                    <label>NII Sub (x)</label>
                    <input type="number" step="0.01" id="sub-nii" placeholder="e.g. 12.3" />
                  </div>
                  <div class="form-group">
                    <label>Retail Sub (x)</label>
                    <input type="number" step="0.01" id="sub-retail" placeholder="e.g. 8.1" />
                  </div>
                  <div class="form-group">
                    <label>Total Sub (x)</label>
                    <input type="number" step="0.01" id="sub-total" placeholder="e.g. 7.9" />
                    <div class="prov-indicator" id="prov-for-subscription"></div>
                  </div>
                </div>
              </div>

              <!-- Listing Performance (For Listed IPOs) -->
              <div id="section-listing-box" style="display:none;">
                <div style="border-top:1px solid var(--border-color); margin:12px 0; padding-top:12px;">
                  <strong style="color:var(--primary); font-size:14px;">Listing Performance Details</strong>
                </div>

                <div class="form-grid">
                  <div class="form-group">
                    <label>Listing Price (₹)</label>
                    <input type="number" step="0.01" id="form-listingPrice" placeholder="e.g. 150.00" />
                    <div class="prov-indicator" id="prov-for-listingPrice"></div>
                  </div>
                  <div class="form-group">
                    <label>Listing Gain (%)</label>
                    <input type="number" step="0.01" id="form-listingGainPct" placeholder="e.g. 25.00" />
                    <div class="prov-indicator" id="prov-for-listingGainPct"></div>
                  </div>
                  <div class="form-group">
                    <label>Est Profit Amount (₹)</label>
                    <input type="number" step="0.01" id="form-profitAmount" placeholder="e.g. 3500.00" />
                    <div class="prov-indicator" id="prov-for-profitAmount"></div>
                  </div>
                  <div class="form-group">
                    <label>Est Profit (%)</label>
                    <input type="number" step="0.01" id="form-profitPercentage" placeholder="e.g. 25.00" />
                    <div class="prov-indicator" id="prov-for-profitPercentage"></div>
                  </div>
                </div>
              </div>

              <!-- IPO Document Links -->
              <div style="border-top:1px solid var(--border-color); margin:12px 0; padding-top:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; flex-wrap:wrap; gap:8px;">
                  <strong style="color:var(--primary); font-size:14px;">IPO Document Links</strong>
                  <button type="button" class="btn-secondary" onclick="addDocumentRow()" style="font-size:12px; padding:4px 10px;">+ Add Document</button>
                </div>

                <div class="grid-table-box" style="margin-bottom:12px;">
                  <table id="documents-table" style="min-width:650px;">
                    <thead>
                      <tr>
                        <th style="width:40px; text-align:center;">#</th>
                        <th style="width:180px;">Document Type</th>
                        <th>Document Title</th>
                        <th>Document URL</th>
                        <th style="width:70px; text-align:center;">Action</th>
                      </tr>
                    </thead>
                    <tbody id="documents-tbody">
                      <tr id="no-documents-row"><td colspan="5" style="text-align:center; padding:16px; color:var(--text-muted); font-size:12px;">No documents added yet. Click "+ Add Document".</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <!-- Anchor Investors Allocation List (Accordion) -->
              <div class="accordion-item" style="border-top:1px solid var(--border-color); margin:12px 0; padding-top:12px;">
                <div class="accordion-header" onclick="toggleAnchorAccordion()" style="display:flex; justify-content:space-between; align-items:center; cursor:pointer; user-select:none; padding:4px 0;">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <svg id="anchor-accordion-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transition:transform 0.2s ease;">
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                    <strong style="color:var(--primary); font-size:14px;">Anchor Investors Allocation List</strong>
                    <span id="anchor-count-badge" style="font-size:11px; padding:2px 8px; background:var(--primary-light); color:var(--primary); border-radius:12px; font-weight:600;">0 investors</span>
                  </div>
                  <div style="display:flex; gap:8px;" onclick="event.stopPropagation()">
                    <input type="file" id="anchor-csv-file-input" accept=".csv" style="display:none;" onchange="handleAnchorCsvFileSelect(event)" />
                    <button type="button" class="btn-secondary" onclick="triggerAnchorCsvUpload()" style="font-size:12px; padding:4px 10px;">Upload CSV</button>
                    <button type="button" class="btn-secondary" onclick="addAnchorInvestorRow(); openAnchorAccordion();" style="font-size:12px; padding:4px 10px;">+ Add Anchor Investor</button>
                  </div>
                </div>

                <div id="anchor-accordion-body" style="margin-top:12px;">
                  <div class="grid-table-box" style="margin-bottom:12px;">
                    <table id="anchor-investors-table" style="min-width:650px;">
                      <thead>
                        <tr>
                          <th style="width:40px; text-align:center;">#</th>
                          <th>Anchor Investor Name</th>
                          <th style="text-align:right;">Shares Allotted</th>
                          <th style="text-align:right;">Amt (₹ Cr)</th>
                          <th style="text-align:right;">% Allocated</th>
                          <th style="text-align:right;">% of Issue</th>
                          <th style="width:70px; text-align:center;">Action</th>
                        </tr>
                      </thead>
                      <tbody id="anchor-investors-tbody">
                        <tr id="no-anchor-row"><td colspan="7" style="text-align:center; padding:16px; color:var(--text-muted); font-size:12px;">No anchor investors added yet. Click "+ Add Anchor Investor".</td></tr>
                      </tbody>
                      <tfoot id="anchor-investors-tfoot" style="background-color:var(--bg-hover); font-weight:700;">
                        <tr>
                          <td colspan="2" style="padding:10px 12px; font-weight:700; color:var(--primary);">Total</td>
                          <td id="anchor-total-shares" style="text-align:right; padding:10px 12px; color:var(--primary);">0</td>
                          <td id="anchor-total-amt" style="text-align:right; padding:10px 12px; color:var(--primary);">₹0.00</td>
                          <td id="anchor-total-pct-allocated" style="text-align:right; padding:10px 12px; color:var(--primary);">0.00%</td>
                          <td id="anchor-total-pct-issue" style="text-align:right; padding:10px 12px; color:var(--primary);">0.00%</td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>

              <div style="display:flex; justify-content:flex-end; gap:12px; margin-top:16px;">
                <div class="form-action-group">
                  <button type="button" class="form-action-btn" title="Save IPO" onclick="saveManualIpo()">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00A870" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                      <polyline points="17 21 17 13 7 13 7 21"></polyline>
                      <polyline points="7 3 7 8 15 8"></polyline>
                    </svg>
                  </button>
                  <button type="button" class="form-action-btn" title="Publish to Mobile App" onclick="publishCurrentIpo()">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9F4AFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"></path>
                      <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"></path>
                      <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"></path>
                      <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"></path>
                    </svg>
                  </button>
                  <button type="button" class="form-action-btn" title="Unpublish (Draft)" onclick="unpublishCurrentIpo()">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0050E5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                      <line x1="1" y1="1" x2="23" y2="23"></line>
                    </svg>
                  </button>
                  <button type="button" class="form-action-btn" title="Archive IPO" onclick="archiveCurrentIpo()">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FB9816" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="21 8 21 21 3 21 3 8"></polyline>
                      <rect x="1" y="3" width="22" height="5" rx="1"></rect>
                      <line x1="10" y1="12" x2="14" y2="12"></line>
                    </svg>
                  </button>
                  <button type="button" class="form-action-btn" title="Delete IPO" onclick="deleteCurrentIpo()">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="3 6 5 6 21 6"></polyline>
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                      <line x1="10" y1="11" x2="10" y2="17"></line>
                      <line x1="14" y1="11" x2="14" y2="17"></line>
                    </svg>
                  </button>
                </div>
              </div>
            </form>
          </div>

          <!-- Allotment Configuration Form -->
          <div class="stat-card" style="padding:24px; margin-top:20px;">
            <div class="stat-title" style="margin-bottom:12px; font-size:14px; color:var(--primary);">Allotment Checker Mapping Configuration</div>
            <div class="form-grid">
              <div class="form-group">
                <label>Registrar Code *</label>
                <input type="text" id="allot-registrar-code" placeholder="KFINTECH / MUFG_INTIME / BIGSHARE" oninput="updateAllotmentWarning()" />
                <div class="registrar-chip-row" id="allot-reg-chips">${renderRegistrarChipsHtml('allot')}</div>
              </div>
              <div class="form-group">
                <label>Registrar IPO Code</label>
                <input type="text" id="allot-registrar-ipo-code" placeholder="e.g. 40580036070 or 00142" oninput="updateAllotmentWarning()" />
                <small style="color:var(--text-muted); font-size:11px; margin-top:4px; display:block;">Registrar IPO Code is the internal issue code used by the registrar's allotment system. It is separate from the IPOVault IPO ID.</small>
              </div>
              <div class="form-group" style="display:flex; align-items:center; gap:8px; margin-top:22px;">
                <input type="checkbox" id="allot-enabled" checked onchange="updateAllotmentWarning()" style="width:16px; height:16px; cursor:pointer;" />
                <label for="allot-enabled" style="cursor:pointer; font-weight:600; margin:0;">Enable Allotment Checker</label>
              </div>
            </div>

            <div id="allotment-warning-banner" style="display:none; margin-top:12px; padding:10px 14px; background-color:#FEF3C7; border:1px solid #F59E0B; border-radius:8px; color:#92400E; font-size:12px; font-weight:500;">
              ⚠️ Registrar IPO Code is required before allotment checking can be used.
            </div>

            <div style="display:flex; justify-content:flex-end; margin-top:12px;">
              <button type="button" class="btn-secondary" onclick="saveAllotmentConfig()">Save Allotment Config</button>
            </div>
          </div>
        </div>

        <!-- 4. IPO EXPLORER TAB -->
        <div id="tab-explorer" class="section-view">
          <div class="grid-table-box">
            <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
              <span style="font-weight:600; font-size:14px;">Canonical IPO Explorer</span>
              <input type="text" id="exp-search-q" placeholder="Search symbol or name..." oninput="debounceFetchExplorerIpos()" style="padding:6px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:13px;" />
            </div>
            <table>
              <thead>
                <tr>
                  <th>Company / Symbol</th>
                  <th>Segment</th>
                  <th>Status</th>
                  <th>Price Band</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="explorer-ipos-table-body">
                <tr><td colspan="5" style="text-align:center; padding:24px;">Loading IPO Explorer...</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 5. DATA QUALITY TAB -->
        <div id="tab-quality" class="section-view">
          <div class="stat-card">
            <div class="stat-title">Overall Data Quality Gate</div>
            <div class="stat-value" id="qual-overall-status">COMPLETE</div>
          </div>
          <div class="stats-grid" id="qual-breakdown-grid"></div>
        </div>

        <!-- 6. SOURCE HEALTH TAB -->
        <div id="tab-sources" class="section-view">
          <div class="grid-table-box">
            <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); font-weight:600; font-size:14px;">Upstream Data Sources</div>
            <table>
              <thead>
                <tr>
                  <th>Source Name</th>
                  <th>Type</th>
                  <th>Records Ingested</th>
                  <th>Health Status</th>
                </tr>
              </thead>
              <tbody id="sources-table-body">
                <tr><td colspan="4" style="text-align:center; padding:24px;">Loading source health...</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <!-- 7. NOTIFICATIONS OPS TAB -->
        <div id="tab-notifications" class="section-view">
          <div class="stats-grid">
            <div class="stat-card"><div class="stat-title">Total Deliveries</div><div class="stat-value" id="notif-total">-</div></div>
            <div class="stat-card"><div class="stat-title">Delivered</div><div class="stat-value" style="color:#10B981" id="notif-delivered">-</div></div>
            <div class="stat-card"><div class="stat-title">Failed</div><div class="stat-value" style="color:#EF4444" id="notif-failed">-</div></div>
            <div class="stat-card"><div class="stat-title">Success Rate</div><div class="stat-value" style="color:#4F46E5" id="notif-rate">-</div></div>
          </div>
        </div>

        <!-- 8. ALLOTMENT OPS TAB -->
        <div id="tab-allotment" class="section-view">
          <div class="stats-grid">
            <div class="stat-card"><div class="stat-title">Total Allotment Jobs</div><div class="stat-value" id="allot-jobs">-</div></div>
            <div class="stat-card"><div class="stat-title">Completed Jobs</div><div class="stat-value" style="color:#10B981" id="allot-completed">-</div></div>
            <div class="stat-card"><div class="stat-title">Observations</div><div class="stat-value" id="allot-observations">-</div></div>
            <div class="stat-card"><div class="stat-title">Positive Allotments</div><div class="stat-value" style="color:#4F46E5" id="allot-positive">-</div></div>
          </div>
        </div>

        <!-- 9. IPO GURU v2 TAB -->
        <div id="tab-ipo-guru" class="section-view">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
            <div>
              <div style="font-weight:700; font-size:17px; color:var(--text-main); margin-bottom:4px;">IPO Guru v2 Inspector</div>
              <div style="font-size:12px; color:var(--text-muted);">
                READ-ONLY. Fetches from <code style="font-family:monospace; background:var(--bg-hover); padding:1px 5px; border-radius:4px;">GET https://www.ipoguru.in/api/v2/ipos</code>
                via the backend using <code style="font-family:monospace; background:var(--bg-hover); padding:1px 5px; border-radius:4px;">IPOGURU_API_KEY</code>.
                <strong style="color:#F59E0B;">Rate limit: 10 req/day &middot; 1 req/min.</strong>
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-shrink:0; flex-wrap:wrap;">
              <div id="ipo-guru-status-badge" style="display:none; font-size:11px; padding:3px 10px; border-radius:12px; font-weight:600;"></div>
              <button id="ipo-guru-fetch-btn" class="btn-secondary" onclick="fetchIpoGuruData()">
                <i data-feather="eye"></i>
                <span>Fetch IPO Guru Data</span>
              </button>
              <button id="ipo-guru-sync-btn" class="btn-primary" onclick="syncIpoGuruData()">
                <i data-feather="refresh-cw"></i>
                <span>Sync to IPO Database</span>
              </button>
            </div>
          </div>
          <!-- API Request Budget & Schedule Counter Grid -->
          <div style="margin-bottom:16px;">
            <div style="font-weight:700; font-size:13px; color:var(--text-muted); text-transform:uppercase; letter-spacing:0.5px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center;">
              <span>API Request Budget &amp; Automatic Schedule</span>
              <span id="ig-ist-date-badge" style="font-size:11px; text-transform:none; font-weight:600; color:var(--primary); background:var(--bg-hover); padding:2px 8px; border-radius:6px;">IST Date: &mdash;</span>
            </div>
            <div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:10px;">
              <div class="stat-card" style="padding:10px;">
                <div class="stat-title">Requests Used Today</div>
                <div class="stat-value" id="ig-requests-used" style="font-size:17px; font-weight:700;">&mdash;</div>
              </div>
              <div class="stat-card" style="padding:10px;">
                <div class="stat-title">Requests Remaining Today</div>
                <div class="stat-value" id="ig-requests-remaining" style="font-size:17px; font-weight:700; color:#10B981;">&mdash;</div>
              </div>
              <div class="stat-card" style="padding:10px;">
                <div class="stat-title">Auto Requests Used Today</div>
                <div class="stat-value" id="ig-auto-requests-used" style="font-size:17px; font-weight:700; color:#4F46E5;">&mdash;</div>
              </div>
              <div class="stat-card" style="padding:10px;">
                <div class="stat-title">Next Scheduled Auto Sync</div>
                <div class="stat-value" id="ig-next-scheduled" style="font-size:13px; font-weight:700; color:#F59E0B;">&mdash;</div>
              </div>
              <div class="stat-card" style="padding:10px;">
                <div class="stat-title">Last Successful Fetch</div>
                <div class="stat-value" id="ig-last-success" style="font-size:12px; font-weight:600;">&mdash;</div>
              </div>
              <div class="stat-card" style="padding:10px;">
                <div class="stat-title">Last Fetch Status</div>
                <div class="stat-value" id="ig-last-status" style="font-size:12px; font-weight:600;">&mdash;</div>
              </div>
            </div>
          </div>

          <div id="ipo-guru-meta" style="display:none; padding:10px 14px; background:var(--bg-hover); border:1px solid var(--border-color); border-radius:10px; margin-bottom:14px; font-size:12px; color:var(--text-muted);">
            <span>Last Fetch: <strong id="ipo-guru-last-fetch" style="color:var(--text-main);">&mdash;</strong></span>&nbsp;&nbsp;
            <span>HTTP Status: <strong id="ipo-guru-http-status" style="color:var(--text-main);">&mdash;</strong></span>&nbsp;&nbsp;
            <span>Total IPOs: <strong id="ipo-guru-total" style="color:var(--primary);">&mdash;</strong></span>
          </div>
          <div id="ipo-guru-sync-summary" style="display:none; padding:14px 18px; background:var(--bg-surface); border:1px solid var(--border-color); border-radius:12px; margin-bottom:14px; box-shadow:var(--shadow-card);">
            <div style="font-weight:700; font-size:14px; margin-bottom:10px; color:var(--text-main); display:flex; justify-content:space-between; align-items:center;">
              <span>Database Synchronization Summary</span>
              <span id="ipo-guru-sync-time" style="font-size:11px; font-weight:normal; color:var(--text-muted);"></span>
            </div>
            <div class="stats-grid" style="margin-bottom:12px;">
              <div class="stat-card" style="padding:10px;"><div class="stat-title">Total Fetched</div><div class="stat-value" id="sync-total-fetched" style="font-size:18px;">0</div></div>
              <div class="stat-card" style="padding:10px;"><div class="stat-title">Matched & Updated</div><div class="stat-value" id="sync-matched-updated" style="font-size:18px; color:#10B981;">0</div></div>
              <div class="stat-card" style="padding:10px;"><div class="stat-title">Newly Created</div><div class="stat-value" id="sync-newly-created" style="font-size:18px; color:#4F46E5;">0</div></div>
              <div class="stat-card" style="padding:10px;"><div class="stat-title">Skipped / Errors</div><div class="stat-value" id="sync-skipped-errors" style="font-size:18px; color:#F59E0B;">0</div></div>
            </div>
            <div id="ipo-guru-sync-details" style="max-height:160px; overflow-y:auto; font-size:12px; border-top:1px solid var(--border-color); padding-top:8px;"></div>
          </div>
          <div id="ipo-guru-error" style="display:none; padding:12px 16px; background:#FEF2F2; border:1px solid #EF4444; border-radius:10px; color:#991B1B; font-size:13px; margin-bottom:14px;"></div>
          <div id="ipo-guru-table-wrap" style="display:none;">
            <div class="grid-table-box">
              <div style="padding:14px 18px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
                <span style="font-weight:600; font-size:14px;">IPO Guru v2 Data</span>
                <span id="ipo-guru-row-count" style="font-size:12px; color:var(--text-muted);"></span>
              </div>
              <table style="min-width:1400px;">
                <thead>
                  <tr>
                    <th style="width:36px;">#</th>
                    <th>IPO Name</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Open</th>
                    <th>Close</th>
                    <th>Allotment</th>
                    <th>Listing</th>
                    <th>Price Band</th>
                    <th style="text-align:right;">Issue Price</th>
                    <th style="text-align:right;">Lot Size</th>
                    <th style="text-align:right;">Issue Size (Cr)</th>
                    <th>Fresh/OFS</th>
                    <th>Exchange</th>
                    <th>Registrar</th>
                    <th style="text-align:right;">QIB (x)</th>
                    <th style="text-align:right;">NII (x)</th>
                    <th style="text-align:right;">Retail (x)</th>
                    <th style="text-align:right;">Total (x)</th>
                    <th style="text-align:right;">GMP (&#8377;)</th>
                    <th style="text-align:right;">GMP %</th>
                    <th>GMP Updated</th>
                    <th>Sub Updated</th>
                    <th style="width:80px; text-align:center;">Raw</th>
                  </tr>
                </thead>
                <tbody id="ipo-guru-table-body">
                  <tr><td colspan="24" style="text-align:center; padding:24px; color:var(--text-muted);">No data yet. Click &ldquo;Fetch IPO Guru Data&rdquo;.</td></tr>
                </tbody>
              </table>
            </div>
          </div>
          <div id="ipo-guru-raw-overlay" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); z-index:10000; align-items:center; justify-content:center; padding:20px;">
            <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:14px; width:100%; max-width:720px; max-height:80vh; display:flex; flex-direction:column; overflow:hidden;">
              <div style="padding:14px 18px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
                <strong style="font-size:14px;">Raw API Data</strong>
                <button type="button" onclick="closeIpoGuruRaw()" style="background:transparent; border:none; cursor:pointer; color:var(--text-muted); font-size:18px; line-height:1;">&times;</button>
              </div>
              <pre id="ipo-guru-raw-pre" style="margin:0; padding:16px; overflow:auto; font-size:12px; font-family:monospace; background:var(--bg-hover); color:var(--text-main); flex:1; white-space:pre-wrap; word-break:break-all;"></pre>
            </div>
          </div>
          <div id="ipo-guru-empty" style="text-align:center; padding:48px 16px; color:var(--text-muted);">
            <div style="font-size:32px; margin-bottom:12px;">&#128202;</div>
            <div style="font-weight:600; margin-bottom:6px;">No data fetched yet</div>
          </div>
        </div>

        <!-- 9B. SYNC ACTIVITY LOGS TAB -->
        <div id="tab-sync-logs" class="section-view">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
            <div>
              <div style="font-weight:700; font-size:17px; color:var(--text-main); margin-bottom:4px;">IPO Guru Sync Activity Logs</div>
              <div style="font-size:12px; color:var(--text-muted);">
                Audit log of scheduled and manual IPO Guru data synchronizations, field-level before &rarr; after diffs, and failures.
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-shrink:0; flex-wrap:wrap;">
              <div class="filter-group" style="display:flex; gap:6px;">
                <button type="button" class="btn-secondary active" id="sync-filter-all" onclick="filterSyncRuns('ALL')" style="padding:6px 12px; font-size:12px;">All Runs</button>
                <button type="button" class="btn-secondary" id="sync-filter-auto" onclick="filterSyncRuns('AUTO')" style="padding:6px 12px; font-size:12px;">Auto Only</button>
                <button type="button" class="btn-secondary" id="sync-filter-manual" onclick="filterSyncRuns('MANUAL')" style="padding:6px 12px; font-size:12px;">Manual Only</button>
              </div>
              <button class="btn-primary" onclick="loadSyncLogs(1)" style="padding:6px 14px; font-size:12px;">
                <i data-feather="refresh-cw"></i>
                <span>Refresh</span>
              </button>
            </div>
          </div>

          <!-- Sync Runs Table -->
          <div class="grid-table-box" style="margin-bottom:16px;">
            <div style="padding:14px 18px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
              <span style="font-weight:600; font-size:14px;">Recent Sync Executions</span>
              <span id="sync-runs-count-badge" style="font-size:12px; color:var(--text-muted);"></span>
            </div>
            <div style="overflow-x:auto;">
              <table style="width:100%; border-collapse:collapse;">
                <thead>
                  <tr>
                    <th style="padding:10px 14px; text-align:left; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Started (IST)</th>
                    <th style="padding:10px 14px; text-align:left; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Trigger / Slot</th>
                    <th style="padding:10px 14px; text-align:left; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Status</th>
                    <th style="padding:10px 14px; text-align:right; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Duration</th>
                    <th style="padding:10px 14px; text-align:right; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Fetched</th>
                    <th style="padding:10px 14px; text-align:right; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Added</th>
                    <th style="padding:10px 14px; text-align:right; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Updated</th>
                    <th style="padding:10px 14px; text-align:right; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Unchanged</th>
                    <th style="padding:10px 14px; text-align:right; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Failed</th>
                    <th style="padding:10px 14px; text-align:center; font-size:11px; text-transform:uppercase; color:var(--text-muted); border-bottom:1px solid var(--border-color);">Details</th>
                  </tr>
                </thead>
                <tbody id="sync-runs-table-body">
                  <tr><td colspan="10" style="text-align:center; padding:32px; color:var(--text-muted);">Loading sync runs...</td></tr>
                </tbody>
              </table>
            </div>
            <div id="sync-runs-pagination" style="display:none; padding:12px 18px; border-top:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
              <button class="btn-secondary" id="sync-prev-btn" onclick="prevSyncPage()" style="padding:4px 10px; font-size:12px;">&larr; Previous</button>
              <span id="sync-page-info" style="font-size:12px; color:var(--text-muted);">Page 1 of 1</span>
              <button class="btn-secondary" id="sync-next-btn" onclick="nextSyncPage()" style="padding:4px 10px; font-size:12px;">Next &rarr;</button>
            </div>
          </div>

          <!-- Sync Run Detail Modal Overlay -->
          <div id="sync-run-detail-overlay" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); z-index:10000; align-items:center; justify-content:center; padding:20px;">
            <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:14px; width:100%; max-width:1050px; max-height:85vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:0 20px 25px -5px rgba(0,0,0,0.3);">
              <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; background:var(--bg-card);">
                <div>
                  <div style="font-weight:700; font-size:16px; color:var(--text-main); display:flex; align-items:center; gap:10px;">
                    <span id="sync-detail-title">Sync Run Details</span>
                    <span id="sync-detail-status-badge"></span>
                  </div>
                  <div id="sync-detail-meta" style="font-size:12px; color:var(--text-muted); margin-top:3px;"></div>
                </div>
                <button type="button" onclick="closeSyncDetailModal()" style="background:transparent; border:none; cursor:pointer; color:var(--text-muted); font-size:22px; line-height:1;">&times;</button>
              </div>

              <!-- Filter Pills & Search in Detail Modal -->
              <div style="padding:12px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; background:var(--bg-surface);">
                <div style="display:flex; gap:6px;" id="sync-item-action-filters">
                  <button type="button" class="btn-secondary active" id="sync-item-filter-all" onclick="filterSyncItems('ALL')" style="padding:4px 10px; font-size:11px;">All</button>
                  <button type="button" class="btn-secondary" id="sync-item-filter-added" onclick="filterSyncItems('ADDED')" style="padding:4px 10px; font-size:11px; color:#10B981;">Added</button>
                  <button type="button" class="btn-secondary" id="sync-item-filter-updated" onclick="filterSyncItems('UPDATED')" style="padding:4px 10px; font-size:11px; color:#3B82F6;">Updated</button>
                  <button type="button" class="btn-secondary" id="sync-item-filter-failed" onclick="filterSyncItems('FAILED')" style="padding:4px 10px; font-size:11px; color:#EF4444;">Failed</button>
                </div>
                <div style="position:relative; min-width:240px;">
                  <input type="text" id="sync-detail-search" placeholder="Search by IPO name..." oninput="debounceSyncDetailSearch()" style="width:100%; padding:6px 12px; font-size:12px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-input); color:var(--text-main);" />
                </div>
              </div>

              <!-- Detail Modal Body / Scrollable Table -->
              <div id="sync-detail-items-container" style="padding:16px 20px; overflow-y:auto; flex:1;">
                <div style="text-align:center; padding:32px; color:var(--text-muted);">Loading items...</div>
              </div>

              <!-- Detail Modal Footer Pagination -->
              <div id="sync-detail-pagination" style="padding:10px 20px; border-top:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; background:var(--bg-card);">
                <button class="btn-secondary" id="sync-item-prev-btn" onclick="prevSyncItemPage()" style="padding:4px 10px; font-size:12px;">&larr; Previous</button>
                <span id="sync-item-page-info" style="font-size:12px; color:var(--text-muted);">Page 1 of 1</span>
                <button class="btn-secondary" id="sync-item-next-btn" onclick="nextSyncItemPage()" style="padding:4px 10px; font-size:12px;">Next &rarr;</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 10. USER MANAGEMENT & PRO ACCESS TAB -->
        <div id="tab-users" class="section-view">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
            <div>
              <div style="font-weight:700; font-size:18px; color:var(--text-main); margin-bottom:4px;">User &amp; Entitlement Management</div>
              <div style="font-size:12px; color:var(--text-muted);">
                Search registered users, inspect access tier details, and grant or revoke Pro access with server-side audit logs. Non-Pro is default.
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-shrink:0;">
              <button class="btn-secondary" onclick="loadUsers(usersCurrentPage)">
                <i data-feather="refresh-cw"></i>
                <span>Refresh Users</span>
              </button>
            </div>
          </div>

          <!-- Stats KPI Grid -->
          <div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:12px; margin-bottom:20px;">
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Registered Users</div>
              <div class="stat-value" id="stat-users-total" style="font-size:24px; font-weight:700; color:var(--text-main);">0</div>
            </div>
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Pro Tier Subscribers</div>
              <div class="stat-value" id="stat-users-pro" style="font-size:24px; font-weight:700; color:#10B981;">0</div>
            </div>
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Non-Pro Users (Default)</div>
              <div class="stat-value" id="stat-users-non-pro" style="font-size:24px; font-weight:700; color:#3B82F6;">0</div>
            </div>
          </div>

          <!-- Filter & Search Toolbar -->
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px; background:var(--bg-surface); border:1px solid var(--border-color); border-radius:10px; padding:12px 16px;">
            <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:260px;">
              <div style="position:relative; flex:1;">
                <i data-feather="search" style="position:absolute; left:12px; top:50%; transform:translateY(-50%); width:16px; height:16px; color:var(--text-muted);"></i>
                <input
                  type="text"
                  id="users-search-input"
                  placeholder="Search by email, name, or UID..."
                  oninput="debounceUserSearch()"
                  style="width:100%; padding:8px 12px 8px 36px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px; outline:none;"
                />
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:12px; color:var(--text-muted); font-weight:600;">Tier:</span>
                <select id="users-tier-filter" onchange="loadUsers(1)" style="padding:6px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:12px; font-weight:600; cursor:pointer;">
                  <option value="ALL">All Tiers</option>
                  <option value="PRO">Pro Tier Only</option>
                  <option value="NON_PRO">Non-Pro Only</option>
                </select>
              </div>
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:12px; color:var(--text-muted); font-weight:600;">Per Page:</span>
                <select id="users-limit-filter" onchange="loadUsers(1)" style="padding:6px 10px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:12px; font-weight:600; cursor:pointer;">
                  <option value="10">10</option>
                  <option value="20" selected>20</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Error State Banner -->
          <div id="users-error-banner" style="display:none; margin-bottom:16px; padding:14px 18px; border-radius:10px; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); color:#EF4444;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:8px;">
                <i data-feather="alert-circle" style="width:18px; height:18px; flex-shrink:0;"></i>
                <span id="users-error-text" style="font-weight:600; font-size:13px;">Failed to load users</span>
              </div>
              <button class="btn-secondary" onclick="loadUsers(usersCurrentPage)" style="border-color:#EF4444; color:#EF4444; font-size:12px; padding:4px 12px; display:inline-flex; align-items:center; gap:4px;">
                <i data-feather="refresh-cw" style="width:12px; height:12px;"></i> Retry
              </button>
            </div>
          </div>

          <!-- Table Container -->
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:10px; overflow:hidden;">
            <div class="table-responsive" style="overflow-x:auto;">
              <table class="data-table" style="width:100%; margin-bottom:0;">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>User ID (UID)</th>
                    <th>Registered Date</th>
                    <th>Current Access Tier</th>
                    <th>Entitlement Details</th>
                    <th style="text-align:right;">Actions</th>
                  </tr>
                </thead>
                <tbody id="users-table-body">
                  <tr><td colspan="6" style="text-align:center; padding:32px; color:var(--text-muted);">Loading users...</td></tr>
                </tbody>
              </table>
            </div>

            <!-- Empty State -->
            <div id="users-empty-state" style="display:none; text-align:center; padding:48px 16px; color:var(--text-muted);">
              <div style="font-size:32px; margin-bottom:8px;">&#128100;</div>
              <div style="font-weight:600; margin-bottom:4px; color:var(--text-main);">No users found</div>
              <div style="font-size:12px;">Try adjusting your search query or filter.</div>
            </div>

            <!-- Pagination Footer -->
            <div id="users-pagination-bar" style="display:flex; justify-content:space-between; align-items:center; padding:12px 16px; border-top:1px solid var(--border-color); background:var(--bg-hover);">
              <div id="users-pagination-info" style="font-size:12px; color:var(--text-muted); font-weight:600;">Showing 0 users</div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button id="users-prev-btn" class="btn-secondary" onclick="navigateUsersPage(-1)" style="padding:4px 10px; font-size:12px;" disabled>
                  <i data-feather="chevron-left"></i> Previous
                </button>
                <span id="users-page-indicator" style="font-size:12px; font-weight:700; color:var(--text-main); padding:0 8px;">Page 1</span>
                <button id="users-next-btn" class="btn-secondary" onclick="navigateUsersPage(1)" style="padding:4px 10px; font-size:12px;" disabled>
                  Next <i data-feather="chevron-right"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 10B. USER FEEDBACK & MESSAGES TAB -->
        <div id="tab-feedback" class="section-view">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
            <div>
              <div style="font-weight:700; font-size:18px; color:var(--text-main); margin-bottom:4px;">User Feedback &amp; Messages</div>
              <div style="font-size:12px; color:var(--text-muted);">
                Review in-app feedback sent from mobile users, check device context, and mark items resolved.
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-shrink:0;">
              <button class="btn-secondary" onclick="loadFeedback(feedbackCurrentPage)">
                <i data-feather="refresh-cw"></i>
                <span>Refresh Feedback</span>
              </button>
            </div>
          </div>

          <!-- Stats KPI Grid -->
          <div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:12px; margin-bottom:20px;">
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Total Messages</div>
              <div class="stat-value" id="stat-feedback-total" style="font-size:24px; font-weight:700; color:var(--text-main);">0</div>
            </div>
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Open</div>
              <div class="stat-value" id="stat-feedback-open" style="font-size:24px; font-weight:700; color:#F59E0B;">0</div>
            </div>
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Resolved</div>
              <div class="stat-value" id="stat-feedback-resolved" style="font-size:24px; font-weight:700; color:#10B981;">0</div>
            </div>
          </div>

          <!-- Filter & Search Toolbar -->
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px; background:var(--bg-surface); border:1px solid var(--border-color); border-radius:10px; padding:12px 16px;">
            <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:260px;">
              <div style="position:relative; flex:1;">
                <i data-feather="search" style="position:absolute; left:12px; top:50%; transform:translateY(-50%); width:16px; height:16px; color:var(--text-muted);"></i>
                <input
                  type="text"
                  id="feedback-search-input"
                  placeholder="Search by message, email, or UID..."
                  oninput="debounceFeedbackSearch()"
                  style="width:100%; padding:8px 12px 8px 36px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px; outline:none;"
                />
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:12px; color:var(--text-muted); font-weight:600;">Status:</span>
                <select id="feedback-status-filter" onchange="loadFeedback(1)" style="padding:6px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:12px; font-weight:600; cursor:pointer;">
                  <option value="ALL">All Messages</option>
                  <option value="OPEN">Open Only</option>
                  <option value="RESOLVED">Resolved Only</option>
                </select>
              </div>
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:12px; color:var(--text-muted); font-weight:600;">Per Page:</span>
                <select id="feedback-limit-filter" onchange="loadFeedback(1)" style="padding:6px 10px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:12px; font-weight:600; cursor:pointer;">
                  <option value="10">10</option>
                  <option value="20" selected>20</option>
                  <option value="50">50</option>
                  <option value="100">100</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Error State Banner -->
          <div id="feedback-error-banner" style="display:none; margin-bottom:16px; padding:14px 18px; border-radius:10px; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); color:#EF4444;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:12px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:8px;">
                <i data-feather="alert-circle" style="width:18px; height:18px; flex-shrink:0;"></i>
                <span id="feedback-error-text" style="font-weight:600; font-size:13px;">Failed to load feedback</span>
              </div>
              <button class="btn-secondary" onclick="loadFeedback(feedbackCurrentPage)" style="border-color:#EF4444; color:#EF4444; font-size:12px; padding:4px 12px; display:inline-flex; align-items:center; gap:4px;">
                <i data-feather="refresh-cw" style="width:12px; height:12px;"></i> Retry
              </button>
            </div>
          </div>

          <!-- Table Container -->
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:10px; overflow:hidden;">
            <div class="table-responsive" style="overflow-x:auto;">
              <table class="data-table" style="width:100%; margin-bottom:0;">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>User</th>
                    <th>App / Device</th>
                    <th>Message</th>
                    <th>Status</th>
                    <th style="text-align:right;">Actions</th>
                  </tr>
                </thead>
                <tbody id="feedback-table-body">
                  <tr><td colspan="6" style="text-align:center; padding:32px; color:var(--text-muted);">Loading feedback...</td></tr>
                </tbody>
              </table>
            </div>

            <!-- Empty State -->
            <div id="feedback-empty-state" style="display:none; text-align:center; padding:48px 16px; color:var(--text-muted);">
              <div style="font-size:32px; margin-bottom:8px;">&#128172;</div>
              <div style="font-weight:600; margin-bottom:4px; color:var(--text-main);">No feedback messages yet</div>
              <div style="font-size:12px;">User submissions from Settings &rarr; Contact Support will appear here.</div>
            </div>

            <!-- Pagination Footer -->
            <div id="feedback-pagination-bar" style="display:flex; justify-content:space-between; align-items:center; padding:12px 16px; border-top:1px solid var(--border-color); background:var(--bg-hover);">
              <div id="feedback-pagination-info" style="font-size:12px; color:var(--text-muted); font-weight:600;">Showing 0 messages</div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button id="feedback-prev-btn" class="btn-secondary" onclick="navigateFeedbackPage(-1)" style="padding:4px 10px; font-size:12px;" disabled>
                  <i data-feather="chevron-left"></i> Previous
                </button>
                <span id="feedback-page-indicator" style="font-size:12px; font-weight:700; color:var(--text-main); padding:0 8px;">Page 1</span>
                <button id="feedback-next-btn" class="btn-secondary" onclick="navigateFeedbackPage(1)" style="padding:4px 10px; font-size:12px;" disabled>
                  Next <i data-feather="chevron-right"></i>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 11. PRO PLAN MANAGEMENT TAB -->
        <div id="tab-pro-plans" class="section-view">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:12px; margin-bottom:16px;">
            <div>
              <div style="font-weight:700; font-size:18px; color:var(--text-main); margin-bottom:4px;">Pro Plan Management</div>
              <div style="font-size:12px; color:var(--text-muted);">
                Create and manage mobile subscription tiers, INR pricing, billing periods, and ordered benefits. Published plans are visible in the mobile app.
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-shrink:0;">
              <button class="btn-secondary" onclick="loadProPlans()">
                <i data-feather="refresh-cw"></i>
                <span>Refresh</span>
              </button>
              <button class="btn-primary" onclick="openCreatePlanModal()" style="display:inline-flex; align-items:center; gap:6px; background:#4F46E5; color:#fff; border:none; padding:8px 16px; border-radius:8px; font-weight:600; cursor:pointer;">
                <i data-feather="plus"></i>
                <span>Create New Plan</span>
              </button>
            </div>
          </div>

          <!-- Stats KPI Grid -->
          <div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:12px; margin-bottom:20px;">
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Total Configured Plans</div>
              <div class="stat-value" id="stat-plans-total" style="font-size:24px; font-weight:700; color:var(--text-main);">0</div>
            </div>
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Published (Active in App)</div>
              <div class="stat-value" id="stat-plans-published" style="font-size:24px; font-weight:700; color:#10B981;">0</div>
            </div>
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Draft Plans</div>
              <div class="stat-value" id="stat-plans-draft" style="font-size:24px; font-weight:700; color:#F59E0B;">0</div>
            </div>
            <div class="stat-card" style="padding:14px 16px;">
              <div class="stat-title">Archived Plans</div>
              <div class="stat-value" id="stat-plans-archived" style="font-size:24px; font-weight:700; color:#64748B;">0</div>
            </div>
          </div>

          <!-- Filter & Search Toolbar -->
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-bottom:16px; background:var(--bg-surface); border:1px solid var(--border-color); border-radius:10px; padding:12px 16px;">
            <div style="display:flex; align-items:center; gap:10px; flex:1; min-width:240px;">
              <div style="position:relative; flex:1;">
                <i data-feather="search" style="position:absolute; left:12px; top:50%; transform:translateY(-50%); width:16px; height:16px; color:var(--text-muted);"></i>
                <input
                  type="text"
                  id="pro-plans-search-input"
                  placeholder="Search plans by name, code, or description..."
                  oninput="filterProPlans()"
                  style="width:100%; padding:8px 12px 8px 36px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px; outline:none;"
                />
              </div>
            </div>
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <div style="display:flex; align-items:center; gap:6px;">
                <span style="font-size:12px; color:var(--text-muted); font-weight:600;">Status:</span>
                <select id="pro-plans-status-filter" onchange="filterProPlans()" style="padding:6px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:12px; font-weight:600; cursor:pointer;">
                  <option value="ALL">All Statuses</option>
                  <option value="PUBLISHED">Published Only</option>
                  <option value="DRAFT">Drafts Only</option>
                  <option value="ARCHIVED">Archived Only</option>
                </select>
              </div>
            </div>
          </div>

          <!-- Error State Banner -->
          <div id="pro-plans-error-banner" style="display:none; margin-bottom:16px; padding:14px 18px; border-radius:10px; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); color:#EF4444;">
            <div style="display:flex; justify-content:space-between; align-items:center; gap:12px;">
              <div style="display:flex; align-items:center; gap:8px;">
                <i data-feather="alert-circle" style="width:18px; height:18px; flex-shrink:0;"></i>
                <span id="pro-plans-error-text" style="font-weight:600; font-size:13px;">Failed to load plans</span>
              </div>
              <button class="btn-secondary" onclick="loadProPlans()" style="border-color:#EF4444; color:#EF4444; font-size:12px; padding:4px 12px;">Retry</button>
            </div>
          </div>

          <!-- Plans Table Container -->
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:10px; overflow:hidden;">
            <div class="table-responsive" style="overflow-x:auto;">
              <table class="data-table" style="width:100%; margin-bottom:0;">
                <thead>
                  <tr>
                    <th>Plan / Code</th>
                    <th>Duration</th>
                    <th>Price (INR)</th>
                    <th>Benefits</th>
                    <th>Display Order</th>
                    <th>Status</th>
                    <th style="text-align:right;">Actions</th>
                  </tr>
                </thead>
                <tbody id="pro-plans-table-body">
                  <tr><td colspan="7" style="text-align:center; padding:32px; color:var(--text-muted);">Loading Pro Plans...</td></tr>
                </tbody>
              </table>
            </div>

            <!-- Empty State -->
            <div id="pro-plans-empty-state" style="display:none; text-align:center; padding:48px 16px; color:var(--text-muted);">
              <div style="font-size:32px; margin-bottom:8px;">📦</div>
              <div style="font-weight:600; margin-bottom:4px; color:var(--text-main);">No Pro Plans Found</div>
              <div style="font-size:12px; margin-bottom:16px;">Create your first subscription tier to publish it to the mobile app.</div>
              <button class="btn-primary" onclick="openCreatePlanModal()" style="font-size:12px; padding:6px 14px;">+ Create Plan</button>
            </div>
          </div>
        </div>

        <!-- CREATE & EDIT PRO PLAN MODAL (WITH LIVE MOBILE PREVIEW) -->
        <div id="modal-pro-plan" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); z-index:10000; align-items:center; justify-content:center; padding:16px;">
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:16px; width:100%; max-width:1120px; max-height:92vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:0 20px 40px rgba(0,0,0,0.3);">
            <!-- Modal Header -->
            <div style="padding:16px 24px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; background:var(--bg-hover);">
              <div>
                <div style="display:flex; align-items:center; gap:10px;">
                  <span id="modal-plan-heading" style="font-weight:700; font-size:17px; color:var(--text-main);">Create Pro Plan</span>
                  <span id="modal-plan-status-pill" style="font-size:11px; padding:2px 8px; border-radius:12px; background:rgba(100,116,139,0.15); color:var(--text-muted); font-weight:700;">DRAFT</span>
                </div>
                <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">
                  Configure tier details, pricing in INR, and ordered benefits with real-time mobile app preview.
                </div>
              </div>
              <button type="button" onclick="closePlanModal()" style="background:none; border:none; font-size:24px; color:var(--text-muted); cursor:pointer; line-height:1;">&times;</button>
            </div>

            <!-- Modal Content (2-Column: Left Form, Right Mobile Preview) -->
            <div style="display:flex; flex:1; overflow-y:auto; max-height:calc(92vh - 130px);">
              <!-- LEFT COLUMN: Form -->
              <div style="flex:1.2; padding:24px; border-right:1px solid var(--border-color); overflow-y:auto;">
                <!-- Validation Error Box -->
                <div id="modal-plan-validation-error" style="display:none; margin-bottom:16px; padding:12px 16px; border-radius:8px; background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); color:#EF4444; font-size:12px; font-weight:600;">
                  <!-- Error message inserted dynamically -->
                </div>

                <form id="pro-plan-form" onsubmit="event.preventDefault();" style="display:flex; flex-direction:column; gap:16px;">
                  <input type="hidden" id="plan-form-id" value="" />

                  <!-- Row: Plan Name & Unique Code -->
                  <div style="display:grid; grid-template-columns: 1fr 1fr; gap:14px;">
                    <div>
                      <label style="display:block; font-size:12px; font-weight:600; color:var(--text-main); margin-bottom:6px;">
                        Plan Name <span style="color:#EF4444;">*</span>
                      </label>
                      <input
                        type="text"
                        id="plan-form-name"
                        placeholder="e.g. Monthly Pro, Annual Access"
                        oninput="onPlanNameInput(this.value); updateMobilePreview();"
                        style="width:100%; padding:8px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px;"
                      />
                    </div>
                    <div>
                      <label style="display:block; font-size:12px; font-weight:600; color:var(--text-main); margin-bottom:6px;">
                        Plan Code (Slug) <span style="color:#EF4444;">*</span>
                      </label>
                      <input
                        type="text"
                        id="plan-form-code"
                        placeholder="e.g. pro_monthly, pro_annual"
                        oninput="updateMobilePreview()"
                        style="width:100%; padding:8px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px; font-family:monospace;"
                      />
                    </div>
                  </div>

                  <!-- Row: Duration Label & Duration Days -->
                  <div style="display:grid; grid-template-columns: 1fr 1fr; gap:14px;">
                    <div>
                      <label style="display:block; font-size:12px; font-weight:600; color:var(--text-main); margin-bottom:6px;">
                        Duration Label <span style="color:#EF4444;">*</span>
                      </label>
                      <input
                        type="text"
                        id="plan-form-duration"
                        placeholder="e.g. Monthly, Annual, 3 Months"
                        oninput="updateMobilePreview()"
                        style="width:100%; padding:8px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px;"
                      />
                    </div>
                    <div>
                      <label style="display:block; font-size:12px; font-weight:600; color:var(--text-main); margin-bottom:6px;">
                        Duration (Days) <span style="color:var(--text-muted); font-size:11px;">(optional)</span>
                      </label>
                      <input
                        type="number"
                        id="plan-form-duration-days"
                        placeholder="e.g. 30, 365"
                        min="1"
                        style="width:100%; padding:8px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px;"
                      />
                    </div>
                  </div>

                  <!-- Row: Price in INR & Optional Comparison Price -->
                  <div style="display:grid; grid-template-columns: 1fr 1fr; gap:14px;">
                    <div>
                      <label style="display:block; font-size:12px; font-weight:600; color:var(--text-main); margin-bottom:6px;">
                        Price in INR (₹) <span style="color:#EF4444;">*</span>
                      </label>
                      <div style="position:relative;">
                        <span style="position:absolute; left:12px; top:50%; transform:translateY(-50%); font-weight:700; color:var(--text-muted);">₹</span>
                        <input
                          type="number"
                          id="plan-form-price"
                          placeholder="499"
                          min="0"
                          step="0.01"
                          oninput="updateMobilePreview()"
                          style="width:100%; padding:8px 12px 8px 28px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px;"
                        />
                      </div>
                    </div>
                    <div>
                      <label style="display:block; font-size:12px; font-weight:600; color:var(--text-main); margin-bottom:6px;">
                        Comparison Price in INR (₹) <span style="color:var(--text-muted); font-size:11px;">(strikethrough savings)</span>
                      </label>
                      <div style="position:relative;">
                        <span style="position:absolute; left:12px; top:50%; transform:translateY(-50%); font-weight:700; color:var(--text-muted);">₹</span>
                        <input
                          type="number"
                          id="plan-form-comparison-price"
                          placeholder="699"
                          min="0"
                          step="0.01"
                          oninput="updateMobilePreview()"
                          style="width:100%; padding:8px 12px 8px 28px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px;"
                        />
                      </div>
                    </div>
                  </div>

                  <!-- Row: Display Order, Badge & Popular Toggle -->
                  <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:14px; align-items:flex-end;">
                    <div>
                      <label style="display:block; font-size:12px; font-weight:600; color:var(--text-main); margin-bottom:6px;">
                        Display Order
                      </label>
                      <input
                        type="number"
                        id="plan-form-display-order"
                        value="1"
                        min="0"
                        style="width:100%; padding:8px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px;"
                      />
                    </div>
                    <div>
                      <label style="display:block; font-size:12px; font-weight:600; color:var(--text-main); margin-bottom:6px;">
                        Badge Text <span style="color:var(--text-muted); font-size:11px;">(optional)</span>
                      </label>
                      <input
                        type="text"
                        id="plan-form-badge"
                        placeholder="e.g. Save 33%, Most Popular"
                        oninput="updateMobilePreview()"
                        style="width:100%; padding:8px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px;"
                      />
                    </div>
                    <div style="padding-bottom:8px;">
                      <label style="display:flex; align-items:center; gap:8px; cursor:pointer; font-size:12px; font-weight:600; color:var(--text-main);">
                        <input type="checkbox" id="plan-form-is-popular" onchange="updateMobilePreview()" style="cursor:pointer; width:16px; height:16px;" />
                        <span>Featured / Popular</span>
                      </label>
                    </div>
                  </div>

                  <!-- Plan Description -->
                  <div>
                    <label style="display:block; font-size:12px; font-weight:600; color:var(--text-main); margin-bottom:6px;">
                      Plan Description
                    </label>
                    <textarea
                      id="plan-form-description"
                      rows="2"
                      placeholder="Concise value proposition displayed on the mobile Pro Details page..."
                      oninput="updateMobilePreview()"
                      style="width:100%; padding:8px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px; resize:vertical;"
                    ></textarea>
                  </div>

                  <!-- ORDERED BENEFITS BUILDER -->
                  <div style="margin-top:6px; border-top:1px solid var(--border-color); padding-top:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                      <div>
                        <div style="font-weight:700; font-size:14px; color:var(--text-main);">Ordered Benefit Descriptions</div>
                        <div style="font-size:11px; color:var(--text-muted);">Displayed sequentially in the mobile app. Use arrows to reorder.</div>
                      </div>
                      <button type="button" class="btn-secondary" onclick="addBenefitRow()" style="font-size:11px; padding:4px 10px; display:inline-flex; align-items:center; gap:4px;">
                        <i data-feather="plus"></i> Add Benefit
                      </button>
                    </div>

                    <div id="modal-plan-benefits-container" style="display:flex; flex-direction:column; gap:8px;">
                      <!-- Populated dynamically via JS -->
                    </div>
                  </div>
                </form>
              </div>

              <!-- RIGHT COLUMN: Live Mobile App Preview -->
              <div style="flex:1; background:var(--bg-hover); padding:24px; display:flex; flex-direction:column; align-items:center; justify-content:flex-start; overflow-y:auto;">
                <div style="width:100%; max-width:340px; display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
                  <span style="font-size:12px; font-weight:700; color:var(--text-muted); letter-spacing:0.5px;">MOBILE APP PREVIEW</span>
                  <button type="button" onclick="togglePreviewTheme()" style="background:none; border:1px solid var(--border-color); padding:3px 8px; border-radius:6px; font-size:11px; color:var(--text-muted); cursor:pointer; display:inline-flex; align-items:center; gap:4px;">
                    <i data-feather="moon" style="width:12px; height:12px;"></i> Theme
                  </button>
                </div>

                <!-- Phone Frame Mockup -->
                <div id="mobile-preview-frame" style="width:100%; max-width:340px; border-radius:24px; border:2px solid var(--border-color); background:#090D16; color:#F8FAFC; padding:16px; box-shadow:0 12px 30px rgba(0,0,0,0.25); font-family:'Google Sans Flex', -apple-system, sans-serif;">
                  <!-- Phone Screen Top Bar -->
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; padding:0 4px;">
                    <div style="display:flex; align-items:center; gap:6px;">
                      <i data-feather="chevron-left" style="width:16px; height:16px; color:#94A3B8;"></i>
                      <span style="font-size:10px; font-weight:700; color:#94A3B8; letter-spacing:0.8px;">SETTINGS</span>
                    </div>
                    <span style="font-size:12px; font-weight:700; color:#F8FAFC;">IPOVault Pro</span>
                    <div style="width:16px;"></div>
                  </div>

                  <!-- Account Status Card -->
                  <div style="background:#0F172A; border:1px solid #1E293B; border-radius:12px; padding:12px; margin-bottom:14px; display:flex; align-items:center; justify-content:space-between;">
                    <div style="display:flex; align-items:center; gap:8px;">
                      <div style="width:28px; height:28px; border-radius:6px; background:rgba(255,255,255,0.08); display:flex; align-items:center; justify-content:center;">
                        <i data-feather="award" style="width:14px; height:14px; color:#F8FAFC;"></i>
                      </div>
                      <div>
                        <div style="font-size:11px; font-weight:700; color:#F8FAFC;">Standard Tier</div>
                        <div style="font-size:9px; color:#94A3B8;">Account details</div>
                      </div>
                    </div>
                    <span style="font-size:9px; font-weight:700; padding:2px 6px; border-radius:4px; background:#10B981; color:#fff;">PRO ACTIVE</span>
                  </div>

                  <!-- Dynamic Plan Card Preview -->
                  <div id="preview-plan-card" style="background:#0F172A; border:1.5px solid #4F46E5; border-radius:14px; padding:16px; margin-bottom:14px; position:relative; overflow:hidden;">
                    <!-- Badge -->
                    <div id="preview-badge-container" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                      <span id="preview-plan-badge" style="font-size:10px; font-weight:700; padding:2px 8px; border-radius:10px; background:rgba(99,102,241,0.2); color:#818CF8; border:1px solid rgba(99,102,241,0.4);">
                        FEATURED
                      </span>
                      <span id="preview-plan-duration-pill" style="font-size:9px; font-weight:600; color:#94A3B8; text-transform:uppercase;">
                        MONTHLY
                      </span>
                    </div>

                    <div id="preview-plan-title" style="font-size:15px; font-weight:700; color:#F8FAFC; margin-bottom:4px;">
                      Monthly Pro
                    </div>
                    <div id="preview-plan-desc" style="font-size:11px; color:#94A3B8; line-height:1.4; margin-bottom:12px;">
                      Complete IPO tracking and multi-account recording
                    </div>

                    <!-- Price Row -->
                    <div style="display:flex; align-items:baseline; gap:8px; margin-bottom:14px;">
                      <span id="preview-plan-price" style="font-size:22px; font-weight:800; color:#F8FAFC;">₹499</span>
                      <span id="preview-plan-strikethrough" style="font-size:13px; color:#64748B; text-decoration:line-through;">₹699</span>
                      <span id="preview-plan-duration-sub" style="font-size:11px; color:#94A3B8;">/ month</span>
                    </div>

                    <!-- Included Benefits List -->
                    <div style="font-size:9px; font-weight:700; color:#818CF8; letter-spacing:0.8px; margin-bottom:8px;">INCLUDED IN PRO</div>
                    <div id="preview-benefits-list" style="display:flex; flex-direction:column; gap:8px; margin-bottom:12px;">
                      <!-- Populated live via JS -->
                    </div>
                  </div>

                  <!-- Informational Purchase Notice -->
                  <div style="background:rgba(255,255,255,0.04); border:1px solid #1E293B; border-radius:10px; padding:10px; margin-bottom:10px; text-align:center;">
                    <div style="font-size:10px; color:#94A3B8; line-height:1.4;">
                      ℹ️ In-app plan purchases are currently not active. Contact support or check back soon for availability.
                    </div>
                  </div>

                  <!-- Disclaimer Card -->
                  <div style="background:rgba(255,255,255,0.02); border:1px solid #1E293B; border-radius:10px; padding:10px;">
                    <div style="font-size:9px; font-weight:600; color:#94A3B8; margin-bottom:3px;">Important Notice &amp; Disclaimer</div>
                    <div style="font-size:8px; color:#64748B; line-height:1.3;">
                      IPOVault helps users record, organize, and manage IPO applications locally. It does not place bids on any stock exchange or guarantee IPO allotment.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Modal Footer -->
            <div style="padding:14px 24px; border-top:1px solid var(--border-color); background:var(--bg-hover); display:flex; justify-content:space-between; align-items:center;">
              <button type="button" class="btn-secondary" onclick="closePlanModal()">Cancel</button>
              <div style="display:flex; align-items:center; gap:10px;">
                <button type="button" id="btn-save-plan-draft" class="btn-secondary" onclick="savePlanSubmit('DRAFT')" style="font-weight:600;">
                  Save as Draft
                </button>
                <button type="button" id="btn-save-plan-publish" class="btn-primary" onclick="savePlanSubmit('PUBLISHED')" style="background:#10B981; border:none; padding:8px 18px; border-radius:8px; color:#fff; font-weight:700; cursor:pointer;">
                  Publish Plan to App
                </button>
              </div>
            </div>
          </div>
        </div>


        <!-- ADD-ONLY & AUTHORITATIVE OVERWRITE JSON IMPORT PREVIEW & COMMIT MODAL -->
        <div id="json-import-modal-overlay" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); z-index:10000; align-items:center; justify-content:center; padding:20px;">
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:14px; width:100%; max-width:960px; max-height:88vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:var(--shadow-card);">
            <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; background:var(--bg-hover);">
              <div>
                <div style="font-weight:700; font-size:16px; color:var(--text-main); display:flex; align-items:center; gap:8px;">
                  <span>Master JSON Import Preview</span>
                  <span id="json-mode-badge" style="font-size:11px; padding:2px 8px; border-radius:12px; background:rgba(16,185,129,0.15); color:#10B981; font-weight:600;">Fill Missing Data Mode</span>
                </div>
                <div id="json-mode-desc" style="font-size:12px; color:var(--text-muted); margin-top:3px;">
                  Default non-destructive mode: Only empty or missing fields will be populated. Existing values (including <strong>0</strong> and <strong>false</strong>) are strictly preserved and never overwritten.
                </div>
              </div>
              <div style="display:flex; align-items:center; gap:12px;">
                <!-- Mode Toggle Segmented Control -->
                <div style="display:inline-flex; background:var(--bg-surface); border:1px solid var(--border-color); border-radius:8px; padding:2px;">
                  <button id="btn-mode-fill" type="button" onclick="setJsonImportMode(false)" style="padding:4px 12px; font-size:12px; font-weight:600; border-radius:6px; border:none; cursor:pointer; background:#10B981; color:#fff;">Fill Missing Only</button>
                  <button id="btn-mode-overwrite" type="button" onclick="setJsonImportMode(true)" style="padding:4px 12px; font-size:12px; font-weight:600; border-radius:6px; border:none; cursor:pointer; background:transparent; color:var(--text-muted);">Authoritative Overwrite</button>
                </div>
                <button onclick="closeJsonImportModal()" style="background:none; border:none; font-size:22px; color:var(--text-muted); cursor:pointer; line-height:1;">&times;</button>
              </div>
            </div>

            <!-- Summary Metrics -->
            <div style="padding:14px 20px; border-bottom:1px solid var(--border-color); background:var(--bg-surface);">
              <div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap:10px;">
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Total Records</div>
                  <div class="stat-value" id="json-preview-total" style="font-size:18px;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Matched IPOs</div>
                  <div class="stat-value" id="json-preview-matched" style="font-size:18px; color:#10B981;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Fields to Fill</div>
                  <div class="stat-value" id="json-preview-fields-count" style="font-size:18px; color:#3B82F6;">0</div>
                </div>
                <div class="stat-card" id="json-stat-card-overwrites" style="padding:10px;">
                  <div class="stat-title">Overwrites</div>
                  <div class="stat-value" id="json-preview-overwrites-count" style="font-size:18px; color:#EC4899;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Conflicts</div>
                  <div class="stat-value" id="json-preview-conflicts-count" style="font-size:18px; color:#F59E0B;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Unmatched</div>
                  <div class="stat-value" id="json-preview-unmatched" style="font-size:18px; color:#F59E0B;">0</div>
                </div>
              </div>
            </div>

            <!-- Global Field Selection Toolbar -->
            <div id="json-preview-selection-toolbar" style="display:none; padding:8px 20px; background:var(--bg-hover); border-bottom:1px solid var(--border-color); align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
              <div style="font-size:12px; color:var(--text-main); display:flex; align-items:center; gap:8px;">
                <span>Selected Fields to Fill: <strong id="json-preview-selected-fields-count" style="color:#10B981;">0</strong> / <strong id="json-preview-total-fields-count">0</strong></span>
              </div>
              <div style="display:flex; align-items:center; gap:8px;">
                <button type="button" onclick="toggleAllJsonFields(true)" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-main); padding:3px 10px; border-radius:6px; font-size:11px; font-weight:600; cursor:pointer;">Select All</button>
                <button type="button" onclick="toggleAllJsonFields(false)" style="background:var(--bg-surface); border:1px solid var(--border-color); color:var(--text-muted); padding:3px 10px; border-radius:6px; font-size:11px; font-weight:600; cursor:pointer;">Deselect All</button>
              </div>
            </div>

            <!-- Preview List Body -->
            <div id="json-preview-list" style="padding:16px 20px; overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:12px; max-height:calc(88vh - 210px);">
              <!-- Populated dynamically via JS -->
            </div>

            <!-- Modal Footer Actions -->
            <div style="padding:14px 20px; border-top:1px solid var(--border-color); background:var(--bg-hover); display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
              <div style="display:flex; align-items:center; gap:12px;">
                <button class="btn-secondary" onclick="closeJsonImportModal()">Cancel</button>
                <label id="json-overwrite-confirm-container" style="display:none; align-items:center; gap:8px; font-size:12px; color:#EF4444; font-weight:600; cursor:pointer;">
                  <input type="checkbox" id="json-overwrite-confirm-checkbox" onchange="handleOverwriteCheckboxChange(this)" style="cursor:pointer;" />
                  <span>I confirm and authorize overwriting existing values with incoming non-null JSON data</span>
                </label>
              </div>
              <button class="btn-primary" id="btn-confirm-json-import" onclick="commitAddOnlyJsonImport()" style="display:flex; align-items:center; gap:8px;">
                <span id="btn-confirm-json-text">Confirm & Apply Import</span>
              </button>
            </div>
          </div>
        </div>

        <!-- BULK JSON IMPORT CONSOLIDATED RESULTS MODAL -->
        <div id="bulk-json-import-modal-overlay" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); z-index:10000; align-items:center; justify-content:center; padding:20px;">
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:14px; width:100%; max-width:960px; max-height:88vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:var(--shadow-card);">
            <!-- Modal Header -->
            <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; background:var(--bg-hover);">
              <div>
                <div style="font-weight:700; font-size:16px; color:var(--text-main); display:flex; align-items:center; gap:8px;">
                  <span>Bulk JSON Import Results</span>
                  <span style="font-size:11px; padding:2px 8px; border-radius:12px; background:rgba(16,185,129,0.15); color:#10B981; font-weight:600;">Add-Only Protected</span>
                </div>
                <div style="font-size:12px; color:var(--text-muted); margin-top:3px;">
                  Consolidated import summary across selected JSON files. Existing non-empty values are strictly preserved and never overwritten.
                </div>
              </div>
              <button onclick="closeBulkJsonImportModal()" style="background:none; border:none; font-size:22px; color:var(--text-muted); cursor:pointer; line-height:1;">&times;</button>
            </div>

            <!-- Summary Metrics Cards -->
            <div style="padding:14px 20px; border-bottom:1px solid var(--border-color); background:var(--bg-surface);">
              <div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(115px, 1fr)); gap:10px;">
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Total Files</div>
                  <div class="stat-value" id="bulk-stat-files" style="font-size:18px;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Total Records</div>
                  <div class="stat-value" id="bulk-stat-records" style="font-size:18px;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Updated</div>
                  <div class="stat-value" id="bulk-stat-updated" style="font-size:18px; color:#10B981;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Skipped (Unmatched)</div>
                  <div class="stat-value" id="bulk-stat-unmatched" style="font-size:18px; color:#F59E0B;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Skipped (Ambiguous)</div>
                  <div class="stat-value" id="bulk-stat-ambiguous" style="font-size:18px; color:#EF4444;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Failed</div>
                  <div class="stat-value" id="bulk-stat-failed" style="font-size:18px; color:#DC2626;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Fields Filled</div>
                  <div class="stat-value" id="bulk-stat-filled" style="font-size:18px; color:#3B82F6;">0</div>
                </div>
              </div>
            </div>

            <!-- Per-IPO Results Body -->
            <div id="bulk-import-results-list" style="padding:16px 20px; overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:12px; max-height:calc(88vh - 210px);">
              <!-- Populated dynamically via JS -->
            </div>

            <!-- Modal Footer -->
            <div style="padding:14px 20px; border-top:1px solid var(--border-color); background:var(--bg-hover); display:flex; justify-content:flex-end; align-items:center;">
              <button class="btn-primary" onclick="closeBulkJsonImportModal()">Done</button>
            </div>
          </div>
        </div>

        <!-- IPOGURU PROVENANCE BACKFILL PREVIEW & APPLY MODAL -->
        <div id="provenance-backfill-modal-overlay" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); z-index:10000; align-items:center; justify-content:center; padding:20px;">
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:14px; width:100%; max-width:960px; max-height:88vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:var(--shadow-card);">
            <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; background:var(--bg-hover);">
              <div>
                <div style="font-weight:700; font-size:16px; color:var(--text-main); display:flex; align-items:center; gap:8px;">
                  <span id="prov-modal-title">Backfill IPOGuru Provenance (Preview)</span>
                  <span style="font-size:11px; padding:2px 8px; border-radius:12px; background:rgba(245,158,11,0.15); color:#D97706; font-weight:600;">Additive & Non-Destructive</span>
                </div>
                <div style="font-size:12px; color:var(--text-muted); margin-top:3px;" id="prov-modal-subtitle">
                  Preserves existing Manual, Official & AI provenance records. Only adds IPOGuru provenance where missing for verified fields.
                </div>
              </div>
              <button onclick="closeBackfillProvenanceModal()" style="background:none; border:none; font-size:22px; color:var(--text-muted); cursor:pointer; line-height:1;">&times;</button>
            </div>

            <!-- Summary Metrics Cards -->
            <div style="padding:14px 20px; border-bottom:1px solid var(--border-color); background:var(--bg-surface);">
              <div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(105px, 1fr)); gap:8px;">
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title" id="prov-stat-title-scanned">Evaluated</div>
                  <div class="stat-value" id="prov-stat-evaluated" style="font-size:18px;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">To Add (IPOGuru)</div>
                  <div class="stat-value" id="prov-stat-added" style="font-size:18px; color:#10B981;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Manual Preserved</div>
                  <div class="stat-value" id="prov-stat-admin" style="font-size:18px; color:#EA580C;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Official Preserved</div>
                  <div class="stat-value" id="prov-stat-official" style="font-size:18px; color:#9333EA;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">AI Preserved</div>
                  <div class="stat-value" id="prov-stat-ai" style="font-size:18px; color:#2563EB;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Already IPOGuru</div>
                  <div class="stat-value" id="prov-stat-ipoguru" style="font-size:18px; color:#16A34A;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;">
                  <div class="stat-title">Skipped</div>
                  <div class="stat-value" id="prov-stat-skipped" style="font-size:18px; color:#64748B;">0</div>
                </div>
                <div class="stat-card" style="padding:10px;" id="prov-stat-card-errors">
                  <div class="stat-title">Errors</div>
                  <div class="stat-value" id="prov-stat-errors" style="font-size:18px; color:#EF4444;">0</div>
                </div>
              </div>
            </div>

            <!-- Preview List / Table Body -->
            <div id="prov-preview-body" style="padding:16px 20px; overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:12px; max-height:calc(88vh - 210px);">
              <!-- Populated dynamically via JS -->
            </div>

            <!-- Modal Footer Actions -->
            <div style="padding:14px 20px; border-top:1px solid var(--border-color); background:var(--bg-hover); display:flex; justify-content:space-between; align-items:center;">
              <button class="btn-secondary" onclick="closeBackfillProvenanceModal()">Cancel</button>
              <button class="btn-primary" id="btn-confirm-prov-apply" onclick="commitProvenanceBackfill()" style="display:flex; align-items:center; gap:8px; background-color:#F59E0B; border-color:#D97706; color:#FFFFFF;">
                <span id="btn-confirm-prov-text">Confirm & Apply Backfill</span>
              </button>
            </div>
          </div>
        </div>

        <!-- AI Research & Update Result Modal -->
        <div id="ai-enrichment-modal-overlay" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); z-index:10000; align-items:center; justify-content:center; padding:20px;">
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:14px; width:100%; max-width:960px; max-height:88vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:var(--shadow-card);">
            <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; background:var(--bg-hover);">
              <div>
                <div style="font-weight:700; font-size:16px; color:var(--text-main); display:flex; align-items:center; gap:8px;">
                  <span id="ai-enrich-modal-title">AI Research & Update (Reconciliation Report)</span>
                  <span id="ai-enrich-status-badge" style="font-size:11px; padding:2px 8px; border-radius:12px; font-weight:600;"></span>
                </div>
                <div style="font-size:12px; color:var(--text-muted); margin-top:3px;" id="ai-enrich-modal-subtitle">
                  Live research & reconciliation prioritizing official SEBI, NSE, BSE, & Registrar records. Protected manual entries are never overwritten.
                </div>
              </div>
              <button onclick="closeAiEnrichmentModal()" style="background:none; border:none; font-size:22px; color:var(--text-muted); cursor:pointer; line-height:1;">&times;</button>
            </div>

            <!-- Content Body -->
            <div id="ai-enrich-modal-body" style="padding:20px; overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:16px;">
              <!-- Populated dynamically via JS -->
            </div>

            <!-- Footer Actions -->
            <div style="padding:14px 20px; border-top:1px solid var(--border-color); background:var(--bg-hover); display:flex; justify-content:flex-end; align-items:center; gap:10px;">
              <button class="btn-primary" onclick="closeAiEnrichmentModal()" style="background:#4F46E5; border-color:#4338CA; color:#FFFFFF; padding:8px 20px; font-weight:600; border-radius:8px;">Done</button>
            </div>
          </div>
        </div>

        <!-- USER ENTITLEMENT GRANT / REVOKE CONFIRMATION MODAL -->
        <div id="user-entitlement-confirm-modal" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); z-index:10000; align-items:center; justify-content:center; padding:20px;">
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:14px; width:100%; max-width:540px; display:flex; flex-direction:column; overflow:hidden; box-shadow:var(--shadow-card);">
            <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; background:var(--bg-hover);">
              <div style="display:flex; align-items:center; gap:10px;">
                <div id="entitlement-modal-icon-badge" style="width:36px; height:36px; border-radius:10px; display:flex; align-items:center; justify-content:center; background:rgba(16,185,129,0.15); color:#10B981;">
                  <i id="entitlement-modal-icon" data-feather="star"></i>
                </div>
                <div>
                  <div id="entitlement-modal-title" style="font-weight:700; font-size:16px; color:var(--text-main);">Confirm Entitlement Change</div>
                  <div style="font-size:11px; color:var(--text-muted);">Server-side authorization and persistent audit logging</div>
                </div>
              </div>
              <button onclick="closeEntitlementModal()" style="background:none; border:none; font-size:22px; color:var(--text-muted); cursor:pointer; line-height:1;">&times;</button>
            </div>

            <div style="padding:20px; display:flex; flex-direction:column; gap:14px;">
              <div style="padding:12px 14px; background:var(--bg-main); border:1px solid var(--border-color); border-radius:8px;">
                <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase; font-weight:700; letter-spacing:0.5px; margin-bottom:4px;">Target User</div>
                <div id="entitlement-modal-user-display" style="font-size:14px; font-weight:700; color:var(--text-main); word-break:break-all;">user@ipovault.in</div>
                <div id="entitlement-modal-uid-display" style="font-size:11px; font-family:monospace; color:var(--text-muted); margin-top:2px;">UID: &mdash;</div>
              </div>

              <div id="entitlement-modal-alert-box" style="padding:12px 14px; border-radius:8px; font-size:13px; line-height:1.5;">
                <!-- Filled dynamically with grant or revoke explanation -->
              </div>

              <div>
                <label style="display:block; font-size:12px; font-weight:600; color:var(--text-muted); margin-bottom:6px;">Reason / Notes for Audit Log (Optional):</label>
                <input
                  type="text"
                  id="entitlement-modal-reason-input"
                  placeholder="e.g., Annual subscriber upgrade, promotion ended, customer support request"
                  style="width:100%; padding:9px 12px; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-main); color:var(--text-main); font-size:13px; outline:none;"
                />
              </div>
            </div>

            <div style="padding:14px 20px; border-top:1px solid var(--border-color); background:var(--bg-hover); display:flex; justify-content:flex-end; align-items:center; gap:10px;">
              <button class="btn-secondary" onclick="closeEntitlementModal()">Cancel</button>
              <button id="entitlement-modal-confirm-btn" class="btn-primary" onclick="executeEntitlementChange()" style="padding:8px 18px; font-weight:700;">
                <span id="entitlement-modal-confirm-text">Confirm &amp; Apply</span>
              </button>
            </div>
          </div>
        </div>

        <!-- USER DETAILS & ENTITLEMENT AUDIT LOG MODAL -->
        <div id="user-details-modal" style="display:none; position:fixed; inset:0; background:rgba(15,23,42,0.75); backdrop-filter:blur(6px); z-index:10000; align-items:center; justify-content:center; padding:20px;">
          <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:14px; width:100%; max-width:800px; max-height:85vh; display:flex; flex-direction:column; overflow:hidden; box-shadow:var(--shadow-card);">
            <div style="padding:16px 20px; border-bottom:1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center; background:var(--bg-hover);">
              <div>
                <div style="font-weight:700; font-size:16px; color:var(--text-main); display:flex; align-items:center; gap:8px;">
                  <span>User Details &amp; Access Lineage</span>
                  <span id="user-details-tier-badge" style="font-size:11px; padding:2px 8px; border-radius:12px; font-weight:700;"></span>
                </div>
                <div style="font-size:12px; color:var(--text-muted); margin-top:3px;">
                  Complete profile view, entitlement history, and immutable audit logs.
                </div>
              </div>
              <button onclick="closeUserDetailsModal()" style="background:none; border:none; font-size:22px; color:var(--text-muted); cursor:pointer; line-height:1;">&times;</button>
            </div>

            <div style="padding:20px; overflow-y:auto; flex:1; display:flex; flex-direction:column; gap:16px;">
              <!-- User Profile Header Grid -->
              <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:12px; background:var(--bg-hover); padding:14px; border-radius:10px; border:1px solid var(--border-color);">
                <div>
                  <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase; font-weight:700;">Name / Display Name</div>
                  <div id="ud-name" style="font-size:13px; font-weight:600; color:var(--text-main); margin-top:2px;">&mdash;</div>
                </div>
                <div>
                  <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase; font-weight:700;">Email Address</div>
                  <div id="ud-email" style="font-size:13px; font-weight:600; color:var(--text-main); margin-top:2px; word-break:break-all;">&mdash;</div>
                </div>
                <div>
                  <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase; font-weight:700;">Registered Date</div>
                  <div id="ud-created-at" style="font-size:13px; font-weight:600; color:var(--text-main); margin-top:2px;">&mdash;</div>
                </div>
                <div>
                  <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase; font-weight:700;">Last Sign-In</div>
                  <div id="ud-last-sign-in" style="font-size:13px; font-weight:600; color:var(--text-main); margin-top:2px;">&mdash;</div>
                </div>
                <div style="grid-column: 1 / -1;">
                  <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase; font-weight:700;">Canonical User ID (UID)</div>
                  <div id="ud-uid" style="font-size:12px; font-family:monospace; color:var(--text-main); margin-top:2px; word-break:break-all;">&mdash;</div>
                </div>
              </div>

              <!-- Entitlement Metadata -->
              <div style="background:var(--bg-surface); border:1px solid var(--border-color); border-radius:10px; padding:14px;">
                <div style="font-weight:700; font-size:13px; color:var(--text-main); margin-bottom:8px;">Current Entitlement Status</div>
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:10px;">
                  <div>
                    <div style="font-size:11px; color:var(--text-muted);">Access Tier:</div>
                    <div id="ud-tier-desc" style="font-size:13px; font-weight:700;">&mdash;</div>
                  </div>
                  <div>
                    <div style="font-size:11px; color:var(--text-muted);">Granted By:</div>
                    <div id="ud-granted-by" style="font-size:13px; font-weight:600; color:var(--text-main);">&mdash;</div>
                  </div>
                  <div>
                    <div style="font-size:11px; color:var(--text-muted);">Granted Date:</div>
                    <div id="ud-granted-at" style="font-size:13px; font-weight:600; color:var(--text-main);">&mdash;</div>
                  </div>
                  <div>
                    <div style="font-size:11px; color:var(--text-muted);">Revoked Date:</div>
                    <div id="ud-revoked-at" style="font-size:13px; font-weight:600; color:var(--text-main);">&mdash;</div>
                  </div>
                </div>
                <div id="ud-notes-box" style="margin-top:10px; font-size:12px; color:var(--text-muted); padding:8px 10px; background:var(--bg-main); border-radius:6px; display:none;">
                  <strong>Notes:</strong> <span id="ud-notes-text"></span>
                </div>
              </div>

              <!-- Audit Log History -->
              <div>
                <div style="font-weight:700; font-size:14px; color:var(--text-main); margin-bottom:8px;">Entitlement Audit History</div>
                <div style="border:1px solid var(--border-color); border-radius:8px; overflow:hidden;">
                  <table class="data-table" style="width:100%; margin-bottom:0; font-size:12px;">
                    <thead>
                      <tr>
                        <th>Date &amp; Time</th>
                        <th>Transition</th>
                        <th>Changed By</th>
                        <th>Reason / Notes</th>
                        <th>IP Address</th>
                      </tr>
                    </thead>
                    <tbody id="ud-audit-table-body">
                      <tr><td colspan="5" style="text-align:center; padding:16px; color:var(--text-muted);">No entitlement changes recorded yet.</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div style="padding:14px 20px; border-top:1px solid var(--border-color); background:var(--bg-hover); display:flex; justify-content:flex-end;">
              <button class="btn-secondary" onclick="closeUserDetailsModal()">Close</button>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>

  <script>
    const API_BASE = '/api/v1/console/api';
    let currentTab = 'dashboard';
    let currentIpoData = null;
    let isAuthenticated = false;
    let consoleToken = '';
    try {
      consoleToken = localStorage.getItem('ipovault_console_token') || '';
    } catch (e) {}

    // Intercept 401 Unauthorized globally and inject authorization header for console API requests
    const originalFetch = window.fetch;
    window.fetch = async function(...args) {
      let [resource, config] = args;
      config = config ? Object.assign({}, config) : {};
      const headers = new Headers(config.headers || {});
      if (consoleToken && !headers.has('Authorization')) {
        headers.set('Authorization', 'Bearer ' + consoleToken);
      }
      config.headers = headers;
      if (!config.credentials) {
        config.credentials = 'include';
      }

      const res = await originalFetch.call(this, resource, config);
      if (
        res.status === 401 &&
        typeof resource === 'string' &&
        resource.includes('/api/') &&
        !resource.endsWith('/login') &&
        !resource.endsWith('/session')
      ) {
        try { localStorage.removeItem('ipovault_console_token'); } catch (e) {}
        consoleToken = '';
        showLoginModal('Session expired or unauthorized. Please sign in again.');
      }
      return res;
    };

    function showLoginModal(errorMsg = '') {
      isAuthenticated = false;
      const overlay = document.getElementById('login-overlay');
      if (overlay) overlay.classList.remove('hidden');
      const errEl = document.getElementById('login-error-alert');
      if (errEl) {
        if (errorMsg) {
          errEl.textContent = errorMsg;
          errEl.style.display = 'block';
        } else {
          errEl.style.display = 'none';
        }
      }
      const passInput = document.getElementById('login-password');
      if (passInput) passInput.value = '';
    }

    function hideLoginModal() {
      isAuthenticated = true;
      const overlay = document.getElementById('login-overlay');
      if (overlay) overlay.classList.add('hidden');
      const errEl = document.getElementById('login-error-alert');
      if (errEl) errEl.style.display = 'none';
    }

    async function handleLogin(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      const usernameInput = document.getElementById('login-username');
      const passwordInput = document.getElementById('login-password');
      const submitBtn = document.getElementById('login-submit-btn');
      const errEl = document.getElementById('login-error-alert');

      const username = usernameInput ? usernameInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value : '';

      if (!username || !password) {
        if (errEl) {
          errEl.textContent = 'Please enter both username and password.';
          errEl.style.display = 'block';
        }
        return false;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Signing in...</span>';
      }
      if (errEl) errEl.style.display = 'none';

      try {
        const res = await originalFetch(API_BASE + '/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ username, password }),
        });

        const raw = await res.json().catch(() => ({}));
        const data = raw.data || raw;

        if (res.ok && (data.success || data.token)) {
          if (data.token) {
            consoleToken = data.token;
            try { localStorage.setItem('ipovault_console_token', data.token); } catch (e) {}
          }
          const userDisplay = document.getElementById('sidebar-user-name');
          if (userDisplay && (data.username || username)) {
            userDisplay.textContent = data.username || username;
          }
          hideLoginModal();
          initConsoleApp();
        } else {
          const errData = raw.error || raw.data || raw;
          const msg = errData?.message || (res.status === 401 ? 'Invalid username or password.' : 'Sign in failed (HTTP ' + res.status + ').');
          if (errEl) {
            errEl.textContent = typeof msg === 'string' ? msg : JSON.stringify(msg);
            errEl.style.display = 'block';
          }
        }
      } catch (err) {
        if (errEl) {
          errEl.textContent = 'Network or connection error. Please verify the backend is reachable and try again.';
          errEl.style.display = 'block';
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '<span>Sign In</span>';
        }
      }
      return false;
    }

    async function handleLogout() {
      try { localStorage.removeItem('ipovault_console_token'); } catch (e) {}
      consoleToken = '';
      try {
        await originalFetch(API_BASE + '/logout', { method: 'POST', credentials: 'include' });
      } catch (err) {
        console.warn('Logout error:', err);
      }
      showLoginModal('You have been signed out.');
    }

    async function checkSessionAndInit() {
      if (localStorage.getItem('sidebar-collapsed') === 'true') {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) sidebar.classList.add('collapsed');
      }
      if (window.feather) feather.replace();

      // Check URL parameters for instant sign-in or token (?username=...&password=... or ?token=...)
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const qUser = urlParams.get('username');
        const qPass = urlParams.get('password');
        const qToken = urlParams.get('token');

        if (qToken) {
          consoleToken = qToken;
          try { localStorage.setItem('ipovault_console_token', qToken); } catch (e) {}
        }

        if (qUser && qPass) {
          const uInput = document.getElementById('login-username');
          const pInput = document.getElementById('login-password');
          if (uInput) uInput.value = qUser;
          if (pInput) pInput.value = qPass;
          try {
            const cleanUrl = window.location.pathname;
            window.history.replaceState({}, document.title, cleanUrl);
          } catch (e) {}
          await handleLogin();
          return;
        }
      } catch (e) {
        console.warn('URL param parse error:', e);
      }

      try {
        const headers = {};
        if (consoleToken) headers['Authorization'] = 'Bearer ' + consoleToken;
        const res = await originalFetch(API_BASE + '/session', {
          credentials: 'include',
          headers: headers,
        });
        if (res.ok) {
          const raw = await res.json().catch(() => ({}));
          const data = raw.data || raw;
          if (data && (data.authenticated || data.username)) {
            const userDisplay = document.getElementById('sidebar-user-name');
            if (userDisplay && data.username) {
              userDisplay.textContent = data.username;
            }
            hideLoginModal();
            initConsoleApp();
            return;
          }
        }
        showLoginModal();
      } catch (err) {
        showLoginModal();
      }
    }

    function initConsoleApp() {
      if (localStorage.getItem('sidebar-collapsed') === 'true') {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) sidebar.classList.add('collapsed');
      }
      if (window.feather) feather.replace();
      loadDashboard();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', checkSessionAndInit);
    } else {
      checkSessionAndInit();
    }

    function toggleSidebar() {
      if (window.innerWidth <= 768) {
        document.body.classList.toggle('mobile-sidebar-open');
      } else {
        const sidebar = document.querySelector('.sidebar');
        if (!sidebar) return;
        sidebar.classList.toggle('collapsed');
        const isCollapsed = sidebar.classList.contains('collapsed');
        localStorage.setItem('sidebar-collapsed', isCollapsed ? 'true' : 'false');
      }
      if (window.feather) feather.replace();
    }

    function closeMobileSidebar() {
      document.body.classList.remove('mobile-sidebar-open');
    }

    function toggleTheme() {
      document.body.classList.toggle('dark-mode');
      const isDark = document.body.classList.contains('dark-mode');
      const btn = document.getElementById('themeToggleBtn');
      if (btn) {
        btn.innerHTML = isDark ? '<i data-feather="sun"></i>' : '<i data-feather="moon"></i>';
        if (window.feather) feather.replace();
      }
    }

    function switchTab(tabId) {
      closeMobileSidebar();
      currentTab = tabId;
      document.querySelectorAll('.section-view').forEach(el => el.classList.remove('active'));
      const target = document.getElementById('tab-' + tabId);
      if (target) target.classList.add('active');

      const workspaceEl = document.querySelector('.workspace-content');
      if (workspaceEl) workspaceEl.scrollTop = 0;
      window.scrollTo(0, 0);

      document.querySelectorAll('.sidebar-nav .nav-item').forEach(el => el.classList.remove('active'));
      const activeNavBtn = document.getElementById('nav-btn-' + tabId);
      if (activeNavBtn) activeNavBtn.classList.add('active');

      const titleMap = {
        'dashboard': 'Dashboard',
        'manual': 'Manual IPO Manager',
        'manual-edit': 'Edit IPO',
        'explorer': 'IPO Explorer',
        'quality': 'Data Quality Overview',
        'sources': 'Upstream Source Health',
        'notifications': 'Notification Delivery Ops',
        'allotment': 'Allotment Check Ops',
        'ipo-guru': 'IPO Guru v2 Inspector',
        'sync-logs': 'IPO Guru Sync Activity Logs',
        'users': 'User Management',
        'feedback': 'User Feedback & Messages',
        'pro-plans': 'Pro Plan Management'
      };
      const breadcrumbEl = document.getElementById('active-breadcrumb-title');
      if (breadcrumbEl) breadcrumbEl.textContent = titleMap[tabId] || 'Dashboard';

      if (tabId === 'dashboard') loadDashboard();
      if (tabId === 'manual') fetchManualIpos();
      if (tabId === 'explorer') fetchExplorerIpos();
      if (tabId === 'quality') loadQuality();
      if (tabId === 'sources') loadSources();
      if (tabId === 'notifications') loadNotifications();
      if (tabId === 'allotment') loadAllotment();
      if (tabId === 'ipo-guru') fetchIpoGuruStatus();
      if (tabId === 'sync-logs') loadSyncLogs(1);
      if (tabId === 'users') loadUsers(1);
      if (tabId === 'feedback') loadFeedback(1);
      if (tabId === 'pro-plans') loadProPlans();

      if (window.feather) feather.replace();

    }

    // ==========================================
    // USER MANAGEMENT & PRO ENTITLEMENT SCRIPT
    // ==========================================
    let usersCurrentPage = 1;
    let usersSearchQuery = '';
    let usersTierFilter = 'ALL';
    let usersLimit = 20;
    let userSearchTimer = null;
    let pendingEntitlementChange = null;

    function debounceUserSearch() {
      if (userSearchTimer) clearTimeout(userSearchTimer);
      userSearchTimer = setTimeout(() => {
        const input = document.getElementById('users-search-input');
        usersSearchQuery = input ? input.value.trim() : '';
        loadUsers(1);
      }, 300);
    }

    async function loadUsers(page = 1) {
      usersCurrentPage = page;
      const tierSelect = document.getElementById('users-tier-filter');
      usersTierFilter = tierSelect ? tierSelect.value : 'ALL';
      const limitSelect = document.getElementById('users-limit-filter');
      usersLimit = limitSelect ? parseInt(limitSelect.value, 10) || 20 : 20;
      const searchInput = document.getElementById('users-search-input');
      usersSearchQuery = searchInput ? searchInput.value.trim() : '';

      const tableBody = document.getElementById('users-table-body');
      const emptyState = document.getElementById('users-empty-state');
      const errorBanner = document.getElementById('users-error-banner');
      const errorText = document.getElementById('users-error-text');

      if (errorBanner) errorBanner.style.display = 'none';
      if (emptyState) emptyState.style.display = 'none';

      if (tableBody) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:32px; color:var(--text-muted);"><i data-feather="loader" class="spin"></i> Loading registered users...</td></tr>';
        if (window.feather) feather.replace();
      }

      try {
        const url = API_BASE + '/users?page=' + page + '&limit=' + usersLimit + '&q=' + encodeURIComponent(usersSearchQuery) + '&tier=' + usersTierFilter;
        const res = await fetch(url);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          const errMsg = (errData && (errData.message || (errData.error && errData.error.message))) || ('Failed to load users: HTTP ' + res.status);
          throw new Error(errMsg);
        }
        const raw = await res.json();
        const data = raw.data || raw;
        const users = data.users || [];
        const total = typeof data.total === 'number' ? data.total : users.length;
        const totalPages = data.totalPages || 1;
        const counts = data.counts || {
          total: total,
          pro: users.filter(u => u.tier === 'PRO').length,
          nonPro: users.filter(u => u.tier === 'NON_PRO').length,
        };

        // Update metric badges
        const statTotal = document.getElementById('stat-users-total');
        if (statTotal) statTotal.textContent = counts.total.toLocaleString();
        const statPro = document.getElementById('stat-users-pro');
        if (statPro) statPro.textContent = counts.pro.toLocaleString();
        const statNonPro = document.getElementById('stat-users-non-pro');
        if (statNonPro) statNonPro.textContent = counts.nonPro.toLocaleString();
        const navProBadge = document.getElementById('nav-users-pro-count');
        if (navProBadge) navProBadge.textContent = counts.pro > 0 ? (counts.pro + ' Pro') : '';

        // Update pagination bar
        const startItem = total === 0 ? 0 : (page - 1) * usersLimit + 1;
        const endItem = Math.min(page * usersLimit, total);
        const pagInfo = document.getElementById('users-pagination-info');
        if (pagInfo) pagInfo.textContent = 'Showing ' + startItem + '-' + endItem + ' of ' + total + ' registered users';

        const prevBtn = document.getElementById('users-prev-btn');
        if (prevBtn) prevBtn.disabled = page <= 1;
        const nextBtn = document.getElementById('users-next-btn');
        if (nextBtn) nextBtn.disabled = page >= totalPages;
        const pageInd = document.getElementById('users-page-indicator');
        if (pageInd) pageInd.textContent = 'Page ' + page + ' of ' + totalPages;

        if (!tableBody) return;

        if (users.length === 0) {
          tableBody.innerHTML = '';
          if (emptyState) emptyState.style.display = 'block';
          return;
        }

        if (emptyState) emptyState.style.display = 'none';

        let html = '';
        window._usersCache = {};
        for (const u of users) {
          window._usersCache[u.uid] = u;
          const isPro = u.tier === 'PRO';
          const tierBadge = isPro
            ? '<span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700; background:rgba(16,185,129,0.15); color:#10B981; border:1px solid rgba(16,185,129,0.3);"><i data-feather="star" style="width:12px; height:12px;"></i> Pro</span>'
            : '<span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700; background:var(--bg-hover); color:var(--text-muted); border:1px solid var(--border-color);">Non-Pro (Default)</span>';

          const initial = ((u.displayName || u.email || 'U').charAt(0)).toUpperCase();
          const avatarBg = isPro ? 'rgba(16,185,129,0.15)' : 'var(--bg-hover)';
          const avatarColor = isPro ? '#10B981' : 'var(--primary)';

          const regDateStr = u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '&mdash;';

          let entDetails = '<span style="color:var(--text-muted); font-size:12px;">Standard tier</span>';
          if (isPro) {
            const grantedDate = u.grantedAt ? new Date(u.grantedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
            entDetails = '<div style="font-size:12px; color:#10B981; font-weight:600;">Granted by ' + escapeHtml(u.grantedBy || 'admin') + '</div><div style="font-size:11px; color:var(--text-muted);">' + grantedDate + '</div>';
          } else if (u.revokedAt) {
            const revokedDate = new Date(u.revokedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
            entDetails = '<div style="font-size:12px; color:#EF4444; font-weight:600;">Revoked</div><div style="font-size:11px; color:var(--text-muted);">' + revokedDate + '</div>';
          }

          const actionBtn = isPro
            ? '<button class="btn-secondary" style="font-size:11px; padding:4px 9px; border-color:#EF4444; color:#EF4444;" onclick="openEntitlementModal(this.dataset.uid, this.dataset.tier)" data-uid="' + escapeHtml(u.uid) + '" data-tier="NON_PRO">'
                + '<i data-feather="slash" style="width:12px; height:12px;"></i> Revoke Pro'
              + '</button>'
            : '<button class="btn-primary" style="font-size:11px; padding:4px 9px; background:#10B981; border-color:#059669; color:#FFF;" onclick="openEntitlementModal(this.dataset.uid, this.dataset.tier)" data-uid="' + escapeHtml(u.uid) + '" data-tier="PRO">'
                + '<i data-feather="star" style="width:12px; height:12px;"></i> Grant Pro'
              + '</button>';

          const shortUid = u.uid.length > 20 ? (u.uid.slice(0, 10) + '...' + u.uid.slice(-6)) : u.uid;

          html += '<tr style="border-bottom:1px solid var(--border-color);">'
            + '<td style="padding:12px 14px;">'
              + '<div style="display:flex; align-items:center; gap:10px;">'
                + '<div style="width:34px; height:34px; border-radius:50%; background:' + avatarBg + '; color:' + avatarColor + '; font-weight:700; display:flex; align-items:center; justify-content:center; font-size:13px; flex-shrink:0;">'
                  + initial
                + '</div>'
                + '<div>'
                  + '<div style="font-weight:700; font-size:13px; color:var(--text-main);">' + escapeHtml(u.displayName || 'IPOVault User') + '</div>'
                  + '<div style="font-size:12px; color:var(--text-muted);">' + escapeHtml(u.email || 'No email') + '</div>'
                + '</div>'
              + '</div>'
            + '</td>'
            + '<td style="padding:12px 14px; font-family:monospace; font-size:12px; color:var(--text-muted);">'
              + '<div style="display:flex; align-items:center; gap:6px;">'
                + '<span>' + shortUid + '</span>'
                + '<button type="button" onclick="copyText(this.dataset.copy)" data-copy="' + escapeHtml(u.uid) + '" style="background:none; border:none; cursor:pointer; color:var(--text-muted); padding:2px;" title="Copy full UID">'
                  + '<i data-feather="copy" style="width:12px; height:12px;"></i>'
                + '</button>'
              + '</div>'
            + '</td>'
            + '<td style="padding:12px 14px; font-size:12px; color:var(--text-main);">' + regDateStr + '</td>'
            + '<td style="padding:12px 14px;">' + tierBadge + '</td>'
            + '<td style="padding:12px 14px;">' + entDetails + '</td>'
            + '<td style="padding:12px 14px; text-align:right;">'
              + '<div style="display:inline-flex; align-items:center; gap:6px;">'
                + actionBtn
                + '<button class="btn-secondary" style="font-size:11px; padding:4px 9px;" onclick="openUserDetailsModal(this.dataset.uid)" data-uid="' + escapeHtml(u.uid) + '">'
                  + '<i data-feather="eye" style="width:12px; height:12px;"></i> Details'
                + '</button>'
              + '</div>'
            + '</td>'
          + '</tr>';
        }

        tableBody.innerHTML = html;
        if (window.feather) feather.replace();
      } catch (err) {
        console.error('loadUsers error:', err);
        if (emptyState) emptyState.style.display = 'none';
        if (errorBanner) {
          if (errorText) errorText.textContent = err.message || 'Failed to load users';
          errorBanner.style.display = 'block';
        }
        if (tableBody) {
          tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:32px 16px; color:#EF4444;">'
            + '<div style="font-weight:700; font-size:14px; margin-bottom:6px;">Unable to load registered users</div>'
            + '<div style="font-size:12px; color:var(--text-muted); margin-bottom:12px;">' + escapeHtml(err.message) + '</div>'
            + '<button class="btn-secondary" onclick="loadUsers(usersCurrentPage)" style="font-size:12px; padding:6px 14px; display:inline-flex; align-items:center; gap:6px; margin:0 auto;">'
            + '<i data-feather="refresh-cw" style="width:13px; height:13px;"></i> Retry'
            + '</button>'
            + '</td></tr>';
          if (window.feather) feather.replace();
        }
      }
    }

    function navigateUsersPage(delta) {
      loadUsers(usersCurrentPage + delta);
    }

    function openEntitlementModal(uid, targetTier, userDisplay) {
      const u = (window._usersCache && window._usersCache[uid]) || {};
      const display = userDisplay || u.displayName || u.email || uid;
      pendingEntitlementChange = { uid, targetTier, userDisplay: display };

      const modal = document.getElementById('user-entitlement-confirm-modal');
      const titleEl = document.getElementById('entitlement-modal-title');
      const userEl = document.getElementById('entitlement-modal-user-display');
      const uidEl = document.getElementById('entitlement-modal-uid-display');
      const alertBox = document.getElementById('entitlement-modal-alert-box');
      const iconBadge = document.getElementById('entitlement-modal-icon-badge');
      const confirmBtn = document.getElementById('entitlement-modal-confirm-btn');
      const confirmText = document.getElementById('entitlement-modal-confirm-text');
      const reasonInput = document.getElementById('entitlement-modal-reason-input');

      if (reasonInput) reasonInput.value = '';
      if (userEl) userEl.textContent = display;
      if (uidEl) uidEl.textContent = 'UID: ' + uid;

      if (targetTier === 'PRO') {
        if (titleEl) titleEl.textContent = 'Grant Pro Access';
        if (iconBadge) {
          iconBadge.style.background = 'rgba(16,185,129,0.15)';
          iconBadge.style.color = '#10B981';
          iconBadge.innerHTML = '<i data-feather="star"></i>';
        }
        if (alertBox) {
          alertBox.style.background = 'rgba(16,185,129,0.1)';
          alertBox.style.border = '1px solid rgba(16,185,129,0.3)';
          alertBox.style.color = '#065F46';
          alertBox.innerHTML = '<strong>Grant Pro Tier:</strong> The user will immediately unlock full investor suite access, live portfolio tracking, multi-profile bidding engine, and ad-free benefits across all devices.';
        }
        if (confirmBtn) {
          confirmBtn.style.background = '#10B981';
          confirmBtn.style.borderColor = '#059669';
          confirmBtn.style.color = '#FFFFFF';
        }
        if (confirmText) confirmText.textContent = 'Confirm & Grant Pro';
      } else {
        if (titleEl) titleEl.textContent = 'Revoke Pro Access';
        if (iconBadge) {
          iconBadge.style.background = 'rgba(239,68,68,0.15)';
          iconBadge.style.color = '#EF4444';
          iconBadge.innerHTML = '<i data-feather="slash"></i>';
        }
        if (alertBox) {
          alertBox.style.background = 'rgba(239,68,68,0.1)';
          alertBox.style.border = '1px solid rgba(239,68,68,0.3)';
          alertBox.style.color = '#991B1B';
          alertBox.innerHTML = '<strong>Revoke Pro Tier:</strong> The user will safely revert to Non-Pro access (4 primary navigation items: IPO Hub, Allotment Checker, Users, Settings).<br><br><span style="font-size:12px; font-weight:600;">Safety Guarantee:</span> All user-created data (applications, bids, bank accounts, saved PANs) remains 100% intact. No financial operation in progress will be disrupted.';
        }
        if (confirmBtn) {
          confirmBtn.style.background = '#EF4444';
          confirmBtn.style.borderColor = '#DC2626';
          confirmBtn.style.color = '#FFFFFF';
        }
        if (confirmText) confirmText.textContent = 'Confirm & Revoke Pro';
      }

      if (modal) modal.style.display = 'flex';
      if (window.feather) feather.replace();
    }

    function closeEntitlementModal() {
      const modal = document.getElementById('user-entitlement-confirm-modal');
      if (modal) modal.style.display = 'none';
      pendingEntitlementChange = null;
    }

    async function executeEntitlementChange() {
      if (!pendingEntitlementChange) return;
      const { uid, targetTier } = pendingEntitlementChange;
      const reasonInput = document.getElementById('entitlement-modal-reason-input');
      const reason = reasonInput ? reasonInput.value.trim() : '';

      const confirmBtn = document.getElementById('entitlement-modal-confirm-btn');
      const confirmText = document.getElementById('entitlement-modal-confirm-text');
      if (confirmBtn) confirmBtn.disabled = true;
      if (confirmText) confirmText.textContent = 'Updating...';

      try {
        const res = await fetch(API_BASE + '/users/' + encodeURIComponent(uid) + '/entitlement', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tier: targetTier, reason: reason || undefined }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || ('Server returned HTTP ' + res.status));
        }

        closeEntitlementModal();
        showToast(
          targetTier === 'PRO'
            ? 'Pro entitlement successfully granted.'
            : 'Pro entitlement revoked. User safely reverted to Non-Pro.',
          'success'
        );
        loadUsers(usersCurrentPage);
      } catch (err) {
        alert('Failed to update user entitlement: ' + err.message);
      } finally {
        if (confirmBtn) confirmBtn.disabled = false;
        if (confirmText) confirmText.textContent = 'Confirm & Apply';
      }
    }

    async function openUserDetailsModal(uid) {
      const modal = document.getElementById('user-details-modal');
      if (modal) modal.style.display = 'flex';

      const tierBadge = document.getElementById('user-details-tier-badge');
      const nameEl = document.getElementById('ud-name');
      const emailEl = document.getElementById('ud-email');
      const uidEl = document.getElementById('ud-uid');
      const createdEl = document.getElementById('ud-created-at');
      const lastSignEl = document.getElementById('ud-last-sign-in');
      const tierDesc = document.getElementById('ud-tier-desc');
      const grantedByEl = document.getElementById('ud-granted-by');
      const grantedAtEl = document.getElementById('ud-granted-at');
      const revokedAtEl = document.getElementById('ud-revoked-at');
      const notesBox = document.getElementById('ud-notes-box');
      const notesText = document.getElementById('ud-notes-text');
      const auditTbody = document.getElementById('ud-audit-table-body');

      if (auditTbody) auditTbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:16px; color:var(--text-muted);"><i data-feather="loader" class="spin"></i> Loading user details...</td></tr>';
      if (window.feather) feather.replace();

      try {
        const res = await fetch(API_BASE + '/users/' + encodeURIComponent(uid));
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          const errMsg = (errData && (errData.message || (errData.error && errData.error.message))) || ('HTTP ' + res.status);
          throw new Error(errMsg);
        }
        const raw = await res.json();
        const user = raw.data || raw;

        const isPro = user.tier === 'PRO';
        if (tierBadge) {
          tierBadge.textContent = isPro ? 'PRO TIER' : 'NON-PRO TIER';
          tierBadge.style.background = isPro ? 'rgba(16,185,129,0.15)' : 'var(--bg-hover)';
          tierBadge.style.color = isPro ? '#10B981' : 'var(--text-muted)';
        }

        if (nameEl) nameEl.textContent = user.displayName || 'IPOVault User';
        if (emailEl) emailEl.textContent = user.email || 'No email registered';
        if (uidEl) uidEl.textContent = user.uid;
        if (createdEl) createdEl.textContent = user.createdAt ? new Date(user.createdAt).toLocaleString('en-IN') : 'Unknown';
        if (lastSignEl) lastSignEl.textContent = user.lastSignInAt ? new Date(user.lastSignInAt).toLocaleString('en-IN') : 'None recorded';

        if (tierDesc) {
          tierDesc.textContent = isPro ? 'Pro (Full Access & Ad-Free)' : 'Non-Pro (Essential 4 Tabs)';
          tierDesc.style.color = isPro ? '#10B981' : 'var(--text-main)';
        }
        if (grantedByEl) grantedByEl.textContent = user.grantedBy || (isPro ? 'System' : '&mdash;');
        if (grantedAtEl) grantedAtEl.textContent = user.grantedAt ? new Date(user.grantedAt).toLocaleString('en-IN') : '&mdash;';
        if (revokedAtEl) revokedAtEl.textContent = user.revokedAt ? new Date(user.revokedAt).toLocaleString('en-IN') : '&mdash;';

        if (notesBox && notesText) {
          if (user.notes) {
            notesText.textContent = user.notes;
            notesBox.style.display = 'block';
          } else {
            notesBox.style.display = 'none';
          }
        }

        if (auditTbody) {
          const logs = user.auditLogs || [];
          if (logs.length === 0) {
            auditTbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:16px; color:var(--text-muted);">No audit log changes recorded.</td></tr>';
          } else {
            let logHtml = '';
            for (const l of logs) {
              const transColor = l.newTier === 'PRO' ? '#10B981' : '#EF4444';
              const dt = new Date(l.createdAt).toLocaleString('en-IN');
              logHtml += '<tr style="border-bottom:1px solid var(--border-color);">'
                + '<td style="padding:8px 10px; font-size:11px; color:var(--text-muted);">' + dt + '</td>'
                + '<td style="padding:8px 10px; font-weight:700; color:' + transColor + '; font-size:11px;">'
                  + l.previousTier + ' &rarr; ' + l.newTier
                + '</td>'
                + '<td style="padding:8px 10px; font-size:11px;">' + escapeHtml(l.changedBy) + '</td>'
                + '<td style="padding:8px 10px; font-size:11px; color:var(--text-muted);">' + escapeHtml(l.reason || '&mdash;') + '</td>'
                + '<td style="padding:8px 10px; font-size:11px; font-family:monospace; color:var(--text-muted);">' + escapeHtml(l.ipAddress || '&mdash;') + '</td>'
              + '</tr>';
            }
            auditTbody.innerHTML = logHtml;
          }
        }

        if (window.feather) feather.replace();
      } catch (err) {
        if (auditTbody) {
          auditTbody.innerHTML = '<tr><td colspan="5" style="text-align:center; padding:16px; color:#EF4444;">Error: ' + escapeHtml(err.message) + '</td></tr>';
        }
      }
    }

    function closeUserDetailsModal() {
      const modal = document.getElementById('user-details-modal');
      if (modal) modal.style.display = 'none';
    }

    function copyText(str) {
      if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(str).then(() => {
          showToast('Copied to clipboard: ' + str);
        });
      } else {
        showToast('UID: ' + str);
      }
    }

    // ==========================================
    // PRO PLAN MANAGEMENT SCRIPT & LIVE PREVIEW
    // ==========================================
    let cachedProPlans = [];
    let currentEditingPlan = null;
    let planBenefitsList = [];
    let isPreviewDarkTheme = true;

    async function loadProPlans() {
      const tbody = document.getElementById('pro-plans-table-body');
      const errorBanner = document.getElementById('pro-plans-error-banner');
      const emptyState = document.getElementById('pro-plans-empty-state');
      if (errorBanner) errorBanner.style.display = 'none';

      try {
        const res = await fetch(API_BASE + '/pro-plans');
        if (!res.ok) {
          throw new Error('Server returned HTTP ' + res.status);
        }
        const json = await res.json();
        const plans = json.data || json || [];
        cachedProPlans = Array.isArray(plans) ? plans : [];

        // Update KPI counters
        const totalCount = cachedProPlans.length;
        const publishedCount = cachedProPlans.filter(p => p.status === 'PUBLISHED').length;
        const draftCount = cachedProPlans.filter(p => p.status === 'DRAFT').length;
        const archivedCount = cachedProPlans.filter(p => p.status === 'ARCHIVED').length;

        const statTotal = document.getElementById('stat-plans-total');
        const statPub = document.getElementById('stat-plans-published');
        const statDraft = document.getElementById('stat-plans-draft');
        const statArchived = document.getElementById('stat-plans-archived');
        const navBadge = document.getElementById('nav-pro-plans-count');

        if (statTotal) statTotal.textContent = totalCount;
        if (statPub) statPub.textContent = publishedCount;
        if (statDraft) statDraft.textContent = draftCount;
        if (statArchived) statArchived.textContent = archivedCount;
        if (navBadge) navBadge.textContent = publishedCount > 0 ? (publishedCount + ' LIVE') : '';

        filterProPlans();
      } catch (err) {
        if (errorBanner) {
          const errText = document.getElementById('pro-plans-error-text');
          if (errText) errText.textContent = 'Failed to load Pro Plans: ' + err.message;
          errorBanner.style.display = 'block';
        }
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:32px; color:#EF4444;">Error loading plans: ' + escapeHtml(err.message) + '</td></tr>';
        }
      }
    }

    function filterProPlans() {
      const searchInput = document.getElementById('pro-plans-search-input');
      const statusFilter = document.getElementById('pro-plans-status-filter');
      const tbody = document.getElementById('pro-plans-table-body');
      const emptyState = document.getElementById('pro-plans-empty-state');

      const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
      const filter = statusFilter ? statusFilter.value : 'ALL';

      const filtered = cachedProPlans.filter(p => {
        if (filter !== 'ALL' && p.status !== filter) return false;
        if (query) {
          const name = (p.name || '').toLowerCase();
          const code = (p.code || '').toLowerCase();
          const desc = (p.description || '').toLowerCase();
          if (!name.includes(query) && !code.includes(query) && !desc.includes(query)) {
            return false;
          }
        }
        return true;
      });

      if (!tbody) return;

      if (filtered.length === 0) {
        tbody.innerHTML = '';
        if (emptyState) emptyState.style.display = 'block';
        return;
      }

      if (emptyState) emptyState.style.display = 'none';

      let html = '';
      filtered.forEach(p => {
        const isPublished = p.status === 'PUBLISHED';
        const isDraft = p.status === 'DRAFT';
        const isArchived = p.status === 'ARCHIVED';

        let statusBadge = '';
        if (isPublished) {
          statusBadge = '<span style="font-size:11px; font-weight:700; padding:3px 8px; border-radius:12px; background:rgba(16,185,129,0.15); color:#10B981; border:1px solid rgba(16,185,129,0.3);">PUBLISHED</span>';
        } else if (isDraft) {
          statusBadge = '<span style="font-size:11px; font-weight:700; padding:3px 8px; border-radius:12px; background:rgba(245,158,11,0.15); color:#D97706; border:1px solid rgba(245,158,11,0.3);">DRAFT</span>';
        } else {
          statusBadge = '<span style="font-size:11px; font-weight:700; padding:3px 8px; border-radius:12px; background:rgba(100,116,139,0.15); color:#64748B; border:1px solid rgba(100,116,139,0.3);">ARCHIVED</span>';
        }

        const priceDisplay = '₹' + Number(p.priceInr).toLocaleString('en-IN');
        const compareDisplay = p.comparisonPriceInr ? (' <span style="font-size:11px; color:var(--text-muted); text-decoration:line-through;">₹' + Number(p.comparisonPriceInr).toLocaleString('en-IN') + '</span>') : '';
        const badgeTag = p.badge ? (' <span style="font-size:10px; padding:2px 6px; border-radius:4px; background:rgba(99,102,241,0.15); color:#6366F1; font-weight:700;">' + escapeHtml(p.badge) + '</span>') : '';

        const benefitsCount = Array.isArray(p.benefits) ? p.benefits.length : 0;

        html += '<tr>'
          + '<td>'
            + '<div style="font-weight:700; color:var(--text-main); display:flex; align-items:center; gap:6px;">'
              + escapeHtml(p.name)
              + (p.isPopular ? ' <span style="font-size:10px; background:#FEF3C7; color:#D97706; padding:1px 6px; border-radius:4px; font-weight:700;">POPULAR</span>' : '')
              + badgeTag
            + '</div>'
            + '<div style="font-size:11px; font-family:monospace; color:var(--text-muted); margin-top:2px;">' + escapeHtml(p.code) + '</div>'
          + '</td>'
          + '<td>'
            + '<div style="font-weight:600; font-size:13px;">' + escapeHtml(p.duration) + '</div>'
            + (p.durationDays ? ('<div style="font-size:11px; color:var(--text-muted);">' + p.durationDays + ' days</div>') : '')
          + '</td>'
          + '<td>'
            + '<div style="font-weight:700; font-size:14px; color:var(--text-main);">' + priceDisplay + compareDisplay + '</div>'
          + '</td>'
          + '<td>'
            + '<span style="font-size:12px; font-weight:600; color:var(--text-main);">' + benefitsCount + ' items</span>'
          + '</td>'
          + '<td>'
            + '<span style="font-size:12px; font-weight:600; color:var(--text-muted);">' + (p.displayOrder ?? 0) + '</span>'
          + '</td>'
          + '<td>' + statusBadge + '</td>'
          + '<td style="text-align:right;">'
            + '<div style="display:inline-flex; align-items:center; gap:6px;">'
              + '<button class="btn-secondary" onclick="openEditPlanModal(this.dataset.id)" data-id="' + escapeHtml(p.id) + '" style="font-size:11px; padding:4px 8px;" title="Edit Plan">'
                + '<i data-feather="edit-2" style="width:12px; height:12px;"></i> Edit'
              + '</button>'
              + (isPublished
                  ? '<button class="btn-secondary" onclick="unpublishProPlan(this.dataset.id)" data-id="' + escapeHtml(p.id) + '" style="font-size:11px; padding:4px 8px; color:#F59E0B; border-color:rgba(245,158,11,0.4);" title="Unpublish from App">'
                      + '<i data-feather="eye-off" style="width:12px; height:12px;"></i> Unpublish'
                    + '</button>'
                  : '<button class="btn-secondary" onclick="publishProPlan(this.dataset.id)" data-id="' + escapeHtml(p.id) + '" style="font-size:11px; padding:4px 8px; color:#10B981; border-color:rgba(16,185,129,0.4);" title="Publish to App">'
                      + '<i data-feather="check-circle" style="width:12px; height:12px;"></i> Publish'
                    + '</button>'
                )
              + (!isArchived
                  ? '<button class="btn-secondary" onclick="archiveProPlan(this.dataset.id)" data-id="' + escapeHtml(p.id) + '" style="font-size:11px; padding:4px 8px; color:#EF4444; border-color:rgba(239,68,68,0.3);" title="Soft Archive">'
                      + '<i data-feather="archive" style="width:12px; height:12px;"></i> Archive'
                    + '</button>'
                  : ''
                )
            + '</div>'
          + '</td>'
        + '</tr>';
      });

      tbody.innerHTML = html;
      if (window.feather) feather.replace();
    }

    function openCreatePlanModal() {
      currentEditingPlan = null;
      const modal = document.getElementById('modal-pro-plan');
      const heading = document.getElementById('modal-plan-heading');
      const pill = document.getElementById('modal-plan-status-pill');
      const errBox = document.getElementById('modal-plan-validation-error');

      if (heading) heading.textContent = 'Create Pro Plan';
      if (pill) {
        pill.textContent = 'NEW DRAFT';
        pill.style.background = 'rgba(100,116,139,0.15)';
        pill.style.color = 'var(--text-muted)';
      }
      if (errBox) errBox.style.display = 'none';

      document.getElementById('plan-form-id').value = '';
      document.getElementById('plan-form-name').value = '';
      document.getElementById('plan-form-code').value = '';
      document.getElementById('plan-form-duration').value = 'Monthly';
      document.getElementById('plan-form-duration-days').value = '30';
      document.getElementById('plan-form-price').value = '499';
      document.getElementById('plan-form-comparison-price').value = '699';
      document.getElementById('plan-form-display-order').value = (cachedProPlans.length + 1).toString();
      document.getElementById('plan-form-badge').value = '';
      document.getElementById('plan-form-is-popular').checked = false;
      document.getElementById('plan-form-description').value = 'Unlock complete IPO recording, multi-profile management, and portfolio insights.';

      planBenefitsList = [
        { title: 'Record IPO Applications', description: 'Record IPO applications with family member linkages and lot sizes.', icon: 'layers' },
        { title: 'Bulk Application Management', description: 'Organize applications across multiple family profiles.', icon: 'users' },
        { title: 'Manage Applications', description: 'View portfolio summaries and track investment outcomes.', icon: 'pie-chart' },
        { title: 'Track Application Status', description: 'Monitor allotment results and detailed portfolio insights.', icon: 'trending-up' },
        { title: 'Bank Account Management', description: 'Manage bank details and UPI IDs for fast reference.', icon: 'credit-card' },
        { title: 'Ad-Free Experience', description: 'Browse IPOVault without promotional advertisements.', icon: 'shield' }
      ];

      renderBenefitsBuilder();
      updateMobilePreview();

      if (modal) modal.style.display = 'flex';
      if (window.feather) feather.replace();
    }

    async function openEditPlanModal(id) {
      const modal = document.getElementById('modal-pro-plan');
      const heading = document.getElementById('modal-plan-heading');
      const pill = document.getElementById('modal-plan-status-pill');
      const errBox = document.getElementById('modal-plan-validation-error');
      if (errBox) errBox.style.display = 'none';

      let plan = cachedProPlans.find(p => p.id === id);
      if (!plan) {
        try {
          const res = await fetch(API_BASE + '/pro-plans/' + encodeURIComponent(id));
          const json = await res.json();
          plan = json.data || json;
        } catch (err) {
          alert('Failed to load plan details: ' + err.message);
          return;
        }
      }

      currentEditingPlan = plan;

      if (heading) heading.textContent = 'Edit Pro Plan: ' + plan.name;
      if (pill) {
        pill.textContent = plan.status;
        if (plan.status === 'PUBLISHED') {
          pill.style.background = 'rgba(16,185,129,0.15)';
          pill.style.color = '#10B981';
        } else if (plan.status === 'DRAFT') {
          pill.style.background = 'rgba(245,158,11,0.15)';
          pill.style.color = '#D97706';
        } else {
          pill.style.background = 'rgba(100,116,139,0.15)';
          pill.style.color = '#64748B';
        }
      }

      document.getElementById('plan-form-id').value = plan.id;
      document.getElementById('plan-form-name').value = plan.name || '';
      document.getElementById('plan-form-code').value = plan.code || '';
      document.getElementById('plan-form-duration').value = plan.duration || '';
      document.getElementById('plan-form-duration-days').value = plan.durationDays ? plan.durationDays.toString() : '';
      document.getElementById('plan-form-price').value = plan.priceInr !== undefined ? Number(plan.priceInr).toString() : '';
      document.getElementById('plan-form-comparison-price').value = plan.comparisonPriceInr !== null && plan.comparisonPriceInr !== undefined ? Number(plan.comparisonPriceInr).toString() : '';
      document.getElementById('plan-form-display-order').value = (plan.displayOrder ?? 0).toString();
      document.getElementById('plan-form-badge').value = plan.badge || '';
      document.getElementById('plan-form-is-popular').checked = Boolean(plan.isPopular);
      document.getElementById('plan-form-description').value = plan.description || '';

      planBenefitsList = Array.isArray(plan.benefits) && plan.benefits.length > 0
        ? plan.benefits.map(b => ({
            id: b.id,
            title: b.title,
            description: b.description || '',
            icon: b.icon || 'check'
          }))
        : [];

      renderBenefitsBuilder();
      updateMobilePreview();

      if (modal) modal.style.display = 'flex';
      if (window.feather) feather.replace();
    }

    function closePlanModal() {
      const modal = document.getElementById('modal-pro-plan');
      if (modal) modal.style.display = 'none';
    }

    function onPlanNameInput(val) {
      const codeInput = document.getElementById('plan-form-code');
      if (!currentEditingPlan && codeInput) {
        codeInput.value = val.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      }
    }

    function renderBenefitsBuilder() {
      const container = document.getElementById('modal-plan-benefits-container');
      if (!container) return;

      if (planBenefitsList.length === 0) {
        container.innerHTML = '<div style="padding:16px; text-align:center; font-size:12px; color:var(--text-muted); background:var(--bg-main); border:1px dashed var(--border-color); border-radius:8px;">No benefits added yet. Click &quot;Add Benefit&quot; above to add one.</div>';
        return;
      }

      let html = '';
      planBenefitsList.forEach((b, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === planBenefitsList.length - 1;

        html += '<div style="background:var(--bg-main); border:1px solid var(--border-color); border-radius:8px; padding:10px 12px; display:flex; align-items:center; gap:10px;">'
          + '<div style="display:flex; flex-direction:column; gap:2px;">'
            + '<button type="button" onclick="moveBenefitUp(' + idx + ')" ' + (isFirst ? 'disabled' : '') + ' style="border:none; background:none; cursor:' + (isFirst ? 'default' : 'pointer') + '; opacity:' + (isFirst ? '0.3' : '1') + '; padding:0; color:var(--text-muted); font-size:12px;">▲</button>'
            + '<button type="button" onclick="moveBenefitDown(' + idx + ')" ' + (isLast ? 'disabled' : '') + ' style="border:none; background:none; cursor:' + (isLast ? 'default' : 'pointer') + '; opacity:' + (isLast ? '0.3' : '1') + '; padding:0; color:var(--text-muted); font-size:12px;">▼</button>'
          + '</div>'
          + '<div style="font-size:11px; font-weight:700; color:var(--text-muted); width:18px;">#' + (idx + 1) + '</div>'
          + '<div style="flex:1; display:flex; flex-direction:column; gap:4px;">'
            + '<input type="text" placeholder="Benefit Title (e.g. Record IPO Applications)" value="' + escapeHtml(b.title) + '" oninput="updateBenefitTitle(' + idx + ', this.value)" style="width:100%; padding:6px 10px; font-size:12px; font-weight:600; border:1px solid var(--border-color); border-radius:6px; background:var(--bg-surface); color:var(--text-main);" />'
            + '<input type="text" placeholder="Optional description or details..." value="' + escapeHtml(b.description || '') + '" oninput="updateBenefitDesc(' + idx + ', this.value)" style="width:100%; padding:4px 8px; font-size:11px; border:1px solid var(--border-color); border-radius:6px; background:var(--bg-surface); color:var(--text-muted);" />'
          + '</div>'
          + '<select onchange="updateBenefitIcon(' + idx + ', this.value)" style="padding:6px 8px; font-size:11px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-surface); color:var(--text-main);">'
            + '<option value="layers"' + (b.icon === 'layers' ? ' selected' : '') + '>Layers (Apps)</option>'
            + '<option value="users"' + (b.icon === 'users' ? ' selected' : '') + '>Users (Family)</option>'
            + '<option value="pie-chart"' + (b.icon === 'pie-chart' ? ' selected' : '') + '>Pie Chart</option>'
            + '<option value="trending-up"' + (b.icon === 'trending-up' ? ' selected' : '') + '>Trending Up</option>'
            + '<option value="credit-card"' + (b.icon === 'credit-card' ? ' selected' : '') + '>Bank Card</option>'
            + '<option value="shield"' + (b.icon === 'shield' ? ' selected' : '') + '>Shield</option>'
            + '<option value="check"' + (b.icon === 'check' ? ' selected' : '') + '>Checkmark</option>'
            + '<option value="award"' + (b.icon === 'award' ? ' selected' : '') + '>Award</option>'
          + '</select>'
          + '<button type="button" onclick="removeBenefitRow(' + idx + ')" style="background:none; border:none; color:#EF4444; cursor:pointer; padding:4px;" title="Remove Benefit">'
            + '<i data-feather="trash-2" style="width:14px; height:14px;"></i>'
          + '</button>'
        + '</div>';
      });

      container.innerHTML = html;
      if (window.feather) feather.replace();
    }

    function addBenefitRow() {
      planBenefitsList.push({
        title: '',
        description: '',
        icon: 'check'
      });
      renderBenefitsBuilder();
      updateMobilePreview();
    }

    function removeBenefitRow(idx) {
      planBenefitsList.splice(idx, 1);
      renderBenefitsBuilder();
      updateMobilePreview();
    }

    function moveBenefitUp(idx) {
      if (idx <= 0) return;
      const item = planBenefitsList.splice(idx, 1)[0];
      planBenefitsList.splice(idx - 1, 0, item);
      renderBenefitsBuilder();
      updateMobilePreview();
    }

    function moveBenefitDown(idx) {
      if (idx >= planBenefitsList.length - 1) return;
      const item = planBenefitsList.splice(idx, 1)[0];
      planBenefitsList.splice(idx + 1, 0, item);
      renderBenefitsBuilder();
      updateMobilePreview();
    }

    function updateBenefitTitle(idx, val) {
      if (planBenefitsList[idx]) {
        planBenefitsList[idx].title = val;
        updateMobilePreview();
      }
    }

    function updateBenefitDesc(idx, val) {
      if (planBenefitsList[idx]) {
        planBenefitsList[idx].description = val;
        updateMobilePreview();
      }
    }

    function updateBenefitIcon(idx, val) {
      if (planBenefitsList[idx]) {
        planBenefitsList[idx].icon = val;
        updateMobilePreview();
      }
    }

    function togglePreviewTheme() {
      isPreviewDarkTheme = !isPreviewDarkTheme;
      const frame = document.getElementById('mobile-preview-frame');
      const card = document.getElementById('preview-plan-card');
      if (!frame || !card) return;

      if (isPreviewDarkTheme) {
        frame.style.background = '#090D16';
        frame.style.color = '#F8FAFC';
        card.style.background = '#0F172A';
        card.style.borderColor = '#4F46E5';
      } else {
        frame.style.background = '#F8FAFC';
        frame.style.color = '#0F172A';
        card.style.background = '#FFFFFF';
        card.style.borderColor = '#6366F1';
      }
      updateMobilePreview();
    }

    function updateMobilePreview() {
      const name = document.getElementById('plan-form-name')?.value || 'IPOVault Pro';
      const duration = document.getElementById('plan-form-duration')?.value || 'Monthly';
      const price = document.getElementById('plan-form-price')?.value || '0';
      const compPrice = document.getElementById('plan-form-comparison-price')?.value;
      const badge = document.getElementById('plan-form-badge')?.value || '';
      const isPopular = document.getElementById('plan-form-is-popular')?.checked;
      const desc = document.getElementById('plan-form-description')?.value || '';

      const pTitle = document.getElementById('preview-plan-title');
      const pDurationPill = document.getElementById('preview-plan-duration-pill');
      const pPrice = document.getElementById('preview-plan-price');
      const pStrikethrough = document.getElementById('preview-plan-strikethrough');
      const pDurationSub = document.getElementById('preview-plan-duration-sub');
      const pBadge = document.getElementById('preview-plan-badge');
      const pDesc = document.getElementById('preview-plan-desc');
      const pBenefitsList = document.getElementById('preview-benefits-list');

      if (pTitle) pTitle.textContent = name;
      if (pDurationPill) pDurationPill.textContent = duration.toUpperCase();
      if (pPrice) pPrice.textContent = '₹' + Number(price || 0).toLocaleString('en-IN');
      if (pDurationSub) pDurationSub.textContent = '/ ' + duration.toLowerCase();

      if (pStrikethrough) {
        if (compPrice && Number(compPrice) > Number(price)) {
          pStrikethrough.style.display = 'inline';
          pStrikethrough.textContent = '₹' + Number(compPrice).toLocaleString('en-IN');
        } else {
          pStrikethrough.style.display = 'none';
        }
      }

      if (pBadge) {
        if (badge) {
          pBadge.style.display = 'inline-block';
          pBadge.textContent = badge.toUpperCase();
        } else if (isPopular) {
          pBadge.style.display = 'inline-block';
          pBadge.textContent = 'MOST POPULAR';
        } else {
          pBadge.style.display = 'none';
        }
      }

      if (pDesc) {
        pDesc.textContent = desc || 'Complete IPO recording tools, family applications, and portfolio insights.';
      }

      if (pBenefitsList) {
        if (planBenefitsList.length === 0) {
          pBenefitsList.innerHTML = '<div style="font-size:10px; color:#94A3B8;">No benefits added yet</div>';
        } else {
          let bHtml = '';
          planBenefitsList.forEach(b => {
            const title = b.title || 'Benefit title';
            bHtml += '<div style="display:flex; align-items:flex-start; gap:8px;">'
              + '<div style="width:14px; height:14px; border-radius:50%; background:rgba(16,185,129,0.2); display:flex; align-items:center; justify-content:center; flex-shrink:0; margin-top:2px;">'
                + '<span style="font-size:9px; color:#10B981; font-weight:800;">✓</span>'
              + '</div>'
              + '<div>'
                + '<div style="font-size:11px; font-weight:600; color:' + (isPreviewDarkTheme ? '#F8FAFC' : '#0F172A') + ';">' + escapeHtml(title) + '</div>'
                + (b.description ? ('<div style="font-size:9px; color:#94A3B8; line-height:1.3;">' + escapeHtml(b.description) + '</div>') : '')
              + '</div>'
            + '</div>';
          });
          pBenefitsList.innerHTML = bHtml;
        }
      }

      if (window.feather) feather.replace();
    }

    async function savePlanSubmit(targetStatus) {
      const errBox = document.getElementById('modal-plan-validation-error');
      if (errBox) errBox.style.display = 'none';

      const id = document.getElementById('plan-form-id').value;
      const name = document.getElementById('plan-form-name').value.trim();
      const code = document.getElementById('plan-form-code').value.trim().toLowerCase();
      const duration = document.getElementById('plan-form-duration').value.trim();
      const durationDaysRaw = document.getElementById('plan-form-duration-days').value.trim();
      const priceRaw = document.getElementById('plan-form-price').value.trim();
      const compPriceRaw = document.getElementById('plan-form-comparison-price').value.trim();
      const displayOrderRaw = document.getElementById('plan-form-display-order').value.trim();
      const badge = document.getElementById('plan-form-badge').value.trim();
      const isPopular = document.getElementById('plan-form-is-popular').checked;
      const description = document.getElementById('plan-form-description').value.trim();

      if (!name) {
        showPlanValidationError('Plan Name is required.');
        return;
      }
      if (!code) {
        showPlanValidationError('Plan Code (Slug) is required.');
        return;
      }
      if (!/^[a-z0-9_-]+$/.test(code)) {
        showPlanValidationError('Plan Code must contain only lowercase letters, numbers, hyphens, and underscores.');
        return;
      }
      if (!duration) {
        showPlanValidationError('Duration Label (e.g. Monthly, Annual) is required.');
        return;
      }
      if (priceRaw === '' || isNaN(Number(priceRaw)) || Number(priceRaw) < 0) {
        showPlanValidationError('Please enter a valid non-negative Price in INR.');
        return;
      }

      const priceInr = Number(priceRaw);
      const comparisonPriceInr = compPriceRaw !== '' ? Number(compPriceRaw) : null;
      const durationDays = durationDaysRaw !== '' ? parseInt(durationDaysRaw, 10) : null;
      const displayOrder = displayOrderRaw !== '' ? parseInt(displayOrderRaw, 10) : 0;

      if (comparisonPriceInr !== null && comparisonPriceInr < 0) {
        showPlanValidationError('Comparison price cannot be negative.');
        return;
      }

      const benefits = planBenefitsList
        .filter(b => b.title && b.title.trim())
        .map((b, idx) => ({
          title: b.title.trim(),
          description: b.description ? b.description.trim() : null,
          icon: b.icon || 'check',
          displayOrder: idx + 1
        }));

      if (benefits.length === 0) {
        showPlanValidationError('Please add at least one benefit description for this plan.');
        return;
      }

      const payload = {
        name,
        code,
        duration,
        durationDays,
        priceInr,
        comparisonPriceInr,
        status: targetStatus,
        displayOrder,
        isPopular,
        badge: badge || null,
        description: description || null,
        features: benefits.map(b => b.title),
        benefits
      };

      const btnDraft = document.getElementById('btn-save-plan-draft');
      const btnPub = document.getElementById('btn-save-plan-publish');
      if (btnDraft) btnDraft.disabled = true;
      if (btnPub) btnPub.disabled = true;

      try {
        const url = id ? (API_BASE + '/pro-plans/' + encodeURIComponent(id)) : (API_BASE + '/pro-plans');
        const method = id ? 'PATCH' : 'POST';

        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || ('Server returned HTTP ' + res.status));
        }

        closePlanModal();
        showToast(
          targetStatus === 'PUBLISHED'
            ? 'Pro Plan successfully published and live in mobile app!'
            : 'Pro Plan successfully saved as draft.',
          'success'
        );
        loadProPlans();
      } catch (err) {
        showPlanValidationError('Failed to save plan: ' + err.message);
      } finally {
        if (btnDraft) btnDraft.disabled = false;
        if (btnPub) btnPub.disabled = false;
      }
    }

    function showPlanValidationError(msg) {
      const errBox = document.getElementById('modal-plan-validation-error');
      if (errBox) {
        errBox.textContent = msg;
        errBox.style.display = 'block';
        errBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else {
        alert(msg);
      }
    }

    async function publishProPlan(id) {
      if (!confirm('Publish this plan to make it visible to all users in the mobile app?')) return;
      try {
        const res = await fetch(API_BASE + '/pro-plans/' + encodeURIComponent(id) + '/publish', { method: 'POST' });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || ('Server returned HTTP ' + res.status));
        }
        showToast('Plan published to mobile app live feed!', 'success');
        loadProPlans();
      } catch (err) {
        alert('Failed to publish plan: ' + err.message);
      }
    }

    async function unpublishProPlan(id) {
      if (!confirm('Unpublish this plan? It will be reverted to draft status and hidden from the mobile app.')) return;
      try {
        const res = await fetch(API_BASE + '/pro-plans/' + encodeURIComponent(id) + '/unpublish', { method: 'POST' });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || ('Server returned HTTP ' + res.status));
        }
        showToast('Plan unpublished. Reverted to draft.', 'success');
        loadProPlans();
      } catch (err) {
        alert('Failed to unpublish plan: ' + err.message);
      }
    }

    async function archiveProPlan(id) {
      if (!confirm('Archive this plan? It will be safely archived without deleting any data, and hidden from the mobile app.')) return;
      try {
        const res = await fetch(API_BASE + '/pro-plans/' + encodeURIComponent(id) + '/archive', { method: 'POST' });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || ('Server returned HTTP ' + res.status));
        }
        showToast('Plan safely archived.', 'success');
        loadProPlans();
      } catch (err) {
        alert('Failed to archive plan: ' + err.message);
      }
    }

    async function loadDashboard() {

      try {
        const res = await fetch(API_BASE + '/dashboard');
        const json = await res.json();
        const data = json.data || json;

        const totalVal = data.ipoCounts?.total ?? data.totalCanonicalIpos ?? 0;
        const pubVal = data.publicationBreakdown?.published ?? data.publishedIpos ?? 0;
        const openVal = data.ipoCounts?.open ?? data.openIpos ?? 0;
        const draftVal = data.publicationBreakdown?.draft ?? data.draftIpos ?? 0;

        const elTotal = document.getElementById('kpi-total');
        const elPub = document.getElementById('kpi-published');
        const elOpen = document.getElementById('kpi-open');
        const elDrafts = document.getElementById('kpi-drafts');

        if (elTotal) elTotal.textContent = totalVal;
        if (elPub) elPub.textContent = pubVal;
        if (elOpen) elOpen.textContent = openVal;
        if (elDrafts) elDrafts.textContent = draftVal;

        try {
          const userRes = await fetch(API_BASE + '/users?limit=1');
          if (userRes.ok) {
            const rawUser = await userRes.json();
            const userData = rawUser.data || rawUser;
            const proCount = userData.counts?.pro || 0;
            const navProBadge = document.getElementById('nav-users-pro-count');
            if (navProBadge) navProBadge.textContent = proCount > 0 ? (proCount + ' Pro') : '';
          }
        } catch (e) {}

        await fetchRecentDashboardIpos();
      } catch (err) {
        console.error('Dashboard load error:', err);
        fetchRecentDashboardIpos();
      }
    }

    async function rowSaveManualIpo(id, event) {
      if (event) event.stopPropagation();
      editManualIpo(id);
    }

    async function rowPublishManualIpo(id, event) {
      if (event) event.stopPropagation();
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id + '/publish', { method: 'POST' });
        if (res.ok) {
          fetchManualIpos();
          fetchRecentDashboardIpos();
        } else {
          const err = await res.json().catch(() => ({}));
          alert('Publish failed: ' + (err.message || res.statusText));
        }
      } catch (err) {
        alert('Publish error: ' + err.message);
      }
    }

    async function rowUnpublishManualIpo(id, event) {
      if (event) event.stopPropagation();
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id + '/unpublish', { method: 'POST' });
        if (res.ok) {
          fetchManualIpos();
          fetchRecentDashboardIpos();
        } else {
          const err = await res.json().catch(() => ({}));
          alert('Unpublish failed: ' + (err.message || res.statusText));
        }
      } catch (err) {
        alert('Unpublish error: ' + err.message);
      }
    }

    async function rowArchiveManualIpo(id, event) {
      if (event) event.stopPropagation();
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id + '/archive', { method: 'POST' });
        if (res.ok) {
          fetchManualIpos();
          fetchRecentDashboardIpos();
        } else {
          const err = await res.json().catch(() => ({}));
          alert('Archive failed: ' + (err.message || res.statusText));
        }
      } catch (err) {
        alert('Archive error: ' + err.message);
      }
    }

    async function rowDeleteManualIpo(id, event) {
      if (event) event.stopPropagation();
      if (!confirm('Are you sure you want to permanently delete this IPO? This action cannot be undone.')) return;
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id, { method: 'DELETE' });
        if (res.ok) {
          fetchManualIpos();
          fetchRecentDashboardIpos();
        } else {
          const err = await res.json().catch(() => ({}));
          alert('Delete failed: ' + (err.message || res.statusText));
        }
      } catch (err) {
        alert('Delete error: ' + err.message);
      }
    }

    function rowUploadJson(id, event) {
      if (event) event.stopPropagation();
      window._pendingRowTargetIpoId = id;
      window._pendingDetailIpoId = id;
      const input = document.getElementById('json-row-file-input') || document.getElementById('json-detail-file-input');
      if (input) {
        input.value = '';
        input.click();
      }
    }

    function renderTableRowActionIcons(id) {
      return \`
        <div class="table-action-group" onclick="event.stopPropagation()">
          <button type="button" class="table-action-btn" title="Upload JSON" onclick="rowUploadJson('\${id}', event)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="17 8 12 3 7 8"></polyline>
              <line x1="12" y1="3" x2="12" y2="15"></line>
            </svg>
          </button>
          <button type="button" class="table-action-btn" title="Publish" onclick="rowPublishManualIpo('\${id}', event)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9F4AFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"></path>
              <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"></path>
              <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"></path>
              <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"></path>
            </svg>
          </button>
          <button type="button" class="table-action-btn" title="Unpublish" onclick="rowUnpublishManualIpo('\${id}', event)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0050E5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
              <line x1="1" y1="1" x2="23" y2="23"></line>
            </svg>
          </button>
          <button type="button" class="table-action-btn" title="Archive" onclick="rowArchiveManualIpo('\${id}', event)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#FB9816" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="21 8 21 21 3 21 3 8"></polyline>
              <rect x="1" y="3" width="22" height="5" rx="1"></rect>
              <line x1="10" y1="12" x2="14" y2="12"></line>
            </svg>
          </button>
          <button type="button" class="table-action-btn" title="Delete" onclick="rowDeleteManualIpo('\${id}', event)">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#EF4444" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
              <line x1="10" y1="11" x2="10" y2="17"></line>
              <line x1="14" y1="11" x2="14" y2="17"></line>
            </svg>
          </button>
        </div>
      \`;
    }

    // ==========================================
    // BULK OPERATIONS JAVASCRIPT HANDLERS
    // ==========================================

    function getSelectedManualIpoIds() {
      const checkboxes = document.querySelectorAll('.manual-ipo-checkbox:checked');
      return Array.from(checkboxes).map(cb => cb.value);
    }

    function toggleSelectAllManualIpos(checked) {
      const checkboxes = document.querySelectorAll('.manual-ipo-checkbox');
      checkboxes.forEach(cb => { cb.checked = checked; });
      updateBulkSelectionBar();
    }

    function clearManualIpoSelection() {
      const selectAll = document.getElementById('bulk-select-all');
      if (selectAll) {
        selectAll.checked = false;
        selectAll.indeterminate = false;
      }
      const checkboxes = document.querySelectorAll('.manual-ipo-checkbox');
      checkboxes.forEach(cb => { cb.checked = false; });
      updateBulkSelectionBar();
    }

    function updateBulkSelectionBar() {
      const selected = getSelectedManualIpoIds();
      const bar = document.getElementById('manual-bulk-bar');
      const countBadge = document.getElementById('bulk-selected-count-badge');
      const selectAll = document.getElementById('bulk-select-all');
      const allCheckboxes = document.querySelectorAll('.manual-ipo-checkbox');

      if (selectAll && allCheckboxes.length > 0) {
        selectAll.checked = selected.length === allCheckboxes.length;
        selectAll.indeterminate = selected.length > 0 && selected.length < allCheckboxes.length;
      }

      if (bar) {
        if (selected.length > 0) {
          bar.style.display = 'flex';
          if (countBadge) countBadge.textContent = selected.length + ' Selected';
        } else {
          bar.style.display = 'none';
        }
      }
    }

    async function onBulkStatusChange(status) {
      const select = document.getElementById('bulk-lifecycle-select');
      if (!status) return;
      const ids = getSelectedManualIpoIds();
      if (ids.length === 0) {
        alert('Please select at least one IPO.');
        if (select) select.value = '';
        return;
      }

      try {
        const res = await fetch(API_BASE + '/manual-ipos/bulk/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids, status }),
        });
        const json = await res.json();
        if (res.ok) {
          showToast(json.message || \`Updated status for \${ids.length} IPO(s)\`, 'success');
          clearManualIpoSelection();
          fetchManualIpos();
          fetchRecentDashboardIpos();
        } else {
          alert('Bulk status update failed: ' + (json.message || res.statusText));
        }
      } catch (err) {
        alert('Bulk status update error: ' + err.message);
      } finally {
        if (select) select.value = '';
      }
    }

    async function bulkPublishSelectedIpos() {
      const ids = getSelectedManualIpoIds();
      if (ids.length === 0) {
        alert('Please select at least one IPO.');
        return;
      }
      if (!confirm(\`Publish \${ids.length} selected IPO(s)?\`)) return;

      try {
        const res = await fetch(API_BASE + '/manual-ipos/bulk/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        });
        const json = await res.json();
        if (res.ok) {
          showToast(json.message || \`Published \${ids.length} IPO(s)\`, 'success');
          clearManualIpoSelection();
          fetchManualIpos();
          fetchRecentDashboardIpos();
        } else {
          alert('Bulk publish failed: ' + (json.message || res.statusText));
        }
      } catch (err) {
        alert('Bulk publish error: ' + err.message);
      }
    }

    async function bulkUnpublishSelectedIpos() {
      const ids = getSelectedManualIpoIds();
      if (ids.length === 0) {
        alert('Please select at least one IPO.');
        return;
      }
      if (!confirm(\`Unpublish \${ids.length} selected IPO(s) (revert to Draft)?\`)) return;

      try {
        const res = await fetch(API_BASE + '/manual-ipos/bulk/unpublish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        });
        const json = await res.json();
        if (res.ok) {
          showToast(json.message || \`Unpublished \${ids.length} IPO(s)\`, 'success');
          clearManualIpoSelection();
          fetchManualIpos();
          fetchRecentDashboardIpos();
        } else {
          alert('Bulk unpublish failed: ' + (json.message || res.statusText));
        }
      } catch (err) {
        alert('Bulk unpublish error: ' + err.message);
      }
    }

    async function bulkArchiveSelectedIpos() {
      const ids = getSelectedManualIpoIds();
      if (ids.length === 0) {
        alert('Please select at least one IPO.');
        return;
      }
      if (!confirm(\`Archive \${ids.length} selected IPO(s)?\`)) return;

      try {
        const res = await fetch(API_BASE + '/manual-ipos/bulk/archive', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        });
        const json = await res.json();
        if (res.ok) {
          showToast(json.message || \`Archived \${ids.length} IPO(s)\`, 'success');
          clearManualIpoSelection();
          fetchManualIpos();
          fetchRecentDashboardIpos();
        } else {
          alert('Bulk archive failed: ' + (json.message || res.statusText));
        }
      } catch (err) {
        alert('Bulk archive error: ' + err.message);
      }
    }

    async function bulkDeleteSelectedIpos() {
      const ids = getSelectedManualIpoIds();
      if (ids.length === 0) {
        alert('Please select at least one IPO.');
        return;
      }
      if (!confirm(\`⚠️ PERMANENT DELETE\\n\\nAre you sure you want to permanently delete \${ids.length} selected IPO(s)? This action CANNOT be undone.\`)) return;

      try {
        const res = await fetch(API_BASE + '/manual-ipos/bulk/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids }),
        });
        const json = await res.json();
        if (res.ok) {
          showToast(json.message || \`Deleted \${ids.length} IPO(s)\`, 'success');
          clearManualIpoSelection();
          fetchManualIpos();
          fetchRecentDashboardIpos();
        } else {
          alert('Bulk delete failed: ' + (json.message || res.statusText));
        }
      } catch (err) {
        alert('Bulk delete error: ' + err.message);
      }
    }

    function showToast(message, type = 'success') {
      let container = document.getElementById('console-toast-container');
      if (!container) {
        container = document.createElement('div');
        container.id = 'console-toast-container';
        container.style.position = 'fixed';
        container.style.bottom = '24px';
        container.style.right = '24px';
        container.style.zIndex = '999999';
        container.style.display = 'flex';
        container.style.flexDirection = 'column';
        container.style.gap = '8px';
        container.style.pointerEvents = 'none';
        document.body.appendChild(container);
      }

      const toast = document.createElement('div');
      toast.style.padding = '10px 16px';
      toast.style.borderRadius = '8px';
      toast.style.fontSize = '13px';
      toast.style.fontWeight = '600';
      toast.style.boxShadow = '0 4px 14px rgba(0,0,0,0.18)';
      toast.style.transition = 'all 0.25s cubic-bezier(0.16, 1, 0.3, 1)';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(12px)';
      toast.style.pointerEvents = 'auto';

      if (type === 'success') {
        toast.style.backgroundColor = '#10B981';
        toast.style.color = '#FFFFFF';
      } else if (type === 'warning') {
        toast.style.backgroundColor = '#D97706';
        toast.style.color = '#FFFFFF';
      } else if (type === 'error') {
        toast.style.backgroundColor = '#EF4444';
        toast.style.color = '#FFFFFF';
      } else {
        toast.style.backgroundColor = '#1E293B';
        toast.style.color = '#FFFFFF';
      }

      toast.textContent = message;
      container.appendChild(toast);

      requestAnimationFrame(() => {
        toast.style.opacity = '1';
        toast.style.transform = 'translateY(0)';
      });

      const duration = type === 'warning' ? 5000 : 2500;
      setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(12px)';
        setTimeout(() => toast.remove(), 300);
      }, duration);
    }

    function onLogoError(img) {
      img.style.display = 'none';
      if (img.nextElementSibling) img.nextElementSibling.style.display = 'flex';
    }

    function renderStatusSelect(id, currentStatus) {
      const norm = (currentStatus || 'DRAFT').toUpperCase();
      let statusPillClass = norm.toLowerCase();
      if (norm === 'ALLOTMENT_COMPLETED' || norm === 'ALLOTMENT_OUT') statusPillClass = 'allotment-completed';
      else if (norm === 'ALLOTMENT_PENDING' || norm === 'ALLOTMENT_AWAITED' || norm === 'ALLOTMENT_AWAITING') statusPillClass = 'allotment-pending';
      else if (norm === 'CLOSED') statusPillClass = 'closed';
      else if (norm === 'LISTING_PENDING' || norm === 'LISTED') statusPillClass = 'listed';
      else if (norm === 'CLOSING_TODAY') statusPillClass = 'closing-today';
      else if (norm === 'UPCOMING') statusPillClass = 'upcoming';
      else if (norm === 'OPEN') statusPillClass = 'open';

      return \`
        <select class="status-pill-select \${statusPillClass}" 
                data-prev-status="\${norm}" 
                onclick="event.stopPropagation()" 
                onchange="updateRowLifecycleStatus('\${id}', this.value, this, event)"
                title="Change lifecycle status">
          <option value="OPEN" \${norm === 'OPEN' ? 'selected' : ''}>Live Now</option>
          <option value="CLOSING_TODAY" \${norm === 'CLOSING_TODAY' ? 'selected' : ''}>Closing Today</option>
          <option value="UPCOMING" \${norm === 'UPCOMING' ? 'selected' : ''}>Upcoming</option>
          <option value="CLOSED" \${norm === 'CLOSED' ? 'selected' : ''}>Closed</option>
          <option value="ALLOTMENT_PENDING" \${(norm === 'ALLOTMENT_PENDING' || norm === 'ALLOTMENT_AWAITED' || norm === 'ALLOTMENT_AWAITING') ? 'selected' : ''}>Allotment Awaiting</option>
          <option value="ALLOTMENT_COMPLETED" \${(norm === 'ALLOTMENT_COMPLETED' || norm === 'ALLOTMENT_OUT') ? 'selected' : ''}>Allotment Out</option>
          <option value="LISTED" \${(norm === 'LISTED' || norm === 'LISTING_PENDING') ? 'selected' : ''}>Listed</option>
          <option value="DRAFT" \${norm === 'DRAFT' ? 'selected' : ''}>Draft</option>
        </select>
      \`;
    }

    async function updateRowLifecycleStatus(id, newStatus, selectEl, event) {
      if (event) event.stopPropagation();
      if (!id || !newStatus) return;

      const prevStatus = selectEl.getAttribute('data-prev-status') || selectEl.value;
      selectEl.classList.add('saving');

      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: newStatus }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'HTTP ' + res.status);
        }

        const resJson = await res.json().catch(() => null);
        const updatedIpo = resJson && resJson.data ? resJson.data : resJson;

        selectEl.setAttribute('data-prev-status', newStatus);
        const norm = newStatus.toUpperCase();
        let statusPillClass = norm.toLowerCase();
        if (norm === 'ALLOTMENT_COMPLETED' || norm === 'ALLOTMENT_OUT') {
          statusPillClass = 'allotment-completed';
        } else if (norm === 'ALLOTMENT_PENDING' || norm === 'ALLOTMENT_AWAITED' || norm === 'ALLOTMENT_AWAITING') {
          statusPillClass = 'allotment-pending';
        } else if (norm === 'CLOSING_TODAY') {
          statusPillClass = 'closing-today';
        }
        selectEl.className = 'status-pill-select ' + statusPillClass;

        const label = norm === 'ALLOTMENT_COMPLETED' ? 'Allotment Out' : (norm === 'ALLOTMENT_PENDING' || norm === 'ALLOTMENT_AWAITED' || norm === 'ALLOTMENT_AWAITING') ? 'Allotment Awaiting' : norm === 'CLOSING_TODAY' ? 'Closing Today' : norm === 'OPEN' ? 'Live Now' : norm;
        if (updatedIpo && updatedIpo.publicationStatus && updatedIpo.publicationStatus !== 'PUBLISHED') {
          showToast('Status updated to ' + label + ' (IPO is ' + updatedIpo.publicationStatus + ' — publish it to reflect in app)', 'warning');
        } else {
          showToast('Status updated to ' + label, 'success');
        }

        if (typeof fetchKpis === 'function') fetchKpis();
      } catch (err) {
        console.error('Failed to update status:', err);
        alert('Failed to update status: ' + (err.message || err));
        selectEl.value = prevStatus;
        const prevNorm = prevStatus.toUpperCase();
        let prevClass = prevNorm.toLowerCase();
        if (prevNorm === 'ALLOTMENT_COMPLETED' || prevNorm === 'ALLOTMENT_OUT') prevClass = 'allotment-completed';
        else if (prevNorm === 'ALLOTMENT_PENDING' || prevNorm === 'ALLOTMENT_AWAITED' || prevNorm === 'ALLOTMENT_AWAITING') prevClass = 'allotment-pending';
        else if (prevNorm === 'CLOSING_TODAY') prevClass = 'closing-today';
        selectEl.className = 'status-pill-select ' + prevClass;
      } finally {
        selectEl.classList.remove('saving');
      }
    }

    async function fetchRecentDashboardIpos() {
      try {
        const res = await fetch(API_BASE + '/manual-ipos?limit=10');
        const json = await res.json();
        const items = json.data?.items || json.items || [];
        const tbody = document.getElementById('dashboard-recent-table-body');
        if (!tbody) return;

        if (items.length === 0) {
          tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 24px; color:var(--text-muted);">No recent IPO records found.</td></tr>';
          return;
        }

        tbody.innerHTML = items.map(item => {
          return \`
            <tr class="clickable-row" onclick="editManualIpo('\${item.id}')" title="Click to view/edit details">
              <td><strong>\${item.legalName || 'N/A'}</strong><br/><span style="font-size:11px; color:var(--text-muted)">\${item.symbol || 'No Symbol'}</span></td>
              <td>\${item.marketSegment || 'MAINBOARD'}</td>
              <td onclick="event.stopPropagation()">\${renderStatusSelect(item.id, item.status)}</td>
              <td><span class="status-pill \${item.publicationStatus === 'PUBLISHED' ? 'published' : 'upcoming'}">\${item.publicationStatus || 'DRAFT'}</span></td>
              <td>₹\${item.priceBandLow || 0} - ₹\${item.priceBandHigh || 0}</td>
              <td style="font-size:12px;">\${item.openDate || 'TBD'} to \${item.closeDate || 'TBD'}</td>
              <td onclick="event.stopPropagation()" style="text-align:center;">
                \${renderTableRowActionIcons(item.id)}
              </td>
            </tr>
          \`;
        }).join('');
      } catch (err) {
        console.error('Dashboard recent fetch error:', err);
        const tbody = document.getElementById('dashboard-recent-table-body');
        if (tbody) {
          tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 24px; color:red;">Failed to load recent IPO records.</td></tr>';
        }
      }
    }

    let currentStatusFilter = 'OPEN';
    let currentManualSort = 'smart';
    let currentManualOrder = 'desc';
    let currentManualPage = 1;
    let currentManualLimit = 50;
    let currentManualTotal = 0;
    let currentManualTotalPages = 1;

    function onManualPageSizeChange(newLimit) {
      currentManualLimit = parseInt(newLimit, 10) || 50;
      currentManualPage = 1;
      const topSelect = document.getElementById('man-page-size');
      if (topSelect) topSelect.value = String(currentManualLimit);
      const bottomSelect = document.getElementById('man-page-size-bottom');
      if (bottomSelect) bottomSelect.value = String(currentManualLimit);
      fetchManualIpos();
    }

    function onManualPubFilterChange() {
      currentManualPage = 1;
      fetchManualIpos();
    }

    function goToManualPage(page) {
      if (page < 1 || page > currentManualTotalPages || page === currentManualPage) return;
      currentManualPage = page;
      fetchManualIpos();
    }

    function onManualSortChange() {
      const select = document.getElementById('man-sort-by');
      if (select) {
        currentManualSort = select.value;
        if (currentManualSort === 'companyName' || currentManualSort === 'openDate' || currentManualSort === 'closeDate') {
          currentManualOrder = 'asc';
        } else {
          currentManualOrder = 'desc';
        }
        currentManualPage = 1;
        updateSortOrderButtonUI();
        fetchManualIpos();
      }
    }

    function toggleManualSortOrder() {
      currentManualOrder = currentManualOrder === 'asc' ? 'desc' : 'asc';
      currentManualPage = 1;
      updateSortOrderButtonUI();
      fetchManualIpos();
    }

    function updateSortOrderButtonUI() {
      const icon = document.getElementById('sort-order-icon');
      const text = document.getElementById('sort-order-text');
      if (icon) icon.textContent = currentManualOrder === 'asc' ? '↑' : '↓';
      if (text) text.textContent = currentManualOrder === 'asc' ? 'Asc' : 'Desc';
    }

    function updateManualTabCounts(counts) {
      if (!counts) return;
      const st = counts.statuses || {};
      const pb = counts.publication || {};

      const setBadge = (id, cnt) => {
        const el = document.getElementById(id);
        if (el) el.textContent = cnt !== undefined && cnt !== null ? cnt : '0';
      };

      setBadge('count-pill-OPEN', st.OPEN || 0);
      setBadge('count-pill-UPCOMING', st.UPCOMING || 0);
      setBadge('count-pill-CLOSED', st.CLOSED || 0);
      setBadge('count-pill-ALLOTMENT_PENDING', st.ALLOTMENT_PENDING || 0);
      setBadge('count-pill-ALLOTMENT_COMPLETED', st.ALLOTMENT_COMPLETED || 0);
      setBadge('count-pill-LISTED', st.LISTED || 0);
      setBadge('count-pill-ALL', st.ALL || 0);

      const navBadge = document.getElementById('nav-manual-count');
      if (navBadge) {
        navBadge.textContent = st.ALL || 0;
      }

      // Update dashboard KPI stats
      const kpiTotal = document.getElementById('kpi-total');
      if (kpiTotal) kpiTotal.textContent = st.ALL || 0;
      const kpiPub = document.getElementById('kpi-published');
      if (kpiPub) kpiPub.textContent = pb.PUBLISHED || 0;
      const kpiOpen = document.getElementById('kpi-open');
      if (kpiOpen) kpiOpen.textContent = st.OPEN || 0;
      const kpiDrafts = document.getElementById('kpi-drafts');
      if (kpiDrafts) kpiDrafts.textContent = pb.DRAFT || 0;

      // Update publication filter options
      const pubSelect = document.getElementById('man-filter-pub');
      if (pubSelect && pubSelect.options) {
        if (pubSelect.options[0]) pubSelect.options[0].text = 'All Publication States (' + (pb.ALL || 0) + ')';
        if (pubSelect.options[1]) pubSelect.options[1].text = 'Published (' + (pb.PUBLISHED || 0) + ')';
        if (pubSelect.options[2]) pubSelect.options[2].text = 'Draft (' + (pb.DRAFT || 0) + ')';
        if (pubSelect.options[3]) pubSelect.options[3].text = 'Archived (' + (pb.ARCHIVED || 0) + ')';
      }
    }

    function setStatusFilter(filterKey) {
      currentStatusFilter = filterKey;
      currentManualPage = 1;
      ['OPEN', 'UPCOMING', 'CLOSED', 'ALLOTMENT_PENDING', 'ALLOTMENT_COMPLETED', 'LISTED', 'ALL'].forEach(k => {
        const btn = document.getElementById('pill-filter-' + k);
        if (btn) {
          if (k === filterKey) btn.classList.add('active');
          else btn.classList.remove('active');
        }
      });
      const checkBtn = document.getElementById('btn-check-allotment-awaited');
      if (checkBtn) {
        checkBtn.style.display = (filterKey === 'ALLOTMENT_PENDING' || filterKey === 'ALLOTMENT_AWAITED') ? 'inline-flex' : 'none';
      }
      const selectEl = document.getElementById('man-filter-status');
      if (selectEl) selectEl.value = filterKey;
      fetchManualIpos();
    }

    function switchToManualWithFilter(filterKey) {
      switchTab('manual');
      if (filterKey) {
        setStatusFilter(filterKey);
      }
    }

    async function triggerCheckAllotmentAwaited() {
      const btn = document.getElementById('btn-check-allotment-awaited');
      if (!btn || btn.disabled) return;

      const originalHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span style="display:inline-block; width:12px; height:12px; border:2px solid #fff; border-right-color:transparent; border-radius:50%; animation:spin 0.6s linear infinite; margin-right:6px;"></span><span>Checking Registrars...</span>';

      try {
        const res = await fetch(API_BASE + '/allotment/check-awaited', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.message || 'HTTP ' + res.status);
        }

        const raw = await res.json();
        const data = raw.data || raw;
        const total = data.totalChecked || 0;
        const updated = data.totalUpdated || 0;

        if (updated > 0) {
          showToast('Checked ' + total + ' IPO(s): ' + updated + ' transitioned to Allotment Out!', 'success');
        } else {
          showToast('Checked ' + total + ' IPO(s): No new allotment results found yet.', 'info');
        }

        await fetchManualIpos();
        if (typeof fetchKpis === 'function') fetchKpis();
      } catch (err) {
        console.error('Allotment check error:', err);
        showToast('Allotment check failed: ' + (err.message || err), 'error');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = originalHtml;
          if (window.feather) feather.replace();
        }
      }
    }

    function onStatusSelectChange(val) {
      setStatusFilter(val || 'ALL');
    }

    async function fetchManualIpos(targetPage) {
      try {
        if (typeof targetPage === 'number') {
          currentManualPage = targetPage;
        }
        const q = document.getElementById('man-search-q').value;
        const pub = document.getElementById('man-filter-pub').value;
        const filterKey = currentStatusFilter;

        let statusParam = '';
        if (filterKey === 'OPEN') {
          statusParam = 'OPEN,CLOSING_TODAY';
        } else if (filterKey === 'CLOSED') {
          statusParam = 'CLOSED';
        } else if (filterKey === 'ALLOTMENT_PENDING' || filterKey === 'ALLOTMENT_AWAITED') {
          statusParam = 'ALLOTMENT_PENDING';
        } else if (filterKey === 'ALLOTMENT_COMPLETED' || filterKey === 'ALLOTMENT_OUT') {
          statusParam = 'ALLOTMENT_COMPLETED';
        } else if (filterKey === 'UPCOMING') {
          statusParam = 'UPCOMING';
        } else if (filterKey === 'LISTED') {
          statusParam = 'LISTED,LISTING_PENDING';
        } else if (filterKey && filterKey !== 'ALL') {
          statusParam = filterKey;
        }

        const query = new URLSearchParams({ page: currentManualPage, limit: currentManualLimit });
        if (q) query.set('q', q);
        if (pub) query.set('publicationStatus', pub);
        if (statusParam) query.set('status', statusParam);
        if (currentManualSort) query.set('sort', currentManualSort);
        if (currentManualOrder) query.set('order', currentManualOrder);

        const res = await fetch(API_BASE + '/manual-ipos?' + query.toString());
        const json = await res.json();
        const dataObj = json.data || json;
        const items = dataObj.items || [];
        const counts = dataObj.counts || json.counts;
        const pagination = dataObj.pagination || json.pagination || {
          page: currentManualPage,
          limit: currentManualLimit,
          total: items.length,
          totalPages: Math.max(1, Math.ceil(items.length / currentManualLimit))
        };

        currentManualPage = pagination.page || 1;
        currentManualLimit = pagination.limit || currentManualLimit;
        currentManualTotal = pagination.total !== undefined ? pagination.total : items.length;
        currentManualTotalPages = pagination.totalPages || Math.max(1, Math.ceil(currentManualTotal / currentManualLimit));

        if (counts) {
          updateManualTabCounts(counts);
        }

        const tbody = document.getElementById('manual-ipos-table-body');
        
        if (items.length === 0) {
          const totalAll = counts && counts.statuses ? counts.statuses.ALL : 0;
          if (currentStatusFilter && currentStatusFilter !== 'ALL' && totalAll > 0) {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 24px; color:var(--text-muted);">'
              + 'No Manual IPOs found matching "<strong>' + currentStatusFilter + '</strong>" filter (' + totalAll + ' IPOs exist across other statuses). '
              + '<button type="button" class="btn-secondary" onclick="setStatusFilter(\\\'ALL\\\')" style="margin-left:8px; font-size:12px; padding:3px 10px; cursor:pointer;">Switch to All Statuses (' + totalAll + ')</button>'
              + '</td></tr>';
          } else {
            tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding: 24px; color:var(--text-muted);">No Manual IPOs found matching filter.</td></tr>';
          }
          updateBulkSelectionBar();
          renderManualPagination();
          return;
        }

        tbody.innerHTML = items.map(item => {
          const compName = item.displayName || item.legalName || 'N/A';
          const initials = (compName.replace(/[^a-zA-Z0-9]/g, '').substring(0, 2) || 'IP').toUpperCase();
          const logoHtml = item.logoUrl
            ? '<div style="position:relative; width:36px; height:36px; flex-shrink:0;">'
                + '<img src="' + item.logoUrl + '" alt="" style="width:36px; height:36px; border-radius:8px; object-fit:contain; background:#ffffff; border:1px solid var(--border-color); padding:2px;" onerror="onLogoError(this)" />'
                + '<div style="display:none; width:36px; height:36px; border-radius:8px; background:linear-gradient(135deg, #4F46E5, #06B6D4); color:#ffffff; font-size:12px; font-weight:700; align-items:center; justify-content:center; box-shadow:0 1px 3px rgba(0,0,0,0.1); width:100%; height:100%;">' + initials + '</div>'
              + '</div>'
            : '<div style="width:36px; height:36px; border-radius:8px; background:linear-gradient(135deg, #4F46E5, #06B6D4); color:#ffffff; font-size:12px; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0; box-shadow:0 1px 3px rgba(0,0,0,0.1);">' + initials + '</div>';

          let updatedDisplay = '<span style="color:var(--text-muted); font-size:12px;">N/A</span>';
          if (item.updatedAt) {
            const d = new Date(item.updatedAt);
            if (!isNaN(d.getTime())) {
              const datePart = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
              const timePart = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
              const isoStr = d.toISOString();
              updatedDisplay = '<div title="' + isoStr + '" style="cursor:help;">'
                + '<div style="font-size:12px; font-weight:600; color:var(--text-main); line-height:1.3;">' + datePart + '</div>'
                + '<div style="font-size:11px; color:var(--text-muted); font-family:monospace; margin-top:2px;">' + timePart + '</div>'
                + '</div>';
            }
          }

          return \`
            <tr class="clickable-row" onclick="editManualIpo('\${item.id}')" title="Click to view/edit details">
              <td onclick="event.stopPropagation()" style="text-align:center;">
                <input type="checkbox" class="manual-ipo-checkbox" value="\${item.id}" onchange="updateBulkSelectionBar()" style="cursor:pointer; width:16px; height:16px;" />
              </td>
              <td>
                <div style="display:flex; align-items:center; gap:10px;">
                  \${logoHtml}
                  <div style="min-width:0;">
                    <strong style="display:block; font-size:13px; color:var(--text-main); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:220px;" title="\${item.legalName || ''}">\${compName}</strong>
                    <span style="font-size:11px; color:var(--text-muted);">\${item.symbol || 'No Symbol'}</span>
                  </div>
                </div>
              </td>
              <td>\${item.marketSegment || 'MAINBOARD'}</td>
              <td onclick="event.stopPropagation()">\${renderStatusSelect(item.id, item.status)}</td>
              <td><span class="status-pill \${item.publicationStatus === 'PUBLISHED' ? 'published' : 'upcoming'}">\${item.publicationStatus || 'DRAFT'}</span></td>
              <td>₹\${item.priceBandLow || 0} - ₹\${item.priceBandHigh || 0}</td>
              <td>\${updatedDisplay}</td>
              <td onclick="event.stopPropagation()" style="text-align:center;">
                \${renderTableRowActionIcons(item.id)}
              </td>
            </tr>
          \`;
        }).join('');
        updateBulkSelectionBar();
        renderManualPagination();
      } catch (err) {
        console.error('Fetch manual IPOs error:', err);
      }
    }

    function renderManualPagination() {
      const container = document.getElementById('manual-pagination-container');
      if (!container) return;

      if (currentManualTotal <= 0) {
        container.style.display = 'none';
        return;
      }

      // Show pagination if more than 50 records in tab OR multiple pages
      if (currentManualTotal > 50 || currentManualTotalPages > 1 || currentManualTotal > currentManualLimit) {
        container.style.display = 'flex';
      } else {
        container.style.display = 'none';
        return;
      }

      const startIdx = Math.min((currentManualPage - 1) * currentManualLimit + 1, currentManualTotal);
      const endIdx = Math.min(currentManualPage * currentManualLimit, currentManualTotal);

      const infoEl = document.getElementById('manual-pagination-info');
      if (infoEl) {
        infoEl.innerHTML = 'Showing <strong>' + startIdx + '</strong> to <strong>' + endIdx + '</strong> of <strong>' + currentManualTotal + '</strong> records' +
          (currentManualTotalPages > 1 ? ' <span style="opacity:0.75;">(Page ' + currentManualPage + ' of ' + currentManualTotalPages + ')</span>' : '');
      }

      const controlsEl = document.getElementById('manual-pagination-controls');
      if (!controlsEl) return;

      let html = '';

      // Prev Button
      const isPrevDisabled = currentManualPage <= 1;
      html += '<button type="button" class="pagination-btn" ' + (isPrevDisabled ? 'disabled' : 'onclick="goToManualPage(' + (currentManualPage - 1) + ')"') + ' title="Previous Page">' +
        '&#8592; Prev' +
        '</button>';

      // Page numbers with smart ellipsis
      const totalPages = currentManualTotalPages;
      const current = currentManualPage;

      if (totalPages <= 7) {
        for (let p = 1; p <= totalPages; p++) {
          const isActive = p === current;
          html += '<button type="button" class="pagination-btn ' + (isActive ? 'active' : '') + '" onclick="goToManualPage(' + p + ')">' + p + '</button>';
        }
      } else {
        // First page
        html += '<button type="button" class="pagination-btn ' + (current === 1 ? 'active' : '') + '" onclick="goToManualPage(1)">1</button>';

        if (current > 3) {
          html += '<span class="pagination-ellipsis">&#8230;</span>';
        }

        const start = Math.max(2, current - 1);
        const end = Math.min(totalPages - 1, current + 1);

        for (let p = start; p <= end; p++) {
          const isActive = p === current;
          html += '<button type="button" class="pagination-btn ' + (isActive ? 'active' : '') + '" onclick="goToManualPage(' + p + ')">' + p + '</button>';
        }

        if (current < totalPages - 2) {
          html += '<span class="pagination-ellipsis">&#8230;</span>';
        }

        // Last page
        html += '<button type="button" class="pagination-btn ' + (current === totalPages ? 'active' : '') + '" onclick="goToManualPage(' + totalPages + ')">' + totalPages + '</button>';
      }

      // Next Button
      const isNextDisabled = currentManualPage >= totalPages;
      html += '<button type="button" class="pagination-btn" ' + (isNextDisabled ? 'disabled' : 'onclick="goToManualPage(' + (currentManualPage + 1) + ')"') + ' title="Next Page">' +
        'Next &#8594;' +
        '</button>';

      controlsEl.innerHTML = html;
    }

    let debounceTimer;
    function debounceFetchManualIpos() {
      clearTimeout(debounceTimer);
      currentManualPage = 1;
      debounceTimer = setTimeout(fetchManualIpos, 300);
    }

    async function fetchExplorerIpos() {
      try {
        const q = document.getElementById('exp-search-q').value;
        const res = await fetch(API_BASE + '/ipos?limit=50' + (q ? '&q=' + encodeURIComponent(q) : ''));
        const json = await res.json();
        const items = json.data?.items || json.items || [];
        const tbody = document.getElementById('explorer-ipos-table-body');
        
        tbody.innerHTML = items.map(i => \`
          <tr>
            <td><strong>\${i.companyName || i.legalName}</strong><br/><span style="font-size:11px; color:var(--text-muted)">\${i.symbol || ''}</span></td>
            <td>\${i.marketSegment || 'MAINBOARD'}</td>
            <td><span class="status-pill open">\${i.status}</span></td>
            <td>₹\${i.priceBandLow || 0} - ₹\${i.priceBandHigh || 0}</td>
            <td><button class="btn-secondary" style="padding:4px 8px; font-size:11px;">View Detail</button></td>
          </tr>
        \`).join('');
      } catch (err) {
        console.error('Explorer load error:', err);
      }
    }

    function debounceFetchExplorerIpos() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(fetchExplorerIpos, 300);
    }

    function updateFormStatusSections() {
      const statusSelect = document.getElementById('form-status');
      const status = statusSelect ? statusSelect.value : '';
      const gmpBox = document.getElementById('section-gmp-box');
      const listingBox = document.getElementById('section-listing-box');

      if (status === 'LISTED') {
        if (gmpBox) gmpBox.style.display = 'none';
        if (listingBox) listingBox.style.display = 'block';
      } else {
        if (gmpBox) gmpBox.style.display = 'block';
        if (listingBox) listingBox.style.display = 'none';
      }
    }

    function escapeHtml(str) {
      if (!str) return '';
      return String(str).replace(/"/g, '&quot;');
    }

    function addAnchorInvestorRow(anchorName = '', sharesAllotted = '', amtCr = '', pctAllocated = '', pctOfIssue = '') {
      const tbody = document.getElementById('anchor-investors-tbody');
      if (!tbody) return;

      const noRow = document.getElementById('no-anchor-row');
      if (noRow) noRow.style.display = 'none';

      const rowCount = tbody.querySelectorAll('.anchor-row').length + 1;
      const tr = document.createElement('tr');
      tr.className = 'anchor-row';
      tr.innerHTML = \`
        <td style="text-align:center; font-weight:600; font-size:12px;" class="anchor-idx">\${rowCount}</td>
        <td>
          <input type="text" class="anchor-input-name" value="\${escapeHtml(anchorName)}" placeholder="e.g. KOTAK SPECIAL OPPORTUNITIES FUND" style="width:100%; padding:6px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main);" />
        </td>
        <td>
          <input type="number" class="anchor-input-shares" value="\${sharesAllotted ?? ''}" placeholder="e.g. 117898" oninput="calculateAnchorTotals()" style="width:100%; padding:6px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); text-align:right;" />
        </td>
        <td>
          <input type="number" step="0.01" class="anchor-input-amt" value="\${amtCr ?? ''}" placeholder="e.g. 7.97" oninput="calculateAnchorTotals()" style="width:100%; padding:6px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); text-align:right;" />
        </td>
        <td>
          <input type="number" step="0.01" class="anchor-input-pct-allocated" value="\${pctAllocated ?? ''}" placeholder="e.g. 11.04" oninput="calculateAnchorTotals()" style="width:100%; padding:6px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); text-align:right;" />
        </td>
        <td>
          <input type="number" step="0.01" class="anchor-input-pct-issue" value="\${pctOfIssue ?? ''}" placeholder="e.g. 4.97" oninput="calculateAnchorTotals()" style="width:100%; padding:6px 10px; font-size:12px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); text-align:right;" />
        </td>
        <td style="text-align:center;">
          <button type="button" class="btn-danger" onclick="removeAnchorInvestorRow(this)" style="padding:3px 8px; font-size:11px;">Delete</button>
        </td>
      \`;
      tbody.appendChild(tr);
      reindexAnchorRows();
    }

    function removeAnchorInvestorRow(btn) {
      const tr = btn.closest('tr');
      if (tr) tr.remove();
      reindexAnchorRows();
    }

    function calculateAnchorTotals() {
      const rows = document.querySelectorAll('#anchor-investors-tbody .anchor-row');
      let totalShares = 0;
      let totalAmt = 0;
      let totalPctAllocated = 0;
      let totalPctIssue = 0;

      rows.forEach(row => {
        const shares = parseInt(row.querySelector('.anchor-input-shares')?.value, 10);
        const amt = parseFloat(row.querySelector('.anchor-input-amt')?.value);
        const pctAlloc = parseFloat(row.querySelector('.anchor-input-pct-allocated')?.value);
        const pctIssue = parseFloat(row.querySelector('.anchor-input-pct-issue')?.value);

        if (!isNaN(shares)) totalShares += shares;
        if (!isNaN(amt)) totalAmt += amt;
        if (!isNaN(pctAlloc)) totalPctAllocated += pctAlloc;
        if (!isNaN(pctIssue)) totalPctIssue += pctIssue;
      });

      const elShares = document.getElementById('anchor-total-shares');
      const elAmt = document.getElementById('anchor-total-amt');
      const elPctAlloc = document.getElementById('anchor-total-pct-allocated');
      const elPctIssue = document.getElementById('anchor-total-pct-issue');

      if (elShares) elShares.textContent = totalShares ? totalShares.toLocaleString('en-IN') : '0';
      if (elAmt) elAmt.textContent = '₹' + totalAmt.toFixed(2);
      if (elPctAlloc) elPctAlloc.textContent = totalPctAllocated.toFixed(2) + '%';
      if (elPctIssue) elPctIssue.textContent = totalPctIssue.toFixed(2) + '%';
    }

    function toggleAnchorAccordion() {
      const body = document.getElementById('anchor-accordion-body');
      const icon = document.getElementById('anchor-accordion-icon');
      if (!body) return;
      const isHidden = body.style.display === 'none';
      body.style.display = isHidden ? 'block' : 'none';
      if (icon) icon.style.transform = isHidden ? 'rotate(0deg)' : 'rotate(-90deg)';
    }

    function openAnchorAccordion() {
      const body = document.getElementById('anchor-accordion-body');
      const icon = document.getElementById('anchor-accordion-icon');
      if (body) body.style.display = 'block';
      if (icon) icon.style.transform = 'rotate(0deg)';
    }

    function reindexAnchorRows() {
      const tbody = document.getElementById('anchor-investors-tbody');
      if (!tbody) return;
      const rows = tbody.querySelectorAll('.anchor-row');
      const noRow = document.getElementById('no-anchor-row');

      if (rows.length === 0) {
        if (noRow) noRow.style.display = 'table-row';
      } else {
        if (noRow) noRow.style.display = 'none';
        rows.forEach((row, idx) => {
          const idxCell = row.querySelector('.anchor-idx');
          if (idxCell) idxCell.textContent = idx + 1;
        });
      }
      const badge = document.getElementById('anchor-count-badge');
      if (badge) badge.textContent = rows.length + (rows.length === 1 ? ' investor' : ' investors');
      calculateAnchorTotals();
    }

    function getAnchorInvestorsFromForm() {
      const rows = document.querySelectorAll('#anchor-investors-tbody .anchor-row');
      const list = [];
      rows.forEach(row => {
        const nameVal = row.querySelector('.anchor-input-name')?.value?.trim();
        const sharesVal = parseInt(row.querySelector('.anchor-input-shares')?.value, 10);
        const amtVal = parseFloat(row.querySelector('.anchor-input-amt')?.value);
        const pctAllocVal = parseFloat(row.querySelector('.anchor-input-pct-allocated')?.value);
        const pctIssueVal = parseFloat(row.querySelector('.anchor-input-pct-issue')?.value);
        if (nameVal) {
          list.push({
            anchorName: nameVal,
            sharesAllotted: !isNaN(sharesVal) ? sharesVal : undefined,
            amtCr: !isNaN(amtVal) ? amtVal : undefined,
            pctAllocated: !isNaN(pctAllocVal) ? pctAllocVal : undefined,
            pctOfIssue: !isNaN(pctIssueVal) ? pctIssueVal : undefined,
          });
        }
      });
      return list;
    }

    function triggerAnchorCsvUpload() {
      const input = document.getElementById('anchor-csv-file-input');
      if (input) input.click();
    }

    function handleAnchorCsvFileSelect(evt) {
      const file = evt.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const text = e.target.result;
          parseAndAppendAnchorCsv(text);
          evt.target.value = '';
        } catch (err) {
          alert('Failed to parse CSV file: ' + err.message);
        }
      };
      reader.readAsText(file);
    }

    function parseCsvLine(text) {
      const result = [];
      let cell = '';
      let inQuotes = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '"') {
          inQuotes = !inQuotes;
        } else if (c === ',' && !inQuotes) {
          result.push(cell.trim());
          cell = '';
        } else {
          cell += c;
        }
      }
      result.push(cell.trim());
      return result;
    }

    function parseAndAppendAnchorCsv(csvText) {
      const rawLines = csvText.split(new RegExp('\\r?\\n')).filter(line => line.trim().length > 0);
      if (rawLines.length === 0) return;

      const headers = parseCsvLine(rawLines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9%]/g, ''));
      
      let nameIdx = headers.findIndex(h => h.includes('anchor') || h.includes('investor') || h.includes('name'));
      let sharesIdx = headers.findIndex(h => h.includes('share'));
      let amtIdx = headers.findIndex(h => h.includes('amt') || h.includes('amount') || h.includes('cr'));
      let pctAllocIdx = headers.findIndex(h => h.includes('alloc'));
      let pctIssueIdx = headers.findIndex(h => h.includes('issue'));

      if (nameIdx === -1 && headers.length > 0) nameIdx = 0;
      if (sharesIdx === -1 && headers.length > 1) sharesIdx = 1;
      if (amtIdx === -1 && headers.length > 2) amtIdx = 2;
      if (pctAllocIdx === -1 && headers.length > 3) pctAllocIdx = 3;
      if (pctIssueIdx === -1 && headers.length > 4) pctIssueIdx = 4;

      let addedCount = 0;
      for (let i = 1; i < rawLines.length; i++) {
        const cols = parseCsvLine(rawLines[i]);
        if (cols.length === 0 || !cols[nameIdx]) continue;

        const anchorName = cols[nameIdx].replace(/^["']|["']$/g, '').trim();
        if (!anchorName || anchorName.toLowerCase() === 'total' || anchorName.toLowerCase() === 'total:') continue;

        const parseCleanNum = (val) => {
          if (!val) return '';
          const cleaned = String(val).replace(/[^0-9.-]/g, '');
          return cleaned !== '' ? cleaned : '';
        };

        const sharesAllotted = sharesIdx !== -1 && cols[sharesIdx] ? parseCleanNum(cols[sharesIdx]) : '';
        const amtCr = amtIdx !== -1 && cols[amtIdx] ? parseCleanNum(cols[amtIdx]) : '';
        const pctAllocated = pctAllocIdx !== -1 && cols[pctAllocIdx] ? parseCleanNum(cols[pctAllocIdx]) : '';
        const pctOfIssue = pctIssueIdx !== -1 && cols[pctIssueIdx] ? parseCleanNum(cols[pctIssueIdx]) : '';

        addAnchorInvestorRow(anchorName, sharesAllotted, amtCr, pctAllocated, pctOfIssue);
        addedCount++;
      }

      if (addedCount > 0) {
        calculateAnchorTotals();
        alert('Successfully imported ' + addedCount + ' anchor investor(s) from CSV!');
      } else {
        alert('No valid anchor investor rows found in CSV file.');
      }
    }

    function getDocTypeTitle(type) {
      const titles = {
        'DRHP': 'DRHP Document',
        'RHP': 'RHP Document',
        'PROSPECTUS': 'Prospectus Document',
        'ANCHOR_LIST': 'Anchor List Document',
        'BASIS_OF_ALLOTMENT': 'Basis of Allotment Document',
        'OTHER': 'Other Document',
      };
      return titles[type] || (type ? type + ' Document' : 'Document');
    }

    function onDocTypeChange(selectEl) {
      const row = selectEl.closest('.doc-row');
      if (!row) return;
      const titleInput = row.querySelector('.doc-title-input');
      if (titleInput) {
        titleInput.value = getDocTypeTitle(selectEl.value);
      }
    }

    function addDocumentRow(docType = 'DRHP', title = '', sourceUrl = '', id = '') {
      const tbody = document.getElementById('documents-tbody');
      if (!tbody) return;
      const noRow = document.getElementById('no-documents-row');
      if (noRow) noRow.style.display = 'none';

      const row = document.createElement('tr');
      row.className = 'doc-row';
      if (id) row.setAttribute('data-id', String(id));

      const escAttr = (val) => String(val || '').replace(/"/g, '&quot;');

      const docTypes = [
        { value: 'DRHP', label: 'DRHP' },
        { value: 'RHP', label: 'RHP' },
        { value: 'PROSPECTUS', label: 'Prospectus' },
        { value: 'ANCHOR_LIST', label: 'Anchor Allocation' },
        { value: 'BASIS_OF_ALLOTMENT', label: 'Basis of Allotment' },
        { value: 'OTHER', label: 'Other' },
      ];

      const selType = String(docType || 'DRHP').toUpperCase();
      const typeOptionsHtml = docTypes.map(function(t) {
        return '<option value="' + t.value + '" ' + (selType === t.value ? 'selected' : '') + '>' + t.label + '</option>';
      }).join('');

      const resolvedTitle = title ? title : getDocTypeTitle(selType);

      row.innerHTML =
        '<td class="doc-row-index" style="text-align:center; font-weight:600; font-size:12px; color:var(--text-muted);">1</td>' +
        '<td><select class="doc-type-select" onchange="onDocTypeChange(this)" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%;">' +
        typeOptionsHtml +
        '</select></td>' +
        '<td><input type="text" class="doc-title-input" value="' + escAttr(resolvedTitle) + '" placeholder="e.g. RHP Document" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%;" /></td>' +
        '<td><input type="url" class="doc-url-input" value="' + escAttr(sourceUrl) + '" placeholder="https://..." style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%;" /></td>' +
        '<td style="text-align:center;"><button type="button" onclick="removeDocumentRow(this)" style="background:none; border:none; color:var(--danger); cursor:pointer; padding:4px;" title="Remove Document">✕</button></td>';

      tbody.appendChild(row);
      reindexDocumentRows();
    }

    function removeDocumentRow(btn) {
      const row = btn.closest('.doc-row');
      if (row) row.remove();
      reindexDocumentRows();
    }

    function reindexDocumentRows() {
      const tbody = document.getElementById('documents-tbody');
      if (!tbody) return;
      const rows = tbody.querySelectorAll('.doc-row');
      const noRow = document.getElementById('no-documents-row');
      if (rows.length === 0) {
        if (noRow) noRow.style.display = '';
      } else {
        if (noRow) noRow.style.display = 'none';
        rows.forEach((row, idx) => {
          const idxEl = row.querySelector('.doc-row-index');
          if (idxEl) idxEl.textContent = String(idx + 1);
        });
      }
    }

    function addFinancialRow(finData = {}) {
      const tbody = document.getElementById('financials-tbody');
      if (!tbody) return;
      const noRow = document.getElementById('no-financials-row');
      if (noRow) noRow.style.display = 'none';

      const row = document.createElement('tr');
      row.className = 'fin-row';
      if (finData.id) row.setAttribute('data-id', String(finData.id));

      const escAttr = (val) => (val !== null && val !== undefined ? String(val).replace(/"/g, '&quot;') : '');
      const numVal = (val) => (val !== null && val !== undefined && !isNaN(Number(val)) ? Number(val) : '');

      const fiscalPeriod = finData.fiscalPeriod || finData.fiscalYear || finData.period || '';
      let periodType = (finData.periodType || '').toUpperCase();
      if (!periodType) {
        if (/^(Q[1-4]|3M|6M|9M|H1|H2|QUARTER)/i.test(fiscalPeriod)) {
          periodType = 'QUARTERLY';
        } else {
          periodType = 'ANNUAL';
        }
      }

      const roe = numVal(finData.roePercentage ?? finData.roe);
      const patMargin = numVal(finData.patMarginPercent ?? finData.patMargin);
      let ebitdaMargin = numVal(finData.ebitdaMarginPercent ?? finData.ebitdaMargin);
      if (ebitdaMargin === '' && finData.ebitda != null && finData.totalRevenue != null && Number(finData.totalRevenue) > 0) {
        ebitdaMargin = ((Number(finData.ebitda) / Number(finData.totalRevenue)) * 100).toFixed(2);
      }
      const eps = numVal(finData.eps);
      const roce = numVal(finData.rocePercentage ?? finData.roce);
      const totalAssets = numVal(finData.totalAssets);
      const totalRevenue = numVal(finData.totalRevenue);
      const pat = numVal(finData.pat ?? finData.patNetProfit);
      const ebitda = numVal(finData.ebitda);
      const netWorth = numVal(finData.netWorth);

      row.innerHTML =
        '<td class="fin-row-index" style="text-align:center; font-weight:600; font-size:12px; color:var(--text-muted);">1</td>' +
        '<td><input type="text" class="fin-period-input" value="' + escAttr(fiscalPeriod) + '" placeholder="e.g. FY24" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:80px;" /></td>' +
        '<td><select class="fin-period-type-select" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:90px;">' +
        '<option value="ANNUAL" ' + (periodType === 'ANNUAL' ? 'selected' : '') + '>ANNUAL</option>' +
        '<option value="QUARTERLY" ' + (periodType === 'QUARTERLY' ? 'selected' : '') + '>QUARTERLY</option>' +
        '</select></td>' +
        '<td><input type="number" step="0.01" class="fin-roe-input" value="' + escAttr(roe) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:70px; text-align:right;" /></td>' +
        '<td><input type="number" step="0.01" class="fin-pat-margin-input" value="' + escAttr(patMargin) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:75px; text-align:right;" /></td>' +
        '<td><input type="number" step="0.01" class="fin-ebitda-margin-input" value="' + escAttr(ebitdaMargin) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:75px; text-align:right;" /></td>' +
        '<td><input type="number" step="0.01" class="fin-eps-input" value="' + escAttr(eps) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:65px; text-align:right;" /></td>' +
        '<td><input type="number" step="0.01" class="fin-roce-input" value="' + escAttr(roce) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:70px; text-align:right;" /></td>' +
        '<td><input type="number" step="0.01" class="fin-assets-input" value="' + escAttr(totalAssets) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:85px; text-align:right;" /></td>' +
        '<td><input type="number" step="0.01" class="fin-revenue-input" value="' + escAttr(totalRevenue) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:85px; text-align:right;" /></td>' +
        '<td><input type="number" step="0.01" class="fin-pat-input" value="' + escAttr(pat) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:85px; text-align:right;" /></td>' +
        '<td><input type="number" step="0.01" class="fin-ebitda-input" value="' + escAttr(ebitda) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:85px; text-align:right;" /></td>' +
        '<td><input type="number" step="0.01" class="fin-networth-input" value="' + escAttr(netWorth) + '" placeholder="0.00" style="padding:6px 8px; border-radius:6px; border:1px solid var(--border-color); background:var(--bg-hover); color:var(--text-main); font-size:12px; width:100%; min-width:85px; text-align:right;" /></td>' +
        '<td style="text-align:center;"><button type="button" onclick="removeFinancialRow(this)" style="background:none; border:none; color:var(--danger); cursor:pointer; padding:4px;" title="Remove Financial Period">✕</button></td>';

      tbody.appendChild(row);
      reindexFinancialRows();
    }

    function removeFinancialRow(btn) {
      const row = btn.closest('.fin-row');
      if (row) row.remove();
      reindexFinancialRows();
    }

    function reindexFinancialRows() {
      const tbody = document.getElementById('financials-tbody');
      if (!tbody) return;
      const rows = tbody.querySelectorAll('.fin-row');
      const noRow = document.getElementById('no-financials-row');
      if (rows.length === 0) {
        if (noRow) noRow.style.display = 'table-row';
      } else {
        if (noRow) noRow.style.display = 'none';
        rows.forEach((row, idx) => {
          const idxEl = row.querySelector('.fin-row-index');
          if (idxEl) idxEl.textContent = String(idx + 1);
        });
      }
      const badge = document.getElementById('financials-count-badge');
      if (badge) badge.textContent = rows.length + (rows.length === 1 ? ' period' : ' periods');
    }

    function getFinancialsFromForm() {
      const tbody = document.getElementById('financials-tbody');
      if (!tbody) return undefined;
      const rows = tbody.querySelectorAll('.fin-row');
      if (rows.length === 0) return [];

      const list = [];
      const seenKeys = new Set();
      let hasDuplicate = false;
      let duplicatePeriodName = '';
      let missingPeriodFound = false;

      // Reset any previous input highlight borders
      rows.forEach(r => {
        const periodInp = r.querySelector('.fin-period-input');
        if (periodInp) periodInp.style.borderColor = 'var(--border-color)';
      });

      rows.forEach(r => {
        const id = r.getAttribute('data-id') || undefined;
        const periodInp = r.querySelector('.fin-period-input');
        const periodVal = periodInp?.value?.trim() || '';
        const periodTypeVal = (r.querySelector('.fin-period-type-select')?.value || 'ANNUAL').trim().toUpperCase();
        const roeVal = parseFloat(r.querySelector('.fin-roe-input')?.value);
        const patMarginVal = parseFloat(r.querySelector('.fin-pat-margin-input')?.value);
        const ebitdaMarginVal = parseFloat(r.querySelector('.fin-ebitda-margin-input')?.value);
        const epsVal = parseFloat(r.querySelector('.fin-eps-input')?.value);
        const roceVal = parseFloat(r.querySelector('.fin-roce-input')?.value);
        const assetsVal = parseFloat(r.querySelector('.fin-assets-input')?.value);
        const revenueVal = parseFloat(r.querySelector('.fin-revenue-input')?.value);
        const patVal = parseFloat(r.querySelector('.fin-pat-input')?.value);
        const ebitdaVal = parseFloat(r.querySelector('.fin-ebitda-input')?.value);
        const netWorthVal = parseFloat(r.querySelector('.fin-networth-input')?.value);

        const hasAnyNum = [roeVal, patMarginVal, ebitdaMarginVal, epsVal, roceVal, assetsVal, revenueVal, patVal, ebitdaVal, netWorthVal].some(v => !isNaN(v));

        if (!periodVal && hasAnyNum) {
          missingPeriodFound = true;
          if (periodInp) periodInp.style.borderColor = 'var(--danger)';
          return;
        }

        if (periodVal) {
          const key = periodVal.toUpperCase() + '_' + periodTypeVal;
          if (seenKeys.has(key)) {
            hasDuplicate = true;
            duplicatePeriodName = periodVal + ' (' + periodTypeVal + ')';
            if (periodInp) periodInp.style.borderColor = 'var(--danger)';
          }
          seenKeys.add(key);

          list.push({
            id,
            fiscalPeriod: periodVal,
            periodType: periodTypeVal,
            roePercentage: !isNaN(roeVal) ? roeVal : undefined,
            patMarginPercent: !isNaN(patMarginVal) ? patMarginVal : undefined,
            ebitdaMarginPercent: !isNaN(ebitdaMarginVal) ? ebitdaMarginVal : undefined,
            eps: !isNaN(epsVal) ? epsVal : undefined,
            rocePercentage: !isNaN(roceVal) ? roceVal : undefined,
            totalAssets: !isNaN(assetsVal) ? assetsVal : undefined,
            totalRevenue: !isNaN(revenueVal) ? revenueVal : undefined,
            pat: !isNaN(patVal) ? patVal : undefined,
            ebitda: !isNaN(ebitdaVal) ? ebitdaVal : undefined,
            netWorth: !isNaN(netWorthVal) ? netWorthVal : undefined,
          });
        }
      });

      if (missingPeriodFound) {
        alert('Please specify a Fiscal Period (e.g. FY24) for every financial row that contains data.');
        return null;
      }

      if (hasDuplicate) {
        alert('Duplicate financial period detected: "' + duplicatePeriodName + '". Each fiscal period and period type combination must be unique.');
        return null;
      }

      return list;
    }

    function getDocumentsFromForm() {
      const tbody = document.getElementById('documents-tbody');
      if (!tbody) return [];
      const rows = tbody.querySelectorAll('.doc-row');
      const docs = [];
      rows.forEach(r => {
        const docId = r.getAttribute('data-id') || undefined;
        const typeSelect = r.querySelector('.doc-type-select');
        const titleInput = r.querySelector('.doc-title-input');
        const urlInput = r.querySelector('.doc-url-input');
        const documentType = typeSelect ? typeSelect.value : 'OTHER';
        const fileName = titleInput ? titleInput.value.trim() : '';
        const sourceUrl = urlInput ? urlInput.value.trim() : '';
        if (sourceUrl || documentType === 'ANCHOR_LIST') {
          docs.push({
            id: docId,
            documentType,
            fileName: fileName || undefined,
            title: fileName || undefined,
            sourceUrl: sourceUrl || undefined,
            url: sourceUrl || undefined
          });
        }
      });
      return docs;
    }

    function renderDocumentsTable(ipoData) {
      const tbody = document.getElementById('documents-tbody');
      if (tbody) {
        tbody.querySelectorAll('.doc-row').forEach(r => r.remove());
      }
      let loadedAny = false;
      if (ipoData && Array.isArray(ipoData.documents) && ipoData.documents.length > 0) {
        ipoData.documents.forEach(d => {
          const url = d.sourceUrl || d.documentUrl || d.url;
          if (url || d.title || d.documentType) {
            const title = d.title || getDocTypeTitle(d.documentType);
            addDocumentRow(d.documentType || 'OTHER', title, url ? String(url).trim() : '', d.id || '');
            loadedAny = true;
          }
        });
      }
      if (!loadedAny && ipoData) {
        if (ipoData.drhpUrl && String(ipoData.drhpUrl).trim()) {
          addDocumentRow('DRHP', 'DRHP Document', String(ipoData.drhpUrl).trim());
          loadedAny = true;
        }
        if (ipoData.rhpUrl && String(ipoData.rhpUrl).trim()) {
          addDocumentRow('RHP', 'RHP Document', String(ipoData.rhpUrl).trim());
          loadedAny = true;
        }
        if (ipoData.prospectusUrl && String(ipoData.prospectusUrl).trim()) {
          addDocumentRow('PROSPECTUS', 'Prospectus Document', String(ipoData.prospectusUrl).trim());
          loadedAny = true;
        }
        if (ipoData.anchorListUrl && String(ipoData.anchorListUrl).trim()) {
          addDocumentRow('ANCHOR_LIST', 'Anchor List Document', String(ipoData.anchorListUrl).trim());
          loadedAny = true;
        }
      }
      reindexDocumentRows();
    }

    function normalizeRegistrarAliasForChip(rawVal) {
      if (!rawVal) return '';
      var upper = String(rawVal).trim().toUpperCase();
      var clean = upper.replace(/[^A-Z0-9]/g, '');
      if (!clean) return '';
      if (clean.indexOf('KFIN') !== -1 || clean.indexOf('KARVY') !== -1) return 'KFINTECH';
      if (clean.indexOf('MUFG') !== -1 || clean.indexOf('LINKINTIME') !== -1 || (clean.indexOf('LINK') !== -1 && clean.indexOf('INTIME') !== -1)) return 'MUFG_INTIME';
      if (clean.indexOf('BIGSHARE') !== -1) return 'BIGSHARE';
      if (clean.indexOf('MAASHITLA') !== -1) return 'MAASHITLA';
      if (clean.indexOf('SKYLINE') !== -1) return 'SKYLINE';
      if (clean.indexOf('PURVA') !== -1) return 'PURVA';
      if (clean.indexOf('CAMEO') !== -1) return 'CAMEO';
      if (clean.indexOf('INTEGRATED') !== -1) return 'INTEGRATED';
      if (clean.indexOf('ALANKIT') !== -1) return 'ALANKIT';
      if (clean.indexOf('BEETAL') !== -1) return 'BEETAL';
      if (clean.indexOf('MUDRA') !== -1) return 'MUDRA';
      if (clean.indexOf('MAHESHWARI') !== -1 || clean === 'MDPL') return 'MAHESHWARI';
      if (clean.indexOf('DATAMATICS') !== -1) return 'DATAMATICS';
      if (clean.indexOf('VCCIPL') !== -1 || clean.indexOf('VENTURECAPITAL') !== -1) return 'VCCIPL';
      if (clean.indexOf('ANKIT') !== -1) return 'ANKIT';
      if (clean.indexOf('SKINFO') !== -1) return 'SK_INFO';
      if (clean.indexOf('SHAREX') !== -1) return 'SHAREX';
      if (clean.indexOf('NICHE') !== -1) return 'NICHE';
      if (clean.indexOf('SATELLITE') !== -1) return 'SATELLITE';
      if (clean.indexOf('ACCURATE') !== -1) return 'ACCURATE';
      if (clean.indexOf('MASSERVICES') !== -1 || clean === 'MAS') return 'MAS';
      if (clean.indexOf('MCSSHARE') !== -1 || clean === 'MCS') return 'MCS';
      return upper;
    }

    function syncRegistrarChipsFromInput() {
      var partVal = document.getElementById('part-reg-name')?.value || '';
      var allotVal = document.getElementById('allot-registrar-code')?.value || '';
      var partNorm = normalizeRegistrarAliasForChip(partVal);
      var allotNorm = normalizeRegistrarAliasForChip(allotVal);

      document.querySelectorAll('#part-reg-chips .registrar-chip').forEach(function(btn) {
        var chipCode = btn.getAttribute('data-reg-chip');
        if (partNorm && chipCode === partNorm) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });

      document.querySelectorAll('#allot-reg-chips .registrar-chip').forEach(function(btn) {
        var chipCode = btn.getAttribute('data-reg-chip');
        if (allotNorm && chipCode === allotNorm) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });
    }

    function selectRegistrarCodeChip(code, targetField) {
      var partInput = document.getElementById('part-reg-name');
      var allotInput = document.getElementById('allot-registrar-code');
      if (targetField === 'allot') {
        if (allotInput) allotInput.value = code;
        if (partInput && !partInput.value.trim()) partInput.value = code;
      } else {
        if (partInput) partInput.value = code;
        if (allotInput && !allotInput.value.trim()) allotInput.value = code;
      }
      updateAllotmentWarning();
      syncRegistrarChipsFromInput();
    }

    function updateAllotmentWarning() {
      const codeVal = document.getElementById('allot-registrar-ipo-code')?.value?.trim();
      const enabledChecked = document.getElementById('allot-enabled')?.checked ?? true;
      const registrarCodeVal = document.getElementById('allot-registrar-code')?.value?.trim();
      const banner = document.getElementById('allotment-warning-banner');

      if (banner) {
        if (enabledChecked && registrarCodeVal && !codeVal) {
          banner.style.display = 'block';
        } else {
          banner.style.display = 'none';
        }
      }
      syncRegistrarChipsFromInput();
    }

    // ==========================================
    // FIELD PROVENANCE VISUAL CODING & DETAILS
    // ==========================================

    let activeProvenancePopoverKey = null;

    function toggleProvenancePopover(fieldKey, event) {
      if (event) {
        event.stopPropagation();
        event.preventDefault();
      }
      const popover = document.getElementById('prov-popover-' + fieldKey);
      if (!popover) return;

      const isShowing = popover.style.display === 'block';

      // Close all open popovers first
      document.querySelectorAll('.prov-popover').forEach(el => {
        el.style.display = 'none';
      });

      if (!isShowing) {
        popover.style.display = 'block';
        activeProvenancePopoverKey = fieldKey;
      } else {
        activeProvenancePopoverKey = null;
      }
    }

    document.addEventListener('click', function(e) {
      if (!e.target.closest('.prov-indicator')) {
        document.querySelectorAll('.prov-popover').forEach(el => {
          el.style.display = 'none';
        });
        activeProvenancePopoverKey = null;
      }
    });

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') {
        document.querySelectorAll('.prov-popover').forEach(el => {
          el.style.display = 'none';
        });
        activeProvenancePopoverKey = null;
      }
    });

    function renderProvenanceBadgeHtml(fieldKey, provDto) {
      if (!provDto) {
        provDto = {
          status: 'NO_VERIFIED_DATA',
          statusLabel: 'No verified data',
          sourceLabel: 'Not available',
          confidence: null,
          hasConflict: false,
        };
      }

      const status = provDto.status || 'NO_VERIFIED_DATA';
      let badgeLabel = 'No verified data';
      let statusClass = 'NO_VERIFIED_DATA';

      if (status === 'IPOGURU') {
        badgeLabel = '🟢 IPOGuru';
        statusClass = 'IPOGURU';
      } else if (status === 'AI_ENRICHED') {
        badgeLabel = '🔵 AI Enriched · ' + (provDto.sourceLabel || 'SEBI Prospectus');
        statusClass = 'AI_ENRICHED';
      } else if (status === 'OFFICIAL_SOURCE') {
        badgeLabel = '🟣 Official · ' + (provDto.sourceLabel || 'Official');
        statusClass = 'OFFICIAL_SOURCE';
      } else if (status === 'MANUAL') {
        badgeLabel = '🟠 Manual';
        statusClass = 'MANUAL';
      } else if (status === 'CONFLICT_REVIEW') {
        badgeLabel = '🔴 Conflict / Review';
        statusClass = 'CONFLICT_REVIEW';
      } else {
        badgeLabel = '⚪ No verified data';
        statusClass = 'NO_VERIFIED_DATA';
      }

      // Format source popover details
      let detailsHtml = '';
      if (status === 'AI_ENRICHED') {
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Status:</span><span class="prov-popover-val" style="color:#2563EB;">AI Enriched</span></div>';
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Source Document:</span><span class="prov-popover-val">' + escapeHtml(provDto.sourceLabel || 'SEBI Statutory Filing') + '</span></div>';
        if (provDto.section) {
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Section:</span><span class="prov-popover-val">' + escapeHtml(provDto.section) + '</span></div>';
        }
        if (provDto.sourceUrl) {
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Source URL:</span><span class="prov-popover-val"><a href="' + escapeHtml(provDto.sourceUrl) + '" target="_blank" rel="noopener noreferrer">View Reference</a></span></div>';
        }
        if (provDto.documentHash) {
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Doc Hash:</span><span class="prov-popover-val" style="font-family:monospace; font-size:10px;">' + escapeHtml(provDto.documentHash.slice(0, 16)) + '...</span></div>';
        }
        if (provDto.confidence !== undefined && provDto.confidence !== null) {
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Confidence:</span><span class="prov-popover-val">' + Math.round(provDto.confidence * 100) + '%</span></div>';
        }
        if (provDto.model) {
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Model:</span><span class="prov-popover-val">' + escapeHtml(provDto.model) + '</span></div>';
        }
        if (provDto.extractedAt) {
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Extracted:</span><span class="prov-popover-val">' + new Date(provDto.extractedAt).toLocaleString() + '</span></div>';
        }
      } else if (status === 'IPOGURU') {
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Status:</span><span class="prov-popover-val" style="color:#16A34A;">IPOGuru Ingestion</span></div>';
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Source:</span><span class="prov-popover-val">IPOGuru v2 API</span></div>';
        if (provDto.retrievedAt) {
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Retrieved:</span><span class="prov-popover-val">' + new Date(provDto.retrievedAt).toLocaleString() + '</span></div>';
        }
      } else if (status === 'OFFICIAL_SOURCE') {
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Status:</span><span class="prov-popover-val" style="color:#9333EA;">Official Statutory</span></div>';
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Source:</span><span class="prov-popover-val">' + escapeHtml(provDto.sourceLabel || 'Exchange / SEBI') + '</span></div>';
        if (provDto.sourceUrl) {
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Reference:</span><span class="prov-popover-val"><a href="' + escapeHtml(provDto.sourceUrl) + '" target="_blank" rel="noopener noreferrer">View Reference</a></span></div>';
        }
        if (provDto.retrievedAt) {
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Retrieved:</span><span class="prov-popover-val">' + new Date(provDto.retrievedAt).toLocaleString() + '</span></div>';
        }
      } else if (status === 'MANUAL') {
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Status:</span><span class="prov-popover-val" style="color:#EA580C;">Manual / Admin Entry</span></div>';
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Source:</span><span class="prov-popover-val">' + escapeHtml(provDto.sourceLabel || 'Admin Console') + '</span></div>';
        if (provDto.extractedAt || provDto.retrievedAt) {
          const t = provDto.extractedAt || provDto.retrievedAt;
          detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Updated:</span><span class="prov-popover-val">' + new Date(t).toLocaleString() + '</span></div>';
        }
      } else if (status === 'CONFLICT_REVIEW') {
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Status:</span><span class="prov-popover-val" style="color:#DC2626; font-weight:700;">Conflicting Sources</span></div>';
        detailsHtml += '<div style="margin-top:4px; font-size:11px; color:var(--text-muted);">Multiple upstream sources provide disagreeing values. Requires admin verification.</div>';
        if (Array.isArray(provDto.conflictingSources) && provDto.conflictingSources.length > 0) {
          detailsHtml += '<div style="margin-top:6px; border-top:1px solid var(--border-color); padding-top:4px;">';
          provDto.conflictingSources.forEach(cs => {
            detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">' + escapeHtml(cs.sourceName) + ':</span><span class="prov-popover-val">' + escapeHtml(cs.value) + '</span></div>';
          });
          detailsHtml += '</div>';
        }
      } else {
        detailsHtml += '<div class="prov-popover-row"><span class="prov-popover-label">Status:</span><span class="prov-popover-val" style="color:var(--text-muted);">No Verified Data</span></div>';
        detailsHtml += '<div style="margin-top:4px; font-size:11px; color:var(--text-muted);">No authoritative or verified source provides data for this field.</div>';
      }

      return (
        '<div class="prov-badge ' + statusClass + '" data-field="' + fieldKey + '" onclick="toggleProvenancePopover(this.dataset.field, event)" title="Click to view provenance details">'
        + '<span class="prov-dot"></span>'
        + '<span>' + escapeHtml(badgeLabel) + '</span>'
        + '</div>'
        + '<div class="prov-popover" id="prov-popover-' + fieldKey + '">'
        + '<div class="prov-popover-header">'
        + '<span>Field Provenance</span>'
        + '<button type="button" data-field="' + fieldKey + '" onclick="toggleProvenancePopover(this.dataset.field, event)" style="background:none; border:none; color:var(--text-muted); cursor:pointer; font-size:13px; padding:0 2px;">✕</button>'
        + '</div>'
        + detailsHtml
        + '</div>'
      );
    }

    function renderAllFieldProvenances(fieldProvenanceMap) {
      const provMap = fieldProvenanceMap || {};
      const standardFieldKeys = [
        'legalName', 'displayName', 'cin', 'symbol', 'marketSegment', 'exchange',
        'status', 'publicationStatus', 'priceBandLow', 'priceBandHigh', 'lotSize',
        'issueSize', 'freshIssueSize', 'ofsSize', 'preIpoEps', 'postIpoEps',
        'preIpoPe', 'postIpoPe', 'preIpoPromoterHolding', 'postIpoPromoterHolding',
        'preIpoMarketCap', 'postIpoMarketCap', 'openDate', 'closeDate',
        'allotmentDate', 'refundDate', 'listingDate', 'logoUrl',
        'qibAllocationPct', 'niiAllocationPct', 'retailAllocationPct',
        'retailMinLots', 'retailMaxLots', 'retailMinShares', 'retailMaxShares',
        'retailMinAmount', 'retailMaxAmount',
        'registrarName', 'leadManagers', 'financials', 'gmp', 'subscription',
        'listingPrice', 'listingGainPct', 'profitAmount', 'profitPercentage'
      ];

      standardFieldKeys.forEach(key => {
        const el = document.getElementById('prov-for-' + key);
        if (!el) return;
        const prov = provMap[key];
        el.innerHTML = renderProvenanceBadgeHtml(key, prov);
      });
    }

    function openCreateModal() {
      currentIpoData = null;
      document.getElementById('manual-ipo-form').reset();
      document.getElementById('form-ipo-id').value = '';
      document.getElementById('form-freshIssueSize').value = '';
      document.getElementById('form-ofsSize').value = '';
      document.getElementById('form-preIpoEps').value = '';
      document.getElementById('form-postIpoEps').value = '';
      document.getElementById('form-preIpoPe').value = '';
      document.getElementById('form-postIpoPe').value = '';
      document.getElementById('form-preIpoPromoterHolding').value = '';
      document.getElementById('form-postIpoPromoterHolding').value = '';
      document.getElementById('form-preIpoMarketCap').value = '';
      document.getElementById('form-postIpoMarketCap').value = '';
      document.getElementById('allot-registrar-code').value = '';
      document.getElementById('allot-registrar-ipo-code').value = '';
      const allotEnabledEl = document.getElementById('allot-enabled');
      if (allotEnabledEl) allotEnabledEl.checked = true;
      updateAllotmentWarning();
      document.getElementById('cat-qib-pct').value = '';
      document.getElementById('cat-nii-pct').value = '';
      document.getElementById('cat-retail-pct').value = '';
      document.getElementById('cat-retail-min-lots').value = '';
      document.getElementById('cat-retail-max-lots').value = '';
      document.getElementById('cat-retail-min-shares').value = '';
      document.getElementById('cat-retail-max-shares').value = '';
      document.getElementById('cat-retail-min-amount').value = '';
      document.getElementById('cat-retail-max-amount').value = '';
      document.getElementById('part-reg-name').value = '';
      document.getElementById('part-reg-phone').value = '';
      document.getElementById('part-reg-email').value = '';
      document.getElementById('part-reg-website').value = '';
      document.getElementById('part-brlm-name').value = '';
      document.getElementById('gmp-amount').value = '';
      document.getElementById('gmp-percentage').value = '';
      document.getElementById('gmp-est-profit').value = '';
      document.getElementById('sub-qib').value = '';
      document.getElementById('sub-nii').value = '';
      document.getElementById('sub-retail').value = '';
      document.getElementById('sub-total').value = '';
      const finTbody = document.getElementById('financials-tbody');
      if (finTbody) {
        finTbody.querySelectorAll('.fin-row').forEach(r => r.remove());
      }
      reindexFinancialRows();
      const tbody = document.getElementById('anchor-investors-tbody');
      if (tbody) {
        tbody.querySelectorAll('.anchor-row').forEach(r => r.remove());
      }
      reindexAnchorRows();
      renderDocumentsTable(null);
      renderAllFieldProvenances(null);
      updateFormStatusSections();
      switchTab('manual-edit');
    }

    async function editManualIpo(id) {
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id);
        const json = await res.json();
        currentIpoData = json.data || json;
        
        renderAllFieldProvenances(currentIpoData.fieldProvenanceMap);
        
        document.getElementById('form-ipo-id').value = currentIpoData.id;
        document.getElementById('form-legalName').value = currentIpoData.legalName || currentIpoData.company?.legalName || '';
        document.getElementById('form-displayName').value = currentIpoData.displayName || currentIpoData.company?.displayName || '';
        document.getElementById('form-cin').value = currentIpoData.cin || currentIpoData.company?.cin || '';
        document.getElementById('form-symbol').value = currentIpoData.symbol || '';
        document.getElementById('form-marketSegment').value = currentIpoData.marketSegment || 'MAINBOARD';
        document.getElementById('form-exchange').value = currentIpoData.exchange || 'NSE';
        document.getElementById('form-status').value = currentIpoData.status || 'DRAFT';
        document.getElementById('form-publicationStatus').value = currentIpoData.publicationStatus || 'DRAFT';
        document.getElementById('form-priceBandLow').value = currentIpoData.priceBandLow || '';
        document.getElementById('form-priceBandHigh').value = currentIpoData.priceBandHigh || '';
        document.getElementById('form-lotSize').value = currentIpoData.lotSize || '';
        document.getElementById('form-issueSize').value = currentIpoData.issueSize || '';
        document.getElementById('form-freshIssueSize').value = currentIpoData.freshIssueSize ?? '';
        document.getElementById('form-ofsSize').value = currentIpoData.ofsSize ?? '';
        document.getElementById('form-openDate').value = currentIpoData.openDate ? currentIpoData.openDate.split('T')[0] : '';
        document.getElementById('form-closeDate').value = currentIpoData.closeDate ? currentIpoData.closeDate.split('T')[0] : '';
        document.getElementById('form-allotmentDate').value = currentIpoData.allotmentDate ? currentIpoData.allotmentDate.split('T')[0] : '';
        document.getElementById('form-refundDate').value = currentIpoData.refundDate ? currentIpoData.refundDate.split('T')[0] : '';
        document.getElementById('form-listingDate').value = currentIpoData.listingDate ? currentIpoData.listingDate.split('T')[0] : '';
        document.getElementById('form-logoUrl').value = currentIpoData.logoUrl || currentIpoData.company?.logoUrl || '';
        document.getElementById('form-listingPrice').value = currentIpoData.listingPrice ?? '';
        document.getElementById('form-listingGainPct').value = currentIpoData.listingGainPct ?? '';
        document.getElementById('form-profitAmount').value = currentIpoData.profitAmount ?? '';
        document.getElementById('form-profitPercentage').value = currentIpoData.profitPercentage ?? '';
        document.getElementById('form-preIpoEps').value = currentIpoData.preIpoEps ?? '';
        document.getElementById('form-postIpoEps').value = currentIpoData.postIpoEps ?? '';
        document.getElementById('form-preIpoPe').value = currentIpoData.preIpoPe ?? '';
        document.getElementById('form-postIpoPe').value = currentIpoData.postIpoPe ?? '';
        document.getElementById('form-preIpoPromoterHolding').value = currentIpoData.preIpoPromoterHolding ?? '';
        document.getElementById('form-postIpoPromoterHolding').value = currentIpoData.postIpoPromoterHolding ?? '';
        document.getElementById('form-preIpoMarketCap').value = currentIpoData.preIpoMarketCap ?? '';
        document.getElementById('form-postIpoMarketCap').value = currentIpoData.postIpoMarketCap ?? '';

        // Populate Offer Breakup & Retail Category Terms
        const offerCats = currentIpoData.offerCategories || [];
        const catQib = offerCats.find(c => c.category === 'QIB');
        const catNii = offerCats.find(c => c.category === 'NII');
        const catRetail = offerCats.find(c => c.category === 'RETAIL');

        document.getElementById('cat-qib-pct').value = catQib?.allocationPct ?? '';
        document.getElementById('cat-nii-pct').value = catNii?.allocationPct ?? '';
        document.getElementById('cat-retail-pct').value = catRetail?.allocationPct ?? '';
        document.getElementById('cat-retail-min-lots').value = catRetail?.minLots ?? '';
        document.getElementById('cat-retail-max-lots').value = catRetail?.maxLots ?? '';
        document.getElementById('cat-retail-min-shares').value = catRetail?.minShares ?? '';
        document.getElementById('cat-retail-max-shares').value = catRetail?.maxShares ?? '';
        document.getElementById('cat-retail-min-amount').value = catRetail?.minAmount ?? '';
        document.getElementById('cat-retail-max-amount').value = catRetail?.maxAmount ?? '';

        // Populate Participants (Registrar & Lead Managers)
        const participants = currentIpoData.participants || [];
        const regPart = participants.find(p => p.role === 'REGISTRAR');
        const brlmParts = participants.filter(p => p.role === 'BRLM' || p.role === 'CO_BRLM' || p.role === 'LEAD_MANAGER');

        document.getElementById('part-reg-name').value = regPart?.name ?? '';
        document.getElementById('part-reg-phone').value = regPart?.phone ?? '';
        document.getElementById('part-reg-email').value = regPart?.email ?? '';
        document.getElementById('part-reg-website').value = regPart?.website ?? '';
        document.getElementById('part-brlm-name').value = brlmParts.length > 0 ? brlmParts.map(b => b.name).join(', ') : '';

        // Populate Company Financials & Ratios (Multi-Period Table)
        const finTbody = document.getElementById('financials-tbody');
        if (finTbody) {
          finTbody.querySelectorAll('.fin-row').forEach(r => r.remove());
        }
        const financials = currentIpoData.financials || currentIpoData.company?.financials || [];
        if (Array.isArray(financials) && financials.length > 0) {
          financials.forEach(f => addFinancialRow(f));
        } else {
          reindexFinancialRows();
        }

        // Populate Subscription Observations
        const subs = currentIpoData.subscriptionObservations || [];
        const subQib = subs.find(s => s.category === 'QIB');
        const subNii = subs.find(s => s.category === 'NII');
        const subRetail = subs.find(s => s.category === 'RETAIL');
        const subTotal = subs.find(s => s.category === 'OTHER' || s.category === 'TOTAL');

        document.getElementById('sub-qib').value = subQib?.subscriptionMultiple ?? '';
        document.getElementById('sub-nii').value = subNii?.subscriptionMultiple ?? '';
        document.getElementById('sub-retail').value = subRetail?.subscriptionMultiple ?? '';
        document.getElementById('sub-total').value = subTotal?.subscriptionMultiple ?? '';

        const latestGmp = currentIpoData.latestGmp || currentIpoData.currentGmp || currentIpoData.gmp || (currentIpoData.gmpObservations && currentIpoData.gmpObservations[0]);
        if (latestGmp) {
          const amt = latestGmp.gmpAmount ?? latestGmp.gmp_amount ?? '';
          const pct = latestGmp.gmpPercentage ?? latestGmp.gmp_percent ?? '';
          const profit = latestGmp.estProfitPerLot ?? latestGmp.profit_per_lot ?? '';
          document.getElementById('gmp-amount').value = amt !== null && amt !== undefined ? amt : '';
          document.getElementById('gmp-percentage').value = pct !== null && pct !== undefined ? pct : '';
          document.getElementById('gmp-est-profit').value = profit !== null && profit !== undefined ? profit : '';
        } else {
          document.getElementById('gmp-amount').value = '';
          document.getElementById('gmp-percentage').value = '';
          document.getElementById('gmp-est-profit').value = '';
        }

        document.getElementById('allot-registrar-code').value = currentIpoData.allotmentConfig?.registrar || currentIpoData.allotmentConfig?.registrarCode || currentIpoData.allotmentRegistrarCode || '';
        document.getElementById('allot-registrar-ipo-code').value = currentIpoData.allotmentConfig?.registrarIpoCode || currentIpoData.allotmentRegistrarIpoCode || '';
        const allotEnabledEl = document.getElementById('allot-enabled');
        if (allotEnabledEl) {
          allotEnabledEl.checked = currentIpoData.allotmentConfig ? currentIpoData.allotmentConfig.enabled !== false : true;
        }
        updateAllotmentWarning();

        // Populate Anchor Investors Table
        const tbody = document.getElementById('anchor-investors-tbody');
        if (tbody) {
          tbody.querySelectorAll('.anchor-row').forEach(r => r.remove());
        }
        const anchors = currentIpoData.anchorInvestors || (currentIpoData.documents?.find(d => d.documentType === 'ANCHOR_LIST')?.extractionData)?.anchorInvestors || [];
        if (Array.isArray(anchors) && anchors.length > 0) {
          anchors.forEach(a => addAnchorInvestorRow(a.anchorName, a.sharesAllotted, a.amtCr, a.pctAllocated, a.pctOfIssue));
        } else {
          reindexAnchorRows();
        }

        renderDocumentsTable(currentIpoData);
        updateFormStatusSections();
        switchTab('manual-edit');
      } catch (err) {
        console.error('Error fetching manual IPO detail:', err);
      }
    }

    async function saveAllotmentConfig() {
      const id = document.getElementById('form-ipo-id').value;
      if (!id) { alert('Please save or select an IPO first before configuring allotment.'); return; }
      const registrarCode = document.getElementById('allot-registrar-code').value?.trim();
      const registrarIpoCode = document.getElementById('allot-registrar-ipo-code').value?.trim();
      const enabled = document.getElementById('allot-enabled')?.checked ?? true;
      if (!registrarCode) {
        alert('Please enter a Registrar Code (e.g. KFINTECH or MUFG_INTIME)');
        return;
      }
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id + '/allotment-config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ registrar: registrarCode, registrarCode, registrarIpoCode: registrarIpoCode || null, enabled })
        });
        if (!res.ok) throw new Error('Status ' + res.status);
        alert('Allotment checker configuration saved!');
      } catch (err) {
        alert('Failed to save allotment config: ' + err.message);
      }
    }

    function parseOptionalFloat(val) {
      if (val === null || val === undefined) return undefined;
      const trimmed = String(val).trim();
      if (trimmed === '') return undefined;
      const num = parseFloat(trimmed);
      return isNaN(num) ? undefined : num;
    }

    function parseOptionalInt(val) {
      if (val === null || val === undefined) return undefined;
      const trimmed = String(val).trim();
      if (trimmed === '') return undefined;
      const num = parseInt(trimmed, 10);
      return isNaN(num) ? undefined : num;
    }

    async function saveManualIpo() {
      const finList = getFinancialsFromForm();
      if (finList === null) return;

      const id = document.getElementById('form-ipo-id').value;
      const payload = {
        legalName: document.getElementById('form-legalName').value,
        displayName: document.getElementById('form-displayName').value,
        cin: document.getElementById('form-cin').value,
        symbol: document.getElementById('form-symbol').value,
        marketSegment: document.getElementById('form-marketSegment').value,
        exchange: document.getElementById('form-exchange').value,
        status: document.getElementById('form-status').value,
        publicationStatus: document.getElementById('form-publicationStatus').value,
        priceBandLow: parseOptionalFloat(document.getElementById('form-priceBandLow').value),
        priceBandHigh: parseOptionalFloat(document.getElementById('form-priceBandHigh').value),
        lotSize: parseOptionalInt(document.getElementById('form-lotSize').value),
        listingPrice: parseOptionalFloat(document.getElementById('form-listingPrice').value),
        listingGainPct: parseOptionalFloat(document.getElementById('form-listingGainPct').value),
        profitAmount: parseOptionalFloat(document.getElementById('form-profitAmount').value),
        profitPercentage: parseOptionalFloat(document.getElementById('form-profitPercentage').value),
        preIpoEps: parseOptionalFloat(document.getElementById('form-preIpoEps').value),
        postIpoEps: parseOptionalFloat(document.getElementById('form-postIpoEps').value),
        preIpoPe: parseOptionalFloat(document.getElementById('form-preIpoPe').value),
        postIpoPe: parseOptionalFloat(document.getElementById('form-postIpoPe').value),
        preIpoPromoterHolding: parseOptionalFloat(document.getElementById('form-preIpoPromoterHolding').value),
        postIpoPromoterHolding: parseOptionalFloat(document.getElementById('form-postIpoPromoterHolding').value),
        preIpoMarketCap: parseOptionalFloat(document.getElementById('form-preIpoMarketCap').value),
        postIpoMarketCap: parseOptionalFloat(document.getElementById('form-postIpoMarketCap').value),
        issueSize: parseOptionalFloat(document.getElementById('form-issueSize').value),
        freshIssueSize: parseOptionalFloat(document.getElementById('form-freshIssueSize').value),
        ofsSize: parseOptionalFloat(document.getElementById('form-ofsSize').value),
        openDate: document.getElementById('form-openDate').value || undefined,
        closeDate: document.getElementById('form-closeDate').value || undefined,
        allotmentDate: document.getElementById('form-allotmentDate').value || undefined,
        refundDate: document.getElementById('form-refundDate').value || undefined,
        listingDate: document.getElementById('form-listingDate').value || undefined,
        logoUrl: document.getElementById('form-logoUrl').value || undefined,
        anchorInvestors: getAnchorInvestorsFromForm(),
        financials: finList,
      };

      const docsFromForm = getDocumentsFromForm();
      payload.documents = docsFromForm;
      const drhpDoc = docsFromForm.find(d => d.documentType === 'DRHP');
      if (drhpDoc) payload.drhpUrl = drhpDoc.sourceUrl;
      const rhpDoc = docsFromForm.find(d => d.documentType === 'RHP');
      if (rhpDoc) payload.rhpUrl = rhpDoc.sourceUrl;
      const prospectusDoc = docsFromForm.find(d => d.documentType === 'PROSPECTUS');
      if (prospectusDoc) payload.prospectusUrl = prospectusDoc.sourceUrl;
      const anchorDoc = docsFromForm.find(d => d.documentType === 'ANCHOR_LIST');
      if (anchorDoc) payload.anchorListUrl = anchorDoc.sourceUrl;

      // Offer Categories
      const offerCategories = [];
      const qibPctVal = parseFloat(document.getElementById('cat-qib-pct').value);
      const niiPctVal = parseFloat(document.getElementById('cat-nii-pct').value);
      const retailPctVal = parseFloat(document.getElementById('cat-retail-pct').value);
      const retMinLotsVal = parseInt(document.getElementById('cat-retail-min-lots').value, 10);
      const retMaxLotsVal = parseInt(document.getElementById('cat-retail-max-lots').value, 10);
      const retMinSharesVal = parseInt(document.getElementById('cat-retail-min-shares').value, 10);
      const retMaxSharesVal = parseInt(document.getElementById('cat-retail-max-shares').value, 10);
      const retMinAmtVal = parseFloat(document.getElementById('cat-retail-min-amount').value);
      const retMaxAmtVal = parseFloat(document.getElementById('cat-retail-max-amount').value);

      if (!isNaN(qibPctVal)) offerCategories.push({ category: 'QIB', allocationPct: qibPctVal });
      if (!isNaN(niiPctVal)) offerCategories.push({ category: 'NII', allocationPct: niiPctVal });
      if (!isNaN(retailPctVal) || !isNaN(retMinLotsVal) || !isNaN(retMaxLotsVal) || !isNaN(retMinSharesVal) || !isNaN(retMaxSharesVal) || !isNaN(retMinAmtVal) || !isNaN(retMaxAmtVal)) {
        offerCategories.push({
          category: 'RETAIL',
          allocationPct: !isNaN(retailPctVal) ? retailPctVal : undefined,
          minLots: !isNaN(retMinLotsVal) ? retMinLotsVal : undefined,
          maxLots: !isNaN(retMaxLotsVal) ? retMaxLotsVal : undefined,
          minShares: !isNaN(retMinSharesVal) ? retMinSharesVal : undefined,
          maxShares: !isNaN(retMaxSharesVal) ? retMaxSharesVal : undefined,
          minAmount: !isNaN(retMinAmtVal) ? retMinAmtVal : undefined,
          maxAmount: !isNaN(retMaxAmtVal) ? retMaxAmtVal : undefined,
        });
      }
      payload.offerCategories = offerCategories;

      // Participants
      const participants = [];
      const regName = document.getElementById('part-reg-name').value?.trim();
      const regPhone = document.getElementById('part-reg-phone').value?.trim();
      const regEmail = document.getElementById('part-reg-email').value?.trim();
      const regWebsite = document.getElementById('part-reg-website').value?.trim();
      const brlmNameStr = document.getElementById('part-brlm-name').value?.trim();

      if (regName) {
        participants.push({
          role: 'REGISTRAR',
          name: regName,
          phone: regPhone || undefined,
          email: regEmail || undefined,
          website: regWebsite || undefined,
        });
      }
      if (brlmNameStr) {
        const names = brlmNameStr.split(',').map(s => s.trim()).filter(Boolean);
        names.forEach((name, idx) => {
          participants.push({
            role: 'BRLM',
            name,
            displayOrder: idx + 1,
          });
        });
      }
      payload.participants = participants;

      // Subscriptions
      const subscription = [];
      const subQibVal = parseFloat(document.getElementById('sub-qib').value);
      const subNiiVal = parseFloat(document.getElementById('sub-nii').value);
      const subRetailVal = parseFloat(document.getElementById('sub-retail').value);
      const subTotalVal = parseFloat(document.getElementById('sub-total').value);

      if (!isNaN(subQibVal)) subscription.push({ category: 'QIB', subscriptionMultiple: subQibVal });
      if (!isNaN(subNiiVal)) subscription.push({ category: 'NII', subscriptionMultiple: subNiiVal });
      if (!isNaN(subRetailVal)) subscription.push({ category: 'RETAIL', subscriptionMultiple: subRetailVal });
      if (!isNaN(subTotalVal)) subscription.push({ category: 'OTHER', subscriptionMultiple: subTotalVal });

      payload.subscription = subscription;

      const gmpAmtEl = document.getElementById('gmp-amount');
      const gmpPctEl = document.getElementById('gmp-percentage');
      const gmpEstEl = document.getElementById('gmp-est-profit');
      const gmpAmtStr = gmpAmtEl && gmpAmtEl.value ? gmpAmtEl.value.trim() : '';
      const gmpPctStr = gmpPctEl && gmpPctEl.value ? gmpPctEl.value.trim() : '';
      const gmpEstStr = gmpEstEl && gmpEstEl.value ? gmpEstEl.value.trim() : '';

      if (gmpAmtStr !== '' || gmpPctStr !== '' || gmpEstStr !== '') {
        const amt = parseFloat(gmpAmtStr);
        payload.gmp = {
          gmpAmount: !isNaN(amt) ? amt : 0,
          gmpPercentage: gmpPctStr !== '' && !isNaN(parseFloat(gmpPctStr)) ? parseFloat(gmpPctStr) : undefined,
          estProfitPerLot: gmpEstStr !== '' && !isNaN(parseFloat(gmpEstStr)) ? parseFloat(gmpEstStr) : undefined,
        };
      }

      const registrarCodeVal = document.getElementById('allot-registrar-code')?.value?.trim();
      const registrarIpoCodeVal = document.getElementById('allot-registrar-ipo-code')?.value?.trim();
      if (registrarCodeVal) {
        payload.allotmentConfig = {
          registrar: registrarCodeVal,
          registrarIpoCode: registrarIpoCodeVal || undefined,
        };
      }

      try {
        const method = id ? 'PATCH' : 'POST';
        const url = id ? API_BASE + '/manual-ipos/' + id : API_BASE + '/manual-ipos';
        const res = await fetch(url, {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });

        if (!res.ok) {
          let errMsg = 'Save failed with status ' + res.status;
          try {
            const errJson = await res.json();
            if (errJson && errJson.message) {
              errMsg = Array.isArray(errJson.message) ? errJson.message.join(', ') : errJson.message;
            }
          } catch {}
          throw new Error(errMsg);
        }
        alert('Manual IPO saved successfully!');
        switchTab('manual');
      } catch (err) {
        alert('Failed to save manual IPO: ' + err.message);
      }
    }

    async function publishCurrentIpo() {
      const id = document.getElementById('form-ipo-id').value;
      if (!id) {
        alert('Please save the IPO first before publishing.');
        return;
      }
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id + '/publish', { method: 'POST' });
        if (res.ok) { alert('Published to mobile live feed!'); switchTab('manual'); }
      } catch (err) { alert('Publish error: ' + err.message); }
    }

    async function unpublishCurrentIpo() {
      const id = document.getElementById('form-ipo-id').value;
      if (!id) {
        alert('Please save the IPO first before unpublishing.');
        return;
      }
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id + '/unpublish', { method: 'POST' });
        if (res.ok) { alert('Unpublished!'); switchTab('manual'); }
      } catch (err) { alert('Unpublish error: ' + err.message); }
    }

    async function archiveCurrentIpo() {
      const id = document.getElementById('form-ipo-id').value;
      if (!id) {
        alert('Please save the IPO first before archiving.');
        return;
      }
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id + '/archive', { method: 'POST' });
        if (res.ok) { alert('Archived IPO!'); switchTab('manual'); }
      } catch (err) { alert('Archive error: ' + err.message); }
    }

    async function deleteCurrentIpo() {
      const id = document.getElementById('form-ipo-id').value;
      if (!id) {
        alert('No IPO selected to delete.');
        return;
      }
      if (!confirm('Are you sure you want to permanently delete this IPO? This action cannot be undone.')) return;
      try {
        const res = await fetch(API_BASE + '/manual-ipos/' + id, { method: 'DELETE' });
        if (res.ok) {
          alert('IPO deleted successfully!');
          switchTab('manual');
        } else {
          const err = await res.json().catch(() => ({}));
          alert('Delete failed: ' + (err.message || res.statusText));
        }
      } catch (err) {
        alert('Delete error: ' + err.message);
      }
    }

    function formatApiError(error) {
      if (!error) {
        return 'Unknown error occurred';
      }

      if (error instanceof Error) {
        return error.message;
      }

      if (typeof error === 'string') {
        return error;
      }

      if (typeof error === 'object') {
        const e = error;

        if (e.response && e.response.data) {
          return formatApiError(e.response.data);
        }

        if (e.data) {
          return formatApiError(e.data);
        }

        if (e.error && typeof e.error === 'object') {
          return formatApiError(e.error);
        }

        if (Array.isArray(e.message)) {
          return e.message.join('\\n');
        }

        if (Array.isArray(e.errors)) {
          return e.errors.map(function(err) {
            return typeof err === 'object' ? formatApiError(err) : String(err);
          }).join('\\n');
        }

        if (e.details) {
          const detailsStr = typeof e.details === 'object' ? JSON.stringify(e.details, null, 2) : String(e.details);
          if (typeof e.message === 'string' && e.message.trim()) {
            return e.message + '\\n' + detailsStr;
          }
          return detailsStr;
        }

        if (typeof e.message === 'string' && e.message.trim()) {
          return e.message;
        }

        if (typeof e.error === 'string' && e.error.trim()) {
          return e.error;
        }

        try {
          return JSON.stringify(e, null, 2);
        } catch {
          return 'Unknown JSON import error';
        }
      }

      return String(error);
    }

    function triggerJsonImportForCurrentIpo() {
      const input = document.getElementById('json-detail-file-input');
      if (input) input.click();
    }

    function triggerJsonImport() {
      const input = document.getElementById('json-detail-file-input') || document.getElementById('json-file-input');
      if (input) input.click();
    }

    window._isOverwriteMode = false;

    function closeJsonImportModal() {
      const modal = document.getElementById('json-import-modal-overlay');
      if (modal) modal.style.display = 'none';
      window._pendingJsonPayload = null;
      window._pendingPreviewData = null;
      window._pendingDetailIpoId = null;
      window._pendingRowTargetIpoId = null;
      window._isOverwriteMode = false;
      const cb = document.getElementById('json-overwrite-confirm-checkbox');
      if (cb) cb.checked = false;
      const container = document.getElementById('json-overwrite-confirm-container');
      if (container) container.style.display = 'none';
      setJsonImportModeUi(false);
    }

    function setJsonImportModeUi(isOverwrite) {
      window._isOverwriteMode = isOverwrite;
      const btnFill = document.getElementById('btn-mode-fill');
      const btnOvr = document.getElementById('btn-mode-overwrite');
      const badge = document.getElementById('json-mode-badge');
      const desc = document.getElementById('json-mode-desc');

      if (isOverwrite) {
        if (btnFill) { btnFill.style.background = 'transparent'; btnFill.style.color = 'var(--text-muted)'; }
        if (btnOvr) { btnOvr.style.background = '#EC4899'; btnOvr.style.color = '#fff'; }
        if (badge) {
          badge.textContent = 'Authoritative Overwrite Mode';
          badge.style.background = 'rgba(236,72,153,0.15)';
          badge.style.color = '#EC4899';
        }
        if (desc) {
          desc.innerHTML = 'Opt-in authoritative mode: Explicitly supplied non-null values (including <strong>0</strong>) will overwrite existing database records upon confirmation. Omitted and null values will never clear fields.';
        }
      } else {
        if (btnFill) { btnFill.style.background = '#10B981'; btnFill.style.color = '#fff'; }
        if (btnOvr) { btnOvr.style.background = 'transparent'; btnOvr.style.color = 'var(--text-muted)'; }
        if (badge) {
          badge.textContent = 'Fill Missing Data Mode';
          badge.style.background = 'rgba(16,185,129,0.15)';
          badge.style.color = '#10B981';
        }
        if (desc) {
          desc.innerHTML = 'Default non-destructive mode: Only empty or missing fields will be populated. Existing values (including <strong>0</strong> and <strong>false</strong>) are strictly preserved and never overwritten.';
        }
      }
    }

    async function setJsonImportMode(isOverwrite) {
      setJsonImportModeUi(isOverwrite);
      await reloadJsonImportPreview();
    }

    function handleOverwriteCheckboxChange(checkbox) {
      const btnConfirm = document.getElementById('btn-confirm-json-import');
      if (btnConfirm) {
        btnConfirm.disabled = !checkbox.checked;
      }
    }

    async function reloadJsonImportPreview() {
      if (!window._pendingJsonPayload) return;
      const btnConfirm = document.getElementById('btn-confirm-json-import');
      const btnText = document.getElementById('btn-confirm-json-text');
      if (btnConfirm) btnConfirm.disabled = true;
      if (btnText) btnText.textContent = 'Calculating Preview...';

      try {
        const response = await fetch(API_BASE + '/manual-ipos/import-json/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            payload: window._pendingJsonPayload,
            overwriteExisting: window._isOverwriteMode === true,
          })
        });

        const rawText = await response.text();
        const body = rawText ? JSON.parse(rawText) : null;
        if (!response.ok) {
          throw body || { statusCode: response.status, message: response.statusText };
        }

        const previewData = body.data || body;
        window._pendingPreviewData = previewData;
        renderJsonImportPreview(previewData);
      } catch (err) {
        alert('Failed to update import preview:\\n' + formatApiError(err));
      }
    }

    function escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    function handleJsonDetailFileSelect(evt) {
      const file = evt.target.files[0];
      if (!file) return;
      const currentIpoId = window._pendingRowTargetIpoId || document.getElementById('form-ipo-id')?.value;

      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          let jsonPayload = JSON.parse(e.target.result);

          // If payload is wrapped in { data: ... }, unwrap it
          if (jsonPayload && typeof jsonPayload === 'object' && !Array.isArray(jsonPayload) && jsonPayload.data && typeof jsonPayload.data === 'object') {
            jsonPayload = jsonPayload.data;
          }

          // If triggered inside IPO Details or from table row with an active IPO ID, bind target IPO ID if not explicitly specified
          if (currentIpoId) {
            window._pendingDetailIpoId = currentIpoId;
            if (Array.isArray(jsonPayload)) {
              if (jsonPayload.length === 1) {
                if (!jsonPayload[0].id && !jsonPayload[0].ipoId && !jsonPayload[0].targetIpoId) {
                  jsonPayload[0].id = currentIpoId;
                } else if (window._pendingRowTargetIpoId) {
                  jsonPayload[0].targetIpoId = currentIpoId;
                }
              }
            } else if (typeof jsonPayload === 'object' && jsonPayload !== null) {
              if (!jsonPayload.id && !jsonPayload.ipoId && !jsonPayload.targetIpoId) {
                jsonPayload.id = currentIpoId;
              } else if (window._pendingRowTargetIpoId) {
                jsonPayload.targetIpoId = currentIpoId;
              }
            }
          } else {
            window._pendingDetailIpoId = null;
          }

          window._pendingJsonPayload = jsonPayload;
          window._isOverwriteMode = false;
          setJsonImportModeUi(false);

          const response = await fetch(API_BASE + '/manual-ipos/import-json/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              payload: jsonPayload,
              overwriteExisting: false,
            })
          });
          const rawText = await response.text();
          let body;
          try {
            body = rawText ? JSON.parse(rawText) : null;
          } catch {
            body = rawText;
          }

          if (!response.ok) {
            throw body || {
              statusCode: response.status,
              message: response.statusText,
            };
          }

          const previewData = body.data || body;
          window._pendingPreviewData = previewData;
          renderJsonImportPreview(previewData);

          const modal = document.getElementById('json-import-modal-overlay');
          if (modal) modal.style.display = 'flex';
        } catch (err) {
          alert('Failed to parse or preview JSON file:\\n' + formatApiError(err));
        } finally {
          evt.target.value = '';
        }
      };
      reader.readAsText(file);
    }

    function handleJsonFileSelect(evt) {
      return handleJsonDetailFileSelect(evt);
    }

    function handleJsonFieldCheckboxChange(changedEl) {
      if (changedEl && changedEl.closest) {
        const label = changedEl.closest('.json-field-label');
        if (label) {
          label.style.opacity = changedEl.checked ? '1' : '0.45';
        }
      }

      const allCheckboxes = document.querySelectorAll('.json-field-checkbox');
      const checkedBoxes = document.querySelectorAll('.json-field-checkbox:checked');
      const totalChecked = checkedBoxes.length;
      const totalAvailable = allCheckboxes.length;

      const selCountEl = document.getElementById('json-preview-selected-fields-count');
      if (selCountEl) selCountEl.textContent = totalChecked;

      const totalFieldsEl = document.getElementById('json-preview-total-fields-count');
      if (totalFieldsEl) totalFieldsEl.textContent = totalAvailable;

      const btnConfirm = document.getElementById('btn-confirm-json-import');
      const btnText = document.getElementById('btn-confirm-json-text');
      const isOverwrite = window._isOverwriteMode === true;

      if (totalChecked === 0 && totalAvailable > 0) {
        if (btnConfirm) btnConfirm.disabled = true;
        if (btnText) btnText.textContent = 'No Fields Selected';
      } else {
        if (isOverwrite) {
          const overwritesCheckbox = document.getElementById('json-overwrite-confirm-checkbox');
          const overwritesTotal = window._pendingPreviewData?.fieldsToOverwriteTotal || 0;
          if (overwritesTotal > 0 && (!overwritesCheckbox || !overwritesCheckbox.checked)) {
            if (btnConfirm) btnConfirm.disabled = true;
          } else {
            if (btnConfirm) btnConfirm.disabled = false;
          }
          if (btnText) btnText.textContent = 'Confirm & Apply ' + totalChecked + ' Selected Change(s)';
        } else {
          if (btnConfirm) btnConfirm.disabled = false;
          if (btnText) btnText.textContent = 'Confirm & Populate ' + totalChecked + ' Selected Field(s)';
        }
      }
    }
    window.handleJsonFieldCheckboxChange = handleJsonFieldCheckboxChange;

    function toggleAllJsonFields(checked) {
      document.querySelectorAll('.json-field-checkbox').forEach(function(cb) {
        cb.checked = checked;
        const label = cb.closest('.json-field-label');
        if (label) label.style.opacity = checked ? '1' : '0.45';
      });
      handleJsonFieldCheckboxChange();
    }
    window.toggleAllJsonFields = toggleAllJsonFields;

    function toggleIpoFields(ipoId, checked) {
      document.querySelectorAll('.json-field-checkbox[data-ipo-id="' + ipoId + '"]').forEach(function(cb) {
        cb.checked = checked;
        const label = cb.closest('.json-field-label');
        if (label) label.style.opacity = checked ? '1' : '0.45';
      });
      handleJsonFieldCheckboxChange();
    }
    window.toggleIpoFields = toggleIpoFields;

    function renderJsonImportPreview(data) {
      document.getElementById('json-preview-total').textContent = data.totalRecords || 0;
      document.getElementById('json-preview-matched').textContent = data.matchedCount || 0;
      document.getElementById('json-preview-fields-count').textContent = data.fieldsToFillTotal || 0;
      document.getElementById('json-preview-overwrites-count').textContent = data.fieldsToOverwriteTotal || 0;
      document.getElementById('json-preview-unmatched').textContent = data.unmatchedCount || 0;

      let totalConflicts = 0;
      if (Array.isArray(data.items)) {
        totalConflicts = data.items.reduce((acc, it) => acc + (it.conflictCount || 0), 0);
      }
      const conflictsEl = document.getElementById('json-preview-conflicts-count');
      if (conflictsEl) conflictsEl.textContent = totalConflicts;

      const isOverwrite = window._isOverwriteMode === true;
      const overwritesTotal = data.fieldsToOverwriteTotal || 0;
      const fillsTotal = data.fieldsToFillTotal || 0;
      const totalChanges = overwritesTotal + fillsTotal;

      const toolbar = document.getElementById('json-preview-selection-toolbar');
      if (toolbar) {
        toolbar.style.display = totalChanges > 0 ? 'flex' : 'none';
      }

      const listContainer = document.getElementById('json-preview-list');
      if (!listContainer) return;

      if (!data.items || data.items.length === 0) {
        listContainer.innerHTML = '<div style="text-align:center; padding:24px; color:var(--text-muted);">No records found.</div>';
        return;
      }

      listContainer.innerHTML = data.items.map(function(item, itemIdx) {
        let statusBadge = '';
        let borderColor = 'var(--border-color)';
        if (item.matchStatus === 'MATCHED') {
          statusBadge = '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:12px; background:rgba(16,185,129,0.15); color:#10B981;">MATCHED</span>';
          borderColor = 'rgba(16,185,129,0.3)';
        } else if (item.matchStatus === 'AMBIGUOUS') {
          statusBadge = '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:12px; background:rgba(239,68,68,0.15); color:#EF4444;">AMBIGUOUS</span>';
          borderColor = 'rgba(239,68,68,0.3)';
        } else {
          statusBadge = '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:12px; background:rgba(245,158,11,0.15); color:#F59E0B;">UNMATCHED</span>';
          borderColor = 'rgba(245,158,11,0.3)';
        }

        const ipoIdVal = item.targetIpoId || item.inputIpoId || String(itemIdx);

        let toFillHtml = '';
        if (item.fieldsToFill && item.fieldsToFill.length > 0) {
          const chips = item.fieldsToFill.map(function(f) {
            const valStr = typeof f.newValue === 'object' ? JSON.stringify(f.newValue) : escapeHtml(f.newValue);
            const fieldKey = f.key || (f.section ? f.section + '.' + f.field : f.field);
            const isOvr = f.status === 'OVERWRITTEN';
            const bg = isOvr ? 'rgba(236,72,153,0.1)' : 'rgba(16,185,129,0.1)';
            const border = isOvr ? 'rgba(236,72,153,0.3)' : 'rgba(16,185,129,0.25)';

            let content = '';
            if (isOvr) {
              const oldStr = typeof f.oldValue === 'object' ? JSON.stringify(f.oldValue) : escapeHtml(f.oldValue);
              content = '<strong>' + escapeHtml(f.field) + '</strong>: <span style="text-decoration:line-through; color:#EF4444;">' + oldStr + '</span> &rarr; <span style="color:#10B981; font-weight:700;">' + valStr + '</span>';
            } else {
              content = '<strong>' + escapeHtml(f.field) + '</strong>: <span style="color:#10B981;">' + valStr + '</span>';
            }

            return '<label class="json-field-label" style="display:inline-flex; align-items:center; gap:6px; font-size:11px; padding:4px 9px; border-radius:6px; background:' + bg + '; border:1px solid ' + border + '; color:var(--text-main); cursor:pointer; user-select:none; transition:opacity 0.15s ease;">'
              + '<input type="checkbox" class="json-field-checkbox" data-ipo-id="' + escapeHtml(ipoIdVal) + '" data-field-key="' + escapeHtml(fieldKey) + '" checked onchange="handleJsonFieldCheckboxChange(this)" style="cursor:pointer; accent-color:#10B981; width:13px; height:13px; margin:0;" />'
              + '<span>' + content + '</span>'
              + '</label>';
          }).join('');

          const fillTitle = isOverwrite
            ? 'FIELDS TO UPDATE (' + item.fieldsToFill.length + '):'
            : 'FIELDS TO BE POPULATED (' + item.fieldsToFill.length + '):';

          toFillHtml = '<div style="margin-top:8px;">'
            + '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px; flex-wrap:wrap; gap:6px;">'
            + '<div style="font-size:11px; font-weight:700; color:' + (isOverwrite ? '#EC4899' : '#10B981') + ';">' + fillTitle + '</div>'
            + '<div style="display:flex; gap:6px;">'
            + '<button type="button" onclick="toggleIpoFields(\\'' + escapeHtml(ipoIdVal) + '\\', true)" style="background:transparent; border:1px solid var(--border-color); color:var(--text-muted); padding:1px 6px; border-radius:4px; font-size:10px; cursor:pointer;">Select All</button>'
            + '<button type="button" onclick="toggleIpoFields(\\'' + escapeHtml(ipoIdVal) + '\\', false)" style="background:transparent; border:1px solid var(--border-color); color:var(--text-muted); padding:1px 6px; border-radius:4px; font-size:10px; cursor:pointer;">Deselect All</button>'
            + '</div>'
            + '</div>'
            + '<div style="display:flex; flex-wrap:wrap; gap:6px;">' + chips + '</div>'
            + '</div>';
        } else if (item.matchStatus === 'MATCHED') {
          toFillHtml = '<div style="margin-top:6px; font-size:12px; color:var(--text-muted); font-style:italic;">No changes to apply for this IPO.</div>';
        }

        let skippedHtml = '';
        if (item.fieldsSkipped && item.fieldsSkipped.length > 0) {
          const skipChips = item.fieldsSkipped.map(function(s) {
            const isConflict = s.status === 'CONFLICT';
            const chipBg = isConflict ? 'rgba(245,158,11,0.12)' : 'var(--bg-hover)';
            const chipBorder = isConflict ? 'rgba(245,158,11,0.35)' : 'var(--border-color)';
            const conflictNote = isConflict ? ' <span style="color:#EF4444; font-weight:700;">(CONFLICT - kept: ' + escapeHtml(s.existingValue) + ')</span>' : ' (preserved: ' + escapeHtml(s.existingValue) + ')';
            return '<span style="font-size:11px; padding:3px 8px; border-radius:6px; background:' + chipBg + '; border:1px solid ' + chipBorder + '; color:var(--text-main);"><strong>' + escapeHtml(s.field) + '</strong>' + conflictNote + '</span>';
          }).join('');
          const conflictCount = item.fieldsSkipped.filter(s => s.status === 'CONFLICT').length;
          const summaryText = conflictCount > 0
            ? 'Preserved fields (' + item.fieldsSkipped.length + ', including ' + conflictCount + ' conflicts prevented)'
            : 'Existing fields preserved (' + item.fieldsSkipped.length + ')';
          skippedHtml = '<details style="margin-top:8px; font-size:12px;"><summary style="cursor:pointer; color:var(--text-muted); font-size:11px; font-weight:600;">' + summaryText + '</summary><div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:6px;">' + skipChips + '</div></details>';
        }

        const symbolPart = item.inputSymbol ? ' <span style="font-size:11px; color:var(--text-muted); margin-left:6px;">(' + escapeHtml(item.inputSymbol) + ')</span>' : '';
        const targetPart = item.matchedIpoName ? '<div style="font-size:11px; color:var(--text-muted); margin-top:2px;">Target: <strong>' + escapeHtml(item.matchedIpoName) + '</strong> ' + (item.matchedSymbol ? '[' + escapeHtml(item.matchedSymbol) + ']' : '') + '</div>' : '';

        return '<div style="background:var(--bg-surface); border:1px solid ' + borderColor + '; border-radius:10px; padding:12px 16px;">'
          + '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">'
          + '<div><strong style="font-size:13px; color:var(--text-main);">' + escapeHtml(item.inputName) + '</strong>' + symbolPart + '</div>'
          + '<div style="display:flex; align-items:center; gap:8px;"><span style="font-size:11px; color:var(--text-muted);">' + escapeHtml(item.matchReason) + '</span>' + statusBadge + '</div>'
          + '</div>'
          + targetPart
          + toFillHtml
          + skippedHtml
          + '</div>';
      }).join('');

      handleJsonFieldCheckboxChange();
    }

    async function commitAddOnlyJsonImport() {
      if (!window._pendingJsonPayload) {
        alert('No pending import payload.');
        return;
      }

      const isOverwrite = window._isOverwriteMode === true;
      const overwritesTotal = window._pendingPreviewData?.fieldsToOverwriteTotal || 0;
      if (isOverwrite && overwritesTotal > 0) {
        const checkbox = document.getElementById('json-overwrite-confirm-checkbox');
        if (!checkbox || !checkbox.checked) {
          alert('Explicit confirmation required: Please check the box confirming you authorize overwriting existing values before proceeding.');
          return;
        }
      }

      // Collect selected fields per target IPO ID
      const selectedFields = {};
      let totalSelected = 0;
      const allCheckboxes = document.querySelectorAll('.json-field-checkbox');
      if (allCheckboxes.length > 0) {
        allCheckboxes.forEach(function(cb) {
          if (cb.checked) {
            totalSelected++;
            const ipoId = cb.getAttribute('data-ipo-id');
            const fieldKey = cb.getAttribute('data-field-key');
            if (ipoId && fieldKey) {
              if (!selectedFields[ipoId]) selectedFields[ipoId] = [];
              selectedFields[ipoId].push(fieldKey);
            }
          }
        });

        if (totalSelected === 0) {
          alert('Please select at least one field to fill.');
          return;
        }
      }

      const btnConfirm = document.getElementById('btn-confirm-json-import');
      const btnText = document.getElementById('btn-confirm-json-text');
      if (btnConfirm) btnConfirm.disabled = true;
      if (btnText) btnText.textContent = isOverwrite ? 'Applying Overwrite Import...' : 'Applying Add-Only Updates...';

      const targetDetailIpoId = window._pendingDetailIpoId;

      try {
        const response = await fetch(API_BASE + '/manual-ipos/import-json/commit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            payload: window._pendingJsonPayload,
            overwriteExisting: isOverwrite,
            selectedFields: allCheckboxes.length > 0 ? selectedFields : undefined,
          })
        });

        const rawText = await response.text();
        let body;
        try {
          body = rawText ? JSON.parse(rawText) : null;
        } catch {
          body = rawText;
        }

        if (!response.ok) {
          throw body || {
            statusCode: response.status,
            message: response.statusText,
          };
        }

        const result = body.data || body;
        const modeTitle = isOverwrite ? 'Authoritative Overwrite Import' : 'Add-Only Import';
        alert(modeTitle + ' Complete!\\n\\nUpdated: ' + (result.updatedCount || 0) + ' IPOs\\nSkipped (No changes / Unmatched): ' + (result.skippedCount || 0) + '\\nFailed: ' + (result.failedCount || 0));

        const wasInEditTab = document.getElementById('tab-manual-edit')?.style.display !== 'none';
        closeJsonImportModal();
        if (targetDetailIpoId && wasInEditTab) {
          await editManualIpo(targetDetailIpoId);
        }
        fetchManualIpos();
        fetchRecentDashboardIpos();
      } catch (err) {
        alert('Import failed:\\n' + formatApiError(err));
      } finally {
        if (btnConfirm) btnConfirm.disabled = false;
        if (btnText) btnText.textContent = 'Confirm & Apply Import';
      }
    }

    function triggerBulkJsonImport() {
      const input = document.getElementById('bulk-json-files-input');
      if (input) {
        input.value = '';
        input.click();
      }
    }

    function closeBulkJsonImportModal() {
      const modal = document.getElementById('bulk-json-import-modal-overlay');
      if (modal) modal.style.display = 'none';
    }

    async function handleBulkJsonFilesSelect(evt) {
      const files = evt.target.files;
      if (!files || files.length === 0) return;

      const btn = document.getElementById('btn-bulk-import-jsons');
      const originalHtml = btn ? btn.innerHTML : '';
      if (btn) {
        btn.disabled = true;
        btn.style.opacity = '0.6';
        btn.innerHTML = '<i data-feather="loader"></i> <span>Reading & Importing ' + files.length + ' file(s)...</span>';
        if (window.feather) feather.replace();
      }

      const totalFilesCount = files.length;
      const collectedItems = [];
      const parseErrors = [];

      try {
        for (let i = 0; i < files.length; i++) {
          const file = files[i];
          try {
            const text = await file.text();
            let parsed = JSON.parse(text);
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.data && typeof parsed.data === 'object') {
              parsed = parsed.data;
            }
            if (Array.isArray(parsed)) {
              for (const item of parsed) {
                if (item && typeof item === 'object') {
                  item._sourceFileName = file.name;
                  collectedItems.push(item);
                }
              }
            } else if (parsed && typeof parsed === 'object') {
              parsed._sourceFileName = file.name;
              collectedItems.push(parsed);
            } else {
              parseErrors.push({ fileName: file.name, error: 'File content is not a valid JSON object or array' });
            }
          } catch (pe) {
            parseErrors.push({ fileName: file.name, error: 'JSON parse error: ' + (pe.message || String(pe)) });
          }
        }

        if (collectedItems.length === 0 && parseErrors.length > 0) {
          alert('Could not parse any valid IPO records from ' + files.length + ' file(s):\\n' + parseErrors.map(function(e) { return e.fileName + ': ' + e.error; }).join('\\n'));
          return;
        }

        const response = await fetch(API_BASE + '/manual-ipos/import-json/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ items: collectedItems })
        });

        const rawText = await response.text();
        let body;
        try {
          body = rawText ? JSON.parse(rawText) : null;
        } catch {
          body = rawText;
        }

        if (!response.ok) {
          throw body || {
            statusCode: response.status,
            message: response.statusText,
          };
        }

        const resultData = body.data || body;
        renderBulkJsonImportResults(resultData, totalFilesCount, parseErrors);

        const modal = document.getElementById('bulk-json-import-modal-overlay');
        if (modal) modal.style.display = 'flex';

        fetchManualIpos();
      } catch (err) {
        alert('Bulk JSON import failed:\\n' + formatApiError(err));
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.style.opacity = '1';
          btn.innerHTML = originalHtml;
          if (window.feather) feather.replace();
        }
        evt.target.value = '';
      }
    }

    function renderBulkJsonImportResults(data, totalFilesCount, parseErrors) {
      const items = Array.isArray(data.items) ? data.items : [];
      const updatedItems = items.filter(function(i) { return i.status === 'UPDATED'; });
      const unmatchedItems = items.filter(function(i) { return i.status === 'SKIPPED_UNMATCHED'; });
      const ambiguousItems = items.filter(function(i) { return i.status === 'SKIPPED_AMBIGUOUS'; });
      const failedItems = items.filter(function(i) { return i.status === 'FAILED'; });

      let totalFieldsFilled = 0;
      items.forEach(function(i) {
        totalFieldsFilled += (i.fieldsFilledCount || (Array.isArray(i.fieldsFilled) ? i.fieldsFilled.length : 0));
      });

      const failedCount = failedItems.length + (parseErrors ? parseErrors.length : 0);

      document.getElementById('bulk-stat-files').textContent = totalFilesCount || 1;
      document.getElementById('bulk-stat-records').textContent = data.totalRecords || items.length;
      document.getElementById('bulk-stat-updated').textContent = data.updatedCount !== undefined ? data.updatedCount : updatedItems.length;
      document.getElementById('bulk-stat-unmatched').textContent = unmatchedItems.length;
      document.getElementById('bulk-stat-ambiguous').textContent = ambiguousItems.length;
      document.getElementById('bulk-stat-failed').textContent = failedCount;
      document.getElementById('bulk-stat-filled').textContent = totalFieldsFilled;

      const listContainer = document.getElementById('bulk-import-results-list');
      if (!listContainer) return;

      let html = '';

      if (parseErrors && parseErrors.length > 0) {
        parseErrors.forEach(function(pe) {
          html += '<div style="background:var(--bg-surface); border:1px solid rgba(220,38,38,0.3); border-radius:10px; padding:12px 16px;">'
            + '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">'
            + '<div><strong style="font-size:13px; color:var(--text-main);">' + escapeHtml(pe.fileName) + '</strong></div>'
            + '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:12px; background:rgba(220,38,38,0.15); color:#DC2626;">FAILED (PARSE ERROR)</span>'
            + '</div>'
            + '<div style="font-size:12px; color:#DC2626; margin-top:6px;">' + escapeHtml(pe.error) + '</div>'
            + '</div>';
        });
      }

      if (items.length === 0 && (!parseErrors || parseErrors.length === 0)) {
        listContainer.innerHTML = '<div style="text-align:center; padding:24px; color:var(--text-muted);">No records processed.</div>';
        return;
      }

      items.forEach(function(item, idx) {
        const jsonIpoName = item.inputName || item.ipoName || ('Record #' + (idx + 1));
        let statusBadge = '';
        let borderColor = 'var(--border-color)';
        let statusClass = item.status;
        let cardTitleHtml = '';
        let matchedMetaHtml = '';

        if (statusClass === 'SKIPPED_UNMATCHED') {
          cardTitleHtml = '<strong style="font-size:13px; color:var(--text-main);">' + escapeHtml(jsonIpoName) + ' \u2014 SKIPPED (UNMATCHED)</strong>';
          statusBadge = '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:12px; background:rgba(245,158,11,0.15); color:#F59E0B;">UNMATCHED</span>';
          borderColor = 'rgba(245,158,11,0.3)';
        } else if (statusClass === 'SKIPPED_AMBIGUOUS') {
          cardTitleHtml = '<strong style="font-size:13px; color:var(--text-main);">' + escapeHtml(jsonIpoName) + ' \u2014 SKIPPED (AMBIGUOUS)</strong>';
          statusBadge = '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:12px; background:rgba(239,68,68,0.15); color:#EF4444;">AMBIGUOUS</span>';
          borderColor = 'rgba(239,68,68,0.35)';
        } else if (statusClass === 'FAILED') {
          cardTitleHtml = '<strong style="font-size:13px; color:var(--text-main);">' + escapeHtml(jsonIpoName) + '</strong>';
          statusBadge = '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:12px; background:rgba(220,38,38,0.15); color:#DC2626;">FAILED</span>';
          borderColor = 'rgba(220,38,38,0.35)';
        } else {
          cardTitleHtml = '<strong style="font-size:13px; color:var(--text-main);">' + escapeHtml(jsonIpoName) + '</strong>';
          if (statusClass === 'UPDATED') {
            const filledCount = item.fieldsFilledCount || (item.fieldsFilled ? item.fieldsFilled.length : 0);
            statusBadge = '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:12px; background:rgba(16,185,129,0.15); color:#10B981;">UPDATED (' + filledCount + ' fields)</span>';
            borderColor = 'rgba(16,185,129,0.35)';
          } else {
            statusBadge = '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:12px; background:rgba(148,163,184,0.15); color:#64748B;">NO EMPTY FIELDS TO FILL</span>';
            borderColor = 'var(--border-color)';
          }
        }

        if (statusClass !== 'SKIPPED_UNMATCHED' && statusClass !== 'SKIPPED_AMBIGUOUS' && (item.matchedIpoName || item.matchReason || item.ipoId)) {
          const matchedName = item.matchedIpoName || item.ipoName;
          const matchMethod = item.matchReason || 'Identifier Match';
          matchedMetaHtml = '<div style="font-size:12px; color:var(--text-muted); margin-top:4px; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">'
            + '<span>Matched Existing: <strong style="color:var(--text-main);">' + escapeHtml(matchedName) + '</strong></span>'
            + '<span style="font-size:11px; padding:1px 6px; border-radius:4px; background:var(--bg-hover); border:1px solid var(--border-color); color:var(--text-muted);">&#128269; ' + escapeHtml(matchMethod) + '</span>'
            + (item.ipoId ? '<span style="font-size:11px; font-family:monospace; opacity:0.7;">(' + escapeHtml(item.ipoId.slice(0, 8)) + '...)</span>' : '')
            + '</div>';
        }

        let filledChipsHtml = '';
        if (Array.isArray(item.fieldsFilled) && item.fieldsFilled.length > 0) {
          const chips = item.fieldsFilled.map(function(f) {
            return '<span style="font-size:11px; padding:3px 8px; border-radius:6px; background:rgba(16,185,129,0.1); border:1px solid rgba(16,185,129,0.25); color:var(--text-main);"><strong><span style="color:#10B981;">&#10003;</span> ' + escapeHtml(f) + '</strong></span>';
          }).join('');
          filledChipsHtml = '<div style="margin-top:8px;"><div style="font-size:11px; font-weight:700; color:#10B981; margin-bottom:4px;">POPULATED FIELDS (' + item.fieldsFilled.length + '):</div><div style="display:flex; flex-wrap:wrap; gap:6px;">' + chips + '</div></div>';
        }

        let reasonHtml = '';
        if (item.error) {
          const errColor = (statusClass === 'SKIPPED_AMBIGUOUS' || statusClass === 'FAILED') ? '#EF4444' : '#F59E0B';
          reasonHtml = '<div style="font-size:12px; color:' + errColor + '; margin-top:4px;">' + escapeHtml(item.error) + '</div>';
        }

        let fieldReportHtml = '';
        if (Array.isArray(item.fieldReport) && item.fieldReport.length > 0) {
          const reportRows = item.fieldReport.map(function(r) {
            let rowColor = '#64748B';
            let icon = '&#8226;';
            if (r.status === 'FILLED') { rowColor = '#10B981'; icon = '&#10003;'; }
            else if (r.status === 'CONFLICT') { rowColor = '#EF4444'; icon = '&#9888;'; }
            else if (r.status === 'UNCHANGED') { rowColor = '#64748B'; icon = '='; }
            return '<div style="font-size:11px; padding:2px 0; color:var(--text-main);"><span style="color:' + rowColor + '; font-weight:700; margin-right:4px;">' + icon + '</span> <strong>' + escapeHtml(r.section ? r.section + '.' + r.field : r.field) + '</strong>: <span style="color:var(--text-muted);">' + escapeHtml(r.reason || r.status) + '</span></div>';
          }).join('');
          fieldReportHtml = '<details style="margin-top:8px; font-size:12px;"><summary style="cursor:pointer; color:var(--text-muted); font-size:11px; font-weight:600;">Detailed Field Report (' + item.fieldReport.length + ' fields evaluated)</summary><div style="margin-top:6px; padding:8px 12px; background:var(--bg-hover); border-radius:6px; max-height:160px; overflow-y:auto;">' + reportRows + '</div></details>';
        }

        html += '<div style="background:var(--bg-surface); border:1px solid ' + borderColor + '; border-radius:10px; padding:12px 16px;">'
          + '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">'
          + '<div>' + cardTitleHtml + '</div>'
          + statusBadge
          + '</div>'
          + matchedMetaHtml
          + reasonHtml
          + filledChipsHtml
          + fieldReportHtml
          + '</div>';
      });

      listContainer.innerHTML = html;
    }

    async function loadQuality() {
      try {
        const res = await fetch(API_BASE + '/quality');
        const json = await res.json();
        const data = json.data || json;
        document.getElementById('qual-overall-status').textContent = data.overallQualityGateStatus || 'COMPLETE';

        const grid = document.getElementById('qual-breakdown-grid');
        grid.innerHTML = Object.entries(data.statusBreakdown || {}).map(([st, cnt]) => \`
          <div class="stat-card">
            <div class="stat-title">\${st}</div>
            <div class="stat-value">\${cnt}</div>
          </div>
        \`).join('');
      } catch (err) {
        console.error('Quality load error:', err);
      }
    }

    async function loadSources() {
      try {
        const res = await fetch(API_BASE + '/sources');
        const json = await res.json();
        const sources = json.data?.sources || json.sources || [];
        const tbody = document.getElementById('sources-table-body');
        tbody.innerHTML = sources.map(s => \`
          <tr>
            <td><strong>\${s.name}</strong> (\${s.code})</td>
            <td>\${s.sourceType}</td>
            <td class="mono">\${s.totalRecords}</td>
            <td><span class="status-pill open">\${s.healthState}</span></td>
          </tr>
        \`).join('');
      } catch (err) {
        console.error('Sources load error:', err);
      }
    }

    async function loadNotifications() {
      try {
        const res = await fetch(API_BASE + '/notifications');
        const json = await res.json();
        const data = json.data || json;
        document.getElementById('notif-total').textContent = data.totalDeliveries ?? 0;
        document.getElementById('notif-delivered').textContent = data.deliveredCount ?? 0;
        document.getElementById('notif-failed').textContent = data.failedCount ?? 0;
        document.getElementById('notif-rate').textContent = (data.deliverySuccessRatePercentage ?? 100) + '%';
      } catch (err) {
        console.error('Notif ops error:', err);
      }
    }

    async function loadAllotment() {
      try {
        const res = await fetch(API_BASE + '/allotment');
        const json = await res.json();
        const data = json.data || json;
        document.getElementById('allot-jobs').textContent = data.totalJobs ?? 0;
        document.getElementById('allot-completed').textContent = data.completedJobs ?? 0;
        document.getElementById('allot-observations').textContent = data.totalObservations ?? 0;
        document.getElementById('allot-positive').textContent = data.positiveAllotments ?? 0;
      } catch (err) {
        console.error('Allotment ops error:', err);
      }
    }


    // â”€â”€ IPO GURU v1 â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    let ipoGuruLastData = [];

    function igEsc(v) {
      if (v == null) return '';
      return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function igFmtVal(v) {
      if (v == null || v === '' || v === 'null') return '<span style="color:var(--text-subtle);">&#8212;</span>';
      return String(v).replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function igFmtNum(v, decimals) {
      decimals = decimals == null ? 2 : decimals;
      if (v == null || v === '') return '<span style="color:var(--text-subtle);">&#8212;</span>';
      var n = parseFloat(String(v));
      return isNaN(n) ? igFmtVal(v) : n.toFixed(decimals);
    }

    function igFmtPriceBand(ipo) {
      if (ipo.price_band != null && ipo.price_band !== '') {
        return '\u20B9' + String(ipo.price_band).replace(/-/g, ' \u2013 \u20B9');
      }
      var lo = ipo.price_band_min || ipo.priceBandMin;
      var hi = ipo.price_band_max || ipo.priceBandMax;
      if (!lo && !hi) return '<span style="color:var(--text-subtle);">&#8212;</span>';
      if (lo && hi) return '\u20B9' + parseFloat(lo).toFixed(0) + ' \u2013 \u20B9' + parseFloat(hi).toFixed(0);
      return '\u20B9' + parseFloat(lo || hi).toFixed(0);
    }

    function igFmtFreshOfs(ipo) {
      var fresh = ipo.fresh_issue || ipo.freshIssue;
      var ofs = ipo.ofs;
      if (fresh || ofs) {
        var parts = [];
        if (fresh) parts.push('F: \u20B9' + parseFloat(fresh).toFixed(0) + ' Cr');
        if (ofs) parts.push('O: \u20B9' + parseFloat(ofs).toFixed(0) + ' Cr');
        return parts.join('<br/>');
      }
      return igFmtVal(ipo.sale_type || ipo.issue_type || ipo.issueType);
    }

    function igKnownKeys() {
      return ['id','name','company_name','symbol','isin','ipo_type','type','issue_type','sale_type','status',
        'open_date','close_date','allotment_date','listing_date','anchor_date',
        'price_band','price_band_min','price_band_max','issue_price','lot_size','min_investment',
        'issue_size','fresh_issue','ofs','exchange','listing_on','registrar',
        'subscription','qib_sub','nii_sub','retail_sub','employee_sub','total_sub','sub_updated_at',
        'gmp','gmp_pct','gmp_updated_at'];
    }

    function igBuildRaw(ipo) {
      var known = new Set(igKnownKeys());
      var extra = {};
      Object.keys(ipo).forEach(function(k) { if (!known.has(k)) extra[k] = ipo[k]; });
      return Object.assign({}, ipo, { _extra_keys: extra });
    }

    function showIpoGuruRaw(idx) {
      var ipo = ipoGuruLastData[idx];
      if (!ipo) return;
      var pre = document.getElementById('ipo-guru-raw-pre');
      if (pre) pre.textContent = JSON.stringify(igBuildRaw(ipo), null, 2);
      var overlay = document.getElementById('ipo-guru-raw-overlay');
      if (overlay) overlay.style.display = 'flex';
    }

    function closeIpoGuruRaw() {
      var overlay = document.getElementById('ipo-guru-raw-overlay');
      if (overlay) overlay.style.display = 'none';
    }

    function renderIpoGuruTable(ipos) {
      var tbody = document.getElementById('ipo-guru-table-body');
      if (!tbody) return;
      if (!ipos || ipos.length === 0) {
        tbody.innerHTML = '<tr><td colspan="24" style="text-align:center;padding:24px;color:var(--text-muted);">No IPOs returned by the API.</td></tr>';
        return;
      }
      var rows = [];
      for (var i = 0; i < ipos.length; i++) {
        var ipo = ipos[i];
        var idx = i;
        var name = ipo.name || ipo.company_name || '';
        var sc = ipo.status === 'Open' ? '#10B981' : ipo.status === 'Upcoming' ? '#F59E0B' : ipo.status === 'Listed' ? '#4F46E5' : '#64748B';
        var dash = '<span style="color:var(--text-subtle);">&#8212;</span>';

        var ip = ipo.issue_price != null ? (String(ipo.issue_price).startsWith('\u20B9') ? ipo.issue_price : '\u20B9' + ipo.issue_price) : dash;
        var isz = ipo.issue_size != null ? igFmtVal(ipo.issue_size) : dash;

        var sub = ipo.subscription || {};
        var qibSub = sub.qib != null ? sub.qib : ipo.qib_sub;
        var niiSub = sub.nii != null ? sub.nii : ipo.nii_sub;
        var retSub = sub.retail != null ? sub.retail : ipo.retail_sub;
        var totSub = ipo.subscription_total != null ? ipo.subscription_total : (sub.total != null ? sub.total : ipo.total_sub);
        var subUpdated = sub.updated_at_label || sub.updated_at || ipo.sub_updated_at_label || ipo.sub_updated_at;

        var gmpObj = (ipo.gmp && typeof ipo.gmp === 'object') ? ipo.gmp : null;
        var gmpRaw = gmpObj ? gmpObj.price : ipo.gmp;
        var gmpPctRaw = gmpObj ? gmpObj.percentage : ipo.gmp_pct;
        var gmpUpdated = gmpObj ? (gmpObj.updated_at_label || gmpObj.updated_at) : (ipo.gmp_updated_at_label || ipo.gmp_updated_at);

        var gmpNum = parseFloat(gmpRaw);
        var gmpPctNum = parseFloat(gmpPctRaw);
        var gmpColor = !isNaN(gmpNum) && gmpNum > 0 ? '#10B981' : (!isNaN(gmpNum) && gmpNum < 0 ? '#EF4444' : '#64748B');
        var gmpVal = !isNaN(gmpNum) ? (gmpNum > 0 ? '+' : '') + gmpNum.toFixed(2) : (gmpRaw ? igFmtVal(gmpRaw) : dash);
        var gmpPctColor = !isNaN(gmpPctNum) && gmpPctNum > 0 ? '#10B981' : (!isNaN(gmpPctNum) && gmpPctNum < 0 ? '#EF4444' : '#64748B');
        var gmpPctVal = !isNaN(gmpPctNum) ? (gmpPctNum > 0 ? '+' : '') + gmpPctNum.toFixed(2) + '%' : (gmpPctRaw ? igFmtVal(gmpPctRaw) : dash);

        var sym = ipo.symbol ? '<br/><span style="font-size:10px;color:var(--text-muted);font-family:monospace;">' + ipo.symbol + '</span>' : '';
        rows.push('<tr>'
          + '<td style="color:var(--text-muted);font-size:11px;">' + (idx + 1) + '</td>'
          + '<td><strong style="font-size:12px;">' + igFmtVal(name) + '</strong>' + sym + '</td>'
          + '<td>' + igFmtVal(ipo.ipo_type || ipo.type) + '</td>'
          + '<td><span style="font-size:11px;font-weight:600;color:' + sc + ';">' + igFmtVal(ipo.status) + '</span></td>'
          + '<td style="font-family:monospace;font-size:11px;">' + igFmtVal(ipo.open_date) + '</td>'
          + '<td style="font-family:monospace;font-size:11px;">' + igFmtVal(ipo.close_date) + '</td>'
          + '<td style="font-family:monospace;font-size:11px;">' + igFmtVal(ipo.allotment_date) + '</td>'
          + '<td style="font-family:monospace;font-size:11px;">' + igFmtVal(ipo.listing_date) + '</td>'
          + '<td style="font-size:12px;">' + igFmtPriceBand(ipo) + '</td>'
          + '<td style="text-align:right;font-family:monospace;">' + ip + '</td>'
          + '<td style="text-align:right;font-family:monospace;">' + igFmtVal(ipo.lot_size) + '</td>'
          + '<td style="text-align:right;font-family:monospace;">' + isz + '</td>'
          + '<td style="font-size:11px;">' + igFmtFreshOfs(ipo) + '</td>'
          + '<td style="font-size:11px;">' + igFmtVal(ipo.exchange || ipo.listing_on) + '</td>'
          + '<td style="font-size:11px;">' + igFmtVal(ipo.registrar) + '</td>'
          + '<td style="text-align:right;font-family:monospace;">' + igFmtNum(qibSub) + '</td>'
          + '<td style="text-align:right;font-family:monospace;">' + igFmtNum(niiSub) + '</td>'
          + '<td style="text-align:right;font-family:monospace;">' + igFmtNum(retSub) + '</td>'
          + '<td style="text-align:right;font-family:monospace;">' + igFmtNum(totSub) + '</td>'
          + '<td style="text-align:right;font-family:monospace;color:' + gmpColor + ';">' + gmpVal + '</td>'
          + '<td style="text-align:right;font-family:monospace;color:' + gmpPctColor + ';">' + gmpPctVal + '</td>'
          + '<td style="font-family:monospace;font-size:10px;">' + igFmtVal(gmpUpdated) + '</td>'
          + '<td style="font-family:monospace;font-size:10px;">' + igFmtVal(subUpdated) + '</td>'
          + '<td style="text-align:center;"><button type="button" class="btn-secondary" style="font-size:10px;padding:3px 8px;min-height:28px;" onclick="showIpoGuruRaw(' + idx + ')">Raw</button></td>'
          + '</tr>');
      }
      tbody.innerHTML = rows.join('');
    }

    async function fetchIpoGuruData() {
      var btn = document.getElementById('ipo-guru-fetch-btn');
      var errEl = document.getElementById('ipo-guru-error');
      var metaEl = document.getElementById('ipo-guru-meta');
      var tableWrap = document.getElementById('ipo-guru-table-wrap');
      var emptyEl = document.getElementById('ipo-guru-empty');
      var badge = document.getElementById('ipo-guru-status-badge');

      if (btn) { btn.disabled = true; btn.innerHTML = '<i data-feather="loader"></i> <span>Fetching...</span>'; if (window.feather) feather.replace(); }
      if (errEl) errEl.style.display = 'none';
      if (tableWrap) tableWrap.style.display = 'none';
      if (emptyEl) emptyEl.style.display = 'none';
      if (badge) badge.style.display = 'none';

      try {
        var res = await fetch(API_BASE + '/ipo-guru/fetch', { method: 'POST' });
        var json = await res.json();
        var result = json.data || json;

        if (metaEl) metaEl.style.display = 'block';
        var lastFetchEl = document.getElementById('ipo-guru-last-fetch');
        var httpEl = document.getElementById('ipo-guru-http-status');
        var totalEl = document.getElementById('ipo-guru-total');
        if (lastFetchEl) lastFetchEl.textContent = result.fetchedAt ? new Date(result.fetchedAt).toLocaleString() : '\u2014';
        if (httpEl) httpEl.textContent = result.httpStatus != null ? result.httpStatus : (res.status || '\u2014');
        if (totalEl) totalEl.textContent = result.total != null ? result.total : 0;

        if (!res.ok || json.error || result.error || (result.message && !result.ipos)) {
          var errMsg = (json.error && json.error.message) || (result.error && result.error.message) || result.details || result.message || ('HTTP ' + res.status);
          if (errEl) { errEl.textContent = '\u26A0\uFE0F Error: ' + errMsg; errEl.style.display = 'block'; }
          if (badge) { badge.textContent = 'HTTP ' + (result.httpStatus || res.status); badge.style.background = '#FEF2F2'; badge.style.color = '#991B1B'; badge.style.display = 'inline-block'; }
          if (emptyEl) emptyEl.style.display = 'block';
          return;
        }

        var ipos = result.ipos || [];
        ipoGuruLastData = ipos;

        var rowCountEl = document.getElementById('ipo-guru-row-count');
        if (rowCountEl) rowCountEl.textContent = ipos.length + ' IPOs';

        if (badge) {
          badge.textContent = 'HTTP ' + (result.httpStatus || 200);
          badge.style.background = '#DCFCE7';
          badge.style.color = '#15803D';
          badge.style.display = 'inline-block';
        }

        renderIpoGuruTable(ipos);
        if (tableWrap) tableWrap.style.display = 'block';

        fetchIpoGuruStatus();
      } catch (err) {
        console.error('IPO Guru fetch error:', err);
        if (errEl) { errEl.textContent = '\u26A0\uFE0F Network or parse error: ' + err.message; errEl.style.display = 'block'; }
        if (emptyEl) emptyEl.style.display = 'block';
        if (badge) { badge.textContent = 'Error'; badge.style.background = '#FEF2F2'; badge.style.color = '#991B1B'; badge.style.display = 'inline-block'; }
      } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i data-feather="download"></i> <span>Fetch IPO Guru Data</span>'; if (window.feather) feather.replace(); }
        fetchIpoGuruStatus();
      }
    }

    async function syncIpoGuruData() {
      var btn = document.getElementById('ipo-guru-sync-btn');
      var fetchBtn = document.getElementById('ipo-guru-fetch-btn');
      var errEl = document.getElementById('ipo-guru-error');
      var metaEl = document.getElementById('ipo-guru-meta');
      var summaryEl = document.getElementById('ipo-guru-sync-summary');
      var detailsEl = document.getElementById('ipo-guru-sync-details');
      var tableWrap = document.getElementById('ipo-guru-table-wrap');
      var emptyEl = document.getElementById('ipo-guru-empty');
      var badge = document.getElementById('ipo-guru-status-badge');

      if (btn) { btn.disabled = true; btn.innerHTML = '<i data-feather="loader"></i> <span>Syncing...</span>'; }
      if (fetchBtn) { fetchBtn.disabled = true; }
      if (window.feather) feather.replace();
      if (errEl) errEl.style.display = 'none';

      try {
        var payload = (ipoGuruLastData && Array.isArray(ipoGuruLastData) && ipoGuruLastData.length > 0)
          ? JSON.stringify({ ipos: ipoGuruLastData })
          : undefined;

        var res = await fetch(API_BASE + '/ipo-guru/sync', {
          method: 'POST',
          headers: payload ? { 'Content-Type': 'application/json' } : {},
          body: payload,
        });
        var json = await res.json();
        var result = json.data || json;

        if (!res.ok || json.error || result.error) {
          var errMsg = (json.error && json.error.message) || (result.error && result.error.message) || result.details || result.message || ('HTTP ' + res.status);
          if (errEl) { errEl.textContent = '\u26A0\uFE0F Sync Failed: ' + errMsg; errEl.style.display = 'block'; }
          if (badge) { badge.textContent = 'Sync Error'; badge.style.background = '#FEF2F2'; badge.style.color = '#991B1B'; badge.style.display = 'inline-block'; }
          return;
        }

        if (metaEl) metaEl.style.display = 'block';
        var lastFetchEl = document.getElementById('ipo-guru-last-fetch');
        var httpEl = document.getElementById('ipo-guru-http-status');
        var totalEl = document.getElementById('ipo-guru-total');
        if (lastFetchEl) lastFetchEl.textContent = new Date().toLocaleString();
        if (httpEl) httpEl.textContent = res.status || 200;
        if (totalEl) totalEl.textContent = result.totalFetched || 0;

        // Update Sync Summary KPI
        if (summaryEl) {
          document.getElementById('sync-total-fetched').textContent = result.totalFetched || 0;
          document.getElementById('sync-matched-updated').textContent = result.matchedUpdated || 0;
          document.getElementById('sync-newly-created').textContent = result.newlyCreated || 0;
          document.getElementById('sync-skipped-errors').textContent = (result.skipped || 0) + (result.errorCount || result.errors || 0);
          document.getElementById('ipo-guru-sync-time').textContent = 'Completed at ' + new Date().toLocaleTimeString();

          // Render details
          var detailsList = Array.isArray(result.items) ? result.items : (Array.isArray(result.details) ? result.details : []);
          if (detailsEl && detailsList.length > 0) {
            var detailRows = detailsList.map(function(d) {
              var color = '#10B981';
              if (d.action === 'CREATED') color = '#4F46E5';
              else if (d.action === 'SKIPPED') color = '#F59E0B';
              else if (d.action === 'ERROR') color = '#EF4444';

              var nameStr = d.guruName || d.companyName || d.name || 'Unknown';
              var text = '<div style="display:flex; justify-content:space-between; padding:3px 0; border-bottom:1px dashed var(--border-color);">'
                + '<span><strong>' + igEsc(nameStr) + '</strong>' + (d.symbol ? ' (' + igEsc(d.symbol) + ')' : '') + '</span>'
                + '<span><span style="display:inline-block; padding:1px 6px; border-radius:4px; font-size:10px; font-weight:700; color:#fff; background:' + color + ';">' + d.action + '</span>'
                + (d.reason ? ' <span style="color:var(--text-muted); font-size:11px;">' + igEsc(d.reason) + '</span>' : '') + '</span>'
                + '</div>';
              return text;
            });
            detailsEl.innerHTML = detailRows.join('');
          }
          var syncActionWrap = document.getElementById('ipo-guru-sync-actions-wrap');
          if (!syncActionWrap) {
            syncActionWrap = document.createElement('div');
            syncActionWrap.id = 'ipo-guru-sync-actions-wrap';
            syncActionWrap.style.marginTop = '12px';
            syncActionWrap.style.paddingTop = '10px';
            syncActionWrap.style.borderTop = '1px solid var(--border-color)';
            syncActionWrap.innerHTML = '<button type="button" class="btn-primary" onclick="switchToManualWithFilter(\\\'ALL\\\')" style="font-size:12px; font-weight:600; padding:6px 14px; gap:6px; display:inline-flex; align-items:center;"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg><span>View in Manual IPO Manager (All Statuses)</span></button>';
            summaryEl.appendChild(syncActionWrap);
          }
          summaryEl.style.display = 'block';
        }

        if (badge) {
          badge.textContent = 'Sync Success: ' + (result.matchedUpdated || 0) + ' Updated, ' + (result.newlyCreated || 0) + ' Created';
          badge.style.background = '#DCFCE7';
          badge.style.color = '#15803D';
          badge.style.display = 'inline-block';
        }

        // Proactively refresh Manual IPO Manager list & counts in background so tabs are immediately up-to-date
        if (typeof fetchManualIpos === 'function') {
          fetchManualIpos();
        }

        // Keep fetched preview data visible after sync
        if (Array.isArray(result.ipos) && result.ipos.length > 0) {
          ipoGuruLastData = result.ipos;
        }
        if (ipoGuruLastData && Array.isArray(ipoGuruLastData) && ipoGuruLastData.length > 0) {
          var rowCountEl = document.getElementById('ipo-guru-row-count');
          if (rowCountEl) rowCountEl.textContent = ipoGuruLastData.length + ' IPOs';
          renderIpoGuruTable(ipoGuruLastData);
          if (tableWrap) tableWrap.style.display = 'block';
          if (emptyEl) emptyEl.style.display = 'none';
        }

        fetchIpoGuruStatus();
      } catch (err) {
        console.error('IPO Guru sync error:', err);
        if (errEl) { errEl.textContent = '\u26A0\uFE0F Sync error: ' + err.message; errEl.style.display = 'block'; }
        if (badge) { badge.textContent = 'Error'; badge.style.background = '#FEF2F2'; badge.style.color = '#991B1B'; badge.style.display = 'inline-block'; }
      } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i data-feather="refresh-cw"></i> <span>Sync to IPO Database</span>'; }
        if (fetchBtn) { fetchBtn.disabled = false; }
        if (window.feather) feather.replace();
        fetchIpoGuruStatus();
      }
    }

    async function fetchIpoGuruStatus() {
      try {
        var res = await fetch(API_BASE + '/ipo-guru/status');
        var json = await res.json();
        var data = json.data || json;
        if (!data || !data.istDate) return;

        var usedEl = document.getElementById('ig-requests-used');
        var remEl = document.getElementById('ig-requests-remaining');
        var autoEl = document.getElementById('ig-auto-requests-used');
        var nextEl = document.getElementById('ig-next-scheduled');
        var lastSuccessEl = document.getElementById('ig-last-success');
        var lastStatusEl = document.getElementById('ig-last-status');
        var dateBadge = document.getElementById('ig-ist-date-badge');

        if (usedEl) usedEl.textContent = data.requestsUsedToday + ' / 10';
        if (remEl) {
          remEl.textContent = data.requestsRemainingToday + ' total (' + data.manualRequestsRemaining + ' manual left)';
          remEl.style.color = data.requestsRemainingToday > 2 ? '#10B981' : (data.requestsRemainingToday > 0 ? '#F59E0B' : '#EF4444');
        }
        if (autoEl) autoEl.textContent = data.autoRequestsUsedToday + ' / ' + data.autoRequestsTotal;
        if (nextEl) nextEl.textContent = data.nextScheduledAutoSync || '\u2014';
        if (lastSuccessEl) lastSuccessEl.textContent = data.lastSuccessfulFetch || '\u2014';
        if (lastStatusEl) {
          lastStatusEl.textContent = data.lastFetchStatus || 'IDLE';
          lastStatusEl.style.color = String(data.lastFetchStatus).includes('200') ? '#10B981' : (data.lastFetchStatus === 'IDLE' ? 'var(--text-muted)' : '#EF4444');
        }
        if (dateBadge) dateBadge.textContent = 'IST Date: ' + data.istDate;
      } catch (e) {
        console.error('Failed to load IPO Guru status:', e);
      }
    }

    var currentProvBackfillScope = 'SINGLE';
    var currentProvBackfillIpoId = null;

    async function openBackfillProvenanceModal(scope) {
      currentProvBackfillScope = scope || 'SINGLE';
      currentProvBackfillIpoId = null;

      if (currentProvBackfillScope === 'SINGLE') {
        var idInput = document.getElementById('form-ipo-id');
        currentProvBackfillIpoId = (idInput && idInput.value) ? idInput.value.trim() : (currentIpoData && currentIpoData.id ? currentIpoData.id : null);
        if (!currentProvBackfillIpoId) {
          alert('No IPO selected. Please open an IPO first.');
          return;
        }
      }

      var modal = document.getElementById('provenance-backfill-modal-overlay');
      if (!modal) return;

      var titleEl = document.getElementById('prov-modal-title');
      var subtitleEl = document.getElementById('prov-modal-subtitle');
      var btnApply = document.getElementById('btn-confirm-prov-apply');
      var btnText = document.getElementById('btn-confirm-prov-text');

      if (titleEl) {
        titleEl.textContent = currentProvBackfillScope === 'SINGLE'
          ? 'Backfill IPOGuru Provenance (Single IPO Preview)'
          : 'Backfill IPOGuru Provenance (All Eligible IPOs Preview)';
      }
      if (subtitleEl) {
        subtitleEl.innerHTML = currentProvBackfillScope === 'SINGLE'
          ? 'Preview field-level additions for this IPO. Existing <strong>Manual</strong>, <strong>Official</strong> and <strong>AI</strong> provenance records are strictly preserved.'
          : 'Preview batch additions across all eligible IPOGuru-sourced IPOs. No existing provenance or canonical values will be overwritten.';
      }
      if (btnApply) {
        btnApply.disabled = true;
        btnApply.style.opacity = '0.6';
      }
      if (btnText) {
        btnText.textContent = 'Confirm & Apply Backfill';
      }

      document.getElementById('prov-stat-evaluated').textContent = '...';
      document.getElementById('prov-stat-added').textContent = '...';
      document.getElementById('prov-stat-admin').textContent = '...';
      document.getElementById('prov-stat-official').textContent = '...';
      var elAi = document.getElementById('prov-stat-ai');
      if (elAi) elAi.textContent = '...';
      document.getElementById('prov-stat-ipoguru').textContent = '...';
      document.getElementById('prov-stat-skipped').textContent = '...';
      document.getElementById('prov-stat-errors').textContent = '0';

      var bodyEl = document.getElementById('prov-preview-body');
      if (bodyEl) {
        bodyEl.innerHTML = '<div style="text-align:center; padding:32px; color:var(--text-muted);"><i data-feather="loader"></i> Calculating additive provenance backfill plan...</div>';
      }
      if (window.feather) feather.replace();

      modal.style.display = 'flex';

      await fetchBackfillPreview(currentProvBackfillScope, currentProvBackfillIpoId);
    }

    function closeBackfillProvenanceModal() {
      var modal = document.getElementById('provenance-backfill-modal-overlay');
      if (modal) modal.style.display = 'none';
    }

    async function fetchBackfillPreview(scope, ipoId) {
      var bodyEl = document.getElementById('prov-preview-body');
      var btnApply = document.getElementById('btn-confirm-prov-apply');

      try {
        var payload = scope === 'SINGLE' ? { ipoId: ipoId } : {};
        var res = await fetch(API_BASE + '/ipo-guru/provenance/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        var json = await res.json();
        var result = json.data || json;

        if (!res.ok || json.error || result.error) {
          var errMsg = (json.error && json.error.message) || (result.error && result.error.message) || result.message || ('HTTP ' + res.status);
          if (bodyEl) {
            bodyEl.innerHTML = '<div style="padding:16px; background:#FEF2F2; border:1px solid #EF4444; border-radius:8px; color:#991B1B; font-size:13px;">\u26A0\uFE0F Preview Failed: ' + escapeHtml(errMsg) + '</div>';
          }
          return;
        }

        if (scope === 'SINGLE') {
          document.getElementById('prov-stat-evaluated').textContent = result.fieldsEvaluated || (result.details ? result.details.length : 0);
          document.getElementById('prov-stat-added').textContent = result.added || 0;
          document.getElementById('prov-stat-admin').textContent = result.adminPreserved || 0;
          document.getElementById('prov-stat-official').textContent = result.officialPreserved || 0;
          var elAi = document.getElementById('prov-stat-ai');
          if (elAi) elAi.textContent = result.aiPreserved || 0;
          document.getElementById('prov-stat-ipoguru').textContent = result.ipoguruPreserved || 0;
          document.getElementById('prov-stat-skipped').textContent = result.skipped || 0;
          document.getElementById('prov-stat-errors').textContent = '0';

          var details = result.details || [];
          if (details.length === 0) {
            if (bodyEl) bodyEl.innerHTML = '<div style="text-align:center; padding:24px; color:var(--text-muted);">No candidate fields evaluated.</div>';
          } else {
            var tableHtml = '<div class="grid-table-box"><table style="min-width:700px;">'
              + '<thead><tr>'
              + '<th>Field</th>'
              + '<th>Canonical Value</th>'
              + '<th>Existing Provenance</th>'
              + '<th>Action</th>'
              + '<th>Reason</th>'
              + '</tr></thead><tbody>';

            details.forEach(function(d) {
              var actionBadge = '';
              var rowStyle = '';

              if (d.action === 'PRESERVE') {
                var provUpper = String(d.existingProvenance || '').toUpperCase();
                if (provUpper.includes('ADMIN') || provUpper.includes('MANUAL')) {
                  actionBadge = '<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:600; background:#FFEDD5; color:#C2410C;">\uD83D\uDFE0 PRESERVE (MANUAL)</span>';
                } else if (provUpper.includes('OFFICIAL') || provUpper.includes('NSE') || provUpper.includes('BSE') || provUpper.includes('SEBI') || provUpper.includes('REGISTRAR')) {
                  actionBadge = '<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:600; background:#F3E8FF; color:#7E22CE;">\uD83D\uDFE3 PRESERVE (OFFICIAL)</span>';
                } else if (provUpper.includes('AI') || provUpper.includes('GEMINI')) {
                  actionBadge = '<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:600; background:#EFF6FF; color:#2563EB;">\uD83D\uDD35 PRESERVE (AI)</span>';
                } else if (provUpper.includes('IPOGURU')) {
                  actionBadge = '<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:600; background:#DCFCE7; color:#15803D;">\uD83D\uDFE2 ALREADY PRESENT</span>';
                } else {
                  actionBadge = '<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:600; background:#F1F5F9; color:#475569;">PRESERVE</span>';
                }
              } else if (d.action === 'ADD') {
                actionBadge = '<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:700; background:#DCFCE7; color:#15803D; border:1px solid #86EFAC;">+ ADD IPOGURU</span>';
                rowStyle = 'background-color: rgba(34, 197, 94, 0.05);';
              } else {
                actionBadge = '<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:500; background:#F1F5F9; color:#94A3B8;">\u26AA SKIP</span>';
              }

              var valDisplay = d.canonicalValue !== null && d.canonicalValue !== undefined && String(d.canonicalValue).trim() !== ''
                ? escapeHtml(String(d.canonicalValue))
                : '<em style="color:var(--text-subtle);">null</em>';

              tableHtml += '<tr style="' + rowStyle + '">'
                + '<td style="font-weight:600; font-family:monospace; font-size:12px;">' + escapeHtml(d.fieldKey) + '</td>'
                + '<td style="font-size:12px;">' + valDisplay + '</td>'
                + '<td style="font-size:11px; color:var(--text-muted);">' + escapeHtml(d.existingProvenance || 'None') + '</td>'
                + '<td>' + actionBadge + '</td>'
                + '<td style="font-size:11px; color:var(--text-muted);">' + escapeHtml(d.reason) + '</td>'
                + '</tr>';
            });

            tableHtml += '</tbody></table></div>';
            if (bodyEl) bodyEl.innerHTML = tableHtml;
          }
        } else {
          document.getElementById('prov-stat-evaluated').textContent = result.fieldsEvaluated || 0;
          document.getElementById('prov-stat-added').textContent = result.added || 0;
          document.getElementById('prov-stat-admin').textContent = result.adminPreserved || 0;
          document.getElementById('prov-stat-official').textContent = result.officialPreserved || 0;
          var elAi = document.getElementById('prov-stat-ai');
          if (elAi) elAi.textContent = result.aiPreserved || 0;
          document.getElementById('prov-stat-ipoguru').textContent = result.ipoguruPreserved || 0;
          document.getElementById('prov-stat-skipped').textContent = result.skipped || 0;
          document.getElementById('prov-stat-errors').textContent = (result.errors ? result.errors.length : 0);

          var batchHtml = '<div style="display:flex; flex-direction:column; gap:10px;">';
          batchHtml += '<div style="padding:12px 16px; background:var(--bg-surface); border:1px solid var(--border-color); border-radius:8px; font-size:13px;">'
            + '<strong>Eligible IPOGuru IPOs Scanned:</strong> ' + (result.eligibleIpos || 0) + ' IPOs<br/>'
            + '<strong>Fields Proposed for Addition:</strong> ' + (result.added || 0) + ' missing IPOGuru records<br/>'
            + '<strong>Existing Verified Records Preserved:</strong> ' + ((result.adminPreserved || 0) + (result.officialPreserved || 0) + (result.ipoguruPreserved || 0) + (result.aiPreserved || 0) + (result.otherPreserved || 0)) + ' records'
            + '</div>';

          if (result.errors && result.errors.length > 0) {
            batchHtml += '<div style="padding:10px 14px; background:#FEF2F2; border:1px solid #EF4444; border-radius:8px; color:#991B1B; font-size:12px;">'
              + '<strong>' + result.errors.length + ' IPO(s) encountered warnings/errors:</strong>'
              + '<ul style="margin:6px 0 0 16px; padding:0;">'
              + result.errors.map(function(e) { return '<li>' + escapeHtml(e.companyName || e.ipoId) + ': ' + escapeHtml(e.error) + '</li>'; }).join('')
              + '</ul></div>';
          }

          if (result.results && Array.isArray(result.results)) {
            batchHtml += '<div class="grid-table-box"><table style="min-width:600px;"><thead><tr><th>Company</th><th>Evaluated</th><th>To Add</th><th>Preserved</th><th>Skipped</th></tr></thead><tbody>';
            result.results.forEach(function(r) {
              batchHtml += '<tr>'
                + '<td style="font-weight:600;">' + escapeHtml(r.companyName || r.ipoId) + '</td>'
                + '<td>' + (r.fieldsEvaluated || 0) + '</td>'
                + '<td style="color:#10B981; font-weight:700;">+' + (r.added || 0) + '</td>'
                + '<td style="color:#C2410C;">' + (r.preserved || 0) + '</td>'
                + '<td style="color:#64748B;">' + (r.skipped || 0) + '</td>'
                + '</tr>';
            });
            batchHtml += '</tbody></table></div>';
          }

          batchHtml += '</div>';
          if (bodyEl) bodyEl.innerHTML = batchHtml;
        }

        if (btnApply) {
          btnApply.disabled = false;
          btnApply.style.opacity = '1';
        }
      } catch (err) {
        console.error('Fetch preview error:', err);
        if (bodyEl) {
          bodyEl.innerHTML = '<div style="padding:16px; background:#FEF2F2; border:1px solid #EF4444; border-radius:8px; color:#991B1B; font-size:13px;">\u26A0\uFE0F Network/Client Error: ' + escapeHtml(err.message) + '</div>';
        }
      }
    }

    async function commitProvenanceBackfill() {
      var btnApply = document.getElementById('btn-confirm-prov-apply');
      var btnText = document.getElementById('btn-confirm-prov-text');
      var bodyEl = document.getElementById('prov-preview-body');

      if (!confirm('Are you sure you want to apply the IPOGuru provenance backfill? Only missing fields will receive provenance; existing records will never be overwritten.')) {
        return;
      }

      if (btnApply) {
        btnApply.disabled = true;
        btnApply.style.opacity = '0.6';
      }
      if (btnText) {
        btnText.innerHTML = '<i data-feather="loader"></i> Applying Backfill...';
      }
      if (window.feather) feather.replace();

      var result = null;
      try {
        var payload = currentProvBackfillScope === 'SINGLE' ? { ipoId: currentProvBackfillIpoId } : {};
        var res = await fetch(API_BASE + '/ipo-guru/provenance/apply', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        var json = await res.json();
        result = json.data || json;

        if (!res.ok || json.error || result.error) {
          var errMsg = (json.error && json.error.message) || (result.error && result.error.message) || result.message || ('HTTP ' + res.status);
          alert('Backfill failed: ' + errMsg);
          if (btnApply) { btnApply.disabled = false; btnApply.style.opacity = '1'; }
          if (btnText) btnText.textContent = 'Confirm & Apply Backfill';
          return;
        }
      } catch (networkErr) {
        console.error('Apply backfill network/server error:', networkErr);
        alert('Backfill apply error: ' + networkErr.message);
        if (btnApply) { btnApply.disabled = false; btnApply.style.opacity = '1'; }
        if (btnText) btnText.textContent = 'Confirm & Apply Backfill';
        return;
      }

      // Step 2: Database backfill write succeeded
      if (btnApply) {
        btnApply.disabled = true;
        btnApply.style.opacity = '0.85';
        btnApply.style.backgroundColor = '#10B981';
        btnApply.style.borderColor = '#059669';
      }
      if (btnText) {
        btnText.textContent = '\u2713 Backfill Applied Successfully';
      }

      if (bodyEl && result) {
        var addedCount = result.added || 0;
        var preservedCount = result.preserved || 0;
        var successBanner = '<div style="padding:16px 20px; background:#DCFCE7; border:1px solid #86EFAC; border-radius:10px; color:#15803D; font-size:14px; font-weight:600; margin-bottom:14px;">'
          + '\u2713 Backfill completed successfully: ' + addedCount + ' field(s) added, ' + preservedCount + ' field(s) preserved.'
          + '</div>';
        bodyEl.innerHTML = successBanner + bodyEl.innerHTML;
      }

      // Step 3: Attempt UI refresh safely and separately
      try {
        if (currentProvBackfillScope === 'SINGLE' && currentProvBackfillIpoId && typeof editManualIpo === 'function') {
          await editManualIpo(currentProvBackfillIpoId);
        } else if (typeof fetchManualIpos === 'function') {
          await fetchManualIpos();
        }
      } catch (refreshErr) {
        console.warn('Post-backfill UI refresh warning:', refreshErr);
        if (bodyEl) {
          var refreshWarn = '<div style="padding:10px 14px; background:#FEF3C7; border:1px solid #F59E0B; border-radius:8px; color:#92400E; font-size:12px; margin-bottom:12px;">'
            + '\u26A0\uFE0F Backfill completed successfully, but the page could not refresh automatically. Please reload the page to see updated badges.'
            + '</div>';
          bodyEl.innerHTML = refreshWarn + bodyEl.innerHTML;
        }
      }
    }

    var aiResearchPollingTimer = null;

    async function triggerAiResearchForCurrentIpo(forceRefresh) {
      var id = document.getElementById('form-ipo-id') ? document.getElementById('form-ipo-id').value : '';
      if (!id) {
        alert('Please select or save an IPO first before running AI research.');
        return;
      }

      var btn = document.getElementById('btn-enrich-ai');
      var btnText = document.getElementById('btn-enrich-ai-text');
      var originalText = btnText ? btnText.textContent : 'AI Research & Update';

      if (btn) {
        btn.disabled = true;
        btn.style.opacity = '0.6';
      }
      if (btnText) {
        btnText.textContent = 'Starting AI Research...';
      }

      var modal = document.getElementById('ai-enrichment-modal-overlay');
      var bodyEl = document.getElementById('ai-enrich-modal-body');
      var statusBadge = document.getElementById('ai-enrich-status-badge');

      if (modal && bodyEl) {
        modal.style.display = 'flex';
        if (statusBadge) {
          statusBadge.textContent = 'RUNNING';
          statusBadge.style.backgroundColor = '#EFF6FF';
          statusBadge.style.color = '#2563EB';
        }
        bodyEl.innerHTML = '<div style="padding:28px; text-align:center; display:flex; flex-direction:column; align-items:center; gap:12px;">'
          + '<div style="width:40px; height:40px; border:3px solid #E2E8F0; border-top-color:#4F46E5; border-radius:50%; animation:spin 1s linear infinite;"></div>'
          + '<div style="font-weight:700; font-size:15px; color:var(--text-main);" id="ai-research-progress-text">Launching background research worker...</div>'
          + '<div style="width:100%; max-width:320px; height:8px; background:var(--bg-hover); border-radius:4px; overflow:hidden; border:1px solid var(--border-color);">'
          + '<div id="ai-research-progress-bar" style="width:15%; height:100%; background:#4F46E5; transition:width 0.3s ease;"></div>'
          + '</div>'
          + '<div style="font-size:12px; color:var(--text-muted);">Researching live official filings across SEBI, NSE, BSE, & registrars. You may safely close this modal; jobs continue in background.</div>'
          + '</div>';
      }

      try {
        var startRes = await fetch(API_BASE + '/manual-ipos/' + id + '/research', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ forceRefresh: !!forceRefresh }),
        });

        var startJson = await startRes.json();
        var job = startJson.data || startJson;

        if (!startRes.ok || startJson.error || job.error) {
          var errMsg = (startJson.error && startJson.error.message) || (job.error && job.error.message) || job.message || ('HTTP ' + startRes.status);
          if (bodyEl) {
            bodyEl.innerHTML = '<div style="padding:16px; background:#FEF2F2; border:1px solid #EF4444; border-radius:8px; color:#991B1B; font-size:13px;">\u26A0\uFE0F Failed to start research job: ' + escapeHtml(errMsg) + '</div>';
          }
          if (statusBadge) {
            statusBadge.textContent = 'FAILED';
            statusBadge.style.backgroundColor = '#FEE2E2';
            statusBadge.style.color = '#DC2626';
          }
          return;
        }

        var jobId = job.jobId;

        // Poll for completion
        if (aiResearchPollingTimer) clearInterval(aiResearchPollingTimer);

        aiResearchPollingTimer = setInterval(async function() {
          try {
            var pollRes = await fetch(API_BASE + '/research/jobs/' + jobId);
            var pollJson = await pollRes.json();
            var pollJob = pollJson.data || pollJson;

            if (pollJob && pollJob.status) {
              var progText = document.getElementById('ai-research-progress-text');
              var progBar = document.getElementById('ai-research-progress-bar');
              if (progText && pollJob.progressMessage) {
                progText.textContent = pollJob.progressMessage;
              }
              if (progBar && typeof pollJob.progressPercent === 'number') {
                progBar.style.width = pollJob.progressPercent + '%';
              }

              if (pollJob.status === 'COMPLETED' || pollJob.status === 'COMPLETED_WITH_ERRORS' || pollJob.status === 'FAILED') {
                clearInterval(aiResearchPollingTimer);
                aiResearchPollingTimer = null;

                // Reload the manual IPO form to display newly applied data & updated provenance tags
                if (typeof editManualIpo === 'function') {
                  await editManualIpo(id);
                }

                showAiResearchResultModal(pollJob.summary, pollJob);
              }
            }
          } catch (pollErr) {
            console.error('Job polling error:', pollErr);
          }
        }, 1500);

      } catch (err) {
        console.error('AI Research Error:', err);
        if (bodyEl) {
          bodyEl.innerHTML = '<div style="padding:16px; background:#FEF2F2; border:1px solid #EF4444; border-radius:8px; color:#991B1B; font-size:13px;">\u26A0\uFE0F Network Error: ' + escapeHtml(err.message || String(err)) + '</div>';
        }
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.style.opacity = '1';
        }
        if (btnText) {
          btnText.textContent = originalText;
        }
      }
    }

    // Alias for existing callers
    var triggerAiEnrichmentForCurrentIpo = triggerAiResearchForCurrentIpo;

    function showAiResearchResultModal(summary, job) {
      var modal = document.getElementById('ai-enrichment-modal-overlay');
      if (!modal) return;

      var statusBadge = document.getElementById('ai-enrich-status-badge');
      var bodyEl = document.getElementById('ai-enrich-modal-body');

      var status = (job && job.status) || (summary ? 'COMPLETED' : 'UNKNOWN');
      var badgeBg = '#EEF2FF';
      var badgeFg = '#4F46E5';

      if (status === 'COMPLETED') {
        badgeBg = '#DCFCE7';
        badgeFg = '#15803D';
      } else if (status === 'COMPLETED_WITH_ERRORS') {
        badgeBg = '#FEF3C7';
        badgeFg = '#D97706';
      } else if (status === 'FAILED') {
        badgeBg = '#FEE2E2';
        badgeFg = '#DC2626';
      }

      if (statusBadge) {
        statusBadge.textContent = status;
        statusBadge.style.backgroundColor = badgeBg;
        statusBadge.style.color = badgeFg;
      }

      if (!summary) {
        if (bodyEl) {
          bodyEl.innerHTML = '<div style="padding:16px; background:#FEF2F2; border:1px solid #EF4444; border-radius:8px; color:#991B1B;">'
            + '<strong>Research Job Encountered Error:</strong> ' + escapeHtml((job && job.error) || 'No summary returned.')
            + '</div>';
        }
        return;
      }

      var html = '<div style="display:flex; flex-direction:column; gap:16px;">';

      if (summary.diagnosticCode && summary.diagnosticCode !== 'SUCCESS') {
        html += '<div style="padding:12px 14px; background:#FEF3C7; border:1px solid #F59E0B; border-radius:8px; color:#92400E; font-size:12px; display:flex; flex-direction:column; gap:4px;">'
          + '<div style="font-weight:700; display:flex; align-items:center; gap:6px;">'
          + '<span>\u26A0\uFE0F Upstream Research Diagnostic: [' + escapeHtml(summary.diagnosticCode) + ']</span>'
          + '</div>'
          + '<div>' + escapeHtml(summary.diagnosticMessage || 'Live search encountered an upstream issue. Review itemized field statuses below.') + '</div>'
          + '</div>';
      }

      // Summary Metric Cards
      html += '<div class="stats-grid" style="grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap:10px;">'
        + '<div class="stat-card" style="padding:10px;">'
        + '<div class="stat-title">Evaluated</div>'
        + '<div class="stat-value" style="font-size:18px;">' + (summary.fieldsInspected || summary.fieldsEvaluated || 0) + '</div>'
        + '</div>'
        + '<div class="stat-card" style="padding:10px;">'
        + '<div class="stat-title">Verified Applied</div>'
        + '<div class="stat-value" style="font-size:18px; color:#10B981;">+' + (summary.valuesAppliedCount ?? summary.appliedCount ?? 0) + '</div>'
        + '</div>'
        + '<div class="stat-card" style="padding:10px;">'
        + '<div class="stat-title">Unchanged</div>'
        + '<div class="stat-value" style="font-size:18px; color:#64748B;">' + (summary.valuesUnchangedCount ?? summary.unchangedCount ?? 0) + '</div>'
        + '</div>'
        + '<div class="stat-card" style="padding:10px;">'
        + '<div class="stat-title">Protected</div>'
        + '<div class="stat-value" style="font-size:18px; color:#3B82F6;">' + (summary.protectedCount || 0) + '</div>'
        + '</div>'
        + '<div class="stat-card" style="padding:10px;">'
        + '<div class="stat-title">Conflicts</div>'
        + '<div class="stat-value" style="font-size:18px; color:#F59E0B;">' + (summary.conflictsCount || 0) + '</div>'
        + '</div>'
        + '<div class="stat-card" style="padding:10px;">'
        + '<div class="stat-title">Unverifiable / Skipped</div>'
        + '<div class="stat-value" style="font-size:18px; color:#94A3B8;">' + ((summary.unverifiableCount || 0) + (summary.skippedCount || 0) + (summary.missingCount || 0)) + '</div>'
        + '</div>'
        + '</div>';

      // Itemized Field-by-Field Reconciliation Table
      var decisions = summary.decisions || [];
      if (decisions.length > 0) {
        html += '<div style="font-size:13px; font-weight:700; color:var(--text-main); margin-top:4px;">Field-Level Reconciliation Audit Report:</div>';
        html += '<div class="grid-table-box" style="max-height:420px; overflow-y:auto;"><table style="min-width:780px;">'
          + '<thead><tr>'
          + '<th>Field</th>'
          + '<th>Current DB</th>'
          + '<th>Researched Candidate</th>'
          + '<th>Source & Evidence</th>'
          + '<th>Status</th>'
          + '<th>Action</th>'
          + '</tr></thead><tbody>';

        decisions.forEach(function(d) {
          var statusBadge = '';
          var rowBg = '';

          if (d.status === 'VERIFIED_UPDATE') {
            statusBadge = '<span style="display:inline-flex; align-items:center; gap:4px; padding:2px 8px; border-radius:6px; font-size:11px; font-weight:700; background:#DCFCE7; color:#15803D; border:1px solid #86EFAC;">\u2713 VERIFIED UPDATE</span>';
            rowBg = 'background:rgba(34,197,94,0.04);';
          } else if (d.status === 'UNCHANGED') {
            statusBadge = '<span style="padding:2px 8px; border-radius:6px; font-size:11px; font-weight:600; background:#F1F5F9; color:#64748B;">UNCHANGED</span>';
          } else if (d.status === 'PROTECTED') {
            statusBadge = '<span style="padding:2px 8px; border-radius:6px; font-size:11px; font-weight:700; background:#EFF6FF; color:#1D4ED8; border:1px solid #BFDBFE;">\uD83D\uDEE1\uFE0F PROTECTED</span>';
            rowBg = 'background:rgba(59,130,246,0.04);';
          } else if (d.status === 'CONFLICTING_SOURCES') {
            statusBadge = '<span style="padding:2px 8px; border-radius:6px; font-size:11px; font-weight:700; background:#FFEDD5; color:#C2410C;">\u26A0\uFE0F CONFLICT</span>';
            rowBg = 'background:rgba(249,115,22,0.04);';
          } else if (d.status === 'UNVERIFIABLE') {
            statusBadge = '<span style="padding:2px 8px; border-radius:6px; font-size:11px; font-weight:500; background:#FEF3C7; color:#B45309;">UNVERIFIABLE</span>';
          } else if (d.status === 'SKIPPED') {
            statusBadge = '<span style="padding:2px 8px; border-radius:6px; font-size:11px; font-weight:500; background:#F8FAFC; color:#64748B; border:1px solid #E2E8F0;">SKIPPED</span>';
          } else if (d.status === 'FAILED') {
            statusBadge = '<span style="padding:2px 8px; border-radius:6px; font-size:11px; font-weight:700; background:#FEE2E2; color:#B91C1C;">FAILED</span>';
          } else {
            statusBadge = '<span style="padding:2px 8px; border-radius:6px; font-size:11px; color:#94A3B8;">MISSING</span>';
          }

          var actionPill = d.applied
            ? '<span style="padding:2px 8px; border-radius:6px; font-size:11px; font-weight:700; background:#10B981; color:#FFFFFF;">APPLIED</span>'
            : '<span style="padding:2px 8px; border-radius:6px; font-size:11px; color:var(--text-subtle);">KEPT AS-IS</span>';

          var srcInfo = '';
          if (d.sourceUrl) {
            srcInfo = '<div style="font-size:11px;"><a href="' + escapeHtml(d.sourceUrl) + '" target="_blank" style="color:#2563EB; text-decoration:underline;">' + escapeHtml(d.sourceAuthority || 'Source') + '</a></div>';
          } else if (d.existingProvenance) {
            srcInfo = '<div style="font-size:11px; color:#475569; font-weight:500;">Existing: ' + escapeHtml(d.existingProvenance.sourceLabel || d.existingProvenance.sourceCode) + '</div>';
          } else {
            srcInfo = '<div style="font-size:11px; color:var(--text-subtle);">(None)</div>';
          }

          if (d.evidence) {
            srcInfo += '<div style="font-size:10px; color:var(--text-muted); max-width:260px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="' + escapeHtml(d.evidence) + '">' + escapeHtml(d.evidence) + '</div>';
          } else if (!d.sourceUrl && !d.existingProvenance) {
            srcInfo += '<div style="font-size:10px; color:var(--text-subtle);">(No source evidence)</div>';
          }

          html += '<tr style="' + rowBg + '">'
            + '<td style="font-weight:600; font-size:12px;">' + escapeHtml(d.fieldLabel || d.fieldKey) + '</td>'
            + '<td style="font-size:12px; font-family:monospace; color:var(--text-main);">' + escapeHtml(d.currentValueDisplay || '-') + '</td>'
            + '<td style="font-size:12px; font-family:monospace; font-weight:600; color:' + (d.applied ? '#10B981' : 'var(--text-main)') + ';">' + escapeHtml(d.candidateValueDisplay || '-') + '</td>'
            + '<td>' + srcInfo + '</td>'
            + '<td>' + statusBadge + '<div style="font-size:10px; color:var(--text-muted); margin-top:2px;">' + escapeHtml(d.statusReason) + '</div></td>'
            + '<td>' + actionPill + '</td>'
            + '</tr>';
        });

        html += '</tbody></table></div>';
      }

      html += '</div>';

      if (bodyEl) bodyEl.innerHTML = html;
      modal.style.display = 'flex';
    }

    // Alias for backward compatibility
    var showAiEnrichmentResultModal = showAiResearchResultModal;

    function closeAiEnrichmentModal() {
      if (aiResearchPollingTimer) {
        clearInterval(aiResearchPollingTimer);
        aiResearchPollingTimer = null;
      }
      var modal = document.getElementById('ai-enrichment-modal-overlay');
      if (modal) modal.style.display = 'none';
    }

    // ==========================================
    // SYNC ACTIVITY LOGS SCRIPT
    // ==========================================
    var syncCurrentPage = 1;
    var syncCurrentTrigger = 'ALL';
    var syncCurrentLimit = 20;

    var syncDetailRunId = null;
    var syncDetailCurrentAction = 'ALL';
    var syncDetailSearchQuery = '';
    var syncDetailCurrentPage = 1;
    var syncDetailLimit = 50;
    var syncDetailSearchTimer = null;

    function filterSyncRuns(trigger) {
      syncCurrentTrigger = trigger;
      syncCurrentPage = 1;
      var filterButtons = ['sync-filter-all', 'sync-filter-auto', 'sync-filter-manual'];
      for (var f = 0; f < filterButtons.length; f++) {
        var b = document.getElementById(filterButtons[f]);
        if (b) b.classList.remove('active');
      }
      var activeBtn = document.getElementById('sync-filter-' + trigger.toLowerCase());
      if (activeBtn) activeBtn.classList.add('active');
      loadSyncLogs(1);
    }

    async function loadSyncLogs(page) {
      if (page) syncCurrentPage = page;
      var tbody = document.getElementById('sync-runs-table-body');
      var badge = document.getElementById('sync-runs-count-badge');
      var pagination = document.getElementById('sync-runs-pagination');
      if (tbody) {
        tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding:32px; color:var(--text-muted);"><i data-feather="loader" class="spin"></i> Loading sync runs...</td></tr>';
        if (window.feather) feather.replace();
      }

      try {
        var url = API_BASE + '/sync-logs?page=' + syncCurrentPage + '&limit=' + syncCurrentLimit;
        if (syncCurrentTrigger !== 'ALL') {
          url += '&trigger=' + encodeURIComponent(syncCurrentTrigger);
        }
        var res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var json = await res.json();
        var runs = json.data || [];
        var total = json.pagination ? json.pagination.total : runs.length;
        var totalPages = json.pagination ? json.pagination.totalPages : 1;

        if (badge) badge.textContent = total + ' run(s) logged';

        if (!runs.length) {
          if (tbody) tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding:32px; color:var(--text-muted);">No sync runs recorded yet.</td></tr>';
          if (pagination) pagination.style.display = 'none';
          return;
        }

        var html = '';
        for (var i = 0; i < runs.length; i++) {
          var r = runs[i];
          var d = new Date(r.startedAt);
          var datePart = !isNaN(d.getTime())
            ? d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
            : '-';
          var timePart = !isNaN(d.getTime())
            ? d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })
            : '-';

          var triggerBadge = r.trigger === 'AUTO'
            ? '<span style="display:inline-block; font-size:11px; padding:2px 8px; border-radius:10px; background:rgba(79,70,229,0.12); color:#4F46E5; font-weight:600;">AUTO' + (r.slot ? ' (' + escapeHtml(r.slot) + ')' : '') + '</span>'
            : '<span style="display:inline-block; font-size:11px; padding:2px 8px; border-radius:10px; background:rgba(107,114,128,0.15); color:var(--text-main); font-weight:600;">MANUAL</span>';

          var statusBadge = '';
          if (r.status === 'SUCCESS') {
            statusBadge = '<span style="display:inline-block; font-size:11px; padding:2px 8px; border-radius:10px; background:rgba(16,185,129,0.12); color:#10B981; font-weight:600;">SUCCESS</span>';
          } else if (r.status === 'PARTIAL_FAILURE') {
            statusBadge = '<span style="display:inline-block; font-size:11px; padding:2px 8px; border-radius:10px; background:rgba(245,158,11,0.12); color:#F59E0B; font-weight:600;">PARTIAL</span>';
          } else {
            statusBadge = '<span style="display:inline-block; font-size:11px; padding:2px 8px; border-radius:10px; background:rgba(239,68,68,0.12); color:#EF4444; font-weight:600;">FAILED</span>';
          }

          var durationSec = (r.durationMs / 1000).toFixed(1) + 's';

          var addedDisplay = r.insertedCount > 0
            ? '<span style="font-weight:700; color:#10B981;">+' + r.insertedCount + '</span>'
            : '<span style="color:var(--text-muted);">0</span>';
          var updatedDisplay = r.updatedCount > 0
            ? '<span style="font-weight:700; color:#3B82F6;">~' + r.updatedCount + '</span>'
            : '<span style="color:var(--text-muted);">0</span>';
          var unchangedDisplay = '<span style="color:var(--text-muted);">' + (r.unchangedCount || 0) + '</span>';
          var failedDisplay = r.failedCount > 0
            ? '<span style="font-weight:700; color:#EF4444;">!' + r.failedCount + '</span>'
            : '<span style="color:var(--text-muted);">0</span>';

          html += '<tr style="border-bottom:1px solid var(--border-color);">'
            + '<td style="padding:10px 14px;"><div style="font-weight:600; font-size:12px; color:var(--text-main);">' + datePart + '</div><div style="font-size:11px; color:var(--text-muted); font-family:monospace;">' + timePart + '</div></td>'
            + '<td style="padding:10px 14px;">' + triggerBadge + '</td>'
            + '<td style="padding:10px 14px;">' + statusBadge + '</td>'
            + '<td style="padding:10px 14px; text-align:right; font-size:12px; font-family:monospace;">' + durationSec + '</td>'
            + '<td style="padding:10px 14px; text-align:right; font-size:12px; font-weight:600;">' + (r.totalFetched || 0) + '</td>'
            + '<td style="padding:10px 14px; text-align:right; font-size:12px;">' + addedDisplay + '</td>'
            + '<td style="padding:10px 14px; text-align:right; font-size:12px;">' + updatedDisplay + '</td>'
            + '<td style="padding:10px 14px; text-align:right; font-size:12px;">' + unchangedDisplay + '</td>'
            + '<td style="padding:10px 14px; text-align:right; font-size:12px;">' + failedDisplay + '</td>'
            + '<td style="padding:10px 14px; text-align:center;">'
            + '<button class="btn-secondary" style="font-size:11px; padding:4px 9px;" data-run-id="' + escapeHtml(r.id) + '" onclick="viewSyncRunDetails(this.dataset.runId)">View Details</button>'
            + '</td>'
            + '</tr>';
        }
        if (tbody) tbody.innerHTML = html;

        if (pagination) {
          pagination.style.display = totalPages > 1 ? 'flex' : 'none';
          var pageInfo = document.getElementById('sync-page-info');
          if (pageInfo) pageInfo.textContent = 'Page ' + syncCurrentPage + ' of ' + totalPages;
          var prevBtn = document.getElementById('sync-prev-btn');
          if (prevBtn) prevBtn.disabled = syncCurrentPage <= 1;
          var nextBtn = document.getElementById('sync-next-btn');
          if (nextBtn) nextBtn.disabled = syncCurrentPage >= totalPages;
        }

        if (window.feather) feather.replace();
      } catch (err) {
        if (tbody) tbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding:32px; color:#EF4444;">Failed to load sync activity logs: ' + escapeHtml(err.message || String(err)) + '</td></tr>';
      }
    }

    function prevSyncPage() {
      if (syncCurrentPage > 1) loadSyncLogs(syncCurrentPage - 1);
    }
    function nextSyncPage() {
      loadSyncLogs(syncCurrentPage + 1);
    }

    async function viewSyncRunDetails(runId) {
      syncDetailRunId = runId;
      syncDetailCurrentAction = 'ALL';
      syncDetailSearchQuery = '';
      syncDetailCurrentPage = 1;

      var overlay = document.getElementById('sync-run-detail-overlay');
      var searchInput = document.getElementById('sync-detail-search');
      if (searchInput) searchInput.value = '';

      var actionFilters = ['sync-item-filter-all', 'sync-item-filter-added', 'sync-item-filter-updated', 'sync-item-filter-failed'];
      for (var af = 0; af < actionFilters.length; af++) {
        var b = document.getElementById(actionFilters[af]);
        if (b) b.classList.remove('active');
      }
      var allBtn = document.getElementById('sync-item-filter-all');
      if (allBtn) allBtn.classList.add('active');

      if (overlay) overlay.style.display = 'flex';
      await loadSyncRunItems();
    }

    function closeSyncDetailModal() {
      var overlay = document.getElementById('sync-run-detail-overlay');
      if (overlay) overlay.style.display = 'none';
    }

    function filterSyncItems(action) {
      syncDetailCurrentAction = action;
      syncDetailCurrentPage = 1;
      var actionFilters = ['sync-item-filter-all', 'sync-item-filter-added', 'sync-item-filter-updated', 'sync-item-filter-failed'];
      for (var af = 0; af < actionFilters.length; af++) {
        var b = document.getElementById(actionFilters[af]);
        if (b) b.classList.remove('active');
      }
      var btn = document.getElementById('sync-item-filter-' + action.toLowerCase());
      if (btn) btn.classList.add('active');
      loadSyncRunItems();
    }

    function debounceSyncDetailSearch() {
      if (syncDetailSearchTimer) clearTimeout(syncDetailSearchTimer);
      syncDetailSearchTimer = setTimeout(function() {
        var input = document.getElementById('sync-detail-search');
        syncDetailSearchQuery = input ? input.value.trim() : '';
        syncDetailCurrentPage = 1;
        loadSyncRunItems();
      }, 300);
    }

    function prevSyncItemPage() {
      if (syncDetailCurrentPage > 1) {
        syncDetailCurrentPage--;
        loadSyncRunItems();
      }
    }
    function nextSyncItemPage() {
      syncDetailCurrentPage++;
      loadSyncRunItems();
    }

    async function loadSyncRunItems() {
      if (!syncDetailRunId) return;
      var container = document.getElementById('sync-detail-items-container');
      if (container) {
        container.innerHTML = '<div style="text-align:center; padding:32px; color:var(--text-muted);"><i data-feather="loader" class="spin"></i> Loading item diffs...</div>';
        if (window.feather) feather.replace();
      }

      try {
        var url = API_BASE + '/sync-logs/' + encodeURIComponent(syncDetailRunId) + '?page=' + syncDetailCurrentPage + '&limit=' + syncDetailLimit;
        if (syncDetailCurrentAction !== 'ALL') {
          url += '&action=' + encodeURIComponent(syncDetailCurrentAction);
        }
        if (syncDetailSearchQuery) {
          url += '&q=' + encodeURIComponent(syncDetailSearchQuery);
        }

        var res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var json = await res.json();
        var run = json.run;
        var items = json.data || [];
        var total = json.pagination ? json.pagination.total : items.length;
        var totalPages = json.pagination ? json.pagination.totalPages : 1;

        // Render run header
        if (run) {
          var titleEl = document.getElementById('sync-detail-title');
          var statusBadgeEl = document.getElementById('sync-detail-status-badge');
          var metaEl = document.getElementById('sync-detail-meta');

          var d = new Date(run.startedAt);
          var dtStr = !isNaN(d.getTime())
            ? d.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }) + ', ' + d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: true })
            : '-';

          if (titleEl) titleEl.textContent = 'Sync Run: ' + dtStr + ' IST';
          if (statusBadgeEl) {
            var color = run.status === 'SUCCESS' ? '#10B981' : run.status === 'PARTIAL_FAILURE' ? '#F59E0B' : '#EF4444';
            var bg = run.status === 'SUCCESS' ? 'rgba(16,185,129,0.12)' : run.status === 'PARTIAL_FAILURE' ? 'rgba(245,158,11,0.12)' : 'rgba(239,68,68,0.12)';
            statusBadgeEl.innerHTML = '<span style="font-size:11px; padding:2px 8px; border-radius:10px; background:' + bg + '; color:' + color + '; font-weight:700;">' + escapeHtml(run.status) + '</span>';
          }
          if (metaEl) {
            metaEl.innerHTML = 'Trigger: <strong>' + escapeHtml(run.trigger) + (run.slot ? ' (' + escapeHtml(run.slot) + ')' : '') + '</strong> &middot; '
              + 'Duration: <strong>' + (run.durationMs / 1000).toFixed(1) + 's</strong> &middot; '
              + 'Total Fetched: <strong>' + run.totalFetched + '</strong> &middot; '
              + '<span style="color:#10B981; font-weight:600;">Added: ' + run.insertedCount + '</span> &middot; '
              + '<span style="color:#3B82F6; font-weight:600;">Updated: ' + run.updatedCount + '</span> &middot; '
              + '<span style="color:var(--text-muted);">Unchanged: ' + run.unchangedCount + '</span> &middot; '
              + '<span style="color:#EF4444; font-weight:600;">Failed: ' + run.failedCount + '</span>';
          }

          // Update action filter counts
          var addedBtn = document.getElementById('sync-item-filter-added');
          if (addedBtn) addedBtn.textContent = 'Added (' + run.insertedCount + ')';
          var updatedBtn = document.getElementById('sync-item-filter-updated');
          if (updatedBtn) updatedBtn.textContent = 'Updated (' + run.updatedCount + ')';
          var failedBtn = document.getElementById('sync-item-filter-failed');
          if (failedBtn) failedBtn.textContent = 'Failed (' + run.failedCount + ')';
        }

        if (!items.length) {
          if (container) {
            container.innerHTML = '<div style="text-align:center; padding:36px; color:var(--text-muted);">'
              + (syncDetailCurrentAction === 'ALL' && !syncDetailSearchQuery
                ? 'All IPOs in this run were identical and unchanged (0 mutations recorded).'
                : 'No items match the selected filter.')
              + '</div>';
          }
          var pagEl = document.getElementById('sync-detail-pagination');
          if (pagEl) pagEl.style.display = 'none';
          return;
        }

        var html = '<div style="display:flex; flex-direction:column; gap:12px;">';
        for (var i = 0; i < items.length; i++) {
          var item = items[i];
          var actColor = item.action === 'ADDED' ? '#10B981' : item.action === 'UPDATED' ? '#3B82F6' : '#EF4444';
          var actBg = item.action === 'ADDED' ? 'rgba(16,185,129,0.1)' : item.action === 'UPDATED' ? 'rgba(59,130,246,0.1)' : 'rgba(239,68,68,0.1)';

          html += '<div style="background:var(--bg-card); border:1px solid var(--border-color); border-radius:10px; padding:14px 16px;">';
          // Item Header
          html += '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">';
          html += '<div style="display:flex; align-items:center; gap:8px;">';
          html += '<span style="font-weight:700; font-size:14px; color:var(--text-main);">' + escapeHtml(item.ipoName) + '</span>';
          if (item.externalSlug) {
            html += '<span style="font-size:11px; font-family:monospace; background:var(--bg-hover); padding:1px 6px; border-radius:4px; color:var(--text-muted);">' + escapeHtml(item.externalSlug) + '</span>';
          }
          html += '</div>';
          html += '<span style="font-size:11px; font-weight:700; padding:2px 8px; border-radius:10px; background:' + actBg + '; color:' + actColor + ';">' + escapeHtml(item.action) + '</span>';
          html += '</div>';

          // Item Body: Diffs or Error Reason
          if (item.action === 'FAILED') {
            html += '<div style="padding:10px 12px; background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.2); border-radius:8px; color:#DC2626; font-size:12px;">'
              + '<strong>Error:</strong> ' + escapeHtml(item.errorReason || 'Unknown error during sync')
              + '</div>';
          } else if (item.action === 'UPDATED' && item.changes && Array.isArray(item.changes) && item.changes.length > 0) {
            html += '<div style="overflow-x:auto;">'
              + '<table style="width:100%; border-collapse:collapse; font-size:12px;">'
              + '<thead><tr style="border-bottom:1px solid var(--border-color); text-align:left; color:var(--text-muted); font-size:11px; text-transform:uppercase;">'
              + '<th style="padding:6px 10px; width:220px;">Field</th>'
              + '<th style="padding:6px 10px;">Previous Value (Before)</th>'
              + '<th style="padding:6px 10px;">New Value (After)</th>'
              + '</tr></thead><tbody>';
            for (var c = 0; c < item.changes.length; c++) {
              var ch = item.changes[c];
              var beforeVal = ch.before == null ? '<span style="color:var(--text-muted); font-style:italic;">null</span>' : escapeHtml(String(ch.before));
              var afterVal = ch.after == null ? '<span style="color:var(--text-muted); font-style:italic;">null</span>' : escapeHtml(String(ch.after));
              html += '<tr style="border-bottom:1px solid var(--border-color);">'
                + '<td style="padding:6px 10px; font-weight:600; color:var(--text-main); font-family:monospace;">' + escapeHtml(ch.field) + '</td>'
                + '<td style="padding:6px 10px; color:#EF4444; font-family:monospace;">' + beforeVal + '</td>'
                + '<td style="padding:6px 10px; color:#10B981; font-family:monospace; font-weight:600;">' + afterVal + '</td>'
                + '</tr>';
            }
            html += '</tbody></table></div>';
          } else if (item.action === 'ADDED' && item.changes && Array.isArray(item.changes) && item.changes.length > 0) {
            html += '<div style="display:flex; flex-wrap:wrap; gap:8px;">';
            for (var a = 0; a < item.changes.length; a++) {
              var initField = item.changes[a];
              html += '<div style="font-size:11px; padding:4px 8px; border-radius:6px; background:var(--bg-hover); border:1px solid var(--border-color);">'
                + '<span style="color:var(--text-muted);">' + escapeHtml(initField.field) + ':</span> '
                + '<strong style="color:var(--text-main); font-family:monospace;">' + escapeHtml(String(initField.after != null ? initField.after : '—')) + '</strong>'
                + '</div>';
            }
            html += '</div>';
          } else {
            html += '<div style="font-size:12px; color:var(--text-muted); font-style:italic;">No recorded field modifications.</div>';
          }

          html += '</div>'; // End item box
        }
        html += '</div>'; // End items list

        if (container) container.innerHTML = html;

        var detailPagination = document.getElementById('sync-detail-pagination');
        if (detailPagination) {
          detailPagination.style.display = totalPages > 1 ? 'flex' : 'none';
          var detailPageInfo = document.getElementById('sync-item-page-info');
          if (detailPageInfo) detailPageInfo.textContent = 'Page ' + syncDetailCurrentPage + ' of ' + totalPages + ' (' + total + ' items)';
          var detailPrevBtn = document.getElementById('sync-item-prev-btn');
          if (detailPrevBtn) detailPrevBtn.disabled = syncDetailCurrentPage <= 1;
          var detailNextBtn = document.getElementById('sync-item-next-btn');
          if (detailNextBtn) detailNextBtn.disabled = syncDetailCurrentPage >= totalPages;
        }

        if (window.feather) feather.replace();
      } catch (err) {
        if (container) container.innerHTML = '<div style="text-align:center; padding:32px; color:#EF4444;">Failed to load sync run items: ' + escapeHtml(err.message || String(err)) + '</div>';
      }
    }

    // =====================================================
    // 10B. USER FEEDBACK & MESSAGES
    // =====================================================
    let feedbackCurrentPage = 1;
    let feedbackSearchTimer = null;

    function debounceFeedbackSearch() {
      if (feedbackSearchTimer) clearTimeout(feedbackSearchTimer);
      feedbackSearchTimer = setTimeout(() => {
        loadFeedback(1);
      }, 300);
    }

    function navigateFeedbackPage(delta) {
      loadFeedback(feedbackCurrentPage + delta);
    }

    async function loadFeedback(page = 1) {
      feedbackCurrentPage = Math.max(1, page);
      const statusSelect = document.getElementById('feedback-status-filter');
      const statusFilter = statusSelect ? statusSelect.value : 'ALL';
      const limitSelect = document.getElementById('feedback-limit-filter');
      const limit = limitSelect ? parseInt(limitSelect.value, 10) || 20 : 20;
      const searchInput = document.getElementById('feedback-search-input');
      const searchQuery = searchInput ? searchInput.value.trim() : '';

      const tableBody = document.getElementById('feedback-table-body');
      const emptyState = document.getElementById('feedback-empty-state');
      const errorBanner = document.getElementById('feedback-error-banner');
      const errorText = document.getElementById('feedback-error-text');

      if (errorBanner) errorBanner.style.display = 'none';
      if (emptyState) emptyState.style.display = 'none';
      if (tableBody) {
        tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:32px; color:var(--text-muted);"><i data-feather="loader" class="spin"></i> Loading feedback messages...</td></tr>';
        if (window.feather) feather.replace();
      }

      try {
        const url = API_BASE + '/feedback?page=' + feedbackCurrentPage + '&limit=' + limit + '&q=' + encodeURIComponent(searchQuery) + '&status=' + encodeURIComponent(statusFilter);
        const res = await fetch(url);
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          const errMsg = (errData && (errData.message || (errData.error && errData.error.message))) || ('Failed to load feedback: HTTP ' + res.status);
          throw new Error(errMsg);
        }
        const raw = await res.json();
        const data = raw.data || raw;
        const items = data.items || [];
        const total = typeof data.total === 'number' ? data.total : items.length;
        const totalPages = data.totalPages || 1;
        const counts = data.counts || {
          total: total,
          open: items.filter(i => i.status === 'OPEN').length,
          resolved: items.filter(i => i.status === 'RESOLVED').length,
        };

        const statTotal = document.getElementById('stat-feedback-total');
        if (statTotal) statTotal.textContent = counts.total.toLocaleString();
        const statOpen = document.getElementById('stat-feedback-open');
        if (statOpen) statOpen.textContent = counts.open.toLocaleString();
        const statResolved = document.getElementById('stat-feedback-resolved');
        if (statResolved) statResolved.textContent = counts.resolved.toLocaleString();
        const navBadge = document.getElementById('nav-feedback-open-count');
        if (navBadge) navBadge.textContent = counts.open > 0 ? (counts.open + ' Open') : '';

        const startItem = total === 0 ? 0 : (feedbackCurrentPage - 1) * limit + 1;
        const endItem = Math.min(feedbackCurrentPage * limit, total);
        const pagInfo = document.getElementById('feedback-pagination-info');
        if (pagInfo) pagInfo.textContent = 'Showing ' + startItem + '-' + endItem + ' of ' + total + ' messages';

        const prevBtn = document.getElementById('feedback-prev-btn');
        if (prevBtn) prevBtn.disabled = feedbackCurrentPage <= 1;
        const nextBtn = document.getElementById('feedback-next-btn');
        if (nextBtn) nextBtn.disabled = feedbackCurrentPage >= totalPages;
        const pageInd = document.getElementById('feedback-page-indicator');
        if (pageInd) pageInd.textContent = 'Page ' + feedbackCurrentPage + ' of ' + totalPages;

        if (!tableBody) return;
        if (items.length === 0) {
          tableBody.innerHTML = '';
          if (emptyState) emptyState.style.display = 'block';
          return;
        }
        if (emptyState) emptyState.style.display = 'none';

        let html = '';
        for (const item of items) {
          const isResolved = item.status === 'RESOLVED';
          const statusBadge = isResolved
            ? '<span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700; background:rgba(16,185,129,0.15); color:#10B981; border:1px solid rgba(16,185,129,0.3);">Resolved</span>'
            : '<span style="display:inline-flex; align-items:center; gap:4px; padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700; background:rgba(245,158,11,0.15); color:#F59E0B; border:1px solid rgba(245,158,11,0.3);">Open</span>';

          const dateStr = item.createdAt
            ? new Date(item.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            : '&mdash;';
          const shortUid = item.userId && item.userId.length > 18
            ? (item.userId.slice(0, 8) + '...' + item.userId.slice(-5))
            : (item.userId || '&mdash;');
          const platformLabel = escapeHtml(item.platform || 'unknown') + (item.appVersion ? (' v' + escapeHtml(item.appVersion)) : '');
          const promoBadge = item.isLaunchPromo
            ? '<div style="margin-top:4px;"><span style="display:inline-block; padding:1px 6px; border-radius:8px; font-size:10px; font-weight:700; background:rgba(99,102,241,0.15); color:#6366F1;">Early Access</span></div>'
            : '';

          const nextStatus = isResolved ? 'OPEN' : 'RESOLVED';
          const btnClass = isResolved ? 'btn-secondary' : 'btn-primary';
          const btnStyle = isResolved
            ? 'font-size:11px; padding:4px 10px;'
            : 'font-size:11px; padding:4px 10px; background:#10B981; border-color:#059669; color:#FFF;';
          const btnLabel = isResolved ? 'Reopen' : 'Mark Resolved';

          html += '<tr style="border-bottom:1px solid var(--border-color); vertical-align:top;">'
            + '<td style="padding:12px 14px; font-size:12px; color:var(--text-muted); white-space:nowrap;">' + dateStr + '</td>'
            + '<td style="padding:12px 14px;">'
              + '<div style="font-weight:600; font-size:13px; color:var(--text-main);">' + escapeHtml(item.email || 'No email') + '</div>'
              + '<div style="font-family:monospace; font-size:11px; color:var(--text-muted); margin-top:2px;" title="' + escapeHtml(item.userId || '') + '">' + escapeHtml(shortUid) + '</div>'
            + '</td>'
            + '<td style="padding:12px 14px; font-size:12px; color:var(--text-main); white-space:nowrap;">'
              + '<div>' + platformLabel + '</div>'
              + promoBadge
            + '</td>'
            + '<td style="padding:12px 14px; font-size:13px; color:var(--text-main); max-width:440px; white-space:pre-wrap; word-break:break-word; line-height:1.45;">' + escapeHtml(item.message || '') + '</td>'
            + '<td style="padding:12px 14px; white-space:nowrap;">' + statusBadge + '</td>'
            + '<td style="padding:12px 14px; text-align:right; white-space:nowrap;">'
              + '<button class="' + btnClass + '" style="' + btnStyle + '" data-id="' + escapeHtml(item.id) + '" data-status="' + nextStatus + '" onclick="toggleFeedbackStatus(this.dataset.id, this.dataset.status)">'
                + btnLabel
              + '</button>'
            + '</td>'
          + '</tr>';
        }

        tableBody.innerHTML = html;
        if (window.feather) feather.replace();
      } catch (err) {
        console.error('loadFeedback error:', err);
        if (emptyState) emptyState.style.display = 'none';
        if (errorBanner) {
          if (errorText) errorText.textContent = err.message || 'Failed to load feedback';
          errorBanner.style.display = 'block';
        }
        if (tableBody) {
          tableBody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding:32px 16px; color:#EF4444;">' + escapeHtml(err.message || 'Failed to load feedback') + '</td></tr>';
        }
      }
    }

    async function toggleFeedbackStatus(id, nextStatus) {
      try {
        const res = await fetch(API_BASE + '/feedback/' + encodeURIComponent(id), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: nextStatus }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error((errData && errData.message) || ('Update failed: HTTP ' + res.status));
        }
        if (typeof showToast === 'function') {
          showToast('Feedback marked as ' + (nextStatus === 'RESOLVED' ? 'Resolved' : 'Open'), 'success');
        }
        loadFeedback(feedbackCurrentPage);
      } catch (err) {
        if (typeof showToast === 'function') {
          showToast(err.message || 'Failed to update feedback status', 'error');
        }
      }
    }

    // Init handled by readyState check
  </script>
</body>
</html>`;
}
