import React, { useEffect, useRef, useState } from 'react';
import benchBgImg from '../assets/images/flame_lab_bench_bg_1797441070813.jpg';
import {
  BurnerFlameMetrics,
  FlameSaltSample,
  FlameZone,
  getZoneColorMultiplier,
  WireLocation,
} from '../data/flameTestSalts';

interface FlameBenchStageProps {
  hoseAttached: boolean;
  gasOn: boolean;
  isLit: boolean;
  flameHeight: number; // 15..100
  oxygenLevel: number; // 0..100
  burnerMetrics: BurnerFlameMetrics;
  strikerSparkCount: number;
  wireLocation: WireLocation;
  wireCleanProgress: number; // 0..100
  isWireBurningClean: boolean;
  isWireContaminated: boolean;
  loadedSalt: FlameSaltSample | null;
  contaminantSalt: FlameSaltSample | null;
  activeFlameZone: FlameZone;
  cobaltGlassOn: boolean;
  highlightTarget:
    | 'hose'
    | 'gas'
    | 'strike'
    | 'collar'
    | 'di'
    | 'hcl'
    | 'burn-clean'
    | 'hottest'
    | 'none';
  onAttachHose: () => void;
  onToggleGas: () => void;
  onStrikeBurner: () => void;
  onCycleAirCollar: () => void;
  onDipDIWater: () => void;
  onDipHCl: () => void;
  onPlaceWireInZone: (zone: Exclude<FlameZone, 'none'>) => void;
  onDropSaltInFlame?: (saltId: string, zone: Exclude<FlameZone, 'none'>) => void;
}

interface SparkItem {
  id: number;
  dx: number;
  dy: number;
  len: number;
}

