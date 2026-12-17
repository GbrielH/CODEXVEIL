/**
 * Atualização automática de livros, de ponta a ponta no banco de teste: as consultas do site e do
 * app, o leitor real de pacotes, as migrações e o RLS. Todo o conteúdo é inventado.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as reader from '../../../rpg-systems/src/book-reader';
import {
  deleteBookPack,
  getBookEntry,
  importBookPack,
  listMyBookPacks,
  listMyBookRevisions,
  markBookUpdatesSeen,
  resumeBookUpdates,
  rollbackBookUpdate,
  updateMyBooks,
  type BookFileReader,
} from '../../src/index';
import { testClient } from '../support/client';
import { addMember, createCampaign } from '../support/fixtures';
import { TestDatabase, admin, expectSqlError, service, type TestUser } from '../support/pglite';

let db: TestDatabase;
beforeAll(async () => {
  db = await TestDatabase.create();
});
afterAll(async () => {
  await db.close();
});

/** Pacote como sai do extrator: a ameaça veio sem pontos de vida (o leitor grava o padrão, 1). */
const MISSING_HP = 1;
function brokenPack(id: string) {
  return {
    format: 'codexveil.tormenta20.book',
    version: 1,
    book: { id, name: 'Livro de Teste', category: 'core', edition: 'Teste', origin: 'Inventado' },
    entries: [
      {
        kind: 'species',
        key: 'povo-teste',
        name: 'Povo de Teste',
        data: { summary: 'Inventado.', attributes: { for: 2 }, speed: 6 },
      },
      {
        kind: 'monster',
        key: 'golem-teste',
        name: 'Golem de Teste',
        data: { type: 'Construto', challenge: '3', description: 'Inventado.' },
      },
    ],
  };
}

async function importAs(user: TestUser, bookId: string, keepSource = true) {
  const raw = brokenPack(bookId);
  const { pack, issues } = reader.readBookPack(raw);
  expect(issues).toEqual([]);
  const bytes = new TextEncoder().encode(JSON.stringify(raw)).buffer;
  return importBookPack(testClient(db, user), user.id, {
    ...pack,
    parserVersion: 1,
    ...(keepSource ? { source: { fileName: 'teste.book.json', bytes } } : {}),
  });
}

/** Leitor "corrigido": passa a reconhecer a vida do golem e traz uma entrada nova. */
function fixedReader(hitPoints: number): BookFileReader {
  return {
    writeBookPack: reader.writeBookPack,
    readBookPack: (input) => {
      const { pack } = reader.readBookPack(input);
      const entries = pack.entries.map((entry) =>
        entry.key === 'golem-teste'
          ? { ...entry, data: { ...(entry.data as object), hitPoints } }
          : entry,
      );
      const added = {
        kind: 'species',
        key: 'povo-novo',
        name: 'Povo Novo',
        data: { summary: 'Inventado.' },
      };
      return { pack: { ...pack, entries: [...entries, added] } };
    },
  };
}

const updateWith = (user: TestUser, version: number, loaded: BookFileReader) =>
  updateMyBooks(testClient(db, user), user.id, { tormenta20: version }, () =>
    Promise.resolve(loaded),
  );
const update = (user: TestUser, version: number, hitPoints = 60) =>
  updateWith(user, version, fixedReader(hitPoints));

async function golemHp(user: TestUser, packId: string) {
  const entry = await getBookEntry(testClient(db, user), packId, 'monster', 'golem-teste');
  return (entry?.data as { hitPoints: number }).hitPoints;
}

async function publish(bookId: string, ops: unknown[]) {
  const packs = await db.as(service, (s) =>
    s.query<{ id: string }>(
      `select public.publish_book_patch('tormenta20', $1, 'Corrige os pontos de vida.', $2::jsonb) as id`,
      [bookId, JSON.stringify(ops)],
    ),
  );
  for (const { id } of packs)
    await db.as(service, (s) => s.query(`select public.apply_book_patches_to($1)`, [id]));
  return packs.map((pack) => pack.id);
}
const hpPatch = (from: number, to: number) => [
  { kind: 'monster', key: 'golem-teste', path: ['hitPoints'], from, to },
];

