import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { ChemicalElement } from '../types/chemistry';
import {
  buildQuantumOrbitalAtom3D,
  OrbitalElectronMotion,
  updateOrbitalElectrons,
} from '../utils/quantum3DAtomBuilder';

interface QuantumAtom3DViewProps {
  element: ChemicalElement;
  electronCount: number;
  valenceOnly: boolean;
  focusedSubshell: string | null;
  isDark: boolean;
}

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

export const QuantumAtom3DView: React.FC<QuantumAtom3DViewProps> = ({
  element,
  electronCount,
  valenceOnly,
  focusedSubshell,
  isDark,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(true);
  const [resetSeq, setResetSeq] = useState(0);
  const [contextLost, setContextLost] = useState(false);

  const stateRef = useRef({
    element,
    electronCount,
    valenceOnly,
    focusedSubshell,
    playing,
    isDark,
  });
  stateRef.current = {
    element,
    electronCount,
    valenceOnly,
    focusedSubshell,
    playing,
    isDark,
  };

  const rebuildRef = useRef<(() => void) | null>(null);
  const resetCamRef = useRef<(() => void) | null>(null);
  const themeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    rebuildRef.current?.();
  }, [element.number, electronCount, valenceOnly, focusedSubshell, isDark]);

  useEffect(() => {
    themeRef.current?.();
  }, [isDark]);

  useEffect(() => {
    if (resetSeq > 0) resetCamRef.current?.();
  }, [resetSeq]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = mount.clientWidth || 560;
    const height = mount.clientHeight || 420;

    const scene = new THREE.Scene();
    const bgHex = stateRef.current.isDark ? 0x050812 : 0xf1f5f9;
    scene.background = new THREE.Color(bgHex);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(4.8, 3.6, 6.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    mount.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.85);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.55);
    rimLight.position.set(-7, -3, -6);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 16;

    const atomGroup = new THREE.Group();
    scene.add(atomGroup);

    let disposableGeos: THREE.BufferGeometry[] = [];
    let disposableMats: THREE.Material[] = [];
    let electronAnims: OrbitalElectronMotion[] = [];
    let elapsedTime = 0;

    const clearAtom = () => {
      while (atomGroup.children.length > 0) {
        atomGroup.remove(atomGroup.children[0]);
      }
      disposableGeos.forEach((g) => g.dispose());
      disposableMats.forEach((m) => m.dispose());
      disposableGeos = [];
      disposableMats = [];
      electronAnims = [];
    };

    const rebuildAtom = () => {
      clearAtom();
      const s = stateRef.current;
      const built = buildQuantumOrbitalAtom3D(atomGroup, s.element, {
        electronCount: s.electronCount,
        valenceOnly: s.valenceOnly,
        focusedSubshell: s.focusedSubshell,
        isDark: s.isDark,
      });
      disposableGeos = built.disposableGeos;
      disposableMats = built.disposableMats;
      electronAnims = built.electronAnimations;
    };

    rebuildAtom();
    rebuildRef.current = rebuildAtom;

    resetCamRef.current = () => {
      camera.position.set(4.8, 3.6, 6.2);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    themeRef.current = () => {
      const nextBg = stateRef.current.isDark ? 0x050812 : 0xf1f5f9;
      (scene.background as THREE.Color).setHex(nextBg);
    };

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
      if (stateRef.current.playing) {
        elapsedTime += delta;
        updateOrbitalElectrons(electronAnims, elapsedTime);
      }
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (!isSoftwareGl) renderer.compile(scene, camera);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      clearAtom();
      envRT.dispose();
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-0 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-100 dark:bg-[#050812] select-none">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200">
          3D view paused — switch tabs to reload.
        </div>
      )}

      {/* Top-Left Simple Color Legend */}
      <div className="absolute top-2.5 left-2.5 pointer-events-none rounded-lg border border-slate-200/90 dark:border-slate-800 bg-white/90 dark:bg-[#0B1120]/90 px-2.5 py-1.5 text-[11px] space-y-0.5">
        <div className="font-bold text-slate-900 dark:text-slate-100">
          3D Orbital Cloud Legend
        </div>
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-slate-600 dark:text-slate-300 font-mono text-[10px]">
          <span><strong className="text-cyan-500">s</strong> Sphere</span>
          <span><strong className="text-indigo-400">p</strong> Dumbbells</span>
          <span><strong className="text-amber-500">d</strong> Clovers</span>
          <span><strong className="text-fuchsia-400">f</strong> Multi-Lobe</span>
        </div>
        <div className="text-[10px] text-slate-500 dark:text-slate-400">
          Cyan e⁻ = Spin ↑ · Pink e⁻ = Spin ↓ · Drag to rotate
        </div>
      </div>

      {/* Bottom-Right Compact Play / Reset Buttons */}
      <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#11192A]/95 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-xs cursor-pointer"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{playing ? 'Pause' : 'Play'}</span>
        </button>
        <button
          type="button"
          onClick={() => setResetSeq((s) => s + 1)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#11192A]/95 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-xs cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset View</span>
        </button>
      </div>
    </div>
  );
};
