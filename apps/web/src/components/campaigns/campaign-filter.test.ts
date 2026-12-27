import { describe, expect, it } from 'vitest';
import { filterCampaigns } from './campaign-filter';

const campaigns = [
  {
    name: 'Dilúvio Sangrento',
    description: 'Faroeste',
    role: 'player',
    updatedAt: '2026-12-20T00:00:00Z',
  },
  {
    name: 'Projeto Houou',
    description: 'Cidade alagada',
    role: 'gm',
    updatedAt: '2026-12-25T00:00:00Z',
  },
  { name: 'Árvore Morta', description: '', role: 'gm', updatedAt: '2026-12-01T00:00:00Z' },
] as const;
const names = (options: Parameters<typeof filterCampaigns>[1]) =>
  filterCampaigns(campaigns, options).map((campaign) => campaign.name);

describe('lista de campanhas', () => {
  it('busca sem acento no nome e na descrição', () => {
    expect(names({ query: ' diluvio ', role: 'all', sort: 'recent' })).toEqual([
      'Dilúvio Sangrento',
    ]);
    expect(names({ query: 'ALAGADA', role: 'all', sort: 'recent' })).toEqual(['Projeto Houou']);
  });

  it('filtra pelo papel', () => {
    expect(names({ query: '', role: 'player', sort: 'recent' })).toEqual(['Dilúvio Sangrento']);
  });

  it('ordena por atualização ou por nome em português', () => {
    expect(names({ query: '', role: 'all', sort: 'recent' })[0]).toBe('Projeto Houou');
    expect(names({ query: '', role: 'all', sort: 'name' })[0]).toBe('Árvore Morta');
  });
});
