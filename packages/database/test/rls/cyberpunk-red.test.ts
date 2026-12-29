import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember } from '../support/fixtures';
import { TestDatabase, type TestUser } from '../support/pglite';

let db: TestDatabase;

beforeAll(async () => {
  db = await TestDatabase.create();
});

afterAll(async () => {
  await db.close();
});

const kindsOf = async (user: TestUser) =>
  (
    await db.as(user, (s) =>
      s.query<{ kind: string }>(`select kind from public.book_entries order by kind`),
    )
  ).map(({ kind }) => kind);

async function setup(sourcebooks: string[]) {
  const owner = await db.createUser(`mestre-cp-${crypto.randomUUID()}@example.com`);
  const player = await db.createUser(`edge-cp-${crypto.randomUUID()}@example.com`);
  const stranger = await db.createUser(`estranho-cp-${crypto.randomUUID()}@example.com`);
  const campaign = await db.as(owner, (s) =>
    s.one<{ id: string }>(
      `insert into public.campaigns (name, system_id) values ('Mesa', 'cyberpunk-red') returning id`,
    ),
  );
  await addMember(db, campaign.id, player);
  const pack = await db.as(owner, (s) =>
    s.one<{ id: string }>(
      `insert into public.book_packs (system_id, book_key, name, category)
       values ('cyberpunk-red', 'cyberpunk-red', 'Livro de teste', 'core') returning id`,
    ),
  );
  await db.as(owner, (s) =>
    s.query(
      `insert into public.book_entries (pack_id, kind, key, name, data)
       select $1, kind, replace(kind, '_', '-'), kind, '{}'::jsonb
       from unnest(array['cp_role', 'cp_gear', 'cp_cyberware', 'cp_program', 'cp_injury',
         'cp_lifepath', 'cp_table', 'cp_gm', 'section']) kind`,
      [pack.id],
    ),
  );
  await db.as(owner, (s) =>
    s.query(`select public.finish_book_import($1, '{}'::jsonb)`, [pack.id]),
  );
  await db.as(owner, (s) =>
    s.query(`update public.campaigns set character_rules = $2::jsonb where id = $1`, [
      campaign.id,
      JSON.stringify({ sourcebooks }),
    ]),
  );
  return { owner, player, stranger };
}

describe('Cyberpunk RED', () => {
  it('jogadores leem o conteúdo de personagem; o capítulo do mestre fica com o mestre', async () => {
    const { owner, player, stranger } = await setup(['cyberpunk-red']);
    expect(await kindsOf(player)).toEqual([
      'cp_gear',
      'cp_injury',
      'cp_lifepath',
      'cp_program',
      'cp_table',
      'section',
    ]);
    expect(await kindsOf(owner)).toHaveLength(9);
    expect(await kindsOf(stranger)).toEqual([]);
    const catalog = await db.as(player, (s) =>
      s.query<{ kind: string; data: object }>(
        `select kind, data from public.cp_book_rows(
           array(select id from public.book_packs), array['cp_cyberware', 'cp_role']
         )`,
      ),
    );
    expect(catalog).toHaveLength(2);
    const chrome = catalog.find((entry) => entry.kind === 'cp_cyberware');
    const role = catalog.find((entry) => entry.kind === 'cp_role');
    expect(chrome).toBeDefined();
    expect(role).toBeDefined();
    expect(chrome?.data).not.toHaveProperty('humanity');
    expect(chrome?.data).not.toHaveProperty('dice');
    expect(role?.data).not.toHaveProperty('humanityLoss');
  });

  it('sem o livro liberado na campanha, o jogador não lê nada', async () => {
    const { player } = await setup([]);
    expect(await kindsOf(player)).toEqual([]);
  });
});
