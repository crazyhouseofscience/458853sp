import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Atom,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { ELEMENTS } from '../data/elements';
import { CATEGORY_META, TREND_METRICS } from '../data/groups';
import { ChemicalElement, TrendPropertyKey } from '../types/chemistry';
import {
  buildQuantumOrbitalAtom3D,
  OrbitalElectronMotion,
  updateOrbitalElectrons,
} from '../utils/quantum3DAtomBuilder';

export type View3DMode = 'landscape' | 'atom';
export type Atom3DModelType = 'bohr' | 'quantum';
export type LandscapeTrendMetric = TrendPropertyKey | 'flat';
export type FBlock3DMode = 'hidden' | 'inline' | 'below';

interface Periodic3DViewProps {
  selectedElement: ChemicalElement;
  onSelectElement: (el: ChemicalElement) => void;
  initial3DMode?: View3DMode;
  onModeChange?: (mode: View3DMode) => void;
  initialMetric?: LandscapeTrendMetric;
  dimmedElementNumbers?: Set<number>;
  fBlockMode?: FBlock3DMode;
  onFBlockModeChange?: (mode: FBlock3DMode) => void;
  isDark: boolean;
  heightClass?: string;
  embeddedCompact?: boolean;
}

type CameraPreset = 'iso' | 'front' | 'side' | 'top';

// Pre-allocated scratch math objects (Zero GC inside render loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _targetCamPos = new THREE.Vector3();
const _targetTargetPos = new THREE.Vector3();

const CATEGORY_HEX: Record<string, number> = {
  'alkali-metal': 0xe11d48,
  'alkaline-earth': 0xd97706,
  lanthanide: 0x0891b2,
  actinide: 0xea580c,
  'transition-metal': 0x0284c7,
  'post-transition': 0x0d9488,
  metalloid: 0x059669,
  nonmetal: 0x4f46e5,
  halogen: 0xc026d3,
  'noble-gas': 0x7c3aed,
};

