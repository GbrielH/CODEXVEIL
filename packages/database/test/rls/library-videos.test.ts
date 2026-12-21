import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember, createCampaign, createCharacter } from '../support/fixtures';
import { TestDatabase, expectSqlError, type TestUser } from '../support/pglite';

let db: TestDatabase;
let gm: TestUser;
let player: TestUser;
let stranger: TestUser;
let campaignId: string;
let otherCampaignId: string;

beforeAll(async () => {
  db = await TestDatabase.create();
  gm = await db.createUser('mestre-videos');
  player = await db.createUser('jogador-videos');
  stranger = await db.createUser('fora-da-mesa');
  campaignId = (await createCampaign(db, gm)).id;
  otherCampaignId = (await createCampaign(db, stranger)).id;
  await addMember(db, campaignId, player);
});
afterAll(async () => {
  await db.close();
});

const creature = (campaign = campaignId, owner = gm, name = 'Capanga') =>
  db.as(owner, (s) =>
    s.one<{ id: string }>(
      `insert into public.creatures (campaign_id, kind, name) values ($1, 'npc', $2) returning id`,
      [campaign, name],
    ),
  );
const folder = (kind: 'grupo' | 'pasta', name: string, actor = gm) =>
  db.as(actor, (s) =>
    s.one<{ id: string }>(
      `insert into public.library_folders (campaign_id, kind, name) values ($1, $2, $3) returning id`,
      [campaignId, kind, name],
    ),
  );
const put = (folderId: string, column: string, id: string, actor = gm) =>
  db.as(actor, (s) =>
    s.query(
      `insert into public.library_entries (folder_id, campaign_id, ${column}) values ($1, $2, $3)`,
      [folderId, campaignId, id],
    ),
  );

describe('grupos e pastas da Biblioteca', () => {
  it('só o mestre lê e organiza; cada ficha fica em um grupo só', async () => {
    const npc = await creature();
    const maxtac = await folder('grupo', 'MaxTac');
    const kuroda = await folder('grupo', 'Equipe da Sra. Kuroda');
    await put(maxtac.id, 'creature_id', npc.id);
    await put(kuroda.id, 'creature_id', npc.id);
    const entries = () =>
      db.as(gm, (s) =>
        s.query<{ folder_id: string }>(
          `select folder_id from public.library_entries where creature_id = $1`,
          [npc.id],
        ),
      );
    expect(await entries()).toEqual([{ folder_id: kuroda.id }]);

    // Pasta livre não tira do grupo.
    const mine = await folder('pasta', 'Sessão do porto');
    await put(mine.id, 'creature_id', npc.id);
    expect(await entries()).toHaveLength(2);

    expect(await db.as(player, (s) => s.query(`select id from public.library_folders`))).toEqual(
      [],
    );
    expect(await db.as(player, (s) => s.query(`select id from public.library_entries`))).toEqual(
      [],
    );
    await expectSqlError(folder('grupo', 'Invasão', player), '42501');
  });

  it('pasta guarda ficha, imagem e anotação; grupo só fichas; nada de outra campanha', async () => {
    const pasta = await folder('pasta', 'Tudo do porto');
    await db.as(gm, (s) =>
      s.query(
        `insert into public.library_entries (folder_id, campaign_id, image_path, title) values ($1, $2, $3, 'Mapa')`,
        [pasta.id, campaignId, `campaigns/${campaignId}/maps/porto.webp`],
      ),
    );
    await db.as(gm, (s) =>
      s.query(
        `insert into public.library_entries (folder_id, campaign_id, title, body) values ($1, $2, 'Lembrete', 'Chuva ácida')`,
        [pasta.id, campaignId],
      ),
    );
    await expectSqlError(
      db.as(gm, (s) =>
        s.query(
          `insert into public.library_entries (folder_id, campaign_id, image_path) values ($1, $2, $3)`,
          [pasta.id, campaignId, `campaigns/${otherCampaignId}/maps/porto.webp`],
        ),
      ),
      '23514',
    );
    const foreign = await creature(otherCampaignId, stranger);
    await expectSqlError(put(pasta.id, 'creature_id', foreign.id), '23514');
    const grupo = await folder('grupo', 'Só fichas');
    await expectSqlError(
      db.as(gm, (s) =>
        s.query(
          `insert into public.library_entries (folder_id, campaign_id, title) values ($1, $2, 'Nota')`,
          [grupo.id, campaignId],
        ),
      ),
      '23514',
    );
    // Apagar a pasta não apaga a ficha.
    const npc = await creature(campaignId, gm, 'Fica');
    await put(pasta.id, 'creature_id', npc.id);
    await db.as(gm, (s) => s.query(`delete from public.library_folders where id = $1`, [pasta.id]));
    expect(
      await db.as(gm, (s) => s.query(`select id from public.creatures where id = $1`, [npc.id])),
    ).toHaveLength(1);
  });
});

