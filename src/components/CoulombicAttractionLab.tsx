import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ExternalLink,
  Layers,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { ChemicalElement } from '../types/chemistry';
import { ELEMENTS } from '../data/elements';
import { GROUPS_INFO } from '../data/groups';
import {
  buildComparisonAnalysis,
  computeCoulombicProfile,
  CoulombicAtomProfile,
} from '../utils/coulombicPhysics';
import { CoulombicAtomSVG } from './CoulombicAtomSVG';

interface CoulombicAttractionLabProps {
  selectedElement: ChemicalElement;
  onInspectElementInTable: (el: ChemicalElement) => void;
  isDark: boolean;
}

type LabMode = 'period' | 'group' | 'custom';
type CustomSubMode = 'compare' | 'sandbox';
type ActiveSlot = 'A' | 'B';

const ELEMENT_BY_Z = new Map<number, ChemicalElement>(
  ELEMENTS.map((el) => [el.number, el])
);

const ELEMENTS_BY_PERIOD: Array<{ period: number; elements: ChemicalElement[] }> = [
  1, 2, 3, 4, 5, 6, 7,
].map((period) => ({
  period,
  elements: ELEMENTS.filter((el) => el.period === period).sort(
    (a, b) => a.number - b.number
  ),
}));

const GROUP_OPTIONS: Array<{ group: number; label: string }> = Array.from(
  { length: 18 },
  (_, i) => {
    const gNum = i + 1;
    const info = GROUPS_INFO.find((g) => g.id === gNum);
    return {
      group: gNum,
      label: `Group ${gNum} — ${info?.familyName ?? `Group ${gNum}`}`,
    };
  }
);

const CURATED_PAIRS: Array<{ label: string; zA: number; zB: number }> = [
  { label: 'Li vs F (Period 2)', zA: 3, zB: 9 },
  { label: 'Na vs Cl (Period 3)', zA: 11, zB: 17 },
  { label: 'Li vs Cs (Group 1)', zA: 3, zB: 55 },
  { label: 'F vs I (Group 17)', zA: 9, zB: 53 },
  { label: 'Sc vs Zn (3d Block)', zA: 21, zB: 30 },
  { label: 'Be vs Ba (Group 2)', zA: 4, zB: 56 },
];

const SANDBOX_PRESETS: Array<{
  label: string;
  zA: number;
  deltaA: number;
  zB: number;
  deltaB: number;
}> = [
  { label: 'Na → Na⁺ (Shell Drop)', zA: 11, deltaA: 0, zB: 11, deltaB: -1 },
  { label: 'Cl → Cl⁻ (Anion Growth)', zA: 17, deltaA: 0, zB: 17, deltaB: 1 },
  { label: 'O²⁻ vs Mg²⁺ (10 e⁻)', zA: 8, deltaA: 2, zB: 12, deltaB: -2 },
  { label: 'F⁻ vs Na⁺ (10 e⁻)', zA: 9, deltaA: 1, zB: 11, deltaB: -1 },
];

function getElementOrFallback(z: number): ChemicalElement {
  return ELEMENT_BY_Z.get(z) ?? ELEMENTS[2];
}

function formatSigned(val: number, decimals = 0): string {
  const formatted = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
  if (val > 0) return `+${formatted}`;
  return formatted;
}

