import { describe, expect, it } from 'vitest';
import { readBookPack, writeBookPack } from '../book-reader';
import { characterSkillBonuses, systemDiceDefaults } from '../skill-bonuses';
import { characterSpeedMeters } from '../speed';
import {
  acquireItem,
  actionPenaltyFor,
  applyDamage,
  applyHealing,
  attackBonus,
  autofireDamage,
  basicSkills,
  beats,
  brawlingDamage,
  buildCpBook,
  buildCyberpunkSheet,
  chooseBasis,
  computeCyberpunkDerived,
  createCpCreation,
  createDefaultCyberpunkSheet,
  creationBudget,
  creationIssues,
  cyberpunkDefaultResources,
  cyberpunkNewSheetIssues,
  cyberpunkSheetSchema,
  cyberwareIssues,
  deathSave,
  humanityLossFromRoll,
  improveRole,
  improveSkill,
  roleUpgradeIssues,
  interfaceBonus,
  isCpBookReady,
  isCriticalInjury,
  isCyberpsycho,
  netActions,
  parseCyberpunkCampaignRules,
  qualityCost,
  rangeDv,
  resolveD10,
  restDay,
  roleAbilityIssues,
  rollLifepath,
  changeOrigin,
  cpCultures,
  nativeLanguage,
  originIssues,
  missingLifepath,
  answerLifepath,
  skillPointsSpent,
  skillValue,
  soloEffect,
  spendAmmo,
  woundState,
  type CpBook,
  type CyberpunkSheet,
} from './index';

/** Livro inventado: nomes e números de teste, sem conteúdo do livro real. */
const weapon = {
  mode: 'ranged',
  skill: 'handgun',
  damage: '2d6',
  magazine: 10,
  magazines: [10, 15, 20],
  ammo: 'Teste',
  rof: 2,
  hands: 1,
  conceal: true,
  autofire: 3,
  suppressive: true,
  range: 'pistol',
};
const chrome = (key: string, name: string, data: Record<string, unknown> = {}) => ({
  kind: 'cp_cyberware',
  key,
  name,
  data: { group: 'internal', cost: 100, costMax: 100, humanity: 2, dice: '1d6/2', ...data },
});
const gear = (key: string, name: string, type: string, data: Record<string, unknown> = {}) => ({
  kind: 'cp_gear',
  key,
  name,
  data: { type, cost: 100, ...data },
});
const option = (kind: string, key: string, name: string, extra: Record<string, unknown> = {}) => ({
  kind,
  key,
  name,
  quantity: 1,
  ...extra,
});
const packInput = {
  format: 'codexveil.cyberpunk-red.book',
  version: 1,
  book: { id: 'teste', name: 'Livro de teste', category: 'core', edition: '', origin: '' },
  entries: [
    {
      kind: 'cp_role',
      key: 'solo',
      name: 'Solo de teste',
      data: {
        order: 1,
        stats: Array.from({ length: 10 }, (_, row) => [6, 7, 6, 5, 5, 6, 6, 5, 7, (row % 5) + 3]),
        skills: [
          ...basicSkills().map((item) => ({ ...item, level: 2 })),
          { skill: 'handgun', level: 6, specialty: '' },
          { skill: 'autofire', level: 6, specialty: '' },
          { skill: 'science', level: 6, specialty: '' },
        ],
        weapons: [
          [
            option('cp_gear', 'weapon-a', 'Arma A'),
            option('cp_gear', 'weapon-b', 'Arma B', { quantity: 2 }),
          ],
          [option('cp_gear', 'armor-leve', 'Armadura', { slot: 'body' })],
          [option('cp_gear', 'armor-leve', 'Armadura', { slot: 'head' })],
          [option('cp_gear', 'ammo-comum', 'Munição de teste', { quantity: 50 })],
        ],
        gear: [[option('cp_gear', 'gear-cyberdeck', 'Deck')]],
        // A opção vem antes da base, como em alguns pacotes do livro.
        cyberware: [
          [option('cp_cyberware', 'plugue', 'Plugue')],
          [option('cp_cyberware', 'link-neural', 'Link')],
        ],
        humanityLoss: 9,
        ability: 'Texto inventado.',
      },
    },
    gear('weapon-a', 'Arma A', 'weapon', { weapon }),
    gear('weapon-b', 'Arma B', 'weapon', { weapon }),
    gear('armor-leve', 'Armadura', 'armor', { armor: { sp: 11, penalty: 0, hp: 0 } }),
    gear('armor-pesada', 'Placa', 'armor', { armor: { sp: 13, penalty: 2, hp: 0 } }),
    gear('ammo-comum', 'Munição', 'ammo', { cost: 10 }),
    gear('gear-cyberdeck', 'Deck', 'gear', { cost: 500, text: 'Deck com 7 slots.' }),
    gear('fashion-chapeu', 'Chapéu', 'fashion', { cost: 300 }),
    chrome('link-neural', 'Link', { group: 'neuralware', gives: 5, humanity: 7, cost: 500 }),
    chrome('plugue', 'Plugue', { group: 'neuralware', base: 'link-neural', uses: 1 }),
    chrome('cyberolho', 'Olho', { group: 'cyberoptics', gives: 3 }),
    chrome('visor', 'Visor', { group: 'cyberoptics', base: 'cyberolho', uses: 2, paired: true }),
    chrome('brilho', 'Brilho', { group: 'fashionware', humanity: 0, cost: 600 }),
    chrome('malha', 'Malha', { group: 'external', text: 'Blindagem em SP7.' }),
    {
      kind: 'cp_program',
      key: 'worm',
      name: 'Verme',
      data: { class: 'Booster', rez: 7, cost: 50 },
    },
    {
      kind: 'cp_lifepath',
      key: 'geral-1',
      name: 'Origem',
      data: {
        scope: 'geral',
        order: 1,
        die: 6,
        options: [
          { min: 1, max: 3, text: 'A' },
          { min: 4, max: 6, text: 'B' },
        ],
      },
    },
    {
      kind: 'cp_table',
      key: 'range-dv',
      name: 'Alcance',
      data: { columns: [6, 12], rows: [{ key: 'pistol', label: 'Pistola', values: [13, null] }] },
    },
  ],
};
const book: CpBook = buildCpBook(readBookPack(packInput).pack.entries);
const sheetWith = (changes: Partial<CyberpunkSheet>): CyberpunkSheet =>
  cyberpunkSheetSchema.parse({ ...createDefaultCyberpunkSheet(), ...changes });
