/** Regras puras dos momentos da mesa (só visuais): PV crítico e capítulo da sessão. */

/** Fração do PV máximo a partir da qual a tela avisa que o personagem está por um fio. */
export const HP_CRITICAL_RATIO = 0.25;

/** PV crítico: acima de 0 (caído é outro momento) e até 25% do máximo. */
export function isHpCritical(current: number, max: number | null): boolean {
  if (!max || max <= 0) return false;
  return current > 0 && current <= max * HP_CRITICAL_RATIO;
}

export interface ChapterSession {
  id: string;
  number: number;
  title: string;
  status: string;
  recap: string;
}

export interface Chapter {
  number: number;
  title: string;
  /** Resumo da sessão anterior (a de número imediatamente menor que tenha resumo). */
  previousRecap: string | null;
}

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
  const previous = sessions
    .filter((session) => session.number < started.number && session.recap.trim())
    .sort((a, b) => b.number - a.number)[0];
  return {
    number: started.number,
    title: started.title,
    previousRecap: previous ? previous.recap.trim() : null,
  };
}
