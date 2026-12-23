import Phaser from 'phaser';
import type { GameScene, InventorySlotData } from './GameScene';
import { GAME_W, GAME_H } from './GameScene';
import { ICON_TEXTURE_KEYS, getWeaponDisplayName, type UpgradeChoice, type UpgradeIcon } from '../upgrades';
import { BALANCE, type RadioSpeaker } from '../balance';
import { getLang, t } from '../i18n';
import { sfx } from '../sfx';
import { music } from '../music';
import { isTouchDevice, setTouchJoystickEnabled } from '../input';
import { TEST_PRESETS, isDevTestMode, type TestPresetId } from '../testPresets';
import type { EscapeHudState } from '../systems/EscapeSystem';

const FONT = "Consolas, 'Lucida Console', 'Courier New', monospace";
const CYAN = 0x4fd8ff;
const CYAN_HEX = '#4fd8ff';
const GOLD = 0xffd35a;
const GOLD_HEX = '#ffd35a';

const RADIO_SPEAKER_STYLE: Record<RadioSpeaker, { color: number; hex: string; tagBg: number }> = {
  ai: { color: 0x4fd8ff, hex: '#4fd8ff', tagBg: 0x0c344a },
  custodian: { color: 0xffd35a, hex: '#ffd35a', tagBg: 0x3b2d0a },
  alarm: { color: 0xff5a4a, hex: '#ff5a4a', tagBg: 0x3f1212 },
};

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
  subtitle?: string;
}

