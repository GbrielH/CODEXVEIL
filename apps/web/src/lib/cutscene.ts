import type { Cutscene } from '@codexveil/database';

/** O que está tocando, com o endereço temporário (resposta de `/api/cutscene`). */
export type LiveCutscene = Omit<Cutscene, 'objectKey'> & { url: string };

/** Diferença tolerada entre a posição de cada tela e a da mesa. */
export const CUTSCENE_DRIFT_SECONDS = 0.6;

/** Estado recebido + o instante (relógio local, monotônico) em que ele valia. */
export interface CutsceneClock {
  state: Cutscene['state'];
  position: number;
  at: number;
}

/** Posição da mesa agora. Negativa: contagem até o começo. */
export const tablePosition = (clock: CutsceneClock, now: number): number =>
  clock.state === 'pausada' ? clock.position : clock.position + (now - clock.at) / 1000;

/** Para onde pular, ou `null` quando a tela já está junto da mesa. */
export function driftSeek(current: number, target: number, paused = false): number | null {
  const goal = Math.max(0, target);
  return Math.abs(current - goal) > (paused ? 0.05 : CUTSCENE_DRIFT_SECONDS) ? goal : null;
}

export async function fetchCutscene(
  campaignId: string,
): Promise<{ cutscene: LiveCutscene; clock: CutsceneClock } | null> {
  const before = performance.now();
  const response = await fetch(`/api/cutscene?campanha=${campaignId}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`cutscene ${response.status}`);
  const { cutscene } = (await response.json()) as { cutscene: LiveCutscene | null };
  if (!cutscene) return null;
  return {
    cutscene,
    // A posição valia mais ou menos no meio da ida e volta do pedido.
    clock: {
      state: cutscene.state,
      position: cutscene.position,
      at: (before + performance.now()) / 2,
    },
  };
}
