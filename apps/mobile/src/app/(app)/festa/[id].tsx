import {
  PARTY_HEROES,
  PARTY_LIMITS,
  PARTY_OUTCOMES,
  findPartyCard,
  findPartyHero,
  partyStatusLabels,
  type PartyCard,
} from '@codexveil/domain';
import {
  getPartyState,
  partySecondsLeft,
  pickPartyHero,
  submitPartyAction,
  votePartyOption,
  type PartyOption,
  type PartyState,
} from '@codexveil/database';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Crown, Lock, Shield, Sword, Timer, Trophy } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { DiceThrow } from '@/components/dice/dice-throw';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { HealthBar } from '@/components/ui/health-bar';
import { SectionHeader } from '@/components/ui/layout';
import { AppText, Badge, Card } from '@/components/ui/primitives';
import { Screen } from '@/components/ui/screen';
import { ErrorState, LoadingState, Notice } from '@/components/ui/states';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { useAsyncData, useRealtimeRefresh } from '@/lib/hooks';
import { getSupabase } from '@/lib/supabase';
import { colors, radii, spacing } from '@/lib/theme';

/** Sala do Modo Festa no celular do jogador: herói, ação, voto, dado, PV e pontos ao vivo. */
export default function PartyRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const roomId = String(id);
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { data, error, loading, refreshing, reload } = useAsyncData(async () => {
    const state = await getPartyState(getSupabase(), roomId);
    return { state, offset: new Date(state.now).getTime() - Date.now() };
  }, `festa:${roomId}`);
  const live = useRealtimeRefresh(
    `festa:${roomId}`,
    [{ table: 'party_rooms', filter: `id=eq.${roomId}` }],
    reload,
  );
  const now = useNow(Boolean(data?.state.room.phaseEndsAt));

  const run = async (action: () => Promise<unknown>, success?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      if (success) toast({ tone: 'success', title: success });
    } catch (cause) {
      toast({ tone: 'danger', title: 'Não deu certo', description: failureMessage(cause) });
    } finally {
      setBusy(false);
      reload();
    }
  };

  if (loading) return <LoadingState label="Entrando na sala…" />;
  if (!data) return <ErrorState message={error ?? 'Sala indisponível.'} onRetry={reload} />;
  const { state } = data;
  const seconds = partySecondsLeft(state, data.offset, now);
  const props = { state, busy, run };

  return (
    <Screen
      eyebrow={`Sala ${state.room.code}`}
      title={state.room.title || 'Modo Festa'}
      subtitle={`Mestre: ${state.room.gmName}`}
      refreshing={refreshing}
      onRefresh={reload}
      headerAction={<PhaseTimer seconds={seconds} />}
    >
      <Stack.Screen options={{ title: 'Modo Festa' }} />
      <View style={styles.row}>
        <Badge label={partyStatusLabels[state.room.status]} tone="parchment" />
        {live !== 'live' ? <Badge label="Reconectando…" tone="warning" /> : null}
      </View>
      {error ? <Notice tone="warning" message={error} /> : null}
      {state.isGm ? (
        <Notice message="Você é o mestre desta sala: conduza a partida pelo site, na tela grande." />
      ) : null}
      <MyHero state={state} />
      {state.room.status === 'fim' ? <FinalCard state={state} /> : null}
      {state.room.status === 'lobby' && !state.isGm ? <HeroPicker {...props} /> : null}
      {state.round && state.room.status !== 'lobby' && state.room.status !== 'fim' ? (
        <Card ornate>
          <AppText variant="eyebrow">Rodada {state.round.number}</AppText>
          <AppText variant="serif">{state.round.scene}</AppText>
        </Card>
      ) : null}
      <EnemyCard state={state} />
      {state.room.status === 'escrevendo' && !state.isGm ? (
        <ActionWriter key={state.round?.id} {...props} />
      ) : null}
      {state.room.status === 'votando' || state.room.status === 'revelando' ? (
        <Ballot {...props} />
      ) : null}
      {state.room.status === 'resultado' ? <RollResult state={state} /> : null}
      {state.room.status === 'lobby' ? (
        <Notice message="Esperando o mestre começar a partida." />
      ) : null}
      <Scoreboard state={state} />
      <History state={state} />
    </Screen>
  );
}

type Props = {
  state: PartyState;
  busy: boolean;
  run: (action: () => Promise<unknown>, success?: string) => Promise<void>;
};

function useNow(ticking: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(timer);
  }, [ticking]);
  return now;
}

