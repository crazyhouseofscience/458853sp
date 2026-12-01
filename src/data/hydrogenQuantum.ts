export type AtomicModelId =
  | 'democritus'
  | 'thomson'
  | 'rutherford'
  | 'bohr'
  | 'debroglie'
  | 'quantum';

export type IncidentLightMode =
  | 'uv'
  | 'visible'
  | 'white'
  | 'ir'
  | 'ionizing'
  | 'monochromatic'
  | 'electric'
  | 'thermal';

export interface EnergySourceOption {
  id: IncidentLightMode;
  label: string;
  shortLabel: string;
  category: 'light' | 'other';
  unitHint: string;
  studentHint: string;
}

export const ENERGY_SOURCE_OPTIONS: EnergySourceOption[] = [
  {
    id: 'uv',
    label: 'UV Photons',
    shortLabel: 'UV',
    category: 'light',
    unitHint: '95–122 nm · 10.2–13.1 eV',
    studentHint:
      'UV photons carry enough energy (≥10.20 eV) to excite n=1 ground-state Hydrogen electrons up to n=2–5.',
  },
  {
    id: 'visible',
    label: 'Visible Light',
    shortLabel: 'Visible',
    category: 'light',
    unitHint: '434–656 nm · 1.9–2.9 eV',
    studentHint:
      'Visible photons (1.8–3.1 eV) cannot cross the 10.20 eV gap from n=1—try Start n=2 to absorb Balmer lines!',
  },
  {
    id: 'white',
    label: 'White (UV+Vis)',
    shortLabel: 'White (UV+Vis)',
    category: 'light',
    unitHint: 'Broadband UV + Visible',
    studentHint:
      'Broadband lamp (like PhET White): UV photons excite n=1 while visible photons pass through n=1 or excite n=2.',
  },
  {
    id: 'ir',
    label: 'Infrared (IR)',
    shortLabel: 'IR',
    category: 'light',
    unitHint: '1094–1876 nm · 0.66–1.13 eV',
    studentHint:
      'Low-energy IR heat photons pass straight through n=1 and n=2; switch Start to n=3 to excite Paschen IR lines.',
  },
  {
    id: 'ionizing',
    label: 'Ionizing EUV / X-Ray',
    shortLabel: 'Ionizing',
    category: 'light',
    unitHint: '62–88 nm · 14.1–20.0 eV',
    studentHint:
      'Photons above 13.60 eV exceed Hydrogen’s binding energy, knocking the electron free to form H⁺ + e⁻.',
  },
  {
    id: 'monochromatic',
    label: 'Custom Photon (λ)',
    shortLabel: 'Custom λ',
    category: 'light',
    unitHint: 'Tunable 60–1950 nm',
    studentHint:
      'Photons are all-or-nothing: if hc/λ misses every allowed ΔE gap, the photon passes right through unabsorbed.',
  },
  {
    id: 'electric',
    label: 'Electrical Discharge (e⁻)',
    shortLabel: 'Electric e⁻',
    category: 'other',
    unitHint: '10.8–13.3 eV electron beam',
    studentHint:
      'In a gas discharge tube, colliding electrons transfer exact ΔE and keep the leftover kinetic energy—exciting n=2–5!',
  },
  {
    id: 'thermal',
    label: 'Thermal Energy (Heat)',
    shortLabel: 'Heat',
    category: 'other',
    unitHint: '300 K (0.04 eV) vs 28,000 K (~12.8 eV)',
    studentHint:
      'Cold gas (300 K) lacks 10.20 eV collisions so it never glows; stellar/arc plasma (28,000 K) excites emission lines.',
  },
];

export interface HydrogenEnergyLevel {
  n: number;
  energyEv: number;
  orbitalLabel: string;
  radiusNorm: number; // Visual normalized orbital radius
}

export interface HydrogenTransition {
  lowerN: number;
  upperN: number;
  deltaEv: number;
  wavelengthNm: number;
  frequencyThz: number;
  series: 'Lyman' | 'Balmer' | 'Paschen' | 'Brackett';
  band: 'UV' | 'Visible' | 'IR';
  label: string;
}

