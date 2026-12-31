import {metals,metalBySymbol,semiconductors,references,review,sources,semiconductorSource} from "./data.mjs";
import {bulkState,bulk300,diagramState,compareContact,gradientColor,bandGradient,preset} from "./model.mjs";
import {directionArrow,draw,bandHeight,energySpan,energyY} from "./band-svg.mjs";
const ja=document.documentElement.lang==="ja", lang=ja?"ja":"en", t=(a,b)=>ja?a:b;
const root=document.querySelector("#junction"), $=id=>document.getElementById(id);
const fixed=(x,d=3)=>(Math.abs(x)<.0000001?0:x).toFixed(d).replace("-","−");
const signed=x=>(x>1e-9?"+":"")+fixed(x);
const num=x=>fixed(x,Math.abs(x*100-Math.round(x*100))<1e-7?2:3);
const options=items=>items.map(([value,label])=>`<option value="${value}">${label}</option>`).join("");
const field=(id,min,max,label)=>`<span class="unit"><input id="${id}" type="number" min="${min}" max="${max}" step="any" required aria-label="${label} (eV)">eV</span>`;
const semis=Object.keys(semiconductors);
// Quantity symbols are italic. Descriptive indices use upright type.
const quantity=(letter,index="")=>`<span class="quantity"><var>${letter}</var>${index?`<sub>${index}</sub>`:""}</span>`;
const EC=quantity("E","C"), EV=quantity("E","V"), EF=quantity("E","F"), Eg=quantity("E","g");
const chi=quantity("χ"), phi=quantity("Φ"), phiM=quantity("Φ","M"), phiS=quantity("Φ","S");
const deltaPhi=`<span class="difference">Δ${phi}</span>`;
const density='<span class="density">10<sup>16</sup> cm<sup>−3</sup></span>';
const bands=t("接合前後のバンド図","Band diagrams");
const heading=t("仕事関数と金属・半導体接合","Work Functions and Metal–Semiconductor Contacts");
const metalName=m=>m.symbol+"　"+m[lang];
const faceTitle=t("結晶面・報告値","Face / value");
const sourceTitle=t("データの出典と計算方法","Sources and calculations");
const zoomLabel=t("フェルミ準位付近を拡大","Zoom near the Fermi level");
const tr=t("フェルミ準位","Fermi level");
const handle=id=>`<button type="button" id="${id}" class="grip" role="slider" aria-orientation="vertical" aria-label="${tr}" aria-valuemin="0"></button>`;
root.innerHTML=`
<div class="top"><h1 class="mt-title">${heading}</h1><nav><button id="listTab">${t("仕事関数一覧","Work functions")}</button><button id="bandTab">${bands}</button></nav></div>
<div class="settings"><div class="config">
<div class="material">
<label>${t("半導体","Semiconductor")}<select id="semi">${options([...semis.map(k=>[k,k+"　"+semiconductors[k][lang]]),["custom",t("物性値を直接指定","Custom")]])}</select></label>
<div>${t("伝導型","Type")}<div class="types" role="radiogroup" aria-label="${t("伝導型","Carrier type")}"><button type="button" role="radio" id="n">n${t(" 型","-type")}</button><button type="button" role="radio" id="p">p${t(" 型","-type")}</button></div></div>
</div>
<div class="props"><label>${t("電子親和力","Electron affinity")}${field("chi",0,15,"χ")}</label><label>${t("バンドギャップ","Band gap")}${field("gap",.01,15,"Eg")}</label></div>
<div class="mini" id="mini">
 <div class="cb">${t("伝導帯","Conduction band")}${EC}</div>
 <div class="gap" id="gapArea"><div class="level">${EF}</div>${handle("miniGrip")}<span id="dim"></span></div>
 <div class="vb">${t("価電子帯","Valence band")}${EV}</div>
</div>
<div class="entry"><div class="level-title"><h3>${tr} <span>${EF}</span></h3><button type="button" id="reset" aria-label="${t("フェルミ準位を初期値に戻す","Reset Fermi level")}" title="${t("初期値に戻す","Reset level")}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/></svg></button></div><label id="edge" for="offset"></label><div>${field("offset",0,1.12,tr)} <span id="direction"></span></div></div>
<div class="total"><strong id="bulkLabel"></strong><output id="bulkPhi"></output></div>
</div></div>
<section id="list">
 <div id="pointTip" role="tooltip" hidden></div>
 <div class="toolbar"><h2>${t("元素の仕事関数","Metal work functions")}</h2><div class="key"><span>● ${t("採用値","Selected value")}</span><span>○ ${t("他の報告値","Other values")}</span><span>━ ${t("報告範囲","Range")}</span></div>
 <input type="search" id="search" placeholder="${t("元素名・記号で検索","Name or symbol")}" aria-label="${t("元素検索","Search metals")}">
 <select id="sort" aria-label="${t("並べ替え","Sort")}">${options([["asc",t("仕事関数の低い順","Lowest first")],["desc",t("仕事関数の高い順","Highest first")],["near",t("仕事関数差の小さい順","Closest match")],["symbol",t("元素記号順","Symbol")]])}</select>
 <button id="go" class="mt-button mt-button-primary"></button></div>
 <div class="scroll"><table><thead><tr><th>${t("選択","Pick")}</th><th>${t("元素","Metal")}<span>${t("・結晶面"," / face")}</span></th><th>${t("仕事関数","Work function")} (eV)</th><th id="axis"></th><th>${t("仕事関数差","Difference")} (eV)<small id="diffLabel"></small></th><th>${t("バンドの曲がり","Band bending")}<small>${t("内部から界面へ","Bulk to interface")}</small></th></tr></thead><tbody id="rows"></tbody></table></div>
</section>
<section id="bands" hidden>
 <div class="metalControls">
 <label>${t("金属","Metal")}<select id="metal">${options([...metals].sort((a,b)=>a.symbol.localeCompare(b.symbol)).map(m=>[m.symbol,metalName(m)]))}<option value="custom">${t("仕事関数を直接指定","Custom")}</option></select></label>
 <label>${faceTitle} <span id="sampleRef"></span><select id="face"></select></label>
 <div class="tune">${t("金属の仕事関数","Metal work function")}<div><div class="rail"><div id="ticks"></div><input id="slider" type="range" step=".001" aria-label="ΦM"></div>${field("pm",.01,12,"ΦM")}</div></div>
 <div class="delta">${t("仕事関数差","Difference")}<output id="delta"></output></div>
 </div>
 <div class="legend"><span>${t("真空準位","Vacuum")}</span><span>${tr}</span><span>${t("伝導帯の下端","Conduction edge")}</span><span>${t("価電子帯の上端","Valence edge")}</span><small id="origin"></small><button id="zoom">${zoomLabel}</button></div>
 <div class="pairWrap"><div class="pair">${["before","after"].map((id,i)=>`<section><div class="diagramTitle"><h2>${i?t("接合後","After contact"):t("接合前","Before contact")}</h2><small>${i?t("熱平衡","Equilibrium"):t("真空準位をそろえて比較","Aligned vacuum levels")}</small><b id="${id}Kind"></b></div><div class="drawing"><svg id="${id}" viewBox="0 0 540 ${bandHeight}" role="img"></svg>${i?"":handle("bandGrip")}</div></section>`).join("")}</div></div>
 <div class="results"><div id="afterInfo" class="info"></div><div class="formula" id="afterEq"></div></div>
</section>
<footer><a href="?view=method" id="refs"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M5 19V4h13a1 1 0 0 1 1 1v15H7a2 2 0 0 1 0 -4h12M9 4v12M12 8h4M12 11h2"/></svg>${sourceTitle}</a><span id="note"></span></footer>`;

