(function () {
  'use strict';

  const pageLanguage = () => document.documentElement.getAttribute('data-page-lang') ||
    document.documentElement.getAttribute('data-lang') || 'en';
  const text = (en, ja) => pageLanguage() === 'ja' ? ja : en;
  const languageRefreshers = [];

  // Lengths are in units of a and number densities in units of 1/a.
  const pi = Math.PI;
  const tau = 2 * pi;
  const variable = symbol => '<tspan class="rp-variable">' + symbol + '</tspan>';
  const wave = (x, amplitude, q, phase = 0) => amplitude * Math.cos(q * x + phase);
  const baseline = x => wave(x, 0.5, pi);
  const meanDensity = 1; // N_0/L = 1/a for a half-filled band with one orbital per site.
  const ionAmplitude = 0.19; // Schematic peak displacement in units of a.
  const ionDisplacement = (site, q, phase, amplitude) => -amplitude * Math.sin(q * site + phase);

  function line(x1, y1, x2, y2, cls) {
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`;
  }

  function label(x, y, content, anchor = 'start', cls = '') {
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${content}</text>`;
  }

  function dot(x, y, radius, cls) {
    return `<circle cx="${x}" cy="${y}" r="${radius}" class="${cls}"/>`;
  }

  function atomDot(x, y, radius, cls) {
    return dot(x, y, radius, cls + '-outline') + dot(x, y, radius, cls);
  }

  function bond(x1, x2, y, width) {
    const ends = ' x1="' + x1 + '" x2="' + x2 + '" y1="' + y + '" y2="' + y + '"';
    return '<line class="cdw-bond-outline"' + ends + ' stroke-width="' + (width + 2.4) + '"/>' +
      '<line class="cdw-density-bond"' + ends + ' stroke-width="' + width + '"/>';
  }

  function positionAxis(svg, first, last, height, left = 34) {
    const width = Math.round(svg.getBoundingClientRect().width);
    const right = width - 12;
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('height', height);
    const X = x => left + (right - left) * (x - first) / (last - first);
    const firstSite = Math.ceil(first);
    const sites = Array.from({length: Math.floor(last) - firstSite + 1}, (_, index) => firstSite + index);
    return {left, right, first, last, X, sites, chainClipId: svg.id + '-chains'};
  }

  // The origin is a bond center. Undistorted atoms are at (j + 1/2)a in every panel.
  function latticeSites(axis, shift = 0, padding = 0) {
    const positions = [];
    for (let j = Math.ceil(axis.first + shift - padding - 0.5); j + 0.5 <= axis.last + shift + padding; j++) {
      positions.push(j + 0.5);
    }
    return positions;
  }

  // Illustrative longitudinal distortion, in units of a. With δn ∝ cos(Qx+φ),
  // the ions approach each other on a bond centred at a density maximum.
  function distortedChain(axis, y, q, phase, displacement, name, style,
    {shift = 0, labelAbove = false, showArrows = true} = {}) {
    // Evaluate the distortion at the material site, then translate the entire
    // chain. This also moves the undistorted sites for noninteger shifts.
    const sites = latticeSites(axis, shift, 2);
    const pitch = axis.X(1) - axis.X(0);
    const radius = Math.min(7.5, Math.max(4, pitch * 0.16));
    const atoms = sites.map(site => site + ionDisplacement(site, q, phase, displacement) - shift);
    let bonds = '';
    let ghosts = '';
    let ions = '';
    let arrows = '';
    let shortestLength = 1;
    let shortBondLeft;
    for (let j = 0; j + 1 < sites.length; j++) {
      const left = atoms[j];
      const right = atoms[j + 1];
      const length = right - left;
      const width = Math.max(1.2, 3 + 4.8 * (1 - length));
      if (showArrows && axis.X(left) - radius >= axis.left &&
          axis.X(right) + radius <= axis.right && length < shortestLength - 1e-8) {
        shortestLength = length;
        shortBondLeft = j;
      }
      bonds += bond(axis.X(left), axis.X(right), y, width);
    }
    for (const [j, site] of sites.entries()) {
      const ref = axis.X(site - shift);
      const x = axis.X(atoms[j]);
      ghosts += atomDot(ref, y, radius, 'cdw-atom-ghost');
      ions += atomDot(x, y, radius, 'cdw-atom');
      if (j === shortBondLeft || j - 1 === shortBondLeft) {
        const arrowY = y - radius - 5;
        arrows += drawArrow(ref, arrowY, x, arrowY, 'cdw-measure');
      }
    }
    const keyX = axis.left - 8;
    const keyY = labelAbove ? y : y + 6;
    const sample = style === 'cdw-chain-before' ? 'cdw-reference' : 'cdw-wave';
    return '<g class="cdw-chain ' + style + '"><g clip-path="url(#' + axis.chainClipId + ')">' +
      bonds + ghosts + ions + arrows + '</g>' +
      (labelAbove ? label(3, y - 16, name) : label(keyX, y - 1, name, 'end')) +
      line(keyX - 17, keyY, keyX, keyY, sample) + '</g>';
  }

  // On the fixed [-1, 1] density scale, the mean is the middle shade of blue.
  function bandOpacity(value) {
    return ((1 + value) / 2).toFixed(4);
  }

  // Sample the plotted modulation at the same x positions along an atom row.
  // Colour strength uses one fixed scale, independent of which row is selected.
  function densityBand(axis, y, density) {
    const id = axis.chainClipId + '-density-' + y;
    const intervals = Math.ceil((axis.last - axis.first) * 24);
    let stops = '';
    for (let i = 0; i <= intervals; i++) {
      const offset = i / intervals;
      const value = density(axis.first + (axis.last - axis.first) * offset);
      stops += '<stop offset="' + offset + '" stop-opacity="' + bandOpacity(value) + '"/>';
    }
    const bounds = ' x="' + axis.left + '" y="' + (y - 9) + '" width="' +
      (axis.right - axis.left) + '" height="18"';
    return '<g class="cdw-density-band" aria-hidden="true"><defs><linearGradient id="' + id +
      '">' + stops + '</linearGradient></defs>' +
      '<rect' + bounds + ' fill="var(--cdw-band-pale)"/>' +
      '<rect' + bounds + ' class="cdw-band-ink" fill="url(#' + id + ')"/></g>';
  }

  function siteKey(axis, y) {
    return atomDot(axis.right - 90, y - 4, 4.5, 'cdw-atom-ghost') +
      label(axis.right, y, text("Original atom", '変位前の原子'), 'end');
  }

  function drawArrow(x1, y1, x2, y2, cls) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.hypot(dx, dy);
    if (length === 0) return '';
    const scale = Math.min(5, length * 0.48) / length;
    const hx = dx * scale;
    const hy = dy * scale;
    return line(x1, y1, x2, y2, cls) +
      `<path d="M ${x2-hx-hy/2},${y2-hy+hx/2} L ${x2},${y2} L ${x2-hx+hy/2},${y2-hy-hx/2}" class="${cls}"/>`;
  }

  // All subplots in a panel use the same position map and fixed ordinate scale.
  function graph(axis, top, bottom, min, max, ticks, title,
    {titleY = top - 8, titleEnd = axis.right, latticeTicksY} = {}) {
    const Y = value => bottom - (bottom - top) * (value - min) / (max - min);
    let axes = label(axis.left, titleY, title);
    if (latticeTicksY !== undefined) {
      axes += '<defs><clipPath id="' + axis.chainClipId + '"><rect x="' + axis.left +
        '" y="' + bottom + '" width="' + (axis.right - axis.left) + '" height="' +
        (latticeTicksY - bottom) + '"/></clipPath></defs>';
    }
    for (const x of axis.sites) {
      axes += line(axis.X(x), top, axis.X(x), bottom, 'learn-panel-grid');
      axes += label(axis.X(x), latticeTicksY ?? bottom + 15, String(x).replace('-', '−'), 'middle', 'learn-panel-tick');
    }
    for (const y of ticks) {
      axes += line(axis.left, Y(y), axis.right, Y(y), y === 0 ? 'cdw-zero' : 'learn-panel-grid');
      axes += label(axis.left - 6, Y(y) + 4, String(y).replace('-', '−'), 'end', 'learn-panel-tick');
    }
    axes += `<rect x="${axis.left}" y="${top}" width="${axis.right - axis.left}" height="${bottom - top}" class="learn-panel-axis"/>`;
    const position = variable('x') + '/' + variable('a');
    axes += latticeTicksY === undefined
      ? label(titleEnd, bottom + 34, text("Position ", '位置 ') + position, 'end')
      : label(axis.left - 11, latticeTicksY, position, 'end');
    return {axes, Y};
  }

  function curve(axis, plot, fn, cls) {
    const samples = Math.max(180, Math.ceil(axis.right - axis.left));
    const points = [];
    for (let i = 0; i <= samples; i++) {
      const x = axis.first + (axis.last - axis.first) * i / samples;
      points.push(axis.X(x).toFixed(2) + ',' + plot.Y(fn(x)).toFixed(2));
    }
    return `<polyline points="${points.join(' ')}" class="${cls}"/>`;
  }

  function bracket(axis, from, to, y, title) {
    const start = axis.X(from);
    const end = axis.X(to);
    return `<path d="M ${start},${y - 4} v 8 m 0,-4 H ${end} m 0,-4 v 8" class="cdw-bracket"/>` +
      label((start + end) / 2, y - 6, title, 'middle');
  }

  function makeDensityPlot(svg) {
    const headerOffset = svg.clientWidth < 290 ? 19 : 0;
    const plotTop = 29 + headerOffset;
    const plotBottom = 173 + headerOffset;
    const axis = positionAxis(svg, -1, 3, 300 + headerOffset);
    const plot = graph(axis, plotTop, plotBottom, 0, 1.82, [0, 0.5, 1, 1.5],
      text("Number density ", '電子数密度 ') + variable('n') + '(' + variable('x') + ') [1/' + variable('a') + ']',
      {titleY: 21, titleEnd: axis.right + 10});
    const meanY = plot.Y(meanDensity);
    const chainY = 227 + headerOffset;
    const spacing = axis.X(1) - axis.X(0);
    const radius = Math.min(7, spacing * 0.145);
    const sites = latticeSites(axis);
    const compact = spacing < 60 ? 6 : 0;
    // Include every bond center and every crossing of the mean in the sampling.
    const count = 8 * Math.ceil((axis.right - axis.left) / 12);
    const profile = Array.from({length: count + 1}, (_, j) => {
      const x = axis.first + (axis.last - axis.first) * j / count;
      return {x: axis.X(x).toFixed(2), dy: plot.Y(meanDensity + baseline(x)) - meanY};
    });

    const clip = (id, y, height) => '<clipPath id="' + id + '"><rect x="' + axis.left +
      '" y="' + y + '" width="' + (axis.right - axis.left) + '" height="' + height + '"/></clipPath>';
    const period = (from, to, title, cls) => {
      const x1 = axis.X(from);
      const x2 = axis.X(to);
      const y = chainY + 41;
      return '<g class="' + cls + '">' +
        line(x1, chainY + radius + 2, x1, y, 'cdw-guide') +
        line(x2, chainY + radius + 2, x2, y, 'cdw-guide') +
        '<path class="cdw-bracket" d="M' + x1 + ',' + (y - 5) + 'v5H' + x2 + 'v-5"/>' +
        label((x1 + x2) / 2, y + 20, title, 'middle') + '</g>';
    };
    svg.innerHTML = '<defs>' + clip('cdw-density-above', plotTop, meanY - plotTop) +
      clip('cdw-density-below', meanY, plotBottom - meanY) + '</defs>' +
      '<path class="cdw-density-excess" clip-path="url(#cdw-density-above)"/>' +
      '<path class="cdw-density-deficit" clip-path="url(#cdw-density-below)"/>' +
      densityBand(axis, chainY, baseline) +
      '<g class="cdw-density-guides"></g>' + plot.axes + '<polyline class="cdw-wave"/>' +
      line(axis.left, meanY, axis.right, meanY, 'cdw-reference') +
      line(axis.right - 111, plotTop - 12, axis.right - 98, plotTop - 12, 'cdw-mean-key') +
      label(axis.right + 6, plotTop - 8, text("Mean ", '平均 ') + variable('N') + '₀/' + variable('L') +
        ' = 1/' + variable('a'), 'end', 'cdw-mean-label') +
      label(axis.X(0), meanY - 9, text("Uniform ", '均一 ') + variable('δn') + ' = 0', 'middle', 'cdw-flat-label') +
      '<g class="cdw-density-extrema"></g><g class="cdw-chain"></g>' +
      period(0.5, 1.5, text("Lattice period ", '格子周期 ') + variable('a'), 'cdw-lattice-period') +
      period(0, 2, text("Lattice/CDW period 2", '格子周期・CDW周期 2') + variable('a'), 'cdw-cdw-period');

    const parts = name => svg.querySelector('.' + name);
    const excess = parts('cdw-density-excess');
    const deficit = parts('cdw-density-deficit');
    const trace = parts('cdw-wave');
    const flatLabel = parts('cdw-flat-label');
    const guides = parts('cdw-density-guides');
    const extrema = parts('cdw-density-extrema');
    const bandStops = Array.from(svg.querySelectorAll('.cdw-density-band stop'), stop => {
      const offset = Number(stop.getAttribute('offset'));
      return {stop, delta: baseline(axis.first + (axis.last - axis.first) * offset)};
    });
    const atomsLayer = parts('cdw-chain');
    const originalPeriod = parts('cdw-lattice-period');
    const doubledPeriod = parts('cdw-cdw-period');

    return function paint(progress) {
      // Fade out the a bracket while the chain is still uniform. A nonzero
      // dimerization has period 2a, including the intermediate configurations.
      const f = Math.max(0, (progress - 0.12) / 0.88);
      for (const {stop, delta} of bandStops) {
        stop.setAttribute('stop-opacity', bandOpacity(f * delta));
      }
      const ink = Math.min(1, 2 * f);
      const points = profile.map(point => point.x + ',' + (meanY + f * point.dy).toFixed(2));
      trace.setAttribute('points', points.join(' '));
      const area = 'M' + axis.left + ',' + meanY + 'L' + points.join(' ') +
        'L' + axis.right + ',' + meanY + 'Z';
      excess.setAttribute('d', f ? area : '');
      deficit.setAttribute('d', f ? area : '');

      let guidesMarkup = '';
      let extremaMarkup = '';
      for (const center of [0, 1, 2]) {
        const x = axis.X(center);
        const y = plot.Y(meanDensity + f * baseline(center));
        const accent = center === 1 ? 'cdw-low' : 'cdw-high';
        guidesMarkup += line(x, y, x, chainY, 'cdw-center-guide ' + accent);
        extremaMarkup += dot(x, y, 3, 'cdw-density-point ' + accent);
        if (center < 2) {
          extremaMarkup += '<path class="cdw-density-delta ' + accent + '" d="M' + (x - 3) +
            ',' + meanY + 'h6 M' + x + ',' + meanY + 'V' + y + ' M' + (x - 3) + ',' + y + 'h6"/>';
        }
        if (center === 0) extremaMarkup += label(x, y - 9, text("Excess ", '増加 ') + variable('δn') + ' &gt; 0', 'middle', accent);
        if (center === 1) extremaMarkup += label(x, y + 17, text("Deficit ", '減少 ') + variable('δn') + ' &lt; 0', 'middle', accent);
      }
      guides.innerHTML = guidesMarkup;
      extrema.innerHTML = extremaMarkup;
      guides.setAttribute('opacity', ink);
      extrema.setAttribute('opacity', ink);
      flatLabel.setAttribute('opacity', f ? 0 : 1);

      const atoms = sites.map(site => axis.X(site + ionDisplacement(site, pi, 0, ionAmplitude * f)));
      const ends = [axis.left, ...atoms, axis.right];
      let bonds = '';
      for (let j = 1; j < ends.length; j++) {
        // The two edge segments are parts of long bonds continuing off the plot.
        const width = j % 2 === 0 ? 2.4 + 2.6 * f : 2.4 - f;
        bonds += bond(ends[j - 1], ends[j], chainY, width);
      }
      let ghosts = '';
      let shifts = '';
      let ions = '';
      for (const [j, site] of sites.entries()) {
        const ref = axis.X(site);
        ghosts += atomDot(ref, chainY, radius, 'cdw-atom-ghost');
        shifts += drawArrow(ref, chainY - radius - 6, atoms[j], chainY - radius - 6, 'cdw-measure');
        ions += atomDot(atoms[j], chainY, radius, 'cdw-atom');
      }
      atomsLayer.innerHTML = bonds + '<g opacity="' + ink + '">' + ghosts + shifts + '</g>' + ions +
        '<g opacity="' + ink + '">' +
        label(axis.X(0) - compact, chainY + 23, text("Short bond", '短い結合'), 'middle') +
        label(axis.X(1) + compact, chainY + 23, text("Long bond", '長い結合'), 'middle') + '</g>';
      originalPeriod.setAttribute('opacity', Math.max(0, 1 - progress / 0.12));
      doubledPeriod.setAttribute('opacity', ink);
    };
  }

  function animatedDensityPlot() {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let width = 0;
    let language;
    let paint;
    let value;
    let target;
    let frame = 0;

    function finish() {
      cancelAnimationFrame(frame);
      frame = 0;
      value = target;
      if (paint) paint(value);
    }
    reducedMotion.addEventListener('change', () => { if (reducedMotion.matches) finish(); });

    return function draw(svg, choice) {
      const next = choice === 'on' ? 1 : 0;
      const currentWidth = svg.clientWidth;
      if (value === undefined) value = target = next;
      if (width !== currentWidth || language !== pageLanguage()) {
        width = currentWidth;
        language = pageLanguage();
        paint = makeDensityPlot(svg);
        paint(value);
      }
      if (target === next) return;
      target = next;
      if (reducedMotion.matches || value === target) {
        finish();
        return;
      }
      cancelAnimationFrame(frame);
      const from = value;
      const started = performance.now();
      const duration = 480 * Math.abs(target - from);
      function advance(now) {
        const t = Math.min(1, Math.max(0, (now - started) / duration));
        value = from + (target - from) * t * t * (3 - 2 * t);
        if (t === 1) {
          finish();
        } else {
          paint(value);
          frame = requestAnimationFrame(advance);
        }
      }
      frame = requestAnimationFrame(advance);
    };
  }

  function drawComparison(svg, choice) {
    const width = svg.clientWidth;
    const labelAbove = width < 300;
    const keyRowOffset = width < 250 ? 26 : 0;
    const height = (labelAbove ? 294 : 277) + keyRowOffset;
    const axis = positionAxis(svg, -2, 5, height, labelAbove ? 48 : 76);
    const top = 29;
    const bottom = 173;
    const originalRow = labelAbove ? 205 : 196;
    const changedRow = labelAbove ? 243 : 226;
    const plot = graph(axis, top, bottom, -1.2, 1.6, [-1, -0.5, 0, 0.5, 1],
      text("Density change ", '密度変調 ') + variable('δn') + ' [1/' + variable('a') + ']', {latticeTicksY: changedRow + 22});

    const baseAmplitude = 0.5;
    const baseQ = pi / 2;
    const compareWavelengths = choice === 'wavevector';
    const q = compareWavelengths ? 2 * baseQ : baseQ;
    const phase = choice === 'phase' ? pi / 2 : 0;
    const factor = choice === 'amplitude' ? 2 : 1;
    // For X_j/a = j + 1/2, |sin(Q X_j)| changes from 1/√2 to 1 when Q doubles.
    // Match the displacement at the atoms so the comparison isolates the spacing.
    const changedDisplacement = ionAmplitude * (compareWavelengths ? Math.SQRT1_2 : factor);
    const chainOptions = {labelAbove, showArrows: !compareWavelengths};
    const baseY = plot.Y(baseAmplitude);
    const origin = axis.X(0);
    const referencePeak = x => dot(axis.X(x), baseY, 4.7, 'cdw-mark-ref');
    const changedPeak = (x, amplitude = baseAmplitude) =>
      dot(axis.X(x), plot.Y(amplitude), 3.8, 'cdw-mark');
    const latticeGuide = x => line(axis.X(x), baseY, axis.X(x), changedRow, 'cdw-guide');

    let measurement;
    let peaks;
    let guides;
    let comparisonLabel;
    switch (choice) {
      case 'amplitude': {
        comparisonLabel = text("A ×2", '振幅2倍');
        const amplitude = factor * baseAmplitude;
        const measureX = origin + 10;
        const topY = plot.Y(amplitude);
        measurement = line(origin, baseY, measureX, baseY, 'cdw-guide') +
          line(origin, topY, measureX, topY, 'cdw-guide') +
          drawArrow(measureX, baseY, measureX, topY, 'cdw-measure');
        peaks = referencePeak(0) + changedPeak(0, amplitude);
        guides = latticeGuide(0);
        break;
      }
      case 'wavevector': {
        comparisonLabel = text("Q ×2", '波数2倍');
        const referenceY = baseY - 37;
        const changedY = baseY - 15;
        const peakGuide = (x, y) => line(axis.X(x), y + 4, axis.X(x), baseY - 4, 'cdw-guide');
        measurement = peakGuide(0, referenceY) + peakGuide(2, changedY) + peakGuide(4, referenceY) +
          '<g class="cdw-span-ref">' + bracket(axis, 0, 4, referenceY, '4' + variable('a')) + '</g>' +
          '<g class="cdw-span-changed">' + bracket(axis, 0, 2, changedY, '2' + variable('a')) + '</g>';
        peaks = referencePeak(0) + changedPeak(0) + changedPeak(2) + referencePeak(4);
        guides = latticeGuide(0) + latticeGuide(2) + latticeGuide(4);
        break;
      }
      default: {
        comparisonLabel = text("Phase +", '位相 +') + variable('π') + '/2';
        const shift = -phase / baseQ;
        const shifted = axis.X(shift);
        const arrowY = baseY - 12;
        measurement = line(origin, baseY, origin, arrowY, 'cdw-guide') +
          line(shifted, baseY, shifted, arrowY, 'cdw-guide') +
          drawArrow(origin, arrowY, shifted, arrowY, 'cdw-measure') +
          label((origin + shifted) / 2, arrowY - 6, '−' + variable('a'), 'middle');
        peaks = referencePeak(0) + changedPeak(shift);
        guides = latticeGuide(0) + latticeGuide(shift);
      }
    }

    const original = x => wave(x, baseAmplitude, baseQ);
    const changed = x => wave(x, baseAmplitude * factor, q, phase);
    const displacementLabel = choice === 'amplitude' ? text("Displacement ×2 (schematic)", '原子変位 ×2（模式）') : text("Displacement (schematic)", '原子変位（模式）');
    const keyY = changedRow + 44;
    svg.innerHTML = densityBand(axis, originalRow, original) + densityBand(axis, changedRow, changed) +
      plot.axes + guides +
      curve(axis, plot, changed, 'cdw-wave') + curve(axis, plot, original, 'cdw-reference') +
      measurement + peaks +
      distortedChain(axis, originalRow, baseQ, 0, ionAmplitude, text("Reference", '基準の変調'), 'cdw-chain-before', chainOptions) +
      distortedChain(axis, changedRow, q, phase, changedDisplacement, comparisonLabel, 'cdw-chain-after', chainOptions) +
      label(3, keyY, displacementLabel) + siteKey(axis, keyY + keyRowOffset);
  }

  // For a reduced rational wavelength, m is the shortest common period in units of a.
  const ratios = {
    double: {length: 2, m: 2},
    rational: {length: 5 / 2, m: 5},
    irrational: {length: Math.sqrt(5)}
  };

  function isWholeWavePeriod(ratio, shift) {
    const turns = shift / ratio.length;
    return Math.abs(turns - Math.round(turns)) <= 8 * Number.EPSILON * Math.max(1, turns);
  }

  function drawPeriods(svg, choice, shift) {
    const axis = positionAxis(svg, -1, 7, 257, 48);
    const plotTop = 29;
    const plotBottom = 147;
    const originalRow = 167;
    const translatedRow = 197;
    const plot = graph(axis, plotTop, plotBottom, -1.25, 1.25, [-1, 0, 1],
      text("Modulation ", '変調 ') + variable('δn') + '/' + variable('A'), {latticeTicksY: 228});
    const ratio = ratios[choice];
    const q = tau / ratio.length;
    const original = x => Math.cos(q * x);
    const waveMatches = isWholeWavePeriod(ratio, shift);
    const translated = waveMatches ? original : x => original(x + shift);

    const start = axis.X(0);
    const end = axis.X(shift);
    const floor = translatedRow + 12;
    const startY = plot.Y(1);
    const endY = plot.Y(translated(0));
    const selectedSpan = '<rect class="cdw-period-window" x="' + start + '" y="' + plotTop +
      '" width="' + (end - start) + '" height="' + (floor - plotTop) + '"/>';
    const boundaries = line(start, plotTop, start, floor, 'cdw-period-guide') +
      line(end, plotTop, end, floor, 'cdw-period-guide');
    const correspondence = waveMatches ? '' : line(start, endY, end, endY, 'cdw-period-guide');
    const marks = dot(start, startY, 4.8, 'cdw-mark-ref') +
      dot(end, endY, 4.8, 'cdw-mark-ref') + dot(start, endY, 3.1, 'cdw-mark');

    const commonPeriod = ratio.m
      ? text("Shortest common period ", '最短共通周期 ') + ratio.m + variable('a')
      : text("No common period", '共通周期なし');

    svg.innerHTML = selectedSpan +
      densityBand(axis, originalRow, original) + densityBand(axis, translatedRow, translated) +
      boundaries + plot.axes + correspondence +
      // Draw the dashed original on top of the solid curve, including at exact matches.
      curve(axis, plot, translated, 'cdw-wave') + curve(axis, plot, original, 'cdw-reference') +
      marks + label(axis.right, plotTop - 8, commonPeriod, 'end') +
      distortedChain(axis, originalRow, q, 0, ionAmplitude, text("Before shift", '並進前'), 'cdw-chain-before') +
      distortedChain(axis, translatedRow, q, 0, ionAmplitude, text("After shift", '並進後'), 'cdw-chain-after', {shift}) +
      line(start, floor, end, floor, 'cdw-bracket') + siteKey(axis, 250);
  }

  function alignment(choice, shift) {
    const ratio = ratios[choice];
    const latticeMatches = Number.isInteger(shift);
    if (isWholeWavePeriod(ratio, shift)) {
      return latticeMatches
        ? text("The atomic arrangement and density wave both coincide with their original configurations.", '原子の配置と密度波がともに重なる。')
        : text("The density wave coincides with its original pattern. The reference lattice and atomic arrangement are shifted.", '密度波は重なる。基準格子と原子の配置はずれる。');
    }
    if (latticeMatches && choice === 'double') return text("Peaks and troughs interchange, as do short and long bonds.", '山と谷、短い結合と長い結合がそれぞれ入れ替わる。');
    return latticeMatches
      ? text("The reference lattice coincides with itself. The displaced atomic arrangement and density wave are shifted.", '基準格子は重なる。変位した原子の配置と密度波はずれる。')
      : text("The reference lattice, displaced atomic arrangement, and density wave are all shifted from their original configurations.", '基準格子、変位した原子の配置、密度波はそれぞれ元からずれる。');
  }

  function enableShiftControl(slider) {
    function setValue(value) {
      slider.valueAsNumber = value;
      slider.dispatchEvent(new Event('input', {bubbles: true}));
    }
    // A pressed thumb stays on an integer throughout the detent. On the next
    // native input outside it the thumb resumes tracking the pointer directly.
    let dragPointer = null;
    slider.addEventListener('pointerdown', event => {
      if (event.isPrimary && event.button === 0) dragPointer = event.pointerId;
    });
    function snapToInteger() {
      const value = slider.valueAsNumber;
      const nearest = Math.round(value);
      const snapRadius = 0.12;
      if (value === nearest || Math.abs(value - nearest) > snapRadius + Number.EPSILON * nearest) return false;
      slider.valueAsNumber = nearest;
      return true;
    }
    slider.addEventListener('input', () => {
      if (dragPointer !== null) snapToInteger();
    }, {capture: true});
    function finishDrag(event) {
      if (event.pointerId !== dragPointer) return;
      dragPointer = null;
      if (event.type === 'pointerup' && snapToInteger()) {
        slider.dispatchEvent(new Event('input', {bubbles: true}));
      }
    }
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    slider.addEventListener('keydown', event => {
      dragPointer = null;
      const steps = {ArrowLeft: -0.01, ArrowDown: -0.01, ArrowRight: 0.01, ArrowUp: 0.01, PageDown: -1, PageUp: 1};
      if (!Object.hasOwn(steps, event.key)) return;
      event.preventDefault();
      const value = slider.valueAsNumber + steps[event.key];
      setValue(Math.max(Number(slider.min), Math.min(Number(slider.max), Number(value.toFixed(12)))));
    });
  }

  function connect(panel, draw, update) {
    const svg = panel.querySelector('svg.learn-panel-plot');
    const buttons = Array.from(panel.querySelectorAll('button[data-choice]'));
    const slider = panel.querySelector('input[type="range"]');
    const selected = () => buttons.find(button => button.getAttribute('aria-pressed') === 'true').dataset.choice;
    const renderPlot = () => {
      if (svg.clientWidth > 0) draw(svg, selected(), slider ? Number(slider.value) : 0);
    };
    function refresh() {
      const choice = selected();
      if (update) update(choice, slider);
      renderPlot();
    }
    for (const button of buttons) {
      button.addEventListener('click', () => {
        for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
        refresh();
      });
    }
    if (slider) slider.addEventListener('input', refresh);
    languageRefreshers.push(refresh);
    refresh();
    new ResizeObserver(renderPlot).observe(svg.parentElement);
  }

  const densityPanel = document.getElementById('cdw01-density');
  connect(densityPanel, animatedDensityPlot(), choice => {
    document.getElementById('cdw-density-result').textContent = choice === 'on'
      ? text("The atoms form pairs. Electron number density is highest at the centers of short bonds and lowest at the centers of long bonds. The density modulation period is twice the lattice spacing.", '原子は対を作り、電子数密度は短い結合の中央で最大、長い結合の中央で最小。密度変調の周期は格子間隔の2倍。')
      : text("The atoms are equally spaced and the electron number density is uniform. The density modulation is zero.", '原子は等間隔に並び、電子数密度は一定。密度変調はゼロ。');
  });
  const comparisonDescriptions = {
    amplitude: () => text("The peak height increases from 0.5/a to 1/a. In this example the atomic displacement also doubles, and the short bonds become shorter.", '山の高さは0.5/aから1/aになり、この例では原子の変位も2倍になる。短い結合はさらに縮む。'),
    phase: () => text("The peaks and short bonds move together to the left by one lattice spacing. The period remains 4a.", '山と短い結合がそろって左へ格子間隔一つ分だけ移る。周期は4aのまま。'),
    wavevector: () => text("The wavelength from one peak to the next decreases from 4a to 2a. The magnitude of each atomic displacement is the same in both rows. Short and long bonds alternate in the lower row.", '山から次の山までの波長が4aから2aに縮む。各原子の変位の大きさは両列で同じ。下段では短い結合と長い結合が交互に並ぶ。')
  };
  connect(document.getElementById('cdw01-amplitude-phase'), drawComparison, choice => {
    document.getElementById('cdw-wave-result').textContent = comparisonDescriptions[choice]();
  });
  enableShiftControl(document.getElementById('cdw-shift'));
  connect(document.getElementById('cdw01-commensurability'), drawPeriods, (choice, slider) => {
    const shift = Number(slider.value);
    const displayed = Number(shift.toFixed(3));
    const rounded = displayed !== shift;
    const multiple = displayed === 1 ? '' : String(displayed);
    document.getElementById('cdw-shift-value').innerHTML = (rounded ? '≈ ' : '') + multiple + '<i class="rp-variable">a</i>';
    slider.setAttribute('aria-valuetext', text((rounded ? 'Approximately ' : '') + displayed + ' lattice spacings',
      '格子間隔の' + (rounded ? '約' : '') + displayed + '倍'));
    const minimum = ratios[choice].m;
    document.getElementById('cdw-period-result').textContent = alignment(choice, shift) + text(' ', '') +
      (minimum ? text('The shortest common period is ' + minimum + ' lattice spacings.',
        '最短の共通周期は格子間隔の' + minimum + '倍。') : text("There is no finite common period.", '有限の共通周期はない。'));
  });
  new MutationObserver(() => languageRefreshers.forEach(refresh => refresh())).observe(
    document.documentElement, {attributes: true, attributeFilter: ['data-lang', 'data-page-lang']});
})();
