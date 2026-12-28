import { createClient } from '@supabase/supabase-js';
import { AppError } from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { Database } from '../types.gen';

/**
 * Chaves do Muse (API v1). A chave aparece uma vez só: no banco fica o hash SHA-256 e o prefixo.
 * Quem gera, lista e revoga é a sessão normal do dono; a própria chave não mexe em chave.
 */
export const API_SCOPES = [
  'ler',
  'campanhas',
  'sessoes',
  'biblioteca',
  'mapas',
  'personagens',
  'imagens',
  'livros',
] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export interface ApiKeySummary {
  id: string;
  name: string;
  prefix: string;
  scopes: ApiScope[];
  createdAt: string;
  expiresAt: string | null;
  revokedAt: string | null;
  firstUsedAt: string | null;
  lastUsedAt: string | null;
  lastUsedIp: string | null;
  callsToday: number;
}

export interface ApiAuditEntry {
  id: number;
  keyId: string | null;
  keyName: string;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
}

const KEY_COLUMNS =
  'id, name, prefix, scopes, created_at, expires_at, revoked_at, first_used_at, last_used_at, last_used_ip, calls_day, calls_today';

const toBase64Url = (bytes: Uint8Array) => {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** Chave nova: `cvk_` + 48 caracteres de fonte criptográfica (36 bytes). */
export function newApiKeySecret(): string {
  const bytes = new Uint8Array(36);
  crypto.getRandomValues(bytes);
  return `cvk_${toBase64Url(bytes)}`;
}

/** SHA-256 em hexadecimal (o mesmo que o banco calcula em `api_key_begin`). */
export async function hashApiKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export const API_KEY_PATTERN = /^cvk_[A-Za-z0-9_-]{40,80}$/;

/** Gera e guarda (só o hash). Devolve a chave completa, que não volta a aparecer. */
export async function createApiKey(
  client: CodexveilClient,
  input: { name: string; scopes: readonly ApiScope[]; expiresAt: string | null },
): Promise<{ id: string; key: string; prefix: string }> {
  const name = input.name.trim().slice(0, 60);
  const scopes = [...new Set<ApiScope>(['ler', ...input.scopes])].filter((scope) =>
    (API_SCOPES as readonly string[]).includes(scope),
  );
  if (!name) throw new AppError('validation', 'Dê um nome para a conexão.');
  if (!scopes.length) throw new AppError('validation', 'Marque pelo menos uma permissão.');
  const key = newApiKeySecret();
  const prefix = key.slice(0, 10);
  const { data, error } = await client
    .from('api_keys')
    .insert({
      name,
      prefix,
      key_hash: await hashApiKey(key),
      scopes,
      expires_at: input.expiresAt,
    })
    .select('id')
    .single();
  // Mensagens escritas na migração (limite de chaves ativas, expiração no passado).
  if (error?.code === 'P0001') throw new AppError('limit_reached', error.message);
  if (error?.code === '22023') throw new AppError('validation', error.message);
  if (error) throw toAppError(error);
  return { id: data.id, key, prefix };
}

type KeyRow = Pick<
  Database['public']['Tables']['api_keys']['Row'],
  | 'id'
  | 'name'
  | 'prefix'
  | 'scopes'
  | 'created_at'
  | 'expires_at'
  | 'revoked_at'
  | 'first_used_at'
  | 'last_used_at'
  | 'last_used_ip'
  | 'calls_day'
  | 'calls_today'
>;
const toKey = (row: KeyRow): ApiKeySummary => ({
  id: row.id,
  name: row.name,
  prefix: row.prefix,
  scopes: row.scopes.filter((scope): scope is ApiScope =>
    (API_SCOPES as readonly string[]).includes(scope),
  ),
  createdAt: row.created_at,
  expiresAt: row.expires_at,
  revokedAt: row.revoked_at,
  firstUsedAt: row.first_used_at,
  lastUsedAt: row.last_used_at,
  lastUsedIp: row.last_used_ip,
  // O contador é do dia em que a chave foi usada por último.
  callsToday: row.calls_day === new Date().toISOString().slice(0, 10) ? row.calls_today : 0,
});

export async function listApiKeys(client: CodexveilClient): Promise<ApiKeySummary[]> {
  const { data, error } = await client
    .from('api_keys')
    .select(KEY_COLUMNS)
    .order('created_at', { ascending: false });
  if (error) throw toAppError(error);
  return (data ?? []).map(toKey);
}

export async function getApiKey(
  client: CodexveilClient,
  id: string,
): Promise<ApiKeySummary | null> {
  const { data, error } = await client
    .from('api_keys')
    .select(KEY_COLUMNS)
    .eq('id', id)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data ? toKey(data) : null;
}

/**
 * Soma permissões a uma chave ativa, sem trocar a chave: quem já conectou não refaz nada e a
 * permissão vale na próxima chamada. Tirar permissão continua sendo revogar.
 */
export async function addApiKeyScopes(
  client: CodexveilClient,
  id: string,
  scopes: readonly ApiScope[],
): Promise<ApiScope[]> {
  const { data, error } = await client.rpc('add_api_key_scopes', {
    p_key_id: id,
    p_scopes: [...scopes],
  });
  if (error?.code === '22023') throw new AppError('validation', error.message);
  if (error) throw toAppError(error);
  return ((data ?? []) as string[]).filter((scope): scope is ApiScope =>
    (API_SCOPES as readonly string[]).includes(scope),
  );
}

/** Revoga na hora: a próxima chamada com esta chave já falha. */
export async function revokeApiKey(client: CodexveilClient, id: string): Promise<void> {
  const { data, error } = await client
    .from('api_keys')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', id)
    .is('revoked_at', null)
    .select('id');
  if (error) throw toAppError(error);
  if (!data?.length) throw new AppError('not_found');
}

export async function listApiAudit(
  client: CodexveilClient,
  options: { keyId?: string; limit?: number } = {},
): Promise<ApiAuditEntry[]> {
  let query = client
    .from('api_audit')
    .select('id, key_id, key_name, action, target_type, target_id, created_at')
    .order('created_at', { ascending: false })
    .limit(Math.min(200, options.limit ?? 50));
  if (options.keyId) query = query.eq('key_id', options.keyId);
  const { data, error } = await query;
  if (error) throw toAppError(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    keyId: row.key_id,
    keyName: row.key_name,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    createdAt: row.created_at,
  }));
}

