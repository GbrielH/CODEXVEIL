import {
  addMapToken,
  createBoard,
  createCampaign,
  createCampaignHandout,
  createCampaignInvite,
  createCampaignNote,
  createCreature,
  createSession,
  createSessionBlock,
  controlCampaignMusic,
  createMapFromImage,
  createSessionMap,
  boardFilePaths,
  deleteBoard,
  deleteCampaign,
  deleteCampaignHandout,
  deleteCampaignNote,
  deleteCharacter,
  deleteCreature,
  deleteMapToken,
  deleteSession,
  deleteSessionBlock,
  deleteSessionMap,
  getBoard,
  getCampaign,
  getCharacter,
  getCreature,
  getSession,
  getCampaignMusic,
  getSessionMap,
  gridForImage,
  playCampaignMusic,
  hasSessionTranscriptExpired,
  listBoards,
  controlCampaignVideo,
  listBoardVideoIds,
  listVideosById,
  playCutscene,
  listCampaignCharacters,
  isCampaignFilePath,
  listCampaignHandouts,
  listCampaignInvites,
  listCampaignMaps,
  listCampaignNotes,
  listCampaignNpcSheets,
  listCharacterAbilities,
  listCharacterConditions,
  listCharacterItems,
  listCharacterResources,
  listCreatures,
  listMapTokens,
  listMyCampaigns,
  listMyCharacters,
  listSessionBlocks,
  listSessionMaps,
  listSessionTranscript,
  listSessions,
  publishSession,
  releaseBoardItem,
  releaseNpcSheet,
  reorderSessionBlocks,
  revokeCampaignInvite,
  saveBoardItems,
  saveCharacterSheet,
  setActiveMap,
  setCampaignHandoutRevealed,
  setCreatureVisibility,
  updateBoard,
  updateCampaign,
  updateCampaignHandout,
  updateCampaignNote,
  updateCreature,
  updateCreatureGmData,
  updateMapToken,
  updateSession,
  updateSessionBlock,
  updateSessionMap,
  type ApiScope,
  type CampaignDetail,
  type CharacterDetail,
  type CodexveilClient,
  type StoredSessionBlock,
} from '@codexveil/database';
import { SHARED_VISIBILITIES, TOKEN_SIZES } from '@codexveil/domain';
import { findSystem } from '@codexveil/rpg-systems';
import {
  CREATURE_KINDS,
  campaignCreateSchema,
  campaignUpdateSchema,
  creatureSchema,
  inviteCreateSchema,
  noteSchema,
  sessionBlockContentSchema,
  sessionBlockSchema,
  sessionCreateSchema,
  sessionUpdateSchema,
  uuidSchema,
} from '@codexveil/validation';
import { z } from 'zod';
import {
  boardReleaseFields,
  musicCommand,
  parseBoardItems,
  personIdOf,
  type BoardItem,
  type PdfItem,
  type VideoItem,
  ownHandoutId,
} from '@/components/boards/board-items';
import { loadCampaignPeople, type CampaignPerson } from '@/lib/campaign-people';
import { createCharacterFromApi } from '@/lib/api/characters';
import { SpotifyError, findSpotifyTrack } from '@/lib/spotify';
import {
  deleteVideo,
  finishVideoUpload,
  startVideoUpload,
  sweepVideoTrash,
  videoFinishSchema,
  videoStartSchema,
} from '@/lib/videos';
import { calculatedNumbers, splitAbilities } from '@/lib/character-contents';
import { linkCharacterToCampaign, unlinkCharacter, type LinkResult } from '@/lib/character-link';
import { siteUrl } from '@/lib/env';
import { requireScope, type ApiContext } from './auth';
import { PDF_URL_SECONDS, discardPdf, pdfUrl, receivePdf, removeFreePdf } from './board-files';
import {
  hideFromPlayers,
  keepHiddenNumbers,
  keepMissingParts,
  keepVehicleFields,
  playerFeeling,
  withFullHumanity,
} from './character-view';
import {
  addParticipant,
  changeHp,
  prepareCombat,
  readCombat,
  removeParticipant,
  stepCombat,
  updateCombat,
  updateParticipant,
} from './combat';
import { ApiError, invalid, notFound, paginate, parseWith } from './http';
import { imageUrl, uploadImage } from './images';
import { bookRoutes } from './book-routes';
import { gadgetRoutes } from './gadget-routes';
import { cyberpunkRoutes } from './cyberpunk-routes';
import { libraryRoutes } from './library-routes';
import { guarded, videoRoutes } from './video-routes';

export type ApiMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface ApiCall {
  context: ApiContext;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
}

export interface ApiReply {
  status?: number;
  body: unknown;
  /** Id do alvo para o registro de auditoria (quando a rota cria algo). */
  targetId?: string;
}

export interface ApiRoute {
  method: ApiMethod;
  path: string;
  /** Permissão exigida; `null` = qualquer chave válida. */
  scope: ApiScope | null;
  handler: (call: ApiCall) => Promise<ApiReply>;
  /** Registro de auditoria: ação e tipo do alvo (o id vem do parâmetro `:id` ou da resposta). */
  audit?: { action: string; target: string };
  /** `imagem`: o corpo é um arquivo (puro ou em base64), com limite próprio; `pdf`: idem. */
  body?: 'imagem' | 'pdf';
}

// --- Ajudantes ----------------------------------------------------------------------------------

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

const bodyObject = (body: unknown): Record<string, unknown> => {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw invalid('Mande um objeto JSON no corpo.');
  return body as Record<string, unknown>;
};

async function campaignOf(call: ApiCall, campaignId = id(call)): Promise<CampaignDetail> {
  const campaign = await getCampaign(call.context.client, campaignId, call.context.userId);
  if (!campaign) throw notFound('a campanha');
  return campaign;
}

const isGm = (campaign: CampaignDetail) => campaign.role !== 'player';

async function sessionOf(client: CodexveilClient, sessionId: string) {
  const session = await getSession(client, sessionId);
  if (!session) throw notFound('a sessão');
  return session;
}

const versionSchema = z
  .number({ error: 'Mande a `versao` atual (leia o recurso antes).' })
  .int()
  .min(0);

/** Selo de privacidade das anotações, igual ao da tela. */
const NOTE_SEAL = { author: 'Só você', gm: 'Só mestre', members: 'Compartilhada' } as const;

// --- Rotas --------------------------------------------------------------------------------------

const routes: ApiRoute[] = [];
const route = (definition: ApiRoute) => routes.push(definition);
// Rotas da rodada de 21/12/2026 (organização da Biblioteca, cromo de NPC, ramificações, vídeos).
routes.push(...libraryRoutes, ...cyberpunkRoutes, ...gadgetRoutes, ...videoRoutes, ...bookRoutes);

// Quem é a chave (o "Testar conexão" do assistente e do Muse).
route({
  method: 'GET',
  path: 'whoami',
  scope: null,
  handler: ({ context }) =>
    Promise.resolve(
      ok({
        dono: { id: context.userId, nome: context.userName },
        chave: {
          id: context.key.id,
          nome: context.key.name,
          prefixo: context.key.prefix,
          permissoes: context.key.scopes,
          criada_em: context.key.createdAt,
          expira_em: context.key.expiresAt,
          primeiro_uso_em: context.key.firstUsedAt,
        },
      }),
    ),
});

// Campanhas ---------------------------------------------------------------------------------------

route({
  method: 'GET',
  path: 'campanhas',
  scope: 'ler',
  handler: async ({ context, query }) =>
    ok(paginate(await listMyCampaigns(context.client, context.userId), query)),
});

route({
  method: 'POST',
  path: 'campanhas',
  scope: 'campanhas',
  audit: { action: 'campanha.criar', target: 'campanha' },
  handler: async (call) => {
    const input = parseWith(campaignCreateSchema, call.body);
    const campaignId = await createCampaign(call.context.client, input);
    return ok(await campaignOf(call, campaignId), 201, campaignId);
  },
});

route({
  method: 'GET',
  path: 'campanhas/:id',
  scope: 'ler',
  handler: async (call) => ok(await campaignOf(call)),
});

route({
  method: 'PATCH',
  path: 'campanhas/:id',
  scope: 'campanhas',
  audit: { action: 'campanha.editar', target: 'campanha' },
  handler: async (call) => {
    const current = await campaignOf(call);
    const body = bodyObject(call.body);
    const input = parseWith(campaignUpdateSchema, {
      name: current.name,
      description: current.description,
      partySheetsVisible: current.settings.partySheetsVisible,
      playersCanEditSheets: current.settings.playersCanEditSheets,
      ...body,
    });
    await updateCampaign(call.context.client, current.id, input);
    return ok(await campaignOf(call));
  },
});

route({
  method: 'DELETE',
  path: 'campanhas/:id',
  scope: 'campanhas',
  audit: { action: 'campanha.apagar', target: 'campanha' },
  handler: async (call) => {
    const current = await campaignOf(call);
    // A tela pede para digitar o nome; a API pede o nome em `?confirmar=`.
    if (call.query.get('confirmar') !== current.name)
      throw invalid(
        'Apagar a campanha não tem volta. Para confirmar, mande o nome exato dela em `?confirmar=`.',
        'confirmar',
      );
    await deleteCampaign(call.context.client, current.id);
    await sweepVideoTrash(call.context.client).catch(() => undefined);
    return ok(null, 204);
  },
});

