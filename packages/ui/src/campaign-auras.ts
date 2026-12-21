/**
 * Auras dos cartões de campanha: efeito animado em código (sem imagem), cada um com a cara de um
 * sistema. O mestre escolhe; os jogadores veem. As chaves são as da restrição `campaigns_aura_known`.
 */
export const CAMPAIGN_AURAS = [
  {
    id: 'dragao',
    name: 'Sopro do dragão',
    description: 'Brasas sobem pela borda e o fogo respira por baixo.',
    systemId: 'dnd5e',
    colors: ['#FF7A2B', '#E3B068'],
  },
  {
    id: 'tempestade',
    name: 'Tempestade rubra',
    description: 'Nuvens correm no alto e um raio ilumina o cartão de vez em quando.',
    systemId: 'tormenta20',
    colors: ['#D4334B', '#B48CFF'],
  },
  {
    id: 'mutacao',
    name: 'Mutação',
    description: 'Manchas vivas crescem, encolhem e se arrastam pelas bordas.',
    systemId: 'assimilacao',
    colors: ['#7BD66B', '#1F8A70'],
  },
  {
    id: 'anomalia',
    name: 'Anomalia',
    description: 'Triângulos se abrem do centro como uma onda na Realidade.',
    systemId: 'triangle-agency',
    colors: ['#F2D54A', '#E0465E'],
  },
  {
    id: 'vela',
    name: 'Luz de vela',
    description: 'A chama treme embaixo e as sombras respiram em volta.',
    systemId: 'ordem2',
    colors: ['#FFC46B', '#7C4DDB'],
  },
  {
    id: 'poeira',
    name: 'Poeira do meio-dia',
    description: 'Vento quente passa carregando areia sob o sol.',
    systemId: 'som-das-seis',
    colors: ['#F0B35A', '#B5542C'],
  },
  {
    id: 'glitch',
    name: 'Sinal corrompido',
    description:
      'Contorno fino de néon e, de vez em quando, poucos pixels falhados. A capa fica à mostra.',
    systemId: 'cyberpunk-red',
    colors: ['#2BE6E6', '#FF5C78'],
  },
] as const;

export type CampaignAuraId = (typeof CAMPAIGN_AURAS)[number]['id'];
export const isCampaignAura = (value: unknown): value is CampaignAuraId =>
  CAMPAIGN_AURAS.some((aura) => aura.id === value);
export const findCampaignAura = (id: string | null | undefined) =>
  CAMPAIGN_AURAS.find((aura) => aura.id === id) ?? null;
/** A do sistema da campanha primeiro; as outras continuam à disposição. */
export const aurasForSystem = (systemId: string) =>
  [...CAMPAIGN_AURAS].sort(
    (a, b) => Number(b.systemId === systemId) - Number(a.systemId === systemId),
  );
