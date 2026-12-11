import { DCP_XYZ, resolveColourSpace } from './colour-space.js';

export {
  BT2100_HLG,
  BT2100_PQ,
  COLOUR_SPACES,
  DCP_XYZ,
  resolveColourSpace,
} from './colour-space.js';

export const ST428_PEAK_LUMINANCE = DCP_XYZ.peakLuminance;
export const DCI_REFERENCE_LUMINANCE = DCP_XYZ.referenceLuminance;
export const DCI_WHITE_X = DCP_XYZ.whiteX;
export const DCI_WHITE_Y = DCP_XYZ.whiteY;
export const COMPONENT_NAMES = DCP_XYZ.componentNames;

export function luminanceFromCode(codeValue, maxCode = 4095, space = DCP_XYZ) {
  const normalized = Math.max(0, Math.min(1, codeValue / maxCode));
  return space.decode(normalized);
}

export function codeFromLuminance(luminance, maxCode = 4095, space = DCP_XYZ) {
  return Math.round(maxCode * space.encode(luminance));
}

export function measureFrame(samples, width, height, components, bitDepth, options = {}) {
  if (
    !Number.isSafeInteger(width) ||
    !Number.isSafeInteger(height) ||
    width < 1 ||
    height < 1 ||
    !Number.isInteger(components) ||
    components < 1 ||
    components > 4 ||
    !Number.isInteger(bitDepth) ||
    bitDepth < 1 ||
    bitDepth > 16 ||
    !ArrayBuffer.isView(samples) ||
    !Number.isSafeInteger(samples.length) ||
    samples.length < width * height * components
  )
    throw new TypeError(
      'Expected complete interleaved integer samples, positive dimensions, 1–4 components and 1–16 bit depth',
    );
  const space = options.space || DCP_XYZ;
  const maxCode = (1 << bitDepth) - 1;
  const bins = maxCode + 1;
  const compCount = Math.min(components, space.componentCount);
  const pixels = width * height;

  const histograms = [];
  const totals = [];
  const mins = [];
  const maxes = [];
  const belowRange = [];
  const aboveRange = [];
  const runValues = [];
  const runLengths = [];
  const widestRuns = [];

  for (let c = 0; c < compCount; c++) {
    histograms.push(new Uint32Array(bins));
    totals.push(0);
    mins.push(Number.POSITIVE_INFINITY);
    maxes.push(Number.NEGATIVE_INFINITY);
    belowRange.push(0);
    aboveRange.push(0);
    runValues.push(NaN);
    runLengths.push(0);
    widestRuns.push(0);
  }

  for (let y = 0; y < height; y++) {
    for (let c = 0; c < compCount; c++) {
      runValues[c] = NaN;
      runLengths[c] = 0;
    }
    const rowBase = y * width * components;
    for (let x = 0; x < width; x++) {
      const base = rowBase + x * components;
      for (let c = 0; c < compCount; c++) {
        const value = samples[base + c];
        if (!Number.isInteger(value)) throw new TypeError('Samples must be finite integers');
        if (value < mins[c]) mins[c] = value;
        if (value > maxes[c]) maxes[c] = value;
        totals[c] += value;
        if (value < 0) {
          belowRange[c] += 1;
        } else if (value > maxCode) {
          aboveRange[c] += 1;
        } else {
          histograms[c][value] += 1;
        }
        if (value === runValues[c]) {
          runLengths[c] += 1;
        } else {
          if (runLengths[c] > widestRuns[c]) widestRuns[c] = runLengths[c];
          runValues[c] = value;
          runLengths[c] = 1;
        }
      }
    }
    for (let c = 0; c < compCount; c++) {
      if (runLengths[c] > widestRuns[c]) widestRuns[c] = runLengths[c];
    }
  }

  const componentMetrics = [];
  for (let c = 0; c < compCount; c++) {
    const occupancy = summarizeOccupancy(histograms[c], space.dominantCoverage);
    componentMetrics.push({
      name: space.componentNames[c] || `C${c}`,
      distinctCodeValues: occupancy.distinct,
      dominantCodeValues: occupancy.dominant,
      coverage: occupancy.distinct / bins,
      largestGap: occupancy.largestGap,
      largestGapFrom: occupancy.largestGapFrom,
      largestGapTo: occupancy.largestGapTo,
      gapsWiderThanOne: occupancy.gapsWiderThanOne,
      min: mins[c] === Number.POSITIVE_INFINITY ? 0 : mins[c],
      max: maxes[c] === Number.NEGATIVE_INFINITY ? 0 : maxes[c],
      mean: totals[c] / pixels,
      belowRange: belowRange[c],
      aboveRange: aboveRange[c],
      widestPlateau: widestRuns[c],
    });
  }

  return {
    width,
    height,
    components,
    bitDepth,
    maxCode,
    colourSpace: space.id,
    histograms,
    componentMetrics,
    referenceWhite:
      compCount < 3 || !space.samplesAreTristimulus
        ? null
        : measureReferenceWhite(samples, pixels, components, maxes[1], maxCode, space),
    gradientProfile:
      options.scanline === false
        ? null
        : profileScanline(samples, width, height, components, space.scanlineComponent, space),
  };
}

