import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createCharacter, createTable } from '../support/fixtures';
import {
  TestDatabase,
  admin,
  anon,
  expectSqlError,
  service,
  type TestUser,
} from '../support/pglite';

/** Rodada da madrugada de 21/12/2026: itens nos grupos, NPC <-> inimigo e PDF no Quadro. */
let db: TestDatabase;
let gm: TestUser;
let player: TestUser;
let outsider: TestUser;
let campaignId: string;
const KEY = `cvk_${'F'.repeat(48)}`;
const PLAYER_KEY = `cvk_${'G'.repeat(48)}`;
const sha = (text: string) => createHash('sha256').update(text).digest('hex');
const pdf = (n: number, campaign = campaignId) =>
  `campaigns/${campaign}/files/${String(n).repeat(8)}-1111-4111-8111-111111111111.pdf`;

beforeAll(async () => {
  db = await TestDatabase.create();
  const table = await createTable(db);
  gm = table.gm;
  player = table.player;
  campaignId = table.campaign.id;
  outsider = (await createTable(db)).gm;
  for (const [user, key] of [
    [gm, KEY],
    [player, PLAYER_KEY],
  ] as const)
    await db.as(user, (s) =>
      s.exec(`insert into public.api_keys (name, prefix, key_hash, scopes)
              values ('Muse', 'cvk_XXXXXX', '${sha(key)}', array['ler','sessoes'])`),
    );
});
afterAll(async () => {
  await db.close();
});

const upload = (user: TestUser, path: string) =>
  db.as(user, (s) =>
    s.query(`insert into storage.objects (bucket_id, name) values ('campaign-files', $1)`, [path]),
  );
const see = async (user: TestUser, path: string) =>
  (
    await db.as(user, (s) =>
      s.query(`select name from storage.objects where bucket_id = 'campaign-files' and name = $1`, [
        path,
      ]),
    )
  ).length;
const erase = async (user: TestUser, path: string) =>
  (
    await db.as(user, (s) =>
      s.query(
        `delete from storage.objects where bucket_id = 'campaign-files' and name = $1 returning name`,
        [path],
      ),
    )
  ).length;
const release = (
  path: string,
  extra: { audience?: string; to?: string[]; revealed?: boolean } = {},
) =>
  db.as(gm, (s) =>
    s.one<{ id: string }>(
      `insert into public.campaign_handouts
         (campaign_id, title, file_path, file_name, audience, character_ids, is_revealed)
       values ($1, 'Dossiê', $2, 'Dossiê.pdf', $3, $4::uuid[], $5) returning id`,
      [campaignId, path, extra.audience ?? 'all', extra.to ?? [], extra.revealed ?? true],
    ),
  );

describe('grupos com itens', () => {
  it('item entra no grupo junto de NPC e fica em um grupo só; imagem solta continua fora', async () => {
    await db.as(gm, async (s) => {
      const group = (name: string) =>
        s.one<{ id: string }>(
          `insert into public.library_folders (campaign_id, kind, name) values ($1, 'grupo', $2) returning id`,
          [campaignId, name],
        );
      const a = await group('A');
      const b = await group('B');
      const item = await s.one<{ id: string }>(
        `insert into public.campaign_items (campaign_id, name) values ($1, 'Maleta') returning id`,
        [campaignId],
      );
      const add = (folder: string) =>
        s.query(
          `insert into public.library_entries (campaign_id, folder_id, item_id) values ($1, $2, $3)`,
          [campaignId, folder, item.id],
        );
      await add(a.id);
      await add(b.id);
      const where = await s.query<{ folder_id: string }>(
        `select folder_id from public.library_entries where item_id = $1`,
        [item.id],
      );
      expect(where).toEqual([{ folder_id: b.id }]);
    });
    await expectSqlError(
      db.as(gm, async (s) => {
        const g = await s.one<{ id: string }>(
          `insert into public.library_folders (campaign_id, kind, name) values ($1, 'grupo', 'C') returning id`,
          [campaignId],
        );
        await s.query(
          `insert into public.library_entries (campaign_id, folder_id, title, image_path) values ($1, $2, 'x', $3)`,
          [campaignId, g.id, `campaigns/${campaignId}/maps/x.webp`],
        );
      }),
      '23514',
    );
  });
});

