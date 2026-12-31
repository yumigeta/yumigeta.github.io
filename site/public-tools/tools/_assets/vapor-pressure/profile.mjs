// Extra intervals for the vapor pressure tool. Keep the original source
// tables, validity ranges and the electrode calculator independently usable.
// Temperatures in K. Internal p is log10(P / Pa).
// References are numbered as in method.mjs.
export const fixedPoints = {
  // T, P (Pa), reference. Normal hydrogen, not equilibrium hydrogen.
  H: [13.957, 7357.83, 9], N: [63.151, 12519.8, 9], O: [54.361, 146.278, 9],
  Ne: [24.56, 43417.2, 9], Ar: [83.806, 68892.5, 9],
  Kr: [115.77, 73502.8, 9], Xe: [161.4, 81747.8, 9],
  F: [53.4811, 238.81, 9], Cl: [172.1712, 1381.0021, 9],
  Br: [265.9, 5800, 10], I: [386.6, 12100, 10], Hg: [234.3, .000165, 10],
  He: [2.1768, 5041.8, 11], // ⁴He lambda point, no solid.
  S: [388.326, 2.4437, 14], // β–liquid–vapor
};

// [12], kJ per mole of atoms. Use only a specified vapor species. Account
// for stoichiometry when converting to one mole of gas (P4, Te2 etc.).
const fusionKJ = {
  B:50, Mg:8.7, Ca:8.54, Sr:8, Cr:20.5, Mo:36, Tc:23,
  Ge:31.8, Te:17.5, Pm:7.7, Sm:8.6, Tm:16.8, Yb:7.7,
  Ta:36, W:35, Re:33, Os:31, Ir:26, At:6, Fr:2, Ra:8, Ac:14,
};
// Transition enthalpies in kJ per mole of gas. White P is tabulated per
// mole of P atoms in [5], while its vapor is P4. [13] uses moles of N2/O2.
const solidTransitions = {
  P: [[195.4, 4 * .521, 5]],
  N: [[35.62, .24, 13]],
  O: [[23.89, .094, 13], [43.8, .74, 13]],
};
const R = 8.314462618;
const startOf = s => ({ t:s.start, p:s.low });
const endOf = s => ({ t:s.end, p:s.high });
const slope = (a,b) => (b.p-a.p) / (1/a.t-1/b.t);

function estimate(row, a, b, method, ref) {
  return { id:row.id, source:row.source, sourceId:row.sourceId, phase:row.phase, table:row.table,
    start:a.t, end:b.t, low:a.p, high:b.p, a, b, method, ref, estimated:true };
}

// The old clipping operation could terminate two overlapping sources at
// identical pressures but different temperatures (or vice versa). Rebuild
// only the partial interval from the formula endpoint to the nearest table
// observation, never altering a measured node or the fit. Require agreement
// within 0.12 decade and a positive local slope within a factor of two.
function joinFit(rows, fit, right, logPa) {
  const index = rows.indexOf(fit) + (right ? 1 : -1);
  const next = rows[index];
  if (!next || next.fit || next.phase !== fit.phase || next.a.t === next.b.t) return;
  const edge = right ? endOf(fit) : startOf(fit);
  if (edge.t < next.a.t || edge.t > next.b.t) return;
  const delta = Math.abs(logPa(next,edge.t)-edge.p);
  if (delta < 1e-10 || delta > .12) return;
  const a = right ? edge : next.a, b = right ? next.b : edge;
  if (b.t <= a.t || b.p <= a.p) return;
  const ratio = slope(a,b)/slope(next.a,next.b);
  if (ratio < .5 || ratio > 2) return;
  // A table pair may be split at one or both source-range boundaries.
  const same = row => row?.a === next.a && row?.b === next.b;
  let first = index, last = index;
  while (same(rows[first-1])) first--;
  while (same(rows[last+1])) last++;
  rows.splice(first,last-first+1,estimate(next,a,b,"junction","1, 2"));
}

// Find a common pressure at a transition. With u=1/T, the difference
// between the absolute slopes on the two sides is ΔH/(R ln 10) per mole
// of vapor. Fit each side separately, retaining both tabulated endpoints.
function transitionNode(a,b,t,heat,ref,method) {
  const du1 = 1/a.t - 1/t, du2 = 1/t - 1/b.t;
  const jump = 1000 * heat / (R * Math.LN10);
  const second = (b.p - a.p - jump*du1) / (du1 + du2);
  return second > 0 ? { t, p:b.p - second*du2, method, ref } : null;
}

function meltNode(id, prop, a, b, table) {
  const t = prop.melt;
  if (!(a.t < t && t < b.t)) return null;
  if (id === "P") return transitionNode(a,b,t,4 * .659,5,"fusion");
  if (fusionKJ[id] && prop.gasType !== "total") {
    const atoms = Number(prop.gas.match(/\d+$/)?.[0] ?? 1);
    return transitionNode(a,b,t,fusionKJ[id]*atoms,12,"fusion");
  }
  // A total pressure may include several vapor species. Use effective
  // slopes only when two points on EACH side support them and the predicted
  // change across the interval agrees within 0.10 decade.
  if (prop.gasType !== "total") return null;
  const before = table.find(s => s.b.t === a.t && s.phase === "sol" && s.a.t < s.b.t);
  const after = table.find(s => s.a.t === b.t && s.phase === "liq" && s.a.t < s.b.t);
  if (!before || !after) return null;
  const ds = slope(before.a,before.b)*(1/a.t-1/t), dl = slope(after.a,after.b)*(1/t-1/b.t);
  if (Math.abs(ds + dl - (b.p-a.p)) > .1) return null;
  return { t, p:a.p + (b.p-a.p)*ds/(ds+dl), method:"local", ref:2 };
}