describe('estado do NPC', () => {
  it('troca NPC e inimigo e arquiva a ficha completa sem mexer nela', async () => {
    const npc = await createCharacter(db, gm, null, 'Adão');
    await expectSqlError(
      db.as(gm, (s) => s.query(`select public.set_character_npc_state($1, 'monster')`, [npc])),
      '42501',
    );
    await db.as(gm, (s) =>
      s.query(`select public.set_character_npc_campaign($1, $2)`, [npc, campaignId]),
    );
    const card = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.creatures (campaign_id, kind, name, npc_character_id) values ($1, 'npc', 'Adão', $2) returning id`,
        [campaignId, npc],
      ),
    );
    const read = () =>
      db.as(gm, (s) =>
        s.one<{ npc_kind: string; archived: boolean; sheet: unknown }>(
          `select npc_kind, npc_archived_at is not null as archived, sheet from public.characters where id = $1`,
          [npc],
        ),
      );
    const before = await read();
    await db.as(gm, (s) =>
      s.query(`select public.set_character_npc_state($1, 'monster', true)`, [npc]),
    );
    expect(await read()).toEqual({ npc_kind: 'monster', archived: true, sheet: before.sheet });
    expect(
      await db.as(gm, (s) => s.one(`select kind from public.creatures where id = $1`, [card.id])),
    ).toEqual({ kind: 'monster' });
    await db.as(gm, (s) =>
      s.query(`select public.set_character_npc_state($1, null, false)`, [npc]),
    );
    expect(await read()).toMatchObject({ npc_kind: 'monster', archived: false });
    await expectSqlError(
      db.as(player, (s) => s.query(`select public.set_character_npc_state($1, 'npc')`, [npc])),
      '42501',
    );
  });

  it('o arquivado da ficha básica fica com os dados do mestre', async () => {
    const npc = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.creatures (campaign_id, kind, name, visibility) values ($1, 'npc', 'Público', 'members') returning id`,
        [campaignId],
      ),
    );
    await db.as(gm, (s) =>
      s.query(`update public.creature_gm_data set archived_at = now() where creature_id = $1`, [
        npc.id,
      ]),
    );
    expect(
      await db.as(player, (s) =>
        s.query(
          `select c.name, g.archived_at from public.creatures c left join public.creature_gm_data g on g.creature_id = c.id where c.id = $1`,
          [npc.id],
        ),
      ),
    ).toEqual([{ name: 'Público', archived_at: null }]);
  });
});

describe('roteiro: fala e ramificações', () => {
  it('aceita o bloco de fala e esconde os botões do jogador', async () => {
    const session = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.sessions (campaign_id, title, is_published) values ($1, 'Sessão', true) returning id`,
        [campaignId],
      ),
    );
    const block = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.session_blocks (session_id, campaign_id, position, type, visibility, data)
         values ($1, $2, 0, 'speech', 'members', '{"speaker":"Rocco","text":"Fala baixo.","color":"sky"}') returning id`,
        [session.id, campaignId],
      ),
    );
    await db.as(gm, (s) =>
      s.query(
        `insert into public.session_block_branches (block_id, campaign_id, buttons) values ($1, $2, $3)`,
        [
          block.id,
          campaignId,
          JSON.stringify([{ id: 'a', label: 'perderam', target: `bloco:${block.id}` }]),
        ],
      ),
    );
    const seen = await db.as(player, (s) =>
      s.query<{ type: string }>(`select type from public.session_blocks where id = $1`, [block.id]),
    );
    expect(seen).toEqual([{ type: 'speech' }]);
    expect(
      await db.as(player, (s) => s.query(`select * from public.session_block_branches`)),
    ).toEqual([]);
    await expectSqlError(
      db.as(gm, (s) =>
        s.query(
          `insert into public.session_blocks (session_id, campaign_id, position, type, visibility, data)
           values ($1, $2, 1, 'speech', 'gm', '{"text":"sem quem fala"}')`,
          [session.id, campaignId],
        ),
      ),
      '23514',
    );
  });
});

