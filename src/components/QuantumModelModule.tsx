import React, { useEffect, useMemo, useState } from 'react';
import {
  Atom,
  Binary,
  BookOpen,
  Compass,
  Layers,
  Minus,
  Plus,
  Sparkles,
} from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from '../data/elements';
import { CATEGORY_META } from '../data/groups';
import {
  buildElementOrbitalBoxes,
  generateOrbitalCloudDots,
  HIGH_SCHOOL_ATOM_PRESETS,
  mapElementToQuantumOrbitalId,
  QUANTUM_ORBITALS,
  QuantumOrbitalId,
  QuantumOrbitalSpec,
  SUBSHELL_GUIDE,
  summarizeAtomOrbitals,
} from '../data/quantumOrbitals';
import { ChemicalElement, OrbitalBlock } from '../types/chemistry';
import { QuantumAtom3DView } from './QuantumAtom3DView';
import { SlideDrawer } from './SlideDrawer';

type QuantumTab = 'atom3d' | 'shapes' | 'concepts' | 'comparison';
type CloudViewMode = 'probability' | 'phase' | 'duality';
type ProbeMode = 'red' | 'balanced' | 'gamma';

interface QuantumModelModuleProps {
  selectedElement: ChemicalElement;
  onSelectElement: (el: ChemicalElement) => void;
  onOpenBohrModule: () => void;
  onOpenWaveDualityModule?: () => void;
  isDark: boolean;
}

/**
 * Clean geometric SVG guide for s, p, d, f orbital shapes
 */
const SubshellGeometrySvg: React.FC<{ block: OrbitalBlock }> = ({ block }) => {
  switch (block) {
    case 's':
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full select-none">
          <defs>
            <radialGradient id="orb-s-grad" cx="38%" cy="34%" r="65%">
              <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#0891B2" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#164E63" stopOpacity="0.25" />
            </radialGradient>
          </defs>
          <line x1="120" y1="12" x2="120" y2="148" stroke="#475569" strokeDasharray="3 3" strokeOpacity="0.4" />
          <line x1="40" y1="80" x2="200" y2="80" stroke="#475569" strokeDasharray="3 3" strokeOpacity="0.4" />
          <circle cx="120" cy="80" r="52" fill="url(#orb-s-grad)" stroke="#38BDF8" strokeWidth="1.5" />
          <ellipse cx="120" cy="80" rx="52" ry="15" fill="none" stroke="#BAE6FD" strokeOpacity="0.4" strokeDasharray="3 3" />
          <circle cx="120" cy="80" r="3" fill="#FBBF24" />
          <text x="120" y="152" textAnchor="middle" className="fill-slate-400 text-[10px] font-mono">
            1 Spherical Orbital · Holds up to 2 e⁻
          </text>
        </svg>
      );

    case 'p':
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full select-none">
          {[
            { label: 'pₓ (Left-Right)', cx: 44, rot: 90, c1: '#818CF8', c2: '#6366F1' },
            { label: 'pᵧ (Tilt)', cx: 120, rot: 42, c1: '#34D399', c2: '#10B981' },
            { label: 'p_z (Up-Down)', cx: 196, rot: 0, c1: '#38BDF8', c2: '#0284C7' },
          ].map((item) => (
            <g key={item.label} transform={`translate(${item.cx}, 74)`}>
              <line x1="-26" y1="0" x2="26" y2="0" stroke="#475569" strokeOpacity="0.35" strokeWidth="1" />
              <line x1="0" y1="-42" x2="0" y2="42" stroke="#475569" strokeOpacity="0.35" strokeWidth="1" />
              <g transform={`rotate(${item.rot})`}>
                <ellipse cx="0" cy="-21" rx="13" ry="20" fill={item.c1} fillOpacity="0.72" stroke={item.c1} strokeWidth="1.2" />
                <ellipse cx="0" cy="21" rx="13" ry="20" fill={item.c2} fillOpacity="0.65" stroke={item.c1} strokeWidth="1.2" />
              </g>
              <circle cx="0" cy="0" r="2.5" fill="#FBBF24" />
              <text x="0" y="64" textAnchor="middle" className="fill-slate-300 text-[9.5px] font-mono font-semibold">
                {item.label}
              </text>
            </g>
          ))}
        </svg>
      );

    case 'd':
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full select-none">
          <g transform="translate(68, 76)">
            <line x1="-46" y1="0" x2="46" y2="0" stroke="#475569" strokeOpacity="0.4" />
            <line x1="0" y1="-46" x2="0" y2="46" stroke="#475569" strokeOpacity="0.4" />
            {[45, 135, 225, 315].map((deg, i) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <ellipse
                  cx="0"
                  cy="-24"
                  rx="10"
                  ry="20"
                  fill={i % 2 === 0 ? '#F59E0B' : '#FB923C'}
                  fillOpacity="0.72"
                  stroke="#FBBF24"
                  strokeWidth="1.1"
                />
              </g>
            ))}
            <circle cx="0" cy="0" r="2.5" fill="#FBBF24" />
            <text x="0" y="64" textAnchor="middle" className="fill-slate-300 text-[10px] font-mono">
              4 Cloverleaf Orbitals
            </text>
          </g>

          <g transform="translate(174, 76)">
            <line x1="-42" y1="0" x2="42" y2="0" stroke="#475569" strokeOpacity="0.4" />
            <line x1="0" y1="-46" x2="0" y2="46" stroke="#475569" strokeOpacity="0.4" />
            <ellipse cx="0" cy="-24" rx="11" ry="21" fill="#F59E0B" fillOpacity="0.75" stroke="#FBBF24" strokeWidth="1.1" />
            <ellipse cx="0" cy="24" rx="11" ry="21" fill="#F59E0B" fillOpacity="0.75" stroke="#FBBF24" strokeWidth="1.1" />
            <ellipse cx="0" cy="0" rx="28" ry="9" fill="none" stroke="#FDBA74" strokeWidth="6" strokeOpacity="0.75" />
            <circle cx="0" cy="0" r="2.5" fill="#FBBF24" />
            <text x="0" y="64" textAnchor="middle" className="fill-slate-300 text-[10px] font-mono">
              1 Dumbbell + Ring
            </text>
          </g>
        </svg>
      );

    case 'f':
    default:
      return (
        <svg viewBox="0 0 240 160" className="w-full h-full select-none">
          <g transform="translate(120, 76)">
            <line x1="-70" y1="0" x2="70" y2="0" stroke="#475569" strokeOpacity="0.4" />
            <line x1="0" y1="-55" x2="0" y2="55" stroke="#475569" strokeOpacity="0.4" />
            {[0, 60, 120, 180, 240, 300].map((deg, idx) => (
              <g key={deg} transform={`rotate(${deg})`}>
                <ellipse
                  cx="0"
                  cy="-29"
                  rx="8.5"
                  ry="20"
                  fill={idx % 2 === 0 ? '#E879F9' : '#C084FC'}
                  fillOpacity="0.72"
                  stroke="#F0ABFC"
                  strokeWidth="1.1"
                />
              </g>
            ))}
            <circle cx="0" cy="0" r="3" fill="#FBBF24" />
            <text x="0" y="66" textAnchor="middle" className="fill-slate-300 text-[10px] font-mono">
              7 Multi-Lobe Orbitals · Holds up to 14 e⁻
            </text>
          </g>
        </svg>
      );
  }
};

