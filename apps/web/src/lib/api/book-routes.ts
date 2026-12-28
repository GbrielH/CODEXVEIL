import {
  getBookEntry,
  listBookEntries,
  listMyCampaigns,
  searchBookEntries,
  type BookEntryRow,
  type BookPackSummary,
} from '@codexveil/database';
import { getSystem, isSystemId, type SystemId } from '@codexveil/rpg-systems';
import { SRD_CLASSES, srdSlug } from '@codexveil/rpg-systems/dnd5e';
import { SYSTEM_QUICK_GUIDES, searchGuide } from '@codexveil/rpg-systems/guides';
import {
  T20_SKILLS,
  t20AbilityCost,
  t20AttributeLabels,
  t20PowerPrerequisite,
  t20Prerequisites,
  type T20Prerequisite,
} from '@codexveil/rpg-systems/tormenta20';
import { uuidSchema } from '@codexveil/validation';
import {
  BOOK_KIND_SLUGS,
  bookKindLabel,
  campaignBookPacks,
  countsOfKinds,
  ownReadyBookPacks,
  readableBookKinds,
} from '@/lib/books';
import { bestWindow, passageText } from '@/lib/tomo-books';
import { systemCatalog, type CatalogEntry } from './book-catalog';
import { invalid, LIST_DEFAULT_LIMIT, notFound, paginate } from './http';
import type { ApiCall, ApiRoute } from './routes';

interface Access {
  pack: BookPackSummary;
  kinds: string[];
  gm: boolean;
}

const plain = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

const field = (query: URLSearchParams, name: string) => query.get(name)?.trim() ?? '';

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) return value.filter((part) => typeof part === 'string').join('\n');
  return '';
}

function systemOf(call: ApiCall): SystemId {
  const id = call.params.sistema ?? '';
  if (!isSystemId(id)) throw notFound('o sistema');
  return id;
}

function pageQuery(query: URLSearchParams) {
  const page = new URLSearchParams(query);
  const start = page.get('a_partir_de');
  if (start !== null) {
    if (!/^\d+$/.test(start)) throw invalid('Use um número a partir de zero.', 'a_partir_de');
    if (page.has('cursor') && page.get('cursor') !== start)
      throw invalid('Use cursor ou a_partir_de, um de cada vez.', 'a_partir_de');
    page.set('cursor', start);
  }
  paginate([], page);
  if (Number(page.get('cursor')) > 2_147_483_647)
    throw invalid('A posição da página é muito grande.', 'cursor');
  return page;
}

/** Cada exemplar conserva os tipos liberados pelo leitor daquela campanha. */
async function accessibleBooks(call: ApiCall, systemId?: string): Promise<Access[]> {
  const { client, userId } = call.context;
  const campaignId = field(call.query, 'campanha');
  const book = field(call.query, 'livro');
  if (campaignId && !uuidSchema.safeParse(campaignId).success) throw notFound('a campanha');
  if (systemId && !isSystemId(systemId)) throw invalid('Sistema desconhecido.', 'sistema');

  const campaigns = await listMyCampaigns(client, userId);
  const selected = campaignId
    ? campaigns.filter((campaign) => campaign.id === campaignId)
    : campaigns;
  if (campaignId && !selected.length) throw notFound('a campanha');

  const books = new Map<string, Access>();
  const include = (pack: BookPackSummary, gm: boolean) => {
    if (!pack.isReady || (systemId && pack.systemId !== systemId)) return;
    if (book && book !== pack.id && plain(book) !== plain(pack.bookKey)) return;
    const previous = books.get(pack.id);
    if (previous && (!gm || previous.gm)) return;
    books.set(pack.id, {
      pack,
      kinds: readableBookKinds(pack, gm || pack.ownerId === userId),
      gm,
    });
  };

  if (!campaignId) {
    for (const pack of await ownReadyBookPacks(client, userId)) include(pack, false);
  }
  for (const campaign of selected) {
    for (const pack of await campaignBookPacks(client, campaign)) {
      include(pack, campaign.role === 'gm');
    }
  }
  return [...books.values()].sort(
    (a, b) => a.pack.name.localeCompare(b.pack.name, 'pt-BR') || a.pack.id.localeCompare(b.pack.id),
  );
}

