import { ChemicalElement } from '../types/chemistry';

export interface ParsedSublevel {
  label: string;
  n: number;
  subshell: 's' | 'p' | 'd' | 'f';
  electrons: number;
  capacity: number;
  isValence: boolean;
}

export interface CoulombicAtomProfile {
  element: ChemicalElement;
  displaySymbol: string;
  displayName: string;
  protons: number;
  totalElectrons: number;
  netCharge: number;
  shells: number[];
  energyLevels: number;
  valenceElectrons: number;
  coreElectrons: number;
  slaterShielding: number;
  zEff: number;
  simpleZEff: number;
  radiusPm: number;
  relativeForce: number;
  sublevels: ParsedSublevel[];
  sublevelHighlightNote: string;
}

export interface ComparisonAnalysis {
  relationship: 'same-period' | 'same-group' | 'parent-ion' | 'isoelectronic' | 'custom';
  relationshipLabel: string;
  headline: string;
  explanation: string;
  dominantDriver: 'zeff' | 'shells' | 'repulsion' | 'balanced';
  radiusDiffPm: number;
  radiusPctChange: number;
  zDiff: number;
  nDiff: number;
  coreDiff: number;
  zEffDiff: number;
}

const NOBLE_CORE_EXPANSIONS: Record<string, string> = {
  '[He]': '1s²',
  '[Ne]': '1s² 2s² 2p⁶',
  '[Ar]': '1s² 2s² 2p⁶ 3s² 3p⁶',
  '[Kr]': '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶',
  '[Xe]': '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶',
  '[Rn]': '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 4f¹⁴ 5s² 5p⁶ 5d¹⁰ 6s² 6p⁶',
};

const SUPERSCRIPT_MAP: Record<string, string> = {
  '⁰': '0',
  '¹': '1',
  '²': '2',
  '³': '3',
  '⁴': '4',
  '⁵': '5',
  '⁶': '6',
  '⁷': '7',
  '⁸': '8',
  '⁹': '9',
};

const TO_SUPERSCRIPT = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

const SUBSHELL_CAPACITIES: Record<'s' | 'p' | 'd' | 'f', number> = {
  s: 2,
  p: 6,
  d: 10,
  f: 14,
};

const AUFBAU_ORDER: Array<{ n: number; subshell: 's' | 'p' | 'd' | 'f' }> = [
  { n: 1, subshell: 's' },
  { n: 2, subshell: 's' },
  { n: 2, subshell: 'p' },
  { n: 3, subshell: 's' },
  { n: 3, subshell: 'p' },
  { n: 4, subshell: 's' },
  { n: 3, subshell: 'd' },
  { n: 4, subshell: 'p' },
  { n: 5, subshell: 's' },
  { n: 4, subshell: 'd' },
  { n: 5, subshell: 'p' },
  { n: 6, subshell: 's' },
  { n: 4, subshell: 'f' },
  { n: 5, subshell: 'd' },
  { n: 6, subshell: 'p' },
  { n: 7, subshell: 's' },
  { n: 5, subshell: 'f' },
  { n: 6, subshell: 'd' },
  { n: 7, subshell: 'p' },
];

export function formatSuperscriptNumber(num: number): string {
  return String(num)
    .split('')
    .map((ch) => TO_SUPERSCRIPT[Number(ch)] ?? ch)
    .join('');
}

export function formatChargeSuperscript(charge: number): string {
  if (charge === 0) return '';
  const abs = Math.abs(charge);
  const mag = abs === 1 ? '' : formatSuperscriptNumber(abs);
  return `${mag}${charge > 0 ? '⁺' : '⁻'}`;
}

