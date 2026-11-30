/**
 * IEOM // Pure HTML5 Canvas Charts & Gauges Engine
 * Zero external dependencies. HiDPI/Retina scaled and Dark/Light theme reactive.
 */
(function (global) {
  'use strict';

  function getThemeColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return {
      text: isLight ? '#0A192F' : '#E6F1FF',
      muted: isLight ? '#627D98' : '#7C8BB0',
      grid: isLight ? 'rgba(10, 25, 47, 0.1)' : 'rgba(100, 255, 218, 0.12)',
      track: isLight ? 'rgba(10, 25, 47, 0.12)' : 'rgba(255, 255, 255, 0.09)',
      accent: isLight ? '#00897B' : '#64FFDA',
      info: '#29B6F6',
      warning: '#FFA726',
      danger: '#FF4D4D',
      success: '#00E676'
    };
  }

  function drawRoundedRect(ctx, x, y, w, h, radii) {
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, radii);
      return;
    }
    const r = Array.isArray(radii) ? radii[0] : (radii || 0);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function prepCanvas(canvas, logicalW, logicalH) {
    if (!canvas) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = logicalW || canvas.width;
    const h = logicalH || canvas.height;
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  /** Semi-circular Radial Gauge for Response SLA & Operational Readiness */
  function drawGauge(canvas, value, max, displayText, subLabel, color) {
    const setup = prepCanvas(canvas, 210, 138);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const c = getThemeColors();
    const cx = w / 2;
    const cy = h - 22;
    const radius = 74;
    const startAngle = Math.PI;
    const endAngle = 2 * Math.PI;
    const pct = Math.max(0, Math.min(1, value / max));

    // Background Arc
    ctx.lineCap = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = c.track;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, endAngle);
    ctx.stroke();

    // Active Progress Arc
    ctx.strokeStyle = color || c.accent;
    ctx.shadowColor = color || c.accent;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, startAngle, startAngle + Math.PI * pct);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Tick Marks
    ctx.strokeStyle = c.muted;
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      const a = startAngle + (Math.PI * i) / 10;
      const x1 = cx + Math.cos(a) * (radius - 13);
      const y1 = cy + Math.sin(a) * (radius - 13);
      const x2 = cx + Math.cos(a) * (radius - 18);
      const y2 = cy + Math.sin(a) * (radius - 18);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Center Value
    ctx.fillStyle = c.text;
    ctx.font = '700 22px "Cascadia Code", Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(displayText, cx, cy - 16);

    ctx.fillStyle = c.muted;
    ctx.font = '600 11px Inter, system-ui, sans-serif';
    ctx.fillText(subLabel, cx, cy + 4);
  }

  /** Polar Crowd Density Radar */
  function drawCrowdRadar(canvas, zones) {
    const setup = prepCanvas(canvas, 310, 250);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const c = getThemeColors();
    const cx = w / 2;
    const cy = h / 2 + 4;
    const maxR = 92;
    const subset = zones.slice(0, 6);
    const n = subset.length;

    // Concentric Rings (25%, 50%, 75% warning, 100%)
    [0.25, 0.5, 0.75, 1].forEach((lvl, idx) => {
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        const r = maxR * lvl;
        const x = cx + Math.cos(ang) * r;
        const y = cy + Math.sin(ang) * r;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = idx === 2 ? 'rgba(255, 167, 38, 0.45)' : c.grid;
      ctx.lineWidth = idx === 2 ? 1.4 : 1;
      ctx.stroke();
    });

    // Spokes & Labels
    subset.forEach((z, i) => {
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      const x = cx + Math.cos(ang) * maxR;
      const y = cy + Math.sin(ang) * maxR;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.strokeStyle = c.grid;
      ctx.stroke();

      const lx = cx + Math.cos(ang) * (maxR + 18);
      const ly = cy + Math.sin(ang) * (maxR + 14);
      ctx.fillStyle = c.muted;
      ctx.font = '600 10px Inter, system-ui, sans-serif';
      ctx.textAlign = Math.cos(ang) > 0.2 ? 'left' : Math.cos(ang) < -0.2 ? 'right' : 'center';
      ctx.fillText(z.name.split(' ')[0], lx, ly + 3);
    });

    // Data Polygon
    ctx.beginPath();
    const pts = subset.map((z, i) => {
      const pct = Math.min(1, z.current / z.capacity);
      const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n;
      return {
        x: cx + Math.cos(ang) * (maxR * pct),
        y: cy + Math.sin(ang) * (maxR * pct),
        pct
      };
    });
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(100, 255, 218, 0.22)';
    ctx.fill();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Vertices
    pts.forEach((p) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = p.pct >= 0.85 ? c.danger : p.pct >= 0.72 ? c.warning : c.accent;
      ctx.fill();
    });
  }

  /** Horizontal Attendance vs Capacity Bar Chart */
  function drawAttendanceBar(canvas, events) {
    const setup = prepCanvas(canvas, 440, 250);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const c = getThemeColors();
    const padL = 135;
    const padR = 50;
    const barH = 18;
    const gap = 18;

    events.slice(0, 6).forEach((ev, idx) => {
      const y = 20 + idx * (barH + gap);
      const maxW = w - padL - padR;
      const pct = Math.min(1, ev.attendance / ev.capacity);

      ctx.fillStyle = c.text;
      ctx.font = '600 11px Inter, system-ui, sans-serif';
      ctx.textAlign = 'left';
      const label = ev.name.length > 20 ? ev.name.slice(0, 18) + '…' : ev.name;
      ctx.fillText(label, 8, y + 13);

      // Track
      ctx.fillStyle = c.track;
      drawRoundedRect(ctx, padL, y, maxW, barH, 5);
      ctx.fill();

      // Fill
      ctx.fillStyle = pct > 0.88 ? c.danger : pct > 0.75 ? c.warning : c.accent;
      drawRoundedRect(ctx, padL, y, Math.max(8, maxW * pct), barH, 5);
      ctx.fill();

      ctx.fillStyle = c.muted;
      ctx.font = '600 11px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(pct * 100) + '%', w - 8, y + 13);
    });
  }

  /** Entry / Exit Throughput Dual Line Chart */
  function drawCrowdFlow(canvas, history) {
    const setup = prepCanvas(canvas, 500, 240);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const c = getThemeColors();
    const pad = { t: 24, r: 20, b: 32, l: 48 };
    const cw = w - pad.l - pad.r;
    const ch = h - pad.t - pad.b;
    const maxVal = 2800;

    // Grid
    ctx.strokeStyle = c.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = pad.t + (ch * i) / 4;
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
      ctx.fillStyle = c.muted;
      ctx.font = '10px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(maxVal * (1 - i / 4)), pad.l - 6, y + 3);
    }

    const drawSeries = (key, color) => {
      ctx.beginPath();
      history.forEach((pt, i) => {
        const x = pad.l + (cw * i) / Math.max(1, history.length - 1);
        const y = pad.t + ch * (1 - Math.min(1, pt[key] / maxVal));
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      history.forEach((pt, i) => {
        const x = pad.l + (cw * i) / Math.max(1, history.length - 1);
        const y = pad.t + ch * (1 - Math.min(1, pt[key] / maxVal));
        ctx.beginPath();
        ctx.arc(x, y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    };

    drawSeries('entries', c.info);
    drawSeries('exits', c.accent);

    // X-Axis Labels & Legend
    history.forEach((pt, i) => {
      const x = pad.l + (cw * i) / Math.max(1, history.length - 1);
      ctx.fillStyle = c.muted;
      ctx.font = '10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pt.label, x, h - 10);
    });

    ctx.textAlign = 'left';
    ctx.fillStyle = c.info;
    ctx.fillText('● Entry Flow (pax/m)', pad.l, 14);
    ctx.fillStyle = c.accent;
    ctx.fillText('● Exit Flow (pax/m)', pad.l + 145, 14);
  }

  /** AI Risk 60-Min Forecast with Shaded Confidence Band */
  function drawAIForecast(canvas, baseRisk) {
    const setup = prepCanvas(canvas, 500, 210);
    if (!setup) return;
    const { ctx, w, h } = setup;
    const c = getThemeColors();
    const pad = { t: 22, r: 20, b: 30, l: 42 };
    const cw = w - pad.l - pad.r;
    const ch = h - pad.t - pad.b;

    const labels = ['Now', '+15m', '+30m', '+45m', '+60m'];
    const vals = [
      baseRisk,
      Math.min(96, baseRisk + 6),
      Math.min(98, baseRisk + 11),
      Math.max(25, baseRisk + 4),
      Math.max(20, baseRisk - 5)
    ];

    // Grid
    ctx.strokeStyle = c.grid;
    [0, 25, 50, 75, 100].forEach((v) => {
      const y = pad.t + ch * (1 - v / 100);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
      ctx.fillStyle = c.muted;
      ctx.font = '10px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(v + '%', pad.l - 6, y + 3);
    });

    // Confidence Band
    ctx.beginPath();
    vals.forEach((v, i) => {
      const x = pad.l + (cw * i) / 4;
      const y = pad.t + ch * (1 - Math.min(100, v + 9) / 100);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    for (let i = 4; i >= 0; i--) {
      const x = pad.l + (cw * i) / 4;
      const y = pad.t + ch * (1 - Math.max(0, vals[i] - 9) / 100);
      ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 167, 38, 0.16)';
    ctx.fill();

    // Forecast Curve
    ctx.beginPath();
    vals.forEach((v, i) => {
      const x = pad.l + (cw * i) / 4;
      const y = pad.t + ch * (1 - v / 100);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.strokeStyle = c.warning;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    vals.forEach((v, i) => {
      const x = pad.l + (cw * i) / 4;
      const y = pad.t + ch * (1 - v / 100);
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = v > 75 ? c.danger : c.warning;
      ctx.fill();
      ctx.fillStyle = c.muted;
      ctx.font = '10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(labels[i], x, h - 10);
    });
  }

  /** Analytics View Charts */
  function drawAnalyticsCharts(incCanvas, respCanvas, state) {
    const c = getThemeColors();

    // 1. Incident Categories Bar Chart
    const s1 = prepCanvas(incCanvas, 500, 240);
    if (s1) {
      const { ctx, w, h } = s1;
      const cats = ['Crowd', 'Medical', 'Security', 'Fire/Hazmat', 'Technical'];
      const counts = cats.map((cat) => state.incidents.filter((i) => i.category === cat).length);
      const maxC = Math.max(4, ...counts);
      const pad = { t: 20, r: 20, b: 36, l: 38 };
      const cw = w - pad.l - pad.r;
      const ch = h - pad.t - pad.b;
      const colW = cw / cats.length;

      cats.forEach((cat, i) => {
        const barW = colW * 0.52;
        const x = pad.l + i * colW + (colW - barW) / 2;
        const barH = (counts[i] / maxC) * ch;
        const y = pad.t + ch - barH;
        const colors = [c.warning, c.danger, c.info, '#FF7043', c.accent];

        ctx.fillStyle = colors[i];
        drawRoundedRect(ctx, x, y, barW, Math.max(4, barH), [6, 6, 0, 0]);
        ctx.fill();

        ctx.fillStyle = c.text;
        ctx.font = '700 12px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(counts[i]), x + barW / 2, y - 6);

        ctx.fillStyle = c.muted;
        ctx.font = '600 11px Inter, system-ui, sans-serif';
        ctx.fillText(cat, x + barW / 2, h - 12);
      });
    }

    // 2. Response Time Trend vs SLA
    const s2 = prepCanvas(respCanvas, 500, 240);
    if (s2) {
      const { ctx, w, h } = s2;
      const hist = state.responseTimeHistory;
      const pad = { t: 24, r: 20, b: 34, l: 42 };
      const cw = w - pad.l - pad.r;
      const ch = h - pad.t - pad.b;
      const maxMin = 5;

      // SLA Target Line (4.0m)
      const slaY = pad.t + ch * (1 - 4 / maxMin);
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = c.danger;
      ctx.beginPath();
      ctx.moveTo(pad.l, slaY);
      ctx.lineTo(w - pad.r, slaY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = c.danger;
      ctx.font = '600 10px Inter, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('SLA Max 4.0m', w - pad.r, slaY - 5);

      ctx.beginPath();
      hist.forEach((pt, i) => {
        const x = pad.l + (cw * i) / Math.max(1, hist.length - 1);
        const y = pad.t + ch * (1 - Math.min(1, pt.actual / maxMin));
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.strokeStyle = c.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      hist.forEach((pt, i) => {
        const x = pad.l + (cw * i) / Math.max(1, hist.length - 1);
        const y = pad.t + ch * (1 - Math.min(1, pt.actual / maxMin));
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fillStyle = c.accent;
        ctx.fill();
        ctx.fillStyle = c.muted;
        ctx.font = '10px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(pt.label, x, h - 10);
      });
    }
  }

  global.IEOM = global.IEOM || {};
  global.IEOM.charts = {
    drawGauge,
    drawCrowdRadar,
    drawAttendanceBar,
    drawCrowdFlow,
    drawAIForecast,
    drawAnalyticsCharts
  };
})(window);

