(() => {
  'use strict';

  const orbitals = document.getElementById('g01-orbital-panel');
  if (orbitals) {
    const buttons = [...orbitals.querySelectorAll('[data-g01-orbitals]')];
    const views = [...orbitals.querySelectorAll('[data-g01-orbital-view]')];
    buttons.forEach(button => button.addEventListener('click', () => {
      const mode = button.dataset.g01Orbitals;
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      views.forEach(view => { view.hidden = view.dataset.g01OrbitalView !== mode; });
    }));
  }

  const panel = document.getElementById('g01-translation-panel');
  if (!panel) return;
  const svg = panel.querySelector('.g01-translation-map');
  const moves = [...panel.querySelectorAll('[data-g01-shift]')];
  const colors = [...panel.querySelectorAll('[data-g01-lattice-color]')];
  const note = panel.querySelector('[data-g01-translation-note]');
  const values = [...panel.querySelectorAll('[data-g01-translation-value]')];
  const tr = (japanese, english) => (document.documentElement.dataset.lang || document.documentElement.lang).startsWith('ja') ? japanese : english;
  const half = Math.sqrt(3) / 2;
  const nearest = [[0, 1], [half, -.5], [-half, -.5]];
  const a = [half, 1.5];
  const b = [-half, 1.5];
  const origin = [0, 0];
  const basisB = nearest[0];
  const add = ([x, y], [u, v]) => [x + u, y + v];
  const cells = [];
  for (let m = -6; m <= 6; m++) {
    for (let n = -6; n <= 6; n++) cells.push([m * a[0] + n * b[0], m * a[1] + n * b[1]]);
  }

  const point = ([x, y]) => [276 + x * 83, 231 - y * 83];
  const pair = (p) => p.map(value => value.toFixed(1)).join(' ');
  const line = (x, y, css) => `<path class="${css}" d="M${pair(x)} L${pair(y)}"/>`;
  const circle = ([x, y], r, css) => `<circle class="${css}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}"/>`;
  const polygon = (points, css) => `<polygon class="${css}" points="${points.map(pair).join(' ')}"/>`;
  const text = (content, x, y, css, align = 'start') => `<text class="${css}" x="${x}" y="${y}" text-anchor="${align}">${content}</text>`;
  const inView = ([x, y], margin) => x > -margin && x < 620 + margin && y > -margin && y < 330 + margin;

  function lattice(shift, css, radiusA, radiusB) {
    let bonds = '';
    let atoms = '';
    cells.forEach(cell => {
      const site = add(cell, shift);
      const p = point(site);
      if (!inView(p, 85)) return;
      nearest.forEach(neighbor => {
        const q = point(add(site, neighbor));
        bonds += `M${pair(p)} L${pair(q)} `;
      });
      atoms += circle(p, radiusA, 'g01-map-site-a');
      atoms += circle(point(add(site, basisB)), radiusB, 'g01-map-site-b');
    });
    return `<g class="${css}"><path d="${bonds}"/>${atoms}</g>`;
  }
  function arrow(from, to, auxiliary = false) {
    const dx = to[0] - from[0], dy = to[1] - from[1];
    const length = Math.hypot(dx, dy);
    const ux = dx / length, uy = dy / length;
    const tip = [to[0] - 14 * ux, to[1] - 14 * uy];
    const base = [tip[0] - 11 * ux, tip[1] - 11 * uy];
    const start = [from[0] + 16 * ux, from[1] + 16 * uy];
    const suffix = auxiliary ? ' g01-map-auxiliary' : '';
    return line(start, base, 'g01-map-shift' + suffix) +
      polygon([tip, [base[0] - 7 * uy, base[1] + 7 * ux], [base[0] + 7 * uy, base[1] - 7 * ux]], 'g01-map-tip' + suffix);
  }
  function leader(from, anchorX, anchorY, heading, detail) {
    const y = anchorY + 1;
    const bend = (from[0] + anchorX) / 2;
    const d = [`M${pair([from[0] + 14, from[1]])}`, `L${pair([bend - 10, from[1]])}`, `L${pair([bend + 10, y])}`, `H${anchorX - 8}`].join(' ');
    return `<path class="g01-map-callout" d="${d}"/>` +
      text(heading, anchorX, anchorY, 'g01-map-name') + text(detail, anchorX, anchorY + 22, 'g01-map-detail');
  }
  function render(move) {
    panel.dataset.shift = move;
    const match = move === 'aa';
    const shift = match ? a : basisB;
    const start = point(origin), movedA = point(shift), movedB = point(add(shift, basisB));
    const after = match ? tr('元のAに一致', 'Matches original A') : tr('元のBに一致', 'Matches original B');
    const afterB = match ? tr('元のBに一致', 'Matches original B') : tr('六角形の中心へ', 'To a hexagon center');
    let scene = '';

    if (!match) {
      const corners = Array.from({ length: 6 }, (_, i) => {
        const theta = Math.PI / 2 + i * Math.PI / 3;
        return [movedB[0] + 83 * Math.cos(theta), movedB[1] - 83 * Math.sin(theta)];
      });
      scene += polygon(corners, 'g01-map-hex');
    }
    scene += lattice(origin, 'g01-map-before', 8, 9);
    scene += lattice(shift, 'g01-map-after', 6, 5.2);
    scene += nearest.map(neighbor => line(movedA, point(add(shift, neighbor)), 'g01-map-bond')).join('');
    scene += nearest.slice(1).map(neighbor => circle(point(add(shift, neighbor)), 9.4, 'g01-map-focus g01-map-site-b')).join('');
    scene += circle(movedB, 9.8, 'g01-map-focus g01-map-site-b');
    scene += circle(movedA, 13, `g01-map-coincidence g01-map-site-${match ? 'a' : 'b'}`);
    scene += circle(movedA, 9.7, 'g01-map-focus g01-map-site-a');
    if (match) scene += circle(start, 8.9, 'g01-map-focus g01-map-site-a');
    scene += circle(start, 12.6, match ? 'g01-map-origin g01-map-origin-ring' : 'g01-map-origin');
    scene += arrow(start, movedA);
    if (!match) scene += arrow(point(basisB), movedB, true);
    scene += text(tr('移動前のA', 'Original A'), start[0] - 20, start[1] + (match ? -2 : 6), 'g01-map-name', 'end');
    if (match) scene += text(tr('ここには別のAが重なる', 'Another A lands here'), start[0] - 20, start[1] + 19, 'g01-map-detail', 'end');
    scene += leader(movedB, 460, match ? 23 : 56, tr('移動後のB', 'Translated B'), afterB);
    scene += leader(movedA, 460, match ? 122 : 170, tr('移動後のA', 'Translated A'), after);
    svg.innerHTML = scene;
    note.textContent = match
      ? tr('Aは元のA、Bは元のBに重なり、格子全体が元の配置に一致する。', 'A lands on an original A and B lands on an original B. The entire lattice lines up.')
      : tr('Aは元のBに重なる。Bは六角形の中心に移るため、格子全体は重ならない。', 'A lands on the original B. B moves to a hexagon center, so the lattice does not line up.');
    svg.setAttribute('aria-label', note.textContent);
    const result = {
      a: match ? tr('Aサイト', 'A site') : tr('Bサイト', 'B site'),
      b: match ? tr('Bサイト', 'B site') : tr('原子のない位置', 'An empty site'),
      lattice: match ? tr('一致', 'Match') : tr('不一致', 'Mismatch')
    };
    values.forEach(value => { value.textContent = result[value.dataset.g01TranslationValue]; });
  }
  moves.forEach(button => button.addEventListener('click', () => {
    moves.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    render(button.dataset.g01Shift);
  }));
  colors.forEach(button => button.addEventListener('click', () => {
    colors.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    panel.dataset.colorMode = button.dataset.g01LatticeColor;
  }));
  new MutationObserver(() => render(panel.dataset.shift)).observe(document.documentElement, {
    attributes: true, attributeFilter: ['lang', 'data-lang'],
  });
  render(panel.dataset.shift);
})();

