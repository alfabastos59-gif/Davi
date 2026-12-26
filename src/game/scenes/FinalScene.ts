import Phaser from 'phaser';
import { ActivePowerTimer, LEVELS, PopsicleId } from '../../types/game';
import { generateAllGameSprites } from '../config/spriteFactory';
import { audioSystem } from '../systems/audioSystem';
import { GameCommand, gameStore } from '../systems/store';

interface FishEnemy {
  sprite: Phaser.Physics.Arcade.Sprite;
  variant: 'evil_fish_orange' | 'evil_fish_purple' | 'evil_fish_green';
  hp: number;
  maxHp: number;
  baseY: number;
  minX: number;
  maxX: number;
  dir: number;
  speed: number;
  waveAmp: number;
  waveFreq: number;
  phase: number;
  alive: boolean;
  hurtTimer: number;
  frozenTimer: number;
  hpBg?: Phaser.GameObjects.Rectangle;
  hpFill?: Phaser.GameObjects.Rectangle;
}

interface FloatingMine {
  sprite: Phaser.Physics.Arcade.Image;
  baseX: number;
  baseY: number;
  ampY: number;
  ampX: number;
  freq: number;
  phase: number;
  spinSpeed: number;
  alive: boolean;
}

export class FinalScene extends Phaser.Scene {
  private davi!: Phaser.Physics.Arcade.Sprite;
  private useDiverSheet = false;
  private useSwimGif = false;
  private daviBaseScale = 0.59;
  private shieldRing!: Phaser.GameObjects.Arc;
  private mermaid!: Phaser.GameObjects.Sprite;
  private cage!: Phaser.GameObjects.Image;
  private padlock!: Phaser.GameObjects.Arc;
  private promptText!: Phaser.GameObjects.Text;

  private worldWidth = 2640;
  private worldHeight = 720;
  private floorY = 618;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyX!: Phaser.Input.Keyboard.Key;
  private keyJ!: Phaser.Input.Keyboard.Key;
  private keyZ!: Phaser.Input.Keyboard.Key;
  private keyC!: Phaser.Input.Keyboard.Key;
  private keyK!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private keyI!: Phaser.Input.Keyboard.Key;
  private hotkeys: Phaser.Input.Keyboard.Key[] = [];

  private bubbles: Array<{ img: Phaser.GameObjects.Image; speed: number; phase: number }> = [];
  private bonusCoins!: Phaser.Physics.Arcade.StaticGroup;
  private trashGroup!: Phaser.Physics.Arcade.StaticGroup;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private fishes: FishEnemy[] = [];
  private mines: FloatingMine[] = [];
  private activePowers = new Map<PopsicleId, { remaining: number; duration: number }>();

  // Super Ioiô underwater boomerang state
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
  private attackCooldown = 0;
  private attackAnimTimer = 0;
  private hurtAnimTimer = 0;
  private bubbleEmitAccum = 0;
  private isDead = false;
  private rescued = false;
  private autoFinishTimer = 0;
  private elapsed = 0;
  private hudAccum = 0;
  private facing = 1;
  private unsubCmd: (() => void) | null = null;

  constructor() {
    super('FinalScene');
  }

