import Phaser from 'phaser';
import { ASSETS } from '../../types/game';
import { generateAllGameSprites } from '../config/spriteFactory';
import { gameStore } from '../systems/store';

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  public preload() {
    this.cameras.main.setBackgroundColor('#08203E');
    gameStore.onAssetsProgress?.(0.12);

    this.load.on('progress', (val: number) => {
      gameStore.onAssetsProgress?.(0.12 + val * 0.72);
    });

    this.load.image('bg_beach', ASSETS.backgrounds.beach);
    this.load.image('bg_reef', ASSETS.backgrounds.reef);
    this.load.image('bg_cave', ASSETS.backgrounds.cave);
    this.load.image('bg_castle', ASSETS.backgrounds.castle);
    this.load.image('bg_rescue', ASSETS.backgrounds.rescue);
    this.load.image('davi2_raw', ASSETS.davi2Sheet);
    this.load.image('crab_red_raw', ASSETS.redCrabSheet);
    this.load.image('vendor_raw', ASSETS.vendorSheet);
    this.load.image('mermaid_raw', ASSETS.mermaidSheet);
    this.load.image('octopus_raw', ASSETS.octopusSheet);
    this.load.image('davi_diver_raw', ASSETS.daviDiverSheet);
    this.load.spritesheet('davi_swim_sheet', ASSETS.daviSwimSheet, {
      frameWidth: 160,
      frameHeight: 142,
    });
    this.load.image('evil_fish_raw', ASSETS.evilFishSheet);
    this.load.image('submarine_mine_raw', ASSETS.submarineMineSheet);
    this.load.image('monkeys_raw', ASSETS.monkeysSheet);
    this.load.image('jetski_raw', ASSETS.jetskiSheet);
    this.load.image('buoys_raw', ASSETS.buoysSheet);
    this.load.image('boats_raw', ASSETS.boatsSheet);
    this.load.image('scooter_raw', ASSETS.scooterArt);
  }

  public create() {
    this.cameras.main.setBackgroundColor('#08203E');
    gameStore.onAssetsProgress?.(0.88);

    this.time.delayedCall(60, () => {
      try {
        generateAllGameSprites(this);
      } catch (err) {
        console.error('Erro ao gerar sprites:', err);
      }
      gameStore.onAssetsProgress?.(1);
      const gameplayKeys = [
        'BeachScene',
        'ReefScene',
        'CaveScene',
        'CastleScene',
        'FinalScene',
        'CoconutScene',
        'JetskiScene',
        'RpgScene',
        'HangGliderScene',
      ];
      const gameplayRunning = gameplayKeys.some(
        (key) => this.scene.isActive(key) || this.scene.isPaused(key) || this.scene.isSleeping(key),
      );
      if (!gameplayRunning) {
        this.scene.start('MenuScene');
      }
      gameStore.onAssetsReady?.();
    });
  }
}
