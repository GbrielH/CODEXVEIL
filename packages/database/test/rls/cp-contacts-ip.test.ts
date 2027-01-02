import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  changeOrigin,
  createDefaultCyberpunkSheet,
  improveRole,
  improveSkill,
  parseCyberpunkSheet,
  revertBody,
  skillValue,
  transferBody,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { cpIpPlan, cpPendingIpLabel, type CpIpState } from '../../src/queries/cp-contacts-ip';
import { cpIpWrite, withCpIp } from '../../src/queries/cp-ip-sheet';
import { addMember } from '../support/fixtures';
import { TestDatabase, anon, expectSqlError, type TestUser } from '../support/pglite';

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

const read = async (owner: TestUser, id: string) => {
  const row = await db.as(owner, (s) =>
    s.one<{ sheet: unknown; balance: number | null }>(
      `select c.sheet, i.balance from public.characters c
       left join public.character_ip i on i.character_id = c.id
       where c.id = $1`,
      [id],
    ),
  );
  const account = row.balance === null ? null : { balance: row.balance };
  return parseCyberpunkSheet(withCpIp(row.sheet, account));
};

const save = (owner: TestUser, id: string, sheet: unknown) =>
  db.as(owner, (s) =>
    s.query('update public.characters set sheet = $2 where id = $1', [
      id,
      JSON.stringify(cpIpWrite(sheet)),
    ]),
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

describe('Evolução protegida no banco', () => {
  const playerSheet = async (initial: object = createDefaultCyberpunkSheet()) => {
    const player = await db.createUser('Jogador de evolução');
    await addMember(db, home, player);
    const { id } = await db.as(player, (s) =>
      s.one<{ id: string }>(
        `select public.create_character('Evolução', 'cyberpunk-red', $1, $2::jsonb) as id`,
        [home, JSON.stringify(initial)],
      ),
    );
    return { player, id };
  };

  const link = (user: TestUser, id: string, campaign: string | null) =>
    db.as(user, (s) => s.query('select public.set_character_campaign($1, $2)', [id, campaign]));

  const version = async (user: TestUser, id: string) =>
    (
      await db.as(user, (s) =>
        s.one<{ version: number }>('select version from public.characters where id = $1', [id]),
      )
    ).version;

  const progress = async (user: TestUser, id: string) =>
    (
      await db.as(user, (s) =>
        s.one<{ result: CpIpState | null }>('select public.cp_ip_state($1) as result', [id]),
      )
    ).result;

  const undo = (user: TestUser, id: string, expected: number, slot: string) =>
    db.as(user, (s) =>
      s.one<{ version: number }>('select public.cp_undo_ip($1, $2, $3) as version', [
        id,
        expected,
        slot,
      ]),
    );

  it('lista os limites reais e desfaz por posição, mesmo depois de reordenar', async () => {
    const { player, id } = await playerSheet({
      skills: [
        { skill: 'handgun', level: 2 },
        { skill: 'science', specialty: 'Física', level: 1 },
      ],
    });
    await award(gm, { [id]: 15 });
    await link(player, id, null);
    const initial = await read(player, id);
    const free = {
      ...initial,
      notes: 'Conservar esta anotação',
      skills: [
        { skill: 'handgun', level: 5 },
        { skill: 'science', specialty: 'Física', level: 3 },
        { skill: 'autofire', level: 2 },
      ],
      roles: [
        { role: 'solo', rank: 6 },
        { role: 'fixer', rank: 1 },
      ],
    };
    await save(player, id, free);
    await save(player, id, {
      ...free,
      skills: [
        { skill: 'autofire', level: 2 },
        { skill: 'science', specialty: 'Química', level: 3 },
        { skill: 'handgun', level: 5 },
      ],
    });

    const state = (await progress(player, id))!;
    expect(state.loose).toBe(true);
    expect(state.awardCampaignId).toBeNull();
    expect(state.pending).toHaveLength(5);
    expect(state.pending).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ slot: 'r1', before: 4, after: 6, remove: false }),
        expect.objectContaining({ slot: 'r2', before: 0, after: 1, remove: true }),
        expect.objectContaining({ slot: 's1', before: 0, after: 2, remove: true }),
        expect.objectContaining({
          slot: 's2',
          before: 1,
          after: 3,
          specialty: 'Química',
          remove: false,
        }),
        expect.objectContaining({ slot: 's3', before: 2, after: 5, remove: false }),
      ]),
    );
    expect(cpPendingIpLabel(state.pending.find((item) => item.slot === 's2')!)).toContain(
      'Química',
    );
    expect(await progress(outsider, id)).toBeNull();
    expect(await progress(gm, id)).toBeNull();
    await expectSqlError(undo(outsider, id, state.version, '*'), '42501');
    await expectSqlError(undo(gm, id, state.version, '*'), '42501');
    await expectSqlError(undo(player, id, state.version, 's99'), '22023');
    await expectSqlError(link(player, id, home), '42501');

    const result = await undo(player, id, state.version, 's1');
    expect(result.version).toBe(state.version + 1);
    await expectSqlError(undo(player, id, state.version, '*'), '40001');
    const remaining = (await progress(player, id))!;
    expect(remaining.pending).toHaveLength(4);
    expect(remaining.pending).toContainEqual(
      expect.objectContaining({ slot: 's1', code: 'science', before: 1 }),
    );
    expect(remaining.pending).toContainEqual(
      expect.objectContaining({ slot: 's2', code: 'handgun', before: 2 }),
    );
    await expectSqlError(link(player, id, home), '42501');

    await undo(player, id, remaining.version, '*');
    const restored = await read(player, id);
    expect(restored.skills).toEqual([
      { skill: 'science', specialty: 'Química', level: 1 },
      { skill: 'handgun', specialty: '', level: 2 },
    ]);
    expect(restored.roles).toEqual([{ role: 'solo', rank: 4 }]);
    expect(restored.improvementPoints).toBe(15);
    expect(restored.notes).toBe('Conservar esta anotação');
    const done = (await progress(player, id))!;
    expect(done.pending).toEqual([]);
    expect(done.history).toHaveLength(1);
    await expectSqlError(undo(player, id, done.version, '*'), '22023');
    await link(player, id, home);
    expect((await read(player, id)).improvementPoints).toBe(15);
  });

  it('mantém a perícia inicial em zero e remove a criada sem PM', async () => {
    const { player, id } = await playerSheet({
      skills: [{ skill: 'handgun', level: 0 }],
    });
    await link(player, id, null);
    const initial = await read(player, id);
    await save(player, id, {
      ...initial,
      skills: [
        { skill: 'handgun', level: 1 },
        { skill: 'autofire', level: 1 },
      ],
    });
    const state = (await progress(player, id))!;
    expect(state.pending).toContainEqual(
      expect.objectContaining({ code: 'handgun', before: 0, remove: false }),
    );
    expect(state.pending).toContainEqual(
      expect.objectContaining({ code: 'autofire', before: 0, remove: true }),
    );
    await undo(player, id, state.version, '*');
    expect((await read(player, id)).skills).toEqual(initial.skills);
  });

  it('registra só gastos válidos e protege o histórico do personagem', async () => {
    const { player, id } = await playerSheet();
    await award(gm, { [id]: 500 }, 'Fim da missão');
    const initial = await read(player, id);
    const skill = improveSkill(initial, 'handgun')!;
    await expectSqlError(save(player, id, { ...skill, improvementPoints: 481 }), '42501');
    expect((await progress(player, id))!.history).toHaveLength(1);

    await save(player, id, skill);
    const doubled = improveSkill(await read(player, id), 'autofire')!;
    await save(player, id, doubled);
    const role = improveRole(await read(player, id), 'solo')!;
    await save(player, id, role);
    const state = (await progress(player, id))!;
    expect(state.awardCampaignId).toBeNull();
    expect(state.history.map(({ amount, balance }) => [amount, balance])).toEqual([
      [-300, 140],
      [-40, 440],
      [-20, 480],
      [500, 500],
    ]);
    expect(state.history[0]?.reason).toContain('solo');
    expect(state.history[0]?.reason).toContain('4 → 5');
    expect(state.history[1]?.reason).toContain('autofire');
    expect(state.history[2]?.reason).toContain('handgun');
    expect(state.history.every((entry) => Number.isFinite(Date.parse(entry.at)))).toBe(true);
    expect(JSON.stringify(state)).not.toContain('humanity');
    expect(await progress(bia, id)).toBeNull();
    expect(await progress(outsider, id)).toBeNull();
    const manager = (await progress(gm, id))!;
    expect(manager.awardCampaignId).toBe(home);
    expect(manager.history).toEqual(state.history);
    await expectSqlError(undo(player, id, state.version, '*'), '42501');

    const desk = await db.as(gm, (s) =>
      s.one<{ result: { history: CpIpState['history'] } }>(
        'select public.cp_desk($1, false) as result',
        [home],
      ),
    );
    for (const entry of state.history) {
      expect(desk.result.history).toContainEqual(entry);
    }

    await expectSqlError(
      db.as(player, (s) =>
        s.query(
          `insert into private.cp_ip_history
             (campaign_id, character_id, author_id, amount, balance, reason, previous_version)
           values ($1, $2, $3, -1, 139, 'Forjado', 99999)`,
          [home, id, player.id],
        ),
      ),
      '42501',
    );
    await expectSqlError(
      db.as(player, (s) => s.query('select * from private.cp_unpaid_progress')),
      '42501',
    );
    expect((await progress(player, id))!.history).toHaveLength(4);
  });

  it('cobra com saldo fora da campanha e não expõe o gasto avulso ao mestre', async () => {
    const { player, id } = await playerSheet();
    await award(gm, { [id]: 100 });
    await link(player, id, null);
    const initial = await read(player, id);
    const state = (await progress(player, id))!;
    const paid = cpIpPlan(initial, state, { skill: 'autofire', specialty: '' });
    expect(paid.preview).toContain('Custa 40 PM, você tem 100 e fica com 60');
    expect(paid.warning).toBe('');
    expect(paid.next?.improvementPoints).toBe(60);
    await save(player, id, paid.next!);
    const after = (await progress(player, id))!;
    expect(after.pending).toEqual([]);
    expect(after.history[0]).toMatchObject({ amount: -40, balance: 60 });
    await link(player, id, home);
    expect((await progress(gm, id))!.history).toHaveLength(1);
    expect((await progress(player, id))!.history).toHaveLength(2);
  });

  it('permite a simulação avulsa e nunca gasta PM num aumento já pendente', async () => {
    const { player, id } = await playerSheet();
    const linked = (await progress(player, id))!;
    const initial = await read(player, id);
    expect(cpIpPlan(initial, linked, { role: 'solo' }).next).toBeNull();
    await link(player, id, null);
    const loose = (await progress(player, id))!;
    const freeRole = cpIpPlan(initial, loose, { role: 'solo' });
    expect(freeRole.warning).toContain('4 → 5');
    expect(freeRole.next?.improvementPoints).toBe(0);
    await save(player, id, freeRole.next!);
    const changed = (await progress(player, id))!;
    expect(changed.pending).toContainEqual(
      expect.objectContaining({ code: 'solo', before: 4, after: 5 }),
    );
    expect(changed.history).toEqual([]);
    await undo(player, id, changed.version, '*');
    await link(player, id, home);
    await award(gm, { [id]: 500 });
    await link(player, id, null);
    const sheet = await read(player, id);
    await save(player, id, {
      ...sheet,
      skills: [{ skill: 'handgun', level: 1 }],
    });
    const pending = (await progress(player, id))!;
    const current = await read(player, id);
    expect(cpIpPlan(current, pending, { skill: 'handgun', specialty: '' }).next).toBeNull();
    await expectSqlError(save(player, id, improveSkill(current, 'handgun')!), '42501');
    expect((await read(player, id)).improvementPoints).toBe(500);
    expect((await progress(player, id))!.history).toHaveLength(1);
  });

  it('não apaga o trabalho feito depois de abrir a confirmação', async () => {
    const { player, id } = await playerSheet();
    await link(player, id, null);
    const initial = await read(player, id);
    await save(player, id, { ...initial, skills: [{ skill: 'handgun', level: 2 }] });
    const state = (await progress(player, id))!;
    await save(player, id, { ...(await read(player, id)), notes: 'Mudança em outra tela' });
    await expectSqlError(undo(player, id, state.version, '*'), '40001');
    const fresh = await read(player, id);
    expect(fresh.notes).toBe('Mudança em outra tela');
    expect(fresh.skills[0]?.level).toBe(2);
    expect((await progress(player, id))!.pending).toHaveLength(1);
  });

  it('aceita a criação e recusa aumentos diretos, inclusive com saldo suficiente', async () => {
    const { player, id } = await playerSheet({
      skills: [{ skill: 'handgun', level: 3 }],
      roles: [{ role: 'solo', rank: 4 }],
    });
    await award(gm, { [id]: 800 });
    const sheet = await read(player, id);
    expect(sheet.skills[0]?.level).toBe(3);
    expect(sheet.roles[0]?.rank).toBe(4);

    const attempts = [
      { skills: [{ skill: 'handgun', level: 4 }] },
      { skills: [{ skill: 'handgun', level: 10 }] },
      { skills: [...sheet.skills, { skill: 'autofire', level: 1 }] },
      { roles: [{ role: 'solo', rank: 5 }] },
      { roles: [...sheet.roles, { role: 'fixer', rank: 1 }] },
      { roles: [{ role: 'tech', rank: 4 }] },
      { skills: [{ skill: 'autofire', level: 3 }] },
    ];
    for (const patch of attempts) {
      const message = await expectSqlError(save(player, id, { ...sheet, ...patch }), '42501');
      expect(message).toContain('PM');
    }
    expect((await read(player, id)).improvementPoints).toBe(800);
    expect((await read(player, id)).skills).toEqual(sheet.skills);
  });

  it('cobra o próximo nível e o posto novo pelos preços da tela', async () => {
    const { player, id } = await playerSheet({
      skills: [{ skill: 'handgun', level: 3 }],
      roles: [{ role: 'solo', rank: 4 }],
    });
    await award(gm, { [id]: 500 });
    const sheet = await read(player, id);
    const next = improveSkill(sheet, 'handgun')!;
    expect(next.improvementPoints).toBe(420);
    for (const points of [421, 419, 400]) {
      await expectSqlError(save(player, id, { ...next, improvementPoints: points }), '42501');
    }
    await expectSqlError(
      save(player, id, { ...next, skills: [{ skill: 'handgun', level: 5 }] }),
      '42501',
    );
    await expectSqlError(
      save(player, id, { ...next, roles: [{ role: 'solo', rank: 5 }] }),
      '42501',
    );
    await save(player, id, next);

    const role = improveRole(await read(player, id), 'fixer')!;
    expect(role.improvementPoints).toBe(360);
    await save(player, id, role);
    const stored = await read(player, id);
    expect(stored.roles.at(-1)).toEqual({ role: 'fixer', rank: 1 });
    await expectSqlError(
      save(player, id, {
        ...stored,
        roles: [...stored.roles, { role: 'tech', rank: 1 }],
        improvementPoints: 300,
      }),
      '42501',
    );
    expect((await read(player, id)).improvementPoints).toBe(360);
  });

  it('permite baixar, anotar e reordenar sem dar crédito para subir de novo', async () => {
    const { player, id } = await playerSheet({
      skills: [
        { skill: 'handgun', level: 5 },
        { skill: 'autofire', level: 2 },
      ],
      roles: [{ role: 'solo', rank: 5 }],
    });
    const sheet = await read(player, id);
    const lower = {
      ...sheet,
      notes: 'Treino interrompido',
      skills: [
        { skill: 'autofire', level: 2 },
        { skill: 'handgun', level: 4 },
        { skill: 'tracking', level: 0 },
      ],
      roles: [{ role: 'solo', rank: 4 }],
    };
    await save(player, id, lower);
    expect((await read(player, id)).notes).toBe('Treino interrompido');
    await expectSqlError(save(player, id, { ...lower, skills: sheet.skills }), '42501');
    await expectSqlError(save(player, id, { ...lower, roles: sheet.roles }), '42501');
    await expectSqlError(
      save(player, id, {
        ...lower,
        skills: [
          { skill: 'handgun', level: 1 },
          { skill: 'autofire', level: 3 },
        ],
      }),
      '42501',
    );
    await save(player, id, { ...lower, skills: [] });
    await expectSqlError(save(player, id, lower), '42501');
    expect((await read(player, id)).improvementPoints).toBe(0);
  });

  it('distingue correção de especialidade, duplicação e aumento disfarçado', async () => {
    const { player, id } = await playerSheet({
      skills: [
        { skill: 'science', specialty: 'Fisica', level: 4 },
        { skill: 'science', specialty: 'Química', level: 2 },
      ],
    });
    const sheet = await read(player, id);
    const corrected = {
      ...sheet,
      skills: [
        { skill: 'science', specialty: 'Química', level: 2 },
        { skill: 'science', specialty: 'Física', level: 4 },
      ],
    };
    await save(player, id, corrected);
    await expectSqlError(
      save(player, id, {
        ...corrected,
        skills: [...corrected.skills, { skill: 'science', specialty: 'Física', level: 4 }],
      }),
      '42501',
    );
    await expectSqlError(
      save(player, id, {
        ...corrected,
        skills: [
          { skill: 'science', specialty: 'Física', level: 2 },
          { skill: 'science', specialty: 'Química', level: 4 },
        ],
      }),
      '42501',
    );
    await expectSqlError(
      save(player, id, {
        ...corrected,
        skills: [{ skill: 'science', specialty: 'Química', level: 4 }],
      }),
      '42501',
    );

    await award(gm, { [id]: 100 });
    const learned = improveSkill(await read(player, id), 'science', 'Biologia')!;
    await save(player, id, learned);
    expect((await read(player, id)).improvementPoints).toBe(80);
  });

  it('troca o idioma de origem sem criar níveis gratuitos', async () => {
    const cultures = [
      { region: 'América Central/Sul', languages: ['Espanhol'] },
      { region: 'Leste da Ásia', languages: ['Japonês', 'Coreano'] },
    ];
    const initial = changeOrigin(
      createDefaultCyberpunkSheet(),
      cultures,
      'América Central/Sul',
      'Espanhol',
    );
    const { player, id } = await playerSheet(initial);
    const moved = changeOrigin(await read(player, id), cultures, 'Leste da Ásia', 'Coreano');
    await save(player, id, moved);
    expect((await read(player, id)).skills).toContainEqual({
      skill: 'language',
      specialty: 'Coreano',
      level: 4,
    });

    const lower = {
      ...moved,
      skills: [{ skill: 'language', specialty: 'Coreano', level: 2 }],
    };
    await save(player, id, lower);
    const raised = changeOrigin(await read(player, id), cultures, 'Leste da Ásia', 'Japonês');
    await expectSqlError(save(player, id, raised), '42501');

    await save(player, id, { ...lower, skills: [] });
    const added = changeOrigin(await read(player, id), cultures, 'Leste da Ásia', 'Coreano');
    await expectSqlError(save(player, id, added), '42501');
    await save(gm, id, added);
    expect((await read(player, id)).skills[0]?.level).toBe(4);
  });

  it('preserva os campos omitidos e entende os padrões da ficha antiga', async () => {
    const { player, id } = await playerSheet({
      roles: [{ role: 'solo' }],
      skills: [{ skill: 'handgun', level: 2 }],
    });
    await award(gm, { [id]: 100 });
    await save(player, id, { notes: 'Salvo pelo app anterior' });
    const sheet = await read(player, id);
    expect(sheet.improvementPoints).toBe(100);
    expect(sheet.roles).toEqual([{ role: 'solo', rank: 4 }]);
    expect(sheet.skills).toEqual([{ skill: 'handgun', level: 2, specialty: '' }]);

    await save(player, id, improveSkill(sheet, 'handgun')!);
    expect((await read(player, id)).improvementPoints).toBe(40);
    await expectSqlError(save(player, id, { skills: [{ skill: 'handgun', level: 4 }] }), '42501');
    await save(player, id, { roles: [{ role: 'solo', rank: 2 }] });
    await expectSqlError(save(player, id, { roles: [{ role: 'solo' }] }), '42501');
    expect((await read(player, id)).roles[0]?.rank).toBe(2);
  });

  it('recusa listas e níveis inválidos que poderiam esconder um ganho', async () => {
    const { player, id } = await playerSheet();
    const sheet = await read(player, id);
    for (const patch of [
      { skills: null },
      { skills: {} },
      { skills: [{ skill: 'handgun', level: '8' }] },
      { skills: [{ skill: 'handgun', level: -1 }] },
      { skills: [{ skill: 'handgun', level: 1.5 }] },
      { skills: [{ skill: 'handgun', level: 11 }] },
      { roles: [] },
      { roles: [{ role: 'solo', rank: null }] },
      { roles: [{ role: 'solo', rank: 0 }] },
      { roles: [...sheet.roles, { role: 'solo', rank: 4 }] },
    ]) {
      await expectSqlError(save(player, id, { ...sheet, ...patch }), '42501');
    }
    expect((await read(player, id)).roles).toEqual(sheet.roles);
  });

  it('deixa o mestre ajustar a ficha e o NPC sem conceder PM diretamente', async () => {
    const { player, id } = await playerSheet();
    const sheet = await read(player, id);
    const edited = {
      ...sheet,
      skills: [{ skill: 'handgun', level: 7 }],
      roles: [{ role: 'solo', rank: 8 }],
    };
    await save(gm, id, edited);
    const stored = await read(player, id);
    expect(stored.skills[0]?.level).toBe(7);
    expect(stored.roles[0]?.rank).toBe(8);
    expect(stored.improvementPoints).toBe(0);
    await expectSqlError(save(gm, id, { ...stored, improvementPoints: 500 }), '42501');

    const body = await character(gm, 'NPC de evolução', null);
    await db.as(gm, (s) =>
      s.query('select public.set_character_npc_campaign($1, $2)', [body, home]),
    );
    await save(gm, body, edited);
    expect((await read(gm, body)).roles[0]?.rank).toBe(8);
    await save(gm, body, { ...edited, skills: [{ skill: 'autofire', level: 10 }] });
    expect((await read(gm, body)).skills[0]?.level).toBe(10);
  });

  it('permite transferir o corpo e voltar, sem cobrar pelas perícias físicas', async () => {
    const { player, id } = await playerSheet({
      skills: [{ skill: 'athletics', level: 2 }],
    });
    const body = await character(gm, 'Receptáculo de teste', null);
    await db.as(gm, (s) =>
      s.query('select public.set_character_npc_campaign($1, $2)', [body, home]),
    );
    await save(gm, body, {
      ...(await read(gm, body)),
      skills: [{ skill: 'athletics', level: 8 }],
    });
    await award(gm, { [id]: 73 });
    const before = await read(player, id);
    const moved = transferBody(before, {
      name: 'Receptáculo de teste',
      sheet: await read(gm, body),
      hp: null,
    });
    const initialVersion = await version(player, id);
    const swap = (user: TestUser) =>
      db.as(user, (s) =>
        s.one<{ id: string }>('select public.apply_body_transfer($1, $2, $3, $4, 30, 50) as id', [
          id,
          body,
          initialVersion,
          JSON.stringify(moved.sheet),
        ]),
      );
    await expectSqlError(swap(player), '42501');
    const transfer = await swap(gm);
    const current = await read(player, id);
    expect(current.skills[0]?.level).toBe(8);
    expect(current.improvementPoints).toBe(73);
    expect((await read(gm, body)).improvementPoints).toBe(0);
    const backup = await db.as(gm, (s) =>
      s.one<{ before_sheet: object; before_secrets: object }>(
        'select before_sheet, before_secrets from public.body_transfers where id = $1',
        [transfer.id],
      ),
    );
    expect(JSON.stringify(backup)).not.toMatch(/improvementPoints|ipTarget/);
    expect(
      await db.as(bia, (s) =>
        s.query('select * from public.body_transfers where id = $1', [transfer.id]),
      ),
    ).toEqual([]);
    await expectSqlError(
      save(player, id, {
        ...current,
        vessel: moved.sheet.vessel,
        skills: [{ skill: 'athletics', level: 9 }],
      }),
      '42501',
    );

    await award(gm, { [id]: 11 });
    const restored = revertBody(current, { sheet: before, hp: null });
    const currentVersion = await version(player, id);
    await db.as(gm, (s) =>
      s.query('select public.revert_body_transfer($1, $2, $3, 35, 35)', [
        transfer.id,
        currentVersion,
        JSON.stringify(restored.sheet),
      ]),
    );
    expect((await read(player, id)).skills[0]?.level).toBe(2);
    expect((await read(player, id)).improvementPoints).toBe(84);
    expect((await progress(player, id))?.history.map((entry) => entry.amount)).toEqual([11, 73]);
  });

  it('deixa jogar sozinho e impede voltar à mesa com ganhos gratuitos', async () => {
    const { player, id } = await playerSheet({
      skills: [{ skill: 'handgun', level: 2 }],
    });
    await award(gm, { [id]: 100 });
    const initial = await read(player, id);
    await link(player, id, null);
    const free = {
      ...initial,
      skills: [
        { skill: 'handgun', level: 6 },
        { skill: 'science', specialty: 'Física', level: 3 },
      ],
      roles: [{ role: 'solo', rank: 6 }],
    };
    await save(player, id, free);
    expect((await read(player, id)).roles[0]?.rank).toBe(6);
    await expectSqlError(link(player, id, home), '42501');

    await save(player, id, {
      ...free,
      notes: 'Troquei a ordem',
      skills: [
        { skill: 'science', specialty: 'Química', level: 3 },
        { skill: 'handgun', level: 6 },
      ],
    });
    await expectSqlError(
      db.as(player, (s) =>
        s.query(`select public.set_character_campaign_with_answers($1, $2, '[]'::jsonb)`, [
          id,
          home,
        ]),
      ),
      '42501',
    );
    await save(player, id, { ...initial, roles: free.roles });
    await expectSqlError(link(player, id, home), '42501');
    await save(player, id, initial);
    await link(player, id, home);
    expect((await read(player, id)).skills[0]?.level).toBe(2);
    expect((await read(player, id)).improvementPoints).toBe(100);
  });

  it('aceita o primeiro vínculo e a evolução paga fora da campanha', async () => {
    const player = await db.createUser('Ficha avulsa');
    await addMember(db, home, player);
    const id = await character(player, 'Avulsa', null);
    await save(player, id, { ...(await read(player, id)), notes: 'Jogo sozinho' });
    await link(player, id, home);
    await award(gm, { [id]: 100 });
    await link(player, id, null);
    const paid = improveSkill(await read(player, id), 'autofire')!;
    await save(player, id, paid);
    await link(player, id, home);
    expect((await read(player, id)).improvementPoints).toBe(60);
    expect((await read(player, id)).skills[0]?.level).toBe(1);

    await link(player, id, null);
    await save(player, id, { ...paid, skills: [] });
    await save(player, id, paid);
    await expectSqlError(link(player, id, home), '42501');
  });

  it('não libera o ganho avulso ao guardar e retirar um NPC da Biblioteca', async () => {
    const owner = await db.createUser('Mestre de outra mesa');
    await addMember(db, home, owner);
    const other = await db.as(owner, (s) =>
      s.one<{ id: string }>(
        `insert into public.campaigns(name, system_id)
         values ('Outra mesa', 'cyberpunk-red') returning id`,
      ),
    );
    const id = await character(owner, 'Ficha da Biblioteca', null);
    const initial = await read(owner, id);
    await db.as(owner, (s) =>
      s.query('select public.set_character_npc_campaign($1, $2)', [id, other.id]),
    );
    await save(owner, id, {
      ...initial,
      roles: [{ role: 'solo', rank: 9 }],
    });
    await db.as(owner, (s) => s.query('select public.set_character_npc_campaign($1, null)', [id]));
    await expectSqlError(link(owner, id, home), '42501');
    await save(owner, id, initial);
    await link(owner, id, home);
    expect((await read(owner, id)).roles[0]?.rank).toBe(4);
  });

  it('aplica a regra ao dono da chave do Muse, inclusive na gravação paga', async () => {
    const { player, id } = await playerSheet();
    await award(gm, { [id]: 100 });
    const key = `cvk_${'E'.repeat(48)}`;
    const hash = createHash('sha256').update(key).digest('hex');
    await db.as(player, (s) =>
      s.query(
        `insert into public.api_keys (name, prefix, key_hash, scopes)
         values ('Evolução', 'cvk_EEEEEE', $1, array['ler','personagens'])`,
        [hash],
      ),
    );
    const { r } = await db.as(anon, (s) =>
      s.one<{ r: { bilhete: string } }>('select public.api_key_begin($1, null) as r', [key]),
    );
    const patch = (sheet: unknown) =>
      db.as(anon, async (s) => {
        await s.query(
          `select set_config('request.headers', $1, true),
                  set_config('request.method', 'PATCH', true),
                  set_config('request.path', '/characters', true)`,
          [JSON.stringify({ 'x-codexveil-ticket': r.bilhete })],
        );
        await s.query('select public.api_pre_request()');
        return s.query('update public.characters set sheet = $2 where id = $1 returning id', [
          id,
          JSON.stringify(cpIpWrite(sheet)),
        ]);
      });

    const initial = await read(player, id);
    const paid = improveSkill(initial, 'handgun')!;
    await expectSqlError(patch({ ...paid, improvementPoints: 100 }), '42501');
    await expectSqlError(patch({ ...initial, roles: [{ role: 'solo', rank: 8 }] }), '42501');
    expect(await patch(paid)).toHaveLength(1);
    expect((await read(player, id)).improvementPoints).toBe(80);
  });

  it('o chip muda a perícia calculada sem alterar o nível aprendido', async () => {
    const { player, id } = await playerSheet({
      skills: [{ skill: 'handgun', level: 1 }],
    });
    const sheet = await read(player, id);
    await save(player, id, {
      ...sheet,
      cyberware: [
        {
          id: 'chip-teste',
          key: 'chip-de-habilidade',
          name: 'Chip de habilidade',
          skill: 'handgun',
          humanityLost: 0,
        },
      ],
    });
    const equipped = await read(player, id);
    expect(skillValue(equipped, 'handgun').level).toBe(3);
    expect(equipped.skills[0]?.level).toBe(1);
    expect(equipped.improvementPoints).toBe(0);
    await expectSqlError(
      save(player, id, { ...equipped, skills: [{ skill: 'handgun', level: 3 }] }),
      '42501',
    );
    await save(player, id, { ...equipped, cyberware: [] });
    expect(skillValue(await read(player, id), 'handgun').level).toBe(1);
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
