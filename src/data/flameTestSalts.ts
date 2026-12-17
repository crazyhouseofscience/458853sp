export type FlameZone = 'none' | 'base' | 'inner-cone-tip' | 'outer-tip';

export type WireLocation =
  | 'rack'
  | 'di-water'
  | 'hcl-acid'
  | 'salt-dish'
  | 'flame-base'
  | 'flame-hottest'
  | 'flame-outer';

export interface FlameSaltSample {
  id: string;
  label: string;
  formula: string;
  displayFormula: string;
  name: string;
  isUnknown: boolean;
  cation: string;
  cationElementNumber: number;
  anion: string;
  crystalColor: string;
  crystalRimColor: string;
  flameColorName: string;
  dominantWavelengthNm: string;
  /** Primary visible flame plume RGB */
  flameCoreHex: string;
  /** Mid-plume vivid emission color */
  flameMidHex: string;
  /** Outer translucent glow color */
  flameGlowHex: string;
  /** Color seen when viewed through Cobalt Blue Glass (filters Na+ 589 nm yellow) */
  cobaltGlassHex: string;
  cobaltGlassNote: string;
  /** Brightness / persistence factor (Na+ is notoriously intense & persistent) */
  intensity: number;
  /** Brief chemistry explanation shown after testing (hidden for unknowns until verified) */
  chemistryNote: string;
}

