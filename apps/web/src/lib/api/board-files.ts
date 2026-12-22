import {
  CAMPAIGN_FILES_BUCKET,
  MAX_CAMPAIGN_FILE_BYTES,
  campaignFileName,
  campaignFilePath,
  campaignFileProblem,
  detachCampaignFile,
  isCampaignFilePath,
  toAppError,
  type CodexveilClient,
} from '@codexveil/database';
import { z } from 'zod';
import type { ApiContext } from './auth';
import { ApiError, invalid, notFound, parseWith } from './http';

/** PDFs do quadro pela API: o Storage só atende caminhos autorizados pelo banco para a chamada. */

/** O servidor do site aceita corpos até 4,5 MB; acima disso, o envio vai direto ao Storage. */
export const PDF_BODY_LIMIT = 4 * 1024 * 1024;
export const PDF_URL_SECONDS = 60 * 60;

export interface PdfBody {
  nome: string;
  bytes?: Uint8Array | undefined;
  tamanho?: number | undefined;
  arquivo?: string | undefined;
}

/** O PDF puro (`content-type: application/pdf`, com `?nome=`) ou o JSON do envio em duas etapas. */
export async function readPdfBody(request: Request): Promise<unknown> {
  const tooBig = () =>
    invalid(
      'Pelo corpo da chamada vão PDFs de até 4 MB. Para os maiores (até 20 MB), mande antes um JSON `{ "nome", "tamanho" }`: a resposta traz `enviar_para`.',
      'arquivo',
    );
  if (Number(request.headers.get('content-length') ?? '0') > PDF_BODY_LIMIT) throw tooBig();
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > PDF_BODY_LIMIT) throw tooBig();
  if (/^application\/(pdf|octet-stream)/i.test(request.headers.get('content-type') ?? ''))
    return { nome: new URL(request.url).searchParams.get('nome') ?? undefined, bytes };
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    throw invalid(
      'Mande o PDF puro (`content-type: application/pdf`, com `?nome=…`) ou um JSON `{ "nome", "tamanho" }`.',
    );
  }
}

const bodySchema = z
  .object({
    nome: z
      .string({ error: 'Diga o `nome` do PDF.' })
      .trim()
      .min(1, 'Diga o `nome` do PDF.')
      .max(200),
    bytes: z.instanceof(Uint8Array).optional(),
    tamanho: z.number().int().min(1).optional(),
    arquivo: z.string().max(300).optional(),
  })
  .strict();

async function permit(client: CodexveilClient, path: string) {
  const { error } = await client.rpc('api_file_upload_permit', { p_path: path });
  if (error) throw toAppError(error);
}
const unavailable = (message: string) => new ApiError(503, 'indisponivel', message);

/** Endereço temporário do PDF; `null` se o dono da chave não o veria na tela ou ele não existe. */
export async function pdfUrl(client: CodexveilClient, path: string): Promise<string | null> {
  const { data: allowed, error } = await client.rpc('api_file_read_permit', { p_path: path });
  if (error) throw toAppError(error);
  if (!allowed) return null;
  const { data } = await client.storage
    .from(CAMPAIGN_FILES_BUCKET)
    .createSignedUrl(path, PDF_URL_SECONDS);
  return data?.signedUrl ?? null;
}

type Received =
  | { step: 'enviar'; path: string; url: string }
  | { step: 'pronto'; path: string; name: string; size: number };

/** Recebe o PDF (de uma vez ou em duas etapas) e o confere pelo conteúdo, não pelo nome. */
export async function receivePdf(
  { client }: Pick<ApiContext, 'client'>,
  campaignId: string,
  raw: unknown,
): Promise<Received> {
  const body: PdfBody = parseWith(bodySchema, raw);
  const name = campaignFileName(body.nome);
  const check = (size: number, head: Uint8Array) => {
    const problem = campaignFileProblem(size, head);
    if (problem) throw invalid(problem, 'arquivo');
  };

  if (body.bytes) {
    check(body.bytes.length, body.bytes.slice(0, 1024));
    const path = campaignFilePath(campaignId, crypto.randomUUID());
    await permit(client, path);
    const { error } = await client.storage
      .from(CAMPAIGN_FILES_BUCKET)
      .upload(path, body.bytes, { contentType: 'application/pdf', upsert: false });
    if (error) throw unavailable('O PDF não foi gravado. Tente de novo em instantes.');
    return { step: 'pronto', path, name, size: body.bytes.length };
  }

  if (body.arquivo !== undefined) {
    if (!isCampaignFilePath(body.arquivo, campaignId))
      throw invalid('`arquivo` é o caminho que veio na primeira etapa deste quadro.', 'arquivo');
    const url = await pdfUrl(client, body.arquivo);
    if (!url) throw notFound('o arquivo enviado (faça o PUT em `enviar_para` antes desta chamada)');
    const reply = await fetch(url, { headers: { range: 'bytes=0-1023' } });
    if (!reply.ok) throw unavailable('Não foi possível conferir o PDF. Tente de novo.');
    const head = new Uint8Array(await reply.arrayBuffer());
    const total = Number(reply.headers.get('content-range')?.split('/')[1]);
    const size = Number.isFinite(total) && total > 0 ? total : head.length;
    check(size, head);
    return { step: 'pronto', path: body.arquivo, name, size };
  }

  if (body.tamanho === undefined)
    throw invalid('Mande o PDF puro ou, em JSON, `tamanho` (em bytes) ou `arquivo`.', 'tamanho');
  if (body.tamanho > MAX_CAMPAIGN_FILE_BYTES)
    throw invalid('O PDF pode ter no máximo 20 MB. Reduza e mande de novo.', 'tamanho');
  const path = campaignFilePath(campaignId, crypto.randomUUID());
  await permit(client, path);
  const { data, error } = await client.storage
    .from(CAMPAIGN_FILES_BUCKET)
    .createSignedUploadUrl(path);
  if (error) throw unavailable('Não foi possível preparar o envio. Tente de novo em instantes.');
  return { step: 'enviar', path, url: data.signedUrl };
}

/**
 * Depois de o item sair do quadro: apaga as Revelações do PDF e o arquivo. `false` quando outro
 * quadro ainda usa o mesmo PDF.
 */
export async function discardPdf(
  client: CodexveilClient,
  campaignId: string,
  path: string,
): Promise<boolean> {
  return (await detachCampaignFile(client, campaignId, path)) && removeFreePdf(client, path);
}

/** Apaga o arquivo se nada mais o usa. */
export async function removeFreePdf(client: CodexveilClient, path: string): Promise<boolean> {
  const { data: allowed, error } = await client.rpc('api_file_delete_permit', { p_path: path });
  if (error) throw toAppError(error);
  if (!allowed) return false;
  const { data, error: failed } = await client.storage.from(CAMPAIGN_FILES_BUCKET).remove([path]);
  if (failed) throw unavailable('O item saiu do quadro, mas o arquivo ainda não foi apagado.');
  return data.length > 0;
}
