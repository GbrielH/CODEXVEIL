import {
  addCombatants,
  addSceneEntity,
  adjustCharacterResource,
  adjustSceneEntityHp,
  applyCharacterCondition,
  createEncounter,
  getCampaign,
  getCreature,
  getOpenEncounter,
  getSession,
  listCampaignCharacters,
  listCampaignNpcSheets,
  listCreatureStats,
  listSceneEntities,
  removeCombatant,
  saveEncounterTurn,
  tickCharacterConditions,
  tickSceneEntityConditions,
  toAppError,
  updateCombatant,
  updateEncounterSettings,
  updateSceneEntity,
  type CampaignDetail,
  type Encounter,
  type PartyCharacter,
  type SceneEntity,
} from '@codexveil/database';
import {
  TURN_MODES,
  TURN_ORDER_MODES,
  advanceTurn,
  orderTurns,
  rewindTurn,
  startCombat,
  turnModeLabels,
} from '@codexveil/domain';
import { conditionLabel, conditionsLeftAfter, findSystem } from '@codexveil/rpg-systems';
import { uuidSchema } from '@codexveil/validation';
import { z } from 'zod';
import { sceneDefaults } from '@/lib/scene-defaults';
import { characterCombatState, creatureCombatState } from '@/lib/combat-state';
import { requireScope, type ApiContext } from './auth';
import { ApiError, invalid, notFound, parseWith } from './http';

/**
 * Combate pela API do Muse: as mesmas operações da Mesa do mestre (preparar, iniciativa, turnos,
 * dano e cura, encerrar), com as mesmas consultas da tela. Só o mestre conduz.
 */

interface Entry {
  id: string;
  name: string;
  initiative: number | null;
  tiebreaker: number;
  isDefeated: boolean;
  sortOrder: number;
  hidden: boolean;
  character: PartyCharacter | null;
  entity: SceneEntity | null;
  /** Bloco do registro da Biblioteca (só o Cyberpunk RED usa, para o ferimento). */
  stats: unknown;
}

interface Table {
  sessionId: string;
  campaign: CampaignDetail;
  encounter: Encounter | null;
  party: PartyCharacter[];
  npcSheets: PartyCharacter[];
  entities: SceneEntity[];
  ordered: Entry[];
}

/** Lê a mesa da sessão. O jogador recebe 403: o encontro é só do mestre, como na tela. */
async function loadTable({ client, userId }: ApiContext, sessionId: string): Promise<Table> {
  const session = await getSession(client, sessionId);
  if (!session) throw notFound('a sessão');
  const campaign = await getCampaign(client, session.campaignId, userId);
  if (!campaign) throw notFound('a campanha');
  if (campaign.role === 'player')
    throw new ApiError(403, 'sem_permissao', 'Só o mestre conduz o combate.');
  const [encounter, party, npcSheets, entities] = await Promise.all([
    getOpenEncounter(client, session.id),
    listCampaignCharacters(client, campaign.id),
    listCampaignNpcSheets(client, campaign.id),
    listSceneEntities(client, session.id),
  ]);
  const known = [...party, ...npcSheets];
  const creatureIds = [...new Set(entities.flatMap((item) => item.creatureId ?? []))];
  const stats =
    campaign.systemId === 'cyberpunk-red' && creatureIds.length
      ? await listCreatureStats(client, creatureIds)
      : {};
  const entries = (encounter?.combatants ?? []).flatMap((combatant): Entry[] => {
    const entity = entities.find((item) => item.id === combatant.sessionEntityId) ?? null;
    const character = known.find((item) => item.id === combatant.characterId) ?? null;
    const name = entity?.name ?? character?.name;
    if (!name) return [];
    return [
      {
        id: combatant.id,
        name,
        initiative: combatant.initiative,
        tiebreaker: combatant.tiebreaker,
        isDefeated: combatant.isDefeated,
        sortOrder: combatant.sortOrder,
        hidden: combatant.isHidden,
        character,
        entity,
        stats: entity?.creatureId ? (stats[entity.creatureId] ?? null) : null,
      },
    ];
  });
  return {
    sessionId: session.id,
    campaign,
    encounter,
    party,
    npcSheets,
    entities,
    ordered: orderTurns(entries, encounter?.orderMode ?? 'initiative'),
  };
}

const healthOf = (character: PartyCharacter) =>
  character.resources.find((resource) => resource.display === 'health') ?? null;