export interface AtomicModelSpec {
  id: AtomicModelId;
  name: string;
  year: string;
  shortTitle: string;
  summary: string;
  lightResponse: string;
  spectralPrediction: string;
  supportsQuantizedJumps: boolean;
}

// Reduced-mass Rydberg energy for Hydrogen-1: R_H * hc = 13.59829 eV (matches R_H = 0.010967758 nm^-1)
export const RYDBERG_EV = 13.59829;
export const HC_EV_NM = 1239.84193;
export const C_NM_THZ = 299792.458;

export const HYDROGEN_LEVELS: HydrogenEnergyLevel[] = [
  { n: 1, energyEv: -RYDBERG_EV, orbitalLabel: '1s (Ground)', radiusNorm: 0.22 },
  { n: 2, energyEv: -RYDBERG_EV / 4, orbitalLabel: '2s / 2p', radiusNorm: 0.4 },
  { n: 3, energyEv: -RYDBERG_EV / 9, orbitalLabel: '3s / 3p / 3d', radiusNorm: 0.58 },
  { n: 4, energyEv: -RYDBERG_EV / 16, orbitalLabel: '4s–4f', radiusNorm: 0.76 },
  { n: 5, energyEv: -RYDBERG_EV / 25, orbitalLabel: '5s–5g', radiusNorm: 0.94 },
];

export function hydrogenLevelEnergy(n: number): number {
  return -RYDBERG_EV / (n * n);
}

export function computeHydrogenTransition(lowerN: number, upperN: number): HydrogenTransition {
  const deltaEv = hydrogenLevelEnergy(upperN) - hydrogenLevelEnergy(lowerN);
  const wavelengthNm = HC_EV_NM / deltaEv;
  const frequencyThz = C_NM_THZ / wavelengthNm;

  const series: HydrogenTransition['series'] =
    lowerN === 1
      ? 'Lyman'
      : lowerN === 2
        ? 'Balmer'
        : lowerN === 3
          ? 'Paschen'
          : 'Brackett';

  const band: HydrogenTransition['band'] =
    wavelengthNm < 380 ? 'UV' : wavelengthNm <= 780 ? 'Visible' : 'IR';

  const greek = ['α', 'β', 'γ', 'δ'][upperN - lowerN - 1] ?? '';
  const seriesPrefix =
    series === 'Lyman' ? 'Ly' : series === 'Balmer' ? 'H' : series === 'Paschen' ? 'Pa' : 'Br';

  return {
    lowerN,
    upperN,
    deltaEv,
    wavelengthNm,
    frequencyThz,
    series,
    band,
    label: greek ? `${seriesPrefix}${greek} (n=${lowerN}↔${upperN})` : `n=${lowerN}↔${upperN}`,
  };
}

export const ALL_HYDROGEN_TRANSITIONS: HydrogenTransition[] = (() => {
  const list: HydrogenTransition[] = [];
  for (let lower = 1; lower <= 4; lower++) {
    for (let upper = lower + 1; upper <= 5; upper++) {
      list.push(computeHydrogenTransition(lower, upper));
    }
  }
  return list;
})();

export interface MonochromaticPreset {
  wavelengthNm: number;
  label: string;
  hint: string;
}

export const MONOCHROMATIC_PRESETS: MonochromaticPreset[] = [
  { wavelengthNm: 1875.62, label: '1876 nm Paα', hint: 'IR · 0.66 eV (n=3→4)' },
  { wavelengthNm: 1282.17, label: '1282 nm Paβ', hint: 'IR · 0.97 eV (n=3→5)' },
  { wavelengthNm: 656.47, label: '656.5 nm Hα', hint: 'Red · 1.89 eV (n=2→3)' },
  { wavelengthNm: 486.27, label: '486.3 nm Hβ', hint: 'Cyan · 2.55 eV (n=2→4)' },
  { wavelengthNm: 434.17, label: '434.2 nm Hγ', hint: 'Violet · 2.86 eV (n=2→5)' },
  { wavelengthNm: 140.0, label: '140 nm Off', hint: 'UV · 8.86 eV (No gap match)' },
  { wavelengthNm: 121.57, label: '121.6 nm Lyα', hint: 'UV · 10.20 eV (n=1→2)' },
  { wavelengthNm: 110.0, label: '110 nm Off', hint: 'UV · 11.27 eV (Between n=2,3)' },
  { wavelengthNm: 102.57, label: '102.6 nm Lyβ', hint: 'UV · 12.09 eV (n=1→3)' },
  { wavelengthNm: 97.25, label: '97.3 nm Lyγ', hint: 'UV · 12.75 eV (n=1→4)' },
  { wavelengthNm: 88.0, label: '88 nm Ionize', hint: 'UV · 14.09 eV (Ejects e⁻)' },
];

