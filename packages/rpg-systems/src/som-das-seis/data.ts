/**
 * Dados de "O Som das Seis — um RPG de aventuras no Velho Oeste", de Ramon Mineiro (2022/2023).
 * Regras sob Creative Commons Atribuição-CompartilhaIgual 4.0 (CC BY-SA 4.0): o Codexveil as
 * embute com crédito ao autor e à obra. Os textos abaixo resumem as regras com outras palavras; os
 * números são os do livro. Onde o livro não define algo, o item está marcado como regra da casa
 * (`HOUSE_RULES`) ou pendente (`docs/PENDENCIAS.md`). Nenhuma arte do livro é usada.
 */

export const SDS_ATTRIBUTES = ['fisico', 'agilidade', 'intelecto', 'coragem'] as const;
export type SdsAttribute = (typeof SDS_ATTRIBUTES)[number];

export const sdsAttributeLabels: Record<SdsAttribute, string> = {
  fisico: 'Físico',
  agilidade: 'Agilidade',
  intelecto: 'Intelecto',
  coragem: 'Coragem',
};

export const sdsAttributeHints: Record<SdsAttribute, string> = {
  fisico: 'Vida e resistência a doenças, venenos e provações. +1d6+2 PV por ponto.',
  agilidade: 'Velocidade de ataque, destreza, furtividade e mãos. +1 ação em combate por ponto.',
  intelecto: 'Conhecimento, notar e memorizar. +1 ponto de Antecedente por ponto.',
  coragem: 'Prontidão e força de vontade (ou falta de noção). +1 em Iniciativa por ponto.',
};

export const SDS_BACKGROUNDS = [
  'combate',
  'negocios',
  'labuta',
  'exploracao',
  'montaria',
  'medicina',
  'tradicao',
  'roubo',
] as const;
export type SdsBackground = (typeof SDS_BACKGROUNDS)[number];

export const sdsBackgroundLabels: Record<SdsBackground, string> = {
  combate: 'Combate',
  negocios: 'Negócios',
  labuta: 'Labuta',
  exploracao: 'Exploração',
  montaria: 'Montaria',
  medicina: 'Medicina',
  tradicao: 'Tradição',
  roubo: 'Roubo',
};

export const sdsBackgroundHints: Record<SdsBackground, string> = {
  combate:
    'Atirar, sair no soco e noção de estratégia. O livro recomenda ao menos 1 ponto (não é obrigatório).',
  negocios:
    'Seduzir, negociar, convencer, mentir e perceber mentiras; conversas com intriga e subtexto.',
  labuta: 'Trabalho pesado e ofícios: construir, consertar, nadar, correr, saltar, esforço físico.',
  exploracao:
    'Perceber ameaças, sobreviver no deserto ou na mata, rastrear e apagar os próprios rastros.',
  montaria: 'Cavalos, mulas e burros: manobras, avaliar corcéis, rastrear gado roubado, pecuária.',
  medicina:
    'Anatomia, cirurgia, remover balas, tratar doenças, criar remédios e ajudar na cura no descanso.',
  tradicao:
    'Origem e cultura; fauna, flora, venenos e remédios silvestres; rastros no ermo; outras culturas.',
  roubo: 'Furtividade, ligeireza, fuga, trapaça no carteado e bater carteiras.',
};

/** Habilidades (todas com nome de música). `perLevel` indica efeito que cresce com o nível. */
export interface SdsAbility {
  key: string;
  name: string;
  summary: string;
  text: string;
  perLevel?: boolean;
  /** Usos limitados (texto curto, ex.: "1×/sessão"). */
  limit?: string;
  /** Pode ser escolhida mais de uma vez (Another One Bites the Dust). */
  repeatable?: boolean;
}

export const SDS_ABILITIES: readonly SdsAbility[] = [
  {
    key: 'light-my-fire',
    name: 'Light My Fire',
    summary: '+1 nos testes com revólver.',
    text: '+1 nos testes para atirar com revólver e +1 no dano para cada ponto de Agilidade.',
  },
  {
    key: 'dont-stop-believing',
    name: "Don't Stop Believing",
    summary: '+1 nos testes com rifles ou arcos longos.',
    text: 'Armas de longa distância (espingardas, rifles, arcos longos): +1 no teste para acertar e +1 no dano para cada ponto de Intelecto.',
  },
  {
    key: 'immigrant-song',
    name: 'Immigrant Song',
    summary: 'Aumenta o dano desarmado.',
    text: 'Ataques desarmados causam 1d6 em vez de 1d3, com +1 no dano para cada ponto de Físico.',
  },
  {
    key: 'lets-dance',
    name: "Let's Dance",
    summary: '2 tiros por ação com −1 nos testes.',
    text: '“Martelar o cão”: dois disparos com uma única ação, com −1 no teste de Combate.',
  },
  {
    key: 'fortunate-son',
    name: 'Fortunate Son',
    summary: 'Ao chegar a ZERO, volta com 3 PV.',
    text: 'Ao cair a 0 PV num combate, recupera 3 PV e se levanta no turno seguinte. Se cair de novo no mesmo combate, não escapa da morte.',
    limit: '1×/combate',
  },
  {
    key: 'gimme-shelter',
    name: 'Gimme Shelter',
    summary: 'Dano extra em ataques surpresa com facas.',
    text: 'Ataque com faca ou navalha contra inimigo pego de surpresa causa dano furtivo: nível 1 +1d6, nível 2 +2d6, nível 4 +3d6, nível 6 +4d6.',
    perLevel: true,
  },
  {
    key: 'another-one-bites-the-dust',
    name: 'Another One Bites the Dust',
    summary: 'Manobras de luta desarmada.',
    text: 'Escolha uma manobra de luta desarmada (Rasteira, Kung-Fu, Suplex, Briga de Bar ou Tapa com as Costas da Mão). Pode ser escolhida de novo para outra manobra.',
    repeatable: true,
  },
  {
    key: 'riders-on-the-storm',
    name: 'Riders on the Storm',
    summary: '+1d6 no dano para cada 3 PV sacrificados.',
    text: 'Sacrifique 3 PV para cada +1d6 de dano num ataque corpo a corpo (até 1d6 por nível). A guarda fica aberta. 1 vez por combate.',
    perLevel: true,
    limit: '1×/combate',
  },
  {
    key: 'born-to-be-wild',
    name: 'Born to Be Wild',
    summary: '+1 em testes de furtividade ou percepção.',
    text: 'Aproveita luz e sombra para se esconder e nota o que não deveria estar ali: +1 em testes de Antecedente de furtividade ou percepção.',
  },
  {
    key: 'smoke-on-the-water',
    name: 'Smoke on the Water',
    summary: '+1 com armas rústicas e +1 de dano por Físico.',
    text: 'Armas rústicas e tradicionais (facas de pedra, lanças, machadinhas, porretes, metal rudimentar): +1 para acertar e +1 no dano por ponto de Físico.',
  },
  {
    key: 'under-pressure',
    name: 'Under Pressure',
    summary: '+1 em testes de Atributo para resistir.',
    text: '+1 no Físico em Testes de Atributo contra venenos e malezas. Ao recuperar PV no descanso, soma +1 PV por ponto de Físico.',
  },
  {
    key: 'heartbreaker',
    name: 'Heartbreaker',
    summary: '−1 para ações contra 1 alvo à escolha.',
    text: 'Uma vez por sessão, escolha um alvo por nível: ele tem −1 em qualquer ação ofensiva contra a personagem (ou contra outra pessoa do grupo, à escolha).',
    perLevel: true,
    limit: '1×/sessão',
  },
  {
    key: 'barracuda',
    name: 'Barracuda',
    summary: '+1 em testes para obter informações.',
    text: '+1 por nível (máximo +5) nos testes para descobrir algo sobre alguém, algo ou algum lugar, sem levantar suspeitas.',
    perLevel: true,
  },
  {
    key: 'sweet-emotion',
    name: 'Sweet Emotion',
    summary: 'Inspira e dá bônus aos aliados.',
    text: 'Inspira aliados com bônus cumulativos conforme o nível (tabela da habilidade), com usos por sessão.',
    perLevel: true,
  },
  {
    key: 'crazy-train',
    name: 'Crazy Train',
    summary: '+1d6 no dano da arma até o fim do combate.',
    text: 'Com as peças, cria engenhocas. Uma vez por nível, aumenta o dano de uma arma de fogo em até +1d6 até o fim do combate; depois a arma quebra.',
    perLevel: true,
  },
  {
    key: 'carry-on-my-wayward-son',
    name: 'Carry On My Wayward Son',
    summary: 'Pode refazer testes que falharam.',
    text: 'Por sessão, refaz testes que deram errado: o número de refazimentos é igual ao nível. Pode dar o refazimento a outra pessoa.',
    perLevel: true,
  },
  {
    key: 'war-pigs',
    name: 'War Pigs',
    summary: '+1 em testes com explosivos.',
    text: 'TNT, dinamite, nitroglicerina ou outro explosivo: +1 no teste de Antecedente para detonar e +1 no dano por ponto de Intelecto.',
  },
  {
    key: 'ace-of-spades',
    name: 'Ace of Spades',
    summary: '+1 em testes de jogos e trapaças.',
    text: 'Para trapacear ou perceber trapaça no poker e em qualquer jogatina: +1 nos testes de Roubo.',
  },
  {
    key: 'a-horse-with-no-name',
    name: 'A Horse with No Name',
    summary: '+1 em testes com a própria montaria.',
    text: 'Cavalgar, saltar ou controlar a própria montaria (não qualquer uma): +1 nos testes.',
  },
  {
    key: 'i-want-to-hold-your-hand',
    name: 'I Want to Hold Your Hand',
    summary: '+1d6 PV por nível nos tratamentos.',
    text: 'Ao tratar alguém ou a si mesma, soma 1d6 PV por nível durante os tratamentos.',
    perLevel: true,
  },
  {
    key: 'paranoid',
    name: 'Paranoid',
    summary: '+1 na Iniciativa; nunca é pega desprevenida.',
    text: '+1 nos resultados de Iniciativa. A personagem nunca é pega desprevenida.',
  },
  {
    key: 'ramble-on',
    name: 'Ramble On',
    summary: '2 movimentos com 1 ação; +1 em fuga.',
    text: 'Uma única ação vale dois movimentos, e +1 nos testes de fuga.',
  },
  {
    key: 'aqualung',
    name: 'Aqualung',
    summary: '+1 em testes atléticos.',
    text: 'Nadar, escalar, subir em árvores, saltar: +1 no resultado.',
  },
  {
    key: 'more-than-a-feeling',
    name: 'More Than a Feeling',
    summary: 'Pode fazer 2 perguntas à Juíza.',
    text: 'Uma vez por sessão, ao desconfiar de alguém, faz um teste de Negócios; se passar, faz duas perguntas à Juíza.',
    limit: '1×/sessão',
  },
];

