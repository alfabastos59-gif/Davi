import Phaser from 'phaser';
import { CrabKind } from '../../types/game';
import {
  buildBoatFromArt,
  buildBuoyFromArt,
  buildCrabSheetFromArt,
  buildDaviHangGliderSheetFromArt,
  buildDaviJetskiSheetFromArt,
  buildDaviSheetFromArt,
  buildDaviTurnaroundSheetFromArt,
  buildDaviTurnWalkSheetFromArt,
  buildEvilFishSheetFromArt,
  buildJetskiFromArt,
  buildMermaidSheetFromArt,
  buildMonkeySheetFromArt,
  buildOctopusSheetFromArt,
  buildScooterFromArt,
  buildSubmarineMineFromArt,
  buildVendorSheetFromArt,
} from './sheetExtractor';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return [c, ctx];
}

function registerSheet(
  scene: Phaser.Scene,
  key: string,
  canvas: HTMLCanvasElement,
  frameWidth: number,
  frameHeight: number,
) {
  if (scene.textures.exists(key)) return;
  scene.textures.addSpriteSheet(key, canvas as unknown as HTMLImageElement, {
    frameWidth,
    frameHeight,
  });
}

function registerTexture(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement) {
  if (scene.textures.exists(key)) return;
  scene.textures.addCanvas(key, canvas);
}

