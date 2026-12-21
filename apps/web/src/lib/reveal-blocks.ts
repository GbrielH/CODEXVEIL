import {
  type BlockReferences,
  resolveBlockReferences,
  signedMediaUrls,
  type CodexveilClient,
  type StoredSessionBlock,
} from '@codexveil/database';
import type { RevealBlock } from '@/components/gm/reveal-panel';
import { blockLabel, blockPreview } from '@/lib/block-preview';

/**
 * Trechos liberáveis da sessão: todos os blocos menos notas privadas e separadores. Os marcados
 * "Para liberar na mesa" vêm com `marked`; os outros também podem ser liberados, com confirmação.
 */
export async function loadRevealBlocks(
  client: CodexveilClient,
  blocks: readonly StoredSessionBlock[],
): Promise<RevealBlock[]> {
  const revealable = blocks.filter((block) => block.type !== 'gm_note' && block.type !== 'divider');
  const [references, imageUrls] = await Promise.all([
    resolveBlockReferences(client, revealable),
    signedMediaUrls(
      client,
      revealable.map((block) => (block.content?.type === 'image' ? block.content.data.path : null)),
    ),
  ]);
  return revealable.map((block) => revealMeta(block, references, imageUrls));
}

/** Dados do trecho para liberar (rótulo, prévia, marcação, NPC citado e teste), sem consultas. */
export function revealMeta(
  block: StoredSessionBlock,
  references: BlockReferences,
  imageUrls: Record<string, string>,
): RevealBlock {
  return {
    id: block.id,
    label: blockLabel(block),
    preview: blockPreview(block, references),
    imageUrl: block.content?.type === 'image' ? (imageUrls[block.content.data.path] ?? null) : null,
    visibility: block.visibility,
    marked: block.revealable,
    ...((block.content?.type === 'npc_ref' || block.content?.type === 'monster_ref') &&
    block.content.data.creatureId
      ? { creatureId: block.content.data.creatureId }
      : {}),
    ...(block.content?.type === 'check'
      ? {
          check: {
            skill: block.content.data.skill,
            dc: block.content.data.dc,
            expression: block.content.data.expression,
          },
        }
      : {}),
  };
}