const stats = (values: Partial<CyberpunkSheet['stats']>) => ({
  ...createDefaultCyberpunkSheet().stats,
  ...values,
});

describe('pacote do livro', () => {
  it('lê, regrava e separa as entradas inválidas', () => {
    const { pack, issues } = readBookPack({
      ...packInput,
      entries: [...packInput.entries, gear('x', 'X', 'nave'), packInput.entries[1]],
    });
    expect(pack.systemId).toBe('cyberpunk-red');
    expect(issues).toHaveLength(2);
    expect(readBookPack(writeBookPack(pack)).issues).toEqual([]);
    expect(isCpBookReady(book)).toBe(true);
    expect(isCpBookReady(buildCpBook([]))).toBe(false);
  });
});

describe('valores derivados', () => {
  it('PV = 10 + 5 × a média de BODY e WILL arredondada para cima', () => {
    const derived = computeCyberpunkDerived(sheetWith({ stats: stats({ body: 6, will: 7 }) }));
    expect(derived.maxHp).toBe(45);
    expect(derived.seriousThreshold).toBe(23);
    expect(derived.deathSave).toBe(6);
  });

  it('a armadura penaliza REF, DEX e MOVE uma vez, pela maior penalidade', () => {
    const plate = { name: 'Placa', sp: 13, maxSp: 13, penalty: 2 };
    const derived = computeCyberpunkDerived(
      sheetWith({
        stats: stats({ ref: 7, dex: 1, move: 6 }),
        armor: { body: plate, head: { ...plate, penalty: 1 }, shield: null },
      }),
    );
    expect(derived.stats).toMatchObject({ ref: 5, dex: 0, move: 4 });
    expect(derived.moveMeters).toBe(8);
    expect(derived.sp).toEqual({ body: 13, head: 13 });
  });

  it('a EMP acompanha a dezena da Humanidade', () => {
    const sheet = (current: number) =>
      sheetWith({ stats: stats({ emp: 5 }), humanity: { current, permanentLoss: 0, log: [] } });
    expect(computeCyberpunkDerived(sheet(44)).stats.emp).toBe(4);
    expect(computeCyberpunkDerived(sheet(39)).stats.emp).toBe(3);
    expect(isCyberpsycho(0)).toBe(false);
    expect(computeCyberpunkDerived(sheet(-1)).cyberpsycho).toBe(true);
  });
});

