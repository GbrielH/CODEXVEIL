'use client';

import {
  getCampaignTurn,
  listCampaignHandouts,
  listCharacterResources,
  signedFileUrls,
  signedMediaUrls,
  type CampaignHandout,
} from '@codexveil/database';
import { BookOpen, FileText, HeartCrack, MapPinned, ScrollText, Swords } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SpeechBalloon } from '@/components/ui/speech-balloon';
import { campaignPath } from '@/lib/routes';
import { isHpCritical, chapterLabel, startedChapter, type Chapter } from '@/lib/table-moments';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import { loadTurnLive } from './turn-live';

/** Lembrete de regra quando o personagem cai, por sistema. */
const DOWN_HINT: Record<string, string> = {
  dnd5e: 'No seu turno, faça um teste de resistência contra a morte.',
  tormenta20: 'Você está sangrando: no início do seu turno, faça um teste de Constituição.',
  ordem2: 'Faça o teste de lesão (Físico + Vigor) na ficha.',
  assimilacao: 'A Saúde chegou ao fim. Fale com o mestre sobre o destino do personagem.',
  'cyberpunk-red': 'Mortalmente ferido: faça o Teste de Morte na ficha no início de cada turno.',
};

type Moment =
  | { kind: 'turn'; name: string }
  | { kind: 'down'; name: string }
  | { kind: 'handout'; handout: CampaignHandout; imageUrl: string | null; fileUrl: string | null }
  | { kind: 'chapter'; chapter: Chapter }
  | { kind: 'scene'; name: string };

/**
 * Momentos da mesa para o jogador, em qualquer aba da campanha: "Sua vez!" quando o turno chega ao
 * personagem dele, a entrada de uma revelação nova do mestre e o aviso quando o personagem cai a
 * 0 PV. Cada um aparece uma vez, na mudança (não ao abrir a página). Também: a borda vermelha
 * enquanto o personagem está com PV crítico, o capítulo (com o resumo da sessão anterior) quando
 * o mestre começa uma sessão e o nome do lugar quando o mestre troca o mapa ativo.
 */
