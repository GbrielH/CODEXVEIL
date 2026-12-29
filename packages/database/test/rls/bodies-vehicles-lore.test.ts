// Só o teste cruza os pacotes: a conta do banco tem de ser a mesma do módulo de regras.
import {
  cyberpunkSheetSchema,
  humanityMax,
  transferBody,
} from '../../../rpg-systems/src/cyberpunk-red';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember } from '../support/fixtures';
import { TestDatabase, admin, expectSqlError, type TestUser } from '../support/pglite';

let db: TestDatabase;
let gm: TestUser;
let ana: TestUser;
let bia: TestUser;
let outsider: TestUser;
let campaignId: string;

const newCampaign = (user: TestUser) =>
  db.as(user, (s) =>
    s.one<{ id: string }>(
      `insert into public.campaigns (name, system_id) values ('Mesa', 'cyberpunk-red') returning id`,
    ),
  );
const newCharacter = (user: TestUser, name: string, sheet: unknown, campaign: string | null) =>
  db.as(user, (s) =>
    s.one<{ id: string }>(
      `insert into public.characters (name, system_id, campaign_id, sheet)
       values ($1, 'cyberpunk-red', $2, $3) returning id`,
      [name, campaign, JSON.stringify(sheet)],
    ),
  );
const newNpc = async (name: string, sheet: unknown) => {
  const npc = await newCharacter(gm, name, sheet, null);
  await db.as(gm, (s) =>
    s.query(`select public.set_character_npc_campaign($1, $2)`, [npc.id, campaignId]),
  );
  return npc.id;
};
/** Só o que o teste lê; o resto da ficha passa sem tipo. */
interface SavedSheet {
  [field: string]: unknown;
  money: number;
  vehicles: { id: string; name: string }[];
  vessel: { humanityBonus: number };
}
const read = (id: string) =>
  db.as(admin, (s) =>
    s.one<{ sheet: SavedSheet; version: number }>(
      `select sheet, version from public.characters where id = $1`,
      [id],
    ),
  );
const save = (user: TestUser, id: string, sheet: unknown) =>
  db.as(user, (s) =>
    s.query(`update public.characters set sheet = $2 where id = $1`, [id, JSON.stringify(sheet)]),
  );
const car = (id: string, image = '') => ({
  id,
  key: '',
  name: `Carro ${id}`,
  cost: 0,
  notes: '',
  image,
});

let anaId: string;
let biaId: string;
let npcId: string;

beforeAll(async () => {
  db = await TestDatabase.create();
  gm = await db.createUser('mestre-corpo@example.com');
  ana = await db.createUser('ana-corpo@example.com');
  bia = await db.createUser('bia-corpo@example.com');
  outsider = await db.createUser('fora-corpo@example.com');
  campaignId = (await newCampaign(gm)).id;
  await addMember(db, campaignId, ana);
  await addMember(db, campaignId, bia);
  anaId = (
    await newCharacter(
      ana,
      'Ana',
      { stats: { emp: 7 }, money: 500, vehicles: [car('a1')] },
      campaignId,
    )
  ).id;
  biaId = (await newCharacter(bia, 'Bia', { stats: { emp: 5 }, money: 10 }, campaignId)).id;
  npcId = await newNpc('Capanga', { stats: { body: 12 }, vehicles: [car('a1'), car('n2')] });
});
afterAll(async () => {
  await db.close();
});