const STATUS = {
  preparing: 'preparando',
  active: 'em_andamento',
  ended: 'encerrado',
} as const;

function describeEntry(entry: Entry, encounter: Encounter, systemId: string) {
  const track = entry.character ? healthOf(entry.character) : null;
  const wound = entry.character
    ? characterCombatState(systemId, entry.character)
    : (creatureCombatState(
        systemId,
        entry.stats,
        entry.entity ? { current: entry.entity.hpCurrent, max: entry.entity.hpMax } : null,
      )?.status ?? null);
  const conditions = entry.character
    ? entry.character.conditions.map((item) => ({
        key: item.key,
        level: item.level,
        rounds: item.roundsRemaining,
      }))
    : (entry.entity?.conditions ?? []).map((key) => ({
        key,
        level: null,
        rounds: entry.entity?.conditionRounds[key] ?? null,
      }));
  return {
    id: entry.id,
    nome: entry.name,
    tipo: entry.entity ? entry.entity.kind : 'character',
    personagem_id: entry.character?.id ?? null,
    npc_id: entry.entity?.creatureId ?? null,
    iniciativa: entry.initiative,
    desempate: entry.tiebreaker,
    na_vez: entry.id === encounter.activeCombatantId,
    derrotado: entry.isDefeated,
    oculto: entry.hidden,
    pv: entry.entity
      ? {
          atual: entry.entity.hpCurrent,
          max: entry.entity.hpMax,
          temporario: entry.entity.hpTemp,
        }
      : track
        ? { atual: track.current, max: track.max, temporario: track.temp }
        : null,
    ...(wound
      ? {
          ferimento: {
            estado: wound.state,
            nome: wound.name,
            penalidade: wound.penalty,
            conta: wound.parts.map((part) => ({ origem: part.label, valor: part.value })),
            movimento: { move: wound.move.move, metros: wound.move.meters },
            teste_de_morte: wound.deathSave
              ? { abaixo_de: wound.deathSave.target, somar: wound.deathSave.penalty }
              : null,
          },
        }
      : {}),
    condicoes: conditions.map((item) => ({
      chave: item.key,
      nome: conditionLabel(systemId, item.key, item.level),
      rodadas: item.rounds,
    })),
  };
}

function describeTable({ encounter, ordered, campaign }: Table) {
  if (!encounter) return { encontro: null };
  return {
    encontro: {
      id: encounter.id,
      nome: encounter.name,
      situacao: STATUS[encounter.status],
      modo: encounter.mode,
      ordem: encounter.orderMode,
      rodada: encounter.round,
      vez_de: encounter.activeCombatantId,
      participantes: ordered.map((entry) => describeEntry(entry, encounter, campaign.systemId)),
    },
  };
}

const openEncounter = (table: Table): Encounter => {
  if (!table.encounter)
    throw new ApiError(
      409,
      'conflito',
      'Não há combate aberto nesta sessão. Prepare um com POST /sessoes/:id/combate.',
    );
  return table.encounter;
};

export const readCombat = async (context: ApiContext, sessionId: string) =>
  describeTable(await loadTable(context, sessionId));

/** Desempate da iniciativa pela ficha (no D&D, o bônus de iniciativa), como na tela. */
function tiebreakerOf(systemId: string, sheet: unknown): number {
  const system = findSystem(systemId);
  if (!system) return 0;
  try {
    return system.initiativeBonus(system.parseSheet(sheet));
  } catch {
    return 0;
  }
}

const prepareSchema = z
  .object({
    modo: z.enum(TURN_MODES).optional(),
    ordem: z.enum(TURN_ORDER_MODES).optional(),
    nome: z.string().trim().min(1).max(80).optional(),
    /** Quem entra já na criação (como na tela: o grupo e, no combate, as criaturas da cena). */
    incluir_grupo: z.boolean().default(true),
    incluir_cena: z.boolean().optional(),
  })
  .strict();

