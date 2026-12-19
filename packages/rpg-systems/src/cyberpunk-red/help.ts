/**
 * Textos de ajuda do Cyberpunk RED para quem nunca jogou: escritos pelo Codexveil, em português
 * simples, resumindo a regra com palavras nossas. O texto do livro continua só no pacote importado.
 * O site e o app leem daqui, para dizerem a mesma coisa.
 */
import {
  CP_CREATION,
  CP_SOLO_OPTIONS,
  CP_STATS,
  cpSoloLabels,
  cpStatLabels,
  type CpCyberwareGroup,
  type CpGearType,
  type CpMethod,
  type CpRole,
  type CpSoloOption,
  type CpStat,
} from './data';
import {
  computeCyberpunkDerived,
  humanityMax,
  roleRank,
  seriousThreshold,
  skillValue,
  soloEffect,
} from './rules';
import type { CpWeapon, CyberpunkSheet } from './sheet';

// --- Glossário -------------------------------------------------------------------------------------

export const CP_GLOSSARY = {
  edgerunner:
    'Edgerunner: quem vive "no limite" — mercenário de rua que aceita trabalhos perigosos por dinheiro. É o que os personagens são.',
  nightCity:
    'Night City: a cidade do jogo, uma metrópole americana do futuro, violenta, cheia de corporações e gangues.',
  stat: 'STATs: os 10 atributos do personagem (como Inteligência e Reflexos), de 2 (fraco) a 8 (excelente) na criação.',
  papel:
    'Papel: a profissão do personagem na equipe (o hacker, o médico, o combatente…). Cada papel tem uma habilidade só dele.',
  posto:
    'Posto: o nível da habilidade do papel. Todo personagem começa no posto 4 e sobe gastando Pontos de Melhoria.',
  dice: 'Dados: "1d10" é um dado de 10 faces; "2d6" são dois dados de 6 faces somados. Todo teste rola 1d10.',
  test: 'Teste: STAT + perícia + 1d10. Se o total passar da Dificuldade (DV), deu certo; empate falha.',
  cyberware:
    'Cyberware (ou "cromo"): implantes de máquina no corpo — olhos, braços, chips no cérebro. Dão poderes, mas custam Humanidade.',
  eurodollar: 'eb: eurodólares, a moeda do jogo.',
  ip: 'Pontos de Melhoria (PM): o mestre dá ao fim das sessões; servem para subir perícias e o posto do papel.',
  dv: 'DV (Dificuldade): o número que o teste precisa passar. Quem define é o mestre; no tiro, vem da distância até o alvo.',
  sp: 'SP (proteção): quanto a armadura segura. O dano acima do SP passa; cada acerto que passa gasta 1 de SP.',
  head: 'Cabeça e corpo são duas peças de armadura separadas. Sem nada na cabeça, um tiro mirado na cabeça entra inteiro.',
  initiative:
    'Iniciativa: quem age primeiro no combate. É REF + 1d10 (mais bônus de papel e implantes).',
  action:
    'Ação: o que você faz no seu turno (atacar, recarregar, usar um item). Cada turno tem 1 Ação e um movimento.',
  round: 'Rodada: uma volta completa em que todos agem uma vez, cerca de 3 segundos na história.',
  fumble:
    'Falha crítica: tirar 1 no d10. Você rola de novo e subtrai: algo dá muito errado. Tirar 10 é o contrário: rola de novo e soma.',
  luck: 'Sorte: pontos que você gasta para somar num teste, antes de rolar. Voltam cheios a cada sessão.',
  deathSave:
    'Teste de Morte: quando o personagem está mortalmente ferido, rola 1d10 a cada turno; precisa tirar menos que o valor (o CORPO).',
  serious:
    'Gravemente ferido: com menos da metade dos PV, você sofre −2 nas ações até ser tratado.',
  mortal:
    'Mortalmente ferido: com menos de 1 PV. Só age pouco e faz Teste de Morte todo turno até alguém estabilizar.',
  evasion:
    'Evasão: a perícia de se esquivar. Contra tiro, só funciona com REF 8 ou mais; contra golpes, sempre.',
  critical:
    'Lesão crítica: quando dois dados de dano tiram 6, além do dano normal há uma lesão (braço quebrado, olho perdido…) e +5 de dano. O mestre sorteia qual.',
  armorPiercing:
    'Antiblindagem: munição que gasta 2 de SP por acerto, em vez de 1. Armadura "Inteira" é o normal; "Metade" vale em golpes de faca e soco (só metade do SP protege); "Nenhuma" quando o golpe ignora a armadura.',
  rof: 'CDT (cadência de tiro): quantos ataques a arma faz numa Ação. CDT 2 = dois tiros por Ação.',
  humanity:
    'Humanidade: o quanto você ainda se sente gente. Implantes e traumas a corroem; quando acaba, vem a cyberpsicose.',
  cyberpsychosis:
    'Cyberpsicose: o personagem perde o controle e vira uma ameaça; o mestre passa a conduzi-lo até a recuperação.',
  emp: 'A EMP (Empatia) acompanha a Humanidade: quando ela cai muito, a EMP cai junto, e as perícias sociais pioram.',
  therapy:
    'Terapia: sessões com um especialista para recuperar parte da Humanidade perdida. Cada uma leva uma semana inteira: a padrão custa 500eb, a extrema 1.000eb e recupera mais. Ninguém recupera tudo sem tirar implantes.',
  lifepath:
    'Lifepath (caminho de vida): a história do personagem — família, amigos, inimigos, objetivos. É só para interpretar; não muda números.',
  rest: 'Descansar e Nova sessão só ficam ativos para quem pode jogar com a ficha (dono ou mestre na campanha).',
} as const;
export type CpGlossaryKey = keyof typeof CP_GLOSSARY;

