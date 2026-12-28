import {
  createCharacterAbility,
  deleteCharacterAbility,
  getCampaign,
  getCharacter,
  listCharacterAbilities,
  listCharacterConditions,
  listCharacterItems,
  updateCharacterAbility,
  type CharacterAbility,
} from '@codexveil/database';
import {
  buildT20Content,
  parseT20Sheet,
  plainT20,
  readT20Gadget,
  t20GadgetLimit,
  t20GadgetSummary,
  type T20Gadget,
} from '@codexveil/rpg-systems/tormenta20';
import { uuidSchema } from '@codexveil/validation';
import { z } from 'zod';
import { campaignBookPacks, loadT20Sources, ownReadyBookPacks } from '@/lib/books';
import { t20Numbers } from '@/lib/character-contents';
import { invalid, notFound, parseWith } from './http';
import type { ApiCall, ApiReply, ApiRoute } from './routes';

/**
 * Engenhocas do inventor (Tormenta20). São habilidades da ficha (`data.gadget`): a API grava a mesma
 * linha que o site e o app, e o resumo sai da mesma conta que aparece na tela.
 */
export const gadgetRoutes: ApiRoute[] = [];
const route = (definition: ApiRoute) => gadgetRoutes.push(definition);

const idOf = (call: ApiCall, name: string) => {
  const value = call.params[name] ?? '';
  if (!uuidSchema.safeParse(value).success) throw notFound();
  return value;
};
const ok = (body: unknown, status = 200): ApiReply => ({ status, body });

const fieldsSchema = z.object({
  nome: z.string().trim().min(1).max(120),
  magia: z.string().trim().min(1).max(120),
  custo: z.number().int().min(0).max(99),
  /** `null`: sem limite combinado. */
  limite_de_usos: z.number().int().min(1).max(99).nullable(),
  descricao: z.string().trim().max(4000),
});

/** A ficha e o que o resumo precisa: números de agora, magias dos livros e as engenhocas. */
async function workshopOf(call: ApiCall) {
  const { client, userId } = call.context;
  const character = await getCharacter(client, idOf(call, 'id'), userId);
  if (!character) throw notFound('o personagem');
  if (character.systemId !== 'tormenta20')
    throw invalid('Engenhocas são dos inventores do Tormenta20. Esta ficha é de outro sistema.');
  const homeId = character.campaign?.id;
  const campaign = homeId ? await getCampaign(client, homeId, userId) : null;
  const [entries, items, conditions, packs] = await Promise.all([
    listCharacterAbilities(client, character.id),
    listCharacterItems(client, character.id),
    listCharacterConditions(client, character.id),
    call.context.key.scopes.includes('livros')
      ? campaign
        ? campaignBookPacks(client, campaign)
        : ownReadyBookPacks(client, userId)
      : [],
  ]);
  const content = buildT20Content(await loadT20Sources(client, packs));
  const sheet = parseT20Sheet(character.sheet);
  const numbers = t20Numbers(
    sheet,
    items,
    conditions.map((condition) => condition.key),
  );
  return {
    character,
    entries: entries.filter((entry) => readT20Gadget(entry.data)),
    spellOf: (name: string) =>
      content.spells.find((spell) => plainT20(spell.name) === plainT20(name)) ?? null,
    ...numbers,
  };
}
type Workshop = Awaited<ReturnType<typeof workshopOf>>;

const gadgetView = (workshop: Workshop, entry: CharacterAbility) => {
  const gadget = readT20Gadget(entry.data)!;
  const spell = workshop.spellOf(gadget.spell);
  const summary = t20GadgetSummary(gadget, spell, workshop.sheet, workshop.derived);
  const facts = (list: readonly { label: string; value: string }[]) =>
    list.map((fact) => ({ nome: fact.label, valor: fact.value }));
  return {
    id: entry.id,
    nome: entry.name,
    magia: gadget.spell,
    custo: gadget.cost,
    usos_hoje: gadget.uses,
    limite_de_usos: gadget.limit,
    descricao: entry.description,
    resumo: {
      destaques: facts(summary.highlights),
      detalhes: facts(summary.rows),
      ordens: summary.orders.map((order) => ({
        nome: order.name,
        custo: order.cost,
        texto: order.text,
      })),
      aviso: summary.note ?? null,
      magia_conhecida: summary.known,
    },
    texto_da_magia: spell?.text ?? null,
  };
};

