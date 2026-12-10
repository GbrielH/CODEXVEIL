import { describe, expect, it } from 'vitest';
import { chaosStampText, fearStruck, screenFxDuration } from '@/components/effects/screen-fx';
import { isHpCritical, startedChapter, type ChapterSession } from './table-moments';

describe('isHpCritical', () => {
  it('vale acima de 0 e até 25% do máximo', () => {
    expect(isHpCritical(5, 20)).toBe(true);
    expect(isHpCritical(6, 20)).toBe(false);
    expect(isHpCritical(0, 20)).toBe(false);
    expect(isHpCritical(3, null)).toBe(false);
  });
});

describe('startedChapter', () => {
  const sessions = (status: string): ChapterSession[] => [
    { id: 'a', number: 1, title: 'O Começo', status: 'completed', recap: 'Fugiram da vila.' },
    { id: 'b', number: 2, title: 'Sem resumo', status: 'completed', recap: '  ' },
    { id: 'c', number: 3, title: 'A Torre', status, recap: '' },
  ];

  it('não abre na primeira leitura', () => {
    expect(startedChapter(null, sessions('in_progress'))).toBeNull();
  });

  it('abre quando a sessão passa a em andamento, com o último resumo anterior', () => {
    const before = new Map([
      ['a', 'completed'],
      ['b', 'completed'],
      ['c', 'planned'],
    ]);
    expect(startedChapter(before, sessions('in_progress'))).toEqual({
      number: 3,
      title: 'A Torre',
      previousRecap: 'Fugiram da vila.',
    });
  });

  it('não repete enquanto a sessão continua em andamento', () => {
    const before = new Map([['c', 'in_progress']]);
    expect(startedChapter(before, sessions('in_progress'))).toBeNull();
  });
});

describe('efeitos de tela', () => {
  it('o pavor só assusta quando anula algum dado', () => {
    expect(fearStruck({ fear: 4, values: [2, 5, 6], kept: [5, 6] })).toBe(true);
    expect(fearStruck({ fear: 1, values: [2, 5, 6], kept: [2, 5, 6] })).toBe(false);
    expect(fearStruck({ fear: null, values: [2, 5], kept: [2, 5] })).toBe(false);
  });

  it('o selo de Caos só aparece com Caos gerado', () => {
    expect(chaosStampText(2)).toBe('CAOS +2');
    expect(chaosStampText(0)).toBeNull();
  });

  it('efeitos leves são mais curtos e desligados não aparecem', () => {
    expect(screenFxDuration('rest', 'full')).toBe(3600);
    expect(screenFxDuration('rest', 'light')).toBeLessThan(3600);
    expect(screenFxDuration('fear', 'off')).toBe(0);
  });
});
