/**
 * Acesso a dados de personagens e fichas.
 *
 * As regras de permissão são aplicadas pelo banco (RLS); estas funções apenas traduzem
 * linhas em objetos da aplicação e convertem "nenhuma linha afetada" no erro correto
 * (conflito de versão, sem permissão ou não encontrado).
 */
import {
  AppError,
  type CampaignMembership,
  type CampaignSettings,
  type CampaignStatus,
  type CharacterAccessInput,
  type ItemCategory,
  type ResourceRecovery,
  type RestKind,
  type TrackOperation,
} from '@codexveil/domain';
import type { AbilityEntryKind, InventoryItemData } from '@codexveil/validation';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { Json, Tables } from '../types.gen';
import { cpIpWrite, withCpIp } from './cp-ip-sheet';

function characterWriteError(error: {
  code: string;
  hint: string | null;
  message: string;
}): AppError {
  if (error.code === '42501' && error.hint === 'CVIP') {
    return new AppError('forbidden', error.message, { cause: error });
  }
  return toAppError(error);
}

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export interface CharacterCampaignRef {
  id: string;
  name: string;
  status: CampaignStatus;
  ownerId: string;
  settings: CampaignSettings;
}

export interface CharacterDetail {
  id: string;
  ownerId: string;
  ownerName: string;
  systemId: string;
  name: string;
  portraitPath: string | null;
  /** Imagem do token no mapa (sem ela, o mapa usa o retrato). */
  tokenPath: string | null;
  /** O retrato aparece para o grupo mesmo com as fichas ocultas. */
  sharePortrait: boolean;
  /** Dado salvo do dono vinculado ao personagem ("Meus dados"). */
  diceId: string | null;
  /** Ficha bruta; valide com o módulo do sistema (`findSystem(systemId).parseSheet`). */
  sheet: unknown;
  version: number;
  updatedAt: string;
  liveUpdatedAt: string;
  /** Nível liberado pelo mestre (campanha); 0 = nenhum. */
  grantedLevel: number;
  campaign: CharacterCampaignRef | null;
  /** NPC de ficha completa: campanha em cuja Biblioteca ele está guardado (só o dono recebe). */
  npc: { campaignId: string; kind: 'npc' | 'monster'; archivedAt: string | null } | null;
  /** Relação de quem está consultando com o personagem. */
  viewer: { isOwner: boolean; membership: CampaignMembership | null };
}

export type ResourceDisplay = 'health' | 'pool' | 'checkboxes';

export interface CharacterResource {
  id: string;
  key: string;
  label: string;
  current: number;
  max: number | null;
  temp: number;
  recovery: ResourceRecovery;
  display: ResourceDisplay;
  sortOrder: number;
}

export interface CharacterCondition {
  id: string;
  key: string;
  level: number | null;
  note: string;
  /** Rodadas restantes; `null` = dura até ser removida. */
  roundsRemaining: number | null;
}

export interface CharacterItem {
  id: string;
  name: string;
  category: ItemCategory;
  quantity: number;
  weight: number | null;
  description: string;
  notes: string;
  isEquipped: boolean;
  sortOrder: number;
}

export interface CharacterAbility {
  id: string;
  kind: AbilityEntryKind;
  name: string;
  source: string;
  description: string;
  /** Dados específicos do sistema (ex.: círculo da magia, bônus do ataque). */
  data: Json;
  resourceId: string | null;
  sortOrder: number;
  /** Versão da linha: muda a cada gravação. */
  updatedAt?: string;
}

export const CHARACTER_EVENT_KINDS = [
  'level_up',
  'experience',
  'ability_change',
  'milestone',
  'note',
] as const;
export type CharacterEventKind = (typeof CHARACTER_EVENT_KINDS)[number];

export const characterEventKindLabels: Record<CharacterEventKind, string> = {
  level_up: 'Subiu de nível',
  experience: 'Experiência',
  ability_change: 'Mudança de atributos',
  milestone: 'Marco',
  note: 'Registro',
};

export interface CharacterEvent {
  id: string;
  kind: CharacterEventKind;
  summary: string;
  occurredAt: string;
  actorName: string | null;
}

export interface CharacterSnapshot {
  id: string;
  name: string;
  version: number;
  createdAt: string;
  sheet: Json;
}

/** Linha resumida usada em listas (grupo da campanha, painel do mestre). */
export interface PartyCharacter {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  systemId: string;
  portraitPath: string | null;
  /** O dono mostra o retrato ao grupo mesmo com as fichas ocultas. */
  sharePortrait: boolean;
  sheet: unknown;
  liveUpdatedAt: string;
  resources: CharacterResource[];
  conditions: CharacterCondition[];
}

/** NPC/inimigo de ficha completa na Biblioteca. */
export interface NpcSheet extends PartyCharacter {
  npcKind: 'npc' | 'monster';
  /** Morto/arquivado pelo mestre: fora da lista principal, ficha inteira. */
  archivedAt: string | null;
}

const npcKind = (value: string): 'npc' | 'monster' => (value === 'monster' ? 'monster' : 'npc');

// ---------------------------------------------------------------------------
// Mapeamentos
// ---------------------------------------------------------------------------

type ResourceRow = Pick<
  Tables<'character_resources'>,
  'id' | 'key' | 'label' | 'current' | 'max' | 'temp' | 'recovery' | 'display' | 'sort_order'
>;

const RESOURCE_COLUMNS =
  'id, key, label, current, max, temp, recovery, display, sort_order' as const;

function isResourceDisplay(value: string): value is ResourceDisplay {
  return value === 'health' || value === 'pool' || value === 'checkboxes';
}

export function toCharacterResource(row: ResourceRow): CharacterResource {
  return {
    id: row.id,
    key: row.key,
    label: row.label,
    current: row.current,
    max: row.max,
    temp: row.temp,
    recovery: row.recovery,
    display: isResourceDisplay(row.display) ? row.display : 'pool',
    sortOrder: row.sort_order,
  };
}

