import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Atom,
  BookOpen,
  Box,
  Download,
  Eye,
  EyeOff,
  GraduationCap,
  HelpCircle,
  Layers,
  LineChart,
  Magnet,
  PanelLeft,
  PanelRight,
  Plus,
  ScatterChart,
  Sparkles,
  Table2,
  X,
  Zap,
} from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from '../data/elements';
import { CATEGORY_META, GROUPS_INFO, PERIODS_INFO, TREND_METRICS } from '../data/groups';
import { ChemicalElement, TrendPropertyKey } from '../types/chemistry';
import { LandscapeTrendMetric, Periodic3DView } from './Periodic3DView';
import { SlideDrawer } from './SlideDrawer';

export type TrendAxisMode = 'period' | 'group' | 'all' | 'custom';
type TrendStage = 'explore' | 'compare' | 'guide';
type CompareChartType = 'overlay' | 'grid';
type CompareLeftView = '3d' | 'table';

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
  const [apDrawerOpen, setApDrawerOpen] = useState(false);

  const [stage, setStage] = useState<TrendStage>('explore');
  const [compareChartType, setCompareChartType] = useState<CompareChartType>('overlay');
  const [compareLeftView, setCompareLeftView] = useState<CompareLeftView>('3d');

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
  const [compareMetrics, setCompareMetrics] = useState<
    Record<Exclude<TrendPropertyKey, 'oxidationStates'>, boolean>
  >({
    atomicRadius: true,
    electronegativity: true,
    ionizationEnergy: false,
    electronAffinity: false,
  });

  const [showTrendLines, setShowTrendLines] = useState<boolean>(true);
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
      setStage('explore');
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
    if (!showTrendLines && stage === 'explore') return primaryMetric;
    return primaryMetric;
  }, [showTrendLines, stage, primaryMetric]);

  const focusedElement = useMemo(() => {
    if (hoveredNumber !== null) {
      const found = seriesElements.find((e) => e.number === hoveredNumber);
      if (found) return found;
      const anyEl = ELEMENT_BY_NUMBER.get(hoveredNumber);
      if (anyEl) return anyEl;
    }
    const inSeries = seriesElements.find((e) => e.number === selectedElement.number);
    return inSeries ?? seriesElements[0] ?? selectedElement;
  }, [hoveredNumber, seriesElements, selectedElement]);

  const scopeTitle = useMemo(() => {
    if (axisMode === 'period') {
      const pInfo = PERIODS_INFO.find((p) => p.period === selectedPeriod);
      return `Period ${selectedPeriod} · ${pInfo?.orbitalsFilled ?? ''}`;
    }
    if (axisMode === 'group') {
      const gInfo = GROUPS_INFO.find((g) => g.id === selectedGroup);
      return `${gInfo?.name ?? ''} · ${gInfo?.familyName ?? ''}`;
    }
    if (axisMode === 'all') {
      return 'All 118 Elements (Z = 1–118)';
    }
    return `Custom Set (${seriesElements.length} Elements)`;
  }, [axisMode, selectedPeriod, selectedGroup, seriesElements.length]);

  const trendTakeaway = useMemo(() => {
    const meta = TREND_METRICS[primaryMetric];
    const axisExplanation =
      axisMode === 'group' ? meta.colExplanation : meta.rowExplanation;

    if (primaryMetric === 'oxidationStates') {
      return {
        title: `${meta.label} (${METRIC_PLAIN_HINTS.oxidationStates})`,
        direction: axisMode === 'group' ? meta.colDirection : meta.rowDirection,
        axisLabel: axisMode === 'group' ? 'Down Group ↓' : 'Across Period →',
        summary: axisExplanation,
        drivers: axisMode === 'group' ? meta.colDrivers : meta.rowDrivers,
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
  }, [primaryMetric, axisMode, seriesElements]);

  const handlePropertyClick = (key: TrendPropertyKey) => {
    if (stage === 'guide') {
      setPrimaryMetric(key);
      setStage('explore');
      return;
    }
    if (stage === 'compare') {
      if (key === 'oxidationStates') {
        setPrimaryMetric('oxidationStates');
        setStage('explore');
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
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-2 p-2.5 sm:p-3">
      {/* Compact Scaffolded Top Control Card */}
      <header className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/90 rounded-xl px-3 py-2 space-y-1.5 shadow-xs">
        {/* Row 1: Scaffolded Step Switcher + Scope Selector + Support Drawers */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* Step-by-Step Scaffolded Mode */}
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
              role="tablist"
              aria-label="Scaffolded periodic trends workflow"
            >
              <button
                type="button"
                role="tab"
                aria-selected={stage === 'explore'}
                onClick={() => setStage('explore')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  stage === 'explore'
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span>1. Explore (3D + Graph)</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={stage === 'compare'}
                onClick={() => setStage('compare')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  stage === 'compare'
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <LineChart className="w-3.5 h-3.5" aria-hidden="true" />
                <span>2. Compare &amp; Data</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={stage === 'guide'}
                onClick={() => {
                  setGuideAxis(axisMode === 'group' ? 'group' : 'period');
                  setStage('guide');
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  stage === 'guide'
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>3. Review Guide</span>
              </button>
            </div>

            {/* Scope Selector: Row / Column / All / Custom */}
            {stage !== 'guide' && (
              <div className="flex flex-wrap items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700">
                <div
                  className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
                  role="group"
                  aria-label="Comparison axis"
                >
                  {(
                    [
                      { id: 'period', label: 'Row' },
                      { id: 'group', label: 'Column' },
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
                      className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                        axisMode === opt.id
                          ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white border border-slate-300 dark:border-cyan-400/60 shadow-xs'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {axisMode === 'period' && (
                  <div
                    className="inline-flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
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
                        className={`px-1.5 py-0.5 rounded-md text-xs font-mono font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                          selectedPeriod === p
                            ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                    className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1120] text-xs font-semibold text-slate-900 dark:text-slate-100 max-w-[215px] cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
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

                {axisMode === 'custom' && (
                  <button
                    type="button"
                    onClick={() => setLeftOpen(true)}
                    className="px-2 py-1 rounded-lg border border-indigo-300 dark:border-cyan-700 bg-indigo-50 dark:bg-cyan-950/50 text-xs font-semibold text-indigo-800 dark:text-cyan-200 hover:bg-indigo-100 cursor-pointer"
                  >
                    Edit Set ({customNumbers.length})
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right User Access Controls: Custom/CSV, Data Table, AP / Deeper Why */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-expanded={apDrawerOpen}
              onClick={() => setApDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-300 dark:border-amber-700/80 bg-amber-50/90 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-950/70 text-xs font-semibold text-amber-900 dark:text-amber-200 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              <GraduationCap className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span>AP / Deeper Why</span>
            </button>

            <button
              type="button"
              aria-expanded={leftOpen}
              aria-label="Open Custom Element Set and CSV Export drawer"
              onClick={() => setLeftOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              <PanelLeft className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
              <span className="hidden sm:inline">Custom / CSV</span>
            </button>

            <button
              type="button"
              aria-expanded={rightOpen}
              aria-label={`Open Measured Values Data Table (${seriesElements.length} elements)`}
              onClick={() => setRightOpen((o) => !o)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
            >
              <span>Data ({seriesElements.length})</span>
              <PanelRight className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Row 2: Initial 4 Core Trends First + Stage-Specific Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-700/80">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Trend property selector">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 mr-0.5 whitespace-nowrap">
              {stage === 'compare' ? 'Compare Trends:' : 'Initial Trends:'}
            </span>

            {/* 4 Core Introductory Trends First */}
            {QUANT_METRICS.map((key) => {
              const meta = TREND_METRICS[key];
              const isMultiMode = stage === 'compare';
              const isActive = Boolean(
                isMultiMode ? compareMetrics[key] : primaryMetric === key
              );

              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handlePropertyClick(key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                    isActive
                      ? 'bg-indigo-50 border-indigo-500 text-indigo-950 dark:bg-cyan-500/20 dark:border-cyan-400 dark:text-cyan-50 font-semibold shadow-xs'
                      : 'bg-slate-50 dark:bg-[#0E1628] border-slate-300 dark:border-slate-600/80 text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-cyan-500/70'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-xs shrink-0 ${isActive ? meta.dotClass : 'bg-slate-400 dark:bg-slate-500'}`}
                    aria-hidden="true"
                  />
                  <span>{meta.shortLabel}</span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-300/90 hidden xl:inline">
                    ({METRIC_PLAIN_HINTS[key]})
                  </span>
                </button>
              );
            })}

            {/* Additional AP Property separated subtly */}
            <div className="pl-1.5 border-l border-slate-200 dark:border-slate-700">
              <button
                type="button"
                aria-pressed={primaryMetric === 'oxidationStates' && stage !== 'compare'}
                onClick={() => handlePropertyClick('oxidationStates')}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  primaryMetric === 'oxidationStates' && stage !== 'compare'
                    ? 'bg-violet-50 border-violet-500 text-violet-950 dark:bg-violet-500/20 dark:border-violet-400 dark:text-violet-100 font-semibold'
                    : 'bg-slate-50 dark:bg-[#0E1628] border-slate-300 dark:border-slate-600/80 text-slate-600 dark:text-slate-300 hover:border-violet-400'
                }`}
              >
                <span className="w-2 h-2 rounded-xs bg-violet-500 shrink-0" aria-hidden="true" />
                <span>Oxidation States</span>
                <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-bold">
                  AP
                </span>
              </button>
            </div>
          </div>

          {/* Right inline chart manipulation controls */}
          {stage !== 'guide' && (
            <div className="flex items-center gap-1.5 shrink-0">
              {stage === 'compare' && (
                <div
                  className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
                  role="group"
                  aria-label="Comparison chart layout"
                >
                  <button
                    type="button"
                    aria-pressed={compareChartType === 'overlay'}
                    onClick={() => setCompareChartType('overlay')}
                    className={`px-2 py-0.5 text-xs font-semibold rounded-md cursor-pointer ${
                      compareChartType === 'overlay'
                        ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Overlay %
                  </button>
                  <button
                    type="button"
                    aria-pressed={compareChartType === 'grid'}
                    onClick={() => setCompareChartType('grid')}
                    className={`px-2 py-0.5 text-xs font-semibold rounded-md cursor-pointer ${
                      compareChartType === 'grid'
                        ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    4-Grid
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowTrendLines((prev) => !prev)}
                aria-pressed={!showTrendLines}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  !showTrendLines
                    ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400'
                    : 'bg-slate-50 dark:bg-[#0E1628] border-slate-300 dark:border-slate-600/80 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                }`}
              >
                {showTrendLines ? (
                  <>
                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Points Only</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Show Lines</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleExportCSV}
                title="Download current data as CSV"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0E1628] hover:border-indigo-400 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>CSV</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Concept-First Banner: Why This Happens + Synced Focused Element Readout */}
      {stage !== 'guide' && (
        <section
          aria-live="polite"
          className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl px-3.5 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <HelpCircle
              className="w-4 h-4 text-indigo-600 dark:text-cyan-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  {stage === 'compare'
                    ? `Comparing ${activeCompareKeys.length} Properties · ${scopeTitle}`
                    : trendTakeaway.title}
                </span>
                {stage === 'explore' && trendTakeaway.direction && (
                  <span className="px-1.5 py-0.5 rounded border border-indigo-200 dark:border-cyan-800 bg-indigo-50/70 dark:bg-cyan-950/50 text-[11px] font-semibold text-indigo-700 dark:text-cyan-300">
                    {trendTakeaway.axisLabel}: {trendTakeaway.direction}
                  </span>
                )}
                {stage === 'explore' && trendTakeaway.rangeText && (
                  <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {trendTakeaway.rangeText}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setApDrawerOpen(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                >
                  <span>4 Physical Drivers &amp; AP Exceptions →</span>
                </button>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                {stage === 'compare'
                  ? 'Toggle Atomic Radius, Ionization Energy, Electronegativity, or Electron Affinity above to see inverse and matching patterns side-by-side.'
                  : trendTakeaway.summary}
              </p>
            </div>
          </div>

          {focusedElement && (
            <div className="flex items-center justify-between lg:justify-end gap-2.5 shrink-0 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-700/80 pt-1.5 lg:pt-0 lg:pl-3">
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
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 dark:bg-[#182238] hover:bg-indigo-50 dark:hover:bg-cyan-950 text-xs font-semibold text-indigo-700 dark:text-cyan-300 cursor-pointer"
                >
                  Table
                  <ArrowRight className="w-3 h-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label={`View ${focusedElement.name} emission spectrum`}
                  onClick={() => onOpenSpectraForElement(focusedElement)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" aria-hidden="true" />
                  Spectrum
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Main Center Stage: Side-by-Side Concept (3D) + Live Graph / Compare / Review Guide */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
        {stage === 'guide' ? (
          <TrendsReviewGuide
            axis={guideAxis}
            onChangeAxis={setGuideAxis}
            activeMetric={primaryMetric}
            onOpenLiveChart={(metricKey) => {
              setPrimaryMetric(metricKey);
              setAxisMode(guideAxis);
              setStage('explore');
            }}
          />
        ) : stage === 'explore' ? (
          /* STAGE 1: SIDE-BY-SIDE 3D CONCEPT VIEW (LEFT) + LIVE INTERACTIVE GRAPH (RIGHT) */
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-hidden">
            <div className="lg:col-span-5 min-h-[240px] lg:min-h-0 h-full overflow-hidden">
              <Periodic3DView
                embeddedCompact
                selectedElement={focusedElement ?? selectedElement}
                onSelectElement={(el) => setHoveredNumber(el.number)}
                initial3DMode="landscape"
                initialMetric={landscapeMetric}
                dimmedElementNumbers={dimmedIn3D}
                isDark={isDark}
                heightClass="h-full"
              />
            </div>

            <div className="lg:col-span-7 min-h-0 h-full flex flex-col overflow-hidden">
              {primaryMetric === 'oxidationStates' ? (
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
          </div>
        ) : (
          /* STAGE 2: SIDE-BY-SIDE 3D/DATA TABLE (LEFT) + MULTI-PROPERTY COMPARISON (RIGHT) */
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-2.5 overflow-hidden">
            {/* Left 5 Cols: Toggle between 3D Periodic Trends and Live Measured Data Table */}
            <div className="lg:col-span-5 min-h-[240px] lg:min-h-0 h-full flex flex-col gap-1.5 overflow-hidden">
              <div className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Reference Pane:
                </span>
                <div
                  className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
                  role="group"
                  aria-label="Compare reference panel"
                >
                  <button
                    type="button"
                    aria-pressed={compareLeftView === '3d'}
                    onClick={() => setCompareLeftView('3d')}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold cursor-pointer ${
                      compareLeftView === '3d'
                        ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Box className="w-3 h-3" aria-hidden="true" />
                    <span>3D Trends</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={compareLeftView === 'table'}
                    onClick={() => setCompareLeftView('table')}
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold cursor-pointer ${
                      compareLeftView === 'table'
                        ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Table2 className="w-3 h-3" aria-hidden="true" />
                    <span>Data Table</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-hidden">
                {compareLeftView === '3d' ? (
                  <Periodic3DView
                    embeddedCompact
                    selectedElement={focusedElement ?? selectedElement}
                    onSelectElement={(el) => setHoveredNumber(el.number)}
                    initial3DMode="landscape"
                    initialMetric={landscapeMetric}
                    dimmedElementNumbers={dimmedIn3D}
                    isDark={isDark}
                    heightClass="h-full"
                  />
                ) : (
                  <section className="h-full bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2.5 flex flex-col justify-between gap-2 text-xs overflow-hidden">
                    <div className="min-h-0 flex-1 flex flex-col gap-1 overflow-hidden">
                      <div className="grid grid-cols-12 gap-1 px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 font-semibold text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                        <span className="col-span-4">Element</span>
                        <span className="col-span-2 text-right">Rad</span>
                        <span className="col-span-2 text-right">EN</span>
                        <span className="col-span-2 text-right">IE₁</span>
                        <span className="col-span-2 text-right">EA</span>
                      </div>

                      <div className="flex-1 min-h-0 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                        {pagedElements.map((el) => {
                          const isFocused = focusedElement?.number === el.number;
                          return (
                            <button
                              key={el.number}
                              type="button"
                              onMouseEnter={() => setHoveredNumber(el.number)}
                              onClick={() => onInspectElementInTable(el)}
                              className={`w-full grid grid-cols-12 gap-1 items-center px-2 py-1.5 text-left rounded transition-colors cursor-pointer ${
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

                    {totalPages > 1 && (
                      <div className="shrink-0 flex items-center justify-between pt-1.5 border-t border-slate-100 dark:border-slate-800 font-mono text-xs">
                        <button
                          type="button"
                          disabled={tablePage === 0}
                          onClick={() => setTablePage((p) => Math.max(0, p - 1))}
                          className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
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
                          className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </section>
                )}
              </div>
            </div>

            {/* Right 7 Cols: Multi-Property Normalized Overlay or 4-Chart Grid */}
            <div className="lg:col-span-7 min-h-0 h-full flex flex-col overflow-hidden">
              {activeCompareKeys.length === 0 ? (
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
              ) : compareChartType === 'overlay' ? (
                <NormalizedOverlayChart
                  elements={seriesElements}
                  metrics={activeCompareKeys}
                  showTrendLines={showTrendLines}
                  focusedNumber={focusedElement?.number ?? null}
                  onHoverElement={setHoveredNumber}
                  onSelectElement={onInspectElementInTable}
                />
              ) : (
                <div
                  className={`flex-1 min-h-0 grid gap-2 overflow-hidden ${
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
              )}
            </div>
          </div>
        )}
      </div>

      {/* AP / DEEPER WHY SUPPORT DRAWER */}
      <SlideDrawer
        isOpen={apDrawerOpen}
        onClose={() => setApDrawerOpen(false)}
        side="right"
        title="AP / Deeper Why & Physical Drivers"
        subtitle={`${trendTakeaway.title} · ${trendTakeaway.axisLabel ?? ''}`}
        widthClass="w-[340px] sm:w-[440px]"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 text-xs">
          <div className="space-y-2.5">
            {trendTakeaway.drivers && (
              <div className="grid grid-cols-1 gap-2">
                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-cyan-400">
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    1. Energy Levels (n) &amp; Shielding
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed mt-1">
                    {trendTakeaway.drivers.energyLevels}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    <Atom className="w-3.5 h-3.5 shrink-0" />
                    2. Effective Nuclear Charge (Z_eff)
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed mt-1">
                    {trendTakeaway.drivers.nuclearCharge}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    <Magnet className="w-3.5 h-3.5 shrink-0" />
                    3. Valence Electron Attraction
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed mt-1">
                    {trendTakeaway.drivers.electronAttraction}
                  </p>
                </div>

                <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-[#0D1322] border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    4. Coulomb’s Law (F ∝ q₁q₂ / r²)
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed mt-1">
                    {trendTakeaway.drivers.coulombicAttraction}
                  </p>
                </div>
              </div>
            )}

            <div className="p-2.5 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 space-y-1.5">
              <div className="font-bold text-amber-900 dark:text-amber-300">
                AP Clarification: Famous Exceptions to Watch
              </div>
              <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300 leading-snug list-disc pl-4">
                <li>
                  <strong>Be → B (IE₁ Dip):</strong> Boron’s outer electron enters a higher-energy{' '}
                  <span className="font-mono">2p</span> subshell slightly shielded by filled{' '}
                  <span className="font-mono">2s²</span>, requiring less energy to remove.
                </li>
                <li>
                  <strong>N → O (IE₁ Dip):</strong> Oxygen’s fourth{' '}
                  <span className="font-mono">2p</span> electron pairs up in an occupied orbital;
                  electron–electron repulsion lowers IE₁ slightly compared to half-filled{' '}
                  <span className="font-mono">2p³</span>.
                </li>
                <li>
                  <strong>Noble Gases &amp; Group 2 EA:</strong> Filled subshells resist adding an
                  incoming electron into a higher shell or subshell.
                </li>
              </ul>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPrimaryMetric('oxidationStates');
              setStage('explore');
              setApDrawerOpen(false);
            }}
            className="w-full py-2 px-3 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>Explore AP Oxidation States (-4 to +8)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </SlideDrawer>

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
            {axisMode === 'period' && (selectedPeriod === 6 || selectedPeriod === 7) && (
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
                  className="px-2.5 py-1.5 rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold inline-flex items-center gap-1 cursor-pointer"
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
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px] hover:bg-rose-100 dark:hover:bg-rose-950 cursor-pointer"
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
                How to Use This Lab
              </div>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Start in <strong>1. Explore</strong> to link 3D periodic bar heights with exact graph measurements, then move to <strong>2. Compare &amp; Data</strong> to contrast multiple trends side-by-side.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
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
                    className={`w-full grid grid-cols-12 gap-1 items-center px-2 py-2 text-left rounded transition-colors cursor-pointer ${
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
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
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
                  className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleExportCSV}
              className="w-full py-2 px-3 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-semibold flex items-center justify-center gap-1.5 text-slate-800 dark:text-slate-200 cursor-pointer"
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
