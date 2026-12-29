import { AppError } from '@codexveil/domain';
import type { CpNetSystem } from '@codexveil/database';
import {
  cpProgramSchema,
  createDefaultCyberpunkSheet,
  parseNetSystem,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiContext } from './auth';
import { type ApiError, toApiError } from './http';
import { matchRoute } from './routes';

const CAMPAIGN = '11111111-1111-4111-8111-111111111111';
const CHARACTER = '22222222-2222-4222-8222-222222222222';
const SYSTEM = '33333333-3333-4333-8333-333333333333';
/** Banco de mentira: o que o RLS entregaria a cada pessoa. */
const db = vi.hoisted(() => ({
  role: 'gm',
  systemId: 'cyberpunk-red',
  system: null as CpNetSystem | null,
  money: 100,
  moves: [] as { amount: number; description: string; debt: boolean }[],
}));

vi.mock('@codexveil/database', async (original) => ({
  ...(await original<object>()),
  getCampaign: () => Promise.resolve({ id: CAMPAIGN, role: db.role, systemId: db.systemId }),
  getCpNetSystem: () => Promise.resolve(db.role === 'gm' ? db.system : null),
  listCpNetSystems: () => Promise.resolve(db.system ? [db.system] : []),
  createCpNetSystem: (_: unknown, campaignId: string, input: Pick<CpNetSystem, 'name' | 'data'>) =>
    Promise.resolve(
      (db.system = { id: SYSTEM, campaignId, version: 1, updatedAt: '2026-12-28', ...input }),
    ),
  saveCpNetSystem: (_: unknown, from: CpNetSystem, patch: Partial<CpNetSystem>) => {
    if (from.version !== db.system?.version) return Promise.reject(new AppError('conflict'));
    return Promise.resolve((db.system = { ...db.system, ...patch, version: from.version + 1 }));
  },
  deleteCpNetSystem: () => {
    db.system = null;
    return Promise.resolve();
  },
  getCharacter: () =>
    Promise.resolve({
      id: CHARACTER,
      systemId: 'cyberpunk-red',
      campaign: { id: CAMPAIGN },
      npc: null,
      viewer: { isOwner: db.role === 'player', membership: { role: db.role } },
      sheet: { ...createDefaultCyberpunkSheet(), money: db.money },
    }),
  getCpContacts: () =>
    Promise.resolve({
      contacts: [
        {
          id: SYSTEM,
          name: 'Pessoa pública',
          photo: null,
          line: 'Conserta equipamentos.',
          sentBy: 'Ana',
          notes: 'nota privada',
          sheet: { humanity: 7 },
        },
      ],
      people: [{ id: CAMPAIGN, name: 'Ana' }],
    }),
  getCpDesk: () =>
    Promise.resolve({
      people: [{ id: CHARACTER, name: 'Ana', points: 40 }],
      history: [],
      sources: [{ id: SYSTEM, line: 'Contato do mestre' }],
    }),
  awardCpIp: () => Promise.resolve(),
  sendCpContact: () => Promise.resolve(),
  setCpContact: () => Promise.resolve(),
  listMoneyLog: () =>
    Promise.resolve([
      { id: 'a', resourceKey: 'eb', amount: 5, balance: 5, description: 'Bico', byGm: true },
      { id: 'b', resourceKey: 'xp', amount: 9, balance: 9, description: 'Outra', byGm: false },
    ]),
  moveCpMoney: (_: unknown, _id: string, amount: number, description: string, debt: boolean) => {
    db.moves.push({ amount, description, debt });
    return Promise.resolve({ money: (db.money += amount), version: 2 });
  },
}));
vi.mock('@/lib/books', async (original) => ({
  ...(await original<object>()),
  campaignBookPacks: () => Promise.resolve([]),
  loadCyberpunkBook: () =>
    Promise.resolve({
      programs: [
        {
          key: 'lobo',
          name: 'Lobo',
          data: cpProgramSchema.parse({
            class: 'Antipessoal Black ICE',
            ice: true,
            per: 6,
            spd: 5,
            atk: 4,
            def: 2,
            rez: 20,
            text: 'Morde.',
            page: 1,
          }),
        },
      ],
    }),
}));

interface SystemBody {
  andares: { id: string; componentes: Record<string, unknown>[] }[];
  ramos: { id: string; andares: { andar: number }[] }[];
}
async function call(method: string, path: string, body?: unknown) {
  const found = matchRoute(method, path);
  if (!found.route) throw new Error(`Sem rota: ${method} ${path}`);
  const reply = await found.route.handler({
    context: { client: {}, userId: 'u' } as unknown as ApiContext,
    params: found.params,
    query: new URLSearchParams(),
    body,
  });
  return { status: reply.status ?? 200, body: reply.body as SystemBody & Record<string, unknown> };
}
const failure = async (method: string, path: string, body?: unknown): Promise<ApiError> => {
  try {
    await call(method, path, body);
  } catch (error) {
    return toApiError(error);
  }
  throw new Error('Devia ter recusado.');
};

