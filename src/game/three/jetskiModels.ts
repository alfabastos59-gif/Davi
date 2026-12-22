import * as THREE from 'three';
import { TrashKind } from '../../types/game';

export interface RiderRig {
  root: THREE.Group;
  hull: THREE.Group;
  rider: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  shieldMesh: THREE.Mesh;
}

function setSrgb(tex: THREE.CanvasTexture, anisotropy: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function makeCanalBarrierTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#f8fafc';
  for (let x = -128; x < 384; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 64, 128);
    ctx.lineTo(x + 32, 128);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 114, 256, 14);
  return setSrgb(new THREE.CanvasTexture(c), anisotropy, 55, 1);
}

export function makeWaterTileTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0c4a9e');
  grad.addColorStop(0.5, '#0369a1');
  grad.addColorStop(1, '#0b3c82');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle caustic highlights & speed lane streaks
  for (let i = 0; i < 65; i++) {
    const x = (i * 89) % 512;
    const y = (i * 157) % 512;
    const w = 16 + (i % 5) * 10;
    const h = 44 + (i % 4) * 28;
    const g = ctx.createRadialGradient(x, y, 2, x, y, h * 0.6);
    g.addColorStop(0, 'rgba(125, 211, 252, 0.24)');
    g.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, w * 0.5, h * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return setSrgb(new THREE.CanvasTexture(c), anisotropy, 3, 72);
}

export function makeCityBuildingTexture(anisotropy: number, accentHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f1c3f';
  ctx.fillRect(0, 0, 256, 512);

  // Warm & cyan lit skyscraper windows
  for (let row = 18; row < 494; row += 28) {
    for (let col = 16; col < 240; col += 32) {
      const hash = ((row * 31 + col * 17) % 13);
      if (hash < 4) {
        ctx.fillStyle = '#0a1229';
      } else if (hash < 9) {
        ctx.fillStyle = '#fde68a';
      } else {
        ctx.fillStyle = accentHex;
      }
      ctx.fillRect(col, row, 18, 16);
    }
  }
  return setSrgb(new THREE.CanvasTexture(c), anisotropy, 1, 1);
}

export function makeJumbotronTexture(
  anisotropy: number,
  headline: string,
  subline: string,
  badgeHex: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#072459');
  grad.addColorStop(0.55, '#0284c7');
  grad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Glowing diagonal speed rays
  ctx.fillStyle = 'rgba(255,255,255,0.09)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 110 - 60, 0);
    ctx.lineTo(i * 110 + 18, 0);
    ctx.lineTo(i * 110 - 95, 256);
    ctx.lineTo(i * 110 - 165, 256);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = badgeHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.textAlign = 'center';
  ctx.font = 'bold 64px Fredoka, sans-serif';
  ctx.strokeStyle = '#071a38';
  ctx.lineWidth = 12;
  ctx.strokeText(headline, 256, 126);
  ctx.fillStyle = '#fde047';
  ctx.fillText(headline, 256, 126);

  ctx.font = 'bold 30px Fredoka, sans-serif';
  ctx.strokeStyle = '#071a38';
  ctx.lineWidth = 7;
  ctx.strokeText(subline, 256, 190);
  ctx.fillStyle = '#bae6fd';
  ctx.fillText(subline, 256, 190);

  return setSrgb(new THREE.CanvasTexture(c), anisotropy);
}

export function makeFinishBannerTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  const cell = 32;
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#0f172a';
      ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  ctx.fillStyle = 'rgba(220, 38, 38, 0.9)';
  ctx.fillRect(78, 34, 356, 92);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 6;
  ctx.strokeRect(78, 34, 356, 92);
  ctx.font = 'bold 54px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fef08a';
  ctx.fillText('CHEGADA!', 256, 82);
  return setSrgb(new THREE.CanvasTexture(c), anisotropy);
}

/**
 * Equirectangular tropical sunset/golden-hour sky dome matching the animated GIF attachment:
 * Azure zenith → sunlit sky blue → soft golden peach clouds → glowing sunset horizon sun!
 */
