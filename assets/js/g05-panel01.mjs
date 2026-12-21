import { mountOrbit } from './g05-orbit.mjs';

const orientation = {
  LA: { component: 0, direction: 1 },
  TA: { component: 1, direction: -1 },
  ZA: { component: 2, direction: 1 },
  LO: { component: 0, direction: 1 },
  TO: { component: 1, direction: -1 },
  ZO: { component: 2, direction: 1 },
};

const comparisonAtoms = [{ cell: [0, 0], s: 0 }, { cell: [0, 0], s: 1 }];
const obliqueSide = { polar: 54 * Math.PI / 180, azimuth: -15 * Math.PI / 180 };
const fullTurn = 2 * Math.PI;
// Slow all six motions to the same illustrative period so their directions can be compared.
const displayPeriod = 3200;

function displayPhase(mode) {
  const { component, direction } = orientation[mode.name];
  const [real, imaginary] = mode.eigenvector[component];
  return Math.atan2(direction * imaginary, direction * real);
}

function planarDisplacement([x, y]) {
  return [x, -y];
}

function sideDisplacement([x, y, z = 0]) {
  const { polar, azimuth } = obliqueSide;
  return [
    y * Math.cos(azimuth) - x * Math.sin(azimuth),
    (x * Math.cos(azimuth) + y * Math.sin(azimuth)) * Math.cos(polar) - z * Math.sin(polar),
  ];
}

function drawFallback(svg, model, mode, top) {
  const sites = ['a', 'b'].map(sublattice => {
    const ring = svg.querySelector('.g05-mode-carbon-ring.g05-mode-' + sublattice);
    const cx = ring.getAttribute('cx');
    const cy = ring.getAttribute('cy');
    return {
      ring,
      center: [Number(cx), Number(cy)],
      atom: svg.querySelector('.g05-mode-carbon[cx="' + cx + '"][cy="' + cy + '"]'),
      arrow: svg.querySelector('path.g05-mode-' + sublattice),
    };
  });
  const bond = svg.querySelector('.g05-mode-main-bond');
  const glint = svg.querySelector('.g05-mode-bond-light');
  const [a, b] = sites.map(site => site.center);
  const project = top ? planarDisplacement : sideDisplacement;
  const projectedBond = project(model.tau[1].map((coordinate, axis) => coordinate - model.tau[0][axis]));
  const scale = Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.hypot(...projectedBond);
  const amplitude = .028 / model.normalization(mode);

  return phase => {
    const motion = model.displacement(mode, comparisonAtoms[0].cell, phase, amplitude);
    const positions = sites.map(({ center, atom, ring, arrow }, index) => {
      const [dx, dy] = project(motion[index]).map(coordinate => coordinate * scale);
      const x = center[0] + dx;
      const y = center[1] + dy;
      for (const marker of [atom, ring]) {
        marker.setAttribute('cx', x);
        marker.setAttribute('cy', y);
      }
      const vectorLength = Math.hypot(dx, dy);
      arrow.style.display = vectorLength > 1 ? '' : 'none';
      if (vectorLength > 1) {
        const direction = Math.atan2(dy, dx) * 180 / Math.PI;
        const tip = 9.5 + 4 * vectorLength;
        const neck = tip - Math.min(7, 1.48 * vectorLength);
        arrow.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' + direction + ')');
        arrow.setAttribute('d', 'M9.5,-1.3 H' + neck + ' V-3.5 L' + tip + ',0 L' + neck + ',3.5 V1.3 H9.5 Z');
      }
      return [x, y];
    });
    const bondPath = (dx, dy) => positions.map(([x, y], index) => (index ? 'L' : 'M') + (x + dx) + ',' + (y + dy)).join(' ');
    bond.setAttribute('d', bondPath(0, 0));
    glint.setAttribute('d', bondPath(-.7, -.65));
  };
}

export function mountPanel01(root, model) {
  const inPlane = [];
  const outOfPlane = [];
  const drawModes = [];
  for (const mode of model.nearGamma.modes) {
    const host = root.querySelector('[data-mode-orbit="' + mode.name + '"]');
    if (!host) continue;
    const top = orientation[mode.name].component !== 2;
    const orbit = mountOrbit(host, model, {
      compact: true,
      view: top ? 'top' : 'side',
      rotation: top ? undefined : obliqueSide,
      atoms: comparisonAtoms,
      unitCellOutline: true,
      highlights: comparisonAtoms,
      zoom: top ? 1.30 : 1.34,
      axes: true,
    });
    if (orbit) {
      orbit.instance.canvas.setAttribute('aria-labelledby', 'g05-mode-label-' + mode.name);
      const group = top ? inPlane : outOfPlane;
      group.push(orbit);
    }
    const phaseOrigin = displayPhase(mode);
    let fallback;
    drawModes.push(phase => {
      const modePhase = phaseOrigin + phase;
      orbit?.set(mode, modePhase);
      if (!orbit?.available) {
        fallback ??= drawFallback(host.querySelector('svg'), model, mode, top);
        fallback(modePhase);
      }
    });
  }

  for (const group of [inPlane, outOfPlane]) {
    for (const orbit of group) {
      orbit.instance.setRotationCallback(rotation => {
        for (const peer of group) {
          if (peer !== orbit) peer.instance.setRotation(rotation);
        }
      });
    }
  }

  const doc = root.ownerDocument;
  const browser = doc.defaultView;
  const reducedMotion = browser.matchMedia('(prefers-reduced-motion: reduce)');
  let matrixVisible = !browser.IntersectionObserver;
  let animation = null;
  let lastDraw = null;
  let elapsed = 0;

  function draw() {
    const phase = fullTurn * elapsed / displayPeriod;
    for (const drawMode of drawModes) drawMode(phase);
  }

  function frame(now) {
    lastDraw ??= now;
    const delta = now - lastDraw;
    if (delta >= 30) {
      elapsed = (elapsed + delta) % displayPeriod;
      lastDraw = now;
      draw();
    }
    animation = browser.requestAnimationFrame(frame);
  }

  function stop() {
    if (animation !== null) browser.cancelAnimationFrame(animation);
    animation = null;
    lastDraw = null;
  }

  function updatePlayback() {
    if (!matrixVisible || doc.hidden || reducedMotion.matches) {
      stop();
      if (reducedMotion.matches && elapsed !== 0) {
        elapsed = 0;
        draw();
      }
    } else if (animation === null) {
      animation = browser.requestAnimationFrame(frame);
    }
  }

  const observer = browser.IntersectionObserver ? new browser.IntersectionObserver(([entry]) => {
    matrixVisible = entry.isIntersecting;
    updatePlayback();
  }) : null;
  observer?.observe(root.querySelector('.g05-mode-matrix'));
  doc.addEventListener('visibilitychange', updatePlayback);
  reducedMotion.addEventListener('change', updatePlayback);
  draw();
  updatePlayback();

  return () => {
    stop();
    observer?.disconnect();
    doc.removeEventListener('visibilitychange', updatePlayback);
    reducedMotion.removeEventListener('change', updatePlayback);
    for (const orbit of [...inPlane, ...outOfPlane]) orbit.dispose();
  };
}
