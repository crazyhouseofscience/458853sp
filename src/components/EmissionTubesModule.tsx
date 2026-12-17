import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  HelpCircle,
  Power,
  RotateCcw,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from '../data/elements';
import { CATEGORY_META } from '../data/groups';
import {
  getElementSpectrum,
  getObservedEmissionRgb,
  SpectralLine,
  wavelengthToCssColor,
  wavelengthToEnergyEv,
  wavelengthToFrequencyThz,
} from '../data/spectra';
import { ChemicalElement } from '../types/chemistry';

interface EmissionTubesModuleProps {
  selectedElement: ChemicalElement;
  onSelectElement: (el: ChemicalElement) => void;
  onOpenSpectraForElement: (el: ChemicalElement) => void;
  onInspectElementInTable: (el: ChemicalElement) => void;
  onOpenHydrogenQuantum: () => void;
}

type ApparatusMode = 'discharge' | 'flame' | 'mystery';

interface TubeSample {
  number: number;
  tag: string;
  colorHint: string;
}

const DISCHARGE_TUBES: TubeSample[] = [
  { number: 1, tag: 'H₂ Gas', colorHint: 'Rose-magenta' },
  { number: 2, tag: 'He Gas', colorHint: 'Warm peach' },
  { number: 7, tag: 'N₂ Gas', colorHint: 'Rose-violet' },
  { number: 8, tag: 'O₂ Gas', colorHint: 'Pale lavender' },
  { number: 10, tag: 'Ne Gas', colorHint: 'Orange-red' },
  { number: 18, tag: 'Ar Gas', colorHint: 'Lavender-blue' },
  { number: 36, tag: 'Kr Gas', colorHint: 'Pale icy white' },
  { number: 54, tag: 'Xe Gas', colorHint: 'Electric blue' },
  { number: 80, tag: 'Hg Vapor', colorHint: 'Bright cyan-blue' },
];

const FLAME_SAMPLES: TubeSample[] = [
  { number: 3, tag: 'LiCl', colorHint: 'Carmine red' },
  { number: 5, tag: 'H₃BO₃', colorHint: 'Emerald green' },
  { number: 11, tag: 'NaCl', colorHint: 'Golden yellow' },
  { number: 19, tag: 'KCl', colorHint: 'Lilac violet' },
  { number: 20, tag: 'CaCl₂', colorHint: 'Brick orange-red' },
  { number: 29, tag: 'CuCl₂', colorHint: 'Blue-green' },
  { number: 38, tag: 'SrCl₂', colorHint: 'Scarlet red' },
  { number: 56, tag: 'BaCl₂', colorHint: 'Apple green' },
];

const MYSTERY_POOL = [1, 2, 3, 10, 11, 18, 19, 29, 36, 38, 56, 80];

const MIN_NM = 380;
const MAX_NM = 780;

