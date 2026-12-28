// Errata estrutural de um livro: corrige números e campos curtos em quem JÁ importou o livro, sem
// ninguém reimportar e sem distribuir texto. Guarde os arquivos gerados fora do repositório.
//
//   node scripts/books/patch.mjs diff <antigo.book.json> <novo.book.json> > errata.json
//     Compara dois pacotes e gera só as correções de dados. O que é texto corrido, ou só existe no
//     pacote novo, aparece no aviso e fica de fora.
//   node scripts/books/patch.mjs check <errata.json> <antigo.book.json>
//     Aplica a errata numa cópia em memória e valida com o leitor do Codexveil.
//   SUPABASE_URL=... SERVICE_KEY=... node scripts/books/patch.mjs publish <errata.json> <antigo.book.json> "<resumo>"
//     Faz o check, publica e aplica nos livros importados. Altera dados de produção.
//   SUPABASE_URL=... SERVICE_KEY=... node scripts/books/patch.mjs edition <id do livro importado> "<resumo>"
//     O livro importado naquela conta vira a edição (com texto e entradas novas) e chega a quem já
//     tinha importado uma cópia dele. Quem nunca importou não recebe. Altera dados de produção.
//     A conta de criador não precisa disto: ao importar o arquivo novo no site, ele já vira edição.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const PROSE = new Set(['text', 'summary', 'description', 'lore', 'body']);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, ''));
const systemOf = (pack) =>
  /^codexveil\.([a-z0-9-]+)\.book$/.exec(pack.format)?.[1] ?? 'formato desconhecido';
const idOf = (entry) => `${entry.kind}:${entry.key}`;

/** A mesma regra do banco (`private.is_structural_value`), que é quem decide no fim. */
function isStructural(value, depth = 0) {
  if (value === undefined || depth > 4 || Buffer.byteLength(JSON.stringify(value)) > 900)
    return false;
  if (typeof value === 'string')
    return value.length <= 40 && !/[\n\r]/.test(value) && value.trim().split(/\s+/).length <= 6;
  if (Array.isArray(value)) return value.every((item) => isStructural(item, depth + 1));
  if (value && typeof value === 'object')
    return Object.entries(value).every(
      ([key, item]) =>
        isStructural(item, depth + 1) && (typeof item === 'number' || !PROSE.has(key)),
    );
  return true;
}

function compare(before, after, path, emit, skip) {
  if (isDeepStrictEqual(before, after)) return;
  if (after === undefined || path.some((segment) => PROSE.has(segment))) {
    skip();
    return;
  }
  const nested =
    before &&
    after &&
    typeof before === 'object' &&
    typeof after === 'object' &&
    Array.isArray(before) === Array.isArray(after) &&
    (!Array.isArray(before) || before.length === after.length);
  if (nested) {
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)]))
      compare(before[key], after[key], [...path, key], emit, skip);
  } else if (path.length <= 8 && isStructural(before ?? null) && isStructural(after)) {
    emit(path, before ?? null, after);
  } else skip();
}

function diff(oldPack, newPack) {
  if (oldPack.book.id !== newPack.book.id || systemOf(oldPack) !== systemOf(newPack))
    throw new Error('Os pacotes são de livros diferentes.');
  const previous = new Map(oldPack.entries.map((entry) => [idOf(entry), entry]));
  const ops = [];
  let prose = 0;
  let added = 0;
  for (const entry of newPack.entries) {
    const before = previous.get(idOf(entry));
    if (!before) added += 1;
    else if (entry.kind !== 'section')
      compare(
        before.data,
        entry.data,
        [],
        (path, from, to) => ops.push({ kind: entry.kind, key: entry.key, path, from, to }),
        () => {
          prose += 1;
        },
      );
  }
  return { patch: { systemId: systemOf(oldPack), bookId: oldPack.book.id, ops }, prose, added };
}

