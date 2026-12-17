import React, { useId, useMemo } from 'react';
import {
  ElementSpectrumProfile,
  getObservedEmissionRgb,
  SpectralLine,
  wavelengthToCssColor,
} from '../data/spectra';
import { ChemicalElement } from '../types/chemistry';

export interface EmissionVisualPalette {
  /** Near-white incandescent capillary core */
  coreHex: string;
  /** Primary saturated plasma / flame emission color */
  plasmaHex: string;
  /** Wide outer atmospheric darkroom glow */
  haloHex: string;
  /** Cooler/shifted electrode chamber negative glow (or flame rim) */
  electrodeHex: string;
  /** Optical beam tint */
  beamHex: string;
  /** Relative physical brightness (0.65 - 1.15) */
  brightness: number;
}

const DISCHARGE_PALETTES: Record<number, EmissionVisualPalette> = {
  // Hydrogen: Vivid rose-crimson/magenta capillary with subtle blue-violet electrode glow
  1: {
    coreHex: '#FFF0F7',
    plasmaHex: '#F4509D',
    haloHex: '#D9267A',
    electrodeHex: '#A678FF',
    beamHex: '#F66EB0',
    brightness: 0.96,
  },
  // Helium: Warm creamy peach-apricot capillary with soft golden-salmon aura
  2: {
    coreHex: '#FFF6E3',
    plasmaHex: '#FFBC7D',
    haloHex: '#F28B49',
    electrodeHex: '#E89B7C',
    beamHex: '#FFC58B',
    brightness: 0.93,
  },
  // Nitrogen: Rich rosy orchid-pink capillary with violet-purple cathode glow
  7: {
    coreHex: '#FFEAF3',
    plasmaHex: '#E468A8',
    haloHex: '#B94292',
    electrodeHex: '#9C5FFF',
    beamHex: '#EB7CB6',
    brightness: 0.9,
  },
  // Oxygen: Delicate, naturally dimmer pale icy-lavender / violet-white discharge
  8: {
    coreHex: '#F3F7FF',
    plasmaHex: '#B6C9FA',
    haloHex: '#849CE3',
    electrodeHex: '#9FAEE8',
    beamHex: '#C2D4FF',
    brightness: 0.74,
  },
  // Neon: Blazing, unmistakable fiery vermilion-orange-red with hot golden-white core
  10: {
    coreHex: '#FFF1C2',
    plasmaHex: '#FF4B14',
    haloHex: '#FF1E00',
    electrodeHex: '#FF5E1A',
    beamHex: '#FF541C',
    brightness: 1.14,
  },
  // Argon: Soft electric lavender-periwinkle / violet-blue
  18: {
    coreHex: '#F0F1FF',
    plasmaHex: '#998BFF',
    haloHex: '#6962F5',
    electrodeHex: '#7A82FF',
    beamHex: '#A598FF',
    brightness: 0.88,
  },
  // Krypton: Crisp pale icy-white with subtle silver-blue outer bloom
  36: {
    coreHex: '#FFFFFF',
    plasmaHex: '#D6E8FF',
    haloHex: '#9AC3F5',
    electrodeHex: '#BBD6FA',
    beamHex: '#DCECFF',
    brightness: 0.84,
  },
  // Xenon: Rich electric sapphire-blue / lavender-blue
  54: {
    coreHex: '#EEF5FF',
    plasmaHex: '#70ACFF',
    haloHex: '#467AF5',
    electrodeHex: '#7E8CFF',
    beamHex: '#84B6FF',
    brightness: 0.97,
  },
  // Mercury vapor: Intense brilliant electric cyan-blue with cool aqua rim
  80: {
    coreHex: '#F2FFFF',
    plasmaHex: '#46D4FF',
    haloHex: '#18A0F5',
    electrodeHex: '#5CE6E6',
    beamHex: '#66DCFF',
    brightness: 1.08,
  },
};

const FLAME_PALETTES: Record<number, EmissionVisualPalette> = {
  // Lithium (LiCl): Deep carmine-crimson red
  3: {
    coreHex: '#FFC2D1',
    plasmaHex: '#FF1E4C',
    haloHex: '#D90B38',
    electrodeHex: '#FF4D73',
    beamHex: '#FF2D58',
    brightness: 1.0,
  },
  // Boron (H3BO3): Vivid emerald green
  5: {
    coreHex: '#D6FFE0',
    plasmaHex: '#2CE86B',
    haloHex: '#10B548',
    electrodeHex: '#5CF28E',
    beamHex: '#3AE875',
    brightness: 0.96,
  },
  // Sodium (NaCl): Intense blazing golden-amber yellow
  11: {
    coreHex: '#FFF6BF',
    plasmaHex: '#FFB300',
    haloHex: '#FF7B00',
    electrodeHex: '#FFD23F',
    beamHex: '#FFBC1A',
    brightness: 1.15,
  },
  // Potassium (KCl): Delicate translucent lilac-violet
  19: {
    coreHex: '#F6EDFF',
    plasmaHex: '#CCA0FF',
    haloHex: '#9E66F5',
    electrodeHex: '#DFBFFF',
    beamHex: '#D0A6FF',
    brightness: 0.78,
  },
  // Calcium (CaCl2): Warm brick orange-red
  20: {
    coreHex: '#FFD6B0',
    plasmaHex: '#FF551C',
    haloHex: '#D93008',
    electrodeHex: '#FF7B3D',
    beamHex: '#FF6029',
    brightness: 0.98,
  },
  // Copper (CuCl2): Electric blue-green / turquoise with cyan-blue rim
  29: {
    coreHex: '#C8FFF2',
    plasmaHex: '#00DDA8',
    haloHex: '#00A2E8',
    electrodeHex: '#2EE8D6',
    beamHex: '#14E0B8',
    brightness: 1.02,
  },
  // Strontium (SrCl2): Brilliant scarlet-vermilion red
  38: {
    coreHex: '#FFC0B3',
    plasmaHex: '#FF2414',
    haloHex: '#CC0E00',
    electrodeHex: '#FF4A33',
    beamHex: '#FF3221',
    brightness: 1.04,
  },
  // Barium (BaCl2): Luminous pale yellow-green / apple green
  56: {
    coreHex: '#EEFFC2',
    plasmaHex: '#A8ED38',
    haloHex: '#76C21A',
    electrodeHex: '#C8F56E',
    beamHex: '#B2F04A',
    brightness: 0.92,
  },
};

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

