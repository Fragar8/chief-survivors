import type { PhaseConfig } from '../balance';
import type { CampaignConfig } from './types';

/**
 * Seconda campagna, in lavorazione. Città al neon, rovine sommerse, Araldo di Vetro,
 * prova della Campana Sommersa e guerra tra fazioni nella cittadella.
 * Le tappe successive aggiungeranno le altre fasi e il finale vero.
 */
const PHASES: readonly PhaseConfig[] = [
  {
    // Fase 1 (0:00 - 2:00): città al neon — notte, asfalto, sciami di Vespidi
    key: 'neonCity',
    startSec: 0,
    endSec: 120,
    spawnPauseMs: 0,
    transitionMs: 0,
    hudColor: '#ffb46b',
    floor: 'city',
    atmosphere: { tintColor: 0x1a1238, tintAlpha: 0.14, fogColor: 0x120a24, fogAlpha: 0.36, particles: 'embers' },
    spawning: { baseIntervalMs: 1250, minIntervalMs: 700, batchStart: 1, batchEnd: 4, waveCount: 20 },
    enemies: [
      { kind: 'grunt', startSec: 0, weightStart: 1.0, weightEnd: 0.5 },
      { kind: 'stinger', startSec: 30, weightStart: 0.12, weightEnd: 0.2 },
      { kind: 'jackal', startSec: 50, weightStart: 0.25, weightEnd: 0.4 },
    ],
    events: [
      { id: 'h2_radio_neonCity', atSec: 4, type: 'radio', speaker: 'ai', radioKey: 'neonCityIntro', durationMs: 4500 },
      { id: 'h2_radio_stinger', atSec: 30, type: 'radio', speaker: 'ai', radioKey: 'neonCitySwarm', durationMs: 4000 },
    ],
  },
  {
    // Fase 2 (2:00 - 4:15): rovine sommerse nella nebbia, Elite e Hunter
    key: 'sunkenRuins',
    startSec: 120,
    endSec: 255,
    spawnPauseMs: 3000,
    transitionMs: 2500,
    hudColor: '#8ff0c8',
    floor: 'ruins',
    atmosphere: { tintColor: 0x1f5a50, tintAlpha: 0.12, fogColor: 0x9fd8cc, fogAlpha: 0.26, particles: 'dust' },
    spawning: { baseIntervalMs: 800, minIntervalMs: 330, batchStart: 3, batchEnd: 7, waveCount: 30 },
    enemies: [
      { kind: 'grunt', startSec: 120, weightStart: 0.36, weightEnd: 0.18 },
      { kind: 'jackal', startSec: 120, weightStart: 0.28, weightEnd: 0.22 },
      { kind: 'eliteRifle', startSec: 120, weightStart: 0.2, weightEnd: 0.34 },
      { kind: 'eliteSword', startSec: 160, weightStart: 0.1, weightEnd: 0.24 },
      { kind: 'stinger', startSec: 140, weightStart: 0.05, weightEnd: 0.06 },
      { kind: 'hunter', startSec: 205, weightStart: 0.02, weightEnd: 0.03 },
    ],
    events: [
      { id: 'h2_radio_delta', atSec: 122, type: 'radio', speaker: 'ai', radioKey: 'ruinsIntro', durationMs: 4500 },
      { id: 'h2_hunter', atSec: 190, type: 'miniBoss', kind: 'hunter' },
    ],
  },
  {
    // Fase 3 (4:15 - 5:15): Araldo di Vetro — dura finché il boss non cade
    key: 'herald',
    startSec: 255,
    endSec: 315,
    untilBoss: true,
    spawnPauseMs: 4000,
    transitionMs: 2000,
    hudColor: '#3fe0c5',
    floor: 'ruins',
    atmosphere: { tintColor: 0x5a3a10, tintAlpha: 0.14, fogColor: 0x7a4c1a, fogAlpha: 0.36, particles: 'dust' },
    spawning: { baseIntervalMs: 1100, minIntervalMs: 900, batchStart: 3, batchEnd: 5, waveCount: 14 },
    enemies: [
      { kind: 'grunt', startSec: 255, weightStart: 0.4, weightEnd: 0.3 },
      { kind: 'jackal', startSec: 255, weightStart: 0.2, weightEnd: 0.2 },
      { kind: 'eliteSword', startSec: 255, weightStart: 0.3, weightEnd: 0.4 },
    ],
    events: [
      { id: 'h2_radio_herald', atSec: 255, type: 'radio', speaker: 'herald', radioKey: 'heraldArrive', durationMs: 4500 },
      { id: 'h2_herald', atSec: 258, type: 'heraldArrive' },
    ],
  },
  {
    // Fase 4 (5:15 - 6:00): Campana Sommersa — arena chiusa, si resiste o si spezzano i risonatori
    key: 'bell',
    startSec: 315,
    endSec: 360,
    untilBoss: true,
    spawnPauseMs: 7000,
    transitionMs: 900,
    hudColor: '#e0a94a',
    floor: 'chamber',
    atmosphere: { tintColor: 0x0c3a3a, tintAlpha: 0.2, fogColor: 0x021012, fogAlpha: 0.6, particles: 'dust' },
    spawning: { baseIntervalMs: 3600, minIntervalMs: 2800, batchStart: 1, batchEnd: 1, waveCount: 0 },
    enemies: [{ kind: 'stinger', startSec: 315, weightStart: 1, weightEnd: 1 }],
    events: [
      { id: 'h2_bell', atSec: 316, type: 'bellArrive' },
      { id: 'h2_radio_bell', atSec: 317, type: 'radio', speaker: 'bell', radioKey: 'bellArrive', durationMs: 4000 },
      { id: 'h2_radio_bell_hint', atSec: 322, type: 'radio', speaker: 'ai', radioKey: 'bellHint', durationMs: 4500 },
    ],
  },
  {
    // Fase 5 (6:00 - 7:15): cittadella spezzata — le Schegge ribelli combattono con il giocatore
    key: 'citadel',
    startSec: 360,
    endSec: 435,
    spawnPauseMs: 5000,
    transitionMs: 2500,
    hudColor: '#9db8ff',
    floor: 'citadel',
    atmosphere: { tintColor: 0x24346e, tintAlpha: 0.12, fogColor: 0x0c1230, fogAlpha: 0.34, particles: 'dust' },
    spawning: { baseIntervalMs: 620, minIntervalMs: 420, batchStart: 4, batchEnd: 7, waveCount: 20 },
    enemies: [
      { kind: 'glassGuard', startSec: 360, weightStart: 0.7, weightEnd: 0.6 },
      { kind: 'stinger', startSec: 360, weightStart: 0.08, weightEnd: 0.08 },
      { kind: 'glassGolem', startSec: 380, weightStart: 0.05, weightEnd: 0.09 },
    ],
    events: [
      { id: 'h2_rebels', atSec: 363, type: 'rebelsArrive' },
      { id: 'h2_radio_rebels', atSec: 363, type: 'radio', speaker: 'rebel', radioKey: 'rebelsArrive', durationMs: 4500 },
    ],
  },
  {
    // Fase 6 (7:15 - 8:30): la Ruggine attacca tutti e i ribelli non ricevono più rinforzi
    key: 'rust',
    startSec: 435,
    endSec: Infinity,
    spawnPauseMs: 2500,
    transitionMs: 2500,
    hudColor: '#ff9a5c',
    floor: 'citadel',
    atmosphere: { tintColor: 0x6e2a10, tintAlpha: 0.15, fogColor: 0x3a1408, fogAlpha: 0.42, particles: 'embers' },
    spawning: { baseIntervalMs: 480, minIntervalMs: 300, batchStart: 4, batchEnd: 7, waveCount: 26 },
    enemies: [
      { kind: 'rustling', startSec: 435, weightStart: 0.4, weightEnd: 0.45 },
      { kind: 'rustHulk', startSec: 440, weightStart: 0.12, weightEnd: 0.22 },
      { kind: 'glassGuard', startSec: 435, weightStart: 0.4, weightEnd: 0.28 },
      { kind: 'glassGolem', startSec: 435, weightStart: 0.05, weightEnd: 0.05 },
    ],
    events: [
      { id: 'h2_rebels_stop', atSec: 435, type: 'rebelsStop' },
      { id: 'h2_radio_rust', atSec: 436, type: 'radio', speaker: 'ai', radioKey: 'rustArrive', durationMs: 4500 },
      { id: 'h2_end', atSec: 510, type: 'missionEnd' },
    ],
  },
];

export const HALO2_CAMPAIGN: CampaignConfig = {
  id: 'halo2',
  status: 'preview',
  durationMs: 510 * 1000,
  phases: PHASES,
  hasCustodian: false,
  hasFinalEscape: false,
  accentColor: 0xb99cff,
  accentHex: '#b99cff',
  musicTrack: 'halo2',
};
