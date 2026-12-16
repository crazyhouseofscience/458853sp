import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowRight,
  Atom,
  ChevronRight,
  Compass,
  HelpCircle,
  Layers,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { ELEMENTS, ELEMENT_BY_NUMBER } from '../data/elements';
import { ChemicalElement } from '../types/chemistry';

interface PeriodAtomComparisonLabProps {
  initialPeriod?: number;
  selectedElement: ChemicalElement;
  onInspectElementInTable: (el: ChemicalElement) => void;
  isDark: boolean;
}

export type AtomCompareMode = 'period' | 'group' | 'custom';

const POPULAR_GROUPS: { id: number; name: string; shortName: string }[] = [
  { id: 1, name: 'Group 1 · Alkali Metals (ns¹)', shortName: 'G1 Alkali' },
  { id: 2, name: 'Group 2 · Alkaline Earth (ns²)', shortName: 'G2 Alk. Earth' },
  { id: 13, name: 'Group 13 · Boron Group (ns² np¹)', shortName: 'G13 Boron' },
  { id: 14, name: 'Group 14 · Carbon Group (ns² np²)', shortName: 'G14 Carbon' },
  { id: 15, name: 'Group 15 · Nitrogen Group (ns² np³)', shortName: 'G15 Nitrogen' },
  { id: 16, name: 'Group 16 · Oxygen Group (ns² np⁴)', shortName: 'G16 Chalcogen' },
  { id: 17, name: 'Group 17 · Halogens (ns² np⁵)', shortName: 'G17 Halogens' },
  { id: 18, name: 'Group 18 · Noble Gases (ns² np⁶)', shortName: 'G18 Noble Gas' },
];

const PERIOD_LIST = [1, 2, 3, 4, 5, 6];

