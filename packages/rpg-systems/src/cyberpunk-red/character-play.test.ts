import { describe, expect, it } from 'vitest';
import {
  CP_GEAR_TYPES,
  acquireItem,
  afterAttack,
  archivedRoleNotes,
  attackOptionLabel,
  attackOptions,
  buildCpBook,
  characterRoleFields,
  computeCyberpunkDerived,
  cpWoundLabels,
  cyberpunkSheetSchema,
  housingDetailLimit,
  housingOptions,
  partsTotal,
  penaltyParts,
  planAttack,
  purchaseEffects,
  readHousing,
  reloadWeapon,
  roleNotesText,
  rollCheck,
  rollStabilization,
  setRoleNote,
  situationParts,
  skillValue,
  stabilizedSheet,
  woundState,
  writeHousing,
  type CpCartLine,
  type CpRoller,
} from './index';

const weapon = {
  name: 'Pistola',
  mode: 'ranged',
  skill: 'handgun',
  damage: '2d6',
  magazine: 12,
  loaded: 1,
  ammo: 'Pistola Pesada',
  rof: 2,
  hands: 1,
  range: 'pistol',
};

const sheet = cyberpunkSheetSchema.parse({
  stats: { ref: 7, dex: 6, move: 5, tech: 7, body: 6, will: 6 },
  skills: [
    { skill: 'handgun', level: 4 },
    { skill: 'evasion', level: 3 },
    { skill: 'first-aid', level: 4 },
    { skill: 'paramedic', level: 6 },
  ],
  weapons: [weapon],
  inventory: [{ name: 'Munição (Pistola Pesada)', type: 'ammo', quantity: 5 }],
  notes: 'Minha história\nAinda devo um favor.',
  money: 10000,
});

const book = buildCpBook([
  {
    kind: 'cp_gear',
    key: 'housing-cargo-container',
    name: 'Cargo Container',
    data: { type: 'housing', cost: 1000 },
  },
  {
    kind: 'cp_gear',
    key: 'housing-corporate-conapt',
    name: 'Corporate Conapt',
    data: { type: 'housing', cost: 0 },
  },
  {
    kind: 'cp_gear',
    key: 'housing-living-on-the-street',
    name: 'Living on The Street',
    data: { type: 'housing', cost: 0 },
  },
  {
    kind: 'cp_gear',
    key: 'armor-plate',
    name: 'Placa',
    data: { type: 'armor', cost: 500, armor: { sp: 13, penalty: 2, hp: 0 } },
  },
  {
    kind: 'cp_gear',
    key: 'weapon-pistol',
    name: 'Pistola',
    data: { type: 'weapon', cost: 100, weapon },
  },
  {
    kind: 'cp_program',
    key: 'program-test',
    name: 'Programa de teste',
    data: { class: 'Defensor', cost: 50, slots: 2, def: 3, rez: 7, text: 'Protege o deck.' },
  },
  {
    kind: 'cp_cyberware',
    key: 'chrome-test',
    name: 'Implante de teste',
    data: {
      group: 'internal',
      cost: 500,
      humanity: 7,
      dice: '2d6',
      uses: 1,
      text: 'Permite respirar debaixo da água.',
    },
  },
]);

const situation = { luck: 0, modifier: 0, penalty: true, active: [] };
const die =
  (number: number): CpRoller =>
  () =>
    Promise.resolve([number]);

