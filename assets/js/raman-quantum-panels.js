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
  const text = (x,y,value,css='rq-tick',anchor='middle') => '<text ' + cls(css) +
    'x="' + n(x) + '" y="' + n(y) + '" text-anchor="' + safe(anchor) + '">' + safe(value) + '</text>';
  const path = (points,css) => '<path ' + cls(css) + 'd="' +
    points.map(([x,y],i) => (i ? 'L' : 'M') + n(x) + ' ' + n(y)).join(' ') + '"/>';
  const { math, arrow } = window.CdwReference;
  const interval = 393;
  const entries = [];
  const ticks = [0,150,300,450,600];
  const ja = document.documentElement.lang === 'ja';
  let temperature = 300;

  function thermalState(T) {
    const x = T === 0 ? 0 : Math.exp(-interval / T);
    const p0 = 1 - x;
    const mean = x / p0;
    const tail = x ** 3;
    return {
      x, mean,
      probabilities: [p0, p0 * x, p0 * x ** 2, tail],
      remainder: [tail * (4 + mean), tail * (3 + mean)],
      stokes: 1 + mean,
      antiStokes: mean
    };
  }

  function update(entry) {
    const unit = ja ? ' ケルビン' : ' kelvin';
    entry.slider.value = String(temperature);
    const limit = temperature === 0 ? (ja ? '（低温極限）' : ' (low-temperature limit)') : '';
    entry.slider.setAttribute('aria-valuetext', temperature + unit + limit);
    entry.display.value = temperature + ' K' + limit;
    entry.track.style.setProperty('--rq-temp-progress', (100 * temperature / 600) + '%');
    entry.dots.forEach((dot,i) => dot.classList.toggle('rq-passed', ticks[i] <= temperature));
    entry.draw(temperature, thermalState(temperature));
  }

  function registerTemperature(figure, draw) {
    const wrap = figure.querySelector('[data-rq-temperature]');
    const id = figure.id + '-temperature';
    const label = ja ? '温度' : 'Temperature';
    const tex = (source,fallback) => window.katex?.renderToString(source,{output:'html',throwOnError:false}) ?? fallback;
    wrap.innerHTML = '<div class="rq-temp-head"><div><label class="rq-temp-label" for="' + id + '">' + label +
      ' ' + tex('T','T') + '</label><output for="' + id + '">300 K</output></div></div>' +
      '<div class="rq-temp-control"><div class="rq-temp-track"><div class="rq-temp-dots" aria-hidden="true">' +
      ticks.map(() => '<i></i>').join('') + '</div><input type="range" id="' + id +
      '" min="0" max="600" step="1" value="300"></div><div class="rq-temp-ticks" aria-hidden="true">' +
      ticks.map(t => '<span>' + t + '</span>').join('') + '</div></div>';
    const entry = {
      draw,
      slider: wrap.querySelector('input'),
      display: wrap.querySelector('output'),
      track: wrap.querySelector('.rq-temp-track'),
      dots: [...wrap.querySelectorAll('.rq-temp-dots i')]
    };
    entries.push(entry);
    entry.slider.addEventListener('input', () => {
      temperature = Number(entry.slider.value);
      entries.forEach(update);
    });
    update(entry);
    return { refresh: () => update(entry) };
  }
  window.RamanQuantum = Object.freeze({ line, dot, text, path, math, arrow, registerTemperature, thermalState });
})();

