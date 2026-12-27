import type { MapToken, SessionMap } from '@codexveil/database';

/**
 * Personagem de jogador? O NPC de ficha completa também é um token de personagem, mas só o mestre
 * decide quando ele aparece: não entra na revelação do mapa nem abre a névoa.
 */
export function isPartyToken(
  token: Pick<MapToken, 'kind' | 'characterId'>,
  party: ReadonlySet<string>,
): boolean {
  return token.kind === 'character' && token.characterId !== null && party.has(token.characterId);
}

/** O que os jogadores passam a ver quando o mestre mostra o mapa (texto da confirmação). */
export function mapRevealSummary(
  map: Pick<SessionMap, 'fogEnabled' | 'lineOfSight'>,
  tokens: readonly Pick<MapToken, 'kind' | 'characterId' | 'isHidden' | 'label'>[],
  party: ReadonlySet<string>,
): { background: string; shown: string[]; hidden: string[] } {
  const appears = tokens.filter((token) => !token.isHidden || isPartyToken(token, party));
  return {
    background: map.lineOfSight
      ? 'Cada jogador vê só a parte que o token dele enxerga.'
      : map.fogEnabled
        ? 'Eles veem só a parte sem névoa.'
        : 'A névoa está desligada: eles veem a imagem inteira.',
    shown: appears.map((token) => token.label),
    hidden: tokens.filter((token) => !appears.includes(token)).map((token) => token.label),
  };
}

/**
 * Mapa que abre primeiro para o mestre: o que os jogadores estão vendo agora; sem nenhum, o
 * primeiro preparado para a sessão da vez. Vale igual em Jogo e em Mapa.
 */
export function firstMap<T extends Pick<SessionMap, 'isActive' | 'sessionId'>>(
  maps: readonly T[],
  sessionId: string,
): T | null {
  return (
    maps.find((entry) => entry.isActive) ??
    maps.find((entry) => entry.sessionId === sessionId) ??
    null
  );
}

/** Token inteiro coberto pela névoa: nenhum dos quadrados dele está aberto (`"x,y"`). */
export function isUnderFog(
  token: { x: number; y: number },
  side: number,
  openCells: ReadonlySet<string>,
): boolean {
  for (let y = token.y; y < token.y + side; y += 1)
    for (let x = token.x; x < token.x + side; x += 1) if (openCells.has(`${x},${y}`)) return false;
  return true;
}