/**
 * Números que só o mestre lê (`character_secrets`; hoje, a Humanidade do Cyberpunk RED). O RLS só
 * entrega a linha a ele: para o jogador vem vazia e a ficha segue com a projeção (`masked`).
 */
const SECRET_COLUMNS = 'secrets:character_secrets(data)' as const;
const DETAIL_COLUMNS = `${SECRET_COLUMNS}, ip:character_ip(balance)` as const;
type SecretRow = { data: Json } | null;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** Ficha do mestre: a projeção trocada pelos números guardados, com a marca `full`. */
export function withSecrets(sheet: unknown, secret: SecretRow | undefined): unknown {
  if (!isRecord(sheet) || !isRecord(sheet.humanity) || !isRecord(secret?.data)) return sheet;
  const { lost, vessel, ...numbers } = secret.data;
  const costs = isRecord(lost) ? lost : {};
  return {
    ...sheet,
    ...(vessel === undefined ? {} : { vessel }),
    humanity: { ...numbers, rev: sheet.humanity.rev, full: true },
    ...(Array.isArray(sheet.cyberware)
      ? {
          cyberware: sheet.cyberware.map((piece: unknown) =>
            isRecord(piece) ? { ...piece, humanityLost: costs[String(piece.id)] ?? 0 } : piece,
          ),
        }
      : {}),
  };
}

function byResourceOrder(a: CharacterResource, b: CharacterResource): number {
  return a.sortOrder - b.sortOrder || a.label.localeCompare(b.label, 'pt-BR');
}

const CONDITION_COLUMNS = 'id, key, level, note, rounds_remaining' as const;

type ConditionRow = Pick<
  Tables<'character_conditions'>,
  'id' | 'key' | 'level' | 'note' | 'rounds_remaining'
>;

function toCharacterCondition(row: ConditionRow): CharacterCondition {
  return {
    id: row.id,
    key: row.key,
    level: row.level,
    note: row.note,
    roundsRemaining: row.rounds_remaining,
  };
}

const ITEM_COLUMNS =
  'id, name, category, quantity, weight, description, notes, is_equipped, sort_order' as const;

type ItemRow = Pick<
  Tables<'character_items'>,
  | 'id'
  | 'name'
  | 'category'
  | 'quantity'
  | 'weight'
  | 'description'
  | 'notes'
  | 'is_equipped'
  | 'sort_order'
>;

function toCharacterItem(row: ItemRow): CharacterItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    quantity: row.quantity,
    // PostgREST pode devolver `numeric` como texto dependendo da configuração.
    weight: row.weight === null ? null : Number(row.weight),
    description: row.description,
    notes: row.notes,
    isEquipped: row.is_equipped,
    sortOrder: row.sort_order,
  };
}

const ABILITY_COLUMNS =
  'id, kind, name, source, description, data, resource_id, sort_order, updated_at' as const;

type AbilityRow = Pick<
  Tables<'character_abilities'>,
  | 'id'
  | 'kind'
  | 'name'
  | 'source'
  | 'description'
  | 'data'
  | 'resource_id'
  | 'sort_order'
  | 'updated_at'
>;

function toCharacterAbility(row: AbilityRow): CharacterAbility {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    source: row.source,
    description: row.description,
    data: row.data,
    resourceId: row.resource_id,
    sortOrder: row.sort_order,
    updatedAt: row.updated_at,
  };
}

function isEventKind(value: string): value is CharacterEventKind {
  return (CHARACTER_EVENT_KINDS as readonly string[]).includes(value);
}

/** Converte o resultado em `CharacterAccessInput` para as regras de @codexveil/domain. */
export function characterAccessInput(character: CharacterDetail): CharacterAccessInput {
  return {
    isCharacterOwner: character.viewer.isOwner,
    membership: character.viewer.membership,
    campaignStatus: character.campaign?.status ?? null,
    settings: character.campaign?.settings ?? {
      partySheetsVisible: false,
      playersCanEditSheets: true,
    },
  };
}

/** Lança `forbidden` quando o RLS filtrou silenciosamente a alteração. */
function assertChanged(rows: unknown[]): void {
  if (rows.length === 0) throw new AppError('forbidden');
}

// ---------------------------------------------------------------------------
// Personagens
// ---------------------------------------------------------------------------

export interface CharacterCreateParams {
  name: string;
  systemId: string;
  campaignId: string | null;
  /** Respostas às perguntas do mestre da campanha (obrigatórias quando ele definiu perguntas). */
  answers?: readonly { question: string; answer: string }[];
  /** Ficha já validada pelo módulo do sistema (objeto serializável em JSON). */
  sheet: unknown;
  resources: readonly {
    key: string;
    label: string;
    current: number;
    max: number | null;
    recovery: ResourceRecovery;
    display: ResourceDisplay;
    sortOrder: number;
  }[];
  /** Inventário inicial (peso unitário na unidade da ficha). */
  items?: readonly {
    name: string;
    category: ItemCategory;
    quantity: number;
    weight: number | null;
    description: string;
    notes: string;
    isEquipped: boolean;
    sortOrder: number;
  }[];
  /** Habilidades, magias e ataques iniciais; `resourceKey` liga a entrada a uma trilha criada junto. */
  abilities?: readonly {
    kind: AbilityEntryKind;
    name: string;
    source: string;
    description: string;
    data: Record<string, unknown>;
    resourceKey?: string;
    sortOrder: number;
  }[];
}

/**
 * Cria o personagem com trilhas, inventário e habilidades iniciais numa única transação
 * (função do banco).
 */
