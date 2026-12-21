import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTable } from '../support/fixtures';
import { TestDatabase, admin, expectSqlError, service } from '../support/pglite';

let db: TestDatabase;

beforeAll(async () => {
  db = await TestDatabase.create();
});

afterAll(async () => {
  await db.close();
});

/** Arquivo no bucket, enviado há `hours` horas (como a Storage API gravaria). */
function file(name: string, hours: number) {
  return db.as(admin, (s) =>
    s.query(
      `insert into storage.objects (bucket_id, name, created_at) values ('campaign-media', $1, now() - make_interval(hours => $2))`,
      [name, hours],
    ),
  );
}

async function orphans(): Promise<string[]> {
  const rows = await db.as(service, (s) =>
    s.query<{ list_orphan_media: string }>(
      `select * from public.list_orphan_media(24, 1000) as list_orphan_media`,
    ),
  );
  return rows.map((row) => row.list_orphan_media);
}

describe('arquivos órfãos', () => {
  it('lista só o que nenhuma linha usa e que já passou do prazo de envio', async () => {
    const { campaign, gm } = await createTable(db);
    const root = `campaigns/${campaign.id}`;
    const inUse = `${root}/cover/capa.webp`;
    const layer = `${root}/maps/camada.webp`;
    const orphan = `${root}/creatures/apagada.webp`;
    const shelf = `${root}/maps/estante.webp`;
    const fresh = `${root}/creatures/acabou-de-subir.webp`;
    await db.as(admin, (s) =>
      s.query(`update public.campaigns set cover_path = $1 where id = $2`, [inUse, campaign.id]),
    );
    await file(inUse, 48);
    await file(orphan, 48);
    await file(fresh, 1);
    await file(layer, 48);
    await file(shelf, 48);
    await db.as(gm, async (s) => {
      const folder = await s.one<{ id: string }>(
        `insert into public.library_folders (campaign_id, kind, name) values ($1, 'pasta', 'Pasta') returning id`,
        [campaign.id],
      );
      await s.query(
        `insert into public.library_entries (campaign_id, folder_id, title, image_path) values ($1, $2, 'Retrato', $3)`,
        [campaign.id, folder.id, shelf],
      );
    });
    const sessionId = (
      await db.as(admin, (s) =>
        s.one<{ id: string }>(
          `insert into public.sessions (campaign_id, number, title) values ($1, 99, 'Teste') returning id`,
          [campaign.id],
        ),
      )
    ).id;
    await db.as(admin, (s) =>
      s.query(
        `insert into public.session_maps (campaign_id, session_id, name, images) values ($1, $2, 'Mapa', $3)`,
        [campaign.id, sessionId, JSON.stringify([{ path: layer, x: 0, y: 0, width: 10 }])],
      ),
    );

    const listed = await orphans();
    expect(listed).toContain(orphan);
    expect(listed).not.toContain(inUse);
    expect(listed).not.toContain(layer);
    // Imagem guardada na Biblioteca Personalizada também está em uso.
    expect(listed).not.toContain(shelf);
    expect(listed).not.toContain(fresh);
  });

  it('arquivo de livro só é órfão quando o livro não existe mais', async () => {
    const { gm } = await createTable(db);
    const pack = await db.as(gm, (s) =>
      s.one<{ id: string }>(
        `insert into public.book_packs (book_key, name, category) values ('livro-orfao', 'Livro', 'player') returning id`,
      ),
    );
    const path = `${gm.id}/${pack.id}.json`;
    await db.as(gm, (s) =>
      s.query(
        `insert into public.book_sources (pack_id, path, file_name, byte_size) values ($1, $2, 'a.json', 1)`,
        [pack.id, path],
      ),
    );
    await db.as(admin, (s) =>
      s.query(
        `insert into storage.objects (bucket_id, name, created_at) values ('book-sources', $1, now() - interval '2 days')`,
        [path],
      ),
    );
    const list = () =>
      db.as(service, (s) => s.query(`select * from public.list_orphan_book_sources() as path`));
    expect(await list()).toEqual([]);
    await db.as(gm, (s) => s.query(`delete from public.book_packs where id = $1`, [pack.id]));
    expect(await list()).toEqual([{ path }]);
  });

  it('conta excluída: só os arquivos dela viram órfãos; os da conta ativa ficam', async () => {
    const importOriginal = async (email: string) => {
      const user = await db.createUser(email);
      const pack = await db.as(user, (s) =>
        s.one<{ id: string }>(
          `insert into public.book_packs (book_key, name, category) values ('mesmo-livro', 'Livro', 'player') returning id`,
        ),
      );
      const path = `${user.id}/${pack.id}.json`;
      await db.as(user, (s) =>
        s.query(
          `insert into public.book_sources (pack_id, path, file_name, byte_size) values ($1, $2, 'a.json', 1)`,
          [pack.id, path],
        ),
      );
      await db.as(admin, (s) =>
        s.query(
          `insert into storage.objects (bucket_id, name, created_at) values ('book-sources', $1, now() - interval '30 days')`,
          [path],
        ),
      );
      return { user, path };
    };
    const active = await importOriginal('ativa-livro@example.com');
    const leaving = await importOriginal('saindo-livro@example.com');
    const list = async () =>
      (
        await db.as(service, (s) =>
          s.query<{ path: string }>(`select * from public.list_orphan_book_sources() as path`),
        )
      ).map((row) => row.path);
    expect(await list()).not.toEqual(expect.arrayContaining([leaving.path]));
    await db.as(admin, (s) => s.query(`delete from auth.users where id = $1`, [leaving.user.id]));
    expect(await list()).toContain(leaving.path);
    expect(await list()).not.toContain(active.path);
  });

  it('só a chave secreta consegue listar', async () => {
    const { gm } = await createTable(db);
    await expectSqlError(
      db.as(gm, (s) => s.query(`select * from public.list_orphan_media()`)),
      '42501',
    );
  });
});
