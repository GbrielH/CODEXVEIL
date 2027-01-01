/**
 * Criação de personagem do Cyberpunk RED (p. 73-118 do livro impresso): os três métodos, o pacote
 * inicial e as compras. O site e o app usam as mesmas funções; modelos, itens e preços vêm do
 * pacote importado.
 */
import type { CpBook, CpPackageOption } from './books/pack';
import { canBeMedical } from './effects';
import {
  CP_SKILLS,
  CP_STATS,
  cpCyberwareGroupLabels,
  cpGearTypeLabels,
  cpMethodLabels,
  cpStatLabels,
  findCpSkill,
  CP_CREATION,
  type CpMethod,
  type CpRole,
  type CpStat,
} from './data';
import {
  cyberwareIssues,
  deckLoad,
  installCyberware,
  cyberwareLimb,
  limbSideLabel,
  qualityCost,
  roleAbilityIssues,
  roleRank,
  weaponFromBook,
  type CpLimb,
  type CpSide,
} from './rules';
import {
  CP_CULTURES,
  abilityBudget,
  cpCultures,
  cultureIssues,
  cultureLanguages,
  isCultureTable,
  isLookLifepathTable,
  isOptionalLifepathTable,
  lifepathLabel,
  roleNotesText,
  splitCulture,
  vehicleRoomOptions,
  vehicleRoomRule,
  vehicleRooms,
  vehicleRoomsLabel,
} from './help';
import { CP_MAX_VEHICLES, createDefaultCyberpunkSheet, type CyberpunkSheet } from './sheet';
import { newVehicle } from './vehicles';

/** Pontos de STAT por categoria de personagem (p. 78). */
export const CP_STAT_POINT_OPTIONS = [
  { points: 50, label: 'Personagem coadjuvante' },
  { points: 62, label: 'Personagem iniciante' },
  { points: 70, label: 'Coadjuvante maior' },
  { points: 75, label: 'Herói menor' },
  { points: 80, label: 'Herói maior' },
] as const;

export const CP_STREET_LANGUAGE = 'Linguagem de Rua';
export const CP_HOME = 'Sua Casa';

/** Calibres vendidos: a munição comum vem em lotes de 10; granadas e mísseis, por unidade. */
export const CP_CALIBERS = [
  { name: 'Pistola Média', lot: 10 },
  { name: 'Pistola Pesada', lot: 10 },
  { name: 'Pistola Muito Pesada', lot: 10 },
  { name: 'Rifle', lot: 10 },
  { name: 'Balote', lot: 10 },
  { name: 'Cartucho de Espingarda', lot: 10 },
  { name: 'Flecha', lot: 10 },
  { name: 'Granada', lot: 1 },
  { name: 'Míssil', lot: 1 },
] as const;

export interface CpCartLine {
  kind: 'cp_gear' | 'cp_cyberware' | 'cp_program';
  key: string;
  quantity: number;
  /** Local da armadura (`body`/`head`), calibre da munição ou perícia do Chip de Habilidade. */
  detail?: string;
  /** `id` da peça instalada em que a opção entra (compra feita por um espaço dela). */
  host?: string;
  /** Prótese de classe médica (p. 227): vem no tratamento, sem preço e sem Humanidade. */
  grade?: 'comum' | 'medica';
}

type SkillEntry = CyberpunkSheet['skills'][number];

export interface CpCreation {
  method: CpMethod;
  role: CpRole | null;
  /** Linha do modelo (0 a 9) de cada STAT; o Rato de Rua usa a mesma em todos. `-1`: falta. */
  rows: number[];
  /** STATs comprados no Pacote Completo. */
  stats: Record<CpStat, number>;
  skills: SkillEntry[];
  /** Idioma da origem cultural: 4 níveis de graça. */
  language: string;
  origin: string;
  picks: { weapons: number[]; gear: number[]; cyberware: number[] };
  cart: CpCartLine[];
  abilities: Pick<CyberpunkSheet['abilities'], 'solo' | 'tech' | 'medtech'>;
  /** Opção escolhida ou sorteada em cada tabela do lifepath (chave da tabela → índice). */
  lifepath: Record<string, number>;
  /** Resposta escrita à mão (vale no lugar da opção sorteada; a origem cultural é só lista). */
  lifepathText?: Record<string, string>;
  identity: { age: string; appearance: string; personality: string; backstory: string };
  /** Campos guiados da habilidade do papel (equipe, contatos, veículo…); vão para `abilities.notes`. */
  roleNotes?: Record<string, string>;
  /**
   * Só na ficha de NPC do mestre: posto do papel (1 a 10) e dinheiro com que ele aparece. As
   * compras do NPC não gastam dinheiro nem têm limite.
   */
  npc?: { rank: number; money: number };
}

/** Limites da ficha de NPC: os da própria ficha, não os de personagem inicial. */
export const CP_NPC_LIMITS = { statMin: 1, statMax: 14, skillMax: 10, rankMax: 10 } as const;
/** Ponto de partida do NPC: monta à mão, no posto 4 e com pouco dinheiro no bolso. */
export const createCpNpcCreation = (): CpCreation => ({
  ...createCpCreation('completo'),
  npc: { rank: CP_CREATION.roleRank, money: 100 },
});

export function basicSkills(): SkillEntry[] {
  return CP_SKILLS.filter((item) => item.basic).map((item) => ({
    skill: item.key,
    level: CP_CREATION.skillMin,
    specialty: defaultSpecialty(item.key),
  }));
}
const defaultSpecialty = (key: string) =>
  key === 'language' ? CP_STREET_LANGUAGE : key === 'local-expert' ? CP_HOME : '';

export function createCpCreation(method: CpMethod = 'rato'): CpCreation {
  const empty = createDefaultCyberpunkSheet();
  return {
    method,
    role: null,
    rows: CP_STATS.map(() => -1),
    stats: Object.fromEntries(CP_STATS.map((key) => [key, 6])) as Record<CpStat, number>,
    skills: basicSkills(),
    language: '',
    origin: '',
    picks: { weapons: [], gear: [], cyberware: [] },
    cart: [],
    abilities: {
      solo: empty.abilities.solo,
      tech: empty.abilities.tech,
      medtech: empty.abilities.medtech,
    },
    lifepath: {},
    identity: { age: '', appearance: '', personality: '', backstory: '' },
    roleNotes: {},
  };
}

export const findRole = (book: CpBook, role: CpRole | null) =>
  book.roles.find((item) => item.key === role);

/** Troca método ou papel recomeçando o que depende deles (modelo, perícias, pacote e compras). */
export function chooseBasis(
  creation: CpCreation,
  book: CpBook,
  basis: { method?: CpMethod; role?: CpRole },
): CpCreation {
  const method = basis.method ?? creation.method;
  const role = basis.role ?? creation.role;
  const fresh = createCpCreation(method);
  const template = findRole(book, role);
  const skills =
    method === 'completo' || !template
      ? basicSkills()
      : template.data.skills.map((item) => ({
          skill: item.skill,
          specialty: item.specialty,
          level: method === 'rato' ? item.level : CP_CREATION.skillMin,
        }));
  return {
    ...fresh,
    role,
    skills,
    ...(creation.npc ? { npc: creation.npc } : {}),
    language: creation.language,
    origin: creation.origin,
    identity: creation.identity,
    lifepath: Object.fromEntries(
      Object.entries(creation.lifepath).filter(([key]) => {
        const scope = book.lifepath.find((item) => item.key === key)?.data.scope;
        return scope === 'geral' || scope === role;
      }),
    ),
    lifepathText: Object.fromEntries(
      Object.entries(creation.lifepathText ?? {}).filter(([key]) => {
        const scope = book.lifepath.find((item) => item.key === key)?.data.scope;
        return scope === 'geral' || scope === role;
      }),
    ),
  };
}