export async function createCharacter(
  client: CodexveilClient,
  params: CharacterCreateParams,
): Promise<string> {
  const { data, error } = await client.rpc('create_character', {
    p_name: params.name,
    p_system_id: params.systemId,
    ...(params.campaignId ? { p_campaign_id: params.campaignId } : {}),
    p_sheet: params.sheet as Json,
    p_resources: params.resources as unknown as Json,
    ...(params.items?.length ? { p_items: params.items as unknown as Json } : {}),
    ...(params.abilities?.length ? { p_abilities: params.abilities as unknown as Json } : {}),
    ...(params.answers?.length ? { p_answers: params.answers as unknown as Json } : {}),
  });
  if (error) throw toAppError(error);
  return data;
}

/**
 * Personagem com dados da campanha e a relação do usuário atual com ele. Personagens
 * inexistentes e personagens que o usuário não pode ver produzem o mesmo `null`.
 */
export async function getCharacter(
  client: CodexveilClient,
  characterId: string,
  userId: string,
): Promise<CharacterDetail | null> {
  const { data, error } = await client
    .from('characters')
    .select(
      `id, owner_id, campaign_id, system_id, name, portrait_path, token_path, share_portrait, dice_id, sheet, version, updated_at, live_updated_at, granted_level, npc_campaign_id, npc_kind, npc_archived_at, ${DETAIL_COLUMNS}, owner:profiles!characters_owner_id_fkey(display_name), campaign:campaigns!characters_campaign_id_fkey(id, name, status, owner_id, party_sheets_visible, players_can_edit_sheets)`,
    )
    .eq('id', characterId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;

  let membership: CampaignMembership | null = null;
  if (data.campaign) {
    const { data: member, error: memberError } = await client
      .from('campaign_members')
      .select('role')
      .eq('campaign_id', data.campaign.id)
      .eq('user_id', userId)
      .maybeSingle();
    if (memberError) throw toAppError(memberError);
    if (member) membership = { role: member.role, isOwner: data.campaign.owner_id === userId };
  } else if (data.npc_campaign_id && data.owner_id === userId) {
    // NPC de ficha completa guardado numa campanha: o dono é o mestre dela, e a ficha abre na
    // vista do mestre (Humanidade e afins), não na do jogador.
    const { data: member, error: memberError } = await client
      .from('campaign_members')
      .select('role, campaign:campaigns!campaign_members_campaign_id_fkey(owner_id)')
      .eq('campaign_id', data.npc_campaign_id)
      .eq('user_id', userId)
      .maybeSingle();
    if (memberError) throw toAppError(memberError);
    if (member?.role === 'gm')
      membership = { role: 'gm', isOwner: member.campaign?.owner_id === userId };
  }

  return {
    id: data.id,
    ownerId: data.owner_id,
    ownerName: data.owner?.display_name ?? 'Jogador',
    systemId: data.system_id,
    name: data.name,
    portraitPath: data.portrait_path,
    tokenPath: data.token_path,
    sharePortrait: data.share_portrait,
    diceId: data.dice_id,
    sheet: withCpIp(withSecrets(data.sheet, data.secrets), data.ip),
    version: data.version,
    updatedAt: data.updated_at,
    liveUpdatedAt: data.live_updated_at,
    grantedLevel: data.granted_level,
    npc:
      data.npc_campaign_id && data.owner_id === userId && membership?.role === 'gm'
        ? {
            campaignId: data.npc_campaign_id,
            kind: npcKind(data.npc_kind),
            archivedAt: data.npc_archived_at,
          }
        : null,
    campaign: data.campaign
      ? {
          id: data.campaign.id,
          name: data.campaign.name,
          status: data.campaign.status,
          ownerId: data.campaign.owner_id,
          settings: {
            partySheetsVisible: data.campaign.party_sheets_visible,
            playersCanEditSheets: data.campaign.players_can_edit_sheets,
          },
        }
      : null,
    viewer: { isOwner: data.owner_id === userId, membership },
  };
}

export interface CharacterSheetState {
  name: string;
  sheet: unknown;
  version: number;
  portraitPath: string | null;
}

/** Leitura leve da ficha, usada para ressincronizar após eventos em tempo real. */
export async function getCharacterSheetState(
  client: CodexveilClient,
  characterId: string,
): Promise<CharacterSheetState | null> {
  const { data, error } = await client
    .from('characters')
    .select(`name, sheet, version, portrait_path, ${DETAIL_COLUMNS}`)
    .eq('id', characterId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data
    ? {
        name: data.name,
        sheet: withCpIp(withSecrets(data.sheet, data.secrets), data.ip),
        version: data.version,
        portraitPath: data.portrait_path,
      }
    : null;
}

export interface SheetSaveResult {
  version: number;
  updatedAt: string;
  /**
   * Ficha como ficou no banco, só quando ele mudou algo ao gravar (a ficha do jogador no Cyberpunk
   * RED: a perda do implante é rolada lá, em segredo).
   */
  sheet?: unknown;
}

/**
 * Grava nome e/ou ficha com controle otimista de concorrência: só altera se a versão no
 * banco ainda for `expectedVersion`. Caso contrário lança `conflict` (com a versão atual
 * em `details.currentVersion`), `forbidden` ou `not_found`.
 */
export async function saveCharacterSheet(
  client: CodexveilClient,
  characterId: string,
  expectedVersion: number,
  patch: { name?: string; sheet?: unknown },
): Promise<SheetSaveResult> {
  const { data, error } = await client
    .from('characters')
    .update({
      ...(patch.name === undefined ? {} : { name: patch.name }),
      ...(patch.sheet === undefined ? {} : { sheet: cpIpWrite(patch.sheet) as Json }),
    })
    .eq('id', characterId)
    .eq('version', expectedVersion)
    .select('version, updated_at, sheet');
  if (error) throw characterWriteError(error);

  const saved = data[0];
  if (saved) {
    const sent = isRecord(patch.sheet) ? patch.sheet.humanity : undefined;
    const points = isRecord(patch.sheet) ? patch.sheet.improvementPoints : undefined;
    // A gravação só aceita o saldo exato. A projeção devolvida pelo banco não contém PM.
    const account = typeof points === 'number' ? { balance: points } : null;
    return {
      version: saved.version,
      updatedAt: saved.updated_at,
      ...(isRecord(sent) && !sent.full ? { sheet: withCpIp(saved.sheet, account) } : {}),
    };
  }
  throw await staleSheetError(client, characterId, expectedVersion);
}

/** Por que a gravação condicionada à versão não alterou nada: conflito, sumiu ou sem permissão. */
async function staleSheetError(
  client: CodexveilClient,
  characterId: string,
  expectedVersion: number,
): Promise<AppError> {
  const { data: current, error: currentError } = await client
    .from('characters')
    .select('version')
    .eq('id', characterId)
    .maybeSingle();
  if (currentError) return toAppError(currentError);
  if (!current) return new AppError('not_found');
  if (current.version !== expectedVersion) {
    return new AppError('conflict', undefined, { details: { currentVersion: current.version } });
  }
  return new AppError('forbidden');
}

/**
 * Define (ou remove) o retrato. Devolve a nova versão da ficha. Quem guarda a ficha aberta manda
 * `expectedVersion`: se ela mudou em outro lugar, lança `conflict` em vez de adotar a versão nova
 * com os dados antigos na tela.
 */
export async function setCharacterPortrait(
  client: CodexveilClient,
  characterId: string,
  portraitPath: string | null,
  expectedVersion?: number,
): Promise<number> {
  const update = client
    .from('characters')
    .update({ portrait_path: portraitPath })
    .eq('id', characterId);
  const { data, error } = await (
    expectedVersion === undefined ? update : update.eq('version', expectedVersion)
  ).select('version');
  if (error) throw toAppError(error);
  const row = data[0];
  if (!row)
    throw expectedVersion === undefined
      ? new AppError('forbidden')
      : await staleSheetError(client, characterId, expectedVersion);
  return row.version;
}

/** Vincula o personagem a uma campanha (ou desvincula, com `null`). Somente o dono. */
export async function setCharacterCampaign(
  client: CodexveilClient,
  characterId: string,
  campaignId: string | null,
): Promise<void> {
  const { error } = await client.rpc('set_character_campaign', {
    p_character_id: characterId,
    // A função aceita NULL para desvincular; o gerador de tipos não expressa isso.
    p_campaign_id: campaignId as string,
  });
  if (error) throw characterWriteError(error);
}

/** Vincula a uma campanha que tem perguntas do mestre, gravando as respostas junto. */
export async function setCharacterCampaignWithAnswers(
  client: CodexveilClient,
  characterId: string,
  campaignId: string,
  answers: readonly { question: string; answer: string }[],
): Promise<void> {
  const { error } = await client.rpc('set_character_campaign_with_answers', {
    p_character_id: characterId,
    p_campaign_id: campaignId,
    p_answers: answers as unknown as Json,
  });
  if (error) throw characterWriteError(error);
}

export interface CreationAnswer {
  question: string;
  answer: string;
}

/** Respostas às perguntas do mestre (só o dono do personagem e o mestre recebem). */
export async function getCharacterAnswers(
  client: CodexveilClient,
  characterId: string,
): Promise<CreationAnswer[] | null> {
  const { data, error } = await client
    .from('character_answers')
    .select('answers')
    .eq('character_id', characterId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;
  return Array.isArray(data.answers)
    ? data.answers.flatMap((entry) =>
        entry &&
        typeof entry === 'object' &&
        !Array.isArray(entry) &&
        typeof entry.question === 'string' &&
        typeof entry.answer === 'string'
          ? [{ question: entry.question, answer: entry.answer }]
          : [],
      )
    : [];
}

/** O dono grava (ou corrige) as respostas do personagem na campanha. */
export async function saveCharacterAnswers(
  client: CodexveilClient,
  characterId: string,
  campaignId: string,
  answers: readonly CreationAnswer[],
): Promise<void> {
  const { error } = await client
    .from('character_answers')
    .upsert(
      { character_id: characterId, campaign_id: campaignId, answers: answers as unknown as Json },
      { onConflict: 'character_id' },
    );
  if (error) throw toAppError(error);
}

/** Campanha da Biblioteca em que a ficha é NPC ou inimigo; `null` para personagem de jogador. */
export async function getNpcCampaignId(
  client: CodexveilClient,
  characterId: string,
): Promise<string | null> {
  const { data } = await client
    .from('characters')
    .select('npc_campaign_id')
    .eq('id', characterId)
    .maybeSingle();
  return data?.npc_campaign_id ?? null;
}

export async function deleteCharacter(client: CodexveilClient, characterId: string): Promise<void> {
  const { data, error } = await client
    .from('characters')
    .delete()
    .eq('id', characterId)
    .select('id');
  if (error) throw toAppError(error);
  assertChanged(data);
}

/** Personagens vinculados a uma campanha (o RLS decide quais fichas o usuário vê). */
export async function listCampaignCharacters(
  client: CodexveilClient,
  campaignId: string,
): Promise<PartyCharacter[]> {
  const { data, error } = await client
    .from('characters')
    .select(
      `id, name, owner_id, system_id, portrait_path, share_portrait, sheet, live_updated_at, ${SECRET_COLUMNS}, owner:profiles!characters_owner_id_fkey(display_name), resources:character_resources(${RESOURCE_COLUMNS}), conditions:character_conditions(${CONDITION_COLUMNS})`,
    )
    .eq('campaign_id', campaignId)
    .order('name', { ascending: true });
  if (error) throw toAppError(error);

  return data.map((row) => ({
    id: row.id,
    name: row.name,
    ownerId: row.owner_id,
    ownerName: row.owner?.display_name ?? 'Jogador',
    systemId: row.system_id,
    portraitPath: row.portrait_path,
    sharePortrait: row.share_portrait,
    sheet: withSecrets(row.sheet, row.secrets),
    liveUpdatedAt: row.live_updated_at,
    resources: row.resources.map(toCharacterResource).sort(byResourceOrder),
    conditions: row.conditions.map(toCharacterCondition),
  }));
}

/**
 * NPCs de ficha completa guardados nesta campanha (`npc_campaign_id`), com ficha e recursos,
 * no mesmo formato do grupo. Só o dono (o mestre que criou) os vê: o RLS devolve os dele.
 */
export async function listCampaignNpcSheets(
  client: CodexveilClient,
  campaignId: string,
): Promise<NpcSheet[]> {
  const { data, error } = await client
    .from('characters')
    .select(
      `id, name, owner_id, system_id, portrait_path, token_path, share_portrait, npc_kind, npc_archived_at, sheet, live_updated_at, ${SECRET_COLUMNS}, owner:profiles!characters_owner_id_fkey(display_name), resources:character_resources(${RESOURCE_COLUMNS}), conditions:character_conditions(${CONDITION_COLUMNS})`,
    )
    .eq('npc_campaign_id', campaignId)
    .is('campaign_id', null)
    .order('name', { ascending: true });
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    ownerId: row.owner_id,
    ownerName: row.owner?.display_name ?? 'Mestre',
    npcKind: npcKind(row.npc_kind),
    archivedAt: row.npc_archived_at,
    systemId: row.system_id,
    portraitPath: row.token_path ?? row.portrait_path,
    sharePortrait: row.share_portrait,
    sheet: withSecrets(row.sheet, row.secrets),
    liveUpdatedAt: row.live_updated_at,
    resources: row.resources.map(toCharacterResource).sort(byResourceOrder),
    conditions: row.conditions.map(toCharacterCondition),
  }));
}