describe('anotações do mestre', () => {
  it('o jogador não recebe nem o título, e não cria anotação de mestre', async () => {
    const add = (user: TestUser, title: string, visibility: string) =>
      db.as(user, (s) =>
        s.query(
          `insert into public.campaign_notes (campaign_id, title, visibility) values ($1, $2, $3)`,
          [campaignId, title, visibility],
        ),
      );
    await add(gm, 'Quem matou o Rocco', 'gm');
    await add(gm, 'Só minha', 'author');
    await add(ana, 'Pista', 'author');
    const titles = (user: TestUser) =>
      db.as(user, (s) =>
        s.query<{ title: string }>(`select title from public.campaign_notes order by title`),
      );
    expect(await titles(gm)).toEqual([{ title: 'Quem matou o Rocco' }, { title: 'Só minha' }]);
    expect(await titles(ana)).toEqual([{ title: 'Pista' }]);
    expect(await titles(bia)).toEqual([]);
    await expectSqlError(add(ana, 'Lore falsa', 'gm'), '42501');
    await expectSqlError(add(gm, 'Para todos', 'members'), '23514');
    await expectSqlError(
      db.as(ana, (s) => s.query(`update public.campaign_notes set visibility = 'gm'`)),
      '42501',
    );
  });

  it('sessão não publicada não aparece para o jogador, nem o nome', async () => {
    await db.as(gm, (s) =>
      s.query(`insert into public.sessions (campaign_id, title) values ($1, 'A traição')`, [
        campaignId,
      ]),
    );
    expect(await db.as(ana, (s) => s.query(`select title from public.sessions`))).toEqual([]);
    expect(await db.as(gm, (s) => s.query(`select title from public.sessions`))).toHaveLength(1);
  });
});

describe('subgrupos', () => {
  const folder = (name: string, parent: string | null = null, kind = 'grupo', user = gm) =>
    db.as(user, (s) =>
      s.one<{ id: string }>(
        `insert into public.library_folders (campaign_id, kind, name, parent_id)
         values ($1, $2, $3, $4) returning id`,
        [campaignId, kind, name, parent],
      ),
    );
  it('um nível, do mesmo tipo; apagar o de fora solta o de dentro', async () => {
    const arasaka = await folder('Arasaka');
    const elite = await folder('Elite Arasaka', arasaka.id);
    await expectSqlError(folder('Fundo demais', elite.id), '23514');
    await expectSqlError(folder('Pasta', arasaka.id, 'pasta'), '23514');
    const other = await folder('Militech');
    const move = (id: string, parent: string | null) =>
      db.as(gm, (s) =>
        s.query(`update public.library_folders set parent_id = $2 where id = $1`, [id, parent]),
      );
    await expectSqlError(move(arasaka.id, other.id), '23514');
    await expectSqlError(move(arasaka.id, arasaka.id), '23514');
    await move(elite.id, other.id);
    await db.as(gm, (s) => s.query(`delete from public.library_folders where id = $1`, [other.id]));
    expect(
      await db.as(gm, (s) =>
        s.one(`select parent_id from public.library_folders where id = $1`, [elite.id]),
      ),
    ).toEqual({ parent_id: null });
    await expectSqlError(folder('Invasão', null, 'grupo', ana), '42501');
  });
});

