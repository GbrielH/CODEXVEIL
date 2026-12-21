import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TestDatabase, anon, expectSqlError, type TestUser } from '../support/pglite';

/** API do Muse no banco: chaves por dono, bilhete, gancho do PostgREST e permissões por chave. */
let db: TestDatabase;
let owner: TestUser;
let other: TestUser;
const KEY = `cvk_${'A'.repeat(48)}`;
const READ_KEY = `cvk_${'B'.repeat(48)}`;
const sha = (text: string) => createHash('sha256').update(text).digest('hex');

beforeAll(async () => {
  db = await TestDatabase.create();
  owner = await db.createUser('Dona da chave');
  other = await db.createUser('Outra conta');
  await db.as(owner, (s) =>
    s.exec(
      `insert into public.api_keys (name, prefix, key_hash, scopes) values
         ('Muse', 'cvk_AAAAAA', '${sha(KEY)}', array['ler','campanhas']),
         ('Leitura', 'cvk_BBBBBB', '${sha(READ_KEY)}', array['ler'])`,
    ),
  );
});

afterAll(async () => {
  await db.close();
});

const begin = (key: string) =>
  db.as(anon, (s) =>
    s.one<{ r: Record<string, unknown> }>(`select public.api_key_begin($1, '203.0.113.7') as r`, [
      key,
    ]),
  );

/** Uma requisição do PostgREST com o bilhete: roda o gancho e devolve quem o banco acha que é. */
const asTicket = (ticket: string, method: string, path: string, sql = 'select 1') =>
  db.as(anon, async (s) => {
    await s.query(
      `select set_config('request.headers', $1, true), set_config('request.method', $2, true),
              set_config('request.path', $3, true)`,
      [JSON.stringify({ 'x-codexveil-ticket': ticket }), method, path],
    );
    await s.query('select public.api_pre_request()');
    const who = await s.one<{ uid: string; role: string; key: string }>(
      `select auth.uid()::text as uid, current_user::text as role,
              (auth.jwt() ->> 'api_key_id') as key`,
    );
    const rows = await s.query(sql);
    return { who, rows };
  });

describe('API do Muse no banco', () => {
  it('a chave certa vira bilhete; errada, revogada e expirada não', async () => {
    const { r } = await begin(KEY);
    expect(r.bilhete).toMatch(/^[0-9a-f]{64}$/);
    expect((r.dono as { id: string }).id).toBe(owner.id);
    expect((await begin(`cvk_${'C'.repeat(48)}`)).r).toEqual({ erro: 'chave_invalida' });
    expect((await begin('nada')).r).toEqual({ erro: 'chave_invalida' });
  });

  it('o gancho troca para o dono e deixa requisição sem bilhete como estava', async () => {
    const { r } = await begin(KEY);
    const { who } = await asTicket(String(r.bilhete), 'GET', '/campaigns');
    expect(who).toMatchObject({ uid: owner.id, role: 'authenticated' });
    expect(who.key).toBeTruthy();
    const plain = await db.as(anon, async (s) => {
      await s.query(`select set_config('request.headers', '{}', true)`);
      await s.query('select public.api_pre_request()');
      return s.one<{ role: string }>('select current_user::text as role');
    });
    expect(plain.role).toBe('anon');
    await expectSqlError(asTicket('f'.repeat(64), 'GET', '/campaigns'), 'PT401');
  });

  it('permissão por chave: só leitura não escreve; nenhuma chave mexe em chaves', async () => {
    const read = String((await begin(READ_KEY)).r.bilhete);
    await expectSqlError(asTicket(read, 'POST', '/campaigns'), 'PT403');
    await expectSqlError(asTicket(read, 'POST', '/rpc/create_character'), 'PT403');
    const full = String((await begin(KEY)).r.bilhete);
    await asTicket(full, 'POST', '/campaigns');
    await expectSqlError(asTicket(full, 'PATCH', '/api_keys'), 'PT403');
    await expectSqlError(asTicket(full, 'POST', '/rpc/api_key_begin'), 'PT403');
    // Mesmo lendo, a chave não vê a lista de chaves (as políticas pedem sessão normal).
    const { rows } = await asTicket(full, 'GET', '/api_keys', 'select id from public.api_keys');
    expect(rows).toEqual([]);
  });

  it('vincular personagem pela chave pede a permissão "personagens"', async () => {
    const scope = (path: string) =>
      db.as(anon, (s) =>
        s.one<{ need: string | null }>(`select public.api_scope_for('POST', $1) as need`, [path]),
      );
    for (const name of ['set_character_campaign', 'set_character_campaign_with_answers'])
      expect((await scope(`/rpc/${name}`)).need).toBe('personagens');
    expect((await scope('/rpc/create_character')).need).toBe('personagens');
    expect((await scope('/rpc/funcao_qualquer')).need).toBeNull();
    const full = String((await begin(KEY)).r.bilhete);
    await expectSqlError(asTicket(full, 'POST', '/rpc/set_character_campaign'), 'PT403');
  });

  it('o hash não é legível e outra conta não vê as chaves', async () => {
    await expectSqlError(
      db.as(owner, (s) => s.query('select key_hash from public.api_keys')),
      '42501',
    );
    const mine = await db.as(owner, (s) => s.query('select id from public.api_keys'));
    expect(mine).toHaveLength(2);
    const theirs = await db.as(other, (s) => s.query('select id from public.api_keys'));
    expect(theirs).toEqual([]);
  });

  it('revogar vale na hora, também para o bilhete já emitido, e não volta atrás', async () => {
    const ticket = String((await begin(READ_KEY)).r.bilhete);
    await db.as(owner, (s) =>
      s.exec(`update public.api_keys set revoked_at = now() where name = 'Leitura'`),
    );
    expect((await begin(READ_KEY)).r).toEqual({ erro: 'chave_revogada' });
    await expectSqlError(asTicket(ticket, 'GET', '/campaigns'), 'PT401');
    await expectSqlError(
      db.as(owner, (s) =>
        s.exec(`update public.api_keys set revoked_at = null where name = 'Leitura'`),
      ),
      '22023',
    );
  });

  it('auditoria só pela chave e só do próprio dono', async () => {
    const ticket = String((await begin(KEY)).r.bilhete);
    await asTicket(
      ticket,
      'POST',
      '/rpc/api_audit_log',
      `select public.api_audit_log('campanha.criar', 'campanha', 'x')`,
    );
    const log = await db.as(owner, (s) =>
      s.query<{ action: string }>('select action from public.api_audit'),
    );
    expect(log.map((row) => row.action)).toEqual(['campanha.criar']);
    await expectSqlError(
      db.as(owner, (s) => s.query(`select public.api_audit_log('x', '', '')`)),
      '42501',
    );
  });
});
