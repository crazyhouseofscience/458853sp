import React, { useMemo, useState } from 'react';
import { Box } from 'lucide-react';
import { ChemicalElement } from '../types/chemistry';

interface BohrDiagramProps {
  element: ChemicalElement;
  size?: number;
  compact?: boolean;
  showSubshells?: boolean;
  onOpen3DAtom?: () => void;
}

const SHELL_LETTERS = ['K', 'L', 'M', 'N', 'O', 'P', 'Q'];

const NOBLE_CORE_EXPANSIONS: Record<string, string> = {
  '[He]': '1s²',
  '[Ne]': '1s² 2s² 2p⁶',
  '[Ar]': '1s² 2s² 2p⁶ 3s² 3p⁶',
  '[Kr]': '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶',
  '[Xe]': '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 5s² 5p⁶',
  '[Rn]': '1s² 2s² 2p⁶ 3s² 3p⁶ 3d¹⁰ 4s² 4p⁶ 4d¹⁰ 4f¹⁴ 5s² 5p⁶ 5d¹⁰ 6s² 6p⁶',
};

function expandElectronConfig(config: string): string[] {
  let expanded = config;
  for (const [core, full] of Object.entries(NOBLE_CORE_EXPANSIONS)) {
    if (expanded.startsWith(core)) {
      expanded = expanded.replace(core, full);
      break;
    }
  }
  return expanded.trim().split(/\s+/);
}

interface ElectronPlacement {
  x: number;
  y: number;
  paired: boolean;
}

/**
 * Places electrons statically in textbook Bohr shell-filling / pairing order:
 * - n=1 (max 2): fills top 12 o'clock singly, then pairs at 12 o'clock (or opposite in ultra-compact).
 * - Shells with <= 8 electrons: Hund-style filling at the 4 cardinal positions (N, E, S, W) first,
 *   then pairing cleanly at N, E, S, W for electrons 5–8.
 * - Shells with 9–18 electrons: 9 orbital stations starting at 12 o'clock, filling singly then pairing.
 * - Shells with 19–32 electrons: 16 orbital stations starting at 12 o'clock, filling singly then pairing.
 */
function computeFillingPositions(
  electronCount: number,
  shellIndex: number,
  radius: number,
  center: number,
  compact: boolean
): ElectronPlacement[] {
  if (electronCount <= 0) return [];

  // Pair angular separation scales cleanly so paired dots sit visibly side-by-side without overlapping
  const pairOffsetRad = Math.min(0.24, Math.max(0.085, (compact ? 4.4 : 6.4) / Math.max(radius, 14)));

  if (shellIndex === 0) {
    // K shell (n=1, capacity 2): 1s¹ at top, 1s² as top spin-pair
    if (electronCount === 1) {
      return [{ x: center, y: center - radius, paired: false }];
    }
    const offset = compact ? 0.22 : 0.19;
    return [
      {
        x: center + radius * Math.cos(-Math.PI / 2 - offset),
        y: center + radius * Math.sin(-Math.PI / 2 - offset),
        paired: true,
      },
      {
        x: center + radius * Math.cos(-Math.PI / 2 + offset),
        y: center + radius * Math.sin(-Math.PI / 2 + offset),
        paired: true,
      },
    ];
  }

  // Standard 8-electron octet / Hund cardinal filling (N -> E -> S -> W, then pair N -> E -> S -> W)
  if (electronCount <= 8) {
    const stations = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    const stationCounts = [0, 0, 0, 0];
    for (let i = 0; i < electronCount; i++) {
      stationCounts[i % 4] += 1;
    }

    const result: ElectronPlacement[] = [];
    for (let s = 0; s < 4; s++) {
      const countAtStation = stationCounts[s];
      const baseAngle = stations[s];
      if (countAtStation === 1) {
        result.push({
          x: center + radius * Math.cos(baseAngle),
          y: center + radius * Math.sin(baseAngle),
          paired: false,
        });
      } else if (countAtStation === 2) {
        result.push({
          x: center + radius * Math.cos(baseAngle - pairOffsetRad),
          y: center + radius * Math.sin(baseAngle - pairOffsetRad),
          paired: true,
        });
        result.push({
          x: center + radius * Math.cos(baseAngle + pairOffsetRad),
          y: center + radius * Math.sin(baseAngle + pairOffsetRad),
          paired: true,
        });
      }
    }
    return result;
  }

  // Larger inner shells: 18-capacity (9 stations) or 32-capacity (16 stations)
  const totalStations = electronCount <= 18 ? 9 : 16;
  const stationCounts = new Array<number>(totalStations).fill(0);
  for (let i = 0; i < electronCount; i++) {
    stationCounts[i % totalStations] += 1;
  }

  const tightPairOffset = Math.min(0.11, 3.6 / Math.max(radius, 18));
  const result: ElectronPlacement[] = [];

  for (let s = 0; s < totalStations; s++) {
    const countAtStation = stationCounts[s];
    if (countAtStation === 0) continue;
    const baseAngle = -Math.PI / 2 + (s / totalStations) * Math.PI * 2;
    if (countAtStation === 1) {
      result.push({
        x: center + radius * Math.cos(baseAngle),
        y: center + radius * Math.sin(baseAngle),
        paired: false,
      });
    } else {
      result.push({
        x: center + radius * Math.cos(baseAngle - tightPairOffset),
        y: center + radius * Math.sin(baseAngle - tightPairOffset),
        paired: true,
      });
      result.push({
        x: center + radius * Math.cos(baseAngle + tightPairOffset),
        y: center + radius * Math.sin(baseAngle + tightPairOffset),
        paired: true,
      });
    }
  }

  return result;
}

