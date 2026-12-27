import { describe, expect, it } from 'vitest';
import { libraryTerms } from './library-terms';

describe('palavras da Biblioteca por sistema', () => {
  it('o exemplo de valor usa a moeda da campanha, e a de D&D só aparece em D&D', () => {
    expect(libraryTerms('dnd5e').value.example).toContain('PO');
    expect(libraryTerms('tormenta20').value.example).toContain('T$');
    expect(libraryTerms('cyberpunk-red').value.example).toContain('eb');
    for (const systemId of [
      'tormenta20',
      'cyberpunk-red',
      'ordem2',
      'som-das-seis',
      'assimilacao',
      'triangle-agency',
    ]) {
      const { value } = libraryTerms(systemId);
      expect(`${value.example} ${value.hint}`).not.toMatch(/\bPO\b/);
    }
  });
});
