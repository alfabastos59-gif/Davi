import Phaser from 'phaser';
import { ActivePowerTimer, LEVELS, PopsicleId } from '../../types/game';
import { generateAllGameSprites } from '../config/spriteFactory';
import { audioSystem } from '../systems/audioSystem';
import { GameCommand, gameStore } from '../systems/store';

interface BuoyItem {
  sprite: Phaser.GameObjects.Image;
  color: 'red' | 'green' | 'yellow' | 'blue';
  baseY: number;
  phase: number;
  triggered: boolean;
  destroyed: boolean;
  glow: Phaser.GameObjects.Arc;
}

interface RampItem {
  sprite: Phaser.GameObjects.Image;
  baseY: number;
  phase: number;
  cooldown: number;
}

interface BgBoat {
  sprite: Phaser.GameObjects.Image;
  speed: number;
  baseY: number;
  phase: number;
}

export class JetskiScene extends Phaser.Scene {
  private riderHitbox!: Phaser.Physics.Arcade.Image;
  private jetskiImg!: Phaser.GameObjects.Image;
  private daviRider!: Phaser.GameObjects.Sprite;
  private shieldRing!: Phaser.GameObjects.Arc;
  private turboFlame!: Phaser.GameObjects.Ellipse;

  private waterLineY = 548;
  private worldWidth = 5800;
  private worldHeight = 720;
  private finishX = 5420;
  private facing = 1;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyX!: Phaser.Input.Keyboard.Key;
  private keyJ!: Phaser.Input.Keyboard.Key;
  private keyZ!: Phaser.Input.Keyboard.Key;
  private keyC!: Phaser.Input.Keyboard.Key;
  private keyK!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private keyI!: Phaser.Input.Keyboard.Key;
  private hotkeys: Phaser.Input.Keyboard.Key[] = [];

  private waterCollider!: Phaser.Physics.Arcade.StaticGroup;
  private bonusCoins!: Phaser.Physics.Arcade.StaticGroup;
  private trashGroup!: Phaser.Physics.Arcade.StaticGroup;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private buoys: BuoyItem[] = [];
  private ramps: RampItem[] = [];
  private bgBoats: BgBoat[] = [];
  private waveCrests: Array<{ img: Phaser.GameObjects.Ellipse; phase: number; baseY: number }> = [];
  private activePowers = new Map<PopsicleId, { remaining: number; duration: number }>();

  // Super Ioiô boomerang state
  private yoyoCooldown = 0;
  private activeYoyo: null | {
    sprite: Phaser.GameObjects.Image;
    swirl: Phaser.GameObjects.Image;
    stringGfx: Phaser.GameObjects.Graphics;
    phase: 'out' | 'pause' | 'return';
    timer: number;
    vx: number;
    vy: number;
    hitIds: Set<string>;
  } = null;

  private hp = 5;
  private maxHp = 5;
  private damageTaken = 0;
  private invulnTimer = 0;
  private turboTimer = 0;
  private buoysPassed = 0;
  private rampsJumped = 0;
  private wasInAir = false;
  private jumpWasDown = false;
  private attackCooldown = 0;
  private sprayAccum = 0;
  private isDead = false;
  private finished = false;
  private autoFinishTimer = 0;
  private elapsed = 0;
  private hudAccum = 0;
  private unsubCmd: (() => void) | null = null;

  constructor() {
    super('JetskiScene');
  }

  public create() {
    generateAllGameSprites(this);
    this.finished = false;
    this.isDead = false;
    this.autoFinishTimer = 0;
    this.elapsed = 0;
    this.hudAccum = 0;
    this.hp = 5;
    this.maxHp = 5;
    this.damageTaken = 0;
    this.invulnTimer = 0;
    this.turboTimer = 0;
    this.buoysPassed = 0;
    this.rampsJumped = 0;
    this.wasInAir = false;
    this.jumpWasDown = false;
    this.attackCooldown = 0;
    this.yoyoCooldown = 0;
    this.sprayAccum = 0;
    this.facing = 1;
    this.activeYoyo = null;
    this.buoys = [];
    this.ramps = [];
    this.bgBoats = [];
    this.waveCrests = [];
    this.activePowers.clear();

    const meta = LEVELS[6];
    const totalTrash = 8;
    gameStore.beginLevelRun(7, meta.title, totalTrash);
    gameStore.updateHud({
      hp: this.hp,
      maxHp: this.maxHp,
      stageTrashCollected: 0,
      stageTrashTotal: totalTrash,
      progress: 0.02,
      nearInteractable: null,
      boss: null,
      rescueCompleted: false,
      yoyoReady: true,
      yoyoSupercharged: true,
    });

    // High-energy Action Music!
    audioSystem.setTheme('action');

    this.physics.world.setBounds(0, 40, this.worldWidth, this.worldHeight - 40);
    this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);

    this.buildOceanBackdrop();

    // Invisible water surface floor collider for crisp wave-riding & ramp-jumping physics!
    this.waterCollider = this.physics.add.staticGroup();
    const floorRect = this.add.rectangle(this.worldWidth / 2, this.waterLineY + 70, this.worldWidth + 200, 140, 0x0284c7, 0);
    this.physics.add.existing(floorRect, true);
    this.waterCollider.add(floorRect);

    // Projectiles group
    this.projectiles = this.physics.add.group({ allowGravity: false });

