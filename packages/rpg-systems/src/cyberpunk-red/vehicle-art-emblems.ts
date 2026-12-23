/**
 * Marcas dos donos na lataria. São símbolos próprios do Codexveil, inventados para cada grupo: não
 * reproduzem os logos dos livros nem dos jogos.
 */
import type { CpVehicleEmblem } from './vehicle-plate';
import { disc, line, ring, shape } from './vehicle-art-kit';

export const cpVehicleEmblemLabels: Record<CpVehicleEmblem, string> = {
  arasaka: 'Arasaka',
  militech: 'Militech',
  'kang-tao': 'Kang Tao',
  biotechnica: 'Biotechnica',
  petrochem: 'Petrochem',
  zetatech: 'Zetatech',
  'trauma-team': 'Trauma Team',
  ncpd: 'NCPD (polícia)',
  maelstrom: 'Maelstrom',
  'tyger-claws': 'Tyger Claws',
  valentinos: 'Valentinos',
  nomades: 'Nômades',
};

/** Pintura de fábrica de cada marca (quando o dono não escolhe cor) e a cor do símbolo. */
export const cpVehicleEmblemColors: Record<CpVehicleEmblem, { color: string; accent: string }> = {
  arasaka: { color: '#15161b', accent: '#ff2b3d' },
  militech: { color: '#4d5645', accent: '#ffc23d' },
  'kang-tao': { color: '#d9dee6', accent: '#ff7a1f' },
  biotechnica: { color: '#e4ebe2', accent: '#3fbf5a' },
  petrochem: { color: '#c8641e', accent: '#ffe08a' },
  zetatech: { color: '#24457f', accent: '#58d7ff' },
  'trauma-team': { color: '#eef2f4', accent: '#18c7a5' },
  ncpd: { color: '#1d2f5c', accent: '#f2f5ff' },
  maelstrom: { color: '#2b1417', accent: '#ff4a2e' },
  'tyger-claws': { color: '#23123c', accent: '#ff4fc3' },
  valentinos: { color: '#7c1626', accent: '#ffc94d' },
  nomades: { color: '#8a6b45', accent: '#f1e2c0' },
};

/** Símbolo em volta de (0, 0), dentro de um círculo de raio 14. */
const SYMBOLS: Record<CpVehicleEmblem, (color: string) => string> = {
  // Fortaleza em degraus.
  arasaka: (c) =>
    shape('M-2 -13H2V-7H7V-1H11V5H-11V-1H-7V-7H-2Z', c) + shape('M-13 8H13V11H-13Z', c),
  // Divisas de patente.
  militech: (c) =>
    shape('M0 -13L12 -3V3L0 -7L-12 3V-3Z', c) + shape('M0 -3L12 7V13L0 3L-12 13V7Z', c),
  // Janela de treliça.
  'kang-tao': (c) => line('M0 -13L13 0L0 13L-13 0Z', c, 3) + shape('M0 -6L6 0L0 6L-6 0Z', c),
  // Broto com duas folhas.
  biotechnica: (c) =>
    line('M0 13V-2', c, 3) +
    shape('M0 2Q-13 2 -12 -11Q1 -10 0 2Z', c) +
    shape('M0 7Q12 7 12 -5Q0 -5 0 7Z', c),
  // Gota com nível de tanque.
  petrochem: (c) =>
    line('M0 -13Q11 0 9 6A9.5 9.5 0 0 1 -9 6Q-11 0 0 -13Z', c, 2.6) +
    shape('M-7 4H7A7.4 7.4 0 0 1 -7 4Z', c),
  // Nós de circuito.
  zetatech: (c) =>
    line('M-9 -8H4L-4 8H9', c, 3) + disc(-10, -8, 3.4, c) + disc(10, 8, 3.4, c) + disc(0, 0, 3, c),
  // Batimento cardíaco.
  'trauma-team': (c) => line('M-13 1H-7L-3 -10L3 11L7 1H13', c, 3.4),
  // Distintivo.
  ncpd: (c) =>
    line('M0 -13L11 -9V1Q11 9 0 13Q-11 9 -11 1V-9Z', c, 2.8) +
    shape('M-6 -4H6V-1H-6ZM-6 2H6V5H-6Z', c),
  // Olho dentro de anéis quebrados.
  maelstrom: (c) =>
    line('M-12 -5A13 13 0 0 1 5 -12M12 5A13 13 0 0 1 -5 12', c, 3) +
    ring(0, 0, 6.4, c, 2.4) +
    shape('M-1.6 -5H1.6V5H-1.6Z', c),
  // Duas lâminas cruzadas.
  'tyger-claws': (c) =>
    shape('M-12 -11Q2 -6 12 12Q-5 3 -12 -11Z', c) +
    shape('M12 -11Q6 0 1 2L-2 -1Q4 -7 12 -11Z', c) +
    shape('M-12 12Q-9 4 -4 1L-1 4Q-5 9 -12 12Z', c),
  // Coração com raios.
  valentinos: (c) =>
    shape('M0 11Q-11 3 -8 -3Q-5 -8 0 -3Q5 -8 8 -3Q11 3 0 11Z', c) +
    line('M0 -13V-9M-9 -11L-7 -8M9 -11L7 -8', c, 2.4),
  // Estrada até o horizonte.
  nomades: (c) =>
    shape('M-12 11L-2 -2H2L12 11Z', c) +
    shape('M-1 1H1L1.6 5H-1.6ZM-2 7H2L2.6 11H-2.6Z', '#0b0d12') +
    line('M-7 -5A7 7 0 0 1 7 -5M-13 -5H13', c, 2.4),
};

/** Emblema pronto para a lataria: um disco escuro, para aparecer em qualquer pintura. */
export function emblemMark(
  emblem: CpVehicleEmblem,
  [x, y, radius]: readonly [number, number, number],
): string {
  const { accent } = cpVehicleEmblemColors[emblem];
  const scale = Math.round((radius / 20) * 100) / 100;
  return `<g transform="translate(${x} ${y}) scale(${scale})">${disc(0, 0, 20, '#0b0d12')}${ring(0, 0, 18.6, accent, 2.4)}${SYMBOLS[emblem](accent)}</g>`;
}
