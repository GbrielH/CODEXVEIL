/**
 * Textos de ajuda do Cyberpunk RED para quem nunca jogou: escritos pelo Codexveil, em português
 * simples, resumindo a regra com palavras nossas. O texto do livro continua só no pacote importado.
 * O site e o app leem daqui, para dizerem a mesma coisa.
 */
import {
  CP_CREATION,
  type CP_NET_ACTIONS,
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
  netActions,
  pieceSide,
  roleRank,
  roleUpgradeCost,
  seriousThreshold,
  skillValue,
  slotsOf,
  slotUseLabel,
  slotsUsed,
  soloEffect,
  type CpPart,
} from './rules';
import { fixCpItemText } from './books/pack';
import { chromeImagePath } from './chrome-looks';
import { isMedical } from './effects';
import type { CpWeapon, CyberpunkSheet } from './sheet';

// --- Glossário -------------------------------------------------------------------------------------

/** Cyberpunk RED não tem nível de personagem: dito na criação e na ficha. */
export const CP_NO_LEVEL =
  'Cyberpunk RED não tem nível de personagem: você evolui subindo o posto do papel e as perícias com PM (Pontos de Melhoria).';

export const CP_GLOSSARY = {
  edgerunner:
    'Edgerunner: quem vive "no limite" — mercenário de rua que aceita trabalhos perigosos por dinheiro. É o que os personagens são.',
  nightCity:
    'Night City: a cidade do jogo, uma metrópole americana do futuro, violenta, cheia de corporações e gangues.',
  stat: 'STATs: os 10 atributos do personagem (como Inteligência e Reflexos), de 2 (fraco) a 8 (excelente) na criação.',
  papel:
    'Papel: a profissão do personagem na equipe (o hacker, o médico, o combatente…). Cada papel tem uma habilidade só dele.',
  posto:
    'Posto: a força da habilidade do papel. Todo personagem começa no posto 4 e sobe gastando Pontos de Melhoria (PM).',
  dice: 'Dados: "1d10" é um dado de 10 faces; "2d6" são dois dados de 6 faces somados. Todo teste rola 1d10.',
  test: 'Teste: STAT + perícia + 1d10. Se o total passar da Dificuldade (DV), deu certo; empate falha.',
  cyberware:
    'Cyberware (ou "cromo"): implantes de máquina no corpo — olhos, braços, chips no cérebro. Dão poderes, mas custam Humanidade.',
  eurodollar: 'eb: eurodólares, a moeda do jogo.',
  ip: 'PM (Pontos de Melhoria, também chamados de IP): o mestre dá ao fim das sessões; servem para subir as perícias e o posto do papel. Não existe nível de personagem.',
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
      {
        key: 'backup',
        label: 'Quem vem como reforço',
        placeholder: 'Ex.: quatro patrulheiros do distrito',
      },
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

const everyRoleNote = Object.values(cpRoleHelp).flatMap((role) => role.notes);
const noteLabel = (line: string) =>
  everyRoleNote.find((field) => line.trimStart().startsWith(`${field.label}:`))?.label ?? '';
const noteLines = (notes: string) => notes.split('\n').filter((line) => line.trim());

export interface CpRoleNoteField {
  key: string;
  label: string;
  placeholder: string;
  value: string;
}
/** Anotações da habilidade, só os campos deste papel. O texto dos outros papéis fica guardado. */
export function roleNoteFields(role: CpRole, notes: string): CpRoleNoteField[] {
  const lines = noteLines(notes);
  return cpRoleHelp[role].notes.map((field) => ({
    ...field,
    value: lines
      .filter((line) => noteLabel(line) === field.label)
      .map((line) =>
        line
          .trimStart()
          .slice(field.label.length + 1)
          .trim(),
      )
      .join('; '),
  }));
}
const archivedRoleKeys = new Set(['team', 'backup', 'contacts', 'vehicle']);

/** Mantém os campos específicos do papel que ainda pertencem à aba Personagem. */
export const characterRoleFields = (role: CpRole, notes: string): CpRoleNoteField[] =>
  roleNoteFields(role, notes).filter((field) => !archivedRoleKeys.has(field.key));

/** Preserva os textos antigos sem misturá-los com a história editável. */
export function archivedRoleNotes(notes: string): string {
  const labels = new Set(
    everyRoleNote.filter((field) => archivedRoleKeys.has(field.key)).map((field) => field.label),
  );
  return noteLines(notes)
    .filter((line) => labels.has(noteLabel(line)))
    .join('\n');
}

/** Grava um campo do papel sem tocar nas outras linhas. */
export function setRoleNote(notes: string, label: string, value: string): string {
  const text = value.replace(/\s+/g, ' ').trim();
  const lines = noteLines(notes);
  const index = lines.findIndex((line) => noteLabel(line) === label);
  const rest = lines.filter((line) => noteLabel(line) !== label);
  if (text)
    rest.splice(index < 0 ? rest.length : Math.min(index, rest.length), 0, `${label}: ${text}`);
  return rest.join('\n');
}
/** Texto livre escrito antes dos campos por papel: continua à vista. */
export const looseRoleNotes = (notes: string): string =>
  noteLines(notes)
    .filter((line) => !noteLabel(line))
    .join('\n');
export const setLooseRoleNotes = (notes: string, text: string): string =>
  [...noteLines(notes).filter((line) => noteLabel(line)), text.trim()].filter(Boolean).join('\n');

/** Quanto custa o próximo posto do papel, para mostrar ao lado da habilidade. */
export function nextRankText(sheet: CyberpunkSheet, role: CpRole): string {
  const rank = roleRank(sheet, role);
  if (rank >= 10) return 'Posto 10: é o máximo.';
  const cost = roleUpgradeCost(rank + 1);
  const price = `Próximo posto: ${rank + 1}, por ${cost.toLocaleString('pt-BR')} Pontos de Melhoria.`;
  return sheet.improvementPoints === undefined
    ? price
    : `${price} Você tem ${sheet.improvementPoints.toLocaleString('pt-BR')}.`;
}

// --- Netrunning: textos curtos da aba Net ----------------------------------------------------------

type CpNetAction = (typeof CP_NET_ACTIONS)[number];
/** O que cada habilidade de Interface faz, contra o que rola e quanto gasta. */
export const cpNetActionHelp: Record<CpNetAction, { term: string; text: string; cost: string }> = {
  Backdoor: {
    term: 'arrombar',
    text: 'Passa por uma senha ou bloqueio que fecha o caminho.',
    cost: '1 Ação NET, contra a DV da senha.',
  },
  Cloak: {
    term: 'camuflar',
    text: 'Esconde seus rastros e seus vírus antes de sair.',
    cost: '1 Ação NET. Anote o resultado: quem investigar precisa superá-lo.',
  },
  Control: {
    term: 'controlar',
    text: 'Toma câmera, porta, torreta ou drone ligado ao sistema.',
    cost: '1 Ação NET, contra a DV do nó. Cada uso depois gasta mais 1.',
  },
  'Eye-Dee': {
    term: 'identificar',
    text: 'Diz o que é um arquivo encontrado e quanto ele vale.',
    cost: '1 Ação NET, contra a DV do arquivo, se houver.',
  },
  Pathfinder: {
    term: 'mapear',
    text: 'Mostra os próximos andares, até a primeira senha acima do seu resultado.',
    cost: '1 Ação NET. Quanto maior o resultado, mais andares.',
  },
  Scanner: {
    term: 'procurar',
    text: 'Acha os pontos de acesso por perto, no mundo real.',
    cost: '1 Ação comum, não Ação NET. O mestre diz o alcance.',
  },
  Slide: {
    term: 'escapar',
    text: 'Foge de um Black ICE, o programa que caça invasores, para um andar vizinho.',
    cost: '1 Ação NET, contra a Percepção dele + 1d10. Uma vez por turno.',
  },
  Virus: {
    term: 'deixar um vírus',
    text: 'No último andar, deixa até 2 mudanças que continuam depois que você sai.',
    cost: 'O mestre define a DV e quantas Ações NET.',
  },
  Zap: {
    term: 'choque',
    text: 'Ataque sem programa: 1d6 no REZ de um programa ou direto na cabeça do rival.',
    cost: '1 Ação NET, contra a DEF do programa ou a Interface do rival + 1d10.',
  },
};

/** Como ler um programa. */
export const CP_PROGRAM_TERMS = [
  'REZ: a vida do programa. "REZ atual" é quanto resta; em 0, ele desliga e para de funcionar.',
  'ATK: quanto o programa soma no seu ataque.',
  'DEF: quanto o programa soma na defesa quando ele é o alvo.',
  'Ativar: liga o programa e gasta 1 Ação NET. Desativar também gasta 1.',
  'Cada cópia só pode ser ativada uma vez por rodada.',
] as const;

/** O que cada programa faz, com palavras próprias (chave do livro → texto). */
export const cpProgramHelp: Readonly<Record<string, string>> = {
  eraser: 'Ligado, soma 2 em Cloak (esconder rastros). Já entra na conta acima.',
  'see-ya': 'Ligado, soma 2 em Pathfinder (ver o mapa). Já entra na conta acima.',
  worm: 'Ligado, soma 2 em Backdoor (passar por senhas). Já entra na conta acima.',
  'speedy-gonzalvez':
    'Ligado, soma 2 na sua Velocidade ao topar com um Black ICE. Some você mesmo nessa rolagem.',
  armor:
    'Ligado, tira 4 de todo dano no cérebro. Uma cópia por vez, e cada uma vale uma só vez por invasão.',
  flak: 'Ligado, zera o ATK dos programas de ataque rivais (menos Black ICE). Uma cópia por vez, uma vez por invasão.',
  shield:
    'Ligado, barra o primeiro dano no cérebro causado por um programa (menos Black ICE) e desliga. Uma cópia por vez, uma vez por invasão.',
  sword: 'Fere programas: 3d6 de REZ em Black ICE, 2d6 nos outros.',
  banhammer: 'Fere programas: 2d6 de REZ em Black ICE, 3d6 nos outros.',
  deckkrash: 'Expulsa o netrunner rival do sistema, que sai sofrendo os Black ICE que encontrou.',
  hellbolt:
    '2d6 direto no cérebro do rival e põe fogo no deck dele: 2 de dano no fim de cada turno até ele se apagar.',
  nervescrub: 'Tira 1d6 de INT, REF e DEX do netrunner rival por uma hora.',
  'poison-flatline': 'Destrói um programa sorteado do deck do rival (menos Black ICE).',
  superglue:
    'Prende o rival por 1d6 rodadas: ele não avança nem sai em segurança. Cada cópia vale uma vez por invasão.',
  vrizzbolt: '1d6 direto no cérebro do rival e tira 1 Ação NET do próximo turno dele (mínimo 2).',
};

export type CpProgramKind = 'reforco' | 'defesa' | 'ataque' | 'ice' | 'outro';
type SheetProgram = CyberpunkSheet['netrunning']['programs'][number];
/** Tipo, efeito e o que acontece ao ativar um programa da ficha. */
export function programInfo(program: Pick<SheetProgram, 'key' | 'class' | 'text'>): {
  kind: CpProgramKind;
  label: string;
  text: string;
  activate: string;
} {
  const kind: CpProgramKind = /black ice/i.test(program.class)
    ? 'ice'
    : /ataque|attack/i.test(program.class)
      ? 'ataque'
      : /defen/i.test(program.class)
        ? 'defesa'
        : /booster/i.test(program.class)
          ? 'reforco'
          : 'outro';
  // A tradução do livro chama o Sword de "Antipessoal", mas ele fere programas (p. 204 e 369).
  const target = ['sword', 'banhammer'].includes(program.key) ? 'programas' : 'netrunners';
  return {
    kind,
    label: {
      ataque: `Ataque contra ${target}`,
      defesa: 'Defesa',
      reforco: 'Reforço',
      ice: 'Black ICE',
      outro: program.class || 'Programa',
    }[kind],
    text: cpProgramHelp[program.key] ?? program.text,
    activate:
      kind === 'ataque'
        ? 'Ativar e atacar é um passo só: gasta 1 Ação NET, rola Interface + ATK + 1d10 e o programa desliga sozinho. Cada cópia ataca uma vez por rodada.'
        : 'Ativar gasta 1 Ação NET. O efeito vale até você desligar ou o REZ chegar a 0.',
  };
}

/** Programa a 0 de REZ: volta inteiro gastando 2 Ações NET (desativar e ativar). */
export const CP_PROGRAM_DOWN =
  'REZ em 0: parou de funcionar. Reativar gasta 2 Ações NET e devolve o REZ inteiro.';

/** O que sobe com o posto de Interface, quando e quanto custa. */
export function interfaceEvolution(sheet: CyberpunkSheet): {
  rank: number;
  lines: string[];
  /** Faixas de posto e Ações NET, com a faixa atual marcada. */
  steps: { ranks: string; actions: number; current: boolean }[];
  next: string;
} {
  const rank = roleRank(sheet, 'netrunner');
  const steps = [
    [1, 3],
    [4, 6],
    [7, 9],
    [10, 10],
  ].map(([from, to]) => ({
    ranks: from === to ? `${from}` : `${from} a ${to}`,
    actions: netActions(from!),
    current: rank >= from! && rank <= to!,
  }));
  const gain =
    rank < 10 && netActions(rank + 1) > netActions(rank)
      ? ` e passa a ter ${netActions(rank + 1)} Ações NET por turno`
      : '';
  return {
    rank,
    steps,
    lines: [
      'Interface é o posto do Netrunner. Cada posto soma 1 em todas as rolagens desta aba.',
      'Nos postos 4, 7 e 10 você ganha mais uma Ação NET por turno.',
      'Os slots do deck não sobem com o posto: vêm do modelo do cyberdeck.',
    ],
    next:
      rank >= 10
        ? 'Você está no posto 10, o máximo.'
        : `${nextRankText(sheet, 'netrunner')} Com ele, você soma ${rank + 1} nas rolagens${gain}.`,
  };
}

/** Quanto há no inventário. O livro não traz limite de peso nem de quantidade. */
export function inventorySummary(sheet: Pick<CyberpunkSheet, 'inventory'>): string {
  const total = sheet.inventory.reduce((sum, item) => sum + item.quantity, 0);
  const kinds = sheet.inventory.length;
  if (!kinds) return 'Inventário vazio.';
  return `${total.toLocaleString('pt-BR')} ${total === 1 ? 'unidade' : 'unidades'} de ${kinds} ${kinds === 1 ? 'item' : 'itens diferentes'}.`;
}
export const CP_INVENTORY_LIMIT_HELP =
  'Sem limite: o livro não conta peso nem espaço do que você carrega. Slots só existem no cyberdeck e nos implantes.';

// --- Habilidade do Solo (grau = efeito; cada grau tem um custo em pontos) ------------------------

export const cpSoloHelp: Record<CpSoloOption, string> = {
  deflection: 'Cada grau tira 1 do primeiro dano que você sofre na rodada. Grau: 2 pontos.',
  fumble: 'Um grau só: quando tirar 1 no ataque, não sofre a falha crítica. Custa 4 pontos.',
  initiative: 'Cada grau soma 1 na Iniciativa. Grau: 1 ponto.',
  precision: 'Cada grau soma 1 em todos os ataques. Grau: 3 pontos.',
  weakness: 'Cada grau soma 1 no primeiro dano que você causa na rodada. Grau: 1 ponto.',
  threat: 'Cada grau soma 1 em Percepção (notar emboscadas e perigos). Grau: 1 ponto.',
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
/**
 * Origens culturais e os idiomas de cada uma, quando o livro não está à mão. Mesmos nomes da
 * tabela do livro (depois de `fixCpBookText`); com o livro, valem as opções dele.
 */
export const CP_CULTURES: readonly { region: string; languages: readonly string[] }[] = [
  {
    region: 'América do Norte',
    languages: ['Chinês', 'Cree', 'Crioulo', 'Inglês', 'Francês', 'Navajo', 'Espanhol'],
  },
  {
    region: 'América Central/Sul',
    languages: [
      'Crioulo',
      'Inglês',
      'Alemão',
      'Guarani',
      'Maia',
      'Português',
      'Quíchua',
      'Espanhol',
    ],
  },
  {
    region: 'Europa Ocidental',
    languages: [
      'Holandês',
      'Inglês',
      'Francês',
      'Alemão',
      'Italiano',
      'Norueguês',
      'Português',
      'Espanhol',
    ],
  },
  {
    region: 'Europa Oriental',
    languages: ['Inglês', 'Finlandês', 'Polonês', 'Romeno', 'Russo', 'Ucraniano'],
  },
  {
    region: 'Oriente Médio/Norte da África',
    languages: ['Árabe', 'Berbere', 'Inglês', 'Persa', 'Francês', 'Hebraico', 'Turco'],
  },
  {
    region: 'África Subsaariana',
    languages: [
      'Árabe',
      'Inglês',
      'Francês',
      'Hauçá',
      'Lingala',
      'Oromo',
      'Português',
      'Suaíli',
      'Twi',
      'Iorubá',
    ],
  },
  {
    region: 'Sul da Ásia',
    languages: ['Bengali', 'Dari', 'Inglês', 'Hindi', 'Nepalês', 'Cingalês', 'Tâmil', 'Urdu'],
  },
  {
    region: 'Sudeste da Ásia',
    languages: [
      'Árabe',
      'Birmanês',
      'Inglês',
      'Filipino',
      'Hindi',
      'Indonésio',
      'Khmer',
      'Malaio',
      'Vietnamita',
    ],
  },
  {
    region: 'Leste da Ásia',
    languages: ['Cantonês', 'Inglês', 'Japonês', 'Coreano', 'Mandarim', 'Mongol'],
  },
  {
    region: 'Oceania/Ilhas do Pacífico',
    languages: ['Inglês', 'Francês', 'Havaiano', 'Maori', 'Pama-Nyungan', 'Taitiano'],
  },
];

/** Origens e idiomas válidos: os da tabela do livro, ou a lista acima sem livro. */
export function cpCultures(
  tables: readonly { key: string; data: { options: readonly { text: string }[] } }[],
): { region: string; languages: readonly string[] }[] {
  const table = tables.find((item) => isCultureTable(item.key));
  const fromBook = (table?.data.options ?? [])
    .map((option) => splitCulture(option.text))
    .filter((item) => item.region);
  return fromBook.length ? fromBook : [...CP_CULTURES];
}
/** Todos os idiomas das origens culturais, mais a Linguagem de Rua, em ordem alfabética. */
export function cpAllLanguages(
  cultures: readonly { region: string; languages: readonly string[] }[],
): string[] {
  return [...new Set(['Linguagem de Rua', ...cultures.flatMap((item) => item.languages)])].sort(
    (a, b) => a.localeCompare(b, 'pt-BR'),
  );
}
/**
 * Locais genéricos do Especialista Local (o livro pede um lugar que você conhece bem; os nomes são
 * do Codexveil, sem exigir lore da cidade).
 */
export const CP_LOCAL_PLACES = [
  'Sua Casa',
  'Centro da cidade',
  'Distrito corporativo',
  'Zona de combate',
  'Mercado noturno',
  'Porto e docas',
  'Subúrbio',
  'Periferia e favelas',
  'Bairro de imigrantes',
  'Área industrial',
  'Zona de festas e boates',
  'Estradas e as Terras Áridas',
  'Ponto perigoso conhecido',
] as const;

/** Idiomas da origem escolhida (vazio quando a origem não está na lista). */
export const cultureLanguages = (
  cultures: readonly { region: string; languages: readonly string[] }[],
  region: string,
): readonly string[] => cultures.find((item) => item.region === region)?.languages ?? [];
/** O que falta ou está fora da lista em origem e idioma. */
export function cultureIssues(
  cultures: readonly { region: string; languages: readonly string[] }[],
  origin: string,
  language: string,
): string[] {
  if (!origin) return ['Escolha a origem cultural.'];
  if (!cultures.some((item) => item.region === origin))
    return ['A origem cultural precisa ser uma da lista.'];
  if (!language) return ['Escolha o idioma da sua origem (4 níveis de graça).'];
  if (!cultureLanguages(cultures, origin).includes(language))
    return [`O idioma precisa ser um dos falados em ${origin}.`];
  return [];
}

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
/** Mestre montando NPC: a loja não cobra. */
export const CP_NPC_MONEY_HELP =
  'Monte o NPC com o que a história pedir: nada aqui desconta dinheiro nem é obrigatório. O campo abaixo é só o dinheiro que ele carrega no bolso.';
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

/** Termos do card de um veículo na loja. */
export const CP_VEHICLE_TERMS = [
  'SDP: a vida do veículo. Cada ponto de dano tira 1. Em 0, ele para de andar.',
  'SP: a blindagem, que segura parte de cada tiro. Se o veículo não mostra SP, não tem blindagem: o dano vai todo para o SDP.',
  'Lugares: quantas pessoas cabem, contando quem dirige.',
  'MOVE em combate: quanto ele anda por turno numa luta. Cada ponto vale 2 metros: 20 MOVE são 40 metros.',
  'Velocidade na história: o máximo fora de combate, em viagem ou perseguição contada pelo mestre.',
  'CHOOH²: o combustível à base de álcool que quase tudo usa em Night City. O "exótico" é uma mistura especial, para motores muito rápidos.',
  'Por quarto: em barco com cabine, iate e Aerozep, o preço e os lugares são de cada quarto. O livro pede um mínimo (Iate 4; Lancha com Cabine e Aerozep 2), e você escolhe quantos quer na compra.',
  'Super Luxuoso: a faixa de preço mais alta. "eb" é eurodólar, o dinheiro do jogo.',
] as const;

/** Mais quartos que isto a loja não oferece de uma vez. */
const MAX_VEHICLE_ROOMS = 20;
const ROOM_NUMBERS: Record<string, number> = {
  um: 1,
  uma: 1,
  dois: 2,
  duas: 2,
  tres: 3,
  quatro: 4,
  cinco: 5,
  seis: 6,
  oito: 8,
  dez: 10,
};

/** Veículo vendido por quarto: o mínimo do livro e os lugares de cada um. `null` nos demais. */
export function vehicleRoomRule(text: string): { min: number; seats: number } | null {
  if (!/custo:[^.]*por quarto/i.test(text)) return null;
  const plain = text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  const word = /minimo\s+(?:de\s+)?(\w+)\s+(?:quarto|sala|cabine)/.exec(plain)?.[1] ?? '';
  const min = Number(word) || ROOM_NUMBERS[word] || 1;
  return {
    min: Math.min(min, MAX_VEHICLE_ROOMS),
    seats: Number(/assentos:\s*(\d+)\s+por\s/.exec(plain)?.[1] ?? 0),
  };
}

/** Quantos quartos a compra leva: o pedido (`quartos:4`), nunca abaixo do mínimo do livro. */
export function vehicleRooms(text: string, detail?: string): number {
  const rule = vehicleRoomRule(text);
  if (!rule) return 1;
  const asked = Number(/^quartos:(\d{1,2})$/.exec(detail ?? '')?.[1] ?? 0);
  return Math.min(Math.max(rule.min, asked), MAX_VEHICLE_ROOMS);
}

/** "4 quartos (16 lugares)". */
export function vehicleRoomsLabel(text: string, rooms: number): string {
  const seats = (vehicleRoomRule(text)?.seats ?? 0) * rooms;
  return `${rooms} ${rooms === 1 ? 'quarto' : 'quartos'}${seats ? ` (${seats} lugares)` : ''}`;
}

/** As quantidades de quartos à venda, do mínimo do livro em diante. */
export function vehicleRoomOptions(text: string): { value: string; label: string }[] {
  const rule = vehicleRoomRule(text);
  if (!rule) return [];
  return Array.from({ length: MAX_VEHICLE_ROOMS - rule.min + 1 }, (_, index) => ({
    value: `quartos:${rule.min + index}`,
    label: vehicleRoomsLabel(text, rule.min + index),
  }));
}

/** Números do veículo por extenso, tirados do livro da mesa: "SDP 35 (aguenta 35 de dano)"… */
export function vehicleShopFacts(data: { sdp?: number | undefined; text: string }): string[] {
  const rooms = vehicleRoomRule(data.text);
  const seats = /assentos:\s*(\d+)(\s+por\s+[a-zà-ú]+)?/i.exec(data.text);
  const move = Number(/(\d+)\s*MOVE/i.exec(data.text)?.[1] ?? 0);
  const speed = /([\d.,]+)\s*KPH/i.exec(data.text)?.[1];
  return [
    data.sdp ? `SDP ${data.sdp} (aguenta ${data.sdp} de dano)` : '',
    seats
      ? `${seats[1]} ${seats[1] === '1' ? 'lugar' : 'lugares'}${seats[2]?.toLowerCase() ?? ''}`
      : '',
    move ? `${move} MOVE em combate (até ${move * 2} m por turno)` : '',
    speed ? `até ${speed} km/h na história` : '',
    rooms ? `preço por quarto, mínimo de ${rooms.min}` : '',
  ].filter(Boolean);
}

// --- Humanidade: sinais narrativos (o jogador sente, não mede) -----------------------------------

/**
 * Folga antes do primeiro sinal: cobre o cromo de qualquer pacote de papel (o mais pesado perde 16)
 * e um pouco mais. Abaixo disso o personagem "se sente ele mesmo".
 */
export const CP_HUMANITY_GRACE = 20;
/**
 * Folga de quem começa com pouca Humanidade: no máximo metade do início. Com EMP 2 (20 de
 * Humanidade) a folga de 20 engolia tudo e as frases só mudavam na cyberpsicose (20/12).
 * Da EMP 4 para cima continua 20.
 */
export const humanityGrace = (start: number): number =>
  Math.min(CP_HUMANITY_GRACE, Math.floor(start / 2));
/**
 * Faixas pela fração do caminho até a cyberpsicose andada depois da folga:
 * (perda − folga) ÷ (EMP × 10 − folga). 0 = nada além da folga; 1 = Humanidade zerada.
 */
export const CP_HUMANITY_BANDS = [0, 0.5, 0.7, 0.85, 0.95] as const;
const HUMANITY_SIGNS = [
  { tone: 'calm', text: 'Você se sente você mesmo.' },
  { tone: 'calm', text: 'Às vezes o metal parece frio demais contra a pele.' },
  { tone: 'uneasy', text: 'Rostos conhecidos parecem um pouco distantes. Você esquece de sorrir.' },
  {
    tone: 'uneasy',
    text: 'Um tremor que não passa. O zumbido das máquinas soa mais natural que vozes.',
  },
  {
    tone: 'danger',
    text: 'Você mal reconhece o próprio reflexo. As pessoas parecem peças de um jogo.',
  },
  { tone: 'danger', text: 'Algo dentro de você está por um fio.' },
] as const;

/** Quanto do caminho até a cyberpsicose já foi andado depois da folga (0 a 1). */
export function humanityStrain(sheet: Pick<CyberpunkSheet, 'stats' | 'humanity'>): number {
  const start = Math.max(1, sheet.stats.emp * 10);
  const loss = start - sheet.humanity.current;
  const grace = humanityGrace(start);
  const path = Math.max(1, start - grace);
  return Math.min(1, Math.max(0, loss - grace) / path);
}
/** Índice da faixa (0 = você mesmo … 5 = por um fio). */
export function humanityBand(sheet: Pick<CyberpunkSheet, 'stats' | 'humanity'>): number {
  // Ficha do jogador: a faixa já vem pronta do banco, porque o número não vem.
  if (sheet.humanity.masked && sheet.humanity.band !== undefined) return sheet.humanity.band;
  const strain = humanityStrain(sheet);
  if (strain <= 0) return 0;
  let band = 1;
  for (let index = 1; index < CP_HUMANITY_BANDS.length; index += 1)
    if (strain >= CP_HUMANITY_BANDS[index]!) band = index + 1;
  return band;
}
/** Perda mínima para entrar em cada faixa (1 a 5), pela EMP original. Para a doc e os testes. */
export function humanityBandLosses(emp: number): number[] {
  const start = emp * 10;
  const grace = humanityGrace(start);
  const path = Math.max(1, start - grace);
  return CP_HUMANITY_BANDS.map((fraction, index) =>
    index === 0 ? grace + 1 : Math.min(start, grace + Math.ceil(fraction * path)),
  );
}

/**
 * Frase da faixa. Na ficha do jogador só aparece a frase; os números ficam com o mestre
 * (docs/CYBERPUNK_RED.md tem a conta).
 */
export function humanitySign(sheet: Pick<CyberpunkSheet, 'stats' | 'humanity'>): {
  tone: 'calm' | 'uneasy' | 'danger';
  text: string;
} {
  if (sheet.humanity.current < 0)
    return {
      tone: 'danger',
      text: 'Cyberpsicose. Você não está mais no controle: o mestre conduz o personagem até a recuperação.',
    };
  return HUMANITY_SIGNS[humanityBand(sheet)]!;
}

/**
 * O que a ficha do jogador guarda no lugar dos números: a dezena (a EMP que ele já vê), a faixa da
 * frase e só o sinal de quais peças custam. É a mesma conta que o banco faz (`private.cp_mask_*`).
 */
export function maskHumanity(sheet: CyberpunkSheet): CyberpunkSheet {
  const { current } = sheet.humanity;
  return {
    ...sheet,
    humanity: {
      current: current < 0 ? -1 : Math.floor(current / 10) * 10,
      permanentLoss: 0,

      log: [],
      band: humanityBand(sheet),
      healable: current < humanityMax(sheet),
      masked: true,
    },
    cyberware: sheet.cyberware.map((piece) => ({
      ...piece,
      humanityLost: piece.humanityLost > 0 ? 1 : 0,
    })),
  };
}

/** Linha para o mestre: números e a conta do máximo. */
export function humanityGmLine(sheet: CyberpunkSheet): string {
  const lost = sheet.cyberware.filter((piece) => piece.humanityLost > 0);
  const borg = lost.filter((piece) => piece.group === 'borgware').length;
  const plain = lost.length - borg;
  const parts = [`EMP ${sheet.stats.emp} × 10 = ${sheet.stats.emp * 10}`];
  if (plain) parts.push(`−2 por implante com perda: ${plain} (−${plain * 2})`);
  if (borg) parts.push(`−4 por borgware: ${borg} (−${borg * 4})`);
  if (sheet.humanity.permanentLoss) parts.push(`−${sheet.humanity.permanentLoss} permanente`);
  return `Humanidade ${sheet.humanity.current} de ${humanityMax(sheet)} (${parts.join(', ')}).`;
}

/**
 * Faixas da frase "como você se sente" para o MESTRE: a partir de quanta Humanidade abaixo da
 * EMP × 10 cada frase aparece. O jogador nunca vê esta tabela, só a frase.
 */
export function humanityBandsForGm(emp: number): { from: number; text: string }[] {
  const start = Math.max(0, emp * 10);
  const losses = humanityBandLosses(emp);
  return [
    { from: start, text: HUMANITY_SIGNS[0].text },
    ...losses.map((loss, index) => ({
      from: Math.max(0, start - loss),
      text: HUMANITY_SIGNS[index + 1]!.text,
    })),
  ];
}

export const CP_HUMANITY_GM_HELP =
  'Só o mestre vê. A Humanidade começa em EMP × 10; cada implante com perda baixa a máxima em 2 (borgware em 4) e o custo de instalação baixa a atual. A cada 10 pontos perdidos, a EMP cai 1. Em 0 ou menos, o personagem entra em cyberpsicose e passa para o mestre até a recuperação (remover implantes e terapia extrema). O jogador só lê a frase da faixa.';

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
    title: 'O que importa para você',
    hint: 'O que você valoriza, o que pensa das pessoas, a pessoa e o objeto mais importantes.',
    pages: [49],
  },
  {
    title: 'Família e infância',
    hint: 'Como a sua família vivia, o que deu errado e onde você cresceu. Não é obrigatório.',
    pages: [50, 51],
  },
  {
    title: 'Amigos, inimigos e amores',
    hint: 'Gente do seu passado que o mestre pode trazer de volta. Não é obrigatório.',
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

/** Página do livro da tabela do lifepath (vem na chave: `lifepath-46-…`). */
export const lifepathPage = (key: string): number => Number(/-(\d+)-/.exec(key)?.[1] ?? 0);
/**
 * Aparência (p. 48: roupa, cabelo, adorno) saiu da história: a roupa vem do equipamento e o visual,
 * da foto e dos implantes (20/12).
 */
export const isLookLifepathTable = (key: string) => lifepathPage(key) === 48;
/** Família e infância, amigos, inimigos e amores: respondidos se o jogador quiser. */
export const isOptionalLifepathTable = (key: string) =>
  [50, 51, 52, 53].includes(lifepathPage(key));

/** Agrupa as tabelas do lifepath geral pelo assunto e junta as do papel no fim. */
export function lifepathGroups<T extends { key: string; name: string; data: { scope: string } }>(
  tables: readonly T[],
  roleName: string,
): { title: string; hint: string; tables: T[] }[] {
  const page = lifepathPage;
  const groups = LIFEPATH_GROUPS.map((group) => ({
    title: group.title,
    hint: group.hint,
    tables: tables.filter(
      (table) => table.data.scope === 'geral' && group.pages.includes(page(table.key)),
    ),
  }));
  const placed = new Set(groups.flatMap((group) => group.tables.map((table) => table.key)));
  const rest = tables.filter(
    (table) =>
      table.data.scope === 'geral' && !placed.has(table.key) && !isLookLifepathTable(table.key),
  );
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

/** Parcelas por extenso: "Reflexos 7 + Armas de uma Mão 6 − tiro mirado 8 − Gravemente ferido 2". */
export const partsText = (parts: readonly CpPart[]): string =>
  parts
    .filter((part, index) => index < 2 || part.value !== 0)
    .map((part, index) =>
      index === 0
        ? `${part.label} ${part.value}`
        : `${part.value < 0 ? '−' : '+'} ${part.label} ${Math.abs(part.value)}`,
    )
    .join(' ');

/** Iniciativa por extenso: REF + habilidade do Solo + speedware. */
export function initiativeBreakdown(sheet: CyberpunkSheet): string {
  const derived = computeCyberpunkDerived(sheet);
  const reaction = soloEffect(sheet, 'initiative');
  const rest = derived.initiative - derived.stats.ref - reaction;
  const speed = speedwareOf(sheet);
  return [
    `Reflexos ${derived.stats.ref}`,
    reaction ? `${reaction} (Reação de iniciativa)` : '',
    rest
      ? `${rest} (${speed ? `${speed.name}${speed.key === 'sandevistan' ? ' ligado' : ''}` : 'implantes'})`
      : '',
  ]
    .filter(Boolean)
    .join(' + ');
}

/**
 * Speedware, pelo texto do livro importado: só uma peça por vez. O Kerenzikov fica sempre ligado;
 * o Sandevistan se liga com uma Ação, vale 1 minuto e depois recarrega por 1 hora.
 */
export const CP_SPEEDWARE_HELP = {
  kerenzikov: 'Kerenzikov: sempre ligado, soma +2 na Iniciativa.',
  sandevistan:
    'Sandevistan: ligar gasta uma Ação. Soma +3 na Iniciativa por 1 minuto (cerca de 20 rodadas de 3 segundos) e depois precisa de 1 hora para recarregar. Usar não custa Humanidade: o preço foi na instalação.',
} as const;

/** A peça de speedware instalada (Kerenzikov ou Sandevistan) e se está ligada. */
export function speedwareOf(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
): { id: string; key: 'kerenzikov' | 'sandevistan'; name: string; active: boolean } | null {
  const piece = sheet.cyberware.find(
    (item) => item.key === 'kerenzikov' || item.key === 'sandevistan',
  );
  if (!piece) return null;
  const key = piece.key as 'kerenzikov' | 'sandevistan';
  return { id: piece.id, key, name: piece.name, active: key === 'kerenzikov' || piece.active };
}

/** Liga ou desliga o Sandevistan (o Kerenzikov não desliga). */
export function toggleSandevistan(sheet: CyberpunkSheet): CyberpunkSheet {
  return {
    ...sheet,
    cyberware: sheet.cyberware.map((item) =>
      item.key === 'sandevistan' ? { ...item, active: !item.active } : item,
    ),
  };
}

// --- Cromo com uso (aba Jogo) ----------------------------------------------------------------------

/**
 * Peças que o jogador usa na cena (mostrar/esconder, disparo único, tempo de uso, Ação), além do
 * speedware, que tem cartão próprio. Os números saem do texto do livro importado; o que o livro não
 * diz (quantos PV tem o escudo, por exemplo) fica sem número.
 */
export interface CpChromeUse {
  kind: 'conceal' | 'single-shot' | 'timed' | 'action';
  /** Rótulos do estado ligado/desligado (`active` da peça); sem eles, só a explicação. */
  states?: { on: string; off: string; turnOn: string; turnOff: string };
  help: string;
}
const CONCEAL = {
  on: 'À mostra',
  off: 'Escondida',
  turnOn: 'Mostrar',
  turnOff: 'Esconder',
} as const;
const concealHelp = (what: string) =>
  `${what} Pode ficar escondida no corpo até a hora de usar; marque quando estiver à mostra para a mesa saber.`;
export const CP_CHROME_USES: Readonly<Record<string, CpChromeUse>> = {
  'arma-a-distancia-embutida': {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Arma de uma mão dentro do cyberbraço.'),
  },
  'arma-branca-embutida': {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Arma branca dentro do cyberbraço.'),
  },
  arranhadores: {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Unhas de carbovidro (arma branca leve).'),
  },
  estripadores: {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Garras de carbovidro (arma branca média).'),
  },
  wolvers: {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Garras longas saindo das juntas (arma branca pesada).'),
  },
  'slice-n-dice': {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Chicote de monofilamento no polegar (arma branca média).'),
  },
  'soqueira-grande': {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Juntas blindadas (arma branca média).'),
  },
  'lamina-embutida': {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Lâmina no pé (arma branca leve).'),
  },
  cybervibora: {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Arma branca muito pesada no esôfago.'),
  },
  vampiros: {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Presas na boca (arma branca leve, excelente); dá para pôr veneno.'),
  },
  'escudo-embutido': {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp(
      'Escudo à prova de balas no cyberbraço; quando chega a 0 PV, precisa ser trocado.',
    ),
  },
  'camera-de-ombro': {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Câmera de vídeo no ombro.'),
  },
  'patins-embutidos': {
    kind: 'conceal',
    states: CONCEAL,
    help: concealHelp('Patins nos pés: à mostra, somam 6 m ao movimento na Ação de Corrida.'),
  },
  'lancador-de-granadas-embutido': {
    kind: 'single-shot',
    states: { on: 'Carregado', off: 'Disparado', turnOn: 'Recarregar', turnOff: 'Disparar' },
    help: 'Tiro único: depois de disparar, só atira de novo quando você puser outra granada. Pode ficar escondido no cyberbraço.',
  },
  dartgun: {
    kind: 'single-shot',
    states: { on: 'Carregado', off: 'Disparado', turnOn: 'Recarregar', turnOff: 'Disparar' },
    help: 'Dardo de disparo único escondido no olho: depois do tiro, precisa recarregar.',
  },
  'suprimento-de-oxigenio': {
    kind: 'timed',
    states: { on: 'Em uso', off: 'Cheio', turnOn: 'Começar a usar', turnOff: 'Reabastecido' },
    help: 'Dá 30 minutos de oxigênio. Depois de usado, leva 1 hora para encher de novo com o ar do ambiente.',
  },
  'mao-gancho': {
    kind: 'action',
    states: { on: 'Disparada', off: 'Recolhida', turnOn: 'Disparar', turnOff: 'Recolher' },
    help: 'Dispara a mão presa a um cabo, até 30 m, para escalar ou puxar. Não serve como arma.',
  },
  'encaixe-de-troca-rapida': {
    kind: 'action',
    help: 'Tirar ou pôr um cyberbraço gasta só uma Ação.',
  },
};

/** Peças instaladas com uso na cena (sem o speedware, que tem cartão próprio). */
export function chromeInUse(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
): { piece: CyberpunkSheet['cyberware'][number]; use: CpChromeUse }[] {
  return sheet.cyberware.flatMap((piece) => {
    const use = CP_CHROME_USES[piece.key];
    return use ? [{ piece, use }] : [];
  });
}

/** Liga/desliga o estado de uso de uma peça (à mostra, disparada, em uso…). */
export function toggleChromeUse(sheet: CyberpunkSheet, id: string): CyberpunkSheet {
  return {
    ...sheet,
    cyberware: sheet.cyberware.map((item) =>
      item.id === id ? { ...item, active: !item.active } : item,
    ),
  };
}

/** Proteções não se somam (p. 96 e 184): explicação curta para a ficha e o mercado. */
export const CP_SP_RULE =
  'Proteções não se somam: vale a maior entre a armadura vestida e a implantada (Malha ou Armadura Subdérmica). A implantada recupera 1 de SP por dia de descanso.';

// --- Mapa do corpo (aba de cromo) -----------------------------------------------------------------

export const CP_BODY_REGIONS = [
  {
    id: 'neural',
    label: 'Cabeça',
    hint: 'Cérebro e cabeça: Link Neural, chips, reflexos turbinados e o techcabelo.',
  },
  { id: 'eyes', label: 'Olhos', hint: 'Olhos de máquina, suas opções e lentes.' },
  { id: 'ears', label: 'Ouvidos', hint: 'Cyberáudio: audição ampliada, rádio, analisadores.' },
  { id: 'internal', label: 'Por dentro', hint: 'Implantes internos: órgãos, filtros, glândulas.' },
  {
    id: 'skin',
    label: 'Pele',
    hint: 'Sob a pele e na pele: blindagem, compartimentos, tatuagens, pigmentação, relógio.',
  },
  { id: 'arms', label: 'Braços', hint: 'Cyberbraços, mãos e o que vai neles: armas, ferramentas.' },
  { id: 'legs', label: 'Pernas', hint: 'Cyberpernas, pés e o que vai neles.' },
  { id: 'borg', label: 'Corpo inteiro', hint: 'Borgware: mudanças radicais no corpo.' },
  { id: 'other', label: 'Outros', hint: 'Peças que o Codexveil ainda não sabe onde ficam.' },
] as const;
export type CpBodyRegion = (typeof CP_BODY_REGIONS)[number]['id'];

/**
 * Onde cada região aparece no avatar (`avatar-corpo.webp`, 1024 × 1536). O quadro do mapa tem
 * proporção 6:5 (largura ÷ altura); o avatar ocupa a faixa do meio, e os rótulos ficam nas
 * laterais, um por região, sem se sobrepor. Coordenadas em fração do quadro (0 a 1).
 */
export const CP_BODY_LAYOUT = { aspect: 1.2, imageLeft: 2 / 9, imageWidth: 5 / 9 } as const;
const onImage = (x: number, y: number) => ({
  x: CP_BODY_LAYOUT.imageLeft + x * CP_BODY_LAYOUT.imageWidth,
  y,
});
export const CP_BODY_SPOTS: Record<
  CpBodyRegion,
  { anchors: { x: number; y: number }[]; side: 'left' | 'right'; labelY: number }
> = {
  neural: { anchors: [onImage(0.5, 0.055)], side: 'right', labelY: 0.06 },
  eyes: { anchors: [onImage(0.47, 0.095), onImage(0.53, 0.095)], side: 'left', labelY: 0.1 },
  ears: { anchors: [onImage(0.57, 0.11)], side: 'right', labelY: 0.22 },
  internal: { anchors: [onImage(0.5, 0.3)], side: 'left', labelY: 0.3 },
  skin: { anchors: [onImage(0.64, 0.27)], side: 'right', labelY: 0.38 },
  arms: { anchors: [onImage(0.29, 0.42), onImage(0.71, 0.42)], side: 'left', labelY: 0.5 },
  legs: { anchors: [onImage(0.41, 0.68), onImage(0.59, 0.68)], side: 'left', labelY: 0.72 },
  borg: { anchors: [onImage(0.5, 0.46)], side: 'right', labelY: 0.56 },
  // Sem lugar certo: a linha vai para o chão, ao lado dos pés (antes ficava sem linha nem ponto).
  other: { anchors: [onImage(0.62, 0.95)], side: 'right', labelY: 0.9 },
};

/** Peças que ficam nas pernas (o resto dos cybermembros fica nos braços). */
const LEG_KEYS = new Set([
  'cyberperna',
  'pe-padrao',
  'lamina-embutida',
  'aderencia-aprimorada',
  'salto-aprimorado',
  'patins-embutidos',
  'nadadeiras-embutidas',
]);
/** Peças cujo lugar no corpo não segue a categoria. */
const KEY_REGIONS: Readonly<Record<string, CpBodyRegion>> = {
  // Fashionware vai para onde fica no corpo.
  'lentes-de-contato-mutativas': 'eyes',
  techcabelo: 'neural',
  'pigmentacao-artificial': 'skin',
  'tatuagem-luminosa': 'skin',
  'fio-metalico-emp': 'skin',
  'relogio-subdermico': 'skin',
  biomonitor: 'skin',
  // Na mão, apesar de pedir o Link Neural.
  'empunhadura-subdermica': 'arms',
  // Borgware que tem lugar certo.
  'encaixe-de-ombro-artificial': 'arms',
  'suporte-multi-optico': 'eyes',
  'matriz-de-sensores': 'ears',
};
const GROUP_REGIONS: Readonly<Record<string, CpBodyRegion>> = {
  neuralware: 'neural',
  cyberoptics: 'eyes',
  cyberaudio: 'ears',
  internal: 'internal',
  external: 'skin',
  fashionware: 'skin',
  borgware: 'borg',
};

/** Região de uma peça pela chave e categoria, sem olhar onde está instalada. */
export function chromeKeyRegion(key: string, group: string): CpBodyRegion {
  if (KEY_REGIONS[key]) return KEY_REGIONS[key];
  if (group === 'cyberlimbs') return LEG_KEYS.has(key) ? 'legs' : 'arms';
  return GROUP_REGIONS[group] ?? 'other';
}

/**
 * Região do corpo onde a peça fica. Uma opção segue a base em que está instalada, subindo pela
 * cadeia de bases (até 5 níveis); sem base instalada, vale a chave da base que ela pede e, por
 * fim, a própria peça.
 */
export function chromeRegion(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CyberpunkSheet['cyberware'][number],
): CpBodyRegion {
  if (KEY_REGIONS[piece.key]) return KEY_REGIONS[piece.key]!;
  let root = piece;
  for (let depth = 0; depth < 5; depth += 1) {
    const host = sheet.cyberware.find((item) => item.id === root.host);
    if (!host || host.id === root.id) break;
    root = host;
  }
  if (root !== piece) return chromeKeyRegion(root.key, root.group);
  // Peça solta que pede uma base: o lugar é o da base.
  if (piece.base && piece.base !== 'limb') {
    const base = chromeKeyRegion(piece.base, piece.group);
    if (base !== 'other') return base;
  }
  // Cobertura ou proteção de membro ("limb") ainda sem membro escolhido: vai para o membro que a
  // ficha tem; só com cyberpernas, nas pernas (antes caía sempre em Braços até instalar).
  if (piece.base === 'limb') {
    const limbs = sheet.cyberware.filter((item) => item.group === 'cyberlimbs' && !item.host);
    const legs = limbs.some((item) => LEG_KEYS.has(item.key));
    const arms = limbs.some((item) => item.key === 'cyberbraco');
    if (legs && !arms) return 'legs';
  }
  return chromeKeyRegion(piece.key, piece.group);
}

/** Peças instaladas direto no corpo (as opções aparecem só dentro da peça em que estão). */
export const chromeRoots = (sheet: Pick<CyberpunkSheet, 'cyberware'>) =>
  sheet.cyberware.filter(
    (piece) =>
      !piece.host ||
      piece.host === piece.id ||
      !sheet.cyberware.some((item) => item.id === piece.host),
  );
export const chromeOptionsIn = (sheet: Pick<CyberpunkSheet, 'cyberware'>, id: string) =>
  sheet.cyberware.filter((piece) => piece.host === id && piece.id !== id);
/** Peças do corpo e opções dentro delas, por região (a opção conta onde a peça dela está). */
export function chromeRegionCounts(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
): Record<CpBodyRegion, { pieces: number; options: number }> {
  const out = Object.fromEntries(
    CP_BODY_REGIONS.map((region) => [region.id, { pieces: 0, options: 0 }]),
  ) as Record<CpBodyRegion, { pieces: number; options: number }>;
  const inside = (id: string, depth = 0): number =>
    depth > 5
      ? 0
      : chromeOptionsIn(sheet, id).reduce(
          (total, piece) => total + 1 + inside(piece.id, depth + 1),
          0,
        );
  for (const piece of chromeRoots(sheet)) {
    const spot = out[chromeRegion(sheet, piece)];
    spot.pieces += 1;
    spot.options += inside(piece.id);
  }
  return out;
}

/** Blindagem implantada protege corpo e cabeça (uma SP só para os dois). */
export const chromeCoversHead = (piece: CyberpunkSheet['cyberware'][number]) => piece.maxSp > 0;

/** Miniaturas de cromo (arquivos `cromo-<nome>.webp` nos assets do site e do app). */
export const CP_CHROME_THUMBS = [
  'link-neural',
  'plugs-interface',
  'cyberolho',
  'lentes-mutativas',
  'blindagem-subdermica',
  'cyberbraco',
  'cyberperna',
  'reflexos',
  'cyberdeck',
  'musculo-sintetico',
  'interno',
  'moda',
] as const;
export type CpChromeThumb = (typeof CP_CHROME_THUMBS)[number];
const KEY_THUMBS: Readonly<Record<string, CpChromeThumb>> = {
  'plugs-de-interface': 'plugs-interface',
  kerenzikov: 'reflexos',
  sandevistan: 'reflexos',
  'lentes-de-contato-mutativas': 'lentes-mutativas',
  'cor-mutativa': 'lentes-mutativas',
  'enxerto-muscular-e-malha-ossea': 'musculo-sintetico',
  'frame-linear-implantado-beta': 'musculo-sintetico',
  'frame-linear-implantado-sigma': 'musculo-sintetico',
  cyberdeck: 'cyberdeck',
  'suporte-multi-optico': 'cyberolho',
  'encaixe-de-ombro-artificial': 'cyberbraco',
  techcabelo: 'moda',
};
const REGION_THUMBS: Readonly<Record<CpBodyRegion, CpChromeThumb>> = {
  neural: 'link-neural',
  eyes: 'cyberolho',
  ears: 'interno',
  internal: 'interno',
  skin: 'blindagem-subdermica',
  arms: 'cyberbraco',
  legs: 'cyberperna',
  borg: 'musculo-sintetico',
  other: 'interno',
};
/** Miniatura da peça: a dela, quando tem; senão a da categoria ou da região. */
export function chromeThumb(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CyberpunkSheet['cyberware'][number],
): CpChromeThumb {
  if (KEY_THUMBS[piece.key]) return KEY_THUMBS[piece.key]!;
  if (piece.group === 'fashionware') return 'moda';
  return REGION_THUMBS[chromeRegion(sheet, piece)];
}

/**
 * Imagem própria que representa a região quando a peça não tem a sua (item da casa, fora do
 * livro). Ouvidos usavam a miniatura de implante interno; agora usam a do Conjunto de Cyberáudio.
 */
const REGION_IMAGES: Partial<Record<CpBodyRegion, string>> = { ears: 'conjunto-de-cyberaudio' };
/** Caminho da imagem da peça instalada: a dela, a da região ou `null` (use a miniatura). */
export function chromePieceImagePath(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CyberpunkSheet['cyberware'][number],
): string | null {
  const own = chromeImagePath(piece.key);
  if (own) return own;
  const region = REGION_IMAGES[chromeRegion(sheet, piece)];
  return region ? chromeImagePath(region) : null;
}
/** Caminho da imagem de um item da loja: a dele, a da região ou `null` (use a miniatura). */
export function chromeItemImagePath(key: string, group: string): string | null {
  const own = chromeImagePath(key);
  if (own) return own;
  const region = REGION_IMAGES[chromeKeyRegion(key, group)];
  return region ? chromeImagePath(region) : null;
}

/** Miniatura de um item da loja (ainda não instalado), pela chave e pelo grupo. */
export function chromeThumbFor(key: string, group: string): CpChromeThumb {
  if (KEY_THUMBS[key]) return KEY_THUMBS[key];
  if (group === 'fashionware') return 'moda';
  return REGION_THUMBS[chromeKeyRegion(key, group)];
}

/**
 * Contagem por região: cada peça instalada conta 1, opções incluídas. Item em par (um em cada olho,
 * uma em cada perna) são duas peças na ficha, cada uma com a sua perda, e conta 2.
 */
export function chromeCounts(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
): Record<CpBodyRegion, number> {
  const counts = Object.fromEntries(CP_BODY_REGIONS.map((item) => [item.id, 0])) as Record<
    CpBodyRegion,
    number
  >;
  for (const piece of sheet.cyberware) counts[chromeRegion(sheet, piece)] += 1;
  return counts;
}

/** Peças de cada lado nas regiões de dois lados, sem as opções dentro delas ("1 dir. · 2 esq."). */
export function chromeSides(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
): Partial<Record<CpBodyRegion, string>> {
  const sides: Partial<Record<CpBodyRegion, string>> = {};
  for (const { id } of CP_BODY_REGIONS) {
    const count = (side: string) =>
      chromeRoots(sheet).filter(
        (piece) => chromeRegion(sheet, piece) === id && pieceSide(sheet, piece) === side,
      ).length;
    const parts = [
      [count('direito'), 'dir.'],
      [count('esquerdo'), 'esq.'],
    ] as const;
    if (parts.some(([value]) => value))
      sides[id] = parts
        .filter(([value]) => value)
        .map(([value, label]) => `${value} ${label}`)
        .join(' · ');
  }
  return sides;
}

/** Estado da peça em uma linha, sem Humanidade (ela só aparece na vista do mestre). */
export function chromeState(
  sheet: Pick<CyberpunkSheet, 'cyberware'>,
  piece: CyberpunkSheet['cyberware'][number],
): string {
  const host = sheet.cyberware.find((item) => item.id === piece.host);
  const slots = slotsOf(sheet, piece);
  return [
    isMedical(piece) ? 'classe médica' : '',
    host ? `instalado em ${host.name}` : '',
    // Coberturas exigem o membro, mas não gastam espaço: sem dizer, "2/4" com 4 itens parece erro.
    host && slotsOf(sheet, host) ? slotUseLabel(piece.uses) : '',
    slots ? `${slotsUsed(sheet, piece.id)} de ${slots} espaços para opções usados` : '',
    piece.paired ? 'metade de um par (um de cada lado)' : '',
    piece.maxSp ? `proteção ${piece.sp} de ${piece.maxSp}, no corpo e na cabeça` : '',
    piece.key === 'sandevistan' ? (piece.active ? 'ligado' : 'desligado') : '',
    piece.weapon ? `arma embutida, dano ${piece.weapon.damage}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

export const CP_THERAPY_HELP =
  'Terapia com um especialista para recuperar parte do que o cromo levou. Leva uma semana inteira; a padrão custa 500eb e a extrema 1.000eb e ajuda mais. Ninguém volta a ser quem era sem tirar implantes.';

// --- Abas da ficha (as mesmas no site e no app) ------------------------------------------------------

/**
 * Cada informação tem uma aba dona; as outras no máximo resumem. Jogo é a tela da mesa; Personagem e
 * Evolução são o arquivo, fora da partida.
 */
export const CP_SHEET_TABS = [
  { value: 'jogo', label: 'Jogo', hint: 'A tela da mesa: testes, armas, vida, ações e lesões.' },
  { value: 'pericias', label: 'Perícias', hint: 'Todas as perícias, com o total e a busca.' },
  {
    value: 'cromo',
    label: 'Cromo',
    hint: 'Cromo é qualquer implante de máquina no corpo. Aqui ele aparece onde fica.',
  },
  { value: 'net', label: 'Net', hint: 'Interface, cyberdeck e programas do netrunner.' },
  {
    value: 'equipamento',
    label: 'Equipamento',
    hint: 'O que você carrega: armas, armadura, itens e dinheiro. A loja abre por um botão.',
  },
  {
    value: 'veiculos',
    label: 'Veículos',
    hint: 'Carros, motos e o que mais você pilota, com foto. Dá para passar a outro personagem.',
  },
  {
    value: 'personagem',
    label: 'Personagem',
    hint: 'Quem é: STATs de base, origem, história, aparência e a habilidade do papel.',
  },
  { value: 'evolucao', label: 'Evolução', hint: 'Pontos de Melhoria, perícias e posto.' },
] as const;
export type CpSheetTab = (typeof CP_SHEET_TABS)[number]['value'];
/** Abas desta ficha (Net só para quem usa). */
export const cpSheetTabs = (netrunning: boolean) =>
  CP_SHEET_TABS.filter((tab) => tab.value !== 'net' || netrunning);

/** Perícias que quase toda cena pede, sempre à mão na tela de Jogo. */
const QUICK_SKILLS = [
  'perception',
  'evasion',
  'athletics',
  'stealth',
  'concentration',
  'human-perception',
] as const;
/** Testes rápidos: as de sempre e as 4 melhores treinadas do personagem. */
export function quickSkills<
  T extends { key: string; level: number; total: number; specialty: string },
>(skills: readonly T[]): T[] {
  const always = skills.filter(
    (item) => (QUICK_SKILLS as readonly string[]).includes(item.key) && !item.specialty,
  );
  const best = skills
    .filter((item) => item.level > 0 && !always.includes(item))
    .sort((a, b) => b.total - a.total)
    .slice(0, 4);
  return [...always, ...best];
}

/** O que a peça faz, em uma linha: a primeira frase do texto dela, ou a explicação do grupo. */
export function chromeSummary(piece: CyberpunkSheet['cyberware'][number]): string {
  const first =
    fixCpItemText(piece.key, piece.text)
      .replace(/\s+/g, ' ')
      .trim()
      .split(/(?<=[.!?])\s/)[0] ?? '';
  const line = first || cpCyberwareGroupHelp[piece.group] || '';
  return line.length > 140 ? `${line.slice(0, 137).trimEnd()}…` : line;
}