export function creationStats(creation: CpCreation, book: CpBook): Record<CpStat, number> {
  if (creation.method === 'completo') return creation.stats;
  const table = findRole(book, creation.role)?.data.stats;
  return Object.fromEntries(
    CP_STATS.map((key, column) => {
      const row = creation.method === 'rato' ? creation.rows[0]! : creation.rows[column]!;
      return [key, table?.[row]?.[column] ?? 0];
    }),
  ) as Record<CpStat, number>;
}

export const statPointsSpent = (stats: Record<CpStat, number>): number =>
  CP_STATS.reduce((total, key) => total + stats[key], 0);

/** Pontos de perícia: cada nível custa 1, ou 2 nas perícias (x2). */
export const skillPointsSpent = (skills: readonly SkillEntry[]): number =>
  skills.reduce((total, item) => total + item.level * (findCpSkill(item.skill)?.double ? 2 : 1), 0);

// --- Compras --------------------------------------------------------------------------------------

export interface CpOffer {
  kind: CpCartLine['kind'];
  key: string;
  name: string;
  cost: number;
  fashion: boolean;
}

/** Preço de uma unidade de compra (peças em par custam duas). */
export function findOffer(book: CpBook, line: Pick<CpCartLine, 'kind' | 'key'>): CpOffer | null {
  if (line.kind === 'cp_gear') {
    const item = book.gear.find((entry) => entry.key === line.key);
    return (
      (item && {
        kind: line.kind,
        key: item.key,
        name: item.name,
        cost: item.data.cost,
        fashion: item.data.type === 'fashion',
      }) ??
      null
    );
  }
  if (line.kind === 'cp_cyberware') {
    const item = book.cyberware.find((entry) => entry.key === line.key);
    return (
      (item && {
        kind: line.kind,
        key: item.key,
        name: item.name,
        cost: item.data.cost * (item.data.paired ? 2 : 1),
        fashion: item.data.group === 'fashionware',
      }) ??
      null
    );
  }
  const item = book.programs.find((entry) => entry.key === line.key);
  return (
    (item && {
      kind: line.kind,
      key: item.key,
      name: item.name,
      cost: item.data.cost,
      fashion: false,
    }) ??
    null
  );
}

/** O Chip de Habilidade custa mais quando a perícia é (x2). */
export function lineCost(book: CpBook, line: CpCartLine): number {
  const offer = findOffer(book, line);
  if (!offer || line.grade === 'medica') return 0;
  const chip = line.kind === 'cp_cyberware' && findCpSkill(line.detail ?? '')?.double;
  const max = chip ? book.cyberware.find((item) => item.key === line.key)?.data.costMax : 0;
  const pair = line.kind === 'cp_cyberware' && line.detail === 'par' ? 2 : 1;
  const gear = line.kind === 'cp_gear' && book.gear.find((item) => item.key === line.key);
  if (gear && gear.key === CP_DECK_ITEM)
    return qualityCost(offer.cost, deckModel(line.detail).quality) * line.quantity;
  const rooms =
    gear && gear.data.type === 'vehicle' ? vehicleRooms(gear.data.text, line.detail) : 1;
  return Math.max(offer.cost, max ?? 0) * line.quantity * pair * rooms;
}

export interface CpBudget {
  total: number;
  fashion: number;
  spent: number;
  fashionSpent: number;
  /** Sobra que fica com o personagem (a verba de moda não usada se perde). */
  left: number;
}
export function creationBudget(creation: CpCreation, book: CpBook): CpBudget {
  if (creation.npc) {
    const { money } = creation.npc;
    return { total: money, fashion: 0, spent: 0, fashionSpent: 0, left: money };
  }
  const complete = creation.method === 'completo';
  const total = complete ? CP_CREATION.completeMoney : CP_CREATION.packageMoney;
  const fashion = complete ? CP_CREATION.fashionMoney : 0;
  let spent = 0;
  let style = 0;
  for (const line of creation.cart) {
    const cost = lineCost(book, line);
    if (findOffer(book, line)?.fashion) style += cost;
    else spent += cost;
  }
  const fashionSpent = Math.min(style, fashion);
  spent += style - fashionSpent;
  return { total, fashion, spent, fashionSpent, left: total - spent };
}

/** Bases primeiro (Link Neural, Cyberolho…), depois o soquete e por fim as opções. */
const installOrder = (book: CpBook, key: string) => {
  const data = book.cyberware.find((item) => item.key === key)?.data;
  return !data?.base ? 0 : key === 'soquete-para-chipware' ? 1 : 2;
};

/**
 * Coloca um item do livro na ficha: arma, armadura, deck, programa, cyberware ou inventário.
 * Não mexe no dinheiro. `humanity` troca a perda fixa da criação pela rolada em jogo.
 */
