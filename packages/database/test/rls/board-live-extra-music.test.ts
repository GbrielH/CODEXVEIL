import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSession, createTable } from '../support/fixtures';
import { TestDatabase, admin, expectSqlError, type TestUser } from '../support/pglite';

/** Rodada de 22/12/2026: sessão extra, imagem do Quadro no mapa e música da mesa. */
let db: TestDatabase;
let gm: TestUser;
let player: TestUser;
let outsider: TestUser;
let campaignId: string;
beforeAll(async () => {
  db = await TestDatabase.create();
  const table = await createTable(db);
  gm = table.gm;
  player = table.player;
  campaignId = table.campaign.id;
  outsider = (await createTable(db)).gm;
});
afterAll(async () => {
  await db.close();
});

const numbers = () =>
  db.as(gm, (s) =>
    s.query<{ title: string; number: number | null }>(
      `select title, number from public.sessions where campaign_id = $1 order by created_at, title`,
      [campaignId],
    ),
  );

describe('sessão extra', () => {
  it('fica sem número e devolve a contagem ao sair e ao voltar', async () => {
    const ids: string[] = [];
    for (const title of ['A', 'B', 'C'])
      ids.push(await createSession(db, gm, campaignId, { title }));
    await db.as(gm, (s) =>
      s.exec(`update public.sessions set is_extra = true where id = '${ids[1]}'`),
    );
    expect((await numbers()).map((row) => row.number)).toEqual([1, null, 2]);
    // A próxima sessão normal segue a contagem; a extra criada já nasce sem número.
    await createSession(db, gm, campaignId, { title: 'D' });
    await db.as(gm, (s) =>
      s.exec(
        `insert into public.sessions (campaign_id, title, is_extra) values ('${campaignId}', 'E', true)`,
      ),
    );
    expect((await numbers()).map((row) => row.number)).toEqual([1, null, 2, 3, null]);
    await db.as(gm, (s) =>
      s.exec(`update public.sessions set is_extra = false where id = '${ids[1]}'`),
    );
    expect((await numbers()).map((row) => row.number)).toEqual([1, 2, 3, 4, null]);
  });

  it('renumerar não conta como edição das outras sessões', async () => {
    const versions = await db.as(gm, (s) =>
      s.query<{ version: number }>(
        `select version from public.sessions where campaign_id = $1 and title in ('C', 'D')`,
        [campaignId],
      ),
    );
    expect(versions.map((row) => row.version)).toEqual([1, 1]);
  });

  it('duplicar uma extra gera outra extra', async () => {
    await db.as(gm, (s) =>
      s.exec(`select public.duplicate_session(id) from public.sessions where title = 'E'`),
    );
    const row = await db.as(gm, (s) =>
      s.one<{ is_extra: boolean; number: number | null }>(
        `select is_extra, number from public.sessions where title = 'E (cópia)'`,
      ),
    );
    expect(row).toEqual({ is_extra: true, number: null });
  });

  it('jogador não muda o selo nem o número', async () => {
    await expectSqlError(
      db.as(gm, (s) => s.exec(`update public.sessions set number = 9 where title = 'A'`)),
      '42501',
    );
    await db.as(player, (s) =>
      s.exec(`update public.sessions set is_extra = true where title = 'A'`),
    );
    expect((await numbers())[0]?.number).toBe(1);
  });
});