const params=new URLSearchParams(location.search);
const ohm=t("オーミック側","Ohmic side"),sch=t("ショットキー側","Schottky side");
const flat=t("フラット","Flat"),up=t("上向き","Up"),down=t("下向き","Down");
const bend=d=>Math.abs(d)<1e-9?flat:d>0?up:down;
let symbol=semis.includes(params.get("semiconductor"))?params.get("semiconductor"):"Si";
let affinity=semiconductors[symbol].affinity,gap=bulk300[symbol].gap,depth,zoom=false,showBands=false;
let metal,choice,pm,drag;
const state=()=>bulkState(symbol,affinity,gap,depth);
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function reset(type){
 const value=preset(symbol,type,gap);
 depth=type==="n"?value:gap-value;
}
function specimen(m,x){
 if(x.face)return x.face;
 if(x.ref===6)return t("多結晶推奨値","Polycrystal");
 if(m.symbol==="Sr"&&x.ref===1)return t("多結晶・概算","Polycrystal (approx.)");
 if(x.ref===4)return x.condition==="deposited"?t("成膜後","As deposited"):x.condition.slice(8)+" °C";
 if(x.ref===7)return t("蒸着膜","Film");
 if(x.temperature)return x.temperature+" K";
 const labels={thick:t("蒸着膜","Film"),onTa:t("Ta上","On Ta"),distilled:t("蒸留","Distilled"),optical:t("光電測定","Optical"),texture:t("配向膜","Textured"),vsBa:t("Ba基準","vs Ba"),foil:t("箔","Foil"),film:t("蒸着膜","Film"),ribbon:t("リボン","Ribbon")};
 if(labels[x.condition])return labels[x.condition];
 if(m.symbol==="Zn")return x.method;
 return t("多結晶","Polycrystal");
}
function reading(x){
 return (x.approximate?"≈":"")+x.display;
}
function sourceLink(x){
 return `<a href="?view=method#${x.key}" aria-label="${t("出典","Source")} ${x.ref}">[${x.ref}]</a>`;
}
function select(m,i=m?.initial){
 $("face").disabled=!m;
 if(!m){
  metal=null;choice=-1;
  $("metal").value="custom";
  $("face").replaceChildren();
  return;
 }
 metal=m;choice=i;pm=m.samples[i].value;
 $("metal").value=m.symbol;
 $("face").innerHTML=options(m.samples.map((x,j)=>[j,specimen(m,x)+"  "+reading(x)]));
}
const name=()=>!metal?t("金属","Metal"):metal.symbol+(metal.samples[choice].face?" "+metal.samples[choice].face:"");
const percent=(x,a,b)=>100*(x-a)/(b-a);
function scale(s,includeManual=false){
 const min=Math.min(1.5,Math.floor(s.phi-.15),includeManual?Math.floor(pm):2);
 const max=Math.max(6,Math.ceil(s.phi+.15),includeManual?Math.ceil(pm):6);
 const pos=x=>percent(x,min,max);
 const step=max-min<=4.5?(includeManual?1.5:.5):Math.ceil((max-min)/(includeManual?4:8)*2)/2;
 const ticks=[];
 for(let x=min;x<=max;x+=step) ticks.push(`<span style="left:${clamp(pos(x),1,99)}%">${includeManual?x:x.toFixed(1)}</span>`);
 return {min,max,pos,ticks:ticks.join(""),gradient:bandGradient(min,max,s.phi,s.type)};
}
// Keep the selected point centered. Try fewer tracks first, then minimize
// the number of displaced points. All x positions stay on the energy scale.
function layoutPoints(){
 const plot=document.querySelector("#rows .plot");
 if(!plot)return;
 const width=plot.getBoundingClientRect().width;
 if(!width)return;
 const filled=plot.querySelector(".dot").offsetWidth;
 const open=document.querySelector("#rows .alternative")?.offsetWidth;
 if(!open)return;
 // Allow the rims to overlap, keeping each center clear for hit testing.
 const nearFilled=filled/2+open*.10;
 const nearOpen=open*.62;
 for(const cell of $("rows").querySelectorAll(".plot")){
  const dots=[...cell.querySelectorAll(".alternative")];
  if(!dots.length)continue;
  const x=node=>parseFloat(node.style.left)*width/100;
  const center=x(cell.querySelector(".dot"));
  const xs=dots.map(x);
  let best,score=Infinity,compact=false;
  const tracks=[];
  function place(i,count,moved){
   if(moved>=score)return;
   if(i===xs.length){best=tracks.slice();score=moved;return}
   for(let j=0;j<count;j++){
    if(j===0&&Math.abs(xs[i]-center)<(compact?3.65:nearFilled))continue;
    if(tracks.some((k,n)=>k===j&&Math.abs(xs[n]-xs[i])<nearOpen))continue;
    tracks.push(j);
    place(i+1,count,moved+(j!==0));
    tracks.pop();
   }
  }
  let count=1;
  while(!best&&count<=dots.length+1){
   place(0,count,0);
   if(count===3&&!best){
    compact=true;
    place(0,count,0);
   }
   count++;
  }
  const levels=Math.ceil(Math.max(...best)/2);
  cell.classList.toggle("dense",compact);
  const step=compact?open:Math.floor((open+filled)/2);
  cell.style.height=levels>1?(2*levels*step+open+4)+"px":"";
  dots.forEach((dot,i)=>{
   const j=best[i];
   dot.style.marginTop=(j%2?-1:1)*Math.ceil(j/2)*step+"px";
  });
 }
}
function list(s,material){
 const {pos,ticks,gradient}=scale(s);
 const n=s.type==="n",base=pos(s.phi);
 const el=$("list");el.dataset.type=s.type;
 el.style.setProperty("--base",base+"%");
 el.style.setProperty("--range",gradient);
 el.style.setProperty("--grid",pos(1)-pos(.5)+"%");
 $("go").innerHTML=name()+t(" のバンド図"," bands")+" "+directionArrow();
 $("diffLabel").textContent=t("金属 − ","Metal − ")+material;
 $("axis").innerHTML=`<div class="scale"><div><b>${n?ohm:sch}</b><b>${n?sch:ohm}</b></div><strong style="left:${clamp(base,24,76)}%">${material}　${fixed(s.phi)} eV</strong><i></i>${ticks}</div>`;
 const query=$("search").value.trim().toLowerCase();
 const key=$("sort").value;
const items=metals.map(m=>{
   const sample=m.samples[m===metal&&choice>=0?choice:m.initial];
   const x=sample.value;
   return {m,sample,rank:key==="near"?Math.abs(x-s.phi):key==="desc"?-x:x};
 }).filter(({m})=>[m.symbol,m.ja,m.en].some(x=>x.toLowerCase().includes(query)))
 .sort((a,b)=>key==="symbol"?a.m.symbol.localeCompare(b.m.symbol):a.rank-b.rank);
 $("rows").innerHTML=items.map(({m,sample})=>{
  const d=compareContact(sample.value,s).bandBending;
  const start=pos(sample.value),color=gradientColor(d,s.type);
  const y=bend(d)===flat?10:d>0?3:17;
const span=pos(m.max)-pos(m.min);
  const bar=span>0?`<span aria-hidden="true" class="bar" style="left:${pos(m.min)}%;width:${span}%;background:${bandGradient(m.min,m.max,s.phi,s.type)}"></span>`:"";
  const points=new Map();
  for(const x of m.samples){
   if(!points.has(x.value))points.set(x.value,[]);
   points.get(x.value).push(specimen(m,x)+" "+reading(x)+" eV ["+x.ref+"]");
  }
  const title=value=>points.get(value).join("&#10;");
  const other=[...points.keys()].filter(v=>v!==sample.value).sort((a,b)=>a-b).map(v=>
   `<span class="alternative" data-value="${v}" style="left:${pos(v)}%;color:${gradientColor(v-s.phi,s.type)}" aria-label="${title(v)}"></span>`
  ).join("");
  return `<tr data-id="${m.symbol}" class="${m===metal?"picked":""}" style="--tone:${color}">
  <td><input type="radio" name="pick" aria-label="${metalName(m)}" ${m===metal?"checked":""}></td>
  <td title="${m[lang]}"><b>${m.symbol}</b><span>${m[lang]}</span>${sample.face||sample.condition?" "+specimen(m,sample):""}</td><td>${reading(sample)} ${sourceLink(sample)}</td>
  <td class="plot"><i style="left:${Math.min(base,start)}%;width:${Math.abs(start-base)}%"></i>${bar}${other}<span class="dot" aria-label="${title(sample.value)}" style="left:${start}%"></span></td>
  <td>${signed(d)}</td>
  <td><svg width="30" height="20" viewBox="0 0 30 20" aria-hidden="true"><path d="M2 ${y} Q12 10 21 10H29" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="2" cy="${y}" r="2" fill="currentColor"/></svg> ${bend(d)}</td></tr>`;
 }).join("")||`<tr><td colspan="6">${t("該当なし","No matches")}</td></tr>`;
 layoutPoints();
 $("note").textContent=t("フェルミ準位のピニングを無視した理想接合。","Ideal junction without Fermi-level pinning.");

}