export function makeTropicalSkyTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0.0, '#0284c7');
  sky.addColorStop(0.28, '#38bdf8');
  sky.addColorStop(0.45, '#bae6fd');
  sky.addColorStop(0.51, '#fef08a');
  sky.addColorStop(0.56, '#fb923c');
  sky.addColorStop(0.62, '#0ea5e9');
  sky.addColorStop(1.0, '#0369a1');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);

  // Fluffy sunlit clouds floating around horizon
  const drawCloud = (cx: number, cy: number, rx: number, ry: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - rx * 0.55, cy + ry * 0.15, rx * 0.62, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + rx * 0.58, cy + ry * 0.18, rx * 0.58, ry * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  for (let i = 0; i < 14; i++) {
    const cx = 40 + i * 74 + (i % 3) * 18;
    const cy = 155 + (i % 4) * 24;
    drawCloud(cx, cy, 42 + (i % 3) * 12, 16 + (i % 2) * 6, 'rgba(255, 250, 235, 0.85)');
  }

  // Golden-pink sunset clouds framing the sun (straight ahead at UV center)
  drawCloud(460, 224, 68, 18, 'rgba(254, 215, 170, 0.9)');
  drawCloud(565, 232, 76, 16, 'rgba(253, 186, 116, 0.85)');
  drawCloud(365, 236, 54, 14, 'rgba(254, 240, 138, 0.78)');

  // Huge radiant sunset sun perched over the ocean horizon
  const sunX = 512;
  const sunY = 262;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 140);
  glow.addColorStop(0.0, 'rgba(255, 251, 235, 1)');
  glow.addColorStop(0.22, 'rgba(254, 240, 138, 0.92)');
  glow.addColorStop(0.5, 'rgba(251, 146, 60, 0.36)');
  glow.addColorStop(1.0, 'rgba(251, 146, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 140, 0, Math.PI * 2);
  ctx.fill();

  return setSrgb(new THREE.CanvasTexture(c), anisotropy);
}

/**
 * Bright sparkling turquoise ocean texture matching the tropical island jetski art.
 */
export function makeTropicalWaterTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.5, '#0ea5e9');
  grad.addColorStop(1, '#06b6d4');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Sparkling sunlight ripples & white foam crests
  for (let i = 0; i < 110; i++) {
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    const w = 18 + (i % 5) * 12;
    const h = 10 + (i % 3) * 6;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(240, 249, 255, 0.38)' : 'rgba(125, 211, 252, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }
  return setSrgb(new THREE.CanvasTexture(c), anisotropy, 16, 48);
}

/**
 * Textured racing-lane surface with crisp white/aqua edge foam wakes so curves read instantly!
 */
export function makeTropicalLaneTexture(anisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.88)');
  grad.addColorStop(0.04, 'rgba(56, 189, 248, 0.45)');
  grad.addColorStop(0.5, 'rgba(2, 132, 199, 0.18)');
  grad.addColorStop(0.96, 'rgba(56, 189, 248, 0.45)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle dashed center buoy line guide
  ctx.fillStyle = 'rgba(254, 240, 138, 0.38)';
  ctx.fillRect(250, 20, 12, 110);

  // Sparkling water streaks along lane
  for (let i = 0; i < 36; i++) {
    const x = 32 + ((i * 73) % 448);
    const y = (i * 41) % 256;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.28)';
    ctx.fillRect(x, y, 4, 28 + (i % 4) * 12);
  }

  return setSrgb(new THREE.CanvasTexture(c), anisotropy, 1, 24);
}

export function makeSurfBannerTexture(
  anisotropy: number,
  headline: string,
  subline: string,
  accentHex: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 192;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#0284c7');
  grad.addColorStop(0.5, '#0369a1');
  grad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  // Tropical sun stripes
  ctx.fillStyle = 'rgba(254, 240, 138, 0.16)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 105 - 30, 0);
    ctx.lineTo(i * 105 + 22, 0);
    ctx.lineTo(i * 105 - 65, 192);
    ctx.lineTo(i * 105 - 115, 192);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 176);

  ctx.textAlign = 'center';
  ctx.font = 'bold 56px Fredoka, sans-serif';
  ctx.strokeStyle = '#071a38';
  ctx.lineWidth = 10;
  ctx.strokeText(headline, 256, 92);
  ctx.fillStyle = '#fde047';
  ctx.fillText(headline, 256, 92);

  ctx.font = 'bold 28px Fredoka, sans-serif';
  ctx.strokeStyle = '#071a38';
  ctx.lineWidth = 6;
  ctx.strokeText(subline, 256, 148);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(subline, 256, 148);

  return setSrgb(new THREE.CanvasTexture(c), anisotropy);
}

function makeDashSpeedoTexture(anisotropy: number, isHero: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 128, 64);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 120, 56);
  ctx.fillStyle = isHero ? '#7dd3fc' : '#facc15';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(isHero ? '68' : '--', 54, 34);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('KM/H', 98, 38);
  return setSrgb(new THREE.CanvasTexture(c), anisotropy);
}

