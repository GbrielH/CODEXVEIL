import {
  addLibraryEntry,
  adjustCharacterResource,
  createLibraryFolder,
  deleteLibraryFolder,
  getBoard,
  getCampaign,
  getCharacter,
  getCreature,
  getSession,
  getSessionCast,
  listBlockBranches,
  listBodyTransfers,
  listCampaignItems,
  listCampaignMaps,
  listCampaignNpcSheets,
  listCharacterResources,
  listCreatures,
  listLibraryFolders,
  listSessionBlocks,
  listSessionCastReferences,
  listVehicleRecipients,
  removeLibraryEntry,
  saveBlockBranches,
  saveCharacterSheet,
  setCharacterNpcState,
  setCreatureArchived,
  setCreatureKind,
  setSessionCastMember,
  transferVehicle,
  updateLibraryEntry,
  updateLibraryFolder,
  type BodyTransfer,
  type CharacterDetail,
  type CodexveilClient,
  type LibraryEntry,
  type LibraryFolder,
} from '@codexveil/database';
import { applyBodySwap, planBodySwap, undoBodySwap } from '@codexveil/database/body-swap';
import {
  MAX_BRANCH_BUTTONS,
  MAX_BRANCH_LABEL,
  parseBranchTarget,
  rollDiceLocally,
  type BranchButton,
} from '@codexveil/domain';
import {
  CP_MAX_VEHICLES,
  CP_PLATE_COST,
  CP_VEHICLE_EMBLEMS,
  CYBERPUNK_RESOURCE_KEYS,
  buyItem,
  changePlate,
  chromePurchaseCheck,
  computeCyberpunkDerived,
  isCpBookReady,
  logMoneyChange,
  newVehicle,
  parseCyberpunkSheet,
  removeCyberware,
  removeVehicle,
  updateVehicle,
  vehicleRoomRule,
  type CpVehicle,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { uuidSchema } from '@codexveil/validation';
import { z } from 'zod';
import { parseBoardItems } from '@/components/boards/board-items';
import { campaignBookPacks, loadCyberpunkBook, ownReadyBookPacks } from '@/lib/books';
import { ApiError, invalid, notFound, parseWith } from './http';
import type { ApiCall, ApiReply, ApiRoute } from './routes';

/**
 * Rotas de organização do mestre: grupos e pastas da Biblioteca, estado do NPC (morto, tipo), cromo
 * de NPC pronto, elenco da sessão e botões de ramificação.
 */
export const libraryRoutes: ApiRoute[] = [];
const route = (definition: ApiRoute) => libraryRoutes.push(definition);

const id = (call: ApiCall, name = 'id') => {
  const value = call.params[name] ?? '';
  if (!uuidSchema.safeParse(value).success) throw notFound();
  return value;
};
const ok = (body: unknown, status = 200, targetId?: string): ApiReply => ({
  status,
  body,
  ...(targetId ? { targetId } : {}),
});

async function gmCampaign(call: ApiCall, campaignId = id(call)) {
  const campaign = await getCampaign(call.context.client, campaignId, call.context.userId);
  if (!campaign) throw notFound('a campanha');
  if (campaign.role === 'player')
    throw new ApiError(
      403,
      'sem_permissao',
      'Só o mestre da campanha organiza a Biblioteca, o elenco e as ramificações.',
    );
  return campaign;
}

// --- Grupos e pastas ------------------------------------------------------------------------------

const entryView = (entry: LibraryEntry) => ({
  id: entry.id,
  pasta_id: entry.folderId,
  npc_id: entry.creatureId,
  personagem_id: entry.characterId,
  item_id: entry.itemId,
  mapa_id: entry.mapId,
  imagem: entry.imagePath,
  titulo: entry.title,
  texto: entry.body,
});
const folderView = (folder: LibraryFolder) => ({
  id: folder.id,
  campanha_id: folder.campaignId,
  tipo: folder.kind,
  nome: folder.name,
  ordem: folder.sortOrder,
  /** Grupo ou pasta em que este fica (`null` = principal). */
  dentro_de: folder.parentId,
  conteudo: folder.entries.map(entryView),
});

async function folderOf(client: CodexveilClient, folderId: string) {
  const { data } = await client
    .from('library_folders')
    .select('campaign_id')
    .eq('id', folderId)
    .maybeSingle();
  if (!data) throw notFound('o grupo ou a pasta');
  const folder = (await listLibraryFolders(client, data.campaign_id)).find(
    (entry) => entry.id === folderId,
  );
  if (!folder) throw notFound('o grupo ou a pasta');
  return folder;
}

/** O banco também confere; aqui a resposta diz o que está errado com `dentro_de`. */
async function checkParent(
  call: ApiCall,
  campaignId: string,
  kind: LibraryFolder['kind'],
  parentId: string,
  selfId?: string,
) {
  const folders = await listLibraryFolders(call.context.client, campaignId);
  const parent = folders.find((entry) => entry.id === parentId);
  if (!parent || parent.kind !== kind || parent.parentId || parentId === selfId)
    throw invalid(
      '`dentro_de` é o id de um grupo (ou pasta) principal desta campanha, do mesmo tipo. Há um nível só de subgrupo.',
      'dentro_de',
    );
  if (selfId && folders.some((entry) => entry.parentId === selfId))
    throw invalid('Este grupo já tem subgrupos: tire-os antes.', 'dentro_de');
}

route({
  method: 'GET',
  path: 'campanhas/:id/pastas',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await gmCampaign(call);
    const kind = call.query.get('tipo');
    if (kind !== null && kind !== 'grupo' && kind !== 'pasta')
      throw invalid('Use `tipo=grupo` ou `tipo=pasta`.', 'tipo');
    const folders = await listLibraryFolders(call.context.client, campaign.id);
    return ok(folders.filter((folder) => !kind || folder.kind === kind).map(folderView));
  },
});

