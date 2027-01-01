import { describe, expect, it } from 'vitest';
import { buildCpBook, type CpBook } from './books/pack';
import {
  CP_DECK_ITEM,
  acquireItem,
  addHandItem,
  currentDeck,
  deckOverflow,
  lineCost,
  ownedDecks,
  programPurchaseWarnings,
  purchaseDetail,
  saveDeckChoice,
  switchDeck,
} from './creation';
import { deckSlotsUsed } from './play';
import { gearSaveError } from './rebase';
import { deckLoad, interfaceBonus } from './rules';
import { CP_NET_ACTIONS, CP_ROLES } from './data';
import {
  cpNetActionHelp,
  cpProgramHelp,
  interfaceEvolution,
  inventorySummary,
  looseRoleNotes,
  nextRankText,
  programInfo,
  roleNoteFields,
  roleNotesText,
  setLooseRoleNotes,
  setRoleNote,
} from './help';
import { cyberpunkSheetSchema, type CyberpunkSheet } from './sheet';

const weapon = {
  mode: 'ranged',
  skill: 'handgun',
  damage: '2d6',
  magazine: 12,
  ammo: 'Pistola Média',
  range: 'pistol',
};
const gear = (key: string, name: string, type: string, data: object = {}) => ({
  kind: 'cp_gear',
  key,
  name,
  data: { type, cost: 100, ...data },
});
const program = (key: string, name: string, cls: string, data: object = {}) => ({
  kind: 'cp_program',
  key,
  name,
  data: { class: cls, cost: 50, ...data },
});
const book: CpBook = buildCpBook([
  gear(CP_DECK_ITEM, 'Cyberdeck', 'gear', { cost: 500, text: 'Teste.' }),
  gear('weapon-a', 'Arma A', 'weapon', { weapon }),
  gear('armor-leve', 'Colete', 'armor', { armor: { sp: 11, penalty: 0, hp: 0 } }),
  gear('ammo-comum', 'Munição', 'ammo', { cost: 10 }),
  gear('gear-corda', 'Corda', 'gear', { cost: 20 }),
  gear('vehicle-x', 'Carro', 'vehicle'),
  program('sword', 'Sword', 'Antipessoal Ataque', { atk: 1 }),
  program('armor', 'Armor', 'Defensor', { rez: 7 }),
  program('worm', 'Worm', 'Booster', { rez: 7 }),
] as never);
const sheetOf = (changes: object = {}): CyberpunkSheet => cyberpunkSheetSchema.parse(changes);
const buy = (sheet: CyberpunkSheet, detail?: string) =>
  acquireItem(sheet, book, {
    kind: 'cp_gear',
    key: CP_DECK_ITEM,
    quantity: 1,
    ...(detail ? { detail } : {}),
  });
const withPrograms = (sheet: CyberpunkSheet, key: string, quantity: number) =>
  acquireItem(sheet, book, { kind: 'cp_program', key, quantity });

