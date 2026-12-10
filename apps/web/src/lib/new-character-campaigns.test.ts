import { describe, expect, it } from 'vitest';
import { splitStartCampaigns } from './new-character-campaigns';

describe('splitStartCampaigns', () => {
  const campaigns = [
    { id: 'jogo', status: 'active', role: 'player', systemId: 'dnd5e' },
    { id: 'recem-criada', status: 'active', role: 'gm', systemId: 'triangle-agency' },
    { id: 'arquivada', status: 'archived', role: 'player', systemId: 'dnd5e' },
    { id: 'sem-assistente', status: 'active', role: 'player', systemId: 'outro' },
  ];
  const split = splitStartCampaigns(campaigns, (id) => id !== 'outro');

  it('lista para ficha de jogador só as campanhas ativas em que a pessoa joga', () => {
    expect(split.playable.map((entry) => entry.id)).toEqual(['jogo']);
  });

  it('mostra à parte a campanha recém-criada pelo próprio mestre', () => {
    expect(split.mastered.map((entry) => entry.id)).toEqual(['recem-criada']);
  });
});
