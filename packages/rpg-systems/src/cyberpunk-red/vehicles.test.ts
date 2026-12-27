import { describe, expect, it } from 'vitest';
import { createDefaultCyberpunkSheet, parseCyberpunkSheet } from './sheet';
import { lineCost, purchaseDetail } from './creation';
import { vehicleRoomRule, vehicleRooms } from './help';
import { buyItem } from './play';
import type { CpBook } from './books/pack';
import { CP_PLATE } from './vehicle-plate';
import { CP_PLATE_COST, changePlate, newVehicle, updateVehicle } from './vehicles';

const withCar = (money: number) => ({
  ...createDefaultCyberpunkSheet(),
  money,
  vehicles: [newVehicle({ key: 'vehicle-superbike', name: 'Superbike', cost: 100 })],
});

describe('placa do veículo', () => {
  it('nasce com placa, que não muda ao gravar, ler e personalizar', () => {
    const sheet = withCar(0);
    const car = sheet.vehicles[0]!;
    expect(car.plate).toMatch(CP_PLATE);
    const painted = updateVehicle(sheet, car.id, {
      nickname: 'Fera',
      look: { color: '#112233', emblem: 'arasaka', plain: false },
    });
    const read = parseCyberpunkSheet(JSON.parse(JSON.stringify(painted)));
    expect(read.vehicles[0]).toMatchObject({ plate: car.plate, name: 'Superbike', cost: 100 });
  });

  it('veículo antigo: usa a placa das notas; sem ela, sempre a mesma pelo id', () => {
    const read = () =>
      parseCyberpunkSheet({
        vehicles: [
          { id: 'a', name: 'Archer Hella', notes: 'Carro comum. Placa NOA-0942.' },
          { id: 'b', name: 'Van' },
          { id: 'c', name: 'Van' },
        ],
      }).vehicles.map((item) => item.plate);
    const plates = read();
    expect(plates[0]).toBe('NOA-0942');
    expect(plates[1]).toMatch(CP_PLATE);
    expect(plates[1]).not.toBe(plates[2]);
    expect(read()).toEqual(plates);
  });

  it('trocar cobra, sorteia outra e guarda o histórico', () => {
    const sheet = withCar(CP_PLATE_COST + 5);
    const car = sheet.vehicles[0]!;
    const drawn = [car.plate, 'XYZ-0001'];
    const change = changePlate(sheet, car.id, '2026-12-22T12:00:00Z', () => drawn.shift()!);
    expect(change).toMatchObject({ ok: true, plate: 'XYZ-0001', before: car.plate });
    if (!change.ok) return;
    expect(change.sheet.money).toBe(5);
    expect(change.sheet.vehicles[0]).toMatchObject({
      plate: 'XYZ-0001',
      plates: [{ plate: car.plate, at: '2026-12-22T12:00:00Z', cost: CP_PLATE_COST }],
    });
  });

  it('sem dinheiro, recusa sem trocar', () => {
    const sheet = withCar(CP_PLATE_COST - 1);
    expect(changePlate(sheet, sheet.vehicles[0]!.id, '')).toEqual({
      ok: false,
      reason: 'sem_dinheiro',
    });
    expect(changePlate(sheet, 'outro', '')).toEqual({ ok: false, reason: 'sem_veiculo' });
  });

  it('visual inválido volta ao de fábrica sem perder o veículo', () => {
    const [car] = parseCyberpunkSheet({
      vehicles: [{ id: 'a', name: 'Van', plate: 'x', look: { color: 'red', emblem: 'marte' } }],
    }).vehicles;
    expect(car).toMatchObject({ name: 'Van', look: { color: '', emblem: '', plain: false } });
    expect(car!.plate).toMatch(CP_PLATE);
  });
});

describe('veículo vendido por quarto', () => {
  const text = {
    iate: 'Assentos: 4 por Cabine. Custo: 50,000eb (Super Luxuoso) por quarto abaixo ou acima do convés (mínimo quatro quartos).',
    cabine:
      'Assentos: 2 por Cabine. Custo: 30,000eb (Super Luxuoso) por quarto abaixo do convés (mínimo de duas salas).',
    aerozep:
      'Assentos: 2 por quarto. Custo: 30,000eb (Super Luxuoso) por quarto abaixo do deck (minimo 2 quartos).',
    lancha: 'Assentos: 4. Custo: 30,000eb (Super Luxuoso).',
  };
  const gear = Object.entries(text).map(([key, body]) => ({
    key,
    name: key,
    data: { type: 'vehicle', cost: key === 'iate' ? 50000 : 30000, text: body },
  }));
  const book = { gear, cyberware: [], programs: [] } as unknown as CpBook;
  const line = (key: string, detail?: string) => ({
    kind: 'cp_gear' as const,
    key,
    quantity: 1,
    ...(detail ? { detail } : {}),
  });
  const none = () => Promise.resolve(null);

  it('lê o mínimo do livro nas três formas em que ele escreve', () => {
    expect(vehicleRoomRule(text.iate)).toEqual({ min: 4, seats: 4 });
    expect(vehicleRoomRule(text.cabine)).toEqual({ min: 2, seats: 2 });
    expect(vehicleRoomRule(text.aerozep)).toEqual({ min: 2, seats: 2 });
    expect(vehicleRoomRule(text.lancha)).toBeNull();
  });

  it('cobra o mínimo quando nada foi escolhido, e nunca menos que ele', () => {
    expect(lineCost(book, line('iate'))).toBe(200_000);
    expect(lineCost(book, line('iate', 'quartos:1'))).toBe(200_000);
    expect(lineCost(book, line('iate', 'quartos:6'))).toBe(300_000);
    expect(lineCost(book, line('cabine'))).toBe(60_000);
    expect(lineCost(book, line('aerozep'))).toBe(60_000);
    expect(lineCost(book, line('lancha', 'quartos:6'))).toBe(30_000);
    expect(vehicleRooms(text.iate, 'quartos:99')).toBe(20);
  });

  it('a loja oferece do mínimo em diante, com os lugares', () => {
    const offer = purchaseDetail(book, line('iate'));
    expect(offer?.label).toBe('Quartos');
    expect(offer?.options[0]).toEqual({ value: 'quartos:4', label: '4 quartos (16 lugares)' });
    expect(purchaseDetail(book, line('lancha'))).toBeNull();
  });

  it('a compra desconta o total e anota os quartos; sem dinheiro, nada muda', async () => {
    const rich = { ...createDefaultCyberpunkSheet(), money: 250_000 };
    const bought = await buyItem(none, rich, book, line('iate'));
    expect(bought).toMatchObject({ cost: 200_000 });
    expect(bought!.sheet.money).toBe(50_000);
    expect(bought!.sheet.vehicles[0]).toMatchObject({ cost: 200_000 });
    expect(bought!.sheet.vehicles[0]!.notes).toMatch(/^Tem 4 quartos \(16 lugares\)\./);
    expect(await buyItem(none, { ...rich, money: 199_999 }, book, line('iate'))).toBeNull();
  });
});