export const sdsAbilityByKey = new Map(SDS_ABILITIES.map((ability) => [ability.key, ability]));

/** Manobras de Another One Bites the Dust (apenas golpes desarmados). */
export const SDS_MANEUVERS = [
  {
    key: 'rasteira',
    name: 'Rasteira',
    text: 'Teste contra o oponente: se ele perder, cai e gasta uma ação para levantar.',
  },
  {
    key: 'kung-fu',
    name: 'Kung-Fu',
    text: '3 golpes desarmados com uma única ação, com −1 no teste para acertar.',
  },
  {
    key: 'suplex',
    name: 'Suplex',
    text: 'Teste contra o oponente: se ele perder, cai de cabeça e toma 2d6 de dano.',
  },
  {
    key: 'briga-de-bar',
    name: 'Briga de Bar',
    text: 'Qualquer coisa vira arma: objeto pequeno 1d6+1, médio 1d6+2, grande 1d6+3.',
  },
  {
    key: 'tapa',
    name: 'Tapa com as Costas da Mão',
    text: 'A “bifa” deixa o inimigo pasmo: ele gasta uma ação para se recuperar.',
  },
] as const;
export type SdsManeuver = (typeof SDS_MANEUVERS)[number]['key'];

/** Sweet Emotion: bônus cumulativos por nível e usos por sessão. */
export const SDS_SWEET_EMOTION = [
  { level: 1, bonus: '+1 ação em combate', uses: 1 },
  { level: 2, bonus: '+1d6 em PV temporários', uses: 1 },
  { level: 3, bonus: '+1 em testes de ataque', uses: 2 },
  { level: 4, bonus: '+1 jogada em teste de morte', uses: 2 },
  { level: 5, bonus: '+2 em testes de ataque', uses: 3 },
  { level: 6, bonus: '+2d6 em vida temporária', uses: 4 },
] as const;

/** Tormento: 1d6 escolhe a coluna, outro 1d6 a linha. */
export const SDS_TORMENTS = [
  {
    column: 'Vingança',
    rows: [
      'pelo amor da minha vida',
      'pelos meus filhos',
      'por minha terra roubada',
      'pela morte de um parceiro',
      'pela minha tribo',
      'pelo fim da minha gangue',
    ],
  },
  {
    column: 'Fugindo',
    rows: [
      'da lei',
      'da gangue inimiga',
      'de um mercenário',
      'de uma família poderosa',
      'de um culto religioso',
      'de um casamento',
    ],
  },
  {
    column: 'Vício',
    rows: ['em álcool', 'em drogas', 'em brigas', 'em apostas', 'em adrenalina', 'em algo bizarro'],
  },
  {
    column: 'Segredo',
    rows: [
      'sou um infiltrado da lei',
      'sou de uma família rica',
      'tenho algo contagioso',
      'matei alguém importante',
      'tenho uma grande dívida',
      'tenho um tesouro comigo',
    ],
  },
  {
    column: 'Doença',
    rows: ['na pele do rosto', 'na mente', 'no intestino', 'nas pernas', 'nos olhos', 'nas mãos'],
  },
  {
    column: 'Dever',
    rows: [
      'com a família',
      'com a lei',
      'com a gangue',
      'com deus',
      'com meu cavalo',
      'com minha dívida',
    ],
  },
] as const;

/** Tabela de recompensas por crime (livro, cap. Reputação). */
export const SDS_CRIMES = [
  { crime: 'Vandalismo', bounty: 10 },
  { crime: 'Destruição de propriedade', bounty: 50 },
  { crime: 'Incêndio', bounty: 200 },
  { crime: 'Agressão', bounty: 50 },
  { crime: 'Agressão contra agentes da lei', bounty: 100 },
  { crime: 'Agressão a cavalos', bounty: 20 },
  { crime: 'Assassinato', bounty: 400 },
  { crime: 'Assassinato de agentes da lei', bounty: 500 },
  { crime: 'Assassinato de cavalo', bounty: 200 },
  { crime: 'Assassinato de animais domésticos', bounty: 25 },
  { crime: 'Roubo de cavalo', bounty: 50 },
  { crime: 'Roubo de propriedade', bounty: 150 },
  { crime: 'Sequestro', bounty: 200 },
  { crime: 'Sequestro de agentes da lei', bounty: 300 },
  { crime: 'Arrombamento de cofre', bounty: 100 },
  { crime: 'Invasão de propriedade', bounty: 50 },
  { crime: 'Furto', bounty: 100 },
  { crime: 'Assalto', bounty: 100 },
  { crime: 'Fraude', bounty: 250 },
  { crime: 'Insultar agentes da lei', bounty: 10 },
] as const;

/** As 5 perguntas de XP do fim da sessão (1 XP por SIM). */
export const SDS_XP_QUESTIONS = [
  'Sua personagem ficou viva no final da sessão?',
  'Sua personagem tem mais dinheiro do que no começo da sessão?',
  'Sua personagem fez alguma ação que tenha a ver com o passado dela?',
  'Sua personagem teve alguma mudança de reputação?',
  'Sua personagem resolveu o problema de alguém?',
] as const;

// ------------------------------------------------------------------------------- equipamento

export type SdsShopCategory = 'roupas' | 'geral' | 'itens' | 'servicos' | 'viagem' | 'remedios';

export interface SdsShopItem {
  name: string;
  /** Preço em dólares; `null` quando o livro dá uma faixa (ver `priceText`). */
  price: number | null;
  priceText?: string;
  category: SdsShopCategory;
  effect?: string;
}

export const sdsShopCategoryLabels: Record<SdsShopCategory, string> = {
  roupas: 'Roupas (John Bonham’s General Store)',
  geral: 'Mantimentos e ferramentas (General Store)',
  itens: 'Itens diversos (Wares & Gears)',
  servicos: 'Serviços (Robert Plant’s Services)',
  viagem: 'Viagens e montaria (John Paul Jones’ Stables)',
  remedios: 'Remédios',
};

const shop = (category: SdsShopCategory, rows: [string, number][]): SdsShopItem[] =>
  rows.map(([name, price]) => ({ name, price, category }));

