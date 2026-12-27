'use client';

import {
  PARTY_CARDS,
  PARTY_COMBAT,
  PARTY_LIMITS,
  PARTY_SAMPLE_ADVENTURE,
  findPartyCard,
} from '@codexveil/domain';
import {
  choosePartyWinner,
  closePartyRoom,
  deletePartyRoom,
  endPartyCombat,
  hidePartyAction,
  nextPartyCombatTurn,
  openPartyVoting,
  openPartyWriting,
  removePartyPlayer,
  revealPartyVotes,
  rollPartyDie,
  setPartyResult,
  startPartyCombat,
  startPartyScene,
  type PartyOption,
} from '@codexveil/database';
import { Dices, EyeOff, Flag, Swords, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { CheckboxField, TextareaField, TextField } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/use-confirm';
import { cx } from '@/lib/cx';
import { routes } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  CardFace,
  EnemyCard,
  FinalScreen,
  HistoryList,
  PhaseTimer,
  RollReveal,
  Scoreboard,
  StatusBadge,
} from './party-parts';
import { DieGuide } from './party-guide';
import type { PartyApi } from './use-party';

const client = () => getSupabaseBrowserClient();
const whole = (value: string, min: number, max: number) =>
  Math.min(max, Math.max(min, Math.trunc(Number(value) || 0)));

