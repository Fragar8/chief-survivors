/**
 * Potenziamenti permanenti acquistabili con i crediti dal menu principale.
 * I livelli sono salvati in `SaveData.permanentUpgrades`; costi ed effetti stanno in `BALANCE.metaUpgrades`.
 */
import { BALANCE } from './balance';
import { getSave, recordPurchase } from './saveManager';
import { ICON_TEXTURE_KEYS } from './upgrades';

export type MetaUpgradeId = 'health' | 'shield' | 'damage' | 'speed' | 'magnet' | 'xp' | 'reroll';

export interface MetaUpgradeDef {
  id: MetaUpgradeId;
  /** Chiave texture dell'icona (di solito quella del passivo equivalente). */
  icon: string;
  color: number;
  perLevel: number;
  /** `flat` = punti aggiunti, `pct` = frazione (0.04 = +4%). */
  unit: 'flat' | 'pct';
}

const P = BALANCE.metaUpgrades.perLevel;

export const META_UPGRADES: readonly MetaUpgradeDef[] = [
  { id: 'health', icon: ICON_TEXTURE_KEYS.health, color: 0x5dff7a, perLevel: P.health, unit: 'flat' },
  { id: 'shield', icon: ICON_TEXTURE_KEYS.shield, color: 0x4fd8ff, perLevel: P.shield, unit: 'flat' },
  { id: 'damage', icon: ICON_TEXTURE_KEYS.damage, color: 0xff6a4a, perLevel: P.damage, unit: 'pct' },
  { id: 'speed', icon: ICON_TEXTURE_KEYS.speed, color: 0xffd35a, perLevel: P.speed, unit: 'pct' },
  { id: 'magnet', icon: ICON_TEXTURE_KEYS.magnet, color: 0x7fffff, perLevel: P.magnet, unit: 'pct' },
  { id: 'xp', icon: ICON_TEXTURE_KEYS.duration, color: 0xc27bff, perLevel: P.xp, unit: 'pct' },
  { id: 'reroll', icon: 'icon_reroll', color: 0xff8ad8, perLevel: P.reroll, unit: 'flat' },
];

export const META_MAX_LEVEL = BALANCE.metaUpgrades.costs.length;

/** Livello acquistato, limitato al massimo (un salvataggio importato può contenere qualsiasi numero). */
export function getMetaLevel(id: MetaUpgradeId): number {
  return Math.min(META_MAX_LEVEL, getSave().permanentUpgrades[id] ?? 0);
}

/** Costo del prossimo livello, `null` se già al massimo. */
export function getMetaNextCost(id: MetaUpgradeId): number | null {
  const lvl = getMetaLevel(id);
  return lvl >= META_MAX_LEVEL ? null : BALANCE.metaUpgrades.costs[lvl];
}

export function buyMetaUpgrade(id: MetaUpgradeId): boolean {
  const cost = getMetaNextCost(id);
  return cost !== null && recordPurchase(id, cost).ok;
}

export function formatMetaBonus(def: MetaUpgradeDef, level: number): string {
  const v = def.perLevel * level;
  return def.unit === 'pct' ? `+${Math.round(v * 100)}%` : `+${v}`;
}

/** Bonus totali correnti (punti per salute/scudo/risorteggi, frazioni per gli altri). */
export function getMetaBonuses(): Record<MetaUpgradeId, number> {
  const out: Record<MetaUpgradeId, number> = { health: 0, shield: 0, damage: 0, speed: 0, magnet: 0, xp: 0, reroll: 0 };
  for (const def of META_UPGRADES) out[def.id] = def.perLevel * getMetaLevel(def.id);
  return out;
}
