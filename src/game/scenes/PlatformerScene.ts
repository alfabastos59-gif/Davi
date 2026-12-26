import Phaser from 'phaser';
import {
  ActivePowerTimer,
  CRAB_SPECS,
  CrabKind,
  LEVELS,
  POPSICLE_CATALOG,
  PopsicleId,
  TRASH_POINTS,
  TrashKind,
} from '../../types/game';
import { STAGE_BLUEPRINTS, StageBlueprint } from '../config/levelData';
import { generateAllGameSprites } from '../config/spriteFactory';
import { audioSystem } from '../systems/audioSystem';
import { GameCommand, gameStore } from '../systems/store';

interface MovingPlatRuntime {
  sprite: Phaser.Physics.Arcade.Image;
  baseX: number;
  baseY: number;
  moveX: number;
  moveY: number;
  speed: number;
  prevX: number;
  prevY: number;
}

interface CrabRuntime {
  sprite: Phaser.Physics.Arcade.Sprite;
  kind: CrabKind;
  hp: number;
  maxHp: number;
  speed: number;
  minX: number;
  maxX: number;
  dir: number;
  alive: boolean;
  frozenTimer: number;
  hurtTimer: number;
  shadow?: Phaser.GameObjects.Ellipse;
  hpBarBg?: Phaser.GameObjects.Rectangle;
  hpBarFill?: Phaser.GameObjects.Rectangle;
}

interface QueenRuntime {
  sprite: Phaser.Physics.Arcade.Sprite;
  hp: number;
  maxHp: number;
  active: boolean;
  defeated: boolean;
  shieldTimer: number;
  attackTimer: number;
  patternIndex: number;
  baseY: number;
  phaseLabel: string;
}

export class PlatformerScene extends Phaser.Scene {
  protected levelId: 1 | 2 | 3 | 4;
  private bp!: StageBlueprint;

  private davi!: Phaser.Physics.Arcade.Sprite;
  private daviBaseScale = 1;
  private daviShadow!: Phaser.GameObjects.Ellipse;
  private shieldRing!: Phaser.GameObjects.Arc;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private movingPlats: MovingPlatRuntime[] = [];
  private trashGroup!: Phaser.Physics.Arcade.StaticGroup;
  private coinGroup!: Phaser.Physics.Arcade.StaticGroup;
  private spikeGroup!: Phaser.Physics.Arcade.StaticGroup;
  private projectiles!: Phaser.Physics.Arcade.Group;
  private bossProjectiles!: Phaser.Physics.Arcade.Group;
  private crabs: CrabRuntime[] = [];
  private queen: QueenRuntime | null = null;
  private vendorSprite: Phaser.GameObjects.Sprite | null = null;
  private vendorTouchActive = false;
  private portalSprite!: Phaser.GameObjects.Image;
  private portalUnlocked = true;
  private equippedDiveSuit = false;
  private isUnderwaterSwim = false;
  private useSwimGif = false;
  private bubbleEmitAccum = 0;
  private divePortalWarned = false;
  private diveSuitPickup: { node: Phaser.GameObjects.Container; x: number; y: number; collected: boolean } | null = null;
  private scooterPickup: { node: Phaser.GameObjects.Container; x: number; y: number; collected: boolean } | null = null;
  private equippedScooter = false;
  private scooterSprite: Phaser.GameObjects.Image | null = null;
  private scooterJetGfx: Phaser.GameObjects.Graphics | null = null;
  private scooterSparkCooldown = 0;
  private checkpoints: Array<{ sprite: Phaser.GameObjects.Image; x: number; y: number; activated: boolean }> = [];
  private spawnPoint = { x: 110, y: 500 };

  // Input keys
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keyA!: Phaser.Input.Keyboard.Key;
  private keyD!: Phaser.Input.Keyboard.Key;
  private keyW!: Phaser.Input.Keyboard.Key;
  private keyS!: Phaser.Input.Keyboard.Key;
  private keySpace!: Phaser.Input.Keyboard.Key;
  private keyX!: Phaser.Input.Keyboard.Key;
  private keyJ!: Phaser.Input.Keyboard.Key;
  private keyZ!: Phaser.Input.Keyboard.Key;
  private keyE!: Phaser.Input.Keyboard.Key;
  private keyC!: Phaser.Input.Keyboard.Key;
  private keyK!: Phaser.Input.Keyboard.Key;
  private keyEsc!: Phaser.Input.Keyboard.Key;
  private keyI!: Phaser.Input.Keyboard.Key;
  private hotkeys: Phaser.Input.Keyboard.Key[] = [];

  // Super Ioiô special boomerang weapon state
  private yoyoCooldown = 0;
  private yoyoSupercharged = false;
  private yoyoPickup: { node: Phaser.GameObjects.Container; x: number; y: number; collected: boolean } | null = null;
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

  // Davi state
  private hp = 5;
  private maxHp = 5;
  private damageTaken = 0;
  private facing = 1;
  private jumpsUsed = 0;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private wasGrounded = false;
  private comboCount = 0;
  private comboTimer = 0;
  private stepDustTimer = 0;
  private attackAnimTimer = 0;
  private attackCooldown = 0;
  private invulnTimer = 0;
  private hurtAnimTimer = 0;
  private finishedStage = false;
  private isDead = false;
  private secretFound = false;
  private elapsed = 0;
  private hudSyncAccum = 0;
  private interactPromptText!: Phaser.GameObjects.Text;
  private activePowers = new Map<PopsicleId, { remaining: number; duration: number }>();

  // Ambient bubbles & background wildlife
  private bgBubbles: Phaser.GameObjects.Image[] = [];
  private ambientCritters: Array<{ node: Phaser.GameObjects.Container; speed: number; baseY: number; phase: number; wrapW: number }> = [];
  private heartPickups: Array<{ node: Phaser.GameObjects.Container; x: number; y: number; collected: boolean }> = [];
  private fgWaterGraphics: Phaser.GameObjects.Graphics | null = null;

  private unsubCmd: (() => void) | null = null;

  constructor(key: string, levelId: 1 | 2 | 3 | 4) {
    super(key);
    this.levelId = levelId;
  }

