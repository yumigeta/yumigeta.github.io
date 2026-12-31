import { elements, vaporFits } from "./data.mjs";
import { honigData, honigTorr } from "./honig.mjs";
import { hookData, hookMmHg } from "./hook.mjs";
import { buildProfile } from "./profile.mjs";
import { segments as fits, logPressure, solveTemperature, toPascals } from "./alcock.mjs";

export { LOG_PA_LIMIT, PASCALS_PER_UNIT, toKelvin, toCelsius, toPascals, fromPascals, logPressure } from "./alcock.mjs";
export const ATM_PA = 101325;
export const pressureWindows = { low: [-10, 2], full: [-10, 6], high: [0, 6] };
const allKeys = [...new Set([...Object.keys(fits), ...Object.keys(honigData), ...Object.keys(hookData)])];
const mapSeries = fn => Object.fromEntries(allKeys.map(id => [id, fn(id)]));

// Solid transitions relevant to the supplements: NIST-JANAF (4th ed.)
// for P and S, Angelini & Adair (1974), 890 °C, for Pm.
const transitions = { P: 195.4, S: 368.3, Pm: 890 + 273.15 };

export const properties = mapSeries(id => {
  const symbol = id.split("-")[0];
  const h = honigData[id] ?? hookData[id];
  const gas = h?.gas;
  return {
    symbol, atomicNumber: elements[symbol][0],
    allotrope: id === "P" ? "white" : id === "P-red" ? "red" : null,
    alcock: vaporFits[id], honig: honigData[id], hook: hookData[id], transitionK: transitions[id],
    transitions: h?.transitions ?? (transitions[id] ? [transitions[id]] : []),
    melt: vaporFits[id]?.melt ?? h?.meltK ?? null,
    meltEstimated: !vaporFits[id] && !!h?.meltEstimated,
    boil: h?.boilK ?? null, boilEstimated: !!h?.boilEstimated, sub: h?.subK ?? null,
    gas, gasType: !gas ? null : gas.startsWith("Σ") ? "total" : /\d/.test(gas) ? "dominant" : "atomic",
  };
});

export const alcockSegments = mapSeries(id => (fits[id] ?? []).map(s => ({
  ...s, id, source: "Alcock", sourceId: "alcock1984", phase: s.fit[0], estimated: false,
  table: id === "W" && s.fit[1] === 2200 ? "3" : "2",
})));

export function segmentLogPa(s, t) {
  if (s.fit) return logPressure(t, s.fit);
  const { a, b } = s;
  if (t === a.t || a === b) return a.p;
  if (t === b.t) return b.p;
  return a.p + (b.p - a.p) * ((1 / t - 1 / a.t) / (1 / b.t - 1 / a.t));
}

export function segmentKelvin(s, p) {
  if (s.fit) return solveTemperature(s.fit, s.start, s.end, p);
  const { a, b } = s;
  if (Math.abs(p - a.p) < 1e-13) return a.t;
  if (Math.abs(p - b.p) < 1e-13) return b.t;
  return 1 / (1 / a.t + (p - a.p) / (b.p - a.p) * (1 / b.t - 1 / a.t));
}

function flags({id, a, b}, t) {
  const { original, estimate, liquidExtrapolationK } = honigData[id] ?? hookData[id];
  const outside = !!original && (t < original[0] - 1e-8 || t > original[1] + 1e-8);
  const explicit = estimate === "all" || (estimate === "extensions" && outside) ||
    !!liquidExtrapolationK?.some(k => Math.abs(t - k) < 1e-8 ||
      ((k === a.t || k === b.t) && t > a.t && t < b.t));
  const unconfirmed = !original && !explicit;
  return { outside, explicit, unconfirmed, estimated: outside || explicit || unconfirmed };
}

// Keep the original pair for each split. Even when a range endpoint falls
// inside a decade, interpolation and its inverse use the same two nodes.
function interval(pair, start, end) {
  return { ...pair, start, end, ...flags(pair, (start + end) / 2),
    low: segmentLogPa(pair, start), high: segmentLogPa(pair, end) };
}

