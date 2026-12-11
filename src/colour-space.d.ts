export interface Chromaticity {
  readonly x: number;
  readonly y: number;
}
export interface ColourPrimaries {
  readonly red: Chromaticity;
  readonly green: Chromaticity;
  readonly blue: Chromaticity;
}
export interface CodingIndependentCodePoints {
  readonly primaries: number;
  readonly transfer: number;
  readonly matrix: number | null;
}
export interface ColourSpace {
  readonly id: string;
  readonly label: string;
  readonly componentNames: readonly string[];
  readonly componentCount: number;
  readonly scanlineComponent: number;
  readonly samplesAreTristimulus: boolean;
  readonly luminanceUnit: string;
  readonly peakLuminance: number | null;
  readonly gamma: number | null;
  readonly inverseGamma: number | null;
  readonly referenceLuminance: number | null;
  readonly whiteX: number | null;
  readonly whiteY: number | null;
  readonly primaries: ColourPrimaries | null;
  readonly neutralTolerance: number | null;
  readonly neutralLuminanceFloor: number | null;
  readonly dominantCoverage: number;
  readonly signalLabel: string;
  readonly containerStandard: string;
  readonly whiteLabel: string | null;
  readonly referenceWhiteLabel: string | null;
  readonly referenceWhiteName: string | null;
  readonly referenceWhiteStandard: string | null;
  readonly cicp: CodingIndependentCodePoints;
  readonly decode: (signal: number) => number;
  readonly encode: (luminance: number) => number;
}
export interface DcpXyzColourSpace extends ColourSpace {
  readonly id: 'st428-xyz';
  readonly samplesAreTristimulus: true;
  readonly luminanceUnit: 'cd/m2';
  readonly peakLuminance: number;
  readonly gamma: number;
  readonly inverseGamma: number;
  readonly referenceLuminance: number;
  readonly whiteX: number;
  readonly whiteY: number;
  readonly primaries: ColourPrimaries;
  readonly neutralTolerance: number;
  readonly neutralLuminanceFloor: number;
  readonly whiteLabel: string;
  readonly referenceWhiteLabel: string;
  readonly referenceWhiteName: string;
  readonly referenceWhiteStandard: string;
  readonly cicp: {
    readonly primaries: number;
    readonly transfer: number;
    readonly matrix: number;
  };
}
export interface Bt2100PqColourSpace extends ColourSpace {
  readonly id: 'bt2100-pq';
  readonly samplesAreTristimulus: false;
  readonly luminanceUnit: 'cd/m2';
  readonly peakLuminance: number;
  readonly gamma: null;
  readonly inverseGamma: null;
  readonly referenceLuminance: null;
  readonly whiteX: null;
  readonly whiteY: null;
  readonly primaries: null;
  readonly neutralTolerance: null;
  readonly neutralLuminanceFloor: null;
  readonly whiteLabel: null;
  readonly referenceWhiteLabel: null;
  readonly referenceWhiteName: null;
  readonly referenceWhiteStandard: null;
  readonly cicp: {
    readonly primaries: number;
    readonly transfer: number;
    readonly matrix: null;
  };
}
export interface Bt2100HlgColourSpace extends ColourSpace {
  readonly id: 'bt2100-hlg';
  readonly samplesAreTristimulus: false;
  readonly luminanceUnit: 'relative';
  readonly peakLuminance: null;
  readonly gamma: null;
  readonly inverseGamma: null;
  readonly referenceLuminance: null;
  readonly whiteX: null;
  readonly whiteY: null;
  readonly primaries: null;
  readonly neutralTolerance: null;
  readonly neutralLuminanceFloor: null;
  readonly whiteLabel: null;
  readonly referenceWhiteLabel: null;
  readonly referenceWhiteName: null;
  readonly referenceWhiteStandard: null;
  readonly cicp: {
    readonly primaries: number;
    readonly transfer: number;
    readonly matrix: null;
  };
  readonly hlgA: number;
  readonly hlgB: number;
  readonly hlgC: number;
  readonly decode: (signal: number) => number;
  readonly encode: (relative: number) => number;
}
export type ColourSpaceId = 'st428-xyz' | 'bt2100-pq' | 'bt2100-hlg';
export type KnownColourSpace = DcpXyzColourSpace | Bt2100PqColourSpace | Bt2100HlgColourSpace;
export interface ColourSpaceRegistry {
  readonly 'st428-xyz': DcpXyzColourSpace;
  readonly 'bt2100-pq': Bt2100PqColourSpace;
  readonly 'bt2100-hlg': Bt2100HlgColourSpace;
}
export function resolveColourSpace<T extends object>(id: T): T;
export function resolveColourSpace<K extends ColourSpaceId>(id: K): ColourSpaceRegistry[K];
export function resolveColourSpace(id?: string | null): KnownColourSpace;
export const DCP_XYZ: DcpXyzColourSpace;
export const BT2100_PQ: Bt2100PqColourSpace;
export const BT2100_HLG: Bt2100HlgColourSpace;
export const COLOUR_SPACES: ColourSpaceRegistry;