describe('testes', () => {
  it('soma STAT, perícia e especialidade', () => {
    const sheet = sheetWith({
      stats: stats({ int: 6 }),
      skills: [
        { skill: 'language', level: 4, specialty: 'Português' },
        { skill: 'language', level: 2, specialty: 'Linguagem de Rua' },
      ],
    });
    expect(skillValue(sheet, 'language', 'Português').total).toBe(10);
    expect(skillValue(sheet, 'language', 'Linguagem de Rua').total).toBe(8);
    expect(skillValue(sheet, 'deduction').total).toBe(6);
    expect(
      characterSkillBonuses('cyberpunk-red', sheet).filter((item) =>
        item.label.startsWith('Linguagem'),
      ),
    ).toHaveLength(2);
  });

  it('10 natural soma outro dado, 1 natural subtrai, e empate não vence', () => {
    expect(resolveD10(10, 10)).toEqual({ value: 20, critical: 'sucesso' });
    expect(resolveD10(1, 7)).toEqual({ value: -6, critical: 'falha' });
    expect(resolveD10(6, null)).toEqual({ value: 6, critical: null });
    expect(beats(15, 15)).toBe(false);
    expect(beats(16, 15)).toBe(true);
    expect(systemDiceDefaults('cyberpunk-red')).toEqual({ expression: '1d10', skillDie: 10 });
  });

  it('cyberware e Chip de Habilidade entram no teste', () => {
    const base = { id: 'c1', name: 'Peça', group: 'cyberoptics' as const };
    const sheet = cyberpunkSheetSchema.parse({
      stats: stats({ int: 5, tech: 4 }),
      cyberware: [
        { ...base, key: 'imagem-aperfeicoada' },
        { ...base, id: 'c2', key: 'imagem-aperfeicoada' },
        { ...base, id: 'c3', key: 'chip-de-habilidade', skill: 'pick-lock' },
      ],
    });
    expect(skillValue(sheet, 'perception').total).toBe(7);
    expect(skillValue(sheet, 'pick-lock')).toMatchObject({ level: 3, total: 7 });
  });

  it('a distribuição do Solo muda iniciativa, ataque e percepção', () => {
    const sheet = cyberpunkSheetSchema.parse({
      roles: [{ role: 'solo', rank: 7 }],
      stats: stats({ ref: 6, int: 5 }),
      abilities: { solo: { precision: 4, initiative: 2, threat: 1 } },
      skills: [{ skill: 'handgun', level: 4 }],
    });
    expect(soloEffect(sheet, 'precision')).toBe(1);
    expect(computeCyberpunkDerived(sheet).initiative).toBe(8);
    expect(attackBonus(sheet, { skill: 'handgun', quality: 'excelente' })).toBe(12);
    expect(attackBonus(sheet, { skill: 'handgun', quality: 'padrao' }, { aimed: true })).toBe(3);
    expect(skillValue(sheet, 'perception').total).toBe(6);
    expect(roleAbilityIssues(sheet)).toEqual([]);
    expect(roleAbilityIssues({ ...sheet, roles: [{ role: 'solo', rank: 4 }] })[0]).toContain(
      '7 pontos usados de 4',
    );
  });
});

