import React, { useEffect, useRef } from 'react';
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
  wireStateLabel: string;
  wireCleanProgress: number; // 0..100
  isWireBurningClean: boolean;
  isWireContaminated: boolean;
  loadedSalt: FlameSaltSample | null;
  contaminantSalt: FlameSaltSample | null;
  activeFlameZone: FlameZone;
  cobaltGlassOn: boolean;
  showHints: boolean;
  currentStepNumber: number;
  isDark: boolean;
  onAttachHose: () => void;
  onToggleGas: () => void;
  onStrikeBurner: () => void;
  onCycleAirCollar: () => void;
  onDipDIWater: () => void;
  onDipHCl: () => void;
  onPlaceWireInZone: (zone: Exclude<FlameZone, 'none'>) => void;
  onRestWire: () => void;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = Number.parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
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
  showHints,
  currentStepNumber,
  onAttachHose,
  onToggleGas,
  onStrikeBurner,
  onCycleAirCollar,
  onDipDIWater,
  onDipHCl,
  onPlaceWireInZone,
  onRestWire,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<SparkParticle[]>([]);

  // Burner coordinate system in 760x440 logical space
  const burnerX = 380;
  const barrelTopY = 232;

  // Dynamic flame dimensions matching height slider
  const outerFlameH = isLit ? 64 + (flameHeight / 100) * 106 : 0;
  // Inner blue cone ONLY exists when air collar is open enough (oxygen >= 55%)
  const hasDoubleCone = isLit && oxygenLevel >= 55;
  const innerConeStrength = hasDoubleCone ? Math.min(1, (oxygenLevel - 55) / 18) : 0;
  const innerConeH = hasDoubleCone
    ? outerFlameH * (0.28 + innerConeStrength * 0.17)
    : outerFlameH * 0.36;

  // Flame zone Y positions
  const baseZoneY = barrelTopY - Math.max(14, outerFlameH * 0.14);
  const hottestZoneY = barrelTopY - Math.max(30, innerConeH + 3);
  const outerZoneY = barrelTopY - Math.max(54, outerFlameH * 0.74);

  // Trigger sparks whenever strikerSparkCount increments
  useEffect(() => {
    if (strikerSparkCount === 0) return;
    const burst: SparkParticle[] = [];
    for (let i = 0; i < 28; i++) {
      const angle = -Math.PI * 0.12 - Math.random() * Math.PI * 0.82;
      const speed = 1.8 + Math.random() * 4.6;
      burst.push({
        x: burnerX + (Math.random() - 0.5) * 14,
        y: barrelTopY - 8 + (Math.random() - 0.5) * 6,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.9,
        life: 0,
        maxLife: 18 + Math.random() * 20,
        size: 1.5 + Math.random() * 2.3,
      });
    }
    sparksRef.current = [...sparksRef.current, ...burst];
  }, [strikerSparkCount]);

  // Real-time 60fps Volumetric Bunsen Flame + Emission Plume + Sparks Canvas Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let time = 0;

    const render = () => {
      time += 0.055;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Subtle visible gas stream wisps when gas is ON but unlit
      if (gasOn && hoseAttached && !isLit) {
        for (let i = 0; i < 7; i++) {
          const offset = (time * 26 + i * 14) % 76;
          const alpha = Math.max(0, 0.2 * (1 - offset / 76));
          ctx.beginPath();
          ctx.arc(
            burnerX + Math.sin(time * 2.1 + i) * (2.5 + offset * 0.09),
            barrelTopY - offset,
            5 + offset * 0.16,
            0,
            Math.PI * 2
          );
          ctx.fillStyle = `rgba(186, 230, 253, ${alpha.toFixed(3)})`;
          ctx.fill();
        }
      }

      if (isLit && outerFlameH > 0) {
        const oxyNorm = oxygenLevel / 100;
        const sway1 = Math.sin(time * 2.6) * (3.6 - oxyNorm * 2.0);
        const sway2 = Math.cos(time * 4.0) * (2.2 - oxyNorm * 1.1);
        const flicker = 1 + Math.sin(time * 6.2) * 0.028 + Math.cos(time * 9.0) * 0.018;
        const fH = outerFlameH * flicker;
        const fW = (17 + (flameHeight / 100) * 11) * (1.32 - oxyNorm * 0.42);

        const inFlame =
          wireLocation === 'flame-base' ||
          wireLocation === 'flame-hottest' ||
          wireLocation === 'flame-outer';
        const zoneMult = getZoneColorMultiplier(activeFlameZone);
        const wireY =
          wireLocation === 'flame-base'
            ? baseZoneY
            : wireLocation === 'flame-hottest'
              ? hottestZoneY
              : outerZoneY;

        const activeSalt = inFlame && loadedSalt ? loadedSalt : null;

        // 1. Ambient Burner Flame Illumination Halo
        let ambientRgb: [number, number, number] =
          oxygenLevel < 35
            ? [251, 146, 36]
            : oxygenLevel < 68
              ? mixRgb([251, 146, 36], [37, 99, 235], (oxygenLevel - 35) / 33)
              : [37, 99, 235];

        if (activeSalt && oxygenLevel >= 45) {
          const targetHex = cobaltGlassOn ? activeSalt.cobaltGlassHex : activeSalt.flameMidHex;
          ambientRgb = mixRgb(ambientRgb, hexToRgb(targetHex), 0.82 * zoneMult);
        } else if (inFlame && isWireBurningClean && wireCleanProgress < 88) {
          const cleanFade = 1 - wireCleanProgress / 92;
          ambientRgb = mixRgb(ambientRgb, [251, 146, 60], 0.45 * cleanFade);
        }

        const halo = ctx.createRadialGradient(
          burnerX + sway1 * 0.35,
          barrelTopY - fH * 0.44,
          6,
          burnerX,
          barrelTopY - fH * 0.44,
          fH * 1.12
        );
        halo.addColorStop(
          0,
          `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${activeSalt ? 0.38 : 0.28})`
        );
        halo.addColorStop(
          0.55,
          `rgba(${ambientRgb[0]}, ${ambientRgb[1]}, ${ambientRgb[2]}, ${activeSalt ? 0.14 : 0.1})`
        );
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(burnerX, barrelTopY - fH * 0.44, fH * 1.12, 0, Math.PI * 2);
        ctx.fill();

        // 2. Outer Flame Envelope (Authentic progression: Yellow Safety -> Mixed -> Rich Clear Royal Blue)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';

        const outerGrad = ctx.createLinearGradient(
          burnerX,
          barrelTopY,
          burnerX + sway1,
          barrelTopY - fH
        );

        if (oxygenLevel < 35) {
          // Pure Luminous Yellow/Orange Safety Flame — NO inner blue cone!
          outerGrad.addColorStop(0, 'rgba(37, 99, 235, 0.55)');
          outerGrad.addColorStop(0.14, 'rgba(249, 115, 22, 0.94)');
          outerGrad.addColorStop(0.55, 'rgba(250, 204, 21, 0.96)');
          outerGrad.addColorStop(0.86, 'rgba(245, 158, 11, 0.72)');
          outerGrad.addColorStop(1, 'rgba(234, 88, 12, 0.05)');
        } else if (oxygenLevel < 68) {
          // Partially Aerated Transitional Flame (Blue lower body, fading yellow-orange tip)
          const mix = (oxygenLevel - 35) / 33;
          outerGrad.addColorStop(0, 'rgba(29, 78, 216, 0.92)');
          outerGrad.addColorStop(0.42, `rgba(37, 99, 235, ${(0.62 + mix * 0.24).toFixed(2)})`);
          outerGrad.addColorStop(0.74, `rgba(251, 191, 36, ${(0.88 - mix * 0.72).toFixed(2)})`);
          outerGrad.addColorStop(1, 'rgba(59, 130, 246, 0.04)');
        } else {
          // TRUE CLEAR NON-LUMINOUS BUNSEN BLUE FLAME (Deep royal blue outer mantle!)
          outerGrad.addColorStop(0, 'rgba(29, 78, 216, 0.92)');
          outerGrad.addColorStop(0.32, 'rgba(37, 99, 235, 0.78)');
          outerGrad.addColorStop(0.68, 'rgba(59, 130, 246, 0.44)');
          outerGrad.addColorStop(1, 'rgba(96, 165, 250, 0.04)');
        }

        ctx.beginPath();
        ctx.moveTo(burnerX - 10, barrelTopY);
        ctx.bezierCurveTo(
          burnerX - fW,
          barrelTopY - fH * 0.34,
          burnerX - fW * 0.54 + sway2,
          barrelTopY - fH * 0.76,
          burnerX + sway1,
          barrelTopY - fH
        );
        ctx.bezierCurveTo(
          burnerX + fW * 0.54 + sway2,
          barrelTopY - fH * 0.76,
          burnerX + fW,
          barrelTopY - fH * 0.34,
          burnerX + 10,
          barrelTopY
        );
        ctx.closePath();
        ctx.fillStyle = outerGrad;
        ctx.fill();

        // Subtle bright yellow core inside safety flame ONLY when oxygen < 35%
        if (oxygenLevel < 35) {
          const coreH = fH * 0.62;
          const coreGrad = ctx.createLinearGradient(burnerX, barrelTopY - 12, burnerX, barrelTopY - coreH);
          coreGrad.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
          coreGrad.addColorStop(0.7, 'rgba(253, 224, 71, 0.7)');
          coreGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
          ctx.beginPath();
          ctx.moveTo(burnerX - 6, barrelTopY - 12);
          ctx.quadraticCurveTo(burnerX - fW * 0.45, barrelTopY - coreH * 0.55, burnerX + sway1 * 0.6, barrelTopY - coreH);
          ctx.quadraticCurveTo(burnerX + fW * 0.45, barrelTopY - coreH * 0.55, burnerX + 6, barrelTopY - 12);
          ctx.closePath();
          ctx.fillStyle = coreGrad;
          ctx.fill();

          // Dark carbon soot wisps rising from smoky yellow safety flame
          for (let s = 0; s < 4; s++) {
            const rise = (time * 18 + s * 22) % 48;
            const alpha = (1 - rise / 48) * 0.28 * (1 - oxygenLevel / 35);
            ctx.beginPath();
            ctx.arc(
              burnerX + sway1 + Math.sin(time + s * 2) * 8,
              barrelTopY - fH - rise * 0.7,
              5 + rise * 0.18,
              0,
              Math.PI * 2
            );
            ctx.fillStyle = `rgba(15, 23, 42, ${alpha.toFixed(3)})`;
            ctx.fill();
          }
        }

        // 3. Sharp Inner Blue Reduction Cone — ONLY present when O₂ >= 55%, cleanly disappears when O₂ is lowered!
        if (hasDoubleCone && innerConeStrength > 0.02) {
          const cH = innerConeH * (0.98 + Math.sin(time * 8.5) * 0.018);
          const cW = 9.5 + (flameHeight / 100) * 3.0;

          // Deep unburned dark-blue gas interior inside the inner cone
          const darkCoreGrad = ctx.createLinearGradient(burnerX, barrelTopY, burnerX, barrelTopY - cH);
          darkCoreGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.55 * innerConeStrength).toFixed(2)})`);
          darkCoreGrad.addColorStop(0.65, `rgba(29, 78, 216, ${(0.6 * innerConeStrength).toFixed(2)})`);
          darkCoreGrad.addColorStop(1, `rgba(56, 189, 248, ${(0.95 * innerConeStrength).toFixed(2)})`);

          ctx.beginPath();
          ctx.moveTo(burnerX - 8.5, barrelTopY);
          ctx.quadraticCurveTo(
            burnerX - cW * 0.48,
            barrelTopY - cH * 0.54,
            burnerX + sway2 * 0.18,
            barrelTopY - cH
          );
          ctx.quadraticCurveTo(
            burnerX + cW * 0.48,
            barrelTopY - cH * 0.54,
            burnerX + 8.5,
            barrelTopY
          );
          ctx.closePath();
          ctx.fillStyle = darkCoreGrad;
          ctx.fill();

          // Crisp luminous turquoise-blue cone edge (signature Bunsen double cone outline!)
          ctx.strokeStyle = `rgba(56, 189, 248, ${(0.95 * innerConeStrength).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();

          // Bright focal hot point at the very tip of the inner blue cone
          ctx.beginPath();
          ctx.arc(burnerX + sway2 * 0.18, barrelTopY - cH + 1, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(186, 230, 253, ${(0.92 * innerConeStrength).toFixed(2)})`;
          ctx.fill();
        }

        // Switch to 'screen' for glowing emission flames above the nichrome loop
        ctx.globalCompositeOperation = 'screen';

        // 4. Burning Clean Trace Glow (while burning residual HCl/moisture off the wire)
        if (inFlame && isWireBurningClean && wireCleanProgress < 94) {
          const traceIntensity = Math.max(0.05, 1 - wireCleanProgress / 95);
          const traceH = 44 * traceIntensity + 12;
          const traceGrad = ctx.createLinearGradient(
            burnerX,
            wireY + 4,
            burnerX + sway1,
            wireY - traceH
          );
          traceGrad.addColorStop(0, `rgba(255, 213, 79, ${(0.72 * traceIntensity).toFixed(2)})`);
          traceGrad.addColorStop(0.5, `rgba(251, 146, 60, ${(0.46 * traceIntensity).toFixed(2)})`);
          traceGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');

          ctx.beginPath();
          ctx.moveTo(burnerX - 10, wireY + 3);
          ctx.quadraticCurveTo(
            burnerX - 18,
            wireY - traceH * 0.5,
            burnerX + sway1 * 0.9,
            wireY - traceH
          );
          ctx.quadraticCurveTo(burnerX + 18, wireY - traceH * 0.5, burnerX + 10, wireY + 3);
          ctx.closePath();
          ctx.fillStyle = traceGrad;
          ctx.fill();
        }

        // 5. Vivid Atomic Emission Salt Plume
        if (activeSalt) {
          const oxygenClarity = oxygenLevel < 40 ? 0.3 : oxygenLevel < 68 ? 0.65 : 1.0;
          const effStrength = Math.min(1.15, activeSalt.intensity * zoneMult * oxygenClarity);

          let coreRgb = hexToRgb(cobaltGlassOn ? activeSalt.cobaltGlassHex : activeSalt.flameCoreHex);
          let midRgb = hexToRgb(cobaltGlassOn ? activeSalt.cobaltGlassHex : activeSalt.flameMidHex);
          let glowRgb = hexToRgb(cobaltGlassOn ? activeSalt.cobaltGlassHex : activeSalt.flameGlowHex);

          if (isWireContaminated && contaminantSalt && !cobaltGlassOn) {
            const contRgb = hexToRgb(contaminantSalt.flameMidHex);
            const contWeight = contaminantSalt.cation === 'Na⁺' ? 0.62 : 0.42;
            midRgb = mixRgb(midRgb, contRgb, contWeight);
            glowRgb = mixRgb(glowRgb, contRgb, contWeight);
          }

          const plumeH = (60 + fH * 0.68) * (0.45 + zoneMult * 0.62) * flicker;
          const plumeW = (19 + zoneMult * 17) * (0.94 + Math.sin(time * 5.2) * 0.08);

          const plumeGrad = ctx.createLinearGradient(
            burnerX,
            wireY + 6,
            burnerX + sway1 * 1.4,
            wireY - plumeH
          );
          plumeGrad.addColorStop(
            0,
            `rgba(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]}, ${Math.min(0.98, 0.95 * effStrength).toFixed(2)})`
          );
          plumeGrad.addColorStop(
            0.38,
            `rgba(${midRgb[0]}, ${midRgb[1]}, ${midRgb[2]}, ${Math.min(0.96, 0.92 * effStrength).toFixed(2)})`
          );
          plumeGrad.addColorStop(
            0.78,
            `rgba(${glowRgb[0]}, ${glowRgb[1]}, ${glowRgb[2]}, ${(0.54 * effStrength).toFixed(2)})`
          );
          plumeGrad.addColorStop(1, `rgba(${glowRgb[0]}, ${glowRgb[1]}, ${glowRgb[2]}, 0)`);

          ctx.beginPath();
          ctx.moveTo(burnerX - 11, wireY + 5);
          ctx.bezierCurveTo(
            burnerX - plumeW,
            wireY - plumeH * 0.28,
            burnerX - plumeW * 0.65 + sway2 * 1.3,
            wireY - plumeH * 0.72,
            burnerX + sway1 * 1.45,
            wireY - plumeH
          );
          ctx.bezierCurveTo(
            burnerX + plumeW * 0.65 + sway2 * 1.3,
            wireY - plumeH * 0.72,
            burnerX + plumeW,
            wireY - plumeH * 0.28,
            burnerX + 11,
            wireY + 5
          );
          ctx.closePath();
          ctx.fillStyle = plumeGrad;
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(burnerX - 7, wireY + 2);
          ctx.quadraticCurveTo(
            burnerX - plumeW * 0.45 - sway2,
            wireY - plumeH * 0.5,
            burnerX - sway2 * 1.4,
            wireY - plumeH * 0.86
          );
          ctx.quadraticCurveTo(
            burnerX + plumeW * 0.45 - sway2,
            wireY - plumeH * 0.5,
            burnerX + 7,
            wireY + 2
          );
          ctx.closePath();
          ctx.fillStyle = `rgba(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]}, ${(0.45 * effStrength).toFixed(2)})`;
          ctx.fill();

          if (zoneMult >= 0.5) {
            for (let p = 0; p < 7; p++) {
              const prog = (time * 1.4 + p * 0.17) % 1;
              const px = burnerX + Math.sin(time * 3 + p * 2.1) * (10 + prog * 14);
              const py = wireY - prog * plumeH * 0.95;
              const pAlpha = (1 - prog) * 0.85 * effStrength;
              ctx.beginPath();
              ctx.arc(px, py, 1.4 + (1 - prog) * 1.2, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(${coreRgb[0]}, ${coreRgb[1]}, ${coreRgb[2]}, ${pAlpha.toFixed(2)})`;
              ctx.fill();
            }
          }
        }

        ctx.restore();
      }

      // 6. Ballistic Flint Striker Sparks
      if (sparksRef.current.length > 0) {
        const nextSparks: SparkParticle[] = [];
        for (const sp of sparksRef.current) {
          sp.x += sp.vx;
          sp.y += sp.vy;
          sp.vy += 0.16;
          sp.life += 1;
          if (sp.life < sp.maxLife) {
            const alpha = 1 - sp.life / sp.maxLife;
            ctx.beginPath();
            ctx.moveTo(sp.x, sp.y);
            ctx.lineTo(sp.x - sp.vx * 1.6, sp.y - sp.vy * 1.6);
            ctx.strokeStyle = `rgba(255, 237, 150, ${alpha.toFixed(2)})`;
            ctx.lineWidth = sp.size;
            ctx.lineCap = 'round';
            ctx.stroke();
            nextSparks.push(sp);
          }
        }
        sparksRef.current = nextSparks;
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    gasOn,
    hoseAttached,
    isLit,
    flameHeight,
    oxygenLevel,
    hasDoubleCone,
    innerConeStrength,
    wireLocation,
    activeFlameZone,
    loadedSalt,
    contaminantSalt,
    isWireBurningClean,
    wireCleanProgress,
    isWireContaminated,
    cobaltGlassOn,
    outerFlameH,
    innerConeH,
    baseZoneY,
    hottestZoneY,
    outerZoneY,
  ]);

  const getWireTarget = (): { x: number; y: number; angle: number } => {
    switch (wireLocation) {
      case 'di-water':
        return { x: 184, y: 344, angle: -52 };
      case 'hcl-acid':
        return { x: 256, y: 344, angle: -52 };
      case 'salt-dish':
        return { x: 542, y: 358, angle: -24 };
      case 'flame-base':
        return { x: burnerX + 6, y: baseZoneY, angle: -5 };
      case 'flame-hottest':
        return { x: burnerX + 4, y: hottestZoneY, angle: -5 };
      case 'flame-outer':
        return { x: burnerX + 4, y: outerZoneY, angle: -5 };
      case 'rack':
      default:
        return { x: 580, y: 304, angle: 10 };
    }
  };

  const wirePos = getWireTarget();
  const wireInHotFlame =
    isLit &&
    (wireLocation === 'flame-hottest' ||
      wireLocation === 'flame-outer' ||
      wireLocation === 'flame-base');

  // Air collar vent opening width scales cleanly with oxygenLevel (0..100%)
  const ventSlotWidth = 1 + (oxygenLevel / 100) * 12;

  const highlightHose = showHints && currentStepNumber === 1;
  const highlightGas = showHints && currentStepNumber === 2;
  const highlightStrike = showHints && currentStepNumber === 3;
  const highlightCollar = showHints && currentStepNumber === 4 && !burnerMetrics.oxygenOptimal;
  const highlightClean = showHints && currentStepNumber === 5;
  const highlightHottestZone =
    showHints && isLit && burnerMetrics.isReadyForTest && currentStepNumber === 7;

  return (
    <div className="relative w-full h-full min-h-[325px] rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700/90 bg-slate-950 select-none">
      {/* Authentic Chemistry Fume Hood Photograph Backdrop */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-slate-900 via-slate-950 to-black"
        aria-hidden="true"
      >
        <img
          src={benchBgImg}
          alt="Dimmed chemistry laboratory fume hood and matte black epoxy workbench"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-slate-950/75" />
      </div>

      {/* Unified Coordinate Container (760x440) */}
      <div className="relative w-full h-full flex items-center justify-center">
        <div className="relative w-full h-full max-w-[760px] aspect-[760/440]">
          {/* Layer 1: Bench Apparatus & Interactive Controls SVG */}
          <svg
            viewBox="0 0 760 440"
            className="absolute inset-0 w-full h-full"
            role="img"
            aria-label="Interactive Bunsen burner flame test bench"
          >
            <defs>
              <linearGradient id="benchSurface" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1E293B" stopOpacity="0.92" />
                <stop offset="100%" stopColor="#090D16" stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id="brassMetal" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#926C2C" />
                <stop offset="40%" stopColor="#E5C169" />
                <stop offset="75%" stopColor="#B8893A" />
                <stop offset="100%" stopColor="#6D4D1A" />
              </linearGradient>
              <linearGradient id="steelBarrel" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="35%" stopColor="#CBD5E1" />
                <stop offset="68%" stopColor="#94A3B8" />
                <stop offset="100%" stopColor="#334155" />
              </linearGradient>
              <linearGradient id="castIronBase" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#475569" />
                <stop offset="100%" stopColor="#1E293B" />
              </linearGradient>
              <linearGradient id="glassBeaker" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.32" />
                <stop offset="20%" stopColor="#FFFFFF" stopOpacity="0.14" />
                <stop offset="85%" stopColor="#CBD5E1" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#F8FAFC" stopOpacity="0.34" />
              </linearGradient>
            </defs>

            {/* Matte Black Epoxy Lab Workbench Surface */}
            <polygon
              points="0,350 760,350 760,440 0,440"
              fill="url(#benchSurface)"
              stroke="#334155"
              strokeWidth="1.2"
            />
            <line x1="0" y1="350" x2="760" y2="350" stroke="#475569" strokeWidth="1.5" opacity="0.6" />

            {/* ================= 1. BENCH GAS VALVE TURRET (LEFT) ================= */}
            <g
              onClick={onToggleGas}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={gasOn ? 'Turn gas valve off' : 'Turn gas valve on'}
            >
              <rect x="44" y="330" width="54" height="24" rx="4" fill="#334155" stroke="#64748B" strokeWidth="1.2" />
              <rect x="61" y="286" width="20" height="46" rx="2" fill="url(#brassMetal)" stroke="#713F12" strokeWidth="1" />
              <path
                d="M 80 302 L 106 302 L 112 307 L 106 312 L 80 312 Z"
                fill="url(#brassMetal)"
                stroke="#713F12"
                strokeWidth="1"
              />
              <g
                style={{
                  transformOrigin: '71px 286px',
                  transform: gasOn ? 'rotate(90deg)' : 'rotate(0deg)',
                  transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
                }}
              >
                <rect x="66" y="256" width="10" height="34" rx="3" fill={gasOn ? '#10B981' : '#EF4444'} stroke="#0F172A" strokeWidth="1.2" />
                <circle cx="71" cy="286" r="6" fill="#E5C169" stroke="#713F12" strokeWidth="1" />
              </g>
              <text
                x="71"
                y="372"
                textAnchor="middle"
                fontSize="11.5"
                fontWeight="700"
                fill={highlightGas ? '#38BDF8' : '#E2E8F0'}
              >
                GAS VALVE
              </text>
              <text
                x="71"
                y="386"
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fontFamily="ui-monospace, monospace"
                fill={gasOn ? '#34D399' : '#F87171'}
              >
                {gasOn ? 'OPEN (ON)' : 'CLOSED (OFF)'}
              </text>
              {highlightGas && (
                <g>
                  <rect
                    x="36"
                    y="248"
                    width="82"
                    height="110"
                    rx="8"
                    fill="rgba(56, 189, 248, 0.08)"
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeDasharray="5 4"
                  />
                  <rect x="18" y="220" width="118" height="22" rx="5" fill="#0284C7" />
                  <text x="77" y="235" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">
                    2. Click to Open Gas
                  </text>
                </g>
              )}
            </g>

            {/* ================= 2. RUBBER GAS HOSE ================= */}
            <g
              onClick={onAttachHose}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label={hoseAttached ? 'Gas hose attached to valve and burner' : 'Attach rubber gas hose to valve and Bunsen burner'}
            >
              {hoseAttached ? (
                <>
                  <path
                    d="M 108 307 C 138 307, 130 398, 224 398 C 304 398, 306 346, 351 346"
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="11"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 108 307 C 138 307, 130 398, 224 398 C 304 398, 306 346, 351 346"
                    fill="none"
                    stroke="#B45309"
                    strokeWidth="7.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M 108 307 C 138 307, 130 398, 224 398 C 304 398, 306 346, 351 346"
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="2"
                    strokeLinecap="round"
                    opacity="0.55"
                  />
                  <rect x="104" y="302" width="7" height="10" rx="1.5" fill="#CBD5E1" stroke="#334155" strokeWidth="0.8" />
                  <rect x="346" y="341" width="7" height="10" rx="1.5" fill="#CBD5E1" stroke="#334155" strokeWidth="0.8" />
                </>
              ) : (
                <>
                  <g transform="translate(115, 390)">
                    <ellipse cx="32" cy="10" rx="34" ry="11" fill="none" stroke="#B45309" strokeWidth="7" />
                    <ellipse cx="32" cy="10" rx="25" ry="7.5" fill="none" stroke="#92400E" strokeWidth="6" />
                    <ellipse cx="32" cy="10" rx="34" ry="11" fill="none" stroke="#F59E0B" strokeWidth="1.5" opacity="0.5" />
                  </g>
                  <path
                    d="M 114 307 Q 230 385 344 346"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeDasharray="6 5"
                    opacity="0.9"
                  />
                  {highlightHose && (
                    <g>
                      <rect
                        x="104"
                        y="372"
                        width="88"
                        height="44"
                        rx="8"
                        fill="rgba(56, 189, 248, 0.1)"
                        stroke="#38BDF8"
                        strokeWidth="2"
                        strokeDasharray="4 3"
                      />
                      <rect x="88" y="416" width="124" height="20" rx="5" fill="#0284C7" />
                      <text x="150" y="430" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">
                        1. Click Hose to Attach
                      </text>
                    </g>
                  )}
                </>
              )}
            </g>

            {/* ================= 3. CLEANING STATION: DI WATER & 6M HCl BEAKERS ================= */}
            <g
              onClick={onDipDIWater}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Rinse nichrome wire loop in DI Water beaker"
            >
              <path
                d="M 159 326 L 209 326 L 208 358 Q 208 362 203 362 L 165 362 Q 160 362 160 358 Z"
                fill="#38BDF8"
                fillOpacity="0.34"
              />
              <ellipse cx="184" cy="326" rx="25" ry="4" fill="#7DD3FC" fillOpacity="0.45" />
              <path
                d="M 155 304 L 158 358 Q 158 364 165 364 L 203 364 Q 210 364 210 358 L 213 304"
                fill="url(#glassBeaker)"
                stroke={highlightClean ? '#38BDF8' : '#CBD5E1'}
                strokeWidth={highlightClean ? 2.2 : 1.6}
              />
              <ellipse cx="184" cy="304" rx="29" ry="4.5" fill="none" stroke="#E2E8F0" strokeWidth="1.5" />
              <line x1="164" y1="322" x2="173" y2="322" stroke="#E2E8F0" strokeWidth="1" opacity="0.65" />
              <line x1="164" y1="336" x2="171" y2="336" stroke="#E2E8F0" strokeWidth="1" opacity="0.65" />
              <line x1="164" y1="350" x2="173" y2="350" stroke="#E2E8F0" strokeWidth="1" opacity="0.65" />
              <rect x="163" y="330" width="42" height="17" rx="2" fill="#0F172A" fillOpacity="0.82" stroke="#38BDF8" strokeWidth="0.8" />
              <text x="184" y="342" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#E0F2FE">
                DI H₂O
              </text>
              <text x="184" y="378" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#CBD5E1">
                1. Rinse
              </text>
            </g>

            <g
              onClick={onDipHCl}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Dip nichrome wire loop in 6 Molar HCl acid beaker"
            >
              <path
                d="M 231 326 L 281 326 L 280 358 Q 280 362 275 362 L 237 362 Q 232 362 232 358 Z"
                fill="#FDE68A"
                fillOpacity="0.26"
              />
              <ellipse cx="256" cy="326" rx="25" ry="4" fill="#FEF08A" fillOpacity="0.38" />
              <path
                d="M 227 304 L 230 358 Q 230 364 237 364 L 275 364 Q 282 364 282 358 L 285 304"
                fill="url(#glassBeaker)"
                stroke={highlightClean ? '#FBBF24' : '#CBD5E1'}
                strokeWidth={highlightClean ? 2.2 : 1.6}
              />
              <ellipse cx="256" cy="304" rx="29" ry="4.5" fill="none" stroke="#E2E8F0" strokeWidth="1.5" />
              <rect x="234" y="330" width="44" height="17" rx="2" fill="#451A03" fillOpacity="0.92" stroke="#F59E0B" strokeWidth="0.9" />
              <text x="256" y="342" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#FDE68A">
                6M HCl
              </text>
              <text x="256" y="378" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#FCD34D">
                2. Acid Dip
              </text>
            </g>

            {highlightClean && (
              <g>
                <rect x="148" y="272" width="144" height="22" rx="5" fill="#0284C7" />
                <text x="220" y="287" textAnchor="middle" fontSize="10.5" fontWeight="800" fill="#FFFFFF">
                  5. Clean: DI → HCl → Burn
                </text>
              </g>
            )}

            {/* ================= 4. AUTHENTIC BUNSEN BURNER (CENTER) ================= */}
            <g>
              {/* Cast Iron Heavy Base */}
              <path
                d="M 332 366 L 348 352 L 412 352 L 428 366 Z"
                fill="url(#castIronBase)"
                stroke="#64748B"
                strokeWidth="1.2"
              />
              <rect x="330" y="365" width="100" height="8" rx="3" fill="#1E293B" stroke="#475569" strokeWidth="1" />

              {/* Side Brass Gas Inlet Barb */}
              <path
                d="M 350 342 L 369 342 L 369 351 L 350 351 L 346 346.5 Z"
                fill="url(#brassMetal)"
                stroke="#713F12"
                strokeWidth="1"
              />

              {/* Bottom Brass Needle Valve Knob */}
              <rect x="369" y="348" width="22" height="9" rx="2" fill="url(#brassMetal)" stroke="#713F12" strokeWidth="0.9" />

              {/* CLICKABLE Slotted Rotating Air Collar (Oxygen Control) */}
              <g
                onClick={onCycleAirCollar}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label="Rotate Bunsen burner air collar to adjust oxygen intake"
              >
                <rect x="366" y="314" width="28" height="34" rx="2" fill="#64748B" stroke="#334155" strokeWidth="1.2" />
                <rect
                  x="364"
                  y="318"
                  width="32"
                  height="24"
                  rx="2"
                  fill="url(#brassMetal)"
                  stroke={highlightCollar ? '#38BDF8' : '#713F12'}
                  strokeWidth={highlightCollar ? 2.2 : 1}
                />
                {/* Dynamic Air Intake Vent Opening */}
                <rect
                  x={380 - ventSlotWidth / 2}
                  y="323"
                  width={ventSlotWidth}
                  height="14"
                  rx="2"
                  fill="#090D16"
                  stroke="#1E293B"
                  strokeWidth="0.8"
                />
                {highlightCollar && (
                  <g>
                    <line x1="398" y1="330" x2="432" y2="330" stroke="#38BDF8" strokeWidth="1.8" />
                    <rect x="432" y="317" width="144" height="26" rx="5" fill="#0284C7" />
                    <text x="504" y="334" textAnchor="middle" fontSize="11" fontWeight="800" fill="#FFFFFF">
                      4. Click Collar / Open O₂
                    </text>
                  </g>
                )}
              </g>

              {/* Cylindrical Steel Burner Barrel */}
              <rect
                x="370"
                y={barrelTopY}
                width="20"
                height={318 - barrelTopY}
                fill="url(#steelBarrel)"
                stroke="#334155"
                strokeWidth="1.1"
              />
              <ellipse cx={burnerX} cy={barrelTopY} rx="10.5" ry="3" fill="#94A3B8" stroke="#475569" strokeWidth="1" />

              {/* Burner Base Caption */}
              <text x={burnerX} y="389" textAnchor="middle" fontSize="11" fontWeight="700" fill="#E2E8F0">
                BUNSEN BURNER
              </text>
              <text
                x={burnerX}
                y="403"
                textAnchor="middle"
                fontSize="10.5"
                fontFamily="ui-monospace, monospace"
                fill={burnerMetrics.isReadyForTest ? '#34D399' : '#CBD5E1'}
              >
                O₂ Collar: {oxygenLevel}% · Height: {flameHeight}%
              </text>
            </g>

            {/* ================= 5. FLINT STRIKER (CLICK TO STRIKE TOP OF BURNER) ================= */}
            <g
              onClick={onStrikeBurner}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Strike flint striker at the top of the Bunsen burner"
            >
              {highlightStrike && (
                <g>
                  <circle
                    cx={burnerX}
                    cy={barrelTopY - 14}
                    r="23"
                    fill="rgba(250, 204, 21, 0.16)"
                    stroke="#FACC15"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                  <rect x={burnerX - 96} y={barrelTopY - 64} width="192" height="22" rx="5" fill="#EAB308" />
                  <text
                    x={burnerX}
                    y={barrelTopY - 49}
                    textAnchor="middle"
                    fontSize="11.5"
                    fontWeight="800"
                    fill="#0F172A"
                  >
                    3. Click Top of Burner to Strike!
                  </text>
                </g>
              )}

              <g
                style={{
                  transform:
                    hoseAttached && gasOn && !isLit
                      ? `translate(${burnerX + 34}px, ${barrelTopY - 16}px) rotate(-18deg)`
                      : 'translate(638px, 344px) rotate(6deg)',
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
                <text x="668" y="374" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#94A3B8">
                  Flint Striker
                </text>
              )}
            </g>

            {/* ================= 6. ACTIVE SALT DISH ON RIGHT BENCH ================= */}
            <g>
              <path
                d="M 500 356 Q 542 372 584 356"
                fill="rgba(226, 232, 240, 0.16)"
                stroke="#94A3B8"
                strokeWidth="1.6"
              />
              <ellipse cx="542" cy="356" rx="42" ry="6" fill="rgba(148, 163, 184, 0.2)" stroke="#CBD5E1" strokeWidth="1.2" />
              {loadedSalt ? (
                <path
                  d="M 516 357 Q 542 338 568 357 Z"
                  fill={loadedSalt.crystalColor}
                  stroke={loadedSalt.crystalRimColor}
                  strokeWidth="1.2"
                />
              ) : (
                <path d="M 522 357 Q 542 347 562 357 Z" fill="#CBD5E1" fillOpacity="0.3" />
              )}
              <text x="542" y="382" textAnchor="middle" fontSize="11" fontWeight="700" fill="#E2E8F0">
                {loadedSalt ? loadedSalt.displayFormula : 'Salt Watch Glass'}
              </text>
              <text x="542" y="396" textAnchor="middle" fontSize="10" fill="#94A3B8">
                {loadedSalt ? 'Loaded on Wire' : 'Select Salt Below'}
              </text>
            </g>

            {/* ================= 7. CLICKABLE FLAME ZONE TARGETS (ONLY SHOW CONE TIP WHEN BLUE CONE EXISTS!) ================= */}
            {isLit && (
              <g>
                {hasDoubleCone ? (
                  <>
                    {/* Upper Outer Flame Zone */}
                    <g
                      onClick={() => onPlaceWireInZone('outer-tip')}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label="Place nichrome wire in upper outer flame"
                    >
                      <line
                        x1={burnerX - 24}
                        y1={outerZoneY}
                        x2={burnerX - 58}
                        y2={outerZoneY}
                        stroke={activeFlameZone === 'outer-tip' ? '#38BDF8' : '#64748B'}
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={burnerX - 64}
                        y={outerZoneY + 4}
                        textAnchor="end"
                        fontSize="10.5"
                        fontWeight="600"
                        fill={activeFlameZone === 'outer-tip' ? '#7DD3FC' : '#CBD5E1'}
                      >
                        Upper Flame (~{Math.round(burnerMetrics.peakTempC * 0.64)}°C)
                      </text>
                    </g>

                    {/* HOTTEST ZONE: Tip of Inner Blue Cone */}
                    <g
                      onClick={() => onPlaceWireInZone('inner-cone-tip')}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label="Place nichrome wire at the tip of the inner blue cone (hottest zone)"
                    >
                      <line
                        x1={burnerX - 18}
                        y1={hottestZoneY}
                        x2={burnerX - 58}
                        y2={hottestZoneY}
                        stroke={
                          activeFlameZone === 'inner-cone-tip' || highlightHottestZone
                            ? '#34D399'
                            : '#94A3B8'
                        }
                        strokeWidth="1.8"
                      />
                      <circle
                        cx={burnerX}
                        cy={hottestZoneY}
                        r="11"
                        fill="none"
                        stroke={highlightHottestZone ? '#34D399' : '#38BDF8'}
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                        opacity={activeFlameZone === 'inner-cone-tip' ? 0.95 : 0.72}
                      />
                      <text
                        x={burnerX - 64}
                        y={hottestZoneY + 4}
                        textAnchor="end"
                        fontSize="11.5"
                        fontWeight="800"
                        fill={
                          activeFlameZone === 'inner-cone-tip' || highlightHottestZone
                            ? '#34D399'
                            : '#E2E8F0'
                        }
                      >
                        Inner Blue Cone Tip (~{burnerMetrics.peakTempC}°C)
                      </text>
                    </g>

                    {/* Cool Base Zone */}
                    <g
                      onClick={() => onPlaceWireInZone('base')}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      aria-label="Place nichrome wire in cool base of flame"
                    >
                      <line
                        x1={burnerX - 16}
                        y1={baseZoneY}
                        x2={burnerX - 58}
                        y2={baseZoneY}
                        stroke={activeFlameZone === 'base' ? '#FBBF24' : '#64748B'}
                        strokeWidth="1.2"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={burnerX - 64}
                        y={baseZoneY + 4}
                        textAnchor="end"
                        fontSize="10.5"
                        fontWeight="600"
                        fill={activeFlameZone === 'base' ? '#FDE047' : '#94A3B8'}
                      >
                        Cool Base (~{Math.round(burnerMetrics.peakTempC * 0.28)}°C)
                      </text>
                    </g>
                  </>
                ) : (
                  /* No inner blue cone yet — explicitly show why */
                  <g>
                    <line
                      x1={burnerX - 24}
                      y1={barrelTopY - outerFlameH * 0.45}
                      x2={burnerX - 58}
                      y2={barrelTopY - outerFlameH * 0.45}
                      stroke="#FBBF24"
                      strokeWidth="1.4"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={burnerX - 64}
                      y={barrelTopY - outerFlameH * 0.45 + 4}
                      textAnchor="end"
                      fontSize="11"
                      fontWeight="700"
                      fill="#FDE047"
                    >
                      {oxygenLevel < 35
                        ? 'Yellow Safety Flame (No Inner Cone)'
                        : 'Mixed Flame — Open O₂ ≥ 68%'}
                    </text>
                  </g>
                )}
              </g>
            )}
          </svg>

          {/* Layer 2: Real-Time Volumetric Flame & Emission Plume Canvas */}
          <canvas
            ref={canvasRef}
            width={760}
            height={440}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {/* Layer 3: Animated Nichrome Wire Loop + Optional Cobalt Blue Glass Overlay */}
          <svg
            viewBox="0 0 760 440"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <g
              style={{
                transform: `translate(${wirePos.x}px, ${wirePos.y}px) rotate(${wirePos.angle}deg)`,
                transition: 'transform 340ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <line
                x1="0"
                y1="0"
                x2="78"
                y2="0"
                stroke={wireInHotFlame ? '#FDBA74' : '#CBD5E1'}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <circle
                cx="-4"
                cy="0"
                r="5.5"
                fill="none"
                stroke={wireInHotFlame ? '#FEF08A' : '#E2E8F0'}
                strokeWidth="2.2"
              />
              {loadedSalt && (
                <circle
                  cx="-4"
                  cy="0"
                  r="3.2"
                  fill={wireInHotFlame ? loadedSalt.flameCoreHex : loadedSalt.crystalColor}
                  opacity="0.92"
                />
              )}
              {(wireLocation === 'di-water' || wireLocation === 'hcl-acid') && (
                <circle
                  cx="-4"
                  cy="3"
                  r="3.5"
                  fill={wireLocation === 'di-water' ? '#7DD3FC' : '#FDE68A'}
                  opacity="0.85"
                />
              )}
              <rect x="74" y="-3.5" width="12" height="7" rx="1.5" fill="#94A3B8" stroke="#334155" strokeWidth="0.8" />
              <rect x="85" y="-5" width="84" height="10" rx="4" fill="#78350F" stroke="#451A03" strokeWidth="1" />
              <line x1="92" y1="-2" x2="160" y2="-2" stroke="#B45309" strokeWidth="1.5" opacity="0.6" />
            </g>

            {cobaltGlassOn && (
              <g>
                <rect
                  x={burnerX - 78}
                  y={barrelTopY - 178}
                  width="156"
                  height="172"
                  rx="6"
                  fill="#1D4ED8"
                  fillOpacity="0.48"
                  stroke="#93C5FD"
                  strokeWidth="2.5"
                />
                <rect
                  x={burnerX - 74}
                  y={barrelTopY - 174}
                  width="148"
                  height="164"
                  rx="4"
                  fill="none"
                  stroke="#DBEAFE"
                  strokeWidth="0.8"
                  opacity="0.5"
                />
                <text
                  x={burnerX}
                  y={barrelTopY - 160}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill="#DBEAFE"
                >
                  COBALT BLUE GLASS FILTER
                </text>
              </g>
            )}
          </svg>
        </div>
      </div>

      {/* Top-Left Live Apparatus Readout */}
      <div className="absolute top-2.5 left-3 right-3 flex items-start justify-between gap-2 pointer-events-none">
        <div className="bg-slate-950/85 backdrop-blur-xs border border-slate-700/80 rounded-lg px-3 py-1.5 text-xs">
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
            Peak Temp: <strong className="text-sky-300">{burnerMetrics.peakTempC}°C</strong>
            {' · '}Height: <strong className="text-slate-100">{burnerMetrics.heightCm} cm</strong>
            {' · '}Double Cone:{' '}
            <strong className={hasDoubleCone ? 'text-sky-300' : 'text-amber-300'}>
              {hasDoubleCone ? 'Visible' : 'None'}
            </strong>
            {isWireBurningClean && wireCleanProgress < 100 && (
              <>
                {' · '}
                <strong className="text-amber-300">
                  Burning Clean ({wireCleanProgress}%)
                </strong>
              </>
            )}
          </div>
        </div>

        {wireLocation !== 'rack' && (
          <button
            type="button"
            onClick={onRestWire}
            className="pointer-events-auto px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-600 text-xs font-semibold text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            Set Wire Down
          </button>
        )}
      </div>
    </div>
  );
};
