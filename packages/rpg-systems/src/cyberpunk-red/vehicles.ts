/** Veículos da ficha: ficam em lista própria, com foto, e mudam de dono sem mexer no dinheiro. */
import type { CpVehicle, CyberpunkSheet } from './sheet';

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