export function acquireItem(
  sheet: CyberpunkSheet,
  book: CpBook,
  line: CpCartLine & { name?: string },
  options: { humanity?: number; dice?: string } = {},
): CyberpunkSheet {
  if (line.kind === 'cp_cyberware') {
    const item = book.cyberware.find((entry) => entry.key === line.key);
    if (!item) return sheet;
    let next = sheet;
    // "par" compra os dois lados de uma vez (dois braços, duas pernas, dois olhos).
    const where = parseSideDetail(line.detail);
    const pair = where.pair && cyberwareLimb({ key: item.key, ...item.data }) !== '';
    const pieces = line.quantity * (item.data.paired || pair ? 2 : 1);
    for (let index = 0; index < pieces; index += 1)
      next = installCyberware(next, item, options.humanity ?? item.data.humanity, {
        skill: item.key === 'chip-de-habilidade' ? line.detail : '',
        book,
        ...(line.host ? { host: line.host } : {}),
        ...(line.grade && canBeMedical(item.key) ? { grade: line.grade } : {}),
        ...(options.dice ? { dice: options.dice } : {}),
        ...(where.limb ? { limb: where.limb } : {}),
        ...(where.side
          ? { side: where.side }
          : pair || item.data.paired
            ? { side: index % 2 ? 'esquerdo' : 'direito' }
            : {}),
      });
    const deck = /^cyberdeck/.test(item.key) && !next.netrunning.deckSlots;
    return deck ? withDeck(next, { key: item.key, name: item.name, slots: 7 }) : next;
  }
  if (line.kind === 'cp_program') {
    const item = book.programs.find((entry) => entry.key === line.key);
    if (!item) return sheet;
    const program = {
      key: item.key,
      name: item.name,
      class: item.data.class,
      slots: item.data.slots,
      atk: item.data.atk,
      def: item.data.def,
      rez: item.data.rez,
      maxRez: item.data.rez,
      active: false,
      text: item.data.text.slice(0, 2000),
    };
    return {
      ...sheet,
      netrunning: {
        ...sheet.netrunning,
        programs: [
          ...sheet.netrunning.programs,
          ...Array.from({ length: line.quantity }, () => program),
        ],
      },
    };
  }
  const item = book.gear.find((entry) => entry.key === line.key);
  if (!item) return sheet;
  const { data } = item;
  let next = sheet;
  let left = line.quantity;
  const weapon = data.type === 'weapon' ? weaponFromBook(item) : null;
  if (weapon)
    return {
      ...next,
      weapons: [...next.weapons, ...Array.from({ length: line.quantity }, () => weapon)],
    };
  if (data.type === 'armor' && data.armor) {
    const { sp, penalty, hp } = data.armor;
    if (hp > 0) {
      if (!next.armor.shield) {
        next = { ...next, armor: { ...next.armor, shield: { name: item.name, hp, maxHp: hp } } };
        left -= 1;
      }
    } else {
      const slot =
        line.detail === 'head' || line.detail === 'body'
          ? line.detail
          : next.armor.body
            ? 'head'
            : 'body';
      if (!next.armor[slot]) {
        next = {
          ...next,
          armor: { ...next.armor, [slot]: { name: item.name, sp, maxSp: sp, penalty } },
        };
        left -= 1;
      }
    }
  }
  if (data.type === 'vehicle') {
    const room = Math.min(line.quantity, CP_MAX_VEHICLES - sheet.vehicles.length);
    const rooms = vehicleRooms(data.text, line.detail);
    const cost = Math.max(0, Math.trunc(data.cost || 0)) * rooms;
    const notes = vehicleRoomRule(data.text)
      ? `Tem ${vehicleRoomsLabel(data.text, rooms)}. ${data.text}`
      : data.text;
    return {
      ...sheet,
      vehicles: [
        ...sheet.vehicles,
        ...Array.from({ length: Math.max(0, room) }, () =>
          newVehicle({ key: item.key, name: item.name, cost, notes }),
        ),
      ],
    };
  }
  const deck = item.key === CP_DECK_ITEM ? deckModel(line.detail) : null;
  if (deck && left > 0 && !next.netrunning.deckSlots) {
    next = withDeck(next, deck);
    left -= 1;
  }
  if (left <= 0) return next;
  const caliber = CP_CALIBERS.find((entry) => entry.name === line.detail);
  const name =
    deck?.name ??
    line.name ??
    (caliber && data.type === 'ammo' ? `${item.name} (${caliber.name})` : item.name);
  const quantity = left * (data.type === 'ammo' && !line.name ? (caliber?.lot ?? 1) : 1);
  const index = next.inventory.findIndex((entry) =>
    deck ? entry.key === deck.key : entry.name === name,
  );
  return {
    ...next,
    inventory:
      index >= 0
        ? next.inventory.map((entry, position) =>
            position === index ? { ...entry, quantity: entry.quantity + quantity } : entry,
          )
        : [
            ...next.inventory,
            {
              name,
              key: deck?.key ?? item.key,
              type: data.type,
              quantity,
              cost: deck ? qualityCost(data.cost, deck.quality) : data.cost,
              notes: deck
                ? `${deck.slots} slots. Para usar, escolha este deck na aba Net.`
                : data.type === 'fashion'
                  ? ''
                  : data.text.slice(0, 1000),
            },
          ],
  };
}

// --- Cyberdeck: os slots vêm do modelo ---------------------------------------------------------------

/** Item de equipamento do livro que é o cyberdeck; o modelo é a escolha da compra. */
export const CP_DECK_ITEM = 'gear-cyberdeck';
/** Modelos à venda (p. 351 e 353). O preço sai do livro importado, pela categoria da qualidade. */
export const CP_DECKS = [
  { key: CP_DECK_ITEM, quality: 'padrao', name: 'Cyberdeck', label: 'Padrão', slots: 7 },
  {
    key: 'gear-cyberdeck-ruim',
    quality: 'ruim',
    name: 'Cyberdeck (má qualidade)',
    label: 'Má qualidade',
    slots: 5,
  },
  {
    key: 'gear-cyberdeck-excelente',
    quality: 'excelente',
    name: 'Cyberdeck (excelente)',
    label: 'Excelente',
    slots: 9,
  },
] as const;
type CpDeckModel = (typeof CP_DECKS)[number];
const deckModel = (quality: string | undefined): CpDeckModel =>
  CP_DECKS.find((deck) => deck.quality === quality) ?? CP_DECKS[0];

/** Implante de cyberdeck no cyberbraço: não sai do corpo ao trocar de deck. */
const CHROME_DECK = 'cyberdeck';
/** Deck escrito à mão antes da lista: guardado no inventário, a chave leva os slots que ele tinha. */
const OLD_DECK = /^gear-cyberdeck-antigo-(\d{1,2})$/;

export interface CpDeck {
  key: string;
  name: string;
  slots: number;
}
export interface CpOwnedDeck extends CpDeck {
  place: 'uso' | 'inventario' | 'implante';
}

function withDeck(sheet: CyberpunkSheet, deck: CpDeck): CyberpunkSheet {
  return {
    ...sheet,
    netrunning: {
      ...sheet.netrunning,
      deckKey: deck.key,
      deckName: deck.name,
      deckSlots: deck.slots,
    },
  };
}

/** O deck em uso. O de antes da lista (sem chave) continua com o nome e os slots que tinha. */
export function currentDeck(sheet: CyberpunkSheet): CpDeck | null {
  const { deckKey, deckName, deckSlots } = sheet.netrunning;
  if (!deckSlots) return null;
  const model = CP_DECKS.find((deck) => deck.slots === deckSlots);
  const known = model && /^cyberdeck\b/i.test(deckName.trim());
  return {
    key: deckKey || (known ? model.key : `gear-cyberdeck-antigo-${deckSlots}`),
    name: deckName || 'Cyberdeck',
    slots: deckSlots,
  };
}

function deckFromItem(item: CyberpunkSheet['inventory'][number]): CpDeck | null {
  if (item.quantity < 1) return null;
  const name = item.name.trim().toLocaleLowerCase('pt-BR');
  const model =
    CP_DECKS.find((deck) => deck.key === item.key) ??
    (!item.key
      ? CP_DECKS.find((deck) => deck.name.toLocaleLowerCase('pt-BR') === name)
      : undefined);
  if (model) return { key: model.key, name: item.name, slots: model.slots };
  const old = OLD_DECK.exec(item.key);
  return old ? { key: item.key, name: item.name, slots: Number(old[1]) } : null;
}

/** Decks que o personagem tem: o em uso, os guardados no inventário e o do cyberbraço. */
export function ownedDecks(sheet: CyberpunkSheet): CpOwnedDeck[] {
  const current = currentDeck(sheet);
  const decks: CpOwnedDeck[] = current ? [{ ...current, place: 'uso' }] : [];
  const add = (deck: CpOwnedDeck) => {
    if (!decks.some((item) => item.key === deck.key)) decks.push(deck);
  };
  for (const item of sheet.inventory) {
    const deck = deckFromItem(item);
    if (deck) add({ ...deck, place: 'inventario' });
  }
  const chrome = sheet.cyberware.find((piece) => piece.key === CHROME_DECK);
  if (chrome)
    add({ key: CHROME_DECK, name: `${chrome.name} (no cyberbraço)`, slots: 7, place: 'implante' });
  return decks;
}

/**
 * Troca o deck em uso por outro que o personagem tem: os slots mudam junto e o antigo volta para o
 * inventário (o do cyberbraço fica no corpo). Nenhum programa é apagado, mesmo que não caiba.
 */