export function getEmissionVisualPalette(
  elementNumber: number,
  profile: ElementSpectrumProfile,
  mode: 'discharge' | 'flame'
): EmissionVisualPalette {
  const curated =
    mode === 'flame'
      ? FLAME_PALETTES[elementNumber]
      : DISCHARGE_PALETTES[elementNumber];
  if (curated) return curated;

  const base = getObservedEmissionRgb(profile, mode);
  const core = mixRgb(base, [255, 255, 255], 0.78);
  const halo = mixRgb(base, [Math.max(0, base[0] - 25), Math.max(0, base[1] - 25), Math.max(0, base[2] - 10)], 0.35);
  const electrode = mixRgb(base, [170, 185, 255], 0.25);

  return {
    coreHex: rgbToHex(core[0], core[1], core[2]),
    plasmaHex: rgbToHex(base[0], base[1], base[2]),
    haloHex: rgbToHex(halo[0], halo[1], halo[2]),
    electrodeHex: rgbToHex(electrode[0], electrode[1], electrode[2]),
    beamHex: rgbToHex(base[0], base[1], base[2]),
    brightness: 0.9,
  };
}

/** Miniature realistic glowing Geissler tube (or flame) icon for the rack selector cards */
export const MiniEmissionIcon: React.FC<{
  palette: EmissionVisualPalette;
  mode: 'discharge' | 'flame';
  active: boolean;
}> = ({ palette, mode, active }) => {
  const uid = useId().replace(/:/g, '');

  if (mode === 'flame') {
    return (
      <svg
        width="18"
        height="24"
        viewBox="0 0 18 24"
        className="shrink-0 overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`mf-glow-${uid}`} cx="50%" cy="60%" r="55%">
            <stop offset="0%" stopColor={palette.coreHex} stopOpacity="0.95" />
            <stop offset="45%" stopColor={palette.plasmaHex} stopOpacity="0.8" />
            <stop offset="100%" stopColor={palette.haloHex} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle
          cx="9"
          cy="13"
          r={active ? 9.5 : 7.5}
          fill={`url(#mf-glow-${uid})`}
          opacity={active ? 0.95 : 0.65}
        />
        <path
          d="M9,2.5 C12.5,8.5 14,13.5 12.2,18.2 C11.2,20.2 10.2,21 9,21 C7.8,21 6.8,20.2 5.8,18.2 C4,13.5 5.5,8.5 9,2.5 Z"
          fill={palette.plasmaHex}
          fillOpacity="0.92"
        />
        <path
          d="M9,8.5 C10.8,12 11.2,15.5 10.2,18.2 C9.7,19.4 8.3,19.4 7.8,18.2 C6.8,15.5 7.2,12 9,8.5 Z"
          fill={palette.coreHex}
          fillOpacity="0.9"
        />
        <path
          d="M9,14.5 C9.9,16.5 10,18.8 9.5,20.4 L8.5,20.4 C8,18.8 8.1,16.5 9,14.5 Z"
          fill="#38BDF8"
          fillOpacity="0.9"
        />
      </svg>
    );
  }

  return (
    <svg
      width="16"
      height="28"
      viewBox="0 0 16 28"
      className="shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`mt-halo-${uid}`} cx="50%" cy="50%" r="55%">
          <stop offset="0%" stopColor={palette.plasmaHex} stopOpacity={active ? 0.85 : 0.55} />
          <stop offset="100%" stopColor={palette.haloHex} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`mt-brass-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#78440E" />
          <stop offset="35%" stopColor="#E6B25C" />
          <stop offset="70%" stopColor="#9A5B14" />
          <stop offset="100%" stopColor="#5C3208" />
        </linearGradient>
      </defs>
      {/* Subtle aura */}
      <ellipse cx="8" cy="14" rx={active ? 8.5 : 6.5} ry={active ? 11 : 9} fill={`url(#mt-halo-${uid})`} />
      {/* Brass ferrules */}
      <rect x="4.5" y="1.5" width="7" height="3.2" rx="0.8" fill={`url(#mt-brass-${uid})`} />
      <rect x="4.5" y="23.3" width="7" height="3.2" rx="0.8" fill={`url(#mt-brass-${uid})`} />
      {/* Glass Geissler silhouette */}
      <path
        d="M5,4.7 L11,4.7 L11,8.2 C11,9.5 9.6,10 9.6,11.2 L9.6,16.8 C9.6,18 11,18.5 11,19.8 L11,23.3 L5,23.3 L5,19.8 C5,18.5 6.4,18 6.4,16.8 L6.4,11.2 C6.4,10 5,9.5 5,8.2 Z"
        fill={palette.plasmaHex}
        fillOpacity="0.82"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="0.65"
      />
      {/* Bright inner capillary core */}
      <rect x="7.1" y="7.5" width="1.8" height="13" rx="0.9" fill={palette.coreHex} />
      {/* Tiny glass highlight */}
      <line x1="5.8" y1="5.5" x2="5.8" y2="8" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="0.6" />
    </svg>
  );
};

interface OpticalBenchStageProps {
  activeSubject: ChemicalElement;
  profile: ElementSpectrumProfile;
  sortedByIntensity: SpectralLine[];
  activeIsFlame: boolean;
  isMystery: boolean;
  isEnergized: boolean;
  onToggleEnergized: () => void;
}

const MIN_NM = 380;
const MAX_NM = 780;

export const OpticalBenchStage: React.FC<OpticalBenchStageProps> = ({
  activeSubject,
  profile,
  sortedByIntensity,
  activeIsFlame,
  isMystery,
  isEnergized,
  onToggleEnergized,
}) => {
  const uid = useId().replace(/:/g, '');
  const palette = useMemo(
    () => getEmissionVisualPalette(activeSubject.number, profile, activeIsFlame ? 'flame' : 'discharge'),
    [activeSubject.number, profile, activeIsFlame]
  );

  // Capillary center x = 148, optical axis y = 114
  const SOURCE_X = 148;
  const AXIS_Y = 114;
  const SLIT_X = 326;
  const GRATING_X = 452;
  const DETECTOR_X = 688;

  const br = palette.brightness;

  return (
    <div className="flex-1 min-h-0 rounded-lg border border-slate-300 dark:border-slate-800 bg-[#04070E] overflow-hidden relative">
      <svg
        viewBox="0 0 760 264"
        preserveAspectRatio="xMidYMid meet"
        className="w-full h-full select-none block"
        role="img"
        aria-label={`${activeIsFlame ? 'Bunsen flame test' : 'Gas discharge tube'} optical bench`}
      >
        <defs>
          {/* Darkroom Ambient Backdrop */}
          <linearGradient id={`wall-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#050811" />
            <stop offset="78%" stopColor="#090F1D" />
            <stop offset="100%" stopColor="#0C1426" />
          </linearGradient>

          {/* Lab Slate Benchtop Surface */}
          <linearGradient id={`bench-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#141C2B" />
            <stop offset="18%" stopColor="#0E1523" />
            <stop offset="100%" stopColor="#070B14" />
          </linearGradient>

          {/* Matte Black Steel Housing (Power Supply) */}
          <linearGradient id={`chassis-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#263144" />
            <stop offset="12%" stopColor="#171E2C" />
            <stop offset="78%" stopColor="#111723" />
            <stop offset="100%" stopColor="#0A0E17" />
          </linearGradient>

          {/* Optical Black Recessed Baffle behind the Tube */}
          <linearGradient id={`baffle-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#060910" />
            <stop offset="50%" stopColor="#0D1320" />
            <stop offset="100%" stopColor="#05070D" />
          </linearGradient>

          {/* Spun Brass / Copper Electrode Ferrule Metallic Gradient */}
          <linearGradient id={`brass-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#5C3409" />
            <stop offset="18%" stopColor="#B87624" />
            <stop offset="36%" stopColor="#F4CA7A" />
            <stop offset="56%" stopColor="#A66518" />
            <stop offset="82%" stopColor="#693C0B" />
            <stop offset="100%" stopColor="#3F2205" />
          </linearGradient>

          {/* Glazed Ceramic High-Voltage Insulator Socket */}
          <linearGradient id={`ceramic-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#94A3B8" />
            <stop offset="28%" stopColor="#E2E8F0" />
            <stop offset="65%" stopColor="#CBD5E1" />
            <stop offset="100%" stopColor="#64748B" />
          </linearGradient>

          {/* Anodized Aluminum Optical Rail */}
          <linearGradient id={`rail-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#3B4961" />
            <stop offset="25%" stopColor="#222C3E" />
            <stop offset="65%" stopColor="#161D2B" />
            <stop offset="100%" stopColor="#0C111B" />
          </linearGradient>

          {/* Brushed Chrome/Steel Burner Barrel */}
          <linearGradient id={`steel-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="26%" stopColor="#94A3B8" />
            <stop offset="44%" stopColor="#CBD5E1" />
            <stop offset="72%" stopColor="#475569" />
            <stop offset="100%" stopColor="#1E293B" />
          </linearGradient>

          {/* Cast-Iron Burner Base */}
          <linearGradient id={`castiron-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1F2937" />
            <stop offset="35%" stopColor="#374151" />
            <stop offset="75%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>

          {/* Internal Metallic Electrode Cylinder */}
          <linearGradient id={`electrode-metal-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="35%" stopColor="#64748B" />
            <stop offset="70%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>

          {/* Borosilicate Glass Fresnel Reflection Overlay */}
          <linearGradient id={`glass-fresnel-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.48" />
            <stop offset="11%" stopColor="#FFFFFF" stopOpacity="0.16" />
            <stop offset="26%" stopColor="#FFFFFF" stopOpacity="0.02" />
            <stop offset="74%" stopColor="#FFFFFF" stopOpacity="0.0" />
            <stop offset="88%" stopColor="#FFFFFF" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.38" />
          </linearGradient>

          {/* Capillary Plasma Horizontal Core-to-Wall Gradient */}
          <linearGradient id={`capillary-plasma-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={palette.haloHex} stopOpacity="0.88" />
            <stop offset="24%" stopColor={palette.plasmaHex} stopOpacity="0.96" />
            <stop offset="50%" stopColor={palette.coreHex} stopOpacity="1" />
            <stop offset="76%" stopColor={palette.plasmaHex} stopOpacity="0.96" />
            <stop offset="100%" stopColor={palette.haloHex} stopOpacity="0.88" />
          </linearGradient>

          {/* Vertical Electrode-to-Capillary Plasma Variation */}
          <linearGradient id={`tube-vertical-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={palette.electrodeHex} stopOpacity="0.82" />
            <stop offset="18%" stopColor={palette.plasmaHex} stopOpacity="0.92" />
            <stop offset="50%" stopColor={palette.plasmaHex} stopOpacity="0.98" />
            <stop offset="82%" stopColor={palette.plasmaHex} stopOpacity="0.92" />
            <stop offset="100%" stopColor={palette.electrodeHex} stopOpacity="0.82" />
          </linearGradient>

          {/* Wide Darkroom Ambient Atmospheric Bloom */}
          <radialGradient id={`room-bloom-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={palette.plasmaHex} stopOpacity={Math.min(0.65, 0.52 * br)} />
            <stop offset="32%" stopColor={palette.haloHex} stopOpacity={Math.min(0.38, 0.28 * br)} />
            <stop offset="68%" stopColor={palette.haloHex} stopOpacity={0.08 * br} />
            <stop offset="100%" stopColor={palette.haloHex} stopOpacity="0" />
          </radialGradient>

          {/* Benchtop Specular Reflection Spill */}
          <radialGradient id={`bench-spill-${uid}`} cx="50%" cy="15%" r="60%">
            <stop offset="0%" stopColor={palette.plasmaHex} stopOpacity={Math.min(0.45, 0.34 * br)} />
            <stop offset="55%" stopColor={palette.haloHex} stopOpacity={0.12 * br} />
            <stop offset="100%" stopColor={palette.haloHex} stopOpacity="0" />
          </radialGradient>

          {/* Volumetric Incoming Light Cone Gradient */}
          <linearGradient id={`cone-grad-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={palette.beamHex} stopOpacity={Math.min(0.32, 0.24 * br)} />
            <stop offset="65%" stopColor={palette.beamHex} stopOpacity={0.11 * br} />
            <stop offset="100%" stopColor={palette.beamHex} stopOpacity={0.04 * br} />
          </linearGradient>

          {/* Holographic Transmission Grating Iridescent Glass */}
          <linearGradient id={`grating-sheen-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6366F1" stopOpacity="0.35" />
            <stop offset="28%" stopColor="#38BDF8" stopOpacity="0.25" />
            <stop offset="55%" stopColor="#34D399" stopOpacity="0.24" />
            <stop offset="80%" stopColor="#FBBF24" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.32" />
          </linearGradient>

          {/* Realistic Bunsen Flame Plume Gradient */}
          <radialGradient id={`flame-body-${uid}`} cx="50%" cy="68%" r="55%">
            <stop offset="0%" stopColor={palette.coreHex} stopOpacity="0.98" />
            <stop offset="32%" stopColor={palette.plasmaHex} stopOpacity="0.9" />
            <stop offset="72%" stopColor={palette.haloHex} stopOpacity="0.48" />
            <stop offset="100%" stopColor={palette.haloHex} stopOpacity="0" />
          </radialGradient>

          {/* Bunsen Inner Primary Blue Cone */}
          <linearGradient id={`blue-cone-${uid}`} x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#0284C7" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#38BDF8" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#E0F2FE" stopOpacity="0.95" />
          </linearGradient>

          {/* Incandescent Glowing Nichrome Wire Tip */}
          <radialGradient id={`hot-wire-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
            <stop offset="45%" stopColor="#FDE047" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
          </radialGradient>

          {/* Multi-stage Optical Gaussian Blur Filters */}
          <filter id={`blur-wide-${uid}`} x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="16" />
          </filter>
          <filter id={`blur-med-${uid}`} x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="5.5" />
          </filter>
          <filter id={`blur-core-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="2" />
          </filter>
          <filter id={`blur-ray-${uid}`} x="-20%" y="-40%" width="140%" height="180%">
            <feGaussianBlur stdDeviation="2.6" />
          </filter>

          {/* Plücker / Geissler Glass Tube Clip Path */}
          <clipPath id={`tube-clip-${uid}`}>
            <path d="M135,54 L161,54 L161,77 C161,85 154,87 154,94 L154,134 C154,141 161,143 161,151 L161,174 L135,174 L135,151 C135,143 142,141 142,134 L142,94 C142,87 135,85 135,77 Z" />
          </clipPath>
        </defs>

        {/* 1. DARKROOM WALL & BENCHTOP */}
        <rect x="0" y="0" width="760" height="220" fill={`url(#wall-${uid})`} />

        {/* Subtle Darkroom Tile Grid Texture */}
        <g stroke="#1E293B" strokeOpacity="0.18" strokeWidth="0.75">
          <line x1="0" y1="64" x2="760" y2="64" />
          <line x1="0" y1="128" x2="760" y2="128" />
          <line x1="0" y1="192" x2="760" y2="192" />
        </g>

        {/* Ambient Atmospheric Glow on Darkroom Wall Behind Energized Source */}
        {isEnergized && (
          <ellipse
            cx={SOURCE_X}
            cy={AXIS_Y}
            rx={activeIsFlame ? 135 : 155}
            ry={activeIsFlame ? 112 : 128}
            fill={`url(#room-bloom-${uid})`}
            className="animate-plasma-hum"
          />
        )}

        {/* Slate Lab Benchtop */}
        <rect x="0" y="220" width="760" height="44" fill={`url(#bench-${uid})`} />
        <line x1="0" y1="220" x2="760" y2="220" stroke="#293548" strokeWidth="1.2" />

        {/* Live Colored Light Reflection on Lab Benchtop */}
        {isEnergized && (
          <ellipse
            cx={SOURCE_X}
            cy="228"
            rx="145"
            ry="22"
            fill={`url(#bench-spill-${uid})`}
          />
        )}

        {/* 2. EXTRUDED ANODIZED OPTICAL RAIL (Right Half of Bench) */}
        <g>
          <rect x="278" y="206" width="452" height="14" rx="2" fill={`url(#rail-${uid})`} stroke="#334155" strokeWidth="0.9" />
          <line x1="282" y1="211" x2="726" y2="211" stroke="#475569" strokeOpacity="0.55" strokeWidth="1" />
          {/* Fine millimeter scale ticks on optical rail */}
          <g stroke="#64748B" strokeOpacity="0.4" strokeWidth="0.75">
            {Array.from({ length: 22 }, (_, i) => (
              <line key={i} x1={296 + i * 20} y1="214" x2={296 + i * 20} y2={i % 2 === 0 ? 218 : 216.5} />
            ))}
          </g>
        </g>

        {/* 3. LEFT HERO APPARATUS: EITHER REALISTIC GEISSLER SPECTRUM TUBE OR BUNSEN BURNER */}
        {activeIsFlame ? (
          /* ================= REALISTIC BUNSEN BURNER & WIRE LOOP ================= */
          <g>
            {/* Gas Hose Entering Left Base */}
            <path
              d="M0,213 C26,213 48,210 74,209 L106,209"
              fill="none"
              stroke="#1E293B"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M0,212 C26,212 48,209 74,208 L106,208"
              fill="none"
              stroke="#475569"
              strokeWidth="1.6"
              strokeDasharray="3 4"
            />
            {/* Brass Gas Inlet Barb */}
            <rect x="102" y="205" width="18" height="8" rx="1.5" fill={`url(#brass-${uid})`} />

            {/* Cast-Iron Octagonal Heavy Base */}
            <path
              d="M104,220 L192,220 L183,207 L113,207 Z"
              fill={`url(#castiron-${uid})`}
              stroke="#475569"
              strokeWidth="1"
            />
            <ellipse cx="148" cy="207" rx="33" ry="3.5" fill="#334155" />

            {/* Brushed Steel Burner Barrel */}
            <rect
              x="139"
              y="148"
              width="18"
              height="60"
              rx="1.5"
              fill={`url(#steel-${uid})`}
              stroke="#64748B"
              strokeWidth="0.7"
            />
            {/* Heat-Blued Steel Rim at Barrel Top */}
            <rect x="138" y="146" width="20" height="5" rx="1.5" fill="#334155" stroke="#94A3B8" strokeWidth="0.7" />
            <line x1="140" y1="147.5" x2="156" y2="147.5" stroke="#60A5FA" strokeOpacity="0.45" strokeWidth="1" />

            {/* Knurled Brass Air-Intake Collar */}
            <rect
              x="136"
              y="186"
              width="24"
              height="14"
              rx="2"
              fill={`url(#brass-${uid})`}
              stroke="#78440E"
              strokeWidth="0.8"
            />
            {/* Open Air Intake Port (Dark Interior) */}
            <rect x="144" y="189.5" width="8" height="7" rx="2.5" fill="#090D16" stroke="#451A03" strokeWidth="0.8" />

            {/* Realistic Layered Roaring Flame + Vaporized Metal Salt Plume */}
            {isEnergized && (
              <g>
                {/* Wide Outer Luminous Halo */}
                <ellipse
                  cx={SOURCE_X}
                  cy="98"
                  rx="62"
                  ry="72"
                  fill={`url(#flame-body-${uid})`}
                  filter={`url(#blur-med-${uid})`}
                  style={{ mixBlendMode: 'screen' }}
                />

                {/* Animated Organic Flame Envelopes */}
                <g className="animate-flame-breath">
                  {/* Translucent Outer Emission Mantle */}
                  <path
                    d="M148,26 C166,64 174,108 160,145 L136,145 C122,108 130,64 148,26 Z"
                    fill={palette.haloHex}
                    fillOpacity={Math.min(0.68, 0.56 * br)}
                    filter={`url(#blur-core-${uid})`}
                    style={{ mixBlendMode: 'screen' }}
                  />
                  {/* Primary Colored Salt Vapor Tongue */}
                  <path
                    d="M148,38 C163,72 167,110 156,146 L140,146 C129,110 133,72 148,38 Z"
                    fill={palette.plasmaHex}
                    fillOpacity={Math.min(0.92, 0.82 * br)}
                    style={{ mixBlendMode: 'screen' }}
                  />
                  {/* Concentrated Emission Vapor Cloud Above Wire Loop */}
                  <path
                    d="M148,54 C160,76 161,103 151,116 C141,103 140,76 148,54 Z"
                    fill={palette.coreHex}
                    fillOpacity={Math.min(0.85, 0.72 * br)}
                    filter={`url(#blur-core-${uid})`}
                    style={{ mixBlendMode: 'screen' }}
                  />
                </g>

                {/* Crisp Inner Primary Combustion Blue Cone */}
                <path
                  d="M148,108 C154,124 155,139 154,146 L142,146 C141,139 142,124 148,108 Z"
                  fill={`url(#blue-cone-${uid})`}
                  style={{ mixBlendMode: 'screen' }}
                />
                <path
                  d="M148,113 C152,126 152,140 151,146 L145,146 C144,140 144,126 148,113 Z"
                  fill="#0EA5E9"
                  fillOpacity="0.45"
                />
              </g>
            )}

            {/* Nichrome Wire Loop Held in Insulated Handle */}
            <g>
              {/* Dark Phenolic Handle */}
              <path
                d="M18,141 L64,128 L67,138 L21,151 Z"
                fill="#1E293B"
                stroke="#475569"
                strokeWidth="1"
              />
              {/* Brass Chuck Ferrule */}
              <path
                d="M62,129 L73,126 L75,134 L64,137 Z"
                fill={`url(#brass-${uid})`}
              />
              {/* Thin Nichrome Wire Stem */}
              <line
                x1="74"
                y1="130"
                x2="140"
                y2="112"
                stroke="#94A3B8"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              {/* Glowing Tip & Salt Bead */}
              {isEnergized && (
                <circle
                  cx="145"
                  cy="110"
                  r="11"
                  fill={`url(#hot-wire-${uid})`}
                  style={{ mixBlendMode: 'screen' }}
                />
              )}
              <ellipse
                cx="145"
                cy="110"
                rx="5.5"
                ry="3.8"
                transform="rotate(-14 145 110)"
                fill={isEnergized ? '#FFF7ED' : '#CBD5E1'}
                fillOpacity={isEnergized ? 0.85 : 0.45}
                stroke={isEnergized ? '#FDBA74' : '#94A3B8'}
                strokeWidth="1.6"
              />
            </g>

            {/* Bench Label */}
            <text
              x={SOURCE_X}
              y="246"
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="11"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              Bunsen Burner ({activeSubject.symbol} Salt)
            </text>
          </g>
        ) : (
          /* ================= PHOTOREALISTIC 5kV SPECTRUM POWER SUPPLY + GEISSLER TUBE ================= */
          <g>
            {/* Heavy Rubber Feet */}
            <rect x="44" y="216" width="18" height="4" rx="1.5" fill="#090D16" />
            <rect x="196" y="216" width="18" height="4" rx="1.5" fill="#090D16" />

            {/* Vertical Power Supply Rear Tower (CENCO / Flinn Authentic Style) */}
            <rect
              x="44"
              y="22"
              width="78"
              height="194"
              rx="5"
              fill={`url(#chassis-${uid})`}
              stroke="#334155"
              strokeWidth="1.2"
            />
            {/* Top & Bottom Socket Cantilever Arms */}
            <path
              d="M120,22 L174,22 C178,22 180,24 180,28 L180,38 L120,38 Z"
              fill={`url(#chassis-${uid})`}
              stroke="#334155"
              strokeWidth="1"
            />
            <path
              d="M120,190 L214,190 C218,190 220,193 220,197 L220,216 L44,216 L44,190 Z"
              fill={`url(#chassis-${uid})`}
              stroke="#334155"
              strokeWidth="1.2"
            />

            {/* Recessed Non-Reflective Black Optical Baffle Behind Tube */}
            <rect
              x="122"
              y="38"
              width="54"
              height="152"
              fill={`url(#baffle-${uid})`}
              stroke="#1E293B"
              strokeWidth="0.9"
            />
            {/* Colored Plasma Reflection Inside Recessed Metal Baffle */}
            {isEnergized && (
              <rect
                x="123"
                y="40"
                width="52"
                height="148"
                fill={palette.haloHex}
                fillOpacity={Math.min(0.24, 0.17 * br)}
                filter={`url(#blur-med-${uid})`}
              />
            )}

            {/* Cooling Ventilation Louvers on Power Supply Tower */}
            <g stroke="#080C15" strokeWidth="2.4" strokeLinecap="round">
              {[42, 50, 58, 66, 74, 82].map((vy) => (
                <line key={vy} x1="56" y1={vy} x2="108" y2={vy} />
              ))}
            </g>
            <g stroke="#334155" strokeOpacity="0.45" strokeWidth="0.7" strokeLinecap="round">
              {[43.4, 51.4, 59.4, 67.4, 75.4, 83.4].map((vy) => (
                <line key={vy} x1="56" y1={vy} x2="108" y2={vy} />
              ))}
            </g>

            {/* High-Voltage Caution Label */}
            <rect x="56" y="102" width="52" height="26" rx="2.5" fill="#18181B" stroke="#EAB308" strokeWidth="1" />
            <rect x="57" y="103" width="50" height="9" rx="1.5" fill="#EAB308" />
            <text
              x="82"
              y="110"
              textAnchor="middle"
              fill="#09090B"
              fontSize="6.2"
              fontWeight="800"
              fontFamily="JetBrains Mono, monospace"
            >
              CAUTION HV
            </text>
            <text
              x="82"
              y="122"
              textAnchor="middle"
              fill="#FDE047"
              fontSize="7.2"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              5,000 V AC
            </text>

            {/* Interactive Illuminated Rocker Power Switch + Amber Pilot Lamp */}
            <g
              onClick={onToggleEnergized}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Toggle tube power supply"
            >
              <rect
                x="55"
                y="196"
                width="46"
                height="15"
                rx="3"
                fill={isEnergized ? '#B91C1C' : '#1E293B'}
                stroke={isEnergized ? '#F87171' : '#475569'}
                strokeWidth="1.1"
              />
              {isEnergized && (
                <rect
                  x="57"
                  y="198"
                  width="42"
                  height="11"
                  rx="2"
                  fill="#EF4444"
                  fillOpacity="0.45"
                  filter={`url(#blur-core-${uid})`}
                />
              )}
              <text
                x="78"
                y="206.5"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="8"
                fontWeight="800"
                fontFamily="JetBrains Mono, monospace"
              >
                {isEnergized ? 'ON · 5kV' : 'OFF'}
              </text>
              {/* Pilot Indicator Jewel */}
              <circle
                cx="111"
                cy="203.5"
                r="3.2"
                fill={isEnergized ? '#34D399' : '#1E293B'}
                stroke="#475569"
                strokeWidth="0.9"
              />
              {isEnergized && (
                <circle
                  cx="111"
                  cy="203.5"
                  r="6"
                  fill="#10B981"
                  fillOpacity="0.45"
                  filter={`url(#blur-core-${uid})`}
                />
              )}
            </g>

            {/* Brushed Nameplate */}
            <text
              x="166"
              y="206.5"
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="7.8"
              fontWeight="700"
              letterSpacing="0.06em"
              fontFamily="JetBrains Mono, monospace"
            >
              SPECTRUM SUPPLY
            </text>

            {/* Ceramic High-Voltage Insulator Sockets (Top & Bottom) */}
            <rect x="134" y="34" width="28" height="8" rx="1.5" fill={`url(#ceramic-${uid})`} stroke="#475569" strokeWidth="0.7" />
            <rect x="134" y="186" width="28" height="8" rx="1.5" fill={`url(#ceramic-${uid})`} stroke="#475569" strokeWidth="0.7" />

            {/* Spun Brass Metal End-Cap Ferrules */}
            <rect x="135" y="40" width="26" height="15" rx="2" fill={`url(#brass-${uid})`} stroke="#5C3409" strokeWidth="0.8" />
            <line x1="136" y1="45" x2="160" y2="45" stroke="#FEF08A" strokeOpacity="0.35" strokeWidth="0.8" />
            <line x1="136" y1="52" x2="160" y2="52" stroke="#451A03" strokeOpacity="0.6" strokeWidth="1" />

            <rect x="135" y="173" width="26" height="15" rx="2" fill={`url(#brass-${uid})`} stroke="#5C3409" strokeWidth="0.8" />
            <line x1="136" y1="176" x2="160" y2="176" stroke="#451A03" strokeOpacity="0.6" strokeWidth="1" />
            <line x1="136" y1="183" x2="160" y2="183" stroke="#FEF08A" strokeOpacity="0.35" strokeWidth="0.8" />

            {/* ===== BOROSILICATE GLASS PLÜCKER / GEISSLER SPECTRUM TUBE ===== */}

            {/* Layer A: Wide Atmospheric Plasma Bloom (Behind & Around Glass) */}
            {isEnergized && (
              <g className="animate-plasma-hum" style={{ mixBlendMode: 'screen' }}>
                {/* Wide Soft Halo */}
                <ellipse
                  cx={SOURCE_X}
                  cy={AXIS_Y}
                  rx="48"
                  ry="74"
                  fill={palette.haloHex}
                  fillOpacity={Math.min(0.42, 0.32 * br)}
                  filter={`url(#blur-wide-${uid})`}
                />
                {/* Intense Capillary Aura */}
                <rect
                  x="141"
                  y="74"
                  width="14"
                  height="80"
                  rx="7"
                  fill={palette.plasmaHex}
                  fillOpacity={Math.min(0.72, 0.58 * br)}
                  filter={`url(#blur-med-${uid})`}
                />
              </g>
            )}

            {/* Layer B: Glass Envelope Interior (Unlit Smokey Clear Glass vs Energized Gas) */}
            <path
              d="M135,54 L161,54 L161,77 C161,85 154,87 154,94 L154,134 C154,141 161,143 161,151 L161,174 L135,174 L135,151 C135,143 142,141 142,134 L142,94 C142,87 135,85 135,77 Z"
              fill={isEnergized ? `url(#tube-vertical-${uid})` : '#0B1220'}
              fillOpacity={isEnergized ? Math.min(0.9, 0.76 * br) : 0.65}
            />

            {/* Layer C: Clipped Internal Glass Anatomy (Metal Electrodes + Multi-Zone Plasma Core) */}
            <g clipPath={`url(#tube-clip-${uid})`}>
              {/* Internal Top & Bottom Metallic Cylindrical Electrodes + Tungsten Leads */}
              <line x1="148" y1="54" x2="148" y2="62" stroke="#94A3B8" strokeWidth="1.4" />
              <rect
                x="142.5"
                y="60"
                width="11"
                height="15"
                rx="1.2"
                fill={`url(#electrode-metal-${uid})`}
                stroke="#94A3B8"
                strokeOpacity="0.45"
                strokeWidth="0.6"
              />
              <line x1="148" y1="166" x2="148" y2="174" stroke="#94A3B8" strokeWidth="1.4" />
              <rect
                x="142.5"
                y="153"
                width="11"
                height="15"
                rx="1.2"
                fill={`url(#electrode-metal-${uid})`}
                stroke="#94A3B8"
                strokeOpacity="0.45"
                strokeWidth="0.6"
              />

              {/* Multi-Zone Ionized Plasma Glow Inside the Glass */}
              {isEnergized && (
                <g className="animate-plasma-hum">
                  {/* Soft Negative-Glow Aura Around Top & Bottom Electrode Chambers */}
                  <ellipse
                    cx="148"
                    cy="74"
                    rx="10"
                    ry="11"
                    fill={palette.electrodeHex}
                    fillOpacity={Math.min(0.82, 0.68 * br)}
                    filter={`url(#blur-core-${uid})`}
                    style={{ mixBlendMode: 'screen' }}
                  />
                  <ellipse
                    cx="148"
                    cy="154"
                    rx="10"
                    ry="11"
                    fill={palette.electrodeHex}
                    fillOpacity={Math.min(0.82, 0.68 * br)}
                    filter={`url(#blur-core-${uid})`}
                    style={{ mixBlendMode: 'screen' }}
                  />

                  {/* Positive Column Capillary Plasma (Rich Color Sheath) */}
                  <rect
                    x="143"
                    y="75"
                    width="10"
                    height="78"
                    rx="5"
                    fill={`url(#capillary-plasma-${uid})`}
                    fillOpacity={Math.min(1, 0.94 * br)}
                  />

                  {/* High-Current-Density Blazing Incandescent Capillary Core */}
                  <rect
                    x="145.6"
                    y="78"
                    width="4.8"
                    height="72"
                    rx="2.4"
                    fill={palette.coreHex}
                    fillOpacity={Math.min(1, 0.95 * br)}
                    filter={`url(#blur-core-${uid})`}
                  />
                  <line
                    x1="148"
                    y1="82"
                    x2="148"
                    y2="146"
                    stroke="#FFFFFF"
                    strokeOpacity={Math.min(0.92, 0.78 * br)}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Subtle Inner Borosilicate Glass Wall Refraction Lines */}
              <path
                d="M137.5,55 L137.5,77 C137.5,84 144,87 144,94 L144,134 C144,141 137.5,144 137.5,151 L137.5,173"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity={isEnergized ? 0.34 : 0.22}
                strokeWidth="1.2"
              />
              <path
                d="M158.5,55 L158.5,77 C158.5,84 152,87 152,94 L152,134 C152,141 158.5,144 158.5,151 L158.5,173"
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity={isEnergized ? 0.2 : 0.14}
                strokeWidth="0.9"
              />
            </g>

            {/* Layer D: Outer Glass Fresnel Sheen & Crisp Glass Rim */}
            <path
              d="M135,54 L161,54 L161,77 C161,85 154,87 154,94 L154,134 C154,141 161,143 161,151 L161,174 L135,174 L135,151 C135,143 142,141 142,134 L142,94 C142,87 135,85 135,77 Z"
              fill={`url(#glass-fresnel-${uid})`}
              stroke={isEnergized ? palette.coreHex : '#94A3B8'}
              strokeOpacity={isEnergized ? 0.55 : 0.42}
              strokeWidth="1.15"
            />
            {/* Crisp Specular Glass Glint Streak on Left Shoulder */}
            <path
              d="M138.2,59 L138.2,75 C138.2,80 141.5,83 143.5,87"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.62"
              strokeWidth="1.35"
              strokeLinecap="round"
            />

            {/* Bench Label */}
            <text
              x="132"
              y="246"
              textAnchor="middle"
              fill="#94A3B8"
              fontSize="11"
              fontWeight="600"
              fontFamily="JetBrains Mono, monospace"
            >
              {isMystery ? 'Unknown Gas Tube' : `${activeSubject.symbol} Geissler Tube`}
            </text>
          </g>
        )}

        {/* 4. REALISTIC VOLUMETRIC OPTICAL BEAMS (Source -> Collimating Slit -> Diffraction Grating -> Detector) */}
        {isEnergized && (
          <g style={{ mixBlendMode: 'screen' }}>
            {/* Soft Volumetric Light Cone from Source to Collimating Slit */}
            <polygon
              points={`${SOURCE_X + 10},${AXIS_Y - 22} ${SLIT_X},${AXIS_Y - 5} ${SLIT_X},${AXIS_Y + 5} ${SOURCE_X + 10},${AXIS_Y + 22}`}
              fill={`url(#cone-grad-${uid})`}
            />
            {/* Bright Central Optical Ray to Slit */}
            <line
              x1={SOURCE_X + 8}
              y1={AXIS_Y}
              x2={SLIT_X}
              y2={AXIS_Y}
              stroke={palette.beamHex}
              strokeWidth="6"
              strokeOpacity={0.28 * br}
              filter={`url(#blur-ray-${uid})`}
            />
            <line
              x1={SOURCE_X + 8}
              y1={AXIS_Y}
              x2={SLIT_X}
              y2={AXIS_Y}
              stroke={palette.coreHex}
              strokeWidth="1.6"
              strokeOpacity={0.78 * br}
            />

            {/* Collimated Beam from Slit to Diffraction Grating */}
            <line
              x1={SLIT_X + 4}
              y1={AXIS_Y}
              x2={GRATING_X}
              y2={AXIS_Y}
              stroke={palette.beamHex}
              strokeWidth="5.5"
              strokeOpacity={0.35 * br}
              filter={`url(#blur-ray-${uid})`}
            />
            <line
              x1={SLIT_X + 4}
              y1={AXIS_Y}
              x2={GRATING_X}
              y2={AXIS_Y}
              stroke={palette.coreHex}
              strokeWidth="2"
              strokeOpacity={0.9 * br}
            />

            {/* Dispersed Volumetric Spectral Rays from Grating to Focal Detector */}
            {sortedByIntensity.slice(0, 8).map((ln, idx) => {
              const ratio = (ln.wavelengthNm - MIN_NM) / (MAX_NM - MIN_NM);
              const targetY = 34 + ratio * 158;
              const col = wavelengthToCssColor(ln.wavelengthNm);
              return (
                <g key={idx}>
                  {/* Soft Optical Beam Bloom */}
                  <line
                    x1={GRATING_X + 6}
                    y1={AXIS_Y}
                    x2={DETECTOR_X}
                    y2={targetY}
                    stroke={col}
                    strokeWidth={3.5 + ln.intensity * 3}
                    strokeOpacity={0.18 + ln.intensity * 0.22}
                    filter={`url(#blur-ray-${uid})`}
                  />
                  {/* Crisp Core Dispersed Ray */}
                  <line
                    x1={GRATING_X + 6}
                    y1={AXIS_Y}
                    x2={DETECTOR_X}
                    y2={targetY}
                    stroke={col}
                    strokeWidth={1 + ln.intensity * 1.3}
                    strokeOpacity={0.62 + ln.intensity * 0.36}
                  />
                </g>
              );
            })}
          </g>
        )}

        {/* 5. COLLIMATING SLIT OPTICAL CARRIER */}
        <g>
          {/* Rail Carrier Block & Post */}
          <rect x={SLIT_X - 10} y="198" width="22" height="14" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
          <rect x={SLIT_X - 2} y="168" width="6" height="30" fill={`url(#steel-${uid})`} />
          {/* Precision Black-Anodized Slit Baffle Plates */}
          <rect x={SLIT_X - 3} y="56" width="8" height="53" rx="1" fill="#1E293B" stroke="#64748B" strokeWidth="0.9" />
          <rect x={SLIT_X - 3} y="119" width="8" height="53" rx="1" fill="#1E293B" stroke="#64748B" strokeWidth="0.9" />
          {/* Illuminated Slit Aperture Glint */}
          {isEnergized && (
            <line
              x1={SLIT_X + 1}
              y1="109.5"
              x2={SLIT_X + 1}
              y2="118.5"
              stroke={palette.coreHex}
              strokeWidth="2.4"
              strokeOpacity="0.95"
            />
          )}
          <text
            x={SLIT_X + 1}
            y="246"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10.5"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            Collimating Slit
          </text>
        </g>

        {/* 6. HOLOGRAPHIC TRANSMISSION DIFFRACTION GRATING CARRIER */}
        <g>
          {/* Rail Carrier Block & Post */}
          <rect x={GRATING_X - 10} y="198" width="24" height="14" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
          <rect x={GRATING_X - 1} y="154" width="6" height="44" fill={`url(#steel-${uid})`} />
          {/* Black Anodized Slide Holder */}
          <rect
            x={GRATING_X - 5}
            y="72"
            width="14"
            height="84"
            rx="2"
            fill="#141C2B"
            stroke="#475569"
            strokeWidth="1.1"
          />
          {/* Iridescent Optical Grating Window */}
          <rect
            x={GRATING_X - 2}
            y="80"
            width="8"
            height="68"
            rx="1"
            fill={`url(#grating-sheen-${uid})`}
            stroke="#38BDF8"
            strokeOpacity="0.65"
            strokeWidth="0.8"
          />
          {/* Fine Micro-Ruling Lines */}
          <g stroke="#E0F2FE" strokeOpacity="0.35" strokeWidth="0.5">
            {Array.from({ length: 13 }, (_, i) => (
              <line key={i} x1={GRATING_X - 1.5} y1={84 + i * 5} x2={GRATING_X + 5.5} y2={84 + i * 5} />
            ))}
          </g>
          <text
            x={GRATING_X + 2}
            y="246"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10.5"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            Diffraction Grating
          </text>
        </g>

        {/* 7. FOCAL DETECTOR VIEWING SCREEN */}
        <g>
          {/* Rail Carrier & Post */}
          <rect x={DETECTOR_X - 4} y="200" width="26" height="12" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="0.9" />
          {/* Dark Optical Screen Frame */}
          <rect
            x={DETECTOR_X - 2}
            y="22"
            width="22"
            height="182"
            rx="3.5"
            fill="#03050A"
            stroke="#475569"
            strokeWidth="1.2"
          />
          {/* Subtle Wavelength Scale Ticks on Detector Edge */}
          <g fill="#64748B" fontSize="7.5" fontFamily="JetBrains Mono, monospace">
            <text x={DETECTOR_X + 24} y="44">400</text>
            <text x={DETECTOR_X + 24} y="116">580</text>
            <text x={DETECTOR_X + 24} y="188">760</text>
          </g>

          {/* Emitted Sharp Spectral Lines on Detector Screen */}
          {isEnergized &&
            profile.lines.map((ln, idx) => {
              const ratio = (ln.wavelengthNm - MIN_NM) / (MAX_NM - MIN_NM);
              const y = 34 + ratio * 158;
              const col = wavelengthToCssColor(ln.wavelengthNm);
              return (
                <g key={idx}>
                  <line
                    x1={DETECTOR_X}
                    x2={DETECTOR_X + 18}
                    y1={y}
                    y2={y}
                    stroke={col}
                    strokeWidth={3.2 + ln.intensity * 2.5}
                    strokeOpacity={0.35 + ln.intensity * 0.3}
                    filter={`url(#blur-core-${uid})`}
                  />
                  <line
                    x1={DETECTOR_X + 1}
                    x2={DETECTOR_X + 17}
                    y1={y}
                    y2={y}
                    stroke={col}
                    strokeWidth={1.3 + ln.intensity * 1.4}
                    strokeOpacity={0.78 + ln.intensity * 0.22}
                  />
                </g>
              );
            })}

          <text
            x={DETECTOR_X + 9}
            y="246"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="10.5"
            fontWeight="600"
            fontFamily="JetBrains Mono, monospace"
          >
            Detector
          </text>
        </g>
      </svg>
    </div>
  );
};