export const CoulombicAttractionLab: React.FC<CoulombicAttractionLabProps> = ({
  selectedElement,
  onInspectElementInTable,
  isDark,
}) => {
  const [mode, setMode] = useState<LabMode>('period');
  const [customSubMode, setCustomSubMode] = useState<CustomSubMode>('compare');

  // Period mode state
  const [selectedPeriod, setSelectedPeriod] = useState<number>(2);
  const [includeDBlock, setIncludeDBlock] = useState<boolean>(false);

  // Group mode state
  const [selectedGroup, setSelectedGroup] = useState<number>(1);

  // Selected Atom A & Atom B (atomic numbers 1–118)
  const [atomAZ, setAtomAZ] = useState<number>(3); // Li
  const [atomBZ, setAtomBZ] = useState<number>(9); // F
  const [activeSlot, setActiveSlot] = useState<ActiveSlot>('B');

  // Ion electron deltas (active in Sandbox sub-mode)
  const [electronDeltaA, setElectronDeltaA] = useState<number>(0);
  const [electronDeltaB, setElectronDeltaB] = useState<number>(-1);

  // Visual inspection toggles
  const [trueScale, setTrueScale] = useState<boolean>(true);
  const [showForceArrows, setShowForceArrows] = useState<boolean>(true);
  const [showShielding, setShowShielding] = useState<boolean>(true);
  const [showSizeOverlay, setShowSizeOverlay] = useState<boolean>(true);
  const [animateOrbits, setAnimateOrbits] = useState<boolean>(true);
  const [isPlayingTrend, setIsPlayingTrend] = useState<boolean>(false);

  // Elements in the active Period
  const periodElements = useMemo(() => {
    const allInPeriod = ELEMENTS.filter((el) => el.period === selectedPeriod).sort(
      (a, b) => a.number - b.number
    );
    if (selectedPeriod <= 3) return allInPeriod;
    if (includeDBlock) {
      return allInPeriod.filter((el) => el.block !== 'f');
    }
    return allInPeriod.filter((el) => el.block === 's' || el.block === 'p');
  }, [selectedPeriod, includeDBlock]);

  // Elements in the active Group (1–18)
  const groupElements = useMemo(() => {
    return ELEMENTS.filter((el) => el.group === selectedGroup).sort(
      (a, b) => a.period - b.period
    );
  }, [selectedGroup]);

  // Active strip list when in Period or Group mode
  const stripElements = mode === 'period' ? periodElements : groupElements;

  // Handle mode switching with sensible default endpoints so comparison is immediately dramatic
  const handleModeChange = (nextMode: LabMode) => {
    setIsPlayingTrend(false);
    setMode(nextMode);
    if (nextMode === 'period') {
      const list = ELEMENTS.filter(
        (el) =>
          el.period === selectedPeriod &&
          (selectedPeriod <= 3 || includeDBlock
            ? el.block !== 'f'
            : el.block === 's' || el.block === 'p')
      ).sort((a, b) => a.number - b.number);
      if (list.length >= 2) {
        setAtomAZ(list[0].number);
        const targetB =
          list.length >= 7 ? list[list.length - 2].number : list[list.length - 1].number;
        setAtomBZ(targetB);
      }
      setActiveSlot('B');
    } else if (nextMode === 'group') {
      const list = ELEMENTS.filter((el) => el.group === selectedGroup).sort(
        (a, b) => a.period - b.period
      );
      if (list.length >= 2) {
        const firstEl = selectedGroup === 1 && list.length > 2 ? list[1] : list[0];
        const lastEl = list[Math.min(list.length - 1, selectedGroup === 1 ? 5 : list.length - 1)];
        setAtomAZ(firstEl.number);
        setAtomBZ(lastEl.number);
      }
      setActiveSlot('B');
    }
  };

  // Handle Period dropdown change
  const handlePeriodChange = (period: number) => {
    setIsPlayingTrend(false);
    setSelectedPeriod(period);
    const list = ELEMENTS.filter(
      (el) =>
        el.period === period &&
        (period <= 3 || includeDBlock
          ? el.block !== 'f'
          : el.block === 's' || el.block === 'p')
    ).sort((a, b) => a.number - b.number);
    if (list.length >= 2) {
      setAtomAZ(list[0].number);
      setAtomBZ(list.length >= 7 ? list[list.length - 2].number : list[list.length - 1].number);
    }
  };

  // Handle Group dropdown change
  const handleGroupChange = (group: number) => {
    setIsPlayingTrend(false);
    setSelectedGroup(group);
    const list = ELEMENTS.filter((el) => el.group === group).sort(
      (a, b) => a.period - b.period
    );
    if (list.length >= 2) {
      const start = group === 1 && list.length > 2 ? list[1] : list[0];
      const end = list[Math.min(list.length - 1, group === 1 ? 5 : list.length - 1)];
      setAtomAZ(start.number);
      setAtomBZ(end.number);
    }
  };

  // Switch Custom SubMode cleanly
  const handleCustomSubMode = (sub: CustomSubMode) => {
    setCustomSubMode(sub);
    if (sub === 'sandbox') {
      const baseZ = atomAZ <= 36 ? atomAZ : 11;
      setAtomAZ(baseZ);
      setAtomBZ(baseZ);
      setElectronDeltaA(0);
      setElectronDeltaB(baseZ === 17 || baseZ === 9 || baseZ === 8 ? 1 : -1);
    }
  };

  // Trend Play stepper: automatically advances Atom B through the active Period or Group
  useEffect(() => {
    if (!isPlayingTrend || mode === 'custom' || stripElements.length < 2) {
      return;
    }
    const timer = window.setInterval(() => {
      setAtomBZ((currentZ) => {
        const idx = stripElements.findIndex((el) => el.number === currentZ);
        const nextIdx = idx < 0 || idx >= stripElements.length - 1 ? 0 : idx + 1;
        return stripElements[nextIdx].number;
      });
    }, 1250);
    return () => window.clearInterval(timer);
  }, [isPlayingTrend, mode, stripElements]);

  // Compute physical Coulombic profiles for Atom A and Atom B
  const elementA = useMemo(() => getElementOrFallback(atomAZ), [atomAZ]);
  const elementB = useMemo(() => getElementOrFallback(atomBZ), [atomBZ]);

  const effectiveDeltaA = mode === 'custom' && customSubMode === 'sandbox' ? electronDeltaA : 0;
  const effectiveDeltaB = mode === 'custom' && customSubMode === 'sandbox' ? electronDeltaB : 0;

  const profileA = useMemo(
    () => computeCoulombicProfile(elementA, effectiveDeltaA),
    [elementA, effectiveDeltaA]
  );
  const profileB = useMemo(
    () => computeCoulombicProfile(elementB, effectiveDeltaB),
    [elementB, effectiveDeltaB]
  );

  const analysis = useMemo(
    () => buildComparisonAnalysis(profileA, profileB),
    [profileA, profileB]
  );

  // Shared picometer scale: locked to the entire active period/group when True Scale is ON
  const sharedScaleMaxPm = useMemo(() => {
    if (mode === 'period' || mode === 'group') {
      const maxInSeries = stripElements.reduce(
        (acc, el) => Math.max(acc, el.atomicRadius ?? 120),
        160
      );
      return Math.ceil(Math.max(maxInSeries, profileA.radiusPm, profileB.radiusPm) * 1.08);
    }
    return Math.ceil(Math.max(200, profileA.radiusPm, profileB.radiusPm) * 1.12);
  }, [mode, stripElements, profileA.radiusPm, profileB.radiusPm]);

  const handleStripElementClick = (el: ChemicalElement) => {
    setIsPlayingTrend(false);
    if (activeSlot === 'A') {
      setAtomAZ(el.number);
    } else {
      setAtomBZ(el.number);
    }
  };

  const handleSwapAtoms = () => {
    setIsPlayingTrend(false);
    setAtomAZ(atomBZ);
    setAtomBZ(atomAZ);
    if (mode === 'custom' && customSubMode === 'sandbox') {
      setElectronDeltaA(electronDeltaB);
      setElectronDeltaB(electronDeltaA);
    }
  };

  const handleLoadSelectedElement = () => {
    setIsPlayingTrend(false);
    if (mode === 'period') {
      setSelectedPeriod(selectedElement.period);
      if (selectedElement.block === 'd') setIncludeDBlock(true);
      const list = ELEMENTS.filter(
        (el) =>
          el.period === selectedElement.period &&
          (selectedElement.period <= 3 || selectedElement.block === 'd'
            ? el.block !== 'f'
            : el.block === 's' || el.block === 'p')
      ).sort((a, b) => a.number - b.number);
      setAtomAZ(list[0]?.number ?? selectedElement.number);
      setAtomBZ(selectedElement.number);
    } else if (mode === 'group' && selectedElement.group !== null) {
      setSelectedGroup(selectedElement.group);
      const list = ELEMENTS.filter((el) => el.group === selectedElement.group).sort(
        (a, b) => a.period - b.period
      );
      setAtomAZ(list[0]?.number ?? selectedElement.number);
      setAtomBZ(selectedElement.number);
    } else {
      setMode('custom');
      setCustomSubMode('compare');
      setAtomBZ(selectedElement.number);
    }
  };

  const renderAtomCard = (
    slot: 'A' | 'B',
    profile: CoulombicAtomProfile,
    otherProfile: CoulombicAtomProfile
  ) => {
    const isA = slot === 'A';
    const accentLabelClass = isA
      ? 'text-sky-700 dark:text-sky-400'
      : 'text-emerald-700 dark:text-emerald-400';
    const accentBorderClass = isA
      ? 'border-sky-300/80 dark:border-sky-800/70'
      : 'border-emerald-300/80 dark:border-emerald-800/70';

    const cardScaleMaxPm = trueScale
      ? sharedScaleMaxPm
      : Math.ceil(Math.max(115, profile.radiusPm * 1.12));

    const onDirectSelect = (nextZ: number) => {
      setIsPlayingTrend(false);
      if (isA) {
        setAtomAZ(nextZ);
        if (mode === 'custom' && customSubMode === 'sandbox') {
          setElectronDeltaA(0);
        }
      } else {
        setAtomBZ(nextZ);
      }
    };

    const showCardDropdown = mode === 'period' || mode === 'group';

    return (
      <section
        className={`flex flex-col rounded-xl border bg-white dark:bg-[#0D1424] ${accentBorderClass} overflow-hidden min-h-0`}
      >
        {/* Crisp Card Header with Inline Direct Picker */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-slate-200 dark:border-slate-800/90 bg-slate-50/80 dark:bg-[#0A101E]">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`text-xs font-extrabold uppercase tracking-wider shrink-0 ${accentLabelClass}`}
            >
              Atom {slot}
            </span>

            {showCardDropdown ? (
              <select
                aria-label={`Select Atom ${slot}`}
                value={profile.element.number}
                onChange={(e) => onDirectSelect(Number(e.target.value))}
                className="h-7 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1424] text-sm font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 max-w-[230px] truncate cursor-pointer"
              >
                {stripElements.map((el) => (
                  <option key={el.number} value={el.number}>
                    {el.number}. {el.symbol} — {el.name} ({el.atomicRadius} pm)
                  </option>
                ))}
              </select>
            ) : (
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {profile.displayName}{' '}
                <span className="font-mono font-extrabold text-slate-600 dark:text-slate-300">
                  ({profile.displaySymbol})
                </span>
              </h2>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden sm:inline text-xs font-mono text-slate-600 dark:text-slate-400 tabular-nums">
              Z={profile.protons} · P{profile.element.period}
              {profile.element.group ? ` · G${profile.element.group}` : ''}
            </span>
            <button
              type="button"
              onClick={() => onInspectElementInTable(profile.element)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-400 transition-colors whitespace-nowrap cursor-pointer"
              title={`Open ${profile.element.name} in the Periodic Table`}
            >
              <span>Table</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* True-to-Scale 2D Atom Visualization */}
        <div className="flex-1 min-h-[215px] px-2 pt-1.5 pb-0.5 flex items-center justify-center bg-slate-50/40 dark:bg-[#080D1A]/70">
          <CoulombicAtomSVG
            profile={profile}
            scaleMaxPm={cardScaleMaxPm}
            compareRadiusPm={trueScale ? otherProfile.radiusPm : undefined}
            compareSymbol={otherProfile.displaySymbol}
            showForceArrows={showForceArrows}
            showShielding={showShielding}
            showSizeOverlay={showSizeOverlay && trueScale}
            animateOrbits={animateOrbits}
            isDark={isDark}
          />
        </div>

        {/* Quantitative Metrics Strip (Unboxed Tabular Hairline Grid) */}
        <div className="grid grid-cols-7 border-t border-slate-200 dark:border-slate-800/90 divide-x divide-slate-200 dark:divide-slate-800/90 bg-white dark:bg-[#0D1424]">
          <div className="px-1.5 py-1.5 text-center">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Protons
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-rose-700 dark:text-rose-400">
              +{profile.protons}
            </div>
          </div>
          <div className="px-1.5 py-1.5 text-center">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Levels
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
              n={profile.energyLevels}
            </div>
          </div>
          <div className="px-1.5 py-1.5 text-center">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Core e⁻
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              {profile.coreElectrons}
            </div>
          </div>
          <div className="px-1.5 py-1.5 text-center">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Shield S
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              {profile.slaterShielding.toFixed(1)}
            </div>
          </div>
          <div className="px-1.5 py-1.5 text-center">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Z_eff
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {profile.zEff.toFixed(2)}
            </div>
          </div>
          <div className="px-1.5 py-1.5 text-center">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Radius
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
              {profile.radiusPm} pm
            </div>
          </div>
          <div className="px-1.5 py-1.5 text-center">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Pull F
            </div>
            <div className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {profile.relativeForce.toFixed(1)}
            </div>
          </div>
        </div>

        {/* Energy Levels + Sublevel Filling Bar */}
        <div className="px-3.5 py-2 border-t border-slate-200 dark:border-slate-800/90 bg-slate-50/70 dark:bg-[#0A101E] flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
            {/* Shell occupancy breakdown */}
            <div className="flex flex-wrap items-center gap-1.5 font-mono">
              <span className="font-sans font-semibold text-slate-500 dark:text-slate-400">
                Shells:
              </span>
              {profile.shells.map((count, idx) => {
                const isVal = idx === profile.shells.length - 1;
                return (
                  <span
                    key={`sh-${idx}`}
                    className={
                      isVal
                        ? 'font-bold text-sky-700 dark:text-sky-300'
                        : 'text-amber-800/85 dark:text-amber-400/80'
                    }
                  >
                    n{idx + 1}:{count}
                    {idx < profile.shells.length - 1 ? ' ·' : ''}
                  </span>
                );
              })}
            </div>

            {/* Quantum sublevels */}
            <div className="flex flex-wrap items-center gap-1.5 font-mono">
              <span className="font-sans font-semibold text-slate-500 dark:text-slate-400">
                Sublevels:
              </span>
              {profile.sublevels.slice(-6).map((sub, i) => (
                <span
                  key={`${sub.n}${sub.subshell}-${i}`}
                  className={
                    sub.isValence
                      ? 'font-bold text-sky-700 dark:text-sky-300 underline decoration-sky-400/70 underline-offset-2'
                      : 'text-amber-800/85 dark:text-amber-400/80'
                  }
                  title={
                    sub.isValence
                      ? `Valence sublevel (n=${sub.n}): ${sub.electrons}/${sub.capacity} electrons`
                      : `Core shielding sublevel (n=${sub.n}): ${sub.electrons}/${sub.capacity} electrons`
                  }
                >
                  {sub.label}
                </span>
              ))}
              {profile.sublevels.length > 6 && (
                <span className="text-slate-400 dark:text-slate-500 text-[11px]">
                  (+{profile.sublevels.length - 6})
                </span>
              )}
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
            {profile.sublevelHighlightNote}
          </p>
        </div>
      </section>
    );
  };

  return (
    <div className="h-full w-full flex flex-col overflow-y-auto bg-slate-100 dark:bg-[#060B16] text-slate-900 dark:text-slate-100">
      <div className="max-w-[1440px] w-full mx-auto flex-1 flex flex-col gap-2.5 p-2.5 sm:p-3 min-h-0">
        {/* Top Clean Control Bar */}
        <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]">
          {/* Left: 3-Mode Lab Switcher + Scope Picker */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-100 dark:bg-[#080E1C] p-0.5"
              role="tablist"
              aria-label="Coulombic Lab comparison mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'period'}
                onClick={() => handleModeChange('period')}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'period'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Across a Period
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'group'}
                onClick={() => handleModeChange('group')}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'group'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Down a Group
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'custom'}
                onClick={() => handleModeChange('custom')}
                className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'custom'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                Any 2 &amp; Ions
              </button>
            </div>

            {/* Contextual Period / Group / Custom Sub-Mode Selector */}
            {mode === 'period' && (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Select Period"
                  value={selectedPeriod}
                  onChange={(e) => handlePeriodChange(Number(e.target.value))}
                  className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0A101E] text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                    <option key={p} value={p}>
                      Period {p} (n = {p})
                    </option>
                  ))}
                </select>

                {selectedPeriod >= 4 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlayingTrend(false);
                      setIncludeDBlock((v) => !v);
                    }}
                    className={`h-8 px-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      includeDBlock
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300'
                        : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0A101E] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {includeDBlock ? 's, p + d-block' : 'Main Group (s, p)'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setIsPlayingTrend((p) => !p)}
                  className={`h-8 px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isPlayingTrend
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0A101E] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {isPlayingTrend ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlayingTrend ? 'Pause' : 'Animate Period'}</span>
                </button>
              </div>
            )}

            {mode === 'group' && (
              <div className="flex items-center gap-2">
                <select
                  aria-label="Select Group"
                  value={selectedGroup}
                  onChange={(e) => handleGroupChange(Number(e.target.value))}
                  className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0A101E] text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 max-w-[260px] cursor-pointer"
                >
                  {GROUP_OPTIONS.map((g) => (
                    <option key={g.group} value={g.group}>
                      {g.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setIsPlayingTrend((p) => !p)}
                  className={`h-8 px-3 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isPlayingTrend
                      ? 'border-emerald-500 bg-emerald-600 text-white'
                      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0A101E] text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {isPlayingTrend ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlayingTrend ? 'Pause' : 'Animate Group'}</span>
                </button>
              </div>
            )}

            {mode === 'custom' && (
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-100 dark:bg-[#080E1C] p-0.5">
                <button
                  type="button"
                  onClick={() => handleCustomSubMode('compare')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    customSubMode === 'compare'
                      ? 'bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  Compare Any 2 (118)
                </button>
                <button
                  type="button"
                  onClick={() => handleCustomSubMode('sandbox')}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    customSubMode === 'sandbox'
                      ? 'bg-slate-900 dark:bg-slate-200 text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  Protons &amp; Ions Sandbox
                </button>
              </div>
            )}
          </div>

          {/* Right: Visual Overlay Toggles + Active Element Sync */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleLoadSelectedElement}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
              title={`Load currently inspected element (${selectedElement.name}) into Atom B`}
            >
              Use {selectedElement.symbol}
            </button>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" />

            {[
              { label: 'True Scale', active: trueScale, toggle: () => setTrueScale((v) => !v) },
              { label: 'Forces', active: showForceArrows, toggle: () => setShowForceArrows((v) => !v) },
              { label: 'Shielding', active: showShielding, toggle: () => setShowShielding((v) => !v) },
              { label: 'Overlay', active: showSizeOverlay && trueScale, toggle: () => setShowSizeOverlay((v) => !v) },
              { label: 'Orbits', active: animateOrbits, toggle: () => setAnimateOrbits((v) => !v) },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                aria-pressed={item.active}
                onClick={item.toggle}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  item.active
                    ? 'border-sky-500/70 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-800 bg-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {/* Row 2: Interactive Element Strip (Period / Group) OR Full 118 / Ion Controls */}
        {(mode === 'period' || mode === 'group') && (
          <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]">
            {/* Target Slot Chooser + Swap */}
            <div className="flex items-center gap-1.5 shrink-0 pr-2 border-r border-slate-200 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Click sets:
              </span>
              <button
                type="button"
                onClick={() => setActiveSlot('A')}
                className={`px-2 py-1 rounded-md text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  activeSlot === 'A'
                    ? 'bg-sky-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Atom A
              </button>
              <button
                type="button"
                onClick={() => setActiveSlot('B')}
                className={`px-2 py-1 rounded-md text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  activeSlot === 'B'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Atom B
              </button>
              <button
                type="button"
                onClick={handleSwapAtoms}
                title="Swap Atom A and Atom B"
                className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Horizontal Clickable Element Tiles */}
            <div className="flex-1 flex items-center gap-1.5 overflow-x-auto py-0.5">
              {stripElements.map((el) => {
                const isA = el.number === atomAZ;
                const isB = el.number === atomBZ;
                const both = isA && isB;

                let tileStyle =
                  'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A101E] text-slate-800 dark:text-slate-200 hover:border-slate-400 dark:hover:border-slate-600';
                if (both) {
                  tileStyle =
                    'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-950 dark:text-indigo-100 ring-1 ring-indigo-500';
                } else if (isA) {
                  tileStyle =
                    'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-950 dark:text-sky-100 ring-1 ring-sky-500';
                } else if (isB) {
                  tileStyle =
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-100 ring-1 ring-emerald-500';
                }

                return (
                  <button
                    key={el.number}
                    type="button"
                    onClick={() => handleStripElementClick(el)}
                    className={`relative flex flex-col items-center justify-center min-w-[60px] px-2 py-1 rounded-lg border transition-colors shrink-0 cursor-pointer ${tileStyle}`}
                    title={`${el.name} (Z=${el.number}, Radius=${el.atomicRadius} pm)`}
                  >
                    {(isA || isB) && (
                      <span
                        className={`absolute top-0.5 right-1 text-[10px] font-extrabold font-mono leading-none ${
                          both
                            ? 'text-indigo-700 dark:text-indigo-300'
                            : isA
                              ? 'text-sky-700 dark:text-sky-300'
                              : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {both ? 'A·B' : isA ? 'A' : 'B'}
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 leading-none">
                      {el.number}
                    </span>
                    <span className="text-sm font-extrabold leading-tight">{el.symbol}</span>
                    <span className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 leading-none">
                      {el.atomicRadius}pm
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Row 2 (Custom Mode — Compare Any 2 of All 118 Elements) */}
        {mode === 'custom' && customSubMode === 'compare' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-400">
                <span>Atom A:</span>
                <select
                  value={atomAZ}
                  onChange={(e) => setAtomAZ(Number(e.target.value))}
                  className="h-8 px-2.5 rounded-lg border border-sky-300 dark:border-sky-800 bg-white dark:bg-[#0A101E] text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
                >
                  {ELEMENTS_BY_PERIOD.map(({ period, elements }) => (
                    <optgroup key={period} label={`Period ${period}`}>
                      {elements.map((el) => (
                        <option key={el.number} value={el.number}>
                          {el.number}. {el.symbol} — {el.name} ({el.atomicRadius} pm)
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={handleSwapAtoms}
                title="Swap Atom A and Atom B"
                className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>

              <label className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <span>Atom B:</span>
                <select
                  value={atomBZ}
                  onChange={(e) => setAtomBZ(Number(e.target.value))}
                  className="h-8 px-2.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-[#0A101E] text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  {ELEMENTS_BY_PERIOD.map(({ period, elements }) => (
                    <optgroup key={period} label={`Period ${period}`}>
                      {elements.map((el) => (
                        <option key={el.number} value={el.number}>
                          {el.number}. {el.symbol} — {el.name} ({el.atomicRadius} pm)
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            </div>

            {/* Quick Classic Pairs */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Presets:
              </span>
              {CURATED_PAIRS.map((pair) => (
                <button
                  key={pair.label}
                  type="button"
                  onClick={() => {
                    setAtomAZ(pair.zA);
                    setAtomBZ(pair.zB);
                  }}
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0A101E] text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-sky-400 dark:hover:border-sky-600 hover:text-sky-700 dark:hover:text-sky-300 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {pair.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Row 2 (Custom Mode — Protons & Ions Sandbox) */}
        {mode === 'custom' && customSubMode === 'sandbox' && (
          <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]">
            <div className="flex flex-wrap items-center gap-3">
              {/* Parent Reference Atom A */}
              <label className="flex items-center gap-1.5 text-xs font-bold text-sky-700 dark:text-sky-400">
                <span>Ref A:</span>
                <select
                  value={atomAZ}
                  onChange={(e) => {
                    const nextZ = Number(e.target.value);
                    setAtomAZ(nextZ);
                    setAtomBZ(nextZ);
                    setElectronDeltaA(0);
                    setElectronDeltaB(0);
                  }}
                  className="h-8 px-2 rounded-lg border border-sky-300 dark:border-sky-800 bg-white dark:bg-[#0A101E] text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  {ELEMENTS_BY_PERIOD.map(({ period, elements }) => (
                    <optgroup key={period} label={`Period ${period}`}>
                      {elements.map((el) => (
                        <option key={el.number} value={el.number}>
                          {el.number}. {el.symbol} — {el.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>

              {/* Atom B Protons Stepper */}
              <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  Atom B Protons:
                </span>
                <button
                  type="button"
                  disabled={atomBZ <= 1}
                  onClick={() => setAtomBZ((z) => Math.max(1, z - 1))}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  aria-label="Remove 1 proton from Atom B"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-12 text-center font-mono text-sm font-bold tabular-nums text-rose-700 dark:text-rose-400">
                  +{atomBZ}
                </span>
                <button
                  type="button"
                  disabled={atomBZ >= 118}
                  onClick={() => setAtomBZ((z) => Math.min(118, z + 1))}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  aria-label="Add 1 proton to Atom B"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Atom B Electrons Stepper */}
              <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-800">
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  Atom B e⁻:
                </span>
                <button
                  type="button"
                  disabled={electronDeltaB <= -Math.min(4, atomBZ - 1)}
                  onClick={() =>
                    setElectronDeltaB((d) => Math.max(-Math.min(4, atomBZ - 1), d - 1))
                  }
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  aria-label="Remove 1 electron from Atom B"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[68px] text-center font-mono text-sm font-bold tabular-nums text-sky-700 dark:text-sky-400">
                  {profileB.totalElectrons} e⁻ ({profileB.netCharge === 0 ? '0' : formatSigned(profileB.netCharge)})
                </span>
                <button
                  type="button"
                  disabled={electronDeltaB >= 3}
                  onClick={() => setElectronDeltaB((d) => Math.min(3, d + 1))}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  aria-label="Add 1 electron to Atom B"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAtomBZ(atomAZ);
                    setElectronDeltaA(0);
                    setElectronDeltaB(0);
                  }}
                  title="Reset Atom B to match Atom A"
                  className="h-7 px-2 inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Sandbox Ion & Isoelectronic Presets */}
            <div className="flex flex-wrap items-center gap-1.5">
              {SANDBOX_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setAtomAZ(preset.zA);
                    setElectronDeltaA(preset.deltaA);
                    setAtomBZ(preset.zB);
                    setElectronDeltaB(preset.deltaB);
                  }}
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#0A101E] text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-emerald-400 dark:hover:border-emerald-600 hover:text-emerald-700 dark:hover:text-emerald-300 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Main Side-by-Side 2D Proportional Comparison Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 flex-1 min-h-0">
          {renderAtomCard('A', profileA, profileB)}
          {renderAtomCard('B', profileB, profileA)}
        </div>

        {/* Bottom Causal Comparison Verdict Bar */}
        <footer className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-4 py-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b border-slate-100 dark:border-slate-800/80">
            <div className="flex flex-wrap items-baseline gap-2.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-400 shrink-0">
                <Layers className="w-3.5 h-3.5" />
                {analysis.relationshipLabel}
              </span>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                {analysis.headline}
              </h3>
            </div>

            {/* Live Quantitative Comparison Deltas (B vs A) */}
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-xs font-mono tabular-nums shrink-0">
              <span className="text-slate-600 dark:text-slate-300">
                ΔZ:{' '}
                <strong className="text-rose-700 dark:text-rose-400">
                  {formatSigned(analysis.zDiff)}
                </strong>
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                Δn:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatSigned(analysis.nDiff)}
                </strong>
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                ΔCore:{' '}
                <strong className="text-amber-700 dark:text-amber-400">
                  {formatSigned(analysis.coreDiff)}
                </strong>
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                ΔZ_eff:{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {formatSigned(analysis.zEffDiff, 2)}
                </strong>
              </span>
              <span className="text-slate-600 dark:text-slate-300">
                ΔRadius:{' '}
                <strong
                  className={
                    analysis.radiusDiffPm < 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : analysis.radiusDiffPm > 0
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-slate-700 dark:text-slate-300'
                  }
                >
                  {formatSigned(analysis.radiusDiffPm)} pm ({formatSigned(analysis.radiusPctChange)}%)
                </strong>
              </span>
            </div>
          </div>

          <p className="pt-1.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {analysis.explanation}
          </p>
        </footer>
      </div>
    </div>
  );
};
