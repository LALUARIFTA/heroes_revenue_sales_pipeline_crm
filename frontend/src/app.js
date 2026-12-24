import '@fontsource-variable/inter';
import Chart from 'chart.js/auto';
import { getSeedData, STAGES, STAGE_MAP, TEAM_MEMBERS } from './data/demo.js';
import { escapeHtml, fmtCompact, fmtCurrency } from './lib/format.js';
import { renderIcons } from './lib/icons.js';
import { loadState, saveState } from './lib/storage.js';
import './styles/main.css';

let appState = loadState();
let uiState = {
  activeView: 'deals',
  // Deals view filters
  dealTab: 'all',          // all | q4 | needsYou | won
  dealStageFilter: null,   // null or stage key
  dealOwnerFilter: 'Anyone',
  dealGroupBy: 'None',     // None | Stage | Owner | Industry
  dealSortBy: 'value_desc',// value_desc | value_asc | prob_desc | prob_asc | touch_asc | name_asc
  dealSearch: '',
  dealSavedView: null,     // null | enterprise | stalled | emea
  dealPage: 1,
  dealPerPage: 15,
  dealAnalyticsRange: 'Q4',
  // Companies view filters
  compSearch: '', compIndustry: 'All', compSort: 'arr_desc', compPage: 1, compPerPage: 10,
  // Contacts view filters
  contSearch: '', contFilter: 'All', contSort: 'name_asc', contPage: 1, contPerPage: 12,
  // Tasks view filters
  taskSearch: '', taskFilter: 'Open', taskSort: 'priority', taskPage: 1, taskPerPage: 10,
  // Inbox view filters
  inboxFilter: 'All', inboxSearch: '', selectedMessageId: 'm1',
  // Forecast view filters
  forecastRange: 'Q4 2026',
  // Bulk selection keyed by entity ID
  selectedIds: new Set(),
  // Modal context
  modalMode: null,
  modalEditId: null
};

const chartRegistry = {};

function getMemberByName(name) {
  return TEAM_MEMBERS.find(m => m.name === name) || TEAM_MEMBERS[0];
}

