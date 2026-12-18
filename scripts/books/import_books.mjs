// Importa os pacotes de livros na conta do responsável, como ele faria em "Meus livros".
// Usa a chave administrativa só para abrir uma sessão da própria conta (link mágico verificado
// aqui); a importação roda com essa sessão, sob as regras de acesso (RLS) de sempre.
// Uso: SUPABASE_URL=... SERVICE_KEY=... ANON_KEY=... node import-books.mjs <email> <pasta> <arquivo...>
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../packages/database/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const [email, folder, ...files] = process.argv.slice(2);
const url = process.env.SUPABASE_URL;
const admin = createClient(url, process.env.SERVICE_KEY, { auth: { persistSession: false } });
const user = createClient(url, process.env.ANON_KEY, { auth: { persistSession: false } });

const { data: link, error: linkError } = await admin.auth.admin.generateLink({
  type: 'magiclink',
  email,
});
if (linkError) throw linkError;
const { data: session, error: otpError } = await user.auth.verifyOtp({
  type: 'magiclink',
  token_hash: link.properties.hashed_token,
});
if (otpError) throw otpError;
const ownerId = session.user.id;
console.log('sessão aberta para', email);
if (files.length === 0) process.exit(0);

for (const file of files) {
  let source = readFileSync(`${folder}/${file}`);
  const pack = JSON.parse(source.toString('utf8'));
  const systemId =
    pack.format === 'codexveil.tormenta20.book'
      ? 'tormenta20'
      : pack.format === 'codexveil.assimilacao.book'
        ? 'assimilacao'
        : pack.format === 'codexveil.triangle-agency.book'
          ? 'triangle-agency'
          : pack.format === 'codexveil.ordem2.book'
            ? 'ordem2'
            : pack.format === 'codexveil.cyberpunk-red.book'
              ? 'cyberpunk-red'
              : 'dnd5e';
  const { data: removed, error: removeError } = await user
    .from('book_packs')
    .delete()
    .eq('owner_id', ownerId)
    .eq('book_key', pack.book.id)
    .select('id');
  if (removeError) throw removeError;
  if (removed.length)
    await user.storage
      .from('book-sources')
      .remove(removed.map((row) => `${ownerId}/${row.id}.json`));
  const { data: created, error } = await user
    .from('book_packs')
    .insert({
      system_id: systemId,
      book_key: pack.book.id,
      name: pack.book.name,
      category: pack.book.category,
      edition: pack.book.edition,
      origin: pack.book.origin,
    })
    .select('id')
    .single();
  if (error) throw error;
  // O original fica na área privada da conta, para reprocessar sem reimportar (como no site). As
  // imagens já têm bucket próprio: ficam fora da cópia se o arquivo passar do limite de 30 MB.
  const tooBig = source.length > 30 * 1024 * 1024;
  if (tooBig) source = Buffer.from(JSON.stringify({ ...pack, assets: undefined }));
  const path = `${ownerId}/${created.id}.json`;
  const { error: uploadError } = await user.storage
    .from('book-sources')
    .upload(path, source, { contentType: 'application/json' });
  if (uploadError) throw uploadError;
  const { error: sourceError } = await user.from('book_sources').insert({
    pack_id: created.id,
    path,
    file_name: file,
    byte_size: source.length,
    sha256: createHash('sha256').update(source).digest('hex'),
    reconstructed: tooBig,
  });
  if (sourceError) throw sourceError;
  const counts = {};
  let batch = [];
  let bytes = 0;
  const flush = async () => {
    if (!batch.length) return;
    const { error: insertError } = await user.from('book_entries').insert(batch);
    if (insertError) throw insertError;
    batch = [];
    bytes = 0;
  };
  for (const [index, entry] of pack.entries.entries()) {
    const size = JSON.stringify(entry.data ?? {}).length + entry.name.length + 100;
    if (batch.length && (bytes + size > 900_000 || batch.length >= 400)) await flush();
    batch.push({
      pack_id: created.id,
      kind: entry.kind,
      key: entry.key,
      name: entry.name,
      data: entry.data ?? {},
      sort_order: index,
    });
    bytes += size;
    counts[entry.kind] = (counts[entry.kind] ?? 0) + 1;
  }
  await flush();
  const { error: finishError } = await user.rpc('finish_book_import', {
    p_pack_id: created.id,
    p_entry_counts: counts,
  });
  if (finishError) throw finishError;
  // Imagens (Ordem Paranormal 2): bucket privado `book-assets`, nome = hash do conteúdo.
  let images = 0;
  for (const asset of pack.assets ?? []) {
    const match = /^([0-9a-f]{32,64})-(jpg|png|webp)$/.exec(asset.key);
    const bytes = Buffer.from(asset.data, 'base64');
    if (!match || !createHash('sha256').update(bytes).digest('hex').startsWith(match[1]))
      throw new Error(`imagem ${asset.key} não confere com o conteúdo`);
    const { error: uploadError } = await user.storage
      .from('book-assets')
      .upload(`${systemId}/${pack.book.id}/${asset.key}`, bytes, {
        contentType: asset.mime,
        upsert: false,
      });
    if (uploadError && !/exist|duplicate/i.test(uploadError.message)) throw uploadError;
    images += 1;
  }
  console.log(
    'importado',
    pack.book.name,
    JSON.stringify(counts),
    images ? `${images} imagens` : '',
  );
}
