(() => {
  'use strict';
  const model=globalThis.GrapheneTightBindingModel,type=globalThis.LearnPanelCanvas;
  if(!model||!type)return;
  const {path,pathState,points,corners,evaluate}=model;
  const root=document.documentElement;
  const ja=()=> (root.getAttribute('data-lang')||root.getAttribute('data-page-lang')||root.lang)==='ja';
  const panelPath=document.getElementById('tb-energy-path'),panelSurface=document.getElementById('tb-energy-surfaces');
  if(!panelPath&&!panelSurface)return;

  const math=text=>({text,role:'math'}), number=text=>({text:String(text),role:'number'});
  const names=['Γ','K','M','Γ'], segments=['Γ–K','K–M','M–Γ'];
  const atNode=s=>path.breaks.findIndex(x=>Math.abs(x-s)<1e-10);
  function fmt(x,decimals){
    const value=x.toFixed(decimals).replace(/\.?0+$/,'');
    return value==='-0'?'0':value.replace(/^-/,'−');
  }
  const palette=canvas=>{
    const style=getComputedStyle(canvas.closest('.learn-panel'));
    const css=name=>style.getPropertyValue(name).trim();
    return {upper:css('--tb-band-upper'),lower:css('--tb-band-lower'),selection:css('--tb-selection'),ink:css('--color-text'),
      axis:css('--color-neutral'),paper:css('--color-bg'),grid:css('--panel-field-border'),zone:css('--color-plate')};
  };
  const energy=[...type.variable('E'),math('/'),...type.variable('t')];
  function text(ctx,p,runs,color,opts={}){
    const labels=typeof runs==='object'&&!Array.isArray(runs)?[runs]:runs;
    type.draw(ctx,...p,labels,{align:'center',baseline:'middle',color,...opts});
  }
  function trace(ctx,ps,closed){
    ctx.beginPath();ctx.moveTo(...ps[0]);for(let i=1;i<ps.length;i++)ctx.lineTo(...ps[i]);if(closed)ctx.closePath();
  }
  function line(ctx,ps,col,width=1,closed=false){
    trace(ctx,ps,closed);ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke();
  }
  function dot(ctx,p,r,fill,stroke,width=1.35){
    ctx.beginPath();ctx.arc(...p,r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill();
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}
  }
  function initCanvas(canvas,draw,dprMax=2){
    const ctx=canvas.getContext('2d');if(!ctx)return()=>{};
    const render=()=>{
      const {width:w,height:h}=canvas.getBoundingClientRect();if(w<1||h<1)return;
      const dpr=Math.min(dprMax,window.devicePixelRatio||1);
      const width=Math.round(w*dpr),height=Math.round(h*dpr);
      if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
      ctx.setTransform(width/w,0,0,height/h,0,0);
      ctx.clearRect(0,0,w,h);ctx.lineJoin='round';ctx.lineCap='round';
      canvas.setAttribute('aria-label',canvas.getAttribute(ja()?'data-label-ja':'data-label-en'));
      draw(ctx,w,h,palette(canvas));
    };
    new ResizeObserver(render).observe(canvas);
    new MutationObserver(render).observe(root,{attributes:true,attributeFilter:['data-lang']});
    if(document.fonts)document.fonts.ready.then(render);
    return render;
  }
  function sampledPath(){
    const result=[path.breaks[0]];
    for(let leg=0;leg<3;leg++){
      const lo=path.breaks[leg],hi=path.breaks[leg+1],n=Math.ceil((hi-lo)/path.length*180);
      for(let j=1;j<n;j++)result.push(lo+(hi-lo)*j/n);
      result.push(hi);
    }
    return result.map(s=>({s,...evaluate(path.at(s))}));
  }
  const samples=sampledPath();
  const radius=Math.hypot(...points.K);
  const plotBounds=(W,H)=>({left:46,right:W-20,top:13,bottom:H-9});
  const plotX=(s,left,right)=>left+(right-left)*s/path.length;
  function showDispersion(ctx,W,H,c){
    const {left,right,top,bottom}=plotBounds(W,H);
    const x=s=>plotX(s,left,right), y=e=>bottom-(e+3.2)*(bottom-top)/6.4;
    const s=pathState.get(),q=evaluate(path.at(s));
    for(const tick of [-3,-2,-1,0,1,2,3]){
      line(ctx,[[left,y(tick)],[right,y(tick)]],tick===0?c.axis:c.grid,tick===0?1.25:1);
      text(ctx,[left-7,y(tick)],number(String(tick).replace('-','−')),c.ink,{align:'right',sizeRole:'tick'});
    }
    path.breaks.forEach(d=>{
      line(ctx,[[x(d),top],[x(d),bottom]],c.grid);
    });
    line(ctx,[[left,top],[left,bottom],[right,bottom]],c.axis,1);
    ctx.save();
    ctx.setLineDash([4,3]);
    line(ctx,[[x(s),top],[x(s),bottom]],c.selection,1.25);
    ctx.restore();
    line(ctx,samples.map(p=>[x(p.s),y(p.lower)]),c.lower,2.25);
    line(ctx,samples.map(p=>[x(p.s),y(p.upper)]),c.upper,2.25);
    const contactX=x(path.breaks[1]), zeroY=y(0);
    dot(ctx,[contactX,zeroY],3.8,c.ink,c.paper);
    line(ctx,[[contactX+5,zeroY],[contactX+20,zeroY]],c.axis);
    ctx.fillStyle=c.paper;
    ctx.fillRect(contactX+22,zeroY-9,ja()?69:61,16);
    text(ctx,[contactX+25,zeroY-2],ja()?'ディラック点':'Dirac point',c.ink,{align:'left',sizeRole:'tick'});
    if(q.degenerate){
      dot(ctx,[x(s),y(0)],5,c.ink,c.paper,1.55);
    }else{
      dot(ctx,[x(s),y(q.lower)],4.7,c.lower,c.paper,1.55);
      dot(ctx,[x(s),y(q.upper)],4.7,c.upper,c.paper,1.55);
    }
    ctx.save();ctx.translate(13,(top+bottom)/2);ctx.rotate(-Math.PI/2);
    text(ctx,[0,0],energy,c.ink);ctx.restore();
  }
  function showZoneInset(ctx,width,height,c){
    const r=Math.min((width-34)/2,(height-12)/Math.sqrt(3));
    if(r<=0)return;
    const scale=r/radius;
    const p=([x,y])=>[width/2+x*scale,height/2-y*scale];
    trace(ctx,corners.map(p),true);
    ctx.fillStyle=c.zone;
    ctx.fill();
    line(ctx,corners.map(p),c.axis,1.1,true);
    line(ctx,path.nodes.map(p),c.selection,1.5);
    const leftCorner=points.Kprime;
    const references=[points.Gamma,points.K,points.M,leftCorner];
    [[points.Gamma,-4,10,'right','Γ'],[points.K,5,0,'left','K'],[points.M,5,-4,'left','M'],[leftCorner,-4,0,'right','K′']]
      .forEach(([point,dx,dy,align,label])=>{
        const [x,y]=p(point);
        dot(ctx,[x,y],2.7,c.ink,c.paper,.75);
        text(ctx,[x+dx,y+dy],label,c.ink,{align,role:'point',sizeRole:'tick'});
      });
    const selected=path.at(pathState.get());
    const [mx,my]=p(selected);
    dot(ctx,[mx,my],4.1,c.selection,c.paper,1.25);
    if(references.every(([x,y])=>scale*Math.hypot(x-selected[0],y-selected[1])>10)){
      text(ctx,[mx,my+10],type.variable('k',null,true),c.selection,{sizeRole:'tick'});
    }
  }

  function describePosition(s,i){
    if(i>=0)return names[i];
    if(Math.abs(s-path.breaks[1]/2)<1e-8)return ja()?'ΓとKの中点':'Γ–K midpoint';
    return segments[path.segment(s)]+(ja()?' 区間':'');
  }
  function moveWithKeys(event){
    const s=pathState.get(),step=path.length/100;
    const positions={ArrowLeft:s-step,ArrowDown:s-step,ArrowRight:s+step,ArrowUp:s+step,Home:0,End:path.length};
    if(!Object.hasOwn(positions,event.key))return;
    event.preventDefault();
    pathState.set(positions[event.key]);
  }
  function signed(x,decimals){
    const value=fmt(x,decimals);
    return x>0&&value!=='0'?'+'+value:value;
  }
  function bindPanel(panel,canvas){
    if(!panel)return;
    const decimals=canvas?2:3;
    const slider=panel.querySelector('[data-energy-slider]');
    const position=panel.querySelector('[data-energy-position]');
    const outputs=[...panel.querySelectorAll('[data-energy-value]')].map(output=>({
      output,
      sign:output.querySelector('[data-energy-sign]'),
      digits:output.querySelector('[data-energy-digits]')
    }));
    const buttons=[...panel.querySelectorAll('[data-tb-node]')];
    slider.max=String(path.length);
    slider.addEventListener('input',()=>pathState.set(slider.valueAsNumber));
    slider.addEventListener('keydown',moveWithKeys);
    buttons.forEach((button,index)=>{
      button.style.left=100*path.breaks[index]/path.length+'%';
      button.addEventListener('click',()=>pathState.set(path.breaks[index]));
    });
    const plot=canvas?initCanvas(canvas,showDispersion):null;
    const inset=panel.querySelector('[data-tb-zone-inset]');
    const drawInset=inset?initCanvas(inset,showZoneInset):null;
    if(canvas){
      canvas.setAttribute('aria-valuemax',String(path.length));
      canvas.addEventListener('keydown',moveWithKeys);
      canvas.addEventListener('click',event=>{
        const rect=canvas.getBoundingClientRect();
        const {left,right,top,bottom}=plotBounds(rect.width,rect.height);
        const x=event.clientX-rect.left,y=event.clientY-rect.top;
        if(x<left||x>right||y<top||y>bottom)return;
        pathState.set((x-left)/(right-left)*path.length);
      });
    }
    function sync(s){
      const q=evaluate(path.at(s)),i=atNode(s),label=describePosition(s,i);
      const values={magnitude:fmt(q.magnitude,decimals),upper:signed(q.upper,decimals),lower:signed(q.lower,decimals)};
      for(const {output,sign,digits} of outputs){
        const value=values[output.dataset.energyValue];
        if(!sign){
          output.value=value;
          continue;
        }
        const hasSign=value.startsWith('+')||value.startsWith('−');
        sign.textContent=hasSign?value[0]:'';
        digits.textContent=hasSign?value.slice(1):value;
      }
      position.textContent=label;
      buttons.forEach((button,index)=>{
        button.setAttribute('aria-pressed',String(index===i));
      });
      buttons[0].setAttribute('aria-label',ja()?'始点 Γ':'Initial Γ');
      buttons[3].setAttribute('aria-label',ja()?'終点 Γ':'Final Γ');
      if(!canvas)slider.setAttribute('aria-label',ja()?'Γ–K–M–Γ経路に沿った距離':'Distance along Γ–K–M–Γ');
      slider.value=String(s);
      slider.parentElement.style.setProperty('--tb-range-progress',100*s/path.length+'%');
      const valueText=q.degenerate?label+', E+/t = E−/t = 0'
        :label+', E+/t = '+values.upper+', E−/t = '+values.lower;
      slider.setAttribute('aria-valuetext',valueText);
      if(canvas){
        canvas.setAttribute('aria-valuenow',String(s));
        canvas.setAttribute('aria-valuetext',valueText);
        plot();
      }
      if(drawInset)drawInset();
    }
    pathState.subscribe(sync);
    new MutationObserver(()=>sync(pathState.get())).observe(root,{attributes:true,attributeFilter:['data-lang']});
  }
  bindPanel(panelPath,panelPath?.querySelector('[data-tb-dispersion]'));
  bindPanel(panelSurface);
})();
