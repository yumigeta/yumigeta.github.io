import { elements } from "./data.mjs";
import { frameView, minimumTemperatureSpan, minimumPressureSpan } from "./viewport.mjs";
import {
  chartPressureBounds, comparisonAt, PASCALS_PER_UNIT, toKelvin, toCelsius, toPascals, fromPascals,
  chartTemperatureBounds, segmentLogPa, clipSegment, properties, chartSegments as segments,
  temperaturesAtPressure as inverse, pressureAtTemperature as pressure,
} from "./model.mjs";

const temperaturesAtPressure = (id, pa) => inverse(id, pa, "chart");
const pressureAtTemperature = (id, t) => pressure(id, t, "chart");
const root = document.querySelector('[data-material-tool="vapor-pressure"]');
const query = selector => root.querySelector(selector);
const all = selector => [...root.querySelectorAll(selector)];
const isJapanese = document.documentElement.lang === "ja";
const local = (ja, en) => isJapanese ? ja : en;
const elementName = symbol => elements[symbol][isJapanese ? 2 : 1];
const shortName = id => id === "P" ? local("P 白", "P (w)") : id === "P-red" ? local("P 赤", "P (r)") : id;
const fieldK = query("#vp-kelvin");
const fieldC = query("#vp-celsius");
const fieldP = query("#vp-pascals");
const plot = query("#vp-plot");
const compare = query("#vp-results");
const resultBody = compare.tBodies[0];
const resultScroller = query(".vp-results-scroll");
const readout = query("#vp-readout");
const periodic = query("#vp-periodic");
const status = query("#vp-input-status");
const viewControls = query(".vp-view-controls");
const measureButton = query("#vp-measure");
const panButton = query("#vp-pan");
const areaButton = query("#vp-zoom-area");
const zoomInButton = query("#vp-zoom-in");
const zoomOutButton = query("#vp-zoom-out");
const resetViewButton = query("#vp-zoom-reset");

const palette = [
  "#af680e", "#296ba6", "#bf4132", "#00796f", "#785394",
  "#995329", "#0e6a85", "#845568", "#58791d", "#4259a0",
  "#8d526e", "#456839", "#8b4637",
];
// Layered-material growth and contact metals, separated on the log axes.
const initial = ["S", "Se", "Te", "Bi", "Ga", "Au", "Ti", "Pt", "Mo", "W"];
const handoff = readElectrodeHandoff();
const seriesFor = symbol => symbol === "P" || symbol === "P-red" ? ["P", "P-red"] : [symbol];
const initialSeries = new Set((handoff?.symbols ?? initial).flatMap(seriesFor));
const selected = new Map([...initialSeries].map((id, index) => [id, index]));
let mode = handoff ? "pressure" : "temperature";
let unit = handoff?.unit ?? "Torr";
let kelvin = 1300;
let pascals = handoff?.pascals ?? toPascals(1, unit);
let drag = null;
let graph;
let viewport = null;
let interaction = "cursor";
let selectionStart = null;
let viewGesture = null;
const pointers = new Map();
let sortColumn = null;
let sortDirection = 1;
let headerMode = null;
let pointerElement = null;
let focusElement = null;
let activeHighlight = null;

const mainRows = [
  "H . . . . . . . . . . . . . . . . He",
  "Li Be . . . . . . . . . . B C N O F Ne",
  "Na Mg . . . . . . . . . . Al Si P S Cl Ar",
  "K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr",
  "Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe",
  "Cs Ba * Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn",
  "Fr Ra ** Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og",
];
const seriesRows = [
  "La Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu",
  "Ac Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr",
];

function tag(name, attributes, children) {
  const pairs = Object.entries(attributes).map(([key, value]) => " " + key + '="' + value + '"').join("");
  return "<" + name + pairs + (children === undefined ? "/>" : ">" + children + "</" + name + ">");
}
function shape(index, x, y, radius, color, cutout) {
  const fill = cutout ? "var(--mt-paper)" : color;
  const attrs = { fill, stroke: cutout ? color : "var(--mt-paper)", "stroke-width": cutout ? 2 : 1.2 };
  switch (index % 5) {
    case 1:
      return tag("rect", { ...attrs, x: x - radius * .81, y: y - radius * .81, width: 1.62 * radius, height: 1.62 * radius, rx: 1 });
    case 2:
      return tag("path", { ...attrs, d: "M " + x + "," + (y - radius * 1.14) + " l " + (.98 * radius) + "," + (1.76 * radius) + " h " + (-1.96 * radius) + " Z" });
    case 3:
      return tag("path", { ...attrs, d: "M " + x + "," + (y - radius * 1.12) + " l " + (radius * 1.12) + "," + (radius * 1.12) + " l " + (-radius * 1.12) + "," + (radius * 1.12) + " l " + (-radius * 1.12) + "," + (-radius * 1.12) + " Z" });
    case 4: {
      const vertices = Array.from({ length: 6 }, (_, j) => {
        const a = Math.PI / 3 * j;
        return (x + radius * Math.cos(a)) + "," + (y + radius * Math.sin(a));
      });
      return tag("polygon", { ...attrs, points: vertices.join(" ") });
    }
    default:
      return tag("circle", { ...attrs, cx: x, cy: y, r: radius });
  }
}
function marker(index) {
  const body = shape(index, 9, 9, 7.9, "currentColor");
  return tag("svg", { class: "vp-marker", viewBox: "0 0 18 18", "aria-hidden": "true" }, body);
}
function colorOf(index) {
  return palette[index % palette.length];
}
function symbolCell(symbol, index) {
  return '<span class="vp-symbol" style="color:' + colorOf(index) + '">' + marker(index) + shortName(symbol) + "</span>";
}
function createElementCell(symbol, row, column) {
  const style = "grid-row:" + row + ";grid-column:" + column;
  if (symbol === ".") return "";
  if (symbol.startsWith("*")) return '<span class="vp-separate" aria-hidden="true" style="' + style + '">' + symbol + "</span>";
  const name = symbol + " " + elementName(symbol);
  const details = segments[symbol]?.length ? "" : local("（データなし）", " (no data)");
  return '<button type="button" data-vp-element="' + symbol + '" style="' + style + '" aria-label="' +
    name + details + '" title="' + name + details + '"' + (details ? " disabled" : ' aria-pressed="false"') +
    ">" + symbol + "</button>";
}
function populatePeriodicTable() {
  const main = mainRows.flatMap((row, i) =>
    row.split(" ").map((symbol, j) => createElementCell(symbol, i + 1, j + 1)));
  const separate = seriesRows.flatMap((row, i) => {
    const index = i + 9;
    const description = i ? local("アクチノイド", "Actinides") : local("ランタノイド", "Lanthanides");
    const label = '<span class="vp-periodic-note" style="grid-row:' + index +
      ';grid-column:1 / 4">' + "*".repeat(i + 1) + " " + description + "</span>";
    return [label, ...row.split(" ").map((symbol, j) => createElementCell(symbol, index, j + 4))];
  });
  periodic.innerHTML += [...main, ...separate].join("");
}
function updatePeriodicTable() {
  all("button[data-vp-element]:not(:disabled)").forEach(button => {
    const symbol = button.dataset.vpElement;
    const index = selected.get(symbol);
    button.setAttribute("aria-pressed", String(index !== undefined));
    if (index === undefined) {
      button.textContent = symbol;
      button.style.removeProperty("--vp-color");
    } else {
      button.innerHTML = symbol + marker(index);
      button.style.setProperty("--vp-color", colorOf(index));
    }
  });
  const count = selected.size - Number(selected.has("P-red"));
  query("#vp-count").textContent = local(count + "元素を選択中", count + " selected");
  query("#vp-default").disabled = selected.size === initialSeries.size &&
    [...initialSeries].every((symbol,i) => selected.get(symbol) === i);
  query("#vp-clear").disabled = selected.size === 0;
}

const superscript = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const supNumber = value => String(value).replace(/[-0-9]/g, char => char === "-" ? "⁻" : superscript[char]);
function regular(value, decimals = 2) {
  return value.toLocaleString("en", { useGrouping: false, maximumFractionDigits: decimals });
}
function pressureText(pascals, digits = 3) {
  if (digits === 3 && Math.abs(pascals - 101325) < 1e-8) return String(fromPascals(101325, unit));
  const value = fromPascals(pascals, unit);
  if (value >= .1 && value < 1000) return Number(value.toPrecision(digits)).toString();
  const [mantissa, exponent] = value.toExponential(digits - 1).split("e");
  return mantissa + " × 10" + supNumber(Number(exponent));
}
function inputNumber(value, places = 10) {
  return Number(value.toPrecision(places)).toString();
}
function resultsAtCursor(symbol) {
  if (mode === "temperature") {
    const reading = pressureAtTemperature(symbol, kelvin);
    return reading ? pressureText(reading.pa, reading.source === "Honig" ? 2 : 3) + (reading.estimated ? "†" : "") : null;
  }
  const roots = temperaturesAtPressure(symbol, pascals);
  return roots.length ? roots.map(root => temperatureText(root) + (root.estimated ? "†" : "")).join(" / ") + " K" : null;
}
const outside = () => '<span class="vp-outside">' + local("範囲外", "Out of range") + "</span>";

