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
  const safe = value => String(value).replace(/[&<>"']/g, ch => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
  ));
  const n = x => Number(x.toFixed(3));
  const cls = css => css ? 'class="' + safe(css) + '" ' : '';
  const line = (x1,y1,x2,y2,css) => '<line ' + cls(css) +
    'x1="' + n(x1) + '" y1="' + n(y1) + '" x2="' + n(x2) + '" y2="' + n(y2) + '"/>';
  const dot = (x,y,r,css) => '<circle ' + cls(css) + 'cx="' + n(x) + '" cy="' + n(y) + '" r="' + n(r) + '"/>';
  const text = (x,y,value,css='rm-tick',anchor='middle') => '<text ' + cls(css) +
    'x="' + n(x) + '" y="' + n(y) + '" text-anchor="' + safe(anchor) + '">' + safe(value) + '</text>';
  const path = (points,css) => '<path ' + cls(css) + 'd="' +
    points.map(([x,y],i) => (i ? 'L' : 'M') + n(x) + ' ' + n(y)).join(' ') + '"/>';
  const { math, arrow } = window.CdwReference;
  const entries = [];
  const ja = document.documentElement.lang === 'ja';
  let speed = 1, running = false, frame = 0, previous = null, painted = -Infinity;

  function updateButtons(entry) {
    entry.play.setAttribute('aria-pressed', String(running));
    entry.play.textContent = running ? (ja ? 'Ⅱ 停止' : 'Ⅱ Pause') : (ja ? '▶ 再生' : '▶ Play');
    entry.rate.setAttribute('aria-pressed', String(speed === .5));
    entry.rate.textContent = speed === 1 ? '1×' : '½×';
  }
  function draw(entry) {
    const { phase } = entry;
    const formatted = phase.toFixed(3);
    entry.slider.value = String(Math.round(1000 * phase));
    entry.slider.setAttribute('aria-valuetext', formatted + ' Tₖ');
    entry.number.textContent = formatted;
    entry.range.style.setProperty('--rm-time-progress', 100 * phase + '%');
    entry.dots.forEach((point, i) => point.classList.toggle('rm-passed', i / 4 <= phase));
    entry.draw(phase, running);
  }
  function pause() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    const wasRunning = running;
    running = false;
    previous = null;
    entries.forEach(updateButtons);
    if (wasRunning) entries.forEach(draw);
  }
  function animate(now) {
    if (!running) return;
    if (previous !== null) {
      const elapsed = Math.min(100, now - previous) * speed;
      for (const entry of entries) entry.phase = (entry.phase + elapsed / entry.periodMs) % 1;
    }
    previous = now;
    if (now - painted >= 30) {
      entries.forEach(draw);
      painted = now;
    }
    frame = requestAnimationFrame(animate);
  }
  function register(figure, render, { periodMs = 12000 } = {}) {
    const toolbar = figure.querySelector('[data-rm-playback]');
    const timeLabel = ja ? '振動周期の中の時刻' : 'Time within one vibrational period';
    const speedLabel = ja ? '再生速度を半分にする' : 'Play at half speed';
    toolbar.innerHTML = '<button type="button" class="rm-play" aria-pressed="false"></button>' +
      '<div class="rm-range"><div class="rm-range-dots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' +
      '<input type="range" min="0" max="1000" step="1" value="0" aria-label="' + timeLabel + '"></div>' +
      '<output class="rm-time"><span></span> <span class="rm-math"><i>T</i><sub>k</sub></span></output>' +
      '<button type="button" class="rm-rate" aria-label="' + speedLabel + '" aria-pressed="false"></button>';
    const entry = {
      draw: render,
      phase: 0,
      periodMs,
      play: toolbar.querySelector('.rm-play'),
      rate: toolbar.querySelector('.rm-rate'),
      slider: toolbar.querySelector('input'),
      range: toolbar.querySelector('.rm-range'),
      number: toolbar.querySelector('output > span'),
      dots: [...toolbar.querySelectorAll('.rm-range-dots i')]
    };
    entries.push(entry);
    entry.play.addEventListener('click', () => {
      if (running) {
        pause();
        return;
      }
      running = true;
      painted = -Infinity;
      entries.forEach(updateButtons);
      frame = requestAnimationFrame(animate);
    });
    entry.rate.addEventListener('click', () => {
      speed = speed === 1 ? .5 : 1;
      entries.forEach(updateButtons);
    });
    entry.slider.addEventListener('pointerdown', pause);
    entry.slider.addEventListener('input', () => {
      const phase = Number(entry.slider.value) / 1000;
      pause();
      for (const panel of entries) {
        panel.phase = phase;
        draw(panel);
      }
    });
    updateButtons(entry);
    draw(entry);
    return { refresh: () => draw(entry) };
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.RamanMotion = Object.freeze({ line, dot, text, path, math, arrow, register, pause });
})();

