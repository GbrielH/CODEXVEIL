import type { CodexveilClient } from '@codexveil/database';
import { SYSTEM_IDS, type SystemId } from '@codexveil/rpg-systems';
import { createAssimilacaoCharacter } from '@/lib/character-create/assimilacao';
import { createCyberpunkCharacter } from '@/lib/character-create/cyberpunk-red';
import { createDnd5eCharacter } from '@/lib/character-create/dnd5e';
import { createOrdem2Character } from '@/lib/character-create/ordem2';
import { createSomDasSeisCharacter } from '@/lib/character-create/som-das-seis';
import { createT20Character } from '@/lib/character-create/t20';
import { createTriangleAgencyCharacter } from '@/lib/character-create/triangle-agency';
import type { ApiContext } from './auth';
import { ApiError, invalid } from './http';

type Creator = (
  client: CodexveilClient,
  user: { id: string },
  input: unknown,
) => Promise<{ ok: true; characterId: string } | { ok: false; message: string }>;

/** O mesmo miolo do assistente de cada sistema: mesma validação, mesmos livros exigidos. */
const CREATORS: Record<SystemId, Creator> = {
  dnd5e: createDnd5eCharacter,
  tormenta20: createT20Character,
  assimilacao: createAssimilacaoCharacter,
  'triangle-agency': createTriangleAgencyCharacter,
  ordem2: createOrdem2Character,
  'cyberpunk-red': createCyberpunkCharacter,
  'som-das-seis': createSomDasSeisCharacter,
};

/**
 * Cria a ficha completa do dono da chave. O corpo é `{ sistema, ...o que o assistente daquele
 * sistema envia }` (ver docs/API.md). Personagem para outra conta não existe na tela, nem aqui.
 */
export async function createCharacterFromApi(context: ApiContext, body: unknown): Promise<string> {
  if (!body || typeof body !== 'object' || Array.isArray(body))
    throw invalid('Mande um objeto JSON com `sistema` e a ficha.');
  const { sistema, ...input } = body as Record<string, unknown>;
  if (typeof sistema !== 'string' || !(SYSTEM_IDS as readonly string[]).includes(sistema))
    throw invalid(`Use um destes sistemas: ${SYSTEM_IDS.join(', ')}.`, 'sistema');
  const result = await CREATORS[sistema as SystemId](context.client, { id: context.userId }, input);
  if (!result.ok) {
    const issues = (result as { issues?: { message?: string; step?: string }[] }).issues;
    const first = issues?.[0];
    throw new ApiError(
      422,
      'validacao',
      first?.message ? `${result.message} ${first.message}` : result.message,
      first?.step,
    );
  }
  return result.characterId;
}
