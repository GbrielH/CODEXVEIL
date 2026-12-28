import { describe, expect, it } from 'vitest';
import { buildT20Content } from './content';
import {
  createT20Draft,
  t20DraftPowerOptions,
  t20DraftPrerequisiteContext,
  t20PrerequisiteProblems,
} from './creation';
import { applyT20LevelUp, planT20LevelUp } from './level-up';
import {
  T20_PREREQUISITE_FIXES,
  t20MissingPrerequisites,
  t20PowerDescription,
  t20PowerPrerequisite,
  t20Prerequisites,
  type T20PrerequisiteContext,
} from './prerequisites';
import { createDefaultT20Sheet, parseT20Sheet } from './sheet';

function feat(key: string, name: string, prerequisite = '', text = 'Descrição curta.') {
  return {
    kind: 'feat',
    key: `inventor-${key}`,
    name,
    data: { group: 'classe', owners: ['Inventor'], prerequisite, text },
  };
}

const content = buildT20Content([
  {
    book: { id: 'basico', name: 'Tormenta20' },
    entries: [
      {
        kind: 'class',
        key: 'inventor',
        name: 'Inventor',
        data: {
          pvInitial: 12,
          pvPerLevel: 3,
          pmPerLevel: 4,
          abilities: [],
          table: {
            '2': 'Poder de inventor',
            '3': 'Poder de inventor',
            '4': 'Poder de inventor',
            '5': 'Poder de inventor',
            '10': 'Poder de inventor',
          },
        },
      },
      {
        kind: 'class',
        key: 'arcanista',
        name: 'Arcanista',
        data: {
          pvInitial: 8,
          pvPerLevel: 2,
          pmPerLevel: 6,
          abilities: [{ name: 'Magias', level: 1, text: 'Aprende magias.' }],
          spellcasting: {
            type: 'arcana',
            attribute: 'int',
            circles: { '1': 1, '2': 5, '3': 9 },
          },
          table: { '5': 'Magias, poder de arcanista' },
        },
      },
      feat('engenhoqueiro', 'Engenhoqueiro', 'Int 3, treinado em Ofício (engenhoqueiro)'),
      feat('automato', 'Autômato', 'Engenhoqueiro'),
      feat('automato-prototipado', 'Autômato Prototipado', 'Autômato'),
      feat('manutencao-eficiente', 'Manutenção Eficiente', 'Engenhoqueiro, 5º nível de inventor'),
      feat('alquimista-iniciado', 'Alquimista Iniciado', 'Int 1, Sab 1'),
      feat('farmaceutico', 'Farmacêutico', 'Sab 1, treinado em Ofício (alquimista)'),
      feat(
        'mestre-alquimista',
        'Mestre Alquimista',
        '',
        'Fabrica poções. Pré- -requisitos: Int 3, Sab 3, Alquimista Iniciado, 10º nível de inventor.',
      ),
      feat(
        'ajuste-de-mira',
        'Ajuste de Mira',
        'Balística. Outro texto. Pré-requisito: Alquimista Iniciado',
      ),
      feat('balistica', 'Balística', 'treinado em Pontaria e Ofício (armeiro)'),
      feat('chutes-e-palavroes', 'Chutes e Palavrões', 'Engenhoqueiro. Outro texto.'),
      feat('aumento-de-atributo', 'Aumento de Atributo'),
      {
        kind: 'feat',
        key: 'estilo-de-disparo',
        name: 'Estilo de Disparo',
        data: { group: 'combate', text: 'Estilo de combate.' },
      },
      {
        kind: 'feat',
        key: 'estilo-de-arremesso',
        name: 'Estilo de Arremesso',
        data: { group: 'combate', text: 'Outro estilo.' },
      },
      {
        kind: 'feat',
        key: 'antenas',
        name: 'Antenas',
        data: { group: 'tormenta', text: 'Percebe movimentos.' },
      },
      {
        kind: 'feat',
        key: 'carapaca',
        name: 'Carapaça',
        data: { group: 'tormenta', text: 'Proteção.' },
      },
    ],
  },
]);

