/** Regras puras da tela do mapa: o que o jogador enxerga, a área do pincel e a confirmação. */
import type { MapToken, SessionMap } from '@codexveil/database';
import { cellRect, tokenSizeSquares, type GridRect } from '@codexveil/domain';

/** Todas as células do token cobertas pela névoa: o jogador não pode saber que ele está ali. */
export function coveredByFog(
  token: Pick<MapToken, 'x' | 'y' | 'size'>,
  revealed: ReadonlySet<string>,
): boolean {
  const side = Math.ceil(tokenSizeSquares[token.size]);
  const left = Math.floor(token.x);
  const top = Math.floor(token.y);
  for (let y = top; y < top + side; y += 1)
    for (let x = left; x < left + side; x += 1) if (revealed.has(`${x},${y}`)) return false;
  return true;
}

export type FogBrush = 1 | 3 | 5 | 'area';

/** Área que um toque da névoa pinta: o quadrado tocado no meio de um pincel de `size` por `size`. */
export function brushRect(
  cell: { x: number; y: number },
  size: Exclude<FogBrush, 'area'>,
  cols: number,
  rows: number,
): GridRect {
  const reach = (size - 1) / 2;
  return cellRect(
    { x: cell.x - reach, y: cell.y - reach },
    { x: cell.x + reach, y: cell.y + reach },
    cols,
    rows,
  );
}

/** Personagem de jogador. O NPC de ficha completa também é token de personagem, mas não entra. */
export const isPartyToken = (
  token: Pick<MapToken, 'kind' | 'characterId'>,
  party: ReadonlySet<string>,
): boolean =>
  token.kind === 'character' && token.characterId !== null && party.has(token.characterId);

/** Texto da confirmação: o que os jogadores passam a ver quando o mestre mostra o mapa. */
export function revealMessage(
  map: Pick<SessionMap, 'fogEnabled' | 'lineOfSight'>,
  tokens: readonly Pick<MapToken, 'kind' | 'characterId' | 'isHidden' | 'label'>[],
  party: ReadonlySet<string>,
): string {
  const shown = tokens.filter((token) => !token.isHidden || isPartyToken(token, party));
  const hidden = tokens.filter((token) => !shown.includes(token));
  const names = (list: typeof shown) => list.map((token) => token.label || 'sem nome').join(', ');
  return [
    map.lineOfSight
      ? 'Cada jogador vê só a parte que o personagem dele enxerga.'
      : map.fogEnabled
        ? 'Eles veem só a parte sem névoa.'
        : 'A névoa está desligada: eles veem a imagem inteira.',
    shown.length ? `Aparecem: ${names(shown)}.` : 'Nenhum token aparece.',
    ...(hidden.length ? [`Continuam ocultos: ${names(hidden)}.`] : []),
  ].join('\n');
}

export interface BoardImage {
  path: string;
  label: string;
  width: number;
  height: number;
}

/** Imagens dos quadros da sessão, para virarem mapa. */
export function boardImages(
  boards: readonly { title: string; items: readonly unknown[] }[],
): BoardImage[] {
  return boards.flatMap(({ title, items }) =>
    items
      .flatMap((entry): Omit<BoardImage, 'label'>[] => {
        if (!entry || typeof entry !== 'object') return [];
        const { type, path, w, h } = entry as Record<string, unknown>;
        return type === 'image' && typeof path === 'string' && path
          ? [{ path, width: typeof w === 'number' ? w : 0, height: typeof h === 'number' ? h : 0 }]
          : [];
      })
      .map((image, index) => ({ ...image, label: `${title}: imagem ${index + 1}` })),
  );
}
