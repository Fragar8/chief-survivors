import type { CampaignId } from './campaigns/types';
import type { WeaponId } from './upgrades';

export type CharacterId = 'chief' | 'arbiter' | 'johnson';

export interface CharacterUnlockRequirement {
  type: 'completeCampaign';
  campaignId: CampaignId;
}

export interface CharacterActiveCamoConfig {
  durationMs: number;
  cooldownMs: number;
  speedMul: number;
}

export interface CharacterConfig {
  id: CharacterId;
  spriteKey: string;
  startingWeapon: WeaponId;
  visorColor: number;
  visorHex: string;
  unlockRequirement?: CharacterUnlockRequirement;
  baseStats: {
    maxHp: number;
    maxShield: number;
    shieldRegenMul: number;
    shieldDelayMul: number;
    speedMul: number;
    damageMulBonus: number;
    critChanceBonus: number;
  };
  activeCamo?: CharacterActiveCamoConfig;
}

export const CHARACTERS: readonly CharacterConfig[] = [
  {
    id: 'chief',
    spriteKey: 'player',
    startingWeapon: 'ma5',
    visorColor: 0x4fd8ff,
    visorHex: '#4fd8ff',
    baseStats: {
      maxHp: 100,
      maxShield: 100,
      shieldRegenMul: 1.1,
      shieldDelayMul: 0.85,
      speedMul: 1.0,
      damageMulBonus: 0,
      critChanceBonus: 0.05,
    },
  },
  {
    id: 'arbiter',
    spriteKey: 'arbiter',
    startingWeapon: 'blade',
    visorColor: 0xc27bff,
    visorHex: '#c27bff',
    unlockRequirement: { type: 'completeCampaign', campaignId: 'halo1' },
    baseStats: {
      maxHp: 85,
      maxShield: 115,
      shieldRegenMul: 1.0,
      shieldDelayMul: 1.0,
      speedMul: 1.12,
      damageMulBonus: 0.1,
      critChanceBonus: 0.08,
    },
    activeCamo: {
      durationMs: 2500,
      cooldownMs: 14000,
      speedMul: 1.25,
    },
  },
  {
    id: 'johnson',
    spriteKey: 'johnson',
    startingWeapon: 'sniper',
    visorColor: 0x6dff8e,
    visorHex: '#6dff8e',
    unlockRequirement: { type: 'completeCampaign', campaignId: 'halo2' },
    baseStats: {
      maxHp: 105,
      maxShield: 75,
      shieldRegenMul: 1.0,
      shieldDelayMul: 1.0,
      speedMul: 1.05,
      damageMulBonus: 0.05,
      critChanceBonus: 0.2,
    },
  },
];

const VALID_CHARACTER_IDS = new Set<string>(CHARACTERS.map((c) => c.id));

export function isValidCharacterId(value: unknown): value is CharacterId {
  return typeof value === 'string' && VALID_CHARACTER_IDS.has(value);
}

export function getCharacter(id?: CharacterId): CharacterConfig {
  if (id) {
    const found = CHARACTERS.find((c) => c.id === id);
    if (found) return found;
  }
  return CHARACTERS[0];
}
