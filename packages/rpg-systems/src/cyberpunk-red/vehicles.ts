/** Veículos da ficha: ficam em lista própria, com foto, e mudam de dono sem mexer no dinheiro. */
import type { CpVehicle, CyberpunkSheet } from './sheet';
import { randomPlate } from './vehicle-plate';

export const newVehicleId = (): string =>
  `v${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

/** Muda um veículo; a mesma ficha de volta quando ele não está nela (nada a gravar). */
export function updateVehicle(
  sheet: CyberpunkSheet,
  id: string,
  values: Partial<Omit<CpVehicle, 'id'>>,
): CyberpunkSheet {
  if (!sheet.vehicles.some((item) => item.id === id)) return sheet;
  return {
    ...sheet,
    vehicles: sheet.vehicles.map((item) => (item.id === id ? { ...item, ...values } : item)),
  };
}

export const removeVehicle = (sheet: CyberpunkSheet, id: string): CyberpunkSheet => ({
  ...sheet,
  vehicles: sheet.vehicles.filter((item) => item.id !== id),
});

/** Veículo novo, comprado ou da história, já com a placa sorteada. */
export const newVehicle = (from: {
  key?: string;
  name: string;
  cost?: number;
  notes?: string;
}): CpVehicle => ({
  id: newVehicleId(),
  key: from.key ?? '',
  name: from.name.trim().slice(0, 160),
  nickname: '',
  cost: from.cost ?? 0,
  notes: (from.notes ?? '').trim().slice(0, 2000),
  image: '',
  plate: randomPlate(),
  plates: [],
  look: { color: '', emblem: '', plain: false },
});

/** Preço da casa para trocar a placa (o livro não traz este serviço). */
export const CP_PLATE_COST = 100;

export type PlateChange =
  | { ok: true; sheet: CyberpunkSheet; plate: string; before: string }
  | { ok: false; reason: 'sem_veiculo' | 'sem_dinheiro' };

/** Compra uma placa nova: cobra, sorteia e guarda a antiga no histórico. Sem dinheiro, nada muda. */
export function changePlate(
  sheet: CyberpunkSheet,
  id: string,
  at: string,
  draw: () => string = randomPlate,
): PlateChange {
  const vehicle = sheet.vehicles.find((item) => item.id === id);
  if (!vehicle) return { ok: false, reason: 'sem_veiculo' };
  if (sheet.money < CP_PLATE_COST) return { ok: false, reason: 'sem_dinheiro' };
  const used = new Set([
    ...sheet.vehicles.map((item) => item.plate),
    ...vehicle.plates.map((item) => item.plate),
  ]);
  let plate = draw();
  for (let tries = 0; used.has(plate) && tries < 50; tries += 1) plate = draw();
  const plates = [...vehicle.plates, { plate: vehicle.plate, at, cost: CP_PLATE_COST }].slice(-50);
  return {
    ok: true,
    sheet: {
      ...updateVehicle(sheet, id, { plate, plates }),
      money: sheet.money - CP_PLATE_COST,
    },
    plate,
    before: vehicle.plate,
  };
}
