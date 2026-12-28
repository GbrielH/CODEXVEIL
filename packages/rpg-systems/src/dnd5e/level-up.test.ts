import { describe, expect, it } from 'vitest';
import {
  applyAbilityImprovement,
  applyDnd5eLevelUp,
  dnd5eInvocationOptions,
  dnd5eMulticlassOptions,
  findClassByName,
  hitPointsGained,
  planDnd5eLevelUp,
} from './level-up';
import { spellSlotResourceKey } from './resources';
import { parseDnd5eSheet } from './sheet';

function sheetFor(
  name: string,
  level: number,
  subclass = '',
  abilities: Partial<Record<'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha', number>> = {},
) {
  return parseDnd5eSheet({
    identity: {
      classes: [{ name, subclass, level, hitDie: findClassByName(name)?.hitDie ?? 'd8' }],
    },
    abilities: { str: 10, dex: 10, con: 14, int: 10, wis: 10, cha: 10, ...abilities },
  });
}

describe('subida de nível', () => {
  it('acha a classe pelo nome, sem diferenciar acentos', () => {
    expect(findClassByName('barbaro')?.id).toBe('barbarian');
    expect(findClassByName('Mago')?.id).toBe('wizard');
    expect(findClassByName('Artífice')).toBeUndefined();
  });

  it('vida média usa o dado da classe e a Constituição', () => {
    const plan = planDnd5eLevelUp(sheetFor('Bárbaro', 1), 0);
    expect(plan.hitDieSides).toBe(12);
    expect(plan.averageHp).toBe(7 + 2);
    expect(hitPointsGained(1, -3)).toBe(1);
  });

  it('no 3º nível entra a subclasse e o 4º traz Aumento no Valor de Atributo', () => {
    const third = planDnd5eLevelUp(sheetFor('Guerreiro', 2), 0);
    expect(third.subclass?.name).toBe('Campeão');
    expect(third.features.map((feature) => feature.name)).toContain('Crítico Aprimorado');

    const fourth = planDnd5eLevelUp(sheetFor('Guerreiro', 3, 'Campeão'), 0);
    expect(fourth.subclass).toBeNull();
    expect(fourth.abilityScoreImprovement).toBe(true);
    expect(fourth.feats.map((feat) => feat.id)).toContain('ability_score_improvement');
    // Agarrador exige Força ou Destreza 13.
    expect(fourth.feats.map((feat) => feat.id)).not.toContain('grappler');
  });

  it('19º nível oferece as dádivas épicas', () => {
    const plan = planDnd5eLevelUp(sheetFor('Mago', 18, 'Evocador'), 0);
    expect(plan.epicBoon).toBe(true);
    expect(plan.feats.some((feat) => feat.category === 'epic')).toBe(true);
  });

  it('mago ganha 2 magias no grimório, até o maior círculo disponível', () => {
    const plan = planDnd5eLevelUp(sheetFor('Mago', 2, '', { int: 16 }), 0, ['Magic Missile']);
    expect(plan.newClassLevel).toBe(3);
    expect(plan.newSpells).toBe(2);
    expect(plan.maxSpellCircle).toBe(2);
    expect(plan.spellOptions.every((spell) => spell.level >= 1 && spell.level <= 2)).toBe(true);
    expect(plan.spellOptions.some((spell) => spell.name === 'Magic Missile')).toBe(false);
    expect(
      plan.resources.find((resource) => resource.key === spellSlotResourceKey(2)),
    ).toMatchObject({ max: 2 });
  });

  it('confere o pacto escolhido nesta subida e mostra o nível futuro', () => {
    const plan = planDnd5eLevelUp(sheetFor('Bruxo', 4, 'Patrono Ínfero'), 0);
    const options = (invocations: string[]) =>
      dnd5eInvocationOptions(plan, { invocations, cantrips: [] });
    const blade = (invocations: string[]) =>
      options(invocations).find((item) => item.id === 'thirsting_blade');
    expect(blade([])?.disabledReason).toBe('Exige Pacto da Lâmina.');
    expect(blade(['pact_of_the_blade'])?.disabledReason).toBe('');
    const future = options(['thirsting_blade']).find((item) => item.id === 'devouring_blade');
    expect(future?.disabledReason).toBe('Exige 12º nível de bruxo.');
    const known = planDnd5eLevelUp(sheetFor('Bruxo', 4), 0, ['Pacto da Lâmina']);
    expect(known.invocationOptions.some((item) => item.id === 'pact_of_the_blade')).toBe(false);
    expect(known.invocationOptions.some((item) => item.id === 'thirsting_blade')).toBe(true);
  });

  it('diferencia truque de ataque, dano e alcance da Lança Mística', () => {
    const plan = planDnd5eLevelUp(sheetFor('Bruxo', 4), 0);
    const options = (cantrips: string[]) =>
      dnd5eInvocationOptions(plan, { invocations: [], cantrips });
    expect(
      options(['Mage Hand']).find((item) => item.id === 'agonizing_blast')?.disabledReason,
    ).toContain('cause dano');
    expect(
      options(['Chill Touch']).find((item) => item.id === 'eldritch_spear')?.disabledReason,
    ).toContain('3 m');
    expect(
      options(['Eldritch Blast']).find((item) => item.id === 'repelling_blast')?.disabledReason,
    ).toBe('');
  });

  it('bruxo ganha invocações e espaços de pacto do novo nível', () => {
    const plan = planDnd5eLevelUp(sheetFor('Bruxo', 4, 'Patrono Ínfero'), 0);
    expect(plan.newInvocations).toBe(2);
    expect(plan.invocationOptions.every((invocation) => invocation.minLevel <= 5)).toBe(true);
    expect(plan.resources.find((resource) => resource.key === 'pact_slots')).toMatchObject({
      max: 2,
      label: 'Espaços de pacto (3º círculo)',
    });
  });

  it('bárbaro recalcula os usos de Fúria', () => {
    const plan = planDnd5eLevelUp(sheetFor('Bárbaro', 2), 0);
    const rage = plan.resources.find((resource) => resource.label.includes('Fúria'));
    expect(rage?.max).toBe(3);
  });

  it('aplica o nível: classe, vida, atributos, magias e pendências', () => {
    const sheet = sheetFor('Mago', 3, 'Evocador', { int: 17, con: 13 });
    const plan = planDnd5eLevelUp(sheet, 0);
    const empty = {
      hitPoints: { method: 'average' } as const,
      improvement: null,
      cantrips: [],
      spells: [],
      invocations: [],
      metamagic: [],
    };
    expect(applyDnd5eLevelUp(sheet, plan, empty).issues.length).toBeGreaterThan(0);

    const [first, second] = plan.spellOptions;
    const [cantrip] = plan.cantripOptions;
    const result = applyDnd5eLevelUp(sheet, plan, {
      ...empty,
      improvement: { kind: 'plus_one_each', abilities: ['int', 'con'] },
      cantrips: cantrip ? [cantrip.name] : [],
      spells: [first?.name ?? '', second?.name ?? ''],
    });
    expect(result.issues).toEqual([]);
    expect(result.sheet.identity.classes[0]?.level).toBe(4);
    expect(result.sheet.abilities).toMatchObject({ int: 18, con: 14 });
    // d6: média 4 + CON (+2) e mais 1 retroativo em cada um dos 3 níveis anteriores.
    expect(result.hitPointsGained).toBe(4 + 2 + 3);
    expect(result.abilities.filter((entry) => entry.kind === 'spell')).toHaveLength(3);
    expect(result.resources.find((resource) => resource.key === 'hit_dice_d6')).toMatchObject({
      max: 4,
    });
    expect(result.summary).toContain('Mago 4');
  });

  it('aumento de atributo respeita o máximo', () => {
    const scores = { str: 19, dex: 14, con: 14, int: 10, wis: 10, cha: 10 };
    expect(applyAbilityImprovement(scores, { kind: 'plus_two', ability: 'str' }).str).toBe(20);
    expect(
      applyAbilityImprovement(scores, { kind: 'plus_one_each', abilities: ['dex', 'con'] }),
    ).toMatchObject({ dex: 15, con: 15 });
    expect(
      applyAbilityImprovement(
        { ...scores, str: 20 },
        { kind: 'feat', featId: 'boon_of_fate', ability: 'str' },
      ).str,
    ).toBe(21);
    expect(
      applyAbilityImprovement(scores, { kind: 'feat', featId: 'grappler', ability: 'int' }).int,
    ).toBe(10);
  });
});

