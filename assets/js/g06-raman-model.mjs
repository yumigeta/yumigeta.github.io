export const excitationWavelength = 532;
export const spectrumRange = [1200, 2850];
export const zoomRange = [1545, 1660];

// The first width and height are for a sample with few defects. The second
// are for the same model after introducing defects.
export const peakComponents = [
  {band: 'D', center: 1345, widths: [26, 26], heights: [0.015, 0.75]},
  {band: 'G', center: 1582, widths: [15, 18], heights: [1, 1]},
  {band: 'D′', center: 1620, widths: [14, 14], heights: [0.002, 0.10]},
  {band: 'D+D″', center: 2445, widths: [18, 18], heights: [0.060, 0.045]},
  {band: 'D+D″', center: 2465, widths: [36, 36], heights: [0.020, 0.015]},
  {band: '2D', center: 2680, widths: [28, 34], heights: [2.50, 1.70]},
  {band: 'D+D′', center: 2940, widths: [40, 40], heights: [0.002, 0.08]},
  {band: '2D′', center: 3240, widths: [24, 24], heights: [0.06, 0.04]},
];

export function lorentzian(shift, center, width, height) {
  return height / (1 + 4 * ((shift - center) / width) ** 2);
}

export function peakCenter(band) {
  return peakComponents.find(component => component.band === band).center;
}

export function modelSpectrum(hasDefects) {
  const state = hasDefects ? 1 : 0;
  const sum = shift => peakComponents.reduce((intensity, {center, widths, heights}) =>
    intensity + lorentzian(shift, center, widths[state], heights[state]), 0);
  // Wings of the other components also contribute at the center of G.
  const normalization = sum(peakCenter('G'));
  const at = shift => sum(shift) / normalization;
  const [first, last] = spectrumRange;
  const step = 0.5;
  const samples = Array.from({length: (last - first) / step + 1}, (_, index) => {
    const shift = first + index * step;
    return [shift, at(shift)];
  });
  return {at, samples};
}
