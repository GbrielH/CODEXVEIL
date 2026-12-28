/**
 * Revelações do mestre: informações e imagens entregues aos jogadores fora do roteiro da
 * sessão. O RLS decide quem lê (mestres sempre; jogadores só o que foi revelado para eles).
 */
import type { CodexveilClient } from '../client';
import { AppError, SPEECH_COLORS, type SpeechColor } from '@codexveil/domain';
import { toAppError } from '../errors';
import { CAMPAIGN_MEDIA_BUCKET } from './storage';
import type { Tables } from '../types.gen';

export type HandoutAudience = 'all' | 'characters';

export interface CampaignHandout {
  id: string;
  campaignId: string;
  title: string;
  body: string;
  imagePath: string | null;
  /** PDF no bucket `campaign-files` (o mesmo arquivo do Quadro) e o nome mostrado. */
  filePath: string | null;
  fileName: string | null;
  audience: HandoutAudience;
  characterIds: string[];
  /** Fala de NPC: desenhada como balão (o título é quem fala). `null` nas demais. */
  speechColor: SpeechColor | null;
  isRevealed: boolean;
  revealedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HandoutFields {
  title: string;
  body: string;
  audience: HandoutAudience;
  characterIds: string[];
  isRevealed: boolean;
  /** Só na criação a partir de uma fala do quadro. */
  speechColor?: SpeechColor | null;
  /** Só na criação a partir de um PDF do quadro. */
  file?: { path: string; name: string } | null;
}

const COLUMNS =
  'id, campaign_id, title, body, image_path, file_path, file_name, audience, character_ids, speech_color, is_revealed, revealed_at, created_at, updated_at' as const;

type Row = Pick<
  Tables<'campaign_handouts'>,
  | 'id'
  | 'campaign_id'
  | 'title'
  | 'body'
  | 'image_path'
  | 'file_path'
  | 'file_name'
  | 'audience'
  | 'character_ids'
  | 'speech_color'
  | 'is_revealed'
  | 'revealed_at'
  | 'created_at'
  | 'updated_at'
>;

function toHandout(row: Row): CampaignHandout {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    title: row.title,
    body: row.body,
    imagePath: row.image_path,
    filePath: row.file_path,
    fileName: row.file_name,
    audience: row.audience === 'characters' ? 'characters' : 'all',
    characterIds: row.character_ids,
    speechColor: SPEECH_COLORS.find((color) => color === row.speech_color) ?? null,
    isRevealed: row.is_revealed,
    revealedAt: row.revealed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Revelações visíveis ao usuário: as mais recentes primeiro (as preparadas no fim, para o mestre). */
export async function listCampaignHandouts(
  client: CodexveilClient,
  campaignId: string,
): Promise<CampaignHandout[]> {
  const { data, error } = await client
    .from('campaign_handouts')
    .select(COLUMNS)
    .eq('campaign_id', campaignId)
    .order('revealed_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false });
  if (error) throw toAppError(error);
  return data.map(toHandout);
}

function payload(fields: HandoutFields) {
  return {
    title: fields.title.trim(),
    body: fields.body,
    audience: fields.audience,
    character_ids: fields.audience === 'characters' ? fields.characterIds : [],
    is_revealed: fields.isRevealed,
    ...(fields.speechColor === undefined ? {} : { speech_color: fields.speechColor }),
    ...(fields.file ? { file_path: fields.file.path, file_name: fields.file.name } : {}),
  };
}

export async function createCampaignHandout(
  client: CodexveilClient,
  campaignId: string,
  fields: HandoutFields,
): Promise<CampaignHandout> {
  const { data, error } = await client
    .from('campaign_handouts')
    .insert({ campaign_id: campaignId, ...payload(fields) })
    .select(COLUMNS)
    .single();
  if (error) throw toAppError(error);
  return toHandout(data);
}

export async function updateCampaignHandout(
  client: CodexveilClient,
  handoutId: string,
  fields: HandoutFields,
): Promise<CampaignHandout> {
  const { data, error } = await client
    .from('campaign_handouts')
    .update(payload(fields))
    .eq('id', handoutId)
    .select(COLUMNS);
  if (error) throw toAppError(error);
  const row = data[0];
  if (!row) throw new AppError('forbidden');
  return toHandout(row);
}

/** Revela agora (ou volta a esconder) sem mexer no resto. */
export async function setCampaignHandoutRevealed(
  client: CodexveilClient,
  handoutId: string,
  revealed: boolean,
  libraryImage?: string,
): Promise<CampaignHandout> {
  let query = client
    .from('campaign_handouts')
    .update({ is_revealed: revealed })
    .eq('id', handoutId);
  if (libraryImage !== undefined) {
    query = query.eq('image_path', libraryImage);
    // Uma edição nas Revelações pode ter acrescentado texto ou um anexo privado.
    if (revealed) query = query.eq('body', '').is('file_path', null).is('speech_color', null);
  }
  const { data, error } = await query.select(COLUMNS);
  if (error) throw toAppError(error);
  const row = data[0];
  if (!row) throw new AppError('forbidden');
  return toHandout(row);
}

export async function deleteCampaignHandout(
  client: CodexveilClient,
  handoutId: string,
): Promise<void> {
  const { data, error } = await client
    .from('campaign_handouts')
    .delete()
    .eq('id', handoutId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/** Caminho da imagem no bucket `campaign-media` (formato exigido pelas policies). */
export function handoutImagePath(campaignId: string, handoutId: string, fileName: string): string {
  return `campaigns/${campaignId}/handouts/${handoutId}/${fileName}`;
}

export async function setCampaignHandoutImage(
  client: CodexveilClient,
  handoutId: string,
  imagePath: string | null,
): Promise<void> {
  const { data, error } = await client
    .from('campaign_handouts')
    .update({ image_path: imagePath })
    .eq('id', handoutId)
    .select('id');
  if (error) throw toAppError(error);
  if (data.length === 0) throw new AppError('forbidden');
}

/**
 * Libera aos jogadores um bloco do quadro do mestre (botão direito → Liberar): reaproveita a
 * Revelação já criada para ele, se ainda existir, ou cria uma nova com o texto e uma cópia da
 * imagem na pasta das Revelações (o quadro é só do mestre). A Revelação só é marcada como
 * revelada depois que a imagem está no lugar. Devolve o id da Revelação.
 */
export async function releaseBoardItem(
  client: CodexveilClient,
  campaignId: string,
  item: {
    handoutId?: string | undefined;
    title: string;
    body: string;
    speechColor?: SpeechColor | null | undefined;
    imagePath?: string | null | undefined;
    /** Nome estável da cópia de uma imagem da Biblioteca. */
    imageName?: string | undefined;
    /** PDF: a Revelação aponta para o mesmo arquivo, sem cópia. */
    file?: { path: string; name: string } | null | undefined;
  },
): Promise<string> {
  if (item.handoutId) {
    try {
      const { data, error } = await client
        .from('campaign_handouts')
        // O texto vai junto: o bloco pode ter mudado desde a última vez que foi liberado.
        .update({
          title: item.title.trim(),
          body: item.body,
          ...(item.speechColor === undefined ? {} : { speech_color: item.speechColor }),
          is_revealed: true,
        })
        .eq('id', item.handoutId)
        .eq('campaign_id', campaignId)
        .select('id');
      if (error) throw toAppError(error);
      if (!data[0]) throw new AppError('forbidden');
      return data[0].id;
    } catch (error) {
      // Revelação apagada pelo mestre: cria outra.
      if (!(error instanceof AppError) || error.code !== 'forbidden') throw error;
    }
  }
  const handout = await createCampaignHandout(client, campaignId, {
    title: item.title,
    body: item.body,
    audience: 'all',
    characterIds: [],
    isRevealed: false,
    speechColor: item.speechColor ?? null,
    file: item.file ?? null,
  });
  try {
    if (item.imagePath) {
      const fileName = item.imageName ?? item.imagePath.split('/').pop() ?? 'imagem.webp';
      const target = handoutImagePath(campaignId, handout.id, fileName);
      const { error } = await client.storage
        .from(CAMPAIGN_MEDIA_BUCKET)
        .copy(item.imagePath, target);
      if (error) throw toAppError(error);
      await setCampaignHandoutImage(client, handout.id, target);
    }
    await setCampaignHandoutRevealed(client, handout.id, true);
  } catch (error) {
    // Não deixa uma Revelação pela metade para trás.
    await client.from('campaign_handouts').delete().eq('id', handout.id);
    throw error;
  }
  return handout.id;
}