export const PeriodAtomComparisonLab: React.FC<PeriodAtomComparisonLabProps> = ({
  initialPeriod = 2,
  selectedElement,
  onInspectElementInTable,
  isDark,
}) => {
  const [compareMode, setCompareMode] = useState<AtomCompareMode>('period');
  const [selectedPeriod, setSelectedPeriod] = useState<number>(
    selectedElement.period >= 1 && selectedElement.period <= 6 ? selectedElement.period : 2
  );
  const [selectedGroup, setSelectedGroup] = useState<number>(
    selectedElement.group && selectedElement.group >= 1 && selectedElement.group <= 18
      ? selectedElement.group
      : 1
  );

  const [atomA, setAtomA] = useState<ChemicalElement>(() => {
    const periodList = ELEMENTS.filter((e) => e.period === 2);
    return periodList[0] ?? ELEMENTS[2]; // Li
  });

  const [atomB, setAtomB] = useState<ChemicalElement>(() => {
    const periodList = ELEMENTS.filter((e) => e.period === 2);
    return periodList[periodList.length - 1] ?? ELEMENTS[9]; // Ne
  });

  // Relative true physical scale vs normalized fit
  const [relativeScale, setRelativeScale] = useState<boolean>(true);
  const [isRotating, setIsRotating] = useState<boolean>(true);

  // Available elements depending on compareMode
  const availableElements = useMemo(() => {
    if (compareMode === 'period') {
      return ELEMENTS.filter((e) => e.period === selectedPeriod && e.block !== 'f');
    }
    if (compareMode === 'group') {
      return ELEMENTS.filter((e) => e.group === selectedGroup && e.block !== 'f');
    }
    return ELEMENTS.slice(0, 86);
  }, [compareMode, selectedPeriod, selectedGroup]);

  // Sync atoms when period/group changes
  useEffect(() => {
    if (compareMode === 'period') {
      const list = ELEMENTS.filter((e) => e.period === selectedPeriod && e.block !== 'f');
      if (list.length >= 2) {
        setAtomA(list[0]);
        setAtomB(list[list.length - 1]);
      }
    } else if (compareMode === 'group') {
      const list = ELEMENTS.filter((e) => e.group === selectedGroup && e.block !== 'f');
      if (list.length >= 2) {
        setAtomA(list[0]);
        setAtomB(list[list.length - 1]);
      }
    }
  }, [compareMode, selectedPeriod, selectedGroup]);

  // Telemetry Calculations for both atoms
  const statsA = useMemo(() => calculateAtomStats(atomA), [atomA]);
  const statsB = useMemo(() => calculateAtomStats(atomB), [atomB]);

  // Max radius for scale calculation
  const maxRadiusPm = Math.max(statsA.radius, statsB.radius, 100);

  return (
    <div className="h-full w-full relative overflow-hidden flex flex-col gap-2.5 p-2 sm:p-3 bg-[#F8FAFC] dark:bg-[#080D1A] text-slate-900 dark:text-slate-100">
      {/* Top Header Card */}
      <header className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/90 rounded-2xl p-3 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/10 dark:bg-cyan-500/20 border border-indigo-500/30 dark:border-cyan-400/40 flex items-center justify-center text-indigo-600 dark:text-cyan-400 font-extrabold shrink-0 shadow-xs">
            <Atom className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">
              3D Atom Comparison Lab
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
              Model reasons for Atomic Radius: Compare <strong className="text-indigo-600 dark:text-cyan-400">Energy Levels (n)</strong>, <strong className="text-amber-600 dark:text-amber-400">Nuclear Charge (Z_eff)</strong>, and <strong className="text-emerald-600 dark:text-emerald-400">Coulombic Attraction</strong>.
            </p>
          </div>
        </div>

        {/* Comparison Mode Tabs: Across Row vs Down Column vs Custom */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex items-center p-1 bg-slate-100 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-600 rounded-xl shadow-inner"
            role="tablist"
            aria-label="Atomic comparison dimension"
          >
            <button
              type="button"
              role="tab"
              aria-selected={compareMode === 'period'}
              onClick={() => setCompareMode('period')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                compareMode === 'period'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-sm'
                  : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowRight className="w-4 h-4 text-amber-300 dark:text-slate-900" />
              <span>Across Period (Row)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={compareMode === 'group'}
              onClick={() => setCompareMode('group')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                compareMode === 'group'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-sm'
                  : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ArrowDown className="w-4 h-4 text-emerald-300 dark:text-slate-900" />
              <span>Down Group (Energy Levels)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={compareMode === 'custom'}
              onClick={() => setCompareMode('custom')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg transition-all cursor-pointer ${
                compareMode === 'custom'
                  ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-sm'
                  : 'text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Compass className="w-4 h-4" />
              <span>Free Pick</span>
            </button>
          </div>

          {/* Dimension Selector (Period Buttons or Group Dropdown) */}
          {compareMode === 'period' && (
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#0B1120] p-1 rounded-xl border border-slate-300 dark:border-slate-600">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 px-1.5">
                Period:
              </span>
              {PERIOD_LIST.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSelectedPeriod(p)}
                  className={`w-7 h-7 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    selectedPeriod === p
                      ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  P{p}
                </button>
              ))}
            </div>
          )}

          {compareMode === 'group' && (
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Select Group Column"
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(Number(e.target.value))}
                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0B1120] text-xs sm:text-sm font-bold text-slate-900 dark:text-white cursor-pointer shadow-xs focus:ring-2 focus:ring-indigo-500"
              >
                {POPULAR_GROUPS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* True Physical Size vs Fit scale toggle */}
          <button
            type="button"
            onClick={() => setRelativeScale((prev) => !prev)}
            title="Toggle True Relative Physical Radius scaling"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              relativeScale
                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-400 dark:text-emerald-200'
                : 'bg-slate-50 border-slate-300 text-slate-700 dark:bg-[#0B1120] dark:border-slate-600 dark:text-slate-300'
            }`}
          >
            {relativeScale ? <Maximize2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Minimize2 className="w-3.5 h-3.5" />}
            <span>{relativeScale ? 'True Size Ratio: ON' : 'Normalized Size'}</span>
          </button>
        </div>
      </header>

      {/* Main Center Stage: 2 Large High-Contrast 3D Atom Cards */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-3 overflow-hidden">
        <AtomDisplayCard
          label={compareMode === 'group' ? 'Atom 1 (Upper Row · Fewer Energy Levels)' : 'Atom A (Left of Period)'}
          element={atomA}
          stats={statsA}
          availableElements={availableElements}
          onSelectElement={setAtomA}
          onInspect={onInspectElementInTable}
          isDark={isDark}
          relativeScale={relativeScale}
          scaleRatio={statsA.radius / maxRadiusPm}
          isRotating={isRotating}
          accent="left"
        />

        <AtomDisplayCard
          label={compareMode === 'group' ? 'Atom 2 (Lower Row · More Energy Levels)' : 'Atom B (Right of Period)'}
          element={atomB}
          stats={statsB}
          availableElements={availableElements}
          onSelectElement={setAtomB}
          onInspect={onInspectElementInTable}
          isDark={isDark}
          relativeScale={relativeScale}
          scaleRatio={statsB.radius / maxRadiusPm}
          isRotating={isRotating}
          accent="right"
        />
      </div>

      {/* Bottom Concept & Coulombic Takeaway Banner */}
      <footer className="shrink-0 bg-white dark:bg-[#11192A] border border-slate-200 dark:border-slate-700/90 rounded-2xl p-3 sm:px-4 sm:py-2.5 flex flex-col md:flex-row items-center justify-between gap-3 shadow-xs">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-500 border border-amber-500/30 flex items-center justify-center font-bold shrink-0">
            <Zap className="w-5 h-5 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="min-w-0 text-xs sm:text-sm">
            <div className="font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Scientific Cause &amp; Coulombic Principle:</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-mono font-bold bg-indigo-100 text-indigo-900 dark:bg-cyan-950 dark:text-cyan-300">
                F ∝ (q₁ · q₂) / r²
              </span>
            </div>
            <p className="text-slate-700 dark:text-slate-200 leading-snug mt-0.5">
              {compareMode === 'group' ? (
                <>
                  Going <strong className="text-emerald-600 dark:text-emerald-400">DOWN A GROUP</strong>, each row adds a new <strong className="text-cyan-600 dark:text-cyan-300">Principal Energy Level (n = {statsA.energyLevels} → {statsB.energyLevels})</strong> with added core electron shielding. Even though nuclear charge increases, the greater distance <strong className="text-amber-600 dark:text-amber-300 font-mono">r</strong> weakens the inward Coulombic pull exponentially (<span className="font-mono">F ∝ 1/r²</span>), causing the atom to expand from <strong className="font-mono font-bold text-slate-900 dark:text-white">{statsA.radius} pm</strong> to <strong className="font-mono font-bold text-slate-900 dark:text-white">{statsB.radius} pm</strong>.
                </>
              ) : (
                <>
                  Moving <strong className="text-indigo-600 dark:text-cyan-400">ACROSS A PERIOD</strong>, all valence electrons occupy the same principal energy level (<strong className="font-mono">n = {statsA.energyLevels}</strong>) with constant core shielding. Protons increase from <strong className="font-mono">Z = {statsA.protons}</strong> to <strong className="font-mono">Z = {statsB.protons}</strong>, raising <strong className="text-amber-600 dark:text-amber-300">Effective Nuclear Charge (Z_eff = {statsA.zEff.toFixed(1)} → {statsB.zEff.toFixed(1)})</strong>, which pulls electrons inward tighter and shrinks the atomic radius from <strong className="font-mono font-bold text-slate-900 dark:text-white">{statsA.radius} pm</strong> down to <strong className="font-mono font-bold text-slate-900 dark:text-white">{statsB.radius} pm</strong>.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Global Pause/Rotate Toggle */}
        <button
          type="button"
          onClick={() => setIsRotating((p) => !p)}
          className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#162034] text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-cyan-400 cursor-pointer transition-colors"
        >
          {isRotating ? <Pause className="w-4 h-4 text-amber-500" /> : <Play className="w-4 h-4 text-emerald-500" />}
          <span>{isRotating ? 'Pause Orbit Rotation' : 'Resume Rotation'}</span>
        </button>
      </footer>
    </div>
  );
};

// Calculations Helper
function calculateAtomStats(el: ChemicalElement) {
  const protons = el.number;
  const shells = el.shells.filter((c) => c > 0);
  const energyLevels = shells.length; // n = number of occupied shells
  const valenceElectrons = shells[shells.length - 1] ?? 1;
  const coreElectrons = protons - valenceElectrons;

  // Slater approximation for shielding S
  const shielding = coreElectrons + Math.max(0, valenceElectrons - 1) * 0.35;
  const zEff = Math.max(0.8, protons - shielding);
  const radius = el.atomicRadius ?? 100;

  // Coulombic force proxy score
  const coulombicScore = Number(((zEff * 10000) / (radius * radius)).toFixed(1));

  return {
    protons,
    energyLevels,
    shells,
    valenceElectrons,
    coreElectrons,
    shielding,
    zEff,
    radius,
    coulombicScore,
  };
}

interface AtomDisplayCardProps {
  label: string;
  element: ChemicalElement;
  stats: ReturnType<typeof calculateAtomStats>;
  availableElements: ChemicalElement[];
  onSelectElement: (el: ChemicalElement) => void;
  onInspect: (el: ChemicalElement) => void;
  isDark: boolean;
  relativeScale: boolean;
  scaleRatio: number;
  isRotating: boolean;
  accent: 'left' | 'right';
}

const AtomDisplayCard: React.FC<AtomDisplayCardProps> = ({
  label,
  element,
  stats,
  availableElements,
  onSelectElement,
  onInspect,
  isDark,
  relativeScale,
  scaleRatio,
  isRotating,
  accent,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  // 3D Three.js Bohr Atom with scaled rings and distinct valence highlight
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth || 360;
    const height = mount.clientHeight || 280;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? 0x070c18 : 0x090f1d); // High-contrast dark viewport

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 3.2, 7.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
    scene.add(ambientLight);
    const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
    dirLight.position.set(6, 12, 8);
    scene.add(dirLight);

    // Grid plane for visual depth & spatial scale
    const grid = new THREE.GridHelper(10, 20, 0x334155, 0x1e293b);
    grid.position.y = -2.2;
    scene.add(grid);

    // Atom Root Group
    const atomGroup = new THREE.Group();
    // Physical size scaling applied to atom group
    const scaleFactor = relativeScale ? Math.max(0.45, Math.min(1.35, scaleRatio * 1.15)) : 1.0;
    atomGroup.scale.set(scaleFactor, scaleFactor, scaleFactor);
    scene.add(atomGroup);

    // Nucleus with Protons (Red) & Neutrons (Slate)
    const nucleusGroup = new THREE.Group();
    atomGroup.add(nucleusGroup);
    const protonGeo = new THREE.SphereGeometry(0.2, 24, 24);
    const protonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.25, metalness: 0.1, emissive: 0x991b1b, emissiveIntensity: 0.3 });
    const neutronMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4, metalness: 0.05 });

    const pCount = element.number;
    const nCount = Math.round(element.atomicMass - pCount);
    const totalNuc = Math.min(22, Math.max(1, pCount + Math.max(0, nCount)));
    for (let i = 0; i < totalNuc; i++) {
      const mesh = new THREE.Mesh(protonGeo, i % 2 === 0 ? protonMat : neutronMat);
      const phi = Math.acos(-1 + (2 * i) / totalNuc);
      const theta = Math.sqrt(totalNuc * Math.PI) * phi;
      const radius = 0.24 * Math.cbrt(i / totalNuc);
      mesh.position.set(
        radius * Math.cos(theta) * Math.sin(phi),
        radius * Math.sin(theta) * Math.sin(phi),
        radius * Math.cos(phi)
      );
      nucleusGroup.add(mesh);
    }

    // Electron Shells
    const orbitPivots: { group: THREE.Group; speed: number }[] = [];
    const coreElectronGeo = new THREE.SphereGeometry(0.12, 16, 16);
    const coreElectronMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.5, roughness: 0.2 });

    const valenceElectronGeo = new THREE.SphereGeometry(0.16, 20, 20);
    const valenceElectronMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.7, roughness: 0.15 });

    stats.shells.forEach((count, sIdx) => {
      const isValence = sIdx === stats.shells.length - 1;
      const shellRadius = 1.05 + sIdx * 0.68;

      // Orbit Ring Geometry
      const ringGeo = new THREE.RingGeometry(shellRadius - 0.02, shellRadius + 0.02, 72);
      const ringMat = new THREE.MeshBasicMaterial({
        color: isValence ? 0xfacc15 : 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isValence ? 0.6 : 0.25,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI / 2;
      atomGroup.add(ring);

      const spinPivot = new THREE.Group();
      spinPivot.rotation.z = sIdx * 0.45;
      spinPivot.rotation.x = sIdx * 0.3;
      atomGroup.add(spinPivot);
      orbitPivots.push({ group: spinPivot, speed: (sIdx % 2 === 0 ? 1 : -1) * (1.1 / (1 + sIdx * 0.3)) });

      for (let e = 0; e < count; e++) {
        const angle = (e / count) * Math.PI * 2;
        const eMesh = new THREE.Mesh(
          isValence ? valenceElectronGeo : coreElectronGeo,
          isValence ? valenceElectronMat : coreElectronMat
        );
        eMesh.position.set(Math.cos(angle) * shellRadius, 0, Math.sin(angle) * shellRadius);
        spinPivot.add(eMesh);
      }
    });

    let frameId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      const delta = clock.getDelta();
      if (isRotating) {
        orbitPivots.forEach((p) => {
          p.group.rotation.y += p.speed * delta;
        });
        nucleusGroup.rotation.y += 0.3 * delta;
      }
      controls.update();
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(animate);
    };
    animate();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 100);
        const h = Math.max(entry.contentRect.height, 120);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(mount);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [element, stats, relativeScale, scaleRatio, isRotating, isDark]);

  return (
    <div className="bg-white dark:bg-[#11192A] border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-3 sm:p-4 flex flex-col justify-between gap-3 overflow-hidden shadow-md">
      {/* Top Card Bar: Atom Label + Select Dropdown + Quick Table Inspect */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-700">
        <div>
          <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-cyan-400 block">
            {label}
          </span>
          <div className="flex items-center gap-2 mt-0.5">
            <select
              aria-label={`Select ${label}`}
              value={element.number}
              onChange={(e) => {
                const found = availableElements.find((el) => el.number === Number(e.target.value));
                if (found) onSelectElement(found);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0B1120] text-sm sm:text-base font-extrabold text-slate-900 dark:text-white cursor-pointer shadow-xs focus:ring-2 focus:ring-indigo-500"
            >
              {availableElements.map((el) => (
                <option key={el.number} value={el.number}>
                  {el.number}. {el.symbol} — {el.name} ({el.atomicRadius ?? '—'} pm)
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onInspect(element)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-cyan-950/60 dark:hover:bg-cyan-900/60 dark:text-cyan-300 text-xs sm:text-sm font-bold border border-indigo-200 dark:border-cyan-800 transition-colors cursor-pointer"
        >
          <span>Table View</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3D Viewport with High-Contrast Deep-Space Canvas */}
      <div className="relative w-full h-[210px] sm:h-[240px] rounded-xl overflow-hidden border border-slate-800 shadow-inner">
        <div ref={mountRef} className="w-full h-full" />

        {/* Floating Physical Radius & Scale Overlay Badge */}
        <div className="absolute top-2 left-2 flex items-center gap-2">
          <div className="px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-white font-mono text-xs font-bold shadow-md">
            Radius: <strong className="text-amber-400">{stats.radius} pm</strong>
          </div>
          {relativeScale && (
            <div className="px-2 py-1 rounded-lg bg-emerald-950/90 border border-emerald-500/50 text-emerald-300 text-xs font-mono font-bold shadow-md">
              Scale: {(scaleRatio * 100).toFixed(0)}%
            </div>
          )}
        </div>

        {/* Orbit Legend */}
        <div className="absolute bottom-2 right-2 flex items-center gap-3 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-700 text-xs font-mono">
          <span className="flex items-center gap-1.5 text-cyan-300 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 inline-block" />
            Core ({stats.coreElectrons}e⁻)
          </span>
          <span className="flex items-center gap-1.5 text-amber-300 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
            Valence ({stats.valenceElectrons}e⁻)
          </span>
        </div>
      </div>

      {/* Energy Levels (n) Ladder Banner */}
      <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#131B2C] border border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold text-slate-800 dark:text-slate-100">
            Energy Levels:
          </span>
          <span className="px-2 py-0.5 rounded-md bg-cyan-600 text-white dark:bg-cyan-400 dark:text-slate-950 font-mono font-extrabold text-xs sm:text-sm shadow-xs">
            n = {stats.energyLevels}
          </span>
        </div>

        {/* Shells Breakdown pills */}
        <div className="flex flex-wrap items-center gap-1 font-mono text-xs">
          {stats.shells.map((count, idx) => {
            const isVal = idx === stats.shells.length - 1;
            return (
              <span
                key={idx}
                className={`px-2 py-0.5 rounded-md border font-bold ${
                  isVal
                    ? 'bg-amber-100 dark:bg-amber-950/70 border-amber-400 text-amber-900 dark:text-amber-200'
                    : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200'
                }`}
              >
                n{idx + 1}:{count}e⁻{isVal ? '★' : ''}
              </span>
            );
          })}
        </div>
      </div>

      {/* Key High-Contrast Scientific Metrics Grid (Large, Readable Fonts) */}
      <div className="grid grid-cols-3 gap-2 text-center">
        {/* Metric 1: Protons / Nuclear Charge */}
        <div className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60">
          <div className="text-xs font-bold text-rose-800 dark:text-rose-300 uppercase tracking-wider">
            Nuclear Charge (Z)
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono text-rose-900 dark:text-rose-100 mt-0.5">
            +{stats.protons}p⁺
          </div>
          <div className="text-xs text-rose-700/80 dark:text-rose-300/80 mt-0.5 font-medium">
            Core Shielding S = {stats.shielding.toFixed(1)}
          </div>
        </div>

        {/* Metric 2: Effective Nuclear Charge Z_eff */}
        <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60">
          <div className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
            Effective Z (Z_eff)
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono text-amber-900 dark:text-amber-200 mt-0.5">
            +{stats.zEff.toFixed(2)}
          </div>
          <div className="text-xs text-amber-700/80 dark:text-amber-300/80 mt-0.5 font-medium">
            Z_eff = Z - Shielding
          </div>
        </div>

        {/* Metric 3: Atomic Radius */}
        <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60">
          <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300 uppercase tracking-wider">
            Atomic Radius (r)
          </div>
          <div className="text-lg sm:text-xl font-extrabold font-mono text-emerald-900 dark:text-emerald-200 mt-0.5">
            {stats.radius} pm
          </div>
          <div className="text-xs text-emerald-700/80 dark:text-emerald-300/80 mt-0.5 font-medium">
            Picometers (10⁻¹² m)
          </div>
        </div>
      </div>

      {/* Coulombic Force Score Readout Bar */}
      <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-indigo-50/90 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/80 text-xs sm:text-sm">
        <span className="font-extrabold text-indigo-950 dark:text-indigo-200">
          Coulombic Pull Score (<span className="font-mono text-indigo-700 dark:text-cyan-400">F ∝ Z_eff / r²</span>):
        </span>
        <span className="font-mono font-extrabold text-base sm:text-lg text-indigo-700 dark:text-cyan-400 bg-white dark:bg-slate-900 px-2.5 py-0.5 rounded-lg border border-indigo-300 dark:border-indigo-700 shadow-xs">
          {stats.coulombicScore}
        </span>
      </div>
    </div>
  );
};
