import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTable } from '../support/fixtures';
import { TestDatabase, type TestUser } from '../support/pglite';

describe('aura da campanha', () => {
  let db: TestDatabase;
  let table: Awaited<ReturnType<typeof createTable>>;
  beforeAll(async () => {
    db = await TestDatabase.create();
    table = await createTable(db);
  });
  afterAll(() => db.close());

  const paint = (user: TestUser, aura: string | null) =>
    db.as(user, (s) =>
      s.query<{ aura: string | null }>(
        'update public.campaigns set aura = $1 where id = $2 returning aura',
        [aura, table.campaign.id],
      ),
    );

  it('o mestre escolhe e o jogador vê', async () => {
    expect((await paint(table.gm, 'glitch'))[0]?.aura).toBe('glitch');
    const seen = await db.as(table.player, (s) =>
      s.query<{ aura: string }>('select aura from public.campaigns where id = $1', [
        table.campaign.id,
      ]),
    );
    expect(seen[0]?.aura).toBe('glitch');
  });
  it('o jogador não troca, e aura desconhecida é recusada', async () => {
    expect(await paint(table.player, 'vela')).toEqual([]);
    await expect(paint(table.gm, 'inventada')).rejects.toThrow();
    expect((await paint(table.gm, null))[0]?.aura).toBeNull();
  });
});
