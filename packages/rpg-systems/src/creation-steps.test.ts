import { describe, expect, it } from 'vitest';
import { creationIssueStep, pendingItems, STEP_NAME, STEP_QUESTIONS } from './creation-steps';
import {
  createDefaultOrdem2Sheet,
  ORDEM2_EXAMPLE,
  ordem2CreationIssues,
  ordem2SheetSchema,
} from './ordem2';
import { sheetTabs, SHEET_TABS } from './sheet-tabs';
import {
  attackBonus,
  attackBonusBreakdown,
  createDefaultSdsSheet,
  creationIssues as sdsIssues,
} from './som-das-seis';
import {
  createDefaultTriangleAgencySheet,
  creationIssues as triangleIssues,
} from './triangle-agency';

describe('pendência que leva à etapa', () => {
  it('toda pendência do Ordem 2 tem etapa própria', () => {
    const steps = ordem2CreationIssues(createDefaultOrdem2Sheet()).map((issue) =>
      creationIssueStep('ordem2', issue),
    );
    expect(steps).toEqual(['identidade', 'identidade', 'vitais']);
  });

  it('toda pendência do Som das Seis tem etapa própria', () => {
    const base = createDefaultSdsSheet();
    const broken = {
      ...base,
      attributes: { ...base.attributes, fisico: 6 },
      backgrounds: { ...base.backgrounds, combate: 3 },
      abilities: [
        { key: 'another-one-bites-the-dust', maneuver: '', notes: '' },
        { key: 'lets-dance', maneuver: '', notes: '' },
        { key: 'lets-dance', maneuver: '', notes: '' },
      ],
      moneyCents: -1,
      mount: { ...base.mount, has: true, vigor: 2 },
    };
    const issues = sdsIssues(broken);
    const byStep = Object.fromEntries(
      issues.map((issue) => [issue, creationIssueStep('som-das-seis', issue)]),
    );
    expect(Object.values(byStep)).not.toContain(STEP_NAME);
    expect(new Set(Object.values(byStep))).toEqual(
      new Set([
        'atributos',
        'pv',
        'antecedentes',
        'habilidades',
        'tormento',
        'equipamento',
        'montaria',
      ]),
    );
  });

  it('toda pendência do Triangle tem etapa própria', () => {
    const steps = triangleIssues({
      ...createDefaultTriangleAgencySheet(),
      anomalousAbilities: [],
      relationships: [],
    }).map((issue) => creationIssueStep('triangle-agency', issue));
    expect(steps).toEqual([
      'anomalia',
      'realidade',
      'competencia',
      'habilidades',
      'relacionamentos',
      'garantias',
    ]);
  });

  it('inclui o nome e as perguntas do mestre', () => {
    expect(
      pendingItems('ordem2', { issues: [], nameMissing: 'Dê um nome.', answersMissing: true }),
    ).toEqual([
      { text: 'Dê um nome.', step: STEP_NAME },
      { text: 'Responda a todas as perguntas do mestre.', step: STEP_QUESTIONS },
    ]);
    expect(pendingItems('ordem2', { issues: [], nameMissing: false })).toEqual([]);
  });
});

describe('abas das fichas', () => {
  it('Jogo vem na frente e nenhuma aba se repete', () => {
    for (const system of Object.keys(SHEET_TABS) as (keyof typeof SHEET_TABS)[]) {
      const values = sheetTabs(system).map((tab) => tab.value);
      expect(new Set(values).size).toBe(values.length);
      expect(values[0]).toBe(system === 'triangle-agency' ? 'agencia' : 'jogo');
    }
  });
});

describe('exemplo de ficha do Ordem 2', () => {
  it('é uma ficha válida e completa', () => {
    const sheet = ordem2SheetSchema.parse(ORDEM2_EXAMPLE.sheet);
    expect(ordem2CreationIssues(sheet)).toEqual([]);
    expect(sheet.abilities.length).toBeGreaterThan(0);
    expect(sheet.equipment.length).toBeGreaterThan(0);
    expect(sheet.relations.length).toBeGreaterThan(0);
  });
});

describe('conta do ataque no Som das Seis', () => {
  it('a soma das partes é sempre o bônus usado na rolagem', () => {
    const base = createDefaultSdsSheet();
    const weapon = {
      id: 'a',
      key: 'revolver',
      name: 'Revólver',
      damage: '1d6',
      ammo: 6,
      loaded: 6,
      mods: ['acerto' as const],
      broken: false,
      notes: '',
    };
    const sheet = {
      ...base,
      backgrounds: { ...base.backgrounds, combate: 2 },
      abilities: [{ key: 'light-my-fire', maneuver: '', notes: '' }],
      drunk: true,
      defenseItem: 1,
    };
    for (const [entry, options] of [
      [weapon, {}],
      [weapon, { close: true }],
      [null, {}],
    ] as const) {
      const parts = attackBonusBreakdown(sheet, entry, options);
      expect(parts.reduce((sum, part) => sum + part.value, 0)).toBe(
        attackBonus(sheet, entry, options),
      );
      expect(parts[0]).toEqual({ label: 'Combate', value: 2 });
    }
  });
});