// --- Chamada da API ------------------------------------------------------------------------------

export type ApiBeginError =
  'chave_invalida' | 'chave_revogada' | 'chave_expirada' | 'limite_excedido';
export interface ApiBeginOk {
  ticket: string;
  key: {
    id: string;
    name: string;
    prefix: string;
    scopes: ApiScope[];
    createdAt: string;
    expiresAt: string | null;
    firstUsedAt: string;
  };
  owner: { id: string; name: string };
}
export type ApiBeginResult = ApiBeginOk | { error: ApiBeginError; retryAfter?: number };

interface BeginRow {
  erro?: ApiBeginError;
  tentar_em?: number;
  bilhete?: string;
  chave?: {
    id: string;
    nome: string;
    prefixo: string;
    permissoes: string[];
    criada_em: string;
    expira_em: string | null;
    primeiro_uso_em: string;
  };
  dono?: { id: string; nome: string };
}

/** Confere a chave no banco, conta a chamada no limite e devolve o bilhete de 2 minutos. */
export async function beginApiCall(
  client: CodexveilClient,
  key: string,
  ip: string | null,
): Promise<ApiBeginResult> {
  if (!API_KEY_PATTERN.test(key)) return { error: 'chave_invalida' };
  const { data, error } = await client.rpc('api_key_begin', { p_key: key, p_ip: ip ?? '' });
  if (error) throw toAppError(error);
  const row = data as BeginRow | null;
  if (!row || row.erro || !row.bilhete || !row.chave || !row.dono)
    return {
      error: row?.erro ?? 'chave_invalida',
      ...(row?.tentar_em ? { retryAfter: row.tentar_em } : {}),
    };
  return {
    ticket: row.bilhete,
    key: {
      id: row.chave.id,
      name: row.chave.nome,
      prefix: row.chave.prefixo,
      scopes: row.chave.permissoes.filter((scope): scope is ApiScope =>
        (API_SCOPES as readonly string[]).includes(scope),
      ),
      createdAt: row.chave.criada_em,
      expiresAt: row.chave.expira_em,
      firstUsedAt: row.chave.primeiro_uso_em,
    },
    owner: { id: row.dono.id, name: row.dono.nome },
  };
}

/**
 * Cliente que age como o dono da chave: cada requisição leva o bilhete, e o banco troca para o
 * papel do dono (RLS de sempre) só no que as permissões da chave cobrem.
 */
export function createTicketClient(
  url: string,
  publishableKey: string,
  ticket: string,
): CodexveilClient {
  return createClient<Database>(url, publishableKey, {
    global: { headers: { 'x-codexveil-ticket': ticket } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Registro do que a chave fez (ação e alvo; nunca o corpo nem a chave). */
export async function logApiAction(
  client: CodexveilClient,
  action: string,
  targetType: string,
  targetId: string,
): Promise<void> {
  const { error } = await client.rpc('api_audit_log', {
    p_action: action,
    p_target_type: targetType,
    p_target_id: targetId,
  });
  if (error) throw toAppError(error);
}

export async function getIdempotentResponse(
  client: CodexveilClient,
  idem: string,
  method: string,
  path: string,
): Promise<{ status: number; body: unknown; sameRoute: boolean } | null> {
  const { data, error } = await client.rpc('api_idem_get', {
    p_idem: idem,
    p_method: method,
    p_path: path,
  });
  if (error) throw toAppError(error);
  const row = data as { status: number; corpo: unknown; mesma_rota: boolean } | null;
  return row ? { status: row.status, body: row.corpo, sameRoute: row.mesma_rota } : null;
}

export async function saveIdempotentResponse(
  client: CodexveilClient,
  idem: string,
  method: string,
  path: string,
  status: number,
  body: unknown,
): Promise<void> {
  const { error } = await client.rpc('api_idem_put', {
    p_idem: idem,
    p_method: method,
    p_path: path,
    p_status: status,
    p_body: body as never,
  });
  if (error) throw toAppError(error);
}