// --- Métodos ---------------------------------------------------------------------------------------

export const CP_RECOMMENDED_METHOD: CpMethod = 'edgerunner';
export const cpMethodHelp: Record<CpMethod, { forWho: string; freedom: string; money: string }> = {
  rato: {
    forWho: 'Para começar a jogar em 5 minutos: tudo vem pronto do papel.',
    freedom: 'Liberdade: pouca. Você só escolhe a linha de STATs (ou rola 1d10) e itens do pacote.',
    money: `Dinheiro: ${CP_CREATION.packageMoney}eb para extras; armas e implantes já vêm no pacote.`,
  },
  edgerunner: {
    forWho: 'Recomendado para iniciantes: o papel dá a base e você personaliza as perícias.',
    freedom:
      'Liberdade: média. Cada STAT sai do modelo do papel; você distribui os pontos das perícias.',
    money: `Dinheiro: ${CP_CREATION.packageMoney}eb para extras; armas e implantes já vêm no pacote.`,
  },
  completo: {
    forWho: 'Para quem já conhece o jogo e quer montar tudo do zero.',
    freedom:
      'Liberdade: total. Você reparte pontos de STAT e de perícia e compra cada item (pontos não são dinheiro).',
    money: `Dinheiro: ${CP_CREATION.completeMoney.toLocaleString('pt-BR')}eb para tudo, mais ${CP_CREATION.fashionMoney}eb só para roupas e Fashionware.`,
  },
};
export const CP_RESET_NOTICE =
  'Trocar o método ou o papel apaga os STATs, as perícias (menos a origem e o idioma), a habilidade e as compras. Nome, identidade e o Lifepath geral ficam.';
export const CP_TEMPLATE_HELP =
  'Cada papel traz um modelo com 10 linhas de STATs já equilibradas. Você escolhe uma linha (ou rola 1d10, que sorteia uma delas) e copia os valores.';

// --- Papéis ----------------------------------------------------------------------------------------

export interface CpRoleHelp {
  /** Tradução ou explicação do nome em inglês. */
  term: string;
  summary: string;
  ability: string;
  /** O que anotar da habilidade, em campos guiados (vazio quando a ficha já cobre). */
  notes: readonly { key: string; label: string; placeholder: string }[];
}
export const cpRoleHelp: Record<CpRole, CpRoleHelp> = {
  rockerboy: {
    term: 'Rockerboy: artista rebelde',
    summary: 'Músico, poeta ou orador que move multidões e incomoda os poderosos com a sua arte.',
    ability:
      'Impacto Carismático: seus fãs fazem favores para você. Quanto maior o posto, maior o público e maior o favor que dá para pedir.',
    notes: [
      {
        key: 'art',
        label: 'Sua arte',
        placeholder: 'Ex.: banda de punk eletrônico, poesia de rua',
      },
      { key: 'fans', label: 'Quem são seus fãs', placeholder: 'Ex.: jovens do bairro de Watson' },
    ],
  },
  solo: {
    term: 'Solo: combatente profissional',
    summary: 'Guarda-costas, mercenário ou assassino: o mais perigoso da equipe numa briga.',
    ability:
      'Consciência de Combate: um sexto sentido de combate. Você reparte os pontos do posto entre bônus de luta (abaixo) e pode trocar a divisão em jogo, com uma Ação fora de combate.',
    notes: [],
  },
  netrunner: {
    term: 'Netrunner: hacker',
    summary:
      'Invade a rede de prédios e máquinas com um cyberdeck para abrir portas, roubar dados e derrubar defesas.',
    ability:
      'Interface: o posto soma nas ações dentro da rede e define quantas ações você faz por turno lá dentro (3 no posto 4). Precisa de cyberdeck e de Link Neural com plugues de interface.',
    notes: [],
  },
  tech: {
    term: 'Tech: inventor e mecânico',
    summary: 'Conserta, melhora e fabrica armas, implantes e máquinas.',
    ability:
      'Artífice: você tem o dobro do posto em pontos (8 no posto 4) para repartir entre 4 especialidades, até o posto em cada uma.',
    notes: [],
  },
  medtech: {
    term: 'Medtech: médico de rua',
    summary: 'Trata ferimentos graves, opera, instala implantes e prepara drogas.',
    ability:
      'Medicina: você tem pontos iguais ao posto (4) para repartir entre Cirurgia, Fármacos e Criosistemas.',
    notes: [],
  },
  media: {
    term: 'Media: jornalista ou influenciador',
    summary: 'Descobre o que escondem e espalha para todo mundo ver.',
    ability:
      'Credibilidade: quanto maior o posto, mais gente acredita no que você publica e mais longe a história chega; também ajuda a farejar boatos.',
    notes: [
      {
        key: 'outlet',
        label: 'Onde você publica',
        placeholder: 'Ex.: canal de vídeo independente',
      },
      { key: 'sources', label: 'Suas fontes', placeholder: 'Ex.: uma secretária da prefeitura' },
    ],
  },
  lawman: {
    term: 'Lawman: agente da lei',
    summary: 'Policial, segurança ou xerife, com um departamento por trás.',
    ability:
      'Reforços: você pode chamar colegas armados para ajudar. O posto define quem vem e com que equipamento.',
    notes: [
      {
        key: 'department',
        label: 'Departamento',
        placeholder: 'Ex.: polícia do distrito, segurança privada',
      },
      { key: 'partner', label: 'Parceiro ou chefe', placeholder: 'Ex.: Sargento Ruiz' },
    ],
  },
  exec: {
    term: 'Exec: o corporativo',
    summary: 'Manda numa equipe e tem os recursos da empresa — e os inimigos dela.',
    ability:
      'Trabalho em Equipe: a empresa te dá subordinados e benefícios (moradia, plano de saúde). O posto define o tamanho e a qualidade da equipe.',
    notes: [
      { key: 'company', label: 'Empresa e cargo', placeholder: 'Ex.: gerente júnior de logística' },
      { key: 'team', label: 'Sua equipe', placeholder: 'Ex.: Kenji (segurança), Ana (hacker)' },
    ],
  },
  fixer: {
    term: 'Fixer: intermediário',
    summary: 'Arranja trabalhos, mercadorias e contatos; sabe quem vende o quê.',
    ability:
      'Operador: você circula em vários meios e consegue coisas difíceis de achar. O posto define até onde vão seus contatos.',
    notes: [
      {
        key: 'contacts',
        label: 'Contatos principais',
        placeholder: 'Ex.: dono de bar, traficante',
      },
      { key: 'turf', label: 'Território', placeholder: 'Ex.: mercado noturno de Kabuki' },
    ],
  },
  nomad: {
    term: 'Nômade: gente da estrada',
    summary: 'Vem de um clã que vive viajando, de veículo em veículo, fora da cidade.',
    ability:
      'Moto: você tem veículos da família e pode melhorá-los. O posto aumenta a quantidade e os upgrades.',
    notes: [
      { key: 'vehicle', label: 'Seu veículo', placeholder: 'Ex.: picape blindada' },
      { key: 'clan', label: 'Clã ou família', placeholder: 'Ex.: clã Aldecaldo' },
    ],
  },
};