const folderName = z.string().trim().min(1, 'Dê um nome.').max(60);
const order = z.number().int().min(0).max(1000);

route({
  method: 'POST',
  path: 'campanhas/:id/pastas',
  scope: 'biblioteca',
  audit: { action: 'pasta.criar', target: 'pasta' },
  handler: async (call) => {
    const campaign = await gmCampaign(call);
    const input = parseWith(
      z.object({
        tipo: z.enum(['grupo', 'pasta'], {
          error: 'Use `grupo` (NPCs, inimigos e itens) ou `pasta` (aba Personalizada).',
        }),
        nome: folderName,
        ordem: order.optional(),
        dentro_de: uuidSchema.nullish(),
      }),
      call.body,
    );
    if (input.dentro_de) await checkParent(call, campaign.id, input.tipo, input.dentro_de);
    const folderId = await createLibraryFolder(call.context.client, campaign.id, {
      kind: input.tipo,
      name: input.nome,
      parentId: input.dentro_de ?? null,
      ...(input.ordem === undefined ? {} : { sortOrder: input.ordem }),
    });
    return ok(folderView(await folderOf(call.context.client, folderId)), 201, folderId);
  },
});

route({
  method: 'PATCH',
  path: 'pastas/:id',
  scope: 'biblioteca',
  audit: { action: 'pasta.editar', target: 'pasta' },
  handler: async (call) => {
    const input = parseWith(
      z
        .object({ nome: folderName, ordem: order, dentro_de: uuidSchema.nullable() })
        .partial()
        .strict(),
      call.body,
    );
    const folder = await folderOf(call.context.client, id(call));
    if (input.dentro_de)
      await checkParent(call, folder.campaignId, folder.kind, input.dentro_de, folder.id);
    await updateLibraryFolder(call.context.client, id(call), {
      ...(input.nome === undefined ? {} : { name: input.nome }),
      ...(input.ordem === undefined ? {} : { sortOrder: input.ordem }),
      ...(input.dentro_de === undefined ? {} : { parentId: input.dentro_de }),
    });
    return ok(folderView(await folderOf(call.context.client, id(call))));
  },
});

route({
  method: 'DELETE',
  path: 'pastas/:id',
  scope: 'biblioteca',
  audit: { action: 'pasta.apagar', target: 'pasta' },
  handler: async (call) => {
    await folderOf(call.context.client, id(call));
    await deleteLibraryFolder(call.context.client, id(call));
    return ok(null, 204);
  },
});

const entrySchema = z
  .object({
    npc_id: uuidSchema.optional(),
    personagem_id: uuidSchema.optional(),
    item_id: uuidSchema.optional(),
    mapa_id: uuidSchema.optional(),
    imagem: z.string().min(1).max(400).optional(),
    titulo: z.string().trim().max(120).optional(),
    texto: z.string().trim().max(4000).optional(),
  })
  .strict();

route({
  method: 'POST',
  path: 'pastas/:id/conteudo',
  scope: 'biblioteca',
  audit: { action: 'pasta.guardar', target: 'pasta_item' },
  handler: async (call) => {
    const { client } = call.context;
    const folder = await folderOf(client, id(call));
    const input = parseWith(entrySchema, call.body);
    const references = [
      input.npc_id,
      input.personagem_id,
      input.item_id,
      input.mapa_id,
      input.imagem,
    ].filter(Boolean);
    if (references.length > 1)
      throw invalid('Guarde uma coisa por vez: mande só um dos ids (ou a imagem).');
    if (!references.length && !input.titulo)
      throw invalid(
        'Mande `npc_id`, `personagem_id`, `item_id`, `mapa_id`, `imagem` ou, para uma anotação, `titulo`.',
      );
    if (folder.kind === 'grupo' && !input.npc_id && !input.personagem_id && !input.item_id)
      throw invalid(
        'Grupo guarda NPC, inimigo ou item: mande `npc_id`, `personagem_id` ou `item_id`.',
      );
    // O banco também confere; aqui a resposta diz qual id está errado.
    const found = input.npc_id
      ? (await listCreatures(client, folder.campaignId)).some((item) => item.id === input.npc_id)
      : input.item_id
        ? (await listCampaignItems(client, folder.campaignId)).some(
            (item) => item.id === input.item_id,
          )
        : input.mapa_id
          ? (await listCampaignMaps(client, folder.campaignId)).some(
              (item) => item.id === input.mapa_id,
            )
          : true;
    if (!found) throw notFound('isso nesta campanha');
    const entryId = await addLibraryEntry(client, folder, {
      ...(input.npc_id ? { creatureId: input.npc_id } : {}),
      ...(input.personagem_id ? { characterId: input.personagem_id } : {}),
      ...(input.item_id ? { itemId: input.item_id } : {}),
      ...(input.mapa_id ? { mapId: input.mapa_id } : {}),
      ...(input.imagem ? { imagePath: input.imagem } : {}),
      ...(input.titulo ? { title: input.titulo } : {}),
      ...(input.texto ? { body: input.texto } : {}),
    });
    // `null`: já estava na pasta (guardar de novo não duplica).
    const fresh = await folderOf(client, folder.id);
    return ok(folderView(fresh), entryId ? 201 : 200, entryId ?? folder.id);
  },
});

