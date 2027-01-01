import {
  applyBodyTransfer,
  getCharacter,
  listBodyTransfers,
  listCharacterResources,
  revertBodyTransfer,
  type CharacterDetail,
  type CodexveilClient,
  type HpValue,
} from './index';
import { AppError } from '@codexveil/domain';
import {
  BodyCapacityError,
  CYBERPUNK_RESOURCE_KEYS,
  parseCyberpunkSheet,
  revertBody,
  transferBody,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';

/** Transferência de corpo (Receptáculo), usada pela ficha (site e app) e pela API do Muse. Só o mestre. */

function checkBodyCapacity<T>(calculate: () => T): T {
  try {
    return calculate();
  } catch (error) {
    if (error instanceof BodyCapacityError) {
      throw new AppError('validation', error.message, { cause: error });
    }
    throw error;
  }
}

interface Loaded {
  character: CharacterDetail;
  sheet: CyberpunkSheet;
  hp: HpValue | null;
}

async function load(client: CodexveilClient, userId: string, id: string): Promise<Loaded> {
  const [character, resources] = await Promise.all([
    getCharacter(client, id, userId),
    listCharacterResources(client, id),
  ]);
  if (!character || character.systemId !== 'cyberpunk-red') throw new AppError('not_found');
  if (character.viewer.membership?.role !== 'gm')
    throw new AppError('forbidden', 'Só o mestre da campanha transfere o corpo de um personagem.');
  const track = resources.find((item) => item.key === CYBERPUNK_RESOURCE_KEYS.health);
  return {
    character,
    sheet: parseCyberpunkSheet(character.sheet),
    hp: track?.max ? { current: track.current, max: track.max } : null,
  };
}

export interface BodySwapPlan {
  player: Loaded;
  body: Loaded;
  sheet: CyberpunkSheet;
  hp: HpValue;
}

/** A ficha como vai ficar, sem gravar nada: a tela mostra antes de confirmar. */
export async function planBodySwap(
  client: CodexveilClient,
  userId: string,
  input: { characterId: string; bodyId: string; humanityBonus?: number },
): Promise<BodySwapPlan> {
  const [player, body] = await Promise.all([
    load(client, userId, input.characterId),
    load(client, userId, input.bodyId),
  ]);
  if (!player.character.campaign)
    throw new AppError('validation', 'Escolha um personagem que esteja na campanha.');
  if (body.character.npc?.campaignId !== player.character.campaign.id)
    throw new AppError(
      'validation',
      'O corpo precisa ser uma ficha completa da Biblioteca desta campanha.',
    );
  return {
    player,
    body,
    ...checkBodyCapacity(() =>
      transferBody(
        player.sheet,
        { name: body.character.name, sheet: body.sheet, hp: body.hp },
        { humanityBonus: input.humanityBonus ?? 0 },
      ),
    ),
  };
}

export const applyBodySwap = (client: CodexveilClient, plan: BodySwapPlan): Promise<string> =>
  applyBodyTransfer(client, {
    characterId: plan.player.character.id,
    bodyId: plan.body.character.id,
    version: plan.player.character.version,
    sheet: plan.sheet,
    hp: plan.hp,
  });

/** Desfaz a transferência mais recente ainda em vigor. */
export async function undoBodySwap(
  client: CodexveilClient,
  userId: string,
  characterId: string,
): Promise<{ id: string; bodyName: string }> {
  const [current, history] = await Promise.all([
    load(client, userId, characterId),
    listBodyTransfers(client, characterId),
  ]);
  const last = history.find((item) => !item.revertedAt);
  if (!last) throw new AppError('validation', 'Este personagem não está num corpo projetado.');
  const { sheet, hp } = checkBodyCapacity(() =>
    revertBody(current.sheet, {
      sheet: parseCyberpunkSheet(last.before.sheet),
      hp: last.before.hp,
    }),
  );
  await revertBodyTransfer(client, {
    transferId: last.id,
    version: current.character.version,
    sheet,
    hp,
  });
  return { id: last.id, bodyName: last.bodyName };
}
