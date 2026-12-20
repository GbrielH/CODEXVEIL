import { AppError } from '@codexveil/domain';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { callerIp, readApiKey, requireScope, type ApiContext } from './auth';
import { ApiError, paginate, parseWith, toApiError } from './http';
import { API_ROUTES, hideFromOtherPlayers, matchRoute } from './routes';
import { runApi } from './run';

const json = async (response: Response) =>
  (await response.json()) as { erro?: { codigo: string; mensagem: string; campo?: string } };

describe('API do Muse: chave no cabeçalho', () => {
  it('aceita Bearer e X-Api-Key; sem chave devolve null', () => {
    expect(readApiKey(new Headers({ authorization: 'Bearer cvk_abc' }))).toBe('cvk_abc');
    expect(readApiKey(new Headers({ 'x-api-key': ' cvk_def ' }))).toBe('cvk_def');
    expect(readApiKey(new Headers())).toBeNull();
    expect(readApiKey(new Headers({ authorization: 'Basic abc' }))).toBeNull();
  });

  it('pega o IP original da Vercel', () => {
    expect(callerIp(new Headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe(
      '203.0.113.7',
    );
    expect(callerIp(new Headers())).toBeNull();
  });

  it('permissão que falta vira sem_permissao com o nome legível', () => {
    const context = { key: { scopes: ['ler'] } } as unknown as ApiContext;
    expect(() => requireScope(context, 'mapas')).toThrow(/Criar e editar mapas/);
    expect(() => requireScope(context, 'ler')).not.toThrow();
  });
});

describe('API do Muse: rotas', () => {
  it('casa caminhos com parâmetros e lista os métodos do caminho', () => {
    const found = matchRoute('GET', 'campanhas/11111111-1111-4111-8111-111111111111/sessoes');
    expect(found.route?.path).toBe('campanhas/:id/sessoes');
    expect(found.params.id).toBe('11111111-1111-4111-8111-111111111111');
    const wrong = matchRoute('PUT', 'campanhas');
    expect(wrong.route).toBeNull();
    expect([...wrong.allowed].sort()).toEqual(['GET', 'POST']);
  });

  it('toda rota que escreve exige permissão e registra auditoria', () => {
    for (const route of API_ROUTES) {
      if (route.method === 'GET') expect(route.scope === 'ler' || route.scope === null).toBe(true);
      else if (route.path !== 'imagens') {
        expect(route.scope, route.path).not.toBeNull();
        expect(route.audit, `${route.method} ${route.path}`).toBeDefined();
      }
    }
  });

  it('não há duas rotas com o mesmo método e caminho', () => {
    const seen = API_ROUTES.map((route) => `${route.method} ${route.path}`);
    expect(new Set(seen).size).toBe(seen.length);
  });
});

describe('API do Muse: erros, validação e paginação', () => {
  it('traduz os erros do app para códigos estáveis e HTTP coerente', () => {
    expect(toApiError(new AppError('forbidden'))).toMatchObject({
      status: 403,
      code: 'sem_permissao',
    });
    expect(toApiError(new AppError('not_found'))).toMatchObject({
      status: 404,
      code: 'nao_encontrado',
    });
    expect(toApiError(new AppError('validation', 'Nome curto.'))).toMatchObject({
      status: 422,
      code: 'validacao',
    });
    expect(toApiError(new AppError('session_expired'))).toMatchObject({
      status: 401,
      code: 'chave_invalida',
    });
    expect(toApiError(new AppError('rate_limited'))).toMatchObject({
      status: 429,
      code: 'limite_excedido',
    });
    expect(toApiError(new Error('boom'))).toMatchObject({ status: 500, code: 'erro_interno' });
  });

  it('validação aponta o campo', () => {
    const schema = z.object({ name: z.string().min(2, 'Nome curto.') });
    try {
      parseWith(schema, { name: 'a' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(error).toMatchObject({ status: 422, field: 'name', message: 'Nome curto.' });
    }
  });

  it('pagina com limite e cursor', () => {
    const items = Array.from({ length: 5 }, (_, index) => index);
    const first = paginate(items, new URLSearchParams('limite=2'));
    expect(first).toEqual({ itens: [0, 1], total: 5, proximo_cursor: '2' });
    const last = paginate(items, new URLSearchParams('limite=2&cursor=4'));
    expect(last).toEqual({ itens: [4], total: 5, proximo_cursor: null });
    expect(() => paginate(items, new URLSearchParams('limite=500'))).toThrow(ApiError);
    expect(() => paginate(items, new URLSearchParams('cursor=-1'))).toThrow(ApiError);
  });
});

describe('API do Muse: chamadas sem banco', () => {
  const call = (path: string, init: RequestInit = {}) =>
    runApi(new Request(`https://codexveil.test/api/v1/${path}`, init), path);

  it('health responde sem chave', async () => {
    const response = await call('health');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: 'ok', api: 'codexveil' });
  });

  it('rota desconhecida é 404 e método errado é 405, com o corpo padrão', async () => {
    const missing = await call('nada-aqui');
    expect(missing.status).toBe(404);
    expect((await json(missing)).erro?.codigo).toBe('nao_encontrado');
    const wrong = await call('whoami', { method: 'DELETE' });
    expect(wrong.status).toBe(405);
    expect((await json(wrong)).erro?.codigo).toBe('metodo_nao_permitido');
  });

  it('sem chave é 401 chave_invalida explicando onde gerar', async () => {
    const response = await call('whoami');
    expect(response.status).toBe(401);
    const body = await json(response);
    expect(body.erro?.codigo).toBe('chave_invalida');
    expect(body.erro?.mensagem).toMatch(/Conectar o Muse/);
  });
});

describe('API do Muse: Humanidade de outro jogador', () => {
  it('tira a Humanidade e o custo do cromo só do Cyberpunk', () => {
    const sheet = {
      stats: { emp: 6 },
      humanity: { current: 40, permanentLoss: 0, log: [] },
      cyberware: [{ id: 'a', key: 'cyberolho', humanityLost: 7 }],
    };
    expect(hideFromOtherPlayers('cyberpunk-red', sheet)).toEqual({
      stats: { emp: 6 },
      cyberware: [{ id: 'a', key: 'cyberolho' }],
    });
    expect(hideFromOtherPlayers('dnd5e', sheet)).toBe(sheet);
  });
});