function bookView({ pack, kinds }: Access) {
  const counts = countsOfKinds(pack.entryCounts, kinds);
  return {
    id: pack.id,
    chave: pack.bookKey,
    nome: pack.name,
    sistema: pack.systemId,
    categoria: pack.category,
    entradas: Object.values(counts).reduce((sum, count) => sum + count, 0),
    por_tipo: counts,
  };
}

/** Não expõe arquivos nem a perda de Humanidade de quem joga. */
function visibleData(value: unknown, gm: boolean): unknown {
  if (Array.isArray(value)) return value.map((item) => visibleData(item, gm));
  if (!value || typeof value !== 'object') return value;
  const data = record(value);
  return Object.fromEntries(
    Object.entries(data)
      .filter(([key]) => {
        if (['image', 'images', 'assetKey', 'storagePath'].includes(key)) return false;
        if (!gm && /humanity|humanidade/i.test(key)) return false;
        return gm || key !== 'dice' || !('humanity' in data);
      })
      .map(([key, item]) => [key, visibleData(item, gm)]),
  );
}

function pageNumber(data: unknown) {
  const page = record(data).page;
  return typeof page === 'number' && page > 0 ? page : null;
}

async function passages(call: ApiCall) {
  const query = pageQuery(call.query);
  const term = field(query, 'termo');
  if (!term || term.length > 600) throw invalid('Digite de 1 a 600 caracteres.', 'termo');
  const books = await accessibleBooks(call, field(query, 'sistema'));
  const limit = Number(query.get('limite') ?? LIST_DEFAULT_LIMIT);
  const start = Number(query.get('cursor') ?? 0);
  const items: {
    livro: string;
    livro_id: string;
    chave_livro: string;
    sistema: string;
    tipo: string;
    secao: string;
    pagina: number | null;
    trecho: string;
  }[] = [];
  let total = 0;

  // Ordem dos livros e, dentro de cada um, relevância da busca.
  for (const { pack, kinds, gm } of books) {
    const search = (offset: number, size: number) =>
      searchBookEntries(call.context.client, [pack.id], kinds, term, size, offset);
    const offset = Math.max(0, start - total);
    const remaining = limit - items.length;
    const rows = await search(offset, Math.max(1, remaining));
    const first = rows[0] ?? (offset ? (await search(0, 1))[0] : undefined);
    total += first?.total ?? 0;
    if (!remaining) continue;
    for (const row of rows) {
      if (!kinds.includes(row.kind)) continue;
      const data = visibleData(row.data, gm);
      items.push({
        livro: pack.name,
        livro_id: pack.id,
        chave_livro: pack.bookKey,
        sistema: pack.systemId,
        tipo: row.kind,
        secao: row.name,
        pagina: pageNumber(data),
        trecho: bestWindow(passageText(data, gm) || row.name, term),
      });
    }
  }
  return {
    itens: items,
    total,
    proximo_cursor: start + limit < total ? String(start + limit) : null,
  };
}

const EXTRA_LABELS: Record<string, [string, string]> = {
  condition: ['Condição', 'Condições'],
  skill: ['Perícia', 'Perícias'],
  feat: ['Talento', 'Talentos'],
  feature: ['Habilidade de classe', 'Habilidades de classe'],
  ability: ['Habilidade', 'Habilidades'],
  maneuver: ['Manobra', 'Manobras'],
  weapon: ['Arma', 'Armas'],
  armor: ['Armadura', 'Armaduras'],
  equipment: ['Equipamento', 'Equipamentos'],
  aptitude: ['Aptidão', 'Aptidões'],
  quality: ['Qualidade', 'Qualidades'],
  language: ['Idioma', 'Idiomas'],
  fumble: ['Falha crítica', 'Falhas críticas'],
  injury: ['Ferimento', 'Ferimentos'],
  trauma: ['Trauma', 'Traumas'],
};

const itemKinds = new Set([
  'equipment',
  'magic_item',
  'weapon',
  'armor',
  'cp_gear',
  'cp_cyberware',
  'cp_program',
  'artifact',
  'tool',
  'requisition',
]);

function matchesKind(systemId: SystemId, kind: string, type: string): boolean {
  if (!type) return true;
  if (type === 'item' || type === 'itens') return itemKinds.has(kind);
  if (type === 'poder' || type === 'poderes') return kind === 'feat' || kind === 'ability';
  const labels = [
    kind,
    BOOK_KIND_SLUGS[kind] ?? '',
    bookKindLabel(systemId, kind, 'one'),
    bookKindLabel(systemId, kind),
    ...(EXTRA_LABELS[kind] ?? []),
  ];
  return labels.some((label) => plain(label) === type || srdSlug(label) === type);
}

