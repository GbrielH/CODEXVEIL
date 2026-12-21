import { sweepVideoTrash, startVideoUpload, videoStartSchema } from '@/lib/videos';
import { videoCors, videoJson, videoRoute } from '@/lib/video-route';

export const runtime = 'nodejs';

export function OPTIONS(): Response {
  return new Response(null, { status: 204, headers: videoCors });
}

/** Abre o envio de um vídeo: devolve o endereço assinado para o navegador mandar direto ao R2. */
export function POST(request: Request): Promise<Response> {
  return videoRoute(request, async (client) => {
    const parsed = videoStartSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      return videoJson({ error: parsed.error.issues[0]?.message ?? 'Pedido inválido.' }, 400);
    return videoJson(await startVideoUpload(client, parsed.data), 201);
  });
}

/** Limpa do R2 o que saiu do banco sem passar pela tela de vídeos (ex.: campanha apagada). */
export function DELETE(request: Request): Promise<Response> {
  return videoRoute(request, async (client) =>
    videoJson({ pending: (await sweepVideoTrash(client)) > 0 }),
  );
}
