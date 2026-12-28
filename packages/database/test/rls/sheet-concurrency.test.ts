import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setCharacterPortrait, updateCharacterAbility } from '../../src/queries/characters';
import { testClient } from '../support/client';
import { createCharacter, createTable } from '../support/fixtures';
import { TestDatabase, admin, type TestUser } from '../support/pglite';

let db: TestDatabase;
let player: TestUser;
let characterId: string;

beforeAll(async () => {
  db = await TestDatabase.create();
  const table = await createTable(db);
  player = table.player;
  characterId = await createCharacter(db, player, table.campaign.id, 'Inventora de teste');
});
afterAll(async () => {
  await db.close();
});

describe('ficha aberta em dois aparelhos', () => {
  it('o uso da engenhoca só grava se o contador ainda é o que a tela leu', async () => {
    const { id } = await db.as(player, (s) =>
      s.one<{ id: string }>(
        `insert into public.character_abilities (character_id, kind, name, data)
         values ($1, 'other', 'Lança-luz', $2::jsonb) returning id`,
        [characterId, JSON.stringify({ gadget: { spell: 'Luz', cost: 1, uses: 0, limit: 1 } })],
      ),
    );
    const client = testClient(db, player);
    const gadget = (uses: number) => ({
      name: 'Lança-luz',
      source: '',
      description: '',
      data: { gadget: { spell: 'Luz', cost: 1, uses, limit: 1 } },
      resourceId: null,
    });
    const used = await updateCharacterAbility(client, id, gadget(1), 0);
    expect(used.data).toMatchObject({ gadget: { uses: 1 } });
    // O outro aparelho ainda lê 0 usos: não grava, e a tela não gasta os PM.
    await expect(updateCharacterAbility(client, id, gadget(1), 0)).rejects.toMatchObject({
      code: 'conflict',
    });
    // Descrição escrita em outro lugar, sem gastar uso: a tela velha também não grava por cima.
    const described = await updateCharacterAbility(
      client,
      id,
      { ...gadget(1), description: 'Jack' },
      1,
      used.updatedAt,
    );
    expect(described.description).toBe('Jack');
    await expect(
      updateCharacterAbility(client, id, gadget(2), 1, used.updatedAt),
    ).rejects.toMatchObject({ code: 'conflict' });
    // Sem o contador esperado, tudo como antes.
    const reset = await updateCharacterAbility(client, id, gadget(0));
    expect(reset.data).toMatchObject({ gadget: { uses: 0 } });
  });

  it('o retrato não adota a versão nova de uma ficha que mudou em outro lugar', async () => {
    const client = testClient(db, player);
    const { version } = await db.as(player, (s) =>
      s.one<{ version: number }>(`select version from public.characters where id = $1`, [
        characterId,
      ]),
    );
    await db.as(player, (s) =>
      s.query(`update public.characters set name = 'Outro nome' where id = $1`, [characterId]),
    );
    await expect(setCharacterPortrait(client, characterId, null, version)).rejects.toMatchObject({
      code: 'conflict',
    });
    const current = await db.as(admin, (s) =>
      s.one<{ version: number }>(`select version from public.characters where id = $1`, [
        characterId,
      ]),
    );
    expect(current.version).toBeGreaterThan(version);
    await expect(
      setCharacterPortrait(client, characterId, null, current.version),
    ).resolves.toBeGreaterThanOrEqual(current.version);
    await expect(setCharacterPortrait(client, characterId, null)).resolves.toBeTypeOf('number');
  });
});
