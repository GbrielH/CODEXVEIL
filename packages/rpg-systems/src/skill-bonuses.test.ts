import { describe, expect, it } from 'vitest';
import { createDefaultSdsSheet } from './som-das-seis/sheet';
import {
  characterAttributeBonuses,
  characterSkillBonuses,
  systemDiceDefaults,
} from './skill-bonuses';

describe('systemDiceDefaults', () => {
  it('cada sistema nasce no dado dele', () => {
    expect(systemDiceDefaults('dnd5e')).toEqual({ expression: '1d20', skillDie: 20 });
    expect(systemDiceDefaults('tormenta20').skillDie).toBe(20);
    expect(systemDiceDefaults('triangle-agency').expression).toBe('6d4');
    expect(systemDiceDefaults('som-das-seis')).toEqual({ expression: '1d6', skillDie: 6 });
    expect(systemDiceDefaults('ordem2').expression).toBe('1d6');
    expect(systemDiceDefaults('assimilacao').expression).toBe('1d6');
    expect(systemDiceDefaults('desconhecido').expression).toBe('1d20');
  });
});

describe('O Som das Seis no painel de rolagem', () => {
  it('lista os Antecedentes e os Atributos com os pontos da ficha', () => {
    const sheet = createDefaultSdsSheet();
    sheet.backgrounds.combate = 2;
    sheet.attributes.coragem = 1;
    expect(characterSkillBonuses('som-das-seis', sheet)).toContainEqual({
      label: 'Combate',
      bonus: 2,
    });
    expect(characterAttributeBonuses('som-das-seis', sheet)).toContainEqual({
      label: 'Coragem',
      bonus: 1,
    });
  });
});
