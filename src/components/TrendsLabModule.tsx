import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Atom,
  BookOpen,
  Box,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Layers,
  LineChart,
  Magnet,
  PanelLeft,
  PanelRight,
  Plus,
  ScatterChart,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from '../data/elements';
import { CATEGORY_META, GROUPS_INFO, PERIODS_INFO, TREND_METRICS } from '../data/groups';
import { ChemicalElement, TrendPropertyKey } from '../types/chemistry';
import { LandscapeTrendMetric, Periodic3DView } from './Periodic3DView';
import { SlideDrawer } from './SlideDrawer';

export type TrendAxisMode = 'period' | 'group' | 'all' | 'custom';
type ChartLayoutMode = 'single' | 'compare' | 'grid' | '3d' | 'guide';

interface TrendsLabModuleProps {
  initialScope?: { mode: 'period' | 'group'; value: number };
  initialMetric?: TrendPropertyKey;
  selectedElement: ChemicalElement;
  onInspectElementInTable: (el: ChemicalElement) => void;
  onOpenSpectraForElement: (el: ChemicalElement) => void;
  isDark: boolean;
}

const QUANT_METRICS: Exclude<TrendPropertyKey, 'oxidationStates'>[] = [
  'atomicRadius',
  'ionizationEnergy',
  'electronegativity',
  'electronAffinity',
];

const METRIC_PLAIN_HINTS: Record<TrendPropertyKey, string> = {
  atomicRadius: 'Atom Size',
  ionizationEnergy: 'Remove e⁻',
  electronegativity: 'Pull on e⁻',
  electronAffinity: 'Gain e⁻',
  oxidationStates: 'Ion Charges',
};

const METRIC_STROKE_COLORS: Record<Exclude<TrendPropertyKey, 'oxidationStates'>, string> = {
  atomicRadius: '#E11D48',
  ionizationEnergy: '#D97706',
  electronegativity: '#0284C7',
  electronAffinity: '#059669',
};

