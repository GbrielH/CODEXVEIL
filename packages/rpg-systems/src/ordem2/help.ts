/**
 * Ajuda do Ordem Paranormal 2 (playtest) para quem nunca jogou, igual no site e no app. Palavras
 * nossas; os personagens prontos e as regras ficam no material importado.
 */

/** Termos que aparecem na ficha e no mural. */
export const ORDEM2_TERMS = {
  test: 'Teste: você rola o dado do atributo e o da perícia (e outros que a cena der) e soma os 3 maiores. Precisa chegar na DT, a dificuldade que o mestre diz.',
  ra: 'RA (rolagem alta): o maior dado que sobrou no teste. RB (rolagem baixa): o menor. O dano das armas usa um deles: "RA+3" é o maior dado do ataque mais 3.',
  fear: 'Pavor: um dado extra de medo. Todo dado do teste menor que ele é anulado; se o pavor tirar 1, o medo passa.',
  dice: 'Os dados mostram o quanto você é bom: d4 destreinado, d6 treinado, d8 especialista, d10 mestre, d12 grão-mestre.',
  vitals:
    'PV (pontos de vida) acabam com ferimentos; PD (pontos de determinação) acabam com o desgaste da mente e pagam habilidades.',
} as const;

/** Passo a passo para copiar uma ficha pronta do playtest (ou montar uma com o mestre). */
export const ORDEM2_GUIDE = [
  'Escolha com o mestre um dos agentes prontos do playtest (ou combinem um do zero).',
  'Copie o perfil, a vocação e o nível.',
  'Copie o dado de cada atributo (Físico, Mente, Emoção) e de cada perícia treinada; as outras ficam em d4.',
  'Copie os PV e os PD máximos da ficha pronta.',
  'Anote habilidades e equipamento (arma com o dano no formato do livro, como "RA+3").',
  'Escreva as relações e o histórico com as suas palavras.',
] as const;

/**
 * Uma ficha preenchida, para o iniciante ver onde vai cada coisa antes de preencher a dele. A
 * agente é invenção do Codexveil e os números são só ilustração: não vêm do playtest e não são
 * regra (a ficha pronta que o jogador escolher é que vale).
 */
export const ORDEM2_EXAMPLE = {
  title: 'Exemplo: a ficha da Lívia, já preenchida',
  notice:
    'Personagem inventada pelo Codexveil só para mostrar onde vai cada coisa. Os números são ilustração, não regra: na sua ficha, copie os do agente pronto que você escolheu.',
  name: 'Lívia Prado',
  sheet: {
    setting: 'moderno',
    profile: 'analista',
    vocation: 'Investigadora',
    level: 1,
    tier: 'iniciante',
    maxHitPoints: 18,
    maxDetermination: 14,
    attributes: { fisico: 6, mente: 8, emocao: 6 },
    skills: {
      percepcao: { die: 8, modifier: 0 },
      pesquisar: { die: 8, modifier: 0 },
      medicina: { die: 6, modifier: 0 },
      pontaria: { die: 6, modifier: 0 },
    },
    abilities: [
      {
        name: 'Olhar clínico',
        source: 'Vocação',
        text: 'Aqui vai o texto da habilidade, copiado da ficha pronta.',
      },
    ],
    equipment: [
      { name: 'Pistola', kind: 'distancia', damage: 'RA+3', armor: 0, notes: '' },
      { name: 'Lanterna', kind: 'ferramenta', damage: '', armor: 0, notes: '' },
    ],
    relations: [
      { name: 'Beto, meu irmão', grade: 1, description: 'Liga todo domingo. Não sabe de nada.' },
    ],
    identity: {
      history: 'Perita que viu um laudo impossível e não conseguiu esquecer.',
    },
  },
  /** O que cada parte quer dizer, na ordem da ficha. */
  notes: {
    profile: 'Perfil é o jeito de agir; vocação é o que a agente faz da vida.',
    dice: 'Mente d8 e Percepção d8: para notar algo, ela rola os dois dados e soma.',
    vitals: 'PV acabam com ferimentos; PD, com o desgaste da mente.',
    damage: 'RA+3: o maior dado do ataque, mais 3.',
    relation: 'Uma relação pode ser invocada uma vez por missão para ajudar num teste.',
  },
} as const;
