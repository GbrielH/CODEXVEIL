import { AppError } from '@codexveil/domain';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { callerIp, readApiKey, requireScope, type ApiContext } from './auth';
import { ApiError, paginate, parseWith, toApiError } from './http';
import {
  hideFromPlayers,
  keepHiddenNumbers,
  keepMissingParts,
  keepVehicleFields,
  playerFeeling,
} from './character-view';
import { sniffImage } from './images';
import { API_ROUTES, matchRoute } from './routes';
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

  it('a lista de personagens não mostra a Humanidade ao jogador', async () => {
    const row = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Mercenária de teste',
      system_id: 'cyberpunk-red',
      campaign_id: null,
      campaign: null,
      portrait_path: null,
      updated_at: '2026-01-01T00:00:00Z',
      sheet: {
        humanity: { current: 23, max: 50 },
        cyberware: [{ id: 'olho', name: 'Cyberolho', humanityLost: 7 }],
      },
    };
    const query: Record<string, unknown> = {};
    for (const step of ['select', 'eq', 'or']) query[step] = () => query;
    query.order = () => Promise.resolve({ data: [row], error: null });
    const reply = await matchRoute('GET', 'personagens').route!.handler({
      context: { client: { from: () => query }, userId: row.id },
      query: new URLSearchParams(),
    } as unknown as Parameters<(typeof API_ROUTES)[number]['handler']>[0]);
    const text = JSON.stringify(reply);
    expect(text).toContain('Mercenária de teste');
    expect(text).toContain('Cyberolho');
    expect(text).not.toMatch(/humanity/i);
  });

  it('vincular e desvincular personagem já criado: mesmo caminho, permissão de personagens', () => {
    const path = 'personagens/11111111-1111-4111-8111-111111111111/vincular';
    const link = matchRoute('POST', path);
    expect(link.route?.scope).toBe('personagens');
    expect(link.route?.audit?.action).toBe('personagem.vincular');
    expect(matchRoute('DELETE', path).route?.audit?.action).toBe('personagem.desvincular');
    expect([...matchRoute('PUT', path).allowed].sort()).toEqual(['DELETE', 'POST']);
  });

  it('toda rota que escreve exige permissão e registra auditoria', () => {
    for (const route of API_ROUTES) {
      if (route.method === 'GET') {
        const books = /^(livros|regras)(\/|$)/.test(route.path);
        if (books) expect(route.scope, route.path).toBe('livros');
        else expect(route.scope === 'ler' || route.scope === null, route.path).toBe(true);
      } else {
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

describe('API do Muse: livros e regras', () => {
  const packId = '11111111-1111-4111-8111-111111111111';
  const userId = '22222222-2222-4222-8222-222222222222';
  const campaignId = '33333333-3333-4333-8333-333333333333';
  const ownerId = '44444444-4444-4444-8444-444444444444';

  const entry = {
    id: '55555555-5555-4555-8555-555555555555',
    pack_id: packId,
    kind: 'spell',
    key: 'conjurar-monstro',
    name: 'Conjurar Monstro',
    sort_order: 1,
    data: {
      circle: 1,
      type: 'arcana',
      page: 42,
      text: '20 pontos de vida. Deslocamento 9 m. For 2, Des 3. Mover: anda. Atacar: causa dano.',
    },
  };

  const pack = {
    id: packId,
    owner_id: ownerId,
    system_id: 'tormenta20',
    book_key: 'teste',
    name: 'Livro de teste',
    category: 'core',
    is_ready: true,
    book_entry_counts: [
      { kind: 'spell', total: 1 },
      { kind: 'monster', total: 5 },
    ],
  };

  function clientFor(role: 'player' | 'gm' = 'player') {
    const campaign = {
      id: campaignId,
      owner_id: ownerId,
      system_id: 'tormenta20',
      status: 'active',
      character_rules: { sourcebooks: ['teste'] },
      membership: [{ role, user_id: userId }],
      members: [{ count: 2 }],
    };
    return {
      from: (table: string) => {
        const query: Record<string, unknown> = {
          data: table === 'campaigns' ? [campaign] : table === 'book_packs' ? [pack] : [entry],
          error: null,
        };
        for (const step of ['select', 'order', 'range', 'in']) query[step] = () => query;
        query.eq = (column: string, value: string) => {
          if (column === 'owner_id' && value !== ownerId) query.data = [];
          return query;
        };
        query.maybeSingle = () => ({ data: entry, error: null });
        return query;
      },
      rpc: (name: string, args: { p_kinds: string[]; p_offset: number; p_limit: number }) => {
        expect(name).toBe('search_book_entries_page');
        expect(args.p_kinds).not.toContain('monster');
        return {
          data: args.p_offset >= 23 ? [] : [{ ...entry, total: 23 }],
          error: null,
        };
      },
    };
  }

  const get = async (path: string, query = '', client = clientFor()) => {
    const found = matchRoute('GET', path);
    if (!found.route) throw new Error(`Rota ausente: ${path}`);
    const reply = await found.route.handler({
      context: { client, userId, key: { scopes: ['ler', 'livros'] } } as unknown as ApiContext,
      params: found.params,
      query: new URLSearchParams(query),
      body: undefined,
    });
    return reply.body;
  };

  it('exige livros em todas as rotas novas e não aceita escrita', () => {
    for (const path of [
      'livros',
      'livros/busca',
      'regras/tormenta20',
      'regras/tormenta20/guia',
      'regras/tormenta20/base:condition:abalado',
    ]) {
      expect(matchRoute('GET', path).route?.scope).toBe('livros');
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        expect(matchRoute(method, path).route).toBeNull();
      }
    }
    const old = { key: { scopes: ['ler'] } } as unknown as ApiContext;
    expect(() => requireScope(old, 'livros')).toThrow(/livros/i);
    expect(matchRoute('GET', 'regras/tormenta20/guia').route?.path).toBe('regras/:sistema/guia');
  });

  it('lista os livros da campanha sem contar as ameaças para o jogador', async () => {
    expect(await get('livros')).toMatchObject({
      total: 1,
      itens: [{ id: packId, chave: 'teste', entradas: 1, por_tipo: { spell: 1 } }],
    });
    expect(JSON.stringify(await get('livros'))).not.toContain('monster');
    expect(await get('livros', '', clientFor('gm'))).toMatchObject({
      itens: [{ entradas: 6 }],
    });
    await expect(get('livros', `campanha=${userId}`)).rejects.toMatchObject({ status: 404 });
  });

  it('não abre uma entrada de mestre pela chave direta nem pela busca', async () => {
    await expect(get(`regras/tormenta20/${packId}:monster:fera`)).rejects.toMatchObject({
      status: 404,
    });
    expect(await get('livros/busca', 'termo=monstro&limite=1&a_partir_de=20')).toMatchObject({
      total: 23,
      proximo_cursor: '21',
      itens: [{ secao: 'Conjurar Monstro', pagina: 42, livro_id: packId }],
    });
  });

  it('filtra magias por círculo e devolve o resumo sem números de ficha', async () => {
    const key = `${packId}:spell:conjurar-monstro`;
    expect(await get('regras/tormenta20', 'tipo=magias&circulo=1&busca=MONSTRO')).toMatchObject({
      total: 1,
      itens: [{ chave: key, nome: 'Conjurar Monstro', custo: 1, dados: { circle: 1 } }],
    });
    expect(await get(`regras/tormenta20/${key}`)).toMatchObject({
      custo: 1,
      pre_requisitos: '',
      pre_requisitos_lista: [],
      resumo: {
        pv: 20,
        deslocamento: '9 m',
        atributos: { for: 2, des: 3 },
        ordens: [{ nome: 'Mover' }, { nome: 'Atacar' }],
      },
    });
    expect(await get('regras/tormenta20', 'tipo=magia&circulo=2')).toMatchObject({ total: 0 });
  });

  it('consulta condições, perícias e guia sem depender de livro importado', async () => {
    expect(await get('regras/tormenta20', 'tipo=condicoes&busca=abalado')).toMatchObject({
      itens: [{ nome: 'Abalado', tipo: 'condition' }],
    });
    expect(await get('regras/tormenta20', 'tipo=pericias&busca=atuacao')).toMatchObject({
      itens: [{ nome: 'Atuação' }],
    });
    expect(await get('regras/tormenta20/guia', 'limite=1')).toMatchObject({
      itens: [expect.objectContaining({ title: expect.any(String) as string })],
    });
    expect(await get('regras/tormenta20/base:condition:abalado')).toMatchObject({
      nome: 'Abalado',
      dados: { key: 'abalado' },
    });
  });

  it('inclui o SRD e aceita o nome da classe em português', async () => {
    const body = (await get('regras/dnd5e', 'tipo=magias&classe=mago&circulo=1&limite=1')) as {
      itens: { chave: string; dados: { classes: string[]; level: number } }[];
    };
    expect(body.itens).toHaveLength(1);
    expect(body.itens[0]?.dados.classes).toContain('wizard');
    expect(body.itens[0]?.dados.level).toBe(1);
    expect(body.itens[0]?.chave).toMatch(/^base:spell:/);
  });

  it('valida termo, sistema, círculo, limite e posição', async () => {
    await expect(get('livros/busca', 'termo=')).rejects.toMatchObject({ status: 422 });
    await expect(get('regras/desconhecido')).rejects.toMatchObject({ status: 404 });
    await expect(get('regras/tormenta20', 'circulo=x')).rejects.toMatchObject({ status: 422 });
    await expect(get('livros', 'limite=101')).rejects.toMatchObject({ status: 422 });
    await expect(get('regras/tormenta20/guia', 'a_partir_de=-1')).rejects.toMatchObject({
      status: 422,
    });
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

describe('API do Muse: Humanidade escondida do jogador (também da própria ficha)', () => {
  const sheet = {
    stats: { emp: 6 },
    humanity: { current: 23, permanentLoss: 0, log: [{ at: 'x', text: 'de 40 para 23' }] },
    cyberware: [{ id: 'a', key: 'cyberolho', name: 'Ciberolho', humanityLost: 7 }],
  };

  it('tira a Humanidade e o custo do cromo só do Cyberpunk', () => {
    expect(hideFromPlayers('cyberpunk-red', sheet)).toEqual({
      stats: { emp: 6 },
      cyberware: [{ id: 'a', key: 'cyberolho', name: 'Ciberolho' }],
    });
    expect(hideFromPlayers('dnd5e', sheet)).toBe(sheet);
  });

  it('omite os PM da projeção comum e mantém o saldo real no detalhe do dono', () => {
    const stored = { ...sheet, improvementPoints: 73, ipTarget: 40 };
    const shared = hideFromPlayers('cyberpunk-red', stored);
    expect(shared).not.toHaveProperty('improvementPoints');
    expect(shared).not.toHaveProperty('ipTarget');
    expect(hideFromPlayers('cyberpunk-red', stored, true)).toMatchObject({
      improvementPoints: 73,
    });
    expect(hideFromPlayers('cyberpunk-red', stored, true)).not.toHaveProperty('humanity');
    expect(hideFromPlayers('cyberpunk-red', sheet, true)).not.toHaveProperty('improvementPoints');
    expect(
      hideFromPlayers('cyberpunk-red', { ...sheet, improvementPoints: 0 }, true),
    ).toHaveProperty('improvementPoints', 0);
  });

  it('a projeção da API e do Tomo não entrega corpo, sinal nem dado do implante', () => {
    const visible = hideFromPlayers('cyberpunk-red', {
      ...sheet,
      vessel: { name: 'NPC secreto', humanityBonus: 20 },
      cyberware: [
        {
          id: 'c1',
          name: 'Olho',
          humanityLost: 7,
          humanityDice: '2d6',
          costsHumanity: true,
        },
      ],
    });
    expect(visible).toEqual({
      stats: { emp: 6 },
      cyberware: [{ id: 'c1', name: 'Olho' }],
    });
    expect(JSON.stringify(visible)).not.toMatch(/humanity|NPC secreto|2d6/i);
  });

  it('no lugar do número vão a frase e a EMP, como na tela', () => {
    const feeling = playerFeeling('cyberpunk-red', sheet);
    expect(feeling.emp_atual).toBe(2);
    expect(feeling.como_voce_se_sente).toBeTruthy();
    expect(JSON.stringify(feeling)).not.toMatch(/23|humani/i);
    expect(playerFeeling('dnd5e', sheet)).toEqual({});
  });

  it('salvar a ficha lida não zera nem deixa mudar a Humanidade guardada', () => {
    const sent = {
      ...(hideFromPlayers('cyberpunk-red', sheet) as object),
      humanity: { current: 60 },
      cyberware: [
        { id: 'a', key: 'cyberolho', name: 'Ciberolho', humanityLost: 0 },
        { id: 'b', key: 'novo', name: 'Peça nova' },
      ],
    };
    expect(keepMissingParts({ money: 5, weapons: ['a'] }, { money: 9 })).toEqual({
      money: 9,
      weapons: ['a'],
    });
    expect(keepMissingParts({ weapons: ['a'] }, { weapons: [] })).toEqual({ weapons: [] });
    expect(keepHiddenNumbers('cyberpunk-red', sheet, sent)).toEqual({
      stats: { emp: 6 },
      humanity: sheet.humanity,
      cyberware: [
        { id: 'a', key: 'cyberolho', name: 'Ciberolho', humanityLost: 7 },
        { id: 'b', key: 'novo', name: 'Peça nova' },
      ],
    });
  });

  it('preserva PM e corpo omitidos pelo cliente do mestre', () => {
    const stored = {
      ...sheet,
      improvementPoints: 120,
      vessel: { name: 'Receptáculo', humanityBonus: 15 },
    };
    expect(keepVehicleFields('cyberpunk-red', stored, { notes: 'Mudança' })).toEqual({
      notes: 'Mudança',
      improvementPoints: 120,
      vessel: stored.vessel,
    });
    expect(
      keepVehicleFields('cyberpunk-red', stored, { improvementPoints: 100, vessel: null }),
    ).toEqual({ improvementPoints: 100, vessel: null });
  });

  it('regravar a ficha inteira mantém o que o veículo já tinha e não veio', () => {
    // Como os veículos de antes desta versão: a placa só está escrita nas notas.
    const image = 'characters/00000000-0000-4000-8000-000000000001/veiculo-a-b.webp';
    const car = { id: 'v1', name: 'Van', image, notes: 'Preta. Placa NOA-0942.' };
    const keep = (vehicles: unknown[], saved: object = car) =>
      keepVehicleFields('cyberpunk-red', { vehicles: [saved] }, { money: 5, vehicles });
    expect(
      keep([
        { id: 'v1', name: 'Van', notes: 'Azul.' },
        { id: 'v2', name: 'Moto' },
      ]),
    ).toEqual({
      money: 5,
      vehicles: [
        expect.objectContaining({ ...car, notes: 'Azul.', plate: 'NOA-0942', plates: [] }),
        { id: 'v2', name: 'Moto' },
      ],
    });
    // Nome e placa não mudam por aqui; o resto muda, e vazio limpa.
    const styled = { ...car, nickname: 'Fantasma', look: { color: '#101014' } };
    const forged = { id: 'v1', name: 'Outro', plate: 'AAA-0001', plates: [], nickname: '' };
    expect(keep([forged], styled)).toMatchObject({
      vehicles: [
        {
          name: 'Van',
          plate: 'NOA-0942',
          nickname: '',
          look: { color: '#101014' },
          image,
        },
      ],
    });
    // Veículo tirado da lista não volta, e outro sistema passa como veio.
    expect(keep([])).toEqual({ money: 5, vehicles: [] });
    expect(keepVehicleFields('dnd5e', { vehicles: [car] }, { vehicles: [] })).toEqual({
      vehicles: [],
    });
  });
});

describe('API do Muse: imagem reconhecida pelo conteúdo', () => {
  it('aceita PNG, JPEG e WebP; o resto não, mesmo com nome de imagem', () => {
    const bytes = (...list: number[]) => new Uint8Array([...list, ...new Array<number>(8).fill(0)]);
    const text = (value: string) => new TextEncoder().encode(value);
    expect(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('image/png');
    expect(sniffImage(bytes(0xff, 0xd8, 0xff))).toBe('image/jpeg');
    expect(sniffImage(text('RIFF0000WEBPVP8 '))).toBe('image/webp');
    expect(sniffImage(text('<svg onload="x"></svg>'))).toBeNull();
    expect(sniffImage(text('GIF89a0000000000'))).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
  });
});