const ruleKind = (kind: string) => !['section', 'map', 'handout'].includes(kind);

function fromBook(access: Access, row: BookEntryRow): CatalogEntry {
  const { pack, gm } = access;
  return {
    key: `${pack.id}:${row.kind}:${row.key}`,
    name: row.name,
    kind: row.kind,
    source: pack.name,
    bookKey: pack.bookKey,
    bookId: pack.id,
    entryKey: row.key,
    data: visibleData(row.data, gm),
  };
}

function descriptionOf(entry: CatalogEntry): string {
  if (entry.description) return entry.description;
  const data = record(entry.data);
  for (const key of ['text', 'description', 'summary', 'body', 'effect', 'ability', 'notes']) {
    const value = text(data[key]);
    if (value) return value;
  }
  return passageText(data, true);
}

function costOf(systemId: SystemId, entry: CatalogEntry, description: string) {
  const data = record(entry.data);
  if (systemId === 'tormenta20') {
    if (entry.kind === 'spell' && typeof data.circle === 'number')
      return [1, 3, 6, 10, 15][data.circle - 1] ?? null;
    if (entry.kind === 'feat') return t20AbilityCost({ kind: 'feat', description });
  }
  for (const key of ['cost', 'price', 'priceText']) {
    const value = data[key];
    if (typeof value === 'number' || (typeof value === 'string' && value.trim())) return value;
  }
  return null;
}

/** Requisito do Tormenta20 no formato da API: tipo, nome e o número que precisa alcançar. */
function requirementView(item: T20Prerequisite): { tipo: string; nome: string; valor?: number } {
  switch (item.type) {
    case 'atributo':
      return {
        tipo: 'atributo',
        nome: t20AttributeLabels[item.attribute].name,
        valor: item.minimum,
      };
    case 'pericia':
      return {
        tipo: 'pericia_treinada',
        nome: `${T20_SKILLS[item.skill].label}${item.specialty ? ` (${item.specialty})` : ''}`,
      };
    case 'nivel':
      return {
        tipo: item.className ? 'nivel_de_classe' : 'nivel_de_personagem',
        nome: item.className ?? 'Personagem',
        valor: item.level,
      };
    case 'poder':
      return { tipo: 'poder', nome: item.name };
    case 'poderes_da_tormenta':
      return { tipo: item.type, nome: 'Outros poderes da Tormenta', valor: item.count };
    case 'magia':
      return {
        tipo: 'magia',
        nome: item.name ?? 'Lançar magias',
        ...(item.circle ? { valor: item.circle } : {}),
      };
    default:
      return { tipo: item.type, nome: item.text };
  }
}

function requirementsOf(systemId: SystemId, entry: CatalogEntry, description: string) {
  const data = record(entry.data);
  let prerequisite = text(data.prerequisite) || text(data.requires);
  if (systemId === 'tormenta20' && entry.kind === 'feat') {
    prerequisite = t20PowerPrerequisite({
      ...(entry.entryKey ? { key: entry.entryKey, id: `${entry.bookKey}:${entry.entryKey}` } : {}),
      prerequisite,
      text: description,
    });
  }
  const list: { tipo: string; nome: string; valor?: number }[] =
    systemId === 'tormenta20' && prerequisite
      ? t20Prerequisites(prerequisite).map(requirementView)
      : [];
  if (systemId === 'dnd5e') {
    const parts: string[] = [];
    if (typeof data.minLevel === 'number') {
      list.push({ tipo: 'nivel', nome: 'Nível', valor: data.minLevel });
      parts.push(`Nível ${data.minLevel}`);
    }
    const score = record(data.minScore);
    if (Array.isArray(score.abilities) && typeof score.value === 'number') {
      const name = score.abilities.filter((item) => typeof item === 'string').join(' ou ');
      list.push({ tipo: 'atributo', nome: name, valor: score.value });
      parts.push(`${name} ${score.value}`);
    }
    if (!prerequisite) prerequisite = parts.join(', ');
  }
  return { pre_requisitos: prerequisite, pre_requisitos_lista: list };
}

