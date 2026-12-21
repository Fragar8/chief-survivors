import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';

export type CustodianMode = 'inactive' | 'ally' | 'betraying' | 'hostile' | 'defeated';

type Sprite = Phaser.Physics.Arcade.Sprite;

interface ActiveLaser {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  halfWidth: number;
  color: number;
  age: number;
  life: number;
}

/**
 * Gestisce il Custode (sfera fluttuante con occhio luminoso) tramite una macchina a 5 stati:
 *   inactive  -> non ancora comparso (Fasi 1 e 2)
 *   ally      -> minuto 6:00: orbita vicino al Chief sparando laser azzurri ai Flood più vicini
 *   betraying -> minuto 8:30: pausa di tensione pre-bossfight (tremolio azzurro/rosso, messaggio IA)
 *   hostile   -> bossfight vera: si stacca, occhio rosso, laser telegrafati, evocazione droni scudati
 *   defeated  -> esplode, droppa 1 Cassa Evoluzione garantita e avvia la Fuga Finale (45s)
 */
export class CustodianSystem {
  private scene: GameScene;
  private mode: CustodianMode = 'inactive';
  private allySprite?: Phaser.GameObjects.Image;
  private hostileSprite: Sprite | null = null;
  private beamGfx: Phaser.GameObjects.Graphics;
  private beams: ActiveLaser[] = [];

  private orbitAngle = 0;
  private allyFireCd = 600;
  private strafeDir = 1;
  private strafeFlipCd = 4000;

