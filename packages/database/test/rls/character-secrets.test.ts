// Só o teste cruza os pacotes: a conta do banco tem de ser a mesma do módulo de regras.
import { humanityBand } from '../../../rpg-systems/src/cyberpunk-red/help';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember } from '../support/fixtures';
import { TestDatabase, admin, type TestUser } from '../support/pglite';

let db: TestDatabase;
let gm: TestUser;
let player: TestUser;
let campaignId: string;

beforeAll(async () => {
  db = await TestDatabase.create();
  gm = await db.createUser('mestre-hum@example.com');
  player = await db.createUser('jogador-hum@example.com');
  const campaign = await db.as(gm, (s) =>
    s.one<{ id: string }>(
      `insert into public.campaigns (name, system_id) values ('Mesa', 'cyberpunk-red') returning id`,
    ),
  );
  campaignId = campaign.id;
  await addMember(db, campaignId, player);
});
afterAll(async () => {
  await db.close();
});

type Piece = Record<string, unknown> & { id: string; humanityLost: number };
interface Sheet {
  stats: { emp: number };
  humanity: Record<string, unknown> & { current: number };
  cyberware: Piece[];
}
interface Secret {
  current: number;
  permanentLoss: number;
  log: { text: string }[];
  lost: Record<string, number>;
}

const start: Sheet = {
  stats: { emp: 6 },
  humanity: { current: 47, permanentLoss: 3, log: [{ at: 'x', text: 'trauma' }] },
  cyberware: [{ id: 'c1', key: 'link-neural', group: 'neuralware', humanityLost: 7 }],
};
const create = (user: TestUser, sheet: unknown = start, campaign: string | null = campaignId) =>
  db.as(user, async (s) => {
    // Um personagem por jogador em cada campanha: o do caso anterior sai antes.
    await s.query(`delete from public.characters where owner_id = auth.uid()`);
    return s.one<{ id: string }>(
      `insert into public.characters (name, system_id, campaign_id, sheet)
       values ('Teste', 'cyberpunk-red', $1, $2) returning id`,
      [campaign, JSON.stringify(sheet)],
    );
  });
const read = (user: TestUser, id: string) =>
  db.as(user, (s) =>
    s.one<{ sheet: Sheet; version: number }>(
      `select sheet, version from public.characters where id = $1`,
      [id],
    ),
  );
const secrets = (user: TestUser, id: string) =>
  db.as(user, (s) =>
    s.query<{ data: Secret }>(`select data from public.character_secrets where character_id = $1`, [
      id,
    ]),
  );
const secret = async (id: string) => (await secrets(gm, id))[0]!.data;
const save = (user: TestUser, id: string, sheet: unknown) =>
  db.as(user, (s) =>
    s.query(`update public.characters set sheet = $2 where id = $1`, [id, JSON.stringify(sheet)]),
  );