function comparisonColumns() {
  const column = (key, title, label = title) => ({ key, title, label });
  return [
    column("element", local("元素", "Element")),
    mode === "temperature"
      ? column("pressure", local("蒸気圧", "Vapor pressure") + " (" + unit + ")", local("蒸気圧", "Pressure") + "\n(" + unit + ")")
      : column("celsius", local("到達温度 (°C)", "Temperature (°C)"), local("到達温度", "Temp.") + "\n(°C)"),
    column("phase", local("相", "Phase")),
    column("melt", local("融点 (°C)", "Melting point (°C)"), local("融点", "Melt pt.") + "\n(°C)"),
    column("toMelt", local("融点 − 温度 (K)", "Melting point − temperature (K)"), local("融点 − T", "MP − T") + "\n(K)"),
  ];
}

function renderColumns() {
  const columns = comparisonColumns();
  if (headerMode !== mode) {
    sortColumn = mode === "temperature" ? "pressure" : "celsius";
    sortDirection = mode === "temperature" ? -1 : 1;
    resultScroller.scrollTop = 0;
    const row = compare.tHead.insertRow();
    for (const { key } of columns) {
      const th = document.createElement("th");
      th.scope = "col";
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.vpSort = key;
      th.append(button);
      row.append(th);
    }
    compare.tHead.replaceChildren(row);
    headerMode = mode;
  }
  columns.forEach(({ key, title, label }, index) => {
    const th = compare.tHead.rows[0].cells[index];
    const button = th.firstElementChild;
    if (button.textContent !== label) button.textContent = label;
    if (button.title !== title) {
      button.title = title;
      button.setAttribute("aria-label", local(title + "で並べ替え", "Sort by " + title));
    }
    if (key === sortColumn) th.setAttribute("aria-sort", sortDirection === 1 ? "ascending" : "descending");
    else th.removeAttribute("aria-sort");
  });
  return columns;
}

function temperatureText(r) {
  const digits = r.source === "HonigHook" ? (r.id === "He" ? 3 : 2)
    : r.source === "Honig" ? 0 : 1;
  return regular(r.kelvin, digits);
}

const phaseText = r => r.phase === "sol" ? local("固相", "Solid") : local("液相", "Liquid");
const tableCredit = id => properties[id].hook ? "Honig & Hook (1960)" : "Honig & Kramer (1969)";
const temperatureLabel = value => value < .001 ? inputNumber(value, 4) : regular(value, value < 10 ? 3 : 2);

function coverage(symbol) {
  const runs = [];
  for (const {low, high} of segments[symbol]) {
    if (runs.at(-1)?.high === low) runs.at(-1).high = high;
    else runs.push({low, high});
  }
  const p = v => pressureText(10 ** v);
  return runs.map(({low, high}) => low === high ? p(low) : p(low) + "–" + p(high)).join(", ") + " " + unit;
}
function provenance(r) {
  const ref = r.measurementRef;
  const evidence = ref === 20 ? local("NISTの経験式と照合", "Checked against NIST fit")
    : ref === 8 ? local("原表の温度範囲内", "Within original range")
    : local("別文献の報告温度域", "Independent reported range");
  const note = ref ? evidence + " [" + ref + "]" : "";
  if (r.source === "Alcock") return "Alcock et al. · Table " + r.table + " · " + phaseText(r) + local(" · 経験式", " · Fit");
  if (r.method) {
    const label = {
      junction: local("経験式の端と表の点から補間", "Fit endpoint to tabulated point"),
      fusion: local("融解熱から相ごとに推定", "Phase estimate using enthalpy of fusion"),
      transition: local("転移熱から相ごとに推定", "Estimate from transition enthalpy"),
      local: local("固相・液相の傾きから推定", "Estimate from solid and liquid slopes"),
      boundary: local("融点の掲載値まで補間", "Interpolated to tabulated melting point"),
      triple: local("三重点を用いた補間", "Interpolation with the triple point"),
      sublimation: local("三重点・液相の傾き・融解熱から昇華圧を推定", "Sublimation estimate from triple point, liquid slope and fusion heat"),
      lambda: local("λ点を用いた補間", "Interpolation with the lambda point"),
    }[r.method];
    return [tableCredit(r.id),phaseText(r),label + " [" + r.ref + "]",note].filter(Boolean).join(" · ");
  }
  const status = r.explicit && r.source === "HonigHook" ? local("液相の式を外挿", "Extrapolated liquid equation")
    : r.explicit ? local("文献の推定・外挿", "Source estimate / extrapolation")
    : r.unconfirmed ? local("元の温度範囲未確認", "Source range unconfirmed")
    : r.outside ? local("元の温度範囲外", "Outside source range") : local("元の温度範囲内", "Within source range");
  const gas = r.gas.replace(/\d/g, digit => "₀₁₂₃₄₅₆₇₈₉"[digit]);
  const type = r.gasType === "total" ? local("全蒸気圧", "Total pressure") :
    r.gasType === "dominant" ? local("主成分", "Dominant species") : local("原子蒸気", "Atomic vapor");
  return [tableCredit(r.id) + " · Table I", phaseText(r), type + " " + gas,
    r.interpolated ? local("表の点間を補間", "Interpolated") : local("表の掲載点", "Tabulated point"), status, note].filter(Boolean).join(" · ");
}

function missingReading(symbol, pressure) {
  const rows = segments[symbol];
  const gap = rows.findIndex((s, i) => i && (pressure == null
    ? rows[i-1].end < kelvin && kelvin < s.start
    : rows[i-1].high < Math.log10(pressure) && Math.log10(pressure) < s.low));
  if (gap > 0) {
    const left = rows[gap-1], right = rows[gap];
    const reason = symbol === "Cl" ? local("三重点の圧力が原表の 173 K の値を上回る", "Triple-point pressure exceeds the tabulated value at 173 K")
      : symbol === "F" ? local("52.2 K は液相の外挿値", "52.2 K is an extrapolated liquid value")
      : symbol === "Pm" ? local("固相転移付近のデータが不足", "Insufficient data near the solid transition")
      : symbol === "Ru" ? local("原表と採用した融点の相区分が不一致", "Tabulated phase conflicts with the adopted melting point")
      : left.source === right.source ? local("相境界で経験式が不一致", "Fits disagree at the phase boundary")
      : local("経験式と原表を整合的に接続できない", "Fit and table cannot be joined consistently");
    const limits = pressure == null
      ? temperatureLabel(left.end) + "–" + temperatureLabel(right.start) + " K"
      : pressureText(10 ** left.high, 4) + "–" + pressureText(10 ** right.low, 4) + " " + unit;
    return limits + " · " + reason;
  }
  return properties[symbol].hook ? local("収録圧力　", "Available pressures · ") + coverage(symbol) : "";
}

const phaseLabels = {
  sol: local("固体", "Solid"),
  melt: local("固液", "S/L"),
  boundary: local("境界", "Limit"),
  liq: local("液体", "Liquid"),
};
const phaseOrder = { sol: 0, melt: 1, boundary: 1, liq: 2 };
function signedDifference(value) {
  if (value === 0) return "0";
  const magnitude = Math.abs(value);
  // Do not round a small nonzero offset to a signed zero.
  return (value > 0 ? "+" : "−") + (magnitude < .005 ? magnitude.toPrecision(1) : regular(magnitude));
}

function resultMeasurements(symbol) {
  const byTemperature = mode === "temperature";
  const { melt, meltEstimated, sub, points } = comparisonAt(symbol, mode, byTemperature ? kelvin : pascals);
  const first = points[0];
  const sample = first?.reading;
  const readings = points.map(p => p.reading).filter(Boolean);
  const estimated = readings.some(r => r.estimated);
  const source = readings.map(provenance).join(" / ");
  const marker = flag => flag ? "†" : "";
  // One line per inverse root, in the same order across the three columns.
  const lines = format => points.length ? points.map(format).join("<br>") : "–";
  const main = {
    value: !sample ? null : byTemperature ? sample.pa : toCelsius(first.kelvin),
    text: !sample ? outside() : byTemperature
      ? pressureText(sample.pa, sample.source === "Honig" ? 2 : 3) + marker(estimated)
      : lines(p => regular(toCelsius(p.kelvin), p.kelvin < 10 ? 3 : 2) + marker(p.reading.estimated)),
    estimated,
    note: sample ? source : missingReading(symbol, byTemperature ? null : pascals),
  };
  const meltNote = sub != null
    ? local("常圧で昇華", "Sublimes at 1 atm") + " · " + sub + " K"
    : melt == null ? local("融点の記載なし", "No tabulated melting point")
    : local("融点", "Melting point") + " · " + melt + " K" + marker(meltEstimated);
  const phaseNote = points.some(p => p.phase === "boundary")
    ? local("掲載融点と蒸気圧曲線の相境界の間", "Between the tabulated melting point and the curve's phase boundary")
    : points.some(p => p.phase === "melt") ? meltNote
    : source || (first?.phase ? local("掲載融点から判定", "Based on the tabulated melting point") : "");
  return {
    [byTemperature ? "pressure" : "celsius"]: main,
    phase: {
      value: phaseOrder[first?.phase] ?? null,
      text: lines(p => phaseLabels[p.phase] ?? "–"),
      note: phaseNote,
    },
    melt: {
      value: melt,
      text: sub != null ? local("昇華", "Subl.") : melt == null ? "–" : regular(toCelsius(melt)) + marker(meltEstimated),
      note: meltNote, estimated: meltEstimated,
    },
    toMelt: {
      value: first?.toMelt ?? null,
      text: melt == null ? "–" : lines(p => signedDifference(p.toMelt) + marker(meltEstimated || (!byTemperature && p.reading.estimated))),
      note: melt == null ? meltNote : points.map(p => melt + " K − " + temperatureLabel(p.kelvin) + " K").join(" / "),
    },
  };
}

