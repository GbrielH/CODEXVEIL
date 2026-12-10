import { describe, expect, it } from 'vitest';
import { mergeProfilePreferences, preferencesSchema } from './profile';

describe('mergeProfilePreferences', () => {
  const saved = preferencesSchema.parse({
    density: 'compact',
    motion: 'light',
    auraArt: { dragon: 'users/00000000-0000-0000-0000-000000000001/dice/arte.png' },
    auraSound: { dragon: 'users/00000000-0000-0000-0000-000000000001/sounds/rugido.mp3' },
  });

  it('salvar o perfil não apaga densidade, arte e som das auras', () => {
    const fromForm = preferencesSchema.parse({ avatar: null });
    const merged = mergeProfilePreferences(saved, fromForm, { motion: false, density: false });
    expect(merged.density).toBe('compact');
    expect(merged.motion).toBe('light');
    expect(merged.auraArt).toEqual(saved.auraArt);
    expect(merged.auraSound).toEqual(saved.auraSound);
  });

  it('troca só o que o formulário enviou', () => {
    const fromForm = preferencesSchema.parse({ motion: 'reduce', avatar: null });
    const merged = mergeProfilePreferences(saved, fromForm, { motion: true, density: false });
    expect(merged.motion).toBe('reduce');
    expect(merged.density).toBe('compact');
  });
});
