import { HALO1_CAMPAIGN } from './halo1';
import type { CampaignConfig, CampaignId } from './types';

export type { CampaignConfig, CampaignId, CampaignStatus } from './types';

export const CAMPAIGNS: readonly CampaignConfig[] = [
  HALO1_CAMPAIGN,
  {
    id: 'halo2',
    status: 'coming_soon',
    durationMs: HALO1_CAMPAIGN.durationMs,
    phases: HALO1_CAMPAIGN.phases,
    hasCustodian: false,
    hasFinalEscape: false,
    accentColor: 0xb99cff,
    accentHex: '#b99cff',
  },
  {
    id: 'halo3',
    status: 'coming_soon',
    durationMs: HALO1_CAMPAIGN.durationMs,
    phases: HALO1_CAMPAIGN.phases,
    hasCustodian: false,
    hasFinalEscape: false,
    accentColor: 0xffb627,
    accentHex: '#ffb627',
  },
];

const VALID_CAMPAIGN_IDS = new Set<string>(CAMPAIGNS.map((c) => c.id));

export function isValidCampaignId(value: unknown): value is CampaignId {
  return typeof value === 'string' && VALID_CAMPAIGN_IDS.has(value);
}

export function getCampaign(id?: CampaignId): CampaignConfig {
  if (id) {
    const found = CAMPAIGNS.find((c) => c.id === id);
    if (found && found.status === 'playable') return found;
  }
  return HALO1_CAMPAIGN;
}
