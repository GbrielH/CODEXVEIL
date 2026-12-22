import { describe, expect, it } from 'vitest';
import { sessionLabel } from './session-label';
import { chapterLabel, startedChapter, type ChapterSession } from './table-moments';

const session = (values: Partial<ChapterSession>): ChapterSession => ({
  id: 'a',
  number: 1,
  title: 'A Ponte',
  status: 'planned',
  recap: '',
  ...values,
});

describe('sessão extra', () => {
  it('não mostra número', () => {
    expect(sessionLabel({ number: 4 })).toBe('Sessão 4');
    expect(sessionLabel({ number: null })).toBe('Sessão extra');
    expect(chapterLabel({ number: 4 })).toBe('Capítulo 4');
    expect(chapterLabel({ number: null })).toBe('Sessão extra');
  });

  it('abre sem o "Anteriormente", e não vira o anterior das numeradas', () => {
    const before = new Map([
      ['um', 'completed'],
      ['extra', 'planned'],
      ['dois', 'planned'],
    ]);
    const one = session({ id: 'um', number: 1, status: 'completed', recap: 'Caiu a ponte.' });
    const extra = session({ id: 'extra', number: null, status: 'in_progress', recap: 'Flashback' });
    expect(startedChapter(before, [one, extra])).toMatchObject({
      number: null,
      previousRecap: null,
    });
    const two = session({ id: 'dois', number: 2, status: 'in_progress' });
    const played = { ...extra, status: 'completed' };
    expect(startedChapter(before, [one, played, two])?.previousRecap).toBe('Caiu a ponte.');
  });
});