function tableSegments(id, h, pressures, source, sourceId) {
  if (!h) return [];
  // [2] prints a phase divider, [8] has blank columns and Table II boundaries.
  // The column index must never change, even where a temperature is missing.
  const nodes = h.kelvin.map((t, i) => {
    if (t == null) return null;
    const solid = h.solidCount != null ? i < h.solidCount : h.meltK != null && t < h.meltK;
    const form = properties[id].transitions.filter(boundary => t > boundary).length;
    return { t, p: pressures[i], phase: solid ? "sol" : "liq", form };
  });
  const linked = (a, b) => a && b && a.phase === b.phase && a.form === b.form;
  const slices = [];
  for (const [i, a] of nodes.entries()) {
    if (!a) continue;
    const b = nodes[i + 1];
    const base = { id, source, sourceId, table: "I", phase: a.phase, a };
    if (!linked(a, b)) {
      if (!linked(nodes[i - 1], a)) slices.push(interval({ ...base, b: a }, a.t, a.t));
      continue;
    }
    const cuts = [a.t, ...(h.original ?? []).filter(t => a.t < t && t < b.t), b.t];
    for (let j = 1; j < cuts.length; j++) slices.push(interval({ ...base, b }, cuts[j-1], cuts[j]));
  }
  return slices;
}

const kramerLogPa = honigTorr.map(p => Math.log10(toPascals(p, "Torr")));
const hookLogPa = hookMmHg.map(p => Math.log10(toPascals(p, "mmHg")));
export const honigSegments = mapSeries(id => tableSegments(id, honigData[id], kramerLogPa, "Honig", "honigKramer1969"));
export const hookSegments = mapSeries(id => tableSegments(id, hookData[id], hookLogPa, "HonigHook", "honigHook1960"));

// Give the existing fits priority on BOTH axes. If data disagree, remove
// only the ambiguous edge of the supplement. Never offset or connect ends.
export const segments = mapSeries(id => {
  const ac = alcockSegments[id];
  const hk = honigSegments[id].length ? honigSegments[id] : hookSegments[id];
  if (!ac.length) return hk;
  const first = ac[0], last = ac.at(-1);
  const left = [], right = [];
  for (const s of hk) {
    // In Ru the tabulation still assigns 2650 K to the solid; the
    // adopted melting point is 2607 K. Keep the node only in raw [2].
    const melt = properties[id].melt;
    if (melt && (s.phase === "sol" ? s.b.t > melt : s.a.t < melt)) continue;
    if (s.start < first.start && s.low < first.low) {
      const end = Math.min(s.end, first.start, s.high > first.low ? segmentKelvin(s, first.low) : Infinity);
      left.push(interval(s, s.start, end));
    }
    if (s.end > last.end && s.high > last.high) {
      const start = Math.max(s.start, last.end, s.low < last.high ? segmentKelvin(s, last.high) : 0);
      right.push(interval(s, start, s.end));
    }
  }
  return [...left, ...ac, ...right];
});

