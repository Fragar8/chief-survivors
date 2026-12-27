import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';
import { BossBeams } from './BossBeams';

type Sprite = Phaser.Physics.Arcade.Sprite;

const SHIELD_COLOR = 0x4fd8ff;
const ZONE_COLOR = 0x6dff8e;
const CHARGE_COLOR = 0xff5a4a;
const SLAM_COLOR = 0xc27bff;

type AttackState =
  | { kind: 'idle' }
  | { kind: 'chargeWarn'; timer: number; maxWarn: number; angle: number; chargesLeft: number }
  | { kind: 'chargeDash'; timer: number; vx: number; vy: number; hitPlayer: boolean; chargesLeft: number }
  | { kind: 'slamWarn'; timer: number }
  | { kind: 'recover'; timer: number; nextCharge?: { chargesLeft: number } };

interface TargetZone {
  x: number;
  y: number;
  holdMs: number;
  ageMs: number;
}

/**
 * Boss finale di Halo 2: Tartarus, capo dei Brute armato del Pugno di Rukt.
 * - Mentre lo scudo è attivo, Tartarus è completamente invulnerabile (`invulnerable: true`).
 * - Il Sergente Johnson tiene sotto tiro una zona verde: attirando Tartarus nella zona per ~1.5s,
 *   Johnson spara un colpo di Beam Rifle che abbatte lo scudo per ~7s.
 * - Alterna cariche in linea retta (doppie sotto il 50% HP) e schianti gravitazionali annunciati.
 */
