import { describe, expect, it } from 'vitest';
import { tokenConditionLook } from './token-effects';

describe('aparência do token pelas condições', () => {
  it('sem condições, fica como está', () => {
    expect(tokenConditionLook([])).toEqual({ opacity: 1, filter: '', rotate: 0, animation: null });
  });

  it('invisível translúcido, caído deitado, envenenado esverdeado, amedrontado tremendo', () => {
    expect(tokenConditionLook(['invisible']).opacity).toBeLessThan(0.5);
    expect(tokenConditionLook(['prone']).rotate).toBe(90);
    expect(tokenConditionLook(['poisoned']).filter).toContain('hue-rotate');
    expect(tokenConditionLook(['frightened']).animation).toBe('shake');
    expect(tokenConditionLook(['paralyzed']).filter).toContain('grayscale');
    expect(tokenConditionLook(['petrified', 'poisoned']).filter).toContain('grayscale(1)');
  });
});