function avatarFallback(imgEl, initials) {
  if (!imgEl || imgEl.dataset.fallbackApplied) return;
  imgEl.dataset.fallbackApplied = '1';
  const safe = escapeHtml((initials || 'HR').slice(0, 2).toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" rx="32" fill="#EEF2FF"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#4F46E5" font-family="Inter,sans-serif" font-size="24" font-weight="600">${safe}</text></svg>`;
  imgEl.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function destroyChart(id) {
  if (chartRegistry[id]) {
    try { chartRegistry[id].destroy(); } catch (e) {}
    delete chartRegistry[id];
  }
}

function destroyAllCharts() {
  Object.keys(chartRegistry).forEach(destroyChart);
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  const colors = type === 'error'
    ? 'bg-rose-600 text-white border-rose-500'
    : type === 'info'
      ? 'bg-slate-900 text-white border-slate-700'
      : 'bg-slate-900 text-white border-slate-700';
  const icon = type === 'error' ? 'alert-circle' : type === 'info' ? 'info' : 'check-circle-2';
  const iconColor = type === 'error' ? 'text-white' : type === 'info' ? 'text-brand-300' : 'text-emerald-400';
  el.className = `pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-xl text-[12.5px] font-medium anim-fade-up ${colors}`;
  el.innerHTML = `<i data-lucide="${icon}" class="w-4 h-4 ${iconColor} shrink-0"></i><span>${escapeHtml(message)}</span>`;
  container.appendChild(el);
  renderIcons(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3000);
}

function animateCountUp(el, endVal, formatter, duration = 420) {
  if (!el) return;
  const startTime = performance.now();
  const startVal = 0;
  function frame(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const cur = startVal + (endVal - startVal) * eased;
    el.textContent = formatter(cur);
    if (progress < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// Floating Tooltip helpers
function showTooltip(e, html) {
  const tt = document.getElementById('floatingTooltip');
  if (!tt) return;
  tt.innerHTML = html;
  tt.classList.remove('hidden');
  const x = Math.min(e.clientX + 14, window.innerWidth - 255);
  const y = Math.min(e.clientY + 14, window.innerHeight - 90);
  tt.style.left = x + 'px';
  tt.style.top = y + 'px';
}
function hideTooltip() {
  const tt = document.getElementById('floatingTooltip');
  if (tt) tt.classList.add('hidden');
}

// Sidebar, topbar, dropdowns & global search
function renderSidebarDynamic() {
  // Update counts
  const unreadInbox = appState.inbox.filter(m => m.unread).length;
  const openTasks = appState.tasks.filter(t => t.status !== 'Completed').length;
  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt('badge-inbox', unreadInbox);
  setTxt('badge-deals', appState.deals.length);
  setTxt('badge-companies', appState.companies.length);
  setTxt('badge-contacts', appState.contacts.length);
  setTxt('badge-tasks', openTasks);
  setTxt('workspaceSubtitle', appState.workspace);

  // Update active nav state
  document.querySelectorAll('.nav-btn').forEach(btn => {
    const isActive = btn.dataset.nav === uiState.activeView;
    btn.classList.toggle('nav-active', isActive);
    btn.classList.toggle('text-slate-600', !isActive);
    const icon = btn.querySelector('.nav-icon');
    if (icon) {
      icon.classList.toggle('text-brand-600', isActive);
      icon.classList.toggle('text-slate-400', !isActive);
    }
  });

  // Team pipeline totals (open deals per rep)
  const teamEl = document.getElementById('sidebarTeamList');
  if (teamEl) {
    teamEl.innerHTML = TEAM_MEMBERS.map(m => {
      const repOpenTotal = appState.deals
        .filter(d => d.owner === m.name && d.stage !== 'Won')
        .reduce((s, d) => s + (Number(d.value) || 0), 0);
      const isSelected = uiState.activeView === 'deals' && uiState.dealOwnerFilter === m.name;
      return `
        <button type="button" data-label="${escapeHtml(m.name)}" onclick="filterBySidebarOwner(this.dataset.label)"
          class="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors ${isSelected ? 'bg-brand-50 text-brand-700 font-semibold' : 'text-slate-600 hover:bg-slate-200/50 hover:text-slate-900'}">
          <span class="flex items-center gap-2 min-w-0">
            <img src="${m.avatar}" alt="${escapeHtml(m.name)}" class="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200 shrink-0" onerror="avatarFallback(this, '${m.initials}')" />
            <span class="truncate">${escapeHtml(m.first)}</span>
          </span>
          <span class="text-[11.5px] font-medium tabular-nums ${isSelected ? 'text-brand-700' : 'text-slate-400'}">${fmtCompact(repOpenTotal)}</span>
        </button>
      `;
    }).join('');
  }

  const clearRepBtn = document.getElementById('clearRepFilterBtn');
  if (clearRepBtn) clearRepBtn.classList.toggle('hidden', uiState.dealOwnerFilter === 'Anyone');

  // Saved views highlight
  document.querySelectorAll('.saved-view-btn').forEach(btn => {
    const active = uiState.activeView === 'deals' && uiState.dealSavedView === btn.dataset.savedView;
    btn.classList.toggle('bg-brand-50', active);
    btn.classList.toggle('text-brand-700', active);
    btn.classList.toggle('font-semibold', active);
  });
  const clearSvBtn = document.getElementById('clearSavedViewBtn');
  if (clearSvBtn) clearSvBtn.classList.toggle('hidden', !uiState.dealSavedView);

  renderNotifications();
}

function renderTopbarDynamic() {
  const bcMap = {
    inbox:     ['Workspace', 'Inbox', 'New message'],
    deals:     ['Pipeline', 'Deals', 'New deal'],
    companies: ['Directory', 'Companies', 'New company'],
    contacts:  ['Directory', 'Contacts', 'New contact'],
    tasks:     ['Workflow', 'Tasks', 'New task'],
    forecast:  ['Analytics', 'Forecast', 'Edit target']
  };
  const [parent, current, cta] = bcMap[uiState.activeView] || ['Pipeline', 'Deals', 'New deal'];
  const bc = document.getElementById('topbarBreadcrumb');
  if (bc) {
    bc.innerHTML = `
      <span class="text-slate-400 font-medium">${parent}</span>
      <i data-lucide="arrow-right" class="w-3.5 h-3.5 text-slate-300 shrink-0"></i>
      <span class="text-slate-900 font-semibold">${current}</span>
    `;
  }
  const ctaLabel = document.getElementById('primaryCtaLabel');
  if (ctaLabel) ctaLabel.textContent = cta;
}

function renderNotifications() {
  const unreadCount = appState.notifications.filter(n => n.unread).length;
  const dot = document.getElementById('notifUnreadDot');
  if (dot) dot.classList.toggle('hidden', unreadCount === 0);
  const pill = document.getElementById('notifCountPill');
  if (pill) pill.textContent = unreadCount > 0 ? `${unreadCount} baru` : 'Semua dibaca';
  const list = document.getElementById('notifListContainer');
  if (!list) return;
  if (appState.notifications.length === 0) {
    list.innerHTML = `<div class="p-6 text-center text-[12px] text-slate-400">Tidak ada notifikasi.</div>`;
    return;
  }
  list.innerHTML = appState.notifications.map(n => `
    <div onclick="openNotificationItem('${n.id}')" class="px-3.5 py-2.5 hover:bg-slate-50 cursor-pointer flex items-start gap-2.5 transition-colors ${n.unread ? 'bg-brand-50/40' : ''}">
      <span class="mt-1.5 w-2 h-2 rounded-full shrink-0 ${n.unread ? 'bg-brand-600' : 'bg-slate-200'}"></span>
      <div class="min-w-0 flex-1">
        <div class="text-[12.5px] ${n.unread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700'} leading-snug">${escapeHtml(n.title)}</div>
        <div class="text-[11px] text-slate-500 mt-0.5">${escapeHtml(n.desc)}</div>
      </div>
      <span class="text-[10.5px] text-slate-400 shrink-0">${escapeHtml(n.time)}</span>
    </div>
  `).join('');
}

function openNotificationItem(notifId) {
  const n = appState.notifications.find(x => x.id === notifId);
  if (!n) return;
  n.unread = false;
  saveState(appState);
  closeAllDropdowns();
  renderNotifications();
  navigateTo(n.targetView || 'deals');
  if (n.targetView === 'deals' && n.targetId) {
    setTimeout(() => openDealDetailDrawer(n.targetId), 80);
  }
}

function markAllNotificationsRead() {
  appState.notifications.forEach(n => { n.unread = false; });
  saveState(appState);
  renderNotifications();
  showToast('Semua notifikasi ditandai sudah dibaca');
}

function switchWorkspace(name) {
  appState.workspace = name;
  saveState(appState);
  closeAllDropdowns();
  renderSidebarDynamic();
  showToast(`Beralih ke workspace ${name}`, 'info');
}

function filterBySidebarOwner(ownerName) {
  if (uiState.activeView !== 'deals') uiState.activeView = 'deals';
  uiState.dealOwnerFilter = (uiState.dealOwnerFilter === ownerName && ownerName !== 'Anyone') ? 'Anyone' : ownerName;
  uiState.dealPage = 1;
  closeMobileSidebar();
  renderApp();
}

function applySavedView(viewKey) {
  if (uiState.activeView !== 'deals') uiState.activeView = 'deals';
  uiState.dealSavedView = (uiState.dealSavedView === viewKey) ? null : viewKey;
  uiState.dealStageFilter = null;
  uiState.dealTab = 'all';
  uiState.dealPage = 1;
  closeMobileSidebar();
  renderApp();
}

function navigateTo(view) {
  uiState.activeView = view;
  uiState.selectedIds.clear();
  updateBulkBar();
  closeAllDropdowns();
  closeMobileSidebar();
  renderApp();
}

function handlePrimaryCta() {
  if (uiState.activeView === 'deals') openDealModal(null);
  else if (uiState.activeView === 'companies') openCompanyModal(null);
  else if (uiState.activeView === 'contacts') openContactModal(null);
  else if (uiState.activeView === 'tasks') openTaskModal(null);
  else if (uiState.activeView === 'inbox') openInboxComposeModal();
  else if (uiState.activeView === 'forecast') openQuotaModal();
}

// Mobile sidebar helpers
function openMobileSidebar() {
  document.getElementById('appSidebar')?.classList.remove('-translate-x-full');
  document.getElementById('mobileSidebarBackdrop')?.classList.remove('hidden');
}
function closeMobileSidebar() {
  document.getElementById('appSidebar')?.classList.add('-translate-x-full');
  document.getElementById('mobileSidebarBackdrop')?.classList.add('hidden');
}

// Dropdown manager
function toggleDropdown(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const wasHidden = target.classList.contains('hidden');
  closeAllDropdowns();
  if (wasHidden) target.classList.remove('hidden');
}
function closeAllDropdowns() {
  ['workspaceDropdown', 'profileDropdown', 'notifDropdown', 'globalSearchDropdown', 'stagePickerPopover'].forEach(id => {
    document.getElementById(id)?.classList.add('hidden');
  });
}

// Global Search
function initGlobalSearch() {
  const input = document.getElementById('globalSearchInput');
  const dd = document.getElementById('globalSearchDropdown');
  if (!input || !dd) return;

  input.addEventListener('input', () => renderGlobalSearchResults(input.value.trim()));
  input.addEventListener('focus', () => {
    if (input.value.trim().length > 0) renderGlobalSearchResults(input.value.trim());
  });
}

function openMobileSearchModal() {
  const input = document.getElementById('globalSearchInput');
  if (input) {
    input.parentElement.classList.remove('hidden');
    input.focus();
  }
}

function renderGlobalSearchResults(q) {
  const dd = document.getElementById('globalSearchDropdown');
  if (!dd) return;
  if (!q) { dd.classList.add('hidden'); return; }
  const lower = q.toLowerCase();
  const matchedDeals = appState.deals.filter(d => d.company.toLowerCase().includes(lower) || d.owner.toLowerCase().includes(lower) || d.stage.toLowerCase().includes(lower)).slice(0, 5);
  const matchedContacts = appState.contacts.filter(c => c.name.toLowerCase().includes(lower) || c.company.toLowerCase().includes(lower)).slice(0, 4);
  const matchedTasks = appState.tasks.filter(t => t.title.toLowerCase().includes(lower) || t.deal.toLowerCase().includes(lower)).slice(0, 3);

  let html = '';
  if (matchedDeals.length) {
    html += `<div class="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Deals</div>`;
    html += matchedDeals.map(d => `
      <button type="button" onclick="jumpToDeal('${d.id}')" class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left">
        <div class="min-w-0">
          <div class="text-[12.5px] font-medium text-slate-900 truncate">${escapeHtml(d.company)}</div>
          <div class="text-[11px] text-slate-500">${escapeHtml(d.stage)} · ${escapeHtml(d.owner)}</div>
        </div>
        <span class="text-[12px] font-semibold text-slate-800 tabular-nums">${fmtCurrency(d.value)}</span>
      </button>
    `).join('');
  }
  if (matchedContacts.length) {
    html += `<div class="px-2.5 py-1 mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Contacts</div>`;
    html += matchedContacts.map(c => `
      <button type="button" data-label="${escapeHtml(c.name)}" onclick="uiState.contSearch=this.dataset.label; navigateTo('contacts');" class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left">
        <div class="min-w-0">
          <div class="text-[12.5px] font-medium text-slate-900 truncate">${escapeHtml(c.name)}</div>
          <div class="text-[11px] text-slate-500 truncate">${escapeHtml(c.role)} · ${escapeHtml(c.company)}</div>
        </div>
      </button>
    `).join('');
  }
  if (matchedTasks.length) {
    html += `<div class="px-2.5 py-1 mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Tasks</div>`;
    html += matchedTasks.map(t => `
      <button type="button" data-label="${escapeHtml(t.deal)}" onclick="uiState.taskSearch=this.dataset.label; navigateTo('tasks');" class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-slate-50 text-left">
        <div class="text-[12px] font-medium text-slate-800 truncate">${escapeHtml(t.title)}</div>
      </button>
    `).join('');
  }
  if (!html) {
    html = `<div class="p-5 text-center text-[12px] text-slate-400">Tidak ada hasil untuk "<span class="text-slate-700 font-medium">${escapeHtml(q)}</span>"</div>`;
  }
  dd.innerHTML = html;
  dd.classList.remove('hidden');
}

function jumpToDeal(dealId) {
  closeAllDropdowns();
  const input = document.getElementById('globalSearchInput');
  if (input) input.value = '';
  if (uiState.activeView !== 'deals') navigateTo('deals');
  setTimeout(() => openDealDetailDrawer(dealId), 60);
}

// Keep the caret when an inline filter replaces its own input.
function updateViewSearch(input, page) {
  const { id, value, selectionStart, selectionEnd, selectionDirection } = input;
  uiState[id] = value;
  if (page) uiState[page] = 1;
  renderApp();
  const nextInput = document.getElementById(id);
  nextInput.focus({ preventScroll: true });
  nextInput.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
}

// Main view router
function renderApp() {
  destroyAllCharts();
  renderSidebarDynamic();
  renderTopbarDynamic();
  const main = document.getElementById('mainContent');
  if (!main) return;

  if (uiState.activeView === 'deals') renderDealsView(main);
  else if (uiState.activeView === 'inbox') renderInboxView(main);
  else if (uiState.activeView === 'companies') renderCompaniesView(main);
  else if (uiState.activeView === 'contacts') renderContactsView(main);
  else if (uiState.activeView === 'tasks') renderTasksView(main);
  else if (uiState.activeView === 'forecast') renderForecastView(main);

  renderIcons();
}

// View 1: deals
function getFilteredDeals() {
  let list = [...appState.deals];

  // Tab filter
  if (uiState.dealTab === 'q4') list = list.filter(d => d.closingQ4);
  else if (uiState.dealTab === 'needsYou') list = list.filter(d => d.needsYou);
  else if (uiState.dealTab === 'won') list = list.filter(d => d.stage === 'Won');

  // Saved view filter
  if (uiState.dealSavedView === 'enterprise') list = list.filter(d => d.value >= 100000);
  else if (uiState.dealSavedView === 'stalled') list = list.filter(d => d.lastTouchDays >= 10);
  else if (uiState.dealSavedView === 'emea') list = list.filter(d => d.region === 'EMEA');

  // Stage click filter
  if (uiState.dealStageFilter) list = list.filter(d => d.stage === uiState.dealStageFilter);

  // Owner filter
  if (uiState.dealOwnerFilter && uiState.dealOwnerFilter !== 'Anyone') {
    list = list.filter(d => d.owner === uiState.dealOwnerFilter);
  }

  // Inline table search
  if (uiState.dealSearch.trim()) {
    const q = uiState.dealSearch.trim().toLowerCase();
    list = list.filter(d =>
      d.company.toLowerCase().includes(q) ||
      d.industry.toLowerCase().includes(q) ||
      d.owner.toLowerCase().includes(q) ||
      d.nextStep.toLowerCase().includes(q)
    );
  }

  // Sorting
  const sortMap = {
    value_desc: (a, b) => b.value - a.value,
    value_asc:  (a, b) => a.value - b.value,
    prob_desc:  (a, b) => b.prob - a.prob,
    prob_asc:   (a, b) => a.prob - b.prob,
    touch_asc:  (a, b) => a.lastTouchDays - b.lastTouchDays,
    touch_desc: (a, b) => b.lastTouchDays - a.lastTouchDays,
    name_asc:   (a, b) => a.company.localeCompare(b.company)
  };
  list.sort(sortMap[uiState.dealSortBy] || sortMap.value_desc);
  return list;
}

function renderRadialProb(prob, stage) {
  const r = 6.5;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(Math.max(prob, 0), 100) / 100) * circ;
  const stroke = stage === 'Won' || prob >= 70 ? '#059669' : prob >= 40 ? '#D97706' : '#94A3B8';
  return `
    <svg width="16" height="16" viewBox="0 0 18 18" class="-rotate-90 shrink-0">
      <circle cx="9" cy="9" r="${r}" fill="none" stroke="#E2E8F0" stroke-width="2.2"/>
      <circle cx="9" cy="9" r="${r}" fill="none" stroke="${stroke}" stroke-width="2.2"
        stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" stroke-linecap="round"/>
    </svg>
  `;
}

function renderActivityMatrix(activityArr, companyName) {
  const arr = Array.isArray(activityArr) && activityArr.length === 30
    ? activityArr
    : Array.from({ length: 30 }, (_, i) => (i % 4 === 0 ? 2 : i % 3 === 0 ? 1 : 0));
  const totalTouches = arr.reduce((s, v) => s + v, 0);
  const colors = ['#F1F5F9', '#CBD5E1', '#818CF8', '#4F46E5'];
  const cells = arr.map(v => `<span class="w-[4.5px] h-[4.5px] rounded-[1px]" style="background:${colors[v] || colors[0]}"></span>`).join('');
  return `
    <div class="inline-grid grid-cols-10 gap-[2px] p-0.5 rounded hover:bg-slate-100 cursor-default"
      data-tooltip="${escapeHtml(`<strong>${escapeHtml(companyName)}</strong><br/>${totalTouches} aktivitas dalam 30 hari terakhir`)}" onmousemove="showTooltip(event, this.dataset.tooltip)"
      onmouseleave="hideTooltip()">
      ${cells}
    </div>
  `;
}

function renderDuePill(label, type) {
  if (type === 'today') return `<span class="px-1.5 py-0.5 rounded text-[10.5px] font-medium bg-brand-50 text-brand-700 border border-brand-100 whitespace-nowrap">${escapeHtml(label)}</span>`;
  if (type === 'late')  return `<span class="px-1.5 py-0.5 rounded text-[10.5px] font-medium bg-rose-50 text-rose-600 border border-rose-100 whitespace-nowrap">${escapeHtml(label)}</span>`;
  if (type === 'done')  return `<span class="px-1.5 py-0.5 rounded text-[10.5px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-100 whitespace-nowrap">${escapeHtml(label)}</span>`;
  return `<span class="px-1.5 py-0.5 rounded text-[10.5px] font-medium bg-slate-100 text-slate-600 whitespace-nowrap">${escapeHtml(label)}</span>`;
}

function renderDealsView(container) {
  const allDeals = appState.deals;
  const openDeals = allDeals.filter(d => d.stage !== 'Won');
  const wonDeals  = allDeals.filter(d => d.stage === 'Won');
  const openWorth = openDeals.reduce((s, d) => s + d.value, 0);
  const wonWorth  = wonDeals.reduce((s, d) => s + d.value, 0);
  const openWeighted = openDeals.reduce((s, d) => s + d.value * (d.prob / 100), 0);
  const likelyTotal  = wonWorth + openWeighted;
  const needsYouCount = allDeals.filter(d => d.needsYou).length;
  const q4Count = allDeals.filter(d => d.closingQ4).length;

  // Q4 target ticks (40 micro-bars exact 1:1 clone)
  const totalTicks = 40;
  const target = Math.max(appState.q4Target || 900000, 1);
  const wonTicks = Math.min(totalTicks, Math.round((wonWorth / target) * totalTicks));
  const likelyTicks = Math.min(totalTicks, Math.round((likelyTotal / target) * totalTicks));
  const ticksHtml = Array.from({ length: totalTicks }, (_, i) => {
    const bg = i < wonTicks ? '#059669' : i < likelyTicks ? '#A7F3D0' : '#E2E8F0';
    return `<span class="flex-1 h-2.5 rounded-[2px] transition-colors" style="background:${bg}"></span>`;
  }).join('');

  // Proportional 6-stage pipeline bar
  const grandTotal = Math.max(allDeals.reduce((s, d) => s + d.value, 0), 1);
  const stageStripHtml = STAGES.map(st => {
    const stDeals = allDeals.filter(d => d.stage === st.key).sort((a, b) => b.value - a.value);
    const stSum = stDeals.reduce((s, d) => s + d.value, 0);
    const flexPct = Math.max((stSum / grandTotal) * 100, 11);
    const isStageActive = uiState.dealStageFilter === st.key;
    const blocksHtml = stDeals.length
      ? stDeals.map(d => {
          const wPct = Math.max((d.value / Math.max(stSum, 1)) * 100, 8);
          return `
            <button aria-label="Buka detail ${escapeHtml(d.company)}: ${fmtCurrency(d.value)}, peluang ${d.prob}%, ${escapeHtml(d.owner)}" type="button" onclick="openDealDetailDrawer('${d.id}')"
              data-tooltip="${escapeHtml(`<div class='font-semibold'>${escapeHtml(d.company)}</div><div>${fmtCurrency(d.value)} · ${d.prob}% prob</div><div class='text-slate-300 text-[10.5px]'>${escapeHtml(d.owner)} · Klik untuk detail</div>`)}" onmousemove="showTooltip(event, this.dataset.tooltip)"
              onmouseleave="hideTooltip()"
              style="width:${wPct.toFixed(1)}%; background:${st.barBg};"
              class="stage-block h-7 rounded-[5px] first:rounded-l-md last:rounded-r-md cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-700"></button>
          `;
        }).join('')
      : `<div class="h-7 w-full rounded-md bg-slate-100 border border-dashed border-slate-200"></div>`;

    return `
      <div style="flex: ${flexPct.toFixed(2)} 1 0%;" class="min-w-[110px]">
        <button type="button" onclick="toggleStageFilter('${st.key}')"
          class="w-full flex items-center gap-1.5 mb-1.5 text-left group px-1 py-0.5 rounded-md transition-colors ${isStageActive ? 'bg-brand-50 ring-1 ring-brand-200' : 'hover:bg-slate-50'}">
          <span class="w-1.5 h-1.5 rounded-full shrink-0" style="background:${st.dot}"></span>
          <span class="text-[11.5px] font-semibold ${isStageActive ? 'text-brand-700' : 'text-slate-800'}">${st.key}</span>
          <span class="text-[11.5px] text-slate-400 tabular-nums">${fmtCompact(stSum)}</span>
        </button>
        <div class="flex items-center gap-[2px] w-full">${blocksHtml}</div>
      </div>
    `;
  }).join('');

  // Filtered & paginated rows
  const filtered = getFilteredDeals();
  const totalFiltered = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / uiState.dealPerPage));
  if (uiState.dealPage > totalPages) uiState.dealPage = totalPages;
  const startIdx = (uiState.dealPage - 1) * uiState.dealPerPage;
  const pageRows = filtered.slice(startIdx, startIdx + uiState.dealPerPage);

  const viewValueSum = filtered.reduce((s, d) => s + d.value, 0);
  const viewWeightedSum = filtered.reduce((s, d) => s + d.value * (d.prob / 100), 0);
  const viewAvgProb = totalFiltered ? Math.round(filtered.reduce((s, d) => s + d.prob, 0) / totalFiltered) : 0;

  const allPageSelected = pageRows.length > 0 && pageRows.every(d => uiState.selectedIds.has(d.id));

  // Group rendering if Group By is active
  let tbodyHtml = '';
  if (pageRows.length === 0) {
    tbodyHtml = `
      <tr>
        <td colspan="9" class="py-14 text-center">
          <div class="inline-flex flex-col items-center gap-2">
            <div class="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center text-slate-400">
              <i data-lucide="search-x" class="w-5 h-5"></i>
            </div>
            <div class="text-[13px] font-semibold text-slate-700">Tidak ada deal yang cocok dengan filter</div>
            <div class="text-[12px] text-slate-400">Coba ubah kata kunci pencarian atau reset filter aktif.</div>
            <button type="button" onclick="resetDealFilters()" class="mt-1 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[12px] font-medium">Reset Filter</button>
          </div>
        </td>
      </tr>
    `;
  } else {
    const renderRow = (d) => {
      const st = STAGE_MAP[d.stage] || STAGES[0];
      const mem = getMemberByName(d.owner);
      const isChecked = uiState.selectedIds.has(d.id);
      const isStalled = d.lastTouchDays >= 10;
      return `
        <tr class="crm-row border-b border-slate-100 ${isChecked ? 'row-selected' : ''}">
          <td class="pl-5 pr-2 py-2.5 w-9">
            <input type="checkbox" class="crm-check" ${isChecked ? 'checked' : ''} onchange="toggleRowSelection('${d.id}', this.checked)" aria-label="Pilih ${escapeHtml(d.company)}" />
          </td>
          <td class="px-2 py-2.5 min-w-[205px]">
            <button type="button" onclick="openDealDetailDrawer('${d.id}')" class="flex items-center gap-2.5 text-left group">
              <div class="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[11.5px] font-bold shrink-0 shadow-2xs" style="background:${d.iconBg}">${escapeHtml(d.iconGlyph)}</div>
              <div class="min-w-0">
                <div class="text-[13px] font-semibold text-slate-900 group-hover:text-brand-600 transition-colors truncate">${escapeHtml(d.company)}</div>
                <div class="text-[11px] text-slate-400 truncate">${escapeHtml(d.industry)} · ${d.seats} seats</div>
              </div>
            </button>
          </td>
          <td class="px-2 py-2.5 whitespace-nowrap">
            <button type="button" onclick="openStagePicker(event, '${d.id}')"
              style="background:${st.bg}; color:${st.text}; border-color:${st.border};"
              class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11.5px] font-medium hover:brightness-95 transition-all cursor-pointer" title="Klik untuk ubah stage cepat">
              <span class="w-1.5 h-1.5 rounded-full" style="background:${st.dot}"></span>
              <span>${escapeHtml(d.stage)}</span>
              <i data-lucide="chevron-down" class="w-3 h-3 opacity-60"></i>
            </button>
          </td>
          <td class="px-2 py-2.5 whitespace-nowrap">
            <div class="flex items-center gap-2">
              <img src="${mem.avatar}" alt="${escapeHtml(d.owner)}" class="w-5 h-5 rounded-full object-cover ring-1 ring-slate-200 shrink-0" onerror="avatarFallback(this, '${mem.initials}')" />
              <span class="text-[12.5px] text-slate-700">${escapeHtml(d.owner)}</span>
            </div>
          </td>
          <td class="px-2 py-2.5 text-right whitespace-nowrap">
            <span class="text-[13px] font-semibold text-slate-900 tabular-nums">${fmtCurrency(d.value)}</span>
          </td>
          <td class="px-3 py-2.5 whitespace-nowrap">
            <div class="flex items-center gap-2">
              ${renderRadialProb(d.prob, d.stage)}
              <span class="text-[12.5px] font-medium text-slate-700 tabular-nums">${d.prob}%</span>
            </div>
          </td>
          <td class="px-2 py-2.5 whitespace-nowrap">
            ${renderActivityMatrix(d.activity, d.company)}
          </td>
          <td class="px-2 py-2 whitespace-nowrap">
            <div class="flex items-center gap-1.5 flex-nowrap">
              <i data-lucide="${d.nextIcon || 'file-text'}" class="w-3.5 h-3.5 text-slate-400 shrink-0"></i>
              <span class="text-[12px] text-slate-700 truncate max-w-[155px]">${escapeHtml(d.nextStep)}</span>
              ${renderDuePill(d.dueLabel, d.dueType)}
            </div>
          </td>
          <td class="pl-2 pr-5 py-2.5 text-right whitespace-nowrap">
            <div class="inline-flex items-center gap-2.5">
              <span class="text-[12px] tabular-nums ${isStalled ? 'text-rose-600 font-medium' : 'text-slate-500'}">${escapeHtml(d.lastTouchLabel)}</span>
              <div class="inline-flex items-center gap-0.5">
                <button type="button" onclick="openDealModal('${d.id}')" class="p-1 rounded-md text-slate-400 hover:text-brand-600 hover:bg-brand-50 transition-colors" title="Edit deal">
                  <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                </button>
                <button type="button" data-label="${escapeHtml(d.company)}" onclick="confirmDeleteItem('deal', '${d.id}', this.dataset.label)" class="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors" title="Hapus deal">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
          </td>
        </tr>
      `;
    };

    if (uiState.dealGroupBy !== 'None') {
      const groupKey = uiState.dealGroupBy === 'Stage' ? 'stage' : uiState.dealGroupBy === 'Owner' ? 'owner' : 'industry';
      const grouped = {};
      pageRows.forEach(d => {
        const k = d[groupKey] || 'Other';
        if (!grouped[k]) grouped[k] = [];
        grouped[k].push(d);
      });
      tbodyHtml = Object.entries(grouped).map(([gName, rows]) => {
        const gSum = rows.reduce((s, r) => s + r.value, 0);
        return `
          <tr class="bg-slate-50/90 border-b border-slate-200/80">
            <td colspan="9" class="px-5 py-2 text-[11.5px] font-semibold text-slate-700">
              ${escapeHtml(gName)} <span class="text-slate-400 font-normal ml-1">(${rows.length} deals · ${fmtCurrency(gSum)})</span>
            </td>
          </tr>
          ${rows.map(renderRow).join('')}
        `;
      }).join('');
    } else {
      tbodyHtml = pageRows.map(renderRow).join('');
    }
  }

  const sortArrow = uiState.dealSortBy === 'value_desc' ? '↓' : uiState.dealSortBy === 'value_asc' ? '↑' : '';

  container.innerHTML = `
    <div class="anim-fade-up">
      <!-- TOP HEADER + Q4 TARGET CARD (1:1 CLONE) -->
      <div class="px-5 lg:px-6 pt-5 pb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 class="text-[22px] font-bold tracking-tight text-slate-900 leading-tight">Deals</h1>
          <p class="text-[12.5px] text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
            <span><strong id="kpiOpenCount" class="text-slate-900 font-semibold tabular-nums">${openDeals.length}</strong> open worth <strong id="kpiOpenWorth" class="text-slate-700 font-medium tabular-nums">${fmtCompact(openWorth)}</strong></span>
            <span class="text-slate-300">·</span>
            <span class="tabular-nums">${fmtCompact(openWeighted)} weighted</span>
            <span class="text-slate-300">·</span>
            <button type="button" onclick="setDealTab('needsYou')" class="text-rose-600 font-medium hover:underline">${needsYouCount} need you</button>
          </p>
        </div>

        <!-- Q4 Target Progress Card -->
        <div onclick="openQuotaModal()" class="cursor-pointer bg-white border border-slate-200/90 hover:border-brand-300 rounded-xl px-4 py-2.5 w-full md:w-[330px] shadow-2xs transition-all"
          data-tooltip="${escapeHtml(`<strong>Q4 Target Pacing</strong><br/>Target: ${fmtCurrency(target)}<br/>Won: ${fmtCurrency(wonWorth)} (${Math.round(wonWorth/target*100)}%)<br/>Likely: ${fmtCurrency(likelyTotal)} (${Math.round(likelyTotal/target*100)}%)<br/><span class='text-slate-300 text-[10px]'>Klik untuk ubah target</span>`)}" onmousemove="showTooltip(event, this.dataset.tooltip)"
          onmouseleave="hideTooltip()">
          <div class="flex items-center justify-between text-[11.5px] mb-2">
            <span class="text-slate-500">Q4 target <strong class="text-slate-900 font-semibold tabular-nums">${fmtCompact(target)}</strong></span>
            <span class="tabular-nums"><strong class="text-emerald-600 font-semibold">${fmtCompact(wonWorth)}</strong> <span class="text-slate-400">won ·</span> <strong class="text-slate-900 font-semibold">${fmtCompact(likelyTotal)}</strong> <span class="text-slate-400">likely</span></span>
          </div>
          <div class="flex items-center gap-[2px] w-full">${ticksHtml}</div>
        </div>
      </div>

      <!-- 6-STAGE PROPORTIONAL PIPELINE BAR (1:1 CLONE) -->
      <div class="px-5 lg:px-6 pb-4 overflow-x-auto">
        <div class="flex items-end gap-2.5 min-w-[720px]">
          ${stageStripHtml}
        </div>
      </div>

      <!-- FILTER TABS & TOOLBAR ROW (1:1 CLONE) -->
      <div class="px-5 lg:px-6 border-b border-slate-200/80 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2">
        <!-- Tabs -->
        <div class="flex items-center gap-4 overflow-x-auto shrink-0">
          ${[
            { id: 'all',      label: 'All deals',            count: allDeals.length, dot: '' },
            { id: 'q4',       label: 'Closing this quarter', count: q4Count,         dot: '' },
            { id: 'needsYou', label: 'Needs you',            count: needsYouCount,   dot: '<span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>' },
            { id: 'won',      label: 'Won',                  count: wonDeals.length, dot: '' }
          ].map(t => {
            const active = uiState.dealTab === t.id && !uiState.dealStageFilter && !uiState.dealSavedView;
            return `
              <button type="button" onclick="setDealTab('${t.id}')"
                class="relative pb-2.5 text-[12.5px] whitespace-nowrap inline-flex items-center gap-1.5 transition-colors ${active ? 'text-slate-900 font-semibold' : 'text-slate-500 hover:text-slate-800'}">
                ${t.dot}
                <span>${t.label}</span>
                <span class="text-[11.5px] ${active ? 'text-slate-600' : 'text-slate-400'} tabular-nums">${t.count}</span>
                ${active ? '<span class="absolute bottom-0 left-0 right-0 h-[2px] bg-brand-600 rounded-full"></span>' : ''}
              </button>
            `;
          }).join('')}
          ${(uiState.dealStageFilter || uiState.dealSavedView || uiState.dealOwnerFilter !== 'Anyone') ? `
            <button type="button" onclick="resetDealFilters()" class="pb-2.5 text-[11.5px] font-medium text-brand-600 hover:underline whitespace-nowrap">× Reset filter aktif</button>
          ` : ''}
        </div>

        <!-- Right Controls: Inline Search + Owner + Group + Sort + Export -->
        <div class="flex items-center gap-1.5 pb-2 flex-wrap xl:flex-nowrap shrink-0">
          <div class="relative">
            <i data-lucide="search" class="w-3 h-3 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"></i>
            <input id="dealSearch" type="text" value="${escapeHtml(uiState.dealSearch)}" oninput="updateViewSearch(this, 'dealPage')"
              placeholder="Filter..." class="w-24 sm:w-28 pl-6 pr-2 py-1 text-[11.5px] bg-white border border-slate-200 rounded-lg focus:border-brand-400 outline-none" />
          </div>

          <label class="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11.5px] text-slate-500 whitespace-nowrap">
            <span>Owner</span>
            <select onchange="uiState.dealOwnerFilter=this.value; uiState.dealPage=1; renderApp();" class="bg-transparent font-medium text-slate-900 outline-none cursor-pointer">
              <option value="Anyone" ${uiState.dealOwnerFilter==='Anyone'?'selected':''}>Anyone</option>
              ${TEAM_MEMBERS.map(m => `<option value="${escapeHtml(m.name)}" ${uiState.dealOwnerFilter===m.name?'selected':''}>${escapeHtml(m.first)}</option>`).join('')}
            </select>
          </label>

          <label class="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11.5px] text-slate-500 whitespace-nowrap">
            <span>Group</span>
            <select onchange="uiState.dealGroupBy=this.value; renderApp();" class="bg-transparent font-medium text-slate-900 outline-none cursor-pointer">
              ${['None','Stage','Owner','Industry'].map(g => `<option value="${g}" ${uiState.dealGroupBy===g?'selected':''}>${g}</option>`).join('')}
            </select>
          </label>

          <label class="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11.5px] text-slate-500 whitespace-nowrap">
            <span>Sort</span>
            <select onchange="uiState.dealSortBy=this.value; renderApp();" class="bg-transparent font-medium text-slate-900 outline-none cursor-pointer">
              <option value="value_desc" ${uiState.dealSortBy==='value_desc'?'selected':''}>Deal value</option>
              <option value="value_asc"  ${uiState.dealSortBy==='value_asc'?'selected':''}>Value ↑</option>
              <option value="prob_desc"  ${uiState.dealSortBy==='prob_desc'?'selected':''}>Win prob</option>
              <option value="touch_asc"  ${uiState.dealSortBy==='touch_asc'?'selected':''}>Recent</option>
              <option value="name_asc"   ${uiState.dealSortBy==='name_asc'?'selected':''}>A-Z</option>
            </select>
          </label>

          <button type="button" onclick="exportDealsCSV()" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11.5px] font-medium text-slate-700 transition-colors whitespace-nowrap">
            <i data-lucide="upload" class="w-3 h-3 text-slate-500"></i>
            <span>Export</span>
          </button>
        </div>
      </div>

      <!-- MAIN DATA TABLE (OVERFLOW-X-AUTO) -->
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="border-b border-slate-200/80 bg-white text-[11.5px] font-medium text-slate-400">
              <th class="pl-5 pr-2 py-2.5 w-9">
                <input type="checkbox" class="crm-check" ${allPageSelected ? 'checked' : ''} onchange="toggleSelectAllPage(this.checked)" aria-label="Pilih semua di halaman ini" />
              </th>
              <th class="px-2 py-2.5 cursor-pointer hover:text-slate-700" onclick="cycleDealSort('name_asc', 'name_asc')">Company</th>
              <th class="px-2 py-2.5">Stage</th>
              <th class="px-2 py-2.5">Owner</th>
              <th class="px-2 py-2.5 text-right cursor-pointer hover:text-slate-900 text-slate-700 font-semibold" onclick="cycleDealSort('value_desc', 'value_asc')">Value ${sortArrow}</th>
              <th class="px-3 py-2.5 cursor-pointer hover:text-slate-700" onclick="cycleDealSort('prob_desc', 'prob_asc')">Win probability</th>
              <th class="px-2 py-2.5">Activity</th>
              <th class="px-2 py-2.5">Next step</th>
              <th class="pl-2 pr-5 py-2.5 text-right cursor-pointer hover:text-slate-700" onclick="cycleDealSort('touch_asc', 'touch_desc')">Last touch</th>
            </tr>
          </thead>
          <tbody class="bg-white">
            ${tbodyHtml}
          </tbody>
        </table>
      </div>

      <!-- SUMMARY & PAGINATION FOOTER BAR (1:1 CLONE) -->
      <div class="px-5 lg:px-6 py-3 border-t border-slate-200/80 bg-[#FAFAFC] flex flex-col md:flex-row md:items-center md:justify-between gap-2.5 text-[12px]">
        <div class="flex flex-wrap items-center gap-3 text-slate-500 tabular-nums">
          <span><strong class="text-slate-900 font-semibold">${totalFiltered}</strong> deals in view</span>
          <span>Value <strong class="text-slate-900 font-semibold">${fmtCurrency(viewValueSum)}</strong></span>
          <span>Weighted <strong class="text-slate-900 font-semibold">${fmtCurrency(viewWeightedSum)}</strong></span>
          <span>Avg win probability <strong class="text-slate-900 font-semibold">${viewAvgProb}%</strong></span>
        </div>

        <div class="flex flex-wrap items-center gap-3">
          <div class="flex items-center gap-1.5 text-slate-500">
            <span>Menampilkan ${totalFiltered ? startIdx + 1 : 0}–${Math.min(startIdx + uiState.dealPerPage, totalFiltered)} dari ${totalFiltered}</span>
            <select onchange="uiState.dealPerPage=Number(this.value); uiState.dealPage=1; renderApp();" class="ml-1 px-1.5 py-0.5 rounded border border-slate-200 bg-white text-slate-700 text-[11.5px] outline-none">
              ${[10, 15, 22].map(n => `<option value="${n}" ${uiState.dealPerPage===n?'selected':''}>${n}/hal</option>`).join('')}
            </select>
          </div>
          <div class="flex items-center gap-1">
            <button type="button" ${uiState.dealPage<=1?'disabled':''} onclick="uiState.dealPage--; renderApp();" class="px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 text-[11.5px]">Prev</button>
            <span class="px-2 text-slate-700 font-medium tabular-nums">${uiState.dealPage}/${totalPages}</span>
            <button type="button" ${uiState.dealPage>=totalPages?'disabled':''} onclick="uiState.dealPage++; renderApp();" class="px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40 text-[11.5px]">Next</button>
          </div>
          <span class="hidden xl:inline-flex items-center gap-1 text-[11px] text-slate-400">
            <kbd class="px-1 py-0.5 bg-white border border-slate-200 rounded text-[10px]">⌘</kbd>
            <kbd class="px-1 py-0.5 bg-white border border-slate-200 rounded text-[10px]">K</kbd>
            <span>to jump anywhere</span>
          </span>
        </div>
      </div>

      <!-- LIVE PIPELINE ANALYTICS SECTION (CHART.JS REAL-TIME SYNC WITH CRUD) -->
      <section class="px-5 lg:px-6 py-6 bg-[#F8FAFC] border-t border-slate-200/80">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div>
            <h2 class="text-[14.5px] font-bold text-slate-900">Pipeline Analytics &amp; Velocity</h2>
            <p class="text-[12px] text-slate-500">Klik batang grafik untuk memfilter tabel Deals di atas secara otomatis (real-time CRUD sync).</p>
          </div>
          <div class="inline-flex items-center bg-white border border-slate-200 rounded-lg p-0.5 text-[11.5px]">
            ${['30D', 'Q4', '1Y'].map(r => `
              <button type="button" onclick="uiState.dealAnalyticsRange='${r}'; renderDealsCharts();"
                class="px-2.5 py-1 rounded-md font-medium transition-colors ${uiState.dealAnalyticsRange===r ? 'bg-brand-600 text-white' : 'text-slate-600 hover:text-slate-900'}">${r}</button>
            `).join('')}
          </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs">
            <div class="flex items-center justify-between mb-3">
              <div>
                <div class="text-[13px] font-semibold text-slate-900">Pipeline Value vs Weighted by Stage</div>
                <div class="text-[11px] text-slate-400">Klik legend untuk toggle seri · Klik batang untuk drill-down</div>
              </div>
              <span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-brand-50 text-brand-700">Live Sync</span>
            </div>
            <div class="relative h-64">
              <canvas id="dealsStageChart"></canvas>
            </div>
          </div>

          <div class="bg-white border border-slate-200/90 rounded-xl p-4 shadow-2xs">
            <div class="flex items-center justify-between mb-3">
              <div>
                <div class="text-[13px] font-semibold text-slate-900">Revenue Velocity &amp; Weighted Trend</div>
                <div class="text-[11px] text-slate-400">Proyeksi penutupan terhadap target Q4 (${fmtCompact(target)})</div>
              </div>
              <span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-accent-50 text-accent-700">${uiState.dealAnalyticsRange}</span>
            </div>
            <div class="relative h-64">
              <canvas id="dealsVelocityChart"></canvas>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;

  // Animate header numbers subtly
  animateCountUp(document.getElementById('kpiOpenWorth'), openWorth, v => fmtCompact(v), 380);
  renderDealsCharts();
}

function renderDealsCharts() {
  destroyChart('dealsStageChart');
  destroyChart('dealsVelocityChart');

  const c1 = document.getElementById('dealsStageChart');
  const c2 = document.getElementById('dealsVelocityChart');
  if (!c1 || !c2) return;

  const labels = STAGES.map(s => s.key);
  const rawTotals = labels.map(k => appState.deals.filter(d => d.stage === k).reduce((s, d) => s + d.value, 0));
  const weightedTotals = labels.map(k => Math.round(appState.deals.filter(d => d.stage === k).reduce((s, d) => s + d.value * (d.prob / 100), 0)));

  chartRegistry.dealsStageChart = new Chart(c1.getContext('2d'), {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Total Pipeline ($)',
          data: rawTotals,
          backgroundColor: '#4F46E5',
          hoverBackgroundColor: '#4338CA',
          borderRadius: 6,
          barPercentage: 0.72,
          categoryPercentage: 0.65
        },
        {
          label: 'Weighted Value ($)',
          data: weightedTotals,
          backgroundColor: '#F59E0B',
          hoverBackgroundColor: '#D97706',
          borderRadius: 6,
          barPercentage: 0.72,
          categoryPercentage: 0.65
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      onClick: (_evt, elements) => {
        if (elements && elements.length > 0) {
          const stageKey = labels[elements[0].index];
          toggleStageFilter(stageKey);
          showToast(`Tabel difilter ke stage: ${stageKey}`, 'info');
        }
      },
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11, family: 'Inter Variable' } } },
        tooltip: {
          backgroundColor: '#0F172A',
          padding: 10,
          cornerRadius: 8,
          callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmtCurrency(ctx.parsed.y)}` }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, color: '#64748B' } },
        y: {
          grid: { color: '#F1F5F9', borderDash: [4, 4] },
          ticks: { font: { size: 11 }, color: '#64748B', callback: v => fmtCompact(v) }
        }
      }
    }
  });

  // Velocity Area Chart
  const wonSum = appState.deals.filter(d => d.stage === 'Won').reduce((s, d) => s + d.value, 0);
  const weightedSum = appState.deals.reduce((s, d) => s + d.value * (d.prob / 100), 0);
  const rangeData = uiState.dealAnalyticsRange === '30D'
    ? { lbls: ['W1', 'W2', 'W3', 'W4'], won: [wonSum * 0.35, wonSum * 0.58, wonSum * 0.82, wonSum], proj: [weightedSum * 0.55, weightedSum * 0.72, weightedSum * 0.88, weightedSum] }
    : uiState.dealAnalyticsRange === '1Y'
      ? { lbls: ['Q1', 'Q2', 'Q3', 'Q4'], won: [620000, 740000, 815000, wonSum + 580000], proj: [680000, 790000, 860000, weightedSum] }
      : { lbls: ['Oct', 'Nov', 'Dec (Now)', 'Dec End'], won: [wonSum * 0.28, wonSum * 0.64, wonSum, wonSum * 1.45], proj: [weightedSum * 0.45, weightedSum * 0.74, weightedSum * 0.92, weightedSum] };

  const ctx2 = c2.getContext('2d');
  const gradIndigo = ctx2.createLinearGradient(0, 0, 0, 220);
  gradIndigo.addColorStop(0, 'rgba(79, 70, 229, 0.22)');
  gradIndigo.addColorStop(1, 'rgba(79, 70, 229, 0.01)');

  chartRegistry.dealsVelocityChart = new Chart(ctx2, {
    type: 'line',
    data: {
      labels: rangeData.lbls,
      datasets: [
        {
          label: 'Weighted Projection',
          data: rangeData.proj.map(Math.round),
          borderColor: '#4F46E5',
          backgroundColor: gradIndigo,
          fill: true,
          tension: 0.38,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: '#4F46E5'
        },
        {
          label: 'Closed Won',
          data: rangeData.won.map(Math.round),
          borderColor: '#059669',
          backgroundColor: 'transparent',
          borderDash: [5, 4],
          tension: 0.35,
          pointRadius: 4,
          pointHoverRadius: 6,
          pointBackgroundColor: '#059669'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11, family: 'Inter Variable' } } },
        tooltip: {
          backgroundColor: '#0F172A',
          padding: 10,
          cornerRadius: 8,
          callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmtCurrency(ctx.parsed.y)}` }
        }
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 }, color: '#64748B' } },
        y: {
          grid: { color: '#F1F5F9' },
          ticks: { font: { size: 11 }, color: '#64748B', callback: v => fmtCompact(v) }
        }
      }
    }
  });
}

// Deals filter & sort handlers
function setDealTab(tab) {
  uiState.dealTab = tab;
  uiState.dealStageFilter = null;
  uiState.dealSavedView = null;
  uiState.dealPage = 1;
  renderApp();
}
function toggleStageFilter(stageKey) {
  uiState.dealStageFilter = uiState.dealStageFilter === stageKey ? null : stageKey;
  uiState.dealPage = 1;
  renderApp();
}
function cycleDealSort(descKey, ascKey) {
  uiState.dealSortBy = uiState.dealSortBy === descKey ? ascKey : descKey;
  renderApp();
}
function resetDealFilters() {
  uiState.dealTab = 'all';
  uiState.dealStageFilter = null;
  uiState.dealOwnerFilter = 'Anyone';
  uiState.dealSavedView = null;
  uiState.dealSearch = '';
  uiState.dealGroupBy = 'None';
  uiState.dealPage = 1;
  renderApp();
}

// Inline Quick Stage Picker
function openStagePicker(e, dealId) {
  e.stopPropagation();
  const pop = document.getElementById('stagePickerPopover');
  if (!pop) return;
  const deal = appState.deals.find(d => d.id === dealId);
  if (!deal) return;
  const rect = e.currentTarget.getBoundingClientRect();
  pop.innerHTML = STAGES.map(st => `
    <button type="button" onclick="quickUpdateDealStage('${dealId}', '${st.key}')"
      class="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12px] hover:bg-slate-50 ${deal.stage === st.key ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-700'}">
      <span class="flex items-center gap-2">
        <span class="w-2 h-2 rounded-full" style="background:${st.dot}"></span>
        <span>${st.key}</span>
      </span>
      ${deal.stage === st.key ? '<span class="text-brand-600">✓</span>' : ''}
    </button>
  `).join('');
  pop.style.left = Math.min(rect.left, window.innerWidth - 190) + 'px';
  pop.style.top = Math.min(rect.bottom + 4, window.innerHeight - 230) + 'px';
  pop.classList.remove('hidden');
}

function quickUpdateDealStage(dealId, newStage) {
  const deal = appState.deals.find(d => d.id === dealId);
  if (!deal) return;
  deal.stage = newStage;
  if (newStage === 'Won') { deal.prob = 100; deal.dueLabel = 'Done'; deal.dueType = 'done'; deal.needsYou = false; }
  else if (newStage === 'Negotiation' && deal.prob < 70) deal.prob = 75;
  else if (newStage === 'Proposal' && deal.prob < 50) deal.prob = 55;
  else if (newStage === 'Lead' && deal.prob > 25) deal.prob = 15;
  saveState(appState);
  closeAllDropdowns();
  renderApp();
  showToast(`Stage ${deal.company} diubah ke ${newStage}`);
}

// Bulk Selection for Deals / Companies / Contacts / Tasks
function toggleRowSelection(id, checked) {
  if (checked) uiState.selectedIds.add(id);
  else uiState.selectedIds.delete(id);
  updateBulkBar();
  renderApp();
}

function toggleSelectAllPage(checked) {
  let pageIds = [];
  if (uiState.activeView === 'deals') {
    const list = getFilteredDeals();
    const start = (uiState.dealPage - 1) * uiState.dealPerPage;
    pageIds = list.slice(start, start + uiState.dealPerPage).map(d => d.id);
  } else if (uiState.activeView === 'companies') {
    pageIds = getFilteredCompanies().slice((uiState.compPage - 1) * uiState.compPerPage, uiState.compPage * uiState.compPerPage).map(c => c.id);
  } else if (uiState.activeView === 'contacts') {
    pageIds = getFilteredContacts().slice((uiState.contPage - 1) * uiState.contPerPage, uiState.contPage * uiState.contPerPage).map(c => c.id);
  } else if (uiState.activeView === 'tasks') {
    pageIds = getFilteredTasks().slice((uiState.taskPage - 1) * uiState.taskPerPage, uiState.taskPage * uiState.taskPerPage).map(t => t.id);
  }
  pageIds.forEach(id => checked ? uiState.selectedIds.add(id) : uiState.selectedIds.delete(id));
  updateBulkBar();
  renderApp();
}

function clearBulkSelection() {
  uiState.selectedIds.clear();
  updateBulkBar();
  renderApp();
}

function updateBulkBar() {
  const bar = document.getElementById('bulkActionBar');
  const countEl = document.getElementById('bulkSelectedCount');
  const btnsEl = document.getElementById('bulkActionButtons');
  if (!bar || !countEl || !btnsEl) return;
  const n = uiState.selectedIds.size;
  if (n === 0) { bar.classList.add('hidden'); return; }
  countEl.textContent = n;
  let extra = '';
  if (uiState.activeView === 'deals') {
    extra = `
      <select onchange="if(this.value){bulkUpdateDealStage(this.value); this.value='';}" class="bg-slate-800 border border-slate-700 text-white text-[12px] rounded-lg px-2 py-1 outline-none cursor-pointer">
        <option value="">Ubah Stage...</option>
        ${STAGES.map(s => `<option value="${s.key}">${s.key}</option>`).join('')}
      </select>
    `;
  } else if (uiState.activeView === 'tasks') {
    extra = `<button type="button" onclick="bulkCompleteTasks()" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[12px] font-medium">Tandai Selesai</button>`;
  }
  btnsEl.innerHTML = `
    ${extra}
    <button type="button" onclick="confirmBulkDelete()" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-[12px] font-medium">Hapus Terpilih</button>
  `;
  bar.classList.remove('hidden');
  renderIcons(bar);
}

