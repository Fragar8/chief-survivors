/**
 * Catalogo di armi attive, potenziamenti passivi e ricette di evoluzione.
 *
 * I testi (`name`, `evolvedName`, `desc`) usano getter dinamici verso `t()` (`src/i18n.ts`)
 * così riflettono sempre la lingua attiva del browser (IT/EN).
 * I livelli massimi e i requisiti arrivano da `BALANCE.upgrades` (`src/balance.ts`).
 */
import { BALANCE } from './balance';
import { t } from './i18n';

export type ArchetypeId = 'kinetic' | 'plasma' | 'heavy' | 'tech';

export const ARCHETYPE_ORDER: readonly ArchetypeId[] = ['kinetic', 'plasma', 'heavy', 'tech'];

export const ARCHETYPE_COLORS: Record<ArchetypeId, { color: number; hex: string }> = {
  kinetic: { color: 0xffd35a, hex: '#ffd35a' },
  plasma: { color: 0xd96bff, hex: '#d96bff' },
  heavy: { color: 0xff6a4a, hex: '#ff6a4a' },
  tech: { color: 0x38f2b8, hex: '#38f2b8' },
};

export type WeaponId =
  | 'ma5'
  | 'shotgun'
  | 'sniper'
  | 'grenade'
  | 'blade'
  | 'needler'
  | 'spartanLaser'
  | 'rocket'
  | 'hammer'
  | 'drone'
  | 'turret'
  | 'powerDrain';

export type PassiveId =
  | 'fireRate'
  | 'damage'
  | 'speed'
  | 'shield'
  | 'health'
  | 'magnet'
  | 'multishot'
  | 'area'
  | 'crit'
  | 'cooldown'
  | 'armor'
  | 'duration';

export type InventoryItemId = WeaponId | PassiveId;

export type UpgradeId = WeaponId | PassiveId | 'medkit';

export type UpgradeIcon = UpgradeId;

export type UpgradeCategory = 'weapon' | 'passive' | 'consumable';

/** Chiavi texture centralizzate: per sostituire un'icona procedurale basta aggiungere il PNG in public/assets/. */
export const ICON_TEXTURE_KEYS: Record<UpgradeIcon, string> = {
  ma5: 'icon_ma5',
  shotgun: 'icon_shotgun',
  sniper: 'icon_sniper',
  grenade: 'icon_grenade',
  blade: 'icon_blade',
  needler: 'icon_needler',
  spartanLaser: 'icon_spartanLaser',
  rocket: 'icon_rocket',
  hammer: 'icon_hammer',
  drone: 'icon_drone',
  turret: 'icon_turret',
  powerDrain: 'icon_powerDrain',
  fireRate: 'icon_fireRate',
  damage: 'icon_damage',
  speed: 'icon_speed',
  shield: 'icon_shield',
  health: 'icon_health',
  magnet: 'icon_magnet',
  multishot: 'icon_multishot',
  area: 'icon_area',
  crit: 'icon_crit',
  cooldown: 'icon_cooldown',
  armor: 'icon_armor',
  duration: 'icon_duration',
  medkit: 'icon_medkit',
};

export interface UpgradeDef {
  id: UpgradeId;
  readonly name: string;
  color: number;
  maxLevel: number;
  category: UpgradeCategory;
  archetype?: ArchetypeId;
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
  archetype?: ArchetypeId;
  setUnlockLabel?: string;
  setUnlockTier?: 1 | 2;
}

export const WEAPON_ARCHETYPES: Record<WeaponId, ArchetypeId> = {
  ma5: 'kinetic',
  shotgun: 'kinetic',
  sniper: 'kinetic',
  needler: 'plasma',
  blade: 'plasma',
  grenade: 'plasma',
  spartanLaser: 'heavy',
  rocket: 'heavy',
  hammer: 'heavy',
  drone: 'tech',
  turret: 'tech',
  powerDrain: 'tech',
};