/** Junta os campos guiados num texto para `abilities.notes`. */
export function roleNotesText(role: CpRole, values: Readonly<Record<string, string>>): string {
  return cpRoleHelp[role].notes
    .map((field) =>
      values[field.key]?.trim() ? `${field.label}: ${values[field.key]!.trim()}` : '',
    )
    .filter(Boolean)
    .join('\n');
}

// --- Habilidade do Solo (nível = efeito; cada nível tem um custo em pontos) -----------------------

export const cpSoloHelp: Record<CpSoloOption, string> = {
  deflection: 'Cada nível tira 1 do primeiro dano que você sofre na rodada. Nível: 2 pontos.',
  fumble: 'Um nível só: quando tirar 1 no ataque, não sofre a falha crítica. Custa 4 pontos.',
  initiative: 'Cada nível soma 1 na Iniciativa. Nível: 1 ponto.',
  precision: 'Cada nível soma 1 em todos os ataques. Nível: 3 pontos.',
  weakness: 'Cada nível soma 1 no primeiro dano que você causa na rodada. Nível: 1 ponto.',
  threat: 'Cada nível soma 1 em Percepção (notar emboscadas e perigos). Nível: 1 ponto.',
};
/** Pontos que um nível custa em cada opção. */
export const soloLevelCost = (option: CpSoloOption, level: number): number =>
  cpSoloLabels[option].steps[level] ?? Infinity;
/** Nível alcançado com os pontos gravados (degrau mais alto que cabe). */
export const soloLevel = (option: CpSoloOption, spent: number): number =>
  cpSoloLabels[option].steps.findLastIndex((cost) => cost <= spent);
export const soloMaxLevel = (option: CpSoloOption): number => cpSoloLabels[option].steps.length - 1;

/** Pontos de habilidade: total do papel, quanto já foi usado e quanto sobra. */
export function abilityBudget(
  role: CpRole | null,
  abilities: Pick<CyberpunkSheet['abilities'], 'solo' | 'tech' | 'medtech'>,
  rank: number,
): { total: number; spent: number; left: number } | null {
  const sum = (values: Record<string, number>) =>
    Object.values(values).reduce((total, value) => total + value, 0);
  const total = role === 'solo' ? rank : role === 'tech' ? rank * 2 : role === 'medtech' ? rank : 0;
  if (!total) return null;
  const spent =
    role === 'solo'
      ? CP_SOLO_OPTIONS.reduce(
          (all, option) => all + soloLevelCost(option, soloLevel(option, abilities.solo[option])),
          0,
        )
      : sum(role === 'tech' ? abilities.tech : abilities.medtech);
  return { total, spent, left: total - spent };
}

