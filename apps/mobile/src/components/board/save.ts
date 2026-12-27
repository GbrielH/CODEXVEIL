import { getBoard, saveBoardItems, type Board, type CodexveilClient } from '@codexveil/database';
import { AppError, isAppError } from '@codexveil/domain';

type Raw = Record<string, unknown>;
const isCard = (entry: unknown, id: string): entry is Raw =>
  !!entry && typeof entry === 'object' && (entry as Raw).id === id;

/**
 * Muda o quadro a partir do que está no banco agora, nunca da cópia da tela: o que outra pessoa
 * salvou no meio continua lá. Trabalha na lista crua, para um tipo de cartão que este app ainda não
 * conhece não sumir ao gravar. Quem salvou antes? Lê de novo e refaz a mudança.
 */
export async function editBoard(
  client: CodexveilClient,
  boardId: string,
  change: (items: readonly unknown[]) => unknown[],
): Promise<Board> {
  for (let attempt = 0; ; attempt += 1) {
    const board = await getBoard(client, boardId);
    if (!board) throw new AppError('not_found', 'Este quadro foi apagado.');
    const items = change(board.items);
    try {
      return {
        ...board,
        items,
        version: await saveBoardItems(client, boardId, items, board.version),
      };
    } catch (cause) {
      if (!isAppError(cause) || cause.code !== 'conflict' || attempt >= 4) throw cause;
    }
  }
}

/** Outra pessoa mudou o mesmo campo do cartão que estava sendo editado. */
export class CardChangedError extends AppError {
  constructor(readonly current: Raw) {
    super('conflict', 'Outra pessoa mudou este cartão enquanto você escrevia.');
  }
}

/**
 * Troca só os campos dados de um cartão. `expected`: como esses campos estavam quando a edição
 * começou; se alguém os mudou desde então, nada é gravado e quem chama decide.
 */
export const patchCard =
  (id: string, changes: Raw, expected?: Raw) =>
  (items: readonly unknown[]): unknown[] => {
    const card = items.find((entry): entry is Raw => isCard(entry, id));
    if (!card) throw new AppError('not_found', 'Este cartão foi apagado do quadro.');
    for (const [key, value] of Object.entries(expected ?? {}))
      if ((card[key] ?? '') !== (value ?? '')) throw new CardChangedError(card);
    return items.map((entry) => (entry === card ? { ...card, ...changes } : entry));
  };
