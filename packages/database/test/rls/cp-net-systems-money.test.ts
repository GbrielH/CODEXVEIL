import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember } from '../support/fixtures';
import { TestDatabase, anon, expectSqlError, type Actor, type TestUser } from '../support/pglite';

let db: TestDatabase;
let gm: TestUser;
let player: TestUser;
let other: TestUser;
let stranger: TestUser;
let campaignId: string;

const campaign = (owner: TestUser, system: string) =>
  db.as(owner, (s) =>
    s.one<{ id: string }>(
      `insert into public.campaigns (name, system_id) values ('Mesa', $1) returning id`,
      [system],
    ),
  );

beforeAll(async () => {
  db = await TestDatabase.create();
  gm = await db.createUser('mestre-net');
  player = await db.createUser('jogador-net');
  other = await db.createUser('colega-net');
  stranger = await db.createUser('estranho-net');
  campaignId = (await campaign(gm, 'cyberpunk-red')).id;
  await addMember(db, campaignId, player);
  await addMember(db, campaignId, other);
});
afterAll(async () => {
  await db.close();
});

describe('sistemas NET da Biblioteca', () => {
  const create = (who: Actor, campaignTo = campaignId) =>
    db.as(who, (s) =>
      s.one<{ id: string; version: number }>(
        `insert into public.cp_net_systems (campaign_id, name, data)
         values ($1, 'Cofre', '{"notes":"senha do gerente"}') returning id, version`,
        [campaignTo],
      ),
    );

  it('só o mestre da campanha lê, cria, muda e apaga', async () => {
    const { id, version } = await create(gm);
    expect(version).toBe(1);
    const read = (who: Actor) =>
      db.as(who, (s) => s.query(`select data from public.cp_net_systems where id = $1`, [id]));
    expect(await read(gm)).toHaveLength(1);
    expect(await read(player)).toEqual([]);
    expect(await read(stranger)).toEqual([]);
    await expectSqlError(read(anon), '42501');

    await expectSqlError(create(player), '42501');
    await expectSqlError(create(stranger), '42501');
    const change = (who: Actor) =>
      db.as(who, (s) =>
        s.query<{ version: number }>(
          `update public.cp_net_systems set name = 'Cofre 2' where id = $1 returning version`,
          [id],
        ),
      );
    expect(await change(player)).toEqual([]);
    expect(await change(gm)).toEqual([{ version: 2 }]);
    const erase = (who: Actor) =>
      db.as(who, (s) =>
        s.query(`delete from public.cp_net_systems where id = $1 returning id`, [id]),
      );
    expect(await erase(player)).toEqual([]);
    expect(await erase(gm)).toHaveLength(1);
  });

  it('só em campanha de Cyberpunk RED, e sem trocar de campanha', async () => {
    const dnd = await campaign(gm, 'dnd5e');
    await expectSqlError(create(gm, dnd.id), '22023');
    const { id } = await create(gm);
    await expectSqlError(
      db.as(gm, (s) =>
        s.query(`update public.cp_net_systems set campaign_id = $2 where id = $1`, [id, dnd.id]),
      ),
      '42501',
    );
  });

  it('não vai ao Realtime, e a chave de API precisa da permissão Biblioteca para escrever', async () => {
    const published = await db.pg.query(
      `select 1 from pg_publication_tables where tablename = 'cp_net_systems'`,
    );
    expect(published.rows).toEqual([]);
    const scopes = await db.pg.query<{ read: string; write: string; money: string }>(
      `select public.api_scope_for('GET', '/cp_net_systems') as read,
         public.api_scope_for('POST', '/cp_net_systems') as write,
         public.api_scope_for('POST', '/rpc/cp_move_money') as money`,
    );
    expect(scopes.rows[0]).toEqual({ read: 'ler', write: 'biblioteca', money: 'personagens' });
  });
});

