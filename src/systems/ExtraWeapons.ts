import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { WeaponId } from '../upgrades';
import { BALANCE } from '../balance';
import { sfx } from '../sfx';

type Sprite = Phaser.Physics.Arcade.Sprite;

interface NeedleShot {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  target: Sprite | null;
  life: number;
  dmg: number;
  evolved: boolean;
}

interface ActiveBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  halfWidth: number;
  color: number;
  age: number;
  life: number;
}

interface DroneUnit {
  img: Phaser.GameObjects.Image;
  cd: number;
  evolved: boolean;
}

/**
 * Gestisce le 3 armi sci-fi aggiuntive rispetto al kit base (MA5, Granata, Lama):
 * 1. Needler (`needler`) — aghi a ricerca che accumulano cariche e innescano una Supercombinazione.
 *    Evoluzione: Tempesta di Aghi (salve da 5, esplosione a 3 accumuli).
 * 2. Spartan Laser (`spartanLaser`) — puntatore di carica + raggio perforante con priorità ai boss/mini-boss.
 *    Evoluzione: Cannone MAC Orbitale (triplo raggio ampio).
 * 3. Drone Sentinella (`drone`) — droni orbitanti con scariche rapide.
 *    Evoluzione: Sciame Sentinella (4 droni, fulmini a catena e rigenerazione scudo passiva).
 */
export class ExtraWeapons {
  private scene: GameScene;
  private needles: NeedleShot[] = [];
  private beams: ActiveBeam[] = [];
  private drones: DroneUnit[] = [];
  private beamGfx: Phaser.GameObjects.Graphics;
  private chargeGfx: Phaser.GameObjects.Graphics;

  private needlerCd = 0;
  private laserCd = 0;
  private laserCharging = false;
  private laserChargeTimer = 0;
  private laserAngles: number[] = [];
  private droneAngle = 0;