function makeDaviShirtTexture(anisotropy: number, suitColor: number, isHero: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const hex = '#' + new THREE.Color(suitColor).getHexString();
  ctx.fillStyle = hex;
  ctx.fillRect(0, 0, 256, 256);

  if (isHero) {
    // Blue side panels on Davi's spider-hero shirt
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 128, 44, 128);
    ctx.fillRect(110, 128, 38, 128);
    ctx.fillRect(212, 128, 44, 128);

    // Web lines across chest & back
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.lineWidth = 4;
    for (let y = 38; y < 230; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    for (let x = 28; x < 256; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }

    // Spider emblem centered on back (+Z facing camera) and front (-Z)
    [64, 192].forEach((cx) => {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(cx, 122, 13, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 8, 114);
        ctx.lineTo(cx + s * 26, 98);
        ctx.moveTo(cx + s * 9, 122);
        ctx.lineTo(cx + s * 29, 122);
        ctx.moveTo(cx + s * 8, 130);
        ctx.lineTo(cx + s * 26, 146);
        ctx.stroke();
      }
    });
  } else {
    // Racing stripe jersey for AI rivals
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 108, 256, 26);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 134, 256, 14);
  }
  return setSrgb(new THREE.CanvasTexture(c), anisotropy);
}

/**
 * Builds a sleek composite 3D futuristic-sport Jetski (10+ parts) with a genuinely
 * seated rider (Davi with red/blue Spider shirt, brown hair, blue shorts, red-and-white
 * sneakers in footwells, and hands gripping the handlebars!).
 * Oriented facing -Z (away from camera into the race course).
 */
