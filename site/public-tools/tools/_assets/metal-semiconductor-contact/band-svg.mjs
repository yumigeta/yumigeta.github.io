// Match the tools navigation arrows in shell.cjs.
export function directionArrow(back=false, placement=""){
 const path=back?"M20 12H4m7-7-7 7 7 7":"M4 12h16m-7-7 7 7-7 7";
 return `<svg viewBox="0 0 24 24" ${placement||'class="mt-arrow"'} fill="none" aria-hidden="true"><path stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" d="${path}"/></svg>`;
}
export const bandHeight=360;
const bottom=bandHeight-25;
const top=40;
export const energySpan=bottom-3-top;
export const energyY=(value,lo,hi)=>top+energySpan*(hi-value)/(hi-lo);
export function draw(svg,e,{limits:[lo,hi],s,pm,d,h,material,metal,zoom,t,fixed,num,bend,barrier},joined){
 const y=v=>energyY(v,lo,hi);
 const gray="#546265",blue="#226ab1",red="#bf442f",brown="#955523";
 const x=joined?210:226,r=joined?210:198;
 const c=y(e.cBulk),v=y(e.vBulk),f=y(e.semiconductorFermi),m=y(e.metalFermi);
 const ci=y(e.cInterface),vi=y(e.vInterface),vac=y(0),mv=joined?y(d):vac;
 const n=s.type==="n",edge=n?ci:vi,bulk=n?c:v;
 const id=svg.id;
 const line=(a,b,u,z,color=gray,width=1,dash="")=>`<path d="M${a} ${b}L${u} ${z}" fill="none" stroke="${color}" stroke-width="${width}" stroke-dasharray="${dash}"/>`;
 // Restrict E to standalone energy labels so element symbols stay upright.
 const notation=str=>str.replace(/\bE(vac|F|C|V)?\b|Φ([SM])|χ/g,(token,edge,side)=>{
   const index=edge||side;
   return `<tspan class="quantity-symbol">${token[0]}</tspan>`+
     (index?`<tspan class="quantity-index" baseline-shift="-0.25em">${index}</tspan>`:"");
 }).replaceAll(" < "," &lt; ");
 const label=(a,b,str,color=gray,size=13,anchor="middle",weight=600)=>`<text x="${a}" y="${b}" fill="${color}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" stroke="white" stroke-width="3" stroke-linejoin="round" paint-order="stroke">${notation(str)}</text>`;
 const rect=(a,b,w,height,fill)=>`<rect x="${a}" y="${b}" width="${w}" height="${height}" fill="${fill}"/>`;
 function arrow(a,b,z,color=gray,one=false){
   const dir=Math.sign(z-b),size=Math.min(Math.abs(z-b)/(one?1:2),6);
   const tip=(at,sgn)=>`<path d="M${a} ${at}l-3 ${size*sgn}h6Z" fill="${color}"/>`;
   return size<.001?"":line(a,b,a,z,color,1.4)+tip(z,-dir)+(one?"":tip(b,dir));
 }
 const curve=(left,right)=>`M${x} ${left} Q310 ${right} 419 ${right}H536`;
 const band=(left,right,color,bottom)=>`<path d="${curve(left,right)}V${bottom}H${x}Z" fill="${color}" opacity=".065"/><path d="${curve(left,right)}" fill="none" stroke="${color}" stroke-width="2.3"/>`;
 let out=`<defs><pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 6L6 0" stroke="#dfdacb"/></pattern><clipPath id="${id}clip"><rect x="32" y="36" width="504" height="${bottom-36}"/></clipPath></defs>`;
 out+=rect(32,2,r-32,34,"#f3efe7")+rect(x,2,536-x,34,"#edf4f8")+label(109,24,metal,gray,15)+label(404,24,material,gray,15);
 out+=label(15,16,"E")+label(15,30,"eV",gray,11);
 const step=[.01,.02,.05,.1,.2,.5,1,2,5,10].find(a=>a*energySpan/(hi-lo)>23);
 for(let i=Math.ceil(lo/step);i<=Math.floor(hi/step);i++){
  const p=y(i*step);
  out+=line(28,p,32,p)+label(26,p+4,String(+(i*step).toFixed(2)),gray,11,"end",i?400:700);
 }
 out+=`<g clip-path="url(#${id}clip)">`+rect(32,36,r-32,bottom-36,"#fcfaf5")+rect(32,m,r-32,bottom-m,`url(#${id}h)`)+band(ci,c,blue,36)+band(vi,v,red,bottom);
 for(const a of [32,r,x])out+=line(a,36,a,bottom,"#bdbdb7");
 out+=line(32,bottom,536,bottom,"#bdbdb7")+line(32,mv,x,mv,gray,1.2,"7 3 1 3")+`<path d="${curve(mv,vac)}" stroke="${gray}" stroke-width="1.2" stroke-dasharray="7 3 1 3" fill="none"/>`;
 out+=line(32,m,joined?536:r,m,brown,1.8,"6 4");
 if(!joined)out+=line(x,f,536,f,brown,1.8,"6 4");
 const energy=(a,b,z,text,value,color=gray)=>{
   if(zoom||Math.abs(z-b)<52)return "";
   const at=(b+z)/2;
   return arrow(a,b,z,color)+rect(Math.max(32,a-45),at-22,90,44,"white")+label(Math.max(78,a),at-5,text,color,11)+label(Math.max(78,a),at+14,value+" eV",color,14);
 };
 if(!joined)out+=energy(99,mv,m,metal.split(" ")[0]+t(" の仕事関数"," ΦM"),num(pm))+energy(366,vac,c,t("電子親和力","Affinity") + " χ",num(s.affinity))+energy(473,vac,f,t("仕事関数 ΦS","Work function"),fixed(s.phi),brown);
 out+=label(45,m+(m<60?18:-8),"EF",brown,14,"start")+label(526,c-7,"EC",blue,14,"end")+label(526,v+16,"EV",red,14,"end");
 if(vac>53)out+=label(526,vac-7,"Evac",gray,12,"end");
 const labelY=f-c<15?Math.min(v-5,f+17):f-5;
 if(!joined)out+=label(498,v-c<34?f+5:labelY,"EF",brown,13);
 if(!joined){
  out+=arrow(212,m,f,red)+line(198,m,212,m,red,1,"2 2")+line(212,f,x,f,red,1,"2 2");
  const at=(f+m)/2;
  const ly=Math.abs(m-f)<32?Math.max(51,Math.min(f,m,c)-13):at;
  out+=line(212,at,230,ly,red)+label(234,ly+4,num(Math.abs(d))+" eV",red,13,"start");
 }else{
  if(Math.abs(d)>1e-9){
   const color=d>0?red:"#087770";
   out+=line(151,edge,x,edge,gray,1,"3 2")+line(190,bulk,405,bulk,color,1,"3 3")+arrow(190,bulk,edge,color,true);
   let textY=Math.min(bottom-19,Math.max(66,Math.min(edge,bulk,f)-24));
   if(!n&&textY-28<Math.max(ci,c)&&textY+12>Math.min(ci,c)){
    textY=Math.max(66,Math.min(ci,c)-18);
   }
   out+=line(x,edge,245,textY,color)+label(248,textY-13,t("バンドの曲がり","Bending"),color,12,"start")+label(248,textY+5,bend(d)+" "+fixed(Math.abs(d))+" eV",color,13,"start");
  }
  out+=arrow(151,m,edge);
  const by=Math.max(60,Math.min(bottom-16,Math.abs(m-edge)<46?Math.min(m,edge)-24:(m+edge)/2));
  out+=label(103,by-7,barrier,gray,12)+label(103,by+12,num(h)+" eV",gray,13);
 }
 out+=arrow(391,bulk,f,brown)+label(395,n?Math.min(bottom-9,f+18):Math.max(51,f-9),fixed(s.offset)+" eV",brown,12);
 out+="</g>";
 if(joined){
   out+=label(x,bandHeight-8,t("界面","Interface"),gray,12);
   if(Math.abs(d)>1e-9)for(const side of [-1,1])for(const p of [10,28]){
    const positive=side*d>0;
    out+=label(x+side*(side<0?12:p+5),p+5,positive?"⊕":"⊖",positive?red:blue,14);
   }
 }
 svg.innerHTML=out+label(516,bandHeight-8,t("位置","Position"),gray,12,"end")+directionArrow(false,`x="519" y="${bandHeight-20}" width="16" height="16" color="${gray}"`);
 svg.setAttribute("aria-label",`${metal} / ${material} ${joined?t("接合後","After contact"):t("接合前","Before contact")} ${bend(d)} ${fixed(d)} eV`);
}
