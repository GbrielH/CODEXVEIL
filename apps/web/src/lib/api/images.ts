import {
  CAMPAIGN_MEDIA_BUCKET,
  VEHICLE_IMAGE_PREFIX,
  campaignCoverPath,
  characterPortraitPath,
  creatureImagePath,
  getBoard,
  getCampaign,
  getCharacter,
  getCreature,
  getSession,
  getSessionMap,
  handoutImagePath,
  campaignMapPath,
  saveCharacterSheet,
  sessionImagePath,
  setCampaignCover,
  setCampaignHandoutImage,
  setCharacterPortrait,
  setCharacterToken,
  setCreatureImage,
  setSessionCover,
  toAppError,
  updateMapToken,
  updateSessionMap,
  type ApiScope,
  type CodexveilClient,
} from '@codexveil/database';
import { parseCyberpunkSheet, updateVehicle } from '@codexveil/rpg-systems/cyberpunk-red';
import {
  IMAGE_EXTENSIONS,
  UPLOAD_LIMITS,
  uuidSchema,
  validateImageFile,
  type ImageMimeType,
} from '@codexveil/validation';
import { z } from 'zod';
import { requireScope, type ApiContext } from './auth';
import { ApiError, invalid, notFound, parseWith } from './http';

/** Validade da URL devolvida (a mesma da tela: o link não deve circular). */
export const IMAGE_URL_SECONDS = 60 * 60;

/** Base64 ocupa 4/3 do arquivo; sobra espaço para os outros campos do JSON. */
export const IMAGE_BODY_LIMIT = Math.ceil((UPLOAD_LIMITS.media * 4) / 3) + 64 * 1024;

export const IMAGE_USES = [
  'capa_campanha',
  'capa_sessao',
  'npc',
  'personagem',
  'token_personagem',
  'veiculo',
  'mapa',
  'token_mapa',
  'revelacao',
  'quadro',
  'roteiro',
] as const;
export type ImageUse = (typeof IMAGE_USES)[number];

interface Target {
  /** Permissão de quem recebe a imagem, além de `imagens` (só quando a imagem já é aplicada). */
  scope?: ApiScope;
  path: (fileName: string) => string;
  /** Põe a imagem no lugar; sem isso, quem chama usa o caminho devolvido (quadro e roteiro). */
  apply?: (path: string) => Promise<unknown>;
}

const row = async (
  client: CodexveilClient,
  table: 'map_tokens' | 'campaign_handouts',
  id: string,
) => {
  const { data, error } = await client
    .from(table)
    .select('id, campaign_id')
    .eq('id', id)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data;
};

/** Onde a imagem fica e o que ela passa a ilustrar; 404 quando o dono não enxerga o alvo. */
async function targetOf(
  { client, userId }: Pick<ApiContext, 'client' | 'userId'>,
  use: ImageUse,
  id: string,
  vehicleId?: string,
): Promise<Target> {
  switch (use) {
    case 'veiculo': {
      const character = await getCharacter(client, id, userId);
      if (character?.systemId !== 'cyberpunk-red') throw notFound('o personagem');
      const sheet = parseCyberpunkSheet(character.sheet);
      if (!vehicleId || !sheet.vehicles.some((item) => item.id === vehicleId))
        throw invalid('Diga em `veiculo` o id de um veículo desta ficha.', 'veiculo');
      return {
        scope: 'personagens',
        path: (file) => `characters/${character.id}/${VEHICLE_IMAGE_PREFIX}-${file}`,
        apply: (image) =>
          saveCharacterSheet(client, character.id, character.version, {
            sheet: updateVehicle(sheet, vehicleId, { image }),
          }),
      };
    }
    case 'capa_campanha': {
      const campaign = await getCampaign(client, id, userId);
      if (!campaign) throw notFound('a campanha');
      return {
        scope: 'campanhas',
        path: (file) => campaignCoverPath(campaign.id, file),
        apply: (path) => setCampaignCover(client, campaign.id, path),
      };
    }
    case 'capa_sessao':
    case 'roteiro': {
      const session = await getSession(client, id);
      if (!session) throw notFound('a sessão');
      const path = (file: string) => sessionImagePath(session.campaignId, session.id, file);
      return use === 'roteiro'
        ? { path }
        : { scope: 'sessoes', path, apply: (saved) => setSessionCover(client, session.id, saved) };
    }
    case 'npc': {
      const creature = await getCreature(client, id, false);
      if (!creature) throw notFound('o NPC');
      return {
        scope: 'biblioteca',
        path: (file) => creatureImagePath(creature.campaignId, file),
        apply: (path) => setCreatureImage(client, creature.id, path),
      };
    }
    case 'personagem':
    case 'token_personagem': {
      const character = await getCharacter(client, id, userId);
      if (!character) throw notFound('o personagem');
      return {
        scope: 'personagens',
        path: (file) => characterPortraitPath(character.id, file),
        apply: (path) =>
          use === 'personagem'
            ? setCharacterPortrait(client, character.id, path)
            : setCharacterToken(client, character.id, path),
      };
    }
    case 'mapa': {
      const map = await getSessionMap(client, id);
      if (!map) throw notFound('o mapa');
      return {
        scope: 'mapas',
        path: (file) => campaignMapPath(map.campaignId, file),
        apply: (path) => updateSessionMap(client, map.id, { imagePath: path }),
      };
    }
    case 'token_mapa': {
      const token = await row(client, 'map_tokens', id);
      if (!token) throw notFound('o token');
      return {
        scope: 'mapas',
        path: (file) => campaignMapPath(token.campaign_id, file),
        apply: (path) => updateMapToken(client, token.id, { imagePath: path }),
      };
    }
    case 'revelacao': {
      const handout = await row(client, 'campaign_handouts', id);
      if (!handout) throw notFound('a revelação');
      return {
        scope: 'sessoes',
        path: (file) => handoutImagePath(handout.campaign_id, handout.id, file),
        apply: (path) => setCampaignHandoutImage(client, handout.id, path),
      };
    }
    case 'quadro': {
      const board = await getBoard(client, id);
      if (!board) throw notFound('o quadro');
      return { path: (file) => `campaigns/${board.campaignId}/boards/${file}` };
    }
  }
}

