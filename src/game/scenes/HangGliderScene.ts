import Phaser from 'phaser';
import {
  ActivePowerTimer,
  LEVELS,
  POPSICLE_CATALOG,
  PopsicleId,
  TrashKind,
} from '../../types/game';
import { generateAllGameSprites } from '../config/spriteFactory';
import { audioSystem } from '../systems/audioSystem';
import { GameCommand, gameStore } from '../systems/store';

interface ChainedMine {
  sprite: Phaser.Physics.Arcade.Image;
  chain: Phaser.GameObjects.Graphics;
  baseX: number;
  baseY: number;
  ampY: number;
  ampX: number;
  freq: number;
  phase: number;
  alive: boolean;
}

interface CliffRock {
  x: number;
  topY: number;
  bottomY: number;
  w: number;
  hanging: boolean;
}

interface FlyingBird {
  container: Phaser.GameObjects.Container;
  leftWing: Phaser.GameObjects.Triangle;
  rightWing: Phaser.GameObjects.Triangle;
  baseX: number;
  baseY: number;
  patrolDist: number;
  speed: number;
  phase: number;
  x: number;
  y: number;
  alive: boolean;
}

interface StormCloud {
  x: number;
  y: number;
  w: number;
  body: Phaser.GameObjects.Container;
  bolt: Phaser.GameObjects.Graphics;
  cycleTimer: number;
  cycleOffset: number;
  activeBolt: boolean;
  warning: boolean;
}

interface WindVortex {
  x: number;
  y: number;
  radius: number;
  gfx: Phaser.GameObjects.Graphics;
  angle: number;
}

interface WindRing {
  sprite: Phaser.GameObjects.Image;
  collected: boolean;
}

interface WindStreak {
  line: Phaser.GameObjects.Rectangle;
  speedMult: number;
}

interface TrailPoint {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  turbo: boolean;
  loop: boolean;
}

export class HangGliderScene extends Phaser.Scene {
  private davi!: Phaser.Physics.Arcade.Sprite;
  private shieldRing!: Phaser.GameObjects.Arc;
  private trailGfx!: Phaser.GameObjects.Graphics;
  private worldWidth = 5600;
  private worldHeight = 720;
  private seaY = 640;
  private finishX = 5280;

  private vx = 230;
  private vy = 0;
  private heading = 0; // Full 360-degree flight angle in radians
  private facingAngle = 0; // Smoothly interpolated display/fire direction
  private loopTimer = 0;
  private loopDuration = 0.62;
  private loopCooldown = 0;
  private loopDir = 1;
  private loopStartAngle = 0;
  private loopOriginVx = 0;
  private loopOriginVy = 0;

  private turbo = 100;
  private turboTapTimer = 0;
  private hp = 5;
  private maxHp = 5;
  private damageTaken = 0;
  private invulnTimer = 0;
  private fireCooldown = 0;
  private yoyoCooldown = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private finished = false;
  private lastLookX = 160;
  private lastLookY = 0;

  private mines: ChainedMine[] = [];
  private cliffs: CliffRock[] = [];
  private birds: FlyingBird[] = [];
  private storms: StormCloud[] = [];
  private vortices: WindVortex[] = [];
  private windRings: WindRing[] = [];
  private windStreaks: WindStreak[] = [];
  private trail: TrailPoint[] = [];
  private trashItems: Array<{ id: string; kind: TrashKind; sprite: Phaser.GameObjects.Image; collected: boolean }> = [];
  private coins: Array<{ id: string; sprite: Phaser.GameObjects.Image; collected: boolean }> = [];
  private projectiles!: Phaser.Physics.Arcade.Group;
  private powers: Partial<Record<PopsicleId, number>> = {};

  private activeYoyo: null | {
    sprite: Phaser.GameObjects.Image;
    swirl: Phaser.GameObjects.Image;
    stringGfx: Phaser.GameObjects.Graphics;
    phase: 'out' | 'return';
    timer: number;
    vx: number;
    vy: number;
    hitIds: Set<number>;
  } = null;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyQ!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyShift!: Phaser.Input.Keyboard.Key;
  private keyN!: Phaser.Input.Keyboard.Key;
  private keyX!: Phaser.Input.Keyboard.Key;
  private keyZ!: Phaser.Input.Keyboard.Key;
  private keyJ!: Phaser.Input.Keyboard.Key;
  private keyC!: Phaser.Input.Keyboard.Key;
  private keyK!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private keyI!: Phaser.Input.Keyboard.Key;
  private hotkeys: Phaser.Input.Keyboard.Key[] = [];
  private unsubCmd: (() => void) | null = null;

  constructor() {
    super('HangGliderScene');
  }

  public create() {
    generateAllGameSprites(this);

    this.mines = [];
    this.cliffs = [];
    this.birds = [];
    this.storms = [];
    this.vortices = [];
    this.windRings = [];
    this.windStreaks = [];
    this.trail = [];
    this.trashItems = [];
    this.coins = [];
    this.powers = {};
    this.vx = 220;
    this.vy = 0;
    this.heading = 0;
    this.facingAngle = 0;
    this.loopTimer = 0;
    this.loopCooldown = 0;
    this.loopDir = 1;
    this.turbo = 100;
    this.turboTapTimer = 0;
    this.hp = 5;
    this.damageTaken = 0;
    this.invulnTimer = 0;
    this.fireCooldown = 0;
    this.yoyoCooldown = 0;
    this.elapsed = 0;
    this.hudTimer = 0;
    this.finished = false;
    this.activeYoyo = null;
    this.lastLookX = 160;
    this.lastLookY = 0;

    this.physics.world.setBounds(20, 48, this.worldWidth - 40, this.seaY - 56);
    this.physics.world.gravity.set(0, 0);

    const meta = LEVELS[8]; // Fase 9
    gameStore.beginLevelRun(9, meta.title, 8);
    audioSystem.setTheme(meta.music);

    this.buildCoastalBackdrop();
    this.buildCliffsAndArches();
    this.buildMines();
    this.buildSeagulls();
    this.buildStormClouds();
    this.buildWindVortices();
    this.buildWindRingsAndCollectibles();
    this.buildFinishPlateau();
    this.buildGliderPlayer();

    this.trailGfx = this.add.graphics().setDepth(13);
    this.projectiles = this.physics.add.group({ allowGravity: false });

    this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);
    this.cameras.main.startFollow(this.davi, true, 0.12, 0.12, -160, 0);

