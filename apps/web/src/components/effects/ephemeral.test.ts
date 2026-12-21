import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Uma aba de mentira: visibilidade, foco e o localStorage dividido entre as abas. */
function fakeTab(storage: Map<string, string>) {
  const listeners = new Map<string, Array<() => void>>();
  const on = (name: string, handler: () => void) =>
    listeners.set(name, [...(listeners.get(name) ?? []), handler]);
  const state = { visible: true, focused: true };
  const document = {
    get visibilityState() {
      return state.visible ? 'visible' : 'hidden';
    },
    hasFocus: () => state.focused,
    addEventListener: on,
    removeEventListener: (name: string, handler: () => void) =>
      listeners.set(name, (listeners.get(name) ?? []).filter((entry) => entry !== handler)),
  };
  const window = {
    addEventListener: on,
    setInterval: () => 0,
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    },
  };
  const fire = (name: string) => listeners.get(name)?.forEach((handler) => handler());
  return { state, document, window, fire };
}

/** Carrega o módulo como se fosse outra aba (cada aba tem o seu id). */
async function openTab(tab: ReturnType<typeof fakeTab>) {
  vi.resetModules();
  vi.stubGlobal('document', tab.document);
  vi.stubGlobal('window', tab.window);
  return import('./ephemeral');
}

describe('efeitos momentâneos só na aba em foco', () => {
  let storage: Map<string, string>;
  beforeEach(() => {
    storage = new Map();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('três abas abertas: toca só na visível e em foco', async () => {
    const jogo = fakeTab(storage);
    const sessao = fakeTab(storage);
    const dados = fakeTab(storage);
    // Mesma janela: só uma aba visível por vez.
    sessao.state.visible = false;
    sessao.state.focused = false;
    dados.state.visible = false;
    dados.state.focused = false;
    const moduloJogo = await openTab(jogo);
    expect(moduloJogo.canPlayEphemeral()).toBe(true);
    const moduloSessao = await openTab(sessao);
    expect(moduloSessao.canPlayEphemeral()).toBe(false);
    const moduloDados = await openTab(dados);
    expect(moduloDados.canPlayEphemeral()).toBe(false);
  });

  it('janela visível sem foco toca só se nenhuma outra aba estiver em foco', async () => {
    const tv = fakeTab(storage);
    tv.state.focused = false;
    const moduloTv = await openTab(tv);
    expect(moduloTv.canPlayEphemeral()).toBe(true);
    const pc = fakeTab(storage);
    const moduloPc = await openTab(pc);
    expect(moduloPc.canPlayEphemeral()).toBe(true);
    // A outra aba registrou o foco: a TV sem foco fica quieta.
    vi.stubGlobal('document', tv.document);
    vi.stubGlobal('window', tv.window);
    expect(moduloTv.canPlayEphemeral()).toBe(false);
  });

  it('aba escondida durante a animação descarta o efeito do fim, mesmo voltando depois', async () => {
    const tab = fakeTab(storage);
    const modulo = await openTab(tab);
    const watch = modulo.watchEphemeral();
    tab.state.visible = false;
    tab.state.focused = false;
    tab.fire('visibilitychange');
    // A pessoa volta minutos depois: o crítico não toca atrasado.
    tab.state.visible = true;
    tab.state.focused = true;
    tab.fire('visibilitychange');
    expect(watch.stillLive()).toBe(false);
    watch.stop();
    expect(modulo.watchEphemeral().stillLive()).toBe(true);
  });
});
