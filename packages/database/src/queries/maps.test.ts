import { describe, expect, it } from 'vitest';
import { gridForImage } from './maps';

describe('gridForImage', () => {
  it('acompanha a proporção da imagem, com o lado maior em 30', () => {
    expect(gridForImage(1600, 900)).toEqual({ cols: 30, rows: 17 });
    expect(gridForImage(900, 1600)).toEqual({ cols: 17, rows: 30 });
    expect(gridForImage(500, 500)).toEqual({ cols: 30, rows: 30 });
  });

  it('nunca sai do tamanho que o mapa aceita, nem sem medida', () => {
    expect(gridForImage(10_000, 100)).toEqual({ cols: 30, rows: 4 });
    expect(gridForImage(0, 0)).toEqual({ cols: 30, rows: 20 });
  });
});