interface Humanity {
  current: number;
  healable?: boolean;
  maxOverride?: number | null;
}
interface Sheet {
  money?: number;
  moneyNote?: unknown;
  humanity: Humanity & Record<string, unknown>;
  [key: string]: unknown;
}
const base = (values: Record<string, unknown> = {}) => ({
  stats: { emp: 5 },
  money: 500,
  humanity: { current: 50, permanentLoss: 0, log: [] },
  cyberware: [
    { id: 'link', key: 'link-neural', group: 'neuralware', humanityLost: 1 },
    { id: 'olhos', key: 'lentes', group: 'fashionware', humanityLost: 0 },
    { id: 'plugs', key: 'plugs', group: 'neuralware', humanityLost: 1 },
  ],
  ...values,
});
const character = (owner: TestUser, sheet: unknown = base()) =>
  db.as(owner, async (s) => {
    await s.query(`delete from public.characters where owner_id = auth.uid()`);
    return (
      await s.one<{ id: string }>(
        `insert into public.characters (name, system_id, campaign_id, sheet)
         values ('Teste', 'cyberpunk-red', $1, $2) returning id`,
        [campaignId, JSON.stringify(sheet)],
      )
    ).id;
  });
const sheetOf = async (who: Actor, id: string) =>
  (
    await db.as(who, (s) =>
      s.one<{ sheet: Sheet }>(`select sheet from public.characters where id = $1`, [id]),
    )
  ).sheet;
const save = (who: Actor, id: string, sheet: unknown) =>
  db.as(who, (s) =>
    s.query(`update public.characters set sheet = $2 where id = $1`, [id, JSON.stringify(sheet)]),
  );
const secretOf = async (who: Actor, id: string) =>
  (
    await db.as(who, (s) =>
      s.query<{ data: Record<string, unknown> }>(
        `select data from public.character_secrets where character_id = $1`,
        [id],
      ),
    )
  )[0]?.data;

describe('Humanidade máxima manual', () => {
  const full = (values: Record<string, unknown>) => ({
    ...base(),
    humanity: { current: 50, permanentLoss: 0, log: [], full: true, ...values },
  });

  it('EMP 5 com dois implantes que custaram Humanidade e um de graça: teto 46', async () => {
    const id = await character(player);
    expect(await secretOf(gm, id)).toMatchObject({ current: 46 });
  });

  it('vale no lugar da conta, só o mestre lê e nada dela chega ao jogador', async () => {
    const id = await character(player);
    await save(gm, id, full({ maxOverride: 41 }));
    expect(await secretOf(gm, id)).toMatchObject({ current: 41, maxOverride: 41 });
    expect(await secretOf(player, id)).toBeUndefined();
    expect(await secretOf(other, id)).toBeUndefined();
    const seen = await sheetOf(player, id);
    expect(seen.humanity).toMatchObject({ current: 40, masked: true, healable: false });
    expect(JSON.stringify(seen)).not.toMatch(/maxOverride|41/);
    const copies = await db.as(player, (s) =>
      s.query(`select sheet from public.character_snapshots where character_id = $1`, [id]),
    );
    expect(JSON.stringify(copies)).not.toMatch(/maxOverride/);
  });

  it('o jogador não escreve; site anterior (sem o campo) não apaga; null volta ao cálculo', async () => {
    const id = await character(player);
    await save(gm, id, full({ maxOverride: 41 }));
    const seen = await sheetOf(player, id);
    await save(player, id, {
      ...seen,
      humanity: { ...seen.humanity, full: true, maxOverride: 200 },
    });
    expect(await secretOf(gm, id)).toMatchObject({ maxOverride: 41 });
    await save(gm, id, full({ current: 41 }));
    expect(await secretOf(gm, id)).toMatchObject({ maxOverride: 41 });
    await save(gm, id, full({ current: 50, maxOverride: null }));
    expect(await secretOf(gm, id)).not.toHaveProperty('maxOverride');
    expect(await secretOf(gm, id)).toMatchObject({ current: 46 });
  });

  it('a terapia do jogador para na máxima manual', async () => {
    const id = await character(player);
    await save(gm, id, full({ current: 40, maxOverride: 41 }));
    const seen = await sheetOf(player, id);
    expect(seen.humanity.healable).toBe(true);
    await save(player, id, { ...seen, humanity: { ...seen.humanity, therapy: 'extrema' } });
    expect(await secretOf(gm, id)).toMatchObject({ current: 41 });
  });

  it('jogador não cria a ficha com máxima manual', async () => {
    const id = await character(player, base({ humanity: { current: 50, maxOverride: 200 } }));
    expect(await secretOf(gm, id)).not.toHaveProperty('maxOverride');
  });
});

