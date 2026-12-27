/**
 * Ambienti di test prefabbricati accessibili dalla schermata iniziale e dal menu `[T] TEST`.
 * Permettono di saltare direttamente a qualsiasi fase/bossfight con un equipaggiamento coerente.
 * Attivi solo in locale (`import.meta.env.DEV`) oppure aggiungendo `?test=1` all'URL in produzione.
 */
import type { EnemyTypeKey } from './balance';
import type { CampaignId } from './campaigns/types';
import type { PassiveId, WeaponId } from './upgrades';

export type TestPresetId =
  | 'normal'
  | 'phase1_jackals'
  | 'phase2_resistance'
  | 'phase2_hunter'
  | 'phase3_flood'
  | 'phase4_betrayal'
  | 'arena_all'
  | 'h2_cairo'
  | 'h2_newMombasa'
  | 'h2_scarab'
  | 'h2_deltaHalo'
  | 'h2_regret'
  | 'h2_gravemind'
  | 'h2_highCharity'
  | 'h2_flood'
  | 'h2_tartarus';

export interface TestPreset {
  id: TestPresetId;
  campaignId?: CampaignId; // predefinita: 'halo1'
  labelIt: string;
  labelEn: string;
  tag: string;
  color: number;
  startSec: number;
  playerLevel: number;
  weapons: readonly { id: WeaponId; level: number; evolved?: boolean }[];
  passives: readonly { id: PassiveId; level: number }[];
  initialEnemies?: readonly { kind: EnemyTypeKey; count: number; radius?: number }[];
  freezeTimer?: boolean; // se true, blocca il timer e la progressione fasi (modalità sandbox)
}

/** Restituisce true in modalità sviluppo Vite (`npm run dev`) o se l'URL contiene `?test=1`. */
export function isDevTestMode(): boolean {
  if (import.meta.env.DEV) return true;
  if (typeof window === 'undefined') return false;
  return new URLSearchParams(window.location.search).has('test');
}