function orderedResults() {
  const rows = [...selected].map(([symbol, index]) => ({
    symbol, index, readings: resultMeasurements(symbol),
  }));
  if (!sortColumn) return rows;
  if (drag) {
    const positions = new Map([...resultBody.rows].map((row, index) => [row.dataset.vpResult, index]));
    return rows.sort((a, b) => (positions.get(a.symbol) ?? Infinity) - (positions.get(b.symbol) ?? Infinity));
  }
  if (sortColumn === "element") return rows.sort((a, b) => sortDirection * a.symbol.localeCompare(b.symbol, "en"));
  return rows.sort((a, b) => {
    const x = a.readings[sortColumn].value;
    const y = b.readings[sortColumn].value;
    if (x === null || y === null) return Number(x === null) - Number(y === null);
    return sortDirection * (x - y);
  });
}

function renderTable() {
  const temperatureMode = mode === "temperature";
  query("#vp-results-title").textContent = temperatureMode
    ? local(temperatureLabel(kelvin) + " K での比較", "Comparison at " + temperatureLabel(kelvin) + " K")
    : local(pressureText(pascals) + " " + unit + " での比較", "Comparison at " + pressureText(pascals) + " " + unit);
  query("#vp-results-secondary").textContent = temperatureMode ? regular(toCelsius(kelvin), kelvin < 10 ? 3 : 2) + " °C" : "";
  const columns = renderColumns();

  const rows = orderedResults();
  renderReadout(rows);
  query("#vp-caveat").hidden = !rows.some(row => Object.values(row.readings).some(r => r.estimated));
  if (!selected.size) {
    resultBody.innerHTML = '<tr class="vp-empty"><td colspan="' + columns.length + '">' +
      local("周期表で元素を選ぶ", "Choose an element in the periodic table") + "</td></tr>";
    return;
  }
  resultBody.querySelector(".vp-empty")?.remove();
  const existing = new Map([...resultBody.rows].map(row => [row.dataset.vpResult, row]));
  for (const [symbol, row] of existing) {
    if (!selected.has(symbol)) row.remove();
  }
  rows.forEach(({ symbol, index, readings }, position) => {
    let row = existing.get(symbol);
    if (!row) {
      row = document.createElement("tr");
      row.dataset.vpResult = symbol;
      row.style.setProperty("--vp-color", colorOf(index));
      row.innerHTML = '<th scope="row">' + symbolCell(symbol, index) + "</th>" + "<td></td>".repeat(columns.length - 1);
    }
    columns.slice(1).forEach(({ key }, cellIndex) => {
      const cell = row.cells[cellIndex + 1];
      const { text, note } = readings[key];
      if (note) {
        cell.dataset.note = note;
        cell.tabIndex = 0;
        cell.setAttribute("aria-description", note);
      } else {
        delete cell.dataset.note;
        cell.removeAttribute("tabindex");
        cell.removeAttribute("aria-description");
      }
      if (cell.innerHTML !== text) cell.innerHTML = text;
    });
    const current = resultBody.rows[position] ?? null;
    if (current !== row) resultBody.insertBefore(row, current);
  });
}

function revealResult(symbol) {
  if (resultScroller.scrollHeight <= resultScroller.clientHeight) return;
  const row = [...resultBody.rows].find(item => item.dataset.vpResult === symbol);
  if (!row) return;
  const viewport = resultScroller.getBoundingClientRect();
  const bounds = row.getBoundingClientRect();
  const headerHeight = compare.tHead.getBoundingClientRect().height;
  const top = viewport.top + headerHeight;
  const bottom = viewport.top + resultScroller.clientHeight;
  if (bounds.top < top) resultScroller.scrollTop += bounds.top - top;
  else if (bounds.bottom > bottom) resultScroller.scrollTop += bounds.bottom - bottom;
}

const highlightSelector = "[data-vp-plot-element], [data-vp-element], [data-vp-result], [data-vp-read]";
const elementOf = node => node instanceof Element ? node.closest(highlightSelector) : null;
const symbolOf = node => node?.dataset.vpPlotElement ?? node?.dataset.vpElement ?? node?.dataset.vpResult ?? node?.dataset.vpRead;

function updateHighlight(redrawn = false) {
  const target = focusElement?.isConnected ? focusElement : pointerElement?.isConnected ? pointerElement : null;
  const symbol = symbolOf(target);
  const current = selected.has(symbol) ? target : null;
  if (current === activeHighlight && !(redrawn && current)) return;
  activeHighlight = current;
  for (const element of all(highlightSelector)) {
    const matches = current !== null && (symbolOf(element) === symbol ||
      (symbol === "P-red" && element.dataset.vpElement === "P") ||
      (current.dataset.vpElement === "P" && symbolOf(element) === "P-red"));
    element.classList.toggle("vp-highlighted", matches);
    if (element.hasAttribute("data-vp-plot-element")) {
      element.classList.toggle("vp-muted", current !== null && !matches);
    }
  }
}

function trackHover(event) {
  if (event.pointerType === "touch" || drag || viewGesture || selectionStart) return;
  focusElement = null;
  pointerElement = elementOf(event.type === "pointerover" ? event.target : event.relatedTarget);
  updateHighlight();
}

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const gridColor = "var(--vp-grid-major, #d4cdc6)";
const minorGridColor = "var(--vp-grid-minor, #e8e3de)";
const axisColor = "var(--vp-axis)";
const activeColor = "var(--mt-accent)";
const atmosphereLogPa = Math.log10(toPascals(760, "Torr"));
const center = [.5, .5];
const zoomFactor = 1.4;

function fraction(point, g) {
  return [(point.x - g.left) / (g.right - g.left), (g.bottom - point.y) / (g.bottom - g.top)];
}

function setView(view, options = {}) {
  const next = view && frameView(view, graph.full, [...selected.keys()], options);
  if (options.box && !next) return;
  if (options.box) curveCache = null;
  viewport = next === graph.full ? null : next;
  renderChart();
  updateHighlight(true);
}

function zoomView(scale, anchor = center) {
  if (graph) setView(graph.view, {scale, anchor});
}
function line(x1, y1, x2, y2, stroke = gridColor, width = 1, dash = "") {
  const attrs = {x1, y1, x2, y2, stroke, "stroke-width": width};
  if (dash) attrs["stroke-dasharray"] = dash;
  return tag("line", attrs);
}
function svgText(x, y, value, attributes = {}) {
  return tag("text", { x, y, ...attributes }, value);
}
function dimensions() {
  const width = plot.clientWidth;
  const height = plot.clientHeight;
  const narrow = width < 650;
  // Reserve space for labels such as 5×10⁻¹² even before zooming.
  const left = narrow ? 59 : 54;
  const right = width - (narrow ? 10 : 16);
  const top = 13;
  const bottom = height - 34;
  const ids = [...selected.keys()];
  const pressure = chartPressureBounds(ids);
  const temperatureLimits = chartTemperatureBounds(ids, pressure);
  const full = { temperature: temperatureLimits.map(Math.log10), pressure };
  const view = viewport ?? full;
  const [first, last] = view.temperature;
  const [lowest, highest] = view.pressure;
  const fullTemperature = view.temperature[0] === full.temperature[0] && view.temperature[1] === full.temperature[1];
  const [start, end] = fullTemperature ? temperatureLimits : view.temperature.map(value => 10 ** value);
  return {
    width, height, left, right, top, bottom, start, end, narrow, full, view,
    atFull: !viewport,
    x: temperature => left + (right - left) * (Math.log10(temperature) - first) / (last - first),
    y: logPa => bottom - (bottom - top) * (logPa - lowest) / (highest - lowest),
    tAt: x => 10 ** (first + (clamp(x, left, right) - left) * (last - first) / (right - left)),
    pAt: y => 10 ** (lowest + (bottom - clamp(y, top, bottom)) * (highest - lowest) / (bottom - top)),
  };
}
function atmosphereReference(g) {
  const [min, max] = g.view.pressure;
  if (atmosphereLogPa < min || atmosphereLogPa > max) return null;
  const y = g.y(atmosphereLogPa);
  const labelWidth = 36;
  const labelX = g.left - 7, labelY = y + 4;
  return { y, labelX, labelY, labelWidth };
}

