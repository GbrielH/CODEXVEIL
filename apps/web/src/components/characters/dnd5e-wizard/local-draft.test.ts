import { afterEach, describe, expect, it, vi } from 'vitest';
import { readStorage, subscribeStorage, writeStorage } from './local-draft';

const key = 'codexveil:criacao-dnd5e:usuario:pessoal';

function browserWithDraft() {
  const data = new Map([
    [key, '{"draft":{"name":"Luna"}}'],
    ['outra-campanha', 'outro rascunho'],
  ]);
  const localStorage = {
    getItem: (name: string) => data.get(name) ?? null,
    setItem: (name: string, value: string) => {
      data.set(name, value);
    },
    removeItem: vi.fn((name: string) => {
      data.delete(name);
    }),
  };
  const browser = Object.assign(new EventTarget(), { localStorage });
  vi.stubGlobal('window', browser);
  return browser;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('rascunho local da criação de D&D', () => {
  it('avisa a própria aba no primeiro descarte e mantém a chave apagada', () => {
    browserWithDraft();
    const snapshots: (string | null)[] = [];
    const unsubscribe = subscribeStorage(() => snapshots.push(readStorage(key)));

    expect(writeStorage(key, null)).toBe(true);
    expect(snapshots).toEqual([null]);
    unsubscribe();

    expect(readStorage(key)).toBeNull();
    expect(readStorage('outra-campanha')).toBe('outro rascunho');
    expect(writeStorage(key, null)).toBe(true);
    expect(readStorage(key)).toBeNull();
    expect(snapshots).toEqual([null]);
  });

  it('mantém o rascunho e permite tentar de novo se o navegador bloquear a remoção', () => {
    const browser = browserWithDraft();
    const before = readStorage(key);
    const changed = vi.fn();
    const unsubscribe = subscribeStorage(changed);
    browser.localStorage.removeItem.mockImplementationOnce(() => {
      throw new Error('Armazenamento bloqueado');
    });

    expect(writeStorage(key, null)).toBe(false);
    expect(readStorage(key)).toBe(before);
    expect(changed).not.toHaveBeenCalled();
    expect(writeStorage(key, null)).toBe(true);
    expect(readStorage(key)).toBeNull();
    expect(changed).toHaveBeenCalledTimes(1);
    unsubscribe();
  });

  it('detecta uma remoção sem efeito', () => {
    const browser = browserWithDraft();
    browser.localStorage.removeItem.mockImplementationOnce(() => undefined);
    expect(writeStorage(key, null)).toBe(false);
    expect(readStorage(key)).not.toBeNull();
  });

  it('aceita novas edições e continua ouvindo as outras abas', () => {
    const browser = browserWithDraft();
    const changed = vi.fn();
    const unsubscribe = subscribeStorage(changed);

    expect(writeStorage(key, null)).toBe(true);
    expect(writeStorage(key, 'novo rascunho')).toBe(true);
    expect(readStorage(key)).toBe('novo rascunho');
    expect(changed).toHaveBeenCalledTimes(2);

    browser.dispatchEvent(new Event('storage'));
    expect(changed).toHaveBeenCalledTimes(3);
    unsubscribe();
    browser.dispatchEvent(new Event('storage'));
    expect(changed).toHaveBeenCalledTimes(3);
  });
});