export const TEST_PRESETS: readonly TestPreset[] = [
  {
    id: 'normal',
    labelIt: 'PARTITA NORMALE',
    labelEn: 'NORMAL MATCH',
    tag: '08:30',
    color: 0x4fd8ff,
    startSec: 0,
    playerLevel: 1,
    weapons: [{ id: 'ma5', level: 1 }],
    passives: [],
  },
  {
    id: 'phase1_jackals',
    labelIt: 'FASE 1 · JACKAL',
    labelEn: 'PHASE 1 · JACKALS',
    tag: '07:00',
    color: 0x4fd8ff,
    startSec: 90,
    playerLevel: 5,
    weapons: [
      { id: 'ma5', level: 3 },
      { id: 'grenade', level: 2 },
    ],
    passives: [
      { id: 'fireRate', level: 1 },
      { id: 'damage', level: 1 },
    ],
  },
  {
    id: 'phase2_resistance',
    labelIt: 'FASE 2 · RESISTENZA',
    labelEn: 'PHASE 2 · RESISTANCE',
    tag: '05:31',
    color: 0xb99cff,
    startSec: 179,
    playerLevel: 12,
    weapons: [
      { id: 'ma5', level: 5 },
      { id: 'grenade', level: 3 },
      { id: 'blade', level: 3 },
    ],
    passives: [
      { id: 'fireRate', level: 2 },
      { id: 'damage', level: 2 },
      { id: 'speed', level: 1 },
      { id: 'area', level: 1 },
    ],
  },
  {
    id: 'phase2_hunter',
    labelIt: 'FASE 2 · HUNTER',
    labelEn: 'PHASE 2 · HUNTER',
    tag: '04:02',
    color: 0x42e858,
    startSec: 268,
    playerLevel: 18,
    weapons: [
      { id: 'ma5', level: 5 },
      { id: 'needler', level: 4 },
      { id: 'blade', level: 4 },
    ],
    passives: [
      { id: 'fireRate', level: 2 },
      { id: 'damage', level: 3 },
      { id: 'shield', level: 2 },
      { id: 'area', level: 2 },
    ],
  },
  {
    id: 'phase3_flood',
    labelIt: 'FASE 3 · FLOOD',
    labelEn: 'PHASE 3 · FLOOD',
    tag: '02:31',
    color: 0xc8f05a,
    startSec: 359,
    playerLevel: 26,
    weapons: [
      { id: 'ma5', level: 5, evolved: true },
      { id: 'grenade', level: 5 },
      { id: 'blade', level: 5 },
      { id: 'needler', level: 4 },
    ],
    passives: [
      { id: 'fireRate', level: 3 },
      { id: 'area', level: 3 },
      { id: 'damage', level: 3 },
      { id: 'shield', level: 3 },
      { id: 'magnet', level: 2 },
      { id: 'speed', level: 2 },
    ],
  },
  {
    id: 'phase4_betrayal',
    labelIt: 'FASE 4 · FUGA',
    labelEn: 'PHASE 4 · ESCAPE',
    tag: '00:03 → BOSS',
    color: 0xff5a4a,
    startSec: 507,
    playerLevel: 34,
    weapons: [
      { id: 'ma5', level: 5, evolved: true },
      { id: 'blade', level: 5, evolved: true },
      { id: 'needler', level: 5, evolved: true },
      { id: 'spartanLaser', level: 5 },
      { id: 'drone', level: 4 },
    ],
    passives: [
      { id: 'fireRate', level: 4 },
      { id: 'damage', level: 4 },
      { id: 'magnet', level: 3 },
      { id: 'multishot', level: 3 },
      { id: 'shield', level: 3 },
      { id: 'speed', level: 3 },
    ],
    initialEnemies: [
      { kind: 'floodInfection', count: 10, radius: 340 },
      { kind: 'floodHuman', count: 4, radius: 380 },
      { kind: 'floodCovenant', count: 3, radius: 420 },
      { kind: 'floodCarrier', count: 2, radius: 440 },
    ],
  },
  {
    id: 'arena_all',
    labelIt: 'ARENA · TUTTI I NEMICI',
    labelEn: 'ARENA · ALL ENEMIES',
    tag: 'SANDBOX',
    color: 0xffd35a,
    startSec: 0,
    playerLevel: 16,
    freezeTimer: true,
    weapons: [
      { id: 'shotgun', level: 4 },
      { id: 'sniper', level: 4 },
      { id: 'rocket', level: 3 },
      { id: 'hammer', level: 3 },
      { id: 'turret', level: 3 },
      { id: 'powerDrain', level: 3 },
    ],
    passives: [
      { id: 'crit', level: 2 },
      { id: 'cooldown', level: 2 },
      { id: 'armor', level: 2 },
      { id: 'duration', level: 2 },
    ],
    initialEnemies: [
      { kind: 'grunt', count: 2, radius: 320 },
      { kind: 'jackal', count: 2, radius: 320 },
      { kind: 'eliteRifle', count: 2, radius: 320 },
      { kind: 'eliteSword', count: 1, radius: 320 },
      { kind: 'hunter', count: 1, radius: 340 },
      { kind: 'floodInfection', count: 4, radius: 300 },
      { kind: 'floodHuman', count: 2, radius: 320 },
      { kind: 'floodCovenant', count: 1, radius: 330 },
      { kind: 'floodCarrier', count: 2, radius: 350 },
    ],
  },
  {
    id: 'h2_cairo',
    campaignId: 'halo2',
    labelIt: 'HALO 2 · CAIRO',
    labelEn: 'HALO 2 · CAIRO',
    tag: '07:54',
    color: 0x7ce6ff,
    startSec: 26,
    playerLevel: 2,
    weapons: [{ id: 'ma5', level: 2 }],
    passives: [],
  },
  {
    id: 'h2_newMombasa',
    campaignId: 'halo2',
    labelIt: 'HALO 2 · NUOVA MOMBASA',
    labelEn: 'HALO 2 · NEW MOMBASA',
    tag: '07:18',
    color: 0xffb46b,
    startSec: 62,
    playerLevel: 3,
    weapons: [
      { id: 'ma5', level: 2 },
      { id: 'grenade', level: 1 },
    ],
    passives: [{ id: 'fireRate', level: 1 }],
  },
  {
    id: 'h2_scarab',
    campaignId: 'halo2',
    labelIt: 'HALO 2 · SCARAB',
    labelEn: 'HALO 2 · SCARAB',
    tag: '06:28',
    color: 0x58ff7a,
    startSec: 112,
    playerLevel: 7,
    weapons: [
      { id: 'ma5', level: 3 },
      { id: 'grenade', level: 2 },
      { id: 'blade', level: 1 },
    ],
    passives: [
      { id: 'fireRate', level: 1 },
      { id: 'speed', level: 1 },
    ],
  },
  {
    id: 'h2_deltaHalo',
    campaignId: 'halo2',
    labelIt: 'HALO 2 · DELTA HALO',
    labelEn: 'HALO 2 · DELTA HALO',
    tag: '05:52',
    color: 0x8ff0c8,
    startSec: 148,
    playerLevel: 11,
    weapons: [
      { id: 'ma5', level: 5 },
      { id: 'grenade', level: 3 },
      { id: 'blade', level: 3 },
    ],
    passives: [
      { id: 'fireRate', level: 2 },
      { id: 'damage', level: 2 },
      { id: 'area', level: 1 },
    ],
  },
  {
    id: 'h2_regret',
    campaignId: 'halo2',
    labelIt: 'HALO 2 · RIMPIANTO',
    labelEn: 'HALO 2 · REGRET',
    tag: '03:58 → BOSS',
    color: 0xffcc4d,
    startSec: 262,
    playerLevel: 21,
    weapons: [
      { id: 'ma5', level: 5, evolved: true },
      { id: 'grenade', level: 4 },
      { id: 'blade', level: 4 },
      { id: 'needler', level: 3 },
    ],
    passives: [
      { id: 'fireRate', level: 3 },
      { id: 'damage', level: 3 },
      { id: 'shield', level: 2 },
      { id: 'area', level: 2 },
    ],
  },
  {
    id: 'h2_gravemind',
    campaignId: 'halo2',
    labelIt: 'HALO 2 · GRAVEMIND',
    labelEn: 'HALO 2 · GRAVEMIND',
    tag: '02:55',
    color: 0xa4d94e,
    startSec: 325,
    playerLevel: 22,
    weapons: [
      { id: 'ma5', level: 5, evolved: true },
      { id: 'grenade', level: 5 },
      { id: 'blade', level: 4 },
      { id: 'needler', level: 4 },
    ],
    passives: [
      { id: 'fireRate', level: 4 },
      { id: 'damage', level: 3 },
      { id: 'shield', level: 2 },
      { id: 'area', level: 2 },
    ],
  },
  {
    id: 'h2_highCharity',
    campaignId: 'halo2',
    labelIt: 'HALO 2 · ALTA OPERA',
    labelEn: 'HALO 2 · HIGH CHARITY',
    tag: '02:10',
    color: 0xb99cff,
    startSec: 370,
    playerLevel: 24,
    weapons: [
      { id: 'ma5', level: 5, evolved: true },
      { id: 'grenade', level: 5 },
      { id: 'blade', level: 5 },
      { id: 'needler', level: 4 },
      { id: 'spartanLaser', level: 3 },
    ],
    passives: [
      { id: 'fireRate', level: 4 },
      { id: 'damage', level: 4 },
      { id: 'shield', level: 3 },
      { id: 'area', level: 3 },
    ],
  },
  {
    id: 'h2_flood',
    campaignId: 'halo2',
    labelIt: 'HALO 2 · FLOOD HC',
    labelEn: 'HALO 2 · HC FLOOD',
    tag: '01:04',
    color: 0xb5e853,
    startSec: 436,
    playerLevel: 29,
    weapons: [
      { id: 'ma5', level: 5, evolved: true },
      { id: 'grenade', level: 5 },
      { id: 'blade', level: 5 },
      { id: 'needler', level: 5 },
      { id: 'spartanLaser', level: 4 },
    ],
    passives: [
      { id: 'fireRate', level: 4 },
      { id: 'damage', level: 4 },
      { id: 'shield', level: 3 },
      { id: 'area', level: 3 },
    ],
  },
  {
    id: 'h2_tartarus',
    campaignId: 'halo2',
    labelIt: 'HALO 2 · TARTARUS',
    labelEn: 'HALO 2 · TARTARUS',
    tag: '00:02 → BOSS',
    color: 0xff7a52,
    startSec: 498,
    playerLevel: 32,
    weapons: [
      { id: 'ma5', level: 5, evolved: true },
      { id: 'grenade', level: 5 },
      { id: 'blade', level: 5, evolved: true },
      { id: 'needler', level: 5, evolved: true },
      { id: 'spartanLaser', level: 5, evolved: true },
    ],
    passives: [
      { id: 'fireRate', level: 4 },
      { id: 'damage', level: 4 },
      { id: 'shield', level: 4 },
      { id: 'area', level: 3 },
      { id: 'speed', level: 3 },
    ],
  },
];

export function getTestPreset(id?: TestPresetId): TestPreset | undefined {
  if (!id) return undefined;
  return TEST_PRESETS.find((p) => p.id === id);
}
