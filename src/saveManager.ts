import { isValidCampaignId, type CampaignId } from './campaigns/index';
import { CHARACTERS, isValidCharacterId, type CharacterId } from './characters';

/** Chiave JSON unica su localStorage per il salvataggio persistente. */
export const SAVE_STORAGE_KEY = 'chief_survivors_save';

const CURRENT_SAVE_VERSION = 1;

export interface SaveData {
  version: number;
  credits: number;
  unlockedCharacters: CharacterId[];
  completedCampaigns: CampaignId[];
  permanentUpgrades: Record<string, number>;
  bestKills: number;
  bestSurvivalMs: number;
}

export interface MatchEndParams {
  kills: number;
  survivalMs: number;
  victory: boolean;
  campaignId?: CampaignId; // assente per le campagne in prova: niente completamento né sblocchi
  creditsEarned?: number;
}

export interface MatchEndResult {
  newlyUnlockedCharacters: CharacterId[];
  isNewBestKills: boolean;
  isNewBestTime: boolean;
  creditsEarned: number;
}

export interface PurchaseResult {
  ok: boolean;
  newLevel: number;
  remainingCredits: number;
}

export interface ImportSaveResult {
  ok: boolean;
  data?: SaveData;
  error?: string;
}

const KNOWN_SAVE_KEYS = new Set([
  'version',
  'credits',
  'unlockedCharacters',
  'completedCampaigns',
  'permanentUpgrades',
  'bestKills',
  'bestSurvivalMs',
]);

let cachedSave: SaveData | null = null;

function clampNonNegInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.floor(value));
}

function cloneSave(data: SaveData): SaveData {
  return {
    version: data.version,
    credits: data.credits,
    unlockedCharacters: [...data.unlockedCharacters],
    completedCampaigns: [...data.completedCampaigns],
    permanentUpgrades: { ...data.permanentUpgrades },
    bestKills: data.bestKills,
    bestSurvivalMs: data.bestSurvivalMs,
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: CURRENT_SAVE_VERSION,
    credits: 0,
    unlockedCharacters: ['chief'],
    completedCampaigns: [],
    permanentUpgrades: {},
    bestKills: 0,
    bestSurvivalMs: 0,
  };
}

/** Valida e normalizza qualsiasi oggetto JSON in un `SaveData` coerente e sicuro. */
export function sanitizeSaveData(raw: unknown): SaveData {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return def;

  const obj = raw as Record<string, unknown>;

  const unlockedSet = new Set<CharacterId>(['chief']);
  if (Array.isArray(obj.unlockedCharacters)) {
    for (const item of obj.unlockedCharacters) {
      if (isValidCharacterId(item)) unlockedSet.add(item);
    }
  }

  const completedSet = new Set<CampaignId>();
  if (Array.isArray(obj.completedCampaigns)) {
    for (const item of obj.completedCampaigns) {
      if (isValidCampaignId(item)) completedSet.add(item);
    }
  }

  const permanentUpgrades: Record<string, number> = {};
  if (obj.permanentUpgrades && typeof obj.permanentUpgrades === 'object' && !Array.isArray(obj.permanentUpgrades)) {
    for (const [k, v] of Object.entries(obj.permanentUpgrades as Record<string, unknown>)) {
      if (!k) continue;
      const lvl = clampNonNegInt(v, 0);
      if (lvl > 0) permanentUpgrades[k] = lvl;
    }
  }

  return {
    version: CURRENT_SAVE_VERSION,
    credits: clampNonNegInt(obj.credits, 0),
    unlockedCharacters: Array.from(unlockedSet),
    completedCampaigns: Array.from(completedSet),
    permanentUpgrades,
    bestKills: clampNonNegInt(obj.bestKills, 0),
    bestSurvivalMs: clampNonNegInt(obj.bestSurvivalMs, 0),
  };
}

function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Carica il salvataggio da localStorage applicando i default per eventuali campi mancanti/corrotti. */
export function loadSave(): SaveData {
  const storage = getStorage();
  if (!storage) {
    cachedSave = createDefaultSave();
    return cloneSave(cachedSave);
  }
  try {
    const raw = storage.getItem(SAVE_STORAGE_KEY);
    if (!raw) {
      cachedSave = createDefaultSave();
      return cloneSave(cachedSave);
    }
    const parsed: unknown = JSON.parse(raw);
    cachedSave = sanitizeSaveData(parsed);
  } catch {
    cachedSave = createDefaultSave();
  }
  return cloneSave(cachedSave);
}

/** Restituisce una copia difensiva dello stato di salvataggio corrente. */
export function getSave(): SaveData {
  if (!cachedSave) return loadSave();
  return cloneSave(cachedSave);
}

