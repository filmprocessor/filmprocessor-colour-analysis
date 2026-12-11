import type { ColourSpace } from './colour-space.js';
export type SampleArray =
  | Int8Array
  | Uint8Array
  | Uint8ClampedArray
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | Float32Array
  | Float64Array;
export interface MeasureFrameOptions {
  space?: ColourSpace;
  scanline?: boolean;
}
export interface ComponentSummary {
  name: string;
  min: number;
  max: number;
  mean: number;
  belowRange: number;
  aboveRange: number;
  widestPlateau: number;
}
export interface ComponentOccupancy {
  distinctCodeValues: number;
  dominantCodeValues: number;
  coverage: number;
  largestGap: number;
  largestGapFrom: number;
  largestGapTo: number;
  gapsWiderThanOne: number;
}
export interface FrameComponentMetrics extends ComponentSummary, ComponentOccupancy {}
export interface CodeValueGap {
  from: number;
  to: number;
  gap: number;
}
export interface AggregateComponentMetrics extends ComponentSummary, ComponentOccupancy {
  histogram: Float64Array;
  gapExamples: CodeValueGap[];
}
export interface MissingReferenceWhite {
  neutralFound: false;
  codeValues: null;
  pixelCount: number;
  luminance: null;
  x: null;
  y: null;
}
export interface MeasuredReferenceWhite {
  neutralFound: true;
  codeValues: [number, number, number];
  pixelCount: number;
  tristimulus: {
    X: number;
    Y: number;
    Z: number;
  };
  luminance: number;
  x: number;
  y: number;
}
export type ReferenceWhite = MissingReferenceWhite | MeasuredReferenceWhite;
export interface StepCount {
  step: number;
  count: number;
}
export interface GradientProfile {
  row: number;
  component: string;
  plateaus: number;
  maxPlateauWidth: number;
  minPlateauWidth: number;
  medianPlateauWidth: number;
  maxStep: number;
  minStep: number;
  medianStep: number;
  stepHistogram: StepCount[];
}
export interface LocatedGradientProfile extends GradientProfile {
  frameIndex: number;
  trackIndex: number;
}
export interface FrameMeasurement {
  width: number;
  height: number;
  components: number;
  bitDepth: number;
  maxCode: number;
  colourSpace: string;
  histograms: Uint32Array[];
  componentMetrics: FrameComponentMetrics[];
  referenceWhite: ReferenceWhite | null;
  gradientProfile: GradientProfile | null;
}
export interface FoldableFrame {
  width: number;
  height: number;
  components: number;
  bitDepth: number;
  maxCode: number;
  colourSpace?: string;
  histograms: ArrayLike<number>[];
  componentMetrics: ComponentSummary[];
  referenceWhite?: ReferenceWhite | null;
  gradientProfile?: GradientProfile | null;
  frameIndex?: number;
  trackIndex?: number;
}
export interface AccumulatorComponent {
  name: string;
  histogram: Float64Array;
  sampleCount: number;
  weightedMean: number;
  min: number;
  max: number;
  belowRange: number;
  aboveRange: number;
  widestPlateau: number;
}
export interface Accumulator {
  frameCount: number;
  width: number;
  height: number;
  components: number;
  bitDepth: number;
  maxCode: number;
  bins: number;
  colourSpace: string | undefined;
  components_: AccumulatorComponent[] | null;
  referenceWhite: MeasuredReferenceWhite | null;
  gradientProfile: LocatedGradientProfile | null;
  tracks: unknown[];
  mismatched?: number;
  framesWithoutNeutral?: number;
}
export interface AggregateMeasurement {
  frameCount: number;
  mismatchedFrames: number;
  width: number;
  height: number;
  components: number;
  bitDepth: number;
  maxCode: number;
  colourSpace: string | undefined;
  componentMetrics: AggregateComponentMetrics[];
  referenceWhite: MeasuredReferenceWhite | null;
  framesWithoutNeutral: number;
  gradientProfile: LocatedGradientProfile | null;
  tracks: unknown[];
}
export function luminanceFromCode(codeValue: number, maxCode?: number, space?: ColourSpace): number;
export function codeFromLuminance(luminance: number, maxCode?: number, space?: ColourSpace): number;
export function measureFrame(
  samples: SampleArray,
  width: number,
  height: number,
  components: number,
  bitDepth: number,
  options?: MeasureFrameOptions,
): FrameMeasurement;
export function createAccumulator(): Accumulator;
export function foldFrame(
  accumulator: Accumulator,
  frame: FoldableFrame | null | undefined,
): Accumulator;
export function finalizeAccumulator(
  accumulator: Accumulator | null | undefined,
): AggregateMeasurement | null;
export const ST428_PEAK_LUMINANCE: number;
export const DCI_REFERENCE_LUMINANCE: number;
export const DCI_WHITE_X: number;
export const DCI_WHITE_Y: number;
export const COMPONENT_NAMES: readonly string[];
export {
  BT2100_HLG,
  BT2100_PQ,
  COLOUR_SPACES,
  DCP_XYZ,
  resolveColourSpace,
} from './colour-space.js';
export type {
  Bt2100HlgColourSpace,
  Bt2100PqColourSpace,
  Chromaticity,
  CodingIndependentCodePoints,
  ColourPrimaries,
  ColourSpace,
  ColourSpaceId,
  ColourSpaceRegistry,
  DcpXyzColourSpace,
  KnownColourSpace,
} from './colour-space.js';
