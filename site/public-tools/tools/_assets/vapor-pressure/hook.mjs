// R. E. Honig & H. O. Hook, RCA Review 21, 360–368 (1960) [8].
// Table I (p. 363). Columns are powers of ten in mmHg, including blanks.
// The breakdown by phase uses Table II (p. 364). All temperatures are K.
// refs are the paper's Table I citations. No new fits or isotope corrections.
export const hookMmHg = Array.from({length: 17}, (_, i) => 10 ** (i - 13));
export const hookData = {
  H: {
    gas: "H2", refs: [12], original: [14, 21], meltK: 13.96, boilK: 20.39,
    kelvin: [2.67, 2.83, 3.01, 3.21, 3.45, 3.71, 4.03, 4.40, 4.84, 5.38, 6.05, 6.90, 8.03, 9.55, 11.70, 15.10, 21.4],
  },
  He: {
    // Liquid ⁴He. Split at the historical λ temperature, not a melting point.
    gas: "He", refs: [17], original: [0.9, 5.2], transitions: [2.186], meltK: null, boilK: 4.2160,
    kelvin: [null, null, null, null, null, null, null, null, null, null, null, null, 0.980, 1.268, 1.738, 2.634, 4.518],
  },
  N: {
    gas: "N2", refs: [1, 19], original: [54, 128], transitions: [35.62], meltK: 63.18, boilK: 77.36,
    kelvin: [18.1, 19.0, 20.0, 21.1, 22.3, 23.7, 25.2, 27.0, 29.0, 31.4, 34.1, 37.5, 41.7, 47.0, 54.0, 63.4, 80.0],
  },
  O: {
    gas: "O2", refs: [1, 23], original: [57, 154], transitions: [23.89, 43.80], meltK: 54.36, boilK: 90.19,
    kelvin: [21.8, 22.8, 24.0, 25.2, 26.6, 28.2, 29.9, 31.9, 34.1, 36.7, 39.8, 43.3, 48.1, 54.1, 62.7, 74.5, 92.8],
  },
  F: {
    // The sole parenthesized entry, 1 mmHg, is an extrapolation of the liquid equation.
    gas: "F2", refs: [11], original: [54, 89], transitions: [45.55], meltK: 53.54, boilK: 85.02,
    liquidExtrapolationK: [52.2],
    kelvin: [null, null, null, null, null, null, null, null, null, null, null, null, null, 52.2, 59.5, 70.5, 87.5],
  },
  Ne: {
    gas: "Ne", refs: [22], original: [15, 45], meltK: 24.55, boilK: 27.07,
    kelvin: [5.50, 5.79, 6.11, 6.47, 6.88, 7.34, 7.87, 8.48, 9.19, 10.05, 11.05, 12.30, 13.85, 15.80, 18.45, 22.1, 27.5],
  },
  Cl: {
    gas: "Cl2", refs: [1, 10], original: [162, 420], meltK: 172.16, boilK: 239.10,
    kelvin: [66.1, 69.1, 72.4, 76.0, 80.0, 84.4, 89.4, 95.1, 101.5, 109.0, 117.5, 127.5, 140.0, 155.0, 173.0, 201, 245],
  },
  Ar: {
    gas: "Ar", refs: [5], original: [82, 88], meltK: 83.78, boilK: 87.29,
    kelvin: [20.3, 21.3, 22.5, 23.7, 25.2, 26.8, 28.6, 30.6, 33.1, 35.9, 39.2, 43.2, 48.2, 54.4, 62.5, 73.4, 89.9],
  },
  Br: {
    gas: "Br2", refs: [1], original: [253, 331], meltK: 265.95, boilK: 331.4,
    kelvin: [102.0, 106.5, 111.0, 116.5, 122.0, 128.5, 135.5, 143.5, 152.5, 163.0, 174.5, 188.5, 204, 224, 248, 282, 339],
  },
  Kr: {
    gas: "Kr", refs: [5, 18], original: [63, 121], meltK: 115.9, boilK: 119.75,
    kelvin: [27.9, 29.4, 30.9, 32.7, 34.6, 36.8, 39.3, 42.2, 45.5, 49.4, 53.9, 59.4, 66.3, 74.8, 85.9, 101.0, 123.5],
  },
  I: {
    gas: "I2", refs: [3], original: [298, 456], meltK: 386.8, boilK: 456,
    kelvin: [141.5, 147.5, 154.0, 161.5, 169.5, 178.5, 188.5, 199.5, 212, 226, 243, 262, 285, 312, 345, 389, 471],
  },
  Xe: {
    gas: "Xe", refs: [5], original: [110, 166], meltK: 161.3, boilK: 165.04,
    kelvin: [38.5, 40.5, 42.7, 45.1, 47.7, 50.8, 54.2, 58.2, 62.7, 68.1, 74.4, 82.1, 91.5, 103.5, 118.5, 139.5, 170.0],
  },
};