describe('talentos no aumento de atributo', () => {
  const base = {
    hitPoints: { method: 'average' as const },
    cantrips: [],
    spells: [],
    invocations: [],
    metamagic: [],
  };

  it('distingue talento bloqueado, futuro, adquirido e repetível', () => {
    const sheet = sheetFor('Ladino', 3, 'Ladrão');
    const plan = planDnd5eLevelUp(sheet, 0, ['Alerta', 'Iniciado em Magia (Mago)']);
    const option = (id: string) => plan.featOptions.find((feat) => feat.id === id);
    expect(option('grappler')?.disabledReason).toBe('Exige Força ou Destreza 13+.');
    expect(option('boon_of_fate')?.disabledReason).toBe('Exige 19º nível.');
    expect(option('archery')?.disabledReason).toContain('Estilo de Luta');
    expect(option('alert')).toBeUndefined();
    expect(option('magic_initiate')?.disabledReason).toBe('');
    expect(plan.initiateLists).toEqual(['cleric', 'druid']);
    const invalid = applyDnd5eLevelUp(sheet, plan, {
      ...base,
      improvement: { kind: 'feat', featId: 'grappler', ability: 'str' },
    });
    expect(invalid.issues.join(' ')).toContain('Força ou Destreza 13+');
    const all = planDnd5eLevelUp(sheet, 0, [
      'Iniciado em Magia (Mago)',
      'Iniciado em Magia (Druida)',
      'Iniciado em Magia (Clérigo)',
    ]);
    expect(all.featOptions.some((feat) => feat.id === 'magic_initiate')).toBe(false);
  });

  it('oferece os talentos gerais, de origem e, para quem tem Estilo de Luta, os de estilo', () => {
    const rogue = planDnd5eLevelUp(sheetFor('Ladino', 3, 'Ladrão', { dex: 16 }), 0, ['Alerta']);
    const ids = rogue.feats.map((feat) => feat.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        'ability_score_improvement',
        'grappler',
        'savage_attacker',
        'skilled',
        'magic_initiate',
      ]),
    );
    expect(ids).not.toContain('alert');
    expect(ids).not.toContain('archery');
    expect(
      planDnd5eLevelUp(sheetFor('Guerreiro', 3, 'Campeão'), 0).feats.map((feat) => feat.id),
    ).toContain('archery');
  });

  it('Habilidoso pede 3 perícias e Iniciado em Magia pede lista, truques e magia', () => {
    const sheet = sheetFor('Ladino', 3, 'Ladrão', { dex: 16 });
    const plan = planDnd5eLevelUp(sheet, 0);
    const skilled = applyDnd5eLevelUp(sheet, plan, {
      ...base,
      improvement: { kind: 'feat', featId: 'skilled' },
      featSkills: ['history', 'nature'],
    });
    expect(skilled.issues).toContain('Escolha as 3 perícias do talento Habilidoso.');
    const done = applyDnd5eLevelUp(sheet, plan, {
      ...base,
      improvement: { kind: 'feat', featId: 'skilled' },
      featSkills: ['history', 'nature', 'religion'],
    });
    expect(done.issues).toEqual([]);
    expect(done.sheet.skills.religion.proficiency).toBe('proficient');

    const initiate = applyDnd5eLevelUp(sheet, plan, {
      ...base,
      improvement: { kind: 'feat', featId: 'magic_initiate' },
      magicInitiate: {
        list: 'wizard',
        cantrips: ['Fire Bolt', 'Light'],
        spell: 'Magic Missile',
        ability: 'int',
      },
    });
    expect(initiate.issues).toEqual([]);
    expect(initiate.abilities.map((entry) => entry.name)).toEqual(
      expect.arrayContaining(['Iniciado em Magia (Mago)', 'Fire Bolt', 'Light', 'Magic Missile']),
    );
    expect(initiate.abilities.find((entry) => entry.name === 'Magic Missile')?.resourceKey).toBe(
      'feat_magic_initiate_wizard',
    );
    expect(
      initiate.resources.find((resource) => resource.key === 'feat_magic_initiate_wizard'),
    ).toMatchObject({ max: 1, recovery: 'long_rest' });
    // Repetir a mesma lista é bloqueado, como na criação (auditoria 2026-12-08).
    const again = applyDnd5eLevelUp(
      sheet,
      plan,
      {
        ...base,
        improvement: { kind: 'feat', featId: 'magic_initiate' },
        magicInitiate: {
          list: 'wizard',
          cantrips: ['Fire Bolt', 'Light'],
          spell: 'Magic Missile',
          ability: 'int',
        },
      },
      ['Iniciado em Magia (Mago)'],
    );
    expect(again.issues).toContain('Você já tem Iniciado em Magia (Mago): escolha outra lista.');
  });
});