export function createAccumulator() {
  return {
    frameCount: 0,
    width: 0,
    height: 0,
    components: 0,
    bitDepth: 0,
    maxCode: 0,
    bins: 0,
    colourSpace: undefined,
    components_: null,
    referenceWhite: null,
    gradientProfile: null,
    tracks: [],
  };
}

export function foldFrame(accumulator, frame) {
  if (!frame) {
    return accumulator;
  }

  if (
    accumulator.components_ &&
    (frame.width !== accumulator.width ||
      frame.height !== accumulator.height ||
      frame.bitDepth !== accumulator.bitDepth ||
      frame.colourSpace !== accumulator.colourSpace ||
      frame.componentMetrics.length !== accumulator.components_.length)
  ) {
    accumulator.mismatched = (accumulator.mismatched || 0) + 1;
    return accumulator;
  }

  if (!accumulator.components_) {
    accumulator.width = frame.width;
    accumulator.height = frame.height;
    accumulator.components = frame.components;
    accumulator.bitDepth = frame.bitDepth;
    accumulator.maxCode = frame.maxCode;
    accumulator.bins = frame.maxCode + 1;
    accumulator.colourSpace = frame.colourSpace;
    accumulator.components_ = frame.componentMetrics.map((metric) => ({
      name: metric.name,
      histogram: new Float64Array(accumulator.bins),
      sampleCount: 0,
      weightedMean: 0,
      min: Number.POSITIVE_INFINITY,
      max: Number.NEGATIVE_INFINITY,
      belowRange: 0,
      aboveRange: 0,
      widestPlateau: 0,
    }));
  }

  const framePixels = frame.width * frame.height;
  for (let c = 0; c < accumulator.components_.length; c++) {
    const into = accumulator.components_[c];
    const histogram = frame.histograms[c];
    const metric = frame.componentMetrics[c];
    if (histogram) {
      for (let v = 0; v < histogram.length && v < into.histogram.length; v++) {
        if (histogram[v]) {
          into.histogram[v] += histogram[v];
        }
      }
    }
    into.sampleCount += framePixels;
    into.weightedMean += metric.mean * framePixels;
    if (metric.min < into.min) into.min = metric.min;
    if (metric.max > into.max) into.max = metric.max;
    into.belowRange += metric.belowRange;
    into.aboveRange += metric.aboveRange;
    if (metric.widestPlateau > into.widestPlateau) into.widestPlateau = metric.widestPlateau;
  }

  const white = frame.referenceWhite;
  if (white?.neutralFound) {
    if (
      !accumulator.referenceWhite ||
      white.codeValues[1] > accumulator.referenceWhite.codeValues[1]
    ) {
      accumulator.referenceWhite = white;
    }
  } else {
    accumulator.framesWithoutNeutral = (accumulator.framesWithoutNeutral || 0) + 1;
  }

  if (!accumulator.gradientProfile && frame.gradientProfile) {
    accumulator.gradientProfile = {
      ...frame.gradientProfile,
      frameIndex: frame.frameIndex ?? 0,
      trackIndex: frame.trackIndex ?? 0,
    };
  }

  accumulator.frameCount += 1;
  return accumulator;
}

