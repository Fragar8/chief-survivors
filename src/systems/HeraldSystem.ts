import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';
import { BossBeams } from './BossBeams';

type Sprite = Phaser.Physics.Arcade.Sprite;

const HERALD_COLOR = 0x3fe0c5;

/**
 * Araldo di Vetro (fine della tappa 1): orbita attorno al giocatore, spara un ventaglio
 * di raggi segnalato in anticipo e si teletrasporta.
 */
export class HeraldSystem {
  private scene: GameScene;
  private beams: BossBeams;
  private boss: Sprite | null = null;
  private strafeDir = 1;
  private strafeFlipCd = 0;
  private fireCd = 0;
  private chargeTimer = 0;
  private aimAngle = 0;
  private teleportCd = 0;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.beams = new BossBeams(scene);
  }

  getBossHealth(): { hp: number; maxHp: number } | null {
    if (!this.boss?.active) return null;
    return {
      hp: Math.max(0, Math.round(this.boss.getData('hp') as number)),
      maxHp: Math.round(this.boss.getData('maxHp') as number),
    };
  }

  spawn(): void {
    if (this.boss?.active) return;
    const cfg = BALANCE.herald;
    const { x, y } = this.scene.player;
    this.boss = this.scene.spawnBossEnemy('herald', x + cfg.preferredDist, y - 60);
    this.strafeFlipCd = 3500;
    this.fireCd = 1800;
    this.chargeTimer = 0;
    this.teleportCd = cfg.teleportCooldownMs;
    this.scene.cameras.main.flash(240, 255, 190, 90);
    this.scene.cameras.main.shake(220, 0.006);
    this.arrivalFx();
  }

  onDefeated(x: number, y: number): void {
    this.boss = null;
    this.beams.clear();
    sfx.playExplosion();
    this.scene.cameras.main.flash(260, 255, 200, 110);
    this.scene.cameras.main.shake(360, 0.01);
    this.scene.spawnRingBurst(x, y, HERALD_COLOR, 3);
    this.scene.spawnDeathBurst(x, y, HERALD_COLOR, 30);
    this.scene.spawnShardBurst(x, y, [HERALD_COLOR, 0xb99cff, 0xffffff], 28);
    this.scene.onHeraldDefeated();
  }

  hideOnGameOver(): void {
    this.beams.clear();
  }

  update(dt: number, dms: number): void {
    this.beams.draw(dt);
    const boss = this.boss;
    if (!boss?.active) return;
    const cfg = BALANCE.herald;
    const { x: px, y: py } = this.scene.player;
    const dx = px - boss.x;
    const dy = py - boss.y;
    const dist = Math.hypot(dx, dy) || 1;

    this.strafeFlipCd -= dms;
    if (this.strafeFlipCd <= 0) {
      this.strafeFlipCd = Phaser.Math.FloatBetween(2600, 4600);
      this.strafeDir *= -1;
    }
    const radial = dist > cfg.preferredDist + 40 ? 1 : dist < cfg.preferredDist - 60 ? -0.9 : 0;
    const vx = (dx / dist) * radial - (dy / dist) * this.strafeDir * 0.8;
    const vy = (dy / dist) * radial + (dx / dist) * this.strafeDir * 0.8;
    const len = Math.hypot(vx, vy) || 1;
    const speed = (boss.getData('speed') as number) * (this.chargeTimer > 0 ? 0.3 : 1);
    boss.setVelocity((vx / len) * speed, (vy / len) * speed);
    boss.setRotation(Math.sin(this.scene.elapsed / 380) * 0.07).setFlipX(dx < 0);

    if (this.chargeTimer > 0) {
      this.updateCharge(boss, dt);
      return;
    }
    this.fireCd -= dms;
    this.teleportCd -= dms;
    if (this.teleportCd <= 0 || dist > cfg.maxDist) {
      this.teleport(boss);
    } else if (this.fireCd <= 0) {
      this.fireCd = cfg.fireCooldownMs;
      this.chargeTimer = cfg.chargeSec;
    }
  }

  private updateCharge(boss: Sprite, dt: number): void {
    const cfg = BALANCE.herald;
    this.chargeTimer -= dt;
    const locked = this.chargeTimer <= cfg.lockSec;
    if (!locked) this.aimAngle = Math.atan2(this.scene.player.y - boss.y, this.scene.player.x - boss.x);
    const fire = this.chargeTimer <= 0;
    const pulse = 0.4 + 0.5 * Math.abs(Math.sin(this.scene.elapsed / 45));
    let hit = false;
    for (let i = 0; i < cfg.beamCount; i++) {
      const a = this.aimAngle + (i - (cfg.beamCount - 1) / 2) * cfg.beamSpreadRad;
      const x2 = boss.x + Math.cos(a) * cfg.beamLength;
      const y2 = boss.y + Math.sin(a) * cfg.beamLength;
      if (!fire) {
        this.beams.gfx.lineStyle(locked ? 4 : 2.5, locked ? 0xffffff : HERALD_COLOR, pulse);
        this.beams.gfx.lineBetween(boss.x, boss.y, x2, y2);
        continue;
      }
      this.beams.add({ x1: boss.x, y1: boss.y, x2, y2, halfWidth: cfg.beamHalfWidth, color: HERALD_COLOR, life: 0.28 });
      hit ||= this.beams.hitsPlayer(boss.x, boss.y, x2, y2, cfg.beamHalfWidth);
    }
    if (!fire) return;
    this.chargeTimer = 0;
    sfx.playLaserBeam();
    this.scene.cameras.main.shake(120, 0.005);
    if (hit) this.scene.damagePlayer(cfg.beamDamage);
  }

  private teleport(boss: Sprite): void {
    const cfg = BALANCE.herald;
    this.teleportCd = cfg.teleportCooldownMs;
    this.fireCd = Math.max(this.fireCd, 700); // mai un colpo immediato appena riapparso
    this.arrivalFx();
    const a = Math.random() * Math.PI * 2;
    // reset() sposta anche il corpo fisico, altrimenti la velocità residua falserebbe la posizione
    (boss.body as Phaser.Physics.Arcade.Body).reset(
      this.scene.player.x + Math.cos(a) * cfg.preferredDist,
      this.scene.player.y + Math.sin(a) * cfg.preferredDist,
    );
    this.arrivalFx();
  }

  private arrivalFx(): void {
    if (!this.boss) return;
    this.scene.spawnRingBurst(this.boss.x, this.boss.y, HERALD_COLOR, 2);
    this.scene.spawnShardBurst(this.boss.x, this.boss.y, [HERALD_COLOR, 0xffffff], 14);
  }

  getName(): string {
    return t().hud.heraldBossName;
  }
}
