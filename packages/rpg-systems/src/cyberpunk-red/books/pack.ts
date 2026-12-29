/**
 * Pacote de livro do Cyberpunk RED (`codexveil.cyberpunk-red.book`), gerado do exemplar do usuário
 * por `scripts/books/cyberpunk_red.py` e importado em "Meus livros". Nada do conteúdo fica no
 * código do app; aqui só os esquemas que validam o pacote e o índice que a criação usa.
 */
import { z } from 'zod';
import { CP_CYBERWARE_GROUPS, CP_GEAR_TYPES, CP_ROLES, CP_SKILL_KEYS, CP_STATS } from '../data';

export const CYBERPUNK_BOOK_PACK_FORMAT = 'codexveil.cyberpunk-red.book';
export const CYBERPUNK_BOOK_PACK_VERSION = 1;

/** Tipos de entrada (os nomes coincidem com `book_entries.kind`). */
export const CYBERPUNK_BOOK_ENTRY_KINDS = [
  'section',
  'cp_role',
  'cp_gear',
  'cp_cyberware',
  'cp_program',
  'cp_injury',
  'cp_lifepath',
  'cp_table',
  'cp_gm',
] as const;
export type CyberpunkBookEntryKind = (typeof CYBERPUNK_BOOK_ENTRY_KINDS)[number];

export const cyberpunkBookEntryKindLabels: Record<
  CyberpunkBookEntryKind,
  { one: string; many: string }
> = {
  section: { one: 'Texto', many: 'Texto' },
  cp_role: { one: 'Papel', many: 'Papéis' },
  cp_gear: { one: 'Equipamento', many: 'Equipamento' },
  cp_cyberware: { one: 'Cyberware', many: 'Cyberware' },
  cp_program: { one: 'Programa', many: 'Programas' },
  cp_injury: { one: 'Lesão crítica', many: 'Lesões críticas' },
  cp_lifepath: { one: 'Lifepath', many: 'Lifepath' },
  cp_table: { one: 'Tabela', many: 'Tabelas' },
  cp_gm: { one: 'Texto do mestre', many: 'Texto do mestre' },
};

/** Tipos que os jogadores consultam (o capítulo de condução do jogo é do mestre). */
export const CYBERPUNK_PLAYER_BOOK_KINDS = [
  'cp_role',
  'cp_gear',
  'cp_cyberware',
  'cp_program',
  'cp_injury',
  'cp_lifepath',
  'cp_table',
] as const satisfies readonly CyberpunkBookEntryKind[];

const text = (max: number) => z.string().trim().max(max).default('');
const page = z.number().int().min(0).max(1000).default(0);
const count = (max: number) => z.number().int().min(0).max(max).default(0);

export const cpSectionSchema = z.object({
  chapter: text(160),
  order: count(100000),
  page,
  body: text(60000),
});

export const cpWeaponSchema = z.object({
  mode: z.enum(['melee', 'ranged']),
  skill: z.enum(CP_SKILL_KEYS),
  damage: z
    .string()
    .trim()
    .regex(/^\d{1,2}d6$/),
  magazine: count(999),
  /** Capacidade com carregador padrão, estendido e tambor. */
  magazines: z.array(z.number().int().min(0).max(999)).max(3).default([]),
  ammo: text(80),
  rof: z.number().int().min(1).max(4).default(1),
  hands: z.number().int().min(1).max(2).default(1),
  conceal: z.boolean().default(false),
  autofire: count(10),
  suppressive: z.boolean().default(false),
  /** Linha da tabela de alcance. */
  range: text(20),
});
export type CpWeaponData = z.output<typeof cpWeaponSchema>;

export const cpGearSchema = z.object({
  type: z.enum(CP_GEAR_TYPES),
  cost: count(10_000_000),
  text: text(4000),
  page,
  exotic: z.boolean().optional(),
  style: text(80).optional(),
  slots: count(10).optional(),
  sdp: count(10000).optional(),
  weapon: cpWeaponSchema.optional(),
  armor: z.object({ sp: count(40), penalty: count(10), hp: count(200) }).optional(),
});

