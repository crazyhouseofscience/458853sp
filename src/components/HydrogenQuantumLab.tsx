import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Download,
  Flame,
  HelpCircle,
  Lightbulb,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  Thermometer,
  X,
  Zap,
} from 'lucide-react';
import {
  ATOMIC_MODELS,
  AtomicModelId,
  buildRelaxationSteps,
  C_NM_THZ,
  computeHydrogenTransition,
  ENERGY_SOURCE_OPTIONS,
  HC_EV_NM,
  HYDROGEN_LEVELS,
  hydrogenLevelEnergy,
  HydrogenTransition,
  IncidentLightMode,
  matchHydrogenAbsorption,
  matchHydrogenCollision,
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
type ThermalRegime = 'room' | 'plasma';

interface ActivePulse {
  id: number;
  lightMode: IncidentLightMode;
  deliveryKind: 'photon' | 'electron' | 'thermal';
  wavelengthNm: number;
  energyEv: number;
  frequencyThz: number;
  leftoverEv?: number;
  startN: number;
  targetN: number | null;
  relaxSteps: HydrogenTransition[];
  outcome: 'absorb' | 'miss' | 'ionize' | 'classical-bounce' | 'classical-smear' | 'classical-collapse';
  headline: string;
  message: string;
  hint: string;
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
const IR_POOL = [1875.62, 1282.17, 1450.0];
const IONIZING_POOL = [85.0, 72.0, 62.0];
const ELECTRIC_EV_POOL = [10.8, 12.2, 12.9, 13.2];
const PLASMA_EV_POOL = [10.6, 12.3, 12.85, 13.15];

// Tightly proportioned energy rungs inside 460x176 SVG so n=1..5 & ∞ fill the card vertically
const LEVEL_Y: Record<number, number> = {
  1: 162,
  2: 108,
  3: 76,
  4: 51,
  5: 30,
};
const IONIZED_Y = 11;

/**
 * Piecewise slider mapping (0..1000 -> 60..1950 nm) so the UV Lyman & Visible Balmer
 * regions have fine control while still reaching Infrared Paschen lines.
 */
function sliderPosToNm(pos: number): number {
  const clamped = Math.max(0, Math.min(1000, pos));
  if (clamped <= 360) {
    return 60 + (clamped / 360) * (150 - 60);
  }
  if (clamped <= 800) {
    return 150 + ((clamped - 360) / 440) * (720 - 150);
  }
  return 720 + ((clamped - 800) / 200) * (1950 - 720);
}

function nmToSliderPos(nm: number): number {
  if (nm <= 150) {
    return Math.round(((Math.max(60, nm) - 60) / (150 - 60)) * 360);
  }
  if (nm <= 720) {
    return Math.round(360 + ((nm - 150) / (720 - 150)) * 440);
  }
  return Math.round(800 + ((Math.min(1950, nm) - 720) / (1950 - 720)) * 200);
}

function bandLabelForNm(nm: number): string {
  if (nm < 91.18) return 'EUV';
  if (nm < 380) return 'UV';
  if (nm <= 780) return 'Vis';
  return 'IR';
}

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
  const [electricEvChoice, setElectricEvChoice] = useState<number | 'auto'>('auto');
  const [thermalRegime, setThermalRegime] = useState<ThermalRegime>('room');
  const [initialN, setInitialN] = useState<1 | 2 | 3>(1);
  const [relaxMode, setRelaxMode] = useState<'cascade' | 'direct'>('cascade');
  const [slowMotion, setSlowMotion] = useState<boolean>(false);
  const [autoBeam, setAutoBeam] = useState<boolean>(false);
  const [hintPinned, setHintPinned] = useState<boolean>(false);
  const [hintHover, setHintHover] = useState<boolean>(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('chamber');
  const [tablePageSize, setTablePageSize] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerHeight >= 860 ? 6 : 5
  );

  // Animation state
  const [stage, setStage] = useState<SimStage>('idle');
  const [fromN, setFromN] = useState<number>(1);
  const [currentN, setCurrentN] = useState<number>(1);
  const [pulseProgress, setPulseProgress] = useState<number>(0);
  const [emitStepIdx, setEmitStepIdx] = useState<number>(0);
  const [activePulse, setActivePulse] = useState<ActivePulse | null>(null);
  const [emittedLog, setEmittedLog] = useState<EmittedLineEntry[]>([]);
  const [tablePage, setTablePage] = useState<number>(0);
  const [sweepIdx, setSweepIdx] = useState<number>(0);
  const [orbitAngle, setOrbitAngle] = useState<number>(0);

  const pulseCounterRef = useRef(0);
  const lastFrameRef = useRef<number | null>(null);

  const modelSpec = useMemo(
    () => ATOMIC_MODELS.find((m) => m.id === selectedModel) ?? ATOMIC_MODELS[3],
    [selectedModel]
  );

  const energySpec = useMemo(
    () => ENERGY_SOURCE_OPTIONS.find((opt) => opt.id === lightMode) ?? ENERGY_SOURCE_OPTIONS[0],
    [lightMode]
  );

  useEffect(() => {
    const onResize = () => {
      setTablePageSize(window.innerHeight >= 860 ? 6 : 5);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Deterministic preview of the exact photon / particle energy loaded for the next shot
  const queuedPacket = useMemo(() => {
    if (lightMode === 'electric') {
      const ev =
        electricEvChoice === 'auto'
          ? ELECTRIC_EV_POOL[sweepIdx % ELECTRIC_EV_POOL.length]
          : electricEvChoice;
      return {
        deliveryKind: 'electron' as const,
        nm: HC_EV_NM / ev,
        ev,
        thz: 0,
        badge: 'e⁻ Beam',
        primaryLabel: `${ev.toFixed(2)} eV`,
        subLabel: 'e⁻ Collision',
      };
    }

    if (lightMode === 'thermal') {
      const ev =
        thermalRegime === 'room'
          ? 0.04
          : PLASMA_EV_POOL[sweepIdx % PLASMA_EV_POOL.length];
      return {
        deliveryKind: 'thermal' as const,
        nm: HC_EV_NM / ev,
        ev,
        thz: 0,
        badge: thermalRegime === 'room' ? '300 K' : '28,000 K',
        primaryLabel: thermalRegime === 'room' ? '300 K' : '28,000 K',
        subLabel: `${ev.toFixed(2)} eV Heat`,
      };
    }

    const nm =
      lightMode === 'monochromatic'
        ? monoNm
        : lightMode === 'uv'
          ? UV_POOL[sweepIdx % UV_POOL.length]
          : lightMode === 'white'
            ? WHITE_POOL[sweepIdx % WHITE_POOL.length]
            : lightMode === 'ir'
              ? IR_POOL[sweepIdx % IR_POOL.length]
              : lightMode === 'ionizing'
                ? IONIZING_POOL[sweepIdx % IONIZING_POOL.length]
                : VIS_POOL[sweepIdx % VIS_POOL.length];

    const ev = HC_EV_NM / nm;
    const band = bandLabelForNm(nm);
    return {
      deliveryKind: 'photon' as const,
      nm,
      ev,
      thz: C_NM_THZ / nm,
      badge: band,
      primaryLabel: nm >= 1000 ? `${nm.toFixed(0)} nm` : `${nm.toFixed(1)} nm`,
      subLabel: `${ev.toFixed(2)} eV · ${band}`,
    };
  }, [lightMode, monoNm, electricEvChoice, thermalRegime, sweepIdx]);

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
    (overrideNm?: number, overrideInitialN?: 1 | 2 | 3, overrideMode?: IncidentLightMode) => {
      const startLevel = overrideInitialN ?? initialN;
      const effectiveMode = overrideMode ?? (overrideNm !== undefined ? 'monochromatic' : lightMode);

      let deliveryKind: 'photon' | 'electron' | 'thermal' = 'photon';
      let chosenEv = 0;
      let chosenNm = 0;
      let chosenThz = 0;

      if (overrideNm !== undefined) {
        chosenNm = overrideNm;
        chosenEv = HC_EV_NM / overrideNm;
        chosenThz = C_NM_THZ / overrideNm;
      } else if (effectiveMode === 'electric') {
        deliveryKind = 'electron';
        chosenEv =
          electricEvChoice === 'auto'
            ? ELECTRIC_EV_POOL[sweepIdx % ELECTRIC_EV_POOL.length]
            : electricEvChoice;
        chosenNm = HC_EV_NM / chosenEv;
        setSweepIdx((i) => i + 1);
      } else if (effectiveMode === 'thermal') {
        deliveryKind = 'thermal';
        chosenEv =
          thermalRegime === 'room'
            ? 0.04
            : PLASMA_EV_POOL[sweepIdx % PLASMA_EV_POOL.length];
        chosenNm = HC_EV_NM / chosenEv;
        if (thermalRegime === 'plasma') setSweepIdx((i) => i + 1);
      } else {
        if (effectiveMode === 'monochromatic') {
          chosenNm = monoNm;
        } else if (effectiveMode === 'uv') {
          chosenNm = UV_POOL[sweepIdx % UV_POOL.length];
          setSweepIdx((i) => i + 1);
        } else if (effectiveMode === 'white') {
          chosenNm = WHITE_POOL[sweepIdx % WHITE_POOL.length];
          setSweepIdx((i) => i + 1);
        } else if (effectiveMode === 'ir') {
          chosenNm = IR_POOL[sweepIdx % IR_POOL.length];
          setSweepIdx((i) => i + 1);
        } else if (effectiveMode === 'ionizing') {
          chosenNm = IONIZING_POOL[sweepIdx % IONIZING_POOL.length];
          setSweepIdx((i) => i + 1);
        } else {
          chosenNm = VIS_POOL[sweepIdx % VIS_POOL.length];
          setSweepIdx((i) => i + 1);
        }
        chosenEv = HC_EV_NM / chosenNm;
        chosenThz = C_NM_THZ / chosenNm;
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
          deliveryKind,
          wavelengthNm: chosenNm,
          energyEv: chosenEv,
          frequencyThz: chosenThz,
          startN: startLevel,
          targetN: null,
          relaxSteps: [],
          outcome: 'classical-bounce',
          headline: 'Elastic Bounce (No Absorption)',
          message: `Democritus's solid atomos has no electrons or energy levels—the ${chosenEv.toFixed(2)} eV input reflects elastically with zero spectral lines.`,
          hint: 'Switch to Bohr, de Broglie, or Quantum to see quantized electron shells.',
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      if (selectedModel === 'thomson') {
        setActivePulse({
          id,
          lightMode: effectiveMode,
          deliveryKind,
          wavelengthNm: chosenNm,
          energyEv: chosenEv,
          frequencyThz: chosenThz,
          startN: startLevel,
          targetN: null,
          relaxSteps: [],
          outcome: 'classical-smear',
          headline: 'Classical Oscillation (No Quantized Jumps)',
          message: `Embedded negative (−) electrons shake inside the assumed positive space—predicting a continuous smear rather than Hydrogen's sharp lines.`,
          hint: 'Rutherford discovered the dense nucleus in 1911, and Bohr quantized the orbits in 1913.',
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      if (selectedModel === 'rutherford') {
        setActivePulse({
          id,
          lightMode: effectiveMode,
          deliveryKind,
          wavelengthNm: chosenNm,
          energyEv: chosenEv,
          frequencyThz: chosenThz,
          startN: startLevel,
          targetN: null,
          relaxSteps: [],
          outcome: 'classical-collapse',
          headline: 'Classical Orbit Instability',
          message: `Rutherford's unconstrained orbiting electron lacks quantized shells—classical physics predicts continuous radiation and inward spiral collapse.`,
          hint: 'Select Bohr or de Broglie to see why electrons only stay on stable quantized shells.',
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      // Non-photon kinetic/thermal collision branch (Electric e⁻ or Thermal Heat)
      if (deliveryKind === 'electron' || deliveryKind === 'thermal') {
        const collision = matchHydrogenCollision(startLevel, chosenEv);

        if (collision.type === 'ionize') {
          setActivePulse({
            id,
            lightMode: effectiveMode,
            deliveryKind,
            wavelengthNm: chosenNm,
            energyEv: chosenEv,
            frequencyThz: 0,
            leftoverEv: collision.leftoverEv,
            startN: startLevel,
            targetN: null,
            relaxSteps: [],
            outcome: 'ionize',
            headline: `Collisional Ionization: H → H⁺ + e⁻`,
            message: `${deliveryKind === 'electron' ? 'Incoming electron' : 'Thermal collision'} (${chosenEv.toFixed(2)} eV) exceeds n=${startLevel} binding energy (${Math.abs(hydrogenLevelEnergy(startLevel)).toFixed(2)} eV), knocking the electron free.`,
            hint: 'Notice that higher shells (n=2, n=3) are much easier to ionize than ground state n=1.',
          });
          setStage('incoming');
          setPulseProgress(0);
          return;
        }

        if (collision.type === 'excite') {
          const steps = buildRelaxationSteps(collision.targetN, startLevel, relaxMode);
          const t = collision.transition;
          const emitSummary = steps
            .map((s) => `${s.wavelengthNm >= 1000 ? s.wavelengthNm.toFixed(0) : s.wavelengthNm.toFixed(1)} nm (${s.deltaEv.toFixed(2)} eV ${s.band})`)
            .join(' + ');
          setActivePulse({
            id,
            lightMode: effectiveMode,
            deliveryKind,
            wavelengthNm: t.wavelengthNm,
            energyEv: chosenEv,
            frequencyThz: t.frequencyThz,
            leftoverEv: collision.leftoverEv,
            startN: startLevel,
            targetN: collision.targetN,
            relaxSteps: steps,
            outcome: 'absorb',
            headline: `Collision Jump n=${startLevel} → n=${collision.targetN} (Leftover ${collision.leftoverEv.toFixed(2)} eV)`,
            message: `${deliveryKind === 'electron' ? 'Colliding e⁻' : 'Hot 28,000 K impact'} transfers ΔE = ${t.deltaEv.toFixed(2)} eV and keeps ${collision.leftoverEv.toFixed(2)} eV. Electron releases: ${emitSummary}.`,
            hint: `Unlike photons, colliding particles do not need an exact energy match—any K ≥ ΔE works!`,
          });
          setStage('incoming');
          setPulseProgress(0);
          return;
        }

        setActivePulse({
          id,
          lightMode: effectiveMode,
          deliveryKind,
          wavelengthNm: chosenNm,
          energyEv: chosenEv,
          frequencyThz: 0,
          startN: startLevel,
          targetN: null,
          relaxSteps: [],
          outcome: 'miss',
          headline: `Elastic Collision (K < ${collision.minRequiredEv.toFixed(2)} eV needed)`,
          message:
            effectiveMode === 'thermal' && thermalRegime === 'room'
              ? `Room temperature (300 K) averages only 0.04 eV—far below the ${collision.minRequiredEv.toFixed(2)} eV needed to reach n=${startLevel + 1}.`
              : `Incoming ${chosenEv.toFixed(2)} eV is below the minimum ${collision.minRequiredEv.toFixed(2)} eV gap from n=${startLevel}→${startLevel + 1}, so no excitation occurs.`,
          hint:
            effectiveMode === 'thermal' && thermalRegime === 'room'
              ? 'This is why room-temperature H₂ gas is dark! Switch to 28,000 K Plasma to excite emission lines.'
              : `Raise the electron beam energy above ${collision.minRequiredEv.toFixed(2)} eV to cross the first quantum gap.`,
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      // Photon absorption branch
      const match = matchHydrogenAbsorption(startLevel, chosenEv);

      if (match.type === 'ionize') {
        setActivePulse({
          id,
          lightMode: effectiveMode,
          deliveryKind: 'photon',
          wavelengthNm: chosenNm,
          energyEv: chosenEv,
          frequencyThz: chosenThz,
          startN: startLevel,
          targetN: null,
          relaxSteps: [],
          outcome: 'ionize',
          headline: 'Photoionization: H + hν → H⁺ + e⁻',
          message: `Photon energy (${chosenEv.toFixed(2)} eV at ${chosenNm.toFixed(1)} nm) exceeds the ${Math.abs(hydrogenLevelEnergy(startLevel)).toFixed(2)} eV binding energy of n=${startLevel}, ejecting the electron.`,
          hint: 'Any photon above the ionization energy frees the electron into the continuum (no discrete line emitted).',
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      if (match.type === 'absorb') {
        const steps = buildRelaxationSteps(match.targetN, startLevel, relaxMode);
        const t = match.transition;
        const emitSummary = steps
          .map((s) => `${s.wavelengthNm >= 1000 ? s.wavelengthNm.toFixed(0) : s.wavelengthNm.toFixed(1)} nm (${s.deltaEv.toFixed(2)} eV ${s.band})`)
          .join(' + ');
        setActivePulse({
          id,
          lightMode: effectiveMode,
          deliveryKind: 'photon',
          wavelengthNm: t.wavelengthNm,
          energyEv: t.deltaEv,
          frequencyThz: t.frequencyThz,
          startN: startLevel,
          targetN: match.targetN,
          relaxSteps: steps,
          outcome: 'absorb',
          headline: `Quantized Photon Jump n=${startLevel} → n=${match.targetN}`,
          message: `Absorbed exact ΔE = ${t.deltaEv.toFixed(2)} eV (${t.wavelengthNm >= 1000 ? t.wavelengthNm.toFixed(0) : t.wavelengthNm.toFixed(1)} nm). Electron drops back and releases: ${emitSummary}.`,
          hint:
            steps.length > 1
              ? 'Cascade return split the energy down through n=2, creating a visible Balmer photon plus UV!'
              : 'Direct return emitted one photon with the exact same wavelength that was absorbed.',
        });
        setStage('incoming');
        setPulseProgress(0);
        return;
      }

      const isVisMissFromGround = startLevel === 1 && chosenEv >= 1.6 && chosenEv < 4.5;
      const isIrMiss = chosenEv < 1.5;

      const hintText = isVisMissFromGround
        ? `Visible light (${chosenEv.toFixed(2)} eV / ${chosenNm.toFixed(0)} nm) cannot bridge the 10.20 eV gap from n=1→2. Ground-state Hydrogen is transparent to visible light!`
        : isIrMiss
          ? `Infrared photon (${chosenEv.toFixed(2)} eV / ${chosenNm.toFixed(0)} nm) is too weak for n=${startLevel} (needs ${match.nearestGapEv.toFixed(2)} eV to reach n=${match.nearestTargetN}).`
          : `Non-resonant photon (${chosenEv.toFixed(2)} eV / ${chosenNm.toFixed(1)} nm) misses every allowed ΔE from n=${startLevel} (nearest n=${match.nearestTargetN} needs ${match.nearestGapEv.toFixed(2)} eV).`;

      setActivePulse({
        id,
        lightMode: effectiveMode,
        deliveryKind: 'photon',
        wavelengthNm: chosenNm,
        energyEv: chosenEv,
        frequencyThz: chosenThz,
        startN: startLevel,
        targetN: null,
        relaxSteps: [],
        outcome: 'miss',
        headline: 'Transmitted Unabsorbed (ΔE Mismatch)',
        message: hintText,
        hint: isVisMissFromGround
          ? 'Try clicking "Try n=2 Excited", or switch Energy to UV Photons or Electric e⁻!'
          : isIrMiss && startLevel < 3
            ? 'Switch Start Electron to n=3 to excite Paschen infrared transitions!'
            : 'Photons must match ΔE = E_upper − E_lower almost exactly, or the atom ignores them.',
      });
      setStage('incoming');
      setPulseProgress(0);
    },
    [initialN, lightMode, monoNm, electricEvChoice, thermalRegime, sweepIdx, selectedModel, relaxMode]
  );

  // Spacebar fires a single pulse when focus is outside inputs/buttons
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

  // Multi-phase animation driver with smooth discrete jumps & optional Slow-Mo
  useEffect(() => {
    if (stage === 'idle') return;

    const speedFactor = slowMotion ? 1.85 : 1.0;
    const baseMs =
      stage === 'incoming'
        ? 780
        : stage === 'jumping'
          ? 520
          : stage === 'excited'
            ? 800
            : stage === 'emitting'
              ? 880
              : 860;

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

  // Auto-stream timer
  useEffect(() => {
    if (!autoBeam || stage !== 'idle') return;
    const timer = window.setTimeout(() => {
      firePhoton();
    }, 340);
    return () => window.clearTimeout(timer);
  }, [autoBeam, stage, firePhoton]);

  const activeEmitTransition =
    stage === 'emitting' && activePulse ? activePulse.relaxSteps[emitStepIdx] ?? null : null;

  const lastTransition = emittedLog[0]?.transition ?? null;

  // Enlarged Atom Geometry inside 430x280 Chamber SVG so shells fill the frame cleanly
  const cx = 264;
  const cy = 132;
  const radiusForN = (n: number) => 23 + (n - 1) * 25.5;

  // Discrete quantized shell radius — electrons only occupy allowed shells n = 1..5
  const electronR = radiusForN(currentN);
  const fromR = radiusForN(fromN);
  const electronX = cx + electronR * Math.cos(orbitAngle);
  const electronY = cy + electronR * Math.sin(orbitAngle);

  const incidentWaveColor =
    activePulse?.deliveryKind === 'electron'
      ? '#38BDF8'
      : activePulse?.deliveryKind === 'thermal'
        ? '#F59E0B'
        : activePulse?.lightMode === 'white' && stage === 'incoming'
          ? '#F8FAFC'
          : activePulse?.lightMode === 'visible' && stage === 'incoming'
            ? '#FDE047'
            : activePulse && stage !== 'idle'
              ? photonDisplayColor(activePulse.wavelengthNm)
              : lightMode === 'electric'
                ? '#38BDF8'
                : lightMode === 'thermal'
                  ? '#F59E0B'
                  : lightMode === 'white'
                    ? '#F8FAFC'
                    : photonDisplayColor(queuedPacket.nm);

  const incomingX = 100 + pulseProgress * (cx - 118);
  const transmittedX = cx + pulseProgress * 114;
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

  const totalTablePages = Math.max(1, Math.ceil(emittedLog.length / tablePageSize));
  const safeTablePage = Math.min(tablePage, totalTablePages - 1);
  const pagedEmittedLog = emittedLog.slice(
    safeTablePage * tablePageSize,
    (safeTablePage + 1) * tablePageSize
  );

  const fireActionLabel =
    lightMode === 'electric'
      ? 'Send e⁻ Pulse'
      : lightMode === 'thermal'
        ? 'Collide Atom'
        : 'Fire 1 Photon';

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1.5 overflow-hidden">
      {/* Compact narrow-screen view toggle only below md (768px) */}
      <div className="md:hidden shrink-0 flex items-center justify-between gap-2 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-lg px-2.5 py-1">
        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">View</span>
        <div className="inline-flex p-0.5 bg-slate-100 dark:bg-[#182238] rounded-md">
          <button
            type="button"
            onClick={() => setMobileTab('chamber')}
            className={`px-2.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${
              mobileTab === 'chamber'
                ? 'bg-white dark:bg-[#080C15] text-slate-900 dark:text-slate-100'
                : 'text-slate-500 dark:text-slate-300'
            }`}
          >
            Reaction Chamber
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('levels')}
            className={`px-2.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap ${
              mobileTab === 'levels'
                ? 'bg-white dark:bg-[#080C15] text-slate-900 dark:text-slate-100'
                : 'text-slate-500 dark:text-slate-300'
            }`}
          >
            Levels &amp; Data
          </button>
        </div>
      </div>

      {/* Main 12-column Zero-Scrollbar Balanced Stage (50/50 split) */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-2 overflow-hidden">
        {/* LEFT STAGE (6 cols): Compact Dropdown Controls + Maximized Reaction Chamber */}
        <section
          className={`md:col-span-6 flex-col gap-1.5 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2 sm:p-2.5 overflow-hidden ${
            mobileTab === 'chamber' ? 'flex' : 'hidden md:flex'
          }`}
        >
          {/* Single Compact Control Row: Model Dropdown + Energy Dropdown + Start n + Return + Speed */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>Model</span>
                <select
                  aria-label="Atomic model"
                  value={selectedModel}
                  onChange={(e) => {
                    onSelectModel(e.target.value as AtomicModelId);
                    setStage('idle');
                    setFromN(initialN);
                    setCurrentN(initialN);
                  }}
                  title={modelSpec.summary}
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  {ATOMIC_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.shortTitle} ({m.year})
                    </option>
                  ))}
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                <span>Energy</span>
                <select
                  aria-label="Energy source"
                  value={lightMode}
                  onChange={(e) => setLightMode(e.target.value as IncidentLightMode)}
                  title={`${energySpec.label}: ${energySpec.studentHint}`}
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <optgroup label="Electromagnetic Light (Photons)">
                    {ENERGY_SOURCE_OPTIONS.filter((o) => o.category === 'light').map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Particle & Thermal Collisions">
                    {ENERGY_SOURCE_OPTIONS.filter((o) => o.category === 'other').map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              <div
                className="inline-flex p-0.5 rounded-md bg-slate-100 dark:bg-[#182238]"
                role="group"
                aria-label="Initial electron energy state"
              >
                {([1, 2, 3] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      setInitialN(n);
                      setStage('idle');
                      setFromN(n);
                      setCurrentN(n);
                    }}
                    title={`Start electron at n=${n} (${hydrogenLevelEnergy(n).toFixed(2)} eV)`}
                    className={`px-2 py-0.5 rounded text-xs font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      initialN === n
                        ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    n={n}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setRelaxMode((m) => (m === 'cascade' ? 'direct' : 'cascade'))}
                title="Cascade steps down through n=2; Direct drops straight back to start"
                className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap hover:border-indigo-400 cursor-pointer"
              >
                {relaxMode === 'cascade' ? 'Cascade' : 'Direct'}
              </button>

              <button
                type="button"
                onClick={() => setSlowMotion((s) => !s)}
                title="Toggle 0.5x slow motion"
                className={`px-2 py-1 rounded-md border text-xs font-mono font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  slowMotion
                    ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-slate-600 dark:text-slate-200'
                }`}
              >
                {slowMotion ? '0.5×' : '1×'}
              </button>
            </div>
          </div>

          {/* Slim Conditional Tuning Strip (1 line only when Custom λ / Electric e⁻ / Heat is active) */}
          {lightMode === 'monochromatic' && (
            <div className="shrink-0 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 px-2.5 py-1 flex flex-wrap sm:flex-nowrap items-center gap-2 text-xs">
              <label
                htmlFor="mono-wavelength-slider"
                className="font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap"
              >
                λ:
              </label>
              <input
                id="mono-wavelength-slider"
                type="range"
                min={0}
                max={1000}
                step={1}
                value={nmToSliderPos(monoNm)}
                onChange={(e) => setMonoNm(Number(sliderPosToNm(Number(e.target.value)).toFixed(2)))}
                className="flex-1 min-w-[100px] accent-indigo-600"
              />
              <div className="flex items-center gap-1.5 font-mono tabular-nums text-[11px] shrink-0">
                <span
                  className="w-2.5 h-2.5 rounded-xs"
                  style={{ backgroundColor: photonDisplayColor(monoNm) }}
                />
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  {monoNm >= 1000 ? monoNm.toFixed(0) : monoNm.toFixed(1)} nm
                </span>
                <span className="text-indigo-700 dark:text-cyan-400 font-semibold">
                  {(HC_EV_NM / monoNm).toFixed(2)} eV
                </span>
              </div>
              <select
                aria-label="Jump to preset wavelength"
                value=""
                onChange={(e) => {
                  const nm = Number(e.target.value);
                  if (!Number.isNaN(nm) && nm > 0) {
                    setMonoNm(nm);
                    firePhoton(nm);
                  }
                }}
                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182238] text-slate-700 dark:text-slate-200 font-mono text-[11px] font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer shrink-0"
              >
                <option value="">Line Presets…</option>
                {MONOCHROMATIC_PRESETS.map((p) => (
                  <option key={p.wavelengthNm} value={p.wavelengthNm}>
                    {p.label} — {p.hint}
                  </option>
                ))}
              </select>
            </div>
          )}

          {lightMode === 'electric' && (
            <div className="shrink-0 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 px-2.5 py-1 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                Discharge e⁻ Energy:
              </span>
              <select
                aria-label="Electron kinetic energy"
                value={String(electricEvChoice)}
                onChange={(e) =>
                  setElectricEvChoice(e.target.value === 'auto' ? 'auto' : Number(e.target.value))
                }
                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182238] text-slate-800 dark:text-slate-100 font-mono text-[11px] font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer"
              >
                <option value="auto">Auto Cycle (10.8–13.2 eV)</option>
                <option value="9">9.0 eV (Below n=2 gap — Elastic)</option>
                <option value="10.8">10.8 eV (Excites n=2 + 0.60 eV left)</option>
                <option value="12.2">12.2 eV (Excites n=3 + 0.11 eV left)</option>
                <option value="13.2">13.2 eV (Excites n=5 + 0.14 eV left)</option>
              </select>
            </div>
          )}

          {lightMode === 'thermal' && (
            <div className="shrink-0 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 px-2.5 py-1 flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                <Thermometer className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                Gas Temperature:
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setThermalRegime('room')}
                  className={`px-2 py-0.5 rounded border font-mono text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    thermalRegime === 'room'
                      ? 'border-indigo-500 bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192A] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  300 K Room (0.04 eV)
                </button>
                <button
                  type="button"
                  onClick={() => setThermalRegime('plasma')}
                  className={`px-2 py-0.5 rounded border font-mono text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    thermalRegime === 'plasma'
                      ? 'border-amber-500 bg-amber-500 text-slate-950'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192A] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  28,000 K Plasma (~12.8 eV)
                </button>
              </div>
            </div>
          )}

          {/* Chamber + Single-Line Firing Bar + On-Demand Hover/Click Hint Popover */}
          <div className="flex-1 min-h-0 relative rounded-lg border border-slate-300 dark:border-slate-800 bg-[#060A14] overflow-hidden flex flex-col">
            {/* TOP FIRING BAR (Single non-wrapping line on sm+) */}
            <div className="shrink-0 bg-slate-900 border-b border-slate-800 px-2.5 py-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => firePhoton()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-600 text-slate-950 text-xs sm:text-sm font-bold shadow-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>{fireActionLabel}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAutoBeam((b) => !b)}
                  title="Automatically fire pulses one after another"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    autoBeam
                      ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30'
                      : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  {autoBeam ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{autoBeam ? 'Pause' : 'Auto Stream'}</span>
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
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Reset</span>
                </button>
              </div>

              {/* Next Loaded Input Preview + Compact Step Badge */}
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-300 whitespace-nowrap truncate">
                  <span className="text-slate-400 hidden sm:inline">Next:</span>
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{
                      backgroundColor:
                        queuedPacket.deliveryKind === 'electron'
                          ? '#38BDF8'
                          : queuedPacket.deliveryKind === 'thermal'
                            ? '#F59E0B'
                            : photonDisplayColor(queuedPacket.nm),
                    }}
                  />
                  <span className="font-semibold text-slate-100">{queuedPacket.primaryLabel}</span>
                  <span className="text-slate-500 hidden sm:inline" aria-hidden="true">·</span>
                  <span className="text-cyan-300 hidden sm:inline">{queuedPacket.subLabel}</span>
                </div>

                <div className="hidden 2xl:flex items-center gap-1 text-[10px] font-mono shrink-0">
                  {[
                    { step: 1, label: '1. Input' },
                    { step: 2, label: '2. Jump' },
                    { step: 3, label: '3. Emit' },
                  ].map((item, idx) => {
                    const isCurrent = activePhaseStep === item.step;
                    const isDone = activePhaseStep > item.step;
                    return (
                      <React.Fragment key={item.step}>
                        <span
                          className={`px-1.5 py-0.5 rounded transition-colors ${
                            isCurrent
                              ? 'bg-indigo-600 text-slate-950 font-bold'
                              : isDone
                                ? 'bg-slate-800 text-cyan-300'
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

            {/* ENLARGED OPTICAL / COLLISION INTERACTION SVG CHAMBER (430x280 viewBox fills container cleanly) */}
            <div className="flex-1 min-h-0 relative">
              <svg
                viewBox="0 0 430 280"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full select-none block"
                role="img"
                aria-label={`Hydrogen atom simulation using the ${modelSpec.name} model`}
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

                {/* Optical / Beam Axis Guide */}
                <line x1="98" y1={cy} x2="418" y2={cy} stroke="#1E293B" strokeDasharray="4 4" strokeWidth="1" />

                {/* Interactive Left Source Emitter */}
                <g
                  onClick={() => firePhoton()}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label="Click emitter to fire energy pulse"
                >
                  <rect
                    x="8"
                    y={cy - 34}
                    width="88"
                    height="68"
                    rx="8"
                    fill="#0F172A"
                    stroke={stage === 'incoming' ? incidentWaveColor : '#334155'}
                    strokeWidth="1.6"
                  />
                  <rect x="90" y={cy - 12} width="9" height="24" rx="2" fill="#1E293B" stroke="#475569" />
                  <circle
                    cx="98"
                    cy={cy}
                    r="5.5"
                    fill={incidentWaveColor}
                    opacity={stage === 'incoming' ? 1 : 0.85}
                  />
                  <text
                    x="51"
                    y={cy - 6}
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="11.5"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {queuedPacket.primaryLabel}
                  </text>
                  <text
                    x="51"
                    y={cy + 12}
                    textAnchor="middle"
                    fill={incidentWaveColor}
                    fontSize="9.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {queuedPacket.subLabel}
                  </text>
                </g>

                {/* ATOMIC MODEL VISUALIZATIONS */}
                {selectedModel === 'democritus' && (
                  <g>
                    <circle cx={cx} cy={cy} r="78" fill="url(#h-atomos-sphere)" stroke="#64748B" strokeWidth="1.8" />
                    <text x={cx} y={cy + 4} textAnchor="middle" fill="#E2E8F0" fontSize="14" fontWeight="700">
                      Solid Atomos
                    </text>
                    <text x={cx} y={272} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
                      Indivisible sphere · No internal electrons
                    </text>
                  </g>
                )}

                {selectedModel === 'thomson' && (
                  <g>
                    <circle
                      cx={cx}
                      cy={cy}
                      r="84"
                      fill="url(#thomson-pudding)"
                      stroke="#F43F5E"
                      strokeOpacity="0.65"
                      strokeWidth="1.5"
                    />
                    <text
                      x={cx}
                      y={cy - 94}
                      textAnchor="middle"
                      fill="#FDA4AF"
                      fontSize="10.5"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      Uniform Positive (+) Space (Assumed)
                    </text>
                    {[
                      { dx: -38, dy: -30, phase: 0 },
                      { dx: 32, dy: -34, phase: 1.3 },
                      { dx: 0, dy: 0, phase: 2.1 },
                      { dx: -34, dy: 32, phase: 3.4 },
                      { dx: 38, dy: 28, phase: 4.5 },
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
                          <circle cx={ex} cy={ey} r="8.5" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="1.3" />
                          <text
                            x={ex}
                            y={ey + 3.8}
                            textAnchor="middle"
                            fill="#082F49"
                            fontSize="12.5"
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
                      fontSize="10.5"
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
                      rx="104"
                      ry="66"
                      fill="none"
                      stroke="#475569"
                      strokeDasharray="4 4"
                      strokeWidth="1.3"
                      transform={`rotate(-18 ${cx} ${cy})`}
                    />
                    {stage === 'transmitted' && activePulse?.outcome === 'classical-collapse' && (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={Math.max(14, 88 * (1 - pulseProgress * 0.78))}
                        fill="none"
                        stroke="#F97316"
                        strokeDasharray="3 3"
                        strokeWidth="1.8"
                      />
                    )}
                    <circle cx={cx} cy={cy} r="14" fill="url(#h-nucleus-glow)" />
                    <circle cx={cx} cy={cy} r="6" fill="#F97316" />
                    <circle
                      cx={
                        cx +
                        Math.cos(orbitAngle * 1.8) *
                          (stage === 'transmitted' ? Math.max(14, 88 * (1 - pulseProgress * 0.72)) : 90)
                      }
                      cy={
                        cy +
                        Math.sin(orbitAngle * 1.8) *
                          (stage === 'transmitted' ? Math.max(12, 62 * (1 - pulseProgress * 0.72)) : 62)
                      }
                      r="7.5"
                      fill="#38BDF8"
                      stroke="#E0F2FE"
                      strokeWidth="1.4"
                    />
                    <text x={cx} y={272} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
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
                          ? activePulse.deliveryKind === 'electron'
                            ? '#38BDF8'
                            : activePulse.deliveryKind === 'thermal'
                              ? '#F59E0B'
                              : photonDisplayColor(activePulse.wavelengthNm)
                          : stage === 'emitting' && activeEmitTransition
                            ? activeEmitTransition.band === 'Visible'
                              ? wavelengthToCssColor(activeEmitTransition.wavelengthNm)
                              : activeEmitTransition.band === 'IR'
                                ? '#FB7185'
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
                              strokeWidth="6.5"
                              strokeOpacity={stage === 'excited' ? 0.24 : 0.38}
                            />
                          )}
                          <circle
                            cx={cx}
                            cy={cy}
                            r={r}
                            fill="none"
                            stroke={isActive ? (stage === 'jumping' || stage === 'emitting' ? jumpHighlightColor : '#38BDF8') : '#334155'}
                            strokeWidth={isActive ? 2.6 : 1.1}
                            strokeDasharray={isActive ? undefined : '3 3'}
                          />
                          <text
                            x={cx + 5}
                            y={cy - r + 12}
                            fill={isActive ? '#7DD3FC' : '#64748B'}
                            fontSize="10.5"
                            fontWeight={isActive ? '700' : '500'}
                            fontFamily="JetBrains Mono, monospace"
                          >
                            n={n}
                          </text>
                        </g>
                      );
                    })}
                    <circle cx={cx} cy={cy} r="13" fill="url(#h-nucleus-glow)" />
                    <circle cx={cx} cy={cy} r="6" fill="#F97316" />

                    {/* Discrete Quantum Leap Cue directly between allowed shells */}
                    {stage !== 'ionized' &&
                      (stage === 'jumping' || stage === 'emitting') &&
                      fromN !== currentN &&
                      (() => {
                        const ux = Math.cos(orbitAngle);
                        const uy = Math.sin(orbitAngle);
                        const sign = currentN > fromN ? 1 : -1;
                        const leapColor =
                          stage === 'jumping' && activePulse
                            ? activePulse.deliveryKind === 'electron'
                              ? '#38BDF8'
                              : activePulse.deliveryKind === 'thermal'
                                ? '#F59E0B'
                                : photonDisplayColor(activePulse.wavelengthNm)
                            : activeEmitTransition
                              ? activeEmitTransition.band === 'Visible'
                                ? wavelengthToCssColor(activeEmitTransition.wavelengthNm)
                                : activeEmitTransition.band === 'IR'
                                  ? '#FB7185'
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
                              strokeWidth="1.7"
                              strokeDasharray="2 2"
                            />
                            <line
                              x1={startX}
                              y1={startY}
                              x2={baseX}
                              y2={baseY}
                              stroke={leapColor}
                              strokeWidth="2.4"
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
                          r="8"
                          fill="#38BDF8"
                          stroke="#F8FAFC"
                          strokeWidth="1.7"
                        />
                        <text
                          x={electronX > cx + 52 ? electronX - 11 : electronX + 11}
                          y={electronY - 6}
                          textAnchor={electronX > cx + 52 ? 'end' : 'start'}
                          fill="#E0F2FE"
                          fontSize="11"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          e⁻ (n={currentN})
                        </text>
                      </g>
                    )}
                    <text x={cx} y={272} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
                      Bohr Quantized Shells · n={stage === 'ionized' ? '∞ (H⁺)' : currentN} ({hydrogenLevelEnergy(currentN).toFixed(2)} eV)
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
                        strokeWidth="1.1"
                        strokeDasharray="2 3"
                      />
                    ))}
                    {stage !== 'ionized' && (
                      <path
                        d={buildDeBroglieWavePath(cx, cy, electronR, currentN, orbitAngle * 2)}
                        fill="none"
                        stroke="#38BDF8"
                        strokeWidth="3"
                      />
                    )}
                    <circle cx={cx} cy={cy} r="12" fill="url(#h-nucleus-glow)" />
                    <circle cx={cx} cy={cy} r="5.5" fill="#F97316" />
                    <text x={cx} y={272} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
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
                        strokeWidth="1"
                        strokeDasharray="2 4"
                      />
                    ))}
                    {stage !== 'ionized' && currentN === 1 && (
                      <circle cx={cx} cy={cy} r={electronR + 16} fill="url(#quantum-1s-cloud)" />
                    )}
                    {stage !== 'ionized' && currentN >= 2 && (
                      <g>
                        <ellipse
                          cx={cx}
                          cy={cy - electronR * 0.54}
                          rx={20 + currentN * 4.8}
                          ry={electronR * 0.54}
                          fill="url(#quantum-lobe-cloud)"
                        />
                        <ellipse
                          cx={cx}
                          cy={cy + electronR * 0.54}
                          rx={20 + currentN * 4.8}
                          ry={electronR * 0.54}
                          fill="url(#quantum-lobe-cloud)"
                        />
                      </g>
                    )}
                    <circle cx={cx} cy={cy} r="11" fill="url(#h-nucleus-glow)" />
                    <circle cx={cx} cy={cy} r="5" fill="#F97316" />
                    <text x={cx} y={272} textAnchor="middle" fill="#94A3B8" fontSize="10.5" fontFamily="JetBrains Mono, monospace">
                      Schrödinger |ψ|² Cloud · Orbital: {stage === 'ionized' ? 'Free Continuum' : currentN === 1 ? '1s (l=0)' : `${currentN}p (l=1)`}
                    </text>
                  </g>
                )}

                {/* INCIDENT ENERGY PACKET (Photon Wave OR Electric e⁻ OR Thermal Particle) */}
                {stage === 'incoming' && activePulse && (
                  <g transform={`translate(${incomingX}, ${cy})`}>
                    {activePulse.deliveryKind === 'electron' ? (
                      <>
                        <line x1="-26" y1="-3" x2="-8" y2="-3" stroke="#38BDF8" strokeWidth="1.5" strokeOpacity="0.6" />
                        <line x1="-30" y1="3" x2="-8" y2="3" stroke="#38BDF8" strokeWidth="1.5" strokeOpacity="0.6" />
                        <circle cx="0" cy="0" r="8.5" fill="#0EA5E9" stroke="#F8FAFC" strokeWidth="1.5" />
                        <text x="0" y="3.5" textAnchor="middle" fill="#082F49" fontSize="10" fontWeight="800" fontFamily="JetBrains Mono, monospace">
                          e⁻
                        </text>
                        <rect x="-54" y="-31" width="114" height="18" rx="4" fill="#0F172A" stroke="#38BDF8" strokeWidth="1" />
                        <text x="3" y="-18.5" textAnchor="middle" fill="#F8FAFC" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                          e⁻ KE: {activePulse.energyEv.toFixed(2)} eV
                        </text>
                      </>
                    ) : activePulse.deliveryKind === 'thermal' ? (
                      <>
                        <line x1="-24" y1="-4" x2="-10" y2="-4" stroke="#F59E0B" strokeWidth="1.6" strokeOpacity="0.65" />
                        <line x1="-28" y1="4" x2="-10" y2="4" stroke="#F59E0B" strokeWidth="1.6" strokeOpacity="0.65" />
                        <circle cx="0" cy="0" r="9" fill="#F59E0B" stroke="#FEF3C7" strokeWidth="1.5" />
                        <text x="0" y="3" textAnchor="middle" fill="#451A03" fontSize="8.5" fontWeight="800" fontFamily="JetBrains Mono, monospace">
                          kT
                        </text>
                        <rect x="-56" y="-31" width="118" height="18" rx="4" fill="#0F172A" stroke="#F59E0B" strokeWidth="1" />
                        <text x="3" y="-18.5" textAnchor="middle" fill="#FEF3C7" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                          Heat KE: {activePulse.energyEv.toFixed(2)} eV
                        </text>
                      </>
                    ) : (
                      <>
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
                        <rect x="-56" y="-31" width="122" height="18" rx="4" fill="#0F172A" stroke={incidentWaveColor} strokeWidth="1" />
                        <text
                          x="5"
                          y="-18.5"
                          textAnchor="middle"
                          fill="#F8FAFC"
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {activePulse.energyEv.toFixed(2)} eV · {activePulse.wavelengthNm >= 1000 ? activePulse.wavelengthNm.toFixed(0) : activePulse.wavelengthNm.toFixed(1)} nm
                        </text>
                      </>
                    )}
                  </g>
                )}

                {/* LEFTOVER SCATTERED PARTICLE */}
                {(stage === 'jumping' || stage === 'excited') &&
                  activePulse &&
                  activePulse.outcome === 'absorb' &&
                  activePulse.deliveryKind !== 'photon' &&
                  activePulse.leftoverEv !== undefined && (
                    <g
                      transform={`translate(${cx + 16 + pulseProgress * 105}, ${cy + 14 + pulseProgress * 66})`}
                      opacity={stage === 'jumping' ? 0.95 : Math.max(0.25, 1 - pulseProgress)}
                    >
                      <circle
                        cx="0"
                        cy="0"
                        r="6.5"
                        fill={activePulse.deliveryKind === 'electron' ? '#38BDF8' : '#F59E0B'}
                        stroke="#F8FAFC"
                        strokeWidth="1.2"
                      />
                      <rect x="-82" y="10" width="118" height="17" rx="4" fill="#0F172A" stroke="#334155" strokeWidth="1" />
                      <text x="-23" y="21.5" textAnchor="middle" fill="#E2E8F0" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                        KE left: {activePulse.leftoverEv.toFixed(2)} eV
                      </text>
                    </g>
                  )}

                {/* TRANSMITTED / ELASTIC BOUNCE */}
                {stage === 'transmitted' && activePulse && (
                  <g transform={`translate(${transmittedX}, ${cy})`}>
                    {activePulse.deliveryKind === 'photon' ? (
                      <>
                        <path d={photonWavePath} fill="none" stroke={incidentWaveColor} strokeWidth="5.5" strokeOpacity="0.25" />
                        <path d={photonWavePath} fill="none" stroke={incidentWaveColor} strokeWidth="2.8" />
                        <polygon points="8,-5 18,0 8,5" fill={incidentWaveColor} />
                      </>
                    ) : (
                      <circle
                        cx="0"
                        cy="0"
                        r="7"
                        fill={activePulse.deliveryKind === 'electron' ? '#38BDF8' : '#F59E0B'}
                        stroke="#F8FAFC"
                        strokeWidth="1.2"
                      />
                    )}
                    <rect x="-56" y="-30" width="106" height="17" rx="4" fill="#0F172A" stroke="#64748B" strokeWidth="1" />
                    <text x="-3" y="-18" textAnchor="middle" fill="#E2E8F0" fontSize="9.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                      {activePulse.deliveryKind === 'photon' ? 'PASSED THROUGH' : 'ELASTIC (K < ΔE)'}
                    </text>
                  </g>
                )}

                {/* BOUNCED (Democritus) */}
                {stage === 'bounced' && activePulse && (
                  <g transform={`translate(${cx - 64 - pulseProgress * 105}, ${cy - pulseProgress * 66})`}>
                    <circle cx="0" cy="0" r="8" fill={incidentWaveColor} fillOpacity="0.25" />
                    <circle cx="0" cy="0" r="5" fill={incidentWaveColor} />
                    <text x="0" y="-12" textAnchor="middle" fill="#F8FAFC" fontSize="10" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                      BOUNCED OFF
                    </text>
                  </g>
                )}

                {/* EMITTED QUANTIZED PHOTON PACKET */}
                {stage === 'emitting' && activeEmitTransition && (
                  <g transform={`translate(${cx + 18 + pulseProgress * 96}, ${cy - 10 - pulseProgress * 64})`}>
                    {(() => {
                      const col =
                        activeEmitTransition.band === 'Visible'
                          ? wavelengthToCssColor(activeEmitTransition.wavelengthNm)
                          : activeEmitTransition.band === 'IR'
                            ? '#FB7185'
                            : '#C084FC';
                      return (
                        <>
                          <path d={photonWavePath} fill="none" stroke={col} strokeWidth="6.5" strokeOpacity="0.28" />
                          <path d={photonWavePath} fill="none" stroke={col} strokeWidth="3.2" />
                          <polygon points="8,-5 18,0 8,5" fill={col} />
                          <rect x="-106" y="-32" width="154" height="18" rx="4" fill="#0F172A" stroke={col} strokeWidth="1.2" />
                          <text
                            x="-29"
                            y="-19.5"
                            textAnchor="middle"
                            fill="#F8FAFC"
                            fontSize="9.5"
                            fontWeight="700"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            EMIT {activeEmitTransition.deltaEv.toFixed(2)} eV ({activeEmitTransition.wavelengthNm >= 1000 ? activeEmitTransition.wavelengthNm.toFixed(0) : activeEmitTransition.wavelengthNm.toFixed(1)} nm)
                          </text>
                        </>
                      );
                    })()}
                  </g>
                )}

                {/* IONIZED ELECTRON */}
                {stage === 'ionized' && (
                  <g transform={`translate(${cx + 28 + pulseProgress * 95}, ${cy - 18 - pulseProgress * 45})`}>
                    <circle cx="0" cy="0" r="6.5" fill="#38BDF8" stroke="#F8FAFC" strokeWidth="1.2" />
                    <text x="-8" y="-12" textAnchor="middle" fill="#7DD3FC" fontSize="10.5" fontWeight="700" fontFamily="JetBrains Mono, monospace">
                      e⁻ EJECTED (H⁺)
                    </text>
                  </g>
                )}
              </svg>

              {/* Floating Hover/Click Hint & Details Popover */}
              {(hintPinned || hintHover) && (
                <div
                  onMouseEnter={() => setHintHover(true)}
                  onMouseLeave={() => setHintHover(false)}
                  className="absolute bottom-2 right-2 left-2 sm:left-auto sm:w-[370px] z-20 rounded-xl bg-slate-900/95 backdrop-blur-sm border border-amber-400/50 shadow-2xl p-3 text-xs text-slate-200 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-bold text-amber-300">
                      <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {activePulse ? activePulse.headline : `${modelSpec.shortTitle} · ${energySpec.label}`}
                      </span>
                    </div>
                    {hintPinned && (
                      <button
                        type="button"
                        onClick={() => {
                          setHintPinned(false);
                          setHintHover(false);
                        }}
                        aria-label="Close hint popover"
                        className="p-0.5 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <p className="text-slate-300 leading-relaxed">
                    {activePulse ? activePulse.message : modelSpec.lightResponse}
                  </p>

                  <div className="rounded-lg bg-amber-950/50 border border-amber-500/30 px-2.5 py-1.5 text-[11px] text-amber-200 leading-relaxed">
                    <strong className="text-amber-300">Student Hint: </strong>
                    {activePulse ? activePulse.hint : energySpec.studentHint}
                  </div>
                </div>
              )}
            </div>

            {/* ULTRA-LEAN SINGLE-LINE RESULT FOOTER + HOVER/CLICK HINT TRIGGER */}
            <div className="shrink-0 border-t border-slate-800 bg-slate-950 px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                {activePulse?.outcome === 'absorb' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                ) : activePulse?.outcome === 'ionize' ? (
                  <Flame className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                ) : activePulse ? (
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                ) : (
                  <Radio className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden="true" />
                )}

                <span className="font-bold text-slate-100 truncate">
                  {activePulse
                    ? activePulse.headline
                    : `${energySpec.label} Ready · ${queuedPacket.primaryLabel}`}
                </span>
                <span className="hidden lg:inline text-slate-400 truncate text-[11px]">
                  {activePulse
                    ? `— ${activePulse.message}`
                    : `— Press "${fireActionLabel}" or Spacebar`}
                </span>
              </div>

              {/* Contextual Quick-Fix CTA + Hover/Click Hint Trigger */}
              <div className="flex items-center gap-1.5 shrink-0">
                {activePulse?.outcome === 'miss' && initialN === 1 && lightMode === 'visible' && (
                  <button
                    type="button"
                    onClick={() => {
                      setInitialN(2);
                      firePhoton(656.47, 2, 'visible');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-400/50 text-cyan-200 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <span>Try n=2</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}

                {activePulse?.outcome === 'miss' && lightMode === 'ir' && initialN < 3 && (
                  <button
                    type="button"
                    onClick={() => {
                      setInitialN(3);
                      firePhoton(1875.62, 3, 'ir');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <span>Try n=3 (IR)</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}

                {activePulse?.outcome === 'miss' && lightMode === 'thermal' && thermalRegime === 'room' && (
                  <button
                    type="button"
                    onClick={() => setThermalRegime('plasma')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/50 text-amber-200 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <span>28,000 K</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}

                <button
                  type="button"
                  onMouseEnter={() => setHintHover(true)}
                  onMouseLeave={() => setHintHover(false)}
                  onFocus={() => setHintHover(true)}
                  onBlur={() => setHintHover(false)}
                  onClick={() => setHintPinned((p) => !p)}
                  aria-expanded={hintPinned || hintHover}
                  title="Hover or click to view physics explanation & student hint"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    hintPinned || hintHover
                      ? 'border-amber-400 bg-amber-500/25 text-amber-200'
                      : 'border-slate-700 bg-slate-900 text-amber-300 hover:border-amber-400/70'
                  }`}
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Why? / Hint</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT STAGE (6 cols): Proportionate Energy Level Ladder + Enlarged 3-Band Spectrum + Data Table */}
        <section
          className={`md:col-span-6 flex-col gap-1.5 min-h-0 overflow-hidden ${
            mobileTab === 'levels' ? 'flex' : 'hidden md:flex'
          }`}
        >
          {/* Upper Right: Hydrogen Energy Levels (380x176 tight viewBox eliminates horizontal dead voids) */}
          <div className="flex-[7] min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2 sm:p-2.5 flex flex-col gap-1 overflow-hidden">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                  Hydrogen Energy Levels
                </h2>
                <span className="hidden sm:inline text-xs text-slate-600 dark:text-slate-300 truncate">
                  Click n={initialN + 1}..5 to fire ΔE
                </span>
              </div>
              <span className="font-mono tabular-nums text-xs text-indigo-700 dark:text-cyan-400 font-semibold shrink-0">
                Eₙ = −13.60 / n² eV
              </span>
            </div>

            <div className="flex-1 min-h-0 relative rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-700/80 p-1">
              <svg
                viewBox="0 0 380 176"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full select-none block"
              >
                {/* Ionization Continuum Line (n = ∞) */}
                <line
                  x1="44"
                  x2="278"
                  y1={IONIZED_Y}
                  y2={IONIZED_Y}
                  stroke="#64748B"
                  strokeDasharray="4 4"
                  strokeWidth="1.2"
                />
                <text
                  x="36"
                  y={IONIZED_Y + 4}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[11px] font-mono"
                >
                  n=∞
                </text>
                <text
                  x="286"
                  y={IONIZED_Y + 4}
                  textAnchor="start"
                  className="fill-slate-500 dark:fill-slate-400 text-[10.5px] font-mono"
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
                      <line x1="44" x2="278" y1={y} y2={y} stroke="transparent" strokeWidth="15" />
                      <line
                        x1="44"
                        x2="278"
                        y1={y}
                        y2={y}
                        stroke="currentColor"
                        strokeWidth={isCurrent ? 3.0 : 1.5}
                        strokeDasharray={canTrigger && !isCurrent ? '5 3' : undefined}
                        className={
                          isCurrent
                            ? 'text-indigo-600 dark:text-cyan-400'
                            : canTrigger
                              ? 'text-slate-400 dark:text-slate-600 group-hover:text-indigo-600 dark:group-hover:text-cyan-400'
                              : 'text-slate-400 dark:text-slate-600'
                        }
                      />
                      <text
                        x="36"
                        y={y + 4}
                        textAnchor="end"
                        className={`text-[11.5px] font-mono ${
                          isCurrent
                            ? 'fill-indigo-700 dark:fill-cyan-300 font-bold'
                            : 'fill-slate-600 dark:fill-slate-300'
                        }`}
                      >
                        n={lvl.n}
                      </text>
                      <text
                        x="286"
                        y={y + 4}
                        textAnchor="start"
                        className={`text-[11px] font-mono ${
                          isCurrent
                            ? 'fill-indigo-700 dark:fill-cyan-300 font-semibold'
                            : 'fill-slate-500 dark:fill-slate-400'
                        }`}
                      >
                        {lvl.energyEv.toFixed(2)} eV
                      </text>

                      {isCurrent && (
                        <circle
                          cx="64"
                          cy={y}
                          r="5.5"
                          fill="#0EA5E9"
                          stroke="#E0F2FE"
                          strokeWidth="1.5"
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
                      const jumpEv = computeHydrogenTransition(activePulse.startN, activePulse.targetN).deltaEv;
                      const color =
                        activePulse.deliveryKind === 'electron'
                          ? '#38BDF8'
                          : activePulse.deliveryKind === 'thermal'
                            ? '#F59E0B'
                            : photonDisplayColor(activePulse.wavelengthNm);
                      return (
                        <>
                          <line
                            x1="106"
                            x2="106"
                            y1={yStart - 2}
                            y2={yEnd + 6}
                            stroke={color}
                            strokeWidth="2.8"
                            strokeDasharray="4 3"
                          />
                          <polygon points={`106,${yEnd + 1} 101,${yEnd + 9} 111,${yEnd + 9}`} fill={color} />
                          <rect
                            x="114"
                            y={midY - 9}
                            width="68"
                            height="18"
                            rx="3"
                            className="fill-slate-50/90 dark:fill-slate-950/95"
                          />
                          <text
                            x="117"
                            y={midY + 4}
                            fill={color}
                            fontSize="10.5"
                            fontFamily="JetBrains Mono, monospace"
                            fontWeight="700"
                          >
                            +{jumpEv.toFixed(2)} eV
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
                    const col =
                      tr.band === 'Visible'
                        ? wavelengthToCssColor(tr.wavelengthNm)
                        : tr.band === 'IR'
                          ? '#FB7185'
                          : '#C084FC';
                    return (
                      <g>
                        <line x1="192" x2="192" y1={yTop + 2} y2={yBot - 6} stroke={col} strokeWidth="2.8" />
                        <polygon points={`192,${yBot - 1} 187,${yBot - 9} 197,${yBot - 9}`} fill={col} />
                        <rect
                          x="199"
                          y={midY - 13}
                          width="76"
                          height="26"
                          rx="3"
                          className="fill-slate-50/95 dark:fill-slate-950/95"
                        />
                        <text
                          x="202"
                          y={midY - 1.5}
                          fill={col}
                          fontSize="10.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="700"
                        >
                          −{tr.deltaEv.toFixed(2)} eV
                        </text>
                        <text
                          x="202"
                          y={midY + 10.5}
                          fill={col}
                          fontSize="9.5"
                          fontFamily="JetBrains Mono, monospace"
                          fontWeight="600"
                        >
                          {tr.wavelengthNm >= 1000 ? tr.wavelengthNm.toFixed(0) : tr.wavelengthNm.toFixed(1)} nm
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

          {/* Lower Right: Enlarged 3-Band Recorded Emission Spectrum + Produced Data Table */}
          {(() => {
            const uvEntries = emittedLog.filter((e) => e.transition.lowerN === 1);
            const visEntries = emittedLog.filter((e) => e.transition.lowerN === 2);
            const irEntries = emittedLog.filter((e) => e.transition.lowerN === 3);
            const uvHits = uvEntries.reduce((sum, e) => sum + e.count, 0);
            const visHits = visEntries.reduce((sum, e) => sum + e.count, 0);
            const irHits = irEntries.reduce((sum, e) => sum + e.count, 0);
            const totalHits = emittedLog.reduce((sum, e) => sum + e.count, 0);
            const hasLine = (lower: number, upper: number) =>
              emittedLog.some((e) => e.transition.lowerN === lower && e.transition.upperN === upper);

            return (
              <div className="flex-[13] min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2 sm:p-2.5 flex flex-col gap-1.5 overflow-hidden">
                <div className="flex items-center justify-between gap-2 shrink-0">
                  <div className="flex items-center gap-1.5 font-bold text-sm text-slate-900 dark:text-slate-50">
                    <Sparkles className="w-4 h-4 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
                    <span>Recorded Emission Spectrum &amp; Data Table</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-300">
                      {emittedLog.length} lines{totalHits > 0 ? ` · ${totalHits} emitted` : ''}
                    </span>
                    {emittedLog.length > 0 && (
                      <button
                        type="button"
                        onClick={handleExportEmissionCsv}
                        title="Download recorded emission data as CSV"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] hover:bg-indigo-50 dark:hover:bg-cyan-950 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                      >
                        <Download className="w-3 h-3 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
                        <span>CSV</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Enlarged 3-Band Spectroscope Strips (UV Lyman | Visible Balmer | IR Paschen) */}
                <div className="shrink-0 grid grid-cols-12 gap-1.5 items-stretch">
                  {/* UV Lyman Spectroscope Band (Linear 91-125 nm) */}
                  <div className="col-span-4 rounded-lg bg-[#060913] border border-slate-700/90 px-2 py-1.5 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                      <span className="text-purple-300 font-semibold truncate">UV Lyman</span>
                      <span className="text-slate-400 whitespace-nowrap tabular-nums">
                        {uvEntries.length}/4{uvHits > 0 ? ` · ×${uvHits}` : ''}
                      </span>
                    </div>
                    <div className="relative h-14 sm:h-16 w-full rounded bg-[#02040A] border border-slate-800 overflow-hidden flex items-center justify-center">
                      <div className="absolute inset-x-0 bottom-1/3 border-t border-slate-800/55 pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-2/3 border-t border-slate-800/55 pointer-events-none" />
                      {uvEntries.length === 0 && (
                        <span className="relative z-10 text-[10.5px] font-mono text-slate-600 select-none">
                          Empty
                        </span>
                      )}
                      {uvEntries.map((entry) => {
                        const tr = entry.transition;
                        const pos = ((tr.wavelengthNm - 91) / (125 - 91)) * 100;
                        const heightPct = Math.min(96, 18 + (entry.count - 1) * 10);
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
                                width: '3.5px',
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
                        style={{ left: '12%' }}
                        className={`absolute -translate-x-1/2 ${hasLine(1, 5) ? 'text-purple-300 font-semibold' : 'text-slate-500'}`}
                      >
                        95
                      </span>
                      <span
                        style={{ left: '34%' }}
                        className={`absolute -translate-x-1/2 ${hasLine(1, 3) ? 'text-purple-300 font-semibold' : 'text-slate-500'}`}
                      >
                        103
                      </span>
                      <span
                        style={{ left: '89%' }}
                        className={`absolute -translate-x-1/2 ${hasLine(1, 2) ? 'text-purple-300 font-semibold' : 'text-slate-500'}`}
                      >
                        122 nm
                      </span>
                    </div>
                  </div>

                  {/* Visible Balmer Spectroscope Band (Linear 380-700 nm, n=3,4,5→2) */}
                  <div className="col-span-5 rounded-lg bg-[#060913] border border-slate-700/90 px-2 py-1.5 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                      <span className="text-slate-100 font-semibold truncate">Visible Balmer</span>
                      <span className="text-slate-400 whitespace-nowrap tabular-nums">
                        {visEntries.length}/3{visHits > 0 ? ` · ×${visHits}` : ''}
                      </span>
                    </div>
                    <div className="relative h-14 sm:h-16 w-full rounded bg-[#02040A] border border-slate-800 overflow-hidden flex items-center justify-center">
                      <div className="absolute inset-x-0 bottom-1/3 border-t border-slate-800/55 pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-2/3 border-t border-slate-800/55 pointer-events-none" />
                      {visEntries.length === 0 && (
                        <span className="relative z-10 text-[10.5px] font-mono text-slate-600 select-none">
                          Empty until emission
                        </span>
                      )}
                      {visEntries.map((entry) => {
                        const tr = entry.transition;
                        const pos = ((tr.wavelengthNm - 380) / (700 - 380)) * 100;
                        const col = wavelengthToCssColor(tr.wavelengthNm);
                        const heightPct = Math.min(96, 18 + (entry.count - 1) * 10);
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
                                width: '3.5px',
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
                        title="Hγ (n=5→2) · 434.2 nm"
                        style={{ left: '16.9%' }}
                        className={`absolute -translate-x-1/2 whitespace-nowrap ${hasLine(2, 5) ? 'text-slate-200 font-semibold' : 'text-slate-500'}`}
                      >
                        434
                      </span>
                      <span
                        title="Hβ (n=4→2) · 486.3 nm"
                        style={{ left: '33.2%' }}
                        className={`absolute -translate-x-1/2 whitespace-nowrap ${hasLine(2, 4) ? 'text-slate-200 font-semibold' : 'text-slate-500'}`}
                      >
                        486
                      </span>
                      <span
                        title="Hα (n=3→2) · 656.5 nm"
                        style={{ left: '86.4%' }}
                        className={`absolute -translate-x-1/2 whitespace-nowrap ${hasLine(2, 3) ? 'text-slate-200 font-semibold' : 'text-slate-500'}`}
                      >
                        656 nm
                      </span>
                    </div>
                  </div>

                  {/* IR Paschen Spectroscope Band (Linear 1150-1980 nm, n=4,5→3) */}
                  <div className="col-span-3 rounded-lg bg-[#060913] border border-slate-700/90 px-2 py-1.5 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono">
                      <span className="text-rose-300 font-semibold truncate">IR Paschen</span>
                      <span className="text-slate-400 whitespace-nowrap tabular-nums">
                        {irEntries.length}/2{irHits > 0 ? ` · ×${irHits}` : ''}
                      </span>
                    </div>
                    <div className="relative h-14 sm:h-16 w-full rounded bg-[#02040A] border border-slate-800 overflow-hidden flex items-center justify-center">
                      <div className="absolute inset-x-0 bottom-1/3 border-t border-slate-800/55 pointer-events-none" />
                      <div className="absolute inset-x-0 bottom-2/3 border-t border-slate-800/55 pointer-events-none" />
                      {irEntries.length === 0 && (
                        <span className="relative z-10 text-[10.5px] font-mono text-slate-600 select-none">
                          Empty
                        </span>
                      )}
                      {irEntries.map((entry) => {
                        const tr = entry.transition;
                        const pos = ((tr.wavelengthNm - 1150) / (1980 - 1150)) * 100;
                        const heightPct = Math.min(96, 18 + (entry.count - 1) * 10);
                        const glowPx = Math.min(14, 5 + entry.count * 1.5);
                        return (
                          <button
                            key={entry.key}
                            type="button"
                            onClick={() => {
                              setInitialN(3);
                              setLightMode('monochromatic');
                              setMonoNm(Number(tr.wavelengthNm.toFixed(2)));
                              firePhoton(tr.wavelengthNm, 3, 'monochromatic');
                            }}
                            title={`${tr.label} · ${tr.wavelengthNm.toFixed(0)} nm · ${tr.deltaEv.toFixed(2)} eV (×${entry.count}) — Click to re-run from n=3`}
                            style={{ left: `${pos}%` }}
                            className="absolute inset-y-0 -translate-x-1/2 w-5 flex items-end justify-center cursor-pointer"
                          >
                            <span
                              style={{
                                width: '3.5px',
                                height: `${heightPct}%`,
                                boxShadow: `0 0 ${glowPx}px #FB7185`,
                              }}
                              className="block rounded-t-xs bg-rose-400 transition-all duration-300"
                            />
                          </button>
                        );
                      })}
                    </div>
                    <div className="relative h-3.5 text-[10px] font-mono tabular-nums select-none">
                      <span
                        style={{ left: '16%' }}
                        className={`absolute -translate-x-1/2 ${hasLine(3, 5) ? 'text-rose-300 font-semibold' : 'text-slate-500'}`}
                      >
                        1282
                      </span>
                      <span
                        style={{ left: '84%' }}
                        className={`absolute -translate-x-1/2 ${hasLine(3, 4) ? 'text-rose-300 font-semibold' : 'text-slate-500'}`}
                      >
                        1876
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Produced Spectral Data Table (Enlarged typography & breathing room) */}
                <div className="flex-1 min-h-0 flex flex-col justify-between rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-700/80 overflow-hidden">
                  <div className="overflow-hidden flex-1 min-h-0">
                    <table className="w-full text-left border-collapse font-mono tabular-nums text-xs sm:text-[13px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-700/80 bg-slate-100/90 dark:bg-[#182238]/75 text-slate-600 dark:text-slate-300 font-sans text-xs font-semibold">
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
                              className="py-8 px-4 text-center font-sans text-xs sm:text-sm text-slate-500 dark:text-slate-400"
                            >
                              No emissions recorded yet — select an energy source and fire a pulse (or use Auto Stream) to watch Lyman, Balmer, and Paschen lines grow live.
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
                                  const start = tr.lowerN <= 3 ? (tr.lowerN as 1 | 2 | 3) : 3;
                                  if (tr.upperN > start) {
                                    const excite = computeHydrogenTransition(start, tr.upperN);
                                    setInitialN(start);
                                    setLightMode('monochromatic');
                                    setMonoNm(Number(excite.wavelengthNm.toFixed(2)));
                                    firePhoton(excite.wavelengthNm, start, 'monochromatic');
                                  }
                                }}
                                title="Click row to re-run this transition"
                                className="hover:bg-indigo-50/80 dark:hover:bg-[#182238]/70 cursor-pointer transition-colors"
                              >
                                <td className="py-1.5 px-2.5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                                  <span className="inline-flex items-center gap-1.5">
                                    <span
                                      className="w-2.5 h-3.5 rounded-xs shrink-0"
                                      style={{ backgroundColor: swatch }}
                                    />
                                    <span>{shortName}</span>
                                  </span>
                                </td>
                                <td className="py-1.5 px-1.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                  {tr.upperN}→{tr.lowerN}
                                </td>
                                <td className="py-1.5 px-1.5 text-slate-600 dark:text-slate-300 font-sans text-xs whitespace-nowrap">
                                  {tr.band}
                                </td>
                                <td className="py-1.5 px-2 text-right font-semibold text-slate-900 dark:text-slate-100">
                                  {tr.wavelengthNm >= 1000 ? tr.wavelengthNm.toFixed(0) : tr.wavelengthNm.toFixed(2)}
                                </td>
                                <td className="py-1.5 px-2 text-right text-indigo-700 dark:text-cyan-400 font-semibold">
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
                    <div className="shrink-0 flex items-center justify-between px-2.5 py-1 border-t border-slate-200 dark:border-slate-700/80 bg-slate-100/70 dark:bg-[#11192A] text-[11px] font-mono">
                      <button
                        type="button"
                        disabled={safeTablePage === 0}
                        onClick={() => setTablePage((p) => Math.max(0, p - 1))}
                        className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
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
                        className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 cursor-pointer"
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
