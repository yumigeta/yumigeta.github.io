(() => {
  'use strict';

  const escape = value => String(value).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
  const coord = value => Number(value.toFixed(3));
  const point = (x, y) => coord(x) + ' ' + coord(y);

  // x and y are the label's anchor and visual center, in the plot's viewBox.
  function math(x, y, tex, { size = 16, anchor = 'middle', color = 'var(--cr-ink)', width = 180 } = {}) {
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
    color = 'var(--cr-ink)', width = 2.5, head = 10, half = 4.5, both = false, dash = ''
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

  window.CrystalRaman = Object.freeze({ math, arrow });
})();

(() => {
  'use strict';

  function init() {
    const panel = document.querySelector('[data-cr01-lang]');
    if (!panel) return;

    const ja = panel.dataset.cr01Lang === 'ja';
    const labels = ja ? {
      detector: '遠方の検出点', detectorShort: '検出点', origin: '原点', cell: '位置',
      geometryNote: ['この図では、位置 R からの光路が', '赤い区間の分だけ短い。'],
      direction: '光の進む向き', crest: '山', trough: '谷',
      play: '波の到着を追う', pause: '一時停止', resume: '続きから再生', replay: 'もう一度見る',
      simultaneous: '同時に出た二つの波の山を追う。',
      first: '位置 R からの山が検出点 P に到着した。',
      second: '原点からの山が検出点 P に到着した。',
      pathPlot: '検出点 P を右端にそろえた二つの光路。同時に出た山に印を付けている。',
      fieldPlot: '検出点 P での電場の時間変化。青と橙は二つの波、黒は電場の和を示す。'
    } : {
      detector: 'Distant detector', detectorShort: 'Detector', origin: 'Origin', cell: 'Position',
      geometryNote: ['Here the path from R is shorter', 'by the length marked in red.'],
      direction: 'Direction of propagation', crest: 'Crest', trough: 'Trough',
      play: 'Follow the crests', pause: 'Pause', resume: 'Resume', replay: 'Play again',
      simultaneous: 'Follow the two crests emitted at the same time.',
      first: 'The crest from R reached detector P.',
      second: 'The crest from the origin reached detector P.',
      pathPlot: 'Two optical paths aligned at detector P on the right. Markers track crests emitted at the same time.',
      fieldPlot: 'Electric field over time at detector P. The blue and orange curves show the two waves. The black curve shows their sum.'
    };
    const presets = [
      {
        gap: 0, length: '0', delay: '0',
        announcement: ja
          ? '光路差と到着時刻の差は0。二つの波は同位相で、合成振幅は2。'
          : 'The path and arrival time differences are zero. The waves are in phase, with a combined amplitude of 2.'
      },
      {
        gap: 0.25, length: '\\lambda_{\\mathrm s}/4', delay: 'T_{\\mathrm s}/4',
        announcement: ja
          ? '光路差は4分の1波長。山の到着は4分の1周期ずれ、位相差は90度、合成振幅は約1.41。'
          : 'The paths differ by a quarter wavelength. The crests arrive a quarter period apart, giving a 90-degree phase difference and a combined amplitude of about 1.41.'
      },
      {
        gap: 0.5, length: '\\lambda_{\\mathrm s}/2', delay: 'T_{\\mathrm s}/2',
        announcement: ja
          ? '光路差は半波長。山の到着は半周期ずれ、位相差は180度、合成振幅は0。'
          : 'The paths differ by half a wavelength. The crests arrive half a period apart, giving a 180-degree phase difference and a combined amplitude of 0.'
      },
      {
        gap: 1, length: '\\lambda_{\\mathrm s}', delay: 'T_{\\mathrm s}',
        announcement: ja
          ? '光路差は1波長。印の付いた山の到着は1周期ずれる。連続波は同位相で重なり、合成振幅は2。'
          : 'The paths differ by one wavelength. The marked crests arrive one period apart. The continuous waves are in phase, with a combined amplitude of 2.'
      }
    ];

    const { math, arrow } = window.CrystalRaman;
    const color = {
      ink: 'var(--cr-ink)', muted: 'var(--cr-muted)', blue: 'var(--cr01-blue)',
      orange: 'var(--cr01-orange)', red: 'var(--cr01-red)', slate: 'var(--cr01-slate)',
      axis: 'var(--cr-axis)', grid: 'var(--cr-grid)', brown: 'var(--cr-brown)'
    };
    const by = name => panel.querySelector('[data-cr01-' + name + ']');
    const geometry = by('geometry');
    const arrival = by('arrival');
    const field = by('field');
    const announce = by('announce');
    const playButton = by('play');
    const tabs = [...panel.querySelectorAll('[data-cr01-select]')];
    const panes = [...panel.querySelectorAll('[data-cr01-mode]')];
    const gapButtons = [...panel.querySelectorAll('[data-cr01-gap]')];
    const readouts = [...panel.querySelectorAll('[data-cr01-preset]')];

    const periodMs = 2750;
    const holdMs = 1350;
    const lateArrival = 2;
    const tau = 2 * Math.PI;
    const paths = { origin: 131, detector: 750, top: 73, bottom: 184, amplitude: 31 };
    const plot = { left: 58, right: 780, center: 143, amplitude: 42, endTime: 2.25 };
    const wavelength = (paths.detector - paths.origin) / lateArrival;
    let mode = 'length';
    let preset = presets[1];
    let playback = 'play';
    let frameRequest = null;
    let elapsed = 0;
    let previousTime = null;

    const coord = n => Number(n.toFixed(3));
    const between = ([x0, y0], [x1, y1], ratio) => [x0 + (x1 - x0) * ratio, y0 + (y1 - y0) * ratio];
    const polyline = (points, stroke, width, extra = '') => (
      '<path d="M' + points.map(([x, y]) => coord(x) + ' ' + coord(y)).join(' L') +
      '" fill="none" stroke="' + stroke + '" stroke-width="' + width +
      '" stroke-linecap="round" stroke-linejoin="round" ' + extra + '/>'
    );
    const guides = (points, stroke = color.axis) => polyline(points, stroke, 1.6, 'stroke-dasharray="4 5"');
    const dot = ([x, y], radius, fill, stroke = 'none', width = 1) =>
      '<circle cx="' + coord(x) + '" cy="' + coord(y) + '" r="' + radius + '" fill="' + fill +
      '" stroke="' + stroke + '" stroke-width="' + width + '"/>';
    const text = (x, y, value, { size = 19.5, weight = 400, fill = color.ink, anchor = 'start' } = {}) =>
      '<text x="' + x + '" y="' + y + '" fill="' + fill + '" font-size="' + size + '" font-weight="' + weight +
      '" text-anchor="' + anchor + '" dominant-baseline="central">' + value + '</text>';
    const note = (x, y, value, options = {}) => text(x, y, value, { fill: color.muted, ...options });
    const mathAt = (x, y, tex, options = {}) => math(x, y, tex, { size: 23, ...options });

    function geometryDiagram() {
      const origin = [46, 229], cell = [233, 229], detector = [722, 30];
      const distance = Math.hypot(detector[0] - origin[0], detector[1] - origin[1]);
      const unit = detector.map((value, index) => (value - origin[index]) / distance);
      const projected = (cell[0] - origin[0]) * unit[0];
      const foot = [origin[0] + projected * unit[0], origin[1] + projected * unit[1]];
      const offset = ([x, y], amount) => [x + amount * unit[1], y - amount * unit[0]];
      const first = offset(origin, 48), last = offset(foot, 48);
      const square = [foot[0] + 11 * unit[0], foot[1] + 11 * unit[1]];
      const ray = (source, tint, fraction) =>
        polyline([source, detector], tint, 2.7) +
        arrow(...between(source, detector, fraction - .087), ...between(source, detector, fraction),
          { color: tint, width: 2.7, head: 13, half: 5.8 });
      const marker = (position, fill) => dot(position, 16, 'white', fill, 1.9) + dot(position, 10.6, fill);
      const projectionFill = [origin, foot, last, first]
        .map(([x, y]) => coord(x) + ',' + coord(y)).join(' ');
      return '<polygon points="' + projectionFill + '" fill="' + color.red + '" opacity=".07"/>' +
        polyline([origin, offset(origin, 60)], color.red, 1.45) +
        polyline([foot, offset(foot, 58)], color.red, 1.45) +
        guides([foot, cell], color.slate) +
        arrow(...first, ...last, { color: color.red, width: 2.2, head: 10, half: 4.7, both: true }) +
        polyline([square, offset(square, -11), offset(foot, -11)], color.slate, 1.5) +
        mathAt((first[0] + last[0]) / 2, 107, '\\hat{\\boldsymbol n}_{\\mathrm s}\\cdot\\boldsymbol R',
          { color: color.red }) +
        ray(origin, color.blue, .72) + ray(cell, color.orange, .715) +
        marker(origin, color.blue) + marker(cell, color.orange) + marker(detector, color.ink) +
        [129, 139, 149].map(x => dot([x, 229], 2.1, color.axis)).join('') +
        text(25, 271, labels.origin, { fill: color.blue, weight: 700 }) +
        mathAt(ja ? 74 : 86, 271, '\\boldsymbol R_0', { color: color.blue, anchor: 'start' }) +
        text(cell[0] - 25, 271, labels.cell, { fill: color.orange, weight: 700 }) +
        mathAt(cell[0] + (ja ? 22 : 52), 271, '\\boldsymbol R', { color: color.orange, anchor: 'start' }) +
        text(ja ? 656 : 650, 91, labels.detector, { weight: 700 }) +
        mathAt(ja ? 782 : 802, 91, 'P', { anchor: 'start' }) +
        mathAt(378, 97, 'L_0', { color: color.blue, size: 27 }) +
        mathAt(502, 155, 'L(\\boldsymbol R)', { color: color.orange, size: 27 }) +
        arrow(429, 59, 524, 31, { color: color.slate, width: 2.5, head: 12, half: 5.4 }) +
        mathAt(467, 27, '\\hat{\\boldsymbol n}_{\\mathrm s}', { color: color.slate }) +
        arrow(46, 309, 233, 309, { color: color.slate, width: 2.5, head: 13, half: 5.8 }) +
        mathAt(139, 330, '\\boldsymbol R', { color: color.slate }) +
        note(394, 246, labels.geometryNote[0], { size: ja ? 20 : 18 }) +
        note(394, 279, labels.geometryNote[1], { size: ja ? 20 : 18 });
    }

    function ring(position, tint) {
      return dot(position, 9.8, 'white', tint, 2.5) + dot(position, 4.5, tint);
    }

    function waveValue(t) {
      const value = Math.cos(tau * t);
      return Math.abs(value) < 1e-10 ? 0 : value;
    }

    const firstArrival = () => lateArrival - preset.gap;
    const orangeOrigin = () => paths.origin + wavelength * preset.gap;
    const timeX = time => plot.left + (plot.right - plot.left) * time / plot.endTime;
    const fieldY = value => plot.center - plot.amplitude * value;

    function spatialBackground() {
      const { origin, detector, top, bottom } = paths;
      const start = orangeOrigin();
      let markup = guides([[detector, 38], [detector, 221]]) +
        text(ja ? 712 : 703, 18, labels.detectorShort, { weight: 700, size: 18.5 }) +
        mathAt(ja ? 773 : 771, 18, 'P', { anchor: 'start', size: 20 }) +
        note(ja ? 292 : 248, 20, labels.direction, { size: 18 }) +
        arrow(430, 20, 523, 20, { color: color.slate, width: 2, head: 10, half: 4.7 }) +
        polyline([[origin, top], [detector, top]], color.axis, 1.3) +
        polyline([[start, bottom], [detector, bottom]], color.axis, 1.3) +
        text(29, top, labels.origin, { fill: color.blue, weight: 700, size: 18.5 }) +
        text(29, bottom, labels.cell, { fill: color.orange, weight: 700, size: 18.5 }) +
        mathAt(ja ? 73 : 90, top, '\\boldsymbol R_0', { color: color.blue, anchor: 'start', size: 20 }) +
        mathAt(ja ? 73 : 106, bottom, '\\boldsymbol R', { color: color.orange, anchor: 'start', size: 20 });
      if (preset.gap > 0) {
        markup += guides([[origin, bottom], [start, bottom]], color.axis) +
          guides([[origin, top + 11], [origin, 138]], color.red) +
          guides([[start, 127], [start, bottom - 11]], color.red) +
          arrow(origin, 131, start, 131, { color: color.red, width: 1.8, head: 9, half: 4.3, both: true }) +
          mathAt(start + 10, 131, preset.length, { color: color.red, anchor: 'start', size: 21 });
      } else {
        markup += guides([[origin, top + 11], [origin, bottom - 11]], color.red) +
          mathAt(origin + 12, 131, '0', { color: color.red, anchor: 'start', size: 21 });
      }
      return markup;
    }

    function spatialWave(start, center, time, transit, tint) {
      const { detector, amplitude } = paths;
      const xStep = (detector - start) / 120;
      const points = Array.from({ length: 121 }, (_, index) => {
        const x = start + index * xStep;
        return [x, center - amplitude * waveValue(time - (x - start) / wavelength)];
      });
      const valueAtDetector = waveValue(time - transit);
      const yAtDetector = center - amplitude * valueAtDetector;
      let markup = polyline(points, tint, 3.25) +
        polyline([[start, center], points[0]], tint, 1.6) + dot([start, center], 6.9, tint) +
        dot([detector, yAtDetector], 5.9, tint, 'white', 1.65);
      if (time <= transit) markup += ring([start + wavelength * time, center - amplitude], tint);
      const detectorValue = valueAtDetector > .997 ? labels.crest :
        valueAtDetector < -.997 ? labels.trough : Math.abs(valueAtDetector) < .014 ? '0' : '';
      return markup + text(787, yAtDetector, detectorValue, { fill: tint, weight: 700, size: 17, anchor: 'middle' });
    }

    function fieldBackground() {
      let markup = [-2, -1, 0, 1, 2].map(value => {
        const y = fieldY(value);
        return polyline([[plot.left, y], [plot.right, y]], value === 0 ? color.axis : color.grid, 1.2) +
          note(plot.left - 11, y, String(value).replace('-', '−'), { size: 17.5, anchor: 'end' });
      }).join('');
      ['0', '0.5T_{\\mathrm s}', 'T_{\\mathrm s}', '1.5T_{\\mathrm s}', '2T_{\\mathrm s}'].forEach((tick, index) => {
        const x = timeX(index / 2);
        markup += polyline([[x, 53], [x, 234]], color.grid, 1.25) +
          mathAt(x, 241, tick, { color: color.muted, size: 18 });
      });
      const fieldPaths = [
        { sample: t => waveValue(t), tint: color.blue, width: 3.4 },
        { sample: t => waveValue(t + preset.gap), tint: color.orange, width: 3.4, dash: 'stroke-dasharray="9 6"' },
        { sample: t => waveValue(t) + waveValue(t + preset.gap), tint: color.ink, width: 4.25 }
      ];
      fieldPaths.forEach(({ sample, tint, width, dash }) => {
        const points = Array.from({ length: 161 }, (_, index) => {
          const t = plot.endTime * index / 160;
          return [timeX(t), fieldY(sample(t))];
        });
        markup += polyline(points, tint, width, dash);
      });
      const firstX = timeX(firstArrival()), lastX = timeX(lateArrival);
      if (preset.gap > 0) {
        markup += polyline([[firstX, 37], [lastX, 37]], color.red, 1.9) +
          polyline([[firstX, 31], [firstX, 43]], color.red, 1.9) +
          polyline([[lastX, 31], [lastX, 43]], color.red, 1.9) +
          guides([[firstX, 45], [firstX, fieldY(1)]], color.red) +
          guides([[lastX, 45], [lastX, fieldY(1)]], color.red);
      } else {
        markup += guides([[lastX, 39], [lastX, fieldY(1)]], color.red);
      }
      return markup + mathAt((firstX + lastX) / 2, 18, preset.delay, { color: color.red, size: 21 }) +
        mathAt(805, plot.center, 't', { color: color.muted, size: 21 });
    }

    function drawFrame(time) {
      arrival.lastElementChild.innerHTML =
        spatialWave(paths.origin, paths.top, time, lateArrival, color.blue) +
        spatialWave(orangeOrigin(), paths.bottom, time, firstArrival(), color.orange);
      const x = timeX(time);
      const a = waveValue(time), b = waveValue(time + preset.gap);
      const dots = Math.abs(a - b) < .045
        ? dot([x, fieldY(a)], 7.5, 'white', color.blue, 2.2) + dot([x, fieldY(b)], 4.1, color.orange)
        : dot([x, fieldY(a)], 6.6, color.blue, 'white', 1.7) + dot([x, fieldY(b)], 6.6, color.orange, 'white', 1.7);
      const result = Math.min(Math.abs(a), Math.abs(b)) < .06
        ? dot([x, fieldY(a + b)], 8.9, 'none', color.ink, 2.2)
        : dot([x, fieldY(a + b)], 7.1, color.ink, 'white', 1.8);
      field.lastElementChild.innerHTML = guides([[x, 48], [x, 234]], color.brown) + dots + result +
        (time !== lateArrival ? dot([timeX(lateArrival), fieldY(1)], 5.5, color.blue, 'white', 1.5) : '');
    }

    function setPlayback(state) {
      playback = state;
      playButton.dataset.cr01Playback = state;
      by('play-label').textContent = labels[state];
      by('play-icon').textContent = state === 'pause' ? 'Ⅱ' : '▶';
    }

    function cancelFrame() {
      if (frameRequest !== null) cancelAnimationFrame(frameRequest);
      frameRequest = null;
      previousTime = null;
    }

    function selectPreset(selected, notify) {
      preset = selected;
      cancelFrame();
      elapsed = 0;
      setPlayback('play');
      gapButtons.forEach(button => {
        button.setAttribute('aria-pressed', String(Number(button.dataset.cr01Gap) === preset.gap));
      });
      readouts.forEach(readout => { readout.hidden = Number(readout.dataset.cr01Preset) !== preset.gap; });
      arrival.innerHTML = spatialBackground() + '<g aria-hidden="true"></g>';
      field.innerHTML = fieldBackground() + '<g aria-hidden="true"></g>';
      arrival.setAttribute('aria-label', labels.pathPlot + ' ' + preset.announcement);
      field.setAttribute('aria-label', labels.fieldPlot + ' ' + preset.announcement);
      drawFrame(firstArrival());
      if (notify) announce.textContent = preset.announcement;
    }

    function tick(now) {
      const firstMs = firstArrival() * periodMs;
      const hold = preset.gap > 0 ? holdMs : 0;
      const duration = lateArrival * periodMs + hold;
      const before = elapsed;
      if (previousTime !== null) elapsed = Math.min(duration, elapsed + Math.min(80, now - previousTime));
      previousTime = now;
      const time = elapsed < firstMs ? elapsed / periodMs :
        elapsed < firstMs + hold ? firstArrival() : (elapsed - hold) / periodMs;
      drawFrame(Math.min(lateArrival, time));
      if (elapsed >= duration) {
        cancelFrame();
        setPlayback('replay');
        announce.textContent = (preset.gap > 0 ? labels.second + ' ' : '') + preset.announcement;
      } else {
        if (preset.gap > 0 && before < firstMs && elapsed >= firstMs) announce.textContent = labels.first;
        frameRequest = requestAnimationFrame(tick);
      }
    }

    tabs.forEach(button => {
      button.addEventListener('click', () => {
        const selected = button.dataset.cr01Select;
        if (mode === selected) return;
        mode = selected;
        tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab === button)));
        panes.forEach(pane => { pane.hidden = pane.dataset.cr01Mode !== mode; });
        if (mode === 'arrival') selectPreset(preset, true);
        else {
          cancelFrame();
          setPlayback('play');
        }
      });
    });

    gapButtons.forEach(button => {
      const gap = Number(button.dataset.cr01Gap);
      const selected = presets.find(option => option.gap === gap);
      if (selected) button.addEventListener('click', () => selectPreset(selected, true));
    });

    playButton.addEventListener('click', () => {
      if (mode !== 'arrival') return;
      if (playback === 'pause') {
        cancelFrame();
        setPlayback('resume');
        return;
      }
      if (playback !== 'resume') {
        elapsed = 0;
        drawFrame(0);
        announce.textContent = labels.simultaneous;
      }
      setPlayback('pause');
      frameRequest = requestAnimationFrame(tick);
    });

    panel.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || mode !== 'arrival') return;
      selectPreset(preset, true);
      playButton.focus();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && playback === 'pause') {
        cancelFrame();
        setPlayback('resume');
      }
    });

    geometry.innerHTML = geometryDiagram();
    selectPreset(preset, false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();

(() => {
  const ns = 'http://www.w3.org/2000/svg';
  const cellCount = 6;
  const cycleTime = 2640;
  const addStart = cycleTime + 280;
  const addTime = 980;
  const duration = addStart + cellCount * addTime;
  const toRadians = Math.PI / 180;
  const indexes = Array.from({length: cellCount}, (_, index) => index);

  function svgNode(tag, attrs = {}, children = []) {
    const node = document.createElementNS(ns, tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    node.append(...children);
    return node;
  }

  function svgLine(x1, y1, x2, y2, cls = '') {
    return svgNode('line', {x1, y1, x2, y2, class: cls});
  }

  function circle(cx, cy, r, cls) {
    return svgNode('circle', {cx, cy, r, class: cls});
  }

  function arrow() {
    return svgNode('g', {class: 'cr02-arrow'}, [svgLine(0, 0, 0, 0), svgNode('path')]);
  }

  function positionArrow(group, x, y, angle, length, active = false, endGap = 0) {
    const tip = length - endGap;
    group.toggleAttribute('hidden', tip < 4);
    if (tip < 4) return;
    const scale = Math.min(1, tip / 16);
    const back = tip - 10 * scale;
    const half = 5.1 * scale;
    group.classList.toggle('cr02-active', active);
    group.setAttribute('transform', `translate(${x} ${y}) rotate(${-angle})`);
    group.firstElementChild.setAttribute('x2', back + .35);
    group.lastElementChild.setAttribute('d', `M${tip} 0 L${back} ${half} V${-half} Z`);
  }

  function latticeCell(container, index) {
    const item = document.createElement('div');
    item.className = 'cr02-lattice-item';
    const name = document.createElement('span');
    name.className = 'cr02-math-label';
    const sub = document.createElement('sub');
    sub.textContent = index;
    name.append('R', sub);
    const bond = svgLine(37, 34, 75, 34, 'cr02-bond');
    const near = circle(37, 34, 11.5, 'cr02-atom');
    const far = circle(75, 34, 9.4, 'cr02-atom cr02-atom-ochre');
    const diagram = svgNode('svg', {viewBox: '0 0 112 68', 'aria-hidden': 'true'}, [
      svgNode('rect', {x: 1, y: 1, width: 110, height: 66, rx: 9, class: 'cr02-cell-frame'}),
      bond, circle(37, 34, 8.3, 'cr02-rest'), circle(75, 34, 8.3, 'cr02-rest'), near, far
    ]);
    item.append(name, diagram);
    container.append(item);
    return {bond, near, far};
  }

  function scatterPhasor(container) {
    const item = document.createElement('div');
    item.className = 'cr02-phasor-item';
    const direction = arrow();
    const highlight = circle(36, 36, 35, 'cr02-focus-ring');
    const guide = svgNode('path', {d: 'M4 36h64 M36 4v64', class: 'cr02-phasor-axis'});
    const diagram = svgNode('svg', {viewBox: '0 0 72 72', 'aria-hidden': 'true'}, [
      circle(36, 36, 34.9, 'cr02-phasor-axis'), guide, direction,
      circle(36, 36, 3.6, 'cr02-dot'), highlight
    ]);
    const angle = document.createElement('span');
    angle.className = 'cr02-angle';
    item.append(diagram, angle);
    container.append(item);
    return {direction, highlight, angle};
  }

  function sumLabel(index) {
    return svgNode('text', {class: 'cr02-sum-label'}, [
      'R', svgNode('tspan', {'font-size': '.7em', 'baseline-shift': 'sub'}, [index])
    ]);
  }

  function pathSteps(aligned) {
    const length = aligned ? 60 : 75;
    const start = aligned ? [30, 88] : [175, 89 + Math.sqrt(3) * length / 2];
    const position = [...start];
    return indexes.map(index => {
      const angle = aligned ? 0 : index * 60;
      const dx = Math.cos(angle * toRadians) * length;
      const dy = -Math.sin(angle * toRadians) * length;
      const label = aligned
        ? [position[0] + dx / 2, position[1] - 13]
        : [position[0] + dx / 2 + Math.sin(angle * toRadians) * 22,
          position[1] + dy / 2 + Math.cos(angle * toRadians) * 23 + 4];
      const step = {x: position[0], y: position[1], angle, length, label};
      position[0] += dx;
      position[1] += dy;
      return step;
    });
  }

  function init(panel) {
    const get = name => panel.querySelector(`[data-cr02-${name}]`);
    const field = panel.querySelector('.cr02-field');
    const play = get('play');
    const finish = get('finish');
    const progress = get('progress');
    const action = get('action');
    const icon = get('icon');
    const live = get('live');
    const takeaway = get('takeaway');
    const sum = get('sum');
    const result = get('value');
    const choices = [...panel.querySelectorAll('[data-cr02-choice]')];

    const cells = indexes.map(index => latticeCell(get('lattice'), index));
    const phasors = indexes.map(() => scatterPhasor(get('phasors')));
    const vectors = indexes.map(arrow);
    const labels = indexes.map(sumLabel);
    const startDot = circle(0, 0, 5.7, 'cr02-dot cr02-sum-start');
    const startRing = circle(0, 0, 10.7, 'cr02-focus-ring');
    sum.append(...vectors, ...labels, startDot, startRing);

    let aligned = false;
    let playing = false;
    let inspecting = false;
    let spent = 0;
    let previous = null;
    let request = null;
    let steps = pathSteps(aligned);

    function updateControls() {
      play.setAttribute('aria-label', playing ? play.dataset.pause : inspecting ? play.dataset.resume : play.dataset.start);
      action.textContent = play.getAttribute('aria-label');
      icon.textContent = playing ? 'Ⅱ' : '▶';
      finish.hidden = !inspecting;
      get('order').hidden = !inspecting;
      progress.hidden = !inspecting;
      get('result').classList.toggle('cr02-measuring', inspecting);
      result.textContent = inspecting ? '—' : aligned ? '6' : '0';
    }

    function paint(ms) {
      const progressAngle = Math.min(1, ms / cycleTime) * 360;
      const active = inspecting && ms >= addStart
        ? Math.min(cellCount - 1, Math.floor((ms - addStart) / addTime)) : -1;
      const t = Math.min(1, Math.max(0, (ms - addStart - active * addTime - 140) / 570));
      const eased = t * t * (3 - 2 * t);
      const stepLabel = active < 0 ? progress.dataset.period : `${progress.dataset.adding} R${active}`;
      if (inspecting && progress.textContent !== stepLabel) {
        progress.textContent = stepLabel;
        live.textContent = stepLabel;
      }

      for (const index of indexes) {
        const {bond, near, far} = cells[index];
        const step = steps[index];
        const displacement = 13.9 * Math.cos((-step.angle - progressAngle) * toRadians);
        near.setAttribute('cy', 34 - displacement);
        far.setAttribute('cy', 34 + displacement);
        bond.setAttribute('y1', 34 - displacement);
        bond.setAttribute('y2', 34 + displacement);

        const phasor = phasors[index];
        phasor.highlight.toggleAttribute('hidden', active !== index);
        positionArrow(phasor.direction, 36, 36, step.angle, 28.5, active === index);
        phasor.angle.textContent = `${step.angle}°`;

        const shown = !inspecting || index <= active;
        const drawnLength = shown ? step.length * (index === active ? eased : 1) : 0;
        positionArrow(vectors[index], step.x, step.y, step.angle, drawnLength, active === index, 2.15);
        const label = labels[index];
        label.toggleAttribute('hidden', !shown || drawnLength < step.length * .22);
        label.classList.toggle('cr02-active', active === index);
        label.setAttribute('x', step.label[0]);
        label.setAttribute('y', step.label[1]);
      }

      for (const dot of [startDot, startRing]) {
        dot.setAttribute('cx', steps[0].x);
        dot.setAttribute('cy', steps[0].y);
      }
      startDot.toggleAttribute('hidden', inspecting && active < 0);
      startRing.toggleAttribute('hidden', inspecting || aligned);
      get('closed').hidden = inspecting || aligned;
      for (const annotation of panel.querySelectorAll('[data-cr02-open]')) {
        annotation.hidden = inspecting || !aligned;
      }
    }

    function pause() {
      if (request !== null) cancelAnimationFrame(request);
      request = null;
      previous = null;
      playing = false;
      updateControls();
    }

    function complete() {
      const moveFocus = document.activeElement === finish;
      inspecting = false;
      spent = 0;
      pause();
      paint(0);
      if (moveFocus) play.focus({preventScroll: true});
      live.textContent = takeaway.textContent;
    }

    function tick(timestamp) {
      if (!playing) return;
      if (previous !== null) spent += timestamp - previous;
      previous = timestamp;
      if (spent >= duration) {
        complete();
        return;
      }
      paint(spent);
      request = requestAnimationFrame(tick);
    }

    function setChoice(choice) {
      aligned = choice.dataset.cr02Choice === '0';
      field.dataset.mode = choice.dataset.cr02Choice;
      get('phase').textContent = aligned ? '0°' : '+60°';
      takeaway.textContent = aligned ? takeaway.dataset.aligned : takeaway.dataset.closed;
      steps = pathSteps(aligned);
      for (const button of choices) button.setAttribute('aria-pressed', String(button === choice));
      complete();
    }

    play.addEventListener('click', () => {
      if (playing) {
        pause();
        return;
      }
      inspecting = true;
      playing = true;
      updateControls();
      paint(spent);
      request = requestAnimationFrame(tick);
    });
    finish.addEventListener('click', complete);
    for (const choice of choices) choice.addEventListener('click', () => setChoice(choice));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && playing) pause();
    });
    setChoice(choices.find(button => button.getAttribute('aria-pressed') === 'true'));
  }

  for (const panel of document.querySelectorAll('[data-cr02]')) init(panel);
})();

(() => {
  "use strict";

  const panel = document.querySelector(".cr04");
  if (!panel) return;

  const choices = [...panel.querySelectorAll("[data-cr04-choice]")];
  const variants = panel.querySelectorAll("[data-cr04-variant]");
  const notes = panel.querySelectorAll("[data-cr04-note]");
  const cellValue = panel.querySelector("[data-cr04-cell-value]");
  const selected = panel.querySelector("[data-cr04-selected]");
  const result = panel.querySelector("[data-cr04-result]");

  function choose(value) {
    choices.forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.cr04Choice === value));
    });
    variants.forEach(shape => {
      shape.toggleAttribute("hidden", shape.dataset.cr04Variant !== value);
    });
    notes.forEach(note => {
      note.hidden = note.dataset.cr04Note !== value;
    });
    cellValue.textContent = value;
    selected.textContent = value;
    result.textContent = String(1 - Number(value));
  }

  choices.forEach(button => {
    button.addEventListener("click", () => choose(button.dataset.cr04Choice));
  });
})();
