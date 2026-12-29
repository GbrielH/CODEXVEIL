import {
  awardCpIp,
  createCpNetSystem,
  deleteCpNetSystem,
  getCpContacts,
  getCpDesk,
  sendCpContact,
  setCpContact,
  getCampaign,
  getCharacter,
  getCpNetSystem,
  listCpNetSystems,
  listMoneyLog,
  moveCpMoney,
  saveCpNetSystem,
  type CpNetSystem,
} from '@codexveil/database';
import {
  CP_MAX_FLOORS,
  CP_MAX_FLOOR_CONTENTS,
  CP_MONEY_KEY,
  CP_MONEY_MAX,
  CP_MONEY_TEXT_MAX,
  CP_MONEY_TEXT_REQUIRED,
  CP_NET_DIFFICULTIES,
  CP_NET_DVS,
  CP_NET_KINDS,
  addNetBranch,
  addNetContent,
  addNetFloor,
  canBranchFrom,
  cpDefenseTypes,
  cpDemons,
  cpNetDifficulties,
  cpNetKinds,
  moveNetFloor,
  netContent,
  netContentTitle,
  netFloors,
  netLife,
  netMaxLife,
  netOptions,
  netSystemIssues,
  newNetFloor,
  nodeTarget,
  parseCyberpunkSheet,
  parseNetSystem,
  removeNetBranch,
  removeNetContent,
  removeNetFloor,
  updateNetContent,
  updateNetFloor,
  withNetLife,
  type CpNetContent,
  type CpNetFloor,
  type CpNetSystemData,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { uuidSchema } from '@codexveil/validation';
import { z } from 'zod';
import { campaignBookPacks, loadCyberpunkBook } from '@/lib/books';
import { ApiError, invalid, notFound, paginate, parseWith } from './http';
import type { ApiCall, ApiReply, ApiRoute } from './routes';

/** Rotas do Cyberpunk RED: sistemas NET da Biblioteca (só o mestre) e edinhos do personagem. */
export const cyberpunkRoutes: ApiRoute[] = [];
const route = (definition: ApiRoute) => cyberpunkRoutes.push(definition);

const id = (call: ApiCall) => {
  const value = call.params.id ?? '';
  if (!uuidSchema.safeParse(value).success) throw notFound();
  return value;
};
const ok = (body: unknown, status = 200, targetId?: string): ApiReply => ({
  status,
  body,
  ...(targetId ? { targetId } : {}),
});

// --- Contatos e PM -------------------------------------------------------------------------------

async function cpCampaign(call: ApiCall) {
  const campaign = await getCampaign(call.context.client, id(call), call.context.userId);
  if (!campaign) throw notFound('a campanha');
  if (campaign.role !== 'gm')
    throw new ApiError(403, 'sem_permissao', 'Só o mestre administra esta campanha.');
  if (campaign.systemId !== 'cyberpunk-red')
    throw invalid('Escolha uma campanha de Cyberpunk RED.');
  return campaign;
}

async function agendaOwner(call: ApiCall) {
  const character = await getCharacter(call.context.client, id(call), call.context.userId);
  if (
    !character ||
    character.systemId !== 'cyberpunk-red' ||
    !character.campaign ||
    !character.viewer.isOwner ||
    character.viewer.membership?.role !== 'player'
  )
    throw notFound('a agenda');
  return character;
}

route({
  method: 'GET',
  path: 'personagens/:id/contatos',
  scope: 'ler',
  handler: async (call) => {
    const character = await agendaOwner(call);
    const agenda = await getCpContacts(call.context.client, character.id);
    return ok({
      contatos: agenda.contacts.map((entry) => ({
        id: entry.id,
        nome: entry.name,
        foto: entry.photo,
        linha: entry.line,
        enviado_por: entry.sentBy,
      })),
      destinatarios: agenda.people.map((entry) => ({ id: entry.id, nome: entry.name })),
    });
  },
});

route({
  method: 'POST',
  path: 'personagens/:id/contatos',
  scope: 'personagens',
  audit: { action: 'contato.enviar', target: 'personagem' },
  handler: async (call) => {
    const character = await agendaOwner(call);
    const input = parseWith(
      z.object({ para: uuidSchema, contato: uuidSchema.optional() }).strict(),
      call.body,
    );
    await sendCpContact(
      call.context.client,
      character.id,
      input.para,
      input.contato ?? character.id,
    );
    return ok({ enviado: true });
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/contatos',
  scope: 'biblioteca',
  audit: { action: 'contato.liberar', target: 'campanha' },
  handler: async (call) => {
    const campaign = await cpCampaign(call);
    const input = parseWith(
      z
        .object({
          pessoa: uuidSchema,
          ficha_completa: z.boolean().default(false),
          linha: z.string().trim().min(1).max(200).optional(),
          todos: z.boolean().default(false),
          personagens: z.array(uuidSchema).default([]),
          retirar: z.boolean().default(false),
        })
        .strict(),
      call.body,
    );
    if (!input.retirar && (!input.linha || (!input.todos && !input.personagens.length)))
      throw invalid('Informe a linha pública e quem recebe o contato.');
    await setCpContact(
      call.context.client,
      campaign.id,
      {
        id: input.pessoa,
        full: input.ficha_completa,
        line: input.linha ?? null,
        everyone: input.todos,
        recipients: input.personagens,
      },
      input.retirar,
    );
    return ok({ liberado: !input.retirar });
  },
});

route({
  method: 'GET',
  path: 'campanhas/:id/pm',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await cpCampaign(call);
    const desk = await getCpDesk(call.context.client, campaign.id);
    if (!desk) throw notFound('a campanha');
    return ok({
      personagens: desk.people.map(({ id, name, points }) => ({ id, nome: name, pm: points })),
      historico: desk.history.map((entry) => ({
        personagem: entry.name,
        pm: entry.amount,
        saldo: entry.balance,
        motivo: entry.reason,
        em: entry.at,
      })),
    });
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/pm',
  scope: 'personagens',
  audit: { action: 'pm.conceder', target: 'campanha' },
  handler: async (call) => {
    const campaign = await cpCampaign(call);
    const input = parseWith(
      z
        .object({
          motivo: z.string().trim().min(1).max(200),
          ganhos: z
            .array(
              z
                .object({ personagem: uuidSchema, pm: z.number().int().min(1).max(1_000_000) })
                .strict(),
            )
            .min(1),
        })
        .strict(),
      call.body,
    );
    const awards = Object.fromEntries(input.ganhos.map((entry) => [entry.personagem, entry.pm]));
    if (Object.keys(awards).length !== input.ganhos.length)
      throw invalid('Informe cada personagem uma única vez.');
    await awardCpIp(call.context.client, campaign.id, awards, input.motivo);
    return ok({ concedidos: input.ganhos.length });
  },
});

// --- Sistemas NET ---------------------------------------------------------------------------------

async function gmCampaign(call: ApiCall, campaignId = id(call)) {
  const campaign = await getCampaign(call.context.client, campaignId, call.context.userId);
  if (!campaign) throw notFound('a campanha');
  if (campaign.role === 'player')
    throw new ApiError(403, 'sem_permissao', 'Só o mestre da campanha vê e monta os sistemas NET.');
  if (campaign.systemId !== 'cyberpunk-red')
    throw invalid('Sistemas NET são do Cyberpunk RED: esta campanha é de outro sistema.');
  return campaign;
}
/** Para o jogador o banco não entrega a linha: ele recebe 404, sem saber que o sistema existe. */
async function systemOf(call: ApiCall): Promise<CpNetSystem> {
  const system = await getCpNetSystem(call.context.client, id(call));
  if (!system) throw notFound('o sistema');
  return system;
}

const contentView = (content: CpNetContent) => ({
  id: content.id,
  tipo: content.kind,
  nome: netContentTitle(content),
  ...('dv' in content ? { dv: content.dv } : {}),
  ...(content.kind === 'controle'
    ? {
        chave: content.target,
        efeito: nodeTarget(content.target).text,
        pv: { atual: netLife(content), maximo: netMaxLife(content) },
      }
    : {}),
  ...(content.kind === 'ice'
    ? {
        chave: content.key,
        classe: content.class,
        per: content.per,
        spd: content.spd,
        atk: content.atk,
        def: content.def,
        rez: { atual: content.rez, maximo: content.maxRez },
        efeito: content.text,
      }
    : {}),
  ...(content.kind === 'demonio'
    ? {
        chave: content.key,
        interface: cpDemons[content.key].interface,
        acoes_net: cpDemons[content.key].actions,
        combate: cpDemons[content.key].combat,
        rez: { atual: content.rez, maximo: netMaxLife(content) },
      }
    : {}),
  notas: content.notes,
});
const floorView = (floor: CpNetFloor, index: number) => ({
  id: floor.id,
  andar: index + 1,
  notas: floor.notes,
  componentes: floor.contents.map(contentView),
});
const systemView = (system: CpNetSystem) => ({
  id: system.id,
  campanha_id: system.campaignId,
  versao: system.version,
  nome: system.name,
  descricao: system.data.description,
  notas: system.data.notes,
  dificuldade: system.data.difficulty,
  andares: system.data.floors.map(floorView),
  /** Caminhos que saem de um andar do principal; a contagem segue a do andar de origem. */
  ramos: system.data.branches.map((branch) => {
    const start = system.data.floors.findIndex((floor) => floor.id === branch.from) + 1;
    return {
      id: branch.id,
      sai_de: branch.from,
      andares: branch.floors.map((floor, index) => floorView(floor, start + index)),
    };
  }),
  avisos: netSystemIssues(system.data),
  atualizado_em: system.updatedAt,
});

const save = async (
  call: ApiCall,
  system: CpNetSystem,
  data: CpNetSystemData,
  name?: string,
  status = 200,
) =>
  ok(
    systemView(
      await saveCpNetSystem(call.context.client, system, {
        data,
        ...(name === undefined ? {} : { name }),
      }),
    ),
    status,
    system.id,
  );

const difficulty = z.enum(CP_NET_DIFFICULTIES, {
  error: `Use uma destas dificuldades: ${CP_NET_DIFFICULTIES.join(', ')}.`,
});
const systemFields = {
  nome: z
    .string()
    .trim()
    .min(1, 'Dê um nome ao sistema.')
    .max(80)
    .regex(/^[^\r\n]*$/),
  descricao: z.string().trim().max(2000),
  notas: z.string().trim().max(4000),
  dificuldade: difficulty,
};

route({
  method: 'GET',
  path: 'campanhas/:id/sistemas',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await gmCampaign(call);
    return ok(
      paginate(
        (await listCpNetSystems(call.context.client, campaign.id)).map(systemView),
        call.query,
      ),
    );
  },
});

route({
  method: 'GET',
  path: 'campanhas/:id/sistemas/opcoes',
  scope: 'ler',
  handler: async (call) => {
    const campaign = await gmCampaign(call);
    const book = await loadCyberpunkBook(
      call.context.client,
      await campaignBookPacks(call.context.client, campaign),
    );
    const options = (kind: 'ice' | 'controle' | 'demonio') =>
      netOptions(book, kind).map(({ key, label, hint }) => ({
        chave: key,
        nome: label,
        resumo: hint,
      }));
    return ok({
      tipos: CP_NET_KINDS.map((kind) => ({
        tipo: kind,
        nome: cpNetKinds[kind].label,
        resumo: cpNetKinds[kind].help,
      })),
      dificuldades: CP_NET_DIFFICULTIES.map((key) => ({
        chave: key,
        ...cpNetDifficulties[key],
      })).map(({ chave, label, dv }) => ({ chave, nome: label, dv })),
      dvs: CP_NET_DVS,
      black_ice: options('ice'),
      demonios: options('demonio'),
      nos_de_controle: netOptions(book, 'controle').map(({ key, label, hint }) => ({
        chave: key,
        nome: label,
        grupo: cpDefenseTypes[nodeTarget(key as Parameters<typeof nodeTarget>[0]).type].label,
        resumo: hint,
      })),
    });
  },
});

route({
  method: 'POST',
  path: 'campanhas/:id/sistemas',
  scope: 'biblioteca',
  audit: { action: 'sistema.criar', target: 'sistema' },
  handler: async (call) => {
    const input = parseWith(
      z.object(systemFields).partial().required({ nome: true }).strict(),
      call.body,
    );
    const campaign = await gmCampaign(call);
    const created = await createCpNetSystem(call.context.client, campaign.id, {
      name: input.nome,
      data: parseNetSystem({
        description: input.descricao,
        notes: input.notas,
        difficulty: input.dificuldade,
      }),
    });
    return ok(systemView(created), 201, created.id);
  },
});

route({
  method: 'GET',
  path: 'sistemas/:id',
  scope: 'ler',
  handler: async (call) => ok(systemView(await systemOf(call))),
});

route({
  method: 'PATCH',
  path: 'sistemas/:id',
  scope: 'biblioteca',
  audit: { action: 'sistema.editar', target: 'sistema' },
  handler: async (call) => {
    const input = parseWith(z.object(systemFields).partial().strict(), call.body);
    if (!Object.keys(input).length)
      throw invalid('Mande `nome`, `descricao`, `notas` ou `dificuldade`.');
    const system = await systemOf(call);
    return save(
      call,
      system,
      {
        ...system.data,
        ...(input.descricao === undefined ? {} : { description: input.descricao }),
        ...(input.notas === undefined ? {} : { notes: input.notas }),
        ...(input.dificuldade === undefined ? {} : { difficulty: input.dificuldade }),
      },
      input.nome,
    );
  },
});

route({
  method: 'DELETE',
  path: 'sistemas/:id',
  scope: 'biblioteca',
  audit: { action: 'sistema.apagar', target: 'sistema' },
  handler: async (call) => {
    await deleteCpNetSystem(call.context.client, (await systemOf(call)).id);
    return ok(null, 204);
  },
});

const floorOf = (system: CpNetSystem, floorId: string) => {
  const floor = netFloors(system.data).find((item) => item.id === floorId);
  if (!floor) throw notFound('este andar no sistema');
  return floor;
};

route({
  method: 'POST',
  path: 'sistemas/:id/andares',
  scope: 'biblioteca',
  audit: { action: 'sistema.andar', target: 'sistema' },
  handler: async (call) => {
    const input = parseWith(
      z
        .object({
          ramo_id: z.string().max(40).optional(),
          notas: z.string().trim().max(1000).optional(),
        })
        .strict(),
      call.body ?? {},
    );
    const system = await systemOf(call);
    const branch = system.data.branches.find((item) => item.id === input.ramo_id);
    if (input.ramo_id && !branch) throw notFound('este ramo no sistema');
    if ((branch?.floors ?? system.data.floors).length >= CP_MAX_FLOORS)
      throw invalid(`Cada caminho tem até ${CP_MAX_FLOORS} andares.`);
    return save(
      call,
      system,
      addNetFloor(
        system.data,
        { ...newNetFloor(), notes: input.notas ?? '' },
        input.ramo_id ?? null,
      ),
      undefined,
      201,
    );
  },
});

route({
  method: 'PATCH',
  path: 'sistemas/:id/andares/:andar',
  scope: 'biblioteca',
  audit: { action: 'sistema.andar', target: 'sistema' },
  handler: async (call) => {
    const input = parseWith(
      z
        .object({
          notas: z.string().trim().max(1000),
          mover: z.enum(['subir', 'descer'], { error: 'Use `subir` ou `descer`.' }),
        })
        .partial()
        .strict(),
      call.body,
    );
    if (!Object.keys(input).length) throw invalid('Mande `notas` ou `mover`.');
    const system = await systemOf(call);
    const floor = floorOf(system, call.params.andar ?? '');
    let data = system.data;
    if (input.notas !== undefined)
      data = updateNetFloor(data, floor.id, (item) => ({ ...item, notes: input.notas! }));
    if (input.mover) data = moveNetFloor(data, floor.id, input.mover === 'subir' ? -1 : 1);
    return save(call, system, data);
  },
});

route({
  method: 'DELETE',
  path: 'sistemas/:id/andares/:andar',
  scope: 'biblioteca',
  audit: { action: 'sistema.andar', target: 'sistema' },
  handler: async (call) => {
    const system = await systemOf(call);
    return save(
      call,
      system,
      removeNetFloor(system.data, floorOf(system, call.params.andar ?? '').id),
    );
  },
});

route({
  method: 'POST',
  path: 'sistemas/:id/ramos',
  scope: 'biblioteca',
  audit: { action: 'sistema.ramo', target: 'sistema' },
  handler: async (call) => {
    const input = parseWith(z.object({ andar_id: z.string().max(40) }).strict(), call.body);
    const system = await systemOf(call);
    if (!canBranchFrom(system.data, input.andar_id))
      throw invalid(
        'O ramo sai de um andar do caminho principal, do segundo em diante.',
        'andar_id',
      );
    if (system.data.branches.length >= 10) throw invalid('Cada sistema tem até 10 ramos.');
    return save(call, system, addNetBranch(system.data, input.andar_id), undefined, 201);
  },
});

route({
  method: 'DELETE',
  path: 'sistemas/:id/ramos/:ramo',
  scope: 'biblioteca',
  audit: { action: 'sistema.ramo', target: 'sistema' },
  handler: async (call) => {
    const system = await systemOf(call);
    const branchId = call.params.ramo ?? '';
    if (!system.data.branches.some((branch) => branch.id === branchId))
      throw notFound('este ramo no sistema');
    return save(call, system, removeNetBranch(system.data, branchId));
  },
});

route({
  method: 'POST',
  path: 'sistemas/:id/andares/:andar/componentes',
  scope: 'biblioteca',
  audit: { action: 'sistema.componente', target: 'sistema' },
  handler: async (call) => {
    const input = parseWith(
      z
        .object({
          tipo: z.enum(CP_NET_KINDS, { error: `Use um destes tipos: ${CP_NET_KINDS.join(', ')}.` }),
          chave: z.string().trim().min(1).max(80).optional(),
          dv: z.number().int().optional(),
          notas: z.string().trim().max(1000).optional(),
        })
        .strict(),
      call.body,
    );
    const { client } = call.context;
    const system = await systemOf(call);
    const floor = floorOf(system, call.params.andar ?? '');
    if (floor.contents.length >= CP_MAX_FLOOR_CONTENTS)
      throw invalid(`Cada andar guarda até ${CP_MAX_FLOOR_CONTENTS} componentes.`);
    const book = await loadCyberpunkBook(
      client,
      input.tipo === 'ice'
        ? await campaignBookPacks(client, await gmCampaign(call, system.campaignId))
        : [],
    );
    const content = netContent(
      book,
      { kind: input.tipo, key: input.chave, dv: input.dv, notes: input.notas },
      system.data.difficulty,
    );
    if (!content)
      throw input.tipo === 'senha' || input.tipo === 'arquivo'
        ? invalid(
            `A DV vai de 6 a 12${input.tipo === 'arquivo' ? ', ou 0 para arquivo sem DV' : ''}.`,
            'dv',
          )
        : invalid(
            'Escolha não encontrada. Use uma `chave` (e DV de 6 a 12 no nó de controle) de `GET /campanhas/{id}/sistemas/opcoes`.',
            'chave',
          );
    return save(call, system, addNetContent(system.data, floor.id, content), undefined, 201);
  },
});

const contentOf = (system: CpNetSystem, contentId: string) => {
  const content = netFloors(system.data)
    .flatMap((floor) => floor.contents)
    .find((item) => item.id === contentId);
  if (!content) throw notFound('este componente no sistema');
  return content;
};

route({
  method: 'PATCH',
  path: 'sistemas/:id/componentes/:componente',
  scope: 'biblioteca',
  audit: { action: 'sistema.componente', target: 'sistema' },
  handler: async (call) => {
    const input = parseWith(
      z
        .object({
          dv: z.number().int().min(0).max(12),
          rez_atual: z.number().int().min(0).max(200),
          pv_atual: z.number().int().min(0).max(200),
          notas: z.string().trim().max(1000),
        })
        .partial()
        .strict(),
      call.body,
    );
    if (!Object.keys(input).length)
      throw invalid('Mande `dv`, `rez_atual`, `pv_atual` ou `notas`.');
    const system = await systemOf(call);
    const content = contentOf(system, call.params.componente ?? '');
    let next = content;
    if (input.dv !== undefined) {
      if (!('dv' in next)) throw invalid('Este componente não tem DV.', 'dv');
      if (input.dv < 6 && !(next.kind === 'arquivo' && input.dv === 0))
        throw invalid('A DV vai de 6 a 12 (arquivo também aceita 0, sem DV).', 'dv');
      next = { ...next, dv: input.dv };
    }
    const life = input.rez_atual ?? input.pv_atual;
    if (life !== undefined) {
      const field = input.rez_atual === undefined ? 'pv_atual' : 'rez_atual';
      if ((next.kind === 'controle') !== (field === 'pv_atual') || !netMaxLife(next))
        throw invalid(
          '`rez_atual` é do Black ICE e do demônio; `pv_atual`, da defesa de um nó de controle.',
          field,
        );
      if (life > netMaxLife(next)) throw invalid(`O máximo aqui é ${netMaxLife(next)}.`, field);
      next = withNetLife(next, life);
    }
    if (input.notas !== undefined) next = { ...next, notes: input.notas };
    return save(
      call,
      system,
      updateNetContent(system.data, content.id, () => next),
    );
  },
});

route({
  method: 'DELETE',
  path: 'sistemas/:id/componentes/:componente',
  scope: 'biblioteca',
  audit: { action: 'sistema.componente', target: 'sistema' },
  handler: async (call) => {
    const system = await systemOf(call);
    return save(
      call,
      system,
      removeNetContent(system.data, contentOf(system, call.params.componente ?? '').id),
    );
  },
});

// --- Edinhos ----------------------------------------------------------------------------------------

async function walletOf(call: ApiCall) {
  const character = await getCharacter(call.context.client, id(call), call.context.userId);
  if (!character) throw notFound('o personagem');
  if (character.systemId !== 'cyberpunk-red')
    throw invalid('Edinhos são do Cyberpunk RED: esta ficha é de outro sistema.');
  return character;
}
const historyView = async (call: ApiCall, characterId: string) =>
  (await listMoneyLog(call.context.client, characterId))
    .filter((entry) => entry.resourceKey === CP_MONEY_KEY)
    .map((entry) => ({
      id: entry.id,
      em: entry.createdAt,
      valor: entry.amount,
      descricao: entry.description,
      saldo_depois: entry.balance,
      pelo_mestre: entry.byGm,
    }));

route({
  method: 'GET',
  path: 'personagens/:id/edinhos',
  scope: 'ler',
  handler: async (call) => {
    const character = await walletOf(call);
    return ok({
      saldo: parseCyberpunkSheet(character.sheet).money,
      historico: await historyView(call, character.id),
    });
  },
});

route({
  method: 'POST',
  path: 'personagens/:id/edinhos',
  scope: 'personagens',
  audit: { action: 'edinhos.mover', target: 'personagem' },
  handler: async (call) => {
    const input = parseWith(
      z
        .object({
          valor: z
            .number({ error: 'Mande `valor`: positivo entra, negativo sai.' })
            .int('O valor é um número inteiro.')
            .min(-CP_MONEY_MAX)
            .max(CP_MONEY_MAX)
            .refine((value) => value !== 0, 'O valor não pode ser zero.'),
          descricao: z
            .string({ error: CP_MONEY_TEXT_REQUIRED })
            .trim()
            .min(1, CP_MONEY_TEXT_REQUIRED)
            .max(CP_MONEY_TEXT_MAX),
          /** `true`: aceita que o saldo fique negativo. */
          permitir_divida: z.boolean().default(false),
        })
        .strict(),
      call.body,
    );
    const character = await walletOf(call);
    const { money } = parseCyberpunkSheet(character.sheet);
    if (input.valor < 0 && money + input.valor < 0 && !input.permitir_divida)
      throw invalid(
        `A ficha tem ${money}eb e ficaria em ${money + input.valor}eb. Nada mudou. Para deixar negativo, mande \`"permitir_divida": true\`.`,
        'valor',
      );
    const moved = await moveCpMoney(
      call.context.client,
      character.id,
      input.valor,
      input.descricao,
      input.permitir_divida,
    );
    return ok(
      {
        saldo: moved.money,
        versao: moved.version,
        historico: (await historyView(call, character.id)).slice(0, 5),
      },
      201,
      character.id,
    );
  },
});
