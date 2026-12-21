import {mountOrbit} from './g05-orbit.mjs';

const NS = 'http://www.w3.org/2000/svg';
const TAU = 2 * Math.PI;
const STEP_CELL = [0, -1];
const DISPLAY_AMPLITUDE_NM = 0.032;
const branchOrder = [2, 1, 0, 5, 4, 3];
const REFERENCE_ATOMS = [
  {cell:[0, 0], s:0, text:'A₀'},
  {cell:[0, 0], s:1, text:'B₀'},
  {cell:[0, -1], s:0, text:'A₁'}
];

function add(parent, name, attributes = {}, text = '') {
  const element = parent.ownerDocument.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value));
  if (text) element.textContent = text;
  parent.append(element);
  return element;
}
function line(parent, x1, y1, x2, y2, attributes = {}) { return add(parent, 'line', { x1, y1, x2, y2, ...attributes }); }
function label(parent, text, x, y, attributes = {}) { return add(parent, 'text', { x, y, ...attributes }, text); }
function atomLabel(parent, atom, x, y, attributes = {}) {
  const text = label(parent, atom[0], x, y, attributes);
  add(text, 'tspan', {class:'rp-sub'}, atom[1] === '₀' ? '0' : '1');
  return text;
}
function notation(document, text, className, script, scriptTag = 'sub') {
  const span = document.createElement('span');
  span.className = className;
  span.textContent = text;
  if (script !== undefined) {
    const index = document.createElement(scriptTag);
    index.className = scriptTag === 'sub' ? 'rp-sub' : 'rp-sup';
    index.textContent = script;
    span.append(index);
  }
  return span;
}
function notationParts(document, text) {
  return text.split(/(Γ|[AB][₀₁]|(?<![A-Za-z])[KMxyz](?![A-Za-z]))/u).map(part => {
    if (/^[ΓKM]$/u.test(part)) return notation(document, part, 'rp-point');
    if (/^[xyz]$/.test(part)) return notation(document, part, 'rp-variable');
    if (/^[AB][₀₁]$/u.test(part)) return notation(document, part[0], 'rp-atom', part[1] === '₀' ? '0' : '1');
    return part;
  });
}
function pathString(points) { return points.map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(3)},${y.toFixed(3)}`).join(' '); }
const dot = (a, b) => a.reduce((sum, value, index) => sum + value * b[index], 0);
const degrees = angle => ((angle * 180 / Math.PI) % 360 + 360) % 360;
const phaseText = angle => `${Math.round(degrees(angle)) % 360}°`;

export function mountPanel02(root, model) {
  if (!root || !model) throw new TypeError('Panel 02 requires its root and calculated model.');
  const document = root.ownerDocument;
  const get = name => root.querySelector(`[data-p2="${name}"]`);
  const localeFromPage = () => (root.ownerDocument.documentElement.dataset.lang || root.ownerDocument.documentElement.lang).startsWith('ja') ? 'ja' : 'en';
  let locale = localeFromPage();
  const tr = (ja, en) => locale === 'ja' ? ja : en;
  let selected = model.mode(50, 2);
  let phase = 0;
  let playing = false;
  let frame = 0;
  let startedAt = null;
  let phaseAtStart = 0;
  let motion = null;
  let orbit = null;
  let manualView = false;
  let chartGeometry = null;
  let removed = false;
  const listeners = [];
  const on = (element, type, handler) => {
    element.addEventListener(type, handler);
    listeners.push(() => element.removeEventListener(type, handler));
  };
  const colors = () => {
    const style = getComputedStyle(root);
    const value = (name, fallback) => style.getPropertyValue(name).trim() || fallback;
    return { a:value('--p2-a','#bf2f25'), b:value('--p2-b','#3e6f6b'), selected:value('--p2-selected','#225e9a'),
      ink:value('--color-text','#24221e'), neutral:value('--color-neutral','#8a7d70'), rule:value('--rule','#ddd'), background:value('--color-bg','#fff') };
  };
  const frequency = mode => mode.frequency === 0 ? '0' : mode.frequency.toFixed(1);
  const modeName = mode => {
    if (mode.isGamma && mode.family === 'optical' && mode.plane === 'in-plane') {
      const number = model.gammaOptical.modes.findIndex(entry => entry.branchId === mode.branchId) + 1;
      return tr('面内光学 ' + number, 'In-plane optical ' + number);
    }
    return locale === 'ja' ? mode.labelJa : mode.labelEn;
  };
  function location(index = selected.qIndex) {
    const marks = model.pathLabels;
    const exact = marks.find(mark => mark.index === index);
    if (exact) return exact.label === 'Γ' && index === marks[3].index ? tr('終点Γ', 'Final Γ') : exact.label;
    const segment = marks.findIndex((mark, i) => i < marks.length - 1 && index > mark.index && index < marks[i + 1].index);
    const left = marks[segment], right = marks[segment + 1];
    const a = model.points[left.index].distance_nm_inv;
    const b = model.points[right.index].distance_nm_inv;
    const ratio = (model.points[index].distance_nm_inv - a) / (b - a);
    if (Math.abs(ratio - 0.5) < 0.0001) return `${left.label}–${right.label}${tr('の中点', ' midpoint')}`;
    return `${left.label} → ${right.label} ${(ratio * 100).toFixed(0)}%`;
  }
  function component() {
    const weights = [0, 1, 2].map(index => [index, index + 3].reduce((sum, offset) => sum + Math.hypot(...selected.eigenvector[offset]) ** 2, 0));
    return weights.indexOf(Math.max(...weights));
  }
  function samples() {
    const first = model.displacement(selected, [0, 0], phase, 1);
    const next = model.displacement(selected, STEP_CELL, phase, 1);
    const c = component();
    return [first[0][c], first[1][c], next[0][c]];
  }
  function caption() {
    const c = component(), vector = selected.eigenvector;
    const phaseA = Math.atan2(vector[c][1], vector[c][0]);
    const phaseB = Math.atan2(vector[c + 3][1], vector[c + 3][0]);
    const R = model.lattice[0].map((_, d) => STEP_CELL[0] * model.lattice[0][d] + STEP_CELL[1] * model.lattice[1][d]);
    return tr(`A₀とB₀の${'xyz'[c]}変位の位相差は${phaseText(phaseB - phaseA)}。A₀からA₁への位相差は${phaseText(dot(selected.q, R))}。`,
      `The ${'xyz'[c]} displacement phase difference between A₀ and B₀ is ${phaseText(phaseB - phaseA)}. The phase difference from A₀ to A₁ is ${phaseText(dot(selected.q, R))}.`);
  }

  const qInput = get('q');
  qInput.min = String(model.bounds.xMin);
  qInput.max = String(model.bounds.xMax);
  const branchButtons = new Map();
  for (const branchId of branchOrder) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.branch = String(branchId);
    get(model.branches[branchId].family).append(button);
    branchButtons.set(branchId, button);
    on(button, 'click', () => select(selected.qIndex, branchId));
  }
  const anchors = [
    ...model.pathLabels.map(mark => ({ index:mark.index, type:mark.label })),
    { index:50, type:'midpoint' }, { index:90, type:'nearK' }
  ].sort((a, b) => a.index - b.index);
  for (const anchor of anchors) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.qIndex = String(anchor.index);
    get('anchors').append(button);
    on(button, 'click', () => select(anchor.index, selected.branchId));
  }

  function drawDispersion() {
    const svg = get('dispersion');
    const W = Math.max(240, svg.getBoundingClientRect().width), H = 230;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('aria-label', tr('Γ–K–M–Γ経路の六つのフォノン分枝。選択した波数と分枝を強調。', 'Six calculated phonon branches along Γ–K–M–Γ, with the selected mode highlighted.'));
    svg.replaceChildren();
    const palette = colors(), left = 49, right = W - 13, top = 19, bottom = H - 42;
    const maximum = Math.ceil(model.bounds.frequencyMax / 200) * 200;
    const X = distance => left + (right - left) * (distance - model.bounds.xMin) / (model.bounds.xMax - model.bounds.xMin);
    const Y = value => bottom - (bottom - top) * value / maximum;
    chartGeometry = { left, right, top, bottom, X, Y, maximum, W, H };
    const defs = add(svg, 'defs');
    add(add(defs, 'clipPath', { id:'g05p2-curve-clip' }), 'rect', { x:left - 1, y:top - 1, width:right - left + 2, height:bottom - top + 2 });
    for (let tick = 0; tick <= maximum; tick += 400) {
      line(svg, left, Y(tick), right, Y(tick), { stroke:palette.rule, 'stroke-width':0.7 });
      label(svg, String(tick), left - 7, Y(tick) + 3.5, { class:'p2-tick', 'text-anchor':'end' });
    }
    for (const mark of model.pathLabels) {
      const x = X(model.points[mark.index].distance_nm_inv);
      line(svg, x, top, x, bottom, { stroke:palette.rule, 'stroke-width':0.8 });
      label(svg, mark.label, x, bottom + 19, { class:'rp-point', 'text-anchor':'middle' });
    }
    add(svg, 'rect', { x:left, y:top, width:right - left, height:bottom - top, stroke:palette.neutral, 'stroke-width':1, fill:'none' });
    const axisTitle = label(svg, tr('分光波数 / ', 'Spectroscopic wavenumber / '), 13, (top + bottom) / 2, { transform:`rotate(-90 13 ${(top + bottom) / 2})`, class:'p2-tick', 'text-anchor':'middle' });
    const axisUnit = add(axisTitle, 'tspan', {class:'rp-unit'}, 'cm');
    add(axisUnit, 'tspan', {class:'rp-sup'}, '−1');
    const curves = add(svg, 'g', { 'clip-path':'url(#g05p2-curve-clip)' });
    for (const branch of model.branches) {
      if (branch.id === selected.branchId) continue;
      const values = model.points.map((point, index) => [X(point.distance_nm_inv), Y(model.mode(index, branch.id).frequency)]);
      add(curves, 'path', { d:pathString(values), fill:'none', stroke:palette.neutral, 'stroke-width':1.1,
        'stroke-dasharray':branch.plane === 'out-of-plane' ? '4 3' : 'none', opacity:0.65 });
    }
    add(curves, 'path', { d:pathString(model.points.map((point, index) => [X(point.distance_nm_inv), Y(model.mode(index, selected.branchId).frequency)])), fill:'none', stroke:palette.selected, 'stroke-width':2.2,
      'stroke-dasharray':selected.plane === 'out-of-plane' ? '5 3' : 'none' });
    const x = X(model.points[selected.qIndex].distance_nm_inv), y = Y(selected.frequency);
    line(svg, x, top, x, bottom, { stroke:palette.selected, 'stroke-width':1, 'stroke-dasharray':'3 3' });
    add(svg, 'circle', { cx:x, cy:y, r:5.2, fill:palette.background, stroke:palette.selected, 'stroke-width':1.7, 'data-selected-marker':'' });
    add(svg, 'circle', { cx:x, cy:y, r:2.2, fill:palette.selected });
  }

  function drawBZ() {
    const svg = get('bz'), palette = colors();
    svg.replaceChildren();
    svg.setAttribute('aria-label', tr('第一ブリルアンゾーンと計算の経路、選択した波数。', 'First Brillouin zone, calculated path, and selected wavevector.'));
    const K = model.points[model.pathLabels[1].index].Q_nm_inv;
    const M = model.points[model.pathLabels[2].index].Q_nm_inv;
    const radius = Math.hypot(...K), angle = Math.atan2(K[1], K[0]);
    const screen = q => [108 + q[0] / radius * 65, 88 - q[1] / radius * 65];
    const corners = Array.from({ length:7 }, (_, index) => screen([radius * Math.cos(angle + index * Math.PI / 3), radius * Math.sin(angle + index * Math.PI / 3)]));
    add(svg, 'path', { d:pathString(corners), stroke:palette.neutral, 'stroke-width':1.2, fill:'none' });
    add(svg, 'path', { d:pathString([[0, 0], K, M, [0, 0]].map(screen)), stroke:palette.neutral, 'stroke-width':1.5, fill:'none' });
    const end = screen(selected.q);
    const marker = add(add(svg, 'defs'), 'marker', { id:'g05p2-q-arrow', viewBox:'0 0 8 8', refX:8, refY:4, markerWidth:7, markerHeight:7, markerUnits:'userSpaceOnUse', orient:'auto' });
    add(marker, 'path', { d:'M0 0L8 4L0 8Z', fill:palette.selected });
    const qLength = Math.hypot(end[0] - 108, end[1] - 88);
    if (qLength >= 18) line(svg, 108, 88, end[0] - (end[0] - 108) / qLength * 6, end[1] - (end[1] - 88) / qLength * 6, { stroke:palette.selected, 'stroke-width':2, 'marker-end':'url(#g05p2-q-arrow)' });
    add(svg, 'circle', { cx:end[0], cy:end[1], r:4.5, fill:palette.selected, stroke:palette.background, 'stroke-width':1 });
    const labelSize = 13 * 220 / Math.max(120, svg.getBoundingClientRect().width);
    for (const [name, q, dx, dy] of [['Γ', [0, 0], -12, 17], ['K', K, 13, 4], ['M', M, 10, -10]]) {
      const [x, y] = screen(q);
      label(svg, name, x + dx, y + dy, { class:'rp-point', style:`font-size:${labelSize}px` });
    }
  }

  function buildMotion() {
    const svg = get('motion'), palette = colors();
    const W = Math.max(220, svg.getBoundingClientRect().width), H = 224;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('aria-label', tr('計算固有ベクトルに従うAとBの原子位置と結合の動き。A₀、B₀、隣の単位胞のA₁を表示。', 'Moving A and B atomic positions and bonds from the calculated eigenvector, highlighting A₀, B₀, and A₁ in the next cell.'));
    svg.replaceChildren();
    const side = selected.plane === 'out-of-plane';
    const scale = Math.min(W / 0.88, 365);
    const project = point => [W * 0.44 + scale * (point[0] + (side ? 0.35 * point[1] + 0.28 * point[2] : 0)), 104 - scale * (side ? 0.58 * point[1] + 0.90 * point[2] : point[1])];
    const defs = add(svg, 'defs');
    const gradient = add(defs, 'radialGradient', { id:'g05p2-fade' });
    add(gradient, 'stop', { offset:'58%', 'stop-color':'white' });
    add(gradient, 'stop', { offset:'100%', 'stop-color':'black' });
    add(add(defs, 'mask', { id:'g05p2-motion-mask' }), 'rect', { width:W, height:H, fill:'url(#g05p2-fade)' });
    const axisMarker = add(defs, 'marker', { id:'g05p2-motion-axis', viewBox:'0 0 8 8', refX:8, refY:4, markerWidth:6, markerHeight:6, markerUnits:'userSpaceOnUse', orient:'auto' });
    add(axisMarker, 'path', { d:'M1 1L7 4L1 7', fill:'none', stroke:palette.neutral, 'stroke-width':1.3 });
    const patch = add(svg, 'g', { mask:'url(#g05p2-motion-mask)' });
    const bonds = add(patch, 'g', { stroke:palette.neutral, 'stroke-width':2.2 });
    const atoms = add(patch, 'g');
    const arrows = add(svg, 'g');
    const labels = add(svg, 'g');
    const network = [];
    for (let m = -3; m <= 3; m++) for (let n = -3; n <= 3; n++) {
      const R = model.lattice[0].map((coordinate, d) => m * coordinate + n * model.lattice[1][d]);
      for (const sublattice of [0, 1]) {
        const base = [R[0] + model.tau[sublattice][0], R[1] + model.tau[sublattice][1], 0];
        const tag = m === 0 && n === 0 ? (sublattice === 0 ? 'A₀' : 'B₀') : m === STEP_CELL[0] && n === STEP_CELL[1] && sublattice === 0 ? 'A₁' : '';
        const node = add(atoms, 'circle', { r:tag ? 5.7 : 4.2, fill:palette.ink, stroke:tag ? palette[sublattice ? 'b' : 'a'] : palette.background, 'stroke-width':tag ? 1.7 : 0.7 });
        const equilibrium = project(base);
        let arrow = null, head = null, text = null;
        if (tag) {
          add(arrows, 'circle', { cx:equilibrium[0], cy:equilibrium[1], r:3.5, fill:'none', stroke:palette.neutral, 'stroke-width':0.9 });
          arrow = line(arrows, ...equilibrium, ...equilibrium, { class:'g05p2-motion-arrow', stroke:palette[sublattice ? 'b' : 'a'], 'stroke-width':2 });
          head = add(arrows, 'path', { class:'g05p2-motion-arrowhead', fill:palette[sublattice ? 'b' : 'a'] });
          text = atomLabel(labels, tag, 0, 0, { class:'rp-atom p2-label-halo', style:`fill:${palette[sublattice ? 'b' : 'a']}` });
        }
        network.push({ cell:[m, n], sublattice, base, node, equilibrium, arrow, head, text, tag });
      }
    }
    const bondLength = Math.hypot(model.tau[1][0] - model.tau[0][0], model.tau[1][1] - model.tau[0][1]);
    const edges = [];
    for (let a = 0; a < network.length; a++) for (let b = a + 1; b < network.length; b++) {
      if (network[a].sublattice === network[b].sublattice) continue;
      if (Math.abs(Math.hypot(...network[a].base.map((value, d) => value - network[b].base[d])) - bondLength) > 1e-5) continue;
      edges.push({ a, b, element:line(bonds, 0, 0, 0, 0) });
    }
    line(svg, 22, H - 19, 47, H - 19, { stroke:palette.neutral, 'stroke-width':1.1, 'marker-end':'url(#g05p2-motion-axis)' });
    const vertical = side ? [22 + 25 * 0.28 / Math.hypot(0.28, 0.9), H - 19 - 25 * 0.9 / Math.hypot(0.28, 0.9)] : [22, H - 44];
    line(svg, 22, H - 19, ...vertical, { stroke:palette.neutral, 'stroke-width':1.1, 'marker-end':'url(#g05p2-motion-axis)' });
    label(svg, 'x', 52, H - 15, { class:'rp-variable' });
    label(svg, side ? 'z' : 'y', vertical[0] - 4, vertical[1] - 5, { class:'rp-variable' });
    label(svg, side ? tr('面外変位を斜めから表示', 'Oblique view of out-of-plane motion') : tr('グラフェン面', 'Graphene plane'), W - 5, H - 10, { class:'p2-tick', 'text-anchor':'end' });
    motion = { network, edges, project, W, H };
  }

  function updateMotion() {
    if (!motion) return;
    const cache = new Map();
    const positions = motion.network.map(atom => {
      const key = atom.cell.join(',');
      if (!cache.has(key)) cache.set(key, model.displacement(selected, atom.cell, phase, DISPLAY_AMPLITUDE_NM));
      const displacement = cache.get(key)[atom.sublattice];
      const point = motion.project(atom.base.map((value, d) => value + displacement[d]));
      atom.node.setAttribute('cx', point[0]); atom.node.setAttribute('cy', point[1]);
      if (atom.arrow) {
        const dx = point[0] - atom.equilibrium[0], dy = point[1] - atom.equilibrium[1];
        const length = Math.hypot(dx, dy);
        const start = length > 0 ? [point[0] + 9 * dx / length, point[1] + 9 * dy / length] : point;
        const tip = [start[0] + 2 * dx, start[1] + 2 * dy];
        const headLength = Math.min(5, 0.28 * 2 * length);
        const u = length > 0 ? [dx / length, dy / length] : [0, 0];
        const base = [tip[0] - u[0] * headLength, tip[1] - u[1] * headLength];
        atom.arrow.setAttribute('x1', start[0]); atom.arrow.setAttribute('y1', start[1]);
        atom.arrow.setAttribute('x2', tip[0] - u[0] * headLength * 0.75); atom.arrow.setAttribute('y2', tip[1] - u[1] * headLength * 0.75);
        atom.arrow.setAttribute('visibility', length < 4 ? 'hidden' : 'visible');
        atom.head.setAttribute('d', `M${tip[0]},${tip[1]}L${base[0] - u[1] * headLength * 0.5},${base[1] + u[0] * headLength * 0.5}L${base[0] + u[1] * headLength * 0.5},${base[1] - u[0] * headLength * 0.5}Z`);
        atom.head.setAttribute('visibility', length < 4 ? 'hidden' : 'visible');
        atom.text.setAttribute('x', point[0] + (atom.tag === 'A₀' ? -17 : 10));
        atom.text.setAttribute('y', point[1] + (atom.tag === 'B₀' ? -11 : 19));
      }
      return point;
    });
    for (const edge of motion.edges) {
      const a = positions[edge.a], b = positions[edge.b];
      edge.element.setAttribute('x1', a[0]); edge.element.setAttribute('y1', a[1]);
      edge.element.setAttribute('x2', b[0]); edge.element.setAttribute('y2', b[1]);
    }
    root.dataset.atomicMotion = JSON.stringify(motion.network.filter(atom => atom.tag).map(atom => ({ tag:atom.tag, x:Number(atom.node.getAttribute('cx')), y:Number(atom.node.getAttribute('cy')) })));
  }

  function drawComparison() {
    const svg = get('comparison'), palette = colors();
    const W = Math.max(180, svg.getBoundingClientRect().width), H = 224;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('aria-label', tr('A₀、B₀、A₁の規格化した変位。共通のゼロを基準に比較。', 'Normalized displacement of A₀, B₀, and A₁ relative to a common zero.'));
    svg.replaceChildren();
    const left = 54, right = W - 39, center = (left + right) / 2, scale = (right - left) * 0.43;
    for (const [index, value] of samples().entries()) {
      const y = 37 + index * 60, color = index === 1 ? palette.b : palette.a;
      atomLabel(svg, REFERENCE_ATOMS[index].text, 7, y + 4, { class:'rp-atom', style:`fill:${color}` });
      line(svg, left, y, right, y, { stroke:palette.rule, 'stroke-width':0.8 });
      line(svg, center, y - 21, center, y + 21, { stroke:palette.neutral, 'stroke-width':0.9, 'stroke-dasharray':'3 3' });
      const x = center + scale * value;
      line(svg, center, y, x, y, { stroke:color, 'stroke-width':3 });
      add(svg, 'circle', { cx:x, cy:y, r:3, fill:color });
      label(svg, `${value > 0 ? '+' : ''}${value.toFixed(2)}`, W - 3, y + 4, { class:'p2-tick', 'text-anchor':'end', style:`fill:${color}` });
    }
    label(svg, '−1', left, H - 13, { class:'p2-tick', 'text-anchor':'middle' });
    label(svg, '0', center, H - 13, { class:'p2-tick', 'text-anchor':'middle' });
    label(svg, '+1', right, H - 13, { class:'p2-tick', 'text-anchor':'middle' });
  }

  function refreshMotion() {
    if (orbit) orbit.set(selected, phase);
    if (!orbit?.available) updateMotion();
    drawComparison();
    const rounded = Math.round(phase / TAU * 360);
    get('phase').value = String(rounded);
    get('phase').setAttribute('aria-valuetext', `${rounded}°`);
    get('phase-output').textContent = selected.isZero ? tr('並進', 'Translation') : `${rounded}°`;
    root.dataset.phase = String(phase);
  }

  function refreshControls() {
    qInput.value = String(model.points[selected.qIndex].distance_nm_inv);
    qInput.setAttribute('aria-valuetext', location());
    qInput.setAttribute('aria-label', tr('Γ–K–M–Γ経路上の波数', 'Wavevector along Γ–K–M–Γ'));
    get('previous').disabled = selected.qIndex === 0;
    get('next').disabled = selected.qIndex === model.points.length - 1;
    get('previous').setAttribute('aria-label', tr('前の計算点', 'Previous calculated point'));
    get('next').setAttribute('aria-label', tr('次の計算点', 'Next calculated point'));
    for (const [id, button] of branchButtons) {
      const candidate = model.mode(selected.qIndex, id);
      button.replaceChildren(...notationParts(document, modeName(candidate)));
      button.setAttribute('aria-pressed', String(id === selected.branchId));
    }
    for (const button of get('anchors').children) {
      const index = Number(button.dataset.qIndex);
      button.replaceChildren(...notationParts(document, location(index)));
      button.setAttribute('aria-pressed', String(index === selected.qIndex));
    }
    get('q-location').replaceChildren(...notationParts(document, location()));
    get('q-magnitude').replaceChildren('|', notation(document, 'q', 'rp-variable rp-vector'), `| = ${Math.hypot(...selected.q).toFixed(2)} `,
      notation(document, 'nm', 'rp-unit', '−1', 'sup'));
    get('chart-mode').replaceChildren(...notationParts(document, modeName(selected)), ` ${frequency(selected)} `, notation(document, 'cm', 'rp-unit', '−1', 'sup'));
    const title = tr(`三原子の規格化した${'xyz'[component()]}変位`, `Normalized ${'xyz'[component()]} displacement of three atoms`);
    get('comparison-title').replaceChildren(...notationParts(document, title));
    const phaseNote = selected.isZero ? tr('結晶全体の一様な並進。振動数はゼロ。', 'Uniform translation of the crystal at zero frequency.') : caption();
    get('phase-note').replaceChildren(...notationParts(document, phaseNote));
    get('basis-note').textContent = selected.isDegenerate ? tr(`同じ振動数をもつ${selected.degenerateBranches.length}モードのうち、計算で保存した基底の一つを表示。`, `One stored basis vector is shown from ${selected.degenerateBranches.length} modes with the same frequency.`) : '';
    get('play').disabled = selected.isZero;
    get('phase').disabled = selected.isZero;
    get('play').textContent = playing ? tr('一時停止', 'Pause') : phase > 0 ? tr('続きから再生', 'Resume') : tr('1周期を再生', 'Play one period');
    get('play').setAttribute('aria-pressed', String(playing));
    get('orbit-host').setAttribute('aria-label', tr('原子模型', 'Atomic model'));
    root.dataset.qIndex = String(selected.qIndex);
    root.dataset.branch = String(selected.branchId);
    root.dataset.frequency = String(selected.frequency);
  }

  function render() {
    drawDispersion(); drawBZ();
    if (!orbit?.available) buildMotion();
    refreshMotion(); refreshControls();
  }
  function applyHelpfulView() {
    manualView = false;
    if (!orbit) return;
    const outOfPlane = selected.plane === 'out-of-plane';
    orbit.setView(outOfPlane ? 'side' : 'top', {rotation:{polar:outOfPlane ? 65 * Math.PI / 180 : .025, azimuth:outOfPlane ? -15 * Math.PI / 180 : -Math.PI / 2}});
  }
  function stop(reset = false) {
    if (frame) cancelAnimationFrame(frame);
    frame = 0; playing = false; startedAt = null;
    if (reset) phase = 0;
  }
  function select(qIndex, branchId = selected.branchId, resetView = false) {
    stop(true);
    const previousPlane = selected.plane;
    selected = model.mode(Math.max(0, Math.min(model.points.length - 1, qIndex)), branchId);
    if (resetView || (!manualView && selected.plane !== previousPlane)) applyHelpfulView();
    render();
  }
  function tick(now) {
    if (!playing || removed) return;
    if (startedAt == null) startedAt = now;
    phase = phaseAtStart + (now - startedAt) / 6000 * TAU;
    if (phase >= TAU) { stop(true); refreshMotion(); refreshControls(); return; }
    refreshMotion();
    frame = requestAnimationFrame(tick);
  }

  on(qInput, 'input', () => select(model.nearestQ(Number(qInput.value))));
  on(get('previous'), 'click', () => select(selected.qIndex - 1));
  on(get('next'), 'click', () => select(selected.qIndex + 1));
  on(get('phase'), 'input', () => { stop(); phase = Number(get('phase').value) / 360 * TAU; refreshMotion(); refreshControls(); });
  on(get('play'), 'click', () => {
    if (selected.isZero) return;
    if (playing) { stop(); refreshControls(); return; }
    if (phase >= TAU - 1e-6) phase = 0;
    phaseAtStart = phase; startedAt = null; playing = true;
    refreshControls(); frame = requestAnimationFrame(tick);
  });
  on(get('reset'), 'click', () => select(50, 2, true));
  on(get('dispersion'), 'click', event => {
    const rect = get('dispersion').getBoundingClientRect(), p = chartGeometry;
    const x = (event.clientX - rect.left) * p.W / rect.width;
    const y = (event.clientY - rect.top) * p.H / rect.height;
    if (x < p.left || x > p.right || y < p.top || y > p.bottom) return;
    const distance = model.bounds.xMin + (x - p.left) / (p.right - p.left) * (model.bounds.xMax - model.bounds.xMin);
    const value = (p.bottom - y) / (p.bottom - p.top) * p.maximum;
    const mode = model.nearestMode(distance, value);
    select(mode.qIndex, mode.branchId);
  });
  on(root.ownerDocument, 'visibilitychange', () => { if (root.ownerDocument.hidden && playing) { stop(); refreshControls(); } });
  const resize = new ResizeObserver(() => { if (!removed) render(); });
  resize.observe(root);
  const languageObserver = new MutationObserver(() => setLocale());
  languageObserver.observe(root.ownerDocument.documentElement, { attributes:true, attributeFilter:['data-lang', 'lang'] });
  function setLocale(next = localeFromPage()) { locale = next.startsWith('ja') ? 'ja' : 'en'; render(); }
  buildMotion();
  updateMotion();
  orbit = mountOrbit(get('orbit-host'), model, {labels:REFERENCE_ATOMS, view:'top'});
  if (orbit) orbit.instance.setRotationCallback(() => { manualView = true; });
  root.dataset.renderMode = orbit ? 'webgl' : 'svg';
  if (orbit) for (const [event, mode] of [['webglcontextlost','svg'],['webglcontextrestored','webgl']]) {
    on(orbit.instance.canvas,event,()=>{
      root.dataset.renderMode=mode;
      render();
    });
  }
  function referenceAtomPositions() {
    if (!orbit?.available) return JSON.parse(root.dataset.atomicMotion || '[]');
    const actualAtoms = orbit.instance?.getDebug?.().atoms;
    return REFERENCE_ATOMS.map(({cell, s, text}) => {
      const actual = actualAtoms?.find(atom => atom.cell[0] === cell[0] && atom.cell[1] === cell[1] && atom.sublattice === (s ? 'B' : 'A'));
      if (actual) return {tag:text, x:actual.position[0], y:actual.position[1], z:actual.position[2]};
      const amplitude = Number.isFinite(orbit.instance?.displayAmplitude) ? orbit.instance.displayAmplitude : DISPLAY_AMPLITUDE_NM;
      const displacement = model.displacement(selected, cell, phase, amplitude)[s];
      const position = [0, 1, 2].map(d => (d < 2 ? cell[0] * model.lattice[0][d] + cell[1] * model.lattice[1][d] + model.tau[s][d] : 0) + displacement[d]);
      return {tag:text, x:position[0], y:position[1], z:position[2]};
    });
  }
  const controller = {
    setLocale,
    select,
    orbitInstance:() => orbit?.instance || null,
    getState:() => ({ qIndex:selected.qIndex, branchId:selected.branchId, frequency:selected.frequency, phase, playing,
      component:'xyz'[component()], normalizedDisplacements:samples(), selectedAtoms:referenceAtomPositions(), renderMode:root.dataset.renderMode,
      coordinateUnits:orbit?.available ? 'nm' : 'SVG pixels',
      isZero:selected.isZero, isDegenerate:selected.isDegenerate, latticeStep:STEP_CELL.slice(), manualView }),
    destroy:() => { removed = true; stop(); resize.disconnect(); languageObserver.disconnect(); orbit?.dispose(); listeners.forEach(remove => remove()); }
  };
  root.g05Panel02 = controller;
  render();
  return controller;
}
