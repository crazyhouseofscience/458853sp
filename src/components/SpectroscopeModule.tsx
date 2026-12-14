import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GitCompare,
  Lightbulb,
  Moon,
  Power,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { wavelengthToCssColor, wavelengthToEnergyEv, wavelengthToFrequencyThz, wavelengthToRgb } from '../data/spectra';
import {
  evaluateSlitSpectrum,
  SlitWidthMode,
  WHITE_LIGHT_SOURCES,
  WhiteLightSourceSpec,
} from '../data/whiteLightSources';
import { SlideDrawer } from './SlideDrawer';

interface SpectroscopeModuleProps {
  isDark: boolean;
  onToggleTheme: () => void;
}

const MIN_NM = 380;
const MAX_NM = 720;
const SAMPLE_COUNT = 136; // ~2.5 nm per vertical strip for crisp optical rendering

/**
 * Renders the authentic SVG illustration for each of the 9 light sources
 */
const LightFixtureIllustration: React.FC<{
  source: WhiteLightSourceSpec;
  isOn: boolean;
  x?: number;
  y?: number;
}> = ({ source, isOn }) => {
  const glow = isOn ? source.bulbGlowCss : '#334155';
  const glowOpacity = isOn ? 1 : 0.25;

  switch (source.id) {
    case 'led-house':
      return (
        <g>
          {/* Base screw & collar */}
          <rect x="44" y="136" width="22" height="14" rx="2" fill="#94A3B8" stroke="#475569" strokeWidth="1" />
          <line x1="44" y1="141" x2="66" y2="141" stroke="#475569" strokeWidth="1" />
          <line x1="44" y1="145" x2="66" y2="145" stroke="#475569" strokeWidth="1" />
          <path d="M36,120 L74,120 L66,136 L44,136 Z" fill="#E2E8F0" stroke="#64748B" strokeWidth="1" />
          {/* Frosted A19 LED Dome */}
          <circle cx="55" cy="96" r="26" fill={glow} fillOpacity={glowOpacity} stroke={isOn ? '#FDE68A' : '#475569'} strokeWidth="1.5" />
          {isOn && <circle cx="55" cy="96" r="34" fill={glow} fillOpacity="0.22" />}
        </g>
      );

    case 'led-school':
      return (
        <g>
          {/* Ceiling Troffer Frame angled toward slit */}
          <polygon points="18,64 88,52 94,134 24,146" fill="#334155" stroke="#64748B" strokeWidth="1.4" />
          <polygon points="24,70 83,60 88,128 29,138" fill={glow} fillOpacity={glowOpacity} />
          {/* Troffer grid louvers */}
          <line x1="53" y1="65" x2="58" y2="133" stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="26" y1="104" x2="86" y2="94" stroke="#94A3B8" strokeOpacity="0.45" strokeWidth="1.2" />
        </g>
      );

    case 'led-cell':
      return (
        <g>
          {/* Smartphone body tilted */}
          <rect x="30" y="54" width="50" height="92" rx="8" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />
          {/* Camera island */}
          <rect x="36" y="61" width="22" height="28" rx="4" fill="#0F172A" stroke="#475569" strokeWidth="1" />
          <circle cx="44" cy="69" r="4.5" fill="#020617" stroke="#38BDF8" strokeWidth="1" />
          {/* Bright Smartphone Torch Flash LED */}
          <circle cx="50" cy="99" r="7.5" fill={glow} fillOpacity={glowOpacity} stroke="#CBD5E1" strokeWidth="1.2" />
          {isOn && (
            <>
              <circle cx="50" cy="99" r="15" fill={glow} fillOpacity="0.35" />
              <circle cx="50" cy="99" r="24" fill={glow} fillOpacity="0.16" />
            </>
          )}
        </g>
      );

    case 'incandescent-100w':
      return (
        <g>
          {/* Socket base */}
          <rect x="44" y="136" width="22" height="14" rx="2" fill="#94A3B8" stroke="#475569" strokeWidth="1" />
          {/* Reflector cone */}
          <path d="M42,136 L24,96 Q24,70 55,70 Q86,70 86,96 L68,136 Z" fill={isOn ? '#FFF7ED' : '#1E293B'} fillOpacity={isOn ? 0.92 : 0.7} stroke="#64748B" strokeWidth="1.5" />
          {/* Glowing Tungsten Filament */}
          <path
            d="M44,104 L48,96 L52,104 L55,96 L58,104 L62,96 L66,104"
            fill="none"
            stroke={isOn ? '#F59E0B' : '#475569'}
            strokeWidth="2.2"
          />
          {isOn && <circle cx="55" cy="98" r="28" fill="#FDBA74" fillOpacity="0.28" />}
        </g>
      );

    case 'led-stick-18w':
      return (
        <g>
          {/* Vertical / angled 18W Linear Stick Tube */}
          <rect x="47" y="42" width="16" height="10" rx="2" fill="#94A3B8" stroke="#475569" />
          <rect x="47" y="144" width="16" height="10" rx="2" fill="#94A3B8" stroke="#475569" />
          <rect x="48" y="52" width="14" height="92" rx="3" fill={glow} fillOpacity={glowOpacity} stroke={isOn ? '#BAE6FD' : '#475569'} strokeWidth="1.2" />
          {isOn && <rect x="42" y="52" width="26" height="92" rx="8" fill={glow} fillOpacity="0.2" />}
        </g>
      );

    case 'fluorescent-ceiling':
      return (
        <g>
          {/* Commercial Fixture Hood */}
          <rect x="24" y="48" width="62" height="104" rx="4" fill="#334155" stroke="#64748B" strokeWidth="1.4" />
          {/* Dual T8 Tubes */}
          <rect x="34" y="56" width="14" height="88" rx="4" fill={glow} fillOpacity={glowOpacity} stroke="#CBD5E1" strokeWidth="1" />
          <rect x="62" y="56" width="14" height="88" rx="4" fill={glow} fillOpacity={glowOpacity} stroke="#CBD5E1" strokeWidth="1" />
          {isOn && <rect x="30" y="56" width="50" height="88" fill={glow} fillOpacity="0.18" />}
        </g>
      );

    case 'fluorescent-swirly':
      return (
        <g>
          {/* Screw Base + White Ballast */}
          <rect x="45" y="138" width="20" height="12" rx="2" fill="#94A3B8" stroke="#475569" strokeWidth="1" />
          <rect x="37" y="122" width="36" height="16" rx="4" fill="#F1F5F9" stroke="#64748B" strokeWidth="1.2" />
          {/* Iconic Spiral CFL Coils */}
          {[0, 1, 2, 3].map((i) => {
            const cy = 114 - i * 12;
            return (
              <rect
                key={i}
                x={36 + (i === 3 ? 4 : 0)}
                y={cy - 5}
                width={i === 3 ? 30 : 38}
                height="9.5"
                rx="4.8"
                fill={glow}
                fillOpacity={glowOpacity}
                stroke={isOn ? '#FDE68A' : '#475569'}
                strokeWidth="1.2"
              />
            );
          })}
          {isOn && <circle cx="55" cy="96" r="30" fill={glow} fillOpacity="0.22" />}
        </g>
      );

    case 'fluorescent-drop':
      return (
        <g>
          {/* Hanging Hook + Wire Cage + Handle */}
          <path d="M55,34 C55,24 66,24 66,32" fill="none" stroke="#94A3B8" strokeWidth="2.2" />
          {/* Bulb / Fluorescent tube inside cage */}
          <rect x="46" y="48" width="18" height="58" rx="7" fill={glow} fillOpacity={glowOpacity} stroke={isOn ? '#FDE68A' : '#475569'} strokeWidth="1.2" />
          {/* Wire Cage Ribs */}
          <ellipse cx="55" cy="77" rx="22" ry="34" fill="none" stroke="#94A3B8" strokeWidth="1.4" />
          <line x1="55" y1="43" x2="55" y2="111" stroke="#94A3B8" strokeWidth="1.1" />
          <line x1="34" y1="77" x2="76" y2="77" stroke="#94A3B8" strokeWidth="1.1" />
          <line x1="37" y1="59" x2="73" y2="59" stroke="#94A3B8" strokeWidth="1" />
          <line x1="37" y1="95" x2="73" y2="95" stroke="#94A3B8" strokeWidth="1" />
          {/* Yellow/Black Shop Handle */}
          <rect x="46" y="111" width="18" height="36" rx="4" fill="#F59E0B" stroke="#78350F" strokeWidth="1.3" />
          <rect x="49" y="122" width="12" height="12" rx="1.5" fill="#1E293B" />
          {isOn && <circle cx="55" cy="77" r="28" fill={glow} fillOpacity="0.2" />}
        </g>
      );

    case 'computer-screen-white':
      return (
        <g>
          {/* Desktop Monitor Stand */}
          <rect x="40" y="145" width="30" height="5" rx="2" fill="#64748B" />
          <rect x="51" y="131" width="8" height="15" fill="#475569" />
          {/* Monitor Bezel & Glowing Pure White Screen */}
          <rect x="18" y="58" width="74" height="75" rx="5" fill="#1E293B" stroke="#64748B" strokeWidth="1.5" />
          <rect x="23" y="63" width="64" height="62" rx="2" fill={glow} fillOpacity={glowOpacity} stroke={isOn ? '#E2E8F0' : '#334155'} strokeWidth="1" />
          {/* Tiny RGB subpixel corner accent */}
          <rect x="26" y="119" width="4" height="3" fill="#EF4444" fillOpacity={isOn ? 0.85 : 0.25} />
          <rect x="31" y="119" width="4" height="3" fill="#22C55E" fillOpacity={isOn ? 0.85 : 0.25} />
          <rect x="36" y="119" width="4" height="3" fill="#3B82F6" fillOpacity={isOn ? 0.85 : 0.25} />
          {isOn && <rect x="19" y="59" width="72" height="72" rx="6" fill={glow} fillOpacity="0.16" />}
        </g>
      );

    case 'tv-led-screen-white':
      return (
        <g>
          {/* Wide Flat-Screen LED TV Dual V-Stand Legs */}
          <line x1="34" y1="136" x2="26" y2="150" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="76" y1="136" x2="84" y2="150" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
          {/* Ultra-Thin Flat TV Panel Frame */}
          <rect x="10" y="54" width="90" height="82" rx="3" fill="#0F172A" stroke="#64748B" strokeWidth="1.4" />
          <rect x="14" y="58" width="82" height="72" rx="1.5" fill={glow} fillOpacity={glowOpacity} stroke={isOn ? '#DBEAFE' : '#334155'} strokeWidth="1" />
          {/* Bottom center status LED */}
          <circle cx="55" cy="133" r="1.6" fill={isOn ? '#38BDF8' : '#475569'} />
          {isOn && <rect x="10" y="54" width="90" height="82" rx="4" fill={glow} fillOpacity="0.18" />}
        </g>
      );

    case 'sunlight-solar':
      return (
        <g>
          {/* Solar rays & glowing golden sun disk */}
          {isOn && (
            <g opacity="0.65" stroke="#FBBF24" strokeWidth="1.5" strokeLinecap="round">
              <line x1="55" y1="52" x2="55" y2="40" />
              <line x1="55" y1="140" x2="55" y2="152" />
              <line x1="21" y1="96" x2="9" y2="96" />
              <line x1="89" y1="96" x2="101" y2="96" />
              <line x1="31" y1="72" x2="22" y2="63" />
              <line x1="79" y1="120" x2="88" y2="129" />
              <line x1="79" y1="72" x2="88" y2="63" />
              <line x1="31" y1="120" x2="22" y2="129" />
            </g>
          )}
          <circle cx="55" cy="96" r="28" fill={glow} fillOpacity={glowOpacity} stroke="#F59E0B" strokeWidth="2" />
          {isOn && <circle cx="55" cy="96" r="36" fill="#FEF3C7" fillOpacity="0.25" />}
        </g>
      );

    case 'halogen-bulb':
    default:
      return (
        <g>
          {/* Two bi-pin prongs */}
          <line x1="49" y1="138" x2="49" y2="150" stroke="#CBD5E1" strokeWidth="2.2" />
          <line x1="61" y1="138" x2="61" y2="150" stroke="#CBD5E1" strokeWidth="2.2" />
          {/* Faceted MR16 Halogen Dish */}
          <polygon points="44,138 26,80 84,80 66,138" fill="#475569" stroke="#94A3B8" strokeWidth="1.4" />
          <ellipse cx="55" cy="80" rx="29" ry="7" fill={glow} fillOpacity={glowOpacity} stroke="#E2E8F0" strokeWidth="1" />
          {/* Inner Quartz Capsule */}
          <rect x="50" y="96" width="10" height="18" rx="3" fill={isOn ? '#FEF3C7' : '#64748B'} />
          {isOn && <circle cx="55" cy="96" r="28" fill={glow} fillOpacity="0.28" />}
        </g>
      );
  }
};