route({
  method: 'PATCH',
  path: 'pastas-conteudo/:id',
  scope: 'biblioteca',
  audit: { action: 'pasta.mover', target: 'pasta_item' },
  handler: async (call) => {
    const input = parseWith(
      z
        .object({
          pasta_id: uuidSchema,
          titulo: z.string().trim().max(120),
          texto: z.string().trim().max(4000),
          ordem: z.number().int().min(0).max(10000),
        })
        .partial()
        .strict(),
      call.body,
    );
    if (!Object.keys(input).length)
      throw invalid('Mande `pasta_id` para mover, ou `titulo`, `texto` ou `ordem`.');
    await updateLibraryEntry(call.context.client, id(call), {
      ...(input.pasta_id === undefined ? {} : { folderId: input.pasta_id }),
      ...(input.titulo === undefined ? {} : { title: input.titulo }),
      ...(input.texto === undefined ? {} : { body: input.texto }),
      ...(input.ordem === undefined ? {} : { sortOrder: input.ordem }),
    });
    return ok({ id: id(call), ...input });
  },
});

route({
  method: 'DELETE',
  path: 'pastas-conteudo/:id',
  scope: 'biblioteca',
  audit: { action: 'pasta.tirar', target: 'pasta_item' },
  handler: async (call) => {
    await removeLibraryEntry(call.context.client, id(call));
    return ok(null, 204);
  },
});

// --- Morto/arquivado e NPC ↔ Inimigo --------------------------------------------------------------

const stateSchema = z
  .object({
    tipo: z.enum(['npc', 'monster'], { error: 'Use `npc` ou `monster` (inimigo).' }),
    morto: z.boolean({ error: '`morto` é true ou false.' }),
  })
  .partial()
  .strict();
const readState = (body: unknown) => {
  const input = parseWith(stateSchema, body);
  if (!Object.keys(input).length) throw invalid('Mande `tipo` e/ou `morto`.');
  return input;
};

route({
  method: 'PUT',
  path: 'npcs/:id/estado',
  scope: 'biblioteca',
  audit: { action: 'npc.estado', target: 'npc' },
  handler: async (call) => {
    const { client } = call.context;
    const input = readState(call.body);
    const creature = await getCreature(client, id(call), false);
    if (!creature) throw notFound('o NPC');
    if (creature.npcCharacterId)
      throw invalid(
        `Este é o cartão público de uma ficha completa. Mude a ficha: \`PUT /personagens/${creature.npcCharacterId}/npc\`.`,
      );
    // Só a categoria muda: foto, ficha, segredos, grupo, liberação e "morto" ficam como estão.
    if (input.tipo && input.tipo !== creature.kind)
      await setCreatureKind(client, creature.id, input.tipo);
    if (input.morto !== undefined) await setCreatureArchived(client, creature.id, input.morto);
    return ok(await getCreature(client, id(call), true));
  },
});

route({
  method: 'PUT',
  path: 'personagens/:id/npc',
  scope: 'biblioteca',
  audit: { action: 'npc_ficha.estado', target: 'personagem' },
  handler: async (call) => {
    const { client, userId } = call.context;
    const input = readState(call.body);
    const character = await getCharacter(client, id(call), userId);
    if (!character) throw notFound('o personagem');
    if (!character.npc)
      throw invalid('Isto vale só para ficha completa de NPC/inimigo guardada numa campanha.');
    await setCharacterNpcState(client, character.id, {
      ...(input.tipo ? { kind: input.tipo } : {}),
      ...(input.morto === undefined ? {} : { archived: input.morto }),
    });
    const fresh = await getCharacter(client, character.id, userId);
    return ok({ id: character.id, nome: character.name, npc: fresh?.npc ?? null });
  },
});

// --- Cromo de NPC já criado -----------------------------------------------------------------------