export function switchDeck(sheet: CyberpunkSheet, key: string): CyberpunkSheet {
  const current = currentDeck(sheet);
  const chosen = ownedDecks(sheet).find((deck) => deck.key === key && deck.place !== 'uso');
  if (!chosen) return sheet;
  let inventory = sheet.inventory;
  if (chosen.place === 'inventario') {
    const index = inventory.findIndex((item) => deckFromItem(item)?.key === key);
    inventory = inventory.flatMap((item, position) =>
      position !== index
        ? [item]
        : item.quantity > 1
          ? [{ ...item, quantity: item.quantity - 1 }]
          : [],
    );
  }
  if (current && current.key !== CHROME_DECK) {
    const index = inventory.findIndex((item) => deckFromItem(item)?.key === current.key);
    inventory =
      index >= 0
        ? inventory.map((item, position) =>
            position === index ? { ...item, quantity: item.quantity + 1 } : item,
          )
        : [
            ...inventory,
            {
              name: current.name,
              key: current.key,
              type: 'gear',
              quantity: 1,
              cost: 0,
              notes: `${current.slots} slots. Para usar, escolha este deck na aba Net.`,
            },
          ];
  }
  const next = withDeck(sheet, chosen);
  const { installed } = deckLoad(next);
  return {
    ...next,
    inventory,
    netrunning: {
      ...next.netrunning,
      programs: next.netrunning.programs.map((program, index) =>
        !installed[index] && program.active ? { ...program, active: false } : program,
      ),
    },
  };
}

/** A chave é capturada antes de a alteração entrar na fila de gravação. */
export async function saveDeckChoice(
  key: string,
  update: (change: (sheet: CyberpunkSheet) => CyberpunkSheet) => Promise<boolean>,
  readSaved: () => CyberpunkSheet,
): Promise<{ tone: 'success' | 'warning'; title: string; description: string } | null> {
  const expected = ownedDecks(readSaved()).find((deck) => deck.key === key);
  if (!expected) {
    return {
      tone: 'warning',
      title: 'Deck indisponível',
      description: 'O inventário mudou. Confira os decks e escolha de novo.',
    };
  }
  const ok = await update((current) => switchDeck(current, key));
  // A própria fila já explica falhas de permissão, conflito e gravação.
  if (!ok) return null;
  const saved = readSaved();
  const deck = currentDeck(saved);
  if (!deck || deck.key !== key || deck.slots !== expected.slots) {
    return {
      tone: 'warning',
      title: 'A troca do deck não foi confirmada',
      description: 'Confira o inventário e escolha o deck novamente.',
    };
  }
  const overflow = deckOverflow(saved);
  return {
    tone: 'success',
    title: `${deck.name} em uso`,
    description: overflow || `${deckLoad(saved).used} de ${deck.slots} slots usados.`,
  };
}

/** As cópias em reserva permanecem na ficha e podem voltar a ser instaladas. */
export function deckOverflow(sheet: CyberpunkSheet): string {
  const { programs, deckSlots } = sheet.netrunning;
  const { installed } = deckLoad(sheet);
  const reserve = programs.filter((_, index) => !installed[index]);
  if (!reserve.length) return '';
  const names = reserve.map((program) => program.name).join(', ');
  if (!deckSlots) return `Sem deck, ficam em reserva: ${names}. Escolha um deck para usar.`;
  const total = programs.reduce((sum, program) => sum + program.slots, 0);
  return `Os programas ocupam ${total} slots e este deck tem ${deckSlots}. Em reserva: ${names}. Use um deck maior para instalar os que faltam.`;
}

const CP_SINGLE_PROGRAMS: readonly string[] = ['armor', 'flak', 'shield'];

/** Avisos antes de comprar um programa: repetido ou sem espaço no deck (lista vazia = nenhum). */
export function programPurchaseWarnings(
  sheet: CyberpunkSheet,
  book: CpBook,
  line: Pick<CpCartLine, 'kind' | 'key' | 'quantity'>,
): string[] {
  const program =
    line.kind === 'cp_program' ? book.programs.find((item) => item.key === line.key) : undefined;
  if (!program) return [];
  const { programs, deckSlots } = sheet.netrunning;
  const copies = programs.filter((item) => item.key === program.key).length;
  const { used } = deckLoad(sheet);
  const after = used + program.data.slots * line.quantity;
  const use = CP_SINGLE_PROGRAMS.includes(program.key)
    ? 'Só uma cópia fica ligada por vez; a outra serve de reserva na mesma invasão.'
    : /ataque|attack/i.test(program.data.class)
      ? 'Outra cópia serve para atacar mais uma vez na mesma rodada.'
      : '';
  return [
    ...(copies
      ? [
          `Você já tem ${copies === 1 ? '1 cópia' : `${copies} cópias`} de ${program.name}.${use ? ` ${use}` : ''}`,
        ]
      : []),
    ...(!deckSlots
      ? ['Você ainda não tem um cyberdeck: sem ele, o programa não roda.']
      : after > deckSlots
        ? [
            `A compra levaria o uso a ${after} slots. O deck tem ${deckSlots}. As cópias que não couberem ficam em reserva.`,
          ]
        : []),
  ];
}

/** Programas em mais de uma cópia ('' = nenhum): alguns pacotes do livro trazem o mesmo duas vezes. */
export function repeatedProgramsText(sheet: CyberpunkSheet): string {
  const names = sheet.netrunning.programs.map((program) => program.name);
  const repeated = [...new Set(names.filter((name, index) => names.indexOf(name) !== index))];
  if (!repeated.length) return '';
  return `Você leva mais de uma cópia de ${repeated.join(' e ')}. O pacote do livro permite: cada cópia pode ser ativada uma vez por rodada e ocupa o próprio slot. Se preferir, troque numa das escolhas acima.`;
}

// --- Item posto à mão (achado, presente do mestre): sai do catálogo, sem cobrar -----------------------

export interface CpHandItem {
  key: string;
  quantity: number;
  /** Escolha que o item exige: calibre, local da armadura ou modelo do deck. */
  detail?: string;
  notes: string;
}

/** Onde o item foi parar: arma vai para Armas, armadura é vestida se o local está livre. */
export type CpHandPlace = 'armas' | 'armadura' | 'deck' | 'inventario';

/** Põe um item do livro na ficha sem cobrar. `null`: item desconhecido ou lista cheia. */
export function addHandItem(
  sheet: CyberpunkSheet,
  book: CpBook,
  hand: CpHandItem,
): { sheet: CyberpunkSheet; place: CpHandPlace } | null {
  const item = book.gear.find((entry) => entry.key === hand.key);
  const quantity = Math.trunc(hand.quantity);
  if (!item || item.data.type === 'vehicle' || !(quantity >= 1 && quantity <= 100000)) return null;
  if (item.data.weapon && sheet.weapons.length + quantity > 40) return null;
  const next = acquireItem(sheet, book, {
    kind: 'cp_gear',
    key: item.key,
    quantity,
    ...(hand.detail ? { detail: hand.detail } : {}),
    // Munição à mão conta por bala, não por lote.
    ...(item.data.type === 'ammo' && hand.detail ? { name: `${item.name} (${hand.detail})` } : {}),
  });
  if (next.inventory.length > 200) return null;
  const notes = hand.notes.trim().slice(0, 1000);
  const place: CpHandPlace =
    next.weapons.length > sheet.weapons.length
      ? 'armas'
      : next.inventory !== sheet.inventory
        ? 'inventario'
        : next.netrunning !== sheet.netrunning
          ? 'deck'
          : 'armadura';
  if (!notes) return { sheet: next, place };
  return {
    place,
    sheet: {
      ...next,
      weapons: next.weapons.map((weapon, index) =>
        index >= sheet.weapons.length ? { ...weapon, notes } : weapon,
      ),
      inventory: next.inventory.map((entry, index) =>
        entry === sheet.inventory[index] || next.inventory === sheet.inventory
          ? entry
          : { ...entry, notes },
      ),
    },
  };
}

