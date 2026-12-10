/**
 * Nível de efeitos visuais da pessoa, combinando a preferência do perfil (`data-motion` no
 * `<html>`, espelhado no navegador para a abertura) com o "reduzir movimento" do sistema.
 *
 * - `full`: tudo (padrão em telas grandes).
 * - `light`: sem os efeitos pesados (clima do mapa, faíscas). Padrão em telas pequenas.
 * - `off`: sem animações de efeito; só o essencial, parado.
 */
export type EffectsLevel = 'full' | 'light' | 'off';

/** Chave no navegador com a preferência do perfil, lida pelo script da abertura. */
export const MOTION_STORAGE_KEY = 'codexveil:movimento';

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

/** Nível atual no navegador (fora dele, `full`). */
export function currentEffectsLevel(): EffectsLevel {
  if (typeof window === 'undefined') return 'full';
  return effectsLevelFor(
    document.documentElement.dataset.motion,
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    window.innerWidth,
  );
}
