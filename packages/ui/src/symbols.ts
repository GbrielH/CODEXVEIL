/**
 * Símbolos em traço do Codexveil e de cada sistema de RPG: arte original, em código, numa grade de
 * 64×64. A mesma lista de formas vira SVG no site e `react-native-svg` no app. Nenhum deles copia
 * logotipo oficial.
 *
 * Este arquivo não importa nada: o script que gera ícones lê direto pelo Node.
 */

export const SYMBOL_VIEWBOX = '0 0 64 64';

/** Cores dos traços; cada tela pode trocar (por exemplo, tudo numa cor só). */
export interface SymbolColors {
  gold: string;
  violet: string;
  cyan: string;
  ink: string;
}
export const defaultSymbolColors: SymbolColors = {
  gold: '#E3B068',
  violet: '#7C4DDB',
  cyan: '#2BE6E6',
  ink: '#1A1030',
};

export interface SymbolShape {
  d: string;
  stroke?: keyof SymbolColors;
  fill?: keyof SymbolColors;
  /** Espessura do traço (padrão 2,5). */
  width?: number;
}

/** Círculo como caminho (o site e o app desenham tudo com `path`). */
const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
const at = (radius: number, degrees: number, center = 32) => {
  const angle = ((degrees - 90) * Math.PI) / 180;
  const round = (value: number) => Math.round(value * 100) / 100;
  return [
    round(center + radius * Math.cos(angle)),
    round(center + radius * Math.sin(angle)),
  ] as const;
};
/** Estrela de cinco pontas no centro do tambor. */
const fiveStar = Array.from({ length: 10 }, (_, index) => at(index % 2 ? 4 : 9.5, index * 36))
  .map(([x, y], index) => `${index ? 'L' : 'M'}${x} ${y}`)
  .join('');
const chambers = Array.from({ length: 6 }, (_, index) => at(18.5, index * 60));

