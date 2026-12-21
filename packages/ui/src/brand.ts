/**
 * Símbolo do Codexveil: o códex aberto dentro do arco ogival, sob a estrela de quatro pontas.
 *
 * Os caminhos usam um viewBox 64×64 e são compartilhados entre web (SVG), mobile
 * (react-native-svg) e o script que gera ícones PNG. Este arquivo só pode importar tipos: ele é
 * lido diretamente pelo Node no script de geração de assets.
 */
import type { SymbolColors, SymbolShape } from './symbols';

export const EMBLEM_VIEWBOX = '0 0 64 64';

/** Ouro nos traços, violeta nas páginas e tinta escura no fundo do arco. */
export const defaultEmblemColors: Omit<SymbolColors, 'cyan'> = {
  gold: '#E3B068',
  violet: '#7C4DDB',
  ink: '#1A1030',
};

/** As formas do símbolo, na ordem de desenho. */
export const emblemShapes: readonly SymbolShape[] = [
  { d: 'M9 61V32C9 18 20 10 32 3C44 10 55 18 55 32V61Z', fill: 'ink' },
  { d: 'M16 61H9V32C9 18 20 10 32 3C44 10 55 18 55 32V61H48', stroke: 'gold', width: 3 },
  { d: 'M15 54V33C15 23 22 16 32 10C42 16 49 23 49 33V54', stroke: 'violet', width: 1.5 },
  { d: 'M32 14L33.8 21.2L40 23L33.8 24.8L32 32L30.2 24.8L24 23L30.2 21.2Z', fill: 'gold' },
  {
    d: 'M32 39.5C28 36 21.5 35 15.5 36V52C21.5 51 28 52 32 55.5Z',
    stroke: 'gold',
    fill: 'violet',
    width: 2,
  },
  {
    d: 'M32 39.5C36 36 42.5 35 48.5 36V52C42.5 51 36 52 32 55.5Z',
    stroke: 'gold',
    fill: 'violet',
    width: 2,
  },
];

export interface EmblemSvgOptions {
  /** Tamanho do quadro final em pixels (o SVG é quadrado). */
  size?: number;
  /** Cor de fundo do quadro; omitida = transparente. */
  background?: string;
  /** Fração do quadro ocupada pelo emblema (0–1). Ícones adaptativos usam ~0.6. */
  scale?: number;
  /** Desenha tudo em uma única cor (ícones monocromáticos do Android). */
  monochrome?: string;
  colors?: Partial<typeof defaultEmblemColors>;
}

/** Gera a marcação SVG completa do símbolo (usada para favicon e ícones rasterizados). */
export function emblemSvg(options: EmblemSvgOptions = {}): string {
  const size = options.size ?? 64;
  const scale = options.scale ?? 1;
  const colors: Record<string, string> = { ...defaultEmblemColors, ...options.colors };
  const offset = (64 - 64 * scale) / 2;
  const transform = `translate(${offset} ${offset}) scale(${scale})`;
  const background = options.background
    ? `<rect width="64" height="64" fill="${options.background}"/>`
    : '';
  // Numa cor só, o fundo do arco e o preenchimento das páginas somem: ficam os traços e a estrela.
  const paint = (shape: SymbolShape) => {
    const fill = options.monochrome
      ? shape.stroke
        ? 'none'
        : options.monochrome
      : shape.fill
        ? colors[shape.fill]
        : 'none';
    const stroke = shape.stroke ? (options.monochrome ?? colors[shape.stroke]) : null;
    return (
      `<path d="${shape.d}" fill="${fill}"` +
      (stroke
        ? ` stroke="${stroke}" stroke-width="${shape.width ?? 2.5}" stroke-linecap="round" stroke-linejoin="round"`
        : '') +
      '/>'
    );
  };
  const body = emblemShapes
    .filter((shape) => !(options.monochrome && shape.fill === 'ink'))
    .map(paint)
    .join('');

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${EMBLEM_VIEWBOX}">` +
    background +
    `<g transform="${transform}">${body}</g>` +
    `</svg>`
  );
}