function PhaseTimer({ seconds }: { seconds: number | null }) {
  if (seconds === null) return null;
  const urgent = seconds <= 10;
  return (
    <View
      style={[styles.timer, urgent && { borderColor: colors.danger }]}
      accessible
      accessibilityLabel={`Faltam ${seconds} segundos`}
    >
      <Timer size={16} color={urgent ? colors.danger : colors.fgAccent} />
      <AppText variant="number" style={urgent ? { color: colors.danger } : undefined}>
        {seconds}s
      </AppText>
    </View>
  );
}

function MyHero({ state }: { state: PartyState }) {
  const me = state.players.find((player) => player.userId === state.me);
  const hero = findPartyHero(me?.hero);
  if (!me || !hero) return null;
  return (
    <Card>
      <View style={styles.between}>
        <View style={{ flex: 1 }}>
          <AppText variant="eyebrow">Seu herói</AppText>
          <AppText variant="heading">{hero.name}</AppText>
          <AppText variant="small">{hero.role}</AppText>
        </View>
        <View style={styles.points}>
          <Trophy size={16} color={colors.fgAccent} />
          <AppText variant="number">{me.points}</AppText>
        </View>
      </View>
      <HealthBar current={me.hp} max={me.maxHp} />
      <AppText variant="muted">{hero.ability}</AppText>
    </Card>
  );
}

function HeroPicker({ state, busy, run }: Props) {
  const me = state.players.find((player) => player.userId === state.me);
  const taken = new Set(
    state.players.filter((player) => player.userId !== state.me).map((player) => player.hero),
  );
  return (
    <>
      <SectionHeader title={me?.hero ? 'Trocar de herói' : 'Escolha seu herói'} />
      {PARTY_HEROES.map((hero) => {
        const blocked = taken.has(hero.key);
        const mine = me?.hero === hero.key;
        return (
          <Pressable
            key={hero.key}
            disabled={blocked || busy || mine}
            onPress={() =>
              void run(() => pickPartyHero(getSupabase(), state.room.id, hero.key), hero.name)
            }
            accessibilityRole="button"
            accessibilityState={{ disabled: blocked, selected: mine }}
            accessibilityLabel={`${hero.name}, ${hero.role}, ${hero.hp} PV${blocked ? ', ocupado' : ''}`}
            style={({ pressed }) => [
              styles.option,
              mine && styles.selected,
              blocked && { opacity: 0.4 },
              pressed && { backgroundColor: colors.hover },
            ]}
          >
            <View style={styles.between}>
              <AppText variant="heading">{hero.name}</AppText>
              {blocked ? <Lock size={16} color={colors.fgMuted} /> : null}
              {mine ? <Badge label="Seu" tone="parchment" /> : null}
            </View>
            <AppText variant="small">
              {hero.role} · {hero.hp} PV{blocked ? ' · ocupado' : ''}
            </AppText>
            <AppText variant="muted">{hero.ability}</AppText>
          </Pressable>
        );
      })}
    </>
  );
}

function ActionWriter({ state, busy, run }: Props) {
  const saved = state.mySubmission ?? '';
  const [text, setText] = useState(saved);
  return (
    <Card ornate>
      <AppText variant="heading">O que seu herói faz?</AppText>
      <AppText variant="muted">Ninguém vê a sua ação até a revelação.</AppText>
      <Field
        label={`Sua ação (${text.length}/${PARTY_LIMITS.actionLength})`}
        value={text}
        onChangeText={setText}
        multiline
        maxLength={PARTY_LIMITS.actionLength}
        placeholder="Eu subo na torre do sino e…"
      />
      <Button
        label={state.mySubmission ? 'Atualizar a ação' : 'Enviar a ação'}
        disabled={!text.trim() || text === saved}
        loading={busy}
        onPress={() =>
          void run(
            () => submitPartyAction(getSupabase(), state.room.id, text),
            state.mySubmission ? 'Ação atualizada' : 'Ação enviada',
          )
        }
      />
      {state.mySubmission ? (
        <AppText variant="small">Enviada. Dá para editar até a fase fechar.</AppText>
      ) : null}
    </Card>
  );
}

function Ballot({ state, busy, run }: Props) {
  const round = state.round;
  const voting = state.room.status === 'votando';
  const combat = round?.kind === 'combate';
  return (
    <>
      <SectionHeader
        title={
          voting
            ? combat
              ? 'Vote na carta do turno'
              : 'Vote na melhor ação'
            : round?.tied.length
              ? 'Empate: o mestre escolhe'
              : 'Revelação'
        }
      />
      {voting && !state.isGm ? (
        <AppText variant="muted">
          {combat
            ? 'Apoio ajuda o ataque; defesa reduz o dano. Seu voto fica oculto até a revelação.'
            : 'Sem autor e embaralhadas. Você não vota na sua. Seu voto fica oculto.'}
        </AppText>
      ) : null}
      {state.options.map((option) => (
        <BallotOption key={option.id} option={option} state={state} busy={busy} run={run} />
      ))}
      {!state.options.length ? <Notice message="Ninguém mandou ação nesta rodada." /> : null}
    </>
  );
}