// ---------------------------------------------------------------------------
// Trilhas de recurso (vida, dados de vida, espaços de magia...)
// ---------------------------------------------------------------------------

export async function listCharacterResources(
  client: CodexveilClient,
  characterId: string,
): Promise<CharacterResource[]> {
  const { data, error } = await client
    .from('character_resources')
    .select(RESOURCE_COLUMNS)
    .eq('character_id', characterId);
  if (error) throw toAppError(error);
  return data.map(toCharacterResource).sort(byResourceOrder);
}

/**
 * Altera uma trilha de forma atômica no banco (mesmas regras de @codexveil/domain), para
 * que alterações simultâneas de mestre e jogador não se sobrescrevam.
 */
export async function adjustCharacterResource(
  client: CodexveilClient,
  resourceId: string,
  operation: TrackOperation,
  amount: number,
): Promise<CharacterResource> {
  const { data, error } = await client.rpc('adjust_character_resource', {
    p_resource_id: resourceId,
    p_operation: operation,
    p_amount: amount,
  });
  if (error) throw toAppError(error);
  return toCharacterResource(data);
}

export interface ResourceFields {
  label: string;
  current: number;
  max: number | null;
  recovery: ResourceRecovery;
  display?: ResourceDisplay;
  sortOrder?: number;
}