route({
  method: 'GET',
  path: 'campanhas/:id/convites',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const invites = await listCampaignInvites(call.context.client, campaign.id, { limit: 200 });
    return ok(paginate(invites, call.query));
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/convites',
  scope: 'campanhas',
  audit: { action: 'convite.criar', target: 'convite' },
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const input = parseWith(inviteCreateSchema, call.body);
    const invite = await createCampaignInvite(call.context.client, campaign.id, input);
    return ok(
      { id: invite.id, codigo: invite.code, link: `${siteUrl()}/convite/${invite.code}` },
      201,
      invite.id,
    );
  },
});

route({
  method: 'DELETE',
  path: 'convites/:id',
  scope: 'campanhas',
  audit: { action: 'convite.revogar', target: 'convite' },
  handler: async (call) => {
    await revokeCampaignInvite(call.context.client, id(call));
    return ok(null, 204);
  },
});

// Sessões e roteiro -------------------------------------------------------------------------------

route({
  method: 'GET',
  path: 'campanhas/:id/sessoes',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await campaignOf(call);
    return ok(paginate(await listSessions(call.context.client, campaign.id), call.query));
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/sessoes',
  scope: 'sessoes',
  audit: { action: 'sessao.criar', target: 'sessao' },
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const input = parseWith(sessionCreateSchema, call.body);
    const sessionId = await createSession(call.context.client, campaign.id, input);
    return ok(await sessionOf(call.context.client, sessionId), 201, sessionId);
  },
});

route({
  method: 'GET',
  path: 'sessoes/:id',
  scope: 'ler',
  handler: async (call) => ok(await sessionOf(call.context.client, id(call))),
});

route({
  method: 'PATCH',
  path: 'sessoes/:id',
  scope: 'sessoes',
  audit: { action: 'sessao.editar', target: 'sessao' },
  handler: async (call) => {
    const current = await sessionOf(call.context.client, id(call));
    const { versao, ...body } = bodyObject(call.body);
    const version = parseWith(versionSchema, versao ?? current.version);
    const input = parseWith(sessionUpdateSchema, {
      title: current.title,
      scheduledAt: current.scheduledAt,
      isPublished: current.isPublished,
      isExtra: current.isExtra,
      mode: current.mode,
      physicalDice: current.physicalDice,
      recap: current.recap,
      ...body,
    });
    await updateSession(call.context.client, current.id, version, input);
    return ok(await sessionOf(call.context.client, current.id));
  },
});

route({
  method: 'DELETE',
  path: 'sessoes/:id',
  scope: 'sessoes',
  audit: { action: 'sessao.apagar', target: 'sessao' },
  handler: async (call) => {
    const current = await sessionOf(call.context.client, id(call));
    await deleteSession(call.context.client, current.id);
    return ok(null, 204);
  },
});

route({
  method: 'GET',
  path: 'sessoes/:id/roteiro',
  scope: 'ler',
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    return ok(paginate(await listSessionBlocks(call.context.client, session.id), call.query));
  },
});

const newBlockSchema = z.object({
  visibility: z.enum(SHARED_VISIBILITIES).default('gm'),
  content: sessionBlockContentSchema,
  /** "Para liberar na mesa" (aparece no painel de liberar sem pedir confirmação). */
  revealable: z.boolean().default(false),
  /** Posição no roteiro; sem ela, o bloco entra no fim. */
  position: z.number().int().min(0).optional(),
});

/** Liberar bloco não marcado pede confirmação explícita, como o painel da tela. */
function checkUnmarked(blocks: readonly StoredSessionBlock[], confirmed: unknown) {
  const unmarked = blocks.filter((block) => !block.revealable);
  if (unmarked.length && confirmed !== true)
    throw invalid(
      `${unmarked.length === 1 ? 'Um trecho não está marcado' : `${unmarked.length} trechos não estão marcados`} "Para liberar na mesa": era roteiro só do mestre. Para liberar mesmo assim, mande \`"confirmar_nao_marcados": true\`.`,
      'confirmar_nao_marcados',
    );
}

route({
  method: 'POST',
  path: 'sessoes/:id/roteiro',
  scope: 'sessoes',
  audit: { action: 'roteiro.criar_bloco', target: 'bloco' },
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    const body = bodyObject(call.body);
    const input = parseWith(newBlockSchema, body);
    parseWith(sessionBlockSchema, { visibility: input.visibility, content: input.content });
    if (input.visibility === 'members' && !input.revealable && body.confirmar_nao_marcados !== true)
      checkUnmarked([{ revealable: false } as StoredSessionBlock], body.confirmar_nao_marcados);
    const existing = await listSessionBlocks(call.context.client, session.id);
    const position =
      input.position ?? existing.reduce((max, block) => Math.max(max, block.position + 1), 0);
    let block = await createSessionBlock(call.context.client, {
      sessionId: session.id,
      campaignId: session.campaignId,
      position,
      visibility: input.visibility,
      content: input.content,
    });
    if (input.revealable)
      block = await updateSessionBlock(call.context.client, block.id, { revealable: true });
    return ok(block, 201, block.id);
  },
});

async function blockOf(client: CodexveilClient, blockId: string) {
  const { data, error } = await client
    .from('session_blocks')
    .select('id, session_id')
    .eq('id', blockId)
    .maybeSingle();
  if (error || !data) throw notFound('o bloco');
  const blocks = await listSessionBlocks(client, data.session_id);
  const block = blocks.find((entry) => entry.id === blockId);
  if (!block) throw notFound('o bloco');
  return block;
}

route({
  method: 'PATCH',
  path: 'roteiro/:id',
  scope: 'sessoes',
  audit: { action: 'roteiro.editar_bloco', target: 'bloco' },
  handler: async (call) => {
    const current = await blockOf(call.context.client, id(call));
    const body = bodyObject(call.body);
    const patch = parseWith(newBlockSchema.partial(), body);
    const visibility = patch.visibility ?? current.visibility;
    const content = patch.content ?? current.content;
    if (content) parseWith(sessionBlockSchema, { visibility, content });
    const revealable = patch.revealable ?? current.revealable;
    if (visibility === 'members' && current.visibility !== 'members' && !revealable)
      checkUnmarked([current], body.confirmar_nao_marcados);
    const block = await updateSessionBlock(call.context.client, current.id, {
      ...(patch.visibility ? { visibility: patch.visibility } : {}),
      ...(patch.content ? { content: patch.content } : {}),
      ...(patch.revealable === undefined ? {} : { revealable: patch.revealable }),
      ...(patch.position === undefined ? {} : { position: patch.position }),
    });
    return ok(block);
  },
});

route({
  method: 'DELETE',
  path: 'roteiro/:id',
  scope: 'sessoes',
  audit: { action: 'roteiro.apagar_bloco', target: 'bloco' },
  handler: async (call) => {
    const current = await blockOf(call.context.client, id(call));
    await deleteSessionBlock(call.context.client, current.id);
    return ok(null, 204);
  },
});

route({
  method: 'PUT',
  path: 'sessoes/:id/roteiro/ordem',
  scope: 'sessoes',
  audit: { action: 'roteiro.reordenar', target: 'sessao' },
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    const { ids } = parseWith(z.object({ ids: z.array(uuidSchema).min(1).max(500) }), call.body);
    const blocks = await listSessionBlocks(call.context.client, session.id);
    const known = new Set(blocks.map((block) => block.id));
    if (ids.length !== blocks.length || ids.some((blockId) => !known.has(blockId)))
      throw invalid(
        'Mande todos os ids dos blocos desta sessão, uma vez cada, na nova ordem.',
        'ids',
      );
    await reorderSessionBlocks(call.context.client, session.id, ids);
    return ok(await listSessionBlocks(call.context.client, session.id));
  },
});

const releaseSchema = z.object({ blocos: z.array(uuidSchema).min(1).max(200) });

route({
  method: 'POST',
  path: 'sessoes/:id/liberar',
  scope: 'sessoes',
  audit: { action: 'roteiro.liberar', target: 'sessao' },
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    const body = bodyObject(call.body);
    const { blocos } = parseWith(releaseSchema, body);
    const all = await listSessionBlocks(call.context.client, session.id);
    const chosen = blocos.map((blockId) => {
      const block = all.find((entry) => entry.id === blockId);
      if (!block) throw notFound(`o bloco ${blockId} nesta sessão`);
      if (block.type === 'gm_note' || block.type === 'divider')
        throw invalid('Notas privadas do mestre e separadores não são liberados.', 'blocos');
      return block;
    });
    checkUnmarked(
      chosen.filter((block) => block.visibility !== 'members'),
      body.confirmar_nao_marcados,
    );
    const library: string[] = [];
    for (const block of chosen) {
      if (block.visibility !== 'members')
        await updateSessionBlock(call.context.client, block.id, { visibility: 'members' });
      // NPC/inimigo citado no trecho entra na Biblioteca dos jogadores junto, como na tela.
      const creatureId =
        (block.content?.type === 'npc_ref' || block.content?.type === 'monster_ref') &&
        block.content.data.creatureId
          ? block.content.data.creatureId
          : null;
      if (creatureId) {
        try {
          await setCreatureVisibility(call.context.client, creatureId, 'members');
          library.push(creatureId);
        } catch {
          // Sem a permissão de biblioteca ou registro apagado: o trecho já foi liberado.
        }
      }
    }
    // Os jogadores só enxergam sessões publicadas: liberar publica, como na tela.
    if (!session.isPublished) await publishSession(call.context.client, session.id);
    return ok({ liberados: chosen.map((block) => block.id), biblioteca_liberada: library });
  },
});