describe('Humanidade fora da ficha do jogador', () => {
  it('a faixa do banco é a mesma do módulo de regras', async () => {
    const bands = await db.as(admin, (s) =>
      s.query<{ emp: number; current: number; band: number }>(
        `select emp, current, private.cp_humanity_band(emp, current) as band
         from generate_series(0, 14) emp, generate_series(-20, 140) current`,
      ),
    );
    expect(bands).toHaveLength(15 * 161);
    const wrong = bands.filter(
      ({ emp, current, band }) =>
        humanityBand({ stats: { emp }, humanity: { current } } as never) !== band,
    );
    expect(wrong).toEqual([]);
  });

  it('o jogador recebe só a dezena e a faixa; o mestre lê o número', async () => {
    const { id } = await create(player);
    const { sheet } = await read(player, id);
    expect(sheet.humanity).toMatchObject({ current: 40, permanentLoss: 0, log: [], masked: true });
    expect(sheet.cyberware[0]).not.toHaveProperty('humanityLost');
    expect(sheet.cyberware[0]).not.toHaveProperty('humanityDice');
    expect(sheet.cyberware[0]).toMatchObject({ costsHumanity: true });
    expect(JSON.stringify(sheet)).not.toMatch(/47|trauma/);
    expect(await secrets(player, id)).toEqual([]);
    expect(await secret(id)).toMatchObject({ current: 47, permanentLoss: 3, lost: { c1: 7 } });
  });

  it('jogador compra implante e faz terapia: o banco rola e só o mestre vê', async () => {
    const { id } = await create(player);
    const before = await read(player, id);
    const bought = {
      ...before.sheet,
      cyberware: [
        ...before.sheet.cyberware,
        { id: 'c2', key: 'par', humanityLost: 0, humanityDice: '1d6' },
        { id: 'c3', key: 'par', humanityLost: 0, humanityDice: '1d6' },
      ],
    };
    await save(player, id, bought);
    const after = await read(player, id);
    const hidden = await secret(id);
    const loss = hidden.lost.c2!;
    expect(loss).toBeGreaterThanOrEqual(1);
    expect(loss).toBeLessThanOrEqual(6);
    expect(hidden.lost).toEqual({ c1: 7, c2: loss, c3: loss });
    expect(hidden.current).toBe(47 - loss * 2);
    expect(JSON.stringify(after.sheet)).not.toMatch(/humanityDice/);
    expect(after.version).toBe(before.version + 1);
    await save(player, id, {
      ...after.sheet,
      humanity: { ...after.sheet.humanity, therapy: 'extrema' },
    });
    const healed = await secret(id);
    // Máximo: 6 × 10 − 3 permanente − 2 por peça com perda (3).
    expect(healed.current).toBeLessThanOrEqual(51);
    expect(healed.current).toBeGreaterThan(hidden.current);
    expect(healed.log[0]!.text).toMatch('Terapia extrema');
    expect((await read(player, id)).sheet.humanity.therapy).toBeUndefined();
  });

  it('o jogador não ajusta o próprio número, nem dizendo que é ficha completa', async () => {
    const { id } = await create(player);
    const { sheet } = await read(player, id);
    await save(player, id, { ...sheet, humanity: { ...sheet.humanity, current: 90 } });
    await save(player, id, { ...sheet, humanity: { current: 90, full: true } });
    expect((await secret(id)).current).toBe(47);
  });

  it('o mestre grava a ficha completa e a versão anda mesmo se só o número mudou', async () => {
    const { id } = await create(player);
    const before = await read(gm, id);
    const hidden = await secret(id);
    await save(gm, id, {
      ...before.sheet,
      humanity: { ...hidden, current: 45, full: true, log: [{ at: 'y', text: 'susto' }] },
      cyberware: [{ ...before.sheet.cyberware[0]!, humanityLost: 5 }],
    });
    expect(await secret(id)).toMatchObject({
      current: 45,
      lost: { c1: 5 },
      log: [{ text: 'susto' }],
    });
    const after = await read(player, id);
    expect(after.sheet.humanity.current).toBe(40);
    expect(after.version).toBe(before.version + 1);
  });

  it('guarda os números anteriores de cada versão somente para o mestre', async () => {
    const { id } = await create(player);
    const before = await read(gm, id);
    await save(gm, id, {
      ...before.sheet,
      humanity: { current: 31, permanentLoss: 3, full: true, log: [] },
      cyberware: [{ ...before.sheet.cyberware[0]!, humanityLost: 5 }],
    });
    const versions = (user: TestUser) =>
      db.as(user, (s) =>
        s.query<{ data: Secret }>(
          `select x.data from public.character_snapshot_secrets x
           join public.character_snapshots s on s.id = x.snapshot_id
           where s.character_id = $1`,
          [id],
        ),
      );
    expect(await versions(player)).toEqual([]);
    const saved = await versions(gm);
    expect(saved).toHaveLength(1);
    expect(saved[0]?.data).toMatchObject({ current: 47, lost: { c1: 7 } });
    expect(await secret(id)).toMatchObject({ current: 31, lost: { c1: 5 } });
    await expect(
      db.as(player, (s) => s.query('delete from public.character_snapshot_secrets')),
    ).rejects.toThrow();
    await expect(
      db.as(gm, (s) => s.query('delete from public.character_snapshot_secrets')),
    ).rejects.toThrow();
  });

  it('o sinal público acompanha a perda real, inclusive quando ela volta a zero', async () => {
    const { id } = await create(player);
    const { sheet } = await read(gm, id);
    await save(gm, id, {
      ...sheet,
      humanity: { current: 47, permanentLoss: 3, full: true, log: [] },
      cyberware: [{ ...sheet.cyberware[0]!, humanityLost: 0, costsHumanity: true }],
    });
    expect((await secret(id)).lost).toEqual({});
    const visible = await read(player, id);
    expect(visible.sheet.cyberware[0]).toMatchObject({ costsHumanity: false });
  });

  it('implante baixa o máximo e a Humanidade atual não fica acima dele', async () => {
    // EMP 2: máximo 20. Quatro peças que tiraram 1 cada deixavam 16 de 12.
    const { id } = await create(player, {
      stats: { emp: 2 },
      humanity: { current: 16, permanentLoss: 0, log: [] },
      cyberware: ['a', 'b', 'c', 'd'].map((piece) => ({
        id: piece,
        key: piece,
        group: 'fashionware',
        humanityLost: 1,
      })),
    });
    expect(await secret(id)).toMatchObject({ current: 12 });
    // O ajuste do mestre também respeita o máximo da ficha dele.
    const { sheet } = await read(gm, id);
    const hidden = await secret(id);
    await save(gm, id, {
      ...sheet,
      humanity: { ...hidden, current: 30, full: true },
      cyberware: sheet.cyberware.map((piece) => ({ ...piece, humanityLost: 1 })),
    });
    expect((await secret(id)).current).toBe(12);
  });

  it('app de versão anterior: o implante novo entra e a perda é rolada no banco', async () => {
    const { id } = await create(player);
    const { sheet } = await read(player, id);
    const bought = {
      ...sheet,
      humanity: { current: 36, permanentLoss: 0, log: [] },
      cyberware: [...sheet.cyberware, { id: 'c2', key: 'x', name: 'Olho', humanityLost: 4 }],
    };
    await save(player, id, bought);
    const hidden = await secret(id);
    const loss = hidden.lost.c2!;
    expect(loss).toBeGreaterThanOrEqual(1);
    expect(loss).toBeLessThanOrEqual(6);
    expect(hidden).toMatchObject({
      current: 47 - loss,
      permanentLoss: 3,
      lost: { c1: 7, c2: loss },
    });
    expect(hidden.log[0]!.text).toContain('Implante Olho');
    // Salvar de novo a mesma ficha não cobra outra vez.
    await save(player, id, bought);
    expect(await secret(id)).toEqual(hidden);
    expect((await read(player, id)).sheet.cyberware).toHaveLength(2);
  });

  it('o formato antigo não deixa o jogador descobrir nem aumentar o número', async () => {
    const { id } = await create(player);
    const { sheet } = await read(player, id);
    for (const current of [41, 41, 41, 90, 39, 39]) {
      await save(player, id, { ...sheet, humanity: { current, permanentLoss: 0, log: [] } });
      expect((await read(player, id)).sheet.humanity.current).toBe(40);
    }
    await save(player, id, {
      ...sheet,
      humanity: { current: 40, permanentLoss: 9, log: [{ at: 'x', text: 'inventado' }] },
    });
    expect(await secret(id)).toMatchObject({
      current: 47,
      permanentLoss: 3,
      log: [{ text: 'trauma' }],
    });
  });

  it('o jogador não escolhe o tamanho da perda pelo dado', async () => {
    const { id } = await create(player);
    const { sheet } = await read(player, id);
    await save(player, id, {
      ...sheet,
      cyberware: [...sheet.cyberware, { id: 'c2', key: 'x', humanityLost: 0, humanityDice: '1d1' }],
    });
    expect((await secret(id)).log[0]!.text).toContain('(1d6)');
  });

  it('mestre no app anterior ainda ajusta pela diferença', async () => {
    const { id } = await create(player);
    const { sheet } = await read(gm, id);
    await save(gm, id, { ...sheet, humanity: { current: 36, permanentLoss: 0, log: [] } });
    expect((await secret(id)).current).toBe(43);
  });

  it('ficha parcial, sem os atributos, não corta a Humanidade', async () => {
    const { id } = await create(player, {
      stats: { emp: 8 },
      humanity: { current: 80, permanentLoss: 0, log: [] },
      cyberware: [],
    });
    const { sheet } = await read(player, id);
    await save(player, id, { cyberware: [] });
    expect((await secret(id)).current).toBe(80);
    await save(player, id, sheet);
    expect((await secret(id)).current).toBe(80);
  });

  it('prótese médica nunca custa e peça trocada não herda o custo da antiga', async () => {
    const { id } = await create(player);
    const { sheet } = await read(player, id);
    await save(player, id, {
      ...sheet,
      cyberware: [{ id: 'c1', key: 'cyberbraco', grade: 'medica', humanityLost: 9 }],
    });
    expect(await secret(id)).toMatchObject({ current: 47, lost: {} });
  });

  it('NPC de ficha completa: só o mestre dono lê; ficha pessoal não entrega número a ninguém', async () => {
    const npc = await create(gm, start, null);
    expect(await secrets(gm, npc.id)).toEqual([]);
    await db.as(gm, (s) =>
      s.query(`select public.set_character_npc_campaign($1, $2)`, [npc.id, campaignId]),
    );
    expect((await secret(npc.id)).current).toBe(47);
    expect(await secrets(player, npc.id)).toEqual([]);
  });
});