const CIRCLE_COST = [1, 3, 6, 10, 15];

route({
  method: 'GET',
  path: 'personagens/:id/engenhocas',
  scope: 'ler',
  handler: async (call) => {
    const workshop = await workshopOf(call);
    const { limit, parts } = t20GadgetLimit(workshop.sheet);
    return ok({
      total: workshop.entries.length,
      limite: limit,
      limite_vem_de: parts,
      engenhocas: workshop.entries.map((entry) => gadgetView(workshop, entry)),
    });
  },
});

route({
  method: 'POST',
  path: 'personagens/:id/engenhocas',
  scope: 'personagens',
  audit: { action: 'engenhoca.criar', target: 'personagem' },
  handler: async (call) => {
    const input = parseWith(
      fieldsSchema.partial({ custo: true, limite_de_usos: true, descricao: true }).strict(),
      call.body,
    );
    const workshop = await workshopOf(call);
    const circle = workshop.spellOf(input.magia)?.circle;
    const created = await createCharacterAbility(call.context.client, workshop.character.id, {
      kind: 'other',
      name: input.nome,
      source: 'Engenhoca',
      description: input.descricao ?? '',
      resourceId: null,
      data: {
        gadget: {
          spell: input.magia,
          cost: input.custo ?? (circle ? CIRCLE_COST[circle - 1]! : 1),
          uses: 0,
          limit: input.limite_de_usos ?? null,
        },
      },
    });
    return {
      status: 201,
      body: gadgetView(workshop, created),
      targetId: workshop.character.id,
    };
  },
});

const gadgetOf = (workshop: Workshop, call: ApiCall) => {
  const entry = workshop.entries.find((item) => item.id === idOf(call, 'engenhoca'));
  if (!entry) throw notFound('a engenhoca');
  return entry;
};

route({
  method: 'PATCH',
  path: 'personagens/:id/engenhocas/:engenhoca',
  scope: 'personagens',
  audit: { action: 'engenhoca.editar', target: 'personagem' },
  handler: async (call) => {
    const input = parseWith(
      fieldsSchema
        .extend({ usos_hoje: z.number().int().min(0).max(999) })
        .partial()
        .strict(),
      call.body,
    );
    const workshop = await workshopOf(call);
    const entry = gadgetOf(workshop, call);
    const current = readT20Gadget(entry.data)!;
    const gadget: T20Gadget = {
      spell: input.magia ?? current.spell,
      cost: input.custo ?? current.cost,
      uses: input.usos_hoje ?? current.uses,
      limit: input.limite_de_usos === undefined ? current.limit : input.limite_de_usos,
    };
    const saved = await updateCharacterAbility(
      call.context.client,
      entry.id,
      {
        name: input.nome ?? entry.name,
        source: entry.source,
        description: input.descricao ?? entry.description,
        resourceId: entry.resourceId,
        data: { ...(entry.data as object | null), gadget: { ...gadget } },
      },
      current.uses,
      entry.updatedAt,
    );
    return ok(gadgetView(workshop, saved));
  },
});

route({
  method: 'DELETE',
  path: 'personagens/:id/engenhocas/:engenhoca',
  scope: 'personagens',
  audit: { action: 'engenhoca.excluir', target: 'personagem' },
  handler: async (call) => {
    const workshop = await workshopOf(call);
    const entry = gadgetOf(workshop, call);
    await deleteCharacterAbility(call.context.client, entry.id);
    return ok({ excluida: entry.id });
  },
});