/** Chave interna para trilhas criadas pelo usuário (não precisa ser secreta, só única). */
function customResourceKey(): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `custom:${Date.now().toString(36)}${random}`;
}

export async function createCharacterResource(
  client: CodexveilClient,
  characterId: string,
  fields: ResourceFields & { key?: string },
): Promise<CharacterResource> {
  const { data, error } = await client
    .from('character_resources')
    .insert({
      character_id: characterId,
      key: fields.key ?? customResourceKey(),
      label: fields.label,
      current: fields.current,
      max: fields.max,
      recovery: fields.recovery,
      display: fields.display ?? 'pool',
      sort_order: fields.sortOrder ?? 100,
    })
    .select(RESOURCE_COLUMNS)
    .single();
  if (error) throw toAppError(error);
  return toCharacterResource(data);
}

export async function updateCharacterResource(
  client: CodexveilClient,
  resourceId: string,
  fields: ResourceFields,
): Promise<CharacterResource> {
  const { data, error } = await client
    .from('character_resources')
    .update({
      label: fields.label,
      current: fields.max === null ? fields.current : Math.min(fields.current, fields.max),
      max: fields.max,
      recovery: fields.recovery,
      ...(fields.display ? { display: fields.display } : {}),
      ...(fields.sortOrder === undefined ? {} : { sort_order: fields.sortOrder }),
    })
    .eq('id', resourceId)
    .select(RESOURCE_COLUMNS);
  if (error) throw toAppError(error);
  const row = data[0];
  if (!row) throw new AppError('forbidden');
  return toCharacterResource(row);
}

/**
 * Espelha na trilha `key` o PV que um sistema guarda na própria ficha (ex.: O Som das Seis), para
 * o grupo, o mestre e os avisos da mesa verem o valor certo. PV negativo vira 0 na trilha. Sem a
 * trilha, não faz nada.
 */
export async function mirrorHealthResource(
  client: CodexveilClient,
  characterId: string,
  key: string,
  current: number,
  max: number,
): Promise<void> {
  const safeMax = Math.max(0, Math.round(max));
  const safeCurrent = Math.min(safeMax, Math.max(0, Math.round(current)));
  const { error } = await client
    .from('character_resources')
    .update({ current: safeCurrent, max: safeMax })
    .eq('character_id', characterId)
    .eq('key', key);
  if (error) throw toAppError(error);
}

export async function deleteCharacterResource(
  client: CodexveilClient,
  resourceId: string,
): Promise<void> {
  const { data, error } = await client
    .from('character_resources')
    .delete()
    .eq('id', resourceId)
    .select('id');
  if (error) throw toAppError(error);
  assertChanged(data);
}