function updateValue(id,x){
 if(document.activeElement!==$(id))$(id).value=+x.toFixed(6);
}
function bandsView(s,material){
 const {before,after,contact,domain}=diagramState(pm,s,zoom);
 const {bandBending:d,majorityBarrier:h,tendency}=contact;
 const n=s.type==="n",same=tendency==="flat";
 const tone=gradientColor(d,s.type),carrier=n?t("電子","Electron"):t("正孔","Hole");
 const barrier=h< -1e-9?(n?"EC < EF":"EV > EF"):carrier+t("の障壁高さ"," barrier");
 const {min,max,pos,ticks,gradient}=scale(s,true);
 $("face").selectedIndex=choice;
 const sample=metal?.samples[choice];
 $("sampleRef").innerHTML=sample?(sample.uncertainty?" ± "+sample.uncertainty+" eV ":"")+sourceLink(sample):"";
 Object.assign($("slider"),{min,max,value:pm});
 $("ticks").innerHTML=`${ticks}<strong style="--marker:${pos(s.phi)}%;left:var(--marker)">${material} ${fixed(s.phi)}</strong>`;
 $("slider").style.background=gradient;
 $("slider").style.setProperty("--tone",tone);
 updateValue("pm",pm);
 $("delta").textContent=signed(d)+" eV";
 $("delta").style.color=tone;
 $("afterKind").textContent=same?flat:tendency==="accumulation"?ohm:sch;
 $("afterKind").style.color=tone;
 $("zoom").textContent=zoom?t("全体を表示","Full view"):zoomLabel;
 $("origin").textContent=t("半導体内部の真空準位を 0 eV とする","Zero at bulk semiconductor vacuum");
 const limits=drag?.domain||domain;
 const args={limits,s,pm,d,h,material,metal:name(),zoom,t,fixed,num,bend,barrier};
 draw($("before"),before,args,false);
 draw($("after"),after,args,true);
 $("bandGrip").style.top=100*energyY(-s.phi,...limits)/bandHeight+"%";
 const eq=(label,value)=>`<div>${label}<strong>${value} eV</strong></div>`;
 $("afterInfo").innerHTML=t("接合時の電子移動","Electron transfer on contact")+`　<b>${same?t("なし","None"):name()+" "+directionArrow(d>0)+" "+material}</b>`;
 $("afterEq").innerHTML=eq(h< -1e-9 ? (n ? `${EC} &lt; ${EF}` : `${EV} &gt; ${EF}`) : barrier,num(h))+" = "+eq(n?`${EC} − ${EF}`:`${EF} − ${EV}`,fixed(s.offset))+(n?" + ":" − ")+eq(t("バンドの曲がり","Bending"),d< -1e-9?"("+signed(d)+")":fixed(d));
 $("note").textContent=t("フェルミ準位のピニングを無視した理想接合。横軸は模式的に表示。","Ideal junction without Fermi-level pinning. The position axis is schematic.");
}
function render(){
 $("pointTip").hidden=true;
 const s=state(),n=s.type==="n",custom=symbol==="custom";
 const material=s.type+t(" 型 ","-")+ (custom?t("半導体","SC"):symbol);
 $("semi").value=symbol;
 for(const id of ["n","p"]){
  $(id).setAttribute("aria-checked",s.type===id);
  $(id).tabIndex=s.type===id?0:-1;
 }
 updateValue("chi",affinity);updateValue("gap",gap);
 const y=depth/gap*100;
 $("mini").style.setProperty("--level",y+"%");
 $("dim").style.top=(n?0:y)+"%";$("dim").style.height=(n?y:100-y)+"%";
 $("dim").hidden=s.offset/gap<.09;
 for(const id of ["miniGrip","bandGrip"]){
   $(id).setAttribute("aria-valuemax",gap);
   $(id).setAttribute("aria-valuenow",+(gap-depth).toFixed(6));
   $(id).setAttribute("aria-valuetext",`EF − EV = ${fixed(gap-depth)} eV`);
 }
 $("edge").textContent=n?t("伝導帯下端から","Below conduction edge"):t("価電子帯上端から","Above valence edge");
 $("direction").textContent=t(n?"下":"上","");
 $("offset").max=gap;updateValue("offset",s.offset);
 $("bulkLabel").textContent=material+t(" の仕事関数"," work function");
 $("bulkPhi").innerHTML=fixed(s.phi)+" <small>eV</small>";
 $("listTab").setAttribute("aria-pressed",!showBands);
 $("bandTab").setAttribute("aria-pressed",showBands);
 $("bands").hidden=!showBands;$("list").hidden=showBands;
 if(showBands)bandsView(s,material);else list(s,material);
}
function bindGrip(id){
 const grip=$(id);
 grip.onpointerdown=e=>{
  if(e.button!==0)return;
  grip.setPointerCapture(e.pointerId);
  const band=id==="bandGrip",domain=band?diagramState(pm,state(),zoom).domain:null;
  const scale=band?(domain[1]-domain[0])*bandHeight/energySpan/$("before").getBoundingClientRect().height:gap/$("gapArea").getBoundingClientRect().height;
  drag={y:e.clientY,depth,scale,domain};
 };
 grip.onpointermove=e=>{
  if(!drag||!grip.hasPointerCapture(e.pointerId))return;
  depth=clamp(+(drag.depth+(e.clientY-drag.y)*drag.scale).toFixed(3),0,gap);render();
 };
 grip.onlostpointercapture=()=>{drag=null;render()};
 grip.onkeydown=e=>{
  const next={ArrowUp:depth-.001,ArrowDown:depth+.001,PageUp:depth-.05,PageDown:depth+.05,Home:gap,End:0}[e.key];
  if(next===undefined)return;
  e.preventDefault();depth=clamp(+next.toFixed(6),0,gap);render();
 };
}
function bindPointTip(){
 const tip=$("pointTip");
 const hide=()=>{tip.hidden=true};
 $("rows").addEventListener("pointerover",event=>{
  const point=event.target.closest(".alternative,.dot");
  if(!point||event.pointerType==="touch")return;
  const box=point.getBoundingClientRect();
  tip.textContent=point.getAttribute("aria-label");
  tip.hidden=false;
  const left=box.left+(box.width-tip.offsetWidth)/2;
  const above=box.top-tip.offsetHeight-9;
  tip.style.left=clamp(left,8,innerWidth-tip.offsetWidth-8)+"px";
  tip.style.top=(above>68?above:box.bottom+9)+"px";
 });
 $("rows").addEventListener("pointerout",hide);
 document.addEventListener("scroll",hide,true);
 document.addEventListener("keydown",e=>{if(e.key==="Escape")hide()});
 window.addEventListener("blur",hide);
 window.addEventListener("resize",hide);
}
function bindListHeader(){
 const area=$("list").querySelector(".scroll");
 const table=area.querySelector("table"),nav=document.querySelector(".site-nav");
 let wide=false,top=0;
 // On narrow screens the horizontal scroller is the sticky containing block.
 function track(){
  if(!wide||showBands)return;
  const rect=table.getBoundingClientRect();
  const shift=clamp(top-rect.top,0,rect.height-table.tHead.offsetHeight);
  table.tHead.style.setProperty("--head-shift",shift+"px");
 }
 const observer=new ResizeObserver(()=>{
  top=nav?.offsetHeight||0;
  area.style.setProperty("--nav-height",top+"px");
  wide=table.offsetWidth>area.clientWidth;
  area.classList.toggle("wide-table",wide);
  track();
 });
 for(const node of [area,table,nav])if(node)observer.observe(node);
 window.addEventListener("scroll",track,{passive:true});
}
function start(){
 bindListHeader();
 bindPointTip();
 new ResizeObserver(layoutPoints).observe($("axis"));
 reset(params.get("carrier")==="p"?"p":"n");
 select(metalBySymbol.Cu);
 if(params.get("from")==="electrode-materials"){
   for(const slot of ["a","b"]){
    const item=metals.find(m=>m.symbol===params.get(slot));
    if(!item)continue;
    const x=Number(params.get("phi"+slot.toUpperCase()));
    const match=item.samples.findIndex(v=>Math.abs(v.value-x)<1e-9);
    select(item,match<0||Math.abs(item.samples[item.initial].value-x)<1e-9?item.initial:match);
    showBands=true;break;
   }
 }
 $("go").onclick=$("bandTab").onclick=()=>{showBands=true;render()};
 $("listTab").onclick=()=>{showBands=false;render()};
 $("zoom").onclick=()=>{zoom=!zoom;render()};
 $("semi").onchange=e=>{
   const type=state().type;symbol=e.target.value;
   if(symbol!=="custom"){affinity=semiconductors[symbol].affinity;gap=bulk300[symbol].gap;reset(type)}
   render();
 };
 $("reset").onclick=()=>{reset(state().type);render()};
 for(const id of ["n","p"]){
  $(id).onclick=()=>{if(state().type!==id){reset(id);render()}};
  $(id).onkeydown=e=>{
   if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
   e.preventDefault();
   const other=$(id==="n"?"p":"n");
   other.click();
   other.focus({preventScroll:true});
  };
 }
 bindGrip("miniGrip");bindGrip("bandGrip");
 for(const id of ["offset","gap","chi","pm","slider"]){
  const input=$(id);
  // Keep the original band-edge offset while typing intermediate gap values.
  let gapReference;
  if(id==="gap")input.onfocus=()=>{gapReference=state()};
  input.oninput=()=>{
   if(!input.validity.valid)return;
   const x=input.valueAsNumber;
   if(id==="offset"){
    const type=state().type;depth=type==="n"?x:gap-x;
    if(type!==state().type)input.value=+state().offset.toFixed(6);
   }else if(id==="gap"){
    if(x===gap)return;
    const prior=gapReference??state();
    symbol="custom";
    gap=x;
    depth=prior.type==="n"?Math.min(prior.offset,gap):Math.max(0,gap-prior.offset);
   }else if(id==="chi"){
    if(x===affinity)return;
    symbol="custom";
    affinity=x;
   }
   else {
    if(x===pm)return;
    pm=x;
    if(metal)select(null);
   }
   render();
  };
  input.onblur=()=>{if(!input.validity.valid)render()};
 }
 $("search").oninput=$("sort").onchange=render;
 $("rows").onchange=e=>{
   const m=metalBySymbol[e.target.closest("tr").dataset.id];
   if(m!==metal){select(m);render();$("rows").querySelector("input:checked").focus({preventScroll:true})}
 };
 $("rows").onclick=e=>{
  if(e.target.closest("a"))return;
  const row=e.target.closest("[data-id]");if(!row)return;
  const m=metalBySymbol[row.dataset.id];
  const point=e.target.closest(".alternative");
  if(point){
   const value=Number(point.dataset.value);
   select(m,m.samples[m.initial].value===value?m.initial:m.samples.findIndex(x=>x.value===value));
   render();
  }else if(m!==metal||choice<0){select(m);render()}
  $("rows").querySelector("input:checked")?.focus({preventScroll:true});
 };
 $("metal").onchange=e=>{select(metalBySymbol[e.target.value]??null);render()};
 $("face").onchange=e=>{select(metal,+e.target.value);render()};
 render();
}

