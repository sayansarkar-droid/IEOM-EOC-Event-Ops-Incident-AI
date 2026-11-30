/**
 * IEOM // Main Application Controller
 * Orchestrates all 12 Command Center modules, interactive workflows,
 * animated counters, RBAC role perspectives, exports, and UI events.
 */
(function (global) {
  'use strict';

  const VIEW_META = {
    'dashboard': ['Executive Command Dashboard', 'Integrated Event Operations Management // Real-Time Telemetry'],
    'events': ['Event Monitoring Center', 'Live Venue Tracking, Operational Health & Capacity Analytics'],
    'incidents': ['Real-Time Incident Management', 'Triage, Escalation Workflow, Assignment & Sector Heatmap'],
    'emergency': ['Emergency Response Coordination', 'Tactical Unit Dispatch, Resource Deployment & SLA Timers'],
    'crowd': ['Crowd Management System', 'Density Telemetry, Entry/Exit Flow & Evacuation Readiness'],
    'comms': ['Communication Hub', 'Encrypted Team Channels, Public Advisories & Broadcasts'],
    'resources': ['Resource Management', 'Fleet Tracking, Critical Gear Inventory & Shift Roster'],
    'map': ['GIS & Smart Map Module', 'Interactive Campus Vector Map, Routes & Live Unit Beacons'],
    'ai-risk': ['AI Risk Intelligence Center', 'Predictive Threat Scoring, Forecasting & Safety Mitigations'],
    'analytics': ['Analytics & Reporting', 'Operational Performance Metrics, Event Success Index & Exports'],
    'notifications': ['Smart Notification Center', 'Categorized Critical, Escalation & System Alerts'],
    'users': ['User & Role Management', 'Operator Directory & Role-Based Access Control (RBAC)']
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function severityBadge(sev) {
    const map = { Critical: 'danger', High: 'warning', Medium: 'info', Low: 'accent', Moderate: 'warning' };
    return `<span class="badge badge-${map[sev] || 'info'}">${esc(sev)}</span>`;
  }

  function statusBadge(st) {
    const map = {
      Reported: 'warning', Dispatched: 'info', 'On-Scene': 'accent',
      Escalated: 'danger', Resolved: 'success', Live: 'success', Staging: 'info',
      Ready: 'success', Engaged: 'warning', Standby: 'info', Deployed: 'warning', 'Active HQ': 'accent'
    };
    return `<span class="badge badge-${map[st] || 'info'}">${esc(st)}</span>`;
  }

  function animateCounter(el, targetVal) {
    if (!el) return;
    const prev = parseInt(el.dataset.val || el.textContent.replace(/\D/g, '') || '0', 10);
    if (prev === targetVal) return;
    el.dataset.val = targetVal;
    const start = performance.now();
    const dur = 420;
    el.classList.remove('value-flash');
    void el.offsetWidth;
    el.classList.add('value-flash');

    function step(ts) {
      const p = Math.min(1, (ts - start) / dur);
      const val = Math.round(prev + (targetVal - prev) * p);
      el.textContent = val;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const { state, ROLE_PERMISSIONS } = global.IEOM;
    const { charts, map, sim } = global.IEOM;

    // ------------------------------------------------------------------
    // Toast & Theme Helpers
    // ------------------------------------------------------------------
    function showToast(item) {
      const wrap = document.getElementById('toast-container');
      if (!wrap) return;
      const card = document.createElement('div');
      card.className = `toast-card ${item.type || 'Info'}`;
      card.innerHTML = `
        <div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:3px;">
          <strong>${esc(item.title)}</strong>
          <span class="badge badge-${item.type === 'Critical' || item.type === 'Emergency' ? 'danger' : item.type === 'Warning' || item.type === 'Escalation' ? 'warning' : 'accent'}">${esc(item.type)}</span>
        </div>
        <div class="muted" style="font-size:0.75rem;">${esc(item.body)}</div>
      `;
      wrap.prepend(card);
      setTimeout(() => {
        card.style.opacity = '0';
        card.style.transform = 'translateX(20px)';
        card.style.transition = 'all 0.3s ease';
        setTimeout(() => card.remove(), 300);
      }, 4500);
    }

    function applyTheme(theme) {
      state.theme = theme;
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem('ieom_theme', theme);
      const sun = document.getElementById('icon-sun');
      const moon = document.getElementById('icon-moon');
      if (sun && moon) {
        sun.classList.toggle('hidden', theme === 'dark');
        moon.classList.toggle('hidden', theme === 'light');
      }
      renderActiveViewCharts();
    }

    // ------------------------------------------------------------------
    // Modals & Slide Drawer Management
    // ------------------------------------------------------------------
    const backdrop = document.getElementById('modal-backdrop');
    function openModal(id) {
      document.querySelectorAll('.eoc-modal').forEach((m) => m.classList.add('hidden'));
      const modal = document.getElementById(id);
      if (modal && backdrop) {
        backdrop.classList.remove('hidden');
        modal.classList.remove('hidden');
      }
    }
    function closeAllModals() {
      if (backdrop) backdrop.classList.add('hidden');
      document.querySelectorAll('.eoc-modal').forEach((m) => m.classList.add('hidden'));
    }
    document.querySelectorAll('.modal-close-btn').forEach((b) => b.addEventListener('click', closeAllModals));
    if (backdrop) backdrop.addEventListener('click', closeAllModals);

    const notifDrawer = document.getElementById('notification-drawer');
    document.getElementById('btn-open-notifs').addEventListener('click', () => {
      notifDrawer.classList.add('open');
      renderNotificationDrawer();
    });
    document.getElementById('drawer-close').addEventListener('click', () => notifDrawer.classList.remove('open'));
    document.getElementById('drawer-ack-all').addEventListener('click', acknowledgeAllNotifications);

    // ------------------------------------------------------------------
    // Navigation & Sidebar Controls
    // ------------------------------------------------------------------
    function switchView(viewId) {
      if (!VIEW_META[viewId]) return;
      state.activeView = viewId;
      document.querySelectorAll('.eoc-view').forEach((v) => v.classList.remove('active'));
      const target = document.getElementById('view-' + viewId);
      if (target) target.classList.add('active');

      document.querySelectorAll('#sidebar-nav .nav-item').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.view === viewId);
      });

      document.getElementById('active-view-title').textContent = VIEW_META[viewId][0];
      document.getElementById('active-view-breadcrumb').textContent = VIEW_META[viewId][1];

      // Close mobile drawer if open
      document.getElementById('eoc-sidebar').classList.remove('mobile-open');
      document.getElementById('sidebar-backdrop').classList.remove('active');

      renderAll();
    }

    document.querySelectorAll('#sidebar-nav .nav-item').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    document.querySelectorAll('[data-nav]').forEach((card) => {
      card.addEventListener('click', () => switchView(card.dataset.nav));
    });
    document.querySelectorAll('[data-nav-jump]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.navJump));
    });

    // Mobile & Desktop Sidebar Toggles
    const sidebar = document.getElementById('eoc-sidebar');
    const sbBackdrop = document.getElementById('sidebar-backdrop');
    document.getElementById('sidebar-toggle-mobile').addEventListener('click', () => {
      sidebar.classList.add('mobile-open');
      sbBackdrop.classList.add('active');
    });
    document.getElementById('sidebar-close-mobile').addEventListener('click', () => {
      sidebar.classList.remove('mobile-open');
      sbBackdrop.classList.remove('active');
    });
    sbBackdrop.addEventListener('click', () => {
      sidebar.classList.remove('mobile-open');
      sbBackdrop.classList.remove('active');
    });
    document.getElementById('sidebar-collapse-desktop').addEventListener('click', () => {
      document.getElementById('app-shell').classList.toggle('sidebar-collapsed');
    });

    // ------------------------------------------------------------------
    // Topbar Controls: Simulation, Theme, Role, Search, Quick Actions
    // ------------------------------------------------------------------
    document.getElementById('btn-theme-toggle').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    const simBtn = document.getElementById('btn-toggle-sim');
    simBtn.addEventListener('click', () => {
      state.simRunning = !state.simRunning;
      simBtn.classList.toggle('paused', !state.simRunning);
      document.getElementById('sim-status-label').textContent = state.simRunning ? 'LIVE' : 'PAUSED';
      document.getElementById('sync-status-text').textContent = state.simRunning ? 'LIVE 5s' : 'PAUSED';
    });

    document.getElementById('btn-simulate-drill').addEventListener('click', () => {
      sim.triggerSimulatedIncident(state, showToast);
      renderAll();
    });

    document.getElementById('btn-quick-incident').addEventListener('click', openNewIncidentModal);
    document.getElementById('btn-create-incident-view').addEventListener('click', openNewIncidentModal);

    document.getElementById('btn-quick-broadcast').addEventListener('click', () => openModal('modal-broadcast'));
    document.getElementById('dismiss-emergency-banner').addEventListener('click', () => {
      document.getElementById('emergency-banner').classList.add('hidden');
    });

    function setActiveRole(roleName) {
      state.activeRole = roleName;
      document.getElementById('active-role-select').value = roleName;
      const usr = state.users.find((u) => u.role === roleName) || state.users[0];
      const initials = usr.name.split(' ').map((p) => p[0]).join('').slice(0, 2).toUpperCase();
      document.getElementById('sidebar-role-initials').textContent = initials;
      document.getElementById('sidebar-operator-name').textContent = usr.name;
      document.getElementById('sidebar-operator-role').textContent = roleName;
      const usersRoleLabel = document.getElementById('users-active-role-label');
      if (usersRoleLabel) usersRoleLabel.textContent = roleName;
      showToast({ type: 'Info', title: 'Operator Role Switched', body: `Active session posture: ${roleName}` });
    }
    document.getElementById('active-role-select').addEventListener('change', (e) => setActiveRole(e.target.value));

    // Global Search
    const searchInput = document.getElementById('global-search-input');
    const searchDrop = document.getElementById('global-search-results');
    searchInput.addEventListener('input', () => {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) { searchDrop.classList.add('hidden'); return; }
      const matches = [];
      state.incidents.forEach((i) => {
        if (i.title.toLowerCase().includes(q) || i.id.toLowerCase().includes(q) || i.zone.toLowerCase().includes(q)) {
          matches.push({ kind: 'Incident', label: `${i.id}: ${i.title}`, sub: i.zone, view: 'incidents', id: i.id });
        }
      });
      state.events.forEach((ev) => {
        if (ev.name.toLowerCase().includes(q) || ev.category.toLowerCase().includes(q)) {
          matches.push({ kind: 'Event', label: ev.name, sub: ev.category, view: 'events', id: ev.id });
        }
      });
      state.zones.forEach((z) => {
        if (z.name.toLowerCase().includes(q)) {
          matches.push({ kind: 'Zone', label: z.name, sub: `${Math.round((z.current / z.capacity) * 100)}% Occ`, view: 'crowd' });
        }
      });

      if (matches.length === 0) {
        searchDrop.innerHTML = `<div class="search-result-item"><span class="muted">No operational matches for "${esc(q)}"</span></div>`;
      } else {
        searchDrop.innerHTML = matches.slice(0, 8).map((m, idx) => `
          <div class="search-result-item" data-sr-idx="${idx}">
            <div><strong>${esc(m.label)}</strong><div class="muted" style="font-size:0.71rem;">${esc(m.sub)}</div></div>
            <span class="badge badge-accent">${esc(m.kind)}</span>
          </div>
        `).join('');
        searchDrop.querySelectorAll('[data-sr-idx]').forEach((el) => {
          el.addEventListener('click', () => {
            const m = matches[Number(el.dataset.srIdx)];
            searchDrop.classList.add('hidden');
            searchInput.value = '';
            switchView(m.view);
            if (m.kind === 'Incident') openIncidentDetail(m.id);
          });
        });
      }
      searchDrop.classList.remove('hidden');
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.global-search-wrap')) searchDrop.classList.add('hidden');
    });

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey && e.key.toLowerCase() === 'k') || (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA')) {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === 'Escape') {
        closeAllModals();
        notifDrawer.classList.remove('open');
        searchDrop.classList.add('hidden');
      }
    });

    // ------------------------------------------------------------------
    // Module 1: Executive Command Dashboard
    // ------------------------------------------------------------------
    function renderDashboard() {
      const activeInc = state.incidents.filter((i) => i.status !== 'Resolved');
      const resolvedCount = state.incidents.length - activeInc.length;
      const critCount = activeInc.filter((i) => i.severity === 'Critical' || i.escalated).length;
      const totalPop = state.zones.reduce((a, z) => a + z.current, 0);
      const totalCap = state.zones.reduce((a, z) => a + z.capacity, 0);
      const avgCrowd = Math.round((totalPop / totalCap) * 100);
      const peakZone = [...state.zones].sort((a, b) => (b.current / b.capacity) - (a.current / a.capacity))[0];
      const totalMembers = state.teams.reduce((a, t) => a + t.members, 0);
      const deployedMembers = state.teams.reduce((a, t) => a + t.activeMembers, 0);
      const availVeh = state.vehicles.filter((v) => v.status === 'Standby').length;
      const resAvailPct = Math.round(58 + (availVeh / state.vehicles.length) * 35);
      const healthScore = Math.max(60, Math.round(state.events.reduce((a, e) => a + e.healthScore, 0) / state.events.length));

      animateCounter(document.getElementById('kpi-active-events'), state.events.length);
      document.getElementById('kpi-events-sub').textContent = `${(state.events.reduce((a, e) => a + e.attendance, 0) / 1000).toFixed(1)}k total attendees`;
      animateCounter(document.getElementById('kpi-incident-count'), activeInc.length);
      document.getElementById('kpi-incident-sub').textContent = `${resolvedCount} resolved today`;
      animateCounter(document.getElementById('kpi-critical-alerts'), critCount);
      animateCounter(document.getElementById('kpi-resource-avail'), resAvailPct);
      animateCounter(document.getElementById('kpi-staff-deployed'), deployedMembers);
      document.getElementById('kpi-staff-sub').textContent = `of ${totalMembers} field personnel`;
      animateCounter(document.getElementById('kpi-crowd-density'), avgCrowd);
      document.getElementById('kpi-crowd-sub').textContent = `Peak: ${peakZone.name} (${Math.round((peakZone.current / peakZone.capacity) * 100)}%)`;
      document.getElementById('kpi-weather-temp').innerHTML = `${state.weather.tempC}&deg;C`;
      document.getElementById('kpi-weather-sub').textContent = `${state.weather.condition} • Wind ${state.weather.windKmh} km/h`;
      animateCounter(document.getElementById('kpi-health-score'), healthScore);
      document.getElementById('kpi-health-sub').textContent = critCount > 1 ? 'Elevated Alert' : 'Nominal Ops';

      // Posture & Sidebar Badges
      document.getElementById('nav-badge-events').textContent = state.events.length;
      document.getElementById('nav-badge-incidents').textContent = activeInc.length;
      const unreadNotifs = state.notifications.filter((n) => !n.read).length;
      document.getElementById('nav-badge-notifs').textContent = unreadNotifs;
      document.getElementById('topbar-notif-badge').textContent = unreadNotifs;

      const postureBadge = document.getElementById('ops-posture-badge');
      if (critCount >= 2) {
        postureBadge.className = 'badge badge-danger';
        postureBadge.textContent = 'HIGH ALERT';
      } else if (critCount === 1) {
        postureBadge.className = 'badge badge-warning';
        postureBadge.textContent = 'ELEVATED';
      } else {
        postureBadge.className = 'badge badge-success';
        postureBadge.textContent = 'NOMINAL';
      }

      // Resource Utilization Meters
      const meterData = [
        { label: 'Medical Fleet & Triage', pct: 74, color: 'var(--danger)' },
        { label: 'Security & Crowd Units', pct: 86, color: 'var(--warning)' },
        { label: 'Fire & Hazmat Readiness', pct: 48, color: 'var(--accent)' },
        { label: 'Tech Grid & Comms Nodes', pct: 68, color: 'var(--info)' }
      ];
      document.getElementById('dashboard-resource-meters').innerHTML = meterData.map((m) => `
        <div class="meter-row">
          <div class="meter-row-top"><span>${m.label}</span><strong class="mono-xs">${m.pct}%</strong></div>
          <div class="meter-track"><div class="meter-fill" style="width:${m.pct}%;background:${m.color};"></div></div>
        </div>
      `).join('');

      // Radar Zone Legend
      document.getElementById('radar-zone-legend').innerHTML = state.zones.slice(0, 6).map((z) => {
        const pct = Math.round((z.current / z.capacity) * 100);
        const cls = pct >= 85 ? 'text-danger' : pct >= 72 ? 'text-warning' : 'text-accent';
        return `<div class="zone-pill"><span>${esc(z.name)}</span><strong class="mono-xs ${cls}">${pct}%</strong></div>`;
      }).join('');

      // Incident Heatmap (Dashboard & Incident Module)
      renderHeatmap('dashboard-incident-heatmap');

      // Event Status Overview
      document.getElementById('dashboard-event-overview').innerHTML = state.events.map((ev) => {
        const occ = Math.round((ev.attendance / ev.capacity) * 100);
        return `
          <div class="event-mini-item" data-jump-event="${ev.id}">
            <div class="event-mini-top">
              <span>${esc(ev.name)}</span>
              ${severityBadge(ev.risk)}
            </div>
            <div class="event-mini-meta">
              <span>${esc(ev.category)}</span>
              <span class="mono-xs">Health ${ev.healthScore}/100 &bull; ${occ}% Cap</span>
            </div>
          </div>
        `;
      }).join('');
      document.querySelectorAll('[data-jump-event]').forEach((el) => {
        el.addEventListener('click', () => {
          state.selectedEventId = el.dataset.jumpEvent;
          switchView('events');
        });
      });

      // Alert Timeline
      document.getElementById('dashboard-alert-timeline').innerHTML = state.notifications.slice(0, 6).map((n) => `
        <div class="timeline-item ${esc(n.type)}">
          <div class="timeline-item-head">
            <span>${esc(n.title)}</span>
            <span class="mono-xs muted">${new Date(n.time).toTimeString().slice(0, 5)}</span>
          </div>
          <div class="timeline-item-body">${esc(n.body)}</div>
        </div>
      `).join('');

      // Live Activity Feed
      document.getElementById('dashboard-activity-feed').innerHTML = state.activityFeed.slice(0, 10).map((a) => `
        <div class="activity-item">
          <span class="activity-time">${esc(a.time)}</span>
          <span>${esc(a.text)}</span>
        </div>
      `).join('');

      renderDashboardCharts();
    }

    function renderDashboardCharts() {
      if (state.activeView !== 'dashboard') return;
      const readiness = Math.max(70, Math.round(state.events.reduce((a, e) => a + e.healthScore, 0) / state.events.length));
      charts.drawGauge(document.getElementById('canvas-response-gauge'), 2.8, 5, '02:48', 'SLA < 04:00', '#64FFDA');
      charts.drawGauge(document.getElementById('canvas-readiness-gauge'), readiness, 100, `${readiness}%`, 'READINESS', readiness > 85 ? '#00E676' : '#FFA726');
      charts.drawCrowdRadar(document.getElementById('canvas-crowd-radar'), state.zones);
    }

    function renderHeatmap(containerId) {
      const box = document.getElementById(containerId);
      if (!box) return;
      const cats = ['Crowd', 'Medical', 'Security', 'Fire/Hazmat', 'Technical'];
      const shortCats = ['Crowd', 'Med', 'Sec', 'Fire', 'Tech'];
      let html = `<div class="hm-row"><div></div>${shortCats.map((c) => `<div class="hm-header-cell">${c}</div>`).join('')}</div>`;
      state.zones.slice(0, 6).forEach((z) => {
        html += `<div class="hm-row"><div class="hm-zone-label" title="${esc(z.name)}">${esc(z.name)}</div>`;
        cats.forEach((cat) => {
          const count = state.incidents.filter((i) => i.zone === z.name && i.category === cat && i.status !== 'Resolved').length;
          // Add base ambient sensor friction weight for realistic heatmap density
          const densityBonus = (z.current / z.capacity > 0.82 && cat === 'Crowd') ? 2 : 0;
          const lvl = Math.min(4, count + densityBonus);
          html += `<div class="hm-cell hm-lvl-${lvl}" title="${esc(z.name)} / ${cat}: ${count} active">${count}</div>`;
        });
        html += `</div>`;
      });
      box.innerHTML = html;
    }

    // ------------------------------------------------------------------
    // Module 2: Event Monitoring Center
    // ------------------------------------------------------------------
    function renderEventsView() {
      const catFilter = document.getElementById('filter-event-category').value;
      const riskFilter = document.getElementById('filter-event-risk').value;
      const filtered = state.events.filter((ev) =>
        (catFilter === 'all' || ev.category === catFilter) &&
        (riskFilter === 'all' || ev.risk === riskFilter)
      );

      document.getElementById('events-card-grid').innerHTML = filtered.map((ev) => {
        const occ = Math.round((ev.attendance / ev.capacity) * 100);
        const sel = ev.id === state.selectedEventId ? 'selected' : '';
        return `
          <article class="event-card glass-panel ${sel}" data-evt-id="${ev.id}">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span class="mono-xs text-accent">${esc(ev.id)}</span>
              ${severityBadge(ev.risk)}
            </div>
            <h4 style="font-size:0.95rem;">${esc(ev.name)}</h4>
            <div class="muted" style="font-size:0.75rem;">${esc(ev.category)} &bull; ${esc(ev.venue)}</div>
            <div class="meter-row" style="margin-top:4px;">
              <div class="meter-row-top"><span>Capacity (${ev.attendance.toLocaleString()} / ${ev.capacity.toLocaleString()})</span><strong class="mono-xs">${occ}%</strong></div>
              <div class="meter-track"><div class="meter-fill" style="width:${occ}%;background:${occ > 85 ? 'var(--danger)' : 'var(--accent)'};"></div></div>
            </div>
            <div style="display:flex;justify-content:space-between;font-size:0.74rem;margin-top:4px;">
              <span>Health: <strong class="text-success">${ev.healthScore}/100</strong></span>
              <span>Lead: ${esc(ev.commander)}</span>
            </div>
          </article>
        `;
      }).join('');

      document.querySelectorAll('[data-evt-id]').forEach((card) => {
        card.addEventListener('click', () => {
          state.selectedEventId = card.dataset.evtId;
          renderEventsView();
        });
      });

      const activeEv = state.events.find((e) => e.id === state.selectedEventId) || state.events[0];
      if (activeEv) {
        const evInc = state.incidents.filter((i) => i.eventId === activeEv.id && i.status !== 'Resolved').length;
        document.getElementById('selected-event-detail').innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <strong>${esc(activeEv.name)}</strong>
            ${statusBadge(activeEv.status)}
          </div>
          <p class="muted" style="margin-bottom:8px;">Commander: ${esc(activeEv.commander)} &bull; Active Incidents: <strong>${evInc}</strong></p>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${activeEv.zones.map((z) => `<span class="badge badge-info">${esc(z)}</span>`).join('')}
          </div>
        `;
      }
      charts.drawAttendanceBar(document.getElementById('canvas-event-attendance'), state.events);
    }

    document.getElementById('filter-event-category').addEventListener('change', renderEventsView);
    document.getElementById('filter-event-risk').addEventListener('change', renderEventsView);
    document.getElementById('btn-new-event').addEventListener('click', () => openModal('modal-new-event'));

    // ------------------------------------------------------------------
    // Module 3: Real-Time Incident Management
    // ------------------------------------------------------------------
    function renderIncidentsView() {
      const sevF = document.getElementById('filter-inc-severity').value;
      const stF = document.getElementById('filter-inc-status').value;
      const q = document.getElementById('filter-inc-search').value.trim().toLowerCase();

      const counts = {
        Critical: state.incidents.filter((i) => i.severity === 'Critical' && i.status !== 'Resolved').length,
        High: state.incidents.filter((i) => i.severity === 'High' && i.status !== 'Resolved').length,
        Medium: state.incidents.filter((i) => i.severity === 'Medium' && i.status !== 'Resolved').length,
        Escalated: state.incidents.filter((i) => i.escalated && i.status !== 'Resolved').length,
        Resolved: state.incidents.filter((i) => i.status === 'Resolved').length
      };
      document.getElementById('incident-severity-strip').innerHTML = Object.entries(counts).map(([k, v]) => `
        <div class="stat-mini-card glass-panel">
          <span class="muted" style="font-size:0.76rem;font-weight:600;">${k}</span>
          <strong class="mono-num" style="font-size:1.35rem;">${v}</strong>
        </div>
      `).join('');

      const list = state.incidents.filter((i) =>
        (sevF === 'all' || i.severity === sevF) &&
        (stF === 'all' || i.status === stF) &&
        (!q || i.id.toLowerCase().includes(q) || i.title.toLowerCase().includes(q) || i.zone.toLowerCase().includes(q))
      );

      document.getElementById('incidents-tbody').innerHTML = list.map((inc) => {
        const ev = state.events.find((e) => e.id === inc.eventId);
        return `
          <tr data-inc-row="${inc.id}">
            <td class="mono-xs text-accent"><strong>${esc(inc.id)}</strong></td>
            <td>
              <div style="font-weight:600;">${esc(inc.title)}</div>
              <div class="muted" style="font-size:0.71rem;">${esc(ev ? ev.name : inc.eventId)} &bull; ${esc(inc.category)}</div>
            </td>
            <td>${esc(inc.zone)}</td>
            <td>${severityBadge(inc.severity)}</td>
            <td>${statusBadge(inc.status)}</td>
            <td>${esc(inc.assignedTeam)}</td>
            <td class="mono-xs">${inc.status === 'Resolved' ? 'Closed' : formatDuration(Date.now() - inc.createdAt)}</td>
            <td><button class="btn btn-outline btn-xs">Manage</button></td>
          </tr>
        `;
      }).join('');

      document.querySelectorAll('[data-inc-row]').forEach((row) => {
        row.addEventListener('click', () => openIncidentDetail(row.dataset.incRow));
      });

      renderHeatmap('incidents-module-heatmap');
    }

    ['filter-inc-severity', 'filter-inc-status', 'filter-inc-search'].forEach((id) => {
      document.getElementById(id).addEventListener('input', renderIncidentsView);
    });

    function openNewIncidentModal() {
      const evSel = document.getElementById('inc-event');
      const zSel = document.getElementById('inc-zone');
      evSel.innerHTML = state.events.map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('');
      zSel.innerHTML = state.zones.map((z) => `<option value="${esc(z.name)}">${esc(z.name)}</option>`).join('');
      openModal('modal-new-incident');
    }

    function openIncidentDetail(incId) {
      const inc = state.incidents.find((i) => i.id === incId);
      if (!inc) return;
      document.getElementById('detail-inc-heading').textContent = `${inc.id} — ${inc.title}`;
      document.getElementById('detail-inc-meta').textContent = `${inc.zone} • ${inc.category} • Created ${new Date(inc.createdAt).toLocaleTimeString()}`;

      document.getElementById('detail-inc-body').innerHTML = `
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          ${severityBadge(inc.severity)} ${statusBadge(inc.status)}
          <span class="badge badge-info">Assigned: ${esc(inc.assignedTeam)}</span>
          ${inc.escalated ? '<span class="badge badge-danger">COMMANDER ESCALATED</span>' : ''}
        </div>
        <p style="margin-bottom:14px;">${esc(inc.description)}</p>

        <div class="form-row" style="margin-bottom:14px;">
          <div class="form-group">
            <label>Assign Response Unit</label>
            <div style="display:flex;gap:6px;">
              <select id="detail-assign-select" class="form-control" style="flex:1;">
                ${state.teams.map((t) => `<option value="${esc(t.name)}" ${inc.assignedTeam === t.name ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}
              </select>
              <button id="detail-assign-btn" class="btn btn-primary btn-sm">Assign</button>
            </div>
          </div>
          <div class="form-group">
            <label>Workflow Actions</label>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              <button id="detail-escalate-btn" class="btn btn-warning btn-sm" ${inc.status === 'Resolved' ? 'disabled' : ''}>Escalate</button>
              <button id="detail-resolve-btn" class="btn btn-primary btn-sm" ${inc.status === 'Resolved' ? 'disabled' : ''}>Mark Resolved</button>
            </div>
          </div>
        </div>

        <h4 style="margin-bottom:8px;">Incident Audit Timeline</h4>
        <div class="timeline-feed" style="max-height:200px;">
          ${inc.timeline.map((t) => `
            <div class="timeline-item">
              <div class="timeline-item-head"><span>${esc(t.note)}</span><span class="mono-xs muted">${new Date(t.time).toTimeString().slice(0, 8)}</span></div>
            </div>
          `).join('')}
        </div>
      `;

      document.getElementById('detail-assign-btn').addEventListener('click', () => {
        const teamName = document.getElementById('detail-assign-select').value;
        inc.assignedTeam = teamName;
        if (inc.status === 'Reported') inc.status = 'Dispatched';
        inc.timeline.push({ time: Date.now(), note: `Assigned to ${teamName} by ${state.activeRole}.` });
        sim.pushActivity(state, `${inc.id} assigned to ${teamName}.`);
        openIncidentDetail(inc.id);
        renderAll();
      });

      document.getElementById('detail-escalate-btn').addEventListener('click', () => {
        inc.escalated = true;
        inc.severity = 'Critical';
        inc.status = 'Escalated';
        inc.timeline.push({ time: Date.now(), note: `Escalated to CRITICAL / Incident Commander by ${state.activeRole}.` });
        sim.pushNotification(state, 'Escalation', `Manual Escalation: ${inc.id}`, inc.title, showToast);
        openIncidentDetail(inc.id);
        renderAll();
      });

      document.getElementById('detail-resolve-btn').addEventListener('click', () => {
        inc.status = 'Resolved';
        inc.timeline.push({ time: Date.now(), note: `Incident mitigated and closed by ${state.activeRole}.` });
        sim.pushActivity(state, `${inc.id} marked RESOLVED.`);
        showToast({ type: 'Info', title: `${inc.id} Resolved`, body: 'After-action timeline archived.' });
        closeAllModals();
        renderAll();
      });

      openModal('modal-incident-detail');
    }

    // ------------------------------------------------------------------
    // Module 4: Emergency Response Coordination
    // ------------------------------------------------------------------
    function renderEmergencyView() {
      document.getElementById('emergency-teams-grid').innerHTML = state.teams.map((t) => `
        <article class="team-card glass-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:0.92rem;">${esc(t.name)}</strong>
            ${statusBadge(t.status)}
          </div>
          <div class="muted" style="font-size:0.75rem;">${esc(t.wing)} &bull; Sector: ${esc(t.zone)}</div>
          <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-top:4px;">
            <span>Active: <strong>${t.activeMembers}/${t.members}</strong></span>
            <span class="mono-xs text-accent">ETA ${t.etaMin}m</span>
          </div>
        </article>
      `).join('');

      const activeInc = state.incidents.filter((i) => i.status !== 'Resolved');
      document.getElementById('dispatch-incident-select').innerHTML = activeInc.length
        ? activeInc.map((i) => `<option value="${i.id}">${esc(i.id)} — ${esc(i.title)} (${esc(i.zone)})</option>`).join('')
        : '<option value="">No active incidents</option>';
      document.getElementById('dispatch-team-select').innerHTML = state.teams.map((t) => `<option value="${t.id}">${esc(t.name)} (${esc(t.status)})</option>`).join('');
      document.getElementById('dispatch-vehicle-select').innerHTML = state.vehicles.map((v) => `<option value="${v.id}">${esc(v.name)} (${esc(v.status)})</option>`).join('');

      document.getElementById('active-dispatch-list').innerHTML = state.dispatches.map((d) => {
        const team = state.teams.find((t) => t.id === d.teamId);
        return `
          <div class="dispatch-item">
            <div>
              <div style="font-weight:700;font-size:0.84rem;">${esc(d.id)} &rarr; ${esc(d.incidentId)} <span class="badge badge-${d.status === 'On-Scene' ? 'success' : 'warning'}">${esc(d.status)}</span></div>
              <div class="muted" style="font-size:0.74rem;">${esc(team ? team.name : d.teamId)} &bull; ${esc(d.vehicleId)} &bull; ${esc(d.priority)}</div>
              <div style="font-size:0.73rem;margin-top:3px;">${esc(d.orders)}</div>
            </div>
            <div style="text-align:right;flex-shrink:0;">
              <div class="mono-num text-accent" style="font-size:1.05rem;font-weight:700;">${formatDuration(Date.now() - d.startedAt)}</div>
              <div class="mono-xs muted">${d.etaSec > 0 ? 'ETA ' + d.etaSec + 's' : 'ON SCENE'}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    document.getElementById('emergency-dispatch-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const incId = document.getElementById('dispatch-incident-select').value;
      const teamId = document.getElementById('dispatch-team-select').value;
      const vehId = document.getElementById('dispatch-vehicle-select').value;
      const priority = document.getElementById('dispatch-priority-select').value;
      const orders = document.getElementById('dispatch-orders').value.trim() || 'Proceed to sector staging point immediately.';
      if (!incId) return;

      const team = state.teams.find((t) => t.id === teamId);
      const inc = state.incidents.find((i) => i.id === incId);
      const veh = state.vehicles.find((v) => v.id === vehId);

      const dsp = {
        id: 'DSP-' + (904 + state.dispatches.length),
        incidentId: incId,
        teamId,
        vehicleId: vehId,
        priority,
        status: 'En Route',
        startedAt: Date.now(),
        etaSec: 45,
        orders
      };
      state.dispatches.unshift(dsp);
      if (team) team.status = 'Engaged';
      if (veh) { veh.status = 'Deployed'; if (inc) veh.zone = inc.zone; }
      if (inc) {
        inc.status = 'Dispatched';
        inc.assignedTeam = team ? team.name : teamId;
        inc.timeline.push({ time: Date.now(), note: `${dsp.id} dispatched: ${inc.assignedTeam} + ${vehId} (${priority}).` });
      }
      sim.pushActivity(state, `${dsp.id}: Dispatched ${team ? team.name : teamId} to ${incId}.`);
      showToast({ type: 'Info', title: `Dispatch Executed: ${dsp.id}`, body: `${team ? team.name : teamId} en route to ${inc ? inc.zone : incId}.` });
      document.getElementById('dispatch-orders').value = '';
      renderAll();
    });

    // ------------------------------------------------------------------
    // Module 5: Crowd Management System
    // ------------------------------------------------------------------
    function renderCrowdView() {
      const totalCur = state.zones.reduce((a, z) => a + z.current, 0);
      const totalCap = state.zones.reduce((a, z) => a + z.capacity, 0);
      const totalIn = state.zones.reduce((a, z) => a + z.entryRate, 0);
      const totalOut = state.zones.reduce((a, z) => a + z.exitRate, 0);
      const congested = state.zones.filter((z) => (z.current / z.capacity) >= 0.8).length;

      document.getElementById('crowd-summary-bar').innerHTML = `
        <div><span class="muted">Total On-Site Headcount</span><div class="kpi-value" style="font-size:1.35rem;">${totalCur.toLocaleString()}</div></div>
        <div><span class="muted">Overall Campus Occupancy</span><div class="kpi-value text-accent" style="font-size:1.35rem;">${Math.round((totalCur / totalCap) * 100)}%</div></div>
        <div><span class="muted">Net Entry / Exit Flow</span><div class="kpi-value mono-num" style="font-size:1.35rem;">+${totalIn} / -${totalOut} <small>pax/m</small></div></div>
        <div><span class="muted">Congestion Alerts</span><div class="kpi-value ${congested ? 'text-warning' : 'text-success'}" style="font-size:1.35rem;">${congested} Zones</div></div>
      `;

      document.getElementById('crowd-zones-list').innerHTML = state.zones.map((z) => {
        const pct = Math.round((z.current / z.capacity) * 100);
        const col = pct >= 85 ? 'var(--danger)' : pct >= 72 ? 'var(--warning)' : 'var(--accent)';
        return `
          <div class="crowd-zone-card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong>${esc(z.name)}</strong>
              <div style="display:flex;gap:6px;align-items:center;">
                <span class="mono-xs muted">IN ${z.entryRate}/m &bull; OUT ${z.exitRate}/m</span>
                <span class="badge badge-${pct >= 85 ? 'danger' : pct >= 72 ? 'warning' : 'success'}">${pct}%</span>
              </div>
            </div>
            <div class="meter-track"><div class="meter-fill" style="width:${pct}%;background:${col};"></div></div>
            <div style="display:flex;justify-content:space-between;font-size:0.72rem;color:var(--text-muted);margin-top:4px;">
              <span>${z.current.toLocaleString()} / ${z.capacity.toLocaleString()}</span>
              <span>Evac Clearance: ${z.evacClearance}%</span>
            </div>
          </div>
        `;
      }).join('');

      const avgClear = Math.round(state.zones.reduce((a, z) => a + z.evacClearance, 0) / state.zones.length);
      document.getElementById('evac-readiness-box').innerHTML = `
        <div class="ai-score-tile"><span class="muted">Egress Route Clearance</span><div class="kpi-value text-success" style="font-size:1.35rem;">${avgClear}%</div></div>
        <div class="ai-score-tile"><span class="muted">Est. Full Evacuation</span><div class="kpi-value mono-num" style="font-size:1.35rem;">11m 40s</div></div>
        <div class="ai-score-tile"><span class="muted">Muster Zone Capacity</span><div class="kpi-value text-accent" style="font-size:1.35rem;">118%</div></div>
        <div class="ai-score-tile"><span class="muted">Gate Diversion Status</span><div class="kpi-value text-info" style="font-size:1.1rem;">ARMED</div></div>
      `;

      charts.drawCrowdFlow(document.getElementById('canvas-crowd-flow'), state.crowdFlowHistory);
    }

    document.getElementById('btn-evacuation-drill').addEventListener('click', () => {
      state.zones.forEach((z) => { z.evacClearance = Math.min(100, z.evacClearance + 2); z.exitRate += 85; });
      sim.pushActivity(state, 'Evacuation Readiness Drill verified across all 3 Muster Zones.');
      showToast({ type: 'Warning', title: 'Evacuation Readiness Simulated', body: 'All egress gates verified clear; muster capacities nominal.' });
      renderCrowdView();
    });

    // ------------------------------------------------------------------
    // Module 6: Communication Hub
    // ------------------------------------------------------------------
    function renderCommsView() {
      document.getElementById('comms-channel-list').innerHTML = state.channels.map((ch) => `
        <button class="channel-btn ${ch.id === state.selectedChannelId ? 'active' : ''}" data-ch-id="${ch.id}">
          <div>
            <div style="font-weight:600;font-size:0.83rem;"># ${esc(ch.name)}</div>
            <div class="muted" style="font-size:0.7rem;">${esc(ch.desc)}</div>
          </div>
          ${ch.unread ? `<span class="nav-pill warning">${ch.unread}</span>` : ''}
        </button>
      `).join('');

      document.querySelectorAll('[data-ch-id]').forEach((b) => {
        b.addEventListener('click', () => {
          state.selectedChannelId = b.dataset.chId;
          const ch = state.channels.find((c) => c.id === state.selectedChannelId);
          if (ch) ch.unread = 0;
          renderCommsView();
        });
      });

      const activeCh = state.channels.find((c) => c.id === state.selectedChannelId) || state.channels[0];
      document.getElementById('comms-active-channel-title').textContent = `${activeCh.name}`;
      document.getElementById('comms-active-channel-sub').textContent = activeCh.desc;

      const msgs = state.messages[activeCh.id] || [];
      const feed = document.getElementById('comms-message-feed');
      feed.innerHTML = msgs.map((m) => `
        <div class="comms-msg ${m.self ? 'self' : ''}">
          <div class="comms-msg-head">
            <strong>${esc(m.sender)}</strong>
            <span class="muted">${esc(m.role)}</span>
            <span class="mono-xs muted" style="margin-left:auto;">${esc(m.time)}</span>
            ${severityBadge(m.tag === 'CRITICAL' ? 'Critical' : m.tag === 'WARNING' ? 'High' : 'Low')}
          </div>
          <div>${esc(m.text)}</div>
        </div>
      `).join('');
      feed.scrollTop = feed.scrollHeight;

      document.getElementById('pa-log-list').innerHTML = state.publicAnnouncements.map((p) => `
        <div style="padding:6px;border-radius:6px;border:1px solid var(--glass-border);">
          <strong class="mono-xs text-accent">[${esc(p.time)}] ${esc(p.target)}</strong>
          <div>${esc(p.text)}</div>
        </div>
      `).join('');
    }

    document.getElementById('comms-send-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = document.getElementById('comms-message-input');
      const tag = document.getElementById('comms-priority-tag').value;
      const text = input.value.trim();
      if (!text) return;
      const chId = state.selectedChannelId;
      state.messages[chId] = state.messages[chId] || [];
      state.messages[chId].push({
        sender: state.activeRole,
        role: 'EOC Operator',
        time: new Date().toTimeString().slice(0, 5),
        tag,
        text,
        self: true
      });
      input.value = '';
      renderCommsView();

      // Simulated field acknowledgment after 1.2s
      setTimeout(() => {
        state.messages[chId].push({
          sender: 'Field Relay Unit',
          role: 'Tactical Net',
          time: new Date().toTimeString().slice(0, 5),
          tag: 'INFO',
          text: `Copy ${state.activeRole}. Directive acknowledged and logged by sector leads.`
        });
        if (state.activeView === 'comms') renderCommsView();
      }, 1200);
    });

    document.getElementById('public-announcement-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const target = document.getElementById('pa-target').value;
      const msgEl = document.getElementById('pa-message');
      const text = msgEl.value.trim();
      if (!text) return;
      state.publicAnnouncements.unshift({ time: new Date().toTimeString().slice(0, 5), target, text });
      msgEl.value = '';
      sim.pushActivity(state, `Public Advisory issued to ${target}.`);
      showToast({ type: 'Info', title: 'Public Advisory Broadcast', body: text });
      renderCommsView();
    });

    // ------------------------------------------------------------------
    // Module 7: Resource Management
    // ------------------------------------------------------------------
    function renderResourcesView() {
      document.getElementById('vehicles-tbody').innerHTML = state.vehicles.map((v) => `
        <tr>
          <td class="mono-xs text-accent"><strong>${esc(v.id)}</strong></td>
          <td>${esc(v.name)} <div class="muted" style="font-size:0.7rem;">${esc(v.type)}</div></td>
          <td>${esc(v.zone)}</td>
          <td class="mono-xs">${v.fuel}%</td>
          <td>${statusBadge(v.status)}</td>
          <td><button class="btn btn-outline btn-xs" data-toggle-veh="${v.id}">${v.status === 'Standby' ? 'Deploy' : 'Recall'}</button></td>
        </tr>
      `).join('');

      document.querySelectorAll('[data-toggle-veh]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const v = state.vehicles.find((x) => x.id === btn.dataset.toggleVeh);
          if (!v) return;
          v.status = v.status === 'Standby' ? 'Deployed' : 'Standby';
          sim.pushActivity(state, `Fleet ${v.id} (${v.name}) status changed to ${v.status}.`);
          renderResourcesView();
        });
      });

      document.getElementById('equipment-inventory-grid').innerHTML = state.equipment.map((eq) => {
        const pct = Math.round((eq.available / eq.total) * 100);
        return `
          <div class="inventory-card">
            <div style="font-weight:600;font-size:0.82rem;margin-bottom:4px;">${esc(eq.name)}</div>
            <div style="display:flex;justify-content:space-between;font-size:0.78rem;margin-bottom:5px;">
              <span class="mono-num"><strong>${eq.available}</strong> / ${eq.total} ${esc(eq.unit)}</span>
              <span class="text-accent mono-xs">${pct}%</span>
            </div>
            <div class="meter-track"><div class="meter-fill" style="width:${pct}%;background:var(--accent);"></div></div>
            <div style="margin-top:8px;display:flex;gap:6px;">
              <button class="btn btn-outline btn-xs" data-alloc-eq="${eq.id}">Allocate -1</button>
              <button class="btn btn-outline btn-xs" data-restock-eq="${eq.id}">Return +1</button>
            </div>
          </div>
        `;
      }).join('');

      document.querySelectorAll('[data-alloc-eq]').forEach((b) => b.addEventListener('click', () => {
        const eq = state.equipment.find((x) => x.id === b.dataset.allocEq);
        if (eq && eq.available > 0) { eq.available -= 1; renderResourcesView(); }
      }));
      document.querySelectorAll('[data-restock-eq]').forEach((b) => b.addEventListener('click', () => {
        const eq = state.equipment.find((x) => x.id === b.dataset.restockEq);
        if (eq && eq.available < eq.total) { eq.available += 1; renderResourcesView(); }
      }));

      document.getElementById('personnel-roster-grid').innerHTML = state.personnel.map((p) => `
        <div class="inventory-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong>${esc(p.name)}</strong>
            ${statusBadge(p.status === 'Active' ? 'Ready' : p.status)}
          </div>
          <div class="text-accent" style="font-size:0.75rem;margin:2px 0;">${esc(p.role)}</div>
          <div class="muted" style="font-size:0.73rem;">${esc(p.wing)} &bull; ${esc(p.zone)}</div>
        </div>
      `).join('');
    }

    // ------------------------------------------------------------------
    // Module 8: GIS & Smart Map
    // ------------------------------------------------------------------
    function getMapLayers() {
      return {
        incidents: document.getElementById('layer-incidents').checked,
        teams: document.getElementById('layer-teams').checked,
        routes: document.getElementById('layer-routes').checked,
        restricted: document.getElementById('layer-restricted').checked,
        evac: document.getElementById('layer-evac').checked
      };
    }

    function renderMapView() {
      map.renderMap(state, getMapLayers(), (selection) => {
        const box = document.getElementById('map-inspector-body');
        if (selection.kind === 'zone') {
          const z = selection.data;
          const occ = Math.round((z.current / z.capacity) * 100);
          box.innerHTML = `
            <h4>${esc(z.name)}</h4>
            <p class="muted">Zone ID: ${esc(z.id)} ${z.restricted ? '• RESTRICTED PERIMETER' : ''}</p>
            <div style="margin:10px 0;">Occupancy: <strong>${z.current.toLocaleString()} / ${z.capacity.toLocaleString()} (${occ}%)</strong></div>
            <div>Flow: IN ${z.entryRate}/min &bull; OUT ${z.exitRate}/min</div>
            <div>Evac Clearance: <strong>${z.evacClearance}%</strong></div>
          `;
        } else if (selection.kind === 'incident') {
          const inc = selection.data;
          box.innerHTML = `
            <div style="display:flex;justify-content:space-between;"><strong>${esc(inc.id)}</strong>${severityBadge(inc.severity)}</div>
            <h4 style="margin:6px 0;">${esc(inc.title)}</h4>
            <p class="muted">${esc(inc.description)}</p>
            <button class="btn btn-primary btn-sm" style="margin-top:10px;" id="map-open-inc-btn">Open Incident Controls</button>
          `;
          document.getElementById('map-open-inc-btn').addEventListener('click', () => openIncidentDetail(inc.id));
        } else if (selection.kind === 'team') {
          const t = selection.data;
          box.innerHTML = `
            <h4>${esc(t.name)}</h4>
            <p class="muted">${esc(t.wing)}</p>
            <div style="margin-top:8px;">Status: ${statusBadge(t.status)}</div>
            <div style="margin-top:6px;">Active Strength: <strong>${t.activeMembers}/${t.members}</strong></div>
            <div>Current Sector: ${esc(t.zone)}</div>
          `;
        } else if (selection.kind === 'evac') {
          box.innerHTML = `<h4>${esc(selection.data.name)}</h4><p class="muted">Designated emergency assembly &amp; triage staging zone. Ready for egress routing.</p>`;
        }
      });
    }

    ['layer-incidents', 'layer-teams', 'layer-routes', 'layer-restricted', 'layer-evac'].forEach((id) => {
      document.getElementById(id).addEventListener('change', renderMapView);
    });
    map.initPanZoom(renderMapView);

    // ------------------------------------------------------------------
    // Module 9: AI Risk Intelligence Center
    // ------------------------------------------------------------------
    function renderAIRiskView() {
      const peakOcc = Math.max(...state.zones.map((z) => Math.round((z.current / z.capacity) * 100)));
      const critCount = state.incidents.filter((i) => i.status !== 'Resolved' && i.severity === 'Critical').length;
      const crowdRisk = Math.min(96, Math.round(peakOcc * 0.85 + critCount * 6));
      const medicalRisk = Math.min(92, Math.round(32 + (state.weather.tempC - 20) * 3 + state.incidents.filter((i) => i.category === 'Medical').length * 12));
      const fireRisk = Math.min(88, 24 + state.incidents.filter((i) => i.category === 'Fire/Hazmat' && i.status !== 'Resolved').length * 28);
      const secRisk = Math.min(90, 28 + state.incidents.filter((i) => i.category === 'Security' && i.status !== 'Resolved').length * 22);
      const overallRisk = Math.round((crowdRisk + medicalRisk + fireRisk + secRisk) / 4);

      const scores = [
        { label: 'Composite Threat Index', val: overallRisk },
        { label: 'Crowd Surge Probability', val: crowdRisk },
        { label: 'Medical / Heat Stress', val: medicalRisk },
        { label: 'Fire / Electrical Anomaly', val: fireRisk },
        { label: 'Security Perimeter Risk', val: secRisk }
      ];

      document.getElementById('ai-risk-scores-grid').innerHTML = scores.map((s) => `
        <div class="ai-score-tile">
          <div class="muted" style="font-size:0.74rem;">${s.label}</div>
          <div class="kpi-value ${s.val >= 75 ? 'text-danger' : s.val >= 55 ? 'text-warning' : 'text-accent'}" style="font-size:1.45rem;margin-top:4px;">${s.val}%</div>
        </div>
      `).join('');

      document.getElementById('ai-threats-list').innerHTML = state.aiThreats.map((t) => `
        <div class="timeline-item ${esc(t.severity)}">
          <div class="timeline-item-head">
            <span>${esc(t.title)}</span>
            <span class="badge badge-${t.severity === 'Critical' ? 'danger' : 'warning'}">${t.confidence}% CONF</span>
          </div>
          <div class="timeline-item-body"><strong>${esc(t.zone)}:</strong> ${esc(t.detail)}</div>
        </div>
      `).join('');

      document.getElementById('ai-recommendations-list').innerHTML = state.aiRecommendations.map((r) => `
        <div class="ai-rec-card">
          <div>
            <div style="font-weight:600;font-size:0.81rem;">${esc(r.text)}</div>
            <div class="text-accent" style="font-size:0.73rem;">Projected Impact: ${esc(r.impact)}</div>
          </div>
          <button class="btn ${r.applied ? 'btn-outline' : 'btn-primary'} btn-xs" data-apply-rec="${r.id}" ${r.applied ? 'disabled' : ''}>
            ${r.applied ? 'Applied' : 'Apply Mitigation'}
          </button>
        </div>
      `).join('');

      document.querySelectorAll('[data-apply-rec]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const rec = state.aiRecommendations.find((x) => x.id === btn.dataset.applyRec);
          if (!rec || rec.applied) return;
          rec.applied = true;
          const zone = state.zones.find((z) => z.name === rec.targetZone);
          if (zone) {
            zone.current = Math.max(1000, Math.round(zone.current * 0.88));
            zone.evacClearance = Math.min(100, zone.evacClearance + 4);
          }
          sim.pushActivity(state, `AI Mitigation applied: ${rec.text}`);
          showToast({ type: 'Info', title: 'AI Mitigation Executed', body: rec.impact });
          renderAll();
        });
      });

      charts.drawAIForecast(document.getElementById('canvas-ai-forecast'), overallRisk);
    }

    // ------------------------------------------------------------------
    // Module 10: Analytics & Reporting + Real Downloads
    // ------------------------------------------------------------------
    function renderAnalyticsView() {
      const resolved = state.incidents.filter((i) => i.status === 'Resolved').length;
      const total = state.incidents.length;
      const esi = (89 + (resolved / Math.max(1, total)) * 8).toFixed(1);
      document.getElementById('analytics-esi-score').textContent = esi;

      const benchmarks = [
        { label: 'Total Incidents Logged', val: total },
        { label: 'Resolution Completion Rate', val: `${Math.round((resolved / Math.max(1, total)) * 100)}%` },
        { label: 'Mean Dispatch Time', val: '02m 48s' },
        { label: 'Resource Efficiency Index', val: '91.8%' },
        { label: 'Event Success Index (ESI)', val: `${esi} / 100` }
      ];
      document.getElementById('analytics-kpi-benchmarks').innerHTML = benchmarks.map((b) => `
        <div class="ai-score-tile">
          <div class="muted" style="font-size:0.75rem;">${b.label}</div>
          <div class="kpi-value text-accent" style="font-size:1.35rem;margin-top:4px;">${b.val}</div>
        </div>
      `).join('');

      charts.drawAnalyticsCharts(
        document.getElementById('canvas-analytics-incidents'),
        document.getElementById('canvas-analytics-response'),
        state
      );
    }

    function downloadFile(filename, content, mime) {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    document.getElementById('btn-export-csv').addEventListener('click', () => {
      const rows = [['ID', 'Title', 'Zone', 'Category', 'Severity', 'Status', 'AssignedTeam', 'CreatedAt']];
      state.incidents.forEach((i) => rows.push([i.id, `"${i.title.replace(/"/g, '""')}"`, i.zone, i.category, i.severity, i.status, i.assignedTeam, new Date(i.createdAt).toISOString()]));
      downloadFile('ieom-incidents-report.csv', rows.map((r) => r.join(',')).join('\n'), 'text/csv');
      showToast({ type: 'Info', title: 'CSV Exported', body: 'ieom-incidents-report.csv downloaded.' });
    });

    document.getElementById('btn-export-json').addEventListener('click', () => {
      const payload = { exportedAt: new Date().toISOString(), weather: state.weather, events: state.events, zones: state.zones, incidents: state.incidents, dispatches: state.dispatches };
      downloadFile('ieom-telemetry-snapshot.json', JSON.stringify(payload, null, 2), 'application/json');
      showToast({ type: 'Info', title: 'Telemetry JSON Exported', body: 'ieom-telemetry-snapshot.json downloaded.' });
    });

    document.getElementById('btn-export-report').addEventListener('click', () => {
      const reportHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>IEOM Situation Report</title><style>body{font-family:Segoe UI,sans-serif;padding:32px;color:#0A192F}h1{border-bottom:2px solid #0A192F;padding-bottom:8px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:13px}th{background:#f1f5f9}</style></head><body><h1>IEOM Executive Situation Report</h1><p>Generated: ${new Date().toLocaleString()} | Operator: ${esc(state.activeRole)}</p><h2>Monitored Events (${state.events.length})</h2><table><tr><th>ID</th><th>Event</th><th>Attendance</th><th>Risk</th><th>Health</th></tr>${state.events.map((e) => `<tr><td>${e.id}</td><td>${esc(e.name)}</td><td>${e.attendance.toLocaleString()}/${e.capacity.toLocaleString()}</td><td>${e.risk}</td><td>${e.healthScore}/100</td></tr>`).join('')}</table><h2>Incident Log (${state.incidents.length})</h2><table><tr><th>ID</th><th>Title</th><th>Zone</th><th>Severity</th><th>Status</th><th>Unit</th></tr>${state.incidents.map((i) => `<tr><td>${i.id}</td><td>${esc(i.title)}</td><td>${esc(i.zone)}</td><td>${i.severity}</td><td>${i.status}</td><td>${esc(i.assignedTeam)}</td></tr>`).join('')}</table></body></html>`;
      downloadFile('ieom-situation-report.html', reportHtml, 'text/html');
      showToast({ type: 'Info', title: 'Situation Report Ready', body: 'ieom-situation-report.html downloaded.' });
    });

    // ------------------------------------------------------------------
    // Module 11: Smart Notification Center & Drawer
    // ------------------------------------------------------------------
    function acknowledgeAllNotifications() {
      state.notifications.forEach((n) => { n.read = true; });
      renderAll();
    }

    function renderNotificationsView() {
      const list = state.notifications.filter((n) => state.notifFilter === 'all' || n.type === state.notifFilter);
      document.getElementById('notifications-full-list').innerHTML = list.map((n) => `
        <div class="notif-row ${n.read ? '' : 'unread'}">
          <div>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:3px;">
              ${severityBadge(n.type === 'Emergency' || n.type === 'Critical' ? 'Critical' : n.type === 'Info' ? 'Low' : 'High')}
              <strong>${esc(n.title)}</strong>
              <span class="mono-xs muted">${new Date(n.time).toLocaleTimeString()}</span>
            </div>
            <div class="muted" style="font-size:0.78rem;">${esc(n.body)}</div>
          </div>
          ${n.read ? '<span class="muted" style="font-size:0.74rem;">Ack</span>' : `<button class="btn btn-outline btn-xs" data-ack-notif="${n.id}">Acknowledge</button>`}
        </div>
      `).join('');

      document.querySelectorAll('[data-ack-notif]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = state.notifications.find((n) => n.id === b.dataset.ackNotif);
          if (item) item.read = true;
          renderAll();
        });
      });
    }

    function renderNotificationDrawer() {
      document.getElementById('drawer-notif-list').innerHTML = state.notifications.slice(0, 15).map((n) => `
        <div class="timeline-item ${esc(n.type)}">
          <div class="timeline-item-head">
            <span>${esc(n.title)}</span>
            <span class="mono-xs muted">${new Date(n.time).toTimeString().slice(0, 5)}</span>
          </div>
          <div class="timeline-item-body">${esc(n.body)}</div>
        </div>
      `).join('');
    }

    document.querySelectorAll('[data-notif-filter]').forEach((tab) => {
      tab.addEventListener('click', () => {
        state.notifFilter = tab.dataset.notifFilter;
        document.querySelectorAll('[data-notif-filter]').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        renderNotificationsView();
      });
    });
    document.getElementById('btn-ack-all-notifs').addEventListener('click', acknowledgeAllNotifications);

    // ------------------------------------------------------------------
    // Module 12: User & Role Management
    // ------------------------------------------------------------------
    function renderUsersView() {
      document.getElementById('users-tbody').innerHTML = state.users.map((u) => `
        <tr>
          <td><strong>${esc(u.name)}</strong><div class="mono-xs muted">${esc(u.id)}</div></td>
          <td><span class="badge badge-accent">${esc(u.role)}</span></td>
          <td>${esc(u.dept)}</td>
          <td>${statusBadge(u.status === 'Online' ? 'Ready' : 'Engaged')}</td>
          <td><button class="btn btn-outline btn-xs" data-assume-role="${esc(u.role)}">Assume Role</button></td>
        </tr>
      `).join('');

      document.querySelectorAll('[data-assume-role]').forEach((b) => {
        b.addEventListener('click', () => setActiveRole(b.dataset.assumeRole));
      });

      const roles = Object.keys(ROLE_PERMISSIONS);
      const perms = Object.keys(ROLE_PERMISSIONS[roles[0]]);
      document.getElementById('rbac-matrix-container').innerHTML = `
        <table class="eoc-table">
          <thead><tr><th>Capability</th>${roles.map((r) => `<th>${esc(r.split(' ')[0])}</th>`).join('')}</tr></thead>
          <tbody>
            ${perms.map((p) => `
              <tr>
                <td><strong>${esc(p)}</strong></td>
                ${roles.map((r) => `<td>${ROLE_PERMISSIONS[r][p] ? '<span class="text-success">&#10004;</span>' : '<span class="muted">&mdash;</span>'}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      `;
    }
    document.getElementById('btn-add-user').addEventListener('click', () => openModal('modal-new-user'));

    // ------------------------------------------------------------------
    // Modal Form Submissions
    // ------------------------------------------------------------------
    document.getElementById('form-new-incident').addEventListener('submit', (e) => {
      e.preventDefault();
      const inc = {
        id: 'INC-' + (2050 + state.incidents.length),
        title: document.getElementById('inc-title').value.trim(),
        eventId: document.getElementById('inc-event').value,
        zone: document.getElementById('inc-zone').value,
        category: document.getElementById('inc-category').value,
        severity: document.getElementById('inc-severity').value,
        status: 'Reported',
        assignedTeam: 'Unassigned',
        createdAt: Date.now(),
        escalated: document.getElementById('inc-severity').value === 'Critical',
        description: document.getElementById('inc-desc').value.trim() || 'Logged directly by EOC operator.',
        timeline: [{ time: Date.now(), note: `Incident logged by ${state.activeRole}.` }]
      };
      state.incidents.unshift(inc);
      sim.pushActivity(state, `${inc.id} [${inc.severity}] logged at ${inc.zone}.`);
      sim.pushNotification(state, inc.severity === 'Critical' ? 'Critical' : 'Warning', `New Incident: ${inc.id}`, inc.title, showToast);
      e.target.reset();
      closeAllModals();
      renderAll();
    });

    document.getElementById('form-new-event').addEventListener('submit', (e) => {
      e.preventDefault();
      const ev = {
        id: 'EVT-' + (101 + state.events.length),
        name: document.getElementById('evt-name').value.trim(),
        category: document.getElementById('evt-category').value,
        venue: document.getElementById('evt-venue').value.trim(),
        status: 'Live',
        risk: document.getElementById('evt-risk').value,
        healthScore: 95,
        attendance: Math.round(Number(document.getElementById('evt-capacity').value) * 0.45),
        capacity: Number(document.getElementById('evt-capacity').value),
        commander: state.activeRole,
        zones: ['Main Arena', 'North Gate']
      };
      state.events.unshift(ev);
      state.selectedEventId = ev.id;
      sim.pushActivity(state, `Activated telemetry monitoring for ${ev.name}.`);
      showToast({ type: 'Info', title: 'Event Registered', body: `${ev.name} is now live.` });
      e.target.reset();
      closeAllModals();
      renderAll();
    });

    document.getElementById('form-broadcast').addEventListener('submit', (e) => {
      e.preventDefault();
      const level = document.getElementById('bc-level').value;
      const msg = document.getElementById('bc-message').value.trim();
      document.getElementById('emergency-banner-tag').textContent = level;
      document.getElementById('emergency-banner-text').textContent = msg;
      document.getElementById('emergency-banner').classList.remove('hidden');
      sim.pushNotification(state, 'Emergency', level, msg, showToast);
      sim.pushActivity(state, `EMERGENCY BROADCAST [${level}]: ${msg}`);
      e.target.reset();
      closeAllModals();
      renderAll();
    });

    document.getElementById('form-new-user').addEventListener('submit', (e) => {
      e.preventDefault();
      state.users.push({
        id: 'USR-0' + (state.users.length + 1),
        name: document.getElementById('usr-name').value.trim(),
        role: document.getElementById('usr-role').value,
        dept: document.getElementById('usr-dept').value.trim(),
        status: 'Online'
      });
      showToast({ type: 'Info', title: 'Operator Provisioned', body: 'RBAC credentials activated.' });
      e.target.reset();
      closeAllModals();
      renderUsersView();
    });

    // ------------------------------------------------------------------
    // Master Render & Real-Time Loop (1s Clock + 5s Telemetry Cycle)
    // ------------------------------------------------------------------
    function renderActiveViewCharts() {
      if (state.activeView === 'dashboard') renderDashboardCharts();
      else if (state.activeView === 'events') charts.drawAttendanceBar(document.getElementById('canvas-event-attendance'), state.events);
      else if (state.activeView === 'crowd') charts.drawCrowdFlow(document.getElementById('canvas-crowd-flow'), state.crowdFlowHistory);
      else if (state.activeView === 'ai-risk') renderAIRiskView();
      else if (state.activeView === 'analytics') renderAnalyticsView();
    }

    function renderAll() {
      renderDashboard();
      if (state.activeView === 'events') renderEventsView();
      if (state.activeView === 'incidents') renderIncidentsView();
      if (state.activeView === 'emergency') renderEmergencyView();
      if (state.activeView === 'crowd') renderCrowdView();
      if (state.activeView === 'comms') renderCommsView();
      if (state.activeView === 'resources') renderResourcesView();
      if (state.activeView === 'map') renderMapView();
      if (state.activeView === 'ai-risk') renderAIRiskView();
      if (state.activeView === 'analytics') renderAnalyticsView();
      if (state.activeView === 'notifications') renderNotificationsView();
      if (state.activeView === 'users') renderUsersView();
      if (notifDrawer.classList.contains('open')) renderNotificationDrawer();
    }

    // 1-Second Live Clock, Uptime & 5-Second Simulation Heartbeat
    function tickSecond() {
      const nowDate = new Date();
      document.getElementById('live-clock').textContent = nowDate.toTimeString().slice(0, 8) + ' LOCAL';
      const upSec = Math.floor((Date.now() - state.bootTime) / 1000);
      const uh = String(Math.floor(upSec / 3600)).padStart(2, '0');
      const um = String(Math.floor((upSec % 3600) / 60)).padStart(2, '0');
      const us = String(upSec % 60).padStart(2, '0');
      document.getElementById('sidebar-uptime').textContent = `UP ${uh}:${um}:${us}`;

      if (state.simRunning) {
        state.simCountdown -= 1;
        if (state.simCountdown <= 0) {
          state.simCountdown = 5;
          sim.runFiveSecondCycle(state, showToast);
          renderAll();
        }
        document.getElementById('sim-countdown').textContent = `${state.simCountdown}s`;
      }
    }

    // Boot Sequence
    applyTheme(state.theme);
    setActiveRole(state.activeRole);
    renderAll();
    tickSecond();
    setInterval(tickSecond, 1000);
    window.addEventListener('resize', renderActiveViewCharts);
  });
})(window);