(() => {
  'use strict';
  const figure = document.getElementById('fig-wells');
  if (!figure) return;
  const { line, dot, text, path, math, arrow } = window.RamanQuantum;
  const base = 648;
  const zero = 246;
  const axis = 103;
  const energy = e => base - 82 * e;
  const halfWidth = e => 58 * Math.sqrt(e);
  const boundary = halfWidth(4.17);
  const ochre = 'var(--rq-ochre)';
  const blue = 'var(--rq-blue)';
  const ink = 'var(--rq-ink)';
  const muted = 'var(--rq-muted)';

  const potential = path(Array.from({length:121}, (_, i) => {
    const q = (i / 60 - 1) * boundary;
    return [zero + q, energy((q / 58) ** 2)];
  }), 'rq1-potential');

  function drawAxes() {
    let svg = line(zero,302,zero,base,'rq1-origin-guide') + potential +
      arrow(axis,base,axis,286,{color:ink,width:1.75,head:10,half:4.7}) +
      arrow(axis,base,428,base,{color:ink,width:1.75,head:10,half:4.7}) +
      math(118,287,'E/(\\hbar\\omega_k)',{anchor:'start',color:ink,size:21.5,width:122}) +
      math(419,675,'Q_k',{color:ink,size:22,width:55}) +
      math(278,311,'V(Q_k)',{anchor:'start',color:muted,size:22,width:100}) +
      line(zero,base,zero,655,'rq-axis') +
      text(zero,679,0,'rq1-tick');
    for(let i=0;i<=4;i++) {
      svg += line(axis-5,energy(i),axis+1.5,energy(i),'rq-axis') +
        text(axis-13,energy(i)+6,i,i===2 ? 'rq1-tick rq1-compare-tick' : 'rq1-tick','end');
    }
    return svg;
  }

  function drawClassical() {
    const e=2, y=energy(e), dx=halfWidth(e);
    return drawAxes() +
      line(398,645,398,319,'rq1-range') +
      arrow(398,638,398,291,{color:ochre,width:3.3,head:12,half:5.7}) +
      line(108,y,398,y,'rq1-reference') +
      line(zero-dx,y,zero+dx,y,'rq1-trajectory') +
      dot(zero-dx,y,5.4,'rq1-turning-point') +
      dot(zero+dx,y,5.4,'rq1-turning-point') +
      math(zero,y-24,'E=2\\hbar\\omega_k',{color:ochre,size:23,width:138});
  }

  function interval(lower,upper,tex) {
    const x=391, y0=energy(lower), y1=energy(upper);
    return line(x,y0,x,y1,'rq1-spacing-indicator') +
      line(x-6.6,y0,x+6.6,y0,'rq1-spacing-indicator') +
      line(x-6.6,y1,x+6.6,y1,'rq1-spacing-indicator') +
      math(x+12,(y0+y1)/2,tex,{anchor:'start',color:blue,size:19.5,width:63});
  }

  function drawQuantum() {
    let svg = drawAxes() + line(108,energy(2),361,energy(2),'rq1-reference');
    for(let v=0;v<4;v++) {
      const e=v+.5, y=energy(e), dx=halfWidth(e);
      svg += line(zero-dx,y,zero+dx,y,v===0 ? 'rq1-level rq1-ground' : 'rq1-level') +
        math(zero,y-16,'v_k='+v,{color:blue,size:20,width:112});
      if(v!==1) svg += line(zero+dx+7,y,381,y,'rq1-spacing-guide');
    }
    for(let i=0;i<3;i++) svg += dot(zero,308+7*i,1.9,'rq1-more');
    return svg + interval(0,.5,'\\tfrac12\\hbar\\omega_k') + interval(2.5,3.5,'\\hbar\\omega_k');
  }

  figure.querySelector('[data-rq01-well="classical"]').innerHTML = drawClassical();
  figure.querySelector('[data-rq01-well="quantum"]').innerHTML = drawQuantum();
})();