export class TartarusSystem {
  private scene: GameScene;
  private beams: BossBeams;
  private groundGfx: Phaser.GameObjects.Graphics;
  private auraGfx: Phaser.GameObjects.Graphics;
  private zoneLabel: Phaser.GameObjects.Text;
  private boss: Sprite | null = null;
  private shieldActive = true;
  private vulnerableMs = 0;
  private staggerMs = 0;
  private attackCd = 0;
  private lastAttack: 'charge' | 'slam' = 'slam';
  private attack: AttackState = { kind: 'idle' };
  private zone: TargetZone | null = null;
  private shieldBreakCount = 0;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.groundGfx = scene.add.graphics().setDepth(4);
    this.auraGfx = scene.add.graphics().setDepth(11);
    this.beams = new BossBeams(scene);
    this.zoneLabel = scene.add
      .text(0, 0, '', {
        fontFamily: 'Consolas, "Courier New", monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#a8ffbf',
        stroke: '#061a0c',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(5)
      .setVisible(false);
  }

  getTargetZone(): { x: number; y: number } | null {
    return this.boss?.active && this.shieldActive && this.zone ? { x: this.zone.x, y: this.zone.y } : null;
  }

  getBossHealth(): { hp: number; maxHp: number; name: string; shielded: boolean } | null {
    if (!this.boss?.active) return null;
    const hp = Math.max(0, Math.round(this.boss.getData('hp') as number));
    const maxHp = Math.round(this.boss.getData('maxHp') as number);
    const secLeft = Math.max(1, Math.ceil(this.vulnerableMs / 1000));
    return {
      hp,
      maxHp,
      name: this.shieldActive ? t().hud.tartarusShieldedName : t().hud.tartarusVulnerableName(secLeft),
      shielded: this.shieldActive,
    };
  }

  spawn(): void {
    if (this.boss?.active) return;
    const cfg = BALANCE.tartarus;
    const { x, y } = this.scene.player;
    const boss = this.scene.spawnBossEnemy('tartarus', x + cfg.spawnDist, y - 60);
    boss.setData('invulnerable', true);
    this.boss = boss;
    this.shieldActive = true;
    this.vulnerableMs = 0;
    this.staggerMs = 0;
    this.attackCd = 1600;
    this.lastAttack = 'slam';
    this.attack = { kind: 'idle' };
    this.shieldBreakCount = 0;
    this.placeNewZone(true);
    this.scene.cameras.main.flash(320, 255, 130, 80);
    this.scene.cameras.main.shake(320, 0.008);
    sfx.playHammerSlam();
    this.scene.spawnRingBurst(boss.x, boss.y, SHIELD_COLOR, 2);
  }

  onDefeated(x: number, y: number): void {
    this.boss = null;
    this.zone = null;
    this.shieldActive = false;
    this.attack = { kind: 'idle' };
    this.hideOnEnd();
    sfx.playExplosion();
    this.scene.cameras.main.flash(380, 180, 255, 190);
    this.scene.cameras.main.shake(460, 0.014);
    this.scene.spawnRingBurst(x, y, 0xff7a52, 4);
    this.scene.spawnDeathBurst(x, y, 0xff7a52, 36);
    this.scene.spawnShardBurst(x, y, [0xff7a52, SLAM_COLOR, 0xffffff], 32);
    this.scene.onTartarusDefeated();
  }

  hideOnEnd(): void {
    this.groundGfx.clear();
    this.auraGfx.clear();
    this.beams.clear();
    this.zoneLabel.setVisible(false);
  }

  update(dt: number, dms: number): void {
    this.beams.draw(dt);
    const boss = this.boss;
    if (!boss?.active) return;

    this.groundGfx.clear();
    this.auraGfx.clear();

    const cfg = BALANCE.tartarus;
    const hp = boss.getData('hp') as number;
    const maxHp = boss.getData('maxHp') as number;
    const enraged = hp <= maxHp * cfg.enrageHpRatio;

    if (this.shieldActive) {
      this.updateZone(boss, dms);
    } else {
      this.zoneLabel.setVisible(false);
      this.vulnerableMs -= dms;
      if (this.vulnerableMs <= 0) {
        this.restoreShield(boss);
      }
    }

    if (this.staggerMs > 0) {
      this.staggerMs -= dms;
      boss.setVelocity(0, 0);
    } else {
      this.updateCombat(boss, dt, dms, enraged);
    }

    this.drawShieldAura(boss);
  }

  private placeNewZone(awayFromBoss: boolean): void {
    const cfg = BALANCE.tartarus;
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    let angle = Math.random() * Math.PI * 2;
    if (awayFromBoss && this.boss?.active) {
      const toBoss = Math.atan2(this.boss.y - py, this.boss.x - px);
      const side = Math.random() < 0.5 ? -1 : 1;
      angle = toBoss + side * Phaser.Math.FloatBetween(1.1, 2.3);
    } else if (this.boss?.active) {
      // Quando la zona si riposiziona per distanza/tempo, la mettiamo a metà strada o verso il boss
      const midX = (px + this.boss.x) * 0.5;
      const midY = (py + this.boss.y) * 0.5;
      this.zone = { x: midX, y: midY, holdMs: 0, ageMs: 0 };
      return;
    }
    const dist = Phaser.Math.FloatBetween(cfg.zoneMinDist, cfg.zoneMaxDist);
    this.zone = {
      x: px + Math.cos(angle) * dist,
      y: py + Math.sin(angle) * dist,
      holdMs: 0,
      ageMs: 0,
    };
  }

  private updateZone(boss: Sprite, dms: number): void {
    const cfg = BALANCE.tartarus;
    if (!this.zone) this.placeNewZone(true);
    const z = this.zone!;
    z.ageMs += dms;

    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const playerDist = Math.hypot(px - z.x, py - z.y);
    // Garanzia anti-blocco: se il giocatore si allontana troppo o il boss resta fuori a lungo, riavvicina la zona
    if (playerDist > cfg.zoneRelocatePlayerDist || (z.ageMs > cfg.zoneIdleRelocateMs && z.holdMs <= 0)) {
      this.placeNewZone(false);
    }

    const activeZone = this.zone!;
    const bossRadius = BALANCE.enemies.types.tartarus.radius;
    const bossInZone = Math.hypot(boss.x - activeZone.x, boss.y - activeZone.y) <= cfg.zoneRadius + bossRadius * 0.45;
    if (bossInZone) {
      activeZone.holdMs = Math.min(cfg.zoneHoldMs, activeZone.holdMs + dms);
    } else {
      activeZone.holdMs = Math.max(0, activeZone.holdMs - dms * 0.5);
    }

    this.drawTargetZone(activeZone, bossInZone);

    if (activeZone.holdMs >= cfg.zoneHoldMs) {
      this.fireJohnsonSniperShot(boss);
    }
  }

  private drawTargetZone(z: TargetZone, bossInZone: boolean): void {
    const cfg = BALANCE.tartarus;
    const g = this.groundGfx;
    const pulse = 0.5 + 0.5 * Math.sin(this.scene.elapsed / 190);
    const progress = Phaser.Math.Clamp(z.holdMs / cfg.zoneHoldMs, 0, 1);

    // Base glow circle
    g.fillStyle(ZONE_COLOR, bossInZone ? 0.16 + 0.08 * pulse : 0.08 + 0.04 * pulse);
    g.fillCircle(z.x, z.y, cfg.zoneRadius);
    g.lineStyle(3, ZONE_COLOR, bossInZone ? 0.95 : 0.6 + 0.25 * pulse);
    g.strokeCircle(z.x, z.y, cfg.zoneRadius);

    // Inner crosshair rings and ticks
    g.lineStyle(1.5, 0xa8ffbf, 0.55);
    g.strokeCircle(z.x, z.y, cfg.zoneRadius * 0.58);
    const tick = 16;
    g.lineBetween(z.x - cfg.zoneRadius - tick * 0.5, z.y, z.x - cfg.zoneRadius + tick, z.y);
    g.lineBetween(z.x + cfg.zoneRadius - tick, z.y, z.x + cfg.zoneRadius + tick * 0.5, z.y);
    g.lineBetween(z.x, z.y - cfg.zoneRadius - tick * 0.5, z.x, z.y - cfg.zoneRadius + tick);
    g.lineBetween(z.x, z.y + cfg.zoneRadius - tick, z.x, z.y + cfg.zoneRadius + tick * 0.5);

    // Radial lock-on progress arc when Tartarus is inside
    if (progress > 0) {
      g.lineStyle(7, 0xd8ffe0, 0.95);
      g.beginPath();
      g.arc(z.x, z.y, cfg.zoneRadius - 8, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
      g.strokePath();
    }

    this.zoneLabel
      .setPosition(z.x, z.y - cfg.zoneRadius - 18)
      .setText(t().hud.johnsonZoneWorld)
      .setColor(bossInZone ? '#ffffff' : '#a8ffbf')
      .setVisible(true);

    // Freccia guida discreta vicino al giocatore se la zona è distante (molto utile su mobile)
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const d = Math.hypot(z.x - px, z.y - py);
    if (d > cfg.zoneRadius + 130) {
      const a = Math.atan2(z.y - py, z.x - px);
      const r = 74;
      const tipX = px + Math.cos(a) * (r + 14);
      const tipY = py + Math.sin(a) * (r + 14);
      const lx = px + Math.cos(a - 0.16) * r;
      const ly = py + Math.sin(a - 0.16) * r;
      const rx = px + Math.cos(a + 0.16) * r;
      const ry = py + Math.sin(a + 0.16) * r;
      this.auraGfx.fillStyle(ZONE_COLOR, 0.55 + 0.35 * pulse);
      this.auraGfx.fillTriangle(tipX, tipY, lx, ly, rx, ry);
    }
  }

  private fireJohnsonSniperShot(boss: Sprite): void {
    const cfg = BALANCE.tartarus;
    const angle = Math.atan2(boss.y - this.scene.player.y, boss.x - this.scene.player.x) + Math.PI * 0.65;
    const sx = boss.x + Math.cos(angle) * 900;
    const sy = boss.y + Math.sin(angle) * 900;
    const ex = boss.x - Math.cos(angle) * 140;
    const ey = boss.y - Math.sin(angle) * 140;

    this.beams.add({ x1: sx, y1: sy, x2: ex, y2: ey, halfWidth: 14, color: ZONE_COLOR, life: 0.42 });
    this.beams.add({ x1: sx, y1: sy, x2: ex, y2: ey, halfWidth: 6, color: 0xffffff, life: 0.24 });

    sfx.playLaserBeam();
    this.scene.cameras.main.flash(240, 120, 255, 170);
    this.scene.cameras.main.shake(280, 0.011);
    this.scene.spawnRingBurst(boss.x, boss.y, ZONE_COLOR, 3);
    this.scene.spawnShardBurst(boss.x, boss.y, [SHIELD_COLOR, ZONE_COLOR, 0xffffff], 24);

    this.shieldActive = false;
    boss.setData('invulnerable', false);
    this.vulnerableMs = cfg.vulnerableMs;
    this.staggerMs = cfg.staggerMs;
    this.attack = { kind: 'idle' };
    this.attackCd = Math.max(this.attackCd, 1100);
    this.zone = null;
    this.zoneLabel.setVisible(false);

    if (this.shieldBreakCount === 0) {
      this.scene.hud().showRadioMessage('johnson', t().radio.lines.tartarusShieldDown, 3600, false);
    }
    this.shieldBreakCount++;
  }

  private restoreShield(boss: Sprite): void {
    this.shieldActive = true;
    boss.setData('invulnerable', true);
    this.scene.spawnRingBurst(boss.x, boss.y, SHIELD_COLOR, 2);
    this.placeNewZone(true);
  }

  private drawShieldAura(boss: Sprite): void {
    const g = this.auraGfx;
    const r = BALANCE.enemies.types.tartarus.displayH * 0.52;
    const pulse = 0.5 + 0.5 * Math.sin(this.scene.elapsed / 160);
    if (this.shieldActive) {
      g.fillStyle(SHIELD_COLOR, 0.1 + 0.06 * pulse);
      g.fillCircle(boss.x, boss.y, r);
      g.lineStyle(3, SHIELD_COLOR, 0.72 + 0.25 * pulse);
      g.strokeCircle(boss.x, boss.y, r);
      g.lineStyle(1.5, 0xffffff, 0.45 * pulse);
      g.strokeCircle(boss.x, boss.y, r - 6);
    } else if (this.vulnerableMs < 2000) {
      // Avviso visivo negli ultimi 2s prima del ritorno dello scudo
      const blink = Math.sin(this.scene.elapsed / 65) > 0;
      if (blink) {
        g.lineStyle(2.5, SHIELD_COLOR, 0.7);
        g.strokeCircle(boss.x, boss.y, r);
      }
    }
  }

  private updateCombat(boss: Sprite, dt: number, dms: number, enraged: boolean): void {
    const cfg = BALANCE.tartarus;
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const dx = px - boss.x;
    const dy = py - boss.y;
    const dist = Math.hypot(dx, dy) || 1;
    const baseSpeed = (boss.getData('speed') as number) * (enraged ? cfg.enrageSpeedMul : 1);

    if (this.attack.kind === 'idle') {
      if (Math.abs(dx) > 4) boss.setFlipX(dx < 0);
      const chaseMul = dist > 560 ? 1.45 : 1;
      boss.setVelocity((dx / dist) * baseSpeed * chaseMul, (dy / dist) * baseSpeed * chaseMul);
      boss.setRotation(Math.sin(this.scene.elapsed / 260) * 0.04);

      this.attackCd -= dms;
      if (this.attackCd <= 0) {
        const doSlam = dist <= cfg.slamRange && this.lastAttack === 'charge';
        if (doSlam) {
          this.lastAttack = 'slam';
          this.attack = { kind: 'slamWarn', timer: cfg.slamWarnSec };
        } else {
          this.lastAttack = 'charge';
          this.attack = {
            kind: 'chargeWarn',
            timer: cfg.chargeWarnSec,
            maxWarn: cfg.chargeWarnSec,
            angle: Math.atan2(dy, dx),
            chargesLeft: enraged ? 2 : 1,
          };
        }
      }
      return;
    }

    if (this.attack.kind === 'chargeWarn') {
      boss.setVelocity(0, 0);
      boss.setRotation(0);
      this.attack.timer -= dt;
      // Blocca la direzione negli ultimi 0.25s per permettere una schivata pulita (e attirarlo in zona)
      if (this.attack.timer > 0.25) {
        this.attack.angle = Math.atan2(dy, dx);
        boss.setFlipX(Math.cos(this.attack.angle) < 0);
      }
      const k = 1 - Math.max(0, this.attack.timer) / this.attack.maxWarn;
      const ex = boss.x + Math.cos(this.attack.angle) * cfg.chargeLength;
      const ey = boss.y + Math.sin(this.attack.angle) * cfg.chargeLength;
      this.groundGfx.lineStyle(cfg.chargeHalfWidth * 2, CHARGE_COLOR, 0.1 + 0.18 * k);
      this.groundGfx.lineBetween(boss.x, boss.y, ex, ey);
      this.groundGfx.lineStyle(3, k > 0.72 ? 0xffffff : CHARGE_COLOR, 0.5 + 0.45 * k);
      this.groundGfx.lineBetween(boss.x, boss.y, ex, ey);

      if (this.attack.timer <= 0) {
        const a = this.attack.angle;
        const speed = cfg.chargeSpeed * (enraged ? 1.08 : 1);
        this.attack = {
          kind: 'chargeDash',
          timer: cfg.chargeDurationSec,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          hitPlayer: false,
          chargesLeft: this.attack.chargesLeft,
        };
        sfx.playHammerSlam();
      }
      return;
    }

    if (this.attack.kind === 'chargeDash') {
      this.attack.timer -= dt;
      boss.setVelocity(this.attack.vx, this.attack.vy);
      boss.setFlipX(this.attack.vx < 0);
      boss.setRotation(Math.sin(this.scene.elapsed / 55) * 0.08);
      const bossRadius = BALANCE.enemies.types.tartarus.radius;
      if (!this.attack.hitPlayer && dist <= bossRadius + BALANCE.player.hitboxRadius + 14) {
        this.attack.hitPlayer = true;
        this.scene.damagePlayer(cfg.chargeDamage);
        this.scene.cameras.main.shake(180, 0.008);
      }
      if (this.attack.timer <= 0) {
        boss.setVelocity(0, 0);
        boss.setRotation(0);
        const remaining = this.attack.chargesLeft - 1;
        this.attack = {
          kind: 'recover',
          timer: (remaining > 0 ? 480 : cfg.chargeRecoveryMs) / 1000,
          nextCharge: remaining > 0 ? { chargesLeft: remaining } : undefined,
        };
      }
      return;
    }

    if (this.attack.kind === 'slamWarn') {
      boss.setVelocity(0, 0);
      this.attack.timer -= dt;
      const k = 1 - Math.max(0, this.attack.timer) / cfg.slamWarnSec;
      this.groundGfx.fillStyle(SLAM_COLOR, 0.1 + 0.2 * k);
      this.groundGfx.fillCircle(boss.x, boss.y, cfg.slamRadius * k);
      this.groundGfx.lineStyle(3, k > 0.72 ? 0xffffff : SLAM_COLOR, 0.65 + 0.3 * k);
      this.groundGfx.strokeCircle(boss.x, boss.y, cfg.slamRadius);
      if (this.attack.timer <= 0) {
        sfx.playHammerSlam();
        this.scene.cameras.main.shake(260, 0.012);
        this.scene.spawnRingBurst(boss.x, boss.y, SLAM_COLOR, 3);
        if (dist <= cfg.slamRadius + BALANCE.player.hitboxRadius) {
          this.scene.damagePlayer(cfg.slamDamage);
        }
        this.attack = { kind: 'recover', timer: cfg.slamRecoveryMs / 1000 };
      }
      return;
    }

    if (this.attack.kind === 'recover') {
      boss.setVelocity(0, 0);
      this.attack.timer -= dt;
      if (this.attack.timer <= 0) {
        if (this.attack.nextCharge) {
          this.attack = {
            kind: 'chargeWarn',
            timer: cfg.secondChargeWarnSec,
            maxWarn: cfg.secondChargeWarnSec,
            angle: Math.atan2(dy, dx),
            chargesLeft: this.attack.nextCharge.chargesLeft,
          };
        } else {
          this.attack = { kind: 'idle' };
          this.attackCd = cfg.attackCooldownMs * (enraged ? 0.85 : 1);
        }
      }
    }
  }
}
