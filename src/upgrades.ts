/**
 * Catalogo di armi attive, potenziamenti passivi e ricette di evoluzione.
 *
 * I testi (`name`, `evolvedName`, `desc`) usano getter dinamici verso `t()` (`src/i18n.ts`)
 * così riflettono sempre la lingua attiva del browser (IT/EN).
 * I livelli massimi e i requisiti arrivano da `BALANCE.upgrades` (`src/balance.ts`).
 */
import { BALANCE } from './balance';
import { t } from './i18n';

export type WeaponId =
  | 'ma5'
  | 'grenade'
  | 'blade'
  | 'needler'
  | 'spartanLaser'
  | 'drone';

export type PassiveId =
  | 'fireRate'
  | 'damage'
  | 'speed'
  | 'shield'
  | 'health'
  | 'magnet'
  | 'multishot'
  | 'area';

export type InventoryItemId = WeaponId | PassiveId;

export type UpgradeId = WeaponId | PassiveId | 'medkit';

export type UpgradeIcon = UpgradeId;

export type UpgradeCategory = 'weapon' | 'passive' | 'consumable';

/** Chiavi texture centralizzate: per sostituire un'icona procedurale basta aggiungere il PNG in public/assets/. */
export const ICON_TEXTURE_KEYS: Record<UpgradeIcon, string> = {
  ma5: 'icon_ma5',
  grenade: 'icon_grenade',
  blade: 'icon_blade',
  needler: 'icon_needler',
  spartanLaser: 'icon_spartanLaser',
  drone: 'icon_drone',
  fireRate: 'icon_fireRate',
  damage: 'icon_damage',
  speed: 'icon_speed',
  shield: 'icon_shield',
  health: 'icon_health',
  magnet: 'icon_magnet',
  multishot: 'icon_multishot',
  area: 'icon_area',
  medkit: 'icon_medkit',
};

export interface UpgradeDef {
  id: UpgradeId;
  readonly name: string;
  color: number;
  maxLevel: number;
  category: UpgradeCategory;
  desc: (nextLevel: number) => string;
}

export interface EvolutionRecipe {
  weaponId: WeaponId;
  passiveId: PassiveId;
  readonly evolvedName: string;
  readonly evolvedDesc: string;
  requiredWeaponLevel: number;
  requiredPassiveLevel: number;
}

export interface UpgradeChoice {
  def: UpgradeDef;
  nextLevel: number;
  evolution?: EvolutionRecipe;
  synergyLabel?: string;
  synergyReady?: boolean;
}

export const MA5_WEAPON = {
  id: 'ma5' as const,
  get name(): string {
    return t().items.ma5.name;
  },
  color: 0xffd35a,
  maxLevel: BALANCE.upgrades.maxLevels.ma5,
};

/**
 * Le 6 ricette di evoluzione (1 per arma attiva):
 * arma al livello massimo (5) + almeno 1 livello del passivo abbinato.
 */
