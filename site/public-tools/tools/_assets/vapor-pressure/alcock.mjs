
import { vaporFits } from "./data.mjs";

export const LOG_PA_LIMIT = Object.freeze([-10, 2]);
export const PASCALS_PER_UNIT = Object.freeze({
  Pa: 1,
  Torr: 101325 / 760,
  mbar: 100,
});
export const toKelvin = celsius => celsius + 273.15;
export const toCelsius = kelvin => kelvin - 273.15;
// Table I [8] uses mmHg at the stated precision of a Torr. Keep the
// selectable units (also used by the electrode tool) unchanged.
const pascalFactor = unit => PASCALS_PER_UNIT[unit === "mmHg" ? "Torr" : unit];
export const toPascals = (value, unit) => value * pascalFactor(unit);
export const fromPascals = (value, unit) => value / pascalFactor(unit);

export function logPressure(temperature, fit) {
  const [, , , a, b, c, d] = fit;
  return 5.006 + a + b / temperature + c * Math.log10(temperature) + d * temperature / 1000;
}

export function solveTemperature(fit, low, high, logTarget) {
  // All adopted fits are strictly increasing in their stated temperature intervals.
  for (let i = 0; i < 44; i++) {
    const middle = (low + high) / 2;
    if (logPressure(middle, fit) < logTarget) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

function supportedSegments(element) {
  const result = [];
  let previousEnd = 0;
  for (const fit of element.fits) {
    // W and Pu each have overlapping same-phase fits. Use the first through its end.
    // Each new expression begins its own segment so no interpolation bridges the boundary.
    const minT = Math.max(fit[1], previousEnd);
    const maxT = fit[2];
    previousEnd = Math.max(previousEnd, maxT);
    if (minT >= maxT) continue;

    const [minP, maxP] = LOG_PA_LIMIT;
    const low = logPressure(minT, fit);
    const high = logPressure(maxT, fit);
    if (high < minP || low > maxP) continue;
    const start = low < minP ? solveTemperature(fit, minT, maxT, minP) : minT;
    const end = high > maxP ? solveTemperature(fit, minT, maxT, maxP) : maxT;
    result.push({ fit, start, end, low: Math.max(low, minP), high: Math.min(high, maxP) });
  }
  return result;
}

export const segments = Object.fromEntries(
  Object.entries(vaporFits).map(([symbol, element]) => [symbol, supportedSegments(element)]),
);