(() => {
  'use strict';

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const root3 = document.querySelector('.g01-panel-03');
  const root4 = document.querySelector('.g01-panel-04');
  if (!root3 && !root4) return;

  const add = ([x, y], [u, v]) => [x + u, y + v];
  const subtract = ([x, y], [u, v]) => [x - u, y - v];
  const multiply = ([x, y], n) => [x * n, y * n];
  const halfRoot3 = Math.sqrt(3) / 2;
  // y is positive upwards in the article and downwards in SVG.
  const delta = [[0, -1], [halfRoot3, .5], [-halfRoot3, .5]];
  const a1 = subtract(delta[0], delta[2]);
  const a2 = subtract(delta[0], delta[1]);
  const svgNode = (tag, attrs, text) => {
    const element = document.createElementNS(svgNamespace, tag);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const append = (parent, tag, attrs, text) => parent.appendChild(svgNode(tag, attrs, text));
  function line(parent, [x1, y1], [x2, y2], cls) {
    return append(parent, 'line', { x1, y1, x2, y2, class: cls });
  }
  function polygon(parent, points, cls) {
    return append(parent, 'polygon', { points: points.map(p => p.join(',')).join(' '), class: cls });
  }
  function atom(parent, [cx, cy], r, cls) {
    return append(parent, 'circle', { cx, cy, r, class: cls });
  }
  function label(parent, [x, y], content, cls, anchor = 'start') {
    return append(parent, 'text', { x, y, class: cls, 'text-anchor': anchor }, content);
  }
  function arrow(parent, from, to, cls, startGap = 0, endGap = 0) {
    const displacement = subtract(to, from);
    const length = Math.hypot(...displacement);
    if (length - startGap - endGap < 4) return;
    const direction = multiply(displacement, 1 / length);
    const tip = add(to, multiply(direction, -endGap));
    const headLength = Math.min(11, (length - startGap - endGap) * .48);
    const base = add(tip, multiply(direction, -headLength));
    const perpendicular = [-direction[1], direction[0]];
    const wing = multiply(perpendicular, headLength * .48);
    line(parent, add(from, multiply(direction, startGap)), add(base, multiply(direction, 1)), 'g01-geom-shaft ' + cls);
    polygon(parent, [tip, add(base, wing), subtract(base, wing)], 'g01-geom-head ' + cls);
  }

  function lattice(parent, project, width, height, mode, unitGrid = false, outline = '', features = []) {
    const bonds = append(parent, 'g', {});
    const highlighted = append(parent, 'g', {});
    const grid = append(parent, 'g', {});
    if (unitGrid) {
      const offset = multiply(delta[0], .5);
      const corner = subtract(offset, multiply(add(a1, a2), .5));
      for (let n = -8; n <= 8; n++) {
        const start1 = add(corner, multiply(a2, n));
        const start2 = add(corner, multiply(a1, n));
        line(grid, project(add(start1, multiply(a1, -16))), project(add(start1, multiply(a1, 16))), 'g01-geom-cell-grid');
        line(grid, project(add(start2, multiply(a2, -16))), project(add(start2, multiply(a2, 16))), 'g01-geom-cell-grid');
      }
    }

    for (const [from, to] of features) line(highlighted, project(from), project(to), 'g01-geom-feature-bond');
    if (outline) polygon(grid, outline, 'g01-geom-cell-outline');
    const dots = append(parent, 'g', {});
    const visible = ([x, y]) => x >= -90 && x <= width + 90 && y >= -90 && y <= height + 90;
    for (let m = -10; m <= 10; m++) for (let n = -10; n <= 10; n++) {
      const a = add(multiply(a1, m), multiply(a2, n));
      const aPoint = project(a), bPoint = project(add(a, delta[0]));
      if (mode === 'honeycomb' || mode === 'wash') {
        if (visible(aPoint)) for (const d of delta) line(bonds, aPoint, project(add(a, d)), 'g01-geom-background-bond');
        const radius = mode === 'wash' ? 5 : 5.7;
        if (visible(aPoint)) atom(dots, aPoint, radius, 'g01-geom-a g01-geom-faded');
        if (visible(bPoint)) atom(dots, bPoint, radius, 'g01-geom-b g01-geom-faded');
      } else if (visible(aPoint)) {
        atom(dots, aPoint, 4.6, 'g01-geom-site');
      }
    }
  }

  if (root3) {
    const svg = root3.querySelector('[data-p3-plot]');
    const modes = [...root3.querySelectorAll('[data-p3-mode]')];
    const counters = [...root3.querySelectorAll('[data-p3-coeff]')];
    const outputs = {
      m: root3.querySelector('[data-p3-number="m"]'),
      n: root3.querySelector('[data-p3-number="n"]'),
      translation: root3.querySelector('[data-p3-translation]')
    };
    const states = { m: 1, n: -1, mode: 0 };
    const species = [...root3.querySelectorAll('[data-p3-species]')];
    const notes = [...root3.querySelectorAll('[data-p3-note]')];
    const limit = 3;
    const formatInt = n => String(n).replace('-', '−');
    function term(coefficient, index, first) {
      const sign = coefficient < 0 ? (first ? '−' : ' − ') : (first ? '' : ' + ');
      const magnitude = Math.abs(coefficient);
      return sign + (magnitude === 1 ? '' : magnitude) + '<i class="g01-vect">a</i><sub>' + index + '</sub>';
    }
    function translation() {
      const { m, n, mode } = states;
      species.forEach(item => { item.hidden = mode === 0; });
      notes.forEach(item => { item.hidden = mode !== Number(item.dataset.p3Note); });
      outputs.m.value = formatInt(m);
      outputs.n.value = formatInt(n);
      outputs.translation.innerHTML = '<i class="g01-vect g01-p03-r">R</i> = '
        + ((m ? term(m, 1, true) : '') + (n ? term(n, 2, !m) : '') || '0');
      counters.forEach(button => {
        const count = states[button.dataset.p3Coeff], increment = Number(button.dataset.p3Increment);
        button.disabled = Math.abs(count + increment) > limit;
      });
      modes.forEach((button, index) => button.setAttribute('aria-pressed', String(mode === index)));
    }
    function draw3() {
      const { m, n, mode } = states;
      const w = 600, h = 316;
      const r1 = multiply(a1, m), r = add(r1, multiply(a2, n));
      const sequence = [[0, 0], r1, r, add(r, delta[0]), a1, a2];
      const span = axis => {
        const values = sequence.map(p => p[axis]);
        return [Math.min(...values), Math.max(...values)];
      };
      const [minX, maxX] = span(0), [minY, maxY] = span(1);
      const unit = Math.min(63, (w - 132) / Math.max(1, maxX - minX), (h - 90) / Math.max(1, maxY - minY));
      const ox = Math.max(61 - minX * unit, Math.min(180, w - 69 - maxX * unit));
      const oy = Math.max(46 - minY * unit, Math.min(236, h - 44 - maxY * unit));
      const project = ([x, y]) => [ox + unit * x, oy + unit * y];
      const origin = project([0, 0]), elbow = project(r1), finalA = project(r);
      const finalB = project(add(r, delta[0]));
      svg.replaceChildren();
      const center = add(r, multiply(delta[0], .5));
      const diag = multiply(add(a1, a2), .5), horizontal = multiply(subtract(a1, a2), .5);
      const outline = [subtract(center, diag), add(center, horizontal), add(center, diag), subtract(center, horizontal)].map(project);
      const bSite = add(r, delta[0]);
      const threeFromA = delta.map(d => [r, add(r, d)]);
      const twoFromB = delta.slice(1).map(d => [bSite, subtract(bSite, d)]);
      const features = mode === 2 ? [...threeFromA, ...twoFromB] : mode === 1 ? [threeFromA[0]] : [];
      if (mode > 0) polygon(svg, outline, 'g01-geom-cell-fill');
      lattice(svg, project, w, h, mode === 2 ? 'honeycomb' : 'triangular', mode === 2,
        mode > 0 ? outline : '', features);
      if (mode > 0) {
        const [x, y] = finalB;
        const right = x < w - 175;
        const side = right ? 1 : -1;
        const cellStart = [x + side * unit * .41, y - unit * .14];
        const cellEnd = [x + side * Math.max(44, unit * .9), y - 22];
        line(svg, cellStart, cellEnd, 'g01-geom-cell-leader');
        label(svg, add(cellEnd, [side * 5, -3]), svg.dataset.p3Cell, 'g01-geom-note g01-geom-brown-text', right ? 'start' : 'end');
        if (mode === 1) {
          const bracketX = x + side * 34;
          const bottom = finalA[1] + 10;
          const top = y - 9;
          line(svg, [bracketX, top], [bracketX, bottom], 'g01-geom-basis-bracket');
          line(svg, [bracketX - side * 7, top], [bracketX, top], 'g01-geom-basis-bracket');
          line(svg, [bracketX - side * 7, bottom], [bracketX, bottom], 'g01-geom-basis-bracket');
          label(svg, [bracketX + side * 7, (top + bottom) / 2 + 4],
            svg.dataset.p3Basis, 'g01-geom-note', right ? 'start' : 'end');
        }
      }

      if (mode === 0) {
        const guidePositions = [[a1, 'a₁', [8, -6]], [a2, 'a₂', [-9, -6]]];
        for (const [vector, name, offset] of guidePositions) {
          const end = project(vector);
          arrow(svg, origin, end, 'g01-geom-guide', 8, 5);
          label(svg, add(end, offset), name, 'g01-geom-math g01-geom-guide', offset[0] > 0 ? 'start' : 'end');
        }
      }
      if (m) arrow(svg, origin, elbow, 'g01-geom-brown', 8, 8);
      if (n) arrow(svg, elbow, finalA, 'g01-geom-brown', 8, 11);
      if (m && n) {
        atom(svg, elbow, 6.9, mode === 2 ? 'g01-geom-a' : 'g01-geom-elbow');
        if (mode === 2) atom(svg, elbow, 10.7, 'g01-geom-site-ring');
      }
      if (m && n) arrow(svg, origin, finalA, 'g01-geom-teal', 9, 14);
      if (!m || !n) arrow(svg, origin, finalA, 'g01-geom-teal', 9, 12);
      const brownLabels = [[m, origin, elbow, 'a₁', -1], [n, elbow, finalA, 'a₂', -1]];
      brownLabels.forEach(([count, from, to, symbol, side]) => {
        if (!count || !m || !n) return;
        const d = subtract(to, from);
        const half = add(from, multiply(d, .48));
        label(svg, [half[0] + side * 13, half[1] - 3], (count === 1 ? '' : count === -1 ? '−' : formatInt(count)) + symbol, 'g01-geom-math g01-geom-brown-text', 'middle');
      });
      if (m || n) {
        const [x, y] = add(origin, multiply(subtract(finalA, origin), .63));
        label(svg, [x + 3, y + (m && n ? 24 : 19)], 'R', 'g01-geom-math g01-geom-teal-text', 'middle');
      }
      atom(svg, origin, 7.5, mode === 2 ? 'g01-geom-a' : 'g01-geom-origin');
      if (mode === 2) atom(svg, origin, 11, 'g01-geom-site-ring');
      label(svg, add(origin, [-17, 7]), svg.dataset.p3Origin, 'g01-geom-note', 'end');
      if (mode) {
        atom(svg, finalB, 9.7, 'g01-geom-b');
        label(svg, add(finalB, [13, 6]), 'B', 'g01-geom-atom-label');
        atom(svg, finalA, 9.7, 'g01-geom-a');
        label(svg, add(finalA, [13, 6]), 'A', 'g01-geom-atom-label');
      } else if (m || n) {
        atom(svg, finalA, 8.4, 'g01-geom-selection');
      }
      translation();
    }
    modes.forEach(button => button.addEventListener('click', () => {
      states.mode = Number(button.dataset.p3Mode);
      draw3();
    }));
    counters.forEach(button => button.addEventListener('click', () => {
      const key = button.dataset.p3Coeff;
      states[key] = Math.max(-limit, Math.min(limit, states[key] + Number(button.dataset.p3Increment)));
      draw3();
    }));
    new MutationObserver(draw3).observe(svg, { attributes: true, attributeFilter: ['data-p3-origin', 'data-p3-cell', 'data-p3-basis'] });
    draw3();
  }

  if (root4) {
    const svg = root4.querySelector('[data-p4-plot]');
    const modes = [...root4.querySelectorAll('[data-p4-mode]')];
    const steps = root4.querySelector('[data-p4-steps]');
    const all = root4.querySelector('[data-p4-all]');
    const reverse = root4.querySelector('[data-p4-step="reverse"]');
    const sum = root4.querySelector('[data-p4-step="sum"]');
    const content = root4.querySelector('[data-p4-content]');
    const method = root4.querySelector('[data-p4-method]');
    const angleHeading = root4.querySelector('[data-p4-angle-heading]');
    const bondAngle = root4.querySelector('[data-p4-bond-angle]');
    const triangle = root4.querySelector('[data-p4-triangle]');
    const derivation = root4.querySelector('[data-p4-derivation]');
    const bondNote = root4.querySelector('[data-p4-bond-note]');
    const translationNote = root4.querySelector('[data-p4-translation-note]');
    const classes = ['g01-geom-blue', 'g01-geom-ochre', 'g01-geom-violet'];
    const symbols = ['δ₁', 'δ₂', 'δ₃'];
    const arithmetic = (base, index, cls) => '<span class="' + cls + '"><i class="g01-vect">' + base + '</i><sub>' + index + '</sub></span>';
    function angle(plot, vertex, ray1, ray2, radius, caption, className) {
      const vector1 = subtract(ray1, vertex), vector2 = subtract(ray2, vertex);
      const startAngle = Math.atan2(vector1[1], vector1[0]);
      const endAngle = Math.atan2(vector2[1], vector2[0]);
      const sweep = Math.atan2(Math.sin(endAngle - startAngle), Math.cos(endAngle - startAngle));
      const radial = (theta, r) => add(vertex, [r * Math.cos(theta), r * Math.sin(theta)]);
      const start = radial(startAngle, radius);
      const end = radial(startAngle + sweep, radius);
      const [x, y] = radial(startAngle + sweep / 2, radius + 13);
      append(plot, 'path', { d: 'M' + start.join(',') + ' A' + radius + ',' + radius + ' 0 0,' + Number(sweep > 0) + ' ' + end.join(','), class: className });
      if (caption) label(plot, [x, y + 5], caption, 'g01-geom-note g01-geom-angle-text ' + className, 'middle');
    }
    function drawTriangle() {
      const from = [104, 247], joint = [104, 117], to = [104 + halfRoot3 * 130, 52];
      triangle.replaceChildren();
      polygon(triangle, [from, joint, to], 'g01-geom-angle-fill');
      angle(triangle, joint, from, to, 37, '120°', 'g01-geom-angle-derivation');
      line(triangle, from, joint, 'g01-geom-shaft g01-geom-blue');
      line(triangle, joint, to, 'g01-geom-shaft g01-geom-violet');
      line(triangle, from, to, 'g01-geom-shaft g01-geom-brown');
      atom(triangle, from, 10, 'g01-geom-a');
      atom(triangle, joint, 10, 'g01-geom-b');
      atom(triangle, to, 10, 'g01-geom-a');
      label(triangle, add(from, [-20, 14]), 'A', 'g01-geom-atom-label', 'end');
      label(triangle, add(joint, [-14, -4]), 'B', 'g01-geom-atom-label', 'end');
      label(triangle, add(to, [15, 4]), 'A₁′', 'g01-geom-atom-label');
      label(triangle, [88, 187], 'a₀', 'g01-geom-math g01-geom-blue', 'end');
      label(triangle, [151, 74], 'a₀', 'g01-geom-math g01-geom-violet', 'middle');
      label(triangle, [177, 169], 'a', 'g01-geom-math g01-geom-brown-text');
      label(triangle, [209, 277], 'a = |a₁| = |a₂|', 'g01-geom-math', 'middle');
    }
    function draw4(mode) {
      svg.replaceChildren();
      const width = 360, height = 320;
      const comparisonMode = mode === 'compare', bondsOnly = mode === 'bonds';
      const scale = comparisonMode ? 123 : 96;
      const project = ([x, y]) => [(mode === 'a2' ? 206 : (comparisonMode || bondsOnly) ? 181 : 155) + x * scale,
        (bondsOnly ? 163 : comparisonMode ? 249 : 222) + y * scale];
      const from = project([0, 0]), joint = project(delta[0]);
      if (!comparisonMode) lattice(svg, project, width, height, 'wash');

      if (bondsOnly) {
        const xTip = [305, from[1]];
        const yTip = [from[0], 28];
        arrow(svg, [41, from[1]], xTip, 'g01-geom-axis');
        arrow(svg, [from[0], 287], yTip, 'g01-geom-axis');
        label(svg, add(xTip, [10, 4]), 'x', 'g01-geom-math g01-geom-axis');
        label(svg, add(yTip, [9, -4]), 'y', 'g01-geom-math g01-geom-axis');
        angle(svg, from, project(delta[1]), project(delta[2]), 38, '120°', 'g01-geom-angle');
        angle(svg, from, xTip, project(delta[1]), 62, '30°', 'g01-geom-angle');
        delta.forEach((d, index) => {
          const p = project(d);
          arrow(svg, from, p, classes[index], 9, 12);
          label(svg, add(add(from, multiply(subtract(p, from), .58)), [[13, 2], [17, 31], [-32, -3]][index]), symbols[index], 'g01-geom-math ' + classes[index]);
          atom(svg, p, 9.6, 'g01-geom-b');
          label(svg, add(p, [[-27, 5], [13, 6], [-24, 6]][index]), 'B', 'g01-geom-atom-label');
        });
      } else {
        const paths = comparisonMode ? [[a1, 2, 1], [a2, 1, 2]] : mode === 'a2' ? [[a2, 1, 2]] : [[a1, 2, 1]];
        if (comparisonMode) {
          polygon(svg, [from, joint, project(a1)], 'g01-geom-angle-fill');
          angle(svg, from, project(a1), project(a2), 37, '', 'g01-geom-angle');
          drawTriangle();
        }
        arrow(svg, from, joint, classes[0], 10, 12);
        label(svg, add(from, comparisonMode ? [-20, -56] : [-31, -44]), symbols[0], 'g01-geom-math ' + classes[0]);
        for (const [vector, original, index] of paths) {
          const p = project(vector), side = index === 1 ? 1 : -1;
          if (!comparisonMode) line(svg, from, project(delta[original]), 'g01-geom-dashed ' + classes[original]);
          arrow(svg, joint, p, classes[original], 10, 13);
          arrow(svg, from, p, 'g01-geom-brown', 13, 14);
          label(svg, add(add(joint, multiply(subtract(p, joint), .52)), [side * 9, -15]), '−' + symbols[original], 'g01-geom-math ' + classes[original], 'middle');
          if (!comparisonMode) label(svg, add(project(delta[original]), [side * 7, -35]), symbols[original], 'g01-geom-math ' + classes[original]);
          label(svg, add(add(from, multiply(subtract(p, from), .41)), [side * 20, 2]), index === 1 ? 'a₁' : 'a₂', 'g01-geom-math g01-geom-brown-text', 'middle');
          atom(svg, p, 9.6, 'g01-geom-a');
          label(svg, add(p, [side * 12, -7]), mode === 'compare' ? (index === 1 ? 'A₁′' : 'A₂′') : 'A′', 'g01-geom-atom-label', side === 1 ? 'start' : 'end');
        }
        atom(svg, joint, 9.6, 'g01-geom-b');
        label(svg, add(joint, [-27, 5]), 'B', 'g01-geom-atom-label');
      }
      atom(svg, from, 9.6, 'g01-geom-a');
      label(svg, add(from, [6, 28]), 'A', 'g01-geom-atom-label');
      modes.forEach(button => button.setAttribute('aria-pressed', String(mode === button.dataset.p4Mode)));
      steps.hidden = comparisonMode || bondsOnly;
      all.hidden = !bondsOnly;
      content.classList.toggle('g01-p04-compare', comparisonMode);
      method.hidden = comparisonMode;
      angleHeading.hidden = !comparisonMode;
      bondAngle.hidden = !comparisonMode;
      derivation.hidden = !comparisonMode;
      bondNote.hidden = !bondsOnly;
      translationNote.hidden = bondsOnly;
      if (comparisonMode || bondsOnly) return;
      const isA1 = mode === 'a1', bondIndex = isA1 ? 3 : 2;
      const bond = arithmetic('δ', bondIndex, classes[bondIndex - 1]);
      reverse.innerHTML = bond + ' → <span class="' + classes[bondIndex - 1] + '">−</span>' + bond;
      sum.innerHTML = arithmetic('δ', 1, classes[0]) + ' − ' + bond + ' = ' + arithmetic('a', isA1 ? 1 : 2, 'g01-geom-brown-text');
    }
    modes.forEach(button => button.addEventListener('click', () => draw4(button.dataset.p4Mode)));
    draw4('bonds');
  }
})();

(() => {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const SQRT3 = Math.sqrt(3);
  const b1 = [1.5, SQRT3 / 2];
  const b2 = [-1.5, SQRT3 / 2];
  const a1 = [SQRT3 / 2, 1.5];
  const a2 = [-SQRT3 / 2, 1.5];
  const zero = [0, 0];
  const teal = 'var(--g01-teal)';
  const brown = 'var(--g01-brown)';
  const ink = 'var(--g01-ink)';
  const rule = 'var(--g01-line)';
  const neutral = '#98998c';
  const add = ([x, y], [u, v]) => [x + u, y + v];
  const scale = ([x, y], s) => [x * s, y * s];
  const norm = ([x, y]) => Math.hypot(x, y);
  const dot = ([x, y], [u, v]) => x * u + y * v;
  const vertices = Array.from({ length: 6 }, (_, j) => [Math.cos(j * Math.PI / 3), Math.sin(j * Math.PI / 3)]);
  const neighbours = [b1, b2, add(b1, b2), scale(b1, -1), scale(b2, -1), scale(add(b1, b2), -1)];

  function el(parent, tag, attrs, content) {
    const node = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    if (content != null) node.textContent = content;
    parent.append(node);
    return node;
  }

  function draw(svg, origin, pixels) {
    svg.replaceChildren();
    const pt = ([x, y]) => [origin[0] + x * pixels, origin[1] - y * pixels];
    const line = (a, b, color, width = 1, dash = '') => {
      const [x1, y1] = a, [x2, y2] = b;
      return el(svg, 'line', { x1, y1, x2, y2, stroke: color, 'stroke-width': width, 'stroke-dasharray': dash, 'stroke-linecap': 'round' });
    };
    const polygon = (points, fill, stroke, width = 1, dash = '') =>
      el(svg, 'polygon', { points: points.map(pair => pair.join(',')).join(' '), fill, stroke, 'stroke-width': width, 'stroke-dasharray': dash, 'stroke-linejoin': 'round' });
    const circle = ([cx, cy], r, fill, stroke = 'none', width = 1) =>
      el(svg, 'circle', { cx, cy, r, fill, stroke, 'stroke-width': width });
    const label = ([x, y], content, options = {}) =>
      el(svg, 'text', { x, y, 'font-size': options.size || 16, 'text-anchor': options.anchor || 'middle', class: options.className || '' }, content);
    const arrow = (from, to, color, { width = 2, gap = 0, head = 8 } = {}) => {
      const delta = add(to, scale(from, -1));
      const length = norm(delta);
      if (length <= 2 * gap + 1) return;
      const direction = scale(delta, 1 / length);
      const start = add(from, scale(direction, gap));
      const tip = add(to, scale(direction, -gap));
      const reach = Math.min(head, norm(add(tip, scale(start, -1))) * .6);
      const base = add(tip, scale(direction, -reach));
      const ear = scale([-direction[1], direction[0]], reach * .43);
      line(start, base, color, width);
      polygon([tip, add(base, ear), add(base, scale(ear, -1))], color, 'none');
    };
    const zone = (fill = 'var(--g01-zone)', stroke = neutral) =>
      polygon(vertices.map(pt), fill, stroke, 1.45);
    return { pt, line, polygon, circle, label, arrow, zone };
  }

  const panel = document.getElementById('g01-panel-05');
  if (!panel) return;

  const find = selector => panel.querySelector(selector);
  const all = selector => [...panel.querySelectorAll(selector)];
  const tr = (ja, en) => (document.documentElement.dataset.lang || panel.lang || document.documentElement.lang) === 'ja' ? ja : en;
  const purple = 'var(--g01-purple)';
  const red = 'var(--g01-red)';
  const green = 'var(--g01-green)';
  const blue = 'var(--g01-blue)';
  const delta = [0, 1];
  const factor = 4 * Math.PI / (3 * SQRT3);
  const tau = 2 * Math.PI;

  const buttons = all('[data-phase-mode]');
  const views = all('[data-p5-view]');
  const angle = find('#g01-phase-angle');
  const angleStops = all('[data-p5-angle]');
  const slider = find('#g01-phase-amount');
  const stops = all('[data-phase-stop]');
  const basisButtons = all('[data-p5-basis]');
  const integerButtons = all('[data-phase-integer]');
  const real = find('[data-g01-phase-real]');
  const recip = find('[data-g01-phase-recip]');
  const intro = find('[data-p5-intro]');
  const basicWave = find('[data-p5-basic-wave]');
  const phasor = find('[data-p5-phasor]');
  const equivalent = all('[data-p5-equiv]');
  let mode = buttons.find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.phaseMode || 'b1';
  let basis = basisButtons.find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.p5Basis || 'ab';
  const indices = { m: 1, n: 0 };

  const number = x => String(x).replace('-', '−');
  const gcd = (a, b) => b ? gcd(b, a % b) : a;
  function fraction(numerator, denominator, unit = '') {
    if (!numerator) return '0';
    const common = gcd(Math.abs(numerator), denominator);
    const top = numerator / common;
    const bottom = denominator / common;
    return (unit && top === 1 ? '' : unit && top === -1 ? '−' : number(top)) +
      unit + (bottom === 1 ? '' : '/' + bottom);
  }
  const deg = n => number(Number(n.toFixed(1))) + '°';
  const ray = theta => [Math.cos(theta), -Math.sin(theta)];

  function phaseDial(d, at, theta, color, radius = 10, stroke = neutral) {
    d.circle(at, radius, 'white', stroke, 1.2);
    d.arrow(at, add(at, scale(ray(theta), radius * .8)), color, { width: 1.7, head: 4.3 });
    d.circle(at, 1.35, color);
  }

  function wave(svg, degrees, color, kind) {
    const basics = kind === 'basics';
    const long = kind === 'long';
    const xStart = basics ? 35 : 43;
    const span = basics ? 281 : 490;
    const axis = basics ? 83 : 55;
    const height = basics ? 49 : 32;
    const dialY = basics ? 181 : 108;
    const y = amount => axis - height * amount;
    const x = n => xStart + span * n / 4;
    const d = draw(svg, zero, 1);
    const phase = n => degrees * Math.PI * n / 180;
    for (let j = 0; j <= 4; j++) {
      if (!basics || j === 1) {
        el(svg, 'rect', { x: x(j) - (basics ? 18 : 12), y: y(1) - 13,
          width: basics ? 36 : 24, height: dialY - y(1) + 30, rx: 6,
          fill: basics ? 'color-mix(in srgb, ' + teal + ' 9%, white)' : '#eef3ef' });
      }
      d.line([x(j), y(1) - 10], [x(j), dialY + 12], j === 1 && basics ? teal : '#bdc6bb', 1, '4 4');
    }
    for (const value of [1, 0, -1]) {
      d.line([x(0) - 5, y(value)], [x(4) + 7, y(value)], value === 0 ? neutral : rule, 1);
      d.label([x(0) - 16, y(value) + 4], number(value), { className: 'g01-svg-muted', size: 13 });
    }
    if (basics) {
      d.arrow([x(4) + 4, axis], [x(4) + 20, axis], neutral, { width: 1, head: 5 });
      d.label([x(4) + 27, axis - 7], 'x', { size: 15 });
    }
    const curve = Array.from({ length: 241 }, (_, j) =>
      [x(j / 60), y(Math.cos(phase(j / 60)))].map(value => value.toFixed(2)).join(','));
    el(svg, 'polyline', { points: curve.join(' '), fill: 'none', stroke: color, 'stroke-width': 2.7, 'stroke-linejoin': 'round' });
    for (let j = 0; j <= 4; j++) {
      d.circle([x(j), y(Math.cos(phase(j)))], basics && j === 1 ? 5.3 : 4.2,
        basics && j !== 1 ? ink : color, 'white', 1.25);
      phaseDial(d, [x(j), dialY], phase(j), color, basics ? 13 : 12,
        basics && j !== 1 ? '#a6b7ad' : color);
      if (basics) {
        d.label([x(j), 151], ['0', 'a', '2a', '3a', '4a'][j],
          { size: 15, className: j === 1 ? 'g01-svg-teal' : '' });
        d.label([x(j), 213], deg(degrees * j), { size: 13,
          className: j === 1 ? 'g01-svg-ui g01-svg-teal' : 'g01-svg-ui g01-svg-muted' });
      } else if (long) {
        d.label([x(j), 141], ['0', 'a₁', '2a₁', '3a₁', '4a₁'][j], { size: 17 });
      }
    }
  }

  function complexPicture(degrees) {
    const d = draw(phasor, zero, 1);
    const center = [85, 84];
    const radius = 53;
    const theta = degrees * Math.PI / 180;
    const point = (r, t) => add(center, scale(ray(t), r));
    d.circle(center, radius, '#faf9f3', '#a7b1a9', 1.25);
    d.line([14, 84], [151, 84], neutral);
    d.arrow([148, 84], [161, 84], neutral, { width: 1, head: 5.5 });
    d.line([85, 157], [85, 20], neutral);
    d.arrow([85, 19], [85, 11], neutral, { width: 1, head: 5 });
    d.label([151, 104], tr('実軸', 'Re'), { size: 12, className: 'g01-svg-ui g01-svg-muted' });
    d.label([64, 17], tr('虚軸', 'Im'), { size: 12, className: 'g01-svg-ui g01-svg-muted' });
    if (degrees > 0) {
      const path = Array.from({ length: 61 }, (_, j) =>
        point(28, theta * j / 60).map(x => x.toFixed(2)).join(' ')).join(' L');
      el(phasor, 'path', { d: 'M' + center.join(' ') + ' L' + path + ' Z', fill: teal, opacity: .12 });
      el(phasor, 'path', { d: 'M' + path, fill: 'none', stroke: teal, 'stroke-width': 1.5 });
      d.arrow(point(28, theta - Math.min(.2, theta)), point(28, theta), teal, { width: 1.5, head: 4 });
    }
    d.arrow(center, point(radius, 0), brown, { width: 2.4, head: 8 });
    // Show both arrows when their phases coincide by drawing the selected one slightly shorter.
    d.arrow(center, point(degrees % 360 === 0 ? radius - 7 : radius, theta), teal, { width: 2.4, head: 8 });
    d.circle(center, 2.3, ink);
    d.label([154, 124], 'x = 0', { size: 15, className: 'g01-svg-brown' });
    d.label([148, 37], 'x = a', { size: 15, className: 'g01-svg-teal' });
    const phaseLabel = point(40, (degrees === 0 ? .6 : theta / 2));
    d.label(add(phaseLabel, [0, -4]), deg(degrees), { size: 14, className: 'g01-svg-teal' });
  }

  function renderBasics() {
    const degrees = Number(angle.value);
    wave(basicWave, degrees, teal, 'basics');
    complexPicture(degrees);
    angle.style.setProperty('--g01-track-progress', (degrees / 3.6) + '%');
    angleStops.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.p5Angle) === degrees)));
    const exact = ['1', 'i', '−1', '−i', '1'][degrees / 90];
    const phase = degrees * Math.PI / 180;
    const imaginary = Math.sin(phase);
    find('[data-p5-psi-sign]').textContent = exact == null ? ' ≈ ' : ' = ';
    find('[data-p5-psi]').value = exact ?? (number(Number(Math.cos(phase).toFixed(2))) +
      (imaginary < 0 ? ' − ' : ' + ') + Number(Math.abs(imaginary).toFixed(2)) + 'i');
    const period = degrees === 0 ? 1 : 360 / gcd(degrees, 360);
    const note = degrees === 0
      ? tr('格子点を一つ進んでも矢印の向きは変わらない。', 'The arrow keeps its direction after one step.')
      : tr('1区間で' + deg(degrees) + '進み、' + period + '区間で矢印が元の向きに戻る。',
        'The phase advances by ' + deg(degrees) + ' per step. The arrow returns to its original direction after ' +
        (period === 1 ? 'one step.' : period + ' steps.'));
    find('[data-p5-basic-note]').textContent = note;
  }

  function realPicture(k, showBasis) {
    const origin = [180, showBasis ? 154 : 124];
    const pixels = showBasis ? 52 : 45;
    const d = draw(real, origin, pixels);
    const defs = el(real, 'defs', {});
    let fill = '#f6e4c4';
    const clip = el(defs, 'clipPath', { id: 'g01-p5-real-clip' });
    el(clip, 'rect', { width: 360, height: 243, rx: 5 });
    if (mode === 'g') fill = '#f7f9f4';
    else if (norm(k) > 1e-10) {
      const direction = scale(k, 1 / norm(k));
      const axis = [direction[0], -direction[1]];
      const start = add(origin, scale(axis, -220));
      const end = add(origin, scale(axis, 220));
      const gradient = el(defs, 'linearGradient', { id: 'g01-p5-gradient', gradientUnits: 'userSpaceOnUse',
        x1: start[0], y1: start[1], x2: end[0], y2: end[1] });
      for (let j = 0; j <= 120; j++) {
        const c = Math.cos(factor * norm(k) * (j / 120 - .5) * 440 / pixels);
        const color = 'color-mix(in srgb, ' + (c < 0 ? '#cce6ee' : '#f7e2bb') + ' ' +
          (Math.abs(c) * 100).toFixed(2) + '%, white)';
        el(gradient, 'stop', { offset: j / 120, 'stop-color': color });
      }
      fill = 'url(#g01-p5-gradient)';
    }
    el(real, 'rect', { width: 360, height: 243, rx: 5, fill, stroke: rule });
    const overlay = el(real, 'g', { 'clip-path': 'url(#g01-p5-real-clip)' });
    const aGrid = [a1, a2, add(a1, scale(a2, -1))];
    const bonds = [delta, add(delta, scale(a1, -1)), add(delta, scale(a2, -1))];
    const lines = showBasis ? bonds : aGrid;
    const nodes = [];
    for (let m = -5; m <= 5; m++) {
      for (let n = -5; n <= 5; n++) {
        const r = add(scale(a1, m), scale(a2, n));
        const [x, y] = d.pt(r);
        if (x < -55 || x > 415 || y < -55 || y > 298) continue;
        for (const dir of lines) {
          const [x2, y2] = d.pt(add(r, dir));
          el(overlay, 'line', { x1: x, y1: y, x2, y2, stroke: '#a7afa1',
            'stroke-width': showBasis ? 1.5 : .75, 'stroke-opacity': .6 });
        }
        nodes.push({ r, m, n, sublattice: 'a' });
        if (showBasis) nodes.push({ r: add(r, delta), m, n, sublattice: 'b' });
      }
    }
    if (showBasis) {
      d.polygon([[0, 2], [SQRT3 / 2, .5], [0, -1], [-SQRT3 / 2, .5]].map(d.pt),
        '#f8eed4bd', brown, 1.55, '5 3');
    }
    for (const [i, a] of [a1, a2].entries()) {
      const target = d.pt(a);
      d.arrow(origin, target, brown, { width: 2.4, gap: 13 });
      d.label(add(scale(add(origin, target), .5), [i === 0 ? 23 : -23, 7]), i === 0 ? 'a₁' : 'a₂',
        { className: 'g01-svg-brown', size: 16 });
    }
    if (showBasis) d.arrow(origin, d.pt(delta), blue, { width: 2.1, gap: 14 });
    for (const { r, m, n, sublattice } of nodes) {
      const p = d.pt(r);
      if (p[0] < 13 || p[0] > 347 || p[1] < 13 || p[1] > 230) continue;
      const central = m === 0 && n === 0;
      const highlight = central || (!showBasis && ((m === 0 && n === 1) || (m === 1 && n === 0)));
      const stroke = mode === 'g' ? (sublattice === 'b' ? green : red) : highlight ? brown : '#98a89e';
      phaseDial(d, p, factor * dot(k, r), teal, central && showBasis ? 14 : 11.5, stroke);
    }
    if (showBasis) {
      d.label(add(origin, [0, 28]), 'A', { size: 17, className: 'g01-p5-svg-red' });
      d.label(add(d.pt(delta), [0, -20]), 'B', { size: 17, className: 'g01-p5-svg-green' });
    }
  }

  function reciprocalPicture(k, s) {
    const isG = mode === 'g';
    // The two directional tabs use the same reciprocal-space scale and origin.
    const pixels = isG ? Math.min(48, 71 / Math.max(1.6, norm(k))) : 46;
    const d = draw(recip, [103, 104], pixels);
    if (!isG) d.zone('#f8f5ed', neutral);
    const origin = d.pt(zero);
    neighbours.forEach(g => d.circle(d.pt(g), isG ? 3.5 : 3, '#adb3ab'));
    const overlaps = [b1, b2].map((_, i) =>
      isG ? (indices.m === (i === 0 ? 1 : 0) && indices.n === (i === 0 ? 0 : 1)) : (mode === 'b' + (i + 1) && s === 1));
    const originSelected = norm(k) < 1e-10;
    [b1, b2].forEach((b, i) => {
      const p = d.pt(b);
      if (!overlaps[i]) {
        d.arrow(origin, p, brown, { width: 1.7, head: 7 });
        d.label(add(p, [0, -10]), i === 0 ? 'b₁' : 'b₂', { size: 15, className: 'g01-svg-brown' });
      }
      if (!isG) {
        const midpoint = d.pt(scale(b, .5));
        const active = s === .5 && mode === 'b' + (i + 1);
        d.circle(midpoint, 3.2, 'white', neutral);
        if (!active) d.label(add(midpoint, [i === 0 ? 8 : -9, 15]), i === 0 ? 'M₁' : 'M₂', { size: 12 });
      }
    });
    const target = d.pt(k);
    if (!originSelected) d.arrow(origin, target, teal, { width: 2.5, head: 8 });
    d.circle(origin, 3.2, ink);
    if (!originSelected) d.label(add(origin, [0, 17]), 'Γ');
    d.circle(target, 4.4, teal, 'white', 1.15);
    const symbol = isG ? 'G' : 'k';
    let text = symbol;
    if (originSelected) text += ' = Γ';
    else if (overlaps.some(Boolean)) text += overlaps[0] ? ' = b₁' : ' = b₂';
    else if (!isG && s === .5) text += mode === 'b1' ? ' = M₁' : ' = M₂';
    const top = target[1] < 34;
    const x = Math.max(24, Math.min(182, target[0] + (text.length === 1 ? 7 : 0)));
    d.label([x, target[1] + (top || originSelected ? 14 : -9)], text, { className: 'g01-svg-teal', size: 14 });
  }

  function renderLattice() {
    const isG = mode === 'g';
    const amount = Math.round(Number(slider.value) * 100);
    const s = amount / 100;
    const [m, n] = isG ? [indices.m, indices.n] : mode === 'b1' ? [s, 0] : [0, s];
    const k = add(scale(b1, m), scale(b2, n));
    const showBasis = isG && basis === 'ab';
    realPicture(k, showBasis);
    reciprocalPicture(k, s);
    find('[data-p5-bravais]').hidden = isG;
    find('[data-p5-basis-controls]').hidden = !isG;
    find('[data-p5-key]').hidden = isG;
    find('[data-p5-euler]').hidden = !isG;
    find('[data-phase-slider]').hidden = isG;
    find('[data-phase-integers]').hidden = !isG;
    find('[data-phase-current]').hidden = isG;
    find('[data-p5-ab]').hidden = !showBasis;
    find('[data-p5-basis-note]').hidden = !showBasis;
    find('[data-p5-angle-note]').hidden = showBasis;
    find('[data-phase-status]').hidden = isG;
    find('[data-phase-index="m"]').value = number(m);
    find('[data-phase-index="n"]').value = number(n);
    all('[data-p5-symbol]').forEach(item => { item.textContent = isG ? 'G' : 'k'; });
    find('[data-phase-a="1"]').value = fraction(Math.round(100 * m), 50, 'π') + (m && !isG ? ' = ' + deg(360 * m) : '');
    find('[data-phase-a="2"]').value = fraction(Math.round(100 * n), 50, 'π') + (n && !isG ? ' = ' + deg(360 * n) : '');
    const current = find('[data-phase-current]');
    const subscript = mode === 'b2' ? '2' : '1';
    current.innerHTML = s === 1 ? '<b>k</b> = <b>b</b><sub>' + subscript + '</sub>'
      : '<b>k</b> = <i>s</i><b>b</b><sub>' + subscript + '</sub> <span class="g01-coefficient"><i>s</i> = ' + fraction(amount, 100) + '</span>';
    const isNode = Number.isInteger(m) && Number.isInteger(n);
    find('[data-phase-status]').value = isNode ? tr('逆格子点', 'Reciprocal-lattice point') : tr('逆格子点の間', 'Between reciprocal-lattice points');
    if (showBasis) {
      const sum = indices.m + indices.n;
      const bPhase = 120 * ((sum % 3 + 3) % 3);
      find('[data-p5-ab]').innerHTML = tr('<b>A で</b>', '<b>At A</b>') + ' 0°　' + tr('<b>B で</b>', '<b>At B</b>') + ' ' +
        deg(bPhase) + '　(<b>G</b> · <b>δ</b><sub>1</sub> = ' + fraction(2 * sum, 3, 'π') + ')';
    }
    find('[data-phase-note]').textContent = showBasis
      ? tr('格子並進で、A同士の位相もB同士の位相も一致する。', 'Under lattice translations, the phases match from A to A and from B to B.')
      : isNode ? tr('基本並進で位相が一周の整数倍だけ進むため、格子点で矢印は同じ向きになる。', 'Each primitive translation advances the phase by a whole number of turns, so the lattice-point arrows agree.')
      : s === .5 ? tr('a' + (mode === 'b1' ? '₁' : '₂') + 'だけ進むと矢印は反転し、もう一方の基本並進では同じ向きになる。',
        'A step along a' + (mode === 'b1' ? '₁' : '₂') + ' reverses the arrow. The other primitive translation preserves it.')
      : tr('選んだ方向の基本並進で位相が変わり、もう一方の並進では同じ向きになる。', 'The phase changes along the selected primitive translation and stays the same along the other one.');
    slider.style.setProperty('--g01-track-progress', amount + '%');
    stops.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.phaseStop) === s)));
    basisButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.p5Basis === basis)));
    integerButtons.forEach(button => {
      const [key, step] = button.dataset.phaseInteger.split(':');
      button.disabled = Math.abs(indices[key] + Number(step)) > 2;
    });
  }

  function render() {
    const key = mode === 'basics' || mode === 'equiv' ? mode : 'lattice';
    views.forEach(view => { view.hidden = view.dataset.p5View !== key; });
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.phaseMode === mode)));
    if (mode === 'basics') {
      intro.textContent = tr('一次元の格子で、隣の格子点まで進むと位相の矢印は何度回るだろうか。',
        'How far does the phase arrow turn between neighboring sites of a one-dimensional lattice?');
      renderBasics();
    } else if (mode === 'equiv') {
      intro.textContent = tr('曲線は平面波の実部、矢印は各格子点での位相を表す。上下の矢印を見比べよう。',
        'The curves show the real parts of the waves. Compare the phase arrows at the same lattice points.');
      wave(equivalent[0], 90, teal, 'short');
      wave(equivalent[1], 450, purple, 'long');
    } else {
      intro.textContent = mode === 'g'
        ? tr('波数を逆格子ベクトルGに選び、AとBの位置で平面波の位相を比べる。', 'Set the wavevector to a reciprocal-lattice vector G and compare the phases at A and B.')
        : tr('格子点の矢印は平面波の位相を表す。波数を変え、並進で位相がどう変わるかを比べる。',
          'Arrows show the phase of the plane wave at lattice points. Vary the wavevector and compare the phase changes under translation.');
      renderLattice();
    }
  }

  buttons.forEach(button => button.addEventListener('click', () => { mode = button.dataset.phaseMode; render(); }));
  angle.addEventListener('input', renderBasics);
  slider.addEventListener('input', renderLattice);
  angleStops.forEach(button => button.addEventListener('click', () => { angle.value = button.dataset.p5Angle; renderBasics(); }));
  stops.forEach(button => button.addEventListener('click', () => { slider.value = button.dataset.phaseStop; renderLattice(); }));
  basisButtons.forEach(button => button.addEventListener('click', () => { basis = button.dataset.p5Basis; renderLattice(); }));
  integerButtons.forEach(button => button.addEventListener('click', () => {
    const [key, step] = button.dataset.phaseInteger.split(':');
    indices[key] = Math.max(-2, Math.min(2, indices[key] + Number(step)));
    renderLattice();
  }));
  document.addEventListener('g01-language-change', render);
  render();
})();

