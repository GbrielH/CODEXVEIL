import {
  adjustCharacterResource,
  adjustSceneEntityHp,
  applyCharacterCondition,
  getCharacterSheetState,
  getOpenEncounter,
  getSessionCast,
  listCampaignCharacters,
  listCampaignNpcSheets,
  listCreatureStats,
  listCreatures,
  listSceneEntities,
  listSessionCastReferences,
  listSessions,
  pickCurrentSession,
  removeCharacterCondition,
  saveCharacterSheet,
  updateSceneEntity,
  type CampaignDetail,
  type Encounter,
  type NpcSheet,
  type PartyCharacter,
  type RealtimeStatus,
  type SceneEntity,
  type SessionCast,
  type SessionCastReferences,
  type SessionSummary,
} from '@codexveil/database';
import { applyDamage, applyHealing, applyTrackOperation } from '@codexveil/domain';
import { conditionsLeftAfter, findSystem } from '@codexveil/rpg-systems';
import { cyberpunkSheetSchema, quickHpChange } from '@codexveil/rpg-systems/cyberpunk-red';
import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useRealtimeRefresh } from '@/lib/hooks';
import { getSupabase } from '@/lib/supabase';
import {
  featuredIds,
  libraryOptions,
  type LibraryOption,
  type Target,
  type TargetCondition,
} from './roster';

/** O que muda no meio do jogo e volta a ser lido a cada aviso do tempo real. */
interface LiveTable {
  party: PartyCharacter[];
  npcSheets: NpcSheet[];
  entities: SceneEntity[];
  encounter: Encounter | null;
}

export interface GmTableData extends LiveTable {
  campaign: CampaignDetail;
  /** Sessão em andamento ou a próxima planejada (`null` quando não há). */
  session: SessionSummary | null;
  library: LibraryOption[];
  creatureStats: Record<string, unknown>;
  featured: string[];
}

async function loadLive(campaignId: string, sessionId: string | null): Promise<LiveTable> {
  const client = getSupabase();
  const [party, npcSheets, entities, encounter] = await Promise.all([
    listCampaignCharacters(client, campaignId),
    listCampaignNpcSheets(client, campaignId),
    sessionId ? listSceneEntities(client, sessionId) : [],
    sessionId ? getOpenEncounter(client, sessionId) : null,
  ]);
  return { party, npcSheets, entities, encounter };
}

/** Tudo da mesa do mestre, pelas mesmas consultas do site. Só chame quando `role` for `gm`. */
export async function loadGmTable(campaign: CampaignDetail): Promise<GmTableData> {
  const client = getSupabase();
  const [sessions, creatures] = await Promise.all([
    listSessions(client, campaign.id),
    listCreatures(client, campaign.id),
  ]);
  const session = pickCurrentSession(sessions);
  const [live, creatureStats, cast, references] = await Promise.all([
    loadLive(campaign.id, session?.id ?? null),
    listCreatureStats(
      client,
      creatures.map((creature) => creature.id),
    ),
    session
      ? getSessionCast(client, session.id).catch((): SessionCast => ({
          creatureIds: [],
          characterIds: [],
        }))
      : { creatureIds: [], characterIds: [] },
    session
      ? listSessionCastReferences(client, session.id).catch((): SessionCastReferences => ({
          script: [],
          board: [],
        }))
      : { script: [], board: [] },
  ]);
  const featured = featuredIds(cast, references);
  return {
    ...live,
    campaign,
    session,
    creatureStats,
    featured,
    library: libraryOptions(campaign.systemId, creatures, creatureStats, featured),
  };
}

export interface GmTableContext extends GmTableData {
  systemId: string;
  /** Campanha arquivada só mostra. */
  canManage: boolean;
  live: RealtimeStatus;
  /** A última leitura falhou: o que está na tela pode estar atrasado. */
  stale: boolean;
  refresh: () => Promise<void>;
  /** Relê também a sessão, a Biblioteca e o elenco. */
  reloadAll: () => void;
  /** Mostra a falha e relê o banco (nada fica como salvo sem confirmação). */
  fail: (title: string, error: unknown) => void;
  adjustHp: (target: Target, operation: 'damage' | 'heal', amount: number) => Promise<void>;
  addCondition: (target: Target, key: string, rounds: number | null) => Promise<void>;
  removeCondition: (target: Target, condition: TargetCondition) => Promise<void>;
}

const Context = createContext<GmTableContext | null>(null);

