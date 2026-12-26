import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';
import { BossBeams } from './BossBeams';

type Sprite = Phaser.Physics.Arcade.Sprite;

const BRASS = 0xe0a94a;
const CHAIN = 0x7ff0c8;

interface ChainStrike {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  timer: number;
}

interface Toll {
  warn: number; // secondi di preavviso rimasti: l'anello parte quando arriva a zero
  radius: number;
  gapAngle: number;
  resolved: boolean;
}

/**
 * Prova della Campana Sommersa: arena circolare chiusa con al centro una macchina enorme, immobile e
 * non colpibile. Attacca con catene segnalate in anticipo e rintocchi ad anello con un varco sicuro.
 * Finisce quando tutti i risonatori sono spezzati o quando scade il tempo della fase.
 */
export class BellSystem {
  private scene: GameScene;
  private beams: BossBeams;
  private gfx: Phaser.GameObjects.Graphics;
  private bell?: Phaser.GameObjects.Image;
  private active = false;
  private cx = 0;
  private cy = 0;
  private resonators: { sprite: Sprite; x: number; y: number }[] = [];
  private chains: ChainStrike[] = [];
  private toll: Toll | null = null;
  private chainCd = 0;
  private tollCd = 0;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(4);
    this.beams = new BossBeams(scene);
  }

  /** Risonatori rimasti, mostrati nella barra del boss. */
  getBossHealth(): { hp: number; maxHp: number } | null {
    if (!this.active) return null;
    return { hp: this.resonators.length, maxHp: BALANCE.bell.resonators };
  }

  start(): void {
    if (this.active) return;
    const cfg = BALANCE.bell;
    this.active = true;
    this.cx = this.scene.player.x;
    this.cy = this.scene.player.y - cfg.startOffset;
    this.chainCd = cfg.firstAttackMs;
    this.tollCd = cfg.tollEveryMs;
    this.bell = this.scene.add.image(this.cx, this.cy, 'drownedBell').setDepth(4);
    this.bell.setScale(cfg.bellDisplayH / this.bell.height);
    for (let i = 0; i < cfg.resonators; i++) {
      const a = -Math.PI / 2 + ((i + 0.5) / cfg.resonators) * Math.PI * 2;
      const x = this.cx + Math.cos(a) * cfg.resonatorRadius;
      const y = this.cy + Math.sin(a) * cfg.resonatorRadius;
      const sprite = this.scene.spawnBossEnemy('resonator', x, y);
      sprite.setDepth(5).setImmovable(true);
      this.resonators.push({ sprite, x, y });
    }
    this.scene.cameras.main.flash(420, 20, 60, 60);
    this.scene.cameras.main.shake(420, 0.009);
    sfx.playHammerSlam();
    this.scene.spawnRingBurst(this.cx, this.cy, BRASS, 3);
  }

  onResonatorBroken(e: Sprite, x: number, y: number): void {
    this.resonators = this.resonators.filter((r) => r.sprite !== e);
    this.scene.spawnRingBurst(x, y, BRASS, 2);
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
    const cfg = BALANCE.bell;
    if (!this.resonators.length || this.scene.isMissionGateReached()) {
      this.finish();
      return;
    }
    // Un risonatore resta piantato anche se spinto da altri nemici o attirato da un pozzo gravitazionale
    for (const r of this.resonators) r.sprite.setVelocity(0, 0).setPosition(r.x, r.y);
    this.confinePlayer();

    const pressure = 1 - this.resonators.length / cfg.resonators; // più ne spezzi, più attacca in fretta
    this.chainCd -= dms;
    if (this.chainCd <= 0) {
      this.chainCd = Phaser.Math.Linear(cfg.chainEveryMs, cfg.chainEveryMinMs, pressure);
      this.launchChains();
    }
    this.tollCd -= dms;
    if (this.tollCd <= 0 && !this.toll) {
      this.tollCd = cfg.tollEveryMs;
      const toPlayer = Math.atan2(this.scene.player.y - this.cy, this.scene.player.x - this.cx);
      const side = Math.random() < 0.5 ? -1 : 1;
      this.toll = {
        warn: cfg.tollWarnSec,
        radius: cfg.bellRadius,
        gapAngle: toPlayer + side * Phaser.Math.FloatBetween(0.35, cfg.tollGapMaxOffset),
        resolved: false,
      };
    }

    this.gfx.clear();
    this.drawArena();
    this.updateChains(dt);
    this.updateToll(dt);
  }

  /** Tiene il giocatore dentro l'arena e fuori dal corpo della Campana. */
  private confinePlayer(): void {
    const cfg = BALANCE.bell;
    const p = this.scene.player;
    const dx = p.x - this.cx;
    const dy = p.y - this.cy;
    const d = Math.hypot(dx, dy) || 1;
    const limited = Phaser.Math.Clamp(d, cfg.bellRadius, cfg.arenaRadius);
    if (limited !== d) p.setPosition(this.cx + (dx / d) * limited, this.cy + (dy / d) * limited);
  }

  private launchChains(): void {
    const cfg = BALANCE.bell;
    const { x: px, y: py } = this.scene.player;
    const base = Math.random() * Math.PI;
    for (let i = 0; i < cfg.chainCount; i++) {
      // La prima passa sul giocatore, le altre accanto: spostarsi basta, ma non in una direzione qualsiasi
      const a = base + (i / cfg.chainCount) * Math.PI + Phaser.Math.FloatBetween(-0.2, 0.2);
      const off = i === 0 ? 0 : Phaser.Math.FloatBetween(70, 190) * (Math.random() < 0.5 ? -1 : 1);
      const mx = px - Math.sin(a) * off;
      const my = py + Math.cos(a) * off;
      const half = cfg.chainLength / 2;
      this.chains.push({
        x1: mx - Math.cos(a) * half,
        y1: my - Math.sin(a) * half,
        x2: mx + Math.cos(a) * half,
        y2: my + Math.sin(a) * half,
        timer: cfg.chainWarnSec,
      });
    }
  }

  private updateChains(dt: number): void {
    const cfg = BALANCE.bell;
    let struck = false;
    let hit = false;
    this.chains = this.chains.filter((c) => {
      c.timer -= dt;
      if (c.timer > 0) {
        const k = 1 - c.timer / cfg.chainWarnSec;
        this.gfx.lineStyle(cfg.chainHalfWidth * 2, CHAIN, 0.08 + 0.16 * k);
        this.gfx.lineBetween(c.x1, c.y1, c.x2, c.y2);
        this.gfx.lineStyle(2, k > 0.75 ? 0xffffff : CHAIN, 0.4 + 0.5 * k);
        this.gfx.lineBetween(c.x1, c.y1, c.x2, c.y2);
        return true;
      }
      struck = true;
      this.beams.add({ ...c, halfWidth: cfg.chainHalfWidth, color: CHAIN, life: 0.26 });
      hit ||= this.beams.hitsPlayer(c.x1, c.y1, c.x2, c.y2, cfg.chainHalfWidth);
      return false;
    });
    if (!struck) return;
    sfx.playTurretShoot();
    // Un solo colpo per raffica, anche dove due catene si incrociano
    if (hit) this.scene.damagePlayer(cfg.chainDamage);
  }

  private updateToll(dt: number): void {
    const toll = this.toll;
    if (!toll) return;
    const cfg = BALANCE.bell;
    const halfGap = cfg.tollGapRad / 2;
    if (toll.warn > 0) {
      toll.warn -= dt;
      // Spicchio sicuro mostrato in anticipo
      this.gfx.fillStyle(0x7dff9a, 0.1 + 0.06 * Math.sin(this.scene.elapsed / 60));
      this.gfx.slice(this.cx, this.cy, cfg.arenaRadius, toll.gapAngle - halfGap, toll.gapAngle + halfGap);
      this.gfx.fillPath();
      if (toll.warn <= 0) {
        sfx.playHammerSlam();
        this.scene.cameras.main.shake(180, 0.006);
      }
      return;
    }
    toll.radius += cfg.tollSpeed * dt;
    const from = toll.gapAngle + halfGap;
    const to = toll.gapAngle - halfGap + Math.PI * 2;
    this.gfx.lineStyle(16, BRASS, 0.25);
    this.gfx.beginPath();
    this.gfx.arc(this.cx, this.cy, toll.radius, from, to);
    this.gfx.strokePath();
    this.gfx.lineStyle(5, 0xffe3a6, 0.95);
    this.gfx.beginPath();
    this.gfx.arc(this.cx, this.cy, toll.radius, from, to);
    this.gfx.strokePath();

    const dx = this.scene.player.x - this.cx;
    const dy = this.scene.player.y - this.cy;
    if (!toll.resolved && toll.radius >= Math.hypot(dx, dy)) {
      toll.resolved = true; // l'anello attraversa il giocatore una volta sola
      const diff = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - toll.gapAngle));
      if (diff > halfGap) this.scene.damagePlayer(cfg.tollDamage);
    }
    if (toll.radius >= cfg.arenaRadius) this.toll = null;
  }

  private drawArena(): void {
    const cfg = BALANCE.bell;
    const g = this.gfx;
    const pulse = 0.5 + 0.5 * Math.sin(this.scene.elapsed / 420);
    g.lineStyle(60, 0x02090c, 0.55);
    g.strokeCircle(this.cx, this.cy, cfg.arenaRadius + 48);
    g.lineStyle(4, BRASS, 0.45 + 0.25 * pulse);
    g.strokeCircle(this.cx, this.cy, cfg.arenaRadius + 16);
    for (const r of this.resonators) {
      g.lineStyle(2, BRASS, 0.18 + 0.14 * pulse);
      g.lineBetween(this.cx, this.cy, r.x, r.y);
      const ratio = Phaser.Math.Clamp((r.sprite.getData('hp') as number) / (r.sprite.getData('maxHp') as number), 0, 1);
      g.fillStyle(0x050a10, 0.85);
      g.fillRect(r.x - 28, r.y - 48, 56, 7);
      g.fillStyle(BRASS, 1);
      g.fillRect(r.x - 27, r.y - 47, 54 * ratio, 5);
    }
    this.bell?.setRotation(Math.sin(this.scene.elapsed / 900) * 0.05);
  }

  private finish(): void {
    const broken = this.resonators.length === 0;
    this.active = false;
    this.resonators = [];
    this.chains = [];
    this.toll = null;
    this.hideOnEnd();
    const bell = this.bell;
    this.bell = undefined;
    if (bell) this.scene.tweens.add({ targets: bell, alpha: 0, duration: 900, onComplete: () => bell.destroy() });
    this.scene.onBellFinished(broken);
  }

  getName(): string {
    return t().hud.bellName;
  }
}
