/* Canvas counterpart of learn-panel.css scientific roles.
   Geometry stays with each figure; all type sizes/families come from formal tokens. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.LearnPanelCanvas = api;
  if (typeof document !== 'undefined') {
    function watchFigures() { document.querySelectorAll('svg[data-panel-scale]').forEach(api.scaleSvg); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',watchFigures,{once:true});
    else watchFigures();
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  var sizeTokens = { title: '--panel-title-size', label: '--panel-label-size', tick: '--panel-tick-size', symbol: '--panel-symbol-size' };
  function style(ctx) { return getComputedStyle(ctx.canvas.closest && ctx.canvas.closest('.learn-panel') || document.documentElement); }
  function size(ctx, sizeRole) {
    var css = style(ctx), value = css.getPropertyValue(sizeTokens[sizeRole || 'label']).trim();
    var amount = parseFloat(value);
    var cssPixels = value.endsWith('rem') ? amount * parseFloat(getComputedStyle(document.documentElement).fontSize) : amount;
    return cssPixels / screenScale(ctx);
  }
// Font lengths are specified in CSS pixels. A rotated axis still uses the
  // on-screen length of the glyph's vertical direction in the current transform.
  function screenScale(ctx) {
    var canvas = ctx.canvas;
    if (!canvas || !canvas.getBoundingClientRect || !ctx.getTransform) return 1;
    var rect = canvas.getBoundingClientRect(), matrix = ctx.getTransform();
    if (!rect.width || !rect.height || !canvas.width || !canvas.height) return 1;
    return Math.hypot(matrix.c * rect.width / canvas.width, matrix.d * rect.height / canvas.height) || 1;
  }
  var families = { label: '--gothic', unit: '--gothic', number: '--gothic', variable: '--panel-math-font',
    vector: '--panel-math-font', point: '--panel-math-font', math: '--panel-math-font', identifier: '--panel-math-font' };
  var fontOverrides = { variable: '--panel-variable-font', vector: '--panel-variable-font', number: '--panel-number-font' };
  function roleDescriptor(role) {
    return { family: families[role] || families.label,
      style: role === 'vector' || role === 'variable' ? '--panel-quantity-style' : '--panel-upright-style',
      weight: role === 'vector' ? '--panel-vector-weight' : role === 'label' ? '--panel-plot-weight' : '--panel-notation-weight' };
  }
  // Each call site declares its quantities and indices. Text outside the
  // declared tokens keeps its supplied role (ordinary text or upright math).
  function labelRuns(value, symbols, baseRole) {
    var text = String(value), runs = [], keys = Object.keys(symbols).sort(function(a,b){return b.length-a.length;});
    var start = 0, position = 0;
    function plain(end) { if(end > start) runs.push({text:text.slice(start,end),role:baseRole || 'math'}); }
    while(position < text.length) {
      var key = keys.find(function(k) {
        if (!text.startsWith(k,position)) return false;
        var left = text[position-1] || '', right = text[position+k.length] || '';
        return !(/[A-Za-z]/.test(k[0]) && /[A-Za-z]/.test(left))
            && !(/[A-Za-z]/.test(k[k.length-1]) && /[A-Za-z]/.test(right));
      });
      if(!key){position++;continue;}
      plain(position);
      var entry = symbols[key];
      if(typeof entry === 'string') runs.push({text:key,role:entry});
      else runs.push.apply(runs,entry);
      position += key.length;
      start = position;
    }
    plain(position);
    return runs;
  }
  function measure(ctx, runs, sizeRole) {
    var width = 0;
    ctx.save();
    runs.forEach(function(run) {
      ctx.font = font(ctx,run.role,{sizeRole:sizeRole,script:run.script});
      width += ctx.measureText(run.text).width;
    });
    ctx.restore();
    return width;
  }
  function paint(ctx, runs, x, y, sizeRole, outline) {
    var align=ctx.textAlign;
    if(!Array.isArray(runs)) runs=[{text:String(runs),role:'label'}];
    ctx.save();
    var width=measure(ctx,runs,sizeRole);
    var pen=align==='center'?x-width/2:align==='right'||align==='end'?x-width:x;
    ctx.textAlign='left';
    for(var run of runs) {
      ctx.font=font(ctx,run.role,{sizeRole:sizeRole,script:run.script});
      var offset = (run.sub ? .19 : run.sup ? -.38 : 0) * size(ctx, sizeRole);
      if(outline)ctx.strokeText(run.text,pen,y+offset);
      ctx.fillText(run.text,pen,y+offset);
      pen+=ctx.measureText(run.text).width;
    }
    ctx.restore();
    return width;
  }
  function markup(runs, tag) {
    var names={label:'',number:'rp-number',unit:'rp-unit',point:'rp-point',identifier:'rp-identifier',
      math:'rp-notation rp-roman',variable:'rp-notation rp-variable',vector:'rp-notation rp-variable rp-vector'};
    return runs.map(function(run){
      var text=String(run.text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      var cls=names[run.role]||'';
      if(run.sub||run.sup)cls+=(cls?' ':'')+(run.sub?'rp-sub':'rp-sup');
      if(!cls)return text;
      var shift=tag==='tspan'&&(run.sub||run.sup)?' baseline-shift="'+(run.sub?'sub':'super')+'"':'';
      return '<'+tag+' class="'+cls+'"'+shift+'>'+text+'</'+tag+'>';
    }).join('');
  }
  var watchedSvgs = new WeakSet();
  function scaleSvg(svg, observe = true) {
    if (watchedSvgs.has(svg)) return;
    function update() {
      var matrix=svg.getScreenCTM();
      if(!matrix)return;
      var scale=Math.hypot(matrix.c,matrix.d);
      if(scale>0)svg.style.setProperty('--panel-font-scale',String(1/scale));
    }
    watchedSvgs.add(svg);
    update();
    if(observe && typeof ResizeObserver==='function')new ResizeObserver(update).observe(svg);
  }
  function font(ctx, role, options) {
    options = options || {};
    var css = style(ctx);
    var descriptor = roleDescriptor(role);
    var posture = css.getPropertyValue(descriptor.style).trim();
    var weight = css.getPropertyValue(descriptor.weight).trim();
    var override = fontOverrides[role];
    var family = (override && css.getPropertyValue(override).trim()) || css.getPropertyValue(descriptor.family).trim();
    var scale = options.script ? Number(css.getPropertyValue('--panel-script-scale')) : 1;
    return posture + ' ' + weight + ' ' + size(ctx, options.sizeRole) * scale + 'px ' + family;
  }
  function draw(ctx, x, y, runs, options) {
    options = options || {};
    if (!Array.isArray(runs)) runs = [{ text: String(runs), role: options.role || 'label' }];
    var widths = runs.map(function (run) {
      ctx.font = font(ctx, run.role || 'label', Object.assign({}, options, run));
      return ctx.measureText(run.text).width;
    });
    var width = widths.reduce(function (sum, value) { return sum + value; }, 0);
    var left = options.align === 'center' ? x - width / 2 : options.align === 'right' ? x - width : x;
    ctx.fillStyle = options.color || style(ctx).getPropertyValue('--color-text').trim();
    ctx.textAlign = 'left'; ctx.textBaseline = options.baseline || 'alphabetic';
    runs.forEach(function (run, index) {
      ctx.font = font(ctx, run.role || 'label', Object.assign({}, options, run));
      ctx.fillText(run.text, left, y + (run.sub ? size(ctx, options.sizeRole) * .19 : run.sup ? -size(ctx, options.sizeRole) * .38 : 0));
      left += widths[index];
    });
    return width;
  }
  function variable(base, sub, vector, subRole) {
    var runs = [{ text: base, role: vector ? 'vector' : 'variable' }];
    if (sub != null && sub !== '') runs.push({ text: String(sub), role: subRole || (/^\d+$/.test(sub) ? 'math' : 'variable'), script: true, sub: true });
    return runs;
  }
  function compact(canvas) {
    var threshold = getComputedStyle(canvas.closest('.learn-panel') || document.documentElement).getPropertyValue('--panel-comparison-breakpoint');
    return canvas.getBoundingClientRect().width <= parseFloat(threshold);
  }
  return { font: font, size: size, draw: draw, variable: variable, compact: compact,
    labelRuns: labelRuns, paint: paint, measure: measure, markup: markup, scaleSvg: scaleSvg };

});
