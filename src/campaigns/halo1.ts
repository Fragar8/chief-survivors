import { BALANCE } from '../balance';
import type { CampaignConfig } from './types';

export const HALO1_CAMPAIGN: CampaignConfig = {
  id: 'halo1',
  status: 'playable',
  durationMs: BALANCE.match.durationMs,
  phases: BALANCE.phases,
  hasCustodian: true,
  hasFinalEscape: true,
  accentColor: 0x4fd8ff,
  accentHex: '#4fd8ff',
  musicTrack: 'battle',
};
