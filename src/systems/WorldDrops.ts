import Phaser from 'phaser';
import type { GameScene, EnemyKind } from '../scenes/GameScene';
import { BALANCE } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';

export type PickupKind = 'medkit' | 'shieldCell' | 'xpMagnet';

export interface RadarBlip {
  x: number;
  y: number;
  color: number;
  radius: number;
}

const MAX_CRATES = BALANCE.drops.maxCrates;
const MAX_CHESTS = BALANCE.drops.maxChests;
const CRATE_SPAWN_INTERVAL = BALANCE.drops.crateSpawnIntervalMs;
const DESPAWN_RADIUS = BALANCE.enemies.despawnRadius;

const PICKUP_TEX: Record<PickupKind, string> = {
  medkit: 'pickup_medkit',
  shieldCell: 'pickup_shield',
  xpMagnet: 'pickup_magnet',
};

const PICKUP_COLOR: Record<PickupKind, number> = {
  medkit: 0x28e86c,
  shieldCell: 0x4fd8ff,
  xpMagnet: 0xb980ff,
};

/**
 * Gestisce tutti gli oggetti raccoglibili sulla mappa:
 * - Casse sci-fi (`crates`): si aprono automaticamente camminandoci sopra (no sparo richiesto).
 * - Pickup (`pickups`): Medkit Bio-Gel, Cella Scudo, Magnete XP (con limiti anti-spam quando
 *   le orde diventano enormi: `maxActivePickups`, `enemyPickupMinIntervalMs`, `xpMagnetCooldownMs`,
 *   riduzione progressiva `lateGameDropScaleStartSec`).
 * - Casse rifornimenti dorate (`chests`): droppate da Hunter/Carrier/Elite e dal Custode;
 *   aprono evoluzioni o potenziamenti extra.
 */
export class WorldDrops {
  crates: Phaser.GameObjects.Group;
  pickups: Phaser.GameObjects.Group;
  chests: Phaser.GameObjects.Group;
  private scene: GameScene;
  private crateSpawnCd = CRATE_SPAWN_INTERVAL;
  private lastEnemyPickupAt = -999999;
  private lastMagnetDropAt = -999999;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.crates = scene.add.group();
    this.pickups = scene.add.group();
    this.chests = scene.add.group();