export const BohrDiagram: React.FC<BohrDiagramProps> = ({
  element,
  size = 186,
  compact = false,
  showSubshells = true,
  onOpen3DAtom,
}) => {
  const [activeShellIdx, setActiveShellIdx] = useState<number | null>(null);

  const effectiveShellIdx =
    activeShellIdx !== null && activeShellIdx < element.shells.length
      ? activeShellIdx
      : element.shells.length - 1;

  const subshellsByShell = useMemo(() => {
    const tokens = expandElectronConfig(element.electronConfig);
    const grouped: Record<number, string[]> = {};
    tokens.forEach((tok) => {
      const n = Number(tok.charAt(0));
      if (!Number.isNaN(n)) {
        if (!grouped[n]) grouped[n] = [];
        grouped[n].push(tok);
      }
    });
    return grouped;
  }, [element.electronConfig]);

  const center = size / 2;
  const maxShells = Math.max(element.shells.length, 1);
  const nucleusRadius = compact ? Math.max(10, Math.round(size * 0.14)) : 18;
  const maxRadius = size / 2 - (compact ? 6 : 10);
  const shellStep = (maxRadius - nucleusRadius - (compact ? 4 : 8)) / maxShells;

  const activeN = effectiveShellIdx + 1;
  const activeCount = element.shells[effectiveShellIdx] ?? 0;
  const maxCapacity = 2 * activeN * activeN;
  const isValence = effectiveShellIdx === element.shells.length - 1;
  const activeSubshells = subshellsByShell[activeN] ?? [];

  const valenceElectrons = element.shells[element.shells.length - 1] ?? 0;
  const valenceUnpaired =
    element.shells.length === 1
      ? valenceElectrons === 1
        ? 1
        : 0
      : valenceElectrons <= 4
        ? valenceElectrons
        : valenceElectrons <= 8
          ? 8 - valenceElectrons
          : null;

  return (
    <div
      className={
        compact
          ? 'inline-flex items-center justify-center'
          : 'w-full flex flex-col items-center space-y-2.5'
      }
    >
      {/* Header Row: Filling Mode Badge + Optional 3D Shortcut */}
      {!compact && (
        <div className="w-full flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-slate-600 dark:text-slate-300">
            Static Shell Filling ·{' '}
            <span className="font-mono font-semibold text-indigo-700 dark:text-cyan-400">
              {valenceElectrons} valence e⁻
            </span>
          </span>

          {onOpen3DAtom && (
            <button
              type="button"
              onClick={onOpen3DAtom}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Box className="w-3 h-3" aria-hidden="true" />
              <span>3D Atom</span>
            </button>
          )}
        </div>
      )}

      {/* Static Bohr Shell-Filling SVG Model */}
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={`Static Bohr electron shell-filling diagram of ${element.name} showing shells ${element.shells.join(', ')}`}
        className="select-none overflow-visible"
      >
        <defs>
          <radialGradient id={`nucleus-grad-${element.number}`} cx="38%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#0284C7" />
            <stop offset="100%" stopColor="#0F172A" />
          </radialGradient>
        </defs>

        {element.shells.map((electronCount, shellIdx) => {
          const r = nucleusRadius + 8 + (shellIdx + 1) * shellStep - shellStep * 0.35;
          const isOuterShell = shellIdx === element.shells.length - 1;
          const isInspected = shellIdx === effectiveShellIdx;
          const placements = computeFillingPositions(
            electronCount,
            shellIdx,
            r,
            center,
            compact
          );

          return (
            <g
              key={`shell-${shellIdx}`}
              onClick={() =>
                setActiveShellIdx((prev) => (prev === shellIdx ? null : shellIdx))
              }
              className="cursor-pointer"
            >
              <circle
                cx={center}
                cy={center}
                r={r}
                fill="none"
                stroke="transparent"
                strokeWidth={Math.max(shellStep * 0.75, 10)}
              />

              <circle
                cx={center}
                cy={center}
                r={r}
                fill="none"
                stroke="currentColor"
                strokeWidth={isInspected ? 2 : isOuterShell ? 1.4 : 1}
                strokeDasharray={isInspected || isOuterShell ? undefined : '2 3'}
                className={
                  isInspected
                    ? 'text-indigo-600 dark:text-cyan-400 transition-colors'
                    : isOuterShell
                      ? 'text-indigo-500/60 dark:text-cyan-400/50'
                      : 'text-slate-300 dark:text-slate-700'
                }
              />

              {placements.map((pos, eIdx) => (
                <circle
                  key={`e-${shellIdx}-${eIdx}`}
                  cx={pos.x}
                  cy={pos.y}
                  r={
                    compact
                      ? isOuterShell
                        ? 2.4
                        : 1.8
                      : isInspected
                        ? 3.9
                        : isOuterShell
                          ? 3.3
                          : 2.5
                  }
                  className={
                    isOuterShell
                      ? pos.paired
                        ? 'fill-indigo-600 dark:fill-cyan-300'
                        : 'fill-amber-500 dark:fill-amber-400'
                      : isInspected
                        ? 'fill-indigo-600 dark:fill-cyan-400'
                        : 'fill-slate-500 dark:fill-slate-400'
                  }
                />
              ))}
            </g>
          );
        })}

        {/* Nucleus */}
        <circle
          cx={center}
          cy={center}
          r={nucleusRadius}
          fill={`url(#nucleus-grad-${element.number})`}
        />
        <text
          x={center}
          y={compact ? center : center - 2}
          textAnchor="middle"
          dominantBaseline="central"
          className={`fill-white font-bold ${compact ? 'text-[10px]' : 'text-xs'}`}
        >
          {element.symbol}
        </text>
        {!compact && (
          <text
            x={center}
            y={center + 9}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-sky-100 font-mono text-[8px]"
          >
            {element.number}p⁺
          </text>
        )}
      </svg>

      {!compact && (
        <>
          {/* Color Legend for Filling State */}
          <div className="flex items-center justify-center gap-4 text-[10px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 dark:bg-amber-400 inline-block" />
              Unpaired Valence
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 dark:bg-sky-300 inline-block" />
              Paired Valence
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-500 dark:bg-slate-400 inline-block" />
              Core
            </span>
          </div>

          {/* Interactive Shell Chips */}
          <div className="flex flex-wrap items-center justify-center gap-1">
            {element.shells.map((count, idx) => {
              const isSelected = idx === effectiveShellIdx;
              const letter = SHELL_LETTERS[idx] ?? `n${idx + 1}`;
              return (
                <button
                  key={`chip-${idx}`}
                  type="button"
                  onClick={() => setActiveShellIdx(idx)}
                  className={`px-2 py-0.5 rounded-md border text-[11px] font-mono tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400 font-semibold'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400'
                  }`}
                >
                  {letter}
                  {idx + 1}: {count}
                </button>
              );
            })}
          </div>

          {/* Selected Shell Readout */}
          <div className="w-full rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 text-[11px] space-y-1">
            <div className="flex items-center justify-between gap-2 font-mono tabular-nums">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                Shell {SHELL_LETTERS[effectiveShellIdx] ?? ''} (n={activeN}) ·{' '}
                {isValence ? 'Outer Valence Shell' : 'Inner Core Shell'}
              </span>
              <span className="text-slate-600 dark:text-slate-400">
                {activeCount}/{maxCapacity} e⁻
              </span>
            </div>
            {isValence && valenceUnpaired !== null && (
              <div className="text-slate-600 dark:text-slate-400">
                Filling rule: {valenceUnpaired === 0 ? 'All valence electrons are paired (closed/stable)' : `${valenceUnpaired} unpaired valence electron${valenceUnpaired > 1 ? 's' : ''} ready to bond`}
              </div>
            )}
            {showSubshells && activeSubshells.length > 0 && (
              <div className="text-slate-600 dark:text-slate-400 font-mono">
                Subshells:{' '}
                <span className="text-slate-900 dark:text-slate-100">
                  {activeSubshells.join(' · ')}
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
