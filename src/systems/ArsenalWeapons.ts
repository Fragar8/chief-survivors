import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import type { WeaponId } from '../upgrades';
import { BALANCE } from '../balance';
import { sfx } from '../sfx';

type Sprite = Phaser.Physics.Arcade.Sprite;

interface PelletShot {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  bouncesLeft: number;
  hitSet: Set<Sprite>;
  evolved: boolean;
}

interface RocketShot {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  target: Sprite | null;
  life: number;
  dmg: number;
  blastRadius: number;
  knockback: number;
  evolved: boolean;
  puffCd: number;
}

interface TurretUnit {
  img: Phaser.GameObjects.Image;
  life: number;
  maxLife: number;
  fireCd: number;
  evolved: boolean;
}

interface TurretShot {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  pierce: number;
  hitSet: Set<Sprite>;
}

/**
 * Gestisce le 6 nuove armi Halo aggiunte nello Step 2 (e rispettive evoluzioni):
 * - Cinetiche: M90 Shotgun (`shotgun` -> Scattershot Z-180), SRS99 Sniper (`sniper` -> Raggio Binario Z-750)
 * - Pesanti: M41 SPNKr (`rocket` -> MLRS-2 Hydra), Martello Gravitazionale (`hammer` -> Pugno di Rukt)
 * - Tech: Torretta AIE-486H (`turret` -> Torretta Gauss M68), Drenaggio Energetico (`powerDrain` -> Campo Rigeneratore)
 *
 * Tutte filtrano i bersagli con `scene.isEnemyOnScreen()` e scalano i cooldown con `scene.getEffectiveCooldownMul()`.
 */
export class ArsenalWeapons {
  private scene: GameScene;
  private turretBarGfx: Phaser.GameObjects.Graphics;

  private pellets: PelletShot[] = [];
  private rockets: RocketShot[] = [];
  private turrets: TurretUnit[] = [];
  private turretShots: TurretShot[] = [];