/** Tipo pelo conteúdo do arquivo: o nome e o `content-type` mandados não contam. */
export function sniffImage(bytes: Uint8Array): ImageMimeType | null {
  const starts = (signature: number[], at = 0) =>
    signature.every((byte, index) => bytes[at + index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (starts([0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}

const fieldsSchema = z.object({
  uso: z.enum(IMAGE_USES, { error: `Diga o \`uso\`: ${IMAGE_USES.join(', ')}.` }),
  id: uuidSchema,
  /** Só em `uso: veiculo`: qual dos veículos do personagem `id`. */
  veiculo: z.string().trim().max(60).optional(),
});

const TOO_BIG = `A imagem pode ter no máximo ${UPLOAD_LIMITS.media / (1024 * 1024)} MB. Reduza e mande de novo.`;

function decodeBase64(value: unknown): Uint8Array {
  if (typeof value !== 'string' || !value.trim())
    throw invalid('Mande o arquivo em base64 no campo `arquivo`.', 'arquivo');
  const text = value.replace(/^data:[^,]*;base64,/, '').replace(/\s+/g, '');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text) || text.length % 4 === 1)
    throw invalid('O campo `arquivo` não é base64 válido.', 'arquivo');
  return new Uint8Array(Buffer.from(text, 'base64'));
}

/**
 * Corpo do envio: o arquivo puro (`content-type: image/…`, com `uso` e `id` na URL) ou um JSON
 * `{ uso, id, arquivo }` com o arquivo em base64.
 */
export async function readImageBody(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length') ?? '0') > IMAGE_BODY_LIMIT)
    throw invalid(TOO_BIG, 'arquivo');
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > IMAGE_BODY_LIMIT) throw invalid(TOO_BIG, 'arquivo');
  const type = request.headers.get('content-type') ?? '';
  if (/^(image\/|application\/octet-stream)/i.test(type)) {
    const query = new URL(request.url).searchParams;
    return {
      uso: query.get('uso') ?? undefined,
      id: query.get('id') ?? undefined,
      veiculo: query.get('veiculo') ?? undefined,
      bytes,
    };
  }
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw invalid(
      'Mande a imagem pura (`content-type: image/png`, com `?uso=…&id=…`) ou um JSON `{ uso, id, arquivo }` com o arquivo em base64.',
    );
  }
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw invalid('Mande um objeto JSON no corpo.');
  const { arquivo, ...fields } = body as Record<string, unknown>;
  return { ...fields, bytes: decodeBase64(arquivo) };
}

async function signedUrl(client: CodexveilClient, path: string): Promise<string> {
  const { data, error } = await client.storage
    .from(CAMPAIGN_MEDIA_BUCKET)
    .createSignedUrl(path, IMAGE_URL_SECONDS);
  if (error) throw notFound('a imagem');
  return data.signedUrl;
}

/** Envia, põe no lugar (quando o uso tem um lugar só) e devolve caminho e URL temporária. */
export async function uploadImage(context: ApiContext, body: unknown) {
  const bytes = (body as { bytes?: unknown } | null)?.bytes;
  const { uso, id, veiculo } = parseWith(fieldsSchema, body);
  if (!(bytes instanceof Uint8Array)) throw invalid('Falta o arquivo da imagem.', 'arquivo');
  if (bytes.length > UPLOAD_LIMITS.media) throw invalid(TOO_BIG, 'arquivo');
  const check = validateImageFile({ type: sniffImage(bytes) ?? '', size: bytes.length }, 'media');
  if (!check.ok) throw invalid(check.message, 'arquivo');

  const target = await targetOf(context, uso, id, veiculo);
  if (target.scope) requireScope(context, target.scope);
  const path = target.path(`${crypto.randomUUID()}.${IMAGE_EXTENSIONS[check.mimeType]}`);

  // O banco confere, com as regras da tela, se o dono da chave pode gravar neste caminho.
  const { error: denied } = await context.client.rpc('api_image_upload_permit', { p_path: path });
  if (denied) throw toAppError(denied);
  const { error } = await context.client.storage
    .from(CAMPAIGN_MEDIA_BUCKET)
    .upload(path, bytes, { contentType: check.mimeType, upsert: false });
  if (error)
    throw new ApiError(
      503,
      'indisponivel',
      'A imagem não foi gravada. Tente de novo em instantes.',
    );
  await target.apply?.(path);
  return {
    caminho: path,
    url: await signedUrl(context.client, path),
    url_vale_segundos: IMAGE_URL_SECONDS,
    tipo: check.mimeType,
    bytes: bytes.length,
    aplicada: Boolean(target.apply),
  };
}

/** URL temporária de uma imagem já guardada, se o dono da chave a veria na tela. */
export async function imageUrl(context: ApiContext, path: string | null) {
  if (!path || path.length > 300) throw invalid('Diga o `caminho` da imagem.', 'caminho');
  const { data, error } = await context.client.rpc('api_image_read_permit', { p_path: path });
  if (error) throw toAppError(error);
  if (!data) throw notFound('a imagem');
  return {
    caminho: path,
    url: await signedUrl(context.client, path),
    url_vale_segundos: IMAGE_URL_SECONDS,
  };
}
