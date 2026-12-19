(() => {
  'use strict';

  function paint(input) {
    const min = Number(input.min);
    const max = Number(input.max);
    const step = max > min ? (Number(input.value) - min) / (max - min) : 0;
    input.style.setProperty('--cdw-progress', 100 * Math.max(0, Math.min(1, step)) + '%');
  }

  window.CdwSheetRange = Object.freeze({ paint });
  for (const input of document.querySelectorAll('.cdw-sheet input[type="range"]')) {
    input.addEventListener('input', () => paint(input));
    paint(input);
  }
})();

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

  const { math, arrow } = window.CdwReference;
  const ja = (document.documentElement.dataset.lang || document.documentElement.lang).startsWith('ja');
  const tr = (japanese, english) => ja ? japanese : english;
  const fixed = value => Number(value).toFixed(3);
  const colors = {
    ink: 'var(--cdw-ink)', muted: 'var(--cdw-muted)', axis: 'var(--cdw-axis)', grid: 'var(--cdw-grid)',
    teal: 'var(--cdw-teal)', red: 'var(--cdw-red)', brown: 'var(--cdw-brown)', white: 'white',
    cold: 'var(--cdw-cool-light)', warm: 'var(--cdw-warm-light)'
  };
  const samples = Array.from({length:161}, (_,i) => Math.cos(4*Math.PI*i/160));
  const marks = ['0','\\pi/q','2\\pi/q','3\\pi/q','4\\pi/q'];
  const round = v => Math.round(v*100)/100;
  const line = (x1,y1,x2,y2,color,width=1.5,dash='') =>
    '<line x1="'+round(x1)+'" y1="'+round(y1)+'" x2="'+round(x2)+'" y2="'+round(y2)+'" stroke="'+color+'" stroke-width="'+width+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const dot = (x,y,r,color,stroke='none',width=0) =>
    '<circle cx="'+round(x)+'" cy="'+round(y)+'" r="'+r+'" fill="'+color+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
  const rect = (x,y,w,h,fill,extra='') =>
    '<rect x="'+round(x)+'" y="'+round(y)+'" width="'+round(w)+'" height="'+round(h)+'" fill="'+fill+'" '+extra+'/>';
  const path = (d,fill,stroke,width=0) =>
    '<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round" stroke-linejoin="round"/>';
  const tick = (x,y,t,anchor='end') => '<text class="cdw-p12-tick" x="'+x+'" y="'+round(y)+'" text-anchor="'+anchor+'">'+t+'</text>';

  function view(svg,width,height,draw) {
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    svg.setAttribute('height',height);
    return () => { svg.innerHTML = draw(); };
  }
  function plot(svg, opts) {
    const { min,max,base,ticks,shade,labels,dimensions }=opts;
    const [width,height,left,right,top,bottom]=dimensions;
    let amplitude=0;
    const x=t=>left+t*(right-left), y=v=>bottom-(v-min)*(bottom-top)/(max-min);
    const center=y(base);
    const render=view(svg,width,height,() => {
      let out='';
      if (shade) out+=rect(x(.25)-18,top,36,bottom-top,colors.warm,'rx="3"');
      marks.forEach((_,i)=>{ out+=line(x(i/4),top,x(i/4),bottom,colors.grid,1.35); });
      ticks.forEach(v => {
        const baseline=v===base;
        out+=line(left,y(v),right,y(v),baseline?colors.axis:colors.grid,baseline?1.6:1.35,baseline?'6 6':'');
        out+=tick(left-14,y(v)+6,String(v).replace('-','−'));
      });
      const points = samples.map((value,i)=>round(x(i/(samples.length-1)))+' '+round(y(base+amplitude*value)));
      const curve='M'+points.join(' L');
      if (amplitude) out+=path(curve+' L'+right+' '+center+' L'+left+' '+center+' Z',opts.area||'transparent','none');
      out+=path(curve,'none',opts.color,3.55);
      out+=line(left,top,left,bottom,colors.axis,1.5);
      out+=line(left,bottom,right,bottom,colors.axis,1.5);
      if (shade) out+=dot(x(.25),y(base-amplitude),9,opts.color,colors.white,2.5);
      if (labels) {
        out+=tick(x(0),bottom+30,marks[0],'middle');
        marks.slice(1).forEach((text,i)=>{ out+=math(x((i+1)/4),bottom+24,text,{size:20,width:72,color:colors.muted}); });
      }
      if (labels||shade) out+=math(width-7,bottom-7,'x',{size:20,anchor:'end',width:31,color:colors.muted});
      return out;
    });
    return value => { amplitude=value; svg.dataset.amplitude=fixed(value); render(); };
  }

  function connectInterference(panel) {
    const slider=panel.querySelector('#cdw-interference-strength');
    const buttons=[...panel.querySelectorAll('[data-cdw-component]')];
    const strengths=[...panel.querySelectorAll('[data-cdw-strength]')];
    const dots=[...panel.querySelectorAll('.cdw-p12-track-dots i')];
    const field=name=>panel.querySelector('[data-cdw-'+name+']');
    const potential=plot(panel.querySelector('[data-cdw-p12-plot="potential"]'),{
      base:0,min:-.1,max:.1,ticks:[-.1,0,.1],shade:true,color:colors.teal,
      area:'color-mix(in srgb, var(--cdw-teal) 8%, transparent)',dimensions:[816,129,70,784,10,120]
    });
    const density=plot(panel.querySelector('[data-cdw-p12-plot="probability"]'),{
      base:1,min:.8,max:1.2,ticks:[.8,1,1.2],shade:true,labels:true,color:colors.red,
      area:'color-mix(in srgb, var(--cdw-red) 8%, transparent)',dimensions:[816,148,70,784,11,112]
    });
    let mode='both', u=.04;
    const spectrum=view(field('p12-spectrum'),550,116,()=>{
      const points=[85,274,464];
      const flags=[mode==='minus'||mode==='both',true,mode==='plus'||mode==='both'];
      let out=line(35,56,514,56,colors.grid,1.65);
      if (u) [0,2].filter(i=>flags[i]).forEach(i=>{
        const sign=i===0?-1:1;
        out+=arrow(points[1]+16*sign,56,points[i]-16*sign,56,{color:colors.brown,width:3,head:14,half:7});
      });
      points.forEach((x,i)=>{
        const tone=i===1?colors.red:flags[i]?colors.teal:colors.axis;
        out+=math(x,19,['-q','k=0','+q'][i],{size:25,color:tone,width:100});
        out+=dot(x,56,i===1?12:9.6,tone,colors.white,2.3);
        const coefficient=flags[i]&&u?'-'+fixed(u):'0';
        if (i===1) {
          out+='<text class="cdw-p12-main" text-anchor="middle" x="'+x+'" y="103">'+tr('主成分','Main component')+' 1</text>';
        } else {
          out+=math(x,97,'c_'+(i===0?'-':'+')+'='+coefficient,{size:22,color:tone,width:170});
        }
      });
      return out;
    });
    function update() {
      u=slider.valueAsNumber;
      const count=mode==='both'?2:mode==='main'?0:1;
      const each=2*u, amplitude=each*count;
      field('strength-value').value=fixed(u);
      field('potential-value').value=fixed(each);
      field('density-value').value=fixed(amplitude);
      field('density-term').hidden=amplitude===0;
      slider.setAttribute('aria-valuetext',fixed(u));
      strengths.forEach((button,index)=>{
        const stop=Number(button.dataset.cdwStrength), current=u===stop;
        button.setAttribute('aria-pressed',String(current));
        dots[index].dataset.passed=String(u>=stop);
        dots[index].dataset.current=String(current);
      });
      potential(each); density(-amplitude); spectrum();
      const note=field('interference-note');
      note.replaceChildren();
      if (count===0 || u===0){
        note.textContent=tr('一次の干渉項がなく、確率密度は一定になる。','The first-order interference terms vanish, leaving a uniform probability density.');
        return;
      }
      const label=count===2
        ? tr('二つの干渉項が重なり、変調の振幅は ','The two interference terms add, giving an amplitude of ')
        : tr('一つの干渉項が現れ、変調の振幅は ','One interference term remains, giving an amplitude of ');
      const number=document.createElement('span');
      number.className='cdw-math cdw-p12-density-value';
      number.textContent=count===2 ? fixed(each)+' + '+fixed(each)+' = '+fixed(amplitude) : fixed(amplitude);
      note.append(label,number,tr(' になる。','.'));
    }
    slider.addEventListener('input',update);
    strengths.forEach(button=>button.addEventListener('click',()=>{
      slider.value=button.dataset.cdwStrength;
      slider.dispatchEvent(new Event('input',{ bubbles:true }));
    }));
    buttons.forEach(button=>button.addEventListener('click',()=>{
      mode=button.dataset.cdwComponent;
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      update();
    }));
    update();
  }

  function connectCancellation(panel) {
    const buttons=[...panel.querySelectorAll('[data-cdw-occupancy]')];
    const field=name=>panel.querySelector('[data-cdw-'+name+']');
    const curves={};
    const names=[
      ['upper',colors.teal,'color-mix(in srgb, var(--cdw-teal) 8%, transparent)'],
      ['lower',colors.red,'color-mix(in srgb, var(--cdw-red) 8%, transparent)'],
      ['total',colors.ink,'transparent']
    ];
    names.forEach(([name,color,area])=>{
      const total=name==='total';
      curves[name]=plot(panel.querySelector('[data-cdw-p12-plot="'+name+'"]'),{
        base:0,min:-.1,max:.1,ticks:[-.1,0,.1],color,area,labels:total,dimensions:[560,total?116:89,64,522,10,86]
      });
    });
    let fk, fkq, occupation;
    const states=view(field('p12-states'),447,100,()=>{
      const [prev,k,kq]=[29,205,381], y=35;
      const labelFill='color-mix(in srgb, var(--cdw-teal) 12%, white)';
      let out=rect(174,10,238,51,labelFill,'rx="25.5"');
      out+=line(prev,y,424,y,colors.grid,2.1);
      out+=arrow(prev+20,y,k-19,y,{color:colors.axis,width:1.85,head:9,half:4.5,both:true});
      out+=arrow(k+20,y,kq-20,y,{color:colors.brown,width:2.5,head:11,half:5.5,both:true});
      out+=rect((k+kq)/2-9,y-11,18,22,labelFill);
      out+=math((k+kq)/2,y,'q',{size:22,width:29,color:colors.brown});
      out+=dot(prev,y,8.5,colors.axis);
      out+=dot(k,y,9.8,fk?colors.red:colors.white,fk?colors.white:colors.red,2.5);
      out+=dot(kq,y,9.8,fkq?colors.teal:colors.white,fkq?colors.white:colors.teal,2.5);
      [['k-q',prev,colors.axis],['k',k,colors.red],['k+q',kq,colors.teal]].forEach(([label,x,color])=>{
        out+=math(x,86,label,{size:23,width:115,color});
      });
      return out;
    });
    const levelSvg=field('p12-levels');
    const levels=view(levelSvg,205,314,()=>{
      const axis=17,left=46,right=200,upper=83,lower=239;
      const fermi=occupation==='both'?28:occupation==='lower'?161:286;
      let out=arrow(axis,302,axis,17,{color:colors.axis,width:1.6,head:10,half:4.5});
      out+=line(axis+8,fermi,right+4,fermi,colors.brown,1.55,'6 6');
      out+=rect(right-31,fermi-9,31,19,colors.white);
      out+=math(right-2,fermi+2,'\\varepsilon_\\mathrm F',{size:18,width:47,anchor:'end',color:colors.brown});
      [[upper,'k+q',fkq,colors.teal],[lower,'k',fk,colors.red]].forEach(([y,label,filled,color])=>{
        out+=line(left,y,right,y,color,2.45);
        out+=dot(left+31,y,10.9,filled?color:colors.white,filled?colors.white:color,2.9);
        out+=math(left+96,y-19,'\\varepsilon_{'+label+'}',{size:21,width:100,color});
        out+=math(left+74,y+29,'f_{'+label+'}='+filled,{size:21,width:126,color});
      });
      return out;
    });
    function select(mode) {
      occupation=mode;
      fk=Number(mode!=='neither'); fkq=Number(mode==='both');
      const a=.08;
      curves.upper(a*fkq); curves.lower(-a*fk); curves.total(a*(fkq-fk));
      states(); levels();
      levelSvg.dataset.fermi=occupation;
      levelSvg.setAttribute('aria-label',tr('状態 k、k+q の占有数は ','Occupations of states k and k+q: ')+fk+', '+fkq);
      buttons.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.cdwOccupancy===mode)));
      field('cancellation-note').textContent={
        lower:tr('低い状態だけが占有され、その密度変調が残る。','Only the lower state is occupied, so its modulation remains.'),
        both:tr('両方を占有すると、逆位相の密度変調が打ち消し合う。','When both states are occupied, their opposite-phase modulations cancel.'),
        neither:tr('両方とも空なら、どちらの状態からも密度変調は生じない。','When both states are empty, neither contributes a density modulation.')
      }[mode];
    }
    buttons.forEach(button=>button.addEventListener('click',()=>select(button.dataset.cdwOccupancy)));
    select(buttons.find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.cdwOccupancy ?? 'lower');
  }

  const interference=document.getElementById('cdw02-interference');
  const cancellation=document.getElementById('cdw02-occupation-cancellation');
  if (interference) connectInterference(interference);
  if (cancellation) connectCancellation(cancellation);
})();