  supercombineCount = 0;
  laserShotsCount = 0;
  droneZapsCount = 0;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.beamGfx = scene.add.graphics().setDepth(9).setBlendMode(Phaser.BlendModes.ADD);
    this.chargeGfx = scene.add.graphics().setDepth(8).setBlendMode(Phaser.BlendModes.ADD);
  }

  resetCooldowns(id: WeaponId): void {
    if (id === 'needler') this.needlerCd = 0;
    else if (id === 'spartanLaser') {
      this.laserCd = 0;
      this.laserCharging = false;
      this.laserChargeTimer = 0;
    } else if (id === 'drone') {
      for (const d of this.drones) d.cd = 0;
    }
  }

  /** Riduce il cooldown residuo dello Spartan Laser (bonus Tier 2 Set Pesante 3/3). */
  reduceHeavyCooldown(ms: number): void {
    if (this.laserCd > 0) this.laserCd = Math.max(0, this.laserCd - ms);
  }

  hideOnGameOver(): void {
    this.beamGfx.clear();
    this.chargeGfx.clear();
    for (const d of this.drones) d.img.setVisible(false);
    for (const n of this.needles) n.img.setVisible(false);
  }

  getDroneCount(): number {
    return this.drones.length;
  }

  getActiveNeedlesCount(): number {
    return this.needles.length;
  }

  update(dt: number, dms: number): void {
    this.updateNeedler(dt, dms);
    this.updateLaser(dt, dms);
    this.updateDrones(dt, dms);
    this.drawBeams(dt);
  }

  // --------------------------------------------------------------- Needler
  private updateNeedler(dt: number, dms: number): void {
    const cfg = BALANCE.weapons.needler;
    const lvl = this.scene.upgradeLevels.needler ?? 0;
    const evolved = Boolean(this.scene.evolvedWeapons.needler);

    if (lvl > 0) {
      this.needlerCd -= dms;
      if (this.needlerCd <= 0) {
        const enemies = this.getActiveEnemiesInRange(cfg.range);
        if (enemies.length > 0) {
          const baseNeedlerCd = evolved
            ? cfg.evolvedCooldownMs
            : Math.max(cfg.cooldownMinMs, cfg.cooldownBaseMs - lvl * cfg.cooldownPerLvlMs);
          this.needlerCd = baseNeedlerCd * this.scene.getEffectiveCooldownMul();
          const count = evolved ? cfg.evolvedCount : 1 + Math.min(4, lvl);
          const dmg =
      (cfg.damageBase + lvl * cfg.damagePerLvl) *
      this.scene.stats.damageMul *
      this.scene.synergyMods.heavyDmgMul *
      (evolved ? cfg.evolvedDamageMul : 1);
          sfx.playNeedler();
          for (let i = 0; i < count; i++) {
            const target = enemies[i % enemies.length];
            const baseA = Phaser.Math.Angle.Between(this.scene.player.x, this.scene.player.y, target.x, target.y);
            const spread = (i - (count - 1) / 2) * 0.22 + Phaser.Math.FloatBetween(-0.08, 0.08);
            const a = baseA + spread;
            const speed = evolved ? cfg.evolvedSpeed : cfg.speed;
            const img = this.scene.add
              .image(this.scene.player.x + Math.cos(a) * 18, this.scene.player.y + Math.sin(a) * 18, 'needle')
              .setDepth(7)
              .setRotation(a)
              .setBlendMode(Phaser.BlendModes.ADD);
            if (evolved) img.setScale(1.2);
            this.needles.push({
              img,
              vx: Math.cos(a) * speed,
              vy: Math.sin(a) * speed,
              target,
              life: cfg.lifeSec * this.scene.stats.durationMul,
              dmg,
              evolved,
            });
          }
        } else {
          this.needlerCd = 180;
        }
      }
    }

    // Move & home needles
    for (let i = this.needles.length - 1; i >= 0; i--) {
      const n = this.needles[i];
      n.life -= dt;
      if (n.life <= 0) {
        n.img.destroy();
        this.needles.splice(i, 1);
        continue;
      }

      if (!n.target || !n.target.active) {
        n.target = this.nearestEnemyFrom(n.img.x, n.img.y, 420);
      }

      const speed = n.evolved ? cfg.evolvedHomingSpeed : cfg.homingSpeed;
      if (n.target && n.target.active) {
        const desired = Math.atan2(n.target.y - n.img.y, n.target.x - n.img.x);
        const cur = Math.atan2(n.vy, n.vx);
        const nextA = Phaser.Math.Angle.RotateTo(cur, desired, (n.evolved ? cfg.evolvedTurnRate : cfg.turnRate) * dt);
        n.vx = Math.cos(nextA) * speed;
        n.vy = Math.sin(nextA) * speed;
        n.img.setRotation(nextA);
      }

      n.img.x += n.vx * dt;
      n.img.y += n.vy * dt;

      // Hit check against enemies
      let hit = false;
      for (const obj of this.scene.enemies.getChildren()) {
        const e = obj as Sprite;
        if (!e.active) continue;
        const def = e.getData('def') as { radius: number };
        const r = def.radius + 10;
        if ((e.x - n.img.x) ** 2 + (e.y - n.img.y) ** 2 <= r * r) {
          this.onNeedleHit(e, n);
          hit = true;
          break;
        }
      }
      if (hit) {
        n.img.destroy();
        this.needles.splice(i, 1);
      }
    }
  }

  private onNeedleHit(e: Sprite, n: NeedleShot): void {
    const cfg = BALANCE.weapons.needler;
    const ex = e.x;
    const ey = e.y;
    const needStacks = n.evolved ? cfg.evolvedStacksToExplode : cfg.stacksToExplode;
    const stacks = ((e.getData('needleStacks') as number) ?? 0) + 1;
    e.setData('needleStacks', stacks);

    this.scene.spawnShardBurst(ex, ey, [0xff5ce6, 0xffffff], 3);
    this.scene.damageEnemy(e, n.dmg, 'needler', { weaponArchetype: 'plasma' });

    if (stacks >= needStacks) {
      if (e.active) e.setData('needleStacks', 0);
      this.triggerSupercombine(
        ex,
        ey,
        n.evolved,
        n.dmg * (n.evolved ? cfg.evolvedSupercombineDamageMul : cfg.supercombineDamageMul),
      );
    }
  }

  private triggerSupercombine(x: number, y: number, evolved: boolean, dmg: number): void {
    const cfg = BALANCE.weapons.needler;
    this.supercombineCount++;
    sfx.playSupercombine();
    const radius =
      (evolved ? cfg.evolvedSupercombineRadius : cfg.supercombineRadius) *
      this.scene.stats.areaMul *
      this.scene.synergyMods.plasmaAreaMul;
    const ring = this.scene.add
      .circle(x, y, radius, 0xff4ce6, 0.34)
      .setStrokeStyle(3, 0xffb8ff, 0.95)
      .setDepth(9)
      .setBlendMode(Phaser.BlendModes.ADD);
    ring.setScale(0.2);
    this.scene.tweens.add({
      targets: ring,
      scale: 1.05,
      alpha: 0,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => ring.destroy(),
    });
    this.scene.spawnRingBurst(x, y, 0xff5ce6, 2);
    this.scene.spawnShardBurst(x, y, [0xff5ce6, 0xffb8ff, 0xffffff], 14);
    this.scene.spawnDeathBurst(x, y, 0xff5ce6, 8);
    this.scene.cameras.main.shake(90, 0.0035);

    for (const obj of this.scene.enemies.getChildren().slice()) {
      const e = obj as Sprite;
      if (!e.active) continue;
      const r = radius + (e.getData('def') as { radius: number }).radius;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 <= r * r) {
        this.scene.damageEnemy(e, dmg, 'needler', { weaponArchetype: 'plasma' });
      }
    }
  }

  // --------------------------------------------------------- Spartan Laser
  private updateLaser(dt: number, dms: number): void {
    const cfg = BALANCE.weapons.spartanLaser;
    this.chargeGfx.clear();
    const lvl = this.scene.upgradeLevels.spartanLaser ?? 0;
    if (!lvl) return;
    const evolved = Boolean(this.scene.evolvedWeapons.spartanLaser);

    if (this.laserCharging) {
      this.laserChargeTimer -= dt;
      const px = this.scene.player.x;
      const py = this.scene.player.y;
      const alpha = 0.35 + 0.55 * Math.abs(Math.sin(this.scene.elapsed / 35));
      for (const a of this.laserAngles) {
        this.chargeGfx.lineStyle(2, evolved ? 0xffd35a : 0xff3b3b, alpha);
        this.chargeGfx.lineBetween(px, py, px + Math.cos(a) * cfg.beamLength, py + Math.sin(a) * cfg.beamLength);
      }
      if (this.laserChargeTimer <= 0) {
        this.laserCharging = false;
        this.fireLaserBeams(lvl, evolved);
      }
      return;
    }

    this.laserCd -= dms;
    if (this.laserCd > 0) return;

    const target = this.pickLaserTarget(cfg.range);
    if (!target) {
      this.laserCd = 200;
      return;
    }

    const baseA = Phaser.Math.Angle.Between(this.scene.player.x, this.scene.player.y, target.x, target.y);
    if (evolved) {
      this.laserAngles = [baseA - cfg.evolvedSpreadRad, baseA, baseA + cfg.evolvedSpreadRad];
    } else if (lvl >= cfg.doubleBeamLevel) {
      this.laserAngles = [baseA - 0.08, baseA + 0.08];
    } else {
      this.laserAngles = [baseA];
    }

    this.laserCharging = true;
    this.laserChargeTimer = evolved ? cfg.evolvedChargeSec : cfg.chargeSec;
    const baseLaserCd = evolved
      ? cfg.evolvedCooldownMs
      : Math.max(cfg.cooldownMinMs, cfg.cooldownBaseMs - lvl * cfg.cooldownPerLvlMs);
    this.laserCd = baseLaserCd * this.scene.getEffectiveCooldownMul();
  }

  private fireLaserBeams(lvl: number, evolved: boolean): void {
    const cfg = BALANCE.weapons.spartanLaser;
    this.laserShotsCount++;
    sfx.playLaserBeam();
    this.scene.cameras.main.shake(95, 0.004);
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const length = cfg.beamLength;
    const halfWidth = (evolved ? cfg.evolvedHalfWidth : cfg.halfWidthBase + lvl * cfg.halfWidthPerLvl) * this.scene.stats.areaMul;
    const dmg =
      (cfg.damageBase + lvl * cfg.damagePerLvl) *
      this.scene.stats.damageMul *
      this.scene.synergyMods.heavyDmgMul *
      (evolved ? cfg.evolvedDamageMul : 1);
    const beamColor = evolved ? 0xff9f2e : 0xff3b3b;

    const hitEnemies = new Set<Sprite>();

    for (const a of this.laserAngles) {
      const x2 = px + Math.cos(a) * length;
      const y2 = py + Math.sin(a) * length;
      this.beams.push({ x1: px, y1: py, x2, y2, halfWidth, color: beamColor, age: 0, life: 0.26 });

      for (const obj of this.scene.enemies.getChildren().slice()) {
        const e = obj as Sprite;
        if (!e.active || hitEnemies.has(e)) continue;
        const r = (e.getData('def') as { radius: number }).radius + halfWidth;
        if (this.pointToSegmentDist(e.x, e.y, px, py, x2, y2) <= r) {
          hitEnemies.add(e);
          this.scene.spawnShardBurst(e.x, e.y, [beamColor, 0xffffff], 6);
          this.scene.damageEnemy(e, dmg, 'laser', { weaponArchetype: 'heavy' });
        }
      }
    }
  }

  /** Sceglie il bersaglio del Laser dando priorità ai nemici più pericolosi (Custode > Hunter > Carrier > Elite). */
  private pickLaserTarget(range: number): Sprite | null {
    const r2 = range * range;
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    let bestPriority: Sprite | null = null;
    let bestScore = -1;
    for (const obj of this.scene.enemies.getChildren()) {
      const e = obj as Sprite;
      if (!e.active || !this.scene.isEnemyOnScreen(e)) continue;
      const d2 = (e.x - px) ** 2 + (e.y - py) ** 2;
      if (d2 > r2) continue;
      const kind = e.texture.key;
      const prio =
        kind === 'custodianHostile'
          ? 6
          : kind === 'hunter2'
            ? 5
            : kind === 'flood2grosso'
              ? 4
              : kind === 'elite2spada' || kind === 'elite2fucile' || kind === 'flood2covenant'
                ? 3
                : kind === 'drone2shield' ||
                    kind === 'drone2' ||
                    kind === 'hostileSentinel' ||
                    kind === 'jackal2' ||
                    kind === 'flood2umano'
                  ? 2
                  : 1;
      const score = prio * 10000 - Math.sqrt(d2);
      if (score > bestScore) {
        bestScore = score;
        bestPriority = e;
      }
    }
    return bestPriority;
  }

  // -------------------------------------------------------- Sentinel Drone
  private updateDrones(dt: number, dms: number): void {
    const cfg = BALANCE.weapons.drone;
    const lvl = this.scene.upgradeLevels.drone ?? 0;
    if (!lvl) return;
    const evolved = Boolean(this.scene.evolvedWeapons.drone);
    const desiredCount = evolved ? cfg.evolvedCount : lvl >= 5 ? 3 : lvl >= 3 ? 2 : 1;
    const tex = evolved ? 'sentinelDroneEvo' : 'sentinelDrone';

    while (this.drones.length < desiredCount) {
      const img = this.scene.add.image(this.scene.player.x, this.scene.player.y, tex).setDepth(10);
      this.drones.push({ img, cd: 0, evolved });
    }
    for (const d of this.drones) {
      if (d.evolved !== evolved) {
        d.evolved = evolved;
        d.img.setTexture(tex);
      }
    }

    if (evolved && this.scene.shield < this.scene.maxShield) {
      this.scene.shield = Math.min(this.scene.maxShield, this.scene.shield + cfg.evolvedShieldRegenPerSec * dt);
    }

    this.droneAngle += (evolved ? cfg.evolvedOrbitSpeed : cfg.orbitSpeed) * dt;
    const orbitR = cfg.orbitRadius;
    const zapRange = (evolved ? cfg.evolvedRange : cfg.range) * this.scene.synergyMods.techRangeMul;
    const baseZapCd = evolved
      ? cfg.evolvedCooldownMs
      : Math.max(cfg.cooldownMinMs, cfg.cooldownBaseMs - lvl * cfg.cooldownPerLvlMs);
    const zapCd = baseZapCd * this.scene.getEffectiveCooldownMul();
    const dmg =
      (cfg.damageBase + lvl * cfg.damagePerLvl) *
      this.scene.stats.damageMul *
      this.scene.synergyMods.heavyDmgMul *
      (evolved ? cfg.evolvedDamageMul : 1);
    const zapColor = evolved ? 0xffd35a : 0x38f2b8;

    this.drones.forEach((d, i) => {
      const a = this.droneAngle + (i * Math.PI * 2) / desiredCount;
      const dx = this.scene.player.x + Math.cos(a) * orbitR;
      const dy = this.scene.player.y + Math.sin(a) * orbitR + Math.sin(this.scene.elapsed / 200 + i) * 3;
      d.img.setPosition(dx, dy).setRotation(Math.sin(this.scene.elapsed / 260 + i) * 0.14);

      d.cd -= dms;
      if (d.cd > 0) return;

      const target = this.nearestEnemyFrom(dx, dy, zapRange, undefined, true);
      if (target) {
        d.cd = zapCd;
        this.droneZapsCount++;
        sfx.playDroneZap();
        this.beams.push({ x1: dx, y1: dy, x2: target.x, y2: target.y, halfWidth: 3.2, color: zapColor, age: 0, life: 0.11 });
        this.scene.spawnShardBurst(target.x, target.y, [zapColor, 0xffffff], 3);
        this.scene.damageEnemy(target, dmg, 'drone', { weaponArchetype: 'tech' });

        if (evolved) {
          // Chain lightning to extra enemies
          const chained = new Set<Sprite>([target]);
          let fromX = target.x;
          let fromY = target.y;
          for (let c = 0; c < cfg.evolvedChainTargets; c++) {
            const next = this.nearestEnemyFrom(fromX, fromY, cfg.evolvedChainRange, chained);
            if (!next) break;
            chained.add(next);
            this.beams.push({ x1: fromX, y1: fromY, x2: next.x, y2: next.y, halfWidth: 2.4, color: 0x4fd8ff, age: 0, life: 0.11 });
            this.scene.spawnShardBurst(next.x, next.y, [0x4fd8ff, 0xffffff], 2);
            fromX = next.x;
            fromY = next.y;
            this.scene.damageEnemy(next, dmg * cfg.evolvedChainDamageMul, 'drone', { weaponArchetype: 'tech' });
          }
        }
      } else {
        d.cd = 150;
      }
    });
  }

  // --------------------------------------------------------------- helpers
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
      g.lineStyle(b.halfWidth * 2.1 * (0.65 + 0.35 * alpha), b.color, alpha * 0.38);
      g.lineBetween(b.x1, b.y1, b.x2, b.y2);
      g.lineStyle(b.halfWidth * 1.15 * (0.6 + 0.4 * alpha), b.color, alpha * 0.85);
      g.lineBetween(b.x1, b.y1, b.x2, b.y2);
      g.lineStyle(Math.max(1.8, b.halfWidth * 0.45), 0xffffff, alpha);
      g.lineBetween(b.x1, b.y1, b.x2, b.y2);
    }
  }

  private getActiveEnemiesInRange(range: number): Sprite[] {
    const r2 = range * range;
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    return (this.scene.enemies.getChildren() as Sprite[]).filter(
      (e) => e.active && this.scene.isEnemyOnScreen(e) && (e.x - px) ** 2 + (e.y - py) ** 2 <= r2,
    );
  }

  private nearestEnemyFrom(
    x: number,
    y: number,
    range: number,
    exclude?: Set<Sprite>,
    onScreenOnly = false,
  ): Sprite | null {
    let best: Sprite | null = null;
    let bestD = range * range;
    for (const obj of this.scene.enemies.getChildren()) {
      const e = obj as Sprite;
      if (!e.active || exclude?.has(e)) continue;
      if (onScreenOnly && !this.scene.isEnemyOnScreen(e)) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }
}
