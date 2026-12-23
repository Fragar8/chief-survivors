/**
 * Catalogo dedicato dell'INDICE (grimorio delle sinergie e degli archetipi in stile Vampire Survivors,
 * accessibile dal Menu Pausa).
 *
 * Manteniamo questo modulo separato da `UPGRADES` / `EVOLUTIONS` (`src/upgrades.ts`) così da poter
 * mostrare sia le 6 evoluzioni attualmente giocabili sia l'anteprima delle 6 evoluzioni e dei 4 Set
 * di Archetipo previsti nello Step 2, senza alterare i pescaggi del Level Up.
 */
import { t } from './i18n';
import {
  ICON_TEXTURE_KEYS,
  type PassiveId,
  type UpgradeIcon,
  type WeaponId,
} from './upgrades';

export type ArchetypeId = 'kinetic' | 'plasma' | 'heavy' | 'tech';

export type GrimoireStatus = 'active' | 'coming_soon';

export type UpcomingWeaponId =
  | 'shotgun'
  | 'sniper'
  | 'rocket'
  | 'hammer'
  | 'turret'
  | 'powerDrain';

export type UpcomingPassiveId =
  | 'crit'
  | 'cooldown'
  | 'armor'
  | 'duration';

export type GrimoireWeaponId = WeaponId | UpcomingWeaponId;
export type GrimoirePassiveId = PassiveId | UpcomingPassiveId;
export type GrimoireIconId = UpgradeIcon | UpcomingWeaponId | UpcomingPassiveId;

/** Chiavi texture centralizzate per tutte le icone dell'Indice (attive + anteprima Step 2). */
export const GRIMOIRE_ICON_KEYS: Record<GrimoireIconId, string> = {
  ...ICON_TEXTURE_KEYS,
  shotgun: 'icon_shotgun',
  sniper: 'icon_sniper',
  rocket: 'icon_rocket',
  hammer: 'icon_hammer',
  turret: 'icon_turret',
  powerDrain: 'icon_powerDrain',
  crit: 'icon_crit',
  cooldown: 'icon_cooldown',
  armor: 'icon_armor',
  duration: 'icon_duration',
};

export interface GrimoireArchetypeEntry {
  id: ArchetypeId;
  color: number;
  hex: string;
  weapons: readonly [GrimoireWeaponId, GrimoireWeaponId, GrimoireWeaponId];
}

export const GRIMOIRE_ARCHETYPES: readonly GrimoireArchetypeEntry[] = [
  {
    id: 'kinetic',
    color: 0xffd35a,
    hex: '#ffd35a',
    weapons: ['ma5', 'shotgun', 'sniper'],
  },
  {
    id: 'plasma',
    color: 0xd96bff,
    hex: '#d96bff',
    weapons: ['needler', 'blade', 'grenade'],
  },
  {
    id: 'heavy',
    color: 0xff6a4a,
    hex: '#ff6a4a',
    weapons: ['spartanLaser', 'rocket', 'hammer'],
  },
  {
    id: 'tech',
    color: 0x38f2b8,
    hex: '#38f2b8',
    weapons: ['drone', 'turret', 'powerDrain'],
  },
];

export interface GrimoireEvolutionEntry {
  weaponId: GrimoireWeaponId;
  passiveId: GrimoirePassiveId;
  archetype: ArchetypeId;
  status: GrimoireStatus;
  accentColor: number;
}

/** Tutte le 12 ricette di evoluzione: 6 attive in alto + 6 in arrivo (Step 2) in basso. */
export const GRIMOIRE_EVOLUTIONS: readonly GrimoireEvolutionEntry[] = [
  // --- Attuali (6 giocabili) ---
  { weaponId: 'ma5', passiveId: 'fireRate', archetype: 'kinetic', status: 'active', accentColor: 0xffd35a },
  { weaponId: 'grenade', passiveId: 'area', archetype: 'plasma', status: 'active', accentColor: 0x5aa8ff },
  { weaponId: 'blade', passiveId: 'magnet', archetype: 'plasma', status: 'active', accentColor: 0x8fe9ff },
  { weaponId: 'needler', passiveId: 'multishot', archetype: 'plasma', status: 'active', accentColor: 0xff5ce6 },
  { weaponId: 'spartanLaser', passiveId: 'damage', archetype: 'heavy', status: 'active', accentColor: 0xff3b3b },
  { weaponId: 'drone', passiveId: 'shield', archetype: 'tech', status: 'active', accentColor: 0x38f2b8 },
  // --- In arrivo (6 Step 2) ---
  { weaponId: 'shotgun', passiveId: 'speed', archetype: 'kinetic', status: 'coming_soon', accentColor: 0xffd35a },
  { weaponId: 'sniper', passiveId: 'crit', archetype: 'kinetic', status: 'coming_soon', accentColor: 0xffd35a },
  { weaponId: 'rocket', passiveId: 'cooldown', archetype: 'heavy', status: 'coming_soon', accentColor: 0xff6a4a },
  { weaponId: 'hammer', passiveId: 'armor', archetype: 'heavy', status: 'coming_soon', accentColor: 0xff6a4a },
  { weaponId: 'turret', passiveId: 'duration', archetype: 'tech', status: 'coming_soon', accentColor: 0x38f2b8 },
  { weaponId: 'powerDrain', passiveId: 'health', archetype: 'tech', status: 'coming_soon', accentColor: 0x38f2b8 },
];

const UPCOMING_WEAPON_SET = new Set<string>([
  'shotgun',
  'sniper',
  'rocket',
  'hammer',
  'turret',
  'powerDrain',
]);

const UPCOMING_PASSIVE_SET = new Set<string>([
  'crit',
  'cooldown',
  'armor',
  'duration',
]);

export function getArchetypeMeta(id: ArchetypeId): GrimoireArchetypeEntry {
  return GRIMOIRE_ARCHETYPES.find((a) => a.id === id) ?? GRIMOIRE_ARCHETYPES[0];
}

export function getGrimoireItemName(id: GrimoireWeaponId | GrimoirePassiveId): string {
  if (UPCOMING_WEAPON_SET.has(id) || UPCOMING_PASSIVE_SET.has(id)) {
    return t().index.upcomingItems[id as UpcomingWeaponId | UpcomingPassiveId];
  }
  return t().items[id as WeaponId | PassiveId].name;
}

export function getGrimoireEvoName(weaponId: GrimoireWeaponId): string {
  if (UPCOMING_WEAPON_SET.has(weaponId)) {
    return t().index.upcomingEvolutions[weaponId as UpcomingWeaponId].name;
  }
  return t().evolutions[weaponId as WeaponId].name;
}

export function getGrimoireEvoDesc(weaponId: GrimoireWeaponId): string {
  if (UPCOMING_WEAPON_SET.has(weaponId)) {
    return t().index.upcomingEvolutions[weaponId as UpcomingWeaponId].desc;
  }
  return t().evolutions[weaponId as WeaponId].desc;
}