function BallotOption({ option, state, busy, run }: Props & { option: PartyOption }) {
  const round = state.round;
  const card = findPartyCard(option.id);
  const chosen = state.myVote === option.id;
  const winner = round?.winnerId === option.id;
  const canVote = state.room.status === 'votando' && !state.isGm && !option.mine;
  return (
    <View
      style={[
        styles.option,
        chosen && styles.chosen,
        winner && styles.selected,
        option.hidden && { opacity: 0.5 },
      ]}
    >
      {card ? (
        <CardFace card={card} />
      ) : (
        <AppText variant="serif">
          {option.hidden ? 'Ação ocultada pelo mestre' : option.text}
        </AppText>
      )}
      {round?.revealed ? (
        <AppText variant="small">
          {option.authorName ? `${option.authorName} · ` : ''}
          {option.votes ?? 0} voto{option.votes === 1 ? '' : 's'}
          {winner ? ' · vencedora' : ''}
          {round.tied.includes(option.id) ? ' · empatada' : ''}
        </AppText>
      ) : null}
      {option.mine && state.room.status === 'votando' ? (
        <AppText variant="small" style={{ color: colors.fgMuted }}>
          Sua ação: não dá para votar nela.
        </AppText>
      ) : null}
      {canVote ? (
        <Button
          label={chosen ? 'Seu voto' : 'Votar'}
          variant={chosen ? 'primary' : 'secondary'}
          compact
          disabled={busy || chosen}
          onPress={() =>
            void run(
              () => votePartyOption(getSupabase(), state.room.id, option.id),
              'Voto registrado',
            )
          }
        />
      ) : null}
    </View>
  );
}

function CardFace({ card }: { card: PartyCard }) {
  const Icon = card.kind === 'apoio' ? Sword : Shield;
  const numbers = [
    card.attack ? `+${card.attack} no ataque` : '',
    card.damage ? `+${card.damage} de dano` : '',
    card.reduce ? `−${card.reduce} no dano recebido` : '',
    card.heal ? `+${card.heal} PV` : '',
  ].filter(Boolean);
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.row}>
        <Icon size={16} color={colors.fgAccent} />
        <AppText variant="heading">{card.name}</AppText>
        <Badge
          label={card.kind === 'apoio' ? 'Apoio' : 'Defesa'}
          tone={card.kind === 'apoio' ? 'brand' : 'success'}
        />
      </View>
      <AppText variant="muted">{card.effect}</AppText>
      <AppText variant="small">{numbers.join(' · ')}</AppText>
    </View>
  );
}

function EnemyCard({ state }: { state: PartyState }) {
  const { room } = state;
  if (room.mode !== 'combate' || !room.enemyName) return null;
  return (
    <Card>
      <AppText variant="eyebrow">Inimigo</AppText>
      <AppText variant="heading">{room.enemyName}</AppText>
      <HealthBar current={room.enemyHp ?? 0} max={room.enemyMaxHp} />
      <AppText variant="small">
        Causa {room.enemyDamage ?? 0} de dano em cada herói quando o turno passa.
      </AppText>
    </Card>
  );
}

/** Dado: o d20 é rolado no servidor; aqui ele cai na tela uma vez por rodada. */
function RollResult({ state }: { state: PartyState }) {
  const round = state.round;
  const [shown, setShown] = useState<string | null>(null);
  const seen = useRef<string | null>(null);
  const roll = round?.roll ?? null;
  useEffect(() => {
    if (roll === null || !round || seen.current === round.id) return;
    seen.current = round.id;
    setShown(round.id);
  }, [roll, round]);
  if (!round || roll === null) return null;
  const band = PARTY_OUTCOMES.find((item) => item.key === round.outcome);
  const winner = state.options.find((option) => option.id === round.winnerId);
  const card = findPartyCard(round.winnerId);
  return (
    <Card ornate>
      {shown === round.id ? (
        <DiceThrow
          roll={{
            key: round.number,
            expression: '1d20',
            mode: 'normal',
            dice: [{ sign: 1, count: 1, sides: 20, values: [roll], kept: [roll] }],
            modifier: 0,
            total: roll,
            label: card ? card.name : 'Ação vencedora',
            secret: false,
          }}
          onDone={() => setShown(null)}
        />
      ) : null}
      <AppText variant="eyebrow">Resultado</AppText>
      <View style={styles.row}>
        <AppText variant="display">{roll}</AppText>
        {round.kind === 'cena' && band ? (
          <View style={{ flex: 1 }}>
            <AppText variant="heading">{band.label}</AppText>
            <AppText variant="muted">{band.hint}</AppText>
          </View>
        ) : null}
      </View>
      {card ? <CardFace card={card} /> : null}
      {winner && !card ? (
        <AppText variant="serif">
          {winner.text}
          {winner.authorName ? ` — ${winner.authorName} ganha 1 ponto` : ''}
        </AppText>
      ) : null}
      {round.kind === 'combate' ? (
        <AppText variant="body">
          {round.attackTotal !== null ? `Ataque ${round.attackTotal}: ` : ''}
          {round.enemyDamage ? `${round.enemyDamage} de dano no inimigo` : 'o ataque errou'}
          {round.heroDamage ? ` · cada herói perde ${round.heroDamage} PV` : ''}
          {round.heal ? ` · cada herói recupera ${round.heal} PV` : ''}
        </AppText>
      ) : null}
      {round.resultText ? <AppText variant="serif">{round.resultText}</AppText> : null}
    </Card>
  );
}