(() => {
  'use strict';

  function initialize() {
    const figure = document.querySelector('[data-cdw-pair-response]');
    if (!figure) return;

    const japanese = document.documentElement.lang.startsWith('ja');
    const { arrow, math } = window.CdwReference;
    const state = { q: 1.8, k: -0.7, temperature: 0, mode: 'pair' };
    const controls = {
      k: figure.querySelector('[data-cdw3-k]'),
      qPresets: [...figure.querySelectorAll('[data-cdw4-q]')],
      temperatures: [...figure.querySelectorAll('[data-cdw4-t]')],
    };
    const tabs = [...figure.querySelectorAll('[data-cdw-tab]')];
    const tabPanels = [...figure.querySelectorAll('[data-cdw-tab-panel]')];
    const conditional = [...figure.querySelectorAll('[data-cdw-mode-only]')];
    const binaryKey = figure.querySelector('[data-cdw-binary-key]');
    const fractionalKey = figure.querySelector('[data-cdw-fractional-key]');
    const pairSvg = figure.querySelector('[data-cdw3-plot]');
    const weightSvg = figure.querySelector('[data-cdw4-weight]');
    const responseSvg = figure.querySelector('[data-cdw4-response]');
    const pairNote = figure.querySelector('[data-cdw3-note]');
    const responseNote = figure.querySelector('[data-cdw4-note]');
    const operators = figure.querySelectorAll('[data-cdw3-operator]');
    const pairOutputs = outputs(figure, 'cdw3');
    const responseOutputs = outputs(figure, 'cdw4');
    const thermalCurves = new Map();
    const thermalChemicalPotentials = new Map();

    function outputs(panel, prefix) {
      return Object.fromEntries([...panel.querySelectorAll('[data-' + prefix + '-value]')]
        .map(element => [element.getAttribute('data-' + prefix + '-value'), element]));
    }

    function occupied(k) {
      return Math.abs(k) <= 1 ? 1 : 0;
    }

    function fermi(energy, temperature, chemicalPotential) {
      const z = (energy - chemicalPotential) / temperature;
      const tail = Math.exp(-Math.abs(z));
      return (z >= 0 ? tail : 1) / (1 + tail);
    }

    function chemicalPotential(temperature) {
      if (thermalChemicalPotentials.has(temperature)) return thermalChemicalPotentials.get(temperature);
      // Fix the density to its zero-temperature value. Only the positive half-axis is needed.
      let lower = 0;
      let upper = 2;
      const length = 5;
      const count = 1600;
      const step = length / count;
      for (let iteration = 0; iteration < 36; iteration += 1) {
        const mu = (upper + lower) / 2;
        let density = 0;
        for (let i = 0; i < count; i += 1) {
          const k = (i + 0.5) * step;
          density += fermi(k * k, temperature, mu);
        }
        if (density * step > 1) upper = mu;
        else lower = mu;
      }
      const result = (lower + upper) / 2;
      thermalChemicalPotentials.set(temperature, result);
      return result;
    }

    function weight(k, q, temperature, mu) {
      const gap = 2 * q * (k + q / 2);
      if (temperature === 0) {
        if (Math.abs(gap) < 1e-12) return q === 2 ? Infinity : 0;
        return Math.abs(occupied(k) - occupied(k + q)) / Math.abs(gap);
      }
      if (Math.abs(gap) < 1e-7 * temperature) {
        const tail = Math.exp(-Math.abs((k * k + gap / 2 - mu) / temperature));
        return tail / (temperature * (1 + tail) ** 2);
      }
      return Math.abs(fermi(k * k, temperature, mu) - fermi(k * k + gap, temperature, mu)) / Math.abs(gap);
    }

    function response(q, temperature, mu) {
      if (temperature === 0) {
        if (q === 0) return 1;
        if (q === 2) return Infinity;
        return Math.log((q + 2) / Math.abs(q - 2)) / q;
      }
      // The integrand is even about -q/2. At q=0 the derivative supplies its limit.
      const count = 2048;
      const step = (5 + q / 2) / count;
      let area = 0;
      for (let i = 0; i < count; i += 1) {
        const k = (i + 0.5) * step - q / 2;
        area += weight(k, q, temperature, mu);
      }
      return 2 * step * area;
    }

    function fixed(value, places = 2) {
      return Number.isFinite(value) ? value.toFixed(places).replace('-', '−') : '∞';
    }

    function tick(value) {
      return String(+value.toFixed(2)).replace('-', '−');
    }

    function frame(left, right, top, bottom, start, end, maximum) {
      return {
        left, right, top, bottom,
        x: value => left + (right - left) * (value - start) / (end - start),
        y: value => bottom - (bottom - top) * value / maximum,
      };
    }

    function line(x1, y1, x2, y2, className = '') {
      return '<line class="' + className + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"/>';
    }

    function label(x, y, content, className = '', anchor = 'middle') {
      return '<text class="' + className + '" x="' + x + '" y="' + y + '" text-anchor="' + anchor + '">' + content + '</text>';
    }

    function circle(cx, cy, r, className, attributes = '') {
      return '<circle class="' + className + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '"' + attributes + '/>';
    }

    function upwardArrow(x, y, color, half = 3.8) {
      return arrow(x, y + 12, x, y, { color, width: 2.1, head: 9, half });
    }

    function rectangular(x, y, width, height, className) {
      return '<rect class="' + className + '" x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '"/>';
    }

    function series(points, className) {
      const coordinates = points.map(point => point.map(value => value.toFixed(2)).join(',')).join(' ');
      return '<polyline class="' + className + '" points="' + coordinates + '"/>';
    }

    function shaded(points, bottom, className) {
      const areaPoints = [[points[0][0], bottom], ...points, [points.at(-1)[0], bottom]];
      return '<polygon class="' + className + '" points="' + areaPoints.map(point =>
        point.map(value => value.toFixed(2)).join(',')).join(' ') + '"/>';
    }

    function plotAxes(plot, horizontalTicks, verticalTicks, horizontalTitle = '') {
      let result = '';
      for (const value of horizontalTicks) {
        const x = plot.x(value);
        result += line(x, plot.top, x, plot.bottom, 'cdw-chart-grid');
        if (horizontalTitle) result += label(x, plot.bottom + 20, tick(value), 'cdw-chart-tick');
      }
      for (const value of verticalTicks) {
        const y = plot.y(value);
        result += line(plot.left, y, plot.right, y, 'cdw-chart-grid');
        result += label(plot.left - 9, y + 4, tick(value), 'cdw-chart-tick', 'end');
      }
      result += line(plot.left, plot.top, plot.left, plot.bottom, 'cdw-chart-axis');
      result += line(plot.left, plot.bottom, plot.right, plot.bottom, 'cdw-chart-axis');
      if (horizontalTitle) {
        result += math((plot.left + plot.right) / 2, plot.bottom + 33, horizontalTitle, {
          size: 15, width: 54, color: 'var(--cdw-muted)',
        });
      }
      return result;
    }

    function dimensions(svg, minHeight, maxHeight, factor, padding = 0) {
      const width = Math.max(215, Math.round(svg.getBoundingClientRect().width) || 720);
      const height = Math.min(maxHeight, Math.max(minHeight, Math.round(factor * width + padding)));
      svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
      return { width, height };
    }

    function sampled(start, end, count, mapper) {
      return Array.from({ length: count + 1 }, (_, i) => mapper(start + (end - start) * i / count, i));
    }

    function drawPair(mu, selectedWeight) {
      const { q, k, temperature } = state;
      const thermal = temperature > 0;
      const partner = k + q;
      const energyA = k * k;
      const energyB = partner * partner;
      const occupation = momentum => thermal ? fermi(momentum * momentum, temperature, mu) : occupied(momentum);
      const fA = occupation(k);
      const fB = occupation(partner);
      const displayOccupation = value => thermal ? fixed(value, 3) : String(value);
      const start = Math.min(-1.56, k - 0.13);
      const end = Math.max(1.56, partner + 0.13);
      const { width, height } = dimensions(pairSvg, 254, 382, 0.45, 35);
      const maximum = Math.max(start * start, end * end);
      const left = Math.max(30, width * .080);
      const right = width - Math.max(19, width * .04);
      const energyBottom = height * .54;
      const energy = frame(left, right, 24, energyBottom, start, end, maximum);
      const occupations = frame(left, right, energyBottom + 32, height - 46, start, end, 1.05);
      const tickStep = maximum < 4 ? 1 : maximum <= 10 ? 2 : 5;
      const verticalTicks = Array.from({ length: Math.floor(maximum / tickStep) + 1 }, (_, i) => i * tickStep);
      const firstTick = Math.ceil(start);
      const horizontalTicks = Array.from({ length: Math.floor(end) - firstTick + 1 }, (_, i) => firstTick + i);
      let chart = '';
      if (!thermal) {
        chart += rectangular(energy.x(-1), energy.top, energy.x(1) - energy.x(-1),
          energy.bottom - energy.top, 'cdw-chart-filled-states');
        chart += rectangular(occupations.x(-1), occupations.y(1), occupations.x(1) - occupations.x(-1),
          occupations.bottom - occupations.y(1), 'cdw-chart-filled-states cdw-chart-filled-occupation');
      }
      chart += plotAxes(energy, horizontalTicks, verticalTicks);
      chart += math(energy.left - 10, 10, '\\varepsilon/\\varepsilon_{\\mathrm F}', {
        anchor: 'start', size: 14, width: 68, color: 'var(--cdw-muted)',
      });
      chart += plotAxes(occupations, horizontalTicks, thermal ? [0, .5, 1] : [0, 1], 'k/k_{\\mathrm F}');
      const occupationLabel = japanese ? (thermal ? '占有率' : '占有数') : 'Occupation';
      chart += label(left, energyBottom + 20, occupationLabel, 'cdw-chart-subhead', 'start');
      chart += math(left + (japanese ? 51 : 89), energyBottom + 15, 'f(k)', { anchor: 'start', size: 15, width: 34 });
      chart += series(sampled(start, end, 160, x => [energy.x(x), energy.y(x * x)]), 'cdw-chart-parabola');
      const referenceY = energy.y(mu);
      chart += line(energy.left, referenceY, energy.right, referenceY, 'cdw-chart-fermi cdw-chart-pair-fermi');
      chart += rectangular(energy.left + 13, referenceY - 8, 24, 17, 'cdw-chart-annotation-background');
      const reference = thermal ? '\\mu' : '\\varepsilon_{\\mathrm F}';
      chart += math(energy.left + 24, referenceY - 1, reference, { size: 14, width: 26, color: 'var(--cdw-brown)' });
      const occupationPoints = thermal
        ? sampled(start, end, 360, x => [occupations.x(x), occupations.y(occupation(x))])
        : [[occupations.x(start), occupations.y(0)], [occupations.x(-1), occupations.y(0)],
          [occupations.x(-1), occupations.y(1)], [occupations.x(1), occupations.y(1)],
          [occupations.x(1), occupations.y(0)], [occupations.x(end), occupations.y(0)]];
      chart += series(occupationPoints, 'cdw-chart-step');
      const xA = energy.x(k);
      const xB = energy.x(partner);
      const yA = energy.y(energyA);
      const yB = energy.y(energyB);
      const qY = Math.max(21, Math.min(energy.top + (energy.bottom - energy.top) * .18, Math.min(yA, yB) - 6));
      chart += line(xA, qY, xA, occupations.y(fA), 'cdw-chart-selected');
      chart += line(xB, qY, xB, occupations.y(fB), 'cdw-chart-partner');
      const qSpan = xB - xA;
      const brown = 'var(--cdw-brown)';
      if (qSpan >= 15) {
        chart += arrow(xA, qY, xB, qY, { color: brown, width: 1.6, head: 8, half: 3.8, both: true });
      } else {
        chart += series([[xA, qY - 4], [xA, qY + 2], [xB, qY + 2], [xB, qY - 4]], 'cdw-chart-measure-tick');
      }
      const qLabel = Math.max(left + 48, Math.min(right - 48, (xA + xB) / 2));
      chart += math(qLabel, qY - 12, 'q=' + q.toFixed(2) + '\\,k_{\\mathrm F}', { size: 16, width: 104, color: brown });

      let gapX = right - Math.max(20, width * .045);
      const gapLeft = xB + 11 > gapX;
      if (gapLeft) gapX = Math.min(right - 24, Math.max(left + 24, xB - 18));
      if (Math.abs(yA - yB) > 5) {
        chart += line(xA, yA, gapX, yA, 'cdw-chart-selected');
        chart += line(xB, yB, gapX, yB, 'cdw-chart-partner');
        const top = Math.min(yA, yB);
        const bottom = Math.max(yA, yB);
        if (bottom - top < 17) {
          chart += series([[gapX - 4, top], [gapX, top], [gapX, bottom], [gapX - 4, bottom]], 'cdw-chart-measure-tick');
        } else {
          chart += arrow(gapX, top, gapX, bottom, { color: brown, width: 1.5, head: 7, half: 3.5, both: true });
        }
        chart += math(gapX + (gapLeft ? -7 : 9), (yA + yB) / 2, '\\Delta\\varepsilon', {
          anchor: gapLeft ? 'end' : 'start', size: 16, width: 34, color: brown,
        });
      } else {
        const level = (yA + yB) / 2;
        chart += line(xA, yA, gapX, yA, 'cdw-chart-selected');
        chart += line(gapX - 4, level, gapX + 4, level, 'cdw-chart-measure-tick');
        chart += math(gapX + (gapLeft ? -7 : 9), level - 11, '\\Delta\\varepsilon', {
          anchor: gapLeft ? 'end' : 'start', size: 16, width: 34, color: brown,
        });
      }
      const points = [[xA, yA, fA, 'k', 'k', 'var(--cdw-red)'], [xB, yB, fB, 'kq', 'k+q', 'var(--cdw-teal)']];
      for (const [x, y, f, name, tex, color] of points) {
        const dotClass = 'cdw-chart-' + name + '-point' + (!thermal && !f ? ' cdw-chart-empty-point' : '');
        const fractionalFill = thermal ? ' style="fill-opacity:' + (.35 + .65 * f).toFixed(3) + '"' : '';
        chart += circle(x, y, 6.5, dotClass, fractionalFill);
        chart += circle(x, occupations.y(f), 6.5, dotClass, fractionalFill);
        const side = x - (name === 'k' ? 18 : 50) > left ? 'end' : 'start';
        const offset = side === 'end' ? -10 : 10;
        chart += math(x + offset, Math.max(10, y + (name === 'k' ? 13 : -15)), tex, { anchor: side, size: 17, width: 52, color });
        const fLabelWidth = thermal ? 83 : 66;
        const fLabelCenter = Math.max(left + fLabelWidth, Math.min(right - fLabelWidth, (xA + xB) / 2));
        const fLabelX = qSpan < 2 * fLabelWidth
          ? fLabelCenter + (name === 'k' ? -.51 : .51) * fLabelWidth
          : Math.max(left + fLabelWidth / 2, Math.min(right - fLabelWidth / 2, x + (name === 'k' ? 11 : -54)));
        chart += math(fLabelX, occupations.y(.56), 'f_{' + tex + '}=' + displayOccupation(f), {
          size: thermal ? 14 : 16, width: fLabelWidth, color,
        });
      }
      pairSvg.innerHTML = chart;
      pairSvg.setAttribute('aria-label', japanese
        ? '放物線分散と占有率。k の占有率は ' + displayOccupation(fA) + '、k + q の占有率は ' + displayOccupation(fB) + '。'
        : 'Parabolic dispersion and occupations. The occupation of k is ' + displayOccupation(fA) +
          ', and the occupation of k + q is ' + displayOccupation(fB) + '.');

      const gap = Math.abs(2 * q * (k + q / 2));
      const difference = Math.abs(fA - fB);
      const equalEnergy = gap < 1e-12;
      pairOutputs['pair-k'].value = fixed(k);
      pairOutputs.partner.value = fixed(partner);
      pairOutputs.difference.value = thermal ? fixed(difference, 3) : String(difference);
      pairOutputs.gap.value = fixed(gap, 3);
      pairOutputs.weight.value = Number.isFinite(selectedWeight) ? fixed(selectedWeight, 3) : '—';
      for (const operator of operators) operator.classList.toggle('cdw-hide-operator', equalEnergy);

      let note;
      if (equalEnergy && thermal) {
        note = japanese ? '等エネルギーでは、占有率差とエネルギー差の比の極限は有限になる。'
          : 'At equal energies, the ratio of the occupation difference to the energy gap has a finite limit.';
      } else if (equalEnergy && q === 2) {
        note = japanese ? 'ちょうどこの一点では分子・分母ともに 0。両側からフェルミ点に近づくと寄与は発散する。'
          : 'At this point both the numerator and denominator are zero. The contribution diverges on approach from either side.';
      } else if (equalEnergy) {
        note = japanese ? 'エネルギー差は 0 だが、近くの状態でも占有率が等しいため寄与の極限は 0 になる。'
          : 'The energy gap is zero. Both occupations also agree nearby, so the limiting contribution is zero.';
      } else if (thermal) {
        note = japanese ? '有限温度ではフェルミ点付近の占有率がなだらかに変わる。'
          : 'At finite temperature, occupations change smoothly near the Fermi points.';
      } else if (difference) {
        note = japanese ? '一方だけが占有されているとき、エネルギー差が小さい組ほど寄与が大きい。'
          : 'When exactly one state is occupied, pairs with smaller energy gaps contribute more.';
      } else {
        note = occupied(k)
          ? (japanese ? '二つの状態がともに占有されていると、寄与は 0 になる。' : 'If both states are occupied, the contribution is zero.')
          : (japanese ? '二つの状態がともに空なら、寄与は 0 になる。' : 'If both states are empty, the contribution is zero.');
      }
      pairNote.textContent = note;
    }

    function chartCallout(plot, x, y, rows, color, preferRight = false) {
      const size = 14;
      const width = 100;
      const gap = preferRight ? 29 : 13;
      const min = plot.left + 3;
      const max = plot.right - width - 3;
      const enoughOnLeft = x - min >= width + gap;
      const enoughOnRight = x + gap <= max;
      const right = preferRight ? enoughOnRight || !enoughOnLeft : !enoughOnLeft;
      const labelX = Math.max(min, Math.min(max, right ? x + gap : x - width - gap));
      const rowGap = 18;
      const above = y - plot.top >= 12 + rowGap * (rows.length - 1);
      const firstY = above ? y - 12 - rowGap * (rows.length - 1) : y + 13;
      const labels = rows.map((tex, index) => math(labelX, firstY + index * rowGap, tex, {
        anchor: 'start', size, width, color,
      })).join('');
      if (!preferRight) return labels;
      const edge = right ? labelX - 4 : labelX + width + 4;
      const sign = right ? 1 : -1;
      if ((edge - x) * sign < 14) return labels;
      const leader = series([[x + sign * 7, y], [(edge + x) / 2, firstY], [edge, firstY]], 'cdw-chart-callout-leader');
      return leader + labels;
    }

    function drawWeights(mu, selectedWeight) {
      const { q, k, temperature, mode } = state;
      const showArea = mode === 'response';
      const { width, height } = dimensions(weightSvg, 145, 219, 0.245, 39);
      const start = Math.min(-3.15, -q - 1.12, k - 0.12);
      const end = Math.max(1.18, k + 0.12);
      const peak = temperature > 0 ? Math.max(...sampled(start, end, 300, x => weight(x, q, temperature, mu))) :
        (q === 2 ? 3 : 1 / (q * Math.abs(q - 2)));
      const step = peak <= 3 ? 1 : Math.ceil(peak / 3);
      const ceiling = 3 * step;
      const plot = frame(Math.max(38, width * .078), width - Math.max(19, width * .04), 20, height - 45, start, end, ceiling);
      const ticks = [];
      for (let n = Math.ceil(start); n <= Math.floor(end); n += 1) ticks.push(n);
      let chart = '';
      const central = [1 - q, -1].sort((a, b) => a - b);
      if (temperature === 0 && q !== 2) {
        chart += rectangular(plot.x(central[0]), plot.top, plot.x(central[1]) - plot.x(central[0]),
          plot.bottom - plot.top, 'cdw-chart-cancel');
      }
      chart += plotAxes(plot, ticks, [0, step, 2 * step, ceiling], 'k/k_{\\mathrm F}');
      if (temperature === 0 && q !== 2) {
        chart += line(plot.x(central[0]), plot.bottom, plot.x(central[1]), plot.bottom, 'cdw-chart-cancel-baseline');
      }
      const sampleWeight = w => plot.y(Math.min(w, ceiling));
      if (temperature > 0) {
        const points = sampled(start, end, 440, x => [plot.x(x), sampleWeight(weight(x, q, temperature, mu))]);
        if (showArea) chart += shaded(points, plot.bottom, 'cdw-chart-weight-area');
        chart += series(points, 'cdw-chart-weight-line');
      } else {
        const truncated = q === 2 ? 1 / (4 * ceiling) : 0;
        const lobes = [[-1 - q, central[0] - truncated], [central[1] + truncated, 1]];
        let previous = start;
        for (const [index, [from, to]] of lobes.entries()) {
          const points = sampled(from, to, 220, (x, i) => [
            plot.x(x), sampleWeight(weight(i === 0 ? x + 1e-10 : i === 220 ? x - 1e-10 : x, q, 0)),
          ]);
          if (q !== 2 || index === 0) {
            chart += line(plot.x(previous), plot.bottom, plot.x(from), plot.bottom, 'cdw-chart-weight-line');
          }
          const first = [plot.x(from), plot.bottom];
          const last = [plot.x(to), plot.bottom];
          if (showArea) chart += shaded(points, plot.bottom, 'cdw-chart-weight-area');
          chart += series(q === 2 ? (index === 0 ? [first, ...points] : [...points, last]) :
            [first, ...points, last], 'cdw-chart-weight-line');
          previous = to;
        }
        chart += line(plot.x(1), plot.bottom, plot.right, plot.bottom, 'cdw-chart-weight-line');
        if (q === 2) {
          const color = 'var(--cdw-teal)';
          const leftPeak = plot.x(lobes[0][1]), rightPeak = plot.x(lobes[1][0]);
          if (rightPeak - leftPeak >= 8) {
            chart += upwardArrow(leftPeak, plot.top, color);
            chart += upwardArrow(rightPeak, plot.top, color);
          } else {
            chart += upwardArrow(plot.x(-1), plot.top, color);
          }
          chart += math(plot.x(-1), plot.top - 10, '\\infty', { size: 19, width: 30, color });
        } else {
          const occupiedPair = q < 2;
          const title = japanese ? (occupiedPair ? 'ともに占有' : 'ともに非占有') :
            (occupiedPair ? 'Both occupied' : 'Both empty');
          const centerX = plot.x((central[0] + central[1]) / 2);
          const textWidth = japanese ? 84 : 94;
          const edge = textWidth / 2 + 3;
          const left = centerX - textWidth - 10;
          const labelX = left >= plot.left + edge ? left : Math.min(plot.right - edge, centerX + textWidth + 10);
          const labelY = plot.top + (plot.bottom - plot.top) * .30;
          const leaderY = labelY - 4;
          chart += line(labelX + Math.sign(centerX - labelX) * edge, leaderY, centerX, leaderY, 'cdw-chart-cancel-leader');
          chart += circle(centerX, leaderY, 2.5, 'cdw-chart-cancel-dot');
          chart += rectangular(labelX - textWidth / 2, labelY - 14, textWidth, 20, 'cdw-chart-cancel-label');
          chart += label(labelX, labelY, title, 'cdw-chart-cancel-text');
        }
      }
      if (Number.isFinite(selectedWeight)) {
        const x = plot.x(k);
        const y = sampleWeight(selectedWeight);
        chart += line(x, y, x, plot.bottom, 'cdw-chart-highlight');
        chart += circle(x, y, 6.25, 'cdw-chart-highlight-point');
        const rows = ['w_q(k)\\approx' + fixed(selectedWeight, 3)];
        if (showArea) rows.unshift('k=' + fixed(k) + '\\,k_{\\mathrm F}');
        chart += chartCallout(plot, x, y, rows, 'var(--cdw-red)', true);
      }
      weightSvg.setAttribute('aria-label', japanese
        ? '各波数の組の寄与。選んだ波数 k は ' + fixed(k) + ' kF。' +
          (Number.isFinite(selectedWeight) ? '寄与は ' + fixed(selectedWeight, 3) + '。' : 'この一点で寄与は定義されない。')
        : 'Pair contributions. The selected wave number k is ' + fixed(k) + ' kF. ' +
          (Number.isFinite(selectedWeight) ? 'Its contribution is ' + fixed(selectedWeight, 3) + '.' : 'The contribution is undefined at that point.'));
      weightSvg.innerHTML = chart;
    }

    function responseCurve(temperature, mu) {
      if (thermalCurves.has(temperature)) return thermalCurves.get(temperature);
      const sample = (a, b, n) => sampled(a, b, n, q => [q, response(q, temperature, mu)]);
      const result = temperature === 0 ? [sample(0, 1.998, 270), sample(2.002, 4, 270)]
        : [sample(0, 4, 260)];
      thermalCurves.set(temperature, result);
      return result;
    }

    function drawResponse(mu, selection) {
      const { q, temperature } = state;
      const { width, height } = dimensions(responseSvg, 151, 237, 0.255, 43);
      const ceiling = Number.isFinite(selection) && selection > 2.5 ? Math.ceil(selection * 2) / 2 : 2.5;
      const plot = frame(Math.max(29, width * .078), width - Math.max(19, width * .04), 22, height - 45, 0, 4, ceiling);
      const ticks = Array.from({ length: 2 * ceiling + 1 }, (_, i) => i / 2);
      let chart = plotAxes(plot, [0, 1, 2, 3, 4], ticks, 'q/k_{\\mathrm F}');
      chart += math(plot.left - 11, 9, 'R', { size: 15, width: 24, color: 'var(--cdw-ink)' });
      chart += line(plot.x(2), plot.top, plot.x(2), plot.bottom, 'cdw-chart-fermi');
      const peaks = [];
      for (const points of responseCurve(temperature, mu)) {
        const visible = points.filter((point, index) => point[1] <= ceiling ||
          points[index + 1]?.[1] < ceiling || points[index - 1]?.[1] < ceiling)
          .map(point => [...point]);
        if (temperature === 0 && visible.length > 1) {
          const leftOfPeak = visible[0][0] < 2;
          const endpoint = leftOfPeak ? visible.at(-1) : visible[0];
          if (endpoint[1] > ceiling) {
            const adjacent = leftOfPeak ? visible.at(-2) : visible[1];
            let outside = adjacent[0];
            let inside = endpoint[0];
            for (let i = 0; i < 20; i += 1) {
              const middle = (inside + outside) / 2;
              if (response(middle, 0) > ceiling) inside = middle;
              else outside = middle;
            }
            endpoint[0] = (inside + outside) / 2;
            peaks.push(endpoint[0]);
          }
        }
        chart += series(visible.map(([x, y]) => [plot.x(x), plot.y(Math.min(y, ceiling))]), 'cdw-chart-response-line');
      }
      const x = plot.x(q);
      const y = plot.y(Math.min(selection, ceiling));
      chart += line(x, y, x, plot.bottom, 'cdw-chart-response-highlight');
      if (Number.isFinite(selection)) {
        chart += line(plot.left, y, x, y, 'cdw-chart-response-highlight');
        chart += circle(x, y, 7, 'cdw-chart-response-point');
      }
      chart += chartCallout(plot, x, y, ['q=' + fixed(q) + '\\,k_{\\mathrm F}',
        'R=' + (Number.isFinite(selection) ? fixed(selection, 3) : '\\infty')], 'var(--cdw-brown)');
      if (temperature === 0) {
        const color = 'var(--cdw-ink)';
        if (peaks.length === 2 && plot.x(peaks[1]) - plot.x(peaks[0]) < 6) {
          const center = plot.x(2);
          chart += arrow(center, plot.top + 10, center, plot.top - 5,
            { color, width: 2.4, head: 10, half: 4.5 });
        } else {
          for (const peak of peaks) chart += upwardArrow(plot.x(peak), plot.top - 2, color, 3.2);
        }
        chart += math(plot.x(2), plot.top - 13, '\\infty', { size: 20, width: 30, color });
        const peakX = plot.x(2);
        if (plot.right - peakX >= (japanese ? 158 : 193)) {
          const y = plot.top + 13;
          chart += line(peakX + 13, y, peakX + 30, y, 'cdw-chart-axis');
          chart += math(peakX + 35, y, 'q=2k_{\\mathrm F}', { anchor: 'start', size: 14, width: 64, color });
          chart += label(peakX + 97, y + 4, japanese ? 'で対数発散' : 'Log divergence', 'cdw-chart-subhead', 'start');
        }
      }
      responseSvg.innerHTML = chart;
    }

    function drawTotal(mu) {
      const { q, temperature } = state;
      const selection = response(q, temperature, mu);
      drawResponse(mu, selection);
      responseOutputs.response.value = fixed(selection, 3);
      let note;
      if (temperature > 0) {
        note = japanese ? '温度を上げると占有率がなだらかに変わり、応答のピークが丸まる。'
          : 'At finite temperature, the occupations change smoothly and the response peak is rounded.';
      } else {
        note = japanese ? '発散は絶対零度の無限に長い一次元系を、線形応答で扱ったときに現れる。'
          : 'The divergence occurs in linear response for an infinite one-dimensional system at absolute zero.';
      }
      responseNote.textContent = note;
    }

    let queued = false;
    function render() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        const { q, k, temperature, mode } = state;
        const mu = temperature === 0 ? 1 : chemicalPotential(temperature);
        const selectedWeight = weight(k, q, temperature, mu);
        pairOutputs.k.value = fixed(k);
        for (const button of controls.qPresets) {
          button.setAttribute('aria-pressed', String(+button.dataset.cdw4Q === q));
        }
        for (const button of controls.temperatures) {
          button.setAttribute('aria-pressed', String(+button.dataset.cdw4T === temperature));
        }
        if (binaryKey) binaryKey.hidden = temperature > 0;
        if (fractionalKey) fractionalKey.hidden = temperature === 0;
        drawWeights(mu, selectedWeight);
        if (mode === 'pair') drawPair(mu, selectedWeight);
        else drawTotal(mu);
      });
    }

    function selectMode(mode) {
      state.mode = mode;
      for (const tab of tabs) {
        const selected = tab.dataset.cdwTab === mode;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      }
      for (const panel of tabPanels) panel.hidden = panel.dataset.cdwTabPanel !== mode;
      for (const item of conditional) item.hidden = item.dataset.cdwModeOnly !== mode;
      render();
    }

    function matchHash() {
      const id = location.hash.slice(1);
      const panel = tabPanels.find(item => item.id === id);
      if (!panel) return false;
      const wasHidden = panel.hidden;
      selectMode(panel.dataset.cdwTabPanel);
      if (wasHidden) requestAnimationFrame(() => panel.scrollIntoView({ block: 'start' }));
      return true;
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectMode(tab.dataset.cdwTab));
      tab.addEventListener('keydown', event => {
        const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        const target = tabs[(next + tabs.length) % tabs.length];
        selectMode(target.dataset.cdwTab);
        target.focus();
      });
    });
    window.addEventListener('hashchange', matchHash);
    controls.k.addEventListener('input', () => { state.k = Number(controls.k.value); render(); });
    for (const button of controls.qPresets) {
      button.addEventListener('click', () => { state.q = Number(button.dataset.cdw4Q); render(); });
    }
    for (const button of controls.temperatures) {
      button.addEventListener('click', () => { state.temperature = Number(button.dataset.cdw4T); render(); });
    }
    const widths = new WeakMap();
    const observer = new ResizeObserver(entries => {
      for (const entry of entries) {
        const width = Math.round(entry.contentRect.width);
        if (width > 0 && widths.get(entry.target) !== width) {
          widths.set(entry.target, width);
          render();
        }
      }
    });
    for (const svg of [weightSvg, pairSvg, responseSvg]) observer.observe(svg);
    if (!matchHash()) selectMode('pair');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();