beforeEach(() => {
  Object.assign(db, {
    role: 'gm',
    systemId: 'cyberpunk-red',
    money: 100,
    moves: [],
    system: {
      id: SYSTEM,
      campaignId: CAMPAIGN,
      name: 'Porto',
      data: parseNetSystem({}),
      version: 1,
      updatedAt: '2026-12-28',
    },
  });
});

describe('API: contatos, PM e transferência de corpo', () => {
  it('só devolve a projeção pública da agenda particular', async () => {
    db.role = 'player';
    const path = `personagens/${CHARACTER}/contatos`;
    const reply = await call('GET', path);
    expect(reply.body.contatos).toEqual([
      {
        id: SYSTEM,
        nome: 'Pessoa pública',
        foto: null,
        linha: 'Conserta equipamentos.',
        enviado_por: 'Ana',
      },
    ]);
    expect(JSON.stringify(reply.body)).not.toMatch(/privada|humanity|sheet|notes/);
    expect((await call('POST', path, { para: CAMPAIGN })).status).toBe(200);
    expect((await call('POST', path, { para: CAMPAIGN, contato: SYSTEM })).status).toBe(200);
    expect((await failure('POST', path, { para: CAMPAIGN, nome: 'Inventado' })).status).toBe(422);
    db.role = 'gm';
    expect((await failure('GET', path)).status).toBe(404);
  });

  it('protege a liberação, a concessão, o histórico e a consulta de corpo', async () => {
    db.role = 'player';
    expect((await failure('GET', `campanhas/${CAMPAIGN}/pm`)).status).toBe(403);
    expect((await failure('POST', `campanhas/${CAMPAIGN}/pm`, {})).status).toBe(403);
    expect((await failure('POST', `campanhas/${CAMPAIGN}/contatos`, {})).status).toBe(403);
    expect((await failure('GET', `personagens/${CHARACTER}/corpo`)).status).toBe(403);
    expect((await failure('POST', `personagens/${CHARACTER}/cromo`, { peca: 'olho' })).status).toBe(
      403,
    );
  });

  it('permite lote do mestre e recusa campos inválidos e personagens repetidos', async () => {
    const path = `campanhas/${CAMPAIGN}/pm`;
    const grant = { personagem: CHARACTER, pm: 40 };
    expect((await call('POST', path, { motivo: 'Fim da sessão', ganhos: [grant] })).status).toBe(
      200,
    );
    for (const body of [
      { motivo: '', ganhos: [grant] },
      { motivo: 'Fim', ganhos: [grant, grant] },
      { motivo: 'Fim', ganhos: [{ ...grant, pm: -1 }] },
      { motivo: 'Fim', ganhos: [{ ...grant, pm: 1.5 }] },
    ])
      expect((await failure('POST', path, body)).status).toBe(422);
    const history = await call('GET', path);
    expect(history.body.personagens).toEqual([{ id: CHARACTER, nome: 'Ana', pm: 40 }]);
    expect(JSON.stringify(history.body)).not.toContain('Contato do mestre');
  });

  it('exige público e linha para liberar e permite retirar', async () => {
    const path = `campanhas/${CAMPAIGN}/contatos`;
    expect((await failure('POST', path, { pessoa: SYSTEM, todos: true })).status).toBe(422);
    expect(
      (await call('POST', path, { pessoa: SYSTEM, todos: true, linha: 'Mecânica' })).status,
    ).toBe(200);
    expect((await call('POST', path, { pessoa: SYSTEM, retirar: true })).status).toBe(200);
    expect(matchRoute('POST', path).route?.scope).toBe('biblioteca');
    expect(matchRoute('POST', `campanhas/${CAMPAIGN}/pm`).route?.scope).toBe('personagens');
  });
});

