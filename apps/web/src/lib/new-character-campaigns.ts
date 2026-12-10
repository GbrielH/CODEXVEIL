/**
 * Campanhas na tela "Novo personagem": as que a pessoa joga (ficha de jogador) e as que ela mestra
 * (só NPC, pela biblioteca). Antes as mestradas sumiam sem explicação, e uma campanha recém-criada
 * pelo próprio mestre parecia faltar na lista.
 */
export function splitStartCampaigns<T extends { status: string; role: string; systemId: string }>(
  campaigns: readonly T[],
  hasWizard: (systemId: string) => boolean,
) {
  const open = campaigns.filter(
    (campaign) => campaign.status === 'active' && hasWizard(campaign.systemId),
  );
  return {
    playable: open.filter((campaign) => campaign.role === 'player'),
    mastered: open.filter((campaign) => campaign.role === 'gm'),
  };
}