// The interactive chart and its table use the same phase-aware profile.
// Keep the original lookup available for source checks and electrode data.
// Independent support for specific chart intervals, in K. References as
// numbered in method.mjs. Never change a source range or pressure node.
export const chartCoverage = {
  S: [[273.15,362.05,15],[413,453,16],[463,653,16],[663,723,16]],
  P: [[317.4,564,18]],
  H: [[3.4,4.5,19],[4.7,5.2,19],[6.5,11.1,19],[14,15.1,8],[21.01,21.4,20]],
  N: [[21.2,26.4,13],[42.1,54,21],[54,63.151,8],[63.151,63.4,20]],
  O: [[36,54.36,22],[54.361,62.7,20]],
  Ne: [[8,8.75,13],[8.8,9.78,13],[22.1,27.5,8]],
  Ar: [[65.49,82,21],[82,83.806,8],[83.806,89.9,20]],
  Kr: [[54.7,63,13],[101,123.5,23]],
  Xe: [[50,57,13],[139.5,161.43,8],[161.43,170,20]],
  F: [[53.99,59.5,20]],
  Cl: [[155,201,20]],
  Br: [[224.5,282,20],[331,331.4,20]],
  I: [[273.15,298,24],[345,389,20]],
  Sb: [[1058,1373,20]],
  Se: [[423.15,432,25]],
  Po: [[641.15,711,26]],
};
function support(id,t) {
  return chartCoverage[id]?.find(([lo,hi]) => t >= lo - 1e-8 && t <= hi + 1e-8)?.[2];
}
function splitCoverage(s) {
  if (!s.estimated) return [s];
  const edges = new Set(chartCoverage[s.id].flatMap(([lo,hi]) => [lo,hi]));
  const cuts = [s.start, ...[...edges].filter(t => t > s.start && t < s.end), s.end];
  return cuts.slice(1).map((end,i) => {
    const start = cuts[i];
    const measurementRef = support(s.id,(start+end)/2);
    return { ...s, start, end, low:segmentLogPa(s,start), high:segmentLogPa(s,end),
      measurementRef, estimated:!measurementRef };
  });
}
export const chartSegments = mapSeries(id => {
  const rows = buildProfile(segments[id], alcockSegments[id],
    properties[id].hook ? hookSegments[id] : honigSegments[id], properties[id], segmentLogPa);
  return chartCoverage[id] ? rows.flatMap(splitCoverage) : rows;
});
const sources = new Map([
  ["chart", chartSegments],
  ["Alcock", alcockSegments], ["alcock1984", alcockSegments],
  ["Honig", honigSegments], ["honigKramer1969", honigSegments],
  ["HonigHook", hookSegments], ["honigHook1960", hookSegments],
]);
export function validRanges(id, source = "auto") {
  return (source === "auto" ? segments : sources.get(source))?.[id] ?? [];
}

function information(s, kelvin, selection) {
  const reading = sourceInformation(s,kelvin);
  const measurementRef = selection === "chart" && reading.estimated && support(s.id,kelvin);
  return measurementRef ? { ...reading, measurementRef, estimated:false } : reading;
}
function sourceInformation(s, kelvin) {
  const { phase, source, sourceId, table, id } = s;
  if (s.fit) return { phase, source, sourceId, table, id, estimated: false, interpolated: false };
  if (s.method) {
    const endpoint = (Math.abs(kelvin-s.a.t)<1e-8 || Math.abs(kelvin-s.b.t)<1e-8) &&
      segments[id].find(row => !row.fit && (Math.abs(kelvin-row.a.t)<1e-8 || Math.abs(kelvin-row.b.t)<1e-8)
      && kelvin >= row.start-1e-8 && kelvin <= row.end+1e-8);
    if (endpoint) return sourceInformation(endpoint,kelvin);
    return { phase, id, source, sourceId, method:s.method, ref:s.ref, estimated:true, interpolated:true };
  }
  const interpolated = Math.abs(kelvin - s.a.t) > 1e-8 && Math.abs(kelvin - s.b.t) > 1e-8;
  const { gas, gasType, allotrope } = properties[id];
  return { phase, source, sourceId, table, id, gas, gasType, allotrope, interpolated, ...flags(s, kelvin) };
}

export function pressureAtTemperature(id, kelvin, source = "auto") {
  if (!Number.isFinite(kelvin) || kelvin <= 0) return null;
  const matches = s => kelvin >= s.start - 1e-8 && kelvin <= s.end + 1e-8;
  const s = ((source === "auto" || source === "chart") && alcockSegments[id]?.find(matches)) || validRanges(id, source).find(matches);
  return s ? { pa: 10 ** segmentLogPa(s, kelvin), ...information(s, kelvin,source) } : null;
}

export function temperaturesAtPressure(id, pascals, source = "auto") {
  if (!Number.isFinite(pascals) || pascals <= 0) return [];
  const p = Math.log10(pascals);
  const matches = s => p >= s.low - 1e-10 && p <= s.high + 1e-10;
  const ac = source === "auto" || source === "chart" ? alcockSegments[id]?.filter(matches) ?? [] : [];
  const results = [];
  for (const s of ac.length ? ac : validRanges(id, source).filter(matches)) {
    const kelvin = segmentKelvin(s, p);
    if (results.every(r => Math.abs(r.kelvin - kelvin) > .01)) results.push({ kelvin, ...information(s, kelvin,source) });
  }
  return results;
}