export const cpSpecialtyHelp: Record<string, string> = {
  field: 'Conserto rápido em campo: arruma arma ou implante na hora, por pouco tempo.',
  upgrade: 'Melhorar um item que já existe (mais dano, mais SP, mais slots).',
  fabrication: 'Fabricar do zero um item que você conhece, mais barato.',
  invention: 'Inventar algo que ainda não existe, com o mestre.',
  surgery: 'Tratar lesões críticas graves e instalar cyberware.',
  pharmaceuticals: 'Preparar drogas de combate e remédios (até 5 pontos).',
  cryosystems: 'Usar câmaras e bolsas de crio para segurar quem está morrendo (até 5 pontos).',
};

// --- STATs -----------------------------------------------------------------------------------------

export const CP_STAT_SCALE =
  '2–3: fraco · 4–5: comum · 6–7: bom · 8: excelente (o máximo na criação).';

/** Sugestão nossa de distribuição dos 62 pontos por papel, na ordem de `CP_STATS`. */
const SUGGESTED: Record<CpRole, readonly number[]> = {
  rockerboy: [6, 6, 6, 5, 8, 6, 6, 6, 5, 8],
  solo: [5, 8, 7, 5, 6, 7, 5, 6, 8, 5],
  netrunner: [8, 7, 6, 7, 5, 5, 6, 6, 5, 7],
  tech: [7, 6, 6, 8, 5, 6, 6, 5, 6, 7],
  medtech: [7, 6, 6, 8, 6, 6, 5, 5, 5, 8],
  media: [8, 6, 6, 5, 7, 6, 6, 6, 5, 7],
  lawman: [6, 7, 7, 5, 7, 6, 5, 6, 7, 6],
  exec: [8, 6, 6, 5, 8, 6, 6, 5, 5, 7],
  fixer: [7, 6, 7, 5, 8, 6, 7, 5, 5, 6],
  nomad: [6, 7, 7, 7, 6, 6, 5, 6, 7, 5],
};
export function suggestedStats(role: CpRole): Record<CpStat, number> {
  return Object.fromEntries(CP_STATS.map((key, index) => [key, SUGGESTED[role][index]!])) as Record<
    CpStat,
    number
  >;
}

/** Valores que os STATs geram, com a conta escrita (criação e ficha). */
export function statOutcomes(
  stats: Record<CpStat, number>,
): { label: string; value: string; formula: string }[] {
  const hp = 10 + 5 * Math.ceil((stats.body + stats.will) / 2);
  return [
    {
      label: 'Pontos de Vida',
      value: String(hp),
      formula: `10 + 5 × metade de (CORPO ${stats.body} + VONTADE ${stats.will}), arredondada para cima`,
    },
    {
      label: 'Gravemente ferido',
      value: `abaixo de ${seriousThreshold(hp)} PV`,
      formula: 'metade dos PV, arredondada para cima',
    },
    {
      label: 'Teste de Morte',
      value: String(stats.body),
      formula: 'igual ao CORPO: no d10, precisa tirar menos que isso',
    },
    {
      label: 'Movimento',
      value: `${stats.move * 2} m por turno`,
      formula: `MOVIMENTO ${stats.move} × 2 metros`,
    },
    { label: 'Sorte', value: `${stats.luck} pontos`, formula: 'igual ao STAT Sorte, por sessão' },
  ];
}

// --- Perícias --------------------------------------------------------------------------------------

export const CP_SKILL_HELP_INTRO =
  'Perícia é o treino: o teste soma STAT + nível da perícia + 1d10. Nível 2 = noções; 4 = bom; 6 = muito bom (o máximo na criação).';
export const CP_SKILL_POINTS_HELP = `Você tem ${CP_CREATION.skillPoints} pontos: cada nível custa 1 ponto, e o dobro nas perícias marcadas (×2), que são mais difíceis. As perícias básicas (com cadeado) todo mundo tem, no mínimo nível 2; para gastar o resto, aumente-as ou adicione perícias novas.`;
export const CP_LANGUAGE_HELP = `Você fala bem o idioma da sua origem: ele entra com ${CP_CREATION.culturalLanguageLevel} níveis de graça (fora dos pontos). "Linguagem de Rua" é a gíria misturada que todo mundo usa nas ruas de Night City; vem como básica.`;
export const CP_HOME_HELP =
  '"Sua Casa" é o Especialista Local do bairro onde você mora: conhecer atalhos, gente e perigos de lá.';
export const CP_ORIGIN_SUGGESTIONS = [
  'Norte-americana',
  'Sul-americana',
  'Centro-americana',
  'Europa Ocidental',
  'Europa Oriental',
  'Oriente Médio',
  'África',
  'Sul da Ásia',
  'Sudeste Asiático',
  'Leste Asiático',
  'Oceania',
] as const;
export const CP_LANGUAGE_SUGGESTIONS = [
  'Inglês',
  'Espanhol',
  'Português',
  'Francês',
  'Alemão',
  'Russo',
  'Árabe',
  'Hindi',
  'Mandarim',
  'Cantonês',
  'Japonês',
  'Coreano',
  'Vietnamita',
] as const;