/**
 * Descanso curto ou longo. Devolve quantas trilhas foram restauradas.
 *
 * O RPC `take_character_rest` só restaura as trilhas (PV, espaços, usos). Ele NÃO baixa a
 * Exaustão do D&D: quem chama aplica `dnd5eLongRestConditionChanges` logo depois (site e app
 * fazem isso). A regra ficou no cliente de propósito: mover para o RPC faria um app ainda sem a
 * atualização baixar dois níveis num descanso.
 */
export async function takeCharacterRest(
  client: CodexveilClient,
  characterId: string,
  rest: RestKind,
): Promise<number> {
  const { data, error } = await client.rpc('take_character_rest', {
    p_character_id: characterId,
    p_rest: rest,
  });
  if (error) throw toAppError(error);
  return data;
}

// ---------------------------------------------------------------------------
// Condições
// ---------------------------------------------------------------------------

export async function listCharacterConditions(
  client: CodexveilClient,
  characterId: string,
): Promise<CharacterCondition[]> {
  const { data, error } = await client
    .from('character_conditions')
    .select(CONDITION_COLUMNS)
    .eq('character_id', characterId)
    .order('created_at', { ascending: true });
  if (error) throw toAppError(error);
  return data.map(toCharacterCondition);
}

/**
 * Aplica uma condição. Se já estiver aplicada, atualiza o nível (condições graduais) e a
 * duração. `rounds` é a duração em rodadas; `null` dura até ser removida.
 * Upsert não é usado porque exigiria permissão de UPDATE nas colunas da chave.
 */
export async function applyCharacterCondition(
  client: CodexveilClient,
  characterId: string,
  key: string,
  level: number | null = null,
  rounds: number | null = null,
): Promise<void> {
  const { error } = await client
    .from('character_conditions')
    .insert({ character_id: characterId, key, level, rounds_remaining: rounds });
  if (!error) return;
  if (error.code !== '23505') throw toAppError(error);

  const { data, error: updateError } = await client
    .from('character_conditions')
    .update({ level, rounds_remaining: rounds })
    .eq('character_id', characterId)
    .eq('key', key)
    .select('id');
  if (updateError) throw toAppError(updateError);
  assertChanged(data);
}

/** Altera o nível de uma condição gradual (ex.: Exaustão depois de um Descanso Longo). */
export async function setCharacterConditionLevel(
  client: CodexveilClient,
  conditionId: string,
  level: number,
): Promise<void> {
  const { data, error } = await client
    .from('character_conditions')
    .update({ level })
    .eq('id', conditionId)
    .select('id');
  if (error) throw toAppError(error);
  assertChanged(data);
}

/** Altera a duração de uma condição aplicada; `null` passa a durar até ser removida. */
export async function setCharacterConditionRounds(
  client: CodexveilClient,
  conditionId: string,
  rounds: number | null,
): Promise<void> {
  const { data, error } = await client
    .from('character_conditions')
    .update({ rounds_remaining: rounds })
    .eq('id', conditionId)
    .select('id');
  if (error) throw toAppError(error);
  assertChanged(data);
}

/**
 * Passa rodadas nas condições do personagem (no fim do turno dele): diminui as durações e
 * remove as que terminam. Devolve as chaves das condições que terminaram.
 */
export async function tickCharacterConditions(
  client: CodexveilClient,
  characterId: string,
  rounds = 1,
): Promise<string[]> {
  const { data, error } = await client.rpc('tick_character_conditions', {
    p_character_id: characterId,
    p_rounds: rounds,
  });
  if (error) throw toAppError(error);
  return data ?? [];
}

export async function removeCharacterCondition(
  client: CodexveilClient,
  conditionId: string,
): Promise<void> {
  const { data, error } = await client
    .from('character_conditions')
    .delete()
    .eq('id', conditionId)
    .select('id');
  if (error) throw toAppError(error);
  assertChanged(data);
}

// ---------------------------------------------------------------------------
// Inventário
// ---------------------------------------------------------------------------

export async function listCharacterItems(
  client: CodexveilClient,
  characterId: string,
): Promise<CharacterItem[]> {
  const { data, error } = await client
    .from('character_items')
    .select(ITEM_COLUMNS)
    .eq('character_id', characterId)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw toAppError(error);
  return data.map(toCharacterItem);
}

function itemColumns(item: InventoryItemData) {
  return {
    name: item.name,
    category: item.category,
    quantity: item.quantity,
    weight: item.weight,
    description: item.description,
    notes: item.notes,
    is_equipped: item.isEquipped,
  };
}

export async function createCharacterItem(
  client: CodexveilClient,
  characterId: string,
  item: InventoryItemData,
): Promise<CharacterItem> {
  const { data, error } = await client
    .from('character_items')
    .insert({ character_id: characterId, ...itemColumns(item) })
    .select(ITEM_COLUMNS)
    .single();
  if (error) throw toAppError(error);
  return toCharacterItem(data);
}

export async function updateCharacterItem(
  client: CodexveilClient,
  itemId: string,
  item: InventoryItemData,
): Promise<CharacterItem> {
  const { data, error } = await client
    .from('character_items')
    .update(itemColumns(item))
    .eq('id', itemId)
    .select(ITEM_COLUMNS);
  if (error) throw toAppError(error);
  const row = data[0];
  if (!row) throw new AppError('forbidden');
  return toCharacterItem(row);
}

export async function setCharacterItemEquipped(
  client: CodexveilClient,
  itemId: string,
  isEquipped: boolean,
): Promise<void> {
  const { data, error } = await client
    .from('character_items')
    .update({ is_equipped: isEquipped })
    .eq('id', itemId)
    .select('id');
  if (error) throw toAppError(error);
  assertChanged(data);
}

/** Soma (ou subtrai) da quantidade de forma atômica; nunca fica negativa. */
export async function adjustCharacterItemQuantity(
  client: CodexveilClient,
  itemId: string,
  delta: number,
): Promise<CharacterItem> {
  const { data, error } = await client.rpc('adjust_item_quantity', {
    p_item_id: itemId,
    p_delta: delta,
  });
  if (error) throw toAppError(error);
  return toCharacterItem(data);
}

