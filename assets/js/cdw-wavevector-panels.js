(() => {
  'use strict';
  function pageLanguage() {
    return document.documentElement.getAttribute('data-page-lang') ||
      document.documentElement.getAttribute('data-lang') || 'en';
  }
  function localized(en, ja) {
    return pageLanguage() === 'ja' ? ja : en;
  }
  function localizeStaticAria() {
    for (const node of document.querySelectorAll('[data-cdw-i18n-aria-en]')) {
      node.setAttribute('aria-label', node.getAttribute('data-cdw-i18n-aria-' + (pageLanguage() === 'ja' ? 'ja' : 'en')));
    }
  }
  localizeStaticAria();
  const source = window.CdwWavevectorData;
  const mix = document.getElementById('cdw02-mixed-states');
  const panel = document.getElementById('cdw02-lindhard');
  const dimensional = document.getElementById('cdw02-dimensional-response');
  if (!source || !panel) return;
  const k0 = -0.95;
  const svgNS = 'http://www.w3.org/2000/svg';
  const twoPi = 2 * Math.PI;
  let temperature = 0;

  function occupation(energy, t) {
    if (t === 0) return energy === 1 ? 0.5 : Number(energy < 1);
    const z = (energy - source.curves[t].mu) / t;
    const tail = Math.exp(-Math.abs(z));
    return (z > 0 ? tail : 1) / (1 + tail);
  }

  function response(q,t) {
    if (t === 0) {
      if (q === 0) return 1;
      return q === 2 ? Infinity : Math.log((q+2)/Math.abs(q-2))/q;
    }
    // All slider values are present exactly; bisection also supports off-grid interpolation.
    const xs = source.qs;
    const ys = source.curves[t].values;
    let left = 0, right = xs.length-1;
    while (right-left > 1) {
      const mid = (left+right) >> 1;
      if (xs[mid] <= q) left = mid;
      else right = mid;
    }
    return ys[left] + (ys[right]-ys[left]) * ((q-xs[left])/(xs[right]-xs[left]));
  }

  function mixing(nu, phase) {
    const potential = 2*nu*Math.cos(phase);
    return {potential, density: 1-4*nu*Math.cos(phase)};
  }

  function fmt(n, places=3) {
    if (n === Infinity) return '\\infty';
    if (n !== 0 && Math.abs(n) < 0.5 * 10**(-places)) {
      const [mantissa, exponent] = n.toExponential(2).split('e');
      return mantissa + '\\times10^{' + Number(exponent) + '}';
    }
    return n.toFixed(places);
  }

  // Use the article's renderer for complete axis labels, ticks and values.
  const rendered = new Map();
  function math(node, tex) {
    if (window.katex) {
      if (!rendered.has(tex)) rendered.set(tex, window.katex.renderToString(tex));
      node.innerHTML = rendered.get(tex);
    } else {
      node.textContent = '$' + tex + '$';
    }
  }
  function el(tag, attrs, parent) {
    const element = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    return parent.appendChild(element);
  }
  function grid(low, high, intervals) {
    return Array.from({length:intervals+1}, (_,i)=>i===intervals ? high : low+(high-low)*i/intervals);
  }
  const charts = new Map([...document.querySelectorAll('[data-chart]')].map(node=>[node.dataset.chart,node]));
  function chart(name, xlim, ylim, height, xticks, yticks, layout = {}) {
    const host = charts.get(name);
    host.classList.add('learn-panel-plot','learn-panel-unframed');
    host.replaceChildren();
    const width = Math.max(120,host.clientWidth);
    const styles = getComputedStyle(host);
    const left = parseFloat(styles.getPropertyValue('--cw-plot-left')) || 66;
    const right = width - (parseFloat(styles.getPropertyValue('--cw-plot-right')) || 24);
    const top = layout.top ?? 17, bottom = height - (layout.bottom ?? 25);
    const X = x => left + (x-xlim[0])/(xlim[1]-xlim[0])*(right-left);
    const Y = y => bottom - (y-ylim[0])/(ylim[1]-ylim[0])*(bottom-top);
    const svg = el('svg',{class:'learn-panel-plot learn-panel-unframed',viewBox:'0 0 '+width+' '+height, 'aria-hidden':'true'},host);
    const clipId = 'cw-clip-'+name;
    const clip = el('clipPath',{id:clipId},el('defs',{},svg));
    el('rect',{x:left,y:top,width:right-left,height:bottom-top},clip);
    const traces = el('g',{'clip-path':'url(#'+clipId+')'},svg);
    function label(x,y,value,cls='') {
      const span=document.createElement('span');
      span.className='cw-tick '+cls;
      span.setAttribute('aria-hidden','true');
      span.style.left=100*x/width+'%';
      span.style.top=100*y/height+'%';
      if (typeof value === 'number') span.textContent=String(value).replace('-', '−');
      else math(span,value);
      return host.appendChild(span);
    }
    function line(x1,y1,x2,y2,cls='learn-panel-grid') {
      el('line',{x1:X(x1),y1:Y(y1),x2:X(x2),y2:Y(y2),class:cls},traces);
    }
    const compact=layout.compact===true;
    const tickClass=compact?'learn-panel-figure-tick':'learn-panel-tick';
    if (host.dataset.yAxis) {
      const axis = label(12,(top+bottom)/2,host.dataset.yAxis,compact?'cw-y-axis learn-panel-axis-title':'cw-y-axis');
      if (host.hasAttribute('aria-describedby')) axis.id = 'cw-y-axis-' + name;
    }
    for (const tick of xticks) {
      const [x,value]=Array.isArray(tick) ? tick : [tick,tick];
      line(x,ylim[0],x,ylim[1]);
      if (compact) el('line',{x1:X(x),x2:X(x),y1:bottom,y2:bottom+3,class:'learn-panel-axis'},svg);
      if (layout.tickLabels !== false) label(X(x),bottom+14,value,tickClass);
    }
    for (const y of yticks) {
      line(xlim[0],y,xlim[1],y);
      if (compact) el('line',{x1:left-3,x2:left,y1:Y(y),y2:Y(y),class:'learn-panel-axis'},svg);
      label(left-(compact?6:4),Y(y),Number(y.toPrecision(4)),tickClass+' cw-y-tick');
    }
    el('rect',{x:left,y:top,width:right-left,height:bottom-top,class:'learn-panel-axis'},svg);
    function path(points,cls='cw-line') {
      const d=points.map(([x,y],i)=>(i?'L':'M')+X(x).toFixed(2)+' '+Y(y).toFixed(2)).join(' ');
      el('path',{d,class:cls},traces);
    }
    function sample(xs,fn,cls) { path(xs.map(x=>[x,fn(x)]),cls); }
    function marker(x,y) {
      el('circle',{cx:X(x),cy:Y(y),r:6,class:'cw-point cw-selected'},svg);
    }
    function up(x,cls='cw-line',side=0) {
      const cx=X(x);
      // A one-sided arrowhead keeps adjacent divergent branches distinct on small screens.
      const d=side ? 'M'+(cx+side*4)+' '+(top+6)+'L'+cx+' '+top+'v11' :
        'M'+(cx-3)+' '+(top+5)+'l3 -5l3 5M'+cx+' '+top+'v11';
      el('path',{d,class:cls},svg);
    }
    function statePoint(k,y,f) {
      const point = el('circle',{cx:X(k),cy:Y(y),r:4.7,class:'cw-state-point'},svg);
      point.style.setProperty('--cw-occupation', (100*f)+'%');
    }
    function stateGuide(k,y,edge) {
      const guide=el('line',{x1:X(k),x2:X(k),y1:Y(y),y2:edge==='bottom'?height:0,class:'cw-state-guide'},svg);
      svg.insertBefore(guide,traces);
    }
    function spanArrow(x1,x2,y,tex) {
      const a=X(x1), b=X(x2), h=Y(y);
      const d='M'+a+' '+h+'H'+b+'m-4 -3l4 3l-4 3M'+a+' '+h+'l4 -3m-4 3l4 3';
      el('path',{d,class:'cw-q-arrow',fill:'none'},svg);
      label((a+b)/2,Math.max(10,h-11),tex,'cw-arrow-label learn-panel-figure-tick');
    }
    return {line,path,sample,marker,statePoint,stateGuide,up,spanArrow,label,X,Y};
  }

  const strength=mix ? mix.querySelector('input') : null;
  const wave=panel.querySelector('#pair-q');
  const temperatureButtons=[...panel.querySelectorAll('[data-t]')];
  const waveButtons=[...panel.querySelectorAll('[data-q]')];
  function drawMix() {
    const nu=Number(strength.value);
    math(mix.querySelector('output'),fmt(nu));
    for (const td of mix.querySelectorAll('[data-side]')) math(td,nu===0?'0':fmt(-nu));
    const ticks=[0,[twoPi,'2\\pi/q_0'],[2*twoPi,'4\\pi/q_0']];
    for (const [name,min,max,baseline] of [['potential',-.1,.1,0],['density',.8,1.2,1]]) {
      const plot=chart(name,[0,2*twoPi],[min,max],162,ticks,[min,baseline,max]);
      plot.line(0,baseline,2*twoPi,baseline,'cw-reference');
      plot.sample(grid(0,2*twoPi,180),x=>mixing(nu,x)[name]);
    }
  }

  function drawPair(q,t) {
    const domain = [-2.2,2.2];
    const ticks = [[-1,'-k_{\\mathrm F}'],0,[1,'+k_{\\mathrm F}']];
    const width = charts.get('band').clientWidth;
    const bandHeight = Math.round(Math.max(112,Math.min(210,width*.42)));
    const occHeight = Math.round(Math.max(75,Math.min(115,width*.22)));
    const band = chart('band',domain,[0,5.35],bandHeight,ticks,[0,2,4],{top:12,bottom:5,compact:true,tickLabels:false});
    const occ = chart('occupation',domain,[-.08,1.1],occHeight,ticks,[0,1],{top:6,bottom:25,compact:true});
    const xs = grid(...domain,880);
    const partner = k0+q;
    const arrowHeight = Math.max(2.75,partner*partner+.52);
    const pairPlots = charts.get('band').closest('.cw-pair-plots');
    pairPlots.style.setProperty('--cw-guide-a',100*band.X(k0)/width+'%');
    pairPlots.style.setProperty('--cw-guide-b',100*band.X(partner)/width+'%');
    for (const k of [k0,partner]) {
      const f = occupation(k*k,t);
      band.stateGuide(k,arrowHeight,'bottom');
      occ.stateGuide(k,f,'top');
    }
    band.sample(xs,k=>k*k,'cw-line cw-energy-trace');
    if (t===0) occ.path([[domain[0],0],[-1,0],[-1,1],[1,1],[1,0],[domain[1],0]],'cw-line cw-occupation-trace');
    else occ.sample(xs,k=>occupation(k*k,t),'cw-line cw-occupation-trace');
    for (const k of [k0,partner]) {
      const f = occupation(k*k,t);
      band.statePoint(k,k*k,f);
      occ.statePoint(k,f,f);
    }
    band.label(band.X(k0)-14,band.Y(k0*k0)+2,'k','cw-state-label learn-panel-figure-label');
    const pointX = band.X(partner), pointY = band.Y(partner*partner);
    // On the rising branch, put the right-hand label below the curve, above the axis.
    const lowerY = Math.min(pointY+3,band.Y(0)-13);
    const clearEnergy = (band.Y(0)-lowerY+13)/(band.Y(0)-band.Y(1));
    const rightX = Math.max(pointX+27,band.X(Math.sqrt(clearEnergy))+20);
    const frameRight = band.X(domain[1]);
    let labelX = Math.min(rightX,frameRight-18), labelY = lowerY;
    if (partner<.35) {
      labelX = pointX+9;
      labelY = pointY-30;
    } else if (frameRight-pointX<39) {
      labelX = pointX-28;
      labelY = pointY+1;
    }
    band.label(labelX,labelY,'k+q','cw-state-label learn-panel-figure-label');
    band.spanArrow(k0,partner,arrowHeight,'q');
    charts.get('band').setAttribute('aria-label',localized('The electron wave numbers are '+k0+' and '+partner.toFixed(2)+', in units of the Fermi wave number.','電子の波数は '+k0+' と '+partner.toFixed(2)+'。フェルミ波数を単位とする。'));
    charts.get('occupation').setAttribute('aria-label',localized('The occupations of the two states are '+occupation(k0*k0,t).toFixed(3)+' and '+occupation(partner*partner,t).toFixed(3)+'.','二状態の占有率は '+occupation(k0*k0,t).toFixed(3)+' と '+occupation(partner*partner,t).toFixed(3)+'。'));
  }

  // Find the two intersections with the viewport, without assigning a finite value to the pole.
  function drawColdResponse(plot, cls, domain = [.5, 3], ceiling = 3.4, samples = source.qs) {
    for (const end of domain) {
      let outside=2, inside=end;
      for(let i=0;i<50;i++) {
        const mid=(outside+inside)/2;
        if(response(mid,0)>ceiling) outside=mid;
        else inside=mid;
      }
      const points=samples.filter(q=>end<2 ? q<inside : q>inside);
      if(end<2) points.push(inside);
      else points.unshift(inside);
      plot.sample(points,q=>response(q,0),cls);
      plot.up(inside,cls,end<2?-1:1);
    }
  }
  function drawResponse(q,t) {
    const ceiling = 3.4;
    const host = charts.get('response');
    const styles = getComputedStyle(host);
    const plotWidth = host.clientWidth-parseFloat(styles.getPropertyValue('--cw-plot-left'))-parseFloat(styles.getPropertyValue('--cw-plot-right'));
    const height = Math.round(Math.max(146,plotWidth*.5))+26;
    const plot = chart('response',[1,3],[0,ceiling],height,[1,2,3],[0,1,2,3],{top:22,bottom:5,compact:true,tickLabels:false});
    const r = response(q,t);
    plot.line(2,0,2,ceiling,'cw-reference');
    plot.line(q,0,q,Math.min(r,ceiling),'cw-q-guide');
    const samples = source.qs.filter(x=>x>=1 && x<=3);
    if (t===0) {
      drawColdResponse(plot,'cw-line cw-response-trace',[1,3],ceiling,samples);
      plot.label(plot.X(2),9,'\\infty','cw-divergence learn-panel-figure-label');
    } else {
      plot.sample(samples,x=>response(x,t),'cw-line cw-response-trace');
    }
    if (Number.isFinite(r)) plot.marker(q,r);
  }

  function drawDimensionalResponse() {
    const ceiling = 2;
    const domain = [0, 4];
    // Include q = 2 kF in both finite curves, with extra samples at the 2D cusp.
    const samples = grid(...domain, 400);
    const nearCusp = grid(0, .1, 20).slice(1).map(distance => 2 + distance ** 2);
    const finiteSamples = [...new Set([...samples, ...nearCusp])].sort((left, right) => left - right);
    const plot = chart('dimensional-response', domain, [0, ceiling], 232, [0, 1, 2, 3, 4], [0, .5, 1, 1.5, 2]);
    plot.line(2, 0, 2, ceiling, 'cw-reference');
    plot.sample(finiteSamples, q => q <= 2 ? 1 : 1 - Math.sqrt(1 - (2 / q) ** 2), 'cw-line cw-line-2d');
    plot.sample(finiteSamples, q => {
      if (q === 2) return .5;
      // The 3D expression contains the 1D logarithm multiplied by a factor vanishing at q = 2 kF.
      return .5 + (4 - q ** 2) * response(q, 0) / 8;
    }, 'cw-line cw-line-3d');
    drawColdResponse(plot, 'cw-line', domain, ceiling, samples);
    plot.label(plot.X(2), 7, '\\infty', 'cw-divergence');
  }

  function drawAll() {
    const q=Number(wave.value);
    math(panel.querySelector('output[for="pair-q"]'),q.toFixed(2)+'\\,k_{\\mathrm F}');
    for(const button of waveButtons) button.setAttribute('aria-pressed',Number(button.dataset.q)===q);
    for(const button of temperatureButtons) button.setAttribute('aria-pressed',Number(button.dataset.t)===temperature);
    drawPair(q,temperature);
    drawResponse(q,temperature);
    wave.setAttribute('aria-valuetext',q.toFixed(2)+localized(' times the Fermi wave number',' フェルミ波数'));
  }
  function announceMix() {
    mix.querySelector('[role="status"]').textContent=localized('Potential strength ','ポテンシャルの強さ ')+Number(strength.value).toFixed(3);
  }
  function announceResponse() {
    const q=Number(wave.value), value=response(q,temperature);
    panel.querySelector('[role="status"]').textContent=localized('Wave number '+q.toFixed(2)+', temperature '+temperature+', total response ','波数 '+q.toFixed(2)+'、温度 '+temperature+'、全状態の応答 ')+(value===Infinity?localized('infinite','無限大'):value.toFixed(3));
  }
  if (strength) strength.addEventListener('input',drawMix);
  if (strength) strength.addEventListener('change',announceMix);
  wave.addEventListener('input',drawAll);
  wave.addEventListener('change',announceResponse);
  if (mix) mix.querySelector('[data-reset]').addEventListener('click',()=>{
    strength.value='0.025'; drawMix(); announceMix();
  });
  for(const button of waveButtons) button.addEventListener('click',()=>{
    wave.value=button.dataset.q; drawAll(); announceResponse();
  });
  for(const button of temperatureButtons) button.addEventListener('click',()=>{
    temperature=Number(button.dataset.t); drawAll(); announceResponse();
  });

  if (mix) drawMix(); drawAll();
  if (dimensional) drawDimensionalResponse();
  const widths=new WeakMap();
  const resize=new ResizeObserver(entries=>{
    for(const entry of entries) {
      const width=entry.contentRect.width;
      if(width===widths.get(entry.target)) continue;
      widths.set(entry.target,width);
      if(entry.target===mix) drawMix();
      else if (entry.target === dimensional) drawDimensionalResponse();
      else drawAll();
    }
  });
  if (mix) resize.observe(mix); resize.observe(panel);
  if (dimensional) resize.observe(dimensional);
  let activeLanguage = pageLanguage();
  new MutationObserver(() => {
    const language = pageLanguage();
    if (language === activeLanguage) return;
    activeLanguage = language;
    localizeStaticAria();
    if (mix) drawMix();
    drawAll();
    if (dimensional) drawDimensionalResponse();
    if (mix && mix.querySelector('[role="status"]').textContent) announceMix();
    if (panel.querySelector('[role="status"]').textContent) announceResponse();
  }).observe(document.documentElement, {attributes:true, attributeFilter:['data-page-lang','data-lang']});
})();