export async function prepareCombat(context: ApiContext, sessionId: string, body: unknown) {
  const input = parseWith(prepareSchema, body);
  const table = await loadTable(context, sessionId);
  if (table.encounter)
    throw new ApiError(
      409,
      'conflito',
      `Já há turnos abertos nesta sessão (“${table.encounter.name}”). Encerre antes de preparar outros.`,
    );
  const { client } = context;
  const { campaign } = table;
  const mode = input.modo ?? campaign.turnSettings.defaultMode;
  const encounterId = await createEncounter(client, {
    sessionId: table.sessionId,
    campaignId: campaign.id,
    name: input.nome ?? turnModeLabels[mode],
    mode,
    orderMode: input.ordem ?? campaign.turnSettings.defaultOrder,
  });
  const people = [
    ...(input.incluir_grupo
      ? table.party.map((character) => ({
          characterId: character.id,
          tiebreaker: tiebreakerOf(campaign.systemId, character.sheet),
        }))
      : []),
    ...((input.incluir_cena ?? mode === 'combat')
      ? table.entities.map((entity) => ({
          sessionEntityId: entity.id,
          tiebreaker: entity.initiativeBonus,
        }))
      : []),
  ];
  await addCombatants(
    client,
    encounterId,
    campaign.id,
    people.map((person, index) => ({ ...person, initiative: null, sortOrder: (index + 1) * 10 })),
  );
  return readCombat(context, sessionId);
}

