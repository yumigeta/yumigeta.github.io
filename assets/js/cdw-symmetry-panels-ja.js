(() => {
  'use strict';

  const escape = value => String(value).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const coord = value => Number(value.toFixed(3));
  const point = (x, y) => coord(x) + ' ' + coord(y);

  // x and y are the label's anchor and visual center, in the plot's viewBox.
  function math(x, y, tex, { size = 16, anchor = 'middle', color = 'var(--cdw-ink)', width = 180 } = {}) {
    const align = anchor === 'start' ? 'start' : anchor === 'end' ? 'end' : 'center';
    const left = x - (align === 'start' ? 0 : align === 'end' ? width : width / 2);
    const height = size * 1.85;
    const markup = window.katex?.renderToString
      ? window.katex.renderToString(tex, { output: 'html', throwOnError: false, strict: 'ignore' })
      : escape(tex);
    return '<foreignObject class="cdw-ref-math-box" x="' + coord(left) + '" y="' +
      coord(y - height / 2) + '" width="' + width + '" height="' + coord(height) +
      '" overflow="visible" aria-hidden="true"><div xmlns="http://www.w3.org/1999/xhtml" class="cdw-ref-math" style="justify-content:' +
      align + ';font-size:' + size + 'px;color:' + escape(color) + '">' + markup + '</div></foreignObject>';
  }

  function arrow(x1, y1, x2, y2, {
    color = 'var(--cdw-ink)', width = 2.5, head = 10, half = 4.5, both = false, dash = ''
  } = {}) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length < 0.01) return '';
    const ux = (x2 - x1) / length;
    const uy = (y2 - y1) / length;
    const depth = Math.min(head, length * (both ? 0.43 : 0.75));
    const side = half * depth / head;
    const value = escape(color);
    const tip = (x, y, direction) => {
      const bx = x - direction * ux * depth;
      const by = y - direction * uy * depth;
      return '<path class="cdw-ref-arrow-tip" fill="' + value + '" d="M ' + point(x, y) +
        ' L ' + point(bx - uy * side, by + ux * side) + ' L ' + point(bx + uy * side, by - ux * side) + ' Z"/>';
    };
    const initial = both ? depth - Math.min(depth / 4, 0.8) : 0;
    const final = depth - Math.min(depth / 4, 0.8);
    return '<path class="cdw-ref-arrow-shaft" fill="none" stroke="' + value + '" stroke-width="' + width +
      '" stroke-linecap="round" stroke-dasharray="' + escape(dash) + '" d="M ' +
      point(x1 + ux * initial, y1 + uy * initial) + ' L ' + point(x2 - ux * final, y2 - uy * final) + '"/>' +
      tip(x2, y2, 1) + (both ? tip(x1, y1, -1) : '');
  }

  window.CdwReference = Object.freeze({ math, arrow });
})();

(() => {
  'use strict';

  const safe = value => String(value).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const n = value => Number(value.toFixed(3));
  const cssClass = css => css ? 'class="' + safe(css) + '" ' : '';
  const svgLine = (x1, y1, x2, y2, css) => '<line ' + cssClass(css) +
    'x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '"/>';
  const svgDot = (x, y, r, css) => '<circle ' + cssClass(css) + 'cx="' + n(x) + '" cy="' +
    n(y) + '" r="' + n(r) + '"/>';
  const svgText = (x, y, text, css = 'cdw1-tick', anchor = 'middle') => '<text ' + cssClass(css) +
    'x="' + n(x) + '" y="' + n(y) + '" text-anchor="' + safe(anchor) + '">' + safe(text) + '</text>';
  const svgPath = (points, css) => '<path ' + cssClass(css) + 'd="' +
    points.map(([x, y], i) => (i ? 'L' : 'M') + n(x) + ' ' + n(y)).join(' ') + '"/>';
  window.Cdw1 = Object.freeze({ svgLine, svgDot, svgText, svgPath });
})();

