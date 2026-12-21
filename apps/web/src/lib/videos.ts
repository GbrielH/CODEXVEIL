import {
  VIDEO_MAX_BYTES,
  VIDEO_TYPES,
  clearVideoTrash,
  createCampaignVideo,
  deleteCampaignVideo,
  getCampaignVideo,
  listCampaignVideos,
  listVideoTrash,
  updateCampaignVideo,
  type CampaignVideo,
  type CodexveilClient,
} from '@codexveil/database';
import { uuidSchema } from '@codexveil/validation';
import { z } from 'zod';
import { deleteObject, objectSize, uploadUrl } from '@/lib/r2';

/**
 * Vídeos da campanha no servidor: a mesma sequência serve a tela e a API do Muse. O arquivo vai
 * direto do navegador para o R2; aqui só se assina, confere e apaga. Quem manda é o RLS: só o
 * mestre da campanha cria, muda e apaga o registro.
 */

/** Uma hora para o envio COMEÇAR; depois de começar, ele pode demorar mais. */
const UPLOAD_SECONDS = 3600;
/** Envio abandonado (aba fechada no meio) não fica ocupando espaço. */
const ABANDONED_MS = 24 * 3600 * 1000;

export class VideoError extends Error {}

const megabytes = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;

export const videoStartSchema = z.object({
  campaignId: uuidSchema,
  sessionId: uuidSchema.nullable().default(null),
  name: z.string().trim().min(1, 'Dê um nome ao vídeo.').max(120),
  contentType: z.enum(VIDEO_TYPES, {
    error: 'Formato não aceito: use MP4 ou WebM. Converta o arquivo antes de enviar.',
  }),
  sizeBytes: z
    .number({ error: 'Diga o tamanho do arquivo em bytes.' })
    .int()
    .min(1, 'O arquivo está vazio.')
    .max(
      VIDEO_MAX_BYTES,
      `O vídeo passa do limite de ${megabytes(VIDEO_MAX_BYTES)}. Corte ou comprima antes de enviar.`,
    ),
});

export const videoFinishSchema = z.object({
  durationSeconds: z.number().min(0).max(86400).nullable().optional(),
  thumbnail: z
    .string()
    .max(80_000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)
    .nullable()
    .optional(),
});

export interface VideoUpload {
  id: string;
  url: string;
  headers: Record<string, string>;
  expiresIn: number;
}

/** Apaga no R2 o que já saiu do banco. Falhou? Fica na lista para a próxima vez. */
export async function sweepVideoTrash(client: CodexveilClient): Promise<number> {
  const keys = await listVideoTrash(client);
  const results = await Promise.allSettled(keys.map((key) => deleteObject(key)));
  const done = keys.filter((_, index) => results[index]!.status === 'fulfilled');
  if (done.length) await clearVideoTrash(client, done);
  return keys.length - done.length;
}

export async function startVideoUpload(
  client: CodexveilClient,
  input: z.infer<typeof videoStartSchema>,
): Promise<VideoUpload> {
  const stale = (await listCampaignVideos(client, input.campaignId)).filter(
    (video) => !video.ready && Date.now() - Date.parse(video.createdAt) > ABANDONED_MS,
  );
  for (const video of stale) await deleteCampaignVideo(client, video.id);
  if (stale.length) await sweepVideoTrash(client);
  const { id, objectKey } = await createCampaignVideo(client, input);
  try {
    return {
      id,
      url: uploadUrl(objectKey, input.contentType, input.sizeBytes, UPLOAD_SECONDS),
      headers: { 'content-type': input.contentType },
      expiresIn: UPLOAD_SECONDS,
    };
  } catch (error) {
    // Sem R2 neste ambiente: o registro não pode ficar "enviando" para sempre.
    await deleteCampaignVideo(client, id);
    throw error;
  }
}

/** Confere o arquivo no R2 e libera o vídeo; o que não bate é apagado e explicado. */
export async function finishVideoUpload(
  client: CodexveilClient,
  videoId: string,
  details: z.infer<typeof videoFinishSchema>,
): Promise<CampaignVideo> {
  const video = await getCampaignVideo(client, videoId);
  if (!video) throw new VideoError('Vídeo não encontrado.');
  const size = await objectSize(video.objectKey);
  if (size === null)
    throw new VideoError('O arquivo não chegou ao armazenamento. Envie o vídeo de novo.');
  if (size !== video.sizeBytes) {
    await deleteCampaignVideo(client, videoId);
    await sweepVideoTrash(client);
    throw new VideoError('O arquivo chegou incompleto e foi descartado. Envie o vídeo de novo.');
  }
  await updateCampaignVideo(client, videoId, { ...details, ready: true });
  const { objectKey: _key, ...saved } = (await getCampaignVideo(client, videoId))!;
  return saved;
}

/** Apaga o registro e, na hora, o arquivo do R2. `pending`: o R2 não respondeu; tenta depois. */
export async function deleteVideo(
  client: CodexveilClient,
  videoId: string,
): Promise<{ pending: boolean }> {
  await deleteCampaignVideo(client, videoId);
  return { pending: (await sweepVideoTrash(client)) > 0 };
}
