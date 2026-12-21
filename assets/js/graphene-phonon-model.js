/* G05 phonon adapter. Uses the existing QE/Phonopy export and its verified
 * branch connections; it never sorts modes into branches or interpolates
 * eigenvectors. Cartesian lengths: nm; wavevectors: nm^-1; frequency: cm^-1. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GraphenePhononModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DATA_URL = '/assets/data/graphene-raman/datasets.json';
  const SOURCE_ID = 'QEPhonopy20261220';
  // These are identities in the supplied branch_of table, not frequency ranks.
  const BRANCHES = Object.freeze([
    { id: 0, name: 'ZA', legacyName: 'oTA', plane: 'out-of-plane', family: 'acoustic', direction: 'out-of-plane' },
    { id: 1, name: 'TA', legacyName: 'iTA', plane: 'in-plane', family: 'acoustic', direction: 'transverse' },
    { id: 2, name: 'LA', legacyName: 'iLA', plane: 'in-plane', family: 'acoustic', direction: 'longitudinal' },
    { id: 3, name: 'ZO', legacyName: 'oTO', plane: 'out-of-plane', family: 'optical', direction: 'out-of-plane' },
    { id: 4, name: 'TO', legacyName: 'iTO', plane: 'in-plane', family: 'optical', direction: 'transverse' },
    { id: 5, name: 'LO', legacyName: 'iLO', plane: 'in-plane', family: 'optical', direction: 'longitudinal' }
  ].map(Object.freeze));
  const DEGENERACY_TOLERANCE_CM = 0.002;
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const complexNormSquared = e => e.reduce((sum, v) => sum + v[0] ** 2 + v[1] ** 2, 0);
  const finite = (number, name) => {
    if (!Number.isFinite(number)) throw new TypeError('Invalid phonon ' + name);
    return number;
  };
  const vector = (value, size, name) => {
    if (!Array.isArray(value) || value.length !== size) throw new TypeError('Invalid phonon ' + name);
    value.forEach(number => finite(number, name));
  };
  const permutation = (value, name) => {
    if (!Array.isArray(value) || value.length !== 6 ||
        new Set(value).size !== 6 || value.some(id => !Number.isInteger(id) || id < 0 || id > 5)) {
      throw new TypeError('Invalid phonon ' + name);
    }
  };

  function validate(dataset) {
    const p = dataset && dataset.phonons;
    const source = dataset?.sources?.[p?.source_id];
    const isLegacy = p?.source_id === 'QEPhonopy20260912' && source?.kind === 'DFT-finite-displacement';
    const isDFPT = p?.source_id === SOURCE_ID && source?.kind === 'DFT-DFPT';
    if (!isLegacy && !isDFPT) {
      throw new TypeError('The calculated QE/Phonopy dataset is required');
    }
    if (isDFPT && (source.force_constants_correction?.asr !== 'all' || source.force_constants_correction.huang !== true)) {
      throw new TypeError('Rotational and Huang force-constant conditions are required');
    }
    if (!source.branch_tracking || !source.phase_convention || !source.gamma_basis) {
      throw new TypeError('Calculated branch, phase, and Gamma basis provenance is required');
    }
    if (!Array.isArray(p.points) || p.points.length < 3 ||
        !Array.isArray(p.branch_of) || p.branch_of.length !== p.points.length) {
      throw new TypeError('Stored q points and verified branch connections are required');
    }
    if (!Array.isArray(p.branch_names) || BRANCHES.some(b => p.branch_names[b.id] !== b.legacyName)) {
      throw new TypeError('Unknown calculated branch identities');
    }
    if (!Array.isArray(p.lattice_nm) || p.lattice_nm.length !== 2 ||
        !Array.isArray(p.tau_nm) || p.tau_nm.length !== 2) {
      throw new TypeError('Calculated lattice and A/B basis are required');
    }
    p.lattice_nm.forEach(v => vector(v, 2, 'lattice'));
    p.tau_nm.forEach(v => vector(v, 2, 'basis'));
    const [a1, a2] = p.lattice_nm;
    if (Math.abs(a1[0] * a2[1] - a1[1] * a2[0]) < 1e-12) throw new TypeError('Singular phonon lattice');
    if (!Array.isArray(p.path_labels) || p.path_labels.length !== 4 ||
        p.path_labels.map(mark => mark.label).join(',') !== 'Γ,K,M,Γ') {
      throw new TypeError('The stored Gamma-K-M-Gamma path is required');
    }
    p.path_labels.forEach(mark => {
      if (!Number.isInteger(mark.index) || mark.index < 0 || mark.index >= p.points.length) {
        throw new TypeError('Invalid phonon path boundary');
      }
    });
    let previousDistance = -Infinity;
    let maxNormError = 0, maxOrthogonalityError = 0, maxPlaneLeakage = 0;
    p.points.forEach((point, index) => {
      const distance = finite(point.distance_nm_inv, 'distance');
      if (distance <= previousDistance) throw new TypeError('Stored q distances must increase');
      previousDistance = distance;
      vector(point.Q_nm_inv, 2, 'wavevector');
      vector(point.frequency_cm, 6, 'frequency');
      permutation(p.branch_of[index], 'branch connection');
      permutation(point.source_band_indices, 'source mode indices');
      if (!Number.isInteger(point.source_q_index) || point.source_q_index < 0 ||
          !Array.isArray(point.eigenvectors) || point.eigenvectors.length !== 6) {
        throw new TypeError('Six calculated complex eigenvectors are required at every stored q');
      }
      point.eigenvectors.forEach((e, modeIndex) => {
        if (!Array.isArray(e) || e.length !== 6) throw new TypeError('Invalid phonon displacement components');
        e.forEach(component => vector(component, 2, 'complex eigenvector'));
        maxNormError = Math.max(maxNormError, Math.abs(complexNormSquared(e) - 1));
        const zWeight = complexNormSquared([e[2], e[5]]);
        const branch = BRANCHES[p.branch_of[index][modeIndex]];
        maxPlaneLeakage = Math.max(maxPlaneLeakage, branch.plane === 'out-of-plane' ? Math.abs(1 - zWeight) : zWeight);
        for (let previous = 0; previous < modeIndex; previous++) {
          let real = 0, imaginary = 0;
          e.forEach((v, d) => {
            const w = point.eigenvectors[previous][d];
            real += v[0] * w[0] + v[1] * w[1];
            imaginary += v[0] * w[1] - v[1] * w[0];
          });
          maxOrthogonalityError = Math.max(maxOrthogonalityError, Math.hypot(real, imaginary));
        }
      });
    });
    if (maxNormError > 1e-6 || maxOrthogonalityError > 1e-6 || maxPlaneLeakage > 1e-6) {
      throw new TypeError('Calculated mode normalization, orthogonality, or mirror polarization failed');
    }
    return Object.freeze({ maxNormError, maxOrthogonalityError, maxPlaneLeakage });
  }

  // The normalization is common to all six components of a selected mode.
  // It is an aid to visibility, not an absolute physical vibration amplitude.
  function normalization(mode) {
    return 1 / Math.max(
      Math.sqrt(complexNormSquared(mode.eigenvector.slice(0, 3))),
      Math.sqrt(complexNormSquared(mode.eigenvector.slice(3, 6)))
    );
  }

  function reciprocal(lattice) {
    const [a1, a2] = lattice;
    const determinant = a1[0] * a2[1] - a1[1] * a2[0];
    return Object.freeze({
      b1: Object.freeze([2 * Math.PI * a2[1] / determinant, -2 * Math.PI * a2[0] / determinant]),
      b2: Object.freeze([-2 * Math.PI * a1[1] / determinant, 2 * Math.PI * a1[0] / determinant])
    });
  }

  function create(dataset) {
    const validation = validate(dataset), p = dataset.phonons;
    const points = p.points, lattice = p.lattice_nm, tau = p.tau_nm;
    const source = dataset.sources[p.source_id];
    const isGamma = qIndex => Math.hypot(...points[checkIndex(qIndex)].Q_nm_inv) < 1e-8;
    function checkIndex(qIndex) {
      if (!Number.isInteger(qIndex) || qIndex < 0 || qIndex >= points.length) throw new RangeError('Select a stored q point');
      return qIndex;
    }
    const modeCache = new Map();
    function mode(qIndex, branchId) {
      checkIndex(qIndex);
      if (!Number.isInteger(branchId) || branchId < 0 || branchId > 5) throw new RangeError('Select one of the six stored branches');
      const key = qIndex * 6 + branchId;
      if (modeCache.has(key)) return modeCache.get(key);
      const point = points[qIndex], branch = BRANCHES[branchId];
      const modeIndex = p.branch_of[qIndex].indexOf(branchId);
      const eigenvector = point.eigenvectors[modeIndex];
      const q = point.Q_nm_inv, qNorm = Math.hypot(...q), gamma = isGamma(qIndex);
      const rawFrequency = point.frequency_cm[modeIndex];
      const degenerateBranches = point.frequency_cm.flatMap((frequency, index) =>
        Math.abs(frequency - rawFrequency) <= DEGENERACY_TOLERANCE_CM ? [p.branch_of[qIndex][index]] : []);
      // At Gamma the projected translation subspace is physically zero.
      // Keep signed calculation residuals in rawFrequency and the source data.
      const zero = gamma && branch.family === 'acoustic' && Math.abs(rawFrequency) <= DEGENERACY_TOLERANCE_CM;
      let longitudinalWeight = null;
      if (!gamma) {
        longitudinalWeight = [0, 3].reduce((sum, offset) => sum +
          (eigenvector[offset][0] * q[0] / qNorm + eigenvector[offset + 1][0] * q[1] / qNorm) ** 2 +
          (eigenvector[offset][1] * q[0] / qNorm + eigenvector[offset + 1][1] * q[1] / qNorm) ** 2, 0);
      }
      const outOfPlaneWeight = complexNormSquared([eigenvector[2], eigenvector[5]]);
      const abCorrelation = [0, 1, 2].reduce((sum, d) => sum +
        eigenvector[d][0] * eigenvector[d + 3][0] + eigenvector[d][1] * eigenvector[d + 3][1], 0) * 2;
      let label = branch.name, labelJa = branch.name;
      if (gamma && branch.family === 'acoustic') {
        label = 'Γ translation · basis ' + (branchId + 1);
        labelJa = 'Γ 並進 · 基底 ' + (branchId + 1);
      } else if (gamma && branch.plane === 'in-plane') {
        label = labelJa = 'E₂g · basis ' + (branchId === 5 ? '1' : '2');
        labelJa = 'E₂g · 基底 ' + (branchId === 5 ? '1' : '2');
      }
      const selected = Object.freeze({
        qIndex, branchId, modeIndex, name: branch.name, label, labelEn: label, labelJa,
        frequency: zero ? 0 : rawFrequency, rawFrequency, q, eigenvector,
        plane: branch.plane, family: branch.family,
        isGamma: gamma, isZero: zero, isDegenerate: degenerateBranches.length > 1,
        degenerateBranches: Object.freeze(degenerateBranches),
        longitudinalWeight, outOfPlaneWeight, abCorrelation,
        sourceQIndex: point.source_q_index, sourceBandIndex: point.source_band_indices[modeIndex]
      });
      if (zero && Math.abs(abCorrelation - 1) > 1e-6) throw new TypeError('Gamma zero modes must be calculated translations');
      modeCache.set(key, selected);
      return selected;
    }

    function nearestQ(distance) {
      finite(distance, 'selection distance');
      let low = 0, high = points.length - 1;
      while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (points[middle].distance_nm_inv < distance) low = middle + 1;
        else high = middle;
      }
      if (low > 0 && distance - points[low - 1].distance_nm_inv <= points[low].distance_nm_inv - distance) low--;
      return low;
    }
    function nearestMode(distance, frequency) {
      finite(frequency, 'selection frequency');
      const qIndex = nearestQ(distance);
      let selected = mode(qIndex, 0);
      for (let branchId = 1; branchId < 6; branchId++) {
        const candidate = mode(qIndex, branchId);
        if (Math.abs(candidate.frequency - frequency) < Math.abs(selected.frequency - frequency)) selected = candidate;
      }
      return selected;
    }
    function displacement(selected, cell, phase, displayAmplitude) {
      if (!selected || mode(selected.qIndex, selected.branchId) !== selected) throw new TypeError('Use a mode from this calculated dataset');
      vector(cell, 2, 'cell');
      if (cell.some(n => !Number.isInteger(n))) throw new RangeError('Cell indices must be integers');
      finite(phase, 'display phase'); finite(displayAmplitude, 'display amplitude');
      if (displayAmplitude < 0) throw new RangeError('Display amplitude must be nonnegative');
      const R = lattice[0].map((coordinate, d) => cell[0] * coordinate + cell[1] * lattice[1][d]);
      const theta = dot(selected.q, R) - (selected.isZero ? 0 : phase);
      const cosine = Math.cos(theta), sine = Math.sin(theta);
      const scale = displayAmplitude * normalization(selected);
      const flat = selected.eigenvector.map(([real, imaginary]) => scale * (real * cosine - imaginary * sine));
      return [flat.slice(0, 3), flat.slice(3, 6)];
    }

    const firstGamma = p.path_labels[0].index;
    const nearGammaIndex = firstGamma + 1;
    if (isGamma(nearGammaIndex)) throw new TypeError('A stored nonzero q near Gamma is required');
    const nearModes = [2, 1, 0, 5, 4, 3].map(branchId => mode(nearGammaIndex, branchId));
    // Verify the existing names using the actual first nonzero q eigenvectors,
    // rather than assigning names from their frequency order.
    for (const selected of nearModes) {
      const relativeMotion = selected.family === 'acoustic' ? selected.abCorrelation : -selected.abCorrelation;
      const wrongDirection = selected.name.startsWith('L') ? selected.longitudinalWeight < 0.99 :
        selected.name.startsWith('T') ? selected.longitudinalWeight > 0.01 : selected.outOfPlaneWeight < 0.99;
      if (relativeMotion < 0.99 || wrongDirection) {
        throw new TypeError('Near-Gamma eigenvectors do not support the supplied branch identities');
      }
    }
    const allFrequencies = points.flatMap(point => point.frequency_cm);
    const bounds = Object.freeze({
      xMin: points[0].distance_nm_inv, xMax: points[points.length - 1].distance_nm_inv,
      frequencyMin: Math.min(0, ...allFrequencies), frequencyMax: Math.max(...allFrequencies)
    });
    return Object.freeze({
      points, pathLabels: p.path_labels, branches: BRANCHES, lattice, tau, source, validation,
      reciprocal: reciprocal(lattice), bounds, mode, nearestQ, nearestMode, displacement, normalization,
      isGamma, reciprocalPoint: qIndex => points[checkIndex(qIndex)].Q_nm_inv,
      nearGamma: Object.freeze({ qIndex: nearGammaIndex, q: points[nearGammaIndex].Q_nm_inv, modes: Object.freeze(nearModes) }),
      // Use the source's projected, orthogonal E2g basis. No ideal vectors are constructed here.
      gammaOptical: Object.freeze({ qIndex: firstGamma, modes: Object.freeze([5, 4, 3].map(branchId => mode(firstGamma, branchId))) })
    });
  }

  return Object.freeze({ DATA_URL, SOURCE_ID, BRANCHES, DEGENERACY_TOLERANCE_CM, create, validate, normalization });
});
