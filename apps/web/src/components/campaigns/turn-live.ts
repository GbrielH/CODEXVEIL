import { getSessionState, type CampaignTurn, type CodexveilClient } from '@codexveil/database';

/**
 * O resumo do turno existe enquanto o combate não é encerrado, mesmo que a sessão dele ainda não
 * tenha começado ou já tenha terminado. Só vale como "em andamento" com a sessão em andamento.
 * Sessão não publicada não chega ao jogador: aí vale o aviso geral de "há sessão em andamento".
 */
export function isTurnLive(sessionStatus: string | null, campaignPlaying: boolean): boolean {
  return sessionStatus === null ? campaignPlaying : sessionStatus === 'in_progress';
}

export async function loadTurnLive(
  client: CodexveilClient,
  turn: Pick<CampaignTurn, 'campaignId' | 'sessionId'>,
): Promise<boolean> {
  const { data, error } = await client
    .from('sessions')
    .select('status')
    .eq('id', turn.sessionId)
    .maybeSingle();
  if (error) throw error;
  if (data) return isTurnLive(data.status, false);
  return isTurnLive(null, (await getSessionState(client, turn.campaignId)).playing);
}

/** De quem é a vez, sem dizer o nome de quem o mestre ocultou. */
export function turnOwnerLabel(activeName: string | null): string {
  return activeName ? `Vez de ${activeName}` : 'Vez de um personagem do mestre';
}

/** Início da contagem do turno; nunca no futuro, para o relógio não parar em 0:00. */
export function turnStart(updatedAt: string, now: number): number {
  const changed = Date.parse(updatedAt);
  return Number.isFinite(changed) ? Math.min(changed, now) : now;
}

/** Tempo corrido em `m:ss` ou `h:mm:ss`. */
export function turnClock(milliseconds: number): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, '0');
  return hours
    ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}`
    : `${minutes}:${seconds}`;
}