export const cpSkillHelp: Record<string, string> = {
  concentration: 'Manter o foco sob pressão, dor ou distração.',
  conceal: 'Esconder um objeto no corpo ou achar o que outro escondeu.',
  'lip-reading': 'Entender o que dizem só olhando a boca.',
  perception: 'Notar detalhes, perigos e emboscadas com os sentidos.',
  tracking: 'Seguir rastros e pistas de alguém.',
  athletics: 'Correr, saltar, escalar, nadar e arremessar.',
  contortionist: 'Escapar de amarras e passar por espaços apertados.',
  dance: 'Dançar bem (e chamar atenção na pista).',
  endurance: 'Aguentar cansaço, fome, frio e esforço longo.',
  resist: 'Resistir a tortura, interrogatório químico e drogas.',
  stealth: 'Andar sem ser visto nem ouvido.',
  'drive-land': 'Dirigir carro e moto, inclusive em perseguição.',
  'pilot-air': 'Pilotar AV, helicóptero e outros veículos aéreos.',
  'pilot-sea': 'Pilotar barco e jet ski.',
  riding: 'Montar animais.',
  accounting: 'Contas, balanços e achar dinheiro desviado.',
  'animal-handling': 'Lidar com animais e treiná-los.',
  bureaucracy: 'Papelada, órgãos públicos e saber a quem pedir.',
  business: 'Como empresas funcionam: mercado, contratos, poder.',
  composition: 'Escrever letras, textos e discursos.',
  criminology: 'Conhecer o crime e analisar uma cena ou ficha criminal.',
  cryptography: 'Criar e quebrar códigos e cifras.',
  deduction: 'Juntar pistas e chegar a uma conclusão.',
  education: 'Conhecimento geral: história, ciência básica, cultura.',
  gamble: 'Jogos de azar e de cartas; perceber trapaça.',
  language: 'Falar outro idioma. Cada idioma é uma especialidade.',
  'library-search': 'Pesquisar em bancos de dados e arquivos.',
  'local-expert': 'Conhecer um bairro: ruas, gente, preços e perigos.',
  science: 'Uma ciência específica (química, biologia…). Escolha qual.',
  tactics: 'Planejar combate e ler o terreno.',
  'wilderness-survival': 'Sobreviver fora da cidade: abrigo, água, orientação.',
  brawling: 'Briga de mão vazia: socos, chutes, agarrões.',
  evasion: 'Esquivar de golpes (e de tiros, com REF 8 ou mais).',
  'martial-arts': 'Luta treinada de um estilo, com golpes especiais.',
  'melee-weapon': 'Lutar com faca, bastão, espada.',
  acting: 'Fingir, mentir com o corpo, se passar por outra pessoa.',
  'play-instrument': 'Tocar um instrumento. Escolha qual.',
  archery: 'Atirar com arco e besta.',
  autofire: 'Rajadas e tiro automático com submetralhadora e fuzil.',
  handgun: 'Pistolas e revólveres.',
  'heavy-weapons': 'Lança-granadas, lança-mísseis e armas grandes.',
  'shoulder-arms': 'Fuzis, rifles e espingardas (armas de ombro).',
  bribery: 'Saber quanto e como subornar sem ofender.',
  conversation: 'Bater papo e arrancar informação sem a pessoa perceber.',
  'human-perception': 'Perceber mentira, intenção e humor de alguém.',
  interrogation: 'Arrancar informação de quem não quer falar.',
  persuasion: 'Convencer alguém com argumentos (às claras).',
  'personal-grooming': 'Cuidar da aparência para impressionar.',
  streetwise: 'Saber como a rua funciona: gangues, mercado negro, gírias.',
  trading: 'Negociar preço, comprar e vender.',
  wardrobe: 'Vestir-se para a ocasião e ditar moda.',
  'air-vehicle-tech': 'Consertar e melhorar veículos aéreos.',
  'basic-tech': 'Consertos e eletrônica do dia a dia.',
  cybertech: 'Consertar e ajustar cyberware.',
  demolitions: 'Montar e desarmar explosivos.',
  'electronics-security': 'Alarmes, câmeras, fechaduras eletrônicas.',
  'first-aid': 'Estancar sangue e estabilizar quem está morrendo.',
  forgery: 'Falsificar documentos e identidades.',
  'land-vehicle-tech': 'Consertar e melhorar carros e motos.',
  'paint-draw': 'Pintar, desenhar e esculpir.',
  paramedic: 'Tratar ferimentos graves e lesões críticas.',
  photography: 'Fotografar e filmar bem.',
  'pick-lock': 'Abrir fechaduras mecânicas.',
  'pick-pocket': 'Bater carteira e pegar algo sem ser visto.',
  'sea-vehicle-tech': 'Consertar e melhorar barcos.',
  weaponstech: 'Consertar, melhorar e montar armas.',
};

// --- Equipamento -----------------------------------------------------------------------------------

export const CP_MONEY_HELP = (method: CpMethod): string =>
  method === 'completo'
    ? `Você tem ${CP_CREATION.completeMoney.toLocaleString('pt-BR')}eb (eurodólares) para tudo e mais ${CP_CREATION.fashionMoney}eb só para roupas e Fashionware; o que sobrar dos ${CP_CREATION.fashionMoney} de moda se perde. O resto que sobrar fica com o personagem.`
    : `Armas, armadura e implantes já vêm no pacote do papel. Você ainda tem ${CP_CREATION.packageMoney}eb (eurodólares) para extras; o que sobrar fica com o personagem.`;