describe('veículos', () => {
  const give = (user: TestUser, from: string, vehicle: string, to: string) =>
    db.as(user, (s) =>
      s.one<{ id: string }>(`select public.transfer_vehicle($1, $2, $3) as id`, [
        from,
        vehicle,
        to,
      ]),
    );
  const names = async (id: string) => (await read(id)).sheet.vehicles.map((item) => item.name);

  it('app antigo que grava sem a lista não apaga os veículos', async () => {
    const { vehicles: _gone, ...old } = (await read(anaId)).sheet;
    await save(ana, anaId, { ...old, money: 400 });
    expect(await names(anaId)).toEqual(['Carro a1']);
    await save(ana, anaId, { ...old, money: 500, vehicles: [car('a1')] });
  });

  it('mestre passa do NPC para o jogador, sem dinheiro, e o id não se repete', async () => {
    const { id } = await give(gm, npcId, 'a1', anaId);
    const after = (await read(anaId)).sheet;
    expect(after.money).toBe(500);
    expect(after.vehicles.map((item) => item.id)).toEqual(['a1', id]);
    expect(await names(npcId)).toEqual(['Carro n2']);
    await expectSqlError(give(gm, npcId, 'a1', anaId), 'CVTRN');
  });

  it('jogador passa só o que é dele, só para o grupo', async () => {
    await give(ana, anaId, 'a1', biaId);
    expect(await names(biaId)).toEqual(['Carro a1']);
    await expectSqlError(give(ana, npcId, 'n2', anaId), '42501');
    await expectSqlError(give(ana, anaId, 'x', npcId), '42501');
    await expectSqlError(give(outsider, anaId, 'x', biaId), '42501');
    const recipients = (user: TestUser, id: string) =>
      db.as(user, (s) =>
        s.query<{ name: string }>(`select name from public.list_vehicle_recipients($1)`, [id]),
      );
    expect(await recipients(ana, anaId)).toEqual([{ name: 'Bia' }]);
    expect(await recipients(gm, anaId)).toEqual([{ name: 'Bia' }, { name: 'Capanga' }]);
    expect(await recipients(bia, anaId)).toEqual([]);
  });

  it('a foto segue o veículo: o novo dono lê, quem não vê a ficha não', async () => {
    const image = `characters/${npcId}/veiculo-abc.webp`;
    await db.as(admin, (s) =>
      s.query(`insert into storage.objects (bucket_id, name) values ('campaign-media', $1)`, [
        image,
      ]),
    );
    const sees = async (user: TestUser) =>
      (await db.as(user, (s) => s.query(`select 1 from storage.objects where name = $1`, [image])))
        .length;
    expect(await sees(bia)).toBe(0);
    await save(gm, npcId, { ...(await read(npcId)).sheet, vehicles: [car('n2', image)] });
    await give(gm, npcId, 'n2', biaId);
    expect(await sees(bia)).toBe(1);
    expect(await sees(outsider)).toBe(0);
    const orphans = await db.as(admin, async (s) => {
      await s.query(`update storage.objects set created_at = now() - interval '3 days'`);
      return s.query<{ p: string }>(`select p from public.list_orphan_media(24) p`);
    });
    expect(orphans.map((row) => row.p)).not.toContain(image);
  });
});

