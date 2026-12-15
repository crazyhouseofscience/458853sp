import * as THREE from 'three';
import { buildElementOrbitalBoxes, SubshellBoxOccupancy } from '../data/quantumOrbitals';
import { ChemicalElement } from '../types/chemistry';

export interface OrbitalElectronMotion {
  mesh: THREE.Mesh;
  type: 's' | 'p' | 'd-clover' | 'd-z2' | 'f';
  radius: number;
  speed: number;
  phaseOffset: number;
  // Local orbital coordinate basis (u = primary lobe axis, v & w = perpendicular axes)
  u: THREE.Vector3;
  v: THREE.Vector3;
  w: THREE.Vector3;
}

export interface Quantum3DBuildResult {
  electronAnimations: OrbitalElectronMotion[];
  disposableGeos: THREE.BufferGeometry[];
  disposableMats: THREE.Material[];
  subshells: SubshellBoxOccupancy[];
  visibleSubshellLabels: string[];
}

const SUBSHELL_COLORS = {
  s: 0x06b6d4, // Cyan sphere
  px: 0x818cf8, // Indigo dumbbell
  py: 0x10b981, // Emerald dumbbell
  pz: 0x38bdf8, // Sky dumbbell
  d: 0xf59e0b, // Amber clover/donut
  f: 0xe879f9, // Magenta multi-lobe
};

/**
 * Creates a smooth teardrop lobe oriented along +Y starting pinched at (0,0,0) (atomic nucleus).
 */
function createTeardropLobeGeometry(length: number, maxRadius: number): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI;
    // Pinched cleanly at t=0 (nucleus), swells smoothly to a rounded tip at t=PI
    const r = Math.max(0.001, maxRadius * Math.sin(t) * Math.pow(Math.sin(t * 0.5), 0.65));
    const y = length * (0.5 - 0.5 * Math.cos(t));
    points.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(points, 20);
}

/**
 * Aligns a +Y-oriented mesh/group along an arbitrary unit vector `dir`.
 */
function alignToDirection(obj: THREE.Object3D, dir: THREE.Vector3) {
  const up = new THREE.Vector3(0, 1, 0);
  const norm = dir.clone().normalize();
  if (norm.y < -0.9999) {
    obj.rotation.set(Math.PI, 0, 0);
  } else {
    obj.quaternion.setFromUnitVectors(up, norm);
  }
}

/**
 * Populates `targetGroup` with a 3D Quantum Mechanical Atom where electrons move inside
 * real 3D s, p, d, and f orbital clouds.
 */
