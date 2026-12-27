import {
  CAMPAIGN_FILES_BUCKET,
  CAMPAIGN_MEDIA_BUCKET,
  VIDEO_MAX_BYTES,
  VIDEO_TOTAL_BYTES,
  campaignFileName,
  campaignFilePath,
  campaignFileProblem,
  getVideoUsage,
  type CampaignVideo,
} from '@codexveil/database';
import { AppError } from '@codexveil/domain';
import { File } from 'expo-file-system';
import { FileSystemUploadType, createUploadTask } from 'expo-file-system/legacy';
import { ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { pickImage } from '@/lib/images';
import { getSupabase } from '@/lib/supabase';
import { siteRequest } from './site-api';

/** O bucket exige UUID no nome do arquivo; o Hermes não tem `crypto.randomUUID`. */
export const uuid = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const value = Math.floor(Math.random() * 16);
    return (char === 'x' ? value : (value & 3) | 8).toString(16);
  });

/** Imagem da galeria para o Quadro; `null` se a pessoa desistiu. */
export async function sendBoardImage(
  campaignId: string,
): Promise<{ path: string; w: number; h: number } | null> {
  const picked = await pickImage('scene');
  if (!picked) return null;
  if (!picked.ok) throw new AppError('validation', picked.message);
  const { width, height } = await ImageManipulator.manipulate(picked.uri).renderAsync();
  const path = `campaigns/${campaignId}/boards/${uuid()}.${picked.extension}`;
  const { error } = await getSupabase()
    .storage.from(CAMPAIGN_MEDIA_BUCKET)
    .upload(path, picked.bytes, { contentType: picked.mimeType, upsert: false });
  if (error) throw error;
  const scale = Math.min(1, 400 / Math.max(width, height));
  return {
    path,
    w: Math.max(60, Math.round(width * scale)),
    h: Math.max(60, Math.round(height * scale)),
  };
}

const PDF_HEAD = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);

/** PDF escolhido no aparelho; `null` se a pessoa desistiu. */
export async function sendBoardPdf(
  campaignId: string,
): Promise<{ path: string; name: string; size: number } | null> {
  const picked = await File.pickFileAsync({ mimeTypes: ['application/pdf'] });
  if (picked.canceled) return null;
  const file = picked.result;
  // O tamanho vem antes da leitura: um arquivo enorme não chega a ir para a memória.
  const oversized = file.size ? campaignFileProblem(file.size, PDF_HEAD) : null;
  if (oversized) throw new AppError('validation', oversized);
  const bytes = await file.arrayBuffer();
  const problem = campaignFileProblem(bytes.byteLength, new Uint8Array(bytes.slice(0, 1024)));
  if (problem) throw new AppError('validation', problem);
  const path = campaignFilePath(campaignId, uuid());
  const { error } = await getSupabase()
    .storage.from(CAMPAIGN_FILES_BUCKET)
    .upload(path, bytes, { contentType: 'application/pdf', upsert: false });
  if (error) throw error;
  return { path, name: campaignFileName(file.name), size: bytes.byteLength };
}

const megabytes = (bytes: number) => `${Math.round(bytes / 1024 / 1024)} MB`;

/** O que impede o envio do vídeo, em pt-BR, ou `null`. `used`: espaço já ocupado no Codexveil. */
export function videoProblem(type: string, size: number, used: number | null): string | null {
  if (type !== 'video/mp4' && type !== 'video/webm')
    return 'Este vídeo não é MP4 nem WebM. Vídeo gravado no iPhone costuma ser MOV: converta para MP4 e envie de novo.';
  if (!size) return 'O aparelho não informou o tamanho do vídeo. Envie este pelo site.';
  if (size > VIDEO_MAX_BYTES)
    return `O vídeo tem ${megabytes(size)} e o limite é ${megabytes(VIDEO_MAX_BYTES)}. Corte o trecho que vai usar.`;
  if (used !== null && used + size > VIDEO_TOTAL_BYTES)
    return `Não cabe: restam ${megabytes(Math.max(0, VIDEO_TOTAL_BYTES - used))} no espaço de vídeo do Codexveil. Apague um vídeo que não usa mais.`;
  return null;
}

/**
 * Vídeo da galeria direto do disco para o armazenamento (o arquivo não passa pela memória do app).
 * `null` se a pessoa desistiu ou cancelou. Se algo falha, não sobra registro.
 */
export async function sendCampaignVideo(
  input: { campaignId: string; sessionId: string | null },
  onProgress: (fraction: number, cancel: () => void) => void,
): Promise<{ id: string; name: string } | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['videos'], quality: 1 });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const file = new File(asset.uri);
  const size = file.size || asset.fileSize || 0;
  const type = asset.mimeType ?? file.type ?? '';
  const usage = await getVideoUsage(getSupabase(), input.campaignId).catch(() => null);
  const problem = videoProblem(type, size, usage?.total ?? null);
  if (problem) throw new AppError('validation', problem);
  const name = (asset.fileName ?? 'Vídeo').replace(/\.\w+$/, '').slice(0, 120) || 'Vídeo';
  const start = await siteRequest<{ id: string; url: string; headers: Record<string, string> }>(
    '/api/videos',
    'POST',
    { ...input, name, contentType: type, sizeBytes: size },
  );
  const discard = () => siteRequest(`/api/videos/${start.id}`, 'DELETE').catch(() => undefined);
  let cancelled = false;
  try {
    const task = createUploadTask(
      start.url,
      asset.uri,
      {
        httpMethod: 'PUT',
        uploadType: FileSystemUploadType.BINARY_CONTENT,
        headers: start.headers,
      },
      ({ totalBytesSent }) => onProgress(Math.min(1, totalBytesSent / size), cancel),
    );
    const cancel = () => {
      cancelled = true;
      void task.cancelAsync().catch(() => undefined);
    };
    onProgress(0, cancel);
    const sent = await task.uploadAsync();
    if (cancelled || !sent) {
      await discard();
      return null;
    }
    if (sent.status < 200 || sent.status >= 300)
      throw new AppError(
        'validation',
        `O armazenamento recusou o vídeo (código ${sent.status}). Tente de novo ou envie pelo site.`,
      );
    await siteRequest<CampaignVideo>(`/api/videos/${start.id}`, 'POST', {
      durationSeconds: asset.duration ? asset.duration / 1000 : null,
    });
    return { id: start.id, name };
  } catch (cause) {
    await discard();
    if (cancelled) return null;
    throw cause;
  }
}
