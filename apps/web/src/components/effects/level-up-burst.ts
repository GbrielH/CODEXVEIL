import { currentEffectsLevel } from '@/lib/motion';

/**
 * Comemoração da subida de nível: clarão dourado, faíscas subindo e o resumo do que o personagem
 * ganhou ("+8 PV · Especialização…"). Elemento solto no <body>, some sozinho; com movimento reduzido
 * no sistema, aparece só o cartão, sem faíscas.
 */
export function celebrateLevelUp(level: number, name: string, summary: string): void {
  if (typeof document === 'undefined') return;
  // Faíscas só com todos os efeitos; leves ou desligados mostram só o cartão.
  const reduced = currentEffectsLevel() !== 'full';
  const root = document.createElement('div');
  root.className = 'levelup-burst';
  root.setAttribute('role', 'status');
  root.setAttribute('aria-live', 'polite');

  const card = document.createElement('div');
  card.className = 'levelup-card';
  const eyebrow = document.createElement('p');
  eyebrow.className = 'levelup-eyebrow';
  eyebrow.textContent = name;
  const title = document.createElement('p');
  title.className = 'levelup-title';
  title.textContent = `Nível ${level}!`;
  const details = document.createElement('p');
  details.className = 'levelup-details';
  // "Subiu de nível: Ladino 6 (nível 6) · +7 PV máximos · …" → só os ganhos.
  details.textContent = summary.replace(/^Subiu de nível:\s*/i, '').replace(/\.$/, '');
  card.append(eyebrow, title, details);
  root.append(card);

  if (!reduced) {
    for (let index = 0; index < 28; index += 1) {
      const spark = document.createElement('span');
      spark.className = 'levelup-spark';
      spark.style.left = `${Math.random() * 100}%`;
      spark.style.animationDelay = `${Math.random() * 0.9}s`;
      spark.style.animationDuration = `${1.6 + Math.random() * 1.4}s`;
      root.append(spark);
    }
  }
  root.addEventListener('click', () => root.remove());
  document.body.append(root);
  window.setTimeout(() => root.remove(), 4200);
}
