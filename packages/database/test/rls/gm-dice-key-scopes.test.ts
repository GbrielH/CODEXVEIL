import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTable } from '../support/fixtures';
import { TestDatabase, anon, expectSqlError, type TestUser } from '../support/pglite';

/** Dado do mestre por campanha e permissão somada a uma chave do Muse que já existe. */
let db: TestDatabase;
let gm: TestUser;
let player: TestUser;
let campaignId: string;
const KEY = `cvk_${'F'.repeat(48)}`;

beforeAll(async () => {
  db = await TestDatabase.create();
  const table = await createTable(db);
  gm = table.gm;
  player = table.player;
  campaignId = table.campaign.id;
});

afterAll(async () => {
  await db.close();
});

const newDice = (user: TestUser) =>
  db.as(user, (s) =>
    s.one<{ id: string }>(`insert into public.user_dice (name) values ('Meu') returning id`),
  );
const choose = (user: TestUser, diceId: string | null) =>
  db.as(user, (s) => s.query(`select public.set_my_campaign_dice($1, $2)`, [campaignId, diceId]));
const chosen = async () =>
  (
    await db.as(player, (s) =>
      s.one<{ dice_id: string | null }>(
        `select dice_id from public.campaign_members where campaign_id = $1 and user_id = $2`,
        [campaignId, gm.id],
      ),
    )
  ).dice_id;

describe('dado do mestre', () => {
  it('só o mestre escolhe, só um dado dele, e a mesa enxerga', async () => {
    const mine = await newDice(gm);
    const theirs = await newDice(player);
    await expectSqlError(choose(player, theirs.id), '42501');
    await expectSqlError(choose(gm, theirs.id), '42501');
    await choose(gm, mine.id);
    expect(await chosen()).toBe(mine.id);
    await choose(gm, null);
    expect(await chosen()).toBeNull();
    // Dado apagado: volta ao padrão do perfil sozinho.
    await choose(gm, mine.id);
    await db.as(gm, (s) => s.query(`delete from public.user_dice where id = $1`, [mine.id]));
    expect(await chosen()).toBeNull();
  });
});

describe('permissão somada à chave', () => {
  const add = (user: TestUser, id: string, scopes: string[]) =>
    db.as(user, (s) =>
      s.one<{ r: string[] }>(`select public.add_api_key_scopes($1, $2) as r`, [id, scopes]),
    );

  it('soma sem tirar, só na chave ativa do dono e nunca pela própria chave', async () => {
    const { id } = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.api_keys (name, prefix, key_hash, scopes)
         values ('Muse', 'cvk_FFFFFF', $1, array['ler','sessoes']) returning id`,
        [createHash('sha256').update(KEY).digest('hex')],
      ),
    );
    expect((await add(gm, id, ['imagens', 'ler'])).r).toEqual(['imagens', 'ler', 'sessoes']);
    await expectSqlError(add(player, id, ['mapas']), '22023');
    await expectSqlError(add(gm, id, ['tudo']), '22023');
    await expectSqlError(add(gm, id, []), '22023');

    const { r } = await db.as(anon, (s) =>
      s.one<{ r: { bilhete: string } }>(`select public.api_key_begin($1, null) as r`, [KEY]),
    );
    await expect(
      db.as(anon, async (s) => {
        await s.query(
          `select set_config('request.headers', $1, true), set_config('request.method', 'POST', true),
                  set_config('request.path', '/rpc/add_api_key_scopes', true)`,
          [JSON.stringify({ 'x-codexveil-ticket': r.bilhete })],
        );
        await s.query('select public.api_pre_request()');
        return s.query(`select public.add_api_key_scopes($1, array['mapas'])`, [id]);
      }),
    ).rejects.toThrow();

    await db.as(gm, (s) =>
      s.query(`update public.api_keys set revoked_at = now() where id = $1`, [id]),
    );
    await expectSqlError(add(gm, id, ['mapas']), '22023');
  });
});
