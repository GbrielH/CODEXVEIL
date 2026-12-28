import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember, createCampaign } from '../support/fixtures';
import { TestDatabase, anon, expectSqlError, type TestUser } from '../support/pglite';

let db: TestDatabase;
let gm: TestUser;
let player: TestUser;
let outsider: TestUser;
let packId: string;
let keyId: string;

const oldKey = `cvk_${'L'.repeat(48)}`;
const gmKey = `cvk_${'M'.repeat(48)}`;
const playerKey = `cvk_${'P'.repeat(48)}`;
const outsiderKey = `cvk_${'X'.repeat(48)}`;
const sha = (key: string) => createHash('sha256').update(key).digest('hex');

const createKey = (user: TestUser, key: string, scopes: string[]) =>
  db.as(user, (s) =>
    s.one<{ id: string }>(
      `insert into public.api_keys (name, prefix, key_hash, scopes)
       values ('Muse livros', $1, $2, $3) returning id`,
      [key.slice(0, 10), sha(key), scopes],
    ),
  );

const ticket = async (key: string) => {
  const result = await db.as(anon, (s) =>
    s.one<{ r: { bilhete: string } }>('select public.api_key_begin($1, null) as r', [key]),
  );
  return result.r.bilhete;
};

const request = (token: string, method: string, path: string, sql = 'select 1') =>
  db.as(anon, async (s) => {
    await s.query(
      `select set_config('request.headers', $1, true),
              set_config('request.method', $2, true),
              set_config('request.path', $3, true)`,
      [JSON.stringify({ 'x-codexveil-ticket': token }), method, path],
    );
    await s.query('select public.api_pre_request()');
    return s.query(sql);
  });

