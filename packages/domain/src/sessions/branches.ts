/**
 * Botões de ramificação ("aceitaram" → cartão X): navegação do mestre entre os blocos do roteiro e
 * os cartões dos quadros da sessão. Não liberam nada aos jogadores.
 */

export interface BranchButton {
  id: string;
  label: string;
  /** `bloco:<id do bloco>` ou `quadro:<id do quadro>:<id do cartão>`. */
  target: string;
}

export type BranchTarget =
  { kind: 'bloco'; blockId: string } | { kind: 'quadro'; boardId: string; itemId: string };

export const MAX_BRANCH_BUTTONS = 12;
export const MAX_BRANCH_LABEL = 60;
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const BLOCK = new RegExp(`^bloco:(${UUID})$`, 'i');
const CARD = new RegExp(`^quadro:(${UUID}):(.{1,64})$`, 'i');

export function parseBranchTarget(target: string): BranchTarget | null {
  const block = BLOCK.exec(target);
  if (block?.[1]) return { kind: 'bloco', blockId: block[1] };
  const card = CARD.exec(target);
  if (card?.[1] && card[2]) return { kind: 'quadro', boardId: card[1], itemId: card[2] };
  return null;
}

/** Lê a lista gravada, descartando o que não for um botão com rótulo e destino válidos. */
export function parseBranchButtons(raw: unknown): BranchButton[] {
  if (!Array.isArray(raw)) return [];
  const buttons: BranchButton[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const { id, label, target } = entry as Record<string, unknown>;
    if (typeof id !== 'string' || !id || typeof label !== 'string' || typeof target !== 'string')
      continue;
    const text = label.trim().slice(0, MAX_BRANCH_LABEL);
    if (!text || !parseBranchTarget(target) || buttons.some((button) => button.id === id)) continue;
    buttons.push({ id: id.slice(0, 64), label: text, target });
    if (buttons.length === MAX_BRANCH_BUTTONS) break;
  }
  return buttons;
}