export const FlameBenchStage: React.FC<FlameBenchStageProps> = ({
  hoseAttached,
  gasOn,
  isLit,
  flameHeight,
  oxygenLevel,
  burnerMetrics,
  strikerSparkCount,
  wireLocation,
  wireCleanProgress,
  isWireBurningClean,
  isWireContaminated,
  loadedSalt,
  contaminantSalt,
  activeFlameZone,
  cobaltGlassOn,
  highlightTarget,
  onAttachHose,
  onToggleGas,
  onStrikeBurner,
  onCycleAirCollar,
  onDipDIWater,
  onDipHCl,
  onPlaceWireInZone,
  onDropSaltInFlame,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const lastDragZoneRef = useRef<FlameZone>('none');
  const lastDragBeakerRef = useRef<'none' | 'di' | 'hcl'>('none');

  // Smooth animation tick (~15fps lightweight React state for organic SVG flame flicker)
  const [tick, setTick] = useState(0);
  const [activeSparks, setActiveSparks] = useState<SparkItem[]>([]);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [isExternalSaltDragOver, setIsExternalSaltDragOver] = useState(false);

  useEffect(() => {
    if (!isLit && !(gasOn && hoseAttached)) return;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 10000);
    }, 65);
    return () => window.clearInterval(id);
  }, [isLit, gasOn, hoseAttached]);

  // Brief bright spark burst when flint striker is clicked
  useEffect(() => {
    if (strikerSparkCount === 0) return;
    const generated: SparkItem[] = Array.from({ length: 16 }, (_, i) => {
      const angle = -Math.PI * 0.12 - (i / 15) * Math.PI * 0.76 + (Math.random() - 0.5) * 0.18;
      const dist = 26 + Math.random() * 44;
      return {
        id: strikerSparkCount * 100 + i,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist,
        len: 7 + Math.random() * 9,
      };
    });
    setActiveSparks(generated);
    const timer = window.setTimeout(() => setActiveSparks([]), 380);
    return () => window.clearTimeout(timer);
  }, [strikerSparkCount]);

  // Unified 800 x 470 SVG coordinate system (ZERO canvas alignment mismatch!)
  const bx = 400; // Burner center X
  const nozzleY = 250; // Top rim of burner barrel

  // Organic smooth flame flicker values
  const phase = tick * 0.34;
  const sway = Math.sin(phase) * (oxygenLevel >= 65 ? 2.4 : 5.2);
  const sway2 = Math.cos(phase * 1.45) * (oxygenLevel >= 65 ? 1.8 : 3.6);
  const pulse = 1 + Math.sin(phase * 1.9) * 0.035;

  // Flame geometry strictly proportional to height slider
  const outerH = isLit ? (76 + (flameHeight / 100) * 116) * pulse : 0;
  const outerW = (22 + (flameHeight / 100) * 12) * (oxygenLevel >= 65 ? 0.88 : 1.24);

  // Double inner cone ONLY appears when oxygen >= 65% (completely vanishes below 65%!)
  const showInnerCone = isLit && oxygenLevel >= 65;
  const innerConeH = showInnerCone ? outerH * (0.38 + ((oxygenLevel - 65) / 35) * 0.08) : 0;
  const innerConeW = 13 + (flameHeight / 100) * 4;

  // Flame zone Y positions inside the unified SVG
  const baseZoneY = nozzleY - Math.max(16, outerH * 0.14);
  const hottestZoneY = nozzleY - Math.max(36, showInnerCone ? innerConeH + 2 : outerH * 0.42);
  const outerZoneY = nozzleY - Math.max(66, outerH * 0.76);

  // Helper: convert mouse/touch event to SVG 800x470 coordinates
  const clientToSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const pt = svg.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const svgPt = pt.matrixTransform(ctm.inverse());
    return {
      x: Math.max(40, Math.min(760, svgPt.x)),
      y: Math.max(40, Math.min(430, svgPt.y)),
    };
  };

  // Classify a Y coordinate inside the flame into one of the 3 zones
  const classifyFlameZone = (y: number): Exclude<FlameZone, 'none'> => {
    const dBase = Math.abs(y - baseZoneY);
    const dHot = Math.abs(y - hottestZoneY);
    const dOuter = Math.abs(y - outerZoneY);
    // Give a slightly generous sweet spot around the hottest inner cone tip
    if (dHot <= 24 || (dHot <= dBase && dHot <= dOuter)) return 'inner-cone-tip';
    if (dBase < dOuter) return 'base';
    return 'outer-tip';
  };

  const isInsideFlameColumn = (x: number, y: number) => {
    if (!isLit || outerH <= 0) return false;
    return Math.abs(x - bx) <= 64 && y >= nozzleY - outerH - 22 && y <= nozzleY + 12;
  };

  const handleStartWireDrag = (e: React.PointerEvent) => {
    e.stopPropagation();
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (!pt) return;
    svgRef.current?.setPointerCapture(e.pointerId);
    lastDragZoneRef.current = activeFlameZone;
    lastDragBeakerRef.current = 'none';
    setDragPos(pt);
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragPos) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (!pt) return;
    setDragPos(pt);

    // Live flame zone testing as student moves the loop through the flame!
    if (isInsideFlameColumn(pt.x, pt.y)) {
      const zone = classifyFlameZone(pt.y);
      if (zone !== lastDragZoneRef.current) {
        lastDragZoneRef.current = zone;
        onPlaceWireInZone(zone);
      }
      lastDragBeakerRef.current = 'none';
      return;
    }

    // Live dipping if dragged into DI Water or 6M HCl beakers
    if (pt.x >= 164 && pt.x <= 228 && pt.y >= 312 && pt.y <= 386) {
      if (lastDragBeakerRef.current !== 'di') {
        lastDragBeakerRef.current = 'di';
        onDipDIWater();
      }
    } else if (pt.x >= 242 && pt.x <= 306 && pt.y >= 312 && pt.y <= 386) {
      if (lastDragBeakerRef.current !== 'hcl') {
        lastDragBeakerRef.current = 'hcl';
        onDipHCl();
      }
    } else {
      lastDragBeakerRef.current = 'none';
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragPos) return;
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    const pt = clientToSvgPoint(e.clientX, e.clientY) ?? dragPos;
    if (isInsideFlameColumn(pt.x, pt.y)) {
      onPlaceWireInZone(classifyFlameZone(pt.y));
    }
    setDragPos(null);
  };

  const handleClickFlameBody = (e: React.MouseEvent<SVGRectElement>) => {
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    if (!pt) {
      onPlaceWireInZone('inner-cone-tip');
      return;
    }
    onPlaceWireInZone(classifyFlameZone(pt.y));
  };

  // Determine whether salt emission plume is active
  const draggingInFlame = dragPos !== null && isInsideFlameColumn(dragPos.x, dragPos.y);
  const wireInFlame =
    isLit &&
    (draggingInFlame ||
      wireLocation === 'flame-base' ||
      wireLocation === 'flame-hottest' ||
      wireLocation === 'flame-outer');
  const activeSalt = wireInFlame && loadedSalt ? loadedSalt : null;
  const effectiveZone: FlameZone = draggingInFlame
    ? classifyFlameZone(dragPos.y)
    : activeFlameZone;
  const zoneMult = getZoneColorMultiplier(effectiveZone);
  const wireFlameY = draggingInFlame
    ? dragPos.y
    : wireLocation === 'flame-base'
      ? baseZoneY
      : wireLocation === 'flame-hottest'
        ? hottestZoneY
        : outerZoneY;

  // Active emission colors (respects Cobalt Glass & cross-contamination!)
  let plumeCore = '#FFFFFF';
  let plumeMid = '#38BDF8';
  let plumeGlow = '#0284C7';
  if (activeSalt) {
    plumeCore = cobaltGlassOn ? activeSalt.cobaltGlassHex : activeSalt.flameCoreHex;
    plumeMid = cobaltGlassOn ? activeSalt.cobaltGlassHex : activeSalt.flameMidHex;
    plumeGlow = cobaltGlassOn ? activeSalt.cobaltGlassHex : activeSalt.flameGlowHex;
    if (isWireContaminated && contaminantSalt && !cobaltGlassOn) {
      // Blend Sodium golden yellow glare if wire wasn't cleaned
      plumeMid = contaminantSalt.cation === 'Na⁺' ? '#FFB300' : activeSalt.flameMidHex;
      plumeGlow = contaminantSalt.flameGlowHex;
    }
  }

  const plumeOpacity = activeSalt
    ? Math.min(1, (oxygenLevel < 35 ? 0.32 : oxygenLevel < 65 ? 0.65 : 0.98) * (0.35 + zoneMult * 0.72))
    : 0;
  const plumeH = activeSalt ? (68 + outerH * 0.66) * (0.45 + zoneMult * 0.62) * pulse : 0;
  const plumeW = activeSalt ? (24 + zoneMult * 22) * (0.95 + Math.sin(phase * 1.7) * 0.06) : 0;

  // Wire loop smooth position in SVG space (or live pointer position while dragging!)
  const getWirePose = () => {
    if (dragPos) {
      return { x: dragPos.x + 5, y: dragPos.y, angle: -4 };
    }
    switch (wireLocation) {
      case 'di-water':
        return { x: 196, y: 360, angle: -48 };
      case 'hcl-acid':
        return { x: 274, y: 360, angle: -48 };
      case 'salt-dish':
        return { x: 582, y: 374, angle: -22 };
      case 'flame-base':
        return { x: bx + 6, y: baseZoneY, angle: -4 };
      case 'flame-hottest':
        return { x: bx + 5, y: hottestZoneY, angle: -4 };
      case 'flame-outer':
        return { x: bx + 5, y: outerZoneY, angle: -4 };
      case 'rack':
      default:
        return { x: 616, y: 316, angle: 12 };
    }
  };
  const wirePose = getWirePose();

  // Show unmistakable motion guide arrow when a salt is loaded on the wire and ready to move into the flame
  const showDragToFlameGuide =
    isLit && loadedSalt !== null && !wireInFlame && dragPos === null;

  // Air collar vent opening width (0% closed -> 100% wide open)
  const collarSlotW = 1 + (oxygenLevel / 100) * 14;

  // Determine exact outer flame gradient ID based on Oxygen level
  const outerFlameGradId =
    oxygenLevel < 35
      ? 'flameYellowSafety'
      : oxygenLevel < 65
        ? 'flameMixed'
        : 'flameClearBlue';

  const handleStageDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    if (e.dataTransfer.types.includes('text/x-flame-salt-id') || e.dataTransfer.types.includes('text/plain')) {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (!isExternalSaltDragOver) setIsExternalSaltDragOver(true);
    }
  };

  const handleStageDragLeave = () => {
    setIsExternalSaltDragOver(false);
  };

  const handleStageDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsExternalSaltDragOver(false);
    const saltId =
      e.dataTransfer.getData('text/x-flame-salt-id') || e.dataTransfer.getData('text/plain');
    if (!saltId || !onDropSaltInFlame) return;
    const pt = clientToSvgPoint(e.clientX, e.clientY);
    const zone: Exclude<FlameZone, 'none'> =
      pt && isLit && outerH > 0 ? classifyFlameZone(pt.y) : 'inner-cone-tip';
    onDropSaltInFlame(saltId, zone);
  };

  return (
    <div
      onDragOver={handleStageDragOver}
      onDragLeave={handleStageDragLeave}
      onDrop={handleStageDrop}
      className={`relative w-full h-full min-h-[320px] rounded-xl overflow-hidden border bg-slate-950 select-none transition-colors ${
        isExternalSaltDragOver
          ? 'border-emerald-400 ring-2 ring-emerald-400/50'
          : 'border-slate-300 dark:border-slate-700/90'
      }`}
    >
      {/* Authentic Chemistry Fume Hood Photograph Backdrop */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-slate-900 via-slate-950 to-black"
        aria-hidden="true"
      >
        <img
          src={benchBgImg}
          alt="Dimmed chemistry laboratory fume hood and black epoxy bench"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-slate-950/75" />
      </div>

      {/* SINGLE UNIFIED SVG STAGE (100% Pixel-Locked Flame + Burner + Wire + Beakers!) */}
      <svg
        ref={svgRef}
        viewBox="0 0 800 470"
        preserveAspectRatio="xMidYMid meet"
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerCancel={handleSvgPointerUp}
        className={`relative w-full h-full touch-none ${dragPos ? 'cursor-grabbing' : ''}`}
        role="img"
        aria-label="Interactive Bunsen burner and flame test laboratory bench"
      >
        <defs>
          <marker
            id="dragArrowHead"
            markerWidth="9"
            markerHeight="9"
            refX="7"
            refY="4.5"
            orient="auto"
          >
            <path d="M 0 1 L 8 4.5 L 0 8 Z" fill="#34D399" />
          </marker>
          {/* Soft Optical Glow Filter for Realistic Flame Luminosity */}
          <filter id="flameBlur" x="-45%" y="-45%" width="190%" height="190%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter id="softGlow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="16" />
          </filter>

          {/* Bench & Metal Gradients */}
          <linearGradient id="benchTop" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1E293B" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#070B14" stopOpacity="0.99" />
          </linearGradient>
          <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#855D21" />
            <stop offset="38%" stopColor="#E6C26B" />
            <stop offset="72%" stopColor="#B88735" />
            <stop offset="100%" stopColor="#5C3F14" />
          </linearGradient>
          <linearGradient id="barrelGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="35%" stopColor="#E2E8F0" />
            <stop offset="68%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#334155" />
          </linearGradient>
          <linearGradient id="beakerGlass" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F8FAFC" stopOpacity="0.34" />
            <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.12" />
            <stop offset="82%" stopColor="#CBD5E1" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.35" />
          </linearGradient>

          {/* 1. YELLOW SAFETY FLAME (Air Collar Closed: Warm luminous orange-yellow, NO inner blue cone) */}
          <linearGradient id="flameYellowSafety" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.6" />
            <stop offset="14%" stopColor="#F97316" stopOpacity="0.96" />
            <stop offset="56%" stopColor="#FACC15" stopOpacity="0.98" />
            <stop offset="88%" stopColor="#F59E0B" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#EA580C" stopOpacity="0.05" />
          </linearGradient>

          {/* 2. MIXED PARTIALLY AERATED FLAME (Half Open Collar) */}
          <linearGradient id="flameMixed" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.95" />
            <stop offset="46%" stopColor="#3B82F6" stopOpacity="0.82" />
            <stop offset="76%" stopColor="#FBBF24" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.08" />
          </linearGradient>

          {/* 3. CLEAR ROARING BLUE FLAME (Open Collar: Pure rich Bunsen royal blue!) */}
          <linearGradient id="flameClearBlue" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.96" />
            <stop offset="35%" stopColor="#2563EB" stopOpacity="0.84" />
            <stop offset="72%" stopColor="#3B82F6" stopOpacity="0.52" />
            <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.04" />
          </linearGradient>

          {/* Inner Blue Reduction Cone (Double Cone) */}
          <linearGradient id="innerBlueCone" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#0F172A" stopOpacity="0.65" />
            <stop offset="60%" stopColor="#0284C7" stopOpacity="0.78" />
            <stop offset="100%" stopColor="#7DD3FC" stopOpacity="0.98" />
          </linearGradient>

          {/* Active Salt Emission Plume Gradient */}
          <linearGradient id="saltPlumeGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor={plumeCore} stopOpacity="0.98" />
            <stop offset="36%" stopColor={plumeMid} stopOpacity="0.95" />
            <stop offset="78%" stopColor={plumeGlow} stopOpacity="0.6" />
            <stop offset="100%" stopColor={plumeGlow} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Matte Black Epoxy Workbench */}
        <polygon points="0,368 800,368 800,470 0,470" fill="url(#benchTop)" />
        <line x1="0" y1="368" x2="800" y2="368" stroke="#475569" strokeWidth="1.5" opacity="0.65" />

        {/* ================= 1. BENCH GAS VALVE (LEFT) ================= */}
        <g
          onClick={onToggleGas}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label={gasOn ? 'Turn gas valve off' : 'Turn gas valve on'}
        >
          <rect x="44" y="348" width="58" height="24" rx="4" fill="#334155" stroke="#64748B" strokeWidth="1.2" />
          <rect x="63" y="302" width="20" height="48" rx="2" fill="url(#brassGrad)" stroke="#713F12" strokeWidth="1" />
          <path d="M 82 318 L 110 318 L 116 323 L 110 328 L 82 328 Z" fill="url(#brassGrad)" stroke="#713F12" strokeWidth="1" />
          <g
            style={{
              transformOrigin: '73px 302px',
              transform: gasOn ? 'rotate(90deg)' : 'rotate(0deg)',
              transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <rect x="68" y="270" width="10" height="36" rx="3" fill={gasOn ? '#10B981' : '#EF4444'} stroke="#0F172A" strokeWidth="1.2" />
            <circle cx="73" cy="302" r="6" fill="#E6C26B" stroke="#713F12" strokeWidth="1" />
          </g>
          {highlightTarget === 'gas' && (
            <rect
              x="36"
              y="262"
              width="86"
              height="114"
              rx="10"
              fill="rgba(56, 189, 248, 0.08)"
              stroke="#38BDF8"
              strokeWidth="2.2"
              strokeDasharray="6 4"
            />
          )}
          <text x="73" y="394" textAnchor="middle" fontSize="12" fontWeight="700" fill="#F1F5F9">
            Gas Valve
          </text>
          <text
            x="73"
            y="410"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fontFamily="ui-monospace, monospace"
            fill={gasOn ? '#34D399' : '#F87171'}
          >
            {gasOn ? 'ON (Open)' : 'OFF (Closed)'}
          </text>
        </g>

        {/* ================= 2. RUBBER GAS HOSE ================= */}
        <g
          onClick={onAttachHose}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label={hoseAttached ? 'Rubber gas hose connected' : 'Click to attach rubber gas hose'}
        >
          {hoseAttached ? (
            <>
              <path
                d="M 112 323 C 146 323, 140 422, 238 422 C 324 422, 326 364, 370 364"
                fill="none"
                stroke="#090D16"
                strokeWidth="12"
                strokeLinecap="round"
              />
              <path
                d="M 112 323 C 146 323, 140 422, 238 422 C 324 422, 326 364, 370 364"
                fill="none"
                stroke="#B45309"
                strokeWidth="8"
                strokeLinecap="round"
              />
              <path
                d="M 112 323 C 146 323, 140 422, 238 422 C 324 422, 326 364, 370 364"
                fill="none"
                stroke="#F59E0B"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.55"
              />
              <rect x="108" y="318" width="7" height="10" rx="1.5" fill="#CBD5E1" stroke="#334155" strokeWidth="0.8" />
              <rect x="364" y="359" width="7" height="10" rx="1.5" fill="#CBD5E1" stroke="#334155" strokeWidth="0.8" />
            </>
          ) : (
            <>
              <g transform="translate(120, 412)">
                <ellipse cx="34" cy="10" rx="36" ry="12" fill="none" stroke="#B45309" strokeWidth="7.5" />
                <ellipse cx="34" cy="10" rx="26" ry="8" fill="none" stroke="#92400E" strokeWidth="6" />
                <ellipse cx="34" cy="10" rx="36" ry="12" fill="none" stroke="#F59E0B" strokeWidth="1.5" opacity="0.5" />
              </g>
              <path
                d="M 118 323 Q 244 404 362 364"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="2"
                strokeDasharray="6 5"
                opacity="0.85"
              />
              {highlightTarget === 'hose' && (
                <rect
                  x="110"
                  y="394"
                  width="92"
                  height="46"
                  rx="9"
                  fill="rgba(56, 189, 248, 0.09)"
                  stroke="#38BDF8"
                  strokeWidth="2.2"
                  strokeDasharray="5 4"
                />
              )}
              <text x="156" y="454" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#7DD3FC">
                Click Hose to Attach
              </text>
            </>
          )}
        </g>

        {/* ================= 3. CLEANING BEAKERS (DI WATER + 6M HCl) ================= */}
        {/* DI Water */}
        <g
          onClick={onDipDIWater}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label="Rinse nichrome wire in DI Water"
        >
          <path
            d="M 170 342 L 222 342 L 221 376 Q 221 380 216 380 L 176 380 Q 171 380 171 376 Z"
            fill="#38BDF8"
            fillOpacity="0.34"
          />
          <ellipse cx="196" cy="342" rx="26" ry="4" fill="#7DD3FC" fillOpacity="0.45" />
          <path
            d="M 166 318 L 169 376 Q 169 382 176 382 L 216 382 Q 223 382 223 376 L 226 318"
            fill="url(#beakerGlass)"
            stroke={highlightTarget === 'di' ? '#38BDF8' : '#CBD5E1'}
            strokeWidth={highlightTarget === 'di' ? 2.6 : 1.6}
          />
          <ellipse cx="196" cy="318" rx="30" ry="4.5" fill="none" stroke="#E2E8F0" strokeWidth="1.5" />
          <rect x="174" y="347" width="44" height="18" rx="2" fill="#0F172A" fillOpacity="0.86" stroke="#38BDF8" strokeWidth="0.9" />
          <text x="196" y="360" textAnchor="middle" fontSize="10" fontWeight="700" fill="#E0F2FE">
            DI H₂O
          </text>
          <text x="196" y="399" textAnchor="middle" fontSize="11" fontWeight="600" fill="#CBD5E1">
            DI Water
          </text>
        </g>

        {/* 6M HCl */}
        <g
          onClick={onDipHCl}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label="Dip nichrome wire in 6M HCl acid"
        >
          <path
            d="M 248 342 L 300 342 L 299 376 Q 299 380 294 380 L 254 380 Q 249 380 249 376 Z"
            fill="#FDE68A"
            fillOpacity="0.26"
          />
          <ellipse cx="274" cy="342" rx="26" ry="4" fill="#FEF08A" fillOpacity="0.4" />
          <path
            d="M 244 318 L 247 376 Q 247 382 254 382 L 294 382 Q 301 382 301 376 L 304 318"
            fill="url(#beakerGlass)"
            stroke={highlightTarget === 'hcl' ? '#FBBF24' : '#CBD5E1'}
            strokeWidth={highlightTarget === 'hcl' ? 2.6 : 1.6}
          />
          <ellipse cx="274" cy="318" rx="30" ry="4.5" fill="none" stroke="#E2E8F0" strokeWidth="1.5" />
          <rect x="251" y="347" width="46" height="18" rx="2" fill="#451A03" fillOpacity="0.92" stroke="#F59E0B" strokeWidth="0.9" />
          <text x="274" y="360" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FDE68A">
            6M HCl
          </text>
          <text x="274" y="399" textAnchor="middle" fontSize="11" fontWeight="600" fill="#FCD34D">
            6M HCl Acid
          </text>
        </g>

        {/* ================= 4. BUNSEN BURNER (CENTER) ================= */}
        <g>
          {/* Cast Iron Base */}
          <path d="M 350 384 L 366 368 L 434 368 L 450 384 Z" fill="#334155" stroke="#64748B" strokeWidth="1.3" />
          <rect x="348" y="383" width="104" height="9" rx="3" fill="#1E293B" stroke="#475569" strokeWidth="1" />
          {/* Side Gas Barb */}
          <path d="M 368 359 L 389 359 L 389 369 L 368 369 L 364 364 Z" fill="url(#brassGrad)" stroke="#713F12" strokeWidth="1" />
          {/* Bottom Needle Valve */}
          <rect x="389" y="366" width="22" height="9" rx="2" fill="url(#brassGrad)" stroke="#713F12" strokeWidth="0.9" />

          {/* Clickable Slotted Rotating Air Collar */}
          <g
            onClick={onCycleAirCollar}
            className="cursor-pointer"
            role="button"
            tabIndex={0}
            aria-label="Rotate air collar to adjust oxygen"
          >
            <rect x="385" y="330" width="30" height="36" rx="2" fill="#64748B" stroke="#334155" strokeWidth="1.2" />
            <rect
              x="383"
              y="334"
              width="34"
              height="25"
              rx="2"
              fill="url(#brassGrad)"
              stroke={highlightTarget === 'collar' ? '#38BDF8' : '#713F12'}
              strokeWidth={highlightTarget === 'collar' ? 2.5 : 1}
            />
            {/* Air Intake Vent Slot */}
            <rect
              x={bx - collarSlotW / 2}
              y="339"
              width={collarSlotW}
              height="15"
              rx="2"
              fill="#070B14"
              stroke="#1E293B"
              strokeWidth="0.8"
            />
          </g>

          {/* Steel Barrel */}
          <rect x="389" y={nozzleY} width="22" height={334 - nozzleY} fill="url(#barrelGrad)" stroke="#334155" strokeWidth="1.2" />
          <ellipse cx={bx} cy={nozzleY} rx="11.5" ry="3.2" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />

          <text x={bx} y="410" textAnchor="middle" fontSize="12" fontWeight="700" fill="#F1F5F9">
            Bunsen Burner
          </text>
          <text
            x={bx}
            y="426"
            textAnchor="middle"
            fontSize="11"
            fontFamily="ui-monospace, monospace"
            fill={burnerMetrics.isReadyForTest ? '#34D399' : '#CBD5E1'}
          >
            {isLit
              ? oxygenLevel < 35
                ? 'Yellow Safety Flame'
                : oxygenLevel < 65
                  ? 'Mixed Flame'
                  : 'Clear Blue · Double Cone'
              : 'Unlit'}
          </text>
        </g>

        {/* ================= 5. REAL-TIME UNIFIED SVG VOLUMETRIC BUNSEN FLAME ================= */}
        {/* Subtle gas shimmer when gas is ON but unlit */}
        {gasOn && hoseAttached && !isLit && (
          <g opacity="0.35">
            {[0, 1, 2].map((i) => {
              const rise = ((tick * 5 + i * 24) % 68) + 8;
              return (
                <circle
                  key={`gas-${i}`}
                  cx={bx + Math.sin(phase + i * 2) * 4}
                  cy={nozzleY - rise}
                  r={6 + rise * 0.12}
                  fill="#BAE6FD"
                  opacity={1 - rise / 80}
                />
              );
            })}
          </g>
        )}

        {isLit && outerH > 0 && (
          <g>
            {/* Ambient Flame Glow Halo */}
            <ellipse
              cx={bx + sway * 0.4}
              cy={nozzleY - outerH * 0.48}
              rx={activeSalt ? outerW * 2.5 : outerW * 1.9}
              ry={outerH * 0.62}
              fill={
                activeSalt
                  ? plumeGlow
                  : oxygenLevel < 35
                    ? '#F59E0B'
                    : oxygenLevel < 65
                      ? '#3B82F6'
                      : '#2563EB'
              }
              opacity={activeSalt ? 0.34 : 0.24}
              filter="url(#softGlow)"
            />

            {/* Outer Flame Envelope */}
            <path
              d={`M ${bx - 10.5} ${nozzleY}
                  C ${bx - outerW} ${nozzleY - outerH * 0.35},
                    ${bx - outerW * 0.52 + sway2} ${nozzleY - outerH * 0.78},
                    ${bx + sway} ${nozzleY - outerH}
                  C ${bx + outerW * 0.52 + sway2} ${nozzleY - outerH * 0.78},
                    ${bx + outerW} ${nozzleY - outerH * 0.35},
                    ${bx + 10.5} ${nozzleY} Z`}
              fill={`url(#${outerFlameGradId})`}
              filter="url(#flameBlur)"
            />

            {/* Yellow Safety Flame Inner Luminous Core (ONLY when air collar closed < 35%) */}
            {oxygenLevel < 35 && (
              <path
                d={`M ${bx - 6} ${nozzleY - 12}
                    Q ${bx - outerW * 0.44} ${nozzleY - outerH * 0.4}, ${bx + sway * 0.6} ${nozzleY - outerH * 0.68}
                    Q ${bx + outerW * 0.44} ${nozzleY - outerH * 0.4}, ${bx + 6} ${nozzleY - 12} Z`}
                fill="#FEF08A"
                opacity="0.72"
              />
            )}

            {/* SHARP INNER BLUE CONE — STRICTLY VISIBLE ONLY WHEN O₂ >= 65% (DISAPPEARS COMPLETELY BELOW 65%!) */}
            {showInnerCone && (
              <g>
                <path
                  d={`M ${bx - 9} ${nozzleY}
                      Q ${bx - innerConeW * 0.52} ${nozzleY - innerConeH * 0.54},
                        ${bx + sway2 * 0.25} ${nozzleY - innerConeH}
                      Q ${bx + innerConeW * 0.52} ${nozzleY - innerConeH * 0.54},
                        ${bx + 9} ${nozzleY} Z`}
                  fill="url(#innerBlueCone)"
                  stroke="#38BDF8"
                  strokeWidth="2.2"
                />
                {/* Glowing Hottest Point Tip of Inner Blue Cone */}
                <circle
                  cx={bx + sway2 * 0.25}
                  cy={nozzleY - innerConeH + 1}
                  r="4"
                  fill="#E0F2FE"
                  opacity="0.92"
                />
              </g>
            )}

            {/* Burning Clean Trace Glow */}
            {wireInFlame && isWireBurningClean && wireCleanProgress < 92 && (
              <path
                d={`M ${bx - 10} ${wireFlameY + 4}
                    Q ${bx - 18} ${wireFlameY - 22}, ${bx + sway} ${wireFlameY - 46}
                    Q ${bx + 18} ${wireFlameY - 22}, ${bx + 10} ${wireFlameY + 4} Z`}
                fill="#FB923C"
                opacity={Math.max(0.1, (1 - wireCleanProgress / 95) * 0.72)}
                filter="url(#flameBlur)"
              />
            )}

            {/* VIVID METAL-ION EMISSION FLAME PLUME (Rises directly from the glowing wire loop!) */}
            {activeSalt && plumeOpacity > 0.05 && (
              <g opacity={plumeOpacity}>
                <path
                  d={`M ${bx - 12} ${wireFlameY + 6}
                      C ${bx - plumeW} ${wireFlameY - plumeH * 0.3},
                        ${bx - plumeW * 0.6 + sway2 * 1.4} ${wireFlameY - plumeH * 0.74},
                        ${bx + sway * 1.5} ${wireFlameY - plumeH}
                      C ${bx + plumeW * 0.6 + sway2 * 1.4} ${wireFlameY - plumeH * 0.74},
                        ${bx + plumeW} ${wireFlameY - plumeH * 0.3},
                        ${bx + 12} ${wireFlameY + 6} Z`}
                  fill="url(#saltPlumeGrad)"
                  filter="url(#flameBlur)"
                />
                {/* Inner vivid heart of emission color */}
                <path
                  d={`M ${bx - 8} ${wireFlameY + 3}
                      Q ${bx - plumeW * 0.45 - sway2} ${wireFlameY - plumeH * 0.48},
                        ${bx - sway2 * 1.2} ${wireFlameY - plumeH * 0.82}
                      Q ${bx + plumeW * 0.45 - sway2} ${wireFlameY - plumeH * 0.48},
                        ${bx + 8} ${wireFlameY + 3} Z`}
                  fill={plumeCore}
                  opacity="0.55"
                />
                {/* Rising glowing spectral sparks */}
                {zoneMult >= 0.5 &&
                  [0, 1, 2, 3, 4].map((p) => {
                    const prog = ((tick * 0.09 + p * 0.21) % 1);
                    const px = bx + Math.sin(phase + p * 2.2) * (10 + prog * 15);
                    const py = wireFlameY - prog * plumeH * 0.92;
                    return (
                      <circle
                        key={`ion-${p}`}
                        cx={px}
                        cy={py}
                        r={1.6 + (1 - prog) * 1.3}
                        fill={plumeCore}
                        opacity={(1 - prog) * 0.9}
                      />
                    );
                  })}
              </g>
            )}
          </g>
        )}

        {/* ================= 6. CLICKABLE FLINT STRIKER ================= */}
        <g
          onClick={onStrikeBurner}
          className="cursor-pointer"
          role="button"
          tabIndex={0}
          aria-label="Strike flint striker at top of Bunsen burner"
        >
          {highlightTarget === 'strike' && (
            <circle
              cx={bx}
              cy={nozzleY - 14}
              r="24"
              fill="rgba(250, 204, 21, 0.14)"
              stroke="#FACC15"
              strokeWidth="2.2"
              strokeDasharray="5 4"
            />
          )}

          {/* Ballistic Flint Sparks */}
          {activeSparks.map((sp) => (
            <line
              key={sp.id}
              x1={bx + sp.dx * 0.35}
              y1={nozzleY - 10 + sp.dy * 0.35}
              x2={bx + sp.dx}
              y2={nozzleY - 10 + sp.dy}
              stroke="#FEF08A"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          ))}

          {/* Metal Cup Flint Striker */}
          <g
            style={{
              transform:
                hoseAttached && gasOn && !isLit
                  ? `translate(${bx + 36}px, ${nozzleY - 16}px) rotate(-18deg)`
                  : 'translate(675px, 360px) rotate(6deg)',
              transition: 'transform 300ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <path d="M -22 -4 L -8 -10 L -8 6 L -22 4 Z" fill="#94A3B8" stroke="#334155" strokeWidth="1.2" />
            <path
              d="M -8 -6 L 44 -14 Q 54 -14 54 -4 Q 54 6 44 6 L -8 2"
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <circle cx="-12" cy="-2" r="2.5" fill="#F59E0B" />
          </g>
          {!(hoseAttached && gasOn && !isLit) && (
            <text x="704" y="394" textAnchor="middle" fontSize="11" fontWeight="600" fill="#94A3B8">
              Flint Striker
            </text>
          )}
        </g>

        {/* ================= 7. SALT WATCH GLASS DISH (RIGHT BENCH — GRAB TO DRAG INTO FLAME!) ================= */}
        <g
          onPointerDown={loadedSalt ? handleStartWireDrag : undefined}
          className={loadedSalt ? 'cursor-grab active:cursor-grabbing' : ''}
        >
          <rect x="530" y="344" width="104" height="62" fill="transparent" />
          <path d="M 538 372 Q 582 390 626 372" fill="rgba(226, 232, 240, 0.16)" stroke={loadedSalt ? '#38BDF8' : '#94A3B8'} strokeWidth="1.6" />
          <ellipse cx="582" cy="372" rx="44" ry="6.5" fill="rgba(148, 163, 184, 0.2)" stroke="#CBD5E1" strokeWidth="1.2" />
          {loadedSalt ? (
            <path
              d="M 556 373 Q 582 353 608 373 Z"
              fill={loadedSalt.crystalColor}
              stroke={loadedSalt.crystalRimColor}
              strokeWidth="1.2"
            />
          ) : (
            <path d="M 562 373 Q 582 362 602 373 Z" fill="#CBD5E1" fillOpacity="0.28" />
          )}
          <text x="582" y="399" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#E2E8F0">
            {loadedSalt ? loadedSalt.displayFormula : 'Salt Dish'}
          </text>
          {showDragToFlameGuide && (
            <text x="582" y="415" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#34D399">
              Drag wire to flame
            </text>
          )}
        </g>

        {/* Full-Flame Clickable Target (Students can click ANYWHERE on the flame!) */}
        {isLit && outerH > 0 && (
          <rect
            x={bx - 52}
            y={nozzleY - outerH - 12}
            width="104"
            height={outerH + 16}
            rx="16"
            fill="transparent"
            onClick={handleClickFlameBody}
            className="cursor-pointer"
          />
        )}

        {/* Unmistakable Curved Motion Arrow When Salt Is Loaded on Wire Loop */}
        {showDragToFlameGuide && (
          <g style={{ pointerEvents: 'none' }}>
            <path
              d={`M 560 350 Q 515 ${hottestZoneY + 18}, ${bx + 22} ${hottestZoneY + 2}`}
              fill="none"
              stroke="#34D399"
              strokeWidth="2.4"
              strokeDasharray="6 5"
              markerEnd="url(#dragArrowHead)"
            />
            <rect
              x="462"
              y={Math.min(268, hottestZoneY + 22)}
              width="174"
              height="24"
              rx="6"
              fill="#064E3B"
              fillOpacity="0.92"
              stroke="#34D399"
              strokeWidth="1.2"
            />
            <text
              x="549"
              y={Math.min(268, hottestZoneY + 22) + 16}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="#ECFDF5"
            >
              ← Drag wire or click flame
            </text>
          </g>
        )}

        {/* ================= 8. CLEAN FLAME ZONE TARGETS (ONLY WHEN CLEAR BLUE CONE EXISTS!) ================= */}
        {isLit && showInnerCone && (
          <g>
            {/* Upper Flame */}
            <g onClick={() => onPlaceWireInZone('outer-tip')} className="cursor-pointer">
              <line
                x1={bx - 26}
                y1={outerZoneY}
                x2={bx - 64}
                y2={outerZoneY}
                stroke={activeFlameZone === 'outer-tip' ? '#38BDF8' : '#64748B'}
                strokeWidth="1.3"
                strokeDasharray="3 3"
              />
              <text
                x={bx - 70}
                y={outerZoneY + 4}
                textAnchor="end"
                fontSize="11"
                fontWeight="600"
                fill={activeFlameZone === 'outer-tip' ? '#7DD3FC' : '#CBD5E1'}
              >
                Upper Flame (~{Math.round(burnerMetrics.peakTempC * 0.64)}°C)
              </text>
            </g>

            {/* HOTTEST ZONE: Tip of Inner Blue Cone */}
            <g onClick={() => onPlaceWireInZone('inner-cone-tip')} className="cursor-pointer">
              <line
                x1={bx - 18}
                y1={hottestZoneY}
                x2={bx - 64}
                y2={hottestZoneY}
                stroke={
                  activeFlameZone === 'inner-cone-tip' || highlightTarget === 'hottest' || highlightTarget === 'burn-clean'
                    ? '#34D399'
                    : '#94A3B8'
                }
                strokeWidth="2"
              />
              <circle
                cx={bx}
                cy={hottestZoneY}
                r="12"
                fill="none"
                stroke={
                  activeFlameZone === 'inner-cone-tip' || highlightTarget === 'hottest' || highlightTarget === 'burn-clean'
                    ? '#34D399'
                    : '#38BDF8'
                }
                strokeWidth="1.8"
                strokeDasharray="4 3"
              />
              <text
                x={bx - 70}
                y={hottestZoneY + 4}
                textAnchor="end"
                fontSize="12"
                fontWeight="800"
                fill={
                  activeFlameZone === 'inner-cone-tip' || highlightTarget === 'hottest' || highlightTarget === 'burn-clean'
                    ? '#34D399'
                    : '#F8FAFC'
                }
              >
                Hottest Cone Tip (~{burnerMetrics.peakTempC}°C)
              </text>
            </g>

            {/* Cool Base */}
            <g onClick={() => onPlaceWireInZone('base')} className="cursor-pointer">
              <line
                x1={bx - 16}
                y1={baseZoneY}
                x2={bx - 64}
                y2={baseZoneY}
                stroke={activeFlameZone === 'base' ? '#FBBF24' : '#64748B'}
                strokeWidth="1.3"
                strokeDasharray="3 3"
              />
              <text
                x={bx - 70}
                y={baseZoneY + 4}
                textAnchor="end"
                fontSize="11"
                fontWeight="600"
                fill={activeFlameZone === 'base' ? '#FDE047' : '#94A3B8'}
              >
                Cool Base (~{Math.round(burnerMetrics.peakTempC * 0.28)}°C)
              </text>
            </g>
          </g>
        )}

        {/* ================= 9. INTERACTIVE DRAGGABLE NICHROME WIRE LOOP ================= */}
        <g
          onPointerDown={handleStartWireDrag}
          className={dragPos ? 'cursor-grabbing' : 'cursor-grab'}
          role="slider"
          aria-label="Drag nichrome wire loop into flame or beakers"
          aria-valuetext={wireLocation}
          style={{
            transform: `translate(${wirePose.x}px, ${wirePose.y}px) rotate(${wirePose.angle}deg)`,
            transition: dragPos ? 'none' : 'transform 280ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {/* Generous invisible hit box for effortless Chromebook trackpad dragging */}
          <rect x="-24" y="-22" width="212" height="44" rx="12" fill="transparent" />
          <line
            x1="0"
            y1="0"
            x2="82"
            y2="0"
            stroke={wireInFlame ? '#FDBA74' : '#CBD5E1'}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle
            cx="-5"
            cy="0"
            r="6"
            fill="none"
            stroke={wireInFlame ? '#FEF08A' : '#E2E8F0'}
            strokeWidth="2.3"
          />
          {loadedSalt && (
            <circle
              cx="-5"
              cy="0"
              r="3.8"
              fill={wireInFlame ? plumeCore : loadedSalt.crystalColor}
              opacity="0.96"
            />
          )}
          {(wireLocation === 'di-water' || wireLocation === 'hcl-acid') && (
            <circle
              cx="-5"
              cy="3.5"
              r="3.8"
              fill={wireLocation === 'di-water' ? '#7DD3FC' : '#FDE68A'}
              opacity="0.9"
            />
          )}
          <rect x="78" y="-3.5" width="12" height="7" rx="1.5" fill="#94A3B8" stroke="#334155" strokeWidth="0.8" />
          <rect x="89" y="-5.5" width="88" height="11" rx="4.5" fill="#78350F" stroke="#451A03" strokeWidth="1" />
          <line x1="96" y1="-2" x2="168" y2="-2" stroke="#B45309" strokeWidth="1.6" opacity="0.6" />
        </g>

        {/* ================= 10. OPTIONAL COBALT BLUE GLASS VIEWING FILTER ================= */}
        {cobaltGlassOn && (
          <g style={{ pointerEvents: 'none' }}>
            <rect
              x={bx - 84}
              y={nozzleY - 196}
              width="168"
              height="188"
              rx="6"
              fill="#1D4ED8"
              fillOpacity="0.48"
              stroke="#93C5FD"
              strokeWidth="2.5"
            />
            <text
              x={bx}
              y={nozzleY - 178}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="#DBEAFE"
            >
              COBALT BLUE GLASS
            </text>
          </g>
        )}
      </svg>

      {/* Clean Top-Left Live Flame Status Corner Card */}
      <div className="absolute top-3 left-3 bg-slate-950/85 backdrop-blur-xs border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs pointer-events-none">
        <div
          className={`font-bold ${
            burnerMetrics.isReadyForTest
              ? 'text-emerald-300'
              : burnerMetrics.flameQuality === 'safety-yellow'
                ? 'text-amber-300'
                : 'text-slate-100'
          }`}
        >
          {burnerMetrics.flameLabel}
        </div>
        <div className="font-mono text-[11px] text-slate-300 tabular-nums mt-0.5">
          Temp: <strong className="text-sky-300">{burnerMetrics.peakTempC}°C</strong>
          {' · '}Height: <strong className="text-slate-100">{burnerMetrics.heightCm} cm</strong>
          {' · '}Inner Cone:{' '}
          <strong className={showInnerCone ? 'text-sky-300' : 'text-amber-300'}>
            {showInnerCone ? 'Clear Blue' : 'None'}
          </strong>
        </div>
      </div>
    </div>
  );
};
