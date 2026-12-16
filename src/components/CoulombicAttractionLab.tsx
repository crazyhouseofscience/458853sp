import React, { useMemo, useState } from 'react';
import {
  Atom,
  ChevronRight,
  HelpCircle,
  Info,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from '../data/elements';
import { ChemicalElement } from '../types/chemistry';

interface IonPreset {
  name: string;
  symbol: string;
  atomicNumber: number;
  neutralElectrons: number;
  ionCharge: number;
  radiusPm: number;
  description: string;
}

const ISOELECTRONIC_SERIES: IonPreset[] = [
  {
    name: 'Nitride Ion',
    symbol: 'N³⁻',
    atomicNumber: 7,
    neutralElectrons: 7,
    ionCharge: -3,
    radiusPm: 171,
    description: 'Lowest nuclear charge (Z=7) with 10 electrons. Weakest inward pull -> largest radius in series.',
  },
  {
    name: 'Oxide Ion',
    symbol: 'O²⁻',
    atomicNumber: 8,
    neutralElectrons: 8,
    ionCharge: -2,
    radiusPm: 140,
    description: 'Z=8 with 10 electrons. Higher nuclear charge increases Coulombic pull, shrinking radius.',
  },
  {
    name: 'Fluoride Ion',
    symbol: 'F⁻',
    atomicNumber: 9,
    neutralElectrons: 9,
    ionCharge: -1,
    radiusPm: 133,
    description: 'Z=9 with 10 electrons. Stronger Z_eff contracts electron cloud further.',
  },
  {
    name: 'Neon Atom',
    symbol: 'Ne',
    atomicNumber: 10,
    neutralElectrons: 10,
    ionCharge: 0,
    radiusPm: 69,
    description: 'Neutral noble gas (Z=10, 10 e⁻). Balanced nuclear charge and electron repulsion.',
  },
  {
    name: 'Sodium Ion',
    symbol: 'Na⁺',
    atomicNumber: 11,
    neutralElectrons: 11,
    ionCharge: 1,
    radiusPm: 102,
    description: 'Z=11 with 10 e⁻. Losing valence electron drops principal shell n=3 -> n=2, huge size drop.',
  },
  {
    name: 'Magnesium Ion',
    symbol: 'Mg²⁺',
    atomicNumber: 12,
    neutralElectrons: 12,
    ionCharge: 2,
    radiusPm: 72,
    description: 'Z=12 with 10 e⁻. High nuclear charge (Z=12) pulls the 10 remaining electrons inward tightly.',
  },
  {
    name: 'Aluminum Ion',
    symbol: 'Al³⁺',
    atomicNumber: 13,
    neutralElectrons: 13,
    ionCharge: 3,
    radiusPm: 54,
    description: 'Highest nuclear charge in series (Z=13) with 10 electrons. Strongest Coulombic attraction.',
  },
];

const PARENT_VS_ION_PAIRS = [
  {
    neutralName: 'Sodium (Na)',
    neutralZ: 11,
    neutralRadius: 186,
    ionName: 'Sodium Ion (Na⁺)',
    ionCharge: 1,
    ionRadius: 102,
    explanation: 'Removing the single valence electron in n=3 causes the entire outer shell to vanish, dropping radius by ~45% and increasing effective pull on remaining core electrons.',
  },
  {
    neutralName: 'Magnesium (Mg)',
    neutralZ: 12,
    neutralRadius: 160,
    ionName: 'Magnesium Ion (Mg²⁺)',
    ionCharge: 2,
    ionRadius: 72,
    explanation: 'Losing 2 valence electrons empties the n=3 shell. The 12 protons now pull 10 core electrons, resulting in a very compact cation.',
  },
  {
    neutralName: 'Chlorine (Cl)',
    neutralZ: 17,
    neutralRadius: 99,
    ionName: 'Chloride Ion (Cl⁻)',
    ionCharge: -1,
    ionRadius: 181,
    explanation: 'Adding an electron to the valence shell increases electron-electron repulsion (shielding) while nuclear charge Z=17 remains constant, expanding the cloud.',
  },
];

export const CoulombicAttractionLab: React.FC<{
  selectedElement: ChemicalElement;
  onInspectElementInTable: (el: ChemicalElement) => void;
  isDark: boolean;
}> = ({ selectedElement, onInspectElementInTable, isDark }) => {
  const [activeTab, setActiveTab] = useState<'isoelectronic' | 'parentIon' | 'builder'>('isoelectronic');
  
  const [builderZ, setBuilderZ] = useState<number>(selectedElement.number);
  const [addedElectrons, setAddedElectrons] = useState<number>(0);
  const [removedElectrons, setRemovedElectrons] = useState<number>(0);

  const currentElement = useMemo(() => ELEMENT_BY_NUMBER.get(builderZ) ?? ELEMENTS[0], [builderZ]);
  
  const totalElectrons = Math.max(1, currentElement.number + addedElectrons - removedElectrons);
  const netCharge = currentElement.number - totalElectrons;

  const coreElectrons = useMemo(() => {
    const num = currentElement.number;
    if (num <= 2) return 0;
    if (num <= 10) return 2;
    if (num <= 18) return 10;
    if (num <= 36) return 18;
    return 28;
  }, [currentElement.number]);

  const shielding = coreElectrons + Math.max(0, totalElectrons - coreElectrons - 1) * 0.35;
  const zEff = Math.max(0.5, currentElement.number - shielding);

  const estimatedRadius = useMemo(() => {
    let base = currentElement.atomicRadius ?? (80 + currentElement.number * 0.8);
    if (netCharge > 0) base *= Math.max(0.6, 1 - netCharge * 0.15);
    if (netCharge < 0) base *= Math.min(1.6, 1 + Math.abs(netCharge) * 0.22);
    return Math.round(base);
  }, [currentElement, netCharge]);

  const coulombicForceScore = useMemo(() => {
    const r = Math.max(30, estimatedRadius);
    return Number(((zEff * 10000) / (r * r)).toFixed(1));
  }, [zEff, estimatedRadius]);

  const builderExplanation = useMemo(() => {
    if (netCharge > 0) {
      return 'Cation formation: Fewer electrons mean less electron-electron repulsion and higher Z_eff per electron, pulling the cloud inward.';
    }
    if (netCharge < 0) {
      return 'Anion formation: Extra electrons increase inter-electronic repulsion, expanding the cloud radius.';
    }
    return 'Neutral atom: Standard balance of nuclear charge and electron cloud.';
  }, [netCharge]);

  const chargeLabel = useMemo(() => {
    if (netCharge > 0) {
      return '(+' + netCharge + ')';
    }
    if (netCharge < 0) {
      return '(-' + Math.abs(netCharge) + ')';
    }
    return '';
  }, [netCharge]);

  const chargeDisplay = useMemo(() => {
    if (netCharge > 0) {
      return '+' + netCharge;
    }
    if (netCharge < 0) {
      return String(netCharge);
    }
    return '0 (Neutral)';
  }, [netCharge]);

  const [selectedIso, setSelectedIso] = useState<IonPreset>(ISOELECTRONIC_SERIES[3]);
  const [selectedPairIndex, setSelectedPairIndex] = useState<number>(0);

  return (
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-2 p-2.5 sm:p-3">
      <header className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/90 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-cyan-950/60 border border-indigo-200 dark:border-cyan-800 flex items-center justify-center text-indigo-600 dark:text-cyan-400 font-bold shrink-0">
            <Zap className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
              Coulombic Attraction &amp; Ionic Charge Lab
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
              Model how adding/removing electrons alters <span className="font-mono font-bold text-indigo-600 dark:text-cyan-400">Z_eff</span>, <span className="font-mono font-bold text-indigo-600 dark:text-cyan-400">shielding</span>, and <span className="font-mono font-bold text-indigo-600 dark:text-cyan-400">F ∝ q₁q₂/r²</span>
            </p>
          </div>
        </div>

        <div
          className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-600 rounded-xl"
          role="tablist"
        >
          {[
            { id: 'isoelectronic', label: 'Isoelectronic Series' },
            { id: 'parentIon', label: 'Parent Atom vs Ion' },
            { id: 'builder', label: 'Interactive Ion Builder' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-hidden flex flex-col lg:flex-row gap-2.5">
        {activeTab === 'isoelectronic' && (
          <>
            <div className="lg:w-5/12 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 sm:p-4 flex flex-col gap-2.5 overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
                <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  10-Electron Isoelectronic Series (1s² 2s² 2p⁶)
                </span>
                <span className="text-xs font-mono px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-cyan-950 text-indigo-700 dark:text-cyan-300 font-bold border border-indigo-200 dark:border-cyan-800">
                  Constant Shielding (S=2)
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed font-medium">
                All species below have exactly <span className="font-bold text-indigo-600 dark:text-cyan-400">10 electrons</span> and identical core shielding. Click any to analyze how increasing proton charge (<span className="font-mono font-bold">Z</span>) increases Coulombic attraction and shrinks ionic radius.
              </p>

              <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                {ISOELECTRONIC_SERIES.map((item) => {
                  const isSelected = selectedIso.symbol === item.symbol;
                  return (
                    <button
                      key={item.symbol}
                      type="button"
                      onClick={() => setSelectedIso(item)}
                      className={`w-full flex items-center justify-between p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-50 border-indigo-500 text-indigo-950 dark:bg-cyan-950/60 dark:border-cyan-400 dark:text-cyan-100 font-semibold shadow-xs'
                          : 'bg-slate-50 dark:bg-[#0E1628] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-10 h-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 flex items-center justify-center font-mono font-bold text-sm shadow-xs">
                          {item.symbol}
                        </span>
                        <div>
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">{item.name}</div>
                          <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                            Z = {item.atomicNumber} protons · 10 e⁻
                          </div>
                        </div>
                      </div>
                      <div className="text-right font-mono text-sm font-extrabold text-indigo-700 dark:text-cyan-400">
                        {item.radiusPm} pm
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:w-7/12 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 flex flex-col justify-between gap-3 overflow-y-auto">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl font-black font-mono text-indigo-600 dark:text-cyan-400">
                      {selectedIso.symbol}
                    </span>
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                        {selectedIso.name} (Z = {selectedIso.atomicNumber})
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
                        {selectedIso.description}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="relative h-48 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-center overflow-hidden p-4 shadow-inner">
                  <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:16px_16px]" />
                  <div className="absolute w-32 h-32 rounded-full border border-cyan-500/30 border-dashed animate-spin-slow" />
                  <div
                    className="absolute rounded-full border border-indigo-400/50 transition-all duration-500"
                    style={{ width: `${selectedIso.radiusPm * 1.1}px`, height: `${selectedIso.radiusPm * 1.1}px` }}
                  />

                  <div className="relative z-10 w-14 h-14 rounded-full bg-gradient-to-br from-red-500 to-amber-600 flex flex-col items-center justify-center text-white font-mono text-xs font-bold shadow-lg shadow-red-500/40">
                    <span className="text-sm font-extrabold">{selectedIso.atomicNumber}p⁺</span>
                    <span className="text-[11px] opacity-90">10n⁰</span>
                  </div>

                  <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-xs sm:text-sm font-mono text-cyan-300 bg-slate-900/90 px-3 py-1.5 rounded-lg border border-slate-800">
                    <span>Protons (q₁): <strong className="text-white">{selectedIso.atomicNumber}</strong></span>
                    <span>Radius (r): <strong className="text-amber-400">{selectedIso.radiusPm} pm</strong></span>
                    <span>F ∝ q₁q₂/r²: <strong className="text-emerald-400">{(selectedIso.atomicNumber * 10000 / (selectedIso.radiusPm * selectedIso.radiusPm)).toFixed(1)}</strong></span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#162034] border border-slate-200 dark:border-slate-700">
                    <div className="font-extrabold text-indigo-700 dark:text-cyan-400 mb-1">
                      1. Effective Nuclear Charge (Z_eff)
                    </div>
                    <p className="text-slate-700 dark:text-slate-200 leading-snug">
                      As Z increases from 7 (N³⁻) to 13 (Al³⁺), core shielding stays constant at S=2, causing Z_eff to climb steeply from ~5 to ~11.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#162034] border border-slate-200 dark:border-slate-700">
                    <div className="font-extrabold text-indigo-700 dark:text-cyan-400 mb-1">
                      2. Coulombic Attraction (F ∝ q₁q₂/r²)
                    </div>
                    <p className="text-slate-700 dark:text-slate-200 leading-snug">
                      Higher nuclear charge <span className="font-mono font-bold">q₁</span> exerts a much stronger inward electrostatic pull on the 10 electrons, contracting the electron cloud to 54 pm in Al³⁺.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === 'parentIon' && (
          <div className="flex-1 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 flex flex-col gap-4 overflow-y-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Comparing Neutral Parent Atoms vs Resulting Ions
              </span>
              <div className="flex items-center gap-1.5">
                {PARENT_VS_ION_PAIRS.map((pair, idx) => (
                  <button
                    key={pair.neutralName}
                    type="button"
                    onClick={() => setSelectedPairIndex(idx)}
                    className={`px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer ${
                      selectedPairIndex === idx
                        ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950'
                        : 'bg-slate-50 dark:bg-[#0E1628] border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {pair.neutralName.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const pair = PARENT_VS_ION_PAIRS[selectedPairIndex];
              const ionChargeText = pair.ionCharge > 0 ? '+' + pair.ionCharge : String(pair.ionCharge);
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#141C2E] border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Neutral Parent Atom</span>
                      <span className="font-mono text-xs font-bold text-slate-700 dark:text-slate-300">Z = {pair.neutralZ}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-base font-extrabold text-slate-900 dark:text-white">{pair.neutralName}</span>
                      <span className="font-mono text-sm font-bold text-indigo-600 dark:text-cyan-400">{pair.neutralRadius} pm</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                      Balanced positive nuclear charge and negative electron cloud in outer principal shell <span className="font-mono">n</span>.
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-cyan-950/40 border border-indigo-200 dark:border-cyan-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-700 dark:text-cyan-400">Resulting Ion</span>
                      <span className="font-mono text-xs font-bold text-indigo-700 dark:text-cyan-400">Charge: {ionChargeText}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-base font-extrabold text-slate-900 dark:text-white">{pair.ionName}</span>
                      <span className="font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">{pair.ionRadius} pm</span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                      {pair.explanation}
                    </p>
                  </div>
                </div>
              );
            })()}

            <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold">Core AP Rule:</span> Cations are <strong className="underline">always smaller</strong> than their parent atoms because losing outer electrons reduces principal shell quantum number <span className="font-mono">n</span> and electron-electron repulsion. Anions are <strong className="underline">always larger</strong> because added electrons increase electron-electron repulsion while nuclear charge <span className="font-mono">Z</span> remains constant.
              </div>
            </div>
          </div>
        )}

        {activeTab === 'builder' && (
          <div className="flex-1 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-4 flex flex-col lg:flex-row gap-4 overflow-hidden">
            <div className="lg:w-1/2 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Select Base Element &amp; Modify Electrons
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBuilderZ(11);
                    setAddedElectrons(0);
                    setRemovedElectrons(1);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset to Na⁺</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Select base element"
                  value={builderZ}
                  onChange={(e) => {
                    setBuilderZ(Number(e.target.value));
                    setAddedElectrons(0);
                    setRemovedElectrons(0);
                  }}
                  className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1120] text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                >
                  {ELEMENTS.slice(0, 36).map((el) => (
                    <option key={el.number} value={el.number}>
                      {el.number}. {el.symbol} — {el.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRemovedElectrons((r) => r + 1)}
                  className="p-2.5 rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-xs font-semibold text-red-900 dark:text-red-200 hover:bg-red-100 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Minus className="w-3.5 h-3.5" />
                  <span>Remove e⁻ (Cation +)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAddedElectrons((a) => a + 1)}
                  className="p-2.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add e⁻ (Anion −)</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#162034] border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500 dark:text-slate-400">Total Electrons</div>
                  <div className="text-base font-bold font-mono text-slate-900 dark:text-white">{totalElectrons}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#162034] border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500 dark:text-slate-400">Net Ion Charge</div>
                  <div className="text-base font-bold font-mono text-indigo-600 dark:text-cyan-400">
                    {chargeDisplay}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#162034] border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500 dark:text-slate-400">Effective Charge (Z_eff)</div>
                  <div className="text-base font-bold font-mono text-amber-500">{zEff.toFixed(2)}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#162034] border border-slate-200 dark:border-slate-700">
                  <div className="text-slate-500 dark:text-slate-400">Coulombic Force Score</div>
                  <div className="text-base font-bold font-mono text-emerald-500">{coulombicForceScore}</div>
                </div>
              </div>
            </div>

            <div className="lg:w-1/2 bg-slate-950 rounded-xl border border-slate-800 flex flex-col items-center justify-center p-4 relative overflow-hidden">
              <div className="absolute top-2 left-3 font-mono text-[11px] text-slate-400">
                {currentElement.name} {chargeLabel}
              </div>

              <div className="relative w-36 h-36 rounded-full border border-indigo-500/40 border-dashed flex items-center justify-center">
                <div className="w-12 h-12 rounded-full bg-red-600 text-white font-mono font-bold flex flex-col items-center justify-center shadow-lg shadow-red-600/50 text-xs">
                  <span>{currentElement.number}p⁺</span>
                </div>
              </div>

              <div className="mt-4 text-center">
                <div className="text-xs font-mono text-cyan-300">
                  Estimated Radius: <strong className="text-amber-400">{estimatedRadius} pm</strong>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 max-w-xs">
                  {builderExplanation}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
