// Edge Function `cleanup-orphans` (Supabase, Deno).
//
// Apaga dos buckets `campaign-media`, `book-sources` e `campaign-files` os arquivos que nenhuma linha do banco usa
// mais (`public.list_orphan_media` e `public.list_orphan_book_sources`, com 24 h de folga). O mesmo endpoint
// chama de hora em hora `purge_expired_call_transcripts`; nesse modo não percorre o Storage.
//
// Segurança: só quem tem o segredo CLEANUP_SECRET (cabeçalho `x-cleanup-secret`) chama. A função
// usa a chave secreta do projeto, que nunca sai do servidor.
//
// Publicação: `supabase functions deploy cleanup-orphans --no-verify-jwt` e
// `supabase secrets set CLEANUP_SECRET=...` (o mesmo valor do segredo do GitHub). Veja
// docs/DEPLOY.md.
import { createClient } from 'npm:@supabase/supabase-js@2';

const BUCKETS = [
  { bucket: 'campaign-media', list: 'list_orphan_media' },
  // Arquivos originais de livros removidos e de contas excluídas.
  { bucket: 'book-sources', list: 'list_orphan_book_sources' },
  // PDFs do Quadro sem item e sem Revelação.
  { bucket: 'campaign-files', list: 'list_orphan_files' },
] as const;
/** Limite por bucket e execução (a próxima semana continua de onde parou). */
const MAX_PER_RUN = 5000;

/** Primeira chave de um dicionário JSON (SUPABASE_SECRET_KEYS) ou a chave antiga. */
function pickKey(dictionary: string | undefined, legacy: string | undefined): string | undefined {
  if (dictionary) {
    try {
      const parsed = JSON.parse(dictionary) as Record<string, unknown>;
      const preferred = parsed.default;
      if (typeof preferred === 'string') return preferred;
      const first = Object.values(parsed).find((value) => typeof value === 'string');
      if (typeof first === 'string') return first;
    } catch {
      // Formato inesperado: usa a chave antiga.
    }
  }
  return legacy;
}

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/** Comparação em tempo constante (o segredo não vaza pelo tempo de resposta). */
function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1)
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

const supabaseUrl = Deno.env.get('SUPABASE_URL');
const secretKey = pickKey(
  Deno.env.get('SUPABASE_SECRET_KEYS'),
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
);
const cleanupSecret = Deno.env.get('CLEANUP_SECRET');

Deno.serve(async (request) => {
  if (request.method !== 'POST') return reply({ error: 'Método não permitido.' }, 405);
  if (!supabaseUrl || !secretKey || !cleanupSecret)
    return reply({ error: 'Função sem configuração.' }, 500);
  if (!sameSecret(request.headers.get('x-cleanup-secret') ?? '', cleanupSecret)) {
    return reply({ error: 'Não autorizado.' }, 401);
  }
  // `?dry=1`: só conta o que seria apagado.
  const dry = new URL(request.url).searchParams.get('dry') === '1';

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  if (new URL(request.url).searchParams.get('transcripts') === '1') {
    const { error } = await admin.rpc('purge_expired_call_transcripts');
    if (error) return reply({ error: error.message }, 500);
    return reply({ transcriptsPurged: true });
  }
  let removed = 0;
  let found = 0;
  const failures: string[] = [];
  for (const { bucket, list } of BUCKETS) {
    let foundHere = 0;
    while (foundHere < MAX_PER_RUN) {
      const { data, error } = await admin.rpc(list, { p_min_age_hours: 24, p_limit: 1000 });
      if (error) {
        failures.push(`${bucket}: ${error.message}`);
        break;
      }
      const paths = (data ?? []) as string[];
      foundHere += paths.length;
      if (paths.length === 0 || dry) break;
      const before = failures.length;
      for (let index = 0; index < paths.length; index += 100) {
        const chunk = paths.slice(index, index + 100);
        const { error: removeError } = await admin.storage.from(bucket).remove(chunk);
        if (removeError) failures.push(`${bucket}: ${removeError.message}`);
        else removed += chunk.length;
      }
      // Algo não saiu nesta volta: para, senão a mesma lista voltaria para sempre.
      if (failures.length > before) break;
    }
    found += foundHere;
  }
  return reply(
    { dry, found, removed, ...(failures.length ? { failures } : {}) },
    failures.length ? 500 : 200,
  );
});
