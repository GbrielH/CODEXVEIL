import { expect, it } from 'vitest';
import { withoutUndefined } from './text-style';

it('cor indefinida não apaga a cor do tema (texto preto no Android)', () => {
  const theme = { color: '#EEF6F8', fontSize: 16 };
  const merged = {
    ...theme,
    ...withoutUndefined<{ color?: string | undefined; fontFamily: string }>({
      color: undefined,
      fontFamily: 'Inter',
    }),
  };
  expect(merged).toEqual({ color: '#EEF6F8', fontSize: 16, fontFamily: 'Inter' });
});

it('estilo sem chave indefinida volta igual', () => {
  const style = { color: 'red', opacity: 0 };
  expect(withoutUndefined(style)).toBe(style);
  expect(withoutUndefined(undefined)).toBe(undefined);
});
