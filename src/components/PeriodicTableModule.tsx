import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Atom,
  Box,
  Check,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  GraduationCap,
  Grid,
  Info,
  Layers,
  PanelLeft,
  PanelRight,
  RotateCcw,
  Sparkles,
  Thermometer,
} from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from '../data/elements';
import { ELEMENT_EXTRAS } from '../data/elementExtras';
import {
  CATEGORY_META,
  GROUPS_INFO,
  PERIODS_INFO,
  SUPER_GROUP_META,
  TREND_METRICS,
} from '../data/groups';
import {
  ChemicalElement,
  ElementCategory,
  GroupInfo,
  GroupProfileId,
  OrbitalBlock,
  PeriodInfo,
  PhaseSTP,
  SuperGroup,
  TrendPropertyKey,
} from '../types/chemistry';
import { BohrDiagram } from './BohrDiagram';
import { Periodic3DView, View3DMode } from './Periodic3DView';
import { SlideDrawer } from './SlideDrawer';

type TableOverlayMode = 'categories' | 'heatmap' | 'minimal';
type InspectorTab = 'element' | 'orbitals' | 'thermal' | 'group' | 'period';
type TempUnit = 'K' | 'C' | 'F';
export type StudyLevel = 'beginner' | 'advanced';

interface PeriodicTableModuleProps {
  selectedElement: ChemicalElement;
  onSelectElement: (el: ChemicalElement) => void;
  activeGroupId: GroupProfileId | null;
  onSelectGroupId: (id: GroupProfileId | null) => void;
  initialCategories?: ElementCategory[];
  studyLevel: StudyLevel;
  onChangeStudyLevel: (level: StudyLevel) => void;
  onOpenTrendsForScope: (
    mode: 'period' | 'group',
    value: number,
    metric?: TrendPropertyKey
  ) => void;
  onOpenSpectraForElement: (el: ChemicalElement) => void;
  onOpenQuantumForElement: (el: ChemicalElement) => void;
  isDark: boolean;
}

const CATEGORY_TO_GROUP_PROFILE: Partial<Record<ElementCategory, GroupProfileId>> = {
  'alkali-metal': 1,
  'alkaline-earth': 2,
  lanthanide: 'lanthanides',
  actinide: 'actinides',
  metalloid: 'metalloids',
  nonmetal: 'other-nonmetals',
  halogen: 'halogens',
  'noble-gas': 18,
};

const SUPER_GROUP_CATEGORIES: Record<SuperGroup, ElementCategory[]> = {
  metals: [
    'alkali-metal',
    'alkaline-earth',
    'transition-metal',
    'post-transition',
    'lanthanide',
    'actinide',
  ],
  metalloids: ['metalloid'],
  nonmetals: ['nonmetal', 'halogen', 'noble-gas'],
};

const QUICK_FAMILY_KEYS: ElementCategory[] = [
  'alkali-metal',
  'alkaline-earth',
  'transition-metal',
  'post-transition',
  'metalloid',
  'nonmetal',
  'halogen',
  'noble-gas',
  'lanthanide',
  'actinide',
];