export function buildQuantumOrbitalAtom3D(
  targetGroup: THREE.Group,
  element: ChemicalElement,
  options: {
    electronCount?: number;
    valenceOnly?: boolean;
    focusedSubshell?: string | null;
    isDark: boolean;
  }
): Quantum3DBuildResult {
  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];
  const electronAnimations: OrbitalElectronMotion[] = [];

  const totalElectrons = options.electronCount ?? element.number;
  const subshells = buildElementOrbitalBoxes(element.number, totalElectrons);
  const maxN = subshells.reduce((m, s) => Math.max(m, s.n), 1);

  // 1. Nucleus at (0, 0, 0)
  const nucleusGroup = new THREE.Group();
  const nucleonCount = Math.min(Math.max(element.number * 2, 1), 32);
  const nucleonGeo = new THREE.SphereGeometry(0.14, 12, 12);
  const protonMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.4,
  });
  const neutronMat = new THREE.MeshStandardMaterial({
    color: options.isDark ? 0x94a3b8 : 0x64748b,
    roughness: 0.55,
    metalness: 0.2,
  });
  disposableGeos.push(nucleonGeo);
  disposableMats.push(protonMat, neutronMat);

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < nucleonCount; i++) {
    const t = i / Math.max(nucleonCount, 1);
    const r = nucleonCount === 1 ? 0 : 0.34 * Math.cbrt(t);
    const y = 1 - 2 * t;
    const rSlice = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const mesh = new THREE.Mesh(nucleonGeo, i % 2 === 0 ? protonMat : neutronMat);
    mesh.position.set(Math.cos(theta) * rSlice * r, y * r, Math.sin(theta) * rSlice * r);
    nucleusGroup.add(mesh);
  }
  targetGroup.add(nucleusGroup);

  // Shared electron geometry & materials (↑ spin = Electric Cyan, ↓ spin = Rose Pink)
  const electronGeo = new THREE.SphereGeometry(0.135, 14, 14);
  const spinUpMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.05,
    roughness: 0.15,
    metalness: 0.25,
  });
  const spinDownMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    emissive: 0xdb2777,
    emissiveIntensity: 1.0,
    roughness: 0.15,
    metalness: 0.25,
  });
  const faintElectronMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    emissive: 0x475569,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 0.45,
    roughness: 0.3,
  });
  disposableGeos.push(electronGeo);
  disposableMats.push(spinUpMat, spinDownMat, faintElectronMat);

  // Subtle XYZ reference axes for spatial orientation
  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-4.2, 0, 0),
    new THREE.Vector3(4.2, 0, 0),
    new THREE.Vector3(0, -4.2, 0),
    new THREE.Vector3(0, 4.2, 0),
    new THREE.Vector3(0, 0, -4.2),
    new THREE.Vector3(0, 0, 4.2),
  ]);
  const axisMat = new THREE.LineBasicMaterial({
    color: options.isDark ? 0x334155 : 0xcbd5e1,
    transparent: true,
    opacity: 0.45,
  });
  disposableGeos.push(axisGeo);
  disposableMats.push(axisMat);
  targetGroup.add(new THREE.LineSegments(axisGeo, axisMat));

  // Decide which subshells are valence/outermost vs inner core
  const outerShellThreshold = maxN >= 4 ? maxN - 1 : 1;
  const visibleSubshellLabels: string[] = [];

  // Scale orbital radii cleanly so any element fits the camera comfortably
  const scaleFactor = maxN <= 2 ? 1.28 : maxN <= 4 ? 0.96 : 0.74;
  const getShellRadius = (n: number, block: string) => {
    const base = 1.38 + (n - 1) * 0.66;
    const blockOffset = block === 's' ? 0 : block === 'p' ? 0.16 : block === 'd' ? 0.28 : 0.36;
    return (base + blockOffset) * scaleFactor;
  };

  const pAxes: { u: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3; color: number }[] = [
    { u: new THREE.Vector3(1, 0, 0), v: new THREE.Vector3(0, 1, 0), w: new THREE.Vector3(0, 0, 1), color: SUBSHELL_COLORS.px },
    { u: new THREE.Vector3(0, 1, 0), v: new THREE.Vector3(0, 0, 1), w: new THREE.Vector3(1, 0, 0), color: SUBSHELL_COLORS.py },
    { u: new THREE.Vector3(0, 0, 1), v: new THREE.Vector3(1, 0, 0), w: new THREE.Vector3(0, 1, 0), color: SUBSHELL_COLORS.pz },
  ];

  const dPlanes: { u: THREE.Vector3; v: THREE.Vector3; w: THREE.Vector3 }[] = [
    // d_xy (45 deg in XY)
    {
      u: new THREE.Vector3(Math.SQRT1_2, Math.SQRT1_2, 0),
      v: new THREE.Vector3(-Math.SQRT1_2, Math.SQRT1_2, 0),
      w: new THREE.Vector3(0, 0, 1),
    },
    // d_xz (45 deg in XZ)
    {
      u: new THREE.Vector3(Math.SQRT1_2, 0, Math.SQRT1_2),
      v: new THREE.Vector3(-Math.SQRT1_2, 0, Math.SQRT1_2),
      w: new THREE.Vector3(0, 1, 0),
    },
    // d_yz (45 deg in YZ)
    {
      u: new THREE.Vector3(0, Math.SQRT1_2, Math.SQRT1_2),
      v: new THREE.Vector3(0, -Math.SQRT1_2, Math.SQRT1_2),
      w: new THREE.Vector3(1, 0, 0),
    },
    // d_{x2-y2} (along X and Y)
    {
      u: new THREE.Vector3(1, 0, 0),
      v: new THREE.Vector3(0, 1, 0),
      w: new THREE.Vector3(0, 0, 1),
    },
    // d_{z2} (polar Y + equatorial XZ ring)
    {
      u: new THREE.Vector3(0, 1, 0),
      v: new THREE.Vector3(1, 0, 0),
      w: new THREE.Vector3(0, 0, 1),
    },
  ];

  subshells.forEach((sub, subIdx) => {
    const isOuter =
      sub.n === maxN ||
      subIdx >= subshells.length - 2 ||
      (sub.block === 'd' && sub.n >= maxN - 1) ||
      (sub.block === 'f' && sub.n >= maxN - 2);

    if (options.valenceOnly && !isOuter) {
      return;
    }

    const isFocused = options.focusedSubshell ? options.focusedSubshell === sub.label : false;
    const isDimmed = Boolean(options.focusedSubshell && !isFocused);
    const isDeepCore = !options.valenceOnly && sub.n < outerShellThreshold && !isFocused;

    visibleSubshellLabels.push(sub.label);
    const R = getShellRadius(sub.n, sub.block);
    const baseOpacity = isFocused
      ? 0.36
      : isDimmed
        ? 0.05
        : isDeepCore
          ? 0.08
          : isOuter
            ? 0.27
            : 0.14;

    if (sub.block === 's') {
      // Spherical s-orbital
      const sphereGeo = new THREE.SphereGeometry(R * 0.78, 28, 22);
      const sphereMat = new THREE.MeshPhysicalMaterial({
        color: SUBSHELL_COLORS.s,
        roughness: 0.25,
        metalness: 0.05,
        clearcoat: 0.4,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposableGeos.push(sphereGeo);
      disposableMats.push(sphereMat);
      targetGroup.add(new THREE.Mesh(sphereGeo, sphereMat));

      // Delicate equatorial meridian ring so nested spheres are easy to distinguish
      if (!isDimmed) {
        const ringGeo = new THREE.TorusGeometry(R * 0.78, 0.011, 8, 64);
        const ringMat = new THREE.MeshBasicMaterial({
          color: SUBSHELL_COLORS.s,
          transparent: true,
          opacity: isFocused ? 0.65 : isDeepCore ? 0.16 : 0.34,
        });
        disposableGeos.push(ringGeo);
        disposableMats.push(ringMat);
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2 + (sub.n % 2) * 0.45;
        ring.rotation.y = sub.n * 0.35;
        targetGroup.add(ring);
      }

      // Place occupied electrons (1 or 2) inside the s-orbital
      const box = sub.boxes[0];
      if (box) {
        const spins = [box.up ? 1 : 0, box.down ? -1 : 0].filter((v) => v !== 0);
        spins.forEach((spin, sIdx) => {
          const eMesh = new THREE.Mesh(
            electronGeo,
            isDimmed ? faintElectronMat : spin > 0 ? spinUpMat : spinDownMat
          );
          targetGroup.add(eMesh);
          const tilt = sub.n * 0.65;
          electronAnimations.push({
            mesh: eMesh,
            type: 's',
            radius: R * 0.68,
            speed: 1.7 / (1 + (sub.n - 1) * 0.28),
            phaseOffset: sIdx * Math.PI + subIdx * 0.9,
            u: new THREE.Vector3(Math.cos(tilt), Math.sin(tilt) * 0.4, 0).normalize(),
            v: new THREE.Vector3(0, Math.cos(tilt), Math.sin(tilt)).normalize(),
            w: new THREE.Vector3(0, 1, 0),
          });
        });
      }
      return;
    }

    if (sub.block === 'p') {
      const lobeLen = R * 1.06;
      const lobeWidth = R * 0.32;
      const lobeGeo = createTeardropLobeGeometry(lobeLen, lobeWidth);
      disposableGeos.push(lobeGeo);

      sub.boxes.forEach((box, bIdx) => {
        if (!box.up && !box.down) return;
        const axis = pAxes[bIdx % 3];
        const lobeMat = new THREE.MeshPhysicalMaterial({
          color: axis.color,
          roughness: 0.25,
          metalness: 0.05,
          clearcoat: 0.35,
          transparent: true,
          opacity: isDeepCore ? 0.1 : baseOpacity,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        disposableMats.push(lobeMat);

        // Positive and negative lobes of this p-orbital dumbbell
        const posLobe = new THREE.Mesh(lobeGeo, lobeMat);
        alignToDirection(posLobe, axis.u);
        targetGroup.add(posLobe);

        const negLobe = new THREE.Mesh(lobeGeo, lobeMat);
        alignToDirection(negLobe, axis.u.clone().negate());
        targetGroup.add(negLobe);

        // Place electrons directly inside this specific dumbbell
        const spins = [box.up ? 1 : 0, box.down ? -1 : 0].filter((v) => v !== 0);
        spins.forEach((spin, sIdx) => {
          const eMesh = new THREE.Mesh(
            electronGeo,
            isDimmed ? faintElectronMat : spin > 0 ? spinUpMat : spinDownMat
          );
          targetGroup.add(eMesh);
          electronAnimations.push({
            mesh: eMesh,
            type: 'p',
            radius: lobeLen * 0.85,
            speed: 1.85 / (1 + (sub.n - 1) * 0.24),
            phaseOffset: sIdx * Math.PI + bIdx * 1.15,
            u: axis.u.clone(),
            v: axis.v.clone(),
            w: axis.w.clone(),
          });
        });
      });
      return;
    }

    if (sub.block === 'd') {
      const lobeLen = R * 1.02;
      const lobeWidth = R * 0.25;
      const lobeGeo = createTeardropLobeGeometry(lobeLen, lobeWidth);
      const torusGeo = new THREE.TorusGeometry(R * 0.56, R * 0.14, 14, 48);
      disposableGeos.push(lobeGeo, torusGeo);

      const dMat = new THREE.MeshPhysicalMaterial({
        color: SUBSHELL_COLORS.d,
        roughness: 0.25,
        metalness: 0.08,
        clearcoat: 0.35,
        transparent: true,
        opacity: isDeepCore ? 0.09 : baseOpacity,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      disposableMats.push(dMat);

      sub.boxes.forEach((box, bIdx) => {
        if (!box.up && !box.down) return;
        const basis = dPlanes[bIdx % 5];

        if (bIdx === 4) {
          // d_{z^2}: polar dumbbell + equatorial torus
          const posLobe = new THREE.Mesh(lobeGeo, dMat);
          alignToDirection(posLobe, basis.u);
          targetGroup.add(posLobe);

          const negLobe = new THREE.Mesh(lobeGeo, dMat);
          alignToDirection(negLobe, basis.u.clone().negate());
          targetGroup.add(negLobe);

          const donut = new THREE.Mesh(torusGeo, dMat);
          donut.rotation.x = Math.PI / 2;
          targetGroup.add(donut);
        } else {
          // 4-leaf cloverleaf orbitals
          const dirs = [
            basis.u,
            basis.u.clone().negate(),
            basis.v,
            basis.v.clone().negate(),
          ];
          dirs.forEach((dir) => {
            const petal = new THREE.Mesh(lobeGeo, dMat);
            alignToDirection(petal, dir);
            targetGroup.add(petal);
          });
        }

        const spins = [box.up ? 1 : 0, box.down ? -1 : 0].filter((v) => v !== 0);
        spins.forEach((spin, sIdx) => {
          const eMesh = new THREE.Mesh(
            electronGeo,
            isDimmed ? faintElectronMat : spin > 0 ? spinUpMat : spinDownMat
          );
          targetGroup.add(eMesh);
          electronAnimations.push({
            mesh: eMesh,
            type: bIdx === 4 ? 'd-z2' : 'd-clover',
            radius: lobeLen * 0.84,
            speed: 1.55 / (1 + (sub.n - 2) * 0.2),
            phaseOffset: sIdx * Math.PI + bIdx * 0.8,
            u: basis.u.clone(),
            v: basis.v.clone(),
            w: basis.w.clone(),
          });
        });
      });
      return;
    }

    // f-orbitals (7 multi-lobed orbitals)
    const lobeLen = R * 0.98;
    const lobeWidth = R * 0.19;
    const fLobeGeo = createTeardropLobeGeometry(lobeLen, lobeWidth);
    const fMat = new THREE.MeshPhysicalMaterial({
      color: SUBSHELL_COLORS.f,
      roughness: 0.25,
      metalness: 0.08,
      clearcoat: 0.35,
      transparent: true,
      opacity: isDeepCore ? 0.08 : baseOpacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    disposableGeos.push(fLobeGeo);
    disposableMats.push(fMat);

    sub.boxes.forEach((box, bIdx) => {
      if (!box.up && !box.down) return;
      const tiltA = (bIdx * Math.PI) / 7;
      const tiltB = (bIdx * 1.1) % Math.PI;
      const u = new THREE.Vector3(Math.cos(tiltA), Math.sin(tiltB) * 0.6, Math.sin(tiltA)).normalize();
      const v = new THREE.Vector3(-u.z, 0.3, u.x).normalize();
      const w = new THREE.Vector3().crossVectors(u, v).normalize();

      // 6 rosette lobes per f orbital
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const dir = u
          .clone()
          .multiplyScalar(Math.cos(ang))
          .addScaledVector(v, Math.sin(ang));
        const petal = new THREE.Mesh(fLobeGeo, fMat);
        alignToDirection(petal, dir);
        targetGroup.add(petal);
      }

      const spins = [box.up ? 1 : 0, box.down ? -1 : 0].filter((v) => v !== 0);
      spins.forEach((spin, sIdx) => {
        const eMesh = new THREE.Mesh(
          electronGeo,
          isDimmed ? faintElectronMat : spin > 0 ? spinUpMat : spinDownMat
        );
        targetGroup.add(eMesh);
        electronAnimations.push({
          mesh: eMesh,
          type: 'f',
          radius: lobeLen * 0.82,
          speed: 1.35,
          phaseOffset: sIdx * Math.PI + bIdx * 0.65,
          u,
          v,
          w,
        });
      });
    });
  });

  return {
    electronAnimations,
    disposableGeos,
    disposableMats,
    subshells,
    visibleSubshellLabels,
  };
}

// Pre-allocated scratch vectors for zero-GC animation updates
const _pos = new THREE.Vector3();

/**
 * Updates animated electron positions directly inside their assigned 3D orbital boundaries.
 */
export function updateOrbitalElectrons(
  animations: OrbitalElectronMotion[],
  elapsedSeconds: number
) {
  for (let i = 0; i < animations.length; i++) {
    const a = animations[i];
    const t = elapsedSeconds * a.speed + a.phaseOffset;

    if (a.type === 's') {
      const c1 = Math.cos(t) * a.radius;
      const c2 = Math.sin(t) * a.radius;
      const wobble = Math.sin(t * 2) * (a.radius * 0.22);
      _pos
        .copy(a.u)
        .multiplyScalar(c1)
        .addScaledVector(a.v, c2)
        .addScaledVector(a.w, wobble);
      a.mesh.position.copy(_pos);
    } else if (a.type === 'p') {
      // Figure-8 staying strictly inside the two teardrop lobes of this p-dumbbell
      const along = a.radius * Math.sin(t);
      const perp1 = a.radius * 0.17 * Math.sin(2 * t);
      const perp2 = a.radius * 0.12 * Math.sin(t) * Math.cos(t);
      _pos
        .copy(a.u)
        .multiplyScalar(along)
        .addScaledVector(a.v, perp1)
        .addScaledVector(a.w, perp2);
      a.mesh.position.copy(_pos);
    } else if (a.type === 'd-clover') {
      // Smooth 4-petal rose staying inside the 4 cloverleaf lobes
      const petalEnv = Math.sin(2 * t);
      const along = a.radius * petalEnv * Math.cos(t);
      const perp = a.radius * petalEnv * Math.sin(t);
      const lift = a.radius * 0.08 * Math.sin(4 * t);
      _pos
        .copy(a.u)
        .multiplyScalar(along)
        .addScaledVector(a.v, perp)
        .addScaledVector(a.w, lift);
      a.mesh.position.copy(_pos);
    } else if (a.type === 'd-z2') {
      // Cycles smoothly between polar lobes and the equatorial donut ring
      if (Math.sin(t * 0.5) >= 0) {
        const along = a.radius * Math.sin(t);
        const perp = a.radius * 0.15 * Math.sin(2 * t);
        _pos.copy(a.u).multiplyScalar(along).addScaledVector(a.v, perp);
      } else {
        const ringR = a.radius * 0.66;
        _pos
          .copy(a.v)
          .multiplyScalar(Math.cos(t * 1.5) * ringR)
          .addScaledVector(a.w, Math.sin(t * 1.5) * ringR);
      }
      a.mesh.position.copy(_pos);
    } else {
      // f-orbital multi-petal rosette sweep
      const rose = Math.sin(3 * t);
      const along = a.radius * rose * Math.cos(t);
      const perp = a.radius * rose * Math.sin(t);
      const lift = a.radius * 0.12 * Math.cos(3 * t);
      _pos
        .copy(a.u)
        .multiplyScalar(along)
        .addScaledVector(a.v, perp)
        .addScaledVector(a.w, lift);
      a.mesh.position.copy(_pos);
    }
  }
}