(() => {
  'use strict';

  const figure = document.getElementById('raman-motion-dipole');
  if (!figure) return;
  const { line, dot, text, path, math, arrow, register } = window.RamanMotion;
  const charge = figure.querySelector('.rm1-charge-drawing');
  const fieldPlot = figure.querySelector('.rm1-field-plot');
  const dipolePlot = figure.querySelector('.rm1-dipole-plot');
  const fieldStatic = fieldPlot.querySelector('[data-rm1-static]');
  const dipoleStatic = dipolePlot.querySelector('[data-rm1-static]');
  const fieldMotion = fieldPlot.querySelector('[data-rm1-motion]');
  const dipoleMotion = dipolePlot.querySelector('[data-rm1-motion]');
  const fieldValue = figure.querySelector('[data-rm1-readout="field"]');
  const alphaValue = figure.querySelector('[data-rm1-readout="alpha"]');
  const dipoleValue = figure.querySelector('[data-rm1-readout="dipole"]');
  const options = Array.from(figure.querySelectorAll('[data-rm1-mode]'));
  const notes = Array.from(figure.querySelectorAll('[data-rm1-note]'));
  const blue = 'var(--rm-blue)';
  const ochre = 'var(--rm1-dipole)';
  const ink = 'var(--rm-muted)';

  let mode = 'modulated';
  const coefficient = () => mode === 'modulated' ? .3 : 0;
  const fieldAt = u => Math.cos(20 * Math.PI * u);
  const alphaAt = (u, r) => 1 + r * Math.cos(2 * Math.PI * u);
  const x = u => 48 + 356 * u;
  const fieldY = value => 64 - 45 * value;
  const dipoleY = value => 65 - 43 * value;

  const sweep = Array.from({ length: 501 }, (_, i) => i / 500);
  const trace = (fn, scale, css) => path(sweep.map(u => [x(u), scale(fn(u))]), css);
  const stops = [0, .25, .5, .75, 1];
  const stoplabels = ['0', '0.25', '0.5', '0.75', '1'];

  function plotGrid(y, ceiling, top, bottom, withTime) {
    let svg = stops.map(u => line(x(u), top, x(u), bottom, 'rm-grid')).join('');
    for (const v of [-ceiling, 0, ceiling]) {
      svg += line(x(0), y(v), x(1), y(v), v === 0 ? 'rm-zero' : 'rm-grid') +
        text(x(0) - 11, y(v) + 5, String(v).replace('-', '−'), 'rm-tick', 'end');
    }
    if (withTime) {
      svg += math(5, bottom + 23, 't/T_k', { color: ink, anchor: 'start', size: 17, width: 37 });
      svg += stops.map((u, i) => text(x(u), bottom + 28, stoplabels[i], 'rm-tick rm1-x-tick')).join('');
    }
    return svg;
  }

  fieldStatic.innerHTML = plotGrid(fieldY, 1, 9, 123, false) +
    trace(fieldAt, fieldY, 'rm1-field-wave');

  function drawDipoleTrace() {
    const r = coefficient();
    dipoleStatic.innerHTML = plotGrid(dipoleY, 1.3, 7, 129, true) +
      trace(u => alphaAt(u, r), dipoleY, 'rm1-envelope') +
      trace(u => -alphaAt(u, r), dipoleY, 'rm1-envelope') +
      trace(u => alphaAt(u, r) * fieldAt(u), dipoleY, 'rm1-dipole-wave');
  }

  const cloudDefs = '<defs><radialGradient id="raman-motion-01-cloud" cx=".47" cy=".47" r=".62">' +
    '<stop offset="0" class="rm1-charge-stop-inner"/><stop offset="1" class="rm1-charge-stop-outer"/>' +
    '</radialGradient></defs>';
  const chargeLabels = math(28, 20, 'E_i', { size: 21, color: blue, width: 38 }) +
    math(258, 20, '\\mu', { size: 21, color: ochre, width: 39 });
  const zeroTolerance = 1e-10;
  const clean = value => Math.abs(value) < zeroTolerance ? 0 : value;
  const format = (value, signed = true) => {
    const rounded = Number(value.toFixed(2));
    return (rounded < 0 ? '−' : signed && rounded > 0 ? '+' : '') + Math.abs(rounded).toFixed(2);
  };

  function drawCharge(field, dipole) {
    const cx = 143;
    const cy = 130;
    const ey = cy + 43 * dipole;
    const chargeSeparated = Math.abs(dipole) > zeroTolerance;
    charge.innerHTML = cloudDefs + chargeLabels + dot(cx, ey, 78, 'rm1-cloud') +
      line(64, cy, cx, cy, 'rm1-cloud-axis') +
      (field ? arrow(30, cy + 42 * field, 30, cy - 42 * field, { color: blue, width: 4, head: 13, half: 6 }) : '') +
      (chargeSeparated ?
        line(cx, ey, 254, ey, 'rm1-field-guide') +
        line(cx, cy, 254, cy, 'rm1-dipole-guide') +
        arrow(254, ey, 254, cy, { color: ochre, width: 3.6, head: 11, half: 5.5 }) +
        dot(cx, ey, 12, 'rm1-charge-negative') + text(cx, ey + 6, '−', 'rm1-charge-symbol') :
        dot(cx, cy, 16, 'rm1-charge-negative')) +
      dot(cx, cy, 12, 'rm1-charge-positive') + text(cx, cy + 6, '+', 'rm1-charge-symbol');
  }

  function draw(u) {
    const field = clean(fieldAt(u));
    const alpha = alphaAt(u, coefficient());
    const dipole = clean(alpha * field);
    drawCharge(field, dipole);
    fieldMotion.innerHTML = line(x(u), 9, x(u), 123, 'rm1-current') +
      dot(x(u), fieldY(field), 6.1, 'rm1-field-point');
    dipoleMotion.innerHTML = line(x(u), 7, x(u), 129, 'rm1-current') +
      dot(x(u), dipoleY(dipole), 6.1, 'rm1-dipole-point');
    fieldValue.textContent = format(field);
    alphaValue.textContent = format(alpha, false);
    dipoleValue.textContent = format(dipole);
  }

  drawDipoleTrace();
  const playback = register(figure, draw);
  for (const button of options) {
    button.addEventListener('click', () => {
      mode = button.dataset.rm1Mode;
      options.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
      notes.forEach(note => { note.hidden = note.dataset.rm1Note !== mode; });
      drawDipoleTrace();
      playback.refresh();
    });
  }
})();