describe('edinhos', () => {
  const move = (who: Actor, id: string, amount: number, text: string, debt = false) =>
    db.as(who, (s) =>
      s.one<{ result: { money: number; version: number } }>(
        `select public.cp_move_money($1, $2, $3, $4) as result`,
        [id, amount, text, debt],
      ),
    );
  const log = (who: Actor, id: string) =>
    db.as(who, (s) =>
      s.query(
        `select amount, balance, description, by_gm from public.character_money_log
         where character_id = $1 and resource_key = 'eb' order by created_at, amount desc`,
        [id],
      ),
    );

  it('mestre envia e retira; o jogador vê a mesma linha; colega e estranho não mexem', async () => {
    const id = await character(player);
    expect((await move(gm, id, 200, 'Pagamento do trabalho')).result.money).toBe(700);
    expect((await move(player, id, -50, ' Almoço\nna rua ')).result.money).toBe(650);
    expect(await log(player, id)).toEqual([
      { amount: 200, balance: 700, description: 'Pagamento do trabalho', by_gm: true },
      { amount: -50, balance: 650, description: 'Almoço na rua', by_gm: false },
    ]);
    await expectSqlError(move(other, id, 10, 'Presente'), '42501');
    await expectSqlError(move(stranger, id, 10, 'Presente'), '42501');
    expect(await log(stranger, id)).toEqual([]);
    expect(await sheetOf(player, id)).not.toHaveProperty('moneyNote');
  });

  it('sem descrição, sem valor ou sem saldo nada muda; a dívida só com aviso aceito', async () => {
    const id = await character(player);
    await expectSqlError(move(gm, id, 10, '   '), '22023');
    await expectSqlError(move(gm, id, 0, 'Nada'), '22023');
    await expectSqlError(move(gm, id, -501, 'Multa'), 'CVTRN');
    expect((await sheetOf(gm, id)).money).toBe(500);
    expect(await log(gm, id)).toEqual([]);
    expect((await move(gm, id, -501, 'Multa', true)).result.money).toBe(-1);
  });

  it('gravação da ficha registra com a descrição dela, e sem descrição também registra', async () => {
    const id = await character(player);
    const sheet = await sheetOf(player, id);
    await save(player, id, {
      ...sheet,
      money: 450,
      moneyNote: { text: 'Compra: Sword', amount: -50 },
    });
    // Descrição velha que sobrou na ficha (valor diferente) não vale para outra mudança.
    await save(player, id, {
      ...sheet,
      money: 440,
      moneyNote: { text: 'Compra: Sword', amount: -50 },
    });
    await save(player, id, { ...sheet, money: 440, notes: 'outra coisa' });
    expect(await log(player, id)).toEqual([
      { amount: -50, balance: 450, description: 'Compra: Sword', by_gm: false },
      { amount: -10, balance: 440, description: 'Mudança na ficha, sem descrição', by_gm: false },
    ]);
  });

  it('envio do mestre com a ficha aberta: a gravação antiga do jogador não passa por cima', async () => {
    const id = await character(player);
    const { version } = await db.as(player, (s) =>
      s.one<{ version: number }>(`select version from public.characters where id = $1`, [id]),
    );
    await move(gm, id, 100, 'Bônus');
    const stale = await db.as(player, (s) =>
      s.query(
        `update public.characters set sheet = sheet || '{"money":1}' where id = $1 and version = $2 returning id`,
        [id, version],
      ),
    );
    expect(stale).toEqual([]);
    expect((await sheetOf(player, id)).money).toBe(600);
  });
});