function temperatureGrid(g, tickSize) {
  const { left, right, top, bottom, start, end, x, narrow } = g;
  // Select round kelvin increments per decade. The tightest label spacing
  // occurs at the high-temperature end of each visible interval.
  const labelGap = narrow ? 30 : 46;
  const fraction = 1 - (start / end) ** (labelGap / (right - left));
  let svg = "";
  let edge = -Infinity;
  const perDecade = (right - left) / Math.log10(end / start);
  function drawTick(tick, major) {
    const xx = x(tick);
    if (!major) {
      svg += line(xx, top, xx, bottom + 2, minorGridColor, .85);
      if (tick !== 10 ** Math.round(Math.log10(tick)) && (narrow || perDecade < 500)) return;
    } else svg += line(xx, top, xx, bottom + 4);
    const label = regular(tick, Math.max(2, 4 - Math.floor(Math.log10(tick))));
    const half = label.length * tickSize * .31;
    const labelX = Math.min(xx, g.width - half);
    if (!major && xx < x(10 ** Math.ceil(Math.log10(tick))) && x(10 ** Math.ceil(Math.log10(tick))) - xx < labelGap) return;
    if (labelX - half <= edge + 5) return;
    edge = labelX + half;
    svg += svgText(labelX, bottom + 18, label, {
      class:"vp-tick-label", "text-anchor":"middle", "font-size":tickSize,
    });
  }
  for (let base = 10 ** Math.floor(Math.log10(start)); base <= end; base *= 10) {
    // With He and a refractory metal on the same plot a decade may be
    // narrower than two labels. Keep each power of ten as a major tick.
    if (perDecade < labelGap * 6.5) {
      for (let n = 1; n < 10; n++) {
        const t = base * n;
        if (t >= start && t <= end) drawTick(t, n === 1 || (perDecade >= 3.5 * labelGap && (n === 2 || n === 5)));
      }
      continue;
    }
    const required = fraction * Math.min(end, 10 * base);
    const magnitude = 10 ** Math.floor(Math.log10(required));
    const multiple = [1, 2, 2.5, 5, 10].find(n => n * magnitude >= required);
    const divisions = multiple === 5 || multiple === 2.5 ? 5 : 2;
    const step = multiple * magnitude / divisions;
    const first = Math.ceil(Math.max(start, base) / step - 1e-8);
    for (let i = first; i * step < 10 * base && i * step <= end + 1e-7; i++) {
      drawTick(i * step, i % divisions === 0);
    }
  }
  return svg;
}

function pressureGrid(g, tickSize, atmosphere) {
  const { left, right, top, bottom, y } = g;
  const offset = Math.log10(PASCALS_PER_UNIT[unit]);
  const [min, max] = g.view.pressure;
  const decadeHeight = (bottom - top) / (max - min);
  // Deep box zooms can fit between two neighbouring decade subdivisions.
  // Choose finer mantissas there, still placed using the logarithmic scale.
  if (max - min < .8) {
    let svg = "";
    const gap = (g.narrow ? 25 : 32) / decadeHeight;
    const hi = 10 ** (max - offset);
    const required = hi * (1 - 10 ** -gap);
    const base = 10 ** Math.floor(Math.log10(required));
    const step = [1, 2, 2.5, 5, 10].find(n => n * base >= required) * base;
    const lo = 10 ** (min - offset);
    for (let i = Math.ceil(lo / step - 1e-8); i * step <= hi * (1 + 1e-9); i++) {
      const value = i * step;
      const yy = y(Math.log10(value) + offset);
      if (!atmosphere || Math.abs(yy - atmosphere.y) > 1.2) svg += line(left, yy, right, yy);
      const level = Math.floor(Math.log10(value) + 1e-10);
      const mantissa = Number((value / 10 ** level).toPrecision(5));
      const label = level >= -2 && level <= 4 ? String(+value.toPrecision(6))
        : (mantissa === 1 ? "" : mantissa + "×") + "10" + supNumber(level);
      svg += line(left - 4, yy, left, yy, axisColor);
      svg += svgText(left - 6, yy, label, {
        class:"vp-tick-label", "text-anchor":"end", "dominant-baseline":"central",
        "font-size":Math.min(tickSize, (left-24) / (.56 * label.length)),
      });
    }
    return svg;
  }
  // The ticks within each decade are at 2, 3, ... 9 times its base.
  // Keep the tightest guides (9 to 10) at least 1.2 CSS pixels apart.
  const dense = decadeHeight * Math.log10(10/9) < 1.2;
  const guideWidth = Math.min(.95, Math.max(.64, decadeHeight / 58));
  const labelled = decadeHeight >= 365 ? [1, 2, 3, 4, 5, 6, 7, 8, 9]
    : decadeHeight >= 230 ? [1, 2, 3, 4, 5, 6, 8]
    : decadeHeight >= 80 ? [1, 2, 5] : [1];
  let svg = "";
  for (let level = Math.floor(min - offset); level <= max - offset + 1e-8; level++) {
    for (let factor = 1; factor <= 9; factor++) {
      const logPa = level + offset + Math.log10(factor);
      if (logPa < min - 1e-8 || logPa > max + 1e-8) continue;
      const yy = y(logPa);
      const major = factor === 1;
      const nearReference = atmosphere && Math.abs(yy - atmosphere.y) < 1.2;
      const guide = major || !dense || factor % 2 === 0;
      if (guide && !nearReference) {
        svg += line(left, yy, right, yy, major ? gridColor : minorGridColor, major ? 1 : guideWidth);
      }
      svg += line(left - (major ? 4 : 2), yy, left, yy, major ? axisColor : gridColor, major ? 1 : .8);
      if (!labelled.includes(factor) || (decadeHeight < 31 && level % 2 !== 0)) continue;
      const label = (major ? "" : factor + "×") + "10" + supNumber(level);
      svg += svgText(left - (g.narrow ? 8.5 : 11), yy, label, {
        class:"vp-tick-label", "text-anchor":"end", "dominant-baseline":"central", "font-size":tickSize,
      });
    }
  }
  return svg;
}

function renderAxes(g) {
  const { height, left, right, top, bottom, narrow } = g;
  const tickSize = narrow ? 10 : 12;
  const atmosphere = atmosphereReference(g);
  let svg = tag("rect", { x:left, y:top, width:right-left, height:bottom-top, fill:"none", stroke:minorGridColor });
  svg += temperatureGrid(g, tickSize) + pressureGrid(g, tickSize, atmosphere);
  if (atmosphere) {
    const label = "1 atm";
    svg += tag("line", { x1:left, y1:atmosphere.y, x2:right, y2:atmosphere.y, class:"vp-atmosphere-guide" });
    svg += svgText(atmosphere.labelX, atmosphere.labelY, label, {
      class:"vp-atmosphere-label", "text-anchor":"end", "font-size":11,
    });
  }
  return svg + line(left, top, left, bottom, axisColor, 1.1) +
    line(left, bottom, right, bottom, axisColor, 1.1);
}

function curveY(points, x) {
  let lower = 0, upper = points.length - 1;
  while (upper - lower > 1) {
    const middle = (lower + upper) >> 1;
    if (points[middle].x < x) lower = middle;
    else upper = middle;
  }
  const [a, b] = [points[lower], points[upper]];
  if (a.x === b.x) return a.y;
  return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
}
function overlaps(a, b, padding = 0) {
  return a.left < b.right + padding && a.right + padding > b.left &&
    a.top < b.bottom + padding && a.bottom + padding > b.top;
}
function touchesPoint(box, point, padding) {
  return point.x >= box.left - padding && point.x <= box.right + padding &&
    point.y >= box.top - padding && point.y <= box.bottom + padding;
}
function touchesCurve(box, parts, except) {
  return parts.some(({ symbol, points }) => {
    if (symbol === except) return false;
    const first = points[0];
    const last = points.at(-1);
    if (box.right < first.x || box.left > last.x || box.bottom < last.y || box.top > first.y) return false;
    return curveY(points, clamp(box.left, first.x, last.x)) >= box.top &&
      curveY(points, clamp(box.right, first.x, last.x)) <= box.bottom;
  });
}
function leaderSamples(leader) {
  const { from, to } = leader;
  const steps = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 2);
  return Array.from({ length: steps }, (_, index) => {
    const portion = (index + 1) / steps;
    return { x: from.x + (to.x - from.x) * portion, y: from.y + (to.y - from.y) * portion };
  });
}
function visibleParts(g, symbol) {
  const parts = [];
  for (const s of segments[symbol]) {
    const range = clipSegment(s, g.view.pressure, g.start, g.end);
    if (!range) continue;
    const [first, last] = range;
    const count = first === last ? 0 : s.fit ? 80 : 20;
    const points = Array.from({length: count + 1}, (_, i) => {
      const t = i === count ? last : first * (last / first) ** (i / count);
      return { x: g.x(t), y: g.y(segmentLogPa(s, t)) };
    });
    const prev = parts.at(-1);
    // A single dash pattern across adjacent decades. Break at every phase,
    // citation, estimate boundary or gap, including unpaired observations.
    if (!s.fit && prev?.source === s.source && prev.phase === s.phase &&
        prev.estimated === s.estimated && prev.end === first && count &&
        Math.abs(prev.points.at(-1).y - points[0].y) < 1e-6) {
      prev.points.push(...points.slice(1));
      prev.width = points.at(-1).x - prev.points[0].x;
      prev.end = last;
    } else {
      parts.push({ symbol, points, end:last, width:points.at(-1).x - points[0].x,
        phase:s.phase, source:s.source, estimated:s.estimated });
    }
  }
  // Skip single points already drawn at an interval endpoint.
  return parts.filter(({points},i) => points.length > 1 ||
    ![parts[i-1]?.points.at(-1),parts[i+1]?.points[0]].some(p =>
      p && Math.hypot(p.x - points[0].x,p.y - points[0].y)<1e-6));
}

