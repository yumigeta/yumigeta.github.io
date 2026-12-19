(function (root) {
  'use strict';

  const sqrt3 = Math.sqrt(3);
  const pair = (x, y) => Object.freeze([x, y]);
  const dot = ([x, y], [u, v]) => x * u + y * v;
  const subtract = ([x, y], [u, v]) => pair(x - u, y - v);
  const interpolate = ([x, y], [u, v], p) => pair(x + (u - x) * p, y + (v - y) * p);

  // Lengths are in units of the C–C bond length a_0. Wavevectors are (a_0 kx, a_0 ky).
  const bonds = Object.freeze([pair(0, 1), pair(sqrt3 / 2, -0.5), pair(-sqrt3 / 2, -0.5)]);
  const a1 = subtract(bonds[0], bonds[2]);
  const a2 = subtract(bonds[0], bonds[1]);
  const b1 = pair(2 * Math.PI / sqrt3, 2 * Math.PI / 3);
  const b2 = pair(-b1[0], b1[1]);
  const K = 4 * Math.PI / (3 * sqrt3);
  const corners = Object.freeze(Array.from({ length: 6 }, (_, i) =>
    pair(K * Math.cos(i * Math.PI / 3), K * Math.sin(i * Math.PI / 3))));
  const midpoints = Object.freeze(corners.map((corner, i) =>
    interpolate(corner, corners[(i + 1) % corners.length], 0.5)));
  const points = Object.freeze({ Gamma: pair(0, 0), K: corners[0], Kprime: pair(-K, 0), M: midpoints[0] });

  function evaluate(k) {
    let re = 0;
    let im = 0;
    const terms = bonds.map(bond => {
      const angle = dot(k, bond);
      const term = { angle, re: Math.cos(angle), im: Math.sin(angle) };
      re += term.re;
      im += term.im;
      return term;
    });
    const magnitude = Math.hypot(re, im);
    // Roundoff at exact nodes must not produce a spurious phase or gap.
    const degenerate = magnitude <= 8 * Number.EPSILON;
    return degenerate
      ? { re: 0, im: 0, magnitude: 0, lower: 0, upper: 0, phase: null, degenerate, terms }
      : { re, im, magnitude, lower: -magnitude, upper: magnitude, phase: Math.atan2(im, re), degenerate, terms };
  }

  function insideBZ(k) {
    return midpoints.every(m => dot(k, m) <= dot(m, m) + 1e-12);
  }

  const nodes = Object.freeze([points.Gamma, points.K, points.M, points.Gamma]);
  const breaks = [0];
  for (let i = 1; i < nodes.length; i++) breaks.push(breaks[i - 1] + Math.hypot(...subtract(nodes[i], nodes[i - 1])));
  Object.freeze(breaks);
  const length = breaks.at(-1);
  function segment(s) { return s < breaks[1] ? 0 : s < breaks[2] ? 1 : 2; }
  function at(s) {
    const distance = Math.max(0, Math.min(length, s));
    const i = segment(distance);
    return interpolate(nodes[i], nodes[i + 1], (distance - breaks[i]) / (breaks[i + 1] - breaks[i]));
  }
  // The midpoint shows distinct Bloch phases and a visible split between the two bands.
  let distance = breaks[1] / 2;
  const listeners = new Set();
  const pathState = {
    get: () => distance,
    set(s) {
      if (!Number.isFinite(s)) return;
      distance = Math.max(0, Math.min(length, s));
      listeners.forEach(update => update(distance));
    },
    subscribe(update) {
      listeners.add(update);
      update(distance);
      return () => listeners.delete(update);
    },
  };

  const model = Object.freeze({
    bondLengthNm: 0.142, bonds, a1, a2, b1, b2, points, corners, midpoints, evaluate, insideBZ,
    path: Object.freeze({ nodes, breaks, length, segment, at }), pathState,
  });
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.GrapheneTightBindingModel = model;
})(globalThis);
