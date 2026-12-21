import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTable } from '../support/fixtures';
import { TestDatabase, anon, expectSqlError, type TestUser } from '../support/pglite';

/** API do Muse: imagens pelo Storage (autorização por arquivo) e alcance da chave no combate. */
let db: TestDatabase;
let gm: TestUser;
let player: TestUser;
let campaignId: string;
const GM_KEY = `cvk_${'D'.repeat(48)}`;
const PLAYER_KEY = `cvk_${'E'.repeat(48)}`;
const sha = (text: string) => createHash('sha256').update(text).digest('hex');
const file = (n: number) => `${String(n).repeat(8)}-1111-4111-8111-111111111111.png`;

beforeAll(async () => {
  db = await TestDatabase.create();
  const table = await createTable(db);
  gm = table.gm;
  player = table.player;
  campaignId = table.campaign.id;
  for (const [user, key] of [
    [gm, GM_KEY],
    [player, PLAYER_KEY],
  ] as const)
    await db.as(user, (s) =>
      s.exec(
        `insert into public.api_keys (name, prefix, key_hash, scopes)
         values ('Muse', 'cvk_XXXXXX', '${sha(key)}', array['ler','imagens','sessoes'])`,
      ),
    );
});

afterAll(async () => {
  await db.close();
});

const ticketOf = async (key: string) => {
  const { r } = await db.as(anon, (s) =>
    s.one<{ r: { bilhete: string } }>(`select public.api_key_begin($1, null) as r`, [key]),
  );
  return r.bilhete;
};

/** Chamada do PostgREST com o bilhete (passa pelo gancho e vira o dono). */
const rpc = (ticket: string, name: string, sql: string, params: unknown[] = []) =>
  db.as(anon, async (s) => {
    await s.query(
      `select set_config('request.headers', $1, true), set_config('request.method', 'POST', true),
              set_config('request.path', $2, true)`,
      [JSON.stringify({ 'x-codexveil-ticket': ticket }), `/rpc/${name}`],
    );
    await s.query('select public.api_pre_request()');
    return s.query<Record<string, unknown>>(sql, params);
  });

/** Requisição do Storage: continua `anon`, só com o cabeçalho. */
const storage = (ticket: string | null, sql: string, params: unknown[]) =>
  db.as(anon, async (s) => {
    await s.query(`select set_config('request.headers', $1, true)`, [
      JSON.stringify(ticket ? { 'x-codexveil-ticket': ticket } : {}),
    ]);
    return s.query<{ name: string }>(sql, params);
  });
const upload = (ticket: string | null, path: string) =>
  storage(ticket, `insert into storage.objects (bucket_id, name) values ('campaign-media', $1)`, [
    path,
  ]);
const see = (ticket: string | null, path: string) =>
  storage(ticket, `select name from storage.objects where name = $1`, [path]);
const askUpload = (ticket: string, path: string) =>
  rpc(ticket, 'api_image_upload_permit', 'select public.api_image_upload_permit($1)', [path]);
const askRead = async (ticket: string, path: string) =>
  (
    await rpc(ticket, 'api_image_read_permit', 'select public.api_image_read_permit($1) as ok', [
      path,
    ])
  )[0]?.ok;

describe('API do Muse: imagens', () => {
  it('mestre envia só o caminho autorizado, e a autorização é do bilhete dele', async () => {
    const path = `campaigns/${campaignId}/creatures/${file(1)}`;
    const ticket = await ticketOf(GM_KEY);
    await expectSqlError(upload(ticket, path), '42501');
    await askUpload(ticket, path);
    // Pedir a autorização não grava nada: foi só um ensaio.
    expect(await see(ticket, path)).toEqual([]);
    await expectSqlError(upload(null, path), '42501');
    await expectSqlError(upload(await ticketOf(GM_KEY), path), '42501');
    await expectSqlError(
      upload(ticket, `campaigns/${campaignId}/creatures/${file(2)}`),
      '42501',
    );
    await upload(ticket, path);
    expect(await see(ticket, path)).toHaveLength(1);
    expect(await see(null, path)).toEqual([]);
  });

  it('jogador não envia imagem da campanha nem lê a imagem secreta do mestre', async () => {
    const secret = `campaigns/${campaignId}/creatures/${file(3)}`;
    const gmTicket = await ticketOf(GM_KEY);
    await askUpload(gmTicket, secret);
    await upload(gmTicket, secret);
    const ticket = await ticketOf(PLAYER_KEY);
    await expectSqlError(
      askUpload(ticket, `campaigns/${campaignId}/creatures/${file(4)}`),
      '42501',
    );
    expect(await askRead(ticket, secret)).toBe(false);
    expect(await see(ticket, secret)).toEqual([]);
    const later = await ticketOf(GM_KEY);
    expect(await see(later, secret)).toEqual([]);
    expect(await askRead(later, secret)).toBe(true);
    expect(await see(later, secret)).toHaveLength(1);
  });

  it('chave revogada perde na hora a autorização já dada; sessão normal não pede nenhuma', async () => {
    const path = `campaigns/${campaignId}/maps/${file(5)}`;
    const ticket = await ticketOf(GM_KEY);
    await askUpload(ticket, path);
    await db.as(gm, (s) => s.exec(`update public.api_keys set revoked_at = now()`));
    await expectSqlError(upload(ticket, path), '42501');
    await expectSqlError(
      db.as(gm, (s) => s.query('select public.api_image_upload_permit($1)', [path])),
      '42501',
    );
  });
});

describe('API do Muse: alcance da chave no combate e na transcrição', () => {
  it('combate pede "sessoes", vida de personagem pede "personagens", transcrição pede "ler"', async () => {
    const need = (path: string, method = 'POST') =>
      db.as(anon, async (s) => {
        const row = await s.one<{ need: string | null }>(
          'select public.api_scope_for($1, $2) as need',
          [method, path],
        );
        return row.need;
      });
    for (const table of ['encounters', 'encounter_combatants', 'session_entities'])
      expect(await need(`/${table}`)).toBe('sessoes');
    expect(await need('/rpc/adjust_session_entity_hp')).toBe('sessoes');
    expect(await need('/rpc/adjust_character_resource')).toBe('personagens');
    expect(await need('/character_conditions')).toBe('personagens');
    expect(await need('/rpc/session_transcript_expired')).toBe('ler');
    expect(await need('/rpc/api_image_upload_permit')).toBe('imagens');
    expect(await need('/transcript_segments')).toBeNull();
    expect(await need('/api_keys')).toBeNull();
  });
});