describe('NPC básico <-> inimigo', () => {
  it('o mestre muda só a categoria; jogador não muda nada', async () => {
    const npc = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.creatures (campaign_id, kind, name) values ($1, 'npc', 'Cobaia') returning id`,
        [campaignId],
      ),
    );
    const before = await db.as(admin, (s) =>
      s.one<Record<string, unknown>>(`select * from public.creatures where id = $1`, [npc.id]),
    );
    const change = (user: TestUser) =>
      db.as(user, (s) =>
        s.query(`update public.creatures set kind = 'monster' where id = $1 returning id`, [
          npc.id,
        ]),
      );
    expect(await change(player)).toEqual([]);
    expect(await change(gm)).toHaveLength(1);
    const after = await db.as(admin, (s) =>
      s.one<Record<string, unknown>>(`select * from public.creatures where id = $1`, [npc.id]),
    );
    expect({ ...after, updated_at: 0 }).toEqual({ ...before, kind: 'monster', updated_at: 0 });
  });
});

describe('PDF no Quadro', () => {
  it('só o mestre envia, e só no formato de caminho da própria campanha', async () => {
    await upload(gm, pdf(1));
    await expectSqlError(upload(player, pdf(2)), '42501');
    await expectSqlError(upload(outsider, pdf(2)), '42501');
    await expectSqlError(upload(gm, `campaigns/${campaignId}/files/dossie.pdf`), '42501');
    await expectSqlError(upload(gm, pdf(2).replace('.pdf', '.exe')), '42501');
  });

  it('jogador lê só enquanto a Revelação está liberada para ele', async () => {
    const path = pdf(3);
    await upload(gm, path);
    expect([await see(gm, path), await see(player, path), await see(outsider, path)]).toEqual([
      1, 0, 0,
    ]);
    const { id } = await release(path);
    expect([await see(player, path), await see(outsider, path)]).toEqual([1, 0]);
    await db.as(gm, (s) =>
      s.query(`update public.campaign_handouts set is_revealed = false where id = $1`, [id]),
    );
    expect(await see(player, path)).toBe(0);
    const rows = await db.as(player, (s) =>
      s.query(`select id from public.campaign_handouts where file_path = $1`, [path]),
    );
    expect(rows).toEqual([]);
  });

  it('Revelação para um personagem não abre o arquivo para quem não é dono dele', async () => {
    const path = pdf(4);
    await upload(gm, path);
    const mine = await createCharacter(db, player, campaignId, 'Meu');
    const row = await release(path, {
      audience: 'characters',
      to: ['77777777-7777-4777-8777-777777777777'],
    });
    expect(await see(player, path)).toBe(0);
    await db.as(gm, (s) =>
      s.query(`update public.campaign_handouts set character_ids = $2 where id = $1`, [
        row.id,
        [mine],
      ]),
    );
    expect(await see(player, path)).toBe(1);
  });

  it('a Revelação não aponta para arquivo de outra campanha', async () => {
    await expectSqlError(release(pdf(5, '99999999-9999-4999-8999-999999999999')), '23514');
    await expectSqlError(release('campaigns/x/files/y.pdf'), '23514');
  });

  it('não apaga arquivo em uso no quadro nem em Revelação; livre, só o mestre apaga', async () => {
    const path = pdf(6);
    await upload(gm, path);
    const board = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.campaign_boards (campaign_id, title, items) values ($1, 'Q', $2::jsonb) returning id`,
        [campaignId, JSON.stringify([{ id: 'a', type: 'pdf', path, name: 'Dossiê' }])],
      ),
    );
    const { id } = await release(path);
    expect(await erase(gm, path)).toBe(0);
    await db.as(gm, (s) =>
      s.query(`update public.campaign_boards set items = '[]' where id = $1`, [board.id]),
    );
    expect(await erase(gm, path)).toBe(0);
    await db.as(gm, (s) => s.query(`delete from public.campaign_handouts where id = $1`, [id]));
    expect(await erase(player, path)).toBe(0);
    expect(await erase(gm, path)).toBe(1);
  });

  it('órfãos: lista só o PDF velho sem uso, e só para o servidor', async () => {
    const [used, free] = [pdf(7), pdf(8)];
    await db.as(admin, (s) =>
      s.query(
        `insert into storage.objects (bucket_id, name, created_at)
         select 'campaign-files', n, now() - interval '2 days' from unnest($1::text[]) n`,
        [[used, free]],
      ),
    );
    await release(used, { revealed: false });
    const list = await db.as(service, (s) =>
      s.query<{ n: string }>(`select n from public.list_orphan_files(24, 1000) n`),
    );
    expect(list).toEqual([{ n: free }]);
    await expectSqlError(
      db.as(gm, (s) => s.query(`select public.list_orphan_files()`)),
      '42501',
    );
  });
});

