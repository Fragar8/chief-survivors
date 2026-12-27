import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';
import { BossBeams } from './BossBeams';

type Sprite = Phaser.Physics.Arcade.Sprite;

const SPORE = 0xb8e64c;
const TENDRIL = 0x8cc63f;

interface TendrilStrike {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  timer: number;
}

interface SporeWave {
  warn: number; // secondi di preavviso rimasti: l'onda di spore parte quando arriva a zero
  radius: number;
  gapAngle: number;
  resolved: boolean;
}

/**
 * Prova della Gravemind: arena circolare chiusa con al centro la mente centrale dei Flood, immobile e
 * non colpibile. Attacca con frustate di tentacoli segnalate in anticipo e onde di spore ad anello con
 * un varco sicuro. Finisce quando tutti i nodi di tentacoli sono distrutti o quando scade il tempo.
 */
export class GravemindSystem {
  private scene: GameScene;
  private beams: BossBeams;
  private gfx: Phaser.GameObjects.Graphics;
  private gravemind?: Phaser.GameObjects.Image;
  private active = false;
  private cx = 0;
  private cy = 0;
  private tendrils: { sprite: Sprite; x: number; y: number }[] = [];
  private tendrilStrikes: TendrilStrike[] = [];
  private sporeWave: SporeWave | null = null;
  private tendrilCd = 0;
  private sporeCd = 0;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(4);
    this.beams = new BossBeams(scene);
  }

  /** Tentacoli/nodi rimasti, mostrati nella barra del boss. */
  getBossHealth(): { hp: number; maxHp: number } | null {
    if (!this.active) return null;
    return { hp: this.tendrils.length, maxHp: BALANCE.gravemind.tendrils };
  }

  start(): void {
    if (this.active) return;
    const cfg = BALANCE.gravemind;
    this.active = true;
    this.cx = this.scene.player.x;
    this.cy = this.scene.player.y - cfg.startOffset;
    this.tendrilCd = cfg.firstAttackMs;
    this.sporeCd = cfg.sporeEveryMs;
    this.gravemind = this.scene.add.image(this.cx, this.cy, 'gravemind').setDepth(4);
    this.gravemind.setScale(cfg.gravemindDisplayH / this.gravemind.height);
    for (let i = 0; i < cfg.tendrils; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) / cfg.tendrils) * Math.PI * 2;
      const x = this.cx + Math.cos(a) * cfg.tendrilRadius;
      const y = this.cy + Math.sin(a) * cfg.tendrilRadius;
      const sprite = this.scene.spawnBossEnemy('gravemindTendril', x, y);
      sprite.setDepth(5).setImmovable(true);
      this.tendrils.push({ sprite, x, y });
    }
    this.scene.cameras.main.flash(420, 40, 70, 20);
    this.scene.cameras.main.shake(420, 0.009);
    sfx.playHammerSlam();
    this.scene.spawnRingBurst(this.cx, this.cy, SPORE, 3);
  }

  onTendrilBroken(e: Sprite, x: number, y: number): void {
    this.tendrils = this.tendrils.filter((r) => r.sprite !== e);
    this.scene.spawnRingBurst(x, y, SPORE, 2);
    this.scene.cameras.main.shake(160, 0.005);
    sfx.playCrateBreak();
  }

  hideOnEnd(): void {
    this.gfx.clear();
    this.beams.clear();
  }

  update(dt: number, dms: number): void {
    if (this.active || this.beams.isBusy()) this.beams.draw(dt);
    if (!this.active) return;
    const cfg = BALANCE.gravemind;
    if (!this.tendrils.length || this.scene.isMissionGateReached()) {
      this.finish();
      return;
    }
    // Un nodo resta piantato anche se spinto da altri nemici o attirato da un pozzo gravitazionale
    for (const r of this.tendrils) r.sprite.setVelocity(0, 0).setPosition(r.x, r.y);
    this.confinePlayer();

    const pressure = 1 - this.tendrils.length / cfg.tendrils; // più ne distruggi, più attacca in fretta
    this.tendrilCd -= dms;
    if (this.tendrilCd <= 0) {
      this.tendrilCd = Phaser.Math.Linear(cfg.tendrilEveryMs, cfg.tendrilEveryMinMs, pressure);
      this.launchTendrils();
    }
    this.sporeCd -= dms;
    if (this.sporeCd <= 0 && !this.sporeWave) {
      this.sporeCd = cfg.sporeEveryMs;
      const toPlayer = Math.atan2(this.scene.player.y - this.cy, this.scene.player.x - this.cx);
      const side = Math.random() < 0.5 ? -1 : 1;
      this.sporeWave = {
        warn: cfg.sporeWarnSec,
        radius: cfg.gravemindRadius,
        gapAngle: toPlayer + side * Phaser.Math.FloatBetween(0.65, cfg.sporeGapMaxOffset),
        resolved: false,
      };
    }

    this.gfx.clear();
    this.drawArena();
    this.updateTendrils(dt);
    this.updateSporeWave(dt);
  }

  /** Tiene il giocatore dentro l'arena e fuori dal corpo della Gravemind. */
  private confinePlayer(): void {
    const cfg = BALANCE.gravemind;
    const p = this.scene.player;
    const dx = p.x - this.cx;
    const dy = p.y - this.cy;
    const d = Math.hypot(dx, dy) || 1;
    const limited = Phaser.Math.Clamp(d, cfg.gravemindRadius, cfg.arenaRadius);
    if (limited !== d) p.setPosition(this.cx + (dx / d) * limited, this.cy + (dy / d) * limited);
  }

  private launchTendrils(): void {
    const cfg = BALANCE.gravemind;
    const { x: px, y: py } = this.scene.player;
    const base = Math.random() * Math.PI;
    for (let i = 0; i < cfg.tendrilCount; i++) {
      // Il primo passa sul giocatore, gli altri accanto: spostarsi basta, ma non in una direzione qualsiasi
      const a = base + (i / cfg.tendrilCount) * Math.PI + Phaser.Math.FloatBetween(-0.2, 0.2);
      const off = i === 0 ? 0 : Phaser.Math.FloatBetween(70, 190) * (Math.random() < 0.5 ? -1 : 1);
      const mx = px - Math.sin(a) * off;
      const my = py + Math.cos(a) * off;
      const half = cfg.tendrilLength / 2;
      this.tendrilStrikes.push({
        x1: mx - Math.cos(a) * half,
        y1: my - Math.sin(a) * half,
        x2: mx + Math.cos(a) * half,
        y2: my + Math.sin(a) * half,
        timer: cfg.tendrilWarnSec,
      });
    }
  }

  private updateTendrils(dt: number): void {
    const cfg = BALANCE.gravemind;
    let struck = false;
    let hit = false;
    this.tendrilStrikes = this.tendrilStrikes.filter((c) => {
      c.timer -= dt;
      if (c.timer > 0) {
        const k = 1 - c.timer / cfg.tendrilWarnSec;
        this.gfx.lineStyle(cfg.tendrilHalfWidth * 2, TENDRIL, 0.08 + 0.16 * k);
        this.gfx.lineBetween(c.x1, c.y1, c.x2, c.y2);
        this.gfx.lineStyle(2, k > 0.75 ? 0xeaffb8 : TENDRIL, 0.4 + 0.5 * k);
        this.gfx.lineBetween(c.x1, c.y1, c.x2, c.y2);
        return true;
      }
      struck = true;
      this.beams.add({ ...c, halfWidth: cfg.tendrilHalfWidth, color: TENDRIL, life: 0.26 });
      hit ||= this.beams.hitsPlayer(c.x1, c.y1, c.x2, c.y2, cfg.tendrilHalfWidth);
      return false;
    });
    if (!struck) return;
    sfx.playTurretShoot();
    // Un solo colpo per raffica, anche dove due tentacoli si incrociano
    if (hit) this.scene.damagePlayer(cfg.tendrilDamage);
  }

  private updateSporeWave(dt: number): void {
    const wave = this.sporeWave;
    if (!wave) return;
    const cfg = BALANCE.gravemind;
    const halfGap = cfg.sporeGapRad / 2;
    if (wave.warn > 0) {
      wave.warn -= dt;
      // Spicchio sicuro mostrato in anticipo
      this.gfx.fillStyle(0x5ce1ff, 0.12 + 0.06 * Math.sin(this.scene.elapsed / 60));
      this.gfx.slice(this.cx, this.cy, cfg.arenaRadius, wave.gapAngle - halfGap, wave.gapAngle + halfGap);
      this.gfx.fillPath();
      if (wave.warn <= 0) {
        sfx.playHammerSlam();
        this.scene.cameras.main.shake(180, 0.006);
      }
      return;
    }
    wave.radius += cfg.sporeSpeed * dt;
    const from = wave.gapAngle + halfGap;
    const to = wave.gapAngle - halfGap + Math.PI * 2;
    this.gfx.lineStyle(16, SPORE, 0.25);
    this.gfx.beginPath();
    this.gfx.arc(this.cx, this.cy, wave.radius, from, to);
    this.gfx.strokePath();
    this.gfx.lineStyle(5, 0xe8ff9e, 0.95);
    this.gfx.beginPath();
    this.gfx.arc(this.cx, this.cy, wave.radius, from, to);
    this.gfx.strokePath();

    const dx = this.scene.player.x - this.cx;
    const dy = this.scene.player.y - this.cy;
    if (!wave.resolved && wave.radius >= Math.hypot(dx, dy)) {
      wave.resolved = true; // l'anello attraversa il giocatore una volta sola
      const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - wave.gapAngle));
      if (diff > halfGap) this.scene.damagePlayer(cfg.sporeDamage);
    }
    if (wave.radius >= cfg.arenaRadius) this.sporeWave = null;
  }

  private drawArena(): void {
    const cfg = BALANCE.gravemind;
    const g = this.gfx;
    const pulse = 0.5 + 0.5 * Math.sin(this.scene.elapsed / 420);
    g.lineStyle(60, 0x16260d, 0.62);
    g.strokeCircle(this.cx, this.cy, cfg.arenaRadius + 48);
    g.lineStyle(4, SPORE, 0.42 + 0.25 * pulse);
    g.strokeCircle(this.cx, this.cy, cfg.arenaRadius + 16);
    for (const r of this.tendrils) {
      g.lineStyle(2, TENDRIL, 0.22 + 0.14 * pulse);
      g.lineBetween(this.cx, this.cy, r.x, r.y);
      const ratio = Phaser.Math.Clamp((r.sprite.getData('hp') as number) / (r.sprite.getData('maxHp') as number), 0, 1);
      g.fillStyle(0x050a10, 0.85);
      g.fillRect(r.x - 28, r.y - 48, 56, 7);
      g.fillStyle(SPORE, 1);
      g.fillRect(r.x - 27, r.y - 47, 54 * ratio, 5);
    }
    this.gravemind?.setRotation(Math.sin(this.scene.elapsed / 900) * 0.04);
  }

  private finish(): void {
    const broken = this.tendrils.length === 0;
    this.active = false;
    this.tendrils = [];
    this.tendrilStrikes = [];
    this.sporeWave = null;
    this.hideOnEnd();
    const gm = this.gravemind;
    this.gravemind = undefined;
    if (gm) this.scene.tweens.add({ targets: gm, alpha: 0, duration: 900, onComplete: () => gm.destroy() });
    this.scene.onGravemindFinished(broken);
  }

  getName(): string {
    return t().hud.gravemindName;
  }
}
