import { AppError } from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { NpcSheet } from './characters';
import {
  handoutImagePath,
  listCampaignHandouts,
  releaseBoardItem,
  setCampaignHandoutRevealed,
  type CampaignHandout,
} from './handouts';
import { setCampaignItemVisibility, type CampaignItem } from './items';
import {
  creatureImagePath,
  releaseNpcSheet,
  setCreatureVisibility,
  type CreatureSummary,
} from './library';
import type { LibraryEntry, LibraryFolder } from './library-folders';
import type { SessionMap } from './maps';
import { CAMPAIGN_MEDIA_BUCKET } from './storage';

type BasicShare = {
  id: string;
  visible: boolean;
};

export type LibraryShare = BasicShare &
  (
    | { kind: 'item' | 'creature' }
    | {
        kind: 'sheet';
        name: string;
        npcKind: 'npc' | 'monster';
        portraitPath: string | null;
        cardId: string | null;
        cardImage: string | null;
      }
    | {
        kind: 'image' | 'map';
        path: string;
        handoutId: string | null;
        restricted: boolean;
        edited: boolean;
      }
  );

export type LibraryShares = Record<string, LibraryShare>;

export function libraryEntryId(entry: LibraryEntry): string {
  return entry.creatureId ?? entry.characterId ?? entry.itemId ?? entry.mapId ?? entry.id;
}

export function npcLibraryShare(
  sheet: Pick<NpcSheet, 'id' | 'name' | 'npcKind' | 'portraitPath'>,
  card?: Pick<CreatureSummary, 'id' | 'visibility' | 'imagePath'> | null,
): LibraryShare {
  return {
    id: sheet.id,
    kind: 'sheet',
    name: sheet.name,
    npcKind: sheet.npcKind,
    portraitPath: sheet.portraitPath,
    cardId: card?.id ?? null,
    cardImage: card?.imagePath ?? null,
    visible: card?.visibility === 'members',
  };
}

type ImageShare = Extract<LibraryShare, { kind: 'image' | 'map' }>;

function imageName(id: string, path: string): string {
  const extension = /\.(png|jpe?g|webp)$/i.exec(path)?.[1]?.toLowerCase();
  if (!extension) throw new AppError('forbidden');
  return `biblioteca-${id}.${extension}`;
}

/** A cópia continua ligada ao cartão quando ele muda de pasta ou de título. */
export function libraryImageHandout(
  handouts: readonly CampaignHandout[],
  campaignId: string,
  id: string,
): CampaignHandout | undefined {
  return handouts.find((handout) => {
    if (handout.campaignId !== campaignId || !handout.imagePath) return false;
    const file = handout.imagePath.split('/').pop();
    if (!file || !file.startsWith(`biblioteca-${id}.`)) return false;
    return (
      /^(png|jpe?g|webp)$/.test(file.slice(`biblioteca-${id}.`.length)) &&
      handout.imagePath === handoutImagePath(campaignId, handout.id, file)
    );
  });
}

function imageShare(
  id: string,
  kind: 'image' | 'map',
  path: string,
  handout: CampaignHandout | undefined,
): ImageShare {
  return {
    id,
    kind,
    path,
    visible: handout?.isRevealed ?? false,
    handoutId: handout?.id ?? null,
    restricted: handout?.audience === 'characters',
    edited: Boolean(handout?.body || handout?.filePath || handout?.speechColor),
  };
}

/** Só referências públicas. O texto da pasta e a ficha nunca entram na revelação. */
export function libraryShares(
  campaignId: string,
  creatures: readonly CreatureSummary[],
  sheets: readonly NpcSheet[],
  items: readonly CampaignItem[],
  folders: readonly LibraryFolder[],
  maps: readonly SessionMap[],
  handouts: readonly CampaignHandout[],
): LibraryShares {
  const result: LibraryShares = {};
  const linked = new Map(creatures.map((card) => [card.npcCharacterId, card]));
  for (const creature of creatures) {
    if (creature.npcCharacterId) continue;
    result[creature.id] = {
      id: creature.id,
      kind: 'creature',
      visible: creature.visibility === 'members',
    };
  }
  for (const sheet of sheets) result[sheet.id] = npcLibraryShare(sheet, linked.get(sheet.id));
  for (const item of items) {
    result[item.id] = { id: item.id, kind: 'item', visible: item.visibility === 'members' };
  }
  const mapPaths = new Map(maps.map((map) => [map.id, map.imagePath]));
  for (const folder of folders) {
    if (folder.kind !== 'pasta') continue;
    for (const entry of folder.entries) {
      const path = entry.mapId ? mapPaths.get(entry.mapId) : entry.imagePath;
      if (!path) continue;
      const id = libraryEntryId(entry);
      const handout = libraryImageHandout(handouts, campaignId, id);
      result[id] = imageShare(id, entry.mapId ? 'map' : 'image', path, handout);
    }
  }
  return result;
}

export function libraryShareLabel(visible: boolean): string {
  return visible ? 'Esconder dos jogadores' : 'Mostrar aos jogadores';
}

export function libraryShareStatus(share: LibraryShare, visible = share.visible): string {
  if (!visible) return 'Escondida';
  if ('restricted' in share && share.restricted) return 'Jogadores escolhidos veem';
  return 'Jogadores veem';
}