function bulkUpdateDealStage(stage) {
  const count = uiState.selectedIds.size;
  appState.deals.forEach(d => {
    if (uiState.selectedIds.has(d.id)) {
      d.stage = stage;
      if (stage === 'Won') { d.prob = 100; d.dueLabel = 'Done'; d.dueType = 'done'; }
    }
  });
  uiState.selectedIds.clear();
  saveState(appState);
  updateBulkBar();
  renderApp();
  showToast(`${count} deal dipindahkan ke stage ${stage}`);
}

function bulkCompleteTasks() {
  const count = uiState.selectedIds.size;
  appState.tasks.forEach(t => { if (uiState.selectedIds.has(t.id)) { t.status = 'Completed'; t.overdue = false; } });
  uiState.selectedIds.clear();
  saveState(appState);
  updateBulkBar();
  renderApp();
  showToast(`${count} tugas ditandai selesai`);
}

function confirmBulkDelete() {
  const n = uiState.selectedIds.size;
  openConfirmModal(
    `Hapus ${n} item terpilih?`,
    `Tindakan ini akan menghapus ${n} data secara permanen dari daftar ${uiState.activeView}.`,
    () => {
      if (uiState.activeView === 'deals') appState.deals = appState.deals.filter(x => !uiState.selectedIds.has(x.id));
      else if (uiState.activeView === 'companies') appState.companies = appState.companies.filter(x => !uiState.selectedIds.has(x.id));
      else if (uiState.activeView === 'contacts') appState.contacts = appState.contacts.filter(x => !uiState.selectedIds.has(x.id));
      else if (uiState.activeView === 'tasks') appState.tasks = appState.tasks.filter(x => !uiState.selectedIds.has(x.id));
      uiState.selectedIds.clear();
      saveState(appState);
      updateBulkBar();
      renderApp();
      showToast(`${n} item berhasil dihapus`);
    }
  );
}

