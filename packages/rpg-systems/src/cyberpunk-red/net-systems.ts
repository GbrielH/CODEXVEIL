/**
 * Sistemas da Biblioteca: arquiteturas NET que o Netrunner invade, montadas pelo mestre (p. 209 a
 * 218 impressas). Andares em ordem, com ramos, e em cada um o que há atrás da porta. O Black ICE vem
 * do livro importado; aqui ficam só números de tabela e frases nossas. Só o mestre lê.
 */
import { z } from 'zod';
import type { CpBook } from './books/pack';

// --- Tabelas ------------------------------------------------------------------------------------

export const CP_NET_DIFFICULTIES = ['basica', 'padrao', 'incomum', 'avancada'] as const;
export type CpNetDifficulty = (typeof CP_NET_DIFFICULTIES)[number];
/** DV das senhas, arquivos e nós, e o posto de Interface para quem é um desafio justo ou mortal. */
export const cpNetDifficulties: Record<
  CpNetDifficulty,
  { label: string; dv: number; fair: number; deadly: number | null }
> = {
  basica: { label: 'Básica', dv: 6, fair: 2, deadly: null },
  padrao: { label: 'Padrão', dv: 8, fair: 4, deadly: 2 },
  incomum: { label: 'Incomum', dv: 10, fair: 6, deadly: 4 },
  avancada: { label: 'Avançada', dv: 12, fair: 8, deadly: 6 },
};
export const netDifficultyHint = (key: CpNetDifficulty): string => {
  const { dv, fair, deadly } = cpNetDifficulties[key];
  return `DV ${dv}. Desafio justo para Interface ${fair}${deadly === null ? '' : `; mortal para Interface ${deadly} ou menos`}.`;
};
export const CP_NET_DVS = [6, 7, 8, 9, 10, 11, 12] as const;
export const netDvLabel = (dv: number): string => {
  const level = CP_NET_DIFFICULTIES.find((key) => cpNetDifficulties[key].dv === dv);
  return dv === 0 ? 'Sem DV' : `DV ${dv}${level ? ` (${cpNetDifficulties[level].label})` : ''}`;
};

export const CP_NET_KINDS = ['senha', 'arquivo', 'controle', 'ice', 'demonio'] as const;
export type CpNetKind = (typeof CP_NET_KINDS)[number];
export const cpNetKinds: Record<CpNetKind, { label: string; help: string }> = {
  senha: {
    label: 'Senha',
    help: 'O bloqueio do sistema (o “firewall”): ninguém desce sem passar. Vence com Backdoor contra a DV.',
  },
  arquivo: {
    label: 'Arquivo',
    help: 'Informação guardada. Eye-Dee contra a DV diz o que é e quanto vale. Copiar não gasta ação.',
  },
  controle: {
    label: 'Nó de controle',
    help: 'Comanda algo do mundo real: câmera, porta, torreta. Vence com Control contra a DV.',
  },
  ice: {
    label: 'Black ICE',
    help: 'Programa que caça o invasor ou os programas dele. Ataca assim que o andar abre.',
  },
  demonio: {
    label: 'Demônio',
    help: 'Vigia do sistema: usa os nós de controle contra o grupo e Zap no invasor. Não dá para fugir dele com Slide.',
  },
};
/** Siglas da ficha do Black ICE e do demônio. */
export const CP_NET_STATS = [
  { key: 'per', label: 'PER', help: 'Percepção: soma 1d10 contra o Slide de quem tenta fugir.' },
  {
    key: 'spd',
    label: 'SPD',
    help: 'Velocidade: soma 1d10 no encontro; se vencer, ataca de graça.',
  },
  { key: 'atk', label: 'ATK', help: 'Ataque: soma 1d10 para acertar.' },
  { key: 'def', label: 'DEF', help: 'Defesa: soma 1d10 contra o ataque.' },
  { key: 'rez', label: 'REZ', help: 'Vida do programa: em 0, ele é desativado.' },
] as const;

