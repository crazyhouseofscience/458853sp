import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Droplets,
  Eye,
  Flame,
  FlaskConical,
  HelpCircle,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import sodiumRefImg from '../assets/images/flame_ref_sodium_1797441071534.jpg';
import copperRefImg from '../assets/images/flame_ref_copper_1797441071972.jpg';
import crimsonRefImg from '../assets/images/flame_ref_crimson_1797441072196.jpg';
import { ELEMENT_BY_NUMBER } from '../data/elements';
import {
  evaluateBurnerState,
  FLAME_TEST_SALTS,
  FlameSaltSample,
  FlameZone,
  getZoneColorMultiplier,
  getZoneTemperature,
  UNKNOWN_IDENTIFICATION_CHOICES,
  WireLocation,
} from '../data/flameTestSalts';
import { ChemicalElement } from '../types/chemistry';
import { FlameBenchStage } from './FlameBenchStage';

interface FlameTestModuleProps {
  isDark: boolean;
  onOpenSpectraForElement?: (el: ChemicalElement) => void;
}

type RightTab = 'guide' | 'log' | 'unknowns';

interface ObservationEntry {
  sampleId: string;
  sampleLabel: string;
  observedColor: string;
  colorHex: string;
  wavelengthNm: string;
  zoneLabel: string;
  wasClean: boolean;
  contaminatedBy?: string;
}

const REFERENCE_PHOTOS = [
  {
    src: sodiumRefImg,
    title: 'Sodium (Na⁺) — 589 nm',
    caption: 'Intense golden yellow-orange D-doublet at inner blue cone tip',
    fallbackGrad: 'from-amber-900 to-yellow-700',
  },
  {
    src: copperRefImg,
    title: 'Copper (Cu⁺/Cu²⁺) — 510–550 nm',
    caption: 'Vivid emerald green & turquoise-blue with ionized halide sparks',
    fallbackGrad: 'from-emerald-900 to-teal-700',
  },
  {
    src: crimsonRefImg,
    title: 'Lithium (Li⁺) — 670.8 nm',
    caption: 'Brilliant carmine crimson-red emission from glowing nichrome loop',
    fallbackGrad: 'from-rose-900 to-red-700',
  },
];

function playFlintSparkSound(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const duration = 0.14;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 2.2);
      data[i] = (Math.random() * 2 - 1) * env * 0.28;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.value = 0.35;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    noise.onended = () => {
      ctx.close().catch(() => {});
    };
  } catch {
    // Ignore audio context restrictions gracefully
  }
}