export const ATOMIC_MODELS: AtomicModelSpec[] = [
  {
    id: 'democritus',
    name: 'Democritus (400 BCE)',
    shortTitle: 'Democritus',
    year: 'c. 400 BCE',
    summary: 'Indivisible solid sphere ("atomos") with no internal parts, electrons, or nucleus.',
    lightResponse:
      'Photons bounce off elastically; with no subatomic charges, no absorption or excitation can occur.',
    spectralPrediction: 'Cannot explain atomic spectra (predicts zero emission or absorption lines).',
    supportsQuantizedJumps: false,
  },
  {
    id: 'thomson',
    name: 'J.J. Thomson (1904)',
    shortTitle: 'Thomson',
    year: '1904',
    summary:
      'Negative (−) electrons embedded inside a sphere assumed to carry uniform positive charge ("Plum Pudding").',
    lightResponse:
      'Incoming electromagnetic waves shake the embedded negative electrons smoothly inside the positive background space.',
    spectralPrediction: 'Predicts a single classical or continuous smear, failing to match Balmer lines.',
    supportsQuantizedJumps: false,
  },
  {
    id: 'rutherford',
    name: 'E. Rutherford (1911)',
    shortTitle: 'Rutherford',
    year: '1911',
    summary: 'Tiny, dense positively charged nucleus surrounded by an unconstrained orbiting electron.',
    lightResponse:
      'Classical electrodynamics implies an accelerating orbiting electron should radiate continuously and spiral inward.',
    spectralPrediction: 'Predicts atomic collapse (~10⁻¹¹ s) and a continuous rainbow smear, not discrete lines.',
    supportsQuantizedJumps: false,
  },
  {
    id: 'bohr',
    name: 'Niels Bohr (1913)',
    shortTitle: 'Bohr',
    year: '1913',
    summary: 'Electrons occupy fixed quantized circular orbits (n = 1, 2, 3...) without radiating inside an orbit.',
    lightResponse:
      'Absorbs a photon ONLY when hν exactly equals ΔE = E_f − E_i, jumping cleanly and emitting quantized light on return.',
    spectralPrediction: 'Accurately derives Hydrogen Lyman, Balmer, and Paschen spectral wavelengths.',
    supportsQuantizedJumps: true,
  },
  {
    id: 'debroglie',
    name: 'Louis de Broglie (1924)',
    shortTitle: 'de Broglie',
    year: '1924',
    summary: 'Electrons behave as standing matter waves confined to orbits fitting integer wavelengths (2πr = nλ).',
    lightResponse:
      'Only photon energies matching constructive standing-wave states (n = 1, 2, 3...) are allowed; half-waves self-cancel.',
    spectralPrediction: 'Explains WHY Bohr orbits are quantized via constructive electron wave interference.',
    supportsQuantizedJumps: true,
  },
  {
    id: 'quantum',
    name: 'Quantum / Schrödinger (1926)',
    shortTitle: 'Quantum',
    year: '1926',
    summary: 'Electrons exist as 3D wavefunction probability clouds (ψₙ,ₗ,ₘ: 1s, 2p, 3d...) rather than fixed paths.',
    lightResponse:
      'Quantized photons excite transitions between orbitals (obeying Δl = ±1 dipole selection rules, e.g. 1s → 2p).',
    spectralPrediction: 'Exact quantum mechanics explaining Hydrogen spectra, intensities, and multi-electron atoms.',
    supportsQuantizedJumps: true,
  },
];