(() => {
  'use strict';

  const SVG = 'http://www.w3.org/2000/svg';
  const SQRT3 = Math.sqrt(3);
  const b1 = [1.5, SQRT3 / 2];
  const b2 = [-1.5, SQRT3 / 2];
  const a1 = [SQRT3 / 2, 1.5];
  const a2 = [-SQRT3 / 2, 1.5];
  const K = [1, 0];
  const Kp = [-1, 0];
  const zero = [0, 0];
  const teal = 'var(--g01-teal)';
  const brown = 'var(--g01-brown)';
  const ink = 'var(--g01-ink)';
  const neutral = '#98998c';
  const add = ([x, y], [u, v]) => [x + u, y + v];
  const scale = ([x, y], s) => [x * s, y * s];
  const norm = ([x, y]) => Math.hypot(x, y);
  const dot = ([x, y], [u, v]) => x * u + y * v;
  const vertices = Array.from({ length: 6 }, (_, j) => [Math.cos(j * Math.PI / 3), Math.sin(j * Math.PI / 3)]);

  function el(parent, tag, attrs, content) {
    const node = document.createElementNS(SVG, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    if (content != null) node.textContent = content;
    parent.append(node);
    return node;
  }

  function draw(svg, origin, pixels) {
    svg.replaceChildren();
    const pt = ([x, y]) => [origin[0] + x * pixels, origin[1] - y * pixels];
    const line = (a, b, color, width = 1, dash = '') => {
      const [x1, y1] = a, [x2, y2] = b;
      return el(svg, 'line', { x1, y1, x2, y2, stroke: color, 'stroke-width': width, 'stroke-dasharray': dash, 'stroke-linecap': 'round' });
    };
    const polygon = (points, fill, stroke, width = 1, dash = '') =>
      el(svg, 'polygon', { points: points.map(pair => pair.join(',')).join(' '), fill, stroke, 'stroke-width': width, 'stroke-dasharray': dash, 'stroke-linejoin': 'round' });
    const circle = ([cx, cy], r, fill, stroke = 'none', width = 1) =>
      el(svg, 'circle', { cx, cy, r, fill, stroke, 'stroke-width': width });
    const label = ([x, y], content, options = {}) =>
      el(svg, 'text', { x, y, 'font-size': options.size || 16, 'text-anchor': options.anchor || 'middle', class: options.className || '' }, content);
    const arrow = (from, to, color, { width = 2, gap = 0, head = 8, dash = '' } = {}) => {
      const delta = add(to, scale(from, -1));
      const length = norm(delta);
      if (length <= 2 * gap + 1) return;
      const direction = scale(delta, 1 / length);
      const start = add(from, scale(direction, gap));
      const tip = add(to, scale(direction, -gap));
      const reach = Math.min(head, norm(add(tip, scale(start, -1))) * .6);
      const base = add(tip, scale(direction, -reach));
      const ear = scale([-direction[1], direction[0]], reach * .43);
      line(start, base, color, width, dash);
      polygon([tip, add(base, ear), add(base, scale(ear, -1))], color, 'none');
    };
    const zone = (fill = 'var(--g01-zone)', stroke = neutral) =>
      polygon(vertices.map(pt), fill, stroke, 1.45);
    return { pt, line, polygon, circle, label, arrow, zone };
  }

  function words(panel) {
    const root = document.documentElement;
    return (ja, en) => (root.dataset.lang || panel.lang || root.lang) === 'ja' ? ja : en;
  }

  function select(panel, attr, callback) {
    const buttons = [...panel.querySelectorAll('[data-' + attr + ']')];
    buttons.forEach(button => button.addEventListener('click', () => {
      buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
      callback(button.getAttribute('data-' + attr));
    }));
  }

  const reciprocalRing = [b1, add(b1, b2), b2, scale(b1, -1), scale(add(b1, b2), -1), scale(b2, -1)];
  const reciprocalNames = ['b₁', 'b₁ + b₂', 'b₂', '−b₁', '−(b₁ + b₂)', '−b₂'];
  const directRing = [add(a1, scale(a2, -1)), a1, a2, add(a2, scale(a1, -1)), scale(a1, -1), scale(a2, -1)];
  const violet = 'var(--g01-purple)';
  const red = 'var(--g01-red)';
  const green = 'var(--g01-green)';

  const normalize = v => scale(v, 1 / norm(v));
  const difference = (a, b) => add(a, scale(b, -1));
  const fromAngle = angle => [Math.cos(angle), Math.sin(angle)];

  function shadeAngle(svg, origin, radius, degrees, color, fill, width) {
    const t = degrees * Math.PI / 180;
    const end = add(origin, scale([Math.cos(t), -Math.sin(t)], radius));
    const start = add(origin, [radius, 0]);
    const sweep = degrees > 0 ? 0 : 1;
    const arc = 'M ' + start.join(' ') + ' A ' + radius + ' ' + radius + ' 0 0 ' + sweep + ' ' + end.join(' ');
    el(svg, 'path', { d: arc + ' L ' + origin.join(' ') + ' Z', fill, stroke: 'none' });
    el(svg, 'path', { d: arc, fill: 'none', stroke: color, 'stroke-width': width });
  }

  function directedComparison(panel) {
    const overlay = panel.querySelector('[data-g01-zone-directions]');
    const atoms = panel.querySelector('[data-g01-zone-real-neighbours]');
    const reciprocal = panel.querySelector('[data-g01-zone-q-neighbours]');
    const d = draw(overlay, [185, 182], 126);
    const origin = d.pt(zero);
    d.circle(origin, 126, '#f8f9f6', '#d3d9cf', 1.25);
    shadeAngle(overlay, origin, 59, 30, teal, 'color-mix(in srgb, var(--g01-teal) 12%, transparent)', 1.7);
    for (const v of directRing) d.arrow(origin, d.pt(normalize(v)), brown, { width: 2.8, gap: 4, head: 11 });
    for (const v of reciprocalRing) d.arrow(origin, d.pt(normalize(v)), teal, { width: 2.8, gap: 4, head: 11, dash: '4.2 4.8' });
    for (const [v, label, off] of [[directRing[0], 'a₁ − a₂', [39, 5]], [a1, 'a₁', [8, -13]], [a2, 'a₂', [-11, -13]]]) {
      d.label(add(d.pt(normalize(v)), off), label, { className: 'g01-svg-brown', size: 17 });
    }
    for (const [i, off] of [[0, [24, 0]], [1, [0, -15]], [2, [-26, 0]]]) {
      d.label(add(d.pt(normalize(reciprocalRing[i])), off), reciprocalNames[i], { className: 'g01-svg-teal', size: 17 });
    }
    d.label(add(origin, [81, -17]), '30°', { className: 'g01-svg-teal', size: 19 });
    d.circle(origin, 4.5, ink, '#fff', 1.15);

    const r = draw(atoms, [102.5, 84], 40);
    const bonds = [[0, 1], [Math.sqrt(3) / 2, -.5], [-Math.sqrt(3) / 2, -.5]];
    const connections = [[1, 2], [0, 5], [3, 4]];
    bonds.forEach((b, i) => {
      r.line(r.pt(zero), r.pt(b), '#bfc4b8', 2.1);
      connections[i].forEach(j => r.line(r.pt(b), r.pt(directRing[j]), '#bfc4b8', 2.1));
    });
    for (const v of directRing) {
      r.arrow(r.pt(zero), r.pt(v), brown, { width: 1.9, gap: 8.8, head: 7 });
      r.circle(r.pt(v), 5.9, red, '#fff');
    }
    for (const b of bonds) r.circle(r.pt(b), 4.35, green, '#fff');
    r.circle(r.pt(zero), 6.6, red, '#fff');
    r.label(add(r.pt(zero), [0, 22]), 'A', { size: 15 });

    const k = draw(reciprocal, [102.5, 87], 43);
    k.zone();
    for (const v of reciprocalRing) {
      k.arrow(k.pt(zero), k.pt(v), teal, { width: 1.85, gap: 7.7, dash: '3 3', head: 7 });
      k.circle(k.pt(v), 4.25, ink, '#fff');
    }
    k.circle(k.pt(zero), 4.8, ink);
    k.label(add(k.pt(zero), [13, 18]), 'Γ', { size: 16 });
  }

  function rightAngle(d, midpoint, g, size) {
    const unit = normalize(g);
    const inward = [-unit[0], unit[1]];
    const normal = [inward[1], -inward[0]];
    const a = add(midpoint, scale(inward, size));
    const b = add(midpoint, scale(normal, size));
    const c = add(a, scale(normal, size));
    d.line(a, c, teal, 1.2);
    d.line(c, b, teal, 1.2);
  }

  function construction(panel) {
    const t = words(panel);
    const svg = panel.querySelector('[data-g01-zone-diagram]');
    const note = panel.querySelector('[data-zone-note]');
    const detail = panel.querySelector('[data-zone-detail]');
    const intro = panel.querySelector('.g01-sheet-intro');
    const stepButtons = [...panel.querySelectorAll('[data-bisector-step]')];
    let selected = 'nearest';
    let step = 1;
    let comparisonDrawn = false;

    function render() {
      const mode = selected;
      const real = mode === 'real';
      panel.querySelectorAll('[data-zone-comparison]').forEach(block => { block.hidden = !real; });
      panel.querySelector('[data-zone-construction]').hidden = real;
      intro.innerHTML = panel.querySelector(real ? '[data-zone-intro="real"]' : '[data-zone-intro="points"]').innerHTML;
      panel.querySelectorAll('[data-zone-fact]').forEach(item => { item.hidden = item.dataset.zoneFact !== mode; });
      detail.hidden = mode !== 'points';
      if (real) {
        if (!comparisonDrawn) directedComparison(panel);
        comparisonDrawn = true;
        note.textContent = t('二組の方向は30°ずれ、逆格子の6方向はC–C結合の軸に沿う。',
          'The two sets of directions are offset by 30°. The six reciprocal-lattice directions align with the C–C bond axes.');
        return;
      }
      const d = draw(svg, [197, 184], 91);
      const origin = d.pt(zero);
      const isBisector = mode === 'bisectors';
      if (mode === 'zone' || mode === 'points' || isBisector && step === 6) d.zone();
      if (mode === 'nearest' || isBisector) {
        for (const [i, g] of reciprocalRing.entries()) {
          d.line(origin, d.pt(g), isBisector && i === step - 1 ? brown : '#c5c5ba', i === step - 1 && isBisector ? 2.3 : 1, '4 4');
        }
      }
      if (isBisector || mode === 'points') {
        const set = mode === 'points' ? [b1, scale(b2, -1)] : reciprocalRing.slice(0, step);
        set.forEach((g, i) => {
          const m = scale(g, .5);
          const active = isBisector && i === step - 1;
          const side = scale(normalize([-g[1], g[0]]), mode === 'points' ? .66 : active ? .84 : .68);
          d.line(d.pt(add(m, side)), d.pt(difference(m, side)), active || mode === 'points' ? teal : '#a6a9a0', active ? 2.3 : 1.45,
            !active && isBisector ? '5 4' : '');
          if (active || mode === 'points') {
            rightAngle(d, d.pt(m), g, 7.5);
            if (active) d.circle(d.pt(m), 4, teal, '#fff');
          }
        });
      }
      if (mode === 'points') {
        const upper = d.pt(b1);
        const lower = d.pt(scale(b2, -1));
        const pK = d.pt(K);
        d.polygon([origin, upper, lower], 'color-mix(in srgb, var(--g01-brown) 11%, transparent)', brown, 1.3, '5 4');
        d.line(origin, upper, brown, 1.7);
        d.line(origin, lower, brown, 1.7);
        d.line(origin, pK, brown, 1, '4 4');
        for (const g of [b1, scale(b2, -1)]) rightAngle(d, d.pt(scale(g, .5)), g, 7.5);
        const m = d.pt(scale(b1, .5));
        d.polygon([add(m, [0, -5.6]), add(m, [5.6, 0]), add(m, [0, 5.6]), add(m, [-5.6, 0])], '#fff', teal, 1.5);
        d.label(add(m, [9, -13]), 'M', { className: 'g01-svg-teal', size: 18 });
        d.circle(pK, 6.5, ink, '#fff', 1.15);
        d.label(add(pK, [11, 7]), 'K', { size: 18, anchor: 'start' });
      }
      for (const [i, g] of reciprocalRing.entries()) {
        const active = mode === 'points' && (i === 0 || i === 5) || isBisector && i === step - 1;
        const point = d.pt(g);
        d.circle(point, active ? 5.3 : 4.3, active ? brown : '#a4a89d', '#fff', 1.1);
        if (mode === 'nearest' || isBisector || active && mode === 'points') {
          const offset = i === 1 ? [0, -13] : i === 4 ? [0, 20] : [g[0] < 0 ? -12 : 12, g[1] < 0 ? 11 : -11];
          d.label(add(point, offset), reciprocalNames[i], {
            className: active ? 'g01-svg-brown' : 'g01-svg-muted',
            anchor: g[0] < -1 ? 'end' : g[0] > 1 ? 'start' : 'middle',
            size: 15
          });
        }
      }
      d.circle(origin, 5.3, ink, '#fff', 1.1);
      d.label(add(origin, [-12, 22]), 'Γ', { size: 20 });

      const messages = {
        nearest: t('Γから等距離にある最近接の逆格子点は6個ある。', 'Six equally distant reciprocal-lattice points surround Γ.'),
        bisectors: step < 6
          ? t('Γと最近接点を結ぶ線分の中点に、その線分と直交する線を引く。', 'Draw a line through the midpoint, perpendicular to the segment from Γ to its neighbor.')
          : t('6本の垂直二等分線が囲む正六角形が第一ブリルアンゾーンである。', 'The six perpendicular bisectors enclose the hexagonal first Brillouin zone.'),
        zone: t('第一ゾーンの内側では、Γが最も近い逆格子点である。', 'Inside the first zone, Γ is the closest reciprocal-lattice point.'),
        points: t('Kは、Γと右上・右下の逆格子点から等距離にある。', 'K is equally distant from Γ and the upper- and lower-right reciprocal-lattice points.'),
      };
      note.textContent = messages[mode];
      detail.textContent = t('正三角形では、3頂点から等距離にある点と重心が一致する。',
        'The point equidistant from the vertices of an equilateral triangle is its centroid.');
      if (isBisector) {
        panel.querySelector('[data-bisector-count]').textContent = step + ' / 6';
        panel.querySelector('[data-bisector-name]').textContent = 'Γ ↔ ' + reciprocalNames[step - 1];
        stepButtons[0].disabled = step === 1;
        stepButtons[1].disabled = step === 6;
      }
    }

    select(panel, 'zone-mode', mode => { selected = mode; render(); });
    for (const button of stepButtons) {
      button.addEventListener('click', () => {
        step = Math.max(1, Math.min(6, step + Number(button.dataset.bisectorStep)));
        render();
      });
    }
    document.addEventListener('g01-language-change', render);
    render();
  }

  function valleys(panel) {
    const t = words(panel);
    const svg = panel.querySelector('[data-g01-valley-diagram]');
    const facts = [...panel.querySelectorAll('[data-valley-readout]')];
    const labels = [...panel.querySelectorAll('[data-valley-readout-label]')];
    const note = panel.querySelector('[data-valley-note]');
    let selected = 'k';
    let dialsDrawn = false;

    function dials() {
      for (const dial of panel.querySelectorAll('[data-valley-phase]')) {
        const degrees = Number(dial.dataset.valleyPhase);
        const d = draw(dial, [36, 36], 25);
        const origin = d.pt(zero);
        d.circle(origin, 28, '#fff', '#a9b7ae', 1.1);
        d.line([12, 36], [60, 36], '#c9d1c8', 1);
        d.line([36, 12], [36, 60], '#c9d1c8', 1);
        shadeAngle(dial, origin, 17, degrees, '#6ea99d', 'color-mix(in srgb, var(--g01-teal) 10%, transparent)', 1.35);
        d.arrow(origin, d.pt(fromAngle(degrees * Math.PI / 180)), teal, { width: 2.65, head: 7 });
        d.circle(origin, 2.45, teal);
      }
    }

    function render() {
      const compare = selected === 'compare';
      const isK = selected === 'k';
      const W = compare ? 390 : 574;
      const middle = W / 2;
      const h = 168;
      const px = compare ? 141 : 135;
      svg.setAttribute('viewBox', '0 0 ' + W + ' 339');
      const d = draw(svg, [middle, h], px);
      const pt = d.pt;
      panel.querySelector('.g01-valley-main').classList.toggle('g01-valley-is-compare', compare);
      panel.querySelectorAll('[data-valley-comparison]').forEach(el => { el.hidden = !compare; });
      panel.querySelector('[data-valley-equivalent]').hidden = compare;
      d.zone('#f8f5ed');
      d.arrow([22, h], [W - 21, h], neutral, { width: 1.05, head: 6 });
      d.arrow([middle, 322], [middle, 10], neutral, { width: 1.05, head: 6 });
      d.label([W - 11, h + 15], 'kₓ', { className: 'g01-svg-muted' });
      d.label([middle + 17, 16], 'kᵧ', { className: 'g01-svg-muted' });

      if (compare) {
        d.arrow(pt(K), pt(Kp), violet, { width: 4.25, gap: 17, head: 13 });
        d.label([middle, h - 27], 'K′ − K', { className: 'g01-difference-label', size: 25 });
        if (!dialsDrawn) dials();
        dialsDrawn = true;
      } else {
        const ref = isK ? K : Kp;
        const up = isK ? b2 : b1;
        const down = isK ? scale(b1, -1) : scale(b2, -1);
        [up, down].forEach((shift, i) => {
          const from = pt(ref);
          const to = pt(add(ref, shift));
          const label = add(scale(add(from, to), .5), [isK ? 24 : -26, i ? 8 : -7]);
          d.arrow(from, to, teal, { width: 3.55, gap: 11, head: 12 });
          d.label(label, isK ? ['+b₂', '−b₁'][i] : ['+b₁', '−b₂'][i], { className: 'g01-svg-teal', size: 19 });
        });
        labels[0].textContent = isK ? t('左上へ', 'To the upper left') : t('右上へ', 'To the upper right');
        labels[1].textContent = isK ? t('左下へ', 'To the lower left') : t('右下へ', 'To the lower right');
        facts[0].innerHTML = '<b>' + (isK ? 'K' : 'K′') + '</b> + <b>b</b><sub>' + (isK ? 2 : 1) + '</sub>';
        facts[1].innerHTML = '<b>' + (isK ? 'K' : 'K′') + '</b> − <b>b</b><sub>' + (isK ? 1 : 2) + '</sub>';
      }

      vertices.forEach((v, i) => {
        const p = pt(v);
        const k = i % 2 === 0;
        const chosen = compare ? i === 0 || i === 3 : k === isK;
        if (chosen) d.circle(p, compare ? 14 : 10.8, '#fff', teal, compare ? 2.1 : 1.75);
        d.circle(p, chosen ? (compare ? 8.1 : 6.2) : 5.35, k ? ink : '#fff', k ? ink : neutral, 1.5);
        const nudge = compare && chosen ? [v[0] > 0 ? 4 : -4, -23] :
          [v[0] > .25 ? 21 : -21, v[1] > .1 ? -12 : v[1] < -.1 ? 26 : -13];
        if (chosen || !compare) d.label(add(p, nudge), k ? 'K' : 'K′', { className: chosen ? '' : 'g01-svg-muted', size: 20 });
      });
      d.circle(pt(zero), compare ? 5.9 : 4.35, ink, '#fff');
      d.label(add(pt(zero), [-11, 25]), 'Γ', { size: 18 });

      note.textContent = compare
        ? t('KとK′は、逆格子並進では移り合わない。', 'K and K′ cannot be related by a reciprocal-lattice translation.')
        : isK
          ? t('黒いKの3点は、逆格子ベクトルを足し引きすると互いに重なる。', 'The three filled K corners are related by reciprocal-lattice vectors.')
          : t('白いK′の3点も、逆格子ベクトルを足し引きすると互いに重なる。', 'The three open K′ corners are also related by reciprocal-lattice vectors.');
    }

    select(panel, 'valley-mode', mode => { selected = mode; render(); });
    document.addEventListener('g01-language-change', render);
    render();
  }

  const zone = document.getElementById('g01-panel-06');
  const valley = document.getElementById('g01-panel-07');
  if (zone) construction(zone);
  if (valley) valleys(valley);
})();
