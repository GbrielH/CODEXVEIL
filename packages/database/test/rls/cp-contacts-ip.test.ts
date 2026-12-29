import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createDefaultCyberpunkSheet,
  improveRole,
  improveSkill,
  parseCyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { addMember } from '../support/fixtures';
import { TestDatabase, expectSqlError, type TestUser } from '../support/pglite';

let db: TestDatabase;
let gm: TestUser;
let ana: TestUser;
let bia: TestUser;
let leo: TestUser;
let outsider: TestUser;
let home: string;
let a: string;
let b: string;
let c: string;
let npc: string;
let full: string;

const character = async (owner: TestUser, name: string, campaign: string | null) =>
  (
    await db.as(owner, (s) =>
      s.one<{ id: string }>(
        `insert into public.characters(name, system_id, campaign_id, sheet)
         values ($1, 'cyberpunk-red', $2, $3) returning id`,
        [name, campaign, JSON.stringify(createDefaultCyberpunkSheet())],
      ),
    )
  ).id;

beforeAll(async () => {
  db = await TestDatabase.create();
  gm = await db.createUser('mestre-contatos');
  ana = await db.createUser('ana-contatos');
  bia = await db.createUser('bia-contatos');
  leo = await db.createUser('leo-contatos');
  outsider = await db.createUser('estranho-contatos');
  home = (
    await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.campaigns(name, system_id)
         values ('Contatos', 'cyberpunk-red') returning id`,
      ),
    )
  ).id;
  for (const player of [ana, bia, leo]) await addMember(db, home, player);
  a = await character(ana, 'Ana', home);
  b = await character(bia, 'Bia', home);
  c = await character(leo, 'Leo', home);
  full = await character(gm, 'Pessoa da ficha completa', null);
  await db.as(gm, (s) => s.query('select public.set_character_npc_campaign($1, $2)', [full, home]));
  npc = (
    await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.creatures(campaign_id, kind, name, description)
         values ($1, 'npc', 'Pessoa reservada', 'segredo da descrição') returning id`,
        [home],
      ),
    )
  ).id;
  await db.as(gm, (s) =>
    s.query(
      `update public.creature_gm_data set notes = 'nota privada', secrets = 'segredo privado'
       where creature_id = $1`,
      [npc],
    ),
  );
});

afterAll(async () => {
  await db.close();
});

interface Agenda {
  contacts: {
    id: string;
    name: string;
    line: string;
    sentBy: string | null;
  }[];
  people: { id: string; name: string }[];
}

const agenda = async (user: TestUser, id: string) =>
  (
    await db.as(user, (s) =>
      s.one<{ result: Agenda }>('select public.cp_contacts($1) as result', [id]),
    )
  ).result;

const release = (
  user: TestUser,
  source: string,
  recipients: string[],
  all = false,
  remove = false,
) =>
  db.as(user, (s) =>
    s.query(`select public.cp_release_contact($1, $2, $3, $4, $5, $6::uuid[], $7)`, [
      home,
      source,
      source === full,
      'Conserta equipamentos.',
      all,
      recipients,
      remove,
    ]),
  );

const send = (user: TestUser, from: string, to: string, contact: string) =>
  db.as(user, (s) => s.query('select public.cp_send_contact($1, $2, $3)', [from, to, contact]));

describe('Agenda particular', () => {
  it('não revela a existência de NPCs sem autorização', async () => {
    expect(JSON.stringify(await agenda(ana, a))).not.toMatch(/Pessoa|segredo|reservada/);
    await expectSqlError(agenda(ana, b), '42501');
    await expectSqlError(agenda(outsider, a), '42501');
    await expectSqlError(release(ana, npc, [a]), '42501');
    await expectSqlError(send(ana, a, b, npc), '42501');
    const panel = await db.as(ana, (s) =>
      s.one<{ data: unknown }>('select public.cp_desk($1, true) as data', [home]),
    );
    expect(panel.data).toBeNull();
    const hidden = await db.as(ana, (s) =>
      s.query('select name from public.creatures where id = $1', [npc]),
    );
    expect(hidden).toEqual([]);
  });

  it('libera para Ana, permite dois repasses e retira todas as cópias', async () => {
    await release(gm, npc, [a]);
    const first = await agenda(ana, a);
    expect(first.contacts).toHaveLength(1);
    expect(first.contacts[0]).toMatchObject({
      name: 'Pessoa reservada',
      line: 'Conserta equipamentos.',
      sentBy: null,
    });
    expect(JSON.stringify(first)).not.toMatch(/segredo|nota privada|description|stats|sheet/);
    expect((await agenda(bia, b)).contacts).toEqual([]);
    const id = first.contacts[0]!.id;
    await expectSqlError(send(bia, b, c, id), '42501');
    await expectSqlError(send(bia, a, c, id), '42501');
    await send(ana, a, b, id);
    expect((await agenda(bia, b)).contacts[0]?.sentBy).toBe('Ana');
    await send(bia, b, c, id);
    expect((await agenda(leo, c)).contacts[0]?.sentBy).toBe('Bia');
    await release(gm, npc, [], false, true);
    for (const [user, characterId] of [
      [ana, a],
      [bia, b],
      [leo, c],
    ] as const)
      expect((await agenda(user, characterId)).contacts).toEqual([]);
    await expectSqlError(send(ana, a, b, id), '42501');
  });

  it('libera a ficha completa sem entregar a ficha e preserva o contato pessoal', async () => {
    await release(gm, full, [], true);
    const data = await agenda(bia, b);
    expect(data.contacts[0]?.name).toBe('Pessoa da ficha completa');
    expect(JSON.stringify(data)).not.toMatch(/cyberware|humanity|improvementPoints|notes/);
    await send(ana, a, b, a);
    await send(bia, b, c, a);
    expect((await agenda(leo, c)).contacts).toContainEqual(
      expect.objectContaining({ name: 'Ana', sentBy: 'Bia' }),
    );
    await release(gm, full, [], false, true);
    expect((await agenda(bia, b)).contacts.map((entry) => entry.name)).toEqual(['Ana']);
  });
});

