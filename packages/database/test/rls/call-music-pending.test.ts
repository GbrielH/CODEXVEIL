import { afterAll, beforeAll, expect, it } from 'vitest';
import { createTable } from '../support/fixtures';
import { TestDatabase, anon, expectSqlError, type TestUser } from '../support/pglite';

let db: TestDatabase;
beforeAll(async () => {
  db = await TestDatabase.create();
});
afterAll(async () => {
  await db.close();
});

it('só o mestre vê quem falta conectar o Spotify na Call', async () => {
  const { gm, player, outsider, campaign } = await createTable(db);
  const room = await db.as(gm, (s) =>
    s.one<{ id: string }>(`select id from public.create_call_room('Mesa', 'open', $1, null)`, [
      campaign.id,
    ]),
  );
  const pending = (user: TestUser) =>
    db.as(user, async (s) =>
      (
        await s.query<{ user_id: string }>(`select user_id from public.call_music_pending($1)`, [
          room.id,
        ])
      ).map((row) => row.user_id),
    );
  const enter = (user: TestUser) =>
    db.as(user, (s) => s.query(`select public.join_call_room($1)`, [room.id]));
  const connect = (user: TestUser, status: string) =>
    db.as(user, (s) =>
      s.exec(
        `insert into public.spotify_accounts (user_id, sealed, status) values ('${user.id}', '${'x'.repeat(40)}', '${status}')`,
      ),
    );

  await enter(gm);
  await enter(player);
  expect((await pending(gm)).sort()).toEqual([gm.id, player.id].sort());
  expect(await pending(player)).toEqual([]);
  expect(await pending(outsider)).toEqual([]);
  await expectSqlError(
    db.as(anon, (s) => s.query(`select * from public.call_music_pending($1)`, [room.id])),
    '42501',
  );

  await connect(player, 'ok');
  expect(await pending(gm)).toEqual([gm.id]);
  // Conta sem Premium já conectou: o plano dela não é da conta do mestre.
  await connect(gm, 'sem_premium');
  expect(await pending(gm)).toEqual([]);
  await db.as(player, (s) =>
    s.exec(
      `update public.spotify_accounts set status = 'reconectar' where user_id = '${player.id}'`,
    ),
  );
  expect(await pending(gm)).toEqual([player.id]);

  await db.as(player, (s) => s.query(`select public.leave_call_room($1)`, [room.id]));
  expect(await pending(gm)).toEqual([]);
  await enter(player);
  expect(await pending(gm)).toEqual([player.id]);
  await db.as(gm, (s) =>
    s.query(`update public.call_rooms set status = 'ended', ended_at = now() where id = $1`, [
      room.id,
    ]),
  );
  expect(await pending(gm)).toEqual([]);

  // Sala do jogador com espera: o mestre só vê quem está lá depois de aprovado.
  const lobby = await db.as(player, (s) =>
    s.one<{ id: string }>(`select id from public.create_call_room('Dele', 'lobby', $1, null)`, [
      campaign.id,
    ]),
  );
  const list = () =>
    db.as(gm, (s) => s.query(`select user_id from public.call_music_pending($1)`, [lobby.id]));
  await db.as(player, (s) => s.query(`select public.join_call_room($1)`, [lobby.id]));
  await db.as(gm, (s) => s.query(`select public.join_call_room($1)`, [lobby.id]));
  expect(await list()).toEqual([]);
  const decide = (approve: boolean) =>
    db.as(player, (s) =>
      s.query(`select public.decide_call_participant($1, $2, $3)`, [lobby.id, gm.id, approve]),
    );
  await decide(false);
  expect(await list()).toEqual([]);
  await decide(true);
  expect(await list()).toEqual([{ user_id: player.id }]);

  const scope = await db.as(gm, (s) =>
    s.one<{ v: string | null }>(
      `select public.api_scope_for('POST', '/rpc/call_music_pending') as v`,
    ),
  );
  expect(scope.v).toBeNull();
});