export function matchHydrogenAbsorption(
  initialN: number,
  photonEnergyEv: number
):
  | { type: 'absorb'; targetN: number; transition: HydrogenTransition }
  | { type: 'ionize' }
  | { type: 'miss'; nearestGapEv: number; nearestTargetN: number } {
  const ionizationThresholdEv = Math.abs(hydrogenLevelEnergy(initialN));
  if (photonEnergyEv >= ionizationThresholdEv - 0.02) {
    return { type: 'ionize' };
  }

  let bestTransition: HydrogenTransition | null = null;
  let bestDiff = Infinity;

  for (let upperN = initialN + 1; upperN <= 5; upperN++) {
    const t = computeHydrogenTransition(initialN, upperN);
    const diff = Math.abs(t.deltaEv - photonEnergyEv);
    if (diff < bestDiff) {
      bestDiff = diff;
      bestTransition = t;
    }
  }

  // Tolerance of 0.12 eV allows smooth slider resonance snapping
  if (bestTransition && bestDiff <= 0.12) {
    return {
      type: 'absorb',
      targetN: bestTransition.upperN,
      transition: bestTransition,
    };
  }

  return {
    type: 'miss',
    nearestGapEv: bestTransition ? bestTransition.deltaEv : ionizationThresholdEv,
    nearestTargetN: bestTransition ? bestTransition.upperN : initialN + 1,
  };
}

/**
 * Colliding particles (electrical discharge electrons or thermal atoms) do NOT require
 * an exact resonance match: any kinetic energy K >= ΔE transfers ΔE and carries away
 * leftover energy (K - ΔE).
 */
export function matchHydrogenCollision(
  initialN: number,
  kineticEnergyEv: number
):
  | { type: 'excite'; targetN: number; transition: HydrogenTransition; leftoverEv: number }
  | { type: 'ionize'; leftoverEv: number }
  | { type: 'elastic'; minRequiredEv: number } {
  const ionizationThresholdEv = Math.abs(hydrogenLevelEnergy(initialN));
  if (kineticEnergyEv >= ionizationThresholdEv) {
    return {
      type: 'ionize',
      leftoverEv: Math.max(0, kineticEnergyEv - ionizationThresholdEv),
    };
  }

  let bestTransition: HydrogenTransition | null = null;
  for (let upperN = 5; upperN >= initialN + 1; upperN--) {
    const t = computeHydrogenTransition(initialN, upperN);
    if (kineticEnergyEv >= t.deltaEv - 0.01) {
      bestTransition = t;
      break;
    }
  }

  if (bestTransition) {
    return {
      type: 'excite',
      targetN: bestTransition.upperN,
      transition: bestTransition,
      leftoverEv: Math.max(0, kineticEnergyEv - bestTransition.deltaEv),
    };
  }

  const minJump = computeHydrogenTransition(initialN, initialN + 1);
  return {
    type: 'elastic',
    minRequiredEv: minJump.deltaEv,
  };
}

/**
 * Returns quantized relaxation path from excited state `upperN` down to `stopN`
 */
export function buildRelaxationSteps(
  upperN: number,
  stopN: number,
  mode: 'cascade' | 'direct'
): HydrogenTransition[] {
  if (upperN <= stopN) return [];
  if (mode === 'direct') {
    return [computeHydrogenTransition(stopN, upperN)];
  }
  // Prefer visible Balmer pass through n=2 when relaxing from n>=3 down to n=1
  const steps: HydrogenTransition[] = [];
  if (stopN === 1 && upperN >= 3) {
    steps.push(computeHydrogenTransition(2, upperN));
    steps.push(computeHydrogenTransition(1, 2));
    return steps;
  }
  let curr = upperN;
  while (curr > stopN) {
    steps.push(computeHydrogenTransition(curr - 1, curr));
    curr -= 1;
  }
  return steps;
}

export function photonDisplayColor(nm: number): string {
  if (nm < 380) return '#A855F7'; // UV indicator violet (always paired with "UV" text badge)
  if (nm > 780) return '#F43F5E'; // IR indicator
  if (nm >= 380 && nm < 440) return '#8B5CF6';
  if (nm >= 440 && nm < 490) return '#0EA5E9';
  if (nm >= 490 && nm < 520) return '#10B981';
  if (nm >= 520 && nm < 580) return '#84CC16';
  if (nm >= 580 && nm < 620) return '#F59E0B';
  return '#EF4444';
}