/** Tela do mestre, feita para a TV da sala: código grande, cena, timer, votos e dado. */
export function GmScreen({ api }: { api: PartyApi }) {
  const { state, run, busy, secondsLeft } = api;
  const { room, round } = state;
  const [confirm, confirmDialog] = useConfirm();
  const [seconds, setSeconds] = useState(room.timerSeconds ?? PARTY_LIMITS.timerDefault);
  const [autoClose, setAutoClose] = useState(true);
  const id = room.id;
  const router = useRouter();

  // Timer zerado: o mestre (esta tela) fecha a fase; o servidor já recusa envio atrasado.
  const closedKey = useRef('');
  useEffect(() => {
    if (!autoClose || secondsLeft !== 0 || busy) return;
    const key = `${round?.id}:${room.status}`;
    if (closedKey.current === key) return;
    if (room.status === 'escrevendo') {
      closedKey.current = key;
      void run(() => openPartyVoting(client(), id, seconds));
    } else if (room.status === 'votando') {
      closedKey.current = key;
      void run(() => revealPartyVotes(client(), id));
    }
  }, [autoClose, secondsLeft, busy, room.status, round?.id, id, seconds, run]);

  if (room.status === 'fim') {
    const remove = async () => {
      if (
        await confirm({
          title: 'Apagar esta sala?',
          description: 'A sala, o ranking e o histórico somem para todos os participantes.',
          confirmLabel: 'Apagar',
          tone: 'danger',
        })
      ) {
        if (await run(() => deletePartyRoom(client(), id), 'Sala apagada')) {
          router.push(routes.party);
        }
      }
    };
    return (
      <div className="flex flex-col gap-4">
        {confirmDialog}
        <FinalScreen state={state} />
        <Button
          className="self-start"
          variant="danger"
          size="sm"
          loading={busy}
          icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
          onClick={() => void remove()}
        >
          Apagar sala
        </Button>
      </div>
    );
  }

  const removePlayer = async (player: { userId: string; name: string }) => {
    if (
      await confirm({
        title: `Remover ${player.name}?`,
        description: 'A pessoa sai da sala e não volta com o mesmo código.',
        confirmLabel: 'Remover',
        tone: 'danger',
      })
    )
      await run(() => removePartyPlayer(client(), id, player.userId), 'Jogador removido');
  };
  const finish = async () => {
    if (
      await confirm({
        title: 'Encerrar a partida?',
        description: 'Ninguém entra nem joga mais; o ranking e o histórico ficam para todos.',
        confirmLabel: 'Encerrar',
        tone: 'danger',
      })
    )
      await run(() => closePartyRoom(client(), id));
  };
  const timerField = (
    <TextField
      id={`${id}-seconds`}
      label="Tempo desta fase (segundos)"
      hint={`De ${PARTY_LIMITS.timerMin} a ${PARTY_LIMITS.timerMax}; 0 é sem relógio.`}
      onBlur={() => setSeconds((value) => (value > 0 ? Math.max(PARTY_LIMITS.timerMin, value) : 0))}
      type="number"
      min={0}
      max={PARTY_LIMITS.timerMax}
      value={seconds}
      onChange={(event) => setSeconds(whole(event.target.value, 0, PARTY_LIMITS.timerMax))}
      fieldClassName="w-56"
    />
  );

  return (
    <div className="flex flex-col gap-6">
      {confirmDialog}
      <header className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-line bg-raised p-5">
        <div>
          <p className="eyebrow">Código da sala · entre em Modo Festa, no app ou no site</p>
          <p className="tabular font-display text-6xl tracking-[0.25em] text-fg-accent sm:text-7xl">
            {room.code}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <StatusBadge state={state} />
            {room.title ? <span className="text-fg-secondary">{room.title}</span> : null}
            {api.live !== 'live' ? <Badge tone="warning">Reconectando…</Badge> : null}
          </div>
        </div>
        <div className="flex flex-col items-end gap-3">
          <PhaseTimer seconds={secondsLeft} big />
          <Button
            variant="ghost"
            size="sm"
            icon={<Flag className="h-4 w-4" />}
            onClick={() => void finish()}
          >
            Encerrar partida
          </Button>
        </div>
      </header>

      <Scoreboard
        state={state}
        {...(room.status === 'lobby' || room.status === 'cena'
          ? { onRemove: (player) => void removePlayer(player) }
          : {})}
      />
      <EnemyCard state={state} />

      {room.status === 'lobby' ? (
        <>
          {state.players.length < PARTY_LIMITS.minPlayers ? (
            <Alert tone="info">
              O ideal é de {PARTY_LIMITS.minPlayers} a {PARTY_LIMITS.maxPlayers} jogadores, além de
              você. Com 1 já dá para começar, mas ninguém vota na própria ação, então a votação só
              funciona bem a partir de {PARTY_LIMITS.minPlayers}.
            </Alert>
          ) : null}
          <SceneEditor
            api={api}
            title="Primeira cena"
            action="Começar a partida"
            disabled={!state.players.length || state.players.some((player) => !player.hero)}
            hint={
              !state.players.length
                ? 'Esperando pelo menos 1 jogador entrar com o código, no app ou no site.'
                : state.players.some((player) => !player.hero)
                  ? 'Espere todo mundo escolher um herói.'
                  : undefined
            }
          />
        </>
      ) : null}

      {room.status === 'cena' && round ? (
        <Card ornate>
          <CardHeader title={`Rodada ${round.number}`} />
          <p className="text-2xl leading-relaxed whitespace-pre-wrap text-fg">{round.scene}</p>
          <div className="mt-5 flex flex-wrap items-end gap-3">
            {timerField}
            {room.mode === 'combate' ? (
              <Button
                loading={busy}
                icon={<Swords className="h-4 w-4" />}
                onClick={() => void run(() => nextPartyCombatTurn(client(), id, seconds))}
              >
                Começar o turno: votar as cartas
              </Button>
            ) : (
              <Button
                loading={busy}
                onClick={() => void run(() => openPartyWriting(client(), id, seconds))}
              >
                Abrir a escrita das ações
              </Button>
            )}
          </div>
        </Card>
      ) : null}
      {room.status === 'cena' && room.mode === 'historia' ? (
        <>
          <SceneEditor
            api={api}
            title="Corrigir a cena"
            action="Salvar a cena"
            initial={round?.scene ?? ''}
          />
          <CombatStarter api={api} />
        </>
      ) : null}

      {room.status === 'escrevendo' && round ? (
        <Card ornate>
          <CardHeader
            title="Escrevam a sua ação!"
            description="Cada um no seu celular. Ninguém vê a ação dos outros até a revelação."
          />
          <p className="text-2xl leading-relaxed whitespace-pre-wrap text-fg">{round.scene}</p>
          <p className="mt-4 text-lg text-fg-secondary">
            {state.players.filter((player) => player.submitted).length} de {state.players.length}{' '}
            mandaram.
          </p>
          <div className="mt-4 flex flex-wrap items-end gap-3">
            {timerField}
            <Button
              loading={busy}
              onClick={() => void run(() => openPartyVoting(client(), id, seconds))}
            >
              Fechar a escrita e abrir a votação
            </Button>
          </div>
        </Card>
      ) : null}

      {room.status === 'votando' ? (
        <Card ornate>
          <CardHeader
            title={round?.kind === 'combate' ? 'Votem na carta do turno!' : 'Votem na melhor ação!'}
            description={
              round?.kind === 'combate'
                ? 'Apoio ajuda o ataque do grupo; defesa reduz o dano recebido.'
                : 'As ações estão embaralhadas e sem autor. Ninguém vota na própria.'
            }
          />
          <OptionsList api={api} moderate />
          <p className="mt-4 text-lg text-fg-secondary">
            {state.players.filter((player) => player.voted).length} de {state.players.length}{' '}
            votaram.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button loading={busy} onClick={() => void run(() => revealPartyVotes(client(), id))}>
              Fechar a votação e revelar
            </Button>
          </div>
        </Card>
      ) : null}

      {room.status === 'revelando' && round ? (
        <Card ornate>
          <CardHeader
            title="Revelação"
            description={
              round.tied.length
                ? 'Empate! O mestre escolhe entre as mais votadas.'
                : round.winnerId
                  ? 'Rolem o dado da ação vencedora.'
                  : 'Ninguém mandou ação nesta rodada.'
            }
          />
          <OptionsList api={api} />
          <div className="mt-4 flex flex-wrap gap-3">
            {round.winnerId ? (
              <Button
                size="lg"
                loading={busy}
                icon={<Dices className="h-5 w-5" />}
                onClick={() => void run(() => rollPartyDie(client(), id))}
              >
                Rolar o d20
              </Button>
            ) : null}
          </div>
          {!round.winnerId ? null : round.kind === 'combate' ? (
            <p className="mt-3 text-sm text-fg-secondary">
              d20 é um dado de 20 lados. O site sorteia o número e soma o ataque da carta: com{' '}
              {PARTY_COMBAT.hitTarget} ou mais, o grupo acerta. Um 1 sempre erra; um 20 sempre
              acerta e dobra o dano.
            </p>
          ) : (
            <details className="mt-3">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm text-fg-muted hover:text-fg">
                O que é o d20 e o que cada número quer dizer
              </summary>
              <DieGuide />
            </details>
          )}
        </Card>
      ) : null}

      {room.status === 'resultado' && round ? (
        <Card ornate>
          <CardHeader title="Resultado" />
          <RollReveal state={state} />
          <ResultEditor api={api} />
        </Card>
      ) : null}
      {room.status === 'resultado' ||
      (room.status === 'revelando' && !round?.winnerId && !round?.tied.length) ? (
        <NextStep api={api} seconds={seconds} timerField={timerField} />
      ) : null}

      <CheckboxField
        id={`${id}-auto`}
        label="Fechar a fase sozinho quando o tempo acabar"
        checked={autoClose}
        onChange={(event) => setAutoClose(event.target.checked)}
      />
      <Card>
        <CardHeader title="Histórico" />
        <HistoryList items={state.history} />
      </Card>
    </div>
  );
}