export async function deleteCharacterItem(client: CodexveilClient, itemId: string): Promise<void> {
  const { data, error } = await client
    .from('character_items')
    .delete()
    .eq('id', itemId)
    .select('id');
  if (error) throw toAppError(error);
  assertChanged(data);
}

// ---------------------------------------------------------------------------
// Habilidades, talentos, magias e ataques
// ---------------------------------------------------------------------------

export async function listCharacterAbilities(
  client: CodexveilClient,
  characterId: string,
): Promise<CharacterAbility[]> {
  const { data, error } = await client
    .from('character_abilities')
    .select(ABILITY_COLUMNS)
    .eq('character_id', characterId)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true });
  if (error) throw toAppError(error);
  return data.map(toCharacterAbility);
}

export interface AbilityFields {
  kind: AbilityEntryKind;
  name: string;
  source: string;
  description: string;
  data: Json;
  resourceId: string | null;
}

export async function createCharacterAbility(
  client: CodexveilClient,
  characterId: string,
  fields: AbilityFields,
): Promise<CharacterAbility> {
  const { data, error } = await client
    .from('character_abilities')
    .insert({
      character_id: characterId,
      kind: fields.kind,
      name: fields.name,
      source: fields.source,
      description: fields.description,
      data: fields.data,
      resource_id: fields.resourceId,
    })
    .select(ABILITY_COLUMNS)
    .single();
  if (error) throw toAppError(error);
  return toCharacterAbility(data);
}

/**
 * O tipo (`kind`) não muda depois de criado: magias continuam magias. Numa engenhoca (Tormenta20),
 * `expectedUses` é o contador que a tela leu: se ele mudou em outro lugar, lança `conflict`.
 */
export async function updateCharacterAbility(
  client: CodexveilClient,
  abilityId: string,
  fields: Omit<AbilityFields, 'kind'>,
  expectedUses?: number,
  /** Versão que a tela leu (`updatedAt`): se a linha mudou em outro lugar, nada é gravado. */
  expectedVersion?: string,
): Promise<CharacterAbility> {
  let update = client
    .from('character_abilities')
    .update({
      name: fields.name,
      source: fields.source,
      description: fields.description,
      data: fields.data,
      resource_id: fields.resourceId,
    })
    .eq('id', abilityId);
  if (expectedUses !== undefined) update = update.eq('data->gadget->>uses', String(expectedUses));
  if (expectedVersion !== undefined) update = update.eq('updated_at', expectedVersion);
  const { data, error } = await update.select(ABILITY_COLUMNS);
  if (error) throw toAppError(error);
  const row = data[0];
  if (!row)
    throw new AppError(
      expectedUses === undefined && expectedVersion === undefined ? 'forbidden' : 'conflict',
    );
  return toCharacterAbility(row);
}

export async function deleteCharacterAbility(
  client: CodexveilClient,
  abilityId: string,
): Promise<void> {
  const { data, error } = await client
    .from('character_abilities')
    .delete()
    .eq('id', abilityId)
    .select('id');
  if (error) throw toAppError(error);
  assertChanged(data);
}

// ---------------------------------------------------------------------------
// Histórico de evolução e cópias de segurança
// ---------------------------------------------------------------------------

export async function listCharacterEvents(
  client: CodexveilClient,
  characterId: string,
  { offset = 0, limit = 50 }: { offset?: number; limit?: number } = {},
): Promise<CharacterEvent[]> {
  const { data, error } = await client
    .from('character_events')
    .select('id, kind, summary, occurred_at, actor:profiles(display_name)')
    .eq('character_id', characterId)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    kind: isEventKind(row.kind) ? row.kind : 'note',
    summary: row.summary,
    occurredAt: row.occurred_at,
    actorName: row.actor?.display_name ?? null,
  }));
}

export async function addCharacterEvent(
  client: CodexveilClient,
  characterId: string,
  event: { kind: CharacterEventKind; summary: string; data?: Json },
): Promise<void> {
  const { error } = await client.from('character_events').insert({
    character_id: characterId,
    kind: event.kind,
    summary: event.summary,
    data: event.data ?? {},
  });
  if (error) throw toAppError(error);
}

export async function listCharacterSnapshots(
  client: CodexveilClient,
  characterId: string,
  { offset = 0, limit = 30 }: { offset?: number; limit?: number } = {},
): Promise<CharacterSnapshot[]> {
  const { data, error } = await client
    .from('character_snapshots')
    .select('id, name, version, created_at, sheet, secrets:character_snapshot_secrets(data)')
    .eq('character_id', characterId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    version: row.version,
    createdAt: row.created_at,
    sheet: snapshotSheet(row.sheet, row.secrets),
  }));
}

/** Algumas versões antigas guardaram o corpo, mas não os números da época. */
function snapshotSheet(sheet: Json, secret: SecretRow | undefined): Json {
  if (!isRecord(sheet) || !isRecord(secret?.data)) return sheet;
  const data = secret.data;
  if (typeof data.current === 'number') return withSecrets(sheet, secret) as Json;
  return isRecord(data.vessel) ? { ...sheet, vessel: data.vessel } : sheet;
}

// ---------------------------------------------------------------------------
// Mídia
// ---------------------------------------------------------------------------