    this.bindControls();
    this.syncHud();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.physics?.world?.gravity?.set(0, 1180);
      this.unsubCmd?.();
      this.unsubCmd = null;
    });
  }

  private spawnPopup(x: number, y: number, text: string, color = '#FFE042') {
    const label = this.add
      .text(x, y, text, {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color,
        stroke: '#1E293B',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(26);
    this.tweens.add({
      targets: label,
      y: y - 46,
      alpha: 0,
      scale: 1.25,
      duration: 680,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  private buildCoastalBackdrop() {
    const sky = this.add.graphics().setScrollFactor(0).setDepth(0);
    sky.fillGradientStyle(0x0284c7, 0x0ea5e9, 0x7dd3fc, 0xbae6fd, 1);
    sky.fillRect(0, 0, 1600, 720);

    this.add.circle(180, 118, 52, 0xfef08a, 0.92).setScrollFactor(0.05).setDepth(1);
    this.add.circle(180, 118, 76, 0xfde047, 0.25).setScrollFactor(0.05).setDepth(1);

    for (let i = 0; i < 18; i++) {
      const cx = i * 350 + 140;
      const cy = 92 + (i % 4) * 58;
      const cloud = this.add.container(cx, cy).setScrollFactor(0.28).setDepth(2);
      cloud.add([
        this.add.ellipse(0, 0, 110, 42, 0xffffff, 0.88),
        this.add.ellipse(-34, 6, 62, 34, 0xffffff, 0.88),
        this.add.ellipse(36, 8, 66, 32, 0xffffff, 0.88),
      ]);
    }

    const hills = this.add.graphics().setScrollFactor(0.42).setDepth(3);
    hills.fillStyle(0x1e6091, 0.52);
    for (let x = -80; x < 3200; x += 260) {
      hills.fillEllipse(x + 130, 610, 320, 160);
    }
    hills.fillStyle(0x15803d, 0.78);
    for (let x = 60; x < 3200; x += 420) {
      hills.fillTriangle(x, 620, x + 95, 470, x + 210, 620);
    }

    const sea = this.add.graphics().setDepth(4);
    sea.fillGradientStyle(0x0ea5e9, 0x0ea5e9, 0x0369a1, 0x0369a1, 1);
    sea.fillRect(0, this.seaY, this.worldWidth, this.worldHeight - this.seaY);
    sea.fillStyle(0xe0f2fe, 0.8);
    for (let x = 0; x < this.worldWidth; x += 64) {
      sea.fillEllipse(x + 32, this.seaY + 4, 58, 10);
    }

    for (let i = 0; i < 24; i++) {
      const wx = Phaser.Math.Between(0, 1400);
      const wy = Phaser.Math.Between(70, this.seaY - 50);
      const wLen = Phaser.Math.Between(42, 108);
      const line = this.add
        .rectangle(wx, wy, wLen, 3, 0xffffff, 0.34)
        .setScrollFactor(0)
        .setDepth(18);
      this.windStreaks.push({ line, speedMult: 0.9 + (i % 4) * 0.25 });
    }
  }

  private buildCliffsAndArches() {
    // Rising rocky cliff pillars
    const bottomSpecs: Array<{ x: number; h: number; w: number }> = [
      { x: 680, h: 175, w: 92 },
      { x: 1320, h: 225, w: 104 },
      { x: 1960, h: 185, w: 96 },
      { x: 2620, h: 235, w: 108 },
      { x: 3280, h: 195, w: 98 },
      { x: 3920, h: 245, w: 106 },
      { x: 4520, h: 205, w: 100 },
      { x: 4920, h: 190, w: 96 },
    ];

    // Hanging overhead rock formations (force weaving up/down & 360° loops!)
    const topSpecs: Array<{ x: number; h: number; w: number }> = [
      { x: 1040, h: 155, w: 92 },
      { x: 1680, h: 180, w: 102 },
      { x: 2360, h: 160, w: 96 },
      { x: 3000, h: 190, w: 106 },
      { x: 3660, h: 165, w: 98 },
      { x: 4280, h: 185, w: 104 },
    ];

    const cliffGfx = this.add.graphics().setDepth(6);
    for (const c of bottomSpecs) {
      const topY = this.seaY - c.h;
      this.cliffs.push({ x: c.x, topY, bottomY: this.seaY + 12, w: c.w, hanging: false });

      cliffGfx.fillStyle(0x78350f, 1);
      cliffGfx.lineStyle(4, 0x451a03, 1);
      cliffGfx.beginPath();
      cliffGfx.moveTo(c.x - c.w * 0.62, this.seaY + 12);
      cliffGfx.lineTo(c.x - c.w * 0.44, topY + 24);
      cliffGfx.lineTo(c.x, topY);
      cliffGfx.lineTo(c.x + c.w * 0.46, topY + 28);
      cliffGfx.lineTo(c.x + c.w * 0.62, this.seaY + 12);
      cliffGfx.closePath();
      cliffGfx.fillPath();
      cliffGfx.strokePath();

      cliffGfx.fillStyle(0x22c55e, 1);
      cliffGfx.fillEllipse(c.x, topY + 10, c.w * 0.72, 24);
      cliffGfx.strokeEllipse(c.x, topY + 10, c.w * 0.72, 24);
    }

    for (const c of topSpecs) {
      const bottomY = c.h;
      this.cliffs.push({ x: c.x, topY: -20, bottomY, w: c.w, hanging: true });

      cliffGfx.fillStyle(0x57534e, 1);
      cliffGfx.lineStyle(4, 0x292524, 1);
      cliffGfx.beginPath();
      cliffGfx.moveTo(c.x - c.w * 0.6, -12);
      cliffGfx.lineTo(c.x - c.w * 0.42, bottomY - 26);
      cliffGfx.lineTo(c.x, bottomY);
      cliffGfx.lineTo(c.x + c.w * 0.42, bottomY - 24);
      cliffGfx.lineTo(c.x + c.w * 0.6, -12);
      cliffGfx.closePath();
      cliffGfx.fillPath();
      cliffGfx.strokePath();

      cliffGfx.fillStyle(0x16a34a, 1);
      cliffGfx.fillEllipse(c.x, 10, c.w * 0.9, 26);
    }
  }

  private buildMines() {
    // 20 Naval air mines including horizontal/vertical swinging pairs
    const minePositions: Array<[number, number, number]> = [
      [510, 320, 0],
      [880, 210, 36],
      [920, 420, 0],
      [1180, 310, 40],
      [1520, 250, 0],
      [1760, 415, 38],
      [2120, 225, 0],
      [2260, 385, 42],
      [2490, 280, 0],
      [2780, 200, 36],
      [2840, 415, 0],
      [3140, 320, 48],
      [3450, 225, 0],
      [3590, 400, 40],
      [3790, 295, 0],
      [4090, 215, 38],
      [4190, 420, 0],
      [4410, 300, 44],
      [4720, 235, 32],
      [4780, 410, 0],
    ];

    minePositions.forEach(([mx, my, ampX], idx) => {
      const chain = this.add.graphics().setDepth(7);
      const tex = this.textures.exists('mine_tex') ? 'mine_tex' : 'spike';
      const sprite = this.physics.add.image(mx, my, tex).setScale(0.66).setDepth(10);
      sprite.setImmovable(true);
      this.mines.push({
        sprite,
        chain,
        baseX: mx,
        baseY: my,
        ampX,
        ampY: 28 + (idx % 3) * 16,
        freq: 1.55 + (idx % 4) * 0.35,
        phase: idx * 0.85,
        alive: true,
      });
    });
  }

  private buildSeagulls() {
    // 10 Patrolling Coastal Seagulls / Birds
    const birdSpecs: Array<[number, number, number]> = [
      [820, 150, 170],
      [1260, 250, 150],
      [1620, 330, 190],
      [2060, 165, 160],
      [2440, 340, 180],
      [2920, 260, 200],
      [3390, 155, 165],
      [3760, 355, 185],
      [4220, 230, 175],
      [4680, 180, 190],
    ];

    birdSpecs.forEach(([bx, by, patrolDist], idx) => {
      const container = this.add.container(bx, by).setDepth(11);
      const leftWing = this.add.triangle(-14, -4, 0, 10, -24, -10, 10, -2, 0xffffff);
      leftWing.setStrokeStyle(2.5, 0x1e293b);
      const rightWing = this.add.triangle(14, -4, -10, -2, 24, -10, 0, 10, 0xffffff);
      rightWing.setStrokeStyle(2.5, 0x1e293b);
      const body = this.add.ellipse(0, 2, 32, 18, 0xf8fafc);
      body.setStrokeStyle(2.5, 0x1e293b);
      const beak = this.add.triangle(-20, 4, -10, 0, 8, -5, 8, 5, 0xf59e0b);
      beak.setStrokeStyle(2, 0x78350f);
      const eye = this.add.circle(-10, -1, 3, 0x0f172a);
      container.add([leftWing, rightWing, body, beak, eye]);

      this.birds.push({
        container,
        leftWing,
        rightWing,
        baseX: bx,
        baseY: by,
        patrolDist,
        speed: 1.05 + (idx % 3) * 0.25,
        phase: idx * 1.1,
        x: bx,
        y: by,
        alive: true,
      });
    });
  }

  private buildStormClouds() {
    // 6 Thunder Clouds that telegraph & flash electric bolts downwards
    const cloudCoords: Array<[number, number]> = [
      [1150, 118],
      [1860, 108],
      [2580, 122],
      [3300, 110],
      [4020, 124],
      [4640, 112],
    ];

    cloudCoords.forEach(([cx, cy], idx) => {
      const body = this.add.container(cx, cy).setDepth(12);
      const p1 = this.add.ellipse(0, 0, 128, 54, 0x475569, 0.96).setStrokeStyle(3, 0x1e293b);
      const p2 = this.add.ellipse(-42, 8, 72, 42, 0x334155, 0.96).setStrokeStyle(3, 0x1e293b);
      const p3 = this.add.ellipse(44, 10, 74, 42, 0x334155, 0.96).setStrokeStyle(3, 0x1e293b);
      body.add([p2, p3, p1]);

      const bolt = this.add.graphics().setDepth(9);
      this.storms.push({
        x: cx,
        y: cy,
        w: 118,
        body,
        bolt,
        cycleTimer: 0,
        cycleOffset: idx * 0.75,
        activeBolt: false,
        warning: false,
      });
    });
  }

  private buildWindVortices() {
    // 5 Swirling Wind Vortices that pull & spin the glider unless escaped with Turbo or Loop!
    const vortexCoords: Array<[number, number, number]> = [
      [1420, 290, 92],
      [2200, 310, 98],
      [3080, 280, 96],
      [3880, 305, 98],
      [4580, 295, 94],
    ];

    vortexCoords.forEach(([vx, vy, radius], idx) => {
      const gfx = this.add.graphics().setDepth(8);
      this.vortices.push({ x: vx, y: vy, radius, gfx, angle: idx * 1.2 });
    });
  }

  private buildWindRingsAndCollectibles() {
    const ringCoords: Array<[number, number]> = [
      [420, 340],
      [960, 310],
      [1360, 200],
      [1720, 325],
      [2160, 240],
      [2620, 205],
      [3000, 345],
      [3480, 265],
      [3920, 210],
      [4300, 345],
      [4680, 310],
      [5010, 275],
    ];
    ringCoords.forEach(([rx, ry]) => {
      const sprite = this.add.image(rx, ry, 'wind_ring_tex').setScale(1.12).setDepth(9);
      this.windRings.push({ sprite, collected: false });
    });

    for (let i = 0; i < 30; i++) {
      const cx = 360 + i * 164;
      const cy = 280 + Math.sin(i * 0.72) * 145;
      const sprite = this.add.image(cx, cy, 'coin').setScale(0.9).setDepth(11);
      this.coins.push({ id: `glider_coin_${i}`, sprite, collected: false });
    }

    const trashKinds: TrashKind[] = ['bottle', 'cap', 'straw'];
    for (let i = 0; i < 8; i++) {
      const kind = trashKinds[i % trashKinds.length];
      const tx = 620 + i * 580;
      const ty = 210 + ((i * 97) % 240);
      const sprite = this.add.image(tx, ty, `trash_${kind}`).setScale(1.0).setDepth(11);
      this.tweens.add({
        targets: sprite,
        y: ty - 14,
        angle: 14,
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.trashItems.push({ id: `glider_trash_${i}`, kind, sprite, collected: false });
    }
  }

  private buildFinishPlateau() {
    const g = this.add.graphics().setDepth(8);
    g.fillStyle(0x78350f, 1);
    g.lineStyle(4, 0x451a03, 1);
    g.fillRect(this.finishX - 80, 440, 440, this.worldHeight - 440);
    g.strokeRect(this.finishX - 80, 440, 440, this.worldHeight - 440);
    g.fillStyle(0x22c55e, 1);
    g.fillRect(this.finishX - 86, 428, 452, 26);

    g.fillStyle(0xfacc15, 1);
    g.fillRect(this.finishX + 40, 220, 18, 210);
    g.fillRect(this.finishX + 180, 220, 18, 210);
    g.fillRect(this.finishX + 34, 210, 170, 32);

    this.add
      .text(this.finishX + 119, 226, 'POUSO FINAL', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#451A03',
      })
      .setOrigin(0.5)
      .setDepth(12);
  }

  private buildGliderPlayer() {
    const tex = this.textures.exists('davi_glider_sheet') ? 'davi_glider_sheet' : 'davi_sheet';
    this.davi = this.physics.add.sprite(190, 300, tex, 0);
    this.davi.setScale(0.76).setDepth(15);
    this.davi.setCollideWorldBounds(true);
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setSize(116, 62);
    body.setOffset(52, 56);

    this.shieldRing = this.add.circle(190, 300, 74, 0xa855f7, 0.16).setDepth(16).setVisible(false);
    this.shieldRing.setStrokeStyle(4, 0xd8b4fe, 0.9);
  }

  private bindControls() {
    const kb = this.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keyQ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
      this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.keyShift = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
      this.keyN = kb.addKey(Phaser.Input.Keyboard.KeyCodes.N);
      this.keyX = kb.addKey(Phaser.Input.Keyboard.KeyCodes.X);
      this.keyZ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
      this.keyJ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.J);
      this.keyC = kb.addKey(Phaser.Input.Keyboard.KeyCodes.C);
      this.keyK = kb.addKey(Phaser.Input.Keyboard.KeyCodes.K);
      this.keyEsc = kb.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
      this.keyI = kb.addKey(Phaser.Input.Keyboard.KeyCodes.I);
      this.hotkeys = [
        kb.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
        kb.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
        kb.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
        kb.addKey(Phaser.Input.Keyboard.KeyCodes.FOUR),
        kb.addKey(Phaser.Input.Keyboard.KeyCodes.FIVE),
      ];
    }

    this.unsubCmd = gameStore.onCommand((cmd: GameCommand) => {
      if (this.finished) return;
      if (cmd.type === 'TRIGGER_ATTACK') this.firePopsicle();
      else if (cmd.type === 'TRIGGER_YOYO') this.throwYoyo();
      else if (cmd.type === 'TRIGGER_JUMP') this.startLoop360(1);
      else if (cmd.type === 'ACTIVATE_POPSICLE') this.activatePopsicle(cmd.popsicleId);
      else if (cmd.type === 'TRIGGER_NITRO') {
        if (this.turbo >= 8) {
          this.turboTapTimer = 1.5;
          audioSystem.playPowerBoost();
        }
      }
    });
  }

  private startLoop360(dir: 1 | -1) {
    if (this.loopTimer > 0 || this.loopCooldown > 0 || this.finished) return;
    this.loopTimer = this.loopDuration;
    this.loopCooldown = 0.85;
    this.loopDir = dir;
    this.loopStartAngle = this.facingAngle;
    this.loopOriginVx = Math.cos(this.facingAngle) * 280;
    this.loopOriginVy = Math.sin(this.facingAngle) * 280;
    this.invulnTimer = Math.max(this.invulnTimer, this.loopDuration + 0.08);
    this.turbo = Math.min(100, this.turbo + 14);
    audioSystem.playPowerBoost();
    gameStore.addPoints(30);
    this.spawnPopup(this.davi.x, this.davi.y - 46, 'LOOP 360° +30', '#38BDF8');
  }

  private firePopsicle() {
    if (this.fireCooldown > 0 || this.finished) return;
    this.fireCooldown = 0.22;
    const superAtk = (this.powers.orange || 0) > 0;
    const key = superAtk ? 'popsicle_orange' : 'popsicle_red';
    const ang = this.facingAngle;
    const proj = this.projectiles.create(
      this.davi.x + Math.cos(ang) * 58,
      this.davi.y + Math.sin(ang) * 58,
      this.textures.exists(key) ? key : 'coin',
    ) as Phaser.Physics.Arcade.Image;
    proj.setScale(superAtk ? 1.1 : 0.86).setDepth(16);
    proj.setVelocity(Math.cos(ang) * 720, Math.sin(ang) * 720);
    proj.setData('life', 1.25);
    audioSystem.playThrowPopsicle();
  }

  private throwYoyo() {
    if (this.activeYoyo || this.yoyoCooldown > 0 || this.finished) return;
    this.yoyoCooldown = 0.95;
    const tex = this.textures.exists('yoyo_tex') ? 'yoyo_tex' : 'coin';
    const swirlTex = this.textures.exists('yoyo_swirl') ? 'yoyo_swirl' : tex;
    const ang = this.facingAngle;
    const sprite = this.add
      .image(this.davi.x + Math.cos(ang) * 48, this.davi.y + Math.sin(ang) * 48, tex)
      .setScale(0.95)
      .setDepth(16);
    const swirl = this.add
      .image(sprite.x, sprite.y, swirlTex)
      .setScale(0.85)
      .setAlpha(0.75)
      .setDepth(15);
    const stringGfx = this.add.graphics().setDepth(14);
    this.activeYoyo = {
      sprite,
      swirl,
      stringGfx,
      phase: 'out',
      timer: 0.44,
      vx: this.vx + Math.cos(ang) * 620,
      vy: this.vy + Math.sin(ang) * 620,
      hitIds: new Set(),
    };
    audioSystem.playThrowPopsicle();
  }

  private activatePopsicle(id: PopsicleId) {
    if (this.finished) return;
    if (!gameStore.consumePopsicle(id)) return;
    const def = POPSICLE_CATALOG.find((p) => p.id === id);
    if (!def) return;

    if (id === 'red') {
      for (const m of this.mines) {
        if (m.alive && Phaser.Math.Distance.Between(m.sprite.x, m.sprite.y, this.davi.x, this.davi.y) < 520) {
          this.destroyMine(m);
        }
      }
      for (const b of this.birds) {
        if (b.alive && Phaser.Math.Distance.Between(b.x, b.y, this.davi.x, this.davi.y) < 520) {
          this.defeatBird(b);
        }
      }
      this.cameras.main.shake(220, 0.01);
      audioSystem.playExplosion();
      return;
    }

    this.powers[id] = def.durationSec;
    if (id === 'green') {
      this.turbo = 100;
      audioSystem.playPowerBoost();
    } else if (id === 'blue') {
      audioSystem.playFreeze();
    } else {
      audioSystem.playPowerBoost();
    }
  }

  private destroyMine(m: ChainedMine) {
    if (!m.alive) return;
    m.alive = false;
    const x = m.sprite.x;
    const y = m.sprite.y;
    m.sprite.destroy();
    m.chain.destroy();

    if (this.textures.exists('mine_explode_tex')) {
      const boom = this.add.image(x, y, 'mine_explode_tex').setScale(0.55).setDepth(20);
      this.tweens.add({
        targets: boom,
        scale: 1.05,
        alpha: 0,
        duration: 360,
        onComplete: () => boom.destroy(),
      });
    }
    audioSystem.playCrabHit();
    gameStore.rewardEnemyDefeat(60, 2);
    this.spawnPopup(x, y - 24, '+60', '#FDE047');
  }

  private defeatBird(b: FlyingBird) {
    if (!b.alive) return;
    b.alive = false;
    const x = b.x;
    const y = b.y;
    this.tweens.add({
      targets: b.container,
      scale: 0.2,
      angle: 280,
      alpha: 0,
      duration: 340,
      onComplete: () => b.container.destroy(),
    });
    audioSystem.playCrabHit();
    gameStore.rewardEnemyDefeat(50, 2);
    this.spawnPopup(x, y - 20, '+50', '#67E8F9');
  }

  private takeDamage() {
    if (this.invulnTimer > 0 || (this.powers.purple || 0) > 0 || this.finished) {
      if ((this.powers.purple || 0) > 0) audioSystem.playFreeze();
      return;
    }
    this.hp = Math.max(0, this.hp - 1);
    this.damageTaken++;
    this.invulnTimer = 1.4;
    this.cameras.main.shake(200, 0.012);
    audioSystem.playPlayerHurt();
    gameStore.updateHud({ hp: this.hp, damageTaken: this.damageTaken });

    if (this.hp <= 0) {
      this.finished = true;
      const h = gameStore.getHud();
      gameStore.onGameOver?.(9, h.stageScore, h.stageTrashCollected);
    }
  }

  private syncHud(turboActive = false) {
    const activePowers: ActivePowerTimer[] = [];
    (['green', 'blue', 'orange', 'purple'] as PopsicleId[]).forEach((pid) => {
      const rem = this.powers[pid] || 0;
      if (rem > 0) {
        const def = POPSICLE_CATALOG.find((p) => p.id === pid)!;
        activePowers.push({ id: pid, remaining: rem, duration: def.durationSec });
      }
    });

    gameStore.updateHud({
      progress: Phaser.Math.Clamp(this.davi.x / this.finishX, 0, 1),
      activePowers,
      yoyoReady: !this.activeYoyo && this.yoyoCooldown <= 0,
      gliderInfo: {
        speedKmh: Math.round(Math.hypot(this.vx, this.vy) * 0.24),
        turbo: Math.round(this.turbo),
        turboActive,
      },
    });
  }

  private angleLerp(a: number, b: number, t: number): number {
    const diff = Phaser.Math.Angle.Wrap(b - a);
    return Phaser.Math.Angle.Wrap(a + diff * t);
  }

  public update(_time: number, delta: number) {
    if (this.finished) return;
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;

    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      gameStore.onPauseShortcut?.();
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyI)) {
      gameStore.onInventoryShortcut?.();
      return;
    }

    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.yoyoCooldown = Math.max(0, this.yoyoCooldown - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.turboTapTimer = Math.max(0, this.turboTapTimer - dt);
    this.loopCooldown = Math.max(0, this.loopCooldown - dt);

    (['green', 'blue', 'orange', 'purple'] as PopsicleId[]).forEach((pid) => {
      const rem = this.powers[pid] || 0;
      if (rem > 0) this.powers[pid] = Math.max(0, rem - dt);
    });

    const vc = gameStore.virtualControls;
    const up = !!(this.cursors?.up.isDown || this.keyW?.isDown || vc.up);
    const down = !!(this.cursors?.down.isDown || this.keyS?.isDown || vc.down);
    const right = !!(this.cursors?.right.isDown || this.keyD?.isDown || vc.right);
    const left = !!(this.cursors?.left.isDown || this.keyA?.isDown || vc.left);
    const turboHeld = !!(this.keyShift?.isDown || this.keyN?.isDown || vc.nitro || this.turboTapTimer > 0);
    const greenActive = (this.powers.green || 0) > 0;
    const turboActive = (turboHeld && this.turbo > 2) || greenActive;

    // Trigger 360° Acrobatic Loop-de-Loop (Space / Q / E)
    if (Phaser.Input.Keyboard.JustDown(this.keySpace) || Phaser.Input.Keyboard.JustDown(this.keyE)) {
      this.startLoop360(1);
    } else if (Phaser.Input.Keyboard.JustDown(this.keyQ)) {
      this.startLoop360(-1);
    }

    if (turboActive && !greenActive) {
      this.turbo = Math.max(0, this.turbo - 26 * dt);
    } else if (!turboActive) {
      this.turbo = Math.min(100, this.turbo + 14 * dt);
    }

    const inputX = (right ? 1 : 0) - (left ? 1 : 0);
    const inputY = (down ? 1 : 0) - (up ? 1 : 0);
    const maxSpeed = turboActive ? (greenActive ? 490 : 425) : 315;

    if (this.loopTimer > 0) {
      // Active 360° Loop-de-Loop flight path!
      this.loopTimer = Math.max(0, this.loopTimer - dt);
      const t = 1 - this.loopTimer / this.loopDuration;
      const spin = t * Math.PI * 2 * this.loopDir;
      const angle = this.loopStartAngle - spin;
      const loopSpeed = 340;
      this.vx = Math.cos(angle) * loopSpeed * 0.8 + this.loopOriginVx * 0.48;
      this.vy = Math.sin(angle) * loopSpeed * 0.8 + this.loopOriginVy * 0.22;
      this.facingAngle = angle;
      this.davi.rotation = this.facingAngle;
      this.davi.setFlipY(false);
    } else {
      // Free 360° directional flight (fly right, left, up, down, or any diagonal!)
      if (inputX !== 0 || inputY !== 0) {
        const len = Math.hypot(inputX, inputY);
        const nx = inputX / len;
        const ny = inputY / len;
        this.heading = Math.atan2(ny, nx);
        this.vx = Phaser.Math.Linear(this.vx, nx * maxSpeed, Math.min(1, dt * 6.5));
        this.vy = Phaser.Math.Linear(this.vy, ny * maxSpeed, Math.min(1, dt * 6.5));
      } else {
        // Gentle cruise drift along current 360° heading (or soft air drag)
        const cruiseSpeed = turboActive ? maxSpeed * 0.85 : 115;
        const tx = Math.cos(this.heading) * cruiseSpeed;
        const ty = Math.sin(this.heading) * cruiseSpeed + Math.sin(this.elapsed * 2.4) * 14;
        this.vx = Phaser.Math.Linear(this.vx, tx, Math.min(1, dt * 2.4));
        this.vy = Phaser.Math.Linear(this.vy, ty, Math.min(1, dt * 2.8));
      }

      const speed = Math.hypot(this.vx, this.vy);
      if (speed > 24) {
        this.facingAngle = this.angleLerp(this.facingAngle, Math.atan2(this.vy, this.vx), Math.min(1, dt * 11));
      }
      this.davi.rotation = this.facingAngle;
      // Keep Davi upright when flying backward (left side of the 360° circle)
      const facingLeft = Math.abs(Phaser.Math.Angle.Wrap(this.facingAngle)) > Math.PI * 0.52;
      this.davi.setFlipY(facingLeft);
    }

    // Wind Vortex Pull & Spin Hazard
    for (const v of this.vortices) {
      v.angle += dt * 4.5;
      const dist = Phaser.Math.Distance.Between(this.davi.x, this.davi.y, v.x, v.y);
      if (dist < v.radius * 1.45 && dist > 12) {
        const pullAng = Math.atan2(v.y - this.davi.y, v.x - this.davi.x);
        const strength = (1 - dist / (v.radius * 1.45)) * (turboActive || this.loopTimer > 0 ? 110 : 280);
        // Swirl tangent + inward pull
        this.vx += (Math.cos(pullAng) * strength - Math.sin(pullAng) * strength * 0.7) * dt;
        this.vy += (Math.sin(pullAng) * strength + Math.cos(pullAng) * strength * 0.7) * dt;
        if (this.loopTimer <= 0) {
          this.davi.rotation += dt * 4.2 * (1 - dist / (v.radius * 1.45));
        }
      }

      // Draw swirling vortex rings
      v.gfx.clear();
      for (let r = 0; r < 3; r++) {
        const rad = v.radius * (0.38 + r * 0.3);
        const startA = v.angle + r * 1.4;
        v.gfx.lineStyle(4 - r, r === 0 ? 0xe0f2fe : 0x38bdf8, 0.72 - r * 0.16);
        v.gfx.beginPath();
        v.gfx.arc(v.x, v.y, rad, startA, startA + Math.PI * 1.35);
        v.gfx.strokePath();
      }
    }

    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(this.vx, this.vy);

    // Subtle smooth camera look-ahead matching 360° flight vector
    this.lastLookX = Phaser.Math.Linear(this.lastLookX, Phaser.Math.Clamp(-this.vx * 0.42, -165, 165), dt * 3.2);
    this.lastLookY = Phaser.Math.Linear(this.lastLookY, Phaser.Math.Clamp(-this.vy * 0.25, -80, 80), dt * 3.2);
    this.cameras.main.followOffset.set(this.lastLookX, this.lastLookY);

    // Glider sheet animation frame
    if (this.textures.exists('davi_glider_sheet')) {
      this.davi.setFrame(turboActive || this.loopTimer > 0 ? 1 : this.vy > 110 ? 2 : 0);
    }
    this.davi.setAlpha(this.invulnTimer > 0 && this.loopTimer <= 0 && Math.floor(this.invulnTimer * 14) % 2 === 0 ? 0.45 : 1);

    const hasShield = (this.powers.purple || 0) > 0 || this.loopTimer > 0;
    this.shieldRing.setPosition(this.davi.x, this.davi.y).setVisible(hasShield);
    if (hasShield) {
      const col = this.loopTimer > 0 ? 0x38bdf8 : 0xa855f7;
      this.shieldRing.setFillStyle(col, 0.14).setStrokeStyle(4, col, 0.85);
    }

    // Slipstream / loop-de-loop trail
    this.trail.push({
      x: this.davi.x - Math.cos(this.facingAngle) * 32,
      y: this.davi.y - Math.sin(this.facingAngle) * 32,
      life: 0.34,
      maxLife: 0.34,
      turbo: turboActive,
      loop: this.loopTimer > 0,
    });
    this.trailGfx.clear();
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const pt = this.trail[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.trail.splice(i, 1);
        continue;
      }
      if (i > 0) {
        const prev = this.trail[i - 1];
        const ratio = pt.life / pt.maxLife;
        const col = pt.loop ? 0xfacc15 : pt.turbo ? 0x38bdf8 : 0xffffff;
        this.trailGfx.lineStyle(ratio * (pt.loop ? 12 : pt.turbo ? 9 : 6), col, ratio * 0.72);
        this.trailGfx.lineBetween(prev.x, prev.y, pt.x, pt.y);
      }
    }

    // Attack & power hotkeys
    if (
      Phaser.Input.Keyboard.JustDown(this.keyX) ||
      Phaser.Input.Keyboard.JustDown(this.keyZ) ||
      Phaser.Input.Keyboard.JustDown(this.keyJ)
    ) {
      this.firePopsicle();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyC) || Phaser.Input.Keyboard.JustDown(this.keyK)) {
      this.throwYoyo();
    }
    this.hotkeys.forEach((hk, i) => {
      if (Phaser.Input.Keyboard.JustDown(hk)) {
        const pop = POPSICLE_CATALOG[i];
        if (pop) this.activatePopsicle(pop.id);
      }
    });

    // Wind streaks scrolling dynamically with 360° velocity
    for (const ws of this.windStreaks) {
      ws.line.x -= (this.vx * 1.1 + 95 + (turboActive ? 220 : 0)) * ws.speedMult * dt;
      ws.line.alpha = turboActive || this.loopTimer > 0 ? 0.65 : 0.28;
      if (ws.line.x < -140) {
        ws.line.x = 1420;
        ws.line.y = Phaser.Math.Between(70, this.seaY - 50);
      } else if (ws.line.x > 1480) {
        ws.line.x = -120;
        ws.line.y = Phaser.Math.Between(70, this.seaY - 50);
      }
    }

    // Wind Updraft Rings
    for (const wr of this.windRings) {
      if (wr.collected) continue;
      wr.sprite.rotation += dt * 3.0;
      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, wr.sprite.x, wr.sprite.y) < 76) {
        wr.collected = true;
        this.tweens.add({
          targets: wr.sprite,
          scale: 1.8,
          alpha: 0,
          duration: 300,
          onComplete: () => wr.sprite.destroy(),
        });
        this.turbo = Math.min(100, this.turbo + 48);
        this.turboTapTimer = 1.25;
        audioSystem.playPowerBoost();
        gameStore.addPoints(40);
        this.spawnPopup(wr.sprite.x, wr.sprite.y - 24, '+40', '#FDE047');
      }
    }

    // Cliff Pillars & Hanging Stalactite Collisions
    for (const c of this.cliffs) {
      if (Math.abs(this.davi.x - c.x) < c.w * 0.44 + 38) {
        if (!c.hanging && this.davi.y + 30 > c.topY + 12) {
          this.takeDamage();
          this.vy = -210;
        } else if (c.hanging && this.davi.y - 30 < c.bottomY - 12) {
          this.takeDamage();
          this.vy = 210;
        }
      }
    }

    // Sea splash bounce if diving too low
    if (this.davi.y > this.seaY - 48 && this.davi.x < this.finishX - 100) {
      audioSystem.playWaterSplash();
      this.takeDamage();
      this.vy = -240;
    }

    // Chained Spiked Naval Mines (vertical + horizontal swinging)
    const freezeSlow = (this.powers.blue || 0) > 0 ? 0.25 : 1;
    for (const m of this.mines) {
      if (!m.alive) continue;
      const mx = m.baseX + Math.sin(this.elapsed * m.freq * 0.85 * freezeSlow + m.phase) * m.ampX;
      const my = m.baseY + Math.sin(this.elapsed * m.freq * freezeSlow + m.phase) * m.ampY;
      m.sprite.setPosition(mx, my);
      m.chain.clear();
      m.chain.lineStyle(5, 0x334155, 1);
      m.chain.lineBetween(mx, my + 24, m.baseX, this.seaY + 10);

      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, mx, my) < 62) {
        this.destroyMine(m);
        if (this.loopTimer <= 0) {
          this.takeDamage();
        }
      }
    }

    // Patrolling Seagulls
    for (const b of this.birds) {
      if (!b.alive) continue;
      b.x = b.baseX + Math.sin(this.elapsed * b.speed * freezeSlow + b.phase) * b.patrolDist;
      b.y = b.baseY + Math.sin(this.elapsed * 3.2 * freezeSlow + b.phase) * 26;
      const movingRight = Math.cos(this.elapsed * b.speed * freezeSlow + b.phase) >= 0;
      const flap = Math.sin(this.elapsed * 14 + b.phase) * 0.55;
      b.container.setPosition(b.x, b.y);
      b.container.setScale(movingRight ? -1 : 1, 1);
      b.leftWing.rotation = flap;
      b.rightWing.rotation = -flap;

      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, b.x, b.y) < 52) {
        this.defeatBird(b);
        if (this.loopTimer <= 0) {
          this.takeDamage();
        }
      }
    }

    // Thunder Clouds & Periodic Lightning Bolts
    for (const s of this.storms) {
      const cyc = ((this.elapsed + s.cycleOffset) % 3.6);
      s.warning = cyc > 1.9 && cyc <= 2.75;
      s.activeBolt = cyc > 2.75 && cyc <= 3.35;
      s.bolt.clear();

      if (s.warning) {
        const blink = Math.floor(this.elapsed * 16) % 2 === 0;
        if (blink) {
          s.bolt.lineStyle(3, 0xfef08a, 0.55);
          s.bolt.lineBetween(s.x, s.y + 26, s.x, this.seaY);
        }
      } else if (s.activeBolt) {
        s.bolt.lineStyle(9, 0xfef08a, 0.95);
        s.bolt.beginPath();
        s.bolt.moveTo(s.x, s.y + 24);
        let curY = s.y + 24;
        let flip = 1;
        while (curY < this.seaY) {
          curY = Math.min(this.seaY, curY + 56);
          s.bolt.lineTo(s.x + flip * 18, curY);
          flip *= -1;
        }
        s.bolt.strokePath();

        if (Math.abs(this.davi.x - s.x) < 36 && this.davi.y > s.y + 18) {
          this.takeDamage();
        }
      }
    }

    // Coins & Recyclable Trash
    for (const c of this.coins) {
      if (c.collected) continue;
      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, c.sprite.x, c.sprite.y) < 66) {
        c.collected = true;
        c.sprite.destroy();
        if (gameStore.collectCoin(c.id, 1)) {
          gameStore.addPoints(15);
        }
      }
    }
    for (const t of this.trashItems) {
      if (t.collected) continue;
      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, t.sprite.x, t.sprite.y) < 68) {
        t.collected = true;
        t.sprite.destroy();
        const res = gameStore.collectTrash(t.id, t.kind);
        audioSystem.playTrash(t.kind);
        if (res) {
          this.spawnPopup(t.sprite.x, t.sprite.y - 20, `+${res.points}`, '#4ADE80');
        }
      }
    }

    // 360° Projectiles vs Mines & Seagulls
    this.projectiles.getChildren().forEach((obj) => {
      const p = obj as Phaser.Physics.Arcade.Image;
      const life = ((p.getData('life') as number) || 1) - dt;
      p.setData('life', life);
      p.rotation += dt * 12;
      if (life <= 0) {
        p.destroy();
        return;
      }
      for (const m of this.mines) {
        if (!m.alive) continue;
        if (Phaser.Math.Distance.Between(p.x, p.y, m.sprite.x, m.sprite.y) < 48) {
          this.destroyMine(m);
          p.destroy();
          return;
        }
      }
      for (const b of this.birds) {
        if (!b.alive) continue;
        if (Phaser.Math.Distance.Between(p.x, p.y, b.x, b.y) < 44) {
          this.defeatBird(b);
          p.destroy();
          return;
        }
      }
    });

    // Active 360° Super Ioiô
    if (this.activeYoyo) {
      const y = this.activeYoyo;
      y.sprite.rotation += dt * 18;
      y.swirl.rotation -= dt * 12;
      if (y.phase === 'out') {
        y.sprite.x += y.vx * dt;
        y.sprite.y += y.vy * dt;
        y.timer -= dt;
        if (y.timer <= 0) y.phase = 'return';
      } else {
        const ang = Phaser.Math.Angle.Between(y.sprite.x, y.sprite.y, this.davi.x, this.davi.y);
        y.sprite.x += Math.cos(ang) * 780 * dt;
        y.sprite.y += Math.sin(ang) * 780 * dt;
        if (Phaser.Math.Distance.Between(y.sprite.x, y.sprite.y, this.davi.x, this.davi.y) < 46) {
          y.sprite.destroy();
          y.swirl.destroy();
          y.stringGfx.destroy();
          this.activeYoyo = null;
        }
      }
      if (this.activeYoyo) {
        y.swirl.setPosition(y.sprite.x, y.sprite.y);
        y.stringGfx.clear();
        y.stringGfx.lineStyle(3, 0x38bdf8, 0.85);
        y.stringGfx.lineBetween(this.davi.x, this.davi.y, y.sprite.x, y.sprite.y);
        for (const m of this.mines) {
          if (!m.alive) continue;
          if (Phaser.Math.Distance.Between(y.sprite.x, y.sprite.y, m.sprite.x, m.sprite.y) < 62) {
            this.destroyMine(m);
          }
        }
        for (const b of this.birds) {
          if (!b.alive) continue;
          if (Phaser.Math.Distance.Between(y.sprite.x, y.sprite.y, b.x, b.y) < 56) {
            this.defeatBird(b);
          }
        }
      }
    }

    // Check Finish Landing Arch
    if (this.davi.x >= this.finishX + 60) {
      this.finished = true;
      body.setVelocity(0, 0);
      audioSystem.setTheme('victory');
      audioSystem.playVictory();
      gameStore.addPoints(200);
      const summary = gameStore.completeStage(9, LEVELS[8].title);
      gameStore.onStageCompleted?.(summary);
      return;
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.syncHud(turboActive);
    }
  }
}
