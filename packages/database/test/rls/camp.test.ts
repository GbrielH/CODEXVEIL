import { initialCamp, type CampAreas } from '@codexveil/rpg-systems/som-das-seis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember, createTable } from '../support/fixtures';
import { admin, anon, TestDatabase, type Actor } from '../support/pglite';

interface Row {
  areas: CampAreas;
  players_enabled: boolean;
  history: { userId: string; at: string; detail: string }[];
}

describe('acampamento do Som das Seis', () => {
  let db: TestDatabase;
  let table: Awaited<ReturnType<typeof createTable>>;
  let id: string;

  beforeAll(async () => {
    db = await TestDatabase.create();
    table = await createTable(db);
    const campaign = await db.as(table.gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.campaigns (name, system_id)
         values ('Acampamento', 'som-das-seis') returning id`,
      ),
    );
    id = campaign.id;
    await addMember(db, id, table.player);
    await addMember(db, id, table.otherPlayer);
    await addMember(db, id, table.coGm, 'gm');
  });

  afterAll(() => db.close());

  const read = (actor: Actor) =>
    db.as(actor, (s) =>
      s.query<Row>('select * from public.sds_camps where campaign_id = $1', [id]),
    );

  const change = (actor: Actor, action: unknown, campaignId = id) =>
    db.as(actor, (s) =>
      s.query('select public.sds_change_camp($1, $2::jsonb)', [campaignId, JSON.stringify(action)]),
    );

  const mark = { action: 'mark', area: 'curral', edition: 0, index: 0, delta: 1 };

  it('começa sem linha e mantém o mesmo catálogo no banco e nos clientes', async () => {
    expect(await read(table.player)).toEqual([]);
    const result = await db.as(admin, (s) =>
      s.one<{ areas: CampAreas }>('select private.sds_initial_camp() as areas'),
    );
    expect(result.areas).toEqual(initialCamp());
    await expect(change(table.gm, mark, table.campaign.id)).rejects.toThrow();
    await expect(change(table.outsider, mark)).rejects.toThrow();
    await expect(change(anon, mark)).rejects.toThrow();
    await expect(read(anon)).rejects.toThrow();
    expect(await read(table.gm)).toEqual([]);
  });

  it('soma ajustes da mesma edição e registra os autores', async () => {
    await change(table.player, mark);
    await change(table.otherPlayer, mark);
    const row = (await read(table.gm))[0];
    expect(row?.areas.curral.items[0]?.have).toBe(2);
    expect(row?.areas.curral.version).toBe(2);
    expect(row?.players_enabled).toBe(true);
    expect(row?.history[0]?.userId).toBe(table.otherPlayer.id);
    expect(row?.history[1]?.userId).toBe(table.player.id);
    expect(row?.history[0]?.at).toBeTruthy();
    expect(await read(table.outsider)).toEqual([]);
  });

  it('impede escrita direta, inclusive pelo mestre', async () => {
    for (const actor of [table.player, table.gm]) {
      await expect(
        db.as(actor, (s) =>
          s.query('update public.sds_camps set players_enabled = false where campaign_id = $1', [
            id,
          ]),
        ),
      ).rejects.toThrow();
      await expect(
        db.as(actor, (s) => s.query('delete from public.sds_camps where campaign_id = $1', [id])),
      ).rejects.toThrow();
      await expect(
        db.as(actor, (s) =>
          s.query('insert into public.sds_camps (campaign_id) values ($1)', [table.campaign.id]),
        ),
      ).rejects.toThrow();
    }
  });

  it('recusa ações forjadas, lista vazia, reforma incompleta e versão antiga', async () => {
    const edit = {
      action: 'edit',
      area: 'curral',
      version: 0,
      text: 'Cavalos',
      items: [],
    };
    await expect(change(table.player, edit)).rejects.toThrow();
    await expect(change(table.gm, edit)).rejects.toThrow();
    await expect(change(table.player, { ...mark, delta: 2 })).rejects.toThrow();
    await expect(change(table.player, { ...mark, index: -1 })).rejects.toThrow();
    await expect(change(table.player, { ...mark, done: true })).rejects.toThrow();
    await expect(change(table.player, { ...mark, area: 'inventada' })).rejects.toThrow();
    await expect(
      change(table.player, { action: 'finish', area: 'mapas', version: 0 }),
    ).rejects.toThrow();
    await expect(
      change(table.gm, { action: 'finish', area: 'curral', version: 2 }),
    ).rejects.toThrow();
    expect((await read(table.player))[0]?.areas.curral.items[0]?.have).toBe(2);
  });

  it('reserva a permissão e a edição ao mestre', async () => {
    const access = { action: 'access', enabled: false };
    await expect(change(table.player, access)).rejects.toThrow();
    await change(table.coGm, access);
    await expect(change(table.player, mark)).rejects.toThrow();
    expect((await read(table.player))[0]?.players_enabled).toBe(false);
    const edit = {
      action: 'edit',
      area: 'mapas',
      version: 0,
      text: 'Texto do mestre',
      items: [{ name: 'Papel', need: 1, have: 0, hint: '' }],
    };
    await expect(change(table.gm, { ...edit, text: 'a'.repeat(1201) })).rejects.toThrow();
    await expect(
      change(table.gm, { ...edit, items: Array.from({ length: 25 }, () => edit.items[0]) }),
    ).rejects.toThrow();
    await expect(
      change(table.gm, {
        ...edit,
        items: [{ name: 'Papel', need: 1, have: 2, hint: '' }],
      }),
    ).rejects.toThrow();
    await change(table.gm, edit);
    await expect(change(table.gm, { ...mark, area: 'mapas' })).rejects.toThrow();
    await change(table.gm, { ...mark, area: 'mapas', edition: 1 });
    await expect(
      change(table.player, { action: 'finish', area: 'mapas', version: 2 }),
    ).rejects.toThrow();
    await change(table.gm, { ...access, enabled: true });
  });

  it('permite concluir uma vez e só o mestre desfaz', async () => {
    const finish = { action: 'finish', area: 'mapas', version: 2 };
    await change(table.player, finish);
    expect((await read(table.otherPlayer))[0]?.areas.mapas.done).toBe(true);
    await expect(change(table.otherPlayer, finish)).rejects.toThrow();
    await expect(
      change(table.player, { ...mark, area: 'mapas', edition: 2, delta: -1 }),
    ).rejects.toThrow();
    const undo = { action: 'undo', area: 'mapas', version: 3 };
    await expect(change(table.player, undo)).rejects.toThrow();
    await change(table.gm, undo);
    const area = (await read(table.player))[0]?.areas.mapas;
    expect(area?.done).toBe(false);
    expect(area?.items[0]?.have).toBe(1);
    expect(area?.text).toBe('Texto do mestre');
  });

  it('limita o histórico e preserva a leitura da campanha arquivada', async () => {
    for (let index = 0; index < 14; index += 1) {
      await change(table.gm, { action: 'access', enabled: index % 2 === 1 });
    }
    expect((await read(table.player))[0]?.history).toHaveLength(12);
    await db.as(admin, (s) =>
      s.query(
        `update public.campaigns set status = 'archived', archived_at = now() where id = $1`,
        [id],
      ),
    );
    const before = await read(table.player);
    await expect(change(table.gm, mark)).rejects.toThrow();
    await expect(change(table.player, mark)).rejects.toThrow();
    await expect(change(table.coGm, { action: 'access', enabled: false })).rejects.toThrow();
    expect(await read(table.player)).toEqual(before);
    expect(await read(table.outsider)).toEqual([]);
  });
});