function context(changes: Partial<T20PrerequisiteContext> = {}): T20PrerequisiteContext {
  return {
    content,
    attributes: { for: 1, des: 1, con: 1, int: 2, sab: 1, car: 0 },
    skills: ['oficio'],
    crafts: [],
    level: 12,
    classes: [
      { name: 'Inventor', level: 4 },
      { name: 'Arcanista', level: 8 },
    ],
    powers: ['Engenhoqueiro'],
    proficiencies: { weapons: ['simples'], armors: ['leves'] },
    spells: [],
    deity: '',
    ...changes,
  };
}

function inventor(level: number) {
  const base = createDefaultT20Sheet();
  return parseT20Sheet({
    ...base,
    identity: {
      ...base.identity,
      classes: [
        { key: 'basico:arcanista', name: 'Arcanista', level: 8 },
        { key: 'basico:inventor', name: 'Inventor', level },
      ],
    },
    attributes: { ...base.attributes, int: 2, sab: 1 },
    skills: { ...base.skills, trained: ['oficio'], crafts: [] },
    powers: [
      {
        key: 'basico:inventor-engenhoqueiro',
        name: 'Engenhoqueiro',
        source: 'Inventor',
        level: 2,
      },
      {
        key: 'basico:inventor-aumento-de-atributo',
        name: 'Aumento de Atributo (Int)',
        source: 'Inventor',
        level: 3,
        attribute: 'int',
      },
    ],
  });
}

describe('Tormenta20 — correções dos requisitos importados', () => {
  it('recupera a palavra partida em outro livro e limpa a descrição', () => {
    const power = {
      id: 'suplemento:mistura',
      prerequisite: '',
      text: 'Mistura ingredientes. Pré- -requisitos: Int 3, Farmacêutico.',
    };
    expect(t20PowerPrerequisite(power)).toBe('Int 3, Farmacêutico');
    expect(t20PowerDescription(power)).toBe('Mistura ingredientes.');
    expect(t20PowerPrerequisite({ text: 'Ação. Pré-\n-requisito: For 2.' })).toBe('For 2');
  });

  it('a correção por chave tem prioridade, inclusive quando é vazia', () => {
    expect(
      t20PowerPrerequisite({
        id: 'basico:inventor-ajuste-de-mira',
        prerequisite: 'Balística. Outra coluna. Pré-requisito: Alquimista Iniciado',
      }),
    ).toBe('Balística');
    expect(
      t20PowerPrerequisite({
        key: 'druida-forma-selvagem',
        prerequisite: 'Forma Selvagem, 6º nível de druida',
      }),
    ).toBe('');
    expect(
      t20PowerPrerequisite({
        id: 'basico:clerigo-aumento-de-atributo',
        prerequisite: '5º nível de clérigo, devoto de um deus maior',
      }),
    ).toBe('');
    expect(T20_PREREQUISITE_FIXES['inventor-automato']).toBeUndefined();
  });

  it('preserva um requisito explícito válido de outro livro', () => {
    expect(
      t20PowerPrerequisite({
        id: 'outro:formula',
        prerequisite: 'Farmacêutico',
        text: 'Fórmula. Pré-requisito: outro texto.',
      }),
    ).toBe('Farmacêutico');
  });
});