describe('cyberdeck: slots pelo modelo', () => {
  it('vende os três modelos com o preço da categoria do livro', () => {
    const line = (detail?: string) =>
      lineCost(book, {
        kind: 'cp_gear',
        key: CP_DECK_ITEM,
        quantity: 1,
        ...(detail ? { detail } : {}),
      });
    expect([line(), line('ruim'), line('padrao'), line('excelente')]).toEqual([
      500, 100, 500, 1000,
    ]);
    const options = purchaseDetail(book, { kind: 'cp_gear', key: CP_DECK_ITEM })!.options;
    expect(options.map((item) => item.value)).toEqual(['padrao', 'ruim', 'excelente']);
  });
  it('o primeiro deck entra em uso; o segundo vai para o inventário e troca os slots', () => {
    let sheet = buy(sheetOf());
    expect(sheet.netrunning).toMatchObject({ deckKey: CP_DECK_ITEM, deckSlots: 7 });
    expect(sheet.inventory).toEqual([]);
    sheet = buy(sheet, 'excelente');
    expect(sheet.netrunning.deckSlots).toBe(7);
    expect(ownedDecks(sheet).map((deck) => [deck.slots, deck.place])).toEqual([
      [7, 'uso'],
      [9, 'inventario'],
    ]);
    sheet = switchDeck(sheet, 'gear-cyberdeck-excelente');
    expect(sheet.netrunning).toMatchObject({ deckSlots: 9, deckName: 'Cyberdeck (excelente)' });
    expect(sheet.inventory.map((item) => item.key)).toEqual([CP_DECK_ITEM]);
    sheet = switchDeck(sheet, CP_DECK_ITEM);
    expect(sheet.netrunning.deckSlots).toBe(7);
    expect(sheet.inventory.map((item) => item.key)).toEqual(['gear-cyberdeck-excelente']);
    expect(cyberpunkSheetSchema.parse(sheet)).toEqual(sheet);
  });
  it('ficha antiga, sem a chave, continua com o nome e os slots', () => {
    const old = sheetOf({ netrunning: { deckName: 'Cyberdeck', deckSlots: 7 } });
    expect(currentDeck(old)).toEqual({ key: CP_DECK_ITEM, name: 'Cyberdeck', slots: 7 });
    let custom = buy(sheetOf({ netrunning: { deckName: 'Trambolho', deckSlots: 12 } }));
    expect(currentDeck(custom)).toMatchObject({ name: 'Trambolho', slots: 12 });
    custom = switchDeck(custom, CP_DECK_ITEM);
    expect(custom.netrunning.deckSlots).toBe(7);
    custom = switchDeck(custom, 'gear-cyberdeck-antigo-12');
    expect(custom.netrunning).toMatchObject({ deckName: 'Trambolho', deckSlots: 12 });
  });
  it('o deck do cyberbraço não vai para o inventário nem se duplica', () => {
    const sheet = sheetOf({
      netrunning: { deckName: 'Cyberdeck', deckKey: 'cyberdeck', deckSlots: 7 },
      cyberware: [{ id: 'c1', key: 'cyberdeck', name: 'Cyberdeck' }],
      inventory: [{ name: 'Cyberdeck (excelente)', key: 'gear-cyberdeck-excelente' }],
    });
    const next = switchDeck(sheet, 'gear-cyberdeck-excelente');
    expect(next.inventory).toEqual([]);
    expect(ownedDecks(next).map((deck) => deck.place)).toEqual(['uso', 'implante']);
    expect(switchDeck(next, 'cyberdeck').netrunning.deckSlots).toBe(7);
  });
  it('avisa quando os programas não cabem e não apaga nenhum', () => {
    let sheet = withPrograms(buy(buy(sheetOf()), 'ruim'), 'sword', 6);
    expect(deckOverflow(sheet)).toBe('');
    sheet = switchDeck(sheet, 'gear-cyberdeck-ruim');
    expect(sheet.netrunning.programs).toHaveLength(6);
    expect(deckOverflow(sheet)).toContain('6 slots e este deck tem 5');
  });
});

