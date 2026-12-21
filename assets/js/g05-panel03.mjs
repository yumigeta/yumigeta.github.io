const svgNamespace = 'http://www.w3.org/2000/svg';
const tau = 2 * Math.PI;
const loBranch = 5;
const atomCount = 7;
const displayPeriod = 7200;
const arrowMagnification = 5;
const phaseTolerance = 5e-6;
const compactWidth = 490;
const colors = {
  ink: 'var(--g05-quiet)',
  red: 'var(--g05-a)',
  blue: 'var(--g05-blue)',
  brown: 'var(--g05-accent)',
  line: 'var(--g05-line)',
  neutral: 'var(--g05-neutral)',
  paper: 'var(--g05-paper)',
  selection: 'color-mix(in srgb, var(--g05-accent) 12%, var(--g05-paper))',
  selectionEdge: 'color-mix(in srgb, var(--g05-accent) 32%, var(--g05-paper))',
};

const format = (value, places = 3) => Number(value.toFixed(places));
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const degrees = radians => format(radians * 360 / tau, 1);
const phaseTurns = (index, stepLag) => index * stepLag / tau;
const inPhase = (index, stepLag) => {
  const turns = phaseTurns(index, stepLag);
  return Math.abs(turns - Math.round(turns)) * tau < phaseTolerance;
};