export const cpCyberwareSchema = z.object({
  group: z.enum(CP_CYBERWARE_GROUPS),
  install: z.enum(['', 'loja', 'clinica', 'hospital']).default(''),
  cost: count(1_000_000),
  costMax: count(1_000_000),
  /** Perda fixa usada na criação; em jogo rola-se `dice` ("1d6/2" arredonda para cima). */
  humanity: count(100),
  /** Na leitura do jogador o banco troca o valor por este aviso: houve custo, sem dizer quanto. */
  costsHumanity: z.boolean().optional(),
  dice: text(20),
  text: text(4000),
  page,
  /** Slots que a peça oferece e ocupa; `base` é a chave da peça em que ela se encaixa. */
  gives: count(20),
  uses: count(20),
  base: text(80),
  paired: z.boolean().default(false),
  /** Pode ir num membro de carne, como peça única. */
  flesh: z.boolean().default(false),
  weapon: cpWeaponSchema.optional(),
});

export const cpProgramSchema = z.object({
  class: text(80),
  ice: z.boolean().default(false),
  slots: z.number().int().min(0).max(9).default(1),
  per: count(40),
  spd: count(40),
  atk: count(40),
  def: count(40),
  rez: count(200),
  cost: count(1_000_000),
  text: text(4000),
  icon: text(1000),
  page,
});

export const cpInjurySchema = z.object({
  location: z.enum(['body', 'head']),
  roll: z.number().int().min(2).max(12),
  text: text(2000),
  quickFix: text(300),
  treatment: text(300),
  page,
});

export const cpLifepathSchema = z.object({
  scope: z.enum(['geral', ...CP_ROLES]),
  order: count(1000),
  die: z.number().int().min(2).max(100),
  page,
  columns: z.array(z.string().trim().max(160)).max(6).default([]),
  options: z
    .array(
      z.object({ min: z.number().int().min(1), max: z.number().int().min(1), text: text(700) }),
    )
    .min(1)
    .max(100),
});

export const cpTableSchema = z.object({
  page,
  /** Limite superior de cada faixa, em metros. */
  columns: z.array(z.number().int().min(0)).max(20),
  rows: z
    .array(
      z.object({
        key: text(20),
        label: text(120),
        values: z.array(z.number().int().nullable()).max(20),
      }),
    )
    .max(60),
});

const packageOption = z.object({
  name: z.string().trim().min(1).max(200),
  kind: z.enum(['cp_gear', 'cp_cyberware', 'cp_program']),
  key: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(1).max(1000).default(1),
  slot: z.enum(['body', 'head']).optional(),
});
export type CpPackageOption = z.output<typeof packageOption>;
/** Cada item do pacote é uma escolha entre uma ou mais opções ("isto ou aquilo"). */
const packageChoices = z.array(z.array(packageOption).min(1).max(6)).max(60).default([]);

export const cpRoleSchema = z.object({
  order: count(100),
  page,
  /** Dez modelos de STATs, na ordem de `CP_STATS`. */
  stats: z.array(z.array(z.number().int().min(1).max(10)).length(CP_STATS.length)).length(10),
  skills: z
    .array(
      z.object({
        skill: z.enum(CP_SKILL_KEYS),
        level: z.number().int().min(0).max(10),
        specialty: text(80),
      }),
    )
    .max(40),
  weapons: packageChoices,
  gear: packageChoices,
  cyberware: packageChoices,
  humanityLoss: count(100),
  ability: text(40000),
});

export const cyberpunkBookEntryDataSchemas = {
  section: cpSectionSchema,
  cp_role: cpRoleSchema,
  cp_gear: cpGearSchema,
  cp_cyberware: cpCyberwareSchema,
  cp_program: cpProgramSchema,
  cp_injury: cpInjurySchema,
  cp_lifepath: cpLifepathSchema,
  cp_table: cpTableSchema,
  cp_gm: cpSectionSchema,
} as const satisfies Record<CyberpunkBookEntryKind, z.ZodType>;