/** Opções da votação: ações (com autor e votos depois da revelação) ou cartas de combate. */
function OptionsList({ api, moderate = false }: { api: PartyApi; moderate?: boolean }) {
  const { state, run, busy } = api;
  const round = state.round!;
  const revealed = round.revealed;
  const chooser = state.room.status === 'revelando' && round.tied.length > 0;
  const winner = (option: PartyOption) => round.winnerId === option.id;
  const choose = (option: PartyOption) =>
    void run(() => choosePartyWinner(client(), state.room.id, option.id));
  if (!state.options.length) return <p className="text-fg-muted">Nenhuma ação na votação.</p>;
  return (
    <ul
      className={cx(
        'grid gap-3',
        round.kind === 'combate' ? 'sm:grid-cols-2 xl:grid-cols-4' : 'lg:grid-cols-2',
      )}
    >
      {state.options.map((option, index) => {
        const card = findPartyCard(option.id);
        const tied = round.tied.includes(option.id);
        return (
          <li
            key={option.id}
            className={cx(
              'flex flex-col gap-2 rounded-lg border p-4',
              winner(option)
                ? 'border-parchment-400 bg-parchment-200/10'
                : tied
                  ? 'border-amber-400/60'
                  : 'border-line bg-raised',
              option.hidden && 'opacity-60',
            )}
          >
            {card ? (
              <CardFace card={card} />
            ) : (
              <>
                <span className="eyebrow">Ação {index + 1}</span>
                <p className="text-xl text-fg">
                  {option.hidden ? 'Ação ocultada pelo mestre' : option.text}
                </p>
                {option.hidden && option.text ? (
                  <p className="text-sm text-fg-muted line-through">{option.text}</p>
                ) : null}
              </>
            )}
            {revealed ? (
              <p className="text-sm text-fg-secondary">
                {option.authorName ? `${option.authorName} · ` : ''}
                <strong className="tabular">{option.votes ?? 0}</strong> voto
                {option.votes === 1 ? '' : 's'}
                {winner(option) ? ' · vencedora' : ''}
              </p>
            ) : null}
            {moderate && !card ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                icon={<EyeOff className="h-4 w-4" />}
                onClick={() =>
                  void run(() =>
                    hidePartyAction(client(), option.id, !option.hidden, 'Ocultada pelo mestre'),
                  )
                }
              >
                {option.hidden ? 'Devolver à votação' : 'Ocultar'}
              </Button>
            ) : null}
            {chooser && tied ? (
              <Button size="sm" disabled={busy} onClick={() => choose(option)}>
                Escolher esta
              </Button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function SceneEditor({
  api,
  title,
  action,
  initial,
  disabled = false,
  hint,
}: {
  api: PartyApi;
  title: string;
  action: string;
  initial?: string;
  disabled?: boolean;
  hint?: string | undefined;
}) {
  const { state, run, busy } = api;
  const played = state.history.filter((item) => item.kind === 'cena').length;
  const sample = PARTY_SAMPLE_ADVENTURE.scenes;
  // O rascunho fica neste navegador até a cena ser usada: recarregar não volta para a cena 1.
  const draftKey = `codexveil:festa:${state.room.id}:${state.round?.id ?? 'lobby'}:${title}`;
  const [text, setTextState] = useState(
    () => readDraft(draftKey) ?? initial ?? sample[Math.min(played, sample.length - 1)]?.text ?? '',
  );
  const setText = (value: string) => {
    setTextState(value);
    writeDraft(draftKey, value);
  };
  return (
    <Card>
      <CardHeader
        title={title}
        description={`Escreva livre ou use uma cena de “${PARTY_SAMPLE_ADVENTURE.title}”, a aventura de exemplo.`}
      />
      <div className="mb-3 flex flex-wrap gap-2">
        {sample.map((scene, index) => (
          <Button
            key={scene.title}
            size="sm"
            variant="secondary"
            onClick={() => setText(scene.text)}
          >
            {index + 1}. {scene.title}
          </Button>
        ))}
      </div>
      <TextareaField
        id={`${state.room.id}-scene-${title}`}
        label="Cena"
        rows={5}
        maxLength={PARTY_LIMITS.sceneLength}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {hint ? <p className="mt-2 text-sm text-fg-muted">{hint}</p> : null}
      <Button
        className="mt-3"
        loading={busy}
        disabled={disabled || !text.trim()}
        onClick={() =>
          void run(() => startPartyScene(client(), state.room.id, text)).then((ok) => {
            if (ok) writeDraft(draftKey, null);
          })
        }
      >
        {action}
      </Button>
    </Card>
  );
}

function readDraft(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeDraft(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Sem armazenamento: o rascunho vale só até recarregar.
  }
}

function CombatStarter({ api }: { api: PartyApi }) {
  const { state, run, busy } = api;
  const suggested = PARTY_SAMPLE_ADVENTURE.scenes.find((scene) => scene.enemy)?.enemy;
  const [name, setName] = useState('');
  const [hp, setHp] = useState(30);
  const [damage, setDamage] = useState(3);
  return (
    <Card>
      <CardHeader
        title="Abrir combate"
        description="Em cada turno, a galera vota numa carta de apoio ou de defesa."
        icon={<Swords className="h-5 w-5" />}
      />
      <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_8rem_8rem]">
        <TextField
          id={`${state.room.id}-enemy`}
          label="Inimigo"
          maxLength={80}
          value={name}
          placeholder={suggested?.name}
          onChange={(event) => setName(event.target.value)}
        />
        <TextField
          id={`${state.room.id}-enemy-hp`}
          label="PV"
          type="number"
          min={1}
          max={PARTY_LIMITS.enemyHpMax}
          value={hp}
          onChange={(event) => setHp(whole(event.target.value, 1, PARTY_LIMITS.enemyHpMax))}
        />
        <TextField
          id={`${state.room.id}-enemy-damage`}
          label="Dano por turno"
          type="number"
          min={0}
          max={PARTY_LIMITS.enemyDamageMax}
          value={damage}
          onChange={(event) => setDamage(whole(event.target.value, 0, PARTY_LIMITS.enemyDamageMax))}
        />
      </div>
      <details className="mt-3 text-sm text-fg-secondary">
        <summary className="cursor-pointer">As 8 cartas</summary>
        <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {PARTY_CARDS.map((card) => (
            <li key={card.key}>
              <CardFace card={card} />
            </li>
          ))}
        </ul>
      </details>
      <Button
        className="mt-3"
        variant="secondary"
        loading={busy}
        disabled={!(name.trim() || suggested)}
        onClick={() =>
          void run(() =>
            startPartyCombat(client(), state.room.id, {
              name: name.trim() || suggested!.name,
              hp,
              damage,
            }),
          )
        }
      >
        Começar o combate
      </Button>
    </Card>
  );
}

function ResultEditor({ api }: { api: PartyApi }) {
  const { state, run, busy } = api;
  const [text, setText] = useState(state.round?.resultText ?? '');
  return (
    <div className="mt-5 flex flex-col gap-2">
      <TextareaField
        id={`${state.room.id}-result-${state.round?.id}`}
        label="Desfecho (aparece no histórico)"
        rows={3}
        maxLength={PARTY_LIMITS.resultLength}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      <Button
        className="self-start"
        size="sm"
        variant="secondary"
        loading={busy}
        disabled={text === (state.round?.resultText ?? '')}
        onClick={() =>
          void run(() => setPartyResult(client(), state.room.id, text), 'Desfecho salvo')
        }
      >
        Salvar o desfecho
      </Button>
    </div>
  );
}

/** Depois do resultado: próxima cena, combate (ou o próximo turno) ou fim. */
function NextStep({
  api,
  seconds,
  timerField,
}: {
  api: PartyApi;
  seconds: number;
  timerField: React.ReactNode;
}) {
  const { state, run, busy } = api;
  const { room } = state;
  if (room.mode === 'combate') {
    return (
      <Card>
        <CardHeader title="Próximo passo" />
        <div className="flex flex-wrap items-end gap-3">
          {(room.enemyHp ?? 0) > 0 ? (
            <>
              {timerField}
              <Button
                loading={busy}
                icon={<Swords className="h-4 w-4" />}
                onClick={() => void run(() => nextPartyCombatTurn(client(), room.id, seconds))}
              >
                Próximo turno
              </Button>
            </>
          ) : null}
          <Button
            variant="secondary"
            loading={busy}
            onClick={() => void run(() => endPartyCombat(client(), room.id))}
          >
            Encerrar o combate
          </Button>
        </div>
      </Card>
    );
  }
  return (
    <>
      <SceneEditor
        key={state.round?.id}
        api={api}
        title="Próxima cena"
        action="Começar a próxima cena"
      />
      <CombatStarter api={api} />
    </>
  );
}