describe('dano e armadura', () => {
  const armored = sheetWith({
    stats: stats({ body: 6, will: 6 }),
    armor: {
      body: { name: 'Corpo', sp: 11, maxSp: 11, penalty: 0 },
      head: { name: 'Cabeça', sp: 7, maxSp: 7, penalty: 0 },
      shield: null,
    },
  });

  it('a armadura segura o dano e só se desgasta quando ele passa', () => {
    const held = applyDamage(armored, { hp: 40, damage: 11, location: 'body' });
    expect(held).toMatchObject({ hp: 40, taken: 0, ablated: false });
    const through = applyDamage(armored, { hp: 40, damage: 15, location: 'body' });
    expect(through).toMatchObject({ hp: 36, taken: 4, ablated: true });
    expect(through.sheet.armor.body?.sp).toBe(10);
    expect(
      applyDamage(armored, { hp: 40, damage: 15, location: 'body', ablation: 2 }).sheet.armor.body
        ?.sp,
    ).toBe(9);
  });

  it('corpo a corpo usa metade da SP; a cabeça dobra; a lesão crítica soma 5 sem dobrar', () => {
    expect(
      applyDamage(armored, { hp: 40, damage: 10, location: 'body', halfArmor: true }).taken,
    ).toBe(4);
    expect(
      applyDamage(armored, { hp: 40, damage: 10, location: 'head', critical: true }).taken,
    ).toBe(11);
    expect(
      applyDamage(armored, { hp: 40, damage: 10, location: 'body', critical: true }),
    ).toMatchObject({ taken: 5, ablated: false });
    expect(
      applyDamage(armored, { hp: 40, damage: 6, location: 'body', ignoreArmor: true }).taken,
    ).toBe(6);
    expect(isCriticalInjury([6, 2, 6])).toBe(true);
    expect(isCriticalInjury([6, 5])).toBe(false);
  });

  it('blindagem vestida e implantada não se somam, mas se desgastam juntas', () => {
    const malha = book.cyberware.find((item) => item.key === 'malha')!;
    const sheet = acquireItem(armored, book, {
      kind: 'cp_cyberware',
      key: malha.key,
      quantity: 1,
    });
    expect(computeCyberpunkDerived(sheet).sp).toEqual({ body: 11, head: 7 });
    const hit = applyDamage(sheet, { hp: 40, damage: 12, location: 'body' });
    expect(hit.sheet.armor.body?.sp).toBe(10);
    expect(hit.sheet.cyberware[0]?.sp).toBe(6);
  });

  it('a Deflexão do Solo reduz só o primeiro dano da rodada', () => {
    const solo = cyberpunkSheetSchema.parse({
      roles: [{ role: 'solo', rank: 4 }],
      abilities: { solo: { deflection: 4 } },
    });
    expect(applyDamage(solo, { hp: 30, damage: 5, location: 'body' }).taken).toBe(3);
    expect(applyDamage(solo, { hp: 30, damage: 5, location: 'body', deflected: true }).taken).toBe(
      5,
    );
  });

  it('estados de ferimento, Teste de Morte e recuperação', () => {
    expect([40, 39, 20, 19, 1, 0].map((hp) => woundState(hp, 40))).toEqual([
      'ileso',
      'leve',
      'leve',
      'grave',
      'grave',
      'mortal',
    ]);
    const derived = computeCyberpunkDerived(armored);
    expect(actionPenaltyFor(armored, 10, derived.maxHp)).toBe(2);
    expect(actionPenaltyFor(armored, 0, derived.maxHp)).toBe(4);
    const first = deathSave(armored, 5);
    expect(first).toMatchObject({ success: true, total: 5, target: 6 });
    expect(deathSave(first.sheet, 5)).toMatchObject({ success: false, total: 6 });
    expect(deathSave(sheetWith({ stats: stats({ body: 14 }) }), 10).success).toBe(false);
    const hit = applyDamage(first.sheet, { hp: 0, damage: 20, location: 'body' });
    expect(hit.sheet.deathPenalty).toBe(2);
    expect(applyHealing(hit.sheet, 0, 1, 40)).toMatchObject({ hp: 1, sheet: { deathPenalty: 0 } });
    expect(restDay(armored, 10).hp).toBe(16);
  });

  it('lesões importadas mexem na morte e nas ações', () => {
    const sheet = cyberpunkSheetSchema.parse({
      injuries: [
        { name: 'A', text: 'O Death Save Base é aumentado em 1. -2 para todas as Ações.' },
        { name: 'B', text: '-4 para todas as Ações envolvendo a Fala.' },
      ],
    });
    expect(computeCyberpunkDerived(sheet)).toMatchObject({
      deathPenaltyBase: 1,
      injuryPenalty: 2,
    });
  });

  it('automático, briga, alcance, munição e qualidade', () => {
    expect(autofireDamage(7, 5, 3)).toBe(21);
    expect(autofireDamage(7, 0, 3)).toBe(0);
    expect(brawlingDamage(sheetWith({ stats: stats({ body: 4 }) }))).toBe('1d6');
    expect(brawlingDamage(sheetWith({ stats: stats({ body: 11 }) }))).toBe('4d6');
    expect(rangeDv(book, { range: 'pistol' }, 6)).toBe(13);
    expect(rangeDv(book, { range: 'pistol' }, 7)).toBeNull();
    expect(rangeDv(book, { range: 'pistol' }, 99)).toBeNull();
    const gun = acquireItem(createDefaultCyberpunkSheet(), book, {
      kind: 'cp_gear',
      key: 'weapon-a',
      quantity: 1,
    }).weapons[0]!;
    expect(spendAmmo(gun, 10)).toMatchObject({ enough: true, weapon: { loaded: 0 } });
    expect(spendAmmo({ ...gun, loaded: 9 }, 10).enough).toBe(false);
    expect([qualityCost(100, 'ruim'), qualityCost(100, 'excelente')]).toEqual([50, 500]);
  });
});