describe('Tormenta20 — interpretação de pré-requisitos', () => {
  it('separa perícias e mantém o nome Estilo de Arma e Escudo inteiro', () => {
    expect(t20Prerequisites('treinado em Luta e Ofício (armeiro)')).toMatchObject([
      { type: 'pericia', skill: 'luta' },
      { type: 'pericia', skill: 'oficio', specialty: 'armeiro' },
    ]);
    expect(t20Prerequisites('Estilo de Arma e Escudo')).toMatchObject([
      { type: 'poder', name: 'Estilo de Arma e Escudo' },
    ]);
  });

  it('usa o nível da classe e distingue os dois sinais de ordinal', () => {
    expect(
      t20MissingPrerequisites(
        '5° nível de inventor, 8º nível de arcanista, 12º nível de personagem',
        context(),
      ),
    ).toEqual({ missing: ['exige Inventor 5'], confirm: [] });
    expect(t20PrerequisiteProblems('13° nível', context())).toEqual([
      'exige 13º nível de personagem',
    ]);
    expect(t20MissingPrerequisites('4º nível de inventor', context()).missing).toEqual([]);
    expect(t20MissingPrerequisites('6° nível de paladino', context()).missing).toEqual([
      'exige Paladino 6',
    ]);
  });

  it('não usa o nível total quando uma chamada antiga não informa classes', () => {
    const result = t20MissingPrerequisites('10º nível de inventor', {
      attributes: context().attributes,
      skills: [],
      level: 15,
      powers: [],
      content,
    });
    expect(result.missing).toEqual([]);
    expect(result.confirm).toEqual(['confirme com o mestre: 10º nível de inventor']);
  });

  it('aceita qualquer uma das alternativas de poder', () => {
    const text = 'Estilo de Disparo ou Estilo de Arremesso';
    expect(t20Prerequisites(text)[0]?.type).toBe('um_de');
    expect(t20MissingPrerequisites(text, context({ powers: ['Estilo de Arremesso'] }))).toEqual({
      missing: [],
      confirm: [],
    });
    expect(t20MissingPrerequisites(text, context()).missing).toEqual([
      'exige o poder Estilo de Disparo ou o poder Estilo de Arremesso',
    ]);
  });

  it('compartilha o treinamento em alternativas de perícia', () => {
    const text = 'treinado em Misticismo ou Religião, 8º nível de personagem';
    expect(t20MissingPrerequisites(text, context({ skills: ['religiao'] })).missing).toEqual([]);
    expect(t20MissingPrerequisites(text, context()).missing).toHaveLength(1);
    expect(
      t20MissingPrerequisites(
        'treinado em Adestramento (parceiro animal) ou Diplomacia (parceiro humanoide)',
        context({ skills: ['diplomacia'] }),
      ),
    ).toEqual({ missing: [], confirm: [] });
  });

  it('não bloqueia Ofício treinado sem especialidade registrada', () => {
    const text = 'treinado em Ofício (alquimista)';
    expect(t20MissingPrerequisites(text, context())).toEqual({
      missing: [],
      confirm: ['confirme com o mestre: treinado em Ofício (alquimista)'],
    });
    expect(t20MissingPrerequisites(text, context({ crafts: ['armeiro'] })).missing).toEqual([
      'exige treinado em Ofício (alquimista)',
    ]);
    expect(t20MissingPrerequisites(text, context({ crafts: ['Alquimista'] }))).toEqual({
      missing: [],
      confirm: [],
    });
    expect(t20MissingPrerequisites(text, context({ skills: [] })).missing).toEqual([
      'exige treinado em Ofício (alquimista)',
    ]);
  });

  it('reconhece poderes salvos com o complemento da escolha', () => {
    const owned = context({ powers: ['Autômato (Ajudante)', 'Aumento de Atributo (Int)'] });
    expect(t20MissingPrerequisites('Autômato, Aumento de Atributo', owned)).toEqual({
      missing: [],
      confirm: [],
    });
    expect(t20MissingPrerequisites('Farmacêutico', owned).missing).toEqual([
      'exige o poder Farmacêutico',
    ]);
  });

  it('confere armas, armaduras e escudos sem presumir uma arma específica', () => {
    const text =
      'proficiência com armas marciais, proficiência com armaduras pesadas, proficiência com escudos';
    expect(t20MissingPrerequisites(text, context()).missing).toHaveLength(3);
    expect(
      t20MissingPrerequisites(
        text,
        context({
          proficiencies: { weapons: ['marciais'], armors: ['pesadas', 'escudos'] },
        }),
      ),
    ).toEqual({ missing: [], confirm: [] });
    expect(t20MissingPrerequisites('proficiência com a arma', context()).confirm).toEqual([
      'confirme com o mestre: proficiência com a arma',
    ]);
  });

  it('conta poderes distintos da Tormenta e ignora os demais', () => {
    const owned = context({ powers: ['Antenas', 'Antenas', 'Engenhoqueiro'] });
    expect(t20MissingPrerequisites('outro poder da Tormenta', owned).missing).toEqual([]);
    expect(t20MissingPrerequisites('dois outros poderes da Tormenta', owned).missing).toHaveLength(
      1,
    );
    expect(
      t20MissingPrerequisites(
        'dois outros poderes da Tormenta',
        context({ powers: ['Antenas', 'Carapaça'] }),
      ).missing,
    ).toEqual([]);
  });

  it('confere a habilidade Magias e o círculo pela progressão da classe', () => {
    expect(
      t20MissingPrerequisites(
        'habilidade de classe Magias, lançar magias de 2º círculo',
        context(),
      ),
    ).toEqual({ missing: [], confirm: [] });
    const early = context({ classes: [{ name: 'Arcanista', level: 4 }] });
    expect(t20MissingPrerequisites('lançar magias de 2° círculo', early).missing).toEqual([
      'exige lançar magias de 2° círculo',
    ]);
    const inventorOnly = context({
      classes: [{ name: 'Inventor', level: 12 }],
      spells: [{ name: 'Luz', circle: 1 }],
    });
    expect(t20MissingPrerequisites('habilidade de classe Magias', inventorOnly).missing).toEqual([
      'exige habilidade de classe Magias',
    ]);
  });

  it('confere devoção e exceções', () => {
    const text = 'devoto de uma divindade (exceto Lena e Marah)';
    expect(t20MissingPrerequisites(text, context({ deity: 'Lena' })).missing).toHaveLength(1);
    expect(t20MissingPrerequisites(text, context({ deity: 'Wynna' })).missing).toEqual([]);
    expect(t20MissingPrerequisites('devoto de Wynna', context({ deity: 'Wynna' })).missing).toEqual(
      [],
    );
    expect(t20MissingPrerequisites('devoto de Wynna', context()).missing).toHaveLength(1);
  });

  it('preserva condições narrativas e não bloqueia dados que a ficha não guarda', () => {
    const text = 'ter conquistado terras ou realizado um serviço para um nobre';
    expect(t20Prerequisites(text)).toEqual([{ type: 'outro', text }]);
    expect(t20MissingPrerequisites(text, context())).toEqual({
      missing: [],
      confirm: [`confirme com o mestre: ${text}`],
    });
    expect(t20MissingPrerequisites('Bruxo', context()).confirm).toHaveLength(1);
    expect(t20MissingPrerequisites('Bruxo', context({ arcanistPath: 'mago' })).missing).toEqual([
      'exige Bruxo',
    ]);
  });
});