(() => {
  'use strict';

  const panel = document.getElementById('cdw01-density');
  if (!panel?.classList.contains('cdw1-panel-01')) return;
  const { math, arrow } = window.CdwReference;
  const { svgLine: line, svgText: label, svgDot: circle, svgPath: path } = window.Cdw1;
  const localized = (ja, en) => document.documentElement.lang === 'ja' ? ja : en;
  const brown = 'var(--cdw1-brown)';
  const muted = 'var(--cdw1-muted)';
  const left = 63;
  const right = 694;
  const ticks = [-1, 0, 1, 2, 3];
  const sites = [-.5, .5, 1.5, 2.5];
  const x = u => left + (right - left) * (u + 1) / 4;
  const density = u => 1 + 0.5 * Math.cos(Math.PI * u);
  const shiftedSite = u => u - 0.19 * Math.sin(Math.PI * u);
  const minMax = (start, end) => Array.from({ length: 65 }, (_, i) => start + (end - start) * i / 64);
  const labelNumber = value => String(value).replace('-', '−');
  const y = (v, mean) => mean - 88 * (v - 1);
  const curvePoints = (start, end, mean) => minMax(start, end).map(u => [x(u), y(density(u), mean)]);

  function axes(mean, chain, tickLabel) {
    const top = mean - 57;
    const bottom = mean + 57;
    const axisTitle = math(10, mean, 'a n(x)', { size: 17, width: 90, color: muted });
    const yAxis = [.5, 1, 1.5].map(v =>
      line(left, y(v, mean), right, y(v, mean), 'cdw1-grid') +
      label(left - 12, y(v, mean) + 5, labelNumber(v), 'cdw1-tick', 'end')).join('');
    const xAxis = ticks.map(u => line(x(u), top, x(u), bottom, 'cdw1-grid') +
      label(x(u), tickLabel + 4, labelNumber(u))).join('');
    return yAxis + xAxis + line(left, top, left, bottom, 'cdw1-axis') +
      '<g transform="rotate(-90 10 ' + mean + ')">' + axisTitle + '</g>' +
      label(x(2.56) - 7, tickLabel + 4, localized('位置', 'Position'), 'cdw1-density-label', 'end') +
      math(x(2.56), tickLabel, 'x/a', { size: 17, width: 70, color: muted, anchor: 'start' }) +
      line(left, chain, right, chain, 'cdw1-density-chain');
  }

  function measure(from, to, level, words, tex, strong) {
    const middle = (x(from) + x(to)) / 2;
    const wordsWidth = words.length * localized(16, 8);
    const mathWidth = tex.length * 10;
    const gap = wordsWidth + mathWidth + 18;
    const mathStart = middle + (wordsWidth - mathWidth) / 2 + 3;
    const cls = 'cdw1-density-measure';
    const edge = i => line(x(i), level - 5, x(i), level + 5, cls);
    return edge(from) + edge(to) +
      line(x(from), level, middle - gap / 2, level, cls) +
      line(middle + gap / 2, level, x(to), level, cls) +
      label(mathStart - 5, level + 5, words,
        'cdw1-density-label cdw1-density-brown' + (strong ? ' cdw1-density-measure-key' : ''), 'end') +
      math(mathStart, level + 1, tex, { size: 18, color: brown, anchor: 'start', width: 40 });
  }

  const uniform = panel.querySelector('#cdw-density-uniform');
  const uniformMean = 65;
  const uniformChain = 129;
  uniform.innerHTML = axes(uniformMean, uniformChain, 157) +
    line(left, uniformMean, right, uniformMean, 'cdw1-density-baseline') +
    label(x(1), 53, localized('平均と一致', 'Equal to the mean'), 'cdw1-density-label cdw1-density-teal') +
    measure(.5, 1.5, 103, localized('原子間隔', 'Site spacing'), 'a', false) +
    sites.map(site => circle(x(site), uniformChain, 10, 'cdw1-density-atom')).join('');

  const dimerized = panel.querySelector('#cdw-density-plot');
  const dimerizedMean = 89;
  const dimerizedChain = 177;
  const filledInterval = (from, to, css) => path([
    [x(from), dimerizedMean], ...curvePoints(from, to, dimerizedMean),
    [x(to), dimerizedMean], [x(from), dimerizedMean]
  ], css);
  const fills = [[-1, -.5], [.5, 1.5], [2.5, 3]]
    .map(([a, b]) => filledInterval(a, b, 'cdw1-density-deficit')).join('') +
    [[-.5, .5], [1.5, 2.5]].map(([a, b]) => filledInterval(a, b, 'cdw1-density-excess')).join('');
  const extremes = [0, 1, 2].map(center => {
    const low = center === 1;
    const cy = y(density(center), dimerizedMean);
    const guideStyle = 'cdw1-density-guide' + (low ? ' cdw1-density-guide-low' : '');
    const pointStyle = 'cdw1-density-point' + (low ? ' cdw1-density-point-low' : '');
    return line(x(center), cy, x(center), dimerizedChain, guideStyle) +
      circle(x(center), cy, 7.5, pointStyle) +
      (center === 2 ? '' : math(x(center), cy + (low ? -26 : 27), low ? '\\delta n<0' : '\\delta n>0', {
        size: 18,
        color: low ? 'var(--cdw1-density-blue)' : 'var(--cdw1-red)',
        width: 100
      }));
  }).join('');
  const bonds = [0, 2].map(center =>
    line(x(shiftedSite(center - .5)), dimerizedChain, x(shiftedSite(center + .5)), dimerizedChain,
      'cdw1-density-bond')).join('');
  const marks = sites.map(site => {
    const displaced = shiftedSite(site);
    return circle(x(site), dimerizedChain, 10.8, 'cdw1-density-ghost') +
      arrow(x(site), dimerizedChain - 24, x(displaced), dimerizedChain - 24,
        { color: brown, width: 2, head: 10, half: 4.5 }) +
      circle(x(displaced), dimerizedChain, 11, 'cdw1-density-atom');
  }).join('');
  const bondLabels = [0, 1, 2].map(center => {
    const long = center === 1;
    const name = long ? localized('長い結合', 'Long bond') : localized('短い結合', 'Short bond');
    return label(x(center), 210, name, 'cdw1-density-label ' + (long ? 'cdw1-density-blue' : 'cdw1-density-red'));
  }).join('');
  dimerized.innerHTML = fills + axes(dimerizedMean, dimerizedChain, 233) +
    line(left, dimerizedMean, right, dimerizedMean, 'cdw1-density-baseline cdw1-density-baseline-dashed') +
    path(curvePoints(-1, 3, dimerizedMean), 'cdw1-density-curve') + extremes +
    measure(0, 2, 16, localized('山から山まで', 'Peak to peak'), '2a', true) + bonds + marks + bondLabels;
})();