  public create() {
    generateAllGameSprites(this);
    this.rescued = false;
    this.isDead = false;
    this.autoFinishTimer = 0;
    this.elapsed = 0;
    this.hudAccum = 0;
    this.facing = 1;
    this.hp = 5;
    this.maxHp = 5;
    this.damageTaken = 0;
    this.invulnTimer = 0;
    this.attackCooldown = 0;
    this.attackAnimTimer = 0;
    this.hurtAnimTimer = 0;
    this.yoyoCooldown = 0;
    this.bubbleEmitAccum = 0;
    this.activeYoyo = null;
    this.bubbles = [];
    this.fishes = [];
    this.mines = [];
    this.activePowers.clear();

    const meta = LEVELS[4];
    const totalTrash = 6;
    gameStore.beginLevelRun(5, meta.title, totalTrash);
    gameStore.updateHud({
      hp: this.hp,
      maxHp: this.maxHp,
      stageTrashCollected: 0,
      stageTrashTotal: totalTrash,
      progress: 0.04,
      nearInteractable: null,
      boss: null,
      rescueCompleted: false,
      yoyoReady: true,
      yoyoSupercharged: true,
    });
    audioSystem.setTheme('reef');

    this.physics.world.setBounds(0, 74, this.worldWidth, this.floorY - 108);
    this.cameras.main.setBounds(0, 0, this.worldWidth, this.worldHeight);

    this.buildDeepSeaBackdrop();

    // Sandy/coral reef seabed floor
    const floorGroup = this.physics.add.staticGroup();
    const tileW = 190;
    for (let x = tileW / 2; x <= this.worldWidth + tileW; x += tileW) {
      const tile = floorGroup.create(x, this.floorY + 62, 'plat_reef') as Phaser.Physics.Arcade.Image;
      tile.setDisplaySize(tileW + 4, 124);
      tile.refreshBody();
    }

    // Floating coins scattered across swimming lanes
    this.bonusCoins = this.physics.add.staticGroup();
    const coinCoords: Array<[number, number]> = [
      [340, 360],
      [420, 310],
      [500, 290],
      [740, 420],
      [820, 380],
      [1060, 260],
      [1140, 260],
      [1380, 440],
      [1460, 390],
      [1720, 300],
      [1800, 260],
      [2040, 390],
    ];
    coinCoords.forEach(([cx, cy], i) => {
      const coin = this.bonusCoins.create(cx, cy, 'coin') as Phaser.Physics.Arcade.Image;
      coin.setScale(1.06);
      coin.setData('uid', `dive_coin_${i}`);
      coin.refreshBody();
      this.tweens.add({
        targets: coin,
        y: cy - 10,
        duration: 950 + i * 65,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // Underwater recyclable trash items floating gently
    this.trashGroup = this.physics.add.staticGroup();
    const trashSpecs: Array<{ x: number; y: number; kind: 'bottle' | 'cap' | 'straw' }> = [
      { x: 580, y: 470, kind: 'bottle' },
      { x: 930, y: 310, kind: 'cap' },
      { x: 1260, y: 495, kind: 'straw' },
      { x: 1580, y: 270, kind: 'bottle' },
      { x: 1890, y: 465, kind: 'cap' },
      { x: 2120, y: 315, kind: 'straw' },
    ];
    trashSpecs.forEach((tr, i) => {
      const tex = tr.kind === 'bottle' ? 'trash_bottle' : tr.kind === 'cap' ? 'trash_cap' : 'trash_straw';
      const item = this.trashGroup.create(tr.x, tr.y, tex) as Phaser.Physics.Arcade.Image;
      item.setScale(1.08);
      item.setData('uid', `dive_trash_${i}`);
      item.setData('kind', tr.kind);
      item.refreshBody();
      this.tweens.add({
        targets: item,
        y: tr.y - 12,
        angle: { from: -9, to: 9 },
        duration: 1200 + i * 90,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // Projectiles group (no gravity underwater!)
    this.projectiles = this.physics.add.group({ allowGravity: false });

    // Mermaid pedestal & cage at the deep-sea pearl grotto (far right)
    const cageX = 2360;
    const cageY = this.floorY - 82;
    const pedestal = this.add.graphics().setDepth(3);
    pedestal.fillStyle(0xfef3c7, 0.92);
    pedestal.fillRoundedRect(cageX - 92, this.floorY - 18, 184, 22, 10);
    pedestal.lineStyle(3, 0xd97706, 0.9);
    pedestal.strokeRoundedRect(cageX - 92, this.floorY - 18, 184, 22, 10);

    const aura = this.add.circle(cageX, cageY, 88, 0x34d399, 0.22).setDepth(3);
    this.tweens.add({
      targets: aura,
      scaleX: 1.2,
      scaleY: 1.2,
      alpha: 0.34,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.mermaid = this.add.sprite(cageX, cageY - 4, 'mermaid_sheet', 2).setDepth(5);
    const isHdMermaid = this.mermaid.height > 120;
    this.mermaid.setScale(isHdMermaid ? 0.72 : 1.22);
    if (this.anims.exists('mermaid_scared')) {
      this.mermaid.play('mermaid_scared');
    }
    this.tweens.add({
      targets: this.mermaid,
      y: cageY - 16,
      angle: { from: -4, to: 4 },
      duration: 1100,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.cage = this.add.image(cageX, cageY - 2, 'cage_tex').setDepth(6);
    this.cage.setScale(isHdMermaid ? 1.32 : 1.22).setAlpha(0.84);

    this.padlock = this.add.circle(cageX - 48, cageY + 4, 12, 0xfacc15, 1).setDepth(7);
    this.padlock.setStrokeStyle(3, 0x78350f);
    this.tweens.add({
      targets: this.padlock,
      scale: 1.22,
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.promptText = this.add
      .text(cageX, cageY - 108, 'Encoste ou aperte E para salvar a Sereia!', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '18px',
        color: '#FEF08A',
        stroke: '#071A38',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(8);
    this.tweens.add({
      targets: this.promptText,
      y: cageY - 120,
      duration: 850,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Davi in Scuba Diving Suit! (free 360° swimming physics with GIF animation)
    this.useDiverSheet = this.textures.exists('davi_diver_sheet');
    this.useSwimGif =
      this.textures.exists('davi_swim_sheet') && this.anims.exists('diver_gif_swim');
    const sheetKey = this.useSwimGif
      ? 'davi_swim_sheet'
      : this.useDiverSheet
        ? 'davi_diver_sheet'
        : 'davi_sheet';
    this.davi = this.physics.add.sprite(160, 340, sheetKey, 0).setDepth(10);
    this.davi.setCollideWorldBounds(true);
    const isHd = this.davi.height > 100;
    this.daviBaseScale = this.useSwimGif ? 0.64 : isHd ? 0.62 : 1.06;
    this.davi.setScale(this.daviBaseScale);
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false); // Free 360° swimming buoyancy!
    body.setDrag(150, 145);
    if (this.useSwimGif) {
      body.setSize(94, 76);
      body.setOffset(34, 34);
      this.davi.setAngle(0);
    } else if (isHd) {
      body.setSize(76, 76);
      body.setOffset(26, 42);
      this.davi.setAngle(28);
    } else {
      body.setSize(40, 40);
      body.setOffset(12, 22);
      this.davi.setAngle(28);
    }
    this.playDiverAnim('swim');
    this.davi.anims.timeScale = 0.55;

    // Magic purple shield ring
    this.shieldRing = this.add.circle(this.davi.x, this.davi.y, 46, 0xa855f7, 0.22).setDepth(9);
    this.shieldRing.setStrokeStyle(4, 0xd8b4fe, 0.9);
    this.shieldRing.setVisible(false);

    // Spawn Angry Underwater Fish Patrols!
    const fishLayout: Array<{
      x: number;
      y: number;
      variant: 'evil_fish_orange' | 'evil_fish_purple' | 'evil_fish_green';
      minX: number;
      maxX: number;
      hp: number;
      speed: number;
      scale: number;
      amp: number;
    }> = [
      { x: 520, y: 310, variant: 'evil_fish_orange', minX: 360, maxX: 680, hp: 2, speed: 120, scale: 0.62, amp: 32 },
      { x: 760, y: 470, variant: 'evil_fish_orange', minX: 610, maxX: 940, hp: 2, speed: 135, scale: 0.64, amp: 26 },
      { x: 960, y: 240, variant: 'evil_fish_purple', minX: 780, maxX: 1140, hp: 3, speed: 175, scale: 0.68, amp: 42 },
      { x: 1180, y: 430, variant: 'evil_fish_orange', minX: 1010, maxX: 1340, hp: 2, speed: 130, scale: 0.64, amp: 35 },
      { x: 1390, y: 270, variant: 'evil_fish_green', minX: 1200, maxX: 1580, hp: 4, speed: 145, scale: 0.78, amp: 38 },
      { x: 1620, y: 460, variant: 'evil_fish_purple', minX: 1440, maxX: 1780, hp: 3, speed: 185, scale: 0.68, amp: 44 },
      { x: 1840, y: 290, variant: 'evil_fish_orange', minX: 1680, maxX: 2010, hp: 3, speed: 155, scale: 0.68, amp: 36 },
      { x: 2040, y: 440, variant: 'evil_fish_green', minX: 1840, maxX: 2210, hp: 5, speed: 160, scale: 0.86, amp: 48 },
      { x: 2150, y: 245, variant: 'evil_fish_purple', minX: 1960, maxX: 2240, hp: 4, speed: 190, scale: 0.74, amp: 34 },
    ];
    fishLayout.forEach((fs, idx) => this.spawnEvilFish(fs, idx));

    // Spawn Floating Submarine Mines (bobbing & rotating underwater hazards!)
    const mineLayout: Array<{ x: number; y: number; scale: number; ampY: number; spin: number }> = [
      { x: 355, y: 495, scale: 0.56, ampY: 22, spin: 16 },
      { x: 470, y: 195, scale: 0.52, ampY: 26, spin: -18 },
      { x: 650, y: 365, scale: 0.62, ampY: 30, spin: 14 },
      { x: 855, y: 215, scale: 0.54, ampY: 24, spin: -15 },
      { x: 995, y: 505, scale: 0.60, ampY: 22, spin: 20 },
      { x: 1140, y: 345, scale: 0.56, ampY: 28, spin: -16 },
      { x: 1320, y: 185, scale: 0.52, ampY: 24, spin: 18 },
      { x: 1495, y: 490, scale: 0.64, ampY: 26, spin: -14 },
      { x: 1695, y: 220, scale: 0.58, ampY: 30, spin: 16 },
      { x: 1915, y: 365, scale: 0.60, ampY: 28, spin: -20 },
      { x: 2105, y: 505, scale: 0.54, ampY: 20, spin: 15 },
    ];
    mineLayout.forEach((ms, idx) => this.spawnFloatingMine(ms, idx));

    // Colliders & Overlaps
    this.physics.add.collider(this.davi, floorGroup);
    this.physics.add.overlap(this.davi, this.bonusCoins, (_p, c) => {
      const coinImg = c as Phaser.Physics.Arcade.Image;
      const uid = String(coinImg.getData('uid') || '');
      if (gameStore.collectCoin(uid, 2)) {
        audioSystem.playCoin();
        this.spawnSparkBurst(coinImg.x, coinImg.y, 0xfacc15, 8);
      }
      coinImg.destroy();
    });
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

    // Camera follow smoothly across the underwater world
    this.cameras.main.startFollow(this.davi, true, 0.1, 0.1);
    this.cameras.main.setDeadzone(110, 80);

    // Keyboard bindings
    const kb = this.input.keyboard!;
    this.cursors = kb.createCursorKeys();
    this.keyA = kb.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.keyD = kb.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.keyW = kb.addKey(Phaser.Input.Keyboard.KeyCodes.W);
    this.keyS = kb.addKey(Phaser.Input.Keyboard.KeyCodes.S);
    this.keySpace = kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.keyX = kb.addKey(Phaser.Input.Keyboard.KeyCodes.X);
    this.keyJ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.J);
    this.keyZ = kb.addKey(Phaser.Input.Keyboard.KeyCodes.Z);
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

    this.unsubCmd = gameStore.onCommand((cmd: GameCommand) => {
      if (!this.scene.isActive()) return;
      if (cmd.type === 'TRIGGER_INTERACT' && !this.rescued) {
        const dist = Phaser.Math.Distance.Between(this.davi.x, this.davi.y, this.mermaid.x, this.mermaid.y);
        if (dist < 220) {
          this.triggerRescueSequence();
        }
      } else if (cmd.type === 'TRIGGER_JUMP' && !this.rescued && !this.isDead) {
        const b = this.davi.body as Phaser.Physics.Arcade.Body;
        b.setVelocityY(-290);
        this.emitOxygenBubble(2);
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

    gameStore.showToast('Modo Mergulho! Segure ↑ para subir, enfrente os peixes e salve a Sereia!', 'power');
    this.syncHud();
  }

  private playDiverAnim(state: 'idle' | 'swim' | 'up' | 'down' | 'attack' | 'hurt' | 'victory') {
    if (this.useSwimGif) {
      if (state === 'victory' && this.useDiverSheet && this.anims.exists('diver_victory')) {
        this.daviBaseScale = 0.62;
        this.davi.setScale(this.daviBaseScale);
        this.davi.setAngle(0);
        this.davi.anims.timeScale = 1;
        this.davi.play('diver_victory', true);
        return;
      }
      const gifKey =
        state === 'attack'
          ? 'diver_gif_attack'
          : state === 'hurt'
            ? 'diver_gif_hurt'
            : 'diver_gif_swim';
      if (this.anims.exists(gifKey)) {
        this.davi.play(gifKey, true);
        return;
      }
    }

    const map = this.useDiverSheet
      ? {
          idle: 'diver_idle',
          swim: 'diver_swim',
          up: 'diver_up',
          down: 'diver_down',
          attack: 'diver_attack',
          hurt: 'diver_hurt',
          victory: 'diver_victory',
        }
      : {
          idle: 'davi_idle',
          swim: 'davi_run',
          up: 'davi_jump',
          down: 'davi_fall',
          attack: 'davi_attack',
          hurt: 'davi_hurt',
          victory: 'davi_victory',
        };
    const key = map[state];
    if (this.anims.exists(key)) {
      this.davi.play(key, true);
    }
  }

  private spawnEvilFish(
    spec: {
      x: number;
      y: number;
      variant: 'evil_fish_orange' | 'evil_fish_purple' | 'evil_fish_green';
      minX: number;
      maxX: number;
      hp: number;
      speed: number;
      scale: number;
      amp: number;
    },
    idx: number,
  ) {
    const spr = this.physics.add.sprite(spec.x, spec.y, spec.variant, 0).setDepth(8);
    const isHdFish = spr.width > 90;
    spr.setScale(isHdFish ? spec.scale : spec.scale * 1.45);
    const fb = spr.body as Phaser.Physics.Arcade.Body;
    fb.setAllowGravity(false);
    if (isHdFish) {
      fb.setSize(82, 56);
      fb.setOffset(23, 20);
    } else {
      fb.setSize(42, 30);
      fb.setOffset(11, 9);
    }
    if (this.anims.exists(`${spec.variant}_swim`)) {
      spr.play(`${spec.variant}_swim`);
    }

    let hpBg: Phaser.GameObjects.Rectangle | undefined;
    let hpFill: Phaser.GameObjects.Rectangle | undefined;
    if (spec.hp > 2) {
      hpBg = this.add.rectangle(spec.x, spec.y - 38, 48, 6, 0x071a38, 0.8).setDepth(9);
      hpFill = this.add.rectangle(spec.x, spec.y - 38, 44, 4, 0xf97316, 1).setDepth(9);
    }

    const fish: FishEnemy = {
      sprite: spr,
      variant: spec.variant,
      hp: spec.hp,
      maxHp: spec.hp,
      baseY: spec.y,
      minX: spec.minX,
      maxX: spec.maxX,
      dir: idx % 2 === 0 ? -1 : 1,
      speed: spec.speed,
      waveAmp: spec.amp,
      waveFreq: 1.8 + (idx % 3) * 0.45,
      phase: idx * 1.1,
      alive: true,
      hurtTimer: 0,
      frozenTimer: 0,
      hpBg,
      hpFill,
    };
    this.fishes.push(fish);

    // Projectile hits fish
    this.physics.add.overlap(spr, this.projectiles, (_fishSpr, proj) => {
      if (!fish.alive) return;
      const pr = proj as Phaser.Physics.Arcade.Image;
      if (!pr || !pr.active || pr === (spr as unknown)) return;
      const dmg = (pr.getData('damage') as number) || 1;
      pr.destroy();
      this.hitFish(fish, dmg);
    });

    // Fish bumps Davi
    this.physics.add.overlap(this.davi, spr, () => {
      if (!fish.alive || this.rescued || this.isDead || this.invulnTimer > 0) return;
      if (fish.frozenTimer > 0) {
        this.hitFish(fish, 2);
        return;
      }
      const knockX = this.davi.x < spr.x ? -240 : 240;
      this.damagePlayer(1, knockX);
    });
  }

  private hitFish(f: FishEnemy, dmg: number) {
    if (!f.alive || !f.sprite.active) return;
    f.hp -= dmg;
    f.hurtTimer = 0.22;
    audioSystem.playCrabHit();
    this.spawnSparkBurst(f.sprite.x, f.sprite.y, 0x7dd3fc, 7);
    f.sprite.setTint(0xfef08a);
    if (f.sprite.texture.frameTotal > 4) {
      f.sprite.setFrame(3);
    }
    this.time.delayedCall(120, () => {
      if (f.alive && f.sprite.active) {
        f.sprite.clearTint();
        if (this.anims.exists(`${f.variant}_swim`)) {
          f.sprite.play(`${f.variant}_swim`, true);
        }
      }
    });

    if (f.hp <= 0) {
      f.alive = false;
      f.hpBg?.destroy();
      f.hpFill?.destroy();
      gameStore.rewardEnemyDefeat(45, 3);
      this.spawnSparkBurst(f.sprite.x, f.sprite.y, 0xfacc15, 14);
      this.spawnFloatingText(f.sprite.x, f.sprite.y - 24, '+45 pts!', '#FDE047');
      this.tweens.add({
        targets: f.sprite,
        alpha: 0,
        scale: 0.15,
        angle: f.dir * -180,
        duration: 320,
        onComplete: () => f.sprite.destroy(),
      });
    }
  }

  private spawnFloatingMine(
    spec: { x: number; y: number; scale: number; ampY: number; spin: number },
    idx: number,
  ) {
    const spr = this.physics.add.image(spec.x, spec.y, 'mine_tex').setDepth(7);
    spr.setScale(spec.scale);
    const mb = spr.body as Phaser.Physics.Arcade.Body;
    mb.setAllowGravity(false);
    mb.setImmovable(true);
    // Forgiving circular hitbox slightly inside the spikes
    const radius = 34;
    mb.setCircle(radius, spr.width / 2 - radius, spr.height / 2 - radius);

    const mine: FloatingMine = {
      sprite: spr,
      baseX: spec.x,
      baseY: spec.y,
      ampY: spec.ampY,
      ampX: 8 + (idx % 3) * 4,
      freq: 1.15 + (idx % 4) * 0.22,
      phase: idx * 1.35,
      spinSpeed: spec.spin,
      alive: true,
    };
    this.mines.push(mine);

    // Popsicle shot detonates the mine!
    this.physics.add.overlap(spr, this.projectiles, (_mineSpr, proj) => {
      if (!mine.alive) return;
      const pr = proj as Phaser.Physics.Arcade.Image;
      if (!pr || !pr.active) return;
      pr.destroy();
      this.explodeMine(mine, true);
    });

    // Davi touches the mine -> explodes & hurts (unless shielded)
    this.physics.add.overlap(this.davi, spr, () => {
      if (!mine.alive || this.rescued || this.isDead) return;
      const knockX = this.davi.x < spr.x ? -290 : 290;
      this.explodeMine(mine, false);
      this.damagePlayer(1, knockX);
    });
  }

  private explodeMine(mine: FloatingMine, destroyedByPlayer: boolean) {
    if (!mine.alive) return;
    mine.alive = false;
    const mx = mine.sprite.x;
    const my = mine.sprite.y;
    const baseScale = mine.sprite.scale;
    mine.sprite.destroy();

    audioSystem.playCrabHit();
    this.cameras.main.shake(170, 0.009);

    // Fiery cartoon "Explosão" burst from the reference sheet
    const blast = this.add.image(mx, my, 'mine_explode_tex').setDepth(15).setScale(baseScale * 0.65);
    this.tweens.add({
      targets: blast,
      scale: baseScale * 1.68,
      angle: Phaser.Math.Between(-18, 18),
      alpha: { from: 1, to: 0 },
      duration: 460,
      ease: 'Cubic.easeOut',
      onComplete: () => blast.destroy(),
    });

    this.spawnSparkBurst(mx, my, 0xf97316, 14);
    this.spawnSparkBurst(mx, my, 0xfef08a, 10);

    // Rising shockwave bubbles
    for (let i = 0; i < 6; i++) {
      const bx = mx + Phaser.Math.Between(-24, 24);
      const by = my + Phaser.Math.Between(-18, 18);
      const b = this.add.image(bx, by, 'particle_bubble').setDepth(12).setScale(Phaser.Math.FloatBetween(0.55, 1.1));
      this.tweens.add({
        targets: b,
        y: by - Phaser.Math.Between(65, 135),
        x: bx + Phaser.Math.Between(-26, 26),
        alpha: 0,
        duration: Phaser.Math.Between(520, 900),
        ease: 'Sine.easeOut',
        onComplete: () => b.destroy(),
      });
    }

    if (destroyedByPlayer) {
      gameStore.rewardEnemyDefeat(30, 2);
      this.spawnFloatingText(mx, my - 26, 'BOOM! +30 pts', '#FDE047');
    } else {
      this.spawnFloatingText(mx, my - 26, 'BOOM!', '#FB923C');
    }

    // Blast wave also damages nearby angry fish!
    for (const f of this.fishes) {
      if (f.alive && f.sprite.active && Phaser.Math.Distance.Between(mx, my, f.sprite.x, f.sprite.y) < 165) {
        this.hitFish(f, 3);
      }
    }
  }

  private damagePlayer(amount: number, knockX: number) {
    if (this.invulnTimer > 0 || this.isDead || this.rescued) return;
    if (this.activePowers.has('purple')) {
      this.invulnTimer = 0.7;
      this.spawnSparkBurst(this.davi.x, this.davi.y, 0xa855f7, 10);
      this.spawnFloatingText(this.davi.x, this.davi.y - 46, 'ESCUDO!', '#D8B4FE');
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.damageTaken += 1;
    this.invulnTimer = 1.35;
    this.hurtAnimTimer = 0.32;
    audioSystem.playPlayerHurt();
    this.cameras.main.shake(120, 0.007);
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(knockX, -120);

    if (this.hp <= 0) {
      this.isDead = true;
      this.syncHud();
      this.time.delayedCall(800, () => {
        const hud = gameStore.getHud();
        gameStore.onGameOver?.(5, hud.stageScore, hud.stageTrashCollected);
      });
    } else {
      this.syncHud();
    }
  }

  private firePopsicleAttack() {
    if (this.isDead || this.rescued || this.attackCooldown > 0) return;
    const superAtk = this.activePowers.has('orange');
    this.attackCooldown = superAtk ? 0.22 : 0.3;
    this.attackAnimTimer = 0.2;

    const tex = superAtk ? 'proj_orange' : 'proj_popsicle';
    const spawnX = this.davi.x + this.facing * 28;
    const spawnY = this.davi.y - 2;
    const pr = this.projectiles.create(spawnX, spawnY, tex) as Phaser.Physics.Arcade.Image;
    pr.setScale(superAtk ? 1.32 : 1.02);
    pr.setFlipX(this.facing < 0);
    pr.setVelocityX(this.facing * (superAtk ? 610 : 520));
    pr.setAngularVelocity(this.facing * 520);
    pr.setData('damage', superAtk ? 2 : 1);
    pr.setDepth(9);
    audioSystem.playThrowPopsicle();
    this.spawnSparkBurst(spawnX, spawnY, 0x7dd3fc, 4);
    this.time.delayedCall(1500, () => pr.active && pr.destroy());
  }

  private fireSuperYoyo() {
    if (this.isDead || this.rescued || this.activeYoyo || this.yoyoCooldown > 0) return;
    this.attackAnimTimer = 0.28;
    this.yoyoCooldown = 0.85;

    const handX = this.davi.x + this.facing * 22;
    const handY = this.davi.y - 2;
    const speed = 840;

    // Gentle auto-aim toward closest fish in front of Davi
    let aimVx = this.facing * speed;
    let aimVy = 0;
    let bestDist = 420;
    for (const f of this.fishes) {
      if (!f.alive || !f.sprite.active) continue;
      const dx = f.sprite.x - handX;
      const dy = f.sprite.y - handY;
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
    const handY = this.davi.y - 2;

    if (yy.phase === 'out') {
      yy.sprite.x += yy.vx * dt;
      yy.sprite.y += yy.vy * dt;
      if (Phaser.Math.Distance.Between(handX, handY, yy.sprite.x, yy.sprite.y) >= 380 || yy.timer >= 0.46) {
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
      yy.sprite.x += (dx / dist) * 920 * dt;
      yy.sprite.y += (dy / dist) * 920 * dt;
    }

    yy.swirl.setPosition(yy.sprite.x, yy.sprite.y);
    yy.stringGfx.clear();
    yy.stringGfx.lineStyle(6, 0x38bdf8, 0.42);
    yy.stringGfx.lineBetween(handX, handY, yy.sprite.x, yy.sprite.y);
    yy.stringGfx.lineStyle(3, 0xffffff, 0.96);
    yy.stringGfx.lineBetween(handX, handY, yy.sprite.x, yy.sprite.y);

    for (let i = 0; i < this.fishes.length; i++) {
      const f = this.fishes[i];
      if (!f.alive || !f.sprite.active) continue;
      const fid = `fish_${i}`;
      if (yy.hitIds.has(fid)) continue;
      if (Phaser.Math.Distance.Between(yy.sprite.x, yy.sprite.y, f.sprite.x, f.sprite.y) < 68) {
        yy.hitIds.add(fid);
        this.hitFish(f, 4);
        this.spawnSparkBurst(f.sprite.x, f.sprite.y, 0xfef08a, 10);
      }
    }

    // Super Ioiô also safely blasts floating mines!
    for (let i = 0; i < this.mines.length; i++) {
      const m = this.mines[i];
      if (!m.alive || !m.sprite.active) continue;
      const mid = `mine_${i}`;
      if (yy.hitIds.has(mid)) continue;
      if (Phaser.Math.Distance.Between(yy.sprite.x, yy.sprite.y, m.sprite.x, m.sprite.y) < 62) {
        yy.hitIds.add(mid);
        this.explodeMine(m, true);
      }
    }
  }

  private activatePopsiclePower(id: PopsicleId) {
    if (this.isDead || this.rescued) return;
    if (!gameStore.consumePopsicle(id)) return;
    audioSystem.playPowerBoost();

    if (id === 'blue') {
      this.fishes.forEach((f) => {
        if (f.alive && f.sprite.active) {
          f.frozenTimer = 6;
          f.sprite.setTint(0x7dd3fc);
        }
      });
      gameStore.showToast('Picolé Azul: Peixes congelados!', 'power');
    } else if (id === 'green') {
      this.activePowers.set('green', { remaining: 9, duration: 9 });
      gameStore.showToast('Picolé Verde: Nado turbo ativado!', 'power');
    } else if (id === 'purple') {
      this.activePowers.set('purple', { remaining: 10, duration: 10 });
      gameStore.showToast('Picolé Roxo: Escudo mágico ativado!', 'power');
    } else if (id === 'orange') {
      this.activePowers.set('orange', { remaining: 10, duration: 10 });
      gameStore.showToast('Picolé Laranja: Super ataque ativado!', 'power');
    } else if (id === 'red') {
      this.cameras.main.shake(180, 0.01);
      this.spawnSparkBurst(this.davi.x, this.davi.y, 0xef4444, 24);
      this.fishes.forEach((f) => {
        if (f.alive && Phaser.Math.Distance.Between(this.davi.x, this.davi.y, f.sprite.x, f.sprite.y) < 420) {
          this.hitFish(f, 6);
        }
      });
      this.mines.forEach((m) => {
        if (m.alive && Phaser.Math.Distance.Between(this.davi.x, this.davi.y, m.sprite.x, m.sprite.y) < 420) {
          this.explodeMine(m, true);
        }
      });
      gameStore.showToast('Picolé Vermelho: Explosão submarina!', 'power');
    }
    this.syncHud();
  }

  private emitOxygenBubble(count = 1) {
    for (let i = 0; i < count; i++) {
      const bx = this.davi.x - this.facing * 12 + Phaser.Math.Between(-8, 8);
      const by = this.davi.y - 16 + Phaser.Math.Between(-6, 6);
      const b = this.add.circle(bx, by, Phaser.Math.Between(3, 6), 0xe0f2fe, 0.72).setDepth(9);
      b.setStrokeStyle(1.5, 0x7dd3fc, 0.9);
      this.tweens.add({
        targets: b,
        y: by - Phaser.Math.Between(70, 140),
        x: bx + Phaser.Math.Between(-18, 18),
        alpha: 0,
        scale: 1.4,
        duration: Phaser.Math.Between(650, 1100),
        ease: 'Sine.easeOut',
        onComplete: () => b.destroy(),
      });
    }
  }

  private buildDeepSeaBackdrop() {
    if (this.textures.exists('bg_rescue')) {
      const src = this.textures.get('bg_rescue').getSourceImage();
      const scale = this.worldHeight / src.height;
      const drawnW = src.width * scale;
      for (let x = 0; x < this.worldWidth + drawnW; x += drawnW - 2) {
        const flip = Math.round(x / drawnW) % 2 === 1;
        this.add
          .image(x + drawnW / 2, this.worldHeight / 2, 'bg_rescue')
          .setOrigin(0.5)
          .setScale(scale)
          .setFlipX(flip)
          .setDepth(-10);
      }
    } else {
      const bg = this.add.graphics().setDepth(-10);
      bg.fillGradientStyle(0x0369a1, 0x0ea5e9, 0x082f49, 0x0f766e, 1);
      bg.fillRect(0, 0, this.worldWidth, this.worldHeight);
    }

    // Subtle deep-ocean blue wash + diagonal sunbeams
    this.add
      .rectangle(this.worldWidth / 2, this.worldHeight / 2, this.worldWidth, this.worldHeight, 0x0284c7, 0.14)
      .setDepth(-9);

    const rays = this.add.graphics().setDepth(-8).setBlendMode(Phaser.BlendModes.ADD);
    for (let rx = 180; rx < this.worldWidth; rx += 380) {
      rays.fillStyle(0x7dd3fc, 0.08);
      rays.beginPath();
      rays.moveTo(rx, 0);
      rays.lineTo(rx + 120, 0);
      rays.lineTo(rx + 260, this.worldHeight);
      rays.lineTo(rx + 80, this.worldHeight);
      rays.closePath();
      rays.fill();
    }

    // Subtle ambient rising underwater bubbles (using real particle_bubble texture)
    for (let i = 0; i < 28; i++) {
      const bx = Phaser.Math.Between(30, this.worldWidth - 30);
      const by = Phaser.Math.Between(40, this.worldHeight - 40);
      const img = this.add.image(bx, by, 'particle_bubble').setDepth(-4);
      img.setScale(Phaser.Math.FloatBetween(0.45, 1.05));
      img.setAlpha(Phaser.Math.FloatBetween(0.28, 0.62));
      this.bubbles.push({
        img,
        speed: Phaser.Math.FloatBetween(22, 54),
        phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }
  }

  private triggerRescueSequence() {
    if (this.rescued) return;
    this.rescued = true;

    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.promptText.setVisible(false);
    this.padlock.destroy();
    audioSystem.setTheme('victory');
    audioSystem.playVictory();
    gameStore.showToast('Você salvou a Sereia no fundo do mar!', 'gold');

    // Clear remaining active fish peacefully
    this.fishes.forEach((f) => {
      if (f.alive) {
        f.alive = false;
        f.hpBg?.destroy();
        f.hpFill?.destroy();
        this.tweens.add({ targets: f.sprite, alpha: 0, duration: 400, onComplete: () => f.sprite.destroy() });
      }
    });
    this.mines.forEach((m) => {
      if (m.alive) {
        m.alive = false;
        this.tweens.add({ targets: m.sprite, alpha: 0, scale: 0.1, duration: 400, onComplete: () => m.sprite.destroy() });
      }
    });

    // Shatter cage
    this.spawnSparkBurst(this.cage.x, this.cage.y, 0x34d399, 24);
    this.spawnSparkBurst(this.cage.x, this.cage.y, 0xfacc15, 22);
    this.tweens.add({
      targets: this.cage,
      y: this.cage.y - 160,
      alpha: 0,
      scaleX: 1.45,
      scaleY: 0.4,
      angle: 18,
      duration: 950,
      ease: 'Back.easeIn',
      onComplete: () => this.cage.destroy(),
    });

    // Mermaid gracefully swims toward scuba Davi and celebrates!
    const targetMermaidX = Math.max(this.davi.x + 98, 2140);
    this.davi.setFlipX(false);
    this.davi.setAngle(0);
    this.davi.anims.timeScale = 1;
    this.tweens.killTweensOf(this.mermaid);
    this.mermaid.setAngle(0);
    if (this.anims.exists('mermaid_swim')) {
      this.mermaid.play('mermaid_swim');
    }
    this.mermaid.setFlipX(true);

    this.tweens.add({
      targets: this.mermaid,
      x: targetMermaidX,
      y: this.davi.y - 8,
      angle: { from: -6, to: 6 },
      duration: 1200,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (this.anims.exists('mermaid_celebrate')) {
          this.mermaid.play('mermaid_celebrate');
        }
        this.mermaid.setAngle(0);
        this.tweens.add({
          targets: this.mermaid,
          y: this.mermaid.y - 18,
          angle: { from: -5, to: 5 },
          duration: 780,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      },
    });

    this.playDiverAnim('victory');

    const midX = (this.davi.x + targetMermaidX) / 2;
    const banner = this.add
      .text(midX, Math.max(150, this.davi.y - 135), 'MISSÃO CONCLUÍDA!', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '40px',
        color: '#FEF08A',
        stroke: '#064E3B',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setScale(0.2)
      .setDepth(20);

    this.tweens.add({
      targets: banner,
      scale: 1,
      duration: 600,
      ease: 'Back.easeOut',
    });

    // Celebration hearts & bubbles
    this.time.addEvent({
      delay: 180,
      repeat: 14,
      callback: () => {
        const hx = Phaser.Math.Between(Math.round(this.davi.x - 160), Math.round(targetMermaidX + 160));
        const hy = this.davi.y + Phaser.Math.Between(30, 120);
        const colors = [0x34d399, 0xfacc15, 0x38bdf8, 0xf472b6];
        const star = this.add
          .circle(hx, hy, Phaser.Math.Between(5, 11), Phaser.Utils.Array.GetRandom(colors), 0.92)
          .setDepth(18);
        this.tweens.add({
          targets: star,
          y: hy - Phaser.Math.Between(140, 260),
          alpha: 0,
          duration: 1200,
          onComplete: () => star.destroy(),
        });
      },
    });

    const meta = LEVELS[4];
    const summary = gameStore.completeStage(5, meta.title);
    gameStore.updateHud({ rescueCompleted: true, nearInteractable: null });
    this.autoFinishTimer = 999;
    this.time.delayedCall(1200, () => {
      gameStore.onStageCompleted?.(summary);
    });
  }

  private spawnSparkBurst(x: number, y: number, color: number, count: number) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Phaser.Math.FloatBetween(-0.2, 0.2);
      const spd = Phaser.Math.Between(60, 175);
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
      duration: 780,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  public update(_time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;

    // Ambient underwater bubbles rising
    for (const b of this.bubbles) {
      b.img.y -= b.speed * dt;
      b.img.x += Math.sin(this.elapsed * 2 + b.phase) * 0.38;
      if (b.img.y < -24) {
        b.img.y = this.worldHeight + 24;
      }
    }

    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      gameStore.onPauseShortcut?.();
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyI)) {
      gameStore.onInventoryShortcut?.();
      return;
    }

    if (this.rescued) {
      this.autoFinishTimer -= dt;
      if (this.autoFinishTimer <= 0) {
        this.autoFinishTimer = 999;
        gameStore.showToast('Sereia salva! Agora conquiste o Jetski na Ilha dos Coqueiros!', 'gold');
        this.scene.start('CoconutScene');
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

    // Free 360° Underwater Swimming Controls
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    const vc = gameStore.virtualControls;
    const goLeft = this.cursors.left.isDown || this.keyA.isDown || vc.left;
    const goRight = this.cursors.right.isDown || this.keyD.isDown || vc.right;
    const goUp = this.cursors.up.isDown || this.keyW.isDown || this.keySpace.isDown || vc.jump;
    const goDown = this.cursors.down.isDown || this.keyS.isDown || !!vc.down;

    const swimSpeedX = this.activePowers.has('green') ? 385 : 290;
    const swimSpeedY = this.activePowers.has('green') ? 310 : 250;

    const swimHoriz = (goLeft && !goRight) || (goRight && !goLeft);
    const swimUp = goUp && !goDown;
    const swimDown = goDown && !goUp;

    if (goLeft && !goRight) {
      body.setVelocityX(Phaser.Math.Linear(body.velocity.x, -swimSpeedX, Math.min(1, dt * 7.5)));
      this.facing = -1;
      this.davi.setFlipX(true);
    } else if (goRight && !goLeft) {
      body.setVelocityX(Phaser.Math.Linear(body.velocity.x, swimSpeedX, Math.min(1, dt * 7.5)));
      this.facing = 1;
      this.davi.setFlipX(false);
    }

    if (swimUp) {
      body.setVelocityY(Phaser.Math.Linear(body.velocity.y, -swimSpeedY, Math.min(1, dt * 8)));
    } else if (swimDown) {
      body.setVelocityY(Phaser.Math.Linear(body.velocity.y, swimSpeedY, Math.min(1, dt * 8)));
    } else {
      // True neutral underwater buoyancy: float gently in mid-water instead of sinking to walk!
      const hoverWave = Math.sin(this.elapsed * 2.5) * 26;
      const floorLift = this.davi.y > this.floorY - 76 ? -72 : 0;
      body.setVelocityY(Phaser.Math.Linear(body.velocity.y, hoverWave + floorLift, Math.min(1, dt * 3.8)));
    }

    // Streamlined horizontal scuba-diving posture matching swim direction
    let baseTilt = this.useSwimGif ? -4 : 28; // Graceful hover while treading water
    if (this.useSwimGif) {
      if (swimHoriz && swimUp) {
        baseTilt = -16;
      } else if (swimHoriz && swimDown) {
        baseTilt = 16;
      } else if (swimHoriz) {
        baseTilt = 0;
      } else if (swimUp) {
        baseTilt = -22;
      } else if (swimDown) {
        baseTilt = 22;
      }
    } else if (swimHoriz && swimUp) {
      baseTilt = 32; // Diagonal climb
    } else if (swimHoriz && swimDown) {
      baseTilt = 72; // Diagonal dive
    } else if (swimHoriz) {
      baseTilt = 56; // Sleek horizontal swimming!
    } else if (swimUp) {
      baseTilt = 18; // Ascending kick
    } else if (swimDown) {
      baseTilt = 68; // Diving downward
    }
    const kickWobble =
      swimHoriz || swimUp || swimDown
        ? Math.sin(this.elapsed * 10) * 3.8
        : Math.sin(this.elapsed * 2.5) * 4.5;
    const targetAngle = this.facing * baseTilt + kickWobble;
    this.davi.setAngle(Phaser.Math.Linear(this.davi.angle, targetAngle, Math.min(1, dt * 9)));

    // Periodic scuba oxygen bubbles + flipper kick wake when actively swimming
    this.bubbleEmitAccum += dt;
    const activelySwimming = swimHoriz || swimUp || swimDown;
    const bubbleRate = activelySwimming ? 0.16 : 0.48;
    if (this.bubbleEmitAccum >= bubbleRate) {
      this.bubbleEmitAccum = 0;
      this.emitOxygenBubble(1);
      if (activelySwimming) {
        const fx = this.davi.x - this.facing * 32 + Phaser.Math.Between(-6, 6);
        const fy = this.davi.y + 12 + Phaser.Math.Between(-8, 8);
        const wake = this.add.circle(fx, fy, Phaser.Math.Between(2, 4), 0xe0f2fe, 0.58).setDepth(8);
        this.tweens.add({
          targets: wake,
          x: fx - this.facing * Phaser.Math.Between(20, 42),
          y: fy - Phaser.Math.Between(14, 34),
          alpha: 0,
          scale: 0.4,
          duration: 420,
          onComplete: () => wake.destroy(),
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

    // Continuous underwater swimming animation (gentle tread kick when hovering, brisk kick when swimming)
    const turbo = this.activePowers.has('green');
    if (this.hurtAnimTimer > 0) {
      this.davi.anims.timeScale = 1;
      this.playDiverAnim('hurt');
    } else if (this.attackAnimTimer > 0) {
      this.davi.anims.timeScale = 1;
      this.playDiverAnim('attack');
    } else {
      this.playDiverAnim('swim');
      this.davi.anims.timeScale = activelySwimming ? (turbo ? 1.3 : 1.05) : 0.48;
    }

    // Magic shield ring
    const shielded = this.activePowers.has('purple');
    this.shieldRing.setVisible(shielded);
    if (shielded) {
      this.shieldRing.setPosition(this.davi.x, this.davi.y);
      this.shieldRing.setScale(1 + Math.sin(this.elapsed * 8) * 0.06);
    }

    // Update angry fish patrols & gentle sinusoidal swimming
    for (const f of this.fishes) {
      if (!f.alive || !f.sprite.active || !f.sprite.body) continue;
      const fb = f.sprite.body as Phaser.Physics.Arcade.Body;
      if (f.frozenTimer > 0) {
        f.frozenTimer -= dt;
        fb.setVelocity(0, 0);
        if (f.frozenTimer <= 0) f.sprite.clearTint();
      } else {
        fb.setVelocityX(f.dir * f.speed);
        if (f.sprite.x <= f.minX) f.dir = 1;
        if (f.sprite.x >= f.maxX) f.dir = -1;
        f.sprite.setFlipX(f.dir < 0);
        f.sprite.y = f.baseY + Math.sin(this.elapsed * f.waveFreq + f.phase) * f.waveAmp;
      }
      if (f.hpBg && f.hpFill) {
        const yBar = f.sprite.y - 38;
        f.hpBg.setPosition(f.sprite.x, yBar);
        const ratio = Math.max(0, f.hp / f.maxHp);
        f.hpFill.setPosition(f.sprite.x - 22 * (1 - ratio), yBar);
        f.hpFill.setDisplaySize(44 * ratio, 4);
      }
    }

    // Update floating submarine mines (gentle underwater bobbing & slow spin)
    for (const m of this.mines) {
      if (!m.alive || !m.sprite.active) continue;
      m.sprite.y = m.baseY + Math.sin(this.elapsed * m.freq + m.phase) * m.ampY;
      m.sprite.x = m.baseX + Math.cos(this.elapsed * (m.freq * 0.65) + m.phase) * m.ampX;
      m.sprite.angle += m.spinSpeed * dt;
    }

    // Check Mermaid rescue proximity (touch directly or press E nearby)
    const distToCage = Phaser.Math.Distance.Between(this.davi.x, this.davi.y, this.mermaid.x, this.mermaid.y);
    if (distToCage < 105 || (distToCage < 210 && Phaser.Input.Keyboard.JustDown(this.keyE))) {
      this.triggerRescueSequence();
      return;
    }

    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.syncHud(distToCage < 210);
    }
  }

  private syncHud(nearCage = false) {
    const activeList: ActivePowerTimer[] = [];
    this.activePowers.forEach((v, id) => {
      activeList.push({ id, remaining: v.remaining, duration: v.duration });
    });
    const progress = Phaser.Math.Clamp((this.davi.x - 160) / (2360 - 200), 0.04, 0.99);
    gameStore.updateHud({
      hp: this.hp,
      maxHp: this.maxHp,
      damageTaken: this.damageTaken,
      progress,
      activePowers: activeList,
      boss: null,
      yoyoReady: !this.activeYoyo && this.yoyoCooldown <= 0,
      yoyoSupercharged: true,
      nearInteractable: nearCage ? { kind: 'cage', label: 'Libertar a Sereia (E)' } : null,
    });
  }
}
