import {
  addCombatants,
  applyCharacterCondition,
  createEncounter,
  encounterStatusLabels,
  removeCombatant,
  saveEncounterTurn,
  tickCharacterConditions,
  tickSceneEntityConditions,
  updateCombatant,
  updateEncounterSettings,
  updateSceneEntity,
  type CombatantInput,
} from '@codexveil/database';
import {
  TURN_MODES,
  TURN_ORDER_MODES,
  advanceTurn,
  moveInTurnOrder,
  orderTurns,
  parseTurnEconomy,
  rewindTurn,
  sessionLabel,
  startCombat,
  turnModeLabels,
  turnOrderModeLabels,
  type TurnMode,
  type TurnOrderMode,
} from '@codexveil/domain';
import { conditionLabel, conditionsLeftAfter } from '@codexveil/rpg-systems';
import { signed } from '@codexveil/rpg-systems/cyberpunk-red';
import { dnd5eActions, dnd5eTurnGuides } from '@codexveil/rpg-systems/dnd5e';
import {
  ORDEM2_COMBAT_PHASES,
  ordem2NextPhase,
  parseOrdem2Sheet,
} from '@codexveil/rpg-systems/ordem2';
import { useRouter } from 'expo-router';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Dices,
  Eye,
  EyeOff,
  Flag,
  Play,
  Plus,
  Swords,
  UserX,
  X,
} from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useDice } from '@/components/dice/dice';
import { Button, IconButton } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { HealthBar } from '@/components/ui/health-bar';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge, Card, CardTitle } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { getSupabase } from '@/lib/supabase';
import { colors, fonts, radii, spacing } from '@/lib/theme';
import { useGmTable } from './gm-table';
import { NumberInput } from './number-input';
import {
  buildRoster,
  characterTiebreaker,
  parseInitiative,
  withDrafts,
  type RosterEntry,
} from './roster';
import { Conditions, DeathSaveNote, HpAdjust, WoundLine } from './target-status';

const modeOptions = TURN_MODES.map((mode) => ({ value: mode, label: turnModeLabels[mode] }));
const orderOptions = TURN_ORDER_MODES.map((mode) => ({
  value: mode,
  label: turnOrderModeLabels[mode],
}));

/**
 * Turnos da sessão no app do mestre: preparar, ordenar, passar a vez, PV e condições de cada um. As
 * contas e as gravações são as mesmas do site; os jogadores veem a vez pelo resumo sem os ocultos.
 */