function Scoreboard({ state }: { state: PartyState }) {
  const ranked = [...state.players].sort((a, b) => b.points - a.points);
  return (
    <>
      <SectionHeader title={`Grupo (${state.players.length})`} />
      {ranked.map((player) => {
        const hero = findPartyHero(player.hero);
        const phase = state.room.status;
        const done =
          (phase === 'escrevendo' && player.submitted) || (phase === 'votando' && player.voted);
        return (
          <View key={player.userId} style={styles.player}>
            <View style={styles.between}>
              <View style={{ flex: 1 }}>
                <AppText variant="body">
                  {player.name}
                  {player.userId === state.me ? ' (você)' : ''}
                </AppText>
                <AppText variant="small">{hero ? hero.name : 'Escolhendo herói…'}</AppText>
              </View>
              {done ? <Badge label="Pronto" tone="success" /> : null}
              <View style={styles.points}>
                <Trophy size={14} color={colors.fgAccent} />
                <AppText variant="number">{player.points}</AppText>
              </View>
            </View>
            {hero ? <HealthBar current={player.hp} max={player.maxHp} /> : null}
          </View>
        );
      })}
    </>
  );
}

function FinalCard({ state }: { state: PartyState }) {
  const ranked = [...state.players].sort((a, b) => b.points - a.points);
  return (
    <Card ornate>
      <AppText variant="title">Fim de jogo</AppText>
      {ranked.map((player, index) => (
        <View key={player.userId} style={styles.between}>
          <View style={styles.row}>
            {index === 0 ? <Crown size={18} color={colors.fgAccent} /> : null}
            <AppText variant="body">
              {index + 1}. {player.name} · {findPartyHero(player.hero)?.name ?? '—'}
            </AppText>
          </View>
          <AppText variant="number">{player.points}</AppText>
        </View>
      ))}
    </Card>
  );
}

function History({ state }: { state: PartyState }) {
  const items = state.history.filter((item) => item.roll !== null);
  if (!items.length) return null;
  return (
    <>
      <SectionHeader title="Histórico" />
      {[...items].reverse().map((item) => {
        const card = findPartyCard(item.card);
        const band = PARTY_OUTCOMES.find((outcome) => outcome.key === item.outcome);
        return (
          <View key={item.number} style={styles.player}>
            <AppText variant="eyebrow">
              Rodada {item.number} · {item.kind === 'combate' ? 'Combate' : 'Cena'}
            </AppText>
            <AppText variant="body">
              {card
                ? card.name
                : `${item.winnerText ?? '—'}${item.winnerName ? ` (${item.winnerName})` : ''}`}
            </AppText>
            <AppText variant="small">
              d20: {item.roll}
              {band && item.kind === 'cena' ? ` · ${band.label}` : ''}
              {item.enemyDamage ? ` · ${item.enemyDamage} no inimigo` : ''}
              {item.heroDamage ? ` · ${item.heroDamage} em cada herói` : ''}
            </AppText>
            {item.resultText ? <AppText variant="muted">{item.resultText}</AppText> : null}
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], flexWrap: 'wrap' },
  between: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  points: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.lineStrong,
    borderRadius: radii.md,
    paddingHorizontal: spacing[2],
    paddingVertical: 4,
  },
  option: {
    gap: 6,
    padding: spacing[3],
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    backgroundColor: colors.raised,
  },
  selected: { borderColor: colors.fgAccent },
  chosen: { borderColor: colors.fgBrand },
  player: {
    gap: 6,
    padding: spacing[2],
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
});