export const FLAME_TEST_SALTS: FlameSaltSample[] = [
  {
    id: 'licl',
    label: 'LiCl',
    formula: 'LiCl',
    displayFormula: 'LiCl',
    name: 'Lithium Chloride',
    isUnknown: false,
    cation: 'Li⁺',
    cationElementNumber: 3,
    anion: 'Cl⁻',
    crystalColor: '#F8FAFC',
    crystalRimColor: '#CBD5E1',
    flameColorName: 'Crimson Red',
    dominantWavelengthNm: '670.8 nm',
    flameCoreHex: '#FF4D6D',
    flameMidHex: '#E11D48',
    flameGlowHex: '#FB7185',
    cobaltGlassHex: '#E11D48',
    cobaltGlassNote: 'Crimson red remains visible through cobalt glass.',
    intensity: 0.96,
    chemistryNote: 'Excited Li⁺ valence electrons relax (2p → 2s), emitting a sharp 670.8 nm crimson photon.',
  },
  {
    id: 'nacl',
    label: 'NaCl',
    formula: 'NaCl',
    displayFormula: 'NaCl',
    name: 'Sodium Chloride',
    isUnknown: false,
    cation: 'Na⁺',
    cationElementNumber: 11,
    anion: 'Cl⁻',
    crystalColor: '#FFFFFF',
    crystalRimColor: '#E2E8F0',
    flameColorName: 'Intense Golden Yellow',
    dominantWavelengthNm: '589.0 / 589.6 nm',
    flameCoreHex: '#FFF176',
    flameMidHex: '#FFAB00',
    flameGlowHex: '#FF8F00',
    cobaltGlassHex: '#1D4ED8',
    cobaltGlassNote: 'Cobalt blue glass absorbs the 589 nm yellow Na⁺ glare almost completely.',
    intensity: 1.08,
    chemistryNote: 'Sodium’s famous 3p → 3s D-line doublet (589 nm) is extremely bright and easily masks trace metals.',
  },
  {
    id: 'kcl',
    label: 'KCl',
    formula: 'KCl',
    displayFormula: 'KCl',
    name: 'Potassium Chloride',
    isUnknown: false,
    cation: 'K⁺',
    cationElementNumber: 19,
    anion: 'Cl⁻',
    crystalColor: '#F8FAFC',
    crystalRimColor: '#CBD5E1',
    flameColorName: 'Lilac / Pale Violet',
    dominantWavelengthNm: '404.4 / 766.5 nm',
    flameCoreHex: '#F3E8FF',
    flameMidHex: '#C084FC',
    flameGlowHex: '#A855F7',
    cobaltGlassHex: '#E879F9',
    cobaltGlassNote: 'Appears crisp violet-magenta through cobalt blue glass even if trace Na⁺ is present.',
    intensity: 0.78,
    chemistryNote: 'K⁺ emits violet (404 nm) and deep red (766 nm) light, blending into a delicate lilac flame.',
  },
  {
    id: 'cacl2',
    label: 'CaCl₂',
    formula: 'CaCl2',
    displayFormula: 'CaCl₂',
    name: 'Calcium Chloride',
    isUnknown: false,
    cation: 'Ca²⁺',
    cationElementNumber: 20,
    anion: 'Cl⁻',
    crystalColor: '#F1F5F9',
    crystalRimColor: '#CBD5E1',
    flameColorName: 'Brick Orange-Red',
    dominantWavelengthNm: '622.0 nm',
    flameCoreHex: '#FDBA74',
    flameMidHex: '#F97316',
    flameGlowHex: '#EA580C',
    cobaltGlassHex: '#65A30D',
    cobaltGlassNote: 'Appears muted light-green/gray through cobalt glass.',
    intensity: 0.9,
    chemistryNote: 'Ca²⁺ molecular/atomic bands near 622 nm produce a warm terracotta brick orange-red glow.',
  },
  {
    id: 'srcl2',
    label: 'SrCl₂',
    formula: 'SrCl2',
    displayFormula: 'SrCl₂',
    name: 'Strontium Chloride',
    isUnknown: false,
    cation: 'Sr²⁺',
    cationElementNumber: 38,
    anion: 'Cl⁻',
    crystalColor: '#F8FAFC',
    crystalRimColor: '#CBD5E1',
    flameColorName: 'Scarlet Red',
    dominantWavelengthNm: '650–680 nm',
    flameCoreHex: '#FCA5A5',
    flameMidHex: '#EF1F1F',
    flameGlowHex: '#DC2626',
    cobaltGlassHex: '#D946EF',
    cobaltGlassNote: 'Appears deep violet-red through cobalt glass.',
    intensity: 0.98,
    chemistryNote: 'Strong red emission bands (650–680 nm) make strontium the signature red colorant in fireworks.',
  },
  {
    id: 'bacl2',
    label: 'BaCl₂',
    formula: 'BaCl2',
    displayFormula: 'BaCl₂',
    name: 'Barium Chloride',
    isUnknown: false,
    cation: 'Ba²⁺',
    cationElementNumber: 56,
    anion: 'Cl⁻',
    crystalColor: '#F8FAFC',
    crystalRimColor: '#D1D5DB',
    flameColorName: 'Apple Yellow-Green',
    dominantWavelengthNm: '524.2 nm',
    flameCoreHex: '#ECFCCB',
    flameMidHex: '#A3E635',
    flameGlowHex: '#84CC16',
    cobaltGlassHex: '#38BDF8',
    cobaltGlassNote: 'Appears pale blue-green through cobalt glass.',
    intensity: 0.85,
    chemistryNote: 'Ba²⁺/BaOH excited states emit pale apple-green light centered around 524 nm.',
  },
  {
    id: 'cucl2',
    label: 'CuCl₂',
    formula: 'CuCl2',
    displayFormula: 'CuCl₂',
    name: 'Copper(II) Chloride',
    isUnknown: false,
    cation: 'Cu²⁺',
    cationElementNumber: 29,
    anion: 'Cl⁻',
    crystalColor: '#7DD3FC',
    crystalRimColor: '#0284C7',
    flameColorName: 'Blue-Green / Emerald',
    dominantWavelengthNm: '510–550 nm',
    flameCoreHex: '#A7F3D0',
    flameMidHex: '#10E8A0',
    flameGlowHex: '#06B6D4',
    cobaltGlassHex: '#22D3EE',
    cobaltGlassNote: 'Vivid cyan-emerald emission remains bright through cobalt glass.',
    intensity: 1.02,
    chemistryNote: 'Copper halide species in the hot cone emit vivid emerald-green and turquoise-blue light.',
  },
  {
    id: 'unknown-a',
    label: 'Unknown A',
    formula: 'NaBr',
    displayFormula: 'Unknown A',
    name: 'Unknown Salt Sample A',
    isUnknown: true,
    cation: 'Na⁺',
    cationElementNumber: 11,
    anion: 'Br⁻',
    crystalColor: '#FFFFFF',
    crystalRimColor: '#E2E8F0',
    flameColorName: 'Intense Golden Yellow',
    dominantWavelengthNm: '589.0 / 589.6 nm',
    flameCoreHex: '#FFF176',
    flameMidHex: '#FFAB00',
    flameGlowHex: '#FF8F00',
    cobaltGlassHex: '#1D4ED8',
    cobaltGlassNote: 'Bright yellow glow disappears through cobalt glass—classic Sodium signature!',
    intensity: 1.08,
    chemistryNote: 'Unknown A is Sodium Bromide (NaBr). Its 589 nm golden-yellow flame matches NaCl because the Na⁺ metal cation—not the Br⁻ anion—emits the visible light.',
  },
  {
    id: 'unknown-b',
    label: 'Unknown B',
    formula: 'CuBr',
    displayFormula: 'Unknown B',
    name: 'Unknown Salt Sample B',
    isUnknown: true,
    cation: 'Cu⁺',
    cationElementNumber: 29,
    anion: 'Br⁻',
    crystalColor: '#DCFCE7',
    crystalRimColor: '#86EFAC',
    flameColorName: 'Blue-Green / Emerald',
    dominantWavelengthNm: '510–550 nm',
    flameCoreHex: '#A7F3D0',
    flameMidHex: '#10E8A0',
    flameGlowHex: '#06B6D4',
    cobaltGlassHex: '#22D3EE',
    cobaltGlassNote: 'Emerald turquoise flash stays vivid through cobalt glass—classic Copper signature!',
    intensity: 1.02,
    chemistryNote: 'Unknown B is Copper(I) Bromide (CuBr). Its blue-green 510–550 nm emission matches CuCl₂ because the copper cation produces the flame color regardless of halide anion.',
  },
];

