import type { PhaseConfig } from '../balance';
import type { CampaignConfig } from './types';

/**
 * Seconda campagna: Halo 2 (in prova). Stazione Cairo (bomba antimateria), Nuova Mombasa (con Scarab),
 * Delta Halo, Profeta del Rimpianto, Gravemind, Grande Scisma su Alta Opera (High Charity),
 * invasione Flood e scontro finale con Tartarus.
 */
const PHASES: readonly PhaseConfig[] = [
  {
    // Fase 1 (0:00 - 1:00): Stazione Cairo — abbordaggio Covenant e Bomba Antimateria
    key: 'cairo',
    startSec: 0,
    endSec: 60,
    untilBoss: true,
    spawnPauseMs: 0,
    transitionMs: 0,
    hudColor: '#7ce6ff',
    floor: 'cairo',
    atmosphere: { tintColor: 0x0c243a, tintAlpha: 0.08, fogColor: 0x061524, fogAlpha: 0.24, particles: 'none' },
    spawning: { baseIntervalMs: 1150, minIntervalMs: 700, batchStart: 1, batchEnd: 3, waveCount: 16 },
    enemies: [
      { kind: 'grunt', startSec: 0, weightStart: 1.0, weightEnd: 0.55 },
      { kind: 'jackal', startSec: 12, weightStart: 0.25, weightEnd: 0.35 },
      { kind: 'eliteRifle', startSec: 22, weightStart: 0.12, weightEnd: 0.2 },
    ],
    events: [
      { id: 'h2_radio_cairo', atSec: 4, type: 'radio', speaker: 'ai', radioKey: 'cairoIntro', durationMs: 4200 },
      { id: 'h2_radio_cairo_bomb', atSec: 30, type: 'radio', speaker: 'alarm', radioKey: 'cairoBombAlert', durationMs: 4500 },
      { id: 'h2_cairo_bomb', atSec: 30, type: 'cairoBombArrive' },
    ],
  },
  {
    // Fase 2 (1:00 - 2:30): Nuova Mombasa — notte, asfalto, sciami di Yanme'e e Scarab
    key: 'newMombasa',
    startSec: 60,
    endSec: 150,
    spawnPauseMs: 3500,
    transitionMs: 2200,
    hudColor: '#ffb46b',
    floor: 'city',
    atmosphere: { tintColor: 0x1a1238, tintAlpha: 0.14, fogColor: 0x120a24, fogAlpha: 0.36, particles: 'embers' },
    spawning: { baseIntervalMs: 1200, minIntervalMs: 650, batchStart: 2, batchEnd: 4, waveCount: 20 },
    enemies: [
      { kind: 'grunt', startSec: 60, weightStart: 0.9, weightEnd: 0.5 },
      { kind: 'yanmee', startSec: 75, weightStart: 0.14, weightEnd: 0.22 },
      { kind: 'jackal', startSec: 85, weightStart: 0.25, weightEnd: 0.38 },
    ],
    events: [
      { id: 'h2_radio_newMombasa', atSec: 64, type: 'radio', speaker: 'ai', radioKey: 'newMombasaIntro', durationMs: 4500 },
      { id: 'h2_radio_yanmee', atSec: 75, type: 'radio', speaker: 'ai', radioKey: 'newMombasaSwarm', durationMs: 4000 },
      { id: 'h2_radio_scarab', atSec: 115, type: 'radio', speaker: 'alarm', radioKey: 'scarabIncoming', durationMs: 4200 },
      { id: 'h2_scarab', atSec: 115, type: 'scarabPass' },
    ],
  },
  {
    // Fase 3 (2:30 - 4:25): Delta Halo (Installazione 05) nella nebbia, Elite e Hunter
    key: 'deltaHalo',
    startSec: 150,
    endSec: 265,
    spawnPauseMs: 3000,
    transitionMs: 2500,
    hudColor: '#8ff0c8',
    floor: 'ruins',
    atmosphere: { tintColor: 0x1f5a50, tintAlpha: 0.12, fogColor: 0x9fd8cc, fogAlpha: 0.26, particles: 'dust' },
    spawning: { baseIntervalMs: 800, minIntervalMs: 330, batchStart: 3, batchEnd: 7, waveCount: 30 },
    enemies: [
      { kind: 'grunt', startSec: 150, weightStart: 0.36, weightEnd: 0.18 },
      { kind: 'jackal', startSec: 150, weightStart: 0.28, weightEnd: 0.22 },
      { kind: 'eliteRifle', startSec: 150, weightStart: 0.2, weightEnd: 0.34 },
      { kind: 'eliteSword', startSec: 185, weightStart: 0.1, weightEnd: 0.24 },
      { kind: 'yanmee', startSec: 165, weightStart: 0.05, weightEnd: 0.06 },
      { kind: 'hunter', startSec: 220, weightStart: 0.02, weightEnd: 0.03 },
    ],
    events: [
      { id: 'h2_radio_delta', atSec: 152, type: 'radio', speaker: 'ai', radioKey: 'deltaHaloIntro', durationMs: 4500 },
      { id: 'h2_hunter', atSec: 210, type: 'miniBoss', kind: 'hunter' },
    ],
  },
  {
    // Fase 4 (4:25 - 5:25): Profeta del Rimpianto — dura finché il boss non cade
    key: 'regret',
    startSec: 265,
    endSec: 325,
    untilBoss: true,
    spawnPauseMs: 4000,
    transitionMs: 2000,
    hudColor: '#ffcc4d',
    floor: 'ruins',
    atmosphere: { tintColor: 0x5a3a10, tintAlpha: 0.14, fogColor: 0x7a4c1a, fogAlpha: 0.36, particles: 'dust' },
    spawning: { baseIntervalMs: 1100, minIntervalMs: 900, batchStart: 3, batchEnd: 5, waveCount: 14 },
    enemies: [
      { kind: 'grunt', startSec: 265, weightStart: 0.4, weightEnd: 0.3 },
      { kind: 'jackal', startSec: 265, weightStart: 0.2, weightEnd: 0.2 },
      { kind: 'eliteSword', startSec: 265, weightStart: 0.3, weightEnd: 0.4 },
    ],
    events: [
      { id: 'h2_radio_regret', atSec: 265, type: 'radio', speaker: 'regret', radioKey: 'regretArrive', durationMs: 4500 },
      { id: 'h2_regret', atSec: 268, type: 'regretArrive' },
    ],
  },
  {
    // Fase 5 (5:25 - 6:10): Gravemind — arena chiusa, si resiste o si distruggono i nodi di tentacoli
    key: 'gravemind',
    startSec: 325,
    endSec: 370,
    untilBoss: true,
    spawnPauseMs: 7000,
    transitionMs: 900,
    hudColor: '#a4d94e',
    floor: 'chamber',
    atmosphere: { tintColor: 0x163814, tintAlpha: 0.22, fogColor: 0x071406, fogAlpha: 0.6, particles: 'spores' },
    spawning: { baseIntervalMs: 3600, minIntervalMs: 2800, batchStart: 1, batchEnd: 1, waveCount: 0 },
    enemies: [{ kind: 'floodInfection', startSec: 325, weightStart: 1, weightEnd: 1 }],
    events: [
      { id: 'h2_gravemind', atSec: 326, type: 'gravemindArrive' },
      { id: 'h2_radio_gravemind', atSec: 327, type: 'radio', speaker: 'gravemind', radioKey: 'gravemindArrive', durationMs: 4000 },
      { id: 'h2_radio_gravemind_hint', atSec: 332, type: 'radio', speaker: 'ai', radioKey: 'gravemindHint', durationMs: 4500 },
    ],
  },
  {
    // Fase 6 (6:10 - 7:20): Alta Opera (Grande Scisma) — gli Elite Separatisti combattono con il giocatore
    key: 'highCharity',
    startSec: 370,
    endSec: 440,
    spawnPauseMs: 5000,
    transitionMs: 2500,
    hudColor: '#b99cff',
    floor: 'citadel',
    atmosphere: { tintColor: 0x2d1b54, tintAlpha: 0.14, fogColor: 0x150a2c, fogAlpha: 0.36, particles: 'dust' },
    spawning: { baseIntervalMs: 620, minIntervalMs: 420, batchStart: 4, batchEnd: 7, waveCount: 20 },
    enemies: [
      { kind: 'brute', startSec: 370, weightStart: 0.7, weightEnd: 0.6 },
      { kind: 'yanmee', startSec: 370, weightStart: 0.08, weightEnd: 0.08 },
      { kind: 'bruteHonorGuard', startSec: 390, weightStart: 0.05, weightEnd: 0.09 },
    ],
    events: [
      { id: 'h2_rebels', atSec: 373, type: 'rebelsArrive' },
      { id: 'h2_radio_rebels', atSec: 373, type: 'radio', speaker: 'rebel', radioKey: 'rebelsArrive', durationMs: 4500 },
    ],
  },
  {
    // Fase 7 (7:20 - 8:20): i Flood invadono Alta Opera — attaccano tutti e i Separatisti restano senza rinforzi
    key: 'highCharityFlood',
    startSec: 440,
    endSec: 500,
    hpMul: 1.45,
    spawnPauseMs: 2500,
    transitionMs: 2500,
    hudColor: '#b5e853',
    floor: 'citadel',
    atmosphere: { tintColor: 0x3b4d14, tintAlpha: 0.16, fogColor: 0x2a3d0d, fogAlpha: 0.42, particles: 'spores' },
    spawning: { baseIntervalMs: 480, minIntervalMs: 300, batchStart: 4, batchEnd: 7, waveCount: 26 },
    enemies: [
      { kind: 'hcFloodInfection', startSec: 440, weightStart: 0.4, weightEnd: 0.45 },
      { kind: 'floodBrute', startSec: 445, weightStart: 0.12, weightEnd: 0.22 },
      { kind: 'brute', startSec: 440, weightStart: 0.4, weightEnd: 0.28 },
      { kind: 'bruteHonorGuard', startSec: 440, weightStart: 0.05, weightEnd: 0.05 },
    ],
    events: [
      { id: 'h2_rebels_stop', atSec: 440, type: 'rebelsStop' },
      { id: 'h2_radio_hc_flood', atSec: 441, type: 'radio', speaker: 'ai', radioKey: 'highCharityFloodArrive', durationMs: 4500 },
    ],
  },
  {
    // Fase 8 (8:20+): scontro finale contro Tartarus nella sala di controllo di Delta Halo
    key: 'tartarus',
    startSec: 500,
    endSec: Infinity,
    untilBoss: true,
    spawnPauseMs: 0,
    transitionMs: 2200,
    hudColor: '#ff7a52',
    floor: 'ruins',
    atmosphere: { tintColor: 0x3a1812, tintAlpha: 0.16, fogColor: 0x1a0b09, fogAlpha: 0.42, particles: 'embers' },
    spawning: { baseIntervalMs: 999999, minIntervalMs: 999999, batchStart: 0, batchEnd: 0, waveCount: 0 },
    enemies: [],
    events: [{ id: 'h2_tartarus', atSec: 500, type: 'tartarusArrive' }],
  },
];

export const HALO2_CAMPAIGN: CampaignConfig = {
  id: 'halo2',
  status: 'preview',
  durationMs: 500 * 1000,
  phases: PHASES,
  hasCustodian: false,
  hasFinalEscape: false,
  accentColor: 0xb99cff,
  accentHex: '#b99cff',
  musicTrack: 'halo2',
};
