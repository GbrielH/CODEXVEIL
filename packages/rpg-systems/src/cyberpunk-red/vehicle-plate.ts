/** Placa dos veículos: três letras, hífen e quatro números, como em NOA-0942. */
export const CP_PLATE = /^[A-Z]{3}-\d{4}$/;

/** De quem o veículo leva a marca. O desenho e a cor de cada uma ficam em `vehicle-art.ts`. */
export const CP_VEHICLE_EMBLEMS = [
  'arasaka',
  'militech',
  'kang-tao',
  'biotechnica',
  'petrochem',
  'zetatech',
  'trauma-team',
  'ncpd',
  'maelstrom',
  'tyger-claws',
  'valentinos',
  'nomades',
] as const;
export type CpVehicleEmblem = (typeof CP_VEHICLE_EMBLEMS)[number];

const plateFrom = (next: () => number): string => {
  const letters = Array.from({ length: 3 }, () =>
    String.fromCharCode(65 + Math.floor(next() * 26)),
  );
  return `${letters.join('')}-${String(Math.floor(next() * 10_000)).padStart(4, '0')}`;
};

export const randomPlate = (): string => plateFrom(Math.random);

/**
 * Placa de um veículo gravado antes de existir placa: a que o mestre já tinha escrito nas notas
 * ("Placa NOA-0942") ou uma tirada do id. Ler de novo dá sempre a mesma.
 */
export function plateOf(vehicle: { id: string; notes: string }): string {
  const written = /\bplaca:?\s+([a-z]{3})[- ]?(\d{4})\b/i.exec(vehicle.notes);
  if (written) return `${written[1]!.toUpperCase()}-${written[2]!}`;
  let state = 2166136261;
  for (const char of vehicle.id) state = Math.imul(state ^ char.codePointAt(0)!, 16777619);
  return plateFrom(() => {
    // mulberry32: espalha bem ids parecidos.
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  });
}
