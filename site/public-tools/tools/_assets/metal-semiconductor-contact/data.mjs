export const sources = {
  junction: "https://homepages.iitb.ac.in/~alsangle/MM765_Lecture_10_Slides.html",
};

const records = [
  ["Cs","Cesium","セシウム"],
  ["Rb","Rubidium","ルビジウム"],
  ["K","Potassium","カリウム"],
  ["Na","Sodium","ナトリウム"],
  ["Sr","Strontium","ストロンチウム"],
  ["Ba","Barium","バリウム"],
  ["Ca","Calcium","カルシウム"],
  ["Li","Lithium","リチウム"],
  ["Y","Yttrium","イットリウム"],
  ["Sc","Scandium","スカンジウム"],
  ["Mg","Magnesium","マグネシウム"],
  ["Hf","Hafnium","ハフニウム"],
  ["Zr","Zirconium","ジルコニウム"],
  ["Cd","Cadmium","カドミウム"],
  ["In","Indium","インジウム"],
  ["Mn","Manganese","マンガン"],
  ["Al","Aluminum","アルミニウム"],
  ["Pb","Lead","鉛"],
  ["Zn","Zinc","亜鉛"],
  ["V","Vanadium","バナジウム"],
  ["Bi","Bismuth","ビスマス"],
  ["Ga","Gallium","ガリウム"],
  ["Ti","Titanium","チタン"],
  ["Ta","Tantalum","タンタル"],
  ["Nb","Niobium","ニオブ"],
  ["Sn","Tin","スズ"],
  ["Ag","Silver","銀"],
  ["Cr","Chromium","クロム"],
  ["Mo","Molybdenum","モリブデン"],
  ["Cu","Copper","銅"],
  ["Fe","Iron","鉄"],
  ["W","Tungsten","タングステン"],
  ["Co","Cobalt","コバルト"],
  ["Ni","Nickel","ニッケル"],
  ["Au","Gold","金"],
  ["Pd","Palladium","パラジウム"],
  ["Pt","Platinum","白金"],
];
const article=(authors,title,journal,volume,page,year,doi)=>({
 citation:`${authors}, “${title},” <i>${journal}</i> <b>${volume}</b>, ${page} (${year}).`,
 url:"https://doi.org/"+doi,link:"doi:"+doi
});
export const references={
  1:{citation:'D. R. Lide, ed., “Electron Work Function of the Elements,” in <i>CRC Handbook of Chemistry and Physics</i>, 84th ed. (CRC Press, Boca Raton, 2003–2004), p. 12-124.',
    url:"https://books.google.com/books?vid=ISBN0849304849",link:"ISBN 0-8493-0484-9"},
  2:article("G. N. Derry, M. E. Kern, and E. H. Worth","Recommended values of clean metal surface work functions","J. Vac. Sci. Technol. A","33","060801","2015","10.1116/1.4934685"),
  3:article("P. O. Gartland, S. Berge, and B. J. Slagsvold","Photoelectric work function of a copper single crystal for the (100), (110), (111), and (112) faces","Phys. Rev. Lett.","28","738","1972","10.1103/PhysRevLett.28.738"),
  4:article("M. Uda, A. Nakamura, T. Yamamoto, and Y. Fujimoto","Work function of polycrystalline Ag, Au and Al","J. Electron Spectrosc. Relat. Phenom.","88–91","643–648","1998","10.1016/S0368-2048(97)00236-3"),
  5:article("D. E. Eastman","Photoelectric work functions of transition, rare-earth, and noble metals","Phys. Rev. B","2","1","1970","10.1103/PhysRevB.2.1"),
  6:article("H. B. Michaelson","The work function of the elements and its periodicity","J. Appl. Phys.","48","4729–4733","1977","10.1063/1.323539"),
  7:article("P. A. Anderson","The work function of copper","Phys. Rev.","76","388","1949","10.1103/PhysRev.76.388"),
  8:article("M. Akbi and A. Lefort","Work function measurements of contact materials for industrial use","J. Phys. D: Appl. Phys.","31","1301–1308","1998","10.1088/0022-3727/31/11/003"),
  9:article("L. P. Mosteller, T. Huen, and F. Wooten","Photoelectric emission from Zn","Phys. Rev.","184","364","1969","10.1103/PhysRev.184.364"),
  10:article("L. Gaudart, P. Renucci, and R. Rivoira","Photoemission from very thin films of strontium. Action of an electric field","Phys. Rev. B","15","3078","1977","10.1103/PhysRevB.15.3078"),
  11:article("L. Gaudart and R. Rivoira","Propriétés photoélectriques des couches minces de calcium","Appl. Opt.","10","2336–2343","1971","10.1364/AO.10.002336"),
  12:article("P. A. Anderson","Work function of cadmium","Phys. Rev.","98","1739","1955","10.1103/PhysRev.98.1739"),
  13:article("N. C. Jamison and R. J. Cashman","Photoelectric properties of barium and calcium","Phys. Rev.","50","624","1936","10.1103/PhysRev.50.624"),
  14:article("R. J. Maurer","The photoelectric and optical properties of sodium and barium","Phys. Rev.","57","653","1940","10.1103/PhysRev.57.653"),
  15:article("O. Lapp and K. Neumann","Das lichtelektrische Verhalten des Kaliums im festen und flüssigen Zustand","Z. Naturforsch. A","24","596–601","1969","10.1515/zna-1969-0416"),
  16:article("P. A. Anderson","The work function of lithium","Phys. Rev.","75","1205","1949","10.1103/PhysRev.75.1205"),
  17:article("P. A. Anderson and A. L. Hunt","Work function of lead","Phys. Rev.","102","367","1956","10.1103/PhysRev.102.367"),
  18:article("H. Jupnik","Photoelectric properties of bismuth","Phys. Rev.","60","884","1941","10.1103/PhysRev.60.884"),
  19:article("R. Jaeckel and B. Wagner","Photo-electric measurement of the work function of metals and its alteration after gas adsorption","Vacuum","13","509–511","1963","10.1016/0042-207X(63)90537-2"),
  20:article("R. G. Wilson","Vacuum thermionic work functions of polycrystalline Nb, Mo, Ta, W, Re, Os, and Ir","J. Appl. Phys.","37","3170–3172","1966","10.1063/1.1703180"),
  21:article("M. Camp and S. M. A. Lecchini","The work function of polycrystalline tungsten foil","Proc. Phys. Soc.","85","815–817","1965","10.1088/0370-1328/85/4/126"),
  22:{citation:"J. van Laar and J. J. Scheer, “Photoelectric determination of the electron work function of indium,” <i>Philips Res. Rep.</i> <b>15</b>, 1–6 (1960). Abstracts and References, <i>Proc. IRE</i> <b>48</b>, 1687 (1960)."},
  23:{citation:"R. Burshtein, “Chemisorption at gas/solid and solid/electrolyte interfaces,” <i>J. Res. Inst. Catalysis, Hokkaido Univ.</i> <b>28</b>, 41–66 (1980).",url:"https://hdl.handle.net/2115/25073",link:"HUSCAP · p. 59"},
  25:article("A. W. Dweydari and C. H. B. Mee","Work function measurements on (100) and (110) surfaces of silver","Phys. Status Solidi A","27","223–230","1975","10.1002/pssa.2210270126"),
  24:{citation:"R. Garron, <i>C. R. Acad. Sci.</i> <b>258</b>, 1458 (1964).",url:"https://doi.org/10.1063/1.323539",link:"Michaelson, Ref. 40"}
};

