import { ChemicalElement, OrbitalBlock } from '../types/chemistry';

export type QuantumOrbitalId =
  | '1s'
  | '2s'
  | '2pz'
  | '2px'
  | '3s'
  | '3pz'
  | '3dz2'
  | '3dxz'
  | '4fz3';

export interface QuantumOrbitalSpec {
  id: QuantumOrbitalId;
  label: string;
  n: number;
  l: number;
  ml: number;
  subshell: OrbitalBlock;
  shapeName: string;
  radialNodes: number;
  angularNodes: number;
  totalNodes: number;
  rMaxBohr: number;
  simpleTitle: string;
  studentSummary: string;
  whereFound: string;
  description: string;
  wavefunctionFormula: string;
  evaluateWave: (xBohr: number, zBohr: number) => number;
}

/**
 * Real normalized (up to constant scale) Hydrogen-like wavefunction slices in the x-z plane
 * so probability density |Ψ(x, z)|^2 and sign (+/- phase) reflect genuine radial & angular nodes.
 */
export const QUANTUM_ORBITALS: QuantumOrbitalSpec[] = [
  {
    id: '1s',
    label: '1s',
    n: 1,
    l: 0,
    ml: 0,
    subshell: 's',
    shapeName: 'Spherical Ground State',
    radialNodes: 0,
    angularNodes: 0,
    totalNodes: 0,
    rMaxBohr: 5.2,
    simpleTitle: '1s — Smallest Spherical Cloud',
    studentSummary:
      'A fuzzy ball-shaped zone right around the nucleus. Holds up to 2 electrons and forms the innermost core of every atom.',
    whereFound: 'Hydrogen (H), Helium (He), and the core of all larger atoms',
    description:
      'Densest at the nucleus, fading smoothly outward in every direction. Most probable radius (4πr²|Ψ|²) peaks at 1 Bohr radius (0.529 Å).',
    wavefunctionFormula: 'Ψ₁₀₀ ∝ e^(−r / a₀)',
    evaluateWave: (x, z) => {
      const r = Math.hypot(x, z);
      return Math.exp(-r);
    },
  },
  {
    id: '2s',
    label: '2s',
    n: 2,
    l: 0,
    ml: 0,
    subshell: 's',
    shapeName: 'Concentric Sphere (1 Radial Node)',
    radialNodes: 1,
    angularNodes: 0,
    totalNodes: 1,
    rMaxBohr: 9.5,
    simpleTitle: '2s — Larger Outer Sphere',
    studentSummary:
      'A bigger ball-shaped cloud layered around the 1s sphere, with a quiet gap ring separating the inner and outer layers.',
    whereFound: 'Lithium (Li), Beryllium (Be), and Period 2+ atoms',
    description:
      'An inner spherical core surrounded by a spherical nodal shell at r = 2a₀ (where Ψ = 0) and a larger outer shell of opposite wave phase.',
    wavefunctionFormula: 'Ψ₂₀₀ ∝ (2 − r/a₀) e^(−r / 2a₀)',
    evaluateWave: (x, z) => {
      const r = Math.hypot(x, z);
      return 0.55 * (2 - r) * Math.exp(-r / 2);
    },
  },
  {
    id: '2pz',
    label: '2p_z',
    n: 2,
    l: 1,
    ml: 0,
    subshell: 'p',
    shapeName: 'Vertical Dumbbell (z-axis)',
    radialNodes: 0,
    angularNodes: 1,
    totalNodes: 1,
    rMaxBohr: 9.5,
    simpleTitle: '2p — Up-Down Dumbbell',
    studentSummary:
      'Two tear-shaped lobes pointing up and down from the nucleus. Electrons spend time in both lobes without crossing through the center.',
    whereFound: 'Boron (B) through Neon (Ne), like Carbon & Oxygen',
    description:
      'Two opposite-phase lobes aligned vertically along the z-axis, separated by a horizontal nodal plane (xy-plane) through the nucleus.',
    wavefunctionFormula: 'Ψ₂₁₀ ∝ r cos(θ) e^(−r / 2a₀)',
    evaluateWave: (x, z) => {
      const r = Math.hypot(x, z);
      return 0.65 * z * Math.exp(-r / 2);
    },
  },
  {
    id: '2px',
    label: '2p_x',
    n: 2,
    l: 1,
    ml: 1,
    subshell: 'p',
    shapeName: 'Horizontal Dumbbell (x-axis)',
    radialNodes: 0,
    angularNodes: 1,
    totalNodes: 1,
    rMaxBohr: 9.5,
    simpleTitle: '2p — Side-to-Side Dumbbell',
    studentSummary:
      'Same dumbbell shape and energy as the vertical 2p cloud, just pointing left-and-right so 3 p-orbitals stay perpendicular in 3D space.',
    whereFound: 'Nonmetals and metalloids in Groups 13–18',
    description:
      'Identical in energy to 2p_z and 2p_y, rotated horizontally along the x-axis with a vertical nodal plane at x = 0.',
    wavefunctionFormula: 'Ψ₂₁ₓ ∝ r sin(θ)cos(φ) e^(−r / 2a₀)',
    evaluateWave: (x, z) => {
      const r = Math.hypot(x, z);
      return 0.65 * x * Math.exp(-r / 2);
    },
  },
  {
    id: '3s',
    label: '3s',
    n: 3,
    l: 0,
    ml: 0,
    subshell: 's',
    shapeName: 'Nested 3-Shell Sphere (2 Radial Nodes)',
    radialNodes: 2,
    angularNodes: 0,
    totalNodes: 2,
    rMaxBohr: 15.0,
    simpleTitle: '3s — 3rd-Level Outer Sphere',
    studentSummary:
      'An even larger spherical cloud wrapping around the 1s and 2s spheres—valence electrons here sit farther from the nucleus.',
    whereFound: 'Sodium (Na), Magnesium (Mg), and Period 3+ atoms',
    description:
      'Three concentric probability rings separated by two spherical radial nodes where probability drops strictly to zero.',
    wavefunctionFormula: 'Ψ₃₀₀ ∝ (27 − 18σ + 2σ²) e^(−σ/3)',
    evaluateWave: (x, z) => {
      const r = Math.hypot(x, z);
      const s = r;
      return 0.045 * (27 - 18 * s + 2 * s * s) * Math.exp(-r / 3);
    },
  },
  {
    id: '3pz',
    label: '3p_z',
    n: 3,
    l: 1,
    ml: 0,
    subshell: 'p',
    shapeName: 'Banded Dumbbell (1 Radial + 1 Angular Node)',
    radialNodes: 1,
    angularNodes: 1,
    totalNodes: 2,
    rMaxBohr: 15.5,
    simpleTitle: '3p — Layered Outer Dumbbell',
    studentSummary:
      'A larger dumbbell cloud outside the 2p shell, split into inner and outer lobe bands.',
    whereFound: 'Aluminum (Al) through Argon (Ar)',
    description:
      'Has both a central nodal plane through the nucleus AND a spherical radial node splitting each lobe into an inner and outer cap.',
    wavefunctionFormula: 'Ψ₃₁₀ ∝ (6 − r/a₀) z e^(−r / 3a₀)',
    evaluateWave: (x, z) => {
      const r = Math.hypot(x, z);
      return 0.08 * (6 - r) * z * Math.exp(-r / 3);
    },
  },
  {
    id: '3dz2',
    label: '3d_{z²}',
    n: 3,
    l: 2,
    ml: 0,
    subshell: 'd',
    shapeName: 'Axial Dumbbell + Equatorial Donut',
    radialNodes: 0,
    angularNodes: 2,
    totalNodes: 2,
    rMaxBohr: 15.5,
    simpleTitle: '3d — Dumbbell + Center Ring',
    studentSummary:
      'One of the five 3d orbitals found in transition metals: two tall lobes plus a glowing ring around the waist.',
    whereFound: 'Transition metals like Iron (Fe), Copper (Cu), and Zinc (Zn)',
    description:
      'Two main lobes along the z-axis encircled by an opposite-phase torus (donut) ring in the xy-plane, separated by two conical nodal surfaces.',
    wavefunctionFormula: 'Ψ₃₂₀ ∝ (3z² − r²) e^(−r / 3a₀)',
    evaluateWave: (x, z) => {
      const r = Math.hypot(x, z);
      return 0.045 * (3 * z * z - r * r) * Math.exp(-r / 3);
    },
  },
  {
    id: '3dxz',
    label: '3d_{xz}',
    n: 3,
    l: 2,
    ml: 1,
    subshell: 'd',
    shapeName: '4-Leaf Clover (xz-plane)',
    radialNodes: 0,
    angularNodes: 2,
    totalNodes: 2,
    rMaxBohr: 15.5,
    simpleTitle: '3d — 4-Leaf Clover Cloud',
    studentSummary:
      'A 4-petal cloverleaf cloud around the nucleus. Four of the five d-orbitals share this classic clover shape.',
    whereFound: 'Transition metals (d-block, Groups 3–12)',
    description:
      'Four alternating-phase lobes nestled at 45° between the x and z axes, separated by two perpendicular nodal planes (x=0 and z=0).',
    wavefunctionFormula: 'Ψ₃₂ₓ₂ ∝ x·z e^(−r / 3a₀)',
    evaluateWave: (x, z) => {
      const r = Math.hypot(x, z);
      return 0.095 * x * z * Math.exp(-r / 3);
    },
  },
  {
    id: '4fz3',
    label: '4f_{z³}',
    n: 4,
    l: 3,
    ml: 0,
    subshell: 'f',
    shapeName: 'Multi-Ring Polar Octupole (3 Angular Nodes)',
    radialNodes: 0,
    angularNodes: 3,
    totalNodes: 3,
    rMaxBohr: 22.0,
    simpleTitle: '4f — Multi-Lobe Outer Cloud',
    studentSummary:
      'Complex multi-lobed clouds tucked into heavy elements like neodymium magnets and uranium.',
    whereFound: 'Lanthanides & Actinides (bottom two rows of the table)',
    description:
      'Complex 8-region nodal structure characteristic of lanthanide and actinide f-orbitals with three angular nodal surfaces.',
    wavefunctionFormula: 'Ψ₄₃₀ ∝ z(5z² − 3r²) e^(−r / 4a₀)',
    evaluateWave: (x, z) => {
      const r = Math.hypot(x, z);
      return 0.0055 * z * (5 * z * z - 3 * r * r) * Math.exp(-r / 4);
    },
  },
];

