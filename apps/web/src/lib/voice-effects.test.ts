import { describe, expect, it, vi } from 'vitest';
import { VOICE_EFFECTS, buildVoiceEffect, isVoiceEffect } from './voice-effects';

/** Web Audio de mentira: registra as ligações para conferir que o som chega do começo ao fim. */
function fakeContext() {
  const links = new Map<object, object[]>();
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const node = (extra: object = {}) => {
    const self: Record<string, unknown> = {
      connect: (target: object) => {
        links.set(self, [...(links.get(self) ?? []), target]);
        return target;
      },
    };
    for (const name of ['gain', 'frequency', 'Q', 'delayTime', 'threshold', 'ratio'])
      self[name] = { value: 0 };
    return Object.assign(self, extra);
  };
  const source = () => {
    const made = node({ start: vi.fn(), stop: vi.fn() });
    sources.push(made as unknown as (typeof sources)[number]);
    return made;
  };
  const context = {
    sampleRate: 48000,
    currentTime: 0,
    createGain: () => node(),
    createBiquadFilter: () => node(),
    createWaveShaper: () => node(),
    createDelay: () => node(),
    createDynamicsCompressor: () => node(),
    createOscillator: source,
    createBufferSource: source,
    createBuffer: (_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    }),
  } as unknown as BaseAudioContext;
  const reaches = (from: object, to: object) => {
    const seen = new Set<object>();
    const queue = [from];
    while (queue.length) {
      const next = queue.pop()!;
      if (next === to) return true;
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(...(links.get(next) ?? []));
    }
    return false;
  };
  return { context, sources, reaches };
}

describe('efeitos de voz do mestre', () => {
  it('tem os 10 efeitos pedidos mais a voz normal, sem id repetido', () => {
    expect(VOICE_EFFECTS).toHaveLength(11);
    expect(new Set(VOICE_EFFECTS.map((effect) => effect.id)).size).toBe(11);
    expect(isVoiceEffect('robo')).toBe(true);
    expect(isVoiceEffect('outro')).toBe(false);
  });

  it.each(VOICE_EFFECTS.map((effect) => effect.id))(
    '%s: a voz entra e sai, e parar desliga tudo que ficou tocando',
    (id) => {
      const { context, sources, reaches } = fakeContext();
      const chain = buildVoiceEffect(context, id);
      expect(reaches(chain.input, chain.output)).toBe(true);
      chain.stop();
      for (const source of sources) {
        expect(source.start).toHaveBeenCalledTimes(1);
        expect(source.stop).toHaveBeenCalledTimes(1);
      }
    },
  );
});
