/**
 * Modo Festa: RPG rápido de grupo, com o mestre na tela grande e os jogadores no app. Heróis,
 * cartas, aventura e textos são originais do Codexveil.
 *
 * Os números de heróis e cartas também estão no banco (`private.party_hero_hp` e
 * `private.party_card`), que é quem aplica as regras; um teste confere que os dois lados batem.
 */

export const PARTY_LIMITS = {
  minPlayers: 3,
  maxPlayers: 8,
  actionLength: 280,
  sceneLength: 2000,
  resultLength: 1000,
  timerMin: 15,
  timerMax: 300,
  timerDefault: 60,
  /** Segundos de tolerância depois do fim do timer (a rede atrasa um pouco o envio). */
  graceSeconds: 2,
  /** Horas em que o código da sala aceita gente nova. */
  codeHours: 12,
  enemyHpMax: 500,
  enemyDamageMax: 20,
} as const;

/** Sem I, L, O, 0 e 1: fácil de ditar em voz alta. */
export const PARTY_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PARTY_CODE_LENGTH = 5;

export function normalizePartyCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, PARTY_CODE_LENGTH);
}

export const PARTY_STATUSES = [
  'lobby',
  'cena',
  'escrevendo',
  'votando',
  'revelando',
  'resultado',
  'fim',
] as const;
export type PartyStatus = (typeof PARTY_STATUSES)[number];

export const partyStatusLabels: Record<PartyStatus, string> = {
  lobby: 'Esperando a galera',
  cena: 'Cena',
  escrevendo: 'Escrevendo ações',
  votando: 'Votação',
  revelando: 'Revelação',
  resultado: 'Resultado',
  fim: 'Fim de jogo',
};

export interface PartyHero {
  key: string;
  name: string;
  role: string;
  hp: number;
  ability: string;
}

/** Oito arquétipos. A habilidade é narrativa: o mestre a considera ao contar o desfecho. */
export const PARTY_HEROES: readonly PartyHero[] = [
  {
    key: 'guarda-farois',
    name: 'Guarda-Faróis',
    role: 'Protetor',
    hp: 14,
    ability: 'Acende a lanterna e atrai o perigo para longe de quem está perto.',
  },
  {
    key: 'ladra-de-ecos',
    name: 'Ladra de Ecos',
    role: 'Furtiva',
    hp: 9,
    ability: 'Imita qualquer som que já tenha ouvido, de passos a vozes.',
  },
  {
    key: 'alquimista-de-bolso',
    name: 'Alquimista de Bolso',
    role: 'Inventor',
    hp: 10,
    ability: 'Sempre tem um frasco estranho que quase resolve o problema.',
  },
  {
    key: 'bardo-de-sucata',
    name: 'Bardo de Sucata',
    role: 'Inspiração',
    hp: 10,
    ability: 'Transforma lixo em instrumento e barulho em coragem.',
  },
  {
    key: 'cartografa-errante',
    name: 'Cartógrafa Errante',
    role: 'Exploradora',
    hp: 11,
    ability: 'Nunca se perde e acha um atalho quando ninguém mais acha.',
  },
  {
    key: 'domador-de-nuvens',
    name: 'Domador de Nuvens',
    role: 'Controle',
    hp: 10,
    ability: 'Conversa com o vento, e às vezes o vento responde.',
  },
  {
    key: 'cozinheiro-de-batalha',
    name: 'Cozinheiro de Batalha',
    role: 'Cura',
    hp: 12,
    ability: 'Uma refeição dele fecha feridas e acaba com brigas.',
  },
  {
    key: 'relojoeira-runica',
    name: 'Relojoeira Rúnica',
    role: 'Estratégia',
    hp: 9,
    ability: 'Para o tempo por um piscar de olhos, uma vez por cena.',
  },
];

export const findPartyHero = (key: string | null | undefined) =>
  PARTY_HEROES.find((hero) => hero.key === key) ?? null;

export interface PartyCard {
  key: string;
  kind: 'apoio' | 'defesa';
  name: string;
  /** Soma no d20 do ataque do grupo. */
  attack: number;
  /** Soma no dano quando o ataque acerta. */
  damage: number;
  /** Tira do dano que o inimigo causa em cada herói. */
  reduce: number;
  /** PV devolvidos a cada herói no fim do turno. */
  heal: number;
  effect: string;
}

export const PARTY_CARDS: readonly PartyCard[] = [
  {
    key: 'investida',
    kind: 'apoio',
    name: 'Investida Coordenada',
    attack: 3,
    damage: 2,
    reduce: 0,
    heal: 0,
    effect: '+3 no ataque e +2 de dano.',
  },
  {
    key: 'grito',
    kind: 'apoio',
    name: 'Grito de Guerra',
    attack: 5,
    damage: 0,
    reduce: 0,
    heal: 0,
    effect: '+5 no ataque.',
  },
  {
    key: 'mira',
    kind: 'apoio',
    name: 'Mira Compartilhada',
    attack: 1,
    damage: 5,
    reduce: 0,
    heal: 0,
    effect: '+1 no ataque e +5 de dano.',
  },
  {
    key: 'armadilha',
    kind: 'apoio',
    name: 'Armadilha de Sucata',
    attack: 2,
    damage: 3,
    reduce: 0,
    heal: 0,
    effect: '+2 no ataque e +3 de dano.',
  },
  {
    key: 'muralha',
    kind: 'defesa',
    name: 'Muralha de Escudos',
    attack: 0,
    damage: 0,
    reduce: 4,
    heal: 0,
    effect: 'Cada herói recebe 4 de dano a menos.',
  },
  {
    key: 'recuo',
    kind: 'defesa',
    name: 'Recuo Tático',
    attack: 1,
    damage: 0,
    reduce: 3,
    heal: 0,
    effect: '3 de dano a menos e +1 no ataque.',
  },
  {
    key: 'curativo',
    kind: 'defesa',
    name: 'Curativo Rápido',
    attack: 0,
    damage: 0,
    reduce: 1,
    heal: 2,
    effect: '1 de dano a menos e cura 2 PV de cada herói.',
  },
  {
    key: 'contragolpe',
    kind: 'defesa',
    name: 'Contragolpe',
    attack: 0,
    damage: 2,
    reduce: 2,
    heal: 0,
    effect: '2 de dano a menos e +2 de dano.',
  },
];

