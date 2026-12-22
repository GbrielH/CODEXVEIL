/**
 * PDFs do Quadro (dossiê, contrato, mapa impresso). Ficam no bucket privado `campaign-files`: o
 * mestre sempre lê; o jogador, só enquanto a Revelação do arquivo está liberada para ele. O mesmo
 * arquivo serve ao quadro e à Revelação, sem cópia.
 */
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import { SIGNED_URL_TTL_SECONDS } from './storage';

export const CAMPAIGN_FILES_BUCKET = 'campaign-files';
/** O mesmo limite do bucket. */
export const MAX_CAMPAIGN_FILE_BYTES = 20 * 1024 * 1024;

const PATH =
  /^campaigns\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/files\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.pdf$/;

/** Caminho no formato exigido pelas policies e, se `campaignId` vier, da campanha dada. */
export function isCampaignFilePath(value: unknown, campaignId?: string): value is string {
  const match = typeof value === 'string' ? PATH.exec(value) : null;
  return match !== null && (campaignId === undefined || match[1] === campaignId);
}

export const campaignFilePath = (campaignId: string, fileId: string) =>
  `campaigns/${campaignId}/files/${fileId}.pdf`;

/** Nome mostrado aos jogadores: uma linha, sem pasta e sem `.pdf` repetido. */
export function campaignFileName(raw: string): string {
  const name = (raw.split(/[\\/]/).pop() ?? '')
    // eslint-disable-next-line no-control-regex -- caractere de controle não entra no nome.
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(\.pdf)+$/i, '')
    .trim()
    .slice(0, 120)
    .trim();
  return name || 'Documento';
}

/** Motivo da recusa, em português, ou `null` quando o arquivo serve. `head`: os primeiros bytes. */
export function campaignFileProblem(size: number, head: Uint8Array): string | null {
  if (size === 0) return 'O arquivo está vazio.';
  if (size > MAX_CAMPAIGN_FILE_BYTES)
    return `O PDF tem ${(size / 1024 / 1024).toFixed(1).replace('.', ',')} MB e o limite é 20 MB. Reduza o arquivo (exportar como “tamanho mínimo” costuma bastar) e tente de novo.`;
  // O leitor aceita lixo antes do cabeçalho, desde que ele esteja no primeiro 1 KB.
  const text = String.fromCharCode(...head.slice(0, 1024));
  return text.includes('%PDF-') ? null : 'Este arquivo não é um PDF válido.';
}

/** Endereços temporários para abrir os PDFs; os que o usuário não pode ler ficam de fora. */
export async function signedFileUrls(
  client: CodexveilClient,
  paths: readonly (string | null | undefined)[],
  expiresIn = SIGNED_URL_TTL_SECONDS,
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (!unique.length) return {};
  const { data, error } = await client.storage
    .from(CAMPAIGN_FILES_BUCKET)
    .createSignedUrls(unique, expiresIn);
  if (error) {
    console.warn('[codexveil] não foi possível assinar os PDFs', error);
    return {};
  }
  return Object.fromEntries(
    data.flatMap((entry) =>
      entry.path && entry.signedUrl && !entry.error ? [[entry.path, entry.signedUrl]] : [],
    ),
  );
}

/** Quadros da campanha que ainda têm o PDF. */
async function boardsWithFile(client: CodexveilClient, campaignId: string, path: string) {
  const { data, error } = await client
    .from('campaign_boards')
    .select('id')
    .eq('campaign_id', campaignId)
    .contains('items', JSON.stringify([{ path }]))
    .limit(1);
  if (error) throw toAppError(error);
  return data.length;
}

/**
 * Tira o PDF dos jogadores e apaga as Revelações dele. Chame depois de tirar o item do quadro;
 * `false` quando outro quadro ainda usa o arquivo (nada muda).
 */
export async function detachCampaignFile(
  client: CodexveilClient,
  campaignId: string,
  path: string,
): Promise<boolean> {
  if (await boardsWithFile(client, campaignId, path)) return false;
  const { error } = await client
    .from('campaign_handouts')
    .delete()
    .eq('campaign_id', campaignId)
    .eq('file_path', path);
  if (error) throw toAppError(error);
  return true;
}

/** Apaga os arquivos que ninguém mais usa; a policy do Storage recusa os que estão em uso. */
export async function removeFreeCampaignFiles(
  client: CodexveilClient,
  paths: readonly string[],
): Promise<void> {
  if (!paths.length) return;
  const { error } = await client.storage.from(CAMPAIGN_FILES_BUCKET).remove([...paths]);
  if (error) throw toAppError(error);
}

/** Item de PDF apagado do quadro: some também a Revelação e o arquivo. */
export async function deleteCampaignFile(
  client: CodexveilClient,
  campaignId: string,
  path: string,
): Promise<boolean> {
  if (!(await detachCampaignFile(client, campaignId, path))) return false;
  await removeFreeCampaignFiles(client, [path]);
  return true;
}

/** PDFs de um quadro, para apagar junto com ele. */
export async function boardFilePaths(client: CodexveilClient, boardId: string): Promise<string[]> {
  const { data, error } = await client
    .from('campaign_boards')
    .select('items')
    .eq('id', boardId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!Array.isArray(data?.items)) return [];
  return data.items.flatMap((item) => {
    const path = item && typeof item === 'object' && 'path' in item ? item.path : null;
    return isCampaignFilePath(path) ? [path] : [];
  });
}
