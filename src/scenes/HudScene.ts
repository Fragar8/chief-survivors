import Phaser from 'phaser';
import type { GameScene, InventorySlotData } from './GameScene';
import { GAME_W, GAME_H } from './GameScene';
import { ICON_TEXTURE_KEYS, getWeaponDisplayName, type UpgradeChoice, type UpgradeIcon } from '../upgrades';
import { BALANCE } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';
import { isTouchDevice, setTouchJoystickEnabled } from '../input';

const FONT = "Consolas, 'Lucida Console', 'Courier New', monospace";
const CYAN = 0x4fd8ff;
const CYAN_HEX = '#4fd8ff';
const GOLD = 0xffd35a;
const GOLD_HEX = '#ffd35a';

const INV_X = 30;
const INV_Y = 104;
const SLOT_COUNT = 6;
const SLOT_SIZE = 34;
const SLOT_GAP = 5;
const ROW_GAP = 6;
const INV_PAD_X = 8;
const INV_PAD_Y = 7;
export const INV_PANEL_W = INV_PAD_X * 2 + SLOT_COUNT * SLOT_SIZE + (SLOT_COUNT - 1) * SLOT_GAP;
export const INV_PANEL_H = INV_PAD_Y * 2 + 2 * SLOT_SIZE + ROW_GAP;

interface HudSlotView {
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Graphics;
  icon: Phaser.GameObjects.Image;
  badge: Phaser.GameObjects.Text;
  itemId: string | null;
}

interface GameOverStats {
  time: number;
  level: number;
  kills: number;
}

const fmtTime = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/** Visor-style HUD and modal overlays (level-up cards, game over). Runs on top of GameScene. */
export class HudScene extends Phaser.Scene {
  private gfx!: Phaser.GameObjects.Graphics;
  private timerText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private warnText!: Phaser.GameObjects.Text;
  private rechargeText!: Phaser.GameObjects.Text;
  private msgText!: Phaser.GameObjects.Text;
  private audioText!: Phaser.GameObjects.Text;
  private fsText?: Phaser.GameObjects.Text;
  private autoMedkitText!: Phaser.GameObjects.Text;
  private weaponSlots: HudSlotView[] = [];
  private passiveSlots: HudSlotView[] = [];
  private lastInvVersion = -1;
  private overlay?: Phaser.GameObjects.Container;
  private levelUpChoices: UpgradeChoice[] = [];
  private onPick?: (choice: UpgradeChoice) => void;
  private onAutoMedkit?: () => void;
  private gameOverActive = false;
  private startPending = false;
  private levelUpReadyAt = 0;
  private gameOverReadyAt = 0;

  constructor() {
    super('Hud');
  }

  init(data?: { showStart?: boolean }): void {
    this.startPending = Boolean(data?.showStart);
  }

  private get gs(): GameScene {
    return this.scene.get('Game') as GameScene;
  }

