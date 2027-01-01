import { sessionLabel } from '@codexveil/domain';
import {
  getCampaignTurn,
  getOpenEncounter,
  getSessionCast,
  getSessionState,
  listCampaignCharacters,
  listCampaignNotes,
  listCampaignNpcSheets,
  listCardDecks,
  listConflictObjectives,
  listCreatureStats,
  listCreatures,
  listDiceRolls,
  listNpcCharacterCandidates,
  listSceneEntities,
  listSessionBlocks,
  listSessionCastReferences,
  listSessions,
  pickCurrentSession,
  signedMediaUrls,
} from '@codexveil/database';
import {
  characterAttributeBonuses,
  characterSkillBonuses,
  conditionLabel,
  summarizeSheet,
} from '@codexveil/rpg-systems';
import {
  computeCyberpunkDerived,
  cyberpunkSheetSchema,
  humanitySign,
} from '@codexveil/rpg-systems/cyberpunk-red';
import type { Metadata, Route } from 'next';
import { TurnStatus } from '@/components/campaigns/turn-status';
import { DicePanel, DiceProvider } from '@/components/dice/dice-roller';
import { DiceTable } from '@/components/dice/dice-table';
import { RollFeed } from '@/components/dice/roll-feed';
import { ResourceStepper } from '@/components/game/resource-stepper';
import { TableStage, type StagePanel } from '@/components/game/table-stage';
import { AssimilacaoDecks } from '@/components/gm/assimilacao-decks';
import { CampaignBodySwap } from '@/components/sheets/cyberpunk-red/body-swap';
import { ConflictObjectivesCard } from '@/components/gm/conflict-objectives';
import { CpQuickAward } from '@/components/gm/cp-improvement';
import {
  GmCombat,
  GmMoney,
  GmNotes,
  GmParty,
  GmSanity,
  GmScene,
  GmScript,
  GmTableProvider,
  type LibraryOption,
} from '@/components/gm/gm-table';
import { DeathSaveNote, WoundLine } from '@/components/gm/wound-line';
import { characterCombatState } from '@/lib/combat-state';
import { MapManager } from '@/components/map/map-manager';
import { MapView } from '@/components/map/map-view';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/states';
import { campaignBookPacks, loadBookSources, packsOfSystem } from '@/lib/books';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { callsEnabled } from '@/lib/env';
import { loadRevealBlocks } from '@/lib/reveal-blocks';
import { campaignPath } from '@/lib/routes';
import { sceneDefaults } from '@/lib/scene-defaults';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Jogo' };

/**
 * Aba Jogo: o antigo "Jogo" e a "Mesa do mestre" numa tela só, na organização C. O mapa ocupa a
 * tela e os painéis flutuam por cima ("Minha ficha" à esquerda; à direita o mural de rolagens, a mesa
 * de dados embaixo dele e o combate junto), com a iniciativa e os chips embaixo. Vale para todos os sistemas;
 * só a cor muda.
 */
