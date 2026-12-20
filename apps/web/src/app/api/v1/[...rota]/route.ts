import { runApi } from '@/lib/api/run';

/** API do Muse (`/api/v1/...`): ver docs/API.md. Cada chamada leva a chave do dono. */
type Context = { params: Promise<{ rota: string[] }> };

const handle = async (request: Request, { params }: Context) =>
  runApi(request, (await params).rota.join('/'));

export const dynamic = 'force-dynamic';
export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;