route({
  method: 'POST',
  path: 'sessoes/:id/ocultar',
  scope: 'sessoes',
  audit: { action: 'roteiro.ocultar', target: 'sessao' },
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    const { blocos } = parseWith(releaseSchema, call.body);
    const all = await listSessionBlocks(call.context.client, session.id);
    for (const blockId of blocos) {
      const block = all.find((entry) => entry.id === blockId);
      if (!block) throw notFound(`o bloco ${blockId} nesta sessão`);
      if (block.visibility !== 'gm')
        await updateSessionBlock(call.context.client, block.id, { visibility: 'gm' });
    }
    return ok({ ocultados: blocos });
  },
});

// Quadros (a mesma estrutura de itens da tela) -----------------------------------------------------

function boardItemsFrom(raw: unknown) {
  if (!Array.isArray(raw)) throw invalid('Mande `itens` como uma lista.', 'itens');
  if (raw.length > 1000) throw invalid('Um quadro aceita até 1000 itens.', 'itens');
  const items = parseBoardItems(raw);
  if (items.length !== raw.length) {
    const kept = new Set(items.map((item) => item.id));
    const index = raw.findIndex((entry) => {
      const itemId = (entry as { id?: unknown } | null)?.id;
      return typeof itemId !== 'string' || !kept.has(itemId);
    });
    throw invalid(
      `O item ${index} do quadro não segue o formato da tela (note, text, speech, character, frame, image, pdf, video, music ou arrow entre itens que existem; "character" pede "creatureId" ou "characterId"; "buttons" só com destino válido). Veja docs/API.md.`,
      `itens.${index}`,
    );
  }
  const silent = items.findIndex((item) => item.type === 'music' && !musicCommand(item));
  if (silent >= 0)
    throw invalid(`O item ${silent} é uma música sem \`name\` nem \`link\`.`, `itens.${silent}`);
  return items;
}

/** NPCs e inimigos da campanha por id, para conferir e descrever cards e falas do quadro. */
async function boardPeople(call: ApiCall, campaignId: string) {
  const campaign = await campaignOf(call, campaignId);
  const people = await loadCampaignPeople(call.context.client, campaign, { images: false });
  return new Map(people.map((person) => [person.id, person]));
}

/** Personagem de card ou de fala e PDF precisam ser da campanha do quadro. */
async function checkBoardPeople(call: ApiCall, campaignId: string, items: readonly BoardItem[]) {
  items.forEach((item, index) => {
    if (item.type === 'pdf' && !isCampaignFilePath(item.path, campaignId))
      throw invalid(
        `O item ${index} é um PDF de outra campanha. Mande o arquivo por \`POST /quadros/{id}/pdf\`.`,
        `itens.${index}`,
      );
  });
  const videoIds = items.flatMap((item) => (item.type === 'video' ? [item.videoId] : []));
  if (videoIds.length) {
    const found = await listVideosById(call.context.client, campaignId, videoIds);
    const known = new Set(found.map((video) => video.id));
    // O que já estava no quadro e foi apagado na Biblioteca continua editável, como na tela.
    const before = call.params.id
      ? await listBoardVideoIds(call.context.client, campaignId)
      : new Set<string>();
    items.forEach((item, index) => {
      if (item.type === 'video' && !known.has(item.videoId) && !before.has(item.videoId))
        throw invalid(
          `O item ${index} aponta para um vídeo que não é desta campanha. Mande o arquivo por \`POST /quadros/{id}/videos\`.`,
          `itens.${index}`,
        );
    });
  }
  if (!items.some((item) => personIdOf(item))) return;
  const people = await boardPeople(call, campaignId);
  items.forEach((item, index) => {
    const personId = personIdOf(item);
    if (!personId || people.has(personId)) return;
    // Card de quem foi apagado da Biblioteca: o nome guardado mantém o quadro editável.
    if (item.type === 'character' && item.name) return;
    throw invalid(
      `O item ${index} aponta para um personagem que não está na Biblioteca desta campanha.`,
      `itens.${index}`,
    );
  });
}

/** O quadro como a API devolve: cada card ou fala ligada traz `personagem` (só leitura). */
async function boardView(call: ApiCall, boardId: string) {
  const board = await getBoard(call.context.client, boardId);
  if (!board) throw notFound('o quadro');
  const items = parseBoardItems(board.items);
  const people = items.some((item) => personIdOf(item))
    ? await boardPeople(call, board.campaignId)
    : new Map<string, CampaignPerson>();
  return {
    ...board,
    items: items.map((item) => {
      const personId = personIdOf(item);
      if (item.type === 'music') return { ...item, comando: musicCommand(item) };
      if (!personId) return item;
      const person = people.get(personId);
      return {
        ...item,
        personagem: person
          ? { id: person.id, nome: person.name, tipo: person.npcKind, liberado: person.released }
          : null,
      };
    }),
  };
}

/** Item liberável de um quadro que o dono da chave mestra. */
async function boardItemOf(call: ApiCall) {
  const { client } = call.context;
  const board = await getBoard(client, id(call));
  if (!board) throw notFound('o quadro');
  const campaign = await campaignOf(call, board.campaignId);
  if (!isGm(campaign))
    throw new ApiError(403, 'sem_permissao', 'Só o mestre libera itens do quadro.');
  const items = parseBoardItems(board.items);
  const item = items.find((entry) => entry.id === call.params.item);
  if (!item) throw notFound('este item no quadro');
  if (item.type === 'video')
    throw invalid(
      'Vídeo não é liberado: toque para a mesa com `POST /quadros/{id}/itens/{item}/video`.',
    );
  if (item.type === 'arrow' || item.type === 'frame' || item.type === 'music')
    throw invalid('Setas, molduras e músicas não são liberadas aos jogadores.');
  const person =
    item.type === 'character'
      ? (await boardPeople(call, campaign.id)).get(personIdOf(item) ?? '')
      : undefined;
  if (item.type === 'character') {
    requireScope(call.context, 'biblioteca');
    if (!person) throw notFound('o personagem deste card na Biblioteca');
  }
  return { client, board, campaign, items, item, person };
}

route({
  method: 'POST',
  path: 'quadros/:id/itens/:item/liberar',
  scope: 'sessoes',
  audit: { action: 'quadro.liberar_item', target: 'quadro' },
  handler: async (call) => {
    const { client, board, campaign, items, item, person } = await boardItemOf(call);
    if (item.type === 'character' && person) {
      const creatureId = person.publicCardId
        ? (await setCreatureVisibility(client, person.publicCardId, 'members'), person.publicCardId)
        : await releaseNpcSheet(client, campaign.id, {
            characterId: person.id,
            name: person.name,
            subtitle: '',
            kind: person.npcKind,
          });
      return ok({ item_id: item.id, liberado: true, npc_id: creatureId }, 200, board.id);
    }
    // Nada no quadro é marcado para os jogadores: a chave confirma, como a tela pergunta.
    if (bodyObject(call.body ?? {}).confirmar !== true)
      throw invalid(
        'O quadro é só do mestre. Para liberar este item mesmo assim, mande `"confirmar": true`.',
        'confirmar',
      );
    const handoutId = await releaseBoardItem(client, campaign.id, {
      handoutId: ownHandoutId(item, items),
      ...boardReleaseFields(item, items),
      imagePath: item.type === 'image' ? item.path : null,
      file: item.type === 'pdf' ? { path: item.path, name: item.name } : null,
    });
    if (handoutId !== item.handoutId)
      await saveBoardItems(
        client,
        board.id,
        items.map((entry) => (entry.id === item.id ? { ...entry, handoutId } : entry)),
        board.version,
      );
    return ok({ item_id: item.id, liberado: true, revelacao_id: handoutId }, 200, board.id);
  },
});

route({
  method: 'POST',
  path: 'quadros/:id/itens/:item/ocultar',
  scope: 'sessoes',
  audit: { action: 'quadro.ocultar_item', target: 'quadro' },
  handler: async (call) => {
    const { client, board, item, person } = await boardItemOf(call);
    if (person) {
      if (person.publicCardId) await setCreatureVisibility(client, person.publicCardId, 'gm');
    } else if (item.handoutId) await setCampaignHandoutRevealed(client, item.handoutId, false);
    return ok({ item_id: item.id, liberado: false }, 200, board.id);
  },
});

