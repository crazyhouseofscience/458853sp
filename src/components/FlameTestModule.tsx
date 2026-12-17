import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  Droplets,
  Eye,
  Flame,
  FlaskConical,
  RotateCcw,
  Sparkles,
  Wand2,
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

type LabPart = 'setup' | 'test' | 'unknowns';

interface ObservationEntry {
  sampleId: string;
  sampleLabel: string;
  observedColor: string;
  colorHex: string;
  wavelengthNm: string;
  wasClean: boolean;
}

const REFERENCE_PHOTOS = [
  {
    src: sodiumRefImg,
    title: 'Sodium (Na⁺) · 589 nm',
    caption: 'Golden yellow-orange flame at inner cone tip',
    fallbackGrad: 'from-amber-900 to-yellow-700',
  },
  {
    src: copperRefImg,
    title: 'Copper (Cu⁺/Cu²⁺) · 510–550 nm',
    caption: 'Emerald blue-green flame with cyan sparks',
    fallbackGrad: 'from-emerald-900 to-teal-700',
  },
  {
    src: crimsonRefImg,
    title: 'Lithium (Li⁺) · 670.8 nm',
    caption: 'Brilliant crimson-red flame from nichrome loop',
    fallbackGrad: 'from-rose-900 to-red-700',
  },
];

function playFlintSparkSound() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const duration = 0.13;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2.2) * 0.25;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3400;
    const gain = ctx.createGain();
    gain.gain.value = 0.3;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    noise.onended = () => ctx.close().catch(() => {});
  } catch {
    // Ignore audio restrictions
  }
}