function drawDaviFrame(ctx: CanvasRenderingContext2D, ox: number, frame: number) {
  ctx.save();
  ctx.translate(ox + 32, 78);

  // Subtle shadow inside foot origin not needed (grounded on platform)
  let bobY = 0;
  let lLeg = 0;
  let rLeg = 0;
  let lArm = 0;
  let rArm = 0;
  let tilt = 0;
  let expr: 'smile' | 'happy' | 'hurt' | 'dizzy' | 'attack' = 'smile';

  if (frame === 1) {
    bobY = -2;
  } else if (frame >= 2 && frame <= 5) {
    const phase = ((frame - 2) / 4) * Math.PI * 2;
    bobY = -Math.abs(Math.sin(phase)) * 4;
    lLeg = Math.sin(phase) * 0.65;
    rLeg = -Math.sin(phase) * 0.65;
    lArm = -Math.sin(phase) * 0.6;
    rArm = Math.sin(phase) * 0.6;
    tilt = 0.08;
  } else if (frame === 6) {
    // Jump
    bobY = -4;
    lLeg = -0.4;
    rLeg = 0.45;
    lArm = -2.2;
    rArm = -2.4;
    expr = 'happy';
  } else if (frame === 7) {
    // Fall
    lLeg = 0.35;
    rLeg = -0.25;
    lArm = -1.1;
    rArm = -1.2;
  } else if (frame === 8) {
    // Attack (throwing popsicle!)
    tilt = 0.14;
    lLeg = -0.35;
    rLeg = 0.35;
    lArm = 0.5;
    rArm = -1.45;
    expr = 'attack';
  } else if (frame === 9) {
    // Hurt
    tilt = -0.2;
    bobY = -2;
    lArm = -1.4;
    rArm = -1.0;
    expr = 'hurt';
  } else if (frame === 10) {
    // Victory
    bobY = -5;
    lArm = -2.7;
    rArm = -2.7;
    expr = 'happy';
  } else if (frame === 11) {
    // Defeat
    bobY = 6;
    tilt = -0.3;
    lLeg = 0.5;
    rLeg = -0.5;
    expr = 'dizzy';
  }

  ctx.translate(0, bobY);
  ctx.rotate(tilt);

  const outline = '#1E1B18';

  const drawLeg = (x: number, rot: number) => {
    ctx.save();
    ctx.translate(x, -22);
    ctx.rotate(rot);
    // Blue shorts leg
    ctx.fillStyle = '#1D4ED8';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-5.5, 0, 11, 10, 3);
    ctx.fill();
    ctx.stroke();
    // Skin shin
    ctx.fillStyle = '#F7C59F';
    ctx.fillRect(-3.5, 9, 7, 7);
    ctx.strokeRect(-3.5, 9, 7, 7);
    // Red & white sneaker
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.roundRect(-5, 14, 14, 7.5, 3.5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-5, 19, 14, 2.5);
    ctx.restore();
  };

  const drawArm = (x: number, rot: number, holdingPopsicle = false) => {
    ctx.save();
    ctx.translate(x, -38);
    ctx.rotate(rot);
    // Red sleeve
    ctx.fillStyle = '#DC2626';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-4.5, 0, 9, 9, 3);
    ctx.fill();
    ctx.stroke();
    // Skin arm
    ctx.fillStyle = '#F7C59F';
    ctx.beginPath();
    ctx.roundRect(-3.5, 7, 7, 11, 3);
    ctx.fill();
    ctx.stroke();
    if (holdingPopsicle) {
      ctx.fillStyle = '#E6B87D';
      ctx.fillRect(-1.5, 16, 3, 6);
      ctx.fillStyle = '#EC4899';
      ctx.beginPath();
      ctx.roundRect(-5, 20, 10, 12, 5);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  };

  // Back arm & leg
  drawArm(-9, lArm);
  drawLeg(-5, lLeg);
  drawLeg(5, rLeg);

  // Torso (faithful red & blue spider-themed hero shirt from Davi_fa2d2a18.png)
  ctx.fillStyle = '#DC2626';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-12, -41, 24, 21, 5);
  ctx.fill();
  ctx.stroke();

  // Blue lower side stripes
  ctx.fillStyle = '#1D4ED8';
  ctx.fillRect(-11, -30, 4.5, 9);
  ctx.fillRect(6.5, -30, 4.5, 9);

  // Crisp web lines
  ctx.strokeStyle = 'rgba(15,23,42,0.72)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.lineTo(0, -21);
  ctx.moveTo(-11, -32);
  ctx.lineTo(11, -32);
  ctx.moveTo(-9, -39);
  ctx.lineTo(9, -23);
  ctx.moveTo(9, -39);
  ctx.lineTo(-9, -23);
  ctx.stroke();

  // Small black spider emblem on chest
  ctx.fillStyle = '#0F172A';
  ctx.beginPath();
  ctx.ellipse(2, -31, 3.2, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = '#0F172A';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(2 + s * 2, -33);
    ctx.lineTo(2 + s * 5.5, -35);
    ctx.moveTo(2 + s * 2, -31);
    ctx.lineTo(2 + s * 6, -31);
    ctx.moveTo(2 + s * 2, -29);
    ctx.lineTo(2 + s * 5.5, -26.5);
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = '#F7C59F';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -52, 14.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Messy brown cartoon hair
  ctx.fillStyle = '#5C3317';
  ctx.beginPath();
  ctx.arc(-1, -55, 15.5, Math.PI * 0.88, Math.PI * 2.08);
  ctx.lineTo(13, -55);
  ctx.quadraticCurveTo(8, -60, 4, -56);
  ctx.quadraticCurveTo(-2, -62, -6, -55);
  ctx.quadraticCurveTo(-12, -59, -15, -51);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hair tuft
  ctx.beginPath();
  ctx.moveTo(-3, -68);
  ctx.quadraticCurveTo(4, -74, 9, -66);
  ctx.quadraticCurveTo(3, -65, -3, -68);
  ctx.fill();
  ctx.stroke();

  // Eyes & expressions (facing right)
  if (expr === 'dizzy') {
    ctx.strokeStyle = '#1E1B18';
    ctx.lineWidth = 2;
    [2, 9].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(ex - 2.5, -54.5);
      ctx.lineTo(ex + 2.5, -49.5);
      ctx.moveTo(ex + 2.5, -54.5);
      ctx.lineTo(ex - 2.5, -49.5);
      ctx.stroke();
    });
  } else {
    [1.5, 8.8].forEach((ex) => {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(ex, -51.5, 3.1, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2B160A';
      ctx.beginPath();
      ctx.arc(ex + 0.9, -51.5, 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + 1.5, -52.5, 0.7, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Mouth
  ctx.strokeStyle = '#5C2618';
  ctx.lineWidth = 2;
  if (expr === 'happy') {
    ctx.fillStyle = '#DC2626';
    ctx.beginPath();
    ctx.arc(5, -45, 4.2, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'hurt') {
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.ellipse(5, -44.5, 3, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'attack') {
    ctx.beginPath();
    ctx.moveTo(2, -45);
    ctx.lineTo(8.5, -45.5);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(5, -46, 3.6, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  // Front arm
  drawArm(9, rArm, frame === 8);

  ctx.restore();
}

function drawMermaidFrame(ctx: CanvasRenderingContext2D, ox: number, frame: number) {
  ctx.save();
  ctx.translate(ox + 36, 84);
  const bob = frame % 2 === 0 ? 0 : -4;
  const scared = frame === 2 || frame === 3;
  const happy = frame === 4 || frame === 5;
  ctx.translate(0, bob);

  const outline = '#1E1B18';

  // Flowing brown hair behind
  ctx.fillStyle = '#5C3317';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(-4, -56, 18, 22, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Emerald-teal scaly tail curving nicely
  const tailWag = frame % 2 === 0 ? 0 : 4;
  ctx.fillStyle = '#0D9488';
  ctx.beginPath();
  ctx.moveTo(-10, -34);
  ctx.quadraticCurveTo(-14, -14, -4 + tailWag, -8);
  ctx.lineTo(10 + tailWag, -8);
  ctx.quadraticCurveTo(13, -18, 10, -34);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tail fluke (vibrant orange-gold accent)
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.moveTo(2 + tailWag, -10);
  ctx.quadraticCurveTo(-18 + tailWag, -2, -22 + tailWag, -14);
  ctx.quadraticCurveTo(-8 + tailWag, -15, 2 + tailWag, -10);
  ctx.quadraticCurveTo(16 + tailWag, -2, 22 + tailWag, -14);
  ctx.quadraticCurveTo(10 + tailWag, -15, 2 + tailWag, -10);
  ctx.fill();
  ctx.stroke();

  // Skin torso
  ctx.fillStyle = '#FAD2B4';
  ctx.beginPath();
  ctx.roundRect(-9.5, -50, 19, 17, 6);
  ctx.fill();
  ctx.stroke();

  // Purple shell top (per RTF prompt section 4.2!)
  ctx.fillStyle = '#9333EA';
  ctx.beginPath();
  ctx.ellipse(-4.5, -43, 5.5, 4.5, -0.2, 0, Math.PI * 2);
  ctx.ellipse(4.5, -43, 5.5, 4.5, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Arms
  ctx.strokeStyle = outline;
  ctx.fillStyle = '#FAD2B4';
  const armAngle = happy ? -2.4 : scared ? -1.7 : -0.45;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 10, -47);
    ctx.rotate(s * armAngle);
    ctx.beginPath();
    ctx.roundRect(-3, 0, 6, 15, 3);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Head
  ctx.fillStyle = '#FAD2B4';
  ctx.beginPath();
  ctx.arc(0, -61, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair bangs + side braid
  ctx.fillStyle = '#5C3317';
  ctx.beginPath();
  ctx.arc(0, -64, 14.2, Math.PI * 0.9, Math.PI * 2.1);
  ctx.quadraticCurveTo(6, -65, 0, -62);
  ctx.quadraticCurveTo(-8, -66, -14, -60);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Eyes
  [-5, 5].forEach((ex) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(ex, -60, 3.2, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3B2213';
    ctx.beginPath();
    ctx.arc(ex, -60, 1.9, 0, Math.PI * 2);
    ctx.fill();
  });

  // Mouth
  ctx.strokeStyle = '#9D174D';
  ctx.lineWidth = 2;
  if (scared) {
    ctx.fillStyle = '#9D174D';
    ctx.beginPath();
    ctx.ellipse(0, -53, 2.8, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (happy) {
    ctx.fillStyle = '#EC4899';
    ctx.beginPath();
    ctx.arc(0, -54, 4.6, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(0, -54.5, 3.5, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // Little crown sparkle
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.moveTo(-6, -75);
  ctx.lineTo(0, -82);
  ctx.lineTo(6, -75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawQueenFrame(ctx: CanvasRenderingContext2D, ox: number, frame: number) {
  ctx.save();
  ctx.translate(ox + 56, 120);
  const floatY = frame === 1 ? -6 : frame === 2 ? -3 : 0;
  ctx.translate(0, floatY);

  const outline = '#0F172A';

  // Flowing dark purple queen hair cape
  ctx.fillStyle = '#581C87';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-26, -86);
  ctx.quadraticCurveTo(-44, -46, -34, -14);
  ctx.lineTo(34, -14);
  ctx.quadraticCurveTo(44, -46, 26, -86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dark royal sea-gown
  ctx.fillStyle = '#1E1B4B';
  ctx.beginPath();
  ctx.moveTo(-18, -68);
  ctx.lineTo(-32, -6);
  ctx.quadraticCurveTo(0, 2, 32, -6);
  ctx.lineTo(18, -68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Magenta crab-crest chest armor
  ctx.fillStyle = '#A21CAF';
  ctx.beginPath();
  ctx.moveTo(-16, -64);
  ctx.lineTo(0, -44);
  ctx.lineTo(16, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Magic trident staff on right
  ctx.save();
  ctx.translate(28, -42);
  ctx.rotate(frame === 1 ? -0.35 : 0.08);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(0, 32);
  ctx.lineTo(0, -48);
  ctx.stroke();
  ctx.fillStyle = frame === 1 ? '#F0ABFC' : '#C084FC';
  ctx.beginPath();
  ctx.arc(0, -52, frame === 1 ? 12 : 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Head
  ctx.fillStyle = '#E9D5FF';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(0, -84, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Purple queen crown hair
  ctx.fillStyle = '#7E22CE';
  ctx.beginPath();
  ctx.arc(0, -88, 19.5, Math.PI * 0.9, Math.PI * 2.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Spiky golden-coral queen crown
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.moveTo(-15, -98);
  ctx.lineTo(-10, -114);
  ctx.lineTo(-3, -104);
  ctx.lineTo(0, -118);
  ctx.lineTo(3, -104);
  ctx.lineTo(10, -114);
  ctx.lineTo(15, -98);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing angry eyes
  if (frame === 3) {
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 3;
    [-7, 7].forEach((ex) => {
      ctx.beginPath();
      ctx.moveTo(ex - 4, -88);
      ctx.lineTo(ex + 4, -80);
      ctx.moveTo(ex + 4, -88);
      ctx.lineTo(ex - 4, -80);
      ctx.stroke();
    });
  } else {
    [-7, 7].forEach((ex) => {
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.ellipse(ex, -83, 4.2, 3.2, ex < 0 ? 0.25 : -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  // Barrier ring visual on frame 2
  if (frame === 2) {
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -56, 48, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

function drawCrabFrame(ctx: CanvasRenderingContext2D, ox: number, kind: CrabKind, frame: number) {
  ctx.save();
  ctx.translate(ox + 34, 48);

  const palette: Record<CrabKind, { shell: string; claw: string; belly: string; eye: string; spikes: boolean; crown: boolean }> = {
    red: { shell: '#EF4444', claw: '#F97316', belly: '#FDE68A', eye: '#FFFFFF', spikes: false, crown: false },
    blue: { shell: '#7E22CE', claw: '#2563EB', belly: '#FDE68A', eye: '#22D3EE', spikes: true, crown: false },
    giant: { shell: '#B91C1C', claw: '#EA580C', belly: '#FED7AA', eye: '#FEF08A', spikes: true, crown: false },
    legendary: { shell: '#F59E0B', claw: '#FACC15', belly: '#FEF9C3', eye: '#38BDF8', spikes: true, crown: true },
    boss: { shell: '#4C1D95', claw: '#DB2777', belly: '#FBCFE8', eye: '#22D3EE', spikes: true, crown: true },
  };
  const pal = palette[kind];
  const outline = '#1E1B18';
  const step = frame === 1 ? 3 : frame === 0 ? -2 : 0;
  const attack = frame === 2;
  const dead = frame === 3;

  if (dead) {
    ctx.scale(1.1, 0.65);
  }

  // 6 scuttling legs
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4.2;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const lx = s * (14 + i * 5);
      const lift = (i + frame) % 2 === 0 ? -2.5 : 2;
      ctx.beginPath();
      ctx.moveTo(s * 11, -12);
      ctx.lineTo(lx, -10 + lift);
      ctx.lineTo(lx + s * 5, -1 + lift * 0.5);
      ctx.stroke();
    }
  }

  // Claws
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.translate(s * 20, attack ? -30 : -20 + step * 0.4);
    ctx.rotate(s * (attack ? -0.4 : 0.15));
    ctx.fillStyle = pal.claw;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, attack ? 10 : 8, 0.35, Math.PI * 2 - 0.35);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Main domed shell
  ctx.fillStyle = pal.shell;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(0, -18, 20, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream belly smile
  ctx.fillStyle = pal.belly;
  ctx.beginPath();
  ctx.ellipse(0, -11, 13, 6, 0, 0, Math.PI);
  ctx.fill();

  // Spikes for blue/giant/legendary/boss crabs
  if (pal.spikes) {
    ctx.fillStyle = pal.claw;
    [-11, 0, 11].forEach((sx) => {
      ctx.beginPath();
      ctx.moveTo(sx - 4, -30);
      ctx.lineTo(sx, -39);
      ctx.lineTo(sx + 4, -30);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  }

  if (pal.crown) {
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(-9, -32);
    ctx.lineTo(-5, -42);
    ctx.lineTo(0, -35);
    ctx.lineTo(5, -42);
    ctx.lineTo(9, -32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Angry eyes
  [-8, 8].forEach((ex) => {
    if (dead) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ex - 3, -24);
      ctx.lineTo(ex + 3, -18);
      ctx.moveTo(ex + 3, -24);
      ctx.lineTo(ex - 3, -18);
      ctx.stroke();
    } else {
      ctx.fillStyle = pal.eye;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, -22, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(ex, -22, 2.3, 0, Math.PI * 2);
      ctx.fill();
      // Angry brow
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(ex - 5, ex < 0 ? -28 : -25);
      ctx.lineTo(ex + 5, ex < 0 ? -25 : -28);
      ctx.stroke();
    }
  });

  ctx.restore();
}

function safeExtract<T>(label: string, fn: () => T | null): T | null {
  try {
    return fn();
  } catch (err) {
    console.warn(`[spriteFactory] Falha ao extrair ${label}, usando fallback:`, err);
    return null;
  }
}

export function generateAllGameSprites(scene: Phaser.Scene) {
  // ── 0. CORE PROCEDURAL OBSTACLES, PLATFORMS, COLLECTIBLES & FX FIRST ──────────
  // Always registered BEFORE any external sheet pixel extraction so obstacles/platforms
  // never appear as __MISSING even if a sheet fails or hasn't finished loading yet.

  // Recycling collectibles (Bottle +10, Cap +15, Straw +20) & Gold Coin
  const [botC, botCtx] = makeCanvas(32, 42);
  botCtx.fillStyle = '#38BDF8';
  botCtx.strokeStyle = '#0C4A6E';
  botCtx.lineWidth = 2.5;
  botCtx.beginPath();
  botCtx.roundRect(8, 12, 16, 26, 5);
  botCtx.fill();
  botCtx.stroke();
  botCtx.fillStyle = '#E0F2FE';
  botCtx.fillRect(10, 20, 12, 7);
  botCtx.fillStyle = '#0284C7';
  botCtx.beginPath();
  botCtx.roundRect(11, 5, 10, 7, 2);
  botCtx.fill();
  botCtx.stroke();
  botCtx.fillStyle = '#FFFFFF';
  botCtx.fillRect(11, 14, 3, 18);
  registerTexture(scene, 'trash_bottle', botC);

  const [capC, capCtx] = makeCanvas(30, 30);
  capCtx.fillStyle = '#FACC15';
  capCtx.strokeStyle = '#854D0E';
  capCtx.lineWidth = 2.5;
  capCtx.beginPath();
  capCtx.arc(15, 15, 11, 0, Math.PI * 2);
  capCtx.fill();
  capCtx.stroke();
  capCtx.fillStyle = '#EF4444';
  capCtx.beginPath();
  capCtx.arc(15, 15, 6.5, 0, Math.PI * 2);
  capCtx.fill();
  capCtx.fillStyle = '#FFFFFF';
  capCtx.beginPath();
  capCtx.arc(12, 12, 2, 0, Math.PI * 2);
  capCtx.fill();
  registerTexture(scene, 'trash_cap', capC);

  const [strC, strCtx] = makeCanvas(34, 40);
  strCtx.strokeStyle = '#831843';
  strCtx.lineWidth = 9;
  strCtx.beginPath();
  strCtx.moveTo(12, 35);
  strCtx.lineTo(12, 13);
  strCtx.lineTo(26, 7);
  strCtx.stroke();
  strCtx.strokeStyle = '#F472B6';
  strCtx.lineWidth = 5;
  strCtx.stroke();
  strCtx.strokeStyle = '#FFFFFF';
  strCtx.setLineDash([4, 4]);
  strCtx.lineWidth = 4;
  strCtx.stroke();
  registerTexture(scene, 'trash_straw', strC);

  const [coinC, coinCtx] = makeCanvas(30, 30);
  coinCtx.fillStyle = '#FACC15';
  coinCtx.strokeStyle = '#92400E';
  coinCtx.lineWidth = 2.5;
  coinCtx.beginPath();
  coinCtx.arc(15, 15, 11.5, 0, Math.PI * 2);
  coinCtx.fill();
  coinCtx.stroke();
  coinCtx.fillStyle = '#FEF08A';
  coinCtx.beginPath();
  coinCtx.arc(15, 15, 7, 0, Math.PI * 2);
  coinCtx.fill();
  coinCtx.fillStyle = '#B45309';
  coinCtx.font = 'bold 12px Fredoka, sans-serif';
  coinCtx.textAlign = 'center';
  coinCtx.textBaseline = 'middle';
  coinCtx.fillText('$', 15, 15.5);
  registerTexture(scene, 'coin', coinC);

  // Platforms (Beach, Reef, Cave, Castle, Moving, and Wooden Pier/Stage 6)
  const makeRockyPlat = (
    key: string,
    topHighlight: string,
    topMid: string,
    bodyTop: string,
    bodyBot: string,
    rockLight: string,
    rockDark: string,
    outlineCol: string,
  ) => {
    const W = 256;
    const H = 96;
    const [tC, tCtx] = makeCanvas(W, H);

    const bg = tCtx.createLinearGradient(0, 18, 0, H);
    bg.addColorStop(0, bodyTop);
    bg.addColorStop(1, bodyBot);
    tCtx.fillStyle = bg;
    tCtx.beginPath();
    tCtx.roundRect(2, 6, W - 4, H - 8, 12);
    tCtx.fill();

    const stones = [
      { x: 26, y: 50, rx: 22, ry: 18, col: rockLight },
      { x: 74, y: 60, rx: 26, ry: 22, col: rockDark },
      { x: 128, y: 48, rx: 28, ry: 20, col: rockLight },
      { x: 184, y: 58, rx: 27, ry: 22, col: rockDark },
      { x: 230, y: 48, rx: 20, ry: 18, col: rockLight },
      { x: 52, y: 80, rx: 18, ry: 12, col: rockLight },
      { x: 158, y: 80, rx: 20, ry: 12, col: rockLight },
    ];
    stones.forEach((st) => {
      tCtx.fillStyle = st.col;
      tCtx.strokeStyle = outlineCol;
      tCtx.lineWidth = 2.4;
      tCtx.beginPath();
      tCtx.ellipse(st.x, st.y, st.rx, st.ry, 0, 0, Math.PI * 2);
      tCtx.fill();
      tCtx.stroke();
      tCtx.fillStyle = 'rgba(255,255,255,0.16)';
      tCtx.beginPath();
      tCtx.ellipse(st.x - st.rx * 0.2, st.y - st.ry * 0.35, st.rx * 0.45, st.ry * 0.22, -0.2, 0, Math.PI * 2);
      tCtx.fill();
    });

    tCtx.fillStyle = topMid;
    tCtx.strokeStyle = outlineCol;
    tCtx.lineWidth = 3.2;
    tCtx.beginPath();
    tCtx.moveTo(4, 12);
    tCtx.quadraticCurveTo(4, 3, 14, 3);
    tCtx.lineTo(W - 14, 3);
    tCtx.quadraticCurveTo(W - 4, 3, W - 4, 12);
    tCtx.lineTo(W - 4, 26);
    for (let x = W - 4; x >= 4; x -= 24) {
      const dip = x % 48 === 0 ? 34 : 29;
      tCtx.quadraticCurveTo(x - 12, dip, Math.max(4, x - 24), 24);
    }
    tCtx.closePath();
    tCtx.fill();
    tCtx.stroke();

    tCtx.fillStyle = topHighlight;
    tCtx.beginPath();
    tCtx.roundRect(7, 5, W - 14, 12, [7, 7, 4, 4]);
    tCtx.fill();

    tCtx.strokeStyle = outlineCol;
    tCtx.lineWidth = 3.5;
    tCtx.beginPath();
    tCtx.roundRect(2, 3, W - 4, H - 5, 12);
    tCtx.stroke();

    registerTexture(scene, key, tC);
  };

  makeRockyPlat('plat_beach', '#E2F54B', '#58C423', '#B0744C', '#7D4D30', '#9A6949', '#8A837C', '#2E1608');
  makeRockyPlat('plat_reef', '#FEF08A', '#14B8A6', '#0E7490', '#164E63', '#22A2B8', '#0C596E', '#082F49');
  makeRockyPlat('plat_cave', '#67E8F9', '#6366F1', '#3730A3', '#1E1B4B', '#4F46E5', '#282466', '#0F172A');
  makeRockyPlat('plat_castle', '#F9A8D4', '#A855F7', '#581C87', '#2E1065', '#6B21A8', '#3B0764', '#1E0836');
  makeRockyPlat('plat_moving', '#FDE047', '#EAB308', '#B45309', '#78350F', '#D97706', '#92400E', '#3B1C08');

  // Wooden pier / treehouse plank texture (used in Stage 6 CoconutScene)
  {
    const W = 220;
    const H = 38;
    const [wC, wCtx] = makeCanvas(W, H);
    const wg = wCtx.createLinearGradient(0, 2, 0, H - 2);
    wg.addColorStop(0, '#F59E0B');
    wg.addColorStop(0.28, '#D97706');
    wg.addColorStop(1, '#78350F');
    wCtx.fillStyle = wg;
    wCtx.strokeStyle = '#3B1C08';
    wCtx.lineWidth = 3.4;
    wCtx.beginPath();
    wCtx.roundRect(2, 2, W - 4, H - 4, 8);
    wCtx.fill();
    wCtx.stroke();

    // Sunlit wooden top rim
    wCtx.fillStyle = '#FDE68A';
    wCtx.beginPath();
    wCtx.roundRect(7, 4.5, W - 14, 6, 4);
    wCtx.fill();

    // Plank dividers & wood grain lines
    wCtx.strokeStyle = 'rgba(59,28,8,0.55)';
    wCtx.lineWidth = 2;
    [56, 110, 164].forEach((px) => {
      wCtx.beginPath();
      wCtx.moveTo(px, 4);
      wCtx.lineTo(px, H - 4);
      wCtx.stroke();
    });
    wCtx.strokeStyle = 'rgba(120,53,15,0.45)';
    wCtx.lineWidth = 1.6;
    [16, 26].forEach((gy) => {
      wCtx.beginPath();
      wCtx.moveTo(10, gy);
      wCtx.lineTo(W - 10, gy);
      wCtx.stroke();
    });

    // Iron bolts
    wCtx.fillStyle = '#475569';
    wCtx.strokeStyle = '#0F172A';
    wCtx.lineWidth = 1.4;
    [14, 46, 66, 100, 120, 154, 174, 206].forEach((bx) => {
      wCtx.beginPath();
      wCtx.arc(bx, 19, 2.5, 0, Math.PI * 2);
      wCtx.fill();
      wCtx.stroke();
    });
    registerTexture(scene, 'plat_wood', wC);
  }

  // ── 1. CHARACTER & SHEET EXTRACTIONS (ISOLATED WITH SAFE FALLBACKS) ─────────
  // Davi 12-frame HD illustrated spritesheet (from Davi2_2224cd57.jpg, fallback to procedural)
  let daviBuilt = false;
  if (scene.textures.exists('davi2_raw')) {
    const extracted = safeExtract('davi_sheet', () => {
      const src = scene.textures.get('davi2_raw').getSourceImage() as HTMLImageElement;
      return buildDaviSheetFromArt(src);
    });
    if (extracted) {
      registerSheet(scene, 'davi_sheet', extracted, 128, 160);
      daviBuilt = true;
    }
  }
  if (!daviBuilt) {
    const [daviC, daviCtx] = makeCanvas(64 * 12, 80);
    for (let f = 0; f < 12; f++) drawDaviFrame(daviCtx, f * 64, f);
    registerSheet(scene, 'davi_sheet', daviC, 64, 80);
  }

  // 1A-bis. Davi 4-frame 360° turnaround strip (Front, 3/4 Front-Right, Side-Right, Back)
  if (scene.textures.exists('davi2_raw') && !scene.textures.exists('davi_turn_sheet')) {
    const turnSheet = safeExtract('davi_turn_sheet', () => {
      const src = scene.textures.get('davi2_raw').getSourceImage() as HTMLImageElement;
      return buildDaviTurnaroundSheetFromArt(src);
    });
    if (turnSheet) {
      registerSheet(scene, 'davi_turn_sheet', turnSheet, 128, 160);
      if (!scene.textures.exists('davi_turn_walk_sheet')) {
        const turnWalkSheet = safeExtract('davi_turn_walk_sheet', () =>
          buildDaviTurnWalkSheetFromArt(turnSheet),
        );
        if (turnWalkSheet) {
          registerSheet(scene, 'davi_turn_walk_sheet', turnWalkSheet, 128, 160);
        }
      }
    }
  }

  // 1B. Davi Scuba Diver 12-frame HD spritesheet (with procedural scuba fallback)
  let diverBuilt = false;
  if (scene.textures.exists('davi_diver_raw')) {
    const diverSheet = safeExtract('davi_diver_sheet', () => {
      const dSrc = scene.textures.get('davi_diver_raw').getSourceImage() as HTMLImageElement;
      return buildDaviSheetFromArt(dSrc, 0.992);
    });
    if (diverSheet) {
      registerSheet(scene, 'davi_diver_sheet', diverSheet, 128, 160);
      diverBuilt = true;
    }
  }
  if (!diverBuilt) {
    const [ddC, ddCtx] = makeCanvas(64 * 12, 80);
    for (let f = 0; f < 12; f++) {
      drawDaviFrame(ddCtx, f * 64, f);
      // Overlay quick scuba wetsuit & yellow tank cues for fallback
      ddCtx.save();
      ddCtx.translate(f * 64 + 32, 78);
      ddCtx.fillStyle = '#FACC15';
      ddCtx.strokeStyle = '#071A38';
      ddCtx.lineWidth = 2;
      ddCtx.fillRect(-15, -42, 7, 18);
      ddCtx.strokeRect(-15, -42, 7, 18);
      ddCtx.fillStyle = '#0284C7';
      ddCtx.fillRect(-9, -42, 18, 18);
      ddCtx.restore();
    }
    registerSheet(scene, 'davi_diver_sheet', ddC, 64, 80);
  }

  // 1C. Angry Underwater Fish enemies
  const fishSrc = scene.textures.exists('evil_fish_raw')
    ? (scene.textures.get('evil_fish_raw').getSourceImage() as HTMLImageElement)
    : null;
  const fishVariants: Array<{ key: string; filter?: string; color: string }> = [
    { key: 'evil_fish_orange', filter: undefined, color: '#F97316' },
    { key: 'evil_fish_purple', filter: 'hue-rotate(255deg) saturate(1.25)', color: '#A855F7' },
    { key: 'evil_fish_green', filter: 'hue-rotate(92deg) saturate(1.28) brightness(1.04)', color: '#22C55E' },
  ];
  fishVariants.forEach((fv) => {
    const extracted = fishSrc ? safeExtract(fv.key, () => buildEvilFishSheetFromArt(fishSrc, fv.filter)) : null;
    if (extracted) {
      registerSheet(scene, fv.key, extracted, 128, 96);
    } else {
      const [fC, fCtx] = makeCanvas(64 * 4, 48);
      for (let f = 0; f < 4; f++) {
        fCtx.save();
        fCtx.translate(f * 64 + 34, 24);
        fCtx.fillStyle = fv.color;
        fCtx.strokeStyle = '#071A38';
        fCtx.lineWidth = 3;
        fCtx.beginPath();
        fCtx.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2);
        fCtx.fill();
        fCtx.stroke();
        fCtx.beginPath();
        fCtx.moveTo(-18, 0);
        fCtx.lineTo(-30, f % 2 === 0 ? -11 : -7);
        fCtx.lineTo(-30, f % 2 === 0 ? 11 : 7);
        fCtx.closePath();
        fCtx.fill();
        fCtx.stroke();
        fCtx.fillStyle = '#FFFFFF';
        fCtx.beginPath();
        fCtx.arc(9, -3, 5, 0, Math.PI * 2);
        fCtx.fill();
        fCtx.fillStyle = '#071A38';
        fCtx.beginPath();
        fCtx.arc(10.5, -3, 2.5, 0, Math.PI * 2);
        fCtx.fill();
        fCtx.restore();
      }
      registerSheet(scene, fv.key, fC, 64, 48);
    }
  });

  // 2. Mermaid 6-frame HD illustrated sheet
  let mermaidBuilt = false;
  if (scene.textures.exists('mermaid_raw')) {
    const extracted = safeExtract('mermaid_sheet', () => {
      const mSrc = scene.textures.get('mermaid_raw').getSourceImage() as HTMLImageElement;
      return buildMermaidSheetFromArt(mSrc);
    });
    if (extracted) {
      registerSheet(scene, 'mermaid_sheet', extracted, 144, 180);
      mermaidBuilt = true;
    }
  }
  if (!mermaidBuilt) {
    const [merC, merCtx] = makeCanvas(72 * 6, 90);
    for (let f = 0; f < 6; f++) drawMermaidFrame(merCtx, f * 72, f);
    registerSheet(scene, 'mermaid_sheet', merC, 72, 90);
  }

  // 3. Stage 4 Boss — Polvo Octopus Tobias
  let bossBuilt = false;
  if (scene.textures.exists('octopus_raw')) {
    const extracted = safeExtract('queen_sheet', () => {
      const oSrc = scene.textures.get('octopus_raw').getSourceImage() as HTMLImageElement;
      return buildOctopusSheetFromArt(oSrc);
    });
    if (extracted) {
      registerSheet(scene, 'queen_sheet', extracted, 200, 180);
      bossBuilt = true;
    }
  }
  if (!bossBuilt) {
    const [qC, qCtx] = makeCanvas(112 * 4, 128);
    for (let f = 0; f < 4; f++) drawQueenFrame(qCtx, f * 112, f);
    registerSheet(scene, 'queen_sheet', qC, 112, 128);
  }

  // 4. All 5 Crab enemy types
  const crabSrc = scene.textures.exists('crab_red_raw')
    ? (scene.textures.get('crab_red_raw').getSourceImage() as HTMLImageElement)
    : null;
  (['red', 'blue', 'giant', 'legendary', 'boss'] as CrabKind[]).forEach((kind) => {
    const extracted = crabSrc ? safeExtract(`crab_${kind}`, () => buildCrabSheetFromArt(crabSrc, kind)) : null;
    if (extracted) {
      registerSheet(scene, `crab_${kind}`, extracted, 136, 108);
    } else {
      const [cC, cCtx] = makeCanvas(68 * 4, 54);
      for (let f = 0; f < 4; f++) drawCrabFrame(cCtx, f * 68, kind, f);
      registerSheet(scene, `crab_${kind}`, cC, 68, 54);
    }
  });

  // 5. Ice Cream Vendor NPC + Colorful Cart
  let vendorBuilt = false;
  if (scene.textures.exists('vendor_raw')) {
    const extracted = safeExtract('vendor_sheet', () => {
      const vSrc = scene.textures.get('vendor_raw').getSourceImage() as HTMLImageElement;
      return buildVendorSheetFromArt(vSrc);
    });
    if (extracted) {
      registerSheet(scene, 'vendor_sheet', extracted, 192, 200);
      vendorBuilt = true;
    }
  }
  if (!vendorBuilt) {
    const [vC, vCtx] = makeCanvas(128 * 2, 96);
    for (let f = 0; f < 2; f++) {
    vCtx.save();
    vCtx.translate(f * 128, 0);
    const wave = f === 0 ? -0.15 : 0.25;

    // Blue cart
    vCtx.fillStyle = '#0284C7';
    vCtx.strokeStyle = '#0B1D36';
    vCtx.lineWidth = 3;
    vCtx.beginPath();
    vCtx.roundRect(12, 46, 56, 36, 8);
    vCtx.fill();
    vCtx.stroke();
    // White cart lid
    vCtx.fillStyle = '#F8FAFC';
    vCtx.beginPath();
    vCtx.roundRect(9, 40, 62, 10, 5);
    vCtx.fill();
    vCtx.stroke();
    // Colorful popsicles peeking out
    ['#EF4444', '#FACC15', '#22C55E', '#A855F7'].forEach((col, i) => {
      vCtx.fillStyle = col;
      vCtx.beginPath();
      vCtx.roundRect(16 + i * 12, 26, 9, 16, 4.5);
      vCtx.fill();
      vCtx.stroke();
    });
    // Wheels
    vCtx.fillStyle = '#1E293B';
    vCtx.beginPath();
    vCtx.arc(28, 84, 10, 0, Math.PI * 2);
    vCtx.arc(54, 84, 8, 0, Math.PI * 2);
    vCtx.fill();
    vCtx.stroke();

    // Cheerful vendor boy
    vCtx.fillStyle = '#FFFFFF';
    vCtx.beginPath();
    vCtx.roundRect(76, 48, 28, 28, 6);
    vCtx.fill();
    vCtx.stroke();
    vCtx.fillStyle = '#1D4ED8';
    vCtx.fillRect(80, 52, 20, 22);
    // Legs
    vCtx.fillStyle = '#C68642';
    vCtx.fillRect(80, 76, 8, 16);
    vCtx.fillRect(92, 76, 8, 16);
    // Head
    vCtx.fillStyle = '#C68642';
    vCtx.beginPath();
    vCtx.arc(90, 34, 14, 0, Math.PI * 2);
    vCtx.fill();
    vCtx.stroke();
    // Eyes & smile
    vCtx.fillStyle = '#1E1B18';
    vCtx.beginPath();
    vCtx.arc(85, 34, 2.2, 0, Math.PI * 2);
    vCtx.arc(94, 34, 2.2, 0, Math.PI * 2);
    vCtx.fill();
    vCtx.beginPath();
    vCtx.arc(89.5, 38, 4, 0, Math.PI);
    vCtx.stroke();
    // Yellow straw hat with blue ribbon
    vCtx.fillStyle = '#FDE047';
    vCtx.beginPath();
    vCtx.ellipse(90, 22, 22, 6, 0, 0, Math.PI * 2);
    vCtx.fill();
    vCtx.stroke();
    vCtx.beginPath();
    vCtx.roundRect(77, 10, 26, 12, 6);
    vCtx.fill();
    vCtx.stroke();
    vCtx.fillStyle = '#1D4ED8';
    vCtx.fillRect(77, 18, 26, 4);

    // Waving hand holding rainbow popsicle
    vCtx.save();
    vCtx.translate(105, 52);
    vCtx.rotate(wave);
    vCtx.fillStyle = '#C68642';
    vCtx.beginPath();
    vCtx.roundRect(-3, -18, 6, 18, 3);
    vCtx.fill();
    vCtx.stroke();
    vCtx.fillStyle = '#EC4899';
    vCtx.beginPath();
    vCtx.roundRect(-6, -34, 12, 16, 6);
    vCtx.fill();
    vCtx.stroke();
    vCtx.fillStyle = '#FACC15';
    vCtx.fillRect(-5, -28, 10, 4);
    vCtx.fillStyle = '#22C55E';
    vCtx.fillRect(-5, -24, 10, 4);
    vCtx.restore();

    vCtx.restore();
  }
    registerSheet(scene, 'vendor_sheet', vC, 128, 96);
  }

  // 6. Collectibles & platforms already registered above in step 0

  // 7. Popsicle Projectiles
  const makePopProj = (key: string, bands: string[], glow: boolean) => {
    const [pC, pCtx] = makeCanvas(36, 22);
    if (glow) {
      pCtx.fillStyle = 'rgba(249,115,22,0.35)';
      pCtx.beginPath();
      pCtx.ellipse(20, 11, 16, 10, 0, 0, Math.PI * 2);
      pCtx.fill();
    }
    pCtx.fillStyle = '#E6B87D';
    pCtx.fillRect(2, 9, 10, 4);
    pCtx.strokeStyle = '#0F172A';
    pCtx.lineWidth = 2;
    pCtx.beginPath();
    pCtx.roundRect(10, 4, 22, 14, 7);
    pCtx.save();
    pCtx.clip();
    const bw = 22 / bands.length;
    bands.forEach((b, i) => {
      pCtx.fillStyle = b;
      pCtx.fillRect(10 + i * bw, 4, bw + 1, 14);
    });
    pCtx.restore();
    pCtx.stroke();
    registerTexture(scene, key, pC);
  };
  makePopProj('proj_popsicle', ['#0EA5E9', '#22C55E', '#FACC15', '#EC4899'], false);
  makePopProj('proj_orange', ['#EA580C', '#F97316', '#FACC15'], true);

  // Boss projectiles
  const [orbC, orbCtx] = makeCanvas(30, 30);
  const og = orbCtx.createRadialGradient(15, 15, 2, 15, 15, 14);
  og.addColorStop(0, '#FFFFFF');
  og.addColorStop(0.45, '#E879F9');
  og.addColorStop(1, '#6B21A8');
  orbCtx.fillStyle = og;
  orbCtx.beginPath();
  orbCtx.arc(15, 15, 13, 0, Math.PI * 2);
  orbCtx.fill();
  registerTexture(scene, 'boss_orb', orbC);

  const [wavC, wavCtx] = makeCanvas(28, 76);
  const wg = wavCtx.createLinearGradient(0, 0, 28, 0);
  wg.addColorStop(0, 'rgba(168,85,247,0.15)');
  wg.addColorStop(0.5, '#C084FC');
  wg.addColorStop(1, '#F0ABFC');
  wavCtx.fillStyle = wg;
  wavCtx.beginPath();
  wavCtx.ellipse(14, 38, 12, 35, 0, 0, Math.PI * 2);
  wavCtx.fill();
  registerTexture(scene, 'boss_wave', wavC);

  // Hazard spike
  const [spC, spCtx] = makeCanvas(36, 26);
  spCtx.fillStyle = '#94A3B8';
  spCtx.strokeStyle = '#1E293B';
  spCtx.lineWidth = 2.2;
  [0, 12, 24].forEach((sx) => {
    spCtx.beginPath();
    spCtx.moveTo(sx, 25);
    spCtx.lineTo(sx + 6, 3);
    spCtx.lineTo(sx + 12, 25);
    spCtx.closePath();
    spCtx.fill();
    spCtx.stroke();
  });
  registerTexture(scene, 'spike', spC);

  // Checkpoint flags
  const makeFlag = (key: string, color: string) => {
    const [fC, fCtx] = makeCanvas(38, 72);
    fCtx.fillStyle = '#7C4A1D';
    fCtx.fillRect(6, 8, 6, 64);
    fCtx.fillStyle = color;
    fCtx.strokeStyle = '#1E1B18';
    fCtx.lineWidth = 2.4;
    fCtx.beginPath();
    fCtx.moveTo(12, 10);
    fCtx.lineTo(35, 20);
    fCtx.lineTo(12, 32);
    fCtx.closePath();
    fCtx.fill();
    fCtx.stroke();
    registerTexture(scene, key, fC);
  };
  makeFlag('checkpoint_off', '#CBD5E1');
  makeFlag('checkpoint_on', '#10B981');

  // Portal door
  const [ptC, ptCtx] = makeCanvas(76, 112);
  ptCtx.fillStyle = '#1E293B';
  ptCtx.strokeStyle = '#FACC15';
  ptCtx.lineWidth = 5;
  ptCtx.beginPath();
  ptCtx.roundRect(6, 6, 64, 102, [34, 34, 6, 6]);
  ptCtx.fill();
  ptCtx.stroke();
  const pg = ptCtx.createRadialGradient(38, 56, 4, 38, 56, 34);
  pg.addColorStop(0, '#FFFFFF');
  pg.addColorStop(0.5, '#38BDF8');
  pg.addColorStop(1, '#0369A1');
  ptCtx.fillStyle = pg;
  ptCtx.beginPath();
  ptCtx.roundRect(14, 14, 48, 90, [26, 26, 4, 4]);
  ptCtx.fill();
  registerTexture(scene, 'portal_tex', ptC);

  // Mermaid prison cage bars
  const [cgC, cgCtx] = makeCanvas(98, 122);
  cgCtx.strokeStyle = '#334155';
  cgCtx.lineWidth = 6;
  cgCtx.strokeRect(4, 12, 90, 106);
  for (let x = 20; x < 90; x += 18) {
    cgCtx.beginPath();
    cgCtx.moveTo(x, 12);
    cgCtx.lineTo(x, 118);
    cgCtx.stroke();
  }
  cgCtx.fillStyle = '#FACC15';
  cgCtx.fillRect(42, 58, 14, 16);
  registerTexture(scene, 'cage_tex', cgC);

  // Recycling wooden sign (rustic plank matching reference art!)
  const [sgC, sgCtx] = makeCanvas(84, 108);
  // Sturdy wooden post with grain
  sgCtx.fillStyle = '#8A5121';
  sgCtx.strokeStyle = '#3B1C08';
  sgCtx.lineWidth = 3;
  sgCtx.fillRect(34, 54, 16, 52);
  sgCtx.strokeRect(34, 54, 16, 52);
  sgCtx.strokeStyle = '#5E3412';
  sgCtx.lineWidth = 1.6;
  sgCtx.beginPath();
  sgCtx.moveTo(40, 56);
  sgCtx.lineTo(40, 104);
  sgCtx.moveTo(45, 62);
  sgCtx.lineTo(45, 102);
  sgCtx.stroke();

  // Notched rustic wooden board
  const sgGrad = sgCtx.createLinearGradient(0, 8, 0, 62);
  sgGrad.addColorStop(0, '#E0A153');
  sgGrad.addColorStop(0.5, '#C47C33');
  sgGrad.addColorStop(1, '#9E5C21');
  sgCtx.fillStyle = sgGrad;
  sgCtx.strokeStyle = '#3B1C08';
  sgCtx.lineWidth = 3.4;
  sgCtx.beginPath();
  sgCtx.roundRect(6, 8, 72, 54, 8);
  sgCtx.fill();
  sgCtx.stroke();
  // Plank seam lines & wood nails
  sgCtx.strokeStyle = 'rgba(59,28,8,0.45)';
  sgCtx.lineWidth = 1.6;
  sgCtx.beginPath();
  sgCtx.moveTo(8, 26);
  sgCtx.lineTo(76, 26);
  sgCtx.moveTo(8, 44);
  sgCtx.lineTo(76, 44);
  sgCtx.stroke();
  sgCtx.fillStyle = '#5E3412';
  [[13, 15], [71, 15], [13, 55], [71, 55]].forEach(([nx, ny]) => {
    sgCtx.beginPath();
    sgCtx.arc(nx, ny, 2.2, 0, Math.PI * 2);
    sgCtx.fill();
  });
  // Bright green recycling triangle with bold dark outline
  sgCtx.fillStyle = '#84CC16';
  sgCtx.strokeStyle = '#14532D';
  sgCtx.lineWidth = 2.6;
  const drawRecycleArrow = (cx: number, cy: number, ang: number) => {
    sgCtx.save();
    sgCtx.translate(cx, cy);
    sgCtx.rotate(ang);
    sgCtx.beginPath();
    sgCtx.roundRect(-9, -3.5, 13, 7, 2);
    sgCtx.fill();
    sgCtx.stroke();
    sgCtx.beginPath();
    sgCtx.moveTo(3, -6.5);
    sgCtx.lineTo(11, 0);
    sgCtx.lineTo(3, 6.5);
    sgCtx.closePath();
    sgCtx.fill();
    sgCtx.stroke();
    sgCtx.restore();
  };
  drawRecycleArrow(42, 22, 0.55);
  drawRecycleArrow(50, 41, 2.62);
  drawRecycleArrow(34, 41, -1.55);
  registerTexture(scene, 'sign_recycle', sgC);

  // Decorative tropical red hibiscus flower (reference art detail!)
  const [hibC, hibCtx] = makeCanvas(44, 44);
  hibCtx.save();
  hibCtx.translate(22, 22);
  for (let i = 0; i < 5; i++) {
    hibCtx.save();
    hibCtx.rotate((Math.PI * 2 * i) / 5);
    const pg2 = hibCtx.createRadialGradient(0, -8, 1, 0, -10, 12);
    pg2.addColorStop(0, '#FB7185');
    pg2.addColorStop(0.6, '#EF4444');
    pg2.addColorStop(1, '#B91C1C');
    hibCtx.fillStyle = pg2;
    hibCtx.strokeStyle = '#450A0A';
    hibCtx.lineWidth = 2;
    hibCtx.beginPath();
    hibCtx.ellipse(0, -10, 7.5, 9.5, 0, 0, Math.PI * 2);
    hibCtx.fill();
    hibCtx.stroke();
    hibCtx.restore();
  }
  hibCtx.fillStyle = '#FDE047';
  hibCtx.strokeStyle = '#713F12';
  hibCtx.lineWidth = 1.6;
  hibCtx.beginPath();
  hibCtx.arc(0, 0, 4.5, 0, Math.PI * 2);
  hibCtx.fill();
  hibCtx.stroke();
  hibCtx.restore();
  registerTexture(scene, 'prop_hibiscus', hibC);

  // Decorative cartoon grass tuft / bush
  const [bshC, bshCtx] = makeCanvas(48, 30);
  bshCtx.fillStyle = '#22C55E';
  bshCtx.strokeStyle = '#14532D';
  bshCtx.lineWidth = 2.4;
  bshCtx.beginPath();
  bshCtx.moveTo(4, 28);
  bshCtx.quadraticCurveTo(8, 10, 16, 18);
  bshCtx.quadraticCurveTo(22, 2, 28, 16);
  bshCtx.quadraticCurveTo(36, 6, 44, 28);
  bshCtx.closePath();
  bshCtx.fill();
  bshCtx.stroke();
  bshCtx.fillStyle = '#A3E635';
  bshCtx.beginPath();
  bshCtx.ellipse(23, 18, 6, 3, -0.2, 0, Math.PI * 2);
  bshCtx.fill();
  registerTexture(scene, 'prop_bush', bshC);

  // Soft white/gold radial sunburst glow behind special pickups (like the reference popsicle!)
  const [sunC, sunCtx] = makeCanvas(96, 96);
  const sg = sunCtx.createRadialGradient(48, 48, 4, 48, 48, 46);
  sg.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  sg.addColorStop(0.35, 'rgba(254, 240, 138, 0.52)');
  sg.addColorStop(1, 'rgba(254, 240, 138, 0)');
  sunCtx.fillStyle = sg;
  sunCtx.beginPath();
  sunCtx.arc(48, 48, 46, 0, Math.PI * 2);
  sunCtx.fill();
  sunCtx.save();
  sunCtx.translate(48, 48);
  sunCtx.fillStyle = 'rgba(255,255,255,0.42)';
  for (let i = 0; i < 12; i++) {
    sunCtx.rotate(Math.PI / 6);
    sunCtx.beginPath();
    sunCtx.moveTo(-2.2, 8);
    sunCtx.lineTo(0, 44);
    sunCtx.lineTo(2.2, 8);
    sunCtx.closePath();
    sunCtx.fill();
  }
  sunCtx.restore();
  registerTexture(scene, 'prop_sunburst', sunC);

  // Particles
  const [dotC, dotCtx] = makeCanvas(16, 16);
  dotCtx.fillStyle = '#FFFFFF';
  dotCtx.beginPath();
  dotCtx.arc(8, 8, 6.5, 0, Math.PI * 2);
  dotCtx.fill();
  registerTexture(scene, 'particle_dot', dotC);

  const [bubC, bubCtx] = makeCanvas(20, 20);
  bubCtx.strokeStyle = 'rgba(224,242,254,0.92)';
  bubCtx.fillStyle = 'rgba(125,211,252,0.32)';
  bubCtx.lineWidth = 2;
  bubCtx.beginPath();
  bubCtx.arc(10, 10, 8, 0, Math.PI * 2);
  bubCtx.fill();
  bubCtx.stroke();
  bubCtx.fillStyle = 'rgba(255,255,255,0.75)';
  bubCtx.beginPath();
  bubCtx.arc(7, 7, 2, 0, Math.PI * 2);
  bubCtx.fill();
  registerTexture(scene, 'particle_bubble', bubC);
  registerTexture(scene, 'bubble_tex', bubC);

  // Floating Submarine Mine & Explosion (from Minas_Submarinas_em_A__o_a3d6a9e1.png)
  const mineSrc = scene.textures.exists('submarine_mine_raw')
    ? (scene.textures.get('submarine_mine_raw').getSourceImage() as HTMLImageElement)
    : null;
  const mineArt =
    (mineSrc ? safeExtract('submarine_mine', () => buildSubmarineMineFromArt(mineSrc)) : null) || {
      mine: null,
      explode: null,
    };

  if (mineArt.mine) {
    registerTexture(scene, 'mine_tex', mineArt.mine);
  } else {
    const [mC, mCtx] = makeCanvas(128, 128);
    mCtx.translate(64, 64);
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8;
      mCtx.save();
      mCtx.rotate(a);
      mCtx.fillStyle = '#B45309';
      mCtx.strokeStyle = '#0B1D36';
      mCtx.lineWidth = 4;
      mCtx.beginPath();
      mCtx.roundRect(-7, -54, 14, 22, 4);
      mCtx.fill();
      mCtx.stroke();
      mCtx.restore();
    }
    const mg = mCtx.createRadialGradient(-12, -14, 6, 0, 0, 40);
    mg.addColorStop(0, '#86EFAC');
    mg.addColorStop(0.45, '#4D7C5D');
    mg.addColorStop(1, '#1E3A3A');
    mCtx.fillStyle = mg;
    mCtx.strokeStyle = '#0B1D36';
    mCtx.lineWidth = 4.5;
    mCtx.beginPath();
    mCtx.arc(0, 0, 38, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.stroke();
    mCtx.beginPath();
    mCtx.moveTo(-36, 0);
    mCtx.lineTo(36, 0);
    mCtx.stroke();
    registerTexture(scene, 'mine_tex', mC);
  }

  if (mineArt.explode) {
    registerTexture(scene, 'mine_explode_tex', mineArt.explode);
  } else {
    const [eC, eCtx] = makeCanvas(160, 160);
    eCtx.translate(80, 80);
    eCtx.fillStyle = '#F97316';
    eCtx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 72 : 34;
      const a = (Math.PI * 2 * i) / 16;
      if (i === 0) eCtx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else eCtx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    eCtx.closePath();
    eCtx.fill();
    eCtx.fillStyle = '#FEF08A';
    eCtx.beginPath();
    eCtx.arc(0, 0, 36, 0, Math.PI * 2);
    eCtx.fill();
    registerTexture(scene, 'mine_explode_tex', eC);
  }

  // Stage 6: Red & Green Monkeys (from Macacos_Vermelho_e_Verde_em_A__o_ac04040a.png)
  const monkeySrc = scene.textures.exists('monkeys_raw')
    ? (scene.textures.get('monkeys_raw').getSourceImage() as HTMLImageElement)
    : null;
  (['red', 'green'] as const).forEach((variant) => {
    const key = variant === 'red' ? 'monkey_red' : 'monkey_green';
    const sheet = monkeySrc ? safeExtract(key, () => buildMonkeySheetFromArt(monkeySrc, variant)) : null;
    if (sheet) {
      registerSheet(scene, key, sheet, 128, 128);
    } else {
      const [mkC, mkCtx] = makeCanvas(64 * 6, 64);
      const fur = variant === 'red' ? '#DC2626' : '#16A34A';
      for (let f = 0; f < 6; f++) {
        mkCtx.save();
        mkCtx.translate(f * 64 + 32, 36);
        mkCtx.fillStyle = fur;
        mkCtx.strokeStyle = '#0B1D36';
        mkCtx.lineWidth = 3;
        mkCtx.beginPath();
        mkCtx.arc(0, 6, 16, 0, Math.PI * 2);
        mkCtx.fill();
        mkCtx.stroke();
        mkCtx.beginPath();
        mkCtx.arc(0, -12, 13, 0, Math.PI * 2);
        mkCtx.fill();
        mkCtx.stroke();
        mkCtx.fillStyle = '#FDE68A';
        mkCtx.beginPath();
        mkCtx.arc(3, -10, 7, 0, Math.PI * 2);
        mkCtx.fill();
        mkCtx.restore();
      }
      registerSheet(scene, key, mkC, 64, 64);
    }
  });

  // Stage 6 Prize: Red Jetski (from Jetski_Vermelho_em_A__o_14a74aab.png)
  const jetskiSrc = scene.textures.exists('jetski_raw')
    ? (scene.textures.get('jetski_raw').getSourceImage() as HTMLImageElement)
    : null;
  const jetskiArt = jetskiSrc ? safeExtract('jetski_tex', () => buildJetskiFromArt(jetskiSrc)) : null;
  if (jetskiArt) {
    registerTexture(scene, 'jetski_tex', jetskiArt);
  } else {
    const [jC, jCtx] = makeCanvas(220, 140);
    jCtx.fillStyle = '#DC2626';
    jCtx.strokeStyle = '#0B1D36';
    jCtx.lineWidth = 4;
    jCtx.beginPath();
    jCtx.roundRect(24, 58, 172, 46, 20);
    jCtx.fill();
    jCtx.stroke();
    jCtx.fillStyle = '#FFFFFF';
    jCtx.beginPath();
    jCtx.roundRect(110, 44, 68, 30, 12);
    jCtx.fill();
    jCtx.stroke();
    jCtx.fillStyle = '#1E293B';
    jCtx.beginPath();
    jCtx.roundRect(44, 48, 66, 22, 10);
    jCtx.fill();
    jCtx.stroke();
    registerTexture(scene, 'jetski_tex', jC);
  }

  // Stage 7 Rider: Davi Seated on the Red Jetski (3 frames: seated, jump/victory cheer, turbo lean)
  if (!scene.textures.exists('davi_jetski_sheet')) {
    const daviSrc = scene.textures.exists('davi2_raw')
      ? (scene.textures.get('davi2_raw').getSourceImage() as HTMLImageElement)
      : null;
    const jetskiRiderArt = daviSrc
      ? safeExtract('davi_jetski_sheet', () => buildDaviJetskiSheetFromArt(daviSrc))
      : null;
    if (jetskiRiderArt) {
      registerSheet(scene, 'davi_jetski_sheet', jetskiRiderArt, 144, 136);
    } else {
      const [jrC, jrCtx] = makeCanvas(144 * 3, 136);
      for (let f = 0; f < 3; f++) {
        const ox = f * 144;
        jrCtx.save();
        jrCtx.lineJoin = 'round';
        jrCtx.lineCap = 'round';
        // Seated shorts & bent leg
        jrCtx.fillStyle = '#1D4ED8';
        jrCtx.strokeStyle = '#1E1B18';
        jrCtx.lineWidth = 3;
        jrCtx.beginPath();
        jrCtx.roundRect(ox + 44, 86, 48, 16, 7);
        jrCtx.fill();
        jrCtx.stroke();
        jrCtx.fillStyle = '#F7C59F';
        jrCtx.fillRect(ox + 80, 98, 10, 22);
        jrCtx.fillStyle = '#DC2626';
        jrCtx.beginPath();
        jrCtx.roundRect(ox + 76, 116, 22, 11, 5);
        jrCtx.fill();
        jrCtx.stroke();
        // Leaned torso + head
        jrCtx.translate(ox + 60, 88);
        jrCtx.rotate(f === 2 ? 0.24 : 0.14);
        jrCtx.fillStyle = '#DC2626';
        jrCtx.beginPath();
        jrCtx.roundRect(-14, -34, 28, 34, 6);
        jrCtx.fill();
        jrCtx.stroke();
        jrCtx.fillStyle = '#F7C59F';
        jrCtx.beginPath();
        jrCtx.arc(2, -50, 18, 0, Math.PI * 2);
        jrCtx.fill();
        jrCtx.stroke();
        jrCtx.fillStyle = '#5C3317';
        jrCtx.beginPath();
        jrCtx.arc(0, -54, 19, Math.PI * 0.85, Math.PI * 2.1);
        jrCtx.fill();
        jrCtx.stroke();
        jrCtx.restore();
        if (f !== 1) {
          jrCtx.strokeStyle = '#1E1B18';
          jrCtx.lineWidth = 10;
          jrCtx.beginPath();
          jrCtx.moveTo(ox + 68, 66);
          jrCtx.lineTo(ox + 114, 64);
          jrCtx.stroke();
          jrCtx.strokeStyle = '#DC2626';
          jrCtx.lineWidth = 6;
          jrCtx.beginPath();
          jrCtx.moveTo(ox + 68, 66);
          jrCtx.lineTo(ox + 92, 65);
          jrCtx.stroke();
        }
      }
      registerSheet(scene, 'davi_jetski_sheet', jrC, 144, 136);
    }

    // Stage 9: Davi flying horizontally suspended beneath the orange/blue/white Asa Delta
    const gliderArt = daviSrc
      ? safeExtract('davi_glider_sheet', () => buildDaviHangGliderSheetFromArt(daviSrc))
      : null;
    if (gliderArt) {
      registerSheet(scene, 'davi_glider_sheet', gliderArt, 224, 160);
    } else {
      const [glC, glCtx] = makeCanvas(224 * 3, 160);
      for (let f = 0; f < 3; f++) {
        const ox = f * 224;
        glCtx.save();
        glCtx.translate(ox + 112, 86);
        glCtx.rotate(f === 1 ? -0.09 : f === 2 ? 0.14 : 0);
        glCtx.strokeStyle = '#1E293B';
        glCtx.lineWidth = 3;
        glCtx.fillStyle = '#F97316';
        glCtx.beginPath();
        glCtx.moveTo(-94, -20);
        glCtx.lineTo(22, -64);
        glCtx.lineTo(94, -26);
        glCtx.lineTo(14, -38);
        glCtx.closePath();
        glCtx.fill();
        glCtx.stroke();
        glCtx.fillStyle = '#1D4ED8';
        glCtx.beginPath();
        glCtx.roundRect(-42, 0, 48, 18, 6);
        glCtx.fill();
        glCtx.stroke();
        glCtx.fillStyle = '#DC2626';
        glCtx.beginPath();
        glCtx.roundRect(-12, -10, 32, 22, 6);
        glCtx.fill();
        glCtx.stroke();
        glCtx.fillStyle = '#F7C59F';
        glCtx.beginPath();
        glCtx.arc(24, -10, 14, 0, Math.PI * 2);
        glCtx.fill();
        glCtx.stroke();
        glCtx.restore();
      }
      registerSheet(scene, 'davi_glider_sheet', glC, 224, 160);
    }
  }

  // Swirling cyan-white thermal wind ring for Hang Glider Stage 9
  if (!scene.textures.exists('wind_ring_tex')) {
    const [wrC, wrCtx] = makeCanvas(96, 96);
    wrCtx.strokeStyle = 'rgba(255,255,255,0.9)';
    wrCtx.lineWidth = 6;
    wrCtx.beginPath();
    wrCtx.ellipse(48, 48, 28, 38, 0, 0, Math.PI * 1.75);
    wrCtx.stroke();
    wrCtx.strokeStyle = 'rgba(56,189,248,0.85)';
    wrCtx.lineWidth = 4;
    wrCtx.beginPath();
    wrCtx.ellipse(48, 48, 20, 29, 0, Math.PI * 0.35, Math.PI * 2.1);
    wrCtx.stroke();
    registerTexture(scene, 'wind_ring_tex', wrC);
  }

  // Stage 2 Pickup: Scooter Aquático (from Scooter_Subaqu_tico_em_A__o_7e7a9ee6.png)
  const scooterSrc = scene.textures.exists('scooter_raw')
    ? (scene.textures.get('scooter_raw').getSourceImage() as HTMLImageElement)
    : null;
  const scooterArt = scooterSrc ? safeExtract('scooter_tex', () => buildScooterFromArt(scooterSrc)) : null;
  if (scooterArt) {
    registerTexture(scene, 'scooter_tex', scooterArt);
  } else {
    const [scC, scCtx] = makeCanvas(160, 104);
    scCtx.strokeStyle = '#0B1D36';
    scCtx.lineWidth = 4;
    scCtx.fillStyle = '#334155';
    scCtx.beginPath();
    scCtx.roundRect(42, 42, 92, 34, 15);
    scCtx.fill();
    scCtx.stroke();
    scCtx.fillStyle = '#1E293B';
    scCtx.beginPath();
    scCtx.roundRect(90, 36, 52, 46, 12);
    scCtx.fill();
    scCtx.stroke();
    scCtx.fillStyle = '#38BDF8';
    scCtx.beginPath();
    scCtx.arc(122, 59, 10, 0, Math.PI * 2);
    scCtx.fill();
    scCtx.fillStyle = '#475569';
    scCtx.beginPath();
    scCtx.roundRect(14, 18, 44, 12, 6);
    scCtx.fill();
    scCtx.stroke();
    registerTexture(scene, 'scooter_tex', scC);
  }

  // Stage 6: Tall Illustrated Tropical Palm Tree (Coqueiro)
  const [palmC, palmCtx] = makeCanvas(240, 420);
  palmCtx.save();
  // Gently curved golden-brown segmented trunk
  palmCtx.fillStyle = '#B45309';
  palmCtx.strokeStyle = '#3B1D0A';
  palmCtx.lineWidth = 4;
  palmCtx.beginPath();
  palmCtx.moveTo(96, 416);
  palmCtx.quadraticCurveTo(106, 270, 110, 118);
  palmCtx.lineTo(136, 118);
  palmCtx.quadraticCurveTo(134, 270, 144, 416);
  palmCtx.closePath();
  palmCtx.fill();
  palmCtx.stroke();
  // Warm trunk highlight + horizontal bark rings
  palmCtx.fillStyle = '#D97706';
  palmCtx.beginPath();
  palmCtx.moveTo(104, 414);
  palmCtx.quadraticCurveTo(112, 270, 116, 122);
  palmCtx.lineTo(126, 122);
  palmCtx.quadraticCurveTo(122, 270, 120, 414);
  palmCtx.closePath();
  palmCtx.fill();
  palmCtx.strokeStyle = '#78350F';
  palmCtx.lineWidth = 2.6;
  for (let ry = 148; ry < 402; ry += 26) {
    const t = (ry - 118) / 298;
    const hw = 13 + t * 10;
    const cx = 123 - Math.sin(t * Math.PI) * 3;
    palmCtx.beginPath();
    palmCtx.moveTo(cx - hw, ry);
    palmCtx.quadraticCurveTo(cx, ry + 6, cx + hw, ry);
    palmCtx.stroke();
  }
  // Lush arching green palm fronds
  const fronds: Array<{ ang: number; len: number; droop: number; light: boolean }> = [
    { ang: -2.85, len: 108, droop: 42, light: false },
    { ang: -2.35, len: 104, droop: 24, light: true },
    { ang: -1.85, len: 88, droop: -6, light: true },
    { ang: -1.25, len: 88, droop: -6, light: true },
    { ang: -0.75, len: 104, droop: 24, light: true },
    { ang: -0.25, len: 108, droop: 42, light: false },
    { ang: 0.18, len: 92, droop: 52, light: false },
    { ang: 2.96, len: 92, droop: 52, light: false },
  ];
  fronds.forEach((fr) => {
    const ox = 122;
    const oy = 114;
    const ex = ox + Math.cos(fr.ang) * fr.len;
    const ey = oy + Math.sin(fr.ang) * fr.len + fr.droop;
    const mx = (ox + ex) / 2;
    const my = (oy + ey) / 2 - 22;
    palmCtx.fillStyle = fr.light ? '#22C55E' : '#15803D';
    palmCtx.strokeStyle = '#052E16';
    palmCtx.lineWidth = 3.5;
    palmCtx.beginPath();
    palmCtx.moveTo(ox, oy);
    palmCtx.quadraticCurveTo(mx, my - 18, ex, ey);
    palmCtx.quadraticCurveTo(mx, my + 20, ox, oy);
    palmCtx.closePath();
    palmCtx.fill();
    palmCtx.stroke();
    // Center sunlit leaf vein
    palmCtx.strokeStyle = fr.light ? '#A3E635' : '#4ADE80';
    palmCtx.lineWidth = 2;
    palmCtx.beginPath();
    palmCtx.moveTo(ox, oy);
    palmCtx.quadraticCurveTo(mx, my, ex, ey);
    palmCtx.stroke();
  });
  // Cluster of 3 cartoon coconuts under crown
  [
    { x: 109, y: 126, r: 12 },
    { x: 135, y: 126, r: 12 },
    { x: 122, y: 134, r: 13 },
  ].forEach((cc) => {
    palmCtx.fillStyle = '#7C2D12';
    palmCtx.strokeStyle = '#291007';
    palmCtx.lineWidth = 3;
    palmCtx.beginPath();
    palmCtx.arc(cc.x, cc.y, cc.r, 0, Math.PI * 2);
    palmCtx.fill();
    palmCtx.stroke();
    palmCtx.fillStyle = '#B45309';
    palmCtx.beginPath();
    palmCtx.arc(cc.x - 3, cc.y - 3, cc.r * 0.35, 0, Math.PI * 2);
    palmCtx.fill();
  });
  palmCtx.restore();
  registerTexture(scene, 'palm_tree_tex', palmC);

  // Stage 6: Spinning Thrown Coconut Projectile
  const [ccC, ccCtx] = makeCanvas(52, 52);
  const cg = ccCtx.createRadialGradient(20, 18, 4, 26, 26, 21);
  cg.addColorStop(0, '#B45309');
  cg.addColorStop(0.55, '#78350F');
  cg.addColorStop(1, '#451A03');
  ccCtx.fillStyle = cg;
  ccCtx.strokeStyle = '#1C0A00';
  ccCtx.lineWidth = 3.5;
  ccCtx.beginPath();
  ccCtx.arc(26, 26, 20, 0, Math.PI * 2);
  ccCtx.fill();
  ccCtx.stroke();
  // 3 classic coconut eyes
  ccCtx.fillStyle = '#1C0A00';
  [
    [20, 21],
    [28, 20],
    [24, 27],
  ].forEach(([ex, ey]) => {
    ccCtx.beginPath();
    ccCtx.arc(ex, ey, 2.7, 0, Math.PI * 2);
    ccCtx.fill();
  });
  // Glossy rim highlight so it pops against the sky
  ccCtx.fillStyle = 'rgba(254, 243, 199, 0.55)';
  ccCtx.beginPath();
  ccCtx.ellipse(18, 15, 5, 2.6, -0.55, 0, Math.PI * 2);
  ccCtx.fill();
  registerTexture(scene, 'coconut_tex', ccC);

  // Stage 7: 4 Navigation Buoys (from Boias_de_Navega__o_em_A__o_0864d4a6.png)
  const buoySrc = scene.textures.exists('buoys_raw')
    ? (scene.textures.get('buoys_raw').getSourceImage() as HTMLImageElement)
    : null;
  const buoyDefs: Array<{ color: 'red' | 'green' | 'yellow' | 'blue'; hex: string }> = [
    { color: 'red', hex: '#EF4444' },
    { color: 'green', hex: '#22C55E' },
    { color: 'yellow', hex: '#FACC15' },
    { color: 'blue', hex: '#2563EB' },
  ];
  buoyDefs.forEach((bd) => {
    const key = `buoy_${bd.color}`;
    const art = buoySrc ? safeExtract(key, () => buildBuoyFromArt(buoySrc, bd.color)) : null;
    if (art) {
      registerTexture(scene, key, art);
    } else {
      const [bC, bCtx] = makeCanvas(112, 140);
      bCtx.fillStyle = bd.hex;
      bCtx.strokeStyle = '#071A38';
      bCtx.lineWidth = 4;
      bCtx.beginPath();
      bCtx.ellipse(56, 118, 40, 14, 0, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.stroke();
      bCtx.beginPath();
      bCtx.moveTo(28, 116);
      bCtx.lineTo(44, 46);
      bCtx.lineTo(68, 46);
      bCtx.lineTo(84, 116);
      bCtx.closePath();
      bCtx.fill();
      bCtx.stroke();
      bCtx.fillStyle = '#FFFFFF';
      bCtx.fillRect(38, 76, 36, 12);
      bCtx.fillStyle = '#FEF08A';
      bCtx.beginPath();
      bCtx.arc(56, 30, 12, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.stroke();
      registerTexture(scene, key, bC);
    }
  });

  // Stage 7: 6 Scenic Cartoon Boats (from Galeria_Colorida_de_Barcos_Cartoon_4cd8e9d8.png)
  const boatSrc = scene.textures.exists('boats_raw')
    ? (scene.textures.get('boats_raw').getSourceImage() as HTMLImageElement)
    : null;
  (['sail', 'fish', 'patrol', 'pirate', 'cargo', 'speed'] as const).forEach((bk) => {
    const art = boatSrc ? safeExtract(`boat_${bk}`, () => buildBoatFromArt(boatSrc, bk)) : null;
    if (art) {
      registerTexture(scene, `boat_${bk}`, art);
    }
  });

  // Stage 7: Floating Stunt Jump Ramp (wooden + yellow/amber chevron stripes!)
  const [rC, rCtx] = makeCanvas(184, 96);
  // Subtle foam cushion along bottom waterline
  rCtx.fillStyle = 'rgba(224, 242, 254, 0.85)';
  rCtx.beginPath();
  rCtx.ellipse(94, 88, 86, 8, 0, 0, Math.PI * 2);
  rCtx.fill();
  // Main ramp wedge body
  const rg = rCtx.createLinearGradient(12, 86, 174, 16);
  rg.addColorStop(0, '#D97706');
  rg.addColorStop(0.5, '#F59E0B');
  rg.addColorStop(1, '#FDE047');
  rCtx.fillStyle = rg;
  rCtx.strokeStyle = '#1E1B4B';
  rCtx.lineWidth = 4.5;
  rCtx.beginPath();
  rCtx.moveTo(10, 84);
  rCtx.lineTo(172, 16);
  rCtx.lineTo(172, 84);
  rCtx.closePath();
  rCtx.fill();
  rCtx.stroke();
  // Wooden support struts on side
  rCtx.fillStyle = '#92400E';
  rCtx.beginPath();
  rCtx.moveTo(46, 84);
  rCtx.lineTo(172, 30);
  rCtx.lineTo(172, 84);
  rCtx.closePath();
  rCtx.fill();
  rCtx.stroke();
  // Bold red/yellow hazard diagonal accent & white boost arrows along top slope
  rCtx.strokeStyle = '#EF4444';
  rCtx.lineWidth = 8;
  rCtx.beginPath();
  rCtx.moveTo(18, 80);
  rCtx.lineTo(166, 18);
  rCtx.stroke();
  rCtx.strokeStyle = '#FEF08A';
  rCtx.lineWidth = 4;
  rCtx.setLineDash([14, 12]);
  rCtx.beginPath();
  rCtx.moveTo(22, 78);
  rCtx.lineTo(166, 18);
  rCtx.stroke();
  rCtx.setLineDash([]);
  // Floating barrel buoys underneath for realism
  [66, 114, 158].forEach((bx) => {
    rCtx.fillStyle = '#0284C7';
    rCtx.strokeStyle = '#071A38';
    rCtx.lineWidth = 3;
    rCtx.beginPath();
    rCtx.arc(bx, 82, 10, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.stroke();
  });
  registerTexture(scene, 'ramp_tex', rC);

  // Platform textures already registered safely in step 0 above!

  // Super Ioiô special weapon disc (96x96 glossy blue + white ring + laurel wreath + golden star)
  const [yyC, yyCtx] = makeCanvas(96, 96);
  const ycx = 48;
  const ycy = 48;
  // Subtle outer cyan glow
  const yGlow = yyCtx.createRadialGradient(ycx, ycy, 26, ycx, ycy, 47);
  yGlow.addColorStop(0, 'rgba(56,189,248,0.45)');
  yGlow.addColorStop(1, 'rgba(56,189,248,0)');
  yyCtx.fillStyle = yGlow;
  yyCtx.beginPath();
  yyCtx.arc(ycx, ycy, 47, 0, Math.PI * 2);
  yyCtx.fill();

  // Outer blue rim with cartoon dark outline
  const outerGrad = yyCtx.createLinearGradient(12, 10, 84, 86);
  outerGrad.addColorStop(0, '#38BDF8');
  outerGrad.addColorStop(0.45, '#0284C7');
  outerGrad.addColorStop(1, '#1D4ED8');
  yyCtx.fillStyle = outerGrad;
  yyCtx.strokeStyle = '#071A38';
  yyCtx.lineWidth = 4.5;
  yyCtx.beginPath();
  yyCtx.arc(ycx, ycy, 38, 0, Math.PI * 2);
  yyCtx.fill();
  yyCtx.stroke();

  // Inner bright cyan/white band
  yyCtx.fillStyle = '#E0F2FE';
  yyCtx.beginPath();
  yyCtx.arc(ycx, ycy, 30, 0, Math.PI * 2);
  yyCtx.fill();

  // Deep royal-blue face disc
  const faceGrad = yyCtx.createRadialGradient(ycx - 7, ycy - 8, 4, ycx, ycy, 26);
  faceGrad.addColorStop(0, '#38BDF8');
  faceGrad.addColorStop(0.55, '#0284C7');
  faceGrad.addColorStop(1, '#1E3A8A');
  yyCtx.fillStyle = faceGrad;
  yyCtx.strokeStyle = '#0C4A6E';
  yyCtx.lineWidth = 2;
  yyCtx.beginPath();
  yyCtx.arc(ycx, ycy, 25.5, 0, Math.PI * 2);
  yyCtx.fill();
  yyCtx.stroke();

  // Crisp white laurel wreath dots around the star
  yyCtx.fillStyle = '#BAE6FD';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const lx = ycx + Math.cos(a) * 21.5;
    const ly = ycy + Math.sin(a) * 21.5;
    yyCtx.save();
    yyCtx.translate(lx, ly);
    yyCtx.rotate(a + Math.PI / 2);
    yyCtx.beginPath();
    yyCtx.ellipse(0, 0, 2.7, 1.5, 0, 0, Math.PI * 2);
    yyCtx.fill();
    yyCtx.restore();
  }

  // Bold embossed 5-point golden star
  const starGrad = yyCtx.createLinearGradient(ycx, ycy - 18, ycx, ycy + 18);
  starGrad.addColorStop(0, '#FEF08A');
  starGrad.addColorStop(0.55, '#FACC15');
  starGrad.addColorStop(1, '#EA580C');
  yyCtx.fillStyle = starGrad;
  yyCtx.strokeStyle = '#78350F';
  yyCtx.lineWidth = 2.6;
  yyCtx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 17.5 : 8.2;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const sx = ycx + Math.cos(a) * r;
    const sy = ycy + Math.sin(a) * r;
    if (i === 0) yyCtx.moveTo(sx, sy);
    else yyCtx.lineTo(sx, sy);
  }
  yyCtx.closePath();
  yyCtx.fill();
  yyCtx.stroke();

  // Glossy specular shine arc on top-left
  yyCtx.fillStyle = 'rgba(255,255,255,0.42)';
  yyCtx.beginPath();
  yyCtx.ellipse(ycx - 12, ycy - 17, 11, 5, -0.55, 0, Math.PI * 2);
  yyCtx.fill();
  registerTexture(scene, 'yoyo_tex', yyC);

  // Swirling cyan-white spinning energy vortex aura (140x140)
  const [ysC, ysCtx] = makeCanvas(140, 140);
  ysCtx.translate(70, 70);
  for (let k = 0; k < 3; k++) {
    ysCtx.save();
    ysCtx.rotate((k * Math.PI * 2) / 3);
    ysCtx.strokeStyle = k % 2 === 0 ? 'rgba(224,242,254,0.85)' : 'rgba(56,189,248,0.72)';
    ysCtx.lineWidth = k === 0 ? 7 : 5;
    ysCtx.lineCap = 'round';
    ysCtx.beginPath();
    ysCtx.arc(0, 0, 48 + k * 6, 0.2, Math.PI * 0.95);
    ysCtx.stroke();
    ysCtx.restore();
  }
  ysCtx.strokeStyle = 'rgba(254,240,138,0.55)';
  ysCtx.lineWidth = 3.5;
  ysCtx.beginPath();
  ysCtx.arc(0, 0, 56, 1.4, 2.7);
  ysCtx.stroke();
  registerTexture(scene, 'yoyo_swirl', ysC);

  // Scuba Diving Suit collectible icon (104x120 — yellow oxygen tank + blue-black wetsuit + goggles + flippers)
  const [dsC, dsCtx] = makeCanvas(104, 120);
  // Subtle turquoise halo
  const dsGlow = dsCtx.createRadialGradient(52, 60, 16, 52, 60, 52);
  dsGlow.addColorStop(0, 'rgba(56,189,248,0.5)');
  dsGlow.addColorStop(1, 'rgba(56,189,248,0)');
  dsCtx.fillStyle = dsGlow;
  dsCtx.beginPath();
  dsCtx.arc(52, 60, 52, 0, Math.PI * 2);
  dsCtx.fill();

  // Yellow oxygen tank behind wetsuit
  dsCtx.fillStyle = '#FACC15';
  dsCtx.strokeStyle = '#071A38';
  dsCtx.lineWidth = 3.5;
  dsCtx.beginPath();
  dsCtx.roundRect(62, 26, 22, 48, 10);
  dsCtx.fill();
  dsCtx.stroke();
  dsCtx.fillStyle = '#FEF08A';
  dsCtx.fillRect(67, 34, 5, 30);
  // Tank valve
  dsCtx.fillStyle = '#334155';
  dsCtx.beginPath();
  dsCtx.roundRect(68, 18, 10, 10, 3);
  dsCtx.fill();
  dsCtx.stroke();

  // Black-and-blue wetsuit torso + arms + legs
  dsCtx.fillStyle = '#0F172A';
  dsCtx.strokeStyle = '#020617';
  dsCtx.lineWidth = 3.5;
  // Arms
  dsCtx.beginPath();
  dsCtx.roundRect(14, 34, 18, 36, 8);
  dsCtx.roundRect(58, 34, 16, 36, 8);
  dsCtx.fill();
  dsCtx.stroke();
  // Torso
  dsCtx.beginPath();
  dsCtx.roundRect(26, 32, 38, 44, 10);
  dsCtx.fill();
  dsCtx.stroke();
  // Legs
  dsCtx.beginPath();
  dsCtx.roundRect(28, 70, 15, 28, 6);
  dsCtx.roundRect(47, 70, 15, 28, 6);
  dsCtx.fill();
  dsCtx.stroke();

  // Royal-blue wetsuit stripes
  dsCtx.fillStyle = '#0EA5E9';
  dsCtx.beginPath();
  dsCtx.roundRect(31, 38, 6, 32, 3);
  dsCtx.roundRect(53, 38, 6, 32, 3);
  dsCtx.roundRect(32, 74, 6, 18, 3);
  dsCtx.roundRect(52, 74, 6, 18, 3);
  dsCtx.fill();
  // Cute white chest emblem
  dsCtx.fillStyle = '#E0F2FE';
  dsCtx.beginPath();
  dsCtx.arc(45, 51, 5.5, 0, Math.PI * 2);
  dsCtx.fill();

  // Diving mask / goggles perched at collar
  dsCtx.fillStyle = '#1D4ED8';
  dsCtx.strokeStyle = '#071A38';
  dsCtx.lineWidth = 3;
  dsCtx.beginPath();
  dsCtx.roundRect(27, 16, 36, 18, 8);
  dsCtx.fill();
  dsCtx.stroke();
  dsCtx.fillStyle = '#7DD3FC';
  dsCtx.beginPath();
  dsCtx.roundRect(31, 20, 12, 10, 4);
  dsCtx.roundRect(47, 20, 12, 10, 4);
  dsCtx.fill();

  // Blue diving flippers at bottom
  dsCtx.fillStyle = '#0284C7';
  dsCtx.strokeStyle = '#071A38';
  dsCtx.lineWidth = 3;
  dsCtx.beginPath();
  dsCtx.roundRect(14, 94, 28, 13, 6);
  dsCtx.roundRect(48, 94, 28, 13, 6);
  dsCtx.fill();
  dsCtx.stroke();
  registerTexture(scene, 'dive_suit_tex', dsC);

  // Register global Phaser animations once
  if (!scene.anims.exists('davi_idle')) {
    scene.anims.create({
      key: 'davi_idle',
      frames: scene.anims.generateFrameNumbers('davi_sheet', { start: 0, end: 1 }),
      frameRate: 3.5,
      repeat: -1,
    });
    scene.anims.create({
      key: 'davi_walk',
      frames: scene.anims.generateFrameNumbers('davi_sheet', { start: 2, end: 5 }),
      frameRate: 8,
      repeat: -1,
    });
    scene.anims.create({
      key: 'davi_run',
      frames: scene.anims.generateFrameNumbers('davi_sheet', { start: 2, end: 5 }),
      frameRate: 13,
      repeat: -1,
    });
    scene.anims.create({
      key: 'davi_jump',
      frames: [{ key: 'davi_sheet', frame: 6 }],
      frameRate: 1,
    });
    scene.anims.create({
      key: 'davi_fall',
      frames: [{ key: 'davi_sheet', frame: 7 }],
      frameRate: 1,
    });
    scene.anims.create({
      key: 'davi_attack',
      frames: [{ key: 'davi_sheet', frame: 8 }],
      frameRate: 1,
    });
    scene.anims.create({
      key: 'davi_hurt',
      frames: [{ key: 'davi_sheet', frame: 9 }],
      frameRate: 1,
    });
    scene.anims.create({
      key: 'davi_victory',
      frames: [{ key: 'davi_sheet', frame: 10 }, { key: 'davi_sheet', frame: 6 }],
      frameRate: 5,
      repeat: -1,
    });
    scene.anims.create({
      key: 'davi_defeat',
      frames: [{ key: 'davi_sheet', frame: 11 }],
      frameRate: 1,
    });

    if (scene.textures.exists('davi_turn_walk_sheet')) {
      scene.anims.create({
        key: 'davi_walk_front',
        frames: scene.anims.generateFrameNumbers('davi_turn_walk_sheet', { start: 0, end: 3 }),
        frameRate: 8.5,
        repeat: -1,
      });
      scene.anims.create({
        key: 'davi_walk_diag',
        frames: scene.anims.generateFrameNumbers('davi_turn_walk_sheet', { start: 4, end: 7 }),
        frameRate: 8.5,
        repeat: -1,
      });
      scene.anims.create({
        key: 'davi_walk_back',
        frames: scene.anims.generateFrameNumbers('davi_turn_walk_sheet', { start: 8, end: 11 }),
        frameRate: 8.5,
        repeat: -1,
      });
    }

    // Mermaid animations
    scene.anims.create({
      key: 'mermaid_swim',
      frames: scene.anims.generateFrameNumbers('mermaid_sheet', { start: 0, end: 1 }),
      frameRate: 2.6,
      repeat: -1,
    });
    scene.anims.create({
      key: 'mermaid_scared',
      frames: scene.anims.generateFrameNumbers('mermaid_sheet', { start: 2, end: 3 }),
      frameRate: 2.1,
      repeat: -1,
    });
    scene.anims.create({
      key: 'mermaid_celebrate',
      frames: scene.anims.generateFrameNumbers('mermaid_sheet', { start: 4, end: 5 }),
      frameRate: 3.2,
      repeat: -1,
    });

    // Vendor animation
    scene.anims.create({
      key: 'vendor_wave',
      frames: scene.anims.generateFrameNumbers('vendor_sheet', { start: 0, end: 1 }),
      frameRate: 2.6,
      repeat: -1,
    });

    // Crab animations for all 5 types
    (['red', 'blue', 'giant', 'legendary', 'boss'] as CrabKind[]).forEach((kind) => {
      scene.anims.create({
        key: `crab_${kind}_walk`,
        frames: scene.anims.generateFrameNumbers(`crab_${kind}`, { start: 0, end: 1 }),
        frameRate: kind === 'blue' ? 9 : 6,
        repeat: -1,
      });
      scene.anims.create({
        key: `crab_${kind}_attack`,
        frames: [{ key: `crab_${kind}`, frame: 2 }],
        frameRate: 4,
      });
      scene.anims.create({
        key: `crab_${kind}_hurt`,
        frames: [{ key: `crab_${kind}`, frame: 3 }],
        frameRate: 4,
      });
    });

    // Scuba Diver Davi animations (if HD diver sheet extracted)
    if (scene.textures.exists('davi_diver_sheet')) {
      scene.anims.create({
        key: 'diver_idle',
        frames: scene.anims.generateFrameNumbers('davi_diver_sheet', { start: 0, end: 1 }),
        frameRate: 3,
        repeat: -1,
      });
      scene.anims.create({
        key: 'diver_swim',
        frames: scene.anims.generateFrameNumbers('davi_diver_sheet', { start: 2, end: 5 }),
        frameRate: 10,
        repeat: -1,
      });
      scene.anims.create({
        key: 'diver_up',
        frames: [{ key: 'davi_diver_sheet', frame: 6 }],
        frameRate: 4,
      });
      scene.anims.create({
        key: 'diver_down',
        frames: [{ key: 'davi_diver_sheet', frame: 7 }],
        frameRate: 4,
      });
      scene.anims.create({
        key: 'diver_attack',
        frames: [{ key: 'davi_diver_sheet', frame: 8 }],
        frameRate: 10,
      });
      scene.anims.create({
        key: 'diver_hurt',
        frames: [{ key: 'davi_diver_sheet', frame: 9 }],
        frameRate: 6,
      });
      scene.anims.create({
        key: 'diver_victory',
        frames: [
          { key: 'davi_diver_sheet', frame: 10 },
          { key: 'davi_diver_sheet', frame: 6 },
        ],
        frameRate: 4.5,
        repeat: -1,
      });
      scene.anims.create({
        key: 'diver_defeat',
        frames: [{ key: 'davi_diver_sheet', frame: 11 }],
        frameRate: 1,
      });
    }

    // Angry underwater fish animations
    ['evil_fish_orange', 'evil_fish_purple', 'evil_fish_green'].forEach((fk) => {
      if (!scene.textures.exists(fk)) return;
      scene.anims.create({
        key: `${fk}_swim`,
        frames: scene.anims.generateFrameNumbers(fk, { start: 0, end: 2 }),
        frameRate: 6.5,
        repeat: -1,
      });
    });

    // Stage 6: Red & Green Monkey animations
    ['monkey_red', 'monkey_green'].forEach((mk) => {
      if (!scene.textures.exists(mk)) return;
      scene.anims.create({
        key: `${mk}_idle`,
        frames: [
          { key: mk, frame: 0 },
          { key: mk, frame: 1 },
        ],
        frameRate: 2.8,
        repeat: -1,
      });
      scene.anims.create({
        key: `${mk}_run`,
        frames: [
          { key: mk, frame: 1 },
          { key: mk, frame: 2 },
        ],
        frameRate: 7.5,
        repeat: -1,
      });
      scene.anims.create({
        key: `${mk}_jump`,
        frames: [{ key: mk, frame: 3 }],
        frameRate: 4,
      });
      scene.anims.create({
        key: `${mk}_throw`,
        frames: [
          { key: mk, frame: 3 },
          { key: mk, frame: 4 },
        ],
        frameRate: 8,
      });
      scene.anims.create({
        key: `${mk}_hurt`,
        frames: [{ key: mk, frame: 5 }],
        frameRate: 4,
      });
    });
  }

  // Smooth 9-frame underwater swimming animation extracted from the user's diver GIF
  if (scene.textures.exists('davi_swim_sheet') && !scene.anims.exists('diver_gif_swim')) {
    scene.anims.create({
      key: 'diver_gif_swim',
      frames: scene.anims.generateFrameNumbers('davi_swim_sheet', { start: 0, end: 8 }),
      frameRate: 8,
      repeat: -1,
    });
    scene.anims.create({
      key: 'diver_gif_attack',
      frames: [
        { key: 'davi_swim_sheet', frame: 3 },
        { key: 'davi_swim_sheet', frame: 4 },
      ],
      frameRate: 10,
    });
    scene.anims.create({
      key: 'diver_gif_hurt',
      frames: [{ key: 'davi_swim_sheet', frame: 0 }],
      frameRate: 6,
    });
  }
}
