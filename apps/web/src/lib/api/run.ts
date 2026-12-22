import { getIdempotentResponse, logApiAction, saveIdempotentResponse } from '@codexveil/database';
import { authenticate, requireScope, type ApiContext } from './auth';
import {
  API_VERSION,
  ApiError,
  apiErrorResponse,
  apiJson,
  invalid,
  readJsonBody,
  toApiError,
} from './http';
import { readPdfBody } from './board-files';
import { readImageBody } from './images';
import { matchRoute, type ApiMethod } from './routes';

const IDEMPOTENCY_PATTERN = /^[\x21-\x7e]{1,200}$/;

/**
 * Uma chamada da API: rota → chave → permissão → corpo → idempotência → ação → auditoria.
 * Tudo que a chave faz passa pelo cliente do dono, sob o RLS de sempre.
 */
export async function runApi(request: Request, path: string): Promise<Response> {
  const method = request.method.toUpperCase();
  try {
    if (path === 'health') {
      if (method !== 'GET') throw new ApiError(405, 'metodo_nao_permitido', 'Use GET.');
      return apiJson({ status: 'ok', api: 'codexveil', versao: API_VERSION });
    }
    const { route, params, allowed } = matchRoute(method, path);
    if (!route) {
      if (allowed.size)
        throw new ApiError(
          405,
          'metodo_nao_permitido',
          `Este caminho aceita: ${[...allowed].join(', ')}.`,
        );
      throw new ApiError(
        404,
        'nao_encontrado',
        'Esta rota não existe. Veja as rotas em docs/API.md.',
      );
    }

    const context: ApiContext = await authenticate(request);
    if (route.scope) requireScope(context, route.scope);
    // Ler acompanha qualquer permissão de escrita (quem cria precisa ver o que criou).
    if (method === 'GET') requireScope(context, 'ler');

    const body = ['POST', 'PATCH', 'PUT'].includes(method)
      ? route.body === 'imagem'
        ? await readImageBody(request)
        : route.body === 'pdf'
          ? await readPdfBody(request)
          : await readJsonBody(request)
      : undefined;
    const query = new URL(request.url).searchParams;

    const idem = method === 'POST' ? request.headers.get('idempotency-key') : null;
    if (idem !== null && !IDEMPOTENCY_PATTERN.test(idem))
      throw invalid(
        'Idempotency-Key precisa ter de 1 a 200 caracteres visíveis.',
        'Idempotency-Key',
      );
    if (idem) {
      const previous = await getIdempotentResponse(context.client, idem, method, path);
      if (previous) {
        if (!previous.sameRoute)
          throw invalid(
            'Esta Idempotency-Key já foi usada em outra chamada. Use uma nova para cada criação.',
            'Idempotency-Key',
          );
        return apiJson(previous.body, previous.status, { 'idempotent-replayed': 'true' });
      }
    }

    const reply = await route.handler({ context, params, query, body });
    const status = reply.status ?? 200;

    if (route.audit) {
      const target = reply.targetId ?? params.id ?? '';
      try {
        await logApiAction(context.client, route.audit.action, route.audit.target, target);
      } catch {
        // A ação já aconteceu; a falta do registro não pode desfazê-la nem virar erro para o Muse.
      }
    }
    if (idem && status < 300)
      await saveIdempotentResponse(context.client, idem, method, path, status, reply.body ?? null);
    return apiJson(reply.body, status);
  } catch (error) {
    return apiErrorResponse(toApiError(error));
  }
}

export const API_METHODS: readonly ApiMethod[] = ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'];