(() => {
  'use strict';
  const figure = document.getElementById('fig-ladder');
  if (!figure || !figure.classList.contains('rq-panel-02')) return;

  const { line, dot, text, math, arrow } = window.RamanQuantum;
  const ja = document.documentElement.lang === 'ja';
  const buttons = [...figure.querySelectorAll('[data-rq02-level]')];
  const color = 'var(--rq02-series)';
  const initialColor = 'var(--rq02-slate)';
  const y = level => 182 - 47 * level;
  const x = 150;
  const status = figure.querySelector('[data-rq02-summary]');

  function mathInto(node, tex, fallback) {
    if (window.katex) {
      window.katex.render(tex, node, { throwOnError: false });
    } else {
      node.textContent = fallback;
    }
  }

  function populateSide(initial, side) {
    const stokes = side === 'stokes';
    const direction = stokes ? 1 : -1;
    const final = initial + direction;
    const allowed = final >= 0;
    const plot = figure.querySelector('[data-rq02-ladder="' + side + '"]');
    const label = figure.querySelector('[data-rq02-transition="' + side + '"]');
    const amplitude = figure.querySelector('[data-rq02-amplitude="' + side + '"] [data-rq02-result]');
    const factor = figure.querySelector('[data-rq02-factor="' + side + '"] [data-rq02-result]');
    const factorValue = initial + (stokes ? 1 : 0);

    label.textContent = allowed ? initial + ' → ' + final : (ja ? '遷移なし' : 'No transition');
    label.classList.toggle('rq02-none', !allowed);
    if (!stokes) {
      figure.querySelector('[data-rq02-allowed]').hidden = !allowed;
      figure.querySelector('[data-rq02-forbidden]').hidden = allowed;
    }

    let content = arrow(60, y(0) + 12, 60, y(3) - 18,
      { color: 'var(--rq-axis)', width: 1.45, head: 8, half: 3.8 });
    content += math(36, 14, 'v_k', { size: 16, color: 'var(--rq-muted)', width: 31 });
    for (let i = 0; i <= 3; i++) {
      const state = i === initial ? 'init' : allowed && i === final ? 'final' : '';
      content += line(69, y(i), 282, y(i), state ? 'rq02-level-' + state : 'rq02-level');
      content += text(35, y(i) + 5.6, i, 'rq02-level-label' + (state ? ' rq02-label-' + state : ''));
    }
    content += dot(x, y(initial), 8.35, 'rq02-dot-init');

    if (allowed) {
      content += dot(x, y(final), 7.5, 'rq02-dot-final');
      content += arrow(x, y(initial) - 9 * direction, x, y(final) + 9.5 * direction,
        { color, width: 3.1, head: 9.5, half: 5.15 });
      content += math(x + 16, (y(initial) + y(final)) / 2, (stokes ? '+' : '-') + '\\hbar\\omega_k',
        { size: 17, color, width: 100, anchor: 'start' });
    } else {
      content += text(x + 14, y(initial) - 15, ja ? '基底状態' : 'Ground state', 'rq02-ground-note', 'start');
    }

    plot.innerHTML = content;
    let plotLabel;
    if (!allowed) {
      plotLabel = ja
        ? '基底状態（振動量子数0）からの反ストークス遷移はない。'
        : 'No anti-Stokes transition from the ground state (level 0).';
    } else if (stokes) {
      plotLabel = ja
        ? `ストークス散乱。分子の振動準位は ${initial} から ${final} へ上がる。`
        : `Stokes scattering. The molecular vibrational level rises from ${initial} to ${final}.`;
    } else {
      plotLabel = ja
        ? `反ストークス散乱。分子の振動準位は ${initial} から ${final} へ下がる。`
        : `Anti-Stokes scattering. The molecular vibrational level falls from ${initial} to ${final}.`;
    }
    plot.setAttribute('aria-label', plotLabel);

    const root = factorValue <= 1 ? String(factorValue) : '\\sqrt{' + factorValue + '}';
    mathInto(amplitude, '{}=' + root, ' = ' + (factorValue <= 1 ? factorValue : '√' + factorValue));
    mathInto(factor, '{}=' + factorValue, ' = ' + factorValue);
  }

  function select(value) {
    buttons.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.rq02Level) === value)));
    populateSide(value, 'stokes');
    populateSide(value, 'anti');
    status.textContent = value === 0
      ? (ja ? '零点エネルギーがあっても、基底状態より下の準位はない。'
        : 'Even with zero-point energy, there is no vibrational level below the ground state.')
      : (ja ? '同じ初期準位では、ストークスの強度因子が1大きい。' : 'At the same initial level, the Stokes intensity factor is larger by 1.');
  }

  figure.querySelectorAll('[data-rq02-square]').forEach(symbol => {
    symbol.innerHTML = arrow(1, 6.5, 37, 6.5, { color: initialColor, width: 1.8, head: 8, half: 3.6 });
  });
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(Number(button.dataset.rq02Level)));
    button.addEventListener('keydown', event => {
      const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: buttons.length - 1 }[event.key];
      if (next === undefined) return;
      const target = buttons[(next + buttons.length) % buttons.length];
      event.preventDefault();
      target.focus();
      select(Number(target.dataset.rq02Level));
    });
  });
  select(1);
})();