const pickOf = (options: readonly CpPackageOption[], index: number | undefined) =>
  options[index ?? 0] ?? options[0]!;

/** Monta a ficha pronta a partir das escolhas. */
export function buildCyberpunkSheet(creation: CpCreation, book: CpBook): CyberpunkSheet {
  const stats = creationStats(creation, book);
  const role = findRole(book, creation.role);
  const language = creation.language.trim();
  const skills = [...creation.skills];
  if (language) {
    const index = skills.findIndex(
      (item) => item.skill === 'language' && item.specialty === language,
    );
    const free = CP_CREATION.culturalLanguageLevel;
    if (index < 0) skills.push({ skill: 'language', specialty: language, level: free });
    else skills[index] = { ...skills[index]!, level: Math.max(free, skills[index]!.level) };
  }
  let sheet: CyberpunkSheet = {
    ...createDefaultCyberpunkSheet(),
    identity: {
      method: creation.method,
      origin: creation.origin.trim().slice(0, 200),
      ...creation.identity,
    },
    roles: [{ role: creation.role ?? 'solo', rank: creation.npc?.rank ?? CP_CREATION.roleRank }],
    stats,
    skills,
    humanity: { current: stats.emp * 10, permanentLoss: 0, log: [] },
    money: creationBudget(creation, book).left,
  };
  sheet = {
    ...sheet,
    abilities: {
      ...sheet.abilities,
      ...creation.abilities,
      notes: creation.role ? roleNotesText(creation.role, creation.roleNotes ?? {}) : '',
    },
  };
  const lines: (CpCartLine & { name?: string })[] = [];
  if (creation.method !== 'completo' && role) {
    for (const field of ['weapons', 'gear', 'cyberware'] as const)
      role.data[field].forEach((options, index) => {
        const option = pickOf(options, creation.picks[field][index]);
        const gear = book.gear.find((item) => item.key === option.key);
        lines.push({
          kind: option.kind,
          key: option.key,
          quantity: option.quantity,
          detail: option.slot,
          ...(gear?.data.type === 'ammo' ? { name: option.name } : {}),
        });
      });
  }
  lines.push(...creation.cart);
  lines.sort((a, b) =>
    a.kind === 'cp_cyberware' && b.kind === 'cp_cyberware'
      ? installOrder(book, a.key) - installOrder(book, b.key)
      : 0,
  );
  const chrome = lines
    .filter((line) => line.kind === 'cp_cyberware')
    .sort((a, b) => installOrder(book, a.key) - installOrder(book, b.key));
  for (const line of [...lines.filter((item) => item.kind !== 'cp_cyberware'), ...chrome])
    sheet = acquireItem(sheet, book, line);
  const exec = creation.role === 'exec';
  return {
    ...sheet,
    lifestyle: exec ? 'Good Prepak (primeiro mês pago)' : 'Kibble (primeiro mês grátis)',
    housing: exec
      ? 'Conapt corporativo (cedido pela corporação)'
      : 'Contêiner alugado (primeiro mês grátis)',
    lifepath: lifepathTables(creation, book).flatMap((table) => {
      const text = lifepathAnswer(creation, table);
      return text ? [{ title: table.name, text }] : [];
    }),
  };
}

// --- Conferência ----------------------------------------------------------------------------------

export interface CpCreationIssue {
  step: 'metodo' | 'stats' | 'pericias' | 'papel' | 'pacote' | 'compras' | 'lifepath';
  message: string;
}

export function creationIssues(
  creation: CpCreation,
  book: CpBook,
  rules: { statPoints: number; methods: readonly CpMethod[] },
): CpCreationIssue[] {
  const issues: CpCreationIssue[] = [];
  const add = (step: CpCreationIssue['step'], message: string) => issues.push({ step, message });
  if (!creation.npc && !rules.methods.includes(creation.method))
    add('metodo', `A campanha não usa o método ${cpMethodLabels[creation.method].name}.`);
  if (!creation.role) {
    add('metodo', 'Escolha o papel do personagem.');
    return issues;
  }
  if (creation.npc) return npcCreationIssues(creation, book);
  if (creation.method === 'completo') {
    const spent = statPointsSpent(creation.stats);
    if (spent < rules.statPoints)
      add('stats', `Faltam ${rules.statPoints - spent} pontos de STAT para distribuir.`);
    if (spent > rules.statPoints)
      add('stats', `Você passou ${spent - rules.statPoints} pontos de STAT: tire de algum.`);
    for (const key of CP_STATS)
      if (creation.stats[key] < CP_CREATION.statMin || creation.stats[key] > CP_CREATION.statMax)
        add('stats', `${cpStatLabels[key].short} precisa ficar entre 2 e 8.`);
  } else if (creation.method === 'rato' ? creation.rows[0]! < 0 : creation.rows.some((r) => r < 0))
    add('stats', 'Role ou escolha a linha do modelo de STATs.');
  if (creation.method !== 'rato') {
    const spent = skillPointsSpent(creation.skills);
    if (spent < CP_CREATION.skillPoints)
      add(
        'pericias',
        `Faltam ${CP_CREATION.skillPoints - spent} pontos de perícia: aumente perícias ou adicione novas.`,
      );
    if (spent > CP_CREATION.skillPoints)
      add('pericias', `Você passou ${spent - CP_CREATION.skillPoints} pontos de perícia.`);
    for (const item of creation.skills) {
      const label = findCpSkill(item.skill)?.label ?? item.skill;
      if (item.level > CP_CREATION.skillMax)
        add('pericias', `${label} não pode passar do nível ${CP_CREATION.skillMax}.`);
      const required = creation.method === 'edgerunner' || findCpSkill(item.skill)?.basic;
      const main = !item.specialty || item.specialty === defaultSpecialty(item.skill);
      if (required && main && item.level < CP_CREATION.skillMin)
        add('pericias', `${label} precisa ter pelo menos nível ${CP_CREATION.skillMin}.`);
    }
  }
  for (const item of creation.skills)
    if (findCpSkill(item.skill)?.specialty && item.level > 0 && !item.specialty.trim())
      add('pericias', `Diga qual é a especialidade de ${findCpSkill(item.skill)!.label}.`);
  for (const message of cultureIssues(
    cpCultures(book.lifepath),
    creation.origin.trim(),
    creation.language.trim(),
  ))
    add('pericias', message);
  const cultureTable = lifepathTables(creation, book).find((table) => isCultureTable(table.key));
  const told =
    cultureTable && creation.lifepath[cultureTable.key] !== undefined
      ? splitCulture(cultureTable.data.options[creation.lifepath[cultureTable.key]!]?.text ?? '')
          .region
      : '';
  if (told && creation.origin.trim() && told !== creation.origin.trim())
    add(
      'lifepath',
      `A origem cultural da história (${told}) precisa ser a mesma escolhida em Perícias (${creation.origin.trim()}).`,
    );
  const missing = lifepathTables(creation, book).filter(
    (table) => !isOptionalLifepathTable(table.key) && !lifepathAnswer(creation, table),
  );
  if (missing.length)
    add(
      'lifepath',
      `Faltam ${missing.length} pergunta${missing.length === 1 ? '' : 's'} da história: ${missing
        .slice(0, 4)
        .map((table) => lifepathLabel(table))
        .join(', ')}${missing.length > 4 ? '…' : ''}.`,
    );
  const sheet = buildCyberpunkSheet(creation, book);
  for (const message of roleAbilityIssues(sheet)) add('papel', message);
  // Mesma conta que o contador da tela: no Solo, cada nível custa o que está escrito na opção.
  const ability = abilityBudget(creation.role, sheet.abilities, roleRank(sheet, creation.role));
  if (ability && ability.left > 0)
    add('papel', `Faltam ${ability.left} pontos da habilidade para distribuir.`);
  const budget = creationBudget(creation, book);
  if (budget.left < 0) add('compras', `Você passou ${-budget.left}eb do dinheiro inicial.`);
  for (const line of creation.cart)
    if (line.key === 'chip-de-habilidade' && !line.detail)
      add('compras', 'Escolha a perícia do Chip de Habilidade.');
  for (const message of cyberwareIssues(sheet)) add('compras', message);
  if (budget.fashion > 0 && !sheet.inventory.some((item) => item.type === 'fashion'))
    add(
      'compras',
      'Escolha pelo menos uma roupa (grupo Roupas, primeiro da lista): todo personagem começa vestido, e a verba de moda só serve para isso e para Fashionware.',
    );
  if (sheet.humanity.current < 0)
    add('compras', 'Cromo demais: o personagem começaria em cyberpsicose. Tire algum implante.');
  return issues;
}

