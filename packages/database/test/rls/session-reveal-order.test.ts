import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inRevealOrder, type StoredSessionBlock } from '../../src/queries/sessions';
import { createSession, createTable } from '../support/fixtures';
import { TestDatabase, expectSqlError } from '../support/pglite';

let db: TestDatabase;

beforeAll(async () => {
  db = await TestDatabase.create();
});

afterAll(async () => {
  await db.close();
});

describe('ordem de liberação do roteiro', () => {
  it('marca a hora ao liberar, limpa ao ocultar e só o gatilho escreve', async () => {
    const { gm, player, campaign } = await createTable(db);
    const session = await createSession(db, gm, campaign.id, { published: true });
    const insert = (position: number, text: string) =>
      db.as(gm, (s) =>
        s.one<{ id: string; revealed_at: string | null }>(
          `insert into public.session_blocks (session_id, campaign_id, type, position, data)
           values ($1, $2, 'paragraph', $3, $4::jsonb) returning id, revealed_at`,
          [session, campaign.id, position, JSON.stringify({ text })],
        ),
      );
    const first = await insert(1, 'Primeiro no roteiro');
    const second = await insert(2, 'Segundo no roteiro');
    // Nasce oculto, sem hora.
    expect(first.revealed_at).toBeNull();

    const release = (id: string) =>
      db.as(gm, (s) =>
        s.one<{ revealed_at: string | null }>(
          `update public.session_blocks set visibility = 'members' where id = $1 returning revealed_at`,
          [id],
        ),
      );
    // O mestre libera o segundo antes do primeiro.
    const r2 = await release(second.id);
    const r1 = await release(first.id);
    expect(r2.revealed_at).not.toBeNull();
    expect(r1.revealed_at).not.toBeNull();

    // Editar o texto de um trecho liberado não muda a hora.
    const edited = await db.as(gm, (s) =>
      s.one<{ revealed_at: string }>(
        `update public.session_blocks set data = $2::jsonb where id = $1 returning revealed_at`,
        [second.id, JSON.stringify({ text: 'Segundo, revisto' })],
      ),
    );
    expect(String(edited.revealed_at)).toBe(String(r2.revealed_at));

    // O jogador lê a hora (é o que ordena a lista dele).
    const seen = await db.as(player, (s) =>
      s.query<{ id: string }>(
        `select id from public.session_blocks where session_id = $1 order by revealed_at`,
        [session],
      ),
    );
    expect(seen.map((row) => row.id)).toEqual([second.id, first.id]);

    // Ocultar limpa; o cliente não consegue escrever a coluna.
    const hidden = await db.as(gm, (s) =>
      s.one<{ revealed_at: string | null }>(
        `update public.session_blocks set visibility = 'gm' where id = $1 returning revealed_at`,
        [second.id],
      ),
    );
    expect(hidden.revealed_at).toBeNull();
    await expectSqlError(
      db.as(gm, (s) =>
        s.query(`update public.session_blocks set revealed_at = now() where id = $1`, [first.id]),
      ),
      '42501',
    );
  });

  it('a lista do jogador segue a ordem de liberação, não a do roteiro', () => {
    const block = (id: string, position: number, revealedAt: string | null): StoredSessionBlock => ({
      id,
      sessionId: 's',
      position,
      visibility: revealedAt ? 'members' : 'gm',
      revealable: true,
      content: null,
      type: 'paragraph',
      updatedAt: '2026-12-21T00:00:00.000000+00:00',
      revealedAt,
    });
    const ordered = inRevealOrder([
      block('a', 1, '2026-12-21T20:05:00.000000+00:00'),
      block('b', 2, null),
      block('c', 3, '2026-12-21T20:01:00.000000+00:00'),
      block('d', 4, '2026-12-21T20:05:00.000000+00:00'),
    ]);
    expect(ordered.map((entry) => entry.id)).toEqual(['c', 'a', 'd']);
  });
});