export const SDS_SHOP: readonly SdsShopItem[] = [
  ...shop('roupas', [
    ['Camisa', 2],
    ['Calça', 5],
    ['Saia Longa', 3],
    ['Ceroulas', 0.5],
    ['Chapéu', 3],
    ['Boina', 2.5],
    ['Lenço', 1],
    ['Colete', 3],
    ['Casaco', 4],
    ['Luvas', 3],
    ['Meias', 2],
    ['Botas', 8],
    ['Sapatos', 3],
    ['Vestido', 6],
    ['Corset', 3],
    ['Roupas Finas', 12],
    ['Perneiras', 2],
    ['Pijamas', 1],
    ['Poncho', 2],
    ['Sombrero', 3],
    ['Óculos', 4],
    ['Maquiagem', 4],
    ['Roupa de Gala', 12],
    ['Sobretudo', 8],
    ['Leque', 0.5],
  ]),
  ...shop('geral', [
    ['Tabaco', 0.1],
    ['Cigarros', 0.25],
    ['Cerveja (garrafa)', 1],
    ['Vinho (garrafa)', 3],
    ['Whisky (shot)', 0.5],
    ['Moonshine (garrafa)', 4],
    ['Conhaque fino', 50],
    ['Café', 0.5],
    ['Bacon', 0.1],
    ['Refeição', 0.75],
    ['Biscoitos', 0.3],
    ['Lanterna', 10],
    ['Martelo', 2],
    ['Prego (20)', 1],
    ['Pá', 7],
    ['Picareta', 6],
    ['Forcado', 3],
    ['Foice', 2],
    ['Sabão (barra)', 0.5],
    ['Escova', 0.5],
    ['Violão', 10],
    ['Gaita', 3],
    ['Banjo', 12],
    ['Tônico Capilar', 50],
    ['Corda (10m)', 10],
    ['Jornal', 0.25],
  ]),
  ...shop('itens', [
    ['Agulhas', 1],
    ['Algemas', 10],
    ['Apito', 3],
    ['Arame (10m)', 20],
    ['Baralho', 2],
    ['Barraca', 30],
    ['Binóculo', 20],
    ['Bolsa', 8],
    ['Brinquedo', 10],
    ['Bússola', 1],
    ['Cadeado', 10],
    ['Cantil', 2],
    ['Corda (5m)', 1],
    ['Dados', 5],
    ['Detonador', 10],
    ['Espelho', 5],
    ['Esporas', 25],
    ['Estetoscópio', 30],
    ['Fósforos', 0.5],
    ['Garrafa vazia', 1],
    ['Gazua', 0.1],
    ['Graxa de bota', 2],
    ['Lanterna pequena', 3],
    ['Mochila', 5],
    ['Navalha', 10],
    ['Óleo de lanterna', 1],
    ['Panela', 3],
    ['Pé de cabra', 2],
    ['Saco de dormir', 1],
    ['Tabaco (fumo)', 2],
    ['Tábua de lavar', 3],
    ['Tesourão', 5],
    ['Vara de pescar', 10],
    ['Velas', 0.5],
    ['Coldre de munição (até 16 balas de rifle ou escopeta)', 4],
    ['Cinturão de revólver (até 24 balas de revólver)', 3],
  ]),
  ...shop('servicos', [
    ['Telégrafo', 1],
    ['Carta', 2],
    ['Médico', 6],
    ['Barbeiro', 5],
    ['Banho limpo', 5],
    ['Banho usado', 2],
    ['Hotel barato', 10],
    ['Hotel caro', 75],
    ['Entregas (kilo)', 2],
    ['Penhorista (item)', 10],
    ['Pianista (música)', 5],
    ['Coveiro (corpo)', 4],
    ['Caixão', 3],
    ['Circo', 2],
    ['Cinema', 4],
    ['Peleiro', 10],
    ['Carpinteiro', 25],
    ['Chaveiro (chave)', 20],
    ['Padre (enterro)', 25],
  ]),
  { name: 'Ferreiro', price: null, priceText: '$3 a $20', category: 'servicos' },
  { name: 'Cavalo', price: null, priceText: '$10 a $500', category: 'viagem' },
  ...shop('viagem', [
    ['Carroça', 60],
    ['Caravana', 25],
    ['Mula', 20],
    ['Curral (semana)', 10],
    ['Ticket de trem', 20],
    ['Sela', 30],
    ['Bolsa de cavalo', 8],
    ['Bolsa de armas', 10],
    ['Ração (dia)', 3],
    ['Canoa', 10],
    ['Navio (ticket)', 150],
    ['Balsa (ticket)', 20],
  ]),
  { name: 'Xarope', price: 10, category: 'remedios', effect: 'Remove doença.' },
  { name: 'Unguento para dor', price: 15, category: 'remedios', effect: 'Cura 1d6.' },
  { name: 'Antídoto para venenos', price: 30, category: 'remedios', effect: 'Cura venenos.' },
  { name: 'Pomada para cavalos', price: 25, category: 'remedios', effect: 'Cura o cavalo em 1d6.' },
];

/** Plantas medicinais: o livro descreve o uso, mas não imprime preço para elas. */
export const SDS_PLANTS = [
  { name: 'Mil-Folhas', effect: 'Chá para febres e resfriados.' },
  { name: 'Sálvia', effect: 'Pomada para áreas doloridas; alivia a tensão muscular.' },
  { name: 'Língua de Vaca', effect: 'Chá contra diarreia e vermes.' },
  { name: 'California Bay', effect: 'Mascada, alivia dores.' },
  { name: 'Cavalinha', effect: 'Diurética; cura ressaca e efeitos de veneno.' },
  { name: 'Folha de Salgueiro', effect: 'Chá contra febre alta e dor de cabeça.' },
] as const;

export type SdsWeaponKind = 'fogo' | 'branca' | 'explosivo' | 'pesada';

export interface SdsWeapon {
  key: string;
  name: string;
  price: number;
  kind: SdsWeaponKind;
  /** Capacidade do tambor/pente; `null` = sem munição (armas brancas, explosivos de uso único). */
  ammo: number | null;
  ammoText?: string;
  /** Custo de recarga em ações; `turn` = um turno inteiro. */
  reload: number | 'turn' | null;
  damage: string;
  /** Dano de longe, quando diferente. */
  farDamage?: string;
  area?: boolean;
  /** Modificador para acertar de perto (Rifle de Precisão: −2). */
  closeAttack?: number;
  /** Habilidade que soma no teste/dano. */
  ability?: string;
  notes?: string;
}

export const SDS_WEAPONS: readonly SdsWeapon[] = [
  {
    key: 'revolver',
    name: 'Revólver',
    price: 6,
    kind: 'fogo',
    ammo: 6,
    reload: 2,
    damage: '1d6',
    ability: 'light-my-fire',
  },
  {
    key: 'espingarda',
    name: 'Espingarda',
    price: 20,
    kind: 'fogo',
    ammo: 9,
    reload: 2,
    damage: '1d6+3',
    ability: 'dont-stop-believing',
  },
  {
    key: 'escopeta',
    name: 'Escopeta',
    price: 15,
    kind: 'fogo',
    ammo: 2,
    reload: 3,
    damage: '2d6',
    farDamage: '1d6',
  },
  {
    key: 'metralhadora',
    name: 'Metralhadora montada',
    price: 1000,
    kind: 'pesada',
    ammo: 1,
    ammoText: '1 saraivada',
    reload: 'turn',
    damage: '3d6',
    area: true,
  },
  {
    key: 'rifle-precisao',
    name: 'Rifle de Precisão',
    price: 30,
    kind: 'fogo',
    ammo: 1,
    reload: 1,
    damage: '2d6+3',
    closeAttack: -2,
    ability: 'dont-stop-believing',
    notes: '−2 para acertar de perto.',
  },
  { key: 'faca', name: 'Faca', price: 2, kind: 'branca', ammo: null, reload: null, damage: '1d3' },
  {
    key: 'sabre',
    name: 'Sabre',
    price: 5,
    kind: 'branca',
    ammo: null,
    reload: null,
    damage: '1d6',
  },
  {
    key: 'tomahawk',
    name: 'Tomahawk',
    price: 1,
    kind: 'branca',
    ammo: null,
    reload: null,
    damage: '1d6+1',
    ability: 'smoke-on-the-water',
  },
  {
    key: 'lanca',
    name: 'Lança',
    price: 1,
    kind: 'branca',
    ammo: null,
    reload: null,
    damage: '1d6+2',
    ability: 'smoke-on-the-water',
  },
  {
    key: 'arco',
    name: 'Arco e Flecha',
    price: 5,
    kind: 'branca',
    ammo: null,
    reload: null,
    damage: '1d6',
    ability: 'dont-stop-believing',
  },
  {
    key: 'chicote',
    name: 'Chicote',
    price: 5,
    kind: 'branca',
    ammo: null,
    reload: null,
    damage: '1d6+1',
  },
  {
    key: 'canhao',
    name: 'Canhão montado',
    price: 3000,
    kind: 'pesada',
    ammo: 1,
    reload: 'turn',
    damage: '5d6',
    area: true,
  },
  {
    key: 'molotov',
    name: 'Molotov',
    price: 2,
    kind: 'explosivo',
    ammo: null,
    reload: null,
    damage: '3d6',
    area: true,
    ability: 'war-pigs',
  },
  {
    key: 'dinamite',
    name: 'Dinamite',
    price: 3,
    kind: 'explosivo',
    ammo: null,
    reload: null,
    damage: '4d6',
    area: true,
    ability: 'war-pigs',
  },
];

