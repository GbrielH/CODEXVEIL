'use client';

import {
  PARTY_OUTCOMES,
  findPartyCard,
  findPartyHero,
  partyStatusLabels,
  type PartyCard,
} from '@codexveil/domain';
import type { PartyHistoryItem, PartyPlayer, PartyState } from '@codexveil/database';
import { Heart, Timer, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Dice3DOverlay } from '@/components/dice/dice-3d-overlay';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { cx } from '@/lib/cx';

export const outcomeOf = (key: string | null) => PARTY_OUTCOMES.find((band) => band.key === key);

/** Relógio da fase, grande o bastante para a TV da sala. */
export function PhaseTimer({ seconds, big = false }: { seconds: number | null; big?: boolean }) {
  if (seconds === null) return null;
  return (
    <span
      role="timer"
      aria-live={seconds <= 10 ? 'assertive' : 'off'}
      className={cx(
        'tabular inline-flex items-center gap-2 rounded-md border px-3 py-1 font-semibold',
        seconds <= 10 ? 'border-ember-400/60 text-ember-300' : 'border-line-strong text-fg',
        big ? 'text-4xl' : 'text-lg',
      )}
    >
      <Timer className={big ? 'h-8 w-8' : 'h-5 w-5'} aria-hidden="true" />
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
    </span>
  );
}

export function StatusBadge({ state }: { state: PartyState }) {
  return (
    <Badge tone={state.room.status === 'fim' ? 'neutral' : 'brand'}>
      {state.room.mode === 'combate' && state.room.status !== 'fim'
        ? `Combate · ${partyStatusLabels[state.room.status]}`
        : partyStatusLabels[state.room.status]}
    </Badge>
  );
}