// View 2: inbox
function renderInboxView(container) {
  let list = [...appState.inbox];
  if (uiState.inboxFilter === 'Unread') list = list.filter(m => m.unread);
  else if (uiState.inboxFilter === 'Mentions') list = list.filter(m => m.category === 'Mention');
  else if (uiState.inboxFilter === 'Alerts') list = list.filter(m => m.category === 'Deal Alert');
  if (uiState.inboxSearch.trim()) {
    const q = uiState.inboxSearch.toLowerCase();
    list = list.filter(m => m.sender.toLowerCase().includes(q) || m.company.toLowerCase().includes(q) || m.subject.toLowerCase().includes(q));
  }
  const selected = list.find(m => m.id === uiState.selectedMessageId) || list[0] || null;
  if (selected) uiState.selectedMessageId = selected.id;

  container.innerHTML = `
    <div class="h-full flex flex-col anim-fade-up">
      <div class="px-5 lg:px-6 pt-5 pb-3 border-b border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
        <div>
          <h1 class="text-[20px] font-bold text-slate-900">Inbox</h1>
          <p class="text-[12px] text-slate-500">${appState.inbox.filter(m=>m.unread).length} pesan belum dibaca dari klien &amp; tim sales</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <div class="inline-flex bg-slate-100 p-0.5 rounded-lg text-[12px]">
            ${['All','Unread','Mentions','Alerts'].map(f => `
              <button type="button" onclick="uiState.inboxFilter='${f}'; renderApp();"
                class="px-2.5 py-1 rounded-md font-medium transition-colors ${uiState.inboxFilter===f ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'}">${f}</button>
            `).join('')}
          </div>
          <input id="inboxSearch" type="text" value="${escapeHtml(uiState.inboxSearch)}" oninput="updateViewSearch(this)" placeholder="Cari pesan..."
            class="w-40 px-2.5 py-1.5 text-[12px] border border-slate-200 rounded-lg outline-none focus:border-brand-400" />
        </div>
      </div>

      <div class="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-[460px]">
        <!-- Message List -->
        <div class="lg:col-span-5 border-r border-slate-200/80 divide-y divide-slate-100 overflow-y-auto max-h-[680px]">
          ${list.length === 0 ? `<div class="p-10 text-center text-[12.5px] text-slate-400">Tidak ada pesan ditemukan.</div>` : list.map(m => `
            <div onclick="selectInboxMessage('${m.id}')" class="p-4 cursor-pointer transition-colors ${selected && selected.id===m.id ? 'bg-brand-50/60 border-l-2 border-l-brand-600' : 'hover:bg-slate-50'}">
              <div class="flex items-center justify-between gap-2 mb-1">
                <div class="flex items-center gap-2 min-w-0">
                  ${m.unread ? '<span class="w-2 h-2 rounded-full bg-brand-600 shrink-0"></span>' : ''}
                  <span class="text-[13px] ${m.unread ? 'font-bold text-slate-900' : 'font-medium text-slate-700'} truncate">${escapeHtml(m.sender)}</span>
                  <span class="text-[11px] text-slate-400 truncate">· ${escapeHtml(m.company)}</span>
                </div>
                <span class="text-[11px] text-slate-400 shrink-0">${escapeHtml(m.time)}</span>
              </div>
              <div class="text-[12.5px] ${m.unread ? 'font-semibold text-slate-800' : 'text-slate-600'} truncate">${escapeHtml(m.subject)}</div>
              <div class="text-[11.5px] text-slate-400 truncate mt-0.5">${escapeHtml(m.preview)}</div>
            </div>
          `).join('')}
        </div>

        <!-- Message Detail & Reply -->
        <div class="lg:col-span-7 flex flex-col bg-[#FAFAFC]">
          ${selected ? `
            <div class="p-5 bg-white border-b border-slate-200/80 flex items-start justify-between gap-3">
              <div>
                <div class="flex items-center gap-2 mb-1">
                  <span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-brand-50 text-brand-700">${escapeHtml(selected.category)}</span>
                  <span class="text-[11.5px] text-slate-400">${escapeHtml(selected.company)}</span>
                </div>
                <h2 class="text-[15px] font-bold text-slate-900">${escapeHtml(selected.subject)}</h2>
                <p class="text-[12px] text-slate-500 mt-0.5">Dari <strong>${escapeHtml(selected.sender)}</strong> · ${escapeHtml(selected.time)}</p>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="toggleInboxUnread('${selected.id}')" class="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11.5px] font-medium text-slate-700">${selected.unread ? 'Tandai Dibaca' : 'Tandai Belum Dibaca'}</button>
                <button type="button" data-label="${escapeHtml(selected.subject)}" onclick="confirmDeleteItem('inbox', '${selected.id}', this.dataset.label)" class="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-600 text-slate-500" title="Hapus pesan">
                  <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                </button>
              </div>
            </div>
            <div class="flex-1 p-5 space-y-4 overflow-y-auto">
              <div class="bg-white border border-slate-200/80 rounded-xl p-4 text-[13px] text-slate-700 leading-relaxed shadow-2xs">
                ${escapeHtml(selected.preview)}
              </div>
              ${(selected.replies || []).map(r => `
                <div class="ml-8 bg-brand-50/70 border border-brand-100 rounded-xl p-3.5 text-[12.5px] text-slate-800">
                  <div class="text-[11px] font-semibold text-brand-700 mb-1">Sarah Nguyen · ${escapeHtml(r.time)}</div>
                  <div>${escapeHtml(r.text)}</div>
                </div>
              `).join('')}
            </div>
            <div class="p-4 bg-white border-t border-slate-200/80">
              <div class="flex gap-2">
                <input id="inboxReplyInput" type="text" placeholder="Tulis balasan cepat ke ${escapeHtml(selected.sender)}..."
                  onkeydown="if(event.key==='Enter') sendInboxReply('${selected.id}')"
                  class="flex-1 px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-400" />
                <button type="button" onclick="sendInboxReply('${selected.id}')" class="px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[12.5px] font-medium">Kirim</button>
              </div>
            </div>
          ` : `<div class="p-12 text-center text-slate-400 text-[13px]">Pilih pesan untuk membaca isi percakapan.</div>`}
        </div>
      </div>
    </div>
  `;
}