export const FlameTestModule: React.FC<FlameTestModuleProps> = ({
  isDark,
  onOpenSpectraForElement,
}) => {
  // 1. Bunsen Burner Setup State
  const [hoseAttached, setHoseAttached] = useState<boolean>(false);
  const [gasOn, setGasOn] = useState<boolean>(false);
  const [isLit, setIsLit] = useState<boolean>(false);
  const [flameHeight, setFlameHeight] = useState<number>(30); // Needs 40–88%
  const [oxygenLevel, setOxygenLevel] = useState<number>(10); // Starts closed (Yellow Safety) -> needs 68–100%
  const [strikerSparkCount, setStrikerSparkCount] = useState<number>(0);

  // 2. Nichrome Wire Loop Cleaning & Sample Testing State
  const [wireLocation, setWireLocation] = useState<WireLocation>('rack');
  const [rinsedDI, setRinsedDI] = useState<boolean>(false);
  const [dippedHCl, setDippedHCl] = useState<boolean>(false);
  const [wireCleanReady, setWireCleanReady] = useState<boolean>(false);
  const [isWireBurningClean, setIsWireBurningClean] = useState<boolean>(false);
  const [wireCleanProgress, setWireCleanProgress] = useState<number>(0);

  const [loadedSalt, setLoadedSalt] = useState<FlameSaltSample | null>(null);
  const [lastTestedSalt, setLastTestedSalt] = useState<FlameSaltSample | null>(null);
  const [contaminantSalt, setContaminantSalt] = useState<FlameSaltSample | null>(null);
  const [wireNeedsCleaning, setWireNeedsCleaning] = useState<boolean>(false);

  // 3. UI, Guided Hints & Assessment State
  const [showHints, setShowHints] = useState<boolean>(true);
  const [cobaltGlassOn, setCobaltGlassOn] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [rightTab, setRightTab] = useState<RightTab>('guide');
  const [safetyAlert, setSafetyAlert] = useState<string | null>(null);

  const [observations, setObservations] = useState<ObservationEntry[]>([]);
  const [guessA, setGuessA] = useState<string>('');
  const [guessB, setGuessB] = useState<string>('');
  const [unknownCheckResult, setUnknownCheckResult] = useState<{
    checked: boolean;
    aCorrect: boolean;
    bCorrect: boolean;
  } | null>(null);

  const cleanTimerRef = useRef<number | null>(null);

  const burnerMetrics = useMemo(
    () => evaluateBurnerState(isLit, flameHeight, oxygenLevel),
    [isLit, flameHeight, oxygenLevel]
  );

  const activeFlameZone: FlameZone = useMemo(() => {
    if (wireLocation === 'flame-base') return 'base';
    if (wireLocation === 'flame-hottest') return 'inner-cone-tip';
    if (wireLocation === 'flame-outer') return 'outer-tip';
    return 'none';
  }, [wireLocation]);

  useEffect(() => {
    if (!isLit && cleanTimerRef.current !== null) {
      window.clearInterval(cleanTimerRef.current);
      cleanTimerRef.current = null;
      setIsWireBurningClean(false);
    }
  }, [isLit]);

  useEffect(() => {
    return () => {
      if (cleanTimerRef.current !== null) {
        window.clearInterval(cleanTimerRef.current);
      }
    };
  }, []);

  // Automatically record observation whenever a loaded salt is placed into a clear blue flame
  useEffect(() => {
    if (!isLit || !loadedSalt || activeFlameZone === 'none') return;
    if (!burnerMetrics.oxygenOptimal) return;

    const zoneLabel =
      activeFlameZone === 'inner-cone-tip'
        ? 'Hottest Cone Tip'
        : activeFlameZone === 'outer-tip'
          ? 'Upper Flame'
          : 'Cool Base';

    const wasClean = contaminantSalt === null;
    const observedColor = wasClean
      ? loadedSalt.flameColorName
      : `${loadedSalt.flameColorName} (masked by ${contaminantSalt.cation})`;

    setObservations((prev) => {
      const nextEntry: ObservationEntry = {
        sampleId: loadedSalt.id,
        sampleLabel: loadedSalt.displayFormula,
        observedColor,
        colorHex: loadedSalt.flameMidHex,
        wavelengthNm: loadedSalt.dominantWavelengthNm,
        zoneLabel,
        wasClean,
        contaminatedBy: contaminantSalt?.displayFormula,
      };
      const existingIdx = prev.findIndex((item) => item.sampleId === loadedSalt.id);
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = nextEntry;
        return copy;
      }
      return [...prev, nextEntry];
    });
  }, [isLit, loadedSalt, activeFlameZone, burnerMetrics.oxygenOptimal, contaminantSalt]);

  // Compute current guided step (1..7) dynamically from real bench state
  const currentStepNumber = useMemo(() => {
    if (!hoseAttached) return 1;
    if (!gasOn) return 2;
    if (!isLit) return 3;
    if (!burnerMetrics.isReadyForTest) return 4;
    if (!wireCleanReady && !loadedSalt) return 5;
    if (!loadedSalt) return 6;
    if (activeFlameZone !== 'inner-cone-tip') return 7;
    return 8; // Observing peak flame color!
  }, [hoseAttached, gasOn, isLit, burnerMetrics.isReadyForTest, wireCleanReady, loadedSalt, activeFlameZone]);

  // Dynamic, crystal-clear student setup hint for every single stage
  const activeHint = useMemo(() => {
    switch (currentStepNumber) {
      case 1:
        return {
          title: 'Step 1 of 7 · Attach the Gas Hose',
          action:
            'Click the coiled rubber hose on the left side of the bench (or press "1. Attach Hose" below) to connect the wall gas valve to the Bunsen burner inlet.',
          why: 'Always check and secure tubing connections before turning on natural gas.',
        };
      case 2:
        return {
          title: 'Step 2 of 7 · Turn On the Gas Valve',
          action:
            'Click the red brass Gas Valve handle on the left (or press "2. Turn Gas ON") so the handle aligns parallel with the gas nozzle.',
          why: 'Perpendicular = OFF; parallel with the nozzle = ON.',
        };
      case 3:
        return {
          title: 'Step 3 of 7 · Light at the Top of the Burner',
          action:
            'Click the glowing strike circle right above the top rim of the burner barrel (or press "3. Strike Top") to spark the flint striker and ignite the gas.',
          why: 'Holding the striker slightly off-center at the barrel rim lets oxygen mix with gas for clean ignition.',
        };
      case 4:
        return {
          title: 'Step 4 of 7 · Tune Flame Height & Open Oxygen for Clear Blue Flame',
          action: !burnerMetrics.oxygenOptimal && !burnerMetrics.heightOptimal
            ? 'Adjust BOTH sliders below: set Flame Height to 40–88% (click "Ideal" or drag) AND open the Oxygen (O₂) Collar to 68–100% (click "Open Blue" or click the brass collar on the burner).'
            : !burnerMetrics.oxygenOptimal
              ? 'Open the Oxygen (O₂) Air Collar to 68–100% (click "Open Blue" below or click the brass collar on the burner) until the yellow safety flame turns clear royal blue with a sharp inner blue cone.'
              : 'Your flame is clear blue! Now adjust Flame Height into the 40–88% target zone (~6–10 cm) for a steady test cone.',
          why: 'Closing the air collar gives a cool, sooty yellow flame (no inner cone). Opening it adds O₂ for complete combustion and a ~1500°C inner blue cone.',
        };
      case 5:
        return {
          title: 'Step 5 of 7 · Clean the Nichrome Wire Loop',
          action: isWireBurningClean
            ? 'Hold steady in the flame until the wire finishes burning off moisture and trace residue…'
            : dippedHCl
              ? 'Now click "3. Burn Clean" (or click the Inner Blue Cone Tip) to dry the wire and vaporize trace ions.'
              : rinsedDI
                ? 'Next, click the "6M HCl" beaker (or "2. 6M HCl") to convert trace metal salts into volatile chlorides.'
                : wireNeedsCleaning
                  ? 'Before testing a different salt, re-clean the loop: 1. DI Water → 2. 6M HCl → 3. Burn Clean.'
                  : 'Click "1. DI Water" → "2. 6M HCl" → "3. Burn Clean" (or click the beakers on the bench) to prepare a spotless wire loop.',
          why: 'Even microscopic traces of Sodium (Na⁺) will mask fainter flame colors like Potassium lilac.',
        };
      case 6:
        return {
          title: 'Step 6 of 7 · Dip Clean Wire Into a Salt Sample',
          action:
            'Click any salt watch glass in the bottom tray (try known chlorides like LiCl, NaCl, CuCl₂ first, then test Unknown A and Unknown B).',
          why: 'Crystals cling to the clean nichrome loop so you can vaporize the metal cations in the flame.',
        };
      case 7:
        return {
          title: 'Step 7 of 7 · Place Wire in the Hottest Part of the Flame',
          action:
            'Click the "Inner Blue Cone Tip (~1500°C)" target on the flame (or click "Hottest Cone" below) for maximum color intensity.',
          why: 'The very tip of the inner blue cone is the hottest region (~1500°C), exciting the most electrons for peak photon emission.',
        };
      default:
        return {
          title: 'Observe Color, Record & Repeat for Next Sample',
          action: loadedSalt
            ? `Observing ${loadedSalt.displayFormula} (${loadedSalt.flameColorName}, ${loadedSalt.dominantWavelengthNm})! Check your Data Log, then clean the wire (DI H₂O → 6M HCl → Burn Clean) before testing another salt or Unknowns A & B.`
            : 'Clean the wire loop and test additional salts, then open the "Unknowns A & B" tab to identify Unknown A and Unknown B.',
          why: 'Repeating with a freshly cleaned loop lets you compare every cation without cross-contamination.',
        };
    }
  }, [
    currentStepNumber,
    burnerMetrics.oxygenOptimal,
    burnerMetrics.heightOptimal,
    isWireBurningClean,
    dippedHCl,
    rinsedDI,
    wireNeedsCleaning,
    loadedSalt,
  ]);

  // ================= APPARATUS ACTION HANDLERS =================

  const handleAttachHose = () => {
    setSafetyAlert(null);
    if (!hoseAttached) {
      setHoseAttached(true);
    }
  };

  const handleToggleGas = () => {
    if (!hoseAttached) {
      setSafetyAlert(
        'Lab Safety: Attach the rubber gas hose to both the bench valve and Bunsen burner before turning on the gas!'
      );
      return;
    }
    setSafetyAlert(null);
    if (gasOn) {
      setGasOn(false);
      setIsLit(false);
      setIsWireBurningClean(false);
    } else {
      setGasOn(true);
    }
  };

  const handleStrikeBurner = () => {
    setStrikerSparkCount((c) => c + 1);
    playFlintSparkSound(soundEnabled);

    if (!hoseAttached) {
      setSafetyAlert('Flint sparked, but the rubber gas hose is not attached yet (Step 1).');
      return;
    }
    if (!gasOn) {
      setSafetyAlert('Sparks fired at the top of the barrel, but the gas valve is still CLOSED (Step 2).');
      return;
    }
    setSafetyAlert(null);
    if (!isLit) {
      setIsLit(true);
    }
  };

  const handleFlameHeightChange = (val: number) => {
    setSafetyAlert(null);
    setFlameHeight(Math.max(15, Math.min(100, val)));
  };

  const handleOxygenChange = (val: number) => {
    setSafetyAlert(null);
    setOxygenLevel(Math.max(0, Math.min(100, val)));
  };

  // Clicking the physical air collar on the SVG burner steps cleanly through Closed -> Half -> Clear Blue!
  const handleCycleAirCollar = () => {
    setSafetyAlert(null);
    if (oxygenLevel < 35) {
      setOxygenLevel(50);
    } else if (oxygenLevel < 68) {
      setOxygenLevel(85);
    } else {
      setOxygenLevel(10);
    }
  };

  const handleDipDIWater = () => {
    setSafetyAlert(null);
    if (cleanTimerRef.current !== null) {
      window.clearInterval(cleanTimerRef.current);
      cleanTimerRef.current = null;
    }
    setIsWireBurningClean(false);
    setWireLocation('di-water');
    setLoadedSalt(null);
    setRinsedDI(true);
    setDippedHCl(false);
    setWireCleanReady(false);
    setWireCleanProgress(0);
  };

  const handleDipHCl = () => {
    setSafetyAlert(null);
    if (cleanTimerRef.current !== null) {
      window.clearInterval(cleanTimerRef.current);
      cleanTimerRef.current = null;
    }
    setIsWireBurningClean(false);
    setWireLocation('hcl-acid');
    setLoadedSalt(null);
    setDippedHCl(true);
    setWireCleanReady(false);
    setWireCleanProgress(0);
  };

  const handleBurnWireClean = () => {
    if (!isLit) {
      setSafetyAlert('Light the Bunsen burner first before burning the nichrome wire loop clean.');
      return;
    }
    if (!burnerMetrics.isReadyForTest) {
      setSafetyAlert(
        'Tune the burner to a Clear Blue Flame (Height 40–88%, Oxygen ≥68%) first so soot does not coat the wire.'
      );
      return;
    }
    if (!rinsedDI && !dippedHCl) {
      setSafetyAlert('Rinse the wire in DI Water and dip in 6 M HCl first before burning it clean.');
      return;
    }

    setSafetyAlert(null);
    if (cleanTimerRef.current !== null) {
      window.clearInterval(cleanTimerRef.current);
    }

    setLoadedSalt(null);
    setWireLocation('flame-hottest');
    setIsWireBurningClean(true);
    setWireCleanProgress(15);

    let prog = 15;
    cleanTimerRef.current = window.setInterval(() => {
      prog += 17;
      if (prog >= 100) {
        if (cleanTimerRef.current !== null) {
          window.clearInterval(cleanTimerRef.current);
          cleanTimerRef.current = null;
        }
        setWireCleanProgress(100);
        setIsWireBurningClean(false);
        setWireCleanReady(true);
        setWireNeedsCleaning(false);
        setContaminantSalt(null);
      } else {
        setWireCleanProgress(prog);
      }
    }, 220);
  };

  const handleDipSalt = (salt: FlameSaltSample) => {
    if (cleanTimerRef.current !== null) {
      window.clearInterval(cleanTimerRef.current);
      cleanTimerRef.current = null;
      setIsWireBurningClean(false);
    }

    setWireLocation('salt-dish');
    setLoadedSalt(salt);

    if (!isLit || !burnerMetrics.isReadyForTest) {
      setSafetyAlert(
        `Loaded ${salt.displayFormula}, but finish Step 4 (Clear Blue Flame: Height 40–88%, O₂ ≥68%) before testing it!`
      );
      return;
    }

    if (wireNeedsCleaning && !wireCleanReady && lastTestedSalt && lastTestedSalt.id !== salt.id) {
      setContaminantSalt(lastTestedSalt);
      setSafetyAlert(
        `Cross-contamination warning: Wire was not cleaned after ${lastTestedSalt.displayFormula}! Residual ${lastTestedSalt.cation} will tint ${salt.displayFormula}. Clean in DI H₂O → 6M HCl → Burn Clean.`
      );
    } else {
      setContaminantSalt(null);
      setSafetyAlert(null);
    }
  };

  const handlePlaceWireInZone = (zone: Exclude<FlameZone, 'none'>) => {
    if (!isLit) {
      setSafetyAlert('Light the Bunsen burner first before placing the wire into the flame.');
      return;
    }

    if (!loadedSalt && (rinsedDI || dippedHCl) && !wireCleanReady) {
      handleBurnWireClean();
      return;
    }

    const loc: WireLocation =
      zone === 'base'
        ? 'flame-base'
        : zone === 'inner-cone-tip'
          ? 'flame-hottest'
          : 'flame-outer';
    setWireLocation(loc);

    if (!loadedSalt) {
      setSafetyAlert('Wire loop is empty—clean it (DI H₂O → 6M HCl → Burn) and dip into a salt sample below.');
      return;
    }

    setLastTestedSalt(loadedSalt);
    setWireNeedsCleaning(true);
    setWireCleanReady(false);
    setRinsedDI(false);
    setDippedHCl(false);

    if (!burnerMetrics.oxygenOptimal) {
      setSafetyAlert(
        'Flame is still yellow/mixed! Open the Oxygen (O₂) Collar to ≥68% to get a clear blue flame and see the true salt color.'
      );
      return;
    }

    if (zone === 'base') {
      setSafetyAlert(
        'Cool gas zone (~400°C) produces faint color. Click "Hottest Cone (~1500°C)" at the tip of the inner blue cone for maximum brilliance!'
      );
    } else if (zone === 'outer-tip') {
      setSafetyAlert(
        'Upper flame (~950°C) gives moderate color. Move down to the Inner Blue Cone Tip (~1500°C) for maximum color!'
      );
    } else {
      setSafetyAlert(null);
    }
  };

  const handleResetLab = () => {
    if (cleanTimerRef.current !== null) {
      window.clearInterval(cleanTimerRef.current);
      cleanTimerRef.current = null;
    }
    setHoseAttached(false);
    setGasOn(false);
    setIsLit(false);
    setFlameHeight(30);
    setOxygenLevel(10);
    setWireLocation('rack');
    setRinsedDI(false);
    setDippedHCl(false);
    setWireCleanReady(false);
    setIsWireBurningClean(false);
    setWireCleanProgress(0);
    setLoadedSalt(null);
    setLastTestedSalt(null);
    setContaminantSalt(null);
    setWireNeedsCleaning(false);
    setCobaltGlassOn(false);
    setSafetyAlert(null);
  };

  const handleVerifyUnknowns = () => {
    if (!guessA || !guessB) return;
    setUnknownCheckResult({
      checked: true,
      aCorrect: guessA === 'NaBr',
      bCorrect: guessB === 'CuBr',
    });
  };

  const stepStatus = {
    hose: hoseAttached,
    gas: gasOn,
    lit: isLit,
    blueFlame: burnerMetrics.isReadyForTest,
    cleaned: wireCleanReady || observations.some((o) => o.wasClean),
    dipped: loadedSalt !== null || observations.length > 0,
    testedHottest:
      (activeFlameZone === 'inner-cone-tip' && loadedSalt !== null && burnerMetrics.isReadyForTest) ||
      observations.length > 0,
  };

  const unknownAObs = observations.find((o) => o.sampleId === 'unknown-a');
  const unknownBObs = observations.find((o) => o.sampleId === 'unknown-b');

  const wireStatusText = isWireBurningClean
    ? `Burning Clean (${wireCleanProgress}%)`
    : wireCleanReady
      ? 'Clean & Dry ✓'
      : loadedSalt
        ? contaminantSalt
          ? `Loaded: ${loadedSalt.displayFormula} (Contaminated!)`
          : `Loaded: ${loadedSalt.displayFormula}`
        : dippedHCl
          ? 'Dipped in 6M HCl — Burn Clean'
          : rinsedDI
            ? 'Rinsed DI H₂O — Dip in 6M HCl'
            : wireNeedsCleaning
              ? 'Needs Cleaning (DI → HCl → Burn)'
              : 'On Rack';

  const currentZoneTemp = getZoneTemperature(burnerMetrics.peakTempC, activeFlameZone);
  const currentZoneEfficiency = Math.round(getZoneColorMultiplier(activeFlameZone) * 100);

  return (
    <div className="h-full w-full flex flex-col overflow-y-auto bg-slate-100 dark:bg-[#060B16] text-slate-900 dark:text-slate-100">
      <div className="max-w-[1440px] w-full mx-auto flex-1 flex flex-col gap-2 p-2.5 sm:p-3 min-h-0">
        {/* Top Lab Procedure Bar + Hints & Utility Controls */}
        <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]">
          <ol className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            {[
              { num: 1, label: 'Hose', done: stepStatus.hose },
              { num: 2, label: 'Gas On', done: stepStatus.gas },
              { num: 3, label: 'Strike Top', done: stepStatus.lit },
              { num: 4, label: 'Blue Flame', done: stepStatus.blueFlame },
              { num: 5, label: 'Clean Wire', done: stepStatus.cleaned },
              { num: 6, label: 'Dip Salt', done: stepStatus.dipped },
              { num: 7, label: 'Hottest Cone', done: stepStatus.testedHottest },
            ].map((s, idx) => {
              const isCurrent = currentStepNumber === s.num;
              return (
                <li key={s.num} className="inline-flex items-center gap-1 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold font-mono ${
                      s.done
                        ? 'bg-emerald-600 text-white'
                        : isCurrent
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {s.done ? <Check className="w-2.5 h-2.5" /> : s.num}
                  </span>
                  <span
                    className={
                      s.done
                        ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                        : isCurrent
                          ? 'font-bold text-sky-700 dark:text-sky-300'
                          : 'font-medium text-slate-500 dark:text-slate-400'
                    }
                  >
                    {s.label}
                  </span>
                  {idx < 6 && (
                    <span className="text-slate-300 dark:text-slate-700 ml-0.5" aria-hidden="true">
                      /
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-pressed={showHints}
              onClick={() => setShowHints((v) => !v)}
              className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                showHints
                  ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-600 dark:text-slate-300'
              }`}
              title="Toggle step-by-step setup hints and on-bench pointers"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Hints: {showHints ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              aria-pressed={cobaltGlassOn}
              onClick={() => setCobaltGlassOn((v) => !v)}
              className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                cobaltGlassOn
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="View flame through Cobalt Blue Glass to filter out 589 nm Sodium yellow glare"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Cobalt Glass</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? 'Mute lab sound effects' : 'Enable lab sound effects'}
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={handleResetLab}
              className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </header>

        {/* Prominent Guided Setup Hint / Safety Alert Bar (Directly Above the Lab Bench!) */}
        {(showHints || safetyAlert) && (
          <section
            aria-live="polite"
            className={`rounded-xl border px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm ${
              safetyAlert
                ? 'border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100'
                : 'border-sky-300 dark:border-sky-800/80 bg-sky-50/90 dark:bg-sky-950/35 text-slate-900 dark:text-slate-100'
            }`}
          >
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              {safetyAlert ? (
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <HelpCircle className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                {safetyAlert ? (
                  <p className="font-semibold leading-snug">{safetyAlert}</p>
                ) : (
                  <p className="leading-snug">
                    <strong className="text-sky-800 dark:text-sky-300 mr-1.5">
                      {activeHint.title}:
                    </strong>
                    <span className="font-medium">{activeHint.action}</span>
                  </p>
                )}
              </div>
            </div>

            {/* Live Dual Checklist during Step 4 (Flame Tuning) so students know exact targets */}
            {currentStepNumber === 4 && !safetyAlert && (
              <div className="flex items-center gap-3 shrink-0 font-mono text-xs tabular-nums">
                <span
                  className={
                    burnerMetrics.heightOptimal
                      ? 'font-bold text-emerald-700 dark:text-emerald-400'
                      : 'font-semibold text-slate-600 dark:text-slate-300'
                  }
                >
                  Height (40–88%): {burnerMetrics.heightOptimal ? 'OK ✓' : `${flameHeight}%`}
                </span>
                <span
                  className={
                    burnerMetrics.oxygenOptimal
                      ? 'font-bold text-emerald-700 dark:text-emerald-400'
                      : 'font-semibold text-amber-700 dark:text-amber-300'
                  }
                >
                  O₂ Blue (≥68%): {burnerMetrics.oxygenOptimal ? 'OK ✓' : `${oxygenLevel}%`}
                </span>
              </div>
            )}
          </section>
        )}

        {/* Main Two-Zone Simulation Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
          {/* LEFT ZONE (8 cols): Interactive Photographic Bench + Easy Controls + Salt Tray */}
          <div className="lg:col-span-8 flex flex-col gap-2 min-h-0">
            <div className="flex-1 min-h-[300px]">
              <FlameBenchStage
                hoseAttached={hoseAttached}
                gasOn={gasOn}
                isLit={isLit}
                flameHeight={flameHeight}
                oxygenLevel={oxygenLevel}
                burnerMetrics={burnerMetrics}
                strikerSparkCount={strikerSparkCount}
                wireLocation={wireLocation}
                wireStateLabel={wireStatusText}
                wireCleanProgress={wireCleanProgress}
                isWireBurningClean={isWireBurningClean}
                isWireContaminated={contaminantSalt !== null}
                loadedSalt={loadedSalt}
                contaminantSalt={contaminantSalt}
                activeFlameZone={activeFlameZone}
                cobaltGlassOn={cobaltGlassOn}
                showHints={showHints}
                currentStepNumber={currentStepNumber}
                isDark={isDark}
                onAttachHose={handleAttachHose}
                onToggleGas={handleToggleGas}
                onStrikeBurner={handleStrikeBurner}
                onCycleAirCollar={handleCycleAirCollar}
                onDipDIWater={handleDipDIWater}
                onDipHCl={handleDipHCl}
                onPlaceWireInZone={handlePlaceWireInZone}
                onRestWire={() => setWireLocation('rack')}
              />
            </div>

            {/* Bench Apparatus Control Deck */}
            <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 flex flex-col gap-2.5">
              {/* Row 1: Burner Ignition Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800/80">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleAttachHose}
                    disabled={hoseAttached}
                    className={`h-8 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      hoseAttached
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 cursor-default'
                        : 'border-sky-500 bg-sky-600 text-white hover:bg-sky-700'
                    }`}
                  >
                    {hoseAttached ? '1. Hose Attached ✓' : '1. Attach Gas Hose'}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleGas}
                    className={`h-8 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      gasOn
                        ? 'border-emerald-500 bg-emerald-600 text-white hover:bg-emerald-700'
                        : hoseAttached
                          ? 'border-sky-500 bg-sky-600 text-white hover:bg-sky-700'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {gasOn ? '2. Gas Valve: ON' : '2. Turn Gas ON'}
                  </button>

                  <button
                    type="button"
                    onClick={handleStrikeBurner}
                    className={`h-8 px-3 rounded-lg border inline-flex items-center gap-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      hoseAttached && gasOn && !isLit
                        ? 'border-amber-500 bg-amber-500 text-slate-950 hover:bg-amber-400'
                        : isLit
                          ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isLit ? '3. Burner Lit ✓' : '3. Strike Top of Burner'}</span>
                  </button>
                </div>

                {/* Quick Burner Status Summary */}
                <span className="text-xs font-mono text-slate-600 dark:text-slate-300 tabular-nums">
                  {isLit
                    ? burnerMetrics.isReadyForTest
                      ? 'Flame Status: Clear Blue Ready ✓'
                      : 'Flame Status: Tune Height & O₂ below'
                    : 'Flame Status: Unlit'}
                </span>
              </div>

              {/* Row 2: Wide, Effortless Flame Height & Oxygen (Air Collar) Controls with Detents */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pb-2 border-b border-slate-200 dark:border-slate-800/80">
                {/* Flame Height Control */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      Flame Height (Gas Valve)
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        burnerMetrics.heightOptimal
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {flameHeight}% ({burnerMetrics.heightCm} cm){' '}
                      {burnerMetrics.heightOptimal ? '✓' : '· Target 40–88%'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleFlameHeightChange(flameHeight - 10)}
                      aria-label="Decrease flame height"
                      className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      step={1}
                      value={flameHeight}
                      onChange={(e) => handleFlameHeightChange(Number(e.target.value))}
                      className="flex-1 h-2 accent-sky-600 cursor-pointer"
                      aria-label="Flame height percentage"
                    />
                    <button
                      type="button"
                      onClick={() => handleFlameHeightChange(flameHeight + 10)}
                      aria-label="Increase flame height"
                      className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {[
                        { label: 'Low', val: 25 },
                        { label: 'Ideal', val: 65 },
                        { label: 'High', val: 95 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleFlameHeightChange(preset.val)}
                          className={`h-7 px-2 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                            Math.abs(flameHeight - preset.val) <= 12
                              ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-600 dark:text-slate-300 hover:border-sky-400'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Oxygen Intake / Air Collar Control */}
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      Oxygen Intake (Air Collar)
                    </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        burnerMetrics.oxygenOptimal
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {oxygenLevel}% ·{' '}
                      {oxygenLevel < 35
                        ? 'Yellow (Closed)'
                        : oxygenLevel < 68
                          ? 'Mixed (Half)'
                          : 'Clear Blue ✓'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOxygenChange(oxygenLevel - 10)}
                      aria-label="Close air collar (decrease oxygen)"
                      className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={oxygenLevel}
                      onChange={(e) => handleOxygenChange(Number(e.target.value))}
                      className="flex-1 h-2 accent-sky-600 cursor-pointer"
                      aria-label="Oxygen air collar percentage"
                    />
                    <button
                      type="button"
                      onClick={() => handleOxygenChange(oxygenLevel + 10)}
                      aria-label="Open air collar (increase oxygen)"
                      className="h-7 w-7 inline-flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {[
                        { label: 'Yellow', val: 10 },
                        { label: 'Half', val: 48 },
                        { label: 'Blue', val: 85 },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleOxygenChange(preset.val)}
                          className={`h-7 px-2 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer ${
                            (preset.label === 'Yellow' && oxygenLevel < 35) ||
                            (preset.label === 'Half' && oxygenLevel >= 35 && oxygenLevel < 68) ||
                            (preset.label === 'Blue' && oxygenLevel >= 68)
                              ? preset.label === 'Blue'
                                ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                                : 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-600 dark:text-slate-300 hover:border-sky-400'
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 3: Nichrome Wire Cleaning Protocol + Flame Zone Placement */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800/80">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 mr-0.5">
                    Clean Wire:
                  </span>
                  <button
                    type="button"
                    onClick={handleDipDIWater}
                    className={`h-7 px-2.5 rounded-md border inline-flex items-center gap-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      rinsedDI
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-700 dark:text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    <Droplets className="w-3.5 h-3.5 text-sky-500" />
                    <span>1. DI Water {rinsedDI ? '✓' : ''}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDipHCl}
                    className={`h-7 px-2.5 rounded-md border inline-flex items-center gap-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      dippedHCl
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-300'
                        : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-700 dark:text-slate-200 hover:border-amber-400'
                    }`}
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-amber-500" />
                    <span>2. 6M HCl {dippedHCl ? '✓' : ''}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleBurnWireClean}
                    className={`h-7 px-2.5 rounded-md border inline-flex items-center gap-1 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      wireCleanReady
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                        : isWireBurningClean
                          ? 'border-amber-500 bg-amber-500 text-slate-950'
                          : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>
                      {isWireBurningClean
                        ? `Burning (${wireCleanProgress}%)`
                        : wireCleanReady
                          ? '3. Clean & Dry ✓'
                          : '3. Burn Clean'}
                    </span>
                  </button>
                </div>

                {/* Flame Placement Zones */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300 mr-0.5">
                    Place Wire:
                  </span>
                  {(
                    [
                      { id: 'base', label: 'Base (~350°C)' },
                      { id: 'inner-cone-tip', label: 'Hottest Cone (~1500°C)' },
                      { id: 'outer-tip', label: 'Upper (~900°C)' },
                    ] as const
                  ).map((z) => {
                    const active = activeFlameZone === z.id;
                    return (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => handlePlaceWireInZone(z.id)}
                        className={`h-7 px-2.5 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'border-emerald-500 bg-emerald-600 text-white'
                            : z.id === 'inner-cone-tip' && loadedSalt && burnerMetrics.isReadyForTest
                              ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100'
                              : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-700 dark:text-slate-200 hover:border-sky-400'
                        }`}
                      >
                        {z.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Row 4: Salt Sample Tray */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200">
                    Salt Samples — Click any sample to dip the nichrome wire loop:
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Wire: <strong className="text-slate-800 dark:text-slate-200">{wireStatusText}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-1.5">
                  {FLAME_TEST_SALTS.map((salt) => {
                    const isLoaded = loadedSalt?.id === salt.id;
                    const wasObserved = observations.some((o) => o.sampleId === salt.id);
                    return (
                      <button
                        key={salt.id}
                        type="button"
                        onClick={() => handleDipSalt(salt)}
                        className={`relative flex flex-col items-center justify-center px-1.5 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                          isLoaded
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 ring-1 ring-sky-500 text-sky-950 dark:text-sky-100'
                            : salt.isUnknown
                              ? 'border-amber-400/80 dark:border-amber-600/80 bg-amber-50/70 dark:bg-amber-950/30 hover:border-amber-500 text-amber-950 dark:text-amber-100'
                              : 'border-slate-200 dark:border-slate-700/90 bg-slate-50 dark:bg-[#0A101E] hover:border-sky-400 text-slate-900 dark:text-slate-100'
                        }`}
                        title={
                          salt.isUnknown
                            ? `Dip wire into ${salt.displayFormula} (Unknown bromide salt)`
                            : `Dip wire into ${salt.name} (${salt.displayFormula})`
                        }
                      >
                        {wasObserved && (
                          <CheckCircle2
                            className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 absolute top-1 right-1"
                            aria-label="Observed"
                          />
                        )}
                        <span
                          className="w-6 h-2 rounded-t-full border mb-1"
                          style={{
                            backgroundColor: salt.crystalColor,
                            borderColor: salt.crystalRimColor,
                          }}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-extrabold font-mono leading-tight whitespace-nowrap">
                          {salt.displayFormula}
                        </span>
                        <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight truncate max-w-full">
                          {salt.isUnknown ? 'Mystery' : salt.cation}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT ZONE (4 cols): Procedure Checklist, Real Lab Photos, Data Log & Unknown Checker */}
          <aside className="lg:col-span-4 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden min-h-0">
            <div className="flex items-center p-1.5 gap-1 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0A101E]">
              <button
                type="button"
                onClick={() => setRightTab('guide')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  rightTab === 'guide'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                Setup &amp; Photos
              </button>
              <button
                type="button"
                onClick={() => setRightTab('log')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  rightTab === 'log'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                Data Log ({observations.length})
              </button>
              <button
                type="button"
                onClick={() => setRightTab('unknowns')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  rightTab === 'unknowns'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                Unknowns A &amp; B
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-3">
              {/* TAB 1: STEP-BY-STEP BURNER SETUP CHECKLIST + LIVE OBSERVATION + REAL LAB PHOTOS */}
              {rightTab === 'guide' && (
                <>
                  {/* Live Observation Card (when testing a salt in the lit flame) */}
                  {isLit && loadedSalt && activeFlameZone !== 'none' && (
                    <div className="rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/30 p-3 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-800 dark:text-sky-300">
                          Live Flame Observation
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums text-slate-700 dark:text-slate-300">
                          {currentZoneTemp}°C · {currentZoneEfficiency}% Max
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-5 h-5 rounded-md border border-slate-400/50 shrink-0"
                          style={{
                            backgroundColor: cobaltGlassOn
                              ? loadedSalt.cobaltGlassHex
                              : loadedSalt.flameMidHex,
                          }}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {loadedSalt.displayFormula}: {loadedSalt.flameColorName}
                          </div>
                          <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                            Dominant λ: {loadedSalt.dominantWavelengthNm}
                            {cobaltGlassOn ? ' (Cobalt Glass)' : ''}
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        {cobaltGlassOn
                          ? loadedSalt.cobaltGlassNote
                          : loadedSalt.isUnknown
                            ? 'Record this flame color and match it against your known chloride salts in the "Unknowns A & B" tab.'
                            : loadedSalt.chemistryNote}
                      </p>

                      {!loadedSalt.isUnknown && onOpenSpectraForElement && (
                        <button
                          type="button"
                          onClick={() => {
                            const el = ELEMENT_BY_NUMBER.get(loadedSalt.cationElementNumber);
                            if (el) onOpenSpectraForElement(el);
                          }}
                          className="self-start text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          View {loadedSalt.cation} atomic emission spectrum →
                        </button>
                      )}
                    </div>
                  )}

                  {/* Interactive Setup & Procedure Reference Checklist */}
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0A101E] p-3 flex flex-col gap-2">
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Bunsen Burner &amp; Flame Test Procedure
                    </h3>
                    <ol className="space-y-1.5 text-xs">
                      {[
                        {
                          step: 1,
                          done: stepStatus.hose,
                          text: 'Connect the rubber gas hose from the wall gas valve to the Bunsen burner inlet.',
                        },
                        {
                          step: 2,
                          done: stepStatus.gas,
                          text: 'Turn the brass gas valve ON (handle parallel to the nozzle).',
                        },
                        {
                          step: 3,
                          done: stepStatus.lit,
                          text: 'Strike the flint striker right at the top rim of the barrel to ignite.',
                        },
                        {
                          step: 4,
                          done: stepStatus.blueFlame,
                          text: 'Set Flame Height (40–88%) and open the Oxygen Air Collar (≥68%) until the yellow flame turns clear blue with a crisp inner blue cone.',
                        },
                        {
                          step: 5,
                          done: stepStatus.cleaned,
                          text: 'Clean the nichrome loop: 1. Rinse in DI Water → 2. Dip in 6M HCl → 3. Burn clean in flame.',
                        },
                        {
                          step: 6,
                          done: stepStatus.testedHottest,
                          text: 'Dip into a salt sample and hold at the tip of the inner blue cone (~1500°C) for maximum color. Re-clean between every salt!',
                        },
                      ].map((item) => {
                        const isActive =
                          currentStepNumber === item.step ||
                          (item.step === 6 && (currentStepNumber === 6 || currentStepNumber === 7));
                        return (
                          <li
                            key={item.step}
                            className={`flex items-start gap-2 leading-snug ${
                              item.done
                                ? 'text-slate-500 dark:text-slate-400'
                                : isActive
                                  ? 'text-slate-950 dark:text-white font-semibold'
                                  : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span
                              className={`mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold font-mono shrink-0 ${
                                item.done
                                  ? 'bg-emerald-600 text-white'
                                  : isActive
                                    ? 'bg-sky-600 text-white'
                                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {item.done ? <Check className="w-2.5 h-2.5" /> : item.step}
                            </span>
                            <span>{item.text}</span>
                          </li>
                        );
                      })}
                    </ol>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800">
                      <strong>Why:</strong> {activeHint.why}
                    </p>
                  </div>

                  {/* Authentic Laboratory Macro Reference Photos */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-baseline justify-between">
                      <h3 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                        Real Laboratory Flame Photography
                      </h3>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Inner cone reference
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      {REFERENCE_PHOTOS.map((photo) => (
                        <figure
                          key={photo.title}
                          className="flex items-center gap-2.5 p-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0A101E]"
                        >
                          <div
                            className={`w-20 h-14 rounded-md overflow-hidden shrink-0 bg-gradient-to-br ${photo.fallbackGrad}`}
                          >
                            <img
                              src={photo.src}
                              alt={photo.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <figcaption className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                              {photo.title}
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                              {photo.caption}
                            </p>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {/* TAB 2: AUTOMATIC LAB OBSERVATION DATA LOG */}
              {rightTab === 'log' && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Recorded Flame Test Observations
                    </h3>
                    {observations.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setObservations([])}
                        className="text-xs font-semibold text-slate-500 hover:text-rose-600 dark:text-slate-400 dark:hover:text-rose-400 cursor-pointer"
                      >
                        Clear Log
                      </button>
                    )}
                  </div>

                  {observations.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      No observations recorded yet. Light the Bunsen burner, tune a clear blue flame, clean the nichrome loop, dip a salt, and place it into the hottest cone tip.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                      {observations.map((entry) => (
                        <div
                          key={entry.sampleId}
                          className="px-2.5 py-2 bg-white dark:bg-[#0A101E] flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-sm border border-slate-400/50 shrink-0"
                              style={{ backgroundColor: entry.colorHex }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="font-bold font-mono text-slate-900 dark:text-slate-100">
                                {entry.sampleLabel}
                              </div>
                              <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                                {entry.observedColor}
                              </div>
                            </div>
                          </div>
                          <div className="text-right shrink-0 font-mono text-[11px] tabular-nums">
                            <div className="text-slate-700 dark:text-slate-300">
                              {entry.wavelengthNm}
                            </div>
                            <div
                              className={
                                entry.wasClean
                                  ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                  : 'text-amber-700 dark:text-amber-400 font-semibold'
                              }
                            >
                              {entry.wasClean ? 'Clean ✓' : 'Contaminated'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Notice that all reference salts share the same chloride anion (Cl⁻), while Unknowns A and B are bromide salts (Br⁻). Compare their flame colors to determine which metal ion produces each color.
                  </p>
                </div>
              )}

              {/* TAB 3: IDENTIFY UNKNOWN SAMPLES A & B (NaBr and CuBr) */}
              {rightTab === 'unknowns' && (
                <div className="flex flex-col gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Identify Unknown Bromide Salts A &amp; B
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                      Both unknowns are metal bromide salts. Test <strong>Unknown A</strong> and{' '}
                      <strong>Unknown B</strong> with a freshly cleaned nichrome loop and match their flame emissions to your known reference salts.
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0A101E] p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        Unknown Sample A
                      </span>
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {unknownAObs ? unknownAObs.observedColor : 'Not tested yet'}
                      </span>
                    </div>
                    <select
                      aria-label="Identify Unknown Sample A"
                      value={guessA}
                      onChange={(e) => {
                        setGuessA(e.target.value);
                        setUnknownCheckResult(null);
                      }}
                      className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1424] text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="">Select identity for Unknown A…</option>
                      {UNKNOWN_IDENTIFICATION_CHOICES.map((c) => (
                        <option key={c.formula} value={c.formula}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0A101E] p-3 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        Unknown Sample B
                      </span>
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {unknownBObs ? unknownBObs.observedColor : 'Not tested yet'}
                      </span>
                    </div>
                    <select
                      aria-label="Identify Unknown Sample B"
                      value={guessB}
                      onChange={(e) => {
                        setGuessB(e.target.value);
                        setUnknownCheckResult(null);
                      }}
                      className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1424] text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="">Select identity for Unknown B…</option>
                      {UNKNOWN_IDENTIFICATION_CHOICES.map((c) => (
                        <option key={c.formula} value={c.formula}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={!guessA || !guessB}
                    onClick={handleVerifyUnknowns}
                    className="h-9 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-45 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                  >
                    Check Unknown Identification
                  </button>

                  {unknownCheckResult && (
                    <div
                      className={`rounded-lg border p-3 text-xs leading-relaxed flex flex-col gap-1.5 ${
                        unknownCheckResult.aCorrect && unknownCheckResult.bCorrect
                          ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
                          : 'border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100'
                      }`}
                    >
                      <div className="font-bold text-sm">
                        {unknownCheckResult.aCorrect && unknownCheckResult.bCorrect
                          ? 'Both Unknowns Correctly Identified!'
                          : 'Review Your Flame Observations'}
                      </div>
                      <p>
                        <strong>Unknown A:</strong>{' '}
                        {unknownCheckResult.aCorrect
                          ? 'Correct — NaBr (Sodium Bromide). Its intense golden-yellow 589 nm flame matches NaCl.'
                          : 'Not quite. Clean the wire, test Unknown A in the hottest cone tip, and match its bright golden-yellow color to the known salts.'}
                      </p>
                      <p>
                        <strong>Unknown B:</strong>{' '}
                        {unknownCheckResult.bCorrect
                          ? 'Correct — CuBr (Copper(I) Bromide). Its vivid blue-green emerald 510–550 nm flame matches CuCl₂.'
                          : 'Not quite. Clean the wire, test Unknown B in the hottest cone tip, and match its blue-green emerald flame to the known salts.'}
                      </p>
                      {unknownCheckResult.aCorrect && unknownCheckResult.bCorrect && (
                        <p className="pt-1 border-t border-emerald-300/60 dark:border-emerald-800/70 font-medium">
                          Key Conclusion: Changing the anion from Cl⁻ to Br⁻ does not change the flame color. Thermal excitation of the metal cation’s electrons (E = hc/λ) produces the characteristic spectrum.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