describe('cyberware e Humanidade', () => {
  const empty = sheetWith({
    stats: stats({ emp: 6 }),
    humanity: { current: 60, permanentLoss: 0, log: [] },
  });
  const install = (sheet: CyberpunkSheet, key: string) =>
    acquireItem(sheet, book, { kind: 'cp_cyberware', key, quantity: 1 });

  it('perde Humanidade, baixa o máximo e respeita base e slots', () => {
    const sheet = install(install(empty, 'link-neural'), 'plugue');
    expect(sheet.humanity.current).toBe(51);
    expect(computeCyberpunkDerived(sheet).humanityMax).toBe(56);
    expect(sheet.cyberware[1]?.host).toBe(sheet.cyberware[0]?.id);
    expect(cyberwareIssues(sheet)).toEqual([]);
    expect(cyberwareIssues(install(empty, 'plugue'))[0]).toContain('falta a peça');
    expect(computeCyberpunkDerived(install(empty, 'brilho')).humanityMax).toBe(60);
  });

  it('peças em par exigem duas bases', () => {
    const one = install(install(empty, 'cyberolho'), 'visor');
    expect(cyberwareIssues(one).length).toBeGreaterThan(0);
    const two = install(install(install(empty, 'cyberolho'), 'cyberolho'), 'visor');
    expect(cyberwareIssues(two)).toEqual([]);
    expect(two.cyberware).toHaveLength(4);
  });

  it('a perda rolada usa metade arredondada para cima quando a peça pede', () => {
    expect(humanityLossFromRoll('1d6/2', 5)).toBe(3);
    expect(humanityLossFromRoll('2d6', 7)).toBe(7);
  });
});