function findCandidates(record, geometry, g) {
  const size = g.narrow ? 11 : 14;
  const halfWidth = Math.max(size * .5, shortName(record.symbol).length * size * .385) + 2;
  const halfHeight = size / 2 + 2;
  const candidates = [];
  const portions = [.5, .46, .54, .42, .58, .38, .62, .34, .66, .30, .70, .26, .74,
    .22, .78, .18, .82, .14, .86, .10, .90, .06, .94];
  const tone = record.index % 2 === 0 ? 1 : -1;
  if (g.narrow) {
    // Prefer the curve itself on phones, keeping the white halo off neighbouring traces.
    for (const part of record.parts) {
      for (const portion of portions) {
        const anchor = part.points[Math.round(portion * (part.points.length - 1))];
        if (!anchor) continue;
        const {x,y} = anchor;
        const box = {left:x-halfWidth,right:x+halfWidth,top:y-halfHeight,bottom:y+halfHeight};
        if (box.left<g.left || box.right>g.right || box.top<g.top || box.bottom>g.bottom ||
            geometry.melting.some(p=>touchesPoint(box,p,5))) continue;
        const candidate = {x,y,box,size,samples:[]};
        if (!touchesCurve(box, geometry.parts, record.symbol)) candidates.push(candidate);
      }
    }
  }
  // Try the near edge of each line first, then allow leader lines in crowded areas.
  for (const gap of [2.5, 10, 18, 27, 40]) {
    for (const part of record.parts) {
      const points = part.points;
      if (points.length < 3 || part.width < .2) continue;
      for (const portion of portions) {
        const index = Math.round(portion * (points.length - 1));
        const before = points[index - 1], after = points[index + 1];
        const anchor = points[index];
        const length = Math.hypot(after.x - before.x, after.y - before.y);
        const normalX = -(after.y - before.y) / length, normalY = (after.x - before.x) / length;
        const clearance = Math.abs(normalX) * halfWidth + Math.abs(normalY) * halfHeight;
        for (const side of [tone, -tone]) {
          const distance = clearance + gap;
          const x = anchor.x + side * normalX * distance;
          const y = anchor.y + side * normalY * distance;
          const box = { left:x-halfWidth, top:y-halfHeight, right:x+halfWidth, bottom:y+halfHeight };
          if (box.left < g.left + 2 || box.top < g.top + 2 || box.right > g.right - 2 || box.bottom > g.bottom - 2 ||

              touchesCurve(box, geometry.parts) || geometry.melting.some(point => touchesPoint(box, point, 6))) continue;
          let leader;
          let samples = [];
          if (gap >= 10) {
            leader = { from:anchor, to:{x:clamp(anchor.x, box.left, box.right),y:clamp(anchor.y, box.top, box.bottom)} };
            samples = leaderSamples(leader);
            if (samples.some(point => geometry.melting.some(melt => touchesPoint(
              {left:point.x, top:point.y, right:point.x, bottom:point.y}, melt, 4
            )) || touchesCurve({left:point.x-2, top:point.y-2, right:point.x+2, bottom:point.y+2}, geometry.parts, record.symbol))) continue;
          }
          candidates.push({ x, y, box, leader, samples, size });
        }
      }
    }
  }
  return candidates;
}
let curveCache;
function curveGeometry(g) {
  const key = [g.width, g.height, unit, ...g.view.temperature, ...g.view.pressure, ...selected].join("/");
  if (curveCache?.key === key) {
    return curveCache;
  }
  const records = [...selected].map(([symbol,index]) => ({
    symbol, index, color:colorOf(index), parts:visibleParts(g, symbol).sort((a,b) => b.width-a.width),
  }));
  const parts = records.flatMap(record => record.parts);
  const melting = records.flatMap(({symbol,color}) => {
    const { melt, boil, meltEstimated, boilEstimated } = properties[symbol];
    const result = [];
    if (melt && !meltEstimated && melt >= g.start && melt <= g.end) {
      const reading = pressureAtTemperature(symbol, melt);
      const y = reading ? g.y(Math.log10(reading.pa)) : null;
      if (y !== null && y >= g.top && y <= g.bottom) {
        result.push({ symbol, color, x:g.x(melt), y,
          title:local("融点", "Melting point") + " " + melt + " K · " + pressureText(reading.pa) + " " + unit +
            (reading.estimated ? "†" : "") });
      }
    }
    const y = g.y(atmosphereLogPa);
    if (boil && !boilEstimated && boil >= g.start && boil <= g.end && y >= g.top && y <= g.bottom) {
      result.push({ symbol, color, x:g.x(boil), y, boiling:true, title:local("通常沸点", "Normal boiling point") +
        " " + boil + " K · " + tableCredit(symbol) + ", Table II" });
    }
    return result;
  });
  const atmosphere = atmosphereReference(g);
  const reference = atmosphere && { left:atmosphere.labelX-atmosphere.labelWidth, right:atmosphere.labelX,
    top:atmosphere.labelY-12, bottom:atmosphere.labelY+3 };
  const geometry = { key, parts, melting, records, reference, g, lastPlacement:new Map() };
  for (const record of records) record.candidates = findCandidates(record, geometry, g);
  curveCache = geometry;
  return geometry;
}
function activeCursor(g) {
  const { left, right, top, bottom } = g;
  const temperatureMode = mode === "temperature";
  const position = temperatureMode ? g.x(kelvin) : g.y(Math.log10(pascals));
  if (temperatureMode ? position < left || position > right : position < top || position > bottom) return null;
  const value = temperatureMode ? temperatureLabel(kelvin) + " K" : pressureText(pascals).replaceAll(" ", "");
  const fontSize = Math.min(g.narrow ? 10 : 12, temperatureMode ? 12 : (left-8)/(value.length*.57));
  const width = Math.min(temperatureMode ? right-left : left-2, value.length * fontSize * .61 + 12);
  const height = 21;
  const x = temperatureMode ? clamp(position-width/2,left,right-width) : left-width-2;
  const y = temperatureMode ? bottom+5 : position-height/2;
  const badge = {left:x,top:y,right:x+width,bottom:y+height};
  return { position, temperatureMode, value, width, height, fontSize, x, y, badge };
}
function cursorOverlaps(box, cursor) {
  if (!cursor) return false;
  const [before, after] = cursor.temperatureMode ? [box.left, box.right] : [box.top, box.bottom];
  return (cursor.position >= before - 2 && cursor.position <= after + 2) || overlaps(box, cursor.badge, 3);
}
// In dense bundles a short leader may cross another curve. Give it
// an anchor dot and a hairline halo, keeping the text in clear space.
function outerLabel(record, geometry, canPlace) {
  const { g, parts, melting } = geometry;
  const size = g.narrow ? 11 : 12;
  const w = Math.max(size * .5, shortName(record.symbol).length * size * .325) + 2;
  const h = size / 2 + 2;
  for (const gap of [10,18,27,37,49,64,82]) {
    for (const { points } of record.parts) {
      for (const f of [.5,.3,.7,.15,.85,.04,.96]) {
        const from = points[Math.round(f*(points.length-1))];
        for (const side of [1,-1]) {
          const x = from.x + side*(w+gap);
          if (x-w < g.left+2 || x+w > g.right-2) continue;
          for (const slope of [0,.48,-.48,1,-1]) {
            const y = from.y + gap*slope;
            const box = {left:x-w,right:x+w,top:y-h,bottom:y+h};
            if (box.top<g.top+2 || box.bottom>g.bottom-2 ||
              touchesCurve(box,parts) || melting.some(p=>touchesPoint(box,p,5))) continue;
            const leader = {from,to:{ x:x-side*w, y }, across:true};
            const samples = leaderSamples(leader);
            const candidate = {x,y,box,size,leader,samples};
            if (canPlace(candidate)) return candidate;
          }
        }
      }
    }
  }
}

