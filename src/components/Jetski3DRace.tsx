import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { audioSystem } from '../game/systems/audioSystem';
import { gameStore } from '../game/systems/store';
import {
  createBuoy3D,
  createCoin3D,
  createImpactBurst3D,
  createIslandCliff3D,
  createJetskiWithRider,
  createPopsicle3D,
  createRamp3D,
  createTrash3D,
  createYoyo3D,
  makeFinishBannerTexture,
  makeSurfBannerTexture,
  makeTropicalLaneTexture,
  makeTropicalSkyTexture,
  makeTropicalWaterTexture,
  RiderRig,
} from '../game/three/jetskiModels';
import { LEVELS, POPSICLE_CATALOG, PopsicleId, TrashKind } from '../types/game';

interface Jetski3DRaceProps {
  paused: boolean;
}

const FINISH_Z = -1200;
const TRACK_HALF_W = 10.6;
const OFF_TRACK_MAX = 23.5; // Players & rivals can be launched WAY past the buoy line!
const GRAVITY = -30;

/**
 * Smooth sweeping tropical coastal S-curves shared by EVERY object on the course:
 * lane ribbon, buoy perimeter, islands, arches, ramps, coins, rivals, and chase camera.
 */
function trackCenterX(z: number): number {
  const s = Math.max(0, -z);
  return Math.sin(s * 0.0085) * 26 + Math.sin(s * 0.019 + 0.6) * 12;
}

function trackSlopeX(z: number): number {
  const dz = 0.5;
  return (trackCenterX(z - dz) - trackCenterX(z + dz)) / (2 * dz); // dx per unit forward (-z)
}

function buildCurvedLaneGeometry(zStart: number, zEnd: number, halfW: number, segments: number): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const z = THREE.MathUtils.lerp(zStart, zEnd, t);
    const cx = trackCenterX(z);
    positions.push(cx - halfW, 0.06, z);
    uvs.push(0, t);
    positions.push(cx + halfW, 0.06, z);
    uvs.push(1, t);

    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2);
      indices.push(a + 1, a + 3, a + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const info = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|mesa offscreen|angle.*swiftshader/i.test(info);
  } catch {
    return false;
  }
}

