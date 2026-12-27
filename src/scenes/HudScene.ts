import Phaser from 'phaser';
import type { GameScene, InventorySlotData } from './GameScene';
import {
  GAME_W,
  GAME_H,
  VIEW_MAX_H,
  VIEW_MAX_W,
  VIEW_X,
  VIEW_Y,
  computeHudEdges,
  readSafeInsets,
  type HudEdges,
} from '../viewport';
import { canOfferInstall, closeInstallModal, openInstallModal } from '../pwa';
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
  getGrimoireEvoDesc,
  getGrimoireEvoName,
  getGrimoireItemName,
} from '../grimoire';
import { CAMPAIGNS, isCampaignPlayable, type CampaignId } from '../campaigns/index';
import { CHARACTERS, getCharacter, type CharacterId } from '../characters';
import {
  addCredits,
  exportSaveCode,
  getSave,
  importSaveCode,
  isCharacterUnlocked,
  saveCurrentProgress,
  setCharacterUnlockedForDev,
  type SaveData,
} from '../saveManager';
import {
  META_MAX_LEVEL,
  META_UPGRADES,
  buyMetaUpgrade,
  formatMetaBonus,
  getMetaLevel,
  getMetaNextCost,
  type MetaUpgradeId,
} from '../metaUpgrades';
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
import { canToggleWebFullscreen, isNativeDesktop, onAndroidBackButton, quitApp, toggleWebFullscreen } from '../platform';
import { TEST_PRESETS, isDevTestMode, type TestPresetId } from '../testPresets';
import type { EscapeHudState } from '../systems/EscapeSystem';

const FONT = "Consolas, 'Lucida Console', 'Courier New', monospace";
const CYAN = 0x4fd8ff;
const CYAN_HEX = '#4fd8ff';
const GOLD = 0xffd35a;
const GOLD_HEX = '#ffd35a';

/** Su touch toglie le scorciatoie da tastiera "[ESC]" dalle etichette. */
const touchLabel = (label: string): string => (isTouchDevice() ? label.replace(/\s*\[[^\]]*\]\s*/g, '') : label);

/** Risorteggio delle carte del Level Up: il contatore vive in GameScene. */
export interface LevelUpReroll {
  left: () => number;
  canChange: (current: UpgradeChoice[]) => boolean;
  roll: (current: UpgradeChoice[]) => UpgradeChoice[];
}

const RADIO_SPEAKER_STYLE: Record<RadioSpeaker, { color: number; hex: string; tagBg: number }> = {
  ai: { color: 0x4fd8ff, hex: '#4fd8ff', tagBg: 0x0c344a },
  custodian: { color: 0xffd35a, hex: '#ffd35a', tagBg: 0x3b2d0a },
  alarm: { color: 0xff5a4a, hex: '#ff5a4a', tagBg: 0x3f1212 },
  gravemind: { color: 0xa4d94e, hex: '#a4d94e', tagBg: 0x1d2b0b },
  rebel: { color: 0x5ce1ff, hex: '#5ce1ff', tagBg: 0x0b2d3b },
  regret: { color: 0xffcc4d, hex: '#ffcc4d', tagBg: 0x3a2a08 },
  johnson: { color: 0x6dff8e, hex: '#6dff8e', tagBg: 0x0d361a },
  hood: { color: 0xffd35a, hex: '#ffd35a', tagBg: 0x3b2d0a },
  chief: { color: 0x5dff7a, hex: '#5dff7a', tagBg: 0x0b3316 },
};

