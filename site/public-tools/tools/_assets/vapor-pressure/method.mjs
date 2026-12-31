import { chartSegments as segments, properties } from "./model.mjs";
const root = document.querySelector('[data-material-tool="vapor-pressure"]');
const article = document.createElement("template");
article.innerHTML = `<article class="vp-method">
  <h1 class="mt-title"><span class="i18n-ja">蒸気圧のデータと計算方法</span><span class="i18n-en">Vapor Pressure Data and Methods</span></h1>
  <p><a href="./"><span class="i18n-ja">← 元素の蒸気圧曲線</span><span class="i18n-en">← Element vapor pressure curves</span></a></p>

  <section>
    <h2><span class="i18n-ja">蒸気圧の計算</span><span class="i18n-en">Vapor pressure calculation</span></h2>
    <p class="i18n-ja">金属の平衡蒸気圧 <i>P</i>（Pa）は Alcock らの経験式 [1, 3] で求める。<i>T</i> は絶対温度（K）。</p>
    <p class="i18n-en">For metals, the Alcock equation [1, 3] takes priority within each phase’s temperature range. <i>P</i> is the equilibrium vapor pressure in Pa and <i>T</i> the temperature in K.</p>
    <p class="vp-eq">log₁₀ <i>P</i> = 5.006 + <i>A</i> + <i>B</i>/<i>T</i> + <i>C</i> log₁₀ <i>T</i> + <i>DT</i>/1000</p>
    <p class="i18n-ja">各相の適用温度内で圧力が 10⁻¹⁰～10² Pa の場合は、原表より経験式を優先する。係数は文献 [1] の表2（W の 2350 K 超は表3）を使い、温度は二分法で逆算する。</p>
    <p class="i18n-en">The fit covers 10⁻¹⁰–10² Pa. Coefficients follow Table 2 of [1], or Table 3 for W above 2350 K. Bisection gives the temperature at a specified pressure.</p>
    <p class="i18n-ja">原表 [2, 8] の隣り合う2点が同じ相なら、1/<i>T</i> に対して log₁₀ <i>P</i> を直線補間する。相境界の圧力は三重点や転移熱から求める [5, 9–14]。</p>
    <p class="i18n-en">Between adjacent points in the same phase [2, 8], log₁₀ <i>P</i> varies linearly with 1/<i>T</i>. Interpolation on either side of a phase change uses triple points or transition enthalpies [5, 9–14].</p>
  </section>
  <section>
    <h2><span class="i18n-ja">図と表の見方</span><span class="i18n-en">Chart and table key</span></h2>
    <p class="i18n-ja"><strong>実線</strong>は経験式の適用範囲と文献で確認した温度範囲を示し、補間値を含む。<strong>破線・†</strong>は推定・外挿、元データの範囲外、または範囲不明の区間を示す。</p>
    <p class="i18n-en"><strong>Solid lines</strong> cover valid fits and documented temperature ranges, including interpolation. <strong>Dashed lines and †</strong> mark estimates, extrapolations and values outside known ranges or with no documented range.</p>
    <p class="i18n-ja">○ は融点 [2, 4, 8]、◇ は通常沸点 [2, 8]。「融点まで」＝ 融点 − 温度。融点では「固液」、融点と曲線の相境界の間では「境界」と表示する。</p>
    <p class="i18n-en">○ marks the melting point [2, 4, 8] and ◇ the normal boiling point [2, 8]. “To melt” is the melting point minus the temperature. “S/L” marks the melting point and “Limit” the interval between it and the curve’s phase boundary.</p>
  </section>
  <section>
    <h2 id="vp-ranges"><span class="i18n-ja">元素ごとの使用範囲</span><span class="i18n-en">Ranges used for each element</span></h2>
    <p class="i18n-ja">温度の単位は K。「元範囲」は原表 [2, 8] のデータ範囲。「採用区間」の角括弧内は温度範囲の根拠となる文献番号。Σ は全蒸気圧、丸括弧内は推定値。</p>
    <p class="i18n-en">Temperatures are in K. Source ranges follow Table I of [2] or [8]. Bracketed references identify supporting temperature data. Σ denotes total vapor pressure. Parentheses mark estimates.</p>
    <div class="vp-data-scroll" tabindex="0" role="region" aria-labelledby="vp-ranges">
      <table id="vp-data-table"><thead></thead><tbody></tbody></table>
    </div>
  </section>
  <section>
    <h2><span class="i18n-ja">参考文献</span><span class="i18n-en">References</span></h2>
    <ol class="vp-refs">
      <li>C. B. Alcock, V. P. Itkin, and M. K. Horrigan, “Vapour Pressure Equations for the Metallic Elements: 298–2500K,” <i>Canadian Metallurgical Quarterly</i> <strong>23</strong>, 309–313 (1984). <a href="https://doi.org/10.1179/cmq.1984.23.3.309">doi:10.1179/cmq.1984.23.3.309</a></li>
      <li>R. E. Honig and D. A. Kramer, “Vapor Pressure Data for the Solid and Liquid Elements,” <i>RCA Review</i> <strong>30</strong>, 285–305 (1969). <a href="https://www.worldradiohistory.com/ARCHIVE-RCA/RCA-Review/RCA-Review-1969-06a.pdf#page=81">RCA Review, June 1969</a></li>
      <li>C. B. Alcock, “Vapor Pressure of the Metallic Elements,” <i>CRC Handbook of Chemistry and Physics</i>, <a href="https://physics.nyu.edu/kentlab/How_to/ChemicalInfo/VaporPressure/Pressure.pdf">coefficient tables archived at New York University</a>.</li>
      <li>Bowserinator and contributors, <a href="https://github.com/Bowserinator/Periodic-Table-JSON"><i>Periodic Table JSON</i></a>, element names and melting temperatures.</li>
      <li>M. W. Chase, Jr., <i>NIST-JANAF Thermochemical Tables</i>, 4th ed., <i>Journal of Physical and Chemical Reference Data</i>, Monograph <strong>9</strong>, 1–1951 (1998). <a href="https://janaf.nist.gov/pdf/JANAF-FourthEd-1998-Phosphorus.pdf#page=5">Phosphorus</a> · <a href="https://janaf.nist.gov/pdf/JANAF-FourthEd-1998-Sulfur.pdf#page=2">Sulfur</a></li>
      <li>R. E. Honig, “Vapor Pressure Data for the Solid and Liquid Elements,” <i>RCA Review</i> <strong>23</strong>, 567–586 (1962). <a href="https://www.worldradiohistory.com/ARCHIVE-RCA/RCA-Review/RCA-Review-1962-Dec-1.pdf#page=121">Table I, p. 575</a></li>
      <li>P. Angelini and H. L. Adair, “<a href="https://digital.library.unt.edu/ark:/67531/metadc1023550/">Preparation and Determination of the Melting Point and Phase Transformation Temperatures of ¹⁴⁷Pm Metal</a>,” Oak Ridge National Laboratory (1974).</li>
      <li>R. E. Honig and H. O. Hook, “Vapor Pressure Data for Some Common Gases,” <i>RCA Review</i> <strong>21</strong>, 360–368 (1960). <a href="https://www.rsp-italy.it/Electronics/Magazines/RCA%20Review/_contents/RCA%20Review%201960-09.pdf#page=64">RCA Review, September 1960</a></li>
      <li>CoolProp, triple-point temperatures and pressures. <a href="https://coolprop.org/fluid_properties/fluids/Hydrogen.html">H₂</a> · <a href="https://coolprop.org/fluid_properties/fluids/Nitrogen.html">N₂</a> · <a href="https://coolprop.org/fluid_properties/fluids/Oxygen.html">O₂</a> · <a href="https://coolprop.org/fluid_properties/fluids/Neon.html">Ne</a> · <a href="https://coolprop.org/fluid_properties/fluids/Argon.html">Ar</a> · <a href="https://coolprop.org/fluid_properties/fluids/Krypton.html">Kr</a> · <a href="https://coolprop.org/fluid_properties/fluids/Xenon.html">Xe</a> · <a href="https://coolprop.org/fluid_properties/fluids/Fluorine.html">F₂</a> · <a href="https://coolprop.org/fluid_properties/fluids/Chlorine.html">Cl₂</a>.</li>
      <li>PSE-Info, <a href="https://pse-info.de/en/scale/temp_triple">Triple point</a> (Br₂, I₂, Hg).</li>
      <li>V. D. Arp, R. D. McCarty, and D. G. Friend, <a href="https://www.nist.gov/publications/thermophysical-properties-helium-4-08-1500-k-pressures-2000-mpa">Thermophysical Properties of Helium-4 from 0.8 to 1500 K with Pressures to 2000 MPa</a>, NIST Technical Note <strong>1334</strong>.</li>
      <li>Reade, <a href="https://reade.com/wp-content/uploads/2023/09/Materials-Science-Toolkit_Final-Full-Version_08.23.pdf#page=6">Heat of Fusion of the Elements</a>, <i>Materials Science Toolkit</i>, 6–7.</li>
      <li>H. Shakeel, H. Wei, and J. M. Pomeroy, “Measurements of enthalpy of sublimation of Ne, N₂, O₂, Ar, CO₂, Kr, Xe, and H₂O using a double paddle oscillator,” <i>The Journal of Chemical Thermodynamics</i> <strong>118</strong>, 127–138 (2018). <a href="https://doi.org/10.1016/j.jct.2017.11.004">doi:10.1016/j.jct.2017.11.004</a></li>
      <li>R. A. Marriott and H. H. Wan, “Standard values of fugacity for sulfur which are self-consistent with the low-pressure phase diagram,” <i>The Journal of Chemical Thermodynamics</i> <strong>43</strong>, 1224–1228 (2011). <a href="https://doi.org/10.1016/j.jct.2011.03.008">doi:10.1016/j.jct.2011.03.008</a></li>
      <li><a href="https://api.drum.lib.umd.edu/server/api/core/bitstreams/c949cde2-73e5-49fb-8bdf-1d7d443d2bef/content#page=34">J. T. Ticey, University of Maryland (2015), §1.3.3</a>, orthorhombic sulfur, refs. 40–44 (1934–1964).</li>
      <li><a href="https://srd.nist.gov/NSRDS/NSRDS-NBS61-II.pdf#page=199">NSRDS-NBS 61, Part II, p. 192, Table 19.12</a>, ref. 55, W. A. West and A. W. C. Menzies, <a href="https://doi.org/10.1021/j150306a002">J. Phys. Chem. 33, 1880–1892 (1929)</a>.</li>
      <li><a href="https://pubs.usgs.gov/bul/2131/report.pdf#page=92">USGS Bulletin 2131, p. 86</a>, F₂, enthalpy of fusion.</li>
      <li><a href="https://library.sciencemadness.org/library/books/ATBOIC/atboic_vi_ii_phosphorus.pdf#page=54">The Vapour Pressures of Liquid Phosphorus</a>, p. 22, tables (a) and (b).</li>
      <li><a href="https://www.govinfo.gov/content/pkg/GOVPUB-C13-16cf1d9f0c247008262065f7cf144b3e/pdf/GOVPUB-C13-16cf1d9f0c247008262065f7cf144b3e.pdf#page=97">Selected Properties of Hydrogen</a>, §2.2.30, normal hydrogen.</li>
      <li>NIST Chemistry WebBook, Antoine coefficients, <i>P</i> in bar, <i>T</i> in K. <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C1333740&amp;Mask=4#ANTOINE">H</a> · <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7727379&amp;Mask=4#ANTOINE">N</a> · <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7782447&amp;Mask=4#ANTOINE">O</a> · <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7782414&amp;Mask=4#ANTOINE">F</a> · <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440371&amp;Mask=4#ANTOINE">Ar</a> · <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440633&amp;Mask=4#ANTOINE">Xe</a> · <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7782505&amp;Mask=4#ANTOINE">Cl</a> · <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7726956&amp;Mask=4#ANTOINE">Br</a> · <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7553562&amp;Mask=4#ANTOINE">I</a> · <a href="https://webbook.nist.gov/cgi/cbook.cgi?ID=C7440360&amp;Mask=4#ANTOINE">Sb</a></li>
      <li><a href="https://repository.gatech.edu/bitstreams/3b16b36e-0022-4035-b21f-a0bba98886b4/download">Georgia Tech, solid argon and nitrogen</a>, Tables 13, 16, 22 and 24.</li>
      <li><a href="https://repository.gatech.edu/bitstreams/094799a6-3d0f-44c6-86f1-7bdc7f92b72f/download#page=104">Georgia Tech, Technical Report 2, Project A-593</a>, solid oxygen, Fig. 2.</li>
      <li><a href="https://doi.org/10.1063/1.1677907">Vapor Pressures of Isotopic Krypton Mixtures</a>, normal krypton, 94–130 K.</li>
      <li><a href="https://doi.org/10.1021/ja01527a005">The Entropy of Iodine</a>, Table III (1959).</li>
      <li><a href="https://doi.org/10.1016/j.tca.2019.178480">The vapor pressure of Se and SeO₂ measurement using thermogravimetric analysis</a>, elemental Se only.</li>
      <li><a href="https://www.mdpi.com/2673-7264/1/2/17">Thermochemistry of Polonium Evaporation from LBE</a>, pure metallic Po, Abakumov and Ershova.</li>
      <li><a href="https://doi.org/10.1039/TF9363201026">The vapour pressure of red phosphorus</a> (1936).</li>
    </ol>
  </section>
  <p><a href="./"><span class="i18n-ja">← 元素の蒸気圧曲線</span><span class="i18n-en">← Element vapor pressure curves</span></a></p>
</article>`;
root.replaceChildren(article.content, root.querySelector(".mt-back"));
document.title = document.title.replace(/^[^|]+/, root.querySelector("h1").innerText + " ");
for (const link of document.querySelectorAll(".lang-option")) link.search = "?view=method";
const ja = document.documentElement.lang === "ja";
const t = (jp, en) => ja ? jp : en;
const table = document.querySelector("#vp-data-table");
const heads = [
  t("元素","Element"),t("経験式 [1, 3]","Fit [1, 3]"),t("原表","Table"),t("採用区間","Intervals"),
  t("掲載範囲","Listed"),t("元範囲","Source range"),t("気相","Vapor"),t("相転移","Transition"),
  t("融点","Melting"),t("通常沸点・昇華","Boiling or sub."),
];
table.tHead.innerHTML = "<tr>" + heads.map(label => '<th scope="col">' + label + "</th>").join("") + "</tr>";
const special = { P: t("白リン", "White P"), "P-red": t("赤リン", "Red P") };
const mark = (value, estimated) => !value ? "—" : estimated ? "(" + value + ")" : value;
function intervals(id, source) {
  const ranges = [];
  for (const s of segments[id].filter(s => s.source === source)) {
    const prev = ranges.at(-1);
    if (prev && prev.end === s.start && prev.estimated === s.estimated && prev.phase === s.phase &&
        prev.measurementRef === s.measurementRef &&
        (prev.method === s.method || !s.estimated) && !(s.a?.method && s.a.t === s.start)) prev.end = s.end;
    else ranges.push({ ...s });
  }
  return ranges.map(({phase,start,end,estimated,measurementRef}) => {
    const name = phase === "sol" ? t("固", "s") : t("液", "l");
    const format = value => Number(value.toFixed(source === "HonigHook" || id === "S" ? 4 : 2));
    const limits = start === end ? start : format(start) + "–" + format(end);
    return name + " " + limits + (estimated ? "†" : measurementRef ? " [" + measurementRef + "]" : "");
  }).join("<br>") || "—";
}
const rows = Object.entries(properties).sort(([,a],[,b]) => a.atomicNumber - b.atomicNumber);
table.tBodies[0].innerHTML = rows.map(([id,prop]) => {
  const h = prop.hook ?? prop.honig;
  const source = h?.original?.join("–") ?? (h?.estimate === "all" ?
    (h.singleK ? h.singleK + " · " : "") + t("推定", "Est.") : t("未確認", "Unknown"));
  const cells = [
    intervals(id,"Alcock"), prop.hook ? "[8]" : h ? "[2]" : "—",
    intervals(id,prop.hook ? "HonigHook" : "Honig"),
    h ? h.kelvin.find(k => k != null) + "–" + h.kelvin.findLast(k => k != null) : "—",
    h ? source : "—", h ? h.gas.replace(/\d/g,n=>"₀₁₂₃₄₅₆₇₈₉"[n]) : "—",
    prop.transitions.join(", ") || "—", mark(prop.melt, prop.meltEstimated), prop.sub ? t("昇華 ", "sub. ") + prop.sub : mark(prop.boil,prop.boilEstimated),
  ];
  return '<tr><th scope="row">' + (special[id] ?? id) + "</th>" + cells.map(value=>"<td>"+value+"</td>").join("") + "</tr>";
}).join("");
