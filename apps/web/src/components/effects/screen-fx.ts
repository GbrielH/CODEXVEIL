import { canPlayEphemeral } from './ephemeral';
import { currentEffectsLevel, type EffectsLevel } from '@/lib/motion';

/**
 * Efeitos de tela soltos no <body> (somem sozinhos): o susto do Dado de Pavor (Ordem 2), o selo
 * de Caos (Triangle Agency) e a fogueira do descanso. Só camada visual; nenhum muda regra ou dado.
 * Com efeitos desligados (ou "reduzir movimento" no sistema) nada aparece; com efeitos leves a
 * versão é curta e sem partículas.
 */

/** O pavor "rolou alto" quando anulou pelo menos um dado do teste. */
export function fearStruck(result: { fear: number | null; values: number[]; kept: number[] }) {
  return result.fear !== null && result.kept.length < result.values.length;
}

/** Texto do selo de Caos; `null` quando a rolagem não gerou Caos. */
export function chaosStampText(chaos: number): string | null {
  return chaos > 0 ? `CAOS +${chaos}` : null;
}

/** Duração (ms) de cada efeito no nível de efeitos dado; 0 = não mostra. */
export function screenFxDuration(kind: 'fear' | 'chaos' | 'rest', level: EffectsLevel): number {
  if (level === 'off') return 0;
  const full = { fear: 1400, chaos: 2600, rest: 3600 }[kind];
  return level === 'full' ? full : Math.round(full * 0.6);
}

function mount(kind: 'fear' | 'chaos' | 'rest', build: (root: HTMLElement, full: boolean) => void) {
  if (typeof document === 'undefined' || !canPlayEphemeral()) return;
  const level = currentEffectsLevel();
  const duration = screenFxDuration(kind, level);
  if (!duration) return;
  const root = document.createElement('div');
  root.className = `screen-fx screen-fx-${kind}${level === 'full' ? '' : ' screen-fx-light'}`;
  root.style.setProperty('--fx-duration', `${duration}ms`);
  root.setAttribute('aria-hidden', 'true');
  build(root, level === 'full');
  root.addEventListener('click', () => root.remove());
  document.body.append(root);
  window.setTimeout(() => root.remove(), duration);
}

/** Ordem 2: a tela distorce, pisca e escurece por um instante quando o pavor anula dados. */
export function fearHorror(fear: number): void {
  mount('fear', (root, full) => {
    const text = document.createElement('p');
    text.className = 'screen-fx-fear-text';
    text.textContent = `PAVOR ${fear}`;
    root.append(text);
    if (full) {
      const noise = document.createElement('div');
      noise.className = 'screen-fx-noise';
      root.prepend(noise);
    }
  });
}

/** Triangle Agency: selo corporativo vermelho no canto a cada Caos gerado. */
export function chaosStamp(chaos: number): void {
  const label = chaosStampText(chaos);
  if (!label) return;
  mount('chaos', (root) => {
    const stamp = document.createElement('div');
    stamp.className = 'screen-fx-stamp';
    const main = document.createElement('strong');
    main.textContent = label;
    const note = document.createElement('span');
    note.textContent = 'A AGÊNCIA AGRADECE';
    stamp.append(main, note);
    root.append(stamp);
  });
}

/** Descanso: fogueira acesa no rodapé da tela, com brasas subindo (só com todos os efeitos). */
export function restCampfire(kind: 'short_rest' | 'long_rest'): void {
  mount('rest', (root, full) => {
    const card = document.createElement('div');
    card.className = 'screen-fx-campfire';
    const fire = document.createElement('div');
    fire.className = 'screen-fx-fire';
    for (let index = 0; index < 3; index += 1) {
      const flame = document.createElement('span');
      flame.className = 'screen-fx-flame';
      fire.append(flame);
    }
    const label = document.createElement('p');
    label.textContent = kind === 'long_rest' ? 'Descanso longo' : 'Descanso curto';
    card.append(fire, label);
    root.append(card);
    if (full) {
      for (let index = 0; index < 18; index += 1) {
        const ember = document.createElement('span');
        ember.className = 'screen-fx-ember';
        ember.style.left = `${40 + Math.random() * 20}%`;
        ember.style.animationDelay = `${Math.random() * 1.6}s`;
        root.append(ember);
      }
    }
  });
}
