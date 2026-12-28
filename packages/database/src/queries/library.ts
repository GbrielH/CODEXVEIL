/**
 * Biblioteca de NPCs e monstros reutilizáveis da campanha.
 *
 * O perfil público (`creatures`) é visível aos jogadores somente quando o mestre o revela.
 * Estatísticas, observações e segredos ficam em `creature_gm_data`, que o RLS entrega
 * apenas a mestres — jogadores nunca recebem esses dados, nem por engano da interface.
 */
import { AppError, isTokenSize, type SharedVisibility, type TokenSize } from '@codexveil/domain';
import type { CreatureData, CreatureKind } from '@codexveil/validation';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { Json, Tables } from '../types.gen';

export interface CreatureSummary {
  id: string;
  campaignId: string;
  kind: CreatureKind;
  name: string;
  subtitle: string;
  description: string;
  imagePath: string | null;
  visibility: SharedVisibility;
  /** Porte: tamanho do token na grade da sessão. */
  size: TokenSize;
  /** Partes da ficha (chaves do bloco de estatísticas) que o mestre liberou aos jogadores. */
  revealedStats: string[];
  /** Cartão público de um NPC de ficha completa (a ficha continua só do mestre). */
  npcCharacterId: string | null;
  /** Morto/arquivado pelo mestre (só ele recebe; para o jogador vem sempre `null`). */
  archivedAt: string | null;
  updatedAt: string;
}

export interface CreatureGmData {
  /** Bloco de estatísticas no formato do sistema da campanha. */
  stats: Json;
  notes: string;
  secrets: string;
}

export interface CreatureDetail extends CreatureSummary {
  /** `null` para quem não é mestre (o banco não entrega esses dados). */
  gm: CreatureGmData | null;
}

const CREATURE_COLUMNS =
  'id, campaign_id, kind, name, subtitle, description, image_path, visibility, size, revealed_stats, npc_character_id, updated_at, gm:creature_gm_data(archived_at)' as const;

type CreatureRow = Pick<
  Tables<'creatures'>,
  | 'id'
  | 'campaign_id'
  | 'kind'
  | 'name'
  | 'subtitle'
  | 'description'
  | 'image_path'
  | 'visibility'
  | 'size'
  | 'revealed_stats'
  | 'npc_character_id'
  | 'updated_at'
> & { gm: { archived_at: string | null } | { archived_at: string | null }[] | null };

function toCreatureSummary(row: CreatureRow): CreatureSummary {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    kind: row.kind,
    name: row.name,
    subtitle: row.subtitle,
    description: row.description,
    imagePath: row.image_path,
    visibility: row.visibility === 'members' ? 'members' : 'gm',
    size: isTokenSize(row.size) ? row.size : 'medium',
    revealedStats: row.revealed_stats,
    npcCharacterId: row.npc_character_id,
    // O PostgREST devolve objeto ou lista conforme a chave da relação.
    archivedAt: (Array.isArray(row.gm) ? row.gm[0] : row.gm)?.archived_at ?? null,
    updatedAt: row.updated_at,
  };
}

export async function listCreatures(
  client: CodexveilClient,
  campaignId: string,
  kind?: CreatureKind,
): Promise<CreatureSummary[]> {
  let query = client.from('creatures').select(CREATURE_COLUMNS).eq('campaign_id', campaignId);
  if (kind) query = query.eq('kind', kind);
  const { data, error } = await query.order('name', { ascending: true });
  if (error) throw toAppError(error);
  return data.map(toCreatureSummary);
}

