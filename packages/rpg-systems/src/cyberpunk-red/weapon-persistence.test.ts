import { describe, expect, it } from 'vitest';
import {
  addHandItem,
  afterAttack,
  attackOptionLabel,
  attackOptions,
  buildCpBook,
  buyItem,
  cyberpunkSheetSchema,
  gearSaveError,
  rebaseSheet,
  reloadWeapon,
  setEmbeddedLoaded,
  type CyberpunkSheet,
} from './index';

const pistol = {
  name: 'Pistola',
  key: 'pistola',
  mode: 'ranged',
  skill: 'handgun',
  damage: '2d6',
  magazine: 12,
  magazines: [12, 18, 36],
  loaded: 1,
  ammo: 'Pistola Pesada',
  range: 'pistol',
};

const launcher = {
  ...pistol,
  name: 'Lançador',
  key: 'lancador',
  skill: 'heavy-weapons',
  damage: '6d6',
  magazine: 1,
  magazines: [1],
  ammo: 'Granada',
};

const book = buildCpBook([
  {
    kind: 'cp_gear',
    key: 'pistola',
    name: 'Pistola',
    data: { type: 'weapon', cost: 100, weapon: pistol },
  },
  {
    kind: 'cp_gear',
    key: 'municao',
    name: 'Munição',
    data: { type: 'ammo', cost: 10 },
  },
]);

const make = () =>
  cyberpunkSheetSchema.parse({
    money: 10000,
    weapons: [pistol],
    inventory: [{ name: 'Munição (Pistola Pesada)', type: 'ammo', quantity: 5 }],
  });

const readAgain = (sheet: CyberpunkSheet) =>
  cyberpunkSheetSchema.parse(JSON.parse(JSON.stringify(sheet)));

const emptyGun = (sheet: CyberpunkSheet, index: number) =>
  afterAttack(sheet, attackOptions(sheet, book)[index]!, 1);

const buyGun = (sheet: CyberpunkSheet) =>
  buyItem(() => Promise.resolve([1]), sheet, book, {
    kind: 'cp_gear',
    key: 'pistola',
    quantity: 1,
  });

describe('Armas vazias em mudanças simultâneas', () => {
  it('a compra não desfaz o último tiro dado com a confirmação aberta', async () => {
    const open = make();
    const bought = await buyGun(open);
    const current = readAgain(emptyGun(open, 0));
    const next = rebaseSheet(open, bought!.sheet, current);
    expect(next.weapons.map((weapon) => weapon.loaded)).toEqual([0, 12]);
    expect(next.weapons[0]).toEqual(current.weapons[0]);
    expect(next.money).toBe(9900);
    expect(gearSaveError(open, current, next)).toBeNull();
  });

  it('preserva a arma vazia que entrou por outra tela durante a compra', async () => {
    const open = make();
    const bought = await buyGun(open);
    const current = cyberpunkSheetSchema.parse({
      ...open,
      weapons: [...open.weapons, { ...launcher, loaded: 0 }],
    });
    const next = readAgain(rebaseSheet(open, bought!.sheet, current));
    expect(next.weapons.map((weapon) => weapon.name)).toEqual(['Pistola', 'Lançador', 'Pistola']);
    expect(next.weapons[1]?.loaded).toBe(0);
    expect(attackOptionLabel(attackOptions(next)[1]!)).toContain('sem munição');
    expect(gearSaveError(open, current, next)).toBeNull();
  });

  it('duas compras da mesma arma mantêm as duas cópias', async () => {
    const open = cyberpunkSheetSchema.parse({ money: 1000 });
    const first = await buyGun(open);
    const second = await buyGun(open);
    const next = rebaseSheet(open, second!.sheet, first!.sheet);
    expect(next.weapons).toHaveLength(2);
    expect(next.money).toBe(800);
  });

  it('uma compra não devolve a arma apagada à mão em outra tela', async () => {
    const open = emptyGun(make(), 0);
    const bought = await buyGun(open);
    const current = { ...open, weapons: [] };
    const next = rebaseSheet(open, bought!.sheet, current);
    expect(next.weapons).toHaveLength(1);
    expect(next.weapons[0]?.loaded).toBe(12);
    expect(gearSaveError(open, current, next)).toBeNull();
  });

  it('a recarga não apaga a arma acrescentada depois da escolha', () => {
    const open = emptyGun(make(), 0);
    const reload = reloadWeapon(open, 0);
    const current = cyberpunkSheetSchema.parse({
      ...open,
      weapons: [...open.weapons, { ...launcher, loaded: 0 }],
    });
    const next = rebaseSheet(open, reload.sheet, current);
    expect(next.weapons.map((weapon) => weapon.loaded)).toEqual([5, 0]);
    expect(next.inventory[0]?.quantity).toBe(0);
    expect(reloadWeapon(current, 0).sheet).toEqual(next);
  });

  it('recusa apagar outra arma quando a posição antiga passou a apontar para ela', () => {
    const open = cyberpunkSheetSchema.parse({
      weapons: [pistol, { ...launcher, loaded: 0 }],
    });
    const current = { ...open, weapons: open.weapons.slice(1) };
    const wrong = { ...current, weapons: current.weapons.slice(1) };
    expect(gearSaveError(open, current, wrong)).toContain('lista de armas mudou');
    expect(gearSaveError(current, current, wrong)).toBeNull();
  });

  it('recusa apagar outro item quando o inventário mudou de posição', () => {
    const open = cyberpunkSheetSchema.parse({
      inventory: [
        { name: 'Kit', type: 'gear' },
        { name: 'Granada', type: 'ammo' },
      ],
    });
    const current = { ...open, inventory: open.inventory.slice(1) };
    const wrong = { ...current, inventory: [] };
    expect(gearSaveError(open, current, wrong)).toContain('inventário mudou');
    expect(gearSaveError(current, current, wrong)).toBeNull();
  });
});

