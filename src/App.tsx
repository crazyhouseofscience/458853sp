/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Lock, Moon, Search, Sun } from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from './data/elements';
import { AccessGate } from './components/AccessGate';
import {
  ChemicalElement,
  GroupInfo,
  GroupProfileId,
  TrendPropertyKey,
} from './types/chemistry';
import { AtomicSpectraModule } from './components/AtomicSpectraModule';
import { EmissionTubesModule } from './components/EmissionTubesModule';
import { HydrogenQuantumModule } from './components/HydrogenQuantumModule';
import { QuantumModelModule } from './components/QuantumModelModule';
import { SpectroscopeModule } from './components/SpectroscopeModule';
import { WaveDualityModule } from './components/WaveDualityModule';
import { CoulombicAttractionLab } from './components/CoulombicAttractionLab';
import { PeriodAtomComparisonLab } from './components/PeriodAtomComparisonLab';
import { PeriodicTableModule, StudyLevel } from './components/PeriodicTableModule';
import { SearchModal } from './components/SearchModal';
import { TrendsLabModule } from './components/TrendsLabModule';

type AppModule =
  | 'table'
  | 'trends'
  | 'spectra'
  | 'tubes'
  | 'bohr'
  | 'waveDuality'
  | 'quantumModel'
  | 'coulomb'
  | 'periodCompare'
  | 'spectroscope';