/** Spazio in alto a destra occupato dal pulsante schermo intero #fs-btn (px CSS). */
const FS_BTN_CLEARANCE_PX = 57;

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
  private visorGfx!: Phaser.GameObjects.Graphics;
  private edges: HudEdges = { left: 0, right: 0, top: 0, bottom: 0 };
  private pinned: { obj: { setPosition(x: number, y: number): unknown }; x: number; y: number; h: 'left' | 'right' | null; v: 'top' | 'bottom' | null }[] = [];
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
  private menuMusicBtnText?: Phaser.GameObjects.Text;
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
  private reroll?: LevelUpReroll;
  private radarDots: Phaser.GameObjects.Image[] = [];
  private radarDotCount = 0;
  private bossBarTitle!: Phaser.GameObjects.Text;
  private radarDotLayer!: Phaser.GameObjects.Container;
  private radarTopGfx!: Phaser.GameObjects.Graphics;
  private gameOverActive = false;
  private startPending = false;
  private startScreenMode: 'none' | 'hub' | 'campaigns' | 'roster' | 'upgrades' | 'test' | 'save' | 'index' = 'none';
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
  private indexPage = 0;
  private indexSwipeStart: { x: number; y: number } | null = null;
  private selectedMetaId: MetaUpgradeId = 'health';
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
    this.reroll = undefined;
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

    this.pinned = [];

    this.add.tileSprite(VIEW_X, VIEW_Y, VIEW_MAX_W, VIEW_MAX_H, 'scan').setOrigin(0).setAlpha(0.18);
    this.visorGfx = this.add.graphics();
    this.gfx = this.add.graphics();
    this.radarDots = [];
    this.radarDotCount = 0;
    this.radarDotLayer = this.add.container(0, 0);
    this.radarTopGfx = this.add.graphics();

    const mobile = isTouchDevice();
    const label = (x: number, y: number, text: string) =>
      this.add.text(x, y, text, { fontFamily: FONT, fontSize: this.fs(12, 20), color: '#8fd6f0' }).setAlpha(0.85);
    this.pin(label(30, mobile ? 14 : 26, t().hud.shield), 'left', 'top');
    this.pin(label(30, mobile ? 57 : 58, t().hud.health), 'left', 'top');
    this.pin(label(28, mobile ? GAME_H - 51 : GAME_H - 46, t().hud.xp), 'left', 'bottom');
    this.pin(label(48, mobile ? GAME_H - 246 : GAME_H - 234, t().hud.radar), 'left', 'bottom');

    this.timerText = this.glow(
      this.add
        .text(GAME_W / 2, mobile ? 18 : 26, fmtTime(this.gs.campaign.durationMs), {
          fontFamily: FONT,
          fontSize: mobile ? '42px' : '34px',
          color: '#dff8ff',
        })
        .setOrigin(0.5, 0),
    );
    this.infoText = this.add
      .text(GAME_W / 2, mobile ? 68 : 66, '', {
        fontFamily: FONT,
        fontSize: this.fs(14, 21),
        color: '#8fd6f0',
      })
      .setOrigin(0.5, 0);
    this.phaseText = this.add
      .text(GAME_W / 2, mobile ? 95 : 86, '', {
        fontFamily: FONT,
        fontSize: this.fs(12, 20),
        color: '#8fd6f0',
      })
      .setOrigin(0.5, 0)
      .setAlpha(0.92);
    this.weaponText = this.add
      .text(GAME_W - 30, mobile ? 100 : 28, '', {
        fontFamily: FONT,
        fontSize: this.fs(13, 20),
        color: '#cfefff',
        align: 'right',
        lineSpacing: 6,
      })
      .setOrigin(1, 0);
    this.warnText = this.add
      .text(GAME_W / 2, 120, t().hud.shieldDepleted, { fontFamily: FONT, fontSize: this.fs(20, 26), color: '#ff5a4a' })
      .setOrigin(0.5)
      .setVisible(false);
    this.preBossText = this.glow(
      this.add
        .text(GAME_W / 2, mobile ? 144 : 128, '', {
          fontFamily: FONT,
          fontSize: this.fs(18, 22),
          fontStyle: 'bold',
          color: '#ffb627',
        })
        .setOrigin(0.5)
        .setDepth(32)
        .setVisible(false),
      '#ff5a4a',
    );
    this.rechargeText = this.add
      .text(30, mobile ? 94 : 84, t().hud.shieldRecharging, {
        fontFamily: FONT,
        fontSize: this.fs(12, 20),
        color: this.gs.character.visorHex,
      })
      .setVisible(false);
    this.camoText = this.add
      .text(170, mobile ? 119 : 84, '', {
        fontFamily: FONT,
        fontSize: this.fs(12, 20),
        fontStyle: 'bold',
        color: '#d9b3ff',
      })
      .setVisible(false);
    this.msgText = this.glow(
      this.add
        .text(GAME_W / 2, mobile ? 440 : GAME_H * 0.3, '', {
          fontFamily: FONT,
          fontSize: this.fs(24, 30),
          color: '#dff8ff',
          align: 'center',
          wordWrap: { width: mobile ? 860 : 1000 },
        })
        .setOrigin(0.5)
        .setAlpha(0),
    );
    const rh = document.getElementById('rotate-hint');
    if (rh) rh.textContent = t().hud.rotateHint;

    this.audioText = this.add
      .text(GAME_W - 28, GAME_H - 54, '', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#8fd6f0',
      })
      .setOrigin(1, 1)
      .setPadding(10, 8, 10, 8)
      .setInteractive({ useHandCursor: true });
    this.audioText.on('pointerdown', () => this.toggleAudio());

    this.musicText = this.add
      .text(GAME_W - 28, GAME_H - 84, '', {
        fontFamily: FONT,
        fontSize: '14px',
        color: '#8fd6f0',
      })
      .setOrigin(1, 1)
      .setPadding(10, 8, 10, 8)
      .setInteractive({ useHandCursor: true });
    this.musicText.on('pointerdown', () => this.toggleMusic());
    // Su mobile audio e musica stanno nel menu Pausa: meno testo durante il gioco
    this.audioText.setVisible(!mobile);
    this.musicText.setVisible(!mobile);
    this.refreshAudioLabel();

    this.autoMedkitText = this.add
      .text(GAME_W - 28, mobile ? GAME_H - 150 : GAME_H - 116, t().hud.autoMedkitOn, {
        fontFamily: FONT,
        fontSize: this.fs(13, 20),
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
        .text(GAME_W - 28, mobile ? GAME_H - 200 : GAME_H - 150, mobile ? 'TEST' : '[T] TEST', {
          fontFamily: FONT,
          fontSize: this.fs(13, 22),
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

    this.pin(this.timerText, null, 'top');
    this.pin(this.infoText, null, 'top');
    this.pin(this.phaseText, null, 'top');
    this.pin(this.warnText, null, 'top');
    this.pin(this.preBossText, null, 'top');
    this.pin(this.bossBarContainer, null, 'top');
    this.pin(this.escapeBarContainer, null, 'top');
    this.pin(this.weaponText, 'right', 'top');
    this.pin(this.rechargeText, 'left', 'top');
    this.pin(this.camoText, 'left', 'top');
    this.pin(this.pauseBtn, 'left', 'top');
    this.pin(this.audioText, 'right', 'bottom');
    this.pin(this.musicText, 'right', 'bottom');
    this.pin(this.autoMedkitText, 'right', 'bottom');
    if (this.testBtn) this.pin(this.testBtn, 'right', 'bottom');
    this.layoutHud(this.scale.gameSize);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layoutHud, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layoutHud, this));

    if (this.startPending) {
      setTouchJoystickEnabled(false);
      this.showStartOverlay();
    } else {
      setTouchJoystickEnabled(true);
    }

    // Swipe orizzontale per sfogliare l'Indice (ignorato se parte da un pulsante)
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      this.indexSwipeStart = this.indexModalOpen && over.length === 0 ? { x: p.x, y: p.y } : null;
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const start = this.indexSwipeStart;
      this.indexSwipeStart = null;
      if (!start || !this.indexModalOpen) return;
      const dx = p.x - start.x;
      if (Math.abs(dx) > 90 && Math.abs(dx) > Math.abs(p.y - start.y) * 1.5) this.flipIndexPage(dx < 0 ? 1 : -1);
    });

    const onKey = (ev: KeyboardEvent) => this.handleKey(ev);
    // Listener diretto: Phaser scarta i tasti con preventDefault,
    // che src/input.ts applica alle frecce.
    window.addEventListener('keydown', onKey);
    this.unsubAndroidBack = onAndroidBackButton(() => this.handleBackAction());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onKey);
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

  /** Aggancia un elemento dell'HUD (posizionato nel riquadro 1280x720) ai bordi reali dello schermo. */
  private pin(
    obj: { x: number; y: number; setPosition(x: number, y: number): unknown },
    h: 'left' | 'right' | null,
    v: 'top' | 'bottom' | null,
  ): void {
    this.pinned.push({ obj, x: obj.x, y: obj.y, h, v });
  }

  /** Centra i menu e porta l'HUD ai bordi dello schermo, fuori da notch e angoli arrotondati. */
  private layoutHud({ width, height }: { width: number; height: number }): void {
    this.cameras.main?.setScroll((GAME_W - width) / 2, (GAME_H - height) / 2);
    const unitsPerPx = this.scale.displaySize.width > 0 ? width / this.scale.displaySize.width : 1;
    const e = computeHudEdges(width, height, readSafeInsets(), unitsPerPx);
    this.edges = e;
    for (const p of this.pinned) p.obj.setPosition(p.x + (p.h ? e[p.h] : 0), p.y + (p.v ? e[p.v] : 0));
    if (isTouchDevice() && window.innerWidth > window.innerHeight) {
      const minY = (GAME_H - height) / 2 + FS_BTN_CLEARANCE_PX * unitsPerPx;
      this.weaponText.setY(Math.max(this.weaponText.y, minY));
    }
    this.drawVisorFrame();
  }

  private glow(t: Phaser.GameObjects.Text, color = CYAN_HEX): Phaser.GameObjects.Text {
    return t.setShadow(0, 0, color, 10, false, true);
  }

  private drawVisorFrame(): void {
    const visorColor = this.gs?.character?.visorColor ?? CYAN;
    const g = this.visorGfx;
    const { left, right, top, bottom } = this.edges;
    g.clear();
    g.lineStyle(2, visorColor, 0.45);
    const m = 12;
    const L = 46;
    const corners: [number, number, number, number][] = [
      [left + m, top + m, 1, 1],
      [right + GAME_W - m, top + m, -1, 1],
      [left + m, bottom + GAME_H - m, 1, -1],
      [right + GAME_W - m, bottom + GAME_H - m, -1, -1],
    ];
    for (const [x, y, sx, sy] of corners) {
      g.lineBetween(x, y, x + L * sx, y);
      g.lineBetween(x, y, x, y + L * sy);
    }
    // subtle top arc under the timer
    g.lineStyle(1, visorColor, 0.35);
    g.lineBetween(GAME_W / 2 - 140, top + 90, GAME_W / 2 - 40, top + 90);
    g.lineBetween(GAME_W / 2 + 40, top + 90, GAME_W / 2 + 140, top + 90);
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
    const edge = this.edges;
    const x = 30 + edge.left;
    const sy = 40 + edge.top;
    const w = 300;
    const sr = Phaser.Math.Clamp(gs.shield / gs.maxShield, 0, 1);
    const depleted = gs.shield <= 0;
    const blink = Math.floor(this.time.now / 250) % 2 === 0;
    g.fillStyle(0x06121a, 0.8);
    g.fillRect(x, sy, w, 14);
    g.fillStyle(visorCol, 1);
    g.fillRect(x + 2, sy + 2, (w - 4) * sr, 10);
    g.fillStyle(0xffffff, 0.35);
    g.fillRect(x + 2, sy + 2, (w - 4) * sr, 2);
    g.lineStyle(1, 0x06121a, 0.9);
    for (let i = 1; i < 10; i++) g.lineBetween(x + (w * i) / 10, sy + 1, x + (w * i) / 10, sy + 13);
    g.lineStyle(1, depleted && blink ? 0xff5a4a : visorCol, depleted ? 0.9 : 0.6);
    g.strokeRect(x, sy, w, 14);

    // --- Health bar (below) ---
    const hr = Phaser.Math.Clamp(gs.hp / gs.maxHp, 0, 1);
    const hpColor = hr < 0.3 ? 0xff5a4a : 0x5dff7a;
    const hy = (isTouchDevice() ? 81 : 72) + edge.top;
    g.fillStyle(0x06121a, 0.8);
    g.fillRect(x, hy, w * 0.75, 8);
    g.fillStyle(hpColor, 1);
    g.fillRect(x + 1, hy + 1, (w * 0.75 - 2) * hr, 6);
    g.lineStyle(1, hpColor, 0.5);
    g.strokeRect(x, hy, w * 0.75, 8);

    const bossHp = gs.getBossHealth?.() ?? null;
    const esc = gs.escape?.getState() ?? null;
    if (bossHp && !gs.isGameOver) {
      this.bossBarContainer.setVisible(true);
      const bw = 440;
      const bh = 14;
      const ratio = Phaser.Math.Clamp(bossHp.hp / Math.max(1, bossHp.maxHp), 0, 1);
      const shielded = Boolean(bossHp.shielded);
      const fillCol = shielded ? 0x4fd8ff : 0xff2e3d;
      const shineCol = shielded ? 0xbef5ff : 0xff9aa2;
      const borderCol = shielded ? 0x7ae8ff : 0xff5a4a;
      this.bossBarTitle.setText(bossHp.name).setColor(shielded ? '#8ff0ff' : '#ff6a5a');
      this.bossBarFill.clear();
      this.bossBarFill.fillStyle(0x0a0408, 0.88);
      this.bossBarFill.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 4);
      this.bossBarFill.fillStyle(fillCol, 1);
      this.bossBarFill.fillRoundedRect(-bw / 2 + 2, -bh / 2 + 2, (bw - 4) * ratio, bh - 4, 3);
      this.bossBarFill.fillStyle(shineCol, 0.45);
      this.bossBarFill.fillRect(-bw / 2 + 2, -bh / 2 + 2, (bw - 4) * ratio, 3);
      this.bossBarFill.lineStyle(1.5, borderCol, 0.92);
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

    this.warnText.setY(edge.top + (bossHp || extracting || preBossActive ? 206 : isTouchDevice() ? 142 : 120)).setVisible(depleted && !gs.isGameOver).setAlpha(blink ? 1 : 0.35);
    const recharging = gs.isShieldRecharging();
    this.rechargeText.setVisible(recharging);
    this.setTextColor(this.rechargeText, gs.character.visorHex);
    if (gs.character.activeCamo && !gs.isGameOver) {
      this.camoText.setVisible(true).setX(edge.left + (recharging && !isTouchDevice() ? 180 : 30));
      if (gs.camoRemainingMs > 0) {
        this.camoText.setText(t().hud.camoActive((gs.camoRemainingMs / 1000).toFixed(1)));
        this.setTextColor(this.camoText, '#e2b8ff');
      } else if (gs.camoCooldownMs > 0) {
        this.camoText.setText(t().hud.camoCooldown(Math.ceil(gs.camoCooldownMs / 1000)));
        this.setTextColor(this.camoText, '#9f8ab8');
      } else {
        this.camoText.setText(t().hud.camoReady);
        this.setTextColor(this.camoText, '#b98aff');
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
    const xbX = 56 + edge.left;
    const xbY = GAME_H - 44 + edge.bottom;
    const xbW = GAME_W - 28 + edge.right - xbX;
    g.fillStyle(0x06121a, 0.8);
    g.fillRect(xbX, xbY, xbW, 10);
    g.fillStyle(0x38e8ff, 1);
    g.fillRect(xbX + 1, xbY + 1, (xbW - 2) * xr, 8);
    g.lineStyle(1, CYAN, 0.5);
    g.strokeRect(xbX, xbY, xbW, 10);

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
      this.timerText.setText(text);
      this.setTextColor(this.timerText, pulseHex);
      this.phaseText.setText(t().hud.extractionPhaseBadge);
      this.setTextColor(this.phaseText, '#ff5a4a');
    } else {
      const remaining = Math.max(0, gs.campaign.durationMs - gs.missionMs);
      if (gs.bossPhaseTriggered || remaining <= 0) {
        this.timerText.setText('00:00');
        this.setTextColor(this.timerText, '#ff5a4a');
      } else {
        const color = remaining <= 30000 ? '#ffb627' : phase.key === 'flood' ? '#e6ff8a' : '#dff8ff';
        this.timerText.setText(fmtTime(remaining));
        this.setTextColor(this.timerText, color);
      }
      this.phaseText.setText(t().phases[phase.key].badge);
      this.setTextColor(this.phaseText, phase.hudColor);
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
    const mobile = isTouchDevice();
    // Su mobile il pannello scende sotto le scritte di ricarica scudo e mimetizzazione
    const invY = mobile ? (this.gs.character.activeCamo ? 150 : 126) : INV_Y;
    const c = this.add.container(INV_X, invY).setDepth(20);
    this.pin(c, 'left', 'top');
    if (mobile) c.setScale(1.5);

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
            fontSize: this.fs(11, 14), // 14 x 1.5 di scala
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

  /** Impulso sull'icona dell'arma che ha appena sparato, con un minimo tra due impulsi per le armi rapide. */
  flashWeaponSlot(id: string): void {
    const slot = this.weaponSlots.find((s) => s.itemId === id);
    if (!slot) return;
    const last = (slot.container.getData('flashAt') as number | undefined) ?? -9999;
    if (this.time.now - last < 320) return;
    slot.container.setData('flashAt', this.time.now);
    this.tweens.killTweensOf(slot.container);
    slot.container.setScale(1.28);
    this.tweens.add({ targets: slot.container, scale: 1, duration: 300, ease: 'Cubic.easeOut' });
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

    const mobile = isTouchDevice();
    const pillW = mobile ? 78 : 62;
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
          fontSize: this.fs(11, 14),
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

  /** `setColor` ridisegna e ricarica il testo anche a colore invariato: qui solo se cambia davvero. */
  private setTextColor(txt: Phaser.GameObjects.Text, color: string): void {
    if (txt.style.color !== color) txt.setColor(color);
  }

  /** Pallino del radar da un pool di immagini: un `fillCircle` per nemico costava gran parte del frame. */
  private addRadarDot(x: number, y: number, r: number, color: number, alpha: number): void {
    let dot = this.radarDots[this.radarDotCount];
    if (!dot) {
      dot = this.add.image(0, 0, 'radarDot');
      this.radarDotLayer.add(dot);
      this.radarDots.push(dot);
    }
    this.radarDotCount++;
    dot.setPosition(x, y).setScale(r / 8).setTint(color).setAlpha(alpha).setVisible(true);
  }

  private drawRadar(g: Phaser.GameObjects.Graphics, gs: GameScene): void {
    const prevDots = this.radarDotCount;
    this.radarDotCount = 0;
    const cx = 110 + this.edges.left;
    const cy = GAME_H - 140 + this.edges.bottom;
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
          : kind === 'tartarus'
          ? (e.getData('invulnerable') ? 0x4fd8ff : 0xff7a52)
          : kind === 'regret'
          ? 0xffcc4d
          : kind === 'yanmee'
          ? 0x76e08c
          : kind === 'gravemindTendril'
          ? 0xa4d94e
          : kind === 'brute2'
          ? 0x8f98c7
          : kind === 'bruteHonorGuard'
          ? 0xff6b52
          : kind === 'floodBrute'
          ? 0x9ec948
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
        kind === 'tartarus'
          ? 6.0
          : kind === 'custodianHostile' || kind === 'regret'
          ? 5.8
          : kind === 'hunter2' || kind === 'bruteHonorGuard' || kind === 'gravemindTendril'
            ? 5.5
            : kind === 'flood2grosso' || kind === 'floodBrute'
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
      this.addRadarDot(cx + dx, cy + dy, r, color, 0.9);
    }
    for (const ally of gs.factions?.getAllies() ?? []) {
      const dx = (ally.x - px) * k;
      const dy = (ally.y - py) * k;
      if (dx * dx + dy * dy <= (R - 3) * (R - 3)) this.addRadarDot(cx + dx, cy + dy, 3.4, 0xffffff, 0.95);
    }
    const johnsonZone = gs.tartarus?.getTargetZone();
    if (johnsonZone) {
      const zdx = (johnsonZone.x - px) * k;
      const zdy = (johnsonZone.y - py) * k;
      const zd = Math.hypot(zdx, zdy);
      const clampD = Math.min(zd, R - 5);
      const nx = zd > 0.01 ? (zdx / zd) * clampD : 0;
      const ny = zd > 0.01 ? (zdy / zd) * clampD : 0;
      const pulse = 0.65 + 0.35 * Math.sin(this.time.now / 140);
      this.addRadarDot(cx + nx, cy + ny, 4.8 * (0.9 + 0.16 * pulse), 0x6dff8e, pulse);
    }
    const cairoTarget = gs.cairoBomb?.getRadarTarget();
    if (cairoTarget) {
      const cdx = (cairoTarget.x - px) * k;
      const cdy = (cairoTarget.y - py) * k;
      const cd = Math.hypot(cdx, cdy);
      const clampD = Math.min(cd, R - 5);
      const nx = cd > 0.01 ? (cdx / cd) * clampD : 0;
      const ny = cd > 0.01 ? (cdy / cd) * clampD : 0;
      const pulse = 0.65 + 0.35 * Math.sin(this.time.now / 130);
      this.addRadarDot(cx + nx, cy + ny, 4.8 * (0.9 + 0.16 * pulse), cairoTarget.color, pulse);
    }
    for (const b of gs.worldDrops.getRadarBlips()) {
      const dx = (b.x - px) * k;
      const dy = (b.y - py) * k;
      if (dx * dx + dy * dy > (R - 3) * (R - 3)) continue;
      this.addRadarDot(cx + dx, cy + dy, b.radius, b.color, 0.95);
    }
    for (let i = this.radarDotCount; i < prevDots; i++) this.radarDots[i].setVisible(false);
    // Estrazione e giocatore stanno sopra i pallini
    const top = this.radarTopGfx;
    top.clear();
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
      top.lineStyle(2, 0x7bffa2, p);
      top.strokeCircle(cx + dx, cy + dy, 6.5);
      top.fillStyle(0x39ff6a, 1);
      top.fillCircle(cx + dx, cy + dy, 4.5);
    }
    top.fillStyle(0xffd35a, 1);
    top.fillTriangle(cx, cy - 5, cx - 4, cy + 4, cx + 4, cy + 4);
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
      .container(GAME_W / 2, mobile ? 154 : 138)
      .setDepth(32)
      .setVisible(false);
    this.bossBarTitle = this.glow(
      this.add
        .text(0, mobile ? -20 : -18, t().hud.custodianBossName, {
          fontFamily: FONT,
          fontSize: this.fs(12, 20),
          fontStyle: 'bold',
          color: '#ff6a5a',
        })
        .setOrigin(0.5),
      '#ff2e3d',
    );
    this.bossBarFill = this.add.graphics();
    this.bossBarHpText = this.add
      .text(0, mobile ? 20 : 15, '', {
        fontFamily: FONT,
        fontSize: this.fs(12, 20),
        color: '#ffd6d6',
      })
      .setOrigin(0.5);
    this.bossBarContainer.add([this.bossBarTitle, this.bossBarFill, this.bossBarHpText]);
  }

  private buildEscapeHud(mobile: boolean): void {
    this.escapeBarContainer = this.add
      .container(GAME_W / 2, mobile ? 154 : 138)
      .setDepth(32)
      .setVisible(false);
    this.escapeBarFill = this.add.graphics();
    this.escapeBarText = this.glow(
      this.add
        .text(0, -18, '', {
          fontFamily: FONT,
          fontSize: this.fs(13, 20),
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
        fontSize: this.fs(13, 20),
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
    const marginX = (cam.width - GAME_W) / 2;
    const marginY = (cam.height - GAME_H) / 2;
    const sx = (esc.zoneX - cam.worldView.x) * cam.zoom - marginX;
    const sy = (esc.zoneY - cam.worldView.y) * cam.zoom - marginY;
    if (sx >= 36 - marginX && sx <= GAME_W + marginX - 36 && sy >= 36 - marginY && sy <= GAME_H + marginY - 36) {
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
    const tx = cos > 0 ? (GAME_W + this.edges.right - padX - cx) / cos : cos < 0 ? (this.edges.left + padX - cx) / cos : Infinity;
    const ty = sin > 0 ? (GAME_H + this.edges.bottom - padYBot - cy) / sin : sin < 0 ? (this.edges.top + padYTop - cy) / sin : Infinity;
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
    this.radioBaseY = mobile ? GAME_H - 104 : GAME_H - 86;
    this.radioContainer = this.add.container(GAME_W / 2, this.radioBaseY).setAlpha(0).setVisible(false);
    // Agganciato il contenitore esterno: quello interno è mosso dalle animazioni
    this.pin(this.add.container(0, 0, [this.radioContainer]).setDepth(35), null, 'bottom');
    this.radioBg = this.add.graphics();
    this.radioTag = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: this.fs(13, 20),
        fontStyle: 'bold',
        color: CYAN_HEX,
      })
      .setOrigin(0, 0.5);
    this.radioText = this.add
      .text(0, 0, '', {
        fontFamily: FONT,
        fontSize: this.fs(14, 22),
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
    const mobile = isTouchDevice();
    const padX = 16;
    const tagPadX = 9;
    const gap = 12;

    this.radioTag.setText(tagLabel).setColor(style.hex);
    this.radioText.setScale(1).setWordWrapWidth(null).setText(message);

    const tagW = Math.ceil(this.radioTag.width + tagPadX * 2);
    const maxW = mobile ? 880 : 810;
    const maxTextW = maxW - 20 - padX * 2 - tagW - gap;
    if (mobile) {
      // Su mobile si va a capo invece di rimpicciolire il testo
      this.radioText.setWordWrapWidth(maxTextW);
    } else if (this.radioText.width > maxTextW) {
      this.radioText.setScale(maxTextW / this.radioText.width);
    }

    const contentW = tagW + gap + this.radioText.displayWidth;
    const h = mobile ? Math.max(46, this.radioText.height + 16) : 36;
    const totalW = Math.min(maxW, Math.max(320, Math.ceil(contentW + padX * 2)));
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
    const pillH = Math.min(h - 12, 34);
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

  // ------------------------------------------------------------ shared menu widgets
  /** Dimensione testo: valore desktop o valore mobile (dove il canvas viene rimpicciolito a ~0.5x). */
  private fs(desktop: number, mobile: number): string {
    return `${isTouchDevice() ? mobile : desktop}px`;
  }

  private addText(
    c: Phaser.GameObjects.Container,
    x: number,
    y: number,
    text: string,
    size: string,
    color: string,
    style: Phaser.Types.GameObjects.Text.TextStyle = {},
  ): Phaser.GameObjects.Text {
    const txt = this.add
      .text(x, y, text, { fontFamily: FONT, fontSize: size, color, align: 'center', ...style })
      .setOrigin(0.5);
    c.add(txt);
    return txt;
  }

  /** Pulsante unico per tutti i menu: mouse, touch, tastiera e gamepad (focus ring). */
  private makeButton(
    c: Phaser.GameObjects.Container,
    o: {
      x: number;
      y: number;
      w: number;
      h: number;
      label: string;
      color: number;
      onClick: () => void;
      size?: string;
      sub?: string;
      textHex?: string;
      fill?: number;
      hoverFill?: number;
    },
  ): { idx: number; box: Phaser.GameObjects.Container; txt: Phaser.GameObjects.Text; setColor: (color: number) => void } {
    const { x, y, w, h, onClick } = o;
    let color = o.color;
    const hexOf = (n: number) => '#' + n.toString(16).padStart(6, '0');
    const box = this.add.container(x, y);
    const bg = this.add.graphics();
    const draw = (hover: boolean) => {
      bg.clear();
      bg.fillStyle(hover ? (o.hoverFill ?? 0x123a52) : (o.fill ?? 0x0a2232), 0.96);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 8);
      bg.lineStyle(hover ? 2.5 : 1.8, color, hover ? 1 : 0.8);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 8);
    };
    draw(false);
    box.add(bg);
    const txt = this.addText(box, 0, o.sub ? -h * 0.15 : 0, touchLabel(o.label), o.size ?? this.fs(17, 26), o.textHex ?? hexOf(color), {
      fontStyle: 'bold',
    });
    if (o.sub) this.addText(box, 0, h * 0.24, o.sub, this.fs(14, 22), '#9fc8dc');
    const zone = this.add.zone(0, 0, w, h).setInteractive({ useHandCursor: true });
    const idx = this.registerFocusItem(x, y, w, h, draw, onClick);
    this.bindHoverFocus(zone, idx);
    zone.on('pointerout', () => {
      if (this.focusIndex !== idx) draw(false);
    });
    zone.on('pointerdown', onClick);
    box.add(zone);
    c.add(box);
    return {
      idx,
      box,
      txt,
      setColor: (next) => {
        color = next;
        txt.setColor(hexOf(next));
        draw(false);
      },
    };
  }

  /** Prepara una pagina del menu iniziale: pulisce la precedente e disegna sfondo e titolo. */
  private openStartPage(mode: 'hub' | 'campaigns' | 'roster' | 'upgrades' | 'test', title: string): Phaser.GameObjects.Container {
    this.overlay?.destroy();
    this.closeDomSaveJsonModal();
    this.saveModalOpen = false;
    this.clearFocusItems();
    this.startScreenMode = mode;
    if (!isCharacterUnlocked(this.selectedCharacterId)) this.selectedCharacterId = 'chief';
    const c = this.add.container(0, 0).setDepth(150);
    this.overlay = c;
    c.add(this.add.rectangle(VIEW_X, VIEW_Y, VIEW_MAX_W, VIEW_MAX_H, 0x020810, 0.94).setOrigin(0));
    const hub = mode === 'hub';
    this.glow(this.addText(c, GAME_W / 2, hub ? 104 : 56, title, hub ? this.fs(60, 68) : this.fs(38, 42), '#dff8ff'));
    return c;
  }

  // ------------------------------------------------------------ start screen (menu principale)
  private showStartOverlay(): void {
    const c = this.openStartPage('hub', 'CHIEF SURVIVORS');
    const save = getSave();
    const cx = GAME_W / 2;
    this.addText(c, cx, 164, t().collection.subtitle, this.fs(16, 22), '#8fd6f0');
    this.addText(
      c,
      cx,
      208,
      t().collection.recordsLine(save.credits, save.bestKills, fmtTime(save.bestSurvivalMs)),
      this.fs(15, 22),
      GOLD_HEX,
    );

    const campaigns = this.makeButton(c, {
      x: cx - 250,
      y: 336,
      w: 480,
      h: 140,
      label: t().collection.campaignsLabel,
      sub: t().collection.campaignsHint,
      color: CYAN,
      size: this.fs(32, 38),
      onClick: () => this.showCampaignSelect(),
    });
    this.makeButton(c, {
      x: cx + 250,
      y: 336,
      w: 480,
      h: 140,
      label: t().collection.upgradesBtn,
      sub: t().collection.creditsCount(save.credits),
      color: GOLD,
      size: this.fs(32, 38),
      onClick: () => this.showUpgradesScreen(),
    });
    this.makeButton(c, {
      x: cx - 250,
      y: 482,
      w: 480,
      h: 92,
      label: t().collection.indexBtn,
      color: 0x38f2b8,
      size: this.fs(20, 28),
      onClick: () => this.showIndexModal('hub'),
    });
    this.makeButton(c, {
      x: cx + 250,
      y: 482,
      w: 480,
      h: 92,
      label: t().collection.saveBtn,
      color: 0x8fd6f0,
      size: this.fs(20, 28),
      onClick: () => this.showSaveModal('hub'),
    });
    this.addText(c, cx, 578, isTouchDevice() ? t().start.controlsTouch : t().start.controls, this.fs(14, 22), '#8fd6f0');

    this.menuMusicBtnText = this.makeButton(c, {
      x: 190,
      y: 652,
      w: 270,
      h: 80,
      label: t().pause.musicOn,
      color: 0x8fd6f0,
      onClick: () => this.toggleMusic(),
    }).txt;
    this.refreshAudioLabel();

    if (isDevTestMode()) {
      this.makeButton(c, { x: cx - 145, y: 652, w: 270, h: 80, label: 'TEST (DEV)', color: GOLD, onClick: () => this.showTestPage() });
    }
    if (isNativeDesktop()) {
      this.makeButton(c, { x: cx + 145, y: 652, w: 270, h: 80, label: t().collection.quitBtn, color: 0xff7a6b, onClick: () => quitApp() });
    }
    if (canToggleWebFullscreen()) {
      this.makeButton(c, { x: 1090, y: 652, w: 270, h: 80, label: t().hud.fullscreen, color: 0x8fd6f0, onClick: () => toggleWebFullscreen() });
    }
    if (canOfferInstall()) {
      this.makeButton(c, { x: cx + 145, y: 652, w: 270, h: 80, label: t().install.menuBtn, color: 0x5dff7a, onClick: () => openInstallModal() });
    }
    this.attachFocusRing(c, campaigns.idx);
  }

  // ------------------------------------------------------------ campaign selection
  private showCampaignSelect(): void {
    const c = this.openStartPage('campaigns', t().collection.campaignsLabel);
    const save = getSave();
    this.addText(c, GAME_W / 2, 104, t().collection.campaignsSubtitle, this.fs(16, 22), '#8fd6f0');
    const toast = this.addText(c, GAME_W / 2, 580, '', this.fs(17, 24), '#ffb627', { fontStyle: 'bold' });

    const cw = 370;
    const ch = 400;
    const cy = 344;
    let focus = 0;
    CAMPAIGNS.forEach((camp, i) => {
      const playable = isCampaignPlayable(camp);
      const cx = GAME_W / 2 + (i - 1) * (cw + 24);
      const info = t().collection.campaigns[camp.id];
      const card = this.add.container(cx, cy);
      const bg = this.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        bg.fillStyle(playable ? (hover ? 0x0d283d : 0x071826) : 0x050b12, 0.96);
        bg.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 12);
        bg.lineStyle(hover ? 3.5 : 2, playable ? camp.accentColor : 0x4a5a68, hover ? 1 : 0.75);
        bg.strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 12);
        // Anello Halo stilizzato
        bg.lineStyle(9, camp.accentColor, playable ? 0.9 : 0.28);
        bg.strokeCircle(0, -86, 72);
        bg.lineStyle(2, 0xffffff, playable ? 0.4 : 0.1);
        bg.strokeCircle(0, -86, 62);
      };
      draw(false);
      card.add(bg);
      this.addText(card, 0, -86, String(i + 1), '64px', playable ? '#dff8ff' : '#5a6e80', { fontStyle: 'bold' });
      this.addText(card, 0, 38, info.name, this.fs(36, 42), playable ? camp.accentHex : '#7f93a3', { fontStyle: 'bold' });
      this.addText(card, 0, 82, info.subtitle, this.fs(17, 24), playable ? '#cfefff' : '#7f93a3');
      const done = save.completedCampaigns.includes(camp.id);
      const badge = !playable
        ? t().collection.comingSoon
        : done
          ? t().collection.completedBadge
          : camp.status === 'preview'
            ? t().collection.previewBadge
            : t().collection.playableBadge;
      this.addText(card, 0, 146, badge, this.fs(18, 26), !playable ? '#9bb0bf' : done ? GOLD_HEX : '#5dff7a', { fontStyle: 'bold' });

      const choose = () => {
        if (!playable) {
          toast.setText(t().collection.comingSoonToast(info.name));
          return;
        }
        this.selectedCampaignId = camp.id;
        sfx.playUpgradePick();
        this.showCharacterSelectOverlay();
      };
      const zone = this.add.zone(0, 0, cw, ch).setInteractive({ useHandCursor: true });
      const idx = this.registerFocusItem(cx, cy, cw, ch, draw, choose);
      if (playable && camp.id === this.selectedCampaignId) focus = idx;
      this.bindHoverFocus(zone, idx);
      zone.on('pointerdown', choose);
      card.add(zone);
      c.add(card);
    });

    this.makeButton(c, {
      x: GAME_W / 2,
      y: 654,
      w: 320,
      h: 80,
      label: t().collection.backBtn,
      color: CYAN,
      onClick: () => this.showStartOverlay(),
    });
    this.attachFocusRing(c, focus);
  }

  // ------------------------------------------------------------ permanent upgrades shop
  private showUpgradesScreen(status?: { text: string; hex: string }, focusBuy = false): void {
    const c = this.openStartPage('upgrades', t().shop.title);
    const credits = getSave().credits;
    this.addText(c, GAME_W / 2, 104, t().collection.creditsCount(credits), this.fs(22, 28), GOLD_HEX, { fontStyle: 'bold' });
    const detail = this.addText(c, GAME_W / 2, 576, '', this.fs(17, 24), '#cfefff');

    const cols = 4;
    const cw = 294;
    const ch = 196;
    let selFocus = 0;
    let buyIdx = 0;
    const redraws: (() => void)[] = [];
    let refreshBuy: () => void = () => {};

    const select = (id: MetaUpgradeId) => {
      if (this.selectedMetaId === id) return;
      this.selectedMetaId = id;
      detail.setText(t().shop.items[id].desc).setColor('#cfefff');
      redraws.forEach((r) => r());
      refreshBuy();
    };

    META_UPGRADES.forEach((def, i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, META_UPGRADES.length - row * cols);
      const cx = GAME_W / 2 + ((i % cols) - (inRow - 1) / 2) * (cw + 16);
      const cy = 238 + row * (ch + 20);
      const lvl = getMetaLevel(def.id);
      const cost = getMetaNextCost(def.id);
      const hex = '#' + def.color.toString(16).padStart(6, '0');
      const card = this.add.container(cx, cy);
      const bg = this.add.graphics();
      let hover = false;
      const draw = () => {
        const sel = this.selectedMetaId === def.id;
        bg.clear();
        bg.fillStyle(sel || hover ? 0x0d283d : 0x071826, 0.96);
        bg.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 10);
        bg.lineStyle(sel ? 3.5 : 1.8, def.color, sel ? 1 : 0.6);
        bg.strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 10);
        for (let k = 0; k < META_MAX_LEVEL; k++) {
          bg.fillStyle(k < lvl ? def.color : 0x23394a, 1);
          bg.fillRoundedRect(-cw / 2 + 20 + k * 28, 64, 22, 14, 3);
        }
      };
      redraws.push(draw);
      draw();
      card.add([bg, this.add.image(-cw / 2 + 44, -44, def.icon).setDisplaySize(56, 56)]);
      const left = { align: 'left', fontStyle: 'bold' };
      this.addText(card, -cw / 2 + 84, -62, t().shop.items[def.id].name, this.fs(22, 28), hex, left).setOrigin(0, 0.5);
      this.addText(card, -cw / 2 + 84, -26, t().shop.level(lvl, META_MAX_LEVEL), this.fs(16, 22), '#8fd6f0', left).setOrigin(0, 0.5);
      const now = formatMetaBonus(def, lvl);
      const effect = cost === null ? now : `${now} → ${formatMetaBonus(def, lvl + 1)}`;
      this.addText(card, -cw / 2 + 20, 26, effect, this.fs(20, 26), '#dff8ff', left).setOrigin(0, 0.5);
      this.addText(
        card,
        cw / 2 - 20,
        70,
        cost === null ? 'MAX' : `◆ ${cost}`,
        this.fs(20, 26),
        cost === null ? '#5dff7a' : credits >= cost ? GOLD_HEX : '#ff9d94',
        { fontStyle: 'bold' },
      ).setOrigin(1, 0.5);

      const zone = this.add.zone(0, 0, cw, ch).setInteractive({ useHandCursor: true });
      const idx = this.registerFocusItem(
        cx,
        cy,
        cw,
        ch,
        (focused) => {
          hover = focused;
          draw();
        },
        // Conferma da tastiera/gamepad: seleziona e passa direttamente ad ACQUISTA
        () => {
          select(def.id);
          this.setFocusIndex(buyIdx, true);
        },
        () => select(def.id),
      );
      if (def.id === this.selectedMetaId) selFocus = idx;
      this.bindHoverFocus(zone, idx);
      zone.on('pointerdown', () => {
        this.setFocusIndex(idx);
        select(def.id);
      });
      card.add(zone);
      c.add(card);
    });

    this.makeButton(c, {
      x: GAME_W / 2 - 290,
      y: 654,
      w: 300,
      h: 80,
      label: t().collection.backBtn,
      color: CYAN,
      onClick: () => this.showStartOverlay(),
    });
    const buy = this.makeButton(c, {
      x: GAME_W / 2 + 170,
      y: 654,
      w: 560,
      h: 80,
      label: '',
      color: GOLD,
      onClick: () => {
        const id = this.selectedMetaId;
        if (!buyMetaUpgrade(id)) return;
        sfx.playUpgradePick();
        this.showUpgradesScreen({ text: t().shop.bought(t().shop.items[id].name, getMetaLevel(id)), hex: '#5dff7a' }, true);
      },
    });
    buyIdx = buy.idx;
    refreshBuy = () => {
      const cost = getMetaNextCost(this.selectedMetaId);
      if (cost === null) {
        buy.txt.setText(t().shop.maxed);
        buy.setColor(0x5dff7a);
      } else if (credits < cost) {
        buy.txt.setText(t().shop.missing(cost - credits));
        buy.setColor(0x9a8f7a);
      } else {
        buy.txt.setText(t().shop.buyBtn(cost));
        buy.setColor(GOLD);
      }
    };
    refreshBuy();
    detail.setText(status?.text ?? t().shop.items[this.selectedMetaId].desc).setColor(status?.hex ?? '#cfefff');
    this.attachFocusRing(c, focusBuy ? buyIdx : selFocus);
  }

  // ------------------------------------------------------------ dev presets page
  private showTestPage(): void {
    const isIt = getLang() === 'it';
    const c = this.openStartPage('test', isIt ? 'AMBIENTI DI TEST (DEV)' : 'TEST PRESETS (DEV)');
    TEST_PRESETS.filter((p) => p.id !== 'normal').forEach((p, i) => {
      this.makeButton(c, {
        x: GAME_W / 2 + ((i % 5) - 2) * 248,
        y: 206 + Math.floor(i / 5) * 140,
        w: 236,
        h: 122,
        label: isIt ? p.labelIt : p.labelEn,
        sub: p.tag,
        color: p.color,
        size: this.fs(15, 19),
        onClick: () => this.dismissStart(p.id),
      });
    });
    this.makeButton(c, {
      x: GAME_W / 2,
      y: 654,
      w: 320,
      h: 80,
      label: t().collection.backBtn,
      color: CYAN,
      onClick: () => this.showStartOverlay(),
    });
    this.attachFocusRing(c, 0);
  }

  // ------------------------------------------------ dedicated character roster page
  private showCharacterSelectOverlay(): void {
    const c = this.openStartPage('roster', t().roster.title);
    const save = getSave();
    const unlockedCount = save.unlockedCharacters.filter((id) => CHARACTERS.some((ch) => ch.id === id)).length;
    this.addText(
      c,
      GAME_W / 2,
      102,
      `${t().roster.subtitle}   ·   ${t().roster.unlockedCount(unlockedCount, CHARACTERS.length)}`,
      this.fs(15, 22),
      '#8fd6f0',
    );
    const feedbackText = this.addText(c, GAME_W / 2, 586, '', this.fs(16, 22), '#ffb627', { fontStyle: 'bold' });

    const cardW = 392;
    const cardGap = 20;
    const cardH = 446;
    const cardY = 348;
    let initialFocusIdx = 0;

    CHARACTERS.forEach((ch, idx) => {
      const unlocked = isCharacterUnlocked(ch.id);
      const selected = unlocked && this.selectedCharacterId === ch.id;
      const cx = GAME_W / 2 + (idx - (CHARACTERS.length - 1) / 2) * (cardW + cardGap);
      const card = this.add.container(cx, cardY);
      const bg = this.add.graphics();
      const drawCard = (hover: boolean) => {
        const accent = unlocked ? ch.visorColor : 0x384452;
        bg.clear();
        bg.fillStyle(unlocked ? (selected || hover ? 0x0b2236 : 0x071522) : 0x04070c, 0.96);
        bg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 12);
        bg.lineStyle(selected ? 4 : 2, accent, selected || hover ? 1 : 0.55);
        bg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 12);
        bg.fillStyle(accent, 0.12);
        bg.fillCircle(0, -138, 58);
        bg.lineStyle(2, accent, 0.7);
        bg.strokeCircle(0, -138, 58);
      };
      drawCard(false);
      card.add(bg);

      const sKey = this.textures.exists(ch.spriteKey) ? ch.spriteKey : 'player';
      const srcImg = this.textures.get(sKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const portrait = this.add.image(0, -138, sKey).setScale(102 / srcImg.height);
      if (!unlocked) portrait.setTint(0x111720).setAlpha(0.58);
      card.add(portrait);

      const info = t().characters[ch.id];
      const badge = unlocked ? (selected ? t().roster.selectedBadge : t().roster.availableBadge) : t().roster.lockedBadge;
      this.addText(card, 0, -64, badge, this.fs(14, 19), unlocked ? (selected ? GOLD_HEX : '#8fd6f0') : '#ff7b6b', {
        fontStyle: 'bold',
      });
      this.addText(card, 0, -34, info.name, this.fs(24, 30), unlocked ? ch.visorHex : '#8d98a5', {
        fontStyle: 'bold',
      });
      this.addText(card, 0, -6, info.title, this.fs(14, 18), unlocked ? '#9fd8ee' : '#8d98a5');

      this.addText(
        card,
        0,
        26,
        `${t().roster.startingWeapon}: ${getItemName(ch.startingWeapon)}`,
        this.fs(14, 18),
        unlocked ? GOLD_HEX : '#8d98a5',
      );
      this.addText(
        card,
        0,
        54,
        `HP ${ch.baseStats.maxHp} · SHD ${ch.baseStats.maxShield} · VEL ${Math.round(ch.baseStats.speedMul * 100)}% · CRIT ${Math.round((BALANCE.player.critChance + ch.baseStats.critChanceBonus) * 100)}%`,
        this.fs(12, 16),
        unlocked ? '#cfefff' : '#8d98a5',
      );
      this.addText(card, 0, 78, `${t().roster.perkLabel}: ${info.perk}`, this.fs(14, 18), unlocked ? '#b8dceb' : '#8d98a5', {
        align: 'center',
        wordWrap: { width: cardW - 34 },
      }).setOrigin(0.5, 0);

      let activate: () => void;
      if (unlocked) {
        activate = () => {
          this.selectedCharacterId = ch.id;
          sfx.playUpgradePick();
          this.showCharacterSelectOverlay();
        };
      } else {
        const reqCamp = ch.unlockRequirement?.campaignId;
        const reqLabel = reqCamp === 'halo2' ? t().roster.unlockReqHalo2 : t().roster.unlockReqHalo1;
        const toastLabel = reqCamp === 'halo2' ? t().roster.lockedToastHalo2 : t().roster.lockedToast;
        const reqText = this.addText(
          card,
          0,
          186,
          `${t().roster.requirementPrefix}: ${reqLabel}`,
          this.fs(14, 18),
          '#ff9d94',
          { fontStyle: 'bold', wordWrap: { width: cardW - 30 } },
        );
        activate = () => {
          feedbackText.setText(toastLabel);
          this.tweens.killTweensOf(reqText);
          reqText.setScale(1.05);
          this.tweens.add({ targets: reqText, scale: 1, duration: 220, ease: 'Back.easeOut' });
        };
      }
      const hit = this.add.zone(0, 0, cardW, cardH).setInteractive({ useHandCursor: true });
      const focusIdx = this.registerFocusItem(cx, cardY, cardW, cardH, drawCard, activate);
      if (selected) initialFocusIdx = focusIdx;
      this.bindHoverFocus(hit, focusIdx);
      hit.on('pointerdown', activate);
      card.add(hit);
      c.add(card);
    });

    this.makeButton(c, {
      x: GAME_W / 2 - 240,
      y: 654,
      w: 300,
      h: 80,
      label: t().roster.backBtn,
      color: CYAN,
      onClick: () => this.showCampaignSelect(),
    });
    this.makeButton(c, {
      x: GAME_W / 2 + 170,
      y: 654,
      w: 480,
      h: 80,
      label: t().roster.deployBtn,
      color: getCharacter(this.selectedCharacterId).visorColor,
      size: this.fs(21, 30),
      onClick: () => this.dismissStart(),
    });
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
    c.add(this.add.rectangle(VIEW_X, VIEW_Y, VIEW_MAX_W, VIEW_MAX_H, 0x000814, 0.84).setOrigin(0));

    const pw = 900;
    const ph = 600;
    const panel = this.add.graphics();
    panel.fillStyle(0x06131f, 0.97);
    panel.fillRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    panel.lineStyle(2, CYAN, 0.85);
    panel.strokeRoundedRect(GAME_W / 2 - pw / 2, GAME_H / 2 - ph / 2, pw, ph, 12);
    c.add(panel);

    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, GAME_H / 2 - 250, t().saveModal.title, {
            fontFamily: FONT,
            fontSize: this.fs(32, 38),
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
      .text(GAME_W / 2, GAME_H / 2 - 130, formatStats(save), {
        fontFamily: FONT,
        fontSize: this.fs(20, 26),
        color: '#cfefff',
        lineSpacing: 10,
        align: 'center',
      })
      .setOrigin(0.5);
    c.add(statsText);

    const statusText = this.add
      .text(GAME_W / 2, GAME_H / 2 - 8, '', {
        fontFamily: FONT,
        fontSize: this.fs(17, 24),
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

    const makeModalBtn = (col: -1 | 1, row: 0 | 1, label: string, color: number, onClick: () => void) =>
      this.makeButton(c, { x: GAME_W / 2 + col * 212, y: GAME_H / 2 + 84 + row * 112, w: 408, h: 92, label, color, onClick });

    makeModalBtn(-1, 0, t().saveModal.saveLocalBtn, 0x5dff7a, () => {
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

    makeModalBtn(-1, 1, t().saveModal.exportBtn, GOLD, () => {
      const code = exportSaveCode();
      navigator.clipboard?.writeText?.(code).catch(() => {});
      popStatus(t().saveModal.exportCopied, '#5dff7a');
      this.openDomSaveJsonModal('export', code);
    });

    makeModalBtn(1, 1, t().saveModal.importBtn, CYAN, () => {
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

    makeModalBtn(1, 0, t().saveModal.closeBtn, 0x8fd6f0, () => this.closeSaveModal());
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
    closeInstallModal();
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
    c.add(this.add.rectangle(VIEW_X, VIEW_Y, VIEW_MAX_W, VIEW_MAX_H, 0x000814, 0.78).setOrigin(0));

    this.glow(this.addText(c, GAME_W / 2, 52, isIt ? 'AMBIENTI DI TEST & COMANDI DEV' : 'TEST PRESETS & DEV TOOLS', this.fs(26, 34), GOLD_HEX), GOLD_HEX);

    let slot = 0;
    const cell = (label: string, color: number, onClick: () => void, sub?: string) => {
      const i = slot++;
      return this.makeButton(c, {
        x: GAME_W / 2 + ((i % 6) - 2.5) * 208,
        y: 132 + Math.floor(i / 6) * 102,
        w: 200,
        h: 90,
        label,
        color,
        sub,
        size: this.fs(12, 16),
        onClick,
      });
    };
    for (const p of TEST_PRESETS) {
      cell(isIt ? p.labelIt : p.labelEn, p.color, () => {
        this.closeTestMenu(false);
        this.gs.startPreset(p.id);
      }, p.tag);
    }
    cell('+30s', CYAN, () => {
      this.closeTestMenu();
      this.gs.devSkipTime(30);
    });
    cell('LEVEL UP', 0x7fffff, () => {
      this.closeTestMenu();
      this.gs.devTriggerLevelUp();
    });
    cell('HUNTER', 0x42e858, () => {
      this.gs.devSpawnEnemy('hunter', 1);
      this.closeTestMenu();
    });
    cell('3× CARRIER', 0xc8f05a, () => {
      this.gs.devSpawnEnemy('floodCarrier', 3);
      this.closeTestMenu();
    });
    cell(isIt ? 'CASSA EVO' : 'EVO CHEST', GOLD, () => {
      this.gs.devSpawnChest();
      this.closeTestMenu();
    });
    const godLabel = () => (this.gs.godMode ? 'GOD: ON' : 'GOD: OFF');
    const godColor = () => (this.gs.godMode ? 0x5dff7a : 0xff7a6b);
    const godBtn = cell(godLabel(), godColor(), () => {
      this.gs.devToggleGodMode();
      godBtn.txt.setText(godLabel());
      godBtn.setColor(godColor());
    });
    const arbLabel = () => (isCharacterUnlocked('arbiter') ? 'ARBITER: ON' : 'ARBITER: OFF');
    const arbColor = () => (isCharacterUnlocked('arbiter') ? 0xc27bff : 0x8090a0);
    const arbBtn = cell(arbLabel(), arbColor(), () => {
      setCharacterUnlockedForDev('arbiter', !isCharacterUnlocked('arbiter'));
      arbBtn.txt.setText(arbLabel());
      arbBtn.setColor(arbColor());
    });
    const jhnLabel = () => (isCharacterUnlocked('johnson') ? 'JOHNSON: ON' : 'JOHNSON: OFF');
    const jhnColor = () => (isCharacterUnlocked('johnson') ? 0x6dff8e : 0x8090a0);
    const jhnBtn = cell(jhnLabel(), jhnColor(), () => {
      setCharacterUnlockedForDev('johnson', !isCharacterUnlocked('johnson'));
      jhnBtn.txt.setText(jhnLabel());
      jhnBtn.setColor(jhnColor());
    });
    cell(isIt ? 'VITTORIA TEST' : 'TEST VICTORY', 0x5dff7a, () => {
      this.closeTestMenu();
      this.gs.triggerVictory();
    });
    cell(isIt ? '+500 CREDITI' : '+500 CREDITS', GOLD, () => {
      addCredits(500);
      this.closeTestMenu();
    });
    this.makeButton(c, {
      x: GAME_W / 2,
      y: 666,
      w: 400,
      h: 80,
      label: isIt ? 'CHIUDI  [T / ESC]' : 'CLOSE  [T / ESC]',
      color: CYAN,
      onClick: () => this.closeTestMenu(),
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
    reroll?: LevelUpReroll,
  ): void {
    setTouchJoystickEnabled(false);
    this.levelUpChoices = choices;
    this.onPick = onPick;
    this.onAutoMedkit = onAutoMedkit;
    this.onSkip = onSkip;
    this.reroll = reroll;
    this.renderLevelUpOverlay(true);
  }

  private renderLevelUpOverlay(animate: boolean): void {
    this.overlay?.destroy();
    this.clearFocusItems();
    this.levelUpReadyAt = this.time.now + (animate ? 260 : 180);
    const choices = this.levelUpChoices;
    const c = this.add.container(0, 0).setDepth(100);
    this.overlay = c;
    c.add(this.add.rectangle(VIEW_X, VIEW_Y, VIEW_MAX_W, VIEW_MAX_H, 0x000814, 0.78).setOrigin(0));
    this.glow(this.addText(c, GAME_W / 2, 44, t().levelUp.title, this.fs(34, 38), '#dff8ff'));
    this.addText(
      c,
      GAME_W / 2,
      88,
      isTouchDevice() ? t().levelUp.subtitleTouch : t().levelUp.subtitle,
      this.fs(16, 22),
      '#8fd6f0',
    );

    const cw = 384;
    const ch = 478;
    const cy = 354;
    choices.forEach((choice, i) => {
      const cx = GAME_W / 2 + (i - (choices.length - 1) / 2) * 400;
      const card = this.add.container(cx, cy);
      const isEvo = Boolean(choice.evolution);
      const golden = isEvo || Boolean(choice.synergyReady);
      const borderCol = golden ? GOLD : choice.def.color;
      const bg = this.add.graphics();
      const draw = (hover: boolean) => {
        bg.clear();
        if (golden) {
          bg.lineStyle(hover ? 6 : 4, GOLD, hover ? 0.35 : 0.22);
          bg.strokeRoundedRect(-cw / 2 - 4, -ch / 2 - 4, cw + 8, ch + 8, 12);
        }
        bg.fillStyle(hover ? 0x0c2234 : isEvo ? 0x1a1506 : 0x081624, 0.97);
        bg.fillRoundedRect(-cw / 2, -ch / 2, cw, ch, 10);
        bg.lineStyle(hover ? 3 : 2, borderCol, hover ? 1 : 0.8);
        bg.strokeRoundedRect(-cw / 2, -ch / 2, cw, ch, 10);
        bg.fillStyle(borderCol, 0.12);
        bg.fillCircle(0, -138, 46);
        bg.lineStyle(2, borderCol, 0.8);
        bg.strokeCircle(0, -138, 46);
      };
      draw(false);
      const iconId: UpgradeIcon = choice.evolution ? choice.evolution.weaponId : choice.def.id;
      card.add([bg, this.add.image(0, -138, ICON_TEXTURE_KEYS[iconId]).setDisplaySize(60, 60)]);

      const arch = choice.archetype ? ARCHETYPE_COLORS[choice.archetype] : null;
      if (choice.archetype && arch) {
        this.addText(card, 0, -210, t().archetypes[choice.archetype].name, this.fs(16, 22), arch.hex, { fontStyle: 'bold' });
      }
      const colorHex = isEvo ? GOLD_HEX : '#' + choice.def.color.toString(16).padStart(6, '0');
      const wrap = { width: cw - 24 };
      this.addText(card, 0, -68, choice.def.name, this.fs(20, 23), colorHex, { fontStyle: 'bold', wordWrap: wrap });
      const isNew = choice.nextLevel === 1 && choice.def.id !== 'medkit' && !isEvo;
      const lvlText = isEvo
        ? t().levelUp.evolutionBadge
        : choice.def.id === 'medkit'
          ? t().levelUp.consumable
          : isNew
            ? t().levelUp.newBadge
            : t().levelUp.levelArrow(choice.nextLevel - 1, choice.nextLevel);
      this.addText(card, 0, -38, lvlText, this.fs(16, 22), isEvo || isNew ? GOLD_HEX : '#8fd6f0');

      // Descrizione e sinergie impilate: niente posizioni fisse, così i testi lunghi non si sovrappongono
      let ty = -16;
      const stack = (text: string, color: string, bold: boolean) => {
        const txt = this.addText(card, 0, ty, text, this.fs(17, 22), color, {
          fontStyle: bold ? 'bold' : 'normal',
          wordWrap: wrap,
        }).setOrigin(0.5, 0);
        ty += txt.height + 8;
      };
      stack(choice.def.desc(choice.nextLevel), '#cfefff', false);
      if (choice.setUnlockLabel && arch) stack(choice.setUnlockLabel, arch.hex, true);
      if (choice.synergyLabel) stack(choice.synergyLabel, choice.synergyReady ? GOLD_HEX : '#8fd6f0', false);
      if (!isTouchDevice()) this.addText(card, 0, ch / 2 - 24, `[ ${i + 1} ]`, '16px', '#8fd6f0');

      const hit = this.add.zone(0, 0, cw, ch).setInteractive({ useHandCursor: true });
      const cardFocusIdx = this.registerFocusItem(cx, cy, cw, ch, draw, () => this.pick(i, false));
      this.bindHoverFocus(hit, cardFocusIdx);
      hit.on('pointerdown', () => this.pick(i, false));
      card.add(hit);
      if (animate) {
        card.setAlpha(0).setY(cy + 40);
        this.tweens.add({ targets: card, alpha: 1, y: cy, duration: 250, delay: i * 70, ease: 'Back.easeOut' });
      }
      c.add(card);
    });

    const action = (x: number, w: number, label: string, color: number, textHex: string, fill: number, hoverFill: number, onClick: () => void) => {
      const { box } = this.makeButton(c, { x: GAME_W / 2 + x, y: 660, w, h: 82, label, color, textHex, fill, hoverFill, size: this.fs(16, 24), onClick });
      if (animate) {
        box.setAlpha(0);
        this.tweens.add({ targets: box, alpha: 1, duration: 220, delay: 160 });
      }
    };
    const touch = isTouchDevice();
    const med = Boolean(this.onAutoMedkit);
    const reroll = !med && this.reroll?.canChange(choices) ? this.reroll : undefined;
    const sideX = med ? 395 : reroll ? 349 : 175; // entro il pulsante schermo intero (HTML, in basso a destra)
    const sideW = med ? 240 : reroll ? 310 : 330;
    action(-sideX, sideW, touch ? t().levelUp.indexBtnTouch : t().levelUp.indexBtn, 0x38f2b8, '#c2ffea', 0x07241e, 0x0f3b32, () => {
      if (this.time.now < this.levelUpReadyAt) return;
      sfx.playUpgradePick();
      this.showIndexModal('levelUp');
    });
    if (med) {
      action(0, 520, touch ? t().levelUp.autoMedkitBtnTouch : t().levelUp.autoMedkitBtn, 0x5dff7a, '#b8ffcb', 0x082616, 0x104026, () =>
        this.enableAutoMedkit(false),
      );
    }
    if (reroll) {
      const left = reroll.left();
      if (left > 0) action(0, 360, t().levelUp.rerollBtn(left), 0xff8ad8, '#ffd9f2', 0x2a0f24, 0x4a1a40, () => this.rerollLevelUp());
      else action(0, 360, t().levelUp.rerollEmpty, 0x5d6b78, '#94a3b0', 0x0c1620, 0x14222e, () => {});
    }
    action(sideX, sideW, touch ? t().levelUp.skipBtnTouch : t().levelUp.skipBtn, 0xff8a7a, '#ffd6cf', 0x261012, 0x421a1e, () =>
      this.skipLevelUp(false),
    );
    this.attachFocusRing(c, 0, animate ? 220 : 0);
  }

  private rerollLevelUp(): void {
    // Vale anche da tastiera: due pressioni ravvicinate non devono consumare due risorteggi
    if (this.time.now < this.levelUpReadyAt) return;
    const r = this.reroll;
    if (!this.onPick || !r || r.left() <= 0 || !r.canChange(this.levelUpChoices)) return;
    this.levelUpChoices = r.roll(this.levelUpChoices);
    sfx.playUpgradePick();
    this.renderLevelUpOverlay(true);
  }

  private skipLevelUp(fromKeyboard = false): void {
    if (!fromKeyboard && this.time.now < this.levelUpReadyAt) return;
    if (!this.onSkip) return;
    this.clearFocusItems();
    const cb = this.onSkip;
    this.onPick = undefined;
    this.onAutoMedkit = undefined;
    this.onSkip = undefined;
    this.reroll = undefined;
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
    this.reroll = undefined;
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
    this.reroll = undefined;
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
    c.add(this.add.rectangle(VIEW_X, VIEW_Y, VIEW_MAX_W, VIEW_MAX_H, 0x05000a, 0.82).setOrigin(0));
    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, 150, t().gameOver.title, { fontFamily: FONT, fontSize: this.fs(56, 64), color: '#ff5a4a' })
          .setOrigin(0.5),
        '#ff5a4a',
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 222, stats.subtitle ?? t().gameOver.subtitle, {
          fontFamily: FONT,
          fontSize: this.fs(20, 26),
          color: '#ffb0a8',
        })
        .setOrigin(0.5),
    );
    c.add(
      this.add
        .text(
          GAME_W / 2,
          330,
          t().gameOver.stats(fmtTime(stats.time), stats.level, stats.kills),
          { fontFamily: FONT, fontSize: this.fs(22, 28), color: '#dff8ff', lineSpacing: 10 },
        )
        .setOrigin(0.5),
    );
    if (stats.creditsEarned && stats.creditsEarned > 0) {
      c.add(
        this.add
          .text(GAME_W / 2, 434, t().gameOver.creditsEarned(stats.creditsEarned), {
            fontFamily: FONT,
            fontSize: this.fs(20, 28),
            fontStyle: 'bold',
            color: GOLD_HEX,
          })
          .setOrigin(0.5),
      );
    }

    const makeEndBtn = (x: number, y: number, w: number, label: string, color: number, onClick: () => void) =>
      this.makeButton(c, { x, y, w, h: 92, label, color, size: this.fs(20, 28), onClick, textHex: '#dff8ff' });

    makeEndBtn(GAME_W / 2 - 195, 540, 370, t().gameOver.restart, CYAN, () => this.restartGame(false));
    makeEndBtn(GAME_W / 2 + 195, 540, 370, t().gameOver.menuBtn, GOLD, () => this.returnToCollectionMenu(false));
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
    c.add(this.add.rectangle(VIEW_X, VIEW_Y, VIEW_MAX_W, VIEW_MAX_H, 0x02120a, 0.84).setOrigin(0));
    c.add(
      this.glow(
        this.add
          .text(GAME_W / 2, 120, t().victory.title, { fontFamily: FONT, fontSize: this.fs(54, 60), color: '#5dff7a' })
          .setOrigin(0.5),
        '#28ff6a',
      ),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 190, this.gs.campaign.status === 'preview' ? t().victory.previewSubtitle : t().victory.subtitle, { fontFamily: FONT, fontSize: this.fs(20, 26), color: '#baffc9' })
        .setOrigin(0.5),
    );
    c.add(
      this.add
        .text(GAME_W / 2, 296, t().victory.stats(fmtTime(stats.time), stats.level, stats.kills), {
          fontFamily: FONT,
          fontSize: this.fs(22, 28),
          color: '#e8fff0',
          lineSpacing: 10,
        })
        .setOrigin(0.5),
    );

    let extraY = 396;
    if (stats.creditsEarned && stats.creditsEarned > 0) {
      c.add(
        this.add
          .text(GAME_W / 2, extraY, t().victory.creditsEarned(stats.creditsEarned), {
            fontFamily: FONT,
            fontSize: this.fs(20, 28),
            fontStyle: 'bold',
            color: GOLD_HEX,
          })
          .setOrigin(0.5),
      );
      extraY += 56;
    }

    if (stats.newlyUnlockedCharacters && stats.newlyUnlockedCharacters.length > 0) {
      const unlockNames = stats.newlyUnlockedCharacters.map((id) => t().characters[id].name).join(', ');
      const bannerBg = this.add.graphics();
      bannerBg.fillStyle(0x28173d, 0.94);
      bannerBg.fillRoundedRect(GAME_W / 2 - 370, extraY - 30, 740, 60, 8);
      bannerBg.lineStyle(2, GOLD, 0.95);
      bannerBg.strokeRoundedRect(GAME_W / 2 - 370, extraY - 30, 740, 60, 8);
      const bannerTxt = this.glow(
        this.add
          .text(GAME_W / 2, extraY, t().roster.unlockedVictoryBanner(unlockNames), {
            fontFamily: FONT,
            fontSize: this.fs(19, 26),
            fontStyle: 'bold',
            color: GOLD_HEX,
          })
          .setOrigin(0.5),
        GOLD_HEX,
      );
      c.add([bannerBg, bannerTxt]);
    }

    const makeVicBtn = (x: number, y: number, w: number, label: string, color: number, onClick: () => void) =>
      this.makeButton(c, { x, y, w, h: 92, label, color, size: this.fs(20, 28), onClick, textHex: '#e8fff0', fill: 0x092914, hoverFill: 0x104622 });

    makeVicBtn(GAME_W / 2 - 195, 570, 370, t().victory.replay, 0x5dff7a, () => this.restartGame(false));
    makeVicBtn(GAME_W / 2 + 195, 570, 370, t().victory.menuBtn, GOLD, () => this.returnToCollectionMenu(false));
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
    const bw = mobile ? 118 : 88;
    const bh = mobile ? 72 : 30;
    const c = this.add.container(344 + bw / 2, mobile ? 50 : 47).setDepth(32).setVisible(false);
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
        fontSize: this.fs(12, 21),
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
    c.add(this.add.rectangle(VIEW_X, VIEW_Y, VIEW_MAX_W, VIEW_MAX_H, 0x000814, 0.78).setOrigin(0));

    const desktop = isNativeDesktop();
    const cx = GAME_W / 2;
    const panel = this.add.graphics();
    panel.fillStyle(0x06131f, 0.97);
    panel.fillRoundedRect(cx - 460, 50, 920, desktop ? 640 : 550, 12);
    panel.lineStyle(2, CYAN, 0.85);
    panel.strokeRoundedRect(cx - 460, 50, 920, desktop ? 640 : 550, 12);
    c.add(panel);
    this.glow(this.addText(c, cx, 94, t().pause.title, this.fs(36, 42), '#dff8ff'));
    this.addText(c, cx, 140, t().hud.levelKills(this.gs.level, this.gs.kills), this.fs(16, 22), '#8fd6f0');

    const btn = (col: -1 | 0 | 1, y: number, label: string, color: number, onClick: () => void) =>
      this.makeButton(c, { x: cx + col * 218, y, w: col === 0 ? 856 : 420, h: 82, label, color, onClick }).txt;

    btn(0, 212, isTouchDevice() ? t().pause.resumeTouch : t().pause.resume, CYAN, () => this.resumeFromPause());
    btn(-1, 314, t().pause.indexBtn, 0x38f2b8, () => this.showIndexModal('pause'));
    btn(1, 314, t().pause.saveBtn, 0x7fffff, () => this.showSaveModal('pause'));
    this.pauseAudioBtnText = btn(-1, 416, t().pause.audioOn, 0x8fd6f0, () => this.toggleAudio());
    this.pauseMusicBtnText = btn(1, 416, t().pause.musicOn, 0x8fd6f0, () => this.toggleMusic());
    this.refreshAudioLabel();
    btn(-1, 518, t().pause.restart, 0xffd35a, () => this.restartFromPause());
    btn(1, 518, t().pause.menuBtn, 0xc27bff, () => {
      this.paused = false;
      this.indexModalOpen = false;
      this.clearFocusItems();
      this.pauseAudioBtnText = undefined;
      this.pauseMusicBtnText = undefined;
      this.overlay?.destroy();
      this.overlay = undefined;
      this.gs.returnToMenu();
    });
    if (desktop) btn(0, 620, t().pause.quitBtn, 0xff7a6b, () => quitApp());
    this.attachFocusRing(c, 0);
  }

  // ------------------------------------------------ INDICE a pagine: una pagina per archetipo
  private showIndexModal(returnTo: 'hub' | 'pause' | 'levelUp' = this.indexModalReturnTo, focusOn: 'prev' | 'next' = 'next'): void {
    this.overlay?.destroy();
    this.clearFocusItems();
    this.pauseAudioBtnText = undefined;
    this.pauseMusicBtnText = undefined;
    this.indexModalReturnTo = returnTo;
    this.indexModalOpen = true;
    const inRun = returnTo !== 'hub';
    if (!inRun) this.startScreenMode = 'index';

    const INDEX_COL = 0x38f2b8;
    const pages = GRIMOIRE_ARCHETYPES.length;
    const arch = GRIMOIRE_ARCHETYPES[this.indexPage];
    const archText = t().index.archetypes[arch.id];

    const c = this.add.container(0, 0).setDepth(160);
    this.overlay = c;
    c.add(this.add.rectangle(VIEW_X, VIEW_Y, VIEW_MAX_W, VIEW_MAX_H, 0x030b13, 0.98).setOrigin(0));
    this.glow(this.addText(c, 50, 52, t().index.title, this.fs(30, 34), '#dffef5', { fontStyle: 'bold' }), '#38f2b8').setOrigin(0, 0.5);

    const makeTab = (x: number, label: string, tab: 'evolutions' | 'archetypes') => {
      const on = this.indexTab === tab;
      this.makeButton(c, {
        x,
        y: 50,
        w: 370,
        h: 80,
        label,
        color: on ? INDEX_COL : 0x7f9caf,
        fill: on ? 0x103b38 : 0x071722,
        size: this.fs(17, 24),
        onClick: () => {
          if (on) return;
          this.indexTab = tab;
          sfx.playUpgradePick();
          this.showIndexModal(returnTo);
        },
      });
    };
    const activeCount = GRIMOIRE_EVOLUTIONS.filter((e) => e.status === 'active').length;
    makeTab(570, t().index.tabEvolutions(activeCount, GRIMOIRE_EVOLUTIONS.length), 'evolutions');
    makeTab(960, t().index.tabArchetypes(pages), 'archetypes');

    this.addText(c, 50, 116, archText.name, this.fs(24, 30), arch.hex, { fontStyle: 'bold' }).setOrigin(0, 0.5);
    const levelOf = (id: string) => (inRun ? (this.gs.upgradeLevels[id as WeaponId | PassiveId] ?? 0) : 0);

    if (this.indexTab === 'evolutions') {
      this.addText(c, 1230, 116, t().index.evoRule, this.fs(16, 22), '#8fd6f0').setOrigin(1, 0.5);
      arch.weapons.forEach((wId, i) => {
        const entry = GRIMOIRE_EVOLUTIONS.find((e) => e.weaponId === wId);
        if (entry) this.drawEvolutionCard(c, 50, 144 + i * 158, entry, arch.color, levelOf(entry.weaponId), levelOf(entry.passiveId), inRun);
      });
    } else {
      const owned = arch.weapons.filter((w) => levelOf(w) > 0).length;
      if (inRun) {
        this.addText(c, 1230, 116, t().index.ownedCount(owned, 3), this.fs(16, 22), owned > 0 ? '#5dff7a' : '#8fa6b8').setOrigin(1, 0.5);
      }
      arch.weapons.forEach((wId, i) => {
        const x = 50 + i * 400;
        const lv = levelOf(wId);
        const g = this.add.graphics();
        g.fillStyle(lv > 0 ? 0x0d2b20 : 0x071723, 0.96);
        g.fillRoundedRect(x, 150, 380, 140, 10);
        g.lineStyle(2, lv > 0 ? 0x5dff7a : arch.color, lv > 0 ? 1 : 0.6);
        g.strokeRoundedRect(x, 150, 380, 140, 10);
        c.add([g, this.add.image(x + 66, 220, GRIMOIRE_ICON_KEYS[wId]).setDisplaySize(80, 80)]);
        this.addText(c, x + 124, 220, getGrimoireItemName(wId), this.fs(18, 24), lv > 0 ? '#5dff7a' : '#dff2fb', {
          align: 'left',
          fontStyle: 'bold',
          wordWrap: { width: 244 },
        }).setOrigin(0, 0.5);
      });
      const tierRow = (y: number, tag: string, desc: string, on: boolean) => {
        const g = this.add.graphics();
        g.fillStyle(on ? arch.color : 0x071723, on ? 0.18 : 0.96);
        g.fillRoundedRect(50, y, 1180, 130, 10);
        g.lineStyle(on ? 3 : 1.5, arch.color, on ? 1 : 0.45);
        g.strokeRoundedRect(50, y, 1180, 130, 10);
        c.add(g);
        this.addText(c, 120, y + 65, tag, this.fs(30, 36), on ? '#ffffff' : arch.hex, { fontStyle: 'bold' });
        this.addText(c, 196, y + 65, desc, this.fs(20, 26), on ? '#f0fbff' : '#cfe2ed', {
          align: 'left',
          wordWrap: { width: 1010 },
        }).setOrigin(0, 0.5);
      };
      tierRow(310, t().index.tier2Label, archText.tier2, owned >= 2);
      tierRow(460, t().index.tier3Label, archText.tier3, owned >= 3);
    }

    const fy = 660;
    this.makeButton(c, {
      x: 200,
      y: fy,
      w: 300,
      h: 80,
      label: returnTo === 'hub' ? t().index.backHubBtn : returnTo === 'levelUp' ? t().index.backLevelUpBtn : t().index.backBtn,
      color: CYAN,
      onClick: () => this.closeIndexModal(),
    });
    const prev = this.makeButton(c, { x: 500, y: fy, w: 130, h: 80, label: '◀', color: INDEX_COL, size: this.fs(26, 34), onClick: () => this.flipIndexPage(-1) });
    this.addText(c, 730, fy, `${this.indexPage + 1}/${pages} · ${archText.name}`, this.fs(20, 26), arch.hex, { fontStyle: 'bold' });
    const next = this.makeButton(c, { x: 960, y: fy, w: 130, h: 80, label: '▶', color: INDEX_COL, size: this.fs(26, 34), onClick: () => this.flipIndexPage(1) });
    this.attachFocusRing(c, focusOn === 'prev' ? prev.idx : next.idx);
  }

  /** Scheda evoluzione a tutta larghezza: arma + passivo = evoluzione, con descrizione sempre visibile. */
  private drawEvolutionCard(
    c: Phaser.GameObjects.Container,
    x: number,
    y: number,
    entry: (typeof GRIMOIRE_EVOLUTIONS)[number],
    accent: number,
    wLv: number,
    pLv: number,
    inRun: boolean,
  ): void {
    const w = 1180;
    const h = 146;
    const isActive = entry.status === 'active';
    const evolved = inRun && isActive && Boolean(this.gs.evolvedWeapons[entry.weaponId as WeaponId]);
    const req = BALANCE.upgrades.evolutionRequirements;
    const ready = isActive && !evolved && wLv >= req.weaponLevel && pLv >= req.passiveLevel;

    const card = this.add.container(x, y);
    const g = this.add.graphics();
    g.fillStyle(evolved ? 0x1e1909 : ready ? 0x0a2417 : 0x081a28, 0.96);
    g.fillRoundedRect(0, 0, w, h, 10);
    g.lineStyle(evolved || ready ? 3 : 1.5, evolved ? GOLD : ready ? 0x5dff7a : 0x2c5268, 1);
    g.strokeRoundedRect(0, 0, w, h, 10);
    g.fillStyle(accent, 0.95);
    g.fillRect(0, 10, 6, h - 20);
    card.add(g);

    const iconBox = (bx: number, key: string, lv: number, pill: string) => {
      g.fillStyle(0x040d15, 0.95);
      g.fillRoundedRect(bx - 44, h / 2 - 44, 88, 88, 8);
      g.lineStyle(lv > 0 ? 2.5 : 1.2, lv > 0 ? 0x5dff7a : 0x294456, 1);
      g.strokeRoundedRect(bx - 44, h / 2 - 44, 88, 88, 8);
      card.add(this.add.image(bx, h / 2, key).setDisplaySize(68, 68));
      if (lv > 0) {
        this.addText(card, bx + 44, h / 2 + 46, pill, this.fs(15, 22), pill === '★' ? GOLD_HEX : '#5dff7a', {
          fontStyle: 'bold',
          backgroundColor: '#040c14',
          padding: { x: 4, y: 0 },
        }).setOrigin(1, 1);
      }
    };
    iconBox(70, GRIMOIRE_ICON_KEYS[entry.weaponId], wLv, evolved ? '★' : wLv >= 5 ? 'MAX' : `L${wLv}`);
    this.addText(card, 134, h / 2, '+', '30px', '#8fd6f0', { fontStyle: 'bold' });
    iconBox(198, GRIMOIRE_ICON_KEYS[entry.passiveId], pLv, `L${pLv}`);

    const tx = 268;
    // Il prefisso "EVOLUZIONE:" qui è ridondante
    const desc = getGrimoireEvoDesc(entry.weaponId).replace(/^[^:]{1,12}: /, '');
    const left = { align: 'left' };
    this.addText(card, tx, 28, getGrimoireEvoName(entry.weaponId), this.fs(22, 28), GOLD_HEX, { align: 'left', fontStyle: 'bold' }).setOrigin(0, 0.5);
    this.addText(
      card,
      tx,
      60,
      `${getGrimoireItemName(entry.weaponId)} + ${getGrimoireItemName(entry.passiveId)}`,
      this.fs(16, 22),
      '#8fd6f0',
      left,
    ).setOrigin(0, 0.5);
    this.addText(card, tx, 80, desc.charAt(0).toUpperCase() + desc.slice(1), this.fs(18, 24), '#dbeef7', {
      align: 'left',
      wordWrap: { width: w - tx - 20 },
    }).setOrigin(0, 0);

    if (evolved || ready || !isActive) {
      this.addText(
        card,
        w - 20,
        28,
        evolved ? t().index.badgeEvolved : ready ? t().index.badgeReady : t().index.badgeComingSoon,
        this.fs(16, 22),
        evolved ? GOLD_HEX : ready ? '#5dff7a' : '#9bb3c4',
        { fontStyle: 'bold' },
      ).setOrigin(1, 0.5);
    }
    c.add(card);
  }

  /** Cambia pagina dell'Indice; con `crossTabs` (LB/RB) a fine scheda passa all'altra. */
  private flipIndexPage(dir: 1 | -1, crossTabs = false): void {
    const pages = GRIMOIRE_ARCHETYPES.length;
    const raw = this.indexPage + dir;
    if (crossTabs && (raw < 0 || raw >= pages)) {
      this.indexTab = this.indexTab === 'evolutions' ? 'archetypes' : 'evolutions';
    }
    this.indexPage = (raw + pages) % pages;
    this.indexSwipeStart = null;
    sfx.playUiMove();
    this.showIndexModal(this.indexModalReturnTo, dir < 0 ? 'prev' : 'next');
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
      this.pauseAudioBtnText.setText(touchLabel(muted ? t().pause.audioMuted : t().pause.audioOn));
      this.pauseAudioBtnText.setColor(muted ? '#ff7a6b' : '#8fd6f0');
    }
    for (const txt of [this.pauseMusicBtnText, this.menuMusicBtnText]) {
      if (!txt?.active) continue;
      txt.setText(touchLabel(musicMuted ? t().pause.musicOff : t().pause.musicOn));
      txt.setColor(musicMuted ? '#ff7a6b' : '#8fd6f0');
      txt.setAlpha(muted ? 0.55 : 1);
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
      this.startScreenBack();
      return;
    }
    if (!this.gameOverActive && !this.onPick && !this.testMenuOpen) {
      this.togglePause();
    }
  }

  /** Risale di un livello nelle schermate iniziali: personaggi -> campagne -> menu. */
  private startScreenBack(): void {
    if (this.startScreenMode === 'save') this.closeSaveModal();
    else if (this.startScreenMode === 'roster') this.showCampaignSelect();
    else if (this.startScreenMode !== 'hub') this.showStartOverlay();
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
        this.flipIndexPage(action === 'tabNext' ? 1 : -1, true);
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
        this.startScreenBack();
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
      } else if (action === 'tabNext') {
        this.rerollLevelUp();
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
    if (this.indexModalOpen) {
      if (ev.key === 'Escape' || ev.key === 'i' || ev.key === 'I') this.closeIndexModal();
      else if (ev.key === 'ArrowLeft') this.flipIndexPage(-1);
      else if (ev.key === 'ArrowRight') this.flipIndexPage(1);
      else if (ev.key === 'ArrowUp') this.moveFocusDir('up');
      else if (ev.key === 'ArrowDown') this.moveFocusDir('down');
      else if (ev.key === 'Enter' || ev.key === ' ') this.activateFocused();
      return;
    }
    if (this.paused) {
      if (this.saveModalOpen) {
        if (ev.key === 'Escape') this.closeSaveModal();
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
      const arrows: Record<string, NavDir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      if (arrows[ev.key]) this.moveFocusDir(arrows[ev.key]);
      else if (ev.key === 'Escape') this.startScreenBack();
      else if (ev.key === 'Enter' || ev.key === ' ') this.activateFocused();
      else if ((ev.key === 'i' || ev.key === 'I') && this.startScreenMode === 'hub') this.showIndexModal('hub');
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
      if (ev.key === 'r' || ev.key === 'R') {
        this.rerollLevelUp();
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
