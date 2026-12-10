import { describe, expect, it } from 'vitest';
import { effectsLevelFor } from './motion';

describe('effectsLevelFor', () => {
  it('desliga tudo com o sistema pedindo menos movimento, qualquer que seja a preferência', () => {
    expect(effectsLevelFor('full', true, 1200)).toBe('off');
    expect(effectsLevelFor('system', true, 1200)).toBe('off');
  });

  it('respeita a escolha do perfil', () => {
    expect(effectsLevelFor('reduce', false, 1200)).toBe('off');
    expect(effectsLevelFor('light', false, 1200)).toBe('light');
    expect(effectsLevelFor('full', false, 360)).toBe('full');
  });

  it('no padrão, tela pequena fica com efeitos leves e tela grande com todos', () => {
    expect(effectsLevelFor('system', false, 360)).toBe('light');
    expect(effectsLevelFor(undefined, false, 1280)).toBe('full');
  });
});
