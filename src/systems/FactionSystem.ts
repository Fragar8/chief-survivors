import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE, type EnemyTypeConfig, type FactionKey } from '../balance';
import { t } from '../i18n';

type Sprite = Phaser.Physics.Arcade.Sprite;

const ALLY_COLOR = 0x5ce1ff;

interface Ally {
  sprite: Phaser.GameObjects.Image;
  hp: number;
  target: Sprite | null;
  attackCd: number;
  slot: number; // angolo di pattuglia attorno al giocatore
}

/**
 * Guerra tra fazioni su Alta Opera (High Charity): gli Elite Separatisti intercettano e combattono
 * i nemici accanto al giocatore, mentre Brute Lealisti (`loyalist`) e Flood (`flood`) continuano
 * sempre ad avanzare verso il giocatore scontrandosi tra loro e con gli alleati lungo il tragitto.
 * Bersagli e danni si ricalcolano ogni `tickMs`, non a ogni frame, e solo per i nemici vicini.
 * I colpi tra fazioni non contano come uccisioni.
 */
export class FactionSystem {
  private scene: GameScene;
  private allies: Ally[] = [];
  private hpGfx: Phaser.GameObjects.Graphics;
  private reinforcing = false;
  private reinforceCd = 0;
  private tickCd = 0;
  private nextSlot = 0;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.hpGfx = scene.add.graphics().setDepth(12);
  }

  getAllies(): readonly { x: number; y: number }[] {
    return this.allies.map((a) => a.sprite);
  }

  /** Primo gruppo di ribelli; da qui i caduti vengono rimpiazzati fino a `stopReinforcements`. */
  start(): void {
    const cfg = BALANCE.factions;
    this.reinforcing = true;
    this.reinforceCd = cfg.reinforceMs;
    while (this.allies.length < cfg.maxAllies) this.spawnAlly();
  }

  stopReinforcements(): void {
    this.reinforcing = false;
  }

  clearAllies(): void {
    this.reinforcing = false;
    for (const a of this.allies) a.sprite.destroy();
    this.allies = [];
    this.hpGfx.clear();
  }

  hideOnEnd(): void {
    this.hpGfx.clear();
  }

  private spawnAlly(): void {
    const cfg = BALANCE.factions;
    const slot = this.nextSlot++ * 2.4; // angolo aureo: i ribelli non si sovrappongono
    const x = this.scene.player.x + Math.cos(slot) * cfg.patrolRadius * 2;
    const y = this.scene.player.y + Math.sin(slot) * cfg.patrolRadius * 2;
    const sprite = this.scene.add.image(x, y, 'rebelElite').setDepth(7);
    sprite.setScale(cfg.allyDisplayH / sprite.height);
    this.allies.push({ sprite, hp: cfg.allyHp, target: null, attackCd: 0, slot });
    this.scene.spawnRingBurst(x, y, ALLY_COLOR, 1);
  }

  update(dt: number, dms: number): void {
    if (this.reinforcing && this.allies.length < BALANCE.factions.maxAllies) {
      this.reinforceCd -= dms;
      if (this.reinforceCd <= 0) {
        this.reinforceCd = BALANCE.factions.reinforceMs;
        this.spawnAlly();
      }
    }
    this.tickCd -= dms;
    if (this.tickCd <= 0) {
      this.tickCd = BALANCE.factions.tickMs;
      this.tick();
    }
    this.moveAllies(dt, dms);
  }

  /** Assegna i bersagli e applica i danni da contatto tra fazioni e contro i ribelli. */
  private tick(): void {
    const cfg = BALANCE.factions;
    const { x: px, y: py } = this.scene.player;
    const near: Sprite[] = [];
    const byFaction: Record<FactionKey, Sprite[]> = { loyalist: [], flood: [] };
    for (const obj of this.scene.enemies.getChildren()) {
      const e = obj as Sprite;
      if (!e.active) continue;
      const faction = this.defOf(e).faction;
      if ((e.x - px) ** 2 + (e.y - py) ** 2 > cfg.activeRadius ** 2) continue;
      near.push(e);
      if (faction) byFaction[faction].push(e);
    }

    for (const ally of this.allies) {
      ally.target = this.nearest(near, ally.sprite.x, ally.sprite.y, cfg.allySightRadius);
    }

    const hits: [Sprite, number][] = [];
    for (const faction of ['loyalist', 'flood'] as const) {
      const rivals = byFaction[faction === 'loyalist' ? 'flood' : 'loyalist'];
      for (const e of byFaction[faction]) {
        const def = this.defOf(e);
        // I nemici avanzano sempre verso il giocatore, ma scambiano danni in mischia con gli alleati e i rivali che incrociano
        let closestAlly: Ally | null = null;
        let closestAllyD = def.radius + cfg.contactMargin;
        for (const ally of this.allies) {
          const d = Math.hypot(ally.sprite.x - e.x, ally.sprite.y - e.y);
          if (d <= closestAllyD) {
            closestAllyD = d;
            closestAlly = ally;
          }
        }
        if (closestAlly) {
          closestAlly.hp -= def.damage * cfg.allyDamageTakenMul;
          continue;
        }
        const rival = this.nearest(rivals, e.x, e.y, def.radius + cfg.contactMargin + 36);
        if (rival) {
          const d = Math.hypot(rival.x - e.x, rival.y - e.y);
          if (d <= def.radius + this.defOf(rival).radius + cfg.contactMargin) {
            hits.push([rival, def.damage * cfg.factionDamageMul]);
          }
        }
      }
    }
    // Danni applicati alla fine: le morti non alterano gli elenchi mentre vengono letti
    for (const [e, dmg] of hits) this.scene.damageEnemyByFaction(e, dmg);

    for (let i = this.allies.length - 1; i >= 0; i--) {
      const { sprite, hp } = this.allies[i];
      if (hp > 0) continue;
      this.scene.spawnShardBurst(sprite.x, sprite.y, [ALLY_COLOR, 0xffffff], 14);
      sprite.destroy();
      this.allies.splice(i, 1);
      if (!this.allies.length && !this.reinforcing) {
        this.scene.hud().showRadioMessage('rebel', t().radio.lines.rebelsLost, 4000, true);
      }
    }
  }

  private moveAllies(dt: number, dms: number): void {
    const cfg = BALANCE.factions;
    this.hpGfx.clear();
    for (const ally of this.allies) {
      const s = ally.sprite;
      const { x: px, y: py } = this.scene.player;
      const far = Math.hypot(px - s.x, py - s.y) > cfg.leashRadius;
      const target = !far && ally.target?.active ? ally.target : null;
      const gx = target ? target.x : px + Math.cos(ally.slot) * cfg.patrolRadius;
      const gy = target ? target.y : py + Math.sin(ally.slot) * cfg.patrolRadius;
      const dx = gx - s.x;
      const dy = gy - s.y;
      const d = Math.hypot(dx, dy) || 1;
      const stop = target ? this.defOf(target).radius + 20 : 8;
      if (d > stop) {
        const step = Math.min(d - stop, cfg.allySpeed * (far ? 1.8 : 1) * dt);
        s.x += (dx / d) * step;
        s.y += (dy / d) * step;
      }
      if (Math.abs(dx) > 4) s.setFlipX(dx < 0);
      s.setRotation(Math.sin(this.scene.elapsed * 0.006 + ally.slot) * 0.08);

      ally.attackCd -= dms;
      if (target && ally.attackCd <= 0 && d <= stop + 14) {
        ally.attackCd = cfg.allyAttackMs;
        this.scene.spawnShardBurst(target.x, target.y, ALLY_COLOR, 3);
        this.scene.damageEnemyByFaction(target, cfg.allyDamage);
      }

      const w = 34;
      const by = s.y - cfg.allyDisplayH * 0.62;
      this.hpGfx.fillStyle(0x050a10, 0.8);
      this.hpGfx.fillRect(s.x - w / 2 - 1, by - 1, w + 2, 5);
      this.hpGfx.fillStyle(ALLY_COLOR, 1);
      this.hpGfx.fillRect(s.x - w / 2, by, w * Phaser.Math.Clamp(ally.hp / cfg.allyHp, 0, 1), 3);
    }
  }

  private nearest(list: Sprite[], x: number, y: number, range: number): Sprite | null {
    let best: Sprite | null = null;
    let bestD = range * range;
    for (const e of list) {
      const d = (e.x - x) ** 2 + (e.y - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private defOf(e: Sprite): EnemyTypeConfig {
    return e.getData('def') as EnemyTypeConfig;
  }
}