export function libraryShareHint(share: LibraryShare): string {
  switch (share.kind) {
    case 'item':
      return 'O item inteiro, com a descrição.';
    case 'creature':
      return 'Nome, foto e descrição pública. Os atributos ficam ocultos.';
    case 'sheet':
      return 'Só o cartão público com nome e retrato. A ficha fica com você.';
    case 'image':
    case 'map': {
      if (share.edited && !share.visible) {
        return 'Esta cópia foi editada. Confira o conteúdo em Revelações antes de liberar.';
      }
      const audience = share.restricted ? 'Só para os jogadores escolhidos.' : 'Para todos.';
      const content =
        share.kind === 'map'
          ? 'Cópia da imagem inteira do mapa, sem névoa ou peças.'
          : 'Só a cópia da imagem, sem anotações.';
      return `${content} ${audience}`;
    }
  }
}

export function libraryBatch(
  shares: readonly (LibraryShare | undefined)[],
  visible: boolean,
): LibraryShare[] {
  const result = new Map<string, LibraryShare>();
  for (const share of shares) {
    if (!share || share.visible === visible) continue;
    if (visible && 'edited' in share && share.edited) continue;
    result.set(share.id, share);
  }
  return [...result.values()];
}

export function libraryBatchMessage(shares: readonly LibraryShare[], visible: boolean): string {
  const count = shares.length;
  const action = visible ? 'Mostrar' : 'Esconder';
  const parts = [`${action} ${count} ${count === 1 ? 'cartão' : 'cartões'} desta pasta?`];
  if (visible) {
    if (shares.some((share) => share.kind === 'map')) {
      parts.push('A imagem dos mapas vai inteira, sem névoa ou peças.');
    }
    if (shares.some((share) => share.kind === 'item')) parts.push('Os itens vão completos.');
    if (shares.some((share) => share.kind === 'sheet' || share.kind === 'creature')) {
      parts.push('NPCs e criaturas vão sem ficha, atributos ou segredos.');
    }
    if (shares.some((share) => 'restricted' in share && share.restricted)) {
      parts.push('As imagens restritas continuam só para os jogadores escolhidos.');
    }
  }
  return parts.join(' ');
}

async function changeImage(
  client: CodexveilClient,
  campaignId: string,
  share: ImageShare,
  visible: boolean,
): Promise<LibraryShare> {
  // Confere o público e a cópia atuais, inclusive se outra tela acabou de alterá-los.
  const current = libraryImageHandout(
    await listCampaignHandouts(client, campaignId),
    campaignId,
    share.id,
  );
  if (current?.imagePath) {
    if (share.handoutId && current.id !== share.handoutId) throw new AppError('forbidden');
    const saved = await setCampaignHandoutRevealed(client, current.id, visible, current.imagePath);
    return imageShare(share.id, share.kind, share.path, saved);
  }
  // Não recria automaticamente uma cópia restrita que foi removida ou substituída.
  if (!visible || share.handoutId) throw new AppError('forbidden');
  const handoutId = await releaseBoardItem(client, campaignId, {
    title: share.kind === 'map' ? 'Mapa' : 'Imagem da Biblioteca',
    body: '',
    imagePath: share.path,
    imageName: imageName(share.id, share.path),
  });
  return { ...share, handoutId, visible: true };
}

async function showSheet(
  client: CodexveilClient,
  campaignId: string,
  share: Extract<LibraryShare, { kind: 'sheet' }>,
): Promise<LibraryShare> {
  const cardId =
    share.cardId ??
    (await releaseNpcSheet(
      client,
      campaignId,
      {
        characterId: share.id,
        name: share.name,
        subtitle: '',
        kind: share.npcKind,
      },
      true,
    ));
  let image: string | null = null;
  let copied = false;
  const bucket = client.storage.from(CAMPAIGN_MEDIA_BUCKET);
  if (share.portraitPath) {
    const file = share.portraitPath.split('/').pop();
    if (!file || !/^[a-z0-9_-]+\.(png|jpe?g|webp)$/i.test(file)) {
      throw new AppError('forbidden');
    }
    const name = `npc-${cardId.replace(/-/g, '')}-${file.slice(-43)}`;
    image = creatureImagePath(campaignId, name);
    if (image !== share.cardImage) {
      const { error } = await bucket.copy(share.portraitPath, image);
      if (error) throw toAppError(error);
      copied = true;
    }
  }
  try {
    await setCreatureVisibility(client, cardId, 'members', { npcImage: image });
  } catch (error) {
    if (copied && image) await bucket.remove([image]).catch(() => undefined);
    throw error;
  }
  return { ...share, visible: true, cardId, cardImage: image };
}

export async function changeLibraryShare(
  client: CodexveilClient,
  campaignId: string,
  share: LibraryShare,
  visible: boolean,
): Promise<LibraryShare> {
  if (share.visible === visible) return share;
  const visibility = visible ? 'members' : 'gm';
  switch (share.kind) {
    case 'item':
      await setCampaignItemVisibility(client, share.id, visibility);
      break;
    case 'creature':
      await setCreatureVisibility(client, share.id, visibility, visible ? {} : undefined);
      break;
    case 'sheet':
      if (visible) return showSheet(client, campaignId, share);
      if (!share.cardId) throw new AppError('forbidden');
      await setCreatureVisibility(client, share.cardId, 'gm');
      break;
    case 'image':
    case 'map':
      return changeImage(client, campaignId, share, visible);
  }
  return { ...share, visible };
}

/** Uma falha não desfaz os cartões que o banco já confirmou. */
export async function changeLibraryBatch(
  client: CodexveilClient,
  campaignId: string,
  shares: readonly LibraryShare[],
  visible: boolean,
): Promise<{ saved: LibraryShares; failures: unknown[] }> {
  const saved: LibraryShares = {};
  const failures: unknown[] = [];
  for (const share of shares) {
    try {
      saved[share.id] = await changeLibraryShare(client, campaignId, share, visible);
    } catch (error) {
      failures.push(error);
    }
  }
  return { saved, failures };
}
