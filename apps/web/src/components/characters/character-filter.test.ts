import { describe, expect, it } from 'vitest';
import { initialsOf } from '@/components/ui/avatar';
import { filterCharacters, type CharacterCard } from './character-filter';

const card = (name: string, systemId: string, campaignName: string | null = null): CharacterCard => ({
  id: name,
  name,
  subtitle: 'Nível 1',
  systemId,
  systemName: systemId === 'dnd5e' ? 'D&D 5e' : 'Tormenta20',
  campaignName,
  portraitUrl: null,
  classId: null,
  updatedAt: '2026-01-01T00:00:00Z',
});

describe('lista de personagens', () => {
  const cards = [card('Íris', 'dnd5e', 'Vale Sombrio'), card('Bruno', 'tormenta20')];
  const names = (query: string, systemId = '') =>
    filterCharacters(cards, { query, systemId }).map((entry) => entry.name);

  it('acha sem acento, pela campanha e pelo sistema', () => {
    expect(names('iris')).toEqual(['Íris']);
    expect(names('vale')).toEqual(['Íris']);
    expect(names('tormenta')).toEqual(['Bruno']);
    expect(names('', 'dnd5e')).toEqual(['Íris']);
    expect(names('zzz')).toEqual([]);
  });

  it('iniciais ignoram parênteses e sinais', () => {
    expect(initialsOf('Tomás (cópia)')).toBe('TC');
    expect(initialsOf('Bruno "Faísca" Lima')).toBe('BL');
    expect(initialsOf('(...)')).toBe('?');
  });
});