export type CyberpunkBookEntryData<K extends CyberpunkBookEntryKind> = z.output<
  (typeof cyberpunkBookEntryDataSchemas)[K]
>;
export interface CyberpunkBookEntry<K extends CyberpunkBookEntryKind = CyberpunkBookEntryKind> {
  kind: K;
  key: string;
  name: string;
  data: CyberpunkBookEntryData<K>;
}

const bookKey = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use só letras minúsculas, números e hífens.');

export const cyberpunkBookInfoSchema = z.object({
  id: bookKey,
  name: z.string().trim().min(1).max(120),
  category: z.enum(['core', 'player', 'monsters', 'gm', 'setting', 'adventure']),
  edition: text(40),
  origin: text(300),
});

export interface CyberpunkBookPack {
  format: typeof CYBERPUNK_BOOK_PACK_FORMAT;
  version: typeof CYBERPUNK_BOOK_PACK_VERSION;
  book: z.output<typeof cyberpunkBookInfoSchema>;
  entries: CyberpunkBookEntry[];
}

export const CYBERPUNK_MAX_BOOK_ENTRIES = 3000;

/** Valida um pacote; entradas inválidas ficam de fora e voltam em `issues`. */
export function parseCyberpunkBookPack(input: unknown): {
  pack: CyberpunkBookPack;
  issues: { index: number; kind?: string; key?: string; message: string }[];
} {
  const header = z
    .object({
      format: z.literal(CYBERPUNK_BOOK_PACK_FORMAT, {
        error: 'Este arquivo não é um pacote de livro do Cyberpunk RED.',
      }),
      version: z.literal(CYBERPUNK_BOOK_PACK_VERSION, { error: 'Versão de pacote não suportada.' }),
      book: cyberpunkBookInfoSchema,
      entries: z.array(z.unknown()).max(CYBERPUNK_MAX_BOOK_ENTRIES),
    })
    .parse(input);
  const raw = z.object({
    kind: z.enum(CYBERPUNK_BOOK_ENTRY_KINDS),
    key: bookKey,
    name: z.string().trim().min(1).max(200),
    data: z.unknown(),
  });
  const issues: { index: number; kind?: string; key?: string; message: string }[] = [];
  const entries: CyberpunkBookEntry[] = [];
  const seen = new Set<string>();
  header.entries.forEach((item, index) => {
    const base = raw.safeParse(item);
    if (!base.success) {
      issues.push({ index, message: base.error.issues[0]?.message ?? 'Entrada inválida.' });
      return;
    }
    const { kind, key, name } = base.data;
    if (seen.has(`${kind}:${key}`)) {
      issues.push({ index, kind, key, message: 'Entrada repetida.' });
      return;
    }
    const data = cyberpunkBookEntryDataSchemas[kind].safeParse(base.data.data);
    if (!data.success) {
      const issue = data.error.issues[0];
      issues.push({
        index,
        kind,
        key,
        message: `${issue?.path.join('.') || 'dados'}: ${issue?.message ?? 'inválido'}`,
      });
      return;
    }
    seen.add(`${kind}:${key}`);
    entries.push({ kind, key, name, data: data.data });
  });
  return {
    pack: {
      format: CYBERPUNK_BOOK_PACK_FORMAT,
      version: CYBERPUNK_BOOK_PACK_VERSION,
      book: header.book,
      entries,
    },
    issues,
  };
}

/** Lê o conteúdo salvo no banco sem lançar: `null` se a entrada não for válida. */
export function safeCyberpunkBookEntryData<K extends CyberpunkBookEntryKind>(
  kind: K,
  data: unknown,
): CyberpunkBookEntryData<K> | null {
  const parsed = cyberpunkBookEntryDataSchemas[kind].safeParse(data);
  return parsed.success ? (parsed.data as CyberpunkBookEntryData<K>) : null;
}

