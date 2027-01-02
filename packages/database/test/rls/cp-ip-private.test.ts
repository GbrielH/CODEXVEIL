import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createDefaultCyberpunkSheet,
  improveSkill,
  parseCyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import type { CpIpState } from '../../src/queries/cp-contacts-ip';
import { cpIpWrite, withCpIp } from '../../src/queries/cp-ip-sheet';
import { addMember } from '../support/fixtures';
import { TestDatabase, admin, anon, expectSqlError, type TestUser } from '../support/pglite';

const migration = '20270103100000_cp_ip_private.sql';

let db: TestDatabase;
let gm: TestUser;
let owner: TestUser;
let peer: TestUser;
let friend: TestUser;
let campaign: string;
let character: string;
let oldVersion: number;

const state = async (user: TestUser, id: string) =>
  (
    await db.as(user, (s) =>
      s.one<{ value: CpIpState | null }>('select public.cp_ip_state($1) as value', [id]),
    )
  ).value;

const balance = (user: TestUser, id: string) =>
  db.as(user, (s) =>
    s.query<{ balance: number }>(
      'select balance from public.character_ip where character_id = $1',
      [id],
    ),
  );

const raw = (user: TestUser, id: string) =>
  db.as(user, (s) =>
    s.one<{ sheet: Record<string, unknown>; version: number }>(
      'select sheet, version from public.characters where id = $1',
      [id],
    ),
  );

const award = (id: string, amount: number) =>
  db.as(gm, (s) =>
    s.query('select public.cp_award_ip($1, $2::jsonb, $3)', [
      campaign,
      JSON.stringify({ [id]: amount }),
      'Fim da missão',
    ]),
  );

const create = async (user: TestUser, home: string | null) =>
  (
    await db.as(user, (s) =>
      s.one<{ id: string }>(
        `select public.create_character('Teste de PM', 'cyberpunk-red', $1, $2::jsonb) as id`,
        [home, JSON.stringify(createDefaultCyberpunkSheet())],
      ),
    )
  ).id;

const write = (user: TestUser, id: string, sheet: unknown, version: number) =>
  db.as(user, (s) =>
    s.query<{ version: number }>(
      `update public.characters set sheet = $2::jsonb
       where id = $1 and version = $3 returning version`,
      [id, JSON.stringify(sheet), version],
    ),
  );

