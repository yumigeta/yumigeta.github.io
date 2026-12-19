(() => {
  'use strict';
  const canvas = document.querySelector('#tb-lattice-diagram');
  const model = globalThis.GrapheneTightBindingModel;
  const type = globalThis.LearnPanelCanvas;
  if (!canvas || !model || !type) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const figure = canvas.closest('.tb-sheet');
  const html = document.documentElement;
  const { a1, a2, bonds } = model;
  const origin = [0, 0];
  const add = ([x, y], [u, v]) => [x + u, y + v];
  const mul = ([x, y], factor) => [x * factor, y * factor];
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-7;
  const localSite = site => near(site, origin) || bonds.some(bond => near(site, bond));
  const bounds = ([x, y]) => Math.abs(x) < 2 * Math.sqrt(3) + .01 && y >= -2.01 && y <= 2.51;
  const sites = [];
  const edges = [];
  for (let i = -3; i <= 3; i++) {
    for (let j = -3; j <= 3; j++) {
      const a = add(mul(a1, i), mul(a2, j));
      const b = add(a, bonds[0]);
      if (bounds(a)) sites.push({ point: a, sublattice: 'a' });
      if (bounds(b)) sites.push({ point: b, sublattice: 'b' });
      if (!bounds(a) || near(a, origin)) continue;
      for (const bond of bonds) {
        const neighbour = add(a, bond);
        if (bounds(neighbour)) edges.push([a, neighbour]);
      }
    }
  }
  const cellStart = mul(add(bonds[0], mul(add(a1, a2), -1)), .5);
  const cell = [cellStart, add(cellStart, a1), add(add(cellStart, a1), a2), add(cellStart, a2)];

  function draw() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const css = getComputedStyle(figure);
    const color = name => css.getPropertyValue(name).trim();
    const atomColors = { a: color('--color-accent-suo'), b: color('--color-sage') };
    const phaseColors = [1, 2, 3].map(i => color('--tb-phase-' + i));
    const paper = color('--color-bg');
    const neutral = color('--color-neutral');
    const textColor = color('--color-text');
    const scale = Math.min(width * .131, height * .214);
    const centre = [width / 2, height * .558];
    const screen = ([x, y]) => [centre[0] + x * scale, centre[1] - y * scale];
    const big = Math.max(5, width * .018);
    const small = Math.max(2.5, width * .008);
    const size = Math.max(12, width * .031);

    ctx.beginPath();
    cell.forEach((point, i) => i ? ctx.lineTo(...screen(point)) : ctx.moveTo(...screen(point)));
    ctx.closePath();
    ctx.fillStyle = color('--color-plate');
    ctx.fill();

    for (const [a, b] of edges) {
      ctx.globalAlpha = localSite(b) ? .57 : .3;
      ctx.strokeStyle = neutral;
      ctx.lineWidth = Math.max(1.4, width * .0036);
      ctx.beginPath();
      ctx.moveTo(...screen(a));
      ctx.lineTo(...screen(b));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.beginPath();
    cell.forEach((point, i) => i ? ctx.lineTo(...screen(point)) : ctx.moveTo(...screen(point)));
    ctx.closePath();
    ctx.strokeStyle = neutral;
    ctx.lineWidth = Math.max(1, width * .0028);
    ctx.setLineDash([Math.max(4, width * .012), Math.max(3, width * .007)]);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const { point, sublattice } of sites) {
      const local = localSite(point);
      ctx.globalAlpha = local ? 1 : .64;
      ctx.beginPath();
      ctx.arc(...screen(point), local ? big : small, 0, 2 * Math.PI);
      ctx.fillStyle = atomColors[sublattice];
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = paper;
      ctx.lineWidth = local ? 1.45 : .85;
      ctx.stroke();
    }

    const label = (runs, point, colorValue, outline = false) => {
      ctx.save();
      ctx.fillStyle = colorValue;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      ctx.strokeStyle = paper;
      ctx.lineWidth = 4;
      type.paint(ctx, runs, ...point, 'symbol', outline);
      ctx.restore();
    };
    const siteLabel = (name, index) => index == null ? [{ text: name, role: 'identifier' }]
      : [{ text: name, role: 'identifier' }, { text: String(index), role: 'math', script: true, sub: true }];
    const siteOffsets = [[0, -1], [1.24, .9], [-1.24, .9]];
    bonds.forEach((bond, i) => {
      const [x, y] = [bond[0], -bond[1]];
      const direction = [x, y];
      const perpendicular = [-y, x];
      const point = screen(bond);
      const startGap = big + 1.5;
      const endGap = big + 3.5;
      const start = add(centre, mul(direction, startGap));
      const end = add(point, mul(direction, -endGap));
      const available = scale - startGap - endGap;
      if (available <= 2) return;
      const headLength = Math.min(available * .54, Math.max(10, width * .023));
      const headHalfWidth = headLength * .48;
      const heel = add(end, mul(direction, -headLength));
      ctx.strokeStyle = phaseColors[i];
      ctx.lineWidth = Math.min(headLength * .29, Math.max(2, width * .006));
      ctx.beginPath();
      ctx.moveTo(...start);
      ctx.lineTo(...add(heel, mul(direction, .6)));
      ctx.stroke();
      ctx.fillStyle = phaseColors[i];
      ctx.beginPath();
      ctx.moveTo(...end);
      ctx.lineTo(...add(heel, mul(perpendicular, headHalfWidth)));
      ctx.lineTo(...add(heel, mul(perpendicular, -headHalfWidth)));
      ctx.closePath();
      ctx.fill();
      label(siteLabel('B', i + 1), add(point, mul(siteOffsets[i], size)), textColor);
      // The two slanted bonds cross the cell outline halfway along. Place
      // their labels farther along the bond and to the outside of the arrow.
      const along = i === 0 ? .49 : .75;
      const side = i === 1 ? -1 : 1;
      const base = add(centre, mul(direction, scale * along));
      const position = add(base, mul(perpendicular, side * Math.max(16, size)));
      label(type.variable('δ', i + 1, true), position, phaseColors[i], true);
    });
    label(siteLabel('A'), add(centre, [0, big + size * .64]), textColor);
    const lang = html.getAttribute('data-lang') || html.getAttribute('data-page-lang') || html.lang;
    canvas.setAttribute('aria-label', canvas.getAttribute(lang === 'ja' ? 'data-label-ja' : 'data-label-en'));
  }

  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(html, { attributes: true, attributeFilter: ['data-lang'] });
  if (document.fonts) document.fonts.ready.then(draw);
  draw();
})();