    // 4 Floating Stunt Jump Ramps well-spaced along the ocean course!
    const rampXs = [980, 2220, 3480, 4680];
    rampXs.forEach((rx, idx) => {
      const spr = this.add
        .image(rx, this.waterLineY + 12, 'ramp_tex')
        .setOrigin(0.5, 1)
        .setScale(0.95)
        .setDepth(6);
      this.ramps.push({
        sprite: spr,
        baseY: this.waterLineY + 12,
        phase: idx * 0.9,
        cooldown: 0,
      });
    });

    // Navigation Buoys (Green/Yellow = Gate Bonus, Blue Star = SUPER TURBO, Red = Danger obstacle to jump or blast!)
    const buoyLayout: Array<{ x: number; color: 'red' | 'green' | 'yellow' | 'blue' }> = [
      { x: 540, color: 'green' },
      { x: 1215, color: 'red' }, // After Ramp 1 -> soar over it!
      { x: 1580, color: 'yellow' },
      { x: 1920, color: 'blue' }, // SUPER TURBO!
      { x: 2455, color: 'red' }, // After Ramp 2
      { x: 2840, color: 'green' },
      { x: 3160, color: 'yellow' },
      { x: 3715, color: 'red' }, // After Ramp 3
      { x: 4080, color: 'blue' }, // SUPER TURBO!
      { x: 4380, color: 'green' },
      { x: 4915, color: 'red' }, // Final jump after Ramp 4!
      { x: 5200, color: 'yellow' },
    ];
    buoyLayout.forEach((b, idx) => this.spawnBuoy(b.x, b.color, idx));