describe('netrunning e evolução', () => {
  it('ações NET por posto e programas que somam', () => {
    expect([0, 3, 4, 7, 10].map(netActions)).toEqual([0, 2, 3, 4, 5]);
    const sheet = acquireItem(
      sheetWith({
        roles: [{ role: 'netrunner', rank: 4 }],
        netrunning: { ...createDefaultCyberpunkSheet().netrunning, deckSlots: 7 },
      }),
      book,
      { kind: 'cp_program', key: 'worm', quantity: 1 },
    );
    expect(interfaceBonus(sheet, 'Backdoor')).toBe(4);
    const [program] = sheet.netrunning.programs;
    const active = {
      ...sheet,
      netrunning: { ...sheet.netrunning, programs: [{ ...program!, active: true }] },
    };
    expect(interfaceBonus(active, 'Backdoor')).toBe(6);
    expect(interfaceBonus(active, 'Zap')).toBe(4);
  });

  it('exige posto 4 no último papel, sem bloquear os papéis anteriores', () => {
    const sheet = sheetWith({
      improvementPoints: 600,
      roles: [
        { role: 'solo', rank: 4 },
        { role: 'nomad', rank: 3 },
      ],
    });
    expect(roleUpgradeIssues(sheet, 'media')).toEqual(['Exige posto 4 em Nômade (atual 3).']);
    expect(improveRole(sheet, 'media')).toBeNull();
    expect(improveRole(sheet, 'solo')?.roles[0]?.rank).toBe(5);
    const ready = improveRole(sheet, 'nomad')!;
    expect(roleUpgradeIssues(ready, 'media')).toEqual([]);
    expect(improveRole(ready, 'media')?.roles.at(-1)).toEqual({ role: 'media', rank: 1 });
    expect(roleUpgradeIssues({ ...ready, improvementPoints: 40 }, 'media')).toEqual([
      'Faltam 20 PM.',
    ]);
  });

  it('não compra uma perícia que exige especialidade sem informá-la', () => {
    const sheet = sheetWith({ improvementPoints: 100, skills: [] });
    expect(improveSkill(sheet, 'science', '  ')).toBeNull();
    expect(improveSkill(sheet, 'science', 'Biologia')?.skills[0]?.level).toBe(1);
  });

  it('gasta PM em perícias, papéis e multiclasse', () => {
    const sheet = sheetWith({
      improvementPoints: 300,
      skills: [{ skill: 'handgun', level: 4, specialty: '' }],
    });
    expect(improveSkill(sheet, 'handgun')).toMatchObject({ improvementPoints: 200 });
    expect(improveSkill(sheet, 'autofire')).toMatchObject({ improvementPoints: 260 });
    expect(improveSkill({ ...sheet, improvementPoints: 99 }, 'handgun')).toBeNull();
    expect(improveRole(sheet, 'solo')).toMatchObject({
      improvementPoints: 0,
      roles: [{ role: 'solo', rank: 5 }],
    });
    expect(improveRole(sheet, 'media')?.roles).toHaveLength(2);
    expect(improveRole({ ...sheet, roles: [{ role: 'solo', rank: 3 }] }, 'media')).toBeNull();
  });
});

