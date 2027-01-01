import { describe, expect, it } from 'vitest';
import { acquireItem } from './creation';
import { computeCyberpunkDerived, humanityMax } from './rules';
import { cyberpunkSheetSchema, type CyberpunkSheet } from './sheet';
import { revertBody, transferBody } from './vessel';

const make = (data: unknown): CyberpunkSheet => cyberpunkSheetSchema.parse(data);
const weapon = (name: string, host = '') => ({
  name,
  host,
  mode: 'ranged',
  skill: 'handgun',
  damage: '2d6',
});
const player = make({
  identity: { backstory: 'Cresci em Santo Domingo' },
  stats: { int: 8, ref: 3, dex: 3, tech: 6, cool: 7, will: 6, luck: 5, move: 4, body: 3, emp: 7 },
  skills: [
    { skill: 'perception', level: 6 },
    { skill: 'handgun', level: 2 },
  ],
  humanity: { current: 31, permanentLoss: 4 },
  cyberware: [{ id: 'p1', name: 'Olho', humanityLost: 7 }],
  weapons: [weapon('Pistola'), weapon('Lâmina velha', 'p1')],
  armor: { body: { name: 'Couro', sp: 4, maxSp: 4 } },
  money: 900,
  vehicles: [{ id: 'v1', name: 'Moto' }],
});
const body = make({
  identity: { backstory: 'Soldado de aluguel' },
  stats: { int: 2, ref: 8, dex: 7, tech: 2, cool: 2, will: 2, luck: 2, move: 7, body: 10, emp: 2 },
  skills: [
    { skill: 'perception', level: 1 },
    { skill: 'handgun', level: 7 },
  ],
  humanity: { current: 3 },
  cyberware: [{ id: 'b1', name: 'Cyberbraço', group: 'borgware', humanityLost: 14 }],
  weapons: [weapon('Fuzil'), weapon('Garras', 'b1')],
  armor: { body: { name: 'Kevlar', sp: 7, maxSp: 7 } },
  injuries: [{ name: 'Costela quebrada' }],
  money: 5,
});

describe('transferência de corpo', () => {
  const swapped = transferBody(
    player,
    { name: 'Receptáculo', sheet: body, hp: { current: 30, max: 40 } },
    { at: 'agora' },
  );
  it('recusa a troca e a volta quando uma arma teria de ser apagada', () => {
    const full = make({
      ...player,
      weapons: Array.from({ length: 40 }, (_, index) => weapon(`Arma ${index}`)),
    });
    expect(() => transferBody(full, { name: 'Corpo', sheet: body, hp: null })).toThrow(/41 armas/);
    expect(() => revertBody(full, { sheet: player, hp: null })).toThrow(/41 armas/);
    expect(full.weapons).toHaveLength(40);
    expect(body.weapons).toHaveLength(2);
  });

  it('recusa a troca quando as perícias ultrapassam o limite', () => {
    const full = make({
      ...player,
      skills: Array.from({ length: 120 }, (_, index) => ({
        skill: 'science',
        specialty: `Área ${index}`,
        level: 1,
      })),
    });
    expect(() => transferBody(full, { name: 'Corpo', sheet: body, hp: null })).toThrow(
      /121 perícias/,
    );
    expect(full.skills).toHaveLength(120);
  });

  it('mente do jogador, corpo do receptáculo', () => {
    const { sheet } = swapped;
    expect(sheet.stats).toEqual({
      ...player.stats,
      ref: 8,
      dex: 7,
      move: 7,
      body: 10,
    });
    expect(sheet.skills.map(({ skill, level }) => [skill, level])).toEqual([
      ['perception', 6],
      ['handgun', 7],
    ]);
    expect(sheet.identity).toEqual(player.identity);
    expect(sheet).toMatchObject({ money: 900, vehicles: [{ name: 'Moto' }] });
    expect(sheet.armor.body?.name).toBe('Kevlar');
    expect(sheet.cyberware.map((piece) => piece.name)).toEqual(['Cyberbraço']);
    expect(sheet.weapons.map((item) => item.name)).toEqual(['Pistola', 'Garras']);
    expect(sheet.injuries).toHaveLength(1);
  });
  it('Humanidade pela EMP do jogador; o cromo do corpo não baixa o limite', () => {
    expect(humanityMax(player)).toBe(64);
    expect(humanityMax(swapped.sheet)).toBe(66);
    expect(swapped.sheet.humanity.current).toBe(66);
    const wider = transferBody(
      player,
      { name: 'R', sheet: body, hp: null },
      { humanityBonus: 20 },
    ).sheet;
    expect(humanityMax(wider)).toBe(86);
    // O limite maior não aumenta a EMP além da do jogador.
    expect(computeCyberpunkDerived(wider).stats.emp).toBe(7);
  });
  it('o corpo chega com os ferimentos que tinha', () => {
    const max = computeCyberpunkDerived(swapped.sheet).maxHp;
    expect(swapped.hp).toEqual({ max, current: max - 10 });
  });
  it('desfazer devolve o corpo e mantém o que a mente viveu', () => {
    const lived = {
      ...swapped.sheet,
      money: 100,
      skills: swapped.sheet.skills.map((entry) => ({ ...entry, level: 9 })),
      humanity: { ...swapped.sheet.humanity, current: 60 },
    };
    const back = revertBody(lived, { sheet: player, hp: { current: 20, max: 35 } }, 'depois');
    expect(back.sheet.stats).toEqual(player.stats);
    expect(back.sheet.cyberware).toEqual(player.cyberware);
    expect(back.sheet.weapons.map((item) => item.name)).toEqual(['Pistola', 'Lâmina velha']);
    expect(back.sheet.skills.map(({ level }) => level)).toEqual([9, 2]);
    expect(back.sheet).toMatchObject({ money: 100, vessel: null });
    // Tinha 31 e perdeu 6 no outro corpo.
    expect(back.sheet.humanity.current).toBe(25);
    expect(back.hp.max - back.hp.current).toBe(15);
  });
});

describe('veículos', () => {
  it('o comprado antes sai do inventário, um por unidade e sempre com o mesmo id', () => {
    const old = {
      inventory: [
        { name: 'Moto', key: 'moto', type: 'vehicle', quantity: 2, cost: 5000, notes: 'preta' },
        { name: 'Corda' },
      ],
    };
    const sheet = make(old);
    expect(sheet.inventory.map((item) => item.name)).toEqual(['Corda']);
    expect(sheet.vehicles).toMatchObject([
      { id: 'inv-moto-1', name: 'Moto', notes: 'preta', cost: 5000 },
      { id: 'inv-moto-2' },
    ]);
    expect(make(old)).toEqual(sheet);
    expect(make(sheet)).toEqual(sheet);
  });
  it('a compra vai para a aba Veículos', () => {
    const book = {
      cyberware: [],
      programs: [],
      gear: [{ key: 'moto', name: 'Moto', data: { type: 'vehicle', cost: 20000, text: 'Rápida' } }],
    } as never;
    const sheet = acquireItem(make({}), book, { kind: 'cp_gear', key: 'moto', quantity: 1 });
    expect(sheet.inventory).toEqual([]);
    expect(sheet.vehicles).toMatchObject([{ name: 'Moto', cost: 20000, notes: 'Rápida' }]);
  });
  it('caminho de foto estranho é ignorado', () => {
    const vehicles = [{ id: 'a', name: 'Van', image: 'campaigns/x/cover/a.png' }];
    expect(make({ vehicles }).vehicles[0]?.image).toBe('');
  });
});
