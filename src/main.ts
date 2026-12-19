import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene, GAME_W, GAME_H } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { isTouchDevice } from './input';
import { t } from './i18n';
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

function setupMobileFullscreenButton(): void {
  const btn = document.getElementById('fs-btn') as HTMLButtonElement | null;
  const label = document.getElementById('fs-label');
  const iconEnter = document.getElementById('fs-icon-enter');
  const iconExit = document.getElementById('fs-icon-exit');
  if (!btn || !label || !iconEnter || !iconExit) return;

  const doc = document as Document & {
    webkitFullscreenEnabled?: boolean;
    webkitFullscreenElement?: Element | null;
    webkitExitFullscreen?: () => Promise<void> | void;
  };
  const root = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };
  const canFs = Boolean(document.fullscreenEnabled || doc.webkitFullscreenEnabled);
  if (!isTouchDevice() || !canFs) return;

  btn.classList.add('available');
  const isActive = () => Boolean(document.fullscreenElement || doc.webkitFullscreenElement);

  const syncFsBtn = () => {
    const active = isActive();
    btn.classList.toggle('is-fullscreen', active);
    iconEnter.style.display = active ? 'none' : 'block';
    iconExit.style.display = active ? 'block' : 'none';
    const text = (active ? t().hud.exitFullscreen : t().hud.fullscreen).replace(/^⛶\s*/, '');
    label.textContent = text;
    btn.setAttribute('aria-label', text);
  };

  syncFsBtn();
  document.addEventListener('fullscreenchange', syncFsBtn);
  document.addEventListener('webkitfullscreenchange', syncFsBtn);

  btn.addEventListener('click', async () => {
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
      unlock?: () => void;
    };
    if (!isActive()) {
      try {
        if (root.requestFullscreen) {
          try {
            await root.requestFullscreen({ navigationUI: 'hide' });
          } catch {
            await root.requestFullscreen();
          }
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen();
        }
        await orient?.lock?.('landscape')?.catch(() => {});
      } catch {
        // User gesture or platform declined fullscreen/orientation lock
      }
      scheduleFit();
    } else {
      try {
        orient?.unlock?.();
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Ignore exit errors
      }
      scheduleFit();
    }
  });
}

setupMobileFullscreenButton();

// Debug hook (dev only) for automated testing from the console
if (import.meta.env.DEV) {
  Object.assign(window as unknown as { __game: Phaser.Game; __sfx: typeof sfx }, { __game: game, __sfx: sfx });
}
