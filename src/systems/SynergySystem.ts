import { BALANCE } from '../balance';
import { getWeaponArchetype, type ArchetypeId, type WeaponId } from '../upgrades';

export interface ArchetypeEntry {
  id: ArchetypeId;
  count: number;
  tier: 0 | 1 | 2;
}

export type SynergyStatus = Record<ArchetypeId, ArchetypeEntry>;

export interface SynergyModifiers {
  bonusCritChance: number;
  kineticCadenceMul: number;
  critSplinterEnabled: boolean;
  plasmaShieldDmgMul: number;
  plasmaAreaMul: number;
  plasmaVulnerableEnabled: boolean;
  heavyDmgMul: number;
  heavyKnockbackMul: number;
  heavyKillCdrMs: number;
  techDurationMul: number;
  techRangeMul: number;
  techShieldRegenMul: number;
  techGlobalCdrMul: number;
}

export interface SetUnlockPreview {
  archetype: ArchetypeId;
  nextCount: number;
  unlockedTier: 0 | 1 | 2;
}

/**
 * Calcola quante armi uniche possiede il giocatore per ciascuno dei 4 Archetipi
 * (Cinetico, Plasma, Pesante, Tech) e il relativo tier attivo:
 * - tier 0: 0–1 armi
 * - tier 1: 2 armi (bonus 2/3)
 * - tier 2: 3 armi (bonus 3/3)
 */
export function computeArchetypeStatus(weaponOrder: readonly WeaponId[]): SynergyStatus {
  const unique = new Set<WeaponId>(weaponOrder);
  const counts: Record<ArchetypeId, number> = {
    kinetic: 0,
    plasma: 0,
    heavy: 0,
    tech: 0,
  };
  for (const w of unique) {
    counts[getWeaponArchetype(w)]++;
  }
  const toTier = (n: number): 0 | 1 | 2 => (n >= 3 ? 2 : n >= 2 ? 1 : 0);
  return {
    kinetic: { id: 'kinetic', count: counts.kinetic, tier: toTier(counts.kinetic) },
    plasma: { id: 'plasma', count: counts.plasma, tier: toTier(counts.plasma) },
    heavy: { id: 'heavy', count: counts.heavy, tier: toTier(counts.heavy) },
    tech: { id: 'tech', count: counts.tech, tier: toTier(counts.tech) },
  };
}

/** Converte i tier di Archetipo nei moltiplicatori gameplay effettivi letti da `BALANCE.archetypes`. */
export function computeSynergyModifiers(status: SynergyStatus): SynergyModifiers {
  const cfg = BALANCE.archetypes;
  const kTier = status.kinetic.tier;
  const pTier = status.plasma.tier;
  const hTier = status.heavy.tier;
  const tTier = status.tech.tier;

  return {
    bonusCritChance: kTier >= 1 ? cfg.kinetic.tier1CritAdd : 0,
    kineticCadenceMul: kTier >= 1 ? cfg.kinetic.tier1CadenceMul : 1,
    critSplinterEnabled: kTier >= 2,
    plasmaShieldDmgMul: pTier >= 1 ? cfg.plasma.tier1ShieldDmgMul : 1,
    plasmaAreaMul: pTier >= 1 ? cfg.plasma.tier1AreaMul : 1,
    plasmaVulnerableEnabled: pTier >= 2,
    heavyDmgMul: hTier >= 1 ? cfg.heavy.tier1DamageMul : 1,
    heavyKnockbackMul: hTier >= 1 ? cfg.heavy.tier1KnockbackMul : 1,
    heavyKillCdrMs: hTier >= 2 ? cfg.heavy.tier2KillCdrMs : 0,
    techDurationMul: tTier >= 1 ? cfg.tech.tier1DurationMul : 1,
    techRangeMul: tTier >= 1 ? cfg.tech.tier1RangeMul : 1,
    techShieldRegenMul: tTier >= 2 ? cfg.tech.tier2ShieldRegenMul : 1,
    techGlobalCdrMul: tTier >= 2 ? cfg.tech.tier2GlobalCdrMul : 1,
  };
}

/** Anteprima per le carte di Level Up: indica se acquisire `candidate` attiva un nuovo tier di Set (2/3 o 3/3). */
export function previewWeaponSetUnlock(
  weaponOrder: readonly WeaponId[],
  candidate: WeaponId,
): SetUnlockPreview | null {
  if (weaponOrder.includes(candidate)) return null;
  const archetype = getWeaponArchetype(candidate);
  const current = computeArchetypeStatus(weaponOrder)[archetype];
  const nextCount = current.count + 1;
  const nextTier: 0 | 1 | 2 = nextCount >= 3 ? 2 : nextCount >= 2 ? 1 : 0;
  return {
    archetype,
    nextCount,
    unlockedTier: nextTier > current.tier ? nextTier : 0,
  };
}