export const Jetski3DRace: React.FC<Jetski3DRaceProps> = ({ paused }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const meta = LEVELS[6]; // Fase 7
    const totalTrashItems = 8;
    gameStore.beginLevelRun(7, meta.title, totalTrashItems);
    audioSystem.setTheme(meta.music);
    gameStore.showToast('Curvas tropicais! Bata nos rivais para jogá-los fora da pista!', 'eco');

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || window.innerWidth || 1280;
    const height = container.clientHeight || window.innerHeight || 720;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x38bdf8);
    scene.fog = new THREE.FogExp2(0x93d5f5, 0.0024);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(62, width / height, 0.4, 520);
    camera.position.set(0, 4.4, 8.2);

    // ── Tropical Golden-Hour Sky Dome (follows camera horizon!) ───────────────
    const skyTex = makeTropicalSkyTexture(maxAniso);
    const skyGeo = new THREE.SphereGeometry(360, 28, 18);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    // Align glowing sunset sun straight ahead along -Z horizon!
    skyDome.rotation.y = Math.PI / 2;
    scene.add(skyDome);

    // ── Warm Golden Sun & Cool Turquoise Bounce Lighting ──────────────────────
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x0284c7, 0.9);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffedd5, 1.9);
    sun.position.set(24, 30, -32);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 110;
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.bias = -0.0008;
    scene.add(sun);
    scene.add(sun.target);

    // ── Wide Sparkling Turquoise Tropical Ocean ───────────────────────────────
    const oceanTex = makeTropicalWaterTexture(maxAniso);
    const oceanGeo = new THREE.PlaneGeometry(520, 1750, 1, 1);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMat = new THREE.MeshStandardMaterial({
      map: oceanTex,
      color: 0x0ea5e9,
      roughness: 0.16,
      metalness: 0.24,
    });
    const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
    oceanMesh.position.set(0, -0.08, -620);
    oceanMesh.receiveShadow = !isSoftwareGl;
    scene.add(oceanMesh);

    // ── Curved Racing Lane Ribbon with White Foam Edges ───────────────────────
    const laneTex = makeTropicalLaneTexture(maxAniso);
    const laneGeo = buildCurvedLaneGeometry(24, FINISH_Z - 60, TRACK_HALF_W, 240);
    const laneMat = new THREE.MeshStandardMaterial({
      map: laneTex,
      transparent: true,
      opacity: 0.94,
      roughness: 0.2,
      metalness: 0.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const laneMesh = new THREE.Mesh(laneGeo, laneMat);
    scene.add(laneMesh);

    // ── Instanced Red & White Perimeter Buoys along Every Curve ───────────────
    const pairCount = 68;
    const totalPerimBuoys = pairCount * 2;
    const pBuoyGeo = new THREE.CylinderGeometry(0.42, 0.56, 1.45, 10);
    const pBuoyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
    const pBuoyInst = new THREE.InstancedMesh(pBuoyGeo, pBuoyMat, totalPerimBuoys);
    const pDummy = new THREE.Object3D();
    const redCol = new THREE.Color(0xef4444);
    const whiteCol = new THREE.Color(0xf8fafc);
    const yelCol = new THREE.Color(0xfacc15);

    let bIdx = 0;
    for (let i = 0; i < pairCount; i++) {
      const z = 8 - i * 18.2;
      const cx = trackCenterX(z);
      const isAlternate = i % 2 === 0;
      for (const side of [-1, 1]) {
        pDummy.position.set(cx + side * (TRACK_HALF_W + 0.5), 0.55, z);
        pDummy.rotation.set(0, 0, side * 0.08);
        pDummy.scale.set(1, isAlternate ? 1.1 : 0.92, 1);
        pDummy.updateMatrix();
        pBuoyInst.setMatrixAt(bIdx, pDummy.matrix);
        pBuoyInst.setColorAt(bIdx, isAlternate ? (side < 0 ? redCol : yelCol) : whiteCol);
        bIdx++;
      }
    }
    pBuoyInst.instanceMatrix.needsUpdate = true;
    if (pBuoyInst.instanceColor) pBuoyInst.instanceColor.needsUpdate = true;
    pBuoyInst.computeBoundingSphere();
    scene.add(pBuoyInst);

    // ── Sculpted Tropical Cliff Islands, Beach Houses & Palm Groves ───────────
    for (let i = 0; i < 24; i++) {
      const z = -22 - i * 54;
      const cx = trackCenterX(z);
      const leftCliff = createIslandCliff3D(1.15 + (i % 3) * 0.32, i % 3 === 0);
      leftCliff.position.set(cx - (TRACK_HALF_W + 25 + (i % 3) * 7), -0.4, z);
      leftCliff.rotation.y = (i * 0.7) % (Math.PI * 2);
      scene.add(leftCliff);

      const rightCliff = createIslandCliff3D(1.0 + ((i + 1) % 3) * 0.38, i % 4 === 2);
      rightCliff.position.set(cx + (TRACK_HALF_W + 27 + ((i + 1) % 3) * 8), -0.4, z - 24);
      rightCliff.rotation.y = (i * 1.4 + 1.1) % (Math.PI * 2);
      scene.add(rightCliff);
    }

    // ── Sunny Tropical Bamboo/Surf Overhead Arches along Curves ───────────────
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
    const archSpecs = [
      { z: -165, title: 'CURVA TROPICAL!', sub: 'CUIDADO COM OS RIVAIS', color: '#fde047' },
      { z: -415, title: 'EMPURRE PARA FORA!', sub: 'BATA E JOGUE FORA DA PISTA', color: '#f97316' },
      { z: -670, title: 'TURBO NA ÁGUA!', sub: 'SHIFT PARA ACELERAR', color: '#38bdf8' },
      { z: -940, title: 'RETA FINAL!', sub: 'CHEGADA NA ILHA', color: '#22c55e' },
    ];
    for (const spec of archSpecs) {
      const cx = trackCenterX(spec.z);
      const yaw = -Math.atan(trackSlopeX(spec.z));
      const arch = new THREE.Group();
      arch.position.set(cx, 0, spec.z);
      arch.rotation.y = yaw;

      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 11.2, 8), woodMat);
        post.position.set(side * (TRACK_HALF_W + 1.8), 5.6, 0);
        arch.add(post);
      }
      const bannerTex = makeSurfBannerTexture(maxAniso, spec.title, spec.sub, spec.color);
      const banner = new THREE.Mesh(
        new THREE.BoxGeometry(16.5, 4.1, 0.45),
        new THREE.MeshBasicMaterial({ map: bannerTex }),
      );
      banner.position.set(0, 10.6, 0);
      arch.add(banner);
      scene.add(arch);
    }

    // ── Tropical Finish Line Gate ─────────────────────────────────────────────
    const finishCx = trackCenterX(FINISH_Z);
    const finishYaw = -Math.atan(trackSlopeX(FINISH_Z));
    const finishGroup = new THREE.Group();
    finishGroup.position.set(finishCx, 0, FINISH_Z);
    finishGroup.rotation.y = finishYaw;
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.45, roughness: 0.28 });
    for (const side of [-1, 1]) {
      const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 11.8, 12), goldMat);
      fp.position.set(side * (TRACK_HALF_W + 1.4), 5.9, 0);
      finishGroup.add(fp);
    }
    const finishTex = makeFinishBannerTexture(maxAniso);
    const finishBanner = new THREE.Mesh(
      new THREE.BoxGeometry(24.5, 4.6, 0.55),
      new THREE.MeshBasicMaterial({ map: finishTex }),
    );
    finishBanner.position.set(0, 10.8, 0);
    finishGroup.add(finishBanner);
    scene.add(finishGroup);

    // ── Hero RED & WHITE Sport Jetski (matching attachment!) + 4 Rivals ───────
    const heroRig: RiderRig = createJetskiWithRider(maxAniso, {
      primaryColor: 0xdc2626, // Iconic red hull!
      accentColor: 0xf8fafc,  // Crisp white nose hood!
      shirtColor: 0xef4444,   // Davi's red/blue Spider shirt!
      isHero: true,
    });
    scene.add(heroRig.root);

    interface RivalState {
      name: string;
      badgeColor: string;
      rig: RiderRig;
      offset: number;       // Offset relative to trackCenterX(z)
      targetBaseOffset: number;
      y: number;
      vy: number;
      z: number;
      speed: number;
      phase: number;
      amp: number;
      knockVx: number;      // Sideways launch velocity when hit!
      knockSpin: number;    // Spin rate while flying off-track!
      knockRotY: number;
      knockTimer: number;   // > 0 means knocked out of track & recovering
      hitCooldown: number;
    }

    const rivalConfigs = [
      { name: 'LUCAS', badgeColor: '#38BDF8', primary: 0x0284c7, accent: 0xf8fafc, shirt: 0x0f172a, offset: -5.0, z: -22, speed: 19.0 },
      { name: 'MARINA', badgeColor: '#E879F9', primary: 0x9333ea, accent: 0xfde047, shirt: 0x1e293b, offset: 5.2, z: -48, speed: 20.5 },
      { name: 'BRUNO', badgeColor: '#FACC15', primary: 0xf59e0b, accent: 0x0f172a, shirt: 0x0369a1, offset: -2.2, z: -76, speed: 21.8 },
      { name: 'BIA', badgeColor: '#22C55E', primary: 0x10b981, accent: 0xf8fafc, shirt: 0xbe123c, offset: 3.0, z: -106, speed: 23.2 },
    ];

    const rivals: RivalState[] = rivalConfigs.map((rc, i) => {
      const rig = createJetskiWithRider(maxAniso, {
        primaryColor: rc.primary,
        accentColor: rc.accent,
        shirtColor: rc.shirt,
        isHero: false,
      });
      rig.root.position.set(trackCenterX(rc.z) + rc.offset, 0, rc.z);
      scene.add(rig.root);
      return {
        name: rc.name,
        badgeColor: rc.badgeColor,
        rig,
        offset: rc.offset,
        targetBaseOffset: rc.offset,
        y: 0,
        vy: 0,
        z: rc.z,
        speed: rc.speed,
        phase: i * 1.4,
        amp: 2.0 + (i % 2) * 1.2,
        knockVx: 0,
        knockSpin: 0,
        knockRotY: 0,
        knockTimer: 0,
        hitCooldown: 0,
      };
    });

    // ── Impact Burst Pool (cartoon yellow/orange collision puffs!) ────────────
    interface BurstObj { mesh: THREE.Group; timer: number; }
    const bursts: BurstObj[] = Array.from({ length: 6 }, () => {
      const mesh = createImpactBurst3D();
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, timer: 0 };
    });
    let burstIdx = 0;
    const spawnBurst = (x: number, y: number, z: number) => {
      const b = bursts[burstIdx];
      burstIdx = (burstIdx + 1) % bursts.length;
      b.mesh.position.set(x, y + 1.0, z);
      b.mesh.scale.setScalar(0.5);
      b.mesh.visible = true;
      b.timer = 0.38;
    };

    // ── Ramps, Hazard/Turbo Buoys, Coins & Recyclables (all follow curves!) ──
    interface RampObj { x: number; z: number; triggered: boolean; mesh: THREE.Group; }
    const ramps: RampObj[] = [
      { off: 0, z: -185 },
      { off: -4.0, z: -385 },
      { off: 4.2, z: -595 },
      { off: -1.8, z: -820 },
      { off: 2.8, z: -1025 },
    ].map((r) => {
      const x = trackCenterX(r.z) + r.off;
      const mesh = createRamp3D();
      mesh.position.set(x, 0, r.z);
      mesh.rotation.y = -Math.atan(trackSlopeX(r.z));
      scene.add(mesh);
      return { x, z: r.z, triggered: false, mesh };
    });

    interface BuoyObj {
      id: number;
      kind: 'red' | 'green' | 'yellow' | 'blue';
      x: number;
      z: number;
      alive: boolean;
      mesh: THREE.Group;
    }
    const buoySpecs: Array<{ kind: 'red' | 'green' | 'yellow' | 'blue'; off: number; z: number }> = [
      { kind: 'green', off: -3.6, z: -90 },
      { kind: 'red', off: 1.5, z: -140 },
      { kind: 'blue', off: -4.8, z: -240 },
      { kind: 'red', off: -2.0, z: -295 },
      { kind: 'yellow', off: 4.5, z: -345 },
      { kind: 'red', off: 3.2, z: -455 },
      { kind: 'blue', off: 0.0, z: -520 },
      { kind: 'red', off: -4.4, z: -655 },
      { kind: 'green', off: 4.0, z: -725 },
      { kind: 'red', off: 0.6, z: -785 },
      { kind: 'blue', off: -3.0, z: -895 },
      { kind: 'red', off: 3.4, z: -965 },
      { kind: 'yellow', off: 0.0, z: -1085 },
      { kind: 'red', off: -2.2, z: -1135 },
    ];
    const buoys: BuoyObj[] = buoySpecs.map((b, idx) => {
      const x = trackCenterX(b.z) + b.off;
      const mesh = createBuoy3D(b.kind);
      mesh.position.set(x, 0, b.z);
      scene.add(mesh);
      return { id: idx, kind: b.kind, x, z: b.z, alive: true, mesh };
    });

    interface CoinObj { id: string; x: number; y: number; z: number; alive: boolean; mesh: THREE.Group; }
    const coins: CoinObj[] = [];
    for (let i = 0; i < 40; i++) {
      const z = -48 - i * 28;
      const cx = trackCenterX(z);
      const off = Math.sin(i * 0.65) * 6.0;
      const nearRamp = ramps.find((r) => z < r.z && z > r.z - 22);
      const y = nearRamp ? 3.2 + Math.sin(((nearRamp.z - z) / 22) * Math.PI) * 3.0 : 1.15;
      const x = cx + off;
      const mesh = createCoin3D();
      mesh.position.set(x, y, z);
      scene.add(mesh);
      coins.push({ id: `j3d_coin_${i}`, x, y, z, alive: true, mesh });
    }

    const trashTypes: TrashKind[] = ['bottle', 'cap', 'straw'];
    interface TrashObj { id: string; kind: TrashKind; x: number; z: number; alive: boolean; mesh: THREE.Group; }
    const trashes: TrashObj[] = Array.from({ length: totalTrashItems }, (_, i) => {
      const kind = trashTypes[i % trashTypes.length];
      const z = -105 - i * 130;
      const x = trackCenterX(z) + (i % 2 === 0 ? -1 : 1) * (2.5 + (i % 3) * 2.0);
      const mesh = createTrash3D(kind);
      mesh.position.set(x, 0.8, z);
      scene.add(mesh);
      return { id: `j3d_trash_${i}`, kind, x, z, alive: true, mesh };
    });

    // ── Instanced Sparkling White Water Wake Particles ────────────────────────
    const SPRAY_COUNT = 150;
    const sprayGeo = new THREE.SphereGeometry(0.26, 6, 5);
    const sprayMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
    });
    const sprayInst = new THREE.InstancedMesh(sprayGeo, sprayMat, SPRAY_COUNT);
    sprayInst.frustumCulled = false;
    scene.add(sprayInst);

    const sprayPos = Array.from({ length: SPRAY_COUNT }, () => ({
      x: 0,
      y: -20,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      scale: 0.01,
    }));
    let sprayCursor = 0;

    const emitSpray = (x: number, y: number, z: number, count: number, boost = false) => {
      for (let i = 0; i < count; i++) {
        const p = sprayPos[sprayCursor];
        sprayCursor = (sprayCursor + 1) % SPRAY_COUNT;
        p.x = x + (Math.random() - 0.5) * 1.1;
        p.y = Math.max(0.12, y + 0.16 + Math.random() * 0.35);
        p.z = z + 1.45 + Math.random() * 0.7;
        p.vx = (Math.random() - 0.5) * (boost ? 7.8 : 4.8);
        p.vy = 1.8 + Math.random() * (boost ? 4.8 : 2.8);
        p.vz = 3.0 + Math.random() * 4.5;
        p.life = boost ? 0.58 : 0.42;
        p.scale = boost ? 1.45 : 0.95;
      }
    };

    // ── Projectiles (Popsicle + Super Ioiô) ───────────────────────────────────
    interface ProjectileObj {
      x: number;
      y: number;
      z: number;
      vx: number;
      vz: number;
      dmg: number;
      life: number;
      mesh: THREE.Group;
    }
    const projectiles: ProjectileObj[] = [];

    let yoyoState: {
      active: boolean;
      returning: boolean;
      x: number;
      y: number;
      z: number;
      dist: number;
      mesh: THREE.Group;
    } | null = null;
    let yoyoCooldown = 0;

    // ── Gameplay State ────────────────────────────────────────────────────────
    let px = trackCenterX(0);
    let py = 0;
    let pz = 0;
    let pvx = 0;
    let pvy = 0;
    let speed = 18;
    let nitro = 100;
    let nitroTapTimer = 0;
    let hp = 5;
    let invulnTimer = 0;
    let knockSpinTimer = 0;
    let knockSpinDir = 1;
    let offTrackWarnCooldown = 0;
    let damageTaken = 0;
    let raceFinished = false;
    let celebrateTimer = 0;
    let elapsed = 0;
    let fireCooldown = 0;
    let fovCurrent = 62;
    let hudSyncTimer = 0;
    let camShake = 0;

    const powers: Partial<Record<PopsicleId, number>> = {};

    const keys: Record<string, boolean> = {};
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        gameStore.onPauseShortcut?.();
        return;
      }
      if (e.code === 'KeyI') {
        gameStore.onInventoryShortcut?.();
        return;
      }
      keys[e.code] = true;
      if (pausedRef.current || raceFinished) return;

      if (e.code === 'Space') {
        e.preventDefault();
        triggerJump();
      } else if (e.code === 'KeyX' || e.code === 'KeyZ' || e.code === 'KeyJ') {
        firePopsicle();
      } else if (e.code === 'KeyC' || e.code === 'KeyK') {
        throwYoyo();
      } else if (e.code === 'Digit1') {
        activatePopsicle('green');
      } else if (e.code === 'Digit2') {
        activatePopsicle('blue');
      } else if (e.code === 'Digit3') {
        activatePopsicle('orange');
      } else if (e.code === 'Digit4') {
        activatePopsicle('purple');
      } else if (e.code === 'Digit5') {
        activatePopsicle('red');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.code] = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    function triggerJump() {
      if (pausedRef.current || raceFinished) return;
      if (py <= 0.16) {
        pvy = 11.8;
        audioSystem.playJump(false);
        audioSystem.playWaterSplash();
        emitSpray(px, 0.1, pz, 14, true);
      }
    }

    function firePopsicle() {
      if (pausedRef.current || raceFinished || fireCooldown > 0) return;
      fireCooldown = 0.24;
      const superAtk = (powers.orange || 0) > 0;
      const slope = trackSlopeX(pz);
      const mesh = createPopsicle3D(superAtk);
      mesh.position.set(px, py + 1.15, pz - 1.5);
      scene.add(mesh);
      projectiles.push({
        x: px,
        y: py + 1.15,
        z: pz - 1.5,
        vx: slope * 65,
        vz: -72,
        dmg: superAtk ? 2 : 1,
        life: 1.4,
        mesh,
      });
      audioSystem.playThrowPopsicle();
    }

    function throwYoyo() {
      if (pausedRef.current || raceFinished || yoyoState || yoyoCooldown > 0) return;
      const mesh = createYoyo3D();
      mesh.position.set(px, py + 1.2, pz - 1.6);
      scene.add(mesh);
      yoyoState = {
        active: true,
        returning: false,
        x: px,
        y: py + 1.2,
        z: pz - 1.6,
        dist: 0,
        mesh,
      };
      yoyoCooldown = 1.1;
      audioSystem.playThrowPopsicle();
    }

    function activatePopsicle(id: PopsicleId) {
      if (pausedRef.current || raceFinished) return;
      if (!gameStore.consumePopsicle(id)) {
        gameStore.showToast('Sem este picolé na mochila!', 'warn');
        return;
      }
      const def = POPSICLE_CATALOG.find((p) => p.id === id);
      if (!def) return;

      if (id === 'red') {
        let hits = 0;
        for (const b of buoys) {
          if (b.alive && b.kind === 'red' && Math.abs(b.z - pz) < 85) {
            b.alive = false;
            b.mesh.visible = false;
            spawnBurst(b.x, 0, b.z);
            gameStore.rewardEnemyDefeat(65, 2);
            hits++;
          }
        }
        camShake = 0.5;
        audioSystem.playExplosion();
        gameStore.showToast(
          hits > 0 ? `Explosão destruiu ${hits} boias de perigo!` : 'Onda explosiva ativada!',
          'power',
        );
        return;
      }

      powers[id] = def.durationSec;
      if (id === 'green') {
        nitro = 100;
        audioSystem.playPowerBoost();
      } else if (id === 'blue') {
        audioSystem.playFreeze();
      } else {
        audioSystem.playPowerBoost();
      }
      gameStore.showToast(`${def.powerName} ativado!`, 'power');
    }

    const unsubCmd = gameStore.onCommand((cmd) => {
      if (cmd.type === 'TRIGGER_JUMP') triggerJump();
      else if (cmd.type === 'TRIGGER_ATTACK') firePopsicle();
      else if (cmd.type === 'TRIGGER_YOYO') throwYoyo();
      else if (cmd.type === 'ACTIVATE_POPSICLE') activatePopsicle(cmd.popsicleId);
      else if (cmd.type === 'TRIGGER_NITRO') {
        if (nitro >= 6) {
          nitroTapTimer = 1.6;
          audioSystem.playPowerBoost();
        }
      }
    });

    const takeDamage = (reason: string) => {
      if (invulnTimer > 0 || (powers.purple || 0) > 0 || raceFinished) {
        if ((powers.purple || 0) > 0) audioSystem.playFreeze();
        return;
      }
      hp = Math.max(0, hp - 1);
      damageTaken++;
      invulnTimer = 1.4;
      speed = Math.max(10, speed * 0.62);
      camShake = 0.55;
      audioSystem.playPlayerHurt();
      gameStore.updateHud({ hp, damageTaken });
      gameStore.showToast(reason, 'warn');

      if (hp <= 0) {
        raceFinished = true;
        const h = gameStore.getHud();
        gameStore.onGameOver?.(7, h.stageScore, h.stageTrashCollected);
      }
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth || 1280;
      const h = container.clientHeight || window.innerHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ── Pre-allocated vectors for frame loop (zero GC) ────────────────────────
    const camTargetPos = new THREE.Vector3();
    const camLookTarget = new THREE.Vector3();
    const dummySpray = new THREE.Object3D();

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();

    const glCtx = isSoftwareGl ? (renderer.getContext() as WebGL2RenderingContext) : null;

    const scheduleNext = (cb: () => void) => {
      if (disposed) return;
      if (!isSoftwareGl) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      if (glCtx && typeof glCtx.fenceSync === 'function') {
        const sync = glCtx.fenceSync(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
        glCtx.flush();
        const start = performance.now();
        const poll = () => {
          if (disposed) return;
          if (!sync) {
            cb();
            return;
          }
          const status = glCtx.clientWaitSync(sync, 0, 0);
          if (
            status === glCtx.ALREADY_SIGNALED ||
            status === glCtx.CONDITION_SATISFIED ||
            performance.now() - start > 80
          ) {
            glCtx.deleteSync(sync);
            timerId = window.setTimeout(cb, 0);
          } else {
            timerId = window.setTimeout(poll, 4);
          }
        };
        timerId = window.setTimeout(poll, 0);
      } else {
        timerId = window.setTimeout(cb, 16);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!pausedRef.current) {
        elapsed += dt;
        fireCooldown = Math.max(0, fireCooldown - dt);
        yoyoCooldown = Math.max(0, yoyoCooldown - dt);
        invulnTimer = Math.max(0, invulnTimer - dt);
        knockSpinTimer = Math.max(0, knockSpinTimer - dt);
        offTrackWarnCooldown = Math.max(0, offTrackWarnCooldown - dt);
        nitroTapTimer = Math.max(0, nitroTapTimer - dt);
        camShake = Math.max(0, camShake - dt * 1.45);

        const activeTimers: Array<{ id: PopsicleId; remaining: number; duration: number }> = [];
        (['green', 'blue', 'orange', 'purple'] as PopsicleId[]).forEach((pid) => {
          const rem = powers[pid] || 0;
          if (rem > 0) {
            const next = Math.max(0, rem - dt);
            powers[pid] = next;
            if (next > 0) {
              const def = POPSICLE_CATALOG.find((d) => d.id === pid)!;
              activeTimers.push({ id: pid, remaining: next, duration: def.durationSec });
            }
          }
        });

        const vc = gameStore.virtualControls;
        const steerLeft = !!(keys['ArrowLeft'] || keys['KeyA'] || vc.left);
        const steerRight = !!(keys['ArrowRight'] || keys['KeyD'] || vc.right);
        const throttleUp = !!(keys['ArrowUp'] || keys['KeyW'] || vc.up);
        const reverseHeld = !!(keys['ArrowDown'] || keys['KeyS'] || vc.reverse);
        const nitroHeld = !!(
          keys['ShiftLeft'] ||
          keys['ShiftRight'] ||
          keys['KeyN'] ||
          vc.nitro ||
          nitroTapTimer > 0
        );

        const greenActive = (powers.green || 0) > 0;
        const nitroActive = !raceFinished && !reverseHeld && ((nitroHeld && nitro > 2) || greenActive);

        if (nitroActive && !greenActive) {
          nitro = Math.max(0, nitro - 27 * dt);
        } else if (!nitroActive) {
          nitro = Math.min(100, nitro + 10 * dt);
        }

        const cx = trackCenterX(pz);
        const slope = trackSlopeX(pz);
        const lateralFromCenter = px - cx;
        const isOffTrack = Math.abs(lateralFromCenter) > TRACK_HALF_W + 0.6;

        if (!raceFinished) {
          const baseTarget = reverseHeld
            ? -10
            : nitroActive
              ? greenActive
                ? 44
                : 38
              : throttleUp
                ? 30
                : 21;
          // Choppy rough water outside the buoys slows you down gently until you steer back in
          const targetSpeed = isOffTrack && !reverseHeld ? baseTarget * 0.68 : baseTarget;
          speed = THREE.MathUtils.damp(speed, targetSpeed, reverseHeld ? 6.5 : 4.2, dt);

          const steerDir = (steerRight ? 1 : 0) - (steerLeft ? 1 : 0);
          const steerSpeed = nitroActive ? 16.5 : 14.0;
          // When knocked sideways, briefly resist steering so player genuinely gets thrown off-track!
          if (knockSpinTimer <= 0.1) {
            const targetVx = steerDir * steerSpeed + slope * speed * 0.65;
            pvx = THREE.MathUtils.damp(pvx, targetVx, 7.2, dt);
          }

          px += pvx * dt;
          const nextCx = trackCenterX(pz - speed * dt);
          // Clamp only far outside at island rock boundary so off-track knockouts happen visibly!
          if (px < nextCx - OFF_TRACK_MAX) {
            px = nextCx - OFF_TRACK_MAX;
            pvx = Math.max(4, Math.abs(pvx) * 0.45);
          } else if (px > nextCx + OFF_TRACK_MAX) {
            px = nextCx + OFF_TRACK_MAX;
            pvx = -Math.max(4, Math.abs(pvx) * 0.45);
          }

          pz -= speed * dt;
          if (pz > 12) pz = 12;

          if (isOffTrack && offTrackWarnCooldown <= 0) {
            offTrackWarnCooldown = 2.6;
            emitSpray(px, 0.12, pz, 8, true);
            gameStore.showToast('FORA DA PISTA! Volte para entre as boias!', 'warn');
          }

          if (py > 0 || pvy > 0) {
            pvy += GRAVITY * dt;
            py += pvy * dt;
            if (py <= 0) {
              py = 0;
              if (pvy < -6) {
                audioSystem.playWaterSplash();
                emitSpray(px, 0.1, pz, 16, true);
              }
              pvy = 0;
            }
          }

          if (pz <= FINISH_Z) {
            raceFinished = true;
            celebrateTimer = 1.6;
            audioSystem.setTheme('victory');
            audioSystem.playVictory();
            gameStore.addPoints(200);
            gameStore.showToast('CHEGADA! Você venceu a corrida de Jetski!', 'gold');
          }
        } else {
          speed = THREE.MathUtils.damp(speed, 8, 2.2, dt);
          pz -= speed * dt;
          if (celebrateTimer > 0) {
            celebrateTimer -= dt;
            if (celebrateTimer <= 0) {
              const summary = gameStore.completeStage(7, meta.title);
              gameStore.onStageCompleted?.(summary);
            }
          }
        }

        // Scroll sparkling turquoise ocean & keep sky dome centered on camera!
        oceanTex.offset.y -= (speed * dt) / 22;
        laneTex.offset.y -= (speed * dt) / 56;
        skyDome.position.set(px, 0, pz);

        const waveBob = py <= 0.05 ? Math.sin(elapsed * 6.5 + pz * 0.15) * (isOffTrack ? 0.2 : 0.09) : 0;

        // Position & animate Hero RED & WHITE Jetski + Seated Davi
        heroRig.root.position.set(px, py + waveBob, pz);
        heroRig.root.visible = invulnTimer <= 0 || Math.floor(invulnTimer * 14) % 2 === 0;
        const steerRel = pvx - slope * speed;
        const targetRoll = THREE.MathUtils.clamp(-steerRel * 0.028, -0.44, 0.44);
        const targetPitch = py > 0.2 ? THREE.MathUtils.clamp(pvy * 0.028, -0.35, 0.45) : nitroActive ? 0.07 : 0;
        const targetYaw =
          knockSpinTimer > 0
            ? heroRig.root.rotation.y + knockSpinDir * dt * 11.5
            : -Math.atan(slope) - steerRel * 0.014;

        if (knockSpinTimer > 0) {
          heroRig.root.rotation.y = targetYaw;
        } else {
          heroRig.root.rotation.y = THREE.MathUtils.damp(heroRig.root.rotation.y, targetYaw, 8, dt);
        }
        heroRig.hull.rotation.z = THREE.MathUtils.damp(heroRig.hull.rotation.z, targetRoll, 9, dt);
        heroRig.hull.rotation.x = THREE.MathUtils.damp(heroRig.hull.rotation.x, targetPitch, 8, dt);

        heroRig.torso.rotation.z = THREE.MathUtils.damp(heroRig.torso.rotation.z, targetRoll * 0.65, 9, dt);
        const stuntAir = py > 1.8;
        const targetArmX = stuntAir ? 1.35 : 0;
        heroRig.leftArm.rotation.x = THREE.MathUtils.damp(heroRig.leftArm.rotation.x, targetArmX, 8, dt);
        heroRig.rightArm.rotation.x = THREE.MathUtils.damp(heroRig.rightArm.rotation.x, targetArmX, 8, dt);

        const flameScale = nitroActive ? 1.55 + Math.sin(elapsed * 42) * 0.3 : speed > 5 ? 0.52 : 0.1;
        const flameColor = nitroActive ? 0x38bdf8 : 0xf97316;
        (heroRig.flameLeft.material as THREE.MeshBasicMaterial).color.setHex(flameColor);
        heroRig.flameLeft.scale.set(nitroActive ? 1.25 : 0.7, nitroActive ? 1.25 : 0.7, flameScale);
        heroRig.flameRight.scale.set(nitroActive ? 1.25 : 0.7, nitroActive ? 1.25 : 0.7, flameScale);

        heroRig.shieldMesh.visible = (powers.purple || 0) > 0;
        if (heroRig.shieldMesh.visible) heroRig.shieldMesh.rotation.y += dt * 2.4;

        if (py <= 0.25 && Math.abs(speed) > 6) {
          emitSpray(px, 0.1, pz, nitroActive || isOffTrack ? 4 : 2, nitroActive || isOffTrack);
        }

        // Dynamic sun shadow box follows Davi along curves
        sun.position.set(px + 24, 30, pz - 28);
        sun.target.position.set(px, 0, pz - 16);
        sun.target.updateMatrixWorld();

        // Update impact burst puffs
        for (const b of bursts) {
          if (b.timer > 0) {
            b.timer -= dt;
            const t = 1 - b.timer / 0.38;
            b.mesh.scale.setScalar(0.5 + t * 1.45);
            b.mesh.rotation.y += dt * 9;
            if (b.timer <= 0) b.mesh.visible = false;
          }
        }

        // ── Update 4 Rival AI Jetskis + Knock-Off-Track Collisions! ───────────
        const rivalSlow = (powers.blue || 0) > 0 ? 0.52 : 1.0;
        for (const r of rivals) {
          r.hitCooldown = Math.max(0, r.hitCooldown - dt);

          if (r.knockTimer > 0) {
            // Flying violently sideways off-track!
            r.knockTimer -= dt;
            r.offset += r.knockVx * dt;
            r.offset = THREE.MathUtils.clamp(r.offset, -OFF_TRACK_MAX, OFF_TRACK_MAX);
            r.knockVx = THREE.MathUtils.damp(r.knockVx, 0, 2.2, dt);
            r.vy += GRAVITY * dt;
            r.y += r.vy * dt;
            if (r.y <= 0) {
              if (r.vy < -5) {
                emitSpray(trackCenterX(r.z) + r.offset, 0.15, r.z, 18, true);
                audioSystem.playWaterSplash();
              }
              r.y = 0;
              r.vy = 0;
            }
            r.knockRotY += r.knockSpin * dt;
            r.knockSpin = THREE.MathUtils.damp(r.knockSpin, 0, 3.2, dt);
            r.z -= r.speed * 0.42 * rivalSlow * dt;
          } else if (r.z > FINISH_Z - 35) {
            r.z -= r.speed * rivalSlow * dt;
            // Smoothly recover back into lane if previously knocked outside
            const desiredOff = THREE.MathUtils.clamp(
              r.targetBaseOffset + Math.sin(elapsed * 1.15 + r.phase) * r.amp,
              -TRACK_HALF_W + 1.4,
              TRACK_HALF_W - 1.4,
            );
            r.offset = THREE.MathUtils.damp(r.offset, desiredOff, 1.8, dt);
            r.knockRotY = THREE.MathUtils.damp(r.knockRotY, 0, 5, dt);
          }

          const rx = trackCenterX(r.z) + r.offset;
          const rSlope = trackSlopeX(r.z);
          const bob = r.y <= 0.05 ? Math.sin(elapsed * 5.8 + r.phase) * 0.08 : 0;
          r.rig.root.position.set(rx, r.y + bob, r.z);
          r.rig.root.rotation.y = -Math.atan(rSlope) + r.knockRotY;
          const dx = Math.cos(elapsed * 1.15 + r.phase) * r.amp;
          r.rig.hull.rotation.z = r.knockTimer > 0 ? Math.sin(elapsed * 22) * 0.45 : THREE.MathUtils.clamp(-dx * 0.08, -0.32, 0.32);
          r.rig.flameLeft.scale.set(0.7, 0.7, 0.75 + Math.sin(elapsed * 30 + r.phase) * 0.15);
          r.rig.flameRight.scale.set(0.7, 0.7, 0.75 + Math.sin(elapsed * 30 + r.phase) * 0.15);

          if (Math.abs(r.z - pz) < 110 && Math.random() < (r.knockTimer > 0 ? 0.9 : 0.45)) {
            emitSpray(rx, 0.08, r.z, r.knockTimer > 0 ? 3 : 1, r.knockTimer > 0);
          }

          // Dramatic Knock-Off-Track Collision Physics!
          if (r.hitCooldown <= 0 && Math.abs(r.z - pz) < 3.1 && Math.abs(rx - px) < 2.0 && Math.abs(py - r.y) < 1.6) {
            r.hitCooldown = 0.85;
            const pushDir = rx >= px ? 1 : -1;
            const midX = (px + rx) * 0.5;
            const midZ = (pz + r.z) * 0.5;
            spawnBurst(midX, Math.max(py, r.y), midZ);
            emitSpray(midX, 0.15, midZ, 22, true);
            audioSystem.playCrabHit();
            camShake = 0.58;

            // Launch RIVAL violently sideways OUT of the track!
            r.knockVx = pushDir * 29;
            r.vy = 9.8;
            r.knockSpin = pushDir * 11.5;
            r.knockTimer = 1.75;
            gameStore.rewardEnemyDefeat(80, 3);

            // Also shove Davi sideways hard (can throw Davi past the buoys too if unprotected!)
            if ((powers.purple || 0) <= 0) {
              pvx = -pushDir * 18;
              pvy = Math.max(pvy, 5.2);
              knockSpinTimer = 0.36;
              knockSpinDir = -pushDir;
              gameStore.showToast(`IMPACTO! ${r.name} foi jogado fora da pista! +80 pts`, 'gold');
            } else {
              gameStore.showToast(`ESCUDO! ${r.name} voou para fora da pista! +80 pts`, 'power');
            }
          }
        }

        // Check Stunt Ramps
        for (const r of ramps) {
          if (!r.triggered && Math.abs(px - r.x) < 2.35 && Math.abs(pz - r.z) < 2.5 && py < 1.3) {
            r.triggered = true;
            pvy = 16.5;
            speed = Math.max(speed, 32);
            audioSystem.playJump(true);
            audioSystem.playPowerBoost();
            gameStore.addPoints(50);
            gameStore.showToast('SALTO RADICAL! +50 pts', 'gold');
          }
        }

        // Check Buoys
        for (const b of buoys) {
          if (!b.alive) continue;
          b.mesh.position.y = Math.sin(elapsed * 4 + b.id) * 0.12;
          b.mesh.rotation.z = Math.sin(elapsed * 2.8 + b.id) * 0.08;

          if (Math.abs(px - b.x) < 1.65 && Math.abs(pz - b.z) < 1.9 && py < 2.0) {
            b.alive = false;
            b.mesh.visible = false;
            if (b.kind === 'red') {
              spawnBurst(b.x, 0, b.z);
              takeDamage('Cuidado com a boia vermelha!');
            } else if (b.kind === 'blue') {
              nitro = 100;
              nitroTapTimer = 1.6;
              speed = Math.max(speed, 37);
              audioSystem.playPowerBoost();
              gameStore.addPoints(55);
              gameStore.showToast('BOIA TURBO! Nitro recarregado!', 'power');
            } else {
              const pts = b.kind === 'yellow' ? 40 : 25;
              gameStore.addPoints(pts);
              gameStore.showToast(`Boia +${pts} pts!`, 'eco');
            }
          }
        }

        // Check Coins
        for (const c of coins) {
          if (!c.alive) continue;
          c.mesh.rotation.y += dt * 3.2;
          if (Math.abs(px - c.x) < 1.75 && Math.abs(pz - c.z) < 1.95 && Math.abs(py + 0.8 - c.y) < 2.2) {
            c.alive = false;
            c.mesh.visible = false;
            if (gameStore.collectCoin(c.id, 1)) {
              gameStore.addPoints(15);
            }
          }
        }

        // Check Recyclable Trash
        for (const t of trashes) {
          if (!t.alive) continue;
          t.mesh.rotation.y += dt * 2.2;
          t.mesh.position.y = 0.85 + Math.sin(elapsed * 3.6 + t.x) * 0.18;
          if (Math.abs(px - t.x) < 1.85 && Math.abs(pz - t.z) < 2.05 && py < 2.2) {
            t.alive = false;
            t.mesh.visible = false;
            const res = gameStore.collectTrash(t.id, t.kind);
            audioSystem.playTrash(t.kind);
            if (res) gameStore.showToast(`Reciclado! +${res.points} pts`, 'eco');
          }
        }

        // Update Popsicle Projectiles
        for (let i = projectiles.length - 1; i >= 0; i--) {
          const p = projectiles[i];
          p.x += p.vx * dt;
          p.z += p.vz * dt;
          p.life -= dt;
          p.mesh.position.set(p.x, p.y, p.z);
          p.mesh.rotation.x += dt * 12;

          let hit = false;
          for (const b of buoys) {
            if (b.alive && b.kind === 'red' && Math.abs(b.x - p.x) < 1.8 && Math.abs(b.z - p.z) < 2.2) {
              b.alive = false;
              b.mesh.visible = false;
              spawnBurst(b.x, 0, b.z);
              hit = true;
              audioSystem.playCrabHit();
              gameStore.rewardEnemyDefeat(45 * p.dmg, 2);
              gameStore.showToast('Boia de perigo destruída!', 'gold');
              break;
            }
          }
          if (hit || p.life <= 0) {
            scene.remove(p.mesh);
            projectiles.splice(i, 1);
          }
        }

        // Update Super Ioiô Boomerang
        if (yoyoState) {
          yoyoState.mesh.rotation.z += dt * 18;
          if (!yoyoState.returning) {
            const step = 76 * dt;
            yoyoState.x += trackSlopeX(yoyoState.z) * step;
            yoyoState.z -= step;
            yoyoState.dist += step;
            if (yoyoState.dist >= 58) yoyoState.returning = true;
          } else {
            yoyoState.x = THREE.MathUtils.lerp(yoyoState.x, px, dt * 8);
            yoyoState.z += 72 * dt;
            if (yoyoState.z >= pz - 1.0) {
              scene.remove(yoyoState.mesh);
              yoyoState = null;
            }
          }
          if (yoyoState) {
            yoyoState.mesh.position.set(yoyoState.x, py + 1.15, yoyoState.z);
            for (const b of buoys) {
              if (b.alive && b.kind === 'red' && Math.abs(b.x - yoyoState.x) < 2.4 && Math.abs(b.z - yoyoState.z) < 2.8) {
                b.alive = false;
                b.mesh.visible = false;
                spawnBurst(b.x, 0, b.z);
                audioSystem.playCrabHit();
                gameStore.rewardEnemyDefeat(70, 3);
                gameStore.showToast('Super Ioiô destruiu a boia!', 'gold');
              }
            }
          }
        }

        // Update Instanced Water Spray Particles
        for (let i = 0; i < SPRAY_COUNT; i++) {
          const p = sprayPos[i];
          if (p.life > 0) {
            p.life -= dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy -= 12 * dt;
            p.z += p.vz * dt;
            const s = Math.max(0.01, p.scale * (p.life / 0.45));
            dummySpray.position.set(p.x, Math.max(0.05, p.y), p.z);
            dummySpray.scale.set(s, s, s);
          } else {
            dummySpray.position.set(0, -50, 0);
            dummySpray.scale.set(0.001, 0.001, 0.001);
          }
          dummySpray.updateMatrix();
          sprayInst.setMatrixAt(i, dummySpray.matrix);
        }
        sprayInst.instanceMatrix.needsUpdate = true;

        // Smooth Chase Camera following curved track ahead!
        const targetFov = nitroActive ? 72 : 62;
        fovCurrent = THREE.MathUtils.damp(fovCurrent, targetFov, 5.5, dt);
        if (Math.abs(camera.fov - fovCurrent) > 0.05) {
          camera.fov = fovCurrent;
          camera.updateProjectionMatrix();
        }

        const lookAheadCx = trackCenterX(pz - 22);
        const shakeX = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
        const shakeY = camShake > 0 ? (Math.random() - 0.5) * camShake : 0;
        const behindOffsetX = -slope * 5.2;
        camTargetPos.set(px + behindOffsetX + shakeX, py * 0.65 + 4.35 + shakeY, pz + 7.9);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, camTargetPos.x, 7.0, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, camTargetPos.y, 7.0, dt);
        camera.position.z = camTargetPos.z;

        camLookTarget.set(
          THREE.MathUtils.lerp(px, lookAheadCx, 0.48),
          py * 0.45 + 1.3,
          pz - 18,
        );
        camera.lookAt(camLookTarget);

        // Periodic HUD sync (~12 Hz)
        hudSyncTimer += dt;
        if (hudSyncTimer >= 0.08) {
          hudSyncTimer = 0;
          const board = [
            { name: 'DAVI', color: '#EF4444', isPlayer: true, z: pz },
            ...rivals.map((r) => ({ name: r.name, color: r.badgeColor, isPlayer: false, z: r.z })),
          ].sort((a, b) => a.z - b.z);
          const rank = board.findIndex((b) => b.isPlayer) + 1;
          gameStore.updateHud({
            progress: THREE.MathUtils.clamp(-pz / -FINISH_Z, 0, 1),
            activePowers: activeTimers,
            yoyoReady: !yoyoState && yoyoCooldown <= 0,
            raceInfo: {
              rank,
              totalRacers: board.length,
              speedKmh: Math.round(Math.abs(speed) * 2.3),
              nitro: Math.round(nitro),
              nitroActive,
              racers: board.map(({ name, color, isPlayer }) => ({ name, color, isPlayer })),
            },
          });
        }
      }

      renderer.render(scene, camera);
      scheduleNext(tick);
    };

    scheduleNext(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      unsubCmd();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            if (!m) continue;
            const std = m as THREE.MeshStandardMaterial;
            std.map?.dispose();
            m.dispose();
          }
        }
      });
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="fixed inset-0 z-[1]" />;
};