export const findPartyCard = (key: string | null | undefined) =>
  PARTY_CARDS.find((card) => card.key === key) ?? null;

/** Combate: o grupo acerta com d20 + ataque ≥ 10 e causa 6 + dano (20 natural dobra; 1 erra). */
export const PARTY_COMBAT = { hitTarget: 10, baseDamage: 6 } as const;

export type PartyOutcome = 'desastre' | 'falha' | 'parcial' | 'sucesso' | 'epico';

/** Faixas do d20 da ação vencedora. */
export const PARTY_OUTCOMES: readonly {
  key: PartyOutcome;
  min: number;
  max: number;
  label: string;
  hint: string;
}[] = [
  { key: 'desastre', min: 1, max: 1, label: 'Desastre', hint: 'Dá tudo errado, e ainda piora.' },
  { key: 'falha', min: 2, max: 8, label: 'Falha', hint: 'Não funciona, e há uma consequência.' },
  {
    key: 'parcial',
    min: 9,
    max: 15,
    label: 'Sucesso com custo',
    hint: 'Funciona, mas cobra um preço.',
  },
  { key: 'sucesso', min: 16, max: 19, label: 'Sucesso', hint: 'Funciona como planejado.' },
  {
    key: 'epico',
    min: 20,
    max: 20,
    label: 'Sucesso épico',
    hint: 'Funciona melhor do que alguém sonhou.',
  },
];

export function partyOutcome(roll: number): PartyOutcome {
  return PARTY_OUTCOMES.find((band) => roll >= band.min && roll <= band.max)?.key ?? 'falha';
}

export interface PartyCombatResult {
  hit: boolean;
  total: number;
  enemyDamage: number;
  /** Dano em cada herói (já com a redução da carta). */
  heroDamage: number;
  heal: number;
}

/** Turno de combate: igual ao que o banco calcula em `party_roll`. */
export function partyCombatTurn(
  roll: number,
  card: PartyCard | null,
  enemy: { hp: number; damage: number },
): PartyCombatResult {
  const total = roll + (card?.attack ?? 0);
  const hit = roll !== 1 && (roll === 20 || total >= PARTY_COMBAT.hitTarget);
  const raw = hit ? PARTY_COMBAT.baseDamage + (card?.damage ?? 0) : 0;
  const enemyDamage = Math.min(enemy.hp, roll === 20 ? raw * 2 : raw);
  const defeated = enemy.hp - enemyDamage <= 0;
  const heroDamage = defeated ? 0 : Math.max(0, enemy.damage - (card?.reduce ?? 0));
  return { hit, total, enemyDamage, heroDamage, heal: card?.heal ?? 0 };
}

export interface PartyScene {
  title: string;
  text: string;
  /** Sugestão de combate ao fim da cena. */
  enemy?: { name: string; hp: number; damage: number };
}

/** Aventura curta de exemplo, para começar sem o mestre inventar tudo na hora. */
export const PARTY_SAMPLE_ADVENTURE: { title: string; scenes: readonly PartyScene[] } = {
  title: 'O Sino da Vila Afogada',
  scenes: [
    {
      title: 'A vila que afundou',
      text: 'Toda noite, um sino toca debaixo do lago de Vila Funda, e a água sobe um palmo. Os moradores juntaram as últimas moedas e chamaram vocês. O barqueiro só aceita levar o grupo até o meio do lago se alguém convencê-lo de que vale o risco. O que vocês fazem?',
    },
    {
      title: 'Os telhados submersos',
      text: 'No meio do lago, telhados aparecem logo abaixo da superfície. Uma enguia do tamanho de uma carroça dorme enrolada na torre da capela, bem em cima da entrada. Qualquer barulho pode acordá-la. Como vocês passam?',
    },
    {
      title: 'A capela sem ar',
      text: 'Dentro da torre, o ar acabou. Há bolhas saindo de um alçapão no chão e uma porta trancada por um cadeado em forma de peixe, com três buracos e nenhuma chave à vista. O que vocês tentam?',
    },
    {
      title: 'O relojoeiro do fundo',
      text: 'Lá embaixo, um velho relojoeiro de barba verde diz que o sino é dele e que só para de tocar quando alguém lhe trouxer um som que ele nunca ouviu. Ele parece sincero, mas os olhos dele brilham demais. Como vocês negociam?',
    },
    {
      title: 'O sino desperta',
      text: 'O sino arranca do chão e se revela uma criatura de lodo e bronze, que bate o próprio corpo para chamar a água. Se ele tocar mais três vezes, a vila some. Hora de lutar!',
      enemy: { name: 'Guardião de Lodo e Bronze', hp: 30, damage: 3 },
    },
  ],
};