  public create() {
    generateAllGameSprites(this);
    this.bp = STAGE_BLUEPRINTS[this.levelId];
    const meta = LEVELS.find((l) => l.id === this.levelId)!;

    // Reset runtime fields cleanly on every restart
    this.movingPlats = [];
    this.crabs = [];
    this.queen = null;
    this.vendorSprite = null;
    this.vendorTouchActive = false;
    this.diveSuitPickup = null;
    this.scooterPickup = null;
    this.equippedScooter = false;
    this.scooterSprite = null;
    this.scooterJetGfx = null;
    this.scooterSparkCooldown = 0;
    this.checkpoints = [];
    this.bgBubbles = [];
    this.ambientCritters = [];
    this.heartPickups = [];
    this.yoyoCooldown = 0;
    this.yoyoSupercharged = false;
    this.yoyoPickup = null;
    this.activeYoyo = null;
    this.activePowers.clear();
    this.hp = 5;
    this.maxHp = 5;
    this.damageTaken = 0;
    this.facing = 1;
    this.jumpsUsed = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.wasGrounded = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.stepDustTimer = 0;
    this.attackAnimTimer = 0;
    this.attackCooldown = 0;
    this.invulnTimer = 0;
    this.hurtAnimTimer = 0;
    this.finishedStage = false;
    this.isDead = false;
    this.secretFound = false;
    this.elapsed = 0;
    this.hudSyncAccum = 0;
    this.bubbleEmitAccum = 0;
    this.divePortalWarned = false;
    this.equippedDiveSuit = this.levelId >= 2 && this.textures.exists('davi_diver_sheet');
    this.isUnderwaterSwim = this.levelId === 2;
    this.useSwimGif =
      this.isUnderwaterSwim &&
      this.textures.exists('davi_swim_sheet') &&
      this.anims.exists('diver_gif_swim');
    this.portalUnlocked = !this.bp.hasBossQueen && !this.bp.diveSuitPos;
    this.spawnPoint = { ...this.bp.spawn };

    gameStore.beginLevelRun(this.levelId, meta.title, this.bp.trash.length);
    audioSystem.setTheme(meta.music);

    if (this.isUnderwaterSwim) {
      this.physics.world.setBounds(0, 68, this.bp.worldWidth, 552);
      this.physics.world.gravity.y = 0;
    } else {
      this.physics.world.setBounds(0, 0, this.bp.worldWidth, this.bp.worldHeight + 160);
      this.physics.world.gravity.y = 1180;
    }

    // 1. Multi-layer Parallax Background
    this.buildParallaxBackground();

    // 2. Static Platforms & Ground
    this.platforms = this.physics.add.staticGroup();
    for (const seg of this.bp.groundSegments) {
      this.createPlatformRect(seg.x, seg.y, seg.w, seg.h || 120);
      // Scatter decorative bushes & red hibiscus flowers along sunny beach cliffs
      if (this.bp.theme === 'beach' && seg.w >= 140) {
        for (let dx = 48; dx < seg.w - 48; dx += 185) {
          if (this.textures.exists('prop_bush')) {
            this.add
              .image(seg.x + dx, seg.y + 6, 'prop_bush')
              .setOrigin(0.5, 1)
              .setScale(0.85 + ((dx * 7) % 3) * 0.1)
              .setDepth(2);
          }
          if (dx % 370 === 48 && this.textures.exists('prop_hibiscus')) {
            this.add
              .image(seg.x + dx + 26, seg.y + 4, 'prop_hibiscus')
              .setOrigin(0.5, 1)
              .setScale(0.82)
              .setDepth(3);
          }
        }
      }
    }
    for (const p of this.bp.platforms) {
      this.createPlatformRect(p.x, p.y, p.w, p.h || 32);
    }

    // Secret passage golden hint glow in Stage 3
    if (this.bp.secretZone) {
      const sz = this.bp.secretZone;
      const glow = this.add.rectangle(sz.x + sz.w / 2, sz.y + sz.h / 2, sz.w, sz.h, 0xfacc15, 0.12);
      glow.setStrokeStyle(2, 0xfde047, 0.35);
      this.add
        .text(sz.x + sz.w / 2, sz.y + 18, '★ ÁREA SECRETA ★', {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '15px',
          color: '#FDE047',
          stroke: '#1E1B4B',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
    }

    // 3. Moving Platforms
    for (const mp of this.bp.movingPlatforms) {
      const img = this.physics.add.image(mp.x, mp.y, 'plat_moving');
      img.setDisplaySize(mp.w, 28);
      img.setImmovable(true);
      const body = img.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setSize(img.width, img.height);
      this.movingPlats.push({
        sprite: img,
        baseX: mp.x,
        baseY: mp.y,
        moveX: mp.moveX,
        moveY: mp.moveY,
        speed: mp.speed,
        prevX: mp.x,
        prevY: mp.y,
      });
    }

    // 4. Wooden Recycling Signs (clean art without floating text boxes)
    this.bp.signs?.forEach((s) => {
      this.add.image(s.x, s.y + 46, 'sign_recycle').setOrigin(0.5, 1).setScale(0.95);
    });

    // 5. Checkpoints
    this.bp.checkpoints.forEach((cp) => {
      const flag = this.add.image(cp.x, cp.y + 46, 'checkpoint_off').setOrigin(0.25, 1);
      this.checkpoints.push({ sprite: flag, x: cp.x, y: cp.y, activated: false });
    });

    // 6. Ice Cream Vendor NPC (auto-gifts 10/15/20/25/30 popsicles and spins 360° on pass-by)
    if (this.bp.vendorPos) {
      const vp = this.bp.vendorPos;
      this.add.ellipse(vp.x, vp.y + 53, 86, 15, 0x041527, 0.28).setDepth(4);
      this.vendorSprite = this.add.sprite(vp.x, vp.y + 55, 'vendor_sheet', 0);
      const isHdVendor = this.vendorSprite.height > 120;
      const vScale = isHdVendor ? 0.62 : 1.06;
      this.vendorSprite.setOrigin(0.5, 0.5).setScale(vScale).setDepth(5);
      this.vendorSprite.setY(vp.y + 55 - this.vendorSprite.displayHeight / 2);
      this.vendorSprite.play('vendor_wave');
    }

    // 6b. Stage 2 Scooter Aquático pickup (replaces vendor underwater!)
    if (this.bp.scooterPos) {
      const scX = this.bp.scooterPos.x;
      const scY = this.bp.scooterPos.y;
      const cont = this.add.container(scX, scY).setDepth(7);
      const sunburst = this.add.image(0, 0, 'prop_sunburst').setScale(1.55).setAlpha(0.85);
      const ring = this.add.circle(0, 0, 56, 0x06b6d4, 0.2).setStrokeStyle(3.5, 0x67e8f9, 0.92);
      const scooterImg = this.add.image(0, 4, 'scooter_tex').setScale(0.62);
      const label = this.add
        .text(0, -68, 'SCOOTER AQUÁTICO!', {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '14px',
          color: '#67E8F9',
          stroke: '#071A38',
          strokeThickness: 5,
        })
        .setOrigin(0.5);
      cont.add([sunburst, ring, scooterImg, label]);
      this.tweens.add({
        targets: cont,
        y: scY - 12,
        duration: 820,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: sunburst,
        angle: 360,
        duration: 4400,
        repeat: -1,
      });
      this.scooterPickup = { node: cont, x: scX, y: scY, collected: false };
    }

    // 7. Stage Exit Portal
    this.portalSprite = this.add
      .image(this.bp.portalPos.x, this.bp.portalPos.y + 66, 'portal_tex')
      .setOrigin(0.5, 1);
    if (!this.portalUnlocked) {
      this.portalSprite.setAlpha(0.3);
      this.portalSprite.setTint(0x475569);
    } else {
      this.tweens.add({
        targets: this.portalSprite,
        scaleY: 1.05,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Glowing Scuba Diving Suit pickup (at the end of Stage 1 beach before entering the ocean!)
    const suitSpot = this.bp.diveSuitPos || this.bp.cagedMermaidPos;
    if (suitSpot) {
      const sx = suitSpot.x;
      const sy = suitSpot.y - 6;
      const cont = this.add.container(sx, sy).setDepth(7);
      const sunburst = this.add.image(0, 0, 'prop_sunburst').setScale(1.65).setAlpha(0.85);
      const bubbleRing = this.add.circle(0, 0, 56, 0x38bdf8, 0.22);
      bubbleRing.setStrokeStyle(3.5, 0xbae6fd, 0.92);
      const suitImg = this.add.image(0, 2, 'dive_suit_tex').setScale(0.92);
      const label = this.add
        .text(0, -70, 'ROUPA DE MERGULHO!', {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '14px',
          color: '#FEF08A',
          stroke: '#071A38',
          strokeThickness: 5,
        })
        .setOrigin(0.5);
      cont.add([sunburst, bubbleRing, suitImg, label]);
      this.tweens.add({
        targets: cont,
        y: sy - 14,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: sunburst,
        angle: 360,
        duration: 4600,
        repeat: -1,
      });
      this.diveSuitPickup = { node: cont, x: sx, y: sy, collected: false };
    }

    // 8. Recycling Collectibles (Bottle +10, Cap +15, Straw +20)
    this.trashGroup = this.physics.add.staticGroup();
    this.bp.trash.forEach((tr, idx) => {
      const tex =
        tr.kind === 'bottle'
          ? 'trash_bottle'
          : tr.kind === 'cap'
            ? 'trash_cap'
            : 'trash_straw';
      const spr = this.trashGroup.create(tr.x, tr.y, tex) as Phaser.Physics.Arcade.Sprite;
      spr.setData('uid', tr.id);
      spr.setData('kind', tr.kind);
      spr.setData('collected', false);
      this.tweens.add({
        targets: spr,
        y: tr.y - 7,
        duration: 850 + (idx % 3) * 140,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // 9. Gold Coins (with soft sunburst aura matching reference art!)
    this.coinGroup = this.physics.add.staticGroup();
    this.bp.coins.forEach((cn, idx) => {
      const spr = this.coinGroup.create(cn.x, cn.y, 'coin') as Phaser.Physics.Arcade.Sprite;
      spr.setScale(1.18);
      spr.setData('uid', cn.id);
      spr.setData('collected', false);
      spr.setDepth(7);
      if (idx % 3 === 0 && this.textures.exists('prop_sunburst')) {
        const glow = this.add.image(cn.x, cn.y, 'prop_sunburst').setScale(0.68).setAlpha(0.55).setDepth(6);
        spr.setData('glow', glow);
        this.tweens.add({
          targets: glow,
          angle: 360,
          duration: 6000,
          repeat: -1,
        });
      }
      this.tweens.add({
        targets: spr,
        scaleX: 0.86,
        duration: 500 + (idx % 2) * 80,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });

    // 10. Spikes / Traps
    this.spikeGroup = this.physics.add.staticGroup();
    this.bp.spikes.forEach((sp) => {
      const img = this.spikeGroup.create(sp.x, sp.y, 'spike') as Phaser.Physics.Arcade.Sprite;
      img.setOrigin(0.5, 0.5);
      img.refreshBody();
    });

    // 11. Projectiles
    this.projectiles = this.physics.add.group({ allowGravity: false });
    this.bossProjectiles = this.physics.add.group({ allowGravity: false });

    // 12. Davi (Player) — wears scuba suit from Stage 2+ (and swims with GIF animation in Stage 2)
    const initialDaviKey = this.useSwimGif
      ? 'davi_swim_sheet'
      : this.equippedDiveSuit && this.textures.exists('davi_diver_sheet')
        ? 'davi_diver_sheet'
        : 'davi_sheet';
    this.davi = this.physics.add.sprite(this.spawnPoint.x, this.spawnPoint.y, initialDaviKey, 0);
    const isHdDavi = this.davi.height > 100;
    const daviScaleFactor = this.useSwimGif
      ? 0.64
      : this.isUnderwaterSwim
        ? isHdDavi
          ? 0.62
          : 1.06
        : isHdDavi
          ? 0.59
          : 1.12;
    this.daviBaseScale = daviScaleFactor;
    this.davi.setScale(this.daviBaseScale);
    this.davi.setCollideWorldBounds(true);
    this.davi.setDepth(10);
    const dBody = this.davi.body as Phaser.Physics.Arcade.Body;
    if (this.isUnderwaterSwim) {
      dBody.setAllowGravity(false);
      dBody.setDrag(150, 145);
      if (this.useSwimGif) {
        dBody.setSize(94, 76);
        dBody.setOffset(34, 34);
        this.davi.setAngle(0);
      } else if (isHdDavi) {
        dBody.setSize(76, 76);
        dBody.setOffset(26, 42);
        this.davi.setAngle(28);
      } else {
        dBody.setSize(40, 40);
        dBody.setOffset(12, 22);
        this.davi.setAngle(28);
      }
      this.playDaviState('swim');
      this.davi.anims.timeScale = 0.55;
    } else {
      if (isHdDavi) {
        dBody.setSize(60, 122);
        dBody.setOffset(34, 27);
      } else {
        dBody.setSize(30, 58);
        dBody.setOffset(17, 14);
      }
      this.davi.setAngle(0);
      this.davi.anims.timeScale = 1;
      this.playDaviState('idle');
    }

    // Soft dynamic shadow under Davi for realistic ground contact
    this.daviShadow = this.add.ellipse(this.davi.x, this.davi.y + 42, 46, 12, 0x041527, 0.36);
    this.daviShadow.setDepth(9);
    this.daviShadow.setVisible(!this.isUnderwaterSwim);

    // Magic purple shield ring following Davi
    this.shieldRing = this.add.circle(this.davi.x, this.davi.y, 42, 0xa855f7, 0.22);
    this.shieldRing.setStrokeStyle(4, 0xd8b4fe, 0.9);
    this.shieldRing.setVisible(false);
    this.shieldRing.setDepth(11);

    // Floating interaction prompt above Davi
    this.interactPromptText = this.add
      .text(0, 0, '', {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '14px',
        color: '#0B1D36',
        backgroundColor: '#FACC15',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5, 1)
      .setDepth(20)
      .setVisible(false);

    // 13. Enemy Crabs
    this.bp.crabs.forEach((cs) => this.spawnCrab(cs.x, cs.y, cs.kind, cs.minX, cs.maxX));

    // 14. Polvo Octopus Tobias Boss (Stage 4)
    if (this.bp.hasBossQueen) {
      const qSpr = this.physics.add.sprite(2520, 420, 'queen_sheet', 0);
      const isHdBoss = qSpr.width > 140;
      qSpr.setDepth(9).setScale(isHdBoss ? 0.84 : 1).setFlipX(true);
      const qb = qSpr.body as Phaser.Physics.Arcade.Body;
      qb.setAllowGravity(false);
      qb.setImmovable(true);
      if (isHdBoss) {
        qb.setSize(124, 136);
        qb.setOffset(38, 28);
      } else {
        qb.setSize(64, 96);
        qb.setOffset(24, 18);
      }
      this.queen = {
        sprite: qSpr,
        hp: 26,
        maxHp: 26,
        active: false,
        defeated: false,
        shieldTimer: 0,
        attackTimer: 2.0,
        patternIndex: 0,
        baseY: 420,
        phaseLabel: 'Polvo das Trevas',
      };
      this.physics.add.overlap(qSpr, this.projectiles, (_queenSpr, proj) => {
        if (!this.queen || this.queen.defeated) return;
        const pr = proj as Phaser.Physics.Arcade.Image;
        if (!pr || !pr.active || pr === (qSpr as unknown)) return;
        const dmg = (pr.getData('damage') as number) || 1;
        pr.destroy();
        this.hitQueen(dmg);
      });

      // Glowing collectible Super Ioiô power-up right at the entrance of the Octopus arena!
      const px = 1750;
      const py = 492;
      const cont = this.add.container(px, py).setDepth(8);
      const glow = this.add.image(0, 0, 'prop_sunburst').setScale(1.15).setAlpha(0.75);
      const disc = this.add.image(0, 0, 'yoyo_tex').setScale(0.62);
      const lbl = this.add
        .text(0, -40, 'SUPER IOIÔ!', {
          fontFamily: 'Fredoka, sans-serif',
          fontSize: '13px',
          color: '#FEF08A',
          stroke: '#071A38',
          strokeThickness: 4,
        })
        .setOrigin(0.5);
      cont.add([glow, disc, lbl]);
      this.tweens.add({
        targets: cont,
        y: py - 12,
        duration: 720,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: glow,
        angle: 360,
        duration: 4200,
        repeat: -1,
      });
      this.yoyoPickup = { node: cont, x: px, y: py, collected: false };
    }

    // 15. Colliders & Overlaps
    this.physics.add.collider(this.davi, this.platforms);
    this.movingPlats.forEach((mp) => {
      this.physics.add.collider(this.davi, mp.sprite);
    });

    this.physics.add.overlap(this.davi, this.trashGroup, (_p, item) => {
      const spr = item as Phaser.Physics.Arcade.Sprite;
      if (spr.getData('collected')) return;
      spr.setData('collected', true);
      const uid = String(spr.getData('uid'));
      const kind = spr.getData('kind') as TrashKind;
      const res = gameStore.collectTrash(uid, kind);
      if (!res) return;

      audioSystem.playTrash(kind);
      // Recycling combo streak bonus (within 3.2s)
      this.comboCount = this.comboTimer > 0 ? this.comboCount + 1 : 1;
      this.comboTimer = 3.2;
      const comboBonus = this.comboCount >= 2 ? Math.min(20, (this.comboCount - 1) * 5) : 0;
      let extraCoins = 0;
      if (comboBonus > 0) {
        extraCoins = gameStore.addPoints(comboBonus);
      }

      const info = TRASH_POINTS[kind];
      const label =
        comboBonus > 0
          ? `+${res.points + comboBonus} pts · x${this.comboCount}!`
          : `+${res.points} pontos!`;
      this.spawnFloatingText(spr.x, spr.y - 14, label, comboBonus > 0 ? '#FDE047' : info.color);
      this.spawnBurst(spr.x, spr.y, Phaser.Display.Color.HexStringToColor(info.color).color, comboBonus > 0 ? 12 : 8);

      const totalNewCoins = res.coinsEarned + extraCoins;
      if (totalNewCoins > 0) {
        audioSystem.playCoin();
        gameStore.showToast(`Reciclagem! +${totalNewCoins} moedas na carteira!`, 'gold');
        this.spawnFloatingText(this.davi.x, this.davi.y - 62, `+${totalNewCoins} moedas!`, '#FACC15');
      }
      spr.destroy();
    });

    this.physics.add.overlap(this.davi, this.coinGroup, (_p, item) => {
      const spr = item as Phaser.Physics.Arcade.Sprite;
      if (spr.getData('collected')) return;
      spr.setData('collected', true);
      const uid = String(spr.getData('uid'));
      if (!gameStore.collectCoin(uid, 2)) return;
      audioSystem.playCoin();
      this.spawnFloatingText(spr.x, spr.y - 12, '+2 moedas', '#FACC15');
      this.spawnBurst(spr.x, spr.y, 0xfacc15, 7);
      const glow = spr.getData('glow') as Phaser.GameObjects.Image | undefined;
      glow?.destroy();
      spr.destroy();
    });

    this.physics.add.overlap(this.davi, this.spikeGroup, () => {
      this.damagePlayer(1, -this.facing * 200);
    });

    this.physics.add.overlap(this.davi, this.bossProjectiles, (_p, proj) => {
      const pr = proj as Phaser.Physics.Arcade.Image;
      pr.destroy();
      this.damagePlayer(1, -180);
    });

    this.physics.add.collider(this.projectiles, this.platforms, (proj) => {
      const pr = proj as Phaser.Physics.Arcade.Image;
      if (!pr || !pr.active) return;
      this.spawnBurst(pr.x, pr.y, 0xfacc15, 4);
      pr.destroy();
    });

    // 16. Camera Follow
    this.cameras.main.setBounds(0, 0, this.bp.worldWidth, this.bp.worldHeight);
    this.cameras.main.startFollow(this.davi, true, 0.12, 0.12, 0, 28);

    // 17. Keyboard bindings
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
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E);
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

    // Command listener from React HUD / Shop / Inventory / Mobile controls
    this.unsubCmd = gameStore.onCommand((cmd: GameCommand) => {
      if (!this.scene.isActive(this.scene.key)) return;
      if (cmd.type === 'ACTIVATE_POPSICLE') {
        this.activatePopsiclePower(cmd.popsicleId);
      } else if (cmd.type === 'TRIGGER_INTERACT') {
        this.tryInteract();
      } else if (cmd.type === 'TRIGGER_ATTACK') {
        this.firePopsicleAttack();
      } else if (cmd.type === 'TRIGGER_YOYO') {
        this.fireSuperYoyo();
      } else if (cmd.type === 'TRIGGER_JUMP') {
        if (this.isUnderwaterSwim && !this.isDead && !this.finishedStage) {
          const b = this.davi.body as Phaser.Physics.Arcade.Body;
          b.setVelocityY(-290);
          this.emitSwimBubble(2);
        } else {
          this.tryJump();
        }
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubCmd?.();
      this.unsubCmd = null;
    });

    // Welcome stage toast
    gameStore.showToast(meta.tip, 'eco');
    this.syncHud();
  }

  private createPlatformRect(x: number, y: number, w: number, h: number) {
    const img = this.platforms.create(x + w / 2, y + h / 2, this.bp.platformKey) as Phaser.Physics.Arcade.Image;
    img.setDisplaySize(w, h);
    img.refreshBody();
    return img;
  }

  private buildParallaxBackground() {
    const ww = this.bp.worldWidth;
    const wh = this.bp.worldHeight;
    const theme = this.bp.theme;

    // Animated sparkling foreground water strip along bottom edge of screen
    this.fgWaterGraphics = this.add.graphics().setScrollFactor(0).setDepth(16);

    const sky = this.add.graphics().setScrollFactor(0).setDepth(-30);
    if (theme === 'beach') {
      sky.fillGradientStyle(0x0284c7, 0x0284c7, 0x7dd3fc, 0xe0f2fe, 1);
    } else if (theme === 'reef') {
      sky.fillGradientStyle(0x0369a1, 0x0369a1, 0x06b6d4, 0x0891b2, 1);
    } else if (theme === 'cave') {
      sky.fillGradientStyle(0x0f172a, 0x0f172a, 0x1e1b4b, 0x312e81, 1);
    } else {
      sky.fillGradientStyle(0x090d1f, 0x090d1f, 0x3b0764, 0x1e1b4b, 1);
    }
    sky.fillRect(0, 0, 2600, 1400);

    // AI-painted illustrated panoramic backdrop tiled seamlessly with alternating horizontal mirror
    const bgKey =
      theme === 'beach'
        ? 'bg_beach'
        : theme === 'reef'
          ? 'bg_reef'
          : theme === 'cave'
            ? 'bg_cave'
            : 'bg_castle';

    if (this.textures.exists(bgKey)) {
      const src = this.textures.get(bgKey).getSourceImage();
      const targetH = Math.max(wh, this.scale.height) * 1.05;
      const scale = targetH / src.height;
      const panelW = src.width * scale;
      const scrollFactor = 0.24;
      const neededW = Math.max(this.scale.width + ww * scrollFactor + panelW, panelW * 2);
      let idx = 0;
      for (let x = 0; x < neededW; x += panelW - 2) {
        const panel = this.add
          .image(x, wh / 2, bgKey)
          .setOrigin(0, 0.5)
          .setScale(scale)
          .setScrollFactor(scrollFactor, 0.08)
          .setDepth(-22);
        if (idx % 2 === 1) {
          panel.setFlipX(true);
        }
        idx++;
      }

      if (theme === 'castle' || theme === 'cave') {
        this.add
          .rectangle(0, 0, 2600, 1400, theme === 'castle' ? 0x1e0836 : 0x0b1536, 0.14)
          .setOrigin(0)
          .setScrollFactor(0)
          .setDepth(-18);
      }
    }

    // Soft atmospheric diagonal sunbeams / volumetric light shafts (additive blend)
    const beamColor =
      theme === 'beach'
        ? 0xfffbeb
        : theme === 'reef'
          ? 0xe0f2fe
          : theme === 'cave'
            ? 0x67e8f9
            : 0xf5d0fe;
    const beamAlpha = theme === 'beach' ? 0.08 : 0.065;
    for (let i = 0; i < 4; i++) {
      const bx = 180 + i * 380;
      const beam = this.add
        .triangle(bx, 0, 0, 0, 110, 0, -140, wh + 120, beamColor, beamAlpha)
        .setOrigin(0, 0)
        .setScrollFactor(0.14, 0)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(14);
      this.tweens.add({
        targets: beam,
        alpha: { from: beamAlpha * 0.55, to: beamAlpha * 1.35 },
        x: bx + 28,
        duration: 3600 + i * 700,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    // Floating underwater bubbles & friendly background wildlife
    if (theme !== 'beach') {
      for (let i = 0; i < 24; i++) {
        const b = this.add
          .image(
            Phaser.Math.Between(0, ww),
            Phaser.Math.Between(40, wh),
            'particle_bubble',
          )
          .setScale(Phaser.Math.FloatBetween(0.45, 1.15))
          .setAlpha(0.45)
          .setDepth(-5);
        this.bgBubbles.push(b);
      }
      // Friendly colorful swimming fish silhouettes in Reef / Cave
      if (theme === 'reef' || theme === 'cave') {
        const fishColors = theme === 'reef' ? [0xfb923c, 0xfacc15, 0x38bdf8, 0xf472b6] : [0x818cf8, 0x38bdf8];
        for (let i = 0; i < 6; i++) {
          const fc = fishColors[i % fishColors.length];
          const dir = i % 2 === 0 ? 1 : -1;
          const fx = Phaser.Math.Between(80, ww - 80);
          const fy = Phaser.Math.Between(140, 440);
          const container = this.add.container(fx, fy).setDepth(-7).setAlpha(0.55);
          const g = this.add.graphics();
          g.fillStyle(fc, 1);
          g.fillEllipse(0, 0, 26, 14);
          g.fillTriangle(-12 * dir, 0, -21 * dir, -7, -21 * dir, 7);
          g.fillStyle(0xffffff, 1);
          g.fillCircle(7 * dir, -2, 2.5);
          g.fillStyle(0x0f172a, 1);
          g.fillCircle(7.8 * dir, -2, 1.2);
          container.add(g);
          this.ambientCritters.push({
            node: container,
            speed: dir * Phaser.Math.FloatBetween(28, 52),
            baseY: fy,
            phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
            wrapW: ww,
          });
        }
      }
    } else {
      // Gliding white seagulls high above the sunny beach
      for (let i = 0; i < 5; i++) {
        const gx = Phaser.Math.Between(80, ww - 80);
        const gy = Phaser.Math.Between(70, 210);
        const container = this.add.container(gx, gy).setDepth(-8).setAlpha(0.85);
        const g = this.add.graphics();
        g.lineStyle(3, 0xffffff, 1);
        g.beginPath();
        g.moveTo(-14, 2);
        g.lineTo(-5, -5);
        g.lineTo(0, 0);
        g.lineTo(5, -5);
        g.lineTo(14, 2);
        g.strokePath();
        container.add(g);
        this.ambientCritters.push({
          node: container,
          speed: Phaser.Math.FloatBetween(26, 46),
          baseY: gy,
          phase: Phaser.Math.FloatBetween(0, Math.PI * 2),
          wrapW: ww,
        });
      }
    }
  }

  private spawnCrab(x: number, y: number, kind: CrabKind, minX: number, maxX: number) {
    const spec = CRAB_SPECS[kind];
    const spr = this.physics.add.sprite(x, y, `crab_${kind}`, 0);
    const isHd = spr.height > 80;
    const renderScale = isHd ? spec.scale * 0.62 : spec.scale * 1.1;
    spr.setScale(renderScale);
    spr.setDepth(8);
    const body = spr.body as Phaser.Physics.Arcade.Body;
    if (isHd) {
      body.setSize(94, 72);
      body.setOffset(21, 28);
    } else {
      body.setSize(46, 36);
      body.setOffset(11, 14);
    }
    spr.play(`crab_${kind}_walk`);

    this.physics.add.collider(spr, this.platforms);

    const shadow = this.add
      .ellipse(x, y + 26 * spec.scale, 52 * spec.scale, 11 * spec.scale, 0x041527, 0.32)
      .setDepth(7);

    const rt: CrabRuntime = {
      sprite: spr,
      kind,
      hp: spec.hp,
      maxHp: spec.hp,
      speed: spec.speed,
      minX,
      maxX,
      dir: 1,
      alive: true,
      frozenTimer: 0,
      hurtTimer: 0,
      shadow,
    };

    if (spec.hp > 2) {
      rt.hpBarBg = this.add.rectangle(x, y - 42 * spec.scale, 52, 7, 0x0f172a, 0.85).setDepth(12);
      rt.hpBarFill = this.add.rectangle(x, y - 42 * spec.scale, 48, 4, 0xef4444, 1).setDepth(13);
    }

    // Player vs Crab overlap (stomp from above OR take damage)
    this.physics.add.overlap(this.davi, spr, () => {
      if (!rt.alive || this.isDead || this.finishedStage) return;
      const dBody = this.davi.body as Phaser.Physics.Arcade.Body;
      const stomping = dBody.velocity.y > 60 && this.davi.y < spr.y - 10;
      const rammingWithScooter =
        this.equippedScooter &&
        (Math.abs(dBody.velocity.x) > 260 || Math.abs(dBody.velocity.y) > 180);
      if (rammingWithScooter) {
        dBody.setVelocityX(-this.facing * 180);
        this.spawnBurst(spr.x, spr.y, 0xfacc15, 12);
        this.spawnBurst(spr.x, spr.y, 0x38bdf8, 8);
        this.hitCrab(rt, 2);
      } else if (stomping || rt.frozenTimer > 0) {
        dBody.setVelocityY(this.isUnderwaterSwim ? -310 : -410);
        this.hitCrab(rt, this.activePowers.has('orange') ? 2 : 1);
      } else {
        spr.play(`crab_${kind}_attack`, true);
        audioSystem.playCrabAttack();
        const knock = this.davi.x < spr.x ? -230 : 230;
        this.damagePlayer(1, knock);
      }
    });

    // Popsicle projectile vs Crab (sprite MUST be first so callback receives crab, then projectile)
    this.physics.add.overlap(spr, this.projectiles, (_crabSpr, proj) => {
      if (!rt.alive) return;
      const pr = proj as Phaser.Physics.Arcade.Image;
      if (!pr || !pr.active || pr === (spr as unknown)) return;
      const dmg = (pr.getData('damage') as number) || 1;
      pr.destroy();
      this.hitCrab(rt, dmg);
    });

    this.crabs.push(rt);
  }

  private hitCrab(c: CrabRuntime, dmg: number) {
    if (!c.alive) return;
    c.hp -= dmg;
    c.hurtTimer = 0.22;
    audioSystem.playCrabHit();
    this.spawnBurst(c.sprite.x, c.sprite.y, 0xfacc15, 7);

    if (c.hp <= 0) {
      c.alive = false;
      const spec = CRAB_SPECS[c.kind];
      c.sprite.play(`crab_${c.kind}_hurt`);
      const body = c.sprite.body as Phaser.Physics.Arcade.Body;
      body.enable = false;
      c.shadow?.destroy();
      c.hpBarBg?.destroy();
      c.hpBarFill?.destroy();

      const coinsFromPts = gameStore.rewardEnemyDefeat(spec.scoreValue, spec.coinDrop);
      this.spawnFloatingText(
        c.sprite.x,
        c.sprite.y - 24,
        `+${spec.scoreValue} pts · +${spec.coinDrop}$`,
        '#FACC15',
      );
      if (coinsFromPts > 0) {
        gameStore.showToast(`+${coinsFromPts} moedas pela pontuação!`, 'gold');
      }

      // Drop a healing heart when Davi is hurt (guaranteed on big crabs, chance on small)
      const isBig = c.kind === 'giant' || c.kind === 'legendary' || c.kind === 'boss';
      if (this.hp < this.maxHp && (isBig || Math.random() < 0.35)) {
        this.spawnHeartPickup(c.sprite.x, c.sprite.y - 14);
      }

      this.tweens.add({
        targets: c.sprite,
        alpha: 0,
        y: c.sprite.y - 24,
        duration: 380,
        onComplete: () => c.sprite.destroy(),
      });
    } else {
      c.sprite.setTint(0xfef08a);
      this.time.delayedCall(90, () => {
        if (c.alive && c.sprite.active) {
          if (c.frozenTimer > 0) c.sprite.setTint(0x7dd3fc);
          else c.sprite.clearTint();
        }
      });
    }
  }

  private hitQueen(dmg: number) {
    if (!this.queen || this.queen.defeated) return;
    const q = this.queen;
    if (q.shieldTimer > 0) {
      this.spawnFloatingText(q.sprite.x, q.sprite.y - 68, 'BARREIRA!', '#38BDF8');
      this.spawnBurst(q.sprite.x, q.sprite.y, 0x38bdf8, 6);
      return;
    }

    q.hp = Math.max(0, q.hp - dmg);
    audioSystem.playCrabHit();
    this.cameras.main.shake(90, 0.004);
    this.spawnBurst(q.sprite.x, q.sprite.y, 0xf0abfc, 9);
    q.sprite.setTint(0xfef08a);
    const hasHurtFrame = q.sprite.texture.frameTotal > 5;
    if (hasHurtFrame && q.hp > 0) {
      q.sprite.setFrame(4);
    }
    this.time.delayedCall(140, () => {
      if (q.sprite.active) {
        q.sprite.clearTint();
        if (!q.defeated && q.shieldTimer <= 0 && hasHurtFrame) {
          q.sprite.setFrame(0);
        }
      }
    });

    if (q.hp <= 0) {
      q.defeated = true;
      q.sprite.setFrame(3);
      this.bossProjectiles.clear(true, true);
      audioSystem.playVictory();
      gameStore.rewardEnemyDefeat(400, 30);
      gameStore.showToast('Polvo Octopus derrotado! Passe pelo portal para salvar a Sereia!', 'gold');
      this.spawnBurst(q.sprite.x, q.sprite.y, 0xfacc15, 22);

      this.tweens.add({
        targets: q.sprite,
        alpha: 0,
        angle: 540,
        scale: 0.2,
        duration: 1100,
        onComplete: () => q.sprite.destroy(),
      });

      // Unlock exit portal to Fase 5 — O Resgate!
      this.portalUnlocked = true;
      this.portalSprite.clearTint();
      this.portalSprite.setAlpha(1);
      this.tweens.add({
        targets: this.portalSprite,
        scaleY: 1.08,
        duration: 600,
        yoyo: true,
        repeat: -1,
      });
      if (this.diveSuitPickup && !this.diveSuitPickup.collected) {
        this.spawnBurst(this.diveSuitPickup.x, this.diveSuitPickup.y, 0x38bdf8, 16);
      }
    }
  }

  private damagePlayer(amount: number, knockX: number) {
    if (this.invulnTimer > 0 || this.isDead || this.finishedStage) return;

    // Purple Popsicle Magic Shield absorbs hits!
    if (this.activePowers.has('purple')) {
      this.invulnTimer = 0.7;
      this.spawnBurst(this.davi.x, this.davi.y, 0xa855f7, 10);
      this.spawnFloatingText(this.davi.x, this.davi.y - 46, 'ESCUDO!', '#D8B4FE');
      return;
    }

    this.hp = Math.max(0, this.hp - amount);
    this.damageTaken += 1;
    this.invulnTimer = 1.4;
    this.hurtAnimTimer = 0.32;
    audioSystem.playPlayerHurt();
    this.cameras.main.shake(140, 0.008);

    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(knockX, this.isUnderwaterSwim ? -140 : -290);

    if (this.hp <= 0) {
      this.isDead = true;
      this.scooterJetGfx?.clear();
      this.davi.setAngle(0);
      this.davi.anims.timeScale = 1;
      this.playDaviState('defeat');
      body.setVelocity(0, this.isUnderwaterSwim ? -100 : -180);
      this.syncHud();
      this.time.delayedCall(900, () => {
        const hud = gameStore.getHud();
        gameStore.onGameOver?.(this.levelId, hud.stageScore, hud.stageTrashCollected);
      });
    } else {
      this.syncHud();
    }
  }

  private tryJump() {
    if (this.isDead || this.finishedStage) return;
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    const canDouble = gameStore.getProfile().doubleJumpUnlocked;
    const maxJumps = canDouble ? 2 : 1;
    const jumpBoost = this.activePowers.has('green') ? -595 : -545;

    if (body.blocked.down || body.touching.down || this.coyoteTimer > 0) {
      body.setVelocityY(jumpBoost);
      this.jumpsUsed = 1;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      audioSystem.playJump(false);
      this.applySquashStretch(0.86, 1.16);
    } else if (this.jumpsUsed < maxJumps) {
      body.setVelocityY(jumpBoost * 0.94);
      this.jumpsUsed = 2;
      this.jumpBufferTimer = 0;
      audioSystem.playJump(true);
      this.applySquashStretch(0.84, 1.18);
    }
  }

  private applySquashStretch(sx: number, _sy: number) {
    // Only animate scaleX so Phaser Arcade Physics never shrinks body height around the center
    // origin (which otherwise lifts dBody.bottom off the platform and triggers an idle/fall flicker loop).
    this.tweens.killTweensOf(this.davi);
    this.davi.setScale(this.daviBaseScale * sx, this.daviBaseScale);
    this.tweens.add({
      targets: this.davi,
      scaleX: this.daviBaseScale,
      duration: 140,
      ease: 'Back.easeOut',
    });
  }

  private spawnHeartPickup(x: number, y: number) {
    const c = this.add.container(x, y).setDepth(12);
    const glow = this.add.circle(0, 0, 18, 0xf43f5e, 0.25);
    const g = this.add.graphics();
    g.fillStyle(0xf43f5e, 1);
    g.lineStyle(2, 0x881337, 1);
    g.fillCircle(-5, -3, 6.5);
    g.fillCircle(5, -3, 6.5);
    g.fillTriangle(-11, -1, 11, -1, 0, 11);
    g.fillStyle(0xffffff, 0.65);
    g.fillCircle(-6.5, -5, 2);
    c.add([glow, g]);
    this.tweens.add({
      targets: c,
      y: y - 10,
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    this.heartPickups.push({ node: c, x, y, collected: false });
  }

  private fireSuperYoyo() {
    if (this.isDead || this.finishedStage || this.activeYoyo || this.yoyoCooldown > 0) return;
    this.attackAnimTimer = 0.28;
    this.yoyoCooldown = this.yoyoSupercharged ? 0.85 : 1.15;

    const handX = this.davi.x + this.facing * 20;
    const handY = this.davi.y - 2;
    const speed = this.yoyoSupercharged ? 860 : 760;

    // Gentle vertical aim assist toward Polvo Octopus when fighting inside the boss arena!
    let aimVx = this.facing * speed;
    let aimVy = 0;
    if (this.queen && this.queen.active && !this.queen.defeated) {
      const dx = this.queen.sprite.x - handX;
      const dy = this.queen.sprite.y - handY;
      const dist = Math.hypot(dx, dy);
      if (dist > 20 && dist < 520) {
        if (dx < 0) {
          this.facing = -1;
          this.davi.setFlipX(true);
        } else {
          this.facing = 1;
          this.davi.setFlipX(false);
        }
        aimVx = (dx / dist) * speed;
        aimVy = (dy / dist) * speed;
      }
    }

    const stringGfx = this.add.graphics().setDepth(11);
    const swirl = this.add
      .image(handX, handY, 'yoyo_swirl')
      .setScale(this.yoyoSupercharged ? 0.68 : 0.56)
      .setAlpha(0.88)
      .setDepth(11);
    const sprite = this.add
      .image(handX, handY, 'yoyo_tex')
      .setScale(this.yoyoSupercharged ? 0.6 : 0.5)
      .setDepth(12);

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
    this.applySquashStretch(1.14, 1);
    this.spawnBurst(handX, handY, 0x38bdf8, 8);
    this.syncHud();
  }

  private updateSuperYoyo(dt: number) {
    if (this.yoyoCooldown > 0 && !this.activeYoyo) {
      this.yoyoCooldown = Math.max(0, this.yoyoCooldown - dt);
    }

    // Collect glowing Stage 4 Super Ioiô upgrade
    if (this.yoyoPickup && !this.yoyoPickup.collected) {
      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, this.yoyoPickup.x, this.yoyoPickup.y) < 54) {
        this.yoyoPickup.collected = true;
        this.yoyoSupercharged = true;
        this.yoyoCooldown = 0;
        audioSystem.playVictory();
        this.spawnBurst(this.yoyoPickup.x, this.yoyoPickup.y, 0x38bdf8, 16);
        this.spawnBurst(this.yoyoPickup.x, this.yoyoPickup.y, 0xfacc15, 16);
        this.spawnFloatingText(this.yoyoPickup.x, this.yoyoPickup.y - 30, 'SUPER IOIÔ MÁXIMO!', '#FEF08A');
        gameStore.showToast('Super Ioiô ativado! Aperte C ou toque no botão azul para vencer o Octopus!', 'power');
        this.yoyoPickup.node.destroy();
        this.syncHud();
      }
    }

    const yy = this.activeYoyo;
    if (!yy) return;

    yy.timer += dt;
    yy.sprite.angle += 960 * dt;
    yy.swirl.angle -= 720 * dt;

    const handX = this.davi.x + this.facing * 20;
    const handY = this.davi.y - 2;

    if (yy.phase === 'out') {
      yy.sprite.x += yy.vx * dt;
      yy.sprite.y += yy.vy * dt;
      const dist = Phaser.Math.Distance.Between(handX, handY, yy.sprite.x, yy.sprite.y);
      const maxRange = this.yoyoSupercharged ? 410 : 340;
      if (dist >= maxRange || yy.timer >= 0.48) {
        yy.phase = 'pause';
        yy.timer = 0;
        this.spawnBurst(yy.sprite.x, yy.sprite.y, 0xbae6fd, 6);
      }
    } else if (yy.phase === 'pause') {
      yy.swirl.setScale(this.yoyoSupercharged ? 0.8 : 0.68);
      if (yy.timer >= 0.09) {
        yy.phase = 'return';
        yy.timer = 0;
        yy.hitIds.clear(); // Can strike enemies again on the boomerang return!
      }
    } else {
      const dx = handX - yy.sprite.x;
      const dy = handY - yy.sprite.y;
      const dist = Math.hypot(dx, dy);
      const retSpeed = this.yoyoSupercharged ? 960 : 860;
      if (dist <= 30 || yy.timer >= 0.75) {
        yy.sprite.destroy();
        yy.swirl.destroy();
        yy.stringGfx.destroy();
        this.activeYoyo = null;
        this.syncHud();
        return;
      }
      yy.sprite.x += (dx / dist) * retSpeed * dt;
      yy.sprite.y += (dy / dist) * retSpeed * dt;
    }

    yy.swirl.setPosition(yy.sprite.x, yy.sprite.y);

    // Draw taut glowing white yo-yo string from Davi's hand to spinning Super Ioiô!
    yy.stringGfx.clear();
    yy.stringGfx.lineStyle(6, 0x38bdf8, 0.42);
    yy.stringGfx.lineBetween(handX, handY, yy.sprite.x, yy.sprite.y);
    yy.stringGfx.lineStyle(3, 0xffffff, 0.96);
    yy.stringGfx.lineBetween(handX, handY, yy.sprite.x, yy.sprite.y);

    // Check impacts against regular crabs
    const hitRadius = this.yoyoSupercharged ? 46 : 40;
    for (let i = 0; i < this.crabs.length; i++) {
      const c = this.crabs[i];
      if (!c.alive || !c.sprite.active) continue;
      const cid = `crab_${i}`;
      if (yy.hitIds.has(cid)) continue;
      if (Phaser.Math.Distance.Between(yy.sprite.x, yy.sprite.y, c.sprite.x, c.sprite.y) < hitRadius + 24) {
        yy.hitIds.add(cid);
        this.hitCrab(c, this.yoyoSupercharged ? 4 : 3);
        this.spawnBurst(c.sprite.x, c.sprite.y, 0xfef08a, 10);
        this.spawnBurst(c.sprite.x, c.sprite.y, 0x38bdf8, 8);
      }
    }

    // Check impact against Polvo Octopus Tobias boss — SHATTERS magic barrier & deals heavy damage!
    if (this.queen && !this.queen.defeated && this.queen.sprite.active && !yy.hitIds.has('boss')) {
      const q = this.queen;
      if (Phaser.Math.Distance.Between(yy.sprite.x, yy.sprite.y, q.sprite.x, q.sprite.y) < hitRadius + 58) {
        yy.hitIds.add('boss');
        if (q.shieldTimer > 0) {
          q.shieldTimer = 0;
          q.sprite.clearTint();
          this.spawnFloatingText(q.sprite.x, q.sprite.y - 84, 'ESCUDO QUEBRADO!', '#38BDF8');
          this.spawnBurst(q.sprite.x, q.sprite.y, 0x38bdf8, 16);
        }
        const dmg = this.yoyoSupercharged ? 5 : 3;
        this.hitQueen(dmg);
        this.cameras.main.shake(130, 0.007);
        this.spawnBurst(yy.sprite.x, yy.sprite.y, 0xfef08a, 14);
        this.spawnFloatingText(q.sprite.x, q.sprite.y - 58, `SUPER IOIÔ! -${dmg}`, '#FEF08A');
        // Expanding cyan impact shockwave ring
        const ring = this.add.circle(yy.sprite.x, yy.sprite.y, 18, 0x38bdf8, 0).setDepth(13);
        ring.setStrokeStyle(5, 0xfef08a, 0.95);
        this.tweens.add({
          targets: ring,
          scale: 3.4,
          alpha: 0,
          duration: 280,
          ease: 'Cubic.easeOut',
          onComplete: () => ring.destroy(),
        });
      }
    }
  }

  private firePopsicleAttack() {
    if (this.isDead || this.finishedStage || this.attackCooldown > 0) return;
    const superAtk = this.activePowers.has('orange');
    this.attackCooldown = superAtk ? 0.22 : 0.3;
    this.attackAnimTimer = 0.2;

    const tex = superAtk ? 'proj_orange' : 'proj_popsicle';
    const spawnX = this.davi.x + this.facing * 26;
    const spawnY = this.davi.y - 4;
    const pr = this.projectiles.create(spawnX, spawnY, tex) as Phaser.Physics.Arcade.Image;
    pr.setScale(superAtk ? 1.38 : 1.04);
    pr.setFlipX(this.facing < 0);
    pr.setVelocityX(this.facing * (superAtk ? 630 : 535));
    pr.setAngularVelocity(this.facing * (superAtk ? 680 : 520));
    pr.setData('damage', superAtk ? 2 : 1);
    pr.setDepth(9);

    // Snappy throw recoil & muzzle sparkle
    this.applySquashStretch(1.12, 0.92);
    this.spawnBurst(spawnX, spawnY, superAtk ? 0xf97316 : 0x7dd3fc, 4);

    // Subtle sparkle trail while flying
    const trailEvent = this.time.addEvent({
      delay: 75,
      repeat: 12,
      callback: () => {
        if (!pr.active) {
          trailEvent.remove(false);
          return;
        }
        const dot = this.add
          .image(pr.x, pr.y, 'particle_dot')
          .setTint(superAtk ? 0xfb923c : 0xbae6fd)
          .setScale(superAtk ? 0.6 : 0.42)
          .setAlpha(0.75)
          .setDepth(8);
        this.tweens.add({
          targets: dot,
          alpha: 0,
          scale: 0.08,
          duration: 210,
          onComplete: () => dot.destroy(),
        });
      },
    });

    audioSystem.playThrowPopsicle();
    this.time.delayedCall(1200, () => {
      trailEvent.remove(false);
      if (pr.active) pr.destroy();
    });
  }

  private activatePopsiclePower(id: PopsicleId) {
    if (this.isDead || this.finishedStage) return;
    if (!gameStore.consumePopsicle(id)) {
      gameStore.showToast('Sem este picolé! Compre na loja do Vendedor.', 'warn');
      return;
    }

    const def = POPSICLE_CATALOG.find((p) => p.id === id)!;

    if (id === 'green') {
      this.activePowers.set('green', { remaining: def.durationSec, duration: def.durationSec });
      audioSystem.playPowerBoost();
      this.spawnBurst(this.davi.x, this.davi.y, 0x22c55e, 14);
      gameStore.showToast('Picolé Verde: Super Velocidade ativada!', 'power');
    } else if (id === 'blue') {
      this.activePowers.set('blue', { remaining: def.durationSec, duration: def.durationSec });
      audioSystem.playFreeze();
      this.crabs.forEach((c) => {
        if (c.alive && c.sprite.active && c.sprite.body && Math.abs(c.sprite.x - this.davi.x) < 760) {
          c.frozenTimer = def.durationSec;
          c.sprite.setTint(0x7dd3fc);
          (c.sprite.body as Phaser.Physics.Arcade.Body).setVelocityX(0);
          this.spawnBurst(c.sprite.x, c.sprite.y, 0x7dd3fc, 8);
        }
      });
      gameStore.showToast('Picolé Azul: Caranguejos congelados!', 'power');
    } else if (id === 'orange') {
      this.activePowers.set('orange', { remaining: def.durationSec, duration: def.durationSec });
      audioSystem.playPowerBoost();
      this.spawnBurst(this.davi.x, this.davi.y, 0xf97316, 14);
      gameStore.showToast('Picolé Laranja: Super Ataque (2x dano)!', 'power');
    } else if (id === 'purple') {
      this.activePowers.set('purple', { remaining: def.durationSec, duration: def.durationSec });
      audioSystem.playPowerBoost();
      this.spawnBurst(this.davi.x, this.davi.y, 0xa855f7, 14);
      gameStore.showToast('Picolé Roxo: Escudo Mágico ativado!', 'power');
    } else if (id === 'red') {
      // Instant area explosion hitting multiple enemies + Queen!
      audioSystem.playExplosion();
      this.cameras.main.shake(220, 0.012);
      const wave = this.add.circle(this.davi.x, this.davi.y, 24, 0xef4444, 0.45).setDepth(15);
      wave.setStrokeStyle(6, 0xfacc15, 0.95);
      this.tweens.add({
        targets: wave,
        scale: 13,
        alpha: 0,
        duration: 420,
        ease: 'Cubic.easeOut',
        onComplete: () => wave.destroy(),
      });
      this.spawnBurst(this.davi.x, this.davi.y, 0xef4444, 24);
      this.crabs.forEach((c) => {
        if (c.alive && Phaser.Math.Distance.Between(this.davi.x, this.davi.y, c.sprite.x, c.sprite.y) < 380) {
          this.hitCrab(c, 5);
        }
      });
      if (this.queen && !this.queen.defeated) {
        if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, this.queen.sprite.x, this.queen.sprite.y) < 440) {
          this.queen.shieldTimer = 0;
          this.hitQueen(6);
        }
      }
      gameStore.showToast('Picolé Vermelho: Explosão de energia!', 'power');
    }
    this.syncHud();
  }

  private getNearInteractable(): null | { kind: 'portal'; label: string } {
    if (
      this.portalUnlocked &&
      Phaser.Math.Distance.Between(this.davi.x, this.davi.y, this.portalSprite.x, this.portalSprite.y - 40) < 92
    ) {
      return {
        kind: 'portal',
        label: this.levelId === 4 ? 'Aperte E — Salvar a Sereia!' : 'Aperte E — Próxima Fase',
      };
    }
    return null;
  }

  private tryInteract() {
    if (this.isDead || this.finishedStage) return;
    const near = this.getNearInteractable();
    if (!near) return;
    if (near.kind === 'portal') {
      this.finishStage();
    }
  }

  private playDaviState(
    state: 'idle' | 'walk' | 'run' | 'swim' | 'jump' | 'fall' | 'attack' | 'hurt' | 'victory' | 'defeat',
  ) {
    if (this.useSwimGif) {
      if ((state === 'victory' || state === 'defeat') && this.anims.exists(`diver_${state}`)) {
        const isHdStand = this.textures.get('davi_diver_sheet').getSourceImage().height > 100;
        this.daviBaseScale = isHdStand ? 0.59 : 1.06;
        this.davi.setScale(this.daviBaseScale);
        this.davi.play(`diver_${state}`, true);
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

    const useDiver = this.equippedDiveSuit && this.textures.exists('davi_diver_sheet');
    const map = useDiver
      ? {
          idle: 'diver_idle',
          walk: 'diver_swim',
          run: 'diver_swim',
          swim: 'diver_swim',
          jump: 'diver_up',
          fall: 'diver_down',
          attack: 'diver_attack',
          hurt: 'diver_hurt',
          victory: 'diver_victory',
          defeat: 'diver_defeat',
        }
      : {
          idle: 'davi_idle',
          walk: 'davi_walk',
          run: 'davi_run',
          swim: 'davi_run',
          jump: 'davi_jump',
          fall: 'davi_fall',
          attack: 'davi_attack',
          hurt: 'davi_hurt',
          victory: 'davi_victory',
          defeat: 'davi_defeat',
        };
    const key = map[state];
    if (this.anims.exists(key)) {
      this.davi.play(key, true);
    }
  }

  private emitSwimBubble(count = 1) {
    if (!this.textures.exists('particle_bubble')) return;
    for (let i = 0; i < count; i++) {
      const bx = this.davi.x + this.facing * 14 + Phaser.Math.Between(-8, 8);
      const by = this.davi.y - 16 + Phaser.Math.Between(-6, 6);
      const b = this.add
        .image(bx, by, 'particle_bubble')
        .setDepth(12)
        .setScale(Phaser.Math.FloatBetween(0.32, 0.72))
        .setAlpha(0.82);
      this.tweens.add({
        targets: b,
        y: by - Phaser.Math.Between(55, 110),
        x: bx + Phaser.Math.Between(-16, 16),
        alpha: 0,
        duration: Phaser.Math.Between(650, 1050),
        ease: 'Sine.easeOut',
        onComplete: () => b.destroy(),
      });
    }
  }

  private finishStage() {
    if (this.finishedStage) return;
    this.finishedStage = true;
    this.scooterJetGfx?.clear();
    const body = this.davi.body as Phaser.Physics.Arcade.Body;
    body.setVelocity(0, 0);
    this.davi.setAngle(0);
    this.davi.anims.timeScale = 1;
    this.playDaviState('victory');
    audioSystem.playVictory();
    this.spawnBurst(this.davi.x, this.davi.y - 20, 0xfacc15, 22);
    this.spawnFloatingText(this.davi.x, this.davi.y - 72, 'FASE CONCLUÍDA!', '#fde047');

    const meta = LEVELS.find((l) => l.id === this.levelId)!;
    const summary = gameStore.completeStage(this.levelId, meta.title);
    this.time.delayedCall(450, () => {
      gameStore.onStageCompleted?.(summary);
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string) {
    const txt = this.add
      .text(x, y, text, {
        fontFamily: 'Fredoka, sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color,
        stroke: '#0B1D36',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(25);
    this.tweens.add({
      targets: txt,
      y: y - 42,
      alpha: 0,
      duration: 850,
      ease: 'Cubic.easeOut',
      onComplete: () => txt.destroy(),
    });
  }

  private spawnBurst(x: number, y: number, tint: number, count: number) {
    for (let i = 0; i < count; i++) {
      const p = this.add.image(x, y, 'particle_dot').setTint(tint).setDepth(18);
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const d = 28 + Math.random() * 52;
      p.setScale(0.45 + Math.random() * 0.65);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(a) * d,
        y: y + Math.sin(a) * d,
        alpha: 0,
        scale: 0.1,
        duration: 340 + Math.random() * 200,
        onComplete: () => p.destroy(),
      });
    }
  }

  private updateQueen(dt: number) {
    if (!this.queen || this.queen.defeated) return;
    const q = this.queen;

    if (!q.active && this.davi.x >= (this.bp.bossArenaX || 1800)) {
      q.active = true;
      gameStore.showToast('O Polvo Octopus apareceu! Derrote-o para libertar a Sereia!', 'warn');
    }
    if (!q.active) return;

    // Hover & face Davi menacingly in boss hall
    q.sprite.y = q.baseY + Math.sin(this.elapsed * 2.3) * 44;
    q.sprite.x = 2480 + Math.cos(this.elapsed * 0.9) * 140;
    q.sprite.setFlipX(this.davi.x < q.sprite.x);
    q.sprite.setAngle(Math.sin(this.elapsed * 3.1) * 4);

    if (q.shieldTimer > 0) {
      q.shieldTimer = Math.max(0, q.shieldTimer - dt);
      q.sprite.setFrame(2);
      q.sprite.setTint(0x7dd3fc);
      q.phaseLabel = 'Barreira Mágica Ativa!';
      if (q.shieldTimer <= 0) q.sprite.clearTint();
      return;
    }

    q.attackTimer -= dt;
    if (q.attackTimer <= 0) {
      const pattern = q.patternIndex % 4;
      q.patternIndex++;
      q.sprite.setFrame(1);

      if (pattern === 0) {
        // 1. Lançar magia (3 orbs toward Davi)
        q.phaseLabel = 'Lançando Magia!';
        audioSystem.playCrabAttack();
        for (let i = -1; i <= 1; i++) {
          const orb = this.bossProjectiles.create(q.sprite.x - 36, q.sprite.y - 10, 'boss_orb') as Phaser.Physics.Arcade.Image;
          const ang = Phaser.Math.Angle.Between(q.sprite.x, q.sprite.y, this.davi.x, this.davi.y) + i * 0.22;
          orb.setVelocity(Math.cos(ang) * 290, Math.sin(ang) * 290);
          orb.setDepth(11);
          this.time.delayedCall(3400, () => orb.active && orb.destroy());
        }
        q.attackTimer = 2.6;
      } else if (pattern === 1) {
        // 2. Onda de energia no chão (pule por cima!)
        q.phaseLabel = 'Onda de Energia!';
        audioSystem.playPowerBoost();
        const wave = this.bossProjectiles.create(q.sprite.x - 44, 540, 'boss_wave') as Phaser.Physics.Arcade.Image;
        wave.setVelocityX(-330);
        wave.setDepth(11);
        this.time.delayedCall(3600, () => wave.active && wave.destroy());
        q.attackTimer = 2.5;
      } else if (pattern === 2) {
        // 3. Invocar caranguejo (até 2 vivos na arena)
        q.phaseLabel = 'Invocando Caranguejos!';
        const aliveInArena = this.crabs.filter((c) => c.alive && c.sprite.x > 1750).length;
        if (aliveInArena < 2) {
          this.spawnCrab(q.sprite.x - 60, 548, Math.random() > 0.5 ? 'red' : 'blue', 1820, 2660);
          this.spawnBurst(q.sprite.x - 60, 540, 0xa855f7, 10);
        }
        q.attackTimer = 2.9;
      } else {
        // 4. Criar barreira mágica temporária
        q.shieldTimer = 2.6;
        q.phaseLabel = 'Barreira Mágica!';
        this.spawnBurst(q.sprite.x, q.sprite.y, 0x38bdf8, 12);
        q.attackTimer = 2.2;
      }

      this.time.delayedCall(480, () => {
        if (!q.defeated && q.shieldTimer <= 0 && q.sprite.active) {
          q.sprite.setFrame(Math.floor(this.elapsed * 2) % 2 === 0 ? 0 : 2);
          q.phaseLabel = 'Polvo das Trevas';
        }
      });
    }
  }

  public update(_time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;

    // Ambient underwater bubbles & gliding wildlife
    for (const b of this.bgBubbles) {
      b.y -= 28 * dt;
      if (b.y < -20) b.y = this.bp.worldHeight + 20;
    }
    for (const cr of this.ambientCritters) {
      cr.node.x += cr.speed * dt;
      cr.node.y = cr.baseY + Math.sin(this.elapsed * 2.2 + cr.phase) * 9;
      if (cr.speed > 0 && cr.node.x > cr.wrapW + 40) cr.node.x = -40;
      if (cr.speed < 0 && cr.node.x < -40) cr.node.x = cr.wrapW + 40;
    }

    // Animated frothy turquoise ocean wave strip along bottom edge (reference art detail!)
    if (this.fgWaterGraphics) {
      this.fgWaterGraphics.clear();
      const sw = this.scale.width;
      const sh = this.scale.height;
      const waterY = sh - 20;
      const isBeach = this.bp.theme === 'beach';
      const baseCol = isBeach ? 0x0ea5e9 : this.bp.theme === 'castle' ? 0x3b0764 : 0x0284c7;
      const foamCol = isBeach ? 0xffffff : 0x7dd3fc;
      this.fgWaterGraphics.fillStyle(baseCol, isBeach ? 0.94 : 0.45);
      this.fgWaterGraphics.fillRect(0, waterY, sw, 28);
      this.fgWaterGraphics.fillStyle(foamCol, isBeach ? 0.95 : 0.32);
      for (let x = -30; x < sw + 60; x += 36) {
        const wy = waterY + Math.sin(this.elapsed * 2.7 + x * 0.045) * 3.2;
        this.fgWaterGraphics.fillEllipse(x, wy, 30, 9);
      }
    }

    // Shortcuts for Pause (ESC) and Inventory (I)
    if (Phaser.Input.Keyboard.JustDown(this.keyEsc)) {
      gameStore.onPauseShortcut?.();
      return;
    }
    if (Phaser.Input.Keyboard.JustDown(this.keyI)) {
      gameStore.onInventoryShortcut?.();
      return;
    }

    if (this.isDead || this.finishedStage) return;

    // Update Moving Platforms & carry Davi gently
    const dBody = this.davi.body as Phaser.Physics.Arcade.Body;
    for (const mp of this.movingPlats) {
      mp.prevX = mp.sprite.x;
      mp.prevY = mp.sprite.y;
      const nx = mp.baseX + Math.sin(this.elapsed * mp.speed) * mp.moveX;
      const ny = mp.baseY + Math.sin(this.elapsed * mp.speed) * mp.moveY;
      mp.sprite.setPosition(nx, ny);
      const dx = nx - mp.prevX;
      const dy = ny - mp.prevY;
      const standingOn =
        dBody.touching.down &&
        Math.abs(this.davi.x - nx) <= mp.sprite.displayWidth * 0.55 &&
        Math.abs(dBody.bottom - (ny - mp.sprite.displayHeight / 2)) < 14;
      if (standingOn) {
        this.davi.x += dx;
        this.davi.y += dy;
      }
    }

    // Update timers
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.attackAnimTimer > 0) this.attackAnimTimer -= dt;
    if (this.hurtAnimTimer > 0) this.hurtAnimTimer -= dt;
    if (this.scooterSparkCooldown > 0) this.scooterSparkCooldown -= dt;
    if (this.invulnTimer > 0) {
      this.invulnTimer -= dt;
      this.davi.setAlpha(Math.sin(this.elapsed * 32) > 0 ? 1 : 0.35);
    } else {
      this.davi.setAlpha(1);
    }

    this.activePowers.forEach((entry, key) => {
      entry.remaining -= dt;
      if (entry.remaining <= 0) this.activePowers.delete(key);
    });

    // Hotkeys 1..5 for magical popsicles
    const popIds: PopsicleId[] = ['green', 'blue', 'orange', 'purple', 'red'];
    this.hotkeys.forEach((hk, idx) => {
      if (Phaser.Input.Keyboard.JustDown(hk)) {
        this.activatePopsiclePower(popIds[idx]);
      }
    });

    // Movement (360° Underwater Swimming in Stage 2 vs Platforming in Stages 1, 3, 4)
    const vc = gameStore.virtualControls;
    const goLeft = this.cursors.left.isDown || this.keyA.isDown || vc.left;
    const goRight = this.cursors.right.isDown || this.keyD.isDown || vc.right;
    const hasSpeed = this.activePowers.has('green');
    let grounded = dBody.blocked.down || dBody.touching.down;
    let activelySwimming = false;

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    if (this.isUnderwaterSwim) {
      const goUp = this.cursors.up.isDown || this.keyW.isDown || this.keySpace.isDown || vc.jump;
      const goDown = this.cursors.down.isDown || this.keyS.isDown || !!vc.down;
      const swimSpeedX = this.equippedScooter ? (hasSpeed ? 540 : 460) : hasSpeed ? 385 : 290;
      const swimSpeedY = this.equippedScooter ? (hasSpeed ? 370 : 325) : hasSpeed ? 310 : 250;
      const accelLerp = this.equippedScooter ? Math.min(1, dt * 9.5) : Math.min(1, dt * 7.5);

      const swimHoriz = (goLeft && !goRight) || (goRight && !goLeft);
      const swimUp = goUp && !goDown;
      const swimDown = goDown && !goUp;
      activelySwimming = swimHoriz || swimUp || swimDown;

      if (goLeft && !goRight) {
        dBody.setVelocityX(Phaser.Math.Linear(dBody.velocity.x, -swimSpeedX, accelLerp));
        this.facing = -1;
        this.davi.setFlipX(true);
      } else if (goRight && !goLeft) {
        dBody.setVelocityX(Phaser.Math.Linear(dBody.velocity.x, swimSpeedX, accelLerp));
        this.facing = 1;
        this.davi.setFlipX(false);
      }

      if (swimUp) {
        dBody.setVelocityY(Phaser.Math.Linear(dBody.velocity.y, -swimSpeedY, this.equippedScooter ? accelLerp : Math.min(1, dt * 8)));
      } else if (swimDown) {
        dBody.setVelocityY(Phaser.Math.Linear(dBody.velocity.y, swimSpeedY, this.equippedScooter ? accelLerp : Math.min(1, dt * 8)));
      } else {
        const hoverWave = Math.sin(this.elapsed * 2.5) * 26;
        const floorLift = this.davi.y > 520 ? -72 : 0;
        dBody.setVelocityY(Phaser.Math.Linear(dBody.velocity.y, hoverWave + floorLift, Math.min(1, dt * 3.8)));
      }

      let baseTilt = this.useSwimGif ? -4 : 28;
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
        baseTilt = 32;
      } else if (swimHoriz && swimDown) {
        baseTilt = 72;
      } else if (swimHoriz) {
        baseTilt = 56;
      } else if (swimUp) {
        baseTilt = 18;
      } else if (swimDown) {
        baseTilt = 68;
      }
      const kickWobble = activelySwimming
        ? Math.sin(this.elapsed * 10) * 3.8
        : Math.sin(this.elapsed * 2.5) * 4.5;
      const targetAngle = this.facing * baseTilt + kickWobble;
      this.davi.setAngle(Phaser.Math.Linear(this.davi.angle, targetAngle, Math.min(1, dt * 9)));

      this.bubbleEmitAccum += dt;
      const bubbleRate = this.equippedScooter
        ? activelySwimming
          ? 0.08
          : 0.24
        : activelySwimming
          ? 0.16
          : 0.48;
      if (this.bubbleEmitAccum >= bubbleRate) {
        this.bubbleEmitAccum = 0;
        this.emitSwimBubble(this.equippedScooter && activelySwimming ? 2 : 1);
        if (activelySwimming) {
          const fx = this.davi.x - this.facing * (this.equippedScooter ? 18 : 32) + Phaser.Math.Between(-6, 6);
          const fy = this.davi.y + (this.equippedScooter ? 8 : 12) + Phaser.Math.Between(-8, 8);
          const wake = this.add
            .circle(
              fx,
              fy,
              Phaser.Math.Between(this.equippedScooter ? 3 : 2, this.equippedScooter ? 6 : 4),
              this.equippedScooter ? 0x67e8f9 : 0xe0f2fe,
              this.equippedScooter ? 0.78 : 0.58,
            )
            .setDepth(8);
          this.tweens.add({
            targets: wake,
            x: fx - this.facing * Phaser.Math.Between(this.equippedScooter ? 38 : 20, this.equippedScooter ? 66 : 42),
            y: fy - Phaser.Math.Between(12, 30),
            alpha: 0,
            scale: 0.35,
            duration: 420,
            onComplete: () => wake.destroy(),
          });
        }
      }

      if (this.equippedScooter && this.scooterSprite) {
        const rad = Phaser.Math.DegToRad(this.davi.angle);
        const sx = this.davi.x + Math.cos(rad) * (this.facing * 40);
        const sy = this.davi.y + 8 + Math.sin(rad) * (this.facing * 40);
        this.scooterSprite
          .setPosition(sx, sy)
          .setFlipX(this.facing < 0)
          .setAngle(this.davi.angle);

        if (this.scooterJetGfx) {
          this.scooterJetGfx.clear();
          if (activelySwimming) {
            const pulse = 18 + Math.sin(this.elapsed * 32) * 7;
            const jetX = sx - Math.cos(rad) * (this.facing * 26);
            const jetY = sy - Math.sin(rad) * (this.facing * 26);
            const tailX = jetX - Math.cos(rad) * (this.facing * pulse);
            const tailY = jetY - Math.sin(rad) * (this.facing * pulse);
            this.scooterJetGfx.lineStyle(11, 0x38bdf8, 0.55);
            this.scooterJetGfx.lineBetween(jetX, jetY, tailX, tailY);
            this.scooterJetGfx.lineStyle(5, 0xe0f2fe, 0.92);
            this.scooterJetGfx.lineBetween(jetX, jetY, (jetX + tailX) * 0.5, (jetY + tailY) * 0.5);
          }
        }

        // Colisão com obstáculos em velocidade (plataformas/corais)
        const hitWall =
          dBody.blocked.left ||
          dBody.blocked.right ||
          dBody.blocked.up ||
          (dBody.blocked.down && swimDown);
        if (
          hitWall &&
          this.scooterSparkCooldown <= 0 &&
          (activelySwimming || Math.hypot(dBody.velocity.x, dBody.velocity.y) > 160)
        ) {
          this.scooterSparkCooldown = 0.28;
          const sparkX = sx + this.facing * 28;
          this.spawnBurst(sparkX, sy, 0xfacc15, 9);
          this.spawnBurst(sparkX, sy, 0x38bdf8, 7);
          if (dBody.blocked.left) dBody.setVelocityX(140);
          else if (dBody.blocked.right) dBody.setVelocityX(-140);
          if (dBody.blocked.up) dBody.setVelocityY(120);
        }
      }

      this.daviShadow.setVisible(false);
    } else {
      const moveSpeed = hasSpeed ? 415 : 280;

      if (goLeft && !goRight) {
        dBody.setVelocityX(-moveSpeed);
        this.facing = -1;
        this.davi.setFlipX(true);
      } else if (goRight && !goLeft) {
        dBody.setVelocityX(moveSpeed);
        this.facing = 1;
        this.davi.setFlipX(false);
      } else {
        dBody.setVelocityX(Phaser.Math.Linear(dBody.velocity.x, 0, Math.min(1, dt * 16)));
      }

      // Grounded, Landing Juice, Coyote Time & Jump Buffer
      grounded = dBody.blocked.down || dBody.touching.down;
      if (grounded && !this.wasGrounded) {
        this.applySquashStretch(1.12, 0.9);
      }
      this.wasGrounded = grounded;

      if (grounded) {
        this.coyoteTimer = 0.12;
        this.jumpsUsed = 0;
      } else if (this.coyoteTimer > 0) {
        this.coyoteTimer -= dt;
      }

      const pressedJump =
        Phaser.Input.Keyboard.JustDown(this.keySpace) ||
        Phaser.Input.Keyboard.JustDown(this.cursors.up) ||
        Phaser.Input.Keyboard.JustDown(this.keyW);
      if (pressedJump) {
        this.jumpBufferTimer = 0.13;
      } else if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer -= dt;
      }

      if (this.jumpBufferTimer > 0) {
        const canDouble = gameStore.getProfile().doubleJumpUnlocked;
        const canFirstJump = grounded || this.coyoteTimer > 0;
        const canSecondJump = pressedJump && canDouble && this.jumpsUsed < 2;
        if (canFirstJump || canSecondJump) {
          this.tryJump();
        }
      }

      // Soft dynamic shadow follows Davi right beneath sneakers
      this.daviShadow.setVisible(true);
      this.daviShadow.setPosition(this.davi.x, dBody.bottom + 5);
      this.daviShadow.setScale(grounded ? 1 : 0.65, grounded ? 1 : 0.72);
      this.daviShadow.setAlpha(grounded ? 0.36 : 0.14);

      // Check Davi falling into gap → respawn at last checkpoint safely
      if (this.davi.y > this.bp.worldHeight + 90) {
        this.davi.setPosition(this.spawnPoint.x, this.spawnPoint.y);
        dBody.setVelocity(0, 0);
        this.damagePlayer(1, 0);
      }
    }

    if (
      Phaser.Input.Keyboard.JustDown(this.keyX) ||
      Phaser.Input.Keyboard.JustDown(this.keyJ) ||
      Phaser.Input.Keyboard.JustDown(this.keyZ)
    ) {
      this.firePopsicleAttack();
    }

    if (
      Phaser.Input.Keyboard.JustDown(this.keyC) ||
      Phaser.Input.Keyboard.JustDown(this.keyK)
    ) {
      this.fireSuperYoyo();
    }

    this.updateSuperYoyo(dt);

    if (Phaser.Input.Keyboard.JustDown(this.keyE)) {
      this.tryInteract();
    }

    // Collect healing heart drops
    for (const h of this.heartPickups) {
      if (h.collected) continue;
      if (Phaser.Math.Distance.Between(this.davi.x, this.davi.y, h.node.x, h.node.y) < 40) {
        h.collected = true;
        if (this.hp < this.maxHp) {
          this.hp = Math.min(this.maxHp, this.hp + 1);
          this.spawnFloatingText(h.node.x, h.node.y - 16, '+1 VIDA!', '#FB7185');
        } else {
          gameStore.addPoints(25);
          this.spawnFloatingText(h.node.x, h.node.y - 16, '+25 pts!', '#FACC15');
        }
        audioSystem.playCoin();
        this.spawnBurst(h.node.x, h.node.y, 0xf43f5e, 10);
        h.node.destroy();
        this.syncHud();
      }
    }

    // Ice Cream Vendor automatic pass-by reward (10, 15, 20, 25, or 30 popsicles + 360° spin & stop)
    if (this.vendorSprite) {
      const vDist = Phaser.Math.Distance.Between(
        this.davi.x,
        this.davi.y,
        this.vendorSprite.x,
        this.vendorSprite.y,
      );
      if (vDist < 90 && !this.vendorTouchActive) {
        this.vendorTouchActive = true;
        const amounts = [10, 15, 20, 25, 30];
        const gifted = amounts[Math.floor(Math.random() * amounts.length)];
        gameStore.grantFreePopsicles(gifted);
        this.spawnBurst(this.vendorSprite.x, this.vendorSprite.y, 0xfacc15, 14);
        this.spawnFloatingText(
          this.vendorSprite.x,
          this.vendorSprite.y - 44,
          `+${gifted} PICOLÉS!`,
          '#FDE047',
        );
        const baseScale = this.vendorSprite.height > 120 ? 0.62 : 1.06;
        this.tweens.killTweensOf(this.vendorSprite);
        this.vendorSprite.setAngle(0);
        this.vendorSprite.setScale(baseScale * 1.12, baseScale * 1.12);
        this.tweens.add({
          targets: this.vendorSprite,
          angle: 360,
          scaleX: baseScale,
          scaleY: baseScale,
          duration: 560,
          ease: 'Cubic.easeInOut',
          onComplete: () => {
            if (this.vendorSprite?.active) {
              this.vendorSprite.setAngle(0);
              this.vendorSprite.setScale(baseScale);
            }
          },
        });
        this.syncHud();
      } else if (vDist > 135 && this.vendorTouchActive) {
        this.vendorTouchActive = false;
      }
    }

    // Checkpoints activation
    for (const cp of this.checkpoints) {
      if (!cp.activated && Math.abs(this.davi.x - cp.x) < 42) {
        cp.activated = true;
        cp.sprite.setTexture('checkpoint_on');
        this.spawnPoint = { x: cp.x, y: cp.y - 20 };
        audioSystem.playCheckpoint();
        this.spawnFloatingText(cp.x, cp.y - 50, 'CHECKPOINT!', '#10B981');
        gameStore.showToast('Checkpoint salvo!', 'eco');
      }
    }

    // Secret Zone discovery (Stage 3)
    if (this.bp.secretZone && !this.secretFound) {
      const sz = this.bp.secretZone;
      if (
        this.davi.x >= sz.x &&
        this.davi.x <= sz.x + sz.w &&
        this.davi.y >= sz.y &&
        this.davi.y <= sz.y + sz.h
      ) {
        this.secretFound = true;
        audioSystem.playCheckpoint();
        gameStore.addPoints(50);
        gameStore.showToast('Passagem secreta descoberta! +50 pontos bônus!', 'gold');
      }
    }

    // Stage 2: collecting the Scooter Aquático equips high-speed underwater propulsion!
    if (this.scooterPickup && !this.scooterPickup.collected && !this.finishedStage) {
      if (
        Phaser.Math.Distance.Between(
          this.davi.x,
          this.davi.y,
          this.scooterPickup.x,
          this.scooterPickup.y,
        ) < 90
      ) {
        this.scooterPickup.collected = true;
        this.scooterPickup.node.destroy();
        this.equippedScooter = true;
        this.scooterSprite = this.add
          .image(this.davi.x + this.facing * 40, this.davi.y + 8, 'scooter_tex')
          .setScale(0.46)
          .setDepth(11);
        this.scooterJetGfx = this.add.graphics().setDepth(9.5);
        audioSystem.playVictory();
        this.spawnBurst(this.davi.x + this.facing * 24, this.davi.y, 0x38bdf8, 20);
        this.spawnBurst(this.davi.x + this.facing * 24, this.davi.y, 0xfacc15, 14);
        this.spawnFloatingText(this.davi.x, this.davi.y - 68, 'SCOOTER AQUÁTICO TURBO!', '#67E8F9');
        gameStore.showToast(
          'Scooter Aquático equipado! Propulsão de alta velocidade e bolhas!',
          'power',
        );
      }
    }

    // Stage 1: touching the glowing Roupa de Mergulho equips the scuba suit and unlocks the ocean portal!
    if (this.diveSuitPickup && !this.diveSuitPickup.collected && !this.finishedStage) {
      if (
        Phaser.Math.Distance.Between(
          this.davi.x,
          this.davi.y,
          this.diveSuitPickup.x,
          this.diveSuitPickup.y,
        ) < 84
      ) {
        this.diveSuitPickup.collected = true;
        this.diveSuitPickup.node.destroy();
        audioSystem.playVictory();
        this.spawnBurst(this.davi.x, this.davi.y - 12, 0x38bdf8, 22);
        this.spawnBurst(this.davi.x, this.davi.y - 12, 0xfacc15, 18);

        if (this.bp.diveSuitPos) {
          this.equippedDiveSuit = true;
          if (this.textures.exists('davi_diver_sheet')) {
            this.davi.setTexture('davi_diver_sheet', 0);
            const isHd = this.davi.height > 100;
            const newScale = isHd ? 0.59 : 1.12;
            this.daviBaseScale = newScale;
            this.davi.setScale(newScale);
            if (isHd) {
              dBody.setSize(60, 122);
              dBody.setOffset(34, 27);
            } else {
              dBody.setSize(30, 58);
              dBody.setOffset(17, 14);
            }
          }
          this.portalUnlocked = true;
          this.portalSprite.clearTint();
          this.portalSprite.setAlpha(1);
          this.tweens.add({
            targets: this.portalSprite,
            scaleY: 1.05,
            duration: 900,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
          this.spawnFloatingText(this.davi.x, this.davi.y - 68, 'ROUPA DE MERGULHO!', '#7DD3FC');
          gameStore.showToast('Roupa de mergulho equipada! Entre no portal para nadar no Recife!', 'power');
        } else {
          this.finishedStage = true;
          dBody.setVelocity(0, 0);
          this.equippedDiveSuit = true;
          this.playDaviState('victory');
          this.spawnFloatingText(this.davi.x, this.davi.y - 68, 'MERGULHANDO!', '#7DD3FC');
          const meta = LEVELS.find((l) => l.id === this.levelId)!;
          const summary = gameStore.completeStage(this.levelId, meta.title);
          gameStore.showToast('Roupa de mergulho equipada! Partiu fundo do mar!', 'power');
          this.time.delayedCall(550, () => {
            gameStore.onStageCompleted?.(summary);
          });
          return;
        }
      }
    }

    // Auto-enter portal when touching it directly (or remind to pick up the scuba suit first!)
    const portalDist = Phaser.Math.Distance.Between(
      this.davi.x,
      this.davi.y,
      this.portalSprite.x,
      this.portalSprite.y - 40,
    );
    if (this.portalUnlocked && portalDist < 74) {
      this.finishStage();
      return;
    } else if (!this.portalUnlocked && this.bp.diveSuitPos && !this.divePortalWarned && portalDist < 96) {
      this.divePortalWarned = true;
      gameStore.showToast('Pegue a Roupa de Mergulho logo ali atrás para entrar no mar!', 'warn');
    }

    // Davi animations (swimmer anims in Stage 2, diver/platformer anims otherwise)
    if (this.isUnderwaterSwim) {
      if (this.hurtAnimTimer > 0) {
        this.davi.anims.timeScale = 1;
        this.playDaviState('hurt');
      } else if (this.attackAnimTimer > 0) {
        this.davi.anims.timeScale = 1;
        this.playDaviState('attack');
      } else {
        this.playDaviState('swim');
        this.davi.anims.timeScale = activelySwimming ? (hasSpeed ? 1.3 : 1.05) : 0.48;
      }
    } else {
      this.davi.anims.timeScale = 1;
      if (this.hurtAnimTimer > 0) {
        this.playDaviState('hurt');
      } else if (this.attackAnimTimer > 0) {
        this.playDaviState('attack');
      } else if (!grounded && (this.coyoteTimer <= 0 || dBody.velocity.y < -40)) {
        this.playDaviState(dBody.velocity.y < 0 ? 'jump' : 'fall');
      } else if (Math.abs(dBody.velocity.x) > 25) {
        this.playDaviState(hasSpeed ? 'run' : 'walk');
      } else {
        this.playDaviState('idle');
      }
    }

    // Update magic shield ring
    const shielded = this.activePowers.has('purple');
    this.shieldRing.setVisible(shielded);
    if (shielded) {
      this.shieldRing.setPosition(this.davi.x, this.davi.y - 2);
      this.shieldRing.setScale(1 + Math.sin(this.elapsed * 8) * 0.06);
    }

    // Update Crabs patrol & HP bars
    for (const c of this.crabs) {
      if (!c.alive || !c.sprite.active || !c.sprite.body) continue;
      const cb = c.sprite.body as Phaser.Physics.Arcade.Body;
      if (c.frozenTimer > 0) {
        c.frozenTimer -= dt;
        cb.setVelocityX(0);
        if (c.frozenTimer <= 0) c.sprite.clearTint();
      } else {
        cb.setVelocityX(c.dir * c.speed);
        if (c.sprite.x <= c.minX) c.dir = 1;
        if (c.sprite.x >= c.maxX) c.dir = -1;
        c.sprite.setFlipX(c.dir < 0);
        if (c.hurtTimer <= 0) c.sprite.play(`crab_${c.kind}_walk`, true);
      }
      if (c.hurtTimer > 0) c.hurtTimer -= dt;

      if (c.shadow) {
        c.shadow.setPosition(c.sprite.x, cb.bottom - 1);
      }

      if (c.hpBarBg && c.hpBarFill) {
        const yBar = c.sprite.y - 36 * CRAB_SPECS[c.kind].scale;
        c.hpBarBg.setPosition(c.sprite.x, yBar);
        const ratio = Math.max(0, c.hp / c.maxHp);
        c.hpBarFill.setPosition(c.sprite.x - 24 * (1 - ratio), yBar);
        c.hpBarFill.setDisplaySize(48 * ratio, 4);
      }
    }

    // Update Crab Queen Boss
    this.updateQueen(dt);

    // Floating interact prompt
    const near = this.getNearInteractable();
    if (near) {
      this.interactPromptText
        .setText(near.label)
        .setPosition(this.davi.x, this.davi.y - 52)
        .setVisible(true);
    } else if (!this.portalUnlocked && this.bp.diveSuitPos && portalDist < 120) {
      this.interactPromptText
        .setText('Pegue a Roupa de Mergulho!')
        .setPosition(this.davi.x, this.davi.y - 52)
        .setVisible(true);
    } else {
      this.interactPromptText.setVisible(false);
    }

    // Periodic HUD sync to React (~12 Hz)
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.08) {
      this.hudSyncAccum = 0;
      this.syncHud();
    }
  }

  private syncHud() {
    const activeList: ActivePowerTimer[] = [];
    this.activePowers.forEach((v, id) => {
      activeList.push({ id, remaining: v.remaining, duration: v.duration });
    });

    const progress = Phaser.Math.Clamp(
      (this.davi.x - this.bp.spawn.x) / Math.max(1, this.bp.portalPos.x - this.bp.spawn.x),
      0,
      1,
    );

    gameStore.updateHud({
      hp: this.hp,
      maxHp: this.maxHp,
      damageTaken: this.damageTaken,
      progress,
      nearInteractable: this.getNearInteractable(),
      activePowers: activeList,
      secretFound: this.secretFound,
      yoyoReady: !this.activeYoyo && this.yoyoCooldown <= 0,
      yoyoSupercharged: this.yoyoSupercharged,
      boss:
        this.queen && this.queen.active && !this.queen.defeated
          ? {
              name: 'Polvo Octopus (Tobias)',
              hp: this.queen.hp,
              maxHp: this.queen.maxHp,
              shielded: this.queen.shieldTimer > 0,
              phaseLabel: this.queen.phaseLabel,
            }
          : null,
    });
  }
}
