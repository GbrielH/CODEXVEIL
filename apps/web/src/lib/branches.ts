import type { StoredSessionBlock, BlockReferences } from '@codexveil/database';
import { blockTypeLabels, parseBranchTarget } from '@codexveil/domain';
import type { Route } from 'next';
import { boardItemLabel, type BoardItem } from '@/components/boards/board-items';
import { blockPreview } from './block-preview';
import { campaignPath, sessionPath } from './routes';

/** Um destino possível de um botão de ramificação, com o nome que o mestre reconhece. */
export interface BranchOption {
  target: string;
  label: string;
  group: string;
}

const clip = (text: string) => {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > 70 ? `${line.slice(0, 67)}…` : line;
};

/** Blocos do roteiro como destinos, na ordem em que aparecem. */
export function blockOptions(
  blocks: readonly StoredSessionBlock[],
  references: BlockReferences,
): BranchOption[] {
  return blocks
    .filter((block) => block.type !== 'divider')
    .map((block, index) => ({
      target: `bloco:${block.id}`,
      label: clip(
        `${index + 1}. ${blockPreview(block, references) || blockTypeLabels[block.type]}`,
      ),
      group: 'Roteiro da sessão',
    }));
}

/** Cartões de um quadro como destinos. */
export function boardOptions(
  board: { id: string; title: string },
  items: readonly BoardItem[],
): BranchOption[] {
  return items
    .filter((item) => item.type !== 'arrow')
    .map((item) => ({
      target: `quadro:${board.id}:${item.id}`,
      label: clip(boardItemLabel(item)),
      group: `Quadro: ${board.title}`,
    }));
}

/** Endereço do destino: o bloco na aba Sessão, ou o cartão no quadro aberto e centralizado. */
export function branchHref(campaignId: string, sessionId: string, target: string): Route | null {
  const to = parseBranchTarget(target);
  if (!to) return null;
  return (
    to.kind === 'bloco'
      ? `${campaignPath(campaignId, '/sessao')}?s=${sessionId}#bloco-${to.blockId}`
      : `${sessionPath(campaignId, sessionId, '/editar')}?aba=quadro&quadro=${to.boardId}&cartao=${encodeURIComponent(to.itemId)}`
  ) as Route;
}

/** Rola até o bloco e o faz brilhar por um instante. `false` se ele não está nesta página. */
export function focusBlock(blockId: string): boolean {
  const element = document.getElementById(`bloco-${blockId}`);
  if (!element) return false;
  const card = element.closest('li') ?? element;
  card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  card.classList.remove('branch-target');
  void card.offsetWidth;
  card.classList.add('branch-target');
  window.setTimeout(() => card.classList.remove('branch-target'), 3000);
  return true;
}
