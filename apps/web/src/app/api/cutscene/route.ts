import { getCurrentCutscene } from '@codexveil/database';
import { uuidSchema } from '@codexveil/validation';
import { playbackUrl } from '@/lib/r2';
import { videoCors, videoJson, videoRoute } from '@/lib/video-route';

export const runtime = 'nodejs';

/** O vídeo precisa sobreviver a uma pausa longa do mestre. */
const PLAYBACK_SECONDS = 6 * 3600;

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: videoCors });
}

/**
 * O que está tocando agora na campanha, com endereço temporário. O banco confere se a pessoa é da
 * campanha (`current_cutscene`); a chave do arquivo não sai daqui.
 */
export function GET(request: Request): Promise<Response> {
  return videoRoute(request, async (client) => {
    const campaignId = new URL(request.url).searchParams.get('campanha');
    if (!uuidSchema.safeParse(campaignId).success)
      return videoJson({ error: 'Campanha inválida.' }, 400);
    const current = await getCurrentCutscene(client, campaignId!);
    if (!current) return videoJson({ cutscene: null });
    const { objectKey, ...cutscene } = current;
    return videoJson({ cutscene: { ...cutscene, url: playbackUrl(objectKey, PLAYBACK_SECONDS) } });
  });
}