/** O PDF como a API devolve: nome, se está liberado e um endereço temporário para ler. */
async function pdfView(call: ApiCall, item: PdfItem, revealed: ReadonlySet<string>) {
  const url = await pdfUrl(call.context.client, item.path);
  return {
    item_id: item.id,
    nome: item.name,
    tamanho: item.size,
    arquivo: item.path,
    liberado: Boolean(item.handoutId && revealed.has(item.handoutId)),
    revelacao_id: item.handoutId ?? null,
    url,
    url_vale_segundos: url ? PDF_URL_SECONDS : null,
  };
}
const revealedIds = async (call: ApiCall, campaignId: string) =>
  new Set(
    (await listCampaignHandouts(call.context.client, campaignId)).flatMap((handout) =>
      handout.isRevealed ? [handout.id] : [],
    ),
  );
async function gmBoardOf(call: ApiCall) {
  const board = await getBoard(call.context.client, id(call));
  if (!board) throw notFound('o quadro');
  if (!isGm(await campaignOf(call, board.campaignId)))
    throw new ApiError(403, 'sem_permissao', 'Só o mestre mexe nos arquivos do quadro.');
  return board;
}

// O mesmo do menu "Colocar no grid" da tela: mapa novo com a imagem, já mostrado aos jogadores.
route({
  method: 'POST',
  path: 'quadros/:id/itens/:item/grid',
  scope: 'mapas',
  audit: { action: 'quadro.colocar_no_grid', target: 'mapa' },
  handler: async (call) => {
    const { client, board, campaign, items, item } = await boardItemOf(call);
    if (item.type !== 'image')
      throw invalid('Só uma imagem do quadro vai para o grid. Este item é de outro tipo.', 'item');
    if (!board.sessionId) throw invalid('Este quadro não está em nenhuma sessão.');
    const input = parseWith(
      z
        .object({
          nome: z.string().trim().min(1).max(80).optional(),
          colunas: z.number().int().min(4).max(200).optional(),
          linhas: z.number().int().min(4).max(200).optional(),
          mostrar: z.boolean().default(true),
        })
        .strict(),
      call.body ?? {},
    );
    const { title } = boardReleaseFields(item, items);
    const grid = gridForImage(item.w, item.h);
    // Só um dos lados: o outro acompanha a proporção da imagem.
    const cols =
      input.colunas ?? (input.linhas ? clampSide((input.linhas * item.w) / item.h) : grid.cols);
    const rows = input.linhas ?? (input.colunas ? clampSide((cols * item.h) / item.w) : grid.rows);
    const mapId = await createMapFromImage(client, {
      campaignId: campaign.id,
      sessionId: board.sessionId,
      name:
        input.nome ??
        (title === 'Imagem' ? `Mapa: ${board.title}`.slice(0, 80) : title.slice(0, 80)),
      path: item.path,
      cols,
      rows,
      activate: input.mostrar,
    });
    return ok(await getSessionMap(client, mapId), 201, mapId);
  },
});
const clampSide = (value: number) => Math.min(200, Math.max(4, Math.ceil(value - 0.02)));

/** Abaixo de tudo o que já existe no quadro. */
function freeSpot(items: readonly BoardItem[]) {
  const boxes = items.filter((item) => item.type !== 'arrow');
  return {
    x: boxes.length ? Math.min(...boxes.map((box) => box.x)) : 0,
    y: boxes.length ? Math.max(...boxes.map((box) => box.y + box.h)) + 40 : 0,
  };
}

/** Apaga do armazenamento os vídeos que nenhum quadro da campanha usa mais. */
async function removeFreeVideos(call: ApiCall, campaignId: string, ids: Iterable<string>) {
  const { client } = call.context;
  const wanted = [...ids];
  if (!wanted.length) return false;
  const used = await listBoardVideoIds(client, campaignId);
  const free = wanted.filter((videoId) => !used.has(videoId));
  const exists = await listVideosById(client, campaignId, free);
  for (const video of exists) await guarded(() => deleteVideo(client, video.id));
  return exists.length > 0;
}

route({
  method: 'POST',
  path: 'quadros/:id/videos',
  scope: 'sessoes',
  audit: { action: 'quadro.criar_video', target: 'quadro' },
  handler: async (call) => {
    const { client } = call.context;
    const board = await gmBoardOf(call);
    const body = bodyObject(call.body);
    if (body.video_id === undefined) {
      const { nome, tipo, tamanho } = parseWith(
        z.object({ nome: z.string(), tipo: z.string(), tamanho: z.number() }).strict(),
        body,
      );
      const input = parseWith(videoStartSchema, {
        campaignId: board.campaignId,
        sessionId: board.sessionId,
        name: nome,
        contentType: tipo,
        sizeBytes: tamanho,
      });
      const upload = await guarded(() => startVideoUpload(client, input));
      return ok(
        {
          video_id: upload.id,
          envio: {
            metodo: 'PUT',
            url: upload.url,
            cabecalhos: upload.headers,
            expira_em_segundos: upload.expiresIn,
          },
          como: 'Faça PUT do arquivo em `envio.url` com os cabeçalhos indicados e repita esta chamada com `{ "video_id", "duracao"? }`.',
        },
        202,
        board.id,
      );
    }
    const { video_id: videoId, duracao } = parseWith(
      z.object({ video_id: uuidSchema, duracao: z.number().optional() }).strict(),
      body,
    );
    let [video] = await listVideosById(client, board.campaignId, [videoId]);
    if (!video) throw notFound('o vídeo nesta campanha');
    if (!video.ready) {
      const details = parseWith(
        videoFinishSchema,
        duracao === undefined ? {} : { durationSeconds: duracao },
      );
      video = await guarded(() => finishVideoUpload(client, videoId, details));
    }
    // Conferir o arquivo demora: o quadro pode ter sido salvo na tela enquanto isso.
    const current = await gmBoardOf(call);
    const items = parseBoardItems(current.items);
    const again = items.find((item) => item.type === 'video' && item.videoId === videoId);
    if (again) return ok(again, 200, board.id);
    const item: VideoItem = {
      id: crypto.randomUUID(),
      type: 'video',
      videoId,
      name: video.name,
      ...freeSpot(items),
      w: 320,
      h: 230,
    };
    await saveBoardItems(client, board.id, [...items, item], current.version);
    return ok(item, 201, board.id);
  },
});

route({
  method: 'POST',
  path: 'quadros/:id/itens/:item/video',
  scope: 'sessoes',
  audit: { action: 'quadro.tocar_video', target: 'quadro' },
  handler: async (call) => {
    const { client } = call.context;
    const board = await gmBoardOf(call);
    const item = parseBoardItems(board.items).find((entry) => entry.id === call.params.item);
    if (!item) throw notFound('este item no quadro');
    if (item.type !== 'video') throw invalid('Este item do quadro não é um vídeo.');
    const { acao } = parseWith(
      z.object({ acao: z.enum(['tocar', 'pausar', 'retomar', 'fechar']) }).strict(),
      call.body,
    );
    const [video] = await listVideosById(client, board.campaignId, [item.videoId]);
    if (!video?.ready) throw notFound('o vídeo deste card');
    if (acao === 'tocar') await playCutscene(client, video.id);
    else await controlCampaignVideo(client, video.id, acao === 'fechar' ? 'encerrar' : acao);
    return ok({ item_id: item.id, video_id: video.id, acao }, 200, board.id);
  },
});

route({
  method: 'GET',
  path: 'quadros/:id/pdf',
  scope: 'ler',
  handler: async (call) => {
    const board = await gmBoardOf(call);
    const revealed = await revealedIds(call, board.campaignId);
    const pdfs = parseBoardItems(board.items).filter((item) => item.type === 'pdf');
    return ok(await Promise.all(pdfs.map((item) => pdfView(call, item, revealed))));
  },
});

route({
  method: 'POST',
  path: 'quadros/:id/pdf',
  scope: 'sessoes',
  body: 'pdf',
  audit: { action: 'quadro.anexar_pdf', target: 'quadro' },
  handler: async (call) => {
    const { client } = call.context;
    const board = await gmBoardOf(call);
    const received = await receivePdf(call.context, board.campaignId, call.body);
    if (received.step === 'enviar')
      return ok(
        {
          arquivo: received.path,
          enviar_para: received.url,
          como: 'Faça PUT do PDF em `enviar_para` com `content-type: application/pdf` e depois repita esta chamada com `{ "nome", "arquivo" }`.',
        },
        202,
        board.id,
      );
    const items = parseBoardItems(board.items);
    const again = items.find((item) => item.type === 'pdf' && item.path === received.path);
    if (again?.type === 'pdf')
      return ok(
        await pdfView(call, again, await revealedIds(call, board.campaignId)),
        200,
        board.id,
      );
    // Abaixo de tudo o que já existe, para não nascer em cima de outro bloco.
    const item: PdfItem = {
      id: crypto.randomUUID(),
      type: 'pdf',
      path: received.path,
      name: received.name,
      size: received.size,
      ...freeSpot(items),
      w: 300,
      h: 90,
    };
    await saveBoardItems(client, board.id, [...items, item], board.version);
    return ok(await pdfView(call, item, new Set()), 201, board.id);
  },
});

