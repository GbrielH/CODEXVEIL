import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addMember, createCampaign, createTable } from '../support/fixtures';
import { TestDatabase } from '../support/pglite';

let db: TestDatabase;
beforeAll(async () => {
  db = await TestDatabase.create();
});
afterAll(async () => {
  await db.close();
});

describe('ficha da criatura liberada por partes', () => {
  it('o atalho da Biblioteca revela a foto sem reabrir números e segredos', async () => {
    const { gm, player, outsider, campaign } = await createTable(db);
    const { id } = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.creatures (campaign_id, kind, name)
         values ($1, 'npc', 'Viajante') returning id`,
        [campaign.id],
      ),
    );
    const path = `campaigns/${campaign.id}/creatures/retrato.webp`;
    await db.as(gm, async (s) => {
      await s.query(
        `update public.creatures set image_path = $2, revealed_stats = '{armorClass}'
         where id = $1`,
        [id, path],
      );
      await s.query(
        `update public.creature_gm_data
         set stats = '{"armorClass":19}'::jsonb, notes = 'Encontro final', secrets = 'Espiã'
         where creature_id = $1`,
        [id],
      );
    });
    const read = (user: typeof gm) =>
      db.as(user, (s) =>
        s.query<{ name: string; image_path: string }>(
          `select name, image_path from public.creatures where id = $1`,
          [id],
        ),
      );
    const media = () =>
      db.as(player, (s) =>
        s.one<{ ok: boolean }>(`select private.can_read_campaign_media($1) as ok`, [path]),
      );

    expect(await read(player)).toEqual([]);
    expect((await media()).ok).toBe(false);
    await db.as(gm, (s) =>
      s.query(
        `update public.creatures set visibility = 'members', revealed_stats = '{}'
         where id = $1`,
        [id],
      ),
    );
    expect(await read(player)).toEqual([{ name: 'Viajante', image_path: path }]);
    expect((await media()).ok).toBe(true);
    expect(await read(outsider)).toEqual([]);
    expect(
      await db.as(player, (s) =>
        s.query(
          `select stats, notes, secrets from public.creature_gm_data where creature_id = $1`,
          [id],
        ),
      ),
    ).toEqual([]);
    expect(
      await db.as(player, (s) =>
        s.one<{ stats: unknown }>(`select public.creature_revealed_stats($1) as stats`, [id]),
      ),
    ).toEqual({ stats: {} });
    expect(
      await db.as(player, (s) =>
        s.query(`update public.creatures set visibility = 'gm' where id = $1 returning id`, [id]),
      ),
    ).toEqual([]);
    await db.as(gm, (s) =>
      s.query(`update public.creatures set visibility = 'gm' where id = $1`, [id]),
    );
    expect(await read(player)).toEqual([]);
    expect((await media()).ok).toBe(false);
  });

  it('o jogador só recebe as partes liberadas, de registros revelados; só o mestre escolhe', async () => {
    const gm = await db.createUser('mestre-revelar@example.com');
    const player = await db.createUser('jogador-revelar@example.com');
    const outsider = await db.createUser('fora-revelar@example.com');
    const campaign = await createCampaign(db, gm);
    await addMember(db, campaign.id, player);
    const creature = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.creatures (campaign_id, kind, name) values ($1, 'monster', 'Dragão') returning id`,
        [campaign.id],
      ),
    );
    await db.as(gm, (s) =>
      s.query(
        `update public.creature_gm_data set stats = '{"armorClass": 19, "hitPoints": 200, "actions": [{"name":"Sopro"}]}'::jsonb, secrets = 'fraco a prata' where creature_id = $1`,
        [creature.id],
      ),
    );
    const revealed = () =>
      db.as(player, (s) =>
        s.one<{ stats: Record<string, unknown> }>(
          `select public.creature_revealed_stats($1) as stats`,
          [creature.id],
        ),
      );

    // Oculto do grupo: nada, mesmo com partes marcadas.
    await db.as(gm, (s) =>
      s.query(`update public.creatures set revealed_stats = '{armorClass}' where id = $1`, [
        creature.id,
      ]),
    );
    expect((await revealed()).stats).toEqual({});

    // Revelado: só a CA.
    await db.as(gm, (s) =>
      s.query(`update public.creatures set visibility = 'members' where id = $1`, [creature.id]),
    );
    expect((await revealed()).stats).toEqual({ armorClass: 19 });

    // Liberar mais e ocultar de novo.
    await db.as(gm, (s) =>
      s.query(`update public.creatures set revealed_stats = '{armorClass,actions}' where id = $1`, [
        creature.id,
      ]),
    );
    expect((await revealed()).stats).toEqual({ armorClass: 19, actions: [{ name: 'Sopro' }] });
    await db.as(gm, (s) =>
      s.query(`update public.creatures set revealed_stats = '{}' where id = $1`, [creature.id]),
    );
    expect((await revealed()).stats).toEqual({});

    // Jogador não escolhe o que é liberado; quem é de fora não recebe nada.
    const changed = await db.as(player, (s) =>
      s.query(
        `update public.creatures set revealed_stats = '{hitPoints}' where id = $1 returning id`,
        [creature.id],
      ),
    );
    expect(changed).toEqual([]);
    expect(
      (
        await db.as(outsider, (s) =>
          s.one<{ stats: unknown }>(`select public.creature_revealed_stats($1) as stats`, [
            creature.id,
          ]),
        )
      ).stats,
    ).toEqual({});
    // Segredos e o resto da ficha continuam fora do alcance do jogador.
    expect(
      await db.as(player, (s) => s.query(`select secrets from public.creature_gm_data`)),
    ).toEqual([]);
  });
});
