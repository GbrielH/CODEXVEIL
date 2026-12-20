import { isAppError } from '@codexveil/domain';
import type { z } from 'zod';

/**
 * Erros da API do Muse: corpo `{ erro: { codigo, mensagem, campo? } }`, códigos estáveis e
 * mensagens em pt-BR que dizem o que fazer. Nunca repetem a chave nem o corpo enviado.
 */
export const API_ERROR_CODES = [
  'chave_invalida',
  'sem_permissao',
  'nao_encontrado',
  'validacao',
  'conflito',
  'limite_excedido',
  'metodo_nao_permitido',
  'indisponivel',
  'erro_interno',
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly field: string | undefined;
  readonly retryAfter: number | undefined;

  constructor(
    status: number,
    code: ApiErrorCode,
    message: string,
    field?: string,
    retryAfter?: number,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.field = field;
    this.retryAfter = retryAfter;
  }
}

export const notFound = (what = 'o recurso') =>
  new ApiError(
    404,
    'nao_encontrado',
    `Não encontramos ${what}. Confira o id: ele precisa ser de algo que a sua conta enxerga.`,
  );

export const invalid = (message: string, field?: string) =>
  new ApiError(422, 'validacao', message, field);

export const API_VERSION = '1.0.0';

const baseHeaders = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-codexveil-api': API_VERSION,
};

export function apiJson(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { ...baseHeaders, ...headers },
  });
}

export function apiErrorResponse(error: ApiError) {
  return apiJson(
    {
      erro: {
        codigo: error.code,
        mensagem: error.message,
        ...(error.field ? { campo: error.field } : {}),
      },
    },
    error.status,
    error.retryAfter ? { 'retry-after': String(error.retryAfter) } : {},
  );
}

/** Traduz qualquer falha das consultas para o formato da API. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (isAppError(error)) {
    const field = typeof error.details?.field === 'string' ? error.details.field : undefined;
    switch (error.code) {
      case 'not_authenticated':
      case 'session_expired':
        return new ApiError(
          401,
          'chave_invalida',
          'A autorização da chamada venceu. Repita a chamada com a chave.',
        );
      case 'forbidden':
        return new ApiError(
          403,
          'sem_permissao',
          `${error.message} A chave age como você: só faz o que a sua conta faria na tela.`,
        );
      case 'not_found':
        return notFound();
      case 'conflict':
        return new ApiError(
          409,
          'conflito',
          `${error.message} Leia o recurso de novo e mande a versão atual.`,
        );
      case 'validation':
        return invalid(error.message, field);
      case 'limit_reached':
        return invalid(error.message);
      case 'rate_limited':
        return new ApiError(429, 'limite_excedido', error.message, undefined, 60);
      case 'network':
      case 'not_configured':
        return new ApiError(
          503,
          'indisponivel',
          'O Codexveil não respondeu agora. Tente de novo em instantes.',
        );
      default:
        break;
    }
  }
  return new ApiError(
    500,
    'erro_interno',
    'Algo deu errado do nosso lado. Tente de novo em instantes.',
  );
}

/** Valida com o mesmo esquema da tela; o primeiro problema vira `validacao` com o campo. */
export function parseWith<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const field = issue?.path.length ? issue.path.join('.') : undefined;
  throw invalid(issue?.message ?? 'Dados inválidos.', field);
}

export const LIST_DEFAULT_LIMIT = 50;
export const LIST_MAX_LIMIT = 100;

/** Paginação simples: `?limite=` (1–100, padrão 50) e `?cursor=` (o `proximo_cursor` anterior). */
export function paginate<T>(items: readonly T[], query: URLSearchParams) {
  const rawLimit = query.get('limite');
  const limit = rawLimit === null ? LIST_DEFAULT_LIMIT : Number(rawLimit);
  if (!Number.isInteger(limit) || limit < 1 || limit > LIST_MAX_LIMIT)
    throw invalid(`Use limite entre 1 e ${LIST_MAX_LIMIT}.`, 'limite');
  const rawCursor = query.get('cursor');
  const offset = rawCursor === null ? 0 : Number(rawCursor);
  if (!Number.isInteger(offset) || offset < 0)
    throw invalid('Cursor inválido: use o proximo_cursor da página anterior.', 'cursor');
  const page = items.slice(offset, offset + limit);
  const next = offset + limit < items.length ? String(offset + limit) : null;
  return { itens: page, total: items.length, proximo_cursor: next };
}

export const MAX_BODY_BYTES = 1_000_000;

/** Lê o corpo JSON (até 1 MB). Corpo vazio vira `{}`. */
export async function readJsonBody(request: Request): Promise<unknown> {
  const length = Number(request.headers.get('content-length') ?? '0');
  if (length > MAX_BODY_BYTES)
    throw invalid('O corpo passou de 1 MB. Mande menos coisa por chamada.');
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES)
    throw invalid('O corpo passou de 1 MB. Mande menos coisa por chamada.');
  if (!text.trim()) return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw invalid('O corpo não é um JSON válido. Mande `content-type: application/json`.');
  }
}