(() => {
  'use strict';
  const Figure = document.getElementById('raman-motion-co2');
  if (!Figure) return;
  const { line, dot, text, path, math, arrow, register } = window.RamanMotion;
  const jp = document.documentElement.lang === 'ja';
  const molecule = Figure.querySelector('.rm-co2-molecule');
  const response = Figure.querySelector('.rm-co2-response');
  const time = Figure.querySelector('.rm-co2-time-plot');
  const qOut = Figure.querySelector('[data-co2-value="q"]');
  const aOut = Figure.querySelector('[data-co2-value="alpha"]');
  const purple = 'var(--rm-purple)';
  const equilibrium = [76, 220, 364];
  const graphX = q => 43 + (q + 1.1) * (360 / 2.2);
  const graphY = a => 157 - (a - .65) * (136 / .7);
  const timeX = u => 55 + 568 * u;
  const qY = q => 48 - 34 * q;
  const aY = a => 141 - 33 * (a - 1) / .3;
  const wave = u => Math.cos(2 * Math.PI * u);
  const waveform = (fn, css) => path(Array.from({length:181}, (_, i) => [timeX(i/180), fn(i/180)]), css);
  let symmetric = true;
  let drawnMode;

  const definitions = '<defs><radialGradient id="rm-co2-o" cx="28%" cy="23%" r="80%"><stop offset="0" stop-color="#ee8874"/><stop offset=".55" stop-color="#c34332"/><stop offset="1" stop-color="#9b2b20"/></radialGradient>' +
    '<radialGradient id="rm-co2-c" cx="27%" cy="23%" r="80%"><stop offset="0" stop-color="#9baab3"/><stop offset=".56" stop-color="#506574"/><stop offset="1" stop-color="#31414d"/></radialGradient></defs>';

  const responseGrid = [0.7, 1, 1.3].map(a =>
    line(graphX(-1.1), graphY(a), graphX(1.1), graphY(a), a===1 ? 'rm-zero' : 'rm-grid') +
    text(graphX(-1.1)-11, graphY(a)+6, a, 'rm-tick', 'end')).join('') +
    [-1,0,1].map(q => line(graphX(q), graphY(.65), graphX(q), graphY(1.35), q===0 ? 'rm-zero' : 'rm-grid') +
      text(graphX(q), 180, q < 0 ? '−1' : q)).join('') +
    line(graphX(-1.1),graphY(1.35),graphX(-1.1),graphY(.65),'rm-axis') +
    line(graphX(-1.1),graphY(.65),graphX(1.1),graphY(.65),'rm-axis');

  const timeGrid = [0,.25,.5,.75,1].map(u =>
    line(timeX(u), 12, timeX(u), 182, 'rm-grid') + text(timeX(u), 203, u)).join('') +
    [1,0,-1].map(q => text(43,qY(q)+5.6,q===-1 ? '−1' : q,'rm-tick','end')).join('') +
    [1.3,1,.7].map(a => text(43,aY(a)+5.6,a,'rm-tick','end')).join('') +
    line(timeX(0),qY(0),timeX(1),qY(0),'rm-zero') +
    line(timeX(0),aY(1),timeX(1),aY(1),'rm-zero') +
    math(5,199,'t/T_k',{anchor:'start',size:18,width:55,color:'var(--rm-muted)'});

  function movingLine(node, x1, y1, x2, y2) {
    node.setAttribute('x1', x1);
    node.setAttribute('y1', y1);
    node.setAttribute('x2', x2);
    node.setAttribute('y2', y2);
  }
  function movingDot(node, x, y) {
    node.setAttribute('cx', x);
    node.setAttribute('cy', y);
  }

  function bondWord(d) {
    if (Math.abs(d) < 1e-8) return jp ? '平衡長' : 'At equilibrium';
    if (d < 0) return jp ? '短い' : 'Shorter';
    return jp ? '長い' : 'Longer';
  }

  function drawMolecule(q) {
    const d = 42 * q;
    const left = d, right = symmetric ? d : -d;
    const center = 16 * (left - right) / 44;
    const positions = [equilibrium[0] + center - left, equilibrium[1] + center, equilibrium[2] + center + right];
    const moleculeY = 93;
    let out = definitions + equilibrium.map(x => dot(x,moleculeY,27,'rm-co2-ghost')).join('');
    out += [87,99].map(y => line(positions[0],y,positions[2],y,'rm-co2-bond')).join('');
    positions.forEach((x,i) => {
      const eq = equilibrium[i], shift = Math.abs(eq-x), label = i===1?'C':'O';
      if (shift >= 8) {
        out += line(eq,39,eq,moleculeY-29,'rm-co2-guide-neutral') +
          line(x,39,x,moleculeY-27,'rm-co2-guide') +
          arrow(eq,39,x,39,{color:purple,width:2.5,head:8.2,half:4});
      } else if (shift > .1) {
        out += line(eq,34,eq,44,'rm-co2-guide-neutral') + line(eq,39,x,39,'rm-co2-guide');
      }
      out += dot(x,moleculeY,i===1?24:25,i===1?'rm-co2-atom-c':'rm-co2-atom-o') +
        text(x,moleculeY+7,label,'rm-co2-atom-label');
    });
    out += line(positions[0],142,positions[2],142,'rm-axis') +
      positions.map(x => line(x,135,x,149,'rm-axis')).join('') +
      [left,right].map((d,i) => text((positions[i]+positions[i+1])/2,173,bondWord(d),'rm-co2-label')).join('');
    molecule.innerHTML = out;
    molecule.dataset.left = left.toFixed(5);
    molecule.dataset.right = right.toFixed(5);
  }

  function refreshAxes(rate) {
    response.innerHTML = responseGrid +
      path([[graphX(-1),graphY(1-rate)],[graphX(1),graphY(1+rate)]],'rm-co2-alpha-line') +
      dot(graphX(0),graphY(1),5.5,'rm-co2-equilibrium') +
      line(0,0,0,0,'rm-co2-guide') + line(0,0,0,0,'rm-co2-guide-alpha') +
      dot(0,0,6.6,'rm-co2-alpha-dot');
    time.innerHTML = timeGrid + waveform(u => qY(wave(u)),'rm-co2-q-line') +
      waveform(u => aY(1+rate*wave(u)),'rm-co2-alpha-line') +
      line(0,12,0,182,'rm-co2-cursor') + dot(0,0,6.1,'rm-co2-q-dot') + dot(0,0,6.1,'rm-co2-alpha-dot');
  }

  function draw(u) {
    const q = Math.abs(wave(u)) < 1e-12 ? 0 : wave(u);
    const rate = symmetric ? .30 : 0;
    const alpha = 1 + rate * q;
    if (drawnMode !== symmetric) {
      refreshAxes(rate);
      drawnMode = symmetric;
    }
    drawMolecule(q);
    const gx = graphX(q), gy = graphY(alpha), tx = timeX(u);
    movingLine(response.querySelector('.rm-co2-guide'),gx,graphY(.65),gx,gy);
    movingLine(response.querySelector('.rm-co2-guide-alpha'),graphX(-1.1),gy,gx,gy);
    movingDot(response.querySelector('.rm-co2-alpha-dot'),gx,gy);
    movingLine(time.querySelector('.rm-co2-cursor'),tx,12,tx,182);
    movingDot(time.querySelector('.rm-co2-q-dot'),tx,qY(q));
    movingDot(time.querySelector('.rm-co2-alpha-dot'),tx,aY(alpha));
    qOut.value = (q > 0 ? '+' : '') + q.toFixed(2).replace('-', '−');
    aOut.value = alpha.toFixed(2);
  }

  const playback = register(Figure, draw, { periodMs: 6000 });
  for (const button of Figure.querySelectorAll('[data-co2-mode]')) {
    button.addEventListener('click', () => {
      symmetric = button.dataset.co2Mode === 'sym';
      for (const choice of Figure.querySelectorAll('[data-co2-mode]')) {
        choice.setAttribute('aria-pressed', String(choice === button));
      }
      for (const label of Figure.querySelectorAll('[data-co2-desc]')) {
        label.hidden = label.dataset.co2Desc !== button.dataset.co2Mode;
      }
      playback.refresh();
    });
  }
})();