async function loadReader(use) {
  const root = new URL('../../packages/rpg-systems/', import.meta.url);
  const require = createRequire(new URL('package.json', root));
  const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);
  const server = await createServer({
    root: fileURLToPath(root),
    configFile: false,
    logLevel: 'error',
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  try {
    return use(await server.ssrLoadModule('/src/book-reader.ts'));
  } finally {
    await server.close();
  }
}

async function check(patch, pack) {
  if (patch.bookId !== pack.book.id || patch.systemId !== systemOf(pack))
    throw new Error('A errata não é deste livro.');
  if (!patch.ops?.length || patch.ops.length > 500)
    throw new Error(`A errata tem ${patch.ops?.length ?? 0} correções; o permitido é de 1 a 500.`);
  await loadReader(({ readBookPack }) => {
    // Parte do que está no banco: o pacote já lido (com os valores padrão).
    const copy = structuredClone({ ...pack, entries: readBookPack(pack).pack.entries });
    const entries = new Map(copy.entries.map((entry) => [idOf(entry), entry]));
    for (const op of patch.ops) {
      const label = `${idOf(op)} ${op.path.join('.')}`;
      if (
        op.kind === 'section' ||
        op.path.some((segment) => PROSE.has(segment)) ||
        !isStructural(op.from) ||
        !isStructural(op.to)
      )
        throw new Error(`${label}: a errata só aceita dados, não texto corrido.`);
      const parent = op.path
        .slice(0, -1)
        .reduce((value, segment) => value?.[segment], entries.get(idOf(op))?.data);
      const last = op.path.at(-1);
      if (!parent || !isDeepStrictEqual(parent[last] ?? null, op.from))
        throw new Error(`${label}: o valor atual não é ${JSON.stringify(op.from)}.`);
      parent[last] = op.to;
    }
    const { issues } = readBookPack(copy);
    if (issues.length)
      throw new Error(`A errata deixa entradas inválidas: ${JSON.stringify(issues.slice(0, 5))}`);
  });
}

function connect(note) {
  const { SUPABASE_URL: url, SERVICE_KEY: key } = process.env;
  if (!note || !url || !key) throw new Error('Informe o resumo, SUPABASE_URL e SERVICE_KEY.');
  const require = createRequire(new URL('../../packages/database/package.json', import.meta.url));
  const { createClient } = require('@supabase/supabase-js');
  return createClient(url, key, { auth: { persistSession: false } });
}

/** Aplica livro a livro: um erro não para os outros. */
async function applyTo(admin, packs, rpc) {
  let changed = 0;
  for (const pack of packs) {
    const { data, error } = await admin.rpc(rpc, { p_pack_id: pack });
    if (error)
      console.error(`livro ${pack}: ${error.message} (tenta de novo na próxima visita do dono)`);
    else if (data) changed += 1;
  }
  return changed;
}

async function publishEdition(packId, note) {
  const admin = connect(note);
  const { data: packs, error } = await admin.rpc('publish_book_edition', {
    p_pack_id: packId,
    p_note: note,
  });
  if (error) throw error;
  const changed = await applyTo(admin, packs, 'apply_book_edition_to');
  console.log(`Edição publicada: ${changed} de ${packs.length} livro(s) atualizado(s).`);
}

async function publish(patch, note) {
  const admin = connect(note);
  const { data: packs, error } = await admin.rpc('publish_book_patch', {
    p_system_id: patch.systemId,
    p_book_key: patch.bookId,
    p_note: note,
    p_ops: patch.ops,
  });
  if (error) throw error;
  const changed = await applyTo(admin, packs, 'apply_book_patches_to');
  console.log(`Errata publicada: ${changed} de ${packs.length} livro(s) corrigido(s).`);
}

const [command, first, second, note] = process.argv.slice(2);
if (command === 'diff' && second) {
  // Compara o que o leitor grava no banco (com os valores padrão), não o arquivo cru.
  const [before, after] = [readJson(first), readJson(second)];
  const { patch, prose, added } = await loadReader(({ readBookPack }) =>
    diff(
      { ...before, entries: readBookPack(before).pack.entries },
      { ...after, entries: readBookPack(after).pack.entries },
    ),
  );
  console.log(JSON.stringify(patch, null, 2));
  console.error(
    `${patch.ops.length} correção(ões) de dados. Fora da errata: ${prose} de texto, listas grandes ou remoção; ${added} entrada(s) nova(s).`,
  );
} else if ((command === 'check' || command === 'publish') && second) {
  const patch = readJson(first);
  await check(patch, readJson(second));
  console.error('Errata válida.');
  if (command === 'publish') await publish(patch, note);
} else if (command === 'edition' && second) {
  await publishEdition(first, second);
} else {
  console.error(
    'Uso: patch.mjs diff <antigo> <novo> | check <errata> <antigo> | publish <errata> <antigo> "<resumo>" | edition <livro> "<resumo>"',
  );
  process.exitCode = 1;
}
