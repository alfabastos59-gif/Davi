import Phaser from 'phaser';
import { ActivePowerTimer, LEVELS, PopsicleId } from '../../types/game';
import { generateAllGameSprites } from '../config/spriteFactory';
import { audioSystem } from '../systems/audioSystem';
import { GameCommand, gameStore } from '../systems/store';

interface MonkeyEnemy {
  sprite: Phaser.Physics.Arcade.Sprite;
  key: 'monkey_red' | 'monkey_green';
  mode: 'tree' | 'patrol';
  hp: number;
  maxHp: number;
  throwTimer: number;
  throwInterval: number;
  baseX: number;
  baseY: number;
  minX: number;
  maxX: number;
  dir: number;
  speed: number;
  alive: boolean;
  frozenTimer: number;
  hurtTimer: number;
  throwAnimTimer: number;
  hpBg?: Phaser.GameObjects.Rectangle;
  hpFill?: Phaser.GameObjects.Rectangle;
}

export class CoconutScene extends Phaser.Scene {
  private davi!: Phaser.Physics.Arcade.Sprite;
  private daviBaseScale = 0.62;
  private isHdDavi = true;
  private shieldRing!: Phaser.GameObjects.Arc;
  private vendor!: Phaser.GameObjects.Sprite;
  private vendorGranted = false;

  private jetski!: Phaser.GameObjects.Image;
  private jetskiAura!: Phaser.GameObjects.Image;
  private jetskiLabel!: Phaser.GameObjects.Text;

  private worldWidth = 3040;
  private worldHeight = 720;
  private floorY = 606;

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

  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private bonusCoins!: Phaser.Physics.Arcade.StaticGroup;
  private trashGroup!: Phaser.Physics.Arcade.StaticGroup;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private coconuts!: Phaser.Physics.Arcade.Group;
  private monkeys: MonkeyEnemy[] = [];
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
  private coyoteTimer = 0;
  private jumpsUsed = 0;
  private jumpWasDown = false;
  private attackCooldown = 0;
  private attackAnimTimer = 0;
  private hurtAnimTimer = 0;
  private isDead = false;
  private wonJetski = false;
  private autoFinishTimer = 0;
  private elapsed = 0;
  private hudAccum = 0;
  private facing = 1;
  private unsubCmd: (() => void) | null = null;

  constructor() {
    super('CoconutScene');
  }

  public create() {
    generateAllGameSprites(this);
    this.wonJetski = false;
    this.isDead = false;
    this.autoFinishTimer = 0;
    this.elapsed = 0;
    this.hudAccum = 0;
    this.facing = 1;
    this.hp = 5;
    this.maxHp = 5;
    this.damageTaken = 0;
    this.invulnTimer = 0;
    this.coyoteTimer = 0;
    this.jumpsUsed = 0;
    this.jumpWasDown = false;
    this.attackCooldown = 0;
    this.attackAnimTimer = 0;
    this.hurtAnimTimer = 0;
    this.yoyoCooldown = 0;
    this.vendorGranted = false;
    this.activeYoyo = null;
    this.monkeys = [];
    this.activePowers.clear();

    const meta = LEVELS[5];
    const totalTrash = 8;
    gameStore.beginLevelRun(6, meta.title, totalTrash);
    gameStore.updateHud({
      hp: this.hp,
      maxHp: this.maxHp,
      stageTrashCollected: 0,
      stageTrashTotal: totalTrash,
      progress: 0.03,
      nearInteractable: null,
      boss: null,
      rescueCompleted: false,
      yoyoReady: true,
      yoyoSupercharged: true,
    });

    // Cheerful Circus Calliope Music!
    audioSystem.setTheme('circus');

    this.physics.world.setBounds(0, 0, this.worldWidth, this.worldHeight);
    this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);

    this.buildTropicalBackdrop();

    // Sandy beach ground up to x = 2580, then sparkling ocean cove for the Jetski pier!
    this.platforms = this.physics.add.staticGroup();
    const tileW = 200;
    for (let x = tileW / 2; x <= 2580; x += tileW) {
      const tile = this.platforms.create(x, this.floorY + 58, 'plat_beach') as Phaser.Physics.Arcade.Image;
      tile.setDisplaySize(tileW + 4, 118);
      tile.refreshBody();
    }

    // Wooden beach pier extending over the cove to the Red Jetski!
    const pierGfx = this.add.graphics().setDepth(2);
    // Sparkling turquoise water cove on far right
    pierGfx.fillStyle(0x0284c7, 0.88);
    pierGfx.fillRect(2520, this.floorY + 12, 540, 120);
    pierGfx.fillStyle(0x38bdf8, 0.65);
    pierGfx.fillRect(2520, this.floorY + 12, 540, 22);
    // Pier posts
    pierGfx.fillStyle(0x78350f, 1);
    [2580, 2650, 2720].forEach((px) => {
      pierGfx.fillRect(px - 7, this.floorY + 4, 14, 108);
    });
    const pier = this.platforms.create(2635, this.floorY + 8, 'plat_wood') as Phaser.Physics.Arcade.Image;
    pier.setDisplaySize(170, 26);
    pier.refreshBody();

