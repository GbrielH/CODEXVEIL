/**
 * Tira de um estilo as chaves com valor `undefined`. O React Native do aparelho copia essas chaves
 * ao juntar estilos: `color: alerta ? vermelho : undefined` apagava a cor do tema e o texto saía
 * preto no Android (no navegador, não).
 */
export function withoutUndefined<T extends object>(style: T | undefined): Partial<T> | undefined {
  if (!style || !Object.values(style).includes(undefined)) return style;
  return Object.fromEntries(
    Object.entries(style).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}
