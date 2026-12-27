import { describe, expect, it } from 'vitest';
import { isTurnLive, turnClock, turnOwnerLabel, turnStart } from './turn-live';

describe('turno mostrado ao jogador', () => {
  it('só está em andamento com a sessão do combate em andamento', () => {
    expect(isTurnLive('in_progress', false)).toBe(true);
    expect(isTurnLive('planned', true)).toBe(false);
    expect(isTurnLive('completed', true)).toBe(false);
  });

  it('sessão que o jogador não pode ver: segue o estado geral da campanha', () => {
    expect(isTurnLive(null, true)).toBe(true);
    expect(isTurnLive(null, false)).toBe(false);
  });

  it('a vez de alguém oculto não diz o nome', () => {
    expect(turnOwnerLabel(null)).toBe('Vez de um personagem do mestre');
    expect(turnOwnerLabel('Tomás')).toBe('Vez de Tomás');
  });
});

describe('relógio do turno', () => {
  it('conta desde a mudança do turno, não desde que a página abriu', () => {
    const now = Date.parse('2026-12-26T12:03:20Z');
    expect(turnClock(now - turnStart('2026-12-26T12:00:00Z', now))).toBe('3:20');
  });

  it('com o relógio do aparelho atrasado, parte de zero em vez de ficar parado', () => {
    const now = Date.parse('2026-12-26T12:00:00Z');
    expect(turnStart('2026-12-26T12:05:00Z', now)).toBe(now);
    expect(turnStart('inválido', now)).toBe(now);
  });

  it('passa de uma hora', () => {
    expect(turnClock(3_725_000)).toBe('1:02:05');
  });
});
