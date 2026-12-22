import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  public create() {
    this.cameras.main.setBackgroundColor('#08203E');
    this.scene.start('PreloadScene');
  }
}
