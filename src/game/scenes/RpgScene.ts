import Phaser from 'phaser';
import {
  ActivePowerTimer,
  CrabKind,
  LEVELS,
  POPSICLE_CATALOG,
  PopsicleId,
  TRASH_POINTS,
  TrashKind,
} from '../../types/game';
import { generateAllGameSprites } from '../config/spriteFactory';
import { audioSystem } from '../systems/audioSystem';
import { GameCommand, gameStore } from '../systems/store';

const WORLD_W = 1800;
const WORLD_H = 1400;

interface RpgEnemy {
  id: number;
  sprite: Phaser.Physics.Arcade.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  label: Phaser.GameObjects.Text;
  hpBg: Phaser.GameObjects.Rectangle;
  hpFill: Phaser.GameObjects.Rectangle;
  kind: CrabKind;
  name: string;
  rpgLevel: number;
  hp: number;
  maxHp: number;
  speed: number;
  xpReward: number;
  homeX: number;
  homeY: number;
  alive: boolean;
  frozenTimer: number;
  hurtTimer: number;
  attackCooldown: number;
  isBoss: boolean;
}

interface RpgChest {
  id: number;
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Image;
  opened: boolean;
}

interface RpgTrash {
  id: string;
  kind: TrashKind;
  sprite: Phaser.GameObjects.Image;
  collected: boolean;
}

interface RpgCoin {
  id: string;
  sprite: Phaser.GameObjects.Image;
  collected: boolean;
}

export class RpgScene extends Phaser.Scene {
  private davi!: Phaser.Physics.Arcade.Sprite;
  private daviShadow!: Phaser.GameObjects.Ellipse;
  private targetRing!: Phaser.GameObjects.Ellipse;
  private aimArrow!: Phaser.GameObjects.Triangle;
  private shieldRing!: Phaser.GameObjects.Arc;
  private daviSpeed = 245;

  // 360° aim direction & mouse tracking state
  private aimAngle = Math.PI / 2; // Start facing Front (South = +90°)
  private aimX = 0;
  private aimY = 1;
  private mouseAimTimer = 0;
  private attackFaceTimer = 0;
  private walkAnimPhase = 0;
  private hasTurnSheet = false;
  private hasTurnWalkSheet = false;

  // RPG Progression & Stats
  private rpgLevel = 1;
  private xp = 0;
  private xpNext = 100;
  private rpgHp = 100;
  private rpgMaxHp = 100;
  private mp = 80;
  private maxMp = 80;

  // World entities
  private blockers!: Phaser.Physics.Arcade.StaticGroup;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private enemyOrbs!: Phaser.Physics.Arcade.Group;
  private enemies: RpgEnemy[] = [];
  private chests: RpgChest[] = [];
  private trashes: RpgTrash[] = [];
  private coins: RpgCoin[] = [];
  private vendorSprite!: Phaser.GameObjects.Sprite;
  private vendorExcl!: Phaser.GameObjects.Container;
  private questTalked = false;
  private bossDefeated = false;
  private lighthousePortal!: Phaser.GameObjects.Container;
  private portalActive = false;

  // Super Ioiô boomerang
  private yoyoCooldown = 0;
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

  // Controls
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyX!: Phaser.Input.Keyboard.Key;
  private keyZ!: Phaser.Input.Keyboard.Key;
  private keyJ!: Phaser.Input.Keyboard.Key;
  private keyC!: Phaser.Input.Keyboard.Key;
  private keyK!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private keyI!: Phaser.Input.Keyboard.Key;
  private hotkeys: Phaser.Input.Keyboard.Key[] = [];

  private powers: Partial<Record<PopsicleId, number>> = {};
  private fireCooldown = 0;
  private invulnTimer = 0;
  private damageTaken = 0;
  private levelFinished = false;
  private hudSyncTimer = 0;
  private unsubCmd: (() => void) | null = null;

  constructor() {
    super('RpgScene');
  }