export const FlameTestModule: React.FC<FlameTestModuleProps> = ({
  onOpenSpectraForElement,
}) => {
  const [activePart, setActivePart] = useState<LabPart>('setup');

  // Bunsen Burner Setup State
  const [hoseAttached, setHoseAttached] = useState<boolean>(false);
  const [gasOn, setGasOn] = useState<boolean>(false);
  const [isLit, setIsLit] = useState<boolean>(false);
  const [flameHeight, setFlameHeight] = useState<number>(30);
  const [oxygenLevel, setOxygenLevel] = useState<number>(10);
  const [strikerSparkCount, setStrikerSparkCount] = useState<number>(0);

  // Wire Cleaning & Sample Testing State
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

  // UI & Assessment State
  const [cobaltGlassOn, setCobaltGlassOn] = useState<boolean>(false);
  const [showRefPhotos, setShowRefPhotos] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ tone: 'info' | 'warning' | 'success'; text: string } | null>(
    null
  );

  const [observations, setObservations] = useState<ObservationEntry[]>([]);
  const [guessA, setGuessA] = useState<string>('');
  const [guessB, setGuessB] = useState<string>('');
  const [unknownCheck, setUnknownCheck] = useState<{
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
    return () => {
      if (cleanTimerRef.current !== null) {
        window.clearInterval(cleanTimerRef.current);
      }
    };
  }, []);

  // Auto-record clean observations when testing a salt in the clear blue flame
  useEffect(() => {
    if (!isLit || !loadedSalt || activeFlameZone === 'none' || !burnerMetrics.oxygenOptimal) {
      return;
    }
    const wasClean = contaminantSalt === null;
    const observedColor = wasClean
      ? loadedSalt.flameColorName
      : `${loadedSalt.flameColorName} (tainted by ${contaminantSalt.cation})`;

    setObservations((prev) => {
      const next: ObservationEntry = {
        sampleId: loadedSalt.id,
        sampleLabel: loadedSalt.displayFormula,
        observedColor,
        colorHex: loadedSalt.flameMidHex,
        wavelengthNm: loadedSalt.dominantWavelengthNm,
        wasClean,
      };
      const idx = prev.findIndex((o) => o.sampleId === loadedSalt.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = next;
        return copy;
      }
      return [...prev, next];
    });
  }, [isLit, loadedSalt, activeFlameZone, burnerMetrics.oxygenOptimal, contaminantSalt]);

  // Determine which single object on the bench should gently highlight next
  const highlightTarget = useMemo(() => {
    if (!hoseAttached) return 'hose' as const;
    if (!gasOn) return 'gas' as const;
    if (!isLit) return 'strike' as const;
    if (!burnerMetrics.oxygenOptimal) return 'collar' as const;
    if (activePart === 'test') {
      if (!wireCleanReady && !loadedSalt) {
        if (!rinsedDI) return 'di' as const;
        if (!dippedHCl) return 'hcl' as const;
        return 'burn-clean' as const;
      }
      if (loadedSalt && activeFlameZone !== 'inner-cone-tip') return 'hottest' as const;
    }
    return 'none' as const;
  }, [
    hoseAttached,
    gasOn,
    isLit,
    burnerMetrics.oxygenOptimal,
    activePart,
    wireCleanReady,
    loadedSalt,
    rinsedDI,
    dippedHCl,
    activeFlameZone,
  ]);

  // ================= ACTIONS =================

  const handleAttachHose = () => {
    setHoseAttached(true);
    setNotice({ tone: 'success', text: 'Gas hose connected! Next: Turn the brass Gas Valve ON.' });
  };

  const handleToggleGas = () => {
    if (!hoseAttached) {
      setNotice({
        tone: 'warning',
        text: 'Safety First: Attach the rubber gas hose to the valve and burner before opening the gas.',
      });
      return;
    }
    if (gasOn) {
      setGasOn(false);
      setIsLit(false);
      setIsWireBurningClean(false);
      setNotice({ tone: 'info', text: 'Gas valve closed and burner shut off.' });
    } else {
      setGasOn(true);
      setNotice({
        tone: 'info',
        text: 'Gas is flowing. Now strike the flint striker at the top of the burner!',
      });
    }
  };

  const handleStrikeBurner = () => {
    setStrikerSparkCount((c) => c + 1);
    playFlintSparkSound();

    if (!hoseAttached) {
      setNotice({ tone: 'warning', text: 'Attach the rubber gas hose first (Step 1).' });
      return;
    }
    if (!gasOn) {
      setNotice({
        tone: 'warning',
        text: 'Sparks fired, but gas is still OFF. Open the gas valve first (Step 2).',
      });
      return;
    }
    if (!isLit) {
      setIsLit(true);
      setNotice({
        tone: 'success',
        text: 'Burner lit! Now set Height to Medium and open the Air Collar to "Open (Blue)" for a clear blue flame.',
      });
    }
  };

  const handleCycleAirCollar = () => {
    if (oxygenLevel < 35) setOxygenLevel(50);
    else if (oxygenLevel < 65) setOxygenLevel(85);
    else setOxygenLevel(10);
  };

  // Teacher / Facilitator 1-click setup helper
  const handleQuickSetupBurner = () => {
    setHoseAttached(true);
    setGasOn(true);
    setIsLit(true);
    setFlameHeight(65);
    setOxygenLevel(85);
    setActivePart('test');
    setNotice({
      tone: 'success',
      text: 'Burner lit and tuned to a clear blue flame (~1500°C). Clean the wire loop and test your salt samples!',
    });
  };

  const handleDipDIWater = () => {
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
    setNotice({ tone: 'info', text: 'Rinsed in DI Water. Next: Click "2. 6M HCl" to dissolve trace salts.' });
  };

  const handleDipHCl = () => {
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
    setNotice({
      tone: 'info',
      text: 'Dipped in 6M HCl. Next: Click "3. Burn Clean" to burn off moisture & trace ions in the flame.',
    });
  };

  const handleBurnWireClean = () => {
    if (!isLit || !burnerMetrics.isReadyForTest) {
      setNotice({
        tone: 'warning',
        text: 'Light the burner and set it to a Clear Blue Flame first before cleaning the wire in the flame.',
      });
      return;
    }
    if (cleanTimerRef.current !== null) {
      window.clearInterval(cleanTimerRef.current);
    }
    setLoadedSalt(null);
    setWireLocation('flame-hottest');
    setIsWireBurningClean(true);
    setWireCleanProgress(20);
    setNotice({ tone: 'info', text: 'Burning nichrome wire loop dry and clean in the blue cone…' });

    let p = 20;
    cleanTimerRef.current = window.setInterval(() => {
      p += 20;
      if (p >= 100) {
        if (cleanTimerRef.current !== null) {
          window.clearInterval(cleanTimerRef.current);
          cleanTimerRef.current = null;
        }
        setWireCleanProgress(100);
        setIsWireBurningClean(false);
        setWireCleanReady(true);
        setWireNeedsCleaning(false);
        setContaminantSalt(null);
        setNotice({
          tone: 'success',
          text: 'Wire loop is clean and dry! Pick any salt sample below to dip the wire.',
        });
      } else {
        setWireCleanProgress(p);
      }
    }, 180);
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
      setNotice({
        tone: 'warning',
        text: `Dipped ${salt.displayFormula}, but finish lighting your Clear Blue Flame in Part 1 first!`,
      });
      return;
    }

    if (wireNeedsCleaning && !wireCleanReady && lastTestedSalt && lastTestedSalt.id !== salt.id) {
      setContaminantSalt(lastTestedSalt);
      setNotice({
        tone: 'warning',
        text: `Careful: Wire wasn't cleaned after ${lastTestedSalt.displayFormula}! Residual ${lastTestedSalt.cation} may tint this test. Clean with DI → HCl → Burn for a pure color.`,
      });
    } else {
      setContaminantSalt(null);
      setNotice({
        tone: 'success',
        text: `Loaded ${salt.displayFormula} onto the wire loop! Drag the wire into the flame (or click the flame) — hold at the inner blue cone tip for maximum color.`,
      });
    }
  };

  const handlePlaceWireInZone = (zone: Exclude<FlameZone, 'none'>) => {
    if (!isLit) {
      setNotice({ tone: 'warning', text: 'Light the Bunsen burner first in Part 1.' });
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
      setNotice({ tone: 'info', text: 'Loop is empty — dip into a salt sample below first.' });
      return;
    }

    setLastTestedSalt(loadedSalt);
    setWireNeedsCleaning(true);
    setWireCleanReady(false);
    setRinsedDI(false);
    setDippedHCl(false);

    if (!burnerMetrics.oxygenOptimal) {
      setNotice({
        tone: 'warning',
        text: 'Flame is yellow/sooty — open the Air Collar to "Open (Blue)" in Part 1 to see true salt colors.',
      });
    } else if (zone === 'inner-cone-tip') {
      setNotice({
        tone: 'success',
        text: `Maximum brightness at the inner cone tip! ${loadedSalt.displayFormula} burns ${loadedSalt.flameColorName} (${loadedSalt.dominantWavelengthNm}). Clean the wire before testing the next salt.`,
      });
    } else if (zone === 'base') {
      setNotice({
        tone: 'info',
        text: 'Cool base (~400°C) gives faint color. Switch to "Hottest Cone Tip (~1500°C)" for peak color!',
      });
    } else {
      setNotice({
        tone: 'info',
        text: 'Upper flame (~950°C) gives moderate color. Move down to "Hottest Cone Tip" for maximum color!',
      });
    }
  };

  const handleDropSaltInFlame = (saltId: string, zone: Exclude<FlameZone, 'none'>) => {
    const salt = FLAME_TEST_SALTS.find((s) => s.id === saltId);
    if (!salt) return;
    if (cleanTimerRef.current !== null) {
      window.clearInterval(cleanTimerRef.current);
      cleanTimerRef.current = null;
      setIsWireBurningClean(false);
    }
    setLoadedSalt(salt);

    if (!isLit) {
      setWireLocation('salt-dish');
      setNotice({
        tone: 'warning',
        text: `Loaded ${salt.displayFormula}, but light the Bunsen burner first in Part 1!`,
      });
      return;
    }

    const wasContaminated =
      wireNeedsCleaning && !wireCleanReady && lastTestedSalt !== null && lastTestedSalt.id !== salt.id;
    setContaminantSalt(wasContaminated ? lastTestedSalt : null);

    const loc: WireLocation =
      zone === 'base'
        ? 'flame-base'
        : zone === 'inner-cone-tip'
          ? 'flame-hottest'
          : 'flame-outer';
    setWireLocation(loc);
    setLastTestedSalt(salt);
    setWireNeedsCleaning(true);
    setWireCleanReady(false);
    setRinsedDI(false);
    setDippedHCl(false);

    if (wasContaminated && lastTestedSalt) {
      setNotice({
        tone: 'warning',
        text: `Wire wasn't cleaned after ${lastTestedSalt.displayFormula}! Residual ${lastTestedSalt.cation} may tint ${salt.displayFormula}. Clean with DI → HCl → Burn first.`,
      });
    } else if (!burnerMetrics.oxygenOptimal) {
      setNotice({
        tone: 'warning',
        text: 'Flame is yellow/sooty — open the Air Collar to "Open (Blue)" in Part 1 to see true salt colors.',
      });
    } else if (zone === 'inner-cone-tip') {
      setNotice({
        tone: 'success',
        text: `Testing ${salt.displayFormula} at the hottest inner cone tip! Observed ${salt.flameColorName} (${salt.dominantWavelengthNm}).`,
      });
    } else {
      setNotice({
        tone: 'info',
        text: `Testing ${salt.displayFormula}. Drag the wire to the tip of the inner blue cone (~1500°C) for maximum brightness!`,
      });
    }
  };

  const handleResetLab = () => {
    if (cleanTimerRef.current !== null) {
      window.clearInterval(cleanTimerRef.current);
      cleanTimerRef.current = null;
    }
    setActivePart('setup');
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
    setNotice(null);
  };

  const unknownAObs = observations.find((o) => o.sampleId === 'unknown-a');
  const unknownBObs = observations.find((o) => o.sampleId === 'unknown-b');
  const currentZoneTemp = getZoneTemperature(burnerMetrics.peakTempC, activeFlameZone);
  const currentZoneEfficiency = Math.round(getZoneColorMultiplier(activeFlameZone) * 100);

  return (
    <div className="h-full w-full flex flex-col overflow-y-auto bg-slate-100 dark:bg-[#060B16] text-slate-900 dark:text-slate-100">
      <div className="max-w-[1440px] w-full mx-auto flex-1 flex flex-col gap-2.5 p-2.5 sm:p-3 min-h-0">
        {/* Clean Single-Row Top Bar: 3 Simple Lab Parts + Essential Actions */}
        <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]">
          <div
            className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-100 dark:bg-[#080E1C] p-0.5"
            role="tablist"
            aria-label="Flame Test Lab Parts"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activePart === 'setup'}
              onClick={() => setActivePart('setup')}
              className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activePart === 'setup'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <span>1. Burner Setup</span>
              {burnerMetrics.isReadyForTest && <Check className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePart === 'test'}
              onClick={() => setActivePart('test')}
              className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activePart === 'test'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <span>2. Clean Wire &amp; Test Salts</span>
              {observations.length > 0 && (
                <span className="font-mono text-[11px] opacity-85">({observations.length}/9)</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePart === 'unknowns'}
              onClick={() => setActivePart('unknowns')}
              className={`px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                activePart === 'unknowns'
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <span>3. Data Log &amp; Unknowns A/B</span>
              {unknownCheck?.aCorrect && unknownCheck?.bCorrect && <Check className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-pressed={showRefPhotos}
              onClick={() => setShowRefPhotos((v) => !v)}
              className={`h-8 px-2.5 rounded-lg border inline-flex items-center gap-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                showRefPhotos
                  ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-800 dark:text-sky-300'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Lab Photos</span>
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
              title="Filter out 589 nm Sodium yellow glare using Cobalt Blue Glass"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Cobalt Glass</span>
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

        {/* Main Clean 2-Column Lab Layout (Large Unobstructed Bench Left + Focused Step Deck Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
          {/* LEFT (8 cols): Full-Height Photographic + Unified SVG Lab Bench */}
          <div className="lg:col-span-8 flex flex-col gap-2 min-h-0">
            <div className="flex-1 min-h-[340px]">
              <FlameBenchStage
                hoseAttached={hoseAttached}
                gasOn={gasOn}
                isLit={isLit}
                flameHeight={flameHeight}
                oxygenLevel={oxygenLevel}
                burnerMetrics={burnerMetrics}
                strikerSparkCount={strikerSparkCount}
                wireLocation={wireLocation}
                wireCleanProgress={wireCleanProgress}
                isWireBurningClean={isWireBurningClean}
                isWireContaminated={contaminantSalt !== null}
                loadedSalt={loadedSalt}
                contaminantSalt={contaminantSalt}
                activeFlameZone={activeFlameZone}
                cobaltGlassOn={cobaltGlassOn}
                highlightTarget={highlightTarget}
                onAttachHose={handleAttachHose}
                onToggleGas={handleToggleGas}
                onStrikeBurner={handleStrikeBurner}
                onCycleAirCollar={handleCycleAirCollar}
                onDipDIWater={handleDipDIWater}
                onDipHCl={handleDipHCl}
                onPlaceWireInZone={handlePlaceWireInZone}
                onDropSaltInFlame={handleDropSaltInFlame}
              />
            </div>

            {/* Optional Real Laboratory Macro Reference Photos Strip (Toggleable so Bench Stays Huge!) */}
            {showRefPhotos && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {REFERENCE_PHOTOS.map((photo) => (
                  <figure
                    key={photo.title}
                    className="flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]"
                  >
                    <div
                      className={`w-16 h-12 rounded-md overflow-hidden shrink-0 bg-gradient-to-br ${photo.fallbackGrad}`}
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
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-tight mt-0.5">
                        {photo.caption}
                      </p>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT (4 cols): Focused Single-Purpose Lab Workstation Deck */}
          <aside className="lg:col-span-4 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] overflow-hidden min-h-0">
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3.5">
              {/* Contextual Feedback / Safety Message */}
              {notice && (
                <div
                  role="status"
                  className={`rounded-lg border px-3 py-2 text-xs sm:text-sm leading-snug flex items-start gap-2 ${
                    notice.tone === 'warning'
                      ? 'border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/45 text-amber-950 dark:text-amber-100'
                      : notice.tone === 'success'
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
                        : 'border-sky-200 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/35 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {notice.tone === 'warning' && (
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  )}
                  {notice.tone === 'success' && (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  )}
                  <span className="font-medium">{notice.text}</span>
                </div>
              )}

              {/* ==================== PART 1: BUNSEN BURNER SETUP ==================== */}
              {activePart === 'setup' && (
                <div className="flex flex-col gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Part 1: Set Up &amp; Light the Bunsen Burner
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Follow steps 1–4 below (or click equipment directly on the bench) to get a clear blue flame.
                    </p>
                  </div>

                  {/* Step 1: Hose */}
                  <div className="flex items-center justify-between gap-2 py-2 border-b border-slate-200 dark:border-slate-800">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        1. Rubber Gas Hose
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Connect valve nozzle to burner inlet
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleAttachHose}
                      disabled={hoseAttached}
                      className={`h-9 px-3 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        hoseAttached
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 cursor-default'
                          : 'bg-sky-600 hover:bg-sky-700 text-white'
                      }`}
                    >
                      {hoseAttached ? 'Attached ✓' : 'Attach Hose'}
                    </button>
                  </div>

                  {/* Step 2: Gas Valve */}
                  <div className="flex items-center justify-between gap-2 py-2 border-b border-slate-200 dark:border-slate-800">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        2. Bench Gas Valve
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Turn handle parallel to nozzle
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleGas}
                      className={`h-9 px-3 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                        gasOn
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                          : hoseAttached
                            ? 'bg-sky-600 hover:bg-sky-700 text-white'
                            : 'border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-500'
                      }`}
                    >
                      {gasOn ? 'Gas ON ✓' : 'Turn Gas ON'}
                    </button>
                  </div>

                  {/* Step 3: Flint Striker */}
                  <div className="flex items-center justify-between gap-2 py-2 border-b border-slate-200 dark:border-slate-800">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        3. Flint Striker
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Spark right at the top rim of the barrel
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleStrikeBurner}
                      className={`h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                        hoseAttached && gasOn && !isLit
                          ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          : isLit
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                            : 'border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-500'
                      }`}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isLit ? 'Lit ✓' : 'Strike Top'}</span>
                    </button>
                  </div>

                  {/* Step 4: Flame Height & Air Collar (Oxygen) */}
                  <div className="flex flex-col gap-3 pt-1">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      4. Adjust Flame Height &amp; Oxygen Air Collar
                    </div>

                    {/* Height */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Flame Height
                        </span>
                        <span
                          className={`font-mono font-bold tabular-nums ${
                            burnerMetrics.heightOptimal
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {burnerMetrics.heightCm} cm {burnerMetrics.heightOptimal ? '✓' : '(Aim 40–88%)'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { label: 'Low', val: 25 },
                          { label: 'Medium (Ideal)', val: 65 },
                          { label: 'High', val: 95 },
                        ].map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => setFlameHeight(opt.val)}
                            className={`h-8 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                              Math.abs(flameHeight - opt.val) <= 15
                                ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300'
                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-700 dark:text-slate-300 hover:border-sky-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={100}
                        value={flameHeight}
                        onChange={(e) => setFlameHeight(Number(e.target.value))}
                        aria-label="Fine tune flame height"
                        className="w-full h-2 accent-sky-600 cursor-pointer"
                      />
                    </div>

                    {/* Oxygen Air Collar */}
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Air Collar (Oxygen)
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
                            ? 'Yellow Safety'
                            : oxygenLevel < 65
                              ? 'Mixed'
                              : 'Clear Blue ✓'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { label: 'Closed (Yellow)', val: 10 },
                          { label: 'Half (Mixed)', val: 48 },
                          { label: 'Open (Blue)', val: 85 },
                        ].map((opt) => {
                          const selected =
                            (opt.val === 10 && oxygenLevel < 35) ||
                            (opt.val === 48 && oxygenLevel >= 35 && oxygenLevel < 65) ||
                            (opt.val === 85 && oxygenLevel >= 65);
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => setOxygenLevel(opt.val)}
                              className={`h-8 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                                selected
                                  ? opt.val === 85
                                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                    : 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-700 dark:text-slate-300 hover:border-sky-400'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={oxygenLevel}
                        onChange={(e) => setOxygenLevel(Number(e.target.value))}
                        aria-label="Fine tune air collar oxygen"
                        className="w-full h-2 accent-sky-600 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Primary Next-Part CTA */}
                  <button
                    type="button"
                    disabled={!burnerMetrics.isReadyForTest}
                    onClick={() => {
                      setActivePart('test');
                      setNotice({
                        tone: 'info',
                        text: 'Step A: Clean the nichrome wire loop (1. DI Water → 2. 6M HCl → 3. Burn Clean) before dipping your first salt.',
                      });
                    }}
                    className={`h-10 rounded-lg font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      burnerMetrics.isReadyForTest
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    <span>
                      {burnerMetrics.isReadyForTest
                        ? 'Clear Blue Flame Ready — Start Testing'
                        : 'Finish Steps 1–4 for Clear Blue Flame'}
                    </span>
                    {burnerMetrics.isReadyForTest && <ArrowRight className="w-4 h-4" />}
                  </button>

                  {/* Facilitator / Classroom Demo Shortcut */}
                  {!burnerMetrics.isReadyForTest && (
                    <button
                      type="button"
                      onClick={handleQuickSetupBurner}
                      className="self-center inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-sky-700 dark:hover:text-sky-400 cursor-pointer pt-1"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Teacher Demo: Auto-Setup Clear Blue Burner</span>
                    </button>
                  )}
                </div>
              )}

              {/* ==================== PART 2: CLEAN WIRE & TEST SALTS ==================== */}
              {activePart === 'test' && (
                <div className="flex flex-col gap-3.5">
                  {!burnerMetrics.isReadyForTest && (
                    <div className="rounded-lg border border-amber-400 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/40 p-3 flex flex-col gap-2 text-xs">
                      <p className="font-semibold text-amber-950 dark:text-amber-100">
                        Your Bunsen burner is not tuned to a clear blue flame yet.
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActivePart('setup')}
                          className="px-2.5 py-1.5 rounded-md bg-white dark:bg-slate-900 border border-amber-400 text-amber-900 dark:text-amber-200 font-bold cursor-pointer"
                        >
                          Back to Burner Setup
                        </button>
                        <button
                          type="button"
                          onClick={handleQuickSetupBurner}
                          className="px-2.5 py-1.5 rounded-md bg-sky-600 text-white font-bold cursor-pointer"
                        >
                          Auto-Light Blue Flame
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Step A: 3-Step Wire Cleaning Protocol */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        A. Clean Nichrome Wire Loop
                      </span>
                      <span
                        className={`font-mono font-bold ${
                          wireCleanReady
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {wireCleanReady ? 'Clean & Dry ✓' : 'Required between salts'}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={handleDipDIWater}
                        className={`h-9 rounded-lg border inline-flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                          rinsedDI
                            ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300'
                            : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-800 dark:text-slate-200 hover:border-sky-400'
                        }`}
                      >
                        <Droplets className="w-3.5 h-3.5 text-sky-500" />
                        <span>1. DI H₂O</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleDipHCl}
                        className={`h-9 rounded-lg border inline-flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                          dippedHCl
                            ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300'
                            : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-800 dark:text-slate-200 hover:border-amber-400'
                        }`}
                      >
                        <FlaskConical className="w-3.5 h-3.5 text-amber-500" />
                        <span>2. 6M HCl</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleBurnWireClean}
                        className={`h-9 rounded-lg border inline-flex items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
                          wireCleanReady
                            ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                            : isWireBurningClean
                              ? 'border-amber-500 bg-amber-500 text-slate-950'
                              : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-800 dark:text-slate-200 hover:border-emerald-400'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>
                          {isWireBurningClean ? `${wireCleanProgress}%` : '3. Burn'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Step B: Pick a Salt Sample */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        B. Dip Wire Into a Salt Sample
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        7 Known + 2 Unknowns
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      {FLAME_TEST_SALTS.map((salt) => {
                        const isLoaded = loadedSalt?.id === salt.id;
                        const obs = observations.find((o) => o.sampleId === salt.id);
                        return (
                          <button
                            key={salt.id}
                            type="button"
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/x-flame-salt-id', salt.id);
                              e.dataTransfer.setData('text/plain', salt.id);
                              e.dataTransfer.effectAllowed = 'move';
                            }}
                            onClick={() => handleDipSalt(salt)}
                            title={`Click to dip wire into ${salt.displayFormula}, or drag directly into the flame`}
                            className={`relative flex flex-col items-center justify-center py-2 px-1.5 rounded-lg border text-center transition-colors cursor-grab active:cursor-grabbing ${
                              isLoaded
                                ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 ring-1 ring-sky-500 text-sky-950 dark:text-sky-100'
                                : salt.isUnknown
                                  ? 'border-amber-400/80 dark:border-amber-600/80 bg-amber-50/70 dark:bg-amber-950/30 hover:border-amber-500 text-amber-950 dark:text-amber-100'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] hover:border-sky-400 text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {obs && (
                              <span
                                className="w-2.5 h-2.5 rounded-full absolute top-1.5 right-1.5 border border-black/20"
                                style={{ backgroundColor: obs.colorHex }}
                                title={`Tested: ${obs.observedColor}`}
                              />
                            )}
                            <span className="text-sm font-extrabold font-mono leading-tight">
                              {salt.displayFormula}
                            </span>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                              {salt.isUnknown ? 'Unknown Salt' : salt.cation}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step C: Move Wire Into Flame (Drag on Bench, Click Flame, or Quick-Snap) */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        C. Move Wire Into Flame
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Drag on bench or quick-snap
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: 'base', label: 'Cool Base', sub: '~400°C' },
                          { id: 'inner-cone-tip', label: 'Hottest Cone', sub: '~1500°C ★' },
                          { id: 'outer-tip', label: 'Upper Flame', sub: '~950°C' },
                        ] as const
                      ).map((z) => {
                        const active = activeFlameZone === z.id;
                        const recommended =
                          z.id === 'inner-cone-tip' && loadedSalt !== null && !active;
                        return (
                          <button
                            key={z.id}
                            type="button"
                            onClick={() => handlePlaceWireInZone(z.id)}
                            className={`py-2 px-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                              active
                                ? 'border-emerald-500 bg-emerald-600 text-white'
                                : recommended
                                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/60'
                                  : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0A101E] text-slate-700 dark:text-slate-200 hover:border-sky-400'
                            }`}
                          >
                            <div className="text-xs font-bold leading-tight">{z.label}</div>
                            <div className="text-[10px] font-mono opacity-85 mt-0.5">{z.sub}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Spectral Observation Readout */}
                  {isLit && loadedSalt && activeFlameZone !== 'none' && (
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0A101E] p-3 flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-4 h-4 rounded-sm border border-slate-400/50 shrink-0"
                            style={{
                              backgroundColor: cobaltGlassOn
                                ? loadedSalt.cobaltGlassHex
                                : loadedSalt.flameMidHex,
                            }}
                          />
                          <span className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {loadedSalt.displayFormula}: {loadedSalt.flameColorName}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-bold tabular-nums text-sky-700 dark:text-sky-400 shrink-0">
                          {currentZoneTemp}°C ({currentZoneEfficiency}%)
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-600 dark:text-slate-400">
                        Dominant λ: {loadedSalt.dominantWavelengthNm}
                      </div>
                      {!loadedSalt.isUnknown && onOpenSpectraForElement && (
                        <button
                          type="button"
                          onClick={() => {
                            const el = ELEMENT_BY_NUMBER.get(loadedSalt.cationElementNumber);
                            if (el) onOpenSpectraForElement(el);
                          }}
                          className="self-start text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline cursor-pointer"
                        >
                          Open {loadedSalt.cation} atomic emission spectrum →
                        </button>
                      )}
                    </div>
                  )}

                  {/* Footer CTA to Unknowns */}
                  <button
                    type="button"
                    onClick={() => setActivePart('unknowns')}
                    className="mt-auto h-9 rounded-lg border border-sky-500 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-950/70 text-sky-800 dark:text-sky-300 text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <span>View Data Log &amp; Identify Unknowns A &amp; B</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* ==================== PART 3: DATA LOG & IDENTIFY UNKNOWNS A/B ==================== */}
              {activePart === 'unknowns' && (
                <div className="flex flex-col gap-3.5">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Part 3: Data Log &amp; Identify Unknowns
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                      Match <strong>Unknown A</strong> and <strong>Unknown B</strong> (bromide salts) to the flame colors of your known chloride salts.
                    </p>
                  </div>

                  {/* Recorded Observation Table */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        Recorded Flame Observations ({observations.length})
                      </span>
                      {observations.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setObservations([])}
                          className="text-xs text-slate-500 hover:text-rose-600 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>

                    {observations.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-3 text-xs text-slate-500 dark:text-slate-400 text-center">
                        No salts tested yet. Go to Part 2 to test known salts and Unknowns A &amp; B.
                      </div>
                    ) : (
                      <div className="max-h-[168px] overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                        {observations.map((entry) => (
                          <div
                            key={entry.sampleId}
                            className="px-2.5 py-1.5 bg-slate-50/70 dark:bg-[#0A101E] flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-3.5 h-3.5 rounded-sm border border-black/20 shrink-0"
                                style={{ backgroundColor: entry.colorHex }}
                              />
                              <span className="font-mono font-bold text-slate-900 dark:text-slate-100 shrink-0">
                                {entry.sampleLabel}
                              </span>
                              <span className="text-slate-600 dark:text-slate-300 truncate">
                                {entry.observedColor}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                              {entry.wavelengthNm}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Identify Unknown A */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="unknown-a-select" className="font-bold text-slate-900 dark:text-slate-100">
                        Unknown A Identity
                      </label>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {unknownAObs ? unknownAObs.observedColor : 'Not tested yet'}
                      </span>
                    </div>
                    <select
                      id="unknown-a-select"
                      value={guessA}
                      onChange={(e) => {
                        setGuessA(e.target.value);
                        setUnknownCheck(null);
                      }}
                      className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0A101E] text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="">Choose bromide salt for Unknown A…</option>
                      {UNKNOWN_IDENTIFICATION_CHOICES.map((c) => (
                        <option key={c.formula} value={c.formula}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Identify Unknown B */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="unknown-b-select" className="font-bold text-slate-900 dark:text-slate-100">
                        Unknown B Identity
                      </label>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {unknownBObs ? unknownBObs.observedColor : 'Not tested yet'}
                      </span>
                    </div>
                    <select
                      id="unknown-b-select"
                      value={guessB}
                      onChange={(e) => {
                        setGuessB(e.target.value);
                        setUnknownCheck(null);
                      }}
                      className="h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0A101E] text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="">Choose bromide salt for Unknown B…</option>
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
                    onClick={() =>
                      setUnknownCheck({
                        aCorrect: guessA === 'NaBr',
                        bCorrect: guessB === 'CuBr',
                      })
                    }
                    className="h-9 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-45 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                  >
                    Check Answers
                  </button>

                  {unknownCheck && (
                    <div
                      className={`rounded-lg border p-3 text-xs leading-relaxed flex flex-col gap-1.5 ${
                        unknownCheck.aCorrect && unknownCheck.bCorrect
                          ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
                          : 'border-amber-400 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-950 dark:text-amber-100'
                      }`}
                    >
                      <div className="font-bold text-sm">
                        {unknownCheck.aCorrect && unknownCheck.bCorrect
                          ? 'Correct — Both Unknowns Identified!'
                          : 'Check Your Observations'}
                      </div>
                      <p>
                        <strong>Unknown A:</strong>{' '}
                        {unknownCheck.aCorrect
                          ? 'Correct — NaBr (Sodium Bromide). Matches NaCl’s intense 589 nm golden-yellow flame.'
                          : 'Try testing Unknown A again in Part 2 and match its intense golden-yellow flame to the known salts.'}
                      </p>
                      <p>
                        <strong>Unknown B:</strong>{' '}
                        {unknownCheck.bCorrect
                          ? 'Correct — CuBr (Copper(I) Bromide). Matches CuCl₂’s vivid blue-green emerald flame.'
                          : 'Try testing Unknown B again in Part 2 and match its vivid blue-green flame to the known salts.'}
                      </p>
                      {unknownCheck.aCorrect && unknownCheck.bCorrect && (
                        <p className="pt-1 border-t border-emerald-300/60 dark:border-emerald-800/70 font-medium">
                          Key Idea: The metal cation (Na⁺, Cu⁺) produces the flame color when excited electrons drop to lower energy levels—changing Cl⁻ to Br⁻ does not change the emission color!
                        </p>
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setActivePart('test')}
                    className="text-xs font-semibold text-sky-700 dark:text-sky-400 hover:underline self-start cursor-pointer"
                  >
                    ← Back to Flame Testing Bench
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};