export interface CpBookItem<K extends CyberpunkBookEntryKind> {
  key: string;
  name: string;
  data: CyberpunkBookEntryData<K>;
}
/** O livro indexado por tipo, como a criação e a ficha usam. */
export interface CpBook {
  roles: CpBookItem<'cp_role'>[];
  gear: CpBookItem<'cp_gear'>[];
  cyberware: CpBookItem<'cp_cyberware'>[];
  programs: CpBookItem<'cp_program'>[];
  injuries: CpBookItem<'cp_injury'>[];
  lifepath: CpBookItem<'cp_lifepath'>[];
  tables: CpBookItem<'cp_table'>[];
}

/**
 * Erros do PDF e nomes que vieram em inglês, corrigidos na leitura para valer também nos livros já
 * importados (o extrator corrige os mesmos na geração).
 */
const BOOK_TEXT_FIXES: readonly (readonly [RegExp, string])[] = [
  [/Cybeolho/g, 'Cyberolho'],
  [/\bSdispositivo\b/g, 'Dispositivo'],
  [/Guangue/g, 'Gangue'],
  [/Que Tpos/g, 'Que Tipos'],
  [
    /Bolsa feminina Elegante \(sem-teto, irregular, Vagrant\)/g,
    'Mendigo Chique (sem-teto, esfarrapado, andarilho)',
  ],
  [/\bTattoos\b/g, 'Tatuagens'],
  [/FAmigável/g, 'Amigável'],
  // Nomes das origens culturais: os mesmos da lista sem livro (CP_CULTURES).
  [/^America do Norte(?= ·)/g, 'América do Norte'],
  [/^Oeste Europeu(?= ·)/g, 'Europa Ocidental'],
  [/^Leste Europeu(?= ·)/g, 'Europa Oriental'],
  [/^Médio Oriente\/Norte-Africano(?= ·)/g, 'Oriente Médio/Norte da África'],
  [/^Africa Sub-Sahariana(?= ·)/g, 'África Subsaariana'],
  [/^Sul da Asia(?= ·)/g, 'Sul da Ásia'],
  [/^Sudeste da Asia(?= ·)/g, 'Sudeste da Ásia'],
  [/^Leste da Asia(?= ·)/g, 'Leste da Ásia'],
  // Nomes de peças e estilos sem acento no exemplar.
  [/\bArma a Dist[aâ]ncia\b/g, 'Arma à Distância'],
  [/\bMicro Video\b/g, 'Micro Vídeo'],
  [/\bBohemio\b/g, 'Boêmio'],
  [/\bAsia Pop\b/g, 'Ásia Pop'],
];
const LANGUAGES: Readonly<Record<string, string>> = {
  'Cantonese Chinese': 'Cantonês',
  'Mandarin Chinese': 'Mandarim',
  Chinese: 'Chinês',
  Creole: 'Crioulo',
  English: 'Inglês',
  French: 'Francês',
  Spanish: 'Espanhol',
  German: 'Alemão',
  Mayan: 'Maia',
  Portuguese: 'Português',
  Quechua: 'Quíchua',
  Dutch: 'Holandês',
  Italian: 'Italiano',
  Norwegian: 'Norueguês',
  Finnish: 'Finlandês',
  Polish: 'Polonês',
  Romanian: 'Romeno',
  Russian: 'Russo',
  Ukrainian: 'Ucraniano',
  Arabic: 'Árabe',
  Berber: 'Berbere',
  Farsi: 'Persa',
  Hebrew: 'Hebraico',
  Turkish: 'Turco',
  Swahili: 'Suaíli',
  Yoruba: 'Iorubá',
  Nepali: 'Nepalês',
  Sinhalese: 'Cingalês',
  Tamil: 'Tâmil',
  Burmese: 'Birmanês',
  Indonesian: 'Indonésio',
  Malayan: 'Malaio',
  Vietnamese: 'Vietnamita',
  Japanese: 'Japonês',
  Korean: 'Coreano',
  Mongolian: 'Mongol',
  Hawaiian: 'Havaiano',
  Tahitian: 'Taitiano',
  Hausa: 'Hauçá',
  Maori: 'Maori',
  Filipino: 'Filipino',
  Khmer: 'Khmer',
  Bengali: 'Bengali',
};
const LANGUAGE_PATTERN = new RegExp(`\\b(${Object.keys(LANGUAGES).join('|')})\\b`, 'g');
export function fixCpBookText(text: string): string {
  let out = text;
  for (const [wrong, right] of BOOK_TEXT_FIXES) out = out.replace(wrong, right);
  return out.replace(LANGUAGE_PATTERN, (name) => LANGUAGES[name] ?? name);
}
/**
 * Itens cuja descrição veio em inglês no exemplar: troca por uma descrição nossa, em português,
 * só enquanto o texto do pacote continuar em inglês (um pacote corrigido passa a valer sozinho).
 */
