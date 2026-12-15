import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Atom,
  BookOpen,
  Compass,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Waves,
} from 'lucide-react';
import { SlideDrawer } from './SlideDrawer';

type DualityTab = 'doubleslit' | 'standing' | 'packet';
type BeamBehavior = 'particle' | 'wave' | 'observed';

interface WaveDualityModuleProps {
  onOpenQuantumModel: () => void;
}

interface ScreenHit {
  id: number;
  y: number;
  xJitter: number;
  slit: 0 | 1;
}

/**
 * Computes normalized double-slit intensity I(y) in [0..1] for y in [-1..1]
 */
function evalDoubleSlitIntensity(
  yNorm: number,
  mode: BeamBehavior,
  wavelengthFactor: number
): number {
  const slitY = 0.24;
  // Single-slit Gaussian envelope centered on each slit
  const sigma = mode === 'wave' ? 0.42 : 0.14;
  const envA = Math.exp(-Math.pow(yNorm - slitY, 2) / (2 * sigma * sigma));
  const envB = Math.exp(-Math.pow(yNorm + slitY, 2) / (2 * sigma * sigma));

  if (mode !== 'wave') {
    // Particle marbles or observed which-way path -> sum of two separate bands (NO interference!)
    return Math.min(1, envA + envB);
  }

  // Wave interference fringes: spacing grows with de Broglie wavelength
  const envCenter = Math.exp(-Math.pow(yNorm, 2) / (2 * 0.48 * 0.48));
  const k = (Math.PI * 10.5) / Math.max(0.55, wavelengthFactor);
  const cosTerm = Math.cos(k * yNorm);
  return Math.min(1, envCenter * cosTerm * cosTerm);
}

/**
 * Samples a detection y-coordinate in [-0.95..0.95] via rejection sampling
 */
function sampleHitY(mode: BeamBehavior, wavelengthFactor: number): number {
  for (let attempt = 0; attempt < 25; attempt++) {
    const y = (Math.random() * 2 - 1) * 0.94;
    const prob = evalDoubleSlitIntensity(y, mode, wavelengthFactor);
    if (Math.random() < prob) return y;
  }
  return (Math.random() - 0.5) * 0.5;
}