(() => {
  'use strict';

  const figure = document.getElementById('raman-motion-components');
  if (!figure) return;

  const { line, dot, text, path, math, arrow, register } = window.RamanMotion;
  const ja = figure.dataset.rm03Lang === 'ja';
  const labels = figure.querySelector('[data-rm03-labels]');
  const chart = figure.querySelector('[data-rm03-chart]');
  const spectrum = figure.querySelector('[data-rm03-spectrum]');
  const summary = figure.querySelector('[data-rm03-note]');
  const sumScale = figure.querySelector('[data-rm03-sum-scale]');
  const modeButtons = Array.from(figure.querySelectorAll('[data-rm03-mode]'));
  const modulationButtons = Array.from(figure.querySelectorAll('[data-rm03-modulation]'));

  const xT = u => 9 + 530 * u;
  const yFor = (row, value) => row.y - row.scale * (value - row.zero);
  const tau = 2 * Math.PI;
  const row = (key, y, scale, zero, series, sign, jaLabel, enLabel) => (
    { key, y, scale, zero, series, sign, label: ja ? jaLabel : enLabel }
  );
  function withRatio(trace, tex, fallback) {
    const formula = window.katex?.renderToString(tex, {throwOnError: false}) ?? fallback;
    return {...trace, label: trace.label + ' <span class="rm-math rm03-label-formula">' + formula + '</span>'};
  }

  const field = row('field', 52, 39, 0, 'field', '', '入射電場', 'Incident field');
  const alpha = row('alpha', 159, 125, 1, 'alpha', '×', '分極率', 'Polarizability');
  const dipole = row('dipole', 284, 32, 0, 'dipole', '=', '誘起双極子', 'Induced dipole');
  const products = [
    withRatio(field, 'E_i/E_{i0}', 'E<sub>i</sub>/E<sub>i0</sub>'),
    withRatio(alpha, '\\alpha/\\alpha_0', 'α/α<sub>0</sub>'),
    withRatio(dipole, '\\mu/(\\alpha_0 E_{i0})', 'μ/(α<sub>0</sub> E<sub>i0</sub>)'),
  ];
  const components = [
    row('field', 43, 32, 0, 'rayleigh', '', 'レイリー', 'Rayleigh'),
    row('stokes', 121, 32, 0, 'stokes', '+', 'ストークス', 'Stokes'),
    row('antistokes', 198, 32, 0, 'antistokes', '+', '反ストークス', 'Anti-Stokes'),
    dipole,
  ];

  let view = modeButtons.find(button => button.getAttribute('aria-pressed') === 'true').dataset.rm03Mode;
  let modulation = .3;
  let activeRows;
  let dynamicRows = [];
  let cursor = null;

  function signal(u) {
    const field = Math.cos(10 * tau * u);
    const alpha = 1 + modulation * Math.cos(tau * u);
    return {
      field,
      alpha,
      stokes: modulation / 2 * Math.cos(9 * tau * u),
      antistokes: modulation / 2 * Math.cos(11 * tau * u),
      dipole: field * alpha,
    };
  }

  function format(value, signed) {
    const negative = value < -.00499999;
    const positive = value > .00499999;
    const prefix = negative ? '−' : signed && positive ? '+' : '';
    return prefix + Math.abs(value).toFixed(2);
  }

  function drawTraces() {
    const times = Array.from({ length: 361 }, (_, i) => i / 360);
    const samples = times.map(u => [u, signal(u)]);
    const ticks = [0, .25, .5, .75, 1];
    let svg = ticks.map(t => line(xT(t), 10, xT(t), 328, 'rm-grid')).join('');
    svg += activeRows.filter(row => row.key !== 'alpha')
      .map(row => line(xT(0), row.y, xT(1), row.y, 'rm-zero')).join('');
    svg += line(xT(0), 224, xT(1), 224, 'rm-grid');
    for (const r of activeRows) {
      svg += path(samples.map(([u, s]) => [xT(u), yFor(r, s[r.key])]), 'rm03-trace rm03-' + r.series);
    }
    for (const direction of [1, -1]) {
      svg += path(samples.map(([u, s]) => [xT(u), yFor(dipole, direction * s.alpha)]), 'rm03-envelope');
    }
    svg += '<g data-rm03-cursor>' + line(xT(0), 10, xT(0), 328, 'rm03-cursor') + '</g>';
    svg += activeRows.map(r => '<g data-rm03-dot="' + r.key + '">' +
      dot(xT(0), r.y, 6.2, 'rm03-marker rm03-' + r.series) + '</g>').join('');
    svg += ticks.map(t => text(xT(t), 354, t, 'rm03-tick')).join('');
    chart.innerHTML = svg;

    labels.innerHTML = activeRows.map(r => (
      '<div class="rm03-label rm03-' + r.series + '" style="--rm03-mid:' + (100 * r.y / 361) + '%">' +
        '<span class="rm03-operator" aria-hidden="true">' + r.sign + '</span>' +
        '<strong>' + r.label + '</strong><span class="rm03-instant" data-rm03-value="' + r.key + '"></span>' +
      '</div>'
    )).join('') + '<div class="rm03-time" aria-label="' + (ja ? '時間' : 'Time') + '"><i>t</i>/<i>T</i><sub>k</sub></div>';

    cursor = chart.querySelector('[data-rm03-cursor] line');
    dynamicRows = activeRows.map(r => ({
      r,
      point: chart.querySelector('[data-rm03-dot="' + r.key + '"] circle'),
      value: labels.querySelector('[data-rm03-value="' + r.key + '"]'),
    }));
  }

  function drawSpectrum() {
    const bottom = 91;
    const amplitudeScale = 68;
    const peaks = [
      { x: 182, y: bottom - amplitudeScale * Math.abs(modulation / 2), series: 'stokes', value: Math.abs(modulation / 2), tex: '\\omega_i-\\omega_k', label: ja ? 'ストークス' : 'Stokes', color: 'var(--rm03-stokes)' },
      { x: 428, y: bottom - amplitudeScale, series: 'rayleigh', value: 1, tex: '\\omega_i', label: ja ? 'レイリー' : 'Rayleigh', color: 'var(--rm03-rayleigh)' },
      { x: 674, y: bottom - amplitudeScale * Math.abs(modulation / 2), series: 'antistokes', value: Math.abs(modulation / 2), tex: '\\omega_i+\\omega_k', label: ja ? '反ストークス' : 'Anti-Stokes', color: 'var(--rm03-antistokes)' },
    ];
    let svg = line(42, 6, 42, bottom, 'rm-axis') + line(42, 23, 786, 23, 'rm-zero') +
      arrow(42, bottom, 804, bottom, { color: 'var(--rm-axis)', width: 1.3, head: 8, half: 3.3 }) +
      text(29, 27, 1, 'rm03-tick', 'end') + text(29, bottom + 5, 0, 'rm03-tick', 'end') +
      math(806, bottom - 23, '\\omega', { size: 19, color: 'var(--rm-muted)', width: 26 });
    for (const peak of peaks) {
      const tone = 'rm03-' + peak.series;
      svg += math(peak.x - 12, 123, peak.tex, { size: 18, color: peak.color, width: 103, anchor: 'end' });
      svg += text(peak.x - 4, 128, peak.label, 'rm03-svg-name ' + tone, 'start');
      if (peak.value > 0) {
        svg += line(peak.x, bottom, peak.x, peak.y, 'rm03-stick ' + tone);
        svg += dot(peak.x, peak.y, 6.8, 'rm03-marker ' + tone);
        svg += text(peak.x + 13, peak.y + (peak.value === 1 ? 6 : -1),
          peak.value === 1 ? '1' : peak.value.toFixed(2), 'rm03-svg-number ' + tone, 'start');
      }
    }
    if (modulation !== 0) {
      const peakGap = 14;
      for (let i = 1; i < peaks.length; i++) {
        const left = peaks[i - 1].x + peakGap;
        const right = peaks[i].x - peakGap;
        const center = (left + right) / 2;
        svg += arrow(center - 13, 39, left, 39, { color: 'var(--rm-axis)', width: 1.45, head: 8, half: 3.2 }) +
          arrow(center + 13, 39, right, 39, { color: 'var(--rm-axis)', width: 1.45, head: 8, half: 3.2 }) +
          math(center, 39, '\\omega_k', { size: 17, color: 'var(--rm-muted)', width: 42 });
      }
    }
    spectrum.innerHTML = svg;
  }

  function redraw() {
    const showProduct = view === 'product';
    activeRows = showProduct ? products : components;
    sumScale.hidden = showProduct;
    drawTraces();
    drawSpectrum();
    for (const button of modeButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.rm03Mode === view));
    }
    for (const button of modulationButtons) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.rm03Modulation) === modulation));
    }
    const note = modulation === 0
      ? (ja ? '分極率が一定なら、レイリー成分だけが残る。' : 'At constant polarizability, only the Rayleigh component remains.')
      : (ja ? '入射電場と分極率の積は、三成分の和で表せる。'
        : 'The product of the incident field and polarizability equals the sum of the three components.');
    if (summary.textContent !== note) summary.textContent = note;
  }

  function update(u) {
    const values = signal(u);
    const x = xT(u);
    cursor.setAttribute('x1', x);
    cursor.setAttribute('x2', x);
    for (const { r, point, value } of dynamicRows) {
      point.setAttribute('cx', x);
      point.setAttribute('cy', yFor(r, values[r.key]));
      const label = format(values[r.key], r.key !== 'alpha');
      if (value.textContent !== label) value.textContent = label;
    }
  }

  redraw();
  const motion = register(figure, update);
  for (const button of modeButtons) {
    button.addEventListener('click', () => {
      view = button.dataset.rm03Mode;
      redraw();
      motion.refresh();
    });
  }
  for (const button of modulationButtons) {
    button.addEventListener('click', () => {
      modulation = Number(button.dataset.rm03Modulation);
      redraw();
      motion.refresh();
    });
  }
})();