describe('conversão das fichas que já existiam', () => {
  it('preserva o corpo antigo da versão sem copiar o corpo atual para ela', async () => {
    const migration = '20261231400000_cp_contacts_ip.sql';
    const old = await TestDatabase.create({ before: migration });
    try {
      const master = await old.createUser('mestre-conversao');
      const owner = await old.createUser('jogador-conversao');
      const home = await old.as(master, (s) =>
        s.one<{ id: string }>(
          `insert into public.campaigns(name, system_id)
           values ('Conversão', 'cyberpunk-red') returning id`,
        ),
      );
      await addMember(old, home.id, owner);
      const { id } = await old.as(owner, (s) =>
        s.one<{ id: string }>(
          `insert into public.characters(name, system_id, campaign_id, sheet)
           values ('Antiga', 'cyberpunk-red', $1, $2) returning id`,
          [home.id, JSON.stringify(start)],
        ),
      );
      const body = (name: string) =>
        old.as(master, (s) =>
          s.query('update public.characters set sheet = $2 where id = $1', [
            id,
            JSON.stringify({
              ...start,
              vessel: { name, humanityBonus: 10 },
              humanity: { ...start.humanity, full: true },
            }),
          ]),
        );
      await body('Corpo anterior');
      await old.as(admin, (s) =>
        s.query('delete from public.character_snapshots where character_id = $1', [id]),
      );
      await body('Corpo atual');
      await old.migrate(migration);

      const current = await old.as(master, (s) =>
        s.one<{ data: object }>(
          'select data from public.character_secrets where character_id = $1',
          [id],
        ),
      );
      expect(current.data).toMatchObject({
        current: 47,
        lost: { c1: 7 },
        vessel: { name: 'Corpo atual' },
      });
      const copies = (user: TestUser) =>
        old.as(user, (s) =>
          s.query<{ sheet: object; data: object | null }>(
            `select s.sheet, x.data from public.character_snapshots s
             left join public.character_snapshot_secrets x on x.snapshot_id = s.id
             where s.character_id = $1`,
            [id],
          ),
        );
      const gmCopies = await copies(master);
      expect(gmCopies).toHaveLength(1);
      expect(gmCopies[0]?.data).toMatchObject({ vessel: { name: 'Corpo anterior' } });
      expect(gmCopies[0]?.data).not.toHaveProperty('current');
      const playerCopies = await copies(owner);
      expect(playerCopies).toHaveLength(1);
      expect(playerCopies[0]?.data).toBeNull();
      expect(JSON.stringify(playerCopies)).not.toMatch(/vessel|humanityLost|humanityDice/);
    } finally {
      await old.close();
    }
  });

  it('interrompe a conversão se uma ficha perdeu o segredo original', async () => {
    const migration = '20261231400000_cp_contacts_ip.sql';
    const old = await TestDatabase.create({ before: migration });
    try {
      const owner = await old.createUser('sem-segredo');
      const { id } = await old.as(owner, (s) =>
        s.one<{ id: string }>(
          `insert into public.characters(name, system_id, sheet)
           values ('Incompleta', 'cyberpunk-red', $1) returning id`,
          [JSON.stringify(start)],
        ),
      );
      await old.as(admin, (s) =>
        s.query('delete from public.character_secrets where character_id = $1', [id]),
      );
      await expect(old.migrate(migration)).rejects.toThrow(/sem os dados secretos/);
    } finally {
      await old.close();
    }
  });
  it('leva os números para o cofre, limpa a ficha e as cópias e guarda o original', async () => {
    const old = await TestDatabase.create({ before: '20261222100000_character_secrets.sql' });
    try {
      const owner = await old.createUser('antigo@example.com');
      const { id } = await old.as(owner, (s) =>
        s.one<{ id: string }>(
          `insert into public.characters (name, system_id, sheet)
           values ('Antigo', 'cyberpunk-red', $1) returning id`,
          [JSON.stringify(start)],
        ),
      );
      await old.as(owner, (s) =>
        s.query(
          `update public.characters set sheet = jsonb_set(sheet, '{humanity,current}', '33') where id = $1`,
          [id],
        ),
      );
      await old.migrate('20261222100000_character_secrets.sql');
      const row = await old.as(admin, (s) =>
        s.one<{ sheet: Sheet; version: number; data: Secret; copy: Sheet; kept: number }>(
          `select c.sheet, c.version, x.data,
             (select s.sheet from public.character_snapshots s where s.character_id = c.id) as copy,
             (select count(*)::int from private.humanity_backup) as kept
           from public.characters c join public.character_secrets x on x.character_id = c.id
           where c.id = $1`,
          [id],
        ),
      );
      expect(row.data).toMatchObject({ current: 33, permanentLoss: 3, lost: { c1: 7 } });
      expect(row.sheet.humanity).toMatchObject({ current: 30, masked: true });
      expect(row.copy.humanity).toMatchObject({ current: 40, masked: true, log: [] });
      expect(row).toMatchObject({ version: 3, kept: 2 });
    } finally {
      await old.close();
    }
  });
});