export interface CloudDot {
  xPct: number; // 0..100 inside SVG
  yPct: number; // 0..100 inside SVG
  phase: 1 | -1;
  alpha: number;
  size: number;
}

/**
 * Deterministic rejection-sampled probability cloud (|Ψ|²) for crisp instant rendering
 */
export function generateOrbitalCloudDots(
  orbital: QuantumOrbitalSpec,
  count = 540
): CloudDot[] {
  const dots: CloudDot[] = [];
  // Deterministic PRNG (Mulberry32) keyed by orbital n/l/ml so dots never flicker on re-render
  let seed = orbital.n * 997 + orbital.l * 131 + orbital.ml * 37 + 4219;
  const rand = () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Estimate peak |Ψ|^2 on a grid first for rejection sampling
  let maxDensity = 1e-6;
  const bound = orbital.rMaxBohr;
  for (let gx = -24; gx <= 24; gx++) {
    for (let gz = -24; gz <= 24; gz++) {
      const x = (gx / 24) * bound;
      const z = (gz / 24) * bound;
      const w = orbital.evaluateWave(x, z);
      const d = w * w;
      if (d > maxDensity) maxDensity = d;
    }
  }

  let attempts = 0;
  while (dots.length < count && attempts < count * 55) {
    attempts++;
    const x = (rand() * 2 - 1) * bound;
    const z = (rand() * 2 - 1) * bound;
    const w = orbital.evaluateWave(x, z);
    const rel = (w * w) / maxDensity;
    // Slight gamma boost so outer shells of 2s/3s/3p remain clearly visible
    if (rand() < Math.pow(rel, 0.78)) {
      const xPct = 50 + (x / bound) * 45;
      const yPct = 50 - (z / bound) * 45;
      dots.push({
        xPct,
        yPct,
        phase: w >= 0 ? 1 : -1,
        alpha: Math.min(0.95, 0.32 + Math.pow(rel, 0.45) * 0.65),
        size: 1.3 + Math.pow(rel, 0.5) * 1.35,
      });
    }
  }
  return dots;
}