describe('Munição, conversão e limites da ficha', () => {
  it('a última granada deixa o lançador vazio e selecionável', () => {
    const start = cyberpunkSheetSchema.parse({
      weapons: [pistol, launcher],
      inventory: [{ name: 'Munição (Granada)', type: 'ammo', quantity: 1 }],
    });
    const empty = readAgain(emptyGun(start, 1));
    expect(empty.weapons).toHaveLength(2);
    expect(empty.weapons[1]?.loaded).toBe(0);
    expect(attackOptionLabel(attackOptions(empty)[1]!)).toContain('sem munição');
    const reload = reloadWeapon(empty, 1);
    expect(reload.message).toBeNull();
    expect(reload.sheet.inventory[0]?.quantity).toBe(0);
    const spent = readAgain(emptyGun(reload.sheet, 1));
    expect(reloadWeapon(spent, 1).message).toBeTruthy();
    expect(spent.weapons).toEqual(empty.weapons);
  });

  it('o lançador embutido continua nos ataques depois do disparo único', () => {
    const start = cyberpunkSheetSchema.parse({
      cyberware: [
        {
          id: 'c1',
          key: 'lancador-de-granadas-embutido',
          name: 'Lançador embutido',
          weapon: launcher,
          active: true,
        },
      ],
    });
    const option = attackOptions(start)[0]!;
    const empty = readAgain(afterAttack(start, option, 1));
    const kept = attackOptions(empty).find((item) => item.id === option.id)!;
    expect(kept.source).toBe('cyberware');
    expect(kept.weapon.loaded).toBe(0);
    expect(attackOptionLabel(kept)).toContain('sem munição');
    const again = setEmbeddedLoaded(empty, option.id, true);
    expect(attackOptions(again)[0]?.weapon.loaded).toBe(1);
  });

  it('mudar o carregador e comprar munição não retiram a arma vazia', async () => {
    const empty = emptyGun(make(), 0);
    const changed = {
      ...empty,
      weapons: empty.weapons.map((weapon) => ({
        ...weapon,
        magazine: 18,
        loaded: Math.min(weapon.loaded, 18),
      })),
    };
    const bought = await buyItem(() => Promise.resolve([1]), changed, book, {
      kind: 'cp_gear',
      key: 'municao',
      quantity: 1,
      detail: 'Pistola Pesada',
    });
    const next = readAgain(bought!.sheet);
    expect(next.weapons).toEqual(changed.weapons);
    expect(next.weapons[0]).toMatchObject({ magazine: 18, loaded: 0 });
    expect(next.inventory[0]?.quantity).toBe(15);
    expect(attackOptionLabel(attackOptions(next)[0]!)).toContain('sem munição');
  });

  it('adicionar uma arma à mão mantém a anterior mesmo vazia', () => {
    const empty = emptyGun(make(), 0);
    const added = addHandItem(empty, book, {
      key: 'pistola',
      quantity: 1,
      notes: 'Reserva',
    });
    expect(added?.place).toBe('armas');
    expect(added?.sheet.weapons[0]).toEqual(empty.weapons[0]);
    expect(added?.sheet.weapons[1]?.notes).toBe('Reserva');
  });

  it('a conversão de veículos mantém armas e pilhas de munição zeradas', () => {
    const empty = emptyGun(make(), 0);
    const converted = cyberpunkSheetSchema.parse({
      ...empty,
      inventory: [
        { name: 'Moto', type: 'vehicle', quantity: 1 },
        { name: 'Granada', type: 'ammo', quantity: 0 },
      ],
    });
    expect(converted.vehicles).toHaveLength(1);
    expect(converted.inventory).toHaveLength(1);
    expect(converted.inventory[0]?.quantity).toBe(0);
    expect(converted.weapons).toEqual(empty.weapons);
    expect(readAgain(converted).weapons).toEqual(empty.weapons);
  });

  it('recusa a compra acima de 40 armas antes de salvar ou cobrar', async () => {
    const full = cyberpunkSheetSchema.parse({
      money: 10000,
      weapons: Array.from({ length: 40 }, () => ({ ...pistol, loaded: 0 })),
    });
    const bought = await buyGun(full);
    const next = rebaseSheet(full, bought!.sheet, full);
    expect(gearSaveError(full, full, next)).toContain('40 armas');
    expect(cyberpunkSheetSchema.safeParse(next).success).toBe(false);
    expect(full.weapons).toHaveLength(40);
    expect(full.money).toBe(10000);
    expect(attackOptions(full).filter((item) => item.source === 'arma')).toHaveLength(40);
  });

  it('recusa o inventário acima de 200 entradas sem cortar a lista', () => {
    const full = cyberpunkSheetSchema.parse({
      weapons: [{ ...pistol, loaded: 0 }],
      inventory: Array.from({ length: 200 }, (_, index) => ({ name: `Item ${index}` })),
    });
    const next = { ...full, inventory: [...full.inventory, full.inventory[0]!] };
    expect(gearSaveError(full, full, next)).toContain('200 itens');
    expect(cyberpunkSheetSchema.safeParse(next).success).toBe(false);
    expect(readAgain(full).weapons[0]?.loaded).toBe(0);
  });
});