const ENGLISH_TEXT_OVERRIDES: Readonly<Record<string, string>> = {
  'fio-metalico-emp':
    'Moda: fios de metal implantados logo abaixo da pele formam linhas prateadas pelo corpo, como um circuito.',
  'weapon-micro-ondas':
    'Pistola muito pesada que dispara micro-ondas: desliga o cyberware e os eletrônicos que o alvo carrega.',
  'lifestyle-kibble':
    'A comida mais barata que existe, ração de sabor horrível. Lazer quase nenhum: um filme ou uma braindance por mês.',
  'lifestyle-generic-prepak':
    'Comida pronta genérica, bem melhor que ração. Dá para sair num bar bom no fim de semana.',
  'lifestyle-good-prepak':
    'Comida pronta boa, do nível de um restaurante comum: ainda artificial, mas quase igual à de verdade.',
  'lifestyle-fresh-food':
    'Comida de verdade, fresca. Sobra para pequenos luxos, como um quarto de hotel quando estiver longe de casa.',
};
const LOOKS_ENGLISH = /\b(the|that|you|your|which|across)\b/i;

/** Texto de um item (também o copiado numa peça já instalada), com as correções de leitura. */
export function fixCpItemText(key: string, text: string): string {
  const override = ENGLISH_TEXT_OVERRIDES[key];
  return override && LOOKS_ENGLISH.test(text) ? override : fixCpBookText(text);
}

function fixEntryText(kind: CyberpunkBookEntryKind, data: unknown, key = ''): unknown {
  if (kind === 'cp_lifepath') {
    const table = data as { options?: { text: string }[] };
    return {
      ...table,
      options: table.options?.map((option) => ({ ...option, text: fixCpBookText(option.text) })),
    };
  }
  if (kind === 'cp_cyberware' || kind === 'cp_gear') {
    const item = data as { text?: string };
    if (typeof item.text !== 'string') return data;
    return { ...item, text: fixCpItemText(key, item.text) };
  }
  return data;
}

/** Monta o índice a partir das entradas lidas do banco (ignora as inválidas e as repetidas). */
export function buildCpBook(
  entries: readonly { kind: string; key: string; name: string; data: unknown }[],
): CpBook {
  const pick = <K extends CyberpunkBookEntryKind>(kind: K): CpBookItem<K>[] => {
    const seen = new Set<string>();
    return entries.flatMap((entry) => {
      if (entry.kind !== kind || seen.has(entry.key)) return [];
      const data = safeCyberpunkBookEntryData(kind, entry.data);
      if (!data) return [];
      seen.add(entry.key);
      return [
        {
          key: entry.key,
          name: fixCpBookText(entry.name),
          data: fixEntryText(kind, data, entry.key) as typeof data,
        },
      ];
    });
  };
  return {
    roles: pick('cp_role').sort((a, b) => a.data.order - b.data.order),
    gear: pick('cp_gear'),
    cyberware: pick('cp_cyberware'),
    programs: pick('cp_program'),
    injuries: pick('cp_injury'),
    lifepath: pick('cp_lifepath').sort((a, b) => a.data.order - b.data.order),
    tables: pick('cp_table'),
  };
}

/** A criação só abre com os papéis, o equipamento e o cyberware do livro. */
export const isCpBookReady = (book: CpBook) =>
  book.roles.length > 0 && book.gear.length > 0 && book.cyberware.length > 0;
