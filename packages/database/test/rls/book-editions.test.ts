/**
 * Edição mais nova de um livro: chega sozinha a quem já importou uma cópia antiga, e a mais
 * ninguém. Todo o conteúdo é inventado.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  getBookEntry,
  importBookPack,
  listMyBookPacks,
  listMyBookRevisions,
  resumeBookUpdates,
  rollbackBookUpdate,
  updateMyBooks,
  type BookFileReader,
  type BookImportInput,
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

type Entry = BookImportInput['entries'][number];
const prose = (index: number, tag = '') =>
  `Regra inventada número ${index} para este teste, comprida o bastante para contar como texto corrido.${tag}`;
const power = (index: number, extra: object = {}): Entry => ({
  kind: 'feat',
  key: `poder-${index}`,
  name: `Poder ${index}`,
  data: { group: 'combate', text: prose(index), ...extra },
});
const powers = (total: number) => Array.from({ length: total }, (_, index) => power(index));

const importAs = (
  user: TestUser,
  id: string,
  entries: Entry[],
  options: { category?: string; parserVersion?: number; systemId?: string } = {},
) =>
  importBookPack(testClient(db, user), user.id, {
    systemId: options.systemId ?? 'tormenta20',
    book: {
      id,
      name: 'Livro de Teste',
      category: options.category ?? 'core',
      edition: 'Teste',
      origin: '',
    },
    parserVersion: options.parserVersion ?? 1,
    entries,
  });
const visit = (user: TestUser) =>
  updateMyBooks(testClient(db, user), user.id, {}, () => Promise.reject(new Error('sem leitor')));
const total = async (user: TestUser) =>
  (await listMyBookPacks(testClient(db, user), user.id))[0]?.entryCounts.feat;
const creator = async (name: string) => {
  const user = await db.createUser(name);
  await db.as(admin, (s) =>
    s.query(`update public.profiles set creator_features = true where id = $1`, [user.id]),
  );
  return user;
};

describe('edição mais nova do livro', () => {
  it('quem tem a cópia antiga recebe sozinho; quem nunca importou, não', async () => {
    const owner = await creator('criador-regra');
    const friend = await db.createUser('amigo-antigo');
    const stranger = await db.createUser('nunca-importou');
    const old = await importAs(friend, 'livro-regra', [
      ...powers(60),
      { ...power(900), name: 'Só no antigo' },
    ]);
    expect(await visit(friend)).toEqual({ changed: 0, failed: 0 });

    await importAs(owner, 'livro-regra', [power(0, { cost: 3 }), ...powers(200).slice(1)]);
    expect(await visit(stranger)).toEqual({ changed: 0, failed: 0 });
    expect(await visit(friend)).toEqual({ changed: 1, failed: 0 });

    const client = testClient(db, friend);
    // 200 da edição e a entrada que só ele tinha; o id do livro é o mesmo.
    expect(await listMyBookPacks(client, friend.id)).toMatchObject([
      { id: old.id, dataVersion: 2, updatesHeld: false, entryCounts: { feat: 201 } },
    ]);
    expect((await getBookEntry(client, old.id, 'feat', 'poder-0'))?.data).toMatchObject({
      cost: 3,
    });
    expect((await listMyBookRevisions(client))[0]).toMatchObject({
      added: 140,
      changed: 1,
      kept: 1,
      notes: ['Livro atualizado com o arquivo mais novo.'],
    });
    expect(await visit(friend)).toEqual({ changed: 0, failed: 0 });
    expect(await listMyBookPacks(testClient(db, stranger), stranger.id)).toEqual([]);

    // Quem envia o arquivo antigo depois já termina com o livro completo.
    await importAs(stranger, 'livro-regra', powers(60));
    expect(await total(stranger)).toBe(200);

    // Sem repetir o conteúdo: o livro igual ao do criador aponta para ele.
    const stored = await db.as(admin, (s) =>
      s.query(
        `select distinct e.pack_id from public.book_entries e
           join public.book_packs p on p.id = e.pack_id where p.book_key = 'livro-regra'`,
      ),
    );
    expect(stored).toHaveLength(2);
  });

  it('id copiado sem o conteúdo não dá acesso ao livro', async () => {
    const owner = await creator('criador-prova');
    await importAs(owner, 'livro-prova', powers(200));
    const fake = async (name: string, entries: Entry[]) => {
      const user = await db.createUser(name);
      await importAs(user, 'livro-prova', entries);
      expect(await visit(user)).toEqual({ changed: 0, failed: 0 });
      expect(await total(user)).toBe(entries.length);
    };
    // Chaves e nomes certos, texto inventado.
    await fake(
      'falso-texto',
      Array.from({ length: 200 }, (_, i) => power(i, { text: 'x' })),
    );
    // Sem parte de mestre, menos de 20% da edição não basta.
    await fake('falso-poucas', powers(20));
    await fake('falso-quase', powers(39));
    const enough = await db.createUser('prova-limite');
    await importAs(enough, 'livro-prova', powers(40));
    expect(await total(enough)).toBe(200);
    // Verdadeiras misturadas a um livro diferente.
    await fake('falso-outro', [
      ...powers(50),
      ...Array.from({ length: 50 }, (_, i) => power(1000 + i)),
    ]);
  });

  it('a prova e a leitura da mesa usam os mesmos tipos de jogador', async () => {
    const definitions = await db.as(admin, (s) =>
      s.one<{ proof: string; access: string }>(`
        select pg_get_functiondef(
          'private.is_player_book_kind(text,text)'::regprocedure
        ) as proof,
        pg_get_functiondef(
          'private.can_read_book_entry(uuid,text)'::regprocedure
        ) as access
      `),
    );
    const playerRule = (definition: string) => {
      const sql = definition.replace(/\s+/g, ' ').replaceAll('p.category', 'p_category');
      const kinds = /p_kind in \(([^)]+)\)/i.exec(sql)?.[1];
      const categories = /p_kind = 'section' and p_category in \(([^)]+)\)/i.exec(sql)?.[1];
      if (!kinds || !categories) throw new Error('Regra de leitura do jogador não encontrada.');
      return {
        kinds: kinds
          .split(',')
          .map((kind) => kind.trim())
          .sort(),
        categories: categories
          .split(',')
          .map((category) => category.trim())
          .sort(),
      };
    };
    expect(playerRule(definitions.proof)).toEqual(playerRule(definitions.access));
    const flags = await db.as(admin, (s) =>
      s.one(`
        select private.is_player_book_kind('section', 'core') as core,
               private.is_player_book_kind('section', 'player') as player,
               private.is_player_book_kind('section', 'setting') as setting,
               private.is_player_book_kind('section', 'gm') as gm,
               private.is_player_book_kind('section', 'adventure') as adventure,
               private.is_player_book_kind('section', 'monsters') as monsters,
               private.is_player_book_kind('tipo_desconhecido', 'core') as unknown_kind
      `),
    );
    expect(flags).toEqual({
      core: true,
      player: true,
      setting: true,
      gm: false,
      adventure: false,
      monsters: false,
      unknown_kind: false,
    });
  });

  it('copiar tudo o que a mesa libera e trocar a categoria não entrega a parte do mestre', async () => {
    const gm = await creator('criador-mesa');
    const player = await db.createUser('jogador-mesa');
    const campaign = await createCampaign(db, gm);
    await addMember(db, campaign.id, player);
    const id = 'livro-mesa';
    const sections = powers(10).map((entry) => ({ ...entry, kind: 'section' }));
    const source = await importAs(gm, id, [...powers(60), ...sections], {
      category: 'gm',
      systemId: 'dnd5e',
    });
    await db.as(gm, (s) =>
      s.query(
        `update public.campaigns
            set character_rules = jsonb_build_object('sourcebooks', jsonb_build_array($2::text))
          where id = $1`,
        [campaign.id, id],
      ),
    );

    // A consulta do jogador não filtra tipo nem limita o número de entradas.
    const visible = await db.as(player, (s) =>
      s.query<Entry>(
        `select kind, key, name, data from public.book_entries
          where pack_id = $1 order by sort_order`,
        [source.id],
      ),
    );
    expect(visible).toEqual(powers(60));
    const copy = await importAs(player, id, visible, { category: 'core', systemId: 'dnd5e' });
    expect(copy.entryCounts).toEqual({ feat: 60 });
    expect(await visit(player)).toEqual({ changed: 0, failed: 0 });
    const client = testClient(db, player);
    expect(await getBookEntry(client, copy.id, 'section', 'poder-0')).toBeNull();
    expect(await listMyBookRevisions(client)).toEqual([]);
    const mine = await db.as(player, (s) =>
      s.query<Entry>(
        `select kind, key, name, data from public.book_entries
          where pack_id = $1 order by sort_order`,
        [copy.id],
      ),
    );
    expect(mine).toEqual(visible);

    // Dizer que o texto lido na mesa é a parte do mestre também não prova a posse.
    const forged = [...visible, ...visible.slice(0, 10).map((e) => ({ ...e, kind: 'section' }))];
    const fake = await importAs(player, id, forged, { category: 'gm', systemId: 'dnd5e' });
    expect(fake.entryCounts).toEqual({ feat: 60, section: 10 });
    expect(await visit(player)).toEqual({ changed: 0, failed: 0 });
    expect(await listMyBookRevisions(client)).toEqual([]);
  });

  it('uma cópia antiga com a parte do mestre recebe mesmo com menos de 40 entradas', async () => {
    const owner = await creator('criador-misto');
    const friend = await db.createUser('amigo-misto');
    const id = 'livro-misto';
    const lair = (index: number) => `Covil da criatura. ${prose(index)}`;
    const monsters = powers(10).map((entry, index) => ({
      ...entry,
      kind: 'monster',
      data: { text: lair(index) },
    }));
    const old = await importAs(friend, id, [
      ...powers(5),
      ...monsters.slice(0, 5).map((entry, index) => ({
        ...entry,
        data: { text: lair(index), formatoAntigo: true },
      })),
    ]);
    await importAs(owner, id, [...powers(90), ...monsters]);

    // Metade da parte do mestre e 10% da edição, com os mesmos textos corridos.
    expect(await visit(friend)).toEqual({ changed: 1, failed: 0 });
    const client = testClient(db, friend);
    expect(await listMyBookPacks(client, friend.id)).toMatchObject([
      { id: old.id, entryCounts: { feat: 90, monster: 10 } },
    ]);
    expect((await getBookEntry(client, old.id, 'monster', 'poder-9'))?.name).toBe('Poder 9');

    const fewMasters = await db.createUser('poucos-monstros');
    const partial = await importAs(fewMasters, id, [...powers(60), ...monsters.slice(0, 4)]);
    expect(partial.entryCounts).toEqual({ feat: 60, monster: 4 });
    expect(await visit(fewMasters)).toEqual({ changed: 0, failed: 0 });

    const fewTotal = await db.createUser('pouco-total');
    const small = await importAs(fewTotal, id, [...powers(4), ...monsters.slice(0, 5)]);
    expect(small.entryCounts).toEqual({ feat: 4, monster: 5 });
    expect(await visit(fewTotal)).toEqual({ changed: 0, failed: 0 });
  });

  it('sem parte do mestre, uma cópia pequena com 20% da edição recebe o restante', async () => {
    const owner = await creator('criador-pequeno');
    const friend = await db.createUser('amigo-pequeno');
    await importAs(owner, 'livro-pequeno', powers(100));
    const pack = await importAs(friend, 'livro-pequeno', powers(20));
    expect(pack.entryCounts.feat).toBe(100);
    expect(await total(friend)).toBe(100);
  });

  it('mantém os limites de chaves e conteúdo da própria cópia', async () => {
    const owner = await creator('criador-limites');
    const id = 'livro-limites';
    await importAs(owner, id, powers(100));
    const wrongKeys = await db.createUser('chaves-insuficientes');
    const wrongText = await db.createUser('textos-insuficientes');
    const valid = await db.createUser('limites-exatos');
    const extras = Array.from({ length: 10 }, (_, i) => power(1000 + i));
    const changed = Array.from({ length: 25 }, (_, i) => power(25 + i, { text: 'Outro texto' }));

    // 39 de 50 chaves existem, mesmo com conteúdo suficiente.
    const keys = await importAs(wrongKeys, id, [...powers(39), ...extras, power(2000)]);
    expect(keys.entryCounts.feat).toBe(50);
    // 24 de 50 entradas iguais, mesmo com todas as chaves certas.
    const texts = await importAs(wrongText, id, [
      ...powers(24),
      power(24, { text: 'Outro texto' }),
      ...changed,
    ]);
    expect(texts.entryCounts.feat).toBe(50);
    // 40 de 50 chaves e 25 de 50 entradas iguais.
    const accepted = await importAs(valid, id, [...powers(25), ...changed.slice(0, 15), ...extras]);
    expect(accepted.entryCounts.feat).toBe(110);
  });

  it('uma entrada extra não impede a correção dos textos antigos', async () => {
    const owner = await creator('criador-extra');
    const friend = await db.createUser('amigo-extra');
    const newer = await db.createUser('leitor-mais-novo');
    const id = 'livro-extra';
    await importAs(owner, id, powers(50), { parserVersion: 2 });
    const entries = [
      ...powers(40),
      ...Array.from({ length: 10 }, (_, i) => power(40 + i, { text: 'Texto antigo' })),
      power(900),
    ];
    const old = await importAs(friend, id, entries, { parserVersion: 1 });
    const client = testClient(db, friend);
    expect(old.entryCounts.feat).toBe(51);
    expect(old.parserVersion).toBe(2);
    expect((await getBookEntry(client, old.id, 'feat', 'poder-40'))?.data).toMatchObject({
      text: prose(40),
    });
    expect((await getBookEntry(client, old.id, 'feat', 'poder-900'))?.name).toBe('Poder 900');
    expect((await listMyBookRevisions(client))[0]).toMatchObject({
      added: 0,
      changed: 10,
      kept: 1,
    });

    // O leitor mais novo continua tendo prioridade quando o arquivo tem entradas extras.
    const recent = await importAs(newer, id, entries, { parserVersion: 3 });
    expect(recent.parserVersion).toBe(3);
    expect(
      (await getBookEntry(testClient(db, newer), recent.id, 'feat', 'poder-40'))?.data,
    ).toMatchObject({ text: 'Texto antigo' });
    expect(await listMyBookRevisions(testClient(db, newer))).toEqual([]);
  });

  it('um erro não trava os outros livros e cada chamada aplica no máximo uma edição', async () => {
    const owner = await creator('criador-lote');
    const friend = await db.createUser('amigo-lote');
    const client = testClient(db, friend);
    const ids = ['lote-a', 'lote-b', 'lote-c', 'lote-d'];
    const broken = await importAs(friend, 'lote-a', powers(10));
    for (const id of ids.slice(1)) await importAs(friend, id, powers(10));
    for (const id of ids) await importAs(owner, id, powers(20));

    // Simula o limite do gatilho de escrita sem criar seis mil entradas.
    await db.as(admin, (s) =>
      s.query(`update public.book_packs set entry_total = 6000 where id = $1`, [broken.id]),
    );
    const first = await client.rpc('apply_my_book_patches');
    expect(first.error).toBeNull();
    expect(first.data).toBe(1);
    const counts = async () =>
      Object.fromEntries(
        (await listMyBookPacks(client, friend.id)).map((pack) => [
          pack.bookKey,
          pack.entryCounts.feat,
        ]),
      );
    expect(await counts()).toEqual({
      'lote-a': 10,
      'lote-b': 20,
      'lote-c': 10,
      'lote-d': 10,
    });

    // O mesmo livro com erro conta uma vez, mesmo com várias chamadas na visita.
    expect(await visit(friend)).toEqual({ changed: 2, failed: 1 });
    expect(await counts()).toEqual({
      'lote-a': 10,
      'lote-b': 20,
      'lote-c': 20,
      'lote-d': 20,
    });
    expect(await visit(friend)).toEqual({ changed: 0, failed: 1 });
    const report = await client.rpc('apply_my_book_patches_report', { p_skip: [] });
    expect(report.error).toBeNull();
    expect(report.data).toEqual({ changed: 0, failed: 1, failedIds: [broken.id] });
    expect((await client.rpc('apply_my_book_patches')).data).toBe(0);

    // A falha desfez também a marca de edição conferida.
    await db.as(admin, (s) =>
      s.query(`update public.book_packs set entry_total = 10 where id = $1`, [broken.id]),
    );
    await importAs(owner, 'lote-e', powers(20));
    const imported = await importAs(friend, 'lote-e', powers(10));
    expect(imported.entryCounts.feat).toBe(20);
    expect((await counts())['lote-a']).toBe(20);
    expect(await visit(friend)).toEqual({ changed: 0, failed: 0 });
  });

  it('o arquivo de outra pessoa nunca vira a edição, e um arquivo pior do criador também não', async () => {
    const owner = await creator('criador-pior');
    const friend = await db.createUser('amigo-pior');
    await importAs(owner, 'livro-pior', powers(100));
    // Arquivo mais novo que a edição: fica como a pessoa enviou e não passa para ninguém.
    await importAs(friend, 'livro-pior', powers(120));
    expect(await total(friend)).toBe(120);
    expect(await visit(owner)).toEqual({ changed: 0, failed: 0 });
    expect(await total(owner)).toBe(100);

    // O criador volta com um arquivo incompleto: recebe de novo a edição.
    await importAs(owner, 'livro-pior', powers(80));
    expect(await total(owner)).toBe(100);
    const [edition] = await db.as(admin, (s) =>
      s.query(
        `select version, entry_total from private.book_editions where book_key = 'livro-pior'`,
      ),
    );
    expect(edition).toEqual({ version: 1, entry_total: 100 });
  });

  it('o criador não publica com leitor antigo nem com perda de texto nas mesmas chaves', async () => {
    const owner = await creator('criador-qualidade');
    const id = 'livro-qualidade';
    const client = testClient(db, owner);
    await importAs(owner, id, powers(50), { parserVersion: 3 });
    const edition = () =>
      db.as(admin, (s) =>
        s.one(
          `select version, parser_version, entry_total, category
             from private.book_editions
            where system_id = 'tormenta20' and book_key = $1`,
          [id],
        ),
      );
    const original = { version: 1, parser_version: 3, entry_total: 50, category: 'core' };
    expect(await edition()).toEqual(original);

    // Mais conteúdo, mas gerado por um leitor anterior.
    const older = await importAs(owner, id, [power(0, { cost: 7 }), ...powers(50).slice(1)], {
      parserVersion: 2,
      category: 'player',
    });
    expect(await edition()).toEqual(original);
    expect(older.parserVersion).toBe(3);
    expect((await getBookEntry(client, older.id, 'feat', 'poder-0'))?.data).toEqual(power(0).data);

    // Todas as chaves continuam presentes, mas dez textos foram perdidos.
    const shorter = await importAs(
      owner,
      id,
      [...powers(40), ...Array.from({ length: 10 }, (_, i) => power(40 + i, { text: 'x' }))],
      { parserVersion: 3, category: 'gm' },
    );
    expect(await edition()).toEqual(original);
    expect((await getBookEntry(client, shorter.id, 'feat', 'poder-40'))?.data).toMatchObject({
      text: prose(40),
    });

    // Uma publicação válida também atualiza a categoria da edição.
    await importAs(owner, id, powers(51), { parserVersion: 4, category: 'setting' });
    expect(await edition()).toEqual({
      version: 2,
      parser_version: 4,
      entry_total: 51,
      category: 'setting',
    });
  });

  it('dá para voltar; só uma edição mais nova, ou aceitar de novo, traz outra vez', async () => {
    const owner = await creator('criador-volta');
    const friend = await db.createUser('amigo-volta');
    const client = testClient(db, friend);
    const pack = await importAs(friend, 'livro-volta', powers(50));
    await importAs(owner, 'livro-volta', powers(90));
    await visit(friend);
    expect(await total(friend)).toBe(90);
    await rollbackBookUpdate(client, pack.id);
    expect(await total(friend)).toBe(50);
    expect((await listMyBookPacks(client, friend.id))[0]?.updatesHeld).toBe(true);
    expect(await visit(friend)).toEqual({ changed: 0, failed: 0 });
    await resumeBookUpdates(client, pack.id);
    expect(await total(friend)).toBe(90);
    await rollbackBookUpdate(client, pack.id);
    await importAs(owner, 'livro-volta', powers(95));
    expect(await visit(friend)).toEqual({ changed: 1, failed: 0 });
    expect(await total(friend)).toBe(95);
  });

  it('o leitor novo, lendo o arquivo antigo da pessoa, não desfaz a edição', async () => {
    const owner = await creator('criador-leitor');
    const friend = await db.createUser('amigo-leitor');
    const pack = await importAs(friend, 'livro-leitor', powers(50));
    await importAs(owner, 'livro-leitor', [power(0, { cost: 7 }), ...powers(90).slice(1)]);
    await visit(friend);
    const old: BookFileReader = {
      writeBookPack: (value) => value,
      readBookPack: () => ({
        pack: {
          systemId: 'tormenta20',
          book: { id: 'livro-leitor', name: '', category: 'core', edition: '', origin: '' },
          entries: [power(0, { cost: 1 }), power(500)],
        },
      }),
    };
    const client = testClient(db, friend);
    await updateMyBooks(client, friend.id, { tormenta20: 9 }, () => Promise.resolve(old));
    expect((await getBookEntry(client, pack.id, 'feat', 'poder-0'))?.data).toMatchObject({
      cost: 7,
    });
    expect(await total(friend)).toBe(91);
    expect((await listMyBookPacks(client, friend.id))[0]?.parserVersion).toBe(9);
  });

  it('usuário não lê nem publica edição, nem muda a versão do próprio livro', async () => {
    const owner = await creator('criador-acesso');
    const friend = await db.createUser('amigo-acesso');
    const pack = await importAs(owner, 'livro-acesso', powers(60));
    const mine = await importAs(friend, 'livro-acesso', powers(50));
    for (const user of [owner, friend]) {
      for (const sql of [
        `select * from private.book_editions`,
        `select * from private.book_edition_entries`,
        `select public.publish_book_edition('${pack.id}', 'x')`,
        `select public.apply_book_edition_to('${mine.id}')`,
        `update public.book_packs set edition_version = 0 where id = '${mine.id}'`,
        `select edition_version from public.book_packs`,
      ])
        await expectSqlError(
          db.as(user, (s) => s.query(sql)),
          '42501',
        );
    }
    // O script de publicação usa a chave de serviço e recebe os livros que faltam atualizar.
    const third = await db.createUser('amigo-script');
    const late = await importAs(third, 'livro-script', powers(50));
    const full = await importAs(friend, 'livro-script', powers(70));
    const ids = await db.as(service, (s) =>
      s.query<{ id: string }>(`select public.publish_book_edition($1, 'Texto completo.') as id`, [
        full.id,
      ]),
    );
    expect(ids).toEqual([{ id: late.id }]);
    await db.as(service, (s) => s.query(`select public.apply_book_edition_to($1)`, [late.id]));
    expect(await total(third)).toBe(70);
  });
});