/** Só os valores escritos na magia. Defesa e Reflexos dependem da ficha. */
function monsterSummary(description: string) {
  const value = (pattern: RegExp) => description.match(pattern)?.[1]?.trim() ?? null;
  const attributes: Record<string, number> = {};
  const attributePattern =
    /\b(For(?:ça)?|Des(?:treza)?|Con(?:stituição)?|Int(?:eligência)?|Sab(?:edoria)?|Car(?:isma)?)\s*[:=]?\s*([+−-]?\d+)/giu;
  for (const match of description.matchAll(attributePattern)) {
    if (match[1] && match[2])
      attributes[plain(match[1]).slice(0, 3)] = Number(match[2].replace('−', '-'));
  }
  const orders = [...description.matchAll(/\b(Mover|Atacar|Lançar Magia)\s*[.:–—-]\s*/giu)];
  const hp =
    value(/(\d+)\s*(?:pontos de vida|PV)\b/i) ?? value(/\b(?:PV|pontos de vida)\s*[:=]?\s*(\d+)/i);
  return {
    pv: hp === null ? null : Number(hp),
    deslocamento: value(/deslocamento\s*(?:de|:)?\s*(\d+(?:[.,]\d+)?\s*m)\b/i),
    atributos: attributes,
    ordens: orders.map((order, index) => {
      const start = (order.index ?? 0) + order[0].length;
      const end = orders[index + 1]?.index ?? description.length;
      return {
        nome: order[1] ?? '',
        descricao:
          description
            .slice(start, end)
            .split(/\n\s*\n|\n\s*\+\d+\s*PM/i)[0]
            ?.trim() ?? '',
      };
    }),
  };
}

function ruleView(systemId: SystemId, entry: CatalogEntry, detail: boolean) {
  const description = descriptionOf(entry);
  const cost = costOf(systemId, entry, description);
  const data = record(entry.data);
  const spell = systemId === 'tormenta20' && entry.kind === 'spell';
  return {
    chave: entry.key,
    nome: entry.name,
    tipo: entry.kind,
    fonte: entry.source,
    ...(entry.bookId
      ? { livro_id: entry.bookId, chave_livro: entry.bookKey, chave_entrada: entry.entryKey }
      : {}),
    pagina: pageNumber(data),
    descricao: description,
    custo: cost,
    ...requirementsOf(systemId, entry, description),
    dados: spell ? { ...data, cost } : data,
    ...(detail && spell && plain(entry.name) === 'conjurar monstro'
      ? { resumo: monsterSummary(description) }
      : {}),
  };
}

function matchesClass(entry: CatalogEntry, wanted: Set<string>, spellTypes: Set<string>): boolean {
  const data = record(entry.data);
  if (entry.kind === 'class' && wanted.has(plain(entry.name))) return true;
  if (entry.kind === 'spell' && spellTypes.size) {
    const type = plain(text(data.type));
    if (type === 'universal' || spellTypes.has('universal') || spellTypes.has(type)) return true;
  }
  const names = [data.owners, data.classes, data.classId, data.className, data.class].flat();
  return names.some((name) => typeof name === 'string' && wanted.has(plain(name)));
}