export const UNKNOWN_IDENTIFICATION_CHOICES: Array<{
  formula: string;
  label: string;
  cation: string;
}> = [
  { formula: 'LiBr', label: 'LiBr — Lithium Bromide (Li⁺)', cation: 'Li⁺' },
  { formula: 'NaBr', label: 'NaBr — Sodium Bromide (Na⁺)', cation: 'Na⁺' },
  { formula: 'KBr', label: 'KBr — Potassium Bromide (K⁺)', cation: 'K⁺' },
  { formula: 'CaBr2', label: 'CaBr₂ — Calcium Bromide (Ca²⁺)', cation: 'Ca²⁺' },
  { formula: 'SrBr2', label: 'SrBr₂ — Strontium Bromide (Sr²⁺)', cation: 'Sr²⁺' },
  { formula: 'BaBr2', label: 'BaBr₂ — Barium Bromide (Ba²⁺)', cation: 'Ba²⁺' },
  { formula: 'CuBr', label: 'CuBr — Copper(I) Bromide (Cu⁺)', cation: 'Cu⁺' },
];

export interface BurnerFlameMetrics {
  flameQuality: 'unlit' | 'safety-yellow' | 'mixed' | 'clear-blue';
  flameLabel: string;
  peakTempC: number;
  heightOptimal: boolean;
  oxygenOptimal: boolean;
  isReadyForTest: boolean;
  heightCm: number;
}

/**
 * Computes physical flame state, temperature, and readiness from gas height (0–100) and oxygen collar (0–100).
 */
export function evaluateBurnerState(
  isLit: boolean,
  flameHeight: number,
  oxygenLevel: number
): BurnerFlameMetrics {
  if (!isLit) {
    return {
      flameQuality: 'unlit',
      flameLabel: 'Burner Unlit',
      peakTempC: 22,
      heightOptimal: false,
      oxygenOptimal: false,
      isReadyForTest: false,
      heightCm: 0,
    };
  }

  const heightCm = Number((2.5 + (flameHeight / 100) * 9.5).toFixed(1));
  const heightOptimal = flameHeight >= 40 && flameHeight <= 88;
  const oxygenOptimal = oxygenLevel >= 68;

  if (oxygenLevel < 35) {
    return {
      flameQuality: 'safety-yellow',
      flameLabel: 'Yellow Safety Flame (Air Collar Closed)',
      peakTempC: Math.round(320 + oxygenLevel * 5),
      heightOptimal,
      oxygenOptimal: false,
      isReadyForTest: false,
      heightCm,
    };
  }

  if (oxygenLevel < 68) {
    return {
      flameQuality: 'mixed',
      flameLabel: 'Mixed Blue-Yellow Flame (Open O₂ Collar More)',
      peakTempC: Math.round(580 + (oxygenLevel - 35) * 14),
      heightOptimal,
      oxygenOptimal: false,
      isReadyForTest: false,
      heightCm,
    };
  }

  return {
    flameQuality: 'clear-blue',
    flameLabel: heightOptimal
      ? 'Clear Roaring Blue Flame (Ready for Flame Test)'
      : flameHeight < 40
        ? 'Clear Blue Flame — Raise Flame Height (40–88%)'
        : 'Clear Blue Flame — Lower Flame Height (40–88%)',
    peakTempC: Math.round(1420 + ((oxygenLevel - 68) / 32) * 140 + (heightOptimal ? 30 : -20)),
    heightOptimal,
    oxygenOptimal: true,
    isReadyForTest: heightOptimal && oxygenOptimal,
    heightCm,
  };
}

export function getZoneTemperature(peakTempC: number, zone: FlameZone): number {
  if (peakTempC <= 30 || zone === 'none') return 22;
  if (zone === 'base') return Math.round(peakTempC * 0.28);
  if (zone === 'outer-tip') return Math.round(peakTempC * 0.64);
  return peakTempC;
}

export function getZoneColorMultiplier(zone: FlameZone): number {
  if (zone === 'inner-cone-tip') return 1.0;
  if (zone === 'outer-tip') return 0.52;
  if (zone === 'base') return 0.22;
  return 0;
}