export function getWeaponArchetype(id: WeaponId): ArchetypeId {
  return WEAPON_ARCHETYPES[id];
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
 * Le 12 ricette di evoluzione (1 per arma attiva):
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
    weaponId: 'shotgun',
    passiveId: 'speed',
    get evolvedName(): string {
      return t().evolutions.shotgun.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.shotgun.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
  {
    weaponId: 'sniper',
    passiveId: 'crit',
    get evolvedName(): string {
      return t().evolutions.sniper.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.sniper.desc;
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
    weaponId: 'rocket',
    passiveId: 'cooldown',
    get evolvedName(): string {
      return t().evolutions.rocket.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.rocket.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
  {
    weaponId: 'hammer',
    passiveId: 'armor',
    get evolvedName(): string {
      return t().evolutions.hammer.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.hammer.desc;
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
  {
    weaponId: 'turret',
    passiveId: 'duration',
    get evolvedName(): string {
      return t().evolutions.turret.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.turret.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
  {
    weaponId: 'powerDrain',
    passiveId: 'health',
    get evolvedName(): string {
      return t().evolutions.powerDrain.name;
    },
    get evolvedDesc(): string {
      return t().evolutions.powerDrain.desc;
    },
    requiredWeaponLevel: BALANCE.upgrades.evolutionRequirements.weaponLevel,
    requiredPassiveLevel: BALANCE.upgrades.evolutionRequirements.passiveLevel,
  },
];

/** Elenco completo degli upgrade pescabili nel menu di Level Up (12 armi + 12 passivi). */
export const UPGRADES: UpgradeDef[] = [
  {
    id: 'ma5',
    get name(): string {
      return t().items.ma5.name;
    },
    color: 0xffd35a,
    maxLevel: BALANCE.upgrades.maxLevels.ma5,
    category: 'weapon',
    archetype: 'kinetic',
    desc: (lvl) => t().items.ma5.desc(lvl),
  },
  {
    id: 'shotgun',
    get name(): string {
      return t().items.shotgun.name;
    },
    color: 0xffbe55,
    maxLevel: BALANCE.upgrades.maxLevels.shotgun,
    category: 'weapon',
    archetype: 'kinetic',
    desc: (lvl) => t().items.shotgun.desc(lvl),
  },
  {
    id: 'sniper',
    get name(): string {
      return t().items.sniper.name;
    },
    color: 0xffe48f,
    maxLevel: BALANCE.upgrades.maxLevels.sniper,
    category: 'weapon',
    archetype: 'kinetic',
    desc: (lvl) => t().items.sniper.desc(lvl),
  },
  {
    id: 'grenade',
    get name(): string {
      return t().items.grenade.name;
    },
    color: 0x5aa8ff,
    maxLevel: BALANCE.upgrades.maxLevels.grenade,
    category: 'weapon',
    archetype: 'plasma',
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
    archetype: 'plasma',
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
    archetype: 'plasma',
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
    archetype: 'heavy',
    desc: (lvl) => t().items.spartanLaser.desc(lvl),
  },
  {
    id: 'rocket',
    get name(): string {
      return t().items.rocket.name;
    },
    color: 0xff7b42,
    maxLevel: BALANCE.upgrades.maxLevels.rocket,
    category: 'weapon',
    archetype: 'heavy',
    desc: (lvl) => t().items.rocket.desc(lvl),
  },
  {
    id: 'hammer',
    get name(): string {
      return t().items.hammer.name;
    },
    color: 0xff5c70,
    maxLevel: BALANCE.upgrades.maxLevels.hammer,
    category: 'weapon',
    archetype: 'heavy',
    desc: (lvl) => t().items.hammer.desc(lvl),
  },
  {
    id: 'drone',
    get name(): string {
      return t().items.drone.name;
    },
    color: 0x38f2b8,
    maxLevel: BALANCE.upgrades.maxLevels.drone,
    category: 'weapon',
    archetype: 'tech',
    desc: (lvl) => t().items.drone.desc(lvl),
  },
  {
    id: 'turret',
    get name(): string {
      return t().items.turret.name;
    },
    color: 0x5be8ff,
    maxLevel: BALANCE.upgrades.maxLevels.turret,
    category: 'weapon',
    archetype: 'tech',
    desc: (lvl) => t().items.turret.desc(lvl),
  },
  {
    id: 'powerDrain',
    get name(): string {
      return t().items.powerDrain.name;
    },
    color: 0x4da6ff,
    maxLevel: BALANCE.upgrades.maxLevels.powerDrain,
    category: 'weapon',
    archetype: 'tech',
    desc: (lvl) => t().items.powerDrain.desc(lvl),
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
  {
    id: 'crit',
    get name(): string {
      return t().items.crit.name;
    },
    color: 0xffe45e,
    maxLevel: BALANCE.upgrades.maxLevels.crit,
    category: 'passive',
    desc: (lvl) => t().items.crit.desc(lvl),
  },
  {
    id: 'cooldown',
    get name(): string {
      return t().items.cooldown.name;
    },
    color: 0x62e6ff,
    maxLevel: BALANCE.upgrades.maxLevels.cooldown,
    category: 'passive',
    desc: (lvl) => t().items.cooldown.desc(lvl),
  },
  {
    id: 'armor',
    get name(): string {
      return t().items.armor.name;
    },
    color: 0xaebbc9,
    maxLevel: BALANCE.upgrades.maxLevels.armor,
    category: 'passive',
    desc: (lvl) => t().items.armor.desc(lvl),
  },
  {
    id: 'duration',
    get name(): string {
      return t().items.duration.name;
    },
    color: 0x5ef2a8,
    maxLevel: BALANCE.upgrades.maxLevels.duration,
    category: 'passive',
    desc: (lvl) => t().items.duration.desc(lvl),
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