export const CP_DEMONS = ['imp', 'efreet', 'balron'] as const;
export type CpDemon = (typeof CP_DEMONS)[number];
export const cpDemons: Record<
  CpDemon,
  { name: string; rez: number; interface: number; actions: number; combat: number; cost: number }
> = {
  imp: { name: 'Imp', rez: 15, interface: 3, actions: 2, combat: 14, cost: 1000 },
  efreet: { name: 'Efreet', rez: 25, interface: 4, actions: 3, combat: 14, cost: 5000 },
  balron: { name: 'Balron', rez: 30, interface: 7, actions: 4, combat: 14, cost: 10000 },
};
export const CP_DEMON_HELP =
  'Interface: soma 1d10 no Control, no Zap e na defesa. Ações NET: quantas faz por turno. Combate: soma 1d10 ao atacar com drones e torretas.';

export type CpDefenseType = 'ativa' | 'posicionada' | 'ambiental' | 'comum';
export const cpDefenseTypes: Record<CpDefenseType, { label: string; help: string }> = {
  ativa: {
    label: 'Defesa ativa',
    help: 'Robô que persegue. Só funciona com um demônio no sistema.',
  },
  posicionada: {
    label: 'Defesa posicionada',
    help: 'Fixa no lugar; age sozinha quando alguém entra.',
  },
  ambiental: {
    label: 'Armadilha ou vigia do ambiente',
    help: 'Embutida no lugar; dispara no gatilho.',
  },
  comum: { label: 'Coisa do prédio', help: 'Não ataca: liga, desliga ou abre.' },
};
interface NodeTarget {
  label: string;
  type: CpDefenseType;
  text: string;
  hp?: number;
  /** DV de Eletrônica/Segurança para desligar por fora, sem a NET. */
  counter?: number;
}
/**
 * O que um nó de controle comanda. Na Grade Laser o exemplar traz "DV7", fora da tabela de preços
 * (9, 13, 17 e 21) e do tempo de 5 minutos, que é o das DV 17: vale 17.
 */