(() => {
  'use strict';

  const figure = document.getElementById('cdw01-amplitude-phase');
  if (!figure) return;
  const { svgLine: line, svgText: label, svgDot: dot, svgPath: path } = window.Cdw1;
  const { math, arrow } = window.CdwReference;
  const red = 'var(--cdw1-red)';
  const brown = 'var(--cdw1-brown)';
  const x = s => 35 + (s + 2) * (522 / 7);
  const y = d => 67 - 48.5 * d;
  const waves = [
    s => Math.cos(Math.PI * s / 2),
    s => .5 * Math.cos(Math.PI * s),
    s => .5 * Math.cos(Math.PI * (s + 1) / 2),
  ];
  const base = s => .5 * Math.cos(Math.PI * s / 2);
  const grid = Array.from({ length: 8 }, (_, i) =>
    line(x(i - 2), 13, x(i - 2), 122, i === 2 ? 'cdw1-axis' : 'cdw1-grid')).join('') +
    [-1, 0, 1].map(tick =>
      line(x(-2), y(tick), x(5), y(tick), tick === 0 ? 'cdw1-zero' : 'cdw1-grid') +
      label(x(-2) - 11, y(tick) + 5.5, tick === -1 ? '−1' : tick, 'cdw1-tick', 'end')).join('') +
    line(x(-2), 13, x(-2), 122, 'cdw1-axis');

  function renderWave(fn, css) {
    return path(Array.from({ length: 211 }, (_, i) => {
      const s = -2 + i / 30;
      return [x(s), y(fn(s))];
    }), css);
  }

  function markers(row) {
    if (row === 0) {
      return dot(x(0), y(.5), 5.1, 'cdw1-p02-base-peak') +
        dot(x(0), y(1), 6.3, 'cdw1-p02-peak') +
        arrow(x(4), y(0), x(4), y(1), { color: red, width: 1.55, head: 7, half: 3.25, both: true }) +
        math(x(4) + 10, y(.26), '2A', { anchor: 'start', size: 19, color: red, width: 51 });
    }
    if (row === 1) {
      const top = 14;
      const center = x(1);
      return line(x(0), top, center - 16, top, 'cdw1-p02-red-line') +
        line(center + 16, top, x(2), top, 'cdw1-p02-red-line') +
        [0, 2].map(s => line(x(s), top - 5, x(s), top + 5, 'cdw1-p02-red-line') +
          line(x(s), top + 6, x(s), y(.5) - 4, 'cdw1-p02-guide') +
          dot(x(s), y(.5), 6.3, 'cdw1-p02-peak')).join('') +
        math(center, top, '2a', { size: 19, color: red, width: 42 });
    }
    const top = 13.5;
    return line(x(-1), top, x(-1), y(.5) - 4, 'cdw1-p02-guide') +
      line(x(0), top, x(0), y(.5) - 4, 'cdw1-p02-ref-guide') +
      arrow(x(0), top, x(-1), top, { color: brown, width: 1.9, head: 10, half: 4.8 }) +
      math(x(-.5), top - 8, '-a', { size: 17.5, color: brown, width: 42 }) +
      dot(x(0), y(.5), 5.1, 'cdw1-p02-base-peak') +
      dot(x(-1), y(.5), 6.3, 'cdw1-p02-peak');
  }

  for (const svg of figure.querySelectorAll('[data-cdw1-wave]')) {
    const row = Number(svg.dataset.cdw1Wave);
    svg.innerHTML = grid + renderWave(base, 'cdw1-p02-reference') +
      renderWave(waves[row], 'cdw1-p02-changed') + markers(row);
  }
})();

