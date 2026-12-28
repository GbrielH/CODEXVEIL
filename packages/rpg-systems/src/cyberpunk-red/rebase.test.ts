import { describe, expect, it } from 'vitest';
import { rebaseSheet } from './rebase';

const base = {
  money: 1000,
  humanity: { current: 40, max: 50 },
  vehicles: [
    { id: 'a', name: 'Jetski', nickname: '' },
    { id: 'b', name: 'Iate', nickname: '' },
  ],
  notes: '',
};

describe('rebaseSheet', () => {
  it('sem mudança no meio, fica o resultado da ação', () => {
    const after = { ...base, money: 700 };
    expect(rebaseSheet(base, after, base)).toEqual(after);
  });

  it('a compra não apaga o apelido nem o gasto feitos enquanto a confirmação estava aberta', () => {
    const after = {
      ...base,
      money: 700,
      vehicles: [...base.vehicles, { id: 'c', name: 'Moto', nickname: '' }],
    };
    const current = {
      ...base,
      money: 900,
      notes: 'nova',
      vehicles: [{ ...base.vehicles[0]!, nickname: 'Peixe' }, base.vehicles[1]!],
    };
    expect(rebaseSheet(base, after, current)).toEqual({
      ...base,
      money: 600,
      notes: 'nova',
      vehicles: [
        { id: 'a', name: 'Jetski', nickname: 'Peixe' },
        { id: 'b', name: 'Iate', nickname: '' },
        { id: 'c', name: 'Moto', nickname: '' },
      ],
    });
  });

  it('a compra não apaga a munição gasta no inventário, que não tem id', () => {
    const ammo = { type: 'ammo', key: 'basica', name: 'Munição', quantity: 20 };
    const kit = { type: 'gear', key: 'kit', name: 'Kit médico', quantity: 1 };
    const before = { money: 100, inventory: [ammo] };
    const after = { money: 50, inventory: [ammo, kit] };
    const current = { money: 100, inventory: [{ ...ammo, quantity: 12 }] };
    expect(rebaseSheet(before, after, current)).toEqual({
      money: 50,
      inventory: [{ ...ammo, quantity: 12 }, kit],
    });
    // O mesmo kit chegou por outro lado enquanto a compra esperava: ficam os dois.
    expect(rebaseSheet(before, after, { money: 100, inventory: [ammo, kit] })).toEqual({
      money: 50,
      inventory: [ammo, { ...kit, quantity: 2 }],
    });
  });

  it('o que saiu de um lado não volta pelo outro', () => {
    const after = { ...base, humanity: { current: 38, max: 48 }, vehicles: [base.vehicles[0]!] };
    const current = { ...base, humanity: { current: 35, max: 50 }, vehicles: [base.vehicles[1]!] };
    expect(rebaseSheet(base, after, current)).toEqual({
      ...base,
      humanity: { current: 33, max: 48 },
      vehicles: [],
    });
  });
});