export function finalizeAccumulator(accumulator) {
  if (!accumulator?.components_ || !accumulator.frameCount) {
    return null;
  }

  const bins = accumulator.bins;
  const space = resolveColourSpace(accumulator.colourSpace);
  const componentMetrics = accumulator.components_.map((into) => {
    const occupancy = summarizeOccupancy(into.histogram, space.dominantCoverage);
    return {
      name: into.name,
      histogram: into.histogram,
      distinctCodeValues: occupancy.distinct,
      dominantCodeValues: occupancy.dominant,
      coverage: occupancy.distinct / bins,
      largestGap: occupancy.largestGap,
      largestGapFrom: occupancy.largestGapFrom,
      largestGapTo: occupancy.largestGapTo,
      gapsWiderThanOne: occupancy.gapsWiderThanOne,
      gapExamples: occupancy.gapExamples,
      min: into.min === Number.POSITIVE_INFINITY ? 0 : into.min,
      max: into.max === Number.NEGATIVE_INFINITY ? 0 : into.max,
      mean: into.weightedMean / into.sampleCount,
      belowRange: into.belowRange,
      aboveRange: into.aboveRange,
      widestPlateau: into.widestPlateau,
    };
  });

  return {
    frameCount: accumulator.frameCount,
    mismatchedFrames: accumulator.mismatched || 0,
    width: accumulator.width,
    height: accumulator.height,
    components: accumulator.components,
    bitDepth: accumulator.bitDepth,
    maxCode: accumulator.maxCode,
    colourSpace: accumulator.colourSpace,
    componentMetrics,
    referenceWhite: accumulator.referenceWhite,
    framesWithoutNeutral: accumulator.framesWithoutNeutral || 0,
    gradientProfile: accumulator.gradientProfile,
    tracks: accumulator.tracks,
  };
}

function summarizeOccupancy(histogram, dominantCoverage = DCP_XYZ.dominantCoverage) {
  let distinct = 0;
  let previous = -1;
  let largestGap = 0;
  let largestGapFrom = 0;
  let largestGapTo = 0;
  let gapsWiderThanOne = 0;
  const gapExamples = [];
  const populations = [];
  let population = 0;

  for (let value = 0; value < histogram.length; value++) {
    if (!histogram[value]) {
      continue;
    }
    distinct += 1;
    populations.push(histogram[value]);
    population += histogram[value];
    if (previous >= 0) {
      const gap = value - previous;
      if (gap > 1) {
        gapsWiderThanOne += 1;
        if (gapExamples.length < 8) {
          gapExamples.push({ from: previous, to: value, gap });
        }
      }
      if (gap > largestGap) {
        largestGap = gap;
        largestGapFrom = previous;
        largestGapTo = value;
      }
    }
    previous = value;
  }

  populations.sort((a, b) => b - a);
  const target = population * dominantCoverage;
  let covered = 0;
  let dominant = 0;
  for (const count of populations) {
    if (covered >= target) {
      break;
    }
    covered += count;
    dominant += 1;
  }

  return {
    distinct,
    dominant,
    largestGap,
    largestGapFrom,
    largestGapTo,
    gapsWiderThanOne,
    gapExamples,
  };
}

function profileScanline(samples, width, height, components, component, space = DCP_XYZ) {
  if (width < 2 || height < 1) {
    return null;
  }

  const row = height >> 1;
  const rowBase = row * width * components + component;
  const plateaus = [];
  let runValue = samples[rowBase];
  let runStart = 0;

  for (let x = 1; x <= width; x++) {
    const value = x < width ? samples[rowBase + x * components] : null;
    if (value !== runValue) {
      plateaus.push({ value: runValue, start: runStart, width: x - runStart });
      runValue = value;
      runStart = x;
    }
  }

  const widths = plateaus.map((plateau) => plateau.width).sort((a, b) => a - b);
  const steps = [];
  for (let i = 1; i < plateaus.length; i++) {
    steps.push(Math.abs(plateaus[i].value - plateaus[i - 1].value));
  }
  const sortedSteps = [...steps].sort((a, b) => a - b);

  const stepCounts = new Map();
  for (const step of steps) {
    stepCounts.set(step, (stepCounts.get(step) || 0) + 1);
  }

  return {
    row,
    component: space.componentNames[component],
    plateaus: plateaus.length,
    maxPlateauWidth: widths.length ? widths[widths.length - 1] : 0,
    minPlateauWidth: widths.length ? widths[0] : 0,
    medianPlateauWidth: median(widths),
    maxStep: sortedSteps.length ? sortedSteps[sortedSteps.length - 1] : 0,
    minStep: sortedSteps.length ? sortedSteps[0] : 0,
    medianStep: median(sortedSteps),
    stepHistogram: [...stepCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([step, count]) => ({ step, count })),
  };
}

