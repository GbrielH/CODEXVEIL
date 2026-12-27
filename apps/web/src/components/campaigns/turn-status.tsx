'use client';

import {
  encounterStatusLabels,
  getCampaignTurn,
  listCampaignCharacters,
  type CampaignTurn,
  type PartyCharacter,
} from '@codexveil/database';
import { turnModeLabels } from '@codexveil/domain';
import { dnd5eActions, dnd5eTurnGuides } from '@codexveil/rpg-systems/dnd5e';
import { Hourglass } from 'lucide-react';
import type { Route } from 'next';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { ColoredName } from '@/components/dice/campaign-colors';
import { Ordem2Phases } from '@/components/gm/ordem2-phases';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { LiveBadge } from '@/components/ui/save-status';
import { cx } from '@/lib/cx';
import { campaignPath, sessionPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import { loadTurnLive, turnClock, turnOwnerLabel, turnStart } from './turn-live';

interface TurnStatusProps {
  campaignId: string;
  /** Resumo carregado no servidor; `undefined` = carrega no navegador. */
  initialTurn?: CampaignTurn | null;
  /** Personagem de quem está vendo (para avisar "é a sua vez"). */
  ownCharacterId?: string | null;
  systemId: string;
  /** A sessão do combate está em andamento (carregado no servidor); sem isto, confere aqui. */
  initialLive?: boolean;
  /** O mestre vê que o combate ficou aberto fora da sessão; o jogador não vê nada. */
  viewerIsGm?: boolean;
}

/**
 * Turno atual da campanha para os jogadores (e o mestre): modo, rodada, de quem é a vez e a
 * ordem, ao vivo. Some quando não há turnos ou quando a sessão do combate não está em andamento.
 */
export function TurnStatus({
  campaignId,
  initialTurn,
  ownCharacterId = null,
  systemId,
  initialLive,
  viewerIsGm = false,
  compact = false,
}: TurnStatusProps & { compact?: boolean }) {
  const [turn, setTurn] = useState<CampaignTurn | null>(initialTurn ?? null);
  const [sessionLive, setSessionLive] = useState(initialLive ?? false);
  // Ordem 2: o Dado de Pavor de cada agente que o jogador pode ver (as fichas que o RLS libera).
  const [party, setParty] = useState<PartyCharacter[]>([]);
  const reloadParty = useCallback(async () => {
    if (systemId !== 'ordem2') return;
    try {
      setParty(await listCampaignCharacters(getSupabaseBrowserClient(), campaignId));
    } catch {
      // Sem conexão: mantém o que já estava.
    }
  }, [campaignId, systemId]);
  useEffect(() => {
    if (systemId !== 'ordem2') return;
    let active = true;
    listCampaignCharacters(getSupabaseBrowserClient(), campaignId)
      .then((loaded) => {
        if (active) setParty(loaded);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [campaignId, systemId]);
  useRealtimeRefresh(
    `turno-pavor:${campaignId}`,
    [{ table: 'characters', filter: `campaign_id=eq.${campaignId}` }],
    () => void reloadParty(),
    systemId === 'ordem2',
  );

  const reload = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    try {
      const loaded = await getCampaignTurn(client, campaignId);
      setSessionLive(loaded ? await loadTurnLive(client, loaded) : false);
      setTurn(loaded);
    } catch (error) {
      console.error('[codexveil] falha ao carregar o turno', error);
    }
  }, [campaignId]);

  const loadedOnServer = initialTurn !== undefined && initialLive !== undefined;
  useEffect(() => {
    if (loadedOnServer) return;
    const first = window.setTimeout(() => void reload(), 0);
    return () => window.clearTimeout(first);
  }, [loadedOnServer, reload]);

  const live = useRealtimeRefresh(
    `turno:${campaignId}`,
    [
      { table: 'campaign_turns', filter: `campaign_id=eq.${campaignId}` },
      { table: 'sessions', filter: `campaign_id=eq.${campaignId}` },
    ],
    () => void reload(),
  );

  if (!turn) return null;
  if (!sessionLive) {
    if (!viewerIsGm || compact) return null;
    return (
      <Card>
        <CardHeader
          icon={<Hourglass className="h-5 w-5" aria-hidden="true" />}
          title={
            turn.status === 'active'
              ? `${turnModeLabels[turn.mode]} aberto na rodada ${turn.round}`
              : `${turnModeLabels[turn.mode]} em preparação`
          }
          description="A sessão dele não está em andamento, então os jogadores não veem estes turnos. Inicie a sessão para continuar ou encerre os turnos no painel Combate da aba Jogo."
        />
        <div className="flex flex-wrap gap-2">
          <ButtonLink
            href={sessionPath(campaignId, turn.sessionId) as Route}
            size="sm"
            variant="secondary"
          >
            Abrir a sessão
          </ButtonLink>
          <ButtonLink href={campaignPath(campaignId, '/jogo') as Route} size="sm" variant="ghost">
            Ir para o Jogo
          </ButtonLink>
        </div>
      </Card>
    );
  }
  const mine = ownCharacterId !== null && turn.activeCharacterId === ownCharacterId;
  const guide = systemId === 'dnd5e' ? dnd5eTurnGuides[turn.mode] : null;
  const active = turn.status === 'active';

  // Faixa de iniciativa da aba Jogo (organização C): uma linha com a rodada e a ordem, a vez
  // destacada. Sem PV nem números de ninguém: só nome e estado (já agiu, fora de combate).
  if (compact)
    return (
      <div
        className={cx(
          'flex max-w-full items-center gap-3 overflow-x-auto rounded-lg border border-line bg-card/95 px-3 py-2 shadow-lg backdrop-blur',
          mine && 'border-parchment-300/70',
        )}
        aria-live="polite"
      >
        <span className="shrink-0 text-xs font-semibold tracking-[0.18em] text-fg-accent uppercase">
          {active ? `Rodada ${turn.round}` : 'Preparando turnos'}
        </span>
        {turn.order.length ? (
          <ol className="flex gap-1.5" aria-label="Ordem dos turnos">
            {turn.order.map((entry, index) => {
              const own = entry.characterId !== null && entry.characterId === ownCharacterId;
              const passed = turn.order.findIndex((item) => item.current) > index;
              return (
                <li
                  key={entry.id}
                  aria-current={entry.current ? 'step' : undefined}
                  className={cx(
                    'flex shrink-0 flex-col rounded-md border px-2 py-1 text-xs leading-tight',
                    entry.current
                      ? 'border-parchment-300/80 bg-wine-900/70 text-fg-accent'
                      : 'border-line text-fg-secondary',
                    entry.defeated && 'opacity-50',
                  )}
                >
                  <span className="font-medium">
                    {own ? 'Você · ' : ''}
                    <ColoredName characterId={entry.characterId}>{entry.name}</ColoredName>
                  </span>
                  <span className="text-[0.65rem] text-fg-muted">
                    {entry.defeated
                      ? 'fora de combate'
                      : entry.current
                        ? own
                          ? 'sua vez — mova e aja'
                          : 'vez agora'
                        : passed
                          ? 'já agiu'
                          : 'aguardando'}
                  </span>
                </li>
              );
            })}
            {active && !turn.activeName ? (
              <li
                aria-current="step"
                className="flex shrink-0 items-center rounded-md border border-parchment-300/80 bg-wine-900/70 px-2 py-1 text-xs text-fg-accent"
              >
                {turnOwnerLabel(null)}
              </li>
            ) : null}
          </ol>
        ) : (
          <span className="text-xs text-fg-muted">
            {active ? turnOwnerLabel(turn.activeName) : 'O mestre está montando a ordem.'}
          </span>
        )}
      </div>
    );

  return (
    <Card ornate className={cx(mine && 'border-parchment-300/70')}>
      <CardHeader
        icon={<Hourglass className="h-5 w-5" aria-hidden="true" />}
        title={turnModeLabels[turn.mode]}
        description={
          active ? `Rodada ${turn.round}` : 'O mestre está preparando a ordem dos turnos.'
        }
        action={
          <span className="flex items-center gap-2">
            <LiveBadge status={live} />
            <Badge tone={active ? 'brand' : 'parchment'}>
              {encounterStatusLabels[turn.status]}
            </Badge>
          </span>
        }
      />
      {active ? (
        <p
          className={cx('text-lg', mine ? 'font-display text-fg-accent' : 'text-fg')}
          aria-live="polite"
        >
          {mine ? 'É a sua vez!' : turnOwnerLabel(turn.activeName)}
        </p>
      ) : null}
      {active ? (
        <TurnHourglass
          key={`${turn.round}:${turn.activeCharacterId ?? turn.activeName ?? ''}`}
          updatedAt={turn.updatedAt}
        />
      ) : null}
      {active && systemId === 'ordem2' ? (
        <div className="mt-3">
          <Ordem2Phases round={turn.round} phase={turn.phase} party={party} canManage={false} />
        </div>
      ) : null}
      {turn.order.length > 0 ? (
        <ol className="mt-3 flex flex-wrap gap-1.5" aria-label="Ordem dos turnos">
          {turn.order.map((entry, index) => (
            <li
              key={entry.id}
              aria-current={entry.current ? 'step' : undefined}
              className={cx(
                'rounded-full border px-2.5 py-1 text-xs',
                entry.current
                  ? 'border-parchment-300/70 bg-wine-900/60 text-fg-accent'
                  : 'border-line text-fg-secondary',
                entry.defeated && 'line-through opacity-60',
                entry.characterId !== null &&
                  entry.characterId === ownCharacterId &&
                  !entry.current &&
                  'border-wine-400/60',
              )}
            >
              {index + 1}. <ColoredName characterId={entry.characterId}>{entry.name}</ColoredName>
            </li>
          ))}
        </ol>
      ) : null}
      {mine && guide ? (
        <div className="mt-4 rounded-md border border-line bg-sunken/60 p-3 text-sm">
          <p className="font-medium text-fg">No seu turno</p>
          <ul className="mt-1 list-disc pl-5 text-fg-secondary">
            {guide.economy.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="mt-2 text-fg-secondary">
            <span className="font-medium text-fg">Ações comuns:</span>{' '}
            {guide.actions.map((key) => dnd5eActions[key].label).join(', ')}.
          </p>
        </div>
      ) : null}
    </Card>
  );
}

/** Segundos de uma volta da ampulheta (só visual; o turno não tem limite de tempo). */
const HOURGLASS_SECONDS = 60;

/**
 * Ampulheta do turno: esvazia em um minuto e mostra o tempo corrido desde a última mudança que o
 * banco registrou quando a vez começou aqui (ou quando a página abriu). Só um lembrete visual;
 * nada acontece quando o tempo passa.
 */
function TurnHourglass({ updatedAt }: { updatedAt: string }) {
  const [started] = useState(() => turnStart(updatedAt, Date.now()));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <p className="mt-1 flex items-center gap-2 text-xs text-fg-muted">
      <Hourglass className="turn-hourglass-icon h-4 w-4 text-fg-accent" aria-hidden="true" />
      <span
        className="turn-hourglass"
        style={{ '--hourglass-seconds': `${HOURGLASS_SECONDS}s` } as CSSProperties}
        aria-hidden="true"
      >
        <span />
      </span>
      <span>
        {/* O servidor e o navegador podem cair em segundos diferentes na primeira pintura. */}
        <span suppressHydrationWarning>{turnClock(now - started)}</span> neste turno (sem limite de
        tempo)
      </span>
    </p>
  );
}
