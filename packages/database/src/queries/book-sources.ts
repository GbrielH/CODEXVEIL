/**
 * Arquivo original de cada livro importado: bucket privado `book-sources`, em
 * `{usuário}/{livro}.json`. Só o dono lê (RLS); nunca passa pela mesa nem por outro usuário.
 */
import { AppError } from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';

export const BOOK_SOURCES_BUCKET = 'book-sources';
/** O mesmo limite do bucket. */
export const MAX_BOOK_SOURCE_BYTES = 30 * 1024 * 1024;

export interface BookSourceFile {
  fileName: string;
  bytes: ArrayBuffer;
  /** Não é byte a byte o enviado: remontado do conteúdo da conta ou guardado sem as imagens. */
  reconstructed?: boolean;
}

/**
 * Arquivo a guardar. As imagens do livro já ficam no bucket `book-assets`: se o pacote passar do
 * limite, a cópia vai sem elas (o reprocessamento só usa as entradas).
 */
export function bookSourceFile(fileName: string, bytes: ArrayBuffer): BookSourceFile {
  if (bytes.byteLength <= MAX_BOOK_SOURCE_BYTES) return { fileName, bytes };
  const { assets: _assets, ...pack } = JSON.parse(new TextDecoder().decode(bytes)) as {
    assets?: unknown;
  };
  return {
    fileName,
    bytes: new TextEncoder().encode(JSON.stringify(pack)).buffer,
    reconstructed: true,
  };
}

/** SHA-256 em hexadecimal; `null` onde não há WebCrypto (app no aparelho). */
async function sha256(bytes: ArrayBuffer): Promise<string | null> {
  const subtle = (
    globalThis as {
      crypto?: { subtle?: { digest(name: string, data: ArrayBuffer): Promise<ArrayBuffer> } };
    }
  ).crypto?.subtle;
  if (!subtle) return null;
  return [...new Uint8Array(await subtle.digest('SHA-256', bytes))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

const sourcePath = (ownerId: string, packId: string) => `${ownerId}/${packId}.json`;

export async function saveBookSource(
  client: CodexveilClient,
  ownerId: string,
  packId: string,
  source: BookSourceFile,
): Promise<void> {
  if (source.bytes.byteLength > MAX_BOOK_SOURCE_BYTES)
    throw new AppError('validation', 'O arquivo do livro passa do limite de 30 MB.');
  const path = sourcePath(ownerId, packId);
  const bucket = client.storage.from(BOOK_SOURCES_BUCKET);
  // Sobra de um envio interrompido (arquivo sem registro): o novo toma o lugar.
  await bucket.remove([path]);
  const { error: uploadError } = await bucket.upload(path, source.bytes, {
    contentType: 'application/json',
  });
  if (uploadError) throw toAppError(uploadError);
  const { error } = await client.from('book_sources').insert({
    pack_id: packId,
    path,
    file_name: source.fileName.slice(0, 255) || 'livro.json',
    byte_size: source.bytes.byteLength,
    sha256: await sha256(source.bytes),
    reconstructed: source.reconstructed ?? false,
  });
  if (error) throw toAppError(error);
}

/** Texto do arquivo guardado, conferido pelo hash; `null` se o livro não tem arquivo. */
export async function readBookSource(
  client: CodexveilClient,
  packId: string,
): Promise<string | null> {
  const { data, error } = await client
    .from('book_sources')
    .select('path, sha256')
    .eq('pack_id', packId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data) return null;
  // URL assinada de um minuto: funciona no navegador e no aparelho (o Blob do React Native não).
  const { data: signed, error: signError } = await client.storage
    .from(BOOK_SOURCES_BUCKET)
    .createSignedUrl(data.path, 60);
  if (signError) throw toAppError(signError);
  const response = await fetch(signed.signedUrl);
  if (!response.ok)
    throw new AppError('unknown', 'Não foi possível ler o arquivo guardado do livro.');
  const bytes = await response.arrayBuffer();
  const hash = data.sha256 ? await sha256(bytes) : null;
  if (hash && hash !== data.sha256)
    throw new AppError('validation', 'O arquivo guardado do livro está corrompido.');
  return new TextDecoder().decode(bytes);
}

/** Apaga os arquivos de livros já removidos (melhor esforço: a limpeza semanal pega o resto). */
export async function removeBookSources(
  client: CodexveilClient,
  packs: readonly { id: string; owner_id: string }[] | null,
): Promise<void> {
  if (!packs?.length) return;
  const { error } = await client.storage
    .from(BOOK_SOURCES_BUCKET)
    .remove(packs.map((pack) => sourcePath(pack.owner_id, pack.id)));
  if (error) console.warn('[codexveil] o arquivo do livro removido fica para a limpeza', error);
}