    // Animated glistening wave foam near the Jetski
    for (let i = 0; i < 6; i++) {
      const foam = this.add
        .ellipse(2580 + i * 82, this.floorY + 26, 64, 11, 0xe0f2fe, 0.65)
        .setDepth(4);
      this.tweens.add({
        targets: foam,
        x: foam.x + 18,
        alpha: 0.25,
        duration: 1200 + i * 160,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Playful wooden jumping platforms along the coconut grove
    const elevPlats: Array<{ x: number; y: number; w: number }> = [
      { x: 540, y: 472, w: 145 },
      { x: 930, y: 432, w: 145 },
      { x: 1320, y: 468, w: 155 },
      { x: 1710, y: 425, w: 150 },
      { x: 2080, y: 465, w: 150 },
      { x: 2370, y: 435, w: 140 },
    ];
    elevPlats.forEach((p) => {
      const pl = this.platforms.create(p.x, p.y, 'plat_wood') as Phaser.Physics.Arcade.Image;
      pl.setDisplaySize(p.w, 24);
      pl.refreshBody();
    });

    // Tall lush Coconut Palm Trees (Coqueiros) lining the whole stage!
    const palmSpecs: Array<{ x: number; scale: number; flip: boolean; monkey?: 'red' | 'green'; interval?: number }> = [
      { x: 260, scale: 0.92, flip: false },
      { x: 430, scale: 1.05, flip: true, monkey: 'red', interval: 5.2 },
      { x: 700, scale: 0.96, flip: false },
      { x: 1040, scale: 1.08, flip: true, monkey: 'green', interval: 4.9 },
      { x: 1210, scale: 0.9, flip: false },
      { x: 1490, scale: 1.04, flip: false },
      { x: 1830, scale: 1.1, flip: true, monkey: 'red', interval: 4.7 },
      { x: 2010, scale: 0.94, flip: false },
      { x: 2220, scale: 1.06, flip: true },
      { x: 2450, scale: 1.02, flip: false, monkey: 'green', interval: 4.5 },
    ];

    // Projectiles & thrown coconuts groups
    this.projectiles = this.physics.add.group({ allowGravity: false });
    this.coconuts = this.physics.add.group({ allowGravity: true });

    palmSpecs.forEach((ps, idx) => {
      const tree = this.add
        .image(ps.x, this.floorY + 12, 'palm_tree_tex')
        .setOrigin(0.5, 1)
        .setScale(ps.scale)
        .setFlipX(ps.flip)
        .setDepth(1);
      // Gentle tropical breeze sway
      this.tweens.add({
        targets: tree,
        angle: { from: -2.2, to: 2.2 },
        duration: 2100 + idx * 140,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      if (ps.monkey) {
        const crownY = this.floorY + 12 - 308 * ps.scale;
        this.spawnMonkey(
          {
            x: ps.x + (ps.flip ? -14 : 14),
            y: crownY,
            variant: ps.monkey,
            mode: 'tree',
            hp: ps.monkey === 'red' ? 1 : 2,
            interval: ps.interval || 4.8,
            minX: ps.x - 10,
            maxX: ps.x + 10,
          },
          idx,
        );
      }
    });

    // 1 friendly ground/patrol monkey halfway through (gentle pace for young players!)
    this.spawnMonkey(
      { x: 1640, y: this.floorY - 34, variant: 'red', mode: 'patrol', hp: 2, interval: 5.4, minX: 1520, maxX: 1760 },
      21,
    );

    // Friendly Ice Cream Vendor halfway through (auto-grants random 10..30 free popsicles, zero text clutter!)
    this.vendor = this.add.sprite(1320, this.floorY + 6, 'vendor_sheet', 0).setOrigin(0.5, 1).setDepth(4);
    const isHdVendor = this.vendor.height > 120;
    this.vendor.setScale(isHdVendor ? 0.56 : 1.0);
    if (this.anims.exists('vendor_wave')) {
      this.vendor.play('vendor_wave');
    }

    // Floating coins
    this.bonusCoins = this.physics.add.staticGroup();
    const coinCoords: Array<[number, number]> = [
      [340, 540],
      [510, 420],
      [570, 420],
      [780, 530],
      [900, 380],
      [960, 380],
      [1160, 540],
      [1290, 415],
      [1350, 415],
      [1580, 540],
      [1680, 372],
      [1740, 372],
      [1940, 540],
      [2050, 412],
      [2110, 412],
      [2370, 382],
    ];
    coinCoords.forEach(([cx, cy], i) => {
      const c = this.bonusCoins.create(cx, cy, 'coin') as Phaser.Physics.Arcade.Image;
      c.setScale(1.06);
      c.setData('uid', `coco_coin_${i}`);
      c.refreshBody();
      this.tweens.add({
        targets: c,
        y: cy - 8,
        duration: 850 + i * 45,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // 8 recyclable beach items along the grove
    this.trashGroup = this.physics.add.staticGroup();
    const trashSpecs: Array<{ x: number; y: number; kind: 'bottle' | 'cap' | 'straw' }> = [
      { x: 460, y: 565, kind: 'bottle' },
      { x: 640, y: 565, kind: 'cap' },
      { x: 930, y: 392, kind: 'straw' },
      { x: 1120, y: 565, kind: 'bottle' },
      { x: 1440, y: 565, kind: 'cap' },
      { x: 1710, y: 386, kind: 'straw' },
      { x: 1990, y: 565, kind: 'bottle' },
      { x: 2270, y: 565, kind: 'cap' },
    ];
    trashSpecs.forEach((tr, i) => {
      const tex = tr.kind === 'bottle' ? 'trash_bottle' : tr.kind === 'cap' ? 'trash_cap' : 'trash_straw';
      const item = this.trashGroup.create(tr.x, tr.y, tex) as Phaser.Physics.Arcade.Image;
      item.setScale(1.08);
      item.setData('uid', `coco_trash_${i}`);
      item.setData('kind', tr.kind);
      item.refreshBody();
      this.tweens.add({
        targets: item,
        y: tr.y - 8,
        angle: { from: -7, to: 7 },
        duration: 1100 + i * 70,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // THE GRAND PRIZE: Gleaming Red Jetski floating at the beach pier!
    const jetX = 2785;
    const jetY = this.floorY - 12;
    this.jetskiAura = this.add.image(jetX, jetY - 6, 'prop_sunburst').setScale(2.1).setAlpha(0.72).setDepth(3);
    this.tweens.add({
      targets: this.jetskiAura,
      angle: 360,
      scale: { from: 1.95, to: 2.35 },
      duration: 4200,
      repeat: -1,
    });

    this.jetski = this.add.image(jetX, jetY, 'jetski_tex').setDepth(6).setScale(0.78);
    this.tweens.add({
      targets: this.jetski,
      y: jetY - 10,
      angle: { from: -2.5, to: 3 },
      duration: 1050,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.jetskiLabel = this.add
      .text(jetX, jetY - 82, 'PRÊMIO: JETSKI!', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#FEF08A',
        stroke: '#7F1D1D',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(8);
    this.tweens.add({
      targets: this.jetskiLabel,
      y: jetY - 94,
      duration: 780,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Davi (classic hero outfit on sunny coconut island!)
    this.davi = this.physics.add.sprite(135, this.floorY - 66, 'davi_sheet', 0).setDepth(10);
    this.davi.setCollideWorldBounds(true);
    this.isHdDavi = this.davi.height > 100;
    this.daviBaseScale = this.isHdDavi ? 0.62 : 1.06;
    this.davi.setScale(this.daviBaseScale);
    const dBody = this.davi.body as Phaser.Physics.Arcade.Body;
    if (this.isHdDavi) {
      dBody.setSize(60, 122);
      dBody.setOffset(34, 27);
    } else {
      dBody.setSize(34, 58);
      dBody.setOffset(15, 14);
    }
    this.davi.play('davi_idle');

    // Magic purple shield ring
    this.shieldRing = this.add.circle(this.davi.x, this.davi.y, 46, 0xa855f7, 0.22).setDepth(9);
    this.shieldRing.setStrokeStyle(4, 0xd8b4fe, 0.9);
    this.shieldRing.setVisible(false);

    // Colliders & Overlaps
    this.physics.add.collider(this.davi, this.platforms);

    // Davi touches monkey (registered after this.davi exists!)
    for (const monkey of this.monkeys) {
      const spr = monkey.sprite;
      this.physics.add.overlap(this.davi, spr, () => {
        if (!monkey.alive || !spr.active || this.wonJetski || this.isDead || this.invulnTimer > 0) return;
        const pBody = this.davi.body as Phaser.Physics.Arcade.Body;
        // Stomp on top of monkey!
        if (pBody.velocity.y > 60 && this.davi.y < spr.y - 14) {
          pBody.setVelocityY(-460);
          this.hitMonkey(monkey, 2);
          return;
        }
        if (monkey.frozenTimer > 0) {
          this.hitMonkey(monkey, 2);
          return;
        }
        const knockX = this.davi.x < spr.x ? -240 : 240;
        this.damagePlayer(1, knockX);
      });
    }

    // Coconuts break immediately on hitting the ground/platform (no tricky bounces!)
    this.physics.add.collider(this.coconuts, this.platforms, (cObj) => {
      const coco = cObj as Phaser.Physics.Arcade.Image;
      if (!coco || !coco.active) return;
      this.smashCoconut(coco, false);
    });

    // Davi hit by a coconut
    this.physics.add.overlap(this.davi, this.coconuts, (_p, cObj) => {
      const coco = cObj as Phaser.Physics.Arcade.Image;
      if (!coco || !coco.active || this.wonJetski || this.isDead) return;
      const knockX = this.davi.x < coco.x ? -240 : 240;
      this.smashCoconut(coco, false);
      this.damagePlayer(1, knockX);
    });

    // Popsicle shot smashes a coconut mid-air!
    this.physics.add.overlap(this.projectiles, this.coconuts, (pObj, cObj) => {
      const pr = pObj as Phaser.Physics.Arcade.Image;
      const coco = cObj as Phaser.Physics.Arcade.Image;
      if (!pr?.active || !coco?.active) return;
      pr.destroy();
      this.smashCoconut(coco, true);
    });

    // Coins
    this.physics.add.overlap(this.davi, this.bonusCoins, (_p, c) => {
      const coinImg = c as Phaser.Physics.Arcade.Image;
      const uid = String(coinImg.getData('uid') || '');
      if (gameStore.collectCoin(uid, 2)) {
        audioSystem.playCoin();
        this.spawnSparkBurst(coinImg.x, coinImg.y, 0xfacc15, 8);
      }
      coinImg.destroy();
    });

    // Trash
    this.physics.add.overlap(this.davi, this.trashGroup, (_p, t) => {
      const item = t as Phaser.Physics.Arcade.Image;
      const uid = String(item.getData('uid') || '');
      const kind = (item.getData('kind') as 'bottle' | 'cap' | 'straw') || 'bottle';
      const res = gameStore.collectTrash(uid, kind);
      if (res) {
        audioSystem.playTrash(kind);
        this.spawnSparkBurst(item.x, item.y, 0x34d399, 10);
        this.spawnFloatingText(item.x, item.y - 22, `+${res.points} pts`, '#6EE7B7');
      }
      item.destroy();
    });

    // Smooth camera follow
    this.cameras.main.startFollow(this.davi, true, 0.1, 0.1);
    this.cameras.main.setDeadzone(110, 80);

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
        this.tryJump();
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

    gameStore.showToast('Ilha dos Coqueiros! Desvie dos cocos dos macacos e conquiste o Jetski!', 'gold');
    this.syncHud();
  }

  private buildTropicalBackdrop() {
    if (this.textures.exists('bg_beach')) {
      const src = this.textures.get('bg_beach').getSourceImage();
      const scale = this.worldHeight / src.height;
      const drawnW = src.width * scale;
      for (let x = 0; x < this.worldWidth + drawnW; x += drawnW - 2) {
        const flip = Math.round(x / drawnW) % 2 === 1;
        this.add
          .image(x + drawnW / 2, this.worldHeight / 2, 'bg_beach')
          .setOrigin(0.5)
          .setScale(scale)
          .setFlipX(flip)
          .setDepth(-10);
      }
    } else {
      const bg = this.add.graphics().setDepth(-10);
      bg.fillGradientStyle(0x38bdf8, 0x0ea5e9, 0xfef3c7, 0xfde68a, 1);
      bg.fillRect(0, 0, this.worldWidth, this.worldHeight);
    }

    // Playful circus-festival bunting flags strung across the upper sky between coqueiros!
    const flagColors = [0xef4444, 0xfacc15, 0x22c55e, 0x3b82f6, 0xf472b6];
    const bunting = this.add.graphics().setDepth(-2);
    for (let sx = 120; sx < 2460; sx += 420) {
      const ex = sx + 420;
      bunting.lineStyle(2.5, 0x78350f, 0.65);
      bunting.beginPath();
      bunting.moveTo(sx, 118);
      for (let t = 0.1; t <= 1.01; t += 0.1) {
        const px = sx + (ex - sx) * t;
        const py = 118 + Math.sin(t * Math.PI) * 34;
        bunting.lineTo(px, py);
      }
      bunting.strokePath();

      for (let i = 0; i < 8; i++) {
        const t = (i + 0.5) / 8;
        const fx = sx + (ex - sx) * t;
        const fy = 118 + Math.sin(t * Math.PI) * 34;
        bunting.fillStyle(flagColors[i % flagColors.length], 0.88);
        bunting.fillTriangle(fx - 12, fy, fx + 12, fy, fx, fy + 22);
      }
    }
  }

  private spawnMonkey(
    spec: {
      x: number;
      y: number;
      variant: 'red' | 'green';
      mode: 'tree' | 'patrol';
      hp: number;
      interval: number;
      minX: number;
      maxX: number;
    },
    idx: number,
  ) {
    const key = spec.variant === 'red' ? 'monkey_red' : 'monkey_green';
    const spr = this.physics.add.sprite(spec.x, spec.y, key, 0).setDepth(6);
    const isHd = spr.width > 90;
    spr.setScale(isHd ? 0.56 : 1.05);
    const mb = spr.body as Phaser.Physics.Arcade.Body;
    mb.setAllowGravity(false);
    if (isHd) {
      mb.setSize(76, 86);
      mb.setOffset(26, 26);
    } else {
      mb.setSize(38, 44);
      mb.setOffset(13, 12);
    }
    if (this.anims.exists(`${key}_${spec.mode === 'patrol' ? 'run' : 'idle'}`)) {
      spr.play(`${key}_${spec.mode === 'patrol' ? 'run' : 'idle'}`);
    }

    const hpBg = this.add.rectangle(spec.x, spec.y - 42, 46, 6, 0x071a38, 0.82).setDepth(8);
    const hpFill = this.add
      .rectangle(spec.x, spec.y - 42, 42, 4, spec.variant === 'red' ? 0xef4444 : 0x22c55e, 1)
      .setDepth(8);

    const monkey: MonkeyEnemy = {
      sprite: spr,
      key,
      mode: spec.mode,
      hp: spec.hp,
      maxHp: spec.hp,
      throwTimer: 0.7 + (idx % 4) * 0.45,
      throwInterval: spec.interval,
      baseX: spec.x,
      baseY: spec.y,
      minX: spec.minX,
      maxX: spec.maxX,
      dir: idx % 2 === 0 ? -1 : 1,
      speed: 70,
      alive: true,
      frozenTimer: 0,
      hurtTimer: 0,
      throwAnimTimer: 0,
      hpBg,
      hpFill,
    };
    this.monkeys.push(monkey);

    // Popsicle hits monkey
    this.physics.add.overlap(spr, this.projectiles, (_mSpr, proj) => {
      if (!monkey.alive) return;
      const pr = proj as Phaser.Physics.Arcade.Image;
      if (!pr?.active) return;
      const dmg = (pr.getData('damage') as number) || 1;
      pr.destroy();
      this.hitMonkey(monkey, dmg);
    });
  }

  private throwCoconutFrom(m: MonkeyEnemy) {
    if (!m.alive || !m.sprite.active || this.wonJetski || this.isDead) return;
    // Keep at most 2 coconuts in the air at the same time (friendly for 5-year-olds!)
    if (this.coconuts.countActive(true) >= 2) return;
    const dx = this.davi.x - m.sprite.x;
    if (Math.abs(dx) > 430) return;

    m.throwAnimTimer = 0.38;
    m.sprite.setFlipX(dx < 0);
    if (this.anims.exists(`${m.key}_throw`)) {
      m.sprite.play(`${m.key}_throw`, true);
    }

    const dir = dx < 0 ? -1 : 1;
    const cx = m.sprite.x + dir * 20;
    const cy = m.sprite.y + (m.mode === 'tree' ? 8 : -8);
    const coco = this.coconuts.create(cx, cy, 'coconut_tex') as Phaser.Physics.Arcade.Image;
    coco.setDepth(8).setScale(0.74);
    const cb = coco.body as Phaser.Physics.Arcade.Body;
    cb.setCircle(13, 13, 13);
    cb.setGravityY(-680); // Slow, floaty, easy-to-dodge cartoon fall!

    if (m.mode === 'tree') {
      const leadVx = Phaser.Math.Clamp(dx * 0.42 + Phaser.Math.Between(-25, 25), -145, 145);
      cb.setVelocity(leadVx, Phaser.Math.Between(-90, -30));
    } else {
      cb.setVelocity(dir * Phaser.Math.Between(165, 215), -240);
    }
    coco.setAngularVelocity(dir * 240);
    audioSystem.playCrabAttack();

    this.time.delayedCall(3800, () => {
      if (coco.active) coco.destroy();
    });
  }

  private smashCoconut(coco: Phaser.Physics.Arcade.Image, byPlayer: boolean) {
    if (!coco.active) return;
    const x = coco.x;
    const y = coco.y;
    coco.destroy();
    this.spawnSparkBurst(x, y, 0x92400e, 7);
    this.spawnSparkBurst(x, y, 0xfef3c7, 5);
    if (byPlayer) {
      audioSystem.playCrabHit();
      gameStore.rewardEnemyDefeat(15, 1);
      this.spawnFloatingText(x, y - 18, '+15 pts', '#FDE047');
    }
  }

  private hitMonkey(m: MonkeyEnemy, dmg: number) {
    if (!m.alive || !m.sprite.active) return;
    m.hp -= dmg;
    m.hurtTimer = 0.25;
    audioSystem.playCrabHit();
    this.spawnSparkBurst(m.sprite.x, m.sprite.y, 0xfef08a, 8);
    m.sprite.setTint(0xfef08a);
    if (this.anims.exists(`${m.key}_hurt`)) {
      m.sprite.play(`${m.key}_hurt`, true);
    }
    this.time.delayedCall(180, () => {
      if (m.alive && m.sprite.active) {
        m.sprite.clearTint();
      }
    });

    if (m.hp <= 0) {
      m.alive = false;
      m.hpBg?.destroy();
      m.hpFill?.destroy();
      gameStore.rewardEnemyDefeat(55, 4);
      this.spawnSparkBurst(m.sprite.x, m.sprite.y, 0xfacc15, 16);
      this.spawnFloatingText(m.sprite.x, m.sprite.y - 26, '+55 pts!', '#FDE047');
      // Playful cartoon hop-away when defeated!
      this.tweens.add({
        targets: m.sprite,
        y: m.sprite.y - 120,
        alpha: 0,
        angle: m.dir * -210,
        scale: 0.2,
        duration: 420,
        ease: 'Back.easeIn',
        onComplete: () => m.sprite.destroy(),
      });
    }
  }

  private tryJump() {
    if (this.isDead || this.wonJetski) return;
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    const onFloor = body.blocked.down || body.touching.down;
    const maxJumps = 2; // Always allow agile double jump to dodge coconuts!

    if (onFloor || this.coyoteTimer > 0) {
      body.setVelocityY(-585);
      this.coyoteTimer = 0;
      this.jumpsUsed = 1;
      audioSystem.playJump(false);
    } else if (this.jumpsUsed < maxJumps) {
      body.setVelocityY(-545);
      this.jumpsUsed = 2;
      audioSystem.playJump(true);
      this.spawnSparkBurst(this.davi.x, this.davi.y + 28, 0xfef08a, 6);
    }
  }

  private damagePlayer(amount: number, knockX: number) {
    if (this.invulnTimer > 0 || this.isDead || this.wonJetski) return;
    if (this.activePowers.has('purple')) {
      this.invulnTimer = 0.65;
      this.spawnSparkBurst(this.davi.x, this.davi.y, 0xa855f7, 10);
      this.spawnFloatingText(this.davi.x, this.davi.y - 46, 'ESCUDO!', '#D8B4FE');
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.damageTaken += 1;
    this.invulnTimer = 1.3;
    this.hurtAnimTimer = 0.3;
    audioSystem.playPlayerHurt();
    this.cameras.main.shake(120, 0.008);
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(knockX, -260);

    if (this.hp <= 0) {
      this.isDead = true;
      this.syncHud();
      this.time.delayedCall(800, () => {
        const hud = gameStore.getHud();
        gameStore.onGameOver?.(6, hud.stageScore, hud.stageTrashCollected);
      });
    } else {
      this.syncHud();
    }
  }

  private firePopsicleAttack() {
    if (this.isDead || this.wonJetski || this.attackCooldown > 0) return;
    const superAtk = this.activePowers.has('orange');
    this.attackCooldown = superAtk ? 0.22 : 0.3;
    this.attackAnimTimer = 0.2;

    const tex = superAtk ? 'proj_orange' : 'proj_popsicle';
    const spawnX = this.davi.x + this.facing * 26;
    const spawnY = this.davi.y - 4;
    const pr = this.projectiles.create(spawnX, spawnY, tex) as Phaser.Physics.Arcade.Image;
    pr.setScale(superAtk ? 1.3 : 1.02);
    pr.setFlipX(this.facing < 0);

    // Subtle upward assist when aiming near a tree monkey in front of Davi!
    let vx = this.facing * (superAtk ? 640 : 540);
    let vy = 0;
    let bestD = 430;
    for (const m of this.monkeys) {
      if (!m.alive || !m.sprite.active) continue;
      const dx = m.sprite.x - spawnX;
      const dy = m.sprite.y - spawnY;
      const d = Math.hypot(dx, dy);
      if (d < bestD && dx * this.facing > 20) {
        bestD = d;
        const spd = superAtk ? 650 : 560;
        vx = (dx / d) * spd;
        vy = (dy / d) * spd;
      }
    }

    pr.setVelocity(vx, vy);
    pr.setAngularVelocity(this.facing * 520);
    pr.setData('damage', superAtk ? 2 : 1);
    pr.setDepth(9);
    audioSystem.playThrowPopsicle();
    this.time.delayedCall(1450, () => pr.active && pr.destroy());
  }

  private fireSuperYoyo() {
    if (this.isDead || this.wonJetski || this.activeYoyo || this.yoyoCooldown > 0) return;
    this.attackAnimTimer = 0.28;
    this.yoyoCooldown = 0.85;

    const handX = this.davi.x + this.facing * 22;
    const handY = this.davi.y - 6;
    const speed = 880;

    // Gentle auto-aim toward closest monkey (even up in the palm trees!)
    let aimVx = this.facing * speed;
    let aimVy = 0;
    let bestDist = 470;
    for (const m of this.monkeys) {
      if (!m.alive || !m.sprite.active) continue;
      const dx = m.sprite.x - handX;
      const dy = m.sprite.y - handY;
      const d = Math.hypot(dx, dy);
      if (d < bestDist && dx * this.facing > -30) {
        bestDist = d;
        aimVx = (dx / d) * speed;
        aimVy = (dy / d) * speed;
      }
    }

    const stringGfx = this.add.graphics().setDepth(11);
    const swirl = this.add.image(handX, handY, 'yoyo_swirl').setScale(0.64).setAlpha(0.88).setDepth(11);
    const sprite = this.add.image(handX, handY, 'yoyo_tex').setScale(0.58).setDepth(12);

    this.activeYoyo = {
      sprite,
      swirl,
      stringGfx,
      phase: 'out',
      timer: 0,
      vx: aimVx,
      vy: aimVy,
      hitIds: new Set<string>(),
    };
    audioSystem.playPowerBoost();
    this.spawnSparkBurst(handX, handY, 0x38bdf8, 8);
    this.syncHud();
  }

  private updateSuperYoyo(dt: number) {
    if (this.yoyoCooldown > 0 && !this.activeYoyo) {
      this.yoyoCooldown = Math.max(0, this.yoyoCooldown - dt);
    }
    const yy = this.activeYoyo;
    if (!yy) return;

    yy.timer += dt;
    yy.sprite.angle += 960 * dt;
    yy.swirl.angle -= 720 * dt;

    const handX = this.davi.x + this.facing * 22;
    const handY = this.davi.y - 6;

    if (yy.phase === 'out') {
      yy.sprite.x += yy.vx * dt;
      yy.sprite.y += yy.vy * dt;
      if (Phaser.Math.Distance.Between(handX, handY, yy.sprite.x, yy.sprite.y) >= 420 || yy.timer >= 0.48) {
        yy.phase = 'pause';
        yy.timer = 0;
      }
    } else if (yy.phase === 'pause') {
      if (yy.timer >= 0.08) {
        yy.phase = 'return';
        yy.timer = 0;
        yy.hitIds.clear();
      }
    } else {
      const dx = handX - yy.sprite.x;
      const dy = handY - yy.sprite.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 30 || yy.timer >= 0.72) {
        yy.sprite.destroy();
        yy.swirl.destroy();
        yy.stringGfx.destroy();
        this.activeYoyo = null;
        this.syncHud();
        return;
      }
      yy.sprite.x += (dx / dist) * 940 * dt;
      yy.sprite.y += (dy / dist) * 940 * dt;
    }

    yy.swirl.setPosition(yy.sprite.x, yy.sprite.y);
    yy.stringGfx.clear();
    yy.stringGfx.lineStyle(6, 0x38bdf8, 0.42);
    yy.stringGfx.lineBetween(handX, handY, yy.sprite.x, yy.sprite.y);
    yy.stringGfx.lineStyle(3, 0xffffff, 0.96);
    yy.stringGfx.lineBetween(handX, handY, yy.sprite.x, yy.sprite.y);

    // Hit monkeys
    for (let i = 0; i < this.monkeys.length; i++) {
      const m = this.monkeys[i];
      if (!m.alive || !m.sprite.active) continue;
      const mid = `monkey_${i}`;
      if (yy.hitIds.has(mid)) continue;
      if (Phaser.Math.Distance.Between(yy.sprite.x, yy.sprite.y, m.sprite.x, m.sprite.y) < 66) {
        yy.hitIds.add(mid);
        this.hitMonkey(m, 4);
      }
    }

    // Smash airborne coconuts!
    this.coconuts.getChildren().slice().forEach((cObj) => {
      const coco = cObj as Phaser.Physics.Arcade.Image;
      if (coco?.active && Phaser.Math.Distance.Between(yy.sprite.x, yy.sprite.y, coco.x, coco.y) < 52) {
        this.smashCoconut(coco, true);
      }
    });
  }

  private activatePopsiclePower(id: PopsicleId) {
    if (this.isDead || this.wonJetski) return;
    if (!gameStore.consumePopsicle(id)) return;
    audioSystem.playPowerBoost();

    if (id === 'blue') {
      this.monkeys.forEach((m) => {
        if (m.alive && m.sprite.active) {
          m.frozenTimer = 6;
          m.sprite.setTint(0x7dd3fc);
        }
      });
      gameStore.showToast('Picolé Azul: Macacos congelados!', 'power');
    } else if (id === 'green') {
      this.activePowers.set('green', { remaining: 9, duration: 9 });
      gameStore.showToast('Picolé Verde: Super Velocidade ativada!', 'power');
    } else if (id === 'purple') {
      this.activePowers.set('purple', { remaining: 10, duration: 10 });
      gameStore.showToast('Picolé Roxo: Escudo Mágico ativado!', 'power');
    } else if (id === 'orange') {
      this.activePowers.set('orange', { remaining: 10, duration: 10 });
      gameStore.showToast('Picolé Laranja: Super Ataque (2x dano)!', 'power');
    } else if (id === 'red') {
      this.cameras.main.shake(180, 0.01);
      this.spawnSparkBurst(this.davi.x, this.davi.y, 0xef4444, 24);
      this.monkeys.forEach((m) => {
        if (m.alive && Phaser.Math.Distance.Between(this.davi.x, this.davi.y, m.sprite.x, m.sprite.y) < 460) {
          this.hitMonkey(m, 6);
        }
      });
      this.coconuts.getChildren().slice().forEach((cObj) => {
        const coco = cObj as Phaser.Physics.Arcade.Image;
        if (coco?.active) this.smashCoconut(coco, true);
      });
      gameStore.showToast('Picolé Vermelho: Explosão de energia!', 'power');
    }
    this.syncHud();
  }

  private triggerJetskiVictory() {
    if (this.wonJetski) return;
    this.wonJetski = true;

    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    body.setAllowGravity(false);
    this.jetskiLabel.setVisible(false);
    this.jetskiAura.setVisible(false);

    audioSystem.setTheme('victory');
    audioSystem.playVictory();
    gameStore.showToast('Incrível! Davi conquistou o Jetski Vermelho!', 'gold');

    // Clear remaining airborne coconuts peacefully
    this.coconuts.clear(true, true);

    // Davi hops aboard the Red Jetski and zooms happily with water spray!
    this.davi.setFlipX(false);
    this.davi.setDepth(7);
    this.davi.play('davi_victory');
    this.tweens.killTweensOf(this.jetski);

    this.tweens.add({
      targets: this.davi,
      x: this.jetski.x - 10,
      y: this.jetski.y - 38,
      duration: 420,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: [this.jetski, this.davi],
          x: '+=155',
          duration: 1800,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: this.jetski,
          y: this.jetski.y - 12,
          angle: -6,
          duration: 420,
          yoyo: true,
          repeat: 4,
          ease: 'Sine.easeInOut',
        });
      },
    });

    const banner = this.add
      .text(this.jetski.x - 10, this.floorY - 195, 'JETSKI CONQUISTADO!', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '40px',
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

    // Fireworks & water splash confetti!
    this.time.addEvent({
      delay: 190,
      repeat: 13,
      callback: () => {
        const fx = this.jetski.x + Phaser.Math.Between(-140, 140);
        const fy = this.jetski.y - Phaser.Math.Between(40, 180);
        const col = Phaser.Utils.Array.GetRandom([0xfacc15, 0xef4444, 0x22c55e, 0x38bdf8, 0xf472b6]);
        this.spawnSparkBurst(fx, fy, col, 8);
      },
    });

    const meta = LEVELS[5];
    const summary = gameStore.completeStage(6, meta.title);
    gameStore.updateHud({ rescueCompleted: true, nearInteractable: null });
    this.autoFinishTimer = 999;
    this.time.delayedCall(1200, () => {
      gameStore.onStageCompleted?.(summary);
    });
  }

  private spawnSparkBurst(x: number, y: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.2, 0.2);
      const spd = Phaser.Math.Between(65, 175);
      const dot = this.add.circle(x, y, Phaser.Math.Between(3, 6), color, 0.95).setDepth(14);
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
        fontSize: '18px',
        fontStyle: 'bold',
        color,
        stroke: '#071A38',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(18);
    this.tweens.add({
      targets: t,
      y: y - 44,
      alpha: 0,
      duration: 820,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  public update(_time: number, delta: number) {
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

    if (this.wonJetski) {
      this.autoFinishTimer -= dt;
      if (this.autoFinishTimer <= 0) {
        this.autoFinishTimer = 999;
        this.scene.start('JetskiScene');
      }
      return;
    }
    if (this.isDead) return;

    // Timers
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      this.davi.setAlpha(Math.floor(this.invulnTimer * 14) % 2 === 0 ? 0.55 : 1);
    } else {
      this.davi.setAlpha(1);
    }
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.attackAnimTimer > 0) this.attackAnimTimer -= dt;
    if (this.hurtAnimTimer > 0) this.hurtAnimTimer -= dt;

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

    // Platformer movement
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    const onFloor = body.blocked.down || body.touching.down;
    if (onFloor) {
      this.coyoteTimer = 0.12;
      this.jumpsUsed = 0;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    const vc = gameStore.virtualControls;
    const goLeft = this.cursors.left.isDown || this.keyA.isDown || vc.left;
    const goRight = this.cursors.right.isDown || this.keyD.isDown || vc.right;
    const jumpDown = this.cursors.up.isDown || this.keyW.isDown || this.keySpace.isDown || vc.jump;
    if (jumpDown && !this.jumpWasDown) {
      this.tryJump();
    }
    this.jumpWasDown = jumpDown;

    const moveSpeed = this.activePowers.has('green') ? 390 : 295;
    if (goLeft && !goRight) {
      body.setVelocityX(-moveSpeed);
      this.facing = -1;
      this.davi.setFlipX(true);
    } else if (goRight && !goLeft) {
      body.setVelocityX(moveSpeed);
      this.facing = 1;
      this.davi.setFlipX(false);
    } else {
      body.setVelocityX(Phaser.Math.Linear(body.velocity.x, 0, Math.min(1, dt * 14)));
    }

    // Attacks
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

    // Davi animations (locked scaleY = no feet flicker!)
    if (this.hurtAnimTimer > 0) {
      this.davi.play('davi_hurt', true);
    } else if (this.attackAnimTimer > 0) {
      this.davi.play('davi_attack', true);
    } else if (!onFloor && (this.coyoteTimer <= 0 || body.velocity.y < -40)) {
      this.davi.play(body.velocity.y < 0 ? 'davi_jump' : 'davi_fall', true);
    } else if (Math.abs(body.velocity.x) > 25) {
      this.davi.play('davi_run', true);
    } else {
      this.davi.play('davi_idle', true);
    }

    // Magic purple shield ring
    const shielded = this.activePowers.has('purple');
    this.shieldRing.setVisible(shielded);
    if (shielded) {
      this.shieldRing.setPosition(this.davi.x, this.davi.y);
      this.shieldRing.setScale(1 + Math.sin(this.elapsed * 8) * 0.06);
    }

    // Auto-grant free popsicles when passing the vendor!
    const vDist = Phaser.Math.Distance.Between(this.davi.x, this.davi.y, this.vendor.x, this.vendor.y - 40);
    if (vDist < 78 && !this.vendorGranted) {
      this.vendorGranted = true;
      const amount = Phaser.Utils.Array.GetRandom([10, 15, 20, 25, 30]);
      gameStore.grantFreePopsicles(amount);
      audioSystem.playPurchase();
      this.spawnSparkBurst(this.vendor.x, this.vendor.y - 52, 0xfacc15, 12);
      this.spawnFloatingText(this.vendor.x, this.vendor.y - 96, `+${amount} picolés!`, '#FDE047');
    } else if (vDist > 125) {
      this.vendorGranted = false;
    }

    // Update monkeys (tree throwers + playful ground patrollers)
    for (const m of this.monkeys) {
      if (!m.alive || !m.sprite.active) continue;
      const mb = m.sprite.body as Phaser.Physics.Arcade.Body;
      if (m.hurtTimer > 0) m.hurtTimer -= dt;
      if (m.throwAnimTimer > 0) m.throwAnimTimer -= dt;

      if (m.frozenTimer > 0) {
        m.frozenTimer -= dt;
        mb.setVelocity(0, 0);
        if (m.frozenTimer <= 0) m.sprite.clearTint();
      } else {
        if (m.mode === 'patrol') {
          mb.setVelocityX(m.dir * m.speed);
          if (m.sprite.x <= m.minX) m.dir = 1;
          if (m.sprite.x >= m.maxX) m.dir = -1;
          if (m.throwAnimTimer <= 0 && m.hurtTimer <= 0) {
            m.sprite.setFlipX(m.dir < 0);
            if (this.anims.exists(`${m.key}_run`)) m.sprite.play(`${m.key}_run`, true);
          }
        } else {
          // Gentle sway perched in palm crown
          m.sprite.y = m.baseY + Math.sin(this.elapsed * 2.8 + m.baseX * 0.01) * 4;
          if (m.throwAnimTimer <= 0 && m.hurtTimer <= 0) {
            m.sprite.setFlipX(this.davi.x < m.sprite.x);
            if (this.anims.exists(`${m.key}_idle`)) m.sprite.play(`${m.key}_idle`, true);
          }
        }

        m.throwTimer -= dt;
        if (m.throwTimer <= 0) {
          m.throwTimer = m.throwInterval + Phaser.Math.FloatBetween(-0.25, 0.35);
          this.throwCoconutFrom(m);
        }
      }

      if (m.hpBg && m.hpFill) {
        const yBar = m.sprite.y - 42;
        m.hpBg.setPosition(m.sprite.x, yBar);
        const ratio = Math.max(0, m.hp / m.maxHp);
        m.hpFill.setPosition(m.sprite.x - 21 * (1 - ratio), yBar);
        m.hpFill.setDisplaySize(42 * ratio, 4);
      }
    }

    // Check if Davi fell into the cove water next to the pier -> hop straight onto Jetski!
    const distToJetski = Phaser.Math.Distance.Between(this.davi.x, this.davi.y, this.jetski.x, this.jetski.y);
    if (distToJetski < 118 || this.davi.x >= 2690) {
      this.triggerJetskiVictory();
      return;
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.syncHud();
    }
  }

  private syncHud() {
    const activeList: ActivePowerTimer[] = [];
    this.activePowers.forEach((v, id) => {
      activeList.push({ id, remaining: v.remaining, duration: v.duration });
    });
    const progress = Phaser.Math.Clamp((this.davi.x - 135) / (2740 - 135), 0.03, 0.99);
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
