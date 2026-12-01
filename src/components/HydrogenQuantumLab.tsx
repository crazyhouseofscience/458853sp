import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Flame,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  ATOMIC_MODELS,
  AtomicModelId,
  buildRelaxationSteps,
  C_NM_THZ,
  computeHydrogenTransition,
  HC_EV_NM,
  HYDROGEN_LEVELS,
  hydrogenLevelEnergy,
  HydrogenTransition,
  IncidentLightMode,
  matchHydrogenAbsorption,
  MONOCHROMATIC_PRESETS,
  photonDisplayColor,
} from '../data/hydrogenQuantum';
import { wavelengthToCssColor } from '../data/spectra';

type SimStage =
  | 'idle'
  | 'incoming'
  | 'jumping'
  | 'excited'
  | 'emitting'
  | 'transmitted'
  | 'bounced'
  | 'ionized';
type MobileTab = 'chamber' | 'levels';

interface ActivePulse {
  id: number;
  lightMode: IncidentLightMode;
  wavelengthNm: number;
  energyEv: number;
  frequencyThz: number;
  startN: number;
  targetN: number | null;
  relaxSteps: HydrogenTransition[];
  outcome: 'absorb' | 'miss' | 'ionize' | 'classical-bounce' | 'classical-smear' | 'classical-collapse';
  headline: string;
  message: string;
}

interface EmittedLineEntry {
  key: string;
  transition: HydrogenTransition;
  count: number;
}

interface HydrogenQuantumLabProps {
  selectedModel: AtomicModelId;
  onSelectModel: (model: AtomicModelId) => void;
}

const UV_POOL = [102.57, 121.57, 97.25, 94.97];
const VIS_POOL = [656.47, 486.27, 434.17, 532.0];
const WHITE_POOL = [102.57, 656.47, 121.57, 486.27, 97.25, 434.17, 94.97, 532.0];

// Tightly proportioned energy rungs inside 460x192 SVG so n=1..5 & ∞ fill the diagram without dead space
const LEVEL_Y: Record<number, number> = {
  1: 174,
  2: 118,
  3: 84,
  4: 58,
  5: 35,
};
const IONIZED_Y = 14;

function buildDeBroglieWavePath(cx: number, cy: number, radius: number, n: number, phase: number): string {
  const segments = 150;
  const amp = Math.min(8.5, 4 + n * 1.05);
  const pts: string[] = [];
  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const r = radius + amp * Math.sin(n * theta + phase);
    const x = cx + r * Math.cos(theta);
    const y = cy + r * Math.sin(theta);
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return `${pts.join(' ')} Z`;
}