export const EmissionTubesModule: React.FC<EmissionTubesModuleProps> = ({
  selectedElement,
  onSelectElement,
  onOpenSpectraForElement,
  onInspectElementInTable,
  onOpenHydrogenQuantum,
}) => {
  const [apparatusMode, setApparatusMode] = useState<ApparatusMode>('discharge');
  const [isEnergized, setIsEnergized] = useState<boolean>(true);
  const [compareNumber, setCompareNumber] = useState<number | null>(null);
  const [probeNm, setProbeNm] = useState<number | null>(null);
  const [lockedLine, setLockedLine] = useState<SpectralLine | null>(null);

  // Mystery Identification state
  const [mysterySeed, setMysterySeed] = useState(2);
  const [mysteryGuess, setMysteryGuess] = useState<number | null>(null);
  const [mysteryScore, setMysteryScore] = useState({ correct: 0, total: 0 });

  const mysteryChallenge = useMemo(() => {
    const idx = (mysterySeed * 5 + 3) % MYSTERY_POOL.length;
    const targetNum = MYSTERY_POOL[idx];
    const optionsSet = new Set<number>([targetNum]);
    let step = 1;
    while (optionsSet.size < 4) {
      optionsSet.add(MYSTERY_POOL[(idx + step * 3) % MYSTERY_POOL.length]);
      step += 1;
    }
    return {
      targetEl: ELEMENT_BY_NUMBER.get(targetNum) ?? ELEMENTS[0],
      options: Array.from(optionsSet).sort((a, b) => a - b),
    };
  }, [mysterySeed]);

  // Default to a classic discharge gas (Neon #10) or flame metal (Sodium #11) when switching if current element isn't highlighted
  const handleSwitchMode = (mode: ApparatusMode) => {
    setApparatusMode(mode);
    setIsEnergized(true);
    if (mode === 'discharge' && !DISCHARGE_TUBES.some((t) => t.number === selectedElement.number)) {
      const neon = ELEMENT_BY_NUMBER.get(10);
      if (neon) onSelectElement(neon);
    } else if (mode === 'flame' && !FLAME_SAMPLES.some((t) => t.number === selectedElement.number)) {
      const sodium = ELEMENT_BY_NUMBER.get(11);
      if (sodium) onSelectElement(sodium);
    } else if (mode === 'mystery') {
      setMysteryGuess(null);
    }
  };

  const activeSubject = apparatusMode === 'mystery' ? mysteryChallenge.targetEl : selectedElement;
  const profile = useMemo(() => getElementSpectrum(activeSubject), [activeSubject]);
  const compareElement = compareNumber ? ELEMENT_BY_NUMBER.get(compareNumber) ?? null : null;
  const compareProfile = useMemo(
    () => (compareElement ? getElementSpectrum(compareElement) : null),
    [compareElement]
  );

  React.useEffect(() => {
    const strongest = [...profile.lines].sort((a, b) => b.intensity - a.intensity)[0] ?? null;
    setLockedLine(strongest);
  }, [activeSubject.number]);

  const sortedByIntensity = useMemo(
    () => [...profile.lines].sort((a, b) => b.intensity - a.intensity),
    [profile.lines]
  );
  const dominantLine = sortedByIntensity[0] ?? profile.lines[0];
  const activeLine = lockedLine ?? dominantLine;

  const activeIsFlame = apparatusMode === 'flame';

  const glowRgb = useMemo(
    () => getObservedEmissionRgb(profile, activeIsFlame ? 'flame' : 'discharge'),
    [profile, activeIsFlame]
  );
  const glowCss = `rgb(${glowRgb[0]}, ${glowRgb[1]}, ${glowRgb[2]})`;

  const displayNm = probeNm ?? activeLine?.wavelengthNm ?? 589.0;
  const displayEv = wavelengthToEnergyEv(displayNm);
  const displayThz = wavelengthToFrequencyThz(displayNm);

  const nmToPercent = (nm: number) => ((nm - MIN_NM) / (MAX_NM - MIN_NM)) * 94 + 3;

  const handleSpectroMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    const clampedPct = Math.max(3, Math.min(97, pct));
    const nm = MIN_NM + ((clampedPct - 3) / 94) * (MAX_NM - MIN_NM);
    setProbeNm(Number(nm.toFixed(1)));
  };

  const handleSpectroClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isEnergized) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((e.clientX - rect.left) / rect.width) * 100;
    const clickNm = MIN_NM + ((Math.max(3, Math.min(97, pct)) - 3) / 94) * (MAX_NM - MIN_NM);
    let nearest: SpectralLine | null = null;
    let best = 16;
    for (const ln of profile.lines) {
      const dist = Math.abs(ln.wavelengthNm - clickNm);
      if (dist < best) {
        best = dist;
        nearest = ln;
      }
    }
    if (nearest) setLockedLine(nearest);
  };

  const handleMysteryPick = (num: number) => {
    if (mysteryGuess !== null) return;
    setMysteryGuess(num);
    setMysteryScore((prev) => ({
      correct: prev.correct + (num === mysteryChallenge.targetEl.number ? 1 : 0),
      total: prev.total + 1,
    }));
  };

  return (
    <div className="h-full w-full overflow-hidden flex flex-col gap-2.5 p-2.5 sm:p-3">
      {/* Framed Top Mode & Control Bar */}
      <div className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/90 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80"
            role="group"
            aria-label="Emission lab mode"
          >
            <button
              type="button"
              aria-pressed={apparatusMode === 'discharge'}
              onClick={() => handleSwitchMode('discharge')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                apparatusMode === 'discharge'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Gas Discharge Tubes</span>
            </button>
            <button
              type="button"
              aria-pressed={apparatusMode === 'flame'}
              onClick={() => handleSwitchMode('flame')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                apparatusMode === 'flame'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <Flame className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Flame Tests</span>
            </button>
            <button
              type="button"
              aria-pressed={apparatusMode === 'mystery'}
              onClick={() => handleSwitchMode('mystery')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                apparatusMode === 'mystery'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unknown Gas Mystery</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pl-2 border-l border-slate-200 dark:border-slate-700">
          {apparatusMode !== 'mystery' && (
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
              <span className="font-semibold whitespace-nowrap">Compare:</span>
              <select
                value={compareNumber ?? ''}
                onChange={(e) => setCompareNumber(e.target.value ? Number(e.target.value) : null)}
                aria-label="Compare second tube spectrum"
                className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 text-xs font-semibold cursor-pointer"
              >
                <option value="">None (Single Tube)</option>
                {DISCHARGE_TUBES.map((t) => {
                  const el = ELEMENT_BY_NUMBER.get(t.number)!;
                  return (
                    <option key={t.number} value={t.number}>
                      {el.symbol} — {el.name}
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          {activeSubject.number === 1 && apparatusMode !== 'mystery' && (
            <button
              type="button"
              onClick={onOpenHydrogenQuantum}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-indigo-300 dark:border-cyan-700 bg-indigo-50 dark:bg-cyan-950/60 text-xs font-semibold text-indigo-800 dark:text-cyan-200 hover:bg-indigo-100 dark:hover:bg-cyan-900/60 whitespace-nowrap cursor-pointer"
            >
              <span>Bohr Model</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenSpectraForElement(activeSubject)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
            <span>Open in Spectra</span>
          </button>
        </div>
      </div>

      {/* Main 12-Column Zero-Scrollbar Workspace */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-hidden">
        {/* LEFT RACK: Tube / Salt Selector or Mystery Quiz */}
        <aside className="lg:col-span-4 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 flex flex-col justify-between gap-2.5 overflow-hidden">
          {apparatusMode === 'mystery' ? (
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    Identify the Unknown Lamp
                  </h2>
                  <span className="text-xs font-mono tabular-nums font-bold text-indigo-700 dark:text-cyan-400">
                    Score: {mysteryScore.correct}/{mysteryScore.total}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Observe the tube color and inspect the diffraction line wavelengths on the right to identify the gas or vapor.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {mysteryChallenge.options.map((num) => {
                  const el = ELEMENT_BY_NUMBER.get(num)!;
                  const isPicked = mysteryGuess === num;
                  const isCorrect = num === mysteryChallenge.targetEl.number;
                  let cls =
                    'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238]/70 hover:border-indigo-400 text-slate-900 dark:text-slate-100';
                  if (mysteryGuess !== null) {
                    if (isCorrect) {
                      cls =
                        'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-100';
                    } else if (isPicked) {
                      cls =
                        'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-900 dark:text-rose-100';
                    }
                  }
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleMysteryPick(num)}
                      className={`px-3 py-2.5 rounded-lg border text-left transition-colors flex items-center justify-between gap-2 ${cls}`}
                    >
                      <div>
                        <div className="text-sm font-bold">
                          {el.symbol} — {el.name}
                        </div>
                        <div className="text-xs font-mono text-slate-500 dark:text-slate-300">
                          Z={el.number} · {CATEGORY_META[el.category].label}
                        </div>
                      </div>
                      {mysteryGuess !== null && isCorrect && (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      {mysteryGuess !== null && isPicked && !isCorrect && (
                        <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {mysteryGuess !== null
                    ? `${mysteryChallenge.targetEl.name}: dominant peak at ${dominantLine.wavelengthNm.toFixed(1)} nm`
                    : `Hint: strongest line near ${dominantLine.wavelengthNm.toFixed(1)} nm`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMysteryGuess(null);
                    setMysterySeed((s) => s + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Next Tube</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 shrink-0">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                    {activeIsFlame ? 'Flame Test Metal Salts' : 'Gas Discharge Tube Rack'}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {activeIsFlame
                      ? 'Dip a clean wire loop into each chloride salt.'
                      : 'Select a sealed low-pressure glass tube to energize.'}
                  </p>
                </div>
              </div>

              {/* Selectable Tube / Flame Cards */}
              <div className="flex-1 min-h-0 grid grid-cols-3 gap-1.5 content-start">
                {(activeIsFlame ? FLAME_SAMPLES : DISCHARGE_TUBES).map((sample) => {
                  const el = ELEMENT_BY_NUMBER.get(sample.number)!;
                  const prof = getElementSpectrum(el);
                  const rgb = getObservedEmissionRgb(prof, activeIsFlame ? 'flame' : 'discharge');
                  const active = selectedElement.number === sample.number;
                  return (
                    <button
                      key={sample.number}
                      type="button"
                      onClick={() => onSelectElement(el)}
                      className={`p-2 rounded-lg border text-left transition-all flex flex-col justify-between gap-1 ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-cyan-950/70 ring-1 ring-indigo-500/40'
                          : 'border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#182238]/60 hover:border-indigo-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-sm font-bold font-mono text-slate-900 dark:text-slate-50">
                          {el.symbol}
                        </span>
                        <span
                          className="w-3 h-3 rounded-full border border-white/40 shrink-0"
                          style={{
                            backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
                            boxShadow: active
                              ? `0 0 8px rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.9)`
                              : undefined,
                          }}
                        />
                      </div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {el.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {activeIsFlame ? sample.tag : sample.colorHint}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Any Element Override Selector */}
              <div className="shrink-0 pt-2 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-2">
                <label
                  htmlFor="tube-any-element"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  Any Element:
                </label>
                <select
                  id="tube-any-element"
                  value={selectedElement.number}
                  onChange={(e) => {
                    const el = ELEMENT_BY_NUMBER.get(Number(e.target.value));
                    if (el) onSelectElement(el);
                  }}
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#080C15] text-slate-900 dark:text-slate-100 text-xs font-medium"
                >
                  {ELEMENTS.map((el) => (
                    <option key={el.number} value={el.number}>
                      {el.number}. {el.symbol} — {el.name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </aside>

        {/* RIGHT STAGE: Authentic Darkroom Apparatus + Diffraction Grating + Live Spectroscope */}
        <section className="lg:col-span-8 flex flex-col gap-2.5 min-h-0 overflow-hidden">
          {/* UPPER HERO: Optical Darkroom Apparatus */}
          <div className="flex-[13] min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2.5 sm:p-3 flex flex-col gap-2 overflow-hidden">
            {/* Apparatus Control Bar */}
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                  {apparatusMode === 'mystery'
                    ? 'Mystery Tube #?'
                    : `${activeSubject.number}. ${activeSubject.name} (${activeSubject.symbol})`}
                </h1>
                <span className="hidden sm:inline text-xs font-mono text-slate-500 dark:text-slate-400">
                  · {activeIsFlame ? 'Bunsen Flame Excitation' : '5,000 V Geissler Discharge'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEnergized((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                    isEnergized
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                      : 'bg-slate-200 dark:bg-[#182238] text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {activeIsFlame
                      ? isEnergized
                        ? 'Burner: Lit'
                        : 'Burner: Off'
                      : isEnergized
                        ? 'High Voltage: ON'
                        : 'Power: OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onInspectElementInTable(activeSubject)}
                  className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 whitespace-nowrap"
                >
                  <span>Orbitals</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Authentic Lab Apparatus SVG inside Optical Darkroom */}
            <div className="flex-1 min-h-0 rounded-lg border border-slate-300 dark:border-slate-800 bg-[#050811] overflow-hidden relative">
              <svg
                viewBox="0 0 760 250"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full select-none block"
                role="img"
                aria-label={`${activeIsFlame ? 'Bunsen flame test' : 'Gas discharge tube'} optical bench`}
              >
                <defs>
                  {/* Plasma Tube Ambient Glow */}
                  <radialGradient id="tube-halo" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={glowCss} stopOpacity="0.65" />
                    <stop offset="55%" stopColor={glowCss} stopOpacity="0.22" />
                    <stop offset="100%" stopColor={glowCss} stopOpacity="0" />
                  </radialGradient>
                  {/* Plasma Inner Capillary Gradient */}
                  <linearGradient id="plasma-core" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={glowCss} stopOpacity="0.85" />
                    <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.95" />
                    <stop offset="100%" stopColor={glowCss} stopOpacity="0.85" />
                  </linearGradient>
                  {/* Glass Tube Cylindrical Shading */}
                  <linearGradient id="glass-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.24" />
                    <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.06" />
                    <stop offset="80%" stopColor="#FFFFFF" stopOpacity="0.03" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.18" />
                  </linearGradient>
                  {/* Bunsen Flame Outer Glow */}
                  <radialGradient id="flame-outer-glow" cx="50%" cy="62%" r="52%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
                    <stop offset="35%" stopColor={glowCss} stopOpacity="0.88" />
                    <stop offset="80%" stopColor={glowCss} stopOpacity="0.3" />
                    <stop offset="100%" stopColor={glowCss} stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Lab Optical Bench Surface */}
                <rect x="0" y="216" width="760" height="34" fill="#0D1422" />
                <line x1="0" y1="216" x2="760" y2="216" stroke="#1E293B" strokeWidth="1.5" />

                {activeIsFlame ? (
                  /* AUTHENTIC BUNSEN BURNER & WIRE LOOP FLAME TEST */
                  <g>
                    {/* Burner Base & Collar */}
                    <path d="M96,216 L176,216 L166,204 L106,204 Z" fill="#334155" stroke="#475569" />
                    <rect x="128" y="140" width="16" height="64" rx="2" fill="#475569" stroke="#64748B" />
                    <rect x="125" y="182" width="22" height="12" rx="2" fill="#1E293B" stroke="#64748B" />
                    <circle cx="136" cy="188" r="3" fill="#0F172A" />
                    {/* Flame Plume when lit */}
                    {isEnergized && (
                      <g>
                        <ellipse cx="136" cy="96" rx="52" ry="64" fill="url(#flame-outer-glow)" />
                        <path
                          d="M136,36 C158,76 160,118 144,140 L128,140 C112,118 114,76 136,36 Z"
                          fill={glowCss}
                          fillOpacity="0.82"
                        />
                        {/* Blue Inner Roaring Cone */}
                        <path
                          d="M136,88 C144,110 144,132 141,140 L131,140 C128,132 128,110 136,88 Z"
                          fill="#38BDF8"
                          fillOpacity="0.85"
                        />
                      </g>
                    )}
                    {/* Nichrome Wire Loop Holding Chloride Salt */}
                    <line x1="40" y1="126" x2="124" y2="102" stroke="#94A3B8" strokeWidth="2.2" />
                    <rect x="20" y="122" width="28" height="10" rx="3" fill="#1E293B" stroke="#475569" />
                    <circle
                      cx="129"
                      cy="100"
                      r="5"
                      fill={isEnergized ? '#FFFFFF' : '#CBD5E1'}
                      stroke="#94A3B8"
                      strokeWidth="1.8"
                    />
                    <text
                      x="136"
                      y="236"
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      Bunsen Burner ({activeSubject.symbol} Salt)
                    </text>
                  </g>
                ) : (
                  /* AUTHENTIC HIGH-VOLTAGE POWER SUPPLY + GEISSLER SPECTRUM TUBE */
                  <g>
                    {/* Power Supply Chassis */}
                    <rect x="34" y="186" width="212" height="30" rx="5" fill="#1E293B" stroke="#475569" strokeWidth="1.4" />
                    {/* Vertical Support Stand & Electrode Holders */}
                    <rect x="64" y="34" width="12" height="152" rx="2" fill="#334155" stroke="#475569" />
                    <rect x="64" y="34" width="90" height="10" rx="3" fill="#334155" stroke="#64748B" />
                    <rect x="64" y="176" width="90" height="10" rx="3" fill="#334155" stroke="#64748B" />

                    {/* Power Switch & HV Status Indicator */}
                    <g
                      onClick={() => setIsEnergized((v) => !v)}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label="Toggle tube power supply"
                    >
                      <rect
                        x="48"
                        y="194"
                        width="44"
                        height="14"
                        rx="3"
                        fill={isEnergized ? '#059669' : '#0F172A'}
                        stroke="#64748B"
                      />
                      <text
                        x="70"
                        y="204"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="8.5"
                        fontWeight="700"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {isEnergized ? '5kV ON' : 'OFF'}
                      </text>
                    </g>
                    <text
                      x="166"
                      y="204"
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="9.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      SPECTRUM POWER SUPPLY
                    </text>

                    {/* Ambient Plasma Glow Halo when Energized */}
                    {isEnergized && (
                      <ellipse cx="144" cy="110" rx="68" ry="82" fill="url(#tube-halo)" />
                    )}

                    {/* Metal Brass Electrode End Caps */}
                    <rect x="132" y="42" width="24" height="16" rx="2" fill="#B45309" stroke="#F59E0B" strokeOpacity="0.6" />
                    <rect x="132" y="162" width="24" height="16" rx="2" fill="#B45309" stroke="#F59E0B" strokeOpacity="0.6" />

                    {/* Pinched-Waist Glass Geissler Capillary Tube Contour */}
                    <path
                      d="M133,58 L155,58 L155,78 C155,86 149,88 149,95 L149,125 C149,132 155,134 155,142 L155,162 L133,162 L133,142 C133,134 139,132 139,125 L139,95 C139,88 133,86 133,78 Z"
                      fill={isEnergized ? glowCss : '#0F172A'}
                      fillOpacity={isEnergized ? 0.55 : 0.75}
                      stroke="rgba(226,232,240,0.45)"
                      strokeWidth="1.5"
                    />
                    {/* Bright Ionized Plasma Capillary Core when Energized */}
                    {isEnergized && (
                      <>
                        <rect x="141" y="76" width="6" height="68" rx="3" fill="url(#plasma-core)" />
                        <ellipse cx="144" cy="68" rx="7" ry="9" fill={glowCss} fillOpacity="0.8" />
                        <ellipse cx="144" cy="152" rx="7" ry="9" fill={glowCss} fillOpacity="0.8" />
                      </>
                    )}
                    {/* Cylindrical Glass Specular Highlight */}
                    <path
                      d="M133,58 L155,58 L155,78 C155,86 149,88 149,95 L149,125 C149,132 155,134 155,142 L155,162 L133,162 L133,142 C133,134 139,132 139,125 L139,95 C139,88 133,86 133,78 Z"
                      fill="url(#glass-sheen)"
                    />

                    <text
                      x="144"
                      y="236"
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {apparatusMode === 'mystery' ? 'Unknown Gas Tube' : `${activeSubject.symbol} Discharge Tube`}
                    </text>
                  </g>
                )}

                {/* OPTICAL PATH: LIGHT RAY -> COLLIMATING SLIT -> DIFFRACTION GRATING -> SEPARATED COLOR RAYS */}
                {isEnergized && (
                  <g>
                    {/* Composite Beam to Slit */}
                    <line
                      x1="158"
                      y1="108"
                      x2="316"
                      y2="108"
                      stroke={glowCss}
                      strokeWidth="14"
                      strokeOpacity="0.16"
                    />
                    <line
                      x1="158"
                      y1="108"
                      x2="316"
                      y2="108"
                      stroke={glowCss}
                      strokeWidth="3.5"
                      strokeOpacity="0.85"
                    />

                    {/* Dispersed Spectral Rays from Grating to Screen */}
                    {sortedByIntensity.slice(0, 7).map((ln, idx) => {
                      const ratio = (ln.wavelengthNm - MIN_NM) / (MAX_NM - MIN_NM);
                      const targetY = 36 + ratio * 150;
                      const col = wavelengthToCssColor(ln.wavelengthNm);
                      return (
                        <line
                          key={idx}
                          x1="444"
                          y1="108"
                          x2="684"
                          y2={targetY}
                          stroke={col}
                          strokeWidth={1.3 + ln.intensity * 1.8}
                          strokeOpacity={0.55 + ln.intensity * 0.45}
                        />
                      );
                    })}
                  </g>
                )}

                {/* Collimating Slit Barrier */}
                <rect x="314" y="48" width="8" height="50" rx="1" fill="#334155" stroke="#64748B" />
                <rect x="314" y="118" width="8" height="50" rx="1" fill="#334155" stroke="#64748B" />
                <text x="318" y="236" textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
                  Slit
                </text>

                {/* Beam from Slit to Grating */}
                {isEnergized && (
                  <line x1="322" y1="108" x2="436" y2="108" stroke={glowCss} strokeWidth="2.8" strokeOpacity="0.9" />
                )}

                {/* Diffraction Grating Element */}
                <rect
                  x="436"
                  y="72"
                  width="10"
                  height="72"
                  rx="2"
                  fill="#1E293B"
                  stroke="#38BDF8"
                  strokeWidth="1.4"
                />
                <text x="441" y="236" textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
                  Diffraction Grating
                </text>

                {/* Vertical Focal Screen Showing Emitted Lines */}
                <rect x="684" y="24" width="16" height="174" rx="3" fill="#030509" stroke="#334155" />
                {isEnergized &&
                  profile.lines.map((ln, idx) => {
                    const ratio = (ln.wavelengthNm - MIN_NM) / (MAX_NM - MIN_NM);
                    const y = 36 + ratio * 150;
                    const col = wavelengthToCssColor(ln.wavelengthNm);
                    return (
                      <line
                        key={idx}
                        x1="686"
                        x2="698"
                        y1={y}
                        y2={y}
                        stroke={col}
                        strokeWidth={1.6 + ln.intensity * 2.2}
                        strokeOpacity={0.6 + ln.intensity * 0.4}
                      />
                    );
                  })}
                <text x="692" y="236" textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
                  Detector
                </text>
              </svg>
            </div>
          </div>

          {/* LOWER STRIP: Real-Time Optical Diffraction Spectroscope + Peak Details */}
          <div className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2.5 sm:p-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                <span>Observed Emission Line Spectrum (380–780 nm)</span>
              </div>

              <div className="flex items-center gap-3 font-mono tabular-nums text-xs">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: isEnergized ? wavelengthToCssColor(displayNm) : '#475569' }}
                  aria-hidden="true"
                />
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {isEnergized ? `${displayNm.toFixed(1)} nm` : 'Powered Off'}
                </span>
                {isEnergized && (
                  <>
                    <span className="text-indigo-700 dark:text-cyan-400 font-semibold">
                      {displayEv.toFixed(2)} eV
                    </span>
                    <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                      {displayThz.toFixed(0)} THz
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Full-Width Interactive Optical Spectroscope */}
            <div className="space-y-1">
              <div
                onMouseMove={handleSpectroMove}
                onMouseLeave={() => setProbeNm(null)}
                onClick={handleSpectroClick}
                className="relative h-12 w-full rounded-lg bg-[#050811] border border-slate-300 dark:border-slate-700 overflow-hidden cursor-crosshair select-none"
              >
                {isEnergized ? (
                  profile.lines.map((ln, idx) => {
                    const leftPct = nmToPercent(ln.wavelengthNm);
                    const col = wavelengthToCssColor(ln.wavelengthNm);
                    const locked = activeLine?.wavelengthNm === ln.wavelengthNm;
                    return (
                      <div
                        key={idx}
                        style={{
                          left: `${leftPct}%`,
                          backgroundColor: col,
                          opacity: 0.45 + ln.intensity * 0.55,
                          boxShadow: `0 0 ${locked ? 10 : 6}px ${col}`,
                          width: locked ? '4px' : `${1.5 + ln.intensity * 2}px`,
                        }}
                        className="absolute inset-y-0 -translate-x-1/2 pointer-events-none"
                      />
                    );
                  })
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs font-mono text-slate-500">
                    Turn ON power or light the burner to observe emission lines
                  </div>
                )}

                {isEnergized && probeNm !== null && (
                  <div
                    style={{ left: `${nmToPercent(probeNm)}%` }}
                    className="absolute inset-y-0 w-px bg-white/75 pointer-events-none"
                  />
                )}
              </div>

              {/* Optional Comparison Tube Strip */}
              {compareElement && compareProfile && apparatusMode !== 'mystery' && (
                <div className="relative h-7 w-full rounded-md bg-[#080D1A] border border-slate-300 dark:border-slate-700 overflow-hidden">
                  <span className="absolute left-2 top-1 text-[10px] font-mono text-slate-400 z-10 pointer-events-none">
                    Compare: {compareElement.symbol}
                  </span>
                  {compareProfile.lines.map((ln, idx) => {
                    const col = wavelengthToCssColor(ln.wavelengthNm);
                    return (
                      <div
                        key={idx}
                        style={{
                          left: `${nmToPercent(ln.wavelengthNm)}%`,
                          backgroundColor: col,
                          opacity: 0.4 + ln.intensity * 0.6,
                          width: `${1.5 + ln.intensity * 1.5}px`,
                        }}
                        className="absolute inset-y-0 -translate-x-1/2 pointer-events-none"
                      />
                    );
                  })}
                </div>
              )}

              {/* Crisp Scale Labels */}
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 px-1">
                <span>380 nm (Violet)</span>
                <span>480</span>
                <span>580</span>
                <span>680</span>
                <span>780 nm (Red)</span>
              </div>
            </div>

            {/* Scientific Note + Clickable Dominant Peaks */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-700/80">
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                {apparatusMode === 'mystery' && mysteryGuess === null
                  ? 'Mystery gas energized — match the peak lines and glow color on the left.'
                  : profile.flameOrDischargeNote}
              </p>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {sortedByIntensity.slice(0, 4).map((ln, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setLockedLine(ln)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-xs font-mono tabular-nums transition-colors ${
                      activeLine?.wavelengthNm === ln.wavelengthNm
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-cyan-950 text-indigo-800 dark:text-cyan-200 font-bold'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-xs shrink-0"
                      style={{ backgroundColor: wavelengthToCssColor(ln.wavelengthNm) }}
                    />
                    <span>{ln.wavelengthNm.toFixed(1)} nm</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
