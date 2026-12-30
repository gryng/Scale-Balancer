import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { ChoiceKey, OverweightPenaltyTarget } from '../../../shared/types';

interface BalanceScaleProps {
  countA: number;
  countB: number;
  targetHalfCount: number;
  totalCards: number;
  allRevealed: boolean;
  overweightPenaltyTarget?: OverweightPenaltyTarget;
  lastRevealedChoice?: ChoiceKey | null;
  lastRevealedKey?: string | null;
  compact?: boolean;
  hideBadges?: boolean;
  hero?: boolean;
}

interface WeightDropSlot {
  mesh: THREE.Mesh;
  targetY: number;
  currentY: number;
  velY: number;
  active: boolean;
}

const WEIGHT_OFFSETS: Array<[number, number, number]> = [
  [-0.24, -1.16, 0.14],
  [0.22, -1.16, 0.16],
  [0.0, -1.16, -0.22],
  [-0.28, -1.16, -0.18],
  [0.28, -1.16, -0.15],
  [-0.12, -0.94, 0.04],
  [0.16, -0.94, 0.02],
  [0.02, -0.74, -0.02],
];

export const BalanceScale: React.FC<BalanceScaleProps> = ({
  countA,
  countB,
  targetHalfCount,
  allRevealed,
  overweightPenaltyTarget = null,
  compact = false,
  hideBadges = false,
  hero = false,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const badgeARef = useRef<HTMLDivElement | null>(null);
  const badgeBRef = useRef<HTMLDivElement | null>(null);

  // Live reactive props read by the 60fps Three.js loop
  const stateRef = useRef({
    countA,
    countB,
    targetHalfCount,
    allRevealed,
    overweightPenaltyTarget,
  });
  stateRef.current = {
    countA,
    countB,
    targetHalfCount,
    allRevealed,
    overweightPenaltyTarget,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const width = container.clientWidth || (compact ? 340 : 480);
    const height = container.clientHeight || (compact ? 250 : 340);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 40);
    camera.position.set(0, 2.55, 8.15);
    camera.lookAt(0, 1.32, 0);

    // Warm tabletop diorama lighting
    const hemiLight = new THREE.HemisphereLight('#fffdf7', '#d8c29d', 1.3);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff7e2', 1.65);
    sunLight.position.set(3.8, 7.6, 5.4);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 18;
    sunLight.shadow.camera.left = -3.8;
    sunLight.shadow.camera.right = 3.8;
    sunLight.shadow.camera.top = 4.2;
    sunLight.shadow.camera.bottom = -1.5;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight('#d8f4f8', 0.5);
    rimLight.position.set(-4.2, 3.2, -3.5);
    scene.add(rimLight);

    // Subtle tabletop shadow receiver (transparent except soft shadow!)
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(12, 12),
      new THREE.ShadowMaterial({ opacity: 0.19 })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // Materials (low-poly flat-shaded cute tabletop miniature look!)
    const matWoodDark = new THREE.MeshStandardMaterial({
      color: '#7a5033',
      roughness: 0.72,
      metalness: 0.05,
      flatShading: true,
    });
    const matWoodMid = new THREE.MeshStandardMaterial({
      color: '#a06e47',
      roughness: 0.68,
      metalness: 0.06,
      flatShading: true,
    });
    const matBrass = new THREE.MeshStandardMaterial({
      color: '#f2ba2c',
      roughness: 0.34,
      metalness: 0.42,
      flatShading: true,
    });
    const matBrassBright = new THREE.MeshStandardMaterial({
      color: '#ffd966',
      roughness: 0.28,
      metalness: 0.46,
      flatShading: true,
    });
    const matCoral = new THREE.MeshStandardMaterial({
      color: '#e55746',
      roughness: 0.42,
      metalness: 0.08,
      flatShading: true,
    });
    const matCoralBright = new THREE.MeshStandardMaterial({
      color: '#ff7b6b',
      roughness: 0.38,
      metalness: 0.08,
      flatShading: true,
    });
    const matTurquoise = new THREE.MeshStandardMaterial({
      color: '#1997a8',
      roughness: 0.42,
      metalness: 0.08,
      flatShading: true,
    });
    const matTurquoiseBright = new THREE.MeshStandardMaterial({
      color: '#46c6d6',
      roughness: 0.38,
      metalness: 0.08,
      flatShading: true,
    });
    const matCream = new THREE.MeshStandardMaterial({
      color: '#fff8ec',
      roughness: 0.55,
      metalness: 0.04,
      flatShading: true,
    });
    const matInk = new THREE.MeshStandardMaterial({
      color: '#2c303e',
      roughness: 0.5,
      metalness: 0.15,
      flatShading: true,
    });
    const matCrownGem = new THREE.MeshStandardMaterial({
      color: '#ffd24d',
      emissive: '#000000',
      emissiveIntensity: 0.0,
      roughness: 0.22,
      metalness: 0.3,
      flatShading: true,
    });
    const matStar = new THREE.MeshStandardMaterial({
      color: '#ffe066',
      emissive: '#f5b800',
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.3,
      flatShading: true,
    });

    const scaleRoot = new THREE.Group();
    scene.add(scaleRoot);

    // 1. Stepped Octagonal Wood & Brass Pedestal
    const baseBottom = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.24, 0.24, 8), matWoodDark);
    baseBottom.position.y = 0.12;
    baseBottom.castShadow = true;
    baseBottom.receiveShadow = true;
    scaleRoot.add(baseBottom);

    const baseTop = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.94, 0.16, 8), matWoodMid);
    baseTop.position.y = 0.32;
    baseTop.castShadow = true;
    baseTop.receiveShadow = true;
    scaleRoot.add(baseTop);

    const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.14, 8), matBrass);
    baseCollar.position.y = 0.47;
    baseCollar.castShadow = true;
    scaleRoot.add(baseCollar);

    // 2. Central Chunky Brass Column
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.25, 1.82, 8), matBrass);
    pillar.position.y = 1.44;
    pillar.castShadow = true;
    scaleRoot.add(pillar);

    const midRing = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.13, 8), matBrassBright);
    midRing.position.y = 1.35;
    midRing.castShadow = true;
    scaleRoot.add(midRing);

    // Fulcrum Hub
    const fulcrumHub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.34, 8), matBrassBright);
    fulcrumHub.rotation.x = Math.PI / 2;
    fulcrumHub.position.y = 2.34;
    fulcrumHub.castShadow = true;
    scaleRoot.add(fulcrumHub);

    const fulcrumCap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.39, 8), matCream);
    fulcrumCap.rotation.x = Math.PI / 2;
    fulcrumCap.position.y = 2.34;
    scaleRoot.add(fulcrumCap);

    // Cute Low-Poly Crown Gem at Top
    const crownNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.24, 6), matBrass);
    crownNeck.position.y = 2.66;
    scaleRoot.add(crownNeck);

    const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.21, 0), matCrownGem);
    crownGem.position.y = 2.94;
    crownGem.castShadow = true;
    scaleRoot.add(crownGem);

    // Orbiting Equilibrium Stars (visible when 50/50 balanced!)
    const starOrbitGroup = new THREE.Group();
    starOrbitGroup.position.y = 2.34;
    starOrbitGroup.visible = false;
    const starGeo = new THREE.OctahedronGeometry(0.1, 0);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const star = new THREE.Mesh(starGeo, matStar);
      star.position.set(Math.cos(angle) * 0.72, Math.sin(angle) * 0.72, 0.12);
      starOrbitGroup.add(star);
    }
    scaleRoot.add(starOrbitGroup);

    // Jagged Crimson Shock Shards (visible when overweight penalty triggers!)
    const matShockRed = new THREE.MeshStandardMaterial({
      color: '#ff3b4f',
      emissive: '#c91428',
      emissiveIntensity: 0.6,
      roughness: 0.25,
      metalness: 0.2,
      flatShading: true,
    });
    const matShockAmber = new THREE.MeshStandardMaterial({
      color: '#ffae19',
      emissive: '#e07a00',
      emissiveIntensity: 0.5,
      roughness: 0.25,
      metalness: 0.2,
      flatShading: true,
    });
    const shockGroup = new THREE.Group();
    shockGroup.position.y = 2.34;
    shockGroup.visible = false;
    const shockGeo = new THREE.TetrahedronGeometry(0.13, 0);
    const shockShards: Array<{ mesh: THREE.Mesh; angle: number; baseDist: number }> = [];
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + 0.25;
      const baseDist = i % 2 === 0 ? 0.78 : 0.62;
      const shard = new THREE.Mesh(shockGeo, i % 2 === 0 ? matShockRed : matShockAmber);
      shard.position.set(Math.cos(angle) * baseDist, Math.sin(angle) * baseDist, 0.16);
      shard.rotation.set(i * 0.7, i * 0.9, angle);
      shockGroup.add(shard);
      shockShards.push({ mesh: shard, angle, baseDist });
    }
    scaleRoot.add(shockGroup);

    // 3. Pivoting Balance Beam
    const beamGroup = new THREE.Group();
    beamGroup.position.set(0, 2.34, 0);
    scaleRoot.add(beamGroup);

    const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(3.84, 0.18, 0.24), matBrass);
    mainBeam.castShadow = true;
    beamGroup.add(mainBeam);

    // Coral Red left inlay + Turquoise right inlay on the beam
    const inlayA = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.12, 0.27), matCoral);
    inlayA.position.set(-0.98, 0, 0);
    beamGroup.add(inlayA);

    const inlayB = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.12, 0.27), matTurquoise);
    inlayB.position.set(0.98, 0, 0);
    beamGroup.add(inlayB);

    // Cute end knobs
    const knobA = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), matCoral);
    knobA.position.set(-1.92, 0, 0);
    knobA.castShadow = true;
    beamGroup.add(knobA);

    const knobB = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 0), matTurquoise);
    knobB.position.set(1.92, 0, 0);
    knobB.castShadow = true;
    beamGroup.add(knobB);

    // Cute Low-Poly Pointer Needle
    const needle = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.36, 4), matInk);
    needle.position.set(0, 0.28, 0.12);
    beamGroup.add(needle);

    // Helper to build a cute low-poly hanging pan + weight pool
    const buildPan = (
      xPos: number,
      panMat: THREE.MeshStandardMaterial,
      weightMat: THREE.MeshStandardMaterial
    ) => {
      const panGroup = new THREE.Group();
      panGroup.position.set(xPos, 0, 0);
      beamGroup.add(panGroup);

      // 3 angled low-poly hanger rods from (0, -0.06, 0) down to bowl rim
      const rodRadius = 0.74;
      const rodBottomY = -1.24;
      const topPoint = new THREE.Vector3(0, -0.06, 0);
      for (let i = 0; i < 3; i++) {
        const theta = (i / 3) * Math.PI * 2 + Math.PI / 6;
        const bottomPoint = new THREE.Vector3(
          Math.cos(theta) * rodRadius,
          rodBottomY,
          Math.sin(theta) * rodRadius
        );
        const dir = new THREE.Vector3().subVectors(bottomPoint, topPoint);
        const len = dir.length();
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, len, 5), matBrassBright);
        rod.position.copy(topPoint).addScaledVector(dir, 0.5);
        rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
        rod.castShadow = true;
        panGroup.add(rod);
      }

      // Chunky Low-Poly Octagonal Bowl
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.56, 0.32, 8), panMat);
      bowl.position.y = -1.4;
      bowl.castShadow = true;
      bowl.receiveShadow = true;
      panGroup.add(bowl);

      // Cute Cream Toy Rim Ring
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.05, 5, 8), matCream);
      rim.rotation.x = Math.PI / 2;
      rim.rotation.z = Math.PI / 8;
      rim.position.y = -1.24;
      rim.castShadow = true;
      panGroup.add(rim);

      // Anchor point for crisp front-of-pan number badge projection
      const badgeAnchor = new THREE.Object3D();
      badgeAnchor.position.set(0, -1.43, 0.78);
      panGroup.add(badgeAnchor);

      // Pool of 8 chunky low-poly cute weight blocks
      const weightSlots: WeightDropSlot[] = WEIGHT_OFFSETS.map(([wx, wy, wz], idx) => {
        const geo =
          idx % 2 === 0
            ? new THREE.BoxGeometry(0.25, 0.21, 0.25)
            : new THREE.DodecahedronGeometry(0.15, 0);
        const mesh = new THREE.Mesh(geo, weightMat);
        mesh.position.set(wx, wy, wz);
        mesh.rotation.set(0.15 * idx, 0.6 * idx, 0.1 * idx);
        mesh.visible = false;
        mesh.castShadow = true;
        panGroup.add(mesh);
        return {
          mesh,
          targetY: wy,
          currentY: wy,
          velY: 0,
          active: false,
        };
      });

      return { panGroup, badgeAnchor, weightSlots };
    };

    const leftPan = buildPan(-1.82, matCoral, matCoralBright);
    const rightPan = buildPan(1.82, matTurquoise, matTurquoiseBright);

    // Initialize weights & beam tilt immediately for initial render (no awkward startup lag)
    const initTargetAngle = () => {
      const s = stateRef.current;
      const revealed = s.countA + s.countB;
      if (revealed === 0) return 0;
      const diff = s.countA - s.countB;
      if (s.allRevealed && s.overweightPenaltyTarget) {
        const crashRad = THREE.MathUtils.degToRad(27.5);
        return diff > 0 ? crashRad : -crashRad;
      }
      const maxRad = THREE.MathUtils.degToRad(18.5);
      return THREE.MathUtils.clamp((diff / Math.max(1, s.targetHalfCount)) * maxRad, -maxRad, maxRad);
    };

    let currentAngle = initTargetAngle();
    let angularVelocity = 0;
    let prevCountA = stateRef.current.countA;
    let prevCountB = stateRef.current.countB;

    const syncWeightSlotsImmediate = (slots: WeightDropSlot[], count: number) => {
      slots.forEach((slot, idx) => {
        const show = idx < count;
        slot.active = show;
        slot.mesh.visible = show;
        slot.currentY = slot.targetY;
        slot.velY = 0;
        slot.mesh.position.y = slot.targetY;
      });
    };

    syncWeightSlotsImmediate(leftPan.weightSlots, prevCountA);
    syncWeightSlotsImmediate(rightPan.weightSlots, prevCountB);

    const projectAnchorToBadge = (anchor: THREE.Object3D, el: HTMLDivElement | null) => {
      if (!el) return;
      const w = renderer.domElement.clientWidth;
      const h = renderer.domElement.clientHeight;
      if (!w || !h) return;
      const worldPos = new THREE.Vector3();
      anchor.getWorldPosition(worldPos);
      worldPos.project(camera);
      const px = (worldPos.x * 0.5 + 0.5) * w;
      const py = (-worldPos.y * 0.5 + 0.5) * h;
      el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -50%)`;
    };

    const resizeObserver = new ResizeObserver(() => {
      if (!container) return;
      const nw = container.clientWidth;
      const nh = container.clientHeight;
      if (nw > 0 && nh > 0) {
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
      }
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;
      const s = stateRef.current;

      // Detect newly added A weights -> trigger drop + spring torque kick!
      if (s.countA !== prevCountA) {
        if (s.countA > prevCountA) {
          for (let i = prevCountA; i < Math.min(s.countA, leftPan.weightSlots.length); i++) {
            const slot = leftPan.weightSlots[i];
            slot.active = true;
            slot.mesh.visible = true;
            slot.currentY = slot.targetY + 1.55 + (i - prevCountA) * 0.35;
            slot.velY = -0.8;
            slot.mesh.position.y = slot.currentY;
          }
          angularVelocity += 0.95; // Kick left side down!
        } else {
          syncWeightSlotsImmediate(leftPan.weightSlots, s.countA);
        }
        prevCountA = s.countA;
      }

      // Detect newly added B weights -> trigger drop + spring torque kick!
      if (s.countB !== prevCountB) {
        if (s.countB > prevCountB) {
          for (let i = prevCountB; i < Math.min(s.countB, rightPan.weightSlots.length); i++) {
            const slot = rightPan.weightSlots[i];
            slot.active = true;
            slot.mesh.visible = true;
            slot.currentY = slot.targetY + 1.55 + (i - prevCountB) * 0.35;
            slot.velY = -0.8;
            slot.mesh.position.y = slot.currentY;
          }
          angularVelocity -= 0.95; // Kick right side down!
        } else {
          syncWeightSlotsImmediate(rightPan.weightSlots, s.countB);
        }
        prevCountB = s.countB;
      }

      // Animate dropping weight blocks with bounce
      const stepWeights = (slots: WeightDropSlot[]) => {
        for (const slot of slots) {
          if (!slot.active) continue;
          if (slot.currentY > slot.targetY || Math.abs(slot.velY) > 0.05) {
            slot.velY -= 16.5 * dt;
            slot.currentY += slot.velY * dt;
            if (slot.currentY <= slot.targetY) {
              slot.currentY = slot.targetY;
              slot.velY = Math.abs(slot.velY) > 1.2 ? -slot.velY * 0.34 : 0;
            }
            slot.mesh.position.y = slot.currentY;
          }
        }
      };
      stepWeights(leftPan.weightSlots);
      stepWeights(rightPan.weightSlots);

      // Spring physics for the balance beam
      const targetAngle = initTargetAngle();
      const stiffness = 36;
      const damping = 5.4;
      const accel = (targetAngle - currentAngle) * stiffness - angularVelocity * damping;
      angularVelocity += accel * dt;
      currentAngle += angularVelocity * dt;

      const isBalanced = s.allRevealed && s.countA === s.countB;
      const isOverweight = s.allRevealed && s.overweightPenaltyTarget !== null;
      const idleSway = isBalanced
        ? 0
        : isOverweight
          ? Math.sin(t * 24) * 0.012
          : Math.sin(t * 1.55) * 0.014;
      const finalBeamAngle = currentAngle + idleSway;

      beamGroup.rotation.z = finalBeamAngle;
      leftPan.panGroup.rotation.z = -finalBeamAngle;
      rightPan.panGroup.rotation.z = -finalBeamAngle;

      // Subtle diorama breathing yaw so low-poly facets shimmer gently
      scaleRoot.rotation.y = Math.sin(t * 0.55) * 0.055;

      // Crown Gem, Orbiting Stars (50/50) & Crimson Shock Shards (Overweight!)
      if (isBalanced) {
        matCrownGem.color.set('#35d98a');
        matCrownGem.emissive.set('#1ea866');
        matCrownGem.emissiveIntensity = 0.55 + Math.sin(t * 4) * 0.2;
        crownGem.rotation.y = t * 2.2;
        starOrbitGroup.visible = true;
        starOrbitGroup.rotation.z = t * 1.1;
        shockGroup.visible = false;
      } else if (isOverweight) {
        matCrownGem.color.set('#ff3b4f');
        matCrownGem.emissive.set('#d41126');
        matCrownGem.emissiveIntensity = 0.72 + Math.sin(t * 9) * 0.28;
        crownGem.rotation.y = t * 3.6;
        starOrbitGroup.visible = false;
        shockGroup.visible = true;
        shockGroup.rotation.z = -t * 1.5;
        for (let i = 0; i < shockShards.length; i++) {
          const item = shockShards[i];
          const pulse = 1 + Math.sin(t * 7 + i) * 0.16;
          item.mesh.position.set(
            Math.cos(item.angle) * item.baseDist * pulse,
            Math.sin(item.angle) * item.baseDist * pulse,
            0.18
          );
          item.mesh.rotation.x = t * 2.4 + i;
        }
      } else {
        matCrownGem.color.set('#ffd24d');
        matCrownGem.emissive.set('#000000');
        matCrownGem.emissiveIntensity = 0;
        crownGem.rotation.y = t * 0.7;
        starOrbitGroup.visible = false;
        shockGroup.visible = false;
      }

      scene.updateMatrixWorld(true);
      projectAnchorToBadge(leftPan.badgeAnchor, badgeARef.current);
      projectAnchorToBadge(rightPan.badgeAnchor, badgeBRef.current);

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [compact, hero]);

  const isBalanced = allRevealed && countA === countB;
  const isOverweight = allRevealed && overweightPenaltyTarget !== null;

  return (
    <div className={`scale-stage ${compact ? 'scale-stage--compact' : ''}`}>
      <div
        className={[
          'scale-3d-canvas-wrap',
          compact ? 'scale-3d-canvas-wrap--compact' : '',
          hero ? 'scale-3d-canvas-wrap--hero' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        role="img"
        aria-label={`3D天秤：A皿 ${countA}枚、B皿 ${countB}枚`}
      >
        <div ref={mountRef} className="scale-3d-mount" />

        {!hideBadges && (
          <>
            {/* Big Crisp Numbers Pinned Directly onto Each 3D Pan! */}
            <div
              ref={badgeARef}
              className={`pan-count-badge pan-count-badge--a ${compact ? 'pan-count-badge--compact' : ''}`}
              aria-hidden="true"
            >
              <span className="pan-count-letter">A</span>
              <span className="pan-count-num">{countA}</span>
            </div>

            <div
              ref={badgeBRef}
              className={`pan-count-badge pan-count-badge--b ${compact ? 'pan-count-badge--compact' : ''}`}
              aria-hidden="true"
            >
              <span className="pan-count-letter">B</span>
              <span className="pan-count-num">{countB}</span>
            </div>
          </>
        )}
      </div>

      {/* Only show crisp equilibrium / overweight verdict seal when round finishes */}
      {allRevealed && (
        <div
          className={[
            'scale-center-seal',
            isBalanced ? 'scale-center-seal--balanced' : '',
            isOverweight ? 'scale-center-seal--overweight' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {isBalanced
            ? '⚖ 50 / 50 完全均衡！'
            : isOverweight
              ? `⚡ ${overweightPenaltyTarget === 'CHALLENGER' ? 'A振り切れ（挑戦者 -1点）' : 'B振り切れ（調整師 -1点）'}`
              : countA > countB
                ? 'A側へ傾斜'
                : 'B側へ傾斜'}
        </div>
      )}
    </div>
  );
};