/**
 * High-resolution segmented rainbow spectrum bar reflecting actual slit physics
 */
const EyepieceSpectrumStrip: React.FC<{
  source: WhiteLightSourceSpec;
  isOn: boolean;
  slitWidth: SlitWidthMode;
  heightClass?: string;
  label?: string;
}> = ({ source, isOn, slitWidth, heightClass = 'h-20 sm:h-24', label }) => {
  const slices = useMemo(() => {
    const arr: { color: string; intensity: number }[] = [];
    for (let i = 0; i < SAMPLE_COUNT; i++) {
      const nm = MIN_NM + (i / (SAMPLE_COUNT - 1)) * (MAX_NM - MIN_NM);
      const intensity = isOn ? evaluateSlitSpectrum(source, nm, slitWidth) : 0;
      const [r, g, b] = wavelengthToRgb(nm);
      const scale = Math.pow(intensity, 0.72);
      const sr = Math.round(r * scale);
      const sg = Math.round(g * scale);
      const sb = Math.round(b * scale);
      arr.push({
        color: `rgb(${sr}, ${sg}, ${sb})`,
        intensity,
      });
    }
    return arr;
  }, [source, isOn, slitWidth]);

  const slitBarWidth = slitWidth === 'narrow' ? '2px' : slitWidth === 'medium' ? '5px' : '10px';

  return (
    <div className={`relative ${heightClass} w-full rounded-md bg-[#020307] border border-slate-800 overflow-hidden flex`}>
      {/* Far Left: 0th Order Direct Entrance Slit Image */}
      <div className="w-[10%] shrink-0 h-full bg-[#020307] border-r border-slate-800/80 relative flex flex-col items-center justify-center">
        <div
          className="h-[74%] rounded-xs transition-all duration-200"
          style={{
            width: slitBarWidth,
            backgroundColor: isOn ? source.bulbGlowCss : '#1E293B',
            boxShadow: isOn ? `0 0 12px ${source.bulbGlowCss}` : 'none',
            opacity: isOn ? 0.96 : 0.3,
          }}
        />
        <span className="absolute bottom-1 text-[8.5px] font-mono text-slate-500 select-none">
          Slit
        </span>
      </div>

      {/* Main 1st-Order Dispersed Spectrum Field (380 -> 720 nm) */}
      <div className="flex-1 h-full relative flex items-stretch">
        {slices.map((s, idx) => (
          <div
            key={idx}
            className="flex-1 h-full"
            style={{ backgroundColor: s.color }}
          />
        ))}

        {/* Illuminated Reticle Scale Overlay (just like a Project STAR spectroscope) */}
        <div className="absolute inset-0 pointer-events-none flex flex-col justify-between">
          <div className="flex justify-between items-start px-2 pt-1">
            {label && (
              <span className="px-1.5 py-0.5 rounded bg-black/70 border border-white/10 text-[10px] font-mono font-semibold text-slate-200">
                {label}
              </span>
            )}
          </div>
          <div className="relative h-4 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
            {[400, 450, 500, 550, 600, 650, 700].map((tickNm) => {
              const pct = ((tickNm - MIN_NM) / (MAX_NM - MIN_NM)) * 100;
              return (
                <div
                  key={tickNm}
                  style={{ left: `${pct}%` }}
                  className="absolute bottom-0 -translate-x-1/2 flex flex-col items-center"
                >
                  <span className="w-px h-1.5 bg-white/60" />
                  <span className="text-[8.5px] font-mono tabular-nums text-white/80 leading-none pb-0.5">
                    {tickNm}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {!isOn && (
          <div className="absolute inset-0 bg-black/85 flex items-center justify-center text-xs font-mono text-slate-500">
            Light Source Turned OFF — Flip Power ON to View Spectrum
          </div>
        )}
      </div>
    </div>
  );
};

export const SpectroscopeModule: React.FC<SpectroscopeModuleProps> = ({
  isDark,
  onToggleTheme,
}) => {
  const [selectedSourceId, setSelectedSourceId] = useState<string>(WHITE_LIGHT_SOURCES[0].id);
  const [compareSourceId, setCompareSourceId] = useState<string | null>(null);
  const [slitWidth, setSlitWidth] = useState<SlitWidthMode>('narrow');
  const [isLightOn, setIsLightOn] = useState<boolean>(true);
  const [showCutaway, setShowCutaway] = useState<boolean>(true);
  const [probeNm, setProbeNm] = useState<number | null>(null);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  const activeSource = useMemo(
    () => WHITE_LIGHT_SOURCES.find((s) => s.id === selectedSourceId) ?? WHITE_LIGHT_SOURCES[0],
    [selectedSourceId]
  );

  const compareSource = useMemo(
    () => (compareSourceId ? WHITE_LIGHT_SOURCES.find((s) => s.id === compareSourceId) ?? null : null),
    [compareSourceId]
  );

  const activeIndex = useMemo(
    () => Math.max(0, WHITE_LIGHT_SOURCES.findIndex((s) => s.id === activeSource.id)),
    [activeSource.id]
  );

  const selectPrimarySource = (id: string) => {
    setSelectedSourceId(id);
    setIsLightOn(true);
    if (compareSourceId === id) {
      const fallback = WHITE_LIGHT_SOURCES.find((s) => s.id !== id)?.id ?? null;
      setCompareSourceId(fallback);
    }
  };

  const stepSource = (delta: number) => {
    const nextIdx = (activeIndex + delta + WHITE_LIGHT_SOURCES.length) % WHITE_LIGHT_SOURCES.length;
    selectPrimarySource(WHITE_LIGHT_SOURCES[nextIdx].id);
  };

  const displayNm = probeNm ?? activeSource.emissionSpikes[0]?.wavelengthNm ?? 550;
  const displayIntensity = isLightOn ? evaluateSlitSpectrum(activeSource, displayNm, slitWidth) : 0;
  const displayEv = wavelengthToEnergyEv(displayNm);
  const displayThz = wavelengthToFrequencyThz(displayNm);

  const handleEyepieceHover = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    // Outer eyepiece container has p-2.5 (10px each side) + 2px border (2px each side)
    const padX = 12;
    const innerLeft = rect.left + padX;
    const innerWidth = rect.width - padX * 2;
    if (innerWidth <= 0) return;
    // Left 10% of inner EyepieceSpectrumStrip is 0th-order slit image
    const spectrumLeft = innerLeft + innerWidth * 0.1;
    const spectrumWidth = innerWidth * 0.9;
    if (e.clientX < spectrumLeft) {
      setProbeNm(null);
      return;
    }
    const pct = Math.max(0, Math.min(1, (e.clientX - spectrumLeft) / spectrumWidth));
    const nm = MIN_NM + pct * (MAX_NM - MIN_NM);
    setProbeNm(Number(nm.toFixed(1)));
  };

  // SPD Curve points in 640x190 non-stretched viewBox (x: 42..620, y: 22..164)
  const spdPaths = useMemo(() => {
    const buildPath = (src: WhiteLightSourceSpec) => {
      const pts: string[] = [];
      for (let i = 0; i <= 120; i++) {
        const nm = MIN_NM + (i / 120) * (MAX_NM - MIN_NM);
        const val = isLightOn ? evaluateSlitSpectrum(src, nm, slitWidth) : 0;
        const x = 42 + (i / 120) * 578;
        const y = 164 - val * 140;
        pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
      }
      return {
        line: pts.join(' '),
        area: `${pts.join(' ')} L620,164 L42,164 Z`,
      };
    };
    return {
      primary: buildPath(activeSource),
      compare: compareSource ? buildPath(compareSource) : null,
    };
  }, [activeSource, compareSource, isLightOn, slitWidth]);

  const slitAperturePx = slitWidth === 'narrow' ? 2.5 : slitWidth === 'medium' ? 6 : 11;

  return (
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2">
      {/* Organized Header Toolbar */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 whitespace-nowrap">
            Spectroscope
          </h1>

          {/* Clear Light Source Selector */}
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50/70 dark:bg-[#131B2C] border border-indigo-200/80 dark:border-slate-700/90 px-2 py-0.5">
            <span className="text-[11px] font-bold text-indigo-700 dark:text-cyan-400 whitespace-nowrap">
              Light Source:
            </span>
            <button
              type="button"
              onClick={() => stepSource(-1)}
              title="Previous light source"
              aria-label="Previous light source"
              className="p-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B101B] text-slate-600 dark:text-slate-300 hover:border-indigo-500 dark:hover:border-cyan-400 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <select
              aria-label="Select light source"
              value={selectedSourceId}
              onChange={(e) => selectPrimarySource(e.target.value)}
              className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B101B] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:border-indigo-500 dark:focus:border-cyan-400 cursor-pointer"
            >
              <optgroup label="Natural Sunlight">
                {WHITE_LIGHT_SOURCES.filter((s) => s.category === 'Sunlight').map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.cctKelvin}K)
                  </option>
                ))}
              </optgroup>
              <optgroup label="LED Bulbs & Fixtures">
                {WHITE_LIGHT_SOURCES.filter((s) => s.category === 'LED').map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.cctKelvin}K)
                  </option>
                ))}
              </optgroup>
              <optgroup label="Digital Screens (White)">
                {WHITE_LIGHT_SOURCES.filter((s) => s.category === 'Screen').map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.cctKelvin}K)
                  </option>
                ))}
              </optgroup>
              <optgroup label="Fluorescent (Mercury Vapor)">
                {WHITE_LIGHT_SOURCES.filter((s) => s.category === 'Fluorescent').map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.cctKelvin}K)
                  </option>
                ))}
              </optgroup>
              <optgroup label="Incandescent & Halogen">
                {WHITE_LIGHT_SOURCES.filter((s) => s.category === 'Incandescent' || s.category === 'Halogen').map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.cctKelvin}K)
                  </option>
                ))}
              </optgroup>
            </select>
            <button
              type="button"
              onClick={() => stepSource(1)}
              title="Next light source"
              aria-label="Next light source"
              className="p-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B101B] text-slate-600 dark:text-slate-300 hover:border-indigo-500 dark:hover:border-cyan-400 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Power Switch */}
          <button
            type="button"
            onClick={() => setIsLightOn((o) => !o)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              isLightOn
                ? 'border-emerald-500/60 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-[#131B2C] text-slate-600 dark:text-slate-400'
            }`}
          >
            <Power className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isLightOn ? 'ON' : 'OFF'}</span>
          </button>

          {/* Slit Width Selector */}
          <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-[#131B2C] border border-slate-200 dark:border-slate-800 rounded-lg p-0.5 text-xs">
            <span className="px-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Slit:
            </span>
            {(['narrow', 'medium', 'wide'] as const).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => setSlitWidth(w)}
                title={
                  w === 'narrow'
                    ? 'Narrow slit: sharp spectral lines cleanly resolved'
                    : w === 'medium'
                      ? 'Medium slit: standard handheld spectroscope view'
                      : 'Wide slit: brighter view, adjacent lines blur together'
                }
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize transition-colors cursor-pointer ${
                  slitWidth === w
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>

        {/* Right Toolbar Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setCompareSourceId(
                compareSourceId
                  ? null
                  : (WHITE_LIGHT_SOURCES.find((s) => s.id !== activeSource.id)?.id ?? null)
              )
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              compareSourceId
                ? 'border-indigo-500 bg-indigo-600 text-white dark:border-cyan-400 dark:bg-cyan-500 dark:text-slate-950'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B2C] text-slate-700 dark:text-slate-200 hover:border-indigo-400'
            }`}
          >
            <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{compareSourceId ? 'Comparing' : 'Compare'}</span>
          </button>

          <button
            type="button"
            onClick={() => setGuideOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B2C] hover:bg-indigo-50 dark:hover:bg-[#182238] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
            <span>Guided Lab</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B2C] hover:bg-slate-50 dark:hover:bg-[#182238] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span className="hidden sm:inline">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
                <span className="hidden sm:inline">Dark</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Secondary Row: Clean 3-Step Guide OR Dedicated Comparison Toolbar when Compare is ON */}
      {compareSourceId ? (
        <div className="shrink-0 rounded-lg bg-indigo-50/70 dark:bg-[#11192A] border border-indigo-200 dark:border-cyan-800/70 px-3 py-1 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold text-indigo-700 dark:text-cyan-400">
              <GitCompare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Compare With:</span>
            </span>
            <select
              aria-label="Compare with second light source"
              value={compareSourceId}
              onChange={(e) => setCompareSourceId(e.target.value || null)}
              className="px-2.5 py-0.5 rounded-md border border-indigo-300 dark:border-cyan-700 bg-white dark:bg-[#0B101B] text-slate-900 dark:text-slate-100 text-xs font-semibold focus:outline-none focus:border-indigo-500 cursor-pointer"
            >
              {WHITE_LIGHT_SOURCES.filter((s) => s.id !== activeSource.id).map((s) => (
                <option key={s.id} value={s.id}>
                  vs {s.name} ({s.cctKelvin}K)
                </option>
              ))}
            </select>

            <div className="hidden xl:flex items-center gap-1.5 text-[11px] ml-2">
              <span className="text-slate-500 dark:text-slate-400 font-medium">Presets:</span>
              <button
                type="button"
                onClick={() => {
                  setSelectedSourceId('fluorescent-swirly');
                  setCompareSourceId('incandescent-100w');
                  setIsLightOn(true);
                }}
                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182238] hover:border-indigo-400 dark:hover:border-cyan-400 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
              >
                Swirly CFL vs 100W Incandescent
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedSourceId('sunlight-solar');
                  setCompareSourceId('led-house');
                  setIsLightOn(true);
                }}
                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182238] hover:border-indigo-400 dark:hover:border-cyan-400 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
              >
                Sunlight vs LED House
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedSourceId('tv-led-screen-white');
                  setCompareSourceId('computer-screen-white');
                  setIsLightOn(true);
                }}
                className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#182238] hover:border-indigo-400 dark:hover:border-cyan-400 text-slate-700 dark:text-slate-200 font-medium cursor-pointer"
              >
                TV LED vs Computer Screen
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCompareSourceId(null)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#182238] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            <span>Single View</span>
          </button>
        </div>
      ) : (
        <div className="shrink-0 rounded-lg bg-white dark:bg-[#0F1624] border border-slate-200 dark:border-slate-800 px-3 py-1 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-slate-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-mono text-[10px] font-bold inline-flex items-center justify-center">
                1
              </span>
              <span>Choose a light source in the top bar</span>
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">→</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-mono text-[10px] font-bold inline-flex items-center justify-center">
                2
              </span>
              <span>Light enters the entrance slit &amp; black tube</span>
            </span>
            <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">→</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-4 h-4 rounded-full bg-indigo-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-mono text-[10px] font-bold inline-flex items-center justify-center">
                3
              </span>
              <span>Inspect the grating spectrum &amp; hover to measure nm</span>
            </span>
          </div>

          <span className="hidden lg:inline text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Viewing 1 of {WHITE_LIGHT_SOURCES.length} sources · Click Compare to view 2 side-by-side
          </span>
        </div>
      )}

      {/* Main 12-Column Zero-Scrollbar Lab Stage */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2 overflow-hidden">
        {/* LEFT COLUMN (5 cols): Authentic Long Black Tube Spectroscope Bench + Fixture Details */}
        <section className="lg:col-span-5 flex flex-col gap-2 min-h-0 overflow-hidden">
          {/* Authentic Optical Bench & Long Black Tube Spectroscope */}
          <div className="flex-[11] min-h-0 rounded-xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 p-2.5 flex flex-col gap-1.5 overflow-hidden">
            <div className="shrink-0 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                  Optical Bench
                </span>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 hidden sm:inline truncate">
                  Slit → Black Tube → Grating
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowCutaway((c) => !c)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer shrink-0"
              >
                {showCutaway ? <Eye className="w-3 h-3 text-indigo-500 dark:text-cyan-400" /> : <EyeOff className="w-3 h-3" />}
                <span>{showCutaway ? 'Cutaway' : 'Solid Tube'}</span>
              </button>
            </div>

            {/* Interactive SVG Bench showing Fixture + Long Black Spectroscope Tube */}
            <div className="flex-1 min-h-0 rounded-lg bg-[#070B14] border border-slate-800 relative overflow-hidden">
              <svg
                viewBox="0 0 540 210"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full select-none block"
                role="img"
                aria-label={`Optical bench showing ${activeSource.name} shining into the entrance slit of a black diffraction grating spectroscope`}
              >
                <defs>
                  <linearGradient id="tube-body-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#1E2533" />
                    <stop offset="28%" stopColor="#0D111A" />
                    <stop offset="72%" stopColor="#06080E" />
                    <stop offset="100%" stopColor="#161C28" />
                  </linearGradient>
                  <linearGradient id="grating-sheen" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#818CF8" stopOpacity="0.85" />
                    <stop offset="28%" stopColor="#38BDF8" stopOpacity="0.8" />
                    <stop offset="55%" stopColor="#34D399" stopOpacity="0.8" />
                    <stop offset="78%" stopColor="#FBBF24" stopOpacity="0.85" />
                    <stop offset="100%" stopColor="#F87171" stopOpacity="0.85" />
                  </linearGradient>
                  <linearGradient id="beam-cone-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor={activeSource.bulbGlowCss} stopOpacity="0.55" />
                    <stop offset="100%" stopColor={activeSource.bulbGlowCss} stopOpacity="0.06" />
                  </linearGradient>
                  <linearGradient id="rainbow-fan" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.05" />
                  </linearGradient>
                </defs>

                {/* Optical Table Rail */}
                <rect x="10" y="168" width="520" height="10" rx="2" fill="#1E293B" stroke="#334155" strokeWidth="1" />
                {/* Mount Stands */}
                <rect x="49" y="150" width="12" height="18" fill="#334155" />
                <rect x="215" y="128" width="12" height="40" fill="#334155" />
                <rect x="382" y="128" width="12" height="40" fill="#334155" />

                {/* 1. SELECTED REALISTIC LIGHT BULB / FIXTURE */}
                <g
                  onClick={() => setIsLightOn((o) => !o)}
                  className="cursor-pointer"
                >
                  <LightFixtureIllustration source={activeSource} isOn={isLightOn} />
                  <text
                    x="55"
                    y="194"
                    textAnchor="middle"
                    fill="#E2E8F0"
                    fontSize="10"
                    fontWeight="700"
                    fontFamily="Plus Jakarta Sans, sans-serif"
                  >
                    1. {activeSource.shortName}
                  </text>
                </g>

                {/* Light Cone shining from Bulb into Entrance Slit */}
                {isLightOn && (
                  <polygon
                    points={`82,84 148,${99 - slitAperturePx} 148,${99 + slitAperturePx} 82,114`}
                    fill="url(#beam-cone-grad)"
                  />
                )}

                {/* 2. LONG BLACK SPECTROSCOPE TUBE */}
                {/* Tube Body (from x=148 slit to x=440 grating/eyepiece) */}
                <g>
                  {/* Tapered / Long Matte Black Optical Barrel */}
                  <polygon
                    points="148,74 432,68 432,130 148,124"
                    fill="url(#tube-body-grad)"
                    stroke="#334155"
                    strokeWidth="1.6"
                  />

                  {/* Optical Cutaway Interior Window showing collimated beam inside the black tube */}
                  {showCutaway && (
                    <g>
                      <rect
                        x="166"
                        y="81"
                        width="244"
                        height="36"
                        rx="3"
                        fill="#020408"
                        stroke="#1E293B"
                        strokeWidth="1"
                      />
                      {/* Internal matte light-trap baffles */}
                      {[205, 255, 305, 355].map((bx) => (
                        <g key={bx}>
                          <line x1={bx} y1="81" x2={bx} y2="91" stroke="#334155" strokeWidth="2" />
                          <line x1={bx} y1="107" x2={bx} y2="117" stroke="#334155" strokeWidth="2" />
                        </g>
                      ))}
                      {/* Collimated White Ray inside the Black Tube */}
                      {isLightOn && (
                        <rect
                          x="150"
                          y={99 - slitAperturePx * 0.45}
                          width="274"
                          height={Math.max(2, slitAperturePx * 0.9)}
                          fill={activeSource.bulbGlowCss}
                          fillOpacity="0.88"
                        />
                      )}
                    </g>
                  )}

                  {/* Ribbed Black Grip Rings along the exterior of the tube */}
                  <rect x="275" y="70" width="24" height="58" rx="2" fill="#0F172A" fillOpacity={showCutaway ? 0.25 : 0.85} stroke="#334155" strokeWidth="1" />

                  {/* Front Slit End-Cap (Left end of black tube) */}
                  <rect x="142" y="71" width="12" height="56" rx="2" fill="#090D16" stroke="#475569" strokeWidth="1.4" />
                  {/* Glowing Vertical Entrance Slit Aperture */}
                  <rect
                    x="146"
                    y="84"
                    width={Math.max(2, slitAperturePx * 0.55)}
                    height="30"
                    rx="1"
                    fill={isLightOn ? activeSource.bulbGlowCss : '#1E293B'}
                  />

                  {/* Diffraction Grating Element & Eyepiece Hood (Right end of black tube) */}
                  <rect x="424" y="64" width="10" height="70" rx="2" fill="url(#grating-sheen)" stroke="#E2E8F0" strokeOpacity="0.5" strokeWidth="1.2" />
                  {/* Rubberized Eyepiece Cup */}
                  <path d="M434,68 L452,62 L452,136 L434,130 Z" fill="#0B101B" stroke="#475569" strokeWidth="1.4" />

                  {/* Dispersed Rainbow Rays Exiting Grating into Observer Eye */}
                  {isLightOn && (
                    <g opacity="0.92">
                      <line x1="432" y1="99" x2="492" y2="75" stroke="#8B5CF6" strokeWidth="2.4" />
                      <line x1="432" y1="99" x2="495" y2="87" stroke="#3B82F6" strokeWidth="2.4" />
                      <line x1="432" y1="99" x2="496" y2="99" stroke="#10B981" strokeWidth="2.4" />
                      <line x1="432" y1="99" x2="495" y2="111" stroke="#F59E0B" strokeWidth="2.4" />
                      <line x1="432" y1="99" x2="492" y2="123" stroke="#EF4444" strokeWidth="2.4" />
                    </g>
                  )}

                  {/* Observer Eye Icon at Eyepiece */}
                  <g transform="translate(510, 99)">
                    <path d="M-14,0 Q0,-12 14,0 Q0,12 -14,0 Z" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.4" />
                    <circle cx="0" cy="0" r="4.5" fill="#38BDF8" />
                    <circle cx="1.5" cy="-1.5" r="1.5" fill="#FFFFFF" />
                  </g>
                </g>

                {/* Clean Technical Annotations */}
                <g fontFamily="JetBrains Mono, monospace" fontSize="9.5" fill="#94A3B8">
                  <line x1="148" y1="68" x2="148" y2="38" stroke="#475569" strokeDasharray="2 2" />
                  <text x="148" y="31" textAnchor="middle" fill="#38BDF8" fontWeight="700">
                    2. Entrance Slit
                  </text>

                  <text x="290" y="57" textAnchor="middle" fill="#CBD5E1" fontWeight="600">
                    3. Long Black Optical Tube
                  </text>

                  <line x1="429" y1="62" x2="429" y2="38" stroke="#475569" strokeDasharray="2 2" />
                  <text x="429" y="31" textAnchor="middle" fill="#A5B4FC" fontWeight="700">
                    4. Diffraction Grating
                  </text>

                  <text x="502" y="148" textAnchor="middle" fill="#7DD3FC" fontWeight="700">
                    5. Eye View
                  </text>
                </g>
              </svg>
            </div>
          </div>

          {/* Fixture Physics & Observation Card */}
          <div className="flex-[7] min-h-0 rounded-xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 p-3 flex flex-col justify-between gap-2 overflow-hidden">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-mono font-semibold text-indigo-600 dark:text-cyan-400">
                    {activeSource.category} · {activeSource.wattage}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{activeSource.cctLabel}</span>
                </div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 truncate mt-0.5">
                  {activeSource.name}
                </h2>
              </div>

              <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0 text-right">
                {activeSource.spectrumType}
              </span>
            </div>

            <div className="rounded-lg bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/60 px-2.5 py-2 text-xs text-amber-950 dark:text-amber-200 flex items-start gap-2">
              <Lightbulb className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="leading-snug">
                <strong className="font-semibold">What You See: </strong>
                {activeSource.whatStudentsSee}
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong className="text-slate-800 dark:text-slate-100">Why: </strong>
              {activeSource.physicsNotes}
            </p>
          </div>
        </section>

        {/* RIGHT COLUMN (7 cols): Authentic Eyepiece Spectrum View + Color-Filled Intensity Curve */}
        <section className="lg:col-span-7 flex flex-col gap-2 min-h-0 overflow-hidden">
          {/* Top Right: Authentic "Looking Through the Spectroscope" Eyepiece Hood */}
          <div className="shrink-0 rounded-xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 p-2.5 sm:p-3 flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
                <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                  Looking Through the Spectroscope Eyepiece
                </h2>
              </div>

              {/* Live Crosshair Wavelength Readout */}
              <div className="flex items-center gap-2.5 font-mono tabular-nums text-[11px] text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="w-2.5 h-2.5 rounded-xs"
                    style={{ backgroundColor: wavelengthToCssColor(displayNm) }}
                  />
                  <strong className="text-slate-900 dark:text-slate-100">{displayNm.toFixed(1)} nm</strong>
                </span>
                <span className="text-indigo-700 dark:text-cyan-400 font-semibold">{displayEv.toFixed(2)} eV</span>
                <span className="hidden sm:inline">{displayThz.toFixed(0)} THz</span>
                <span>{Math.round(displayIntensity * 100)}% bright</span>
              </div>
            </div>

            {/* Matte Black Spectroscope Eyepiece Frame */}
            <div
              className="rounded-xl bg-[#05070E] border-2 border-slate-800 p-2.5 shadow-inner relative space-y-2 cursor-crosshair"
              onPointerMove={handleEyepieceHover}
              onPointerLeave={() => setProbeNm(null)}
            >
              <EyepieceSpectrumStrip
                source={activeSource}
                isOn={isLightOn}
                slitWidth={slitWidth}
                heightClass={compareSource ? 'h-20 sm:h-24' : 'h-24 sm:h-28'}
                label={activeSource.name}
              />

              {compareSource && (
                <EyepieceSpectrumStrip
                  source={compareSource}
                  isOn={isLightOn}
                  slitWidth={slitWidth}
                  heightClass="h-20 sm:h-24"
                  label={`Compare: ${compareSource.name}`}
                />
              )}

              {/* Hover Probe Hairline aligned across spectrum area */}
              {probeNm !== null && isLightOn && (
                <div
                  className="absolute top-2.5 bottom-2.5 w-px bg-white/85 pointer-events-none z-20"
                  style={{
                    left: `calc(12px + (100% - 24px) * (0.10 + 0.90 * ${(probeNm - MIN_NM) / (MAX_NM - MIN_NM)}))`,
                  }}
                >
                  <div className="absolute -top-1 -translate-x-1/2 px-1.5 py-0.5 rounded bg-slate-950 border border-white/25 text-[10px] font-mono font-bold text-white whitespace-nowrap shadow">
                    {probeNm.toFixed(1)} nm
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Right: Full-Color Spectral Intensity Graph (SPD) */}
          <div className="flex-1 min-h-0 rounded-xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-800 p-2.5 sm:p-3 flex flex-col gap-1.5 overflow-hidden">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50">
                  Measured Wavelength Intensity Curve
                </h2>
                {activeSource.hasMercuryLines && (
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                    Hg Vapor + Phosphor Peaks
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 text-[11px] font-mono">
                <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                  <span className="w-3 h-0.5 bg-indigo-500 dark:bg-cyan-400 inline-block" />
                  <span>{activeSource.shortName}</span>
                </span>
                {compareSource && (
                  <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
                    <span className="w-3 h-0.5 bg-amber-500 inline-block border-b border-dashed" />
                    <span>{compareSource.shortName}</span>
                  </span>
                )}
              </div>
            </div>

            <div className="flex-1 min-h-0 relative rounded-lg bg-slate-50 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800 p-1.5">
              <svg
                viewBox="0 0 640 190"
                preserveAspectRatio="xMidYMid meet"
                className="w-full h-full select-none block"
              >
                <defs>
                  <linearGradient id="spd-rainbow-fill" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.48" />
                    <stop offset="18%" stopColor="#3B82F6" stopOpacity="0.52" />
                    <stop offset="34%" stopColor="#06B6D4" stopOpacity="0.48" />
                    <stop offset="50%" stopColor="#10B981" stopOpacity="0.50" />
                    <stop offset="65%" stopColor="#EAB308" stopOpacity="0.52" />
                    <stop offset="82%" stopColor="#F97316" stopOpacity="0.50" />
                    <stop offset="100%" stopColor="#EF4444" stopOpacity="0.48" />
                  </linearGradient>
                </defs>

                {/* Horizontal intensity grid lines */}
                {[0.25, 0.5, 0.75, 1.0].map((level) => {
                  const y = 164 - level * 140;
                  return (
                    <g key={level}>
                      <line x1="42" y1={y} x2="620" y2={y} stroke="#475569" strokeDasharray="3 3" strokeOpacity="0.28" strokeWidth="1" />
                      <text x="36" y={y + 3.5} textAnchor="end" className="fill-slate-500 dark:fill-slate-400 text-[10.5px] font-mono">
                        {Math.round(level * 100)}%
                      </text>
                    </g>
                  );
                })}

                {/* Wavelength X-axis ticks */}
                {[400, 450, 500, 550, 600, 650, 700].map((tickNm) => {
                  const x = 42 + ((tickNm - MIN_NM) / (MAX_NM - MIN_NM)) * 578;
                  return (
                    <g key={tickNm}>
                      <line x1={x} y1="22" x2={x} y2="164" stroke="#475569" strokeDasharray="2 4" strokeOpacity="0.24" strokeWidth="1" />
                      <text x={x} y="180" textAnchor="middle" className="fill-slate-500 dark:fill-slate-400 text-[10.5px] font-mono">
                        {tickNm} nm
                      </text>
                    </g>
                  );
                })}

                {/* Color-filled area under SPD curve */}
                {isLightOn && (
                  <path d={spdPaths.primary.area} fill="url(#spd-rainbow-fill)" />
                )}

                {/* Primary Curve Stroke */}
                <path
                  d={spdPaths.primary.line}
                  fill="none"
                  className="stroke-indigo-600 dark:stroke-cyan-400"
                  strokeWidth="2.6"
                />

                {/* Comparison Curve Stroke */}
                {spdPaths.compare && (
                  <path
                    d={spdPaths.compare.line}
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="2.2"
                    strokeDasharray="5 3"
                  />
                )}

                {/* Key Emission Spike Markers */}
                {isLightOn &&
                  activeSource.emissionSpikes.map((spike) => {
                    const x = 42 + ((spike.wavelengthNm - MIN_NM) / (MAX_NM - MIN_NM)) * 578;
                    const val = evaluateSlitSpectrum(activeSource, spike.wavelengthNm, slitWidth);
                    const y = 164 - val * 140;
                    const col = wavelengthToCssColor(spike.wavelengthNm);
                    return (
                      <g key={spike.label}>
                        <circle cx={x} cy={y} r="4" fill={col} stroke="#FFFFFF" strokeWidth="1.3" />
                        <text
                          x={x}
                          y={Math.max(14, y - 8)}
                          textAnchor="middle"
                          fill={isDark ? '#E2E8F0' : '#0F172A'}
                          fontSize="10"
                          fontWeight="700"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {Math.round(spike.wavelengthNm)}
                        </text>
                      </g>
                    );
                  })}
              </svg>
            </div>
          </div>
        </section>
      </div>

      {/* Guided Lab & Parts Slide Drawer */}
      <SlideDrawer
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        side="right"
        title="Spectroscope Lab Guide"
        subtitle="How the black tube separates white light"
        widthClass="w-[330px] sm:w-[400px]"
      >
        <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="rounded-lg bg-slate-50 dark:bg-[#0B101B] border border-slate-200 dark:border-slate-800 p-3 space-y-1">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Parts of the Spectroscope
            </div>
            <p>
              <strong>1. Entrance Slit:</strong> Lets in a thin vertical ribbon of light so wavelengths stay separated instead of overlapping. Try switching <strong>Narrow vs Wide</strong> slit on a Fluorescent bulb to see why!
            </p>
            <p className="mt-1">
              <strong>2. Long Black Tube:</strong> Absorbs stray room light with internal matte-black baffles so only collimated light from the slit reaches the grating.
            </p>
            <p className="mt-1">
              <strong>3. Diffraction Grating:</strong> Splits white light by wavelength (<strong>d sin θ = mλ</strong>) onto the calibrated nanometer scale at the eyepiece.
            </p>
          </div>

          <div className="rounded-lg bg-slate-50 dark:bg-[#0B101B] border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
            <div className="font-bold text-slate-900 dark:text-slate-100">
              Classroom Light Identification Clues
            </div>
            <p>
              <strong>Sunlight:</strong> Continuous rainbow crossed by thin dark <strong>Fraunhofer absorption lines</strong> (e.g., Sodium D at 589 nm).
            </p>
            <p>
              <strong>Incandescent / Halogen:</strong> Smooth unbroken rainbow with no gaps or spikes (thermal blackbody radiation).
            </p>
            <p>
              <strong>LED Lights (House, School, Cell, Stick):</strong> Bright narrow blue diode peak near <strong>446–452 nm</strong>, a dim cyan dip near 480 nm, and a smooth broad phosphor hump.
            </p>
            <p>
              <strong>Computer &amp; TV Screens (White):</strong> Three separate <strong>Red, Green, Blue</strong> subpixel peaks with dark cyan and yellow valleys between them.
            </p>
            <p>
              <strong>Fluorescent Lights (Ceiling, Swirly CFL, Shop Drop):</strong> Sharp, separated color bands—especially bright blue (<strong>436 nm</strong>), intense green (<strong>546 nm</strong>), and yellow (<strong>578 nm</strong>) mercury vapor lines!
            </p>
          </div>
        </div>
      </SlideDrawer>
    </div>
  );
};
