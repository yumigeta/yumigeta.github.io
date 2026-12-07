(function () {
  "use strict";
  const phasePanel=document.getElementById("panel-a");
  const phaseButtons=phasePanel?Array.from(phasePanel.querySelectorAll("[data-phase-mode]")):[];
  const cells=phasePanel?Array.from(phasePanel.querySelectorAll("[data-cell-index]")):[];
  const phaseStatus=phasePanel?phasePanel.querySelector(".r03-phase-status"):null;
  const sumPlot=phasePanel?phasePanel.querySelector(".r03-sum-plot"):null;
  function bilingual(en,ja){return '<span class="i18n-en">'+en+'</span><span class="i18n-ja">'+ja+'</span>';}
  function tr(en,ja){return document.documentElement.dataset.lang==="ja"?ja:en;}
  function setPhase(mode){
    if(!phasePanel)return;
    phasePanel.dataset.phase=mode;
    phaseButtons.forEach(function(button){const active=button.dataset.phaseMode===mode;button.classList.toggle("is-active",active);button.setAttribute("aria-pressed",String(active));});
    // Both drawings use these six vectors and one common isotropic pixel scale.
    const vectors=cells.map(function(cell,index){const angle=(mode==="aligned"?0:index*52)*Math.PI/180;cell.style.setProperty("--phase-angle",angle+"rad");return {x:Math.cos(angle),y:Math.sin(angle)};});
    const total=vectors.reduce(function(sum,v){return {x:sum.x+v.x,y:sum.y+v.y};},{x:0,y:0});
    if(sumPlot){
      const ns="http://www.w3.org/2000/svg";
      const views=cells.map(cell=>cell.querySelector("[data-cell-vector]"));
      const width=sumPlot.clientWidth,height=sumPlot.clientHeight;
      // One mode-independent scale fits all six aligned vectors.
      const scale=Math.floor(Math.min(28,(width*.76-24)/cells.length,(height/2-16)/3,...views.map(view=>view.clientWidth*.3))*64)/64;
      phasePanel.style.setProperty("--phasor-length",scale+"px");
      function element(tag,attrs,text){const node=document.createElementNS(ns,tag);Object.entries(attrs||{}).forEach(([key,value])=>node.setAttribute(key,String(value)));if(text!==undefined)node.textContent=text;return node;}
      function add(parent,tag,attrs,text){const node=element(tag,attrs,text);parent.append(node);return node;}
      function arrow(parent,x1,y1,x2,y2,result,index){
        const attrs={class:result?"r03-result-line":"r03-vector-line",x1,y1,x2,y2};
        if(index!==undefined)attrs["data-vector-index"]=index;
        const line=add(parent,"line",attrs),length=Math.hypot(x2-x1,y2-y1),angle=Math.atan2(y2-y1,x2-x1),head=Math.min(result?7:5,length*.42);
        add(parent,"polygon",{class:result?"r03-result-tip":"r03-vector-tip",points:[[x2,y2],[x2-head*Math.cos(angle-.45),y2-head*Math.sin(angle-.45)],[x2-head*Math.cos(angle+.45),y2-head*Math.sin(angle+.45)]].map(point=>point.join(",")).join(" ")});
        return line;
      }
      function axes(svg,w,h,x,y,names){
        add(svg,"line",{class:"r03-complex-axis","data-axis":"Re",x1:7,y1:y,x2:w-(names?24:7),y2:y});
        add(svg,"line",{class:"r03-complex-axis","data-axis":"Im",x1:x,y1:12,x2:x,y2:h-7});
        if(names){
          add(svg,"polygon",{class:"r03-axis-tip",points:(w-24)+","+y+" "+(w-30)+","+(y-3)+" "+(w-30)+","+(y+3)});
          add(svg,"polygon",{class:"r03-axis-tip",points:x+",12 "+(x-3)+",18 "+(x+3)+",18"});
          add(svg,"text",{class:"r03-axis-name rp-notation rp-roman",x:w-20,y:y+4},"Re");
          add(svg,"text",{class:"r03-axis-name rp-notation rp-roman",x:x+6,y:18},"Im");
        }
      }
      views.forEach(function(view,index){
        const w=view.clientWidth,h=view.clientHeight,x=w/2,y=h/2,v=vectors[index];
        view.replaceChildren();view.setAttribute("viewBox","0 0 "+w+" "+h);
        view.setAttribute("aria-label",tr("Unit cell R"+index+": amplitude 1, phase "+(mode==="aligned"?0:index*52)+" degrees; Re right, Im up.","単位胞 R"+index+"：振幅1、位相"+(mode==="aligned"?0:index*52)+"度。実部は右、虚部は上。"));
        axes(view,w,h,x,y,false);
        arrow(view,x,y,x+scale*v.x,y-scale*v.y,false,index);
        add(view,"circle",{class:"r03-vector-origin",cx:x,cy:y,r:2});
      });
      const svg=element("svg",{viewBox:"0 0 "+width+" "+height,role:"img","aria-label":tr("Six scattering amplitudes joined tip to tail; Re right, Im up. Resultant","6本の散乱振幅を頭尾で接続。実部は右、虚部は上。合成振幅")+": ("+total.x.toFixed(4)+", "+total.y.toFixed(4)+")"});
      const origin={x:width*.24,y:height/2};axes(svg,width,height,origin.x,origin.y,true);
      const resultant=arrow(svg,origin.x,origin.y,origin.x+scale*total.x,origin.y-scale*total.y,true);resultant.setAttribute("data-resultant","true");
      let point={x:0,y:0};
      vectors.forEach(function(v,index){const next={x:point.x+v.x,y:point.y+v.y};arrow(svg,origin.x+scale*point.x,origin.y-scale*point.y,origin.x+scale*next.x,origin.y-scale*next.y,false,index);point=next;});
      add(svg,"circle",{class:"r03-vector-origin",cx:origin.x,cy:origin.y,r:2});
      sumPlot.replaceChildren(svg);sumPlot.dataset.rx=total.x;sumPlot.dataset.ry=total.y;sumPlot.dataset.scale=scale;sumPlot.dataset.vectors=JSON.stringify(vectors);
      const crystal=phasePanel.querySelector(".r03-crystal-plot"),strip=phasePanel.querySelector(".r03-cell-strip");
      if(strip)strip.setAttribute("aria-label",tr("Scattering amplitudes from six unit cells: ","6単位胞からの散乱振幅：")+tr(mode==="aligned"?"phases aligned.":"phases shifted.",mode==="aligned"?"位相がそろう。":"位相がずれる。"));
      if(crystal){
        const w=crystal.clientWidth,h=crystal.clientHeight,gap=parseFloat(getComputedStyle(strip).columnGap),cellWidth=(w-gap*(cells.length-1))/cells.length,y=h/2;
        const lattice=element("svg",{viewBox:"0 0 "+w+" "+h,role:"img","aria-label":tr("Schematic repeated two-atom unit cells R0 to R5, with bonds within and between adjacent cells.","R0からR5の2原子単位胞を繰り返した模式図。胞内と隣接する胞間で結合が連続する。")});
        add(lattice,"line",{class:"r03-crystal-bond","data-intercell-bond":"continuous",x1:0,y1:y,x2:w,y2:y});
        cells.forEach(function(cell,index){const left=index*(cellWidth+gap),radius=Math.min(11,cellWidth*.15);add(lattice,"rect",{class:"r03-crystal-cell",x:left+1,y:8,width:cellWidth-2,height:h-16,rx:5});add(lattice,"circle",{class:"r03-crystal-atom-a",cx:left+cellWidth*.3,cy:y,r:radius});add(lattice,"circle",{class:"r03-crystal-atom-b",cx:left+cellWidth*.75,cy:y,r:radius*.75});});
        crystal.replaceChildren(lattice);
      }
    }
    if(phaseStatus)phaseStatus.innerHTML=mode==="aligned"?bilingual("In phase: amplitudes add","同位相：振幅が加わる"):bilingual("Shifted phase: partial cancellation","位相がずれる：一部が打ち消し合う");
  }
  if(phasePanel)new ResizeObserver(()=>setPhase(phasePanel.dataset.phase||"aligned")).observe(phasePanel);
  phaseButtons.forEach(function(button){button.addEventListener("click",function(){setPhase(button.dataset.phaseMode);});});setPhase("aligned");
  const wavePanel=document.getElementById("panel-c");
  const scenes=wavePanel?Array.from(wavePanel.querySelectorAll("[data-wave-scene]")):[];
  const qSymbol='<span class="rp-variable">q</span>';
  const indexedQ=index=>qSymbol+'<sub class="rp-sub rp-roman">'+index+'</sub>';
  const formulas={one:qSymbol+" ≃ 0",two:indexedQ("1")+" + "+indexedQ("2")+" ≃ 0",defect:qSymbol+" + "+indexedQ("d")+" ≃ 0"};
  function updateQ(){
    if(!wavePanel)return;
    const finiteQ=0.65;
    scenes.forEach(function(scene){
      const kind=scene.dataset.waveScene,ns="http://www.w3.org/2000/svg",w=480,h=184,axisY=105,left=40,right=440,zero=240;
      const X=q=>zero+q*(right-left)/2;
      const description=kind==="one"?tr('One-phonon schematic: q ≃ 0 near Γ.','一フォノンの模式図：Γ近傍、q ≃ 0。'):kind==="two"?tr('Two-phonon schematic: q₁ = −0.65, q₂ = 0.65, sum = 0; zone edge = 1.','二フォノンの模式図：q₁ = −0.65、q₂ = 0.65、和 = 0。ゾーン端 = 1。'):tr('Defect-assisted schematic: phonon q = 0.65, defect wavevector qd = −0.65, sum = 0; zone edge = 1.','欠陥補助の模式図：フォノン q = 0.65、欠陥の波数 qd = −0.65、和 = 0。ゾーン端 = 1。');
      const svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 "+w+" "+h);svg.setAttribute("class","rp-svg learn-panel-plot learn-panel-unframed");svg.setAttribute("role","img");svg.setAttribute("aria-label",description);
      function add(tag,attrs,text,parent=svg){const node=document.createElementNS(ns,tag);Object.entries(attrs||{}).forEach(([key,val])=>node.setAttribute(key,String(val)));if(text!==undefined)node.textContent=text;parent.append(node);return node;}
      function label(x,y,tokens,className,anchor="middle"){
        const node=add("text",{class:className+" rp-notation",x,y,"text-anchor":anchor});
        tokens.forEach(function(token){if(typeof token==="string")add("tspan",{class:"rp-roman"},token,node);else{add("tspan",{class:"rp-variable"},"q",node);if(token.index!==undefined)add("tspan",{class:"rp-sub rp-roman","baseline-shift":"sub"},token.index,node);}});
        return node;
      }
      function arrow(from,to,y,compensation,index){
        const direction=to>=from?1:-1,start=compensation?X(from):zero+direction*13,tip=compensation?X(to):X(to)-direction*9;
        add("line",{class:compensation?"r03-compensation-vector":"r03-pair-vector",x1:start,y1:y,x2:tip,y2:y,"data-from-q":from,"data-to-q":to,"data-vector":compensation?"defect":index});
        add("polyline",{class:compensation?"r03-compensation-tip":"r03-pair-tip",points:(tip-direction*8)+","+(y-8)+" "+tip+","+y+" "+(tip-direction*8)+","+(y+8)});
        return (start+tip)/2;
      }
      add("line",{class:"r03-wave-axis","data-axis":"q",x1:left,y1:axisY,x2:right,y2:axisY});
      [-1,0,1].forEach(function(q){add("line",{class:"r03-wave-axis",x1:X(q),y1:q===0?axisY:axisY-13,x2:X(q),y2:axisY+(q===0?18:13)});add("text",{class:"r03-wave-tick learn-panel-tick",x:X(q),y:axisY+44,"text-anchor":"middle"},q===-1?"−1":q===1?"+1":"0");});
      add("text",{class:"r03-wave-axis-name rp-notation rp-variable",x:457,y:axisY-20},"q");
      if(kind==="one"){
        add("circle",{class:"r03-phonon-point",cx:zero,cy:axisY-17,r:9,"data-reference-q":"near-zero"});
        label(zero,axisY-48,[{}, " ≃ 0"],"r03-phonon-label");
      }else if(kind==="two"){
        add("circle",{class:"r03-phonon-point",cx:X(-finiteQ),cy:axisY-17,r:9,"data-q":-finiteQ});
        add("circle",{class:"r03-phonon-point",cx:X(finiteQ),cy:axisY-17,r:9,"data-q":finiteQ});
        label(X(-finiteQ),axisY-48,[{index:"1"}],"r03-phonon-label");
        label(X(finiteQ),axisY-48,[{index:"2"}," ≃ −",{index:"1"}],"r03-phonon-label");
        const first=arrow(0,-finiteQ,axisY+17,false,"1"),second=arrow(0,finiteQ,axisY+17,false,"2");
        label(first,axisY+44,[{index:"1"}],"r03-pair-label");label(second,axisY+44,[{index:"2"}],"r03-pair-label");
      }else{
        arrow(finiteQ,0,axisY-17,true,"d");
        add("circle",{class:"r03-phonon-point",cx:X(finiteQ),cy:axisY-17,r:9,"data-q":finiteQ});
        label(X(finiteQ),axisY-48,[{}],"r03-phonon-label");
        label((zero+X(finiteQ))/2,axisY+35,[{index:"d"}," ≃ −",{}],"r03-compensation-label");
      }
      scene.replaceChildren(svg);
      scene.closest(".r03-wave-card").querySelector(".r03-wave-formula").innerHTML=formulas[kind];
    });
  }
  updateQ();
  // Observe only SVG scenes: reuse screen-sized typography without formatting surrounding text.
  if(wavePanel)import("/assets/js/raman/components/typography.mjs").then(({watchTypography})=>scenes.forEach(watchTypography));
  new MutationObserver(()=>{setPhase(phasePanel.dataset.phase);updateQ();}).observe(document.documentElement,{attributes:true,attributeFilter:["data-lang"]});
})();