const award = (user: TestUser, awards: Record<string, number>, reason = 'Fim da sessão') =>
  db.as(user, (s) =>
    s.query('select public.cp_award_ip($1, $2::jsonb, $3)', [home, JSON.stringify(awards), reason]),
  );

const read = async (owner: TestUser, id: string) =>
  parseCyberpunkSheet(
    (
      await db.as(owner, (s) =>
        s.one<{ sheet: unknown }>('select sheet from public.characters where id = $1', [id]),
      )
    ).sheet,
  );

const save = (owner: TestUser, id: string, sheet: unknown) =>
  db.as(owner, (s) =>
    s.query('update public.characters set sheet = $2 where id = $1', [id, JSON.stringify(sheet)]),
  );

describe('PM no banco', () => {
  it('recusa crédito direto, saldo inicial forjado e concessão sem motivo', async () => {
    const sheet = await read(ana, a);
    await expectSqlError(save(ana, a, { ...sheet, improvementPoints: 999 }), '42501');
    await expectSqlError(award(ana, { [a]: 40 }), '42501');
    await expectSqlError(award(gm, { [a]: 40 }, '  '), '22023');
    await expectSqlError(
      db.as(outsider, (s) =>
        s.query(
          `insert into public.characters(name, system_id, sheet)
           values ('Forjada', 'cyberpunk-red', '{"improvementPoints":40}')`,
        ),
      ),
      '42501',
    );
    expect((await read(ana, a)).improvementPoints).toBe(0);
  });

  it('a criação por RPC não copia os PM da ficha de origem', async () => {
    const created = await db.as(outsider, (s) =>
      s.one<{ id: string }>(
        `select public.create_character(
           'Cópia', 'cyberpunk-red', null, '{"improvementPoints":750,"notes":"Origem"}'
         ) as id`,
      ),
    );
    const copy = await read(outsider, created.id);
    expect(copy.improvementPoints).toBe(0);
    expect(copy.notes).toBe('Origem');
    await expectSqlError(save(outsider, created.id, { ...copy, improvementPoints: 750 }), '42501');
  });

  it('reverte todo o lote se um destinatário for inválido', async () => {
    await expectSqlError(award(gm, { [a]: 40, [full]: 20 }), '42501');
    expect((await read(ana, a)).improvementPoints).toBe(0);
    await award(gm, { [a]: 500, [b]: 30 });
    expect((await read(ana, a)).improvementPoints).toBe(500);
    expect((await read(bia, b)).improvementPoints).toBe(30);
    const panel = await db.as(gm, (s) =>
      s.one<{ result: { history: { amount: number; reason: string }[] } }>(
        'select public.cp_desk($1, false) as result',
        [home],
      ),
    );
    expect(panel.result.history).toHaveLength(2);
    expect(panel.result.history[0]?.reason).toBe('Fim da sessão');
    for (const actor of [ana, bia, outsider]) {
      const hidden = await db.as(actor, (s) =>
        s.one<{ result: unknown }>('select public.cp_desk($1, false) as result', [home]),
      );
      expect(hidden.result).toBeNull();
    }
  });

  it('aceita a perícia comum, a dobrada e o posto pelos preços das regras', async () => {
    const before = await read(ana, a);
    await expectSqlError(save(ana, a, { ...before, improvementPoints: 499 }), '42501');
    const skill = improveSkill(before, 'handgun')!;
    await expectSqlError(save(ana, a, { ...skill, improvementPoints: 490 }), '42501');
    await save(ana, a, skill);
    expect((await read(ana, a)).improvementPoints).toBe(480);
    const doubled = improveSkill(await read(ana, a), 'autofire')!;
    await save(ana, a, doubled);
    expect((await read(ana, a)).improvementPoints).toBe(440);
    const role = improveRole(await read(ana, a), 'solo')!;
    await save(ana, a, role);
    expect((await read(ana, a)).improvementPoints).toBe(140);
    await expectSqlError(save(ana, a, before), '42501');
  });
});