function measureReferenceWhite(samples, pixels, components, peakY, maxCode, space = DCP_XYZ) {
  if (!Number.isFinite(peakY)) {
    return null;
  }

  const neutralTolerance = space.neutralTolerance;
  const whiteX = space.whiteX;
  const whiteY = space.whiteY;

  const chromaticityOf = (base) => {
    const X = luminanceFromCode(samples[base], maxCode, space);
    const Y = luminanceFromCode(samples[base + 1], maxCode, space);
    const Z = luminanceFromCode(samples[base + 2], maxCode, space);
    const sum = X + Y + Z;
    return sum > 0 ? Math.hypot(X / sum - whiteX, Y / sum - whiteY) : Infinity;
  };

  let brightestNeutralY = -Infinity;
  for (let i = 0; i < pixels; i++) {
    const base = i * components;
    const y = samples[base + 1];
    if (y <= brightestNeutralY) {
      continue;
    }
    if (chromaticityOf(base) <= neutralTolerance) {
      brightestNeutralY = y;
    }
  }

  if (brightestNeutralY === -Infinity) {
    return {
      neutralFound: false,
      codeValues: null,
      pixelCount: 0,
      luminance: null,
      x: null,
      y: null,
    };
  }

  const brightestLuminance = luminanceFromCode(brightestNeutralY, maxCode, space);
  const floor = brightestLuminance * space.neutralLuminanceFloor;
  let best = null;
  for (let i = 0; i < pixels; i++) {
    const base = i * components;
    const y = samples[base + 1];
    if (y > brightestNeutralY || luminanceFromCode(y, maxCode, space) < floor) {
      continue;
    }
    const distance = chromaticityOf(base);
    if (distance > neutralTolerance) {
      continue;
    }
    if (!best || distance < best.distance) {
      best = { y, distance };
    }
  }

  if (!best) {
    return {
      neutralFound: false,
      codeValues: null,
      pixelCount: 0,
      luminance: null,
      x: null,
      y: null,
    };
  }

  let sumX = 0;
  let sumZ = 0;
  let count = 0;
  for (let i = 0; i < pixels; i++) {
    const base = i * components;
    if (samples[base + 1] !== best.y) {
      continue;
    }
    const X = luminanceFromCode(samples[base], maxCode, space);
    const Y = luminanceFromCode(best.y, maxCode, space);
    const Z = luminanceFromCode(samples[base + 2], maxCode, space);
    const sum = X + Y + Z;
    if (sum <= 0 || Math.hypot(X / sum - whiteX, Y / sum - whiteY) > neutralTolerance) {
      continue;
    }
    sumX += samples[base];
    sumZ += samples[base + 2];
    count += 1;
  }

  const codeValues = [Math.round(sumX / count), best.y, Math.round(sumZ / count)];
  const X = luminanceFromCode(codeValues[0], maxCode, space);
  const Y = luminanceFromCode(codeValues[1], maxCode, space);
  const Z = luminanceFromCode(codeValues[2], maxCode, space);
  const sum = X + Y + Z;

  return {
    neutralFound: true,
    codeValues,
    pixelCount: count,
    tristimulus: { X, Y, Z },
    luminance: Y,
    x: sum > 0 ? X / sum : 0,
    y: sum > 0 ? Y / sum : 0,
  };
}

function median(sorted) {
  if (!sorted.length) {
    return 0;
  }
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