describe('multiclasse', () => {
  const noChoices = {
    hitPoints: { method: 'average' as const },
    improvement: null,
    cantrips: [],
    spells: [],
    invocations: [],
    metamagic: [],
  };

  it('exige 13 no atributo principal da classe nova e das atuais', () => {
    const blocked = (sheet: ReturnType<typeof sheetFor>, id: string) =>
      dnd5eMulticlassOptions(sheet).find((option) => option.classDef.id === id)?.blocked;
    const fighter = sheetFor('Guerreiro', 3, 'Campeão', { str: 15, int: 12 });
    expect(dnd5eMulticlassOptions(fighter).map((option) => option.classDef.id)).not.toContain(
      'fighter',
    );
    expect(blocked(fighter, 'wizard')).toEqual(['Exige Inteligência 13 (tem 12).']);
    expect(blocked(sheetFor('Guerreiro', 3, 'Campeão', { str: 15, int: 13 }), 'wizard')).toEqual(
      [],
    );
    // Monge: Destreza e Sabedoria; Guerreiro: Força ou Destreza (basta um).
    expect(blocked(sheetFor('Guerreiro', 3, '', { dex: 14, wis: 12 }), 'monk')).toEqual([
      'Exige Sabedoria 13 (tem 12).',
    ]);
    expect(blocked(sheetFor('Guerreiro', 3, '', { int: 14 }), 'wizard')).toEqual([
      'Para sair de Guerreiro: Força 13 (tem 10) ou Destreza 13 (tem 10).',
    ]);
  });

  it('o 1º nível de mago num guerreiro traz o dado de vida, magias e espaços da classe nova', () => {
    const sheet = sheetFor('Guerreiro', 3, 'Campeão', { str: 15, int: 14 });
    const plan = planDnd5eLevelUp(sheet, 0, [], 'wizard');
    expect(plan).toMatchObject({
      className: 'Mago',
      newClassLevel: 1,
      newTotalLevel: 4,
      hitDieSides: 6,
      newCantrips: 3,
      newSpells: 6,
    });
    expect(plan.multiclass).toMatchObject({ blocked: [], skillOptions: [], instrumentOptions: [] });
    expect(
      plan.resources.find((resource) => resource.key === spellSlotResourceKey(1)),
    ).toMatchObject({ max: 2 });
    const result = applyDnd5eLevelUp(sheet, plan, {
      ...noChoices,
      cantrips: ['Fire Bolt', 'Light', 'Mage Hand'],
      spells: ['Magic Missile', 'Shield', 'Sleep', 'Detect Magic', 'Mage Armor', 'Burning Hands'],
    });
    expect(result.issues).toEqual([]);
    expect(result.sheet.identity.classes).toEqual([
      { name: 'Guerreiro', subclass: 'Campeão', level: 3, hitDie: 'd10' },
      { name: 'Mago', subclass: '', level: 1, hitDie: 'd6' },
    ]);
    expect(result.resources.find((resource) => resource.key === 'hit_dice_d6')).toMatchObject({
      max: 1,
    });
    expect(result.summary).toContain('multiclasse em Mago');
  });

  it('espaços de magia somam os níveis de conjurador das classes', () => {
    const sheet = sheetFor('Mago', 3, 'Evocador', { int: 15, wis: 13 });
    const plan = planDnd5eLevelUp(sheet, 0, [], 'cleric');
    // Mago 3 + Clérigo 1 = conjurador de 4º nível: 4 espaços de 1º e 3 de 2º círculo.
    expect(
      plan.resources.find((resource) => resource.key === spellSlotResourceKey(2)),
    ).toMatchObject({ max: 3 });
  });

  it('a classe nova pede a perícia e acrescenta os treinamentos', () => {
    const sheet = sheetFor('Guerreiro', 2, '', { str: 15, dex: 14 });
    const plan = planDnd5eLevelUp(sheet, 0, [], 'rogue');
    expect(plan.multiclass?.skillOptions).toContain('stealth');
    expect(applyDnd5eLevelUp(sheet, plan, noChoices).issues).toContain(
      'Escolha a perícia que a nova classe dá.',
    );
    // Ladino de 1º nível também traz a Especialização (aqui, na perícia que acabou de ganhar).
    expect(
      applyDnd5eLevelUp(sheet, plan, { ...noChoices, multiclassSkill: 'stealth' }).issues,
    ).toContain('Escolha 1 perícia para a Especialização.');
    const result = applyDnd5eLevelUp(sheet, plan, {
      ...noChoices,
      multiclassSkill: 'stealth',
      expertise: ['stealth'],
    });
    expect(result.issues).toEqual([]);
    expect(result.sheet.skills.stealth.proficiency).toBe('expertise');
    expect(result.sheet.proficiencies).toMatchObject({
      armor: 'Armaduras leves',
      tools: 'Ferramentas de ladrão',
    });
  });
});

