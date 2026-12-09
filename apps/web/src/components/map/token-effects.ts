/**
 * Aparência do token conforme as condições: o estado da cena fica visível sem abrir a ficha.
 * Invisível fica translúcido, Envenenado esverdeado, Caído deitado, Paralisado/Petrificado/
 * Atordoado acinzentados, Inconsciente apagado e Amedrontado tremendo.
 */
export interface TokenConditionLook {
  /** Multiplica a opacidade do token. */
  opacity: number;
  /** Filtro CSS aplicado ao desenho do token (imagem e cor). */
  filter: string;
  /** Rotação em graus (Caído: deitado). */
  rotate: number;
  /** Classe de animação (tremor de medo, brilho da concentração). */
  animation: 'shake' | 'pulse' | null;
}

export function tokenConditionLook(keys: readonly string[]): TokenConditionLook {
  const has = (key: string) => keys.includes(key);
  const filters: string[] = [];
  let opacity = 1;
  if (has('invisible')) opacity *= 0.35;
  if (has('unconscious')) {
    opacity *= 0.7;
    filters.push('brightness(0.45)');
  }
  if (has('petrified')) filters.push('grayscale(1) contrast(1.2) brightness(0.9)');
  else if (has('paralyzed') || has('stunned')) filters.push('grayscale(0.85)');
  if (has('poisoned')) filters.push('sepia(0.5) hue-rotate(60deg) saturate(1.6)');
  if (has('charmed')) filters.push('drop-shadow(0 0 0.12px #ff7ac8)');
  if (has('blinded')) filters.push('blur(0.02px) brightness(0.8)');
  const animation = has('frightened') ? 'shake' : has('concentrating') ? 'pulse' : null;
  return {
    opacity,
    filter: filters.join(' '),
    rotate: has('prone') ? 90 : 0,
    animation,
  };
}