/** Persiste subito su localStorage lo stato passato o quello in cache. */
export function saveNow(data?: SaveData): boolean {
  const next = data ? sanitizeSaveData(data) : cachedSave ? sanitizeSaveData(cachedSave) : createDefaultSave();
  cachedSave = next;
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(SAVE_STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

/**
 * Salva subito lo stato corrente su localStorage senza richiedere export/import JSON.
 * Se viene passato uno snapshot di partita in corso, aggiorna solo eventuali nuovi record
 * di uccisioni o tempo senza alterare crediti o sblocchi campagna.
 */
export function saveCurrentProgress(snapshot?: { kills?: number; survivalMs?: number }): {
  ok: boolean;
  data: SaveData;
} {
  if (!cachedSave) loadSave();
  const data = cachedSave!;
  if (snapshot) {
    if (snapshot.kills !== undefined) {
      data.bestKills = Math.max(data.bestKills, clampNonNegInt(snapshot.kills, 0));
    }
    if (snapshot.survivalMs !== undefined) {
      data.bestSurvivalMs = Math.max(data.bestSurvivalMs, clampNonNegInt(snapshot.survivalMs, 0));
    }
  }
  const ok = saveNow(data);
  return { ok, data: cloneSave(cachedSave!) };
}

export function isCharacterUnlocked(id: CharacterId): boolean {
  if (id === 'chief') return true;
  const data = cachedSave ?? loadSave();
  return data.unlockedCharacters.includes(id);
}

export function unlockCharacter(id: CharacterId): boolean {
  if (!cachedSave) loadSave();
  const data = cachedSave!;
  if (data.unlockedCharacters.includes(id)) return false;
  data.unlockedCharacters.push(id);
  saveNow(data);
  return true;
}

/** Aggiunge crediti e salva automaticamente. */
export function addCredits(amount: number): number {
  if (!cachedSave) loadSave();
  const data = cachedSave!;
  const delta = clampNonNegInt(amount, 0);
  data.credits += delta;
  saveNow(data);
  return data.credits;
}

/** Registra l'acquisto di un potenziamento permanente e salva automaticamente. */
export function recordPurchase(upgradeId: string, cost: number): PurchaseResult {
  if (!cachedSave) loadSave();
  const data = cachedSave!;
  const safeCost = clampNonNegInt(cost, 0);
  const currentLvl = data.permanentUpgrades[upgradeId] ?? 0;
  if (!upgradeId || data.credits < safeCost) {
    return { ok: false, newLevel: currentLvl, remainingCredits: data.credits };
  }
  data.credits -= safeCost;
  const newLevel = currentLvl + 1;
  data.permanentUpgrades[upgradeId] = newLevel;
  saveNow(data);
  return { ok: true, newLevel, remainingCredits: data.credits };
}

/** Aggiorna record, crediti, campagne completate ed eventuali sblocchi personaggio a fine partita. */
export function recordMatchEnd(params: MatchEndParams): MatchEndResult {
  if (!cachedSave) loadSave();
  const data = cachedSave!;

  const safeKills = clampNonNegInt(params.kills, 0);
  const safeTimeMs = clampNonNegInt(params.survivalMs, 0);
  const creditsEarned =
    params.creditsEarned !== undefined
      ? clampNonNegInt(params.creditsEarned, 0)
      : Math.max(0, Math.floor(safeKills / 5) + (params.victory && params.campaignId ? 100 : 0));

  const isNewBestKills = safeKills > data.bestKills;
  const isNewBestTime = safeTimeMs > data.bestSurvivalMs;
  if (isNewBestKills) data.bestKills = safeKills;
  if (isNewBestTime) data.bestSurvivalMs = safeTimeMs;
  data.credits += creditsEarned;

  const newlyUnlockedCharacters: CharacterId[] = [];
  if (params.victory) {
    if (isValidCampaignId(params.campaignId) && !data.completedCampaigns.includes(params.campaignId)) {
      data.completedCampaigns.push(params.campaignId);
    }
    for (const ch of CHARACTERS) {
      if (
        ch.unlockRequirement?.type === 'completeCampaign' &&
        ch.unlockRequirement.campaignId === params.campaignId &&
        !data.unlockedCharacters.includes(ch.id)
      ) {
        data.unlockedCharacters.push(ch.id);
        newlyUnlockedCharacters.push(ch.id);
      }
    }
  }

  saveNow(data);
  return {
    newlyUnlockedCharacters,
    isNewBestKills,
    isNewBestTime,
    creditsEarned,
  };
}

/** Esporta il salvataggio corrente come stringa JSON compatta. */
export function exportSaveCode(): string {
  const data = cachedSave ? sanitizeSaveData(cachedSave) : loadSave();
  return JSON.stringify(data);
}

/** Importa e valida un codice JSON di salvataggio, sostituendo la cache e salvando su localStorage. */
export function importSaveCode(jsonCode: string): ImportSaveResult {
  if (typeof jsonCode !== 'string' || jsonCode.trim().length === 0) {
    return { ok: false, error: 'empty' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonCode.trim());
  } catch {
    return { ok: false, error: 'invalid_json' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'invalid_format' };
  }
  const keys = Object.keys(parsed as Record<string, unknown>);
  if (!keys.some((k) => KNOWN_SAVE_KEYS.has(k))) {
    return { ok: false, error: 'unknown_schema' };
  }
  const sanitized = sanitizeSaveData(parsed);
  saveNow(sanitized);
  return { ok: true, data: cloneSave(sanitized) };
}

/** Helper solo per test dev (`[T] TEST`): blocca/sblocca un personaggio (mai `chief`). */
export function setCharacterUnlockedForDev(id: CharacterId, unlocked: boolean): void {
  if (id === 'chief') return;
  if (!cachedSave) loadSave();
  const data = cachedSave!;
  const has = data.unlockedCharacters.includes(id);
  if (unlocked && !has) {
    data.unlockedCharacters.push(id);
    saveNow(data);
  } else if (!unlocked && has) {
    data.unlockedCharacters = data.unlockedCharacters.filter((c) => c !== id);
    const ch = CHARACTERS.find((item) => item.id === id);
    if (ch?.unlockRequirement?.type === 'completeCampaign') {
      data.completedCampaigns = data.completedCampaigns.filter((c) => c !== ch.unlockRequirement?.campaignId);
    }
    saveNow(data);
  }
}

export function resetSaveForDev(): void {
  saveNow(createDefaultSave());
}
