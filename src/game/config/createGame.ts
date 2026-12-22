import Phaser from 'phaser';
import { LEVELS } from '../../types/game';
import { BootScene } from '../scenes/BootScene';
import { CoconutScene } from '../scenes/CoconutScene';
import { FinalScene } from '../scenes/FinalScene';
import { HangGliderScene } from '../scenes/HangGliderScene';
import { JetskiScene } from '../scenes/JetskiScene';
import { MenuScene } from '../scenes/MenuScene';
import { PreloadScene } from '../scenes/PreloadScene';
import { RpgScene } from '../scenes/RpgScene';
import { BeachScene, CastleScene, CaveScene, ReefScene } from '../scenes/StageScenes';
import { GameCommand, gameStore } from '../systems/store';

const GAMEPLAY_SCENE_KEYS = ['BeachScene', 'ReefScene', 'CaveScene', 'CastleScene', 'FinalScene', 'CoconutScene', 'JetskiScene', 'RpgScene', 'HangGliderScene'];
const ALL_SWITCHABLE_KEYS = ['MenuScene', ...GAMEPLAY_SCENE_KEYS];

export function createDaviPhaserGame(parent: HTMLElement): { destroy: () => void } {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: parent.clientWidth || window.innerWidth || 1280,
    height: parent.clientHeight || window.innerHeight || 720,
    backgroundColor: '#08203E',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 1180 },
        debug: false,
      },
    },
    render: {
      antialias: true,
      pixelArt: false,
      roundPixels: false,
    },
    scene: [BootScene, PreloadScene, MenuScene, BeachScene, ReefScene, CaveScene, CastleScene, FinalScene, CoconutScene, JetskiScene, RpgScene, HangGliderScene],
  });

  const stopAllSwitchable = () => {
    for (const key of ALL_SWITCHABLE_KEYS) {
      if (game.scene.isActive(key) || game.scene.isPaused(key) || game.scene.isSleeping(key)) {
        game.scene.stop(key);
      }
    }
  };

  const handleCommand = (cmd: GameCommand) => {
    if (!game || !game.scene) return;

    if (cmd.type === 'START_LEVEL') {
      if (cmd.levelId === 7) {
        stopAllSwitchable();
        return;
      }
      const meta = LEVELS.find((l) => l.id === cmd.levelId);
      if (!meta) return;
      stopAllSwitchable();
      game.scene.start(meta.sceneKey);
    } else if (cmd.type === 'GO_MENU_BG') {
      stopAllSwitchable();
      game.scene.start('MenuScene');
    } else if (cmd.type === 'PAUSE') {
      for (const key of GAMEPLAY_SCENE_KEYS) {
        if (game.scene.isActive(key)) {
          game.scene.pause(key);
        }
      }
    } else if (cmd.type === 'RESUME') {
      for (const key of GAMEPLAY_SCENE_KEYS) {
        if (game.scene.isPaused(key)) {
          game.scene.resume(key);
        }
      }
    }
  };

  const unsub = gameStore.onCommand(handleCommand);

  const onResize = () => {
    if (!game || !game.scale) return;
    const w = parent.clientWidth || window.innerWidth;
    const h = parent.clientHeight || window.innerHeight;
    if (w > 0 && h > 0) {
      game.scale.resize(w, h);
    }
  };
  window.addEventListener('resize', onResize);

  return {
    destroy: () => {
      window.removeEventListener('resize', onResize);
      unsub();
      game.destroy(true);
    },
  };
}
