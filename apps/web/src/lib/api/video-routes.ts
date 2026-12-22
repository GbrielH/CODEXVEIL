import {
  VIDEO_MAX_BYTES,
  VIDEO_TOTAL_BYTES,
  VIDEO_TYPES,
  getCampaign,
  getCampaignVideo,
  getVideoUsage,
  listCampaignVideos,
  updateCampaignVideo,
  type CampaignVideo,
} from '@codexveil/database';
import { uuidSchema } from '@codexveil/validation';
import { z } from 'zod';
import { R2Unavailable } from '@/lib/r2';
import {
  VideoError,
  deleteVideo,
  finishVideoUpload,
  startVideoUpload,
  videoFinishSchema,
  videoStartSchema,
} from '@/lib/videos';
import { ApiError, invalid, notFound, parseWith } from './http';
import type { ApiCall, ApiReply, ApiRoute } from './routes';

/**
 * Vídeos (cutscenes) pela API: subir com endereço assinado, associar a sessão, listar e apagar. O
 * card no Quadro e o play para a mesa ficam em `routes.ts` (`quadros/:id/videos`).
 */
export const videoRoutes: ApiRoute[] = [];
const route = (definition: ApiRoute) => videoRoutes.push(definition);

const ok = (body: unknown, status = 200, targetId?: string): ApiReply => ({
  status,
  body,
  ...(targetId ? { targetId } : {}),
});
const id = (call: ApiCall) => {
  const value = call.params.id ?? '';
  if (!uuidSchema.safeParse(value).success) throw notFound();
  return value;
};
const view = (video: CampaignVideo) => ({
  id: video.id,
  campanha_id: video.campaignId,
  sessao_id: video.sessionId,
  nome: video.name,
  tipo: video.contentType,
  tamanho: video.sizeBytes,
  duracao: video.durationSeconds,
  pronto: video.ready,
  criado_em: video.createdAt,
});

/** Falhas do armazenamento viram erros da API, sem repetir endereço assinado nem chave. */
export async function guarded<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof VideoError) throw invalid(error.message);
    if (error instanceof R2Unavailable) throw new ApiError(503, 'indisponivel', error.message);
    throw error;
  }
}

async function gmCampaign(call: ApiCall) {
  const campaign = await getCampaign(call.context.client, id(call), call.context.userId);
  if (!campaign) throw notFound('a campanha');
  if (campaign.role === 'player')
    throw new ApiError(403, 'sem_permissao', 'Só o mestre da campanha vê e mexe nos vídeos.');
  return campaign;
}
async function videoOf(call: ApiCall) {
  const video = await getCampaignVideo(call.context.client, id(call));
  if (!video) throw notFound('o vídeo');
  return video;
}

route({
  method: 'GET',
  path: 'campanhas/:id/videos',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await gmCampaign(call);
    const [videos, usage] = await Promise.all([
      listCampaignVideos(call.context.client, campaign.id),
      getVideoUsage(call.context.client, campaign.id),
    ]);
    return ok({
      videos: videos.map(view),
      uso: { campanha: usage.campaign, total: usage.total, limite: VIDEO_TOTAL_BYTES },
      limites: { tamanho_maximo: VIDEO_MAX_BYTES, tipos: VIDEO_TYPES },
    });
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/videos',
  scope: 'sessoes',
  audit: { action: 'video.criar', target: 'video' },
  handler: async (call) => {
    const campaign = await gmCampaign(call);
    const body = parseWith(
      z.object({
        nome: z.string(),
        tipo: z.string(),
        tamanho: z.number(),
        sessao_id: uuidSchema.nullable().default(null),
      }),
      call.body,
    );
    const input = parseWith(videoStartSchema, {
      campaignId: campaign.id,
      sessionId: body.sessao_id,
      name: body.nome,
      contentType: body.tipo,
      sizeBytes: body.tamanho,
    });
    const upload = await guarded(() => startVideoUpload(call.context.client, input));
    return ok(
      {
        id: upload.id,
        envio: {
          metodo: 'PUT',
          url: upload.url,
          cabecalhos: upload.headers,
          expira_em_segundos: upload.expiresIn,
        },
        depois: `POST /api/v1/videos/${upload.id}/concluir`,
      },
      201,
      upload.id,
    );
  },
});

route({
  method: 'POST',
  path: 'videos/:id/concluir',
  scope: 'sessoes',
  audit: { action: 'video.concluir', target: 'video' },
  handler: async (call) => {
    await videoOf(call);
    const body = parseWith(
      z.object({ duracao: z.number().optional(), miniatura: z.string().optional() }),
      call.body ?? {},
    );
    const details = parseWith(videoFinishSchema, {
      ...(body.duracao === undefined ? {} : { durationSeconds: body.duracao }),
      ...(body.miniatura === undefined ? {} : { thumbnail: body.miniatura }),
    });
    return ok(view(await guarded(() => finishVideoUpload(call.context.client, id(call), details))));
  },
});

route({
  method: 'PATCH',
  path: 'videos/:id',
  scope: 'sessoes',
  audit: { action: 'video.editar', target: 'video' },
  handler: async (call) => {
    await videoOf(call);
    const input = parseWith(
      z
        .object({
          nome: z.string().trim().min(1, 'Dê um nome ao vídeo.').max(120),
          sessao_id: uuidSchema.nullable(),
        })
        .partial()
        .strict(),
      call.body,
    );
    if (!Object.keys(input).length) throw invalid('Mande `nome` e/ou `sessao_id`.');
    await updateCampaignVideo(call.context.client, id(call), {
      ...(input.nome === undefined ? {} : { name: input.nome }),
      ...(input.sessao_id === undefined ? {} : { sessionId: input.sessao_id }),
    });
    return ok(view(await videoOf(call)));
  },
});

route({
  method: 'DELETE',
  path: 'videos/:id',
  scope: 'sessoes',
  audit: { action: 'video.apagar', target: 'video' },
  handler: async (call) => {
    const video = await videoOf(call);
    await guarded(() => deleteVideo(call.context.client, video.id));
    return ok(null, 204);
  },
});