describe('Personagem e fichas antigas', () => {
  it('separa os quatro registros retirados do papel sem apagar o texto', () => {
    const notes = [
      roleNotesText('exec', { company: 'Empresa', team: 'Kenji' }),
      roleNotesText('lawman', { backup: 'Patrulha' }),
      roleNotesText('fixer', { contacts: 'Ana' }),
      roleNotesText('nomad', { vehicle: 'Picape', clan: 'Família' }),
      'Lembrete antigo',
    ].join('\n');
    const archived = archivedRoleNotes(notes);
    for (const value of ['Kenji', 'Patrulha', 'Ana', 'Picape']) {
      expect(archived).toContain(value);
    }
    expect(archived).not.toContain('Empresa');
    expect(archived).not.toContain('Lembrete antigo');
    expect(characterRoleFields('exec', notes).map((item) => item.key)).toEqual(['company']);
    expect(characterRoleFields('nomad', notes).map((item) => item.key)).toEqual(['clan']);
    expect(characterRoleFields('lawman', notes).some((item) => item.key === 'backup')).toBe(false);
    expect(characterRoleFields('fixer', notes).some((item) => item.key === 'contacts')).toBe(false);
    const edited = setRoleNote(notes, 'Empresa e cargo', 'Outra empresa');
    expect(archivedRoleNotes(edited)).toBe(archived);
    expect(edited).toContain('Lembrete antigo');
  });

  it('mantém a Lore no campo de anotações já existente', () => {
    const saved = cyberpunkSheetSchema.parse({
      ...sheet,
      abilities: { ...sheet.abilities, notes: 'Sua equipe: Kenji' },
    });
    expect(saved.notes).toBe('Minha história\nAinda devo um favor.');
    expect(archivedRoleNotes(saved.abilities.notes)).toContain('Kenji');
  });

  it('lista apenas moradias e distingue aluguel, rua e imóvel corporativo', () => {
    const homes = housingOptions(book);
    expect(homes).toHaveLength(3);
    expect(homes.find((item) => item.value === 'Contêiner alugado')?.label).toContain('1.000');
    expect(homes.find((item) => item.value === 'Na rua')?.label).toContain('sem aluguel');
    expect(homes.find((item) => item.value === 'Conapt corporativo')?.label).toContain(
      'cedida pela corporação',
    );
  });

  it('reconhece a moradia inicial e preserva detalhes e endereços antigos', () => {
    const homes = housingOptions(book);
    expect(readHousing('Contêiner alugado (primeiro mês grátis)', homes)).toEqual({
      type: 'Contêiner alugado',
      detail: '(primeiro mês grátis)',
    });
    expect(readHousing('Conapt corporativo (cedido pela corporação)', homes)).toEqual({
      type: 'Conapt corporativo',
      detail: '(cedido pela corporação)',
    });
    const old = 'Nos fundos da oficina de uma amiga';
    expect(readHousing(old, homes)).toEqual({ type: '', detail: old });
    const value = writeHousing('Contêiner alugado', old);
    expect(value).not.toBeNull();
    expect(readHousing(value!, homes)).toEqual({ type: 'Contêiner alugado', detail: old });
    expect(writeHousing('', old)).toBe(old);
  });

  it('respeita os 200 caracteres antigos sem cortar o detalhe', () => {
    const type = 'Contêiner alugado';
    const detail = 'a'.repeat(housingDetailLimit(type));
    expect(writeHousing(type, detail)).toHaveLength(200);
    expect(writeHousing(type, `${detail}a`)).toBeNull();
    expect(readHousing('a'.repeat(200), []).detail).toHaveLength(200);
  });
});

