import type { CampaignSummary } from '@codexveil/database';

export type CampaignRoleFilter = 'all' | CampaignSummary['role'];
export type CampaignSort = 'recent' | 'name';

const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

type Searchable = Pick<CampaignSummary, 'name' | 'description' | 'role' | 'updatedAt'>;

/** Busca no nome e na descrição (sem ligar para acento), filtra pelo papel e ordena. */
export function filterCampaigns<T extends Searchable>(
  campaigns: readonly T[],
  { query, role, sort }: { query: string; role: CampaignRoleFilter; sort: CampaignSort },
): T[] {
  const term = plain(query.trim());
  return campaigns
    .filter(
      (campaign) =>
        (role === 'all' || campaign.role === role) &&
        plain(`${campaign.name} ${campaign.description}`).includes(term),
    )
    .sort((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name, 'pt-BR')
        : Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
    );
}