function selectInboxMessage(id) {
  uiState.selectedMessageId = id;
  const m = appState.inbox.find(x => x.id === id);
  if (m && m.unread) { m.unread = false; saveState(appState); }
  renderApp();
}
function toggleInboxUnread(id) {
  const m = appState.inbox.find(x => x.id === id);
  if (!m) return;
  m.unread = !m.unread;
  saveState(appState);
  renderApp();
}
function sendInboxReply(id) {
  const inp = document.getElementById('inboxReplyInput');
  if (!inp || !inp.value.trim()) return;
  const m = appState.inbox.find(x => x.id === id);
  if (!m) return;
  if (!m.replies) m.replies = [];
  m.replies.push({ text: inp.value.trim(), time: 'Baru saja' });
  saveState(appState);
  renderApp();
  showToast('Balasan terkirim');
}

// View 3: companies
function getFilteredCompanies() {
  let list = [...appState.companies];
  if (uiState.compIndustry !== 'All') list = list.filter(c => c.industry === uiState.compIndustry);
  if (uiState.compSearch.trim()) {
    const q = uiState.compSearch.toLowerCase();
    list = list.filter(c => c.name.toLowerCase().includes(q) || c.industry.toLowerCase().includes(q) || c.owner.toLowerCase().includes(q));
  }
  if (uiState.compSort === 'arr_desc') list.sort((a, b) => b.arr - a.arr);
  else if (uiState.compSort === 'seats_desc') list.sort((a, b) => b.seats - a.seats);
  else list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

function renderCompaniesView(container) {
  const industries = ['All', ...Array.from(new Set(appState.companies.map(c => c.industry))).sort()];
  const filtered = getFilteredCompanies();
  const totalPages = Math.max(1, Math.ceil(filtered.length / uiState.compPerPage));
  if (uiState.compPage > totalPages) uiState.compPage = totalPages;
  const pageRows = filtered.slice((uiState.compPage - 1) * uiState.compPerPage, uiState.compPage * uiState.compPerPage);
  const totalSeats = appState.companies.reduce((s, c) => s + (Number(c.seats) || 0), 0);
  const totalArr = appState.companies.reduce((s, c) => s + (Number(c.arr) || 0), 0);

  container.innerHTML = `
    <div class="p-5 lg:p-6 space-y-5 anim-fade-up">
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 class="text-[20px] font-bold text-slate-900">Companies</h1>
          <p class="text-[12.5px] text-slate-500">${appState.companies.length} akun aktif · ${totalSeats.toLocaleString('en-US')} total seats · ${fmtCompact(totalArr)} total potensi ARR</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <input id="compSearch" type="text" value="${escapeHtml(uiState.compSearch)}" oninput="updateViewSearch(this, 'compPage')" placeholder="Cari perusahaan..."
            class="w-44 px-3 py-1.5 text-[12px] border border-slate-200 rounded-lg outline-none focus:border-brand-400" />
          <select onchange="uiState.compIndustry=this.value; uiState.compPage=1; renderApp();" class="px-2.5 py-1.5 text-[12px] border border-slate-200 rounded-lg bg-white outline-none">
            ${industries.map(ind => `<option value="${escapeHtml(ind)}" ${uiState.compIndustry===ind?'selected':''}>${escapeHtml(ind)}</option>`).join('')}
          </select>
          <select onchange="uiState.compSort=this.value; renderApp();" class="px-2.5 py-1.5 text-[12px] border border-slate-200 rounded-lg bg-white outline-none">
            <option value="arr_desc" ${uiState.compSort==='arr_desc'?'selected':''}>ARR Tertinggi</option>
            <option value="seats_desc" ${uiState.compSort==='seats_desc'?'selected':''}>Seats Terbanyak</option>
            <option value="name_asc" ${uiState.compSort==='name_asc'?'selected':''}>Nama A-Z</option>
          </select>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <!-- Table -->
        <div class="lg:col-span-8 bg-white border border-slate-200/90 rounded-xl overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-200/80 bg-slate-50/70 text-[11.5px] font-medium text-slate-500">
                  <th class="pl-4 pr-2 py-2.5 w-8"><input aria-label="Pilih semua baris di halaman ini" type="checkbox" class="crm-check" onchange="toggleSelectAllPage(this.checked)" /></th>
                  <th class="px-2 py-2.5">Company</th>
                  <th class="px-2 py-2.5">Industry</th>
                  <th class="px-2 py-2.5">Status</th>
                  <th class="px-2 py-2.5 text-right">Seats</th>
                  <th class="px-2 py-2.5 text-right">ARR</th>
                  <th class="pl-2 pr-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${pageRows.map(c => `
                  <tr class="crm-row ${uiState.selectedIds.has(c.id)?'row-selected':''}">
                    <td class="pl-4 pr-2 py-2.5"><input aria-label="Pilih ${escapeHtml(c.name)}" type="checkbox" class="crm-check" ${uiState.selectedIds.has(c.id)?'checked':''} onchange="toggleRowSelection('${c.id}', this.checked)" /></td>
                    <td class="px-2 py-2.5">
                      <div class="flex items-center gap-2.5">
                        <div class="w-7 h-7 rounded-lg flex items-center justify-center text-white text-[11px] font-bold shrink-0" style="background:${c.iconBg}">${escapeHtml(c.iconGlyph)}</div>
                        <div>
                          <div class="text-[13px] font-semibold text-slate-900">${escapeHtml(c.name)}</div>
                          <div class="text-[11px] text-slate-400">${escapeHtml(c.domain)} · ${escapeHtml(c.region)}</div>
                        </div>
                      </div>
                    </td>
                    <td class="px-2 py-2.5 text-[12px] text-slate-600">${escapeHtml(c.industry)}</td>
                    <td class="px-2 py-2.5">
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-medium ${c.status==='Customer'?'bg-emerald-50 text-emerald-700':c.status==='Prospect'?'bg-slate-100 text-slate-600':'bg-brand-50 text-brand-700'}">${escapeHtml(c.status)}</span>
                    </td>
                    <td class="px-2 py-2.5 text-right text-[12.5px] text-slate-700 tabular-nums">${c.seats}</td>
                    <td class="px-2 py-2.5 text-right text-[12.5px] font-semibold text-slate-900 tabular-nums">${fmtCurrency(c.arr)}</td>
                    <td class="pl-2 pr-4 py-2.5 text-right whitespace-nowrap">
                      <button type="button" onclick="openCompanyModal('${c.id}')" class="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                      <button type="button" data-label="${escapeHtml(c.name)}" onclick="confirmDeleteItem('company', '${c.id}', this.dataset.label)" class="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Hapus"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
          <div class="px-4 py-2.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-[11.5px] text-slate-500">
            <span>Menampilkan ${pageRows.length} dari ${filtered.length} perusahaan</span>
            <div class="flex items-center gap-1">
              <button type="button" ${uiState.compPage<=1?'disabled':''} onclick="uiState.compPage--; renderApp();" class="px-2 py-0.5 rounded border border-slate-200 bg-white disabled:opacity-40">Prev</button>
              <span class="px-2 font-medium">${uiState.compPage}/${totalPages}</span>
              <button type="button" ${uiState.compPage>=totalPages?'disabled':''} onclick="uiState.compPage++; renderApp();" class="px-2 py-0.5 rounded border border-slate-200 bg-white disabled:opacity-40">Next</button>
            </div>
          </div>
        </div>

        <!-- Industry Distribution Chart -->
        <div class="lg:col-span-4 bg-white border border-slate-200/90 rounded-xl p-4 flex flex-col">
          <div class="text-[13px] font-semibold text-slate-900">Distribusi ARR per Industri</div>
          <div class="text-[11px] text-slate-400 mb-3">Klik segmen untuk memfilter tabel perusahaan</div>
          <div class="relative h-64 flex-1">
            <canvas id="companiesIndustryChart"></canvas>
          </div>
        </div>
      </div>
    </div>
  `;

  // Render Doughnut Chart
  const ctx = document.getElementById('companiesIndustryChart')?.getContext('2d');
  if (ctx) {
    const byInd = {};
    appState.companies.forEach(c => { byInd[c.industry] = (byInd[c.industry] || 0) + (Number(c.arr) || 0); });
    const top = Object.entries(byInd).sort((a, b) => b[1] - a[1]).slice(0, 6);
    chartRegistry.companiesIndustryChart = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: top.map(x => x[0]),
        datasets: [{
          data: top.map(x => x[1]),
          backgroundColor: ['#4F46E5', '#F59E0B', '#059669', '#0284C7', '#E11D48', '#8B5CF6'],
          borderWidth: 2,
          borderColor: '#FFFFFF'
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        onClick: (_e, els) => {
          if (els && els.length) {
            const ind = top[els[0].index][0];
            uiState.compIndustry = uiState.compIndustry === ind ? 'All' : ind;
            uiState.compPage = 1;
            renderApp();
          }
        },
        plugins: {
          legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } },
          tooltip: { backgroundColor: '#0F172A', callbacks: { label: c => ` ${c.label}: ${fmtCurrency(c.parsed)}` } }
        }
      }
    });
  }
}

// View 4: contacts
function getFilteredContacts() {
  let list = [...appState.contacts];
  if (uiState.contFilter === 'DM') list = list.filter(c => c.decisionMaker);
  if (uiState.contSearch.trim()) {
    const q = uiState.contSearch.toLowerCase();
    list = list.filter(c => c.name.toLowerCase().includes(q) || c.company.toLowerCase().includes(q) || c.role.toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  }
  if (uiState.contSort === 'company_asc') list.sort((a, b) => a.company.localeCompare(b.company));
  else list.sort((a, b) => a.name.localeCompare(b.name));
  return list;
}

function renderContactsView(container) {
  const filtered = getFilteredContacts();
  const totalPages = Math.max(1, Math.ceil(filtered.length / uiState.contPerPage));
  if (uiState.contPage > totalPages) uiState.contPage = totalPages;
  const pageRows = filtered.slice((uiState.contPage - 1) * uiState.contPerPage, uiState.contPage * uiState.contPerPage);

  container.innerHTML = `
    <div class="p-5 lg:p-6 space-y-4 anim-fade-up">
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 class="text-[20px] font-bold text-slate-900">Contacts</h1>
          <p class="text-[12.5px] text-slate-500">${appState.contacts.length} kontak stakeholder · ${appState.contacts.filter(c=>c.decisionMaker).length} pengambil keputusan utama</p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <input id="contSearch" type="text" value="${escapeHtml(uiState.contSearch)}" oninput="updateViewSearch(this, 'contPage')" placeholder="Cari nama, jabatan, email..."
            class="w-48 px-3 py-1.5 text-[12px] border border-slate-200 rounded-lg outline-none focus:border-brand-400" />
          <select onchange="uiState.contFilter=this.value; uiState.contPage=1; renderApp();" class="px-2.5 py-1.5 text-[12px] border border-slate-200 rounded-lg bg-white outline-none">
            <option value="All" ${uiState.contFilter==='All'?'selected':''}>Semua Kontak</option>
            <option value="DM" ${uiState.contFilter==='DM'?'selected':''}>Decision Makers</option>
          </select>
          <select onchange="uiState.contSort=this.value; renderApp();" class="px-2.5 py-1.5 text-[12px] border border-slate-200 rounded-lg bg-white outline-none">
            <option value="name_asc" ${uiState.contSort==='name_asc'?'selected':''}>Nama A-Z</option>
            <option value="company_asc" ${uiState.contSort==='company_asc'?'selected':''}>Perusahaan A-Z</option>
          </select>
        </div>
      </div>

      <div class="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-slate-200/80 bg-slate-50/70 text-[11.5px] font-medium text-slate-500">
                <th class="pl-4 pr-2 py-2.5 w-8"><input aria-label="Pilih semua baris di halaman ini" type="checkbox" class="crm-check" onchange="toggleSelectAllPage(this.checked)" /></th>
                <th class="px-2 py-2.5">Contact</th>
                <th class="px-2 py-2.5">Company</th>
                <th class="px-2 py-2.5">Email &amp; Phone</th>
                <th class="px-2 py-2.5">Owner</th>
                <th class="px-2 py-2.5 text-right">Last touch</th>
                <th class="pl-2 pr-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${pageRows.map(c => {
                const mem = getMemberByName(c.owner);
                return `
                  <tr class="crm-row ${uiState.selectedIds.has(c.id)?'row-selected':''}">
                    <td class="pl-4 pr-2 py-2.5"><input aria-label="Pilih ${escapeHtml(c.name)}" type="checkbox" class="crm-check" ${uiState.selectedIds.has(c.id)?'checked':''} onchange="toggleRowSelection('${c.id}', this.checked)" /></td>
                    <td class="px-2 py-2.5">
                      <div class="flex items-center gap-2.5">
                        <div class="w-7 h-7 rounded-full bg-brand-50 text-brand-700 font-semibold text-[11px] flex items-center justify-center border border-brand-100 shrink-0">${escapeHtml(c.initials)}</div>
                        <div>
                          <div class="text-[13px] font-semibold text-slate-900 flex items-center gap-1.5">
                            <span>${escapeHtml(c.name)}</span>
                            ${c.decisionMaker ? '<span class="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-accent-50 text-accent-700 border border-accent-100">DM</span>' : ''}
                          </div>
                          <div class="text-[11px] text-slate-400">${escapeHtml(c.role)}</div>
                        </div>
                      </div>
                    </td>
                    <td class="px-2 py-2.5 text-[12.5px] font-medium text-slate-700">${escapeHtml(c.company)}</td>
                    <td class="px-2 py-2.5">
                      <div class="text-[12px] text-slate-700">${escapeHtml(c.email)}</div>
                      <div class="text-[11px] text-slate-400 tabular-nums">${escapeHtml(c.phone)}</div>
                    </td>
                    <td class="px-2 py-2.5">
                      <div class="flex items-center gap-1.5">
                        <img src="${mem.avatar}" alt="${escapeHtml(c.owner)}" class="w-5 h-5 rounded-full object-cover" onerror="avatarFallback(this, '${mem.initials}')" />
                        <span class="text-[12px] text-slate-600">${escapeHtml(mem.first)}</span>
                      </div>
                    </td>
                    <td class="px-2 py-2.5 text-right text-[12px] text-slate-500">${escapeHtml(c.lastContacted)}</td>
                    <td class="pl-2 pr-4 py-2.5 text-right whitespace-nowrap">
                      <button type="button" onclick="openContactModal('${c.id}')" class="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                      <button type="button" data-label="${escapeHtml(c.name)}" onclick="confirmDeleteItem('contact', '${c.id}', this.dataset.label)" class="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Hapus"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
        <div class="px-4 py-2.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between text-[11.5px] text-slate-500">
          <span>Menampilkan ${pageRows.length} dari ${filtered.length} kontak</span>
          <div class="flex items-center gap-1">
            <button type="button" ${uiState.contPage<=1?'disabled':''} onclick="uiState.contPage--; renderApp();" class="px-2 py-0.5 rounded border border-slate-200 bg-white disabled:opacity-40">Prev</button>
            <span class="px-2 font-medium">${uiState.contPage}/${totalPages}</span>
            <button type="button" ${uiState.contPage>=totalPages?'disabled':''} onclick="uiState.contPage++; renderApp();" class="px-2 py-0.5 rounded border border-slate-200 bg-white disabled:opacity-40">Next</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

// View 5: tasks
function getFilteredTasks() {
  let list = [...appState.tasks];
  if (uiState.taskFilter === 'Open') list = list.filter(t => t.status !== 'Completed');
  else if (uiState.taskFilter === 'Overdue') list = list.filter(t => t.overdue && t.status !== 'Completed');
  else if (uiState.taskFilter === 'Completed') list = list.filter(t => t.status === 'Completed');
  if (uiState.taskSearch.trim()) {
    const q = uiState.taskSearch.toLowerCase();
    list = list.filter(t => t.title.toLowerCase().includes(q) || t.deal.toLowerCase().includes(q) || t.owner.toLowerCase().includes(q));
  }
  const prioRank = { High: 1, Medium: 2, Low: 3 };
  if (uiState.taskSort === 'priority') list.sort((a, b) => (prioRank[a.priority] || 9) - (prioRank[b.priority] || 9));
  else list.sort((a, b) => a.title.localeCompare(b.title));
  return list;
}

function renderTasksView(container) {
  const filtered = getFilteredTasks();
  const openCount = appState.tasks.filter(t => t.status !== 'Completed').length;
  const overdueCount = appState.tasks.filter(t => t.overdue && t.status !== 'Completed').length;

  container.innerHTML = `
    <div class="p-5 lg:p-6 space-y-5 anim-fade-up">
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 class="text-[20px] font-bold text-slate-900">Tasks</h1>
          <p class="text-[12.5px] text-slate-500">${openCount} tugas terbuka · <span class="text-rose-600 font-medium">${overdueCount} melewati tenggat</span></p>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <div class="inline-flex bg-slate-100 p-0.5 rounded-lg text-[12px]">
            ${['Open','Overdue','Completed','All'].map(f => `
              <button type="button" onclick="uiState.taskFilter='${f}'; renderApp();"
                class="px-2.5 py-1 rounded-md font-medium ${uiState.taskFilter===f ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}">${f}</button>
            `).join('')}
          </div>
          <input id="taskSearch" type="text" value="${escapeHtml(uiState.taskSearch)}" oninput="updateViewSearch(this)" placeholder="Cari tugas..."
            class="w-40 px-2.5 py-1.5 text-[12px] border border-slate-200 rounded-lg outline-none focus:border-brand-400" />
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div class="lg:col-span-8 bg-white border border-slate-200/90 rounded-xl overflow-hidden">
          <div class="overflow-x-auto">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-slate-200/80 bg-slate-50/70 text-[11.5px] font-medium text-slate-500">
                  <th class="pl-4 pr-2 py-2.5 w-8"><input aria-label="Pilih semua baris di halaman ini" type="checkbox" class="crm-check" onchange="toggleSelectAllPage(this.checked)" /></th>
                  <th class="px-2 py-2.5">Task</th>
                  <th class="px-2 py-2.5">Deal</th>
                  <th class="px-2 py-2.5">Priority</th>
                  <th class="px-2 py-2.5">Owner</th>
                  <th class="px-2 py-2.5 text-right">Due</th>
                  <th class="pl-2 pr-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${filtered.length === 0 ? `<tr><td colspan="7" class="py-10 text-center text-[12.5px] text-slate-400">Tidak ada tugas pada filter ini.</td></tr>` : filtered.map(t => {
                  const mem = getMemberByName(t.owner);
                  const done = t.status === 'Completed';
                  return `
                    <tr class="crm-row ${uiState.selectedIds.has(t.id)?'row-selected':''}">
                      <td class="pl-4 pr-2 py-2.5"><input aria-label="Pilih tugas ${escapeHtml(t.title)}" type="checkbox" class="crm-check" ${uiState.selectedIds.has(t.id)?'checked':''} onchange="toggleRowSelection('${t.id}', this.checked)" /></td>
                      <td class="px-2 py-2.5">
                        <button type="button" onclick="toggleTaskComplete('${t.id}')" class="flex items-center gap-2 text-left group">
                          <span class="w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${done ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 group-hover:border-brand-500'}">
                            ${done ? '<i data-lucide="check" class="w-2.5 h-2.5"></i>' : ''}
                          </span>
                          <span class="text-[12.5px] font-medium ${done ? 'line-through text-slate-400' : 'text-slate-900'}">${escapeHtml(t.title)}</span>
                        </button>
                      </td>
                      <td class="px-2 py-2.5 text-[12px] text-slate-600">${escapeHtml(t.deal)}</td>
                      <td class="px-2 py-2.5">
                        <span class="px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${t.priority==='High'?'bg-rose-50 text-rose-600':t.priority==='Medium'?'bg-accent-50 text-accent-700':'bg-slate-100 text-slate-600'}">${t.priority}</span>
                      </td>
                      <td class="px-2 py-2.5">
                        <div class="flex items-center gap-1.5">
                          <img src="${mem.avatar}" alt="${escapeHtml(t.owner)}" class="w-5 h-5 rounded-full object-cover" onerror="avatarFallback(this, '${mem.initials}')" />
                          <span class="text-[12px] text-slate-600">${escapeHtml(mem.first)}</span>
                        </div>
                      </td>
                      <td class="px-2 py-2.5 text-right whitespace-nowrap">
                        <span class="text-[11.5px] font-medium ${t.overdue && !done ? 'text-rose-600' : 'text-slate-500'}">${escapeHtml(t.due)}</span>
                      </td>
                      <td class="pl-2 pr-4 py-2.5 text-right whitespace-nowrap">
                        <button type="button" onclick="openTaskModal('${t.id}')" class="p-1 rounded text-slate-400 hover:text-brand-600 hover:bg-brand-50" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                        <button type="button" data-label="${escapeHtml(t.title)}" onclick="confirmDeleteItem('task', '${t.id}', this.dataset.label)" class="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Hapus"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="lg:col-span-4 bg-white border border-slate-200/90 rounded-xl p-4">
          <div class="text-[13px] font-semibold text-slate-900">Beban Tugas per Sales Rep</div>
          <div class="text-[11px] text-slate-400 mb-3">Terbuka vs Selesai (Real-time sync)</div>
          <div class="relative h-64">
            <canvas id="tasksOwnerChart"></canvas>
          </div>
        </div>
      </div>
    </div>
  `;

  const ctx = document.getElementById('tasksOwnerChart')?.getContext('2d');
  if (ctx) {
    chartRegistry.tasksOwnerChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: TEAM_MEMBERS.map(m => m.first),
        datasets: [
          { label: 'Terbuka', data: TEAM_MEMBERS.map(m => appState.tasks.filter(t => t.owner === m.name && t.status !== 'Completed').length), backgroundColor: '#4F46E5', borderRadius: 5 },
          { label: 'Selesai', data: TEAM_MEMBERS.map(m => appState.tasks.filter(t => t.owner === m.name && t.status === 'Completed').length), backgroundColor: '#10B981', borderRadius: 5 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y',
        plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11 } } } },
        scales: {
          x: { stacked: true, grid: { color: '#F1F5F9' }, ticks: { stepSize: 1, font: { size: 11 } } },
          y: { stacked: true, grid: { display: false }, ticks: { font: { size: 11 } } }
        }
      }
    });
  }
}