export const WaveDualityModule: React.FC<WaveDualityModuleProps> = ({
  onOpenQuantumModel,
}) => {
  const [activeTab, setActiveTab] = useState<DualityTab>('doubleslit');
  const [mathDrawerOpen, setMathDrawerOpen] = useState(false);

  // Tab 1: Double Slit Wave-Particle Simulator
  const [beamMode, setBeamMode] = useState<BeamBehavior>('wave');
  const [wavelengthScale, setWavelengthScale] = useState<number>(1.0); // 0.65 (fast/short) .. 1.45 (slow/long)
  const [isStreaming, setIsStreaming] = useState<boolean>(true);
  const [hits, setHits] = useState<ScreenHit[]>(() => {
    const initial: ScreenHit[] = [];
    for (let i = 0; i < 65; i++) {
      initial.push({
        id: i + 1,
        y: sampleHitY('wave', 1.0),
        xJitter: (Math.random() - 0.5) * 14,
        slit: Math.random() < 0.5 ? 0 : 1,
      });
    }
    return initial;
  });
  const hitSeqRef = useRef(100);
  const [wavePhase, setWavePhase] = useState(0);

  // Tab 2: De Broglie Standing Wave Orbit
  const [standingN, setStandingN] = useState<number>(3);
  const [isMismatch, setIsMismatch] = useState<boolean>(false);
  const [standingPlaying, setStandingPlaying] = useState<boolean>(true);
  const [standingPhase, setStandingPhase] = useState<number>(0);

  // Tab 3: Wave-Packet to Orbital Bridge (15..92)
  const [localization, setLocalization] = useState<number>(48);

  // Smooth wave animation loop for Double Slit & De Broglie Standing Wave
  useEffect(() => {
    let frameId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (activeTab === 'doubleslit') {
        setWavePhase((p) => (p + dt * 3.4) % (Math.PI * 2));
      } else if (activeTab === 'standing' && standingPlaying) {
        setStandingPhase((p) => (p + dt * 4.2) % (Math.PI * 2));
      }
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [activeTab, standingPlaying]);

  // Continuous single-electron stream when streaming is active
  useEffect(() => {
    if (activeTab !== 'doubleslit' || !isStreaming) return;
    const timer = window.setInterval(() => {
      setHits((prev) => {
        const nextHit: ScreenHit = {
          id: ++hitSeqRef.current,
          y: sampleHitY(beamMode, wavelengthScale),
          xJitter: (Math.random() - 0.5) * 14,
          slit: Math.random() < 0.5 ? 0 : 1,
        };
        const merged = [...prev, nextHit];
        return merged.length > 260 ? merged.slice(merged.length - 260) : merged;
      });
    }, 110);
    return () => window.clearInterval(timer);
  }, [activeTab, isStreaming, beamMode, wavelengthScale]);

  const handleChangeBeamMode = (next: BeamBehavior) => {
    setBeamMode(next);
    // Reset screen with starter dots in the new regime so contrast is immediate
    const starter: ScreenHit[] = [];
    for (let i = 0; i < 45; i++) {
      starter.push({
        id: ++hitSeqRef.current,
        y: sampleHitY(next, wavelengthScale),
        xJitter: (Math.random() - 0.5) * 14,
        slit: Math.random() < 0.5 ? 0 : 1,
      });
    }
    setHits(starter);
  };

  const fireSingleElectron = () => {
    setIsStreaming(false);
    setHits((prev) => {
      const nextHit: ScreenHit = {
        id: ++hitSeqRef.current,
        y: sampleHitY(beamMode, wavelengthScale),
        xJitter: (Math.random() - 0.5) * 14,
        slit: Math.random() < 0.5 ? 0 : 1,
      };
      const merged = [...prev, nextHit];
      return merged.length > 260 ? merged.slice(merged.length - 260) : merged;
    });
  };

  // Intensity curve path on detector screen
  const intensityCurvePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 80; i++) {
      const yNorm = -1 + (i / 80) * 2;
      const val = evalDoubleSlitIntensity(yNorm, beamMode, wavelengthScale);
      const yPx = 120 + yNorm * 95;
      const xPx = 428 + val * 44;
      pts.push(`${i === 0 ? 'M' : 'L'}${xPx.toFixed(1)},${yPx.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [beamMode, wavelengthScale]);

  // Tab 2: De Broglie Standing Wave path around circular orbit
  const effectiveWaveCycles = isMismatch ? standingN + 0.45 : standingN;
  const standingWavePaths = useMemo(() => {
    const cx = 140;
    const cy = 135;
    const baseR = 32 + standingN * 14.5;
    const amp = 8.5;
    const steps = 220;

    const wavePts: string[] = [];
    const ghostPts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const osc = Math.cos(standingPhase);
      const r1 = baseR + amp * Math.sin(effectiveWaveCycles * t) * osc;
      const x1 = cx + r1 * Math.cos(t);
      const y1 = cy + r1 * Math.sin(t);
      wavePts.push(`${i === 0 ? 'M' : 'L'}${x1.toFixed(1)},${y1.toFixed(1)}`);

      // Second wrap for mismatched wave to show self-cancellation
      const r2 = baseR + amp * Math.sin(effectiveWaveCycles * (t + Math.PI * 2)) * osc;
      const x2 = cx + r2 * Math.cos(t);
      const y2 = cy + r2 * Math.sin(t);
      ghostPts.push(`${i === 0 ? 'M' : 'L'}${x2.toFixed(1)},${y2.toFixed(1)}`);
    }

    return {
      cx,
      cy,
      baseR,
      wave: wavePts.join(' '),
      ghost: ghostPts.join(' '),
    };
  }, [standingN, effectiveWaveCycles, standingPhase]);

  // Tab 3: Wave Packet vs Point vs Orbital Bridge
  const bridgeData = useMemo(() => {
    const sigmaX = (1.05 - localization / 100) * 85 + 10;
    const freqSpread = (localization / 100) * 0.16;
    const pts: string[] = [];
    const envPts: string[] = [];

    for (let i = 0; i <= 140; i++) {
      const x = 18 + (i / 140) * 324;
      const dx = x - 180;
      const env = Math.exp(-(dx * dx) / (2 * sigmaX * sigmaX));
      const carrier =
        0.65 * Math.cos(0.24 * dx) +
        0.35 * Math.cos((0.24 + freqSpread) * dx) * Math.cos(freqSpread * 0.5 * dx);
      const y = 68 - env * carrier * 42;
      const yEnv = 68 - env * 44;
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
      envPts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${yEnv.toFixed(1)}`);
    }

    const posClarity = localization;
    const momUncertainty = Math.min(98, Math.max(10, Math.round(12 + localization * 0.88)));

    return {
      wavePath: pts.join(' '),
      envPath: envPts.join(' '),
      posClarity,
      momUncertainty,
    };
  }, [localization]);

  const latestHit = hits[hits.length - 1];

  return (
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2">
      {/* Single Framed Top Lab Toolbar */}
      <header className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/90 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 whitespace-nowrap mr-1">
            Wave-Particle Duality
          </h1>

          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80"
            role="tablist"
            aria-label="Wave duality experiments"
          >
            {(
              [
                { id: 'doubleslit', label: '1. Double-Slit (Wave vs Particle)', icon: Waves },
                { id: 'standing', label: '2. De Broglie Standing Waves', icon: Atom },
                { id: 'packet', label: '3. Bridge to Quantum Clouds', icon: Compass },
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

        <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setMathDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-indigo-700 dark:text-cyan-300 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Math / AP Support</span>
          </button>
        </div>
      </header>

      {/* Main Content Stage */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {/* TAB 1: DOUBLE SLIT EXPERIMENT */}
        {activeTab === 'doubleslit' && (
          <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-2 overflow-hidden">
            {/* Left 8 Cols: Interactive Electron Double-Slit Apparatus */}
            <section className="lg:col-span-8 flex flex-col gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 overflow-hidden">
              {/* Apparatus Controls */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
                <div
                  className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80"
                  role="group"
                  aria-label="Electron behavior mode"
                >
                  {(
                    [
                      { id: 'particle', label: 'Point Marble (Classical)' },
                      { id: 'wave', label: 'Electron Wave + Dots (Quantum)' },
                      { id: 'observed', label: 'Observed at Slits (Detector ON)' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={beamMode === m.id}
                      onClick={() => handleChangeBeamMode(m.id)}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        beamMode === m.id
                          ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={fireSingleElectron}
                    className="px-2.5 py-1 rounded-lg border border-indigo-300 dark:border-cyan-700 bg-indigo-50 dark:bg-cyan-950/50 text-indigo-800 dark:text-cyan-200 text-xs font-semibold hover:bg-indigo-100 cursor-pointer"
                  >
                    Fire 1 e⁻
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsStreaming((s) => !s)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                  >
                    {isStreaming ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
                        <span>Stream</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHits([])}
                    title="Clear detector screen"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              {/* Optical Chamber SVG */}
              <div className="flex-1 min-h-0 rounded-xl bg-[#050812] border border-slate-800 relative overflow-hidden">
                <svg viewBox="0 0 500 240" preserveAspectRatio="xMidYMid meet" className="w-full h-full select-none">
                  <defs>
                    <clipPath id="after-slit-clip">
                      <rect x="200" y="15" width="215" height="210" />
                    </clipPath>
                    <clipPath id="before-slit-clip">
                      <rect x="64" y="20" width="128" height="200" />
                    </clipPath>
                  </defs>

                  {/* Chamber grid */}
                  <rect x="0" y="0" width="500" height="240" fill="#050812" />

                  {/* Electron Gun Emitter */}
                  <rect x="14" y="102" width="46" height="36" rx="5" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
                  <polygon points="60,110 70,120 60,130" fill="#38BDF8" />
                  <text x="37" y="152" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                    e⁻ Source
                  </text>

                  {/* Incoming Wavefronts OR Classical Particles */}
                  {beamMode === 'wave' && (
                    <g clipPath="url(#before-slit-clip)">
                      {[0, 1, 2, 3, 4].map((idx) => {
                        const r = ((idx * 32 + wavePhase * 16) % 150) + 12;
                        return (
                          <circle
                            key={`in-${idx}`}
                            cx="66"
                            cy="120"
                            r={r}
                            fill="none"
                            stroke="#22D3EE"
                            strokeOpacity={Math.max(0.1, 0.7 - r / 190)}
                            strokeWidth="1.5"
                          />
                        );
                      })}
                    </g>
                  )}

                  {beamMode !== 'wave' && latestHit && (
                    <g opacity="0.6">
                      <line
                        x1="70"
                        y1="120"
                        x2="195"
                        y2={latestHit.slit === 0 ? 96 : 144}
                        stroke="#FBBF24"
                        strokeWidth="1.2"
                        strokeDasharray="4 4"
                      />
                      <line
                        x1="199"
                        y1={latestHit.slit === 0 ? 96 : 144}
                        x2="415"
                        y2={120 + latestHit.y * 95}
                        stroke="#FBBF24"
                        strokeWidth="1.2"
                        strokeDasharray="4 4"
                      />
                    </g>
                  )}

                  {/* Double Slit Barrier */}
                  <rect x="192" y="18" width="8" height="68" fill="#475569" />
                  <rect x="192" y="106" width="8" height="28" fill="#475569" />
                  <rect x="192" y="154" width="8" height="68" fill="#475569" />
                  <text x="196" y="12" textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                    2 Slits
                  </text>

                  {/* Slit Detector Indicator when Observed */}
                  {beamMode === 'observed' && (
                    <g>
                      <circle cx="204" cy="96" r="5" fill="#F43F5E" fillOpacity="0.85" />
                      <circle cx="204" cy="144" r="5" fill="#F43F5E" fillOpacity="0.85" />
                      <text x="225" y="25" fill="#FDA4AF" fontSize="8.5" fontFamily="JetBrains Mono, monospace">
                        Slit Detector ON → Wave collapses!
                      </text>
                    </g>
                  )}

                  {/* Interfering Wavefronts from BOTH slits when in Wave Mode */}
                  {beamMode === 'wave' && (
                    <g clipPath="url(#after-slit-clip)">
                      {[0, 1, 2, 3, 4, 5, 6].map((idx) => {
                        const spacing = 28 * wavelengthScale;
                        const r = ((idx * spacing + wavePhase * 15) % 235) + 8;
                        return (
                          <React.Fragment key={`rip-${idx}`}>
                            <circle
                              cx="198"
                              cy="96"
                              r={r}
                              fill="none"
                              stroke="#22D3EE"
                              strokeOpacity={Math.max(0.08, 0.58 - r / 260)}
                              strokeWidth="1.4"
                            />
                            <circle
                              cx="198"
                              cy="144"
                              r={r}
                              fill="none"
                              stroke="#818CF8"
                              strokeOpacity={Math.max(0.08, 0.58 - r / 260)}
                              strokeWidth="1.4"
                            />
                          </React.Fragment>
                        );
                      })}
                    </g>
                  )}

                  {/* Particle Detector Screen Band */}
                  <rect x="408" y="16" width="18" height="208" rx="3" fill="#0F172A" stroke="#334155" strokeWidth="1.2" />
                  <text x="417" y="12" textAnchor="middle" fill="#94A3B8" fontSize="8" fontFamily="JetBrains Mono, monospace">
                    Screen
                  </text>

                  {/* Individual Particle Impact Dots on Screen */}
                  {hits.map((hit, idx) => {
                    const isLatest = idx === hits.length - 1;
                    return (
                      <circle
                        key={hit.id}
                        cx={417 + hit.xJitter * 0.4}
                        cy={120 + hit.y * 95}
                        r={isLatest ? 3.2 : 1.75}
                        fill={
                          isLatest
                            ? '#FFFFFF'
                            : beamMode === 'wave'
                              ? '#22D3EE'
                              : beamMode === 'observed'
                                ? '#FB7185'
                                : '#FBBF24'
                        }
                        fillOpacity={isLatest ? 1 : 0.78}
                      />
                    );
                  })}

                  {/* Probability Intensity Histogram / Curve */}
                  <path
                    d={intensityCurvePath}
                    fill="none"
                    stroke={
                      beamMode === 'wave'
                        ? '#22D3EE'
                        : beamMode === 'observed'
                          ? '#FB7185'
                          : '#FBBF24'
                    }
                    strokeWidth="2"
                  />
                  <line x1="428" y1="22" x2="428" y2="218" stroke="#334155" strokeWidth="1" />
                  <text x="454" y="12" textAnchor="middle" fill="#94A3B8" fontSize="8" fontFamily="JetBrains Mono, monospace">
                    Pattern
                  </text>
                </svg>

                <div className="absolute bottom-2 left-2.5 flex items-center gap-3 text-[11px] font-mono text-slate-300 bg-slate-950/85 border border-slate-800 rounded-md px-2.5 py-1">
                  <span>
                    Impacts: <strong className="text-cyan-400">{hits.length}</strong> dots
                  </span>
                  <span className="hidden sm:inline text-slate-400">
                    {beamMode === 'wave'
                      ? 'Each dot hits like a particle, but dots build wave stripes!'
                      : beamMode === 'observed'
                        ? 'Watching the slits destroys wave interference → 2 bands.'
                        : 'Classical tiny marbles only make 2 narrow bands.'}
                  </span>
                </div>
              </div>

              {/* Wavelength / Speed Slider */}
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Electron de Broglie Wavelength (λ = h / mv):
                </span>
                <div className="flex items-center gap-2 flex-1 max-w-[260px]">
                  <span className="text-[11px] text-slate-500">Short (Fast)</span>
                  <input
                    type="range"
                    min={0.65}
                    max={1.45}
                    step={0.05}
                    value={wavelengthScale}
                    onChange={(e) => setWavelengthScale(Number(e.target.value))}
                    className="flex-1 accent-indigo-600 dark:accent-cyan-400 cursor-pointer"
                  />
                  <span className="text-[11px] text-slate-500">Long (Slow)</span>
                </div>
              </div>
            </section>

            {/* Right 4 Cols: Plain-English Concept Takeaway */}
            <aside className="lg:col-span-4 flex flex-col justify-between gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-3 overflow-hidden text-xs">
              <div className="space-y-2.5">
                <div>
                  <div className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400">
                    Why This Changes Everything
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                    Not Just a Point Charge!
                  </h2>
                </div>

                <div className="p-2.5 rounded-lg bg-indigo-50/70 dark:bg-cyan-950/35 border border-indigo-200 dark:border-cyan-800/70 space-y-1">
                  <div className="font-bold text-indigo-950 dark:text-cyan-200 flex items-center gap-1.5">
                    <Waves className="w-3.5 h-3.5" />
                    Travels as a Wave, Hits as a Particle
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    Try clicking <strong>Fire 1 e⁻</strong> repeatedly. Each single electron arrives at the screen at one tiny spot (<strong>particle</strong>). Yet after dozens of electrons, dark gaps appear where waves from Slit A and Slit B cancel out (<strong>wave interference</strong>).
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    {beamMode === 'observed' ? (
                      <Eye className="w-3.5 h-3.5 text-rose-500" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-indigo-500" />
                    )}
                    Link to Heisenberg Uncertainty
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    Switch to <strong>Observed at Slits (Detector ON)</strong>. Pinpointing which slit the electron went through forces a momentum disturbance that wipes out the wave pattern!
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    Link to Schrödinger Orbitals
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                    Because electrons spread like waves, we can’t draw neat planetary paths. The bright fringes show <strong>where electrons are most likely to be detected</strong>—just like 3D atomic orbital clouds!
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('standing')}
                className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Next: See Why Bohr Rings Quantize</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </aside>
          </div>
        )}

        {/* TAB 2: DE BROGLIE STANDING WAVES */}
        {activeTab === 'standing' && (
          <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-2 overflow-hidden">
            {/* Left 7 Cols: Circular Standing Wave Orbit Visualizer */}
            <section className="lg:col-span-7 flex flex-col gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-2.5 overflow-hidden">
              <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Shell n:
                  </span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setStandingN(n);
                        setIsMismatch(false);
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border cursor-pointer ${
                        !isMismatch && standingN === n
                          ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400'
                          : 'bg-slate-50 dark:bg-[#182238] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      n = {n}
                    </button>
                  ))}

                  <button
                    type="button"
                    aria-pressed={isMismatch}
                    onClick={() => setIsMismatch((m) => !m)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold border cursor-pointer ${
                      isMismatch
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                    }`}
                  >
                    Try Non-Integer (n = {standingN}.45)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setStandingPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  {standingPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{standingPlaying ? 'Pause' : 'Play'}</span>
                </button>
              </div>

              <div className="flex-1 min-h-0 rounded-xl bg-[#050812] border border-slate-800 flex items-center justify-center p-2 relative overflow-hidden">
                <svg viewBox="0 0 280 270" preserveAspectRatio="xMidYMid meet" className="w-full h-full select-none">
                  {/* Bohr Reference Ring */}
                  <circle
                    cx={standingWavePaths.cx}
                    cy={standingWavePaths.cy}
                    r={standingWavePaths.baseR}
                    fill="none"
                    stroke="#334155"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />

                  {/* Mismatch Ghost Second Lap showing destructive interference */}
                  {isMismatch && (
                    <path
                      d={standingWavePaths.ghost}
                      fill="none"
                      stroke="#FB7185"
                      strokeOpacity="0.55"
                      strokeWidth="1.8"
                      strokeDasharray="3 2"
                    />
                  )}

                  {/* Standing Matter Wave */}
                  <path
                    d={standingWavePaths.wave}
                    fill="none"
                    stroke={isMismatch ? '#F43F5E' : '#22D3EE'}
                    strokeWidth="2.4"
                  />

                  {/* Nucleus */}
                  <circle cx={standingWavePaths.cx} cy={standingWavePaths.cy} r="5.5" fill="#FBBF24" />
                  <text
                    x="140"
                    y="16"
                    textAnchor="middle"
                    fill={isMismatch ? '#FDA4AF' : '#67E8F9'}
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {isMismatch
                      ? `n = ${standingN}.45 wavelengths → Destructive Cancellation (Forbidden!)`
                      : `n = ${standingN} full wavelengths fit cleanly → Allowed Standing Wave`}
                  </text>
                </svg>
              </div>
            </section>

            {/* Right 5 Cols: Explanation linking Bohr -> Wave Duality -> Quantum */}
            <aside className="lg:col-span-5 flex flex-col justify-between gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-3 overflow-hidden text-xs">
              <div className="space-y-2.5">
                <div>
                  <div className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400">
                    Louis de Broglie (1924)
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                    Why Electrons Can Only Exist at Quantized Energy Steps
                  </h2>
                </div>

                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Bohr knew electrons jumped between specific energy shells (n = 1, 2, 3…), but couldn’t explain <em>why</em> intermediate levels didn’t exist. De Broglie realized electrons act as <strong>matter waves</strong>!
                </p>

                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="font-bold text-slate-900 dark:text-slate-100">
                    1. Whole Wavelengths (n = 1, 2, 3…)
                  </div>
                  <p className="text-slate-600 dark:text-slate-400 leading-snug">
                    Just like a guitar string vibrating at pure harmonics, an electron wave wrapping around the nucleus only reinforces itself when a whole number of wavelengths fits seamlessly.
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70 space-y-1">
                  <div className="font-bold text-rose-900 dark:text-rose-200">
                    2. Why In-Between Orbits Fail (Try Non-Integer!)
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-snug">
                    At n = {standingN}.45, crest meets trough on the very next loop and cancels itself to zero. The electron wave cannot sustain itself between allowed states!
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-indigo-50/70 dark:bg-cyan-950/35 border border-indigo-200 dark:border-cyan-800/70 space-y-1">
                  <div className="font-bold text-indigo-950 dark:text-cyan-200">
                    3. From 1D Ring to 3D Quantum Orbitals
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-snug">
                    Schrödinger extended this exact standing-wave idea into 3D space—creating spheres (s), dumbbells (p), and clovers (d) instead of flat rings!
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('packet')}
                className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Next: Wave Packet → Quantum Cloud</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </aside>
          </div>
        )}

        {/* TAB 3: WAVE-TO-CLOUD BRIDGE (HEISENBERG & SCHRÖDINGER) */}
        {activeTab === 'packet' && (
          <div className="h-full grid grid-cols-1 lg:grid-cols-12 gap-2 overflow-hidden">
            {/* Left 6 Cols: Wave Packet Localization Explorer */}
            <section className="lg:col-span-6 flex flex-col justify-between gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-3 overflow-hidden">
              <div className="space-y-1 shrink-0">
                <div className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400">
                  From Wave Duality to Heisenberg Uncertainty
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                  Why Squeezing a Wave into a “Point” Destroys Known Speed
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  Slide toward <strong>Pinpoint Particle</strong> to squeeze the wave packet into a tight dot. Notice how you have to mix many wildly different wavelengths together—making momentum/speed unpredictable!
                </p>
              </div>

              <div className="shrink-0 space-y-1.5">
                <div className="grid grid-cols-3 gap-1.5 text-xs">
                  {[
                    { val: 18, label: 'Pure Wave', sub: 'Clear speed, wide cloud' },
                    { val: 48, label: 'Atom Orbital', sub: 'Balanced cloud (~0.1 nm)' },
                    { val: 88, label: 'Point-Like Dot', sub: 'Tight spot, wild speed!' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setLocalization(p.val)}
                      className={`p-2 rounded-lg border text-left cursor-pointer ${
                        Math.abs(localization - p.val) < 12
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-cyan-950/40 text-slate-900 dark:text-slate-100'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-bold">{p.label}</div>
                      <div className="text-[10px] opacity-80">{p.sub}</div>
                    </button>
                  ))}
                </div>

                <label className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Squeeze into Particle:
                  </span>
                  <input
                    type="range"
                    min={14}
                    max={92}
                    value={localization}
                    onChange={(e) => setLocalization(Number(e.target.value))}
                    className="flex-1 max-w-[210px] accent-indigo-600 dark:accent-cyan-400 cursor-pointer"
                  />
                </label>
              </div>

              <div className="flex-1 min-h-0 rounded-xl bg-[#050812] border border-slate-800 p-2.5 flex flex-col justify-between gap-2 overflow-hidden">
                <svg viewBox="0 0 360 124" preserveAspectRatio="xMidYMid meet" className="w-full flex-1 select-none">
                  <line x1="18" y1="68" x2="342" y2="68" stroke="#334155" strokeWidth="1" />
                  <path d={bridgeData.envPath} fill="none" stroke="#F472B6" strokeDasharray="3 3" strokeOpacity="0.65" strokeWidth="1.2" />
                  <path d={bridgeData.wavePath} fill="none" stroke="#22D3EE" strokeWidth="2.2" />
                  <text x="180" y="114" textAnchor="middle" fill="#94A3B8" fontSize="9" fontFamily="JetBrains Mono, monospace">
                    Cyan = Electron Matter Wave · Pink = Probability Envelope |Ψ|²
                  </text>
                </svg>

                <div className="grid grid-cols-2 gap-3 text-[11px]">
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-semibold">
                      <span>Position Sharpness (Δx tiny)</span>
                      <span className="font-mono text-cyan-400">{bridgeData.posClarity}%</span>
                    </div>
                    <div className="h-2 rounded bg-slate-800 overflow-hidden">
                      <div className="h-full bg-cyan-400 transition-all" style={{ width: `${bridgeData.posClarity}%` }} />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-slate-300 font-semibold">
                      <span>Speed / Wavelength Blur (Δp)</span>
                      <span className="font-mono text-pink-400">{bridgeData.momUncertainty}%</span>
                    </div>
                    <div className="h-2 rounded bg-slate-800 overflow-hidden">
                      <div className="h-full bg-pink-400 transition-all" style={{ width: `${bridgeData.momUncertainty}%` }} />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Right 6 Cols: Evolution from Bohr Point to Quantum Cloud */}
            <section className="lg:col-span-6 flex flex-col justify-between gap-2 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 rounded-xl p-3 overflow-hidden">
              <div className="space-y-1 shrink-0">
                <div className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400">
                  The Conceptual Leap
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50">
                  How Wave-Particle Duality Leads Straight to Quantum Orbitals
                </h2>
              </div>

              <div className="flex-1 min-h-0 grid grid-rows-3 gap-2 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2.5 flex items-center gap-3">
                  <div className="w-16 h-14 shrink-0 rounded bg-[#050812] border border-slate-800 flex items-center justify-center">
                    <svg viewBox="0 0 60 50" className="w-14 h-12">
                      <circle cx="30" cy="25" r="16" fill="none" stroke="#475569" strokeDasharray="2 2" />
                      <circle cx="30" cy="25" r="3" fill="#FBBF24" />
                      <circle cx="46" cy="25" r="2.5" fill="#38BDF8" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      Step 1 · Bohr Model (Point Particle on Ring)
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                      Treats the electron as a point charge on flat tracks. Captures quantized energy jumps, but violates wave nature and Heisenberg’s rule.
                    </p>
                  </div>
                </div>

                <div className="rounded-lg bg-indigo-50/70 dark:bg-cyan-950/35 border border-indigo-200 dark:border-cyan-800/70 p-2.5 flex items-center gap-3">
                  <div className="w-16 h-14 shrink-0 rounded bg-[#050812] border border-slate-800 flex items-center justify-center">
                    <svg viewBox="0 0 60 50" className="w-14 h-12">
                      <path
                        d="M 8 25 Q 15 10, 22 25 T 36 25 T 50 25"
                        fill="none"
                        stroke="#22D3EE"
                        strokeWidth="2"
                      />
                      <circle cx="29" cy="25" r="2.5" fill="#FFFFFF" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-indigo-950 dark:text-cyan-200">
                      Step 2 · Wave Duality (Matter Wave + Particle Hit)
                    </div>
                    <p className="text-slate-700 dark:text-slate-300 leading-snug mt-0.5">
                      Electrons diffract like waves (double slit, de Broglie harmonics) yet deposit energy at discrete spots like particles.
                    </p>
                  </div>
                </div>

                <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2.5 flex items-center gap-3">
                  <div className="w-16 h-14 shrink-0 rounded bg-[#050812] border border-slate-800 flex items-center justify-center">
                    <svg viewBox="0 0 60 50" className="w-14 h-12">
                      <ellipse cx="30" cy="14" rx="8" ry="10" fill="#818CF8" fillOpacity="0.55" stroke="#A5B4FC" />
                      <ellipse cx="30" cy="36" rx="8" ry="10" fill="#818CF8" fillOpacity="0.55" stroke="#A5B4FC" />
                      <circle cx="30" cy="25" r="2.5" fill="#FBBF24" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-slate-100">
                      Step 3 · Quantum Model (3D Standing-Wave Orbitals)
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                      Schrödinger solves the 3D standing wave; Heisenberg forbids pinpoint tracks. Together they form 3D s, p, d, f orbital clouds!
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenQuantumModel}
                className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Explore 3D Quantum Atom &amp; Orbitals</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </section>
          </div>
        )}
      </div>

      {/* Optional AP / Physics Equations Drawer */}
      <SlideDrawer
        isOpen={mathDrawerOpen}
        onClose={() => setMathDrawerOpen(false)}
        side="right"
        title="Wave-Particle Duality Equations"
        subtitle="Optional mathematical support behind the visuals"
      >
        <div className="space-y-3 text-xs">
          <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2.5 space-y-1">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              1. de Broglie Matter Wavelength (1924)
            </div>
            <div className="font-mono font-bold text-indigo-700 dark:text-cyan-300">
              λ = h / p = h / (m · v)
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-snug">
              Every moving particle has an associated wavelength inversely proportional to its momentum. Because an electron’s mass (9.11×10⁻³¹ kg) is tiny, its wavelength (~0.1 nm) matches atomic scales!
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2.5 space-y-1">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              2. Standing-Wave Quantization Condition
            </div>
            <div className="font-mono font-bold text-indigo-700 dark:text-cyan-300">
              2πr = n · λ (n = 1, 2, 3, …)
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-snug">
              Multiplying by p = h/λ yields Bohr’s angular momentum rule: mvr = nℏ. Quantization emerges naturally from wave interference!
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-800 p-2.5 space-y-1">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              3. Double-Slit Interference &amp; Heisenberg Link
            </div>
            <div className="font-mono font-bold text-indigo-700 dark:text-cyan-300">
              d sinθ = mλ · Δx · Δp ≥ ℏ / 2
            </div>
            <p className="text-slate-600 dark:text-slate-400 leading-snug">
              Constructive bright bands appear where path difference equals whole wavelengths. Localizing a wave packet within Δx spreads its wave numbers Δk, creating momentum uncertainty Δp = ℏΔk.
            </p>
          </div>
        </div>
      </SlideDrawer>
    </div>
  );
};
