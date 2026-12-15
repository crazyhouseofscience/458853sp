import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  FlaskConical,
  PanelLeft,
  PanelRight,
  Sparkles,
} from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from '../data/elements';
import {
  getElementSpectrum,
  rydbergHydrogenNm,
  SpectralLine,
  wavelengthToCssColor,
  wavelengthToEnergyEv,
  wavelengthToFrequencyThz,
} from '../data/spectra';
import { ChemicalElement } from '../types/chemistry';
import { SlideDrawer } from './SlideDrawer';

interface AtomicSpectraModuleProps {
  selectedElement: ChemicalElement;
  onSelectElement: (el: ChemicalElement) => void;
  onInspectElementInTable: (el: ChemicalElement) => void;
  onOpenTrendsForElement: (el: ChemicalElement) => void;
  onOpenEmissionTubes?: () => void;
  onOpenHydrogenQuantum?: () => void;
}

type SpectrumMode = 'emission' | 'absorption';
type ScaleAxisUnit = 'nm' | 'eV';

const DISCHARGE_PRESET_NUMBERS = [1, 2, 7, 8, 10, 18, 36, 54, 80];
const FLAME_PRESET_NUMBERS = [3, 5, 11, 19, 20, 29, 38, 55, 56];

const MIN_NM = 380;
const MAX_NM = 780;

