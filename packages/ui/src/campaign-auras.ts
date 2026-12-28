/**
 * Auras dos cartões de campanha: efeito animado em código (sem imagem), cada um com a cara de um
 * sistema. Sem escolha do mestre vale a do sistema da campanha; ele pode trocar ou desligar. As
 * chaves são as da restrição `campaigns_aura_known` e já estão gravadas: não renomeie.
 */
export const CAMPAIGN_AURAS = [
  {
    id: 'dragao',
    name: 'Runas arcanas',
    description: 'Um círculo mágico gira devagar e as runas acendem uma a uma.',
    systemId: 'dnd5e',
    colors: ['#7FB0FF', '#F2B65C'],
  },
  {
    id: 'tempestade',
    name: 'Tempestade rubra',
    description: 'Nuvens rubras correm no alto, chove e um raio rasga o céu de vez em quando.',
    systemId: 'tormenta20',
    colors: ['#E03A52', '#C9A6FF'],
  },
  {
    id: 'mutacao',
    name: 'Mutação',
    description: 'Ramos vivos crescem pelos cantos, células pulsam e soltam esporos.',
    systemId: 'assimilacao',
    colors: ['#7BD66B', '#1F8A70'],
  },
  {
    id: 'anomalia',
    name: 'Anomalia',
    description: 'Um triângulo impossível gira e abre ondas na Realidade.',
    systemId: 'triangle-agency',
    colors: ['#F2D54A', '#E0465E'],
  },
  {
    id: 'vela',
    name: 'Luz de vela',
    description: 'Velas tremem no canto e símbolos rabiscados surgem na sombra.',
    systemId: 'ordem2',
    colors: ['#FFC46B', '#7C4DDB'],
  },
  {
    id: 'poeira',
    name: 'Poeira do meio-dia',
    description: 'Sol forte, areia no vento e um tufo de mato seco rolando.',
    systemId: 'som-das-seis',
    colors: ['#F0B35A', '#B5542C'],
  },
  {
    id: 'glitch',
    name: 'Sinal corrompido',
    description: 'A imagem falha em fatias, separa o ciano do vermelho e volta.',
    systemId: 'cyberpunk-red',
    colors: ['#2BE6E6', '#FF3D5E'],
  },
] as const;

export type CampaignAuraOption = (typeof CAMPAIGN_AURAS)[number];
export type CampaignAuraId = CampaignAuraOption['id'];
/** Valor gravado quando o mestre desliga o efeito (`null` = ninguém escolheu: vale o do sistema). */
export const CAMPAIGN_AURA_NONE = 'nenhuma';
export type CampaignAuraChoice = CampaignAuraId | typeof CAMPAIGN_AURA_NONE;

export const isCampaignAura = (value: unknown): value is CampaignAuraId =>
  CAMPAIGN_AURAS.some((aura) => aura.id === value);
export const findCampaignAura = (id: string | null | undefined): CampaignAuraOption | null =>
  CAMPAIGN_AURAS.find((aura) => aura.id === id) ?? null;
/**
 * Aura que aparece na campanha: a escolhida, a do sistema quando ninguém escolheu (`null`) e nada
 * para 'nenhuma' ou valor desconhecido.
 */
export const campaignAuraFor = (
  aura: string | null | undefined,
  systemId: string | null | undefined,
): CampaignAuraOption | null =>
  aura == null
    ? (CAMPAIGN_AURAS.find((option) => option.systemId === systemId) ?? null)
    : findCampaignAura(aura);
/** A do sistema da campanha primeiro; as outras continuam à disposição. */
export const aurasForSystem = (systemId: string) =>
  [...CAMPAIGN_AURAS].sort(
    (a, b) => Number(b.systemId === systemId) - Number(a.systemId === systemId),
  );

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/**
 * Traços das auras (atributo `d` do SVG), os mesmos no site e no app. Tudo inventado aqui, só com
 * geometria: nenhum símbolo, letra ou logotipo de jogo. O comentário diz o `viewBox` de cada um.
 */
