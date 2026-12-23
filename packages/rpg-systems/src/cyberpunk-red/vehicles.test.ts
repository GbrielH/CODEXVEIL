import { describe, expect, it } from 'vitest';
import { createDefaultCyberpunkSheet, parseCyberpunkSheet } from './sheet';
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
