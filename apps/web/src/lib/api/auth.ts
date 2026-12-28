import { createClient } from '@supabase/supabase-js';
import {
  beginApiCall,
  createTicketClient,
  type ApiBeginOk,
  type ApiScope,
  type CodexveilClient,
  type Database,
} from '@codexveil/database';
import { supabaseConfig } from '@/lib/env';
import { ApiError } from './http';

export interface ApiContext {
  /** Cliente que age como o dono da chave (RLS de sempre, limitado às permissões da chave). */
  client: CodexveilClient;
  userId: string;
  userName: string;
  key: ApiBeginOk['key'];
}

/** A chave vem em `Authorization: Bearer cvk_…` ou em `X-Api-Key: cvk_…`. */
export function readApiKey(headers: Headers): string | null {
  const bearer = /^Bearer\s+(\S+)\s*$/i.exec(headers.get('authorization') ?? '')?.[1];
  const key = bearer ?? headers.get('x-api-key')?.trim();
  return key ? key : null;
}

/** IP de quem chamou, para o "último uso" da chave (a Vercel põe o original no começo). */
export function callerIp(headers: Headers): string | null {
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded || headers.get('x-real-ip')?.trim() || null;
}

const MISSING_KEY =
  'Mande a chave no cabeçalho `Authorization: Bearer cvk_…`. Gere uma em Perfil → Conectar o Muse.';

const BEGIN_ERRORS = {
  chave_invalida: 'Chave inválida. Confira se copiou a chave inteira, começando por cvk_.',
  chave_revogada: 'Esta chave foi revogada. Gere outra em Perfil → Conectar o Muse.',
  chave_expirada: 'Esta chave expirou. Gere outra em Perfil → Conectar o Muse.',
} as const;

function anonClient(): CodexveilClient {
  if (!supabaseConfig.ok)
    throw new ApiError(503, 'indisponivel', 'A API não está configurada aqui.');
  return createClient<Database>(supabaseConfig.config.url, supabaseConfig.config.publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Confere a chave no banco (hash), conta a chamada no limite e devolve o cliente do dono. */
export async function authenticate(request: Request): Promise<ApiContext> {
  const key = readApiKey(request.headers);
  if (!key) throw new ApiError(401, 'chave_invalida', MISSING_KEY);
  let begun;
  try {
    begun = await beginApiCall(anonClient(), key, callerIp(request.headers));
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(
      503,
      'indisponivel',
      'O Codexveil não respondeu agora. Tente de novo em instantes.',
    );
  }
  if ('error' in begun) {
    if (begun.error === 'limite_excedido')
      throw new ApiError(
        429,
        'limite_excedido',
        'Muitas chamadas com esta chave. Espere o tempo de Retry-After e tente de novo.',
        undefined,
        begun.retryAfter ?? 60,
      );
    throw new ApiError(401, 'chave_invalida', BEGIN_ERRORS[begun.error]);
  }
  if (!supabaseConfig.ok)
    throw new ApiError(503, 'indisponivel', 'A API não está configurada aqui.');
  return {
    client: createTicketClient(
      supabaseConfig.config.url,
      supabaseConfig.config.publishableKey,
      begun.ticket,
    ),
    userId: begun.owner.id,
    userName: begun.owner.name,
    key: begun.key,
  };
}

export const SCOPE_LABELS: Record<ApiScope, string> = {
  ler: 'Ler',
  campanhas: 'Criar e editar campanhas',
  sessoes: 'Criar e editar sessões',
  biblioteca: 'Criar e editar a biblioteca',
  mapas: 'Criar e editar mapas',
  personagens: 'Criar e editar personagens',
  imagens: 'Enviar imagens',
  livros: 'Ler os livros importados e as regras dos sistemas',
};

export function requireScope(context: ApiContext, scope: ApiScope) {
  if (!context.key.scopes.includes(scope))
    throw new ApiError(
      403,
      'sem_permissao',
      `Esta chave não tem a permissão "${SCOPE_LABELS[scope]}". Adicione a permissão em Perfil → Conectar o Muse → Suas chaves → Adicionar permissão (a chave continua a mesma).`,
    );
}