/**
 * NPC e Inimigo do mestre não são personagens iniciais: nada de pontos, dinheiro ou história
 * obrigatória. Só o que deixaria a ficha sem sentido impede de criar.
 */
function npcCreationIssues(creation: CpCreation, book: CpBook): CpCreationIssue[] {
  const issues: CpCreationIssue[] = [];
  if (CP_STATS.some((key) => creationStats(creation, book)[key] < 1))
    issues.push({ step: 'stats', message: 'Role ou escolha a linha do modelo de STATs.' });
  for (const item of creation.skills)
    if (findCpSkill(item.skill)?.specialty && item.level > 0 && !item.specialty.trim())
      issues.push({
        step: 'pericias',
        message: `Diga qual é a especialidade de ${findCpSkill(item.skill)!.label}.`,
      });
  for (const line of creation.cart)
    if (line.key === 'chip-de-habilidade' && !line.detail)
      issues.push({ step: 'compras', message: 'Escolha a perícia do Chip de Habilidade.' });
  const sheet = buildCyberpunkSheet(creation, book);
  for (const message of roleAbilityIssues(sheet)) issues.push({ step: 'papel', message });
  for (const message of cyberwareIssues(sheet)) issues.push({ step: 'compras', message });
  return issues;
}

/** Conferência da ficha recebida pelo servidor, sem depender do livro. */
export function cyberpunkNewSheetIssues(
  sheet: CyberpunkSheet,
  rules: { statPoints: number; methods: readonly CpMethod[] },
): string[] {
  const issues: string[] = [];
  const { method } = sheet.identity;
  if (!rules.methods.includes(method))
    issues.push(`A campanha não usa o método ${cpMethodLabels[method].name}.`);
  if (
    method === 'completo' &&
    (statPointsSpent(sheet.stats) !== rules.statPoints ||
      CP_STATS.some((key) => sheet.stats[key] < 2 || sheet.stats[key] > 8))
  )
    issues.push(`Os STATs precisam somar ${rules.statPoints}, cada um entre 2 e 8.`);
  // Os 86 pontos mais os 4 níveis de graça do idioma da origem.
  if (skillPointsSpent(sheet.skills) > CP_CREATION.skillPoints + CP_CREATION.culturalLanguageLevel)
    issues.push('As perícias passam dos pontos de criação.');
  if (sheet.roles.length !== 1 || sheet.roles[0]!.rank !== CP_CREATION.roleRank)
    issues.push('O personagem começa com um papel no posto 4.');
  issues.push(...roleAbilityIssues(sheet));
  issues.push(...originIssues(sheet));
  if (sheet.money > CP_CREATION.completeMoney) issues.push('O dinheiro passa do valor inicial.');
  return issues;
}

/** Sorteia todas as tabelas do lifepath geral e do papel que ainda estão vazias. */
export function rollLifepath(
  creation: CpCreation,
  book: CpBook,
  roll: (sides: number) => number,
): CpCreation {
  const lifepath = { ...creation.lifepath };
  const tables = lifepathTables(creation, book);
  const culture = tables.find((table) => isCultureTable(table.key));
  // Com a origem já escolhida, a pergunta da origem cultural não é sorteada: é a mesma origem
  // (antes, "Limpar tudo" + "Rolar o que falta" podia terminar com duas origens diferentes).
  if (culture && lifepath[culture.key] === undefined && creation.origin.trim()) {
    const index = cultureOptionIndex(culture, creation.origin.trim());
    if (index >= 0) lifepath[culture.key] = index;
  }
  for (const table of tables)
    if (lifepath[table.key] === undefined) {
      const value = roll(table.data.die);
      const index = table.data.options.findIndex(
        (option) => value >= option.min && value <= option.max,
      );
      if (index >= 0) lifepath[table.key] = index;
    }
  // Sem origem escolhida, a sorteada vira a origem (o idioma fica para escolher).
  const rolled =
    culture && lifepath[culture.key] !== undefined
      ? splitCulture(culture.data.options[lifepath[culture.key]!]?.text ?? '').region
      : '';
  if (rolled && !creation.origin.trim())
    return { ...creation, lifepath, origin: rolled, language: '' };
  return { ...creation, lifepath };
}

/** Índice da opção da tabela de origens culturais que é a região dada (−1 se não houver). */
export const cultureOptionIndex = (
  table: { data: { options: readonly { text: string }[] } },
  region: string,
): number => table.data.options.findIndex((option) => splitCulture(option.text).region === region);

/** A resposta da origem cultural no Lifepath da ficha, se houver. */
const cultureEntryIndex = (sheet: Pick<CyberpunkSheet, 'lifepath'>): number =>
  sheet.lifepath.findIndex(
    (entry) => /origens?\s+culturais?/i.test(entry.title) || isCultureTable(plainKey(entry.title)),
  );
const plainKey = (title: string) =>
  title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');

/** Idioma nativo da ficha: o primeiro idioma (fora a Linguagem de Rua) falado na origem. */
export function nativeLanguage(
  sheet: Pick<CyberpunkSheet, 'identity' | 'skills'>,
  cultures: readonly { region: string; languages: readonly string[] }[] = CP_CULTURES,
): string {
  const spoken = cultureLanguages(cultures, sheet.identity.origin);
  return (
    sheet.skills.find(
      (item) =>
        item.skill === 'language' &&
        item.specialty !== CP_STREET_LANGUAGE &&
        spoken.includes(item.specialty),
    )?.specialty ?? ''
  );
}

/**
 * Troca a origem e/ou o idioma nativo na ficha pronta e mantém tudo coerente: o idioma nativo
 * (mesmo nível) passa a ser um da nova origem e a resposta da origem cultural no Lifepath acompanha.
 */