(() => {
  'use strict';
  const panel = document.getElementById('fig-thermal');
  if (!panel) return;
  const { line, dot, text, math, arrow, registerTemperature } = window.RamanQuantum;
  const ja = document.documentElement.lang === 'ja';
  const svg = panel.querySelector('[data-rq03-spectrum]');
  const rows = [...panel.querySelectorAll('[data-rq03-level]')].map(row => ({
    level: Number(row.dataset.rq03Level),
    bar: row.querySelector('.rq03-bar'),
    probability: row.querySelector('[data-rq03-probability]'),
    weightS: row.querySelector('[data-rq03-prob-factor-s]'),
    weightAS: row.querySelector('[data-rq03-prob-factor-as]')
  }));
  const totals = ['stokes','anti','numerator','denominator','ratio'].map(key =>
    panel.querySelector('[data-rq03-' + key + ']'));
  const tailS = panel.querySelector('[data-rq03-tail-s]');
  const tailAS = panel.querySelector('[data-rq03-tail-as]');
  const bottom = 171;
  const y = value => bottom - 128 * value;
  const st = 'var(--rq03-stokes)', as = 'var(--rq03-anti)';
  const labels = [
    [151, '\\omega_{\\mathrm i}-\\omega_k', st],
    [290, '\\omega_{\\mathrm i}', 'var(--rq-muted)'],
    [429, '\\omega_{\\mathrm i}+\\omega_k', as]
  ];
  const grid = arrow(40,bottom,40,10,{color:'var(--rq-axis)',width:1.7,head:8,half:4}) +
    line(40,bottom,507,bottom,'rq-axis') + line(40,y(1),507,y(1),'rq-zero') +
    line(290,bottom,290,15,'rq-zero') + text(290,62,ja?'入射光':'Incident light','rq03-incident') +
    text(24,y(1)+6,1,'rq-tick rq03-tick','end') + text(24,bottom+6,0,'rq-tick rq03-tick','end') +
    labels.map(([x,tex,color]) => math(x,199,tex,{size:23,color,width:109})).join('') +
    line(151,bottom,151,y(1),'rq03-stokes-line') +
    dot(151,y(1),6.8,'rq03-stokes-dot') + text(151,y(1)-15,'1.00','rq03-stokes-text');
  const superscript = {'-':'⁻','+':'⁺','0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹'};

  function tableNumber(value, digits, T) {
    const step = 10 ** -digits;
    // At positive temperatures all thermal populations and the summed tail are nonzero.
    if (T > 0 && value < .5 * step) return '<' + step.toFixed(digits);
    return value.toFixed(digits);
  }

  function factorNumber(value) {
    if (value === 0 || value >= .005) return value.toFixed(2);
    const [lead, exp] = value.toExponential(1).split('e');
    return lead + '×10' + Array.from(String(Number(exp)), ch => superscript[ch]).join('');
  }

  function render(T,state) {
    for (const row of rows) {
      const p = state.probabilities[row.level];
      row.bar.style.setProperty('--rq03-prob', 100 * p + '%');
      const percentage = 100 * p;
      row.probability.textContent = T > 0 && percentage >= 99.95
        ? '>99.9%'
        : tableNumber(percentage, 1, T) + '%';
      if (row.weightS) row.weightS.textContent = row.weightAS.textContent = tableNumber(p, 3, T);
    }
    tailS.textContent = tableNumber(state.remainder[0], 3, T);
    tailAS.textContent = tableNumber(state.remainder[1], 3, T);
    [state.stokes, state.antiStokes, state.antiStokes, state.stokes, state.x]
      .forEach((value, i) => {
        const out = totals[i];
        out.value = factorNumber(value);
        out.classList.toggle('rq03-small-number', value > 0 && value < .005);
      });
    const vy = y(state.x);
    svg.innerHTML = grid + (state.x > 0 ? line(429,bottom,429,vy,'rq03-anti-line') : '') +
      dot(429,vy,6.8,'rq03-anti-dot') + text(429,vy-15,factorNumber(state.x),'rq03-anti-text');
    panel.dataset.temperature = String(T);
  }

  registerTemperature(panel, render);
})();

(() => {
  'use strict';
  const figure = document.getElementById('fig-full-ratio');
  if (!figure) return;
  const factorFormula = figure.querySelector('[data-rq04-frequency-formula]');
  const frequencyButtons = figure.querySelectorAll('[data-rq04-frequency]');
  const classicalBar = figure.querySelector('[data-rq04-bar="classical"]');
  const quantumBar = figure.querySelector('[data-rq04-bar="quantum"]');
  const outputs = new Map(
    ['radiation','population','total'].map(key => [key,figure.querySelector('[data-rq04-value="' + key + '"]')])
  );
  let frequency = 10;
  let shownFrequency = 10;

  function format(value) {
    if (value === 0 || value >= .005) return value.toFixed(2);
    const [coefficient,power] = value.toExponential(1).split('e');
    return coefficient + '×10<sup>' + power.replace('-', '−') + '</sup>';
  }

  function updateBar(bar,value) {
    bar.style.setProperty('--rq04-width', (value / 2.5 * 100).toFixed(4) + '%');
    bar.querySelector('[data-rq04-bar-value]').innerHTML = format(value);
  }

  function draw(_temp,state) {
    const radiative = ((frequency + 1) / (frequency - 1)) ** 4;
    const total = radiative * state.x;
    outputs.get('radiation').textContent = radiative.toFixed(2);
    outputs.get('population').innerHTML = format(state.x);
    outputs.get('total').innerHTML = format(total);
    updateBar(classicalBar,radiative);
    updateBar(quantumBar,total);
    if (shownFrequency !== frequency) {
      const plus = frequency + 1;
      const minus = frequency - 1;
      const tex = '=\\left(\\dfrac{' + plus + '}{' + minus + '}\\right)^4';
      if (window.katex) {
        factorFormula.innerHTML = window.katex.renderToString(tex, {throwOnError:false});
      } else {
        factorFormula.textContent = '= (' + plus + '/' + minus + ')⁴';
      }
      shownFrequency = frequency;
    }
  }

  const temperature = window.RamanQuantum.registerTemperature(figure,draw);
  for (const button of frequencyButtons) {
    button.addEventListener('click', () => {
      frequency = Number(button.dataset.rq04Frequency);
      for (const option of frequencyButtons) option.setAttribute('aria-pressed', String(option === button));
      temperature.refresh();
    });
  }
})();