export function useGmTable(): GmTableContext {
  const value = useContext(Context);
  if (!value) throw new Error('Peça da mesa do mestre fora do GmTableProvider.');
  return value;
}

/**
 * Estado da mesa do mestre no app. Mudanças dos jogadores ou de outro mestre chegam pelo tempo real
 * e cada aviso relê o banco pelas consultas normais, sem apagar a tela nem mostrar carregamento.
 */
export function GmTableProvider({
  data,
  mutate,
  reload,
  children,
}: {
  data: GmTableData;
  mutate: (update: (current: GmTableData) => GmTableData) => void;
  /** Relê tudo (sessão, Biblioteca e elenco), não só o que muda no meio do jogo. */
  reload: () => void;
  children: ReactNode;
}) {
  const toast = useToast();
  const { campaign, session } = data;
  const { id: campaignId, systemId } = campaign;
  const sessionId = session?.id ?? null;
  const [stale, setStale] = useState(false);
  // Só a resposta mais nova vale: uma leitura antiga chegando depois desfaria a mudança.
  const sequence = useRef(0);

  const refresh = async () => {
    const request = ++sequence.current;
    try {
      const live = await loadLive(campaignId, sessionId);
      if (request !== sequence.current) return;
      mutate((current) =>
        (current.session?.id ?? null) === sessionId ? { ...current, ...live } : current,
      );
      setStale(false);
    } catch {
      if (request === sequence.current) setStale(true);
    }
  };

  const live = useRealtimeRefresh(
    `mesa-app:${campaignId}`,
    [
      { table: 'characters', filter: `campaign_id=eq.${campaignId}` },
      { table: 'character_resources' },
      { table: 'character_conditions' },
      { table: 'campaign_members', filter: `campaign_id=eq.${campaignId}` },
      { table: 'session_entities', filter: `campaign_id=eq.${campaignId}` },
      { table: 'encounters', filter: `campaign_id=eq.${campaignId}` },
      { table: 'encounter_combatants', filter: `campaign_id=eq.${campaignId}` },
    ],
    () => void refresh(),
  );
  // Sessão iniciada, concluída ou criada em outra tela: a mesa muda de sessão junto.
  useRealtimeRefresh(
    `mesa-app-sessoes:${campaignId}`,
    [{ table: 'sessions', filter: `campaign_id=eq.${campaignId}` }],
    () =>
      void listSessions(getSupabase(), campaignId)
        .then((sessions) => {
          const next = pickCurrentSession(sessions);
          if (next?.id !== session?.id || next?.status !== session?.status) reload();
        })
        .catch(() => undefined),
  );

  const fail = (title: string, error: unknown) => {
    toast({ tone: 'danger', title, description: failureMessage(error) });
    void refresh();
  };

  // Uma leitura começada antes da mudança não pode desfazê-la na tela.
  const change = (update: (current: GmTableData) => GmTableData) => {
    sequence.current += 1;
    mutate(update);
  };
  const setCharacter = (id: string, edit: (character: PartyCharacter) => PartyCharacter) =>
    change((current) => ({
      ...current,
      party: current.party.map((entry) => (entry.id === id ? edit(entry) : entry)),
      npcSheets: current.npcSheets.map((entry) =>
        entry.id === id ? { ...entry, ...edit(entry) } : entry,
      ),
    }));
  const setEntity = (id: string, edit: (entity: SceneEntity) => SceneEntity) =>
    change((current) => ({
      ...current,
      entities: current.entities.map((entry) => (entry.id === id ? edit(entry) : entry)),
    }));

  /** Cyberpunk: o golpe em quem já está mortalmente ferido (ou a cura) também muda a ficha. */
  const settleMortal = async (
    character: PartyCharacter,
    hpBefore: number,
    operation: 'damage' | 'heal',
    amount: number,
  ) => {
    if (systemId !== 'cyberpunk-red') return;
    const client = getSupabase();
    const state = await getCharacterSheetState(client, character.id);
    const sheet = cyberpunkSheetSchema.safeParse(state?.sheet).data;
    const settled = sheet ? quickHpChange(sheet, hpBefore, operation, amount) : null;
    if (!state || !settled) return;
    await saveCharacterSheet(client, character.id, state.version, { sheet: settled.sheet });
    if (settled.injuryDue)
      toast({
        tone: 'warning',
        title: `${character.name} já estava mortalmente ferido`,
        description:
          'Teste de Morte com +1 de penalidade (já está na ficha). Falta a Lesão Crítica automática: +5 de dano e a lesão rolada na aba Jogo da ficha.',
      });
  };

  const adjustHp = async (target: Target, operation: 'damage' | 'heal', amount: number) => {
    const client = getSupabase();
    if (target.type === 'entity') {
      const { entity } = target;
      const track = { current: entity.hpCurrent ?? 0, max: entity.hpMax, temp: entity.hpTemp };
      const next =
        operation === 'damage' ? applyDamage(track, amount) : applyHealing(track, amount);
      setEntity(entity.id, (entry) => ({ ...entry, hpCurrent: next.current, hpTemp: next.temp }));
      try {
        const saved = await adjustSceneEntityHp(client, entity.id, operation, amount);
        setEntity(entity.id, () => saved);
      } catch (error) {
        fail(`${entity.name}: vida não alterada`, error);
      }
      return;
    }
    const { character } = target;
    const hp = character.resources.find((resource) => resource.display === 'health');
    if (!hp) return;
    // Aparece na hora; o valor definitivo é o que o banco devolver.
    setCharacter(character.id, (entry) => ({
      ...entry,
      resources: entry.resources.map((resource) =>
        resource.id === hp.id
          ? { ...resource, ...applyTrackOperation(resource, operation, amount) }
          : resource,
      ),
    }));
    try {
      const saved = await adjustCharacterResource(client, hp.id, operation, amount);
      setCharacter(character.id, (entry) => ({
        ...entry,
        resources: entry.resources.map((resource) => (resource.id === saved.id ? saved : resource)),
      }));
      await settleMortal(character, hp.current, operation, amount);
    } catch (error) {
      fail(`${character.name}: vida não alterada`, error);
    }
  };

  const saveEntityConditions = async (
    entity: SceneEntity,
    conditions: string[],
    rounds: Record<string, number>,
  ) => {
    const conditionRounds = Object.fromEntries(
      Object.entries(rounds).filter(([key]) => conditions.includes(key)),
    );
    setEntity(entity.id, (entry) => ({ ...entry, conditions, conditionRounds }));
    try {
      const saved = await updateSceneEntity(getSupabase(), entity.id, {
        conditions,
        conditionRounds,
      });
      setEntity(entity.id, () => saved);
    } catch (error) {
      fail(`${entity.name}: condições não salvas`, error);
    }
  };

  const addCondition = async (target: Target, key: string, rounds: number | null) => {
    if (target.type === 'entity') {
      const { entity } = target;
      const nextRounds = { ...entity.conditionRounds };
      if (rounds === null) delete nextRounds[key];
      else nextRounds[key] = rounds;
      await saveEntityConditions(
        entity,
        entity.conditions.includes(key) ? entity.conditions : [...entity.conditions, key],
        nextRounds,
      );
      return;
    }
    const { character } = target;
    // Condições graduais (Exaustão) sobem 1 nível a cada aplicação.
    const maxLevel = findSystem(systemId)?.conditions.find((entry) => entry.key === key)?.maxLevel;
    const now = character.conditions.find((entry) => entry.key === key)?.level ?? 0;
    try {
      await applyCharacterCondition(
        getSupabase(),
        character.id,
        key,
        maxLevel ? Math.min(now + 1, maxLevel) : null,
        rounds,
      );
      await refresh();
    } catch (error) {
      fail(`${character.name}: condição não aplicada`, error);
    }
  };

  const removeCondition = async (target: Target, condition: TargetCondition) => {
    if (target.type === 'entity') {
      const { entity } = target;
      const remaining = entity.conditions.filter((key) => key !== condition.key);
      // Ex.: quem deixa de estar Inconsciente continua Caído.
      const left = conditionsLeftAfter(systemId, [condition.key], remaining);
      await saveEntityConditions(entity, [...remaining, ...left], entity.conditionRounds);
      return;
    }
    const { character } = target;
    try {
      const client = getSupabase();
      await removeCharacterCondition(client, condition.id);
      const remaining = character.conditions
        .filter((entry) => entry.id !== condition.id)
        .map((entry) => entry.key);
      for (const next of conditionsLeftAfter(systemId, [condition.key], remaining))
        await applyCharacterCondition(client, character.id, next);
      await refresh();
    } catch (error) {
      fail(`${character.name}: condição não removida`, error);
    }
  };

  return (
    <Context.Provider
      value={{
        ...data,
        systemId,
        canManage: campaign.status === 'active',
        live,
        stale,
        refresh,
        reloadAll: reload,
        fail,
        adjustHp,
        addCondition,
        removeCondition,
      }}
    >
      {children}
    </Context.Provider>
  );
}