export const cpNodeTargets = {
  'enxame-drones': {
    label: 'Enxame de drones aéreos',
    type: 'ativa',
    hp: 15,
    counter: 17,
    text: 'Nuvem de drones cortantes: ataca como arma branca muito pesada. MOVE 8.',
  },
  'drone-terrestre': {
    label: 'Drone terrestre',
    type: 'ativa',
    hp: 30,
    counter: 21,
    text: 'Leva 2 entre pistola muito pesada, submetralhadora e câmera. MOVE 4.',
  },
  'drone-aereo-grande': {
    label: 'Drone aéreo grande',
    type: 'ativa',
    hp: 20,
    counter: 21,
    text: 'Leva 2 entre pistola de dardos, pistola muito pesada e câmera. MOVE 6.',
  },
  'mini-drone': {
    label: 'Mini drone aéreo',
    type: 'ativa',
    hp: 15,
    counter: 17,
    text: 'Leva 1 entre pistola de dardos, pistola muito pesada e câmera. MOVE 6.',
  },
  'drone-aranha': {
    label: 'Drone aranha',
    type: 'ativa',
    hp: 40,
    counter: 21,
    text: 'Leva 2 entre lança-granadas, arma branca muito pesada, SMG pesada e câmera. MOVE 4.',
  },
  'enxame-de-sangue': {
    label: 'Enxame de Sangue automatizado',
    type: 'posicionada',
    counter: 21,
    text: 'Névoa de nanites: Resistir Tortura/Drogas DV 15 ou 3d6 direto nos PV. Filtro de gás bloqueia.',
  },
  'arma-branca': {
    label: 'Arma branca automatizada',
    type: 'posicionada',
    hp: 25,
    counter: 17,
    text: 'Corta quem entra sem crachá. Combate 14.',
  },
  torreta: {
    label: 'Torreta automatizada',
    type: 'posicionada',
    hp: 25,
    counter: 17,
    text: 'Atira em quem entra sem crachá, com uma arma de longo alcance. Combate 14.',
  },
  cameras: {
    label: 'Câmeras de observação',
    type: 'ambiental',
    hp: 5,
    counter: 9,
    text: 'Veem no escuro e avisam o demônio ou a segurança. Percepção DV 17 para notar.',
  },
  'tapete-pega-mosca': {
    label: 'Tapete pega-mosca',
    type: 'ambiental',
    hp: 20,
    counter: 13,
    text: 'Fios prendem as pernas: −1d6 de MOVE até sair ou destruir.',
  },
  'piso-eletrico': {
    label: 'Piso elétrico',
    type: 'ambiental',
    hp: 20,
    counter: 13,
    text: 'Choque de 6d6 no corpo (a armadura reduz), de novo a cada turno em cima dele.',
  },
  'grade-laser': {
    label: 'Grade laser',
    type: 'ambiental',
    counter: 17,
    text: 'Tocar num laser é levar um golpe de arma branca muito pesada. Contorcionismo DV 17 para cruzar.',
  },
  'piso-com-estacas': {
    label: 'Piso com estacas',
    type: 'ambiental',
    counter: 13,
    text: 'O chão cede: Atletismo DV 15 ou cai em 6d6 de dano no corpo.',
  },
  gosma: {
    label: 'Gosma',
    type: 'ambiental',
    hp: 10,
    counter: 13,
    text: 'Jato que gruda nas pernas: −2d6 de MOVE até sair ou destruir.',
  },
  socadores: {
    label: 'Socadores de teto ou parede',
    type: 'ambiental',
    hp: 20,
    counter: 13,
    text: 'Hastes de aço esmagam: 6d6 no corpo, a armadura reduz.',
  },
  escorregador: {
    label: 'Escorregador',
    type: 'ambiental',
    hp: 10,
    counter: 13,
    text: 'Chão liso: Atletismo DV 15 ao se mover, ou cai.',
  },
  'paineis-de-atordoamento': {
    label: 'Painéis de atordoamento',
    type: 'ambiental',
    hp: 5,
    counter: 13,
    text: 'Luz e som: Resistir Tortura/Drogas DV 15 ou olho e ouvido feridos por 1 minuto.',
  },
  'gas-do-sono': {
    label: 'Elevador de gás do sono',
    type: 'ambiental',
    hp: 60,
    counter: 17,
    text: 'Sala lacrada com gás: Resistir Tortura/Drogas DV 13 por turno, ou inconsciente.',
  },
  alarme: { label: 'Alarme ou sirene', type: 'comum', text: 'Avisa a segurança do lugar.' },
  portas: { label: 'Portas e fechaduras', type: 'comum', text: 'Tranca ou destranca passagens.' },
  elevador: { label: 'Elevador', type: 'comum', text: 'Chama, para ou manda para outro andar.' },
  'luz-e-som': {
    label: 'Luz e som',
    type: 'comum',
    text: 'Apaga, acende ou muda o clima do lugar.',
  },
  telas: { label: 'Telas de vídeo', type: 'comum', text: 'Troca o que está passando.' },
  aspersores: { label: 'Aspersores de incêndio', type: 'comum', text: 'Molha a sala inteira.' },
  esteira: { label: 'Esteira da linha de montagem', type: 'comum', text: 'Liga, para ou inverte.' },
  valvulas: { label: 'Válvulas', type: 'comum', text: 'Abre ou fecha um encanamento.' },
  climatizacao: {
    label: 'Ar-condicionado',
    type: 'comum',
    text: 'Muda a temperatura e a ventilação.',
  },
  maquinas: {
    label: 'Máquinas de venda e afins',
    type: 'comum',
    text: 'Refrigerante, cadeira de massagem, máquina de arremesso.',
  },
} as const satisfies Record<string, NodeTarget>;
export type CpNodeTarget = keyof typeof cpNodeTargets;
export const CP_NODE_TARGETS = Object.keys(cpNodeTargets) as [CpNodeTarget, ...CpNodeTarget[]];
export const nodeTarget = (key: CpNodeTarget): NodeTarget => cpNodeTargets[key];

