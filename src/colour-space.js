const ST428_PEAK = 52.37;
const ST428_GAMMA = 2.6;
const ST428_INVERSE_GAMMA = 1 / 2.6;

export const DCP_XYZ = Object.freeze({
  id: 'st428-xyz',
  label: "ST 428-1 X'Y'Z' (DCP)",
  componentNames: Object.freeze(["X'", "Y'", "Z'"]),
  componentCount: 3,
  scanlineComponent: 1,
  samplesAreTristimulus: true,
  luminanceUnit: 'cd/m2',
  peakLuminance: ST428_PEAK,
  gamma: ST428_GAMMA,
  inverseGamma: ST428_INVERSE_GAMMA,
  referenceLuminance: 48.0,
  whiteX: 0.3140,
  whiteY: 0.3510,
  primaries: Object.freeze({
    red: Object.freeze({ x: 0.680, y: 0.320 }),
    green: Object.freeze({ x: 0.265, y: 0.690 }),
    blue: Object.freeze({ x: 0.150, y: 0.060 }),
  }),
  neutralTolerance: 0.05,
  neutralLuminanceFloor: 0.98,
  dominantCoverage: 0.99,
  signalLabel: "X'Y'Z'",
  containerStandard: 'ST 428-1',
  whiteLabel: 'DCI white',
  referenceWhiteLabel: 'DCI calibration white',
  referenceWhiteName: 'DCI reference white',
  referenceWhiteStandard: 'SMPTE RP 431-2',
  cicp: Object.freeze({ primaries: 10, transfer: 17, matrix: 0 }),
  decode: (signal) => ST428_PEAK * Math.pow(signal, ST428_GAMMA),
  encode: (luminance) => Math.pow(Math.max(0, luminance / ST428_PEAK), ST428_INVERSE_GAMMA),
});

const PQ_C1 = 107 / 128;
const PQ_C2 = 2413 / 128;
const PQ_C3 = 2392 / 128;
const PQ_M = 2523 / 32;
const PQ_INVERSE_M = 1 / PQ_M;
const PQ_N = 1305 / 8192;
const PQ_INVERSE_N = 1 / PQ_N;
const PQ_PEAK = 10000;

export const BT2100_PQ = Object.freeze({
  id: 'bt2100-pq',
  label: 'BT.2100 PQ (ST 2084)',
  componentNames: Object.freeze(["R'", "G'", "B'"]),
  componentCount: 3,
  scanlineComponent: 1,
  samplesAreTristimulus: false,
  luminanceUnit: 'cd/m2',
  peakLuminance: PQ_PEAK,
  gamma: null,
  inverseGamma: null,
  referenceLuminance: null,
  whiteX: null,
  whiteY: null,
  primaries: null,
  neutralTolerance: null,
  neutralLuminanceFloor: null,
  dominantCoverage: 0.99,
  signalLabel: "R'G'B'",
  containerStandard: 'ST 2084',
  whiteLabel: null,
  referenceWhiteLabel: null,
  referenceWhiteName: null,
  referenceWhiteStandard: null,
  cicp: Object.freeze({ primaries: 9, transfer: 16, matrix: null }),
  decode: (signal) => {
    const v = Math.pow(signal, PQ_INVERSE_M);
    const numerator = Math.max(v - PQ_C1, 0);
    const denominator = PQ_C2 - PQ_C3 * v;
    return PQ_PEAK * Math.pow(numerator / denominator, PQ_INVERSE_N);
  },
  encode: (luminance) => {
    const y = Math.pow(Math.max(0, luminance) / PQ_PEAK, PQ_N);
    return Math.pow((PQ_C1 + PQ_C2 * y) / (1 + PQ_C3 * y), PQ_M);
  },
});

const HLG_A = 0.17883277;
const HLG_B = 0.28466892;
const HLG_C = 0.55991073;
const HLG_BREAK_SIGNAL = 0.5;

export const BT2100_HLG = Object.freeze({
  id: 'bt2100-hlg',
  label: 'BT.2100 HLG',
  componentNames: Object.freeze(["R'", "G'", "B'"]),
  componentCount: 3,
  scanlineComponent: 1,
  samplesAreTristimulus: false,
  luminanceUnit: 'relative',
  peakLuminance: null,
  gamma: null,
  inverseGamma: null,
  referenceLuminance: null,
  whiteX: null,
  whiteY: null,
  primaries: null,
  neutralTolerance: null,
  neutralLuminanceFloor: null,
  dominantCoverage: 0.99,
  signalLabel: "R'G'B'",
  containerStandard: 'BT.2100',
  whiteLabel: null,
  referenceWhiteLabel: null,
  referenceWhiteName: null,
  referenceWhiteStandard: null,
  cicp: Object.freeze({ primaries: 9, transfer: 18, matrix: null }),
  hlgA: HLG_A,
  hlgB: HLG_B,
  hlgC: HLG_C,
  decode: (signal) =>
    signal <= HLG_BREAK_SIGNAL
      ? (signal * signal) / 3
      : (Math.exp((signal - HLG_C) / HLG_A) + HLG_B) / 12,
  encode: (relative) => {
    const e = Math.max(0, relative);
    return e <= 1 / 12 ? Math.sqrt(3 * e) : HLG_A * Math.log(12 * e - HLG_B) + HLG_C;
  },
});

export const COLOUR_SPACES = Object.freeze({
  [DCP_XYZ.id]: DCP_XYZ,
  [BT2100_PQ.id]: BT2100_PQ,
  [BT2100_HLG.id]: BT2100_HLG,
});

export function resolveColourSpace(id) {
  if (!id) {
    return DCP_XYZ;
  }
  if (typeof id === 'object') {
    return id;
  }
  return COLOUR_SPACES[id] || DCP_XYZ;
}