describe('Ferimentos e estabilização', () => {
  it.each([
    [40, 40, 'ileso', null],
    [20, 40, 'leve', 10],
    [19, 40, 'grave', 13],
    [18, 35, 'leve', 10],
    [17, 35, 'grave', 13],
    [1, 40, 'grave', 13],
    [0, 40, 'mortal', 15],
  ] as const)('com %i de %i PV, o estado é %s', (hp, maxHp, expected, dv) => {
    const state = woundState(hp, maxHp);
    expect(state).toBe(expected);
    expect(cpWoundLabels[state].dv).toBe(dv);
  });

  it('desconta 2 uma vez nos testes, inclusive com o ajuste antigo desligado', async () => {
    const parts = situationParts(sheet, 19, 40, { ...situation, penalty: false });
    expect(partsTotal(parts)).toBe(-2);
    const check = await rollCheck(die(5), {
      label: 'Teste',
      bonus: 7 + partsTotal(parts),
    });
    expect(check?.total).toBe(10);
    expect(partsTotal(situationParts(sheet, 20, 40, situation))).toBe(0);
    expect(partsTotal(situationParts(sheet, 0, 40, situation))).toBe(-4);
  });

  it('desconta a mesma penalidade em perícias, NET e ataques', () => {
    for (const skill of ['handgun', 'evasion', 'first-aid', '']) {
      expect(partsTotal(situationParts(sheet, 19, 40, situation, skill))).toBe(-2);
    }
    const option = attackOptions(sheet)[0]!;
    const healthy = planAttack(sheet, book, option, {
      mode: 'normal',
      health: { hp: 40, maxHp: 40 },
    });
    const hurt = planAttack(sheet, book, option, {
      mode: 'normal',
      health: { hp: 19, maxHp: 40 },
      penalties: penaltyParts(sheet, 19, 40),
    });
    expect(hurt.bonus).toBe(healthy.bonus - 2);
    expect(hurt.parts.filter((part) => part.label === 'Gravemente ferido')).toHaveLength(1);
  });

  it('mantém a exceção do Editor de Dor no estado grave', () => {
    const edited = cyberpunkSheetSchema.parse({
      ...sheet,
      cyberware: [{ id: 'editor', key: 'editor-de-dor', name: 'Editor de Dor' }],
    });
    expect(penaltyParts(edited, 19, 40)).toEqual([]);
    expect(penaltyParts(edited, 0, 40)[0]?.value).toBe(-4);
  });

  it('usa Técnica e Primeiros Socorros contra DV 13 e gasta a ação no empate', async () => {
    const result = await rollStabilization(die(4), sheet, 19, 40, 'first-aid', situation);
    expect(result?.check).toMatchObject({ bonus: 9, total: 13, target: 13, success: false });
    expect(result?.actionSpent).toBe(true);
    expect(result?.heal).toBe(0);
    expect(sheet.stabilized).toBe(false);
  });

  it('permite Paramédico e recupera o descanso após o sucesso', async () => {
    const result = await rollStabilization(die(5), sheet, 19, 40, 'paramedic', situation);
    expect(result?.check).toMatchObject({ bonus: 11, total: 16, target: 13, success: true });
    expect(result?.actionSpent).toBe(true);
    expect(result?.heal).toBe(0);
    expect(stabilizedSheet({ ...sheet, deathPenalty: 3 })).toMatchObject({
      stabilized: true,
      deathPenalty: 0,
    });
  });

  it('estabiliza o estado leve contra DV 10 e soma a Sorte', async () => {
    const result = await rollStabilization(die(3), sheet, 25, 40, 'first-aid', {
      ...situation,
      luck: 2,
    });
    expect(result?.check).toMatchObject({ bonus: 13, target: 10, success: true });
    expect(result?.heal).toBe(0);
  });

  it('estabiliza o mortal contra DV 15 e volta a 1 PV apenas com sucesso', async () => {
    const success = await rollStabilization(die(8), sheet, 0, 40, 'paramedic', situation);
    expect(success?.check).toMatchObject({ bonus: 9, target: 15, success: true });
    expect(success?.heal).toBe(1);
    const failure = await rollStabilization(die(6), sheet, 0, 40, 'paramedic', situation);
    expect(failure?.check.success).toBe(false);
    expect(failure?.heal).toBe(0);
  });

  it('não gasta ação sem rolagem e bloqueia nova tentativa no mesmo turno', async () => {
    const cancel: CpRoller = () => Promise.resolve(null);
    expect(await rollStabilization(cancel, sheet, 19, 40, 'first-aid', situation)).toBeNull();
    const spent = { ...situation, stabilizationSpent: true };
    expect(await rollStabilization(die(8), sheet, 19, 40, 'first-aid', spent)).toBeNull();
    expect(await rollStabilization(die(8), sheet, 40, 40, 'first-aid', situation)).toBeNull();
    expect(
      await rollStabilization(die(8), stabilizedSheet(sheet), 19, 40, 'first-aid', situation),
    ).toBeNull();
    const option = attackOptions(sheet)[0]!;
    expect(
      planAttack(sheet, book, option, { mode: 'normal', stabilizationSpent: true }).blocked,
    ).toContain('Ação');
    expect(
      planAttack(sheet, book, option, { mode: 'normal', stabilizationSpent: false }).blocked,
    ).toBeNull();
  });
});

