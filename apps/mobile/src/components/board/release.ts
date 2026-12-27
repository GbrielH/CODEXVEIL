import {
  deleteCampaignHandout,
  releaseBoardItem,
  setCampaignHandoutRevealed,
  type Board,
  type CampaignHandout,
  type CodexveilClient,
} from '@codexveil/database';
import { AppError } from '@codexveil/domain';
import { boardReleaseFields, ownHandoutId, personIdOf, type BoardItem, type BoxItem } from './items';
import type { BoardPerson } from './people';
import { editBoard, patchCard } from './save';

export interface ReleaseContext {
  people: ReadonlyMap<string, BoardPerson>;
  handouts: ReadonlyMap<string, CampaignHandout>;
}

export const personOf = (item: BoxItem, people: ReleaseContext['people']) =>
  item.type === 'character' ? people.get(personIdOf(item) ?? '') : undefined;

/** O que pode ir para os jogadores: moldura e música nunca; vídeo só tocando para a mesa. */
export function canRelease(item: BoxItem, { people }: ReleaseContext): boolean {
  if (item.type === 'character') return Boolean(personOf(item, people));
  if (item.type === 'note' || item.type === 'text' || item.type === 'speech')
    return Boolean(item.text.trim());
  return item.type === 'image' || item.type === 'pdf';
}

export function isReleased(item: BoxItem, { people, handouts }: ReleaseContext): boolean {
  if (item.type === 'character') return personOf(item, people)?.released ?? false;
  return item.handoutId ? (handouts.get(item.handoutId)?.isRevealed ?? false) : false;
}

/** Título e aviso da confirmação: diz exatamente o que chega ao jogador. */
export function releaseConfirm(item: BoxItem, context: ReleaseContext) {
  const person = personOf(item, context.people);
  if (person)
    return {
      title: `Liberar ${person.name} para os jogadores?`,
      message:
        person.kind === 'character'
          ? 'Aparece na hora na Biblioteca deles, só com nome e linha curta. A ficha, os números e os segredos continuam só seus.'
          : 'Aparece na hora na Biblioteca deles, com nome, foto e descrição. Os números e os segredos continuam só seus.',
      confirmLabel: 'Liberar',
    };
  const parts = [
    'Este bloco não está marcado para os jogadores. Ele aparece na hora para eles, na aba Sessão (Revelações e anexos).',
  ];
  const old = item.handoutId ? context.handouts.get(item.handoutId) : undefined;
  if (old?.audience === 'characters')
    parts.push('Só os personagens escolhidos nas Revelações recebem este bloco.');
  if (item.type === 'speech')
    parts.push(
      `Eles leem a fala com o nome “${item.speaker.trim() || 'Alguém fala'}”, sem a foto.`,
    );
  if (item.type === 'pdf')
    parts.push('Eles abrem o arquivo inteiro: confira se não há segredo nele.');
  return {
    title: 'Liberar este bloco para os jogadores?',
    message: parts.join(' '),
    confirmLabel: 'Liberar',
  };
}

/** Libera uma nota, fala, imagem ou PDF. Devolve o quadro gravado, se o cartão mudou. */
export async function releaseCard(
  client: CodexveilClient,
  board: Pick<Board, 'id' | 'campaignId'>,
  item: BoxItem,
  items: readonly BoardItem[],
): Promise<Board | null> {
  const handoutId = await releaseBoardItem(client, board.campaignId, {
    handoutId: ownHandoutId(item, items),
    ...boardReleaseFields(item, items),
    imagePath: item.type === 'image' ? item.path : null,
    file: item.type === 'pdf' ? { path: item.path, name: item.name } : null,
  });
  if (handoutId === item.handoutId) return null;
  try {
    return await editBoard(client, board.id, patchCard(item.id, { handoutId }));
  } catch (cause) {
    // Sem o vínculo, o quadro diria "Só você vê" com o jogador já lendo.
    await deleteCampaignHandout(client, handoutId).catch(() => {
      throw new AppError(
        'conflict',
        'O bloco foi liberado, mas o quadro não registrou. Confira e oculte em Revelações, se precisar.',
      );
    });
    throw cause;
  }
}

export const hideCard = (client: CodexveilClient, handoutId: string) =>
  setCampaignHandoutRevealed(client, handoutId, false);