describe('criação', () => {
  const rules = parseCyberpunkCampaignRules(null);

  it('Rato de Rua: modelo, pacote e cyberware encaixado', () => {
    let creation = chooseBasis(createCpCreation('rato'), book, { role: 'solo' });
    expect(creationIssues(creation, book, rules).map((issue) => issue.step)).toContain('stats');
    creation = {
      ...creation,
      rows: creation.rows.map(() => 2),
      origin: 'América Central/Sul',
      language: 'Português',
      lifepath: { 'geral-1': 0 },
      picks: { ...creation.picks, weapons: [1] },
      skills: creation.skills.map((item) =>
        item.skill === 'science' ? { ...item, specialty: 'Química' } : item,
      ),
      abilities: {
        ...creation.abilities,
        solo: { ...creation.abilities.solo, initiative: 4 },
      },
    };
    expect(creationIssues(creation, book, rules)).toEqual([]);
    // Origem e idioma só da lista, e a história inteira respondida.
    const messages = (values: Partial<typeof creation>) =>
      creationIssues({ ...creation, ...values }, book, rules).map((issue) => issue.message);
    expect(messages({ origin: 'Marte' })).toContain('A origem cultural precisa ser uma da lista.');
    expect(messages({ language: 'Japonês' })).toContain(
      'O idioma precisa ser um dos falados em América Central/Sul.',
    );
    expect(messages({ lifepath: {} })).toContain('Faltam 1 pergunta da história: Origem.');
    const sheet = cyberpunkSheetSchema.parse(buildCyberpunkSheet(creation, book));
    expect(sheet.stats.emp).toBe(5);
    expect(sheet.humanity.current).toBe(41);
    expect(sheet.weapons).toHaveLength(2);
    expect(sheet.armor.body?.sp).toBe(11);
    expect(sheet.armor.head?.sp).toBe(11);
    expect(sheet.inventory).toContainEqual(
      expect.objectContaining({ name: 'Munição de teste', quantity: 50 }),
    );
    expect(sheet.netrunning.deckSlots).toBe(7);
    expect(sheet.money).toBe(500);
    expect(skillValue(sheet, 'language', 'Português').level).toBe(4);
    expect(cyberpunkNewSheetIssues(sheet, rules)).toEqual([]);
    expect(cyberpunkDefaultResources(sheet)).toMatchObject([
      { key: 'pv', current: 45, max: 45 },
      { key: 'sorte', current: 6, max: 6 },
    ]);
    expect(characterSpeedMeters('cyberpunk-red', sheet)).toBe(10);
  });

  it('Edgerunner: 86 pontos nas perícias do papel, de 2 a 6', () => {
    const creation = chooseBasis(createCpCreation('edgerunner'), book, { role: 'solo' });
    expect(creation.skills.every((item) => item.level === 2)).toBe(true);
    const low = {
      ...creation,
      skills: creation.skills.map((item, index) => (index ? item : { ...item, level: 1 })),
    };
    const messages = creationIssues(low, book, rules).map((issue) => issue.message);
    expect(messages.some((message) => message.includes('pelo menos nível 2'))).toBe(true);
    expect(messages.some((message) => message.includes('pontos de perícia'))).toBe(true);
    expect(skillPointsSpent([{ skill: 'autofire', level: 3, specialty: '' }])).toBe(6);
  });

  it('Pacote Completo: pontos de STAT, verba de moda à parte e troco guardado', () => {
    const creation = {
      ...chooseBasis(createCpCreation('completo'), book, { role: 'solo' }),
      cart: [
        { kind: 'cp_gear' as const, key: 'fashion-chapeu', quantity: 1 },
        { kind: 'cp_cyberware' as const, key: 'brilho', quantity: 1 },
        { kind: 'cp_gear' as const, key: 'ammo-comum', quantity: 2, detail: 'Rifle' },
        { kind: 'cp_gear' as const, key: 'armor-pesada', quantity: 1, detail: 'head' },
      ],
    };
    expect(creationBudget(creation, book)).toEqual({
      total: 2550,
      fashion: 800,
      spent: 220,
      fashionSpent: 800,
      left: 2330,
    });
    const steps = creationIssues(creation, book, rules).map((issue) => issue.step);
    expect(steps).toEqual(expect.arrayContaining(['stats', 'pericias']));
    const sheet = buildCyberpunkSheet(creation, book);
    expect(sheet.money).toBe(2330);
    expect(sheet.armor.head?.name).toBe('Placa');
    expect(sheet.inventory).toContainEqual(
      expect.objectContaining({ name: 'Munição (Rifle)', quantity: 20 }),
    );
    expect(cyberpunkNewSheetIssues(sheet, rules)[0]).toContain('somar 62');
  });

  it('a campanha limita o método, e o lifepath sorteado preenche só o que falta', () => {
    const creation = chooseBasis(createCpCreation('rato'), book, { role: 'solo' });
    const limited = parseCyberpunkCampaignRules({ methods: ['completo'] });
    expect(creationIssues(creation, book, limited)[0]?.step).toBe('metodo');
    const rolled = rollLifepath(creation, book, () => 5);
    expect(rolled.lifepath).toEqual({ 'geral-1': 1 });
    expect(rollLifepath(rolled, book, () => 1).lifepath).toEqual({ 'geral-1': 1 });
    expect(buildCyberpunkSheet(rolled, book).lifepath).toEqual([{ title: 'Origem', text: 'B' }]);
  });

  it('a ficha pronta mostra as perguntas sem resposta e deixa responder', () => {
    const creation = chooseBasis(createCpCreation('rato'), book, { role: 'solo' });
    const sheet = buildCyberpunkSheet(creation, book);
    expect(missingLifepath(sheet, book).map((table) => table.name)).toEqual(['Origem']);
    const answered = answerLifepath(sheet, 'Origem', 'B');
    expect(missingLifepath(answered, book)).toEqual([]);
    expect(answerLifepath(answered, 'Origem', 'A').lifepath).toEqual([
      { title: 'Origem', text: 'A' },
    ]);
  });
});