// --- Formato gravado ----------------------------------------------------------------------------

const text = (max: number) => z.string().trim().max(max).default('');
const count = (max: number) => z.number().int().min(0).max(max).default(0);
const itemId = z.string().trim().min(1).max(40);
const base = { id: itemId, notes: text(1000) };
const dv = z.number().int().min(6).max(12);

const contentSchema = z.discriminatedUnion('kind', [
  z.object({ ...base, kind: z.literal('senha'), dv }),
  /** Nem todo arquivo tem DV: 0 = qualquer Eye-Dee mostra. */
  z.object({ ...base, kind: z.literal('arquivo'), dv: dv.or(z.literal(0)) }),
  z.object({
    ...base,
    kind: z.literal('controle'),
    dv,
    target: z.enum(CP_NODE_TARGETS),
    /** PV de agora da defesa ligada ao nó (0 quando a coisa não tem PV). */
    hp: count(200),
  }),
  z.object({
    ...base,
    kind: z.literal('ice'),
    key: z.string().trim().min(1).max(80),
    name: z.string().trim().min(1).max(160),
    class: text(80),
    per: count(40),
    spd: count(40),
    atk: count(40),
    def: count(40),
    rez: count(200),
    maxRez: count(200),
    text: text(4000),
    icon: text(1000),
  }),
  z.object({ ...base, kind: z.literal('demonio'), key: z.enum(CP_DEMONS), rez: count(200) }),
]);
export type CpNetContent = z.output<typeof contentSchema>;
export const CP_MAX_FLOOR_CONTENTS = 6;
export const CP_MAX_FLOORS = 30;

const floorSchema = z.object({
  id: itemId,
  contents: z.array(contentSchema).max(CP_MAX_FLOOR_CONTENTS).default([]),
  notes: text(1000),
});
export type CpNetFloor = z.output<typeof floorSchema>;

export const netSystemSchema = z.object({
  description: text(2000),
  notes: text(4000),
  difficulty: z.enum(CP_NET_DIFFICULTIES).default('padrao'),
  floors: z.array(floorSchema).max(CP_MAX_FLOORS).default([]),
  /** Caminhos que saem de um andar do caminho principal. */
  branches: z
    .array(
      z.object({
        id: itemId,
        from: itemId,
        floors: z.array(floorSchema).max(CP_MAX_FLOORS).default([]),
      }),
    )
    .max(10)
    .default([]),
});
export type CpNetSystemData = z.output<typeof netSystemSchema>;
export const parseNetSystem = (data: unknown): CpNetSystemData => netSystemSchema.parse(data ?? {});

// --- Escolhas -----------------------------------------------------------------------------------

export interface CpNetOption {
  key: string;
  label: string;
  hint: string;
}
const demonicClass = (value: string) => /dem[oô]n/i.test(value);