export function TableMoments({
  campaignId,
  userId,
  systemId,
}: {
  campaignId: string;
  userId: string;
  systemId: string;
}) {
  const [moment, setMoment] = useState<Moment | null>(null);
  const characters = useRef<{ id: string; name: string }[] | null>(null);
  const lastTurn = useRef<string | null | undefined>(undefined);
  const downBefore = useRef<Map<string, boolean>>(new Map());
  const seenHandouts = useRef<Set<string> | null>(null);
  const sessionStatus = useRef<Map<string, string> | null>(null);
  const activeMap = useRef<string | null | undefined>(undefined);
  const [critical, setCritical] = useState<Set<string>>(new Set());

  const loadCharacters = useCallback(async () => {
    if (characters.current) return characters.current;
    const { data } = await getSupabaseBrowserClient()
      .from('characters')
      .select('id, name')
      .eq('campaign_id', campaignId)
      .eq('owner_id', userId);
    characters.current = data ?? [];
    return characters.current;
  }, [campaignId, userId]);

  const checkTurn = useCallback(async () => {
    const own = await loadCharacters();
    const client = getSupabaseBrowserClient();
    const turn = await getCampaignTurn(client, campaignId).catch(() => null);
    // Combate montado fora da sessão (ou esquecido aberto) não chama o jogador.
    const live = turn?.status === 'active' && (await loadTurnLive(client, turn).catch(() => false));
    const active = turn && live ? (turn.activeCharacterId ?? null) : null;
    const previous = lastTurn.current;
    lastTurn.current = active;
    if (previous === undefined || active === previous || !active) return;
    const mine = own.find((entry) => entry.id === active);
    if (mine) setMoment({ kind: 'turn', name: mine.name });
  }, [campaignId, loadCharacters]);

  const checkHealth = useCallback(async () => {
    const own = await loadCharacters();
    const low = new Set<string>();
    for (const character of own) {
      const resources = await listCharacterResources(
        getSupabaseBrowserClient(),
        character.id,
      ).catch(() => []);
      const health = resources.find((resource) => resource.display === 'health');
      const down = Boolean(health && (health.max ?? 0) > 0 && health.current <= 0);
      if (health && isHpCritical(health.current, health.max)) low.add(character.id);
      const before = downBefore.current.get(character.id);
      downBefore.current.set(character.id, down);
      if (before === false && down) setMoment({ kind: 'down', name: character.name });
    }
    setCritical(low);
  }, [loadCharacters]);

  const checkSessions = useCallback(async () => {
    const { data } = await getSupabaseBrowserClient()
      .from('sessions')
      .select('id, number, title, status, recap')
      .eq('campaign_id', campaignId);
    const sessions = data ?? [];
    const chapter = startedChapter(sessionStatus.current, sessions);
    sessionStatus.current = new Map(sessions.map((session) => [session.id, session.status]));
    if (chapter) setMoment({ kind: 'chapter', chapter });
  }, [campaignId]);

  const checkScene = useCallback(async () => {
    const { data } = await getSupabaseBrowserClient()
      .from('session_maps')
      .select('id, name')
      .eq('campaign_id', campaignId)
      .eq('is_active', true)
      .maybeSingle();
    const previous = activeMap.current;
    activeMap.current = data?.id ?? null;
    if (previous === undefined || !data || data.id === previous) return;
    setMoment((current) =>
      current && current.kind !== 'turn' ? current : { kind: 'scene', name: data.name },
    );
  }, [campaignId]);

  const checkHandouts = useCallback(async () => {
    const client = getSupabaseBrowserClient();
    const handouts = (await listCampaignHandouts(client, campaignId).catch(() => [])).filter(
      (handout) => handout.isRevealed,
    );
    if (!seenHandouts.current) {
      seenHandouts.current = new Set(handouts.map((handout) => handout.id));
      return;
    }
    const fresh = handouts.find((handout) => !seenHandouts.current!.has(handout.id));
    for (const handout of handouts) seenHandouts.current.add(handout.id);
    if (!fresh) return;
    const urls = fresh.imagePath ? await signedMediaUrls(client, [fresh.imagePath]) : {};
    const files = fresh.filePath ? await signedFileUrls(client, [fresh.filePath]) : {};
    setMoment({
      kind: 'handout',
      handout: fresh,
      imageUrl: fresh.imagePath ? (urls[fresh.imagePath] ?? null) : null,
      fileUrl: fresh.filePath ? (files[fresh.filePath] ?? null) : null,
    });
  }, [campaignId]);

  useEffect(() => {
    void checkTurn();
    void checkHealth();
    void checkHandouts();
    void checkSessions();
    void checkScene();
  }, [checkTurn, checkHealth, checkHandouts, checkSessions, checkScene]);

  useRealtimeRefresh(
    `momentos-turno:${campaignId}`,
    [{ table: 'campaign_turns', filter: `campaign_id=eq.${campaignId}` }],
    () => void checkTurn(),
  );
  useRealtimeRefresh(
    `momentos-vida:${campaignId}`,
    [{ table: 'character_resources' }],
    () => void checkHealth(),
  );
  useRealtimeRefresh(
    `momentos-revelacoes:${campaignId}`,
    [{ table: 'campaign_handouts', filter: `campaign_id=eq.${campaignId}` }],
    () => void checkHandouts(),
  );
  useRealtimeRefresh(
    `momentos-sessoes:${campaignId}`,
    [{ table: 'sessions', filter: `campaign_id=eq.${campaignId}` }],
    () => {
      void checkSessions();
      void checkTurn();
    },
  );
  useRealtimeRefresh(
    `momentos-cena:${campaignId}`,
    [{ table: 'session_maps', filter: `campaign_id=eq.${campaignId}` }],
    () => void checkScene(),
  );

  // "Sua vez" e a troca de cena somem sozinhos; os outros esperam a pessoa fechar.
  useEffect(() => {
    if (moment?.kind !== 'turn' && moment?.kind !== 'scene') return;
    const timer = window.setTimeout(() => setMoment(null), moment.kind === 'turn' ? 2600 : 3200);
    return () => window.clearTimeout(timer);
  }, [moment]);

  const vignette =
    critical.size > 0 && moment?.kind !== 'down' ? (
      <div className="hp-critical-vignette" aria-hidden="true" />
    ) : null;

  return (
    <>
      {vignette}
      {moment ? (
        <MomentView moment={moment} close={() => setMoment(null)} {...{ campaignId, systemId }} />
      ) : null}
    </>
  );
}

