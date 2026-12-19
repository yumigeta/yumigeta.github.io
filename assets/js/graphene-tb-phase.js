(() => {
  'use strict';

  const model = globalThis.GrapheneTightBindingModel;
  const type = globalThis.LearnPanelCanvas;
  const real = document.getElementById('tb-real-phase');
  const complex = document.getElementById('tb-phase');
  if (!model || !type || !real || !complex) return;
  const { bonds, corners, path, pathState, points } = model;
  const lang = () => (document.documentElement.dataset.lang || document.documentElement.lang) === 'ja';
  const stopNames = ['Γ', 'K', 'M', 'Γ'];
  const legNames = ['Γ–K', 'K–M', 'M–Γ'];
  const gammaK = path.breaks[1];
  const midpoint = gammaK / 2;
  const near = (a, b) => Math.abs(a - b) < 1e-8;
  const tidy = (n, digits = 2) => String(Math.round(n * 10 ** digits) / 10 ** digits).replace('-', '−');
  const signed = n => (n > 0 ? '+' : '') + tidy(n);
  const within = (n, min, max) => Math.max(min, Math.min(max, n));

  function palette(panel) {
    const css = getComputedStyle(panel);
    const get = key => css.getPropertyValue(key).trim();
    return {
      phases: [get('--tb-phase-1'), get('--tb-phase-2'), get('--tb-phase-3')],
      selection: get('--tb-selection'), paper: get('--color-bg'), plate: get('--color-plate'),
      ink: get('--color-text'), muted: get('--ink-2') || get('--color-neutral'),
      rule: get('--tb-rule'), axis: get('--color-neutral'),
      atomA: get('--color-accent-suo'), atomB: get('--color-sage'),
    };
  }

  function text(ctx, value, x, y, color, align = 'center', role = 'label', sizeRole = 'tick') {
    type.draw(ctx, x, y, value, { color, align, role, sizeRole, baseline: 'middle' });
  }

  const siteName = j => [
    { text: 'B', role: 'identifier' },
    { text: String(j + 1), role: 'math', sub: true, script: true },
  ];

  function line(ctx, points, color, width = 1, closed = false) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([x, y], index) => index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
    if (closed) ctx.closePath();
    ctx.stroke();
  }

  function disk(ctx, point, radius, color, edge) {
    ctx.beginPath();
    ctx.arc(...point, radius, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    if (edge) {
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = edge;
      ctx.stroke();
    }
  }

  function arrowShape(from, to, width, headLength, tipGap = 0) {
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const length = Math.hypot(dx, dy);
    if (length <= tipGap) return null;
    const ux = dx / length, uy = dy / length;
    const head = Math.min(headLength, (length - tipGap) * .63);
    const halfWidth = Math.min(head * .83, Math.max(head * .46, width * 1.45));
    const tip = [to[0] - ux * tipGap, to[1] - uy * tipGap];
    const baseX = tip[0] - ux * head, baseY = tip[1] - uy * head;
    const join = Math.min(width * .3, head * .35);
    return {
      shaft: [from, [baseX + ux * join, baseY + uy * join]],
      triangle: [tip, [baseX - uy * halfWidth, baseY + ux * halfWidth],
        [baseX + uy * halfWidth, baseY - ux * halfWidth]],
    };
  }

  function paintArrowhead(ctx, triangle, color, outline) {
    ctx.beginPath();
    ctx.moveTo(...triangle[0]);
    ctx.lineTo(...triangle[1]);
    ctx.lineTo(...triangle[2]);
    ctx.closePath();
    if (outline) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
  }

  function arrow(ctx, from, to, color, width, headLength = 8) {
    const shape = arrowShape(from, to, width, headLength);
    if (!shape) return;
    line(ctx, shape.shaft, color, width);
    paintArrowhead(ctx, shape.triangle, color);
  }

  function canvasRenderer(panel, selector, draw) {
    const canvas = panel.querySelector(selector);
    const ctx = canvas.getContext('2d');
    function render() {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!ctx || !w || !h) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
      if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
      ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = ctx.lineJoin = 'round';
      draw(ctx, w, h, palette(panel));
    }
    new ResizeObserver(render).observe(canvas);
    document.fonts?.ready.then(render);
    return render;
  }

  const zoneScale = (w, h) => Math.min((h - 8) / Math.sqrt(3), (w - 37) / 2) / points.K[0];
  function zone(ctx, w, h, colors, k, fullRoute) {
    const scale = zoneScale(w, h);
    if (scale <= 0) return;
    const pos = ([kx, ky]) => [w / 2 + kx * scale, h / 2 - ky * scale];
    if (fullRoute) kprimeButton.style.left = (pos(points.Kprime)[0] - 12) + 'px';
    const outline = corners.map(pos);
    ctx.fillStyle = colors.plate;
    ctx.beginPath();
    outline.forEach(([x, y], index) => index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
    line(ctx, outline, colors.axis, 1.15, true);
    const route = fullRoute ? path.nodes : [points.Gamma, points.K];
    line(ctx, route.map(pos), fullRoute ? colors.selection : colors.axis, fullRoute ? 1.75 : 1.3);
    if (!fullRoute) line(ctx, [points.Gamma, k].map(pos), colors.selection, 2);
    [
      [points.Gamma, 'Γ', -2, 11, true],
      [points.K, 'K', 10, 1, true],
      [points.Kprime, 'K′', -12, 0, false],
      [points.M, 'M', 9, -9, fullRoute],
    ].forEach(([coordinate, name, dx, dy, active]) => {
      const [x, y] = pos(coordinate);
      disk(ctx, [x, y], active ? 2.6 : 2.35, active ? colors.ink : colors.axis);
      if (!fullRoute || name !== 'K′') text(ctx, name, x + dx, y + dy, active ? colors.ink : colors.axis, 'center', 'point');
    });
    const selected = pos(k);
    disk(ctx, selected, 4.7, colors.selection, colors.paper);
    if (!Object.values(points).some(([x, y]) => near(k[0], x) && near(k[1], y))) {
      text(ctx, 'k', selected[0], selected[1] + (fullRoute ? 11 : -10), colors.selection, 'center', 'vector');
    }
  }

  function location(s) {
    if (near(s, midpoint)) return lang() ? 'ΓとKの中点' : 'Γ–K midpoint';
    const stop = path.breaks.findIndex(value => near(s, value));
    if (stop >= 0) return lang() ? stopNames[stop] + '点' : stopNames[stop];
    return legNames[path.segment(s)] + (lang() ? '間' : '');
  }

  function setLocation(panel, slider, s, p, selectedLabel) {
    const label = selectedLabel ?? location(s);
    panel.querySelector('[data-phase-location]').textContent = label;
    slider.value = String(p);
    slider.style.setProperty('--tb-progress', (100 * p) + '%');
    slider.setAttribute('aria-valuetext', label);
    const canvas = panel.querySelector('[data-phase-zone]');
    canvas.setAttribute('aria-label', canvas.getAttribute(lang() ? 'data-ja' : 'data-en'));
  }

  function bindRange(slider, length, select) {
    function exact(s) {
      const stops = [0, midpoint, ...path.breaks.slice(1)].filter(stop => stop <= length);
      return stops.find(stop => Math.abs(s - stop) < length * .007) ?? s;
    }
    slider.addEventListener('input', () => select(exact(slider.valueAsNumber * length)));
    slider.addEventListener('keydown', event => {
      if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        select(event.key === 'Home' ? 0 : length);
        return;
      }
      const direction = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
      if (!direction) return;
      event.preventDefault();
      select(within(slider.valueAsNumber * length + direction * length / 100, 0, length));
    });
  }

  let realS = midpoint;
  let mode = 'cos';
  const realSlider = real.querySelector('[data-phase-slider]');
  const modeButtons = [...real.querySelectorAll('[data-phase-mode]')];
  const realZone = canvasRenderer(real, '[data-phase-zone]', (ctx, w, h, c) => zone(ctx, w, h, c, path.at(realS), false));

  function realSpace(ctx, w, h, c) {
    const kx = path.at(realS)[0];
    const wave = mode === 'cos' ? Math.cos : Math.sin;
    const xMin = 13;
    const xMax = w - 14;
    const amplitude = h * .155;
    const xScale = (xMax - xMin) / 7.1;
    const centerX = (xMin + xMax) / 2;
    const atomY = h * .31;
    const fieldBottom = h * .55;
    const waveMid = h * .735;
    const latticeScaleY = Math.min(xScale, h * .235);
    const atomSize = within(w / 56, 5, 9);
    const px = x => centerX + x * xScale;
    const py = value => waveMid - amplitude * value;
    const field = ctx.createLinearGradient(xMin, 0, xMax, 0);
    for (let i = 0; i <= 64; i++) {
      const p = i / 64;
      const val = wave(kx * (p - .5) * 7.1);
      const color = val < 0 ? c.phases[0] : c.phases[1];
      const strength = Math.abs(val) * (val < 0 ? 49 : 54);
      field.addColorStop(p, 'color-mix(in srgb, ' + color + ' ' + strength + '%, ' + c.paper + ')');
    }
    ctx.fillStyle = field;
    ctx.fillRect(xMin, 0, xMax - xMin, fieldBottom);
    for (const level of [-1, 0, 1]) {
      const y = py(level);
      line(ctx, [[xMin, y], [xMax, y]], level === 0 ? c.axis : c.rule);
      text(ctx, level > 0 ? '+1' : tidy(level), xMin - 4, y, c.muted, 'right', 'number');
    }
    arrow(ctx, [xMin, waveMid], [xMax + 3, waveMid], c.axis, 1, 7);
    text(ctx, 'x', w - 2, waveMid + 5, c.muted, 'right', 'variable');
    const a = [centerX, atomY];
    const coords = bonds.map(([x, y]) => [px(x), atomY - y * latticeScaleY]);
    const samples = Array.from({ length: 97 }, (_, i) => {
      const x = (i / 96 - .5) * 7.1;
      return [px(x), py(wave(kx * x))];
    });
    line(ctx, samples, c.ink, 1.8);
    coords.forEach((end, j) => {
      const factor = wave(kx * bonds[j][0]);
      const x = end[0];
      ctx.setLineDash([3, 3]);
      line(ctx, [[x, (j ? end[1] : a[1]) + atomSize], [x, py(factor)]], c.axis, .85);
      ctx.setLineDash([]);
      disk(ctx, [x, py(factor)], 3.75, c.phases[j], c.paper);
      text(ctx, siteName(j), x, h - 12, c.ink);
      const dx = end[0] - a[0], dy = end[1] - a[1];
      const dist = Math.hypot(dx, dy) || 1;
      const startGap = Math.min(atomSize + 2, dist * .4);
      const endGap = Math.min(atomSize + 3.5, dist * .4);
      arrow(ctx, [a[0] + dx * startGap / dist, a[1] + dy * startGap / dist],
        [end[0] - dx * endGap / dist, end[1] - dy * endGap / dist], c.phases[j], 2, 8);
      disk(ctx, end, atomSize, c.atomB, c.paper);
      const align = j === 2 ? 'right' : 'left';
      const dxLabel = j === 2 ? -atomSize - 5 : atomSize + 5;
      text(ctx, siteName(j), x + dxLabel, end[1] - 3, c.ink, align, 'identifier', 'label');
      const theta = Math.round(kx * bonds[j][0] * 180 / Math.PI);
      const angle = [...type.variable('θ', j + 1), { text: ' = ' + signed(theta), role: 'math' },
        { text: '∘', role: 'math', sup: true, script: true }];
      text(ctx, angle, x + dxLabel, end[1] + 10, c.phases[j], align);
    });
    disk(ctx, a, atomSize, c.atomA, c.paper);
    text(ctx, 'A', a[0] + atomSize + 5, a[1] - 3, c.ink, 'left', 'identifier', 'label');
  }

  const realPlot = canvasRenderer(real, '[data-phase-plot]', realSpace);
  function renderReal() {
    setLocation(real, realSlider, realS, realS / gammaK);
    const isReal = mode === 'cos';
    real.querySelector('[data-phase-component]').textContent = lang()
      ? '位相因子の' + (isReal ? '実部' : '虚部')
      : (isReal ? 'Real' : 'Imaginary') + ' part';
    real.querySelector('[data-phase-note]').textContent = lang()
      ? isReal ? 'B₂とB₃は位相の符号が逆でも、実部は等しい。' : 'B₂とB₃の虚部は大きさが等しく、符号が反対になる。'
      : isReal ? 'B₂ and B₃ have opposite phases and equal real parts.' : 'B₂ and B₃ have equal and opposite imaginary parts.';
    real.querySelector('[data-phase-plot]').setAttribute('aria-label', lang()
      ? (isReal ? '実部' : '虚部') + 'の曲線と三つのBサイトの値'
      : (isReal ? 'Real' : 'Imaginary') + ' component with samples at the three B sites');
    modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.phaseMode === mode)));
    real.querySelectorAll('[data-phase-wave-form]').forEach(label => {
      label.hidden = label.dataset.phaseWaveForm !== mode;
    });
    realZone();
    realPlot();
  }

  modeButtons.forEach(button => button.addEventListener('click', () => {
    mode = button.dataset.phaseMode;
    renderReal();
  }));
  bindRange(realSlider, gammaK, pathState.set);

  const complexSlider = complex.querySelector('[data-phase-slider]');
  const complexMap = complex.querySelector('[data-phase-zone]');
  const kprimeButton = complex.querySelector('[data-phase-kprime]');
  let independentK = null;
  const complexK = () => independentK ?? path.at(pathState.get());
  const complexZone = canvasRenderer(complex, '[data-phase-zone]', (ctx, w, h, c) => zone(ctx, w, h, c, complexK(), true));

  function chooseIndependent(k) {
    independentK = k;
    renderComplex(pathState.get());
  }

  kprimeButton.addEventListener('click', () => chooseIndependent(points.Kprime));
  let mapPointer = null;
  function pickWavevector(event) {
    const { left, top, width, height } = complexMap.getBoundingClientRect();
    const scale = zoneScale(width, height);
    if (scale <= 0) return;
    const k = [(event.clientX - left - width / 2) / scale, (height / 2 - event.clientY + top) / scale];
    if (Math.hypot(k[0] - points.Kprime[0], k[1]) * scale < 6) {
      chooseIndependent(points.Kprime);
      return;
    }
    const node = path.nodes.slice(0, 3).findIndex(([x, y]) => Math.hypot(k[0] - x, k[1] - y) * scale < 5);
    if (node >= 0) {
      pathState.set(path.breaks[node]);
      return;
    }
    if (!model.insideBZ(k)) return;

    // Snap to the drawn line inside its hit area; arbitrary choices elsewhere remain local.
    for (let leg = 0; leg < 3; leg++) {
      const [x, y] = path.nodes[leg];
      const [nextX, nextY] = path.nodes[leg + 1];
      const dx = nextX - x, dy = nextY - y;
      const f = within(((k[0] - x) * dx + (k[1] - y) * dy) / (dx * dx + dy * dy), 0, 1);
      if (Math.hypot(k[0] - x - dx * f, k[1] - y - dy * f) * scale < 2.5) {
        pathState.set(path.breaks[leg] + f * (path.breaks[leg + 1] - path.breaks[leg]));
        return;
      }
    }
    chooseIndependent(k);
  }

  complexMap.addEventListener('pointerdown', event => {
    if (event.button !== 0 || mapPointer !== null) return;
    mapPointer = event.pointerId;
    complexMap.setPointerCapture(mapPointer);
    pickWavevector(event);
  });
  complexMap.addEventListener('pointermove', event => {
    if (event.pointerId === mapPointer) pickWavevector(event);
  });
  complexMap.addEventListener('lostpointercapture', () => { mapPointer = null; });

  function phasors(ctx, w, h, c) {
    const result = model.evaluate(complexK());
    const left = w < 225 ? 19 : 25;
    const bottom = h - 17;
    let xMin = 0, xMax = 3, yMin = 0, yMax = 2;
    if (independentK) {
      let re = 0, im = 0;
      for (const term of result.terms) {
        re += term.re;
        im += term.im;
        xMin = Math.min(xMin, Math.floor(re + 1e-9));
        xMax = Math.max(xMax, Math.ceil(re - 1e-9));
        yMin = Math.min(yMin, Math.floor(im + 1e-9));
        yMax = Math.max(yMax, Math.ceil(im - 1e-9));
      }
    }
    const scale = Math.min((w - left - 21) / (xMax - xMin + .13), (bottom - 13) / (yMax - yMin + .02));
    const p = (x, y) => [left + scale * (x - xMin), bottom - scale * (y - yMin)];
    const [zeroX, zeroY] = p(0, 0);
    for (let x = xMin; x <= xMax; x++) {
      line(ctx, [p(x, yMin), p(x, yMax)], c.rule);
      text(ctx, tidy(x), p(x, 0)[0], bottom + 10, c.muted, 'center', 'number');
    }
    for (let y = yMin; y <= yMax; y++) {
      if (!y) continue;
      line(ctx, [p(xMin, y), p(xMax, y)], c.rule);
      text(ctx, tidy(y), left - 7, p(0, y)[1], c.muted, 'right', 'number');
    }
    arrow(ctx, [left - 8, zeroY], [w - 14, zeroY], c.axis, 1.1, 8);
    arrow(ctx, [zeroX, bottom + 6], [zeroX, 6], c.axis, 1.1, 8);
    text(ctx, 'Re', w - 1, zeroY, c.muted, 'right');
    text(ctx, 'Im', zeroX + 7, 7, c.muted, 'left');

    let x = 0, y = 0;
    const angles = [Math.min(13, scale * .19), Math.min(16, scale * .23), Math.min(16, scale * .23)];
    const endpointRadius = 4.15;
    const end = p(result.re, result.im);
    const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const vectors = result.terms.map(({ re, im, angle }) => {
      const from = p(x, y), to = p(x += re, y += im);
      return { from, to, angle };
    });
    vectors.forEach(({ from, angle }, j) => {
      const radius = angles[j];
      if (Math.abs(angle) > .025) {
        ctx.setLineDash([2, 3]);
        line(ctx, [from, [from[0] + radius * 1.9, from[1]]], c.axis, .85);
        ctx.setLineDash([]);
        ctx.strokeStyle = c.phases[j];
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(...from, radius, 0, -angle, angle > 0);
        ctx.stroke();
      }
    });
    const heads = [];
    vectors.forEach(({ from, to }, j) => {
      const tipGap = Math.max(0, endpointRadius + 2.25 - distance(to, end));
      const shape = arrowShape(from, to, 2.9, within(scale * .24, 7, 12), tipGap);
      if (!shape) return;
      // The last two phasors retrace the same segment at M. Expose both
      // shaft colours while keeping their tips at opposite ends of the segment.
      const retraces = vectors.slice(0, j).some(other => distance(from, other.to) < 2 && distance(to, other.from) < 2);
      if (retraces) ctx.setLineDash([4, 3]);
      line(ctx, shape.shaft, c.phases[j], 2.9);
      ctx.setLineDash([]);
      heads.push({ triangle: shape.triangle, color: c.phases[j] });
    });
    disk(ctx, p(0, 0), 2.45, c.ink);
    disk(ctx, end, endpointRadius, c.selection, c.paper);
    // Separating the passes keeps the next shaft, phase arc and end marker
    // from obscuring the arrowheads at shared phasor joints.
    heads.forEach(({ triangle, color }) => paintArrowhead(ctx, triangle, color, c.paper));
    const rightSide = end[0] + 28 < w;
    text(ctx, 'f', end[0] + (rightSide ? 8 : -8), end[1] - 10, c.selection, rightSide ? 'left' : 'right', 'variable', 'symbol');
  }

  const complexPlot = canvasRenderer(complex, '[data-phase-plot]', phasors);
  const stops = [...complex.querySelectorAll('[data-phase-stop]')];
  stops.forEach((button, i) => {
    button.style.left = (100 * path.breaks[i] / path.length) + '%';
    button.addEventListener('click', () => pathState.set(path.breaks[i]));
  });

  function displayComplex(result) {
    const re = Math.round(result.re * 100) / 100;
    const im = Math.round(result.im * 100) / 100;
    if (!im) return tidy(re);
    const imagTerm = (Math.abs(im) === 1 ? '' : tidy(Math.abs(im))) + 'i';
    return re ? tidy(re) + (im > 0 ? ' + ' : ' − ') + imagTerm : (im < 0 ? '−' : '') + imagTerm;
  }

  function renderComplex(s) {
    const result = model.evaluate(complexK());
    const isKprime = independentK !== null && near(independentK[0], points.Kprime[0]) && near(independentK[1], 0);
    const outside = lang() ? (isKprime ? 'K′点（経路外）' : '経路外') : (isKprime ? 'K′ (off the path)' : 'Off the path');
    setLocation(complex, complexSlider, s, s / path.length, independentK ? outside : undefined);
    kprimeButton.setAttribute('aria-pressed', String(isKprime));
    kprimeButton.setAttribute('aria-label', lang() ? '経路外の K′ 点を選択' : 'Select K′ off the path');
    stops.forEach((button, i) => button.setAttribute('aria-pressed', String(!independentK && near(s, path.breaks[i]))));
    stops[0].setAttribute('aria-label', lang() ? '出発点 Γ' : 'Initial Gamma');
    stops[3].setAttribute('aria-label', lang() ? '終点 Γ' : 'Final Gamma');
    complex.querySelectorAll('[data-phase-angle]').forEach((el, j) => {
      el.textContent = signed(Math.round(result.terms[j].angle * 180 / Math.PI)) + '°';
    });
    const displayed = displayComplex(result);
    const complexValue = complex.querySelector('[data-phase-value]');
    if (displayed.endsWith('i')) {
      const unit = document.createElement('em');
      unit.textContent = 'i';
      complexValue.replaceChildren(displayed.slice(0, -1), unit);
    } else {
      complexValue.textContent = displayed;
    }
    complex.querySelector('[data-phase-meter]').value = result.magnitude;
    complex.querySelector('[data-phase-magnitude]').textContent = tidy(result.magnitude);
    complex.querySelector('[data-phase-plot]').setAttribute('aria-label', (lang() ? '複素平面の三つの位相因子の和 ' : 'Sum of the three phase factors in the complex plane ') + 'f = ' + displayed);
    const note = complex.querySelector('[data-phase-note]');
    if (independentK) {
      note.textContent = lang()
        ? '経路外の波数をここで調べる。下の分散図は経路上の位置を保つ。'
        : 'Explore an off-path wavevector here. The plots below retain their position on the route.';
    } else if (near(s, midpoint)) {
      note.textContent = lang() ? '2本目と3本目の虚部が打ち消し合い、和は2になる。' : 'The imaginary parts of the second and third arrows cancel, giving a sum of 2.';
    } else if (result.degenerate) {
      note.textContent = lang() ? 'K点では3本が閉じた三角形を描き、和は0になる。' : 'At K, the three arrows form a closed triangle and sum to zero.';
    } else if (s <= gammaK + 1e-8) {
      note.textContent = lang() ? 'Γ–K上では虚部が打ち消し合い、和は実数になる。' : 'Along Γ–K, the imaginary parts cancel and the sum is real.';
    } else if (near(s, path.breaks[2])) {
      note.textContent = lang() ? 'M点での和は複素数で、原点から終点までの長さは1になる。' : 'At M, the sum is complex and its endpoint is one unit from the origin.';
    } else {
      note.textContent = lang() ? '構造因子の大きさは、原点から終点までの距離に等しい。' : 'The magnitude of the structure factor is the distance from the origin to the endpoint.';
    }
    complexZone();
    complexPlot();
  }

  bindRange(complexSlider, path.length, pathState.set);
  function sync(s) {
    independentK = null;
    if (s <= gammaK + 1e-8) realS = within(s, 0, gammaK);
    renderReal();
    renderComplex(s);
  }

  pathState.subscribe(sync);
  new MutationObserver(() => {
    renderReal();
    renderComplex(pathState.get());
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-lang', 'lang'],
  });
})();
