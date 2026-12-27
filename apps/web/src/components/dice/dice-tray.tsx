'use client';

import { describeRoll, rollHeadline } from '@/lib/roll-display';

import type { DiceRoll } from '@codexveil/database';
import type DiceBox from '@3d-dice/dice-box-threejs';
import { naturalCheck } from '@codexveil/domain';
import type { DiceAura } from '@codexveil/validation';
import { ChevronDown, Dices, Lock } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { cx } from '@/lib/cx';
import { syncServerClock, toLocalTime } from '@/lib/server-clock';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import { CritBanner } from './crit-banner';
import { DICE_COLORS, DieIcon, useCampaignColors } from './campaign-colors';
import { TABLE_SETTLED_EVENT, throwDice } from './dice-scene';
import { canPlayEphemeral } from '@/components/effects/ephemeral';
import { isTaken, revealRoll, rollingRoll } from './roll-reveal';
import { applyDiceLook, loadCharacterLook, useMyDiceLook } from './dice-look';
import type { ShownRoll } from './dice-roller';

/**
 * Espera a mesa grande avisar que os dados desta rolagem pararam (até 16 s: a mesa desiste de
 * esperar os dados em 12 s, então além disso ela perdeu esta rolagem e não adianta segurar a fila).
 */
function tableSettled(key: string): Promise<void> {
  return new Promise((resolve) => {
    const done = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== key) return;
      document.removeEventListener(TABLE_SETTLED_EVENT, done);
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(() => {
      document.removeEventListener(TABLE_SETTLED_EVENT, done);
      resolve();
    }, 16_000);
    document.addEventListener(TABLE_SETTLED_EVENT, done);
  });
}

const subscribeNothing = () => () => undefined;

/** Limite de dados 3D por rolagem (o resto entra só no total), para não pesar no aparelho. */
export const MAX_TRAY_DICE = 6;
const SUPPORTED_SIDES = new Set([4, 6, 8, 10, 12, 20, 100]);
const DEFAULT_COLOR = DICE_COLORS[0]!.hex;
const STORAGE_KEY = 'codexveil:dice-tray-open';
// Posição pela base (o balão do resultado cresce para cima sem empurrar a caixinha para fora da tela).

export interface TrayRoll {
  key: string;
  roll: Pick<ShownRoll, 'dice' | 'total' | 'label' | 'expression' | 'mode' | 'modifier'>;
  rollerName: string;
  userId: string | null;
  /** Personagem que rolou: se o dono vinculou um dado a ele, a mesa desenha com esse dado. */
  characterId?: string | null;
  /** Rolagem "Apenas eu e o mestre": só quem rolou e o mestre recebem (o servidor filtra). */
  secret: boolean;
  /** Margem de crítico do ataque (19 = 19–20); sem ela, só o 20 natural. */
  critRange?: number;
  /** Aura do dado que rolou (preenchida ao rolar): no crítico, o efeito do tema substitui o padrão. */
  aura?: DiceAura | null;
}

/** Quanto tempo o balão com o resultado fica acima da caixinha. */
const BUBBLE_MS = 7000;

/** "2d20+1d6@3,17,4": a notação da biblioteca com o resultado já sorteado pelo servidor. */
export function diceNotation(roll: TrayRoll['roll']): string | null {
  const groups: string[] = [];
  const values: number[] = [];
  let used = 0;
  for (const group of roll.dice) {
    if (!SUPPORTED_SIDES.has(group.sides)) continue;
    if (group.sides === 100) {
      // d100 na mesa é o dado percentual (00–90) mais um d10 (unidade): 45 = "40" + "5"; 100 = "00" + "0".
      // A biblioteca lê a dezena (0 = "00") e a unidade (0 = face "0").
      const take = group.values.slice(0, Math.max(0, Math.floor((MAX_TRAY_DICE - used) / 2)));
      if (take.length === 0) continue;
      used += take.length * 2;
      groups.push(`${take.length}d100`, `${take.length}d10`);
      values.push(
        ...take.map((value) => Math.floor((value % 100) / 10)),
        ...take.map((value) => value % 10),
      );
      continue;
    }
    const take = group.values.slice(0, Math.max(0, MAX_TRAY_DICE - used));
    if (take.length === 0) continue;
    used += take.length;
    groups.push(`${take.length}d${group.sides}`);
    values.push(...take);
  }
  return groups.length ? `${groups.join('+')}@${values.join(',')}` : null;
}

