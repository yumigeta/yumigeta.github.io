(() => {
  'use strict';

  const panel = document.getElementById('g01-bz-distance');
  const geometry = globalThis.GrapheneBZGeometry;
  if (!panel || !geometry) return;
  const element = id => panel.querySelector('#g01-bz-distance-' + id);
  const canvas = element('map');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const root = document.documentElement;
  function updateLanguage() {
    const lang = (root.getAttribute('data-lang') || root.getAttribute('data-page-lang') || root.lang) === 'ja' ? 'ja' : 'en';
    canvas.setAttribute('aria-label', canvas.getAttribute('data-label-' + lang));
  }
  updateLanguage();
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(updateLanguage).observe(root, { attributes: true, attributeFilter: ['data-lang'] });
  }

  const point = ([x, y], label, shape) => ({ x, y, label, shape });
  const origin = point([0, 0], 'Γ', 'origin');
  const corners = geometry.corners.map((p, i) => i % 2 === 0
    ? point(p, 'K', 'filled') : point(p, 'K′', 'hollow'));
  const midpoints = geometry.midpoints.map(p => point(p, 'M', 'diamond'));
  const ring = geometry.nearestReciprocal.map(p => point(p, 'Γ', 'origin'));
  const secondZone = ring.map((g, i) => [corners[i], corners[(i + 1) % 6], g]);
  const [b1, , b2] = ring;
  const grid = Array.from({ length: 49 }, (_, i) => {
    const m = Math.floor(i / 7) - 3;
    const n = i % 7 - 3;
    const x = m * b1.x + n * b2.x;
    const y = m * b1.y + n * b2.y;
    return { x, y };
  });
  const cellPoints = [origin, ...corners, ...midpoints];
  const translate = (p, g) => ({ ...p, x: p.x + g.x, y: p.y + g.y });
  // All cell points lie on this coordinate mesh. A shared edge or vertex is drawn once.
  const meshCoordinates = p => [
    Math.round(4 * p.x),
    Math.round(4 * p.y / Math.sqrt(3)),
  ];
  const pointKey = p => meshCoordinates(p).join(',');
  const symmetryPoints = new Map();
  for (const g of [origin, ...ring]) {
    for (const p of cellPoints) {
      const translated = translate(p, g);
      symmetryPoints.set(pointKey(translated), translated);
    }
  }
  const centralKeys = new Set(cellPoints.map(pointKey));
  const pointLabels = [
    [origin, -8, 10], [corners[0], 8, 9], [corners[3], -8, 9], [midpoints[0], -7, -8],
  ];
  const labelledKeys = new Set(pointLabels.map(([p]) => pointKey(p)));
  const style = getComputedStyle(panel);
  const css = name => style.getPropertyValue(name).trim();
  const ink = css('--color-text');
  const paper = css('--color-bg');
  const teal = css('--p08-teal') || '#116f70';
  const violet = css('--p08-violet') || '#713bad';
  const font = css('--panel-math-font');
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const modeButtons = [...panel.querySelectorAll('[data-p08-mode]')];
  const foldedDisplay = [...panel.querySelectorAll('[data-p08-folded]')];

  let view;
  let drag = null;
  let start = origin;
  let end = symmetryPoints.get(pointKey(translate(corners[0], b1)));
  let hover = null;
  let folded = false;

  function firstZone(p) {
    if (!p) return null;
    const [u, v] = meshCoordinates(p);
    const m0 = Math.round((u + 3 * v) / 12);
    const n0 = Math.round((-u + 3 * v) / 12);
    let best;
    // The squared norm on the integer mesh avoids floating-point boundary ties.
    for (let m = m0 - 1; m <= m0 + 1; m++) {
      for (let n = n0 - 1; n <= n0 + 1; n++) {
        const a = u - 6 * (m - n);
        const b = v - 2 * (m + n);
        const distance = a * a + 3 * b * b;
        const shift = m * m - m * n + n * n;
        if (!best || distance < best.distance || distance === best.distance && shift < best.shift) {
          best = { a, b, m, n, distance, shift };
        }
      }
    }
    const reduced = { x: best.a / 4, y: best.b * Math.sqrt(3) / 4 };
    // M, K and K′ keep their labels under reciprocal translations.
    return { point: symmetryPoints.get(pointKey(reduced)) || reduced, m: best.m, n: best.n };
  }

  function screen(p) {
    return { x: view.x + p.x * view.scale, y: view.y - p.y * view.scale };
  }

  function trace(points) {
    ctx.beginPath();
    for (const [i, p] of points.entries()) {
      const s = screen(p);
      if (i === 0) ctx.moveTo(s.x, s.y);
      else ctx.lineTo(s.x, s.y);
    }
  }

  function stroke(points, color, width) {
    trace(points);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function outline(points, fill, color, width) {
    trace(points);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function circle(p, r, fill, color, width = 1.3) {
    const s = screen(p);
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (color) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }

  function diamond(p, size, color) {
    const s = screen(p);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - size);
    ctx.lineTo(s.x + size, s.y);
    ctx.lineTo(s.x, s.y + size);
    ctx.lineTo(s.x - size, s.y);
    ctx.closePath();
    ctx.fillStyle = paper;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  function symbol(p) {
    const primary = centralKeys.has(pointKey(p)) || samePoint(p, hover) ||
      samePoint(p, start) || samePoint(p, end);
    const color = primary ? ink : '#887d70';
    const size = primary ? 3.5 : 2.4;
    switch (p.shape) {
      case 'filled': circle(p, size, color); break;
      case 'hollow': circle(p, size, paper, color, 1.1); break;
      case 'diamond': diamond(p, size + .4, color); break;
      case 'origin': circle(p, size - .5, color); break;
    }
  }

  function samePoint(a, b) {
    return !!b && gap(a, b) < 1e-8;
  }

  function label(value, p, dx, dy, italic = false, color = ink) {
    const s = screen(p);
    ctx.font = (italic ? 'italic ' : '') +
      (view.width < 410 ? '12px ' : '13px ') + font;
    ctx.textAlign = dx === 0 ? 'center' : dx < 0 ? 'right' : 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = paper;
    ctx.fillStyle = color;
    ctx.strokeText(value, s.x + dx, s.y + dy);
    ctx.fillText(value, s.x + dx, s.y + dy);
  }

  function drawLattice() {
    // Three forward edges per cell draw each shared Wigner–Seitz edge once.
    for (const g of grid) {
      for (let i = 0; i < 3; i++) {
        const a = corners[i];
        const b = corners[i + 1];
        stroke([{ x: g.x + a.x, y: g.y + a.y }, { x: g.x + b.x, y: g.y + b.y }],
          '#e1d9cf', .85);
      }
    }
  }

  function drawSecondZone() {
    ctx.save();
    ctx.setLineDash([2, 3]);
    for (const [a, b, g] of secondZone) {
      for (const corner of [a, b]) {
        const along = t => ({
          x: corner.x + t * (g.x - corner.x),
          y: corner.y + t * (g.y - corner.y),
        });
        stroke([along(.12), along(.88)], '#b3a391', .85);
      }
    }
    ctx.restore();
  }

  function drawAxes() {
    const x = (view.plot.right - view.x) / view.scale;
    const y = (view.y - view.plot.top) / view.scale;
    const tip = 5 / view.scale;
    const axis = 'rgba(138,125,112,.37)';
    stroke([{ x: -x, y: 0 }, { x, y: 0 }], axis, 1);
    stroke([{ x: 0, y: -y }, { x: 0, y }], axis, 1);
    stroke([{ x: x - tip, y: tip / 2 }, { x, y: 0 }, { x: x - tip, y: -tip / 2 }], axis, 1);
    stroke([{ x: -tip / 2, y: y - tip }, { x: 0, y }, { x: tip / 2, y: y - tip }], axis, 1);
    label('kₓ', { x, y: 0 }, 5, 0, true);
    label('kᵧ', { x: 0, y }, 6, 0, true);
  }

  function foldingArrow(from, result) {
    if (!result || !result.m && !result.n) return;
    const to = result.point;
    const d = gap(from, to);
    const dx = (to.x - from.x) / d;
    const dy = (to.y - from.y) / d;
    const size = 8 / view.scale;
    const tip = { x: to.x - dx * size, y: to.y - dy * size };
    const tail = { x: from.x + dx * size, y: from.y + dy * size };
    const head = { x: tip.x - dx * size, y: tip.y - dy * size };
    ctx.save();
    ctx.setLineDash([4, 3]);
    stroke([tail, tip], violet, 2);
    ctx.setLineDash([]);
    outline([tip, { x: head.x + dy * size / 2, y: head.y - dx * size / 2 },
      { x: head.x - dy * size / 2, y: head.y + dx * size / 2 }], violet);
    ctx.restore();
    let text = '';
    for (const [i, index] of [-result.m, -result.n].entries()) {
      if (!index) continue;
      text += (index < 0 ? '−' : text ? '+' : '') + (Math.abs(index) === 1 ? '' : Math.abs(index)) + 'b' + ['₁', '₂'][i];
    }
    label(text, { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, 13, dy > 0 ? -7 : 9, true, violet);
  }

  function endpoint(p, name, circleShape, color) {
    if (!visible(p, 7)) return;
    if (circleShape) {
      circle(p, 6.9, paper, color, 1.9);
      circle(p, 2.5, color);
    } else {
      const s = screen(p);
      ctx.fillStyle = paper;
      ctx.fillRect(s.x - 5.6, s.y - 5.6, 11.2, 11.2);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(s.x - 5.6, s.y - 5.6, 11.2, 11.2);
      ctx.fillStyle = color;
      ctx.fillRect(s.x - 2.2, s.y - 2.2, 4.4, 4.4);
    }
    const s = screen(p);
    const bottom = view.plot.bottom;
    const dy = circleShape ? (s.y > bottom - 20 ? -13 : 13) : (s.y < view.plot.top + 18 ? 13 : -13);
    label(name, p, s.x > view.plot.right - 42 || circleShape ? -8 : 8, dy, true, color);
  }

  function draw(startReduced = firstZone(start), endReduced = firstZone(end)) {
    ctx.clearRect(0, 0, view.width, view.height);
    const { left, top, right, bottom } = view.plot;
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, top, right - left, bottom - top);
    ctx.clip();
    drawSecondZone();
    drawLattice();
    outline(corners, '#efe4d6', '#8a6f57', 1.45);
    ctx.restore();
    drawAxes();

    const moving = drag?.preview && !drag.snapped ? drag.target : null;
    const previewFrom = moving === 'start' ? end : start;
    if (drag?.preview && (moving || !end) && previewFrom) {
      ctx.save();
      ctx.globalAlpha = .85;
      ctx.setLineDash([4, 3]);
      stroke([previewFrom, drag.preview], teal, 1.75);
      ctx.restore();
    } else if (end) {
      stroke([start, end], teal, 2.25);
    }
    if (folded) {
      if (moving !== 'start') foldingArrow(start, startReduced);
      if (end && moving !== 'end') foldingArrow(end, endReduced);
    }
    view.markers.forEach(symbol);
    for (const [p, dx, dy] of pointLabels) {
      if (visible(p, 16) && !samePoint(p, start) && !samePoint(p, end)) label(p.label, p, dx, dy);
    }
    const activeLabels = new Map();
    if (hover?.label && !samePoint(hover, start) && !samePoint(hover, end) && !labelledKeys.has(pointKey(hover)) && visible(hover, 12)) {
      activeLabels.set(pointKey(hover), hover);
    }
    for (const p of activeLabels.values()) {
      const s = screen(p);
      label(p.label, p, s.x > right - 26 ? -9 : 9, s.y < top + 18 ? 10 : -9);
    }
    if (folded && moving !== 'start' && (startReduced.m || startReduced.n)) {
      endpoint(startReduced.point, 'P′', true, violet);
    }
    if (folded && moving !== 'end' && endReduced && (endReduced.m || endReduced.n)) {
      endpoint(endReduced.point, 'Q′', false, violet);
    }
    const startDisplay = moving === 'start' ? drag.preview : start;
    const endDisplay = moving === 'end' ? drag.preview : end;
    endpoint(startDisplay, samePoint(startDisplay, origin) ? 'P = Γ' : 'P', true, teal);
    if (endDisplay) endpoint(endDisplay, 'Q', false, teal);
  }

  function radical(n) {
    return n === 1 ? '' : '<msqrt><mn>' + n + '</mn></msqrt>';
  }

  function exactValue(index, rootAbove = 1, rootBelow = 1) {
    if (index === 0) return '<mn>0</mn>';
    const sign = index < 0 ? '<mo>−</mo>' : '';
    const magnitude = Math.abs(index);
    const coefficient = magnitude % 3 === 0 ? magnitude / 3 : magnitude;
    const numerator = (coefficient === 1 ? '' : '<mn>' + coefficient + '</mn>') +
      radical(rootAbove) + '<mi>π</mi>';
    const denominator = (magnitude % 3 === 0 ? '' : '<mn>3</mn>') +
      radical(rootBelow) + '<msub><mi>a</mi><mn>0</mn></msub>';
    return sign + '<mfrac><mrow>' + numerator + '</mrow><mrow>' + denominator + '</mrow></mfrac>';
  }

  function coordinates(p) {
    if (!p) return '—';
    const [u, v] = meshCoordinates(p);
    return '<math class="g01-bz-distance-math"><mrow><mo stretchy="true">(</mo><mrow>' +
      exactValue(u, 1, 3) + '<mo>,</mo>' + exactValue(v) + '</mrow><mo stretchy="true">)</mo></mrow></math>';
  }

  function separation(from, to) {
    if (!to) return '—';
    const [u1, v1] = meshCoordinates(from);
    const [u2, v2] = meshCoordinates(to);
    let radicand = (u2 - u1) ** 2 + 3 * (v2 - v1) ** 2;
    if (!radicand) return '<math class="g01-bz-distance-math"><mn>0</mn></math>';

    // The common denominator is 3√3 a_0. Cancel √3 before extracting square factors.
    const rootBelow = radicand % 3 === 0 ? 1 : 3;
    if (rootBelow === 1) radicand /= 3;
    let factor = Math.floor(Math.sqrt(radicand));
    while (radicand % (factor * factor) !== 0) factor--;
    return '<math class="g01-bz-distance-math">' + exactValue(factor, radicand / (factor * factor), rootBelow) + '</math>';
  }

  function show() {
    if (!view) return;
    const startReduced = firstZone(start);
    const endReduced = firstZone(end);
    draw(startReduced, endReduced);
    element('start').innerHTML = coordinates(start);
    element('end').innerHTML = coordinates(end);
    element('distance').innerHTML = separation(start, end);
    if (folded) {
      element('fold-start').innerHTML = coordinates(startReduced.point);
      element('fold-end').innerHTML = coordinates(endReduced?.point);
      const difference = end ? firstZone({ x: end.x - start.x, y: end.y - start.y }).point : null;
      element('shortest').innerHTML = separation(origin, difference);
    }
  }

  for (const button of modeButtons) button.addEventListener('click', () => {
    folded = button.dataset.p08Mode === 'fold';
    for (const mode of modeButtons) mode.setAttribute('aria-pressed', String(mode === button));
    for (const display of foldedDisplay) display.hidden = !folded;
    show();
  });

  function visible(p, margin) {
    const s = screen(p);
    const { left, top, right, bottom } = view.plot;
    return s.x >= left + margin && s.x <= right - margin &&
      s.y >= top + margin && s.y <= bottom - margin;
  }

  function pick(p, radius = 8) {
    let best = null;
    let distance = radius / view.scale;
    for (const q of view.markers) {
      const d = gap(p, q);
      if (d < distance) { distance = d; best = q; }
    }
    return best;
  }

  function pixel(event) {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  function plotPoint(p) {
    return { x: (p.x - view.x) / view.scale, y: (view.y - p.y) / view.scale };
  }

  function pickHandle(p, selected, pointerType) {
    const radius = pointerType === 'touch' ? 16 : 11;
    const startDistance = visible(start, 7) ? gap(p, screen(start)) : Infinity;
    const endDistance = end && visible(end, 7) ? gap(p, screen(end)) : Infinity;
    const closest = Math.min(startDistance, endDistance);
    if (closest > radius || selected && gap(p, screen(selected)) < closest) return null;
    return startDistance < endDistance ? 'start' : 'end';
  }

  canvas.addEventListener('pointerdown', event => {
    if (!view || drag || event.button !== 0) return;
    const p = pixel(event);
    const selected = pick(plotPoint(p));
    const target = pickHandle(p, selected, event.pointerType);
    if (!target && !selected) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, pixel: p, selected, target, preview: null, snapped: false, previous: { start, end } };
    hover = null;
    canvas.classList.toggle('g01-bz-distance-measuring', !target);
    canvas.classList.toggle('g01-bz-distance-moving-handle', !!target);
  });

  function move(event) {
    const p = pixel(event);
    if (!drag.preview && gap(p, drag.pixel) < 4) return;
    if (!drag.preview && !drag.target) {
      start = drag.selected;
      end = null;
    }
    const { left, top, right, bottom } = view.plot;
    const margin = drag.target ? 8 : 0;
    drag.preview = plotPoint({
      x: Math.max(left + margin, Math.min(right - margin, p.x)),
      y: Math.max(top + margin, Math.min(bottom - margin, p.y)),
    });
    const selected = pick(plotPoint(p), drag.target && event.pointerType === 'touch' ? 13 : 8);
    drag.snapped = !!selected;
    if (drag.target === 'start') start = selected || drag.previous.start;
    else if (drag.target === 'end') end = selected || drag.previous.end;
    else end = selected;
    show();
  }

  canvas.addEventListener('pointermove', event => {
    if (!view) return;
    if (drag?.id === event.pointerId) {
      move(event);
    } else if (!drag && event.pointerType === 'mouse') {
      const p = pixel(event);
      const next = pick(plotPoint(p));
      const handle = pickHandle(p, next, event.pointerType);
      canvas.classList.toggle('g01-bz-distance-over-handle', !!handle);
      canvas.classList.toggle('g01-bz-distance-over-point', !!next && !handle);
      if (next === hover) return;
      hover = next;
      draw();
    }
  });
  canvas.addEventListener('pointerleave', () => {
    canvas.classList.remove('g01-bz-distance-over-point', 'g01-bz-distance-over-handle');
    if (!hover) return;
    hover = null;
    draw();
  });

  function finishDrag() {
    drag = null;
    canvas.classList.remove('g01-bz-distance-measuring', 'g01-bz-distance-moving-handle',
      'g01-bz-distance-over-point', 'g01-bz-distance-over-handle');
    show();
  }

  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    move(event);
    if (!drag.preview && !drag.target) end = drag.selected;
    finishDrag();
  });
  function cancel(event) {
    if (drag?.id !== event.pointerId) return;
    ({ start, end } = drag.previous);
    finishDrag();
  }
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);

  canvas.addEventListener('keydown', event => {
    if (!view || drag) return;
    if (event.key === 'Enter') {
      if (end) {
        start = end;
        end = null;
      }
    } else {
      const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, -1], ArrowUp: [0, 1] }[event.key];
      if (!direction) return;
      const moveStart = event.shiftKey;
      const from = moveStart ? start : end ?? start;
      let best = Infinity;
      for (const p of view.markers) {
        const x = p.x - from.x;
        const y = p.y - from.y;
        const forward = x * direction[0] + y * direction[1];
        if (forward <= 1e-8) continue;
        const score = (x * x + y * y) / forward;
        if (score < best) {
          best = score;
          if (moveStart) start = p;
          else end = p;
        }
      }
    }
    event.preventDefault();
    show();
  });

  new ResizeObserver(() => {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const plot = { left: 18, top: 12, right: width - 18, bottom: height - 12 };
    const scale = Math.min((plot.right - plot.left) / 5.75, (plot.bottom - plot.top - 18) / 3.92);
    view = { width, height, x: width / 2, y: height / 2, scale, plot };
    view.markers = [...symmetryPoints.values()].filter(p => visible(p, 8));
    show();
  }).observe(canvas);
})();
