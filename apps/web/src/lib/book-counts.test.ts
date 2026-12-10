import { describe, expect, it } from 'vitest';
import { describeBookCountDifference } from './book-counts';

describe('describeBookCountDifference', () => {
  it('explica o caso real: exemplar do mestre de uma importação anterior (350/363 e 428/429)', () => {
    expect(describeBookCountDifference({ spell: 350 }, { spell: 363 })).toBe('13 magias a menos');
    expect(describeBookCountDifference({ monster: 428 }, { monster: 429 })).toBe(
      '1 monstro a menos',
    );
  });

  it('nada quando os exemplares batem; junta tipos e aponta o que sobra', () => {
    expect(describeBookCountDifference({ spell: 363 }, { spell: 363 })).toBeNull();
    expect(
      describeBookCountDifference({ spell: 350, monster: 428 }, { spell: 363, monster: 429 }),
    ).toBe('13 magias e 1 monstro a menos');
    expect(describeBookCountDifference({ spell: 5 }, { spell: 3 })).toBe('2 magias a mais');
  });
});
