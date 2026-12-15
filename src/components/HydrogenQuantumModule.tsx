import React, { useState } from 'react';
import {
  Atom,
  BookOpen,
  Moon,
  PanelLeft,
  PanelRight,
  Sparkles,
  Sun,
} from 'lucide-react';
import { ELEMENTS } from '../data/elements';
import {
  ALL_HYDROGEN_TRANSITIONS,
  ATOMIC_MODELS,
  AtomicModelId,
} from '../data/hydrogenQuantum';
import { ChemicalElement } from '../types/chemistry';
import { HydrogenQuantumLab } from './HydrogenQuantumLab';
import { SlideDrawer } from './SlideDrawer';

interface HydrogenQuantumModuleProps {
  onOpenSpectraForElement: (el: ChemicalElement) => void;
  onInspectElementInTable: (el: ChemicalElement) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

export const HydrogenQuantumModule: React.FC<HydrogenQuantumModuleProps> = ({
  onOpenSpectraForElement,
  isDark,
  onToggleTheme,
}) => {
  const [selectedModel, setSelectedModel] = useState<AtomicModelId>('bohr');
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);
  const [rightTab, setRightTab] = useState<'models' | 'lines'>('models');

  const hydrogen = ELEMENTS[0];

  return (
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2">
      {/* Slim Toolbar Strip */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setLeftOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192A] hover:bg-indigo-50 dark:hover:bg-[#182238] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PanelLeft className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
            <span>Formulas &amp; Rules</span>
          </button>

          <div className="min-w-0 flex items-center gap-2">
            <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 truncate">
              Bohr Model &amp; Quantized Excitation
            </h1>
            <span className="hidden lg:inline text-xs font-mono text-slate-500 dark:text-slate-300 truncate">
              · Hydrogen 1s¹ Shells &amp; Spectral Series
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenSpectraForElement(hydrogen)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192A] hover:bg-indigo-50 dark:hover:bg-[#182238] text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
            <span>Spectrometer</span>
          </button>

          <button
            type="button"
            onClick={() => setRightOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192A] hover:bg-indigo-50 dark:hover:bg-[#182238] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Models &amp; Transitions</span>
            <PanelRight className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#11192A] hover:bg-slate-50 dark:hover:bg-[#182238] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

      {/* Center Stage: Full Hydrogen Quantum Lab */}
      <HydrogenQuantumLab
        selectedModel={selectedModel}
        onSelectModel={(m) => setSelectedModel(m)}
      />

      {/* LEFT SLIDE DRAWER: Quantum Equations & Selection Rules */}
      <SlideDrawer
        isOpen={leftOpen}
        onClose={() => setLeftOpen(false)}
        side="left"
        title="Hydrogen Quantum Physics"
        subtitle="Quantized energy, series & selection rules"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 text-xs">
          <div className="space-y-2.5">
            <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-700/80 p-2.5 space-y-1 font-mono text-xs">
              <div className="font-sans font-semibold text-slate-900 dark:text-slate-100">
                Core Quantized Photon Equations
              </div>
              <div className="text-indigo-700 dark:text-cyan-400">ΔE = E_upper − E_lower = hν = hc / λ</div>
              <div className="text-slate-600 dark:text-slate-300">Eₙ(H) = −13.598 eV / n²</div>
              <div className="text-slate-600 dark:text-slate-300">1 / λ = R_H (1/n₁² − 1/n₂²)</div>
              <div className="text-slate-500 dark:text-slate-400">R_H = 1.09678×10⁷ m⁻¹ · hc = 1239.84 eV·nm</div>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Why Light Must Match Exact ΔE
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                An electron cannot sit between energy levels. If a photon has too little or non-matching energy (e.g., visible 1.89 eV hitting n=1 ground state needing 10.20 eV), it passes straight through unabsorbed.
              </p>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1 text-[11px]">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Hydrogen Spectral Series
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                <strong>Lyman (n → 1):</strong> Ultraviolet (91–122 nm)
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                <strong>Balmer (n → 2):</strong> Visible (365–656 nm)
              </div>
              <div className="text-slate-600 dark:text-slate-300">
                <strong>Paschen (n → 3):</strong> Infrared (&gt; 820 nm)
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1 text-[11px]">
              <div className="font-semibold text-slate-900 dark:text-slate-100">
                Quantum Selection Rule (Schrödinger)
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Electric dipole transitions obey <strong>Δl = ±1</strong>, which is why a ground 1s (l=0) electron excites cleanly into 2p or 3p (l=1) orbital lobes!
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-indigo-50 dark:bg-cyan-950/40 border border-indigo-200 dark:border-sky-900 p-2.5 text-[11px] text-indigo-900 dark:text-cyan-200 flex items-start gap-2">
            <BookOpen className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Tip: Try firing UV Light at n=1 Ground with Cascade Return enabled to watch UV excitation create visible Balmer emission!
            </span>
          </div>
        </div>
      </SlideDrawer>

      {/* RIGHT SLIDE DRAWER: 6 Atomic Models & Hydrogen Transition Table */}
      <SlideDrawer
        isOpen={rightOpen}
        onClose={() => setRightOpen(false)}
        side="right"
        title={rightTab === 'models' ? 'Evolution of the Atom' : 'Hydrogen Transitions'}
        subtitle={
          rightTab === 'models'
            ? 'Compare classical vs quantized models'
            : 'Exact Lyman, Balmer & Paschen jumps'
        }
        widthClass="w-[320px] sm:w-[390px]"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2.5 text-xs">
          <div className="shrink-0 grid grid-cols-2 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setRightTab('models')}
              className={`py-1 rounded-md text-xs font-semibold transition-colors ${
                rightTab === 'models'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              6 Atomic Models
            </button>
            <button
              type="button"
              onClick={() => setRightTab('lines')}
              className={`py-1 rounded-md text-xs font-semibold transition-colors ${
                rightTab === 'lines'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              H Transitions
            </button>
          </div>

          {rightTab === 'models' ? (
            <div className="flex-1 min-h-0 flex flex-col justify-between gap-1.5">
              {ATOMIC_MODELS.map((m) => {
                const active = selectedModel === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedModel(m.id)}
                    className={`w-full text-left p-2 rounded-lg border transition-colors ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 dark:bg-cyan-950/50'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 dark:text-slate-100 text-[11px] flex items-center gap-1.5">
                        <Atom className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400 shrink-0" />
                        {m.name}
                      </span>
                      <span className="font-mono text-[10px] text-indigo-700 dark:text-cyan-400">
                        {m.supportsQuantizedJumps ? 'Quantized' : 'Pre-Quantum'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                      {m.summary}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div className="space-y-1.5">
                <div className="grid grid-cols-12 gap-1 px-2 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 font-semibold text-[11px] text-slate-600 dark:text-slate-300">
                  <span className="col-span-4">Transition</span>
                  <span className="col-span-3">Series</span>
                  <span className="col-span-2 text-right">λ (nm)</span>
                  <span className="col-span-3 text-right">ΔE (eV)</span>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {ALL_HYDROGEN_TRANSITIONS.map((t) => (
                    <div
                      key={t.label}
                      className="grid grid-cols-12 gap-1 px-2 py-1 items-center font-mono tabular-nums text-[11px]"
                    >
                      <span className="col-span-4 font-semibold text-slate-900 dark:text-slate-100">
                        n={t.lowerN}↔{t.upperN}
                      </span>
                      <span className="col-span-3 font-sans text-slate-600 dark:text-slate-400">
                        {t.series} ({t.band})
                      </span>
                      <span className="col-span-2 text-right text-slate-700 dark:text-slate-300">
                        {t.wavelengthNm >= 1000 ? t.wavelengthNm.toFixed(0) : t.wavelengthNm.toFixed(1)}
                      </span>
                      <span className="col-span-3 text-right text-indigo-700 dark:text-cyan-400 font-semibold">
                        {t.deltaEv.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-lg bg-slate-50 dark:bg-[#080C15] border border-slate-200 dark:border-slate-700/80 p-2 text-xs text-slate-600 dark:text-slate-300">
                Click any upper energy rung (n=2..5) on the Energy Level Diagram to fire that exact transition wavelength.
              </div>
            </>
          )}
        </div>
      </SlideDrawer>
    </div>
  );
};