export function mapElementToQuantumOrbitalId(el: ChemicalElement): QuantumOrbitalId {
  if (el.number === 1 || el.number === 2) return '1s';
  if (el.block === 's') return el.period === 2 ? '2s' : '3s';
  if (el.block === 'p') return el.period === 2 ? '2pz' : '3pz';
  if (el.block === 'd') return '3dz2';
  return '4fz3';
}

export interface SubshellGuideInfo {
  block: OrbitalBlock;
  l: number;
  orbitalCount: number;
  maxElectrons: number;
  mlList: string;
  shapeLabel: string;
  tableGroups: string;
  simpleRule: string;
  summary: string;
}

export const SUBSHELL_GUIDE: SubshellGuideInfo[] = [
  {
    block: 's',
    l: 0,
    orbitalCount: 1,
    maxElectrons: 2,
    mlList: 'mₗ = 0',
    shapeLabel: 'Sphere (1 room)',
    tableGroups: 'Groups 1–2 (Alkali & Alkaline Earth + He)',
    simpleRule: 'One spherical cloud per energy level, holding up to 2 electrons.',
    summary:
      'Spherically symmetric probability cloud around the nucleus. Every energy shell (n ≥ 1) starts with one s orbital.',
  },
  {
    block: 'p',
    l: 1,
    orbitalCount: 3,
    maxElectrons: 6,
    mlList: 'mₗ = −1, 0, +1',
    shapeLabel: '3 Dumbbells (X, Y, Z)',
    tableGroups: 'Groups 13–18 (Boron to Noble Gases)',
    simpleRule: 'Three perpendicular dumbbells pointing along X, Y, and Z (2 e⁻ each = 6 total).',
    summary:
      'Begins at n = 2. Three equal-energy perpendicular dumbbells aligned along the x, y, and z axes.',
  },
  {
    block: 'd',
    l: 2,
    orbitalCount: 5,
    maxElectrons: 10,
    mlList: 'mₗ = −2, −1, 0, +1, +2',
    shapeLabel: '5 Clover / Donut Orbitals',
    tableGroups: 'Groups 3–12 (Middle Transition Metals)',
    simpleRule: 'Five 4-leaf clover & ring-shaped clouds holding up to 10 electrons.',
    summary:
      'Begins at n = 3 (transition metals). Five orbitals with two nodal surfaces each, driving rich transition-metal colors and bonding.',
  },
  {
    block: 'f',
    l: 3,
    orbitalCount: 7,
    maxElectrons: 14,
    mlList: 'mₗ = −3 to +3',
    shapeLabel: '7 Multi-Lobe Orbitals',
    tableGroups: 'Bottom 2 Rows (Lanthanides & Actinides)',
    simpleRule: 'Seven complex multi-lobed clouds holding up to 14 electrons.',
    summary:
      'Begins at n = 4 (lanthanides & actinides). Seven complex orbitals with 3 nodal surfaces holding up to 14 electrons.',
  },
];