const fmtTime = (ms: number): string => {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * HUD in stile visore sci-fi e modali (Avvio, Test Dev, Level Up, Game Over, Vittoria).
 * Gira in una scena Phaser separata (`Hud`) lanciata in parallelo SOPRA `GameScene`,
 * così resta sempre nitida, non risente dello zoom della camera mobile e non è coperta dall'atmosfera.
 *
 * Elementi principali:
 * - In alto a sinistra: barra Scudo, barra Salute e griglia inventario 6×2 (armi/passivi).
 * - In alto al centro: timer (countdown 08:30→00:00, bloccato su 00:00 durante il boss, poi 00:45 fuga),
 *   badge fase, avviso pre-bossfight, barra vita del Custode o barra di avanzamento Estrazione.
 * - In basso a sinistra: Motion Tracker radar (colora nemici, casse, pickup ed estrazione).
 * - In basso al centro: barra messaggi radio con coda sequenziale (`radioQueue`, nessuna pausa di gioco).
 * - Sui bordi: freccia verde direzionale verso il Punto d'Estrazione (compensata per `cam.zoom`).
 */
export class HudScene extends Phaser.Scene {
  private gfx!: Phaser.GameObjects.Graphics;
  private timerText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private phaseText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
  private warnText!: Phaser.GameObjects.Text;
  private preBossText!: Phaser.GameObjects.Text;
  private rechargeText!: Phaser.GameObjects.Text;
  private msgText!: Phaser.GameObjects.Text;
  private audioText!: Phaser.GameObjects.Text;
  private musicText!: Phaser.GameObjects.Text;
  private autoMedkitText!: Phaser.GameObjects.Text;
  private testBtn?: Phaser.GameObjects.Text;
  private pauseBtn!: Phaser.GameObjects.Container;
  private paused = false;
  private pauseAudioBtnText?: Phaser.GameObjects.Text;
  private pauseMusicBtnText?: Phaser.GameObjects.Text;
  private radioContainer!: Phaser.GameObjects.Container;
  private radioBg!: Phaser.GameObjects.Graphics;
  private radioTag!: Phaser.GameObjects.Text;
  private radioText!: Phaser.GameObjects.Text;
  private radioHideTimer?: Phaser.Time.TimerEvent;
  private radioQueue: { speaker: RadioSpeaker; message: string; durationMs: number }[] = [];
  private radioActive = false;
  private radioBaseY = GAME_H - 86;
  private bossBarContainer!: Phaser.GameObjects.Container;
  private bossBarFill!: Phaser.GameObjects.Graphics;
  private bossBarHpText!: Phaser.GameObjects.Text;
  private escapeBarContainer!: Phaser.GameObjects.Container;
  private escapeBarFill!: Phaser.GameObjects.Graphics;
  private escapeBarText!: Phaser.GameObjects.Text;
  private escapeArrowContainer!: Phaser.GameObjects.Container;
  private escapeArrowGfx!: Phaser.GameObjects.Graphics;
  private escapeArrowText!: Phaser.GameObjects.Text;
  private weaponSlots: HudSlotView[] = [];
  private passiveSlots: HudSlotView[] = [];
  private lastInvVersion = -1;
  private overlay?: Phaser.GameObjects.Container;
  private levelUpChoices: UpgradeChoice[] = [];
  private onPick?: (choice: UpgradeChoice) => void;
  private onAutoMedkit?: () => void;
  private gameOverActive = false;
  private startPending = false;
  private testMenuOpen = false;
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
    this.testMenuOpen = false;
    this.paused = false;
    this.pauseAudioBtnText = undefined;
    this.pauseMusicBtnText = undefined;

    this.add.tileSprite(0, 0, GAME_W, GAME_H, 'scan').setOrigin(0).setAlpha(0.18);
    this.drawVisorFrame();
    this.gfx = this.add.graphics();

    const mobile = isTouchDevice();
    const label = (x: number, y: number, text: string) =>
      this.add.text(x, y, text, { fontFamily: FONT, fontSize: mobile ? '14px' : '11px', color: '#8fd6f0' }).setAlpha(0.85);
    label(30, mobile ? 23 : 26, t().hud.shield);
    label(30, mobile ? 56 : 58, t().hud.health);
    label(28, mobile ? GAME_H - 46 : GAME_H - 44, t().hud.xp);
    label(48, mobile ? GAME_H - 232 : GAME_H - 228, t().hud.radar);

    this.timerText = this.glow(
      this.add
        .text(GAME_W / 2, 26, fmtTime(BALANCE.match.durationMs), {
          fontFamily: FONT,
          fontSize: mobile ? '42px' : '34px',
          color: '#dff8ff',
        })
        .setOrigin(0.5, 0),
    );
    this.infoText = this.add
      .text(GAME_W / 2, mobile ? 72 : 66, '', {
        fontFamily: FONT,
        fontSize: mobile ? '16px' : '13px',
        color: '#8fd6f0',
      })
      .setOrigin(0.5, 0);
    this.phaseText = this.add
      .text(GAME_W / 2, mobile ? 96 : 86, '', {
        fontFamily: FONT,
        fontSize: mobile ? '13px' : '11px',
        color: '#8fd6f0',
      })
      .setOrigin(0.5, 0)
      .setAlpha(0.92);
    this.weaponText = this.add
      .text(GAME_W - 30, 28, '', {
        fontFamily: FONT,
        fontSize: mobile ? '16px' : '13px',
        color: '#cfefff',
        align: 'right',
        lineSpacing: 6,
      })
      .setOrigin(1, 0);
    this.warnText = this.add
      .text(GAME_W / 2, 120, t().hud.shieldDepleted, { fontFamily: FONT, fontSize: '20px', color: '#ff5a4a' })
      .setOrigin(0.5)
      .setVisible(false);
    this.preBossText = this.glow(
      this.add
        .text(GAME_W / 2, mobile ? 136 : 128, '', {
          fontFamily: FONT,
          fontSize: mobile ? '20px' : '18px',
          fontStyle: 'bold',
          color: '#ffb627',
        })
        .setOrigin(0.5)
        .setDepth(32)
        .setVisible(false),
      '#ff5a4a',
    );
    this.rechargeText = this.add
      .text(30, 78, t().hud.shieldRecharging, { fontFamily: FONT, fontSize: mobile ? '13px' : '11px', color: CYAN_HEX })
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
      .text(GAME_W - 28, GAME_H - 54, '', {
        fontFamily: FONT,
        fontSize: mobile ? '18px' : '14px',
        color: '#8fd6f0',
      })
      .setOrigin(1, 1)
      .setPadding(10, 8, 10, 8)
      .setInteractive({ useHandCursor: true });
    this.audioText.on('pointerdown', () => this.toggleAudio());

    this.musicText = this.add
      .text(GAME_W - 28, mobile ? GAME_H - 92 : GAME_H - 84, '', {
        fontFamily: FONT,
        fontSize: mobile ? '18px' : '14px',
        color: '#8fd6f0',
      })
      .setOrigin(1, 1)
      .setPadding(10, 8, 10, 8)
      .setInteractive({ useHandCursor: true });
    this.musicText.on('pointerdown', () => this.toggleMusic());
    this.refreshAudioLabel();

    this.autoMedkitText = this.add
      .text(GAME_W - 28, mobile ? GAME_H - 132 : GAME_H - 116, t().hud.autoMedkitOn, {
        fontFamily: FONT,
        fontSize: mobile ? '16px' : '13px',
        color: '#5dff7a',
      })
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

    if (isDevTestMode()) {
      this.testBtn = this.add
        .text(GAME_W - 28, mobile ? GAME_H - 170 : GAME_H - 150, mobile ? 'TEST' : '[T] TEST', {
          fontFamily: FONT,
          fontSize: mobile ? '16px' : '13px',
          color: '#ffd35a',
          backgroundColor: '#1e1908',
        })
        .setOrigin(1, 1)
        .setPadding(10, 6, 10, 6)
        .setInteractive({ useHandCursor: true });
      this.testBtn.on('pointerdown', () => this.toggleTestMenu());
    }

    this.buildInventoryPanel();
    this.buildRadioHud(mobile);
    this.buildBossBar(mobile);
    this.buildEscapeHud(mobile);
    this.buildPauseButton(mobile);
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
      this.radioHideTimer?.remove(false);
      this.radioQueue = [];
      this.radioActive = false;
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

    const bossHp = gs.custodian?.getBossHealth() ?? null;
    const esc = gs.escape?.getState() ?? null;
    if (bossHp && !gs.isGameOver) {
      this.bossBarContainer.setVisible(true);
      const bw = 440;
      const bh = 14;
      const ratio = Phaser.Math.Clamp(bossHp.hp / Math.max(1, bossHp.maxHp), 0, 1);
      this.bossBarFill.clear();
      this.bossBarFill.fillStyle(0x0a0408, 0.88);
      this.bossBarFill.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 4);
      this.bossBarFill.fillStyle(0xff2e3d, 1);
      this.bossBarFill.fillRoundedRect(-bw / 2 + 2, -bh / 2 + 2, (bw - 4) * ratio, bh - 4, 3);
      this.bossBarFill.fillStyle(0xff9aa2, 0.45);
      this.bossBarFill.fillRect(-bw / 2 + 2, -bh / 2 + 2, (bw - 4) * ratio, 3);
      this.bossBarFill.lineStyle(1.5, 0xff5a4a, 0.92);
      this.bossBarFill.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 4);
      this.bossBarHpText.setText(`${bossHp.hp} / ${bossHp.maxHp}  (${Math.ceil(ratio * 100)}%)`);
    } else {
      this.bossBarContainer.setVisible(false);
    }

    const extracting = Boolean(esc && esc.active && esc.insideZone && !gs.isGameOver);
    if (extracting && esc) {
      this.escapeBarContainer.setVisible(true);
      const bw = 360;
      const bh = 14;
      const ratio = Phaser.Math.Clamp(esc.holdMs / Math.max(1, esc.holdDurationMs), 0, 1);
      this.escapeBarFill.clear();
      this.escapeBarFill.fillStyle(0x04160a, 0.9);
      this.escapeBarFill.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 4);
      this.escapeBarFill.fillStyle(0x39ff6a, 1);
      this.escapeBarFill.fillRoundedRect(-bw / 2 + 2, -bh / 2 + 2, (bw - 4) * ratio, bh - 4, 3);
      this.escapeBarFill.fillStyle(0xd4ffe0, 0.45);
      this.escapeBarFill.fillRect(-bw / 2 + 2, -bh / 2 + 2, (bw - 4) * ratio, 3);
      this.escapeBarFill.lineStyle(1.5, 0x7bffa2, 0.95);
      this.escapeBarFill.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 4);
      this.escapeBarText.setText(t().hud.extractionHoldHud(Math.min(100, Math.round(ratio * 100))));
    } else {
      this.escapeBarContainer.setVisible(false);
    }

    this.updateEscapeArrow(gs, esc);

    const preBossActive = gs.preBossPauseRemaining > 0 && !gs.isGameOver;
    if (preBossActive) {
      const secs = Math.max(1, Math.ceil(gs.preBossPauseRemaining / 1000));
      this.preBossText
        .setText(t().hud.preBossWarning(secs))
        .setAlpha(0.65 + 0.35 * Math.sin(this.time.now / 160))
        .setVisible(true);
    } else {
      this.preBossText.setVisible(false);
    }

    this.warnText.setY(bossHp || extracting || preBossActive ? 186 : 120).setVisible(depleted && !gs.isGameOver).setAlpha(blink ? 1 : 0.35);
    this.rechargeText.setVisible(gs.isShieldRecharging()).setY(84);
    this.autoMedkitText.setVisible(Boolean(gs.autoMedkit) && !gs.isGameOver).setText(t().hud.autoMedkitOn);
    this.pauseBtn.setVisible(
      !this.startPending && !this.gameOverActive && !this.onPick && !this.testMenuOpen && !this.paused && !gs.isGameOver,
    );

    // --- XP bar (bottom) ---
    const xr = Phaser.Math.Clamp(gs.xp / gs.xpToNext, 0, 1);
    const xbW = GAME_W - 56 - 28;
    g.fillStyle(0x06121a, 0.8);
    g.fillRect(56, GAME_H - 44, xbW, 10);
    g.fillStyle(0x38e8ff, 1);
    g.fillRect(57, GAME_H - 43, (xbW - 2) * xr, 8);
    g.lineStyle(1, CYAN, 0.5);
    g.strokeRect(56, GAME_H - 44, xbW, 10);

    // --- Timer, phase & info (countdown 08:30 -> 00:00, pinned at 00:00 during bossfight, 45s escape countdown) ---
    const phase = gs.getCurrentPhase();
    if (esc && esc.active) {
      const text =
        esc.remainingMs < 10000
          ? `${(esc.remainingMs / 1000).toFixed(1)}s`
          : fmtTime(Math.ceil(esc.remainingMs / 1000) * 1000);
      const pulseHex = esc.insideZone
        ? '#5dff7a'
        : Math.floor(this.time.now / 320) % 2 === 0
          ? '#ff3b3b'
          : '#ff9e5a';
      this.timerText.setText(text).setColor(pulseHex);
      this.phaseText.setText(t().hud.extractionPhaseBadge).setColor('#ff5a4a');
    } else {
      const remaining = Math.max(0, BALANCE.match.durationMs - gs.elapsed);
      if (gs.bossPhaseTriggered || remaining <= 0) {
        this.timerText.setText('00:00').setColor('#ff5a4a');
      } else {
        const color = remaining <= 30000 ? '#ffb627' : phase.key === 'flood' ? '#e6ff8a' : '#dff8ff';
        this.timerText.setText(fmtTime(remaining)).setColor(color);
      }
      this.phaseText.setText(t().phases[phase.key].badge).setColor(phase.hudColor);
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
    if (isTouchDevice()) c.setScale(1.2);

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
      const color =
        kind === 'custodianHostile'
          ? 0xff2e3d
          : kind === 'drone2shield'
            ? 0x4fd8ff
            : kind === 'drone2' || kind === 'hostileSentinel'
              ? 0xff6a4a
              : kind === 'hunter2'
                ? 0x42ff6a
                : kind === 'flood2grosso'
                  ? 0xd6ff3b
                  : kind === 'flood2covenant'
                    ? 0x8ad448
                    : kind === 'flood2umano'
                      ? 0x9ec450
                      : kind === 'flood2'
                        ? 0xb8d45a
                        : kind === 'elite2spada'
                          ? 0xffd35a
                          : kind === 'elite2fucile'
                            ? 0xff4a5a
                            : kind === 'jackal2'
                              ? 0x4fd8ff
                              : 0xffa63b;
      const r =
        kind === 'custodianHostile'
          ? 5.8
          : kind === 'hunter2'
            ? 5.5
            : kind === 'flood2grosso'
              ? 4.2
              : kind === 'elite2spada' || kind === 'elite2fucile' || kind === 'flood2covenant'
                ? 3.1
                : kind === 'drone2shield'
                  ? 2.8
                  : kind === 'drone2' || kind === 'hostileSentinel'
                    ? 2.6
                    : kind === 'jackal2' || kind === 'flood2umano'
                      ? 2.5
                      : kind === 'flood2'
                        ? 1.7
                        : 2;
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
    const esc = gs.escape?.getState();
    if (esc && esc.active) {
      let dx = (esc.zoneX - px) * k;
      let dy = (esc.zoneY - py) * k;
      const d = Math.hypot(dx, dy);
      if (d > R - 5) {
        dx = (dx / d) * (R - 5);
        dy = (dy / d) * (R - 5);
      }
      const p = 0.55 + 0.45 * Math.sin(this.time.now / 150);
      g.lineStyle(2, 0x7bffa2, p);
      g.strokeCircle(cx + dx, cy + dy, 6.5);
      g.fillStyle(0x39ff6a, 1);
      g.fillCircle(cx + dx, cy + dy, 4.5);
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

  private buildBossBar(mobile: boolean): void {
    this.bossBarContainer = this.add
      .container(GAME_W / 2, mobile ? 146 : 138)
      .setDepth(32)
      .setVisible(false);
    const title = this.glow(
      this.add
        .text(0, -18, t().hud.custodianBossName, {
          fontFamily: FONT,
          fontSize: mobile ? '13px' : '11px',
          fontStyle: 'bold',
          color: '#ff6a5a',
        })
        .setOrigin(0.5),
      '#ff2e3d',
    );
    this.bossBarFill = this.add.graphics();
    this.bossBarHpText = this.add
      .text(0, 15, '', {
        fontFamily: FONT,
        fontSize: mobile ? '12px' : '10px',
        color: '#ffd6d6',
      })
      .setOrigin(0.5);
    this.bossBarContainer.add([title, this.bossBarFill, this.bossBarHpText]);
  }

  private buildEscapeHud(mobile: boolean): void {
    this.escapeBarContainer = this.add
      .container(GAME_W / 2, mobile ? 146 : 138)
      .setDepth(32)
      .setVisible(false);
    this.escapeBarFill = this.add.graphics();
    this.escapeBarText = this.glow(
      this.add
        .text(0, -18, '', {
          fontFamily: FONT,
          fontSize: mobile ? '14px' : '12px',
          fontStyle: 'bold',
          color: '#8dffac',
        })
        .setOrigin(0.5),
      '#28ff6a',
    );
    this.escapeBarContainer.add([this.escapeBarFill, this.escapeBarText]);

    this.escapeArrowContainer = this.add.container(0, 0).setDepth(34).setVisible(false);
    this.escapeArrowGfx = this.add.graphics();
    this.escapeArrowText = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: mobile ? '14px' : '12px',
        fontStyle: 'bold',
        color: '#8dffac',
        stroke: '#041c0b',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    this.escapeArrowContainer.add([this.escapeArrowGfx, this.escapeArrowText]);
  }

  /**
   * Posiziona la freccia verde sul bordo dello schermo quando il Punto d'Estrazione è fuori inquadratura.
   * La proiezione mondo -> schermo moltiplica per `cam.zoom` così rimane accurata anche su mobile (1.35x).
   * Alza automaticamente `padYBot` mentre la barra radio è attiva per evitare sovrapposizioni.
   */
  private updateEscapeArrow(gs: GameScene, esc: EscapeHudState | null): void {
    if (!esc || !esc.active || gs.isGameOver) {
      this.escapeArrowContainer.setVisible(false);
      return;
    }

    const cam = gs.cameras.main;
    const sx = (esc.zoneX - cam.worldView.x) * cam.zoom;
    const sy = (esc.zoneY - cam.worldView.y) * cam.zoom;
    if (sx >= 36 && sx <= GAME_W - 36 && sy >= 36 && sy <= GAME_H - 36) {
      this.escapeArrowContainer.setVisible(false);
      return;
    }

    const cx = GAME_W / 2;
    const cy = GAME_H / 2;
    const dx = sx - cx;
    const dy = sy - cy;
    const angle = Math.atan2(dy, dx);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const padX = 66;
    const padYTop = 104;
    const padYBot = this.radioActive ? 142 : 96;
    const tx = cos > 0 ? (GAME_W - padX - cx) / cos : cos < 0 ? (padX - cx) / cos : Infinity;
    const ty = sin > 0 ? (GAME_H - padYBot - cy) / sin : sin < 0 ? (padYTop - cy) / sin : Infinity;
    const distEdge = Math.min(tx, ty);
    const ax = cx + cos * distEdge;
    const ay = cy + sin * distEdge;

    const pulse = 0.72 + 0.28 * Math.sin(this.time.now / 150);
    const g = this.escapeArrowGfx;
    g.clear();
    g.setPosition(ax, ay);
    g.setRotation(angle);
    g.setScale(0.95 + 0.14 * pulse);

    // Outer glow chevron
    g.fillStyle(0x28ff6a, 0.28 * pulse);
    g.fillTriangle(26, 0, -18, -22, -18, 22);
    // Main neon green directional arrow
    g.fillStyle(0x39ff6a, 0.96);
    g.fillTriangle(20, 0, -14, -15, -14, 15);
    g.lineStyle(2, 0xd4ffe0, 0.95);
    g.strokeTriangle(20, 0, -14, -15, -14, 15);

    const meters = Math.max(1, Math.round(esc.distancePx / 16));
    this.escapeArrowText
      .setPosition(ax - cos * 46, ay - sin * 46)
      .setText(t().hud.extractionArrowLabel(meters));

    this.escapeArrowContainer.setVisible(true);
  }

  private buildRadioHud(mobile: boolean): void {
    this.radioBaseY = mobile ? GAME_H - 92 : GAME_H - 86;
    this.radioContainer = this.add.container(GAME_W / 2, this.radioBaseY).setDepth(35).setAlpha(0).setVisible(false);
    this.radioBg = this.add.graphics();
    this.radioTag = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: mobile ? '15px' : '13px',
        fontStyle: 'bold',
        color: CYAN_HEX,
      })
      .setOrigin(0, 0.5);
    this.radioText = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: mobile ? '16px' : '14px',
        color: '#e6f7ff',
      })
      .setOrigin(0, 0.5);
    this.radioContainer.add([this.radioBg, this.radioTag, this.radioText]);
  }

  /**
   * Mostra una riga radio in basso (dissolvenza in entrata/uscita, non mette mai in pausa il gioco).
   * Con `queue = true`, i messaggi si accodano in `radioQueue` senza sovrascriversi (es. ALLARME -> CUSTODE).
   */
  showRadioMessage(speaker: RadioSpeaker, message: string, durationMs = 4500, queue = false): void {
    if (!this.radioContainer) return;
    if (queue && this.radioActive) {
      this.radioQueue.push({ speaker, message, durationMs });
      return;
    }
    if (!queue) {
      this.radioQueue = [];
    }
    this.displayRadioMessage(speaker, message, durationMs);
  }

  private displayRadioMessage(speaker: RadioSpeaker, message: string, durationMs: number): void {
    this.tweens.killTweensOf(this.radioContainer);
    this.radioHideTimer?.remove(false);
    this.radioHideTimer = undefined;
    this.radioActive = true;

    const style = RADIO_SPEAKER_STYLE[speaker];
    const tagLabel = t().radio.speakers[speaker];
    const h = isTouchDevice() ? 42 : 36;
    const padX = 16;
    const tagPadX = 9;
    const gap = 12;

    this.radioTag.setText(tagLabel).setColor(style.hex);
    this.radioText.setScale(1).setText(message);

    const tagW = Math.ceil(this.radioTag.width + tagPadX * 2);
    const maxTextW = 790 - padX * 2 - tagW - gap;
    if (this.radioText.width > maxTextW) {
      this.radioText.setScale(maxTextW / this.radioText.width);
    }

    const contentW = tagW + gap + this.radioText.displayWidth;
    const totalW = Math.min(810, Math.max(320, Math.ceil(contentW + padX * 2)));
    const leftX = -totalW / 2;

    const g = this.radioBg;
    g.clear();
    // Main semi-transparent visor bar
    g.fillStyle(0x04101a, 0.84);
    g.fillRoundedRect(leftX, -h / 2, totalW, h, 6);
    g.lineStyle(1.5, style.color, 0.78);
    g.strokeRoundedRect(leftX, -h / 2, totalW, h, 6);
    // Left vertical accent strip
    g.fillStyle(style.color, 0.95);
    g.fillRect(leftX, -h / 2 + 4, 4, h - 8);
    // Speaker tag pill
    const pillX = leftX + padX;
    const pillH = h - 12;
    g.fillStyle(style.tagBg, 0.95);
    g.fillRoundedRect(pillX, -pillH / 2, tagW, pillH, 4);
    g.lineStyle(1, style.color, 0.7);
    g.strokeRoundedRect(pillX, -pillH / 2, tagW, pillH, 4);

    this.radioTag.setPosition(pillX + tagPadX, 0);
    this.radioText.setPosition(pillX + tagW + gap, 0);

    this.radioContainer.setVisible(true).setAlpha(0).setY(this.radioBaseY + 10);
    this.tweens.add({
      targets: this.radioContainer,
      alpha: 1,
      y: this.radioBaseY,
      duration: 280,
      ease: 'Cubic.easeOut',
    });

    this.radioHideTimer = this.time.delayedCall(durationMs, () => {
      this.radioHideTimer = undefined;
      this.tweens.add({
        targets: this.radioContainer,
        alpha: 0,
        duration: 420,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          this.radioContainer.setVisible(false);
          this.radioActive = false;
          const next = this.radioQueue.shift();
          if (next) {
            this.displayRadioMessage(next.speaker, next.message, next.durationMs);
          }
        },
      });
    });
  }

  // ------------------------------------------------------------ start screen
  private showStartOverlay(): void {
    const devMode = isDevTestMode();
    const isIt = getLang() === 'it';
    const c = this.add.container(0, 0).setDepth(150);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x020810, 0.72).setOrigin(0));
    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, devMode ? 170 : 235, 'CHIEF SURVIVORS', {
            fontFamily: FONT,
            fontSize: devMode ? '52px' : '58px',
            color: '#dff8ff',
          })
          .setOrigin(0.5),
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, devMode ? 228 : 298, t().start.subtitle, {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );

    const btn = this.add.container(GAME_W / 2, devMode ? 320 : 415);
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
        .text(GAME_W / 2, devMode ? 390 : 515, isTouchDevice() ? t().start.controlsTouch : t().start.controls, {
          fontFamily: FONT,
          fontSize: '13px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5)
        .setAlpha(0.85),
    );

    // Add full-screen deploy zone BEFORE preset buttons so preset clicks take priority
    const hit = this.add.zone(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', () => this.dismissStart());
    c.add(hit);

    if (devMode) {
      c.add(
        this.add
          .text(GAME_W / 2, 445, isIt ? 'AMBIENTI DI TEST (DEV)' : 'TEST PRESETS (DEV)', {
            fontFamily: FONT,
            fontSize: '13px',
            color: GOLD_HEX,
          })
          .setOrigin(0.5),
      );
      const devPresets = TEST_PRESETS.filter((p) => p.id !== 'normal');
      const bw = 276;
      const bh = 48;
      const gapX = 18;
      const gapY = 16;
      devPresets.forEach((p, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const bx = GAME_W / 2 + (col - 1) * (bw + gapX);
        const by = 495 + row * (bh + gapY);
        const pBtn = this.add.container(bx, by);
        const pBg = this.add.graphics();
        const drawP = (hover: boolean) => {
          pBg.clear();
          pBg.fillStyle(hover ? 0x162d42 : 0x071522, 0.95);
          pBg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 7);
          pBg.lineStyle(hover ? 2 : 1.5, p.color, hover ? 1 : 0.78);
          pBg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 7);
        };
        drawP(false);
        const pHex = '#' + p.color.toString(16).padStart(6, '0');
        const pLabel = this.add
          .text(0, -5, isIt ? p.labelIt : p.labelEn, {
            fontFamily: FONT,
            fontSize: '13px',
            color: pHex,
          })
          .setOrigin(0.5);
        const pTag = this.add
          .text(0, 12, p.tag, {
            fontFamily: FONT,
            fontSize: '10px',
            color: '#9fc8dc',
          })
          .setOrigin(0.5);
        const pHit = this.add.zone(0, 0, bw, bh).setInteractive({ useHandCursor: true });
        pHit.on('pointerover', () => drawP(true));
        pHit.on('pointerout', () => drawP(false));
        pHit.on('pointerdown', () => this.dismissStart(p.id));
        pBtn.add([pBg, pLabel, pTag, pHit]);
        c.add(pBtn);
      });
    }
  }

  private dismissStart(presetId?: TestPresetId): void {
    if (!this.startPending) return;
    this.startPending = false;
    sfx.unlock();
    this.overlay?.destroy();
    this.overlay = undefined;
    sfx.playUpgradePick();
    setTouchJoystickEnabled(true);
    this.gs.beginMission(presetId);
  }

  // --------------------------------------------------------- dev test menu
  toggleTestMenu(): void {
    if (!isDevTestMode()) return;
    if (this.startPending || this.gameOverActive || this.onPick || this.paused) return;
    if (this.testMenuOpen) {
      this.closeTestMenu();
      return;
    }
    this.testMenuOpen = true;
    setTouchJoystickEnabled(false);
    music.setDucked(true);
    this.gs.scene.pause();

    const isIt = getLang() === 'it';
    const c = this.add.container(0, 0).setDepth(140);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000814, 0.78).setOrigin(0));

    const pw = 960;
    const ph = 430;
    const panel = this.add.graphics();
    panel.fillStyle(0x06131f, 0.96);
    panel.fillRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    panel.lineStyle(2, GOLD, 0.85);
    panel.strokeRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    c.add(panel);

    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, GAME_H / 2 - 175, isIt ? 'AMBIENTI DI TEST & COMANDI DEV' : 'TEST PRESETS & DEV TOOLS', {
            fontFamily: FONT,
            fontSize: '24px',
            color: GOLD_HEX,
          })
          .setOrigin(0.5),
        GOLD_HEX,
      ),
    );

    const makeBtn = (
      x: number,
      y: number,
      w: number,
      h: number,
      label: string,
      color: number,
      onClick: () => void,
      sub?: string,
    ) => {
      const b = this.add.container(x, y);
      const bg = this.add.graphics();
      const draw = (hover: boolean, col = color) => {
        bg.clear();
        bg.fillStyle(hover ? 0x16324a : 0x0a1c2b, 0.96);
        bg.fillRoundedRect(-w / 2, -h / 2, w, h, 7);
        bg.lineStyle(hover ? 2 : 1.5, col, hover ? 1 : 0.78);
        bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 7);
      };
      draw(false);
      const txt = this.add
        .text(0, sub ? -6 : 0, label, {
          fontFamily: FONT,
          fontSize: '13px',
          color: '#' + color.toString(16).padStart(6, '0'),
        })
        .setOrigin(0.5);
      b.add([bg, txt]);
      if (sub) {
        b.add(this.add.text(0, 12, sub, { fontFamily: FONT, fontSize: '10px', color: '#9fc8dc' }).setOrigin(0.5));
      }
      const z = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => draw(true));
      z.on('pointerout', () => draw(false));
      z.on('pointerdown', onClick);
      b.add(z);
      c.add(b);
      return { txt, draw };
    };

    // Row 1 & 2: 7 prefabricated levels (4 top, 3 bottom)
    c.add(
      this.add
        .text(GAME_W / 2, GAME_H / 2 - 130, isIt ? 'LIVELLI PREFABBRICATI' : 'PREFABRICATED LEVELS', {
          fontFamily: FONT,
          fontSize: '12px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );
    const topRow = TEST_PRESETS.slice(0, 4);
    const botRow = TEST_PRESETS.slice(4);
    topRow.forEach((p, i) => {
      makeBtn(
        GAME_W / 2 + (i - 1.5) * 224,
        GAME_H / 2 - 84,
        208,
        52,
        isIt ? p.labelIt : p.labelEn,
        p.color,
        () => {
          this.closeTestMenu(false);
          this.gs.startPreset(p.id);
        },
        p.tag,
      );
    });
    botRow.forEach((p, i) => {
      makeBtn(
        GAME_W / 2 + (i - 1) * 260,
        GAME_H / 2 - 18,
        240,
        52,
        isIt ? p.labelIt : p.labelEn,
        p.color,
        () => {
          this.closeTestMenu(false);
          this.gs.startPreset(p.id);
        },
        p.tag,
      );
    });

    // Row 3: Quick actions
    c.add(
      this.add
        .text(GAME_W / 2, GAME_H / 2 + 42, isIt ? 'AZIONI RAPIDE' : 'QUICK ACTIONS', {
          fontFamily: FONT,
          fontSize: '12px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );
    const actY = GAME_H / 2 + 88;
    makeBtn(GAME_W / 2 - 365, actY, 134, 44, '+30s', CYAN, () => {
      this.closeTestMenu();
      this.gs.devSkipTime(30);
    });
    makeBtn(GAME_W / 2 - 220, actY, 134, 44, 'LEVEL UP', 0x7fffff, () => {
      this.gs.devTriggerLevelUp();
      this.closeTestMenu();
    });
    makeBtn(GAME_W / 2 - 75, actY, 134, 44, 'HUNTER', 0x42e858, () => {
      this.gs.devSpawnEnemy('hunter', 1);
      this.closeTestMenu();
    });
    makeBtn(GAME_W / 2 + 70, actY, 134, 44, '3× CARRIER', 0xc8f05a, () => {
      this.gs.devSpawnEnemy('floodCarrier', 3);
      this.closeTestMenu();
    });
    makeBtn(GAME_W / 2 + 215, actY, 134, 44, isIt ? 'CASSA EVO' : 'EVO CHEST', GOLD, () => {
      this.gs.devSpawnChest();
      this.closeTestMenu();
    });
    let godBtn!: { txt: Phaser.GameObjects.Text; draw: (hover: boolean, col?: number) => void };
    const godLabel = () => (this.gs.godMode ? 'GOD: ON' : 'GOD: OFF');
    const godColor = () => (this.gs.godMode ? 0x5dff7a : 0xff7a6b);
    godBtn = makeBtn(GAME_W / 2 + 360, actY, 134, 44, godLabel(), godColor(), () => {
      this.gs.devToggleGodMode();
      godBtn.txt.setText(godLabel()).setColor('#' + godColor().toString(16).padStart(6, '0'));
      godBtn.draw(false, godColor());
    });

    makeBtn(GAME_W / 2, GAME_H / 2 + 165, 220, 42, isIt ? 'CHIUDI  [T / ESC]' : 'CLOSE  [T / ESC]', CYAN, () => {
      this.closeTestMenu();
    });
  }

  private closeTestMenu(resume = true): void {
    this.testMenuOpen = false;
    this.overlay?.destroy();
    this.overlay = undefined;
    if (resume) {
      setTouchJoystickEnabled(true);
      music.setDucked(false);
      this.gs.scene.resume();
    }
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
    this.escapeArrowContainer.setVisible(false);
    this.escapeBarContainer.setVisible(false);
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
        .text(GAME_W / 2, 270, stats.subtitle ?? t().gameOver.subtitle, {
          fontFamily: FONT,
          fontSize: '18px',
          color: '#ffb0a8',
        })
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

  /** Schermata di vittoria finale mostrata dopo 2s continuativi nel Punto d'Estrazione. */
  showVictory(stats: GameOverStats): void {
    setTouchJoystickEnabled(false);
    this.gameOverReadyAt = this.time.now + 400;
    this.gameOverActive = true;
    this.warnText.setVisible(false);
    this.escapeArrowContainer.setVisible(false);
    this.escapeBarContainer.setVisible(false);
    const c = this.add.container(0, 0).setDepth(200);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x02120a, 0.84).setOrigin(0));
    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, 210, t().victory.title, { fontFamily: FONT, fontSize: '54px', color: '#5dff7a' })
          .setOrigin(0.5),
        '#28ff6a',
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 272, t().victory.subtitle, { fontFamily: FONT, fontSize: '18px', color: '#baffc9' })
        .setOrigin(0.5),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 360, t().victory.stats(fmtTime(stats.time), stats.level, stats.kills), {
          fontFamily: FONT,
          fontSize: '20px',
          color: '#e8fff0',
          lineSpacing: 10,
        })
        .setOrigin(0.5),
    );

    const btn = this.add.container(GAME_W / 2, 500);
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(hover ? 0x104622 : 0x092914, 1);
      bg.fillRoundedRect(-140, -30, 280, 60, 8);
      bg.lineStyle(2, 0x5dff7a, hover ? 1 : 0.78);
      bg.strokeRoundedRect(-140, -30, 280, 60, 8);
    };
    draw(false);
    const txt = this.add
      .text(0, 0, t().victory.replay, { fontFamily: FONT, fontSize: '22px', color: '#e8fff0' })
      .setOrigin(0.5);
    const hit = this.add.zone(0, 0, 280, 60).setInteractive({ useHandCursor: true });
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
    this.gs.scene.restart({ presetId: this.gs.activePresetId, godMode: this.gs.godMode });
  }

  // ------------------------------------------------------------ pause menu
  private buildPauseButton(mobile: boolean): void {
    const bw = mobile ? 98 : 88;
    const bh = mobile ? 36 : 30;
    const c = this.add.container(344 + bw / 2, 47).setDepth(32).setVisible(false);
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(hover ? 0x123a52 : 0x061624, 0.88);
      bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 6);
      bg.lineStyle(1.5, CYAN, hover ? 1 : 0.72);
      bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 6);
    };
    draw(false);
    const lbl = this.add
      .text(0, 0, t().hud.pauseBtn, {
        fontFamily: FONT,
        fontSize: mobile ? '13px' : '12px',
        fontStyle: 'bold',
        color: '#dff8ff',
      })
      .setOrigin(0.5);
    const hit = this.add.zone(0, 0, bw + 12, bh + 12).setInteractive({ useHandCursor: true });
    hit.on('pointerover', () => draw(true));
    hit.on('pointerout', () => draw(false));
    hit.on('pointerdown', () => this.togglePause());
    c.add([bg, lbl, hit]);
    this.pauseBtn = c;
  }

  togglePause(): void {
    if (this.startPending || this.gameOverActive || this.onPick || this.testMenuOpen || this.gs.isGameOver) return;
    if (this.paused) {
      this.resumeFromPause();
      return;
    }
    this.paused = true;
    setTouchJoystickEnabled(false);
    sfx.stopShieldRecharge();
    music.setDucked(true);
    this.gs.scene.pause();

    const c = this.add.container(0, 0).setDepth(135);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000814, 0.78).setOrigin(0));

    const pw = 420;
    const ph = 382;
    const panel = this.add.graphics();
    panel.fillStyle(0x06131f, 0.96);
    panel.fillRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    panel.lineStyle(2, CYAN, 0.85);
    panel.strokeRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    c.add(panel);

    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, GAME_H / 2 - 146, t().pause.title, {
            fontFamily: FONT,
            fontSize: '34px',
            color: '#dff8ff',
          })
          .setOrigin(0.5),
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, GAME_H / 2 - 104, t().hud.levelKills(this.gs.level, this.gs.kills), {
          fontFamily: FONT,
          fontSize: '13px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );

    const makePauseBtn = (y: number, label: string, color: number, onClick: () => void) => {
      const bw = 290;
      const bh = 48;
      const b = this.add.container(GAME_W / 2, y);
      const bg = this.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x123a52 : 0x0a2232, 0.96);
        bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);
        bg.lineStyle(hover ? 2 : 1.5, color, hover ? 1 : 0.78);
        bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);
      };
      draw(false);
      const txt = this.add
        .text(0, 0, label, {
          fontFamily: FONT,
          fontSize: '17px',
          color: '#' + color.toString(16).padStart(6, '0'),
        })
        .setOrigin(0.5);
      const z = this.add.zone(0, 0, bw, bh).setInteractive({ useHandCursor: true });
      z.on('pointerover', () => draw(true));
      z.on('pointerout', () => draw(false));
      z.on('pointerdown', onClick);
      b.add([bg, txt, z]);
      c.add(b);
      return txt;
    };

    makePauseBtn(
      GAME_H / 2 - 44,
      isTouchDevice() ? t().pause.resumeTouch : t().pause.resume,
      CYAN,
      () => this.resumeFromPause(),
    );
    const muted = sfx.isMuted();
    this.pauseAudioBtnText = makePauseBtn(
      GAME_H / 2 + 18,
      muted ? t().pause.audioMuted : t().pause.audioOn,
      muted ? 0xff7a6b : 0x8fd6f0,
      () => this.toggleAudio(),
    );
    const musicMuted = music.isMuted();
    this.pauseMusicBtnText = makePauseBtn(
      GAME_H / 2 + 80,
      musicMuted ? t().pause.musicOff : t().pause.musicOn,
      musicMuted ? 0xff7a6b : 0x8fd6f0,
      () => this.toggleMusic(),
    );
    this.pauseMusicBtnText.setAlpha(muted ? 0.55 : 1);
    makePauseBtn(GAME_H / 2 + 142, t().pause.restart, 0xffd35a, () => this.restartFromPause());
  }

  private resumeFromPause(): void {
    if (!this.paused) return;
    this.paused = false;
    this.pauseAudioBtnText = undefined;
    this.pauseMusicBtnText = undefined;
    this.overlay?.destroy();
    this.overlay = undefined;
    setTouchJoystickEnabled(true);
    music.setDucked(false);
    this.gs.scene.resume();
  }

  private restartFromPause(): void {
    this.paused = false;
    this.pauseAudioBtnText = undefined;
    this.pauseMusicBtnText = undefined;
    this.overlay?.destroy();
    this.overlay = undefined;
    this.gs.scene.restart({ presetId: this.gs.activePresetId, godMode: this.gs.godMode });
  }

  private toggleAudio(): void {
    sfx.toggleMute();
    this.refreshAudioLabel();
  }

  private toggleMusic(): void {
    music.toggleMute();
    this.refreshAudioLabel();
  }

  private refreshAudioLabel(): void {
    const muted = sfx.isMuted();
    const musicMuted = music.isMuted();
    if (this.audioText) {
      this.audioText.setText(muted ? t().hud.audioMuted : t().hud.audioOn);
      this.audioText.setColor(muted ? '#ff7a6b' : '#8fd6f0');
    }
    if (this.musicText) {
      this.musicText.setText(musicMuted ? t().hud.musicOff : t().hud.musicOn);
      this.musicText.setColor(musicMuted ? '#ff7a6b' : '#8fd6f0');
      this.musicText.setAlpha(muted ? 0.55 : 1);
    }
    if (this.pauseAudioBtnText) {
      this.pauseAudioBtnText.setText(muted ? t().pause.audioMuted : t().pause.audioOn);
      this.pauseAudioBtnText.setColor(muted ? '#ff7a6b' : '#8fd6f0');
    }
    if (this.pauseMusicBtnText) {
      this.pauseMusicBtnText.setText(musicMuted ? t().pause.musicOff : t().pause.musicOn);
      this.pauseMusicBtnText.setColor(musicMuted ? '#ff7a6b' : '#8fd6f0');
      this.pauseMusicBtnText.setAlpha(muted ? 0.55 : 1);
    }
  }

  private handleKey(ev: KeyboardEvent): void {
    if (ev.repeat) return;
    if (ev.key === 'm' || ev.key === 'M') {
      this.toggleAudio();
      return;
    }
    if (ev.key === 'n' || ev.key === 'N') {
      this.toggleMusic();
      return;
    }
    if (this.paused) {
      if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') {
        this.resumeFromPause();
      }
      return;
    }
    if (isDevTestMode() && !this.startPending && !this.gameOverActive && !this.onPick) {
      if (ev.key === 't' || ev.key === 'T' || (this.testMenuOpen && ev.key === 'Escape')) {
        this.toggleTestMenu();
        return;
      }
    }
    if (this.testMenuOpen) return;
    if (!this.startPending && !this.gameOverActive && !this.onPick) {
      if (ev.key === 'Escape' || ev.key === 'p' || ev.key === 'P') {
        this.togglePause();
        return;
      }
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