describe('origem, idioma e Lifepath coerentes', () => {
  const culture = {
    kind: 'cp_lifepath',
    key: 'geral-46-origens-culturais',
    name: 'Origens Culturais',
    data: {
      scope: 'geral',
      order: 46,
      die: 10,
      options: [
        { min: 1, max: 5, text: 'Leste da Ásia · Japonês, Coreano' },
        { min: 6, max: 10, text: 'América do Norte · Inglês, Espanhol' },
      ],
    },
  } as unknown as CpBook['lifepath'][number];
  const cultured: CpBook = { ...book, lifepath: [...book.lifepath, culture] };
  const cultures = cpCultures(cultured.lifepath);

  it('"Limpar tudo" + "Rolar o que falta" mantém a origem escolhida', () => {
    const creation = {
      ...chooseBasis(createCpCreation('rato'), cultured, { role: 'solo' }),
      origin: 'América do Norte',
      language: 'Inglês',
      lifepath: {},
    };
    // O dado daria Leste da Ásia (1), mas a origem já escolhida vale.
    const rolled = rollLifepath(creation, cultured, () => 1);
    expect(rolled.lifepath[culture.key]).toBe(1);
    expect(rolled.origin).toBe('América do Norte');
    expect(
      creationIssues(rolled, cultured, parseCyberpunkCampaignRules({})).map((i) => i.message),
    ).not.toEqual(expect.arrayContaining([expect.stringContaining('origem cultural da história')]));
    // Sem origem, a sorteada vira a origem.
    const fresh = rollLifepath({ ...creation, origin: '', language: '' }, cultured, () => 2);
    expect(fresh.origin).toBe('Leste da Ásia');
    // Resposta escolhida à mão diferente da origem: pendência.
    const wrong = { ...creation, lifepath: { [culture.key]: 0 } };
    expect(
      creationIssues(wrong, cultured, parseCyberpunkCampaignRules({})).map((i) => i.message),
    ).toEqual(expect.arrayContaining([expect.stringContaining('origem cultural da história')]));
  });

  it('trocar a origem não reduz o nível já aprendido no idioma escolhido', () => {
    const sheet = createDefaultCyberpunkSheet();
    const current = {
      ...sheet,
      identity: { ...sheet.identity, origin: 'América do Norte' },
      skills: [
        { skill: 'language', specialty: 'Espanhol', level: 4 },
        { skill: 'language', specialty: 'Coreano', level: 7 },
      ],
    };
    const moved = changeOrigin(current, cultures, 'Leste da Ásia', 'Coreano');
    expect(moved.skills.filter((item) => item.specialty === 'Coreano')).toEqual([
      { skill: 'language', specialty: 'Coreano', level: 7 },
    ]);
  });

  it('trocar a origem na ficha troca o idioma nativo e a resposta da história', () => {
    const creation = {
      ...chooseBasis(createCpCreation('rato'), cultured, { role: 'solo' }),
      origin: 'América do Norte',
      language: 'Espanhol',
      lifepath: { [culture.key]: 1 },
    };
    const sheet = buildCyberpunkSheet(creation, cultured);
    expect(nativeLanguage(sheet, cultures)).toBe('Espanhol');
    expect(originIssues(sheet, cultures)).toEqual([]);
    const moved = changeOrigin(sheet, cultures, 'Leste da Ásia', 'Coreano');
    expect(moved.identity.origin).toBe('Leste da Ásia');
    expect(nativeLanguage(moved, cultures)).toBe('Coreano');
    expect(moved.skills.find((item) => item.specialty === 'Espanhol')).toBeUndefined();
    expect(moved.skills.find((item) => item.specialty === 'Coreano')?.level).toBe(4);
    expect(moved.lifepath.find((item) => item.title === 'Origens Culturais')?.text).toBe(
      'Leste da Ásia · Japonês, Coreano',
    );
    expect(originIssues(moved, cultures)).toEqual([]);
    // O servidor recusa a ficha com a história contando outra origem.
    const forged = { ...moved, identity: { ...moved.identity, origin: 'América do Norte' } };
    expect(originIssues(forged, cultures).join(' ')).toContain(
      'A história diz origem Leste da Ásia',
    );
  });
});