function HpBar({ hp, max, label }: { hp: number; max: number; label: string }) {
  const percent = max ? Math.round((hp / max) * 100) : 0;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={hp}
      className="h-2 w-full overflow-hidden rounded-full bg-sunken"
    >
      <div
        className={cx(
          'h-full rounded-full transition-[width] duration-500',
          percent <= 30 ? 'bg-ember-400' : 'bg-verdigris-400',
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

/** Heróis da mesa, com pontos, PV e quem já mandou ação ou voto. */
export function Scoreboard({
  state,
  onRemove,
}: {
  state: PartyState;
  onRemove?: (player: PartyPlayer) => void;
}) {
  const { status } = state.room;
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {state.players.map((player) => {
        const hero = findPartyHero(player.hero);
        const done =
          status === 'escrevendo' ? player.submitted : status === 'votando' ? player.voted : null;
        return (
          <li
            key={player.userId}
            className={cx(
              'flex flex-col gap-2 rounded-lg border bg-raised p-3',
              player.userId === state.me ? 'border-wine-400/60' : 'border-line',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate font-semibold text-fg">{player.name}</p>
                <p className="truncate text-sm text-fg-muted">
                  {hero ? `${hero.name} · ${hero.role}` : 'Escolhendo herói…'}
                </p>
              </div>
              <span className="tabular inline-flex items-center gap-1 text-lg text-fg-accent">
                <Trophy className="h-4 w-4" aria-hidden="true" />
                {player.points}
              </span>
            </div>
            {hero ? (
              <div className="flex items-center gap-2 text-sm text-fg-secondary">
                <Heart className="h-4 w-4 text-ember-300" aria-hidden="true" />
                <span className="tabular w-14">
                  {player.hp}/{player.maxHp}
                </span>
                <HpBar hp={player.hp} max={player.maxHp} label={`PV de ${player.name}`} />
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-2">
              {done !== null ? (
                <Badge tone={done ? 'success' : 'neutral'}>
                  {done
                    ? status === 'escrevendo'
                      ? 'Ação enviada'
                      : 'Votou'
                    : status === 'escrevendo'
                      ? 'Escrevendo…'
                      : 'Pensando…'}
                </Badge>
              ) : (
                <span />
              )}
              {onRemove ? (
                <button
                  type="button"
                  aria-label={`Remover ${player.name}`}
                  className="-my-2 min-h-11 px-2 text-xs text-fg-muted underline-offset-2 hover:text-ember-300 hover:underline"
                  onClick={() => onRemove(player)}
                >
                  Remover
                </button>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function EnemyCard({ state }: { state: PartyState }) {
  const { enemyName, enemyHp, enemyMaxHp, enemyDamage } = state.room;
  if (state.room.mode !== 'combate' || !enemyName) return null;
  return (
    <Card ornate>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Inimigo</p>
          <p className="text-2xl font-semibold text-fg">{enemyName}</p>
          <p className="text-sm text-fg-muted">
            Causa {enemyDamage} de dano em cada herói por turno.
          </p>
        </div>
        <span className="tabular text-3xl text-ember-300">
          {enemyHp}/{enemyMaxHp} PV
        </span>
      </div>
      <div className="mt-3">
        <HpBar hp={enemyHp ?? 0} max={enemyMaxHp ?? 1} label={`PV de ${enemyName}`} />
      </div>
      {enemyHp === 0 ? (
        <p className="mt-2 font-semibold text-verdigris-300">
          Derrotado! Cada herói ganhou 1 ponto.
        </p>
      ) : null}
    </Card>
  );
}

export function CardFace({ card, children }: { card: PartyCard; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="flex items-center gap-2">
        <Badge tone={card.kind === 'apoio' ? 'info' : 'success'}>
          {card.kind === 'apoio' ? 'Apoio' : 'Defesa'}
        </Badge>
        <span className="font-semibold text-fg">{card.name}</span>
      </span>
      <span className="text-sm text-fg-secondary">{card.effect}</span>
      {children}
    </div>
  );
}

/** Rolagem do servidor com os dados 3D do projeto; o número fica na tela depois. */
export function RollReveal({ state }: { state: PartyState }) {
  const round = state.round;
  // A rolagem anima uma vez por resultado; depois o número fica parado.
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const key = round?.roll ? `${round.id}:${round.roll}` : null;
  const rolling = key !== null && key !== doneKey;
  if (!round?.roll) return null;
  const outcome = outcomeOf(round.outcome);
  const card = findPartyCard(round.winnerId);
  return (
    <div className="flex flex-wrap items-center gap-5" aria-live="polite">
      {rolling ? (
        <Dice3DOverlay notation={`1d20@${round.roll}`} onDone={() => setDoneKey(key)} />
      ) : null}
      <span className="tabular flex h-24 w-24 items-center justify-center rounded-2xl border-2 border-parchment-400/60 bg-sunken text-5xl font-bold text-fg-accent">
        {rolling ? '…' : round.roll}
      </span>
      {rolling ? null : round.kind === 'cena' ? (
        <div>
          <p className="text-2xl font-semibold text-fg">{outcome?.label}</p>
          <p className="text-fg-secondary">{outcome?.hint}</p>
        </div>
      ) : (
        <div className="text-lg text-fg">
          <p>
            Ataque {round.attackTotal}
            {card ? ` (${card.name})` : ''}:{' '}
            {round.enemyDamage ? `${round.enemyDamage} de dano no inimigo` : 'errou'}
            {round.roll === 20 ? ' — crítico!' : ''}
          </p>
          <p className="text-fg-secondary">
            Cada herói levou {round.heroDamage} de dano
            {round.heal ? ` e recuperou ${round.heal} PV` : ''}.
          </p>
        </div>
      )}
    </div>
  );
}

export function HistoryList({ items }: { items: PartyHistoryItem[] }) {
  if (!items.length) return <p className="text-sm text-fg-muted">Nenhuma rodada terminou ainda.</p>;
  return (
    <ol className="flex flex-col gap-3">
      {items.map((item) => {
        const card = findPartyCard(item.card);
        return (
          <li key={item.number} className="rounded-md border border-line p-3 text-sm">
            <p className="eyebrow">
              Rodada {item.number} · {item.kind === 'combate' ? 'combate' : 'cena'}
            </p>
            <p className="mt-1 text-fg-secondary">{item.scene}</p>
            {item.kind === 'cena' ? (
              <p className="mt-1 text-fg">
                {item.winnerText ? (
                  <>
                    <strong>{item.winnerName}:</strong> “{item.winnerText}”
                  </>
                ) : (
                  'Sem ação vencedora.'
                )}
                {item.roll ? ` · d20 ${item.roll} (${outcomeOf(item.outcome)?.label})` : ''}
              </p>
            ) : (
              <p className="mt-1 text-fg">
                {card ? card.name : 'Sem carta'}
                {item.roll
                  ? ` · d20 ${item.roll}: ${item.enemyDamage ?? 0} no inimigo, ${item.heroDamage ?? 0} em cada herói`
                  : ''}
              </p>
            )}
            {item.resultText ? (
              <p className="mt-1 italic text-fg-secondary">{item.resultText}</p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Tela final: ranking, heróis e o resumo das rodadas. */
export function FinalScreen({ state }: { state: PartyState }) {
  const ranking = [...state.players].sort((a, b) => b.points - a.points);
  return (
    <div className="flex flex-col gap-6">
      <Card ornate>
        <CardHeader title="Fim de jogo" description={state.room.title || 'Modo Festa'} />
        <ol className="flex flex-col gap-2">
          {ranking.map((player, index) => (
            <li
              key={player.userId}
              className="flex items-center justify-between gap-3 rounded-md border border-line px-4 py-3"
            >
              <span className="flex items-center gap-3">
                <span className="tabular w-8 text-2xl text-fg-accent">{index + 1}º</span>
                <span>
                  <span className="block font-semibold text-fg">{player.name}</span>
                  <span className="text-sm text-fg-muted">{findPartyHero(player.hero)?.name}</span>
                </span>
              </span>
              <span className="tabular text-xl text-fg">{player.points} pts</span>
            </li>
          ))}
        </ol>
      </Card>
      <Card>
        <CardHeader title="Como foi a partida" />
        <HistoryList items={state.history} />
      </Card>
    </div>
  );
}