async function createSheet(user: TestUser, bookId: string) {
  const sheet = { identity: { raceKey: `${bookId}:povo-teste`, sourcebooks: [bookId] } };
  await db.as(user, (s) =>
    s.one(
      `select public.create_character('Ficha', 'tormenta20', null, $1::jsonb, '[]'::jsonb) as id`,
      [JSON.stringify(sheet)],
    ),
  );
}
const sheets = (user: TestUser) =>
  db.as(admin, (s) => s.query(`select * from public.characters where owner_id = $1`, [user.id]));

async function expectNothing(user: TestUser) {
  for (const table of ['book_packs', 'book_entries', 'book_sources', 'book_revisions'])
    expect(await db.as(user, (s) => s.query(`select * from public.${table}`))).toEqual([]);
  expect(
    await db.as(user, (s) =>
      s.query(`select name from storage.objects where bucket_id = 'book-sources'`),
    ),
  ).toEqual([]);
  await expectSqlError(
    db.as(user, (s) => s.query(`select * from public.book_patches`)),
    '42501',
  );
}

describe('atualização automática de livros', () => {
  it('leitor novo: quem importou recebe a correção com a ficha intacta; quem não importou, nada', async () => {
    const owner = await db.createUser('dona-livro');
    const other = await db.createUser('sem-livro');
    const pack = await importAs(owner, 'livro-leitor');
    await createSheet(owner, 'livro-leitor');
    const before = await sheets(owner);
    expect(before).toHaveLength(1);
    expect(await golemHp(owner, pack.id)).toBe(MISSING_HP);

    expect(await update(owner, 2)).toEqual({ changed: 1, failed: 0 });
    expect(await update(other, 2)).toEqual({ changed: 0, failed: 0 });

    expect(await golemHp(owner, pack.id)).toBe(60);
    expect(await sheets(owner)).toEqual(before);
    const client = testClient(db, owner);
    // O mesmo livro (id e chaves), com a versão nova e a entrada nova contada.
    expect((await listMyBookPacks(client, owner.id))[0]).toMatchObject({
      id: pack.id,
      parserVersion: 2,
      dataVersion: 2,
      entryCounts: { species: 2, monster: 1 },
    });
    const [revision] = await listMyBookRevisions(client, { unseenOnly: true });
    expect(revision).toMatchObject({
      bookName: 'Livro de Teste',
      version: 2,
      added: 1,
      changed: 1,
    });
    expect(revision?.items[0]).toMatchObject({
      key: 'golem-teste',
      fields: [{ field: 'hitPoints', from: MISSING_HP, to: 60 }],
    });
    await expectNothing(other);

    // Já em dia: não repete. O aviso some depois de lido, o histórico fica.
    expect(await update(owner, 2)).toEqual({ changed: 0, failed: 0 });
    await markBookUpdatesSeen(client);
    expect(await listMyBookRevisions(client, { unseenOnly: true })).toEqual([]);
    expect(await listMyBookRevisions(client)).toHaveLength(1);
  });

  it('voltar a versão restaura tudo e só uma versão mais nova atualiza de novo', async () => {
    const owner = await db.createUser('dona-volta');
    const client = testClient(db, owner);
    const pack = await importAs(owner, 'livro-volta');
    await update(owner, 2);
    await rollbackBookUpdate(client, pack.id);
    expect(await golemHp(owner, pack.id)).toBe(MISSING_HP);
    expect(await getBookEntry(client, pack.id, 'species', 'povo-novo')).toBeNull();
    const [held] = await listMyBookPacks(client, owner.id);
    expect(held).toMatchObject({ dataVersion: 1, parserVersion: 1, updatesHeld: true });
    expect(held?.entryCounts).toEqual({ species: 1, monster: 1 });
    await expect(rollbackBookUpdate(client, pack.id)).rejects.toThrow();

    expect(await update(owner, 2)).toEqual({ changed: 0, failed: 0 });
    expect(await update(owner, 3, 70)).toEqual({ changed: 1, failed: 0 });
    expect(await golemHp(owner, pack.id)).toBe(70);

    await rollbackBookUpdate(client, pack.id);
    await resumeBookUpdates(client, pack.id);
    expect(await update(owner, 3, 70)).toEqual({ changed: 1, failed: 0 });
    expect(await golemHp(owner, pack.id)).toBe(70);
  });

  it('errata: entra sozinha em quem já tem o livro, sobrevive ao reprocessamento e pode ser desfeita', async () => {
    const owner = await db.createUser('dona-errata');
    const other = await db.createUser('sem-errata');
    const client = testClient(db, owner);
    const pack = await importAs(owner, 'livro-errata');
    await createSheet(owner, 'livro-errata');
    const before = await sheets(owner);

    expect(await publish('livro-errata', hpPatch(MISSING_HP, 45))).toEqual([pack.id]);
    expect(await golemHp(owner, pack.id)).toBe(45);
    expect(await sheets(owner)).toEqual(before);
    expect((await listMyBookRevisions(client))[0]).toMatchObject({
      changed: 1,
      notes: ['Corrige os pontos de vida.'],
    });
    await expectNothing(other);
    await expectSqlError(
      db.as(owner, (s) => s.query(`select * from public.book_patches`)),
      '42501',
    );

    // O reprocessamento parte do arquivo original (sem vida) e reaplica a errata.
    await updateWith(owner, 2, reader);
    expect(await golemHp(owner, pack.id)).toBe(45);

    await rollbackBookUpdate(client, pack.id);
    expect(await golemHp(owner, pack.id)).toBe(MISSING_HP);
    await updateWith(owner, 2, reader);
    expect(await golemHp(owner, pack.id)).toBe(MISSING_HP);

    // Uma errata mais nova traz também as anteriores.
    await publish('livro-errata', hpPatch(45, 48));
    expect(await golemHp(owner, pack.id)).toBe(48);

    // Quem importa depois já recebe o livro corrigido.
    const late = await importAs(other, 'livro-errata');
    expect(await golemHp(other, late.id)).toBe(48);
  });

  it('a errata recusa texto corrido e não sobrescreve valor diferente do esperado', async () => {
    const owner = await db.createUser('dona-texto');
    const pack = await importAs(owner, 'livro-texto');
    const op = { kind: 'monster', key: 'golem-teste', from: null };
    const prose = 'Este trecho comprido imita um parágrafo copiado do livro e não pode passar.';
    for (const bad of [
      { ...op, path: ['senses'], to: prose },
      { ...op, path: ['description'], to: 'curto' },
      { ...op, path: ['abilities'], to: [{ name: 'Curto', text: 'curto' }] },
      { ...op, kind: 'section', path: ['order'], to: 1 },
      { kind: 'monster', key: 'golem-teste', path: ['hitPoints'], to: 5 },
    ])
      await expectSqlError(publish('livro-texto', [bad]), '23514');
    await publish('livro-texto', hpPatch(10, 99));
    expect(await golemHp(owner, pack.id)).toBe(MISSING_HP);
    expect(await listMyBookRevisions(testClient(db, owner))).toEqual([]);
    await expectSqlError(
      db.as(owner, (s) =>
        s.query(`select public.publish_book_patch('tormenta20', 'livro-texto', 'x', '[]'::jsonb)`),
      ),
      '42501',
    );
  });

  it('conteúdo dividido entre pessoas: atualizar ou voltar uma não mexe nas outras', async () => {
    const ana = await db.createUser('ana-dividido');
    const beto = await db.createUser('beto-dividido');
    const caio = await db.createUser('caio-dividido');
    const anaPack = await importAs(ana, 'livro-dividido');
    const betoPack = await importAs(beto, 'livro-dividido');
    const caioPack = await importAs(caio, 'livro-dividido');

    await update(ana, 2);
    expect(await golemHp(ana, anaPack.id)).toBe(60);
    expect(await golemHp(beto, betoPack.id)).toBe(MISSING_HP);
    expect(await golemHp(caio, caioPack.id)).toBe(MISSING_HP);
    await update(beto, 2);
    expect(await golemHp(beto, betoPack.id)).toBe(60);
    expect(await golemHp(caio, caioPack.id)).toBe(MISSING_HP);

    // Iguais de novo: cada conteúdo ocupa espaço uma vez só.
    const stored = () =>
      db.as(admin, (s) =>
        s.query(
          `select distinct e.pack_id from public.book_entries e
             join public.book_packs p on p.id = e.pack_id where p.book_key = 'livro-dividido'`,
        ),
      );
    expect(await stored()).toHaveLength(2);

    await rollbackBookUpdate(testClient(db, ana), anaPack.id);
    expect(await golemHp(ana, anaPack.id)).toBe(MISSING_HP);
    expect(await golemHp(beto, betoPack.id)).toBe(60);
    expect(await stored()).toHaveLength(2);
  });

  it('o arquivo original é só do dono: nem outro mestre da mesa lê, e sai junto com o livro', async () => {
    const owner = await db.createUser('dona-arquivo');
    const coGm = await db.createUser('comestre-arquivo');
    const campaign = await createCampaign(db, owner);
    await addMember(db, campaign.id, coGm, 'gm');
    const pack = await importAs(owner, 'livro-arquivo');
    await db.as(owner, (s) =>
      s.query(
        `update public.campaigns set character_rules = '{"sourcebooks":["livro-arquivo"]}'::jsonb where id = $1`,
        [campaign.id],
      ),
    );
    await update(owner, 2);

    // O outro mestre lê o livro liberado (já corrigido), mas não o arquivo nem o histórico.
    expect(await golemHp(coGm, pack.id)).toBe(60);
    for (const table of ['book_sources', 'book_revisions'])
      expect(await db.as(coGm, (s) => s.query(`select * from public.${table}`))).toEqual([]);
    const path = `${owner.id}/${pack.id}.json`;
    const sign = (user: TestUser) =>
      testClient(db, user).storage.from('book-sources').createSignedUrl(path, 60);
    expect((await sign(owner)).data).not.toBeNull();
    expect((await sign(coGm)).data).toBeNull();
    await expectSqlError(
      db.as(coGm, (s) =>
        s.query(`insert into storage.objects (bucket_id, name) values ('book-sources', $1)`, [
          `${coGm.id}/${pack.id}.json`,
        ]),
      ),
      '42501',
    );
    // Nem atualiza ou desfaz o livro de outra pessoa.
    for (const call of [
      'begin_book_update($1, 9)',
      'rollback_book_update($1)',
      'resume_book_updates($1)',
    ])
      await expectSqlError(
        db.as(coGm, (s) => s.query(`select public.${call}`, [pack.id])),
        '42501',
      );

    const [source] = await db.as(owner, (s) =>
      s.query<{ sha256: string; reconstructed: boolean }>(`select * from public.book_sources`),
    );
    expect(source?.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(source?.reconstructed).toBe(false);
    await deleteBookPack(testClient(db, owner), pack.id);
    expect(
      await db.as(admin, (s) => s.query(`select 1 from storage.objects where name = $1`, [path])),
    ).toEqual([]);
  });

  it('livro importado antes desta função: remonta o arquivo da própria conta, sem reimportar', async () => {
    const owner = await db.createUser('dona-antiga');
    const pack = await importAs(owner, 'livro-antigo', false);
    expect(await update(owner, 2)).toEqual({ changed: 1, failed: 0 });
    expect(await golemHp(owner, pack.id)).toBe(60);
    expect(
      await db.as(owner, (s) => s.query(`select reconstructed from public.book_sources`)),
    ).toEqual([{ reconstructed: true }]);
  });

  it('falha mantém o livro e permite tentar de novo; o que o leitor deixa de trazer não some', async () => {
    const owner = await db.createUser('dona-falha');
    const pack = await importAs(owner, 'livro-falha');
    const client = testClient(db, owner);
    const broken: BookFileReader = {
      writeBookPack: reader.writeBookPack,
      readBookPack: () => {
        throw new Error('leitor quebrado (esperado neste teste)');
      },
    };
    expect(await updateWith(owner, 2, broken)).toEqual({ changed: 0, failed: 1 });
    expect((await listMyBookPacks(client, owner.id))[0]).toMatchObject({
      isReady: true,
      parserVersion: 1,
    });

    const partial: BookFileReader = {
      writeBookPack: reader.writeBookPack,
      readBookPack: (input) => {
        const { pack: file } = fixedReader(60).readBookPack(input);
        const entries = file.entries.filter((entry) => entry.kind === 'monster');
        return { pack: { ...file, entries } };
      },
    };
    expect(await updateWith(owner, 2, partial)).toEqual({ changed: 1, failed: 0 });
    expect(await getBookEntry(client, pack.id, 'species', 'povo-teste')).not.toBeNull();
    expect((await listMyBookRevisions(client))[0]?.kept).toBe(1);
  });

  it('livro dividido por duas pessoas: a cópia em bloco mantém os totais de espaço', async () => {
    const entries = Array.from({ length: 1200 }, (_, index) => ({
      kind: 'feat',
      key: `poder-${index}`,
      name: `Poder ${index}`,
      data: { group: 'combate', text: `Inventado ${index}. `.repeat(20) },
    }));
    const book = {
      id: 'livro-grande',
      name: 'Grande',
      category: 'core',
      edition: 'Teste',
      origin: '',
    };
    for (const name of ['ana-grande', 'beto-grande']) {
      const user = await db.createUser(name);
      await importBookPack(testClient(db, user), user.id, {
        systemId: 'tormenta20',
        book,
        entries,
      });
    }
    const op = { kind: 'feat', key: 'poder-7', path: ['prerequisite'], from: null, to: 'For 1' };
    await publish('livro-grande', [op]);
    const totals = await db.as(admin, (s) =>
      s.query(
        `select p.entry_total, count(e.id)::int as rows,
                p.content_bytes = coalesce(sum(pg_column_size(e.data) + octet_length(e.name)), 0) as exact
           from public.book_packs p left join public.book_entries e on e.pack_id = p.id
          where p.book_key = 'livro-grande' group by p.id order by p.entry_total`,
      ),
    );
    expect(totals).toEqual([
      { entry_total: 0, rows: 0, exact: true },
      { entry_total: 1200, rows: 1200, exact: true },
    ]);
  }, 60_000);

  it('Golem desperto importado sem as opções: o leitor atual as monta e só ele aparece como corrigido', async () => {
    const owner = await db.createUser('dona-golem');
    const client = testClient(db, owner);
    const options = (names: string[]) => names.map((name) => `- ${name}. Inventado.`).join('\n');
    // Como um leitor antigo gravou: sem o campo `choices`, que ele não conhecia.
    const species = (key: string, name: string, abilities: unknown[] = []) => ({
      kind: 'species',
      key,
      name,
      data: { summary: '', attributes: {}, variants: [], size: 'medio', speed: 6, abilities },
    });
    const pack = await importBookPack(client, owner.id, {
      systemId: 'tormenta20',
      book: { id: 'livro-golem', name: 'Livro', category: 'core', edition: 'T', origin: '' },
      entries: [
        species('outra', 'Outra raça'),
        species('golem-desperto', 'Golem desperto', [
          { name: 'Chassi', text: `Intro.\n${options(['Ferro', 'Carne'])}` },
          { name: 'Fonte de energia', text: `Intro.\n${options(['Sagrada', 'Vapor'])}` },
          { name: 'Tamanho', text: `Intro.\n${options(['Pequeno', 'Médio'])}` },
        ]),
      ],
      parserVersion: 1,
    });
    const result = await updateMyBooks(client, owner.id, reader.BOOK_PARSER_VERSIONS, () =>
      Promise.resolve(reader),
    );
    expect(result).toEqual({ changed: 1, failed: 0 });
    const entry = await getBookEntry(client, pack.id, 'species', 'golem-desperto');
    expect((entry?.data as { choices: { name: string }[] }).choices.map((c) => c.name)).toEqual([
      'Chassi',
      'Fonte de energia',
      'Tamanho',
    ]);
    const [revision] = await listMyBookRevisions(client);
    expect(revision).toMatchObject({ added: 0, changed: 1, items: [{ key: 'golem-desperto' }] });
  });
});
