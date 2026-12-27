import { describe, expect, it } from 'vitest';
import { t20WeaponStats } from './attacks';
import { computeT20Derived } from './derived';
import { createDefaultT20Sheet, parseT20Sheet } from './sheet';
import {
  applyT20SkillEdits,
  groupT20Abilities,
  isT20Prototype,
  readT20Gadget,
  t20BaseItemName,
  t20BookName,
} from './sheet-view';

describe('o que a ficha do Tormenta20 mostra', () => {
  it('troca o código do livro pelo nome', () => {
    expect(t20BookName('t20-jda')).toBe('Tormenta20: Edição Jogo do Ano');
    expect(t20BookName('t20-x', [{ book: { id: 't20-x', name: 'Livro da mesa' } }])).toBe(
      'Livro da mesa',
    );
  });

  it('poder repetido vira uma linha só, com o texto mais completo e todos os registros', () => {
    const groups = groupT20Abilities([
      { name: 'Pioneiro', description: '' },
      { name: 'Vontade de Ferro', description: 'Texto.' },
      { name: 'pioneiro', description: 'Texto do poder.' },
    ]);
    expect(groups.map((group) => [group.main.description, group.entries.length])).toEqual([
      ['Texto do poder.', 2],
      ['Texto.', 1],
    ]);
  });

  it('protótipo ataca com os números da arma que recebeu a melhoria', () => {
    expect(isT20Prototype({ name: 'Adaga superior (Certeira)', notes: 'Protótipo' })).toBe(true);
    expect(isT20Prototype({ name: 'Adaga', notes: '' })).toBe(false);
    expect(t20BaseItemName('Adaga superior (Certeira)')).toBe('Adaga');
    const content = {
      equipment: [
        {
          name: 'Adaga',
          group: 'arma',
          category: '',
          damage: '1d4',
          damageType: 'Perfuração',
          critical: '19',
          range: '',
          grip: 'leve',
        },
      ],
    } as never;
    expect(t20WeaponStats('Adaga superior (Certeira)', '', content)?.damage).toBe('1d4');
    expect(t20WeaponStats('Corda', '', content)).toBeNull();
  });

  it('lê só o que é engenhoca e ignora número inválido', () => {
    expect(readT20Gadget({ circle: 1 })).toBeNull();
    expect(readT20Gadget({ gadget: { spell: 'Sono', cost: 2, uses: -1 } })).toEqual({
      spell: 'Sono',
      cost: 2,
      uses: 0,
      limit: null,
    });
  });

  it('as partes de cada perícia somam o total, com condição e bônus anotado', () => {
    const sheet = createDefaultT20Sheet();
    sheet.attributes.car = 3;
    sheet.skills.trained = ['diplomacia'];
    sheet.skills.bonuses = { diplomacia: 5 };
    for (const skill of Object.values(computeT20Derived(sheet, ['abalado']).skills))
      expect(skill.parts.reduce((sum, part) => sum + part.value, 0)).toBe(skill.total);
    expect(computeT20Derived(sheet).skills.diplomacia.parts).toContainEqual({
      label: 'Bônus anotado na ficha',
      value: 5,
    });
  });
});

describe('editor de atributos e perícias aberto enquanto a ficha muda', () => {
  it('grava só o que foi editado, sem desfazer o que mudou no meio tempo', () => {
    const opened = parseT20Sheet({
      attributes: { for: 1, con: 1 },
      skills: { trained: ['luta', 'cura'], bonuses: { luta: 2 }, crafts: ['Alquimista'] },
    });
    const current = parseT20Sheet({
      ...opened,
      attributes: { ...opened.attributes, for: 2 },
      skills: { ...opened.skills, trained: ['luta', 'cura', 'fortitude'] },
    });
    const next = applyT20SkillEdits(current, opened, {
      attributes: { ...opened.attributes, con: 3 },
      trained: ['luta', 'vontade'],
      bonuses: { luta: 0, vontade: 1 },
      crafts: ['Alquimista'],
    });
    expect(next.attributes).toMatchObject({ for: 2, con: 3 });
    expect([...next.skills.trained].sort()).toEqual(['fortitude', 'luta', 'vontade']);
    expect(next.skills.bonuses).toEqual({ vontade: 1 });
    expect(next.skills.crafts).toEqual(['Alquimista']);
  });
});