function renderCurveLabels(geometry, points, cursor) {
  const { records, lastPlacement } = geometry;
  const placement = new Map();
  function canPlace(candidate) {
    const { box, samples } = candidate;
    if (geometry.reference && overlaps(box, geometry.reference, 2)) return false;
    if (cursorOverlaps(box, cursor) || points.some(point => touchesPoint(box, point, 6))) return false;
    if (samples.some(point => {
      const area = {left:point.x, top:point.y, right:point.x, bottom:point.y};
      return cursorOverlaps(area, cursor) ||
        points.some(active => Math.hypot(active.x - point.x, active.y - point.y) < 6);
    })) return false;
    return [...placement.values()].every(other =>
      !overlaps(box, other.box, 2) &&
      !samples.some(point => touchesPoint(other.box, point, 2)) &&
      !other.samples.some(point => touchesPoint(box, point, 2))
    );
  }
  // Keep positions until they would hide the current reading or collide; only then reflow.
  for (const [symbol,candidate] of lastPlacement) {
    if (canPlace(candidate)) placement.set(symbol,candidate);
  }
  const pending = records.filter(record => !placement.has(record.symbol));
  pending.sort((a,b) => a.candidates.length-b.candidates.length);
  for (const {symbol,candidates} of pending) {
    const candidate = candidates.find(canPlace);
    if (candidate) placement.set(symbol,candidate);
  }
  for (const record of pending) {
    if (placement.has(record.symbol)) continue;
    const candidate = outerLabel(record, geometry, canPlace);
    if (candidate) placement.set(record.symbol,candidate);
  }
  geometry.lastPlacement = placement;
  return records.map(({symbol,color}) => {
    const candidate = placement.get(symbol);
    if (!candidate) return "";
    const { x, y, box, leader, size } = candidate;
    const pointerArea = tag("rect", {
      x:box.left, y:box.top, width:box.right-box.left, height:box.bottom-box.top,
      fill:"transparent", "pointer-events":"all",
    });
    let connection = "";
    if (leader) {
      const {from,to,across} = leader;
      if (across) connection = line(from.x,from.y,to.x,to.y,"var(--mt-paper)",2.6) +
        tag("circle", {cx:from.x,cy:from.y,r:2,fill:color});
      connection += line(from.x,from.y,to.x,to.y,color,.95);
    }
    return tag("g", {"data-vp-plot-element":symbol,class:"vp-curve-label"}, pointerArea + connection +
      svgText(x, y, shortName(symbol), {
        "dominant-baseline":"central", "text-anchor":"middle",
        class:"vp-name", fill:color, "font-size":size,
      }));
  }).join("");
}
function renderStaticCurves(g, records) {
  return records.map(({symbol,color,parts}) => {
    const paths = parts.map(({points,estimated,source,phase}) => {
      if (points.length === 1) {
        const gas = source === "HonigHook";
        const mark = gas && estimated ? {stroke:color, "stroke-width":1.4, "stroke-dasharray":"2 2"} : {};
        return tag("circle", { cx:points[0].x, cy:points[0].y, r:gas ? 2.6 : 1.6,
          fill:color, ...mark, "data-isolated":symbol, "data-source":source, "data-phase":phase, "data-estimated":estimated },
          gas ? tag("title", {}, symbol + " · " + temperatureLabel(g.tAt(points[0].x)) + " K" +
            (estimated ? local("† 推定・外挿", "† Estimate or extrapolation") : "")) : "");
      }
      const serialized = points.map(({x,y}) => x.toFixed(2) + "," + y.toFixed(2)).join(" ");
      return tag("polyline", {
        points:serialized, fill:"none", stroke:color, "stroke-width":g.narrow ? 1.75 : 2.15,
        "stroke-linecap":"round", "data-curve":symbol, "data-source":source, "data-phase":phase,
        ...(estimated ? {"stroke-dasharray":g.narrow ? "4 4" : "6 4"} : {}),
      }) + tag("polyline", {
        points:serialized, fill:"none", stroke:"transparent", "stroke-width":9,
        "stroke-linecap":"round", "pointer-events":"stroke", class:"vp-curve-hit",
      });
    }).join("");
    return tag("g", {"data-vp-plot-element":symbol,class:"vp-curve",tabindex:0,"aria-label":shortName(symbol)}, paths);
  }).join("");
}
function renderActiveCurves(g, geometry, cursor) {
  const allPoints = [];
  let markers = "";
  const radius = g.narrow ? 3.2 : 4.35;
  for (const {symbol,index,color} of geometry.records) {
    let positions;
    if (mode === "temperature") {
      const reading = pressureAtTemperature(symbol, kelvin);
      positions = reading ? [{x:g.x(kelvin),y:g.y(Math.log10(reading.pa))}] : [];
    } else {
      positions = temperaturesAtPressure(symbol, pascals).map(root => ({x:g.x(root.kelvin),y:g.y(Math.log10(pascals))}));
    }
    for (const point of positions) {
      if (point.x < g.left || point.x > g.right || point.y < g.top || point.y > g.bottom) continue;
      allPoints.push(point);
      markers += tag("g", {"data-vp-plot-element":symbol,class:"vp-curve-marker"},
        shape(index, point.x, point.y, radius, color));
    }
  }
  for (const {symbol,color,x,y,boiling,title} of geometry.melting) {
    markers += tag("g", {"data-vp-plot-element":symbol,class:boiling ? "vp-boiling-marker" : "vp-melting-marker"},
      tag("title", {}, shortName(symbol) + " · " + title) +
      shape(boiling ? 3 : 0, x, y, radius, color, true));
  }
  return { markers, labels:renderCurveLabels(geometry,allPoints,cursor) };
}
function cursorMarkup(g, cursor) {
  if (!cursor) return "";
  const { left, right, top, bottom } = g;
  const {position,temperatureMode,value,width,height,fontSize,x,y} = cursor;
  const guide = temperatureMode
    ? line(position, top, position, bottom, activeColor, 1.2, "4 3")
    : line(left, position, right, position, activeColor, 1.2, "4 3");
  const badge = tag("rect", {x,y,width,height,rx:3,fill:activeColor}) +
    svgText(x + width / 2, y + height / 2, value, {
      "text-anchor":"middle", "dominant-baseline":"central", fill:"var(--vp-highlight)",
      "font-size":fontSize, "font-weight":"700",
    });

  return tag("g", {"pointer-events":"none",class:"vp-cursor"}, guide + badge);
}


function renderReadout(rows) {
  const byT = mode === "temperature";
  query("#vp-condition").textContent = byT
    ? temperatureLabel(kelvin) + local(" K の蒸気圧", " K · Vapor pressure") + " (" + unit + ")"
    : pressureText(pascals) + " " + unit + local(" の到達温度", " · Temperature") + " (°C)";
  const count = query("#vp-out-count");
  const existing = new Map([...readout.querySelectorAll("[data-vp-read]")].map(el => [el.dataset.vpRead, el]));
  let missing = 0, prev = query("#vp-condition");
  for (const {symbol,index,readings} of rows) {
    const r = byT ? readings.pressure : readings.celsius;
    if (r.value == null) { missing++; continue; }
    let item = existing.get(symbol);
    if (!item) {
      item = document.createElement("span");
      item.tabIndex = 0;
      item.dataset.vpRead = symbol;
    }
    existing.delete(symbol);
    const html = symbolCell(symbol,index) + "<span>" + r.text.replaceAll("<br>", " / ") + "</span>";
    if (item.innerHTML !== html) item.innerHTML = html;
    item.classList.toggle("vp-estimated", r.estimated);
    item.dataset.note = r.note;
    item.setAttribute("aria-description", r.note);
    if (prev.nextElementSibling !== item) prev.after(item);
    prev = item;
  }
  existing.forEach(item => item.remove());
  count.hidden = !missing;
  count.textContent = local("範囲外　" + missing + (selected.has("P") ? "件" : "元素"), missing + " out of range");
}

let renderedChart;
function renderChart() {
  const g = graph = dimensions();
  if (g.right <= g.left || g.bottom <= g.top) return;
  const geometry = curveGeometry(g);
  const active = activeCursor(g);

  if (renderedChart?.geometry !== geometry) {
    plot.setAttribute("viewBox", "0 0 " + g.width + " " + g.height);
    const box = {x:g.left, y:g.top, width:g.right-g.left, height:g.bottom-g.top};
    plot.innerHTML = '<defs><clipPath id="vp-clip">' + tag("rect", box) + "</clipPath></defs>" +
      '<g class="vp-axes-layer"></g><g clip-path="url(#vp-clip)">' + renderStaticCurves(g,geometry.records) +
      '</g><g class="vp-cursor-layer"></g><g class="vp-marker-layer"></g>' +
      '<g class="vp-label-layer" clip-path="url(#vp-clip)"></g>';
    if (!selected.size) {
      plot.innerHTML += svgText(
        (g.left + g.right) / 2, (g.top + g.bottom) / 2,
        local("周期表で元素を選ぶ", "Choose an element in the periodic table"),
        { "text-anchor":"middle", "dominant-baseline":"central", fill: "var(--mt-muted)", "font-size":g.narrow ? 14 : 17 },
      );
    }
    renderedChart = { geometry };
  }
  if (renderedChart.axisUnit !== unit) {
    plot.querySelector(".vp-axes-layer").innerHTML = renderAxes(g);
    const missing = geometry.records.filter(r => properties[r.symbol].hook && !r.parts.length &&
      !segments[r.symbol].some(s => clipSegment(s, g.full.pressure)));
    const message = query("#vp-coverage");
    message.hidden = !missing.length;
    message.textContent = missing.map(({symbol}) => symbol + local(" は表示圧力域外（", " outside this range (") +
      coverage(symbol) + local("）", ")")).join(" · ");
    query("#vp-axis-unit").textContent = "(" + unit + ")";
    renderedChart.ticks = [...plot.querySelectorAll(".vp-axes-layer text")].map(el => {
      const {x,y,width,height} = el.getBBox();
      return {el, box:{left:x,right:x+width,top:y,bottom:y+height}, isAtm:el.classList.contains("vp-atmosphere-label")};
    });
    renderedChart.axisUnit = unit;
  }
  const { markers, labels } = renderActiveCurves(g, geometry, active);
  plot.querySelector(".vp-cursor-layer").innerHTML = cursorMarkup(g,active);
  if (renderedChart.markers !== markers) {
    plot.querySelector(".vp-marker-layer").innerHTML = markers;
    renderedChart.markers = markers;
  }
  if (renderedChart.labels !== labels) {
    plot.querySelector(".vp-label-layer").innerHTML = labels;
    renderedChart.labels = labels;
  }
  for (const {el,box,isAtm} of renderedChart.ticks) {
    const covered = active && overlaps(box,active.badge,3);
    el.style.visibility = covered || (!isAtm && geometry.reference && overlaps(box,geometry.reference,3)) ? "hidden" : "";
  }
  const temperatureMode = mode === "temperature";
  measureButton.setAttribute("aria-pressed", String(interaction === "cursor"));
  panButton.setAttribute("aria-pressed", String(interaction === "pan"));
  areaButton.setAttribute("aria-pressed", String(interaction === "area"));
  plot.dataset.vpInteraction = interaction;
  const fullScale = axis => g.view[axis][1] - g.view[axis][0] >= g.full[axis][1] - g.full[axis][0] - 1e-9;
  zoomOutButton.disabled = fullScale("temperature") && fullScale("pressure");
  resetViewButton.disabled = g.atFull;
  zoomInButton.disabled = !selected.size ||
    g.view.temperature[1] - g.view.temperature[0] <= minimumTemperatureSpan + 1e-8 &&
    g.view.pressure[1] - g.view.pressure[0] <= minimumPressureSpan + 1e-8;
  if (interaction !== "cursor") {
    plot.setAttribute("role", "group");
    plot.setAttribute("aria-label", interaction === "area" ? local("範囲を指定して拡大", "Zoom to area") :
      local("グラフの表示範囲を移動", "Pan the chart"));
    for (const name of ["orientation", "valuemin", "valuemax", "valuenow", "valuetext"]) {
      plot.removeAttribute("aria-" + name);
    }
    return;
  }
  plot.setAttribute("role", "slider");
  plot.setAttribute("aria-label",temperatureMode
    ? local("グラフ上の指定温度", "Selected temperature on the chart")
    : local("グラフ上の指定蒸気圧", "Selected pressure on the chart"));
  plot.setAttribute("aria-orientation", temperatureMode ? "horizontal" : "vertical");
  const bounds = temperatureMode ? [g.start, g.end] : g.view.pressure.map(value => 10 ** value);
  const cursor = temperatureMode ? kelvin : pascals;
  const current = clamp(cursor,...bounds);
  plot.setAttribute("aria-valuemin", bounds[0]);
  plot.setAttribute("aria-valuemax", bounds[1]);
  plot.setAttribute("aria-valuenow", current);
  plot.setAttribute("aria-valuetext", temperatureMode ? temperatureLabel(kelvin) + " K" : pressureText(pascals) + " " + unit);
}