export function changeOrigin(
  sheet: CyberpunkSheet,
  list: readonly { region: string; languages: readonly string[] }[],
  origin: string,
  language?: string,
): CyberpunkSheet {
  const spoken = cultureLanguages(list, origin);
  if (!spoken.length) return { ...sheet, identity: { ...sheet.identity, origin } };
  const old = nativeLanguage(sheet, list);
  const wanted =
    language && spoken.includes(language)
      ? language
      : old && spoken.includes(old)
        ? old
        : spoken[0]!;
  let skills = sheet.skills;
  if (wanted !== old) {
    const current = skills.find((item) => item.skill === 'language' && item.specialty === old);
    const known = skills.find((item) => item.skill === 'language' && item.specialty === wanted);
    const level = Math.max(
      CP_CREATION.culturalLanguageLevel,
      current?.level ?? 0,
      known?.level ?? 0,
    );
    skills = skills.filter(
      (item) =>
        !(item.skill === 'language' && (item.specialty === old || item.specialty === wanted)),
    );
    skills = [...skills, { skill: 'language', specialty: wanted, level }];
  }
  const entry = cultureEntryIndex(sheet);
  const lifepath =
    entry < 0
      ? sheet.lifepath
      : sheet.lifepath.map((item, index) =>
          index === entry ? { ...item, text: `${origin} · ${spoken.join(', ')}` } : item,
        );
  return { ...sheet, identity: { ...sheet.identity, origin }, skills, lifepath };
}

/** Origem, idioma e Lifepath fora de acordo na ficha pronta (o servidor também confere). */
export function originIssues(
  sheet: Pick<CyberpunkSheet, 'identity' | 'skills' | 'lifepath'>,
  cultures: readonly { region: string; languages: readonly string[] }[] = CP_CULTURES,
): string[] {
  const origin = sheet.identity.origin.trim();
  if (!origin) return ['Escolha a origem cultural.'];
  const issues: string[] = [];
  const known = cultures.some((item) => item.region === origin);
  if (known && !nativeLanguage(sheet, cultures))
    issues.push(`Falta o idioma da origem: um dos falados em ${origin}.`);
  const entry = sheet.lifepath[cultureEntryIndex(sheet)];
  const told = entry ? splitCulture(entry.text).region : '';
  if (told && told !== origin)
    issues.push(`A história diz origem ${told}, mas a origem escolhida é ${origin}.`);
  return issues;
}
export const lifepathTables = (creation: Pick<CpCreation, 'role'>, book: CpBook) =>
  book.lifepath.filter(
    (table) =>
      (table.data.scope === 'geral' || table.data.scope === creation.role) &&
      !isLookLifepathTable(table.key),
  );

/** Resposta da pergunta: o que foi escrito à mão ou, sem texto, a opção escolhida/sorteada. */
export function lifepathAnswer(
  creation: Pick<CpCreation, 'lifepath' | 'lifepathText'>,
  table: CpBook['lifepath'][number],
): string {
  const typed = creation.lifepathText?.[table.key]?.trim();
  if (typed && !isCultureTable(table.key)) return typed;
  return table.data.options[creation.lifepath[table.key] ?? -1]?.text ?? '';
}

/** Perguntas da história ainda sem resposta numa ficha pronta (personagens antigos, criados com vazias). */
export function missingLifepath(sheet: Pick<CyberpunkSheet, 'roles' | 'lifepath'>, book: CpBook) {
  const answered = new Set(
    sheet.lifepath.filter((entry) => entry.text.trim()).map((entry) => entry.title),
  );
  return lifepathTables({ role: sheet.roles[0]?.role ?? null }, book).filter(
    (table) => !answered.has(table.name) && !isOptionalLifepathTable(table.key),
  );
}
/** Responde uma pergunta da história na ficha (substitui a resposta vazia, se houver). */
export function answerLifepath<T extends Pick<CyberpunkSheet, 'lifepath'>>(
  sheet: T,
  title: string,
  text: string,
): T {
  const rest = sheet.lifepath.filter((entry) => entry.title !== title);
  return { ...sheet, lifepath: [...rest, { title, text }] };
}

// --- Moradia (p. 378) ------------------------------------------------------------------------------

const housingNames: Readonly<Record<string, string>> = {
  'housing-living-on-the-street': 'Na rua',
  'housing-living-on-the-street-in-a-vehicle': 'Na rua, em um veículo',
  'housing-cube-hotel': 'Hotel cubo',
  'housing-cargo-container': 'Contêiner alugado',
  'housing-studio-apartment': 'Estúdio',
  'housing-two-bedroom-apartment': 'Apartamento de dois quartos',
  'housing-corporate-conapt': 'Conapt corporativo',
  'housing-upscale-conapt': 'Conapt de alto padrão',
  'housing-luxury-penthouse': 'Cobertura de luxo',
  'housing-corporate-beaverville-house': 'Casa corporativa em Beaverville',
  'housing-corporate-beaverville-mcmansion': 'Mansão corporativa em Beaverville',
};

export interface CpHousingOption {
  value: string;
  label: string;
}

export function housingOptions(book: CpBook): CpHousingOption[] {
  return book.gear
    .filter((item) => item.data.type === 'housing')
    .map((item) => {
      const value = housingNames[item.key] ?? item.name;
      const cost = item.data.cost
        ? `${item.data.cost.toLocaleString('pt-BR')} eb/mês`
        : item.key.startsWith('housing-corporate-')
          ? 'cedida pela corporação'
          : 'sem aluguel';
      return { value, label: `${value} · ${cost}` };
    });
}

/** A ficha antiga guarda tipo e detalhe juntos em `housing`, com até 200 caracteres. */
export function readHousing(value: string, options: readonly CpHousingOption[]) {
  const found = options.find(
    (item) =>
      value === item.value ||
      value.startsWith(`${item.value} · `) ||
      value.startsWith(`${item.value} (`),
  );
  if (!found) return { type: '', detail: value };
  return {
    type: found.value,
    detail: value
      .slice(found.value.length)
      .replace(/^\s*·\s*/, '')
      .trim(),
  };
}

export function writeHousing(type: string, detail: string): string | null {
  const value = [type.trim(), detail.trim()].filter(Boolean).join(' · ');
  return value.length <= 200 ? value : null;
}

export const housingDetailLimit = (type: string): number =>
  Math.max(0, 200 - (type ? type.length + 3 : 0));

// --- Catálogo (compras na criação e em jogo) --------------------------------------------------------