describe('imagem do Quadro como mapa', () => {
  it('o jogador só lê enquanto ela está no mapa ativo', async () => {
    const path = `campaigns/${campaignId}/boards/cena.webp`;
    const sessionId = await createSession(db, gm, campaignId, { title: 'Mapa' });
    const can = (user: TestUser) =>
      db.as(
        user,
        async (s) =>
          (
            await s.one<{ ok: boolean }>(`select private.can_read_board_map_image($1) as ok`, [
              path,
            ])
          ).ok,
      );
    await db.as(gm, (s) =>
      s.query(
        `insert into public.session_maps (campaign_id, session_id, name, images) values ($1, $2, 'Beco', $3::jsonb)`,
        [campaignId, sessionId, JSON.stringify([{ path, x: 0, y: 0, width: 30 }])],
      ),
    );
    expect(await can(player)).toBe(false);
    await db.as(gm, (s) =>
      s.exec(`update public.session_maps set is_active = true where name = 'Beco'`),
    );
    expect(await can(player)).toBe(true);
    expect(await can(outsider)).toBe(false);
    await db.as(gm, (s) =>
      s.exec(`update public.session_maps set is_active = false where name = 'Beco'`),
    );
    expect(await can(player)).toBe(false);
  });
});

describe('música da mesa', () => {
  const TRACK = '4uLU6hMCjMI75M1A2tKUQC';
  const play = (user: TestUser) =>
    db.as(user, (s) =>
      s.exec(
        `select public.play_music('${campaignId}', null, '${TRACK}', 'Tema', 'Banda', 'https://i.scdn.co/image/x', 60000)`,
      ),
    );
  const now = (user: TestUser) =>
    db.as(
      user,
      async (s) =>
        (
          await s.one<{ m: { state: string; position_ms: number; title: string } | null }>(
            `select public.current_music('${campaignId}') as m`,
          )
        ).m,
    );
  const control = (user: TestUser, action: string) =>
    db.as(user, (s) => s.exec(`select public.control_music('${campaignId}', '${action}')`));

  it('só o mestre toca e controla; os participantes veem', async () => {
    await expectSqlError(play(player), '42501');
    await expectSqlError(play(outsider), '42501');
    await play(gm);
    expect(await now(player)).toMatchObject({ state: 'tocando', title: 'Tema' });
    expect(await now(outsider)).toBeNull();
    await expectSqlError(control(player, 'pausar'), '42501');
    await control(gm, 'pausar');
    expect((await now(player))?.state).toBe('pausada');
    await control(gm, 'retomar');
    expect((await now(player))?.state).toBe('tocando');
  });

  it('a faixa que acabou ou parou some', async () => {
    await db.as(admin, (s) =>
      s.exec(`update public.campaign_music set since = now() - interval '2 minutes'`),
    );
    expect(await now(player)).toBeNull();
    await play(gm);
    await control(gm, 'parar');
    expect(await now(player)).toBeNull();
  });

  it('a conexão com o Spotify é só do dono e nenhuma chave da API a lê', async () => {
    await db.as(player, (s) =>
      s.exec(`insert into public.spotify_accounts (sealed) values ('${'x'.repeat(40)}')`),
    );
    const seen = (user: TestUser) =>
      db.as(
        user,
        async (s) => (await s.query(`select user_id from public.spotify_accounts`)).length,
      );
    expect(await seen(player)).toBe(1);
    expect(await seen(gm)).toBe(0);
    await expectSqlError(
      db.as(gm, (s) =>
        s.exec(
          `insert into public.spotify_accounts (user_id, sealed) values ('${player.id}', '${'y'.repeat(40)}')`,
        ),
      ),
      '42501',
    );
    const scope = (method: string, path: string) =>
      db.as(
        gm,
        async (s) =>
          (
            await s.one<{ v: string | null }>(`select public.api_scope_for($1, $2) as v`, [
              method,
              path,
            ])
          ).v,
      );
    expect(await scope('GET', '/spotify_accounts')).toBeNull();
    expect(await scope('POST', '/rpc/play_music')).toBe('sessoes');
    expect(await scope('POST', '/rpc/current_music')).toBe('ler');
    // Vídeo do Quadro: tocar e fechar para a mesa pedem a permissão de sessões.
    expect(await scope('POST', '/rpc/play_cutscene')).toBe('sessoes');
    expect(await scope('POST', '/rpc/control_cutscene')).toBe('sessoes');
    expect(await scope('POST', '/rpc/current_cutscene')).toBe('ler');
  });
});