describe('Tormenta20 — poderes na subida de nível', () => {
  it('Inventor 4 com Engenhoqueiro vê somente os requisitos que faltam', () => {
    const plan = planT20LevelUp(content, inventor(3), 1);
    const option = (name: string) => plan.powerOptions.find((power) => power.name === name)!;
    expect(plan.newClassLevel).toBe(4);
    expect(plan.newTotalLevel).toBe(12);
    expect(option('Autômato').problems).toEqual([]);
    expect(option('Chutes e Palavrões').problems).toEqual([]);
    expect(option('Manutenção Eficiente').problems).toEqual(['exige Inventor 5']);
    expect(option('Mestre Alquimista').problems).toEqual([
      'exige Int 3',
      'exige Sab 3',
      'exige o poder Alquimista Iniciado',
      'exige Inventor 10',
    ]);
    expect(option('Ajuste de Mira').problems).toEqual(['exige o poder Balística']);
    expect(option('Farmacêutico').problems).toEqual([]);
    expect(option('Farmacêutico').confirm).toEqual([
      'confirme com o mestre: treinado em Ofício (alquimista)',
    ]);
  });

  it('libera Manutenção Eficiente ao chegar ao quinto nível de Inventor', () => {
    const plan = planT20LevelUp(content, inventor(4), 1);
    expect(
      plan.powerOptions.find((power) => power.name === 'Manutenção Eficiente')?.problems,
    ).toEqual([]);
  });

  it('não oferece poder já adquirido e mantém Aumento de Atributo', () => {
    const sheet = inventor(3);
    sheet.powers.push({
      key: 'basico:inventor-automato',
      name: 'Autômato (Ajudante)',
      level: 3,
      source: 'Inventor',
    });
    const plan = planT20LevelUp(content, sheet, 1);
    const names = plan.powerOptions.map((power) => power.name);
    expect(names).not.toContain('Engenhoqueiro');
    expect(names).not.toContain('Autômato');
    expect(names.filter((name) => name === 'Aumento de Atributo')).toHaveLength(1);
    expect(
      plan.powerOptions.find((power) => power.name === 'Autômato Prototipado')?.problems,
    ).toEqual([]);
  });

  it('aplica um poder válido e grava o requisito corrigido', () => {
    const sheet = inventor(3);
    const plan = planT20LevelUp(content, sheet, 1);
    const power = plan.powerOptions.find((option) => option.name === 'Chutes e Palavrões')!;
    const result = applyT20LevelUp(sheet, plan, { powerId: power.id, spellIds: [] });
    expect(result.issues).toEqual([]);
    expect(result.sheet.identity.classes[1]?.level).toBe(4);
    expect(result.sheet.powers.some((entry) => entry.name === power.name)).toBe(true);
    expect(result.abilities.find((ability) => ability.name === power.name)?.data).toMatchObject({
      prerequisite: 'Engenhoqueiro',
    });
  });

  it('aceita um aviso de especialidade e rejeita uma especialidade incompatível', () => {
    const sheet = inventor(3);
    const plan = planT20LevelUp(content, sheet, 1);
    const powerId = plan.powerOptions.find((power) => power.name === 'Farmacêutico')!.id;
    expect(applyT20LevelUp(sheet, plan, { powerId, spellIds: [] }).issues).toEqual([]);
    sheet.skills.crafts = ['armeiro'];
    const otherPlan = planT20LevelUp(content, sheet, 1);
    expect(applyT20LevelUp(sheet, otherPlan, { powerId, spellIds: [] }).issues).toContain(
      'Farmacêutico: exige treinado em Ofício (alquimista).',
    );
  });

  it('rejeita a escolha bloqueada sem repetir o requisito já atendido', () => {
    const sheet = inventor(3);
    const plan = planT20LevelUp(content, sheet, 1);
    const powerId = plan.powerOptions.find((power) => power.name === 'Manutenção Eficiente')!.id;
    expect(applyT20LevelUp(sheet, plan, { powerId, spellIds: [] }).issues).toEqual([
      'Manutenção Eficiente: exige Inventor 5.',
    ]);
  });
});