describe('Catálogo protegido', () => {
  it('esconde custo e dado, aplica a perda na criação e rola a compra no banco', async () => {
    const pack = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.book_packs(system_id, book_key, name, category)
         values ('cyberpunk-red', 'cyberpunk-red', 'Livro de teste', 'core') returning id`,
      ),
    );
    await db.as(gm, async (s) => {
      await s.query(
        `insert into public.book_entries(pack_id, kind, key, name, data)
         values ($1, 'cp_cyberware', 'olho-teste', 'Olho de teste',
           '{"humanity":7,"dice":"2d6","cost":500,"group":"cyberoptics"}'),
           ($1, 'cp_role', 'solo', 'Combatente',
           '{"humanityLoss":17,"ability":"Combate","order":1}')`,
        [pack.id],
      );
      await s.query(`select public.finish_book_import($1, '{}'::jsonb)`, [pack.id]);
      await s.query(
        `update public.campaigns set character_rules = '{"sourcebooks":["cyberpunk-red"]}'
         where id = $1`,
        [home],
      );
    });
    const raw = await db.as(ana, (s) =>
      s.query(`select data from public.book_entries where pack_id = $1`, [pack.id]),
    );
    expect(raw).toEqual([]);
    const projected = await db.as(ana, (s) =>
      s.one<{ data: object }>(
        `select data from public.cp_book_rows(array[$1::uuid], array['cp_cyberware'])`,
        [pack.id],
      ),
    );
    expect(projected.data).toMatchObject({ cost: 500, costsHumanity: true });
    expect(projected.data).not.toHaveProperty('humanity');
    expect(projected.data).not.toHaveProperty('dice');
    const passages = await db.as(ana, (s) =>
      s.query(
        `select data from public.search_book_entries(
          array[$1::uuid], array['cp_cyberware'], 'olho', 6
        )`,
        [pack.id],
      ),
    );
    expect(passages).toHaveLength(1);
    expect(JSON.stringify(passages)).not.toMatch(/"humanity"|2d6/);
    const role = (user: TestUser) =>
      db.as(user, (s) =>
        s.one<{ data: object }>(
          `select data from public.cp_book_rows(array[$1::uuid], array['cp_role'])`,
          [pack.id],
        ),
      );
    expect((await role(gm)).data).toHaveProperty('humanityLoss', 17);
    expect((await role(ana)).data).toEqual({ ability: 'Combate', order: 1 });
    const page = await db.as(ana, (s) =>
      s.query<{ data: object }>(
        `select data from public.search_book_entries_page(
           array[$1::uuid], array['cp_role'], 'Combatente', 6, 0
         )`,
        [pack.id],
      ),
    );
    expect(page).toHaveLength(1);
    expect(page[0]?.data).not.toHaveProperty('humanityLoss');
    const byCost = await db.as(ana, (s) =>
      s.query(
        `select data from public.search_book_entries(
           array[$1::uuid], array['cp_role'], '17', 6
         )`,
        [pack.id],
      ),
    );
    expect(byCost).toEqual([]);

    const sheet = await read(leo, c);
    await save(leo, c, {
      ...sheet,
      cyberware: [{ id: 'c1', key: 'olho-teste', name: 'Olho de teste', humanityLost: 0 }],
    });
    const stored = await db.as(gm, (s) =>
      s.one<{ loss: number }>(
        `select (data #>> '{lost,c1}')::int as loss
         from public.character_secrets where character_id = $1`,
        [c],
      ),
    );
    expect(stored.loss).toBeGreaterThanOrEqual(2);
    expect(stored.loss).toBeLessThanOrEqual(12);
    const publicSheet = await db.as(leo, (s) =>
      s.one<{ sheet: object }>('select sheet from public.characters where id = $1', [c]),
    );
    expect(JSON.stringify(publicSheet)).not.toMatch(/humanityLost|humanityDice|2d6/);

    // A concessão do mestre usa a ficha pública, sem os números do implante.
    await award(gm, { [c]: 60 });
    const after = await db.as(gm, (s) =>
      s.one<{ loss: number }>(
        `select (data #>> '{lost,c1}')::int as loss
         from public.character_secrets where character_id = $1`,
        [c],
      ),
    );
    expect(after.loss).toBe(stored.loss);
    const awarded = await read(leo, c);
    expect(awarded.improvementPoints).toBe(60);
    expect(awarded.cyberware[0]?.costsHumanity).toBe(true);

    const { improvementPoints: _points, ...legacy } = awarded;
    await save(leo, c, legacy);
    expect((await read(leo, c)).improvementPoints).toBe(60);
  });
});