/** Registro com os dados do mestre quando `includeGmData` e o usuário for mestre. */
export async function getCreature(
  client: CodexveilClient,
  creatureId: string,
  includeGmData: boolean,
): Promise<CreatureDetail | null> {
  const { data, error } = await client
    .from('creatures')
    .select(CREATURE_COLUMNS)
    .eq('id', creatureId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;

  let gm: CreatureGmData | null = null;
  if (includeGmData) {
    const { data: gmRow, error: gmError } = await client
      .from('creature_gm_data')
      .select('stats, notes, secrets')
      .eq('creature_id', creatureId)
      .maybeSingle();
    if (gmError) throw toAppError(gmError);
    if (gmRow) gm = { stats: gmRow.stats, notes: gmRow.notes, secrets: gmRow.secrets };
  }
  return { ...toCreatureSummary(data), gm };
}

/**
 * Libera um NPC de ficha completa na Biblioteca dos jogadores: cria (ou reabre) o cartão público
 * ligado à ficha, só com nome e linha curta. A ficha em si continua só do mestre.
 */
export async function releaseNpcSheet(
  client: CodexveilClient,
  campaignId: string,
  npc: { characterId: string; name: string; subtitle: string; kind?: CreatureKind },
  prepareOnly = false,
): Promise<string> {
  const { data: existing, error } = await client
    .from('creatures')
    .select('id')
    .eq('campaign_id', campaignId)
    .eq('npc_character_id', npc.characterId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (existing) {
    if (!prepareOnly) await setCreatureVisibility(client, existing.id, 'members');
    return existing.id;
  }
  const { data, error: insertError } = await client
    .from('creatures')
    .insert({
      campaign_id: campaignId,
      kind: npc.kind ?? 'npc',
      name: npc.name.slice(0, 120),
      subtitle: npc.subtitle.slice(0, 200),
      description: '',
      visibility: prepareOnly ? 'gm' : 'members',
      npc_character_id: npc.characterId,
    })
    .select('id')
    .single();
  if (insertError) throw toAppError(insertError);
  return data.id;
}

/** Blocos de estatísticas de vários registros (somente mestres recebem linhas). */
export async function listCreatureStats(
  client: CodexveilClient,
  creatureIds: readonly string[],
): Promise<Record<string, Json>> {
  if (creatureIds.length === 0) return {};
  const { data, error } = await client
    .from('creature_gm_data')
    .select('creature_id, stats')
    .in('creature_id', [...creatureIds]);
  if (error) throw toAppError(error);
  return Object.fromEntries(data.map((row) => [row.creature_id, row.stats]));
}

export async function createCreature(
  client: CodexveilClient,
  campaignId: string,
  input: CreatureData,
): Promise<string> {
  const { data, error } = await client
    .from('creatures')
    .insert({
      campaign_id: campaignId,
      kind: input.kind,
      name: input.name,
      subtitle: input.subtitle,
      description: input.description,
      visibility: input.visibility,
      size: input.size,
    })
    .select('id')
    .single();
  if (error) throw toAppError(error);
  return data.id;
}

export async function updateCreature(
  client: CodexveilClient,
  creatureId: string,
  input: Omit<CreatureData, 'kind'>,
): Promise<void> {
  const { data, error } = await client
    .from('creatures')
    .update({
      name: input.name,
      subtitle: input.subtitle,
      description: input.description,
      visibility: input.visibility,
      size: input.size,
    })
    .eq('id', creatureId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

export async function setCreatureVisibility(
  client: CodexveilClient,
  creatureId: string,
  visibility: SharedVisibility,
  basic?: { npcImage?: string | null },
): Promise<void> {
  // A revelação rápida nunca reabre atributos liberados anteriormente.
  const { data, error } = await client
    .from('creatures')
    .update({
      visibility,
      ...(basic && visibility === 'members' ? { revealed_stats: [] } : {}),
      ...(basic?.npcImage !== undefined ? { image_path: basic.npcImage, subtitle: '' } : {}),
    })
    .eq('id', creatureId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/**
 * NPC vira inimigo, ou o contrário, na ficha básica: o registro é o mesmo, com foto, grupo,
 * segredos e liberação. O cartão público de uma ficha completa segue a ficha, não por aqui.
 */
export async function setCreatureKind(
  client: CodexveilClient,
  creatureId: string,
  kind: CreatureKind,
): Promise<void> {
  const { data, error } = await client
    .from('creatures')
    .update({ kind })
    .eq('id', creatureId)
    .is('npc_character_id', null)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Marca o registro como morto/arquivado (sai da lista principal), ou desmarca. */
export async function setCreatureArchived(
  client: CodexveilClient,
  creatureId: string,
  archived: boolean,
): Promise<void> {
  const { data, error } = await client
    .from('creature_gm_data')
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq('creature_id', creatureId)
    .select('creature_id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

export async function updateCreatureGmData(
  client: CodexveilClient,
  creatureId: string,
  /** Sem `stats`, a ficha guardada fica como está. */
  input: Omit<CreatureGmData, 'stats'> & { stats?: Json },
): Promise<void> {
  const { data, error } = await client
    .from('creature_gm_data')
    .update({
      notes: input.notes,
      secrets: input.secrets,
      ...(input.stats === undefined ? {} : { stats: input.stats }),
    })
    .eq('creature_id', creatureId)
    .select('creature_id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

export async function setCreatureImage(
  client: CodexveilClient,
  creatureId: string,
  imagePath: string | null,
): Promise<void> {
  const { data, error } = await client
    .from('creatures')
    .update({ image_path: imagePath })
    .eq('id', creatureId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

export async function deleteCreature(client: CodexveilClient, creatureId: string): Promise<void> {
  const { data, error } = await client.from('creatures').delete().eq('id', creatureId).select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Caminho de imagens de NPCs e monstros no bucket `campaign-media`. */
export function creatureImagePath(campaignId: string, fileName: string): string {
  return `campaigns/${campaignId}/creatures/${fileName}`;
}

/** O mestre escolhe quais partes da ficha da criatura os jogadores veem. */
export async function setCreatureRevealedStats(
  client: CodexveilClient,
  creatureId: string,
  keys: readonly string[],
): Promise<void> {
  const { data, error } = await client
    .from('creatures')
    .update({ revealed_stats: [...new Set(keys)].slice(0, 40) })
    .eq('id', creatureId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Só as partes liberadas da ficha (para jogadores); vazio se nada foi liberado. */
export async function getCreatureRevealedStats(
  client: CodexveilClient,
  creatureId: string,
): Promise<Record<string, Json>> {
  const { data, error } = await client.rpc('creature_revealed_stats', {
    p_creature_id: creatureId,
  });
  if (error) throw toAppError(error);
  return data && typeof data === 'object' && !Array.isArray(data)
    ? (data as Record<string, Json>)
    : {};
}
