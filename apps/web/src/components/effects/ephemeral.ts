/**
 * Efeitos momentâneos (animação e som de crítico/falha, aura, efeitos de tela) só tocam na aba
 * em que a pessoa está olhando, e só na hora. Quem mestra com várias abas abertas (Jogo, Sessão,
 * Dados…) ouve o crítico uma vez, na aba em foco; nas outras o efeito é descartado, sem ficar na
 * fila para aparecer atrasado quando a pessoa trocar de aba. O registro da rolagem (mural,
 * histórico) não passa por aqui e continua igual em todas as abas.
 *
 * Regra: a aba precisa estar visível. Visível e em foco toca. Visível sem foco (duas janelas lado
 * a lado, ou a TV da mesa) só toca se nenhuma outra aba do Codexveil estiver em foco agora; as
 * abas avisam umas às outras pelo localStorage.
 */

const FOCUS_KEY = 'codexveil:aba-em-foco';
/** Um registro de foco sem renovação por este tempo é de uma aba que fechou sem avisar. */
const FOCUS_STALE_MS = 90_000;
const HEARTBEAT_MS = 30_000;

const tabId =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;

interface FocusRecord {
  id: string;
  at: number;
}

function readFocus(): FocusRecord | null {
  try {
    const raw = window.localStorage.getItem(FOCUS_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<FocusRecord>;
    return typeof value.id === 'string' && typeof value.at === 'number'
      ? { id: value.id, at: value.at }
      : null;
  } catch {
    return null;
  }
}

function writeFocus(focused: boolean) {
  try {
    if (focused) window.localStorage.setItem(FOCUS_KEY, JSON.stringify({ id: tabId, at: Date.now() }));
    else if (readFocus()?.id === tabId) window.localStorage.removeItem(FOCUS_KEY);
  } catch {
    // Sem armazenamento: vale só a regra de visível + foco desta aba.
  }
}

let tracking = false;

/** Começa a avisar as outras abas quando esta ganha ou perde o foco (uma vez por página). */
function track() {
  if (tracking || typeof window === 'undefined') return;
  tracking = true;
  const sync = () => writeFocus(document.visibilityState === 'visible' && document.hasFocus());
  window.addEventListener('focus', sync);
  window.addEventListener('blur', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => writeFocus(false));
  window.setInterval(() => {
    if (document.visibilityState === 'visible' && document.hasFocus()) writeFocus(true);
  }, HEARTBEAT_MS);
  sync();
}

if (typeof window !== 'undefined') track();

/** Esta aba pode tocar um efeito momentâneo agora? (Chame na hora de tocar, não antes.) */
export function canPlayEphemeral(): boolean {
  if (typeof document === 'undefined') return false;
  track();
  if (document.visibilityState !== 'visible') return false;
  if (document.hasFocus()) return true;
  const other = readFocus();
  return !other || other.id === tabId || Date.now() - other.at > FOCUS_STALE_MS;
}

/**
 * Acompanha uma animação que leva tempo (dados rolando): devolve `stillLive()`, falso se a aba
 * ficou escondida em algum momento desde o início. O navegador pausa a animação em segundo plano
 * e a termina quando a pessoa volta; o efeito do fim, aí, seria atrasado e é descartado.
 */
export function watchEphemeral(): { stillLive: () => boolean; stop: () => void } {
  if (typeof document === 'undefined') return { stillLive: () => false, stop: () => undefined };
  let hidden = document.visibilityState !== 'visible';
  const onChange = () => {
    if (document.visibilityState !== 'visible') hidden = true;
  };
  document.addEventListener('visibilitychange', onChange);
  return {
    stillLive: () => !hidden && canPlayEphemeral(),
    stop: () => document.removeEventListener('visibilitychange', onChange),
  };
}