/** O que dá para escolher em cada tipo. Black ICE só com o livro importado. */
export function netOptions(book: Pick<CpBook, 'programs'>, kind: CpNetKind): CpNetOption[] {
  if (kind === 'ice')
    return book.programs
      .filter(({ data }) => data.ice && !demonicClass(data.class))
      .map(({ key, name, data }) => ({
        key,
        label: name,
        hint: `${data.class} · PER ${data.per} · SPD ${data.spd} · ATK ${data.atk} · DEF ${data.def} · REZ ${data.rez}`,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
  if (kind === 'demonio')
    return CP_DEMONS.map((key) => {
      const demon = cpDemons[key];
      return {
        key,
        label: demon.name,
        hint: `REZ ${demon.rez} · Interface ${demon.interface} · ${demon.actions} ações NET · Combate ${demon.combat}`,
      };
    });
  if (kind === 'controle')
    return CP_NODE_TARGETS.map((key) => {
      const target = nodeTarget(key);
      return {
        key,
        label: target.label,
        hint: `${cpDefenseTypes[target.type].label}. ${target.text}`,
      };
    });
  return [];
}

let sequence = 0;
export const newNetId = (): string => {
  sequence = (sequence + 1) % 1296;
  return `n${Date.now().toString(36)}${sequence.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
};
export const newNetFloor = (): CpNetFloor => ({ id: newNetId(), contents: [], notes: '' });

export interface CpNetContentInput {
  kind: CpNetKind;
  /** Senha, arquivo e nó de controle. */
  dv?: number | undefined;
  /** Black ICE e demônio: a chave; nó de controle: o que ele comanda. */
  key?: string | undefined;
  notes?: string | undefined;
}

/** Monta o conteúdo com os números do livro; `null` se a escolha não existe. */
export function netContent(
  book: Pick<CpBook, 'programs'>,
  input: CpNetContentInput,
  difficulty: CpNetDifficulty = 'padrao',
): CpNetContent | null {
  const common = { id: newNetId(), notes: input.notes ?? '' };
  const level = input.dv ?? cpNetDifficulties[difficulty].dv;
  let draft: unknown;
  if (input.kind === 'senha' || input.kind === 'arquivo')
    draft = { ...common, kind: input.kind, dv: level };
  else if (input.kind === 'controle')
    draft = {
      ...common,
      kind: 'controle',
      dv: level,
      target: input.key,
      hp: (cpNodeTargets as Record<string, NodeTarget>)[input.key ?? '']?.hp ?? 0,
    };
  else if (input.kind === 'demonio')
    draft = {
      ...common,
      kind: 'demonio',
      key: input.key,
      rez: (cpDemons as Record<string, { rez: number }>)[input.key ?? '']?.rez ?? 0,
    };
  else {
    const program = book.programs.find(
      ({ key, data }) => key === input.key && data.ice && !demonicClass(data.class),
    );
    if (!program) return null;
    const { data } = program;
    draft = {
      ...common,
      kind: 'ice',
      key: program.key,
      name: program.name,
      class: data.class,
      per: data.per,
      spd: data.spd,
      atk: data.atk,
      def: data.def,
      rez: data.rez,
      maxRez: data.rez,
      text: data.text,
      icon: data.icon,
    };
  }
  const parsed = contentSchema.safeParse(draft);
  return parsed.success ? parsed.data : null;
}

/** Vida máxima do conteúdo (REZ do Black ICE e do demônio, PV da defesa); 0 quando não tem. */
export const netMaxLife = (content: CpNetContent): number =>
  content.kind === 'ice'
    ? content.maxRez
    : content.kind === 'demonio'
      ? cpDemons[content.key].rez
      : content.kind === 'controle'
        ? (nodeTarget(content.target).hp ?? 0)
        : 0;
export const netLife = (content: CpNetContent): number =>
  content.kind === 'ice' || content.kind === 'demonio'
    ? content.rez
    : content.kind === 'controle'
      ? content.hp
      : 0;
/** Muda a vida de agora, entre 0 e a máxima. */
export function withNetLife(content: CpNetContent, value: number): CpNetContent {
  const life = Math.max(0, Math.min(netMaxLife(content), Math.trunc(value)));
  if (content.kind === 'ice' || content.kind === 'demonio') return { ...content, rez: life };
  return content.kind === 'controle' ? { ...content, hp: life } : content;
}
export const netContentTitle = (content: CpNetContent): string =>
  content.kind === 'ice'
    ? content.name
    : content.kind === 'demonio'
      ? cpDemons[content.key].name
      : content.kind === 'controle'
        ? `Nó de controle: ${nodeTarget(content.target).label}`
        : cpNetKinds[content.kind].label;

// --- Mudanças -----------------------------------------------------------------------------------

const mapPaths = (
  data: CpNetSystemData,
  change: (floors: CpNetFloor[]) => CpNetFloor[],
): CpNetSystemData => ({
  ...data,
  floors: change(data.floors),
  branches: data.branches.map((branch) => ({ ...branch, floors: change(branch.floors) })),
});
export const netFloors = (data: CpNetSystemData): CpNetFloor[] => [
  ...data.floors,
  ...data.branches.flatMap((branch) => branch.floors),
];

/** Andar novo no fim do caminho principal, ou do ramo `branchId`. */
export const addNetFloor = (
  data: CpNetSystemData,
  floor: CpNetFloor,
  branchId: string | null = null,
): CpNetSystemData =>
  branchId
    ? {
        ...data,
        branches: data.branches.map((branch) =>
          branch.id === branchId ? { ...branch, floors: [...branch.floors, floor] } : branch,
        ),
      }
    : { ...data, floors: [...data.floors, floor] };

export const updateNetFloor = (
  data: CpNetSystemData,
  floorId: string,
  change: (floor: CpNetFloor) => CpNetFloor,
): CpNetSystemData =>
  mapPaths(data, (floors) => floors.map((floor) => (floor.id === floorId ? change(floor) : floor)));

/** Tira o andar e os ramos que saem dele. */
export const removeNetFloor = (data: CpNetSystemData, floorId: string): CpNetSystemData => {
  const next = mapPaths(data, (floors) => floors.filter((floor) => floor.id !== floorId));
  return { ...next, branches: next.branches.filter((branch) => branch.from !== floorId) };
};

/** Sobe (−1) ou desce (1) o andar dentro do caminho em que está. */
export const moveNetFloor = (
  data: CpNetSystemData,
  floorId: string,
  step: -1 | 1,
): CpNetSystemData =>
  mapPaths(data, (floors) => {
    const from = floors.findIndex((floor) => floor.id === floorId);
    const to = from + step;
    if (from < 0 || to < 0 || to >= floors.length) return floors;
    const next = [...floors];
    [next[from], next[to]] = [next[to]!, next[from]!];
    return next;
  });

/** O livro só deixa ramificar depois do segundo andar do caminho principal. */
export const canBranchFrom = (data: CpNetSystemData, floorId: string): boolean =>
  data.floors.findIndex((floor) => floor.id === floorId) >= 1;
export const addNetBranch = (data: CpNetSystemData, floorId: string): CpNetSystemData =>
  canBranchFrom(data, floorId)
    ? {
        ...data,
        branches: [...data.branches, { id: newNetId(), from: floorId, floors: [newNetFloor()] }],
      }
    : data;
export const removeNetBranch = (data: CpNetSystemData, branchId: string): CpNetSystemData => ({
  ...data,
  branches: data.branches.filter((branch) => branch.id !== branchId),
});

export const addNetContent = (
  data: CpNetSystemData,
  floorId: string,
  content: CpNetContent,
): CpNetSystemData =>
  updateNetFloor(data, floorId, (floor) => ({ ...floor, contents: [...floor.contents, content] }));
export const updateNetContent = (
  data: CpNetSystemData,
  contentId: string,
  change: (content: CpNetContent) => CpNetContent,
): CpNetSystemData =>
  mapPaths(data, (floors) =>
    floors.map((floor) => ({
      ...floor,
      contents: floor.contents.map((item) => (item.id === contentId ? change(item) : item)),
    })),
  );
export const removeNetContent = (data: CpNetSystemData, contentId: string): CpNetSystemData =>
  mapPaths(data, (floors) =>
    floors.map((floor) => ({
      ...floor,
      contents: floor.contents.filter((item) => item.id !== contentId),
    })),
  );

/** O que foge da montagem do livro. São avisos: o mestre decide. */
export function netSystemIssues(data: CpNetSystemData): string[] {
  const floors = netFloors(data);
  const contents = floors.flatMap((floor) => floor.contents);
  const issues: string[] = [];
  if (floors.length < 3 || floors.length > 18)
    issues.push(`O livro monta sistemas de 3 a 18 andares; este tem ${floors.length}.`);
  const empty = floors.filter((floor) => !floor.contents.length).length;
  if (empty)
    issues.push(`${empty === 1 ? '1 andar está vazio' : `${empty} andares estão vazios`}.`);
  if (data.branches.some((branch) => !canBranchFrom(data, branch.from)))
    issues.push('Um ramo só pode sair do segundo andar em diante do caminho principal.');
  // O fundo é onde se deixa um vírus: precisa haver um caminho mais longo que os outros.
  const depths = [
    data.floors.length,
    ...data.branches.map(
      (branch) =>
        data.floors.findIndex((floor) => floor.id === branch.from) + 1 + branch.floors.length,
    ),
  ].sort((a, b) => b - a);
  if (depths.length > 1 && depths[0] === depths[1])
    issues.push(
      'Deixe um caminho mais longo que os outros: é no fundo dele que se instala um vírus.',
    );
  if (floors.some((floor) => floor.contents.filter((item) => item.kind === 'ice').length > 3))
    issues.push('O livro põe no máximo 3 Black ICE no mesmo andar.');
  const demons = contents.filter((item) => item.kind === 'demonio').length;
  if (demons > Math.floor(floors.length / 6))
    issues.push(
      `O livro permite 1 demônio a cada 6 andares: aqui cabem ${Math.floor(floors.length / 6)}, há ${demons}.`,
    );
  const nodes = contents.filter((item) => item.kind === 'controle');
  if (demons && !nodes.length)
    issues.push('Há demônio sem nó de controle: ele não tem o que comandar.');
  if (!demons && nodes.some((item) => nodeTarget(item.target).type === 'ativa'))
    issues.push('Drones precisam de um demônio no sistema para funcionar sozinhos.');
  return issues;
}

/** Resumo de uma linha para a lista: "5 andares · 2 Black ICE · 1 demônio". */
export function netSystemSummary(data: CpNetSystemData): string {
  const floors = netFloors(data);
  const total = (kind: CpNetKind) =>
    floors.reduce((sum, floor) => sum + floor.contents.filter((c) => c.kind === kind).length, 0);
  const part = (amount: number, one: string, many: string) =>
    amount ? [`${amount} ${amount === 1 ? one : many}`] : [];
  return [
    `${floors.length} ${floors.length === 1 ? 'andar' : 'andares'}`,
    ...part(data.branches.length, 'ramo', 'ramos'),
    ...part(total('senha'), 'senha', 'senhas'),
    ...part(total('arquivo'), 'arquivo', 'arquivos'),
    ...part(total('controle'), 'nó de controle', 'nós de controle'),
    ...part(total('ice'), 'Black ICE', 'Black ICE'),
    ...part(total('demonio'), 'demônio', 'demônios'),
  ].join(' · ');
}

/** Caminhos para a tela, com o nome de cada andar: "Andar 3" e, no ramo que sai dele, "Ramo A, andar 4". */
export interface CpNetPath {
  id: string | null;
  title: string;
  from: string | null;
  floors: { floor: CpNetFloor; label: string }[];
}
export function netPaths(data: CpNetSystemData): CpNetPath[] {
  return [
    {
      id: null,
      title: 'Caminho principal',
      from: null,
      floors: data.floors.map((floor, index) => ({ floor, label: `Andar ${index + 1}` })),
    },
    ...data.branches.map((branch, number) => {
      const start = data.floors.findIndex((floor) => floor.id === branch.from) + 1;
      const letter = String.fromCharCode(65 + number);
      return {
        id: branch.id,
        title: `Ramo ${letter}, que sai do andar ${start}`,
        from: branch.from,
        floors: branch.floors.map((floor, index) => ({
          floor,
          label: `Ramo ${letter}, andar ${start + index + 1}`,
        })),
      };
    }),
  ];
}