    // Golden Coin Arcs above every ramp + along water straightaways!
    this.bonusCoins = this.physics.add.staticGroup();
    let coinIdx = 0;
    const addCoin = (cx: number, cy: number) => {
      const c = this.bonusCoins.create(cx, cy, 'coin') as Phaser.Physics.Arcade.Image;
      c.setScale(1.08);
      c.setData('uid', `jet_coin_${coinIdx++}`);
      c.refreshBody();
      this.tweens.add({
        targets: c,
        y: cy - 8,
        duration: 780 + (coinIdx % 5) * 60,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    };

    rampXs.forEach((rx) => {
      // High exhilarating jump arc of 4 coins over each ramp!
      addCoin(rx + 120, this.waterLineY - 145);
      addCoin(rx + 210, this.waterLineY - 210);
      addCoin(rx + 300, this.waterLineY - 210);
      addCoin(rx + 390, this.waterLineY - 145);
    });
    [620, 700, 1660, 1740, 2920, 3000, 4160, 4460].forEach((cx) => addCoin(cx, this.waterLineY - 46));

    // 8 floating/aerial recyclable ocean trash items
    this.trashGroup = this.physics.add.staticGroup();
    const trashSpecs: Array<{ x: number; y: number; kind: 'bottle' | 'cap' | 'straw' }> = [
      { x: 760, y: this.waterLineY - 38, kind: 'bottle' },
      { x: 1480, y: this.waterLineY - 38, kind: 'cap' },
      { x: 2475, y: this.waterLineY - 220, kind: 'straw' },
      { x: 2740, y: this.waterLineY - 38, kind: 'bottle' },
      { x: 3280, y: this.waterLineY - 38, kind: 'cap' },
      { x: 3735, y: this.waterLineY - 220, kind: 'straw' },
      { x: 4260, y: this.waterLineY - 38, kind: 'bottle' },
      { x: 5280, y: this.waterLineY - 44, kind: 'cap' },
    ];
    trashSpecs.forEach((tr, i) => {
      const tex = tr.kind === 'bottle' ? 'trash_bottle' : tr.kind === 'cap' ? 'trash_cap' : 'trash_straw';
      const item = this.trashGroup.create(tr.x, tr.y, tex) as Phaser.Physics.Arcade.Image;
      item.setScale(1.12);
      item.setData('uid', `jet_trash_${i}`);
      item.setData('kind', tr.kind);
      item.refreshBody();
      this.tweens.add({
        targets: item,
        y: tr.y - 10,
        angle: { from: -8, to: 8 },
        duration: 950 + i * 60,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // Checkered Tropical Finish Gate Arch at finishX
    this.buildFinishArch(this.finishX);

    // Davi Riding the Red Jetski!
    this.riderHitbox = this.physics.add
      .image(180, this.waterLineY - 32, 'particle_dot')
      .setAlpha(0)
      .setDepth(10);
    this.riderHitbox.setCollideWorldBounds(true);
    const rb = this.riderHitbox.body as Phaser.Physics.Arcade.Body;
    rb.setSize(96, 56);
    rb.setOffset(-40, -20);

    // Glowing turbo jet wake behind the Jetski
    this.turboFlame = this.add.ellipse(120, this.waterLineY - 12, 48, 22, 0x38bdf8, 0.72).setDepth(8);
    this.turboFlame.setVisible(false);

    // Crisp HD Red Jetski hull
    this.jetskiImg = this.add.image(180, this.waterLineY - 26, 'jetski_tex').setDepth(10).setScale(0.76);

    // Davi seated directly ON the Jetski saddle, gripping the handlebars!
    const useSeatedRider = this.textures.exists('davi_jetski_sheet');
    this.daviRider = this.add
      .sprite(180, this.waterLineY - 48, useSeatedRider ? 'davi_jetski_sheet' : 'davi_sheet', 0)
      .setDepth(useSeatedRider ? 10.5 : 9);
    if (useSeatedRider) {
      this.daviRider.setScale(0.62);
    } else {
      const isHdDavi = this.daviRider.height > 100;
      this.daviRider.setScale(isHdDavi ? 0.54 : 0.92);
      if (this.anims.exists('davi_idle')) {
        this.daviRider.play('davi_idle');
      }
    }

    // Magic purple shield ring
    this.shieldRing = this.add.circle(180, this.waterLineY - 36, 62, 0xa855f7, 0.22).setDepth(11);
    this.shieldRing.setStrokeStyle(4, 0xd8b4fe, 0.9);
    this.shieldRing.setVisible(false);

    // Colliders & Overlaps (all created AFTER riderHitbox exists!)
    this.physics.add.collider(this.riderHitbox, this.waterCollider);

    this.physics.add.overlap(this.riderHitbox, this.bonusCoins, (_p, c) => {
      const coinImg = c as Phaser.Physics.Arcade.Image;
      const uid = String(coinImg.getData('uid') || '');
      if (gameStore.collectCoin(uid, 2)) {
        audioSystem.playCoin();
        this.spawnSparkBurst(coinImg.x, coinImg.y, 0xfacc15, 7);
      }
      coinImg.destroy();
    });

    this.physics.add.overlap(this.riderHitbox, this.trashGroup, (_p, t) => {
      const item = t as Phaser.Physics.Arcade.Image;
      const uid = String(item.getData('uid') || '');
      const kind = (item.getData('kind') as 'bottle' | 'cap' | 'straw') || 'bottle';
      const res = gameStore.collectTrash(uid, kind);
      if (res) {
        audioSystem.playTrash(kind);
        this.spawnSparkBurst(item.x, item.y, 0x34d399, 10);
        this.spawnFloatingText(item.x, item.y - 26, `+${res.points} pts`, '#6EE7B7');
      }
      item.destroy();
    });

    // Balanced forward-looking camera comfortable for steering left or right!
    this.cameras.main.startFollow(this.riderHitbox, true, 0.14, 0.1);
    this.cameras.main.setFollowOffset(-140, 40);

    // Keyboard bindings
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.keyX = kb.addKey(Phaser.Input.Keyboard.KeyCodes.X);
    this.keyJ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.J);
    this.keyZ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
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

    this.unsubCmd = gameStore.onCommand((cmd: GameCommand) => {
      if (!this.scene.isActive()) return;
      if (cmd.type === 'TRIGGER_JUMP') {
        this.tryWaveJump();
      } else if (cmd.type === 'TRIGGER_ATTACK') {
        this.firePopsicleAttack();
      } else if (cmd.type === 'TRIGGER_YOYO') {
        this.fireSuperYoyo();
      } else if (cmd.type === 'ACTIVATE_POPSICLE') {
        this.activatePopsiclePower(cmd.popsicleId);
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubCmd?.();
      this.unsubCmd = null;
    });

    gameStore.showToast('Use ← → para pilotar o Jetski e Espaço/↑ para pular as rampas e boias!', 'power');
    this.syncHud();
  }

  private buildOceanBackdrop() {
    // Sunny sky gradient
    const sky = this.add.graphics().setDepth(-12);
    sky.fillGradientStyle(0x0284c7, 0x0ea5e9, 0x7dd3fc, 0xbae6fd, 1);
    sky.fillRect(0, 0, this.worldWidth, this.waterLineY - 80);

    // Distant sunny clouds
    for (let cx = 140; cx < this.worldWidth; cx += 430) {
      const cy = Phaser.Math.Between(90, 210);
      const cl = this.add.graphics().setDepth(-11);
      cl.fillStyle(0xffffff, 0.85);
      cl.fillEllipse(cx, cy, 130, 44);
      cl.fillEllipse(cx - 38, cy + 8, 70, 34);
      cl.fillEllipse(cx + 42, cy + 8, 76, 34);
    }

    // Distant horizon ocean band
    const seaFar = this.add.graphics().setDepth(-9);
    seaFar.fillGradientStyle(0x0284c7, 0x0284c7, 0x0369a1, 0x0369a1, 1);
    seaFar.fillRect(0, this.waterLineY - 125, this.worldWidth, 135);

    // Scenic Colorful Cartoon Boats cruising on the ocean horizon!
    const boatKeys = ['boat_sail', 'boat_fish', 'boat_patrol', 'boat_pirate', 'boat_cargo', 'boat_speed'];
    const boatSpots = [420, 1280, 2160, 3120, 4080, 5020, 5680];
    boatSpots.forEach((bx, i) => {
      const key = boatKeys[i % boatKeys.length];
      if (!this.textures.exists(key)) return;
      const by = this.waterLineY - 94 + (i % 2) * 10;
      const spr = this.add.image(bx, by, key).setOrigin(0.5, 1).setScale(0.76).setDepth(-7).setAlpha(0.95);
      const dir = i % 2 === 0 ? 1 : -1;
      spr.setFlipX(dir < 0);
      this.bgBoats.push({
        sprite: spr,
        speed: dir * Phaser.Math.Between(18, 36),
        baseY: by,
        phase: i * 1.1,
      });
    });

    // Main riding ocean body
    const seaMid = this.add.graphics().setDepth(-3);
    seaMid.fillGradientStyle(0x0ea5e9, 0x0ea5e9, 0x0369a1, 0x075985, 1);
    seaMid.fillRect(0, this.waterLineY - 14, this.worldWidth, this.worldHeight - this.waterLineY + 40);

    // Sparkling waterline highlight band
    this.add
      .rectangle(this.worldWidth / 2, this.waterLineY - 6, this.worldWidth, 10, 0xbae6fd, 0.72)
      .setDepth(-2);

    // Foreground animated wave foam crests (in front of buoy bases & Jetski hull bottom!)
    for (let wx = 60; wx < this.worldWidth; wx += 155) {
      const wy = this.waterLineY + 20 + (Math.round(wx / 155) % 2) * 14;
      const el = this.add.ellipse(wx, wy, 92, 14, 0xe0f2fe, 0.42).setDepth(13);
      this.waveCrests.push({ img: el, phase: wx * 0.015, baseY: wy });
    }
  }

  private buildFinishArch(x: number) {
    const g = this.add.graphics().setDepth(5);
    // Left and right wooden buoy towers
    g.fillStyle(0xdc2626, 1);
    g.lineStyle(4, 0x071a38, 1);
    g.fillRoundedRect(x - 16, this.waterLineY - 270, 26, 285, 6);
    g.strokeRoundedRect(x - 16, this.waterLineY - 270, 26, 285, 6);
    g.fillRoundedRect(x + 110, this.waterLineY - 270, 26, 285, 6);
    g.strokeRoundedRect(x + 110, this.waterLineY - 270, 26, 285, 6);

    // Checkered banner across the top
    const cellW = 16;
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 9; col++) {
        g.fillStyle((row + col) % 2 === 0 ? 0xffffff : 0x0f172a, 1);
        g.fillRect(x - 14 + col * cellW, this.waterLineY - 266 + row * 16, cellW, 16);
      }
    }
    g.strokeRect(x - 14, this.waterLineY - 266, 144, 32);

    this.add
      .text(x + 58, this.waterLineY - 294, 'CHEGADA!', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#FEF08A',
        stroke: '#7F1D1D',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(8);
  }

  private spawnBuoy(x: number, color: 'red' | 'green' | 'yellow' | 'blue', idx: number) {
    const key = `buoy_${color}`;
    const baseY = this.waterLineY + 12;
    const glowHex =
      color === 'red' ? 0xef4444 : color === 'green' ? 0x22c55e : color === 'yellow' ? 0xfacc15 : 0x38bdf8;
    const glow = this.add.circle(x, baseY - 82, color === 'red' ? 24 : 28, glowHex, 0.28).setDepth(5);
    const spr = this.add
      .image(x, baseY, key)
      .setOrigin(0.5, 1)
      .setScale(color === 'red' ? 0.8 : 0.86)
      .setDepth(color === 'red' ? 8 : 5);

    this.buoys.push({
      sprite: spr,
      color,
      baseY,
      phase: idx * 0.85,
      triggered: false,
      destroyed: false,
      glow,
    });
  }

  private destroyRedBuoy(b: BuoyItem, reward: boolean) {
    if (b.destroyed) return;
    b.destroyed = true;
    b.triggered = true;
    const bx = b.sprite.x;
    const by = b.sprite.y - 44;
    b.sprite.destroy();
    b.glow.destroy();

    audioSystem.playCrabHit();
    this.spawnSparkBurst(bx, by, 0xef4444, 10);
    this.spawnSparkBurst(bx, by, 0xe0f2fe, 8);
    if (reward) {
      gameStore.rewardEnemyDefeat(25, 2);
      this.spawnFloatingText(bx, by - 26, '+25 pts!', '#FDE047');
    }
  }

  private tryWaveJump() {
    if (this.isDead || this.finished) return;
    const rb = this.riderHitbox.body as Phaser.Physics.Arcade.Body;
    const onWater = rb.blocked.down || rb.touching.down || this.riderHitbox.y >= this.waterLineY - 38;
    if (onWater) {
      rb.setVelocityY(-555);
      audioSystem.playJump(false);
      this.emitWaterSplash(this.riderHitbox.x, this.waterLineY, 10);
    }
  }

  private damagePlayer(amount: number) {
    if (this.invulnTimer > 0 || this.isDead || this.finished) return;
    if (this.activePowers.has('purple') || this.turboTimer > 0) {
      this.invulnTimer = 0.5;
      this.spawnSparkBurst(this.riderHitbox.x, this.riderHitbox.y, 0x38bdf8, 10);
      this.spawnFloatingText(
        this.riderHitbox.x,
        this.riderHitbox.y - 58,
        this.turboTimer > 0 ? 'TURBO!' : 'ESCUDO!',
        '#BAE6FD',
      );
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.damageTaken += 1;
    this.invulnTimer = 1.25;
    audioSystem.playPlayerHurt();
    this.cameras.main.shake(160, 0.009);
    const rb = this.riderHitbox.body as Phaser.Physics.Arcade.Body;
    rb.setVelocityY(-240);

    if (this.hp <= 0) {
      this.isDead = true;
      this.syncHud();
      this.time.delayedCall(800, () => {
        const hud = gameStore.getHud();
        gameStore.onGameOver?.(7, hud.stageScore, hud.stageTrashCollected);
      });
    } else {
      this.syncHud();
    }
  }

  private firePopsicleAttack() {
    if (this.isDead || this.finished || this.attackCooldown > 0) return;
    const superAtk = this.activePowers.has('orange');
    this.attackCooldown = superAtk ? 0.2 : 0.28;

    const tex = superAtk ? 'proj_orange' : 'proj_popsicle';
    const sx = this.riderHitbox.x + this.facing * 56;
    const sy = this.riderHitbox.y - 16;
    const pr = this.projectiles.create(sx, sy, tex) as Phaser.Physics.Arcade.Image;
    pr.setScale(superAtk ? 1.32 : 1.05);
    pr.setFlipX(this.facing < 0);
    pr.setVelocityX(this.facing * 820);
    pr.setAngularVelocity(this.facing * 580);
    pr.setDepth(11);
    audioSystem.playThrowPopsicle();
    this.time.delayedCall(1200, () => pr.active && pr.destroy());
  }

  private fireSuperYoyo() {
    if (this.isDead || this.finished || this.activeYoyo || this.yoyoCooldown > 0) return;
    this.yoyoCooldown = 0.85;
    const hx = this.riderHitbox.x + this.facing * 38;
    const hy = this.riderHitbox.y - 24;

    const stringGfx = this.add.graphics().setDepth(12);
    const swirl = this.add.image(hx, hy, 'yoyo_swirl').setScale(0.68).setAlpha(0.9).setDepth(12);
    const sprite = this.add.image(hx, hy, 'yoyo_tex').setScale(0.62).setDepth(13);

    this.activeYoyo = {
      sprite,
      swirl,
      stringGfx,
      phase: 'out',
      timer: 0,
      vx: this.facing * 1080,
      vy: 0,
      hitIds: new Set<string>(),
    };
    audioSystem.playPowerBoost();
    this.syncHud();
  }

  private updateSuperYoyo(dt: number) {
    if (this.yoyoCooldown > 0 && !this.activeYoyo) {
      this.yoyoCooldown = Math.max(0, this.yoyoCooldown - dt);
    }
    const yy = this.activeYoyo;
    if (!yy) return;

    yy.timer += dt;
    yy.sprite.angle += 1020 * dt;
    yy.swirl.angle -= 780 * dt;
    const hx = this.riderHitbox.x + this.facing * 38;
    const hy = this.riderHitbox.y - 24;

    if (yy.phase === 'out') {
      yy.sprite.x += yy.vx * dt;
      if (Math.abs(yy.sprite.x - hx) >= 420 || yy.timer >= 0.42) {
        yy.phase = 'pause';
        yy.timer = 0;
      }
    } else if (yy.phase === 'pause') {
      if (yy.timer >= 0.06) {
        yy.phase = 'return';
        yy.timer = 0;
      }
    } else {
      const dx = hx - yy.sprite.x;
      const dy = hy - yy.sprite.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 36 || yy.timer >= 0.65) {
        yy.sprite.destroy();
        yy.swirl.destroy();
        yy.stringGfx.destroy();
        this.activeYoyo = null;
        this.syncHud();
        return;
      }
      yy.sprite.x += (dx / dist) * 1120 * dt;
      yy.sprite.y += (dy / dist) * 1120 * dt;
    }

    yy.swirl.setPosition(yy.sprite.x, yy.sprite.y);
    yy.stringGfx.clear();
    yy.stringGfx.lineStyle(6, 0x38bdf8, 0.45);
    yy.stringGfx.lineBetween(hx, hy, yy.sprite.x, yy.sprite.y);
    yy.stringGfx.lineStyle(3, 0xffffff, 0.96);
    yy.stringGfx.lineBetween(hx, hy, yy.sprite.x, yy.sprite.y);

    // Blast red danger buoys!
    for (const b of this.buoys) {
      if (b.destroyed || b.color !== 'red') continue;
      if (Phaser.Math.Distance.Between(yy.sprite.x, yy.sprite.y, b.sprite.x, b.sprite.y - 44) < 62) {
        this.destroyRedBuoy(b, true);
      }
    }
  }

  private activatePopsiclePower(id: PopsicleId) {
    if (this.isDead || this.finished) return;
    if (!gameStore.consumePopsicle(id)) return;
    audioSystem.playPowerBoost();

    if (id === 'green') {
      this.activePowers.set('green', { remaining: 9, duration: 9 });
      this.turboTimer = Math.max(this.turboTimer, 3.0);
      gameStore.showToast('Picolé Verde: Super Turbo no Jetski!', 'power');
    } else if (id === 'purple') {
      this.activePowers.set('purple', { remaining: 10, duration: 10 });
      gameStore.showToast('Picolé Roxo: Escudo Mágico ativado!', 'power');
    } else if (id === 'orange') {
      this.activePowers.set('orange', { remaining: 10, duration: 10 });
      gameStore.showToast('Picolé Laranja: Super Ataque!', 'power');
    } else if (id === 'blue') {
      this.activePowers.set('blue', { remaining: 6, duration: 6 });
      gameStore.showToast('Picolé Azul: Águas calmas!', 'power');
    } else if (id === 'red') {
      this.cameras.main.shake(180, 0.01);
      this.spawnSparkBurst(this.riderHitbox.x, this.riderHitbox.y, 0xef4444, 22);
      this.buoys.forEach((b) => {
        if (!b.destroyed && b.color === 'red' && Math.abs(b.sprite.x - this.riderHitbox.x) < 520) {
          this.destroyRedBuoy(b, true);
        }
      });
      gameStore.showToast('Picolé Vermelho: Boias vermelhas destruídas!', 'power');
    }
    this.syncHud();
  }

  private emitWaterSplash(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = Phaser.Math.FloatBetween(-Math.PI * 0.92, -Math.PI * 0.18);
      const spd = Phaser.Math.Between(55, 160);
      const drop = this.add
        .circle(x + Phaser.Math.Between(-18, 18), y, Phaser.Math.Between(3, 7), i % 2 === 0 ? 0xffffff : 0xbae6fd, 0.88)
        .setDepth(12);
      this.tweens.add({
        targets: drop,
        x: drop.x + Math.cos(ang) * spd * 0.45,
        y: drop.y + Math.sin(ang) * spd * 0.45 + 16,
        alpha: 0,
        scale: 0.3,
        duration: Phaser.Math.Between(280, 480),
        ease: 'Cubic.easeOut',
        onComplete: () => drop.destroy(),
      });
    }
  }

  private spawnSparkBurst(x: number, y: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.2, 0.2);
      const spd = Phaser.Math.Between(65, 185);
      const dot = this.add.circle(x, y, Phaser.Math.Between(3, 6), color, 0.95).setDepth(15);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(ang) * spd * 0.45,
        y: y + Math.sin(ang) * spd * 0.45,
        alpha: 0,
        scale: 0.2,
        duration: 380,
        onComplete: () => dot.destroy(),
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color,
        stroke: '#071A38',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(18);
    this.tweens.add({
      targets: t,
      y: y - 50,
      alpha: 0,
      duration: 860,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  private triggerRaceVictory() {
    if (this.finished) return;
    this.finished = true;

    this.facing = 1;
    const rb = this.riderHitbox.body as Phaser.Physics.Arcade.Body;
    rb.setVelocity(120, 0);
    audioSystem.setTheme('victory');
    audioSystem.playVictory();
    if (this.textures.exists('davi_jetski_sheet')) {
      this.daviRider.setFrame(1);
    } else if (this.anims.exists('davi_victory')) {
      this.daviRider.play('davi_victory');
    }
    gameStore.showToast(
      `Campeão das Ondas! ${this.buoysPassed} boias e ${this.rampsJumped} rampas vencidas!`,
      'gold',
    );

    const banner = this.add
      .text(this.finishX + 40, this.waterLineY - 210, 'CAMPEÃO DO JETSKI!', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '42px',
        color: '#FEF08A',
        stroke: '#7F1D1D',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setScale(0.2)
      .setDepth(22);

    this.tweens.add({
      targets: banner,
      scale: 1,
      duration: 580,
      ease: 'Back.easeOut',
    });

    this.time.addEvent({
      delay: 180,
      repeat: 13,
      callback: () => {
        const fx = this.riderHitbox.x + Phaser.Math.Between(-160, 160);
        const fy = this.waterLineY - Phaser.Math.Between(80, 260);
        const col = Phaser.Utils.Array.GetRandom([0xfacc15, 0xef4444, 0x22c55e, 0x38bdf8, 0xf472b6]);
        this.spawnSparkBurst(fx, fy, col, 9);
      },
    });

    const meta = LEVELS[6];
    const summary = gameStore.completeStage(7, meta.title);
    gameStore.updateHud({ rescueCompleted: true, nearInteractable: null });
    this.autoFinishTimer = 999;
    this.time.delayedCall(1200, () => {
      gameStore.onStageCompleted?.(summary);
    });
  }

  public update(_time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;

    // Gentle ocean wave crests & horizon boats cruising
    for (const wc of this.waveCrests) {
      wc.img.y = wc.baseY + Math.sin(this.elapsed * 3.4 + wc.phase) * 3.5;
    }
    for (const bb of this.bgBoats) {
      bb.sprite.x += bb.speed * dt;
      bb.sprite.y = bb.baseY + Math.sin(this.elapsed * 2 + bb.phase) * 3.5;
      bb.sprite.angle = Math.sin(this.elapsed * 1.6 + bb.phase) * 2.2;
    }

    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      gameStore.onPauseShortcut?.();
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyI)) {
      gameStore.onInventoryShortcut?.();
      return;
    }

    if (this.finished) {
      this.syncRiderVisuals(dt, true);
      this.autoFinishTimer -= dt;
      if (this.autoFinishTimer <= 0) {
        this.autoFinishTimer = 999;
        gameStore.onFinalRescueCompleted?.();
      }
      return;
    }
    if (this.isDead) return;

    // Timers
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      const a = Math.floor(this.invulnTimer * 14) % 2 === 0 ? 0.5 : 1;
      this.jetskiImg.setAlpha(a);
      this.daviRider.setAlpha(a);
    } else {
      this.jetskiImg.setAlpha(1);
      this.daviRider.setAlpha(1);
    }
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    this.activePowers.forEach((v, k) => {
      v.remaining -= dt;
      if (v.remaining <= 0) this.activePowers.delete(k);
    });

    // Hotkeys 1..5 for magical popsicles
    const ids: PopsicleId[] = ['red', 'blue', 'green', 'purple', 'orange'];
    this.hotkeys.forEach((hk, i) => {
      if (Phaser.Input.Keyboard.JustDown(hk)) {
        this.activatePopsiclePower(ids[i]);
      }
    });

    // Full manual Jetski steering (player drives with →/D and ←/A, stops smoothly when released!)
    const rb = this.riderHitbox.body as Phaser.Physics.Arcade.Body;
    const vc = gameStore.virtualControls;
    const goRight = this.cursors.right.isDown || this.keyD.isDown || vc.right;
    const goLeft = this.cursors.left.isDown || this.keyA.isDown || vc.left;
    const jumpDown = this.cursors.up.isDown || this.keyW.isDown || this.keySpace.isDown;
    if (jumpDown && !this.jumpWasDown) {
      this.tryWaveJump();
    }
    this.jumpWasDown = jumpDown;

    const turboBonus = this.turboTimer > 0 ? 185 : this.activePowers.has('green') ? 115 : 0;
    let targetVx = 0;
    if (goRight && !goLeft) {
      this.facing = 1;
      targetVx = 390 + turboBonus;
    } else if (goLeft && !goRight) {
      this.facing = -1;
      targetVx = -(290 + turboBonus * 0.5);
    }
    const accelRate = targetVx === 0 ? 5.2 : 6.5;
    const nextVx = Phaser.Math.Linear(rb.velocity.x, targetVx, Math.min(1, dt * accelRate));
    rb.setVelocityX(Math.abs(nextVx) < 4 && targetVx === 0 ? 0 : nextVx);

    const onWater = rb.blocked.down || rb.touching.down;
    if (this.wasInAir && onWater) {
      // Big satisfying splashdown after a jump!
      this.emitWaterSplash(this.riderHitbox.x + this.facing * 12, this.waterLineY + 6, 14);
      audioSystem.playWaterSplash();
    }
    this.wasInAir = !onWater;

    // Whitewater wake spray only while actively moving across the waves
    if (onWater && Math.abs(rb.velocity.x) > 55) {
      this.sprayAccum += dt;
      if (this.sprayAccum >= (this.turboTimer > 0 ? 0.05 : 0.09)) {
        this.sprayAccum = 0;
        const drop = this.add
          .circle(
            this.riderHitbox.x - this.facing * 56,
            this.waterLineY + Phaser.Math.Between(-4, 6),
            Phaser.Math.Between(3, 6),
            this.turboTimer > 0 ? 0x38bdf8 : 0xffffff,
            0.78,
          )
          .setDepth(9);
        this.tweens.add({
          targets: drop,
          x: drop.x - this.facing * Phaser.Math.Between(32, 62),
          y: drop.y - Phaser.Math.Between(12, 34),
          alpha: 0,
          scale: 0.3,
          duration: 300,
          onComplete: () => drop.destroy(),
        });
      }
    }

    // Attacks (Popsicle + Super Ioiô)
    if (
      Phaser.Input.Keyboard.JustDown(this.keyX) ||
      Phaser.Input.Keyboard.JustDown(this.keyJ) ||
      Phaser.Input.Keyboard.JustDown(this.keyZ)
    ) {
      this.firePopsicleAttack();
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyC) || Phaser.Input.Keyboard.JustDown(this.keyK)) {
      this.fireSuperYoyo();
    }
    this.updateSuperYoyo(dt);

    // Check projectiles vs red danger buoys
    this.projectiles.getChildren().slice().forEach((pObj) => {
      const pr = pObj as Phaser.Physics.Arcade.Image;
      if (!pr?.active) return;
      for (const b of this.buoys) {
        if (b.destroyed || b.color !== 'red') continue;
        if (Phaser.Math.Distance.Between(pr.x, pr.y, b.sprite.x, b.sprite.y - 44) < 48) {
          pr.destroy();
          this.destroyRedBuoy(b, true);
          break;
        }
      }
    });

    // Update Floating Stunt Ramps & Auto-Launch!
    for (const r of this.ramps) {
      r.sprite.y = r.baseY + Math.sin(this.elapsed * 2.6 + r.phase) * 3.5;
      if (r.cooldown > 0) r.cooldown -= dt;
      const dx = this.riderHitbox.x - r.sprite.x;
      const dy = this.riderHitbox.y - (r.sprite.y - 38);
      if (
        r.cooldown <= 0 &&
        rb.velocity.x > 110 &&
        dx > -42 &&
        dx < 72 &&
        dy > -32 &&
        dy < 60 &&
        rb.velocity.y >= -120
      ) {
        r.cooldown = 0.7;
        this.rampsJumped += 1;
        rb.setVelocityY(jumpDown ? -725 : -665);
        this.turboTimer = Math.max(this.turboTimer, 0.85);
        audioSystem.playPowerBoost();
        this.emitWaterSplash(r.sprite.x + 56, this.waterLineY, 16);
        this.spawnSparkBurst(r.sprite.x + 60, r.sprite.y - 60, 0xfacc15, 12);
        const pts = jumpDown ? 65 : 40;
        gameStore.rewardEnemyDefeat(pts, 2);
        this.spawnFloatingText(
          this.riderHitbox.x,
          this.riderHitbox.y - 78,
          jumpDown ? `SUPER MANOBRA! +${pts}` : `MEGA SALTO! +${pts}`,
          '#FEF08A',
        );
      }
    }

    // Update Navigation Buoys (bobbing, beacon pulse & pass/collision checks)
    for (const b of this.buoys) {
      if (b.destroyed) continue;
      b.sprite.y = b.baseY + Math.sin(this.elapsed * 3.1 + b.phase) * 5;
      b.sprite.angle = Math.sin(this.elapsed * 2.3 + b.phase) * 4.5;
      b.glow.setPosition(b.sprite.x, b.sprite.y - 82);
      b.glow.setAlpha(0.22 + Math.sin(this.elapsed * (b.color === 'red' ? 9 : 4.5) + b.phase) * 0.16);

      if (b.triggered) continue;
      const dx = Math.abs(this.riderHitbox.x - b.sprite.x);
      const dy = this.riderHitbox.y - (b.sprite.y - 42);

      if (b.color === 'red') {
        // Obstacle buoy: hits Davi only if he doesn't jump over it!
        if (dx < 46 && dy > -46 && dy < 48) {
          this.destroyRedBuoy(b, false);
          this.damagePlayer(1);
        }
      } else {
        // Signal gate buoy: passing right by (or soaring right above!) scores bonus!
        if (this.riderHitbox.x >= b.sprite.x - 24) {
          b.triggered = true;
          this.buoysPassed += 1;
          if (b.color === 'blue') {
            this.turboTimer = Math.max(this.turboTimer, 3.2);
            audioSystem.playPowerBoost();
            gameStore.rewardEnemyDefeat(75, 5);
            this.spawnSparkBurst(b.sprite.x, b.sprite.y - 60, 0x38bdf8, 16);
            this.spawnFloatingText(b.sprite.x, b.sprite.y - 115, 'BOIA TURBO! +75', '#7DD3FC');
          } else if (b.color === 'yellow') {
            audioSystem.playCoin();
            gameStore.rewardEnemyDefeat(35, 3);
            this.spawnSparkBurst(b.sprite.x, b.sprite.y - 60, 0xfacc15, 10);
            this.spawnFloatingText(b.sprite.x, b.sprite.y - 110, 'BOIA! +35 pts', '#FDE047');
          } else {
            audioSystem.playCoin();
            gameStore.rewardEnemyDefeat(25, 1);
            this.spawnSparkBurst(b.sprite.x, b.sprite.y - 60, 0x22c55e, 10);
            this.spawnFloatingText(b.sprite.x, b.sprite.y - 110, 'BOIA! +25 pts', '#86EFAC');
          }
        }
      }
    }

    this.syncRiderVisuals(dt, onWater);

    // Check Finish Line!
    if (this.riderHitbox.x >= this.finishX) {
      this.triggerRaceVictory();
      return;
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.syncHud();
    }
  }

  private syncRiderVisuals(dt: number, onWater: boolean) {
    const rb = this.riderHitbox.body as Phaser.Physics.Arcade.Body;
    const bob = onWater ? Math.sin(this.elapsed * 9) * 2.5 : 0;
    const rx = this.riderHitbox.x;
    const ry = this.riderHitbox.y + bob;

    const isMoving = Math.abs(rb.velocity.x) > 55;
    const flipLeft = this.facing < 0;
    this.jetskiImg.setFlipX(flipLeft);
    this.daviRider.setFlipX(flipLeft);

    // Pitch nose upward when jumping/moving, sit level when parked on the waves!
    let targetAngle = onWater
      ? isMoving
        ? (-4 - (this.turboTimer > 0 ? 5 : 0)) * this.facing
        : Math.sin(this.elapsed * 2.8) * 1.5
      : Phaser.Math.Clamp(rb.velocity.y * 0.045, -28, 22) * this.facing;
    if (this.finished) targetAngle = -4;
    const nextAngle = Phaser.Math.Linear(this.jetskiImg.angle, targetAngle, Math.min(1, dt * 11));

    this.jetskiImg.setPosition(rx, ry + 6);
    this.jetskiImg.setAngle(nextAngle);

    // Position Davi snugly seated ON the saddle gripping the handlebars, rotating & flipping with the Jetski!
    const useSeatedRider = this.daviRider.texture.key === 'davi_jetski_sheet';
    const rad = Phaser.Math.DegToRad(nextAngle);
    const localX = (useSeatedRider ? -15 : -10) * this.facing;
    const localY = useSeatedRider ? -23 : -28;
    const dx = localX * Math.cos(rad) - localY * Math.sin(rad);
    const dy = localX * Math.sin(rad) + localY * Math.cos(rad);
    this.daviRider.setPosition(rx + dx, ry + dy);
    this.daviRider.setAngle(useSeatedRider ? nextAngle : nextAngle * 0.85);

    if (useSeatedRider) {
      if (this.finished || (!onWater && rb.velocity.y < -200)) {
        this.daviRider.setFrame(1);
      } else if (this.turboTimer > 0 || this.activePowers.has('green') || Math.abs(rb.velocity.x) > 260) {
        this.daviRider.setFrame(2);
      } else {
        this.daviRider.setFrame(0);
      }
    } else if (!this.finished) {
      if (!onWater && rb.velocity.y < -220 && this.anims.exists('davi_victory')) {
        this.daviRider.play('davi_victory', true);
      } else if (this.anims.exists('davi_idle')) {
        this.daviRider.play('davi_idle', true);
      }
    }

    // Turbo wake glow behind the Jetski only when moving
    const showTurbo = (this.turboTimer > 0 || this.activePowers.has('green')) && Math.abs(rb.velocity.x) > 65;
    this.turboFlame.setVisible(showTurbo);
    if (showTurbo) {
      this.turboFlame.setPosition(rx - this.facing * 74, ry + 12);
      this.turboFlame.setScale(0.9 + Math.sin(this.elapsed * 28) * 0.25, 1);
    }

    // Purple shield ring
    const shielded = this.activePowers.has('purple');
    this.shieldRing.setVisible(shielded);
    if (shielded) {
      this.shieldRing.setPosition(rx, ry - 6);
      this.shieldRing.setScale(1 + Math.sin(this.elapsed * 8) * 0.06);
    }
  }

  private syncHud() {
    const activeList: ActivePowerTimer[] = [];
    this.activePowers.forEach((v, id) => {
      activeList.push({ id, remaining: v.remaining, duration: v.duration });
    });
    const progress = Phaser.Math.Clamp((this.riderHitbox.x - 180) / (this.finishX - 180), 0.02, 0.99);
    gameStore.updateHud({
      hp: this.hp,
      maxHp: this.maxHp,
      damageTaken: this.damageTaken,
      progress,
      activePowers: activeList,
      boss: null,
      yoyoReady: !this.activeYoyo && this.yoyoCooldown <= 0,
      yoyoSupercharged: true,
      nearInteractable: null,
    });
  }
}