  private laserCd = 1600;
  private charging = false;
  private chargeTimer = 0;
  private aimAngle = 0;
  private summonCd = 4000;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.beamGfx = scene.add.graphics().setDepth(12).setBlendMode(Phaser.BlendModes.ADD);
  }

  getMode(): CustodianMode {
    return this.mode;
  }

  getHostileSprite(): Sprite | null {
    return this.hostileSprite && this.hostileSprite.active ? this.hostileSprite : null;
  }

  getBossHealth(): { hp: number; maxHp: number } | null {
    const s = this.getHostileSprite();
    if (this.mode !== 'hostile' || !s) return null;
    return {
      hp: Math.max(0, Math.round(s.getData('hp') as number)),
      maxHp: Math.round(s.getData('maxHp') as number),
    };
  }

  spawnAsAlly(silent = false): void {
    if (this.mode !== 'inactive') return;
    this.mode = 'ally';
    const cfg = BALANCE.custodian;
    const x = this.scene.player.x + cfg.allyOrbitRadius;
    const y = this.scene.player.y - 24;
    this.allySprite = this.scene.add.image(x, y, 'custodianAlly').setDepth(11);
    this.orbitAngle = -Math.PI * 0.25;
    this.allyFireCd = 550;

    this.scene.spawnRingBurst(x, y, 0x4fd8ff, 2);
    this.scene.spawnShardBurst(x, y, [0x4fd8ff, 0xffffff], 14);
    if (!silent) {
      this.scene.hud().showRadioMessage('custodian', t().radio.lines.custodianArrive, 4500, true);
    }
  }

  /** Fa entrare il Custode nello stato `betraying` durante la pausa di tensione pre-bossfight. */
  beginBetrayalPause(): void {
    if (this.mode === 'betraying' || this.mode === 'hostile' || this.mode === 'defeated') return;
    const cfg = BALANCE.custodian;
    if (!this.allySprite || !this.allySprite.active) {
      const bx = this.scene.player.x + cfg.bossPreferredDist;
      const by = this.scene.player.y - 40;
      this.allySprite = this.scene.add.image(bx, by, 'custodianAlly').setDepth(11);
    }
    this.mode = 'betraying';
    this.beams = [];
    this.beamGfx.clear();
    this.scene.hud().showRadioMessage('ai', t().radio.lines.betrayalAi, 4500, false);
  }

  /**
   * Avvia lo scontro ostile vero e proprio: distrugge lo sprite alleato, crea il boss fisico
   * (`custodian`) con la barra HP in alto e accoda il messaggio radio del Custode.
   */
  triggerBetrayal(): void {
    if (this.mode === 'hostile' || this.mode === 'defeated') return;
    const wasBetraying = this.mode === 'betraying';
    const cfg = BALANCE.custodian;
    const px = this.scene.player.x;
    const py = this.scene.player.y;

    let bx = px + cfg.bossPreferredDist;
    let by = py - 40;
    if (this.allySprite && this.allySprite.active) {
      this.allySprite.clearTint();
      bx = this.allySprite.x;
      by = this.allySprite.y;
      const dist = Math.hypot(bx - px, by - py);
      if (dist < 210) {
        const a = Math.atan2(by - py, bx - px) || -0.3;
        bx = px + Math.cos(a) * cfg.bossPreferredDist;
        by = py + Math.sin(a) * cfg.bossPreferredDist;
      }
      this.allySprite.destroy();
      this.allySprite = undefined;
    }

    this.mode = 'hostile';
    this.charging = false;
    this.laserCd = 1600;
    this.summonCd = 1800;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    this.strafeFlipCd = 4000;

    this.scene.cameras.main.flash(260, 255, 65, 65);
    this.scene.cameras.main.shake(240, 0.007);
    this.scene.spawnRingBurst(bx, by, 0xff2e3d, 3);
    this.scene.spawnShardBurst(bx, by, [0xff2e3d, 0x4fd8ff, 0xffffff], 22);
    sfx.playLaserBeam();

    this.hostileSprite = this.scene.spawnBossEnemy('custodian', bx, by);
    if (wasBetraying) {
      this.scene.hud().showRadioMessage('custodian', t().radio.lines.betrayalCustodian, 4500, true);
    } else {
      this.scene.hud().showRadioMessage('ai', t().radio.lines.betrayalAi, 4000, false);
      this.scene.hud().showRadioMessage('custodian', t().radio.lines.betrayalCustodian, 4500, true);
    }
  }

  onDefeated(x: number, y: number): void {
    if (this.mode === 'defeated') return;
    this.mode = 'defeated';
    this.hostileSprite = null;
    this.charging = false;
    this.beamGfx.clear();

    sfx.playExplosion();
    this.scene.cameras.main.flash(240, 120, 210, 255);
    this.scene.cameras.main.shake(380, 0.011);
    this.scene.spawnRingBurst(x, y, 0x4fd8ff, 2);
    this.scene.spawnRingBurst(x, y, 0xff2e3d, 2);
    this.scene.spawnDeathBurst(x, y, 0x4fd8ff, 20);
    this.scene.spawnDeathBurst(x, y, 0xff3b4a, 20);
    this.scene.spawnShardBurst(x, y, [0x4fd8ff, 0xff3b4a, 0xffffff], 28);

    // Guaranteed Evolution Supply Chest
    this.scene.worldDrops.spawnSupplyChest(x, y, true);
    this.scene.onCustodianDefeated();
  }

  hideOnGameOver(): void {
    this.beamGfx.clear();
    this.allySprite?.setVisible(false);
  }

  update(dt: number, dms: number): void {
    this.drawBeams(dt);

    if (this.mode === 'ally') {
      this.updateAlly(dt, dms);
    } else if (this.mode === 'betraying') {
      this.updateBetraying(dt);
    } else if (this.mode === 'hostile') {
      this.updateHostile(dt, dms);
    }
  }

  private updateBetraying(dt: number): void {
    if (!this.allySprite || !this.allySprite.active) return;
    const cfg = BALANCE.custodian;
    const tx = this.scene.player.x + cfg.bossPreferredDist;
    const ty = this.scene.player.y - 40;
    const k = Math.min(1, dt * 2.2);
    const tremor = Math.sin(this.scene.elapsed / 28) * 3.5;
    this.allySprite.setPosition(
      Phaser.Math.Linear(this.allySprite.x, tx, k) + tremor,
      Phaser.Math.Linear(this.allySprite.y, ty, k) + Math.cos(this.scene.elapsed / 35) * 2.5,
    );
    if (Math.floor(this.scene.elapsed / 180) % 2 === 0) {
      this.allySprite.setTint(0xff4a4a);
    } else {
      this.allySprite.clearTint();
    }
  }

  private updateAlly(dt: number, dms: number): void {
    if (!this.allySprite || !this.allySprite.active) return;
    const cfg = BALANCE.custodian;
    this.orbitAngle += cfg.allyOrbitSpeed * dt;
    const x = this.scene.player.x + Math.cos(this.orbitAngle) * cfg.allyOrbitRadius;
    const y = this.scene.player.y + Math.sin(this.orbitAngle) * cfg.allyOrbitRadius + Math.sin(this.scene.elapsed / 220) * 5;
    this.allySprite.setPosition(x, y).setRotation(Math.sin(this.scene.elapsed / 300) * 0.08);

    this.allyFireCd -= dms;
    if (this.allyFireCd > 0) return;

    const target = this.scene.nearestEnemy(cfg.allyRange);
    if (!target) {
      this.allyFireCd = 160;
      return;
    }
    this.allyFireCd = cfg.allyFireIntervalMs;
    this.beams.push({
      x1: x,
      y1: y,
      x2: target.x,
      y2: target.y,
      halfWidth: 4.5,
      color: 0x4fd8ff,
      age: 0,
      life: 0.16,
    });
    sfx.playDroneZap();
    this.scene.spawnShardBurst(target.x, target.y, [0x4fd8ff, 0xffffff], 5);
    this.scene.damageEnemy(target, cfg.allyDamage * this.scene.stats.damageMul, 'laser');
  }

  private updateHostile(dt: number, dms: number): void {
    const boss = this.getHostileSprite();
    if (!boss) return;
    const cfg = BALANCE.custodian;
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const dx = px - boss.x;
    const dy = py - boss.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    // Strafing movement around Chief
    this.strafeFlipCd -= dms;
    if (this.strafeFlipCd <= 0) {
      this.strafeFlipCd = Phaser.Math.FloatBetween(3200, 5200);
      this.strafeDir *= -1;
    }
    const radial = dist > cfg.bossPreferredDist + 35 ? 1 : dist < cfg.bossPreferredDist - 60 ? -0.9 : 0;
    const speed = (boss.getData('speed') as number) * (this.charging ? 0.35 : 1);
    const tx = -ny * this.strafeDir;
    const ty = nx * this.strafeDir;
    let vx = nx * radial + tx * 0.85;
    let vy = ny * radial + ty * 0.85;
    const vLen = Math.hypot(vx, vy) || 1;
    boss.setVelocity((vx / vLen) * speed, (vy / vLen) * speed);
    boss.setRotation(Math.sin(this.scene.elapsed / 260) * 0.1);

    // Red laser charge & fire
    if (this.charging) {
      this.chargeTimer -= dt;
      if (this.chargeTimer > cfg.laserLockSec) {
        this.aimAngle = Math.atan2(py - boss.y, px - boss.x);
      }
      const x2 = boss.x + Math.cos(this.aimAngle) * cfg.laserLength;
      const y2 = boss.y + Math.sin(this.aimAngle) * cfg.laserLength;
      const pulse = 0.4 + 0.55 * Math.abs(Math.sin(this.scene.elapsed / 40));
      const locked = this.chargeTimer <= cfg.laserLockSec;
      this.beamGfx.lineStyle(locked ? 4 : 2.5, locked ? 0xffffff : 0xff3b4a, pulse);
      this.beamGfx.lineBetween(boss.x, boss.y, x2, y2);
      if (this.chargeTimer <= 0) {
        this.charging = false;
        this.fireHostileLaser(boss.x, boss.y, this.aimAngle);
      }
    } else {
      this.laserCd -= dms;
      if (this.laserCd <= 0) {
        this.charging = true;
        this.chargeTimer = cfg.laserChargeSec;
        this.laserCd = cfg.laserCooldownMs;
        this.aimAngle = Math.atan2(py - boss.y, px - boss.x);
      }
    }

    // Periodic Sentinel summons
    this.summonCd -= dms;
    if (this.summonCd <= 0) {
      this.summonCd = cfg.summonCooldownMs;
      this.summonSentinels(boss.x, boss.y);
    }
  }

  fireHostileLaser(x1: number, y1: number, angle: number): void {
    const cfg = BALANCE.custodian;
    const x2 = x1 + Math.cos(angle) * cfg.laserLength;
    const y2 = y1 + Math.sin(angle) * cfg.laserLength;
    this.beams.push({
      x1,
      y1,
      x2,
      y2,
      halfWidth: cfg.laserHalfWidth,
      color: 0xff2e3d,
      age: 0,
      life: 0.28,
    });
    sfx.playLaserBeam();
    this.scene.cameras.main.shake(120, 0.005);

    const hitDist = this.pointToSegmentDist(this.scene.player.x, this.scene.player.y, x1, y1, x2, y2);
    if (hitDist <= BALANCE.player.hitboxRadius + cfg.laserHalfWidth) {
      this.scene.damagePlayer(cfg.laserDamage);
    }
  }

  /**
   * Evoca droni Sentinel scudati (`drone2shield`) sull'anello esterno fuori dallo schermo
   * attorno al giocatore (mai direttamente addosso al boss), rispettando `maxSummonedSentinels`.
   */
  summonSentinels(_bx?: number, _by?: number): number {
    const cfg = BALANCE.custodian;
    const alive = this.scene.enemies
      .getChildren()
      .filter((o) => o.active && ((o as Sprite).getData('def') as { kind?: string } | undefined)?.kind === 'sentinel').length;
    const slots = cfg.maxSummonedSentinels - alive;
    if (slots <= 0) return 0;
    const count = Math.min(slots, Phaser.Math.Between(cfg.summonMinCount, cfg.summonMaxCount));
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const baseAngle = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const a = baseAngle + (i / count) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.25, 0.25);
      const dist = BALANCE.enemies.spawnRadius + Phaser.Math.FloatBetween(0, 120);
      this.scene.spawnEnemy('sentinel', px + Math.cos(a) * dist, py + Math.sin(a) * dist);
    }
    return count;
  }

  private drawBeams(dt: number): void {
    const g = this.beamGfx;
    g.clear();
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.beams.splice(i, 1);
        continue;
      }
      const alpha = 1 - b.age / b.life;
      g.lineStyle(b.halfWidth * 2.1 * (0.65 + 0.35 * alpha), b.color, alpha * 0.35);
      g.lineBetween(b.x1, b.y1, b.x2, b.y2);
      g.lineStyle(b.halfWidth * 1.15 * (0.6 + 0.4 * alpha), b.color, alpha * 0.85);
      g.lineBetween(b.x1, b.y1, b.x2, b.y2);
      g.lineStyle(Math.max(1.8, b.halfWidth * 0.45), 0xffffff, alpha);
      g.lineBetween(b.x1, b.y1, b.x2, b.y2);
    }
  }

  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const k = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + k * dx), py - (y1 + k * dy));
  }
}