  public create() {
    generateAllGameSprites(this);
    this.ensureRpgTextures();

    // Reset runtime state on scene start/restart
    this.enemies = [];
    this.chests = [];
    this.trashes = [];
    this.coins = [];
    this.powers = {};
    this.rpgLevel = 1;
    this.xp = 0;
    this.xpNext = 100;
    this.rpgHp = 100;
    this.rpgMaxHp = 100;
    this.mp = 80;
    this.maxMp = 80;
    this.questTalked = false;
    this.bossDefeated = false;
    this.portalActive = false;
    this.activeYoyo = null;
    this.yoyoCooldown = 0;
    this.fireCooldown = 0;
    this.invulnTimer = 0;
    this.damageTaken = 0;
    this.levelFinished = false;
    this.hudSyncTimer = 0;
    this.aimAngle = Math.PI / 2;
    this.aimX = 0;
    this.aimY = 1;
    this.mouseAimTimer = 0;
    this.attackFaceTimer = 0;
    this.walkAnimPhase = 0;
    this.hasTurnSheet = this.textures.exists('davi_turn_sheet');
    this.hasTurnWalkSheet =
      this.textures.exists('davi_turn_walk_sheet') && this.anims.exists('davi_walk_front');

    if (!this.anims.exists('davi_front')) {
      this.anims.create({
        key: 'davi_front',
        frames: [{ key: 'davi_sheet', frame: 10 }],
        frameRate: 1,
      });
    }

    // Top-down RPG: zero world gravity
    this.physics.world.setBounds(96, 96, WORLD_W - 192, WORLD_H - 192);
    this.physics.world.gravity.set(0, 0);

    const meta = LEVELS[7]; // Fase 8
    gameStore.beginLevelRun(8, meta.title, 8);
    audioSystem.setTheme(meta.music);
    gameStore.showToast('Modo RPG! Fale com o Sorveteiro (!) e explore a ilha!', 'eco');

    // Ground painted tropical island map
    this.add.image(0, 0, 'rpg_island_map').setOrigin(0, 0).setDepth(0);

    this.blockers = this.physics.add.staticGroup();
    this.buildScenery();
    this.buildPlayer();
    this.buildNpcAndChests();
    this.buildCollectibles();
    this.buildEnemies();
    this.buildLighthouseGoal();

    this.projectiles = this.physics.add.group({ allowGravity: false });
    this.enemyOrbs = this.physics.add.group({ allowGravity: false });

    this.physics.add.collider(this.davi, this.blockers);
    this.physics.add.collider(this.projectiles, this.blockers, (proj) => {
      proj.destroy();
    });

    // Smooth RPG camera
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.startFollow(this.davi, true, 0.1, 0.1);
    this.cameras.main.setZoom(1);

    this.bindInputs();
    this.syncRpgHud();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.physics?.world?.gravity?.set(0, 1180);
      this.unsubCmd?.();
      this.unsubCmd = null;
    });
  }

  private ensureRpgTextures() {
    if (!this.textures.exists('rpg_island_map')) {
      const c = document.createElement('canvas');
      c.width = WORLD_W;
      c.height = WORLD_H;
      const ctx = c.getContext('2d')!;

      // Deep turquoise ocean around entire island
      const seaGrad = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
      seaGrad.addColorStop(0, '#0284C7');
      seaGrad.addColorStop(0.5, '#0EA5E9');
      seaGrad.addColorStop(1, '#0369A1');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Gentle ocean wave highlights
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.35)';
      ctx.lineWidth = 4;
      for (let y = 40; y < WORLD_H; y += 78) {
        for (let x = 40; x < WORLD_W; x += 140) {
          ctx.beginPath();
          ctx.arc(x + (y % 80), y, 26, 0.1 * Math.PI, 0.9 * Math.PI);
          ctx.stroke();
        }
      }

      // Outer white seafoam shoreline ring
      ctx.fillStyle = '#BAE6FD';
      ctx.beginPath();
      ctx.roundRect(78, 78, WORLD_W - 156, WORLD_H - 156, 175);
      ctx.fill();

      // Golden tropical sandy island
      const sandGrad = ctx.createRadialGradient(WORLD_W * 0.5, WORLD_H * 0.5, 180, WORLD_W * 0.5, WORLD_H * 0.5, 920);
      sandGrad.addColorStop(0, '#FDE68A');
      sandGrad.addColorStop(0.7, '#FCD34D');
      sandGrad.addColorStop(1, '#F59E0B');
      ctx.fillStyle = sandGrad;
      ctx.beginPath();
      ctx.roundRect(104, 104, WORLD_W - 208, WORLD_H - 208, 150);
      ctx.fill();

      // Lush grassy patches (southwest village + central grove + northeast plateau)
      const drawGrassZone = (gx: number, gy: number, gw: number, gh: number, r: number) => {
        ctx.fillStyle = '#4ADE80';
        ctx.beginPath();
        ctx.roundRect(gx, gy, gw, gh, r);
        ctx.fill();
        ctx.strokeStyle = '#16A34A';
        ctx.lineWidth = 6;
        ctx.stroke();
      };
      drawGrassZone(175, 720, 440, 420, 65);
      drawGrassZone(690, 440, 410, 320, 75);
      drawGrassZone(1120, 165, 510, 420, 85);

      // Cobblestone RPG pathways connecting village -> central plaza -> boss/lighthouse arena
      const drawCobblePath = (pts: Array<[number, number]>, width: number) => {
        ctx.save();
        ctx.strokeStyle = '#B49A78';
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();

        ctx.strokeStyle = '#D6C4A8';
        ctx.lineWidth = width - 16;
        ctx.setLineDash([28, 18]);
        ctx.stroke();
        ctx.restore();
      };
      drawCobblePath(
        [
          [340, 1060],
          [560, 960],
          [820, 700],
          [1160, 560],
          [1370, 380],
        ],
        64,
      );
      drawCobblePath(
        [
          [820, 700],
          [860, 1210],
        ],
        52,
      );

      // Wooden pier extending into southern ocean
      ctx.fillStyle = '#92400E';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 5;
      ctx.fillRect(805, 1185, 110, 175);
      ctx.strokeRect(805, 1185, 110, 175);
      for (let py = 1200; py < 1350; py += 24) {
        ctx.beginPath();
        ctx.moveTo(805, py);
        ctx.lineTo(915, py);
        ctx.stroke();
      }

      // Boss Arena sacred stone circle in northeast
      ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(1365, 405, 165, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Subtle scattered sand pebbles
      ctx.fillStyle = 'rgba(180, 83, 9, 0.22)';
      for (let i = 0; i < 85; i++) {
        const px = 160 + ((i * 193) % (WORLD_W - 320));
        const py = 160 + ((i * 317) % (WORLD_H - 320));
        ctx.beginPath();
        ctx.ellipse(px, py, 7 + (i % 6), 4 + (i % 4), 0, 0, Math.PI * 2);
        ctx.fill();
      }

      this.textures.addCanvas('rpg_island_map', c);
    }

    if (!this.textures.exists('rpg_house')) {
      const c = document.createElement('canvas');
      c.width = 210;
      c.height = 190;
      const ctx = c.getContext('2d')!;
      ctx.lineJoin = 'round';
      // Walls
      ctx.fillStyle = '#FFFBEB';
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(22, 82, 166, 94, 10);
      ctx.fill();
      ctx.stroke();
      // Blue door & windows
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(84, 118, 42, 58);
      ctx.strokeRect(84, 118, 42, 58);
      ctx.fillStyle = '#60A5FA';
      ctx.fillRect(36, 114, 34, 32);
      ctx.strokeRect(36, 114, 34, 32);
      ctx.fillRect(140, 114, 34, 32);
      ctx.strokeRect(140, 114, 34, 32);
      // Red terracotta roof
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.moveTo(8, 92);
      ctx.lineTo(105, 16);
      ctx.lineTo(202, 92);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Chimney
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(145, 24, 24, 36);
      ctx.strokeRect(145, 24, 24, 36);
      this.textures.addCanvas('rpg_house', c);
    }

    if (!this.textures.exists('rpg_lighthouse')) {
      const c = document.createElement('canvas');
      c.width = 140;
      c.height = 220;
      const ctx = c.getContext('2d')!;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 5;
      // Striped red & white tower
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.moveTo(42, 206);
      ctx.lineTo(54, 62);
      ctx.lineTo(86, 62);
      ctx.lineTo(98, 206);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(46, 140, 48, 28);
      ctx.fillRect(51, 86, 38, 24);
      // Lantern glass & dome
      ctx.fillStyle = '#FDE047';
      ctx.fillRect(50, 34, 40, 28);
      ctx.strokeRect(50, 34, 40, 28);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(44, 34);
      ctx.lineTo(70, 10);
      ctx.lineTo(96, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.textures.addCanvas('rpg_lighthouse', c);
    }

    if (!this.textures.exists('rpg_chest_closed')) {
      const drawChest = (open: boolean) => {
        const c = document.createElement('canvas');
        c.width = 72;
        c.height = 68;
        const ctx = c.getContext('2d')!;
        ctx.strokeStyle = '#451A03';
        ctx.lineWidth = 4;
        ctx.fillStyle = '#B45309';
        ctx.beginPath();
        ctx.roundRect(10, 26, 52, 34, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = open ? '#FACC15' : '#D97706';
        ctx.beginPath();
        ctx.roundRect(8, open ? 10 : 18, 56, 18, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#FDE047';
        ctx.fillRect(31, 32, 10, 12);
        ctx.strokeRect(31, 32, 10, 12);
        return c;
      };
      this.textures.addCanvas('rpg_chest_closed', drawChest(false));
      this.textures.addCanvas('rpg_chest_open', drawChest(true));
    }

    if (!this.textures.exists('rpg_cart')) {
      const c = document.createElement('canvas');
      c.width = 110;
      c.height = 90;
      const ctx = c.getContext('2d')!;
      ctx.strokeStyle = '#451A03';
      ctx.lineWidth = 4;
      // Cart box
      ctx.fillStyle = '#B45309';
      ctx.beginPath();
      ctx.roundRect(14, 24, 78, 42, 8);
      ctx.fill();
      ctx.stroke();
      // Stripes & ice cream awning
      ctx.fillStyle = '#EC4899';
      ctx.fillRect(14, 16, 78, 12);
      ctx.strokeRect(14, 16, 78, 12);
      // Wheels
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.arc(32, 72, 11, 0, Math.PI * 2);
      ctx.arc(74, 72, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      this.textures.addCanvas('rpg_cart', c);
    }
  }

  private addSolidObstacle(x: number, y: number, w: number, h: number) {
    const r = this.add.rectangle(x, y, w, h, 0x000000, 0);
    this.physics.add.existing(r, true);
    this.blockers.add(r);
  }

  private buildScenery() {
    // Beach house in village
    const house = this.add.image(330, 825, 'rpg_house').setDepth(895);
    this.addSolidObstacle(house.x, house.y + 35, 164, 90);

    // Recycling sign beside village path
    if (this.textures.exists('sign_recycle')) {
      const sign = this.add.image(205, 920, 'sign_recycle').setScale(0.75).setDepth(920);
      this.addSolidObstacle(sign.x, sign.y + 10, 44, 30);
    }

    // Lighthouse at top-right peninsula
    const lh = this.add.image(1495, 225, 'rpg_lighthouse').setDepth(280);
    this.addSolidObstacle(lh.x, lh.y + 72, 68, 48);

    // Tropical palm trees framing the island
    const palmSpots: Array<[number, number]> = [
      [185, 760],
      [475, 745],
      [230, 1135],
      [635, 1140],
      [685, 455],
      [1055, 470],
      [1155, 225],
      [1585, 510],
      [1555, 955],
      [1235, 1085],
    ];
    for (const [px, py] of palmSpots) {
      if (this.textures.exists('palm_tree_tex')) {
        this.add.image(px, py - 55, 'palm_tree_tex').setScale(0.72).setDepth(py);
      }
      this.addSolidObstacle(px, py, 36, 26);
    }

    // Decorative bushes & flowers (walkable ambience)
    const bushSpots: Array<[number, number]> = [
      [245, 985],
      [445, 985],
      [740, 610],
      [980, 660],
      [1220, 520],
      [1480, 690],
      [1080, 960],
    ];
    for (const [bx, by] of bushSpots) {
      if (this.textures.exists('prop_bush')) {
        this.add.image(bx, by, 'prop_bush').setScale(0.75).setDepth(by - 5);
      }
      if (this.textures.exists('prop_hibiscus')) {
        this.add.image(bx + 36, by + 16, 'prop_hibiscus').setScale(0.65).setDepth(by);
      }
    }
  }

  private buildPlayer() {
    this.daviShadow = this.add.ellipse(340, 1045, 48, 20, 0x000000, 0.28).setDepth(1038);
    this.targetRing = this.add.ellipse(340, 1045, 64, 30, 0xfacc15, 0.14).setDepth(1039);
    this.targetRing.setStrokeStyle(3.5, 0xfacc15, 0.92);
    this.aimArrow = this.add
      .triangle(340, 1045, 0, -9, 14, 0, 0, 9, 0xfde047, 0.98)
      .setStrokeStyle(2.2, 0x451a03)
      .setDepth(1041);

    this.davi = this.physics.add.sprite(340, 1015, this.hasTurnSheet ? 'davi_turn_sheet' : 'davi_sheet', 0);
    this.davi.setScale(0.62);
    this.davi.setCollideWorldBounds(true);
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setSize(48, 42);
    body.setOffset(40, 110);
    this.davi.setFlipX(false);
    this.apply360Facing(false, 1, 0);

    this.shieldRing = this.add.circle(340, 1015, 48, 0xa855f7, 0.16).setVisible(false);
    this.shieldRing.setStrokeStyle(3.5, 0xd8b4fe, 0.9);
  }

  private buildNpcAndChests() {
    // Ice Cream Cart + Vendor NPC
    this.add.image(505, 920, 'rpg_cart').setDepth(920);
    this.addSolidObstacle(505, 928, 86, 48);

    this.vendorSprite = this.add.sprite(445, 895, 'vendor_sheet', 0).setScale(0.56).setDepth(915);
    if (this.anims.exists('vendor_wave')) {
      this.vendorSprite.play('vendor_wave');
    }

    // Floating golden "!" Quest Marker above Vendor
    const bg = this.add.circle(0, 0, 19, 0xfacc15).setStrokeStyle(3, 0x451a03);
    const txt = this.add
      .text(0, 0, '!', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#451A03',
      })
      .setOrigin(0.5);
    this.vendorExcl = this.add.container(445, 815, [bg, txt]).setDepth(2000);
    this.tweens.add({
      targets: this.vendorExcl,
      y: 803,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 3 Treasure Chests across the island
    const chestCoords: Array<[number, number]> = [
      [195, 1060],
      [860, 1295],
      [1545, 875],
    ];
    chestCoords.forEach(([cx, cy], idx) => {
      const sprite = this.add.image(cx, cy, 'rpg_chest_closed').setScale(0.9).setDepth(cy);
      this.chests.push({ id: idx, x: cx, y: cy, sprite, opened: false });
    });
  }

  private buildCollectibles() {
    const trashSpecs: Array<{ kind: TrashKind; x: number; y: number }> = [
      { kind: 'bottle', x: 250, y: 1125 },
      { kind: 'cap', x: 640, y: 985 },
      { kind: 'straw', x: 755, y: 1165 },
      { kind: 'bottle', x: 970, y: 1085 },
      { kind: 'cap', x: 1140, y: 815 },
      { kind: 'straw', x: 1445, y: 980 },
      { kind: 'bottle', x: 945, y: 470 },
      { kind: 'cap', x: 1215, y: 315 },
    ];
    trashSpecs.forEach((ts, idx) => {
      const sprite = this.add.image(ts.x, ts.y, `trash_${ts.kind}`).setScale(0.95).setDepth(ts.y);
      this.tweens.add({
        targets: sprite,
        y: ts.y - 6,
        duration: 850 + idx * 70,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.trashes.push({ id: `rpg_trash_${idx}`, kind: ts.kind, sprite, collected: false });
    });

    // 18 Star Coins scattered along island trails
    for (let i = 0; i < 18; i++) {
      const x = 310 + ((i * 157) % 1240);
      const y = 240 + ((i * 223) % 940);
      const sprite = this.add.image(x, y, 'coin').setScale(0.85).setDepth(y);
      this.coins.push({ id: `rpg_coin_${i}`, sprite, collected: false });
    }
  }

  private buildEnemies() {
    const specs: Array<{
      kind: CrabKind;
      name: string;
      rpgLevel: number;
      hp: number;
      speed: number;
      xp: number;
      x: number;
      y: number;
      isBoss?: boolean;
    }> = [
      { kind: 'red', name: 'Caranguejo', rpgLevel: 2, hp: 36, speed: 64, xp: 30, x: 645, y: 830 },
      { kind: 'red', name: 'Caranguejo', rpgLevel: 3, hp: 44, speed: 70, xp: 35, x: 960, y: 920 },
      { kind: 'blue', name: 'Siri Veloz', rpgLevel: 4, hp: 52, speed: 105, xp: 45, x: 835, y: 580 },
      { kind: 'blue', name: 'Siri Veloz', rpgLevel: 5, hp: 58, speed: 110, xp: 50, x: 1275, y: 820 },
      { kind: 'giant', name: 'Guardião', rpgLevel: 6, hp: 90, speed: 58, xp: 75, x: 1125, y: 515 },
      {
        kind: 'boss',
        name: 'Rei Caranguejo',
        rpgLevel: 10,
        hp: 220,
        speed: 78,
        xp: 160,
        x: 1365,
        y: 405,
        isBoss: true,
      },
    ];

    specs.forEach((s, idx) => {
      const shadow = this.add.ellipse(s.x, s.y + 18, s.isBoss ? 110 : 54, s.isBoss ? 34 : 18, 0x000000, 0.28);
      const sprite = this.physics.add.sprite(s.x, s.y, `crab_${s.kind}`, 0);
      const sc = s.isBoss ? 1.18 : s.kind === 'giant' ? 0.88 : 0.62;
      sprite.setScale(sc);
      sprite.setCollideWorldBounds(true);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setSize(76, 56);
      body.setOffset(30, 46);
      if (this.anims.exists(`crab_${s.kind}_walk`)) {
        sprite.play(`crab_${s.kind}_walk`);
      }

      const barW = s.isBoss ? 118 : 60;
      const label = this.add
        .text(s.x, s.y - (s.isBoss ? 78 : 48), `${s.name} Nv.${s.rpgLevel}`, {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: s.isBoss ? '14px' : '11px',
          fontStyle: 'bold',
          color: s.isBoss ? '#FDE047' : '#FFFFFF',
          stroke: '#071A38',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(2100);

      const hpBg = this.add.rectangle(s.x, s.y - (s.isBoss ? 60 : 34), barW, 8, 0x0f172a, 0.9).setDepth(2100);
      hpBg.setStrokeStyle(1.5, 0xffffff, 0.7);
      const hpFill = this.add
        .rectangle(s.x - barW / 2, s.y - (s.isBoss ? 60 : 34), barW, 6, s.isBoss ? 0xf43f5e : 0xef4444)
        .setOrigin(0, 0.5)
        .setDepth(2101);

      this.physics.add.collider(sprite, this.blockers);

      this.enemies.push({
        id: idx,
        sprite,
        shadow,
        label,
        hpBg,
        hpFill,
        kind: s.kind,
        name: s.name,
        rpgLevel: s.rpgLevel,
        hp: s.hp,
        maxHp: s.hp,
        speed: s.speed,
        xpReward: s.xp,
        homeX: s.x,
        homeY: s.y,
        alive: true,
        frozenTimer: 0,
        hurtTimer: 0,
        attackCooldown: 1.5,
        isBoss: !!s.isBoss,
      });
    });
  }

  private buildLighthouseGoal() {
    const ring = this.add.circle(0, 0, 52, 0xfacc15, 0.25).setStrokeStyle(4, 0xfef08a);
    const portal = this.textures.exists('portal_tex')
      ? this.add.image(0, 0, 'portal_tex').setScale(0.75)
      : this.add.circle(0, 0, 32, 0x38bdf8, 0.85);
    const label = this.add
      .text(0, -68, 'FAROL DA VITÓRIA', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#FEF08A',
        stroke: '#071A38',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.lighthousePortal = this.add.container(1495, 340, [ring, portal, label]).setDepth(345);
    this.lighthousePortal.setVisible(false);
  }

  private bindInputs() {
    const kb = this.input.keyboard;
    if (kb) {
      this.cursors = kb.createCursorKeys();
      this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
      this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
      this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
      this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
      this.keyX = kb.addKey(Phaser.Input.Keyboard.KeyCodes.X);
      this.keyZ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
      this.keyJ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.J);
      this.keyC = kb.addKey(Phaser.Input.Keyboard.KeyCodes.C);
      this.keyK = kb.addKey(Phaser.Input.Keyboard.KeyCodes.K);
      this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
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

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (this.levelFinished || !this.davi) return;
      const worldPt = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
      const dx = worldPt.x - this.davi.x;
      const dy = worldPt.y - this.davi.y;
      if (Math.hypot(dx, dy) > 14) {
        this.aimAngle = Math.atan2(dy, dx);
        this.aimX = Math.cos(this.aimAngle);
        this.aimY = Math.sin(this.aimAngle);
        this.mouseAimTimer = 2.4;
      }
    });

    this.unsubCmd = gameStore.onCommand((cmd: GameCommand) => {
      if (this.levelFinished) return;
      if (cmd.type === 'TRIGGER_ATTACK') this.firePopsicle();
      else if (cmd.type === 'TRIGGER_YOYO') this.throwYoyo();
      else if (cmd.type === 'TRIGGER_INTERACT') this.handleInteract();
      else if (cmd.type === 'ACTIVATE_POPSICLE') this.activatePopsicle(cmd.popsicleId);
    });
  }

  private getAimVector(): { vx: number; vy: number } {
    // If player is actively aiming with the mouse, fire directly along the 360° mouse vector
    if (this.mouseAimTimer > 0) {
      return { vx: Math.cos(this.aimAngle), vy: Math.sin(this.aimAngle) };
    }
    // Otherwise soft auto-aim toward closest living crab within 270px for smooth touch/key combat
    let bestEnemy: RpgEnemy | null = null;
    let bestDist = 270;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Phaser.Math.Distance.Between(this.davi.x, this.davi.y, e.sprite.x, e.sprite.y);
      if (d < bestDist) {
        bestDist = d;
        bestEnemy = e;
      }
    }
    if (bestEnemy) {
      const ang = Phaser.Math.Angle.Between(this.davi.x, this.davi.y, bestEnemy.sprite.x, bestEnemy.sprite.y);
      this.aimAngle = ang;
      return { vx: Math.cos(ang), vy: Math.sin(ang) };
    }
    return { vx: Math.cos(this.aimAngle), vy: Math.sin(this.aimAngle) };
  }

  /**
   * Maps continuous 360° `aimAngle` to the 4 turnaround views extracted from `Davi2_2224cd57.jpg`:
   *   0: Front (South), 1: 3/4 Front-Right/Left (SE/SW), 2: Side-Right/Left (E/W), 3: Back (N/NE/NW)
   * Uses `davi_walk`/`davi_run` for pure horizontal motion and lively bob/lean for vertical/diagonal movement.
   */
  private apply360Facing(isMoving: boolean, haste: number, attackPunch = 0) {
    const deg = Phaser.Math.RadToDeg(this.aimAngle);
    const scaleBase = 0.62 * (1 + attackPunch);

    // Pure side/east/west running uses the crisp Row 0 animated run cycle
    const isEast = deg >= -22.5 && deg < 22.5;
    const isWest = deg >= 157.5 || deg < -157.5;
    if (isMoving && (isEast || isWest) && attackPunch === 0) {
      this.davi.setRotation(0);
      this.davi.setScale(scaleBase);
      this.davi.setFlipX(isWest);
      const runKey = haste > 1 ? 'davi_run' : 'davi_walk';
      if (this.davi.anims.currentAnim?.key !== runKey) {
        this.davi.play(runKey, true);
      }
      this.davi.anims.timeScale = 1;
      return;
    }

    let frame = 0;
    let flipX = false;
    let lean = 0;
    let walkAnimKey: 'davi_walk_front' | 'davi_walk_diag' | 'davi_walk_back' = 'davi_walk_front';

    if (deg >= 67.5 && deg < 112.5) {
      // South — Straight Front
      frame = 0;
      flipX = false;
      walkAnimKey = 'davi_walk_front';
    } else if (deg >= 22.5 && deg < 67.5) {
      // South-East — 3/4 Front-Right
      frame = 1;
      flipX = false;
      walkAnimKey = 'davi_walk_diag';
    } else if (deg >= -22.5 && deg < 22.5) {
      // East — Side-Right
      frame = 2;
      flipX = false;
      walkAnimKey = 'davi_walk_diag';
    } else if (deg >= -67.5 && deg < -22.5) {
      // North-East — Back angled right
      frame = 3;
      flipX = false;
      lean = 0.06;
      walkAnimKey = 'davi_walk_back';
    } else if (deg >= -112.5 && deg < -67.5) {
      // North — Straight Back
      frame = 3;
      flipX = false;
      walkAnimKey = 'davi_walk_back';
    } else if (deg >= -157.5 && deg < -112.5) {
      // North-West — Back angled left
      frame = 3;
      flipX = true;
      lean = -0.06;
      walkAnimKey = 'davi_walk_back';
    } else if (deg >= 157.5 || deg < -157.5) {
      // West — Side-Left (mirrored)
      frame = 2;
      flipX = true;
      walkAnimKey = 'davi_walk_diag';
    } else {
      // South-West — 3/4 Front-Left (mirrored)
      frame = 1;
      flipX = true;
      walkAnimKey = 'davi_walk_diag';
    }

    // Play genuine 4-frame arm-and-leg animated walk cycle while walking
    if (isMoving && attackPunch === 0 && this.hasTurnWalkSheet) {
      this.davi.setFlipX(flipX);
      this.davi.setScale(scaleBase);
      this.davi.setRotation(lean);
      this.davi.anims.timeScale = haste > 1 ? 1.45 : 1.0;
      if (this.davi.anims.currentAnim?.key !== walkAnimKey) {
        this.davi.play(walkAnimKey, true);
      }
      return;
    }

    // Idle or attack punch: display crisp static turnaround frame
    this.davi.anims.stop();
    this.davi.anims.timeScale = 1;
    if (this.hasTurnSheet) {
      this.davi.setTexture('davi_turn_sheet');
      this.davi.setFrame(frame);
      this.davi.setFlipX(flipX);
      this.davi.setScale(scaleBase);
      this.davi.setRotation(lean);
    } else {
      this.davi.setTexture('davi_sheet', 10);
      this.davi.setFlipX(false);
      this.davi.setScale(scaleBase);
      this.davi.setRotation(0);
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color = '#FEF08A') {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color,
        stroke: '#071A38',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(2400);
    this.tweens.add({
      targets: t,
      y: y - 34,
      alpha: 0,
      duration: 850,
      onComplete: () => t.destroy(),
    });
  }

  private gainXp(amount: number) {
    this.xp += amount;
    this.spawnFloatingText(this.davi.x, this.davi.y - 52, `+${amount} XP`, '#A3E635');
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.rpgLevel += 1;
      this.xpNext = Math.round(this.xpNext * 1.35);
      this.rpgMaxHp += 20;
      this.rpgHp = this.rpgMaxHp;
      this.maxMp += 15;
      this.mp = this.maxMp;
      audioSystem.playCheckpoint();
      this.spawnFloatingText(this.davi.x, this.davi.y - 78, `SUBIU PARA Nv.${this.rpgLevel}!`, '#FACC15');
      gameStore.showToast(`Subiu de Nível! Agora você é Nv.${this.rpgLevel}!`, 'gold');
    }
    this.syncHudHp();
  }

  private syncHudHp() {
    const hearts = Math.max(0, Math.min(5, Math.ceil((this.rpgHp / this.rpgMaxHp) * 5)));
    gameStore.updateHud({ hp: hearts, damageTaken: this.damageTaken });
  }

  private firePopsicle() {
    if (this.fireCooldown > 0 || this.levelFinished) return;
    this.fireCooldown = 0.28;
    const superAtk = (this.powers.orange || 0) > 0;
    const { vx, vy } = this.getAimVector();
    this.aimX = vx;
    this.aimY = vy;
    this.aimAngle = Math.atan2(vy, vx);
    const key = superAtk ? 'popsicle_orange' : 'popsicle_red';
    const proj = this.projectiles.create(
      this.davi.x + vx * 24,
      this.davi.y + vy * 24,
      this.textures.exists(key) ? key : 'coin',
    ) as Phaser.Physics.Arcade.Image;
    proj.setScale(superAtk ? 1.1 : 0.85).setDepth(2050);
    proj.setVelocity(vx * 560, vy * 560);
    proj.setData('dmg', (18 + this.rpgLevel * 4) * (superAtk ? 2 : 1));
    proj.setData('life', 1.1);
    this.attackFaceTimer = 0.22;
    this.apply360Facing(false, 1, 0.08);
    audioSystem.playThrowPopsicle();
  }

  private throwYoyo() {
    if (this.activeYoyo || this.yoyoCooldown > 0 || this.levelFinished) return;
    if (this.mp < 15) {
      gameStore.showToast('MP insuficiente para Super Ioiô!', 'warn');
      return;
    }
    this.mp -= 15;
    this.yoyoCooldown = 0.9;
    const { vx, vy } = this.getAimVector();
    this.aimX = vx;
    this.aimY = vy;
    this.aimAngle = Math.atan2(vy, vx);
    this.attackFaceTimer = 0.26;
    this.apply360Facing(false, 1, 0.09);
    const tex = this.textures.exists('yoyo_tex') ? 'yoyo_tex' : 'coin';
    const swirlTex = this.textures.exists('yoyo_swirl') ? 'yoyo_swirl' : tex;
    const sprite = this.add.image(this.davi.x, this.davi.y, tex).setScale(0.95).setDepth(2060);
    const swirl = this.add.image(this.davi.x, this.davi.y, swirlTex).setScale(0.85).setAlpha(0.75).setDepth(2059);
    const stringGfx = this.add.graphics().setDepth(2058);

    this.activeYoyo = {
      sprite,
      swirl,
      stringGfx,
      phase: 'out',
      timer: 0.42,
      vx: vx * 520,
      vy: vy * 520,
      hitIds: new Set<number>(),
    };
    audioSystem.playThrowPopsicle();
  }

  private activatePopsicle(id: PopsicleId) {
    if (this.levelFinished) return;
    if (!gameStore.consumePopsicle(id)) {
      gameStore.showToast('Sem este picolé na mochila!', 'warn');
      return;
    }
    const def = POPSICLE_CATALOG.find((p) => p.id === id);
    if (!def) return;

    if (id === 'red') {
      let hits = 0;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, e.sprite.x, e.sprite.y) < 320) {
          this.damageEnemy(e, 45 + this.rpgLevel * 5);
          hits++;
        }
      }
      this.cameras.main.shake(220, 0.01);
      audioSystem.playExplosion();
      gameStore.showToast(
        hits > 0 ? `Explosão atingiu ${hits} inimigos!` : 'Onda explosiva ativada!',
        'power',
      );
      return;
    }

    this.powers[id] = def.durationSec;
    if (id === 'blue') {
      for (const e of this.enemies) {
        if (e.alive) e.frozenTimer = 4.5;
      }
      audioSystem.playFreeze();
    } else {
      audioSystem.playPowerBoost();
    }
    if (id === 'green') {
      this.rpgHp = Math.min(this.rpgMaxHp, this.rpgHp + 25);
      this.syncHudHp();
    }
    gameStore.showToast(`${def.powerName} ativado!`, 'power');
  }

  private handleInteract() {
    if (this.levelFinished) return;

    // 1. Ice Cream Vendor NPC
    const distVendor = Phaser.Math.Distance.Between(this.davi.x, this.davi.y, this.vendorSprite.x, this.vendorSprite.y);
    if (distVendor < 115) {
      if (!this.questTalked) {
        this.questTalked = true;
        this.vendorExcl.setVisible(false);
        const granted = gameStore.grantFreePopsicles(2);
        this.gainXp(50);
        gameStore.showToast(
          `Sorveteiro: Ajude a limpar a ilha! (+${granted} Picolés e +50 XP!)`,
          'gold',
        );
      } else {
        this.rpgHp = Math.min(this.rpgMaxHp, this.rpgHp + 35);
        this.mp = Math.min(this.maxMp, this.mp + 35);
        this.syncHudHp();
        audioSystem.playPurchase();
        gameStore.showToast('Sorveteiro restaurou sua energia (+HP/+MP)!', 'eco');
      }
      return;
    }

    // 2. Treasure Chests
    for (const c of this.chests) {
      if (!c.opened && Phaser.Math.Distance.Between(this.davi.x, this.davi.y, c.x, c.y) < 92) {
        this.openChest(c);
        return;
      }
    }

    // 3. Lighthouse Victory Portal
    if (this.portalActive && Phaser.Math.Distance.Between(this.davi.x, this.davi.y, 1495, 340) < 90) {
      this.completeRpgStage();
    }
  }

  private openChest(c: RpgChest) {
    if (c.opened) return;
    c.opened = true;
    c.sprite.setTexture('rpg_chest_open');
    audioSystem.playPurchase();
    gameStore.collectCoin(`rpg_chest_coin_${c.id}`, 8);
    gameStore.addPoints(60);
    this.gainXp(45);
    gameStore.showToast('Baú aberto! +8 moedas e +45 XP!', 'gold');
  }

  private damageEnemy(e: RpgEnemy, dmg: number) {
    if (!e.alive) return;
    e.hp = Math.max(0, e.hp - dmg);
    e.hurtTimer = 0.25;
    e.sprite.setTint(0xffffff);
    this.spawnFloatingText(e.sprite.x, e.sprite.y - 38, `-${dmg}`, '#FB7185');
    audioSystem.playCrabHit();

    if (e.hp <= 0) {
      e.alive = false;
      e.sprite.destroy();
      e.shadow.destroy();
      e.label.destroy();
      e.hpBg.destroy();
      e.hpFill.destroy();

      gameStore.rewardEnemyDefeat(e.isBoss ? 250 : 45, e.isBoss ? 15 : 3);
      this.gainXp(e.xpReward);

      if (e.isBoss) {
        this.bossDefeated = true;
        this.portalActive = true;
        this.lighthousePortal.setVisible(true);
        audioSystem.playCheckpoint();
        gameStore.showToast('Rei Caranguejo derrotado! Entre no Farol da Vitória!', 'gold');
      }
    }
  }

  private damagePlayer(amount: number) {
    if (this.invulnTimer > 0 || (this.powers.purple || 0) > 0 || this.levelFinished) {
      if ((this.powers.purple || 0) > 0) audioSystem.playFreeze();
      return;
    }
    this.rpgHp = Math.max(0, this.rpgHp - amount);
    this.damageTaken++;
    this.invulnTimer = 1.1;
    audioSystem.playPlayerHurt();
    this.cameras.main.shake(150, 0.008);
    this.spawnFloatingText(this.davi.x, this.davi.y - 44, `-${amount}`, '#EF4444');
    this.syncHudHp();

    if (this.rpgHp <= 0) {
      this.levelFinished = true;
      const h = gameStore.getHud();
      gameStore.onGameOver?.(8, h.stageScore, h.stageTrashCollected);
    }
  }

  private completeRpgStage() {
    if (this.levelFinished) return;
    this.levelFinished = true;
    (this.davi.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    this.davi.setScale(0.62);
    this.davi.setRotation(0);
    this.davi.setFlipX(false);
    this.davi.play('davi_victory', true);
    audioSystem.setTheme('victory');
    audioSystem.playVictory();
    gameStore.addPoints(220);
    const meta = LEVELS[7];
    const summary = gameStore.completeStage(8, meta.title);
    gameStore.onStageCompleted?.(summary);
  }

  private syncRpgHud() {
    const trashCollected = this.trashes.filter((t) => t.collected).length;
    let questTitle = 'Missão da Ilha';
    let questProgress = '';
    if (!this.questTalked) {
      questTitle = 'Fale com o Sorveteiro (!)';
      questProgress = 'Vá até a barraca';
    } else if (!this.bossDefeated) {
      questTitle = trashCollected < 8 ? 'Recicle a Praia & Derrote o Rei' : 'Vença o Rei Caranguejo';
      questProgress = `Lixo ${trashCollected}/8`;
    } else {
      questTitle = 'Entre no Farol da Vitória!';
      questProgress = 'Farol aberto!';
    }

    const markers: Array<{ x: number; y: number; kind: 'enemy' | 'boss' | 'trash' | 'npc' | 'chest' }> = [];
    if (!this.questTalked) {
      markers.push({ x: this.vendorSprite.x / WORLD_W, y: this.vendorSprite.y / WORLD_H, kind: 'npc' });
    }
    for (const c of this.chests) {
      if (!c.opened) markers.push({ x: c.x / WORLD_W, y: c.y / WORLD_H, kind: 'chest' });
    }
    for (const t of this.trashes) {
      if (!t.collected) markers.push({ x: t.sprite.x / WORLD_W, y: t.sprite.y / WORLD_H, kind: 'trash' });
    }
    for (const e of this.enemies) {
      if (e.alive) {
        markers.push({ x: e.sprite.x / WORLD_W, y: e.sprite.y / WORLD_H, kind: e.isBoss ? 'boss' : 'enemy' });
      }
    }

    const activePowers: ActivePowerTimer[] = [];
    (['green', 'blue', 'orange', 'purple'] as PopsicleId[]).forEach((pid) => {
      const rem = this.powers[pid] || 0;
      if (rem > 0) {
        const def = POPSICLE_CATALOG.find((p) => p.id === pid)!;
        activePowers.push({ id: pid, remaining: rem, duration: def.durationSec });
      }
    });

    gameStore.updateHud({
      progress: this.bossDefeated ? 1 : trashCollected / 8,
      activePowers,
      yoyoReady: !this.activeYoyo && this.yoyoCooldown <= 0 && this.mp >= 15,
      rpgInfo: {
        level: this.rpgLevel,
        xp: this.xp,
        xpNext: this.xpNext,
        hp: this.rpgHp,
        maxHp: this.rpgMaxHp,
        mp: Math.round(this.mp),
        maxMp: this.maxMp,
        questTitle,
        questProgress,
        playerNormX: this.davi.x / WORLD_W,
        playerNormY: this.davi.y / WORLD_H,
        markers,
      },
    });
  }

  public update(_time: number, delta: number) {
    if (this.levelFinished) return;
    const dt = Math.min(0.05, delta / 1000);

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
    this.attackFaceTimer = Math.max(0, this.attackFaceTimer - dt);
    this.mouseAimTimer = Math.max(0, this.mouseAimTimer - dt);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.mp = Math.min(this.maxMp, this.mp + 6.5 * dt);

    (['green', 'blue', 'orange', 'purple'] as PopsicleId[]).forEach((pid) => {
      const rem = this.powers[pid] || 0;
      if (rem > 0) this.powers[pid] = Math.max(0, rem - dt);
    });

    // 8-way RPG movement
    const vc = gameStore.virtualControls;
    const left = !!(this.cursors?.left.isDown || this.keyA?.isDown || vc.left);
    const right = !!(this.cursors?.right.isDown || this.keyD?.isDown || vc.right);
    const up = !!(this.cursors?.up.isDown || this.keyW?.isDown || vc.up);
    const down = !!(this.cursors?.down.isDown || this.keyS?.isDown || vc.down);

    let mx = (right ? 1 : 0) - (left ? 1 : 0);
    let my = (down ? 1 : 0) - (up ? 1 : 0);
    if (mx !== 0 && my !== 0) {
      mx *= 0.7071;
      my *= 0.7071;
    }

    const isMoving = mx !== 0 || my !== 0;
    const haste = (this.powers.green || 0) > 0 ? 1.4 : 1.0;

    if (isMoving) {
      this.walkAnimPhase += dt * (haste > 1 ? 15 : 10.5);
      // When not actively aiming with the mouse, rotate Davi toward movement direction
      if (this.mouseAimTimer <= 0 && this.attackFaceTimer <= 0) {
        this.aimAngle = Math.atan2(my, mx);
        this.aimX = mx;
        this.aimY = my;
      }
    }

    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(mx * this.daviSpeed * haste, my * this.daviSpeed * haste);

    const punch = this.attackFaceTimer > 0 ? this.attackFaceTimer * 0.36 : 0;
    this.apply360Facing(isMoving, haste, punch);

    this.davi.setDepth(this.davi.y);
    this.davi.setAlpha(this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0 ? 0.45 : 1);
    this.daviShadow.setPosition(this.davi.x, this.davi.y + 38).setDepth(this.davi.y - 2);
    this.targetRing.setPosition(this.davi.x, this.davi.y + 38).setDepth(this.davi.y - 1);
    this.aimArrow
      .setPosition(
        this.davi.x + Math.cos(this.aimAngle) * 44,
        this.davi.y + 38 + Math.sin(this.aimAngle) * 24,
      )
      .setRotation(this.aimAngle)
      .setDepth(this.davi.y + 1);
    this.shieldRing
      .setPosition(this.davi.x, this.davi.y)
      .setDepth(this.davi.y + 2)
      .setVisible((this.powers.purple || 0) > 0);

    // Actions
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
    if (Phaser.Input.Keyboard.JustDown(this.keyE)) {
      this.handleInteract();
    }
    this.hotkeys.forEach((hk, i) => {
      if (Phaser.Input.Keyboard.JustDown(hk)) {
        const pop = POPSICLE_CATALOG[i];
        if (pop) this.activatePopsicle(pop.id);
      }
    });

    // Near interactable prompt
    let nearLabel: string | null = null;
    if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, this.vendorSprite.x, this.vendorSprite.y) < 115) {
      nearLabel = this.questTalked ? 'Pegar Picolé Refrescante (E)' : 'Falar com Sorveteiro (E)';
    } else {
      for (const c of this.chests) {
        if (!c.opened && Phaser.Math.Distance.Between(this.davi.x, this.davi.y, c.x, c.y) < 92) {
          nearLabel = 'Abrir Baú (E)';
          break;
        }
      }
    }
    const curNear = gameStore.getHud().nearInteractable?.label ?? null;
    if (nearLabel !== curNear) {
      gameStore.updateHud({
        nearInteractable: nearLabel ? { kind: 'vendor', label: nearLabel } : null,
      });
    }

    // Collectibles
    for (const t of this.trashes) {
      if (t.collected) continue;
      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, t.sprite.x, t.sprite.y) < 52) {
        t.collected = true;
        t.sprite.destroy();
        const res = gameStore.collectTrash(t.id, t.kind);
        audioSystem.playTrash(t.kind);
        this.gainXp(20);
        if (res) gameStore.showToast(`Reciclado ${TRASH_POINTS[t.kind].label}! +${res.points} pts`, 'eco');
      }
    }
    for (const c of this.coins) {
      if (c.collected) continue;
      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, c.sprite.x, c.sprite.y) < 46) {
        c.collected = true;
        c.sprite.destroy();
        if (gameStore.collectCoin(c.id, 1)) {
          gameStore.addPoints(15);
          this.gainXp(8);
        }
      }
    }

    // Projectiles vs enemies
    this.projectiles.getChildren().forEach((obj) => {
      const p = obj as Phaser.Physics.Arcade.Image;
      const life = ((p.getData('life') as number) || 1) - dt;
      p.setData('life', life);
      p.rotation += dt * 10;
      if (life <= 0) {
        p.destroy();
        return;
      }
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Phaser.Math.Distance.Between(p.x, p.y, e.sprite.x, e.sprite.y) < (e.isBoss ? 58 : 38)) {
          this.damageEnemy(e, (p.getData('dmg') as number) || 18);
          p.destroy();
          return;
        }
      }
    });

    // Enemy orbs vs Davi
    this.enemyOrbs.getChildren().forEach((obj) => {
      const orb = obj as Phaser.Physics.Arcade.Image;
      const life = ((orb.getData('life') as number) || 1) - dt;
      orb.setData('life', life);
      if (life <= 0) {
        orb.destroy();
        return;
      }
      if (Phaser.Math.Distance.Between(orb.x, orb.y, this.davi.x, this.davi.y) < 34) {
        orb.destroy();
        this.damagePlayer(18);
      }
    });

    // Active Super Ioiô boomerang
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
        y.sprite.x += Math.cos(ang) * 580 * dt;
        y.sprite.y += Math.sin(ang) * 580 * dt;
        if (Phaser.Math.Distance.Between(y.sprite.x, y.sprite.y, this.davi.x, this.davi.y) < 36) {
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
        for (const e of this.enemies) {
          if (!e.alive || y.hitIds.has(e.id)) continue;
          if (Phaser.Math.Distance.Between(y.sprite.x, y.sprite.y, e.sprite.x, e.sprite.y) < (e.isBoss ? 68 : 48)) {
            y.hitIds.add(e.id);
            this.damageEnemy(e, 34 + this.rpgLevel * 6);
          }
        }
      }
    }

    // Update RPG Crabs & Boss AI
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (e.hurtTimer > 0) {
        e.hurtTimer -= dt;
        if (e.hurtTimer <= 0) e.sprite.clearTint();
      }
      const eb = e.sprite.body as Phaser.Physics.Arcade.Body;
      if (e.frozenTimer > 0) {
        e.frozenTimer -= dt;
        e.sprite.setTint(0x7dd3fc);
        eb.setVelocity(0, 0);
      } else {
        const distPlayer = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.davi.x, this.davi.y);
        const aggroRange = e.isBoss ? 360 : 270;
        if (distPlayer < aggroRange) {
          const ang = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, this.davi.x, this.davi.y);
          eb.setVelocity(Math.cos(ang) * e.speed, Math.sin(ang) * e.speed);
          e.sprite.setFlipX(Math.cos(ang) < 0);

          if (e.isBoss) {
            e.attackCooldown -= dt;
            if (e.attackCooldown <= 0) {
              e.attackCooldown = 2.1;
              const orb = this.enemyOrbs.create(
                e.sprite.x,
                e.sprite.y,
                this.textures.exists('boss_orb') ? 'boss_orb' : 'coin',
              ) as Phaser.Physics.Arcade.Image;
              orb.setScale(0.75).setDepth(2040);
              orb.setVelocity(Math.cos(ang) * 280, Math.sin(ang) * 280);
              orb.setData('life', 2.2);
              audioSystem.playCrabAttack();
            }
          }
        } else {
          // Gentle patrol near home point
          const distHome = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, e.homeX, e.homeY);
          if (distHome > 95) {
            const ang = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, e.homeX, e.homeY);
            eb.setVelocity(Math.cos(ang) * e.speed * 0.7, Math.sin(ang) * e.speed * 0.7);
          } else {
            eb.setVelocity(Math.cos(e.id + _time * 0.0012) * 35, Math.sin(e.id + _time * 0.001) * 35);
          }
        }

        if (distPlayer < (e.isBoss ? 56 : 36)) {
          this.damagePlayer(e.isBoss ? 22 : 12);
        }
      }

      e.sprite.setDepth(e.sprite.y);
      e.shadow.setPosition(e.sprite.x, e.sprite.y + (e.isBoss ? 34 : 18)).setDepth(e.sprite.y - 1);
      e.label.setPosition(e.sprite.x, e.sprite.y - (e.isBoss ? 78 : 48));
      const barW = e.isBoss ? 118 : 60;
      e.hpBg.setPosition(e.sprite.x, e.sprite.y - (e.isBoss ? 60 : 34));
      e.hpFill
        .setPosition(e.sprite.x - barW / 2, e.sprite.y - (e.isBoss ? 60 : 34))
        .setDisplaySize(Math.max(1, barW * (e.hp / e.maxHp)), 6);
    }

    // Check Lighthouse Victory Portal walk-in
    if (this.portalActive) {
      this.lighthousePortal.list.forEach((child, idx) => {
        if (idx === 1 && 'rotation' in child) (child as Phaser.GameObjects.Image).rotation += dt * 1.6;
      });
      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, 1495, 340) < 62) {
        this.completeRpgStage();
      }
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.syncRpgHud();
    }
  }
}