export const CP_DAMAGE_HELP =
  'Dano "2d6" = role dois dados de 6 faces e some. A arma vem descarregada: compre munição do calibre dela (vem em lotes de 10).';
export const CP_ESSENTIALS = [
  'Armadura de corpo e de cabeça (são duas peças)',
  'Munição do calibre da sua arma',
  'Agente (o celular do futuro)',
  'Lanterna ou Kit de Técnico, conforme o papel',
] as const;
export const CP_CHROME_WARNING =
  'Cada implante pesa na sua mente: quanto mais metal no corpo, mais distante você fica das pessoas. Cromo demais leva à cyberpsicose — e você não sabe exatamente onde fica o seu limite.';

export const cpGearTypeHelp: Partial<Record<CpGearType, string>> = {
  weapon: 'A perícia de cada arma aparece no item (Armas de uma Mão, Armas de Ombro…).',
  armor:
    'SP é a proteção. Corpo e cabeça são peças separadas. Armadura pesada tira REF, DEX e MOVE.',
  ammo: 'Balas por calibre, em lotes de 10. Antiblindagem e outras especiais custam mais.',
  attachment: 'Miras, silenciadores e pentes maiores para pôr na arma.',
  fashion: 'Roupas: só estilo. Pagas com a verba de moda quando houver.',
  hardware: 'Peças para o cyberdeck do netrunner.',
};
export const cpCyberwareGroupHelp: Record<CpCyberwareGroup, string> = {
  fashionware:
    'Fashionware: implantes de estilo (pele que muda de cor, cabelo que brilha). Mexem pouco com a mente.',
  neuralware: 'Neuralware: no cérebro. O Link Neural é a base para chips e reflexos turbinados.',
  cyberoptics: 'Cyberóptica: olhos de máquina, com zoom, visão no escuro e outras opções.',
  cyberaudio: 'Cyberáudio: ouvidos de máquina, rádio interno, detector de mentira na voz.',
  internal: 'Interno: dentro do corpo — filtros, órgãos extras, guelras.',
  external: 'Externo: sob a pele — blindagem subdérmica, compartimentos escondidos.',
  cyberlimbs: 'Cybermembros: braços e pernas de máquina, com armas e ferramentas embutidas.',
  borgware: 'Borgware: mudanças radicais (corpo quase todo de máquina). Pesam muito na mente.',
};
export const CP_CHROME_TERMS =
  'Na rua, "cromo" é qualquer implante; "cromado" é quem tem muito; "borg" é quem já é mais máquina que gente.';

/** Explicação curta de termos que aparecem nos itens do catálogo. */
export const CP_ITEM_TERMS = [
  'SMG: submetralhadora.',
  'CH / "x balas": quantas balas cabem no pente.',
  '"slots de opções": quantos acessórios ou opções cabem no item.',
  'Exótica: arma de tecnologia estranha, com regra própria no texto.',
] as const;

// --- Humanidade: sinais narrativos (o jogador sente, não mede) -----------------------------------

/**
 * Faixas internas pela fração da Humanidade original que restou (EMP × 10). Documentadas em
 * docs/CYBERPUNK_RED.md para o mestre; na ficha do jogador só aparece a frase.
 */
export function humanitySign(sheet: CyberpunkSheet): {
  tone: 'calm' | 'uneasy' | 'danger';
  text: string;
} {
  const start = Math.max(1, sheet.stats.emp * 10);
  const ratio = sheet.humanity.current / start;
  if (sheet.humanity.current < 0)
    return {
      tone: 'danger',
      text: 'Cyberpsicose. Você não está mais no controle: o mestre conduz o personagem até a recuperação.',
    };
  if (ratio >= 0.9) return { tone: 'calm', text: 'Você se sente você mesmo.' };
  if (ratio >= 0.75)
    return { tone: 'calm', text: 'Às vezes o metal parece frio demais contra a pele.' };
  if (ratio >= 0.55)
    return {
      tone: 'uneasy',
      text: 'Rostos conhecidos parecem um pouco distantes. Você esquece de sorrir.',
    };
  if (ratio >= 0.35)
    return {
      tone: 'uneasy',
      text: 'Um tremor que não passa. O zumbido das máquinas soa mais natural que vozes.',
    };
  if (ratio >= 0.15)
    return {
      tone: 'danger',
      text: 'Você mal reconhece o próprio reflexo. As pessoas parecem peças de um jogo.',
    };
  return { tone: 'danger', text: 'Algo dentro de você está por um fio.' };
}

/** Faixas usadas em `humanitySign`, para a documentação e os testes. */
export const CP_HUMANITY_BANDS = [0.9, 0.75, 0.55, 0.35, 0.15] as const;