function toggleTaskComplete(id) {
  const t = appState.tasks.find(x => x.id === id);
  if (!t) return;
  t.status = t.status === 'Completed' ? 'Open' : 'Completed';
  if (t.status === 'Completed') t.overdue = false;
  saveState(appState);
  renderApp();
  showToast(t.status === 'Completed' ? 'Tugas selesai!' : 'Tugas dibuka kembali');
}

// View 6: forecast
function renderForecastView(container) {
  const target = appState.q4Target || 900000;
  const wonSum = appState.deals.filter(d => d.stage === 'Won').reduce((s, d) => s + d.value, 0);
  const weightedSum = appState.deals.reduce((s, d) => s + d.value * (d.prob / 100), 0);
  const bestCase = appState.deals.filter(d => d.stage !== 'Lead').reduce((s, d) => s + d.value, 0);
  const attainment = Math.round((weightedSum / Math.max(target, 1)) * 100);

  container.innerHTML = `
    <div class="p-5 lg:p-6 space-y-5 anim-fade-up">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 class="text-[20px] font-bold text-slate-900">Revenue Forecast</h1>
          <p class="text-[12.5px] text-slate-500">Proyeksi real-time dari ${appState.deals.length} deals aktif menuju target kuartal</p>
        </div>
        <div class="inline-flex bg-slate-100 p-0.5 rounded-lg text-[12px]">
          ${['Q4 2026', 'H2 2026', 'FY 2026'].map(r => `
            <button type="button" onclick="uiState.forecastRange='${r}'; renderApp();"
              class="px-3 py-1 rounded-md font-medium ${uiState.forecastRange===r ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}">${r}</button>
          `).join('')}
        </div>
      </div>

      <!-- KPI Cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div class="bg-white border border-slate-200/90 rounded-xl p-4">
          <div class="text-[11.5px] text-slate-500 font-medium">Target Quota</div>
          <div class="text-[20px] font-bold text-slate-900 mt-1 tabular-nums">${fmtCurrency(target)}</div>
          <div class="text-[11px] text-slate-400 mt-1">${uiState.forecastRange}</div>
        </div>
        <div class="bg-white border border-slate-200/90 rounded-xl p-4">
          <div class="text-[11.5px] text-slate-500 font-medium">Closed Won</div>
          <div class="text-[20px] font-bold text-emerald-600 mt-1 tabular-nums">${fmtCurrency(wonSum)}</div>
          <div class="text-[11px] text-emerald-600 mt-1 font-medium">${Math.round(wonSum/target*100)}% dari target</div>
        </div>
        <div class="bg-white border border-slate-200/90 rounded-xl p-4">
          <div class="text-[11.5px] text-slate-500 font-medium">Weighted Likely</div>
          <div class="text-[20px] font-bold text-brand-600 mt-1 tabular-nums">${fmtCurrency(weightedSum)}</div>
          <div class="text-[11px] text-brand-600 mt-1 font-medium">${attainment}% projected attainment</div>
        </div>
        <div class="bg-white border border-slate-200/90 rounded-xl p-4">
          <div class="text-[11.5px] text-slate-500 font-medium">Best Case Pipeline</div>
          <div class="text-[20px] font-bold text-accent-600 mt-1 tabular-nums">${fmtCurrency(bestCase)}</div>
          <div class="text-[11px] text-slate-400 mt-1">Exclude early leads</div>
        </div>
      </div>

      <!-- Charts Row -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div class="lg:col-span-7 bg-white border border-slate-200/90 rounded-xl p-4">
          <div class="text-[13px] font-semibold text-slate-900">Cumulative Revenue vs Target</div>
          <div class="text-[11px] text-slate-400 mb-3">Garis target vs proyeksi weighted &amp; closed won</div>
          <div class="relative h-64"><canvas id="forecastMainChart"></canvas></div>
        </div>
        <div class="lg:col-span-5 bg-white border border-slate-200/90 rounded-xl p-4">
          <div class="text-[13px] font-semibold text-slate-900">Attainment per Account Executive</div>
          <div class="text-[11px] text-slate-400 mb-3">Weighted pipeline dibanding kuota individu</div>
          <div class="relative h-64"><canvas id="forecastRepChart"></canvas></div>
        </div>
      </div>

      <!-- Rep Quota Table -->
      <div class="bg-white border border-slate-200/90 rounded-xl overflow-hidden">
        <div class="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <span class="text-[13px] font-semibold text-slate-900">Breakdown Forecast per Sales Rep</span>
          <button type="button" onclick="openQuotaModal()" class="text-[12px] font-medium text-brand-600 hover:underline">Ubah Target Q4</button>
        </div>
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-slate-200/80 bg-slate-50/70 text-[11.5px] font-medium text-slate-500">
                <th class="px-4 py-2.5">Rep</th>
                <th class="px-3 py-2.5 text-right">Quota</th>
                <th class="px-3 py-2.5 text-right">Closed Won</th>
                <th class="px-3 py-2.5 text-right">Weighted Pipeline</th>
                <th class="px-3 py-2.5 text-right">Attainment</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${TEAM_MEMBERS.map(m => {
                const q = (appState.quotas && appState.quotas[m.name]) || m.quota;
                const repDeals = appState.deals.filter(d => d.owner === m.name);
                const repWon = repDeals.filter(d => d.stage === 'Won').reduce((s, d) => s + d.value, 0);
                const repWeighted = Math.round(repDeals.reduce((s, d) => s + d.value * (d.prob / 100), 0));
                const pct = Math.round((repWeighted / Math.max(q, 1)) * 100);
                return `
                  <tr class="crm-row">
                    <td class="px-4 py-2.5">
                      <div class="flex items-center gap-2.5">
                        <img src="${m.avatar}" alt="${escapeHtml(m.name)}" class="w-6 h-6 rounded-full object-cover" onerror="avatarFallback(this, '${m.initials}')" />
                        <div>
                          <div class="text-[12.5px] font-semibold text-slate-900">${escapeHtml(m.name)}</div>
                          <div class="text-[11px] text-slate-400">${escapeHtml(m.role)}</div>
                        </div>
                      </div>
                    </td>
                    <td class="px-3 py-2.5 text-right text-[12.5px] text-slate-600 tabular-nums">${fmtCurrency(q)}</td>
                    <td class="px-3 py-2.5 text-right text-[12.5px] font-medium text-emerald-600 tabular-nums">${fmtCurrency(repWon)}</td>
                    <td class="px-3 py-2.5 text-right text-[12.5px] font-semibold text-slate-900 tabular-nums">${fmtCurrency(repWeighted)}</td>
                    <td class="px-3 py-2.5 text-right">
                      <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${pct>=100?'bg-emerald-50 text-emerald-700':pct>=75?'bg-brand-50 text-brand-700':'bg-accent-50 text-accent-700'}">${pct}%</span>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  // Render Forecast Charts
  const c1 = document.getElementById('forecastMainChart')?.getContext('2d');
  const c2 = document.getElementById('forecastRepChart')?.getContext('2d');
  if (c1) {
    const grad = c1.createLinearGradient(0, 0, 0, 230);
    grad.addColorStop(0, 'rgba(79,70,229,0.22)');
    grad.addColorStop(1, 'rgba(79,70,229,0.01)');
    const mult = uiState.forecastRange === 'FY 2026' ? 3.6 : uiState.forecastRange === 'H2 2026' ? 1.85 : 1;
    chartRegistry.forecastMainChart = new Chart(c1, {
      type: 'line',
      data: {
        labels: ['Month 1', 'Month 2', 'Current', 'End Forecast'],
        datasets: [
          { label: 'Weighted Likely', data: [weightedSum*0.35, weightedSum*0.65, weightedSum*0.88, weightedSum].map(v=>Math.round(v*mult)), borderColor: '#4F46E5', backgroundColor: grad, fill: true, tension: 0.35 },
          { label: 'Target Line', data: [target*0.33, target*0.66, target*0.85, target].map(v=>Math.round(v*mult)), borderColor: '#F59E0B', borderDash: [6, 4], tension: 0.1 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: { legend: { position: 'bottom' }, tooltip: { backgroundColor: '#0F172A', callbacks: { label: x => ` ${x.dataset.label}: ${fmtCurrency(x.parsed.y)}` } } },
        scales: { y: { ticks: { callback: v => fmtCompact(v) } } }
      }
    });
  }
  if (c2) {
    chartRegistry.forecastRepChart = new Chart(c2, {
      type: 'bar',
      data: {
        labels: TEAM_MEMBERS.map(m => m.first),
        datasets: [
          { label: 'Weighted', data: TEAM_MEMBERS.map(m => Math.round(appState.deals.filter(d=>d.owner===m.name).reduce((s,d)=>s+d.value*(d.prob/100),0))), backgroundColor: '#4F46E5', borderRadius: 5 },
          { label: 'Quota', data: TEAM_MEMBERS.map(m => (appState.quotas && appState.quotas[m.name]) || m.quota), backgroundColor: '#E2E8F0', borderRadius: 5 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { position: 'bottom' }, tooltip: { backgroundColor: '#0F172A', callbacks: { label: x => ` ${x.dataset.label}: ${fmtCurrency(x.parsed.y)}` } } },
        scales: { y: { ticks: { callback: v => fmtCompact(v) } } }
      }
    });
  }
}

// Slide-over deal detail drawer
function openDealDetailDrawer(dealId) {
  const d = appState.deals.find(x => x.id === dealId);
  if (!d) return;
  const st = STAGE_MAP[d.stage] || STAGES[0];
  const mem = getMemberByName(d.owner);

  document.getElementById('drawerHeaderTitle').innerHTML = `
    <div class="flex items-center gap-2.5">
      <div class="w-8 h-8 rounded-lg flex items-center justify-center text-white font-bold text-[13px]" style="background:${d.iconBg}">${escapeHtml(d.iconGlyph)}</div>
      <div class="min-w-0">
        <div class="text-[15px] font-bold text-slate-900 truncate">${escapeHtml(d.company)}</div>
        <div class="text-[11.5px] text-slate-500">${escapeHtml(d.industry)} · ${d.seats} seats · ${escapeHtml(d.region)}</div>
      </div>
    </div>
  `;

  document.getElementById('drawerBody').innerHTML = `
    <div class="grid grid-cols-3 gap-2.5">
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
        <div class="text-[11px] text-slate-400">Deal Value</div>
        <div class="text-[15px] font-bold text-slate-900 mt-0.5 tabular-nums">${fmtCurrency(d.value)}</div>
      </div>
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
        <div class="text-[11px] text-slate-400">Weighted</div>
        <div class="text-[15px] font-bold text-brand-600 mt-0.5 tabular-nums">${fmtCurrency(d.value * d.prob / 100)}</div>
      </div>
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-100">
        <div class="text-[11px] text-slate-400">Win Prob</div>
        <div class="text-[15px] font-bold text-slate-900 mt-0.5 tabular-nums">${d.prob}%</div>
      </div>
    </div>

    <div class="space-y-3 text-[12.5px]">
      <div class="flex items-center justify-between py-2 border-b border-slate-100">
        <span class="text-slate-500">Stage</span>
        <span style="background:${st.bg}; color:${st.text}; border-color:${st.border};" class="px-2.5 py-0.5 rounded-full border text-[11.5px] font-medium">${escapeHtml(d.stage)}</span>
      </div>
      <div class="flex items-center justify-between py-2 border-b border-slate-100">
        <span class="text-slate-500">Owner</span>
        <span class="flex items-center gap-2 font-medium text-slate-800">
          <img src="${mem.avatar}" alt="${escapeHtml(d.owner)}" class="w-5 h-5 rounded-full object-cover" onerror="avatarFallback(this, '${mem.initials}')" />
          ${escapeHtml(d.owner)}
        </span>
      </div>
      <div class="flex items-center justify-between py-2 border-b border-slate-100">
        <span class="text-slate-500">Next Step</span>
        <span class="font-medium text-slate-800">${escapeHtml(d.nextStep)} (${escapeHtml(d.dueLabel)})</span>
      </div>
      <div class="flex items-center justify-between py-2 border-b border-slate-100">
        <span class="text-slate-500">Last Touch</span>
        <span class="font-medium ${d.lastTouchDays>=10?'text-rose-600':'text-slate-800'}">${escapeHtml(d.lastTouchLabel)}</span>
      </div>
    </div>

    <div>
      <label class="block text-[12px] font-semibold text-slate-700 mb-1.5">Catatan Deal</label>
      <textarea id="drawerDealNotes" rows="3" class="w-full p-3 text-[12.5px] border border-slate-200 rounded-xl outline-none focus:border-brand-400">${escapeHtml(d.notes || '')}</textarea>
      <button type="button" onclick="saveDealDrawerNotes('${d.id}')" class="mt-2 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[12px] font-medium">Simpan Catatan</button>
    </div>
  `;

  document.getElementById('drawerFooter').innerHTML = `
    <button type="button" data-label="${escapeHtml(d.company)}" onclick="closeDetailDrawer(); confirmDeleteItem('deal', '${d.id}', this.dataset.label)" class="px-3 py-1.5 rounded-lg text-rose-600 hover:bg-rose-50 text-[12.5px] font-medium">Hapus Deal</button>
    <button type="button" onclick="closeDetailDrawer(); openDealModal('${d.id}')" class="px-4 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-[12.5px] font-medium">Edit Deal</button>
  `;

  document.getElementById('detailDrawerOverlay').classList.remove('hidden');
  renderIcons();
}

function saveDealDrawerNotes(dealId) {
  const d = appState.deals.find(x => x.id === dealId);
  const ta = document.getElementById('drawerDealNotes');
  if (!d || !ta) return;
  d.notes = ta.value.trim();
  saveState(appState);
  showToast('Catatan deal tersimpan');
}

function closeDetailDrawer() {
  document.getElementById('detailDrawerOverlay')?.classList.add('hidden');
}

// Full crud modals
function openDealModal(editId) {
  const d = editId ? appState.deals.find(x => x.id === editId) : null;
  uiState.modalMode = 'deal';
  uiState.modalEditId = editId;
  document.getElementById('crudModalTitle').textContent = d ? `Edit Deal — ${d.company}` : 'Tambah Deal Baru';
  document.getElementById('crudModalSubtitle').textContent = 'Perubahan langsung menyinkronkan pipeline bar, KPI, dan seluruh grafik.';
  document.getElementById('crudModalForm').innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <div class="sm:col-span-2">
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Nama Perusahaan *</label>
        <input name="company" type="text" required value="${escapeHtml(d?.company || '')}" placeholder="Misal: Vanguard Logistics" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
        <p class="err-msg hidden text-[11px] text-rose-600 mt-1"></p>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Industri *</label>
        <input name="industry" type="text" required value="${escapeHtml(d?.industry || 'Software')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Jumlah Seats *</label>
        <input name="seats" type="number" min="1" required value="${d?.seats || 100}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Stage</label>
        <select name="stage" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg bg-white outline-none focus:border-brand-500">
          ${STAGES.map(s => `<option value="${s.key}" ${d?.stage===s.key?'selected':''}>${s.key}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Owner</label>
        <select name="owner" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg bg-white outline-none focus:border-brand-500">
          ${TEAM_MEMBERS.map(m => `<option value="${escapeHtml(m.name)}" ${d?.owner===m.name?'selected':''}>${escapeHtml(m.name)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Nilai Deal (USD) *</label>
        <input name="value" type="number" min="100" required value="${d?.value || 75000}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
        <p class="err-msg hidden text-[11px] text-rose-600 mt-1"></p>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Win Probability (%) *</label>
        <input name="prob" type="number" min="0" max="100" required value="${d?.prob ?? 50}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Next Step *</label>
        <input name="nextStep" type="text" required value="${escapeHtml(d?.nextStep || 'Discovery call')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Tenggat / Due</label>
        <input name="dueLabel" type="text" value="${escapeHtml(d?.dueLabel || 'Tomorrow')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div class="sm:col-span-2 flex items-center gap-5 pt-1">
        <label class="inline-flex items-center gap-2 text-[12px] text-slate-700 cursor-pointer">
          <input name="closingQ4" type="checkbox" class="crm-check" ${d ? (d.closingQ4?'checked':'') : 'checked'} /> Closing this quarter (Q4)
        </label>
        <label class="inline-flex items-center gap-2 text-[12px] text-slate-700 cursor-pointer">
          <input name="needsYou" type="checkbox" class="crm-check" ${d?.needsYou ? 'checked' : ''} /> Needs attention
        </label>
      </div>
    </div>
  `;
  document.getElementById('crudModalOverlay').classList.remove('hidden');
}

function openCompanyModal(editId) {
  const c = editId ? appState.companies.find(x => x.id === editId) : null;
  uiState.modalMode = 'company';
  uiState.modalEditId = editId;
  document.getElementById('crudModalTitle').textContent = c ? `Edit Company — ${c.name}` : 'Tambah Perusahaan Baru';
  document.getElementById('crudModalSubtitle').textContent = 'Lengkapi informasi akun perusahaan.';
  document.getElementById('crudModalForm').innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <div class="sm:col-span-2">
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Nama Perusahaan *</label>
        <input name="name" type="text" required value="${escapeHtml(c?.name || '')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
        <p class="err-msg hidden text-[11px] text-rose-600 mt-1"></p>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Industri *</label>
        <input name="industry" type="text" required value="${escapeHtml(c?.industry || 'Software')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Domain</label>
        <input name="domain" type="text" value="${escapeHtml(c?.domain || 'company.example')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Seats *</label>
        <input name="seats" type="number" min="1" required value="${c?.seats || 80}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Potensi ARR (USD) *</label>
        <input name="arr" type="number" min="0" required value="${c?.arr || 65000}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Status</label>
        <select name="status" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg bg-white outline-none">
          ${['Active Opportunity','Customer','Prospect'].map(s => `<option value="${s}" ${c?.status===s?'selected':''}>${s}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Region</label>
        <select name="region" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg bg-white outline-none">
          ${['NA','EMEA','APAC'].map(r => `<option value="${r}" ${c?.region===r?'selected':''}>${r}</option>`).join('')}
        </select>
      </div>
    </div>
  `;
  document.getElementById('crudModalOverlay').classList.remove('hidden');
}

function openContactModal(editId) {
  const c = editId ? appState.contacts.find(x => x.id === editId) : null;
  uiState.modalMode = 'contact';
  uiState.modalEditId = editId;
  document.getElementById('crudModalTitle').textContent = c ? `Edit Contact — ${c.name}` : 'Tambah Kontak Baru';
  document.getElementById('crudModalSubtitle').textContent = 'Simpan stakeholder baru ke direktori Heroes.';
  document.getElementById('crudModalForm').innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Nama Lengkap *</label>
        <input name="name" type="text" required value="${escapeHtml(c?.name || '')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
        <p class="err-msg hidden text-[11px] text-rose-600 mt-1"></p>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Jabatan *</label>
        <input name="role" type="text" required value="${escapeHtml(c?.role || 'VP of Operations')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Perusahaan *</label>
        <input name="company" type="text" required value="${escapeHtml(c?.company || appState.companies[0]?.name || '')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Owner</label>
        <select name="owner" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg bg-white outline-none">
          ${TEAM_MEMBERS.map(m => `<option value="${escapeHtml(m.name)}" ${c?.owner===m.name?'selected':''}>${escapeHtml(m.name)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Email *</label>
        <input name="email" type="email" required value="${escapeHtml(c?.email || '')}" placeholder="nama@perusahaan.com" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
        <p class="err-msg hidden text-[11px] text-rose-600 mt-1"></p>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Telepon</label>
        <input name="phone" type="text" value="${escapeHtml(c?.phone || '+1 (415) 555-0192')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div class="sm:col-span-2">
        <label class="inline-flex items-center gap-2 text-[12px] text-slate-700 cursor-pointer">
          <input name="decisionMaker" type="checkbox" class="crm-check" ${c?.decisionMaker?'checked':''} /> Tandai sebagai Decision Maker (DM)
        </label>
      </div>
    </div>
  `;
  document.getElementById('crudModalOverlay').classList.remove('hidden');
}

function openTaskModal(editId) {
  const t = editId ? appState.tasks.find(x => x.id === editId) : null;
  uiState.modalMode = 'task';
  uiState.modalEditId = editId;
  document.getElementById('crudModalTitle').textContent = t ? 'Edit Tugas' : 'Tambah Tugas Baru';
  document.getElementById('crudModalSubtitle').textContent = 'Tugas yang ditambahkan langsung memperbarui lencana Tasks & grafik beban tim.';
  document.getElementById('crudModalForm').innerHTML = `
    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      <div class="sm:col-span-2">
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Judul Tugas *</label>
        <input name="title" type="text" required value="${escapeHtml(t?.title || '')}" placeholder="Misal: Follow up proposal Q4" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
        <p class="err-msg hidden text-[11px] text-rose-600 mt-1"></p>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Deal Terkait *</label>
        <input name="deal" type="text" required value="${escapeHtml(t?.deal || appState.deals[0]?.company || '')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Owner</label>
        <select name="owner" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg bg-white outline-none">
          ${TEAM_MEMBERS.map(m => `<option value="${escapeHtml(m.name)}" ${t?.owner===m.name?'selected':''}>${escapeHtml(m.name)}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Prioritas</label>
        <select name="priority" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg bg-white outline-none">
          ${['High','Medium','Low'].map(p => `<option value="${p}" ${t?.priority===p?'selected':''}>${p}</option>`).join('')}
        </select>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Tenggat</label>
        <input name="due" type="text" value="${escapeHtml(t?.due || 'Tomorrow')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
    </div>
  `;
  document.getElementById('crudModalOverlay').classList.remove('hidden');
}

function openInboxComposeModal() {
  uiState.modalMode = 'inbox';
  uiState.modalEditId = null;
  document.getElementById('crudModalTitle').textContent = 'Pesan / Catatan Internal Baru';
  document.getElementById('crudModalSubtitle').textContent = 'Kirim pembaruan deal atau mention ke tim revenue.';
  document.getElementById('crudModalForm').innerHTML = `
    <div class="space-y-3.5">
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Perusahaan / Deal *</label>
        <input name="company" type="text" required value="${escapeHtml(appState.deals[0]?.company || '')}" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Subjek *</label>
        <input name="subject" type="text" required placeholder="Misal: Update negosiasi kontrak Q4" class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
        <p class="err-msg hidden text-[11px] text-rose-600 mt-1"></p>
      </div>
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Isi Pesan *</label>
        <textarea name="preview" rows="3" required placeholder="Tulis pesan..." class="w-full px-3 py-2 text-[12.5px] border border-slate-200 rounded-lg outline-none focus:border-brand-500"></textarea>
      </div>
    </div>
  `;
  document.getElementById('crudModalOverlay').classList.remove('hidden');
}

function openQuotaModal() {
  uiState.modalMode = 'quota';
  uiState.modalEditId = null;
  document.getElementById('crudModalTitle').textContent = 'Atur Target Revenue Q4';
  document.getElementById('crudModalSubtitle').textContent = 'Mengubah target akan langsung memperbarui progress meter dan grafik Forecast.';
  document.getElementById('crudModalForm').innerHTML = `
    <div class="space-y-3">
      <div>
        <label class="block text-[12px] font-medium text-slate-700 mb-1">Target Q4 Keseluruhan (USD) *</label>
        <input name="q4Target" type="number" min="10000" required value="${appState.q4Target}" class="w-full px-3 py-2 text-[13px] font-semibold border border-slate-200 rounded-lg outline-none focus:border-brand-500" />
        <p class="err-msg hidden text-[11px] text-rose-600 mt-1"></p>
      </div>
    </div>
  `;
  document.getElementById('crudModalOverlay').classList.remove('hidden');
}

function closeCrudModal() {
  document.getElementById('crudModalOverlay')?.classList.add('hidden');
}

function submitCrudModal() {
  const form = document.getElementById('crudModalForm');
  if (!form) return;
  const fd = new FormData(form);
  const showFieldErr = (name, msg) => {
    const inp = form.querySelector(`[name="${name}"]`);
    const err = inp?.parentElement?.querySelector('.err-msg');
    if (err) { err.textContent = msg; err.classList.remove('hidden'); }
    inp?.focus();
  };
  form.querySelectorAll('.err-msg').forEach(el => el.classList.add('hidden'));

  if (uiState.modalMode === 'deal') {
    const company = (fd.get('company') || '').trim();
    const value = Number(fd.get('value'));
    if (!company) return showFieldErr('company', 'Nama perusahaan wajib diisi.');
    if (!value || value < 100) return showFieldErr('value', 'Nilai deal minimal $100.');
    const stage = fd.get('stage') || 'Lead';
    const prob = Math.min(100, Math.max(0, Number(fd.get('prob')) || 0));
    const palette = ['#4F46E5','#0D9488','#B45309','#BE123C','#1D4ED8','#7C3AED','#059669'];
    if (uiState.modalEditId) {
      const d = appState.deals.find(x => x.id === uiState.modalEditId);
      if (d) {
        d.company = company;
        d.industry = (fd.get('industry') || 'Software').trim();
        d.seats = Math.max(1, Number(fd.get('seats')) || 50);
        d.stage = stage;
        d.owner = fd.get('owner') || TEAM_MEMBERS[0].name;
        d.value = value;
        d.prob = stage === 'Won' ? 100 : prob;
        d.nextStep = (fd.get('nextStep') || 'Follow up').trim();
        d.dueLabel = (fd.get('dueLabel') || 'Tomorrow').trim();
        d.closingQ4 = fd.get('closingQ4') === 'on';
        d.needsYou = fd.get('needsYou') === 'on';
      }
      showToast(`Deal ${company} berhasil diperbarui`);
    } else {
      const newId = 'd' + Date.now();
      appState.deals.unshift({
        id: newId,
        company,
        industry: (fd.get('industry') || 'Software').trim(),
        seats: Math.max(1, Number(fd.get('seats')) || 50),
        iconBg: palette[appState.deals.length % palette.length],
        iconGlyph: company[0].toUpperCase(),
        stage,
        owner: fd.get('owner') || TEAM_MEMBERS[0].name,
        value,
        prob: stage === 'Won' ? 100 : prob,
        activity: Array.from({ length: 30 }, (_, i) => (i > 22 ? 3 : i % 3)),
        nextStep: (fd.get('nextStep') || 'Discovery call').trim(),
        nextIcon: 'file-text',
        dueLabel: (fd.get('dueLabel') || 'Today').trim(),
        dueType: stage === 'Won' ? 'done' : 'today',
        lastTouchDays: 0,
        lastTouchLabel: 'Today',
        closingQ4: fd.get('closingQ4') === 'on',
        needsYou: fd.get('needsYou') === 'on',
        region: 'NA',
        notes: ''
      });
      showToast(`Deal ${company} berhasil ditambahkan`);
    }
  } else if (uiState.modalMode === 'company') {
    const name = (fd.get('name') || '').trim();
    if (!name) return showFieldErr('name', 'Nama perusahaan wajib diisi.');
    if (uiState.modalEditId) {
      const c = appState.companies.find(x => x.id === uiState.modalEditId);
      if (c) {
        c.name = name;
        c.industry = (fd.get('industry') || 'Software').trim();
        c.domain = (fd.get('domain') || '').trim();
        c.seats = Math.max(1, Number(fd.get('seats')) || 10);
        c.arr = Math.max(0, Number(fd.get('arr')) || 0);
        c.status = fd.get('status') || 'Active Opportunity';
        c.region = fd.get('region') || 'NA';
      }
      showToast(`Perusahaan ${name} diperbarui`);
    } else {
      appState.companies.unshift({
        id: 'c' + Date.now(), name,
        industry: (fd.get('industry') || 'Software').trim(),
        domain: (fd.get('domain') || name.toLowerCase().replace(/\s+/g,'') + '.example').trim(),
        seats: Math.max(1, Number(fd.get('seats')) || 50),
        arr: Math.max(0, Number(fd.get('arr')) || 50000),
        status: fd.get('status') || 'Active Opportunity',
        region: fd.get('region') || 'NA',
        iconBg: '#4F46E5', iconGlyph: name[0].toUpperCase(), owner: 'Sarah Nguyen'
      });
      showToast(`Perusahaan ${name} ditambahkan`);
    }
  } else if (uiState.modalMode === 'contact') {
    const name = (fd.get('name') || '').trim();
    const email = (fd.get('email') || '').trim();
    if (!name) return showFieldErr('name', 'Nama lengkap wajib diisi.');
    if (!email || !email.includes('@')) return showFieldErr('email', 'Format email tidak valid.');
    const parts = name.split(/\s+/);
    const initials = (parts[0][0] + (parts[1]?.[0] || parts[0][1] || 'X')).toUpperCase();
    if (uiState.modalEditId) {
      const c = appState.contacts.find(x => x.id === uiState.modalEditId);
      if (c) {
        c.name = name; c.initials = initials;
        c.role = (fd.get('role') || '').trim();
        c.company = (fd.get('company') || '').trim();
        c.owner = fd.get('owner') || 'Sarah Nguyen';
        c.email = email;
        c.phone = (fd.get('phone') || '').trim();
        c.decisionMaker = fd.get('decisionMaker') === 'on';
      }
      showToast(`Kontak ${name} diperbarui`);
    } else {
      appState.contacts.unshift({
        id: 'ct' + Date.now(), name, initials,
        role: (fd.get('role') || 'Stakeholder').trim(),
        company: (fd.get('company') || '').trim(),
        owner: fd.get('owner') || 'Sarah Nguyen',
        email, phone: (fd.get('phone') || '').trim(),
        decisionMaker: fd.get('decisionMaker') === 'on',
        lastContacted: 'Today'
      });
      showToast(`Kontak ${name} ditambahkan`);
    }
  } else if (uiState.modalMode === 'task') {
    const title = (fd.get('title') || '').trim();
    if (!title) return showFieldErr('title', 'Judul tugas wajib diisi.');
    if (uiState.modalEditId) {
      const t = appState.tasks.find(x => x.id === uiState.modalEditId);
      if (t) {
        t.title = title;
        t.deal = (fd.get('deal') || '').trim();
        t.owner = fd.get('owner') || 'Sarah Nguyen';
        t.priority = fd.get('priority') || 'Medium';
        t.due = (fd.get('due') || 'Tomorrow').trim();
      }
      showToast('Tugas diperbarui');
    } else {
      appState.tasks.unshift({
        id: 't' + Date.now(), title,
        deal: (fd.get('deal') || 'General').trim(),
        owner: fd.get('owner') || 'Sarah Nguyen',
        priority: fd.get('priority') || 'Medium',
        due: (fd.get('due') || 'Today').trim(),
        status: 'Open', overdue: false
      });
      showToast('Tugas baru ditambahkan');
    }
  } else if (uiState.modalMode === 'inbox') {
    const subject = (fd.get('subject') || '').trim();
    if (!subject) return showFieldErr('subject', 'Subjek wajib diisi.');
    const newId = 'm' + Date.now();
    appState.inbox.unshift({
      id: newId, sender: 'Sarah Nguyen',
      company: (fd.get('company') || 'Heroes Internal').trim(),
      subject, preview: (fd.get('preview') || '').trim(),
      time: 'Baru saja', unread: true, category: 'Mention', replies: []
    });
    uiState.selectedMessageId = newId;
    showToast('Pesan baru dibuat');
  } else if (uiState.modalMode === 'quota') {
    const q4 = Number(fd.get('q4Target'));
    if (!q4 || q4 < 10000) return showFieldErr('q4Target', 'Target minimal $10,000.');
    appState.q4Target = q4;
    showToast(`Target Q4 diperbarui menjadi ${fmtCurrency(q4)}`);
  }

  saveState(appState);
  closeCrudModal();
  renderApp();
}

// Confirm Modal
let pendingConfirmAction = null;
function openConfirmModal(title, message, onConfirm) {
  document.getElementById('confirmModalTitle').textContent = title;
  document.getElementById('confirmModalMessage').textContent = message;
  pendingConfirmAction = onConfirm;
  document.getElementById('confirmModalOverlay').classList.remove('hidden');
}
function closeConfirmModal() {
  document.getElementById('confirmModalOverlay')?.classList.add('hidden');
  pendingConfirmAction = null;
}
function confirmDeleteItem(type, id, label) {
  openConfirmModal(
    `Hapus "${label}"?`,
    'Data yang dihapus akan langsung memperbarui seluruh tabel, angka KPI, dan grafik.',
    () => {
      if (type === 'deal') appState.deals = appState.deals.filter(x => x.id !== id);
      else if (type === 'company') appState.companies = appState.companies.filter(x => x.id !== id);
      else if (type === 'contact') appState.contacts = appState.contacts.filter(x => x.id !== id);
      else if (type === 'task') appState.tasks = appState.tasks.filter(x => x.id !== id);
      else if (type === 'inbox') appState.inbox = appState.inbox.filter(x => x.id !== id);
      uiState.selectedIds.delete(id);
      saveState(appState);
      updateBulkBar();
      renderApp();
      showToast(`"${label}" berhasil dihapus`);
    }
  );
}

function openConfirmResetModal() {
  openConfirmModal(
    'Reset Data Default?',
    'Semua perubahan CRUD lokal akan dikembalikan ke data awal Heroes CRM.',
    () => {
      appState = getSeedData();
      saveState(appState);
      uiState.selectedIds.clear();
      updateBulkBar();
      resetDealFilters();
      showToast('Data berhasil direset ke kondisi awal');
    }
  );
}

// Export Utilities
function exportDealsCSV() {
  const rows = getFilteredDeals();
  const header = ['Company', 'Industry', 'Seats', 'Stage', 'Owner', 'Value', 'WinProb', 'NextStep', 'Due', 'LastTouch'];
  const csv = [header.join(','), ...rows.map(d =>
    [d.company, d.industry, d.seats, d.stage, d.owner, d.value, d.prob + '%', d.nextStep, d.dueLabel, d.lastTouchLabel]
      .map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')
  )].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'heroes-deals-export.csv';
  a.click();
  URL.revokeObjectURL(url);
  showToast(`${rows.length} deals diekspor ke CSV`);
}

function exportAllDataJSON() {
  const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'heroes-crm-backup.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Backup JSON berhasil diunduh');
}

// The HTML templates dispatch these actions through inline event attributes.
Object.assign(window, {
  applySavedView,
  avatarFallback,
  bulkCompleteTasks,
  bulkUpdateDealStage,
  clearBulkSelection,
  closeAllDropdowns,
  closeConfirmModal,
  closeCrudModal,
  closeDetailDrawer,
  closeMobileSidebar,
  confirmBulkDelete,
  confirmDeleteItem,
  cycleDealSort,
  exportAllDataJSON,
  exportDealsCSV,
  filterBySidebarOwner,
  handlePrimaryCta,
  hideTooltip,
  jumpToDeal,
  markAllNotificationsRead,
  navigateTo,
  openCompanyModal,
  openConfirmResetModal,
  openContactModal,
  openDealDetailDrawer,
  openDealModal,
  openMobileSearchModal,
  openMobileSidebar,
  openNotificationItem,
  openQuotaModal,
  openStagePicker,
  openTaskModal,
  quickUpdateDealStage,
  renderApp,
  renderDealsCharts,
  resetDealFilters,
  saveDealDrawerNotes,
  selectInboxMessage,
  sendInboxReply,
  setDealTab,
  showTooltip,
  submitCrudModal,
  switchWorkspace,
  toggleDropdown,
  toggleInboxUnread,
  toggleRowSelection,
  toggleSelectAllPage,
  toggleStageFilter,
  toggleTaskComplete,
  uiState,
  updateViewSearch,
});

// Global event listeners & bootstrap
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('confirmModalActionBtn')?.addEventListener('click', () => {
    if (typeof pendingConfirmAction === 'function') pendingConfirmAction();
    closeConfirmModal();
  });

  // Global click-outside to close dropdowns
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#workspaceSwitcherBtn, #workspaceDropdown, #profileMenuBtn, #profileDropdown, #notifBellBtn, #notifDropdown, #globalSearchInput, #globalSearchDropdown, #stagePickerPopover')) {
      closeAllDropdowns();
    }
  });

  // Global Keyboard Shortcuts: Esc & Cmd/Ctrl+K
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeConfirmModal();
      closeCrudModal();
      closeDetailDrawer();
      closeAllDropdowns();
      closeMobileSidebar();
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const inp = document.getElementById('globalSearchInput');
      if (inp) {
        inp.parentElement.classList.remove('hidden');
        inp.focus();
        inp.select();
      }
    }
  });

  initGlobalSearch();
  renderApp();
});