describe('ataques e armas equipadas', () => {
  it('ataque de arma do inventário só vale equipada; os outros valem sempre', async () => {
    const { isAttackAvailable } = await import('./weapon-attacks');
    expect(
      isAttackAvailable('Machado grande', [{ name: 'Machado grande', isEquipped: false }]),
    ).toBe(false);
    expect(
      isAttackAvailable('Machado grande', [{ name: 'Machado grande', isEquipped: true }]),
    ).toBe(true);
    expect(isAttackAvailable('Adaga', [{ name: 'Adagas (2)', isEquipped: true }])).toBe(true);
    expect(isAttackAvailable('Ataque desarmado', [{ name: 'Adaga', isEquipped: false }])).toBe(
      true,
    );
  });
});

describe('subida de nível aplica o mesmo que a criação', () => {
  const average = {
    hitPoints: { method: 'average' as const },
    improvement: null,
    cantrips: [],
    spells: [],
    invocations: [],
    metamagic: [],
  };

  it('bárbaro 20: FOR e CON +4 (teto 25) e PV retroativo da CON nova', () => {
    const sheet = sheetFor('Bárbaro', 19, 'Caminho do Berserker', { str: 20, con: 18 });
    const plan = planDnd5eLevelUp(sheet, 0);
    const result = applyDnd5eLevelUp(sheet, plan, average);
    expect(result.sheet.abilities.str).toBe(24);
    expect(result.sheet.abilities.con).toBe(22);
    // d12 médio 7 + CON +6 no nível novo + 2 de CON a mais nos 19 níveis anteriores.
    expect(result.hitPointsGained).toBe(7 + 6 + 2 * 19);
  });

  it('monge 20: DES e SAB +4, sem passar de 25', () => {
    const sheet = sheetFor('Monge', 19, 'Guerreiro da Mão Aberta', { dex: 22, wis: 20 });
    const result = applyDnd5eLevelUp(sheet, planDnd5eLevelUp(sheet, 0), average);
    expect(result.sheet.abilities.dex).toBe(25);
    expect(result.sheet.abilities.wis).toBe(24);
  });

  it('monge 14 ganha todos os testes de resistência; ladino 15, SAB e CAR', () => {
    const monk = sheetFor('Monge', 13, 'Guerreiro da Mão Aberta');
    const monkUp = applyDnd5eLevelUp(monk, planDnd5eLevelUp(monk, 0), average);
    for (const ability of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const)
      expect(monkUp.sheet.savingThrows[ability].proficient).toBe(true);
    const rogue = sheetFor('Ladino', 14, 'Ladrão');
    const rogueUp = applyDnd5eLevelUp(rogue, planDnd5eLevelUp(rogue, 0), average);
    expect(rogueUp.sheet.savingThrows.wis.proficient).toBe(true);
    expect(rogueUp.sheet.savingThrows.cha.proficient).toBe(true);
  });
});

