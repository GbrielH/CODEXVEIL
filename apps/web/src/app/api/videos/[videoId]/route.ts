import { getCampaignVideo } from '@codexveil/database';
import { uuidSchema } from '@codexveil/validation';
import { playbackUrl } from '@/lib/r2';
import { deleteVideo, finishVideoUpload, videoFinishSchema } from '@/lib/videos';
import { videoCors, videoJson, videoRoute } from '@/lib/video-route';

export const runtime = 'nodejs';

type Context = { params: Promise<{ videoId: string }> };

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: videoCors });
}

const videoId = async (context: Context) => {
  const { videoId: value } = await context.params;
  return uuidSchema.safeParse(value).success ? value : null;
};
const missing = () => videoJson({ error: 'Vídeo não encontrado.' }, 404);

/** Prévia só do mestre (o RLS não entrega o registro ao jogador). */
export function GET(request: Request, context: Context): Promise<Response> {
  return videoRoute(request, async (client) => {
    const id = await videoId(context);
    const video = id ? await getCampaignVideo(client, id) : null;
    if (!video?.ready) return missing();
    return videoJson({ url: playbackUrl(video.objectKey, 3600), contentType: video.contentType });
  });
}

/** Fim do envio: confere o arquivo no R2, guarda duração e miniatura e libera o vídeo. */
export function POST(request: Request, context: Context): Promise<Response> {
  return videoRoute(request, async (client) => {
    const id = await videoId(context);
    if (!id) return missing();
    const parsed = videoFinishSchema.safeParse(await request.json().catch(() => ({})));
    return videoJson(await finishVideoUpload(client, id, parsed.success ? parsed.data : {}));
  });
}

/** Apaga o vídeo da campanha e o arquivo do R2. */
export function DELETE(request: Request, context: Context): Promise<Response> {
  return videoRoute(request, async (client) => {
    const id = await videoId(context);
    if (!id) return missing();
    return videoJson(await deleteVideo(client, id));
  });
}
