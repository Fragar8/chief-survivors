import type { PhaseConfig } from '../balance';

export type CampaignId = 'halo1' | 'halo2' | 'halo3';
export type CampaignStatus = 'playable' | 'coming_soon';

export interface CampaignConfig {
  id: CampaignId;
  status: CampaignStatus;
  durationMs: number;
  phases: readonly PhaseConfig[];
  hasCustodian: boolean;
  hasFinalEscape: boolean;
  accentColor: number;
  accentHex: string;
}
