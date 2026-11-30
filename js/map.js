/**
 * IEOM // GIS & Smart Map Tactical Vector Module
 * Renders interactive campus zones, emergency corridors, restricted perimeters,
 * evacuation muster zones, pulsing incidents, and live patrol team positions.
 */
(function (global) {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  let zoomLevel = 1;
  let panX = 0;
  let panY = 0;
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };

  function el(tag, attrs = {}, text = null) {
    const node = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    if (text !== null) node.textContent = text;
    return node;
  }

  function renderMap(state, layers, onSelect) {
    const svg = document.getElementById('gis-svg-map');
    if (!svg) return;
    svg.innerHTML = '';

    // Defs for hatches & glow
    const defs = el('defs');
    const pattern = el('pattern', { id: 'restrictedHatch', width: '10', height: '10', patternTransform: 'rotate(45 0 0)', patternUnits: 'userSpaceOnUse' });
    pattern.appendChild(el('line', { x1: '0', y1: '0', x2: '0', y2: '10', stroke: 'rgba(255,77,77,0.35)', 'stroke-width': '2' }));
    defs.appendChild(pattern);
    svg.appendChild(defs);

    const root = el('g', {
      id: 'gis-world-group',
      transform: `translate(${panX}, ${panY}) scale(${zoomLevel})`
    });

    // Tactical Grid Lines
    for (let x = 0; x <= 1000; x += 50) {
      root.appendChild(el('line', { x1: x, y1: 0, x2: x, y2: 600, stroke: 'rgba(100,255,218,0.06)', 'stroke-width': 1 }));
    }
    for (let y = 0; y <= 600; y += 50) {
      root.appendChild(el('line', { x1: 0, y1: y, x2: 1000, y2: y, stroke: 'rgba(100,255,218,0.06)', 'stroke-width': 1 }));
    }

    // Campus Roadway Network
    const roads = [
      'M 120 95 L 860 95',
      'M 120 270 L 860 270',
      'M 120 440 L 860 440',
      'M 460 40 L 460 550',
      'M 205 95 L 205 495',
      'M 760 95 L 760 495'
    ];
    roads.forEach((d) => {
      root.appendChild(el('path', { d, stroke: 'rgba(168, 178, 209, 0.18)', 'stroke-width': 12, fill: 'none', 'stroke-linecap': 'round' }));
    });

    // Layer: Emergency Corridors
    if (layers.routes) {
      const corridors = [
        'M 460 40 L 460 270 L 205 270 L 205 215',
        'M 460 270 L 460 495 L 775 440',
        'M 760 175 L 760 440'
      ];
      corridors.forEach((d) => {
        root.appendChild(el('path', {
          d,
          stroke: '#29B6F6',
          'stroke-width': 3.5,
          'stroke-dasharray': '10 6',
          fill: 'none',
          opacity: '0.85'
        }));
      });
    }

    // Layer: Evacuation Muster Zones
    if (layers.evac) {
      const musterPoints = [
        { name: 'Muster Alpha (North Lawn)', x: 635, y: 70 },
        { name: 'Muster Bravo (West Quad)', x: 95, y: 310 },
        { name: 'Muster Charlie (South Field)', x: 645, y: 535 }
      ];
      musterPoints.forEach((m) => {
        const g = el('g', { style: 'cursor:pointer;' });
        g.appendChild(el('rect', { x: m.x - 42, y: m.y - 20, width: 84, height: 40, rx: 8, fill: 'rgba(0, 230, 118, 0.14)', stroke: '#00E676', 'stroke-width': 1.5 }));
        g.appendChild(el('text', { x: m.x, y: m.y + 4, fill: '#00E676', 'font-size': '10', 'font-weight': '700', 'text-anchor': 'middle' }, 'EVAC ZONE'));
        g.addEventListener('click', () => onSelect({ kind: 'evac', data: m }));
        root.appendChild(g);
      });
    }

    // Zones (plus Restricted Perimeter Overlay)
    state.zones.forEach((z) => {
      const occ = Math.round((z.current / z.capacity) * 100);
      const color = occ >= 85 ? '#FF4D4D' : occ >= 72 ? '#FFA726' : '#64FFDA';

      const g = el('g', { style: 'cursor:pointer;' });
      if (z.restricted && layers.restricted) {
        g.appendChild(el('circle', {
          cx: z.x, cy: z.y, r: z.r + 12,
          fill: 'url(#restrictedHatch)',
          stroke: '#FF4D4D',
          'stroke-width': 1.5,
          'stroke-dasharray': '4 4'
        }));
      }
      g.appendChild(el('circle', {
        cx: z.x, cy: z.y, r: z.r,
        fill: z.restricted ? 'rgba(255, 77, 77, 0.12)' : 'rgba(17, 34, 64, 0.85)',
        stroke: color,
        'stroke-width': 2.2
      }));
      g.appendChild(el('text', {
        x: z.x, y: z.y - 4,
        fill: '#E6F1FF', 'font-size': '11.5', 'font-weight': '700', 'text-anchor': 'middle'
      }, z.name));
      g.appendChild(el('text', {
        x: z.x, y: z.y + 13,
        fill: color, 'font-size': '11', 'font-family': 'Consolas, monospace', 'font-weight': '700', 'text-anchor': 'middle'
      }, `${occ}% OCC`));

      g.addEventListener('click', () => onSelect({ kind: 'zone', data: z }));
      root.appendChild(g);
    });

    // Layer: Active Incidents
    if (layers.incidents) {
      const activeInc = state.incidents.filter((i) => i.status !== 'Resolved');
      activeInc.forEach((inc, idx) => {
        const zone = state.zones.find((z) => z.name === inc.zone) || state.zones[0];
        const ix = zone.x + ((idx % 2 === 0 ? 1 : -1) * 18);
        const iy = zone.y - 22 + (idx * 7);
        const col = inc.severity === 'Critical' ? '#FF4D4D' : inc.severity === 'High' ? '#FFA726' : '#29B6F6';

        const g = el('g', { style: 'cursor:pointer;' });
        const pulse = el('circle', { cx: ix, cy: iy, r: 16, fill: 'none', stroke: col, 'stroke-width': 2, opacity: '0.75' });
        const anim = el('animate', { attributeName: 'r', values: '8;22;8', dur: '1.6s', repeatCount: 'indefinite' });
        const animOp = el('animate', { attributeName: 'opacity', values: '0.9;0.1;0.9', dur: '1.6s', repeatCount: 'indefinite' });
        pulse.appendChild(anim);
        pulse.appendChild(animOp);
        g.appendChild(pulse);

        g.appendChild(el('circle', { cx: ix, cy: iy, r: 8, fill: col, stroke: '#0A192F', 'stroke-width': 2 }));
        g.appendChild(el('text', { x: ix, y: iy + 3, fill: '#0A192F', 'font-size': '9', 'font-weight': '900', 'text-anchor': 'middle' }, '!'));
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelect({ kind: 'incident', data: inc });
        });
        root.appendChild(g);
      });
    }

    // Layer: Response Teams
    if (layers.teams) {
      state.teams.forEach((t) => {
        const g = el('g', { style: 'cursor:pointer;' });
        g.appendChild(el('rect', { x: t.x - 14, y: t.y - 11, width: 28, height: 22, rx: 6, fill: '#0A192F', stroke: '#64FFDA', 'stroke-width': 1.8 }));
        const code = t.id.replace('TM-', '');
        g.appendChild(el('text', { x: t.x, y: t.y + 3, fill: '#64FFDA', 'font-size': '8.5', 'font-weight': '800', 'text-anchor': 'middle' }, code));
        g.addEventListener('click', (e) => {
          e.stopPropagation();
          onSelect({ kind: 'team', data: t });
        });
        root.appendChild(g);
      });
    }

    svg.appendChild(root);
  }

  function initPanZoom(onUpdate) {
    const svg = document.getElementById('gis-svg-map');
    if (!svg) return;

    const btnIn = document.getElementById('map-zoom-in');
    const btnOut = document.getElementById('map-zoom-out');
    const btnReset = document.getElementById('map-reset');

    if (btnIn) btnIn.addEventListener('click', () => { zoomLevel = Math.min(2.2, zoomLevel + 0.2); onUpdate(); });
    if (btnOut) btnOut.addEventListener('click', () => { zoomLevel = Math.max(0.75, zoomLevel - 0.2); onUpdate(); });
    if (btnReset) btnReset.addEventListener('click', () => { zoomLevel = 1; panX = 0; panY = 0; onUpdate(); });

    svg.addEventListener('mousedown', (e) => {
      isDragging = true;
      dragStart = { x: e.clientX - panX, y: e.clientY - panY };
      svg.style.cursor = 'grabbing';
    });
    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      panX = e.clientX - dragStart.x;
      panY = e.clientY - dragStart.y;
      const g = document.getElementById('gis-world-group');
      if (g) g.setAttribute('transform', `translate(${panX}, ${panY}) scale(${zoomLevel})`);
    });
    window.addEventListener('mouseup', () => {
      isDragging = false;
      svg.style.cursor = 'grab';
    });
  }

  global.IEOM = global.IEOM || {};
  global.IEOM.map = { renderMap, initPanZoom };
})(window);

