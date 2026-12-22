/**
 * Regras puras dos momentos da mesa (só visuais), usadas pelo site e pelo app: PV crítico,
 * capítulo da sessão e o nível de efeitos visuais da pessoa.
 */

/** Fração do PV máximo a partir da qual a tela avisa que o personagem está por um fio. */
export const HP_CRITICAL_RATIO = 0.25;

/** PV crítico: acima de 0 (caído é outro momento) e até 25% do máximo. */
export function isHpCritical(current: number, max: number | null): boolean {
  if (!max || max <= 0) return false;
  return current > 0 && current <= max * HP_CRITICAL_RATIO;
}

export interface ChapterSession {
  id: string;
  /** `null` na sessão extra. */
  number: number | null;
  title: string;
  status: string;
  recap: string;
}

export interface Chapter {
  number: number | null;
  title: string;
  /** Resumo da sessão anterior (a de número imediatamente menor que tenha resumo). */
  previousRecap: string | null;
}

/** "Capítulo 4" ou "Sessão extra". */
export const chapterLabel = (chapter: { number: number | null }): string =>
  chapter.number === null ? 'Sessão extra' : `Capítulo ${chapter.number}`;

/**
 * Sessão que acabou de começar: estava com outro status antes e agora está em andamento. Na
 * primeira leitura (`before` vazio) nada conta, para não abrir o capítulo ao entrar na página.
 */
export function startedChapter(
  before: ReadonlyMap<string, string> | null,
  sessions: readonly ChapterSession[],
): Chapter | null {
  if (!before) return null;
  const started = sessions.find(
    (session) =>
      session.status === 'in_progress' &&
      before.has(session.id) &&
      before.get(session.id) !== 'in_progress',
  );
  if (!started) return null;
  // A extra não tem antes nem depois na numeração: abre sem o "Anteriormente".
  const { number } = started;
  const previous =
    number === null
      ? undefined
      : sessions
          .filter(
            (session) => session.number !== null && session.number < number && session.recap.trim(),
          )
          .sort((a, b) => (b.number ?? 0) - (a.number ?? 0))[0];
  return {
    number: started.number,
    title: started.title,
    previousRecap: previous ? previous.recap.trim() : null,
  };
}

/**
 * Nível de efeitos visuais da pessoa, combinando a preferência do perfil com o "reduzir
 * movimento" do sistema.
 *
 * - `full`: tudo (padrão em telas grandes).
 * - `light`: sem os efeitos pesados (clima do mapa, faíscas). Padrão em telas pequenas.
 * - `off`: sem animações de efeito; só o essencial, parado.
 */
export type EffectsLevel = 'full' | 'light' | 'off';

/** Largura até onde `system` vale como efeitos leves (celulares). */
export const SMALL_SCREEN_PX = 640;

export function effectsLevelFor(
  preference: string | undefined,
  systemReduced: boolean,
  screenWidth: number,
): EffectsLevel {
  if (systemReduced || preference === 'reduce') return 'off';
  if (preference === 'light') return 'light';
  if (preference === 'full') return 'full';
  return screenWidth > 0 && screenWidth < SMALL_SCREEN_PX ? 'light' : 'full';
}