describe('Especialização na subida de nível (auditoria 2026-12-08, P1.1)', () => {
  const average = {
    hitPoints: { method: 'average' as const },
    improvement: null,
    cantrips: [],
    spells: [],
    invocations: [],
    metamagic: [],
  };

  it('ladino 6 escolhe 2 perícias com proficiência', () => {
    const sheet = parseDnd5eSheet({
      ...sheetFor('Ladino', 5, 'Ladrão'),
      skills: {
        stealth: { proficiency: 'expertise', bonus: 0 },
        perception: { proficiency: 'proficient', bonus: 0 },
        athletics: { proficiency: 'proficient', bonus: 0 },
      },
    });
    const plan = planDnd5eLevelUp(sheet, 0);
    expect(plan.expertise?.count).toBe(2);
    expect(plan.expertise?.options).toEqual(expect.arrayContaining(['perception', 'athletics']));
    expect(plan.expertise?.options).not.toContain('stealth');
    expect(applyDnd5eLevelUp(sheet, plan, average).issues).toContain(
      'Escolha 2 perícias para a Especialização.',
    );
    const done = applyDnd5eLevelUp(sheet, plan, {
      ...average,
      expertise: ['perception', 'athletics'],
    });
    expect(done.issues).toEqual([]);
    expect(done.sheet.skills.perception.proficiency).toBe('expertise');
  });

  it('níveis sem Especialização não pedem nada', () => {
    expect(planDnd5eLevelUp(sheetFor('Ladino', 2, 'Ladrão'), 0).expertise).toBeNull();
    expect(planDnd5eLevelUp(sheetFor('Guerreiro', 5, 'Campeão'), 0).expertise).toBeNull();
  });
});