/** Linha para o mestre: números e a conta do máximo. */
export function humanityGmLine(sheet: CyberpunkSheet): string {
  const chrome = sheet.cyberware.filter((piece) => piece.humanityLost > 0).length;
  return `Humanidade ${sheet.humanity.current} de ${humanityMax(sheet)} (EMP ${sheet.stats.emp} × 10 = ${sheet.stats.emp * 10}, −2 por implante com perda: ${chrome}${sheet.humanity.permanentLoss ? `, −${sheet.humanity.permanentLoss} permanente` : ''}).`;
}

export const CP_IMPROVEMENT_HELP =
  'Pontos de Melhoria (PM) vêm do mestre ao fim das sessões. Subir uma perícia custa 20 × o novo nível (o dobro nas ×2); subir o posto do papel custa 60 × o novo posto.';

export const rankLabel = (sheet: CyberpunkSheet, role: CpRole): string =>
  `posto ${roleRank(sheet, role)}`;

// --- Lifepath (caminho de vida) --------------------------------------------------------------------

export const CP_LIFEPATH_INTRO =
  'Lifepath é o caminho de vida: a história do personagem em perguntas (família, amigos, inimigos, metas). É só para interpretar e dar ganchos ao mestre; não muda nenhum número. Escolha, role ou invente na História.';
export const CP_LIFEPATH_ROLL_WARNING =
  '"Rolar o que falta" sorteia cada pergunta vazia. Sorteio pode sair incoerente (origem de um lugar e idioma de outro, metas que brigam): role de novo só a pergunta que não combinou, ou escolha à mão.';

const LIFEPATH_GROUPS: readonly { title: string; hint: string; pages: readonly number[] }[] = [
  {
    title: 'Origem e jeito',
    hint: 'De onde você vem e como você é com os outros.',
    pages: [46, 47],
  },
  {
    title: 'Aparência',
    hint: 'Roupa, cabelo e o detalhe que não falta. Vai para a Aparência na revisão.',
    pages: [48],
  },
  {
    title: 'O que importa para você',
    hint: 'O que você valoriza, o que pensa das pessoas, a pessoa e o objeto mais importantes.',
    pages: [49],
  },
  {
    title: 'Família e infância',
    hint: 'Como a sua família vivia, o que deu errado e onde você cresceu.',
    pages: [50, 51],
  },
  {
    title: 'Amigos, inimigos e amores',
    hint: 'Gente do seu passado que o mestre pode trazer de volta.',
    pages: [52, 53],
  },
  { title: 'Metas', hint: 'O que você quer da vida.', pages: [54] },
];

/** Nome curto de cada pergunta dentro do grupo (o livro repete o título da seção). */
export function lifepathLabel(table: { key: string; name: string }): string {
  if (/posse-mais-valiosa/.test(table.key)) return 'O objeto mais valioso';
  if (/sem-adorno/.test(table.key)) return 'O detalhe que nunca falta';
  if (/pessoa-mais-importantes/.test(table.key)) return 'A pessoa mais importante';
  if (/background-familiar/.test(table.key)) return 'Como a sua família vivia';
  const name = table.name.includes(':') ? table.name.split(':').pop()!.trim() : table.name;
  return name.replace(/\s+\?/g, '?');
}

/** Agrupa as tabelas do lifepath geral pelo assunto e junta as do papel no fim. */
export function lifepathGroups<T extends { key: string; name: string; data: { scope: string } }>(
  tables: readonly T[],
  roleName: string,
): { title: string; hint: string; tables: T[] }[] {
  const page = (key: string) => Number(/-(\d+)-/.exec(key)?.[1] ?? 0);
  const groups = LIFEPATH_GROUPS.map((group) => ({
    title: group.title,
    hint: group.hint,
    tables: tables.filter(
      (table) => table.data.scope === 'geral' && group.pages.includes(page(table.key)),
    ),
  }));
  const placed = new Set(groups.flatMap((group) => group.tables.map((table) => table.key)));
  const rest = tables.filter((table) => table.data.scope === 'geral' && !placed.has(table.key));
  if (rest.length) groups.push({ title: 'Mais perguntas', hint: '', tables: rest });
  const role = tables.filter((table) => table.data.scope !== 'geral');
  if (role.length)
    groups.push({
      title: `Do seu papel (${roleName})`,
      hint: 'Perguntas só deste papel: tipo de trabalho, parceiros, quem está atrás de você.',
      tables: role,
    });
  return groups.filter((group) => group.tables.length);
}

