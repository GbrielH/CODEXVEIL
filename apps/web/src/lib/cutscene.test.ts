import { describe, expect, it } from 'vitest';
import { driftSeek, tablePosition } from './cutscene';

describe('sincronia da cutscene', () => {
  it('anda com o relógio quando toca e para quando pausa', () => {
    expect(tablePosition({ state: 'tocando', position: 10, at: 1000 }, 3500)).toBe(12.5);
    expect(tablePosition({ state: 'pausada', position: 10, at: 1000 }, 3500)).toBe(10);
  });
  it('espera a folga do começo e só pula quando se afasta', () => {
    expect(driftSeek(0, -1.5)).toBeNull();
    expect(driftSeek(4, 4.4)).toBeNull();
    expect(driftSeek(4, 9)).toBe(9);
    // Pausado, todo mundo para no mesmo quadro.
    expect(driftSeek(4, 4.4, true)).toBe(4.4);
    expect(driftSeek(3, -1)).toBe(0);
  });
});