  private shotgunCd = 0;
  private sniperCd = 0;
  private rocketCd = 0;
  private hammerCd = 0;
  private turretDeployCd = 0;
  private empCd = 0;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.turretBarGfx = scene.add.graphics().setDepth(10);
  }

  resetCooldowns(id: WeaponId): void {
    switch (id) {
      case 'shotgun':
        this.shotgunCd = 0;
        break;
      case 'sniper':
        this.sniperCd = 0;
        break;
      case 'rocket':
        this.rocketCd = 0;
        break;
      case 'hammer':
        this.hammerCd = 0;
        break;
      case 'turret':
        this.turretDeployCd = 0;
        break;
      case 'powerDrain':
        this.empCd = 0;
        break;
    }
  }

  /** Riduce i cooldown residui delle armi Pesanti (bonus Tier 2 Set Pesante 3/3). */
  reduceHeavyCooldown(ms: number): void {
    if (this.rocketCd > 0) this.rocketCd = Math.max(0, this.rocketCd - ms);
    if (this.hammerCd > 0) this.hammerCd = Math.max(0, this.hammerCd - ms);
  }

  hideOnGameOver(): void {
    this.turretBarGfx.clear();
    for (const p of this.pellets) p.img.setVisible(false);
    for (const r of this.rockets) r.img.setVisible(false);
    for (const t of this.turrets) t.img.setVisible(false);
    for (const s of this.turretShots) s.img.setVisible(false);
  }

  getActiveTurretCount(): number {
    return this.turrets.length;
  }

  update(dt: number, dms: number): void {
    this.updateShotgun(dt, dms);
    this.updateSniper(dms);
    this.updateRockets(dt, dms);
    this.updateHammer(dms);
    this.updateTurrets(dt, dms);
    this.updatePowerDrain(dms);
  }

  // ------------------------------------------------ 1. M90 Shotgun / Scattershot Z-180
  private updateShotgun(dt: number, dms: number): void {
    const cfg = BALANCE.weapons.shotgun;
    const lvl = this.scene.upgradeLevels.shotgun ?? 0;
    const evolved = Boolean(this.scene.evolvedWeapons.shotgun);
    const cdMul = this.scene.getEffectiveCooldownMul();

    if (lvl > 0) {
      this.shotgunCd -= dms;
      if (this.shotgunCd <= 0) {
        const target = this.scene.nearestEnemy(cfg.range, true);
        if (target) {
          const baseCd = evolved
            ? cfg.evolvedCooldownMs
            : Math.max(cfg.cooldownMinMs, cfg.cooldownBaseMs - (lvl - 1) * cfg.cooldownPerLvlMs);
          this.shotgunCd = (baseCd * cdMul) / this.scene.synergyMods.kineticCadenceMul;

          const baseAngle = Phaser.Math.Angle.Between(this.scene.player.x, this.scene.player.y, target.x, target.y);
          const extraProj = Math.max(0, this.scene.stats.projectiles - 1);
          const count = (evolved ? cfg.evolvedPellets : Math.floor(cfg.pelletsBase + (lvl - 1) * cfg.pelletsPerLvl)) + extraProj;
          const dmg =
            (cfg.damageBase + (lvl - 1) * cfg.damagePerLvl) *
            this.scene.stats.damageMul *
            (evolved ? cfg.evolvedDamageMul : 1);

          sfx.playShotgun();
          this.scene.weaponFx.muzzleCone(this.scene.player.x, this.scene.player.y, baseAngle, cfg.spreadRad, evolved ? 0xff5a1c : 0xff9a3c);
          this.scene.notifyWeaponFired('shotgun');
          if (evolved) {
            this.scene.grantTemporarySpeedBoost(cfg.evolvedSpeedBoostMul, cfg.evolvedSpeedBoostMs);
          }

          const tex = evolved ? 'scatterPellet' : 'pellet';
          for (let i = 0; i < count; i++) {
            const frac = count > 1 ? i / (count - 1) - 0.5 : 0;
            const a = baseAngle + frac * cfg.spreadRad + Phaser.Math.FloatBetween(-0.04, 0.04);
            const sx = this.scene.player.x + Math.cos(a) * 20;
            const sy = this.scene.player.y + Math.sin(a) * 20;
            const img = this.scene.add.image(sx, sy, tex).setDepth(7).setScale(1.3).setRotation(a).setBlendMode(Phaser.BlendModes.ADD);
            this.pellets.push({
              img,
              vx: Math.cos(a) * cfg.speed,
              vy: Math.sin(a) * cfg.speed,
              life: cfg.lifeSec * this.scene.stats.durationMul,
              dmg,
              bouncesLeft: evolved ? cfg.evolvedBounces : 0,
              hitSet: new Set(),
              evolved,
            });
          }
        } else {
          this.shotgunCd = 160;
        }
      }
    }

    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const p = this.pellets[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.img.destroy();
        this.pellets.splice(i, 1);
        continue;
      }
      p.img.x += p.vx * dt;
      p.img.y += p.vy * dt;

      let consumed = false;
      for (const obj of this.scene.enemies.getChildren()) {
        const e = obj as Sprite;
        if (!e.active || p.hitSet.has(e)) continue;
        const r = (e.getData('def') as { radius: number }).radius + 9;
        if ((e.x - p.img.x) ** 2 + (e.y - p.img.y) ** 2 > r * r) continue;

        p.hitSet.add(e);
        this.scene.knockbackEnemy(e, p.vx, p.vy, cfg.knockback);
        this.scene.damageEnemy(e, p.dmg, 'shotgun', { weaponArchetype: 'kinetic' });

        if (p.bouncesLeft > 0) {
          p.bouncesLeft--;
          const next = this.nearestEnemyExcluding(p.img.x, p.img.y, cfg.evolvedBounceRange, p.hitSet);
          if (next) {
            const a = Math.atan2(next.y - p.img.y, next.x - p.img.x);
            p.vx = Math.cos(a) * cfg.speed;
            p.vy = Math.sin(a) * cfg.speed;
            p.img.setRotation(a);
            p.life = Math.max(p.life, 0.25);
          } else {
            consumed = true;
          }
        } else {
          consumed = true;
        }
        break;
      }

      if (consumed) {
        p.img.destroy();
        this.pellets.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------ 2. SRS99 Sniper / Raggio Binario Z-750
  private updateSniper(dms: number): void {
    const cfg = BALANCE.weapons.sniper;
    const lvl = this.scene.upgradeLevels.sniper ?? 0;
    if (!lvl) return;
    const evolved = Boolean(this.scene.evolvedWeapons.sniper);
    const cdMul = this.scene.getEffectiveCooldownMul();

    this.sniperCd -= dms;
    if (this.sniperCd > 0) return;

    const target = this.pickHighestHpEnemy(cfg.range);
    if (!target) {
      this.sniperCd = 180;
      return;
    }

    const baseCd = evolved
      ? cfg.evolvedCooldownMs
      : Math.max(cfg.cooldownMinMs, cfg.cooldownBaseMs - (lvl - 1) * cfg.cooldownPerLvlMs);
    this.sniperCd = (baseCd * cdMul) / this.scene.synergyMods.kineticCadenceMul;

    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const baseA = Phaser.Math.Angle.Between(px, py, target.x, target.y);
    const angles = evolved ? [baseA - cfg.evolvedSpreadRad, baseA + cfg.evolvedSpreadRad] : [baseA];
    const halfWidth = evolved ? cfg.evolvedHalfWidth : cfg.halfWidth;
    const dmg =
      (cfg.damageBase + (lvl - 1) * cfg.damagePerLvl) *
      this.scene.stats.damageMul *
      (evolved ? cfg.evolvedDamageMul : 1);
    const beamColor = evolved ? 0xff7a1a : 0xffe48f;

    sfx.playSniper();
    this.scene.weaponFx.reticle(target.x, target.y, beamColor);
    this.scene.notifyWeaponFired('sniper');
    this.scene.cameras.main.shake(80, 0.003);

    const hitSet = new Set<Sprite>();
    for (const a of angles) {
      const x2 = px + Math.cos(a) * cfg.beamLength;
      const y2 = py + Math.sin(a) * cfg.beamLength;
      this.scene.weaponFx.sniperTrace(px, py, x2, y2, beamColor);

      for (const obj of this.scene.enemies.getChildren().slice()) {
        const e = obj as Sprite;
        if (!e.active || hitSet.has(e)) continue;
        const r = (e.getData('def') as { radius: number }).radius + halfWidth;
        if (this.pointToSegmentDist(e.x, e.y, px, py, x2, y2) <= r) {
          hitSet.add(e);
          const ex = e.x;
          const ey = e.y;
          const isFlood = ((e.getData('def') as { kind?: string }).kind ?? '').startsWith('flood');
          this.scene.damageEnemy(e, dmg, 'sniper', {
            weaponArchetype: 'kinetic',
            bonusCritChance: evolved ? 1 : cfg.bonusCritChance,
            forceCrit: evolved,
          });

          if (evolved && !e.active) {
            this.triggerBinaryKillBlast(ex, ey, dmg * cfg.evolvedKillBlastDmgMul, isFlood);
          }
        }
      }
    }
  }

  private triggerBinaryKillBlast(x: number, y: number, dmg: number, suppressParticles: boolean): void {
    const r = BALANCE.weapons.sniper.evolvedKillBlastRadius * this.scene.stats.areaMul;
    this.scene.weaponFx.plasmaBurst(x, y, r, 0xff7a1a);
    if (!suppressParticles) {
      this.scene.spawnShardBurst(x, y, [0xffd35a, 0xff9f2e, 0xffffff], 8);
    }
    const r2 = r * r;
    for (const obj of this.scene.enemies.getChildren().slice()) {
      const e = obj as Sprite;
      if (!e.active) continue;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 <= r2) {
        this.scene.damageEnemy(e, dmg, 'sniper', { weaponArchetype: 'kinetic', noSplinter: true });
      }
    }
  }

  // ------------------------------------------------ 3. M41 SPNKr / MLRS-2 Hydra
  private updateRockets(dt: number, dms: number): void {
    const cfg = BALANCE.weapons.rocket;
    const lvl = this.scene.upgradeLevels.rocket ?? 0;
    const evolved = Boolean(this.scene.evolvedWeapons.rocket);
    const cdMul = this.scene.getEffectiveCooldownMul();

    if (lvl > 0) {
      this.rocketCd -= dms;
      if (this.rocketCd <= 0) {
        const enemiesOnScreen = this.getOnScreenEnemies(cfg.range);
        if (enemiesOnScreen.length > 0) {
          const baseCd = evolved
            ? cfg.evolvedCooldownMs
            : Math.max(cfg.cooldownMinMs, cfg.cooldownBaseMs - (lvl - 1) * cfg.cooldownPerLvlMs);
          this.rocketCd = baseCd * cdMul;

          const baseDmg =
            (cfg.damageBase + (lvl - 1) * cfg.damagePerLvl) *
            this.scene.stats.damageMul *
            this.scene.synergyMods.heavyDmgMul;
          const baseBlast = (cfg.blastRadiusBase + (lvl - 1) * cfg.blastRadiusPerLvl) * this.scene.stats.areaMul;

          sfx.playRocketLaunch();
          this.scene.notifyWeaponFired('rocket');

          if (evolved) {
            const count = cfg.evolvedCount;
            for (let i = 0; i < count; i++) {
              const tgt = enemiesOnScreen[i % enemiesOnScreen.length];
              const a =
                Phaser.Math.Angle.Between(this.scene.player.x, this.scene.player.y, tgt.x, tgt.y) +
                (i - (count - 1) / 2) * 0.25;
              const img = this.scene.add
                .image(this.scene.player.x, this.scene.player.y, 'hydraMissile')
                .setDepth(8)
                .setScale(1.35)
                .setRotation(a);
              this.rockets.push({
                img,
                vx: Math.cos(a) * cfg.evolvedSpeed,
                vy: Math.sin(a) * cfg.evolvedSpeed,
                tx: tgt.x,
                ty: tgt.y,
                target: tgt,
                life: cfg.lifeSec * this.scene.stats.durationMul,
                dmg: baseDmg * cfg.evolvedDamageMul,
                blastRadius: cfg.evolvedBlastRadius * this.scene.stats.areaMul,
                knockback: cfg.knockback * 0.75,
                evolved: true,
                puffCd: 0,
              });
            }
          } else {
            const tgt = this.pickDensestEnemy(enemiesOnScreen);
            const a = Phaser.Math.Angle.Between(this.scene.player.x, this.scene.player.y, tgt.x, tgt.y);
            const img = this.scene.add
              .image(this.scene.player.x, this.scene.player.y, 'rocketProj')
              .setDepth(8)
              .setScale(1.6)
              .setRotation(a);
            this.rockets.push({
              img,
              vx: Math.cos(a) * cfg.speed,
              vy: Math.sin(a) * cfg.speed,
              tx: tgt.x,
              ty: tgt.y,
              target: null,
              life: cfg.lifeSec * this.scene.stats.durationMul,
              dmg: baseDmg,
              blastRadius: baseBlast,
              knockback: cfg.knockback,
              evolved: false,
              puffCd: 0,
            });
          }
        } else {
          this.rocketCd = 200;
        }
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.life -= dt;

      if (r.evolved) {
        if (!r.target || !r.target.active) {
          r.target = this.nearestEnemyExcluding(r.img.x, r.img.y, 440);
        }
        if (r.target && r.target.active) {
          const desired = Math.atan2(r.target.y - r.img.y, r.target.x - r.img.x);
          const cur = Math.atan2(r.vy, r.vx);
          const next = Phaser.Math.Angle.RotateTo(cur, desired, cfg.evolvedTurnRate * dt);
          r.vx = Math.cos(next) * cfg.evolvedSpeed;
          r.vy = Math.sin(next) * cfg.evolvedSpeed;
          r.img.setRotation(next);
        }
      }

      r.img.x += r.vx * dt;
      r.img.y += r.vy * dt;
      r.puffCd -= dt;
      if (r.puffCd <= 0) {
        r.puffCd = r.evolved ? 0.06 : 0.035;
        const back = Math.atan2(r.vy, r.vx);
        this.scene.weaponFx.smokePuff(r.img.x - Math.cos(back) * 20, r.img.y - Math.sin(back) * 20, r.evolved ? 3.5 : 6);
      }

      let detonate = r.life <= 0;
      if (!detonate && !r.evolved && (r.img.x - r.tx) ** 2 + (r.img.y - r.ty) ** 2 < 26 * 26) {
        detonate = true;
      }
      if (!detonate) {
        for (const obj of this.scene.enemies.getChildren()) {
          const e = obj as Sprite;
          if (!e.active) continue;
          const hitR = (e.getData('def') as { radius: number }).radius + 12;
          if ((e.x - r.img.x) ** 2 + (e.y - r.img.y) ** 2 <= hitR * hitR) {
            detonate = true;
            break;
          }
        }
      }

      if (detonate) {
        this.detonateRocket(r.img.x, r.img.y, r.blastRadius, r.dmg, r.knockback, r.evolved);
        r.img.destroy();
        this.rockets.splice(i, 1);
      }
    }
  }

  private detonateRocket(x: number, y: number, radius: number, dmg: number, knockback: number, evolved: boolean): void {
    sfx.playExplosion();
    this.scene.cameras.main.shake(evolved ? 85 : 135, evolved ? 0.003 : 0.005);
    this.scene.weaponFx.fireball(x, y, radius);
    this.scene.spawnShardBurst(x, y, [0xff6a4a, 0xffd35a, 0xffffff], evolved ? 8 : 14);

    for (const obj of this.scene.enemies.getChildren().slice()) {
      const e = obj as Sprite;
      if (!e.active) continue;
      const r = radius + (e.getData('def') as { radius: number }).radius;
      const dx = e.x - x;
      const dy = e.y - y;
      if (dx * dx + dy * dy <= r * r) {
        this.scene.knockbackEnemy(e, dx, dy, knockback * this.scene.synergyMods.heavyKnockbackMul);
        this.scene.damageEnemy(e, dmg, 'rocket', { weaponArchetype: 'heavy' });
      }
    }
  }

  // ------------------------------------------------ 4. Martello Gravitazionale / Pugno di Rukt
  private updateHammer(dms: number): void {
    const cfg = BALANCE.weapons.hammer;
    const lvl = this.scene.upgradeLevels.hammer ?? 0;
    if (!lvl) return;
    const evolved = Boolean(this.scene.evolvedWeapons.hammer);
    const cdMul = this.scene.getEffectiveCooldownMul();

    this.hammerCd -= dms;
    if (this.hammerCd > 0) return;

    const triggerR = cfg.triggerRange * this.scene.stats.areaMul;
    if (!this.scene.nearestEnemy(triggerR, false)) {
      this.hammerCd = 160;
      return;
    }

    const baseCd = evolved
      ? cfg.evolvedCooldownMs
      : Math.max(cfg.cooldownMinMs, cfg.cooldownBaseMs - (lvl - 1) * cfg.cooldownPerLvlMs);
    this.hammerCd = baseCd * cdMul;

    const radius = (cfg.radiusBase + (lvl - 1) * cfg.radiusPerLvl) * this.scene.stats.areaMul * (evolved ? cfg.evolvedRadiusMul : 1);
    const armorBonus = this.scene.stats.armorFlat * cfg.armorBonusPerFlat;
    const dmg = (cfg.damageBase + (lvl - 1) * cfg.damagePerLvl + armorBonus) * this.scene.stats.damageMul * this.scene.synergyMods.heavyDmgMul;

    this.performHammerSlam(this.scene.player.x, this.scene.player.y, radius, dmg, cfg.knockback, evolved);

    if (evolved) {
      this.scene.time.delayedCall(cfg.evolvedEchoDelayMs, () => {
        if (this.scene.isGameOver) return;
        this.performHammerSlam(
          this.scene.player.x,
          this.scene.player.y,
          radius * cfg.evolvedEchoRadiusMul,
          dmg * cfg.evolvedEchoDamageMul,
          cfg.knockback * 0.85,
          true,
        );
      });
    }
  }

  private performHammerSlam(x: number, y: number, radius: number, dmg: number, knockback: number, evolved: boolean): void {
    const cfg = BALANCE.weapons.hammer;
    sfx.playHammerSlam();
    this.scene.cameras.main.shake(120, 0.005);
    this.scene.weaponFx.hammerSlam(x, y, radius, evolved);
    this.scene.notifyWeaponFired('hammer');
    this.scene.spawnShardBurst(x, y, [evolved ? 0xff80b5 : 0xffd35a, 0xff5c70, 0xffffff], 12);

    for (const obj of this.scene.enemies.getChildren().slice()) {
      const e = obj as Sprite;
      if (!e.active) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const r = radius + (e.getData('def') as { radius: number }).radius;
      if (dx * dx + dy * dy <= r * r) {
        this.scene.knockbackEnemy(e, dx, dy, knockback * this.scene.synergyMods.heavyKnockbackMul);
        if (evolved) {
          this.scene.applyEnemySlow(e, cfg.evolvedSlowFactor, cfg.evolvedSlowMs * this.scene.stats.durationMul);
        }
        this.scene.damageEnemy(e, dmg, 'hammer', { weaponArchetype: 'heavy' });
      }
    }
  }

  // ------------------------------------------------ 5. Torretta AIE-486H / Gauss M68
  private updateTurrets(dt: number, dms: number): void {
    const cfg = BALANCE.weapons.turret;
    const lvl = this.scene.upgradeLevels.turret ?? 0;
    const evolved = Boolean(this.scene.evolvedWeapons.turret);
    const cdMul = this.scene.getEffectiveCooldownMul();
    const techDurMul = this.scene.synergyMods.techDurationMul;
    const techRangeMul = this.scene.synergyMods.techRangeMul;

    if (lvl > 0) {
      this.turretDeployCd -= dms;
      if (this.turretDeployCd <= 0) {
        const baseCd = Math.max(cfg.deployCooldownMinMs, cfg.deployCooldownBaseMs - (lvl - 1) * cfg.deployCooldownPerLvlMs);
        this.turretDeployCd = (evolved ? baseCd * 0.85 : baseCd) * cdMul;

        const maxActive = evolved ? cfg.evolvedMaxActive : lvl >= 4 ? cfg.maxActiveLvl4 : cfg.maxActiveBase;
        while (this.turrets.length >= maxActive) {
          const old = this.turrets.shift();
          old?.img.destroy();
        }
        const a = Math.random() * Math.PI * 2;
        const tx = this.scene.player.x + Math.cos(a) * 52;
        const ty = this.scene.player.y + Math.sin(a) * 52;
        const life = (evolved ? cfg.evolvedDurationSec : cfg.durationSec) * this.scene.stats.durationMul * techDurMul;
        const img = this.scene.add.image(tx, ty, evolved ? 'turretUnitEvo' : 'turretUnit').setDepth(7).setScale(1.25);
        this.turrets.push({ img, life, maxLife: life, fireCd: 150, evolved });
        this.scene.weaponFx.deploy(tx, ty, evolved ? 0xffd35a : 0x38f2b8);
        this.scene.notifyWeaponFired('turret');
      }
    }

    const barG = this.turretBarGfx;
    barG.clear();
    const fireInterval = evolved
      ? cfg.evolvedFireIntervalMs
      : Math.max(cfg.fireIntervalMinMs, cfg.fireIntervalBaseMs - (lvl - 1) * cfg.fireIntervalPerLvlMs);
    const range = (evolved ? cfg.evolvedRange : cfg.range) * techRangeMul;
    const dmg =
      (cfg.damageBase + (lvl - 1) * cfg.damagePerLvl) *
      this.scene.stats.damageMul *
      (evolved ? cfg.evolvedDamageMul : 1);

    for (let i = this.turrets.length - 1; i >= 0; i--) {
      const t = this.turrets[i];
      t.life -= dt;
      if (t.life <= 0) {
        t.img.destroy();
        this.turrets.splice(i, 1);
        continue;
      }

      // subtle lifetime bar below turret
      const ratio = Phaser.Math.Clamp(t.life / Math.max(0.01, t.maxLife), 0, 1);
      barG.fillStyle(0x04101a, 0.85);
      barG.fillRect(t.img.x - 16, t.img.y + 18, 32, 4);
      barG.fillStyle(t.evolved ? 0xffd35a : 0x38f2b8, 0.95);
      barG.fillRect(t.img.x - 15, t.img.y + 19, 30 * ratio, 2);

      t.fireCd -= dms;
      if (t.fireCd > 0) continue;

      const target = this.nearestEnemyExcluding(t.img.x, t.img.y, range, undefined, true);
      if (!target) {
        t.fireCd = 160;
        continue;
      }
      t.fireCd = fireInterval;
      const a = Phaser.Math.Angle.Between(t.img.x, t.img.y, target.x, target.y);
      t.img.setRotation(a);
      sfx.playTurretShoot();

      const img = this.scene.add
        .image(t.img.x + Math.cos(a) * 18, t.img.y + Math.sin(a) * 18, t.evolved ? 'gaussShot' : 'turretShot')
        .setDepth(7)
        .setRotation(a);
      this.turretShots.push({
        img,
        vx: Math.cos(a) * cfg.bulletSpeed,
        vy: Math.sin(a) * cfg.bulletSpeed,
        life: cfg.bulletLifeSec * this.scene.stats.durationMul,
        dmg,
        pierce: t.evolved ? cfg.evolvedPierce : 1,
        hitSet: new Set(),
      });
    }

    for (let i = this.turretShots.length - 1; i >= 0; i--) {
      const s = this.turretShots[i];
      s.life -= dt;
      if (s.life <= 0) {
        s.img.destroy();
        this.turretShots.splice(i, 1);
        continue;
      }
      s.img.x += s.vx * dt;
      s.img.y += s.vy * dt;

      let remove = false;
      for (const obj of this.scene.enemies.getChildren()) {
        const e = obj as Sprite;
        if (!e.active || s.hitSet.has(e)) continue;
        const r = (e.getData('def') as { radius: number }).radius + 8;
        if ((e.x - s.img.x) ** 2 + (e.y - s.img.y) ** 2 > r * r) continue;
        s.hitSet.add(e);
        this.scene.damageEnemy(e, s.dmg, 'turret', { weaponArchetype: 'tech' });
        s.pierce--;
        if (s.pierce <= 0) {
          remove = true;
          break;
        }
      }
      if (remove) {
        s.img.destroy();
        this.turretShots.splice(i, 1);
      }
    }
  }

  // ------------------------------------------------ 6. Drenaggio Energetico / Campo Rigeneratore
  private updatePowerDrain(dms: number): void {
    const cfg = BALANCE.weapons.powerDrain;
    const lvl = this.scene.upgradeLevels.powerDrain ?? 0;
    if (!lvl) return;
    const evolved = Boolean(this.scene.evolvedWeapons.powerDrain);
    const cdMul = this.scene.getEffectiveCooldownMul();

    this.empCd -= dms;
    if (this.empCd > 0) return;

    const baseCd = evolved
      ? cfg.evolvedCooldownMs
      : Math.max(cfg.cooldownMinMs, cfg.cooldownBaseMs - (lvl - 1) * cfg.cooldownPerLvlMs);
    this.empCd = baseCd * cdMul;

    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const radius =
      (cfg.radiusBase + (lvl - 1) * cfg.radiusPerLvl) *
      this.scene.stats.areaMul *
      this.scene.synergyMods.techRangeMul *
      (evolved ? cfg.evolvedRadiusMul : 1);
    const dmg =
      (cfg.damageBase + (lvl - 1) * cfg.damagePerLvl) *
      this.scene.stats.damageMul *
      (evolved ? cfg.evolvedDamageMul : 1);
    const slowMs = cfg.slowMs * this.scene.stats.durationMul * this.scene.synergyMods.techDurationMul;

    sfx.playEmpPulse();
    this.scene.weaponFx.empPulse(px, py, radius, evolved ? 0x5dff7a : 0x4da6ff);
    this.scene.notifyWeaponFired('powerDrain');

    const hitList: Sprite[] = [];
    for (const obj of this.scene.enemies.getChildren().slice()) {
      const e = obj as Sprite;
      if (!e.active) continue;
      const r = radius + (e.getData('def') as { radius: number }).radius;
      if ((e.x - px) ** 2 + (e.y - py) ** 2 <= r * r) {
        hitList.push(e);
        this.scene.applyEnemySlow(e, cfg.slowFactor, slowMs);
        this.scene.damageEnemy(e, dmg, 'emp', { weaponArchetype: 'tech', shieldDmgMul: cfg.shieldDmgMul });
      }
    }

    if (evolved && hitList.length > 0) {
      // Regenerator Field micro-heal (capped so it stays balanced)
      const heal = Math.min(cfg.evolvedHealMaxFlat, Math.max(1, Math.round(this.scene.maxHp * cfg.evolvedHealRatio)));
      if (this.scene.hp < this.scene.maxHp) {
        this.scene.hp = Math.min(this.scene.maxHp, this.scene.hp + heal);
        this.scene.spawnFloatingText(px, py - 38, `+${heal}`, '#7dff9f');
      }
      // Arc lightning to a few nearby enemies
      const arcTargets = hitList.filter((e) => e.active).slice(0, cfg.evolvedArcTargets);
      for (const target of arcTargets) {
        this.scene.weaponFx.bolt(px, py, target.x, target.y, 0x5dff7a, 5);
        this.scene.damageEnemy(target, dmg * cfg.evolvedArcDmgMul, 'emp', {
          weaponArchetype: 'tech',
          shieldDmgMul: cfg.shieldDmgMul,
        });
      }
    }
  }

  // ------------------------------------------------ targeting helpers
  private getOnScreenEnemies(range: number): Sprite[] {
    const r2 = range * range;
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    return (this.scene.enemies.getChildren() as Sprite[]).filter(
      (e) => e.active && this.scene.isEnemyOnScreen(e) && (e.x - px) ** 2 + (e.y - py) ** 2 <= r2,
    );
  }

  private pickHighestHpEnemy(range: number): Sprite | null {
    const candidates = this.getOnScreenEnemies(range);
    let best: Sprite | null = null;
    let bestHp = -1;
    let bestD2 = Infinity;
    const px = this.scene.player.x;
    const py = this.scene.player.y;
    for (const e of candidates) {
      const hp = (e.getData('hp') as number) ?? 0;
      const d2 = (e.x - px) ** 2 + (e.y - py) ** 2;
      if (hp > bestHp || (hp === bestHp && d2 < bestD2)) {
        best = e;
        bestHp = hp;
        bestD2 = d2;
      }
    }
    return best;
  }

  private pickDensestEnemy(candidates: Sprite[]): Sprite {
    let best = candidates[0];
    let bestNeighbors = -1;
    const r2 = 110 * 110;
    for (const c of candidates) {
      let neighbors = 0;
      for (const other of candidates) {
        if ((other.x - c.x) ** 2 + (other.y - c.y) ** 2 <= r2) neighbors++;
      }
      if (neighbors > bestNeighbors) {
        bestNeighbors = neighbors;
        best = c;
      }
    }
    return best;
  }

  private nearestEnemyExcluding(
    x: number,
    y: number,
    range: number,
    exclude?: Set<Sprite>,
    onScreenOnly = false,
  ): Sprite | null {
    let best: Sprite | null = null;
    let bestD2 = range * range;
    for (const obj of this.scene.enemies.getChildren()) {
      const e = obj as Sprite;
      if (!e.active || exclude?.has(e)) continue;
      if (onScreenOnly && !this.scene.isEnemyOnScreen(e)) continue;
      const d2 = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d2 < bestD2) {
        bestD2 = d2;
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
