import { chartSegments, clipSegment, segmentLogPa } from "./model.mjs";

// Both dimensions are expressed in decades (K, Pa).
export const minimumTemperatureSpan = .0025;
export const minimumPressureSpan = .05;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const span = ([lo, hi]) => hi - lo;

function limitAxis(range, bounds, minimum, scale, before, after) {
  const length = Math.max(minimum, span(range) * scale);
  if (length >= span(bounds) - 1e-10) return bounds;
  const start = range[0] + (before * span(range) - after * length);
  const lo = clamp(start, bounds[0], bounds[1] - length);
  return [lo, lo + length];
}

// Distance to translate a window so it intersects the given interval.
const shift = ([lo, hi], a, b) => a > hi ? a-hi : b < lo ? b-lo : 0;
function inset(range, bounds) {
  const pad = Math.min(.10 * span(range), (span(bounds) - span(range)) / 2);
  return [range[0] + pad, range[1] - pad];
}

// A bounding box alone leaves empty corners (e.g. hot and low pressure).
// Keep an actual curve in sight, including when the selected curves have
// widely separated temperature domains. Never bridge a data gap.
function keepDataVisible(view, full, ids, fixedAxis, box) {
  const x = box ? view.temperature : inset(view.temperature, full.temperature);
  const y = box ? view.pressure : inset(view.pressure, full.pressure);
  const t0 = 10 ** x[0], t1 = 10 ** x[1];
  const width = span(view.temperature), height = span(view.pressure);
  let best;
  function consider(dx, dy) {
    // A purely vertical drag should preserve temperature, and vice versa.
    const offAxis = (fixedAxis === "temperature" && dx !== 0) || (fixedAxis === "pressure" && dy !== 0);
    const cost = (dx / width) ** 2 + (dy / height) ** 2;
    if (!best || (best.offAxis && !offAxis) || (offAxis === best.offAxis && cost < best.cost)) {
      best = { dx, dy, offAxis, cost };
    }
  }
  for (const id of ids) for (const s of chartSegments[id]) {
    if (clipSegment(s, y, t0, t1)) return view;
  }
  // Decline an empty box rather than zooming to a different rectangle.
  if (box) return null;
  for (const id of ids) for (const s of chartSegments[id]) {
    // The monotone segment either reaches this temperature window or
    // has a unique nearest endpoint. Check the other projection too.
    const a = clamp(t0, s.start, s.end), b = clamp(t1, s.start, s.end);
    const dx = shift(x, Math.log10(s.start), Math.log10(s.end));
    consider(dx, shift(y, segmentLogPa(s, a), segmentLogPa(s, b)));
    const overlap = clipSegment(s, y);
    if (overlap) consider(shift(x, Math.log10(overlap[0]), Math.log10(overlap[1])), 0);
  }
  if (!best) return full;
  const move = (axis, delta) => {
    const range = view[axis], bounds = full[axis];
    const d = clamp(delta, bounds[0]-range[0], bounds[1]-range[1]);
    return d ? [range[0]+d, range[1]+d] : range;
  };
  return { temperature:move("temperature",best.dx), pressure:move("pressure",best.dy) };
}

const center = [.5, .5];
export function frameView(view, full, ids, {scale = 1, anchor = center, position = anchor, box = false} = {}) {
  if (!ids.length) return full;
  const temperature = limitAxis(view.temperature, full.temperature, minimumTemperatureSpan, scale, anchor[0], position[0]);
  const pressure = limitAxis(view.pressure, full.pressure, minimumPressureSpan, scale, anchor[1], position[1]);
  if (temperature === full.temperature && pressure === full.pressure) return full;
  let fixed = null;
  if (scale === 1 && anchor[0] === position[0]) fixed = "temperature";
  if (scale === 1 && anchor[1] === position[1]) fixed = "pressure";
  return keepDataVisible({temperature, pressure}, full, ids, fixed, box);
}