describe('vídeos e cutscene', () => {
  const upload = (actor = gm, campaign = campaignId, size = 5_000_000) =>
    db.as(actor, (s) =>
      s.one<{ id: string; object_key: string }>(
        `insert into public.campaign_videos (campaign_id, name, content_type, size_bytes) values ($1, 'Abertura', 'video/mp4', $2) returning id, object_key`,
        [campaign, size],
      ),
    );
  const current = (actor: TestUser) =>
    db.as(actor, (s) =>
      s.one<{
        now: { state: string; position: number; run_id: string; object_key: string } | null;
      }>(`select public.current_cutscene($1) as now`, [campaignId]),
    );

  it('só o mestre envia, lista e apaga; a chave do arquivo é do banco', async () => {
    const video = await upload();
    expect(video.object_key).toBe(`campanhas/${campaignId}/${video.id}.mp4`);
    await expectSqlError(upload(player), '42501');
    await expectSqlError(upload(gm, otherCampaignId), '42501');
    await expectSqlError(
      db.as(gm, (s) =>
        s.query(`update public.campaign_videos set object_key = 'campanhas/x' where id = $1`, [
          video.id,
        ]),
      ),
      '42501',
    );
    expect(await db.as(player, (s) => s.query(`select id from public.campaign_videos`))).toEqual(
      [],
    );

    // Apagar deixa o arquivo na lista de limpeza de quem apagou.
    await db.as(gm, (s) => s.query(`delete from public.campaign_videos where id = $1`, [video.id]));
    const trash = (actor: TestUser) =>
      db.as(actor, (s) =>
        s.query<{ key: string }>(`select * from public.list_video_trash() as key`),
      );
    expect(await trash(player)).toEqual([]);
    expect(await trash(gm)).toEqual([{ key: video.object_key }]);
    await db.as(gm, (s) => s.query(`select public.clear_video_trash($1)`, [[video.object_key]]));
    expect(await trash(gm)).toEqual([]);
  });

  it('o play do mestre vale para a mesa; o jogador não controla', async () => {
    const video = await upload();
    await expectSqlError(
      db.as(gm, (s) => s.query(`select public.play_cutscene($1)`, [video.id])),
      '22023',
    );
    await db.as(gm, (s) =>
      s.query(
        `update public.campaign_videos set status = 'pronto', duration_seconds = 60 where id = $1`,
        [video.id],
      ),
    );
    await expectSqlError(
      db.as(player, (s) => s.query(`select public.play_cutscene($1)`, [video.id])),
      '42501',
    );
    await db.as(gm, (s) => s.query(`select public.play_cutscene($1)`, [video.id]));
    const playing = (await current(player)).now;
    expect(playing).toMatchObject({ state: 'tocando', object_key: video.object_key });
    expect((await current(stranger)).now).toBeNull();

    const control = (actor: TestUser, action: string) =>
      db.as(actor, (s) =>
        s.query(`select public.control_cutscene($1, $2, $3)`, [
          campaignId,
          playing?.run_id,
          action,
        ]),
      );
    await expectSqlError(control(player, 'encerrar'), '42501');
    // Dez segundos depois do começo, pausar guarda a posição.
    await db.pg.query(
      `update public.campaign_cutscenes set since = now() - interval '10 seconds' where campaign_id = $1`,
      [campaignId],
    );
    await control(gm, 'pausar');
    const paused = (await current(player)).now;
    expect(paused?.state).toBe('pausada');
    expect(paused?.position).toBeGreaterThanOrEqual(10);
    expect(paused?.position).toBeLessThan(12);
    await control(gm, 'retomar');
    expect((await current(player)).now?.state).toBe('tocando');
    // Passou da duração: ninguém mais recebe a cutscene, mesmo sem o mestre fechar.
    await db.pg.query(
      `update public.campaign_cutscenes set since = now() - interval '70 seconds' where campaign_id = $1`,
      [campaignId],
    );
    expect((await current(player)).now).toBeNull();
    await db.as(gm, (s) => s.query(`select public.play_cutscene($1)`, [video.id]));
    const again = (await current(gm)).now;
    await db.as(gm, (s) =>
      s.query(`select public.control_cutscene($1, $2, 'encerrar')`, [campaignId, again?.run_id]),
    );
    expect((await current(player)).now).toBeNull();
  });

  it('para antes dos 10 GB e conta o uso só para o mestre', async () => {
    const usage = (actor: TestUser) =>
      db.as(actor, (s) =>
        s.one<{ usage: { campaign: number; total: number } | null }>(
          `select public.video_storage_usage($1) as usage`,
          [campaignId],
        ),
      );
    expect((await usage(gm)).usage?.campaign).toBe(5_000_000);
    expect((await usage(player)).usage).toBeNull();
    await db.pg.query(
      `insert into public.campaign_videos (campaign_id, name, content_type, size_bytes, object_key)
       select $1, 'Peso ' || n, 'video/mp4', 524288000, 'x' from generate_series(1, 19) as n`,
      [campaignId],
    );
    await expectSqlError(upload(gm, campaignId, 400_000_000), '23514');
  });
});
