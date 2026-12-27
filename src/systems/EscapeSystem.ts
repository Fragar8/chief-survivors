import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE, type EnemyTypeKey } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';

const FONT = "Consolas, 'Lucida Console', 'Courier New', monospace";

export interface EscapeHudState {
  active: boolean;
  completed: boolean;
  failed: boolean;
  remainingMs: number;
  durationMs: number;
  zoneX: number;
  zoneY: number;
  radius: number;
  holdMs: number;
  holdDurationMs: number;
  insideZone: boolean;
  distancePx: number;
}

/**
 * Gestisce la sequenza finale di Fuga ed Estrazione attivata subito dopo la sconfitta del Custode:
 * - Conto alla rovescia di emergenza di 45s (`BALANCE.escape.durationMs`).
 * - Overlay rosso pulsante + scintille arancioni/rosse + messaggio radio `(ALLARME)`.
 * - Spawn continuo e fitto di Flood e droni Sentinel.
 * - Cerchio verde luminoso piazzato a distanza fissa (`extractDistance`): restando dentro 2s
 *   continui si vince (`triggerVictory`); se il timer arriva a 0 scatta il Game Over (`triggerEscapeTimeout`).
 */
export class EscapeSystem {
  private scene: GameScene;
  private zoneGfx: Phaser.GameObjects.Graphics;
  private zoneLabel: Phaser.GameObjects.Text;

  private active = false;
  private completed = false;
  private failed = false;
  private remainingMs = BALANCE.escape.durationMs;
  private zoneX = 0;
  private zoneY = 0;
  private holdMs = 0;
  private spawnCd = 0;
  private alarmCd = 0;
  private pulsePhase = 0;
  private insideZone = false;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.zoneGfx = scene.add.graphics().setDepth(4);
    this.zoneLabel = scene.add
      .text(0, 0, t().hud.extractionZoneWorld, {
        fontFamily: FONT,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#8dffac',
        stroke: '#041c0b',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 1)
      .setDepth(5)
      .setVisible(false);
  }

  /** Avvia l'emergenza: piazza il cerchio d'estrazione a distanza casuale dal punto di morte del boss. */
  start(originX: number, originY: number): void {
    if (this.active || this.completed || this.failed) return;
    const cfg = BALANCE.escape;
    this.active = true;
    this.remainingMs = cfg.durationMs;
    this.holdMs = 0;
    this.spawnCd = 350;
    this.alarmCd = 1500;
    this.pulsePhase = 0;
    this.insideZone = false;

    const a = Math.random() * Math.PI * 2;
    this.zoneX = originX + Math.cos(a) * cfg.extractDistance;
    this.zoneY = originY + Math.sin(a) * cfg.extractDistance;

    this.scene.atmosphere.setEmergencyPulse(true);
    this.scene.hud().showRadioMessage('alarm', t().radio.lines.reactorCritical, 5500, false);
    sfx.playAlarmPulse();

    // Immediate dense burst of Flood + Sentinel drones around the player
    for (let i = 0; i < cfg.initialBurst; i++) {
      this.scene.spawnEnemy(this.sampleEnemyKind());
    }

    this.zoneLabel
      .setPosition(this.zoneX, this.zoneY - cfg.extractRadius - 18)
      .setText(t().hud.extractionZoneWorld)
      .setVisible(true);
    this.drawZone(false);
  }

  /** Aggiorna timer, beep d'allarme, spawn fitto e verifica permanenza di 2s nel cerchio verde. */
  update(dt: number, dms: number): void {
    if (!this.active) return;
    const cfg = BALANCE.escape;
    this.pulsePhase += dt;

    this.remainingMs = Math.max(0, this.remainingMs - dms);

    // Periodic emergency klaxon beep (tightens under 10s)
    this.alarmCd -= dms;
    if (this.alarmCd <= 0) {
      sfx.playAlarmPulse();
      this.alarmCd = this.remainingMs <= 10000 ? 1000 : 2500;
    }

    // Dense spawning of Flood & Sentinel drones
    this.spawnCd -= dms;
    if (this.spawnCd <= 0) {
      this.spawnCd = cfg.spawnIntervalMs;
      for (let i = 0; i < cfg.spawnBatch; i++) {
        this.scene.spawnEnemy(this.sampleEnemyKind());
      }
    }

    // Check extraction zone hold
    const dist = Math.hypot(this.scene.player.x - this.zoneX, this.scene.player.y - this.zoneY);
    const inside = dist <= cfg.extractRadius;
    this.insideZone = inside;
    if (inside) {
      this.holdMs = Math.min(cfg.holdDurationMs, this.holdMs + dms);
      if (this.holdMs >= cfg.holdDurationMs) {
        this.completed = true;
        this.active = false;
        this.drawZone(true);
        this.scene.triggerVictory();
        return;
      }
    } else {
      this.holdMs = 0;
    }

    // Check timeout defeat
    if (this.remainingMs <= 0) {
      this.failed = true;
      this.active = false;
      this.scene.triggerEscapeTimeout();
      return;
    }

    this.drawZone(inside);
  }