(() => {
  'use strict';

  const panel = document.querySelector('.cdw1-panel-03');
  if (!panel) return;

  const { math, arrow } = window.CdwReference;
  const { svgLine: line, svgText: label, svgDot: dot, svgPath: path } = window.Cdw1;
  const svg = panel.querySelector('#cdw-translation-plot');
  const status = panel.querySelector('#cdw-translation-result');
  const buttons = [...panel.querySelectorAll('[data-cdw1-shift]')];
  const japanese = document.documentElement.lang === 'ja';
  const copy = (ja, en) => japanese ? ja : en;
  const teal = 'var(--cdw1-teal)';
  const red = 'var(--cdw1-red)';
  const brown = 'var(--cdw1-brown)';
  const muted = 'var(--cdw1-muted)';
  const before = 'cdw1-p03-before';
  const after = 'cdw1-p03-after';
  const clip = 'cdw1-translation-chain-clip';
  const result = [
    copy('移動していないので、並進前後の波と鎖が一致する。', 'At zero shift, the original and shifted configurations coincide.'),
    copy('a だけ左へ並進すると、山と谷、結合の長短が入れ替わる。', 'Shifting left by a swaps crests and troughs and switches the positions of short and long bonds.'),
    copy('2a だけ左へ並進すると波も鎖も元に重なる。これが最小の正の周期である。', 'A leftward shift of 2a brings both the wave and the chain back onto themselves. This is the smallest positive period.')
  ];
  let shift = 1;
  let narrow = null;

  function chain(x, y, start, end, offset, tone, caption, captionX) {
    const positions = [];
    for (let j = -3; j <= 6; j += 1) {
      const site = j + .5;
      // The sites on either side of a crest move inward, giving a short bond there.
      positions.push(site - .18 * Math.sin(Math.PI * site) - offset);
    }
    const bonds = positions.slice(0, -1).map((left, index) => {
      const right = positions[index + 1];
      return right - left < 1 ? line(x(left), y, x(right), y, 'cdw1-p03-bond ' + tone) : '';
    }).join('');
    const ions = positions.map(site => dot(x(site), y, narrow ? 9.25 : 11.4, 'cdw1-p03-atom ' + tone)).join('');
    return label(captionX, y + 5.5, caption, 'cdw1-p03-label ' + tone, 'start') +
      line(start, y, end, y, 'cdw1-p03-chain-base') +
      '<g clip-path="url(#' + clip + ')">' + bonds + ions + '</g>';
  }

  function render() {
    const compact = narrow;
    const width = compact ? 504 : 720;
    const height = 380;
    const left = compact ? 82 : 114;
    const right = width - 24;
    const top = 57;
    const bottom = 211;
    const upperRow = 270;
    const lowerRow = 324;
    const axisY = 363;
    const x = u => left + (right - left) * (u + 1) / 4;
    const y = u => (bottom + top) / 2 - (bottom - top) * u;
    const ticks = [-1, 0, 1, 2, 3];
    const focus = compact ? 15 : 21;
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);

    let chart = '<defs><clipPath id="' + clip + '"><rect x="' + left + '" width="' +
      (right - left) + '" y="' + (upperRow - 15) + '" height="' + (lowerRow - upperRow + 30) +
      '"/></clipPath></defs><rect class="cdw1-p03-focus" x="' + (x(0) - focus) + '" y="28" width="' +
      2 * focus + '" height="' + (lowerRow - 16) + '" rx="9"/>';
    for (const tick of ticks) {
      chart += line(x(tick), top - 12, x(tick), lowerRow + 15, 'cdw1-p03-guide');
      chart += label(x(tick), axisY, tick < 0 ? '−1' : String(tick), 'cdw1-tick');
    }
    for (const tick of [-.5, 0, .5]) {
      chart += line(left, y(tick), right, y(tick), tick === 0 ? 'cdw1-zero' : 'cdw1-grid');
      chart += label(left - 12, y(tick) + 5, tick < 0 ? '−0.5' : String(tick), 'cdw1-tick', 'end');
    }
    chart += line(left, top - 17, left, bottom + 18, 'cdw1-axis');
    chart += line(x(0), top - 14, x(0), lowerRow + 9, 'cdw1-p03-focus-line');
    chart += label(8, axisY, copy('位置', 'Position'), 'cdw1-tick', 'start');
    chart += math(copy(46, 68), axisY - 5, 'x/a', { size: 16, width: 38, anchor: 'start', color: muted });
    chart += math(x(0) - (japanese ? 6 : -4), 15, 'x=0',
      { size: compact ? 17 : 18, width: 60, color: brown, anchor: japanese ? 'end' : 'middle' });
    chart += label(x(0) + (japanese ? 2 : -30), 20, copy('に注目', 'At'),
      'cdw1-p03-label', japanese ? 'start' : 'end');

    const curve = offset => Array.from({ length: 161 }, (_, index) => {
      const u = index / 40 - 1;
      return [x(u), y(.5 * Math.cos(Math.PI * (u + offset)))];
    });
    if (shift === 1) chart += path(curve(0), 'cdw1-p03-curve ' + before);
    chart += path(curve(shift), 'cdw1-p03-curve ' + after);

    const target = 2 - shift;
    if (shift !== 0) {
      const arrowY = 25;
      const heading = (x(2) + x(target)) / 2 + (shift === 2 ? .13 * (x(2) - x(target)) : 0);
      chart += line(x(2), arrowY, x(2), top, 'cdw1-p03-guide ' + before);
      chart += line(x(target), arrowY, x(target), top, 'cdw1-p03-guide ' + after);
      chart += arrow(x(2), arrowY, x(target), arrowY, { color: brown, width: 2.5, head: 11, half: 5.2 });
      chart += label(heading - 1, 15, copy('山が左へ', 'Crest left by'), 'cdw1-p03-label', 'end');
      chart += math(heading + 4, 10, shift === 1 ? 'a' : '2a', { size: 17, width: 48, color: brown, anchor: 'start' });
    }
    if (shift === 1) {
      chart += dot(x(0), top, 7, 'cdw1-p03-extremum ' + before);
      chart += dot(x(2), top, 7, 'cdw1-p03-extremum ' + before);
      chart += dot(x(1), top, 8.25, 'cdw1-p03-extremum ' + after);
      chart += dot(x(0), bottom, 8.25, 'cdw1-p03-extremum ' + after);
      chart += label(x(0) + 16, top - 10, copy('山', 'Crest'), 'cdw1-p03-label ' + before, 'start');
      chart += label(x(0) + 16, bottom + 9, copy('谷', 'Trough'), 'cdw1-p03-label ' + after, 'start');
    } else {
      chart += dot(x(0), top, 8.25, 'cdw1-p03-extremum ' + after);
      chart += label(x(0) + 15, top - 10, copy('前後が一致', 'Curves coincide'), 'cdw1-p03-label ' + after, 'start');
    }
    chart += chain(x, upperRow, left, right, 0, before, copy('並進前', 'Before'), 8);
    chart += chain(x, lowerRow, left, right, shift, after, copy('並進後', 'After'), 8);
    chart += label(x(0), upperRow - 12, copy('短い', 'Short'), 'cdw1-p03-label ' + before);
    chart += label(x(0), lowerRow - 12, shift === 1 ? copy('長い', 'Long') : copy('短い', 'Short'), 'cdw1-p03-label ' + after);
    svg.innerHTML = chart;
  }

  function resize() {
    const next = svg.clientWidth < 395;
    if (next !== narrow) {
      narrow = next;
      render();
    }
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      shift = Number(button.dataset.cdw1Shift);
      for (const choice of buttons) choice.setAttribute('aria-pressed', String(choice === button));
      render();
      status.textContent = result[shift];
    });
  }
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(svg);
  resize();
})();