/** Quem mexe no cromo pela API: o mestre, em NPC dele ou em ficha da mesa dele. */
async function chromeSheetOf(call: ApiCall): Promise<{
  character: CharacterDetail;
  sheet: CyberpunkSheet;
}> {
  const character = await getCharacter(call.context.client, id(call), call.context.userId);
  if (!character) throw notFound('o personagem');
  if (character.systemId !== 'cyberpunk-red')
    throw invalid('Cromo é do Cyberpunk RED: esta ficha é de outro sistema.');
  if (character.viewer.membership?.role !== 'gm')
    throw new ApiError(
      403,
      'sem_permissao',
      'Só o mestre instala ou tira cromo por aqui. O jogador compra pela ficha.',
    );
  return { character, sheet: parseCyberpunkSheet(character.sheet) };
}

/** Livro da campanha da ficha ou, sem ele, o do dono da chave. */
async function characterBook(call: ApiCall, character: CharacterDetail) {
  const { client, userId } = call.context;
  const homeId = character.campaign?.id ?? character.npc?.campaignId;
  const campaign = homeId ? await getCampaign(client, homeId, userId) : null;
  const book = await loadCyberpunkBook(
    client,
    campaign ? await campaignBookPacks(client, campaign) : [],
  );
  return isCpBookReady(book)
    ? book
    : loadCyberpunkBook(client, await ownReadyBookPacks(client, userId));
}

/** Grava a ficha, acerta PV e Sorte máximos e devolve os números como ficaram. */
async function saveChrome(call: ApiCall, character: CharacterDetail, sheet: CyberpunkSheet) {
  const { client } = call.context;
  const saved = await saveCharacterSheet(client, character.id, character.version, {
    sheet: { ...sheet, humanity: { ...sheet.humanity, full: true } },
  });
  const derived = computeCyberpunkDerived(sheet);
  for (const resource of await listCharacterResources(client, character.id)) {
    const max =
      resource.key === CYBERPUNK_RESOURCE_KEYS.health
        ? derived.maxHp
        : resource.key === CYBERPUNK_RESOURCE_KEYS.luck
          ? derived.stats.luck
          : null;
    if (max !== null && resource.max !== max)
      await adjustCharacterResource(client, resource.id, 'set_max', max);
  }
  return {
    versao: saved.version,
    cromo: sheet.cyberware,
    humanidade: { atual: sheet.humanity.current, maxima: derived.humanityMax },
    stats: derived.stats,
    pv_maximo: derived.maxHp,
  };
}

const chromeSchema = z
  .object({
    /** Chave da peça no catálogo (`cyberbraco`, `sandevistan`…). */
    peca: z.string().trim().min(1, 'Diga a `peca` (a chave dela no livro).').max(120),
    /** Lado ou perícia, como na loja: `direito`, `esquerdo`, `par`, ou a perícia do chip. */
    detalhe: z.string().trim().max(120).optional(),
    /** `id` da peça instalada em que a opção entra. */
    dentro_de: z.string().trim().max(120).optional(),
    medica: z.boolean().default(false),
    /** Padrão: não cobra o dinheiro do NPC. */
    cobrar: z.boolean().default(false),
    confirmar: z.boolean().default(false),
  })
  .strict();

route({
  method: 'POST',
  path: 'personagens/:id/cromo',
  scope: 'personagens',
  audit: { action: 'cromo.instalar', target: 'personagem' },
  handler: async (call) => {
    const input = parseWith(chromeSchema, call.body);
    const { character, sheet } = await chromeSheetOf(call);
    const book = await characterBook(call, character);
    const item = book.cyberware.find((entry) => entry.key === input.peca);
    if (!item)
      throw invalid(
        'Não achamos esta peça no livro da campanha. Use a chave do catálogo, por exemplo `cyberbraco` ou `sandevistan`.',
        'peca',
      );
    const line = {
      kind: 'cp_cyberware' as const,
      key: item.key,
      quantity: 1,
      ...(input.detalhe ? { detail: input.detalhe } : {}),
      ...(input.dentro_de ? { host: input.dentro_de } : {}),
      ...(input.medica ? { grade: 'medica' as const } : {}),
    };
    const check = chromePurchaseCheck(sheet, book, line, { gm: true });
    if (check?.blocked) throw invalid(check.blocked, 'peca');
    if ((check?.duplicate || check?.danger) && !input.confirmar)
      throw invalid(
        `${[check.duplicate, check.danger].filter(Boolean).join(' ')} Para instalar mesmo assim, mande \`"confirmar": true\`.`,
        'confirmar',
      );
    const bought = await buyItem(
      (expression) =>
        Promise.resolve(
          rollDiceLocally(expression)?.dice.flatMap((group) => [...group.values]) ?? null,
        ),
      sheet,
      book,
      line,
      'padrao',
      !input.cobrar,
    );
    if (!bought) throw invalid('O dinheiro da ficha não cobre a peça. Mande `"cobrar": false`.');
    return ok(
      {
        ...(await saveChrome(
          call,
          character,
          logMoneyChange(sheet, bought.sheet, { text: `Compra: ${item.name}` }),
        )),
        humanidade_perdida: bought.humanity,
        custo: bought.cost,
      },
      201,
      character.id,
    );
  },
});