export interface SubshellBoxOccupancy {
  label: string; // e.g. '2p'
  n: number;
  block: OrbitalBlock;
  orbitalCount: number;
  electrons: number;
  boxes: { up: boolean; down: boolean }[];
}

const AUFBAU_SUBSHELLS: { label: string; n: number; block: OrbitalBlock; orbitalCount: number }[] = [
  { label: '1s', n: 1, block: 's', orbitalCount: 1 },
  { label: '2s', n: 2, block: 's', orbitalCount: 1 },
  { label: '2p', n: 2, block: 'p', orbitalCount: 3 },
  { label: '3s', n: 3, block: 's', orbitalCount: 1 },
  { label: '3p', n: 3, block: 'p', orbitalCount: 3 },
  { label: '4s', n: 4, block: 's', orbitalCount: 1 },
  { label: '3d', n: 3, block: 'd', orbitalCount: 5 },
  { label: '4p', n: 4, block: 'p', orbitalCount: 3 },
  { label: '5s', n: 5, block: 's', orbitalCount: 1 },
  { label: '4d', n: 4, block: 'd', orbitalCount: 5 },
  { label: '5p', n: 5, block: 'p', orbitalCount: 3 },
  { label: '6s', n: 6, block: 's', orbitalCount: 1 },
  { label: '4f', n: 4, block: 'f', orbitalCount: 7 },
  { label: '5d', n: 5, block: 'd', orbitalCount: 5 },
  { label: '6p', n: 6, block: 'p', orbitalCount: 3 },
  { label: '7s', n: 7, block: 's', orbitalCount: 1 },
  { label: '5f', n: 5, block: 'f', orbitalCount: 7 },
  { label: '6d', n: 6, block: 'd', orbitalCount: 5 },
  { label: '7p', n: 7, block: 'p', orbitalCount: 3 },
];

