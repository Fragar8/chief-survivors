import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene, GAME_W, GAME_H } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { sfx } from './sfx';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#05080d',
  roundPixels: true,
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, GameScene, HudScene],
});

const refreshScale = () => setTimeout(() => game.scale.refresh(), 120);
window.addEventListener('orientationchange', refreshScale);
window.visualViewport?.addEventListener('resize', refreshScale);

// Debug hook (dev only) for automated testing from the console
if (import.meta.env.DEV) {
  Object.assign(window as unknown as { __game: Phaser.Game; __sfx: typeof sfx }, { __game: game, __sfx: sfx });
}
