import type { CodexveilClient } from '../client';

export const CAMPAIGN_MEDIA_BUCKET = 'campaign-media';
/** Começo do nome das fotos de veículo: o Storage libera a leitura por ele. */
export const VEHICLE_IMAGE_PREFIX = 'veiculo';

/** Validade das URLs assinadas da mídia privada (curta: o link não deve circular). */
export const SIGNED_URL_TTL_SECONDS = 60 * 60;

/**
 * URLs assinadas para arquivos do bucket privado. Caminhos que o usuário não pode ler
 * (policies do Storage) ficam de fora do resultado em vez de lançar erro.
 */
export async function signedMediaUrls(
  client: CodexveilClient,
  paths: readonly (string | null | undefined)[],
  expiresIn = SIGNED_URL_TTL_SECONDS,
): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (unique.length === 0) return {};
  const { data, error } = await client.storage
    .from(CAMPAIGN_MEDIA_BUCKET)
    .createSignedUrls(unique, expiresIn);
  if (error) {
    console.warn('[codexveil] não foi possível assinar URLs de mídia', error);
    return {};
  }
  const urls: Record<string, string> = {};
  for (const entry of data) {
    if (entry.path && entry.signedUrl && !entry.error) urls[entry.path] = entry.signedUrl;
  }
  return urls;
}

/**
 * Remove (melhor esforço) os arquivos de uma campanha antes de excluí-la. O Storage não
 * apaga arquivos por cascata do banco; arquivos que restarem continuam privados e podem
 * ser limpos por uma rotina administrativa.
 */
export async function removeCampaignMedia(
  client: CodexveilClient,
  campaignId: string,
): Promise<number> {
  const bucket = client.storage.from(CAMPAIGN_MEDIA_BUCKET);
  const root = `campaigns/${campaignId}`;
  const paths: string[] = [];

  for (const folder of ['cover', 'creatures', 'maps', 'boards']) {
    const { data } = await bucket.list(`${root}/${folder}`, { limit: 1000 });
    for (const file of data ?? []) {
      if (file.id) paths.push(`${root}/${folder}/${file.name}`);
    }
  }

  const { data: sessionFolders } = await bucket.list(`${root}/sessions`, { limit: 1000 });
  for (const folder of sessionFolders ?? []) {
    if (folder.id) continue;
    const { data } = await bucket.list(`${root}/sessions/${folder.name}`, { limit: 1000 });
    for (const file of data ?? []) {
      if (file.id) paths.push(`${root}/sessions/${folder.name}/${file.name}`);
    }
  }

  // PDFs do Quadro: os que ainda estão em uso ficam para a limpeza semanal, depois da exclusão.
  const files = client.storage.from('campaign-files');
  const { data: pdfs } = await files.list(`${root}/files`, { limit: 1000 });
  if (pdfs?.length) await files.remove(pdfs.map((file) => `${root}/files/${file.name}`));

  if (paths.length === 0) return 0;
  const { error } = await bucket.remove(paths);
  if (error) {
    console.warn(
      `[codexveil] não foi possível remover ${paths.length} arquivo(s) da campanha`,
      error,
    );
    return 0;
  }
  return paths.length;
}

/**
 * Envia uma imagem já preparada para a pasta do personagem (`characters/{id}/`), a mesma do
 * retrato: mesmas policies (quem edita a ficha envia; quem vê o personagem lê) e mesmos limites
 * do bucket. Devolve o caminho; quem chama grava o caminho no registro.
 */
export async function uploadCharacterImage(
  client: CodexveilClient,
  characterId: string,
  body: Blob | ArrayBuffer | Uint8Array,
  mimeType: string,
  extension: string,
  prefix = 'img',
): Promise<string> {
  const random = Math.random().toString(36).slice(2, 10);
  const path = `characters/${characterId}/${prefix}-${Date.now().toString(36)}-${random}.${extension}`;
  const { error } = await client.storage
    .from(CAMPAIGN_MEDIA_BUCKET)
    .upload(path, body, { contentType: mimeType, upsert: false });
  if (error) throw error;
  return path;
}

/**
 * Remove (melhor esforço) as imagens da pasta do personagem: retrato, token e foto da montaria.
 * Roda depois de excluir o personagem; a policy deixa quem enviou apagar o próprio arquivo.
 */
export async function removeCharacterMedia(
  client: CodexveilClient,
  characterId: string,
  extra: readonly (string | null | undefined)[] = [],
): Promise<number> {
  const bucket = client.storage.from(CAMPAIGN_MEDIA_BUCKET);
  const root = `characters/${characterId}`;
  const { data } = await bucket.list(root, { limit: 1000 });
  const paths = [
    ...new Set([
      ...(data ?? [])
        // A foto de um veículo pode já estar na ficha de outro: a limpeza de órfãos decide depois.
        .filter((file) => file.id && !file.name.startsWith(`${VEHICLE_IMAGE_PREFIX}-`))
        .map((file) => `${root}/${file.name}`),
      ...extra.filter((path): path is string => Boolean(path)),
    ]),
  ];
  if (paths.length === 0) return 0;
  const { error } = await bucket.remove(paths);
  if (error) {
    console.warn(
      `[codexveil] não foi possível remover ${paths.length} imagem(ns) do personagem`,
      error,
    );
    return 0;
  }
  return paths.length;
}
