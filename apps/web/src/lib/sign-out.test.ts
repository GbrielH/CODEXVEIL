import { describe, expect, it, vi } from 'vitest';
import { signOutEverywhere } from './sign-out';

describe('signOutEverywhere', () => {
  it('fecha os canais, encerra a sessão e só então recarrega a página inicial', async () => {
    const calls: string[] = [];
    const client = {
      removeAllChannels: vi.fn(() => Promise.resolve(calls.push('canais'))),
      auth: { signOut: vi.fn(() => Promise.resolve(calls.push('sessão'))) },
    };
    await signOutEverywhere(client, (path) => calls.push(`ir:${path}`), '/');
    expect(calls).toEqual(['canais', 'sessão', 'ir:/']);
  });

  it('sai mesmo se o encerramento da sessão falhar (combate ao vivo, rede caindo)', async () => {
    const navigate = vi.fn();
    const client = {
      removeAllChannels: () => {
        throw new Error('canal');
      },
      auth: { signOut: () => Promise.reject(new Error('rede')) },
    };
    await signOutEverywhere(client, navigate, '/');
    expect(navigate).toHaveBeenCalledWith('/');
  });
});