  private drawZone(inside: boolean): void {
    const cfg = BALANCE.escape;
    const R = cfg.extractRadius;
    const x = this.zoneX;
    const y = this.zoneY;
    const pulse = 0.5 + 0.5 * Math.sin(this.pulsePhase * 4.5);

    const g = this.zoneGfx;
    g.clear();

    // Soft outer glowing aura
    g.fillStyle(0x28ff6a, 0.08 + 0.07 * pulse);
    g.fillCircle(x, y, R + 22 + pulse * 14);
    g.lineStyle(2, 0x3dff78, 0.25 + 0.25 * pulse);
    g.strokeCircle(x, y, R + 16 + pulse * 10);

    // Translucent extraction pad fill
    g.fillStyle(0x18d855, inside ? 0.3 : 0.18);
    g.fillCircle(x, y, R);

    // Bright neon green main border
    g.lineStyle(4, inside ? 0xbaffc9 : 0x4dff82, 0.92);
    g.strokeCircle(x, y, R);

    // Rotating dashed outer ring ticks
    const tickCount = 12;
    const rot = this.pulsePhase * 0.9;
    g.lineStyle(3, 0x7bffa2, 0.78);
    for (let i = 0; i < tickCount; i++) {
      const a0 = rot + (i / tickCount) * Math.PI * 2;
      const a1 = a0 + 0.24;
      g.beginPath();
      g.arc(x, y, R + 9, a0, a1);
      g.strokePath();
    }

    // Inner beacon ring + UNSC evacuation 'H' helipad emblem
    g.lineStyle(2, 0x8dffac, 0.48 + 0.25 * pulse);
    g.strokeCircle(x, y, R * 0.46);
    g.lineStyle(6, inside ? 0xd8ffe0 : 0x6dff96, inside ? 0.85 : 0.52);
    const hx = 20;
    const hy = 26;
    g.lineBetween(x - hx, y - hy, x - hx, y + hy);
    g.lineBetween(x + hx, y - hy, x + hx, y + hy);
    g.lineBetween(x - hx, y, x + hx, y);

    // 4 corner bracket ticks framing the landing pad
    const br = R * 0.64;
    const bl = 14;
    g.lineStyle(3, 0xa8ffbf, 0.72);
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        g.lineBetween(x + sx * br, y + sy * br, x + sx * (br - bl), y + sy * br);
        g.lineBetween(x + sx * br, y + sy * br, x + sx * br, y + sy * (br - bl));
      }
    }

    // 4 orbiting/pulsing strobe beacons on the perimeter
    for (let i = 0; i < 4; i++) {
      const ba = rot * 1.4 + (i * Math.PI) / 2;
      const bx = x + Math.cos(ba) * (R + 2);
      const by = y + Math.sin(ba) * (R + 2);
      const blink = 0.55 + 0.45 * Math.sin(this.pulsePhase * 8 + i * 1.5);
      g.fillStyle(0x4dff82, (inside ? 0.48 : 0.3) * blink);
      g.fillCircle(bx, by, 10);
      g.fillStyle(inside ? 0xffffff : 0xd4ffe0, blink);
      g.fillCircle(bx, by, 4.5);
    }

    // Hold progress arc while extracting
    if (this.holdMs > 0) {
      const ratio = Phaser.Math.Clamp(this.holdMs / cfg.holdDurationMs, 0, 1);
      g.lineStyle(7, 0xbaffc9, 1);
      g.beginPath();
      g.arc(x, y, R - 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      g.strokePath();
    }

    this.zoneLabel.setPosition(x, y - R - 18);
    if (inside && this.holdMs > 0) {
      const pct = Math.min(100, Math.round((this.holdMs / cfg.holdDurationMs) * 100));
      this.zoneLabel.setText(`${pct}%`).setColor('#baffc9');
    } else {
      this.zoneLabel.setText(t().hud.extractionZoneWorld).setColor('#8dffac');
    }
  }

  private sampleEnemyKind(): EnemyTypeKey {
    const list = BALANCE.escape.enemies;
    const total = list.reduce((sum, e) => sum + e.weight, 0);
    let r = Math.random() * total;
    for (const entry of list) {
      r -= entry.weight;
      if (r <= 0) return entry.kind;
    }
    return list[list.length - 1].kind;
  }

  hideOnEnd(): void {
    this.zoneGfx.clear();
    this.zoneLabel.setVisible(false);
  }

  getState(): EscapeHudState {
    const dist = this.scene.player
      ? Math.hypot(this.scene.player.x - this.zoneX, this.scene.player.y - this.zoneY)
      : 0;
    return {
      active: this.active,
      completed: this.completed,
      failed: this.failed,
      remainingMs: this.remainingMs,
      durationMs: BALANCE.escape.durationMs,
      zoneX: this.zoneX,
      zoneY: this.zoneY,
      radius: BALANCE.escape.extractRadius,
      holdMs: this.holdMs,
      holdDurationMs: BALANCE.escape.holdDurationMs,
      insideZone: this.insideZone,
      distancePx: dist,
    };
  }
}