describe('API do Muse: PDF', () => {
  const ticketOf = async (key: string) =>
    (
      await db.as(anon, (s) =>
        s.one<{ r: { bilhete: string } }>(`select public.api_key_begin($1, null) as r`, [key]),
      )
    ).r.bilhete;
  const permit = async (ticket: string, name: string, path: string) =>
    (
      await db.as(anon, async (s) => {
        await s.query(
          `select set_config('request.headers', $1, true), set_config('request.method', 'POST', true),
                  set_config('request.path', $2, true)`,
          [JSON.stringify({ 'x-codexveil-ticket': ticket }), `/rpc/${name}`],
        );
        await s.query('select public.api_pre_request()');
        return s.query<{ ok: unknown }>(`select public.${name}($1) as ok`, [path]);
      })
    )[0]?.ok;
  const storage = (ticket: string, sql: string, path: string) =>
    db.as(anon, async (s) => {
      await s.query(`select set_config('request.headers', $1, true)`, [
        JSON.stringify({ 'x-codexveil-ticket': ticket }),
      ]);
      return s.query(sql, [path]);
    });
  const PUT = `insert into storage.objects (bucket_id, name) values ('campaign-files', $1)`;
  const GET = `select name from storage.objects where bucket_id = 'campaign-files' and name = $1`;
  const DEL = `delete from storage.objects where bucket_id = 'campaign-files' and name = $1 returning name`;

  it('mestre envia, lê e apaga pela chave; em uso não apaga', async () => {
    const path = pdf(9);
    const ticket = await ticketOf(KEY);
    await expectSqlError(storage(ticket, PUT, path), '42501');
    await permit(ticket, 'api_file_upload_permit', path);
    await storage(ticket, PUT, path);
    expect(await storage(ticket, GET, path)).toHaveLength(1);
    expect(await storage(ticket, DEL, path)).toEqual([]);
    const { id } = await release(path);
    expect(await permit(ticket, 'api_file_delete_permit', path)).toBe(false);
    await db.as(gm, (s) => s.query(`delete from public.campaign_handouts where id = $1`, [id]));
    expect(await permit(ticket, 'api_file_delete_permit', path)).toBe(true);
    expect(await storage(ticket, DEL, path)).toHaveLength(1);
  });

  it('chave do jogador: não envia, não apaga e só lê o liberado', async () => {
    const path = pdf(0);
    await upload(gm, path);
    const ticket = await ticketOf(PLAYER_KEY);
    await expectSqlError(permit(ticket, 'api_file_upload_permit', path), '42501');
    expect(await permit(ticket, 'api_file_delete_permit', path)).toBe(false);
    expect(await permit(ticket, 'api_file_read_permit', path)).toBe(false);
    await release(path);
    expect(await permit(ticket, 'api_file_read_permit', path)).toBe(true);
    expect(await storage(ticket, GET, path)).toHaveLength(1);
  });

  it('escopos: enviar e apagar pedem "sessoes"; ler pede "ler"', async () => {
    const need = async (path: string) =>
      (
        await db.as(anon, (s) =>
          s.one<{ n: string | null }>(`select public.api_scope_for('POST', $1) as n`, [path]),
        )
      ).n;
    expect(await need('/rpc/api_file_upload_permit')).toBe('sessoes');
    expect(await need('/rpc/api_file_delete_permit')).toBe('sessoes');
    expect(await need('/rpc/api_file_read_permit')).toBe('ler');
    expect(await need('/rpc/list_orphan_files')).toBeNull();
  });
});