beforeAll(async () => {
  db = await TestDatabase.create();
  gm = await db.createUser('Mestre dos livros');
  player = await db.createUser('Jogador dos livros');
  outsider = await db.createUser('Fora da campanha');
  const campaign = await createCampaign(db, gm);
  await addMember(db, campaign.id, player);
  packId = (
    await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.book_packs (book_key, name, category)
         values ('guia-muse', 'Guia do Muse', 'player') returning id`,
      ),
    )
  ).id;
  await db.as(gm, async (s) => {
    await s.query(
      `insert into public.book_entries (pack_id, kind, key, name, data)
       values ($1, 'monster', 'fera', 'Fera secreta', '{"text":"lesão secreta"}'::jsonb),
              ($1, 'species', 'povo', 'Povo', '{"summary":"lesão comum"}'::jsonb),
              ($1, 'species', 'outro', 'Outro povo', '{"summary":"lesão leve"}'::jsonb)`,
      [packId],
    );
    await s.query(`select public.finish_book_import($1, '{"monster":1,"species":2}'::jsonb)`, [
      packId,
    ]);
    await s.query(
      `update public.campaigns set character_rules =
         jsonb_build_object('sourcebooks', jsonb_build_array('guia-muse'))
       where id = $1`,
      [campaign.id],
    );
  });
  keyId = (await createKey(player, oldKey, ['ler'])).id;
  await createKey(player, playerKey, ['ler', 'livros']);
  await createKey(gm, gmKey, [
    'ler',
    'campanhas',
    'sessoes',
    'biblioteca',
    'mapas',
    'personagens',
    'imagens',
    'livros',
  ]);
  await createKey(outsider, outsiderKey, ['ler', 'livros']);
});

afterAll(async () => {
  await db.close();
});

describe('API do Muse: livros', () => {
  it('a chave lê as tabelas e as buscas, sem liberar escrita', async () => {
    const token = await ticket(playerKey);
    for (const table of ['book_packs', 'book_entries', 'book_entry_counts']) {
      await request(token, 'GET', `/${table}`);
      await request(token, 'HEAD', `/${table}`);
      for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
        await expectSqlError(request(token, method, `/${table}`), 'PT403');
      }
    }
    await expectSqlError(request(token, 'POST', '/rpc/finish_book_import'), 'PT403');
    await expectSqlError(request(token, 'POST', '/rpc/add_api_key_scopes'), 'PT403');
    await expectSqlError(request(token, 'POST', '/campaigns'), 'PT403');
    await expectSqlError(request(token, 'POST', '/rpc/api_image_upload_permit'), 'PT403');
    await expectSqlError(request(token, 'GET', '/spotify_accounts'), 'PT403');
  });

  it('o jogador lê apenas os tipos e as contagens liberados', async () => {
    const token = await ticket(playerKey);
    expect(
      await request(token, 'GET', '/book_entries', 'select kind from public.book_entries'),
    ).toEqual([{ kind: 'species' }, { kind: 'species' }]);
    expect(
      await request(
        token,
        'GET',
        '/book_entry_counts',
        'select kind, total from public.book_entry_counts',
      ),
    ).toEqual([{ kind: 'species', total: 2 }]);
    const result = await request(
      token,
      'POST',
      '/rpc/search_book_entries_page',
      `select kind, total::int as total from public.search_book_entries_page(
         array['${packId}']::uuid[], array['monster','species'], 'lesao', 1, 1
       )`,
    );
    expect(result).toEqual([{ kind: 'species', total: 2 }]);
    const hidden = await request(
      token,
      'POST',
      '/rpc/search_book_entries',
      `select name from public.search_book_entries(
         array['${packId}']::uuid[], array['monster'], 'secreta', 6
       )`,
    );
    expect(hidden).toEqual([]);
  });

  it('o mestre lê a fera e quem está fora da campanha não lê o livro', async () => {
    const master = await ticket(gmKey);
    const outside = await ticket(outsiderKey);
    expect(
      await request(
        master,
        'GET',
        '/book_entries',
        `select name from public.book_entries where kind = 'monster'`,
      ),
    ).toEqual([{ name: 'Fera secreta' }]);
    expect(
      await request(outside, 'GET', '/book_packs', 'select id from public.book_packs'),
    ).toEqual([]);
    expect(
      await request(
        outside,
        'POST',
        '/rpc/search_book_entries_page',
        `select name from public.search_book_entries_page(
           array['${packId}']::uuid[], array['species'], 'lesao', 10, 0
         )`,
      ),
    ).toEqual([]);
  });

  it('a chave antiga segue lendo o livro que a ficha usa, e só a sessão do dono a amplia', async () => {
    const before = await ticket(oldKey);
    const kinds = 'select kind from public.book_entries';
    expect(await request(before, 'GET', '/book_entries', kinds)).toHaveLength(2);
    const add = (user: TestUser, scopes: string[]) =>
      db.as(user, (s) =>
        s.one<{ result: string[] }>('select public.add_api_key_scopes($1, $2) as result', [
          keyId,
          scopes,
        ]),
      );
    await expectSqlError(add(outsider, ['livros']), '22023');
    await expectSqlError(add(player, ['desconhecida']), '22023');
    expect((await add(player, ['livros', 'livros'])).result).toEqual(['ler', 'livros']);
    const after = await ticket(oldKey);
    expect(await request(after, 'GET', '/book_entries', kinds)).toHaveLength(2);
  });

  it('preserva as permissões anteriores e rejeita uma permissão inventada', async () => {
    const scope = async (method: string, path: string) =>
      (
        await db.as(anon, (s) =>
          s.one<{ value: string | null }>('select public.api_scope_for($1, $2) as value', [
            method,
            path,
          ]),
        )
      ).value;
    expect(await scope('POST', '/rpc/play_cutscene')).toBe('sessoes');
    expect(await scope('POST', '/rpc/api_image_upload_permit')).toBe('imagens');
    expect(await scope('POST', '/rpc/create_character')).toBe('personagens');
    expect(await scope('GET', '/campaigns')).toBe('ler');
    expect(await scope('POST', '/rpc/funcao_inexistente')).toBeNull();
    await expectSqlError(
      createKey(outsider, `cvk_${'Z'.repeat(48)}`, ['ler', 'inventada']),
      '23514',
    );
  });
});