// The comparison uses the tabulated melting point. Do not use a normal
// sublimation temperature or the melting data of a high-pressure phase.
export function comparisonAt(id, mode, value) {
  const prop = properties[id];
  const melt = prop.sub == null ? prop.melt : null;
  const samples = mode === "temperature"
    ? [{ kelvin: value, reading: pressureAtTemperature(id, value, "chart") }]
    : temperaturesAtPressure(id, value, "chart").map(reading => ({ kelvin: reading.kelvin, reading }));
  const points = samples.map(({ kelvin, reading }) => {
    const delta = melt == null ? null : melt - kelvin;
    // Inversion at a fit endpoint can differ by a few machine epsilons.
    const toMelt = delta !== null && Math.abs(delta) < 1e-8 ? 0 : delta;
    let phase = reading?.phase ?? null;
    if (toMelt === 0) phase = "melt";
    else if (toMelt !== null) {
      const expected = toMelt > 0 ? "sol" : "liq";
      // A triple point on the vapor-pressure curve and the tabulated
      // melting point can differ slightly. Flag only this narrow interval.
      if (phase && phase !== expected) phase = "boundary";
      else if (!phase && (toMelt > 0 || (prop.boil != null && kelvin < prop.boil))) phase = expected;
    }
    return { kelvin, reading, phase, toMelt };
  });
  return { melt, meltEstimated: prop.meltEstimated, sub: prop.sub, points };
}

export function tenKelvinChange(id, t, source = "auto") {
  const a = pressureAtTemperature(id, t, source), b = pressureAtTemperature(id, t + 10, source);
  if (!a || !b || a.source !== b.source) return null;
  // Include the phase boundary adopted in the chart when it differs
  // slightly from the rounded transition in the original table.
  if (source === "chart" && chartSegments[id].some(s => s.a?.method && t < s.a.t && s.a.t < t + 10)) return null;
  if (a.source !== "Alcock" && (a.phase !== b.phase ||
      properties[id].transitions.some(k => t < k && k < t + 10))) return null;
  return { percent: 100 * (b.pa / a.pa - 1), readings: [a, b] };
}

export function increaseOverTenKelvin(id, t) {
  return tenKelvinChange(id, t)?.percent ?? null;
}

export function clipSegment(s, [low, high], first = 0, last = Infinity) {
  if (s.low > high || s.high < low || s.start > last || s.end < first) return null;
  const start = Math.max(first, s.low < low ? segmentKelvin(s, low) : s.start);
  const end = Math.min(last, s.high > high ? segmentKelvin(s, high) : s.end);
  return start <= end ? [start, end] : null;
}

export function chartPressureBounds(ids, range = "full") {
  const window = pressureWindows[range];
  if (range === "high" || !ids.length) return window;
  const lowest = Math.min(...ids.map(id => segments[id][0].low));
  if (lowest < window[0]) return [Math.floor(lowest), window[1]];
  // A selection confined to He and/or F has no ultra-low pressure data.
  if (ids.every(id => hookData[id]) && lowest > 0) return [0, window[1]];
  return window;
}

export function chartTemperatureBounds(ids, window = chartPressureBounds(ids)) {
  const limits = ids.flatMap(id => {
    const ts = chartSegments[id].flatMap(s => clipSegment(s, window) ?? []);
    const { boil, boilEstimated } = properties[id];
    if (boil && !boilEstimated && window[0] <= Math.log10(ATM_PA) && window[1] >= Math.log10(ATM_PA)) ts.push(boil);
    return ts;
  });
  if (!ids.length) return [600, 4000];
  // Only ticks are rounded. A linear step can round a positive lower
  // limit down to zero and waste several decades on a logarithmic axis.
  const data = limits.length ? limits : ids.flatMap(id => [segments[id][0].start, segments[id].at(-1).end]);
  const lo = Math.min(...data), hi = Math.max(...data);
  const pad = 10 ** Math.max(.02, Math.log10(hi / lo) * .045);
  return [lo / pad, hi * pad];
}