route({
  method: 'DELETE',
  path: 'personagens/:id/cromo/:peca',
  scope: 'personagens',
  audit: { action: 'cromo.tirar', target: 'personagem' },
  handler: async (call) => {
    const { character, sheet } = await chromeSheetOf(call);
    const pieceId = call.params.peca ?? '';
    if (!sheet.cyberware.some((piece) => piece.id === pieceId))
      throw notFound('esta peça no corpo (use o `id` que vem em `cromo`)');
    return ok(await saveChrome(call, character, removeCyberware(sheet, pieceId)));
  },
});

// --- Transferência de corpo (Receptáculo) ---------------------------------------------------------

const bodyView = (item: BodyTransfer) => ({
  id: item.id,
  corpo_id: item.bodyId,
  corpo: item.bodyName,
  em: item.appliedAt,
  desfeita_em: item.revertedAt,
});

route({
  method: 'GET',
  path: 'personagens/:id/corpo',
  scope: 'ler',
  handler: async (call) => {
    const character = await getCharacter(call.context.client, id(call), call.context.userId);
    if (!character) throw notFound('o personagem');
    if (character.viewer.membership?.role !== 'gm')
      throw new ApiError(403, 'sem_permissao', 'Só o mestre consulta a transferência de corpo.');
    if (character.systemId !== 'cyberpunk-red')
      throw invalid('A transferência de corpo é do Cyberpunk RED: esta ficha é de outro sistema.');
    return ok({
      corpo_atual: parseCyberpunkSheet(character.sheet).vessel,
      historico: (await listBodyTransfers(call.context.client, character.id)).map(bodyView),
    });
  },
});

route({
  method: 'POST',
  path: 'personagens/:id/corpo',
  scope: 'personagens',
  audit: { action: 'corpo.transferir', target: 'personagem' },
  handler: async (call) => {
    const { client, userId } = call.context;
    const input = parseWith(
      z
        .object({
          corpo_id: uuidSchema,
          /** Quanto o corpo soma ao limite de Humanidade, além da EMP do jogador × 10. */
          limite_extra: z.number().int().min(0).max(100).default(0),
          /** `true`: só mostra como a ficha ficaria. */
          previa: z.boolean().default(false),
        })
        .strict(),
      call.body,
    );
    const plan = await planBodySwap(client, userId, {
      characterId: id(call),
      bodyId: input.corpo_id,
      humanityBonus: input.limite_extra,
    });
    const transferId = input.previa ? null : await applyBodySwap(client, plan);
    const derived = computeCyberpunkDerived(plan.sheet);
    return ok(
      {
        transferencia_id: transferId,
        personagem: plan.player.character.name,
        corpo: plan.body.character.name,
        stats: derived.stats,
        pv: plan.hp,
        humanidade: { atual: derived.humanity, maxima: derived.humanityMax },
        cromo: plan.sheet.cyberware.map((piece) => piece.name),
        armadura: plan.sheet.armor,
      },
      transferId ? 201 : 200,
      id(call),
    );
  },
});

route({
  method: 'DELETE',
  path: 'personagens/:id/corpo',
  scope: 'personagens',
  audit: { action: 'corpo.desfazer', target: 'personagem' },
  handler: async (call) => {
    const undone = await undoBodySwap(call.context.client, call.context.userId, id(call));
    return ok({ transferencia_id: undone.id, corpo_deixado: undone.bodyName }, 200, id(call));
  },
});

// --- Veículos -------------------------------------------------------------------------------------

/** O dono mexe nos dele; o mestre, nos de qualquer ficha da mesa. O RLS confere na gravação. */
async function garageOf(call: ApiCall) {
  const { client, userId } = call.context;
  const character = await getCharacter(client, id(call), userId);
  if (!character) throw notFound('o personagem');
  if (character.systemId !== 'cyberpunk-red')
    throw invalid('Veículos são do Cyberpunk RED: esta ficha é de outro sistema.');
  const sheet = parseCyberpunkSheet(character.sheet);
  const vehicle = sheet.vehicles.find((item) => item.id === call.params.veiculo);
  if (call.params.veiculo && !vehicle)
    throw notFound('este veículo na ficha (use o `id` que vem em `veiculos`)');
  return { character, sheet, vehicle };
}
const plateHistory = (vehicle: CpVehicle) =>
  vehicle.plates.map((old) => ({ placa: old.plate, trocada_em: old.at, custo: old.cost }));
const vehicleView = (vehicle: CpVehicle) => ({
  id: vehicle.id,
  chave: vehicle.key,
  nome: vehicle.name,
  apelido: vehicle.nickname,
  custo: vehicle.cost,
  notas: vehicle.notes,
  imagem: vehicle.image,
  placa: vehicle.plate,
  /** Placas que ele já teve, da mais antiga à mais nova. */
  placas: plateHistory(vehicle),
  visual: {
    cor: vehicle.look.color,
    emblema: vehicle.look.emblem,
    descaracterizado: vehicle.look.plain,
  },
});
const garageView = (version: number, sheet: CyberpunkSheet) => ({
  versao: version,
  dinheiro: sheet.money,
  veiculos: sheet.vehicles.map(vehicleView),
});
const saveGarage = async (call: ApiCall, character: CharacterDetail, sheet: CyberpunkSheet) =>
  garageView(
    (await saveCharacterSheet(call.context.client, character.id, character.version, { sheet }))
      .version,
    sheet,
  );