export const sdsWeaponByKey = new Map(SDS_WEAPONS.map((weapon) => [weapon.key, weapon]));

/** Modificações de armas: custo e faces do 1d6 (após o combate) em que a arma quebra. */
export const SDS_WEAPON_MODS = [
  { key: 'aparencia', name: 'Aparência', cost: 30, breaksOn: [] as number[] },
  { key: 'recarga', name: '−1 ação de recarga', cost: 100, breaksOn: [1] },
  { key: 'acerto', name: '+1 para acerto', cost: 200, breaksOn: [1] },
  { key: 'dano', name: '+1d6 de dano', cost: 150, breaksOn: [1, 2] },
  { key: 'iniciativa', name: '+1 em Iniciativa', cost: 180, breaksOn: [1, 2] },
] as const;
export type SdsWeaponMod = (typeof SDS_WEAPON_MODS)[number]['key'];
export const SDS_WEAPON_REPAIR_COST = 500;

/** Defesa improvisada (Jimmy Hendrix' Itens of Defense). */
export const SDS_DEFENSE_MODS = [
  { bonus: 1, cost: 50, breaksOn: [1], penalty: '−1 para testes de combate.' },
  { bonus: 2, cost: 300, breaksOn: [1, 2], penalty: 'Mover-se custa 2 ações.' },
  { bonus: 3, cost: 600, breaksOn: [1, 2, 3], penalty: '−1 para testes de montaria e combate.' },
  { bonus: 4, cost: 1000, breaksOn: [1, 2, 3, 4], penalty: 'Mover-se custa 3 ações.' },
] as const;

/** Fidelidade da montaria (níveis 1–4). */
export const SDS_LOYALTY = [
  { level: 1, text: 'Dê um nome ao animal: agora ele sabe quando você fala com ele.' },
  { level: 2, text: '+1 em Potência e bônus para saltar obstáculos.' },
  { level: 3, text: 'Com um assovio, a montaria vem até você se estiver nas redondezas.' },
  {
    level: 4,
    text: 'Não tem medo de fogo, rios ou perigos. +1 em Vigor (texto do livro; a ficha impressa diz +2 em Potência — ver regra da casa).',
  },
] as const;

// ---------------------------------------------------------------------------------- combate

export const SDS_CRITICAL_HIT = [
  'Dobro do Dano: o dano final é multiplicado por 2.',
  'Dança Maluca: o inimigo perde o próximo turno.',
  'Desarmar: o inimigo não pode mais atirar com aquela arma.',
  'Vantagem Moral: +1 nos ataques até o fim do combate.',
  'Vantagem Tática: +1 ação no seu turno até o fim do combate.',
  'Marca da Vingança: o inimigo foge, mas jura vingança.',
] as const;

export const SDS_CRITICAL_FAIL = [
  'O ataque acerta um aliado ou uma pessoa inocente.',
  'A arma quebra (na porrada, o dano é anulado).',
  'Guarda aberta: +1 para os inimigos contra você até o fim do combate.',
  'Pressão: −1 no ataque contra os inimigos até o fim do combate.',
  'Abatida: perde o próximo turno para se recompor.',
  'Você cai e perde duas ações para levantar.',
] as const;

/** Mãos ao Alto (render-se), 1d6. No livro, 2 e 3 têm o mesmo resultado. */
export const SDS_SURRENDER = [
  'Sem prisioneiros e tiros para matar.',
  'Os inimigos atiram a qualquer movimento.',
  'Os inimigos atiram a qualquer movimento.',
  'Os inimigos fazem prisioneiros, mas ainda são hostis.',
  'Sem mortes, apenas prisioneiros.',
  'O oponente os deixa ir sem problemas.',
] as const;

/** Nível de Porre (2d6): índice 0 = resultado 2. */
export const SDS_DRUNK = [
  'Você chora tal qual um bebê.',
  'Você quer brigar.',
  'Você quer se casar.',
  'Você paga cerveja para todo o saloon.',
  'Faz amizade eterna com algum objeto.',
  'Fica com ódio absurdo do cavalo mais perto.',
  'Você aposta alguma coisa importante.',
  'Precisa caçar um pássaro.',
  'Enxerga algo sobrenatural.',
  'Precisa falar com o Xerife.',
  'Pelo resto da noite você é uma galinha.',
] as const;

/** Guia de desgraças (resumo das regras). */
export const SDS_HAZARDS = [
  {
    name: 'Enforcamento',
    rule: '1d6 de dano quando a corda estica e +1d6 a cada turno seguinte com o pescoço esticado.',
  },
  {
    name: 'Armadilhas',
    rule: 'Dano conforme o que esmagar (a Juíza decide). Teste de Atributo: sucesso escapa ou leva metade.',
  },
  {
    name: 'Afogamento',
    rule: 'Águas agitadas: Labuta ou Agilidade para chegar ao raso. Prende a respiração por Físico + 1 ações; depois, 4 de dano por turno.',
  },
  {
    name: 'Fogo',
    rule: 'Pequeno (tocha, óleo): 2 por turno. Médio (fogueira, forno): 1d3 por turno. Ambiente em chamas: 1d6 por turno.',
  },
  {
    name: 'Veneno',
    rule: 'Teste de Físico, alvo 7. Sucesso: sem efeito. Falha: buscar remédio ou tratamento.',
  },
  {
    name: 'Queda',
    rule: 'Do cavalo: 1d3. De uma casa: 1d6. De um penhasco: a Juíza decide (e dá chances de salvação).',
  },
  {
    name: 'Bebedeira',
    rule: 'Teste de Físico por dose; cada sucesso aumenta o alvo em +1. Falhou: 2d6 no Nível de Porre. Bêbada: bônus em Coragem e +1 de Defesa, −1 nos outros testes.',
  },
] as const;

// --------------------------------------------------------------------------------------- PDJs

export const SDS_NPC_REACTIONS = [
  'Hostil — agressiva',
  'Hostil — desconfiada',
  'Indiferente',
  'Amigável — desconfiada',
  'Amigável — interessada',
  'Amigável — solícita',
] as const;

export interface SdsReadyNpc {
  name: string;
  np: number;
  hp: number;
  actions: number;
  defense?: number;
  damage?: string;
  notes: string;
}

/** Canalhas e patifes: valores fixos do livro. */
export const SDS_READY_NPCS: readonly SdsReadyNpc[] = [
  {
    name: 'Confederado Fugitivo',
    np: 3,
    hp: 18,
    actions: 3,
    notes: 'Rifle (2d6) e Revólver (1d6).',
  },
  {
    name: 'Capanga Ralé',
    np: 2,
    hp: 11,
    actions: 2,
    notes: 'Revólver (1d6). Sempre está em bando.',
  },
  {
    name: 'Pistoleiro Veterano',
    np: 4,
    hp: 23,
    actions: 4,
    notes: 'Revólver (1d6). Martela o cão (−1 nos testes).',
  },
  {
    name: 'Barão da Ferrovia',
    np: 5,
    hp: 29,
    actions: 5,
    notes: 'Revólver (1d6). Anda com 1d6 capangas.',
  },
  {
    name: 'Caçador',
    np: 2,
    hp: 21,
    actions: 3,
    notes: 'Rifle e Arco. +1 para rastrear e camuflar.',
  },
  {
    name: 'Espiã Infiltrada',
    np: 4,
    hp: 31,
    actions: 4,
    notes: 'Revólver e Navalha. +2 para enganar os outros.',
  },
  {
    name: 'Agente Pinkerton',
    np: 3,
    hp: 25,
    actions: 3,
    notes: 'Revólver (1d6). Autoridade local.',
  },
  {
    name: 'Fanático Religioso',
    np: 2,
    hp: 18,
    actions: 2,
    notes: 'Sempre há um fiel que sofre o dano por ele.',
  },
];