export function createJetskiWithRider(
  anisotropy: number,
  options: {
    primaryColor: number;
    accentColor: number;
    shirtColor: number;
    isHero: boolean;
  },
): RiderRig {
  const root = new THREE.Group();
  const hull = new THREE.Group();
  root.add(hull);

  // Materials matching the glossy RED, WHITE & DARK-SLATE sport jetski from `Jetski_Vermelho_em_A__o_14a74aab.png`
  const lowerHullMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.42,
    metalness: 0.25,
  });
  const bodyPaintMat = new THREE.MeshPhysicalMaterial({
    color: options.primaryColor,
    roughness: 0.14,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: options.accentColor,
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 0.9,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.45,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85,
    metalness: 0.05,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xf43f5e,
    emissive: 0xef4444,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // 1. Sculpted extruded lower V-hull profile
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-0.72, 0.02);
  hullShape.lineTo(0.72, 0.02);
  hullShape.lineTo(0.86, 0.32);
  hullShape.lineTo(0.56, 0.54);
  hullShape.lineTo(-0.56, 0.54);
  hullShape.lineTo(-0.86, 0.32);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 2.85,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 3,
  });
  hullGeo.center();
  const hullBase = new THREE.Mesh(hullGeo, lowerHullMat);
  hullBase.position.set(0, 0.26, 0);
  hullBase.castShadow = true;
  hullBase.receiveShadow = true;
  hull.add(hullBase);

  // 2. Pointed aerodynamic bow nose cone (-Z front)
  const noseGeo = new THREE.ConeGeometry(0.68, 1.35, 6);
  noseGeo.rotateX(-Math.PI / 2);
  noseGeo.scale(1.12, 0.62, 1);
  const nose = new THREE.Mesh(noseGeo, bodyPaintMat);
  nose.position.set(0, 0.42, -1.78);
  nose.castShadow = true;
  hull.add(nose);

  // 3. Sculpted upper racing deck & cowling
  const deckGeo = new THREE.BoxGeometry(1.36, 0.36, 2.35);
  const deck = new THREE.Mesh(deckGeo, bodyPaintMat);
  deck.position.set(0, 0.62, -0.15);
  deck.castShadow = true;
  hull.add(deck);

  // 4. Front sloped hood / windshield visor
  const hoodGeo = new THREE.BoxGeometry(0.92, 0.32, 1.12);
  const hood = new THREE.Mesh(hoodGeo, accentMat);
  hood.position.set(0, 0.84, -0.78);
  hood.rotation.x = 0.32;
  hood.castShadow = true;
  hull.add(hood);

  // 5. Side sponson rails + neon cyan aero fins (signature futuristic look from reference!)
  for (const side of [-1, 1]) {
    const sponson = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 2.65), darkTrimMat);
    sponson.position.set(side * 0.78, 0.44, 0.06);
    hull.add(sponson);

    const glowStrip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.95), neonMat);
    glowStrip.position.set(side * 0.88, 0.52, -0.15);
    hull.add(glowStrip);

    // Side footwell deck ledge
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 1.45), darkTrimMat);
    step.position.set(side * 0.56, 0.54, 0.28);
    hull.add(step);
  }

  // 6. Contoured saddle & rear backrest bolster
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.24, 1.24), seatMat);
  saddle.position.set(0, 0.86, 0.34);
  saddle.castShadow = true;
  hull.add(saddle);

  const rearCowl = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.78), accentMat);
  rearCowl.position.set(0, 0.94, 0.98);
  rearCowl.rotation.x = -0.22;
  hull.add(rearCowl);

  // 7. Twin rear jet turbine nozzles + glowing red taillights + animated Nitro flames!
  const flameGeo = new THREE.ConeGeometry(0.18, 1.05, 10);
  flameGeo.rotateX(Math.PI / 2);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.9,
  });
  const flameLeft = new THREE.Mesh(flameGeo, flameMat);
  const flameRight = new THREE.Mesh(flameGeo, flameMat);

  [-0.36, 0.36].forEach((tx, idx) => {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 14), darkTrimMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(tx, 0.46, 1.5);
    hull.add(nozzle);

    const core = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), neonMat);
    core.position.set(tx, 0.46, 1.72);
    hull.add(core);

    const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.08), tailLightMat);
    tailLight.position.set(tx, 0.74, 1.44);
    hull.add(tailLight);

    const flame = idx === 0 ? flameLeft : flameRight;
    flame.position.set(tx, 0.46, 2.15);
    hull.add(flame);
  });

  // 8. Steering column, red handlebar pad, digital speedometer & grips (matching both attachments!)
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.46, 10), darkTrimMat);
  stem.position.set(0, 1.04, -0.46);
  stem.rotation.x = 0.25;
  hull.add(stem);

  const dashBox = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.22, 0.16), darkTrimMat);
  dashBox.position.set(0, 1.24, -0.42);
  dashBox.rotation.x = -0.35;
  hull.add(dashBox);

  const dashScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.14),
    new THREE.MeshBasicMaterial({ map: makeDashSpeedoTexture(anisotropy, options.isHero) }),
  );
  dashScreen.position.set(0, 1.245, -0.335);
  dashScreen.rotation.x = -0.35;
  hull.add(dashScreen);

  const padCap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.18), bodyPaintMat);
  padCap.position.set(0, 1.35, -0.44);
  hull.add(padCap);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.94, 10), darkTrimMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.24, -0.36);
  hull.add(bar);

  for (const side of [-1, 1]) {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10), seatMat);
    grip.rotation.z = Math.PI / 2;
    grip.position.set(side * 0.44, 1.24, -0.34);
    hull.add(grip);
  }

  // ── 9. SEATED 3D RIDER (DAVI / RIVAL) ──────────────────────────────────────
  const rider = new THREE.Group();
  rider.position.set(0, 0.92, 0.24);
  hull.add(rider);

  const shortsMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf7c59f, roughness: 0.6 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  const shirtTex = makeDaviShirtTexture(anisotropy, options.shirtColor, options.isHero);
  const shirtMat = new THREE.MeshStandardMaterial({ map: shirtTex, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: options.isHero ? 0x5c3317 : 0x1e293b,
    roughness: 0.68,
  });

  // Hips seated squarely on the saddle
  const hips = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.42), shortsMat);
  hips.position.set(0, 0.08, 0.05);
  hips.castShadow = true;
  rider.add(hips);

  // Seated bent thighs, shins & sneakers tucked into the side footwells!
  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 10), shortsMat);
    thigh.position.set(side * 0.34, 0.02, -0.14);
    thigh.rotation.x = 1.22;
    thigh.rotation.z = -side * 0.32;
    thigh.castShadow = true;
    rider.add(thigh);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.34, 6, 10), skinMat);
    shin.position.set(side * 0.48, -0.22, -0.2);
    shin.rotation.x = -0.25;
    rider.add(shin);

    const sneaker = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.32), shoeMat);
    sneaker.position.set(side * 0.5, -0.37, -0.24);
    rider.add(sneaker);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.05, 0.33), soleMat);
    sole.position.set(side * 0.5, -0.43, -0.24);
    rider.add(sole);
  }

  // Articulated upper torso leaning forward toward handlebars
  const torso = new THREE.Group();
  torso.position.set(0, 0.16, 0.04);
  torso.rotation.x = -0.36; // Forward athletic riding lean!
  rider.add(torso);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.58, 12), shirtMat);
  chest.position.set(0, 0.32, 0);
  chest.scale.set(1.15, 1, 0.82);
  chest.castShadow = true;
  torso.add(chest);

  // Neck & Head with sculpted brown cartoon hair (or helmet look if rival)
  const head = new THREE.Group();
  head.position.set(0, 0.72, -0.04);
  head.rotation.x = 0.26; // Eyes looking ahead down the canal!
  torso.add(head);

  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 14), skinMat);
  headSphere.castShadow = true;
  head.add(headSphere);

  if (options.isHero) {
    // Davi's brown hair crown + rear tousled volume + bangs
    const hairCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.258, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.68),
      hairMat,
    );
    hairCrown.position.set(0, 0.04, 0.02);
    hairCrown.rotation.x = -0.22;
    head.add(hairCrown);

    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), hairMat);
    hairBack.position.set(0, 0.01, 0.09);
    head.add(hairBack);

    // Cute side ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
      ear.position.set(side * 0.23, -0.02, 0);
      head.add(ear);
    }

    // Sporty cyan swim/race goggles perched on hair!
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.026, 8, 20), neonMat);
    strap.rotation.x = Math.PI / 2 - 0.15;
    strap.position.set(0, 0.07, 0.01);
    head.add(strap);
  } else {
    // Sleek racing helmet for rivals
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.265, 14, 12), accentMat);
    head.add(helmet);
  }

  // Left & Right articulated arms reaching forward to grip the handlebars!
  const makeArm = (side: -1 | 1): THREE.Group => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.28, 0.54, 0.02);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.22, 5, 8), shirtMat);
    sleeve.position.set(0, -0.1, -0.14);
    sleeve.rotation.x = 1.05;
    armGroup.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.26, 5, 8), skinMat);
    forearm.position.set(side * 0.08, -0.14, -0.36);
    forearm.rotation.x = 1.38;
    forearm.rotation.z = -side * 0.25;
    armGroup.add(forearm);

    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), skinMat);
    fist.position.set(side * 0.12, -0.12, -0.52);
    armGroup.add(fist);

    torso.add(armGroup);
    return armGroup;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Magic purple shield dome for Purple Popsicle power
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 18, 14),
    new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      transparent: true,
      opacity: 0.24,
      wireframe: true,
    }),
  );
  shieldMesh.position.set(0, 0.9, 0);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  return {
    root,
    hull,
    rider,
    torso,
    head,
    leftArm,
    rightArm,
    flameLeft,
    flameRight,
    shieldMesh,
  };
}