const METRIC_HIGHLIGHT_HEX: Record<TrendPropertyKey, { low: number; high: number }> = {
  electronegativity: { low: 0x1e293b, high: 0x0ea5e9 },
  ionizationEnergy: { low: 0x1e293b, high: 0xf59e0b },
  electronAffinity: { low: 0x1e293b, high: 0x10b981 },
  atomicRadius: { low: 0x1e293b, high: 0xf43f5e },
  oxidationStates: { low: 0x1e293b, high: 0x8b5cf6 },
};

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const Periodic3DView: React.FC<Periodic3DViewProps> = ({
  selectedElement,
  onSelectElement,
  initial3DMode = 'landscape',
  onModeChange,
  initialMetric = 'electronegativity',
  dimmedElementNumbers,
  fBlockMode: controlledFBlockMode,
  onFBlockModeChange,
  isDark,
  heightClass = 'h-[480px] sm:h-[560px]',
  embeddedCompact = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  const [mode, setMode] = useState<View3DMode>(initial3DMode);
  const [atomModelType, setAtomModelType] = useState<Atom3DModelType>('bohr');
  const [quantumValenceOnly, setQuantumValenceOnly] = useState<boolean>(false);
  const [metric, setMetric] = useState<LandscapeTrendMetric>(initialMetric);
  const [internalFBlockMode, setInternalFBlockMode] = useState<FBlock3DMode>('hidden');
  const [atomPlaying, setAtomPlaying] = useState<boolean>(true);
  const [hudCollapsed, setHudCollapsed] = useState<boolean>(false);
  const [hoveredEl, setHoveredEl] = useState<ChemicalElement | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [cameraPresetTick, setCameraPresetTick] = useState<{
    preset: CameraPreset;
    seq: number;
  }>({ preset: 'iso', seq: 0 });

  const activeFBlockMode = controlledFBlockMode ?? internalFBlockMode;
  const setFBlockMode = (next: FBlock3DMode) => {
    if (controlledFBlockMode === undefined) {
      setInternalFBlockMode(next);
    }
    onFBlockModeChange?.(next);
  };

  // Sync external initial props when user clicks "3D Atom" or switches trend metric
  useEffect(() => {
    setMode(initial3DMode);
  }, [initial3DMode]);

  useEffect(() => {
    setMetric(initialMetric);
  }, [initialMetric]);

  // Mutable refs so React state updates never recreate the WebGL context
  const stateRef = useRef({
    mode,
    atomModelType,
    quantumValenceOnly,
    metric,
    fBlockMode: activeFBlockMode,
    atomPlaying,
    selectedNumber: selectedElement.number,
    dimmedSet: dimmedElementNumbers,
    isDark,
  });
  stateRef.current = {
    mode,
    atomModelType,
    quantumValenceOnly,
    metric,
    fBlockMode: activeFBlockMode,
    atomPlaying,
    selectedNumber: selectedElement.number,
    dimmedSet: dimmedElementNumbers,
    isDark,
  };

  const onSelectRef = useRef(onSelectElement);
  onSelectRef.current = onSelectElement;

  const setHoveredRef = useRef(setHoveredEl);
  setHoveredRef.current = setHoveredEl;

  // Imperative camera transition ref
  const cameraAnimRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(0, 12.2, 18.8),
    target: new THREE.Vector3(0, 1.3, 0),
  });

  // Trigger camera preset smoothly
  const triggerCameraPreset = (preset: CameraPreset) => {
    setCameraPresetTick((prev) => ({ preset, seq: prev.seq + 1 }));
  };

  const prevModeRef = useRef<View3DMode>(mode);
  const prevFBlockRef = useRef<FBlock3DMode>(activeFBlockMode);
  useEffect(() => {
    const modeChanged = prevModeRef.current !== mode;
    const fBlockChanged = prevFBlockRef.current !== activeFBlockMode;
    prevModeRef.current = mode;
    prevFBlockRef.current = activeFBlockMode;
    if (!modeChanged && !fBlockChanged && cameraPresetTick.seq === 0 && mode === 'landscape') return;
    if (mode === 'atom') {
      cameraAnimRef.current.pos.set(0, 5.5, 13.5);
      cameraAnimRef.current.target.set(0, 0, 0);
      cameraAnimRef.current.active = true;
      return;
    }
    const p = cameraPresetTick.preset;
    const isWide = activeFBlockMode === 'inline';
    const isBelow = activeFBlockMode === 'below';
    const zCenter = isBelow ? 0.5 : 0;

    if (p === 'iso') {
      cameraAnimRef.current.pos.set(
        0,
        isWide ? 17.5 : isBelow ? 13.5 : 12.2,
        isWide ? 31.5 : isBelow ? 20.5 : 18.8
      );
      cameraAnimRef.current.target.set(0, 1.4, zCenter);
    } else if (p === 'front') {
      cameraAnimRef.current.pos.set(0, isWide ? 5.6 : 4.5, isWide ? 34 : 21.5);
      cameraAnimRef.current.target.set(0, 2.2, zCenter);
    } else if (p === 'side') {
      cameraAnimRef.current.pos.set(isWide ? 30 : 21, 6.5, zCenter);
      cameraAnimRef.current.target.set(0, 2.0, zCenter);
    } else if (p === 'top') {
      cameraAnimRef.current.pos.set(0, isWide ? 35 : isBelow ? 24 : 21.5, isWide ? 3.5 : 2.2);
      cameraAnimRef.current.target.set(0, 0, zCenter);
    }
    cameraAnimRef.current.active = true;
  }, [cameraPresetTick, mode, activeFBlockMode]);

  // Keyboard 'H' shortcut to toggle HUD controls when focused inside/near viewport
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (!isInput && e.key.toLowerCase() === 'h') {
        setHudCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Compute normalized height values [0.25 .. 6.0] for each of the 118 elements per metric
  const targetHeights = useMemo(() => {
    if (metric === 'flat') {
      return ELEMENTS.map(() => 0.42);
    }
    const rawValues = ELEMENTS.map((el) =>
      metric === 'oxidationStates' ? el.oxidationStates.length : el[metric]
    );
    const valid = rawValues.filter((v): v is number => v !== null);
    const min = valid.length ? Math.min(...valid) : 0;
    const max = valid.length ? Math.max(...valid) : 1;
    const span = max - min || 1;

    return rawValues.map((val) => {
      if (val === null) return 0.22;
      const norm = (val - min) / span;
      return 0.35 + norm * 5.4;
    });
  }, [metric]);

  const targetHeightsRef = useRef<number[]>(targetHeights);
  targetHeightsRef.current = targetHeights;

  // Rebuild 3D Atom group when selectedElement or atom model type changes
  const atomRebuildTriggerRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    atomRebuildTriggerRef.current?.();
  }, [selectedElement.number, atomModelType, quantumValenceOnly, isDark]);

  // Update scene theme colors dynamically when dark mode toggles
  const themeSyncRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    themeSyncRef.current?.();
  }, [isDark]);

  // Initialize Three.js Scene once
  useEffect(() => {
    const mount = containerRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = mount.clientWidth || 800;
    const height = mount.clientHeight || 500;

    const scene = new THREE.Scene();
    const bgHex = stateRef.current.isDark ? 0x0b1120 : 0xf1f5f9;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.015);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 180);
    const initWide = stateRef.current.fBlockMode === 'inline';
    const initBelow = stateRef.current.fBlockMode === 'below';
    camera.position.set(
      0,
      initWide ? 17.5 : initBelow ? 13.5 : 12.2,
      initWide ? 31.5 : initBelow ? 20.5 : 18.8
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Procedural Studio Environment Map
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.2);
    keyLight.position.set(16, 26, 18);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 75;
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 15;
    keyLight.shadow.camera.bottom = -15;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-16, 12, -16);
    scene.add(rimLight);

    // OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.4, initBelow ? 0.5 : 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 4.5;
    controls.maxDistance = 60;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    controls.addEventListener('start', () => {
      cameraAnimRef.current.active = false;
    });

    // -----------------------------------------------------------------------
    // GROUP 1: 3D Periodic Trends Landscape
    // -----------------------------------------------------------------------
    const landscapeGroup = new THREE.Group();
    scene.add(landscapeGroup);

    // Base laboratory pedestal platform & subtle calibration grid (unit-sized so scale smoothly animates between 18-col & 32-col!)
    const baseGeo = new THREE.BoxGeometry(1, 0.3, 1);
    const baseMat = new THREE.MeshStandardMaterial({
      color: stateRef.current.isDark ? 0x111827 : 0xe2e8f0,
      roughness: 0.75,
      metalness: 0.15,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.scale.set(20.6, 1, 9.0);
    baseMesh.position.set(0, -0.16, 0);
    baseMesh.receiveShadow = true;
    landscapeGroup.add(baseMesh);

    const gridHelper = new THREE.GridHelper(1, 24, 0x38bdf8, 0x475569);
    gridHelper.scale.set(20.6, 1, 9.0);
    gridHelper.position.set(0, 0.005, 0);
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.22;
    (gridHelper.material as THREE.Material).polygonOffset = true;
    (gridHelper.material as THREE.Material).polygonOffsetFactor = -1;
    landscapeGroup.add(gridHelper);

    // Instanced columns for all 118 elements (box with subtle top cap)
    const count = ELEMENTS.length;
    const colGeo = new THREE.BoxGeometry(0.78, 1, 0.78);
    // Translate geometry so y=0 sits flush on the pedestal!
    colGeo.translate(0, 0.5, 0);
    const colMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.32,
      metalness: 0.25,
    });
    const columnsInstanced = new THREE.InstancedMesh(colGeo, colMat, count);
    columnsInstanced.castShadow = !isSoftwareGl;
    columnsInstanced.receiveShadow = !isSoftwareGl;
    columnsInstanced.frustumCulled = false;
    landscapeGroup.add(columnsInstanced);

    // Selection & Hover Ring Cursor on Landscape
    const cursorGeo = new THREE.RingGeometry(0.46, 0.56, 4);
    cursorGeo.rotateZ(Math.PI / 4);
    cursorGeo.rotateX(-Math.PI / 2);
    const cursorMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      side: THREE.DoubleSide,
    });
    const selectionRing = new THREE.Mesh(cursorGeo, cursorMat);
    selectionRing.position.y = 0.03;
    landscapeGroup.add(selectionRing);

    const getElementTargetLayout = (
      el: ChemicalElement,
      fbMode: FBlock3DMode
    ): { x: number; z: number; visible: boolean } => {
      if (fbMode === 'below') {
        const x = (el.gridCol - 9.5) * 1.06;
        const rowOffset = el.gridRow >= 9 ? el.gridRow - 0.5 : el.gridRow;
        const z = (rowOffset - 5.2) * 1.06;
        return { x, z, visible: true };
      }

      if (fbMode === 'inline') {
        // True 32-column long-form periodic table:
        // Cols 1-2: s-block | Cols 3-16: 14 f-block (La-Yb, Ac-No) | Col 17: Group 3 (Sc, Y, Lu, Lr) | Cols 18-32: Groups 4-18
        let col: number;
        let row: number;
        if (el.block === 'f') {
          col = el.period === 6 ? el.number - 57 + 3 : el.number - 89 + 3;
          row = el.period;
        } else if (el.number === 71 || el.number === 103) {
          col = 17;
          row = el.period;
        } else if (el.gridCol <= 2) {
          col = el.gridCol;
          row = el.gridRow;
        } else {
          col = el.gridCol + 14;
          row = el.gridRow;
        }
        return {
          x: (col - 16.5) * 1.02,
          z: (row - 4.0) * 1.06,
          visible: true,
        };
      }

      // 'hidden': Clean 18-column table (Rows 1–7 only) with Lu (71) & Lr (103) seated cleanly in Group 3!
      if (el.block === 'f') {
        const x = (2.5 - 9.5) * 1.06;
        const z = (el.period - 4.0) * 1.06;
        return { x, z, visible: false };
      }
      if (el.number === 71 || el.number === 103) {
        return {
          x: (3 - 9.5) * 1.06,
          z: (el.period - 4.0) * 1.06,
          visible: true,
        };
      }
      return {
        x: (el.gridCol - 9.5) * 1.06,
        z: (el.gridRow - 4.0) * 1.06,
        visible: true,
      };
    };

    const currentHeights = new Float32Array(count);
    const currentX = new Float32Array(count);
    const currentZ = new Float32Array(count);
    const currentScaleXZ = new Float32Array(count);

    ELEMENTS.forEach((el, i) => {
      const initLayout = getElementTargetLayout(el, stateRef.current.fBlockMode);
      currentX[i] = initLayout.x;
      currentZ[i] = initLayout.z;
      currentScaleXZ[i] = initLayout.visible ? 1 : 0;
      currentHeights[i] = initLayout.visible ? (targetHeightsRef.current[i] ?? 0.35) : 0;
    });

    // -----------------------------------------------------------------------
    // GROUP 2: 3D Composite Atom Model
    // -----------------------------------------------------------------------
    const atomGroup = new THREE.Group();
    atomGroup.visible = false;
    scene.add(atomGroup);

    // Contact shadow plane under atom
    const shadowCanvas = document.createElement('canvas');
    shadowCanvas.width = 128;
    shadowCanvas.height = 128;
    const sCtx = shadowCanvas.getContext('2d');
    if (sCtx) {
      const grad = sCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
      grad.addColorStop(0, 'rgba(2, 6, 23, 0.45)');
      grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
      sCtx.fillStyle = grad;
      sCtx.fillRect(0, 0, 128, 128);
    }
    const contactTex = new THREE.CanvasTexture(shadowCanvas);
    contactTex.colorSpace = THREE.SRGBColorSpace;
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 11),
      new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        depthWrite: false,
      })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = -4.2;
    atomGroup.add(contactPlane);

    const atomDynamicGroup = new THREE.Group();
    atomGroup.add(atomDynamicGroup);

    interface OrbitShellAnim {
      pivot: THREE.Group;
      speed: number;
    }
    let orbitShells: OrbitShellAnim[] = [];
    let quantumElectrons: OrbitalElectronMotion[] = [];
    let atomElapsedTime = 0;
    const atomDisposableGeos: THREE.BufferGeometry[] = [];
    const atomDisposableMats: THREE.Material[] = [];

    const clearAtomDynamic = () => {
      while (atomDynamicGroup.children.length > 0) {
        atomDynamicGroup.remove(atomDynamicGroup.children[0]);
      }
      atomDisposableGeos.forEach((g) => g.dispose());
      atomDisposableMats.forEach((m) => m.dispose());
      atomDisposableGeos.length = 0;
      atomDisposableMats.length = 0;
      orbitShells = [];
      quantumElectrons = [];
    };

    const buildAtomForElement = (el: ChemicalElement) => {
      clearAtomDynamic();

      if (stateRef.current.atomModelType === 'quantum') {
        const res = buildQuantumOrbitalAtom3D(atomDynamicGroup, el, {
          valenceOnly: stateRef.current.quantumValenceOnly,
          isDark: stateRef.current.isDark,
        });
        quantumElectrons = res.electronAnimations;
        atomDisposableGeos.push(...res.disposableGeos);
        atomDisposableMats.push(...res.disposableMats);
        return;
      }

      // Composite Multi-Nucleon Nucleus (protons + neutrons) for Bohr Rings mode
      const nucleusGroup = new THREE.Group();
      const nucleonCount = Math.min(Math.max(el.number * 2, 1), 36);
      const nucleonGeo = new THREE.SphereGeometry(0.18, 14, 14);
      const protonMat = new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        roughness: 0.28,
        metalness: 0.45,
      });
      const neutronMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.58,
        metalness: 0.15,
      });
      atomDisposableGeos.push(nucleonGeo);
      atomDisposableMats.push(protonMat, neutronMat);

      const goldenAngle = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < nucleonCount; i++) {
        const t = i / Math.max(nucleonCount, 1);
        const radius = nucleonCount === 1 ? 0 : 0.42 * Math.cbrt(t);
        const y = 1 - 2 * t;
        const rSlice = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;
        const mesh = new THREE.Mesh(
          nucleonGeo,
          i % 2 === 0 ? protonMat : neutronMat
        );
        mesh.position.set(
          Math.cos(theta) * rSlice * radius,
          y * radius,
          Math.sin(theta) * rSlice * radius
        );
        nucleusGroup.add(mesh);
      }
      atomDynamicGroup.add(nucleusGroup);

      // Orbital Shells & Animated 3D Electrons
      const electronGeo = new THREE.SphereGeometry(0.14, 14, 14);
      const valenceElectronMat = new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.3,
      });
      const coreElectronMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 0.45,
        roughness: 0.35,
        metalness: 0.25,
      });
      atomDisposableGeos.push(electronGeo);
      atomDisposableMats.push(valenceElectronMat, coreElectronMat);

      const shellCount = el.shells.length;
      el.shells.forEach((eCount, sIdx) => {
        const isValence = sIdx === shellCount - 1;
        const orbitRadius = 1.45 + sIdx * 0.72;

        const shellTiltGroup = new THREE.Group();
        shellTiltGroup.rotation.x = (sIdx % 3 === 0 ? 0.38 : sIdx % 3 === 1 ? -0.45 : 0.72) + sIdx * 0.14;
        shellTiltGroup.rotation.z = (sIdx % 2 === 0 ? 1 : -1) * (0.28 + sIdx * 0.19);
        atomDynamicGroup.add(shellTiltGroup);

        const torusGeo = new THREE.TorusGeometry(orbitRadius, isValence ? 0.028 : 0.016, 10, 84);
        const torusMat = new THREE.MeshStandardMaterial({
          color: isValence ? 0x0ea5e9 : 0x64748b,
          roughness: 0.4,
          metalness: 0.5,
          transparent: true,
          opacity: isValence ? 0.9 : 0.5,
        });
        atomDisposableGeos.push(torusGeo);
        atomDisposableMats.push(torusMat);

        const ringMesh = new THREE.Mesh(torusGeo, torusMat);
        ringMesh.rotation.x = Math.PI / 2;
        shellTiltGroup.add(ringMesh);

        const spinPivot = new THREE.Group();
        shellTiltGroup.add(spinPivot);

        for (let eIdx = 0; eIdx < eCount; eIdx++) {
          const angle = (eIdx / eCount) * Math.PI * 2;
          const eMesh = new THREE.Mesh(
            electronGeo,
            isValence ? valenceElectronMat : coreElectronMat
          );
          eMesh.position.set(
            Math.cos(angle) * orbitRadius,
            0,
            Math.sin(angle) * orbitRadius
          );
          spinPivot.add(eMesh);
        }

        orbitShells.push({
          pivot: spinPivot,
          speed: (sIdx % 2 === 0 ? 1 : -1) * (1.5 / (1 + sIdx * 0.45)),
        });
      });
    };

    buildAtomForElement(selectedElement);
    atomRebuildTriggerRef.current = () => {
      const el = ELEMENTS.find((e) => e.number === stateRef.current.selectedNumber);
      if (el) buildAtomForElement(el);
    };

    themeSyncRef.current = () => {
      const nextBg = stateRef.current.isDark ? 0x0b1120 : 0xf1f5f9;
      (scene.background as THREE.Color).setHex(nextBg);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(nextBg);
      }
      baseMat.color.setHex(stateRef.current.isDark ? 0x111827 : 0xe2e8f0);
    };

    // Raycaster for hover and click on 3D Periodic Pillars
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTime = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const findFirstVisibleHit = (hits: THREE.Intersection[]) => {
      const fbMode = stateRef.current.fBlockMode;
      for (const hit of hits) {
        if (hit.instanceId === undefined) continue;
        const el = ELEMENTS[hit.instanceId];
        if (!el) continue;
        if (fbMode === 'hidden' && el.block === 'f') continue;
        return el;
      }
      return null;
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (stateRef.current.mode !== 'landscape') return;
      const now = performance.now();
      if (now - lastHoverTime < 40) return;
      lastHoverTime = now;

      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(columnsInstanced, false);
      const hitEl = findFirstVisibleHit(hits);
      if (hitEl) {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredRef.current(hitEl);
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredRef.current(null);
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (stateRef.current.mode !== 'landscape') return;
      const dx = ev.clientX - pointerDownPos.x;
      const dy = ev.clientY - pointerDownPos.y;
      if (Math.hypot(dx, dy) > 6) return; // Ignore drags

      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObject(columnsInstanced, false);
      const hitEl = findFirstVisibleHit(hits);
      if (hitEl) onSelectRef.current(hitEl);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive sizing
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 100);
        const h = Math.max(entry.contentRect.height, 100);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(mount);

    // Animation Loop with Software-WebGL GPU Fence Pacing
    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.05);
      const {
        mode: curMode,
        atomModelType: curAtomModel,
        metric: curMetric,
        fBlockMode: curFBlockMode,
        atomPlaying: playing,
        selectedNumber,
        dimmedSet,
        isDark: dark,
      } = stateRef.current;

      landscapeGroup.visible = curMode === 'landscape';
      atomGroup.visible = curMode === 'atom';

      // Smooth damped camera preset transitions
      if (cameraAnimRef.current.active) {
        _targetCamPos.copy(cameraAnimRef.current.pos);
        _targetTargetPos.copy(cameraAnimRef.current.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 6, delta);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 6, delta);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 6, delta);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetTargetPos.x, 6, delta);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetTargetPos.y, 6, delta);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetTargetPos.z, 6, delta);
        if (camera.position.distanceTo(_targetCamPos) < 0.04) {
          cameraAnimRef.current.active = false;
        }
      }

      if (curMode === 'landscape') {
        // Smoothly resize laboratory pedestal & grid to frame 18-col (Off), 32-col (Inline), or 18-col+2 rows (Below)
        const targetBaseW = curFBlockMode === 'inline' ? 34.4 : curFBlockMode === 'below' ? 21.2 : 20.6;
        const targetBaseD = curFBlockMode === 'below' ? 12.2 : 9.0;
        const targetBaseZ = curFBlockMode === 'below' ? 0.55 : 0;
        baseMesh.scale.x = THREE.MathUtils.damp(baseMesh.scale.x, targetBaseW, 7, delta);
        baseMesh.scale.z = THREE.MathUtils.damp(baseMesh.scale.z, targetBaseD, 7, delta);
        baseMesh.position.z = THREE.MathUtils.damp(baseMesh.position.z, targetBaseZ, 7, delta);
        gridHelper.scale.x = baseMesh.scale.x;
        gridHelper.scale.z = baseMesh.scale.z;
        gridHelper.position.z = baseMesh.position.z;

        const targets = targetHeightsRef.current;
        let selectedVisible = false;
        for (let i = 0; i < count; i++) {
          const el = ELEMENTS[i];
          const layout = getElementTargetLayout(el, curFBlockMode);
          const isDimmed = dimmedSet?.has(el.number) ?? false;
          const targetH = !layout.visible ? 0 : isDimmed ? 0.16 : (targets[i] ?? 0.35);
          const targetXZ = layout.visible ? 1 : 0;

          currentHeights[i] = THREE.MathUtils.damp(currentHeights[i], targetH, 8, delta);
          currentX[i] = THREE.MathUtils.damp(currentX[i], layout.x, 8, delta);
          currentZ[i] = THREE.MathUtils.damp(currentZ[i], layout.z, 8, delta);
          currentScaleXZ[i] = THREE.MathUtils.damp(currentScaleXZ[i], targetXZ, 10, delta);

          const sXZ = currentScaleXZ[i] < 0.01 ? 0 : currentScaleXZ[i];
          const sY = currentHeights[i] < 0.01 ? 0 : currentHeights[i];

          _dummy.position.set(currentX[i], 0, currentZ[i]);
          _dummy.scale.set(sXZ, sY, sXZ);
          _dummy.updateMatrix();
          columnsInstanced.setMatrixAt(i, _dummy.matrix);

          // Color calculation
          if (el.number === selectedNumber) {
            _color.setHex(0xfacc15); // Crisp gold highlight for selected element
          } else if (isDimmed) {
            _color.setHex(dark ? 0x1e293b : 0xcbd5e1);
          } else if (curMetric === 'flat') {
            _color.setHex(CATEGORY_HEX[el.category] ?? 0x64748b);
          } else {
            const ramp = METRIC_HIGHLIGHT_HEX[curMetric];
            const ratio = THREE.MathUtils.clamp((targetH - 0.35) / 5.4, 0, 1);
            _color.setHex(dark ? 0x1e293b : 0x94a3b8);
            _color.lerp(new THREE.Color(ramp.high), 0.25 + ratio * 0.75);
          }
          columnsInstanced.setColorAt(i, _color);

          if (el.number === selectedNumber && layout.visible) {
            selectedVisible = true;
            selectionRing.position.set(currentX[i], currentHeights[i] + 0.04, currentZ[i]);
          }
        }
        selectionRing.visible = selectedVisible;
        columnsInstanced.instanceMatrix.needsUpdate = true;
        if (columnsInstanced.instanceColor) columnsInstanced.instanceColor.needsUpdate = true;
      } else if (playing) {
        atomElapsedTime += delta;
        if (curAtomModel === 'quantum') {
          updateOrbitalElectrons(quantumElectrons, atomElapsedTime);
        } else {
          orbitShells.forEach((shell) => {
            shell.pivot.rotation.y += shell.speed * delta;
          });
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      clearAtomDynamic();
      baseGeo.dispose();
      baseMat.dispose();
      colGeo.dispose();
      colMat.dispose();
      cursorGeo.dispose();
      cursorMat.dispose();
      contactTex.dispose();
      contactPlane.geometry.dispose();
      (contactPlane.material as THREE.Material).dispose();
      envRT.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activeInfoElement = hoveredEl ?? selectedElement;

  const formatMetricReadout = (el: ChemicalElement): string => {
    if (metric === 'flat') return CATEGORY_META[el.category].label;
    if (metric === 'electronegativity') {
      return el.electronegativity !== null ? `${el.electronegativity.toFixed(2)} Pauling` : 'No EN';
    }
    if (metric === 'ionizationEnergy') {
      return el.ionizationEnergy !== null ? `${el.ionizationEnergy.toFixed(1)} kJ/mol` : '—';
    }
    if (metric === 'electronAffinity') {
      return el.electronAffinity !== null ? `${el.electronAffinity.toFixed(1)} kJ/mol` : '—';
    }
    if (metric === 'atomicRadius') {
      return el.atomicRadius !== null ? `${el.atomicRadius} pm` : '—';
    }
    return `${el.oxidationStates.length} states (${el.commonOxidationStates.map((o) => (o > 0 ? `+${o}` : o)).join(', ')})`;
  };

  return (
    <div
      className={`w-full ${heightClass} rounded-xl border border-slate-200 dark:border-slate-700/90 overflow-hidden bg-slate-100 dark:bg-[#0B1120] select-none flex flex-col`}
    >
      {/* Always-Visible Docked 3D Toolbar (Only when NOT embedded compact) */}
      {!embeddedCompact && (
        <div className="shrink-0 bg-white dark:bg-[#11192A] border-b border-slate-200 dark:border-slate-700/80 px-3 py-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {/* 3D Mode Switcher: Trends Landscape vs 3D Element Atom */}
            <div
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
              role="group"
              aria-label="3D visualization mode"
            >
              <button
                type="button"
                aria-pressed={mode === 'landscape'}
                onClick={() => {
                  setMode('landscape');
                  onModeChange?.('landscape');
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  mode === 'landscape'
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{embeddedCompact ? '3D Table' : '3D Trends Table'}</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === 'atom'}
                onClick={() => {
                  setMode('atom');
                  onModeChange?.('atom');
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                  mode === 'atom'
                    ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <Atom className="w-3.5 h-3.5" aria-hidden="true" />
                <span>3D Atom ({selectedElement.symbol})</span>
              </button>
            </div>

            {/* Bohr Model vs Quantum Orbitals Switcher when in Atom mode */}
            {mode === 'atom' && (
              <div
                className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
                role="group"
                aria-label="3D atomic model type"
              >
                <button
                  type="button"
                  aria-pressed={atomModelType === 'bohr'}
                  onClick={() => setAtomModelType('bohr')}
                  className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                    atomModelType === 'bohr'
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white border border-slate-300 dark:border-cyan-400/60 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Bohr
                </button>
                <button
                  type="button"
                  aria-pressed={atomModelType === 'quantum'}
                  onClick={() => setAtomModelType('quantum')}
                  className={`px-2 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                    atomModelType === 'quantum'
                      ? 'bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white border border-slate-300 dark:border-cyan-400/60 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Orbitals
                </button>
              </div>
            )}
          </div>

          {/* Right Side: Camera Presets OR Atom Playback Controls */}
          <div className="flex flex-wrap items-center gap-1">
            {mode === 'landscape' ? (
              <>
                {!embeddedCompact && (
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-0.5 hidden sm:inline">
                    Camera:
                  </span>
                )}
                {(
                  [
                    { id: 'iso', label: 'Iso' },
                    { id: 'front', label: 'Rows' },
                    { id: 'side', label: 'Cols' },
                    { id: 'top', label: 'Top' },
                  ] as const
                ).map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => triggerCameraPreset(cam.id)}
                    className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0E1628] hover:border-indigo-400 dark:hover:border-cyan-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
                  >
                    {cam.label}
                  </button>
                ))}
              </>
            ) : (
              <>
                {atomModelType === 'quantum' && (
                  <button
                    type="button"
                    aria-pressed={quantumValenceOnly}
                    onClick={() => setQuantumValenceOnly((v) => !v)}
                    className={`px-2 py-1 rounded-md border text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                      quantumValenceOnly
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-950 dark:bg-cyan-500/20 dark:border-cyan-400 dark:text-cyan-100'
                        : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0E1628] text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                    }`}
                  >
                    {quantumValenceOnly ? 'Valence' : 'All'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setAtomPlaying((p) => !p)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0E1628] hover:border-indigo-400 dark:hover:border-cyan-400 text-[11px] font-semibold text-slate-800 dark:text-slate-100 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
                >
                  {atomPlaying ? (
                    <>
                      <Pause className="w-3 h-3 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
                      <span className={embeddedCompact ? 'sr-only' : ''}>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 text-indigo-600 dark:text-cyan-400" aria-hidden="true" />
                      <span className={embeddedCompact ? 'sr-only' : ''}>Play</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => triggerCameraPreset('iso')}
                  title="Reset camera view"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0E1628] hover:border-indigo-400 dark:hover:border-cyan-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span className={embeddedCompact ? 'sr-only' : ''}>Reset</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setHudCollapsed((c) => !c)}
              aria-pressed={!hudCollapsed}
              title="Toggle element info card (H)"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0E1628] hover:border-indigo-400 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {hudCollapsed ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  {!embeddedCompact && <span className="hidden md:inline">Show Info</span>}
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  {!embeddedCompact && <span className="hidden md:inline">Hide Info</span>}
                </>
              )}
            </button>
          </div>
        </div>

        {/* Trend Height Metric Selector when in standalone Landscape Mode */}
        {!embeddedCompact && mode === 'landscape' && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-200 dark:border-slate-700/80">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 mr-1">
              Height Trend:
            </span>
            {(Object.keys(TREND_METRICS) as TrendPropertyKey[]).map((key) => {
              const m = TREND_METRICS[key];
              const active = metric === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMetric(key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white border-indigo-600 dark:bg-cyan-500 dark:text-slate-950 dark:border-cyan-400'
                      : 'bg-slate-50 dark:bg-[#0E1628] border-slate-300 dark:border-slate-600/80 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-xs ${active ? 'bg-white dark:bg-slate-950' : m.dotClass}`} aria-hidden="true" />
                  <span>{m.shortLabel}</span>
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={metric === 'flat'}
              onClick={() => setMetric('flat')}
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                metric === 'flat'
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-200 dark:text-slate-950 dark:border-slate-200'
                  : 'bg-slate-50 dark:bg-[#0E1628] border-slate-300 dark:border-slate-600/80 text-slate-700 dark:text-slate-200 hover:border-slate-400'
              }`}
            >
              <EyeOff className="w-3 h-3" aria-hidden="true" />
              <span>Flat (Off)</span>
            </button>

            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />

            {/* Rare Earths (f-Block) Layout Mode Selector */}
            <div className="inline-flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                Rare Earths:
              </span>
              <div
                className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-300/90 dark:border-slate-600/80 rounded-lg"
                role="group"
                aria-label="Rare earth f-block layout in 3D periodic table"
              >
                {(
                  [
                    { id: 'hidden', label: 'Off', title: 'Hide f-block rows (clean 18-column view)' },
                    { id: 'inline', label: 'Inline (32-Col)', title: 'Expand periodic table to 32 columns with Lanthanides & Actinides inside Rows 6 & 7' },
                    { id: 'below', label: 'Below', title: 'Classic 18-column table with f-block rows below' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={activeFBlockMode === opt.id}
                    title={opt.title}
                    onClick={() => setFBlockMode(opt.id)}
                    className={`px-2 py-0.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      activeFBlockMode === opt.id
                        ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950 shadow-xs'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Unobstructed 3D Viewport Area */}
      <div className="relative flex-1 min-h-0">
        {/* Isolated WebGL Mount Container */}
        <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

        {/* Sleek Floating Viewport Controls for Embedded Compact Mode (No backdrop-blur over WebGL) */}
        {embeddedCompact && (
          <div className="absolute top-2 right-2 z-10 flex flex-wrap items-center justify-end gap-1.5 bg-white/95 dark:bg-slate-900/95 p-1 rounded-lg border border-slate-200/90 dark:border-slate-700/90 shadow-xs">
            {mode === 'landscape' && (
              <>
                <div
                  className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-950 rounded-md border border-slate-200 dark:border-slate-700"
                  role="group"
                  aria-label="Rare earths 3D layout"
                >
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 px-1.5 whitespace-nowrap">
                    f-Block:
                  </span>
                  {(
                    [
                      { id: 'hidden', label: 'Off', title: 'Hide rare earth f-block elements' },
                      { id: 'inline', label: '32-Col', title: 'Expand table to 32 columns with rare earths inline in Periods 6 & 7' },
                      { id: 'below', label: 'Below', title: 'Show rare earths in classic separate rows below' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={activeFBlockMode === opt.id}
                      title={opt.title}
                      onClick={() => setFBlockMode(opt.id)}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        activeFBlockMode === opt.id
                          ? 'bg-indigo-600 text-white dark:bg-cyan-500 dark:text-slate-950'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="h-4 w-px bg-slate-200 dark:bg-slate-700" />
                {(
                  [
                    { id: 'iso', label: 'Iso' },
                    { id: 'front', label: 'Rows' },
                    { id: 'top', label: 'Top' },
                  ] as const
                ).map((cam) => (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => triggerCameraPreset(cam.id)}
                    className="px-2 py-0.5 rounded text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {cam.label}
                  </button>
                ))}
              </>
            )}
            <button
              type="button"
              onClick={() => triggerCameraPreset('iso')}
              title="Reset 3D camera"
              className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Fallback when WebGL context is lost */}
        {contextLost && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-900 p-6 text-center z-20">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              3D WebGL Context Interrupted
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Switch back to 2D Table or reload to restore interactive 3D rendering.
            </p>
          </div>
        )}

        {/* Compact Top-Left Spec Readout (unclipped, non-blocking) */}
        {!hudCollapsed && (
          <div
            className={`absolute top-2 left-2 z-10 pointer-events-none rounded-lg border border-slate-200/90 dark:border-slate-700/90 bg-white/92 dark:bg-slate-900/92 shadow-sm ${
              embeddedCompact ? 'max-w-[235px] px-2.5 py-1.5' : 'max-w-[310px] px-3 py-2'
            }`}
          >
            <div className="flex items-center gap-2 text-[11px] font-mono text-indigo-700 dark:text-cyan-400">
              <span>
                {mode === 'landscape'
                  ? metric === 'flat'
                    ? '3D Periodic Table · Off'
                    : `3D · ${TREND_METRICS[metric].shortLabel}`
                  : atomModelType === 'quantum'
                    ? '3D Quantum Orbitals'
                    : '3D Bohr Model'}
              </span>
            </div>
            <div className="mt-0.5 text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
              {activeInfoElement.number}. {activeInfoElement.name} ({activeInfoElement.symbol})
            </div>
            <div className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 truncate">
              {mode === 'landscape'
                ? formatMetricReadout(activeInfoElement)
                : atomModelType === 'quantum'
                  ? `${activeInfoElement.electronConfig}`
                  : `Shells: ${activeInfoElement.shells.join('·')}`}
            </div>
            {mode === 'atom' && atomModelType === 'quantum' && !embeddedCompact && (
              <div className="mt-0.5 text-[10px] font-mono text-slate-500 dark:text-slate-400">
                s: Cyan sphere · p: Dumbbells · d: Amber clovers · f: Magenta
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
