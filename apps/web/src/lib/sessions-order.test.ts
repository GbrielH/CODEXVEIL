import { expect, it } from 'vitest';
import { inOrder } from './sessions-order';

it('Sessão 1 vem antes da 2 e as extras ficam no fim', () => {
  const list = [2, null, 10, 1, null].map((number, id) => ({ number, id }));
  expect(inOrder(list).map((entry) => entry.number)).toEqual([1, 2, 10, null, null]);
  expect(inOrder(list).map((entry) => entry.id)).toEqual([3, 0, 2, 1, 4]);
  expect(list[0]!.number).toBe(2);
});
