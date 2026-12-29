import { HALO1_CAMPAIGN } from './halo1';
import { HALO2_CAMPAIGN } from './halo2';
import type { CampaignConfig, CampaignId } from './types';
import { isDevTestMode } from '../testPresets';

export type { CampaignConfig, CampaignId, CampaignStatus } from './types';

export const CAMPAIGNS: readonly CampaignConfig[] = [
  HALO1_CAMPAIGN,
  HALO2_CAMPAIGN,
  {
    id: 'halo3',
    status: 'coming_soon',
    durationMs: HALO1_CAMPAIGN.durationMs,
    phases: HALO1_CAMPAIGN.phases,
    hasCustodian: false,
    hasFinalEscape: false,
    accentColor: 0xffb627,
    accentHex: '#ffb627',
    musicTrack: 'battle',
  },
];

const VALID_CAMPAIGN_IDS = new Set<string>(CAMPAIGNS.map((c) => c.id));

export function isValidCampaignId(value: unknown): value is CampaignId {
  return typeof value === 'string' && VALID_CAMPAIGN_IDS.has(value);
}

export function isCampaignPlayable(c: CampaignConfig): boolean {
  return c.status === 'playable' || (c.status === 'preview' && isDevTestMode());
}

export function getCampaign(id?: CampaignId): CampaignConfig {
  if (id) {
    const found = CAMPAIGNS.find((c) => c.id === id);
    if (found && isCampaignPlayable(found)) return found;
  }
  return HALO1_CAMPAIGN;
}
