export const validTemperature = value => Number.isFinite(value) && value > 0 && value < 1000;

export function temperatureGap(material, temperature) {
  if (!validTemperature(temperature)) return NaN;
  const {E0, alpha, beta} = material;
  return E0 - alpha * temperature ** 2 / (temperature + beta);
}

export function semiconductorWorkFunction({affinity, gap, offset, type}) {
  return type === "n" ? affinity + offset : affinity + gap - offset;
}

export function compareContact(metalPhi, semiconductor) {
  const {affinity, gap} = semiconductor;
  const phi = semiconductorWorkFunction(semiconductor);
  const bandBending = metalPhi - phi;
  const electronBarrier = metalPhi - affinity;
  const holeBarrier = gap - electronBarrier;
  const majorityBarrier = semiconductor.type === "n" ? electronBarrier : holeBarrier;
  const carrierChange = semiconductor.type === "n" ? -bandBending : bandBending;
  const tendency = Math.abs(carrierChange) < 1e-9 ? "flat" : carrierChange > 0 ? "accumulation" : "depletion";
  return {bandBending, electronBarrier, holeBarrier, majorityBarrier, tendency};
}

export function bandEnergies(metalPhi, semiconductor, joined) {
  const {affinity, gap} = semiconductor;
  const phi = semiconductorWorkFunction(semiconductor);
  if (joined) {
    const cBulk = phi - affinity;
    const cInterface = metalPhi - affinity;
    return {cBulk, cInterface, vBulk:cBulk - gap, vInterface:cInterface - gap, metalFermi:0, semiconductorFermi:0};
  }
  const cBulk = -affinity;
  return {vacuum:0, cBulk, cInterface:cBulk, vBulk:cBulk - gap, vInterface:cBulk - gap,
    metalFermi:-metalPhi, semiconductorFermi:-phi};
}

export function energyDomain(energies) {
  const entries = energies.flatMap(Object.values);
  const min = Math.min(...entries);
  const max = Math.max(...entries);
  const margin = Math.max(0.2, (max - min) * 0.12);
  return [min - margin, max + margin];
}

export const midpoint = ({min,max}) => (min + max) / 2;

// Signed coordinate along the scale: accumulation (negative) to depletion (positive).
const neutral = [125, 119, 103];
const turquoise = [12, 111, 104];
const red = [178, 47, 32];
export function gradientColor(difference, type) {
  const signed = type === "n" ? difference : -difference;
  const t = Math.min(1, Math.abs(signed) / 1.25);
  const end = signed < 0 ? turquoise : red;
  const channels = neutral.map((c, i) => Math.round(c + (end[i] - c) * t));
  return "rgb(" + channels.join(",") + ")";
}

export function bandGradient(min, max, phi, type) {
  const breaks = [min, phi - 1.25, phi, phi + 1.25, max].filter(x => x >= min && x <= max);
  if (max === min) return gradientColor(min - phi,type);
  const stops = [...new Set(breaks)].sort((a,b)=>a-b).map(x =>
    gradientColor(x - phi,type) + " " + (100 * (x - min) / (max - min)).toFixed(2) + "%");
  return "linear-gradient(to right," + stops.join(",") + ")";
}


// Ioffe NSM Archive, bandstr: 300 K effective densities in cm^-3.
export const bulk300 = {
  Si:   {gap:1.12,  nc:3.2e19, nv:1.8e19},
  Ge:   {gap:0.661, nc:1e19, nv:5e18},
  GaAs: {gap:1.424, nc:4.7e17, nv:9e18},
};
const kT = 8.617333262e-5 * 300;
export function preset(symbol, type, gap) {
  const data = bulk300[symbol];
  if(!data) return gap / 4;
  return +((kT * Math.log((type === "n" ? data.nc : data.nv)/1e16)).toFixed(3));
}

// The independent variable is always Ec-Ef, even when the readout switches edges.
export function bulkState(symbol, affinity, gap, depth) {
  const data = bulk300[symbol];
  const intrinsic = gap/2 + (data ? kT * Math.log(data.nc/data.nv)/2 : 0);
  const type = depth <= intrinsic ? "n" : "p";
  const offset = type === "n" ? depth : gap-depth;
  const state = {symbol,affinity,gap,depth,intrinsic,type,offset};
  return {...state,phi:semiconductorWorkFunction(state)};
}

export function diagramState(pm, bulk, zoom) {
  const contact = compareContact(pm,bulk);
  const before = bandEnergies(pm,bulk,false);
  // Both sides reference the remote semiconductor vacuum, not the metal vacuum.
  const relative = bandEnergies(pm,bulk,true);
  const after = Object.fromEntries(Object.entries(relative).map(([k,v])=>[k,v-bulk.phi]));
  after.vacuum = 0;
  after.vacuumInterface = contact.bandBending;
  const levels = [before.metalFermi,before.semiconductorFermi,before.vBulk,before.cBulk,after.vInterface,after.cInterface];
  if(!zoom) levels.push(0,after.vacuumInterface);
  const min=Math.min(...levels),max=Math.max(...levels);
  const margin=Math.max(.085,(max-min)*(zoom?.14:.105));
  return {before,after,contact,domain:[min-margin,max+margin]};
}
