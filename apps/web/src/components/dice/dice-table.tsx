'use client';

import type { DiceRoll } from '@codexveil/database';
import type DiceBox from '@3d-dice/dice-box-threejs';
import { describeDiceRoll, naturalCheck } from '@codexveil/domain';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { syncServerClock, toLocalTime } from '@/lib/server-clock';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import { CritBanner } from './crit-banner';
import { DICE_COLORS, useCampaignColors } from './campaign-colors';
import { TABLE_SETTLED_EVENT, throwDice } from './dice-scene';
import { canPlayEphemeral } from '@/components/effects/ephemeral';
import { applyDiceLook, loadCharacterLook } from './dice-look';
import { revealRoll, rollingRoll } from './roll-reveal';
import { diceNotation, textColorFor, type TrayRoll } from './dice-tray';

const DEFAULT_COLOR = DICE_COLORS[0]!.hex;
/** Quanto tempo uma rolagem fica visível na mesa para todos (inclusive quem chega depois). */
const VISIBLE_MS = 10_000;

/**
 * Mesa de dados grande da aba Dados: todos os participantes veem, ao vivo, os dados de cada
 * rolagem aberta caindo (as ocultas, "só para o mestre", não aparecem aqui).
 */
export function DiceTable({
  campaignId,
  compact = false,
}: {
  campaignId: string;
  /** Coluna do Jogo: a mesa baixa deixa o mural (em cima) e o combate (embaixo) à vista. */
  compact?: boolean;
}) {
  const containerId = `mesa-dados-${useId().replace(/:/g, '')}`;
  const colors = useCampaignColors();
  const boxRef = useRef<DiceBox | null>(null);
  const queue = useRef<(TrayRoll & { expiresAt: number })[]>([]);
  const running = useRef(false);
  const seen = useRef(new Set<string>());
  /** Sem cena 3D neste aparelho: o resultado sai direto. */
  const flat = useRef(false);
  const playing = useRef<string | null>(null);
  const [current, setCurrent] = useState<TrayRoll | null>(null);
  const [last, setLast] = useState<TrayRoll | null>(null);
  /** Rolagem cuja explosão de crítico está na tela. */
  const [burst, setBurst] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  // Marca a página: a caixinha de dados espera esta mesa antes de mostrar o resultado.
  useEffect(() => {
    document.documentElement.dataset.diceTable = 'on';
    const keys = seen.current;
    return () => {
      delete document.documentElement.dataset.diceTable;
      for (const key of keys) revealRoll(key);
    };
  }, []);

  useEffect(() => {
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.motion === 'reduce'
    ) {
      flat.current = true;
      const off = window.setTimeout(() => setUnavailable(true), 0);
      return () => window.clearTimeout(off);
    }
    let cancelled = false;
    void import('@3d-dice/dice-box-threejs')
      .then(async ({ default: Box }) => {
        if (cancelled) return;
        const box = new Box(`#${containerId}`, {
          sounds: false,
          shadows: true,
          theme_material: 'plastic',
          gravity_multiplier: 400,
          baseScale: 90,
          strength: 1.4,
          light_intensity: 0.9,
        });
        await box.initialize();
        if (!cancelled) boxRef.current = box;
      })
      .catch((error: unknown) => {
        console.error('[codexveil] mesa de dados 3D indisponível', error);
        flat.current = true;
        setUnavailable(true);
      });
    return () => {
      cancelled = true;
    };
  }, [containerId]);

  const play = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    while (queue.current.length) {
      const next = queue.current.shift()!;
      playing.current = next.key;
      // Ao abrir a aba, a cena 3D ainda está carregando: espera até 3 s por ela.
      for (let waited = 0; !boxRef.current && !flat.current && waited < 3000; waited += 200)
        await new Promise((resolve) => window.setTimeout(resolve, 200));
      const box = boxRef.current;
      const text = diceNotation(next.roll);
      // Fila atrasada (muita gente rolando junto): a que já passou do tempo na mesa vai direto
      // para o resultado, sem animação, para as seguintes não ficarem cada vez mais para trás.
      // Aba em segundo plano conta como atrasada: sem animação nem crítico, direto ao resultado.
      const late = Date.now() > next.expiresAt || !canPlayEphemeral();
      setCurrent(late ? null : next);
      let aura = false;
      if (box && text && !late) {
        // Dado vinculado ao personagem primeiro; senão o padrão de quem rolou.
        const look =
          (next.characterId ? await loadCharacterLook(next.characterId) : null) ??
          colors?.lookOfCharacter(next.characterId) ??
          colors?.lookOfUser(next.userId) ??
          null;
        const color = look?.color ?? colors?.colorOfUser(next.userId) ?? DEFAULT_COLOR;
        aura = Boolean(look?.aura);
        try {
          await applyDiceLook(box, 'mesa', color, textColorFor(color), look);
          // Fica na mesa até completar os 10 s desde a rolagem (mínimo de 4 s para dar para ver).
          // Aura (contas de criador): partículas saindo do dado e, no crítico, a tela toda.
          const natural = naturalCheck(next.roll, colors?.systemId, next.critRange);
          await throwDice(box, text, Math.max(4000, next.expiresAt - Date.now()), {
            aura: look?.aura ?? null,
            critical: natural?.kind === 'critical',
            fumble: natural?.kind === 'fumble',
            owner: next.userId,
          });
        } catch (error) {
          console.error('[codexveil] falha ao rolar na mesa', error);
        }
      }
      setCurrent(null);
      setLast(next);
      // Com a caixinha na página, a explosão do crítico sai dela; com aura, sai do tema da aura.
      setBurst(
        !late && !aura && document.documentElement.dataset.diceTray !== 'on' ? next.key : null,
      );
      // Libera o cartão de resultado e o mural (página sem a caixinha, como a do jogo).
      // Com a caixinha também na página, quem solta é ela, depois das duas pararem.
      if (document.documentElement.dataset.diceTray !== 'on') revealRoll(next.key);
      document.dispatchEvent(new CustomEvent(TABLE_SETTLED_EVENT, { detail: next.key }));
    }
    playing.current = null;
    running.current = false;
  }, [colors]);

  useRealtimeRefresh(
    `mesa-dados:${campaignId}`,
    [{ table: 'dice_rolls', filter: `campaign_id=eq.${campaignId}` }],
    () => {
      void getSupabaseBrowserClient()
        .from('dice_rolls')
        .select(
          'id, user_id, character_id, roller_name, label, dice, total, expression, mode, modifier, visibility, created_at',
        )
        .eq('campaign_id', campaignId)
        .order('created_at', { ascending: false })
        .limit(10)
        .then(async ({ data }) => {
          await syncServerClock();
          // Rolagens abertas dos últimos 10 s: quem abre a aba logo depois ainda vê os dados.
          const now = Date.now();
          const fresh = (data ?? [])
            .filter((row) => row.visibility !== 'gm' && !seen.current.has(row.id))
            .filter((row) => now - toLocalTime(row.created_at) < VISIBLE_MS)
            .reverse();
          for (const row of data ?? []) seen.current.add(row.id);
          const tray = document.documentElement.dataset.diceTray === 'on';
          // O mural só mostra o número quando os dados pararem. O que não vai rolar aqui (secreta,
          // antiga) não fica preso.
          if (!tray) {
            const mine = new Set(fresh.map((row) => row.id));
            for (const row of data ?? [])
              if (mine.has(row.id)) rollingRoll(row.id);
              else if (
                !queue.current.some((entry) => entry.key === row.id) &&
                row.id !== playing.current
              )
                revealRoll(row.id);
          }
          if (fresh.length === 0) return;
          const waiting = [
            ...queue.current,
            ...fresh.map((row) => ({
              key: row.id,
              userId: row.user_id,
              characterId: row.character_id,
              rollerName: row.roller_name,
              secret: false,
              expiresAt: toLocalTime(row.created_at) + VISIBLE_MS,
              roll: {
                dice: row.dice as unknown as DiceRoll['dice'],
                total: row.total,
                label: row.label,
                expression: row.expression,
                mode: row.mode as DiceRoll['mode'],
                modifier: row.modifier,
              },
            })),
          ];
          for (const dropped of waiting.slice(0, -8)) if (!tray) revealRoll(dropped.key);
          queue.current = waiting.slice(-8);
          void play();
        });
    },
  );

  const shown = current ?? last;
  const natural = last ? naturalCheck(last.roll, colors?.systemId, last.critRange) : null;
  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-parchment-400/25 bg-[radial-gradient(ellipse_at_center,rgb(60_30_90/0.55),rgb(11_11_15/0.95))] shadow-inner ${compact ? 'h-48' : 'h-[28rem]'}`}
    >
      {natural && !current && burst === last?.key ? (
        <CritBanner key={burst} kind={natural.kind} />
      ) : null}
      <div
        id={containerId}
        aria-hidden="true"
        className="absolute inset-0 [&>canvas]:h-full [&>canvas]:w-full"
      />
      <div
        aria-live="polite"
        className={`pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-1 bg-gradient-to-t from-black/70 to-transparent px-4 text-center ${compact ? 'pt-6 pb-2' : 'pt-10 pb-4'}`}
      >
        {shown ? (
          <>
            <p className="text-sm text-fg-secondary">
              {shown.rollerName}
              {shown.roll.label ? ` · ${shown.roll.label}` : ''}
            </p>
            {current ? (
              <p className="font-display text-xl text-fg-muted">Rolando…</p>
            ) : (
              <>
                <p
                  className={`font-display ${natural?.kind === 'critical' ? 'text-verdigris-300' : natural ? 'text-ember-300' : 'text-fg-accent'} ${compact ? 'text-2xl' : 'text-4xl'}`}
                >
                  {shown.roll.total}
                </p>
                <p className="text-xs text-fg-muted">
                  {describeDiceRoll(shown.roll)}
                  {natural
                    ? ` · ${natural.face} natural: ${natural.kind === 'critical' ? 'crítico!' : 'falha crítica'}`
                    : ''}
                </p>
              </>
            )}
          </>
        ) : (
          <p className="text-sm text-fg-muted">
            {unavailable
              ? 'Animação dos dados desligada neste aparelho; os resultados aparecem aqui.'
              : 'As rolagens abertas da mesa caem aqui, ao vivo, para todos.'}
          </p>
        )}
      </div>
    </div>
  );
}
