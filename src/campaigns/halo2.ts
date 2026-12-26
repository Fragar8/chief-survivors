import type { PhaseConfig } from '../balance';
import type { CampaignConfig } from './types';

/**
 * Seconda campagna, in lavorazione. Tappa 1: città al neon, rovine sommerse e Araldo di Vetro.
 * Le tappe successive aggiungeranno le altre fasi e il finale vero.
 */
const PHASES: readonly PhaseConfig[] = [
  {
    // Fase 1 (0:00 - 2:30): città al neon — notte, asfalto, sciami di Vespidi
    key: 'neonCity',
    startSec: 0,
    endSec: 150,
    spawnPauseMs: 0,
    transitionMs: 0,
    hudColor: '#ffb46b',
    floor: 'city',
    atmosphere: { tintColor: 0x1a1238, tintAlpha: 0.14, fogColor: 0x120a24, fogAlpha: 0.36, particles: 'embers' },
    spawning: { baseIntervalMs: 1250, minIntervalMs: 700, batchStart: 1, batchEnd: 4, waveCount: 20 },
    enemies: [
      { kind: 'grunt', startSec: 0, weightStart: 1.0, weightEnd: 0.5 },
      { kind: 'stinger', startSec: 30, weightStart: 0.12, weightEnd: 0.2 },
      { kind: 'jackal', startSec: 60, weightStart: 0.25, weightEnd: 0.4 },
    ],
    events: [
      { id: 'h2_radio_neonCity', atSec: 4, type: 'radio', speaker: 'ai', radioKey: 'neonCityIntro', durationMs: 4500 },
      { id: 'h2_radio_stinger', atSec: 30, type: 'radio', speaker: 'ai', radioKey: 'neonCitySwarm', durationMs: 4000 },
    ],
  },
  {
    // Fase 2 (2:30 - 5:00): rovine sommerse nella nebbia, Elite e Hunter
    key: 'sunkenRuins',
    startSec: 150,
    endSec: 300,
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
      { kind: 'eliteSword', startSec: 190, weightStart: 0.1, weightEnd: 0.24 },
      { kind: 'stinger', startSec: 170, weightStart: 0.05, weightEnd: 0.06 },
      { kind: 'hunter', startSec: 240, weightStart: 0.02, weightEnd: 0.03 },
    ],
    events: [
      { id: 'h2_radio_delta', atSec: 152, type: 'radio', speaker: 'ai', radioKey: 'ruinsIntro', durationMs: 4500 },
      { id: 'h2_hunter', atSec: 225, type: 'miniBoss', kind: 'hunter' },
    ],
  },
  {
    // Fase 3 (5:00+): Araldo di Vetro — dura finché il boss non cade
    key: 'herald',
    startSec: 300,
    endSec: Infinity,
    spawnPauseMs: 4000,
    transitionMs: 2000,
    hudColor: '#3fe0c5',
    floor: 'ruins',
    atmosphere: { tintColor: 0x5a3a10, tintAlpha: 0.14, fogColor: 0x7a4c1a, fogAlpha: 0.36, particles: 'dust' },
    spawning: { baseIntervalMs: 1100, minIntervalMs: 900, batchStart: 3, batchEnd: 5, waveCount: 14 },
    enemies: [
      { kind: 'grunt', startSec: 300, weightStart: 0.4, weightEnd: 0.3 },
      { kind: 'jackal', startSec: 300, weightStart: 0.2, weightEnd: 0.2 },
      { kind: 'eliteSword', startSec: 300, weightStart: 0.3, weightEnd: 0.4 },
    ],
    events: [
      { id: 'h2_radio_herald', atSec: 300, type: 'radio', speaker: 'herald', radioKey: 'heraldArrive', durationMs: 4500 },
      { id: 'h2_herald', atSec: 303, type: 'heraldArrive' },
    ],
  },
];

export const HALO2_CAMPAIGN: CampaignConfig = {
  id: 'halo2',
  status: 'preview',
  durationMs: 300 * 1000,
  phases: PHASES,
  hasCustodian: false,
  hasFinalEscape: false,
  accentColor: 0xb99cff,
  accentHex: '#b99cff',
};