// Keep the reported decimal places, method and surface attached to each measurement.
const crc=(value,method,approximate=false)=>({value,method,approximate,ref:1});
const baseline={
 Cs:crc("1.95","PE"),Rb:crc("2.261","PE"),K:crc("2.29","PE"),Na:crc("2.36","PE"),
 Sr:crc("2.59","TH",true),Ba:crc("2.52","TH"),Ca:crc("2.87","PE"),Li:crc("2.93","FE"),
 Y:crc("3.1","PE"),Sc:crc("3.5","PE"),Mg:crc("3.66","PE"),Hf:crc("3.9","PE"),
 Zr:crc("4.05","PE"),Cd:crc("4.08","CPD"),In:crc("4.09","PE"),Mn:crc("4.1","PE"),
 Pb:crc("4.25","PE"),Zn:crc("3.63","PE"),V:crc("4.3","PE"),Bi:crc("4.34","PE"),
 Ga:crc("4.32","PE"),Ti:crc("4.33","PE"),Ta:crc("4.25","TH"),Sn:crc("4.42","CPD"),
 Cr:crc("4.5","PE"),W:crc("4.55","CPD"),Co:crc("5.0","PE"),Pd:crc("5.22","PE"),Pt:crc("5.64","PE"),
 Ag:{value:"4.35",method:"PE",ref:4,condition:"deposited"},
 Au:{value:"5.40",method:"PE",ref:4,condition:"annealed350"},
 Al:{value:"4.30",method:"PE",ref:4,condition:"annealed350"},
 Cu:{value:"4.46",method:"CPD",ref:7,condition:"film",uncertainty:"0.03"},
 Fe:{value:"4.5",method:"PE",ref:5,via:6},Ni:{value:"5.15",method:"PE",ref:5,via:6},
 Nb:{value:"4.3",method:"PE",ref:5,via:6},Mo:{value:"4.6",method:"PE",ref:5,via:6}
};
// Derry et al., Table I. The asterisk denotes their Fig. 1 uncertainty estimate.
const recommended={
 Ag:[["100","4.36","0.05"],["111","4.53","0.07"],["110","4.10","0.15"]],
 Al:[["100","4.31","0.18",true],["111","4.32","0.06"],["110","4.23","0.13"]],
 Au:[["100","5.22","0.31",true],["111","5.33","0.06"],["110","5.16","0.22",true]],
 Cu:[["111","4.90","0.02"],["100","4.73","0.10"],["110","4.56","0.10"]],
 Fe:[["100","4.60","0.33"],["111","4.81","0.29",true],["110","5.07","0.04"]],
 Mo:[["100","4.46","0.11"],["111","4.37","0.24"],["110","4.92","0.05"]],
 Nb:[["100","4.08","0.17",true],["111","4.37","0.19",true],["110","4.63","0.17"]],
 Ni:[["100","5.17","0.11"],["111","5.24","0.07"],["110","4.72","0.13"]],
 Pd:[["100","5.48","0.23",true],["111","5.67","0.12"],["110","5.07","0.20"]],
 Pt:[["100","5.75","0.13",false,"1×1"],["100","5.67","0.14",false,"5×1"],["111","5.91","0.08"],["110","5.53","0.13"]],
 Ta:[["100","4.10","0.25",true],["111","3.50","0.21",true],["110","4.74","0.09"]],
 W:[["100","4.70","0.06"],["111","4.44","0.03"],["110","5.44","0.14"],["211","4.84","0.07"]]
};
const extra={
 Zn:[{...crc("4.9","CPD",true),condition:"cpd"}],
 Ag:[{value:"4.64",method:"PE",ref:4,condition:"annealed500"}],
 Cu:[{id:"112",face:"(112)",value:"4.53",ref:3,method:"PE",uncertainty:"0.03"}],
 Mo:[["112","4.36","PE"],["114","4.50","PE"],["332","4.55","PE"]],
 Nb:[["112","4.63","TH"],["113","4.29","TH"],["116","3.95","TH"],["310","4.18","TH"]],
 Pt:[["320","5.22","FE"],["331","5.12","FE"]],
 W:[["113","4.46","FE"],["116","4.32","TH"]]
};
// Initial samples selected by specimen and method, never by the midpoint of a range.
const contactSample=(value,temperature)=>({value,temperature,ref:8,method:"PE",condition:"contact",uncertainty:"0.03"});
const additional={
 Sr:[{ref:10,condition:"thick",method:"PE",value:"2.64"}],
 Zn:[contactSample("4.35",294),{ref:9,id:"0001",face:"(0001)",method:"PE",value:"3.63"}],
 Ag:[contactSample("4.26",296)],
 Sn:[contactSample("4.42",299)],
 Ca:[{ref:11,condition:"thick",method:"PE",value:"2.87",uncertainty:"0.06"}],
 Cd:[{ref:12,condition:"onTa",method:"CPD",value:"4.08",uncertainty:"0.02"}],
 Ba:[{ref:13,condition:"distilled",method:"PE",value:"2.520"}],
 Na:[{ref:14,condition:"optical",method:"PE",value:"2.28"}],
 K:[{ref:15,condition:"texture",method:"PE",value:"2.39",uncertainty:"0.01"}],
 Li:[{ref:16,condition:"vsBa",method:"CPD",value:"2.49",uncertainty:"0.02"}],
 Pb:[{ref:17,condition:"vsBa",method:"CPD",value:"4.00",uncertainty:"0.02"}],
 Ta:[{ref:19,condition:"foil",method:"PE",value:"4.3",uncertainty:"0.1"}],
 Pd:[{ref:19,condition:"foil",method:"PE",value:"4.6",uncertainty:"0.15"},{ref:19,condition:"film",method:"PE",value:"4.95",uncertainty:"0.05"}],
 W:[{ref:21,condition:"ribbon",method:"TE",value:"4.55",uncertainty:"0.01"}]
};
// Michaelson, Table III, p. 4731. The last column refers to that paper's own bibliography.
const preferred={
 Cu:["4.65",9],Al:["4.28",16],Au:["5.1",8],Zn:["4.33",21],
 Ag:["4.26",14],Sr:["2.59",53]
};
const filmCheck=[[5,6],"多結晶膜の光電測定。Michaelson 表III（同表の文献8）に採用された Eastman の値。","Eastman’s photoelectric value for polycrystalline films, selected in Michaelson’s Table III (its Ref. 8)."];
const crcFilm=[[1,6,5],"CRC の多結晶値が Michaelson 表III の推奨値と一致。原測定は Eastman の多結晶膜。","CRC agrees with Michaelson’s Table III, which cites Eastman’s polycrystalline films."];
export const review={
 Cs:[[1,6],"CRC の多結晶光電値を採用。表III は 2.14 eV。CRC の原測定は未確認。","CRC polycrystal, photoemission. Table III gives 2.14 eV. CRC’s original measurement remains unverified."],
 Rb:[[1,6],"CRC の多結晶光電値を採用。表III の 2.16 eV は信頼性未確認。CRC の原測定も未確認。","CRC polycrystal, photoemission. Table III flags 2.16 eV as uncertain. CRC’s original measurement remains unverified."],
 K:[[1,6,15],"CRC の多結晶値は表III の 2.30 eV と近い。(110) 優先配向膜は別試料。","CRC polycrystal agrees closely with 2.30 eV in Table III. The (110)-textured film is a separate specimen."],
 Na:[[1,6,14],"CRC の多結晶値を優先。表III は 2.75 eV、Maurer の光電測定は 2.28 eV。","Prefer the CRC polycrystal. Table III gives 2.75 eV and Maurer reports 2.28 eV."],
 Li:[[1,6,16],"CRC の多結晶の電界放出値は表III の 2.9 eV と整合。","CRC field emission from a polycrystal agrees with 2.9 eV in Table III."],
 Sr:[[6,1,10],"表III の多結晶推奨値。CRC では同値を概算として掲載。石英上の膜は 2.64 eV。","Table III polycrystal recommendation. CRC marks the same number as approximate. The film on quartz gives 2.64 eV."],
 Ba:[[1,13],"CRC の多結晶値を採用。室温の蒸留試料でも 2.520 eV。","CRC polycrystal, corroborated by 2.520 eV for distilled Ba at room temperature."],
 Ca:[[1,6,11],"CRC の多結晶値が表III と一致。石英上で膜厚 10 nm 超の値とも一致。","CRC polycrystal agrees with Table III and with films thicker than 10 nm on quartz."],
 Cd:[[1,12],"CRC の多結晶値を採用。Ta 上の蒸着膜でも同じ接触電位差法で一致。","CRC polycrystal, confirmed by contact-potential measurements on a film on Ta."],
 In:[[1,22],"CRC の多結晶値は抄録集の 4.08 ± 0.01 eV と整合。","CRC polycrystal agrees with 4.08 ± 0.01 eV in the abstract compilation."],
 Mg:[[1,6,24],"CRC の多結晶値。表III でも同値だが信頼性未確認。原著の数値は未確認。","CRC polycrystal. Table III flags the same value as uncertain. Original number unverified."],
 Ga:[[1,23],"CRC の多結晶光電値を採用。総説の 4.39 eV は真空中の電位差測定。","CRC polycrystal, photoemission. The review quotes 4.39 eV from a vacuum potential-difference measurement."],
 Bi:[[1,18],"CRC の多結晶値を優先。ガラス上の蒸着膜は 4.22–4.25 eV。","Prefer the CRC polycrystal. Films on glass gave 4.22–4.25 eV."],
 Pb:[[1,6,17],"CRC の多結晶光電値が表III と一致。Ba 基準の蒸着膜とは区別。","CRC polycrystal agrees with Table III. The Ba-referenced film is a separate sample."],
 Zn:[[6,8,1,9],"表III の多結晶値は信頼性未確認だが、高純度試料の 4.35 ± 0.03 eV と整合するため暫定採用。CRC の多結晶光電値は 3.63 eV。","Provisional Table III polycrystal value. Flagged as uncertain, it agrees with 4.35 ± 0.03 eV on high-purity Zn. CRC reports 3.63 eV for polycrystalline Zn by photoemission."],
 Sn:[[1,8],"CRC の多結晶の接触電位差測定値を採用。純度 99.99% の光電測定でも一致。","CRC polycrystal, contact potential. Photoemission on 99.99% pure Sn gives the same result."],
 Ag:[[6,25,8],"表III の多結晶推奨値。石英上の厚い多結晶膜で 4.26 ± 0.02 eV。高純度試料とも一致。","Table III polycrystal recommendation. A thick polycrystalline film on quartz gave 4.26 ± 0.02 eV, consistent with high-purity Ag."],
 Cu:[[6,2,7],"表III の多結晶推奨値を採用。(111) 面の 4.90 eV と蒸着膜の 4.46 eV は個別に選択できる。","Table III polycrystal recommendation. The (111) face at 4.90 eV and the film at 4.46 eV remain separate options."],
 Al:[[6,4],"表III の多結晶推奨値を優先。(111) 優先配向膜の 350 °C 焼鈍後は 4.30 eV。","Prefer the Table III polycrystal recommendation. The (111)-textured film gave 4.30 eV after annealing at 350 °C."],
 Au:[[6,5,4],"表III が採用した Eastman の多結晶膜の値。350 °C 焼鈍後の (111) 優先配向膜は 5.40 eV。","Eastman’s polycrystalline film as selected in Table III. The (111)-textured film gave 5.40 eV after annealing at 350 °C."],
 Ta:[[1,6,20,19],"CRC の多結晶値が表III と一致。箔の 4.3 ± 0.1 eV とも整合。","CRC polycrystal agrees with Table III and with 4.3 ± 0.1 eV for foil."],
 W:[[1,6,21],"CRC の多結晶値が表III と一致。多結晶リボンの熱電子放出でも同値。","CRC polycrystal agrees with Table III and thermionic emission from polycrystalline ribbon."],
 Pd:[[1,19],"箔と蒸着膜で値が異なるため、CRC の多結晶値を採用。","Prefer the CRC polycrystal given the difference between foil and film."],
 Pt:[[1,5,6],"CRC の多結晶値は表III の多結晶膜の 5.65 eV と整合。","CRC polycrystal agrees with 5.65 eV for polycrystalline films in Table III."],
 Sc:crcFilm,Ti:crcFilm,V:crcFilm,Cr:crcFilm,Mn:crcFilm,Co:crcFilm,Y:crcFilm,Zr:crcFilm,Hf:crcFilm,
 Fe:filmCheck,Ni:filmCheck,Nb:filmCheck,Mo:filmCheck
};
export const metals=records.map(([symbol,en,ja])=>{
 const base=baseline[symbol];
 const planes=(recommended[symbol]||[]).map(([hkl,value,uncertainty,estimated,reconstruction])=>({
  id:hkl+(reconstruction?"-"+reconstruction.replace("×","x"):""),
  face:`(${hkl})`+(reconstruction?" "+reconstruction:""),value,uncertainty,estimated,ref:2,method:"review"
 }));
 const others=(extra[symbol]||[]).map(row=>Array.isArray(row)?
   {...crc(row[1],row[2]),id:row[0],face:`(${row[0]})`}:row);
 const samples=[base,...planes,...others,...(additional[symbol]||[])].map(item=>({...item,
   key:`wf-${symbol}-${item.id||item.condition||"poly"}`,display:item.value,value:Number(item.value)}));
 // Append newly included recommendations to preserve existing sample URLs and indices.
 if(preferred[symbol]){
  const [display,original]=preferred[symbol];
  samples.push({key:"wf-"+symbol+"-preferred",display,value:Number(display),ref:6,original,
    method:symbol==="Sr"?"TE":"PE",...(symbol==="Ag"?{uncertainty:"0.02",primary:25}:{})});
 }
 const initial=preferred[symbol]?samples.length-1:0;
 const points=samples.map(x=>x.value);
 return {symbol,en,ja,min:Math.min(...points),max:Math.max(...points),approximate:!!samples[initial].approximate,
  initial,source:references[samples[initial].ref].url,samples,faces:samples.filter(x=>x.face)};
});

export const metalBySymbol = Object.fromEntries(metals.map(metal => [metal.symbol, metal]));

// Ioffe NSM Archive. Affinity is held fixed at its nominal 300 K value.
// Band-gap parameters: E0 (eV), alpha (eV/K), beta (K). Temperature is kelvin.
export const semiconductors = {
  Si: {ja:"シリコン", en:"Silicon", affinity:4.05, E0:1.17, alpha:4.73e-4, beta:636},
  Ge: {ja:"ゲルマニウム", en:"Germanium", affinity:4.0, E0:0.742, alpha:4.8e-4, beta:235},
  GaAs: {ja:"ヒ化ガリウム", en:"Gallium arsenide", affinity:4.07, E0:1.519, alpha:5.405e-4, beta:204},
};
export const semiconductorSource = (symbol, filename = "bandstr") =>
  "https://www.ioffe.ru/SVA/NSM/Semicond/" + symbol + "/" + filename + ".html";