function MomentView({
  moment,
  close,
  campaignId,
  systemId,
}: {
  moment: Moment;
  close: () => void;
  campaignId: string;
  systemId: string;
}) {
  if (moment.kind === 'scene')
    return (
      <div className="moment-scene" role="status" aria-live="polite">
        <MapPinned className="h-6 w-6" aria-hidden="true" />
        <span className="font-display">{moment.name}</span>
      </div>
    );

  if (moment.kind === 'chapter')
    return (
      <div className="moment-chapter" role="dialog" aria-label={chapterLabel(moment.chapter)}>
        <div className="moment-chapter-card">
          <p className="flex items-center gap-2 text-xs tracking-[0.3em] text-fg-muted uppercase">
            <BookOpen className="h-4 w-4" aria-hidden="true" /> {chapterLabel(moment.chapter)}
          </p>
          <h2 className="font-display text-4xl text-fg-accent">{moment.chapter.title}</h2>
          {moment.chapter.previousRecap ? (
            <div className="text-left">
              <p className="text-xs tracking-wider text-fg-muted uppercase">Anteriormente…</p>
              <p className="mt-1 line-clamp-6 text-sm whitespace-pre-wrap text-fg-secondary">
                {moment.chapter.previousRecap}
              </p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={close}
            className="mt-2 rounded-md bg-fg-brand px-4 py-2 text-sm font-medium text-bg"
          >
            Começar
          </button>
        </div>
      </div>
    );

  if (moment.kind === 'turn')
    return (
      <div className="moment-turn" role="status" aria-live="assertive">
        <Swords className="h-8 w-8" aria-hidden="true" />
        <span className="font-display">Sua vez!</span>
        <span className="text-sm text-fg-secondary">{moment.name}</span>
      </div>
    );

  if (moment.kind === 'down')
    return (
      <div className="moment-down" role="alertdialog" aria-label={`${moment.name} caiu`}>
        <div className="moment-down-card">
          <HeartCrack className="moment-heartbeat h-12 w-12 text-ember-300" aria-hidden="true" />
          <p className="font-display text-3xl text-fg">{moment.name} caiu</p>
          {DOWN_HINT[systemId] ? (
            <p className="text-sm text-fg-secondary">{DOWN_HINT[systemId]}</p>
          ) : null}
          <button
            type="button"
            onClick={close}
            className="mt-2 rounded-md border border-line px-4 py-2 text-sm text-fg hover:bg-hover"
          >
            Entendi
          </button>
        </div>
      </div>
    );

  return (
    <div className="moment-handout" role="dialog" aria-label={`Revelação: ${moment.handout.title}`}>
      <div className="moment-scroll">
        <p className="flex items-center gap-2 text-xs tracking-wider text-fg-muted uppercase">
          <ScrollText className="h-4 w-4" aria-hidden="true" /> O mestre revelou
        </p>
        {moment.handout.speechColor ? null : (
          <h2 className="font-display text-2xl text-fg">{moment.handout.title}</h2>
        )}
        {moment.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL assinada e temporária.
          <img
            src={moment.imageUrl}
            alt=""
            className="max-h-[45vh] w-full rounded-md border border-line object-contain"
          />
        ) : null}
        {moment.handout.filePath ? (
          <p className="flex items-center gap-2 text-sm text-fg-secondary">
            <FileText className="h-6 w-6 shrink-0 text-fg-brand" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate">{moment.handout.fileName}</span>
            {moment.fileUrl ? (
              <a
                href={moment.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-fg-brand underline underline-offset-2"
              >
                Abrir PDF
              </a>
            ) : null}
          </p>
        ) : null}
        {moment.handout.speechColor ? (
          <SpeechBalloon speaker={moment.handout.title} color={moment.handout.speechColor}>
            <p className="font-serif text-lg leading-relaxed whitespace-pre-wrap">
              {moment.handout.body}
            </p>
          </SpeechBalloon>
        ) : moment.handout.body ? (
          <p className="line-clamp-6 text-sm whitespace-pre-wrap text-fg-secondary">
            {moment.handout.body}
          </p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Link
            href={`${campaignPath(campaignId, '/sessao')}#revelacoes` as Route}
            onClick={close}
            className="rounded-md bg-fg-brand px-3 py-1.5 text-sm font-medium text-bg"
          >
            Abrir revelações
          </Link>
          <button
            type="button"
            onClick={close}
            className="rounded-md px-3 py-1.5 text-sm text-fg-muted hover:bg-hover"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
}