(() => {
  'use strict';

  const panel = document.getElementById('cdw01-commensurability');
  if (!panel?.classList.contains('cdw1-panel-04')) return;
  const ja = document.documentElement.lang.startsWith('ja');
  const label = (japanese, english) => ja ? japanese : english;
  const rootFive = Math.sqrt(5);
  const wavelengths = {
    double: { numerator: 2, denominator: 1 },
    rational: { numerator: 5, denominator: 2 },
    irrational: null,
  };

  const slider = panel.querySelector('#cdw-shift');
  const shiftValue = panel.querySelector('#cdw-shift-value');
  const diagram = panel.querySelector('#cdw-period-plot');
  const rail = diagram.querySelector('.cdw1p04-rail');
  const grid = diagram.querySelector('.cdw1p04-grid');
  const ticks = diagram.querySelector('.cdw1p04-ticks');
  const minimumBand = diagram.querySelector('.cdw1p04-minimum');
  const latticeRow = diagram.querySelector('[data-markers="lattice"]');
  const waveRow = diagram.querySelector('[data-markers="wave"]');
  const selectedShift = panel.querySelector('[data-selected-shift]');
  const alignment = panel.querySelector('[data-alignment]');
  const minimumCaption = panel.querySelector('[data-minimum-caption]');
  const wavelengthsButtons = [...panel.querySelectorAll('button[data-period]')];
  const tableRows = [...panel.querySelectorAll('[data-period-row]')];

  let mode = 'rational';
  // Store ordinary shifts as integer tenths. A wave marker at an irrational
  // distance keeps its exact multiple of √5 when the wavelength changes.
  let position = { tenths: Math.round(Number(slider.defaultValue) * 10) };

  function numeric(shift) {
    return shift.rootMultiple === undefined ? shift.tenths / 10 : shift.rootMultiple * rootFive;
  }

  function coefficient(shift, tex = false) {
    if (shift.rootMultiple === undefined) return String(shift.tenths / 10);
    const multiplier = shift.rootMultiple === 1 ? '' : String(shift.rootMultiple);
    return multiplier + (tex ? '\\sqrt{5}' : '√5');
  }

  function mathTeX(element, tex, fallback) {
    if (window.katex?.render) window.katex.render(tex, element, { throwOnError: false });
    else element.textContent = fallback;
  }

  function place(element, value) {
    element.style.setProperty('--pos', (value / 6 * 100) + '%');
    return element;
  }

  function wavePosition(index) {
    const ratio = wavelengths[mode];
    if (index === 0) return { tenths: 0 };
    if (ratio) return { tenths: 10 * index * ratio.numerator / ratio.denominator };
    return { rootMultiple: index };
  }

  function matchesLattice() {
    return position.tenths !== undefined && position.tenths % 10 === 0;
  }

  function matchesWave() {
    if (position.tenths === 0) return true;
    const ratio = wavelengths[mode];
    if (!ratio) return position.rootMultiple !== undefined;
    return position.tenths !== undefined &&
      position.tenths * ratio.denominator % (10 * ratio.numerator) === 0;
  }

  function selectShift(next) {
    position = next;
    update();
  }

  function createMarker(row, shift, kind, index) {
    const button = place(document.createElement('button'), numeric(shift));
    const formatted = coefficient(shift) + 'a';
    button.type = 'button';
    button.setAttribute('aria-label', kind === 'lattice'
      ? label('格子が一致する距離 ' + formatted, 'Lattice alignment at ' + formatted)
      : label('波が一致する距離 ' + formatted, 'Wave alignment at ' + formatted));
    button.dataset[kind + 'Multiple'] = String(index);
    button.addEventListener('click', () => selectShift(shift));
    row.append(button);
  }

  function plotWaveMarkers() {
    waveRow.replaceChildren();
    for (let index = 0; numeric(wavePosition(index)) <= 6; index++) {
      createMarker(waveRow, wavePosition(index), 'wave', index);
    }
  }

  function plotTicks(shift, minimum, waveMatches) {
    ticks.replaceChildren();
    for (let index = 0; index <= 6; index++) {
      const tick = place(document.createElement('span'), index);
      tick.textContent = String(index);
      tick.classList.toggle('is-current', shift === index);
      tick.classList.toggle('is-minimum', minimum === index);
      ticks.append(tick);
      rail.children[index].classList.toggle('is-passed', index <= shift);
    }
    if (waveMatches && position.tenths !== undefined && !Number.isInteger(shift)) {
      const tick = place(document.createElement('span'), shift);
      tick.className = 'is-current';
      tick.textContent = coefficient(position);
      ticks.append(tick);
    }
  }

  function update() {
    const ratio = wavelengths[mode];
    const minimum = ratio?.numerator;
    const shift = numeric(position);
    const latticeMatches = matchesLattice();
    const waveMatches = matchesWave();

    diagram.style.setProperty('--shift', (shift / 6 * 100) + '%');
    diagram.style.setProperty('--minimum', (minimum ?? 0) / 6 * 100 + '%');
    minimumBand.hidden = minimum === undefined;
    slider.value = String(shift);
    slider.setAttribute('aria-valuetext', coefficient(position) + 'a');
    const tex = 's=' + coefficient(position, true) + 'a';
    const fallback = 's = ' + coefficient(position) + 'a';
    mathTeX(shiftValue, '\\vphantom{\\sqrt{5}}' + tex, fallback);
    mathTeX(selectedShift, tex, fallback);

    const activeKind = latticeMatches && waveMatches ? 'both' :
      latticeMatches ? 'lattice' : waveMatches ? 'wave' : 'neither';
    const status = {
      both: position.tenths === 0
        ? label('出発点で両方が一致', 'Both align at the starting point')
        : label('格子と波がともに元に重なる', 'Both the lattice and wave align'),
      lattice: label('格子だけが元に重なる', 'Only the lattice aligns'),
      wave: label('波だけが元に重なる', 'Only the wave aligns'),
      neither: label('どちらも元に重ならない', 'Neither aligns'),
    };
    alignment.textContent = status[activeKind];
    alignment.dataset.alignment = activeKind;
    if (minimum === undefined) {
      minimumCaption.textContent = label('最短の共通周期なし', 'No positive common period');
    } else {
      const unit = document.createElement('span');
      mathTeX(unit, minimum + 'a', minimum + 'a');
      minimumCaption.replaceChildren(...(ja
        ? [unit, ' で初めて両方が一致']
        : ['First common alignment at ', unit]));
    }
    plotTicks(shift, minimum, waveMatches);

    for (const button of latticeRow.children) {
      button.setAttribute('aria-pressed', String(latticeMatches && Number(button.dataset.latticeMultiple) === shift));
    }
    for (const button of waveRow.children) {
      const marker = wavePosition(Number(button.dataset.waveMultiple));
      const selected = marker.tenths !== undefined ? marker.tenths === position.tenths :
        marker.rootMultiple === position.rootMultiple;
      button.setAttribute('aria-pressed', String(selected));
    }
  }

  for (let index = 0; index <= 6; index++) {
    rail.append(place(document.createElement('i'), index));
    grid.append(place(document.createElement('i'), index));
    createMarker(latticeRow, { tenths: 10 * index }, 'lattice', index);
  }
  plotWaveMarkers();

  for (const button of wavelengthsButtons) {
    button.addEventListener('click', () => {
      if (button.dataset.period === mode) return;
      mode = button.dataset.period;
      wavelengthsButtons.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
      tableRows.forEach(row => row.classList.toggle('is-selected', row.dataset.periodRow === mode));
      plotWaveMarkers();
      update();
    });
  }
  slider.addEventListener('input', () => selectShift({ tenths: Math.round(Number(slider.value) * 10) }));
  slider.addEventListener('keydown', event => {
    const directions = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10 };
    let next;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = 60;
    else if (Object.hasOwn(directions, event.key)) {
      next = Math.round(numeric(position) * 10) + directions[event.key];
    } else return;
    event.preventDefault();
    selectShift({ tenths: Math.min(60, Math.max(0, next)) });
  });
  update();
})();