route({
  method: 'DELETE',
  path: 'quadros/:id/itens/:item',
  scope: 'sessoes',
  audit: { action: 'quadro.apagar_item', target: 'quadro' },
  handler: async (call) => {
    const { client } = call.context;
    const board = await gmBoardOf(call);
    const items = parseBoardItems(board.items);
    const item = items.find((entry) => entry.id === call.params.item);
    if (!item) throw notFound('este item no quadro');
    const left = items.filter(
      (entry) =>
        entry.id !== item.id &&
        !(entry.type === 'arrow' && (entry.from === item.id || entry.to === item.id)),
    );
    await saveBoardItems(client, board.id, left, board.version);
    const erased =
      item.type === 'pdf'
        ? await discardPdf(client, board.campaignId, item.path)
        : item.type === 'video'
          ? await removeFreeVideos(call, board.campaignId, [item.videoId])
          : null;
    return ok(
      { item_id: item.id, ...(erased === null ? {} : { arquivo_apagado: erased }) },
      200,
      board.id,
    );
  },
});

route({
  method: 'GET',
  path: 'sessoes/:id/quadros',
  scope: 'ler',
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    return ok(
      paginate(await listBoards(call.context.client, session.campaignId, session.id), call.query),
    );
  },
});

route({
  method: 'POST',
  path: 'sessoes/:id/quadros',
  scope: 'sessoes',
  audit: { action: 'quadro.criar', target: 'quadro' },
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    const body = bodyObject(call.body);
    const { titulo } = parseWith(
      z.object({ titulo: z.string().trim().min(1, 'Dê um título ao quadro.').max(120) }),
      body,
    );
    const items = body.itens === undefined ? [] : boardItemsFrom(body.itens);
    await checkBoardPeople(call, session.campaignId, items);
    const boardId = await createBoard(call.context.client, session.campaignId, session.id, titulo);
    if (items.length) {
      const board = await getBoard(call.context.client, boardId);
      await saveBoardItems(call.context.client, boardId, items, board?.version ?? 0);
    }
    return ok(await boardView(call, boardId), 201, boardId);
  },
});

route({
  method: 'GET',
  path: 'quadros/:id',
  scope: 'ler',
  handler: async (call) => {
    return ok(await boardView(call, id(call)));
  },
});

route({
  method: 'PUT',
  path: 'quadros/:id',
  scope: 'sessoes',
  audit: { action: 'quadro.editar', target: 'quadro' },
  handler: async (call) => {
    const board = await getBoard(call.context.client, id(call));
    if (!board) throw notFound('o quadro');
    const body = bodyObject(call.body);
    const version = parseWith(versionSchema, body.versao);
    const items = body.itens === undefined ? null : boardItemsFrom(body.itens);
    if (items) await checkBoardPeople(call, board.campaignId, items);
    if (body.titulo !== undefined) {
      const { titulo } = parseWith(z.object({ titulo: z.string().trim().min(1).max(120) }), body);
      await updateBoard(call.context.client, board.id, { title: titulo });
    }
    if (items) await saveBoardItems(call.context.client, board.id, items, version);
    return ok(await boardView(call, board.id));
  },
});

route({
  method: 'DELETE',
  path: 'quadros/:id',
  scope: 'sessoes',
  audit: { action: 'quadro.apagar', target: 'quadro' },
  handler: async (call) => {
    const board = await getBoard(call.context.client, id(call));
    if (!board) throw notFound('o quadro');
    const files = await boardFilePaths(call.context.client, board.id);
    const videos = await listBoardVideoIds(call.context.client, board.campaignId, board.id);
    await deleteBoard(call.context.client, board.id);
    // O PDF já liberado segue na Revelação; o resto some junto.
    for (const path of files) await removeFreePdf(call.context.client, path);
    await removeFreeVideos(call, board.campaignId, videos);
    return ok(null, 204);
  },
});

// Biblioteca: NPCs e monstros -----------------------------------------------------------------------

const gmFieldsSchema = z.object({
  notas: z.string().max(8000).optional(),
  segredos: z.string().max(8000).optional(),
  /** Bloco de estatísticas no formato do sistema da campanha (validado pelo módulo do sistema). */
  ficha: z.unknown().optional(),
});

function statBlockFor(campaign: CampaignDetail, raw: unknown) {
  const system = findSystem(campaign.systemId);
  if (!system) throw invalid('O sistema da campanha não aceita ficha de NPC.');
  try {
    return system.parseStatBlock(raw);
  } catch {
    throw invalid(
      'A ficha do NPC não segue o formato do sistema da campanha. Leia um NPC criado pela tela para ver o formato.',
      'mestre.ficha',
    );
  }
}

route({
  method: 'GET',
  path: 'campanhas/:id/npcs',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const kind = call.query.get('tipo');
    if (kind !== null && !(CREATURE_KINDS as readonly string[]).includes(kind))
      throw invalid('Use `tipo=npc` ou `tipo=monster`.', 'tipo');
    const items = await listCreatures(
      call.context.client,
      campaign.id,
      (kind as (typeof CREATURE_KINDS)[number] | null) ?? undefined,
    );
    return ok(paginate(items, call.query));
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/npcs',
  scope: 'biblioteca',
  audit: { action: 'npc.criar', target: 'npc' },
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const { mestre, ...body } = bodyObject(call.body);
    const input = parseWith(creatureSchema, { kind: 'npc', size: 'medium', ...body });
    const gm = parseWith(gmFieldsSchema, mestre ?? {});
    const stats = gm.ficha === undefined ? undefined : statBlockFor(campaign, gm.ficha);
    const creatureId = await createCreature(call.context.client, campaign.id, input);
    if (stats !== undefined || gm.notas || gm.segredos)
      await updateCreatureGmData(call.context.client, creatureId, {
        stats: (stats ?? {}) as never,
        notes: gm.notas ?? '',
        secrets: gm.segredos ?? '',
      });
    return ok(await getCreature(call.context.client, creatureId, true), 201, creatureId);
  },
});

route({
  method: 'GET',
  path: 'npcs/:id',
  scope: 'ler',
  handler: async (call) => {
    // O segredo do mestre só vem para quem é mestre: o RLS esconde o resto.
    const creature = await getCreature(call.context.client, id(call), true);
    if (!creature) throw notFound('o NPC');
    return ok(creature);
  },
});

route({
  method: 'PATCH',
  path: 'npcs/:id',
  scope: 'biblioteca',
  audit: { action: 'npc.editar', target: 'npc' },
  handler: async (call) => {
    const current = await getCreature(call.context.client, id(call), true);
    if (!current) throw notFound('o NPC');
    const { mestre, ...body } = bodyObject(call.body);
    if (Object.keys(body).length) {
      const input = parseWith(creatureSchema.omit({ kind: true }), {
        name: current.name,
        subtitle: current.subtitle,
        description: current.description,
        visibility: current.visibility,
        size: current.size,
        ...body,
      });
      await updateCreature(call.context.client, current.id, input);
    }
    if (mestre !== undefined) {
      const gm = parseWith(gmFieldsSchema, mestre);
      const campaign = await campaignOf(call, current.campaignId);
      const stats =
        gm.ficha === undefined ? (current.gm?.stats ?? {}) : statBlockFor(campaign, gm.ficha);
      await updateCreatureGmData(call.context.client, current.id, {
        stats: stats as never,
        notes: gm.notas ?? current.gm?.notes ?? '',
        secrets: gm.segredos ?? current.gm?.secrets ?? '',
      });
    }
    return ok(await getCreature(call.context.client, current.id, true));
  },
});

route({
  method: 'DELETE',
  path: 'npcs/:id',
  scope: 'biblioteca',
  audit: { action: 'npc.apagar', target: 'npc' },
  handler: async (call) => {
    const current = await getCreature(call.context.client, id(call), false);
    if (!current) throw notFound('o NPC');
    await deleteCreature(call.context.client, current.id);
    return ok(null, 204);
  },
});

for (const [verb, visibility] of [
  ['liberar', 'members'],
  ['ocultar', 'gm'],
] as const)
  route({
    method: 'POST',
    path: `npcs/:id/${verb}`,
    scope: 'biblioteca',
    audit: { action: `npc.${verb}`, target: 'npc' },
    handler: async (call) => {
      const current = await getCreature(call.context.client, id(call), false);
      if (!current) throw notFound('o NPC');
      await setCreatureVisibility(call.context.client, current.id, visibility);
      return ok(await getCreature(call.context.client, current.id, true));
    },
  });

