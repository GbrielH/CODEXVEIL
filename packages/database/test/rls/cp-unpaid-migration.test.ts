import { describe, expect, it } from 'vitest';
import {
  createDefaultCyberpunkSheet,
  parseCyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { TestDatabase } from '../support/pglite';

const migration = '20270102100000_cp_unpaid_progress.sql';

describe('Migração das pendências antigas de PM', () => {
  it('conserva a especialidade que já existia no nível zero', async () => {
    const db = await TestDatabase.create({ before: migration });
    try {
      const owner = await db.createUser('Perícia antiga');
      const initial = {
        ...createDefaultCyberpunkSheet(),
        skills: [{ skill: 'science', specialty: 'Física', level: 0 }],
      };
      const { id } = await db.as(owner, (s) =>
        s.one<{ id: string }>(
          `insert into public.characters(name, system_id, sheet)
           values ('Antiga', 'cyberpunk-red', $1::jsonb) returning id`,
          [JSON.stringify(initial)],
        ),
      );
      const { version } = await db.as(owner, (s) =>
        s.one<{ version: number }>(
          `update public.characters
           set sheet = jsonb_set(sheet, '{skills,0,level}', '1'::jsonb)
           where id = $1 returning version`,
          [id],
        ),
      );

      await db.migrate(migration);

      const { remove } = await db.as(owner, (s) =>
        s.one<{ remove: boolean }>(
          `select (public.cp_ip_state($1) #>> '{pending,0,remove}')::boolean as remove`,
          [id],
        ),
      );
      expect(remove).toBe(false);
      await db.as(owner, (s) => s.query(`select public.cp_undo_ip($1, $2, '*')`, [id, version]));
      const { sheet } = await db.as(owner, (s) =>
        s.one<{ sheet: unknown }>('select sheet from public.characters where id = $1', [id]),
      );
      expect(parseCyberpunkSheet(sheet).skills).toEqual(initial.skills);
    } finally {
      await db.close();
    }
  });
});