/** Região e idiomas da tabela de origens (texto "Região · idioma, idioma…"). */
export function splitCulture(text: string): { region: string; languages: string[] } {
  const [region, list] = text.split(' · ');
  return {
    region: (region ?? '').trim(),
    languages: (list ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  };
}
export const isCultureTable = (key: string) => /origens-culturais/.test(key);

/** Explicação do grupo da loja (`weapon`, `cyber-neuralware`, `program`…). */
export function catalogGroupHelp(group: string): string {
  if (group.startsWith('cyber-'))
    return cpCyberwareGroupHelp[group.slice(6) as CpCyberwareGroup] ?? '';
  if (group === 'program')
    return 'Programas: o software que o netrunner roda no cyberdeck (ataque, defesa, invasão). Ocupam slots do deck.';
  return cpGearTypeHelp[group as CpGearType] ?? '';
}

// --- Ficha: contas mostradas por extenso ------------------------------------------------------------

const sign = (value: number) => (value < 0 ? `− ${-value}` : `+ ${value}`);

/** "Reflexos 7 + Armas de uma Mão 6 + 1 (Ataque de precisão) − 8 (mirado)". */
export function attackBreakdown(
  sheet: CyberpunkSheet,
  weapon: Pick<CpWeapon, 'skill' | 'quality'>,
  input: { autofire?: boolean; aimed?: boolean; modifier?: number; penalty?: number } = {},
): string {
  const skill = skillValue(sheet, input.autofire ? 'autofire' : weapon.skill);
  const stat = computeCyberpunkDerived(sheet).stats[skill.stat];
  const parts = [`${cpStatLabels[skill.stat].name} ${stat}`, `${skill.label} ${skill.level}`];
  for (const bonus of skill.bonuses) parts.push(`${bonus.value} (${bonus.source})`);
  if (weapon.quality === 'excelente') parts.push('1 (arma excelente)');
  const precision = soloEffect(sheet, 'precision');
  if (precision) parts.push(`${precision} (Ataque de precisão)`);
  let text = parts.join(' + ');
  if (input.aimed) text += ' − 8 (tiro mirado)';
  if (input.modifier) text += ` ${sign(input.modifier)} (modificador e Sorte)`;
  if (input.penalty) text += ` − ${input.penalty} (ferimentos)`;
  return text;
}

/** Iniciativa por extenso: REF + habilidade do Solo + speedware. */
export function initiativeBreakdown(sheet: CyberpunkSheet): string {
  const derived = computeCyberpunkDerived(sheet);
  const reaction = soloEffect(sheet, 'initiative');
  const rest = derived.initiative - derived.stats.ref - reaction;
  return [
    `Reflexos ${derived.stats.ref}`,
    reaction ? `${reaction} (Reação de iniciativa)` : '',
    rest ? `${rest} (implantes)` : '',
  ]
    .filter(Boolean)
    .join(' + ');
}

// --- Mapa do corpo (aba de cibernéticas) -------------------------------------------------------------

export const CP_BODY_REGIONS = [
  {
    id: 'neural',
    label: 'Cérebro e nervos',
    hint: 'Neuralware: chips, Link Neural, reflexos turbinados.',
  },
  { id: 'eyes', label: 'Olhos', hint: 'Cyberóptica: olhos de máquina e suas opções.' },
  { id: 'ears', label: 'Ouvidos', hint: 'Cyberáudio: audição ampliada, rádio, analisadores.' },
  { id: 'internal', label: 'Por dentro', hint: 'Implantes internos: órgãos, filtros, glândulas.' },
  { id: 'skin', label: 'Pele', hint: 'Implantes externos: blindagem sob a pele, compartimentos.' },
  { id: 'arms', label: 'Braços', hint: 'Cyberbraços e o que vai neles: armas, ferramentas.' },
  { id: 'legs', label: 'Pernas', hint: 'Cyberpernas e o que vai nelas.' },
  { id: 'fashion', label: 'Moda', hint: 'Fashionware: implantes de estilo.' },
  { id: 'borg', label: 'Corpo inteiro', hint: 'Borgware: mudanças radicais no corpo.' },
] as const;
export type CpBodyRegion = (typeof CP_BODY_REGIONS)[number]['id'];

/** Região do corpo onde a peça fica (opções seguem a base em que estão instaladas). */
export function chromeRegion(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CyberpunkSheet['cyberware'][number],
): CpBodyRegion {
  const host = sheet.cyberware.find((item) => item.id === piece.host);
  const base = host && host.id !== piece.id ? host : null;
  if (base && base.group === 'cyberlimbs') return /perna/.test(base.key) ? 'legs' : 'arms';
  switch (piece.group) {
    case 'neuralware':
      return 'neural';
    case 'cyberoptics':
      return 'eyes';
    case 'cyberaudio':
      return 'ears';
    case 'internal':
      return 'internal';
    case 'external':
      return 'skin';
    case 'cyberlimbs':
      return /perna|pe-/.test(piece.key) ? 'legs' : 'arms';
    case 'borgware':
      return 'borg';
    default:
      return 'fashion';
  }
}

/** Estado da peça em uma linha, sem Humanidade (ela só aparece na vista do mestre). */
export function chromeState(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CyberpunkSheet['cyberware'][number],
): string {
  const host = sheet.cyberware.find((item) => item.id === piece.host);
  const used = sheet.cyberware
    .filter((item) => item.host === piece.id)
    .reduce((total, item) => total + item.uses, 0);
  return [
    host ? `instalado em ${host.name}` : '',
    piece.gives ? `${used} de ${piece.gives} espaços para opções usados` : '',
    piece.maxSp ? `proteção ${piece.sp} de ${piece.maxSp}` : '',
    piece.key === 'sandevistan' ? (piece.active ? 'ligado' : 'desligado') : '',
    piece.weapon ? `arma embutida, dano ${piece.weapon.damage}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export const CP_THERAPY_HELP =
  'Terapia com um especialista para recuperar parte do que o cromo levou. Leva uma semana inteira; a padrão custa 500eb e a extrema 1.000eb e ajuda mais. Ninguém volta a ser quem era sem tirar implantes.';