function buildPhotonWavePath(width = 36, cycles = 2.5, amp = 7): string {
  const steps = 36;
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = -width + t * width;
    const y = Math.sin(t * Math.PI * 2 * cycles) * amp;
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

export const HydrogenQuantumLab: React.FC<HydrogenQuantumLabProps> = ({
  selectedModel,
  onSelectModel,
}) => {
  const [lightMode, setLightMode] = useState<IncidentLightMode>('uv');
  const [monoNm, setMonoNm] = useState<number>(102.57);
  const [initialN, setInitialN] = useState<1 | 2>(1);
  const [relaxMode, setRelaxMode] = useState<'cascade' | 'direct'>('cascade');
  const [slowMotion, setSlowMotion] = useState<boolean>(false);
  const [autoBeam, setAutoBeam] = useState<boolean>(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('chamber');

  // Animation state
  const [stage, setStage] = useState<SimStage>('idle');
  const [fromN, setFromN] = useState<number>(1);
  const [currentN, setCurrentN] = useState<number>(1);
  const [pulseProgress, setPulseProgress] = useState<number>(0);
  const [emitStepIdx, setEmitStepIdx] = useState<number>(0);
  const [activePulse, setActivePulse] = useState<ActivePulse | null>(null);
  const [emittedLog, setEmittedLog] = useState<EmittedLineEntry[]>([]);
  const [tablePage, setTablePage] = useState<number>(0);
  const [uvSweepIdx, setUvSweepIdx] = useState<number>(0);
  const [visSweepIdx, setVisSweepIdx] = useState<number>(0);
  const [whiteSweepIdx, setWhiteSweepIdx] = useState<number>(0);
  const [orbitAngle, setOrbitAngle] = useState<number>(0);

  const pulseCounterRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);

  const modelSpec = useMemo(
    () => ATOMIC_MODELS.find((m) => m.id === selectedModel) ?? ATOMIC_MODELS[3],
    [selectedModel]
  );

  // Deterministic preview of the exact photon loaded for the next Fire click
  const queuedPhoton = useMemo(() => {
    const nm =
      lightMode === 'monochromatic'
        ? monoNm
        : lightMode === 'uv'
          ? UV_POOL[uvSweepIdx % UV_POOL.length]
          : lightMode === 'white'
            ? WHITE_POOL[whiteSweepIdx % WHITE_POOL.length]
            : VIS_POOL[visSweepIdx % VIS_POOL.length];
    return {
      nm,
      ev: HC_EV_NM / nm,
      thz: C_NM_THZ / nm,
      band: nm < 380 ? 'UV' : nm <= 780 ? 'Vis' : 'IR',
    };
  }, [lightMode, monoNm, uvSweepIdx, visSweepIdx, whiteSweepIdx]);

  // Reset electron to baseline when idle & initialN changes
  useEffect(() => {
    if (stage === 'idle') {
      setCurrentN(initialN);
      setFromN(initialN);
    }
  }, [initialN, stage]);

  // Gentle orbital / standing-wave motion
  useEffect(() => {
    let rafId = 0;
    const tick = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now;
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;
      setOrbitAngle((a) => (a + dt * 1.45) % (Math.PI * 2));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const recordEmittedStep = useCallback((step: HydrogenTransition) => {
    const key = `${step.lowerN}-${step.upperN}`;
    setEmittedLog((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return [
          { ...existing, count: existing.count + 1 },
          ...prev.filter((item) => item.key !== key),
        ];
      }
      return [{ key, transition: step, count: 1 }, ...prev];
    });
    setTablePage(0);
  }, []);

  const handleExportEmissionCsv = useCallback(() => {
    if (emittedLog.length === 0) return;
    const headers = [
      'Line',
      'Series',
      'Band',
      'Upper_n',
      'Lower_n',
      'Wavelength_nm',
      'Energy_eV',
      'Frequency_THz',
      'Hits',
    ];
    const rows = emittedLog.map((entry) => {
      const t = entry.transition;
      return [
        t.label.split(' ')[0],
        t.series,
        t.band,
        t.upperN,
        t.lowerN,
        t.wavelengthNm.toFixed(2),
        t.deltaEv.toFixed(4),
        t.frequencyThz.toFixed(2),
        entry.count,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hydrogen-emission-data.csv';
    link.click();
    URL.revokeObjectURL(url);
  }, [emittedLog]);

  const firePhoton = useCallback(
    (overrideNm?: number, overrideInitialN?: 1 | 2, overrideMode?: IncidentLightMode) => {
      const startLevel = overrideInitialN ?? initialN;
      const effectiveMode = overrideMode ?? (overrideNm !== undefined ? 'monochromatic' : lightMode);

      let chosen: { nm: number; ev: number; thz: number };
      if (overrideNm !== undefined) {
        chosen = { nm: overrideNm, ev: HC_EV_NM / overrideNm, thz: C_NM_THZ / overrideNm };
      } else if (effectiveMode === 'monochromatic') {
        chosen = { nm: monoNm, ev: HC_EV_NM / monoNm, thz: C_NM_THZ / monoNm };
      } else if (effectiveMode === 'uv') {
        const nm = UV_POOL[uvSweepIdx % UV_POOL.length];
        setUvSweepIdx((i) => i + 1);
        chosen = { nm, ev: HC_EV_NM / nm, thz: C_NM_THZ / nm };
      } else if (effectiveMode === 'white') {
        const nm = WHITE_POOL[whiteSweepIdx % WHITE_POOL.length];
        setWhiteSweepIdx((i) => i + 1);
        chosen = { nm, ev: HC_EV_NM / nm, thz: C_NM_THZ / nm };
      } else {
        const nm = VIS_POOL[visSweepIdx % VIS_POOL.length];
        setVisSweepIdx((i) => i + 1);
        chosen = { nm, ev: HC_EV_NM / nm, thz: C_NM_THZ / nm };
      }

      pulseCounterRef.current += 1;
      const id = pulseCounterRef.current;

      setFromN(startLevel);
      setCurrentN(startLevel);
      setEmitStepIdx(0);

      if (selectedModel === 'democritus') {
        setActivePulse({
          id,
          lightMode: effectiveMode,
          wavelengthNm: chosen.nm,
          energyEv: chosen.ev,
          frequencyThz: chosen.thz,
          startN: startLevel,
          targetN: null,
          relaxSteps: [],
          outcome: 'classical-bounce',
          headline: 'Elastic Bounce (No Absorption)',
          message: `Democritus's solid atomos has no electrons or energy levels—the ${chosen.ev.toFixed(2)} eV photon reflects elastically with zero spectral lines.`,
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      if (selectedModel === 'thomson') {
        setActivePulse({
          id,
          lightMode: effectiveMode,
          wavelengthNm: chosen.nm,
          energyEv: chosen.ev,
          frequencyThz: chosen.thz,
          startN: startLevel,
          targetN: null,
          relaxSteps: [],
          outcome: 'classical-smear',
          headline: 'Classical Oscillation (No Quantized Jumps)',
          message: `Embedded negative (−) electrons shake inside the assumed positive space—predicting a continuous smear rather than Hydrogen's sharp lines.`,
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      if (selectedModel === 'rutherford') {
        setActivePulse({
          id,
          lightMode: effectiveMode,
          wavelengthNm: chosen.nm,
          energyEv: chosen.ev,
          frequencyThz: chosen.thz,
          startN: startLevel,
          targetN: null,
          relaxSteps: [],
          outcome: 'classical-collapse',
          headline: 'Classical Orbit Instability',
          message: `Rutherford's unconstrained orbiting electron lacks quantized shells—classical physics predicts continuous energy radiation and inward spiral collapse.`,
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      const match = matchHydrogenAbsorption(startLevel, chosen.ev);

      if (match.type === 'ionize') {
        setActivePulse({
          id,
          lightMode: effectiveMode,
          wavelengthNm: chosen.nm,
          energyEv: chosen.ev,
          frequencyThz: chosen.thz,
          startN: startLevel,
          targetN: null,
          relaxSteps: [],
          outcome: 'ionize',
          headline: 'Ionization: H → H⁺ + e⁻',
          message: `Photon energy (${chosen.ev.toFixed(2)} eV at ${chosen.nm.toFixed(1)} nm) exceeds the ${Math.abs(hydrogenLevelEnergy(startLevel)).toFixed(2)} eV binding energy of n=${startLevel}, ejecting the electron.`,
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      if (match.type === 'absorb') {
        const steps = buildRelaxationSteps(match.targetN, startLevel, relaxMode);
        const t = match.transition;
        const emitSummary = steps
          .map((s) => `${s.wavelengthNm.toFixed(1)} nm (${s.deltaEv.toFixed(2)} eV ${s.band})`)
          .join(' + ');
        setActivePulse({
          id,
          lightMode: effectiveMode,
          wavelengthNm: t.wavelengthNm,
          energyEv: t.deltaEv,
          frequencyThz: t.frequencyThz,
          startN: startLevel,
          targetN: match.targetN,
          relaxSteps: steps,
          outcome: 'absorb',
          headline: `Quantized Jump n=${startLevel} → n=${match.targetN}`,
          message: `Absorbed exact ΔE = ${t.deltaEv.toFixed(2)} eV (${t.wavelengthNm.toFixed(1)} nm). Electron jumps up, then releases: ${emitSummary}.`,
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      const hintText =
        startLevel === 1 && chosen.ev < 5
          ? `Visible light (${chosen.ev.toFixed(2)} eV / ${chosen.nm.toFixed(0)} nm) cannot bridge the 10.20 eV gap from n=1→2. Ground-state Hydrogen is transparent to visible light!`
          : `Non-resonant photon (${chosen.ev.toFixed(2)} eV / ${chosen.nm.toFixed(1)} nm) does not match any allowed ΔE from n=${startLevel} (nearest n=${match.nearestTargetN} needs ${match.nearestGapEv.toFixed(2)} eV). Passes straight through.`;

      setActivePulse({
        id,
        lightMode: effectiveMode,
        wavelengthNm: chosen.nm,
        energyEv: chosen.ev,
        frequencyThz: chosen.thz,
        startN: startLevel,
        targetN: null,
        relaxSteps: [],
        outcome: 'miss',
        headline: 'Transmitted Unabsorbed (ΔE Mismatch)',
        message: hintText,
      });
      setStage('incoming');
      setPulseProgress(0);
    },
    [initialN, lightMode, monoNm, uvSweepIdx, visSweepIdx, whiteSweepIdx, selectedModel, relaxMode]
  );

  // Spacebar fires a single photon when focus is outside inputs/buttons
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (e.code === 'Space') {
        e.preventDefault();
        firePhoton();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [firePhoton]);

  // Multi-phase animation driver with smooth jump interpolation & optional Slow-Mo
  useEffect(() => {
    if (stage === 'idle') return;

    const speedFactor = slowMotion ? 1.85 : 1.0;
    const baseMs =
      stage === 'incoming'
        ? 820
        : stage === 'jumping'
          ? 520
          : stage === 'excited'
            ? 820
            : stage === 'emitting'
              ? 900
              : 880;

    const stageDurationMs = baseMs * speedFactor;
    const start = performance.now();
    let rafId = 0;

    const step = (now: number) => {
      const p = Math.min(1, (now - start) / stageDurationMs);
      setPulseProgress(p);

      if (p < 1) {
        rafId = requestAnimationFrame(step);
        return;
      }

      if (!activePulse) {
        setStage('idle');
        return;
      }

      if (stage === 'incoming') {
        if (activePulse.outcome === 'absorb' && activePulse.targetN) {
          setFromN(activePulse.startN);
          setCurrentN(activePulse.targetN);
          setStage('jumping');
          setPulseProgress(0);
        } else if (activePulse.outcome === 'ionize') {
          setStage('ionized');
          setPulseProgress(0);
        } else if (activePulse.outcome === 'classical-bounce') {
          setStage('bounced');
          setPulseProgress(0);
        } else {
          setStage('transmitted');
          setPulseProgress(0);
        }
      } else if (stage === 'jumping') {
        setFromN(activePulse.targetN ?? initialN);
        setStage('excited');
        setPulseProgress(0);
      } else if (stage === 'excited') {
        if (activePulse.relaxSteps.length > 0) {
          const firstStep = activePulse.relaxSteps[0];
          setFromN(firstStep.upperN);
          setCurrentN(firstStep.lowerN);
          recordEmittedStep(firstStep);
          setEmitStepIdx(0);
          setStage('emitting');
          setPulseProgress(0);
        } else {
          setStage('idle');
        }
      } else if (stage === 'emitting') {
        const nextIdx = emitStepIdx + 1;
        if (nextIdx < activePulse.relaxSteps.length) {
          const nextStep = activePulse.relaxSteps[nextIdx];
          setFromN(nextStep.upperN);
          setCurrentN(nextStep.lowerN);
          recordEmittedStep(nextStep);
          setEmitStepIdx(nextIdx);
          setPulseProgress(0);
        } else {
          setFromN(initialN);
          setCurrentN(initialN);
          setStage('idle');
        }
      } else {
        setFromN(initialN);
        setCurrentN(initialN);
        setStage('idle');
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [stage, emitStepIdx, activePulse, initialN, slowMotion, recordEmittedStep]);

  // Auto-stream timer: fires next queued photon shortly after previous cycle completes
  useEffect(() => {
    if (!autoBeam || stage !== 'idle') return;
    const timer = window.setTimeout(() => {
      firePhoton();
    }, 360);
    return () => window.clearTimeout(timer);
  }, [autoBeam, stage, firePhoton]);

  const activeEmitTransition =
    stage === 'emitting' && activePulse ? activePulse.relaxSteps[emitStepIdx] ?? null : null;

  const lastTransition = emittedLog[0]?.transition ?? null;

  // Enlarged Atom Geometry inside 470x282 Chamber SVG (n=5 fills ~85% of vertical stage)
  const cx = 278;
  const cy = 136;
  const radiusForN = (n: number) => 24 + (n - 1) * 24;

  // Discrete quantized shell radius — electrons only occupy allowed shells n = 1, 2, 3...
  // never orbiting in the forbidden region between rings.
  const electronR = radiusForN(currentN);
  const fromR = radiusForN(fromN);
  const electronX = cx + electronR * Math.cos(orbitAngle);
  const electronY = cy + electronR * Math.sin(orbitAngle);

  const incidentWaveColor =
    activePulse?.lightMode === 'white' && stage === 'incoming'
      ? '#F8FAFC'
      : activePulse?.lightMode === 'visible' && stage === 'incoming'
        ? '#FDE047'
        : activePulse && stage !== 'idle'
          ? photonDisplayColor(activePulse.wavelengthNm)
          : lightMode === 'white'
            ? '#F8FAFC'
            : photonDisplayColor(queuedPhoton.nm);

  const incomingX = 98 + pulseProgress * (cx - 114);
  const transmittedX = cx + pulseProgress * 175;
  const photonWavePath = useMemo(() => buildPhotonWavePath(38, 2.5, 7), []);

  const activePhaseStep =
    stage === 'incoming'
      ? 1
      : stage === 'jumping' || stage === 'excited'
        ? 2
        : stage === 'emitting'
          ? 3
          : stage === 'transmitted' || stage === 'bounced' || stage === 'ionized'
            ? 2
            : 0;

  const tablePageSize = 4;
  const totalTablePages = Math.max(1, Math.ceil(emittedLog.length / tablePageSize));
  const safeTablePage = Math.min(tablePage, totalTablePages - 1);
  const pagedEmittedLog = emittedLog.slice(
    safeTablePage * tablePageSize,
    (safeTablePage + 1) * tablePageSize
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      {/* Compact narrow-screen view toggle only below md (768px) */}
      <div className="md:hidden shrink-0 flex items-center justify-between gap-2 bg-white dark:bg-[#152036] border border-slate-200 dark:border-slate-700/80 rounded-lg px-2.5 py-1">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">View</span>
        <div className="inline-flex p-0.5 bg-slate-100 dark:bg-[#1C2A45] rounded-md">
          <button
            type="button"
            onClick={() => setMobileTab('chamber')}
            className={`px-2.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${
              mobileTab === 'chamber'
                ? 'bg-white dark:bg-[#0D1526] text-slate-900 dark:text-slate-100'
                : 'text-slate-500 dark:text-slate-300'
            }`}
          >
            Photon Chamber
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('levels')}
            className={`px-2.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${
              mobileTab === 'levels'
                ? 'bg-white dark:bg-[#0D1526] text-slate-900 dark:text-slate-100'
                : 'text-slate-500 dark:text-slate-300'
            }`}
          >
            Levels &amp; Data
          </button>
        </div>
      </div>

      {/* Main 12-column Zero-Scrollbar Balanced Stage (50/50 split) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-2.5 overflow-hidden">
        {/* LEFT STAGE (6 cols): Experiment Controls + Enlarged Bohr/Atom Chamber */}
        <section
          className={`md:col-span-6 flex-col gap-2 min-h-0 bg-white dark:bg-[#152036] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2.5 sm:p-3 overflow-hidden ${
            mobileTab === 'chamber' ? 'flex' : 'hidden md:flex'
          }`}
        >
          {/* Step 1: Atomic Model Selector */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 mr-0.5">
                1. Model
              </span>
              {ATOMIC_MODELS.map((m) => {
                const active = selectedModel === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      onSelectModel(m.id);
                      setStage('idle');
                      setFromN(initialN);
                      setCurrentN(initialN);
                    }}
                    className={`px-2.5 py-1 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-sky-600 dark:bg-sky-500 text-white dark:text-slate-950 border-sky-600 dark:border-sky-500'
                        : 'bg-slate-50 dark:bg-[#1C2A45] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    {m.shortTitle}
                  </button>
                );
              })}
            </div>

            <span className="text-xs text-slate-500 dark:text-slate-300 hidden xl:inline">
              {modelSpec.supportsQuantizedJumps ? 'Quantized levels' : 'Classical (no line spectrum)'}
            </span>
          </div>

          {/* Step 2: Light Beam & Electron Setup */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-100 dark:border-slate-700/70">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                2. Light
              </span>
              <div
                className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#1C2A45]"
                role="group"
                aria-label="Incident light selector"
              >
                {(
                  [
                    { id: 'uv', label: 'UV' },
                    { id: 'visible', label: 'Visible' },
                    { id: 'white', label: 'White (UV+Vis)' },
                    { id: 'monochromatic', label: 'Monochromatic' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightMode(item.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                      lightMode === item.id
                        ? 'bg-white dark:bg-[#0D1526] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div
                className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#1C2A45]"
                role="group"
                aria-label="Initial electron energy state"
              >
                {([1, 2] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setInitialN(n);
                      setStage('idle');
                      setFromN(n);
                      setCurrentN(n);
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
                      initialN === n
                        ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {n === 1 ? 'Start n=1' : 'Start n=2'}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setRelaxMode((m) => (m === 'cascade' ? 'direct' : 'cascade'))}
                title="Cascade emits step-by-step down through n=2; Direct drops straight back to start"
                className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1C2A45] text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap hover:border-sky-400"
              >
                Drop: <strong>{relaxMode === 'cascade' ? 'Cascade' : 'Direct'}</strong>
              </button>

              <button
                type="button"
                onClick={() => setSlowMotion((s) => !s)}
                title="Toggle 0.5x slow motion"
                className={`px-2.5 py-1 rounded-md border text-xs font-mono font-semibold transition-colors whitespace-nowrap ${
                  slowMotion
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1C2A45] text-slate-600 dark:text-slate-200'
                }`}
              >
                {slowMotion ? '0.5× Slow' : '1× Speed'}
              </button>
            </div>
          </div>

          {/* Conditional Monochromatic Slider + Quick Resonance Presets */}
          {lightMode === 'monochromatic' && (
            <div className="shrink-0 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label
                  htmlFor="mono-wavelength-slider"
                  className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  Wavelength λ:
                </label>
                <input
                  id="mono-wavelength-slider"
                  type="range"
                  min={85}
                  max={720}
                  step={0.5}
                  value={monoNm}
                  onChange={(e) => setMonoNm(Number(e.target.value))}
                  className="flex-1 min-w-[120px] accent-sky-600"
                />
                <div className="flex items-center gap-2 font-mono tabular-nums text-[11px] shrink-0">
                  <span
                    className="w-2.5 h-2.5 rounded-xs"
                    style={{ backgroundColor: photonDisplayColor(monoNm) }}
                  />
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {monoNm.toFixed(1)} nm ({monoNm < 380 ? 'UV' : 'Vis'})
                  </span>
                  <span className="text-sky-700 dark:text-sky-400 font-semibold">
                    {(HC_EV_NM / monoNm).toFixed(2)} eV
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {MONOCHROMATIC_PRESETS.map((p) => (
                  <button
                    key={p.wavelengthNm}
                    type="button"
                    title={p.hint}
                    onClick={() => {
                      setMonoNm(p.wavelengthNm);
                      firePhoton(p.wavelengthNm);
                    }}
                    className={`px-1.5 py-0.5 rounded border font-mono text-[10px] font-semibold transition-colors whitespace-nowrap ${
                      Math.abs(monoNm - p.wavelengthNm) < 0.8
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950 text-sky-800 dark:text-sky-200'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-sky-400'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Photon Chamber + Clear Firing Controls */}
          <div className="flex-1 min-h-0 rounded-lg border border-slate-300 dark:border-slate-800 bg-[#060A14] overflow-hidden flex flex-col">
            {/* TOP FIRING BAR: Fire 1 Photon, Auto Stream toggle, Next Photon Preview, Sequence Stepper */}
            <div className="shrink-0 bg-slate-900 border-b border-slate-800 px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => firePhoton()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 active:bg-sky-600 text-slate-950 text-xs sm:text-sm font-bold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Zap className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Fire 1 Photon</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAutoBeam((b) => !b)}
                  title="Automatically fire photons one after another"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    autoBeam
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {autoBeam ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{autoBeam ? 'Pause Stream' : 'Auto Stream'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAutoBeam(false);
                    setStage('idle');
                    setFromN(initialN);
                    setCurrentN(initialN);
                    setActivePulse(null);
                    setEmittedLog([]);
                  }}
                  title="Reset atom and clear recorded lines"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              </div>

              {/* Next Loaded Photon Preview + 3-Step Live Phase Indicator */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-300 whitespace-nowrap">
                  <span className="text-slate-400">Next:</span>
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: photonDisplayColor(queuedPhoton.nm) }}
                  />
                  <span className="font-semibold text-slate-100">{queuedPhoton.nm.toFixed(1)} nm</span>
                  <span className="text-slate-500" aria-hidden="true">·</span>
                  <span className="text-sky-300">{queuedPhoton.ev.toFixed(2)} eV</span>
                  <span className="text-slate-400">({queuedPhoton.band})</span>
                </div>

                <div className="hidden xl:flex items-center gap-1 text-[10px] font-mono">
                  {[
                    { step: 1, label: '1. Beam' },
                    { step: 2, label: '2. Jump' },
                    { step: 3, label: '3. Emit' },
                  ].map((item, idx) => {
                    const isCurrent = activePhaseStep === item.step;
                    const isDone = activePhaseStep > item.step;
                    return (
                      <React.Fragment key={item.step}>
                        <span
                          className={`px-2 py-0.5 rounded transition-colors ${
                            isCurrent
                              ? 'bg-sky-500 text-slate-950 font-bold'
                              : isDone
                                ? 'bg-slate-800 text-sky-300'
                                : 'bg-slate-950 text-slate-500'
                          }`}
                        >
                          {item.label}
                        </span>
                        {idx < 2 && <span className="text-slate-600">→</span>}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* OPTICAL INTERACTION SVG CHAMBER (Enlarged 470x282 viewBox) */}
            <div className="flex-1 min-h-0 relative">
              <svg
                viewBox="0 0 470 282"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full select-none block"
                role="img"
                aria-label={`Hydrogen atom photon simulation using the ${modelSpec.name} model`}
              >
                <defs>
                  <radialGradient id="h-nucleus-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#FDE047" />
                    <stop offset="45%" stopColor="#F97316" />
                    <stop offset="100%" stopColor="#EF4444" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="h-atomos-sphere" cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor="#94A3B8" />
                    <stop offset="55%" stopColor="#475569" />
                    <stop offset="100%" stopColor="#1E293B" />
                  </radialGradient>
                  <radialGradient id="thomson-pudding" cx="45%" cy="40%" r="60%">
                    <stop offset="0%" stopColor="#FB7185" stopOpacity="0.45" />
                    <stop offset="75%" stopColor="#E11D48" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#881337" stopOpacity="0.06" />
                  </radialGradient>
                  <radialGradient id="quantum-1s-cloud" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.92" />
                    <stop offset="45%" stopColor="#0284C7" stopOpacity="0.42" />
                    <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="quantum-lobe-cloud" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.88" />
                    <stop offset="55%" stopColor="#6366F1" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#4F46E5" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Optical Axis Guide */}
                <line x1="92" y1={cy} x2="458" y2={cy} stroke="#1E293B" strokeDasharray="4 4" strokeWidth="1" />

                {/* Interactive Left Emitter Nozzle */}
                <g
                  onClick={() => firePhoton()}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label="Click emitter to fire photon"
                >
                  <rect
                    x="10"
                    y={cy - 32}
                    width="82"
                    height="64"
                    rx="8"
                    fill="#0F172A"
                    stroke={stage === 'incoming' ? incidentWaveColor : '#334155'}
                    strokeWidth="1.6"
                  />
                  <rect x="86" y={cy - 12} width="9" height="24" rx="2" fill="#1E293B" stroke="#475569" />
                  <circle
                    cx="94"
                    cy={cy}
                    r="5.5"
                    fill={incidentWaveColor}
                    opacity={stage === 'incoming' ? 1 : 0.85}
                  />
                  <text
                    x="48"
                    y={cy - 6}
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {queuedPhoton.nm.toFixed(1)} nm
                  </text>
                  <text
                    x="48"
                    y={cy + 11}
                    textAnchor="middle"
                    fill={incidentWaveColor}
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {queuedPhoton.ev.toFixed(2)} eV · {queuedPhoton.band}
                  </text>
                </g>

                {/* Note: No intermediate ring is drawn between quantized shells; absorption highlights the actual target shell */}

                {/* ATOMIC MODEL VISUALIZATIONS (Enlarged to fill the optical stage) */}
                {selectedModel === 'democritus' && (
                  <g>
                    <circle cx={cx} cy={cy} r="72" fill="url(#h-atomos-sphere)" stroke="#64748B" strokeWidth="1.8" />
                    <text x={cx} y={cy + 4} textAnchor="middle" fill="#E2E8F0" fontSize="13" fontWeight="700">
                      Solid Atomos
                    </text>
                    <text x={cx} y={272} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                      Indivisible sphere · No internal electrons
                    </text>
                  </g>
                )}

                {selectedModel === 'thomson' && (
                  <g>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="80"
                      fill="url(#thomson-pudding)"
                      stroke="#F43F5E"
                      strokeOpacity="0.65"
                      strokeWidth="1.4"
                    />
                    <text
                      x={cx}
                      y={cy - 88}
                      textAnchor="middle"
                      fill="#FDA4AF"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      Uniform Positive (+) Space (Assumed)
                    </text>
                    {[
                      { dx: -36, dy: -28, phase: 0 },
                      { dx: 30, dy: -32, phase: 1.3 },
                      { dx: 0, dy: 0, phase: 2.1 },
                      { dx: -32, dy: 30, phase: 3.4 },
                      { dx: 36, dy: 26, phase: 4.5 },
                    ].map((plum, idx) => {
                      const jiggleX =
                        stage === 'transmitted' && activePulse?.outcome === 'classical-smear'
                          ? Math.sin(pulseProgress * Math.PI * 10 + plum.phase) * 10
                          : Math.sin(orbitAngle * 2 + plum.phase) * 2.5;
                      const jiggleY = Math.cos(orbitAngle * 2 + plum.phase) * 2.5;
                      const ex = cx + plum.dx + jiggleX;
                      const ey = cy + plum.dy + jiggleY;
                      return (
                        <g key={idx}>
                          <circle cx={ex} cy={ey} r="8" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.2" />
                          <text
                            x={ex}
                            y={ey + 3.6}
                            textAnchor="middle"
                            fill="#082F49"
                            fontSize="12"
                            fontWeight="800"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            −
                          </text>
                        </g>
                      );
                    })}
                    <text
                      x={cx}
                      y={272}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      Negative (−) Electrons Embedded in Assumed Positive Space
                    </text>
                  </g>
                )}

                {selectedModel === 'rutherford' && (
                  <g>
                    <ellipse
                      cx={cx}
                      cy={cy}
                      rx="96"
                      ry="62"
                      fill="none"
                      stroke="#475569"
                      strokeDasharray="4 4"
                      strokeWidth="1.2"
                      transform={`rotate(-18 ${cx} ${cy})`}
                    />
                    {stage === 'transmitted' && activePulse?.outcome === 'classical-collapse' && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={Math.max(14, 82 * (1 - pulseProgress * 0.78))}
                        fill="none"
                        stroke="#F97316"
                        strokeDasharray="3 3"
                        strokeWidth="1.8"
                      />
                    )}
                    <circle cx={cx} cy={cy} r="13" fill="url(#h-nucleus-glow)" />
                    <circle cx={cx} cy={cy} r="5.5" fill="#F97316" />
                    <circle
                      cx={
                        cx +
                        Math.cos(orbitAngle * 1.8) *
                          (stage === 'transmitted' ? Math.max(14, 82 * (1 - pulseProgress * 0.72)) : 84)
                      }
                      cy={
                        cy +
                        Math.sin(orbitAngle * 1.8) *
                          (stage === 'transmitted' ? Math.max(12, 58 * (1 - pulseProgress * 0.72)) : 58)
                      }
                      r="7"
                      fill="#38BDF8"
                      stroke="#E0F2FE"
                      strokeWidth="1.3"
                    />
                    <text x={cx} y={272} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                      Classical Nucleus Orbit (No quantized shells → unstable spiral)
                    </text>
                  </g>
                )}

                {selectedModel === 'bohr' && (
                  <g>
                    {[1, 2, 3, 4, 5].map((n) => {
                      const r = radiusForN(n);
                      const isActive = n === currentN;
                      const jumpHighlightColor =
                        stage === 'jumping' && activePulse
                          ? photonDisplayColor(activePulse.wavelengthNm)
                          : stage === 'emitting' && activeEmitTransition
                            ? activeEmitTransition.band === 'Visible'
                              ? wavelengthToCssColor(activeEmitTransition.wavelengthNm)
                              : '#C084FC'
                            : '#38BDF8';
                      return (
                        <g key={n}>
                          {isActive && (stage === 'jumping' || stage === 'excited' || stage === 'emitting') && (
                            <circle
                              cx={cx}
                              cy={cy}
                              r={r}
                              fill="none"
                              stroke={jumpHighlightColor}
                              strokeWidth="6"
                              strokeOpacity={stage === 'excited' ? 0.22 : 0.35}
                            />
                          )}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={r}
                            fill="none"
                            stroke={isActive ? (stage === 'jumping' || stage === 'emitting' ? jumpHighlightColor : '#38BDF8') : '#334155'}
                            strokeWidth={isActive ? 2.4 : 1.0}
                            strokeDasharray={isActive ? undefined : '3 3'}
                          />
                          <text
                            x={cx + 4}
                            y={cy - r + 11}
                            fill={isActive ? '#7DD3FC' : '#64748B'}
                            fontSize="9.5"
                            fontWeight={isActive ? '700' : '500'}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            n={n}
                          </text>
                        </g>
                      );
                    })}
                    <circle cx={cx} cy={cy} r="12" fill="url(#h-nucleus-glow)" />
                    <circle cx={cx} cy={cy} r="5.5" fill="#F97316" />

                    {/* Discrete Quantum Leap Cue (fading origin dot + radial arrow directly between allowed shells) */}
                    {stage !== 'ionized' &&
                      (stage === 'jumping' || stage === 'emitting') &&
                      fromN !== currentN &&
                      (() => {
                        const ux = Math.cos(orbitAngle);
                        const uy = Math.sin(orbitAngle);
                        const sign = currentN > fromN ? 1 : -1;
                        const leapColor =
                          stage === 'jumping' && activePulse
                            ? photonDisplayColor(activePulse.wavelengthNm)
                            : activeEmitTransition
                              ? activeEmitTransition.band === 'Visible'
                                ? wavelengthToCssColor(activeEmitTransition.wavelengthNm)
                                : '#C084FC'
                              : '#38BDF8';
                        const originX = cx + fromR * ux;
                        const originY = cy + fromR * uy;
                        const startX = cx + (fromR + sign * 6) * ux;
                        const startY = cy + (fromR + sign * 6) * uy;
                        const tipX = cx + (electronR - sign * 9) * ux;
                        const tipY = cy + (electronR - sign * 9) * uy;
                        const baseX = tipX - sign * 5.5 * ux;
                        const baseY = tipY - sign * 5.5 * uy;
                        const fade = Math.max(0.25, 1 - pulseProgress * 0.65);
                        return (
                          <g opacity={fade}>
                            <circle
                              cx={originX}
                              cy={originY}
                              r="4.5"
                              fill="none"
                              stroke={leapColor}
                              strokeWidth="1.6"
                              strokeDasharray="2 2"
                            />
                            <line
                              x1={startX}
                              y1={startY}
                              x2={baseX}
                              y2={baseY}
                              stroke={leapColor}
                              strokeWidth="2.2"
                              strokeDasharray="3 2"
                            />
                            <polygon
                              points={`${tipX},${tipY} ${baseX - 3.5 * uy},${baseY + 3.5 * ux} ${baseX + 3.5 * uy},${baseY - 3.5 * ux}`}
                              fill={leapColor}
                            />
                          </g>
                        );
                      })()}

                    {stage !== 'ionized' && (
                      <g>
                        <circle
                          cx={electronX}
                          cy={electronY}
                          r="7.5"
                          fill="#38BDF8"
                          stroke="#F8FAFC"
                          strokeWidth="1.6"
                        />
                        <text
                          x={electronX + 10}
                          y={electronY - 5}
                          fill="#E0F2FE"
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          e⁻ (n={currentN})
                        </text>
                      </g>
                    )}
                    <text x={cx} y={273} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                      Bohr Quantized Shells · Active State: n={stage === 'ionized' ? '∞ (H⁺)' : currentN} ({hydrogenLevelEnergy(currentN).toFixed(2)} eV)
                    </text>
                  </g>
                )}

                {selectedModel === 'debroglie' && (
                  <g>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <circle
                        key={n}
                        cx={cx}
                        cy={cy}
                        r={radiusForN(n)}
                        fill="none"
                        stroke={n === currentN ? '#0284C7' : '#1E293B'}
                        strokeWidth="1"
                        strokeDasharray="2 3"
                      />
                    ))}
                    {stage !== 'ionized' && (
                      <path
                        d={buildDeBroglieWavePath(cx, cy, electronR, currentN, orbitAngle * 2)}
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="2.8"
                      />
                    )}
                    <circle cx={cx} cy={cy} r="11" fill="url(#h-nucleus-glow)" />
                    <circle cx={cx} cy={cy} r="5" fill="#F97316" />
                    <text x={cx} y={273} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                      de Broglie Standing Wave: 2πr = {currentN}λ (Constructive fit at n={currentN})
                    </text>
                  </g>
                )}

                {selectedModel === 'quantum' && (
                  <g>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <circle
                        key={n}
                        cx={cx}
                        cy={cy}
                        r={radiusForN(n)}
                        fill="none"
                        stroke="#1E293B"
                        strokeWidth="0.9"
                        strokeDasharray="2 4"
                      />
                    ))}
                    {stage !== 'ionized' && currentN === 1 && (
                      <circle cx={cx} cy={cy} r={electronR + 14} fill="url(#quantum-1s-cloud)" />
                    )}
                    {stage !== 'ionized' && currentN >= 2 && (
                      <g>
                        <ellipse
                          cx={cx}
                          cy={cy - electronR * 0.54}
                          rx={18 + currentN * 4.5}
                          ry={electronR * 0.54}
                          fill="url(#quantum-lobe-cloud)"
                        />
                        <ellipse
                          cx={cx}
                          cy={cy + electronR * 0.54}
                          rx={18 + currentN * 4.5}
                          ry={electronR * 0.54}
                          fill="url(#quantum-lobe-cloud)"
                        />
                      </g>
                    )}
                    <circle cx={cx} cy={cy} r="10" fill="url(#h-nucleus-glow)" />
                    <circle cx={cx} cy={cy} r="4.5" fill="#F97316" />
                    <text x={cx} y={273} textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono, monospace">
                      Schrödinger |ψ|² Cloud · Orbital: {stage === 'ionized' ? 'Free Continuum' : currentN === 1 ? '1s (l=0)' : `${currentN}p (l=1)`}
                    </text>
                  </g>
                )}

                {/* INCIDENT PHOTON PACKET */}
                {stage === 'incoming' && activePulse && (
                  <g transform={`translate(${incomingX}, ${cy})`}>
                    {activePulse.lightMode === 'white' ? (
                      <>
                        <path d={photonWavePath} fill="none" stroke="#A855F7" strokeWidth="2.4" transform="translate(0,-6)" />
                        <path d={photonWavePath} fill="none" stroke="#EF4444" strokeWidth="2.4" transform="translate(0,-3)" />
                        <path d={photonWavePath} fill="none" stroke="#FFFFFF" strokeWidth="3.4" />
                        <path d={photonWavePath} fill="none" stroke="#10B981" strokeWidth="2.4" transform="translate(0,3)" />
                        <path d={photonWavePath} fill="none" stroke="#3B82F6" strokeWidth="2.4" transform="translate(0,6)" />
                      </>
                    ) : activePulse.lightMode === 'visible' ? (
                      <>
                        <path d={photonWavePath} fill="none" stroke="#EF4444" strokeWidth="3.2" transform="translate(0,-4)" />
                        <path d={photonWavePath} fill="none" stroke="#10B981" strokeWidth="3.2" />
                        <path d={photonWavePath} fill="none" stroke="#3B82F6" strokeWidth="3.2" transform="translate(0,4)" />
                      </>
                    ) : (
                      <>
                        <path d={photonWavePath} fill="none" stroke={incidentWaveColor} strokeWidth="6" strokeOpacity="0.28" />
                        <path d={photonWavePath} fill="none" stroke={incidentWaveColor} strokeWidth="3" />
                      </>
                    )}
                    <polygon points="8,-5 18,0 8,5" fill={incidentWaveColor} />
                    <rect x="-54" y="-29" width="112" height="17" rx="4" fill="#0F172A" stroke={incidentWaveColor} strokeWidth="1" />
                    <text
                      x="2"
                      y="-17"
                      textAnchor="middle"
                      fill="#F8FAFC"
                      fontSize="9.5"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {activePulse.energyEv.toFixed(2)} eV · {activePulse.wavelengthNm.toFixed(1)} nm
                    </text>
                  </g>
                )}

                {/* TRANSMITTED PHOTON */}
                {stage === 'transmitted' && activePulse && (
                  <g transform={`translate(${transmittedX}, ${cy})`}>
                    <path d={photonWavePath} fill="none" stroke={incidentWaveColor} strokeWidth="5.5" strokeOpacity="0.25" />
                    <path d={photonWavePath} fill="none" stroke={incidentWaveColor} strokeWidth="2.8" />
                    <polygon points="8,-5 18,0 8,5" fill={incidentWaveColor} />
                    <rect x="-46" y="-29" width="96" height="17" rx="4" fill="#0F172A" stroke="#64748B" strokeWidth="1" />
                    <text x="2" y="-17" textAnchor="middle" fill="#E2E8F0" fontSize="9" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                      PASSED THROUGH
                    </text>
                  </g>
                )}

                {/* BOUNCED PHOTON (Democritus) */}
                {stage === 'bounced' && activePulse && (
                  <g transform={`translate(${cx - 64 - pulseProgress * 125}, ${cy - pulseProgress * 66})`}>
                    <circle cx="0" cy="0" r="8" fill={incidentWaveColor} fillOpacity="0.25" />
                    <circle cx="0" cy="0" r="5" fill={incidentWaveColor} />
                    <text x="0" y="-12" textAnchor="middle" fill="#F8FAFC" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                      BOUNCED OFF
                    </text>
                  </g>
                )}

                {/* EMITTED QUANTIZED PHOTON PACKET */}
                {stage === 'emitting' && activeEmitTransition && (
                  <g transform={`translate(${cx + 22 + pulseProgress * 155}, ${cy - 10 - pulseProgress * 64})`}>
                    {(() => {
                      const col =
                        activeEmitTransition.band === 'Visible'
                          ? wavelengthToCssColor(activeEmitTransition.wavelengthNm)
                          : '#C084FC';
                      return (
                        <>
                          <path d={photonWavePath} fill="none" stroke={col} strokeWidth="6.5" strokeOpacity="0.28" />
                          <path d={photonWavePath} fill="none" stroke={col} strokeWidth="3.2" />
                          <polygon points="8,-5 18,0 8,5" fill={col} />
                          <rect x="-72" y="-31" width="152" height="18" rx="4" fill="#0F172A" stroke={col} strokeWidth="1.2" />
                          <text
                            x="4"
                            y="-19"
                            textAnchor="middle"
                            fill="#F8FAFC"
                            fontSize="9.5"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            EMIT {activeEmitTransition.deltaEv.toFixed(2)} eV ({activeEmitTransition.wavelengthNm.toFixed(1)} nm)
                          </text>
                        </>
                      );
                    })()}
                  </g>
                )}

                {/* IONIZED ELECTRON */}
                {stage === 'ionized' && (
                  <g transform={`translate(${cx + 35 + pulseProgress * 145}, ${cy - 18 - pulseProgress * 45})`}>
                    <circle cx="0" cy="0" r="6.5" fill="#38BDF8" stroke="#F8FAFC" strokeWidth="1.2" />
                    <text x="10" y="3" fill="#7DD3FC" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                      e⁻ EJECTED (H⁺)
                    </text>
                  </g>
                )}
              </svg>
            </div>

            {/* CLEAR RESULT BANNER */}
            <div className="shrink-0 border-t border-slate-800 bg-slate-950 px-3 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-xs">
              <div className="flex items-start gap-2 min-w-0">
                {activePulse?.outcome === 'absorb' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : activePulse?.outcome === 'ionize' ? (
                  <Flame className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : activePulse ? (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <Radio className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                )}

                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-100 leading-tight">
                    {activePulse
                      ? activePulse.headline
                      : `Loaded: ${queuedPhoton.nm.toFixed(1)} nm · ${queuedPhoton.ev.toFixed(2)} eV (${queuedPhoton.band})`}
                  </div>
                  <p className="text-xs text-slate-300 leading-snug mt-0.5">
                    {activePulse
                      ? activePulse.message
                      : `Click "Fire 1 Photon" (or Spacebar) for one shot, or turn on "Auto Stream" to send photons continuously using ${modelSpec.shortTitle}.`}
                  </p>
                </div>
              </div>

              {activePulse?.outcome === 'miss' && initialN === 1 && lightMode === 'visible' && (
                <button
                  type="button"
                  onClick={() => {
                    setInitialN(2);
                    firePhoton(656.47, 2, 'visible');
                  }}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-sky-200 text-xs font-semibold whitespace-nowrap"
                >
                  <span>Try n=2 Excited</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* RIGHT STAGE (6 cols): Sleek Energy Level Ladder + Enlarged Spectrum + Produced Data Table */}
        <section
          className={`md:col-span-6 flex-col gap-2 min-h-0 overflow-hidden ${
            mobileTab === 'levels' ? 'flex' : 'hidden md:flex'
          }`}
        >
          {/* Upper Right: Proportionate Energy Levels (Zero wasted space) */}
          <div className="flex-[7] min-h-0 bg-white dark:bg-[#152036] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2.5 flex flex-col gap-1 overflow-hidden">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                  Hydrogen Energy Levels
                </h2>
                <span className="hidden sm:inline text-xs text-slate-600 dark:text-slate-300 truncate">
                  Click n={initialN + 1}..5 to fire ΔE
                </span>
              </div>
              <span className="font-mono tabular-nums text-xs text-sky-700 dark:text-sky-400 font-semibold shrink-0">
                Eₙ = −13.60 / n² eV
              </span>
            </div>

            <div className="flex-1 min-h-0 relative rounded-lg bg-slate-50 dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700/80 p-1">
              <svg
                viewBox="0 0 460 192"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full select-none block"
              >
                {/* Ionization Continuum Line (n = ∞) */}
                <line
                  x1="50"
                  x2="334"
                  y1={IONIZED_Y}
                  y2={IONIZED_Y}
                  stroke="#64748B"
                  strokeDasharray="4 4"
                  strokeWidth="1.1"
                />
                <text
                  x="42"
                  y={IONIZED_Y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  n=∞
                </text>
                <text
                  x="342"
                  y={IONIZED_Y + 3.5}
                  textAnchor="start"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                >
                  0.00 eV (Ionized)
                </text>

                {/* Energy Levels n=1..5 */}
                {HYDROGEN_LEVELS.map((lvl) => {
                  const y = LEVEL_Y[lvl.n];
                  const isCurrent = stage !== 'ionized' && currentN === lvl.n;
                  const canTrigger = lvl.n > initialN;
                  const clickTransition = canTrigger ? computeHydrogenTransition(initialN, lvl.n) : null;

                  return (
                    <g
                      key={lvl.n}
                      onClick={() => {
                        if (clickTransition) {
                          setLightMode('monochromatic');
                          setMonoNm(Number(clickTransition.wavelengthNm.toFixed(2)));
                          firePhoton(clickTransition.wavelengthNm);
                        }
                      }}
                      className={canTrigger ? 'cursor-pointer group' : undefined}
                    >
                      <line x1="50" x2="334" y1={y} y2={y} stroke="transparent" strokeWidth="16" />
                      <line
                        x1="50"
                        x2="334"
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeWidth={isCurrent ? 2.8 : 1.4}
                        strokeDasharray={canTrigger && !isCurrent ? '5 3' : undefined}
                        className={
                          isCurrent
                            ? 'text-sky-600 dark:text-sky-400'
                            : canTrigger
                              ? 'text-slate-400 dark:text-slate-600 group-hover:text-sky-500 dark:group-hover:text-sky-400'
                              : 'text-slate-400 dark:text-slate-600'
                        }
                      />
                      <text
                        x="42"
                        y={y + 3.5}
                        textAnchor="end"
                        className={`text-[10.5px] font-mono ${
                          isCurrent
                            ? 'fill-sky-700 dark:fill-sky-300 font-bold'
                            : 'fill-slate-600 dark:fill-slate-300'
                        }`}
                      >
                        n={lvl.n}
                      </text>
                      <text
                        x="342"
                        y={y + 3.5}
                        textAnchor="start"
                        className={`text-[10px] font-mono ${
                          isCurrent
                            ? 'fill-sky-700 dark:fill-sky-300 font-semibold'
                            : 'fill-slate-500 dark:fill-slate-400'
                        }`}
                      >
                        {lvl.energyEv.toFixed(2)} eV
                      </text>

                      {isCurrent && (
                        <circle
                          cx="74"
                          cy={y}
                          r="5"
                          fill="#0EA5E9"
                          stroke="#E0F2FE"
                          strokeWidth="1.4"
                        />
                      )}
                    </g>
                  );
                })}

                {/* Upward Absorption Arrow */}
                {activePulse?.outcome === 'absorb' && activePulse.targetN && (
                  <g>
                    {(() => {
                      const yStart = LEVEL_Y[activePulse.startN];
                      const yEnd = LEVEL_Y[activePulse.targetN];
                      const midY = (yStart + yEnd) / 2;
                      const color = photonDisplayColor(activePulse.wavelengthNm);
                      return (
                        <>
                          <line
                            x1="138"
                            x2="138"
                            y1={yStart - 2}
                            y2={yEnd + 6}
                            stroke={color}
                            strokeWidth="2.8"
                            strokeDasharray="4 3"
                          />
                          <polygon points={`138,${yEnd + 1} 133,${yEnd + 9} 143,${yEnd + 9}`} fill={color} />
                          <rect
                            x="146"
                            y={midY - 8}
                            width="68"
                            height="16"
                            rx="3"
                            className="fill-slate-50/90 dark:fill-slate-950/95"
                          />
                          <text
                            x="149"
                            y={midY + 3.5}
                            fill={color}
                            fontSize="9.5"
                            fontFamily="JetBrains Mono, monospace"
                            fontWeight="700"
                          >
                            +{activePulse.energyEv.toFixed(2)} eV
                          </text>
                        </>
                      );
                    })()}
                  </g>
                )}

                {/* Downward Quantized Emission Arrow */}
                {(activeEmitTransition || lastTransition) &&
                  (() => {
                    const tr = activeEmitTransition ?? lastTransition!;
                    const yTop = LEVEL_Y[tr.upperN];
                    const yBot = LEVEL_Y[tr.lowerN];
                    const midY = (yTop + yBot) / 2;
                    const col = tr.band === 'Visible' ? wavelengthToCssColor(tr.wavelengthNm) : '#C084FC';
                    return (
                      <g>
                        <line x1="238" x2="238" y1={yTop + 2} y2={yBot - 6} stroke={col} strokeWidth="2.8" />
                        <polygon points={`238,${yBot - 1} 233,${yBot - 9} 243,${yBot - 9}`} fill={col} />
                        <rect
                          x="245"
                          y={midY - 12}
                          width="76"
                          height="24"
                          rx="3"
                          className="fill-slate-50/95 dark:fill-slate-950/95"
                        />
                        <text
                          x="248"
                          y={midY - 1.5}
                          fill={col}
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="700"
                        >
                          −{tr.deltaEv.toFixed(2)} eV
                        </text>
                        <text
                          x="248"
                          y={midY + 9}
                          fill={col}
                          fontSize="9"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                        >
                          {tr.wavelengthNm.toFixed(1)} nm
                        </text>
                      </g>
                    );
                  })()}
              </svg>

              {!modelSpec.supportsQuantizedJumps && (
                <div className="absolute inset-x-2.5 bottom-1.5 rounded-md bg-amber-50/95 dark:bg-amber-950/95 border border-amber-300 dark:border-amber-800 px-2.5 py-1 text-xs text-amber-900 dark:text-amber-200">
                  <strong>{modelSpec.shortTitle} note:</strong> Discrete energy rungs were not yet discovered—no sharp spectral lines form.
                </div>
              )}
            </div>
          </div>

          {/* Lower Right: Enlarged Recorded Emission Spectrum + Produced Data Table */}
          {(() => {
            const uvEntries = emittedLog.filter((e) => e.transition.lowerN === 1);
            const visEntries = emittedLog.filter((e) => e.transition.lowerN === 2);
            const uvHits = uvEntries.reduce((sum, e) => sum + e.count, 0);
            const visHits = visEntries.reduce((sum, e) => sum + e.count, 0);
            const totalHits = emittedLog.reduce((sum, e) => sum + e.count, 0);
            const hasLine = (lower: number, upper: number) =>
              emittedLog.some((e) => e.transition.lowerN === lower && e.transition.upperN === upper);

            return (
              <div className="flex-[13] min-h-0 bg-white dark:bg-[#152036] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2.5 sm:p-3 flex flex-col gap-2 overflow-hidden">
                <div className="flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900 dark:text-slate-50">
                    <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                    <span>Recorded Emission Spectrum &amp; Data Table</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-300">
                      {emittedLog.length}/7 lines{totalHits > 0 ? ` · ${totalHits} emitted` : ''}
                    </span>
                    {emittedLog.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExportEmissionCsv}
                        title="Download recorded emission data as CSV"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#1C2A45] hover:bg-sky-50 dark:hover:bg-sky-950 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                      >
                        <Download className="w-3 h-3 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                        <span>CSV</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Enlarged UV Lyman & Visible Balmer Spectroscope Bands (sharp quantized λ width; vertical height grows with emission count) */}
                <div className="shrink-0 grid grid-cols-12 gap-2 items-stretch">
                  {/* UV Lyman Spectroscope Band (Linear 91-125 nm) */}
                  <div className="col-span-5 rounded-lg bg-[#060913] border border-slate-700/90 px-2.5 py-2 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                      <span className="text-purple-300 font-semibold whitespace-nowrap">UV Lyman (n→1)</span>
                      <span className="text-slate-400 whitespace-nowrap tabular-nums">
                        {uvEntries.length}/4{uvHits > 0 ? ` · ×${uvHits}` : ''}
                      </span>
                    </div>
                    <div className="relative h-12 sm:h-14 w-full rounded bg-[#02040A] border border-slate-800 overflow-hidden flex items-center justify-center">
                      <div className="absolute inset-x-0 bottom-1/3 border-t border-slate-800/55 pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-2/3 border-t border-slate-800/55 pointer-events-none" />
                      {uvEntries.length === 0 && (
                        <span className="relative z-10 text-[10px] font-mono text-slate-600 select-none">
                          Empty until emission
                        </span>
                      )}
                      {uvEntries.map((entry) => {
                        const tr = entry.transition;
                        const pos = ((tr.wavelengthNm - 91) / (125 - 91)) * 100;
                        const heightPct = Math.min(96, 16 + (entry.count - 1) * 10);
                        const glowPx = Math.min(14, 5 + entry.count * 1.5);
                        return (
                          <button
                            key={entry.key}
                            type="button"
                            onClick={() => {
                              setInitialN(1);
                              setLightMode('monochromatic');
                              setMonoNm(Number(tr.wavelengthNm.toFixed(2)));
                              firePhoton(tr.wavelengthNm, 1, 'monochromatic');
                            }}
                            title={`${tr.label} · ${tr.wavelengthNm.toFixed(2)} nm · ${tr.deltaEv.toFixed(2)} eV (×${entry.count}) — Click to re-run`}
                            style={{ left: `${pos}%` }}
                            className="absolute inset-y-0 -translate-x-1/2 w-5 flex items-end justify-center cursor-pointer"
                          >
                            <span
                              style={{
                                width: '3px',
                                height: `${heightPct}%`,
                                boxShadow: `0 0 ${glowPx}px #C084FC`,
                              }}
                              className="block rounded-t-xs bg-purple-300 transition-all duration-300"
                            />
                          </button>
                        );
                      })}
                    </div>
                    <div className="relative h-3.5 text-[10px] font-mono tabular-nums select-none">
                      <span
                        style={{ left: '11.7%' }}
                        className={`absolute -translate-x-1/2 ${hasLine(1, 5) ? 'text-purple-300 font-semibold' : 'text-slate-600'}`}
                      >
                        95
                      </span>
                      <span
                        style={{ left: '34.0%' }}
                        className={`absolute -translate-x-1/2 ${hasLine(1, 3) ? 'text-purple-300 font-semibold' : 'text-slate-600'}`}
                      >
                        102.6
                      </span>
                      <span
                        style={{ left: '89.9%' }}
                        className={`absolute -translate-x-1/2 ${hasLine(1, 2) ? 'text-purple-300 font-semibold' : 'text-slate-600'}`}
                      >
                        121.6
                      </span>
                    </div>
                  </div>

                  {/* Visible Balmer Spectroscope Band (Linear 380-700 nm, n=3,4,5→2) */}
                  <div className="col-span-7 rounded-lg bg-[#060913] border border-slate-700/90 px-2.5 py-2 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                      <span className="text-slate-100 font-semibold whitespace-nowrap">Visible Balmer (n→2)</span>
                      <span className="text-slate-400 whitespace-nowrap tabular-nums">
                        {visEntries.length}/3{visHits > 0 ? ` · ×${visHits}` : ''}
                      </span>
                    </div>
                    <div className="relative h-12 sm:h-14 w-full rounded bg-[#02040A] border border-slate-800 overflow-hidden flex items-center justify-center">
                      <div className="absolute inset-x-0 bottom-1/3 border-t border-slate-800/55 pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-2/3 border-t border-slate-800/55 pointer-events-none" />
                      {visEntries.length === 0 && (
                        <span className="relative z-10 text-[10px] font-mono text-slate-600 select-none">
                          Empty until emission
                        </span>
                      )}
                      {visEntries.map((entry) => {
                        const tr = entry.transition;
                        const pos = ((tr.wavelengthNm - 380) / (700 - 380)) * 100;
                        const col = wavelengthToCssColor(tr.wavelengthNm);
                        const heightPct = Math.min(96, 16 + (entry.count - 1) * 10);
                        const glowPx = Math.min(14, 5 + entry.count * 1.5);
                        return (
                          <button
                            key={entry.key}
                            type="button"
                            onClick={() => {
                              setInitialN(2);
                              setLightMode('monochromatic');
                              setMonoNm(Number(tr.wavelengthNm.toFixed(2)));
                              firePhoton(tr.wavelengthNm, 2, 'monochromatic');
                            }}
                            title={`${tr.label} · ${tr.wavelengthNm.toFixed(2)} nm · ${tr.deltaEv.toFixed(2)} eV (×${entry.count}) — Click to re-run from n=2`}
                            style={{ left: `${pos}%` }}
                            className="absolute inset-y-0 -translate-x-1/2 w-5 flex items-end justify-center cursor-pointer"
                          >
                            <span
                              style={{
                                width: '3px',
                                height: `${heightPct}%`,
                                backgroundColor: col,
                                boxShadow: `0 0 ${glowPx}px ${col}`,
                              }}
                              className="block rounded-t-xs transition-all duration-300"
                            />
                          </button>
                        );
                      })}
                    </div>
                    <div className="relative h-3.5 text-[10px] font-mono tabular-nums select-none">
                      <span
                        style={{ left: '16.9%' }}
                        className={`absolute -translate-x-1/2 whitespace-nowrap ${hasLine(2, 5) ? 'text-slate-200 font-semibold' : 'text-slate-600'}`}
                      >
                        434 Hγ
                      </span>
                      <span
                        style={{ left: '33.2%' }}
                        className={`absolute -translate-x-1/2 whitespace-nowrap ${hasLine(2, 4) ? 'text-slate-200 font-semibold' : 'text-slate-600'}`}
                      >
                        486 Hβ
                      </span>
                      <span
                        style={{ left: '86.4%' }}
                        className={`absolute -translate-x-1/2 whitespace-nowrap ${hasLine(2, 3) ? 'text-slate-200 font-semibold' : 'text-slate-600'}`}
                      >
                        656 Hα
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Produced Spectral Data Table */}
                <div className="flex-1 min-h-0 flex flex-col justify-between rounded-lg bg-slate-50 dark:bg-[#0D1526] border border-slate-200 dark:border-slate-700/80 overflow-hidden">
                  <div className="overflow-hidden flex-1 min-h-0">
                    <table className="w-full text-left border-collapse font-mono tabular-nums text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-700/80 bg-slate-100/90 dark:bg-[#1C2A45]/75 text-slate-600 dark:text-slate-300 font-sans text-[11px] font-semibold">
                          <th className="py-1.5 px-2.5">Line</th>
                          <th className="py-1.5 px-1.5">Jump</th>
                          <th className="py-1.5 px-1.5">Band</th>
                          <th className="py-1.5 px-2 text-right">λ (nm)</th>
                          <th className="py-1.5 px-2 text-right">ΔE (eV)</th>
                          <th className="py-1.5 px-2 text-right hidden sm:table-cell">ν (THz)</th>
                          <th className="py-1.5 px-2.5 text-right">Hits</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80">
                        {emittedLog.length === 0 ? (
                          <tr>
                            <td
                              colSpan={7}
                              className="py-5 px-3 text-center font-sans text-xs text-slate-500 dark:text-slate-400"
                            >
                              No emissions recorded yet — fire photons or turn on Auto Stream to watch Lyman &amp; Balmer lines and this table populate live.
                            </td>
                          </tr>
                        ) : (
                      pagedEmittedLog.map((entry) => {
                        const tr = entry.transition;
                        const shortName = tr.label.split(' ')[0];
                        const swatch =
                          tr.band === 'Visible'
                            ? wavelengthToCssColor(tr.wavelengthNm)
                            : tr.band === 'UV'
                              ? '#C084FC'
                              : '#FB7185';
                        return (
                          <tr
                            key={entry.key}
                            onClick={() => {
                              const start = tr.lowerN === 1 ? 1 : 2;
                              if (tr.upperN > start && start <= 2) {
                                const excite = computeHydrogenTransition(start, tr.upperN);
                                setInitialN(start as 1 | 2);
                                setLightMode('monochromatic');
                                setMonoNm(Number(excite.wavelengthNm.toFixed(2)));
                                firePhoton(excite.wavelengthNm, start as 1 | 2, 'monochromatic');
                              }
                            }}
                            title="Click row to re-run this transition"
                            className="hover:bg-sky-50/80 dark:hover:bg-[#1C2A45]/70 cursor-pointer transition-colors"
                          >
                            <td className="py-1.5 px-2.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="w-2 h-3 rounded-xs shrink-0"
                                  style={{ backgroundColor: swatch }}
                                />
                                <span>{shortName}</span>
                              </span>
                            </td>
                            <td className="py-1.5 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {tr.upperN}→{tr.lowerN}
                            </td>
                            <td className="py-1.5 px-1.5 text-slate-600 dark:text-slate-300 font-sans text-[11px] whitespace-nowrap">
                              {tr.band}
                            </td>
                            <td className="py-1.5 px-2 text-right font-semibold text-slate-900 dark:text-slate-100">
                              {tr.wavelengthNm >= 1000 ? tr.wavelengthNm.toFixed(1) : tr.wavelengthNm.toFixed(2)}
                            </td>
                            <td className="py-1.5 px-2 text-right text-sky-700 dark:text-sky-400 font-semibold">
                              {tr.deltaEv.toFixed(2)}
                            </td>
                            <td className="py-1.5 px-2 text-right text-slate-600 dark:text-slate-300 hidden sm:table-cell">
                              {tr.frequencyThz.toFixed(1)}
                            </td>
                            <td className="py-1.5 px-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                              ×{entry.count}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {totalTablePages > 1 && (
                <div className="shrink-0 flex items-center justify-between px-2.5 py-1 border-t border-slate-200 dark:border-slate-700/80 bg-slate-100/70 dark:bg-[#152036] text-[11px] font-mono">
                  <button
                    type="button"
                    disabled={safeTablePage === 0}
                    onClick={() => setTablePage((p) => Math.max(0, p - 1))}
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200"
                  >
                    Prev
                  </button>
                  <span className="text-slate-500 dark:text-slate-300">
                    Page {safeTablePage + 1}/{totalTablePages} ({emittedLog.length} lines)
                  </span>
                  <button
                    type="button"
                    disabled={safeTablePage >= totalTablePages - 1}
                    onClick={() => setTablePage((p) => Math.min(totalTablePages - 1, p + 1))}
                    className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200"
                  >
                    Next
                  </button>
                </div>
              )}
              </div>
            </div>
          );
          })()}
        </section>
      </div>
    </div>
  );
};
