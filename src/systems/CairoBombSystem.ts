import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';

const BOMB_COLOR = 0xd96bff;
const AIRLOCK_COLOR = 0x58ff7a;
const TETHER_COLOR = 0x7ce6ff;

type BombState = 'idle' | 'pickup' | 'escort' | 'launching';

/**
 * Obiettivo della Stazione Cairo (apertura Halo 2):
 * 1. Compare la Bomba Antimateria Covenant: il giocatore la raggiunge per agganciarla.
 * 2. Porta la bomba al portellone dell'hangar aperto e resta dentro 1.5s per espellerla.
 * 3. Scambio radio celebre Lord Hood -> Master Chief ("Signore, rimando ai Covenant la loro bomba"),
 *    lancio nello spazio, esplosione orbitale che spazza via i nemici e passaggio a Nuova Mombasa.
 */
export class CairoBombSystem {
  private scene: GameScene;
  private groundGfx: Phaser.GameObjects.Graphics;
  private auraGfx: Phaser.GameObjects.Graphics;
  private worldLabel: Phaser.GameObjects.Text;
  private bombSprite?: Phaser.GameObjects.Image;
  private state: BombState = 'idle';
  private bombX = 0;
  private bombY = 0;
  private airlockX = 0;
  private airlockY = 0;
  private holdMs = 0;
  private launchTimer = 0;
  private launchAngle = -Math.PI / 2;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.groundGfx = scene.add.graphics().setDepth(4);
    this.auraGfx = scene.add.graphics().setDepth(12);
    this.worldLabel = scene.add
      .text(0, 0, '', {
        fontFamily: 'Consolas, "Courier New", monospace',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#f2c8ff',
        stroke: '#160624',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(13)
      .setVisible(false);
  }

  start(): void {
    if (this.state !== 'idle') return;
    const cfg = BALANCE.cairoBomb;
    const angle = Math.random() * Math.PI * 2;
    this.bombX = this.scene.player.x + Math.cos(angle) * cfg.spawnDist;
    this.bombY = this.scene.player.y + Math.sin(angle) * cfg.spawnDist;
    this.holdMs = 0;
    this.state = 'pickup';

    this.bombSprite?.destroy();
    this.bombSprite = this.scene.add.image(this.bombX, this.bombY, 'cairoBomb').setDepth(8);
    this.bombSprite.setScale(54 / this.bombSprite.height);

    sfx.playAlarmPulse();
    this.scene.spawnRingBurst(this.bombX, this.bombY, BOMB_COLOR, 2);
  }

  hideOnEnd(): void {
    this.state = 'idle';
    this.groundGfx.clear();
    this.auraGfx.clear();
    this.worldLabel.setVisible(false);
    this.bombSprite?.destroy();
    this.bombSprite = undefined;
  }

  getRadarTarget(): { x: number; y: number; color: number } | null {
    if (this.state === 'pickup') return { x: this.bombX, y: this.bombY, color: BOMB_COLOR };
    if (this.state === 'escort') return { x: this.airlockX, y: this.airlockY, color: AIRLOCK_COLOR };
    return null;
  }

  getObjectiveBar(): { hp: number; maxHp: number; name: string; shielded?: boolean } | null {
    if (this.state === 'idle') return null;
    if (this.state === 'pickup') return { hp: 0, maxHp: 2, name: t().hud.cairoObjPickup, shielded: true };
    if (this.state === 'escort') return { hp: 1, maxHp: 2, name: t().hud.cairoObjEscort, shielded: true };
    return { hp: 2, maxHp: 2, name: t().hud.cairoObjLaunching, shielded: true };
  }

  update(dt: number, dms: number): void {
    if (this.state === 'idle') return;
    this.groundGfx.clear();
    this.auraGfx.clear();

    const cfg = BALANCE.cairoBomb;
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const pulse = 0.5 + 0.5 * Math.sin(this.scene.elapsed / 180);

    if (this.state === 'pickup') {
      let dist = Math.hypot(px - this.bombX, py - this.bombY);
      // Garanzia anti-blocco: se il giocatore si allontana troppo, riposiziona la bomba
      if (dist > cfg.relocatePickupDist) {
        const a = Math.random() * Math.PI * 2;
        this.bombX = px + Math.cos(a) * 300;
        this.bombY = py + Math.sin(a) * 300;
        dist = 300;
      }

      const bob = Math.sin(this.scene.elapsed / 220) * 4;
      this.bombSprite?.setPosition(this.bombX, this.bombY + bob);

      const g = this.groundGfx;
      g.fillStyle(BOMB_COLOR, 0.1 + 0.08 * pulse);
      g.fillCircle(this.bombX, this.bombY, cfg.pickupRadius);
      g.lineStyle(3, BOMB_COLOR, 0.65 + 0.35 * pulse);
      g.strokeCircle(this.bombX, this.bombY, cfg.pickupRadius);
      g.lineStyle(2, 0xffffff, 0.45 * pulse);
      g.strokeCircle(this.bombX, this.bombY, cfg.pickupRadius * 0.62);

      this.worldLabel
        .setText(t().hud.cairoBombWorld)
        .setColor('#f2c8ff')
        .setPosition(this.bombX, this.bombY - cfg.pickupRadius - 14)
        .setVisible(true);

      if (dist > 180) {
        this.drawGuideChevron(px, py, this.bombX, this.bombY, BOMB_COLOR, pulse);
      }

      if (dist <= cfg.pickupRadius) {
        this.state = 'escort';
        this.holdMs = 0;
        const a = Math.random() * Math.PI * 2;
        this.airlockX = px + Math.cos(a) * cfg.airlockDist;
        this.airlockY = py + Math.sin(a) * cfg.airlockDist;
        sfx.playPickup('shieldCell');
        this.scene.spawnRingBurst(px, py, BOMB_COLOR, 2);
      }
      return;
    }

    if (this.state === 'escort') {
      // La bomba segue fluidamente il giocatore legata da un cavo energetico
      const followAngle = Math.atan2(this.bombY - py, this.bombX - px);
      const tx = px + Math.cos(followAngle) * 46;
      const ty = py + Math.sin(followAngle) * 46;
      const lerp = 1 - Math.exp(-9 * dt);
      this.bombX = Phaser.Math.Linear(this.bombX, tx, lerp);
      this.bombY = Phaser.Math.Linear(this.bombY, ty, lerp);
      this.bombSprite?.setPosition(this.bombX, this.bombY - 4 + Math.sin(this.scene.elapsed / 140) * 3);

      this.auraGfx.lineStyle(3, TETHER_COLOR, 0.65);
      this.auraGfx.lineBetween(px, py, this.bombX, this.bombY);
      this.auraGfx.lineStyle(1.5, BOMB_COLOR, 0.85);
      this.auraGfx.lineBetween(px, py, this.bombX, this.bombY);

      let dist = Math.hypot(px - this.airlockX, py - this.airlockY);
      if (dist > cfg.relocateAirlockDist) {
        const a = Math.random() * Math.PI * 2;
        this.airlockX = px + Math.cos(a) * cfg.airlockDist;
        this.airlockY = py + Math.sin(a) * cfg.airlockDist;
        dist = cfg.airlockDist;
      }

      const inside = dist <= cfg.airlockRadius;
      if (inside) {
        this.holdMs = Math.min(cfg.holdMs, this.holdMs + dms);
      } else {
        this.holdMs = Math.max(0, this.holdMs - dms * 0.5);
      }

      this.drawAirlockBay(pulse, inside);

      if (dist > 220) {
        this.drawGuideChevron(px, py, this.airlockX, this.airlockY, AIRLOCK_COLOR, pulse);
      }

      if (this.holdMs >= cfg.holdMs) {
        this.state = 'launching';
        this.launchTimer = cfg.launchDurationSec;
        this.launchAngle = -Math.PI / 2;
        this.worldLabel.setVisible(false);
        sfx.playRocketLaunch();
        this.scene.cameras.main.shake(200, 0.007);
        this.scene.hud().showRadioMessage('hood', t().radio.lines.cairoHoodAsk, 2600, false);
        this.scene.hud().showRadioMessage('chief', t().radio.lines.cairoChiefBomb, 3600, true);
      }
      return;
    }

    if (this.state === 'launching') {
      this.launchTimer -= dt;
      const k = 1 - Math.max(0, this.launchTimer) / cfg.launchDurationSec;
      const speed = 260 + k * 780;
      const prevX = this.bombX;
      const prevY = this.bombY;
      this.bombX += Math.cos(this.launchAngle) * speed * dt;
      this.bombY += Math.sin(this.launchAngle) * speed * dt;
      this.bombSprite?.setPosition(this.bombX, this.bombY).setScale((54 / (this.bombSprite.height || 54)) * (1 - k * 0.45));

      this.drawAirlockBay(pulse, true);
      this.auraGfx.lineStyle(12 * (1 - k * 0.4), BOMB_COLOR, 0.55);
      this.auraGfx.lineBetween(prevX, prevY, this.bombX, this.bombY + 60);
      this.auraGfx.lineStyle(4, 0xffffff, 0.9);
      this.auraGfx.lineBetween(prevX, prevY, this.bombX, this.bombY + 34);

      if (this.launchTimer <= 0) {
        const bx = this.bombX;
        const by = this.bombY;
        this.hideOnEnd();
        sfx.playExplosion();
        this.scene.cameras.main.flash(420, 215, 165, 255);
        this.scene.cameras.main.shake(460, 0.015);
        this.scene.spawnRingBurst(bx, by, BOMB_COLOR, 4);
        this.scene.spawnShardBurst(bx, by, [BOMB_COLOR, 0x4fd8ff, 0xffffff], 36);
        this.scene.onCairoBombDetonated();
      }
    }
  }

  private drawAirlockBay(pulse: number, inside: boolean): void {
    const cfg = BALANCE.cairoBomb;
    const g = this.groundGfx;
    const x = this.airlockX;
    const y = this.airlockY;
    const r = cfg.airlockRadius;

    // Portellone aperto sullo spazio profondo + stelle
    const bw = r * 1.45;
    const bh = r * 1.15;
    g.fillStyle(0x03060d, 0.95);
    g.fillRoundedRect(x - bw / 2, y - bh / 2, bw, bh, 12);
    g.fillStyle(0xffffff, 0.85);
    for (let i = 0; i < 9; i++) {
      const sx = x - bw * 0.4 + ((i * 53) % Math.floor(bw * 0.8));
      const sy = y - bh * 0.38 + ((i * 37) % Math.floor(bh * 0.76));
      g.fillCircle(sx, sy, i % 3 === 0 ? 1.8 : 1.1);
    }

    // Cornice giallo-nera di cautela UNSC
    g.lineStyle(5, 0xffc83b, 0.78);
    g.strokeRoundedRect(x - bw / 2, y - bh / 2, bw, bh, 12);

    // Cerchio d'espulsione verde/ciano + arco caricamento
    g.fillStyle(AIRLOCK_COLOR, inside ? 0.2 + 0.08 * pulse : 0.08 + 0.04 * pulse);
    g.fillCircle(x, y, r);
    g.lineStyle(3, AIRLOCK_COLOR, inside ? 0.98 : 0.65 + 0.28 * pulse);
    g.strokeCircle(x, y, r);

    const progress = Phaser.Math.Clamp(this.holdMs / cfg.holdMs, 0, 1);
    if (progress > 0) {
      g.lineStyle(7, 0xd8ffe0, 0.98);
      g.beginPath();
      g.arc(x, y, r - 8, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      g.strokePath();
    }

    this.worldLabel
      .setText(t().hud.cairoAirlockWorld)
      .setColor(inside ? '#ffffff' : '#9dffb8')
      .setPosition(x, y - r - 18)
      .setVisible(true);
  }

  private drawGuideChevron(px: number, py: number, tx: number, ty: number, color: number, pulse: number): void {
    const a = Math.atan2(ty - py, tx - px);
    const r = 74;
    const tipX = px + Math.cos(a) * (r + 15);
    const tipY = py + Math.sin(a) * (r + 15);
    const lx = px + Math.cos(a - 0.16) * r;
    const ly = py + Math.sin(a - 0.16) * r;
    const rx = px + Math.cos(a + 0.16) * r;
    const ry = py + Math.sin(a + 0.16) * r;
    this.auraGfx.fillStyle(color, 0.55 + 0.35 * pulse);
    this.auraGfx.fillTriangle(tipX, tipY, lx, ly, rx, ry);
  }
}
