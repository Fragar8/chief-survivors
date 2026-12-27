import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { HudScene } from './scenes/HudScene';
import { isTouchDevice } from './input';
import { t } from './i18n';
import { sfx } from './sfx';
import { music } from './music';
import * as saveManager from './saveManager';
import * as platform from './platform';
import { isInstalledApp, isNativeApp, isNativeDesktop, toggleNativeFullscreen } from './platform';
import { setupPwa } from './pwa';
import { GAME_W, GAME_H, computeViewSize } from './viewport';

/**
 * Entry point dell'applicazione:
 * 1. Crea l'istanza Phaser (Game 1280x720, pixel arrotondati, fisica Arcade).
 * 2. Gestisce il ridimensionamento responsive del viewport mobile (fix rotazione).
 * 3. Collega il pulsante HTML per lo schermo intero su dispositivi touch.
 */
const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#05080d',
  roundPixels: true, // evita sfocatura/shimmer dei pixel su sprite a coordinate frazionarie
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.NO_CENTER, // centramento affidato al flexbox CSS di #app
    width: GAME_W,
    height: GAME_H,
  },
  // Senza, i tocchi sulle finestre e sui pulsanti HTML premono anche i pulsanti del gioco che stanno sotto
  input: { windowEvents: false },
  scene: [BootScene, GameScene, HudScene],
});

// ------------------------------------------------ Responsive Viewport (mobile)
const appEl = document.getElementById('app');
let lastW = 0;
let lastH = 0;

/**
 * Riallinea le dimensioni di #app e dello scaler Phaser al visualViewport reale.
 * Necessario sui browser mobile quando compare/scompare la barra indirizzi o si ruota lo schermo.
 */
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
    const view = computeViewSize(w, h, isTouchDevice());
    if (view.w !== game.scale.gameSize.width || view.h !== game.scale.gameSize.height) {
      game.scale.setGameSize(view.w, view.h);
    }
    game.scale.setParentSize(w, h);
    game.scale.refresh();
  }
  game.scale.updateBounds();
}

// Esegue più passate ritardate perché iOS/Android aggiornano le dimensioni viewport in modo asincrono
function scheduleFit(): void {
  fitViewport(true);
  setTimeout(() => fitViewport(true), 100);
  setTimeout(() => fitViewport(true), 300);
  setTimeout(() => fitViewport(true), 600);
}

game.events.once(Phaser.Core.Events.READY, () => scheduleFit());
window.addEventListener('resize', scheduleFit);
window.addEventListener('pageshow', scheduleFit);
window.addEventListener('orientationchange', scheduleFit);
screen.orientation?.addEventListener?.('change', scheduleFit);
window.visualViewport?.addEventListener('resize', scheduleFit);
window.visualViewport?.addEventListener('scroll', () => fitViewport(false));
document.addEventListener('fullscreenchange', scheduleFit);
if (appEl && typeof ResizeObserver !== 'undefined') {
  new ResizeObserver(() => fitViewport(false)).observe(appEl);
}

/**
 * Attiva il pulsante #fs-btn (stile player YouTube) sui dispositivi touch che supportano
 * la Fullscreen API, tentando anche il blocco dell'orientamento in landscape.
 */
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
  if (isNativeApp() || isInstalledApp() || !isTouchDevice() || !canFs) return;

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

function setupWebAnalytics(): void {
  if (isNativeApp()) return;
  const proto = window.location.protocol;
  if (proto !== 'http:' && proto !== 'https:') return;
  const script = document.createElement('script');
  script.dataset.goatcounter = 'https://fragar8.goatcounter.com/count';
  script.async = true;
  script.src = '//gc.zgo.at/count.js';
  document.head.appendChild(script);
}

setupPwa();
setupMobileFullscreenButton();
setupWebAnalytics();

if (isNativeDesktop()) {
  window.addEventListener('keydown', (e) => {
    if (e.key === 'F11') {
      e.preventDefault();
      toggleNativeFullscreen();
    }
  });
}

// Debug hook (dev only) for automated testing from the console
if (import.meta.env.DEV) {
  Object.assign(
    window as unknown as {
      __game: Phaser.Game;
      __sfx: typeof sfx;
      __music: typeof music;
      __saveManager: typeof saveManager;
      __platform: typeof platform;
    },
    { __game: game, __sfx: sfx, __music: music, __saveManager: saveManager, __platform: platform },
  );
}