(() => {
  'use strict';

  const panel = document.getElementById('raman-motion-intensity');
  if (!panel) return;

  const choices = [...panel.querySelectorAll('[data-rm-ratio]')];
  const bars = [...panel.querySelectorAll('[data-rm-intensity-bar]')];
  const stokes = panel.querySelector('[data-rm-intensity-stokes]');
  const antiStokes = panel.querySelector('[data-rm-intensity-anti]');
  const prediction = panel.querySelector('[data-rm-intensity-power]');
  const result = panel.querySelector('[data-rm-intensity-result]');
  const axisMaximum = 2.5;

  function showMath(target, tex, plain) {
    if (window.katex) {
      window.katex.render(tex, target, { throwOnError: false });
    } else {
      target.textContent = plain;
    }
  }

  function select(choice) {
    window.RamanMotion?.pause?.();
    const ratio = Number(choice.dataset.rmRatio);
    const lower = ratio - 1;
    const higher = ratio + 1;
    const fieldRatio = (higher / lower) ** 2;
    const intensityRatio = fieldRatio ** 2;

    for (const button of choices) {
      button.setAttribute('aria-pressed', String(button === choice));
    }

    [1, fieldRatio, intensityRatio].forEach((value, index) => {
      const bar = bars[index];
      bar.style.setProperty('--rm-intensity-length', `${100 * value / axisMaximum}%`);
      bar.querySelector('.rm-intensity-value').textContent = value.toFixed(2);
    });

    showMath(stokes, `\\omega_i-\\omega_k=${lower}\\omega_k`, `ωᵢ − ωₖ = ${lower}ωₖ`);
    showMath(antiStokes, `\\omega_i+\\omega_k=${higher}\\omega_k`, `ωᵢ + ωₖ = ${higher}ωₖ`);
    showMath(
      prediction,
      `I_{\\mathrm{AS}}/I_{\\mathrm{S}}=(${higher}/${lower})^4\\simeq`,
      `I_AS/I_S = (${higher}/${lower})⁴ ≈`
    );
    result.textContent = intensityRatio.toFixed(2);
  }

  for (const choice of choices) {
    choice.addEventListener('click', () => select(choice));
  }
})();
