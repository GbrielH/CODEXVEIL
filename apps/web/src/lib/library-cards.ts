import type { CampaignItem } from '@codexveil/database';
import { itemCategoryLabels } from '@codexveil/domain';
import type { ShelfCard } from '@/components/library/npc-shelf';
import { campaignPath } from '@/lib/routes';

/** Item da campanha como cartão da estante (a mesma dos NPCs e inimigos, com os mesmos grupos). */
export function itemShelfCard(campaignId: string, item: CampaignItem, isGm: boolean): ShelfCard {
  return {
    id: item.id,
    full: false,
    kind: 'item',
    tags: [
      'Item',
      itemCategoryLabels[item.category],
      ...(item.requiresAttunement ? ['Sintonia'] : []),
      item.srdName ? 'SRD' : 'Do mestre',
    ],
    name: item.name,
    subtitle: item.rarity,
    imageUrl: null,
    href: campaignPath(campaignId, `/biblioteca/itens/${item.id}`),
    archived: false,
    share: { id: item.id, kind: 'item', visible: !isGm || item.visibility === 'members' },
  };
}
