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
  SpectralLine,
  wavelengthToCssColor,
  wavelengthToEnergyEv,
  wavelengthToFrequencyThz,
} from '../data/spectra';
import { ChemicalElement } from '../types/chemistry';
import {
  getEmissionVisualPalette,
  MiniEmissionIcon,
  OpticalBenchStage,
} from './OpticalBenchStage';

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

              {/* Selectable Tube / Flame Cards with Miniature Glowing Tube/Flame Previews */}
              <div className="flex-1 min-h-0 grid grid-cols-3 gap-1.5 content-start">
                {(activeIsFlame ? FLAME_SAMPLES : DISCHARGE_TUBES).map((sample) => {
                  const el = ELEMENT_BY_NUMBER.get(sample.number)!;
                  const prof = getElementSpectrum(el);
                  const mode = activeIsFlame ? 'flame' : 'discharge';
                  const pal = getEmissionVisualPalette(el.number, prof, mode);
                  const active = selectedElement.number === sample.number;
                  return (
                    <button
                      key={sample.number}
                      type="button"
                      onClick={() => onSelectElement(el)}
                      className={`p-2 rounded-lg border text-left transition-all flex items-center justify-between gap-1.5 cursor-pointer ${
                        active
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-[#13223A] ring-1 ring-indigo-500/40'
                          : 'border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#141D30] hover:border-indigo-400'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-extrabold font-mono text-slate-900 dark:text-slate-50 leading-tight">
                          {el.symbol}
                        </div>
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                          {el.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {activeIsFlame ? sample.tag : sample.colorHint}
                        </div>
                      </div>
                      <div className="w-6 h-8 rounded-md bg-[#060A13] border border-slate-700/70 flex items-center justify-center shrink-0">
                        <MiniEmissionIcon palette={pal} mode={mode} active={active} />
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

            {/* Photorealistic Darkroom Optical Bench & Spectrum Tube / Burner Stage */}
            <OpticalBenchStage
              activeSubject={activeSubject}
              profile={profile}
              sortedByIntensity={sortedByIntensity}
              activeIsFlame={activeIsFlame}
              isMystery={apparatusMode === 'mystery'}
              isEnergized={isEnergized}
              onToggleEnergized={() => setIsEnergized((v) => !v)}
            />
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