export const PeriodicTableModule: React.FC<PeriodicTableModuleProps> = ({
  selectedElement,
  onSelectElement,
  activeGroupId,
  onSelectGroupId,
  initialCategories,
  studyLevel,
  onChangeStudyLevel,
  onOpenTrendsForScope,
  onOpenSpectraForElement,
  onOpenQuantumForElement,
  isDark,
}) => {
  const [leftOpen, setLeftOpen] = useState(false);
  const [rightOpen, setRightOpen] = useState(false);

  const [stageMode, setStageMode] = useState<'2d' | '3d'>('2d');
  const [view3DMode, setView3DMode] = useState<View3DMode>('landscape');
  const [overlayMode, setOverlayMode] = useState<TableOverlayMode>('categories');
  const [heatmapMetric, setHeatmapMetric] = useState<TrendPropertyKey>('electronegativity');

  // Unified toggle filter state (click any chip to select or deselect)
  const [selectedCategories, setSelectedCategories] = useState<ElementCategory[]>(
    initialCategories ?? []
  );
  const [selectedPhases, setSelectedPhases] = useState<PhaseSTP[]>([]);
  const [selectedBlocks, setSelectedBlocks] = useState<OrbitalBlock[]>([]);
  const [activePeriod, setActivePeriod] = useState<number | null>(null);

  const [inspectorTab, setInspectorTab] = useState<InspectorTab>(
    activeGroupId ? 'group' : 'element'
  );
  const [memberPage, setMemberPage] = useState(0);
  const [mobilePeriod, setMobilePeriod] = useState(2);
  const [mobilePage, setMobilePage] = useState(0);

  const [hoveredElement, setHoveredElement] = useState<ChemicalElement | null>(null);
  const [temperatureK, setTemperatureK] = useState<number>(298);
  const [tempUnit, setTempUnit] = useState<TempUnit>('C');

  const cellRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  React.useEffect(() => {
    if (initialCategories && initialCategories.length > 0) {
      setSelectedCategories(initialCategories);
      onSelectGroupId(null);
      setActivePeriod(null);
    }
  }, [initialCategories]);

  React.useEffect(() => {
    if (activeGroupId !== null) {
      setInspectorTab('group');
      setRightOpen(true);
    }
  }, [activeGroupId]);

  React.useEffect(() => {
    if (studyLevel === 'beginner') {
      if (stageMode === '3d') setStageMode('2d');
      if (inspectorTab === 'thermal') setInspectorTab('element');
      if (selectedBlocks.length > 0) setSelectedBlocks([]);
    }
  }, [studyLevel, stageMode, inspectorTab, selectedBlocks.length]);

  React.useEffect(() => {
    setMemberPage(0);
  }, [activeGroupId, activePeriod, inspectorTab]);

  const previewElement = hoveredElement ?? selectedElement;
  const selectedExtra = ELEMENT_EXTRAS[selectedElement.number];

  const effectiveGroupInfo: GroupInfo = useMemo(() => {
    const fallbackId: GroupProfileId =
      activeGroupId ??
      CATEGORY_TO_GROUP_PROFILE[selectedElement.category] ??
      selectedElement.group ??
      1;
    return GROUPS_INFO.find((g) => g.id === fallbackId) ?? GROUPS_INFO[0];
  }, [activeGroupId, selectedElement]);

  const effectivePeriodInfo: PeriodInfo = useMemo(() => {
    const p = activePeriod ?? selectedElement.period;
    return PERIODS_INFO.find((info) => info.period === p) ?? PERIODS_INFO[0];
  }, [activePeriod, selectedElement]);

  const groupMembers = useMemo(() => {
    const gid = effectiveGroupInfo.id;
    if (gid === 'metals') {
      return ELEMENTS.filter((e) => CATEGORY_META[e.category].superGroup === 'metals');
    }
    if (gid === 'nonmetals') {
      return ELEMENTS.filter((e) => CATEGORY_META[e.category].superGroup === 'nonmetals');
    }
    if (gid === 'metalloids') return ELEMENTS.filter((e) => e.category === 'metalloid');
    if (gid === 'halogens') return ELEMENTS.filter((e) => e.category === 'halogen');
    if (gid === 'other-nonmetals') return ELEMENTS.filter((e) => e.category === 'nonmetal');
    if (gid === 'lanthanides') return ELEMENTS.filter((e) => e.category === 'lanthanide');
    if (gid === 'actinides') return ELEMENTS.filter((e) => e.category === 'actinide');
    return ELEMENTS.filter((e) => e.group === gid);
  }, [effectiveGroupInfo]);

  const periodMembers = useMemo(
    () => ELEMENTS.filter((e) => e.period === effectivePeriodInfo.period),
    [effectivePeriodInfo]
  );

  const heatmapBounds = useMemo(() => {
    const values = ELEMENTS.map((el) =>
      heatmapMetric === 'oxidationStates' ? el.oxidationStates.length : el[heatmapMetric]
    ).filter((v): v is number => v !== null && v !== undefined);
    return { min: Math.min(...values), max: Math.max(...values) };
  }, [heatmapMetric]);

  const getHeatmapValue = (el: ChemicalElement): number | null =>
    heatmapMetric === 'oxidationStates' ? el.oxidationStates.length : el[heatmapMetric];

  const formatTileMetric = (el: ChemicalElement): string => {
    const val = getHeatmapValue(el);
    if (val === null) return '—';
    if (heatmapMetric === 'electronegativity') return val.toFixed(2);
    if (heatmapMetric === 'ionizationEnergy' || heatmapMetric === 'electronAffinity') {
      return Math.round(val).toString();
    }
    if (heatmapMetric === 'atomicRadius') return `${val}`;
    return `${val} st`;
  };

  const formatAtomicMass = (mass: number): string =>
    Number.isInteger(mass) ? `[${mass}]` : String(mass);

  const getHeatmapStyle = (el: ChemicalElement): React.CSSProperties | undefined => {
    if (overlayMode !== 'heatmap') return undefined;
    const val = getHeatmapValue(el);
    if (val === null) return undefined;
    const ratio =
      heatmapBounds.max === heatmapBounds.min
        ? 0.5
        : (val - heatmapBounds.min) / (heatmapBounds.max - heatmapBounds.min);

    const hueMap: Record<TrendPropertyKey, string> = {
      electronegativity: '14, 165, 233',
      ionizationEnergy: '245, 158, 11',
      electronAffinity: '16, 185, 129',
      atomicRadius: '244, 63, 94',
      oxidationStates: '139, 92, 246',
    };
    const alpha = (0.1 + ratio * 0.55).toFixed(2);
    return {
      backgroundColor: `rgba(${hueMap[heatmapMetric]}, ${alpha})`,
    };
  };

  const getPhaseAtTemp = (el: ChemicalElement): 'Solid' | 'Liquid' | 'Gas' | 'Unknown' => {
    if (temperatureK === 298) return el.phase;
    if (el.meltingPoint === null && el.boilingPoint === null) return 'Unknown';
    if (el.boilingPoint !== null && temperatureK >= el.boilingPoint) return 'Gas';
    if (el.meltingPoint !== null && temperatureK >= el.meltingPoint) return 'Liquid';
    if (el.meltingPoint !== null && temperatureK < el.meltingPoint) return 'Solid';
    return 'Unknown';
  };

  const formatTemp = (kelvin: number | null): string => {
    if (kelvin === null) return 'Unknown';
    if (tempUnit === 'K') return `${kelvin.toFixed(1)} K`;
    if (tempUnit === 'C') return `${(kelvin - 273.15).toFixed(1)} °C`;
    return `${(((kelvin - 273.15) * 9) / 5 + 32).toFixed(1)} °F`;
  };

  const clearAllFilters = () => {
    onSelectGroupId(null);
    setActivePeriod(null);
    setSelectedCategories([]);
    setSelectedPhases([]);
    setSelectedBlocks([]);
  };

  const handleElementClick = (el: ChemicalElement) => {
    onSelectElement(el);
    onSelectGroupId(null);
    setActivePeriod(null);
  };

  const handleGroupHeaderClick = (id: GroupProfileId) => {
    if (activeGroupId === id && inspectorTab === 'group' && rightOpen) {
      onSelectGroupId(null);
      setInspectorTab('element');
    } else {
      onSelectGroupId(id);
      setActivePeriod(null);
      setSelectedCategories([]);
      setSelectedPhases([]);
      setSelectedBlocks([]);
      setInspectorTab('group');
      setRightOpen(true);
    }
  };

  const handleSuperGroupToggle = (sg: SuperGroup) => {
    const cats = SUPER_GROUP_CATEGORIES[sg];
    onSelectGroupId(null);
    setActivePeriod(null);

    setSelectedCategories((prev) => {
      const allPresent = cats.every((c) => prev.includes(c));
      if (allPresent) {
        return prev.filter((c) => !cats.includes(c));
      }
      return Array.from(new Set([...prev, ...cats]));
    });
  };

  const handleCategoryToggle = (catKey: ElementCategory) => {
    onSelectGroupId(null);
    setActivePeriod(null);

    setSelectedCategories((prev) =>
      prev.includes(catKey) ? prev.filter((c) => c !== catKey) : [...prev, catKey]
    );
  };

  const handlePhaseToggle = (phase: PhaseSTP) => {
    setSelectedPhases((prev) =>
      prev.includes(phase) ? prev.filter((p) => p !== phase) : [...prev, phase]
    );
  };

  const handleBlockToggle = (block: OrbitalBlock) => {
    setSelectedBlocks((prev) =>
      prev.includes(block) ? prev.filter((b) => b !== block) : [...prev, block]
    );
  };

  const handlePeriodHeaderClick = (period: number) => {
    if (activePeriod === period && inspectorTab === 'period' && rightOpen) {
      setActivePeriod(null);
      setInspectorTab('element');
    } else {
      setActivePeriod(period);
      onSelectGroupId(null);
      setSelectedCategories([]);
      setInspectorTab('period');
      setRightOpen(true);
    }
  };

  const handleTileKeyDown = (e: React.KeyboardEvent, el: ChemicalElement) => {
    let targetRow = el.gridRow;
    let targetCol = el.gridCol;

    if (e.key === 'ArrowRight') targetCol += 1;
    else if (e.key === 'ArrowLeft') targetCol -= 1;
    else if (e.key === 'ArrowDown') targetRow += 1;
    else if (e.key === 'ArrowUp') targetRow -= 1;
    else return;

    e.preventDefault();
    const stepCol = targetCol - el.gridCol;
    const stepRow = targetRow - el.gridRow;

    let candidate: ChemicalElement | undefined;
    if (stepCol !== 0) {
      const sameRow = ELEMENTS.filter((item) => item.gridRow === el.gridRow).sort((a, b) =>
        stepCol > 0 ? a.gridCol - b.gridCol : b.gridCol - a.gridCol
      );
      candidate = sameRow.find((item) =>
        stepCol > 0 ? item.gridCol > el.gridCol : item.gridCol < el.gridCol
      );
    } else if (stepRow !== 0) {
      const sameCol = ELEMENTS.filter((item) => item.gridCol === el.gridCol).sort((a, b) =>
        stepRow > 0 ? a.gridRow - b.gridRow : b.gridRow - a.gridRow
      );
      candidate = sameCol.find((item) =>
        stepRow > 0 ? item.gridRow > el.gridRow : item.gridRow < el.gridRow
      );
    }

    if (candidate) {
      handleElementClick(candidate);
      cellRefs.current.get(candidate.number)?.focus();
    }
  };

  const isDimmed = (el: ChemicalElement): boolean => {
    if (selectedCategories.length > 0 && !selectedCategories.includes(el.category)) {
      return true;
    }
    if (selectedPhases.length > 0) {
      const currentPhase = getPhaseAtTemp(el);
      if (currentPhase === 'Unknown' || !selectedPhases.includes(currentPhase)) {
        return true;
      }
    }
    if (selectedBlocks.length > 0 && !selectedBlocks.includes(el.block)) {
      return true;
    }
    if (activeGroupId !== null) {
      if (activeGroupId === 'metals') return CATEGORY_META[el.category].superGroup !== 'metals';
      if (activeGroupId === 'nonmetals') {
        return CATEGORY_META[el.category].superGroup !== 'nonmetals';
      }
      if (activeGroupId === 'metalloids') return el.category !== 'metalloid';
      if (activeGroupId === 'halogens') return el.category !== 'halogen';
      if (activeGroupId === 'other-nonmetals') return el.category !== 'nonmetal';
      if (activeGroupId === 'lanthanides') return el.category !== 'lanthanide';
      if (activeGroupId === 'actinides') return el.category !== 'actinide';
      return el.group !== activeGroupId;
    }
    if (activePeriod !== null) {
      return el.period !== activePeriod;
    }
    return false;
  };

  const dimmedElementNumbers = useMemo(() => {
    const set = new Set<number>();
    ELEMENTS.forEach((el) => {
      if (isDimmed(el)) set.add(el.number);
    });
    return set;
  }, [selectedCategories, selectedPhases, selectedBlocks, activeGroupId, activePeriod, temperatureK]);

  // Crucial bug fix: 57–71 & 89–103 placeholders ONLY stay highlighted when at least 1 lanthanide/actinide matches!
  const lanthanideMarkerDimmed = useMemo(
    () =>
      ELEMENTS.filter((e) => e.category === 'lanthanide').every((e) =>
        dimmedElementNumbers.has(e.number)
      ),
    [dimmedElementNumbers]
  );

  const actinideMarkerDimmed = useMemo(
    () =>
      ELEMENTS.filter((e) => e.category === 'actinide').every((e) =>
        dimmedElementNumbers.has(e.number)
      ),
    [dimmedElementNumbers]
  );

  const matchedCount = 118 - dimmedElementNumbers.size;

  const prevElement = ELEMENT_BY_NUMBER.get(selectedElement.number - 1) ?? null;
  const nextElement = ELEMENT_BY_NUMBER.get(selectedElement.number + 1) ?? null;

  const getPhaseBadgeShort = (el: ChemicalElement): string => {
    const p = getPhaseAtTemp(el);
    if (p === 'Solid') return 'S';
    if (p === 'Liquid') return 'L';
    if (p === 'Gas') return 'G';
    return '?';
  };

  const hasActiveFilter =
    activeGroupId !== null ||
    activePeriod !== null ||
    selectedCategories.length > 0 ||
    selectedPhases.length > 0 ||
    selectedBlocks.length > 0;

  const isSuperGroupActive = (sg: SuperGroup): boolean => {
    const cats = SUPER_GROUP_CATEGORIES[sg];
    return cats.every((c) => selectedCategories.includes(c));
  };

  const mobileFiltered = useMemo(
    () =>
      ELEMENTS.filter((e) => e.period === mobilePeriod && !dimmedElementNumbers.has(e.number)).sort(
        (a, b) => a.number - b.number
      ),
    [mobilePeriod, dimmedElementNumbers]
  );
  const mobilePageSize = 8;
  const mobileTotalPages = Math.max(1, Math.ceil(mobileFiltered.length / mobilePageSize));
  const mobilePaged = mobileFiltered.slice(
    mobilePage * mobilePageSize,
    (mobilePage + 1) * mobilePageSize
  );

  const memberList = inspectorTab === 'period' ? periodMembers : groupMembers;
  const memberPageSize = 10;
  const memberTotalPages = Math.max(1, Math.ceil(memberList.length / memberPageSize));
  const pagedMembers = memberList.slice(
    memberPage * memberPageSize,
    (memberPage + 1) * memberPageSize
  );

  const approxNeutrons = Math.max(0, Math.round(previewElement.atomicMass) - previewElement.number);
  const previewValence = previewElement.shells[previewElement.shells.length - 1] ?? 0;

  return (
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-1.5 p-2 sm:p-3">
      {/* Slim Workspace Trigger Bar: Level Switch (Beginner vs Advanced) + Controls */}
      <div className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/90 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLeftOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
          >
            <PanelLeft className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
            <span>Filters &amp; Temp</span>
          </button>

          {/* Beginner vs Advanced Topic Separation */}
          <div
            className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
            role="group"
            aria-label="Complexity level"
          >
            <button
              type="button"
              aria-pressed={studyLevel === 'beginner'}
              onClick={() => onChangeStudyLevel('beginner')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                studyLevel === 'beginner'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Core Basics</span>
            </button>
            <button
              type="button"
              aria-pressed={studyLevel === 'advanced'}
              onClick={() => onChangeStudyLevel('advanced')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                studyLevel === 'advanced'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
              }`}
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Advanced</span>
            </button>
          </div>
        </div>

        {/* Center Stage Mode Controls: Overlay visible to all; 3D unlocked in Advanced */}
        <div className="flex flex-wrap items-center gap-2">
          {studyLevel === 'advanced' && (
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
              role="group"
              aria-label="Table dimension view"
            >
              <button
                type="button"
                onClick={() => setStageMode('2d')}
                aria-pressed={stageMode === '2d'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-indigo-500 cursor-pointer ${
                  stageMode === '2d'
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white border border-slate-300 dark:border-cyan-400/60 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Grid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>2D</span>
              </button>
              <button
                type="button"
                onClick={() => setStageMode('3d')}
                aria-pressed={stageMode === '3d'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-indigo-500 cursor-pointer ${
                  stageMode === '3d'
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Box className="w-3.5 h-3.5" aria-hidden="true" />
                <span>3D</span>
              </button>
            </div>
          )}

          {stageMode === '2d' && (
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
              role="group"
              aria-label="Table color overlay"
            >
              <button
                type="button"
                onClick={() => setOverlayMode('categories')}
                aria-pressed={overlayMode === 'categories'}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-indigo-500 cursor-pointer ${
                  overlayMode === 'categories'
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white border border-slate-300 dark:border-cyan-400/60 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Families
              </button>
              <button
                type="button"
                onClick={() => setOverlayMode('heatmap')}
                aria-pressed={overlayMode === 'heatmap'}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-indigo-500 cursor-pointer ${
                  overlayMode === 'heatmap'
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Trend Heatmap
              </button>
              <button
                type="button"
                onClick={() => setOverlayMode('minimal')}
                aria-pressed={overlayMode === 'minimal'}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-indigo-500 cursor-pointer ${
                  overlayMode === 'minimal'
                    ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white border border-slate-300 dark:border-cyan-400/60 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <EyeOff className="w-3 h-3" aria-hidden="true" />
                <span className="hidden sm:inline">Off</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setRightOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] hover:border-indigo-400 dark:hover:border-cyan-400 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-500 cursor-pointer"
          >
            <span>Details ({selectedElement.symbol})</span>
            <PanelRight className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Visible Inline Strip: Either Trend Heatmap Selector OR Family Filter Bar */}
      {stageMode === '2d' && overlayMode === 'heatmap' && (
        <div
          className="shrink-0 bg-white dark:bg-[#11192A] border border-indigo-300 dark:border-cyan-700/80 rounded-xl px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-xs"
          role="region"
          aria-label="Periodic trend heatmap selector"
        >
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="text-xs font-bold text-indigo-700 dark:text-cyan-300 whitespace-nowrap mr-0.5">
              Heatmap Trend:
            </span>
            {(Object.keys(TREND_METRICS) as TrendPropertyKey[]).map((key) => {
              const m = TREND_METRICS[key];
              const active = heatmapMetric === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setHeatmapMetric(key)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500 cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400'
                      : 'bg-slate-50 dark:bg-[#0E1628] border-slate-300 dark:border-slate-600/80 text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-cyan-400'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-xs ${active ? 'bg-white dark:bg-slate-950' : m.dotClass}`} aria-hidden="true" />
                  <span>{m.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 shrink-0 text-xs">
            <span className="hidden lg:inline font-mono text-slate-600 dark:text-slate-300">
              Row → {TREND_METRICS[heatmapMetric].rowDirection} · Col ↓ {TREND_METRICS[heatmapMetric].colDirection}
            </span>
            <button
              type="button"
              onClick={() => onOpenTrendsForScope('period', selectedElement.period, heatmapMetric)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 border border-indigo-300 text-indigo-900 dark:bg-cyan-950/60 dark:border-cyan-600 dark:text-cyan-200 font-semibold hover:bg-indigo-100 dark:hover:bg-cyan-950 cursor-pointer"
            >
              <span>Graphs &amp; Why Guide</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {stageMode === '2d' && overlayMode !== 'heatmap' && (
        <div className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl px-2.5 py-1.5 hidden sm:flex items-center justify-between gap-2 overflow-hidden">
          <div className="flex items-center gap-1 min-w-0 overflow-x-auto no-scrollbar">
            {/* Broad Classes */}
            {(['metals', 'metalloids', 'nonmetals'] as SuperGroup[]).map((sg) => {
              const active = isSuperGroupActive(sg);
              return (
                <button
                  key={sg}
                  type="button"
                  onClick={() => handleSuperGroupToggle(sg)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                      : 'bg-slate-50 dark:bg-[#182238] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-slate-400'
                  }`}
                >
                  {active && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                  <span>{SUPER_GROUP_META[sg].label}</span>
                </button>
              );
            })}

            <span className="text-slate-300 dark:text-slate-600 px-0.5 shrink-0" aria-hidden="true">
              |
            </span>

            {/* Individual Family Chips */}
            <div className="flex items-center gap-1 shrink-0">
              {QUICK_FAMILY_KEYS.map((catKey) => {
                const cat = CATEGORY_META[catKey];
                const active = selectedCategories.includes(catKey);
                return (
                  <button
                    key={catKey}
                    type="button"
                    onClick={() => handleCategoryToggle(catKey)}
                    aria-pressed={active}
                    title={`Click to ${active ? 'deselect' : 'select'} ${cat.label}`}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'ring-2 ring-indigo-500 font-bold ' + cat.tileClasses
                        : 'opacity-90 hover:opacity-100 ' + cat.tileClasses
                    }`}
                  >
                    {active && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                    <span>
                      {catKey === 'alkali-metal'
                        ? 'Alkali'
                        : catKey === 'alkaline-earth'
                          ? 'Alkaline'
                          : catKey === 'transition-metal'
                            ? 'Transition'
                            : catKey === 'post-transition'
                              ? 'Post-Trans'
                              : catKey === 'nonmetal'
                                ? 'Other Nonmetals'
                                : cat.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 text-xs font-mono tabular-nums">
            <span className="text-slate-500 dark:text-slate-300 font-semibold">
              {matchedCount}/118
            </span>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-2 py-0.5 rounded bg-slate-100 dark:bg-[#182238] hover:bg-slate-200 dark:hover:bg-slate-700 font-sans font-semibold text-indigo-700 dark:text-cyan-400"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Center Stage (Fits 100% remaining viewport height with zero scrollbars) */}
      <div className="flex-1 min-h-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/80 rounded-xl p-2 sm:p-3 overflow-hidden flex flex-col">
        {stageMode === '3d' && studyLevel === 'advanced' ? (
          <Periodic3DView
            selectedElement={selectedElement}
            onSelectElement={handleElementClick}
            initial3DMode={view3DMode}
            onModeChange={setView3DMode}
            initialMetric={
              overlayMode === 'heatmap'
                ? heatmapMetric
                : overlayMode === 'minimal'
                  ? 'flat'
                  : 'electronegativity'
            }
            dimmedElementNumbers={dimmedElementNumbers}
            isDark={isDark}
            heightClass="h-full"
          />
        ) : (
          <>
            {/* Mobile Zero-Scrollbar View (< sm) */}
            <div className="sm:hidden flex-1 min-h-0 flex flex-col justify-between gap-2 overflow-hidden">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 p-2.5 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BohrDiagram element={selectedElement} size={58} compact />
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      #{selectedElement.number} · {formatAtomicMass(selectedElement.atomicMass)} u ·{' '}
                      {CATEGORY_META[selectedElement.category].label}
                    </div>
                    <div className="text-base font-extrabold text-slate-900 dark:text-slate-50 truncate">
                      {selectedElement.name} ({selectedElement.symbol})
                    </div>
                    <div className="text-xs font-mono text-slate-600 dark:text-slate-300">
                      Shells: {selectedElement.shells.join('-')} ({previewValence} valence e⁻)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInspectorTab('element');
                    setRightOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold shrink-0"
                >
                  Details
                </button>
              </div>

              <div className="flex items-center justify-between gap-1 shrink-0">
                {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setMobilePeriod(p);
                      setMobilePage(0);
                    }}
                    className={`flex-1 py-1.5 rounded-md font-mono text-xs font-bold ${
                      mobilePeriod === p
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    P{p}
                  </button>
                ))}
              </div>

              <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-4 gap-1.5">
                {mobilePaged.map((el) => {
                  const isSel = el.number === selectedElement.number;
                  const cat = CATEGORY_META[el.category];
                  return (
                    <button
                      key={el.number}
                      type="button"
                      onClick={() => handleElementClick(el)}
                      style={getHeatmapStyle(el)}
                      className={`p-2 rounded-lg border text-left flex flex-col justify-between ${
                        overlayMode === 'categories'
                          ? cat.tileClasses
                          : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                      } ${isSel ? 'ring-2 ring-indigo-500' : ''}`}
                    >
                      <div className="flex items-center justify-between font-mono">
                        <span className="font-extrabold text-base leading-none">{el.symbol}</span>
                        <span className="text-xs font-bold opacity-85">#{el.number}</span>
                      </div>
                      <div className="flex items-baseline justify-between gap-1">
                        <span className="text-xs truncate font-semibold">{el.name}</span>
                        <span className="text-[11px] font-mono tabular-nums font-semibold opacity-90 shrink-0">
                          {overlayMode === 'heatmap'
                            ? formatTileMetric(el)
                            : formatAtomicMass(el.atomicMass)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {mobileTotalPages > 1 && (
                <div className="flex items-center justify-between text-xs font-mono shrink-0">
                  <button
                    type="button"
                    disabled={mobilePage === 0}
                    onClick={() => setMobilePage((p) => Math.max(0, p - 1))}
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <span className="text-slate-500 dark:text-slate-400">
                    Page {mobilePage + 1}/{mobileTotalPages}
                  </span>
                  <button
                    type="button"
                    disabled={mobilePage >= mobileTotalPages - 1}
                    onClick={() => setMobilePage((p) => Math.min(mobileTotalPages - 1, p + 1))}
                    className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            {/* Desktop / Chromebook / Tablet 18x10 Fluid Periodic Table Grid */}
            <div className="hidden sm:flex flex-1 min-h-0 w-full overflow-y-auto">
              <div
                className="grid flex-1 min-h-[600px] w-full h-full gap-0.5 lg:gap-1 select-none"
                style={{
                  gridTemplateColumns: '28px repeat(18, minmax(0, 1fr))',
                  gridTemplateRows: '26px repeat(7, minmax(0, 1fr)) 6px repeat(2, minmax(0, 1fr))',
                }}
                role="grid"
                aria-label="Periodic Table of Elements"
              >
                <div className="flex items-center justify-center text-[10px] lg:text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                  P\G
                </div>

                {/* Clickable Group 1-18 Headers */}
                {Array.from({ length: 18 }, (_, i) => i + 1).map((grpNum) => {
                  const isGrpActive = activeGroupId === grpNum;
                  return (
                    <button
                      key={`grp-hdr-${grpNum}`}
                      type="button"
                      onClick={() => handleGroupHeaderClick(grpNum)}
                      title={`Inspect Group ${grpNum}`}
                      aria-pressed={isGrpActive}
                      className={`rounded font-mono text-xs lg:text-sm font-bold transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                        isGrpActive
                          ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-indigo-100 dark:hover:bg-cyan-900/50'
                      }`}
                    >
                      {grpNum}
                    </button>
                  );
                })}

                {/* CLEAN CENTER STAGE ELEMENT CARD inside empty cols 4-13, rows 2-4 */}
                <div
                  style={{ gridColumn: '4 / 14', gridRow: '2 / 5' }}
                  className="m-0.5 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/95 dark:bg-[#080C15]/90 px-3.5 py-2 flex items-center justify-between gap-3 overflow-hidden"
                  aria-live="polite"
                >
                  {/* Left: Enlarged Tile + Static Bohr Filling Diagram + Beginner/Advanced Summary */}
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={`w-16 h-[74px] lg:w-20 lg:h-[88px] rounded-xl border flex flex-col items-center justify-between px-1.5 py-1.5 shrink-0 font-mono text-center ${
                        overlayMode === 'categories'
                          ? CATEGORY_META[previewElement.category].tileClasses
                          : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <div className="w-full text-left text-xs lg:text-sm leading-none font-bold opacity-90">
                        {previewElement.number}
                      </div>
                      <div className="text-xl lg:text-3xl font-extrabold leading-none tracking-tight">
                        {previewElement.symbol}
                      </div>
                      <div className="text-[10px] lg:text-xs leading-none font-semibold truncate max-w-full opacity-95">
                        {formatAtomicMass(previewElement.atomicMass)}
                      </div>
                    </div>

                    {/* Static Shell-Filling Diagram (Zero spinning!) */}
                    <button
                      type="button"
                      onClick={() => {
                        setInspectorTab('orbitals');
                        setRightOpen(true);
                      }}
                      title="Inspect static shell-filling Bohr model"
                      className="hidden md:inline-flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-slate-900 p-1 transition-colors shrink-0 border border-transparent hover:border-slate-200 dark:hover:border-slate-800 cursor-pointer"
                    >
                      <BohrDiagram element={previewElement} size={82} compact />
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 truncate">
                        <span>{CATEGORY_META[previewElement.category].label}</span>
                        <span>·</span>
                        <span>
                          {getPhaseAtTemp(previewElement)} at {formatTemp(temperatureK)}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2 min-w-0 flex-wrap">
                        <span className="text-base lg:text-xl font-extrabold leading-tight text-slate-900 dark:text-slate-50 truncate">
                          {previewElement.name}
                        </span>
                        <span className="text-xs lg:text-sm font-mono font-bold text-indigo-700 dark:text-cyan-400 shrink-0">
                          {formatAtomicMass(previewElement.atomicMass)} u
                        </span>
                        <span className="hidden xl:inline text-xs font-mono text-slate-500 dark:text-slate-400 shrink-0">
                          · P{previewElement.period} ·{' '}
                          {previewElement.group ? `G${previewElement.group}` : `${previewElement.block}-block`}
                        </span>
                      </div>

                      {studyLevel === 'beginner' ? (
                        <div className="text-xs lg:text-[13px] font-mono tabular-nums text-slate-700 dark:text-slate-200 truncate">
                          {previewElement.number} p⁺ · {approxNeutrons} n⁰ · {previewElement.number} e⁻{' '}
                          <span className="text-indigo-700 dark:text-cyan-400 font-semibold">
                            ({previewValence} valence · [{previewElement.shells.join('-')}])
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs lg:text-[13px] font-mono text-slate-700 dark:text-slate-200 truncate">
                          {previewElement.electronConfig} · Shells [{previewElement.shells.join('-')}]
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 pt-0.5">
                        <button
                          type="button"
                          disabled={!prevElement}
                          onClick={() => prevElement && handleElementClick(prevElement)}
                          title="Previous element (Z - 1)"
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={!nextElement}
                          onClick={() => nextElement && handleElementClick(nextElement)}
                          title="Next element (Z + 1)"
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 disabled:opacity-35 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setInspectorTab('element');
                            setRightOpen(true);
                          }}
                          className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                        >
                          Open Details →
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onOpenTrendsForScope(
                              'period',
                              previewElement.period,
                              overlayMode === 'heatmap' ? heatmapMetric : 'atomicRadius'
                            )
                          }
                          className="px-2.5 py-1 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-xs font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap cursor-pointer"
                        >
                          Trends
                        </button>
                        {studyLevel === 'advanced' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setView3DMode('atom');
                                setStageMode('3d');
                              }}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-cyan-950 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                            >
                              3D Atom
                            </button>
                            <button
                              type="button"
                              onClick={() => onOpenSpectraForElement(previewElement)}
                              className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-indigo-50 dark:hover:bg-cyan-950 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                            >
                              Spectrum
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right Zone inside Center Stage: Beginner Family Hint OR Clickable Quantitative Trend Readouts */}
                  {studyLevel === 'beginner' ? (
                    <div className="hidden lg:flex flex-col justify-center max-w-[245px] border-l border-slate-200 dark:border-slate-800 pl-3 text-xs leading-snug text-slate-700 dark:text-slate-200">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-0.5">
                        Element Role
                      </div>
                      <p className="line-clamp-3">{previewElement.summary}</p>
                    </div>
                  ) : (
                    <div className="hidden lg:grid grid-cols-2 gap-x-3.5 gap-y-1.5 text-xs font-mono tabular-nums shrink-0 border-l border-slate-200 dark:border-slate-800 pl-3">
                      <button
                        type="button"
                        onClick={() => onOpenTrendsForScope('period', previewElement.period, 'atomicRadius')}
                        title="Open Atomic Radius trend"
                        className="text-left hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer"
                      >
                        <div className="text-slate-500 dark:text-slate-400 text-[10px]">Radius</div>
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {previewElement.atomicRadius !== null
                            ? `${previewElement.atomicRadius} pm`
                            : '—'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTrendsForScope('period', previewElement.period, 'ionizationEnergy')}
                        title="Open Ionization Energy trend"
                        className="text-left hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer"
                      >
                        <div className="text-slate-500 dark:text-slate-400 text-[10px]">1st Ioniz.</div>
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {previewElement.ionizationEnergy !== null
                            ? `${Math.round(previewElement.ionizationEnergy)} kJ`
                            : '—'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTrendsForScope('period', previewElement.period, 'electronegativity')}
                        title="Open Electronegativity trend"
                        className="text-left hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer"
                      >
                        <div className="text-slate-500 dark:text-slate-400 text-[10px]">Electroneg.</div>
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {previewElement.electronegativity !== null
                            ? previewElement.electronegativity.toFixed(2)
                            : '—'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenTrendsForScope('period', previewElement.period, 'electronAffinity')}
                        title="Open Electron Affinity trend"
                        className="text-left hover:text-indigo-600 dark:hover:text-cyan-400 cursor-pointer"
                      >
                        <div className="text-slate-500 dark:text-slate-400 text-[10px]">Affinity</div>
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {previewElement.electronAffinity !== null
                            ? `${Math.round(previewElement.electronAffinity)} kJ`
                            : '—'}
                        </div>
                      </button>
                    </div>
                  )}
                </div>

                {/* Shared Element Tile Renderer (Periods 1-7, Lanthanides, Actinides) */}
                {(() => {
                  const renderElementTile = (
                    el: ChemicalElement,
                    gridColTrack: number,
                    gridRowTrack: number
                  ) => {
                    const isSelected = el.number === selectedElement.number;
                    const dimmed = dimmedElementNumbers.has(el.number);
                    const cat = CATEGORY_META[el.category];
                    const phaseShort = getPhaseBadgeShort(el);
                    const massLabel = formatAtomicMass(el.atomicMass);

                    return (
                      <button
                        key={el.number}
                        ref={(node) => {
                          if (node) cellRefs.current.set(el.number, node);
                        }}
                        type="button"
                        style={{
                          gridColumn: gridColTrack,
                          gridRow: gridRowTrack,
                          ...getHeatmapStyle(el),
                        }}
                        onClick={() => handleElementClick(el)}
                        onMouseEnter={() => setHoveredElement(el)}
                        onMouseLeave={() => setHoveredElement(null)}
                        onKeyDown={(e) => handleTileKeyDown(e, el)}
                        title={`${el.number} ${el.name} (${el.symbol}) — Atomic Mass: ${massLabel} u`}
                        aria-label={`${el.name}, atomic number ${el.number}, atomic mass ${massLabel}, ${cat.label}`}
                        aria-pressed={isSelected}
                        className={`relative min-h-0 overflow-hidden px-1 py-0.5 lg:px-1.5 lg:py-1 rounded-md border flex flex-col items-center justify-between text-center transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-500 ${
                          overlayMode === 'categories'
                            ? cat.tileClasses
                            : 'bg-white dark:bg-[#182238]/85 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:border-slate-400 dark:hover:border-slate-500'
                        } ${
                          isSelected
                            ? 'ring-2 ring-indigo-600 dark:ring-cyan-400 z-10 shadow-sm'
                            : ''
                        } ${dimmed ? 'opacity-25' : 'opacity-100'}`}
                      >
                        {/* Top Row: Atomic Number (+ Phase Badge when temperature changes) */}
                        <div className="w-full flex items-center justify-between leading-none">
                          <span className="text-[10px] md:text-[11px] lg:text-xs font-mono tabular-nums font-bold opacity-90">
                            {el.number}
                          </span>
                          {temperatureK !== 298 && (
                            <span className="text-[9px] lg:text-[10px] font-mono font-bold px-0.5 rounded bg-black/10 dark:bg-white/15 leading-none">
                              {phaseShort}
                            </span>
                          )}
                        </div>

                        {/* Center: Prominent Element Symbol */}
                        <div className="text-sm md:text-base lg:text-lg xl:text-[21px] 2xl:text-2xl font-extrabold leading-none tracking-tight text-center">
                          {el.symbol}
                        </div>

                        {/* Bottom Stack: Element Name + Atomic Mass (or Heatmap Value) */}
                        <div className="w-full flex flex-col items-center leading-none gap-[1px]">
                          <div className="hidden md:block w-full text-[9px] lg:text-[10px] xl:text-[11px] font-semibold leading-tight truncate text-center opacity-90">
                            {el.name}
                          </div>
                          <div className="w-full text-[9.5px] md:text-[10px] lg:text-[11px] xl:text-[11.5px] leading-none truncate text-center font-mono tabular-nums font-semibold opacity-95">
                            {overlayMode === 'heatmap' ? formatTileMetric(el) : massLabel}
                          </div>
                        </div>
                      </button>
                    );
                  };

                  return (
                    <>
                      {/* Periods 1-7 */}
                      {[1, 2, 3, 4, 5, 6, 7].map((periodNum) => (
                        <React.Fragment key={`period-row-${periodNum}`}>
                          <button
                            type="button"
                            style={{ gridColumn: 1, gridRow: periodNum + 1 }}
                            onClick={() => handlePeriodHeaderClick(periodNum)}
                            title={`Inspect Period ${periodNum}`}
                            aria-pressed={activePeriod === periodNum}
                            className={`rounded font-mono text-xs lg:text-sm font-bold transition-colors flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                              activePeriod === periodNum
                                ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                                : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-indigo-100 dark:hover:bg-cyan-900/50'
                            }`}
                          >
                            {periodNum}
                          </button>

                          {Array.from({ length: 18 }, (_, colIdx) => {
                            const col = colIdx + 1;
                            const gridColTrack = col + 1;
                            const gridRowTrack = periodNum + 1;

                            if (periodNum <= 3 && col >= 3 && col <= 12) return null;

                            if (periodNum === 6 && col === 3) {
                              return (
                                <button
                                  key="lan-marker"
                                  type="button"
                                  style={{ gridColumn: gridColTrack, gridRow: gridRowTrack }}
                                  onClick={() => handleGroupHeaderClick('lanthanides')}
                                  className={`rounded-md border text-[10px] lg:text-xs font-mono font-bold flex flex-col items-center justify-center gap-0.5 transition-all min-h-0 overflow-hidden cursor-pointer ${
                                    activeGroupId === 'lanthanides'
                                      ? 'bg-cyan-600 text-white border-cyan-600'
                                      : 'bg-cyan-50/70 dark:bg-cyan-950/30 border-cyan-200 dark:border-cyan-800/60 text-cyan-900 dark:text-cyan-200 hover:border-cyan-400'
                                  } ${lanthanideMarkerDimmed ? 'opacity-25' : 'opacity-100'}`}
                                >
                                  <span>57–71</span>
                                  <span className="text-[9.5px] lg:text-[11px] font-semibold opacity-85 hidden lg:inline">
                                    La–Lu
                                  </span>
                                </button>
                              );
                            }
                            if (periodNum === 7 && col === 3) {
                              return (
                                <button
                                  key="act-marker"
                                  type="button"
                                  style={{ gridColumn: gridColTrack, gridRow: gridRowTrack }}
                                  onClick={() => handleGroupHeaderClick('actinides')}
                                  className={`rounded-md border text-[10px] lg:text-xs font-mono font-bold flex flex-col items-center justify-center gap-0.5 transition-all min-h-0 overflow-hidden cursor-pointer ${
                                    activeGroupId === 'actinides'
                                      ? 'bg-orange-600 text-white border-orange-600'
                                      : 'bg-orange-50/70 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800/60 text-orange-900 dark:text-orange-200 hover:border-orange-400'
                                  } ${actinideMarkerDimmed ? 'opacity-25' : 'opacity-100'}`}
                                >
                                  <span>89–103</span>
                                  <span className="text-[9.5px] lg:text-[11px] font-semibold opacity-85 hidden lg:inline">
                                    Ac–Lr
                                  </span>
                                </button>
                              );
                            }

                            const el = ELEMENTS.find(
                              (item) => item.gridRow === periodNum && item.gridCol === col
                            );
                            if (!el) return null;

                            return renderElementTile(el, gridColTrack, gridRowTrack);
                          })}
                        </React.Fragment>
                      ))}

                      {/* Spacer */}
                      <div className="col-span-full" style={{ gridRow: 9 }} aria-hidden="true" />

                      {/* Lanthanides Row */}
                      <button
                        type="button"
                        style={{ gridColumn: '1 / 4', gridRow: 10 }}
                        onClick={() => handleGroupHeaderClick('lanthanides')}
                        className={`rounded px-2 text-xs lg:text-sm font-bold flex items-center justify-end transition-all truncate cursor-pointer ${
                          activeGroupId === 'lanthanides'
                            ? 'bg-cyan-600 text-white'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        } ${lanthanideMarkerDimmed ? 'opacity-30' : 'opacity-100'}`}
                      >
                        Lanthanides
                      </button>
                      {ELEMENTS.filter((e) => e.gridRow === 9).map((el) =>
                        renderElementTile(el, el.gridCol + 1, 10)
                      )}

                      {/* Actinides Row */}
                      <button
                        type="button"
                        style={{ gridColumn: '1 / 4', gridRow: 11 }}
                        onClick={() => handleGroupHeaderClick('actinides')}
                        className={`rounded px-2 text-xs lg:text-sm font-bold flex items-center justify-end transition-all truncate cursor-pointer ${
                          activeGroupId === 'actinides'
                            ? 'bg-orange-600 text-white'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        } ${actinideMarkerDimmed ? 'opacity-30' : 'opacity-100'}`}
                      >
                        Actinides
                      </button>
                      {ELEMENTS.filter((e) => e.gridRow === 10).map((el) =>
                        renderElementTile(el, el.gridCol + 1, 11)
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </>
        )}
      </div>

      {/* LEFT SLIDE TOOLBAR: Multi-Select Filters (Families, Phase, Blocks) + Heatmap + Temperature */}
      <SlideDrawer
        isOpen={leftOpen}
        onClose={() => setLeftOpen(false)}
        side="left"
        title="Table Filters & Temperature"
        subtitle={`${matchedCount} of 118 elements highlighted`}
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 text-xs">
          <div className="space-y-3">
            {/* Broad Classes */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  Broad Classes (Click to Select / Deselect)
                </span>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                  >
                    Clear All
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['metals', 'metalloids', 'nonmetals'] as SuperGroup[]).map((sg) => {
                  const active = isSuperGroupActive(sg);
                  return (
                    <button
                      key={sg}
                      type="button"
                      onClick={() => handleSuperGroupToggle(sg)}
                      className={`px-2 py-1.5 rounded-md font-semibold text-center transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {SUPER_GROUP_META[sg].label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 10 Families Toggle */}
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                Chemical Families
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {QUICK_FAMILY_KEYS.map((catKey) => {
                  const cat = CATEGORY_META[catKey];
                  const isActive = selectedCategories.includes(catKey);
                  return (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => handleCategoryToggle(catKey)}
                      className={`px-2 py-1.5 rounded-md border text-[11px] font-medium text-left truncate flex items-center justify-between gap-1 transition-colors ${
                        isActive
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                          : cat.tileClasses
                      }`}
                    >
                      <span className="truncate">{cat.label}</span>
                      {isActive && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* State of Matter Filter (Multi-select) */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                State of Matter (at {formatTemp(temperatureK)})
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Solid', 'Liquid', 'Gas'] as PhaseSTP[]).map((p) => {
                  const active = selectedPhases.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handlePhaseToggle(p)}
                      className={`py-1.5 rounded-md border font-semibold text-center transition-colors ${
                        active
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Advanced Section: Orbital Blocks & Trend Heatmap */}
            {studyLevel === 'advanced' && (
              <>
                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="font-semibold text-slate-700 dark:text-slate-300">
                    Orbital Blocks (Advanced)
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['s', 'p', 'd', 'f'] as OrbitalBlock[]).map((blk) => {
                      const active = selectedBlocks.includes(blk);
                      return (
                        <button
                          key={blk}
                          type="button"
                          onClick={() => handleBlockToggle(blk)}
                          className={`py-1 rounded-md border font-mono font-semibold text-center ${
                            active
                              ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-slate-900'
                              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {blk}-block
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Trend Heatmap Overlay
                    </span>
                    {overlayMode !== 'heatmap' && (
                      <button
                        type="button"
                        onClick={() => setOverlayMode('heatmap')}
                        className="text-[11px] font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                      >
                        Activate
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {(Object.keys(TREND_METRICS) as TrendPropertyKey[]).map((key) => {
                      const m = TREND_METRICS[key];
                      const active = heatmapMetric === key && overlayMode === 'heatmap';
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setHeatmapMetric(key);
                            setOverlayMode('heatmap');
                          }}
                          className={`px-2 py-1 rounded-md text-[11px] font-medium text-left truncate transition-colors ${
                            active
                              ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {m.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Temperature Phase Simulator */}
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="drawer-temp-slider"
                className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200"
              >
                <Thermometer className="w-3.5 h-3.5 text-indigo-600 dark:text-cyan-400" />
                <span>Phase Temperature</span>
              </label>
              <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                {formatTemp(temperatureK)}
              </span>
            </div>
            <input
              id="drawer-temp-slider"
              type="range"
              min={0}
              max={6000}
              step={10}
              value={temperatureK}
              onChange={(e) => setTemperatureK(Number(e.target.value))}
              className="w-full accent-indigo-600 dark:accent-cyan-400 cursor-pointer"
            />
            <div className="flex items-center justify-between">
              <div className="inline-flex p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-md">
                {(['C', 'K', 'F'] as TempUnit[]).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setTempUnit(u)}
                    className={`px-2 py-0.5 text-[11px] font-mono font-semibold rounded ${
                      tempUnit === u
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {u === 'K' ? 'K' : `°${u}`}
                  </button>
                ))}
              </div>
              {temperatureK !== 298 && (
                <button
                  type="button"
                  onClick={() => setTemperatureK(298)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-cyan-400 hover:underline"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset STP
                </button>
              )}
            </div>
          </div>
        </div>
      </SlideDrawer>

      {/* RIGHT SLIDE INSPECTOR DRAWER (Tailored cleanly to Beginner vs Advanced) */}
      <SlideDrawer
        isOpen={rightOpen}
        onClose={() => setRightOpen(false)}
        side="right"
        title={`${selectedElement.number}. ${selectedElement.name} (${selectedElement.symbol})`}
        subtitle={`${CATEGORY_META[selectedElement.category].label} · ${selectedElement.atomicMass} u`}
        widthClass="w-[320px] sm:w-[400px]"
      >
        <div className="flex-1 min-h-0 flex flex-col justify-between gap-3">
          {/* Tabs adapt cleanly to Core Basics vs Advanced */}
          <div
            className={`grid gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg shrink-0 ${
              studyLevel === 'advanced' ? 'grid-cols-5' : 'grid-cols-4'
            }`}
          >
            {(
              studyLevel === 'advanced'
                ? [
                    { id: 'element', label: 'Atom' },
                    { id: 'orbitals', label: 'Bohr' },
                    { id: 'thermal', label: 'Thermal' },
                    { id: 'group', label: 'Group' },
                    { id: 'period', label: 'Period' },
                  ]
                : [
                    { id: 'element', label: 'Basics' },
                    { id: 'orbitals', label: 'Shells' },
                    { id: 'group', label: 'Family' },
                    { id: 'period', label: 'Row' },
                  ]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInspectorTab(t.id as InspectorTab)}
                className={`py-1.5 rounded-md text-[11px] font-semibold transition-colors ${
                  inspectorTab === t.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 text-xs">
            {/* TAB 1: Element Basics vs Advanced Quantitative */}
            {inspectorTab === 'element' && (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={!prevElement}
                      onClick={() => prevElement && handleElementClick(prevElement)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 font-mono disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      {prevElement ? `${prevElement.number} ${prevElement.symbol}` : 'Start'}
                    </button>
                    <span className="font-mono text-[11px] text-slate-500">
                      Z = {selectedElement.number} / 118
                    </span>
                    <button
                      type="button"
                      disabled={!nextElement}
                      onClick={() => nextElement && handleElementClick(nextElement)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 font-mono disabled:opacity-40"
                    >
                      {nextElement ? `${nextElement.symbol} ${nextElement.number}` : 'End'}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                    {selectedElement.summary}
                  </p>

                  {studyLevel === 'beginner' ? (
                    <>
                      <dl className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">Atomic Mass</dt>
                          <dd className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                            {formatAtomicMass(selectedElement.atomicMass)} u (g/mol)
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">State at Room Temp</dt>
                          <dd className="font-semibold text-slate-900 dark:text-slate-100">
                            {selectedElement.phase}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">Protons / Electrons</dt>
                          <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {selectedElement.number} p⁺ · {selectedElement.number} e⁻
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">Approx. Neutrons</dt>
                          <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            ~{Math.max(0, Math.round(selectedElement.atomicMass) - selectedElement.number)} n⁰
                          </dd>
                        </div>
                        <div className="col-span-2">
                          <dt className="text-slate-500 dark:text-slate-400">Valence Electrons</dt>
                          <dd className="font-mono tabular-nums font-semibold text-indigo-700 dark:text-cyan-400">
                            {selectedElement.shells[selectedElement.shells.length - 1]} outer e⁻ · Shells [{selectedElement.shells.join('-')}]
                          </dd>
                        </div>
                      </dl>

                      {/* Periodic Tile vs Isotope Notation Clarity Box */}
                      <div className="rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 px-3 py-2 flex items-center justify-between gap-3">
                        <div className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug">
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            Isotope Notation:
                          </span>{' '}
                          Mass number (A) sits top-left, Atomic # (Z) bottom-left.
                        </div>
                        <div className="inline-flex items-center font-mono shrink-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1">
                          <div className="flex flex-col items-end leading-none text-[10px] mr-0.5 font-bold">
                            <span className="text-amber-600 dark:text-amber-400">
                              {Math.round(selectedElement.atomicMass)}
                            </span>
                            <span className="text-indigo-600 dark:text-cyan-400 mt-0.5">
                              {selectedElement.number}
                            </span>
                          </div>
                          <span className="text-base font-bold text-slate-900 dark:text-slate-100 leading-none">
                            {selectedElement.symbol}
                          </span>
                        </div>
                      </div>

                      {selectedExtra?.uses && (
                        <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                          <div className="font-semibold text-slate-500 dark:text-slate-400">
                            Everyday Uses
                          </div>
                          <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                            {selectedExtra.uses.join(' · ')}
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <dl className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="col-span-2">
                          <dt className="text-slate-500 dark:text-slate-400">Standard Atomic Mass</dt>
                          <dd className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                            {formatAtomicMass(selectedElement.atomicMass)} u (g/mol)
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">Electronegativity</dt>
                          <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {selectedElement.electronegativity !== null
                              ? `${selectedElement.electronegativity.toFixed(2)} Pauling`
                              : '—'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">1st Ionization</dt>
                          <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {selectedElement.ionizationEnergy !== null
                              ? `${selectedElement.ionizationEnergy.toFixed(1)} kJ (${(
                                  selectedElement.ionizationEnergy / 96.485
                                ).toFixed(2)} eV)`
                              : '—'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">Electron Affinity</dt>
                          <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {selectedElement.electronAffinity !== null
                              ? `${selectedElement.electronAffinity.toFixed(1)} kJ/mol`
                              : '—'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-slate-500 dark:text-slate-400">Atomic / Covalent</dt>
                          <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {selectedElement.atomicRadius ?? '—'} / {selectedExtra?.covalentRadius ?? '—'} pm
                          </dd>
                        </div>
                      </dl>

                      <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <div className="font-semibold text-slate-500 dark:text-slate-400">
                          Oxidation States
                        </div>
                        <div className="flex flex-wrap gap-1 font-mono tabular-nums">
                          {selectedElement.oxidationStates.map((ox) => {
                            const isCommon = selectedElement.commonOxidationStates.includes(ox);
                            return (
                              <span
                                key={ox}
                                className={`px-2 py-0.5 rounded border ${
                                  isCommon
                                    ? 'bg-indigo-50 dark:bg-cyan-950/60 border-indigo-300 dark:border-cyan-700 text-indigo-900 dark:text-cyan-200 font-bold'
                                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                                }`}
                              >
                                {ox > 0 ? `+${ox}` : ox}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenTrendsForScope('period', selectedElement.period, 'atomicRadius')
                    }
                    className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-cyan-950 font-semibold text-slate-800 dark:text-slate-200 text-xs cursor-pointer"
                  >
                    Trends
                    <ArrowRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenQuantumForElement(selectedElement)}
                    className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-cyan-950 font-semibold text-indigo-700 dark:text-cyan-300 text-xs cursor-pointer"
                  >
                    <Atom className="w-3 h-3" />
                    Orbitals
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenSpectraForElement(selectedElement)}
                    className="inline-flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Spectrum
                  </button>
                </div>
              </>
            )}

            {/* TAB 2: Static Shell-Filling Bohr Diagram */}
            {inspectorTab === 'orbitals' && (
              <div className="flex-1 flex flex-col items-center justify-between">
                <BohrDiagram
                  element={selectedElement}
                  size={196}
                  showSubshells={studyLevel === 'advanced'}
                  onOpen3DAtom={
                    studyLevel === 'advanced'
                      ? () => {
                          setView3DMode('atom');
                          setStageMode('3d');
                          setRightOpen(false);
                        }
                      : undefined
                  }
                />
                <div className="w-full space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
                  <div className="font-mono text-xs text-slate-600 dark:text-slate-300">
                    Shells: <span className="font-semibold">{selectedElement.shells.join(' - ')}</span>
                    {studyLevel === 'advanced' && (
                      <> · {selectedElement.electronConfig}</>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenQuantumForElement(selectedElement)}
                    className="w-full py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Atom className="w-3.5 h-3.5" />
                    Open Schrödinger &amp; s/p/d/f Orbitals ({selectedElement.symbol})
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: Thermal, Crystal & Abundance (Advanced) */}
            {inspectorTab === 'thermal' && studyLevel === 'advanced' && (
              <div className="space-y-3">
                <dl className="grid grid-cols-2 gap-2.5">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Melting Point</dt>
                    <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {formatTemp(selectedElement.meltingPoint)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Boiling Point</dt>
                    <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {formatTemp(selectedElement.boilingPoint)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Density (STP)</dt>
                    <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {selectedElement.density !== null ? `${selectedElement.density} g/cm³` : '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Specific Heat</dt>
                    <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {selectedExtra?.specificHeat ?? '—'} J/(g·K)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Thermal Cond.</dt>
                    <dd className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {selectedExtra?.thermalConductivity ?? '—'} W/(m·K)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Magnetic Order</dt>
                    <dd className="font-semibold text-slate-900 dark:text-slate-100">
                      {selectedExtra?.magneticOrdering ?? '—'}
                    </dd>
                  </div>
                </dl>

                <dl className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Crystal &amp; Appearance</dt>
                    <dd className="font-medium text-slate-900 dark:text-slate-100">
                      {selectedExtra?.crystalStructure ?? '—'} · {selectedExtra?.appearance ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Crust Abundance &amp; Discovery</dt>
                    <dd className="text-slate-800 dark:text-slate-200">
                      {selectedExtra?.crustAbundance ?? '—'} · {selectedElement.year} ({selectedElement.discoveredBy})
                    </dd>
                  </div>
                  {selectedExtra?.etymology && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Name Origin</dt>
                      <dd className="text-slate-800 dark:text-slate-200">{selectedExtra.etymology}</dd>
                    </div>
                  )}
                  {selectedExtra?.uses && (
                    <div>
                      <dt className="text-slate-500 dark:text-slate-400">Common Uses</dt>
                      <dd className="text-slate-800 dark:text-slate-200">
                        {selectedExtra.uses.join(' · ')}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            )}

            {/* TAB 4: Group / Family Properties */}
            {inspectorTab === 'group' && (
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
                <div className="space-y-2">
                  <select
                    aria-label="Switch Chemical Group"
                    value={String(effectiveGroupInfo.id)}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const numeric = Number(raw);
                      onSelectGroupId(Number.isNaN(numeric) ? (raw as GroupProfileId) : numeric);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
                  >
                    {GROUPS_INFO.map((g) => (
                      <option key={String(g.id)} value={String(g.id)}>
                        {g.name} — {g.familyName}
                      </option>
                    ))}
                  </select>

                  <div className="text-[11px] font-mono text-indigo-700 dark:text-cyan-400">
                    {effectiveGroupInfo.numberLabel} · Valence {effectiveGroupInfo.valenceConfig}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-snug">
                    {effectiveGroupInfo.description}
                  </p>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Why they act alike:</span>{' '}
                    {effectiveGroupInfo.reactivity}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-semibold text-slate-700 dark:text-slate-300">
                    <span>Members ({memberList.length})</span>
                    {memberTotalPages > 1 && (
                      <div className="inline-flex gap-1 font-mono text-[10px]">
                        <button
                          type="button"
                          disabled={memberPage === 0}
                          onClick={() => setMemberPage((p) => Math.max(0, p - 1))}
                          className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={memberPage >= memberTotalPages - 1}
                          onClick={() =>
                            setMemberPage((p) => Math.min(memberTotalPages - 1, p + 1))
                          }
                          className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {pagedMembers.map((m) => (
                      <button
                        key={m.number}
                        type="button"
                        onClick={() => handleElementClick(m)}
                        className={`px-2 py-1 rounded border text-left flex items-center justify-between ${
                          m.number === selectedElement.number
                            ? 'bg-indigo-50 dark:bg-cyan-950/60 border-indigo-400 text-indigo-900 dark:text-cyan-100'
                            : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span className="truncate font-medium">
                          <span className="font-mono font-bold mr-1">{m.symbol}</span>
                          {m.name}
                        </span>
                        <span className="font-mono text-[10px] opacity-65">{m.number}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: Period Properties */}
            {inspectorTab === 'period' && (
              <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
                <div className="space-y-2">
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setActivePeriod(p);
                          setMemberPage(0);
                        }}
                        className={`flex-1 py-1 rounded font-mono font-semibold ${
                          effectivePeriodInfo.period === p
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        P{p}
                      </button>
                    ))}
                  </div>
                  <div className="text-[11px] font-mono text-indigo-700 dark:text-cyan-400">
                    {effectivePeriodInfo.shells} Shells · Orbitals {effectivePeriodInfo.orbitalsFilled}
                  </div>
                  <p className="text-slate-700 dark:text-slate-300 leading-snug">
                    {effectivePeriodInfo.summary}
                  </p>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400">
                    <Info className="w-3 h-3 inline mr-1 text-indigo-600" />
                    {effectivePeriodInfo.horizontalTrend}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-semibold text-slate-700 dark:text-slate-300">
                    <span>Period {effectivePeriodInfo.period} Elements ({memberList.length})</span>
                    {memberTotalPages > 1 && (
                      <div className="inline-flex gap-1 font-mono text-[10px]">
                        <button
                          type="button"
                          disabled={memberPage === 0}
                          onClick={() => setMemberPage((p) => Math.max(0, p - 1))}
                          className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={memberPage >= memberTotalPages - 1}
                          onClick={() =>
                            setMemberPage((p) => Math.min(memberTotalPages - 1, p + 1))
                          }
                          className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                        >
                          Next
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {pagedMembers.map((m) => (
                      <button
                        key={m.number}
                        type="button"
                        onClick={() => handleElementClick(m)}
                        className={`px-2 py-1 rounded border text-left flex items-center justify-between ${
                          m.number === selectedElement.number
                            ? 'bg-indigo-50 dark:bg-cyan-950/60 border-indigo-400 text-indigo-900 dark:text-cyan-100'
                            : 'bg-slate-50 dark:bg-slate-950/50 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span className="truncate font-medium">
                          <span className="font-mono font-bold mr-1">{m.symbol}</span>
                          {m.name}
                        </span>
                        <span className="font-mono text-[10px] opacity-65">{m.number}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </SlideDrawer>
    </div>
  );
};
