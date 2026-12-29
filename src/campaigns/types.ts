import type { PhaseConfig } from '../balance';
import type { MusicTrackId } from '../music';

export type CampaignId = 'halo1' | 'halo2' | 'halo3';
/** `preview`: in lavorazione, giocabile solo in dev o con `?test=1`. */
export type CampaignStatus = 'playable' | 'preview' | 'coming_soon';

export interface CampaignConfig {
  id: CampaignId;
  status: CampaignStatus;
  durationMs: number;
  phases: readonly PhaseConfig[];
  hasCustodian: boolean;
  hasFinalEscape: boolean;
  accentColor: number;
  accentHex: string;
  musicTrack: MusicTrackId;
}