// At a neighboring phase divider, the table sometimes has no overlapping
// same-phase pair. Use only adjacent in-phase endpoints if the measured
// local slopes on BOTH sides agree with the secant to within 20%.
function shortJoin(left,right,a,b,prop) {
  if (left.phase !== right.phase || b.p-a.p > .2 ||
      [prop.melt,...prop.transitions].some(t=>a.t<t && t<b.t)) return [];
  const secant = slope(a,b);
  for (const row of [left,right]) {
    const { fit } = row;
    const t = row === left ? a.t : b.t;
    // Analytic derivative of log10(P) with respect to -1/T.
    const rate = fit ? -fit[4] + fit[5]*t/Math.LN10 + fit[6]*t*t/1000 : slope(row.a,row.b);
    if (!(secant >= .8*rate && secant <= 1.2*rate)) return [];
  }
  return [estimate(left.fit ? right : left,a,b,"junction","1, 2")];
}

function boundary(left, right, prop, table) {
  const id = left.id;
  const lambda = id === "He";
  const a = endOf(left), b = startOf(right);
  if (b.t-a.t <= 1e-8 || b.p-a.p <= 1e-9) return [];
  if (left.phase === right.phase && left.source !== right.source && (left.fit || right.fit)) {
    return shortJoin(left,right,a,b,prop);
  }

  // A tabulated liquid point may immediately follow an existing melting
  // pressure from the solid fit. Only use it if the liquid slope agrees
  // with the subsequent liquid interval. Exclude Ru's conflicting phases.
  if (left.fit && a.t === prop.melt && id !== "Ru" && right.phase === "liq" && b.t === right.a?.t && right.b.t > b.t) {
    const ratio = slope(a,b)/slope(right.a,right.b);
    if (ratio >= .8 && ratio <= 1.2) return [estimate(right,a,b,"junction","1, 2")];
    return [];
  }
  // One pressure decade means successive populated columns. No missing
  // column, unreported temperature, or multiple phase change can be bridged.
  if (left.fit || right.fit || left.source !== right.source ||
      Math.abs(b.p-a.p-1)>1e-9 || !table.some(s=>s.b.t===a.t) || !table.some(s=>s.a.t===b.t)) return [];
  let node;
  if (left.phase === "sol" && right.phase === "sol") {
    const change = solidTransitions[id]?.find(([t]) => a.t<t && t<b.t);
    if (id === "S") node = {t:368.39, p:Math.log10(.4868), method:"triple", ref:14};
    else if (change) node = transitionNode(a,b,...change,"transition");
  } else if (!lambda && (left.phase !== "sol" || right.phase !== "liq" ||
      prop.transitions.some(t=>t>a.t && t<b.t))) {
    return [];
  } else if (fixedPoints[id]) {
    const [t,pa,ref] = fixedPoints[id];
    node = { t, p:Math.log10(pa), method:lambda ? "lambda" : "triple", ref };
  } else if (b.t === prop.melt) {
    return [estimate(left,a,b,"boundary",2)];
  } else {
    node = meltNode(id,prop,a,b,table);
  }
  if (!node || !(a.t < node.t && node.t < b.t && a.p < node.p && node.p < b.p)) return [];
  const { method, ref } = node;
  const high = estimate(right,node,b,method,ref);
  return [estimate(left,a,node,method,ref), high];
}

// Cl₂ at 173 K is below the triple pressure. F₂ at 52.2 K is a
// supercooled liquid extrapolation. Neither can anchor a stable phase.
function halogenProfile(rows, prop) {
  const id = rows[0].id;
  const [t,pa,ref] = fixedPoints[id];
  const node = {t,p:Math.log10(pa),method:"triple",ref};
  const solid = rows.filter(s => s.phase==="sol" && s.start!==s.end);
  const liquid = rows.filter(s => s.phase==="liq" && s.low>node.p);
  const right = liquid[0], b = startOf(right);
  if (id === "F") {
    // β-F₂ only. Add ΔHfus per mole F₂ [17] to the local vaporization heat.
    const lower = prop.transitions[0];
    const rate = slope(node,b) + 510/(R*Math.LN10);
    const a = {t:lower,p:node.p-rate*(1/lower-1/t)};
    solid.push(estimate(rows[0],a,node,"sublimation","8, 9, 17"));
  } else {
    const left = solid.at(-1);
    solid.push(estimate(left,endOf(left),node,"triple",ref));
  }
  return [...solid,estimate(right,node,b,"triple",ref),...liquid];
}

export function buildProfile(original, fits, table, prop, logPa) {
  if (prop.symbol==="Cl" || prop.symbol==="F") return halogenProfile(original,prop);
  const rows = original.slice();
  if (fits.length) {
    joinFit(rows,fits[0],false,logPa);
    joinFit(rows,fits.at(-1),true,logPa);
  }
  const result = [];
  for (let i=0; i<rows.length; i++) {
    if (i) result.push(...boundary(rows[i-1],rows[i],prop,table));
    result.push(rows[i]);
  }
  return result;
}
