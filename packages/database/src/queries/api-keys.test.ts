import { describe, expect, it } from 'vitest';
import type { CodexveilClient } from '../client';
import { API_KEY_PATTERN, beginApiCall, hashApiKey, newApiKeySecret } from './api-keys';

describe('chaves do Muse', () => {
  it('gera cvk_ + 48 caracteres seguros para URL, diferentes a cada vez', () => {
    const keys = new Set(Array.from({ length: 50 }, () => newApiKeySecret()));
    expect(keys.size).toBe(50);
    for (const key of keys) {
      expect(key).toMatch(/^cvk_[A-Za-z0-9_-]{48}$/);
      expect(API_KEY_PATTERN.test(key)).toBe(true);
    }
  });

  it('o hash é SHA-256 em hexadecimal (o mesmo que o banco calcula)', async () => {
    expect(await hashApiKey('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('chave fora do formato é recusada sem consultar o banco', async () => {
    const client = {
      rpc: () => {
        throw new Error('não devia chamar o banco');
      },
    } as unknown as CodexveilClient;
    expect(await beginApiCall(client, 'sk_live_qualquer', null)).toEqual({
      error: 'chave_invalida',
    });
    expect(await beginApiCall(client, 'cvk_curta', null)).toEqual({ error: 'chave_invalida' });
  });

  it('traduz a resposta do banco: erro com espera e sucesso com bilhete', async () => {
    const reply = (data: unknown) =>
      ({ rpc: () => Promise.resolve({ data, error: null }) }) as unknown as CodexveilClient;
    const key = newApiKeySecret();
    expect(
      await beginApiCall(reply({ erro: 'limite_excedido', tentar_em: 12 }), key, null),
    ).toEqual({
      error: 'limite_excedido',
      retryAfter: 12,
    });
    expect(await beginApiCall(reply({ erro: 'chave_revogada' }), key, null)).toEqual({
      error: 'chave_revogada',
    });
    const ok = await beginApiCall(
      reply({
        bilhete: 'a'.repeat(64),
        chave: {
          id: 'k',
          nome: 'Muse',
          prefixo: 'cvk_abcdef',
          permissoes: ['ler', 'campanhas', 'outra'],
          criada_em: '2026-12-20T00:00:00Z',
          expira_em: null,
          primeiro_uso_em: '2026-12-20T00:00:00Z',
        },
        dono: { id: 'u', nome: 'Gabriel' },
      }),
      key,
      '203.0.113.7',
    );
    expect(ok).toMatchObject({
      ticket: 'a'.repeat(64),
      key: { scopes: ['ler', 'campanhas'] },
      owner: { id: 'u' },
    });
  });
});