export function createPalmTree3D(): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.35, 3.2, 0.15),
    new THREE.Vector3(0.65, 6.4, 0),
  ]);
  const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.26, 7, false), trunkMat);
  g.add(trunk);

  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.55, 3.2, 5), leafMat);
    frond.position.set(0.65 + Math.cos(ang) * 1.25, 6.2, Math.sin(ang) * 1.25);
    frond.rotation.z = -1.2;
    frond.rotation.y = -ang;
    g.add(frond);
  }
  return g;
}

/**
 * Tropical golden-sand beach island with lush green cliffs & coastal boulders
 * framing the curved jetski course (matching the sunlit cliffs in the GIF attachment!).
 */
export function createIslandCliff3D(scale = 1, hasHut = false): THREE.Group {
  const g = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xfcd34d, roughness: 0.92 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.88 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 });

  // Sandy beach base sitting flush on water
  const base = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 9.2, 1.4, 9), sandMat);
  base.position.y = 0.25;
  base.scale.set(1.2, 1, 1.05);
  g.add(base);

  // Sculpted coastal rock cliff face
  const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(5.4, 0), rockMat);
  cliff.position.set(-1.0, 3.8, 0);
  cliff.scale.set(1.15, 1.35, 1.0);
  g.add(cliff);

  // Lush tropical green hilltop canopy
  const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(4.8, 0), grassMat);
  cap.position.set(-1.0, 8.2, 0);
  cap.scale.set(1.25, 0.55, 1.1);
  g.add(cap);

  // Coastal palms crowning the cliff
  const p1 = createPalmTree3D();
  p1.position.set(1.8, 0.8, 2.2);
  p1.scale.setScalar(0.95);
  g.add(p1);

  const p2 = createPalmTree3D();
  p2.position.set(-2.4, 8.6, -1.2);
  p2.scale.setScalar(0.85);
  p2.rotation.y = 2.1;
  g.add(p2);

  if (hasHut) {
    const house = createBeachHouse3D();
    house.position.set(2.4, 0.9, -2.0);
    house.rotation.y = -0.6;
    g.add(house);
  }

  g.scale.setScalar(scale);
  return g;
}