// NPC de ficha completa: criado em POST /personagens com `npcCampaignId`; aqui lista e libera.
route({
  method: 'GET',
  path: 'campanhas/:id/npcs-ficha',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await campaignOf(call);
    return ok(paginate(await listCampaignNpcSheets(call.context.client, campaign.id), call.query));
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/npcs-ficha/:personagem/liberar',
  scope: 'biblioteca',
  audit: { action: 'npc_ficha.liberar', target: 'personagem' },
  handler: async (call) => {
    const campaign = await campaignOf(call);
    if (!isGm(campaign)) throw new ApiError(403, 'sem_permissao', 'Só o mestre libera NPCs.');
    const characterId = id(call, 'personagem');
    const sheets = await listCampaignNpcSheets(call.context.client, campaign.id);
    const npc = sheets.find((entry) => entry.id === characterId);
    if (!npc) throw notFound('a ficha de NPC nesta campanha');
    const creatureId = await releaseNpcSheet(call.context.client, campaign.id, {
      characterId,
      name: npc.name,
      subtitle: '',
    });
    return ok({ npc_id: creatureId, personagem_id: characterId }, 200, characterId);
  },
});

// Música da mesa ----------------------------------------------------------------------------------

/** O que toca agora. Nunca diz quem conectou o Spotify, nem traz token de ninguém. */
async function musicView(client: CodexveilClient, campaignId: string) {
  const music = await getCampaignMusic(client, campaignId);
  return {
    estado: music?.state ?? 'parada',
    posicao_ms: music ? Math.max(0, Math.round(music.positionMs)) : null,
    sessao_id: music?.sessionId ?? null,
    faixa: music
      ? {
          id: music.id,
          titulo: music.title,
          artista: music.artist,
          capa: music.coverUrl,
          duracao_ms: music.durationMs,
          link: `https://open.spotify.com/track/${music.id}`,
        }
      : null,
  };
}

route({
  method: 'GET',
  path: 'sessoes/:id/musica',
  scope: 'ler',
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    return ok(await musicView(call.context.client, session.campaignId));
  },
});

route({
  method: 'POST',
  path: 'sessoes/:id/musica',
  scope: 'sessoes',
  audit: { action: 'musica.controlar', target: 'sessao' },
  handler: async (call) => {
    const { client } = call.context;
    const session = await sessionOf(client, id(call));
    const campaign = await campaignOf(call, session.campaignId);
    if (!isGm(campaign))
      throw new ApiError(403, 'sem_permissao', 'Só o mestre controla a música da mesa.');
    const input = parseWith(
      z
        .object({
          acao: z.enum(['tocar', 'pausar', 'retomar', 'parar'], {
            error: 'Diga a `acao`: tocar, pausar, retomar ou parar.',
          }),
          musica: z.string().trim().max(500).optional(),
        })
        .strict(),
      call.body,
    );
    if (input.acao === 'tocar') {
      if (!input.musica)
        throw invalid('Diga a `musica`: o link da faixa no Spotify ou o nome.', 'musica');
      try {
        await playCampaignMusic(client, {
          campaignId: campaign.id,
          sessionId: session.id,
          track: await findSpotifyTrack(input.musica, ''),
        });
      } catch (error) {
        if (!(error instanceof SpotifyError)) throw error;
        throw new ApiError(
          error.status,
          error.status >= 500
            ? 'indisponivel'
            : error.status === 404
              ? 'nao_encontrado'
              : 'validacao',
          error.message,
          'musica',
        );
      }
    } else await controlCampaignMusic(client, campaign.id, input.acao);
    return ok(await musicView(client, campaign.id), 200, session.id);
  },
});

// Mapas ------------------------------------------------------------------------------------------

const fogRect = z.tuple([
  z.number().int().min(0),
  z.number().int().min(0),
  z.number().int().min(1),
  z.number().int().min(1),
]);
const mapPatchSchema = z
  .object({
    name: z.string().trim().min(1, 'Dê um nome ao mapa.').max(80),
    cols: z.number().int().min(4).max(200),
    rows: z.number().int().min(4).max(200),
    showGrid: z.boolean(),
    fogEnabled: z.boolean(),
    fogRevealed: z.array(fogRect).max(2000),
    fogAutoReveal: z.boolean(),
    lineOfSight: z.boolean(),
  })
  .partial()
  .strict();

route({
  method: 'GET',
  path: 'campanhas/:id/mapas',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await campaignOf(call);
    return ok(paginate(await listCampaignMaps(call.context.client, campaign.id), call.query));
  },
});

route({
  method: 'GET',
  path: 'sessoes/:id/mapas',
  scope: 'ler',
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    return ok(paginate(await listSessionMaps(call.context.client, session.id), call.query));
  },
});

route({
  method: 'POST',
  path: 'sessoes/:id/mapas',
  scope: 'mapas',
  audit: { action: 'mapa.criar', target: 'mapa' },
  handler: async (call) => {
    const session = await sessionOf(call.context.client, id(call));
    const input = parseWith(
      z.object({
        name: z.string().trim().min(1, 'Dê um nome ao mapa.').max(80),
        cols: z.number().int().min(4).max(200).default(30),
        rows: z.number().int().min(4).max(200).default(20),
        // Sem padrão silencioso, como na tela: quem cria decide se o mapa tem quadradinhos.
        showGrid: z.boolean({
          error:
            'Diga se o mapa tem grid: `"showGrid": true` (quadradinhos para mover e medir) ou `false` (só a imagem, cheia na tela).',
        }),
      }),
      call.body,
    );
    const mapId = await createSessionMap(call.context.client, {
      campaignId: session.campaignId,
      sessionId: session.id,
      ...input,
    });
    return ok(await getSessionMap(call.context.client, mapId), 201, mapId);
  },
});

async function mapOf(client: CodexveilClient, mapId: string) {
  const map = await getSessionMap(client, mapId);
  if (!map) throw notFound('o mapa');
  return map;
}

route({
  method: 'GET',
  path: 'mapas/:id',
  scope: 'ler',
  handler: async (call) => {
    const map = await mapOf(call.context.client, id(call));
    return ok({ ...map, tokens: await listMapTokens(call.context.client, map.id) });
  },
});

route({
  method: 'PATCH',
  path: 'mapas/:id',
  scope: 'mapas',
  audit: { action: 'mapa.editar', target: 'mapa' },
  handler: async (call) => {
    const map = await mapOf(call.context.client, id(call));
    const patch = parseWith(mapPatchSchema, call.body);
    const cols = patch.cols ?? map.cols;
    const rows = patch.rows ?? map.rows;
    if (patch.fogRevealed?.some(([x, y, w, h]) => x + w > cols || y + h > rows))
      throw invalid('Uma área revelada passa da borda do mapa.', 'fogRevealed');
    await updateSessionMap(call.context.client, map.id, patch);
    return ok(await mapOf(call.context.client, map.id));
  },
});

route({
  method: 'DELETE',
  path: 'mapas/:id',
  scope: 'mapas',
  audit: { action: 'mapa.apagar', target: 'mapa' },
  handler: async (call) => {
    const map = await mapOf(call.context.client, id(call));
    await deleteSessionMap(call.context.client, map.id);
    return ok(null, 204);
  },
});

route({
  method: 'PUT',
  path: 'campanhas/:id/mapa-ativo',
  scope: 'mapas',
  audit: { action: 'mapa.ativar', target: 'campanha' },
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const { mapa_id: mapId } = parseWith(z.object({ mapa_id: uuidSchema.nullable() }), call.body);
    if (mapId) {
      const map = await mapOf(call.context.client, mapId);
      if (map.campaignId !== campaign.id) throw notFound('o mapa nesta campanha');
    }
    await setActiveMap(call.context.client, campaign.id, mapId);
    return ok({ mapa_ativo: mapId });
  },
});

const tokenSchema = z.object({
  kind: z.enum(['character', 'creature', 'marker']),
  characterId: uuidSchema.nullable().optional(),
  creatureId: uuidSchema.nullable().optional(),
  label: z.string().trim().min(1, 'Dê um nome ao token.').max(60),
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  size: z.enum(TOKEN_SIZES).default('medium'),
  isHidden: z.boolean().default(false),
});

route({
  method: 'POST',
  path: 'mapas/:id/tokens',
  scope: 'mapas',
  audit: { action: 'token.criar', target: 'token' },
  handler: async (call) => {
    const map = await mapOf(call.context.client, id(call));
    const input = parseWith(tokenSchema, call.body);
    if (input.kind === 'character' && !input.characterId)
      throw invalid('Token de personagem precisa do `characterId`.', 'characterId');
    if (input.kind === 'creature' && !input.creatureId)
      throw invalid('Token de NPC precisa do `creatureId`.', 'creatureId');
    if (input.x >= map.cols || input.y >= map.rows)
      throw invalid('A posição fica fora do mapa.', 'x');
    const tokenId = await addMapToken(call.context.client, {
      mapId: map.id,
      campaignId: map.campaignId,
      ...input,
    });
    const tokens = await listMapTokens(call.context.client, map.id);
    return ok(tokens.find((token) => token.id === tokenId) ?? { id: tokenId }, 201, tokenId);
  },
});