export const AURA_ART = {
  /** 24 x 24: oito runas. */
  runes: [
    'M12 2V22M12 6L18 10L12 14M12 14L7 18',
    'M7 3V21M7 5L17 10L7 15M17 10V21',
    'M12 2L19 9L12 16L5 9ZM12 16V22M8 19H16',
    'M5 4H19M12 4V20M6 20L12 13L18 20',
    'M6 3L18 12L6 21M12 3V21',
    'M4 12A8 8 0 1 1 12 20M12 20V9M9 12L12 9L15 12',
    'M6 21V6L12 11L18 6V21M9 16H15',
    'M12 3V9M12 15V21M4 12H9M15 12H20M12 9L15 12L12 15L9 12Z',
  ],
  /** 200 x 200: anéis, onde as runas andam (raio 86), e a estrela de sete pontas de dentro. */
  runeRing: circle(100, 100, 97) + circle(100, 100, 76),
  runeStar:
    'M100 28L131.2 164.9L43.7 55.1L170.2 116L29.8 116L156.3 55.1L68.8 164.9Z' +
    circle(100, 100, 72) +
    circle(100, 100, 17),
  /** 100 x 200: dois raios com ramos. */
  bolts: [
    'M62 0L44 52L58 58L34 112L50 117L24 200M44 52L22 78L30 83L12 112M50 117L70 142L64 147L78 176',
    'M36 0L54 46L40 53L66 104L50 110L74 200M54 46L78 66L70 72L88 98M50 110L28 134L36 140L20 166',
  ],
  /** 200 x 120: ramos que nascem do canto de baixo, à esquerda, e os botões das pontas. */
  tendrils:
    'M0 120C20 100 22 84 44 78C66 72 70 56 92 54C112 52 118 38 140 40M44 78C46 62 36 54 44 38C48 30 42 22 48 12M92 54C98 40 88 32 100 18M22 96C40 100 52 94 66 104C76 110 90 104 102 110M66 70C80 80 96 72 108 84C116 92 128 86 136 94M12 108C8 92 14 78 8 64C4 54 12 46 8 36',
  tendrilBuds:
    circle(144, 40, 5) +
    circle(49, 9, 4) +
    circle(101, 14, 5) +
    circle(107, 110, 4) +
    circle(140, 96, 5) +
    circle(8, 32, 4),
  /** 100 x 100, com o centro em 50, 50: as três peças do triângulo impossível e a onda. */
  impossible: [
    'M11.9 79.1L88.1 79.1L50 13.1L43.8 23.7L69.7 68.5L18 68.5Z',
    'M94.3 68.5L56.2 2.4L18 68.5L30.3 68.5L56.2 23.7L82 68.5Z',
    'M43.8 2.4L5.7 68.5L82 68.5L75.8 57.8L24.2 57.8L50 13.1Z',
  ],
  triangle: 'M50 4L89.8 73H10.2Z',
  /** 40 x 80: vela com cera escorrida; 20 x 30: chama e miolo. */
  candle:
    'M10 34C14 30 26 30 30 34V44C30 50 26 50 26 45V42C24 40 22 42 22 46V80H10ZM22 80H30V48L22 46Z',
  wick: 'M20 32V26',
  flame: 'M10 0C13 9 18 13 17 20C16 26 13 29 10 29C7 29 3 26 3 20C2 14 8 10 10 0Z',
  flameCore: 'M10 13C12 17 14 19 13 23C12 26 11 27 10 27C9 27 7 26 7 23C6 19 9 17 10 13Z',
  /** 48 x 48: símbolos rabiscados à mão. */
  sigils: [
    'M24 5C35 4 44 13 43 24C43 36 34 44 23 43C12 43 4 34 5 23C6 13 13 6 26 6M25 1L23 47M12 16L37 15M10 26L38 27M14 36L34 35',
    'M24 25C27 22 30 27 25 30C18 33 14 24 21 18C30 12 40 22 36 33C31 45 12 43 8 28C5 14 18 4 31 7M36 4L44 14M43 5L35 13',
    'M4 25C12 11 35 10 45 24C36 38 13 39 4 25M24 17C30 17 31 31 24 32C17 31 18 17 25 17M24 3L25 10M10 7L14 13M39 6L35 13M24 39L23 46',
    'M9 6L39 7L10 41L38 42L8 5M24 2L23 46M14 24L34 23M3 14L8 20M45 28L40 34',
  ],
  /** 200 x 200: raios do sol em volta do disco (raio 48). */
  sunRays:
    'M96.1 44.1L100 4L103.9 44.1ZM125.4 47.9L139 32.5L132.4 51.9ZM146.4 68.7L183.1 52L150.3 75.5ZM157.9 96L178 100L157.9 104ZM150.3 124.5L183.1 148L146.4 131.3ZM132.4 148.1L139 167.5L125.4 152.1ZM103.9 155.9L100 196L96.1 155.9ZM74.6 152.1L61 167.5L67.6 148.1ZM53.6 131.3L16.9 148L49.7 124.5ZM42.1 104L22 100L42.1 96ZM49.7 75.5L16.9 52L53.6 68.7ZM67.6 51.9L61 32.5L74.6 47.9Z',
  sunDisc: circle(100, 100, 48),
  /** 400 x 60: dunas no pé. */
  dunes: 'M0 60V38C50 18 90 22 130 34C180 48 220 20 280 16C330 14 370 34 400 28V60Z',
  /** 48 x 48: tufo de mato seco. */
  tumbleweed:
    'M24 4C36 3 45 13 44 25C43 37 33 45 22 44C11 43 3 34 4 22C5 12 14 4 25 5M10 12C22 8 38 18 40 34M8 30C16 14 30 10 42 18M16 42C12 28 20 12 34 8M28 44C38 32 34 18 18 8M5 22C18 26 32 38 34 41M22 14C32 16 34 28 26 32C18 35 12 26 19 20',
} as const;
