'use client';

import {
  getOpenEncounter,
  listCampaignCharacters,
  listCampaignNpcSheets,
  listSceneEntities,
  sessionStatusLabels,
  type CampaignNote,
  type CampaignTurnSettings,
  type Encounter,
  type NpcSheet,
  type PartyCharacter,
  type SceneEntity,
  type SessionStatus,
} from '@codexveil/database';
import { visibilityLabels, sessionLabel } from '@codexveil/domain';
import { BookOpen, Eye, Lock, ScrollText } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { LiveBadge } from '@/components/ui/save-status';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { formatDateTime } from '@/lib/format';
import { campaignPath, sessionPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import { CombatTracker } from './combat-tracker';
import { CpImprovement } from './cp-improvement';
import { PartyStatus } from './party-status';
import { RevealPanel, type RevealBlock } from './reveal-panel';
import { SanityPanel } from './sanity-panel';
import { SendMoney } from './send-money';
import { ScenePanel } from './scene-panel';

export interface LibraryOption {
  id: string;
  name: string;
  subtitle: string;
  kind: 'npc' | 'monster';
  /** Da sessão (estrela, bloco do roteiro ou card no quadro): vem primeiro na lista. */
  featured: boolean;
  hitPoints: number | null;
  armorClass: number | null;
  initiativeBonus: number;
}

export interface GmSession {
  id: string;
  number: number | null;
  title: string;
  status: SessionStatus;
  scheduledAt: string | null;
}

export interface GmTableContext {
  campaignId: string;
  systemId: string;
  session: GmSession;
  /** Modo e ordem padrão dos encontros novos (configurações da campanha). */
  turnSettings: CampaignTurnSettings;
  canManage: boolean;
  party: PartyCharacter[];
  /** NPCs e inimigos de ficha completa da campanha (podem entrar no combate). */
  npcSheets: NpcSheet[];
  /** Bloco de cada registro básico da Biblioteca (id → estatísticas). */
  creatureStats: Record<string, unknown>;
  /** Ids (Biblioteca ou ficha completa) da sessão (estrela, bloco do roteiro ou card no quadro). */
  featured: string[];
  entities: SceneEntity[];
  encounter: Encounter | null;
  setParty: (update: (current: PartyCharacter[]) => PartyCharacter[]) => void;
  setEntities: (update: (current: SceneEntity[]) => SceneEntity[]) => void;
  reload: () => Promise<void>;
  /** Mostra a falha e recarrega o estado real do banco (nada fica como "salvo" sem confirmação). */
  fail: (title: string, error: unknown) => void;
}

const Context = createContext<
  (GmTableContext & { live: ReturnType<typeof useRealtimeRefresh> }) | null
>(null);

function useGmTable() {
  const value = useContext(Context);
  if (!value) throw new Error('Peça da mesa do mestre fora do GmTableProvider.');
  return value;
}

/**
 * Estado da mesa do mestre na aba Jogo. Mudanças feitas por jogadores (vida, condições) ou por
 * outros mestres chegam em tempo real; cada evento recarrega os dados pelas consultas normais,
 * que passam pelo RLS. As peças (combate, grupo, cena…) leem daqui, onde quer que estejam na tela.
 */
export function GmTableProvider({
  campaignId,
  systemId,
  session,
  isActive,
  turnSettings,
  initialParty,
  initialNpcSheets,
  creatureStats,
  featured,
  initialEntities,
  initialEncounter,
  children,
}: {
  campaignId: string;
  systemId: string;
  session: GmSession;
  isActive: boolean;
  turnSettings: CampaignTurnSettings;
  initialParty: PartyCharacter[];
  initialNpcSheets: NpcSheet[];
  creatureStats: Record<string, unknown>;
  featured: string[];
  initialEntities: SceneEntity[];
  initialEncounter: Encounter | null;
  children: ReactNode;
}) {
  const { toast } = useToast();
  const [party, setPartyState] = useState(initialParty);
  const [npcSheets, setNpcSheets] = useState(initialNpcSheets);
  const [entities, setEntitiesState] = useState(initialEntities);
  const [encounter, setEncounter] = useState(initialEncounter);

  const reload = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    try {
      const [nextParty, nextEntities, nextEncounter, nextSheets] = await Promise.all([
        listCampaignCharacters(client, campaignId),
        listSceneEntities(client, session.id),
        getOpenEncounter(client, session.id),
        listCampaignNpcSheets(client, campaignId),
      ]);
      setPartyState(nextParty);
      setEntitiesState(nextEntities);
      setEncounter(nextEncounter);
      setNpcSheets(nextSheets);
    } catch (error) {
      console.error('[codexveil] falha ao recarregar a mesa', error);
    }
  }, [campaignId, session.id]);

  const live = useRealtimeRefresh(
    `mesa:${session.id}`,
    [
      { table: 'characters', filter: `campaign_id=eq.${campaignId}` },
      { table: 'character_resources' },
      { table: 'character_conditions' },
      { table: 'campaign_members', filter: `campaign_id=eq.${campaignId}` },
      { table: 'session_entities', filter: `session_id=eq.${session.id}` },
      { table: 'encounters', filter: `session_id=eq.${session.id}` },
      { table: 'encounter_combatants', filter: `campaign_id=eq.${campaignId}` },
    ],
    () => void reload(),
  );

  const value = {
    campaignId,
    systemId,
    session,
    turnSettings,
    canManage: isActive,
    party,
    npcSheets,
    creatureStats,
    featured,
    entities,
    encounter,
    live,
    setParty: setPartyState,
    setEntities: setEntitiesState,
    reload,
    fail: (title: string, error: unknown) => {
      toast({
        tone: 'danger',
        title,
        description: failureMessage(
          error,
          'A alteração não foi salva. Os dados foram recarregados.',
        ),
      });
      void reload();
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Combate: iniciativa, turnos, PV e condições dos combatentes. */
export function GmCombat() {
  return <CombatTracker context={useGmTable()} />;
}

/** Grupo: os personagens vinculados à campanha, com PV e condições ao vivo. */
export function GmParty({
  portraits,
  currentUserId,
}: {
  portraits: Record<string, string>;
  currentUserId: string;
}) {
  const context = useGmTable();
  return (
    <>
      <PartyStatus context={context} portraits={portraits} currentUserId={currentUserId} />
      {context.systemId === 'cyberpunk-red' ? (
        <CpImprovement
          key={context.campaignId}
          campaignId={context.campaignId}
          canManage={context.canManage}
          onSaved={context.reload}
        />
      ) : null}
    </>
  );
}

/** Humanidade (Cyberpunk RED): o grupo e os NPCs, com quem está em cena no topo. */
export function GmSanity() {
  const { party, npcSheets, encounter, featured, canManage } = useGmTable();
  const fighting = new Set(encounter?.combatants.map((entry) => entry.characterId) ?? []);
  return (
    <SanityPanel
      canManage={canManage}
      entries={[
        ...party.map((character) => ({ character, kind: 'pc' as const, now: true })),
        ...npcSheets
          .filter((character) => !character.archivedAt)
          .map((character) => ({
            character,
            kind: 'npc' as const,
            now: fighting.has(character.id) || featured.includes(character.id),
          })),
      ]}
    />
  );
}

/** Edinhos (Cyberpunk RED): o mestre envia e retira de qualquer ficha da campanha. */
export function GmMoney() {
  const { party, npcSheets, canManage, reload } = useGmTable();
  return (
    <SendMoney
      canManage={canManage}
      onSaved={reload}
      characters={[
        ...party.map((character) => ({ character, npc: false })),
        ...npcSheets
          .filter((character) => !character.archivedAt)
          .map((character) => ({ character, npc: true })),
      ]}
    />
  );
}

/** Cena: NPCs e inimigos postos na cena desta sessão. */
export function GmScene({ library }: { library: LibraryOption[] }) {
  return <ScenePanel context={useGmTable()} library={library} />;
}

/** Roteiro da sessão: estado, atalhos para os títulos e notas privadas, e a liberação de blocos. */
export function GmScript({
  outline,
  reveal,
  sessionPublished,
}: {
  outline: { id: string; type: string; text: string }[];
  reveal: RevealBlock[];
  sessionPublished: boolean;
}) {
  const { campaignId, session, canManage, live } = useGmTable();
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={session.status === 'in_progress' ? 'brand' : 'parchment'}>
          {sessionStatusLabels[session.status]}
        </Badge>
        <LiveBadge status={live} />
        {session.scheduledAt ? (
          <span className="text-xs text-fg-muted">{formatDateTime(session.scheduledAt)}</span>
        ) : null}
        <strong className="min-w-0 break-words">
          {sessionLabel(session)}: {session.title}
        </strong>
        <span className="ml-auto flex flex-wrap gap-2">
          <ButtonLink
            href={sessionPath(campaignId, session.id) as Route}
            size="sm"
            variant="secondary"
            icon={<ScrollText className="h-4 w-4" aria-hidden="true" />}
          >
            Abrir roteiro
          </ButtonLink>
          {canManage ? (
            <ButtonLink
              href={sessionPath(campaignId, session.id, '/editar') as Route}
              size="sm"
              variant="ghost"
            >
              Editar roteiro
            </ButtonLink>
          ) : null}
        </span>
      </div>
      <RevealPanel
        sessionId={session.id}
        isPublished={sessionPublished}
        isActive={canManage}
        blocks={reveal}
      />
      <section>
        <h3 className="mb-2 flex items-center gap-2 font-display text-fg-accent">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          Atalhos do roteiro
        </h3>
        {outline.length === 0 ? (
          <p className="text-sm text-fg-muted">
            Títulos e notas privadas do roteiro aparecem aqui para consulta rápida.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {outline.map((entry) => (
              <li key={entry.id}>
                <Link
                  href={`${sessionPath(campaignId, session.id)}#bloco-${entry.id}` as Route}
                  className={
                    entry.type === 'heading'
                      ? 'block truncate rounded px-2 py-1 font-display text-fg-accent hover:bg-hover'
                      : entry.type === 'subheading'
                        ? 'block truncate rounded px-2 py-1 pl-5 text-sm text-fg-secondary hover:bg-hover'
                        : 'flex items-center gap-1.5 truncate rounded px-2 py-1 pl-5 text-sm text-wine-200 hover:bg-hover'
                  }
                >
                  {entry.type === 'gm_note' ? (
                    <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : null}
                  <span className="truncate">
                    {entry.text || (entry.type === 'gm_note' ? 'Nota privada' : 'Sem título')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Anotações fixadas e privadas, cada uma com o selo de quem pode ler. */
export function GmNotes({ campaignId, notes }: { campaignId: string; notes: CampaignNote[] }) {
  return (
    <div className="flex flex-col gap-3">
      {notes.length === 0 ? (
        <p className="text-sm text-fg-muted">
          Fixe anotações para vê-las aqui. Anotações novas são individuais: só quem escreveu lê.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {notes.map((note) => (
            <li key={note.id} className="rounded-md border border-line bg-raised px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-medium text-fg-accent">{note.title}</p>
                <Badge
                  tone={note.visibility === 'members' ? 'info' : 'neutral'}
                  icon={
                    note.visibility === 'members' ? (
                      <Eye className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Lock className="h-3 w-3" aria-hidden="true" />
                    )
                  }
                >
                  {note.visibility === 'members'
                    ? 'Visível aos jogadores'
                    : `Privada: ${visibilityLabels[note.visibility].toLowerCase()}`}
                </Badge>
              </div>
              {note.body ? (
                <p className="mt-1 line-clamp-4 whitespace-pre-line text-sm text-fg-secondary">
                  {note.body}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <ButtonLink href={campaignPath(campaignId, '/anotacoes') as Route} size="sm" variant="ghost">
        Todas as anotações
      </ButtonLink>
    </div>
  );
}