route({
  method: 'PATCH',
  path: 'tokens/:id',
  scope: 'mapas',
  audit: { action: 'token.editar', target: 'token' },
  handler: async (call) => {
    const patch = parseWith(
      tokenSchema
        .pick({ label: true, x: true, y: true, size: true, isHidden: true })
        .partial()
        .strict(),
      call.body,
    );
    await updateMapToken(call.context.client, id(call), patch);
    return ok({ id: id(call), ...patch });
  },
});

route({
  method: 'DELETE',
  path: 'tokens/:id',
  scope: 'mapas',
  audit: { action: 'token.apagar', target: 'token' },
  handler: async (call) => {
    await deleteMapToken(call.context.client, id(call));
    return ok(null, 204);
  },
});

// Personagens ------------------------------------------------------------------------------------

/** Ficha como o jogador a vê (também a própria): sem os números que a tela esconde dele. */
const playerView = <T extends { systemId: string; sheet: unknown }>(character: T) => ({
  ...character,
  sheet: hideFromPlayers(character.systemId, character.sheet),
});

/** Quem mestra a campanha da ficha vê e mexe em tudo; os outros, só no que a tela mostra. */
const seesAll = (character: CharacterDetail) => character.viewer.membership?.role === 'gm';

const characterReply = (character: CharacterDetail) =>
  seesAll(character)
    ? character
    : {
        ...character,
        sheet: hideFromPlayers(character.systemId, character.sheet, character.viewer.isOwner),
        ...(character.viewer.isOwner ? playerFeeling(character.systemId, character.sheet) : {}),
      };

route({
  method: 'GET',
  path: 'personagens',
  scope: 'ler',
  handler: async ({ context, query }) =>
    ok(paginate((await listMyCharacters(context.client, context.userId)).map(playerView), query)),
});

route({
  method: 'GET',
  path: 'campanhas/:id/personagens',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const characters = await listCampaignCharacters(call.context.client, campaign.id);
    const visible = characters.map((character) =>
      isGm(campaign) ? character : playerView(character),
    );
    return ok(paginate(visible, call.query));
  },
});

route({
  method: 'POST',
  path: 'personagens',
  scope: 'personagens',
  audit: { action: 'personagem.criar', target: 'personagem' },
  handler: async (call) => {
    const characterId = await createCharacterFromApi(call.context, call.body);
    const character = await getCharacter(call.context.client, characterId, call.context.userId);
    return ok(character && characterReply(character), 201, characterId);
  },
});

route({
  method: 'GET',
  path: 'personagens/:id',
  scope: 'ler',
  handler: async (call) => {
    const character = await getCharacter(call.context.client, id(call), call.context.userId);
    if (!character) throw notFound('o personagem');
    const { client } = call.context;
    const [resources, items, entries, conditions] = await Promise.all([
      listCharacterResources(client, character.id),
      listCharacterItems(client, character.id),
      listCharacterAbilities(client, character.id),
      listCharacterConditions(client, character.id),
    ]);
    const calculated = calculatedNumbers(
      character.systemId,
      character.sheet,
      items,
      conditions.map((condition) => condition.key),
      entries,
    );
    return ok({
      ...characterReply(character),
      resources,
      items,
      ...splitAbilities(entries),
      conditions,
      ...(calculated ? { calculated } : {}),
    });
  },
});

route({
  method: 'PATCH',
  path: 'personagens/:id',
  scope: 'personagens',
  audit: { action: 'personagem.editar', target: 'personagem' },
  handler: async (call) => {
    const character = await getCharacter(call.context.client, id(call), call.context.userId);
    if (!character) throw notFound('o personagem');
    const body = bodyObject(call.body);
    const version = parseWith(versionSchema, body.versao);
    const patch: { name?: string; sheet?: unknown } = {};
    if (body.nome !== undefined)
      patch.name = parseWith(
        z.string().trim().min(1, 'O nome não pode ficar vazio.').max(80),
        body.nome,
      );
    if (body.ficha !== undefined) {
      const system = findSystem(character.systemId);
      if (!system) throw invalid('Sistema desconhecido.');
      try {
        const sent = keepMissingParts(character.sheet, body.ficha);
        patch.sheet = system.parseSheet(
          keepVehicleFields(
            character.systemId,
            character.sheet,
            seesAll(character)
              ? sent
              : keepHiddenNumbers(character.systemId, character.sheet, sent),
          ),
        );
      } catch {
        throw invalid(
          'A ficha não segue o formato do sistema. Leia o personagem, mude só o que precisa e mande a ficha inteira de volta.',
          'ficha',
        );
      }
    }
    if (seesAll(character) && patch.sheet !== undefined)
      patch.sheet = withFullHumanity(character.systemId, patch.sheet);
    if (!Object.keys(patch).length) throw invalid('Mande `nome` e/ou `ficha` para editar.');
    const result = await saveCharacterSheet(call.context.client, character.id, version, patch);
    // A ficha gravada não volta aqui: para o jogador ela traz campos que a tela esconde dele.
    const { version: savedVersion, updatedAt } = result;
    return ok({ id: character.id, resultado: { version: savedVersion, updatedAt } });
  },
});

route({
  method: 'DELETE',
  path: 'personagens/:id',
  scope: 'personagens',
  audit: { action: 'personagem.apagar', target: 'personagem' },
  handler: async (call) => {
    const character = await getCharacter(call.context.client, id(call), call.context.userId);
    if (!character) throw notFound('o personagem');
    if (!character.viewer.isOwner)
      throw new ApiError(403, 'sem_permissao', 'Só o dono apaga o personagem.');
    await deleteCharacter(call.context.client, character.id);
    return ok(null, 204);
  },
});

// Vincular personagem já criado a uma campanha (o mesmo caminho do botão "Vincular" do Grupo) ----

const linkStatus = {
  nao_encontrado: 404,
  sem_permissao: 403,
  conflito: 409,
  validacao: 422,
} as const;

const linkReply = (result: LinkResult): ApiReply => {
  if (!result.ok) {
    const issues = result.issues?.length ? ` O que falta: ${result.issues.join('; ')}` : '';
    throw new ApiError(linkStatus[result.code], result.code, `${result.message}${issues}`);
  }
  return ok(
    { id: result.characterId, nome: result.characterName, campanha_id: result.campaignId },
    200,
    result.characterId,
  );
};

const linkSchema = z.object({
  campanha_id: uuidSchema,
  respostas: z
    .array(
      z.object({
        pergunta: z.string().trim().min(1).max(500),
        resposta: z.string().trim().max(4000),
      }),
    )
    .max(30)
    .optional(),
});

route({
  method: 'POST',
  path: 'personagens/:id/vincular',
  scope: 'personagens',
  audit: { action: 'personagem.vincular', target: 'personagem' },
  handler: async (call) => {
    const body = parseWith(linkSchema, call.body);
    return linkReply(
      await linkCharacterToCampaign(call.context.client, call.context.userId, {
        characterId: id(call),
        campaignId: body.campanha_id,
        ...(body.respostas
          ? { answers: body.respostas.map((r) => ({ question: r.pergunta, answer: r.resposta })) }
          : {}),
      }),
    );
  },
});

route({
  method: 'DELETE',
  path: 'personagens/:id/vincular',
  scope: 'personagens',
  audit: { action: 'personagem.desvincular', target: 'personagem' },
  handler: async (call) =>
    linkReply(await unlinkCharacter(call.context.client, call.context.userId, id(call))),
});

// Anotações (individuais, como na tela) ----------------------------------------------------------

const withSeal = <T extends { visibility: keyof typeof NOTE_SEAL }>(note: T) => ({
  ...note,
  selo: NOTE_SEAL[note.visibility],
});

route({
  method: 'GET',
  path: 'campanhas/:id/anotacoes',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const notes = await listCampaignNotes(call.context.client, campaign.id, { limit: 500 });
    return ok(paginate(notes.map(withSeal), call.query));
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/anotacoes',
  scope: 'campanhas',
  audit: { action: 'anotacao.criar', target: 'anotacao' },
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const input = parseWith(noteSchema, call.body);
    const noteId = await createCampaignNote(call.context.client, campaign.id, input);
    const notes = await listCampaignNotes(call.context.client, campaign.id, { limit: 500 });
    const note = notes.find((entry) => entry.id === noteId);
    return ok(note ? withSeal(note) : { id: noteId }, 201, noteId);
  },
});

async function noteOf(call: ApiCall) {
  const noteId = id(call);
  const { data, error } = await call.context.client
    .from('campaign_notes')
    .select('campaign_id')
    .eq('id', noteId)
    .maybeSingle();
  if (error || !data) throw notFound('a anotação');
  const notes = await listCampaignNotes(call.context.client, data.campaign_id, { limit: 500 });
  const note = notes.find((entry) => entry.id === noteId);
  if (!note) throw notFound('a anotação');
  return note;
}

route({
  method: 'PATCH',
  path: 'anotacoes/:id',
  scope: 'campanhas',
  audit: { action: 'anotacao.editar', target: 'anotacao' },
  handler: async (call) => {
    const note = await noteOf(call);
    const { versao, ...body } = bodyObject(call.body);
    const version = parseWith(versionSchema, versao ?? note.version);
    const input = parseWith(noteSchema, {
      title: note.title,
      body: note.body,
      visibility: note.visibility,
      isPinned: note.isPinned,
      ...body,
    });
    await updateCampaignNote(call.context.client, note.id, version, input);
    return ok(withSeal(await noteOf(call)));
  },
});

