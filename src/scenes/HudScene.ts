import Phaser from 'phaser';
import type { GameScene, InventorySlotData } from './GameScene';
import { GAME_W, GAME_H } from './GameScene';
import {
  ARCHETYPE_COLORS,
  ARCHETYPE_ORDER,
  ICON_TEXTURE_KEYS,
  getItemName,
  getWeaponDisplayName,
  type PassiveId,
  type UpgradeChoice,
  type UpgradeIcon,
  type WeaponId,
} from '../upgrades';
import { BALANCE, type RadioSpeaker } from '../balance';
import {
  GRIMOIRE_ARCHETYPES,
  GRIMOIRE_EVOLUTIONS,
  GRIMOIRE_ICON_KEYS,
  getArchetypeMeta,
  getGrimoireEvoDesc,
  getGrimoireEvoName,
  getGrimoireItemName,
} from '../grimoire';
import { CAMPAIGNS, type CampaignId } from '../campaigns/index';
import { CHARACTERS, getCharacter, type CharacterId } from '../characters';
import {
  exportSaveCode,
  getSave,
  importSaveCode,
  isCharacterUnlocked,
  saveCurrentProgress,
  setCharacterUnlockedForDev,
  type SaveData,
} from '../saveManager';
import { findNextFocusIndex, type NavDir } from '../uiNav';
import { getLang, t } from '../i18n';
import { sfx } from '../sfx';
import { music } from '../music';
import {
  isDomModalOpen,
  isTouchDevice,
  pollGamepadActions,
  setDomModalOpen,
  setTouchJoystickEnabled,
  type GamepadAction,
} from '../input';
import { isNativeDesktop, onAndroidBackButton, quitApp } from '../platform';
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
  creditsEarned?: number;
  newlyUnlockedCharacters?: CharacterId[];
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
  private camoText!: Phaser.GameObjects.Text;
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
  private archetypeStripContainer!: Phaser.GameObjects.Container;
  private lastInvVersion = -1;
  private overlay?: Phaser.GameObjects.Container;
  private levelUpChoices: UpgradeChoice[] = [];
  private onPick?: (choice: UpgradeChoice) => void;
  private onAutoMedkit?: () => void;
  private onSkip?: () => void;
  private gameOverActive = false;
  private startPending = false;
  private startScreenMode: 'none' | 'hub' | 'roster' | 'save' | 'index' = 'none';
  private saveModalReturnTo: 'hub' | 'pause' = 'hub';
  private saveModalOpen = false;
  private focusItems: {
    x: number;
    y: number;
    w: number;
    h: number;
    setFocus: (focused: boolean) => void;
    activate: () => void;
    onFocus?: () => void;
  }[] = [];
  private focusIndex = 0;
  private focusRing?: Phaser.GameObjects.Graphics;
  private unsubAndroidBack?: () => void;
  private domSaveKeyHandler?: (ev: KeyboardEvent) => void;
  private indexModalReturnTo: 'hub' | 'pause' | 'levelUp' = 'pause';
  private indexModalOpen = false;
  private indexTab: 'evolutions' | 'archetypes' = 'evolutions';
  private indexSelectedId: string | null = null;
  private selectedCampaignId: CampaignId = 'halo1';
  private selectedCharacterId: CharacterId = 'chief';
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
    this.onSkip = undefined;
    this.gameOverActive = false;
    this.testMenuOpen = false;
    this.paused = false;
    this.indexModalOpen = false;
    this.indexModalReturnTo = 'pause';
    this.pauseAudioBtnText = undefined;
    this.pauseMusicBtnText = undefined;
    this.startScreenMode = 'none';
    this.selectedCampaignId = this.gs.activeCampaignId;
    this.selectedCharacterId = isCharacterUnlocked(this.gs.activeCharacterId) ? this.gs.activeCharacterId : 'chief';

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
        .text(GAME_W / 2, 26, fmtTime(this.gs.campaign.durationMs), {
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
      .text(30, 84, t().hud.shieldRecharging, {
        fontFamily: FONT,
        fontSize: mobile ? '13px' : '11px',
        color: this.gs.character.visorHex,
      })
      .setVisible(false);
    this.camoText = this.add
      .text(170, 84, '', {
        fontFamily: FONT,
        fontSize: mobile ? '13px' : '11px',
        fontStyle: 'bold',
        color: '#d9b3ff',
      })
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
    this.unsubAndroidBack = onAndroidBackButton(() => this.handleBackAction());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.keyboard?.off('keydown', onKey);
      this.unsubAndroidBack?.();
      this.unsubAndroidBack = undefined;
      this.closeDomSaveJsonModal();
      this.clearFocusItems();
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
    const visorColor = this.gs?.character?.visorColor ?? CYAN;
    const g = this.add.graphics();
    g.lineStyle(2, visorColor, 0.45);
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
    g.lineStyle(1, visorColor, 0.35);
    g.lineBetween(GAME_W / 2 - 140, 90, GAME_W / 2 - 40, 90);
    g.lineBetween(GAME_W / 2 + 40, 90, GAME_W / 2 + 140, 90);
    // center reticle hint
    g.lineStyle(1, visorColor, 0.12);
    g.strokeCircle(GAME_W / 2, GAME_H / 2, 46);
  }

  update(): void {
    const gpActions = pollGamepadActions(this.time.now);
    for (const action of gpActions) {
      this.handleGamepadAction(action);
    }

    const gs = this.gs;
    if (!gs || !gs.player) return;
    const g = this.gfx;
    g.clear();

    const visorCol = gs.character?.visorColor ?? CYAN;
    // --- Shield bar (above) ---
    const x = 30;
    const w = 300;
    const sr = Phaser.Math.Clamp(gs.shield / gs.maxShield, 0, 1);
    const depleted = gs.shield <= 0;
    const blink = Math.floor(this.time.now / 250) % 2 === 0;
    g.fillStyle(0x06121a, 0.8);
    g.fillRect(x, 40, w, 14);
    g.fillStyle(visorCol, 1);
    g.fillRect(x + 2, 42, (w - 4) * sr, 10);
    g.fillStyle(0xffffff, 0.35);
    g.fillRect(x + 2, 42, (w - 4) * sr, 2);
    g.lineStyle(1, 0x06121a, 0.9);
    for (let i = 1; i < 10; i++) g.lineBetween(x + (w * i) / 10, 41, x + (w * i) / 10, 53);
    g.lineStyle(1, depleted && blink ? 0xff5a4a : visorCol, depleted ? 0.9 : 0.6);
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
    const recharging = gs.isShieldRecharging();
    this.rechargeText.setVisible(recharging).setY(84).setColor(gs.character.visorHex);
    if (gs.character.activeCamo && !gs.isGameOver) {
      this.camoText.setVisible(true).setX(recharging ? 180 : 30);
      if (gs.camoRemainingMs > 0) {
        this.camoText.setText(t().hud.camoActive((gs.camoRemainingMs / 1000).toFixed(1))).setColor('#e2b8ff');
      } else if (gs.camoCooldownMs > 0) {
        this.camoText.setText(t().hud.camoCooldown(Math.ceil(gs.camoCooldownMs / 1000))).setColor('#9f8ab8');
      } else {
        this.camoText.setText(t().hud.camoReady).setColor('#b98aff');
      }
    } else {
      this.camoText.setVisible(false);
    }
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
      const remaining = Math.max(0, gs.campaign.durationMs - gs.elapsed);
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

    // Compact Archetype Set strip directly below the 6x2 inventory panel
    this.archetypeStripContainer = this.add.container(0, INV_PANEL_H + 6);
    c.add(this.archetypeStripContainer);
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

    this.refreshArchetypeStrip(gs);
  }

  private refreshArchetypeStrip(gs: GameScene): void {
    const sc = this.archetypeStripContainer;
    if (!sc) return;
    sc.removeAll(true);
    const active = ARCHETYPE_ORDER.map((id) => gs.synergyStatus[id]).filter((e) => e.count > 0);
    if (active.length === 0) return;

    const pillW = 57;
    const pillH = 20;
    const gap = 4;
    active.forEach((entry, idx) => {
      const col = ARCHETYPE_COLORS[entry.id];
      const meta = t().archetypes[entry.id];
      const px = idx * (pillW + gap);
      const isTier2 = entry.tier >= 2;
      const isTier1 = entry.tier === 1;

      const bg = this.add.graphics();
      bg.fillStyle(isTier2 ? col.color : isTier1 ? 0x102838 : 0x051018, isTier2 ? 0.34 : 0.85);
      bg.fillRoundedRect(px, 0, pillW, pillH, 4);
      bg.lineStyle(isTier2 ? 1.8 : isTier1 ? 1.4 : 1, isTier1 || isTier2 ? col.color : 0x4c6272, isTier2 ? 1 : 0.8);
      bg.strokeRoundedRect(px, 0, pillW, pillH, 4);

      const label = `${meta.short} ${entry.count}/3${isTier2 ? '★' : ''}`;
      const txt = this.add
        .text(px + pillW / 2, pillH / 2, label, {
          fontFamily: FONT,
          fontSize: '10px',
          fontStyle: 'bold',
          color: isTier1 || isTier2 ? col.hex : '#9eb2c2',
        })
        .setOrigin(0.5);
      sc.add([bg, txt]);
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

  // ------------------------------------------------------------ start screen (Hub Collection)
  private showStartOverlay(): void {
    this.overlay?.destroy();
    this.closeDomSaveJsonModal();
    this.saveModalOpen = false;
    this.clearFocusItems();
    this.startScreenMode = 'hub';
    const devMode = isDevTestMode();
    const isIt = getLang() === 'it';
    const save = getSave();
    if (!isCharacterUnlocked(this.selectedCharacterId)) {
      this.selectedCharacterId = 'chief';
    }
    const unlockedCount = save.unlockedCharacters.filter((id) => CHARACTERS.some((ch) => ch.id === id)).length;
    const selChar = getCharacter(this.selectedCharacterId);

    const c = this.add.container(0, 0).setDepth(150);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x020810, 0.78).setOrigin(0));

    // Title & Collection records
    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, devMode ? 62 : 90, 'CHIEF SURVIVORS', {
            fontFamily: FONT,
            fontSize: devMode ? '48px' : '54px',
            color: '#dff8ff',
          })
          .setOrigin(0.5),
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, devMode ? 104 : 138, t().collection.subtitle, {
          fontFamily: FONT,
          fontSize: '15px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );
    c.add(
      this.add
        .text(
          GAME_W / 2,
          devMode ? 130 : 168,
          t().collection.recordsLine(save.credits, save.bestKills, fmtTime(save.bestSurvivalMs)),
          {
            fontFamily: FONT,
            fontSize: '13px',
            color: GOLD_HEX,
          },
        )
        .setOrigin(0.5),
    );

    // Campaign cards (Halo 1 playable, Halo 2 & 3 coming soon)
    const campY = devMode ? 205 : 265;
    c.add(
      this.add
        .text(GAME_W / 2, campY - 50, t().collection.campaignsLabel, {
          fontFamily: FONT,
          fontSize: '12px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );
    const cw = 250;
    const ch = 72;
    const cGap = 20;
    CAMPAIGNS.forEach((camp, idx) => {
      const cx = GAME_W / 2 + (idx - 1) * (cw + cGap);
      const playable = camp.status === 'playable';
      const selected = playable && this.selectedCampaignId === camp.id;
      const card = this.add.container(cx, campY);
      const bg = this.add.graphics();
      const drawCard = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(playable ? (selected || hover ? 0x0d283d : 0x071826) : 0x050b12, playable ? 0.95 : 0.72);
        bg.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 8);
        bg.lineStyle(selected ? 2.5 : 1.5, playable ? camp.accentColor : 0x3a4a58, playable ? (selected || hover ? 1 : 0.7) : 0.45);
        bg.strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 8);
      };
      drawCard(false);
      const cText = t().collection.campaigns[camp.id];
      const title = this.add
        .text(0, -14, cText.name, {
          fontFamily: FONT,
          fontSize: '19px',
          fontStyle: 'bold',
          color: playable ? camp.accentHex : '#5a6e80',
        })
        .setOrigin(0.5);
      const sub = this.add
        .text(0, 8, cText.subtitle, {
          fontFamily: FONT,
          fontSize: '11px',
          color: playable ? '#cfefff' : '#4a5a68',
        })
        .setOrigin(0.5);
      card.add([bg, title, sub]);
      if (!playable) {
        card.add(
          this.add
            .text(0, 25, t().collection.comingSoon, {
              fontFamily: FONT,
              fontSize: '10px',
              fontStyle: 'bold',
              color: '#8899aa',
            })
            .setOrigin(0.5),
        );
      } else {
        const hit = this.add.zone(0, 0, cw, ch).setInteractive({ useHandCursor: true });
        const campFocusIdx = this.registerFocusItem(cx, campY, cw, ch, drawCard, () => {
          this.selectedCampaignId = camp.id;
          this.showStartOverlay();
        });
        this.bindHoverFocus(hit, campFocusIdx);
        hit.on('pointerout', () => {
          if (this.focusIndex !== campFocusIdx) drawCard(false);
        });
        hit.on('pointerdown', () => {
          this.selectedCampaignId = camp.id;
          this.showStartOverlay();
        });
        card.add(hit);
      }
      c.add(card);
    });

    // Equipped character summary strip + buttons to open Roster / Index / Save Data
    const rowY = devMode ? 294 : 368;
    const stripW = 290;
    const stripH = 56;
    const stripX = GAME_W / 2 - 285;
    const strip = this.add.container(stripX, rowY);
    const sBg = this.add.graphics();
    sBg.fillStyle(0x061522, 0.92);
    sBg.fillRoundedRect(-stripW / 2, -stripH / 2, stripW, stripH, 8);
    sBg.lineStyle(1.5, selChar.visorColor, 0.8);
    sBg.strokeRoundedRect(-stripW / 2, -stripH / 2, stripW, stripH, 8);
    const sKey = this.textures.exists(selChar.spriteKey) ? selChar.spriteKey : 'player';
    const sImg = this.textures.get(sKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const preview = this.add.image(-stripW / 2 + 32, 0, sKey).setScale(44 / sImg.height);
    const cInfo = t().characters[selChar.id];
    const eqLabel = this.add
      .text(-stripW / 2 + 62, -15, t().collection.equippedLabel, {
        fontFamily: FONT,
        fontSize: '10px',
        color: '#8fd6f0',
      })
      .setOrigin(0, 0.5);
    const eqName = this.add
      .text(-stripW / 2 + 62, 2, cInfo.name, {
        fontFamily: FONT,
        fontSize: '15px',
        fontStyle: 'bold',
        color: selChar.visorHex,
      })
      .setOrigin(0, 0.5);
    const eqWeapon = this.add
      .text(-stripW / 2 + 62, 17, getItemName(selChar.startingWeapon), {
        fontFamily: FONT,
        fontSize: '10px',
        color: '#cfefff',
      })
      .setOrigin(0, 0.5);
    strip.add([sBg, preview, eqLabel, eqName, eqWeapon]);
    c.add(strip);

    const makeHubBtn = (x: number, y: number, w: number, h: number, label: string, color: number, onClick: () => void) => {
      const b = this.add.container(x, y);
      const bg = this.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x123a52 : 0x0a2232, 0.95);
        bg.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
        bg.lineStyle(hover ? 2.5 : 1.8, color, hover ? 1 : 0.8);
        bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
      };
      draw(false);
      const txt = this.add
        .text(0, 0, label, {
          fontFamily: FONT,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#' + color.toString(16).padStart(6, '0'),
        })
        .setOrigin(0.5);
      const z = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
      const idx = this.registerFocusItem(x, y, w, h, draw, onClick);
      this.bindHoverFocus(z, idx);
      z.on('pointerout', () => {
        if (this.focusIndex !== idx) draw(false);
      });
      z.on('pointerdown', onClick);
      b.add([bg, txt, z]);
      c.add(b);
      return txt;
    };

    // Primary deploy button (default gamepad focus)
    const deployY = devMode ? 372 : 464;
    const btn = this.add.container(GAME_W / 2, deployY);
    const dbg = this.add.graphics();
    const drawDeploy = (hover: boolean) => {
      dbg.clear();
      dbg.fillStyle(hover ? 0x154a66 : 0x0c2d42, 0.96);
      dbg.fillRoundedRect(-210, -29, 420, 58, 8);
      dbg.lineStyle(hover ? 3.5 : 2.5, selChar.visorColor, hover ? 1 : 0.85);
      dbg.strokeRoundedRect(-210, -29, 420, 58, 8);
    };
    drawDeploy(false);
    const prompt = this.glow(
      this.add
        .text(0, 0, t().collection.deployBtn, {
          fontFamily: FONT,
          fontSize: '21px',
          fontStyle: 'bold',
          color: '#dff8ff',
        })
        .setOrigin(0.5),
      selChar.visorHex,
    );
    const dHit = this.add.zone(0, 0, 420, 58).setInteractive({ useHandCursor: true });
    const deployIdx = this.registerFocusItem(GAME_W / 2, deployY, 420, 58, drawDeploy, () => this.dismissStart());
    this.bindHoverFocus(dHit, deployIdx);
    dHit.on('pointerout', () => {
      if (this.focusIndex !== deployIdx) drawDeploy(false);
    });
    dHit.on('pointerdown', () => this.dismissStart());
    btn.add([dbg, prompt, dHit]);
    this.tweens.add({ targets: prompt, alpha: 0.65, duration: 750, yoyo: true, repeat: -1 });
    c.add(btn);

    makeHubBtn(
      GAME_W / 2 - 18,
      rowY,
      216,
      56,
      t().collection.charactersBtn(unlockedCount, CHARACTERS.length),
      GOLD,
      () => this.showCharacterSelectOverlay(),
    );
    makeHubBtn(GAME_W / 2 + 180, rowY, 152, 56, t().collection.indexBtn, 0x38f2b8, () => this.showIndexModal('hub'));
    makeHubBtn(GAME_W / 2 + 350, rowY, 160, 56, t().collection.saveBtn, CYAN, () => this.showSaveModal('hub'));

    if (isNativeDesktop()) {
      makeHubBtn(GAME_W - 120, 44, 180, 38, t().collection.quitBtn, 0xff7a6b, () => quitApp());
    }

    c.add(
      this.add
        .text(
          GAME_W / 2,
          devMode ? 422 : 530,
          isTouchDevice() ? t().start.controlsTouch : t().start.controls,
          {
            fontFamily: FONT,
            fontSize: '12px',
            color: '#8fd6f0',
          },
        )
        .setOrigin(0.5)
        .setAlpha(0.82),
    );

    if (devMode) {
      c.add(
        this.add
          .text(GAME_W / 2, 458, isIt ? 'AMBIENTI DI TEST (DEV)' : 'TEST PRESETS (DEV)', {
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
      const gapY = 14;
      devPresets.forEach((p, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const bx = GAME_W / 2 + (col - 1) * (bw + gapX);
        const by = 502 + row * (bh + gapY);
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
        const presetFocusIdx = this.registerFocusItem(bx, by, bw, bh, drawP, () => this.dismissStart(p.id));
        this.bindHoverFocus(pHit, presetFocusIdx);
        pHit.on('pointerout', () => {
          if (this.focusIndex !== presetFocusIdx) drawP(false);
        });
        pHit.on('pointerdown', () => this.dismissStart(p.id));
        pBtn.add([pBg, pLabel, pTag, pHit]);
        c.add(pBtn);
      });
    }
    this.attachFocusRing(c, deployIdx);
  }

  // ------------------------------------------------ dedicated character roster page
  private showCharacterSelectOverlay(): void {
    this.overlay?.destroy();
    this.clearFocusItems();
    this.startScreenMode = 'roster';
    const save = getSave();
    const unlockedCount = save.unlockedCharacters.filter((id) => CHARACTERS.some((ch) => ch.id === id)).length;

    const c = this.add.container(0, 0).setDepth(155);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x020810, 0.88).setOrigin(0));

    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, 66, t().roster.title, {
            fontFamily: FONT,
            fontSize: '38px',
            color: '#dff8ff',
          })
          .setOrigin(0.5),
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 108, `${t().roster.subtitle}   ·   ${t().roster.unlockedCount(unlockedCount, CHARACTERS.length)}`, {
          fontFamily: FONT,
          fontSize: '14px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );

    const feedbackText = this.add
      .text(GAME_W / 2, 588, '', {
        fontFamily: FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffb627',
      })
      .setOrigin(0.5);
    c.add(feedbackText);

    const cardW = 410;
    const cardH = 400;
    const cardGap = 48;
    const cardY = 342;
    let initialFocusIdx = 0;

    CHARACTERS.forEach((ch, idx) => {
      const unlocked = isCharacterUnlocked(ch.id);
      const selected = unlocked && this.selectedCharacterId === ch.id;
      const cx = GAME_W / 2 + (idx - (CHARACTERS.length - 1) / 2) * (cardW + cardGap);
      const card = this.add.container(cx, cardY);
      const bg = this.add.graphics();
      const borderCol = unlocked ? (selected ? ch.visorColor : 0x4c738a) : 0x2c3642;

      const drawCard = (hover: boolean) => {
        bg.clear();
        if (selected && unlocked) {
          bg.lineStyle(6, ch.visorColor, 0.25);
          bg.strokeRoundedRect(-cardW / 2 - 4, -cardH / 2 - 4, cardW + 8, cardH + 8, 14);
        }
        bg.fillStyle(unlocked ? (selected || hover ? 0x0b2236 : 0x071522) : 0x04070c, unlocked ? 0.96 : 0.9);
        bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 12);
        bg.lineStyle(selected ? 3 : 2, unlocked ? (hover ? ch.visorColor : borderCol) : 0x384452, unlocked ? 1 : 0.65);
        bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 12);
        // top highlight bar
        bg.fillStyle(unlocked ? ch.visorColor : 0x384452, unlocked ? (selected ? 0.45 : 0.22) : 0.14);
        bg.fillRect(-cardW / 2 + 2, -cardH / 2 + 2, cardW - 4, 6);
      };
      drawCard(false);

      // status badge
      const badgeLabel = unlocked
        ? selected
          ? t().roster.selectedBadge
          : t().roster.availableBadge
        : t().roster.lockedBadge;
      const badgeCol = unlocked ? (selected ? GOLD_HEX : '#8fd6f0') : '#ff7b6b';
      const badge = this.add
        .text(0, -cardH / 2 + 28, badgeLabel, {
          fontFamily: FONT,
          fontSize: '12px',
          fontStyle: 'bold',
          color: badgeCol,
        })
        .setOrigin(0.5);

      // sprite frame & portrait
      const frame = this.add.graphics();
      frame.fillStyle(unlocked ? ch.visorColor : 0x101822, unlocked ? 0.1 : 0.4);
      frame.fillCircle(0, -76, 66);
      frame.lineStyle(2, unlocked ? ch.visorColor : 0x33404e, unlocked ? 0.72 : 0.45);
      frame.strokeCircle(0, -76, 66);

      const sKey = this.textures.exists(ch.spriteKey) ? ch.spriteKey : 'player';
      const srcImg = this.textures.get(sKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const portrait = this.add.image(0, -76, sKey).setScale(106 / srcImg.height);
      if (!unlocked) {
        portrait.setTint(0x111720).setAlpha(0.58);
      }

      const info = t().characters[ch.id];
      const name = this.add
        .text(0, 14, info.name, {
          fontFamily: FONT,
          fontSize: '24px',
          fontStyle: 'bold',
          color: unlocked ? ch.visorHex : '#6d7885',
        })
        .setOrigin(0.5);
      const subTitle = this.add
        .text(0, 39, info.title, {
          fontFamily: FONT,
          fontSize: '12px',
          color: unlocked ? '#9fd8ee' : '#4f5a66',
        })
        .setOrigin(0.5);

      const weaponLine = this.add
        .text(0, 68, `${t().roster.startingWeapon}: ${getItemName(ch.startingWeapon)}`, {
          fontFamily: FONT,
          fontSize: '12px',
          color: unlocked ? '#ffd35a' : '#5e6873',
        })
        .setOrigin(0.5);

      const speedPct = Math.round(ch.baseStats.speedMul * 100);
      const statsLine = this.add
        .text(0, 90, `HP ${ch.baseStats.maxHp}   ·   SHD ${ch.baseStats.maxShield}   ·   VEL ${speedPct}%`, {
          fontFamily: FONT,
          fontSize: '11px',
          color: unlocked ? '#cfefff' : '#4d5863',
        })
        .setOrigin(0.5);

      const perk = this.add
        .text(0, 122, `${t().roster.perkLabel}: ${info.perk}`, {
          fontFamily: FONT,
          fontSize: '11px',
          color: unlocked ? '#b8dceb' : '#48525d',
          align: 'center',
          wordWrap: { width: cardW - 44 },
          lineSpacing: 3,
        })
        .setOrigin(0.5);

      card.add([bg, badge, frame, portrait, name, subTitle, weaponLine, statsLine, perk]);

      if (!unlocked) {
        // Darkened lock overlay box with explicit unlock requirement
        const reqBox = this.add.graphics();
        reqBox.fillStyle(0x160a0e, 0.9);
        reqBox.fillRoundedRect(-cardW / 2 + 22, 144, cardW - 44, 42, 6);
        reqBox.lineStyle(1.5, 0xff5a4a, 0.8);
        reqBox.strokeRoundedRect(-cardW / 2 + 22, 144, cardW - 44, 42, 6);
        const reqText = this.add
          .text(0, 165, `${t().roster.requirementPrefix}: ${t().roster.unlockReqHalo1}`, {
            fontFamily: FONT,
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#ff9d94',
            align: 'center',
            wordWrap: { width: cardW - 60 },
          })
          .setOrigin(0.5);
        card.add([reqBox, reqText]);

        const triggerLockedFeedback = () => {
          feedbackText.setText(t().roster.lockedToast);
          this.tweens.killTweensOf(reqText);
          reqText.setScale(1.08);
          this.tweens.add({ targets: reqText, scale: 1, duration: 220, ease: 'Back.easeOut' });
        };
        const lockHit = this.add.zone(0, 0, cardW, cardH).setInteractive({ useHandCursor: true });
        const lockFocusIdx = this.registerFocusItem(
          cx,
          cardY,
          cardW,
          cardH,
          (focused) => {
            drawCard(focused);
            card.setScale(focused ? 1.01 : 1);
          },
          triggerLockedFeedback,
        );
        this.bindHoverFocus(lockHit, lockFocusIdx);
        lockHit.on('pointerout', () => {
          if (this.focusIndex !== lockFocusIdx) {
            drawCard(false);
            card.setScale(1);
          }
        });
        lockHit.on('pointerdown', triggerLockedFeedback);
        card.add(lockHit);
      } else {
        const hit = this.add.zone(0, 0, cardW, cardH).setInteractive({ useHandCursor: true });
        const charFocusIdx = this.registerFocusItem(
          cx,
          cardY,
          cardW,
          cardH,
          (focused) => {
            drawCard(focused);
            card.setScale(focused ? 1.02 : 1);
          },
          () => {
            this.selectedCharacterId = ch.id;
            sfx.playUpgradePick();
            this.showCharacterSelectOverlay();
          },
        );
        if (selected) initialFocusIdx = charFocusIdx;
        this.bindHoverFocus(hit, charFocusIdx);
        hit.on('pointerout', () => {
          if (this.focusIndex !== charFocusIdx) {
            drawCard(false);
            card.setScale(1);
          }
        });
        hit.on('pointerdown', () => {
          this.selectedCharacterId = ch.id;
          sfx.playUpgradePick();
          this.showCharacterSelectOverlay();
        });
        card.add(hit);
      }

      c.add(card);
    });

    // Bottom navigation buttons
    const makeBtn = (x: number, y: number, w: number, h: number, label: string, color: number, onClick: () => void) => {
      const b = this.add.container(x, y);
      const bg = this.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x123a52 : 0x0a2232, 0.96);
        bg.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
        bg.lineStyle(hover ? 2.5 : 1.8, color, hover ? 1 : 0.8);
        bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
      };
      draw(false);
      const txt = this.add
        .text(0, 0, label, {
          fontFamily: FONT,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#' + color.toString(16).padStart(6, '0'),
        })
        .setOrigin(0.5);
      const z = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
      const btnIdx = this.registerFocusItem(x, y, w, h, draw, onClick);
      this.bindHoverFocus(z, btnIdx);
      z.on('pointerout', () => {
        if (this.focusIndex !== btnIdx) draw(false);
      });
      z.on('pointerdown', onClick);
      b.add([bg, txt, z]);
      c.add(b);
    };

    makeBtn(GAME_W / 2 - 170, 646, 220, 50, t().roster.backBtn, CYAN, () => this.showStartOverlay());
    makeBtn(GAME_W / 2 + 120, 646, 300, 50, t().roster.deployBtn, getCharacter(this.selectedCharacterId).visorColor, () =>
      this.dismissStart(),
    );
    this.attachFocusRing(c, initialFocusIdx);
  }

  // ------------------------------------------------ save data export / import modal
  private showSaveModal(returnTo: 'hub' | 'pause'): void {
    this.overlay?.destroy();
    this.clearFocusItems();
    this.saveModalReturnTo = returnTo;
    this.saveModalOpen = true;
    this.pauseAudioBtnText = undefined;
    this.pauseMusicBtnText = undefined;
    if (returnTo === 'hub') this.startScreenMode = 'save';

    const save = getSave();
    const c = this.add.container(0, 0).setDepth(160);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000814, 0.84).setOrigin(0));

    const pw = 560;
    const ph = 490;
    const panel = this.add.graphics();
    panel.fillStyle(0x06131f, 0.97);
    panel.fillRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    panel.lineStyle(2, CYAN, 0.85);
    panel.strokeRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    c.add(panel);

    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, GAME_H / 2 - 204, t().saveModal.title, {
            fontFamily: FONT,
            fontSize: '26px',
            color: '#dff8ff',
          })
          .setOrigin(0.5),
      ),
    );

    const formatStats = (data: SaveData) => {
      const nextUnlocked = data.unlockedCharacters.filter((id) => CHARACTERS.some((ch) => ch.id === id)).length;
      return (
        `${t().saveModal.credits}: ${data.credits}\n` +
        `${t().saveModal.unlocked}: ${nextUnlocked} / ${CHARACTERS.length}\n` +
        `${t().saveModal.bestKills}: ${data.bestKills}\n` +
        `${t().saveModal.bestTime}: ${fmtTime(data.bestSurvivalMs)}`
      );
    };

    const statsText = this.add
      .text(GAME_W / 2, GAME_H / 2 - 120, formatStats(save), {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#cfefff',
        lineSpacing: 10,
        align: 'center',
      })
      .setOrigin(0.5);
    c.add(statsText);

    const statusText = this.add
      .text(GAME_W / 2, GAME_H / 2 - 32, '', {
        fontFamily: FONT,
        fontSize: '13px',
        color: '#5dff7a',
        align: 'center',
        wordWrap: { width: pw - 60 },
      })
      .setOrigin(0.5);
    c.add(statusText);

    const popStatus = (text: string, colorHex: string) => {
      statusText.setColor(colorHex).setText(text).setScale(1.06);
      this.tweens.killTweensOf(statusText);
      this.tweens.add({ targets: statusText, scale: 1, duration: 180, ease: 'Back.easeOut' });
    };

    const makeModalBtn = (y: number, label: string, color: number, onClick: () => void) => {
      const bw = 340;
      const bh = 44;
      const b = this.add.container(GAME_W / 2, y);
      const bg = this.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x123a52 : 0x0a2232, 0.96);
        bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);
        bg.lineStyle(hover ? 2 : 1.5, color, hover ? 1 : 0.8);
        bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);
      };
      draw(false);
      const txt = this.add
        .text(0, 0, label, {
          fontFamily: FONT,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#' + color.toString(16).padStart(6, '0'),
        })
        .setOrigin(0.5);
      const z = this.add.zone(0, 0, bw, bh).setInteractive({ useHandCursor: true });
      const idx = this.registerFocusItem(GAME_W / 2, y, bw, bh, draw, onClick);
      this.bindHoverFocus(z, idx);
      z.on('pointerout', () => {
        if (this.focusIndex !== idx) draw(false);
      });
      z.on('pointerdown', onClick);
      b.add([bg, txt, z]);
      c.add(b);
    };

    makeModalBtn(GAME_H / 2 + 16, t().saveModal.saveLocalBtn, 0x5dff7a, () => {
      const snapshot =
        returnTo === 'pause'
          ? { kills: this.gs.kills, survivalMs: this.gs.elapsed }
          : undefined;
      const res = saveCurrentProgress(snapshot);
      statsText.setText(formatStats(res.data));
      sfx.playUpgradePick();
      if (res.ok) {
        popStatus(t().saveModal.saveLocalSuccess, '#5dff7a');
      } else {
        popStatus(t().saveModal.saveLocalError, '#ff7b6b');
      }
    });

    makeModalBtn(GAME_H / 2 + 70, t().saveModal.exportBtn, GOLD, () => {
      const code = exportSaveCode();
      navigator.clipboard?.writeText?.(code).catch(() => {});
      popStatus(t().saveModal.exportCopied, '#5dff7a');
      this.openDomSaveJsonModal('export', code);
    });

    makeModalBtn(GAME_H / 2 + 124, t().saveModal.importBtn, CYAN, () => {
      this.openDomSaveJsonModal('import', '', (raw) => {
        const res = importSaveCode(raw);
        if (res.ok && res.data) {
          if (!isCharacterUnlocked(this.selectedCharacterId)) this.selectedCharacterId = 'chief';
          statsText.setText(formatStats(res.data));
          popStatus(t().saveModal.importSuccess, '#5dff7a');
          return { ok: true, message: t().saveModal.importSuccess };
        }
        popStatus(t().saveModal.importInvalid, '#ff7b6b');
        return { ok: false, message: t().saveModal.importInvalid };
      });
    });

    makeModalBtn(GAME_H / 2 + 178, t().saveModal.closeBtn, 0x8fd6f0, () => this.closeSaveModal());
    this.attachFocusRing(c, 0);
  }

  private openDomSaveJsonModal(
    mode: 'export' | 'import',
    initialValue: string,
    onApply?: (raw: string) => { ok: boolean; message: string },
  ): void {
    const modal = document.getElementById('save-json-modal');
    const titleEl = document.getElementById('save-json-title');
    const descEl = document.getElementById('save-json-desc');
    const inputEl = document.getElementById('save-json-input') as HTMLTextAreaElement | null;
    const statusEl = document.getElementById('save-json-status');
    const copyBtn = document.getElementById('save-json-copy') as HTMLButtonElement | null;
    const applyBtn = document.getElementById('save-json-apply') as HTMLButtonElement | null;
    const closeBtn = document.getElementById('save-json-close') as HTMLButtonElement | null;
    if (!modal || !titleEl || !descEl || !inputEl || !statusEl || !copyBtn || !applyBtn || !closeBtn) return;

    this.closeDomSaveJsonModal();
    setDomModalOpen(true);
    titleEl.textContent = mode === 'export' ? t().saveModal.exportBtn : t().saveModal.importBtn;
    descEl.textContent = mode === 'export' ? t().saveModal.exportHint : t().saveModal.importHint;
    inputEl.value = initialValue;
    inputEl.readOnly = mode === 'export';
    statusEl.textContent = mode === 'export' ? t().saveModal.exportCopied : '';
    statusEl.style.color = '#5dff7a';
    copyBtn.textContent = t().saveModal.copyBtn;
    applyBtn.textContent = t().saveModal.applyImportBtn;
    closeBtn.textContent = t().saveModal.closeBtn;
    copyBtn.style.display = mode === 'export' ? 'inline-block' : 'none';
    applyBtn.style.display = mode === 'import' ? 'inline-block' : 'none';

    copyBtn.onclick = () => {
      inputEl.select();
      navigator.clipboard?.writeText?.(inputEl.value).catch(() => {});
      statusEl.style.color = '#5dff7a';
      statusEl.textContent = t().saveModal.exportCopied;
    };
    applyBtn.onclick = () => {
      if (!onApply) return;
      const res = onApply(inputEl.value);
      statusEl.style.color = res.ok ? '#5dff7a' : '#ff7b6b';
      statusEl.textContent = res.message;
      if (res.ok) {
        window.setTimeout(() => this.closeDomSaveJsonModal(), 550);
      }
    };
    closeBtn.onclick = () => this.closeDomSaveJsonModal();

    this.domSaveKeyHandler = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this.closeDomSaveJsonModal();
      }
    };
    window.addEventListener('keydown', this.domSaveKeyHandler);
    modal.classList.add('open');
    window.setTimeout(() => {
      inputEl.focus();
      if (mode === 'export') inputEl.select();
    }, 20);
  }

  private closeDomSaveJsonModal(): void {
    const modal = document.getElementById('save-json-modal');
    if (modal) modal.classList.remove('open');
    if (this.domSaveKeyHandler) {
      window.removeEventListener('keydown', this.domSaveKeyHandler);
      this.domSaveKeyHandler = undefined;
    }
    if (isDomModalOpen()) {
      setDomModalOpen(false);
    }
  }

  private closeSaveModal(): void {
    this.closeDomSaveJsonModal();
    this.clearFocusItems();
    this.saveModalOpen = false;
    this.overlay?.destroy();
    this.overlay = undefined;
    if (this.saveModalReturnTo === 'hub' && this.startPending) {
      this.showStartOverlay();
    } else if (this.saveModalReturnTo === 'pause' && this.paused) {
      this.renderPauseOverlay();
    }
  }

  private dismissStart(presetId?: TestPresetId): void {
    if (!this.startPending) return;
    this.clearFocusItems();
    this.startPending = false;
    this.startScreenMode = 'none';
    sfx.unlock();
    this.overlay?.destroy();
    this.overlay = undefined;
    sfx.playUpgradePick();
    setTouchJoystickEnabled(true);
    this.gs.beginMission({
      presetId,
      campaignId: this.selectedCampaignId,
      characterId: this.selectedCharacterId,
    });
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
    this.clearFocusItems();
    setTouchJoystickEnabled(false);
    music.setDucked(true);
    this.gs.scene.pause();

    const isIt = getLang() === 'it';
    const c = this.add.container(0, 0).setDepth(140);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000814, 0.78).setOrigin(0));

    const pw = 960;
    const ph = 480;
    const panel = this.add.graphics();
    panel.fillStyle(0x06131f, 0.96);
    panel.fillRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    panel.lineStyle(2, GOLD, 0.85);
    panel.strokeRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    c.add(panel);

    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, GAME_H / 2 - 200, isIt ? 'AMBIENTI DI TEST & COMANDI DEV' : 'TEST PRESETS & DEV TOOLS', {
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
      const idx = this.registerFocusItem(x, y, w, h, (focused) => draw(focused), onClick);
      this.bindHoverFocus(z, idx);
      z.on('pointerout', () => {
        if (this.focusIndex !== idx) draw(false);
      });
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

    let arbBtn!: { txt: Phaser.GameObjects.Text; draw: (hover: boolean, col?: number) => void };
    const arbLabel = () =>
      isCharacterUnlocked('arbiter')
        ? isIt
          ? 'ARBITER: ON'
          : 'ARBITER: ON'
        : isIt
          ? 'ARBITER: OFF'
          : 'ARBITER: OFF';
    const arbColor = () => (isCharacterUnlocked('arbiter') ? 0xc27bff : 0x8090a0);
    arbBtn = makeBtn(GAME_W / 2 - 160, GAME_H / 2 + 144, 210, 42, arbLabel(), arbColor(), () => {
      const next = !isCharacterUnlocked('arbiter');
      setCharacterUnlockedForDev('arbiter', next);
      arbBtn.txt.setText(arbLabel()).setColor('#' + arbColor().toString(16).padStart(6, '0'));
      arbBtn.draw(false, arbColor());
    });
    makeBtn(GAME_W / 2 + 160, GAME_H / 2 + 144, 210, 42, isIt ? 'VITTORIA TEST' : 'TEST VICTORY', 0x5dff7a, () => {
      this.closeTestMenu();
      this.gs.triggerVictory();
    });

    makeBtn(GAME_W / 2, GAME_H / 2 + 202, 220, 42, isIt ? 'CHIUDI  [T / ESC]' : 'CLOSE  [T / ESC]', CYAN, () => {
      this.closeTestMenu();
    });
    this.attachFocusRing(c, 0);
  }

  private closeTestMenu(resume = true): void {
    this.testMenuOpen = false;
    this.clearFocusItems();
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
    onSkip?: () => void,
  ): void {
    setTouchJoystickEnabled(false);
    this.levelUpChoices = choices;
    this.onPick = onPick;
    this.onAutoMedkit = onAutoMedkit;
    this.onSkip = onSkip;
    this.renderLevelUpOverlay(true);
  }

  private renderLevelUpOverlay(animate: boolean): void {
    this.overlay?.destroy();
    this.clearFocusItems();
    this.levelUpReadyAt = this.time.now + (animate ? 260 : 180);
    const choices = this.levelUpChoices;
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
      if (ch.archetype) {
        const aCol = ARCHETYPE_COLORS[ch.archetype];
        const aName = t().archetypes[ch.archetype].name;
        const pill = this.add.graphics();
        pill.fillStyle(0x06131f, 0.9);
        pill.fillRoundedRect(-56, -168, 112, 20, 10);
        pill.lineStyle(1.4, aCol.color, 0.9);
        pill.strokeRoundedRect(-56, -168, 112, 20, 10);
        const pillTxt = this.add
          .text(0, -158, aName, {
            fontFamily: FONT,
            fontSize: '10px',
            fontStyle: 'bold',
            color: aCol.hex,
          })
          .setOrigin(0.5);
        items.push(pill, pillTxt);
      }
      if (ch.setUnlockLabel && ch.archetype) {
        const aCol = ARCHETYPE_COLORS[ch.archetype];
        const setTxt = this.add
          .text(0, ch.synergyLabel ? 106 : 122, ch.setUnlockLabel, {
            fontFamily: FONT,
            fontSize: '11px',
            fontStyle: 'bold',
            color: aCol.hex,
            align: 'center',
            wordWrap: { width: 260 },
          })
          .setOrigin(0.5);
        items.push(setTxt);
      }
      if (ch.synergyLabel) {
        const syn = this.add
          .text(0, 126, ch.synergyLabel, {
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
      const cardFocusIdx = this.registerFocusItem(
        cx,
        cy,
        290,
        360,
        (focused) => {
          draw(focused);
          card.setScale(focused ? 1.03 : 1);
        },
        () => this.pick(i, false),
      );
      this.bindHoverFocus(hit, cardFocusIdx);
      hit.on('pointerout', () => {
        if (this.focusIndex !== cardFocusIdx) {
          draw(false);
          card.setScale(1);
        }
      });
      hit.on('pointerdown', () => this.pick(i, false));
      items.push(key, hit);
      card.add(items);
      if (animate) {
        card.setAlpha(0).setY(cy + 40);
        this.tweens.add({ targets: card, alpha: 1, y: cy, duration: 250, delay: i * 70, ease: 'Back.easeOut' });
      }
      c.add(card);
    });

    const makeActionBtn = (
      bx: number,
      by: number,
      bw: number,
      bh: number,
      text: string,
      color: number,
      textHex: string,
      fillHex: number,
      hoverHex: number,
      onClick: () => void,
    ) => {
      const btn = this.add.container(bx, by);
      const bg = this.add.graphics();
      const drawBtn = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? hoverHex : fillHex, 0.96);
        bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);
        bg.lineStyle(2, color, hover ? 1 : 0.8);
        bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 8);
      };
      drawBtn(false);
      const label = this.glow(
        this.add
          .text(0, 0, text, {
            fontFamily: FONT,
            fontSize: bw <= 210 ? '13px' : '15px',
            fontStyle: 'bold',
            color: textHex,
          })
          .setOrigin(0.5),
        '#' + color.toString(16).padStart(6, '0'),
      );
      const hit = this.add.zone(0, 0, bw, bh).setInteractive({ useHandCursor: true });
      const btnFocusIdx = this.registerFocusItem(
        bx,
        by,
        bw,
        bh,
        (focused) => {
          drawBtn(focused);
          btn.setScale(focused ? 1.02 : 1);
        },
        onClick,
      );
      this.bindHoverFocus(hit, btnFocusIdx);
      hit.on('pointerout', () => {
        if (this.focusIndex !== btnFocusIdx) {
          drawBtn(false);
          btn.setScale(1);
        }
      });
      hit.on('pointerdown', onClick);
      btn.add([bg, label, hit]);
      if (animate) {
        btn.setAlpha(0);
        this.tweens.add({ targets: btn, alpha: 1, duration: 220, delay: 160 });
      }
      c.add(btn);
    };

    const touch = isTouchDevice();
    const rowY = 632;
    const openIdx = () => {
      if (this.time.now < this.levelUpReadyAt) return;
      sfx.playUpgradePick();
      this.showIndexModal('levelUp');
    };
    const skipCb = () => this.skipLevelUp(false);

    if (this.onAutoMedkit) {
      makeActionBtn(
        GAME_W / 2 - 365,
        rowY,
        200,
        48,
        touch ? t().levelUp.indexBtnTouch : t().levelUp.indexBtn,
        0x38f2b8,
        '#c2ffea',
        0x07241e,
        0x0f3b32,
        openIdx,
      );
      makeActionBtn(
        GAME_W / 2,
        rowY,
        480,
        48,
        touch ? t().levelUp.autoMedkitBtnTouch : t().levelUp.autoMedkitBtn,
        0x5dff7a,
        '#b8ffcb',
        0x082616,
        0x104026,
        () => this.enableAutoMedkit(false),
      );
      makeActionBtn(
        GAME_W / 2 + 365,
        rowY,
        200,
        48,
        touch ? t().levelUp.skipBtnTouch : t().levelUp.skipBtn,
        0xff8a7a,
        '#ffd6cf',
        0x261012,
        0x421a1e,
        skipCb,
      );
    } else {
      makeActionBtn(
        GAME_W / 2 - 150,
        rowY,
        260,
        48,
        touch ? t().levelUp.indexBtnTouch : t().levelUp.indexBtn,
        0x38f2b8,
        '#c2ffea',
        0x07241e,
        0x0f3b32,
        openIdx,
      );
      makeActionBtn(
        GAME_W / 2 + 150,
        rowY,
        260,
        48,
        touch ? t().levelUp.skipBtnTouch : t().levelUp.skipBtn,
        0xff8a7a,
        '#ffd6cf',
        0x261012,
        0x421a1e,
        skipCb,
      );
    }
    this.attachFocusRing(c, 0, animate ? 220 : 0);
  }

  private skipLevelUp(fromKeyboard = false): void {
    if (!fromKeyboard && this.time.now < this.levelUpReadyAt) return;
    if (!this.onSkip) return;
    this.clearFocusItems();
    const cb = this.onSkip;
    this.onPick = undefined;
    this.onAutoMedkit = undefined;
    this.onSkip = undefined;
    this.levelUpChoices = [];
    this.overlay?.destroy();
    this.overlay = undefined;
    sfx.playUpgradePick();
    setTouchJoystickEnabled(true);
    cb();
  }

  private enableAutoMedkit(fromKeyboard = false): void {
    if (!fromKeyboard && this.time.now < this.levelUpReadyAt) return;
    if (!this.onAutoMedkit) return;
    this.clearFocusItems();
    const cb = this.onAutoMedkit;
    this.onPick = undefined;
    this.onAutoMedkit = undefined;
    this.onSkip = undefined;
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
    this.clearFocusItems();
    const cb = this.onPick;
    this.onPick = undefined;
    this.onAutoMedkit = undefined;
    this.onSkip = undefined;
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
    this.clearFocusItems();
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
          355,
          t().gameOver.stats(fmtTime(stats.time), stats.level, stats.kills),
          { fontFamily: FONT, fontSize: '20px', color: '#dff8ff', lineSpacing: 10 },
        )
        .setOrigin(0.5),
    );
    if (stats.creditsEarned && stats.creditsEarned > 0) {
      c.add(
        this.add
          .text(GAME_W / 2, 424, t().gameOver.creditsEarned(stats.creditsEarned), {
            fontFamily: FONT,
            fontSize: '16px',
            fontStyle: 'bold',
            color: GOLD_HEX,
          })
          .setOrigin(0.5),
      );
    }

    const makeEndBtn = (x: number, y: number, w: number, label: string, color: number, onClick: () => void) => {
      const btn = this.add.container(x, y);
      const bg = this.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x123a52 : 0x0a2232, 1);
        bg.fillRoundedRect(-w / 2, -28, w, 56, 8);
        bg.lineStyle(2, color, hover ? 1 : 0.78);
        bg.strokeRoundedRect(-w / 2, -28, w, 56, 8);
      };
      draw(false);
      const txt = this.add.text(0, 0, label, { fontFamily: FONT, fontSize: '19px', color: '#dff8ff' }).setOrigin(0.5);
      const hit = this.add.zone(0, 0, w, 56).setInteractive({ useHandCursor: true });
      const idx = this.registerFocusItem(x, y, w, 56, draw, onClick);
      this.bindHoverFocus(hit, idx);
      hit.on('pointerout', () => {
        if (this.focusIndex !== idx) draw(false);
      });
      hit.on('pointerdown', onClick);
      btn.add([bg, txt, hit]);
      c.add(btn);
    };

    makeEndBtn(GAME_W / 2 - 150, 500, 260, t().gameOver.restart, CYAN, () => this.restartGame(false));
    makeEndBtn(GAME_W / 2 + 150, 500, 260, t().gameOver.menuBtn, GOLD, () => this.returnToCollectionMenu(false));
    this.attachFocusRing(c, 0);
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
    this.clearFocusItems();
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x02120a, 0.84).setOrigin(0));
    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, 185, t().victory.title, { fontFamily: FONT, fontSize: '54px', color: '#5dff7a' })
          .setOrigin(0.5),
        '#28ff6a',
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 245, t().victory.subtitle, { fontFamily: FONT, fontSize: '18px', color: '#baffc9' })
        .setOrigin(0.5),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 330, t().victory.stats(fmtTime(stats.time), stats.level, stats.kills), {
          fontFamily: FONT,
          fontSize: '20px',
          color: '#e8fff0',
          lineSpacing: 10,
        })
        .setOrigin(0.5),
    );

    let extraY = 398;
    if (stats.creditsEarned && stats.creditsEarned > 0) {
      c.add(
        this.add
          .text(GAME_W / 2, extraY, t().victory.creditsEarned(stats.creditsEarned), {
            fontFamily: FONT,
            fontSize: '16px',
            fontStyle: 'bold',
            color: GOLD_HEX,
          })
          .setOrigin(0.5),
      );
      extraY += 36;
    }

    if (stats.newlyUnlockedCharacters && stats.newlyUnlockedCharacters.length > 0) {
      const unlockNames = stats.newlyUnlockedCharacters.map((id) => t().characters[id].name).join(', ');
      const bannerBg = this.add.graphics();
      bannerBg.fillStyle(0x28173d, 0.94);
      bannerBg.fillRoundedRect(GAME_W / 2 - 290, extraY - 22, 580, 44, 8);
      bannerBg.lineStyle(2, GOLD, 0.95);
      bannerBg.strokeRoundedRect(GAME_W / 2 - 290, extraY - 22, 580, 44, 8);
      const bannerTxt = this.glow(
        this.add
          .text(GAME_W / 2, extraY, t().roster.unlockedVictoryBanner(unlockNames), {
            fontFamily: FONT,
            fontSize: '17px',
            fontStyle: 'bold',
            color: GOLD_HEX,
          })
          .setOrigin(0.5),
        GOLD_HEX,
      );
      c.add([bannerBg, bannerTxt]);
    }

    const makeVicBtn = (x: number, y: number, w: number, label: string, color: number, onClick: () => void) => {
      const btn = this.add.container(x, y);
      const bg = this.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(hover ? 0x104622 : 0x092914, 1);
        bg.fillRoundedRect(-w / 2, -28, w, 56, 8);
        bg.lineStyle(2, color, hover ? 1 : 0.82);
        bg.strokeRoundedRect(-w / 2, -28, w, 56, 8);
      };
      draw(false);
      const txt = this.add
        .text(0, 0, label, { fontFamily: FONT, fontSize: '19px', color: '#e8fff0' })
        .setOrigin(0.5);
      const hit = this.add.zone(0, 0, w, 56).setInteractive({ useHandCursor: true });
      const idx = this.registerFocusItem(x, y, w, 56, draw, onClick);
      this.bindHoverFocus(hit, idx);
      hit.on('pointerout', () => {
        if (this.focusIndex !== idx) draw(false);
      });
      hit.on('pointerdown', onClick);
      btn.add([bg, txt, hit]);
      c.add(btn);
    };

    makeVicBtn(GAME_W / 2 - 155, 535, 270, t().victory.replay, 0x5dff7a, () => this.restartGame(false));
    makeVicBtn(GAME_W / 2 + 155, 535, 270, t().victory.menuBtn, GOLD, () => this.returnToCollectionMenu(false));
    this.attachFocusRing(c, 0);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 400 });
  }

  private restartGame(fromKeyboard = false): void {
    if (!fromKeyboard && this.time.now < this.gameOverReadyAt) return;
    if (!this.gameOverActive) return;
    this.gameOverActive = false;
    this.gs.scene.restart({
      presetId: this.gs.activePresetId,
      godMode: this.gs.godMode,
      campaignId: this.gs.activeCampaignId,
      characterId: this.gs.activeCharacterId,
      showStart: false,
    });
  }

  private returnToCollectionMenu(fromKeyboard = false): void {
    if (!fromKeyboard && this.time.now < this.gameOverReadyAt) return;
    if (!this.gameOverActive) return;
    this.gameOverActive = false;
    this.gs.returnToMenu();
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
    this.renderPauseOverlay();
  }

  private renderPauseOverlay(): void {
    this.overlay?.destroy();
    this.clearFocusItems();
    const c = this.add.container(0, 0).setDepth(135);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000814, 0.78).setOrigin(0));

    const desktop = isNativeDesktop();
    const pw = 420;
    const ph = desktop ? 524 : 476;
    const topShift = desktop ? -24 : 0;
    const panel = this.add.graphics();
    panel.fillStyle(0x06131f, 0.96);
    panel.fillRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    panel.lineStyle(2, CYAN, 0.85);
    panel.strokeRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    c.add(panel);

    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, GAME_H / 2 - 200 + topShift, t().pause.title, {
            fontFamily: FONT,
            fontSize: '34px',
            color: '#dff8ff',
          })
          .setOrigin(0.5),
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, GAME_H / 2 - 164 + topShift, t().hud.levelKills(this.gs.level, this.gs.kills), {
          fontFamily: FONT,
          fontSize: '13px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );

    const makePauseBtn = (y: number, label: string, color: number, onClick: () => void) => {
      const bw = 300;
      const bh = 42;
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
          fontSize: '15px',
          color: '#' + color.toString(16).padStart(6, '0'),
        })
        .setOrigin(0.5);
      const z = this.add.zone(0, 0, bw, bh).setInteractive({ useHandCursor: true });
      const idx = this.registerFocusItem(GAME_W / 2, y, bw, bh, draw, onClick);
      this.bindHoverFocus(z, idx);
      z.on('pointerout', () => {
        if (this.focusIndex !== idx) draw(false);
      });
      z.on('pointerdown', onClick);
      b.add([bg, txt, z]);
      c.add(b);
      return txt;
    };

    makePauseBtn(
      GAME_H / 2 - 112 + topShift,
      isTouchDevice() ? t().pause.resumeTouch : t().pause.resume,
      CYAN,
      () => this.resumeFromPause(),
    );
    makePauseBtn(GAME_H / 2 - 64 + topShift, t().pause.indexBtn, 0x38f2b8, () => this.showIndexModal('pause'));
    const muted = sfx.isMuted();
    this.pauseAudioBtnText = makePauseBtn(
      GAME_H / 2 - 16 + topShift,
      muted ? t().pause.audioMuted : t().pause.audioOn,
      muted ? 0xff7a6b : 0x8fd6f0,
      () => this.toggleAudio(),
    );
    const musicMuted = music.isMuted();
    this.pauseMusicBtnText = makePauseBtn(
      GAME_H / 2 + 32 + topShift,
      musicMuted ? t().pause.musicOff : t().pause.musicOn,
      musicMuted ? 0xff7a6b : 0x8fd6f0,
      () => this.toggleMusic(),
    );
    this.pauseMusicBtnText.setAlpha(muted ? 0.55 : 1);
    makePauseBtn(GAME_H / 2 + 80 + topShift, t().pause.saveBtn, 0x7fffff, () => this.showSaveModal('pause'));
    makePauseBtn(GAME_H / 2 + 128 + topShift, t().pause.restart, 0xffd35a, () => this.restartFromPause());
    makePauseBtn(GAME_H / 2 + 176 + topShift, t().pause.menuBtn, 0xc27bff, () => {
      this.paused = false;
      this.indexModalOpen = false;
      this.clearFocusItems();
      this.pauseAudioBtnText = undefined;
      this.pauseMusicBtnText = undefined;
      this.overlay?.destroy();
      this.overlay = undefined;
      this.gs.returnToMenu();
    });
    if (desktop) {
      makePauseBtn(GAME_H / 2 + 224 + topShift, t().pause.quitBtn, 0xff7a6b, () => quitApp());
    }
    this.attachFocusRing(c, 0);
  }

  // ------------------------------------------------ Forerunner INDICE (Synergy Grimoire)
  private showIndexModal(returnTo: 'hub' | 'pause' | 'levelUp' = this.indexModalReturnTo): void {
    this.overlay?.destroy();
    this.clearFocusItems();
    this.pauseAudioBtnText = undefined;
    this.pauseMusicBtnText = undefined;
    this.indexModalReturnTo = returnTo;
    this.indexModalOpen = true;
    const inRun = returnTo === 'pause' || returnTo === 'levelUp';
    if (returnTo === 'hub') this.startScreenMode = 'index';

    const c = this.add.container(0, 0).setDepth(160);
    this.overlay = c;
    c.add(this.add.rectangle(0, 0, GAME_W, GAME_H, 0x000814, 0.86).setOrigin(0));

    const pw = 1140;
    const ph = 620;
    const px = GAME_W / 2 - pw / 2;
    const py = GAME_H / 2 - ph / 2;
    const INDEX_COL = 0x38f2b8;
    const INDEX_HEX = '#38f2b8';

    const panel = this.add.graphics();
    panel.fillStyle(0x05111b, 0.97);
    panel.fillRoundedRect(px, py, pw, ph, 12);
    panel.lineStyle(2, INDEX_COL, 0.88);
    panel.strokeRoundedRect(px, py, pw, ph, 12);
    // Subtle top accent line
    panel.fillStyle(INDEX_COL, 0.45);
    panel.fillRect(px + 24, py + 2, pw - 48, 2);
    c.add(panel);

    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, 82, t().index.title, {
            fontFamily: FONT,
            fontSize: '28px',
            fontStyle: 'bold',
            color: '#dffef5',
          })
          .setOrigin(0.5),
        INDEX_HEX,
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 109, t().index.subtitle, {
          fontFamily: FONT,
          fontSize: '12px',
          color: '#8fd6f0',
        })
        .setOrigin(0.5),
    );

    const activeCount = GRIMOIRE_EVOLUTIONS.filter((e) => e.status === 'active').length;
    const makeTab = (x: number, label: string, selected: boolean, onClick: () => void) => {
      const tw = 270;
      const th = 34;
      const tb = this.add.container(x, 142);
      const tbg = this.add.graphics();
      const drawTab = (hover: boolean) => {
        tbg.clear();
        tbg.fillStyle(selected ? 0x103b38 : hover ? 0x0b2533 : 0x071722, 0.96);
        tbg.fillRoundedRect(-tw / 2, -th / 2, tw, th, 7);
        tbg.lineStyle(selected ? 2 : 1.3, selected ? INDEX_COL : hover ? CYAN : 0x2c4b5f, selected ? 1 : 0.8);
        tbg.strokeRoundedRect(-tw / 2, -th / 2, tw, th, 7);
      };
      drawTab(false);
      const txt = this.add
        .text(0, 0, label, {
          fontFamily: FONT,
          fontSize: '13px',
          fontStyle: 'bold',
          color: selected ? INDEX_HEX : '#8aa8b8',
        })
        .setOrigin(0.5);
      const z = this.add.zone(0, 0, tw, th).setInteractive({ useHandCursor: true });
      const activateTab = () => {
        sfx.playUpgradePick();
        onClick();
      };
      const tabIdx = this.registerFocusItem(x, 142, tw, th, drawTab, activateTab);
      this.bindHoverFocus(z, tabIdx);
      z.on('pointerout', () => {
        if (this.focusIndex !== tabIdx) drawTab(false);
      });
      z.on('pointerdown', activateTab);
      tb.add([tbg, txt, z]);
      c.add(tb);
      return tabIdx;
    };

    makeTab(GAME_W / 2 - 146, t().index.tabEvolutions(activeCount, GRIMOIRE_EVOLUTIONS.length), this.indexTab === 'evolutions', () => {
      this.indexTab = 'evolutions';
      this.showIndexModal(returnTo);
    });
    const archTabIdx = makeTab(GAME_W / 2 + 146, t().index.tabArchetypes(GRIMOIRE_ARCHETYPES.length), this.indexTab === 'archetypes', () => {
      this.indexTab = 'archetypes';
      this.showIndexModal(returnTo);
    });
    let indexInitialFocus = this.indexTab === 'archetypes' ? archTabIdx : 0;

    if (this.indexTab === 'evolutions') {
      const cw = 537;
      const ch = 58;
      const gapX = 18;
      const gapY = 8;
      const startX = px + 24;
      const startY = 172;
      const detailY = 584;
      const detailW = pw - 48;
      const detailH = 40;

      const detailBg = this.add.graphics();
      detailBg.fillStyle(0x040d15, 0.94);
      detailBg.fillRoundedRect(GAME_W / 2 - detailW / 2, detailY - detailH / 2, detailW, detailH, 7);
      detailBg.lineStyle(1.2, 0x26485a, 0.85);
      detailBg.strokeRoundedRect(GAME_W / 2 - detailW / 2, detailY - detailH / 2, detailW, detailH, 7);
      c.add(detailBg);

      const detailText = this.add
        .text(GAME_W / 2, detailY, t().index.detailHint, {
          fontFamily: FONT,
          fontSize: '12px',
          color: '#b8dce8',
          align: 'center',
          wordWrap: { width: detailW - 28 },
        })
        .setOrigin(0.5);
      c.add(detailText);

      const updateDetail = (entry: (typeof GRIMOIRE_EVOLUTIONS)[number]) => {
        const archName = t().index.archetypes[entry.archetype].name;
        const evoName = getGrimoireEvoName(entry.weaponId);
        const evoDesc = getGrimoireEvoDesc(entry.weaponId);
        const colorHex = entry.status === 'coming_soon' ? '#9bb3c4' : '#ffd35a';
        detailText.setText(`${evoName}  [${archName}]  —  ${evoDesc}`).setColor(colorHex);
        detailText.setScale(1);
        if (detailText.height > detailH - 6) {
          detailText.setScale(Math.max(0.8, (detailH - 6) / detailText.height));
        }
      };

      const cardRedraws: Map<string, (selected: boolean, hover: boolean) => void> = new Map();

      GRIMOIRE_EVOLUTIONS.forEach((entry, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = startX + col * (cw + gapX);
        const y = startY + row * (ch + gapY);
        const card = this.add.container(x, y);

        const arch = getArchetypeMeta(entry.archetype);
        const isActive = entry.status === 'active';
        const wLv = inRun && isActive ? (this.gs.upgradeLevels[entry.weaponId as WeaponId] ?? 0) : 0;
        const pLv = inRun && isActive ? (this.gs.upgradeLevels[entry.passiveId as PassiveId] ?? 0) : 0;
        const evolved = inRun && isActive && Boolean(this.gs.evolvedWeapons[entry.weaponId as WeaponId]);
        const ready =
          isActive &&
          !evolved &&
          wLv >= BALANCE.upgrades.evolutionRequirements.weaponLevel &&
          pLv >= BALANCE.upgrades.evolutionRequirements.passiveLevel;

        const baseBorder = evolved ? GOLD : ready ? 0x5dff7a : isActive ? 0x2c5268 : 0x243442;
        const baseFill = isActive ? (evolved ? 0x1e1909 : ready ? 0x0a2417 : 0x081a28) : 0x061019;

        const bg = this.add.graphics();
        const drawCard = (selected: boolean, hover: boolean) => {
          bg.clear();
          const border = selected || hover ? (isActive ? CYAN : 0x7ea2b8) : baseBorder;
          bg.fillStyle(hover ? (isActive ? 0x0d283b : 0x0a1a27) : baseFill, isActive ? 0.95 : 0.78);
          bg.fillRoundedRect(0, 0, cw, ch, 7);
          bg.lineStyle(selected || evolved || ready ? 2 : 1.2, border, selected || hover ? 1 : isActive ? 0.9 : 0.65);
          bg.strokeRoundedRect(0, 0, cw, ch, 7);
          // Left archetype color strip
          bg.fillStyle(arch.color, isActive ? 0.95 : 0.52);
          bg.fillRect(0, 5, 4, ch - 10);
        };
        const isInitiallySelected = this.indexSelectedId === entry.weaponId;
        drawCard(isInitiallySelected, false);
        cardRedraws.set(entry.weaponId, drawCard);
        card.add(bg);

        // Weapon / Passive icon box
        const drawIconBox = (bx: number, key: string, owned: boolean, pill?: string, pillColor?: string) => {
          const boxG = this.add.graphics();
          boxG.fillStyle(0x040d15, isActive ? 0.95 : 0.72);
          boxG.fillRoundedRect(bx - 19, ch / 2 - 19, 38, 38, 6);
          boxG.lineStyle(owned ? 1.8 : 1, evolved && pill === '★' ? GOLD : owned ? 0x5dff7a : 0x294456, owned ? 0.95 : 0.7);
          boxG.strokeRoundedRect(bx - 19, ch / 2 - 19, 38, 38, 6);
          card.add(boxG);
          if (this.textures.exists(key)) {
            const img = this.add.image(bx, ch / 2, key).setDisplaySize(30, 30);
            if (!isActive) img.setAlpha(0.65);
            card.add(img);
          }
          if (pill && pillColor) {
            const pTxt = this.add
              .text(bx + 17, ch / 2 + 17, pill, {
                fontFamily: FONT,
                fontSize: '9px',
                fontStyle: 'bold',
                color: pillColor,
                backgroundColor: '#040c14',
              })
              .setOrigin(1, 1)
              .setPadding(2, 0, 2, 0);
            card.add(pTxt);
          }
        };

        const wPill = evolved ? '★' : wLv >= 5 ? 'MAX' : wLv > 0 ? `L${wLv}` : undefined;
        const wPillCol = evolved ? '#ffd35a' : wLv >= 5 ? '#5dff7a' : '#cfefff';
        drawIconBox(30, GRIMOIRE_ICON_KEYS[entry.weaponId], wLv > 0, wPill, wPillCol);
        card.add(
          this.add
            .text(59, ch / 2, '+', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: isActive ? '#8fd6f0' : '#587082' })
            .setOrigin(0.5),
        );
        const pPill = pLv > 0 ? `L${pLv}` : undefined;
        drawIconBox(88, GRIMOIRE_ICON_KEYS[entry.passiveId], pLv > 0, pPill, '#5dff7a');
        card.add(
          this.add
            .text(117, ch / 2, '=', { fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: isActive ? '#ffd35a' : '#587082' })
            .setOrigin(0.5),
        );

        // Badge top-right
        let badgeLabel = t().index.archetypes[entry.archetype].name;
        let badgeHex = arch.hex;
        let badgeBg = 0x0b1f2c;
        if (evolved) {
          badgeLabel = t().index.badgeEvolved;
          badgeHex = '#ffd35a';
          badgeBg = 0x3a2e08;
        } else if (ready) {
          badgeLabel = t().index.badgeReady;
          badgeHex = '#5dff7a';
          badgeBg = 0x0b331b;
        } else if (!isActive) {
          badgeLabel = t().index.badgeComingSoon;
          badgeHex = '#9bb3c4';
          badgeBg = 0x16222e;
        }
        const badgeText = this.add
          .text(cw - 14, 17, badgeLabel, {
            fontFamily: FONT,
            fontSize: '9px',
            fontStyle: 'bold',
            color: badgeHex,
          })
          .setOrigin(1, 0.5);
        const bw = Math.ceil(badgeText.width + 12);
        const bbg = this.add.graphics();
        bbg.fillStyle(badgeBg, 0.95);
        bbg.fillRoundedRect(cw - 14 - bw + 6, 8, bw, 18, 4);
        bbg.lineStyle(1, Phaser.Display.Color.HexStringToColor(badgeHex).color, 0.7);
        bbg.strokeRoundedRect(cw - 14 - bw + 6, 8, bw, 18, 4);
        card.add([bbg, badgeText]);

        // Evolved weapon name (top-left of text block)
        const maxNameW = cw - 134 - bw - 18;
        const evoNameTxt = this.add
          .text(134, 17, getGrimoireEvoName(entry.weaponId), {
            fontFamily: FONT,
            fontSize: '13px',
            fontStyle: 'bold',
            color: isActive ? '#ffd35a' : '#9bb3c4',
          })
          .setOrigin(0, 0.5);
        if (evoNameTxt.width > maxNameW) evoNameTxt.setScale(maxNameW / evoNameTxt.width);
        card.add(evoNameTxt);

        // Component names (bottom line)
        const compStr = `${getGrimoireItemName(entry.weaponId)}  +  ${getGrimoireItemName(entry.passiveId)}`;
        const maxCompW = cw - 148;
        const compTxt = this.add
          .text(134, 40, compStr, {
            fontFamily: FONT,
            fontSize: '11px',
            color: isActive ? '#b8dce8' : '#6f8699',
          })
          .setOrigin(0, 0.5);
        if (compTxt.width > maxCompW) compTxt.setScale(maxCompW / compTxt.width);
        card.add(compTxt);

        const selectEntry = (hover: boolean) => {
          const prev = this.indexSelectedId;
          this.indexSelectedId = entry.weaponId;
          if (prev && prev !== entry.weaponId) cardRedraws.get(prev)?.(false, false);
          drawCard(true, hover);
          updateDetail(entry);
        };

        const z = this.add.zone(cw / 2, ch / 2, cw, ch).setInteractive({ useHandCursor: true });
        const cardFocusIdx = this.registerFocusItem(
          x + cw / 2,
          y + ch / 2,
          cw,
          ch,
          (focused) => drawCard(focused || this.indexSelectedId === entry.weaponId, focused),
          () => {
            sfx.playUpgradePick();
            selectEntry(false);
          },
          () => selectEntry(false),
        );
        if (idx === 0 && !this.indexSelectedId) indexInitialFocus = cardFocusIdx;
        if (isInitiallySelected) indexInitialFocus = cardFocusIdx;
        this.bindHoverFocus(z, cardFocusIdx);
        z.on('pointerout', () => {
          if (this.focusIndex !== cardFocusIdx) {
            drawCard(this.indexSelectedId === entry.weaponId, false);
          }
        });
        z.on('pointerdown', () => {
          sfx.playUpgradePick();
          selectEntry(false);
        });
        card.add(z);

        if (isInitiallySelected) updateDetail(entry);
        c.add(card);
      });
    } else {
      // Tab 2: 4 Archetype Sets (2x2 grid)
      const cw = 537;
      const ch = 198;
      const gapX = 18;
      const gapY = 14;
      const startX = px + 24;
      const startY = 182;

      GRIMOIRE_ARCHETYPES.forEach((arch, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = startX + col * (cw + gapX);
        const y = startY + row * (ch + gapY);
        const card = this.add.container(x, y);
        const aText = t().index.archetypes[arch.id];

        const ownedCount = inRun
          ? arch.weapons.filter((wId) => {
              const entry = GRIMOIRE_EVOLUTIONS.find((e) => e.weaponId === wId);
              return entry?.status === 'active' && (this.gs.upgradeLevels[wId as WeaponId] ?? 0) > 0;
            }).length
          : 0;

        const bg = this.add.graphics();
        bg.fillStyle(0x071723, 0.94);
        bg.fillRoundedRect(0, 0, cw, ch, 9);
        bg.lineStyle(1.6, arch.color, 0.8);
        bg.strokeRoundedRect(0, 0, cw, ch, 9);
        bg.fillStyle(arch.color, 0.92);
        bg.fillRect(0, 8, 5, ch - 16);
        card.add(bg);

        card.add(
          this.add
            .text(20, 26, aText.name, {
              fontFamily: FONT,
              fontSize: '18px',
              fontStyle: 'bold',
              color: arch.hex,
            })
            .setOrigin(0, 0.5),
        );
        if (inRun) {
          card.add(
            this.add
              .text(146, 26, t().index.ownedCount(ownedCount, 3), {
                fontFamily: FONT,
                fontSize: '11px',
                fontStyle: 'bold',
                color: ownedCount > 0 ? '#5dff7a' : '#8fa6b8',
              })
              .setOrigin(0, 0.5),
          );
        }

        let pillLabel = t().index.badgeActive;
        let pillHex = '#8fd6f0';
        let pillBg = 0x0b1f2c;
        let pillBorder = 0x3b667d;
        if (inRun && ownedCount >= 3) {
          pillLabel = `★ SET 3/3`;
          pillHex = arch.hex;
          pillBg = 0x162b38;
          pillBorder = arch.color;
        } else if (inRun && ownedCount >= 2) {
          pillLabel = `SET 2/3`;
          pillHex = arch.hex;
          pillBg = 0x112230;
          pillBorder = arch.color;
        }
        const stepTxt = this.add
          .text(cw - 16, 26, pillLabel, {
            fontFamily: FONT,
            fontSize: '9.5px',
            fontStyle: 'bold',
            color: pillHex,
          })
          .setOrigin(1, 0.5);
        const sw = Math.ceil(stepTxt.width + 12);
        const sbg = this.add.graphics();
        sbg.fillStyle(pillBg, 0.95);
        sbg.fillRoundedRect(cw - 16 - sw + 6, 16, sw, 20, 4);
        sbg.lineStyle(1, pillBorder, 0.85);
        sbg.strokeRoundedRect(cw - 16 - sw + 6, 16, sw, 20, 4);
        card.add([sbg, stepTxt]);

        // 3 weapon chips across the card
        const chipW = 160;
        const chipH = 44;
        const chipGap = 10;
        arch.weapons.forEach((wId, wi) => {
          const cx = 19 + wi * (chipW + chipGap);
          const cy = 50;
          const evoEntry = GRIMOIRE_EVOLUTIONS.find((e) => e.weaponId === wId);
          const isAct = evoEntry?.status === 'active';
          const lv = inRun && isAct ? (this.gs.upgradeLevels[wId as WeaponId] ?? 0) : 0;

          const cg = this.add.graphics();
          cg.fillStyle(lv > 0 ? 0x0d2b20 : 0x050e17, isAct ? 0.95 : 0.75);
          cg.fillRoundedRect(cx, cy, chipW, chipH, 6);
          cg.lineStyle(lv > 0 ? 1.6 : 1, lv > 0 ? 0x5dff7a : isAct ? 0x2c4c60 : 0x233240, isAct ? 0.9 : 0.65);
          cg.strokeRoundedRect(cx, cy, chipW, chipH, 6);
          card.add(cg);

          const iconKey = GRIMOIRE_ICON_KEYS[wId];
          if (this.textures.exists(iconKey)) {
            const img = this.add.image(cx + 21, cy + chipH / 2, iconKey).setDisplaySize(28, 28);
            if (!isAct) img.setAlpha(0.65);
            card.add(img);
          }

          const wName = this.add
            .text(cx + 41, cy + chipH / 2, getGrimoireItemName(wId), {
              fontFamily: FONT,
              fontSize: '10px',
              fontStyle: 'bold',
              color: lv > 0 ? '#5dff7a' : isAct ? '#cfefff' : '#859bab',
              wordWrap: { width: chipW - 47 },
            })
            .setOrigin(0, 0.5);
          if (wName.height > chipH - 8) wName.setScale((chipH - 8) / wName.height);
          card.add(wName);
        });

        // 2/3 and 3/3 tier bonus lines
        const drawTierRow = (ty: number, tag: string, desc: string, unlocked: boolean) => {
          const tg = this.add.graphics();
          tg.fillStyle(unlocked ? arch.color : 0x040d15, unlocked ? 0.16 : 0.9);
          tg.fillRoundedRect(19, ty, cw - 38, 40, 6);
          tg.lineStyle(unlocked ? 1.5 : 1, arch.color, unlocked ? 0.95 : 0.35);
          tg.strokeRoundedRect(19, ty, cw - 38, 40, 6);
          tg.fillStyle(arch.color, unlocked ? 0.38 : 0.2);
          tg.fillRoundedRect(25, ty + 9, 36, 22, 4);
          card.add(tg);
          card.add(
            this.add
              .text(43, ty + 20, tag, {
                fontFamily: FONT,
                fontSize: '11px',
                fontStyle: 'bold',
                color: unlocked ? '#ffffff' : arch.hex,
              })
              .setOrigin(0.5),
          );
          const dTxt = this.add
            .text(70, ty + 20, desc, {
              fontFamily: FONT,
              fontSize: '11px',
              color: unlocked ? '#f0fbff' : '#cfe2ed',
              wordWrap: { width: cw - 102 },
            })
            .setOrigin(0, 0.5);
          if (dTxt.height > 34) dTxt.setScale(34 / dTxt.height);
          card.add(dTxt);
        };

        drawTierRow(105, t().index.tier2Label, aText.tier2, inRun && ownedCount >= 2);
        drawTierRow(150, t().index.tier3Label, aText.tier3, inRun && ownedCount >= 3);

        c.add(card);
      });
    }

    // Bottom back button
    const bbw = 230;
    const bbh = 36;
    const backBtn = this.add.container(GAME_W / 2, 640);
    const bbg = this.add.graphics();
    const drawBack = (hover: boolean) => {
      bbg.clear();
      bbg.fillStyle(hover ? 0x123a52 : 0x0a2232, 0.96);
      bbg.fillRoundedRect(-bbw / 2, -bbh / 2, bbw, bbh, 7);
      bbg.lineStyle(hover ? 2 : 1.5, CYAN, hover ? 1 : 0.85);
      bbg.strokeRoundedRect(-bbw / 2, -bbh / 2, bbw, bbh, 7);
    };
    drawBack(false);
    const bTxt = this.add
      .text(
        0,
        0,
        returnTo === 'hub'
          ? t().index.backHubBtn
          : returnTo === 'levelUp'
            ? t().index.backLevelUpBtn
            : t().index.backBtn,
        {
          fontFamily: FONT,
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#8fd6f0',
        },
      )
      .setOrigin(0.5);
    const bz = this.add.zone(0, 0, bbw, bbh).setInteractive({ useHandCursor: true });
    const backIdx = this.registerFocusItem(GAME_W / 2, 640, bbw, bbh, drawBack, () => this.closeIndexModal());
    this.bindHoverFocus(bz, backIdx);
    bz.on('pointerout', () => {
      if (this.focusIndex !== backIdx) drawBack(false);
    });
    bz.on('pointerdown', () => this.closeIndexModal());
    backBtn.add([bbg, bTxt, bz]);
    c.add(backBtn);
    this.attachFocusRing(c, indexInitialFocus);
  }

  private closeIndexModal(): void {
    this.indexModalOpen = false;
    this.clearFocusItems();
    this.overlay?.destroy();
    this.overlay = undefined;
    if (this.indexModalReturnTo === 'hub' && this.startPending) {
      this.showStartOverlay();
    } else if (this.indexModalReturnTo === 'levelUp' && this.onPick) {
      this.renderLevelUpOverlay(false);
    } else if (this.indexModalReturnTo === 'pause' && this.paused) {
      this.renderPauseOverlay();
    }
  }

  private resumeFromPause(): void {
    if (!this.paused) return;
    this.paused = false;
    this.clearFocusItems();
    this.indexModalOpen = false;
    this.indexModalReturnTo = 'pause';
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
    this.clearFocusItems();
    this.indexModalOpen = false;
    this.indexModalReturnTo = 'pause';
    this.pauseAudioBtnText = undefined;
    this.pauseMusicBtnText = undefined;
    this.overlay?.destroy();
    this.overlay = undefined;
    this.gs.scene.restart({
      presetId: this.gs.activePresetId,
      godMode: this.gs.godMode,
      campaignId: this.gs.activeCampaignId,
      characterId: this.gs.activeCharacterId,
      showStart: false,
    });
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

  private clearFocusItems(): void {
    this.focusItems = [];
    this.focusIndex = 0;
    this.focusRing = undefined;
  }

  private registerFocusItem(
    x: number,
    y: number,
    w: number,
    h: number,
    setFocus: (focused: boolean) => void,
    activate: () => void,
    onFocus?: () => void,
  ): number {
    const idx = this.focusItems.length;
    this.focusItems.push({ x, y, w, h, setFocus, activate, onFocus });
    return idx;
  }

  private attachFocusRing(container: Phaser.GameObjects.Container, initialIndex = 0, fadeInDelayMs = 0): void {
    this.focusRing = this.add.graphics();
    container.add(this.focusRing);
    this.focusIndex = initialIndex;
    this.setFocusIndex(initialIndex, false, true);
    if (fadeInDelayMs > 0) {
      this.focusRing.setAlpha(0);
      this.tweens.add({ targets: this.focusRing, alpha: 1, duration: 180, delay: fadeInDelayMs });
    }
  }

  private drawFocusRing(item: { x: number; y: number; w: number; h: number }): void {
    const g = this.focusRing;
    if (!g) return;
    g.clear();
    const pad = 5;
    const x = item.x - item.w / 2 - pad;
    const y = item.y - item.h / 2 - pad;
    const w = item.w + pad * 2;
    const h = item.h + pad * 2;
    const r = 10;
    // Soft outer visor glow
    g.lineStyle(5, CYAN, 0.25);
    g.strokeRoundedRect(x - 1, y - 1, w + 2, h + 2, r + 1);
    // Crisp bright outline
    g.lineStyle(2, 0xdff8ff, 0.95);
    g.strokeRoundedRect(x, y, w, h, r);
    // Halo visor corner brackets
    const tick = Math.min(12, Math.floor(Math.min(w, h) * 0.28));
    g.lineStyle(2.5, GOLD, 0.95);
    g.lineBetween(x - 1, y + tick, x - 1, y - 1);
    g.lineBetween(x - 1, y - 1, x + tick, y - 1);
    g.lineBetween(x + w - tick + 1, y - 1, x + w + 1, y - 1);
    g.lineBetween(x + w + 1, y - 1, x + w + 1, y + tick);
    g.lineBetween(x - 1, y + h - tick + 1, x - 1, y + h + 1);
    g.lineBetween(x - 1, y + h + 1, x + tick, y + h + 1);
    g.lineBetween(x + w - tick + 1, y + h + 1, x + w + 1, y + h + 1);
    g.lineBetween(x + w + 1, y + h - tick + 1, x + w + 1, y + h + 1);
  }

  private setFocusIndex(nextIdx: number, playSound = false, force = false): void {
    if (this.focusItems.length === 0) return;
    const clamped = ((nextIdx % this.focusItems.length) + this.focusItems.length) % this.focusItems.length;
    const changed = clamped !== this.focusIndex;
    this.focusIndex = clamped;
    this.focusItems.forEach((item, i) => item.setFocus(i === this.focusIndex));
    const focused = this.focusItems[this.focusIndex];
    if (focused) {
      if (changed || force) focused.onFocus?.();
      this.drawFocusRing(focused);
    }
    if (playSound && changed) {
      sfx.playUiMove();
    }
  }

  private moveFocusDir(dir: NavDir): void {
    if (this.focusItems.length === 0) return;
    const next = findNextFocusIndex(this.focusItems, this.focusIndex, dir);
    if (next !== this.focusIndex) {
      this.setFocusIndex(next, true);
    }
  }

  private bindHoverFocus(zone: Phaser.GameObjects.Zone, idx: number): void {
    zone.on('pointerover', () => {
      this.setFocusIndex(idx, false);
    });
  }

  private activateFocused(): void {
    const item = this.focusItems[this.focusIndex];
    if (item) item.activate();
  }

  private handleBackAction(): void {
    if (isDomModalOpen()) {
      this.closeDomSaveJsonModal();
      return;
    }
    if (this.indexModalOpen) {
      this.closeIndexModal();
      return;
    }
    if (this.saveModalOpen) {
      this.closeSaveModal();
      return;
    }
    if (this.paused) {
      this.resumeFromPause();
      return;
    }
    if (this.startPending) {
      if (this.startScreenMode === 'roster' || this.startScreenMode === 'save') {
        this.showStartOverlay();
      }
      return;
    }
    if (!this.gameOverActive && !this.onPick && !this.testMenuOpen) {
      this.togglePause();
    }
  }

  private handleGamepadAction(action: GamepadAction): void {
    sfx.unlock();

    if (isDomModalOpen()) {
      if (action === 'back') this.closeDomSaveJsonModal();
      return;
    }

    if (this.indexModalOpen) {
      if (action === 'back' || action === 'index') {
        this.closeIndexModal();
      } else if (action === 'tabPrev' || action === 'tabNext') {
        this.indexTab = this.indexTab === 'evolutions' ? 'archetypes' : 'evolutions';
        sfx.playUpgradePick();
        this.showIndexModal(this.indexModalReturnTo);
      } else if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        this.moveFocusDir(action);
      } else if (action === 'confirm') {
        this.activateFocused();
      }
      return;
    }

    if (this.testMenuOpen) {
      if (action === 'back' || action === 'pause') {
        this.closeTestMenu();
      } else if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        this.moveFocusDir(action);
      } else if (action === 'confirm') {
        this.activateFocused();
      }
      return;
    }

    if (this.paused) {
      if (action === 'pause' || action === 'back') {
        if (this.saveModalOpen) this.closeSaveModal();
        else this.resumeFromPause();
      } else if (action === 'index' && !this.saveModalOpen) {
        this.showIndexModal('pause');
      } else if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        this.moveFocusDir(action);
      } else if (action === 'confirm') {
        this.activateFocused();
      }
      return;
    }

    if (this.startPending) {
      if (action === 'back') {
        if (this.startScreenMode === 'save') this.closeSaveModal();
        else if (this.startScreenMode === 'roster') this.showStartOverlay();
      } else if (action === 'index' && this.startScreenMode === 'hub') {
        this.showIndexModal('hub');
      } else if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        this.moveFocusDir(action);
      } else if (action === 'confirm') {
        this.activateFocused();
      }
      return;
    }

    if (this.onPick) {
      if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        this.moveFocusDir(action);
      } else if (action === 'confirm') {
        this.activateFocused();
      } else if (action === 'index' && this.time.now >= this.levelUpReadyAt) {
        this.showIndexModal('levelUp');
      } else if (action === 'skip') {
        this.skipLevelUp(false);
      }
      return;
    }

    if (this.gameOverActive) {
      if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
        this.moveFocusDir(action);
      } else if (action === 'confirm') {
        this.activateFocused();
      } else if (action === 'skip') {
        this.restartGame(false);
      }
      return;
    }

    if (action === 'pause') {
      this.togglePause();
    }
  }

  private handleKey(ev: KeyboardEvent): void {
    if (isDomModalOpen()) return;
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
      if (this.saveModalOpen) {
        if (ev.key === 'Escape') this.closeSaveModal();
        return;
      }
      if (this.indexModalOpen) {
        if (ev.key === 'Escape' || ev.key === 'i' || ev.key === 'I') this.closeIndexModal();
        return;
      }
      if (ev.key === 'i' || ev.key === 'I') {
        this.showIndexModal('pause');
        return;
      }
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
      if (this.startScreenMode === 'index') {
        if (ev.key === 'Escape' || ev.key === 'i' || ev.key === 'I') this.closeIndexModal();
      } else if (this.startScreenMode === 'roster' || this.startScreenMode === 'save') {
        if (ev.key === 'Escape') this.showStartOverlay();
      } else if (ev.key === 'i' || ev.key === 'I') {
        this.showIndexModal('hub');
      } else if (ev.key === 'Enter' || ev.key === ' ') {
        this.dismissStart();
      }
      return;
    }
    if (this.indexModalOpen && this.indexModalReturnTo === 'levelUp') {
      if (ev.key === 'Escape' || ev.key === 'i' || ev.key === 'I') {
        this.closeIndexModal();
      }
      return;
    }
    if (this.onPick) {
      if (ev.key === 'i' || ev.key === 'I') {
        this.showIndexModal('levelUp');
        return;
      }
      if (ev.key === 'x' || ev.key === 'X') {
        this.skipLevelUp(true);
        return;
      }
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