/** Caminho do retrato no bucket privado `campaign-media` (formato exigido pelas policies). */
/** Troca (ou tira) a imagem de token do personagem. */
export async function setCharacterToken(
  client: CodexveilClient,
  characterId: string,
  tokenPath: string | null,
): Promise<void> {
  const { data, error } = await client
    .from('characters')
    .update({ token_path: tokenPath })
    .eq('id', characterId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

export function characterPortraitPath(characterId: string, fileName: string): string {
  return `characters/${characterId}/${fileName}`;
}

/** Mestre: libera o próximo nível do personagem (ou `level`). O jogador escolhe as melhorias. */
export async function grantCharacterLevel(
  client: CodexveilClient,
  characterId: string,
  level?: number,
): Promise<number> {
  const { data, error } = await client.rpc('grant_character_level', {
    p_character_id: characterId,
    ...(level ? { p_level: level } : {}),
  });
  if (error) throw toAppError(error);
  return data;
}

// ---------------------------------------------------------------------------
// Histórico de moedas
// ---------------------------------------------------------------------------

export interface MoneyLogEntry {
  id: string;
  resourceKey: string;
  amount: number;
  balance: number;
  description: string;
  createdAt: string;
  /** O mestre mexeu na ficha de um jogador. */
  byGm: boolean;
}

/** Gasta (valor negativo) ou recebe (positivo) e registra com a descrição; devolve a trilha. */
export async function recordMoney(
  client: CodexveilClient,
  characterId: string,
  resourceKey: string,
  amount: number,
  description: string,
): Promise<CharacterResource> {
  const { data, error } = await client.rpc('record_money', {
    p_character_id: characterId,
    p_resource_key: resourceKey,
    p_amount: amount,
    p_description: description,
  });
  if (error) throw toAppError(error);
  return toCharacterResource(data);
}

export async function listMoneyLog(
  client: CodexveilClient,
  characterId: string,
  limit = 50,
): Promise<MoneyLogEntry[]> {
  const { data, error } = await client
    .from('character_money_log')
    .select('id, resource_key, amount, balance, description, created_at, by_gm')
    .eq('character_id', characterId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    resourceKey: row.resource_key,
    amount: row.amount,
    balance: row.balance,
    description: row.description,
    createdAt: row.created_at,
    byGm: row.by_gm,
  }));
}

/** Rosto de um personagem do grupo: só nome, dono e retrato (vale mesmo com fichas ocultas). */
export interface PartyFace {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  portraitPath: string | null;
  diceId: string | null;
}

export async function listPartyFaces(
  client: CodexveilClient,
  campaignId: string,
): Promise<PartyFace[]> {
  const { data, error } = await client.rpc('list_party_faces', { p_campaign_id: campaignId });
  if (error) throw toAppError(error);
  const rows = (data ?? []) as {
    id: string;
    name: string;
    owner_id: string;
    owner_name: string | null;
    portrait_path: string | null;
    dice_id: string | null;
  }[];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    ownerId: row.owner_id,
    ownerName: row.owner_name ?? 'Jogador',
    portraitPath: row.portrait_path,
    diceId: row.dice_id,
  }));
}

export interface NpcCharacterItem {
  id: string;
  name: string;
  portraitPath: string | null;
  npcCampaignId: string | null;
  /** Também aparece em "Meus personagens". */
  npcListed: boolean;
  /** Morto/arquivado: fora do mapa, do combate e da lista principal. */
  archivedAt: string | null;
}

/**
 * Fichas pessoais do usuário no sistema da campanha: as já guardadas como NPC nela e as livres
 * para guardar. Fichas de NPC continuam fora do grupo, então só o dono (o mestre) as vê.
 */
export async function listNpcCharacterCandidates(
  client: CodexveilClient,
  userId: string,
  campaignId: string,
  systemId: string,
): Promise<NpcCharacterItem[]> {
  const { data, error } = await client
    .from('characters')
    .select('id, name, portrait_path, token_path, npc_campaign_id, npc_listed, npc_archived_at')
    .eq('owner_id', userId)
    .eq('system_id', systemId)
    .is('campaign_id', null)
    .or(`npc_campaign_id.is.null,npc_campaign_id.eq.${campaignId}`)
    .order('name');
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    // Imagem de token da ficha; sem ela, o retrato.
    portraitPath: row.token_path ?? row.portrait_path,
    npcCampaignId: row.npc_campaign_id,
    npcListed: row.npc_listed,
    archivedAt: row.npc_archived_at,
  }));
}

/** Guarda a ficha como NPC da campanha (ou tira, com `null`). Somente o dono, mestre dela. */
export async function setCharacterNpcCampaign(
  client: CodexveilClient,
  characterId: string,
  campaignId: string | null,
): Promise<void> {
  const { error } = await client.rpc('set_character_npc_campaign', {
    p_character_id: characterId,
    // A função aceita NULL para tirar; o gerador de tipos não expressa isso.
    p_campaign_id: campaignId as string,
  });
  if (error) throw toAppError(error);
}

/** Troca NPC e inimigo, ou marca como morto/arquivado, sem mexer na ficha. */
export async function setCharacterNpcState(
  client: CodexveilClient,
  characterId: string,
  changes: { kind?: 'npc' | 'monster'; archived?: boolean },
): Promise<void> {
  const { error } = await client.rpc('set_character_npc_state', {
    p_character_id: characterId,
    ...(changes.kind === undefined ? {} : { p_kind: changes.kind }),
    ...(changes.archived === undefined ? {} : { p_archived: changes.archived }),
  });
  if (error) throw toAppError(error);
}

/** Mostra (ou esconde) um NPC de campanha também em "Meus personagens". Só o dono. */
export async function setCharacterNpcListed(
  client: CodexveilClient,
  characterId: string,
  listed: boolean,
): Promise<void> {
  const { error } = await client.rpc('set_character_npc_listed', {
    p_character_id: characterId,
    p_listed: listed,
  });
  if (error) throw toAppError(error);
}

/** O dono decide se o retrato aparece para o grupo quando as fichas estão ocultas. */
export async function setCharacterPortraitShared(
  client: CodexveilClient,
  characterId: string,
  shared: boolean,
): Promise<void> {
  const { data, error } = await client
    .from('characters')
    .update({ share_portrait: shared })
    .eq('id', characterId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}
