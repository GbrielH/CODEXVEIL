import { expect, it } from 'vitest';
import { brasiliaToIso, isoToBrasilia } from './dates';

it('a data digitada vai e volta no horário de Brasília', () => {
  const iso = brasiliaToIso('26/12/2026', '21:30');
  expect(iso).toBe('2026-12-27T00:30:00.000Z');
  expect(isoToBrasilia(iso!)).toEqual({ date: '26/12/2026', time: '21:30' });
});

it('sem data é nulo e data impossível é recusada', () => {
  expect(brasiliaToIso('', '')).toBe(null);
  expect(brasiliaToIso('31/02/2026', '19:00')).toBe(undefined);
  expect(brasiliaToIso('26/12/2026', '25:00')).toBe(undefined);
});