export const AtomicSpectraModule: React.FC<AtomicSpectraModuleProps> = ({
  selectedElement,
  onSelectElement,
  onInspectElementInTable,
  onOpenTrendsForElement,
  onOpenEmissionTubes,
  onOpenHydrogenQuantum,
}) => {
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [spectrumMode, setSpectrumMode] = useState<SpectrumMode>('emission');
  const [scaleUnit, setScaleUnit] = useState<ScaleAxisUnit>('nm');
  const [compareNumber, setCompareNumber] = useState<number | null>(null);
  const [probeNm, setProbeNm] = useState<number | null>(null);
  const [lockedLine, setLockedLine] = useState<SpectralLine | null>(null);
  const [linePage, setLinePage] = useState(0);

  // Hydrogen interactive Balmer/Rydberg jump selector
  const [rydbergUpper, setRydbergUpper] = useState<number>(3);
  const [rydbergLower, setRydbergLower] = useState<number>(2);

  const activeSubject = selectedElement;
  const profile = useMemo(() => getElementSpectrum(activeSubject), [activeSubject]);
  const compareElement = compareNumber ? ELEMENT_BY_NUMBER.get(compareNumber) ?? null : null;
  const compareProfile = useMemo(
    () => (compareElement ? getElementSpectrum(compareElement) : null),
    [compareElement]
  );

  // Reset locked line & pagination when active element changes
  React.useEffect(() => {
    const strongest = [...profile.lines].sort((a, b) => b.intensity - a.intensity)[0] ?? null;
    setLockedLine(strongest);
    setLinePage(0);
  }, [activeSubject.number]);

  const dominantLine = useMemo(
    () => [...profile.lines].sort((a, b) => b.intensity - a.intensity)[0] ?? profile.lines[0],
    [profile.lines]
  );

  const activeLine = lockedLine ?? dominantLine;

  const displayNm = probeNm ?? activeLine?.wavelengthNm ?? 589.0;
  const displayEv = wavelengthToEnergyEv(displayNm);
  const displayThz = wavelengthToFrequencyThz(displayNm);

  const nmToX = (nm: number) => ((nm - MIN_NM) / (MAX_NM - MIN_NM)) * 960 + 20;

  const handleSpectrometerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * 1000;
    const clampedX = Math.max(20, Math.min(980, svgX));
    const nm = MIN_NM + ((clampedX - 20) / 960) * (MAX_NM - MIN_NM);
    setProbeNm(Number(nm.toFixed(1)));
  };

  const handleSpectrometerClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * 1000;
    const clickNm = MIN_NM + ((Math.max(20, Math.min(980, svgX)) - 20) / 960) * (MAX_NM - MIN_NM);
    // Snap to nearest spectral line within 12 nm
    let nearest: SpectralLine | null = null;
    let bestDist = 14;
    for (const line of profile.lines) {
      const dist = Math.abs(line.wavelengthNm - clickNm);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = line;
      }
    }
    if (nearest) {
      setLockedLine(nearest);
    }
  };

  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(profile.lines.length / pageSize));
  const pagedLines = profile.lines.slice(linePage * pageSize, (linePage + 1) * pageSize);

  const rydbergNm = rydbergHydrogenNm(rydbergUpper, rydbergLower);
  const rydbergEv = rydbergNm > 0 ? wavelengthToEnergyEv(rydbergNm) : 0;

  return (
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-2.5 p-2.5 sm:p-3">
      {/* Framed Top Toolbar */}
      <header className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/90 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setLeftOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PanelLeft className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
            <span>Samples &amp; Setup</span>
          </button>

          <div className="min-w-0 flex items-center gap-2">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 truncate">
              {activeSubject.number}. {activeSubject.name} ({activeSubject.symbol})
            </h1>
            <span className="hidden md:inline text-xs font-mono text-slate-500 dark:text-slate-300 truncate">
              · {profile.source === 'nist' ? 'NIST Observed Lines' : 'Valence Transition Model'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 pl-2 border-l border-slate-200 dark:border-slate-700">
          <div
            className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
            role="group"
            aria-label="Spectrum display mode"
          >
            <button
              type="button"
              aria-pressed={spectrumMode === 'emission'}
              onClick={() => setSpectrumMode('emission')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                spectrumMode === 'emission'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              Emission
            </button>
            <button
              type="button"
              aria-pressed={spectrumMode === 'absorption'}
              onClick={() => setSpectrumMode('absorption')}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                spectrumMode === 'absorption'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              Absorption
            </button>
          </div>

          {onOpenEmissionTubes && (
            <button
              type="button"
              onClick={onOpenEmissionTubes}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
              <span>View in Tube Lab</span>
            </button>
          )}

          {onOpenHydrogenQuantum && (
            <button
              type="button"
              onClick={onOpenHydrogenQuantum}
              className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Bohr Model</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setRightOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>All Lines ({profile.lines.length})</span>
            <PanelRight className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Center Stage Info & Spectrometer Area (Zero scrollbars) */}
      <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
        {/* Upper Center Stage: Optical Spectrometer Band (380 - 780 nm) */}
        <section className="flex-[11] min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 flex flex-col gap-2 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {spectrumMode === 'emission'
                  ? 'Optical Emission Spectrometer'
                  : 'Continuous Absorption (Fraunhofer) Spectrometer'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-500 dark:text-slate-400">
                380 – 780 nm
              </span>
              {compareElement && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-indigo-700 dark:text-cyan-400 font-medium">
                    Comparing vs {compareElement.symbol} ({compareElement.name})
                  </span>
                </>
              )}
            </div>

            {/* Live Crosshair Telemetry Readout */}
            <div className="flex items-center gap-3 font-mono tabular-nums text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md px-2.5 py-1">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: wavelengthToCssColor(displayNm) }}
                aria-hidden="true"
              />
              <span className="text-slate-900 dark:text-slate-100 font-semibold">
                λ = {displayNm.toFixed(2)} nm
              </span>
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                ν = {displayThz.toFixed(1)} THz
              </span>
              <span className="text-indigo-700 dark:text-cyan-400 font-semibold">
                E = {displayEv.toFixed(3)} eV
              </span>
            </div>
          </div>

          {/* Interactive SVG Optical Chamber */}
          <div className="flex-1 min-h-0 w-full rounded-lg overflow-hidden border border-slate-300 dark:border-slate-800 bg-[#05070D]">
            <svg
              viewBox="0 0 1000 190"
              preserveAspectRatio="none"
              onMouseMove={handleSpectrometerMove}
              onMouseLeave={() => setProbeNm(null)}
              onClick={handleSpectrometerClick}
              className="w-full h-full cursor-crosshair select-none block"
              role="img"
              aria-label={`Atomic ${spectrumMode} spectrum for ${activeSubject.name}`}
            >
              <defs>
                <linearGradient id="visible-continuum" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#3B0764" />
                  <stop offset="10%" stopColor="#6D28D9" />
                  <stop offset="22%" stopColor="#2563EB" />
                  <stop offset="32%" stopColor="#06B6D4" />
                  <stop offset="45%" stopColor="#10B981" />
                  <stop offset="53%" stopColor="#EAB308" />
                  <stop offset="63%" stopColor="#F97316" />
                  <stop offset="78%" stopColor="#EF4444" />
                  <stop offset="100%" stopColor="#7F1D1D" />
                </linearGradient>
              </defs>

              {/* Main Spectrum Track Background */}
              <rect
                x="20"
                y="12"
                width="960"
                height={compareElement ? 90 : 138}
                rx="4"
                fill={spectrumMode === 'absorption' ? 'url(#visible-continuum)' : '#05070D'}
              />

              {/* Primary Element Spectral Lines */}
              {profile.lines.map((line, i) => {
                const x = nmToX(line.wavelengthNm);
                const bandHeight = compareElement ? 90 : 138;
                const isLocked = activeLine?.wavelengthNm === line.wavelengthNm;
                const color = wavelengthToCssColor(line.wavelengthNm);

                if (spectrumMode === 'absorption') {
                  return (
                    <g key={`abs-${i}`}>
                      <line
                        x1={x}
                        x2={x}
                        y1={12}
                        y2={12 + bandHeight}
                        stroke="#030509"
                        strokeWidth={isLocked ? 4 : 1.5 + line.intensity * 2.2}
                        strokeOpacity={0.65 + line.intensity * 0.35}
                      />
                    </g>
                  );
                }

                return (
                  <g key={`em-${i}`}>
                    <line
                      x1={x}
                      x2={x}
                      y1={12}
                      y2={12 + bandHeight}
                      stroke={color}
                      strokeWidth={4 + line.intensity * 6}
                      strokeOpacity={0.18 + line.intensity * 0.22}
                    />
                    <line
                      x1={x}
                      x2={x}
                      y1={12}
                      y2={12 + bandHeight}
                      stroke={color}
                      strokeWidth={isLocked ? 3.2 : 1.3 + line.intensity * 1.4}
                      strokeOpacity={0.55 + line.intensity * 0.45}
                    />
                    {isLocked && (
                      <polygon
                        points={`${x},8 ${x - 5},1 ${x + 5},1`}
                        fill="#F8FAFC"
                      />
                    )}
                  </g>
                );
              })}

              {/* Comparison Element Strip when active */}
              {compareElement && compareProfile && (
                <g>
                  <rect
                    x="20"
                    y="108"
                    width="960"
                    height="42"
                    rx="4"
                    fill={spectrumMode === 'absorption' ? 'url(#visible-continuum)' : '#090D18'}
                  />
                  <text
                    x="28"
                    y="123"
                    fill="#94A3B8"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    REF: {compareElement.symbol} ({compareElement.number})
                  </text>
                  {compareProfile.lines.map((line, i) => {
                    const x = nmToX(line.wavelengthNm);
                    return (
                      <line
                        key={`cmp-${i}`}
                        x1={x}
                        x2={x}
                        y1={108}
                        y2={150}
                        stroke={
                          spectrumMode === 'absorption'
                            ? '#030509'
                            : wavelengthToCssColor(line.wavelengthNm)
                        }
                        strokeWidth={1.2 + line.intensity * 1.4}
                        strokeOpacity={0.45 + line.intensity * 0.5}
                      />
                    );
                  })}
                </g>
              )}

              {/* Interactive Crosshair Probe Line */}
              {probeNm !== null && (
                <line
                  x1={nmToX(probeNm)}
                  x2={nmToX(probeNm)}
                  y1={8}
                  y2={154}
                  stroke="#E2E8F0"
                  strokeWidth="1.2"
                  strokeDasharray="4 3"
                />
              )}

              {/* Wavelength / Energy Axis Ticks */}
              {[380, 420, 460, 500, 540, 580, 620, 660, 700, 740, 780].map((tickNm) => {
                const x = nmToX(tickNm);
                return (
                  <g key={tickNm}>
                    <line x1={x} x2={x} y1={154} y2={162} stroke="#475569" strokeWidth="1.2" />
                    <text
                      x={x}
                      y={178}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="11"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {scaleUnit === 'nm'
                        ? `${tickNm}`
                        : `${wavelengthToEnergyEv(tickNm).toFixed(2)}eV`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Lower Center Stage: Quantum Transition Ladder + Discharge Glow / Mystery Challenge */}
        <div className="flex-[12] min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-hidden">
          {/* Quantum Transition & Energy Level Ladder */}
          <section className="lg:col-span-6 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 flex flex-col justify-between gap-2 overflow-hidden">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                  {activeSubject.number === 1
                    ? 'Hydrogen Bohr-Rydberg Energy Jump Simulator'
                    : 'Photon Energy & Electronic Transition Diagram'}
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {activeSubject.number === 1
                    ? 'Select initial and final shells (n) to compute exact emitted photon wavelength.'
                    : 'Click any spectral line above to inspect ΔE = hc / λ across quantum shells.'}
                </p>
              </div>
              {activeLine && (
                <span className="text-xs font-mono tabular-nums font-semibold text-indigo-700 dark:text-cyan-400 shrink-0">
                  {activeLine.wavelengthNm.toFixed(2)} nm
                </span>
              )}
            </div>

            {activeSubject.number === 1 ? (
              <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 items-center">
                {/* Interactive Shell Level SVG */}
                <div className="col-span-7 h-full min-h-[120px] rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-700/80 p-2">
                  <svg viewBox="0 0 260 150" className="w-full h-full">
                    {[1, 2, 3, 4, 5, 6].map((n) => {
                      const y = 136 - (1 - 1 / (n * n)) * 116;
                      const isUpper = n === rydbergUpper;
                      const isLower = n === rydbergLower;
                      return (
                        <g key={n}>
                          <line
                            x1="34"
                            x2="225"
                            y1={y}
                            y2={y}
                            stroke="currentColor"
                            strokeWidth={isUpper || isLower ? 2.2 : 1}
                            className={
                              isUpper || isLower
                                ? 'text-indigo-600 dark:text-cyan-400'
                                : 'text-slate-300 dark:text-slate-600'
                            }
                          />
                          <text
                            x="10"
                            y={y + 3}
                            className="fill-slate-500 dark:fill-slate-300 text-[10px] font-mono"
                          >
                            n={n}
                          </text>
                          <text
                            x="252"
                            y={y + 3}
                            textAnchor="end"
                            className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                          >
                            {(-13.59829 / (n * n)).toFixed(2)} eV
                          </text>
                        </g>
                      );
                    })}

                    {/* Transition Photon Arrow */}
                    {rydbergUpper > rydbergLower && (
                      <g>
                        <line
                          x1="130"
                          x2="130"
                          y1={136 - (1 - 1 / (rydbergUpper * rydbergUpper)) * 116}
                          y2={136 - (1 - 1 / (rydbergLower * rydbergLower)) * 116}
                          stroke={
                            rydbergNm >= 380 && rydbergNm <= 780
                              ? wavelengthToCssColor(rydbergNm)
                              : '#38BDF8'
                          }
                          strokeWidth="3"
                        />
                        <circle
                          cx="130"
                          cy={
                            (136 -
                              (1 - 1 / (rydbergUpper * rydbergUpper)) * 116 +
                              136 -
                              (1 - 1 / (rydbergLower * rydbergLower)) * 116) /
                            2
                          }
                          r="5"
                          fill={
                            rydbergNm >= 380 && rydbergNm <= 780
                              ? wavelengthToCssColor(rydbergNm)
                              : '#38BDF8'
                          }
                          style={{ animation: 'photon-pulse 1.8s ease-in-out infinite' }}
                        />
                      </g>
                    )}
                  </svg>
                </div>

                {/* Controls & Readout */}
                <div className="col-span-5 flex flex-col justify-between gap-2 text-xs">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300">From n_upper</span>
                      <div className="inline-flex gap-1">
                        {[3, 4, 5, 6].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => {
                              setRydbergUpper(n);
                              if (rydbergLower >= n) setRydbergLower(2);
                            }}
                            className={`w-6 h-6 rounded font-mono text-xs font-semibold ${
                              rydbergUpper === n
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 dark:bg-[#182238] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300">To n_lower</span>
                      <div className="inline-flex gap-1">
                        {[1, 2, 3].map((n) => (
                          <button
                            key={n}
                            type="button"
                            disabled={n >= rydbergUpper}
                            onClick={() => setRydbergLower(n)}
                            className={`w-6 h-6 rounded font-mono text-xs font-semibold disabled:opacity-35 ${
                              rydbergLower === n
                                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                                : 'bg-slate-100 dark:bg-[#182238] text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-700/80 p-2.5 font-mono tabular-nums space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-300">
                      {rydbergLower === 1
                        ? 'Lyman Series (UV)'
                        : rydbergLower === 2
                          ? 'Balmer Series (Visible)'
                          : 'Paschen Series (IR)'}
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      λ = {rydbergNm.toFixed(2)} nm
                    </div>
                    <div className="text-xs text-indigo-700 dark:text-cyan-400">
                      ΔE = {rydbergEv.toFixed(3)} eV
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-0 grid grid-cols-12 gap-3 items-center">
                <div className="col-span-6 h-full min-h-[120px] rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-700/80 p-2">
                  <svg viewBox="0 0 220 140" className="w-full h-full">
                    {/* Ionization Continuum */}
                    <line
                      x1="20"
                      x2="200"
                      y1="20"
                      y2="20"
                      stroke="currentColor"
                      strokeDasharray="3 3"
                      className="text-slate-400 dark:text-slate-500"
                    />
                    <text
                      x="198"
                      y="15"
                      textAnchor="end"
                      className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                    >
                      Ionization ({activeSubject.ionizationEnergy ? (activeSubject.ionizationEnergy / 96.485).toFixed(2) : '—'} eV)
                    </text>

                    {/* Excited State */}
                    <line
                      x1="36"
                      x2="184"
                      y1={46}
                      y2={46}
                      stroke={activeLine ? wavelengthToCssColor(activeLine.wavelengthNm) : '#38BDF8'}
                      strokeWidth="2.4"
                    />
                    <text x="36" y="40" className="fill-slate-500 dark:fill-slate-300 text-[10px] font-mono">
                      Excited State
                    </text>

                    {/* Ground State */}
                    <line
                      x1="36"
                      x2="184"
                      y1={120}
                      y2={120}
                      stroke="currentColor"
                      strokeWidth="2.4"
                      className="text-slate-700 dark:text-slate-300"
                    />
                    <text x="36" y="133" className="fill-slate-500 dark:fill-slate-300 text-[10px] font-mono">
                      Ground Valence ({activeSubject.electronConfig})
                    </text>

                    {/* Photon Transition Arrow */}
                    <line
                      x1="110"
                      x2="110"
                      y1={spectrumMode === 'emission' ? 48 : 118}
                      y2={spectrumMode === 'emission' ? 116 : 50}
                      stroke={activeLine ? wavelengthToCssColor(activeLine.wavelengthNm) : '#38BDF8'}
                      strokeWidth="3"
                    />
                    <circle
                      cx="110"
                      cy="83"
                      r="5.5"
                      fill={activeLine ? wavelengthToCssColor(activeLine.wavelengthNm) : '#38BDF8'}
                      style={{ animation: 'photon-pulse 1.8s ease-in-out infinite' }}
                    />
                  </svg>
                </div>

                <div className="col-span-6 space-y-2 text-xs">
                  <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-700/80 p-2.5 space-y-1 font-mono tabular-nums">
                    <div className="text-xs text-slate-500 dark:text-slate-300">
                      Locked Spectral Line
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-xs shrink-0"
                        style={{
                          backgroundColor: activeLine
                            ? wavelengthToCssColor(activeLine.wavelengthNm)
                            : '#38BDF8',
                        }}
                      />
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {activeLine ? `${activeLine.wavelengthNm.toFixed(2)} nm` : '—'}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300">
                      ΔE = {activeLine ? wavelengthToEnergyEv(activeLine.wavelengthNm).toFixed(3) : '—'} eV (
                      {activeLine
                        ? (wavelengthToEnergyEv(activeLine.wavelengthNm) * 96.485).toFixed(1)
                        : '—'}{' '}
                      kJ/mol)
                    </div>
                    {activeLine?.transition && (
                      <div className="text-xs text-indigo-700 dark:text-cyan-400 truncate">
                        {activeLine.transition}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {profile.lines.slice(0, 5).map((ln, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setLockedLine(ln)}
                        className={`px-2 py-1 rounded border text-xs font-mono tabular-nums transition-colors ${
                          activeLine?.wavelengthNm === ln.wavelengthNm
                            ? 'border-indigo-500 bg-indigo-50 dark:bg-cyan-950 text-indigo-800 dark:text-cyan-200 font-semibold'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182238] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {ln.wavelengthNm.toFixed(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* Right Lower Panel: Spectral Line Breakdown & Cross-Module Links */}
          <section className="lg:col-span-6 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 flex flex-col justify-between gap-2 overflow-hidden">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  Dominant Transitions &amp; Intensities
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {profile.excitationLabel} · Click any peak to inspect on spectrometer.
                </p>
              </div>
              {onOpenEmissionTubes && (
                <button
                  type="button"
                  onClick={onOpenEmissionTubes}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  <span>Tube Lab</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex-1 min-h-0 flex flex-col justify-center gap-1.5">
              {[...profile.lines]
                .sort((a, b) => b.intensity - a.intensity)
                .slice(0, 5)
                .map((ln, idx) => {
                  const isLocked = activeLine?.wavelengthNm === ln.wavelengthNm;
                  const col = wavelengthToCssColor(ln.wavelengthNm);
                  return (
                    <button
                      key={`${ln.wavelengthNm}-${idx}`}
                      type="button"
                      onClick={() => setLockedLine(ln)}
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-left transition-colors grid grid-cols-12 items-center gap-2 ${
                        isLocked
                          ? 'border-indigo-500 bg-indigo-50 dark:bg-cyan-950/60'
                          : 'border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-[#182238]/60 hover:border-indigo-400'
                      }`}
                    >
                      <span className="col-span-4 flex items-center gap-2 font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-slate-100">
                        <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: col }} />
                        {ln.wavelengthNm.toFixed(1)} nm
                      </span>
                      <span className="col-span-4 text-xs font-mono text-slate-600 dark:text-slate-300 truncate">
                        {ln.transition ?? `${wavelengthToEnergyEv(ln.wavelengthNm).toFixed(2)} eV`}
                      </span>
                      <span className="col-span-4 flex items-center justify-end gap-2">
                        <span className="w-20 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                          <span
                            className="block h-full rounded-full"
                            style={{ width: `${Math.round(ln.intensity * 100)}%`, backgroundColor: col }}
                          />
                        </span>
                        <span className="font-mono tabular-nums text-xs text-slate-600 dark:text-slate-300 w-8 text-right">
                          {Math.round(ln.intensity * 100)}%
                        </span>
                      </span>
                    </button>
                  );
                })}
            </div>

            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-700/80">
              <button
                type="button"
                onClick={() => onInspectElementInTable(activeSubject)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#182238] hover:bg-indigo-50 dark:hover:bg-cyan-950 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
              >
                Table &amp; Orbitals
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onOpenTrendsForElement(activeSubject)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-[#182238] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
              >
                Compare Trends
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* LEFT SLIDE TOOLBAR: Sample Presets, Element Selector, Comparison & Scale */}
      <SlideDrawer
        isOpen={leftOpen}
        onClose={() => setLeftOpen(false)}
        side="left"
        title="Spectrometer Controls"
        subtitle="Samples, comparison reference & axis units"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 text-xs">
          <div className="space-y-3">
            <div>
              <label
                htmlFor="spectra-el-select"
                className="block font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Active Element Sample
              </label>
              <select
                id="spectra-el-select"
                value={selectedElement.number}
                onChange={(e) => {
                  const el = ELEMENT_BY_NUMBER.get(Number(e.target.value));
                  if (el) onSelectElement(el);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#080C15] text-slate-900 dark:text-slate-100 text-xs"
              >
                {ELEMENTS.map((el) => (
                  <option key={el.number} value={el.number}>
                    {el.number}. {el.symbol} — {el.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                Gas Discharge Lamps (NIST)
              </div>
              <div className="grid grid-cols-3 gap-1">
                {DISCHARGE_PRESET_NUMBERS.map((num) => {
                  const el = ELEMENT_BY_NUMBER.get(num)!;
                  const active = selectedElement.number === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => onSelectElement(el)}
                      className={`px-2 py-1.5 rounded-md border font-mono text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950'
                          : 'bg-slate-50 dark:bg-[#182238]/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-indigo-400'
                      }`}
                    >
                      {el.symbol} ({el.number})
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                Flame Test Metals (NIST)
              </div>
              <div className="grid grid-cols-3 gap-1">
                {FLAME_PRESET_NUMBERS.map((num) => {
                  const el = ELEMENT_BY_NUMBER.get(num)!;
                  const active = selectedElement.number === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() => onSelectElement(el)}
                      className={`px-2 py-1.5 rounded-md border font-mono text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950'
                          : 'bg-slate-50 dark:bg-[#182238]/70 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-indigo-400'
                      }`}
                    >
                      {el.symbol} ({el.number})
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="spectra-compare-select"
                className="block font-semibold text-slate-700 dark:text-slate-300 mb-1"
              >
                Compare Against Reference
              </label>
              <select
                id="spectra-compare-select"
                value={compareNumber ?? ''}
                onChange={(e) =>
                  setCompareNumber(e.target.value ? Number(e.target.value) : null)
                }
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs"
              >
                <option value="">None (Single Spectrometer)</option>
                {ELEMENTS.map((el) => (
                  <option key={el.number} value={el.number}>
                    {el.number}. {el.symbol} — {el.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="font-semibold text-slate-700 dark:text-slate-300">Axis Units</span>
              <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md">
                {(['nm', 'eV'] as ScaleAxisUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setScaleUnit(u)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold ${
                      scaleUnit === u
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2">
            <FlaskConical className="w-4 h-4 text-indigo-600 dark:text-cyan-400 shrink-0 mt-0.5" />
            <span>
              Each element emits photons only at quantized energy differences (ΔE = hc/λ), creating a unique optical barcode.
            </span>
          </div>
        </div>
      </SlideDrawer>

      {/* RIGHT SLIDE DRAWER: Paginated Spectral Line Table */}
      <SlideDrawer
        isOpen={rightOpen}
        onClose={() => setRightOpen(false)}
        side="right"
        title={`Spectral Lines · ${activeSubject.symbol}`}
        subtitle={`${profile.lines.length} prominent visible transitions`}
        widthClass="w-[310px] sm:w-[370px]"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 text-xs">
          <div className="space-y-2">
            <div className="grid grid-cols-12 gap-1 px-2 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 font-semibold text-[11px] text-slate-600 dark:text-slate-300">
              <span className="col-span-4">λ (nm)</span>
              <span className="col-span-3 text-right">E (eV)</span>
              <span className="col-span-5 text-right">Rel. Intensity</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pagedLines.map((ln, idx) => {
                const isSelected = activeLine?.wavelengthNm === ln.wavelengthNm;
                return (
                  <button
                    key={`${ln.wavelengthNm}-${idx}`}
                    type="button"
                    onClick={() => setLockedLine(ln)}
                    className={`w-full grid grid-cols-12 gap-1 items-center px-2 py-2 text-left rounded transition-colors ${
                      isSelected
                        ? 'bg-indigo-50 dark:bg-cyan-950/50 text-indigo-900 dark:text-cyan-100'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className="col-span-4 flex items-center gap-1.5 font-mono tabular-nums font-semibold">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: wavelengthToCssColor(ln.wavelengthNm) }}
                      />
                      {ln.wavelengthNm.toFixed(2)}
                    </span>
                    <span className="col-span-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {wavelengthToEnergyEv(ln.wavelengthNm).toFixed(2)}
                    </span>
                    <span className="col-span-5 flex items-center justify-end gap-1.5">
                      <span className="w-16 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                        <span
                          className="block h-full rounded-full"
                          style={{
                            width: `${Math.round(ln.intensity * 100)}%`,
                            backgroundColor: wavelengthToCssColor(ln.wavelengthNm),
                          }}
                        />
                      </span>
                      <span className="font-mono tabular-nums text-[10px] w-7 text-right">
                        {Math.round(ln.intensity * 100)}%
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs font-mono">
                <button
                  type="button"
                  disabled={linePage === 0}
                  onClick={() => setLinePage((p) => Math.max(0, p - 1))}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="text-slate-500 dark:text-slate-400">
                  Page {linePage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={linePage >= totalPages - 1}
                  onClick={() => setLinePage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}

            <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 text-[11px] text-slate-600 dark:text-slate-400">
              Click any wavelength row to lock the spectrometer crosshair and visualize the photon transition energy.
            </div>
          </div>
        </div>
      </SlideDrawer>
    </div>
  );
};
