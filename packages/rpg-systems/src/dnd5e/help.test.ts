import { describe, expect, it } from 'vitest';
import { dnd5eNumbersHelp } from './help';

const base = {
  armorClass: 15,
  armorClassBreakdown: ['Armadura 13', 'Destreza +2'],
  proficiencyBonus: 2,
};

describe('ajuda dos números da ficha', () => {
  it('conjurador: mostra a CD e de onde ela sai', () => {
    const [ac, dc, proficiency] = dnd5eNumbersHelp({
      ...base,
      spellcasting: { ability: 'wis', saveDc: 13 },
    });
    expect(ac).toMatchObject({ value: '15' });
    expect(ac!.text).toContain('Armadura 13 · Destreza +2');
    expect(dc).toMatchObject({ label: 'CD de magia', value: '13' });
    expect(dc!.text).toContain('8 + proficiência + Sabedoria');
    expect(proficiency).toMatchObject({ value: '+2' });
  });

  it('quem não conjura: explica a CD sem inventar número', () => {
    const dc = dnd5eNumbersHelp({ ...base, spellcasting: null })[1]!;
    expect(dc.value).toBe('—');
    expect(dc.text).toContain('não conjura');
  });
});