/** Animais selvagens (Poder = NP). */
export const SDS_ANIMALS = [
  { name: 'Águia', np: 2, ability: '+1 em Defesa. Ataque com garras e bico.' },
  { name: 'Alce', np: 3, ability: 'Chifrada (dano 2d6).' },
  { name: 'Bisão', np: 4, ability: 'Chifrada (dano 3d6).' },
  { name: 'Castor', np: 1, ability: '+1 em Defesa.' },
  { name: 'Coiote', np: 2, ability: 'Ataque em bando (1d6+1).' },
  { name: 'Corvo', np: 1, ability: 'Ataque em bando (1d6+3).' },
  { name: 'Crocodilo', np: 5, ability: '+5 Pontos de Vida. Mordida (dano 3d6).' },
  { name: 'Lobo', np: 2, ability: '+1 em Defesa. Ataque em matilha (1d6+1).' },
  { name: 'Puma', np: 3, ability: 'Silenciosa. Ataque furtivo (+1d6).' },
  { name: 'Raposa', np: 2, ability: 'Silenciosa. Ataque em bando (1d6+1).' },
  { name: 'Serpente', np: 1, ability: 'Veneno (1d3 de dano por turno até a morte).' },
  { name: 'Urso', np: 5, ability: '−1 em Defesa. Ataque de agarrão (4d6).' },
] as const;

/** Habilidades de exemplo para PDJs importantes. */
export const SDS_NPC_ABILITIES = [
  {
    name: 'Vigarista',
    text: 'Uma ação adicional para usar alguém de escudo, ameaçar inocentes e fugir. +1 em Defesa.',
  },
  {
    name: 'Revólver Dourado',
    text: '+1 no teste para atirar, ou +1d6 no dano final, ou mais tiros na mesma ação.',
  },
  { name: 'Pé de Pano', text: '+1 em corridas, acrobacias e manobras a cavalo.' },
] as const;

/** Gerador 1d66: índice [dezena-1][unidade-1]. */
export const SDS_NPC_NAMES = [
  ['Tena Henkel', 'Andrea Dungan', 'Dot Layman', 'Marjory Andrew', 'Leah Callison', 'Hessie Ellee'],
  ['Effa Goble', 'Harlow Highlands', 'Bascom Lornson', 'Al Kittle', 'Arlo Craig', 'Beau Wort'],
  ['North O’Brian', 'Ephraim Boose', 'Barny Burge', 'Gene Green', 'Vic Holt', 'Denny Parker'],
  ['Shi Lan', 'Su Jie', 'Tan Guo', 'Yu Lingxin', 'Wei Li', 'Qin Ju'],
  [
    'Nahi (Cheyenne)',
    'Klah (Navajo)',
    'Mongwau (Hopi)',
    'Howahkan (Sioux)',
    'Bidziil (Navajo)',
    'Sowi’Ngwa (Hopi)',
  ],
  [
    'Celeste Espinar',
    'Romina Magrina',
    'Marisol Illescas',
    'Facundo Gonzalez',
    'Valentin Quesada',
    'Ramón Ordóñez',
  ],
] as const;

export const SDS_NPC_TRAITS = [
  [
    'Fala engraçado',
    'Fede',
    'Ri alto demais',
    'Bebe muito',
    'Exagerou no perfume',
    'Fica se coçando',
  ],
  [
    'Esquece o assunto',
    'Fala rápido demais',
    'Gagueja',
    'Não fala inglês',
    'Gosta de cantar',
    'Sotaque carregado',
  ],
  [
    'Conta vantagens',
    'Passa cantadas',
    'Jeito misterioso',
    'Meio selvagem',
    'Come muito',
    'Mania de limpeza',
  ],
  [
    'Desconfia de tudo',
    'Acredita em tudo',
    'Decadente',
    'Tem muita fome',
    'Sabe muito',
    'É bem forte',
  ],
  [
    'Cegueira de um olho',
    'Não tem mão direita',
    'Cicatriz de animal',
    'Idade avançada',
    'Nariz quebrado',
    'Soluça muito',
  ],
  [
    'Inconveniente',
    'Quer saber demais',
    'Assustada',
    'Delirante',
    'Pisca demais',
    'Criança remelenta',
  ],
] as const;

export const SDS_NPC_JOBS = [
  ['Padeira', 'Faz-nada', 'Faz-tudo', 'Coveira', 'Caçadora', 'Barbeiro'],
  ['Alfaiate', 'Mineirador', 'Advogado', 'Maquinista', 'Ferreira', 'Acompanhante'],
  ['Militar', 'Comerciante', 'Operário', 'Carteira', 'Cafetina', 'Fazendeiro'],
  [
    'Cuidador de cavalos',
    'Construtor de ferrovia',
    'Curandeiro',
    'Xerife',
    'Detetive Pinkerton',
    'Policial',
  ],
  ['Arqueóloga', 'Exploradora', 'Trapezista', 'Rebelde Confederado', 'Fora da lei', 'Apicultor'],
  ['Fabricante de caixão', 'Hoteleiro', 'Juíza de paz', 'Freira', 'Estrangeiro', 'Noiva'],
] as const;

// ------------------------------------------------------------------------------- a Fronteira

export const SDS_SUITS = ['copas', 'espadas', 'paus', 'ouros'] as const;
export type SdsSuit = (typeof SDS_SUITS)[number];
export const sdsSuitLabels: Record<SdsSuit, string> = {
  copas: 'Copas',
  espadas: 'Espadas',
  paus: 'Paus',
  ouros: 'Ouros',
};
export const sdsSuitSymbols: Record<SdsSuit, string> = {
  copas: '♥',
  espadas: '♠',
  paus: '♣',
  ouros: '♦',
};

/** Valores na ordem do livro: A, 2…10, J, Q, K (índice 0 = Ás). */
export const SDS_RANK_LABELS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

type SuitTable = Record<SdsSuit, readonly string[]>;

export const SDS_LANDSCAPE_TYPES: Record<SdsSuit, string> = {
  copas: 'Terreno vasto de clima gelado: neve, lagos, rios, montanhas e cordilheiras.',
  paus: 'Canyons e mesetas; solo irregular, rochoso e vermelho; cactos, arbustos e grama seca.',
  espadas:
    'Pântanos úmidos e florestas fechadas no interior; planícies verdes para pastoreio e gado.',
  ouros: 'Costa Oeste quente: praias e florestas ao norte, montanhas e desertos ao sul e ao leste.',
};

export const SDS_LANDSCAPES: SuitTable = {
  copas: [
    'Uma caverna',
    'Assentamento indígena',
    'Um lago congelado',
    'Bosque',
    'Fazenda abandonada',
    'Cordilheira',
    'Manada de bisões',
    'Ruínas congeladas',
    'Cadeia desativada',
    'Mina de carvão',
    'Vila abandonada',
    'Uma antiga estrada',
    'Posto de caçadores',
  ],
  espadas: [
    'Rochas e cavernas',
    'Refúgio de procurados',
    'Ferrovia abandonada',
    'Grande floresta',
    'Pasto de bisões',
    'Madeireira',
    'Planalto e colinas',
    'Pântano',
    'Cordilheira',
    'Terreno montanhoso',
    'Canyon',
    'Forte abandonado',
    'Vale cortado por um grande rio',
  ],
  paus: [
    'Destilaria de tequila',
    'Acampamento desperado',
    'Grande canyon',
    'Mosteiro',
    'Deserto',
    'Rochas e mesetas',
    'Cemitério indígena',
    'Vila de camponeses',
    'Pedras monumentais',
    'Fazenda de cactos',
    'Mina abandonada',
    'Campo de batalha',
    'Ferrovia em construção',
  ],
  ouros: [
    'Grandes praias',
    'Deserto rochoso',
    'Chinatown',
    'Vales e cachoeiras',
    'Mina de ouro',
    'Floresta baixa',
    'Árvores retorcidas',
    'Posto militar',
    'Cordilheira rochosa',
    'Cidade grande',
    'Campos de flor',
    'Rios e canyons',
    'Planaltos e mesetas',
  ],
};