export function textColorFor(hex: string): string {
  const value = Number.parseInt(hex.slice(1), 16);
  const luminance =
    (0.299 * ((value >> 16) & 255) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255)) / 255;
  return luminance > 0.6 ? '#111111' : '#ffffff';
}

/**
 * Caixinha de dados 3D no canto da tela. Mostra as rolagens da mesa em tempo real, cada uma na
 * cor escolhida por quem rolou; o resultado vem do servidor e o dado só "cai" no número certo.
 */
export function DiceTray({
  campaignId,
  systemId = null,
  pending,
}: {
  campaignId: string | null;
  /** Sistema da ficha ou da campanha: diz qual dado dá crítico. */
  systemId?: string | null;
  pending: TrayRoll | null;
}) {
  const palette = useCampaignColors();
  const system = systemId ?? palette?.systemId ?? null;
  const myLook = useMyDiceLook();
  const containerId = `dados-3d-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const boxRef = useRef<DiceBox | null>(null);
  const queue = useRef<TrayRoll[]>([]);
  const running = useRef(false);
  const seen = useRef(new Set<string>());
  const [open, setOpen] = useState(() => {
    try {
      return typeof window === 'undefined' || window.localStorage.getItem(STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [ready, setReady] = useState(false);
  const [last, setLast] = useState<TrayRoll | null>(null);
  const [mountedAt] = useState(() => Date.now());

  // Marca a página: o mural e o cartão de resultado esperam os dados desta caixinha pararem.
  useEffect(() => {
    document.documentElement.dataset.diceTray = 'on';
    const keys = seen.current;
    return () => {
      delete document.documentElement.dataset.diceTray;
      // Saiu da tela no meio da animação: nada mais vai soltar estas rolagens.
      for (const key of keys) revealRoll(key);
    };
  }, []);
  const [rolling, setRolling] = useState<TrayRoll | null>(null);
  // A caixinha vai para o <body> (portal): dentro do <main>, a animação de entrada (transform) fazia o
  // "fixed" valer em relação ao conteúdo, e ela aparecia no fim da página em vez de presa à tela.
  const mounted = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
  const userId = palette?.userId ?? null;
  const myColor = palette?.myColor ?? null;

  // Cria a cena 3D só quando a caixinha está aberta (a biblioteca é carregada sob demanda).
  useEffect(() => {
    if (!mounted || !open || boxRef.current) return;
    if (
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.motion === 'reduce'
    )
      return;
    let cancelled = false;
    void import('@3d-dice/dice-box-threejs')
      .then(async ({ default: Box }) => {
        if (cancelled) return;
        const box = new Box(`#${containerId}`, {
          sounds: false,
          shadows: false,
          theme_material: 'plastic',
          gravity_multiplier: 400,
          baseScale: 80,
          strength: 1.2,
          light_intensity: 0.9,
        });
        await box.initialize();
        if (cancelled) return;
        boxRef.current = box;
        setReady(true);
      })
      .catch((error: unknown) => console.error('[codexveil] dados 3D indisponíveis', error));
    return () => {
      cancelled = true;
    };
  }, [mounted, open, containerId]);

  const play = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    while (queue.current.length) {
      const next = queue.current.shift()!;
      const box = boxRef.current;
      const text = diceNotation(next.roll);
      let aura: DiceAura | null = null;
      // Aba em segundo plano: rolagem dos outros vai direto para o resultado, sem dados nem
      // crítico (não fica na fila para tocar quando a pessoa voltar).
      const background = !canPlayEphemeral();
      if (box && text && !background) {
        // O resultado (balão, cabeçalho e animação de crítico) só aparece quando os dados param.
        setRolling(next);
        // Dado vinculado ao personagem primeiro; senão o padrão de quem rolou. Na rolagem própria
        // (ou fora de campanha) o padrão vem do perfil; na dos outros, da mesa. O dado que o
        // mestre escolheu nesta campanha também vem da mesa.
        const own = !next.userId || next.userId === palette?.userId;
        // O vínculo é lido na hora (pode ter mudado depois que a mesa carregou a paleta).
        const characterLook = next.characterId
          ? ((await loadCharacterLook(next.characterId)) ??
            palette?.lookOfCharacter(next.characterId) ??
            null)
          : null;
        const look =
          characterLook ??
          (own && !palette?.hasCampaignLook(palette.userId)
            ? (myLook ?? palette?.lookOfUser(palette?.userId))
            : palette?.lookOfUser(next.userId ?? palette.userId)) ??
          null;
        const color =
          look?.color ?? (own ? myColor : palette?.colorOfUser(next.userId)) ?? DEFAULT_COLOR;
        aura = look?.aura ?? null;
        try {
          await applyDiceLook(box, 'cv', color, textColorFor(color), look);
          // Aura (contas de criador). Com a mesa grande aberta, o efeito do crítico sai de lá.
          const natural = naturalCheck(next.roll, system, next.critRange);
          const tableShows = !next.secret && document.documentElement.dataset.diceTable === 'on';
          await throwDice(box, text, undefined, {
            aura: look?.aura ?? null,
            critical: !tableShows && natural?.kind === 'critical',
            fumble: !tableShows && natural?.kind === 'fumble',
            owner: next.userId,
          });
        } catch (error) {
          console.error('[codexveil] falha ao rolar os dados 3D', error);
        }
        setRolling(null);
      }
      // Com a mesa grande aberta (aba Dados), o resultado e o "Crítico!" esperam os dados de lá
      // pararem; sem ela, saem quando os desta caixinha param.
      if (!next.secret && document.documentElement.dataset.diceTable === 'on')
        await tableSettled(next.key);
      setLast({ ...next, aura });
      revealRoll(next.key);
    }
    running.current = false;
  }, [palette, myColor, myLook, system]);

  const enqueue = useCallback(
    (roll: TrayRoll) => {
      if (seen.current.has(roll.key)) return;
      seen.current.add(roll.key);
      rollingRoll(roll.key);
      // Fila curta: se chegarem muitas rolagens juntas, as mais antigas só aparecem no texto.
      const waiting = [...queue.current, roll];
      for (const dropped of waiting.slice(0, -6)) revealRoll(dropped.key);
      queue.current = waiting.slice(-6);
      void play();
    },
    [play],
  );

  useEffect(() => {
    if (pending) enqueue(pending);
  }, [pending, enqueue]);

  // Rolagens da mesa, em tempo real.
  useRealtimeRefresh(
    `bandeja-dados:${campaignId ?? 'nenhuma'}`,
    [{ table: 'dice_rolls', filter: `campaign_id=eq.${campaignId ?? ''}` }],
    () => {
      if (!campaignId) return;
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
          // Várias rolagens quase juntas: os avisos chegam colados e cada busca pode já trazer
          // mais de uma nova, então pega todas as que ainda não passaram (da mais antiga à mais nova).
          const fresh = (data ?? [])
            .filter((row) => !seen.current.has(row.id) && !isTaken(row.id))
            .filter((row) => {
              // Rolagem de antes de abrir a página: não rola de novo.
              if (toLocalTime(row.created_at) >= mountedAt - 2000) return true;
              revealRoll(row.id);
              return false;
            })
            .reverse();
          for (const row of fresh) {
            const entry: TrayRoll = {
              key: row.id,
              userId: row.user_id,
              characterId: row.character_id,
              rollerName: row.roller_name,
              secret: row.visibility === 'gm',
              roll: {
                dice: row.dice as unknown as DiceRoll['dice'],
                total: row.total,
                label: row.label,
                expression: row.expression,
                mode: row.mode as DiceRoll['mode'],
                modifier: row.modifier,
              },
            };
            if (row.user_id !== userId) enqueue(entry);
            // A própria costuma chegar por `pending`, com a margem de crítico. Se não chegou (ação
            // do turno, outro aparelho da pessoa), entra por aqui.
            else
              window.setTimeout(() => {
                if (!isTaken(entry.key)) enqueue(entry);
              }, 700);
          }
        });
    },
    Boolean(campaignId),
  );

  const [bubbleKey, setBubbleKey] = useState<string | null>(null);
  useEffect(() => {
    if (!last) return;
    const show = window.setTimeout(() => setBubbleKey(last.key), 0);
    const hide = window.setTimeout(
      () => setBubbleKey((current) => (current === last.key ? null : current)),
      BUBBLE_MS,
    );
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [last]);
  // Sem dado caindo nem resultado novo, fica só a barra: aberta e vazia, ela tampava os botões da
  // página. Abre sozinha quando alguém rola e volta a encolher depois do resultado.
  const showing = open && (rolling !== null || bubbleKey !== null);
  // Pelo dado de acerto do sistema, com a margem da arma no d20 (19–20 do Campeão…).
  const natural = last ? naturalCheck(last.roll, system, last.critRange) : null;
  const critical = natural?.kind === 'critical';
  const fumble = natural?.kind === 'fumble';

  const changeOpen = (next: boolean) => {
    setOpen(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // Ignora: só lembra a preferência quando há armazenamento local.
    }
  };

  if (!mounted) return null;
  return createPortal(
    <>
      {/* Crítico ou falha crítica: explosão na tela, sem bloquear cliques. */}
      {last && bubbleKey === last.key && natural && !last.aura ? (
        <CritBanner key={last.key} kind={natural.kind} />
      ) : null}
      <div className="pointer-events-none fixed right-3 bottom-20 z-50 flex w-[min(24rem,calc(100vw-1.5rem))] flex-col items-stretch gap-2 lg:bottom-4">
        {/* Resultado da última rolagem, logo acima da caixinha. */}
        <div aria-live="polite" className="min-h-0">
          {last && bubbleKey === last.key ? (
            <div
              className={cx(
                'animate-pop rounded-lg border bg-raised/95 px-3 py-2 shadow-xl backdrop-blur',
                critical
                  ? 'border-verdigris-400/60'
                  : fumble
                    ? 'border-ember-400/60'
                    : 'border-line-strong',
              )}
            >
              <p className="flex items-baseline gap-2">
                <span className="font-display text-2xl text-fg">{rollHeadline(last.roll)}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-fg-secondary">
                  {last.rollerName}
                  {last.roll.label ? ` · ${last.roll.label}` : ''}
                </span>
              </p>
              <p className="truncate text-xs text-fg-muted">
                {describeRoll(last.roll)}
                {critical
                  ? ` · ${natural.face} natural: crítico!`
                  : fumble
                    ? ` · ${natural.face} natural: falha crítica`
                    : ''}
              </p>
              {last.secret ? (
                <p className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/10 px-2 py-0.5 text-[11px] text-amber-300">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  Apenas quem rolou e o mestre veem
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
        <aside
          aria-label="Dados"
          className={cx(
            'pointer-events-auto overflow-hidden border border-line-strong bg-raised/95 shadow-2xl backdrop-blur',
            showing ? 'rounded-lg' : 'w-fit self-end rounded-full',
          )}
        >
          {showing ? (
            <div className="flex items-center gap-2 border-b border-line pl-3 select-none">
              <Dices className="h-4 w-4 shrink-0 text-fg-accent" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-xs text-fg-secondary">
                {rolling ? (
                  <>
                    Rolando… · {rolling.rollerName}
                    {rolling.roll.label ? ` · ${rolling.roll.label}` : ''}
                  </>
                ) : last ? (
                  <>
                    {last.secret ? (
                      <Lock className="mr-1 inline h-3 w-3 text-amber-300" aria-label="Secreta" />
                    ) : null}
                    <strong className="text-fg">{rollHeadline(last.roll)}</strong> ·{' '}
                    {last.rollerName}
                    {last.roll.label ? ` · ${last.roll.label}` : ''}
                  </>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() => changeOpen(false)}
                className="flex min-h-11 items-center gap-1 px-3 text-xs text-fg-secondary hover:text-fg"
              >
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                Minimizar
              </button>
            </div>
          ) : (
            <Popover.Root>
              <Popover.Trigger
                type="button"
                className="flex min-h-11 items-center gap-2 px-3 text-sm text-fg-secondary hover:text-fg data-[state=open]:text-fg-accent"
              >
                <DieIcon color={myColor ?? DEFAULT_COLOR} className="h-5 w-5" />
                Dados
                {last ? (
                  <strong className="tabular text-fg">
                    <span className="sr-only">Último resultado: </span>
                    {rollHeadline(last.roll)}
                  </strong>
                ) : null}
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  aria-label="Mesinha de dados"
                  side="top"
                  align="end"
                  sideOffset={8}
                  collisionPadding={12}
                  className="z-[120] flex w-72 max-w-[calc(100vw-1.5rem)] flex-col gap-2 rounded-lg border border-line-strong bg-raised p-3 text-sm text-fg-secondary shadow-overlay outline-none"
                >
                  <strong className="text-fg">Mesinha de dados</strong>
                  <p>
                    {campaignId
                      ? 'Quando alguém da campanha rola, os dados caem aqui e o resultado aparece em cima. Depois ela volta a ser este botão, para não cobrir a página.'
                      : 'Quando você rola, os dados caem aqui e o resultado aparece em cima. Depois ela volta a ser este botão, para não cobrir a página.'}
                  </p>
                  <label className="flex min-h-11 items-center gap-2 text-fg">
                    <input
                      type="checkbox"
                      checked={open}
                      onChange={(event) => changeOpen(event.target.checked)}
                      className="h-4 w-4 accent-wine-500"
                    />
                    Mostrar os dados caindo
                  </label>
                  <p className="text-xs text-fg-muted">
                    Desmarcada, só o resultado aparece. As rolagens continuam valendo.
                  </p>
                  {palette ? (
                    <Link
                      href={routes.myDice}
                      className="flex min-h-11 items-center text-fg-accent underline-offset-4 hover:underline"
                    >
                      Mudar a cor dos meus dados
                    </Link>
                  ) : null}
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}
          {/* O canvas da biblioteca fica preso ao tamanho da área (senão ele estica a caixinha). A
              área mantém a altura mesmo escondida: a cena 3D nasce do tamanho certo. */}
          <div
            className={cx(
              'overflow-hidden transition-[max-height] duration-200 motion-reduce:transition-none',
              showing ? 'max-h-56' : 'max-h-0 w-0',
            )}
          >
            <div
              id={containerId}
              className={cx(
                'relative h-56 w-[calc(min(24rem,100vw-1.5rem)-2px)] overflow-hidden [&_canvas]:absolute [&_canvas]:inset-0 [&_canvas]:!h-full [&_canvas]:!w-full',
                !open && 'hidden',
              )}
            >
              {!ready ? (
                <p className="absolute inset-0 flex items-center justify-center text-xs text-fg-muted">
                  As rolagens aparecem aqui.
                </p>
              ) : null}
            </div>
          </div>
          {showing ? (
            <p className="flex items-center gap-1 border-t border-line px-3 py-1 text-[11px] text-fg-muted">
              <Lock className="h-3 w-3" aria-hidden="true" /> = rolagem secreta (só quem rolou e o
              mestre)
            </p>
          ) : null}
        </aside>
      </div>
    </>,
    document.body,
  );
}