export const SYSTEM_SYMBOLS = {
  // D20 com a asa do dragão atrás.
  dnd5e: [
    { d: 'M22 13C36 3 55 11 60 35C56 32 52.5 33 51 38C49 34 46 33 43 35', stroke: 'gold' },
    { d: 'M60 35C60 45 56 53 47 60C50 53 51.5 46 51 38', stroke: 'gold' },
    { d: 'M22 13C35 13 42 22 43 35M22 13C40 10 49 22 51 38', stroke: 'violet', width: 2 },
    { d: 'M23 21L38.6 30V48L23 57L7.4 48V30Z', stroke: 'gold', fill: 'ink' },
    { d: 'M23 30L32 45H14Z', stroke: 'gold', fill: 'violet', width: 2 },
    {
      d: 'M23 21V30M38.6 30L23 30L7.4 30M38.6 30L32 45L38.6 48M7.4 30L14 45L7.4 48M14 45L23 57L32 45',
      stroke: 'gold',
      width: 1.5,
    },
  ],
  // A tempestade sobre a torre.
  tormenta20: [
    {
      d: 'M17 27C8 27 7 16 15 15C16 6 28 3 33 9C41 4 50 10 48 16C57 17 56 27 47 27',
      stroke: 'gold',
    },
    {
      d: 'M20 60V46L17 43V36H23V40H28V36H36V40H41V36H47V43L44 46V60Z',
      stroke: 'gold',
      fill: 'ink',
    },
    { d: 'M28 60V54A4 4 0 0 1 36 54V60Z', stroke: 'gold', fill: 'violet', width: 2 },
    { d: 'M35 13L25 26H31L28 37L41 22H34L39 13Z', stroke: 'gold', fill: 'violet', width: 1.5 },
  ],
  // O olho biomecânico, com os filamentos.
  assimilacao: [
    { d: 'M15 17C8 15 6 7 13 5M50 17C56 16 58 11 56 8', stroke: 'violet', width: 2 },
    {
      d: 'M19 41C18 49 9 46 10 54M31 44C29 52 38 53 34 61M44 41C45 49 55 46 53 55',
      stroke: 'violet',
    },
    { d: 'M3 30C13 12 51 12 61 30C51 48 13 48 3 30Z', stroke: 'gold', fill: 'ink' },
    { d: circle(32, 30, 11), stroke: 'gold', width: 2 },
    {
      d: 'M32 19V23M32 37V41M21 30H25M39 30H43M24.2 22.2L27 25M37 35L39.8 37.8M39.8 22.2L37 25M27 35L24.2 37.8',
      stroke: 'gold',
      width: 1.5,
    },
    { d: circle(32, 30, 5.5), stroke: 'gold', fill: 'violet', width: 2 },
  ],
  // O triângulo e a fechadura, dentro do círculo partido.
  'triangle-agency': [
    {
      d: 'M24 4.9A28 28 0 0 0 7.8 46M40 4.9A28 28 0 0 1 56.2 46M15 54.4A28 28 0 0 0 49 54.4',
      stroke: 'violet',
      width: 2,
    },
    { d: 'M32 9L54 48.5H10Z', stroke: 'gold', width: 3 },
    {
      d: 'M32 22.5A5.5 5.5 0 0 1 35 32.6L37 42H27L29 32.6A5.5 5.5 0 0 1 32 22.5Z',
      stroke: 'gold',
      fill: 'violet',
      width: 2,
    },
  ],
  // O olho que vigia a vela.
  ordem2: [
    { d: 'M20.5 57.5A28 28 0 1 1 43.5 57.5', stroke: 'gold' },
    { d: 'M32 8V12M19 11L21 14.5M45 11L43 14.5', stroke: 'violet', width: 2 },
    { d: 'M8 27C18 13 46 13 56 27C46 41 18 41 8 27Z', stroke: 'gold', fill: 'ink' },
    { d: circle(32, 27, 7.5), stroke: 'gold', fill: 'violet', width: 2 },
    { d: 'M32 21C34.5 25 34.5 29 32 33C29.5 29 29.5 25 32 21Z', fill: 'gold' },
    { d: 'M32 38C36.5 43.5 35 48.5 32 48.5C29 48.5 27.5 43.5 32 38Z', fill: 'gold' },
    { d: 'M24.5 51H39.5V62H24.5Z', stroke: 'gold', fill: 'violet' },
  ],
  // O tambor de seis câmaras e a estrela.
  'som-das-seis': [
    { d: circle(32, 32, 28), stroke: 'gold', fill: 'ink' },
    ...chambers.map(([x, y]) => ({
      d: circle(x, y, 6.2),
      stroke: 'gold' as const,
      fill: 'violet' as const,
      width: 2,
    })),
    { d: `${fiveStar}Z`, fill: 'gold' },
  ],
  // O crânio de circuitos.
  'cyberpunk-red': [
    {
      d: 'M9 33C7 16 20 4 36 4C50 4 59 14 58 27C57 35 53 40 47 42L45 50L32 60H18C13 60 11 57 11 53V44L6 41Z',
      stroke: 'gold',
      fill: 'ink',
    },
    { d: 'M14 29L21 26L27 30V37L21 41L14 37Z', stroke: 'gold', fill: 'violet', width: 2 },
    { d: 'M12 50H29M17 46.5V54M23 46.5V54', stroke: 'gold', width: 2 },
    {
      d: 'M34 50V34L42 26V16M40 44V38L49 29V22M22 19V14L30 9M31 28V20',
      stroke: 'cyan',
      width: 2,
    },
    {
      d: [
        circle(42, 14.5, 2.2),
        circle(49, 20.5, 2.2),
        circle(22, 20.5, 2.2),
        circle(31, 18.5, 2.2),
      ].join(''),
      fill: 'cyan',
    },
  ],
} as const satisfies Record<string, readonly SymbolShape[]>;

export type SymbolSystemId = keyof typeof SYSTEM_SYMBOLS;

/** Dado de seis faces genérico, para um sistema que ainda não tem desenho próprio. */
const FALLBACK: readonly SymbolShape[] = [
  { d: 'M32 6L55 19V45L32 58L9 45V19Z', stroke: 'gold', fill: 'ink' },
  { d: 'M9 19L32 32L55 19M32 32V58', stroke: 'gold', width: 2 },
];
export const systemSymbol = (systemId: string): readonly SymbolShape[] =>
  (SYSTEM_SYMBOLS as Record<string, readonly SymbolShape[]>)[systemId] ?? FALLBACK;
