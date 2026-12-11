import { effectsLevelFor, type EffectsLevel } from '@codexveil/domain';

export { effectsLevelFor, SMALL_SCREEN_PX, type EffectsLevel } from '@codexveil/domain';

/** Chave no navegador com a preferência do perfil, lida pelo script da abertura. */
export const MOTION_STORAGE_KEY = 'codexveil:movimento';

/** Nível atual no navegador (fora dele, `full`). */
export function currentEffectsLevel(): EffectsLevel {
  if (typeof window === 'undefined') return 'full';
  return effectsLevelFor(
    document.documentElement.dataset.motion,
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    window.innerWidth,
  );
}