    // Seed initial nearby crates at match start
    for (let i = 0; i < BALANCE.drops.initialCrates; i++) {
      const a = Math.PI * 0.3 + i * Math.PI * 0.85 + Math.random() * 0.4;
      const d = Phaser.Math.FloatBetween(260, 340);
      this.spawnCrate(Math.cos(a) * d, Math.sin(a) * d);
    }
  }

  update(dt: number, dms: number): void {
    this.crateSpawnCd -= dms;
    if (this.crateSpawnCd <= 0) {
      this.crateSpawnCd = CRATE_SPAWN_INTERVAL;
      if (this.crates.countActive() < MAX_CRATES) {
        this.spawnCrate();
      }
    }

    const px = this.scene.player.x;
    const py = this.scene.player.y;
    const now = this.scene.elapsed;

    // --- Crates (open automatically when the player walks over them) ---
    for (const obj of this.crates.getChildren().slice()) {
      const c = obj as Phaser.GameObjects.Image;
      if (!c.active) continue;
      const dist = Math.hypot(px - c.x, py - c.y);
      if (dist > DESPAWN_RADIUS) {
        const a = Math.random() * Math.PI * 2;
        const d = Phaser.Math.FloatBetween(520, 760);
        c.setPosition(px + Math.cos(a) * d, py + Math.sin(a) * d);
        continue;
      }
      if (dist < BALANCE.drops.crateOpenRadius) {
        this.openCrate(c);
        continue;
      }
      const phase = c.getData('phase') as number;
      c.setScale(1 + Math.sin(now / 280 + phase) * 0.04);
    }

    // --- Pickups ---
    for (const obj of this.pickups.getChildren().slice()) {
      const p = obj as Phaser.GameObjects.Image;
      if (!p.active) continue;
      const dx = px - p.x;
      const dy = py - p.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > DESPAWN_RADIUS * DESPAWN_RADIUS) {
        p.destroy();
        continue;
      }
      if (d2 < 24 * 24) {
        this.collectPickup(p.getData('kind') as PickupKind, p.x, p.y);
        p.destroy();
        continue;
      }
      let magnet = p.getData('magnet') as boolean;
      const mr = BALANCE.drops.pickupMagnetRadius;
      if (!magnet && d2 < mr * mr) {
        magnet = true;
        p.setData('magnet', true);
      }
      if (magnet) {
        const d = Math.sqrt(d2) || 1;
        const sp = 360;
        p.x += (dx / d) * sp * dt;
        p.y += (dy / d) * sp * dt;
        p.setData('baseY', p.y);
      } else {
        const phase = p.getData('phase') as number;
        const baseY = p.getData('baseY') as number;
        p.y = baseY + Math.sin(now / 260 + phase) * 3;
      }
      const scale = 1 + Math.sin(now / 180 + (p.getData('phase') as number)) * 0.08;
      p.setScale(scale);
    }

    // --- Brute supply chests ---
    for (const obj of this.chests.getChildren().slice()) {
      const ch = obj as Phaser.GameObjects.Image;
      if (!ch.active) continue;
      const beacon = ch.getData('beacon') as Phaser.GameObjects.Arc | undefined;
      if (beacon && beacon.active) {
        beacon.setPosition(ch.x, ch.y);
        const pulse = 1 + Math.sin(now / 200) * 0.25;
        beacon.setScale(pulse).setAlpha(0.55 + Math.sin(now / 200) * 0.25);
      }
      if (Math.hypot(px - ch.x, py - ch.y) < 34) {
        const cx = ch.x;
        const cy = ch.y;
        beacon?.destroy();
        ch.destroy();
        this.scene.openSupplyChest(cx, cy);
      }
    }
  }

  spawnCrate(x?: number, y?: number): Phaser.GameObjects.Image | null {
    if (this.crates.countActive() >= MAX_CRATES) return null;
    if (x === undefined || y === undefined) {
      const a = Math.random() * Math.PI * 2;
      const d = Phaser.Math.FloatBetween(520, 760);
      x = this.scene.player.x + Math.cos(a) * d;
      y = this.scene.player.y + Math.sin(a) * d;
    }
    const c = this.scene.add.image(x, y, 'crate').setDepth(4);
    c.setData({ phase: Math.random() * Math.PI * 2 });
    this.crates.add(c);
    return c;
  }

  openCrate(crate: Phaser.GameObjects.Image): void {
    if (!crate.active) return;
    const cx = crate.x;
    const cy = crate.y;
    crate.destroy();
    sfx.playCrateBreak();
    this.scene.spawnDeathBurst(cx, cy, 0xffb627, 10);
    this.scene.spawnShardBurst(cx, cy, [0xffb627, 0x4fd8ff, 0xffffff], 10);
    if (
      this.pickups.countActive() < BALANCE.drops.maxActivePickups &&
      Math.random() < BALANCE.drops.cratePickupChance
    ) {
      this.spawnPickup(cx, cy, this.rollPickupKind());
    } else {
      for (let i = 0; i < BALANCE.drops.crateFallbackGems; i++) {
        const ox = Phaser.Math.FloatBetween(-18, 18);
        const oy = Phaser.Math.FloatBetween(-18, 18);
        this.scene.spawnGem(cx + ox, cy + oy, 1);
      }
    }
  }

  spawnPickup(x: number, y: number, kind: PickupKind): Phaser.GameObjects.Image {
    if (kind === 'xpMagnet') this.lastMagnetDropAt = this.scene.elapsed;
    const p = this.scene.add.image(x, y, PICKUP_TEX[kind]).setDepth(4);
    p.setData({ kind, baseY: y, phase: Math.random() * Math.PI * 2, magnet: false });
    this.pickups.add(p);
    return p;
  }

  spawnSupplyChest(x: number, y: number, force = false): Phaser.GameObjects.Image | null {
    if (!force && this.chests.countActive() >= MAX_CHESTS) return null;
    const beacon = this.scene.add
      .circle(x, y, 26, 0xffd35a, 0.16)
      .setStrokeStyle(2, 0xffd35a, 0.85)
      .setDepth(3)
      .setBlendMode(Phaser.BlendModes.ADD);
    const ch = this.scene.add.image(x, y, 'supplyChest').setDepth(5);
    ch.setData({ beacon });
    this.chests.add(ch);
    this.scene.spawnRingBurst(x, y, 0xffd35a, 1);
    return ch;
  }

  maybeDropFromEnemy(x: number, y: number, kind: EnemyKind): void {
    const dCfg = BALANCE.drops;
    const eCfg = BALANCE.enemies.types[kind];
    const now = this.scene.elapsed;
    if (
      this.pickups.countActive() < dCfg.maxActivePickups &&
      now - this.lastEnemyPickupAt >= dCfg.enemyPickupMinIntervalMs
    ) {
      const sec = now / 1000;
      const damp =
        sec <= dCfg.lateGameDropScaleStartSec
          ? 1
          : Math.max(dCfg.lateGameDropMinMul, 1 - (sec - dCfg.lateGameDropScaleStartSec) / 480);
      const chance = eCfg.pickupDropChance * damp;
      if (Math.random() < chance) {
        this.lastEnemyPickupAt = now;
        const ox = eCfg.radius >= 24 ? Phaser.Math.FloatBetween(-22, 22) : 0;
        const oy = eCfg.radius >= 24 ? Phaser.Math.FloatBetween(-22, 22) : 0;
        this.spawnPickup(x + ox, y + oy, this.rollPickupKind());
      }
    }
    const chestChance = eCfg.chestDropChance ?? 0;
    if (chestChance > 0 && Math.random() < chestChance) {
      this.spawnSupplyChest(x, y, Boolean(eCfg.isMiniBoss));
    }
  }

  /** Restituisce i segnalini da disegnare sul Motion Tracker nell'HUD (casse, chest dorate, pickup). */
  getRadarBlips(): RadarBlip[] {
    const blips: RadarBlip[] = [];
    for (const obj of this.crates.getChildren()) {
      const c = obj as Phaser.GameObjects.Image;
      if (!c.active) continue;
      blips.push({ x: c.x, y: c.y, color: 0xffb627, radius: 2.2 });
    }
    for (const obj of this.chests.getChildren()) {
      const ch = obj as Phaser.GameObjects.Image;
      if (!ch.active) continue;
      blips.push({ x: ch.x, y: ch.y, color: 0xffd35a, radius: 4 });
    }
    for (const obj of this.pickups.getChildren()) {
      const p = obj as Phaser.GameObjects.Image;
      if (!p.active) continue;
      const kind = p.getData('kind') as PickupKind;
      blips.push({ x: p.x, y: p.y, color: PICKUP_COLOR[kind], radius: 2.5 });
    }
    return blips;
  }

  /** Sceglie il tipo di pickup pesando di più i medkit quando il player è sotto il 60% HP. */
  private rollPickupKind(): PickupKind {
    const w =
      this.scene.hp < this.scene.maxHp * 0.6
        ? BALANCE.drops.pickupWeightsInjured
        : BALANCE.drops.pickupWeights;
    const magnetOnGround = this.pickups
      .getChildren()
      .some((o) => o.active && (o as Phaser.GameObjects.Image).getData('kind') === 'xpMagnet');
    const magnetWeight =
      !magnetOnGround && this.scene.elapsed - this.lastMagnetDropAt >= BALANCE.drops.xpMagnetCooldownMs
        ? w.xpMagnet
        : 0;
    const total = w.medkit + w.shieldCell + magnetWeight;
    const r = Math.random() * total;
    if (r < w.medkit) return 'medkit';
    if (r < w.medkit + w.shieldCell) return 'shieldCell';
    return 'xpMagnet';
  }

  private collectPickup(kind: PickupKind, x: number, y: number): void {
    const sc = this.scene;
    sfx.playPickup(kind);
    if (kind === 'medkit') {
      const heal = Math.round(sc.maxHp * BALANCE.drops.medkitHealRatio);
      const before = sc.hp;
      sc.hp = Math.min(sc.maxHp, sc.hp + heal);
      const gained = Math.max(0, Math.round(sc.hp - before));
      sc.spawnDeathBurst(sc.player.x, sc.player.y, 0x28e86c, 12);
      sc.spawnFloatingText(sc.player.x, sc.player.y - 34, `+${gained > 0 ? gained : heal} HP`, '#5dff7a');
      sc.showHudMessage(t().messages.bioGelHud(gained > 0 ? gained : heal), 0x5dff7a);
    } else if (kind === 'shieldCell') {
      sc.refillShieldFull();
      sc.spawnRingBurst(sc.player.x, sc.player.y, 0x4fd8ff, 2);
      sc.spawnShardBurst(sc.player.x, sc.player.y, [0x4fd8ff, 0xffffff], 14);
      sc.spawnFloatingText(sc.player.x, sc.player.y - 34, t().messages.shieldFullFloat, '#4fd8ff');
      sc.showHudMessage(t().messages.shieldCellHud, 0x4fd8ff);
    } else {
      for (const obj of sc.gems.getChildren()) {
        const g = obj as Phaser.GameObjects.Image;
        if (!g.active) continue;
        g.setData('magnet', true);
        if ((g.getData('speed') as number) < 550) g.setData('speed', 550);
      }
      const wave = sc.add
        .circle(x, y, 22, 0xb980ff, 0.28)
        .setStrokeStyle(3, 0x7fffff, 0.95)
        .setDepth(8)
        .setBlendMode(Phaser.BlendModes.ADD);
      sc.tweens.add({
        targets: wave,
        scale: 18,
        alpha: 0,
        duration: 480,
        ease: 'Cubic.easeOut',
        onComplete: () => wave.destroy(),
      });
      sc.spawnFloatingText(sc.player.x, sc.player.y - 34, t().messages.magnetFloat, '#7fffff');
      sc.showHudMessage(t().messages.magnetHud, 0x7fffff);
    }
  }
}