export function Combat() {
  const table = useGmTable();
  const { campaign, encounter, entities, party, npcSheets, featured } = table;
  const { canManage, session, systemId, refresh, fail } = table;
  const campaignId = campaign.id;
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [newMode, setNewMode] = useState<TurnMode>(campaign.turnSettings.defaultMode);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [writing, setWriting] = useState(false);
  const saving = useRef<{ input: typeof typed; job: Promise<void> } | null>(null);

  const roster = buildRoster(table);
  const orderMode: TurnOrderMode = encounter?.orderMode ?? 'initiative';
  const ordered = orderTurns(roster, orderMode);
  const drafts = new Map<string, number | null>();
  let invalid = false;
  for (const [id, text] of Object.entries(typed)) {
    const entry = roster.find((item) => item.id === id);
    if (!entry) continue;
    const value = parseInitiative(text);
    if (value === undefined) invalid = true;
    else if (entry.initiative !== value) drafts.set(id, value);
  }
  useUnsavedWork(writing || invalid || drafts.size > 0);

  /** Grava as iniciativas digitadas e devolve a ordem já com elas. */
  const flushInitiatives = async (): Promise<RosterEntry[]> => {
    const previous = saving.current;
    if (previous?.input === typed) {
      await previous.job;
      return orderTurns(withDrafts(roster, drafts), orderMode);
    }
    if (!Object.keys(typed).length) return ordered;

    const job = (async () => {
      if (previous) await previous.job;
      const client = getSupabase();
      for (const [id, initiative] of drafts) await updateCombatant(client, id, { initiative });
    })();
    saving.current = { input: typed, job };
    if (drafts.size) setWriting(true);
    try {
      await job;
      setTyped((current) => {
        const remaining = { ...current };
        for (const [id, text] of Object.entries(typed)) {
          if (remaining[id] === text && parseInitiative(text) !== undefined) delete remaining[id];
        }
        return remaining;
      });
      return orderTurns(withDrafts(roster, drafts), orderMode);
    } finally {
      if (saving.current?.job === job) {
        saving.current = null;
        setWriting(false);
      }
    }
  };

  const run = async (title: string, action: (order: RosterEntry[]) => Promise<unknown>) => {
    Keyboard.dismiss();
    setBusy(true);
    try {
      await action(await flushInitiatives());
      await refresh();
    } catch (error) {
      fail(title, error);
    } finally {
      setBusy(false);
    }
  };

  const commitTyped = () => {
    flushInitiatives()
      .then(refresh)
      .catch((error: unknown) => fail('Iniciativa não salva', error));
  };

  const nextSortOrder = Math.max(0, ...roster.map((entry) => entry.sortOrder)) + 10;
  const add = (input: Pick<CombatantInput, 'characterId' | 'sessionEntityId' | 'tiebreaker'>) =>
    run('Não foi possível adicionar', async () => {
      if (!encounter) return;
      await addCombatants(getSupabase(), encounter.id, campaignId, [
        { ...input, initiative: null, sortOrder: nextSortOrder },
      ]);
    });

  if (!session) return null;

  if (!encounter) {
    const prepare = () =>
      run('Os turnos não foram preparados', async () => {
        const client = getSupabase();
        const encounterId = await createEncounter(client, {
          sessionId: session.id,
          campaignId,
          name: `${turnModeLabels[newMode]} — ${sessionLabel(session).toLowerCase()}`,
          mode: newMode,
          orderMode: campaign.turnSettings.defaultOrder,
        });
        const combatants = [
          ...party.map((character) => ({
            characterId: character.id,
            tiebreaker: characterTiebreaker(systemId, character),
          })),
          // NPCs e monstros só entram no combate; nos outros modos o mestre os adiciona se quiser.
          ...(newMode === 'combat'
            ? entities.map((entity) => ({
                sessionEntityId: entity.id,
                tiebreaker: entity.initiativeBonus,
              }))
            : []),
        ];
        await addCombatants(
          client,
          encounterId,
          campaignId,
          combatants.map((combatant, index) => ({
            ...combatant,
            initiative: null,
            sortOrder: (index + 1) * 10,
          })),
        );
      });
    const nobody = entities.length === 0 && party.length === 0;
    return (
      <Card ornate>
        <CardTitle title="Turnos" description="Nenhum turno em andamento nesta sessão." />
        {canManage ? (
          <>
            <PickerField
              label="O que vai acontecer"
              options={modeOptions}
              value={newMode}
              onChange={(value) => setNewMode(value as TurnMode)}
            />
            <Button
              label="Preparar turnos"
              icon={<Swords size={18} color={colors.primaryFg} />}
              loading={busy}
              disabled={nobody}
              onPress={() => void prepare()}
            />
          </>
        ) : null}
        <AppText variant="small">
          {nobody
            ? 'Ainda não há ninguém para entrar: vincule personagens à campanha ou ponha alguém na aba Cena.'
            : 'O grupo entra na ordem; no combate, quem está na aba Cena também. Depois de preparar, escreva a iniciativa de cada um e comece.'}
        </AppText>
        {systemId === 'dnd5e' ? <TurnGuide mode={newMode} /> : null}
      </Card>
    );
  }

  const active = encounter.status === 'active';
  const activeEntry = active
    ? ordered.find((entry) => entry.id === encounter.activeCombatantId)
    : undefined;
  const missingParty = party.filter(
    (character) => !encounter.combatants.some((entry) => entry.characterId === character.id),
  );
  const missingEntities = entities.filter(
    (entity) => !encounter.combatants.some((entry) => entry.sessionEntityId === entity.id),
  );
  const missingSheets = npcSheets
    .filter(
      (sheet) =>
        !sheet.archivedAt && !encounter.combatants.some((entry) => entry.characterId === sheet.id),
    )
    .sort((a, b) => Number(featured.includes(b.id)) - Number(featured.includes(a.id)));

  const saveTurn = (state: {
    status: 'active' | 'ended';
    round: number;
    activeCombatantId: string | null;
    phase?: number;
  }) => saveEncounterTurn(getSupabase(), encounter.id, encounter.version, state);

  /** No início do turno, o participante recupera ação, ação bônus, movimento e reação. */
  const resetEconomy = async (combatantId: string | null) => {
    const next = roster.find((entry) => entry.id === combatantId);
    if (!next || !Object.values(next.source.turnState).some(Boolean)) return;
    await updateCombatant(getSupabase(), next.id, { turnState: parseTurnEconomy(null) });
  };

  /** Fim do turno: as condições perdem 1 rodada; as que acabam podem deixar outra no lugar. */
  const tickConditions = async (entry: RosterEntry): Promise<string[]> => {
    const client = getSupabase();
    const keys = entry.conditions.map((condition) => condition.key);
    if (entry.target.type === 'character') {
      const { id } = entry.target.character;
      const ended = await tickCharacterConditions(client, id);
      const remaining = keys.filter((key) => !ended.includes(key));
      for (const next of conditionsLeftAfter(systemId, ended, remaining))
        await applyCharacterCondition(client, id, next);
      return ended;
    }
    const { id } = entry.target.entity;
    const ended = await tickSceneEntityConditions(client, id);
    const remaining = keys.filter((key) => !ended.includes(key));
    const left = conditionsLeftAfter(systemId, ended, remaining);
    if (left.length) await updateSceneEntity(client, id, { conditions: [...remaining, ...left] });
    return ended;
  };

  const begin = () =>
    run('Os turnos não começaram', async (order) => {
      const start = startCombat(order);
      await saveTurn({ status: 'active', ...start });
      await resetEconomy(start.activeCombatantId);
    });

  const nextTurn = () =>
    run('O turno não foi alterado', async (order) => {
      const ending = order.find((entry) => entry.id === encounter.activeCombatantId);
      const next = advanceTurn(order, encounter);
      await saveTurn({
        status: 'active',
        round: next.round,
        activeCombatantId: next.activeCombatantId,
      });
      await resetEconomy(next.activeCombatantId);
      const starting = order.find((entry) => entry.id === next.activeCombatantId);
      if (starting?.wound?.deathSave)
        toast({
          tone: 'danger',
          title: `${starting.name} começa o turno com um Teste de Morte.`,
        });
      if (!ending?.conditions.some((condition) => condition.rounds !== null)) return;
      try {
        const ended = await tickConditions(ending);
        if (ended.length)
          toast({
            tone: 'info',
            title: `${ending.name}: terminou ${ended.map((key) => conditionLabel(systemId, key)).join(', ')}.`,
          });
      } catch (error) {
        fail(
          `${ending.name}: o turno passou, mas a duração das condições não foi atualizada`,
          error,
        );
      }
    });

  const previousTurn = () =>
    run('O turno não foi alterado', async (order) => {
      const { round, activeCombatantId } = rewindTurn(order, encounter);
      await saveTurn({ status: 'active', round, activeCombatantId });
    });

  const end = async () => {
    const ok = await confirm({
      title: 'Encerrar os turnos?',
      message:
        'A ordem é arquivada e some da tela dos jogadores. Vida e condições continuam como estão.',
      confirmLabel: 'Encerrar',
    });
    if (ok)
      await run('Os turnos não foram encerrados', () =>
        saveTurn({ status: 'ended', round: encounter.round, activeCombatantId: null }),
      );
  };

  const changeOrder = (mode: TurnOrderMode) =>
    run('A ordem não foi alterada', async (order) => {
      const client = getSupabase();
      // A ordem manual começa igual à da iniciativa.
      if (mode === 'manual')
        for (const [index, entry] of orderTurns(order, 'initiative').entries())
          if (entry.sortOrder !== (index + 1) * 10)
            await updateCombatant(client, entry.id, { sortOrder: (index + 1) * 10 });
      await updateEncounterSettings(client, encounter.id, { orderMode: mode });
    });

  const move = (entry: RosterEntry, direction: -1 | 1) =>
    run('A ordem não foi alterada', async (order) => {
      for (const next of moveInTurnOrder(order, entry.id, direction))
        if (order.find((item) => item.id === next.id)?.sortOrder !== next.sortOrder)
          await updateCombatant(getSupabase(), next.id, { sortOrder: next.sortOrder });
    });

  const patch = (entry: RosterEntry, value: { isHidden?: boolean; isDefeated?: boolean }) =>
    run('Alteração não salva', () => updateCombatant(getSupabase(), entry.id, value));

  return (
    <Card ornate>
      <CardTitle
        title={encounter.name}
        description={
          active
            ? `${turnModeLabels[encounter.mode]} · rodada ${encounter.round}`
            : orderMode === 'initiative'
              ? 'Escreva a iniciativa de cada um e comece. Quem tem o maior número age primeiro.'
              : 'Ajuste a ordem com as setas e comece.'
        }
        action={
          <Badge
            label={encounterStatusLabels[encounter.status]}
            tone={active ? 'brand' : 'parchment'}
          />
        }
      />

      {activeEntry ? (
        <View style={styles.turn} accessibilityLiveRegion="polite">
          <AppText variant="small">Agora é a vez de</AppText>
          <AppText variant="title">{activeEntry.name}</AppText>
        </View>
      ) : null}
      {activeEntry?.wound ? <DeathSaveNote status={activeEntry.wound} /> : null}

      {canManage ? (
        active ? (
          <View style={styles.row}>
            <Button
              label="Voltar"
              variant="secondary"
              accessibilityLabel="Voltar para o turno anterior"
              icon={<ChevronLeft size={18} color={colors.fg} />}
              disabled={busy}
              onPress={() => void previousTurn()}
            />
            <Button
              label="Passar a vez"
              icon={<ChevronRight size={18} color={colors.primaryFg} />}
              loading={busy}
              onPress={() => void nextTurn()}
              style={{ flex: 1 }}
            />
          </View>
        ) : (
          <Button
            label={encounter.mode === 'combat' ? 'Começar combate' : 'Começar turnos'}
            icon={<Play size={18} color={colors.primaryFg} />}
            loading={busy}
            disabled={ordered.length === 0}
            onPress={() => void begin()}
          />
        )
      ) : null}

      {active && systemId === 'ordem2' ? (
        <Phases
          round={encounter.round}
          phase={encounter.phase}
          busy={busy}
          onAdvance={(next) =>
            void run('A fase não foi alterada', () =>
              saveTurn({
                status: 'active',
                activeCombatantId: encounter.activeCombatantId,
                ...next,
              }),
            )
          }
        />
      ) : null}

      <View style={{ gap: spacing[2] }} accessibilityLabel="Ordem dos turnos">
        {ordered.map((entry, index) => (
          <CombatantRow
            key={entry.id}
            entry={entry}
            isTurn={entry.id === activeEntry?.id}
            order={orderMode}
            first={index === 0}
            last={index === ordered.length - 1}
            busy={busy}
            typed={typed[entry.id]}
            onType={(text) => setTyped((current) => ({ ...current, [entry.id]: text }))}
            onCommit={commitTyped}
            onMove={(direction) => void move(entry, direction)}
            onPatch={(value) => void patch(entry, value)}
            onRemove={() =>
              void run('O participante não foi removido', () =>
                removeCombatant(getSupabase(), entry.id),
              )
            }
          />
        ))}
        {ordered.length === 0 ? (
          <AppText variant="muted">Ninguém na ordem. Ponha alguém abaixo.</AppText>
        ) : null}
      </View>

      {canManage && (missingParty.length || missingEntities.length || missingSheets.length) ? (
        <View style={{ gap: spacing[2] }}>
          <AppText variant="small">Fora da ordem (toque para pôr):</AppText>
          <View style={styles.wrap}>
            {missingParty.map((character) => (
              <Button
                key={character.id}
                label={character.name}
                variant="secondary"
                disabled={busy}
                icon={<Plus size={16} color={colors.fgAccent} />}
                onPress={() =>
                  void add({
                    characterId: character.id,
                    tiebreaker: characterTiebreaker(systemId, character),
                  })
                }
              />
            ))}
            {missingEntities.map((entity) => (
              <Button
                key={entity.id}
                label={entity.name}
                variant="secondary"
                disabled={busy}
                icon={<Plus size={16} color={colors.fgAccent} />}
                onPress={() =>
                  void add({ sessionEntityId: entity.id, tiebreaker: entity.initiativeBonus })
                }
              />
            ))}
          </View>
          {missingSheets.length ? (
            <PickerField
              label="NPC de ficha completa"
              placeholder="Pôr na ordem…"
              value=""
              options={missingSheets.map((sheet) => ({
                value: sheet.id,
                label: featured.includes(sheet.id) ? `★ ${sheet.name} (da sessão)` : sheet.name,
              }))}
              onChange={(id) => {
                const sheet = missingSheets.find((entry) => entry.id === id);
                if (sheet)
                  void add({
                    characterId: id,
                    tiebreaker: characterTiebreaker(systemId, sheet),
                  });
              }}
            />
          ) : null}
        </View>
      ) : null}

      {canManage ? (
        <Fold title="Modo, ordem e encerrar">
          <PickerField
            label="Modo"
            options={modeOptions}
            value={encounter.mode}
            onChange={(value) =>
              void run('O modo não foi alterado', () =>
                updateEncounterSettings(getSupabase(), encounter.id, { mode: value as TurnMode }),
              )
            }
          />
          <PickerField
            label="Ordem dos turnos"
            options={orderOptions}
            value={orderMode}
            onChange={(value) => void changeOrder(value as TurnOrderMode)}
          />
          <Button
            label="Encerrar os turnos"
            variant="secondary"
            disabled={busy}
            icon={<Flag size={16} color={colors.fgSecondary} />}
            onPress={() => void end()}
          />
        </Fold>
      ) : null}
      {systemId === 'dnd5e' ? <TurnGuide mode={encounter.mode} /> : null}
    </Card>
  );
}