export default function App() {
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [activeModule, setActiveModule] = useState<AppModule>('table');
  const [selectedElement, setSelectedElement] = useState<ChemicalElement>(
    () => ELEMENT_BY_NUMBER.get(6) ?? ELEMENTS[0]
  );
  const [activeGroupId, setActiveGroupId] = useState<GroupProfileId | null>(null);
  const [studyLevel, setStudyLevel] = useState<StudyLevel>('beginner');

  const [trendScope, setTrendScope] = useState<
    { mode: 'period' | 'group'; value: number } | undefined
  >(undefined);
  const [trendMetric, setTrendMetric] = useState<TrendPropertyKey | undefined>(undefined);

  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem('elementatlas-theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('elementatlas-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('elementatlas-theme', 'light');
    }
  }, [isDark]);

  useEffect(() => {
    if (!authToken) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      } else if (!isInput && e.key === '/') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authToken]);

  const handleInspectElement = (el: ChemicalElement) => {
    setSelectedElement(el);
    setActiveGroupId(null);
    setActiveModule('table');
  };

  const handleOpenSpectraForElement = (el: ChemicalElement) => {
    setSelectedElement(el);
    setActiveModule('spectra');
  };

  const handleSelectGroupFromSearch = (grp: GroupInfo) => {
    setActiveGroupId(grp.id);
    setActiveModule('table');
  };

  const handleOpenTrendsForScope = (
    mode: 'period' | 'group',
    value: number,
    metric?: TrendPropertyKey
  ) => {
    setTrendScope({ mode, value });
    if (metric) setTrendMetric(metric);
    setActiveModule('trends');
  };

  const navItems = [
    { id: 'table', label: 'Periodic Table', shortLabel: 'Table' },
    { id: 'trends', label: 'Periodic Trends', shortLabel: 'Trends' },
    { id: 'spectra', label: 'Atomic Spectra', shortLabel: 'Spectra' },
    { id: 'tubes', label: 'Emission Tubes', shortLabel: 'Tubes' },
    { id: 'bohr', label: 'Bohr', shortLabel: 'Bohr' },
    { id: 'waveDuality', label: 'Wave Duality', shortLabel: 'Wave' },
    { id: 'quantumModel', label: 'Quantum Model', shortLabel: 'Quantum' },
    { id: 'coulomb', label: 'Coulombic Lab', shortLabel: 'Coulomb' },
    { id: 'periodCompare', label: '3D Atom Compare', shortLabel: '3D Compare' },
    { id: 'spectroscope', label: 'Spectroscope', shortLabel: 'Scope' },
  ] as const;

  if (!authToken) {
    return (
      <AccessGate
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onUnlock={(token) => setAuthToken(token)}
      />
    );
  }

  return (
    <div className="h-dvh w-screen overflow-hidden flex flex-col bg-[#F5F7FB] dark:bg-[#080C15] text-slate-900 dark:text-slate-100 transition-colors">
      {/* Subtle 2px Visible-Spectrum Optical Accent */}
      <div className="h-[2px] w-full shrink-0 prism-hairline" aria-hidden="true" />

      {/* Top Bar Contract: Strict 3-zone single row */}
      <header className="shrink-0 bg-white/95 dark:bg-[#0F1624]/95 backdrop-blur-xs border-b border-slate-200/90 dark:border-slate-800">
        <div className="w-full px-3 sm:px-5 h-11 flex items-center justify-between gap-4">
          {/* Zone 1: Wordmark */}
          <button
            type="button"
            onClick={() => setActiveModule('table')}
            className="inline-flex items-center gap-1.5 text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500 cursor-pointer"
          >
            <span>
              Element<span className="text-indigo-600 dark:text-cyan-400">Atlas</span>
            </span>
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-2.5 lg:gap-4 text-xs lg:text-sm font-medium"
          >
            {navItems.map((item) => {
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveModule(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-indigo-500 cursor-pointer ${
                    active
                      ? 'border-indigo-600 dark:border-cyan-400 text-indigo-700 dark:text-cyan-300 font-bold'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Global Actions (Theme + Find Element) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((prev) => !prev)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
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

            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              title="Find Element (/ or Cmd+K)"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 text-xs sm:text-sm font-semibold shadow-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Find Element</span>
            </button>
          </div>
        </div>

        {/* Mobile compact nav strip */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden border-t border-slate-100 dark:border-slate-800 px-2 py-1 flex items-center justify-between gap-1"
        >
          {navItems.map((item) => {
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`flex-1 py-1 px-1 rounded-md text-[10px] font-semibold whitespace-nowrap truncate transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Zero-Scrollbar Full-Viewport Center Stage Container */}
      <main className="flex-1 min-h-0 w-full overflow-hidden">
        {activeModule === 'table' && (
          <PeriodicTableModule
            selectedElement={selectedElement}
            onSelectElement={(el) => setSelectedElement(el)}
            activeGroupId={activeGroupId}
            onSelectGroupId={(id) => setActiveGroupId(id)}
            studyLevel={studyLevel}
            onChangeStudyLevel={setStudyLevel}
            onOpenTrendsForScope={handleOpenTrendsForScope}
            onOpenSpectraForElement={handleOpenSpectraForElement}
            onOpenQuantumForElement={(el) => {
              setSelectedElement(el);
              setActiveModule('quantumModel');
            }}
            isDark={isDark}
          />
        )}

        {activeModule === 'trends' && (
          <TrendsLabModule
            initialScope={trendScope}
            initialMetric={trendMetric}
            selectedElement={selectedElement}
            onInspectElementInTable={handleInspectElement}
            onOpenSpectraForElement={handleOpenSpectraForElement}
            isDark={isDark}
          />
        )}

        {activeModule === 'spectra' && (
          <AtomicSpectraModule
            selectedElement={selectedElement}
            onSelectElement={(el) => setSelectedElement(el)}
            onInspectElementInTable={handleInspectElement}
            onOpenTrendsForElement={(el) =>
              handleOpenTrendsForScope('period', el.period, 'ionizationEnergy')
            }
            onOpenEmissionTubes={() => setActiveModule('tubes')}
            onOpenHydrogenQuantum={() => setActiveModule('bohr')}
          />
        )}

        {activeModule === 'tubes' && (
          <EmissionTubesModule
            selectedElement={selectedElement}
            onSelectElement={(el) => setSelectedElement(el)}
            onOpenSpectraForElement={handleOpenSpectraForElement}
            onInspectElementInTable={handleInspectElement}
            onOpenHydrogenQuantum={() => setActiveModule('bohr')}
          />
        )}

        {activeModule === 'bohr' && (
          <HydrogenQuantumModule
            onOpenSpectraForElement={handleOpenSpectraForElement}
            onInspectElementInTable={handleInspectElement}
          />
        )}

        {activeModule === 'waveDuality' && (
          <WaveDualityModule
            onOpenQuantumModel={() => setActiveModule('quantumModel')}
          />
        )}

        {activeModule === 'quantumModel' && (
          <QuantumModelModule
            selectedElement={selectedElement}
            onSelectElement={(el) => setSelectedElement(el)}
            onOpenBohrModule={() => setActiveModule('bohr')}
            onOpenWaveDualityModule={() => setActiveModule('waveDuality')}
            isDark={isDark}
          />
        )}

        {activeModule === 'coulomb' && (
          <CoulombicAttractionLab
            selectedElement={selectedElement}
            onInspectElementInTable={handleInspectElement}
            isDark={isDark}
          />
        )}

        {activeModule === 'periodCompare' && (
          <PeriodAtomComparisonLab
            selectedElement={selectedElement}
            onInspectElementInTable={handleInspectElement}
            isDark={isDark}
          />
        )}

        {activeModule === 'spectroscope' && <SpectroscopeModule />}
      </main>

      {/* Command Search Modal */}
      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectElement={(el) =>
          activeModule === 'spectra'
            ? handleOpenSpectraForElement(el)
            : handleInspectElement(el)
        }
        onSelectGroup={handleSelectGroupFromSearch}
      />

      {/* Document Attribution & Lock Footer */}
      <footer className="shrink-0 border-t border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#0B101B] px-3 sm:px-5 h-6 flex items-center justify-between gap-4 text-[11px] text-slate-600 dark:text-slate-300">
        <span className="truncate">
          Designed by Keith Chapman 2026 v2.0 using Google AI Studio
        </span>
        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline font-mono text-slate-400 dark:text-slate-500">
            ElementAtlas v2.0
          </span>
          <button
            type="button"
            onClick={() => setAuthToken(null)}
            title="Lock workspace"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#131B2C] hover:bg-slate-100 dark:hover:bg-[#1C2740] text-[11px] font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Lock className="w-3 h-3 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>Lock</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