describe('Tormenta20 — poderes na criação', () => {
  it('não usa um poder escolhido no futuro para liberar o anterior', () => {
    const draft = createT20Draft(5);
    draft.classId = 'basico:inventor';
    draft.levelPowers = {
      '2': 'basico:inventor-automato',
      '4': 'basico:inventor-engenhoqueiro',
    };
    const early = t20DraftPowerOptions(content, draft, 2);
    expect(early.find((power) => power.name === 'Autômato')?.problems).toEqual([
      'exige o poder Engenhoqueiro',
    ]);
    const later = t20DraftPowerOptions(content, draft, 5);
    expect(later.find((power) => power.name === 'Manutenção Eficiente')?.problems).toEqual([]);
  });

  it('usa os aumentos de atributo disponíveis no nível da escolha', () => {
    const draft = createT20Draft(5);
    draft.classId = 'basico:inventor';
    draft.levelPowers = { '4': 'basico:inventor-aumento-de-atributo' };
    draft.levelPowerAttributes = { '4': 'int' };
    const early = t20DraftPrerequisiteContext(content, draft, 2);
    const later = t20DraftPrerequisiteContext(content, draft, 5);
    expect(later.attributes.int).toBe(early.attributes.int + 1);
    expect(early.classes).toEqual([{ name: 'Inventor', level: 2 }]);
    expect(later.classes).toEqual([{ name: 'Inventor', level: 5 }]);
  });
});

describe('proficiência que vem de poder', () => {
  const context = (powers: string[]): T20PrerequisiteContext => ({
    attributes: { for: 0, des: 1, con: 1, int: 5, sab: 0, car: 0 },
    skills: [],
    level: 5,
    classes: [{ name: 'Inventor', level: 5 }],
    powers,
    proficiencies: createDefaultT20Sheet().proficiencies,
  });

  it('Couraceiro libera o poder que pede armaduras pesadas', () => {
    const rule = 'Proficiência com armaduras pesadas';
    expect(t20PrerequisiteProblems(rule, context([]))).not.toEqual([]);
    expect(t20PrerequisiteProblems(rule, context(['Couraceiro']))).toEqual([]);
  });
});