function syncInputs(except = null) {
  if (except !== fieldK) fieldK.value = inputNumber(kelvin);
  if (except !== fieldC) fieldC.value = inputNumber(toCelsius(kelvin));
  if (except !== fieldP) fieldP.value = inputNumber(fromPascals(pascals, unit));
  query("#vp-field-unit").textContent = unit;
}
function setStatus(text = "") {
  status.textContent = text;
  status.hidden = !text;
}
function update(except = null) {
  hideDetail();
  syncInputs(except);
  renderChart();
  renderTable();
  updateHighlight(true);
}
function changeMode(value) {
  mode = value;
  all("[data-vp-mode]").forEach(button => button.setAttribute("aria-pressed", String(button.dataset.vpMode === mode)));
  const temperatureMode = mode === "temperature";
  query("#vp-temperatures").hidden = !temperatureMode;
  query("#vp-pressures").hidden = temperatureMode;
  syncDragHint();
  setStatus();
  update();
}

function syncDragHint() {
  query("#vp-drag-hint").textContent = interaction === "area"
    ? local("ドラッグで囲んだ範囲を拡大", "Drag a rectangle to zoom")
    : interaction === "pan"
    ? local("ドラッグで表示範囲を移動", "Drag to pan")
    : mode === "temperature"
      ? local("縦線をドラッグして温度を変更", "Drag the vertical line to set temperature")
      : local("横線をドラッグして蒸気圧を変更", "Drag the horizontal line to set pressure");
}
function readElectrodeHandoff() {
  const options = new URLSearchParams(location.search);
  if (options.get("from") !== "electrode-materials") return null;
  const names = (options.get("elements") ?? "").split(",").map(name => name.trim());
  const symbols = [...new Set(names.filter(name => Object.hasOwn(segments, name)))].slice(0, 2);
  if (!symbols.length) return null;

  const requestedUnit = options.get("pressureUnit");
  const unit = requestedUnit === "mbar" || requestedUnit === "Pa" ? requestedUnit : "Torr";
  const requestedPressure = Number(options.get("pressurePa"));
  const pascals = Number.isFinite(requestedPressure) && requestedPressure > 0 ? requestedPressure : toPascals(1, unit);
  return { symbols, unit, pascals };
}

function syncUnitSelection() {
  all("[data-vp-unit]").forEach(button => {
    button.setAttribute("aria-pressed", String(button.dataset.vpUnit === unit));
  });
}

function bindInputs() {
  all("[data-vp-mode]").forEach(button => {
    button.addEventListener("click", () => changeMode(button.dataset.vpMode));
  });
  all("[data-vp-unit]").forEach(button => button.addEventListener("click", () => {
    unit = button.dataset.vpUnit;
    syncUnitSelection();
    setStatus();
    update();
  }));
  for (const input of [fieldK, fieldC, fieldP]) {
    input.addEventListener("input", () => {
      const candidate = input.valueAsNumber;
      const physical = input === fieldP ? toPascals(candidate, unit) : input === fieldK ? candidate : toKelvin(candidate);
      if (!Number.isFinite(physical) || physical <= 0) {
        input.setAttribute("aria-invalid", "true");
        setStatus(input === fieldP ? local("蒸気圧は正の値を入力する。", "Enter a positive pressure.")
          : local("絶対零度より高い温度を入力する。", "Enter a temperature above absolute zero."));
        return;
      }
      input.removeAttribute("aria-invalid");
      setStatus();
      if (input === fieldP) pascals = physical;
      else kelvin = physical;
      update(input);
    });
    input.addEventListener("blur", () => {
      if (input.getAttribute("aria-invalid") === "true") {
        input.removeAttribute("aria-invalid");
        setStatus();
      }
      syncInputs();
    });
  }
}
function pointerCoordinates(event) {
  const rect = plot.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * graph.width / rect.width,
    y: (event.clientY - rect.top) * graph.height / rect.height,
  };
}
function moveCursor(point) {
  if (mode === "temperature") {
    const t = graph.tAt(point.x);
    const pixel = t * ((graph.end / graph.start) ** (1 / (graph.right - graph.left)) - 1);
    const digits = Math.max(t < 10 ? 3 : t < 100 ? 2 : 1, -Math.floor(Math.log10(pixel)));
    kelvin = Number(t.toFixed(digits));
  }
  else pascals = graph.pAt(point.y);
  setStatus();
  update();
}
function selectTool(tool) {
  cancelArea();
  interaction = tool;
  syncDragHint();
  renderChart();
}

function cancelArea() {
  selectionStart = null;
  plot.querySelector(".vp-selection")?.remove();
}

function areaBounds(point) {
  const { left, top, bottom, right } = graph;
  const x = clamp(point.x, left, right), y = clamp(point.y, top, bottom);
  return {
    x: Math.min(x, selectionStart.x), y: Math.min(y, selectionStart.y),
    width: Math.abs(x - selectionStart.x), height: Math.abs(y - selectionStart.y),
  };
}

function drawArea(point) {
  let box = plot.querySelector(".vp-selection");
  if (!box) {
    box = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    box.setAttribute("class", "vp-selection");
    plot.append(box);
  }
  for (const [attr, value] of Object.entries(areaBounds(point))) box.setAttribute(attr, value);
}

function finishArea(point) {
  const { x, y, width, height } = areaBounds(point);
  cancelArea();
  if (width < 6 || height < 6) return;
  // Map each pair of edges independently in log coordinates. The drag
  // direction and aspect ratio must not change which data were selected.
  const lo = fraction({ x, y:y+height }, graph);
  const hi = fraction({ x:x+width, y }, graph);
  const slice = ([a,b], i) => [a + lo[i] * (b-a), a + hi[i] * (b-a)];
  setView({ temperature:slice(graph.view.temperature,0), pressure:slice(graph.view.pressure,1) }, {box:true});
}
for (const button of viewControls.querySelectorAll("button")) {
  const label = button.querySelector(local(".i18n-ja", ".i18n-en")).textContent;
  button.setAttribute("aria-label", label);
  button.title = label;
}
measureButton.addEventListener("click", () => selectTool("cursor"));
panButton.addEventListener("click", () => selectTool(interaction === "pan" ? "cursor" : "pan"));
areaButton.addEventListener("click", () => selectTool(interaction === "area" ? "cursor" : "area"));
zoomInButton.addEventListener("click", () => zoomView(1 / zoomFactor));
zoomOutButton.addEventListener("click", () => zoomView(zoomFactor));
resetViewButton.addEventListener("click", () => setView(null));

function insidePlot(point) {
  return point.x >= graph.left && point.x <= graph.right && point.y >= graph.top && point.y <= graph.bottom;
}

function gesturePosition() {
  const [first, second] = pointers.values();
  if (!second) return { point: first, distance: null };
  return {
    point: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    distance: Math.max(1, Math.hypot(first.x - second.x, first.y - second.y)),
  };
}