export function createBeachHouse3D(): THREE.Group {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 2.5, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 }),
  );
  wall.position.y = 1.25;
  g.add(wall);

  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3.2, 1.8, 4),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 }),
  );
  roof.position.y = 3.35;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.4, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 }),
  );
  door.position.set(0, 0.7, 1.62);
  g.add(door);
  return g;
}

/**
 * Cartoon yellow/orange collision burst matching the "Explosão / Impacto" frame!
 */
export function createImpactBurst3D(): THREE.Group {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.DodecahedronGeometry(1.15, 0),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  g.add(core);
  const outer = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.65, 0),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78 }),
  );
  g.add(outer);
  return g;
}

export function createRamp3D(): THREE.Group {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-2.2, 0);
  shape.lineTo(2.2, 0);
  shape.lineTo(2.2, 1.35);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 3.4,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  geo.center();
  // Rotate so low entry faces +Z (towards approaching player) and high launch lip faces -Z
  geo.rotateY(Math.PI / 2);

  const rampMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.2 });
  const body = new THREE.Mesh(geo, rampMat);
  body.position.set(0, 0.65, 0);
  g.add(body);

  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.85,
  });
  [-0.9, 0, 0.9].forEach((rx) => {
    const chevron = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 3.6), stripeMat);
    chevron.position.set(rx, 0.72, 0);
    chevron.rotation.x = 0.295;
    g.add(chevron);
  });
  return g;
}

export function createBuoy3D(colorKind: 'red' | 'green' | 'yellow' | 'blue'): THREE.Group {
  const g = new THREE.Group();
  const hexMap = {
    red: 0xef4444,
    green: 0x22c55e,
    yellow: 0xfacc15,
    blue: 0x38bdf8,
  };
  const col = hexMap[colorKind];

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.82, 0.36, 14),
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }),
  );
  base.position.y = 0.12;
  g.add(base);

  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(0.54, 1.55, 14),
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 }),
  );
  cone.position.y = 0.98;
  g.add(cone);

  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.37, 0.44, 0.24, 14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }),
  );
  stripe.position.y = 0.96;
  g.add(stripe);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 10),
    new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 2.2,
    }),
  );
  beacon.position.y = 1.85;
  g.add(beacon);

  return g;
}

export function createTrash3D(kind: TrashKind): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'bottle') {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.5,
      roughness: 0.22,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.95, 10), mat);
    g.add(body);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xfacc15 }),
    );
    cap.position.y = 0.56;
    g.add(cap);
  } else if (kind === 'cap') {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.44, 0.22, 14),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.5,
      }),
    );
    cap.rotation.x = Math.PI / 4;
    g.add(cap);
  } else {
    const strawMat = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0xdb2777,
      emissiveIntensity: 0.55,
    });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.05, 8), strawMat);
    stem.rotation.z = 0.35;
    g.add(stem);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.42, 8), strawMat);
    tip.position.set(0.08, 0.52, 0);
    tip.rotation.z = -0.85;
    g.add(tip);
  }
  return g;
}

export function createCoin3D(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    metalness: 0.78,
    roughness: 0.22,
  });
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 18), mat);
  disc.rotation.x = Math.PI / 2;
  g.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.06, 8, 18), mat);
  g.add(rim);
  return g;
}

export function createYoyo3D(): THREE.Group {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.42, 0.24, 16),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      metalness: 0.6,
      roughness: 0.2,
    }),
  );
  disc.rotation.z = Math.PI / 2;
  g.add(disc);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.52, 0.06, 8, 18),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  return g;
}

export function createPopsicle3D(superAtk: boolean): THREE.Group {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(
    new THREE.CapsuleGeometry(superAtk ? 0.28 : 0.2, 0.45, 5, 10),
    new THREE.MeshStandardMaterial({
      color: superAtk ? 0xf97316 : 0xec4899,
      emissive: superAtk ? 0xea580c : 0xdb2777,
      emissiveIntensity: 1.2,
    }),
  );
  g.add(bar);
  const stick = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.32, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xfde68a }),
  );
  stick.position.y = -0.35;
  g.add(stick);
  return g;
}
