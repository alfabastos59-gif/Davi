import Phaser from 'phaser';
import { generateAllGameSprites } from '../config/spriteFactory';

export class MenuScene extends Phaser.Scene {
  private fgWaves: Phaser.GameObjects.Graphics | null = null;
  private davi: Phaser.GameObjects.Sprite | null = null;
  private crab: Phaser.GameObjects.Sprite | null = null;
  private gulls: Array<{ node: Phaser.GameObjects.Graphics; speed: number; baseY: number; phase: number }> = [];
  private bgImg: Phaser.GameObjects.Image | null = null;
  private elapsed = 0;

  constructor() {
    super('MenuScene');
  }

  public create() {
    generateAllGameSprites(this);
    const w = this.scale.width;
    const h = this.scale.height;
    this.gulls = [];

    // Painted illustrated beach backdrop (matching reference art!)
    if (this.textures.exists('bg_beach')) {
      this.bgImg = this.add.image(w / 2, h / 2, 'bg_beach').setOrigin(0.5);
      const tex = this.textures.get('bg_beach').getSourceImage();
      const scale = Math.max(w / tex.width, h / tex.height) * 1.04;
      this.bgImg.setScale(scale);
    } else {
      const sky = this.add.graphics();
      sky.fillGradientStyle(0x0284c7, 0x0284c7, 0x7dd3fc, 0xbae6fd, 1);
      sky.fillRect(0, 0, w * 2, h * 2);
    }

    // Gliding seagulls in tropical sky
    for (let i = 0; i < 4; i++) {
      const g = this.add.graphics();
      g.lineStyle(2.6, 0xffffff, 0.92);
      g.beginPath();
      g.moveTo(-12, 2);
      g.lineTo(-4, -4);
      g.lineTo(0, 0);
      g.lineTo(4, -4);
      g.lineTo(12, 2);
      g.strokePath();
      const baseY = h * 0.16 + i * 26;
      g.setPosition(i * (w / 3), baseY);
      this.gulls.push({ node: g, speed: 30 + i * 7, baseY, phase: i * 1.4 });
    }

    // Rocky grassy foreground cliff ledge matching the reference illustration
    const groundTopY = Math.round(h * 0.8);
    if (this.textures.exists('plat_beach')) {
      const tileW = 240;
      for (let x = tileW / 2 - 20; x <= w + tileW; x += tileW - 6) {
        const tile = this.add.image(x, groundTopY + 56, 'plat_beach');
        tile.setDisplaySize(tileW, 118);
      }
    }

    // Decorative recycle wooden sign, bushes & hibiscus flowers
    if (this.textures.exists('sign_recycle')) {
      this.add.image(Math.max(82, w * 0.08), groundTopY + 8, 'sign_recycle').setOrigin(0.5, 1).setScale(1.05);
    }
    if (this.textures.exists('prop_bush')) {
      this.add.image(w * 0.22, groundTopY + 8, 'prop_bush').setOrigin(0.5, 1).setScale(0.95);
      this.add.image(w * 0.68, groundTopY + 8, 'prop_bush').setOrigin(0.5, 1).setScale(0.85);
    }
    if (this.textures.exists('prop_hibiscus')) {
      this.add.image(w * 0.14, groundTopY + 4, 'prop_hibiscus').setOrigin(0.5, 1).setScale(0.95);
      this.add.image(w * 0.92, groundTopY + 4, 'prop_hibiscus').setOrigin(0.5, 1).setScale(0.9);
    }

    // Animated Davi jogging happily along the cliff ledge (supports HD 128x160 Davi2 sheet)
    if (this.textures.exists('davi_sheet')) {
      this.davi = this.add.sprite(w * 0.25, groundTopY + 6, 'davi_sheet', 0);
      this.davi.setOrigin(0.5, 1).setScale(this.davi.height > 100 ? 0.72 : 1.3);
      if (this.anims.exists('davi_walk')) this.davi.play('davi_walk');
    }

    // Playful red crab scuttling behind Davi (supports HD 136x108 illustrated crab sheet)
    if (this.textures.exists('crab_red')) {
      this.crab = this.add.sprite(w * 0.1, groundTopY + 10, 'crab_red', 0);
      this.crab.setOrigin(0.5, 1).setScale(this.crab.height > 80 ? 0.68 : 1.1);
      if (this.anims.exists('crab_red_walk')) this.crab.play('crab_red_walk');
    }

    // Friendly Ice Cream Vendor NPC
    if (this.textures.exists('vendor_sheet')) {
      const vendor = this.add.sprite(w * 0.86, groundTopY + 6, 'vendor_sheet', 0);
      vendor.setOrigin(0.5, 1).setScale(vendor.height > 120 ? 0.64 : 1.12);
      if (this.anims.exists('vendor_wave')) vendor.play('vendor_wave');
    }

    // Animated frothy turquoise ocean band along the bottom edge
    this.fgWaves = this.add.graphics().setDepth(10);
  }

  public update(_time: number, delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    this.elapsed += dt;
    const w = this.scale.width;
    const h = this.scale.height;

    if (this.bgImg) {
      this.bgImg.setPosition(w / 2 + Math.sin(this.elapsed * 0.18) * 10, h / 2);
    }

    if (this.davi) {
      this.davi.x += 92 * dt;
      if (this.davi.x > w + 70) this.davi.x = -70;
    }
    if (this.crab) {
      this.crab.x += 86 * dt;
      if (this.crab.x > w + 70) this.crab.x = -130;
    }
    for (const g of this.gulls) {
      g.node.x += g.speed * dt;
      g.node.y = g.baseY + Math.sin(this.elapsed * 2.4 + g.phase) * 8;
      if (g.node.x > w + 40) g.node.x = -40;
    }

    if (this.fgWaves) {
      this.fgWaves.clear();
      const waterY = h - 24;
      this.fgWaves.fillStyle(0x0ea5e9, 0.96);
      this.fgWaves.fillRect(0, waterY, w, 34);
      this.fgWaves.fillStyle(0x38bdf8, 0.9);
      this.fgWaves.fillRect(0, waterY + 2, w, 12);
      // Frothy scalloped white ocean foam
      this.fgWaves.fillStyle(0xffffff, 0.95);
      for (let x = -30; x < w + 60; x += 36) {
        const wy = waterY + Math.sin(this.elapsed * 2.6 + x * 0.045) * 3.5;
        this.fgWaves.fillEllipse(x, wy, 30, 10);
      }
    }
  }
}