const cite=i=>`<a href="#ref-${i}">[${i}]</a>`;
const semiRefs={Si:26,Ge:27,GaAs:28};
function metalReferences(){
 const methods={TE:t("熱電子放出","Thermionic"),PE:t("光電効果","Photoelectric effect"),FE:t("電界放出","Field emission"),TH:"TH (CRC)",CPD:t("接触電位差","Contact potential difference"),review:t("推奨値","Recommended")};
 const sampleLabel=(m,x)=>{
  if(x.ref===6)return x.primary?t("石英上の厚い多結晶膜","Thick polycrystalline film on quartz"):t("多結晶","Polycrystal");
  if(x.ref===4)return t("(111) 優先配向膜・","(111)-textured film · ")+specimen(m,x)+(x.condition==="deposited"?"":t(" 焼鈍"," anneal"));
  if(x.ref===7)return t("蒸着膜 9–14","Evaporated films 9–14");
  if(x.temperature)return t("純度99.99%・","99.99% · ")+x.temperature+" K";
  if(x.ref===10)return t("石英上、12 nm 超","Quartz, >12 nm");
  if(x.ref===11)return t("石英上、10 nm 超","Quartz, >10 nm");
  if(x.ref===12)return t("Ta 上の蒸着膜","Film on Ta");
  if(x.ref===15)return t("(110) 優先配向膜","(110) texture");
  if(x.condition&&x.ref!==1)return specimen(m,x);
  if(x.ref===5)return t("多結晶膜","Polycrystalline film");
  return x.face||t("多結晶","Polycrystal");
 };
 const location={1:"p. 12-124",2:"Table I",3:"Abstract",4:"Abstract",5:"",6:"Table III",7:"Abstract",8:"Table 1"};

 const audit=Object.keys(review).sort().map(k=>{
  const m=metalBySymbol[k],x=m.samples[m.initial];
  const [refs]=review[k];
  const citations=[...new Set([x.ref,...refs])];
  return `<tr><td>${k}</td><td><a href="#${x.key}">${reading(x)}</a></td><td>${x.ref===5||k==="Au"||k==="Ag"?t("多結晶膜","Polycrystalline film"):t("多結晶","Polycrystal")}</td><td>${methods[x.method]}</td><td>${citations.map(cite).join(" ")}</td></tr>`;
 }).join("");
 return `<p>${t("清浄な多結晶の推奨値を優先し、ない場合は厚い多結晶蒸着膜、結晶面を指定しない高純度試料、特定の結晶面の順に選ぶ。多結晶は CRC 第84版と Michaelson の表III、単結晶面は Derry らの推奨値を基準とする。","We use recommended values for clean polycrystals, followed by thick polycrystalline films, high-purity samples without a specified face, then individual crystal faces. Sources are CRC (84th ed.) and Michaelson’s Table III for polycrystals and Derry et al. for single crystals.")}</p>
 <h3 id="defaults">${t("初期値の選定","Default values")}</h3>
 <div class="wf-scroll"><table class="audit"><thead><tr><th>${t("元素","Metal")}</th><th>${phi} (eV)</th><th>${t("試料","Sample")}</th><th>${t("測定法","Method")}</th><th>${t("出典・照合文献","Source and cross-checks")}</th></tr></thead><tbody>${audit}</tbody></table></div>
 <p>${t("Zn は Michaelson が信頼性に留保を付けた 4.33 eV を暫定採用。高純度試料の 4.35 ± 0.03 eV と整合する。CRC の多結晶光電値は 3.63 eV。","Zn uses Michaelson’s provisional 4.33 eV, consistent with 4.35 ± 0.03 eV for high-purity Zn. CRC gives 3.63 eV by photoemission.")} ${cite(6)} ${cite(8)} ${cite(1)}</p>
 <p>${t("Cs・Rb・Mg は CRC の値を暫定採用。","Cs, Rb and Mg use provisional CRC values.")} ${cite(1)}</p>
 <h3>${t("試料別の仕事関数","Values by specimen")}</h3>
 <p>${t("± は報告された不確かさ、* は Derry らの図1に基づく推定、≈ は CRC の概算値。TH は CRC の表記に従う。","± marks reported uncertainties, * estimates from Fig. 1 of Derry et al., and ≈ approximate CRC values. TH follows CRC notation.")}</p>
 <div class="wf-scroll"><table class="wf-table"><thead><tr>${[t("元素","Metal"),t("試料・結晶面","Sample / face"),`${phi} (eV)`,t("不確かさ (eV)","Uncertainty (eV)"),t("測定法・区分","Method / type"),t("出典","Source")].map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${[...metals].sort((a,b)=>a.symbol.localeCompare(b.symbol)).map(m=>m.samples.map(x=>`<tr id="${x.key}"><td>${m.symbol}</td><td>${sampleLabel(m,x)}</td><td>${reading(x)}</td><td>${x.uncertainty?"± "+x.uncertainty+(x.estimated?"*":""):"—"}</td><td>${methods[x.method]}</td><td>${cite(x.ref)} ${location[x.ref]??"Abstract"}${x.original?", Ref. "+x.original:""}${x.primary?" "+cite(x.primary)+" Abstract":""}${x.via?" "+cite(x.via)+" Table III, Ref. 8":""}</td></tr>`).join("")).join("")}</tbody></table></div>
 <h2>${t("参考文献","References")}</h2>
 ${Object.entries(references).map(([i,r])=>`<p class="reference" id="ref-${i}">[${i}] ${r.citation}${r.url ? ` <a href="${r.url}">${r.link}</a>` : ""}</p>`).join("")}
 ${semis.map(k=>`<p class="reference" id="ref-${semiRefs[k]}">[${semiRefs[k]}] Ioffe Institute, <i>NSM Archive</i>, ${k}. <a href="${semiconductorSource(k,"basic")}">Basic Parameters</a> <span class="symbols">(${chi})</span> · <a href="${semiconductorSource(k)}">Band Structure and Carrier Concentration</a> <span class="symbols">(${Eg}, ${quantity("N","C")}, ${quantity("N","V")}).</span></p>`).join("")}`;
}
function method(){
 root.innerHTML=`<article class="method"><a class="tool-return" href="?">${directionArrow(true)}${heading}</a><h1>${sourceTitle}</h1>
 <h2>${t("半導体（300 K）","Semiconductors at 300 K")}</h2>
 <div class="scroll"><table><thead><tr><th>${t("材料","Material")}</th><th>${chi} (eV)</th><th>${Eg} (eV)</th><th>n · ${EC} − ${EF} (eV)</th><th>p · ${EF} − ${EV} (eV)</th></tr></thead><tbody>${semis.map(k=>{
 const {gap}=bulk300[k];
 return `<tr><td>${k} ${cite(semiRefs[k])}</td><td><a href="${semiconductorSource(k,"basic")}">${semiconductors[k].affinity.toFixed(2)}</a></td><td><a href="${semiconductorSource(k)}">${gap}</a></td><td>${fixed(preset(k,"n",gap))}</td><td>${fixed(preset(k,"p",gap))}</td></tr>`;
 }).join("")}</tbody></table></div>
 <p>${t(`フェルミ準位の初期値は、各材料の有効状態密度と多数キャリア濃度 ${density} から非縮退近似で求めた。`,`Default Fermi levels were calculated in the nondegenerate approximation using each material’s effective density of states and a majority carrier concentration of ${density}.`)}</p>
 <h2><a href="${sources.junction}">${t("理想接合","Ideal contacts")}</a></h2>
 <p>${phiS} = ${chi} + ${EC} − ${EF} = ${chi} + ${Eg} − (${EF} − ${EV})<br>${deltaPhi} = ${phiM} − ${phiS}<br>${quantity("Φ","Bn")} = ${phiM} − ${chi}<br>${quantity("Φ","Bp")} = ${chi} + ${Eg} − ${phiM}</p>
 <p>${t(`界面準位によるピニングを無視する。半導体内部から界面へバンド端が ${deltaPhi} だけ変化する。色は多数キャリアの蓄積・空乏の傾向を示す。`,`With no pinning, the band edges shift by ${deltaPhi} from bulk to interface. Colors indicate accumulation or depletion of majority carriers.`)}</p>
 <h2>${t("金属の仕事関数","Metal work functions")}</h2>
 ${metalReferences()}
</article>`;
}
if(params.get("view")==="method"){
 method();
 if(location.hash)document.fonts.ready.then(()=>$(location.hash.slice(1))?.scrollIntoView({block:"center"}));
}else start();