// Real ground-state exceptions (override Aufbau s/d/f counts where known)
const CONFIG_OVERRIDES: Record<number, Record<string, number>> = {
  24: { '4s': 1, '3d': 5 },
  29: { '4s': 1, '3d': 10 },
  41: { '5s': 1, '4d': 4 },
  42: { '5s': 1, '4d': 5 },
  44: { '5s': 1, '4d': 7 },
  45: { '5s': 1, '4d': 8 },
  46: { '5s': 0, '4d': 10 },
  47: { '5s': 1, '4d': 10 },
  57: { '6s': 2, '4f': 0, '5d': 1 },
  58: { '6s': 2, '4f': 1, '5d': 1 },
  64: { '6s': 2, '4f': 7, '5d': 1 },
  78: { '6s': 1, '5d': 9 },
  79: { '6s': 1, '5d': 10 },
  89: { '7s': 2, '5f': 0, '6d': 1 },
  90: { '7s': 2, '5f': 0, '6d': 2 },
  91: { '7s': 2, '5f': 2, '6d': 1 },
  92: { '7s': 2, '5f': 3, '6d': 1 },
  93: { '7s': 2, '5f': 4, '6d': 1 },
  96: { '7s': 2, '5f': 7, '6d': 1 },
};

/**
 * Computes Aufbau + Hund's Rule + Pauli Exclusion orbital box occupancies for any element Z=1..118.
 * Optional partialElectrons allows students to step through building an atom 1 electron at a time.
 */
export function buildElementOrbitalBoxes(
  atomicNumber: number,
  partialElectrons?: number
): SubshellBoxOccupancy[] {
  const targetElectrons =
    partialElectrons !== undefined
      ? Math.max(1, Math.min(atomicNumber, partialElectrons))
      : atomicNumber;

  let remaining = targetElectrons;
  const counts: Record<string, number> = {};

  for (const sub of AUFBAU_SUBSHELLS) {
    if (remaining <= 0) break;
    const cap = sub.orbitalCount * 2;
    const take = Math.min(cap, remaining);
    counts[sub.label] = take;
    remaining -= take;
  }

  // Apply real ground-state exceptions only when showing the complete atom
  const override = targetElectrons === atomicNumber ? CONFIG_OVERRIDES[atomicNumber] : undefined;
  if (override) {
    Object.entries(override).forEach(([k, v]) => {
      counts[k] = v;
    });
  }

  const result: SubshellBoxOccupancy[] = [];
  for (const sub of AUFBAU_SUBSHELLS) {
    const eCount = counts[sub.label] ?? 0;
    if (eCount <= 0 && !override?.[sub.label]) continue;
    if (eCount === 0) continue;

    // Hund's Rule: fill spin-up across all boxes first, then pair spin-down
    const boxes = Array.from({ length: sub.orbitalCount }, (_, idx) => ({
      up: idx < eCount,
      down: idx + sub.orbitalCount < eCount,
    }));

    result.push({
      label: sub.label,
      n: sub.n,
      block: sub.block,
      orbitalCount: sub.orbitalCount,
      electrons: eCount,
      boxes,
    });
  }
  return result;
}

export const HIGH_SCHOOL_ATOM_PRESETS: { number: number; tag: string }[] = [
  { number: 1, tag: '1s¹' },
  { number: 2, tag: '1s²' },
  { number: 6, tag: '2p²' },
  { number: 7, tag: '2p³' },
  { number: 8, tag: '2p⁴' },
  { number: 10, tag: '2p⁶' },
  { number: 11, tag: '3s¹' },
  { number: 26, tag: '3d⁶' },
];

export function summarizeAtomOrbitals(
  el: ChemicalElement,
  subshells: SubshellBoxOccupancy[],
  electronCount: number
): string {
  if (subshells.length === 0) return '';
  const outer = subshells[subshells.length - 1];
  const unpaired = subshells.reduce(
    (sum, s) => sum + s.boxes.filter((b) => b.up && !b.down).length,
    0
  );
  const occupiedOrbitals = subshells.reduce(
    (sum, s) => sum + s.boxes.filter((b) => b.up || b.down).length,
    0
  );
  const shapeWord =
    outer.block === 's'
      ? 'spherical s-cloud'
      : outer.block === 'p'
        ? '3D dumbbell p-orbitals'
        : outer.block === 'd'
          ? '3D cloverleaf d-orbitals'
          : '3D multi-lobed f-orbitals';

  const partialNote =
    electronCount < el.number ? ` (building step ${electronCount} of ${el.number})` : '';

  return `${el.name}${partialNote} places ${electronCount} electron${
    electronCount === 1 ? '' : 's'
  } across ${occupiedOrbitals} 3D orbital${
    occupiedOrbitals === 1 ? '' : 's'
  }. Its outermost ${outer.electrons} electron${
    outer.electrons === 1 ? '' : 's'
  } occupy the ${outer.label} ${shapeWord}${
    unpaired > 0
      ? `, leaving ${unpaired} unpaired electron${unpaired === 1 ? '' : 's'} ready to bond or respond to magnets.`
      : ', with all electrons neatly paired up.'
  }`;
}