/**
 * Tamanho da localidade pelo naipe. O livro mostra o naipe só como ícone; a associação abaixo foi
 * deduzida pelos tipos de cada naipe (regra da casa — ver docs/PENDENCIAS.md).
 */
export const SDS_SETTLEMENT_SIZES: Record<SdsSuit, { size: string; text: string; shops: number }> =
  {
    copas: { size: 'Minúscula', text: 'Um único prédio isolado, além de um saloon.', shops: 1 },
    paus: { size: 'Pequena', text: 'Poucos prédios de passagem; 30 a 40 pessoas.', shops: 3 },
    espadas: {
      size: 'Média',
      text: 'Fazendas ao redor, casinhas e uma rua principal; cerca de 150 pessoas.',
      shops: 5,
    },
    ouros: {
      size: 'Grande',
      text: 'Metrópole regional; entre mil e três mil pessoas.',
      shops: 7,
    },
  };

export const SDS_SETTLEMENTS: SuitTable = {
  copas: [
    'Uma cabana de lenhador',
    'Uma fazenda de milho',
    'Um posto de troca de peles',
    'Um forte inimigo',
    'Um hotel de passagem',
    'Um bordel',
    'Uma estação de trem',
    'A caverna de um eremita',
    'Um estábulo abandonado',
    'Uma casa isolada',
    'Uma igreja',
    'Um hospício',
    'Uma cabana indígena',
  ],
  espadas: [
    'Grande acampamento nativo',
    'Posto militar fortificado',
    'Terminal de trens',
    'Base de trabalhadores',
    'Uma refinaria de minérios',
    'Um circo',
    'Base de uma gangue violenta',
    'Uma mina de carvão',
    'Leilão e comércio de gado',
    'Grande comitiva de viajantes',
    'Posto comercial avançado',
    'Uma grande fazenda de algodão',
    'Um mosteiro religioso',
  ],
  paus: [
    'Um acampamento nativo',
    'Um assentamento seguro',
    'Vila de trabalhadores',
    'Mansão abastada',
    'Antiga base do exército',
    'Uma pequena fazenda',
    'Uma mina abandonada',
    'Um cemitério com casas ao redor',
    'Uma vila tomada por bandidos',
    'Um grande posto de troca',
    'Uma comitiva viajante',
    'Mescaleria e destilaria',
    'Base de caçadores',
  ],
  ouros: [
    'Reunião de várias tribos',
    'Uma capital movimentada',
    'Uma grande fazenda',
    'Posto de troca de minérios',
    'Uma mina de prata',
    'Um gigantesco mercado',
    'Bairro formado por imigrantes',
    'Um grande complexo militar',
    'Uma grande fábrica',
    'Uma grande madeireira',
    'Uma caravana gigante',
    'A sede de um culto',
    'Porto ou ferrovia em construção',
  ],
};

/** Índole do comércio pelo naipe (Copas = ilegal está no exemplo do livro; as demais seguem a ordem do texto). */
export const SDS_SHOP_NATURE: Record<SdsSuit, { name: string; text: string }> = {
  copas: {
    name: 'Atividade ilegal',
    text: 'Fachada para bandidos, caça ilegal ou itens roubados. Nada é o que parece.',
  },
  paus: {
    name: 'Atividade social',
    text: 'Algo vai acontecer ali e as pessoas se reúnem: político, vendedor de elixir, promoção.',
  },
  espadas: {
    name: 'Atividade macabra',
    text: 'Mortes sangrentas, experimentos ou rituais: algo MUITO errado no porão.',
  },
  ouros: { name: 'Atividade corriqueira', text: 'Nada de anormal: o lugar é o que diz ser.' },
};

export const SDS_SHOP_TABLES = [
  [
    'Apotecário',
    'Ferraria',
    'Açougue',
    'Barbearia',
    'Curral',
    'Relojoaria',
    'Orfanato',
    'Mercado',
    'Cadeia',
    'Destilaria',
    'Hospício',
    'Banco',
    'Igreja',
  ],
  [
    'Loja de armas',
    'Madeireira',
    'Correio',
    'Hotel',
    'Refinaria',
    'Fazenda',
    'Convento',
    'Hospital',
    'Escola',
    'Funerária',
    'Loja de penhores',
    'Posto militar',
    'Farmácia',
  ],
] as const;

export const SDS_SALOON_TYPES = [
  {
    name: 'Pocilga',
    text: 'A pior laia em um lugar caindo aos pedaços; o dono não liga e mal tem bebida.',
  },
  {
    name: 'Movimento Morto',
    text: 'Duas ou três mesas, piano quebrado sem pianista e sempre os mesmos frequentadores.',
  },
  {
    name: 'Saloon da Família Tradicional',
    text: 'Só empresários, fazendeiros e políticos; música europeia e negócios obscuros.',
  },
  {
    name: 'Barra Pesada',
    text: 'Cheio de gente de todo tipo, mais de um andar; apostas, bebida, informações e cabeças a prêmio.',
  },
] as const;

export const SDS_SALOON_NAMES = [
  'El Toro Loco',
  'Coruja Sonolenta',
  'Miss Kitty’s',
  'SweetWater',
  'Tequila Ardente',
  'Boots',
  'Ás de Copas',
  'Tosse de Cachorro',
  'Bons Tempos',
  'Velho Jack',
  'Holy Mary’s',
  '¡Vamonos!',
  'Dragão do Oriente',
] as const;

export const SDS_SALOON_GAMES = [
  'Dardos',
  'Competição de bebedeira',
  'Poker',
  'Arremesso de faca',
  'Boxe clandestino',
  'Faca na mão aberta',
  'Arremesso de peso',
  'Tiro ao alvo',
  'Corrida de cavalos',
  'Jogo de charadas',
  'Jogo de dados',
  'Xadrez',
  'Campeonato de ofensas',
] as const;

/** Hospitalidade pelo naipe (associação deduzida; o livro usa ícones). */
export const SDS_HOSPITALITY: Record<SdsSuit, { name: string; text: string }> = {
  copas: { name: 'Amigável', text: 'A população é receptiva e prestativa.' },
  paus: { name: 'Neutra', text: 'Olham curiosos e seguem a vida; ajuda depende de motivação.' },
  ouros: {
    name: 'Desconfortável',
    text: 'A presença incomoda; ninguém faz mal, mas querem que vá embora logo.',
  },
  espadas: {
    name: 'Hostil',
    text: 'A presença é odiada: querem matar, prender ou enxotar. Voltar será pior.',
  },
};

export const SDS_PROBLEMS = [
  'Caçadores de búfalos perigosos sangram os animais no rio que abastece a cidade, e o povo adoece.',
  'Um fazendeiro rico usa famílias inteiras como caça humana para europeus ricos e psicopatas.',
  'O banco da cidade está guardado pelo exército da União; mascarados misteriosos entram nele.',
  'Um campeonato clandestino de duelos tem sempre o mesmo campeão misterioso.',
  'O bandido Young Angus escapou da forca, reuniu o bando e jurou vingança contra a cidade.',
  'Nativos confinados em reservas morrem ou somem à noite; o cacique pede ajuda.',
  'Um culto fanático incendeia aldeias pelas pradarias e ganha seguidores.',
  'Uma explosão prendeu muita gente numa mina; suspeita-se de sabotagem da empresa rival.',
  'Sabotando o telégrafo, descobre-se que um trem de gente rica vai passar pela região.',
  'Um mendigo louco tem metade de um mapa de ouro; a outra metade está com um Barão poderoso.',
  'Caravanas precisam de reforço na segurança numa travessia selvagem e cheia de doenças.',
  'O único caçador que voltou das montanhas fala de uma Fera gigante, que começa a matar.',
  'A filha de um fazendeiro fugiu por amor com nova identidade; o pai paga resgate.',
] as const;

export const SDS_RUMORS = [
  'Jay Bennet não aparece em casa há mais de três dias.',
  'O acampamento da União foi abandonado recentemente.',
  'Estão comprando grandes porções de terra na região.',
  'A escola tem um professor novo, e ele é muito estranho.',
  'Parece que encontraram ouro ao norte de Nevada.',
  'Duas famílias rivais entraram em guerra por causa da filha mais nova.',
  'Um famoso grupo de bandidos está chegando à cidade.',
  'Estão construindo uma nova reserva indígena ali perto.',
  'O cofre do banco não precisa de chave.',
  'Alguém está incendiando as fazendas da região.',
  'Sua voz pode ser ouvida do outro lado do país, através de um aparelho.',
  'Os corpos do cemitério mais próximo estão sendo desenterrados.',
  'O Tônico do Doutor Reith Kichards já curou uma pessoa da morte.',
] as const;

