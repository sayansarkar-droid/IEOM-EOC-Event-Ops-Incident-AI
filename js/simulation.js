/**
 * IEOM // Real-Time Simulation & Escalation Engine
 * Executes 1s live timers and 5s telemetry synchronization cycles.
 */
(function (global) {
  'use strict';

  const INCIDENT_TEMPLATES = [
    { title: 'Gate Scanner Network Latency Spike', category: 'Technical', severity: 'Medium', zone: 'Transit Hub', desc: 'RFID turnstile auth packets delayed by 1.8s; failover node syncing.' },
    { title: 'Minor Spectator Medical Aid Request', category: 'Medical', severity: 'High', zone: 'Main Arena', desc: 'Ankle sprain & dizziness reported at Lower Bowl Gate 3.' },
    { title: 'Unattended Baggage Alert Near Concourse', category: 'Security', severity: 'Critical', zone: 'VIP Concourse', desc: 'AI CCTV flagged stationary bag for >180s. K9 unit sweep required.' },
    { title: 'Overheated Catering Circuit Breaker', category: 'Fire/Hazmat', severity: 'High', zone: 'Food & Plaza', desc: 'Smoke detector pre-alarm triggered at Pavilion Booth 7.' },
    { title: 'Pedestrian Bottleneck on Skybridge', category: 'Crowd', severity: 'High', zone: 'North Gate', desc: 'Bi-directional foot traffic stalled; steward flow split advised.' }
  ];

  let nextIncNum = 2042;
  let nextNotifNum = 100;

  function formatTimeShort(ts) {
    const d = new Date(ts);
    return d.toTimeString().slice(0, 8);
  }

  function pushActivity(state, text) {
    state.activityFeed.unshift({ time: formatTimeShort(Date.now()), text });
    if (state.activityFeed.length > 30) state.activityFeed.pop();
  }

  function pushNotification(state, type, title, body, toastCb) {
    const item = {
      id: 'NTF-' + (++nextNotifNum),
      type,
      title,
      body,
      time: Date.now(),
      read: false
    };
    state.notifications.unshift(item);
    if (state.notifications.length > 50) state.notifications.pop();
    if (toastCb) toastCb(item);
  }

  function triggerSimulatedIncident(state, toastCb) {
    const tpl = INCIDENT_TEMPLATES[Math.floor(Math.random() * INCIDENT_TEMPLATES.length)];
    const ev = state.events[Math.floor(Math.random() * state.events.length)];
    const inc = {
      id: 'INC-' + (nextIncNum++),
      title: tpl.title,
      eventId: ev.id,
      zone: tpl.zone,
      category: tpl.category,
      severity: tpl.severity,
      status: 'Reported',
      assignedTeam: 'Unassigned',
      createdAt: Date.now(),
      escalated: tpl.severity === 'Critical',
      description: tpl.desc,
      timeline: [
        { time: Date.now(), note: 'Auto-detected by IEOM Telemetry Grid & logged for triage.' }
      ]
    };
    state.incidents.unshift(inc);
    pushActivity(state, `${inc.id} [${inc.severity.toUpperCase()}]: ${inc.title} at ${inc.zone}.`);
    pushNotification(
      state,
      inc.severity === 'Critical' ? 'Critical' : 'Warning',
      `${inc.id}: ${inc.title}`,
      `${inc.zone} (${ev.name}) — Awaiting unit dispatch.`,
      toastCb
    );
    return inc;
  }

  function runFiveSecondCycle(state, toastCb) {
    state.tickCount += 1;

    // 1. Update Zone Crowd Densities & Entry/Exit Rates
    let totalEntries = 0;
    let totalExits = 0;
    state.zones.forEach((z) => {
      const delta = Math.round((Math.random() - 0.46) * (z.capacity * 0.008));
      z.current = Math.max(Math.round(z.capacity * 0.2), Math.min(Math.round(z.capacity * 0.96), z.current + delta));
      z.entryRate = Math.max(25, z.entryRate + Math.round((Math.random() - 0.5) * 30));
      z.exitRate = Math.max(20, z.exitRate + Math.round((Math.random() - 0.5) * 26));
      totalEntries += z.entryRate;
      totalExits += z.exitRate;

      const occ = (z.current / z.capacity) * 100;
      if (occ >= 88 && state.tickCount % 4 === 0) {
        pushNotification(
          state,
          'Warning',
          `High Crowd Density: ${z.name} (${Math.round(occ)}%)`,
          `Recommend opening auxiliary egress lanes.`,
          toastCb
        );
      }
    });

    // Update Flow History every 2 cycles (10s)
    if (state.tickCount % 2 === 0) {
      const nowLabel = new Date().toTimeString().slice(0, 5);
      state.crowdFlowHistory.push({ label: nowLabel, entries: totalEntries, exits: totalExits });
      if (state.crowdFlowHistory.length > 8) state.crowdFlowHistory.shift();
    }

    // 2. Update Event Attendance & Health Scores
    state.events.forEach((ev) => {
      const shift = Math.round((Math.random() - 0.45) * 180);
      ev.attendance = Math.max(1000, Math.min(ev.capacity, ev.attendance + shift));
      const activeForEv = state.incidents.filter((i) => i.eventId === ev.id && i.status !== 'Resolved').length;
      const occRatio = ev.attendance / ev.capacity;
      ev.healthScore = Math.max(62, Math.min(99, Math.round(98 - activeForEv * 4 - (occRatio > 0.85 ? 6 : 0))));
    });

    // 3. Advance Dispatches & Team Patrol Movement
    state.dispatches.forEach((d) => {
      if (d.status === 'En Route' && d.etaSec > 0) {
        d.etaSec = Math.max(0, d.etaSec - 15);
        if (d.etaSec === 0) {
          d.status = 'On-Scene';
          const inc = state.incidents.find((i) => i.id === d.incidentId);
          if (inc && inc.status === 'Dispatched') {
            inc.status = 'On-Scene';
            inc.timeline.push({ time: Date.now(), note: `${d.teamId} arrived on-scene via ${d.vehicleId}.` });
          }
          pushActivity(state, `${d.id}: Unit arrived on-scene for ${d.incidentId}.`);
        }
      }
    });

    state.teams.forEach((t) => {
      t.x = Math.max(80, Math.min(920, t.x + Math.round((Math.random() - 0.5) * 14)));
      t.y = Math.max(60, Math.min(540, t.y + Math.round((Math.random() - 0.5) * 14)));
    });

    // 4. Smart Escalation Check for Unassigned Incidents > 5 mins
    state.incidents.forEach((inc) => {
      const ageMin = (Date.now() - inc.createdAt) / 60000;
      if (inc.status === 'Reported' && !inc.escalated && ageMin > 5) {
        inc.escalated = true;
        inc.status = 'Escalated';
        inc.timeline.push({ time: Date.now(), note: 'Smart Escalation: Unassigned > 5m — flagged to Incident Commander.' });
        pushNotification(state, 'Escalation', `Auto-Escalation: ${inc.id}`, `${inc.title} exceeded triage window.`, toastCb);
        pushActivity(state, `ESCALATION: ${inc.id} auto-escalated to Incident Commander.`);
      }
    });

    // 5. Weather Micro-Telemetry
    state.weather.tempC = +(state.weather.tempC + (Math.random() - 0.5) * 0.2).toFixed(1);
    state.weather.windKmh = Math.max(6, Math.min(34, state.weather.windKmh + Math.round((Math.random() - 0.5) * 2)));

    // 6. Occasional Dynamic Incident Generation (approx every 35s)
    if (state.tickCount % 7 === 0 && state.incidents.filter((i) => i.status !== 'Resolved').length < 8) {
      triggerSimulatedIncident(state, toastCb);
    } else {
      pushActivity(state, `Telemetry heartbeat #${state.tickCount}: All 8 venue sensor grids nominal.`);
    }
  }

  global.IEOM = global.IEOM || {};
  global.IEOM.sim = {
    runFiveSecondCycle,
    triggerSimulatedIncident,
    pushActivity,
    pushNotification
  };
})(window);

