import { DICE_AURAS } from '@codexveil/validation';
import { describe, expect, it } from 'vitest';
import { findAuras } from './aura-search';

describe('busca de auras', () => {
  it('ignora acento e maiúscula', () => {
    expect(findAuras(DICE_AURAS, 'FENIX')).toEqual(['phoenix']);
    expect(findAuras(DICE_AURAS, 'fogo')).toEqual(['fire']);
  });

  it('sem texto mostra todas; sem resultado, nenhuma', () => {
    expect(findAuras(DICE_AURAS, '  ')).toHaveLength(DICE_AURAS.length);
    expect(findAuras(DICE_AURAS, 'xyzxyz')).toEqual([]);
  });
});