/** Só aparência: nada aqui muda número, combate nem movimento. O que não vier fica como está. */
const lookSchema = z
  .object({
    cor: z
      .string()
      .trim()
      .regex(/^(#[0-9a-f]{6})?$/i, 'Mande a cor como "#rrggbb", ou "" para a cor de fábrica.'),
    emblema: z.enum(['', ...CP_VEHICLE_EMBLEMS], {
      error: `Use um destes emblemas, ou "" para nenhum: ${CP_VEHICLE_EMBLEMS.join(', ')}.`,
    }),
    descaracterizado: z.boolean(),
  })
  .partial()
  .strict();
const FIXED_NAME =
  'O nome do veículo é o do modelo e não muda. Para dar um nome próprio a ele, use `apelido`.';

const DRAWN_PLATE = `A placa é sorteada e não se escolhe. Para trocar por ${CP_PLATE_COST}eb, use POST em \`…/placa\` com o corpo vazio.`;

route({
  method: 'GET',
  path: 'personagens/:id/veiculos',
  scope: 'ler',
  handler: async (call) => {
    const { character, sheet } = await garageOf(call);
    return ok(garageView(character.version, sheet));
  },
});

route({
  method: 'POST',
  path: 'personagens/:id/veiculos',
  scope: 'personagens',
  audit: { action: 'veiculo.criar', target: 'personagem' },
  handler: async (call) => {
    const input = parseWith(
      z
        .object({
          /** Chave no livro: compra pelo preço do mercado, com o nome do modelo. */
          chave: z.string().trim().min(1).max(120).optional(),
          /** Só sem `chave`: o nome do veículo da história, dito uma vez. */
          nome: z.string().trim().min(1).max(160).optional(),
          notas: z.string().trim().max(2000).optional(),
          /** Só nos vendidos por quarto (Iate, Lancha com Cabine, Aerozep); sem ele, o mínimo do livro. */
          quartos: z.number().int().min(1).max(20).optional(),
          cobrar: z.boolean().default(true),
        })
        .strict(),
      call.body,
    );
    if (input.chave && input.nome) throw invalid(FIXED_NAME, 'nome');
    const { character, sheet } = await garageOf(call);
    if (sheet.vehicles.length >= CP_MAX_VEHICLES)
      throw invalid(`A ficha já tem ${CP_MAX_VEHICLES} veículos.`);
    if (!input.chave) {
      if (!input.nome) throw invalid('Mande `chave` (do livro) ou `nome`.', 'nome');
      const added = newVehicle({ name: input.nome, notes: input.notas ?? '' });
      return ok(
        await saveGarage(call, character, { ...sheet, vehicles: [...sheet.vehicles, added] }),
        201,
        character.id,
      );
    }
    const book = await characterBook(call, character);
    const item = book.gear.find(
      (entry) => entry.key === input.chave && entry.data.type === 'vehicle',
    );
    if (!item) throw invalid('Não achamos este veículo no livro da campanha.', 'chave');
    if (input.quartos !== undefined) {
      const rule = vehicleRoomRule(item.data.text);
      if (!rule) throw invalid('Este veículo não é vendido por quarto.', 'quartos');
      if (input.quartos < rule.min)
        throw invalid(`O livro pede pelo menos ${rule.min} quartos neste veículo.`, 'quartos');
    }
    const bought = await buyItem(
      () => Promise.resolve(null),
      sheet,
      book,
      {
        kind: 'cp_gear',
        key: item.key,
        quantity: 1,
        ...(input.quartos ? { detail: `quartos:${input.quartos}` } : {}),
      },
      'padrao',
      !input.cobrar,
    );
    if (!bought)
      throw invalid(
        'O dinheiro da ficha não cobre o veículo. Mande `"cobrar": false` para dar de graça.',
      );
    const newest = bought.sheet.vehicles.at(-1)!;
    const paid = logMoneyChange(sheet, bought.sheet, { text: `Compra: ${item.name}` });
    return ok(
      await saveGarage(
        call,
        character,
        input.notas === undefined ? paid : updateVehicle(paid, newest.id, { notes: input.notas }),
      ),
      201,
      character.id,
    );
  },
});

route({
  method: 'PATCH',
  path: 'personagens/:id/veiculos/:veiculo',
  scope: 'personagens',
  audit: { action: 'veiculo.editar', target: 'personagem' },
  handler: async (call) => {
    const input = parseWith(
      z
        .object({
          nome: z.undefined({ error: FIXED_NAME }),
          placa: z.undefined({ error: DRAWN_PLATE }),
          notas: z.string().trim().max(2000),
          apelido: z.string().trim().max(60),
          visual: lookSchema,
        })
        .partial()
        .strict(),
      call.body,
    );
    const { character, sheet, vehicle } = await garageOf(call);
    const { cor, emblema, descaracterizado } = input.visual ?? {};
    return ok(
      await saveGarage(
        call,
        character,
        updateVehicle(sheet, vehicle!.id, {
          ...(input.notas === undefined ? {} : { notes: input.notas }),
          ...(input.apelido === undefined ? {} : { nickname: input.apelido }),
          look: {
            color: cor ?? vehicle!.look.color,
            emblem: emblema ?? vehicle!.look.emblem,
            plain: descaracterizado ?? vehicle!.look.plain,
          },
        }),
      ),
    );
  },
});

route({
  method: 'DELETE',
  path: 'personagens/:id/veiculos/:veiculo',
  scope: 'personagens',
  audit: { action: 'veiculo.tirar', target: 'personagem' },
  handler: async (call) => {
    const { character, sheet, vehicle } = await garageOf(call);
    return ok(await saveGarage(call, character, removeVehicle(sheet, vehicle!.id)));
  },
});

const plateView = (version: number, sheet: CyberpunkSheet, vehicle: CpVehicle) => ({
  versao: version,
  dinheiro: sheet.money,
  veiculo_id: vehicle.id,
  nome: vehicle.name,
  placa: vehicle.plate,
  placas: plateHistory(vehicle),
  custo_da_troca: CP_PLATE_COST,
});

route({
  method: 'GET',
  path: 'personagens/:id/veiculos/:veiculo/placa',
  scope: 'ler',
  handler: async (call) => {
    const { character, sheet, vehicle } = await garageOf(call);
    return ok(plateView(character.version, sheet, vehicle!));
  },
});

route({
  method: 'POST',
  path: 'personagens/:id/veiculos/:veiculo/placa',
  scope: 'personagens',
  audit: { action: 'veiculo.trocar_placa', target: 'personagem' },
  handler: async (call) => {
    parseWith(
      z.object({ placa: z.undefined({ error: DRAWN_PLATE }).optional() }).strict(),
      call.body ?? {},
    );
    const { character, sheet, vehicle } = await garageOf(call);
    const change = changePlate(sheet, vehicle!.id, new Date().toISOString());
    if (!change.ok)
      throw invalid(
        `A troca de placa custa ${CP_PLATE_COST}eb e a ficha tem ${sheet.money}eb. Nada foi trocado.`,
      );
    const { versao } = await saveGarage(
      call,
      character,
      logMoneyChange(sheet, change.sheet, {
        text: `Placa nova: ${change.plate} (${vehicle!.nickname || vehicle!.name})`,
      }),
    );
    const changed = change.sheet.vehicles.find((item) => item.id === vehicle!.id)!;
    return ok(
      { placa_anterior: change.before, ...plateView(versao, change.sheet, changed) },
      200,
      character.id,
    );
  },
});

route({
  method: 'POST',
  path: 'personagens/:id/veiculos/:veiculo/transferir',
  scope: 'personagens',
  audit: { action: 'veiculo.transferir', target: 'personagem' },
  handler: async (call) => {
    const { client } = call.context;
    const { para } = parseWith(z.object({ para: uuidSchema }).strict(), call.body);
    const { character, sheet, vehicle } = await garageOf(call);
    const to = (await listVehicleRecipients(client, character.id)).find((item) => item.id === para);
    if (!to)
      throw invalid(
        'O veículo só passa para outro personagem de Cyberpunk RED da mesma campanha (NPC, só o mestre).',
        'para',
      );
    // Veículo que ainda estava no inventário antigo: grava primeiro a lista nova.
    await saveCharacterSheet(client, character.id, character.version, { sheet });
    const vehicleId = await transferVehicle(client, character.id, vehicle!.id, to.id);
    return ok(
      { veiculo_id: vehicleId, nome: vehicle!.name, de: character.name, para: to.name },
      200,
      to.id,
    );
  },
});

// --- Elenco da sessão -----------------------------------------------------------------------------

async function gmSession(call: ApiCall) {
  const session = await getSession(call.context.client, id(call));
  if (!session) throw notFound('a sessão');
  await gmCampaign(call, session.campaignId);
  return session;
}

async function castView(call: ApiCall, session: { id: string; campaignId: string }) {
  const { client } = call.context;
  const [cast, references, creatures, sheets] = await Promise.all([
    getSessionCast(client, session.id),
    listSessionCastReferences(client, session.id),
    listCreatures(client, session.campaignId),
    listCampaignNpcSheets(client, session.campaignId),
  ]);
  const everyone = [
    ...creatures.map((npc) => ({ id: npc.id, name: npc.name, kind: npc.kind, full: false })),
    ...sheets.map((npc) => ({ id: npc.id, name: npc.name, kind: npc.npcKind, full: true })),
  ];
  const inScript = new Set(references.script);
  const onBoard = new Set(references.board);
  const attached = new Set([...cast.creatureIds, ...cast.characterIds]);
  return everyone
    .filter((entry) => attached.has(entry.id) || inScript.has(entry.id) || onBoard.has(entry.id))
    .map((entry) => ({
      ...(entry.full ? { personagem_id: entry.id } : { npc_id: entry.id }),
      nome: entry.name,
      tipo: entry.kind,
      anexado: attached.has(entry.id),
      no_roteiro: inScript.has(entry.id),
      no_quadro: onBoard.has(entry.id),
    }));
}

route({
  method: 'GET',
  path: 'sessoes/:id/elenco',
  scope: 'ler',
  handler: async (call) => ok(await castView(call, await gmSession(call))),
});

route({
  method: 'PUT',
  path: 'sessoes/:id/elenco',
  scope: 'sessoes',
  audit: { action: 'sessao.elenco', target: 'sessao' },
  handler: async (call) => {
    const session = await gmSession(call);
    const input = parseWith(
      z
        .object({
          npc_id: uuidSchema.optional(),
          personagem_id: uuidSchema.optional(),
          incluir: z.boolean().default(true),
        })
        .strict(),
      call.body,
    );
    if (Boolean(input.npc_id) === Boolean(input.personagem_id))
      throw invalid('Mande `npc_id` (ficha básica) ou `personagem_id` (ficha completa).');
    await setSessionCastMember(call.context.client, {
      sessionId: session.id,
      campaignId: session.campaignId,
      ...(input.npc_id ? { creatureId: input.npc_id } : { characterId: input.personagem_id! }),
      included: input.incluir,
    });
    return ok(await castView(call, session));
  },
});

// --- Ramificações do roteiro ----------------------------------------------------------------------

const branchSchema = z.object({
  botoes: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(64).optional(),
        rotulo: z
          .string()
          .trim()
          .min(1, 'Escreva o rótulo do botão.')
          .max(MAX_BRANCH_LABEL, `O rótulo vai até ${MAX_BRANCH_LABEL} letras.`),
        destino: z
          .string()
          .refine(
            (value) => parseBranchTarget(value) !== null,
            'O destino é `bloco:<id>` (roteiro) ou `quadro:<id do quadro>:<id do cartão>`.',
          ),
      }),
    )
    .max(MAX_BRANCH_BUTTONS, `Cada bloco tem até ${MAX_BRANCH_BUTTONS} botões.`),
});