export default async function GamePage({ params }: PageProps<'/campanhas/[campaignId]/jogo'>) {
  const { campaignId } = await params;
  const { user, campaign } = await loadCampaignOrNotFound(campaignId);
  const client = await createSupabaseServerClient();
  const isGm = campaign.role === 'gm';
  const isActive = campaign.status === 'active';
  const cyberpunk = campaign.systemId === 'cyberpunk-red';
  const [sessions, party, rolls, sessionState, turn] = await Promise.all([
    listSessions(client, campaign.id),
    listCampaignCharacters(client, campaign.id),
    listDiceRolls(client, campaign.id, 30),
    getSessionState(client, campaign.id),
    getCampaignTurn(client, campaign.id).catch(() => null),
  ]);
  const storageKey = `codexveil:jogo-c:${campaign.id}`;
  const feed = (
    <RollFeed
      campaignId={campaign.id}
      initialRolls={rolls}
      canClear={isGm && isActive}
      compact
      limit={30}
    />
  );
  const diceTable: StagePanel & { size: 'fit' } = {
    size: 'fit',
    id: 'mesa-de-dados',
    title: 'Mesa de dados',
    shortcut: { href: campaignPath(campaign.id, '/dados') as Route, label: 'Abrir a aba Dados' },
    content: <DiceTable campaignId={campaign.id} compact />,
  };
  const call = callsEnabled() ? (
    <ButtonLink href="/call" size="sm" variant="ghost">
      Entrar na call
    </ButtonLink>
  ) : null;

  if (!isGm) {
    const visibleSessions = sessions.filter((entry) => entry.isPublished);
    const current = visibleSessions.find((entry) => entry.status === 'in_progress') ?? null;
    const own = party.find((entry) => entry.ownerId === user.id) ?? null;
    const skills = own ? characterSkillBonuses(campaign.systemId, own.sheet) : [];
    const attributes = own ? characterAttributeBonuses(campaign.systemId, own.sheet) : [];
    const cpSheet =
      own && cyberpunk ? (cyberpunkSheetSchema.safeParse(own.sheet).data ?? null) : null;
    const ownWound = own ? characterCombatState(campaign.systemId, own) : null;
    const canRoll = sessionState.playing && !sessionState.physicalDice;

    const sheet: StagePanel = {
      id: 'minha-ficha',
      title: 'Minha ficha',
      content: own ? (
        <div className="flex flex-col gap-3 text-sm">
          <div>
            <strong className="text-base">{own.name}</strong>
            <p className="text-fg-muted">{summarizeSheet(campaign.systemId, own.sheet).subtitle}</p>
          </div>
          {own.resources.map((resource) =>
            resource.max !== null && isActive ? (
              <ResourceStepper key={resource.id} resource={resource} />
            ) : (
              <div key={resource.id} className="flex justify-between gap-2">
                <span>{resource.label}</span>
                <strong>
                  {resource.current}
                  {resource.temp ? ` + ${resource.temp}` : ''}
                  {resource.max === null ? '' : ` / ${resource.max}`}
                </strong>
              </div>
            ),
          )}
          {cpSheet ? (
            <>
              <div className="flex justify-between gap-2">
                <span>Proteção (SP)</span>
                <strong>
                  corpo {computeCyberpunkDerived(cpSheet).sp.body} · cabeça{' '}
                  {computeCyberpunkDerived(cpSheet).sp.head}
                </strong>
              </div>
              {ownWound ? (
                <div>
                  <WoundLine status={ownWound} />
                  <DeathSaveNote status={ownWound} self />
                </div>
              ) : null}
              {/* Só a frase: o número de Humanidade nunca aparece para o jogador. */}
              <div className="rounded-md border border-line bg-sunken/50 px-3 py-2">
                <p className="text-[0.65rem] tracking-[0.18em] text-fg-accent uppercase">
                  Como você se sente
                </p>
                <p>{humanitySign(cpSheet).text}</p>
              </div>
            </>
          ) : null}
          {own.conditions.length ? (
            <div className="flex flex-wrap gap-1">
              {own.conditions.map((condition) => (
                <Badge key={condition.id} tone="warning">
                  {conditionLabel(campaign.systemId, condition.key, condition.level)}
                </Badge>
              ))}
            </div>
          ) : null}
          <ButtonLink
            href={campaignPath(campaign.id, '/personagem') as Route}
            size="sm"
            variant="secondary"
          >
            Abrir ficha completa
          </ButtonLink>
        </div>
      ) : (
        <p className="text-sm text-fg-muted">
          Você ainda não tem personagem nesta campanha. Vincule um em Meu personagem.
        </p>
      ),
    };

    return (
      <DiceProvider
        tray={false}
        campaignId={campaign.id}
        characterId={own?.id ?? null}
        sessionGate
        enabled={isActive}
      >
        <TableStage
          storageKey={storageKey}
          map={
            current ? (
              <MapView
                campaignId={campaign.id}
                systemId={campaign.systemId}
                myCharacterId={own?.id ?? null}
              />
            ) : (
              <EmptyState
                title="Nenhuma sessão em andamento"
                description="O mapa aparece aqui quando o mestre iniciar a sessão. Enquanto isso, a ficha e o mural ficam logo abaixo."
              />
            )
          }
          left={sheet}
          right={[
            {
              id: 'mural',
              title: 'Mural de rolagens',
              content: (
                <div className="flex flex-col gap-3">
                  {feed}
                  {canRoll ? (
                    <DicePanel
                      isGm={false}
                      characterName={own?.name ?? null}
                      skills={skills}
                      attributes={attributes}
                      systemId={campaign.systemId}
                    />
                  ) : (
                    <p className="text-xs text-fg-muted">
                      {sessionState.physicalDice
                        ? 'Esta sessão usa dados presenciais.'
                        : 'Os dados abrem quando a sessão começar.'}
                    </p>
                  )}
                </div>
              ),
            },
            diceTable,
          ]}
          strip={
            <TurnStatus
              campaignId={campaign.id}
              initialTurn={turn}
              ownCharacterId={own?.id ?? null}
              systemId={campaign.systemId}
              compact
            />
          }
          chips={[
            {
              id: 'sessao',
              title: 'Sessão',
              content: (
                <div className="flex flex-col gap-2 text-sm">
                  <p>
                    {current
                      ? `${sessionLabel(current)}: ${current.title}`
                      : 'Nenhuma sessão em andamento.'}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink
                      href={campaignPath(campaign.id, '/sessao') as Route}
                      size="sm"
                      variant="secondary"
                    >
                      Ver o que foi liberado
                    </ButtonLink>
                    {call}
                  </div>
                  {campaign.systemId === 'assimilacao' ? (
                    <ButtonLink
                      href={campaignPath(campaign.id, '/sessao') as Route}
                      size="sm"
                      variant="ghost"
                    >
                      Cartas e eventos
                    </ButtonLink>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </DiceProvider>
    );
  }

  // ---- Mestre ------------------------------------------------------------------------------
  const session = pickCurrentSession(sessions);
  const mapSession = session ?? sessions[0] ?? null;
  const bodySwap = cyberpunk ? (
    <CampaignBodySwap
      campaignId={campaign.id}
      active={isActive}
      party={party.map(({ id, name }) => ({ id, name }))}
    />
  ) : null;
  if (!session || !mapSession) {
    return (
      <>
        {bodySwap}
        {cyberpunk && isActive ? (
          <CpQuickAward
            campaignId={campaign.id}
            party={party.map(({ id, name }) => ({ id, name }))}
          />
        ) : null}
        <EmptyState
          title="Nenhuma sessão planejada"
          description="A aba Jogo acompanha a sessão em andamento ou a próxima planejada: mapa, combate, mural e o grupo. Crie uma sessão para começar."
          action={
            <ButtonLink href={campaignPath(campaign.id, '/sessao') as Route}>
              Ir para a Sessão
            </ButtonLink>
          }
        />
      </>
    );
  }

  const [creatures, notes, npcs, npcSheets, entities, encounter, blocks, cast, portraits] =
    await Promise.all([
      listCreatures(client, campaign.id),
      listCampaignNotes(client, campaign.id),
      listNpcCharacterCandidates(client, user.id, campaign.id, campaign.systemId).catch(() => []),
      listCampaignNpcSheets(client, campaign.id).catch(() => []),
      listSceneEntities(client, session.id),
      getOpenEncounter(client, session.id),
      listSessionBlocks(client, session.id),
      getSessionCast(client, session.id).catch(() => ({ creatureIds: [], characterIds: [] })),
      signedMediaUrls(
        client,
        party.map((character) => character.portraitPath),
      ),
    ]);
  const [stats, reveal, references] = await Promise.all([
    listCreatureStats(
      client,
      creatures.map((creature) => creature.id),
    ),
    loadRevealBlocks(client, blocks),
    listSessionCastReferences(client, session.id).catch(() => ({ script: [], board: [] })),
  ]);
  // Da sessão: estrela à mão, bloco do roteiro ou card no quadro. Aparecem primeiro nas listas.
  const featured = [
    ...new Set([
      ...cast.creatureIds,
      ...cast.characterIds,
      ...references.script,
      ...references.board,
    ]),
  ];

  // Valores iniciais da instância na cena, calculados pelo módulo do sistema da campanha.
  const inSession = (id: string) => Number(featured.includes(id));
  const library: LibraryOption[] = creatures
    .filter((creature) => !creature.archivedAt)
    .sort((a, b) => inSession(b.id) - inSession(a.id))
    .map((creature) => ({
      featured: featured.includes(creature.id),
      id: creature.id,
      name: creature.name,
      subtitle: creature.subtitle,
      kind: creature.kind,
      ...sceneDefaults(campaign.systemId, stats[creature.id]),
    }));
  const outline = blocks
    .filter(
      (block) =>
        block.content?.type === 'heading' ||
        block.content?.type === 'subheading' ||
        block.content?.type === 'gm_note',
    )
    .map((block) => ({
      id: block.id,
      type: block.content?.type ?? 'paragraph',
      text: block.content && 'text' in block.content.data ? block.content.data.text : '',
    }));

  const assimilacao = campaign.systemId === 'assimilacao';
  const [objectives, decks, deckEntries] = assimilacao
    ? await Promise.all([
        listConflictObjectives(client, campaign.id),
        listCardDecks(client, campaign.id),
        loadBookSources(
          client,
          packsOfSystem(await campaignBookPacks(client, campaign), 'assimilacao'),
          ['assimilation', 'event'],
        ).then((sources) => sources.flatMap((source) => source.entries)),
      ])
    : [[], [], []];

  const sds = campaign.systemId === 'som-das-seis';
  const chips: StagePanel[] = [
    {
      id: 'grupo',
      title: `Grupo (${party.length})`,
      content: <GmParty portraits={portraits} currentUserId={user.id} />,
    },
    { id: 'cena', title: 'Cena', content: <GmScene library={library} /> },
    ...(cyberpunk
      ? [
          {
            id: 'humanidade',
            title: 'Humanidade',
            content: <GmSanity />,
          },
          { id: 'edinhos', title: 'Edinhos', content: <GmMoney /> },
          ...(isActive
            ? [
                {
                  id: 'pm',
                  title: 'Conceder PM',
                  content: (
                    <CpQuickAward
                      campaignId={campaign.id}
                      party={party.map(({ id, name }) => ({ id, name }))}
                    />
                  ),
                },
              ]
            : []),
        ]
      : []),
    {
      id: 'roteiro',
      title: 'Roteiro',
      shortcut: {
        href: campaignPath(campaign.id, '/sessao') as Route,
        label: 'Escrever e mudar na aba Sessão',
      },
      content: (
        <GmScript outline={outline} reveal={reveal} sessionPublished={session.isPublished} />
      ),
    },
    {
      id: 'anotacoes',
      title: 'Anotações',
      shortcut: {
        href: campaignPath(campaign.id, '/anotacoes') as Route,
        label: 'Ver todas na aba Anotações',
      },
      content: (
        <GmNotes
          campaignId={campaign.id}
          notes={notes.filter((note) => note.isPinned || note.visibility !== 'members').slice(0, 8)}
        />
      ),
    },
    ...(assimilacao
      ? [
          {
            id: 'conflitos',
            title: 'Conflitos',
            content: (
              <ConflictObjectivesCard
                campaignId={campaign.id}
                canManage={isActive}
                initial={objectives}
              />
            ),
          },
          {
            id: 'baralhos',
            title: 'Baralhos',
            content: (
              <AssimilacaoDecks campaignId={campaign.id} entries={deckEntries} initial={decks} />
            ),
          },
        ]
      : []),
    ...(call
      ? [
          {
            id: 'call',
            title: 'Call',
            shortcut: { href: '/call' as Route, label: 'Abrir a tela Call, a mesma do menu' },
            content: call,
          },
        ]
      : []),
  ];

  return (
    <DiceProvider tray={false} campaignId={campaign.id} characterId={null} enabled={isActive}>
      <GmTableProvider
        campaignId={campaign.id}
        systemId={campaign.systemId}
        session={{
          id: session.id,
          number: session.number,
          title: session.title,
          status: session.status,
          scheduledAt: session.scheduledAt,
        }}
        isActive={isActive}
        turnSettings={campaign.turnSettings}
        initialParty={party}
        initialNpcSheets={npcSheets}
        creatureStats={stats}
        featured={featured}
        initialEntities={entities}
        initialEncounter={encounter}
      >
        {bodySwap}
        <TableStage
          storageKey={storageKey}
          map={
            <MapManager
              campaignId={campaign.id}
              sessions={sessions.map((entry) => ({
                id: entry.id,
                number: entry.number,
                title: entry.title,
              }))}
              sessionId={mapSession.id}
              systemId={campaign.systemId}
              characters={party.map((entry) => ({ id: entry.id, name: entry.name }))}
              creatures={creatures
                .filter((entry) => !entry.archivedAt)
                .map((entry) => ({
                  id: entry.id,
                  name: entry.name,
                  size: entry.size,
                }))}
              npcs={npcs
                .filter((entry) => entry.npcCampaignId === campaign.id)
                .map((entry) => ({
                  id: entry.id,
                  name: entry.name,
                  imagePath: entry.portraitPath,
                }))}
              canManage={isActive}
            />
          }
          right={[
            {
              id: 'mural',
              title: 'Mural de rolagens',
              content: (
                <div className="flex flex-col gap-3">
                  {feed}
                  {isActive ? <DicePanel isGm systemId={campaign.systemId} /> : null}
                </div>
              ),
            },
            diceTable,
            {
              id: 'combate',
              title: sds ? 'Combate da Juíza' : 'Combate',
              content: <GmCombat />,
            },
          ]}
          chips={chips}
        />
      </GmTableProvider>
    </DiceProvider>
  );
}
