'use client';

import { PARTY_HEROES, PARTY_LIMITS, findPartyCard, findPartyHero } from '@codexveil/domain';
import { pickPartyHero, submitPartyAction, votePartyOption } from '@codexveil/database';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { TextareaField } from '@/components/ui/field';
import { cx } from '@/lib/cx';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { GmScreen } from './gm-screen';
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
import { useParty, type PartyApi } from './use-party';

const client = () => getSupabaseBrowserClient();

/** Sala do Modo Festa: tela do mestre para quem criou; para os jogadores, a versão do navegador. */
export function PartyRoom({ roomId }: { roomId: string }) {
  const party = useParty(roomId);
  if (!party.state) {
    return party.error ? (
      <Alert tone="danger" title="Sala indisponível">
        {party.error}
      </Alert>
    ) : (
      <p className="text-fg-muted">Abrindo a sala…</p>
    );
  }
  const api = party as PartyApi;
  return api.state.isGm ? (
    <GmScreen api={api} />
  ) : (
    <PlayerScreen key={api.state.round?.id ?? 'lobby'} api={api} />
  );
}

/** Tela do jogador no navegador, com as mesmas ações do app. */
function PlayerScreen({ api }: { api: PartyApi }) {
  const { state, run, busy, secondsLeft } = api;
  const { room, round } = state;
  const me = state.players.find((player) => player.userId === state.me);
  const [text, setText] = useState(state.mySubmission ?? '');
  if (room.status === 'fim') return <FinalScreen state={state} />;
  const taken = new Set(state.players.filter((p) => p.userId !== state.me).map((p) => p.hero));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Sala {room.code}</p>
          <h1 className="font-display text-3xl text-fg">{room.title || 'Modo Festa'}</h1>
          <StatusBadge state={state} />
        </div>
        <PhaseTimer seconds={secondsLeft} />
      </header>
      <Alert tone="info">
        Jogue por aqui ou pelo app do Codexveil no celular: é a mesma partida, com as mesmas ações.
      </Alert>

      {room.status === 'lobby' || !me?.hero ? (
        <Card>
          <CardHeader
            title="Escolha seu herói"
            description="Cada herói só pode ser de uma pessoa na sala."
          />
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PARTY_HEROES.map((hero) => {
              const blocked = taken.has(hero.key);
              const mine = me?.hero === hero.key;
              return (
                <li key={hero.key}>
                  <button
                    type="button"
                    disabled={blocked || busy || room.status !== 'lobby'}
                    onClick={() => void run(() => pickPartyHero(client(), room.id, hero.key))}
                    className={cx(
                      'w-full rounded-lg border p-3 text-left',
                      mine ? 'border-parchment-400 bg-parchment-200/10' : 'border-line bg-raised',
                      blocked && 'opacity-40',
                    )}
                  >
                    <span className="font-display text-lg text-fg">{hero.name}</span>
                    <span className="block text-xs text-fg-muted">
                      {hero.role} · {hero.hp} PV{blocked ? ' · ocupado' : ''}
                    </span>
                    <span className="mt-1 block text-sm text-fg-secondary">{hero.ability}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {round && room.status !== 'lobby' ? (
        <Card ornate>
          <CardHeader title={`Rodada ${round.number}`} />
          <p className="text-lg whitespace-pre-wrap text-fg">{round.scene}</p>
        </Card>
      ) : null}
      <EnemyCard state={state} />

      {room.status === 'escrevendo' ? (
        <Card>
          <CardHeader
            title="O que seu herói faz?"
            description="Ninguém vê até a revelação. Dá para editar até a fase fechar."
          />
          <TextareaField
            id={`${room.id}-action`}
            label={`Sua ação (até ${PARTY_LIMITS.actionLength} caracteres)`}
            rows={3}
            maxLength={PARTY_LIMITS.actionLength}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <Button
            className="mt-3"
            loading={busy}
            disabled={!text.trim()}
            onClick={() =>
              void run(() => submitPartyAction(client(), room.id, text), 'Ação enviada')
            }
          >
            {state.mySubmission ? 'Atualizar a ação' : 'Enviar a ação'}
          </Button>
        </Card>
      ) : null}

      {room.status === 'votando' || room.status === 'revelando' ? (
        <Card>
          <CardHeader title={room.status === 'votando' ? 'Vote em uma opção' : 'Revelação'} />
          <ul className="flex flex-col gap-3">
            {state.options.map((option) => {
              const card = findPartyCard(option.id);
              const chosen = state.myVote === option.id;
              return (
                <li
                  key={option.id}
                  className={cx(
                    'rounded-lg border p-3',
                    round?.winnerId === option.id
                      ? 'border-parchment-400'
                      : chosen
                        ? 'border-brand-400'
                        : 'border-line',
                  )}
                >
                  {card ? <CardFace card={card} /> : <p className="text-fg">{option.text}</p>}
                  {round?.revealed ? (
                    <p className="mt-1 text-sm text-fg-secondary">
                      {option.authorName ? `${option.authorName} · ` : ''}
                      {option.votes ?? 0} voto{option.votes === 1 ? '' : 's'}
                    </p>
                  ) : null}
                  {room.status === 'votando' ? (
                    option.mine ? (
                      <p className="mt-1 text-xs text-fg-muted">
                        Sua ação: não dá para votar nela.
                      </p>
                    ) : (
                      <Button
                        className="mt-2"
                        size="sm"
                        variant={chosen ? 'primary' : 'secondary'}
                        disabled={busy}
                        onClick={() =>
                          void run(() => votePartyOption(client(), room.id, option.id))
                        }
                      >
                        {chosen ? 'Seu voto' : 'Votar'}
                      </Button>
                    )
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Card>
      ) : null}

      {room.status === 'resultado' ? (
        <Card ornate>
          <CardHeader title="Resultado" />
          <RollReveal state={state} />
        </Card>
      ) : null}

      <Scoreboard state={state} />
      {me?.hero ? (
        <p className="text-sm text-fg-muted">Você joga com {findPartyHero(me.hero)?.name}.</p>
      ) : null}
      <Card>
        <CardHeader title="Histórico" />
        <HistoryList items={state.history} />
      </Card>
    </div>
  );
}