  create(): void {
    this.overlay = undefined;
    this.levelUpChoices = [];
    this.onPick = undefined;
    this.onAutoMedkit = undefined;
    this.gameOverActive = false;

    this.add.tileSprite(0, 0, GAME_W, GAME_H, 'scan').setOrigin(0).setAlpha(0.18);
    this.drawVisorFrame();
    this.gfx = this.add.graphics();

    const label = (x: number, y: number, text: string) =>
      this.add.text(x, y, text, { fontFamily: FONT, fontSize: '11px', color: '#8fd6f0' }).setAlpha(0.85);
    label(30, 26, t().hud.shield);
    label(30, 58, t().hud.health);
    label(28, GAME_H - 44, t().hud.xp);
    label(48, GAME_H - 228, t().hud.radar);

    this.timerText = this.glow(
      this.add.text(GAME_W / 2, 26, fmtTime(BALANCE.match.durationMs), { fontFamily: FONT, fontSize: '34px', color: '#dff8ff' }).setOrigin(0.5, 0),
    );
    this.infoText = this.add
      .text(GAME_W / 2, 66, '', { fontFamily: FONT, fontSize: '13px', color: '#8fd6f0' })
      .setOrigin(0.5, 0);
    this.weaponText = this.add
      .text(GAME_W - 30, 28, '', { fontFamily: FONT, fontSize: '13px', color: '#cfefff', align: 'right', lineSpacing: 6 })
      .setOrigin(1, 0);
    this.warnText = this.add
      .text(GAME_W / 2, 120, t().hud.shieldDepleted, { fontFamily: FONT, fontSize: '20px', color: '#ff5a4a' })
      .setOrigin(0.5)
      .setVisible(false);
    this.rechargeText = this.add
      .text(30, 78, t().hud.shieldRecharging, { fontFamily: FONT, fontSize: '11px', color: CYAN_HEX })
      .setVisible(false);
    this.msgText = this.glow(
      this.add
        .text(GAME_W / 2, GAME_H * 0.3, '', { fontFamily: FONT, fontSize: '24px', color: '#dff8ff' })
        .setOrigin(0.5)
        .setAlpha(0),
    );
    const rh = document.getElementById('rotate-hint');
    if (rh) rh.textContent = t().hud.rotateHint;

    this.audioText = this.add
      .text(GAME_W - 28, GAME_H - 54, '', { fontFamily: FONT, fontSize: '14px', color: '#8fd6f0' })
      .setOrigin(1, 1)
      .setPadding(10, 8, 10, 8)
      .setInteractive({ useHandCursor: true });
    this.audioText.on('pointerdown', () => this.toggleAudio());
    this.refreshAudioLabel();

    let onFsChange: (() => void) | undefined;
    if (isTouchDevice() && document.fullscreenEnabled) {
      this.fsText = this.add
        .text(GAME_W - 28, GAME_H - 88, '', { fontFamily: FONT, fontSize: '13px', color: '#8fd6f0' })
        .setOrigin(1, 1)
        .setPadding(10, 8, 10, 8)
        .setInteractive({ useHandCursor: true });
      const refreshFs = () => {
        this.fsText?.setText(document.fullscreenElement ? t().hud.exitFullscreen : t().hud.fullscreen);
      };
      onFsChange = refreshFs;
      document.addEventListener('fullscreenchange', refreshFs);
      this.fsText.on('pointerdown', () => {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      });
      refreshFs();
    }

    const autoY = this.fsText ? GAME_H - 122 : GAME_H - 88;
    this.autoMedkitText = this.add
      .text(GAME_W - 28, autoY, t().hud.autoMedkitOn, { fontFamily: FONT, fontSize: '13px', color: '#5dff7a' })
      .setOrigin(1, 1)
      .setPadding(10, 8, 10, 8)
      .setVisible(false)
      .setInteractive({ useHandCursor: true });
    this.autoMedkitText.on('pointerdown', () => {
      if (!this.gs.autoMedkit) return;
      this.gs.autoMedkit = false;
      this.autoMedkitText.setVisible(false);
      this.showMessage(t().messages.autoMedkitOff, 0x8fd6f0);
    });

    this.buildInventoryPanel();
    this.lastInvVersion = -1;

    if (this.startPending) {
      setTouchJoystickEnabled(false);
      this.showStartOverlay();
    } else {
      setTouchJoystickEnabled(true);
    }

    const onKey = (ev: KeyboardEvent) => this.handleKey(ev);
    this.input.keyboard!.on('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', onKey);
      if (onFsChange) document.removeEventListener('fullscreenchange', onFsChange);
      setTouchJoystickEnabled(false);
    });
  }

  private glow(t: Phaser.GameObjects.Text, color = CYAN_HEX): Phaser.GameObjects.Text {
    return t.setShadow(0, 0, color, 10, false, true);
  }

  private drawVisorFrame(): void {
    const g = this.add.graphics();
    g.lineStyle(2, CYAN, 0.45);
    const m = 12;
    const L = 46;
    const corners: [number, number, number, number][] = [
      [m, m, 1, 1],
      [GAME_W - m, m, -1, 1],
      [m, GAME_H - m, 1, -1],
      [GAME_W - m, GAME_H - m, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      g.lineBetween(x, y, x + L * sx, y);
      g.lineBetween(x, y, x, y + L * sy);
    }
    // subtle top arc under the timer
    g.lineStyle(1, CYAN, 0.35);
    g.lineBetween(GAME_W / 2 - 140, 90, GAME_W / 2 - 40, 90);
    g.lineBetween(GAME_W / 2 + 40, 90, GAME_W / 2 + 140, 90);
    // center reticle hint
    g.lineStyle(1, CYAN, 0.12);
    g.strokeCircle(GAME_W / 2, GAME_H / 2, 46);
  }

  update(): void {
    const gs = this.gs;
    if (!gs || !gs.player) return;
    const g = this.gfx;
    g.clear();

    // --- Shield bar (above) ---
    const x = 30;
    const w = 300;
    const sr = Phaser.Math.Clamp(gs.shield / gs.maxShield, 0, 1);
    const depleted = gs.shield <= 0;
    const blink = Math.floor(this.time.now / 250) % 2 === 0;
    g.fillStyle(0x06121a, 0.8);
    g.fillRect(x, 40, w, 14);
    g.fillStyle(CYAN, 1);
    g.fillRect(x + 2, 42, (w - 4) * sr, 10);
    g.fillStyle(0xffffff, 0.35);
    g.fillRect(x + 2, 42, (w - 4) * sr, 2);
    g.lineStyle(1, 0x06121a, 0.9);
    for (let i = 1; i < 10; i++) g.lineBetween(x + (w * i) / 10, 41, x + (w * i) / 10, 53);
    g.lineStyle(1, depleted && blink ? 0xff5a4a : CYAN, depleted ? 0.9 : 0.6);
    g.strokeRect(x, 40, w, 14);

    // --- Health bar (below) ---
    const hr = Phaser.Math.Clamp(gs.hp / gs.maxHp, 0, 1);
    const hpColor = hr < 0.3 ? 0xff5a4a : 0x5dff7a;
    g.fillStyle(0x06121a, 0.8);
    g.fillRect(x, 72, w * 0.75, 8);
    g.fillStyle(hpColor, 1);
    g.fillRect(x + 1, 73, (w * 0.75 - 2) * hr, 6);
    g.lineStyle(1, hpColor, 0.5);
    g.strokeRect(x, 72, w * 0.75, 8);

    this.warnText.setVisible(depleted && !gs.isGameOver).setAlpha(blink ? 1 : 0.35);
    this.rechargeText.setVisible(gs.isShieldRecharging()).setY(84);
    this.autoMedkitText.setVisible(Boolean(gs.autoMedkit) && !gs.isGameOver).setText(t().hud.autoMedkitOn);

    // --- XP bar (bottom) ---
    const xr = Phaser.Math.Clamp(gs.xp / gs.xpToNext, 0, 1);
    const xbW = GAME_W - 56 - 28;
    g.fillStyle(0x06121a, 0.8);
    g.fillRect(56, GAME_H - 44, xbW, 10);
    g.fillStyle(0x38e8ff, 1);
    g.fillRect(57, GAME_H - 43, (xbW - 2) * xr, 8);
    g.lineStyle(1, CYAN, 0.5);
    g.strokeRect(56, GAME_H - 44, xbW, 10);

    // --- Timer & info ---
    const remaining = Math.max(0, BALANCE.match.durationMs - gs.elapsed);
    if (gs.bossPhaseTriggered) {
      this.timerText.setText('00:00').setColor('#ff5a4a');
    } else {
      this.timerText.setText(fmtTime(remaining)).setColor(remaining <= 30000 ? '#ffb627' : '#dff8ff');
    }
    this.infoText.setText(t().hud.levelKills(gs.level, gs.kills));

    // --- Weapons ---
    const ul = gs.upgradeLevels;
    const ev = gs.evolvedWeapons;
    const lines = gs.weaponOrder.slice(0, 6).map((w) => {
      const evolved = Boolean(ev[w]);
      const name = getWeaponDisplayName(w, evolved);
      return `▸ ${name}  ${evolved ? '★' : `LV${ul[w] ?? 1}`}`;
    });
    this.weaponText.setText(lines.join('\n'));

    if (gs.inventoryVersion !== this.lastInvVersion) {
      this.refreshInventory(gs);
    }

    this.drawRadar(g, gs);
  }

  private buildInventoryPanel(): void {
    this.weaponSlots = [];
    this.passiveSlots = [];
    const c = this.add.container(INV_X, INV_Y).setDepth(20);

    const bg = this.add.graphics();
    bg.fillStyle(0x04101a, 0.64);
    bg.fillRoundedRect(0, 0, INV_PANEL_W, INV_PANEL_H, 5);
    bg.lineStyle(1, CYAN, 0.42);
    bg.strokeRoundedRect(0, 0, INV_PANEL_W, INV_PANEL_H, 5);
    // corner visor ticks
    bg.lineStyle(1.5, CYAN, 0.8);
    const t = 8;
    bg.lineBetween(0, t, 0, 0);
    bg.lineBetween(0, 0, t, 0);
    bg.lineBetween(INV_PANEL_W - t, 0, INV_PANEL_W, 0);
    bg.lineBetween(INV_PANEL_W, 0, INV_PANEL_W, t);
    bg.lineBetween(0, INV_PANEL_H - t, 0, INV_PANEL_H);
    bg.lineBetween(0, INV_PANEL_H, t, INV_PANEL_H);
    bg.lineBetween(INV_PANEL_W - t, INV_PANEL_H, INV_PANEL_W, INV_PANEL_H);
    bg.lineBetween(INV_PANEL_W, INV_PANEL_H - t, INV_PANEL_W, INV_PANEL_H);
    c.add(bg);

    const makeRow = (rowIndex: number, target: HudSlotView[]) => {
      const cy = INV_PAD_Y + rowIndex * (SLOT_SIZE + ROW_GAP) + SLOT_SIZE / 2;
      for (let col = 0; col < SLOT_COUNT; col++) {
        const cx = INV_PAD_X + col * (SLOT_SIZE + SLOT_GAP) + SLOT_SIZE / 2;
        const sc = this.add.container(cx, cy);
        const frame = this.add.graphics();
        const icon = this.add.image(0, 0, ICON_TEXTURE_KEYS.ma5).setDisplaySize(24, 24).setVisible(false);
        const badge = this.add
          .text(SLOT_SIZE / 2 - 2, SLOT_SIZE / 2 - 1, '', {
            fontFamily: FONT,
            fontSize: '10px',
            fontStyle: 'bold',
            color: '#e8faff',
            stroke: '#030a12',
            strokeThickness: 3,
          })
          .setOrigin(1, 1)
          .setVisible(false);
        sc.add([frame, icon, badge]);
        c.add(sc);
        const slot: HudSlotView = { container: sc, frame, icon, badge, itemId: null };
        this.drawEmptySlot(slot);
        target.push(slot);
      }
    };

    makeRow(0, this.weaponSlots);
    makeRow(1, this.passiveSlots);
  }

  private drawEmptySlot(slot: HudSlotView): void {
    const hs = SLOT_SIZE / 2;
    const g = slot.frame;
    g.clear();
    g.fillStyle(0x061522, 0.55);
    g.fillRoundedRect(-hs, -hs, SLOT_SIZE, SLOT_SIZE, 3);
    g.lineStyle(1, CYAN, 0.24);
    g.strokeRoundedRect(-hs, -hs, SLOT_SIZE, SLOT_SIZE, 3);
    // inner corner micro-ticks
    g.lineStyle(1, CYAN, 0.35);
    const k = 3;
    g.lineBetween(-hs + 2, -hs + 2 + k, -hs + 2, -hs + 2);
    g.lineBetween(-hs + 2, -hs + 2, -hs + 2 + k, -hs + 2);
    g.lineBetween(hs - 2 - k, -hs + 2, hs - 2, -hs + 2);
    g.lineBetween(hs - 2, -hs + 2, hs - 2, -hs + 2 + k);
    g.lineBetween(-hs + 2, hs - 2 - k, -hs + 2, hs - 2);
    g.lineBetween(-hs + 2, hs - 2, -hs + 2 + k, hs - 2);
    g.lineBetween(hs - 2 - k, hs - 2, hs - 2, hs - 2);
    g.lineBetween(hs - 2, hs - 2 - k, hs - 2, hs - 2);
    slot.icon.setVisible(false);
    slot.badge.setVisible(false);
    slot.itemId = null;
  }

  private drawFilledSlot(slot: HudSlotView, data: InventorySlotData, pulse: boolean): void {
    const hs = SLOT_SIZE / 2;
    const g = slot.frame;
    g.clear();
    const borderColor = data.evolved ? GOLD : data.color;
    if (data.evolved) {
      g.fillStyle(GOLD, 0.14);
      g.fillRoundedRect(-hs - 1, -hs - 1, SLOT_SIZE + 2, SLOT_SIZE + 2, 4);
    }
    g.fillStyle(data.evolved ? 0x1e1908 : 0x0a2030, 0.86);
    g.fillRoundedRect(-hs, -hs, SLOT_SIZE, SLOT_SIZE, 3);
    g.lineStyle(data.evolved ? 2 : 1.5, borderColor, data.evolved ? 1 : 0.8);
    g.strokeRoundedRect(-hs, -hs, SLOT_SIZE, SLOT_SIZE, 3);

    const texKey = ICON_TEXTURE_KEYS[data.id];
    slot.icon.setTexture(texKey).setDisplaySize(24, 24).setVisible(true);
    slot.badge
      .setText(data.evolved ? '★' : String(data.level))
      .setColor(data.evolved ? GOLD_HEX : '#e8faff')
      .setVisible(true);
    slot.itemId = data.id;

    if (pulse) {
      this.tweens.killTweensOf(slot.container);
      slot.container.setScale(1.18);
      this.tweens.add({ targets: slot.container, scale: 1, duration: 180, ease: 'Back.easeOut' });
    }
  }

  private refreshInventory(gs: GameScene): void {
    this.lastInvVersion = gs.inventoryVersion;
    const state = gs.getInventoryState();
    const changed = gs.lastChangedItemId;

    this.weaponSlots.forEach((slot, i) => {
      const data = state.weapons[i];
      if (!data) this.drawEmptySlot(slot);
      else this.drawFilledSlot(slot, data, changed === data.id);
    });
    this.passiveSlots.forEach((slot, i) => {
      const data = state.passives[i];
      if (!data) this.drawEmptySlot(slot);
      else this.drawFilledSlot(slot, data, changed === data.id);
    });
  }

  getInventoryBounds(): { x: number; y: number; w: number; h: number } {
    return { x: INV_X, y: INV_Y, w: INV_PANEL_W, h: INV_PANEL_H };
  }

  private drawRadar(g: Phaser.GameObjects.Graphics, gs: GameScene): void {
    const cx = 110;
    const cy = GAME_H - 140;
    const R = 78;
    const range = 750;
    g.fillStyle(0x06121a, 0.65);
    g.fillCircle(cx, cy, R);
    g.lineStyle(1, CYAN, 0.5);
    g.strokeCircle(cx, cy, R);
    g.lineStyle(1, CYAN, 0.18);
    g.strokeCircle(cx, cy, R * 0.5);
    g.lineBetween(cx - R, cy, cx + R, cy);
    g.lineBetween(cx, cy - R, cx, cy + R);
    // sweep
    const a = (this.time.now / 1000) * 2.2;
    g.lineStyle(2, CYAN, 0.35);
    g.lineBetween(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R);

    const px = gs.player.x;
    const py = gs.player.y;
    const k = R / range;
    for (const obj of gs.enemies.getChildren()) {
      const e = obj as Phaser.Physics.Arcade.Sprite;
      if (!e.active) continue;
      const dx = (e.x - px) * k;
      const dy = (e.y - py) * k;
      if (dx * dx + dy * dy > (R - 3) * (R - 3)) continue;
      const kind = e.texture.key;
      const color = kind === 'brute' ? 0xff4a6a : kind === 'elite' ? 0xc066ff : 0xff5a3a;
      const r = kind === 'brute' ? 3.8 : kind === 'elite' ? 2.8 : 2;
      g.fillStyle(color, 0.9);
      g.fillCircle(cx + dx, cy + dy, r);
    }
    for (const b of gs.worldDrops.getRadarBlips()) {
      const dx = (b.x - px) * k;
      const dy = (b.y - py) * k;
      if (dx * dx + dy * dy > (R - 3) * (R - 3)) continue;
      g.fillStyle(b.color, 0.95);
      g.fillCircle(cx + dx, cy + dy, b.radius);
    }
    g.fillStyle(0xffd35a, 1);
    g.fillTriangle(cx, cy - 5, cx - 4, cy + 4, cx + 4, cy + 4);
  }

  // --------------------------------------------------------------- messages
  showMessage(text: string, color = CYAN): void {
    if (!this.msgText) return;
    this.tweens.killTweensOf(this.msgText);
    const hex = '#' + color.toString(16).padStart(6, '0');
    this.msgText.setText(text).setColor(hex).setShadow(0, 0, hex, 10, false, true).setAlpha(1);
    this.tweens.add({ targets: this.msgText, alpha: 0, delay: 1800, duration: 600 });
  }

  // ------------------------------------------------------------ start screen
  private showStartOverlay(): void {
    const c = this.add.container(0, 0).setDepth(150);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x020810, 0.72).setOrigin(0));
    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, 235, 'CHIEF SURVIVORS', { fontFamily: FONT, fontSize: '58px', color: '#dff8ff' })
          .setOrigin(0.5),
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 298, t().start.subtitle, { fontFamily: FONT, fontSize: '16px', color: '#8fd6f0' })
        .setOrigin(0.5),
    );

    const btn = this.add.container(GAME_W / 2, 415);
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(hover ? 0x123a52 : 0x0a2232, 0.94);
      bg.fillRoundedRect(-245, -32, 490, 64, 8);
      bg.lineStyle(2, CYAN, hover ? 1 : 0.78);
      bg.strokeRoundedRect(-245, -32, 490, 64, 8);
    };
    draw(false);
    const prompt = this.glow(
      this.add
        .text(0, 0, isTouchDevice() ? t().start.promptTouch : t().start.prompt, {
          fontFamily: FONT,
          fontSize: '20px',
          color: '#dff8ff',
        })
        .setOrigin(0.5),
    );
    btn.add([bg, prompt]);
    this.tweens.add({ targets: prompt, alpha: 0.45, duration: 750, yoyo: true, repeat: -1 });
    c.add(btn);

    c.add(
      this.add
        .text(GAME_W / 2, 515, isTouchDevice() ? t().start.controlsTouch : t().start.controls, {
          fontFamily: FONT,
          fontSize: '13px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5)
        .setAlpha(0.85),
    );

    const hit = this.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', () => this.dismissStart());
    c.add(hit);
  }

  private dismissStart(): void {
    if (!this.startPending) return;
    this.startPending = false;
    sfx.unlock();
    this.overlay?.destroy();
    this.overlay = undefined;
    sfx.playUpgradePick();
    setTouchJoystickEnabled(true);
    this.gs.beginMission();
  }

  // --------------------------------------------------------------- level up
  showLevelUp(
    choices: UpgradeChoice[],
    onPick: (choice: UpgradeChoice) => void,
    onAutoMedkit?: () => void,
  ): void {
    setTouchJoystickEnabled(false);
    this.levelUpReadyAt = this.time.now + 260;
    this.levelUpChoices = choices;
    this.onPick = onPick;
    this.onAutoMedkit = onAutoMedkit;
    const c = this.add.container(0, 0).setDepth(100);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000814, 0.78).setOrigin(0));
    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, 110, t().levelUp.title, { fontFamily: FONT, fontSize: '32px', color: '#dff8ff' })
          .setOrigin(0.5),
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 150, isTouchDevice() ? t().levelUp.subtitleTouch : t().levelUp.subtitle, {
          fontFamily: FONT,
          fontSize: '14px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );

    choices.forEach((ch, i) => {
      const cx = GAME_W / 2 + (i - 1) * 330;
      const cy = 400;
      const card = this.add.container(cx, cy);
      const isEvo = Boolean(ch.evolution);
      const borderCol = isEvo ? GOLD : ch.synergyReady ? GOLD : ch.def.color;
      const bg = this.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        if (isEvo || ch.synergyReady) {
          bg.lineStyle(hover ? 6 : 4, GOLD, hover ? 0.35 : 0.22);
          bg.strokeRoundedRect(-149, -184, 298, 368, 12);
        }
        bg.fillStyle(hover ? 0x0c2234 : isEvo ? 0x1a1506 : 0x081624, 0.96);
        bg.fillRoundedRect(-145, -180, 290, 360, 10);
        bg.lineStyle(hover ? 3 : 2, borderCol, hover ? 1 : isEvo ? 0.95 : 0.75);
        bg.strokeRoundedRect(-145, -180, 290, 360, 10);
        bg.fillStyle(borderCol, isEvo ? 0.28 : 0.15);
        bg.fillRect(-143, -178, 286, 4);
      };
      draw(false);
      const iconId: UpgradeIcon = ch.evolution ? ch.evolution.weaponId : ch.def.id;
      const icon = this.add.graphics({ x: 0, y: -98 });
      icon.fillStyle(borderCol, 0.12);
      icon.fillCircle(0, 0, 44);
      icon.lineStyle(2, borderCol, 0.8);
      icon.strokeCircle(0, 0, 44);
      const iconImg = this.add.image(0, -98, ICON_TEXTURE_KEYS[iconId]).setDisplaySize(54, 54);
      const colorHex = isEvo ? GOLD_HEX : '#' + ch.def.color.toString(16).padStart(6, '0');
      const name = this.add
        .text(0, -14, ch.def.name, { fontFamily: FONT, fontSize: '19px', color: colorHex, align: 'center' })
        .setOrigin(0.5);
      const isNew = ch.nextLevel === 1 && ch.def.id !== 'medkit' && !isEvo;
      const lvlText = isEvo
        ? t().levelUp.evolutionBadge
        : ch.def.id === 'medkit'
          ? t().levelUp.consumable
          : isNew
            ? t().levelUp.newBadge
            : t().levelUp.levelArrow(ch.nextLevel - 1, ch.nextLevel);
      const lvl = this.add
        .text(0, 16, lvlText, {
          fontFamily: FONT,
          fontSize: '13px',
          color: isEvo || isNew ? GOLD_HEX : '#8fd6f0',
        })
        .setOrigin(0.5);
      const desc = this.add
        .text(0, 68, ch.def.desc(ch.nextLevel), {
          fontFamily: FONT,
          fontSize: '14px',
          color: '#cfefff',
          align: 'center',
          wordWrap: { width: 250 },
          lineSpacing: 4,
        })
        .setOrigin(0.5);
      const items: Phaser.GameObjects.GameObject[] = [bg, icon, iconImg, name, lvl, desc];
      if (ch.synergyLabel) {
        const syn = this.add
          .text(0, 122, ch.synergyLabel, {
            fontFamily: FONT,
            fontSize: '11px',
            color: ch.synergyReady ? GOLD_HEX : '#8fd6f0',
            align: 'center',
            wordWrap: { width: 260 },
          })
          .setOrigin(0.5);
        items.push(syn);
      }
      const key = this.add
        .text(0, 154, `[ ${i + 1} ]`, { fontFamily: FONT, fontSize: '16px', color: '#8fd6f0' })
        .setOrigin(0.5);
      const hit = this.add.zone(0, 0, 290, 360).setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => {
        draw(true);
        card.setScale(1.03);
      });
      hit.on('pointerout', () => {
        draw(false);
        card.setScale(1);
      });
      hit.on('pointerdown', () => this.pick(i, false));
      items.push(key, hit);
      card.add(items);
      card.setAlpha(0).setY(cy + 40);
      this.tweens.add({ targets: card, alpha: 1, y: cy, duration: 250, delay: i * 70, ease: 'Back.easeOut' });
      c.add(card);
    });

    if (onAutoMedkit) {
      const btn = this.add.container(GAME_W / 2, 628);
      const bg = this.add.graphics();
      const bw = 540;
      const bh = 52;
      const drawBtn = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x104026 : 0x082616, 0.96);
        bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);
        bg.lineStyle(2, 0x5dff7a, hover ? 1 : 0.8);
        bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);
      };
      drawBtn(false);
      const label = this.glow(
        this.add
          .text(0, 0, isTouchDevice() ? t().levelUp.autoMedkitBtnTouch : t().levelUp.autoMedkitBtn, {
            fontFamily: FONT,
            fontSize: '15px',
            color: '#b8ffcb',
          })
          .setOrigin(0.5),
        '#5dff7a',
      );
      const hit = this.add.zone(0, 0, bw, bh).setInteractive({ useHandCursor: true });
      hit.on('pointerover', () => {
        drawBtn(true);
        btn.setScale(1.02);
      });
      hit.on('pointerout', () => {
        drawBtn(false);
        btn.setScale(1);
      });
      hit.on('pointerdown', () => this.enableAutoMedkit(false));
      btn.add([bg, label, hit]);
      btn.setAlpha(0);
      this.tweens.add({ targets: btn, alpha: 1, duration: 220, delay: 160 });
      c.add(btn);
    }
  }

  private enableAutoMedkit(fromKeyboard = false): void {
    if (!fromKeyboard && this.time.now < this.levelUpReadyAt) return;
    if (!this.onAutoMedkit) return;
    const cb = this.onAutoMedkit;
    this.onPick = undefined;
    this.onAutoMedkit = undefined;
    this.levelUpChoices = [];
    this.overlay?.destroy();
    this.overlay = undefined;
    sfx.playUpgradePick();
    setTouchJoystickEnabled(true);
    cb();
  }

  private pick(i: number, fromKeyboard = false): void {
    if (!fromKeyboard && this.time.now < this.levelUpReadyAt) return;
    const ch = this.levelUpChoices[i];
    if (!ch || !this.onPick) return;
    const cb = this.onPick;
    this.onPick = undefined;
    this.onAutoMedkit = undefined;
    this.levelUpChoices = [];
    this.overlay?.destroy();
    this.overlay = undefined;
    sfx.playUpgradePick();
    setTouchJoystickEnabled(true);
    cb(ch);
  }

  // -------------------------------------------------------------- game over
  showGameOver(stats: GameOverStats): void {
    setTouchJoystickEnabled(false);
    this.gameOverReadyAt = this.time.now + 400;
    this.gameOverActive = true;
    this.warnText.setVisible(false);
    const c = this.add.container(0, 0).setDepth(200);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x05000a, 0.82).setOrigin(0));
    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, 210, t().gameOver.title, { fontFamily: FONT, fontSize: '56px', color: '#ff5a4a' })
          .setOrigin(0.5),
        '#ff5a4a',
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 270, t().gameOver.subtitle, { fontFamily: FONT, fontSize: '18px', color: '#ffb0a8' })
        .setOrigin(0.5),
    );
    c.add(
      this.add
        .text(
          GAME_W / 2,
          360,
          t().gameOver.stats(fmtTime(stats.time), stats.level, stats.kills),
          { fontFamily: FONT, fontSize: '20px', color: '#dff8ff', lineSpacing: 10 },
        )
        .setOrigin(0.5),
    );

    const btn = this.add.container(GAME_W / 2, 500);
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(hover ? 0x123a52 : 0x0a2232, 1);
      bg.fillRoundedRect(-130, -30, 260, 60, 8);
      bg.lineStyle(2, CYAN, hover ? 1 : 0.7);
      bg.strokeRoundedRect(-130, -30, 260, 60, 8);
    };
    draw(false);
    const txt = this.add.text(0, 0, t().gameOver.restart, { fontFamily: FONT, fontSize: '22px', color: '#dff8ff' }).setOrigin(0.5);
    const hit = this.add.zone(0, 0, 260, 60).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', () => this.restartGame(false));
    btn.add([bg, txt, hit]);
    c.add(btn);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 400 });
  }

  private restartGame(fromKeyboard = false): void {
    if (!fromKeyboard && this.time.now < this.gameOverReadyAt) return;
    if (!this.gameOverActive) return;
    this.gameOverActive = false;
    this.gs.scene.restart();
  }

  private toggleAudio(): void {
    sfx.toggleMute();
    this.refreshAudioLabel();
  }

  private refreshAudioLabel(): void {
    if (!this.audioText) return;
    const muted = sfx.isMuted();
    this.audioText.setText(muted ? t().hud.audioMuted : t().hud.audioOn);
    this.audioText.setColor(muted ? '#ff7a6b' : '#8fd6f0');
  }

  private handleKey(ev: KeyboardEvent): void {
    if (ev.repeat) return;
    if (ev.key === 'm' || ev.key === 'M') {
      this.toggleAudio();
      return;
    }
    if (this.startPending) {
      this.dismissStart();
      return;
    }
    if (this.onAutoMedkit && (ev.key === 'a' || ev.key === 'A')) {
      this.enableAutoMedkit(true);
    } else if (this.onPick && ['1', '2', '3'].includes(ev.key)) {
      this.pick(Number(ev.key) - 1, true);
    } else if (this.gameOverActive && (ev.key === 'r' || ev.key === 'R' || ev.key === 'Enter')) {
      this.restartGame(true);
    }
  }
}