async function catalog(call: ApiCall) {
  const systemId = systemOf(call);
  const query = pageQuery(call.query);
  const type = plain(field(query, 'tipo'));
  const search = plain(field(query, 'busca'));
  const klass = plain(field(query, 'classe'));
  const circle = field(query, 'circulo');
  if (circle && !/^[0-9]$/.test(circle)) throw invalid('Use um círculo de 0 a 9.', 'circulo');

  const accepts = (kind: string) =>
    ruleKind(kind) && (!circle || kind === 'spell') && matchesKind(systemId, kind, type);
  const entries = field(query, 'livro') ? [] : await systemCatalog(systemId, accepts);
  const books = await accessibleBooks(call, systemId);
  const wanted = new Set([klass]);
  const spellTypes = new Set<string>();
  if (klass && systemId === 'dnd5e') {
    for (const item of Object.values(SRD_CLASSES)) {
      if (plain(item.name) === klass || item.id === klass) {
        wanted.add(item.id);
        wanted.add(plain(item.name));
      }
    }
  }

  // O mesmo livro pode vir do meu exemplar e do da campanha: cada regra aparece uma vez.
  const seen = new Set<string>();
  const own = (access: Access) => Number(access.gm || access.pack.ownerId === call.context.userId);
  for (const access of [...books].sort((a, b) => own(b) - own(a))) {
    const kinds = access.kinds.filter(
      (kind) => accepts(kind) || (klass && kind === 'class' && systemId === 'tormenta20'),
    );
    if (!kinds.length) continue;
    const rows = await listBookEntries(call.context.client, [access.pack.id], kinds);
    for (const row of rows) {
      if (!kinds.includes(row.kind)) continue;
      if (klass && row.kind === 'class' && [plain(row.name), plain(row.key)].includes(klass)) {
        wanted.add(plain(row.name));
        wanted.add(plain(row.key));
        const casting = record(record(row.data).spellcasting);
        if (typeof casting.type === 'string') spellTypes.add(plain(casting.type));
      }
      const identity = `${access.pack.bookKey}:${row.kind}:${row.key}`;
      if (!accepts(row.kind) || seen.has(identity)) continue;
      seen.add(identity);
      entries.push(fromBook(access, row));
    }
  }

  const filtered = entries.filter((entry) => {
    const data = record(entry.data);
    if (circle && (data.circle ?? data.level) !== Number(circle)) return false;
    if (klass && !matchesClass(entry, wanted, spellTypes)) return false;
    if (!search) return true;
    const haystack = plain(
      [entry.name, text(data.name), entry.entryKey, entry.source, descriptionOf(entry)].join(' '),
    );
    return search.split(/\s+/).every((word) => haystack.includes(word));
  });
  filtered.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') || a.key.localeCompare(b.key));
  const page = paginate(filtered, query);
  return {
    ...page,
    itens: page.itens.map((entry) => ruleView(systemId, entry, false)),
    ...(systemId === 'dnd5e' || systemId === 'som-das-seis'
      ? { licenca: getSystem(systemId).license }
      : {}),
  };
}

async function detail(call: ApiCall) {
  const systemId = systemOf(call);
  const key = call.params.chave ?? '';
  const [source, kind, entryKey, extra] = key.split(':');
  if (!source || !kind || !entryKey || extra !== undefined || !ruleKind(kind))
    throw notFound('a regra');

  let entry: CatalogEntry | undefined;
  if (source === 'base') {
    if (field(call.query, 'campanha')) await accessibleBooks(call, systemId);
    const entries = await systemCatalog(systemId, (candidate) => candidate === kind);
    entry = entries.find((item) => item.key === key);
  } else {
    if (!uuidSchema.safeParse(source).success) throw notFound('a regra');
    const access = (await accessibleBooks(call, systemId)).find((item) => item.pack.id === source);
    if (!access || !access.kinds.includes(kind)) throw notFound('a regra');
    const row = await getBookEntry(call.context.client, source, kind, entryKey);
    if (row && row.kind === kind && row.key === entryKey) entry = fromBook(access, row);
  }
  if (!entry) throw notFound('a regra');
  return {
    ...ruleView(systemId, entry, true),
    ...(source === 'base' && (systemId === 'dnd5e' || systemId === 'som-das-seis')
      ? { licenca: getSystem(systemId).license }
      : {}),
  };
}

export const bookRoutes: ApiRoute[] = [
  {
    method: 'GET',
    path: 'livros',
    scope: 'livros',
    handler: async (call) => {
      const query = pageQuery(call.query);
      const books = await accessibleBooks(call, field(query, 'sistema'));
      return { body: paginate(books.map(bookView), query) };
    },
  },
  {
    method: 'GET',
    path: 'livros/busca',
    scope: 'livros',
    handler: async (call) => ({ body: await passages(call) }),
  },
  {
    method: 'GET',
    path: 'regras/:sistema',
    scope: 'livros',
    handler: async (call) => ({ body: await catalog(call) }),
  },
  {
    method: 'GET',
    path: 'regras/:sistema/guia',
    scope: 'livros',
    // `async` para um filtro inválido virar resposta de erro, e não uma exceção fora da promessa.
    // eslint-disable-next-line @typescript-eslint/require-await
    handler: async (call) => {
      const guide = SYSTEM_QUICK_GUIDES[systemOf(call)];
      const query = pageQuery(call.query);
      const cards = searchGuide(guide.cards, field(query, 'busca'));
      return {
        body: {
          fonte: guide.source,
          exemplos: guide.examples,
          ...paginate(cards, query),
        },
      };
    },
  },
  {
    method: 'GET',
    path: 'regras/:sistema/:chave',
    scope: 'livros',
    handler: async (call) => ({ body: await detail(call) }),
  },
];