describe('troca de deck na fila da ficha', () => {
  const poor = 'gear-cyberdeck-ruim';

  it('captura a escolha antes de o seletor voltar ao valor anterior', async () => {
    let stored = buy(buy(sheetOf()), 'ruim');
    const field = { value: poor };
    const pending = saveDeckChoice(
      field.value,
      async (change) => {
        await Promise.resolve();
        const next = change(stored);
        expect(gearSaveError(stored, stored, next)).toBeNull();
        stored = cyberpunkSheetSchema.parse(JSON.parse(JSON.stringify(next)));
        return true;
      },
      () => stored,
    );
    field.value = CP_DECK_ITEM;
    expect(await pending).toMatchObject({ tone: 'success' });
    expect(currentDeck(stored)).toMatchObject({ key: poor, slots: 5 });
    expect(stored.inventory.map((item) => item.key)).toEqual([CP_DECK_ITEM]);
  });

  it('não confirma uma gravação que manteve o modelo anterior', async () => {
    const stored = buy(buy(sheetOf()), 'ruim');
    expect(
      await saveDeckChoice(
        poor,
        () => Promise.resolve(true),
        () => stored,
      ),
    ).toMatchObject({
      tone: 'warning',
    });
    expect(
      await saveDeckChoice(
        poor,
        () => Promise.resolve(false),
        () => stored,
      ),
    ).toBeNull();
  });

  it('avisa se o deck sumiu enquanto a ação esperava na fila', async () => {
    let stored = buy(buy(sheetOf()), 'ruim');
    const result = await saveDeckChoice(
      poor,
      (change) => {
        stored = change({ ...stored, inventory: [] });
        return Promise.resolve(true);
      },
      () => stored,
    );
    expect(result?.tone).toBe('warning');
    expect(currentDeck(stored)?.slots).toBe(7);
  });

  it('reaplica a escolha sobre a ficha atual, preservando o dinheiro recebido', async () => {
    let stored = buy(buy(sheetOf()), 'ruim');
    const result = await saveDeckChoice(
      poor,
      (change) => {
        const first = change(stored);
        expect(first.netrunning.deckSlots).toBe(5);
        stored = change({ ...stored, money: 1250 });
        return Promise.resolve(true);
      },
      () => stored,
    );
    expect(result?.tone).toBe('success');
    expect(stored.money).toBe(1250);
    expect(stored.inventory).toHaveLength(1);
    expect(currentDeck(stored)?.slots).toBe(5);
  });

  it('guarda o programa excedente sem bônus e reinstala ao voltar ao deck maior', () => {
    const base = buy(buy(sheetOf({ roles: [{ role: 'netrunner', rank: 4 }] })), 'ruim');
    const sheet = withPrograms(withPrograms(base, 'sword', 5), 'worm', 1);
    const original = {
      ...sheet,
      netrunning: {
        ...sheet.netrunning,
        programs: sheet.netrunning.programs.map((item) => ({
          ...item,
          active: item.key === 'worm',
        })),
      },
    };
    expect(interfaceBonus(original, 'Backdoor')).toBe(6);
    const small = cyberpunkSheetSchema.parse(switchDeck(original, poor));
    expect(deckSlotsUsed(small)).toBe(5);
    expect(deckLoad(small).installed).toEqual([true, true, true, true, true, false]);
    expect(small.netrunning.programs[5]).toMatchObject({ key: 'worm', active: false, rez: 7 });
    expect(interfaceBonus(small, 'Backdoor')).toBe(4);
    expect(deckOverflow(small)).toContain('Worm');
    const restored = cyberpunkSheetSchema.parse(switchDeck(small, CP_DECK_ITEM));
    expect(deckSlotsUsed(restored)).toBe(6);
    expect(deckOverflow(restored)).toBe('');
    expect(restored.netrunning.programs).toHaveLength(6);
    expect(restored.netrunning.programs[5]?.active).toBe(false);
  });

  it('aproveita um espaço livre quando o programa anterior ocupa dois', () => {
    const sheet = sheetOf({
      netrunning: {
        deckSlots: 5,
        programs: [
          { name: 'A', slots: 4 },
          { name: 'B', slots: 2 },
          { name: 'C', slots: 1 },
        ],
      },
    });
    expect(deckLoad(sheet)).toEqual({ used: 5, installed: [true, false, true] });
    expect(deckOverflow(sheet)).toContain('Em reserva: B.');
  });

  it('não soma uma compra a um item diferente com o mesmo nome', () => {
    const sheet = buy(
      buy(sheetOf({ inventory: [{ key: 'outro', name: 'Cyberdeck (má qualidade)' }] })),
      'ruim',
    );
    expect(sheet.inventory.map((item) => item.key)).toEqual(['outro', poor]);
    expect(switchDeck(sheet, poor).netrunning.deckSlots).toBe(5);
  });

  it('reconhece o modelo antigo sem chave pelo nome exato', () => {
    const sheet = buy(sheetOf({ inventory: [{ name: 'Cyberdeck (má qualidade)' }] }));
    expect(switchDeck(sheet, poor).netrunning.deckSlots).toBe(5);
  });
});

describe('programas', () => {
  const line = (key: string) => ({ kind: 'cp_program' as const, key, quantity: 1 });
  it('não conta programas em reserva como espaços ocupados na compra', () => {
    const sheet = sheetOf({
      netrunning: {
        deckSlots: 5,
        programs: [
          { name: 'A', slots: 4 },
          { name: 'B', slots: 2 },
        ],
      },
    });
    expect(deckLoad(sheet).used).toBe(4);
    expect(programPurchaseWarnings(sheet, book, line('sword'))).toEqual([]);
    const next = withPrograms(sheet, 'sword', 1);
    expect(deckLoad(next)).toEqual({ used: 5, installed: [true, false, true] });
    expect(programPurchaseWarnings(next, book, line('worm')).join(' ')).toContain('reserva');
  });

  it('avisa programa repetido, falta de espaço e falta de deck', () => {
    const sheet = buy(sheetOf());
    expect(programPurchaseWarnings(sheet, book, line('sword'))).toEqual([]);
    expect(programPurchaseWarnings(sheetOf(), book, line('sword'))[0]).toContain('cyberdeck');
    const two = withPrograms(sheet, 'sword', 2);
    expect(programPurchaseWarnings(two, book, line('sword'))[0]).toContain('2 cópias de Sword');
    expect(
      programPurchaseWarnings(withPrograms(sheet, 'worm', 7), book, line('sword'))[0],
    ).toContain('8 slots');
  });
  it('explica cada ação de Interface e cada tipo de programa', () => {
    for (const action of CP_NET_ACTIONS) expect(cpNetActionHelp[action].text).not.toBe('');
    for (const text of Object.values(cpProgramHelp)) expect(text.length).toBeLessThan(140);
    const sword = programInfo({ key: 'sword', class: 'Antipessoal Ataque', text: '' });
    expect(sword).toMatchObject({ kind: 'ataque', label: 'Ataque contra programas' });
    expect(sword.activate).toContain('1 Ação NET');
    expect(programInfo({ key: 'asp', class: 'Antipessoal Black ICE', text: 'x' })).toMatchObject({
      kind: 'ice',
      text: 'x',
    });
  });
  it('diz o que sobe com o posto, quando e por quanto', () => {
    const at = (rank: number) =>
      interfaceEvolution(sheetOf({ roles: [{ role: 'netrunner', rank }] }));
    expect(at(4).steps.map((step) => step.actions)).toEqual([2, 3, 4, 5]);
    expect(at(4).steps.findIndex((step) => step.current)).toBe(1);
    expect(at(4).next).toContain('300 Pontos de Melhoria');
    expect(at(4).next).not.toContain('Ações NET');
    expect(at(6).next).toContain('4 Ações NET');
    expect(at(10).next).toContain('máximo');
    expect(nextRankText(sheetOf(), 'solo')).toContain('5, por 300');
  });
});