async function branchBlock(call: ApiCall) {
  const { data } = await call.context.client
    .from('session_blocks')
    .select('id, session_id, campaign_id')
    .eq('id', id(call))
    .maybeSingle();
  if (!data) throw notFound('o bloco');
  await gmCampaign(call, data.campaign_id);
  return data;
}

/** O botão com o destino aberto: a Moon lê para onde ele leva sem outra chamada. */
const branchView = (button: BranchButton) => {
  const target = parseBranchTarget(button.target);
  return {
    id: button.id,
    rotulo: button.label,
    destino: button.target,
    ...(target?.kind === 'bloco'
      ? { bloco_id: target.blockId }
      : target
        ? { quadro_id: target.boardId, cartao_id: target.itemId }
        : {}),
  };
};

route({
  method: 'GET',
  path: 'roteiro/:id/ramificacoes',
  scope: 'ler',
  handler: async (call) => {
    const block = await branchBlock(call);
    const all = await listBlockBranches(call.context.client, [block.id]);
    return ok((all[block.id] ?? []).map(branchView));
  },
});

route({
  method: 'PUT',
  path: 'roteiro/:id/ramificacoes',
  scope: 'sessoes',
  audit: { action: 'roteiro.ramificar', target: 'bloco' },
  handler: async (call) => {
    const { client } = call.context;
    const block = await branchBlock(call);
    const { botoes } = parseWith(branchSchema, call.body);
    const blocks = new Set((await listSessionBlocks(client, block.session_id)).map((b) => b.id));
    for (const [index, button] of botoes.entries()) {
      const target = parseBranchTarget(button.destino)!;
      const board = target.kind === 'quadro' ? await getBoard(client, target.boardId) : null;
      const exists =
        target.kind === 'bloco'
          ? blocks.has(target.blockId)
          : board?.campaignId === block.campaign_id &&
            parseBoardItems(board.items).some((item) => item.id === target.itemId);
      if (!exists)
        throw invalid(
          `O destino de "${button.rotulo}" não existe nesta sessão.`,
          `botoes.${index}.destino`,
        );
    }
    const buttons = botoes.map((button) => ({
      id: button.id ?? crypto.randomUUID(),
      label: button.rotulo,
      target: button.destino,
    }));
    await saveBlockBranches(client, block.campaign_id, block.id, buttons);
    return ok(buttons.map(branchView));
  },
});

route({
  method: 'DELETE',
  path: 'roteiro/:id/ramificacoes',
  scope: 'sessoes',
  audit: { action: 'roteiro.ramificar', target: 'bloco' },
  handler: async (call) => {
    const block = await branchBlock(call);
    await saveBlockBranches(call.context.client, block.campaign_id, block.id, []);
    return ok(null, 204);
  },
});