function CombatantRow({
  entry,
  isTurn,
  order,
  first,
  last,
  busy,
  typed,
  onType,
  onCommit,
  onMove,
  onPatch,
  onRemove,
}: {
  entry: RosterEntry;
  isTurn: boolean;
  order: TurnOrderMode;
  first: boolean;
  last: boolean;
  busy: boolean;
  typed: string | undefined;
  onType: (text: string) => void;
  onCommit: () => void;
  onMove: (direction: -1 | 1) => void;
  onPatch: (value: { isHidden?: boolean; isDefeated?: boolean }) => void;
  onRemove: () => void;
}) {
  const { campaign, canManage, systemId } = useGmTable();
  const router = useRouter();
  const [toggled, setToggled] = useState<boolean | null>(null);
  // Quem está na vez abre sozinho: é nele que o mestre mexe.
  const open = toggled ?? isTurn;
  const hidden = entry.source.isHidden;
  const kind = entry.kind === 'character' ? 'Personagem' : entry.kind === 'npc' ? 'NPC' : 'Inimigo';
  return (
    <View style={[styles.entry, isTurn && styles.entryTurn, entry.isDefeated && { opacity: 0.6 }]}>
      <View style={styles.row}>
        {order === 'initiative' ? (
          canManage ? (
            <NumberInput
              label={`Iniciativa de ${entry.name}`}
              value={typed ?? (entry.initiative === null ? '' : String(entry.initiative))}
              onChangeText={onType}
              onEndEditing={onCommit}
              placeholder="Inic."
              invalid={typed !== undefined && parseInitiative(typed) === undefined}
              width={56}
            />
          ) : (
            <AppText variant="number">{entry.initiative ?? '—'}</AppText>
          )
        ) : null}
        <Pressable
          onPress={() => setToggled(!open)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`${entry.name}, ${kind}${isTurn ? ', na vez' : ''}${hidden ? ', oculto dos jogadores' : ''}${entry.isDefeated ? ', fora de combate' : ''}. ${open ? 'Recolher' : 'Abrir'} as ações`}
          style={styles.name}
        >
          <View style={{ flex: 1 }}>
            <AppText
              style={{
                fontFamily: fonts.sansMedium,
                color: isTurn ? colors.fgAccent : colors.fg,
                textDecorationLine: entry.isDefeated ? 'line-through' : 'none',
              }}
            >
              {entry.name}
            </AppText>
            <AppText variant="small">
              {kind}
              {entry.armorClass !== null
                ? ` · ${systemId === 'dnd5e' ? 'CA' : 'Defesa'} ${entry.armorClass}`
                : ''}
              {hidden ? ' · oculto dos jogadores' : ''}
              {entry.isDefeated ? ' · fora' : ''}
            </AppText>
          </View>
          <ChevronDown
            size={18}
            color={colors.fgMuted}
            style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
          />
        </Pressable>
      </View>
      {entry.hp ? (
        <HealthBar current={entry.hp.current ?? 0} max={entry.hp.max} temp={entry.hp.temp} />
      ) : null}
      {entry.wound ? <WoundLine status={entry.wound} /> : null}
      {open ? (
        <>
          {canManage && entry.hp ? <HpAdjust target={entry.target} /> : null}
          <Conditions target={entry.target} />
          {canManage && entry.block && entry.wound ? <EnemyAttacks entry={entry} /> : null}
          {entry.target.type === 'character' ? (
            <Button
              label="Abrir a ficha"
              variant="ghost"
              icon={<Dices size={16} color={colors.fgSecondary} />}
              onPress={() =>
                router.push(`/personagem/${entry.source.characterId}?campanha=${campaign.id}`)
              }
            />
          ) : null}
          {canManage ? (
            <View style={styles.wrap}>
              {order === 'manual' ? (
                <>
                  <IconButton
                    icon={<ArrowUp size={18} color={colors.fg} />}
                    accessibilityLabel={`Subir ${entry.name} na ordem`}
                    disabled={first || busy}
                    onPress={() => onMove(-1)}
                  />
                  <IconButton
                    icon={<ArrowDown size={18} color={colors.fg} />}
                    accessibilityLabel={`Descer ${entry.name} na ordem`}
                    disabled={last || busy}
                    onPress={() => onMove(1)}
                  />
                </>
              ) : null}
              <Button
                label={hidden ? 'Mostrar aos jogadores' : 'Ocultar dos jogadores'}
                variant="secondary"
                disabled={busy}
                icon={
                  hidden ? (
                    <Eye size={16} color={colors.fgAccent} />
                  ) : (
                    <EyeOff size={16} color={colors.fgSecondary} />
                  )
                }
                onPress={() => onPatch({ isHidden: !hidden })}
              />
              <Button
                label={entry.isDefeated ? 'Voltar ao combate' : 'Fora de combate'}
                variant="secondary"
                disabled={busy}
                icon={<UserX size={16} color={colors.fgSecondary} />}
                onPress={() => onPatch({ isDefeated: !entry.isDefeated })}
              />
              <Button
                label="Tirar da ordem"
                variant="ghost"
                disabled={busy}
                icon={<X size={16} color={colors.fgSecondary} />}
                accessibilityLabel={`Tirar ${entry.name} da ordem`}
                onPress={onRemove}
              />
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

/** Ataques do inimigo básico, já com o ferimento descontado; o mestre rola em segredo. */
function EnemyAttacks({ entry }: { entry: RosterEntry }) {
  const dice = useDice();
  const { block, wound, name } = entry;
  if (!dice || !block?.attacks.length || !wound) return null;
  const why = wound.parts.map((part) => `${signed(part.value)} ${part.label.toLowerCase()}`);
  return (
    <View style={{ gap: spacing[2] }}>
      <AppText variant="small">Ataques (rolagem secreta, só você vê):</AppText>
      {block.attacks.map((attack, index) => {
        const total = attack.bonus + wound.penalty;
        const math = [`base ${attack.bonus}`, ...why].join(', ');
        const damage = /^\d+d\d+(\s*[+-]\s*\d+)?/i.exec(attack.damage)?.[0].replace(/\s+/g, '');
        return (
          <View key={index} style={styles.wrap}>
            <Button
              label={`${attack.name} 1d10 ${signed(total)}`}
              variant="secondary"
              icon={<Dices size={16} color={colors.fgAccent} />}
              onPress={() =>
                void dice.roll({
                  expression: `1d10${total ? (total > 0 ? `+${total}` : `${total}`) : ''}`,
                  label: `${name}: ${attack.name} (${math})`,
                  secret: true,
                })
              }
            />
            {damage ? (
              <Button
                label={`Dano ${attack.damage}`}
                variant="ghost"
                onPress={() =>
                  void dice.roll({
                    expression: damage,
                    label: `${name}: dano de ${attack.name}`,
                    secret: true,
                  })
                }
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** Ordem Paranormal 2: a rodada anda em fases (sem iniciativa), com o Dado de Pavor de cada um. */
function Phases({
  round,
  phase,
  busy,
  onAdvance,
}: {
  round: number;
  phase: number;
  busy: boolean;
  onAdvance: (next: { round: number; phase: number }) => void;
}) {
  const { party, canManage } = useGmTable();
  return (
    <View style={{ gap: spacing[2] }}>
      {ORDEM2_COMBAT_PHASES.map((entry, index) => (
        <View key={entry.key} style={[styles.entry, index === phase && styles.entryTurn]}>
          <AppText variant="small" style={{ fontFamily: fonts.sansMedium }}>
            {entry.label}
            {index === phase ? ' · agora' : ''}
          </AppText>
          {index === phase ? <AppText variant="small">{entry.text}</AppText> : null}
        </View>
      ))}
      <View style={styles.wrap}>
        {party
          .filter((character) => character.systemId === 'ordem2')
          .map((character) => {
            const die = parseOrdem2Sheet(character.sheet).fearDie;
            return (
              <Badge
                key={character.id}
                tone={die ? 'danger' : 'neutral'}
                label={`${character.name}: ${die ? `pavor d${die}` : 'sem pavor'}`}
              />
            );
          })}
      </View>
      {canManage ? (
        <Button
          label={
            phase >= ORDEM2_COMBAT_PHASES.length - 1 ? 'Nova rodada (fase geral)' : 'Próxima fase'
          }
          variant="secondary"
          loading={busy}
          onPress={() => onAdvance(ordem2NextPhase(round, phase))}
        />
      ) : null}
    </View>
  );
}

/** Ações de D&D mais comuns no modo atual (consulta rápida). */
function TurnGuide({ mode }: { mode: TurnMode }) {
  const guide = dnd5eTurnGuides[mode];
  return (
    <Fold title={`Regras do turno · ${turnModeLabels[mode]}`}>
      <AppText variant="small">{guide.intro}</AppText>
      {guide.economy.map((line) => (
        <AppText key={line} variant="small">
          • {line}
        </AppText>
      ))}
      {guide.actions.map((key) => (
        <AppText key={key} variant="small">
          <AppText variant="small" style={{ fontFamily: fonts.sansSemiBold, color: colors.fg }}>
            {dnd5eActions[key].label}:{' '}
          </AppText>
          {dnd5eActions[key].summary}
        </AppText>
      ))}
    </Fold>
  );
}

/** Trecho recolhido dentro de um cartão. */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.fold}>
      <Pressable
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.name}
      >
        <AppText variant="muted" style={{ flex: 1 }}>
          {title}
        </AppText>
        <ChevronDown
          size={18}
          color={colors.fgMuted}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </Pressable>
      {open ? children : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] },
  name: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  turn: {
    padding: spacing[3],
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.parchmentEdge,
    backgroundColor: 'rgba(80, 22, 36, 0.4)',
  },
  entry: {
    gap: spacing[2],
    padding: spacing[3],
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  entryTurn: { borderColor: colors.parchmentEdge, backgroundColor: 'rgba(80, 22, 36, 0.6)' },
  fold: {
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingBottom: spacing[1],
  },
});