function attrs(node, attributes) {
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

function svg(parent, name, attributes = {}) {
  const node = parent.ownerDocument.createElementNS(svgNamespace, name);
  parent.append(attrs(node, attributes));
  return node;
}

function line(parent, x1, y1, x2, y2, stroke, width, extra = {}) {
  return svg(parent, 'line', { x1, y1, x2, y2, stroke, 'stroke-width': width, ...extra });
}

function text(parent, x, y, size, content, extra = {}) {
  const node = svg(parent, 'text', { x, y, 'font-size': size, fill: colors.ink, 'text-anchor': 'middle', ...extra });
  node.textContent = content;
  return node;
}

function notationText(parent, x, y, size, runs, extra = {}) {
  const label = text(parent, x, y, size, '', extra);
  for (const run of runs) {
    if (typeof run === 'string') label.append(run);
    else svg(label, 'tspan', { class: run[1] }).textContent = run[0];
  }
}

function atomText(parent, x, y, index, size, extra = {}) {
  const label = text(parent, x, y, size, 'A', { class: 'g05-atom-id', fill: colors.red, ...extra });
  svg(label, 'tspan', { dy: .22 * size, 'font-size': .735 * size }).textContent = index;
}

function figureGeometry(small) {
  const unit = small ? 21.6 : 43;
  const top = small ? 44 : 75;
  const dy = 1.5 * unit;
  const bottom = top + (atomCount - 1) * dy;
  return {
    small, unit, dy, top, bottom, scale: unit / 43,
    width: small ? 380 : 820,
    height: bottom + (small ? 32 : 52),
    originX: small ? 22 : 54,
    edge: small ? 153 : 349,
    divider: small ? 155 : 351,
    labels: small ? 169 : 382,
    start: small ? 188 : 413,
    end: small ? 329 : 720,
    angles: small ? 357 : 778,
    amplitude: small ? 10.5 : 20,
  };
}

function latticeSites(geometry, model) {
  const { unit, top, bottom, originX, edge } = geometry;
  const bondLength = Math.hypot(...model.tau[1].map((offset, axis) => offset - model.tau[0][axis]));
  const sites = new Map();
  const tracked = [];
  const bonds = [];
  for (let m = -10; m <= 10; m++) {
    for (let n = -10; n <= 10; n++) {
      const cell = [m, -n];
      for (let sub = 0; sub < 2; sub++) {
        const vector = model.tau[sub].map((offset, axis) =>
          offset + m * model.lattice[0][axis] - n * model.lattice[1][axis]);
        const x = originX + unit * vector[0] / bondLength;
        const y = top - unit * vector[1] / bondLength;
        if (x < -unit || x > edge + unit || y < top - 1.85 * unit || y > bottom + 1.85 * unit) continue;
        const focus = m === 0 && sub === 0 && n >= 0 && n < atomCount;
        const site = { m, n, sub, cell, x, y, focus };
        sites.set([m, n, sub].join(), site);
        if (focus) tracked[n] = site;
      }
    }
  }
  for (const site of sites.values()) {
    if (site.sub) continue;
    for (const key of [[site.m, site.n, 1], [site.m - 1, site.n, 1], [site.m, site.n + 1, 1]]) {
      const neighbor = sites.get(key.join());
      if (neighbor) bonds.push([site, neighbor]);
    }
  }
  return { sites: [...sites.values()], tracked, bonds };
}

function diagramDefs(chart, geometry) {
  const defs = svg(chart, 'defs');
  const sphere = svg(defs, 'radialGradient', { id: 'g05p3-carbon', cx: '.27', cy: '.22', r: '.82' });
  svg(sphere, 'stop', { offset: 0, 'stop-color': 'var(--g05-neutral)' });
  svg(sphere, 'stop', { offset: '.38', 'stop-color': 'var(--g05-quiet)' });
  svg(sphere, 'stop', { offset: 1, 'stop-color': 'var(--ink)' });
  const clip = svg(defs, 'clipPath', { id: 'g05p3-lattice-clip' });
  const clipY = geometry.top - .86 * geometry.dy;
  const clipHeight = (atomCount - 1 + 1.68) * geometry.dy;
  svg(clip, 'rect', { x: 0, y: clipY, width: geometry.edge, height: clipHeight });
  const fade = svg(defs, 'linearGradient', { id: 'g05p3-lattice-fade' });
  for (const [offset, opacity] of [[0, 0.25], [.11, 1], [.88, 1], [1, .25]]) {
    svg(fade, 'stop', { offset, 'stop-color': 'white', 'stop-opacity': opacity });
  }
  const verticalFade = svg(defs, 'linearGradient', { id: 'g05p3-lattice-vertical', x1: 0, y1: 0, x2: 0, y2: 1 });
  for (const [offset, opacity] of [[0, .93], [.17, 0], [.83, 0], [1, .93]]) {
    svg(verticalFade, 'stop', { offset, 'stop-color': colors.paper, 'stop-opacity': opacity });
  }
  const mask = svg(defs, 'mask', { id: 'g05p3-lattice-mask', maskUnits: 'userSpaceOnUse' });
  svg(mask, 'rect', { x: 0, y: clipY, width: geometry.edge, height: clipHeight, fill: 'url(#g05p3-lattice-fade)' });
  for (const [id, color, size] of [['step-tip', colors.brown, 7], ['axis-tip', colors.blue, 8]]) {
    const marker = svg(defs, 'marker', {
      id: 'g05p3-' + id, viewBox: '0 0 8 8', markerWidth: size * geometry.scale,
      markerHeight: size * geometry.scale, refX: 7, refY: 4, orient: 'auto', markerUnits: 'userSpaceOnUse',
    });
    svg(marker, 'path', { d: 'M0 0 L8 4 L0 8 Z', fill: color });
  }
}

function buildPlot(chart, model, ja, small) {
  chart.replaceChildren();
  const g = figureGeometry(small);
  const { tracked, sites, bonds } = latticeSites(g, model);
  const { scale, start, end, amplitude, dy } = g;
  const graphWidth = end - start;
  const topY = g.top - .47 * dy;
  const lowY = g.bottom + .46 * dy;
  attrs(chart, { viewBox: '0 0 ' + g.width + ' ' + g.height });
  const title = svg(chart, 'title');
  title.textContent = ja ? '原子の面内振動とx方向の変位の時間変化' : 'In-plane motion and x displacement over time';
  diagramDefs(chart, g);

  line(chart, g.divider, 4, g.divider, g.height - 5, colors.line, .95);
  const rows = tracked.map(site => svg(chart, 'rect', {
    x: g.divider + 5 * scale, y: site.y - .43 * dy, width: g.width - g.divider - 6 * scale,
    height: .86 * dy, rx: 8 * scale, fill: colors.selection, stroke: colors.selectionEdge,
    'stroke-width': small ? .7 : 1, 'data-match': site.n,
  }));
  for (const site of tracked) line(chart, site.x + 27 * scale, site.y, g.divider - 2 * scale, site.y,
    colors.line, 1.28 * scale, { 'stroke-dasharray': small ? '1.7 2.1' : '3 4' });

  const clipped = svg(chart, 'g', { 'clip-path': 'url(#g05p3-lattice-clip)' });
  const background = svg(clipped, 'g', { mask: 'url(#g05p3-lattice-mask)' });
  const bondPaths = [[colors.ink, 4.2, 0], [colors.neutral, 2.8, -.22], [colors.line, 1.1, -.65]]
    .map(([stroke, width, lift]) => svg(background, 'path', {
      stroke, fill: 'none', opacity: .72, 'stroke-width': width * scale, 'stroke-linecap': 'round',
      transform: 'translate(0 ' + lift * scale + ')',
    }));
  for (const site of sites) {
    if (site.focus) continue;
    site.graphic = svg(background, 'circle', { r: 7 * scale, fill: 'url(#g05p3-carbon)', opacity: .76 });
  }

  svg(clipped, 'rect', { x: 0, y: g.top - .86 * dy, width: g.edge, height: (atomCount - 1 + 1.68) * dy,
    fill: 'url(#g05p3-lattice-vertical)' });
  line(chart, tracked[0].x, tracked[0].y, tracked.at(-1).x, tracked.at(-1).y,
    colors.selectionEdge, 23 * scale, { opacity: .34, 'stroke-linecap': 'round' });
  for (let index = 0; index < atomCount - 1; index++) {
    const a = tracked[index];
    const b = tracked[index + 1];
    const trim = .24;
    line(chart, a.x + trim * (b.x - a.x), a.y + trim * (b.y - a.y),
      b.x - trim * (b.x - a.x), b.y - trim * (b.y - a.y), colors.brown, 1.9 * scale, {
        'stroke-dasharray': format(4.8 * scale) + ' ' + format(3.1 * scale),
        'marker-end': 'url(#g05p3-step-tip)',
      });
  }
  const atomMatches = tracked.map(site => svg(chart, 'rect', {
    x: site.x - 19 * scale, y: site.y - 18.5 * scale, width: 38 * scale, height: 37 * scale,
    rx: 11 * scale, fill: colors.selection, 'fill-opacity': .94,
    stroke: colors.selectionEdge, 'stroke-width': 1.45 * scale, 'data-atom-match': site.n,
  }));
  const xAxis = small ? 86 : 209;
  const axisY = small ? 17 : 29;
  const axisLength = small ? 39 : 75;
  svg(chart, 'rect', { x: xAxis - 10, y: axisY - (small ? 13 : 22), width: axisLength + (small ? 36 : 50),
    height: small ? 26 : 38, rx: 5, fill: colors.paper, 'fill-opacity': .96 });
  line(chart, xAxis, axisY, xAxis + axisLength, axisY, colors.blue, small ? 1.6 : 2.2,
    { 'marker-end': 'url(#g05p3-axis-tip)' });
  notationText(chart, xAxis + axisLength + (small ? 14 : 21), axisY + 5, small ? 14 : 21,
    ['+', ['x', 'rp-variable']], { fill: colors.blue });
  if (!small) {
    notationText(chart, xAxis + axisLength / 2, axisY - 7, 16,
      [['Γ', 'rp-point'], ' → ', ['K', 'rp-point']], { fill: colors.blue });
  }

  for (const site of tracked) {
    site.graphic = svg(chart, 'g', { 'data-a': site.n });
    svg(site.graphic, 'circle', { r: 10.5 * scale, fill: colors.paper, stroke: colors.red, 'stroke-width': 1.85 * scale });
    svg(site.graphic, 'circle', { r: 8.75 * scale, fill: 'url(#g05p3-carbon)' });
    atomText(chart, site.x - 12 * scale, site.y + (small ? 18 : 32), site.n, small ? 14 : 21.5,
      { stroke: colors.paper, 'stroke-width': small ? 2.6 : 4.8, 'paint-order': 'stroke', 'stroke-linejoin': 'round' });
  }
  for (const site of tracked) {
    const anchored = svg(chart, 'g', { transform: 'translate(' + site.x + ' ' + site.y + ')' });
    site.arrow = svg(anchored, 'path', {
      fill: colors.red, stroke: colors.paper, 'stroke-width': 2.55 * scale,
      'stroke-linejoin': 'round', 'paint-order': 'stroke', 'data-arrow': site.n,
    });
    svg(anchored, 'circle', { r: 2.85 * scale, fill: colors.paper, stroke: colors.ink, 'stroke-width': 1.36 * scale });
  }

  for (const fraction of [0, .25, .5, .75, 1]) {
    const x = start + graphWidth * fraction;
    const boundary = fraction === 0 || fraction === 1;
    line(chart, x, topY, x, lowY, boundary ? colors.neutral : colors.line, small ? .85 : 1.15,
      boundary ? {} : { 'stroke-dasharray': '3 4' });
  }
  const timeLabelY = g.top - (small ? 22 : 46);
  const period = ['T', 'rp-variable'];
  for (const [fraction, label] of [[0, ['0']], [.5, [period, '/2']], [1, [period]]]) {
    notationText(chart, start + graphWidth * fraction, timeLabelY, small ? 14 : 20, label);
  }
  if (!small) atomText(chart, g.angles - (ja ? 13 : 7), timeLabelY - 10, 0, 17, { fill: colors.ink });
  text(chart, g.angles, timeLabelY + (small ? 0 : 9), small ? 13 : 16,
    ja ? '位相差' : small ? 'Lag' : 'Phase lag');
  const waves = [];
  const angles = [];
  for (const site of tracked) {
    line(chart, start, site.y, end, site.y, colors.neutral, small ? .58 : .8, { opacity: .6 });
    atomText(chart, g.labels, site.y + (small ? 4 : 6), site.n, small ? 15.9 : 22.8);
    angles.push(text(chart, g.angles, site.y + (small ? 4 : 6), small ? 13.8 : 19.7, ''));
    waves.push(svg(chart, 'path', {
      'data-wave': site.n, stroke: colors.red, fill: 'none',
      'stroke-width': small ? 1.95 : 2.75, 'stroke-linecap': 'round',
    }));
  }
  const peaks = svg(chart, 'g', { class: 'g05p3-peaks' });
  const cursor = svg(chart, 'g', { class: 'g05p3-cursor' });
  line(cursor, 0, topY - 3, 0, lowY + 1, colors.blue, small ? 1.4 : 1.95);
  svg(cursor, 'path', {
    fill: colors.blue,
    d: 'M' + (-6 * scale) + ' ' + (topY - 6 * scale) + 'h' + (12 * scale) + 'l' + (-6 * scale) + ' ' + 7 * scale + 'Z',
  });
  const dots = tracked.map(site => svg(cursor, 'circle', {
    cx: 0, cy: site.y, r: small ? 3.35 : 4.9, fill: colors.blue,
    stroke: colors.paper, 'stroke-width': small ? 1.05 : 1.65,
  }));
  notationText(chart, (start + end) / 2, lowY + (small ? 15 : 21), small ? 13 : 17.5,
    [ja ? '時刻 ' : 'Time ', ['t', 'rp-variable']]);
  if (!small) {
    text(chart, start - 10, g.top - amplitude + 5, 15.5, '+');
    text(chart, start - 10, g.top + amplitude + 5, 15.5, '−');
  }
  svg(chart, 'rect', {
    id: 'g05p3-scrub', x: start - 6, y: topY, width: graphWidth + 12,
    height: lowY - topY, fill: 'transparent',
  });

  return { ...g, tracked, sites, bonds, rows, atomMatches, waves, angles, peaks, cursor, dots, bondPaths, graphWidth };
}

function plotPhase(plot, stepLag) {
  const { tracked, start, graphWidth, amplitude, angles, rows, atomMatches, waves, peaks, small } = plot;
  peaks.replaceChildren();
  const last = tracked.length - 1;
  const lagTurns = stepLag / tau;
  if (lagTurns > phaseTolerance) {
    for (let turn = 0; turn < Math.ceil(last * lagTurns - phaseTolerance); turn++) {
      const first = turn / lagTurns;
      const end = Math.min(last, (turn + 1) / lagTurns);
      line(peaks, start, plot.top + plot.dy * first - amplitude,
        start + graphWidth * (end * lagTurns - turn), plot.top + plot.dy * end - amplitude,
        colors.brown, small ? 1.15 : 1.65, { 'stroke-dasharray': small ? '3 3' : '5 5', opacity: .75 });
    }
  }
  for (const site of tracked) {
    const n = site.n;
    const matches = inPhase(n, stepLag);
    rows[n].style.display = atomMatches[n].style.display = matches ? '' : 'none';
    angles[n].textContent = degrees(n * stepLag) + '°';
    attrs(angles[n], { fill: matches ? colors.brown : colors.ink, 'font-weight': matches ? 700 : 400 });
    const points = Array.from({ length: 121 }, (_, sample) => {
      const fraction = sample / 120;
      return (sample ? 'L' : 'M') + format(start + graphWidth * fraction) + ' ' +
        format(site.y - amplitude * Math.cos(tau * fraction - n * stepLag));
    });
    waves[n].setAttribute('d', points.join(''));
    const turns = phaseTurns(n, stepLag);
    for (const fraction of matches ? [0, 1] : [turns - Math.floor(turns)]) {
      svg(peaks, 'circle', {
        cx: start + graphWidth * fraction, cy: site.y - amplitude, r: small ? 3.9 : 5.7,
        fill: colors.brown, stroke: colors.paper, 'stroke-width': small ? 1.2 : 1.7,
        'data-peak': n,
      });
    }
  }
}

function drawArrow(arrow, distance, scale) {
  const length = Math.abs(distance);
  if (length < .04 * scale) {
    arrow.removeAttribute('d');
    return;
  }
  const head = Math.min(10.4 * scale, .53 * length);
  const neck = format(distance - Math.sign(distance) * head);
  const shaft = format(Math.min(2.15 * scale, .43 * head));
  const wing = format(.575 * head);
  arrow.setAttribute('d', 'M0 -' + shaft + 'H' + neck + 'V-' + wing + 'L' + format(distance) +
    ' 0L' + neck + ' ' + wing + 'V' + shaft + 'H0Z');
}

function renderMotion(plot, model, mode, offset, peakX, time) {
  const scale = plot.scale * 6.85 / peakX;
  const phase = tau * time + offset;
  const cached = new Map();
  for (const site of plot.sites) {
    const key = site.cell.join();
    if (!cached.has(key)) cached.set(key, model.displacement(mode, site.cell, phase, 1));
    const [x, y] = cached.get(key)[site.sub];
    site.px = format(site.x + scale * x);
    site.py = format(site.y - scale * y);
    if (site.focus) {
      site.graphic.setAttribute('transform', 'translate(' + site.px + ' ' + site.py + ')');
      drawArrow(site.arrow, arrowMagnification * scale * x, plot.scale);
      plot.dots[site.n].setAttribute('cy', format(site.y - plot.amplitude * x / peakX));
    } else {
      attrs(site.graphic, { cx: site.px, cy: site.py });
    }
  }
  const d = plot.bonds.map(([a, b]) => 'M' + a.px + ' ' + a.py + 'L' + b.px + ' ' + b.py).join('');
  for (const path of plot.bondPaths) path.setAttribute('d', d);
  plot.cursor.setAttribute('transform', 'translate(' + format(plot.start + time * plot.graphWidth) + ' 0)');
}

const point = name => '<span class="rp-point">' + name + '</span>';
const scalar = name => '<i class="rp-variable">' + name + '</i>';
const atom = index => '<span class="g05-atom-id">A<sub>' + index + '</sub></span>';

function readDuration(fraction, precision = 3, maxDenominator = 18) {
  for (let denominator = 1; denominator <= maxDenominator; denominator++) {
    const numerator = Math.round(fraction * denominator);
    if (Math.abs(fraction - numerator / denominator) > 1e-6) continue;
    if (numerator === 0) return '0';
    if (denominator === 1) return scalar('T');
    return (numerator === 1 ? '' : numerator) + scalar('T') + '/' + denominator;
  }
  return fraction.toFixed(precision) + ' ' + scalar('T');
}

export function mountPanel03(root, model) {
  const doc = root.ownerDocument;
  const browser = doc.defaultView;
  const find = id => root.querySelector('#g05p3-' + id);
  const chart = find('plot');
  const wave = find('q');
  const slider = find('time');
  const play = find('play');
  const [gamma, k] = model.pathLabels.map(point => point.index);
  const midpoint = model.nearestQ(model.points[k].distance_nm_inv / 2);
  const presets = [...root.querySelectorAll('[data-q]')];
  [gamma, midpoint, k].forEach((index, i) => { presets[i].dataset.q = String(index); });
  wave.min = gamma;
  wave.max = k;
  let qIndex = midpoint;
  let time = 0;
  let job = null;
  let plot, mode, offset, peakX, stepLag;
  let summary = '';
  let drag = null;

  const isJapanese = () => (doc.documentElement.dataset.lang || doc.documentElement.lang).startsWith('ja');
  const copy = (ja, en) => isJapanese() ? ja : en;
  const updateHtml = (node, value) => {
    if (node.innerHTML !== value) node.innerHTML = value;
  };
  const range = (input, percent) => input.style.setProperty('--fill', format(percent, 2) + '%');

  function updateResult() {
    const matches = plot.tracked.filter(({ n }) => inPhase(n, stepLag)).map(({ n }) => n);
    const list = matches.map(atom).join(copy('、', ', '));
    let result;
    if (qIndex === gamma) {
      result = copy(point('Γ') + '点では、<b>すべてのA原子</b>が同位相で振動する。',
        'At ' + point('Γ') + ', <b>all A atoms</b> vibrate in phase.');
      summary = copy('7本の波形が同じ時刻に最大になる。', 'The peaks of all seven traces line up.');
    } else if (matches.length > 1) {
      result = copy('<b>' + list + '</b> が同位相で振動する。', '<b>' + list + '</b> vibrate in phase.');
      const first = matches[1];
      summary = copy('位相は ' + first + ' 歩で一周する（' + degrees(stepLag) + '° × ' + first + ' = 360°）。',
        'The phase advances by one full cycle in ' + first + ' steps (' + degrees(stepLag) + '° × ' + first + ' = 360°).');
    } else {
      result = copy(atom(1) + '〜' + atom(6) + ' の中に、' + atom(0) + ' と同位相の原子はない。',
        'None of ' + atom(1) + '–' + atom(6) + ' vibrates in phase with ' + atom(0) + '.');
      const nearest = clamp(Math.round(tau / stepLag), 1, atomCount - 1);
      const angle = degrees(nearest * stepLag);
      summary = copy(atom(0) + ' と ' + atom(nearest) + ' の位相差は ' + angle + '°。',
        'The phase difference from ' + atom(0) + ' to ' + atom(nearest) + ' is ' + angle + '°.');
    }
    updateHtml(find('out'), result);
  }

  function updateWhy() {
    let why = summary;
    if (job === null && (Math.abs(time - .25) < 1e-6 || Math.abs(time - .75) < 1e-6)) {
      const [, y] = model.displacement(mode, [0, 0], offset + tau * time, 1)[0];
      if (Math.abs(y) < 1e-8) {
        why = copy('A原子は同時に平衡位置を通過する。', 'The A atoms pass through equilibrium together.');
      } else {
        const position = y < 0 ? copy('真下', 'below') : copy('真上', 'above');
        const amplitude = format(100 * Math.hypot(...mode.eigenvector[1]) / Math.hypot(...mode.eigenvector[0]), 1);
        const [xSymbol, ySymbol] = ['x', 'y'].map(scalar);
        why = copy(atom(0) + ' の ' + xSymbol + ' 変位はゼロだが、原子は平衡位置の' + position + 'にある。' +
          ySymbol + ' 方向の振幅は ' + xSymbol + ' 方向の ' + amplitude + '%。',
        atom(0) + ' has zero ' + xSymbol + ' displacement and is ' + position + ' its equilibrium position. ' +
          'Its ' + ySymbol + ' amplitude is ' + amplitude + '% of its ' + xSymbol + ' amplitude.');
      }
    }
    updateHtml(find('why'), why);
  }

  function updateControls() {
    const percent = format(100 * (qIndex - gamma) / (k - gamma), 1);
    const isPreset = [gamma, midpoint, k].includes(qIndex);
    const location = qIndex === gamma ? copy('Γ点', 'Γ') : qIndex === k ? copy('K点', 'K') :
      qIndex === midpoint ? copy('Γ点とK点の中点', 'Γ–K midpoint') : copy('Γ–K間の ' + percent + '%', percent + '% of Γ–K');
    updateHtml(find('pos'), isPreset ? copy('波数の選択', 'Wavevector') : location.replace(/[ΓK]/g, point));
    find('qval').textContent = Math.hypot(...mode.q).toFixed(2);
    find('angle').textContent = degrees(stepLag) + '°';
    wave.value = qIndex;
    wave.setAttribute('aria-label', copy('Γ点からK点までの波数', 'Wavevector from Γ to K'));
    wave.setAttribute('aria-valuetext', location + ', ' + degrees(stepLag) + '°');
    range(wave, percent);
    for (const [i, button] of presets.entries()) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.q) === qIndex));
      button.setAttribute('aria-label', [copy('Γ点', 'Γ'), copy('Γ点とK点の中点', 'Γ–K midpoint'), copy('K点', 'K')][i]);
    }
    const duration = readDuration(stepLag / tau);
    updateHtml(find('lag'), qIndex === gamma
      ? copy(atom(0) + ' と ' + atom(1) + ' は同位相で振動する。', atom(0) + ' and ' + atom(1) + ' vibrate in phase.')
      : copy(atom(1) + ' は ' + atom(0) + ' より ' + duration + ' 遅れる。', atom(1) + ' lags ' + atom(0) + ' by ' + duration + '.'));
    find('zero').setAttribute('aria-label', copy('時刻をゼロに戻す', 'Return to time zero'));
    find('quarter').setAttribute('aria-label', copy('4分の1周期後の状態を表示', 'Show one quarter period'));
    slider.setAttribute('aria-label', copy('表示する時刻を選択', 'Select the displayed time'));
    find('description').textContent = copy(
      '左にグラフェンの面内振動、右にA0からA6までのx方向の変位を示す。明るい背景の原子はA0と同位相で振動する。右のグラフを選ぶと、表示時刻が変わる。',
      'The left diagram shows in-plane motion. The right shows x displacement for A0 through A6. Highlights mark atoms in phase with A0. Select a time on the graph to update the diagram.');
  }

  function updateTime() {
    renderMotion(plot, model, mode, offset, peakX, time);
    slider.value = Math.round(360 * time);
    slider.setAttribute('aria-valuetext', copy('1周期の ' + format(time * 100, 1) + '%', format(time * 100, 1) + '% of one period'));
    range(slider, time * 100);
    root.dataset.phase = String(time);
    updateHtml(find('tval'), job === null ? readDuration(time, 2, 12) : time.toFixed(2) + ' ' + scalar('T'));
  }

  function updatePlay() {
    const playing = job !== null;
    const label = playing ? copy('一時停止', 'Pause') : time === 1 ? copy('もう一度再生', 'Replay') :
      time > 0 ? copy('続きから再生', 'Resume') : copy('1周期分を再生', 'Play one period');
    play.querySelector('[data-play-label]').textContent = label;
    play.setAttribute('aria-label', label);
    play.setAttribute('aria-pressed', String(playing));
    find('symbol').setAttribute('d', playing ? 'M3 2H8V18H3ZM12 2H17V18H12Z' : 'M4 1L18 10L4 19Z');
    updateWhy();
  }

  function stop() {
    if (job !== null) browser.cancelAnimationFrame(job);
    job = null;
  }

  function seek(value) {
    stop();
    time = clamp(value, 0, 1);
    updateTime();
    updatePlay();
  }

  function select(value) {
    stop();
    qIndex = clamp(Number(value), gamma, k);
    mode = model.mode(qIndex, loBranch);
    const [real, imaginary] = mode.eigenvector[0];
    offset = Math.atan2(imaginary, real);
    peakX = model.displacement(mode, [0, 0], offset, 1)[0][0];
    stepLag = -mode.q.reduce((sum, coordinate, axis) => sum + coordinate * model.lattice[1][axis], 0);
    root.dataset.qIndex = String(qIndex);
    root.dataset.branch = String(loBranch);
    root.dataset.phaseLag = String(stepLag);
    plotPhase(plot, stepLag);
    updateControls();
    updateResult();
    updateTime();
    updatePlay();
  }

  function rebuild() {
    plot = buildPlot(chart, model, isJapanese(), chart.parentElement.clientWidth < compactWidth);
    plotPhase(plot, stepLag);
    updateControls();
    updateResult();
    updateTime();
    updatePlay();
  }

  function scrub(event, snap) {
    const point = new browser.DOMPoint(event.clientX, event.clientY).matrixTransform(chart.getScreenCTM().inverse());
    let fraction = (point.x - plot.start) / plot.graphWidth;
    if (snap) {
      const n = Math.round((point.y - plot.top + plot.amplitude) / plot.dy);
      if (n >= 0 && n < atomCount) {
        const turns = phaseTurns(n, stepLag);
        const peak = inPhase(n, stepLag) ? Number(fraction > .5) : turns - Math.floor(turns);
        const dx = point.x - plot.start - peak * plot.graphWidth;
        const dy = point.y - plot.tracked[n].y + plot.amplitude;
        if (Math.hypot(dx, dy) < (plot.small ? 10 : 15)) fraction = peak;
      }
    }
    seek(fraction);
  }

  plot = buildPlot(chart, model, isJapanese(), chart.parentElement.clientWidth < compactWidth);
  select(midpoint);
  for (const button of presets) button.addEventListener('click', () => select(button.dataset.q));
  wave.addEventListener('input', () => select(wave.value));
  slider.addEventListener('input', () => seek(slider.value / 360));
  find('zero').addEventListener('click', () => seek(0));
  find('quarter').addEventListener('click', () => seek(.25));
  play.addEventListener('click', () => {
    if (job !== null) {
      seek(time);
      return;
    }
    if (time >= 1) time = 0;
    const started = browser.performance.now() - time * displayPeriod;
    function frame(now) {
      time = clamp((now - started) / displayPeriod, time, 1);
      if (time >= 1) {
        seek(1);
        return;
      }
      updateTime();
      job = browser.requestAnimationFrame(frame);
    }
    job = browser.requestAnimationFrame(frame);
    updatePlay();
  });
  chart.addEventListener('pointerdown', event => {
    if (event.target.id !== 'g05p3-scrub' || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX };
    chart.setPointerCapture(event.pointerId);
    scrub(event, true);
  });
  chart.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId || (!drag.moved && Math.abs(event.clientX - drag.x) < 2)) return;
    drag.moved = true;
    scrub(event, false);
  });
  for (const type of ['pointerup', 'lostpointercapture', 'pointercancel']) chart.addEventListener(type, () => { drag = null; });
  doc.addEventListener('visibilitychange', () => { if (doc.hidden && job !== null) seek(time); });
  const locale = new MutationObserver(rebuild);
  locale.observe(doc.documentElement, { attributes: true, attributeFilter: ['data-lang', 'lang'] });
  const resize = new ResizeObserver(() => {
    if (plot.small !== (chart.parentElement.clientWidth < compactWidth)) rebuild();
  });
  resize.observe(chart.parentElement);
}