describe('Armas e armaduras', () => {
  it('mantém a arma vazia após disparar, salvar, carregar e tentar disparar novamente', () => {
    const option = attackOptions(sheet)[0]!;
    const empty = afterAttack(sheet, option, 1);
    const saved = cyberpunkSheetSchema.parse(JSON.parse(JSON.stringify(empty)));
    expect(saved.weapons).toHaveLength(1);
    expect(saved.weapons[0]?.loaded).toBe(0);
    const current = attackOptions(saved).find((item) => item.id === option.id)!;
    expect(attackOptionLabel(current)).toContain('sem munição');
    expect(planAttack(saved, book, current, { mode: 'normal' }).blocked).toContain('Faltam balas');
    expect(afterAttack(saved, current, 1).weapons).toEqual(saved.weapons);
    const reloaded = reloadWeapon(saved, 0);
    expect(reloaded.message).toBeNull();
    expect(reloaded.sheet.weapons[0]?.loaded).toBe(5);
    expect(reloaded.sheet.inventory[0]?.quantity).toBe(0);
    expect(attackOptions(reloaded.sheet)[0]?.id).toBe(option.id);
  });

  it('mantém a arma mesmo sem reserva compatível no inventário', () => {
    const empty = afterAttack({ ...sheet, inventory: [] }, attackOptions(sheet)[0]!, 1);
    const result = reloadWeapon(empty, 0);
    expect(result.message).toBeTruthy();
    expect(result.sheet.weapons).toHaveLength(1);
    expect(result.sheet.weapons[0]?.loaded).toBe(0);
  });

  it('vestir e retirar a placa recalcula os atributos, as perícias e os ataques', () => {
    const armored = acquireItem(sheet, book, {
      kind: 'cp_gear',
      key: 'armor-plate',
      quantity: 1,
      detail: 'body',
    });
    const base = computeCyberpunkDerived(sheet);
    const worn = computeCyberpunkDerived(armored);
    expect(worn.stats).toMatchObject({ ref: 5, dex: 4, move: 3, tech: 7 });
    expect(worn.initiative).toBe(base.initiative - 2);
    expect(armored.stats).toEqual(sheet.stats);
    expect(skillValue(armored, 'handgun').total).toBe(skillValue(sheet, 'handgun').total - 2);
    expect(skillValue(armored, 'evasion').total).toBe(skillValue(sheet, 'evasion').total - 2);
    expect(skillValue(armored, 'first-aid').total).toBe(skillValue(sheet, 'first-aid').total);
    const option = attackOptions(armored)[0]!;
    const plan = planAttack(armored, book, option, {
      mode: 'normal',
      health: { hp: 19, maxHp: 40 },
    });
    expect(plan.bonus).toBe(skillValue(sheet, 'handgun').total - 4);
    const removed = { ...armored, armor: { ...armored.armor, body: null } };
    expect(computeCyberpunkDerived(removed).stats).toEqual(base.stats);
    expect(skillValue(removed, 'handgun').total).toBe(skillValue(sheet, 'handgun').total);
  });

  it('usa a maior penalidade da cabeça e do corpo sem somar as duas', () => {
    const plate = { name: 'Placa', sp: 13, maxSp: 13, penalty: 2 };
    const both = {
      ...sheet,
      armor: { body: plate, head: { ...plate, penalty: 4 }, shield: null },
    };
    expect(computeCyberpunkDerived(both).armorPenalty).toBe(4);
    expect(
      computeCyberpunkDerived({ ...both, armor: { ...both.armor, head: null } }).armorPenalty,
    ).toBe(2);
  });
});

describe('Efeitos apresentados antes da compra', () => {
  it('mostra proteção e penalidades da armadura antes de equipar', () => {
    const line: CpCartLine = {
      kind: 'cp_gear',
      key: 'armor-plate',
      quantity: 1,
      detail: 'body',
    };
    const effects = purchaseEffects(book, sheet, line).join(' ');
    expect(effects).toContain('SP 13');
    expect(effects).toContain('−2 em REF, DEX e MOVE');
    const armored = acquireItem(sheet, book, line);
    expect(purchaseEffects(book, armored, line).join(' ')).toContain('inventário');
    expect(sheet.armor.body).toBeNull();
  });

  it('mostra dano, munição, manejo, perícia e qualidade da arma', () => {
    const line: CpCartLine = { kind: 'cp_gear', key: 'weapon-pistol', quantity: 1 };
    const effects = purchaseEffects(book, sheet, line, 'excelente').join(' ');
    expect(effects).toContain('2d6');
    expect(effects).toContain('12 balas');
    expect(effects).toContain('Pistola Pesada');
    expect(effects).toContain('uma mão');
    expect(effects).toContain('Armas de uma Mão');
    expect(effects).toContain('+1');
    expect(purchaseEffects(book, sheet, line, 'ruim').join(' ')).toContain('1 natural');
  });

  it('mostra os recursos e o espaço ocupado pelo programa', () => {
    const effects = purchaseEffects(book, sheet, {
      kind: 'cp_program',
      key: 'program-test',
      quantity: 1,
    }).join(' ');
    expect(effects).toContain('2 slots');
    expect(effects).toContain('DEF 3');
    expect(effects).toContain('REZ 7');
    expect(effects).toContain('Protege o deck.');
  });

  it('mostra o efeito do implante sem revelar a perda de Humanidade', () => {
    const effects = purchaseEffects(book, sheet, {
      kind: 'cp_cyberware',
      key: 'chrome-test',
      quantity: 1,
    }).join(' ');
    expect(effects).toContain('respirar debaixo da água');
    expect(effects).toContain('ocupa 1');
    expect(effects).not.toContain('2d6');
    expect(effects).not.toContain('Humanidade −7');
  });

  it.each(CP_GEAR_TYPES)('apresenta as informações do catálogo de %s', (type) => {
    const key = `test-${type}`;
    const catalog = buildCpBook([
      {
        kind: 'cp_gear',
        key,
        name: 'Item de teste',
        data: { type, cost: 100, text: 'Benefício e restrição informados no catálogo.' },
      },
    ]);
    const before = JSON.stringify(sheet);
    const effects = purchaseEffects(catalog, sheet, { kind: 'cp_gear', key, quantity: 1 });
    expect(effects.join(' ')).toContain('Benefício e restrição');
    expect(JSON.stringify(sheet)).toBe(before);
  });
});