const settingsSchema = z
  .object({
    modo: z.enum(TURN_MODES).optional(),
    ordem: z.enum(TURN_ORDER_MODES).optional(),
    nome: z.string().trim().min(1).max(80).optional(),
    /** Ordem manual completa: ids dos participantes, do primeiro ao último. */
    participantes: z.array(uuidSchema).min(1).max(200).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Mande o que mudar.');

export async function updateCombat(context: ApiContext, sessionId: string, body: unknown) {
  const input = parseWith(settingsSchema, body);
  const table = await loadTable(context, sessionId);
  const encounter = openEncounter(table);
  const { client } = context;
  const orderMode = input.participantes ? 'manual' : input.ordem;
  let order: string[] = [];
  if (input.participantes) {
    const ids = new Set(input.participantes);
    if (
      input.ordem === 'initiative' ||
      ids.size !== input.participantes.length ||
      ids.size !== table.ordered.length ||
      table.ordered.some((entry) => !ids.has(entry.id))
    )
      throw invalid(
        'Mande todos os participantes, uma vez cada, na ordem desejada (vale só na ordem "manual").',
        'participantes',
      );
    order = input.participantes;
  } else if (orderMode === 'manual' && encounter.orderMode !== 'manual') {
    // A ordem manual começa igual à da iniciativa, como na tela.
    order = table.ordered.map((entry) => entry.id);
  }
  for (const [index, combatantId] of order.entries())
    await updateCombatant(client, combatantId, { sortOrder: (index + 1) * 10 });
  if (input.modo || orderMode || input.nome)
    await updateEncounterSettings(client, encounter.id, {
      ...(input.modo ? { mode: input.modo } : {}),
      ...(orderMode ? { orderMode } : {}),
      ...(input.nome ? { name: input.nome } : {}),
    });
  return readCombat(context, sessionId);
}

const initiative = z.number().int().min(-100).max(1000).nullable();
const addSchema = z
  .object({
    personagem_id: uuidSchema.optional(),
    npc_id: uuidSchema.optional(),
    token_id: uuidSchema.optional(),
    nome: z.string().trim().min(1).max(120).optional(),
    pv_max: z.number().int().min(0).max(100_000).optional(),
    iniciativa: initiative.optional(),
    oculto: z.boolean().default(false),
  })
  .strict();

/** Quem o token do mapa representa. */
async function tokenTarget({ client }: ApiContext, campaignId: string, tokenId: string) {
  const { data, error } = await client
    .from('map_tokens')
    .select('campaign_id, character_id, creature_id, label')
    .eq('id', tokenId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data || data.campaign_id !== campaignId) throw notFound('o token nesta campanha');
  return data;
}

/** Põe alguém no combate: personagem, NPC da biblioteca, token do mapa ou um avulso com nome. */
export async function addParticipant(context: ApiContext, sessionId: string, body: unknown) {
  const input = parseWith(addSchema, body);
  const { client } = context;
  const table = await loadTable(context, sessionId);
  const encounter = openEncounter(table);
  const { campaign } = table;
  const chosen = [input.personagem_id, input.npc_id, input.token_id].filter(Boolean).length;
  if (chosen > 1 || (chosen === 0 && !input.nome))
    throw invalid(
      'Mande só um: `personagem_id`, `npc_id`, `token_id`, ou um `nome` para alguém avulso.',
    );
  const token = input.token_id ? await tokenTarget(context, campaign.id, input.token_id) : null;
  const characterId = input.personagem_id ?? token?.character_id;
  const creatureId = input.npc_id ?? token?.creature_id;
  const base = {
    initiative: input.iniciativa ?? null,
    sortOrder: Math.max(0, ...table.ordered.map((entry) => entry.sortOrder)) + 10,
    isHidden: input.oculto,
  };
  const before = new Set(encounter.combatants.map((combatant) => combatant.id));

  if (characterId) {
    const character = [...table.party, ...table.npcSheets].find((item) => item.id === characterId);
    if (!character) throw notFound('o personagem nesta campanha');
    if (encounter.combatants.some((combatant) => combatant.characterId === characterId))
      throw new ApiError(409, 'conflito', `${character.name} já está no combate.`);
    await addCombatants(client, encounter.id, campaign.id, [
      { ...base, characterId, tiebreaker: tiebreakerOf(campaign.systemId, character.sheet) },
    ]);
  } else {
    // NPC, monstro ou avulso entra primeiro na cena (é ela que guarda a vida), como na tela.
    const creature = creatureId ? await getCreature(client, creatureId, false) : null;
    if (creatureId && creature?.campaignId !== campaign.id)
      throw notFound('o NPC nesta campanha');
    const defaults = creature
      ? sceneDefaults(
          campaign.systemId,
          (await listCreatureStats(client, [creature.id]))[creature.id],
        )
      : null;
    const entity = await addSceneEntity(client, {
      sessionId: table.sessionId,
      campaignId: campaign.id,
      creatureId: creature?.id ?? null,
      kind: creature?.kind ?? 'monster',
      name: (input.nome ?? token?.label ?? creature?.name ?? 'Participante').slice(0, 120),
      hpMax: input.pv_max ?? defaults?.hitPoints ?? null,
      armorClass: defaults?.armorClass ?? null,
      initiativeBonus: defaults?.initiativeBonus ?? 0,
      sortOrder: table.entities.length * 10,
    });
    await addCombatants(client, encounter.id, campaign.id, [
      { ...base, sessionEntityId: entity.id, tiebreaker: entity.initiativeBonus },
    ]);
  }
  const after = await loadTable(context, sessionId);
  const added = after.ordered.find((entry) => !before.has(entry.id));
  return { id: added?.id ?? null, ...describeTable(after) };
}

/** Sessão e participante a partir do id dele; quem não é mestre não o encontra (RLS). */
async function participantOf(context: ApiContext, combatantId: string) {
  const { client } = context;
  const { data: combatant, error } = await client
    .from('encounter_combatants')
    .select('encounter_id')
    .eq('id', combatantId)
    .maybeSingle();
  if (error) throw toAppError(error);
  const { data: encounter, error: encounterError } = combatant
    ? await client
        .from('encounters')
        .select('session_id')
        .eq('id', combatant.encounter_id)
        .neq('status', 'ended')
        .maybeSingle()
    : { data: null, error: null };
  if (encounterError) throw toAppError(encounterError);
  if (!encounter) throw notFound('o participante num combate aberto');
  const table = await loadTable(context, encounter.session_id);
  const entry = table.ordered.find((item) => item.id === combatantId);
  if (!entry) throw notFound('o participante num combate aberto');
  return { table, entry };
}

const patchSchema = z
  .object({
    iniciativa: initiative.optional(),
    oculto: z.boolean().optional(),
    derrotado: z.boolean().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'Mande o que mudar.');

export async function updateParticipant(context: ApiContext, combatantId: string, body: unknown) {
  const input = parseWith(patchSchema, body);
  const { table, entry } = await participantOf(context, combatantId);
  await updateCombatant(context.client, entry.id, {
    ...(input.iniciativa === undefined ? {} : { initiative: input.iniciativa }),
    ...(input.oculto === undefined ? {} : { isHidden: input.oculto }),
    ...(input.derrotado === undefined ? {} : { isDefeated: input.derrotado }),
  });
  return readCombat(context, table.sessionId);
}

/** Tira do combate; a criatura continua na cena, como na tela. */
export async function removeParticipant(context: ApiContext, combatantId: string) {
  const { entry } = await participantOf(context, combatantId);
  await removeCombatant(context.client, entry.id);
}

const hpSchema = z
  .object({
    operacao: z.enum(['dano', 'cura'], { error: 'A `operacao` é "dano" ou "cura".' }),
    valor: z.number().int().min(1, 'O valor precisa ser maior que zero.').max(100_000),
  })
  .strict();

export async function changeHp(context: ApiContext, combatantId: string, body: unknown) {
  const input = parseWith(hpSchema, body);
  const operation = input.operacao === 'dano' ? 'damage' : 'heal';
  const { table, entry } = await participantOf(context, combatantId);
  if (entry.entity) {
    if (entry.entity.hpMax === null && entry.entity.hpCurrent === null)
      throw invalid(`${entry.name} não tem pontos de vida definidos na cena.`);
    await adjustSceneEntityHp(context.client, entry.entity.id, operation, input.valor);
  } else if (entry.character) {
    // A vida do personagem mora na ficha dele: pede também a permissão de personagens.
    requireScope(context, 'personagens');
    const track = healthOf(entry.character);
    if (!track) throw invalid(`A ficha de ${entry.name} não tem uma trilha de vida.`);
    await adjustCharacterResource(context.client, track.id, operation, input.valor);
  }
  return readCombat(context, table.sessionId);
}

/** Fim do turno: as condições com duração perdem 1 rodada (mesma regra da tela). */
async function tickConditions({ client }: ApiContext, systemId: string, entry: Entry) {
  if (entry.character) {
    const { id: characterId, conditions } = entry.character;
    if (!conditions.some((item) => item.roundsRemaining !== null)) return;
    const ended = await tickCharacterConditions(client, characterId);
    const remaining = conditions.map((item) => item.key).filter((key) => !ended.includes(key));
    for (const next of conditionsLeftAfter(systemId, ended, remaining))
      await applyCharacterCondition(client, characterId, next);
    return;
  }
  if (!entry.entity || !Object.keys(entry.entity.conditionRounds).length) return;
  const ended = await tickSceneEntityConditions(client, entry.entity.id);
  const remaining = entry.entity.conditions.filter((key) => !ended.includes(key));
  const left = conditionsLeftAfter(systemId, ended, remaining);
  if (left.length)
    await updateSceneEntity(client, entry.entity.id, { conditions: [...remaining, ...left] });
}

export type CombatStep = 'comecar' | 'proximo' | 'anterior' | 'encerrar';

export async function stepCombat(context: ApiContext, sessionId: string, step: CombatStep) {
  const table = await loadTable(context, sessionId);
  const encounter = openEncounter(table);
  const { client } = context;
  if (step === 'encerrar') {
    await saveEncounterTurn(client, encounter.id, encounter.version, {
      status: 'ended',
      round: encounter.round,
      activeCombatantId: null,
    });
    return { encontro: null, encerrado: encounter.id };
  }
  if (step === 'comecar' && encounter.status === 'active')
    throw new ApiError(409, 'conflito', 'Os turnos já começaram. Use /combate/proximo.');
  if (step !== 'comecar' && encounter.status !== 'active')
    throw new ApiError(409, 'conflito', 'Os turnos ainda não começaram. Use /combate/comecar.');
  if (!table.ordered.length) throw invalid('Ponha alguém no combate antes de começar.');

  const state = { round: encounter.round, activeCombatantId: encounter.activeCombatantId };
  const next =
    step === 'comecar'
      ? startCombat(table.ordered)
      : step === 'proximo'
        ? advanceTurn(table.ordered, state)
        : rewindTurn(table.ordered, state);
  await saveEncounterTurn(client, encounter.id, encounter.version, { status: 'active', ...next });
  // No início do turno, o participante recupera ação, ação bônus, movimento e reação.
  if (next.activeCombatantId && step !== 'anterior')
    await updateCombatant(client, next.activeCombatantId, {
      turnState: { action: false, bonusAction: false, movement: false, reaction: false },
    });

  const ending = table.ordered.find((entry) => entry.id === state.activeCombatantId);
  let aviso: string | null = null;
  if (step === 'proximo' && ending) {
    try {
      await tickConditions(context, table.campaign.systemId, ending);
    } catch {
      aviso = `O turno passou, mas a duração das condições de ${ending.name} não foi atualizada (para personagens, a chave precisa da permissão de personagens).`;
    }
  }
  return { ...(await readCombat(context, sessionId)), ...(aviso ? { aviso } : {}) };
}