export const SDS_GANG_STYLES: Record<SdsSuit, { name: string; text: string }> = {
  copas: { name: 'Assassina', text: 'Não deixa prisioneiros; no máximo uma testemunha.' },
  paus: {
    name: 'Raivosa',
    text: 'Chega atirando para o alto e ganha no grito, mas atira se confrontada.',
  },
  ouros: { name: 'Cautelosa', text: 'Sempre há um plano; mascarados, rápidos e sem rastros.' },
  espadas: {
    name: 'Gentil',
    text: '“Não há necessidade de casualidades neste vagão, senhoras e senhores.”',
  },
};

export const SDS_GANG_NAMES = [
  'Wild Bunch',
  'Five Joaquins',
  'Irmãos Dalton',
  'Luigi Brothers',
  'RailRoad Gang',
  'Cucarachos',
  'Smith & Smith',
  'RattleSnakes',
  'BulletHead',
  'Bottle Suckers',
  'Yong Gan Dragons',
  'Los Últimos',
  'Holy Grace',
] as const;

export const SDS_GANG_MODUS = [
  'Trio de bandidos extremamente perigosos.',
  'Recebem dinheiro do comércio em troca de “proteção”.',
  'Milícia do exército que caça rebeldes confederados.',
  'Ladrões de caça e gado.',
  'Ladrões de banco.',
  'Ladrões de trem.',
  'Especializados em roubar carregamentos de minérios.',
  'Culto religioso que prega o fim do mundo.',
  'Grupo de crianças que roubam carteiras e bolsas.',
  'Ladrões de tequila e bebida.',
  'Ladrões de igrejas e lugares sagrados.',
  'Roubo de fazendas grandes e mansões.',
  'Confederados que roubam carga da União.',
] as const;

/** Tipo de procurado pelo naipe (associação deduzida; o livro usa ícones). */
export const SDS_WANTED_TYPES: Record<SdsSuit, { name: string; text: string }> = {
  copas: { name: 'Terror da Estrada', text: 'Rouba viajantes, caravanas e pastores.' },
  espadas: { name: 'Morte e Sangue', text: 'Psicopata com sede de sangue e seis balas.' },
  ouros: {
    name: 'Seu Dinheiro é Meu Dinheiro',
    text: 'Especialista em bancos, depósitos e mansões.',
  },
  paus: { name: 'Ladrão de Trem', text: 'Locomotivas com carga valiosa e passageiros ricos.' },
};

export const SDS_WANTED_NAMES = [
  'Faraj Kingsley',
  'Jack The Malk',
  'Rudalf Doug',
  'Li Mo Bai',
  'Anne O’Malley',
  'Old Kelly',
  'Pança de Pato',
  'Pearl Heart',
  'El Sinistro',
  'Jarvis Javier',
  'Cathy Smith',
  'Juan de las Cajas',
  'Touro Deitado',
] as const;

/** Recompensa do procurado: valor fixo ou fórmula (dados × multiplicador). */
export const SDS_WANTED_BOUNTIES: readonly (
  { fixed: number } | { dice: '1d6' | '1d3' | '2d6'; times: number }
)[] = [
  { fixed: 100 },
  { dice: '1d6', times: 50 },
  { dice: '1d3', times: 100 },
  { dice: '1d6', times: 100 },
  { fixed: 500 },
  { dice: '1d6', times: 20 },
  { dice: '1d6', times: 50 },
  { dice: '2d6', times: 100 },
  { dice: '1d6', times: 10 },
  { fixed: 300 },
  { dice: '2d6', times: 100 },
  { fixed: 50 },
  { fixed: 1500 },
];

/** Aventuras: duas tabelas de Condenado, Situação e Empecilho (uma carta por coluna). */
export const SDS_ADVENTURES = [
  {
    condemned: [
      'Sobrevivente do deserto à beira da morte',
      'Ermitão das montanhas completamente biruta',
      'Mulher bêbada fumando cachimbo',
      'Freira que já foi uma grande pistoleira',
      'Jovem fazendeiro indígena',
      'Um apache expulso de sua tribo',
      'Um vendedor de remédios milagrosos',
      'A dona de um saloon chique e burlesco',
      'Uma cortesã que só veste a última moda',
      'Uma parteira asiática já de idade',
      'O filho do vigário, viciado em apostas',
      'Um banqueiro rico e arrogante',
      'Um revolucionário mexicano perdido',
    ],
    situation: [
      'Seu amor foi sequestrado por causa de uma dívida',
      'Uma praga de ratos assola a cidade',
      'Se envolveu com uma gangue de desperados',
      'Tem uma dívida com o xerife tirano da cidade',
      'Teve a família brutalmente assassinada',
      'Deixou escapar um rebanho inteiro de gado',
      'Está jurado de morte por um perigoso bandido',
      'Sabe que uma bomba está prestes a explodir',
      'Faz parte de um povoado sitiado por ex-confederados',
      'Tem um segredo que vale muito dinheiro',
      'Um canibal está atacando pessoas inocentes',
      'Roubou armas do exército e é procurado',
      'É forçado a trabalhar numa fábrica de ópio',
    ],
    obstacle: [
      'Precisa se defender',
      'Precisa fugir de bandidos',
      'Precisa entregar algo valioso',
      'Precisa encontrar a redenção de seus crimes',
      'Quer se vingar de um político poderoso',
      'Um serial killer atrapalha os planos',
      'Está com uma doença misteriosa',
      'Uma gangue está invadindo a cidade',
      'Perdeu a memória dos últimos dias',
      'Foi atacado por animais selvagens',
      'Um culto sanguinário está dominando a região',
      'Uma revolução armada está acontecendo na região',
      'Alguém será enforcado injustamente',
    ],
  },
  {
    condemned: [
      'Uma repórter de Nova Iorque',
      'Um velho açougueiro aposentado',
      'Um fabricante de caixões',
      'Jovem condutora de trens',
      'Um lenhador Cherokee que quer ser o líder da tribo',
      'Um vendedor de remédios milagrosos',
      'Um jovem pastor de ovelhas',
      'Um ladrão de túmulos',
      'Uma ex-fora-da-lei tentando fazer a coisa certa',
      'Um velho xerife tentando se aposentar',
      'A filha rebelde de uma família rica e respeitada',
      'Um operário em fuga, que mal sabe falar inglês',
      'Caçadora de recompensas que é uma ex-prostituta',
    ],
    situation: [
      'Precisa escapar de uma reserva indígena',
      'Precisa enterrar o sobrinho no cemitério',
      'Precisa recuperar o que perdeu nas cartas',
      'Matou alguém importante por acidente',
      'Precisa cruzar o deserto',
      'Precisa caçar um animal gigante',
      'Está fugindo de um culto apocalíptico',
      'Precisa convencer a cidade de que ela será atacada',
      'Quer roubar um banco',
      'Conseguir três carroças para transportar algo secreto',
      'Recuperar um tesouro dentro da mina',
      'Livrar um antigo companheiro da cadeia',
      'Precisa se vingar do patrão que maltrata sua família',
    ],
    obstacle: [
      'Casamento arranjado com um troglodita',
      'Está nos últimos dias de vida',
      'Está sendo perseguido por um xerife corrupto',
      'É preciso lidar com testemunhas tagarelas',
      'O exército planeja atacar uma tribo indefesa',
      'É preciso encontrar os pais de um bebê perdido',
      'Um surto de disenteria acomete a cidade',
      'Um desastre natural',
      'Crianças estão em perigo',
      'Foi amaldiçoado por um pajé Cheyenne',
      'Confederados rebeldes atacam viajantes da região',
      'O tempo é curto: algo pode ser perdido para sempre',
      'Uma guerra entre indígenas e militares',
    ],
  },
] as const;

