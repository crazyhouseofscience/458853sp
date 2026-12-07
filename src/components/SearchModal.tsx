import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X, ArrowRight } from 'lucide-react';
import { ELEMENTS } from '../data/elements';
import { CATEGORY_META, GROUPS_INFO } from '../data/groups';
import { ChemicalElement, GroupInfo } from '../types/chemistry';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectElement: (element: ChemicalElement) => void;
  onSelectGroup?: (group: GroupInfo) => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({
  isOpen,
  onClose,
  onSelectElement,
  onSelectGroup,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isOpen]);

  const { elementMatches, groupMatches } = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      // Quick popular reference elements when empty
      const featuredNums = [1, 6, 10, 11, 29, 80];
      return {
        elementMatches: ELEMENTS.filter((e) => featuredNums.includes(e.number)),
        groupMatches: GROUPS_INFO.slice(0, 2),
      };
    }

    const numericQ = Number(q);
    const isNum = !Number.isNaN(numericQ) && Number.isInteger(numericQ) && q !== '';

    const elMatches = ELEMENTS.filter((el) => {
      if (isNum && el.number === numericQ) return true;
      if (el.symbol.toLowerCase() === q) return true;
      if (el.name.toLowerCase().includes(q)) return true;
      if (el.symbol.toLowerCase().includes(q)) return true;
      if (CATEGORY_META[el.category].label.toLowerCase().includes(q)) return true;
      if (String(el.number).startsWith(q)) return true;
      return false;
    })
      .sort((a, b) => {
        const aExact = a.symbol.toLowerCase() === q || a.name.toLowerCase() === q || a.number === numericQ;
        const bExact = b.symbol.toLowerCase() === q || b.name.toLowerCase() === q || b.number === numericQ;
        if (aExact && !bExact) return -1;
        if (!aExact && bExact) return 1;
        return a.number - b.number;
      })
      .slice(0, 6);

    const grpMatches = GROUPS_INFO.filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        g.familyName.toLowerCase().includes(q) ||
        g.numberLabel.toLowerCase().includes(q)
    ).slice(0, 2);

    return { elementMatches: elMatches, groupMatches: grpMatches };
  }, [query]);

  const totalItems = elementMatches.length + (onSelectGroup ? groupMatches.length : 0);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (totalItems === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalItems) % totalItems);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (activeIndex < elementMatches.length) {
        onSelectElement(elementMatches[activeIndex]);
        onClose();
      } else if (onSelectGroup) {
        const grp = groupMatches[activeIndex - elementMatches.length];
        if (grp) {
          onSelectGroup(grp);
          onClose();
        }
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-xs pt-12 sm:pt-20 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Search elements and chemical groups"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-700/80">
          <Search className="w-5 h-5 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by element name, symbol, atomic number, or group (e.g., Fluorine, Au, 17, Halogens)..."
            aria-label="Search elements or groups"
            className="w-full bg-transparent text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1 text-xs font-mono text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            Esc
          </button>
        </div>

        <div className="overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80">
          {elementMatches.length === 0 && groupMatches.length === 0 ? (
            <div className="py-12 px-6 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No elements or groups matched “{query}”
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Try an atomic number (1–118), symbol (Fe, Cl), or family (Noble Gases).
              </p>
            </div>
          ) : (
            <>
              {elementMatches.length > 0 && (
                <div className="p-2">
                  <div className="px-3 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    {query.trim() ? 'Matching Elements' : 'Quick Access Elements'}
                  </div>
                  <div className="space-y-0.5">
                    {elementMatches.map((el, idx) => {
                      const isActive = idx === activeIndex;
                      const cat = CATEGORY_META[el.category];
                      return (
                        <button
                          key={el.number}
                          type="button"
                          onClick={() => {
                            onSelectElement(el);
                            onClose();
                          }}
                          onMouseEnter={() => setActiveIndex(idx)}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                            isActive
                              ? 'bg-indigo-50 dark:bg-cyan-950/50 text-slate-900 dark:text-slate-100'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`w-10 h-10 rounded-lg border flex flex-col items-center justify-center shrink-0 font-mono ${cat.tileClasses}`}
                            >
                              <span className="text-[10px] leading-none opacity-75">{el.number}</span>
                              <span className="text-sm font-bold leading-tight">{el.symbol}</span>
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold truncate">{el.name}</div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {cat.label} · Period {el.period}
                                {el.group ? ` · Group ${el.group}` : ''} · {el.atomicMass} u
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {el.electronegativity !== null && (
                              <span className="hidden sm:inline">EN {el.electronegativity.toFixed(2)}</span>
                            )}
                            <ArrowRight className="w-4 h-4 text-slate-400" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {onSelectGroup && groupMatches.length > 0 && (
                <div className="p-2">
                  <div className="px-3 py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Chemical Groups
                  </div>
                  <div className="space-y-0.5">
                    {groupMatches.map((grp, gIdx) => {
                      const flatIdx = elementMatches.length + gIdx;
                      const isActive = flatIdx === activeIndex;
                      return (
                        <button
                          key={String(grp.id)}
                          type="button"
                          onClick={() => {
                            onSelectGroup(grp);
                            onClose();
                          }}
                          onMouseEnter={() => setActiveIndex(flatIdx)}
                          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                            isActive
                              ? 'bg-indigo-50 dark:bg-cyan-950/50 text-slate-900 dark:text-slate-100'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">
                              {grp.name}: {grp.familyName}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              Valence {grp.valenceConfig} · Oxidation {grp.typicalOxidation}
                            </div>
                          </div>
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Use ↑ ↓ arrows to navigate, Enter to select</span>
          <span className="font-mono">118 Elements Indexed</span>
        </div>
      </div>
    </div>
  );
};