describe('API: sistemas NET da Biblioteca', () => {
  it('cria, monta andares e componentes, edita e apaga', async () => {
    const created = await call('POST', `campanhas/${CAMPAIGN}/sistemas`, {
      nome: 'Arasaka',
      dificuldade: 'incomum',
    });
    expect(created).toMatchObject({ status: 201, body: { nome: 'Arasaka' } });
    const base = `sistemas/${SYSTEM}`;
    await call('POST', `${base}/andares`);
    const { body } = await call('POST', `${base}/andares`, { notas: 'Segundo' });
    const [first, second] = body.andares.map((floor) => floor.id);
    const withPassword = await call('POST', `${base}/andares/${first}/componentes`, {
      tipo: 'senha',
    });
    expect(withPassword.body.andares[0]?.componentes[0]).toMatchObject({ tipo: 'senha', dv: 10 });
    const withIce = await call('POST', `${base}/andares/${second}/componentes`, {
      tipo: 'ice',
      chave: 'lobo',
    });
    const ice = withIce.body.andares[1]!.componentes[0]!;
    expect(ice).toMatchObject({
      nome: 'Lobo',
      per: 6,
      spd: 5,
      atk: 4,
      def: 2,
      rez: { atual: 20, maximo: 20 },
      efeito: 'Morde.',
    });
    const hurt = await call('PATCH', `${base}/componentes/${String(ice.id)}`, { rez_atual: 7 });
    expect(hurt.body.andares[1]!.componentes[0]).toMatchObject({ rez: { atual: 7, maximo: 20 } });
    const branched = await call('POST', `${base}/ramos`, { andar_id: second });
    expect(branched.body.ramos[0]!.andares[0]!.andar).toBe(3);
    const moved = await call('PATCH', `${base}/andares/${second}`, { mover: 'subir' });
    expect(moved.body.andares[0]!.id).toBe(second);
    const emptied = await call('DELETE', `${base}/componentes/${String(ice.id)}`);
    expect(emptied.body.andares[0]!.componentes).toEqual([]);
    expect((await call('PATCH', base, { nome: 'Militech' })).body.nome).toBe('Militech');
    expect((await call('DELETE', base)).status).toBe(204);
    expect((await failure('GET', base)).status).toBe(404);
  });

  it('só aceita o que existe no livro e nas tabelas', async () => {
    const base = `sistemas/${SYSTEM}`;
    const floor = (await call('POST', `${base}/andares`)).body.andares[0]!.id;
    for (const body of [
      { tipo: 'ice', chave: 'inventado' },
      { tipo: 'senha', dv: 30 },
      { tipo: 'controle', chave: 'laser-orbital' },
      { tipo: 'firewall' },
      { tipo: 'senha', dano: 6 },
    ])
      expect((await failure('POST', `${base}/andares/${floor}/componentes`, body)).status).toBe(
        422,
      );
    expect((await failure('POST', `${base}/ramos`, { andar_id: floor })).status).toBe(422);
    expect((await failure('DELETE', `${base}/andares/nada`)).status).toBe(404);
  });

  it('o jogador não lê nem descobre que existe, e outra campanha não tem', async () => {
    db.role = 'player';
    expect((await failure('GET', `campanhas/${CAMPAIGN}/sistemas`)).status).toBe(403);
    expect((await failure('GET', `campanhas/${CAMPAIGN}/sistemas/opcoes`)).status).toBe(403);
    expect((await failure('POST', `campanhas/${CAMPAIGN}/sistemas`, { nome: 'X' })).status).toBe(
      403,
    );
    for (const method of ['GET', 'DELETE'])
      expect((await failure(method, `sistemas/${SYSTEM}`)).status).toBe(404);
    db.role = 'gm';
    db.systemId = 'dnd5e';
    expect((await failure('GET', `campanhas/${CAMPAIGN}/sistemas`)).status).toBe(422);
  });

  it('exige a chave com a permissão da Biblioteca para mudar', () => {
    for (const [method, path] of [
      ['POST', `campanhas/${CAMPAIGN}/sistemas`],
      ['PATCH', `sistemas/${SYSTEM}`],
      ['DELETE', `sistemas/${SYSTEM}`],
      ['POST', `sistemas/${SYSTEM}/andares`],
      ['POST', `sistemas/${SYSTEM}/ramos`],
      ['PATCH', `sistemas/${SYSTEM}/componentes/x`],
    ] as const)
      expect(matchRoute(method, path).route?.scope).toBe('biblioteca');
    expect(matchRoute('POST', `personagens/${CHARACTER}/edinhos`).route?.scope).toBe('personagens');
  });
});

describe('API: edinhos', () => {
  const path = `personagens/${CHARACTER}/edinhos`;
  it('mostra o saldo e só o histórico dos edinhos', async () => {
    const { body } = await call('GET', path);
    expect(body.saldo).toBe(100);
    expect(body.historico).toMatchObject([{ valor: 5, saldo_depois: 5, pelo_mestre: true }]);
  });

  it('envia e retira com descrição', async () => {
    const sent = await call('POST', path, { valor: 50, descricao: 'Trabalho no porto' });
    expect(sent).toMatchObject({ status: 201, body: { saldo: 150 } });
    expect(db.moves).toEqual([{ amount: 50, description: 'Trabalho no porto', debt: false }]);
  });

  it('recusa sem descrição, zero, fração e dívida não aceita, sem gravar nada', async () => {
    for (const body of [
      { valor: 10 },
      { valor: 10, descricao: '   ' },
      { valor: 0, descricao: 'Nada' },
      { valor: 1.5, descricao: 'Troco' },
      { valor: -101, descricao: 'Multa' },
    ])
      expect((await failure('POST', path, body)).status).toBe(422);
    expect(db.moves).toEqual([]);
    const debt = await call('POST', path, {
      valor: -101,
      descricao: 'Multa',
      permitir_divida: true,
    });
    expect(debt.body.saldo).toBe(-1);
  });
});