export const QuantumModelModule: React.FC<QuantumModelModuleProps> = ({
  selectedElement,
  onSelectElement,
  onOpenBohrModule,
  onOpenWaveDualityModule,
  isDark,
}) => {
  const [activeTab, setActiveTab] = useState<QuantumTab>('atom3d');
  const [mathDrawerOpen, setMathDrawerOpen] = useState<boolean>(false);

  // 3D Orbital Atom builder states
  const [electronStep, setElectronStep] = useState<number>(selectedElement.number);
  const [valenceOnly, setValenceOnly] = useState<boolean>(false);
  const [focusedSubshell, setFocusedSubshell] = useState<string | null>(null);

  // Conceptual Schrödinger / Shapes states
  const [selectedOrbitalId, setSelectedOrbitalId] = useState<QuantumOrbitalId>(() =>
    mapElementToQuantumOrbitalId(selectedElement)
  );
  const [cloudView, setCloudView] = useState<CloudViewMode>('duality');
  const [selectedSubshell, setSelectedSubshell] = useState<OrbitalBlock>(selectedElement.block);
  const [dualityPingStep, setDualityPingStep] = useState<number>(18);

  // Conceptual Heisenberg states (slider 1..100: 10 = wide blurry spot, 90 = tight pinpoint spot)
  const [zoomTightness, setZoomTightness] = useState<number>(68);
  const [probeMode, setProbeMode] = useState<ProbeMode>('gamma');

  // Sync step count when element changes from Periodic Table or dropdown
  useEffect(() => {
    setElectronStep(selectedElement.number);
    setFocusedSubshell(null);
    setSelectedOrbitalId(mapElementToQuantumOrbitalId(selectedElement));
    setSelectedSubshell(selectedElement.block);
  }, [selectedElement.number, selectedElement.block]);

  // Animate particle detections emerging from the standing probability wave when in Wave + Particle mode
  useEffect(() => {
    if (activeTab !== 'concepts' || cloudView !== 'duality') return;
    const timer = window.setInterval(() => {
      setDualityPingStep((prev) => (prev >= 80 ? 12 : prev + 2));
    }, 180);
    return () => window.clearInterval(timer);
  }, [activeTab, cloudView]);

  const activeOrbital: QuantumOrbitalSpec = useMemo(
    () => QUANTUM_ORBITALS.find((o) => o.id === selectedOrbitalId) ?? QUANTUM_ORBITALS[0],
    [selectedOrbitalId]
  );

  const cloudDots = useMemo(
    () => generateOrbitalCloudDots(activeOrbital, 480),
    [activeOrbital]
  );

  const elementSubshells = useMemo(
    () => buildElementOrbitalBoxes(selectedElement.number, electronStep),
    [selectedElement.number, electronStep]
  );

  const visibleSubshells = useMemo(() => {
    if (elementSubshells.length <= 6) {
      return { skipped: [] as typeof elementSubshells, shown: elementSubshells };
    }
    return {
      skipped: elementSubshells.slice(0, elementSubshells.length - 6),
      shown: elementSubshells.slice(-6),
    };
  }, [elementSubshells]);

  const atomSummary = useMemo(
    () => summarizeAtomOrbitals(selectedElement, elementSubshells, electronStep),
    [selectedElement, elementSubshells, electronStep]
  );

  // Conceptual Heisenberg wave visualization derived from zoomTightness (10..95)
  const deltaXNm = useMemo(() => 0.72 - (zoomTightness / 100) * 0.65, [zoomTightness]);
  const heisenbergWaves = useMemo(() => {
    const sigmaX = deltaXNm * 115;
    const sigmaK = 0.08 / Math.max(0.05, deltaXNm);

    const packetPts: string[] = [];
    for (let i = 0; i <= 150; i++) {
      const x = 20 + (i / 150) * 320;
      const dx = x - 180;
      const env = Math.exp(-(dx * dx) / (2 * sigmaX * sigmaX));
      const carrier =
        0.72 * Math.cos(0.22 * dx) + 0.28 * Math.cos((0.22 + sigmaK * 0.12) * dx);
      const y = 60 - env * carrier * 42;
      packetPts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }

    return {
      packet: packetPts.join(' '),
      positionClarity: zoomTightness,
      speedUncertainty: Math.min(98, Math.max(8, 105 - zoomTightness)),
    };
  }, [deltaXNm, zoomTightness]);

  const activeSubshellMeta =
    SUBSHELL_GUIDE.find((s) => s.block === selectedSubshell) ?? SUBSHELL_GUIDE[0];

  const handleChooseElement = (el: ChemicalElement) => {
    onSelectElement(el);
    setElectronStep(el.number);
    setFocusedSubshell(null);
    setSelectedOrbitalId(mapElementToQuantumOrbitalId(el));
    setSelectedSubshell(el.block);
  };

  return (
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2">
      {/* Top Lab Toolbar */}
      <header className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/90 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 whitespace-nowrap mr-1">
            Quantum Atom &amp; 3D Orbitals
          </h1>

          {/* 4 Scaffolded High-School Tabs */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80"
            role="tablist"
            aria-label="Quantum model sections"
          >
            {(
              [
                { id: 'atom3d', label: '3D Atom Orbitals', icon: Atom },
                { id: 'shapes', label: 'Orbital Shapes (s,p,d,f)', icon: Layers },
                { id: 'concepts', label: 'Schrödinger & Heisenberg', icon: Compass },
                { id: 'comparison', label: 'Bohr vs Quantum', icon: Binary },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Controls: Element Selector + Optional Math Support + Bohr Lab */}
        <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-slate-200 dark:border-slate-700">
          <select
            aria-label="Select element for 3D orbital atom"
            value={selectedElement.number}
            onChange={(e) => {
              const el = ELEMENT_BY_NUMBER.get(Number(e.target.value));
              if (el) handleChooseElement(el);
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            {ELEMENTS.map((el) => (
              <option key={el.number} value={el.number}>
                {el.number}. {el.symbol} — {el.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setMathDrawerOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-indigo-700 dark:text-cyan-300 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Math / AP Support</span>
            <span className="md:hidden">Math</span>
          </button>

          <button
            type="button"
            onClick={onOpenBohrModule}
            className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
            <span>Bohr Lab</span>
          </button>
        </div>
      </header>

      {/* Main Content Stage (Zero Scrollbars) */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {/* TAB 1: INTERACTIVE 3D ORBITAL ATOM BUILDER */}
        {activeTab === 'atom3d' && (
          <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-2 overflow-hidden">
            {/* Left 7 Cols: Live 3D Atom with Electrons inside 3D Orbitals */}
            <section className="lg:col-span-7 flex flex-col gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 overflow-hidden">
              {/* Top Quick Presets + Valence Filter */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-0.5">
                    Try:
                  </span>
                  {HIGH_SCHOOL_ATOM_PRESETS.map((preset) => {
                    const el = ELEMENT_BY_NUMBER.get(preset.number);
                    if (!el) return null;
                    const active = selectedElement.number === el.number;
                    return (
                      <button
                        key={preset.number}
                        type="button"
                        onClick={() => handleChooseElement(el)}
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-mono font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400'
                            : 'bg-slate-50 dark:bg-[#182238] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                        }`}
                      >
                        {el.symbol} <span className="opacity-80">{preset.tag}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#182238] text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setValenceOnly(false)}
                    className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                      !valenceOnly
                        ? 'bg-white dark:bg-[#080C15] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    All Orbitals
                  </button>
                  <button
                    type="button"
                    onClick={() => setValenceOnly(true)}
                    className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                      valenceOnly
                        ? 'bg-white dark:bg-[#080C15] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Outer Valence Only
                  </button>
                </div>
              </div>

              {/* Three.js 3D Orbital Atom Canvas */}
              <div className="flex-1 min-h-0">
                <QuantumAtom3DView
                  element={selectedElement}
                  electronCount={electronStep}
                  valenceOnly={valenceOnly}
                  focusedSubshell={focusedSubshell}
                  isDark={isDark}
                />
              </div>

              {/* Step-by-Step Electron Builder Bar */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-800 dark:text-slate-100">
                    Build Atom Step-by-Step:
                  </span>
                  <span className="font-mono font-bold text-indigo-700 dark:text-cyan-400">
                    {electronStep} / {selectedElement.number} e⁻
                  </span>
                </div>

                <div className="flex items-center gap-1.5 flex-1 justify-end max-w-md">
                  <button
                    type="button"
                    onClick={() => setElectronStep((s) => Math.max(1, s - 1))}
                    disabled={electronStep <= 1}
                    aria-label="Remove 1 electron"
                    className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192A] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="range"
                    aria-label="Step through electrons added to 3D orbitals"
                    min={1}
                    max={selectedElement.number}
                    value={electronStep}
                    onChange={(e) => setElectronStep(Number(e.target.value))}
                    className="flex-1 min-w-[90px] accent-indigo-600 dark:accent-cyan-400 cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setElectronStep((s) => Math.min(selectedElement.number, s + 1))
                    }
                    disabled={electronStep >= selectedElement.number}
                    aria-label="Add 1 electron"
                    className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192A] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  {electronStep < selectedElement.number && (
                    <button
                      type="button"
                      onClick={() => setElectronStep(selectedElement.number)}
                      className="px-2 py-0.5 rounded bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 text-[11px] font-semibold cursor-pointer"
                    >
                      Full Atom
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Right 5 Cols: Plain-English Atom Guide + Clickable Orbital Boxes */}
            <aside className="lg:col-span-5 flex flex-col gap-2 min-h-0 overflow-hidden">
              <div className="rounded-xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-10 h-10 rounded-lg border flex flex-col items-center justify-center font-mono shrink-0 ${
                        CATEGORY_META[selectedElement.category].tileClasses
                      }`}
                    >
                      <span className="text-[9px] leading-none opacity-75">
                        {selectedElement.number}
                      </span>
                      <span className="text-sm font-bold leading-tight">
                        {selectedElement.symbol}
                      </span>
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                        {selectedElement.name}
                      </h2>
                      <div className="text-xs font-mono text-indigo-700 dark:text-cyan-400 truncate">
                        {selectedElement.electronConfig} · {selectedElement.block}-block
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  {atomSummary}
                </p>
              </div>

              {/* Clickable Orbital Boxes (Highlight 3D Orbital on Click) */}
              <div className="flex-1 min-h-0 rounded-xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 p-3 flex flex-col justify-between gap-2 overflow-hidden">
                <div className="flex items-center justify-between gap-2 shrink-0">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      Where the Electrons Sit (Click a subshell to highlight in 3D)
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Each box = 1 3D orbital room (max 2 opposite-spin electrons: ↑↓)
                    </div>
                  </div>
                  {focusedSubshell && (
                    <button
                      type="button"
                      onClick={() => setFocusedSubshell(null)}
                      className="px-2 py-0.5 rounded border border-indigo-300 dark:border-cyan-700 bg-indigo-50 dark:bg-cyan-950/60 text-[11px] font-semibold text-indigo-700 dark:text-cyan-300 cursor-pointer shrink-0"
                    >
                      Show All
                    </button>
                  )}
                </div>

                <div className="flex-1 min-h-0 rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2.5 flex flex-col justify-center gap-2 overflow-hidden">
                  {visibleSubshells.skipped.length > 0 && (
                    <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      Filled Inner Core ({visibleSubshells.skipped.reduce((sum, s) => sum + s.electrons, 0)} e⁻):{' '}
                      {visibleSubshells.skipped.map((s) => `${s.label}(${s.electrons})`).join(' ')}
                    </div>
                  )}

                  <div className="flex flex-wrap items-end gap-2.5">
                    {visibleSubshells.shown.map((sub) => {
                      const isFocused = focusedSubshell === sub.label;
                      return (
                        <button
                          key={sub.label}
                          type="button"
                          onClick={() =>
                            setFocusedSubshell((prev) =>
                              prev === sub.label ? null : sub.label
                            )
                          }
                          className={`text-left space-y-1 p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            isFocused
                              ? 'border-indigo-500 bg-indigo-50/80 dark:border-cyan-400 dark:bg-cyan-950/40'
                              : 'border-transparent hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {sub.label}
                            </span>
                            <span className="text-slate-500">{sub.electrons}e⁻</span>
                          </div>
                          <div className="flex items-center gap-1">
                            {sub.boxes.map((box, bIdx) => (
                              <div
                                key={bIdx}
                                className="w-7 h-8 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#11192A] flex items-center justify-center font-mono text-xs font-bold select-none"
                              >
                                <span className={box.up ? 'text-cyan-500' : 'text-transparent'}>↑</span>
                                <span
                                  className={
                                    box.down
                                      ? 'text-indigo-500 dark:text-pink-400'
                                      : 'text-transparent'
                                  }
                                >
                                  ↓
                                </span>
                              </div>
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3 Plain-English Rules */}
                <div className="shrink-0 grid grid-cols-3 gap-1.5 text-[11px]">
                  <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      1. Lowest First
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                      Inner shells fill first (1s → 2s → 2p → 3s…).
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      2. Max 2 per Box
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                      Each 3D orbital holds at most 2 opposite-spin e⁻.
                    </p>
                  </div>
                  <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      3. Spread Out
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                      1 electron enters each p/d room before pairing.
                    </p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* TAB 2: ORBITAL SHAPES (s, p, d, f) & PERIODIC TABLE CONNECTION */}
        {activeTab === 'shapes' && (
          <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-2 overflow-hidden">
            {/* Left 6 Cols: Interactive Shape Explorer */}
            <section className="lg:col-span-6 flex flex-col gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-3 overflow-hidden">
              <div className="shrink-0 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                    The 4 Atomic Orbital Families (s, p, d, f)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Orbitals are the 3D “rooms” where electrons live inside an atom.
                  </p>
                </div>
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#182238] text-xs font-mono font-bold">
                  {(['s', 'p', 'd', 'f'] as OrbitalBlock[]).map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setSelectedSubshell(b)}
                      className={`px-3 py-1 rounded cursor-pointer ${
                        selectedSubshell === b
                          ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 min-h-0 rounded-xl bg-[#050812] border border-slate-800 p-2 flex items-center justify-center overflow-hidden">
                <SubshellGeometrySvg block={activeSubshellMeta.block} />
              </div>

              <div className="shrink-0 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2">
                  <div className="text-[10px] text-slate-500">Shape</div>
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    {activeSubshellMeta.shapeLabel}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2">
                  <div className="text-[10px] text-slate-500">Capacity</div>
                  <div className="font-bold font-mono text-indigo-700 dark:text-cyan-400">
                    {activeSubshellMeta.orbitalCount} room
                    {activeSubshellMeta.orbitalCount > 1 ? 's' : ''} ·{' '}
                    {activeSubshellMeta.maxElectrons} e⁻ max
                  </div>
                </div>
                <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2">
                  <div className="text-[10px] text-slate-500">Periodic Table</div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {activeSubshellMeta.tableGroups}
                  </div>
                </div>
              </div>

              <p className="shrink-0 text-xs text-slate-600 dark:text-slate-300 leading-snug">
                {activeSubshellMeta.simpleRule}
              </p>
            </section>

            {/* Right 6 Cols: How Orbitals Stack Into Energy Levels */}
            <section className="lg:col-span-6 flex flex-col justify-between gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-3 overflow-hidden">
              <div className="space-y-1">
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                  How Shells Stack Orbitals Inside the Atom
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Higher energy levels get larger AND unlock more orbital shapes—explaining why Periodic Table rows hold 2, 8, 18, and 32 elements!
                </p>
              </div>

              <div className="flex-1 min-h-0 flex flex-col justify-center gap-2">
                {[
                  { level: 'Level 1 (Row 1)', subshells: '1s', cap: '2 e⁻ total', note: 'Smallest sphere (H, He)' },
                  { level: 'Level 2 (Row 2)', subshells: '2s + 2p (3 dumbbells)', cap: '8 e⁻ total', note: 'Sphere + X, Y, Z dumbbells (Li → Ne)' },
                  { level: 'Level 3 (Row 3)', subshells: '3s + 3p + 3d (5 clovers)', cap: '18 e⁻ total', note: 'Adds transition metal d-orbitals' },
                  { level: 'Level 4 (Row 4+)', subshells: '4s + 4p + 4d + 4f (7 lobes)', cap: '32 e⁻ total', note: 'Adds bottom-row f-orbitals' },
                ].map((row) => (
                  <div
                    key={row.level}
                    className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {row.level} · <span className="font-mono text-indigo-700 dark:text-cyan-400">{row.subshells}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        {row.note}
                      </div>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-800 dark:text-slate-200 shrink-0">
                      {row.cap}
                    </span>
                  </div>
                ))}
              </div>

              <div className="shrink-0 rounded-lg bg-indigo-50/70 dark:bg-cyan-950/40 border border-indigo-200 dark:border-cyan-800/60 p-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-indigo-950 dark:text-cyan-100">
                  <strong>{selectedElement.name} ({selectedElement.symbol})</strong> sits in the{' '}
                  <strong>{selectedElement.block}-block</strong>, so its highest-energy electron enters a{' '}
                  <strong>{selectedElement.block}</strong> orbital.
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('atom3d')}
                  className="px-2.5 py-1 rounded-md bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 font-semibold shrink-0 cursor-pointer"
                >
                  View in 3D
                </button>
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: SCHRÖDINGER & HEISENBERG (WAVE-PARTICLE + PROBABILITY CLOUDS) */}
        {activeTab === 'concepts' && (
          <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-2 overflow-hidden">
            {/* Left 6 Cols: Erwin Schrödinger — Standing Wave + Particle Detections */}
            <section className="lg:col-span-6 flex flex-col gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-3 overflow-hidden">
              <div className="shrink-0 flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400">
                    Idea 1 · Erwin Schrödinger (1926)
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                    Not Just a Point Charge: Standing Waves Form Particle Hits
                  </h2>
                </div>
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#182238] text-[11px] font-semibold shrink-0">
                  <button
                    type="button"
                    onClick={() => setCloudView('duality')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      cloudView === 'duality'
                        ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Wave + Particle
                  </button>
                  <button
                    type="button"
                    onClick={() => setCloudView('probability')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      cloudView === 'probability'
                        ? 'bg-white dark:bg-[#080C15] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Cloud Density
                  </button>
                  <button
                    type="button"
                    onClick={() => setCloudView('phase')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      cloudView === 'phase'
                        ? 'bg-white dark:bg-[#080C15] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Wave Peaks (+/−)
                  </button>
                </div>
              </div>

              <div className="shrink-0 flex flex-wrap items-center gap-1">
                {QUANTUM_ORBITALS.slice(0, 8).map((orb) => (
                  <button
                    key={orb.id}
                    type="button"
                    onClick={() => setSelectedOrbitalId(orb.id)}
                    className={`px-2 py-0.5 rounded-md text-xs font-mono font-semibold border cursor-pointer ${
                      activeOrbital.id === orb.id
                        ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400'
                        : 'bg-slate-50 dark:bg-[#182238] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {orb.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 min-h-0 rounded-xl bg-[#050812] border border-slate-800 flex items-center justify-center p-2 overflow-hidden relative">
                <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" className="w-full h-full select-none">
                  <line x1="50" y1="4" x2="50" y2="96" stroke="#1E293B" strokeDasharray="1.2 1.2" strokeWidth="0.35" />
                  <line x1="4" y1="50" x2="96" y2="50" stroke="#1E293B" strokeDasharray="1.2 1.2" strokeWidth="0.35" />

                  {/* Faint standing-wave interference contours in Wave + Particle mode */}
                  {cloudView === 'duality' &&
                    [14, 24, 34, 43].map((r, i) => (
                      <circle
                        key={`wave-ring-${r}`}
                        cx="50"
                        cy="50"
                        r={r}
                        fill="none"
                        stroke={i % 2 === 0 ? '#22D3EE' : '#818CF8'}
                        strokeOpacity="0.18"
                        strokeDasharray="1.6 1.2"
                        strokeWidth="0.45"
                      />
                    ))}

                  {(cloudView === 'duality' ? cloudDots.slice(0, dualityPingStep * 6) : cloudDots).map((d, idx) => {
                    const isLatestPing =
                      cloudView === 'duality' && idx >= Math.max(0, dualityPingStep * 6 - 3);
                    return (
                      <circle
                        key={idx}
                        cx={d.xPct}
                        cy={d.yPct}
                        r={isLatestPing ? 1.15 : d.size * 0.34}
                        fill={
                          isLatestPing
                            ? '#FFFFFF'
                            : cloudView === 'phase'
                              ? d.phase > 0
                                ? '#22D3EE'
                                : '#F472B6'
                              : '#38BDF8'
                        }
                        fillOpacity={isLatestPing ? 0.95 : d.alpha}
                      />
                    );
                  })}
                  <circle cx="50" cy="50" r="1.4" fill="#FBBF24" />
                  <text x="5" y="9" fill="#94A3B8" fontSize="3.3" fontFamily="JetBrains Mono, monospace">
                    {activeOrbital.simpleTitle}
                    {cloudView === 'duality' ? ` · ${dualityPingStep * 6} particle hits` : ''}
                  </text>
                </svg>
              </div>

              <div className="shrink-0 space-y-1.5 text-xs">
                <p className="text-slate-700 dark:text-slate-200 leading-snug">
                  <strong>
                    {cloudView === 'duality'
                      ? 'Wave sets the cloud, particle makes the dot:'
                      : 'What you’re seeing:'}
                  </strong>{' '}
                  {cloudView === 'duality'
                    ? 'Instead of orbiting like a marble point charge, the electron behaves as a 3D standing wave (rings). Each bright flash is a particle detection inside that wave cloud.'
                    : activeOrbital.studentSummary}{' '}
                  {cloudView !== 'duality' && (
                    <span className="text-slate-500 dark:text-slate-400">
                      (Brighter dots = higher chance of finding the electron there. Yellow dot = nucleus.)
                    </span>
                  )}
                </p>
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Found in: {activeOrbital.whereFound}</span>
                  <button
                    type="button"
                    onClick={() => setMathDrawerOpen(true)}
                    className="font-semibold text-indigo-600 dark:text-cyan-400 hover:underline shrink-0 cursor-pointer"
                  >
                    See equation &amp; quantum numbers →
                  </button>
                </div>
              </div>
            </section>

            {/* Right 6 Cols: Werner Heisenberg — Wave vs Particle Trade-Off */}
            <section className="lg:col-span-6 flex flex-col justify-between gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-3 overflow-hidden">
              <div className="space-y-1 shrink-0">
                <div className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400">
                  Idea 2 · Werner Heisenberg (1927)
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                  Wave-Particle Trade-Off: Why Electrons Aren’t Neat Point Tracks
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  Because an electron is a matter wave, squeezing it down to a pinpoint spot forces many wavelengths to collide—making its speed unpredictable. You cannot have both an exact point and an exact speed!
                </p>
              </div>

              {/* Interactive Wave vs Point-Particle Presets */}
              <div className="shrink-0 space-y-2">
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setProbeMode('red');
                      setZoomTightness(22);
                    }}
                    className={`p-2 rounded-lg border text-left cursor-pointer ${
                      probeMode === 'red'
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-cyan-950/40 text-slate-900 dark:text-slate-100'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="font-bold">1. Wave-Like</div>
                    <div className="text-[10px] opacity-80">Wide wave, clear speed</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProbeMode('balanced');
                      setZoomTightness(52);
                    }}
                    className={`p-2 rounded-lg border text-left cursor-pointer ${
                      probeMode === 'balanced'
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-cyan-950/40 text-slate-900 dark:text-slate-100'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="font-bold">2. Atom Orbital</div>
                    <div className="text-[10px] opacity-80">Wave-particle cloud</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProbeMode('gamma');
                      setZoomTightness(88);
                    }}
                    className={`p-2 rounded-lg border text-left cursor-pointer ${
                      probeMode === 'gamma'
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-cyan-950/40 text-slate-900 dark:text-slate-100'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="font-bold">3. Point-Like</div>
                    <div className="text-[10px] opacity-80">Sharp dot, wild speed!</div>
                  </button>
                </div>

                <label className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Squeeze Wave → Point Particle:
                  </span>
                  <input
                    type="range"
                    min={15}
                    max={92}
                    value={zoomTightness}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setZoomTightness(val);
                      setProbeMode(val < 38 ? 'red' : val > 70 ? 'gamma' : 'balanced');
                    }}
                    className="flex-1 max-w-[200px] accent-indigo-600 dark:accent-cyan-400 cursor-pointer"
                  />
                </label>
              </div>

              {/* Wave Packet + Simple Trade-Off Bars */}
              <div className="flex-1 min-h-0 rounded-xl bg-[#050812] border border-slate-800 p-2.5 flex flex-col justify-between gap-2 overflow-hidden">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-cyan-400">
                    Electron Wave Packet ({zoomTightness > 70 ? 'Particle-Spike' : zoomTightness < 38 ? 'Spread Matter Wave' : 'Standing Cloud'})
                  </span>
                  <span className="text-slate-400 hidden sm:inline">
                    Not a fixed point charge
                  </span>
                </div>
                <svg viewBox="0 0 360 110" preserveAspectRatio="xMidYMid meet" className="w-full flex-1 select-none">
                  <line x1="20" y1="60" x2="340" y2="60" stroke="#334155" strokeWidth="1" />
                  <path d={heisenbergWaves.packet} fill="none" stroke="#22D3EE" strokeWidth="2.4" />
                  <circle
                    cx="180"
                    cy="60"
                    r={zoomTightness > 70 ? 4.5 : 2.5}
                    fill="#FBBF24"
                    fillOpacity={zoomTightness > 70 ? 0.95 : 0.45}
                  />
                </svg>

                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-semibold">
                      <span>Position Known (Particle-like)</span>
                      <span className="font-mono text-cyan-400">{heisenbergWaves.positionClarity}%</span>
                    </div>
                    <div className="h-2 rounded bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-cyan-400 transition-all"
                        style={{ width: `${heisenbergWaves.positionClarity}%` }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-semibold">
                      <span>Speed / Path Blur</span>
                      <span className="font-mono text-pink-400">{heisenbergWaves.speedUncertainty}%</span>
                    </div>
                    <div className="h-2 rounded bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-pink-400 transition-all"
                        style={{ width: `${heisenbergWaves.speedUncertainty}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <span>Result: Electrons behave as waves &amp; particles inside 3D orbitals.</span>
                <div className="flex items-center gap-3 shrink-0">
                  {onOpenWaveDualityModule && (
                    <button
                      type="button"
                      onClick={onOpenWaveDualityModule}
                      className="font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
                    >
                      Wave Duality Lab →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setMathDrawerOpen(true)}
                    className="font-semibold text-indigo-600 dark:text-cyan-400 hover:underline cursor-pointer"
                  >
                    See uncertainty formula →
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: BOHR VS QUANTUM MODEL */}
        {activeTab === 'comparison' && (
          <div className="h-full grid grid-cols-1 lg:grid-cols-2 gap-2.5 overflow-hidden">
            {/* Bohr Model Card */}
            <section className="rounded-xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2 overflow-hidden">
              <div>
                <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  Niels Bohr (1913)
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  Bohr Ring Model (Energy Levels)
                </h2>
              </div>

              <div className="flex-1 min-h-0 rounded-lg bg-[#050812] border border-slate-800 flex items-center justify-center p-2">
                <svg viewBox="0 0 220 150" className="w-full h-full max-h-[210px] select-none">
                  {[22, 42, 64].map((r, i) => (
                    <circle key={r} cx="110" cy="75" r={r} fill="none" stroke={i === 1 ? '#38BDF8' : '#334155'} strokeDasharray={i === 1 ? undefined : '3 3'} strokeWidth="1.2" />
                  ))}
                  <circle cx="110" cy="75" r="5" fill="#F59E0B" />
                  <circle cx="152" cy="75" r="4" fill="#38BDF8" />
                  <text x="110" y="143" textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                    Electrons follow flat circular shells (2, 8, 8...)
                  </text>
                </svg>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <p><strong>What it gets right:</strong> Electrons have quantized energy steps and emit specific light colors when dropping between shells.</p>
                <p><strong>Where it falls short:</strong> Assumes exact circular tracks (impossible under Heisenberg’s rule) and misses 3D bonding shapes.</p>
              </div>

              <button
                type="button"
                onClick={onOpenBohrModule}
                className="w-full py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] hover:border-indigo-400 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
              >
                Open Bohr Light &amp; Energy Jump Lab →
              </button>
            </section>

            {/* Quantum Model Card */}
            <section className="rounded-xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2 overflow-hidden">
              <div>
                <div className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400">
                  Schrödinger &amp; Heisenberg (1926–1927)
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  Quantum Orbital Model (Modern Atom)
                </h2>
              </div>

              <div className="flex-1 min-h-0 rounded-lg bg-[#050812] border border-slate-800 flex items-center justify-center p-2">
                <svg viewBox="0 0 220 150" className="w-full h-full max-h-[210px] select-none">
                  <circle cx="110" cy="75" r="30" fill="#06B6D4" fillOpacity="0.22" stroke="#22D3EE" strokeDasharray="3 2" strokeWidth="1" />
                  <ellipse cx="110" cy="46" rx="16" ry="25" fill="#818CF8" fillOpacity="0.45" stroke="#A5B4FC" strokeWidth="1" />
                  <ellipse cx="110" cy="104" rx="16" ry="25" fill="#818CF8" fillOpacity="0.45" stroke="#A5B4FC" strokeWidth="1" />
                  <circle cx="110" cy="75" r="4.5" fill="#F59E0B" />
                  <text x="110" y="143" textAnchor="middle" fill="#94A3B8" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
                    Electrons fill 3D s, p, d, f probability clouds
                  </text>
                </svg>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <p><strong>What it adds:</strong> Replaces flat rings with 3D orbitals (spheres, dumbbells, clovers) that explain real molecule shapes and magnetism.</p>
                <p><strong>Why it matters:</strong> Directly explains the Periodic Table’s s, p, d, f blocks and why elements form specific bonds.</p>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('atom3d')}
                className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white dark:bg-cyan-500 dark:hover:bg-cyan-400 dark:text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Explore {selectedElement.symbol} in 3D Orbitals →
              </button>
            </section>
          </div>
        )}
      </div>

      {/* OPTIONAL ADDITIONAL MATH & AP SUPPORT DRAWER (Hidden unless requested) */}
      <SlideDrawer
        isOpen={mathDrawerOpen}
        onClose={() => setMathDrawerOpen(false)}
        side="right"
        title="Additional Math & AP Quantum Support"
        subtitle="Optional equations & quantum numbers behind the concepts"
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              1. Schrödinger Wave Equation ({activeOrbital.label})
            </div>
            <div className="font-mono text-indigo-700 dark:text-cyan-300">
              ĤΨ = EΨ · {activeOrbital.wavefunctionFormula}
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-snug">
              {activeOrbital.description}
            </p>
            <div className="grid grid-cols-2 gap-1.5 pt-1 font-mono text-[11px]">
              <div className="p-1.5 rounded bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800">
                n = {activeOrbital.n} (Shell) · l = {activeOrbital.l} ({activeOrbital.subshell})
              </div>
              <div className="p-1.5 rounded bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800">
                mₗ = {activeOrbital.ml} · mₛ = ±½
              </div>
              <div className="p-1.5 rounded bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800">
                Radial Nodes: {activeOrbital.radialNodes} (n−l−1)
              </div>
              <div className="p-1.5 rounded bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800">
                Angular Nodes: {activeOrbital.angularNodes} (= l)
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              2. Heisenberg Uncertainty Inequality
            </div>
            <div className="font-mono font-bold text-indigo-700 dark:text-cyan-300">
              Δx · Δp ≥ ℏ / 2 (≈ 5.27 × 10⁻³⁵ J·s)
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-snug">
              Because photon momentum is <strong>p = h / λ</strong>, shorter wavelength probes (smaller Δx) transfer larger uncontrolled momentum kicks (larger Δp).
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2.5 space-y-1">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              3. Formal Electron Configuration Rules
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-snug">
              <strong>Aufbau Principle:</strong> Fill lowest (n + l) subshells first.<br />
              <strong>Pauli Exclusion:</strong> No two electrons in an atom share all 4 quantum numbers (n, l, mₗ, mₛ).<br />
              <strong>Hund’s Rule:</strong> Maximize parallel spins across equal-energy orbitals before pairing.
            </p>
          </div>
        </div>
      </SlideDrawer>
    </div>
  );
};