(() => {
  'use strict';

  const slice = document.getElementById('cdw02-fermi-section');
  const response = document.getElementById('cdw02-dimensional-response');
  if (!slice && !response) return;
  const { math, arrow } = window.CdwReference;
  const ink = 'var(--cdw-ink)';
  const brown = 'var(--cdw-brown)';
  const teal = 'var(--cdw-teal)';
  const red = 'var(--cdw-red)';
  const axis = 'var(--cdw-axis, #939a90)';

  const rounded = x => Number(x.toFixed(3));
  const minus = x => String(x).replace('-', '−');
  const points = (lo, hi, steps) => Array.from({ length: steps + 1 }, (_, i) => lo + (hi - lo) * i / steps);
  const element = (name, attrs, children = '') => '<' + name +
    Object.entries(attrs).map(([key, value]) => ' ' + key + '="' + value + '"').join('') +
    '>' + children + '</' + name + '>';
  const line = (x1, y1, x2, y2, css) => element('path', {
    class: css, d: 'M' + rounded(x1) + ' ' + rounded(y1) + ' L' + rounded(x2) + ' ' + rounded(y2)
  });
  const label = (x, y, value, css = '', align = 'middle') => element('text', {
    x: rounded(x), y: rounded(y), class: css, 'text-anchor': align
  }, value);
  const dot = (x, y, size, css) => element('circle', { class: css, cx: rounded(x), cy: rounded(y), r: size });
  const plotPath = (xs, f, px, py, css) => element('path', {
    class: css, d: xs.map((x, i) => (i === 0 ? 'M' : 'L') + rounded(px(x)) + ' ' + rounded(py(f(x)))).join(' ')
  });
  const kF = 'k_{\\mathrm F}';
  const tone = d => 'cdw56-d' + d;
  const colors = [red, teal, ink];

  function inline(node, tex) {
    window.katex?.render(tex, node, { throwOnError: false });
  }

  function formatInlineMath(root) {
    for (const node of root.querySelectorAll('[data-cdw56-tex]:not([data-cdw56-rendered])')) {
      inline(node, node.dataset.cdw56Tex);
      node.dataset.cdw56Rendered = '';
    }
  }

  function paint(input) {
    const ratio = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min));
    const progress = 100 * ratio + '%';
    const wrapper = input.closest('.cdw56-range');
    wrapper.style.setProperty('--cdw56-progress', progress);
    input.style.setProperty('--cdw-progress', progress);
    const dots = [...wrapper.querySelectorAll('.cdw56-ruler > i')];
    dots.forEach((dot, i) => dot.classList.toggle('cdw56-done', i / (dots.length - 1) <= ratio));
  }

  function horizontalAxis(y) {
    return arrow(7, y, 173, y, { color: axis, width: 1.05, head: 6.2, half: 2.7 }) +
      math(165, y - 12, 'u', { size: 14 });
  }

  function region(u, d) {
    const center = 92;
    const cy = 73;
    const radius = 61;
    const span = Math.sqrt(Math.max(0, 1 - u * u));
    const x = center + radius * u;
    const tip = cy - radius * span;
    const bottom = cy + radius * span;
    if (d === 1) {
      return horizontalAxis(cy) +
        line(center - radius, cy, center + radius, cy, 'cdw56-interval') +
        [center - radius, center, center + radius].map((tick, i) =>
          line(tick, cy - 5.5, tick, cy + 5.5, 'cdw56-axis cdw56-interval-tick') +
          (i === 1 ? label(tick, cy + 27, '0', 'cdw56-svg-tick') :
            math(tick, cy + 25, (i === 0 ? '-' : '') + kF, { size: 13.5 }))).join('') +
        arrow(62, 32, 122, 32, { color: brown, width: 1.7, head: 8, half: 3.45 }) +
        math(92, 19, 'q', { size: 15, color: brown }) +
        line(x, cy - 23, x, cy, 'cdw56-guide cdw56-red-line') +
        math(x, cy - 30, 'u', { size: 13.5, color: red }) +
        dot(x, cy, 6.9, 'cdw56-red-dot');
    }
    const boundary = dot(center, cy, radius, d === 2 ? 'cdw56-disk' : 'cdw56-ball');
    if (d === 2) {
      return boundary + horizontalAxis(cy) +
        arrow(center, cy + radius + 3, center, cy - radius - 7, { color: axis, width: 1.03, head: 5.2, half: 2.6 }) +
        math(center - 45, 18, 'k_\\perp', { size: 14 }) +
        dot(center, cy, 1.8, 'cdw56-neutral-dot') +
        line(x, tip, x, bottom, 'cdw56-cross-section') +
        dot(x, cy, 4, 'cdw56-red-dot');
    }
    // Project the slice along the same oblique view used for the sphere so the disk stays on its silhouette.
    const obliquity = .42;
    const projectedX = center + radius * u * Math.sqrt(1 - obliquity ** 2);
    return '<defs><radialGradient id="cdw56-sphere-shading" cx="28%" cy="23%" r="88%"><stop offset="0" class="cdw56-sphere-light"/><stop offset="1" class="cdw56-sphere-shade"/></radialGradient></defs>' +
      boundary +
      '<path class="cdw56-orbit cdw56-guide" d="M31 73 A61 17 0 0 1 153 73 M92 12 A26 61 0 0 0 92 134"/>' +
      '<path class="cdw56-orbit" d="M31 73 A61 17 0 0 0 153 73"/>' +
      horizontalAxis(cy) + dot(center, cy, 1.8, 'cdw56-neutral-dot') +
      (span > 0 ? element('ellipse', { class: 'cdw56-slice-disk', cx: rounded(projectedX), cy,
        rx: rounded(radius * obliquity * span), ry: rounded(radius * span) }) : '') +
      dot(projectedX, cy, 4, 'cdw56-red-dot');
  }

  const modes = {
    area: {
      ja: ['変わらない', '約0.71倍ずつ', '0.5倍ずつ'],
      en: ['Unchanged', '×0.71 each step', '×0.5 each step']
    },
    section: {
      ja: ['端まで一定', '端で線分が縮む', '面積はさらに小さく'],
      en: ['Constant to the edge', 'The segment shrinks', 'The area drops faster'],
      noteJa: '断面の大きさを中央の値で割ると、端でどれだけ減るかが見える。',
      noteEn: 'Divide each cross section by its value at the center to compare how it shrinks near the edge.'
    },
    weight: {
      ja: ['1/r に比例', '1/√r に比例', '一定値に近づく'],
      en: ['Proportional to 1/r', 'Proportional to 1/√r', 'Approaches a constant'],
      noteJa: '<i>q</i> = 2<i>k</i><sub>F</sub> では、断面の大きさ <i>S</i><sub><i>d</i></sub> を右端からの距離 <i>r</i> で割った値が寄与を決める。図では中央の値を 1 とする。',
      noteEn: 'At <i>q</i> = 2<i>k</i><sub>F</sub> the contribution is set by the cross section <i>S</i><sub><i>d</i></sub> divided by the distance <i>r</i> from the right edge. The value at the center is set to 1.'
    }
  };

  function bandAreas(d) {
    const base = 84;
    const y = area => base - 68 * area;
    const ratio = 2 ** (-(d - 1) / 2);
    return line(17, base, 165, base, 'cdw56-axis') +
      ['r', 'r/2', 'r/4', 'r/8'].map((position, i) => {
        const x = 38 + 35.5 * i;
        const top = y(ratio ** i);
        return element('rect', {
          class: 'cdw56-bar ' + tone(d), x: x - 11.4, y: rounded(top), width: 22.8, height: rounded(base - top), rx: 1.25
        }) + math(x, 101, position, { size: 13.5 });
      }).join('');
  }

  function comparison(d, mode, u) {
    const normalized = x => (1 - x * x) ** ((d - 1) / 2);
    const weighted = x => {
      if (d === 1) return 1 / (1 - x);
      if (d === 2) return Math.sqrt((1 + x) / (1 - x));
      return 1 + x;
    };
    const isSize = mode === 'section';
    const lo = isSize ? -1 : 0;
    const ceiling = isSize ? 1 : 4;
    const fn = isSize ? normalized : weighted;
    const hi = !isSize && d < 3 ? (d === 1 ? .75 : 15 / 17) : 1;
    const px = x => 22 + 141 * (x - lo) / (1 - lo);
    const py = y => 82 - 65 * y / ceiling;
    return line(22, 82, 163, 82, 'cdw56-axis') +
      line(22, 82, 22, 17, 'cdw56-axis') +
      label(17, 20, ceiling, 'cdw56-svg-tick', 'end') +
      plotPath(points(lo, hi, 100), fn, px, py, 'cdw56-curve ' + tone(d)) +
      (hi < 1 ? arrow(px(hi - .026), py(fn(hi - .026)), px(hi) + 1, 13,
        { color: colors[d - 1], width: 2.2, head: 6.8, half: 3 }) : '') +
      (u >= lo && u <= hi ? line(px(u), 82, px(u), py(fn(u)), 'cdw56-guide') +
        dot(px(u), py(fn(u)), 3.8, 'cdw56-red-dot') : '') +
      label(22, 102, minus(lo), 'cdw56-svg-tick') +
      label(163, 102, '1', 'cdw56-svg-tick') +
      math(91, 100, 'u/' + kF, { size: 12 });
  }

  function installSlice() {
    const slider = slice.querySelector('#cdw-fermi-section-u');
    const buttons = [...slice.querySelectorAll('[data-p56-mode]')];
    const regionPlots = [...slice.querySelectorAll('[data-p56-region]')];
    const analysisPlots = [...slice.querySelectorAll('[data-p56-analysis]')];
    const headings = [...slice.querySelectorAll('[data-p56-analysis-title]')];
    const caption = slice.querySelector('[data-p56-caption]');
    const areaCaption = slice.querySelector('[data-p56-area-caption]').innerHTML;
    const detail = slice.querySelector('[data-p56-detail]');
    const value = slice.querySelector('[data-p56-u]');
    const length = slice.querySelector('[data-p56-length]');
    const area = slice.querySelector('[data-p56-area]');
    let mode = buttons.find(button => button.getAttribute('aria-pressed') === 'true')?.dataset.p56Mode ?? 'section';

    function update() {
      const lang = document.documentElement.dataset.lang || document.documentElement.lang;
      const useJa = lang.startsWith('ja');
      const copy = modes[mode];
      const labels = useJa ? copy.ja : copy.en;
      const u = Number(slider.value);
      const square = Math.max(0, 1 - u * u);
      value.value = minus(u.toFixed(2));
      length.textContent = (2 * Math.sqrt(square)).toFixed(2);
      area.textContent = square === 0 ? '0' : square.toFixed(2) + 'π';
      if (square > 0) inline(area, square.toFixed(2) + '\\pi');
      regionPlots.forEach((plot, i) => { plot.innerHTML = region(u, i + 1); });
      analysisPlots.forEach((plot, i) => {
        plot.innerHTML = mode === 'area' ? bandAreas(i + 1) : comparison(i + 1, mode, u);
        plot.setAttribute('aria-label', labels[i]);
        headings[i].textContent = labels[i];
      });
      caption.innerHTML = mode === 'area' ? areaCaption : (useJa ? copy.noteJa : copy.noteEn);
      formatInlineMath(caption);
      detail.hidden = mode !== 'area';
      buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.p56Mode === mode)));
      paint(slider);
    }

    slider.addEventListener('input', update);
    for (const button of buttons) {
      button.addEventListener('click', () => {
        mode = button.dataset.p56Mode;
        update();
      });
    }
    update();
  }

  function normalizedResponse(q) {
    if (q === 0) return [1, 1, 1];
    if (q === 2) return [Infinity, 1, .5];
    const logarithm = Math.log1p((q < 2 ? 2 * q : 4) / Math.abs(2 - q));
    const r1 = logarithm / q;
    const ratio = (2 / q) ** 2;
    const r2 = q < 2 ? 1 : ratio / (1 + Math.sqrt(1 - ratio));
    return [r1, r2, .5 + (4 - q * q) * r1 / 8];
  }

  function ceilingIntersection(a, b) {
    for (let i = 0; i < 40; i++) {
      const midpoint = (a + b) / 2;
      if (normalizedResponse(midpoint)[0] > 2) b = midpoint;
      else a = midpoint;
    }
    return a;
  }

  function installResponse() {
    const plot = response.querySelector('[data-p56-response]');
    const slider = response.querySelector('#cdw-response-q');
    const readouts = [...response.querySelectorAll('[data-p56-reading]')];
    const selectedQ = response.querySelector('[data-p56-q]');
    const wavelength = response.querySelector('[data-p56-lambda]');
    const equals = response.querySelector('[data-p56-lambda-sign]');
    const tickLabels = [...slider.closest('.cdw56-range').querySelectorAll('.cdw56-ticks span')];

    const px = q => 48 + 520 * q / 4;
    const py = r => 287 - 254 * r / 2;
    const yTicks = [0, .5, 1, 1.5, 2];
    const xTicks = [0, 1, 2, 3, 4];
    const finite = [...new Set([
      ...points(0, 4, 320),
      ...points(0, .35, 45).flatMap(offset => [2 - offset ** 2, 2 + offset ** 2])
    ])].sort((a, b) => a - b);
    const leftLimit = ceilingIntersection(0, 2);
    const rightLimit = ceilingIntersection(4, 2);
    const r1 = q => normalizedResponse(q)[0];
    function tangentArrow(q, side) {
      const previous = q + side * .022;
      const tipY = py(2);
      const dx = px(q) - px(previous);
      const dy = tipY - py(r1(previous));
      const length = Math.hypot(dx, dy);
      return arrow(px(previous), py(r1(previous)), px(q) + 5 * dx / length, tipY + 5 * dy / length,
        { color: red, width: 3, head: 8, half: 3.35 });
    }
    const chart =
      yTicks.map(t => line(px(0), py(t), px(4), py(t), 'cdw56-gridline') +
        label(px(0) - 10, py(t) + 4.5, t, 'cdw56-svg-tick', 'end')).join('') +
      xTicks.map(t => line(px(t), py(0), px(t), py(2), 'cdw56-gridline')).join('') +
      line(px(0), py(0), px(4), py(0), 'cdw56-axis') +
      line(px(0), py(0), px(0), py(2), 'cdw56-axis') +
      math(5, 15, 'R_d', { size: 19, anchor: 'start' }) +
      line(px(2), py(0), px(2), py(2), 'cdw56-reference') +
      plotPath(points(0, leftLimit, 185), r1, px, py, 'cdw56-curve cdw56-d1') +
      plotPath(points(rightLimit, 4, 185), r1, px, py, 'cdw56-curve cdw56-d1') +
      plotPath(finite, q => normalizedResponse(q)[1], px, py, 'cdw56-curve cdw56-d2') +
      plotPath(finite, q => normalizedResponse(q)[2], px, py, 'cdw56-curve cdw56-d3') +
      tangentArrow(leftLimit, -1) +
      tangentArrow(rightLimit, 1) +
      math(px(2), 16, '\\infty', { size: 24, color: red }) +
      math(px(2) + 18, py(1) - 13, '1', { size: 16, color: teal, anchor: 'start' }) +
      math(px(2) - 17, py(.5) + 18, '1/2', { size: 16, anchor: 'end' });

    function shape(d, x, y) {
      const css = 'cdw56-marker ' + tone(d);
      if (d === 1) return dot(x, y, 5.7, css);
      if (d === 2) return element('rect', { class: css, x: rounded(x - 5.7), y: rounded(y - 5.7), width: 11.4, height: 11.4, rx: 1 });
      return element('path', { class: css, d: 'M' + rounded(x) + ' ' + rounded(y - 6.8) + ' l6.8 6.8 -6.8 6.8 -6.8 -6.8 Z' });
    }

    function update() {
      const q = Number(slider.value);
      const x = px(q);
      const result = normalizedResponse(q);
      let marker = q === 2 ? '' : line(x, py(0), x, py(2), 'cdw56-current');
      for (const d of [1, 2, 3]) {
        const r = result[d - 1];
        if (r <= 2) marker += shape(d, x, py(r));
        else if (Number.isFinite(r)) marker += arrow(x, py(2) + 15, x, py(2) - 7,
          { color: brown, width: 2, head: 7, half: 3.15 });
        readouts[d - 1].value = r === Infinity ? '∞' : (q === 2 && d === 3 ? '1/2' : String(Number(r.toFixed(3))));
        if (r === Infinity) inline(readouts[d - 1], '\\infty');
        if (q === 2 && d === 3) inline(readouts[d - 1], '1/2');
      }
      plot.innerHTML = chart + marker;
      selectedQ.value = String(q);
      const coefficient = q === 0 ? Infinity : 2 / q;
      const factor = q === 0 ? '' : String(Number(coefficient.toFixed(2)));
      equals.textContent = q === 0 ? ' → ' :
        Math.abs(Number(factor) - coefficient) < 1e-10 ? ' = ' : ' ≈ ';
      wavelength.innerHTML = q === 0 ? '∞' : (factor === '1' ? '' : factor) + 'π/<i>k</i><sub>F</sub>';
      inline(wavelength, q === 0 ? '\\infty' : (factor === '1' ? '' : factor) + '\\pi/' + kF);
      tickLabels.forEach((tick, i) => tick.classList.toggle('cdw56-selected', q === i));
      paint(slider);
    }
    slider.addEventListener('input', update);
    update();
  }

  if (slice) installSlice();
  if (response) installResponse();
  if (slice) formatInlineMath(slice);
  if (response) formatInlineMath(response);
})();