route({
  method: 'DELETE',
  path: 'anotacoes/:id',
  scope: 'campanhas',
  audit: { action: 'anotacao.apagar', target: 'anotacao' },
  handler: async (call) => {
    const note = await noteOf(call);
    await deleteCampaignNote(call.context.client, note.id);
    return ok(null, 204);
  },
});

// Revelações (anexos preparados pelo mestre) ------------------------------------------------------

const handoutSchema = z.object({
  title: z.string().trim().min(1, 'Dê um título à revelação.').max(120),
  body: z.string().max(20000).default(''),
  audience: z.enum(['all', 'characters']).default('all'),
  characterIds: z.array(uuidSchema).max(50).default([]),
  isRevealed: z.boolean().default(false),
});

async function handoutOf(call: ApiCall) {
  const handoutId = id(call);
  const { data, error } = await call.context.client
    .from('campaign_handouts')
    .select('campaign_id')
    .eq('id', handoutId)
    .maybeSingle();
  if (error || !data) throw notFound('a revelação');
  const list = await listCampaignHandouts(call.context.client, data.campaign_id);
  const handout = list.find((entry) => entry.id === handoutId);
  if (!handout) throw notFound('a revelação');
  return handout;
}

route({
  method: 'GET',
  path: 'campanhas/:id/revelacoes',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await campaignOf(call);
    return ok(paginate(await listCampaignHandouts(call.context.client, campaign.id), call.query));
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/revelacoes',
  scope: 'sessoes',
  audit: { action: 'revelacao.criar', target: 'revelacao' },
  handler: async (call) => {
    const campaign = await campaignOf(call);
    const input = parseWith(handoutSchema, call.body);
    const handout = await createCampaignHandout(call.context.client, campaign.id, input);
    return ok(handout, 201, handout.id);
  },
});

route({
  method: 'PATCH',
  path: 'revelacoes/:id',
  scope: 'sessoes',
  audit: { action: 'revelacao.editar', target: 'revelacao' },
  handler: async (call) => {
    const current = await handoutOf(call);
    const input = parseWith(handoutSchema, {
      title: current.title,
      body: current.body,
      audience: current.audience,
      characterIds: current.characterIds,
      isRevealed: current.isRevealed,
      ...bodyObject(call.body),
    });
    return ok(await updateCampaignHandout(call.context.client, current.id, input));
  },
});

for (const [verb, revealed] of [
  ['revelar', true],
  ['ocultar', false],
] as const)
  route({
    method: 'POST',
    path: `revelacoes/:id/${verb}`,
    scope: 'sessoes',
    audit: { action: `revelacao.${verb}`, target: 'revelacao' },
    handler: async (call) => {
      const current = await handoutOf(call);
      return ok(await setCampaignHandoutRevealed(call.context.client, current.id, revealed));
    },
  });

route({
  method: 'DELETE',
  path: 'revelacoes/:id',
  scope: 'sessoes',
  audit: { action: 'revelacao.apagar', target: 'revelacao' },
  handler: async (call) => {
    const current = await handoutOf(call);
    await deleteCampaignHandout(call.context.client, current.id);
    // Se o PDF ainda está num quadro, fica lá; senão, vai embora junto.
    if (current.filePath) await removeFreePdf(call.context.client, current.filePath);
    return ok(null, 204);
  },
});

route({
  method: 'GET',
  path: 'revelacoes/:id/pdf',
  scope: 'ler',
  handler: async (call) => {
    const current = await handoutOf(call);
    const url = current.filePath ? await pdfUrl(call.context.client, current.filePath) : null;
    if (!url) throw notFound('um PDF nesta revelação');
    return ok({ nome: current.fileName, url, url_vale_segundos: PDF_URL_SECONDS });
  },
});

// Mesa do mestre: combate ------------------------------------------------------------------------

route({
  method: 'GET',
  path: 'sessoes/:id/combate',
  scope: 'ler',
  handler: async (call) => ok(await readCombat(call.context, id(call))),
});

route({
  method: 'POST',
  path: 'sessoes/:id/combate',
  scope: 'sessoes',
  audit: { action: 'combate.preparar', target: 'sessao' },
  handler: async (call) => ok(await prepareCombat(call.context, id(call), call.body), 201),
});

route({
  method: 'PATCH',
  path: 'sessoes/:id/combate',
  scope: 'sessoes',
  audit: { action: 'combate.editar', target: 'sessao' },
  handler: async (call) => ok(await updateCombat(call.context, id(call), call.body)),
});

for (const step of ['comecar', 'proximo', 'anterior', 'encerrar'] as const)
  route({
    method: 'POST',
    path: `sessoes/:id/combate/${step}`,
    scope: 'sessoes',
    audit: { action: `combate.${step}`, target: 'sessao' },
    handler: async (call) => ok(await stepCombat(call.context, id(call), step)),
  });

route({
  method: 'POST',
  path: 'sessoes/:id/combate/participantes',
  scope: 'sessoes',
  audit: { action: 'combate.participante.criar', target: 'participante' },
  handler: async (call) => {
    const reply = await addParticipant(call.context, id(call), call.body);
    return ok(reply, 201, reply.id ?? undefined);
  },
});

route({
  method: 'PATCH',
  path: 'participantes/:id',
  scope: 'sessoes',
  audit: { action: 'combate.participante.editar', target: 'participante' },
  handler: async (call) => ok(await updateParticipant(call.context, id(call), call.body)),
});

route({
  method: 'DELETE',
  path: 'participantes/:id',
  scope: 'sessoes',
  audit: { action: 'combate.participante.tirar', target: 'participante' },
  handler: async (call) => {
    await removeParticipant(call.context, id(call));
    return ok(null, 204);
  },
});

route({
  method: 'POST',
  path: 'participantes/:id/pv',
  scope: 'sessoes',
  audit: { action: 'combate.pv', target: 'participante' },
  handler: async (call) => ok(await changeHp(call.context, id(call), call.body)),
});

// Transcrição da call da sessão (a tela dos Melhores Momentos) ------------------------------------

route({
  method: 'GET',
  path: 'sessoes/:id/transcricao',
  scope: 'ler',
  handler: async (call) => {
    const { client } = call.context;
    const session = await sessionOf(client, id(call));
    const campaign = await campaignOf(call, session.campaignId);
    if (!isGm(campaign))
      throw new ApiError(
        403,
        'sem_permissao',
        'A transcrição da sessão é do mestre, como na tela dos Melhores Momentos.',
      );
    const segments = await listSessionTranscript(client, session.id);
    if (!segments.length) {
      const expired = await hasSessionTranscriptExpired(client, session.id);
      return ok({
        situacao: expired ? 'apagada' : 'sem_transcricao',
        mensagem: expired
          ? 'As falas desta sessão já foram apagadas (24 h após o fim da call).'
          : 'Esta sessão não tem transcrição: nenhuma call vinculada a ela gravou falas.',
        ...paginate([], call.query),
      });
    }
    return ok({
      situacao: 'disponivel',
      ...paginate(
        segments.map((segment) => ({
          id: segment.id,
          quem: segment.speakerLabel,
          papel: segment.speakerType === 'master' ? 'mestre' : 'jogador',
          personagem_id: segment.characterId,
          texto: segment.text,
          inicio: segment.startedAt,
          fim: segment.endedAt,
        })),
        call.query,
      ),
    });
  },
});

// Imagens ----------------------------------------------------------------------------------------

route({
  method: 'POST',
  path: 'imagens',
  scope: 'imagens',
  body: 'imagem',
  audit: { action: 'imagem.enviar', target: 'imagem' },
  handler: async (call) => {
    const reply = await uploadImage(call.context, call.body);
    return ok(reply, 201, (call.body as { id: string }).id);
  },
});

route({
  method: 'GET',
  path: 'imagens',
  scope: 'ler',
  handler: async (call) => ok(await imageUrl(call.context, call.query.get('caminho'))),
});

export const API_ROUTES: readonly ApiRoute[] = routes;

/** Encontra a rota do caminho; `allowed` lista os métodos daquele caminho (para o 405). */
export function matchRoute(method: string, path: string) {
  const parts = path.split('/').filter(Boolean);
  const allowed = new Set<string>();
  for (const candidate of routes) {
    const pattern = candidate.path.split('/');
    if (pattern.length !== parts.length) continue;
    const params: Record<string, string> = {};
    const matches = pattern.every((segment, index) => {
      const part = parts[index] ?? '';
      if (segment.startsWith(':')) {
        params[segment.slice(1)] = decodeURIComponent(part);
        return true;
      }
      return segment === part;
    });
    if (!matches) continue;
    allowed.add(candidate.method);
    if (candidate.method === method) return { route: candidate, params, allowed };
  }
  return { route: null, params: {} as Record<string, string>, allowed };
}
