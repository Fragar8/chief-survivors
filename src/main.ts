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
    autoCenter: Phaser.Scale.NO_CENTER,
    width: GAME_W,
    height: GAME_H,
  },
  scene: [BootScene, GameScene, HudScene],
});

const appEl = document.getElementById('app');
let lastW = 0;
let lastH = 0;

function fitViewport(force = false): void {
  const vv = window.visualViewport;
  const w = Math.max(1, Math.floor(vv ? Math.min(window.innerWidth, vv.width) : window.innerWidth));
  const h = Math.max(1, Math.floor(vv ? Math.min(window.innerHeight, vv.height) : window.innerHeight));
  const sizeChanged = w !== lastW || h !== lastH;
  if (sizeChanged || force) {
    lastW = w;
    lastH = h;
    if (appEl) {
      appEl.style.width = `${w}px`;
      appEl.style.height = `${h}px`;
    }
    window.scrollTo(0, 0);
    game.scale.setParentSize(w, h);
    game.scale.refresh();
  }
  game.scale.updateBounds();
}

function scheduleFit(): void {
  fitViewport(true);
  setTimeout(() => fitViewport(true), 100);
  setTimeout(() => fitViewport(true), 300);
  setTimeout(() => fitViewport(true), 600);
}

game.events.once(Phaser.Core.Events.READY, () => scheduleFit());
window.addEventListener('resize', scheduleFit);
window.addEventListener('orientationchange', scheduleFit);
screen.orientation?.addEventListener?.('change', scheduleFit);
window.visualViewport?.addEventListener('resize', scheduleFit);
window.visualViewport?.addEventListener('scroll', () => fitViewport(false));
document.addEventListener('fullscreenchange', scheduleFit);
if (appEl && typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => fitViewport(false)).observe(appEl);
}

// Debug hook (dev only) for automated testing from the console
if (import.meta.env.DEV) {
  Object.assign(window as unknown as { __game: Phaser.Game; __sfx: typeof sfx }, { __game: game, __sfx: sfx });
}
