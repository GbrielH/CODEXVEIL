import { describe, expect, it } from 'vitest';
import {
  CAMPAIGN_AURA_NONE,
  CAMPAIGN_AURAS,
  campaignAuraFor,
  isCampaignAura,
} from './campaign-auras';

describe('aura da campanha', () => {
  it('sem escolha do mestre, vale a do sistema', () => {
    for (const aura of CAMPAIGN_AURAS) expect(campaignAuraFor(null, aura.systemId)).toBe(aura);
    expect(campaignAuraFor(undefined, 'cyberpunk-red')?.id).toBe('glitch');
  });

  it('a escolhida vence a do sistema', () => {
    expect(campaignAuraFor('vela', 'cyberpunk-red')?.id).toBe('vela');
  });

  it('desligada, desconhecida ou sistema sem aura: nada', () => {
    expect(campaignAuraFor(CAMPAIGN_AURA_NONE, 'dnd5e')).toBeNull();
    expect(campaignAuraFor('inexistente', 'dnd5e')).toBeNull();
    expect(campaignAuraFor('', 'dnd5e')).toBeNull();
    expect(campaignAuraFor(null, 'outro-sistema')).toBeNull();
    expect(campaignAuraFor(null, undefined)).toBeNull();
  });

  it('os ids gravados no banco não mudam e há uma aura por sistema', () => {
    expect(CAMPAIGN_AURAS.map((aura) => aura.id).sort()).toEqual([
      'anomalia',
      'dragao',
      'glitch',
      'mutacao',
      'poeira',
      'tempestade',
      'vela',
    ]);
    expect(new Set(CAMPAIGN_AURAS.map((aura) => aura.systemId)).size).toBe(CAMPAIGN_AURAS.length);
    expect(isCampaignAura(CAMPAIGN_AURA_NONE)).toBe(false);
  });
});