export const TrendsLabModule: React.FC<TrendsLabModuleProps> = ({
  initialScope,
  initialMetric,
  selectedElement,
  onInspectElementInTable,
  onOpenSpectraForElement,
  isDark,
}) => {
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);

  const [axisMode, setAxisMode] = useState<TrendAxisMode>(initialScope?.mode ?? 'period');
  const [selectedPeriod, setSelectedPeriod] = useState<number>(
    initialScope?.mode === 'period' ? initialScope.value : 2
  );
  const [selectedGroup, setSelectedGroup] = useState<number | 'lanthanides' | 'actinides'>(
    initialScope?.mode === 'group' ? initialScope.value : 17
  );
  const [includeFBlockInPeriod, setIncludeFBlockInPeriod] = useState<boolean>(false);
  const [customNumbers, setCustomNumbers] = useState<number[]>([3, 6, 7, 8, 9, 11, 17, 26, 79]);
  const [customAddInput, setCustomAddInput] = useState<number>(14);

  const [primaryMetric, setPrimaryMetric] = useState<TrendPropertyKey>(
    initialMetric ?? 'atomicRadius'
  );
  const [compareMetrics, setCompareMetrics] = useState<Record<Exclude<TrendPropertyKey, 'oxidationStates'>, boolean>>({
    atomicRadius: true,
    electronegativity: true,
    ionizationEnergy: false,
    electronAffinity: false,
  });

  const [showTrendLines, setShowTrendLines] = useState<boolean>(true);
  const [layoutMode, setLayoutMode] = useState<ChartLayoutMode>('single');
  const [showDriversStrip, setShowDriversStrip] = useState<boolean>(true);
  const [guideAxis, setGuideAxis] = useState<'period' | 'group'>('period');
  const [hoveredNumber, setHoveredNumber] = useState<number | null>(null);
  const [tablePage, setTablePage] = useState(0);

  React.useEffect(() => {
    if (initialScope) {
      setAxisMode(initialScope.mode);
      if (initialScope.mode === 'period') setSelectedPeriod(initialScope.value);
      if (initialScope.mode === 'group') setSelectedGroup(initialScope.value);
      setTablePage(0);
    }
  }, [initialScope]);

  React.useEffect(() => {
    if (initialMetric) {
      setPrimaryMetric(initialMetric);
      if (initialMetric !== 'oxidationStates') {
        setCompareMetrics((prev) => ({ ...prev, [initialMetric]: true }));
      }
      setLayoutMode('single');
    }
  }, [initialMetric]);

  const seriesElements: ChemicalElement[] = useMemo(() => {
    if (axisMode === 'period') {
      return ELEMENTS.filter((el) => {
        if (el.period !== selectedPeriod) return false;
        if (!includeFBlockInPeriod && el.block === 'f') return false;
        return true;
      }).sort((a, b) => a.number - b.number);
    }
    if (axisMode === 'group') {
      if (selectedGroup === 'lanthanides') {
        return ELEMENTS.filter((el) => el.category === 'lanthanide').sort(
          (a, b) => a.number - b.number
        );
      }
      if (selectedGroup === 'actinides') {
        return ELEMENTS.filter((el) => el.category === 'actinide').sort(
          (a, b) => a.number - b.number
        );
      }
      return ELEMENTS.filter((el) => el.group === selectedGroup).sort(
        (a, b) => a.number - b.number
      );
    }
    if (axisMode === 'all') {
      return [...ELEMENTS].sort((a, b) => a.number - b.number);
    }
    return customNumbers
      .map((num) => ELEMENT_BY_NUMBER.get(num))
      .filter((el): el is ChemicalElement => Boolean(el));
  }, [axisMode, selectedPeriod, selectedGroup, includeFBlockInPeriod, customNumbers]);

  const activeCompareKeys = useMemo(
    () => QUANT_METRICS.filter((k) => compareMetrics[k]),
    [compareMetrics]
  );

  const dimmedIn3D = useMemo(() => {
    if (axisMode === 'all') return undefined;
    const included = new Set(seriesElements.map((e) => e.number));
    const dimmed = new Set<number>();
    ELEMENTS.forEach((e) => {
      if (!included.has(e.number)) dimmed.add(e.number);
    });
    return dimmed;
  }, [axisMode, seriesElements]);

  const landscapeMetric: LandscapeTrendMetric = useMemo(() => {
    if (!showTrendLines) return 'flat';
    return primaryMetric;
  }, [showTrendLines, primaryMetric]);

  const focusedElement = useMemo(() => {
    if (hoveredNumber !== null) {
      const found = seriesElements.find((e) => e.number === hoveredNumber);
      if (found) return found;
      if (layoutMode === '3d') {
        const anyEl = ELEMENT_BY_NUMBER.get(hoveredNumber);
        if (anyEl) return anyEl;
      }
    }
    const inSeries = seriesElements.find((e) => e.number === selectedElement.number);
    return inSeries ?? seriesElements[0] ?? selectedElement;
  }, [hoveredNumber, seriesElements, selectedElement, layoutMode]);

  const scopeTitle = useMemo(() => {
    if (axisMode === 'period') {
      const pInfo = PERIODS_INFO.find((p) => p.period === selectedPeriod);
      return `Row (Period ${selectedPeriod}) · ${pInfo?.orbitalsFilled ?? ''}`;
    }
    if (axisMode === 'group') {
      const gInfo = GROUPS_INFO.find((g) => g.id === selectedGroup);
      return `${gInfo?.name ?? ''} · ${gInfo?.familyName ?? ''}`;
    }
    if (axisMode === 'all') {
      return 'All 118 Elements (Z = 1–118)';
    }
    return `Custom Comparison (${seriesElements.length} Elements)`;
  }, [axisMode, selectedPeriod, selectedGroup, seriesElements.length]);

  // Plain-English dynamic explanation & actual measured range for the current graph
  const trendTakeaway = useMemo(() => {
    const meta = TREND_METRICS[primaryMetric];
    const axisExplanation =
      axisMode === 'group' ? meta.colExplanation : meta.rowExplanation;

    if (primaryMetric === 'oxidationStates') {
      return {
        title: `${meta.label} across ${scopeTitle}`,
        summary: axisExplanation,
        rangeText:
          seriesElements.length > 0
            ? `${seriesElements[0].symbol} (${seriesElements[0].commonOxidationStates.map((o) => (o > 0 ? `+${o}` : o)).join(',') || '0'}) → ${seriesElements[seriesElements.length - 1].symbol} (${seriesElements[seriesElements.length - 1].commonOxidationStates.map((o) => (o > 0 ? `+${o}` : o)).join(',') || '0'})`
            : '',
      };
    }

    const valid = seriesElements
      .map((el) => ({ el, val: el[primaryMetric] }))
      .filter((item): item is { el: ChemicalElement; val: number } => item.val !== null);

    let rangeText = 'No measured points in selection';
    if (valid.length >= 2) {
      const first = valid[0];
      const last = valid[valid.length - 1];
      const fmt = (n: number) =>
        primaryMetric === 'electronegativity' ? n.toFixed(2) : Math.round(n).toString();
      const unit = primaryMetric === 'electronegativity' ? '' : ` ${meta.unit}`;
      rangeText = `${first.el.symbol} (${fmt(first.val)}${unit}) → ${last.el.symbol} (${fmt(last.val)}${unit})`;
    } else if (valid.length === 1) {
      rangeText = `${valid[0].el.symbol} (${valid[0].val} ${meta.unit})`;
    }

    const activeDrivers = axisMode === 'group' ? meta.colDrivers : meta.rowDrivers;
    const activeDirection = axisMode === 'group' ? meta.colDirection : meta.rowDirection;

    return {
      title: `${meta.label} (${METRIC_PLAIN_HINTS[primaryMetric]})`,
      direction: activeDirection,
      axisLabel: axisMode === 'group' ? 'Down Group ↓' : 'Across Period →',
      summary: axisExplanation,
      drivers: activeDrivers,
      rangeText,
    };
  }, [primaryMetric, axisMode, scopeTitle, seriesElements]);

  const handlePropertyClick = (key: TrendPropertyKey) => {
    if (layoutMode === 'guide') {
      setPrimaryMetric(key);
      setLayoutMode('single');
      return;
    }
    if (layoutMode === 'compare' || layoutMode === 'grid') {
      if (key === 'oxidationStates') {
        setPrimaryMetric('oxidationStates');
        setLayoutMode('single');
        return;
      }
      setCompareMetrics((prev) => ({ ...prev, [key]: !prev[key] }));
      setPrimaryMetric(key);
    } else {
      setPrimaryMetric(key);
    }
  };

  const handleExportCSV = () => {
    const headers = [
      'AtomicNumber',
      'Symbol',
      'Name',
      'Period',
      'Group',
      'Electronegativity_Pauling',
      'IonizationEnergy_kJ_mol',
      'ElectronAffinity_kJ_mol',
      'AtomicRadius_pm',
      'CommonOxidationStates',
      'AllOxidationStates',
    ];
    const rows = seriesElements.map((el) => [
      el.number,
      el.symbol,
      el.name,
      el.period,
      el.group ?? '',
      el.electronegativity ?? '',
      el.ionizationEnergy ?? '',
      el.electronAffinity ?? '',
      el.atomicRadius ?? '',
      `"${el.commonOxidationStates.join(', ')}"`,
      `"${el.oxidationStates.join(', ')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `elementatlas-trends-${axisMode}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const formatFocusedMetricValue = (el: ChemicalElement): string => {
    if (primaryMetric === 'oxidationStates') {
      return el.commonOxidationStates.map((o) => (o > 0 ? `+${o}` : o)).join(', ');
    }
    const v = el[primaryMetric];
    if (v === null) return 'Not measured';
    if (primaryMetric === 'electronegativity') return `${v.toFixed(2)} Pauling`;
    if (primaryMetric === 'atomicRadius') return `${v} pm`;
    return `${Math.round(v)} kJ/mol`;
  };

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(seriesElements.length / pageSize));
  const pagedElements = seriesElements.slice(tablePage * pageSize, (tablePage + 1) * pageSize);

  return (
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-2 p-2.5 sm:p-3.5">
      {/* Visible Guided Control Panel (Always on screen — zero drawer hunting!) */}
      <header className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2.5 space-y-2">
        {/* Row 1: Step 1 (Compare Across Row or Down Column) + Layout / Points Only */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              1. Compare:
            </span>
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#182238] rounded-lg"
              role="group"
              aria-label="Comparison axis"
            >
              {(
                [
                  { id: 'period', label: 'Across Row' },
                  { id: 'group', label: 'Down Column' },
                  { id: 'all', label: 'All 118' },
                  { id: 'custom', label: 'Custom' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={axisMode === opt.id}
                  onClick={() => {
                    setAxisMode(opt.id);
                    setTablePage(0);
                    if (opt.id === 'custom') setLeftOpen(true);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400 ${
                    axisMode === opt.id
                      ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Inline Period or Group Picker right next to Axis */}
            {axisMode === 'period' && (
              <div
                className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-[#182238] rounded-lg"
                role="group"
                aria-label="Select period row"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={selectedPeriod === p}
                    aria-label={`Period ${p}`}
                    onClick={() => {
                      setSelectedPeriod(p);
                      setTablePage(0);
                    }}
                    className={`px-2 py-1 rounded-md text-xs font-mono font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400 ${
                      selectedPeriod === p
                        ? 'bg-white dark:bg-[#080C15] text-slate-900 dark:text-slate-100 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    P{p}
                  </button>
                ))}
              </div>
            )}

            {axisMode === 'group' && (
              <select
                aria-label="Select Column Group"
                value={String(selectedGroup)}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedGroup(
                    val === 'lanthanides' || val === 'actinides' ? val : Number(val)
                  );
                  setTablePage(0);
                }}
                className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-xs font-medium text-slate-900 dark:text-slate-100 max-w-[230px] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400"
              >
                {GROUPS_INFO.filter(
                  (g) =>
                    typeof g.id === 'number' ||
                    g.id === 'lanthanides' ||
                    g.id === 'actinides'
                ).map((g) => (
                  <option key={String(g.id)} value={String(g.id)}>
                    {g.name} — {g.familyName}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Trend Line On / Points Only */}
            {layoutMode !== 'guide' && (
              <button
                type="button"
                onClick={() => setShowTrendLines((prev) => !prev)}
                aria-pressed={!showTrendLines}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400 ${
                  !showTrendLines
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-50 dark:bg-[#182238] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                }`}
              >
                {showTrendLines ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Hide Lines</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Points Only</span>
                  </>
                )}
              </button>
            )}

            {/* View Layout Switcher */}
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#182238] rounded-lg"
              role="tablist"
              aria-label="Trends view mode"
            >
              {(
                [
                  { id: 'single', label: 'Chart' },
                  { id: 'compare', label: 'Compare %' },
                  { id: 'grid', label: 'Grid (4)' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={layoutMode === m.id}
                  onClick={() => setLayoutMode(m.id)}
                  className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400 ${
                    layoutMode === m.id
                      ? 'bg-white dark:bg-[#080C15] text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              <button
                type="button"
                role="tab"
                aria-selected={layoutMode === '3d'}
                onClick={() => setLayoutMode('3d')}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400 ${
                  layoutMode === '3d'
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span>3D</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={layoutMode === 'guide'}
                onClick={() => {
                  setGuideAxis(axisMode === 'group' ? 'group' : 'period');
                  setLayoutMode('guide');
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400 ${
                  layoutMode === 'guide'
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Review Guide</span>
              </button>
            </div>

            <button
              type="button"
              aria-expanded={leftOpen}
              aria-label="Open Custom Element Set and CSV Export drawer"
              onClick={() => setLeftOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] hover:bg-indigo-50 dark:hover:bg-cyan-950 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400"
            >
              <PanelLeft className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
              <span className="hidden lg:inline">Custom / CSV</span>
            </button>

            <button
              type="button"
              aria-expanded={rightOpen}
              aria-label={`Open Measured Values Data Table (${seriesElements.length} elements)`}
              onClick={() => setRightOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] hover:bg-indigo-50 dark:hover:bg-cyan-950 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400"
            >
              <span>Data Table ({seriesElements.length})</span>
              <PanelRight className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Row 2: Step 2 (Pick Trend Property in Curriculum Order) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-700/80">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Trend property selector">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 mr-1">
              2. Trend:
            </span>
            {(Object.keys(TREND_METRICS) as TrendPropertyKey[]).map((key) => {
              const meta = TREND_METRICS[key];
              const isMultiMode = layoutMode === 'compare' || layoutMode === 'grid';
              const isActive = Boolean(
                layoutMode === 'guide'
                  ? primaryMetric === key
                  : isMultiMode
                    ? key !== 'oxidationStates' && compareMetrics[key]
                    : primaryMetric === key
              );

              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handlePropertyClick(key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400 ${
                    isActive
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100 font-semibold'
                      : 'bg-slate-50 dark:bg-[#182238]/80 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-xs ${isActive ? meta.dotClass : 'bg-slate-400 dark:bg-slate-500'}`}
                    aria-hidden="true"
                  />
                  <span>{meta.shortLabel}</span>
                  <span className="text-[11px] opacity-80 hidden md:inline">
                    ({METRIC_PLAIN_HINTS[key]})
                  </span>
                </button>
              );
            })}
          </div>

          {layoutMode !== 'guide' && (
            <button
              type="button"
              aria-expanded={showDriversStrip}
              onClick={() => setShowDriversStrip((v) => !v)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#182238] text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-cyan-500 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400"
            >
              <span>Why Drivers</span>
              {showDriversStrip ? (
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* Plain-English "Why This Happens" + 4 Physical Drivers + Focused Element Strip */}
      {layoutMode !== 'guide' && (
        <section
          aria-live="polite"
          className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2 space-y-1.5"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <HelpCircle
                className="w-4 h-4 text-indigo-600 dark:text-cyan-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="min-w-0 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                    {trendTakeaway.title}
                  </span>
                  {trendTakeaway.direction && (
                    <span className="px-1.5 py-0.5 rounded border border-indigo-200 dark:border-cyan-800 bg-indigo-50/70 dark:bg-cyan-950/50 text-[11px] font-semibold text-indigo-700 dark:text-cyan-300">
                      {trendTakeaway.axisLabel}: {trendTakeaway.direction}
                    </span>
                  )}
                  {trendTakeaway.rangeText && (
                    <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {trendTakeaway.rangeText}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                  {trendTakeaway.summary}
                </p>
              </div>
            </div>

            {focusedElement && (
              <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-700/80 pt-1.5 lg:pt-0 lg:pl-3">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-lg border flex flex-col items-center justify-center font-mono shrink-0 ${
                      CATEGORY_META[focusedElement.category].tileClasses
                    }`}
                  >
                    <span className="text-[8px] leading-none opacity-75">{focusedElement.number}</span>
                    <span className="text-xs font-bold leading-tight">{focusedElement.symbol}</span>
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                      {focusedElement.name}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-indigo-700 dark:text-cyan-400 font-semibold">
                      {formatFocusedMetricValue(focusedElement)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`Inspect ${focusedElement.name} in Periodic Table`}
                    onClick={() => onInspectElementInTable(focusedElement)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#182238] hover:bg-indigo-50 dark:hover:bg-cyan-950 text-xs font-semibold text-indigo-700 dark:text-cyan-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400"
                  >
                    Table
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`View ${focusedElement.name} emission spectrum`}
                    onClick={() => onOpenSpectraForElement(focusedElement)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400"
                  >
                    <Sparkles className="w-3 h-3" aria-hidden="true" />
                    Spectrum
                  </button>
                </div>
              </div>
            )}
          </div>

          {showDriversStrip && trendTakeaway.drivers && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-800">
              <div className="px-2 py-1 rounded-md bg-slate-50 dark:bg-[#0D1322] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-cyan-400">
                  <Layers className="w-3 h-3 shrink-0" />
                  1. Energy Levels (n)
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug mt-0.5">
                  {trendTakeaway.drivers.energyLevels}
                </p>
              </div>
              <div className="px-2 py-1 rounded-md bg-slate-50 dark:bg-[#0D1322] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  <Atom className="w-3 h-3 shrink-0" />
                  2. Nuclear Charge (Z_eff)
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug mt-0.5">
                  {trendTakeaway.drivers.nuclearCharge}
                </p>
              </div>
              <div className="px-2 py-1 rounded-md bg-slate-50 dark:bg-[#0D1322] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  <Magnet className="w-3 h-3 shrink-0" />
                  3. Electron Attraction
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug mt-0.5">
                  {trendTakeaway.drivers.electronAttraction}
                </p>
              </div>
              <div className="px-2 py-1 rounded-md bg-slate-50 dark:bg-[#0D1322] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                  <Zap className="w-3 h-3 shrink-0" />
                  4. Coulombic (F ∝ q₁q₂/r²)
                </div>
                <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-snug mt-0.5">
                  {trendTakeaway.drivers.coulombicAttraction}
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Center Stage Chart / Review Guide Area */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {layoutMode === 'guide' ? (
          <TrendsReviewGuide
            axis={guideAxis}
            onChangeAxis={setGuideAxis}
            activeMetric={primaryMetric}
            onOpenLiveChart={(metricKey) => {
              setPrimaryMetric(metricKey);
              setAxisMode(guideAxis);
              setLayoutMode('single');
            }}
          />
        ) : layoutMode === '3d' ? (
          <div className="flex-1 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2 sm:p-3 overflow-hidden">
            <Periodic3DView
              selectedElement={focusedElement ?? selectedElement}
              onSelectElement={(el) => setHoveredNumber(el.number)}
              initial3DMode="landscape"
              initialMetric={landscapeMetric}
              dimmedElementNumbers={dimmedIn3D}
              isDark={isDark}
              heightClass="h-full"
            />
          </div>
        ) : layoutMode === 'compare' ? (
          activeCompareKeys.length === 0 ? (
            <EmptyTrendsState
              onEnableDefaults={() =>
                setCompareMetrics({
                  atomicRadius: true,
                  electronegativity: true,
                  ionizationEnergy: false,
                  electronAffinity: false,
                })
              }
            />
          ) : (
            <NormalizedOverlayChart
              elements={seriesElements}
              metrics={activeCompareKeys}
              showTrendLines={showTrendLines}
              focusedNumber={focusedElement?.number ?? null}
              onHoverElement={setHoveredNumber}
              onSelectElement={onInspectElementInTable}
            />
          )
        ) : layoutMode === 'grid' ? (
          activeCompareKeys.length === 0 ? (
            <EmptyTrendsState
              onEnableDefaults={() =>
                setCompareMetrics({
                  atomicRadius: true,
                  electronegativity: true,
                  ionizationEnergy: true,
                  electronAffinity: true,
                })
              }
            />
          ) : (
            <div
              className={`flex-1 min-h-0 grid gap-2.5 overflow-hidden ${
                activeCompareKeys.length === 1
                  ? 'grid-cols-1 grid-rows-1'
                  : activeCompareKeys.length === 2
                    ? 'grid-cols-1 md:grid-cols-2 grid-rows-2 md:grid-rows-1'
                    : 'grid-cols-1 md:grid-cols-2 grid-rows-4 md:grid-rows-2'
              }`}
            >
              {activeCompareKeys.map((metricKey) => (
                <SingleMetricChart
                  key={metricKey}
                  metricKey={metricKey}
                  elements={seriesElements}
                  showTrendLines={showTrendLines}
                  focusedNumber={focusedElement?.number ?? null}
                  onHoverElement={setHoveredNumber}
                  onSelectElement={onInspectElementInTable}
                />
              ))}
            </div>
          )
        ) : primaryMetric === 'oxidationStates' ? (
          <OxidationStatesChart
            elements={seriesElements}
            showTrendLines={showTrendLines}
            focusedNumber={focusedElement?.number ?? null}
            onHoverElement={setHoveredNumber}
            onSelectElement={onInspectElementInTable}
          />
        ) : (
          <SingleMetricChart
            metricKey={primaryMetric}
            elements={seriesElements}
            showTrendLines={showTrendLines}
            focusedNumber={focusedElement?.number ?? null}
            onHoverElement={setHoveredNumber}
            onSelectElement={onInspectElementInTable}
            hero
          />
        )}
      </div>

      {/* LEFT SLIDE DRAWER: Custom Element Picker, f-block Option & CSV Export */}
      <SlideDrawer
        isOpen={leftOpen}
        onClose={() => setLeftOpen(false)}
        side="left"
        title="Custom Set & Data Export"
        subtitle="Build a custom comparison or download CSV"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 text-xs">
          <div className="space-y-4">
            {(axisMode === 'period' && (selectedPeriod === 6 || selectedPeriod === 7)) && (
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={includeFBlockInPeriod}
                    onChange={(e) => setIncludeFBlockInPeriod(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Include 14 f-block elements in Period {selectedPeriod}
                </label>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Custom Element Comparison
                </span>
                {axisMode !== 'custom' && (
                  <button
                    type="button"
                    onClick={() => setAxisMode('custom')}
                    className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                  >
                    Activate Custom
                  </button>
                )}
              </div>
              <div className="flex gap-1.5">
                <select
                  aria-label="Add element"
                  value={customAddInput}
                  onChange={(e) => setCustomAddInput(Number(e.target.value))}
                  className="flex-1 min-w-0 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {ELEMENTS.map((el) => (
                    <option key={el.number} value={el.number}>
                      {el.number}. {el.symbol} — {el.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setAxisMode('custom');
                    if (!customNumbers.includes(customAddInput)) {
                      setCustomNumbers((prev) => [...prev, customAddInput].sort((a, b) => a - b));
                    }
                  }}
                  className="px-2.5 py-1.5 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {customNumbers.map((num) => {
                  const el = ELEMENT_BY_NUMBER.get(num);
                  if (!el) return null;
                  return (
                    <button
                      key={num}
                      type="button"
                      onClick={() =>
                        setCustomNumbers((prev) =>
                          prev.length > 2 ? prev.filter((n) => n !== num) : prev
                        )
                      }
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px] hover:bg-rose-100 dark:hover:bg-rose-950"
                    >
                      {el.symbol}
                      <X className="w-2.5 h-2.5" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-2.5 space-y-1.5 text-[11px]">
              <div className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                {showTrendLines ? (
                  <LineChart className="w-3.5 h-3.5 text-indigo-600" />
                ) : (
                  <ScatterChart className="w-3.5 h-3.5 text-amber-600" />
                )}
                How to Read the Graph
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Hover over any dot to highlight that element and read its exact measurement. Use{' '}
                <strong>Hide Lines / Points Only</strong> to inspect discrete measurements without connecting curves.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export Scope CSV ({seriesElements.length})
          </button>
        </div>
      </SlideDrawer>

      {/* RIGHT SLIDE DRAWER: Paginated Synchronized Element Data Table */}
      <SlideDrawer
        isOpen={rightOpen}
        onClose={() => setRightOpen(false)}
        side="right"
        title="Measured Values Table"
        subtitle={`${scopeTitle} · Click any row to inspect`}
        widthClass="w-[330px] sm:w-[440px]"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-2 text-xs">
          <div className="space-y-1">
            <div className="grid grid-cols-12 gap-1 px-2 py-1.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold text-[11px] text-slate-600 dark:text-slate-300">
              <span className="col-span-4">Element</span>
              <span className="col-span-2 text-right">Rad</span>
              <span className="col-span-2 text-right">EN</span>
              <span className="col-span-2 text-right">IE₁</span>
              <span className="col-span-2 text-right">EA</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {pagedElements.map((el) => {
                const isFocused = focusedElement?.number === el.number;
                return (
                  <button
                    key={el.number}
                    type="button"
                    onMouseEnter={() => setHoveredNumber(el.number)}
                    onClick={() => onInspectElementInTable(el)}
                    className={`w-full grid grid-cols-12 gap-1 items-center px-2 py-2 text-left rounded transition-colors ${
                      isFocused
                        ? 'bg-indigo-50 dark:bg-cyan-950/50 text-indigo-900 dark:text-cyan-100'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className="col-span-4 truncate font-medium">
                      <span className="font-mono text-slate-400 mr-1">{el.number}</span>
                      <span className="font-mono font-bold mr-1">{el.symbol}</span>
                      {el.name}
                    </span>
                    <span className="col-span-2 text-right font-mono tabular-nums">
                      {el.atomicRadius ?? '—'}
                    </span>
                    <span className="col-span-2 text-right font-mono tabular-nums">
                      {el.electronegativity !== null ? el.electronegativity.toFixed(2) : '—'}
                    </span>
                    <span className="col-span-2 text-right font-mono tabular-nums">
                      {el.ionizationEnergy !== null ? Math.round(el.ionizationEnergy) : '—'}
                    </span>
                    <span className="col-span-2 text-right font-mono tabular-nums">
                      {el.electronAffinity !== null ? Math.round(el.electronAffinity) : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            {totalPages > 1 && (
              <div className="flex items-center justify-between font-mono text-xs">
                <button
                  type="button"
                  disabled={tablePage === 0}
                  onClick={() => setTablePage((p) => Math.max(0, p - 1))}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Prev
                </button>
                <span className="text-slate-500 dark:text-slate-400">
                  Page {tablePage + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={tablePage >= totalPages - 1}
                  onClick={() => setTablePage((p) => Math.min(totalPages - 1, p + 1))}
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleExportCSV}
              className="w-full py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold flex items-center justify-center gap-1.5 text-slate-800 dark:text-slate-200"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>
      </SlideDrawer>
    </div>
  );
};

const TrendsReviewGuide: React.FC<{
  axis: 'period' | 'group';
  onChangeAxis: (axis: 'period' | 'group') => void;
  activeMetric: TrendPropertyKey;
  onOpenLiveChart: (metricKey: Exclude<TrendPropertyKey, 'oxidationStates'>) => void;
}> = ({ axis, onChangeAxis, activeMetric, onOpenLiveChart }) => {
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      {/* Study Guide Top Bar + Coulomb's Law Master Rule */}
      <div className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
            <BookOpen className="w-4 h-4 text-indigo-600 dark:text-cyan-400" />
            <span>Periodic Trends & Physical Drivers Review</span>
          </div>
          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#182238]"
            role="group"
            aria-label="Review guide direction"
          >
            <button
              type="button"
              aria-pressed={axis === 'period'}
              onClick={() => onChangeAxis('period')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400 ${
                axis === 'period'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Across Row (Period →)
            </button>
            <button
              type="button"
              aria-pressed={axis === 'group'}
              onClick={() => onChangeAxis('group')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400 ${
                axis === 'group'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Down Column (Group ↓)
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800 rounded-lg px-2.5 py-1">
          <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
            Coulomb’s Law: F ∝ (q₁ · q₂) / r²
          </span>
          <span className="hidden xl:inline text-slate-500 dark:text-slate-400">
            · q₁ = Nuclear Charge (Z_eff) · r = Distance / Energy Levels (n)
          </span>
        </div>
      </div>

      {/* 2x2 Summary Cards for the 4 Core Trends */}
      <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 grid-rows-2 gap-2 overflow-hidden">
        {QUANT_METRICS.map((key) => {
          const meta = TREND_METRICS[key];
          const drivers = axis === 'group' ? meta.colDrivers : meta.rowDrivers;
          const isSelected = activeMetric === key;

          return (
            <section
              key={key}
              className={`min-h-0 bg-white dark:bg-[#11192A] border rounded-xl p-2.5 flex flex-col justify-between gap-1.5 overflow-hidden ${
                isSelected
                  ? 'border-indigo-400 dark:border-cyan-500'
                  : 'border-slate-200 dark:border-slate-700/80'
              }`}
            >
              <div className="flex items-start justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-xs ${meta.dotClass}`} aria-hidden="true" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                      {meta.label}
                    </h3>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      ({METRIC_PLAIN_HINTS[key]} · {meta.unit})
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug mt-0.5">
                    {meta.definition}
                  </p>
                </div>

                <button
                  type="button"
                  aria-label={`Plot live ${meta.label} graph`}
                  onClick={() => onOpenLiveChart(key)}
                  className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 dark:bg-[#182238] hover:bg-indigo-600 hover:text-white dark:hover:bg-cyan-500 dark:hover:text-slate-950 text-[11px] font-semibold text-indigo-700 dark:text-cyan-300 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 dark:focus-visible:outline-cyan-400"
                >
                  <span>Plot Graph</span>
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
              </div>

              {/* Across Row vs Down Column Direction Summary */}
              <div className="grid grid-cols-2 gap-1.5 shrink-0 text-[11px]">
                <div
                  className={`px-2 py-1 rounded-md border ${
                    axis === 'period'
                      ? 'bg-indigo-50/80 dark:bg-cyan-950/40 border-indigo-200 dark:border-cyan-800 font-semibold text-indigo-900 dark:text-cyan-100'
                      : 'bg-slate-50 dark:bg-[#0D1322] border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Across Row → : <span className="font-mono">{meta.rowDirection}</span>
                </div>
                <div
                  className={`px-2 py-1 rounded-md border ${
                    axis === 'group'
                      ? 'bg-indigo-50/80 dark:bg-cyan-950/40 border-indigo-200 dark:border-cyan-800 font-semibold text-indigo-900 dark:text-cyan-100'
                      : 'bg-slate-50 dark:bg-[#0D1322] border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Down Col ↓ : <span className="font-mono">{meta.colDirection}</span>
                </div>
              </div>

              {/* 4 Physical Drivers Sub-Grid */}
              <div className="flex-1 min-h-0 grid grid-cols-2 gap-1.5 text-[11px]">
                <div className="px-2 py-1 rounded-md bg-slate-50 dark:bg-[#0D1322] border border-slate-200/70 dark:border-slate-800 flex flex-col justify-center">
                  <span className="font-bold text-[10px] uppercase tracking-wider text-indigo-700 dark:text-cyan-400">
                    Energy Levels (n)
                  </span>
                  <span className="text-slate-700 dark:text-slate-200 leading-tight mt-0.5">
                    {drivers.energyLevels}
                  </span>
                </div>
                <div className="px-2 py-1 rounded-md bg-slate-50 dark:bg-[#0D1322] border border-slate-200/70 dark:border-slate-800 flex flex-col justify-center">
                  <span className="font-bold text-[10px] uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Nuclear Charge (Z_eff)
                  </span>
                  <span className="text-slate-700 dark:text-slate-200 leading-tight mt-0.5">
                    {drivers.nuclearCharge}
                  </span>
                </div>
                <div className="px-2 py-1 rounded-md bg-slate-50 dark:bg-[#0D1322] border border-slate-200/70 dark:border-slate-800 flex flex-col justify-center">
                  <span className="font-bold text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Electron Attraction
                  </span>
                  <span className="text-slate-700 dark:text-slate-200 leading-tight mt-0.5">
                    {drivers.electronAttraction}
                  </span>
                </div>
                <div className="px-2 py-1 rounded-md bg-slate-50 dark:bg-[#0D1322] border border-slate-200/70 dark:border-slate-800 flex flex-col justify-center">
                  <span className="font-bold text-[10px] uppercase tracking-wider text-rose-700 dark:text-rose-400">
                    Coulombic (F ∝ q₁q₂/r²)
                  </span>
                  <span className="text-slate-700 dark:text-slate-200 leading-tight mt-0.5">
                    {drivers.coulombicAttraction}
                  </span>
                </div>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};

const EmptyTrendsState: React.FC<{ onEnableDefaults: () => void }> = ({ onEnableDefaults }) => (
  <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 flex flex-col items-center justify-center text-center space-y-3">
    <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
      Select at least one property above to plot
    </p>
    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 max-w-md">
      Click Atomic Radius, Ionization Energy, Electronegativity, or Electron Affinity in the Trend bar to compare trends.
    </p>
    <button
      type="button"
      onClick={onEnableDefaults}
      className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
    >
      Show Radius vs Electronegativity
    </button>
  </div>
);

/* -------------------------------------------------------------------------- */
/* Individual Native-Unit Precision SVG Trend Chart                           */
/* -------------------------------------------------------------------------- */

interface SingleMetricChartProps {
  metricKey: Exclude<TrendPropertyKey, 'oxidationStates'>;
  elements: ChemicalElement[];
  showTrendLines: boolean;
  focusedNumber: number | null;
  onHoverElement: (num: number | null) => void;
  onSelectElement: (el: ChemicalElement) => void;
  hero?: boolean;
}

const SingleMetricChart: React.FC<SingleMetricChartProps> = ({
  metricKey,
  elements,
  showTrendLines,
  focusedNumber,
  onHoverElement,
  onSelectElement,
  hero = false,
}) => {
  const meta = TREND_METRICS[metricKey];
  const color = METRIC_STROKE_COLORS[metricKey];

  const validPoints = useMemo(
    () =>
      elements
        .map((el, idx) => ({ el, idx, val: el[metricKey] }))
        .filter((item): item is { el: ChemicalElement; idx: number; val: number } => item.val !== null),
    [elements, metricKey]
  );

  const { minVal, maxVal, ticks } = useMemo(() => {
    if (validPoints.length === 0) {
      return { minVal: 0, maxVal: 100, ticks: [0, 50, 100] };
    }
    const vals = validPoints.map((p) => p.val);
    let min = Math.min(...vals);
    let max = Math.max(...vals);
    if (min > 0 && metricKey !== 'atomicRadius') min = 0;
    if (min === max) {
      min = min - 10;
      max = max + 10;
    }
    const pad = (max - min) * 0.12;
    const lo = min < 0 ? min - pad : Math.max(0, min - (metricKey === 'atomicRadius' ? pad : 0));
    const hi = max + pad;
    const step = (hi - lo) / 4;
    return {
      minVal: lo,
      maxVal: hi,
      ticks: [0, 1, 2, 3, 4].map((i) => lo + i * step),
    };
  }, [validPoints, metricKey]);

  const width = hero ? 960 : 640;
  const height = hero ? 340 : 220;
  const padLeft = 56;
  const padRight = 24;
  const padTop = 22;
  const padBottom = hero ? 42 : 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const getX = (idx: number) =>
    elements.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (elements.length - 1)) * plotW;

  const getY = (val: number) =>
    padTop + plotH - ((val - minVal) / (maxVal - minVal || 1)) * plotH;

  const polylineSegments = useMemo(() => {
    const segments: string[] = [];
    let current: string[] = [];
    elements.forEach((el, idx) => {
      const v = el[metricKey];
      if (v !== null) {
        current.push(`${getX(idx)},${getY(v)}`);
      } else if (current.length > 0) {
        if (current.length > 1) segments.push(current.join(' '));
        current = [];
      }
    });
    if (current.length > 1) segments.push(current.join(' '));
    return segments;
  }, [elements, metricKey, minVal, maxVal]);

  const showEveryXLabel = elements.length > 26 ? Math.ceil(elements.length / 18) : 1;

  return (
    <section className="h-full min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between gap-2 shrink-0 mb-1">
        <div className="flex items-baseline gap-2 min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
            {meta.label}
          </h3>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-300 shrink-0">
            ({meta.unit})
          </span>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-300 shrink-0">
          {validPoints.length} measured points
        </span>
      </div>

      {validPoints.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400">
          No measured {meta.label.toLowerCase()} data for this selection.
        </div>
      ) : (
        <div className="flex-1 min-h-0 w-full">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full select-none"
            role="img"
            aria-label={`${meta.label} chart`}
          >
            {ticks.map((t, i) => {
              const y = getY(t);
              return (
                <g key={i}>
                  <line
                    x1={padLeft}
                    x2={width - padRight}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeDasharray="2 3"
                    className="text-slate-200 dark:text-slate-800"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
                  >
                    {metricKey === 'electronegativity' ? t.toFixed(1) : Math.round(t)}
                  </text>
                </g>
              );
            })}

            {minVal < 0 && maxVal > 0 && (
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={getY(0)}
                y2={getY(0)}
                stroke="currentColor"
                strokeWidth="1.2"
                className="text-slate-400 dark:text-slate-600"
              />
            )}

            {showTrendLines &&
              polylineSegments.map((pts, idx) => (
                <polyline
                  key={idx}
                  fill="none"
                  stroke={color}
                  strokeWidth={elements.length > 40 ? 1.75 : hero ? 3 : 2.4}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={pts}
                />
              ))}

            {elements.map((el, idx) => {
              if (el.number !== focusedNumber) return null;
              const x = getX(idx);
              return (
                <line
                  key={`crosshair-${el.number}`}
                  x1={x}
                  x2={x}
                  y1={padTop}
                  y2={height - padBottom}
                  stroke="currentColor"
                  strokeDasharray="3 3"
                  className="text-slate-400 dark:text-slate-500"
                />
              );
            })}

            {elements.map((el, idx) => {
              const val = el[metricKey];
              const x = getX(idx);
              const isFocused = el.number === focusedNumber;
              const showLabel = idx % showEveryXLabel === 0;
              const valFormatted =
                val === null
                  ? 'No measured data'
                  : `${metricKey === 'electronegativity' ? val.toFixed(2) : Math.round(val)} ${meta.unit}`;

              return (
                <g
                  key={el.number}
                  tabIndex={0}
                  role="button"
                  aria-label={`${el.name} (${el.symbol}), atomic number ${el.number}: ${meta.label} ${valFormatted}`}
                  onMouseEnter={() => onHoverElement(el.number)}
                  onFocus={() => onHoverElement(el.number)}
                  onClick={() => onSelectElement(el)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectElement(el);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  <rect
                    x={x - Math.max(plotW / (elements.length * 2), 6)}
                    y={padTop}
                    width={Math.max(plotW / elements.length, 12)}
                    height={plotH + padBottom}
                    fill="transparent"
                  />

                  {val !== null && (
                    <>
                      {isFocused && (
                        <circle
                          cx={x}
                          cy={getY(val)}
                          r={10}
                          fill="none"
                          stroke={color}
                          strokeOpacity={0.35}
                          strokeWidth={2}
                        />
                      )}
                      <circle
                        cx={x}
                        cy={getY(val)}
                        r={isFocused ? 6.5 : elements.length > 40 ? 2.5 : hero ? 5 : 4}
                        fill={color}
                        stroke="currentColor"
                        strokeWidth={isFocused ? 2.2 : 1.2}
                        className="text-white dark:text-slate-900"
                      />
                      {(hero || !showTrendLines || isFocused) && elements.length <= 22 && (
                        <text
                          x={x}
                          y={getY(val) - 10}
                          textAnchor="middle"
                          className={`text-[10px] font-mono tabular-nums ${
                            isFocused
                              ? 'fill-slate-900 dark:fill-slate-100 font-bold'
                              : 'fill-slate-600 dark:fill-slate-300'
                          }`}
                        >
                          {metricKey === 'electronegativity'
                            ? val.toFixed(2)
                            : Math.round(val)}
                        </text>
                      )}
                    </>
                  )}

                  {showLabel && (
                    <>
                      <text
                        x={x}
                        y={height - (hero ? 20 : 12)}
                        textAnchor="middle"
                        className={`text-[11px] font-mono ${
                          isFocused
                            ? 'fill-indigo-600 dark:fill-cyan-400 font-bold'
                            : 'fill-slate-600 dark:fill-slate-300'
                        }`}
                      >
                        {el.symbol}
                      </text>
                      {hero && elements.length <= 22 && (
                        <text
                          x={x}
                          y={height - 7}
                          textAnchor="middle"
                          className="fill-slate-400 dark:fill-slate-500 text-[9px] font-mono tabular-nums"
                        >
                          {el.number}
                        </text>
                      )}
                    </>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* Normalized Multi-Property Overlay Chart (0-100%)                           */
/* -------------------------------------------------------------------------- */

interface NormalizedOverlayChartProps {
  elements: ChemicalElement[];
  metrics: Exclude<TrendPropertyKey, 'oxidationStates'>[];
  showTrendLines: boolean;
  focusedNumber: number | null;
  onHoverElement: (num: number | null) => void;
  onSelectElement: (el: ChemicalElement) => void;
}

const NormalizedOverlayChart: React.FC<NormalizedOverlayChartProps> = ({
  elements,
  metrics,
  showTrendLines,
  focusedNumber,
  onHoverElement,
  onSelectElement,
}) => {
  const width = 960;
  const height = 340;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const ranges = useMemo(() => {
    const map: Record<string, { min: number; max: number }> = {};
    metrics.forEach((m) => {
      const vals = elements
        .map((e) => e[m])
        .filter((v): v is number => v !== null);
      const min = vals.length ? Math.min(...vals) : 0;
      const max = vals.length ? Math.max(...vals) : 1;
      map[m] = { min, max: max === min ? min + 1 : max };
    });
    return map;
  }, [elements, metrics]);

  const getX = (idx: number) =>
    elements.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (elements.length - 1)) * plotW;

  const getNormY = (val: number, min: number, max: number) => {
    const pct = (val - min) / (max - min);
    return padTop + plotH - pct * plotH;
  };

  const showEveryXLabel = elements.length > 26 ? Math.ceil(elements.length / 22) : 1;

  return (
    <section className="flex-1 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 sm:p-4 flex flex-col gap-2 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            Side-by-Side Comparison (Scaled 0% – 100%)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Each property is scaled from its own lowest (0%) to highest (100%) point so you can compare directions directly.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          {metrics.map((m) => (
            <span key={m} className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
              <span
                className="w-2.5 h-2.5 rounded-xs inline-block"
                style={{ backgroundColor: METRIC_STROKE_COLORS[m] }}
                aria-hidden="true"
              />
              {TREND_METRICS[m].shortLabel}
            </span>
          ))}
        </div>
      </div>

      <div className="flex-1 min-h-0 w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full select-none"
          role="img"
          aria-label="Normalized multi-property periodic trend overlay chart"
        >
          {[0, 25, 50, 75, 100].map((pct) => {
            const y = padTop + plotH - (pct / 100) * plotH;
            return (
              <g key={pct}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeDasharray="2 3"
                  className="text-slate-200 dark:text-slate-800"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {pct}%
                </text>
              </g>
            );
          })}

          {showTrendLines &&
            metrics.map((m) => {
              const { min, max } = ranges[m];
              const segments: string[] = [];
              let current: string[] = [];
              elements.forEach((el, idx) => {
                const v = el[m];
                if (v !== null) {
                  current.push(`${getX(idx)},${getNormY(v, min, max)}`);
                } else if (current.length > 0) {
                  if (current.length > 1) segments.push(current.join(' '));
                  current = [];
                }
              });
              if (current.length > 1) segments.push(current.join(' '));
              return segments.map((pts, sIdx) => (
                <polyline
                  key={`${m}-${sIdx}`}
                  fill="none"
                  stroke={METRIC_STROKE_COLORS[m]}
                  strokeWidth={elements.length > 40 ? 1.5 : 2.5}
                  strokeLinejoin="round"
                  points={pts}
                />
              ));
            })}

          {elements.map((el, idx) => {
            if (el.number !== focusedNumber) return null;
            const x = getX(idx);
            return (
              <line
                key={`norm-cross-${el.number}`}
                x1={x}
                x2={x}
                y1={padTop}
                y2={height - padBottom}
                stroke="currentColor"
                strokeDasharray="3 3"
                className="text-slate-400 dark:text-slate-500"
              />
            );
          })}

          {elements.map((el, idx) => {
            const x = getX(idx);
            const isFocused = el.number === focusedNumber;
            const showLabel = idx % showEveryXLabel === 0;
            const summaryText = metrics
              .map((m) => {
                const v = el[m];
                if (v === null) return `${TREND_METRICS[m].shortLabel} N/A`;
                return `${TREND_METRICS[m].shortLabel} ${m === 'electronegativity' ? v.toFixed(2) : Math.round(v)} ${TREND_METRICS[m].unit}`;
              })
              .join(', ');

            return (
              <g
                key={el.number}
                tabIndex={0}
                role="button"
                aria-label={`${el.name} (${el.symbol}): ${summaryText}`}
                onMouseEnter={() => onHoverElement(el.number)}
                onFocus={() => onHoverElement(el.number)}
                onClick={() => onSelectElement(el)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectElement(el);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                <rect
                  x={x - Math.max(plotW / (elements.length * 2), 6)}
                  y={padTop}
                  width={Math.max(plotW / elements.length, 12)}
                  height={plotH + padBottom}
                  fill="transparent"
                />
                {metrics.map((m) => {
                  const v = el[m];
                  if (v === null) return null;
                  const { min, max } = ranges[m];
                  return (
                    <circle
                      key={`${m}-${el.number}`}
                      cx={x}
                      cy={getNormY(v, min, max)}
                      r={isFocused ? 5.5 : elements.length > 40 ? 2.2 : 4.2}
                      fill={METRIC_STROKE_COLORS[m]}
                      stroke="currentColor"
                      strokeWidth={1.2}
                      className="text-white dark:text-slate-900"
                    />
                  );
                })}

                {showLabel && (
                  <text
                    x={x}
                    y={height - 12}
                    textAnchor="middle"
                    className={`text-[10px] font-mono ${
                      isFocused
                        ? 'fill-indigo-600 dark:fill-cyan-400 font-bold'
                        : 'fill-slate-500 dark:fill-slate-400'
                    }`}
                  >
                    {el.symbol}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* Dedicated Oxidation States Matrix Chart                                    */
/* -------------------------------------------------------------------------- */

interface OxidationStatesChartProps {
  elements: ChemicalElement[];
  showTrendLines: boolean;
  focusedNumber: number | null;
  onHoverElement: (num: number | null) => void;
  onSelectElement: (el: ChemicalElement) => void;
}

const OxidationStatesChart: React.FC<OxidationStatesChartProps> = ({
  elements,
  showTrendLines,
  focusedNumber,
  onHoverElement,
  onSelectElement,
}) => {
  const width = 960;
  const height = 340;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 20;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const minOx = -4;
  const maxOx = 8;
  const oxRange = maxOx - minOx;

  const getX = (idx: number) =>
    elements.length <= 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (elements.length - 1)) * plotW;

  const getY = (ox: number) =>
    padTop + plotH - ((ox - minOx) / oxRange) * plotH;

  const maxEnvelopePoints = useMemo(
    () =>
      elements
        .map((el, idx) => `${getX(idx)},${getY(Math.max(...el.oxidationStates))}`)
        .join(' '),
    [elements]
  );

  const minEnvelopePoints = useMemo(
    () =>
      elements
        .map((el, idx) => `${getX(idx)},${getY(Math.min(...el.oxidationStates))}`)
        .join(' '),
    [elements]
  );

  const showEveryXLabel = elements.length > 26 ? Math.ceil(elements.length / 22) : 1;

  return (
    <section className="flex-1 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-3 sm:p-4 flex flex-col gap-2 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            Oxidation States (-4 to +8)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            Solid purple dots show the most common ion charges; outlined rings show less common states.
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-600 dark:bg-violet-400 inline-block" />
            Common
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-violet-500 inline-block" />
            Other
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 w-full">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="xMidYMid meet"
          className="w-full h-full select-none"
          role="img"
          aria-label="Oxidation states across selected elements"
        >
          {[-4, -2, 0, 2, 4, 6, 8].map((ox) => {
            const y = getY(ox);
            return (
              <g key={ox}>
                <line
                  x1={padLeft}
                  x2={width - padRight}
                  y1={y}
                  y2={y}
                  stroke="currentColor"
                  strokeDasharray={ox === 0 ? undefined : '2 3'}
                  strokeWidth={ox === 0 ? 1.4 : 1}
                  className={
                    ox === 0
                      ? 'text-slate-400 dark:text-slate-600'
                      : 'text-slate-200 dark:text-slate-800'
                  }
                />
                <text
                  x={padLeft - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono tabular-nums"
                >
                  {ox > 0 ? `+${ox}` : ox}
                </text>
              </g>
            );
          })}

          {showTrendLines && elements.length > 1 && (
            <>
              <polyline
                fill="none"
                stroke="#7C3AED"
                strokeOpacity="0.45"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                points={maxEnvelopePoints}
              />
              <polyline
                fill="none"
                stroke="#7C3AED"
                strokeOpacity="0.35"
                strokeWidth="1.5"
                strokeDasharray="4 3"
                points={minEnvelopePoints}
              />
            </>
          )}

          {elements.map((el, idx) => {
            const x = getX(idx);
            const isFocused = el.number === focusedNumber;
            const minS = Math.min(...el.oxidationStates);
            const maxS = Math.max(...el.oxidationStates);
            const showLabel = idx % showEveryXLabel === 0;
            const oxListLabel = el.oxidationStates
              .map((o) => (o > 0 ? `+${o}` : String(o)))
              .join(', ');

            return (
              <g
                key={el.number}
                tabIndex={0}
                role="button"
                aria-label={`${el.name} (${el.symbol}) oxidation states: ${oxListLabel}`}
                onMouseEnter={() => onHoverElement(el.number)}
                onFocus={() => onHoverElement(el.number)}
                onClick={() => onSelectElement(el)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectElement(el);
                  }
                }}
                className="cursor-pointer focus:outline-none"
              >
                <rect
                  x={x - Math.max(plotW / (elements.length * 2), 6)}
                  y={padTop}
                  width={Math.max(plotW / elements.length, 12)}
                  height={plotH + padBottom}
                  fill="transparent"
                />

                {showTrendLines && minS !== maxS && (
                  <line
                    x1={x}
                    x2={x}
                    y1={getY(maxS)}
                    y2={getY(minS)}
                    stroke="currentColor"
                    strokeWidth={isFocused ? 2 : 1.1}
                    className={
                      isFocused
                        ? 'text-violet-500'
                        : 'text-slate-300 dark:text-slate-700'
                    }
                  />
                )}

                {el.oxidationStates.map((ox) => {
                  const isCommon = el.commonOxidationStates.includes(ox);
                  const baseR = elements.length > 40 ? 2.4 : 4.2;
                  return (
                    <circle
                      key={`${el.number}-ox-${ox}`}
                      cx={x}
                      cy={getY(ox)}
                      r={isCommon ? (isFocused ? 5.5 : baseR) : isFocused ? 4.4 : baseR * 0.78}
                      className={
                        isCommon
                          ? 'fill-violet-600 dark:fill-violet-400'
                          : 'fill-white dark:fill-slate-900 stroke-violet-500 dark:stroke-violet-400'
                      }
                      strokeWidth={isCommon ? 0 : 1.5}
                    />
                  );
                })}

                {showLabel && (
                  <text
                    x={x}
                    y={height - 12}
                    textAnchor="middle"
                    className={`text-[10px] font-mono ${
                      isFocused
                        ? 'fill-indigo-600 dark:fill-cyan-400 font-bold'
                        : 'fill-slate-500 dark:fill-slate-400'
                    }`}
                  >
                    {el.symbol}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </section>
  );
};