beforeAll(async () => {
  db = await TestDatabase.create({ before: migration });
  gm = await db.createUser('mestre-pm-privado');
  owner = await db.createUser('dono-pm-privado');
  peer = await db.createUser('colega-pm-privado');
  friend = await db.createUser('amigo-pm-privado');

  campaign = (
    await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.campaigns(name, system_id, party_sheets_visible)
         values ('PM privados', 'cyberpunk-red', true) returning id`,
      ),
    )
  ).id;
  await addMember(db, campaign, owner);
  await addMember(db, campaign, peer);

  character = await create(owner, campaign);
  await award(character, 137);
  const old = await raw(owner, character);
  expect(old.sheet.improvementPoints).toBe(137);
  oldVersion = old.version;

  await db.as(admin, (s) =>
    s.query(
      `insert into public.character_snapshots(character_id, name, sheet, version)
       values ($1, 'Cópia antiga', $2::jsonb, $3)`,
      [character, JSON.stringify(old.sheet), old.version],
    ),
  );

  await db.migrate(migration);
  await db.migrate(migration);
});

afterAll(async () => {
  await db.close();
});

describe('Saldo particular de PM', () => {
  it('migra uma vez e não inventa gastos, concessões ou versões extras', async () => {
    const current = await raw(owner, character);
    expect(current.version).toBe(oldVersion + 1);
    expect(current.sheet).not.toHaveProperty('improvementPoints');
    expect(current.sheet).not.toHaveProperty('ipTarget');
    expect(await balance(owner, character)).toEqual([{ balance: 137 }]);
    expect(await balance(gm, character)).toEqual([{ balance: 137 }]);

    const own = await state(owner, character);
    expect(own?.balance).toBe(137);
    expect(own?.history.map(({ amount, balance }) => [amount, balance])).toEqual([[137, 137]]);
    expect((await state(gm, character))?.balance).toBe(137);

    const copies = await db.as(owner, (s) =>
      s.query<{ sheet: object }>(
        'select sheet from public.character_snapshots where character_id = $1',
        [character],
      ),
    );
    expect(copies.length).toBeGreaterThan(0);
    expect(JSON.stringify(copies)).not.toMatch(/improvementPoints|ipTarget/);

    const archived = await db.as(admin, (s) =>
      s.query<{ points: number }>(
        `select (a.data ->> 'sheet')::integer as points
         from private.cp_ip_legacy a
         join public.character_snapshots x on x.id = a.snapshot_id
         where x.character_id = $1 and x.name = 'Cópia antiga'`,
        [character],
      ),
    );
    expect(archived).toEqual([{ points: 137 }]);
  });

  it('omite o saldo da linha inteira e das leituras do colega de campanha', async () => {
    const row = await db.as(peer, (s) =>
      s.one<{ value: { sheet: Record<string, unknown> } }>(
        'select to_jsonb(c) as value from public.characters c where c.id = $1',
        [character],
      ),
    );
    expect(row.value.sheet).not.toHaveProperty('improvementPoints');
    expect(JSON.stringify(row.value)).not.toMatch(/improvementPoints|ipTarget/);
    expect(parseCyberpunkSheet(row.value.sheet)).not.toHaveProperty('improvementPoints');

    expect(await balance(peer, character)).toEqual([]);
    expect(await state(peer, character)).toBeNull();
    expect(await state(friend, character)).toBeNull();

    const joined = await db.as(peer, (s) =>
      s.one<{ balance: number | null }>(
        `select i.balance from public.characters c
         left join public.character_ip i on i.character_id = c.id
         where c.id = $1`,
        [character],
      ),
    );
    expect(joined.balance).toBeNull();
    expect(withCpIp(row.value.sheet, null)).not.toHaveProperty('improvementPoints');

    for (const library of [false, true]) {
      const desk = await db.as(peer, (s) =>
        s.one<{ value: unknown }>('select public.cp_desk($1, $2) as value', [campaign, library]),
      );
      expect(desk.value).toBeNull();
    }

    const copies = await db.as(peer, (s) =>
      s.query('select * from public.character_snapshots where character_id = $1', [character]),
    );
    expect(copies).toEqual([]);
    const secrets = await db.as(peer, (s) =>
      s.query('select * from public.character_secrets where character_id = $1', [character]),
    );
    expect(secrets).toEqual([]);
    const hiddenCopies = await db.as(peer, (s) =>
      s.query(
        `select x.* from public.character_snapshot_secrets x
         join public.character_snapshots s on s.id = x.snapshot_id
         where s.character_id = $1`,
        [character],
      ),
    );
    expect(hiddenCopies).toEqual([]);

    await expectSqlError(
      db.as(peer, (s) => s.query('select * from private.cp_ip_history')),
      '42501',
    );
    await expectSqlError(
      db.as(peer, (s) => s.query('select * from private.cp_ip_legacy')),
      '42501',
    );
    await expectSqlError(
      db.as(peer, (s) => s.query('select * from private.cp_roster')),
      '42501',
    );
    await expectSqlError(
      db.as(anon, (s) => s.query('select * from public.character_ip')),
      '42501',
    );
  });

  it('não publica a tabela de PM no Realtime', async () => {
    const tables = await db.as(admin, (s) =>
      s.query<{ tablename: string }>(
        `select tablename from pg_publication_tables
         where pubname = 'supabase_realtime'
           and schemaname = 'public'
           and tablename in ('characters', 'character_ip')`,
      ),
    );
    expect(tables).toEqual([{ tablename: 'characters' }]);
  });

  it('compartilha a ficha com um amigo sem compartilhar os PM', async () => {
    const profile = await db.as(friend, (s) =>
      s.one<{ friend_code: string }>('select friend_code from public.profiles where id = $1', [
        friend.id,
      ]),
    );
    await db.as(owner, (s) => s.query('select public.request_friend($1)', [profile.friend_code]));
    const friendship = await db.as(friend, (s) =>
      s.one<{ id: string }>('select id from public.friendships where requester_id = $1', [
        owner.id,
      ]),
    );
    await db.as(friend, (s) => s.query('select public.accept_friend($1)', [friendship.id]));
    await db.as(owner, (s) =>
      s.query('insert into public.character_shares(character_id, user_id) values ($1, $2)', [
        character,
        friend.id,
      ]),
    );

    const visible = await raw(friend, character);
    expect(visible.sheet).not.toHaveProperty('improvementPoints');
    expect(await balance(friend, character)).toEqual([]);
    expect(await state(friend, character)).toBeNull();
  });

  it('nega escrita direta até ao dono e ao mestre', async () => {
    for (const user of [owner, gm, peer]) {
      await expectSqlError(
        db.as(user, (s) =>
          s.query('update public.character_ip set balance = 999 where character_id = $1', [
            character,
          ]),
        ),
        '42501',
      );
      await expectSqlError(
        db.as(user, (s) =>
          s.query('delete from public.character_ip where character_id = $1', [character]),
        ),
        '42501',
      );
    }
    expect(await balance(owner, character)).toEqual([{ balance: 137 }]);
  });

  it('um cliente antigo não zera o saldo nem compra um aumento por acidente', async () => {
    const player = await db.createUser('cliente-antigo-pm');
    await addMember(db, campaign, player);
    const id = await create(player, campaign);
    await award(id, 20);
    const current = await raw(player, id);

    // O app antigo lê zero. Subir perícia com esse valor é recusado.
    const skills = [{ skill: 'handgun', level: 1, specialty: '' }];
    for (const improvementPoints of [0, 200]) {
      await expectSqlError(
        write(player, id, { ...current.sheet, skills, improvementPoints }, current.version),
        '42501',
      );
    }

    // O resto da ficha continua salvando, sem mexer no saldo.
    expect(
      await write(
        player,
        id,
        { ...current.sheet, notes: 'Antigo', improvementPoints: 0 },
        current.version,
      ),
    ).toHaveLength(1);
    expect((await raw(player, id)).sheet).not.toHaveProperty('improvementPoints');
    expect((await state(player, id))?.balance).toBe(20);
    expect((await state(player, id))?.history).toHaveLength(1);
  });

  it('aceita notas do cliente antigo quando ele completa os campos padrão', async () => {
    const player = await db.createUser('pm-antigo-padroes');
    await addMember(db, campaign, player);
    const { id } = await db.as(player, (s) =>
      s.one<{ id: string }>(
        `select public.create_character('Ficha antiga', 'cyberpunk-red', $1, $2::jsonb) as id`,
        [campaign, JSON.stringify({ skills: [{ skill: 'handgun', level: 1 }] })],
      ),
    );
    await award(id, 37);
    const current = await raw(player, id);
    const sheet = parseCyberpunkSheet(current.sheet);
    expect(
      await write(
        player,
        id,
        { ...sheet, notes: 'Anotação', improvementPoints: 0 },
        current.version,
      ),
    ).toHaveLength(1);
    expect((await raw(player, id)).sheet.notes).toBe('Anotação');
    expect((await state(player, id))?.balance).toBe(37);
    expect((await state(player, id))?.history).toHaveLength(1);
  });

  it('impede evolução avulsa pelo cliente antigo mesmo com saldo zero', async () => {
    const player = await db.createUser('pm-antigo-avulso');
    const id = await create(player, null);
    const current = await raw(player, id);
    const sheet = {
      ...current.sheet,
      improvementPoints: 0,
      skills: [{ skill: 'handgun', level: 1, specialty: '' }],
    };
    await expectSqlError(write(player, id, sheet, current.version), '42501');
    expect((await state(player, id))?.pending).toEqual([]);
    expect(await write(player, id, cpIpWrite(sheet), current.version)).toHaveLength(1);
    expect((await state(player, id))?.pending).toHaveLength(1);
    expect((await state(player, id))?.balance).toBe(0);
  });

  it('cobra até o último ponto uma vez e rejeita a segunda gravação da mesma versão', async () => {
    const player = await db.createUser('gasto-final-pm');
    await addMember(db, campaign, player);
    const id = await create(player, campaign);
    const initial = await raw(player, id);
    await award(id, 20);
    const current = await raw(player, id);
    expect(current.version).toBe(initial.version + 1);

    const sheet = parseCyberpunkSheet(withCpIp(current.sheet, { balance: 20 }));
    const next = improveSkill(sheet, 'handgun');
    expect(next?.improvementPoints).toBe(0);
    const payload = cpIpWrite(next);

    expect(await write(player, id, payload, current.version)).toHaveLength(1);
    expect(await write(player, id, payload, current.version)).toEqual([]);
    const result = await state(player, id);
    expect(result?.balance).toBe(0);
    expect(result?.history.map(({ amount, balance }) => [amount, balance])).toEqual([
      [-20, 0],
      [20, 20],
    ]);

    const publicRow = await raw(peer, id);
    expect(publicRow.sheet).not.toHaveProperty('improvementPoints');
    expect(publicRow.sheet).not.toHaveProperty('ipTarget');
    expect(await balance(peer, id)).toEqual([]);
  });

  it('mantém os PM do dono avulso e encerra o acesso do antigo mestre', async () => {
    const player = await db.createUser('avulso-pm');
    await addMember(db, campaign, player);
    const id = await create(player, campaign);
    await award(id, 83);
    await db.as(player, (s) => s.query('select public.set_character_campaign($1, null)', [id]));
    expect(await balance(player, id)).toEqual([{ balance: 83 }]);
    expect((await state(player, id))?.balance).toBe(83);
    expect(await balance(gm, id)).toEqual([]);
    expect(await state(gm, id)).toBeNull();

    const desk = await db.as(gm, (s) =>
      s.one<{ value: { people: { id: string }[] } }>('select public.cp_desk($1, false) as value', [
        campaign,
      ]),
    );
    expect(desk.value.people.some((entry) => entry.id === id)).toBe(false);
  });

  it('mantém a Biblioteca fora da lista de concessão e da leitura dos jogadores', async () => {
    const id = await create(gm, null);
    await db.as(gm, (s) =>
      s.query('select public.set_character_npc_campaign($1, $2)', [id, campaign]),
    );
    expect(await balance(gm, id)).toEqual([{ balance: 0 }]);
    expect((await state(gm, id))?.awardCampaignId).toBeNull();
    expect(await balance(peer, id)).toEqual([]);
    expect(await state(peer, id)).toBeNull();
    await expectSqlError(award(id, 50), '42501');
  });
});