export const EVOLUTIONS: EvolutionRecipe[] = [
  {
    weaponId: 'ma5',
    passiveId: 'fireRate',
    get evolvedName(): string {
      return t().evolutions.ma5.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.ma5.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
  {
    weaponId: 'blade',
    passiveId: 'magnet',
    get evolvedName(): string {
      return t().evolutions.blade.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.blade.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
  {
    weaponId: 'grenade',
    passiveId: 'area',
    get evolvedName(): string {
      return t().evolutions.grenade.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.grenade.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
  {
    weaponId: 'needler',
    passiveId: 'multishot',
    get evolvedName(): string {
      return t().evolutions.needler.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.needler.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
  {
    weaponId: 'spartanLaser',
    passiveId: 'damage',
    get evolvedName(): string {
      return t().evolutions.spartanLaser.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.spartanLaser.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
  {
    weaponId: 'drone',
    passiveId: 'shield',
    get evolvedName(): string {
      return t().evolutions.drone.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.drone.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
];

/** Elenco completo degli upgrade pescabili nel menu di Level Up (6 armi + 8 passivi). */
export const UPGRADES: UpgradeDef[] = [
  {
    id: 'ma5',
    get name(): string {
      return t().items.ma5.name;
    },
    color: 0xffd35a,
    maxLevel: BALANCE.upgrades.maxLevels.ma5,
    category: 'weapon',
    desc: (lvl) => t().items.ma5.desc(lvl),
  },
  {
    id: 'grenade',
    get name(): string {
      return t().items.grenade.name;
    },
    color: 0x5aa8ff,
    maxLevel: BALANCE.upgrades.maxLevels.grenade,
    category: 'weapon',
    desc: (lvl) => t().items.grenade.desc(lvl),
  },
  {
    id: 'blade',
    get name(): string {
      return t().items.blade.name;
    },
    color: 0x8fe9ff,
    maxLevel: BALANCE.upgrades.maxLevels.blade,
    category: 'weapon',
    desc: (lvl) => t().items.blade.desc(lvl),
  },
  {
    id: 'needler',
    get name(): string {
      return t().items.needler.name;
    },
    color: 0xff5ce6,
    maxLevel: BALANCE.upgrades.maxLevels.needler,
    category: 'weapon',
    desc: (lvl) => t().items.needler.desc(lvl),
  },
  {
    id: 'spartanLaser',
    get name(): string {
      return t().items.spartanLaser.name;
    },
    color: 0xff3b3b,
    maxLevel: BALANCE.upgrades.maxLevels.spartanLaser,
    category: 'weapon',
    desc: (lvl) => t().items.spartanLaser.desc(lvl),
  },
  {
    id: 'drone',
    get name(): string {
      return t().items.drone.name;
    },
    color: 0x38f2b8,
    maxLevel: BALANCE.upgrades.maxLevels.drone,
    category: 'weapon',
    desc: (lvl) => t().items.drone.desc(lvl),
  },
  {
    id: 'fireRate',
    get name(): string {
      return t().items.fireRate.name;
    },
    color: 0xffd35a,
    maxLevel: BALANCE.upgrades.maxLevels.fireRate,
    category: 'passive',
    desc: (lvl) => t().items.fireRate.desc(lvl),
  },
  {
    id: 'damage',
    get name(): string {
      return t().items.damage.name;
    },
    color: 0xff7a4f,
    maxLevel: BALANCE.upgrades.maxLevels.damage,
    category: 'passive',
    desc: (lvl) => t().items.damage.desc(lvl),
  },
  {
    id: 'speed',
    get name(): string {
      return t().items.speed.name;
    },
    color: 0x9dff6a,
    maxLevel: BALANCE.upgrades.maxLevels.speed,
    category: 'passive',
    desc: (lvl) => t().items.speed.desc(lvl),
  },
  {
    id: 'shield',
    get name(): string {
      return t().items.shield.name;
    },
    color: 0x4fd8ff,
    maxLevel: BALANCE.upgrades.maxLevels.shield,
    category: 'passive',
    desc: (lvl) => t().items.shield.desc(lvl),
  },
  {
    id: 'health',
    get name(): string {
      return t().items.health.name;
    },
    color: 0x5dff7a,
    maxLevel: BALANCE.upgrades.maxLevels.health,
    category: 'passive',
    desc: (lvl) => t().items.health.desc(lvl),
  },
  {
    id: 'magnet',
    get name(): string {
      return t().items.magnet.name;
    },
    color: 0x7fffff,
    maxLevel: BALANCE.upgrades.maxLevels.magnet,
    category: 'passive',
    desc: (lvl) => t().items.magnet.desc(lvl),
  },
  {
    id: 'multishot',
    get name(): string {
      return t().items.multishot.name;
    },
    color: 0xffb347,
    maxLevel: BALANCE.upgrades.maxLevels.multishot,
    category: 'passive',
    desc: (lvl) => t().items.multishot.desc(lvl),
  },
  {
    id: 'area',
    get name(): string {
      return t().items.area.name;
    },
    color: 0xb980ff,
    maxLevel: BALANCE.upgrades.maxLevels.area,
    category: 'passive',
    desc: (lvl) => t().items.area.desc(lvl),
  },
];

export const MEDKIT: UpgradeDef = {
  id: 'medkit',
  get name(): string {
    return t().items.medkit.name;
  },
  color: 0xff5a6a,
  maxLevel: Infinity,
  category: 'consumable',
  desc: (lvl) => t().items.medkit.desc(lvl),
};

export function getItemColor(id: InventoryItemId): number {
  if (id === 'ma5') return MA5_WEAPON.color;
  return UPGRADES.find((u) => u.id === id)?.color ?? 0x4fd8ff;
}

export function getItemName(id: InventoryItemId): string {
  if (id === 'ma5') return MA5_WEAPON.name;
  return UPGRADES.find((u) => u.id === id)?.name ?? id.toUpperCase();
}

export function getWeaponDisplayName(id: WeaponId, evolved: boolean): string {
  if (evolved) {
    const evo = EVOLUTIONS.find((r) => r.weaponId === id);
    if (evo) return evo.evolvedName;
  }
  return getItemName(id);
}