function startViewGesture() {
  const { point, distance } = gesturePosition();
  viewGesture = { graph, anchor: fraction(point, graph), distance };
}

let viewFrame = null;
function drawViewGesture() {
  viewFrame = null;
  const { point, distance } = gesturePosition();
  const origin = viewGesture.graph;
  const scale = viewGesture.distance && distance ? viewGesture.distance / distance : 1;
  setView(origin.view, {scale, anchor:viewGesture.anchor, position:fraction(point, origin)});
}

let touchStart = null;
function startPointer(event) {
  if (!graph || event.button !== 0 || pointers.size >= 2 || (pointers.size && event.pointerType !== "touch")) return;
  const point = pointerCoordinates(event);
  if (!insidePlot(point)) return;
  plot.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, point);
  if (pointers.size === 2) {
    cancelArea();
    drag = null;
    if (touchStart && (kelvin !== touchStart.kelvin || pascals !== touchStart.pascals)) {
      ({ kelvin, pascals } = touchStart);
      update();
    }
    touchStart = null;
    if (viewFrame !== null) cancelAnimationFrame(viewFrame);
    viewFrame = null;
    startViewGesture();
  } else if (interaction === "area" || event.shiftKey) {
    pointerElement = null;
    updateHighlight();
    selectionStart = point;
  } else if (interaction === "pan") {
    startViewGesture();
  } else if (event.pointerType === "touch") {
    touchStart = { point, kelvin, pascals };
  } else {
    drag = point;
    moveCursor(point);
  }
}
function movePointer(event) {
  if (pointers.has(event.pointerId)) {
    const point = pointerCoordinates(event);
    pointers.set(event.pointerId, point);
    if (selectionStart) {
      drawArea(point);
    } else if (viewGesture) {
      if (viewFrame === null) viewFrame = requestAnimationFrame(drawViewGesture);
    } else if (drag || (touchStart && Math.hypot(point.x - touchStart.point.x, point.y - touchStart.point.y) >= 5)) {
      drag = point;
      moveCursor(point);
    }
  } else if (event.pointerType !== "touch" && event.target instanceof Element &&
      event.target.classList.contains("vp-curve-hit")) {
    // A neighbouring curve's wide hit area may sit above the visible stroke.
    const stroke = document.elementsFromPoint(event.clientX, event.clientY)
      .find(element => element.matches("polyline[data-curve]"));
    pointerElement = elementOf(stroke ?? event.target);
    updateHighlight();
  }
}
plot.addEventListener("pointerdown", startPointer);
plot.addEventListener("pointermove", movePointer);
for (const type of ["pointerup","pointercancel","lostpointercapture"]) {
  plot.addEventListener(type, event => {
    if (!pointers.has(event.pointerId)) return;
    if (selectionStart) {
      pointers.delete(event.pointerId);
      if (type === "pointerup") finishArea(pointerCoordinates(event));
      else cancelArea();
      return;
    }
    if (viewFrame !== null) {
      cancelAnimationFrame(viewFrame);
      drawViewGesture();
    }
    pointers.delete(event.pointerId);
    if (viewGesture) {
      if (pointers.size) startViewGesture();
      else viewGesture = null;
      return;
    }
    if (touchStart && !drag && type === "pointerup") moveCursor(pointerCoordinates(event));
    touchStart = null;
    if (!drag) return;
    drag = null;
    pointerElement = type === "pointerup" && event.pointerType !== "touch"
      ? elementOf(document.elementFromPoint(event.clientX, event.clientY)) : null;
    renderTable();
    updateHighlight(true);
  });
}
plot.addEventListener("wheel", event => {
  if (!graph || pointers.size || !(event.ctrlKey || event.metaKey)) return;
  const point = pointerCoordinates(event);
  if (!insidePlot(point)) return;
  event.preventDefault();
  const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? graph.height : 1);
  zoomView(Math.exp(clamp(delta, -200, 200) * .0025), fraction(point, graph));
}, { passive:false });
plot.addEventListener("keydown", event => {
  if (!graph || pointers.size) return;
  if (["+", "=", "-", "0"].includes(event.key) && !event.ctrlKey && !event.metaKey) {
    event.preventDefault();
    if (event.key === "0") setView(null);
    else zoomView(event.key === "-" ? zoomFactor : 1 / zoomFactor);
    return;
  }
  const arrow = {ArrowRight:[1,0], ArrowUp:[0,1], ArrowLeft:[-1,0], ArrowDown:[0,-1]}[event.key];
  if (interaction !== "cursor") {
    if (!arrow) return;
    event.preventDefault();
    const step = event.shiftKey ? .35 : .12;
    const position = arrow.map(direction => .5 - step * direction);
    setView(graph.view, {position});
    return;
  }
  const direction = arrow?.find(value => value !== 0);
  if (!direction && event.key !== "Home" && event.key !== "End") return;
  event.preventDefault();
  const isTemperature = mode === "temperature";
  const [minimum, maximum] = isTemperature ? [graph.start, graph.end] : graph.view.pressure;
  const current = isTemperature ? kelvin : Math.log10(pascals);
  let value;
  if (direction) {
    const t = clamp(current, minimum, maximum);
    const step = !isTemperature ? .05 : t < 10 ? .001 : t < 100 ? .01 : 1;
    value = clamp(t + direction * step * (event.shiftKey ? 10 : 1), minimum, maximum);
  } else {
    value = event.key === "Home" ? minimum : maximum;
  }
  if (isTemperature) kelvin = value;
  else pascals = 10 ** value;
  setStatus();
  update();
});
compare.tHead.addEventListener("click", event => {
  const button = event.target.closest("button[data-vp-sort]");
  if (!button) return;
  const column = button.dataset.vpSort;
  sortDirection = column === sortColumn ? -sortDirection : 1;
  sortColumn = column;
  renderTable();
  updateHighlight(true);
});

for (const type of ["pointerover", "pointerout"]) root.addEventListener(type, trackHover);
const visibleFocus = node => node instanceof Element && node.matches(":focus-visible") ? elementOf(node) : null;
root.addEventListener("focusin", event => {
  focusElement = visibleFocus(event.target);
  if (focusElement) pointerElement = null;
  updateHighlight();
});
root.addEventListener("focusout", event => {
  focusElement = visibleFocus(event.relatedTarget);
  updateHighlight();
});

const detail = query("#vp-detail");
let detailCell;
function showDetail(event) {
  const cell = event.target.closest("[data-note]");
  if (!cell) return;
  detailCell = cell;
  detail.textContent = cell.dataset.note;
  detail.hidden = false;
  const box = cell.getBoundingClientRect();
  const left = clamp(box.left + (box.width - detail.offsetWidth) / 2, 8, window.innerWidth - detail.offsetWidth - 8);
  detail.style.left = left + "px";
  const above = box.top - detail.offsetHeight - 6;
  detail.style.top = (above > 6 ? above : box.bottom + 6) + "px";
}
const hideDetail = () => { detailCell = null; detail.hidden = true; };
for (const type of ["pointerover","focusin","click"]) root.addEventListener(type, showDetail);
for (const type of ["pointerout","focusout"]) root.addEventListener(type, hideDetail);
window.addEventListener("scroll", () => {
  if (!detailCell) return;
  // A focus or pointer action may also scroll its cell into view.
  const box = detailCell.getBoundingClientRect();
  const list = (readout.contains(detailCell) ? readout : resultScroller).getBoundingClientRect();
  if ((detailCell.matches(":hover") || detailCell.matches(":focus-visible")) &&
      box.top >= Math.max(0, list.top) && box.bottom <= Math.min(window.innerHeight, list.bottom)) {
    showDetail({ target:detailCell });
  } else hideDetail();
}, { capture:true, passive:true });
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  hideDetail();
  if (selectionStart) cancelArea();
  else if (interaction !== "cursor") selectTool("cursor");
});
document.addEventListener("pointerdown", e => { if (!e.target.closest("[data-note]")) hideDetail(); });

function addSeries(symbol) {
  const existing = new Set(selected.values());
  let index = 0;
  while (existing.has(index)) index++;
  selected.set(symbol,index);
}

periodic.addEventListener("click", event => {
  const button = event.target.closest("button[data-vp-element]");
  if (!button || button.disabled) return;
  const symbol = button.dataset.vpElement;
  const added = !selected.has(symbol);
  const ids = seriesFor(symbol);
  for (const id of ids) {
    if (added) addSeries(id);
    else selected.delete(id);
  }
  viewport = null;
  updatePeriodicTable();
  update();
  if (added) ids.forEach(revealResult);
});
query("#vp-default").addEventListener("click", () => {
  selected.clear();
  initialSeries.forEach(addSeries);
  viewport = null;
  resultScroller.scrollTop = 0;
  updatePeriodicTable();
  update();
});
query("#vp-clear").addEventListener("click", () => {
  selected.clear();
  viewport = null;
  updatePeriodicTable();
  update();
  query("#vp-elements").focus({preventScroll:true});
});
query('.vp-toggle').setAttribute("aria-label", local("指定する量", "Quantity to set"));

populatePeriodicTable();
updatePeriodicTable();
bindInputs();
syncUnitSelection();
changeMode(mode);
const chartResize = new ResizeObserver(() => {
  cancelArea();
  renderChart();
  updateHighlight(true);
});
chartResize.observe(plot);
