/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Lock, Moon, Search, Sun } from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from './data/elements';
import { CATEGORY_META } from './data/groups';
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
import { PeriodicTableModule, StudyLevel } from './components/PeriodicTableModule';
import { SearchModal } from './components/SearchModal';
import { TrendsLabModule } from './components/TrendsLabModule';

type AppModule =
  | 'table'
  | 'trends'
  | 'spectra'
  | 'tubes'
  | 'bohr'
  | 'quantumModel'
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
  const [inlineQuery, setInlineQuery] = useState('');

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

  const inlineMatches = React.useMemo(() => {
    const q = inlineQuery.trim().toLowerCase();
    if (!q) return [];
    const numericQ = Number(q);
    return ELEMENTS.filter(
      (el) =>
        el.number === numericQ ||
        el.symbol.toLowerCase().includes(q) ||
        el.name.toLowerCase().includes(q)
    ).slice(0, 6);
  }, [inlineQuery]);

  const handleInspectElement = (el: ChemicalElement) => {
    setSelectedElement(el);
    setActiveGroupId(null);
    setActiveModule('table');
    setInlineQuery('');
  };

  const handleOpenSpectraForElement = (el: ChemicalElement) => {
    setSelectedElement(el);
    setActiveModule('spectra');
    setInlineQuery('');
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
    { id: 'table', label: 'Periodic Table' },
    { id: 'trends', label: 'Periodic Trends' },
    { id: 'spectra', label: 'Atomic Spectra' },
    { id: 'tubes', label: 'Emission Tubes' },
    { id: 'bohr', label: 'Bohr' },
    { id: 'quantumModel', label: 'Quantum Model' },
    { id: 'spectroscope', label: 'Spectroscope' },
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
            className="hidden md:flex items-center gap-3.5 lg:gap-5 text-xs lg:text-sm font-medium"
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

          {/* Zone 3: Primary Action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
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
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Slim Workspace Utility Strip: Quick Jump + Active Element + Theme Switch (hidden on Bohr, Quantum Model, and Spectroscope to maximize viewport height) */}
      {activeModule !== 'bohr' && activeModule !== 'quantumModel' && activeModule !== 'spectroscope' && (
        <div className="shrink-0 border-b border-slate-200/80 dark:border-slate-800 bg-slate-100/80 dark:bg-[#0B101B]">
          <div className="w-full px-3 sm:px-5 h-8 flex items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[180px] max-w-sm">
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-white dark:bg-[#131B2C] border border-slate-200 dark:border-slate-700/80 focus-within:border-indigo-500">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && inlineMatches.length > 0) {
                      if (activeModule === 'spectra' || activeModule === 'tubes') {
                        setSelectedElement(inlineMatches[0]);
                        setInlineQuery('');
                      } else {
                        handleInspectElement(inlineMatches[0]);
                      }
                    } else if (e.key === 'Escape') {
                      setInlineQuery('');
                    }
                  }}
                  placeholder="Quick jump: Hydrogen, Au, 17..."
                  aria-label="Quick element search"
                  className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
                />
                <span className="hidden sm:inline text-xs font-mono text-slate-400 shrink-0">
                  /
                </span>
              </div>

              {inlineMatches.length > 0 && (
                <div
                  role="listbox"
                  aria-label="Quick element suggestions"
                  className="absolute left-0 right-0 mt-1 z-50 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700 rounded-xl shadow-lg overflow-hidden divide-y divide-slate-100 dark:divide-slate-800"
                >
                  {inlineMatches.map((el) => (
                    <button
                      key={el.number}
                      type="button"
                      role="option"
                      aria-selected={el.number === selectedElement.number}
                      onClick={() => {
                        if (activeModule === 'spectra' || activeModule === 'tubes') {
                          setSelectedElement(el);
                          setInlineQuery('');
                        } else {
                          handleInspectElement(el);
                        }
                      }}
                      className="w-full px-3 py-2 flex items-center justify-between text-left text-xs hover:bg-indigo-50 dark:hover:bg-[#182238] transition-colors"
                    >
                      <span className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                        <span
                          className={`w-5 h-5 rounded border flex items-center justify-center font-mono text-[11px] font-bold ${
                            CATEGORY_META[el.category].tileClasses
                          }`}
                        >
                          {el.symbol}
                        </span>
                        <span>{el.name}</span>
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-300">
                        Z={el.number}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 ml-auto shrink-0">
              <button
                type="button"
                onClick={() => setActiveModule('table')}
                className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              >
                <span>Active:</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {selectedElement.symbol} ({selectedElement.number}) · {selectedElement.name}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsDark((prev) => !prev)}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#131B2C] hover:bg-slate-50 dark:hover:bg-[#182238] text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
          </div>
        </div>
      )}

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
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
          />
        )}

        {activeModule === 'quantumModel' && (
          <QuantumModelModule
            selectedElement={selectedElement}
            onSelectElement={(el) => setSelectedElement(el)}
            onReturnToPeriodicTable={() => setActiveModule('table')}
            onOpenBohrModule={() => setActiveModule('bohr')}
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
          />
        )}

        {activeModule === 'spectroscope' && (
          <SpectroscopeModule
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
          />
        )}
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