export interface CpCatalogItem extends CpOffer {
  group: string;
  groupLabel: string;
  text: string;
  /** Resumo em uma linha: dano, SP, slots… (sem a Humanidade, que o jogador não vê). */
  facts: string;
  /** Perda de Humanidade do cyberware, só para a vista do mestre ('' nos demais itens). */
  humanity: string;
  /** Perícia que a arma usa, quando é arma. */
  skill: string;
}
/** Todo item à venda no livro, com o grupo em que aparece na loja. */
export function buildCpCatalog(book: CpBook): CpCatalogItem[] {
  const offer = (kind: CpCartLine['kind'], key: string) => findOffer(book, { kind, key })!;
  // O livro lista alguns itens nos dois lugares (ex.: o Chip de Memória é equipamento e chipware).
  // Na busca os dois apareciam iguais; o de equipamento ganha "(avulso)" e diz a diferença.
  const chromeNames = new Set(book.cyberware.map((item) => item.name));
  return [
    ...book.gear.map((item) => {
      const { weapon, armor } = item.data;
      const twin = chromeNames.has(item.name);
      const base = offer('cp_gear', item.key);
      return {
        ...base,
        ...(twin ? { name: `${base.name} (avulso)` } : {}),
        group: item.data.type,
        groupLabel: cpGearTypeLabels[item.data.type],
        text: twin
          ? `${item.data.text} Avulso: fica no bolso ou num aparelho, sem instalar. O mesmo item instalado no corpo está em Cyberware.`.trim()
          : item.data.text,
        humanity: '',
        skill: weapon ? (findCpSkill(weapon.skill)?.label ?? '') : '',
        facts: [
          weapon && `dano ${weapon.damage}`,
          weapon && `CDT ${weapon.rof}`,
          weapon && (weapon.hands === 2 ? 'exige duas mãos' : 'uma mão'),
          weapon && (weapon.conceal ? 'pode ser escondida' : 'não pode ser escondida'),
          weapon?.magazine ? `${weapon.magazine} balas` : '',
          weapon?.ammo ? `munição de ${weapon.ammo}` : '',
          weapon?.autofire ? `disparo automático ×${weapon.autofire}` : '',
          weapon?.suppressive ? 'fogo supressivo' : '',
          armor && (armor.hp ? `${armor.hp} PV` : `SP ${armor.sp}`),
          armor?.penalty ? `−${armor.penalty} em REF, DEX e MOVE ao vestir` : '',
          armor && !armor.hp && !armor.penalty ? 'sem redução de atributos' : '',
          item.data.type === 'hardware' && item.data.slots
            ? `ocupa ${item.data.slots} espaços`
            : '',
          item.data.type === 'fashion' && item.data.style ? item.data.style : '',
          item.data.type === 'housing' && item.data.cost
            ? `aluguel de ${item.data.cost.toLocaleString('pt-BR')} eb/mês`
            : '',
          item.data.type === 'lifestyle' && item.data.cost
            ? `${item.data.cost.toLocaleString('pt-BR')} eb/mês`
            : '',
          item.key === CP_DECK_ITEM ? `${CP_DECKS[0].slots} slots no modelo padrão` : '',
          item.data.exotic ? 'exótica' : '',
        ]
          .filter(Boolean)
          .join(' · '),
      };
    }),
    ...book.cyberware.map((item) => ({
      ...offer('cp_cyberware', item.key),
      group: `cyber-${item.data.group}`,
      groupLabel: `Cyberware: ${cpCyberwareGroupLabels[item.data.group]}`,
      text: item.data.text,
      humanity: item.data.humanity
        ? `Humanidade −${item.data.humanity} (${item.data.dice} em jogo)`
        : '',
      skill: item.data.weapon ? (findCpSkill(item.data.weapon.skill)?.label ?? '') : '',
      facts: [
        item.data.paired ? 'par (dois implantes)' : '',
        item.data.base ? 'exige base' : '',
        item.data.gives ? `abre ${item.data.gives} espaços` : '',
        item.data.uses ? `ocupa ${item.data.uses} espaços` : '',
        item.data.weapon ? `dano ${item.data.weapon.damage}` : '',
        item.data.weapon ? `CDT ${item.data.weapon.rof}` : '',
        item.data.weapon?.magazine ? `${item.data.weapon.magazine} disparos` : '',
      ]
        .filter(Boolean)
        .join(' · '),
    })),
    ...book.programs
      .filter((item) => !item.data.ice)
      .map((item) => ({
        ...offer('cp_program', item.key),
        group: 'program',
        groupLabel: 'Programas',
        text: item.data.text,
        humanity: '',
        skill: '',
        facts: [
          item.data.class,
          `${item.data.slots} slot${item.data.slots === 1 ? '' : 's'}`,
          item.data.atk ? `ATQ ${item.data.atk}` : '',
          item.data.def ? `DEF ${item.data.def}` : '',
          item.data.rez ? `REZ ${item.data.rez}` : '',
          item.data.per ? `PER ${item.data.per}` : '',
          item.data.spd ? `VEL ${item.data.spd}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
  ];
}

/**
 * Ordem guiada da loja na criação: roupa primeiro (obrigatória quando há verba de moda), depois
 * armas e proteção, o cromo por tipo, veículos e o resto.
 */
export const CP_SHOP_SECTIONS: readonly { title: string; groups: readonly string[] }[] = [
  { title: '1. Roupas (obrigatório)', groups: ['fashion'] },
  { title: '2. Armas e proteção', groups: ['weapon', 'armor', 'ammo', 'attachment'] },
  {
    title: '3. Cibernética, por tipo',
    groups: [
      'cyber-fashionware',
      'cyber-neuralware',
      'cyber-cyberoptics',
      'cyber-cyberaudio',
      'cyber-internal',
      'cyber-external',
      'cyber-cyberlimbs',
      'cyber-borgware',
    ],
  },
  { title: '4. Veículos', groups: ['vehicle'] },
  { title: '5. Outros', groups: ['gear', 'hardware', 'program'] },
];
export const CP_SHOP_ORDER: readonly string[] = CP_SHOP_SECTIONS.flatMap(
  (section) => section.groups,
);

/** Escolha que a compra exige: local da armadura, calibre ou a perícia do chip. */
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Lê a escolha de lado de uma linha da compra: "direito", "par" ou "cyberperna:esquerdo". */
export function parseSideDetail(detail: string | undefined): {
  side: CpSide | '';
  limb: CpLimb | '';
  pair: boolean;
} {
  const match = /^(?:(cyberbraco|cyberperna):)?(esquerdo|direito|par)$/.exec(detail ?? '');
  const side = match?.[2];
  return {
    limb: (match?.[1] as CpLimb | undefined) ?? '',
    side: side === 'esquerdo' || side === 'direito' ? side : '',
    pair: side === 'par',
  };
}

/** A escolha que a compra exige (local, calibre, perícia, lado), ou `null`. */
export function purchaseDetail(
  book: CpBook,
  line: Pick<CpCartLine, 'kind' | 'key'>,
): { label: string; options: { value: string; label: string }[] } | null {
  const chrome =
    line.kind === 'cp_cyberware' ? book.cyberware.find((item) => item.key === line.key) : null;
  // Peça "em par" do livro já vem com uma de cada lado: não há o que escolher.
  const limb =
    chrome && !chrome.data.paired ? cyberwareLimb({ key: chrome.key, ...chrome.data }) : '';
  if (limb === 'limb')
    return {
      label: 'Em qual membro',
      options: (['cyberbraco', 'cyberperna'] as const).flatMap((where) =>
        (['direito', 'esquerdo'] as const).map((side) => ({
          value: `${where}:${side}`,
          label: capital(limbSideLabel(where, side)),
        })),
      ),
    };
  if (limb)
    return {
      label: 'Lado',
      options: [
        ...(['direito', 'esquerdo'] as const).map((side) => ({
          value: side,
          label: capital(limbSideLabel(limb, side)),
        })),
        { value: 'par', label: 'Par (os dois lados, preço dobrado)' },
      ],
    };
  if (line.key === 'chip-de-habilidade')
    return {
      label: 'Perícia do chip',
      options: CP_SKILLS.map((item) => ({ value: item.key, label: item.label })),
    };
  const gear = line.kind === 'cp_gear' ? book.gear.find((item) => item.key === line.key) : null;
  if (gear?.key === CP_DECK_ITEM)
    return {
      label: 'Modelo',
      options: CP_DECKS.map((deck) => ({
        value: deck.quality,
        label: `${deck.label}: ${deck.slots} slots`,
      })),
    };
  const rooms = gear?.data.type === 'vehicle' ? vehicleRoomOptions(gear.data.text) : [];
  if (rooms.length) return { label: 'Quartos', options: rooms };
  if (gear?.data.type === 'ammo')
    return {
      label: 'Calibre',
      options: CP_CALIBERS.map((item) => ({
        value: item.name,
        label: item.lot > 1 ? `${item.name} (lote de ${item.lot})` : item.name,
      })),
    };
  if (gear?.data.armor && !gear.data.armor.hp)
    return {
      label: 'Local',
      options: [
        { value: 'body', label: 'Corpo' },
        { value: 'head', label: 'Cabeça' },
      ],
    };
  return null;
}