describe('item à mão', () => {
  const add = (sheet: CyberpunkSheet, key: string, quantity = 1, detail = '', notes = '') =>
    addHandItem(sheet, book, { key, quantity, detail, notes });
  it('põe o item no lugar certo sem cobrar', () => {
    const sheet = sheetOf({ money: 100 });
    const rope = add(sheet, 'gear-corda', 2, '', 'do Rico')!;
    expect(rope.place).toBe('inventario');
    expect(rope.sheet.money).toBe(100);
    expect(rope.sheet.inventory).toMatchObject([{ name: 'Corda', quantity: 2, notes: 'do Rico' }]);
    // A nota de outro item não muda, e somar quantidade sem nota guarda a que havia.
    const more = add(rope.sheet, 'gear-corda', 1)!;
    expect(more.sheet.inventory).toMatchObject([{ quantity: 3, notes: 'do Rico' }]);
    expect(add(sheet, 'weapon-a', 1, '', 'nota')!.sheet.weapons[0]!.notes).toBe('nota');
    expect(add(sheet, 'armor-leve', 1, 'head')).toMatchObject({ place: 'armadura' });
    expect(add(sheet, CP_DECK_ITEM, 1, 'excelente')!.sheet.netrunning.deckSlots).toBe(9);
  });
  it('conta munição por bala e recusa o que não serve', () => {
    const ammo = add(sheetOf(), 'ammo-comum', 7, 'Rifle')!;
    expect(ammo.sheet.inventory).toMatchObject([{ name: 'Munição (Rifle)', quantity: 7 }]);
    expect(add(sheetOf(), 'nada')).toBeNull();
    expect(add(sheetOf(), 'vehicle-x')).toBeNull();
    expect(add(sheetOf(), 'gear-corda', 0)).toBeNull();
    expect(add(sheetOf(), 'weapon-a', 41)).toBeNull();
  });
  it('resume o inventário', () => {
    expect(inventorySummary(sheetOf())).toBe('Inventário vazio.');
    expect(
      inventorySummary(sheetOf({ inventory: [{ name: 'a', quantity: 3 }, { name: 'b' }] })),
    ).toBe('4 unidades de 2 itens diferentes.');
  });
});

describe('anotações do papel', () => {
  const saved = `${roleNotesText('nomad', { vehicle: 'Picape', clan: 'Aldecaldo' })}\nDevo um favor`;
  it('mostra só os campos do papel e guarda o resto', () => {
    expect(roleNoteFields('netrunner', saved)).toEqual([]);
    expect(roleNoteFields('nomad', saved).map((field) => field.value)).toEqual([
      'Picape',
      'Aldecaldo',
    ]);
    expect(looseRoleNotes(saved)).toBe('Devo um favor');
    const both = setRoleNote(saved, 'Sua equipe', 'Kenji\nAna');
    expect(roleNoteFields('exec', both)[1]!.value).toBe('Kenji Ana');
    expect(roleNoteFields('nomad', both)[0]!.value).toBe('Picape');
    expect(setLooseRoleNotes(both, '')).not.toContain('favor');
    expect(setLooseRoleNotes(both, '')).toContain('Picape');
    expect(roleNoteFields('nomad', setRoleNote(both, 'Seu veículo', ''))[0]!.value).toBe('');
  });
  it('o rótulo de um papel não se repete em outro', () => {
    const labels = CP_ROLES.flatMap((role) => roleNoteFields(role, '').map((item) => item.label));
    expect(new Set(labels).size).toBe(labels.length);
  });
});