function parseSuperscript(str: string): number {
  const normalized = str
    .split('')
    .map((c) => SUPERSCRIPT_MAP[c] ?? c)
    .join('');
  const parsed = Number.parseInt(normalized, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Expands a neutral element's electron configuration string into structured sublevel entries.
 */
export function parseNeutralSublevels(config: string): ParsedSublevel[] {
  let expanded = config.trim();
  for (const [core, full] of Object.entries(NOBLE_CORE_EXPANSIONS)) {
    if (expanded.startsWith(core)) {
      expanded = expanded.replace(core, full);
      break;
    }
  }

  const tokens = expanded.split(/\s+/).filter(Boolean);
  const raw: ParsedSublevel[] = [];
  for (const token of tokens) {
    const match = token.match(/^(\d)([spdf])(.+)$/);
    if (!match) continue;
    const n = Number(match[1]);
    const subshell = match[2] as 's' | 'p' | 'd' | 'f';
    const electrons = parseSuperscript(match[3]);
    if (electrons > 0) {
      raw.push({
        label: `${n}${subshell}${formatSuperscriptNumber(electrons)}`,
        n,
        subshell,
        electrons,
        capacity: SUBSHELL_CAPACITIES[subshell],
        isValence: false,
      });
    }
  }

  const maxN = raw.reduce((acc, s) => Math.max(acc, s.n), 1);
  return raw.map((s) => ({ ...s, isValence: s.n === maxN }));
}

/**
 * Adjusts sublevels cleanly when forming cations (removes highest-n electrons first)
 * or anions (fills lowest available Aufbau sublevel).
 */
function adjustSublevelsForIon(
  neutralSublevels: ParsedSublevel[],
  electronDelta: number
): ParsedSublevel[] {
  const list = neutralSublevels.map((s) => ({ ...s }));

  if (electronDelta < 0) {
    let toRemove = Math.abs(electronDelta);
    // Remove from highest n first, then highest angular momentum (f -> d -> p -> s)
    const subRank: Record<'s' | 'p' | 'd' | 'f', number> = { s: 0, p: 1, d: 2, f: 3 };
    while (toRemove > 0) {
      const candidates = list
        .filter((s) => s.electrons > 0)
        .sort((a, b) => b.n - a.n || subRank[b.subshell] - subRank[a.subshell]);
      if (candidates.length === 0) break;
      const top = candidates[0];
      const take = Math.min(top.electrons, toRemove);
      top.electrons -= take;
      toRemove -= take;
    }
  } else if (electronDelta > 0) {
    let toAdd = electronDelta;
    for (const slot of AUFBAU_ORDER) {
      if (toAdd <= 0) break;
      let existing = list.find((s) => s.n === slot.n && s.subshell === slot.subshell);
      const cap = SUBSHELL_CAPACITIES[slot.subshell];
      if (!existing) {
        existing = {
          label: '',
          n: slot.n,
          subshell: slot.subshell,
          electrons: 0,
          capacity: cap,
          isValence: false,
        };
        list.push(existing);
      }
      const room = cap - existing.electrons;
      if (room > 0) {
        const put = Math.min(room, toAdd);
        existing.electrons += put;
        toAdd -= put;
      }
    }
  }

  const filtered = list.filter((s) => s.electrons > 0);
  if (filtered.length === 0) {
    return [
      {
        label: '1s¹',
        n: 1,
        subshell: 's',
        electrons: 1,
        capacity: 2,
        isValence: true,
      },
    ];
  }

  const maxN = filtered.reduce((acc, s) => Math.max(acc, s.n), 1);
  return filtered.map((s) => ({
    ...s,
    label: `${s.n}${s.subshell}${formatSuperscriptNumber(s.electrons)}`,
    isValence: s.n === maxN,
  }));
}

/**
 * Computes shell occupancy array [n=1, n=2, ...] from structured sublevels.
 */
function shellsFromSublevels(sublevels: ParsedSublevel[]): number[] {
  const maxN = sublevels.reduce((acc, s) => Math.max(acc, s.n), 1);
  const shells = Array.from({ length: maxN }, () => 0);
  for (const s of sublevels) {
    if (s.n >= 1 && s.n <= maxN) {
      shells[s.n - 1] += s.electrons;
    }
  }
  while (shells.length > 1 && shells[shells.length - 1] === 0) {
    shells.pop();
  }
  return shells;
}

/**
 * Computes Slater's Rules shielding constant S for the outermost valence electron (ns/np).
 * - Same (ns, np) shell: 0.35 each (0.30 for 1s)
 * - (n - 1) shell: 0.85 each
 * - (n - 2) or deeper shells: 1.00 each
 */
export function computeSlaterShielding(sublevels: ParsedSublevel[]): number {
  const maxN = sublevels.reduce((acc, s) => Math.max(acc, s.n), 1);
  if (maxN === 1) {
    const e1 = sublevels.find((s) => s.n === 1)?.electrons ?? 1;
    return Math.max(0, e1 - 1) * 0.3;
  }

  let sameGroupElectrons = 0;
  let nMinus1Electrons = 0;
  let deeperElectrons = 0;

  for (const s of sublevels) {
    if (s.n === maxN && (s.subshell === 's' || s.subshell === 'p')) {
      sameGroupElectrons += s.electrons;
    } else if (s.n === maxN - 1) {
      nMinus1Electrons += s.electrons;
    } else if (s.n <= maxN - 2) {
      deeperElectrons += s.electrons;
    }
  }

  const otherSame = Math.max(0, sameGroupElectrons - 1);
  return otherSame * 0.35 + nMinus1Electrons * 0.85 + deeperElectrons * 1.0;
}

function buildSublevelNote(
  element: ChemicalElement,
  sublevels: ParsedSublevel[],
  netCharge: number
): string {
  const maxN = sublevels.reduce((acc, s) => Math.max(acc, s.n), 1);
  const valenceSubs = sublevels.filter((s) => s.n === maxN);
  const lastSub = sublevels[sublevels.length - 1];

  if (netCharge > 0) {
    if (maxN < element.period) {
      return `Lost all n = ${element.period} valence e⁻ — outer shell vanished (now n = ${maxN}).`;
    }
    return `Removed ${netCharge} e⁻ from n = ${maxN}; less same-shell repulsion pulls shell tighter.`;
  }
  if (netCharge < 0) {
    if (maxN > element.period) {
      return `Added e⁻ opened new n = ${maxN} energy level, sharply expanding radius.`;
    }
    return `Added ${Math.abs(netCharge)} e⁻ to ${lastSub.n}${lastSub.subshell} — increased repulsion expands radius.`;
  }

  if (element.block === 'd') {
    return `Filling inner ${maxN - 1}d sublevel while outer ${maxN}s shell stays constant (gentle contraction).`;
  }
  if (element.block === 'f') {
    return `Filling inner ${maxN - 2}f sublevel (poor f-shielding causes lanthanide/actinide contraction).`;
  }
  const topValence = valenceSubs[valenceSubs.length - 1];
  if (!topValence) return `Valence shell n = ${maxN}.`;
  return `Filling ${topValence.n}${topValence.subshell} sublevel (${topValence.electrons}/${topValence.capacity} e⁻) in shell n = ${maxN}.`;
}

/**
 * Builds the complete Coulombic & structural profile for any neutral element or ion.
 */
export function computeCoulombicProfile(
  element: ChemicalElement,
  electronDelta = 0
): CoulombicAtomProfile {
  const clampedDelta = Math.max(-(element.number - 1), Math.min(4, electronDelta));
  const neutralSublevels = parseNeutralSublevels(element.electronConfig);
  const sublevels =
    clampedDelta === 0
      ? neutralSublevels
      : adjustSublevelsForIon(neutralSublevels, clampedDelta);

  const shells = clampedDelta === 0 ? [...element.shells] : shellsFromSublevels(sublevels);
  const protons = element.number;
  const totalElectrons = shells.reduce((a, b) => a + b, 0);
  const netCharge = protons - totalElectrons;
  const energyLevels = shells.length;
  const valenceElectrons = shells[shells.length - 1] ?? 0;
  const coreElectrons = Math.max(0, totalElectrons - valenceElectrons);

  const slaterShielding = computeSlaterShielding(sublevels);
  const zEff = Math.max(0.5, protons - slaterShielding);
  const simpleZEff = Math.max(1, protons - coreElectrons);

  // Empirical radius for neutral atoms; physically calibrated scaling for ions
  const baseNeutralRadius = element.atomicRadius ?? 120;
  let radiusPm = baseNeutralRadius;
  if (netCharge !== 0) {
    const shellDropped = energyLevels < element.period;
    const shellAdded = energyLevels > element.period;
    if (netCharge > 0) {
      if (shellDropped) {
        // Losing entire outer shell drops radius sharply (~42–55%)
        radiusPm = Math.round(baseNeutralRadius * Math.max(0.36, 0.56 - (netCharge - 1) * 0.08));
      } else {
        radiusPm = Math.round(baseNeutralRadius * Math.max(0.58, 1 - netCharge * 0.14));
      }
    } else {
      const gained = Math.abs(netCharge);
      if (shellAdded) {
        radiusPm = Math.round(baseNeutralRadius * (1.65 + (gained - 1) * 0.16));
      } else {
        radiusPm = Math.round(baseNeutralRadius * Math.min(2.3, 1 + gained * 0.34));
      }
    }
    radiusPm = Math.max(26, Math.min(340, radiusPm));
  }

  // Relative Coulombic attraction index: F ∝ Z_eff / (r / 100)^2
  const rScaled = Math.max(0.3, radiusPm / 100);
  const relativeForce = Number((zEff / (rScaled * rScaled)).toFixed(2));

  const chargeSup = formatChargeSuperscript(netCharge);
  const displaySymbol = `${element.symbol}${chargeSup}`;
  const displayName =
    netCharge === 0
      ? element.name
      : `${element.name} ${netCharge > 0 ? 'Cation' : 'Anion'} (${displaySymbol})`;

  return {
    element,
    displaySymbol,
    displayName,
    protons,
    totalElectrons,
    netCharge,
    shells,
    energyLevels,
    valenceElectrons,
    coreElectrons,
    slaterShielding: Number(slaterShielding.toFixed(2)),
    zEff: Number(zEff.toFixed(2)),
    simpleZEff,
    radiusPm,
    relativeForce,
    sublevels,
    sublevelHighlightNote: buildSublevelNote(element, sublevels, netCharge),
  };
}

/**
 * Generates an accurate, clear conceptual verdict comparing Atom A and Atom B.
 */
export function buildComparisonAnalysis(
  a: CoulombicAtomProfile,
  b: CoulombicAtomProfile
): ComparisonAnalysis {
  const zDiff = b.protons - a.protons;
  const nDiff = b.energyLevels - a.energyLevels;
  const coreDiff = b.coreElectrons - a.coreElectrons;
  const zEffDiff = Number((b.zEff - a.zEff).toFixed(2));
  const radiusDiffPm = b.radiusPm - a.radiusPm;
  const radiusPctChange =
    a.radiusPm > 0 ? Math.round((radiusDiffPm / a.radiusPm) * 100) : 0;

  // Parent vs Ion comparison
  if (a.protons === b.protons && a.netCharge !== b.netCharge) {
    if (b.netCharge > a.netCharge) {
      const dropped = b.energyLevels < a.energyLevels;
      return {
        relationship: 'parent-ion',
        relationshipLabel: 'Parent Atom vs Cation',
        headline: dropped
          ? `${b.displaySymbol} is ${Math.abs(radiusPctChange)}% smaller because its outer shell vanished`
          : `${b.displaySymbol} contracts ${Math.abs(radiusPctChange)}% with fewer electrons`,
        explanation: dropped
          ? `Both have +${a.protons} protons, but removing valence electrons empties the n = ${a.energyLevels} shell completely. Remaining electrons sit closer at n = ${b.energyLevels} with stronger Coulombic pull (${b.relativeForce} vs ${a.relativeForce}).`
          : `Both have +${a.protons} protons in n = ${b.energyLevels}, but fewer electrons mean less electron-electron repulsion and higher effective pull (Z_eff ${b.zEff.toFixed(2)} vs ${a.zEff.toFixed(2)}), pulling the cloud inward.`,
        dominantDriver: dropped ? 'shells' : 'zeff',
        radiusDiffPm,
        radiusPctChange,
        zDiff,
        nDiff,
        coreDiff,
        zEffDiff,
      };
    }
    return {
      relationship: 'parent-ion',
      relationshipLabel: 'Parent Atom vs Anion',
      headline: `${b.displaySymbol} expands ${Math.abs(radiusPctChange)}% due to extra electron repulsion`,
      explanation: `Nuclear charge stays fixed at +${a.protons} protons, while extra valence electrons increase electron-electron repulsion and lower Z_eff (${b.zEff.toFixed(2)} vs ${a.zEff.toFixed(2)}), pushing the electron cloud outward from ${a.radiusPm} pm to ${b.radiusPm} pm.`,
      dominantDriver: 'repulsion',
      radiusDiffPm,
      radiusPctChange,
      zDiff,
      nDiff,
      coreDiff,
      zEffDiff,
    };
  }

  // Isoelectronic species
  if (a.totalElectrons === b.totalElectrons && a.protons !== b.protons) {
    const smaller = a.radiusPm <= b.radiusPm ? a : b;
    const larger = a.radiusPm <= b.radiusPm ? b : a;
    return {
      relationship: 'isoelectronic',
      relationshipLabel: `Isoelectronic (${a.totalElectrons} e⁻ each)`,
      headline: `${smaller.displaySymbol} is smaller because it has more protons pulling the same ${a.totalElectrons} electrons`,
      explanation: `Both species have identical electron shells (${a.shells.join('·')}) and shielding, but ${smaller.displaySymbol} has +${smaller.protons} protons vs +${larger.protons} in ${larger.displaySymbol}. Stronger nuclear attraction shrinks ${smaller.displaySymbol} to ${smaller.radiusPm} pm.`,
      dominantDriver: 'zeff',
      radiusDiffPm,
      radiusPctChange,
      zDiff,
      nDiff,
      coreDiff,
      zEffDiff,
    };
  }

  // Same Period comparison
  if (a.element.period === b.element.period && a.netCharge === 0 && b.netCharge === 0) {
    if (a.protons === b.protons) {
      return {
        relationship: 'same-period',
        relationshipLabel: `Period ${a.element.period} · Same Element`,
        headline: `Select a second element in Period ${a.element.period} to compare nuclear pull`,
        explanation: `Click any other element in the Period ${a.element.period} strip above to see how adding protons across the same n = ${a.energyLevels} shell raises Z_eff and contracts the atom.`,
        dominantDriver: 'balanced',
        radiusDiffPm: 0,
        radiusPctChange: 0,
        zDiff: 0,
        nDiff: 0,
        coreDiff: 0,
        zEffDiff: 0,
      };
    }

    const higherZ = b.protons > a.protons ? b : a;
    const lowerZ = b.protons > a.protons ? a : b;
    const shrinkPct = Math.round(((lowerZ.radiusPm - higherZ.radiusPm) / lowerZ.radiusPm) * 100);

    return {
      relationship: 'same-period',
      relationshipLabel: `Same Period (Period ${a.element.period}, n = ${a.energyLevels})`,
      headline:
        shrinkPct > 0
          ? `${higherZ.displaySymbol} is ${shrinkPct}% smaller — stronger Z_eff pulls the same n = ${a.energyLevels} shell inward`
          : `${higherZ.displaySymbol} and ${lowerZ.displaySymbol} share n = ${a.energyLevels} with higher Z_eff in ${higherZ.displaySymbol}`,
      explanation: `Both atoms have ${a.energyLevels} energy levels and ${lowerZ.coreElectrons === higherZ.coreElectrons ? `the exact same ${lowerZ.coreElectrons} core shielding electrons` : 'inner subshell electrons'}. ${higherZ.displaySymbol} has +${higherZ.protons - lowerZ.protons} more protons, raising Z_eff from ${lowerZ.zEff.toFixed(2)} to ${higherZ.zEff.toFixed(2)} (each added same-shell e⁻ only shields ~0.35), pulling valence e⁻ tighter (${lowerZ.radiusPm} pm → ${higherZ.radiusPm} pm).`,
      dominantDriver: 'zeff',
      radiusDiffPm,
      radiusPctChange,
      zDiff,
      nDiff,
      coreDiff,
      zEffDiff,
    };
  }

  // Same Group comparison
  if (
    a.element.group !== null &&
    a.element.group === b.element.group &&
    a.netCharge === 0 &&
    b.netCharge === 0
  ) {
    const deeper = b.energyLevels > a.energyLevels ? b : a;
    const higher = b.energyLevels > a.energyLevels ? a : b;
    const growPct = Math.round(((deeper.radiusPm - higher.radiusPm) / higher.radiusPm) * 100);

    return {
      relationship: 'same-group',
      relationshipLabel: `Same Group (Group ${a.element.group})`,
      headline: `${deeper.displaySymbol} is ${Math.abs(growPct)}% larger — ${deeper.energyLevels - higher.energyLevels} extra energy ${deeper.energyLevels - higher.energyLevels === 1 ? 'level' : 'levels'} increase distance (r)`,
      explanation: `Both elements are in Group ${a.element.group} (${a.valenceElectrons} valence e⁻), so Z_eff stays similar (${higher.zEff.toFixed(2)} vs ${deeper.zEff.toFixed(2)}). However, ${deeper.displaySymbol} adds ${deeper.coreElectrons - higher.coreElectrons} more core shielding electrons and places valence e⁻ in shell n = ${deeper.energyLevels} instead of n = ${higher.energyLevels}. Greater distance weakens F ∝ Z_eff/r², expanding the atom (${higher.radiusPm} pm → ${deeper.radiusPm} pm).`,
      dominantDriver: 'shells',
      radiusDiffPm,
      radiusPctChange,
      zDiff,
      nDiff,
      coreDiff,
      zEffDiff,
    };
  }

  // General Custom Pair comparison
  const larger = b.radiusPm >= a.radiusPm ? b : a;
  const smaller = b.radiusPm >= a.radiusPm ? a : b;
  const diffPct = Math.round(((larger.radiusPm - smaller.radiusPm) / smaller.radiusPm) * 100);

  if (larger.energyLevels > smaller.energyLevels) {
    return {
      relationship: 'custom',
      relationshipLabel: `Period ${a.element.period} vs Period ${b.element.period}`,
      headline: `${larger.displaySymbol} is ${diffPct}% larger — extra energy levels (n = ${larger.energyLevels} vs n = ${smaller.energyLevels}) win out`,
      explanation: `${larger.displaySymbol} places valence electrons in shell n = ${larger.energyLevels} with ${larger.coreElectrons} core shielding electrons, while ${smaller.displaySymbol} is at n = ${smaller.energyLevels} (Z_eff = ${smaller.zEff.toFixed(2)}). Increased shell distance expands ${larger.displaySymbol} to ${larger.radiusPm} pm vs ${smaller.radiusPm} pm.`,
      dominantDriver: 'shells',
      radiusDiffPm,
      radiusPctChange,
      zDiff,
      nDiff,
      coreDiff,
      zEffDiff,
    };
  }

  return {
    relationship: 'custom',
    relationshipLabel: `Period ${a.element.period} vs Period ${b.element.period}`,
    headline: `${smaller.displaySymbol} is smaller (${smaller.radiusPm} pm vs ${larger.radiusPm} pm) due to stronger effective nuclear pull`,
    explanation: `Even across different families, ${smaller.displaySymbol} exerts stronger Coulombic pull (Z_eff = ${smaller.zEff.toFixed(2)}, F = ${smaller.relativeForce}) on its outer shell than ${larger.displaySymbol} (Z_eff = ${larger.zEff.toFixed(2)}, F = ${larger.relativeForce}), contracting its atomic radius.`,
    dominantDriver: 'zeff',
    radiusDiffPm,
    radiusPctChange,
    zDiff,
    nDiff,
    coreDiff,
    zEffDiff,
  };
}