/** Viajando pelo Oeste: a cada 6 horas, uma carta. Naipe → tipo (associação deduzida). */
export const SDS_TRAVEL: Record<SdsSuit, { name: string; rows: readonly string[] }> = {
  copas: {
    name: 'Eventos',
    rows: [
      'Uma caravana circense está passando pela região.',
      'Há uma rebelião na cadeia mais próxima.',
      'Um casal está sendo atacado por uma gangue de bandidos.',
      'Um homem amarrado numa árvore, prestes a ser queimado.',
      'Alguém pede socorro, mas é uma armadilha.',
      'Há um trem sendo roubado logo adiante.',
      'Um cachorro perdido começa a seguir o grupo.',
      'Uma noiva pede ajuda para se livrar do corpo do marido.',
      'Uma caravana de apostadores quer jogar.',
      'Uma metralhadora montada do exército está sendo transportada.',
      'Agentes Pinkerton revistam os viajantes atrás de um bandido.',
      'Três crianças perdidas aparecem na estrada pedindo ajuda.',
      'O trem descarrilou e muita gente precisa de ajuda.',
    ],
  },
  espadas: {
    name: 'Personagens',
    rows: [
      'Um homem mordido por cobra precisa de socorro urgente.',
      'Dois fugitivos escaparam de uma prisão e buscam abrigo.',
      'Dois fugitivos escaparam de uma prisão e buscam abrigo.',
      'Um vendedor cego que tem o mapa de um tesouro.',
      'O pistoleiro solitário que procura seu cavalo roubado.',
      'Um pregador precisa de ajuda para consertar a carroça.',
      'Uma procissão fúnebre leva um caixão cheio de ossos.',
      'Uma família de estrangeiros que esconde muito ouro.',
      'Um caçador que virou presa de sua caça.',
      'Um romântico com medo de se declarar para a amada.',
      'Um pesquisador observando a natureza e fazendo anotações.',
      'Um garoto indígena precisa de ajuda com o cavalo doente.',
      'Uma boxeadora em busca de vingança pela irmã.',
    ],
  },
  paus: {
    name: 'Ameaças',
    rows: [
      'Lobos selvagens à solta.',
      'Bandidos da estrada.',
      'Uma tempestade muito forte.',
      'Terreno difícil.',
      'A cavalaria do exército cobra um pedágio abusivo.',
      'Parem o trem! A ponte está quebrada.',
      'O esconderijo de uma gangue muito perigosa.',
      'Um pistoleiro famoso, perigoso e procurado.',
      'Uma manada de búfalos disparada vindo na direção do grupo.',
      'Canibais loucos que escaparam do hospício mais próximo.',
      'Arruaceiros atirando nos animais por pura crueldade.',
      'Ex-confederados procurando confusão e tiroteio.',
      'Ataque de animais selvagens.',
    ],
  },
  ouros: {
    name: 'Locais',
    rows: [
      'Cidade abandonada.',
      'Pedra monumental.',
      'Túnel de trem.',
      'Uma linda cachoeira.',
      'Caverna onde ursos hibernam.',
      'Um canyon profundo.',
      'Saloon solitário no meio da estrada.',
      'Uma aldeia indígena.',
      'O acampamento de uma caravana em viagem.',
      'O único poço em milhas de viagem.',
      'Uma fazenda solitária e misteriosa.',
      'Mosteiro no meio do ermo.',
      'Totens e monumentos indígenas.',
    ],
  },
};

// ------------------------------------------------------------------------ O Trem das Onze

/** Aventura pronta do livro: só os dados estruturados (o texto corrido fica no livro). */
export const SDS_ELEVEN_TRAIN = {
  title: 'O Trem das Onze',
  summary:
    'Aventura de uma sessão para 3 ou 4 jogadores: o Jackson Express passa às onze da noite, de Wyoming para o Colorado, cheio de riquezas, bem guardado e com uma carga peculiar. O cofre pode estar em qualquer vagão.',
  start: 'Começa na Varanda (8) ou com um plano para invadir a Locomotiva (1).',
  areas: [
    {
      number: 1,
      name: 'Locomotiva',
      notes:
        'Maquinista Logan Duven e o assistente McDuffen. Madeira, apito, freios e caldeira. Não sabem do cofre: a informação está na sala 4.',
    },
    {
      number: 2,
      name: 'O Urso',
      notes:
        'Jaula de madeira com um grande urso marrom, que ataca quem entra. Chão oco: quebrado, revela o cofre (senha e cadeados).',
    },
    {
      number: 3,
      name: 'Bagagens',
      notes:
        'Malas etiquetadas e dois cavalos. Fuçando: $25, um relógio folheado a ouro ($10) e um revólver pouco usado. Escritório dos correios e depósito no mesmo vagão.',
    },
    {
      number: 4,
      name: 'Correios',
      notes:
        'Escrivaninha, malotes e escotilha no teto. O telegrafista Bob revela onde está o cofre se ficar vivo; morto, uma carta na escrivaninha revela.',
    },
    {
      number: 5,
      name: 'Depósito',
      notes:
        'Produtos de limpeza, dois rifles, caixa com 10 balas de rifle, caixa trancada com 2 bananas de dinamite e $1 em moedas.',
    },
    {
      number: 6,
      name: 'Vagão de Passageiros',
      notes:
        '20 passageiros, 1d6 armados; pacíficos até o primeiro tiro. Assalto rende $50 e chama Don Mascareñas (sala 9). Dois guardas na passagem para a sala 3.',
    },
    {
      number: 7,
      name: 'Lavabo',
      notes: 'Torneira e um buraco na privada que dá direto nos trilhos.',
    },
    {
      number: 8,
      name: 'Varanda',
      notes: 'Teste de Sorte: SIM, dois namorados; NÃO, dois soldados.',
    },
    {
      number: 9,
      name: 'Bar',
      notes:
        'Don Mascareñas, líder dos Red Pistols (rebeldes confederados), e mais 4 membros. Quer 60% do cofre em troca de parceria; contrariado, tenta matar o grupo.',
    },
  ],
  betweenCars:
    'Passar entre vagões não precisa de teste. Remover o pino de ferro que une os vagões: Labuta, alvo 7.',
  outside: ['Montanha', 'Deserto', 'Pântano', 'Ponte', 'Floresta', 'Terra dos Nativos'],
  outsideNote:
    'Em território nativo, Teste de Sorte: se falhar, 2d6 indígenas atacam o trem defendendo suas casas e seu território.',
  npcs: [
    {
      name: 'Urso',
      np: 4,
      hp: 30,
      defense: 6,
      damage: '2d6',
      actions: 2,
      notes: 'Ataque de agarrão: 4d6. Ataca quem entrar na jaula.',
    },
    {
      name: 'Soldados',
      np: 2,
      hp: 6,
      defense: 5,
      damage: '1d6+1',
      actions: null,
      notes: 'Cumprem as ordens do Capitão Larry e defendem o trem.',
    },
    {
      name: 'Don Mascareñas',
      np: 4,
      hp: 23,
      defense: 5,
      damage: '2d6+2',
      actions: null,
      notes: 'Dois revólveres: pode dar dois tiros por ação, um com cada. Aceita negociar.',
    },
    {
      name: 'General Larry',
      np: 3,
      hp: 26,
      defense: 8,
      damage: '3d6',
      actions: 3,
      notes: 'Capitão maluco da União com “armadura” de panelas e escopeta de cano serrado.',
    },
    {
      name: 'Passageiros',
      np: 1,
      hp: 3,
      defense: null,
      damage: '1d6',
      actions: null,
      notes: 'A maioria se assusta e entrega os pertences.',
    },
    {
      name: 'Indígenas',
      np: 2,
      hp: 11,
      defense: 7,
      damage: '1d6+1',
      actions: 2,
      notes: 'Defendem suas terras; dá para negociar uma troca para ficarem em paz.',
    },
  ],
} as const;

/**
 * Regras da casa do Codexveil (lacunas do livro). Aparecem na interface marcadas como tal.
 */
export const SDS_HOUSE_RULES = {
  backgroundPoints:
    'Antecedentes na criação: 4 pontos (texto do capítulo) + 1 por ponto de Intelecto. O resumo da p. 47 diz 5; a campanha pode escolher 5.',
  levelUp:
    'Subir de nível: o livro não tem tabela de XP nem diz o que se ganha. No Codexveil, cada nível dá +1 habilidade à escolha e +1 ponto de atributo; o XP por nível é definido na campanha (padrão 10).',
  mount:
    'Montaria: atributo Vigor (nome das fichas); vida = 1d6+6 por ponto de Vigor (texto); Defesa = 5 + Vigor e Dano = 6 + Potência (ficha). Fidelidade 4 segue o texto (+1 em Vigor).',
  deck: 'Baralho de 52 cartas (o livro fala em 54, sem os coringas).',
  suits:
    'Nos geradores da Fronteira, o livro mostra os naipes só como ícones em algumas tabelas (tamanho da localidade, comércio, hospitalidade, procurados e viagem); a associação usada aqui foi deduzida.',
} as const;