describe('transferência de corpo', () => {
  const swap = (user: TestUser, version: number, sheet: unknown, body = npcId) =>
    db.as(user, (s) =>
      s.one<{ id: string }>(`select public.apply_body_transfer($1, $2, $3, $4, 30, 50) as id`, [
        anaId,
        body,
        version,
        JSON.stringify(sheet),
      ]),
    );

  it('grava, registra, só o mestre lê e desfaz', async () => {
    await db.as(admin, (s) =>
      s.query(
        `insert into public.character_resources (character_id, key, label, current, max)
         values ($1, 'pv', 'PV', 35, 35) on conflict (character_id, key) do update set current = 35, max = 35`,
        [anaId],
      ),
    );
    const before = await read(anaId);
    const { sheet } = transferBody(
      cyberpunkSheetSchema.parse(before.sheet),
      {
        name: 'Receptáculo',
        sheet: cyberpunkSheetSchema.parse({
          stats: { body: 12, emp: 2 },
          cyberware: [{ id: 'b1', key: 'sandevistan', name: 'Sandevistan', humanityLost: 9 }],
        }),
        hp: null,
      },
      { humanityBonus: 15 },
    );
    expect(humanityMax(sheet)).toBe(85);
    await expectSqlError(swap(ana, before.version, sheet), '42501');
    await expectSqlError(swap(gm, before.version - 1, sheet), 'CVTRN');
    await expectSqlError(swap(gm, before.version, sheet, biaId), '42501');
    const { id } = await swap(gm, before.version, sheet);

    const after = await read(anaId);
    expect(after.sheet.stats).toMatchObject({ body: 12, emp: 7 });
    expect(after.sheet).not.toHaveProperty('vessel');
    // O número continua fora da ficha do jogador, e o cromo do corpo não custou nada.
    expect(after.sheet.humanity).toMatchObject({ masked: true, current: 80, healable: false });
    const secret = await db.as(gm, (s) =>
      s.one<{ data: { current: number; lost: object } }>(
        `select data from public.character_secrets where character_id = $1`,
        [anaId],
      ),
    );
    expect(secret.data).toMatchObject({
      current: 85,
      lost: {},
      vessel: { name: 'Receptáculo', humanityBonus: 15 },
    });
    const hp = () =>
      db.as(gm, (s) =>
        s.one(
          `select current, max from public.character_resources where character_id = $1 and key = 'pv'`,
          [anaId],
        ),
      );
    expect(await hp()).toEqual({ current: 30, max: 50 });
    const history = (user: TestUser) =>
      db.as(user, (s) => s.query(`select id, reverted_at from public.body_transfers`));
    expect(await history(gm)).toEqual([{ id, reverted_at: null }]);
    expect(await history(ana)).toEqual([]);

    // O jogador não muda o limite por conta própria, nem gravando sem o campo.
    await save(ana, anaId, {
      ...after.sheet,
      vessel: { ...after.sheet.vessel, humanityBonus: 100 },
    });
    const { vessel: _none, ...without } = after.sheet;
    await save(ana, anaId, without);
    // O app anterior não recompõe o corpo no topo da ficha do mestre.
    await save(gm, anaId, {
      ...after.sheet,
      vessel: null,
      humanity: { current: 85, permanentLoss: 0, log: [], full: true },
      notes: 'Edição pelo app anterior',
    });
    const kept = await read(anaId);
    expect(kept.sheet).not.toHaveProperty('vessel');
    const storedBody = await db.as(gm, (s) =>
      s.one<{ bonus: number }>(
        `select (data #>> '{vessel,humanityBonus}')::int as bonus
           from public.character_secrets where character_id = $1`,
        [anaId],
      ),
    );
    expect(storedBody.bonus).toBe(15);
    // App antigo grava sem o corpo: a Humanidade continua a do corpo novo, sem cair para o limite velho.
    const still = await db.as(gm, (s) =>
      s.one<{ current: number }>(
        `select (data ->> 'current')::int as current from public.character_secrets where character_id = $1`,
        [anaId],
      ),
    );
    expect(still.current).toBe(85);

    const undo = (user: TestUser) =>
      db.as(user, (s) =>
        s.query(`select public.revert_body_transfer($1, $2, $3, 35, 35)`, [
          id,
          kept.version,
          JSON.stringify({
            ...before.sheet,
            vessel: null,
            humanity: { current: 70, permanentLoss: 0, log: [], full: true },
          }),
        ]),
      );
    await expectSqlError(undo(ana), '42501');
    await undo(gm);
    expect((await read(anaId)).sheet).not.toHaveProperty('vessel');
    const reverted = await db.as(gm, (s) =>
      s.one<{ data: object }>('select data from public.character_secrets where character_id = $1', [
        anaId,
      ]),
    );
    expect(reverted.data).not.toHaveProperty('vessel');
    expect(reverted.data).toMatchObject({ current: 70 });
    expect(await hp()).toEqual({ current: 35, max: 35 });
    await expectSqlError(undo(gm), 'CVTRN');
  });

  it('o limite de Humanidade do banco é o mesmo do módulo de regras', async () => {
    for (const humanityBonus of [0, 15, 100]) {
      const sheet = cyberpunkSheetSchema.parse({
        stats: { emp: 4 },
        humanity: { permanentLoss: 3 },
        vessel: { name: 'X', humanityBonus },
        cyberware: [{ id: 'c1', name: 'Peça', group: 'borgware', humanityLost: 5 }],
      });
      const row = await db.as(admin, (s) =>
        s.one<{ max: number }>(`select private.cp_humanity_max($1, 3, '{"c1": 5}') as max`, [
          JSON.stringify(sheet),
        ]),
      );
      expect(row.max).toBe(humanityMax(sheet));
    }
  });
});
