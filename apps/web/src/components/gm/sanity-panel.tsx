'use client';

import {
  getCharacterSheetState,
  saveCharacterSheet,
  type PartyCharacter,
} from '@codexveil/database';
import {
  CP_HUMANITY_GM_HELP,
  CYBERPUNK_RESOURCE_KEYS,
  computeCyberpunkDerived,
  cyberpunkSheetSchema,
  gmSetHumanity,
  humanityAccount,
  humanityBand,
  humanityBandsForGm,
  humanitySign,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { ChevronRight, Lock, Search } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { HumanityAccountView } from '@/components/sheets/cyberpunk-red/humanity-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NumberInput } from '@/components/ui/number-input';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { cx } from '@/lib/cx';
import { characterPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export interface SanityEntry {
  character: PartyCharacter;
  kind: 'pc' | 'npc';
  /** Do grupo, no combate aberto ou na sessão: fica no topo da lista. */
  now: boolean;
}

const normalize = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const parse = (sheet: unknown): CyberpunkSheet | null => {
  const parsed = cyberpunkSheetSchema.safeParse(sheet);
  return parsed.success ? parsed.data : null;
};

/**
 * Painel de Humanidade do mestre (Cyberpunk RED): Humanidade atual e máxima, EMP, PV, SP, Sorte e
 * o cromo de cada personagem do grupo e de cada NPC de ficha completa da campanha, com o ajuste
 * manual (motivo obrigatório) e o histórico. Cada um é uma linha recolhida; quem está em cena vem
 * primeiro, e o resto abre quando o mestre pede ou busca. Só aparece na vista do mestre; o jogador continua
 * vendo só a frase "como você se sente".
 */
export function SanityPanel({
  entries,
  canManage,
}: {
  entries: SanityEntry[];
  canManage: boolean;
}) {
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  if (!entries.length)
    return (
      <p className="text-sm text-fg-muted">
        Nenhum personagem vinculado à campanha e nenhum NPC de ficha completa guardado nela. Vincule
        personagens em Convites (cada jogador escolhe o dele) ou guarde um NPC de ficha completa na
        Biblioteca.
      </p>
    );
  const term = normalize(query.trim());
  const found = entries.filter((entry) => normalize(entry.character.name).includes(term));
  const now = found.filter((entry) => entry.now);
  const rest = found.filter((entry) => !entry.now);
  const list = (items: SanityEntry[]) => (
    <ul className="flex flex-col gap-1.5">
      {items.map((entry) => (
        <SanityRow key={entry.character.id} entry={entry} canManage={canManage} />
      ))}
    </ul>
  );
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-40 flex-1">
          <span className="sr-only">Buscar personagem ou NPC</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-fg-muted"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar pelo nome"
            className="h-9 w-full rounded-md border border-line bg-sunken pr-2 pl-9 text-sm text-fg placeholder:text-fg-muted"
          />
        </label>
        <details className="text-xs text-fg-secondary">
          <summary className="flex cursor-pointer items-center gap-1">
            <Lock className="h-3.5 w-3.5 text-fg-accent" aria-hidden="true" /> Só você vê. O que é
            isto?
          </summary>
          <p className="mt-1 max-w-prose">{CP_HUMANITY_GM_HELP}</p>
        </details>
      </div>
      {now.length ? (
        <section aria-label="Em cena">
          <h4 className="mb-1 text-[0.65rem] font-semibold tracking-[0.18em] text-fg-accent uppercase">
            Em cena ({now.length})
          </h4>
          {list(now)}
        </section>
      ) : null}
      {rest.length ? (
        <section aria-label="Demais NPCs">
          <button
            type="button"
            aria-expanded={showAll || Boolean(term)}
            onClick={() => setShowAll((open) => !open)}
            className="mb-1 flex items-center gap-1 text-[0.65rem] font-semibold tracking-[0.18em] text-fg-muted uppercase hover:text-fg"
          >
            <ChevronRight
              className={cx('h-3 w-3 transition-transform', (showAll || term) && 'rotate-90')}
              aria-hidden="true"
            />
            Demais NPCs ({rest.length})
          </button>
          {showAll || term ? list(rest) : null}
        </section>
      ) : null}
      {found.length ? null : <p className="text-sm text-fg-muted">Ninguém com esse nome.</p>}
    </div>
  );
}

/** Implante baixa a Humanidade máxima; a atual gravada antes disso não pode aparecer acima dela. */
function shownHumanity(sheet: CyberpunkSheet): number {
  return Math.min(sheet.humanity.current, computeCyberpunkDerived(sheet).humanityMax);
}

function SanityRow({ entry, canManage }: { entry: SanityEntry; canManage: boolean }) {
  const id = useId();
  const router = useRouter();
  const { toast } = useToast();
  const { character } = entry;
  // Depois de salvar, vale a ficha gravada até a página trazer a versão nova.
  const [saved, setSaved] = useState<{ from: unknown; sheet: CyberpunkSheet } | null>(null);
  const parsed = saved && saved.from === character.sheet ? saved.sheet : parse(character.sheet);
  const [current, setCurrent] = useState<number | null>(parsed ? shownHumanity(parsed) : null);
  const [max, setMax] = useState<number | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  if (!parsed)
    return (
      <li className="rounded-md border border-line p-3 text-sm text-fg-muted">
        {character.name}: ficha fora do formato do Cyberpunk RED.
      </li>
    );
  const sheet = parsed;
  const derived = computeCyberpunkDerived(sheet);
  const hp = character.resources.find((item) => item.key === CYBERPUNK_RESOURCE_KEYS.health);
  const luck = character.resources.find((item) => item.key === CYBERPUNK_RESOURCE_KEYS.luck);
  const account = humanityAccount(sheet);
  const band = humanityBand(sheet);
  const sign = humanitySign(sheet);
  const bands = humanityBandsForGm(sheet.stats.emp);
  const wantedMax = max ?? derived.humanityMax;
  const shown = shownHumanity(sheet);
  const changed = current !== shown || wantedMax !== derived.humanityMax;

  /** `byBook`: apaga a máxima escolhida por você e volta à conta do livro. */
  const apply = async (byBook = false) => {
    const client = getSupabaseBrowserClient();
    setBusy(true);
    try {
      // Lê a ficha atual (alguém pode ter mexido) e grava com a versão dela.
      const state = await getCharacterSheetState(client, character.id);
      const fresh = state ? parse(state.sheet) : null;
      if (!state || !fresh) throw new Error('Ficha não encontrada.');
      const next = gmSetHumanity(
        fresh,
        byBook
          ? { max: null }
          : { ...(current === null ? {} : { current }), ...(max === null ? {} : { max }) },
        reason,
      );
      if (next === fresh) {
        toast({ tone: 'info', title: 'Nada mudou', description: 'Os valores já eram esses.' });
        return;
      }
      // `full`: o mestre manda os números de verdade (sem ele o banco mantém os guardados).
      const full = { ...next, humanity: { ...next.humanity, full: true } };
      await saveCharacterSheet(client, character.id, state.version, { sheet: full });
      setSaved({ from: character.sheet, sheet: full });
      setCurrent(shownHumanity(next));
      setReason('');
      setMax(null);
      toast({ tone: 'success', title: `Humanidade de ${character.name} ajustada` });
      router.refresh();
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'O ajuste não foi salvo',
        description: failureMessage(error, 'Tente de novo.'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <li>
      <details className="group/linha rounded-lg border border-line bg-raised/60">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 text-sm">
          <ChevronRight
            className="h-3.5 w-3.5 shrink-0 text-fg-muted transition-transform group-open/linha:rotate-90"
            aria-hidden="true"
          />
          <span className="min-w-36 flex-1 truncate font-medium text-fg">{character.name}</span>
          <span className="shrink-0 text-xs text-fg-secondary tabular-nums">
            Humanidade {shown}/{derived.humanityMax} · EMP {derived.stats.emp}
          </span>
          <Badge
            tone={
              sign.tone === 'danger' ? 'danger' : sign.tone === 'uneasy' ? 'warning' : 'success'
            }
          >
            {derived.cyberpsycho ? 'Cyberpsicose' : `Faixa ${band} de 5`}
          </Badge>
        </summary>
        <div className="border-t border-line p-3">
          <p className="flex flex-wrap items-center gap-2 text-xs">
            <Badge tone={entry.kind === 'pc' ? 'info' : 'neutral'}>
              {entry.kind === 'pc' ? `Jogador: ${character.ownerName}` : 'NPC de ficha completa'}
            </Badge>
            <Link
              href={characterPath(character.id) as Route}
              className="text-fg-accent underline underline-offset-4"
            >
              Abrir ficha
            </Link>
          </p>
          <dl className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2 text-sm">
            {[
              ['Humanidade', `${shown} / ${derived.humanityMax}`],
              ['EMP', `${derived.stats.emp} (de ${sheet.stats.emp})`],
              ['PV', hp ? `${hp.current} / ${hp.max ?? '—'}` : '—'],
              ['SP', `corpo ${derived.sp.body} · cabeça ${derived.sp.head}`],
              ['Sorte', luck ? `${luck.current} / ${luck.max ?? '—'}` : '—'],
              ['Cromo', `${sheet.cyberware.length} peça(s)`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md border border-line bg-sunken/40 px-2 py-1">
                <dt className="text-[0.65rem] tracking-wide text-fg-muted uppercase">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-xs text-fg-secondary">
            O jogador lê: <em>“{sign.text}”</em>
          </p>
          {sheet.cyberware.length ? (
            <p className="mt-1 text-xs text-fg-muted">
              {sheet.cyberware
                .map(
                  (piece) =>
                    `${piece.name}${piece.humanityLost ? ` (−${piece.humanityLost})` : ''}`,
                )
                .join(' · ')}
            </p>
          ) : null}
          <details className="mt-2 text-xs">
            <summary className="cursor-pointer text-fg-secondary">
              Faixas da frase para EMP {sheet.stats.emp} (só o mestre vê)
            </summary>
            <ol className="mt-1 flex flex-col gap-0.5 text-fg-muted">
              {bands.map((item, index) => (
                <li
                  key={item.text}
                  className={index === band ? 'font-semibold text-fg' : undefined}
                >
                  {index === 0
                    ? `Acima de ${bands[1]?.from ?? 0}`
                    : `Humanidade ${item.from} ou menos`}
                  : “{item.text}”
                </li>
              ))}
              <li>Abaixo de 0: cyberpsicose (o mestre conduz o personagem).</li>
            </ol>
          </details>
          <details className="mt-2 text-xs">
            <summary className="cursor-pointer text-fg-secondary">
              A conta da máxima e o que a terapia devolve
            </summary>
            <div className="mt-2">
              <HumanityAccountView sheet={sheet} />
            </div>
          </details>
          {canManage ? (
            <fieldset className="mt-3 flex flex-wrap items-end gap-2 rounded-md border border-line p-2">
              <legend className="px-1 text-xs text-fg-muted">Ajuste manual do mestre</legend>
              <label
                className="flex w-24 flex-col gap-1 text-xs text-fg-secondary"
                htmlFor={`${id}-atual`}
              >
                Atual
                <NumberInput
                  id={`${id}-atual`}
                  value={current}
                  min={-200}
                  max={wantedMax}
                  onCommit={(value) => setCurrent(value)}
                />
              </label>
              <label
                className="flex w-24 flex-col gap-1 text-xs text-fg-secondary"
                htmlFor={`${id}-max`}
              >
                Máxima
                <NumberInput
                  id={`${id}-max`}
                  value={wantedMax}
                  min={0}
                  max={200}
                  onCommit={(value) => setMax(value)}
                />
              </label>
              <label
                className="flex min-w-44 flex-1 flex-col gap-1 text-xs text-fg-secondary"
                htmlFor={`${id}-motivo`}
              >
                Motivo (obrigatório)
                <input
                  id={`${id}-motivo`}
                  className="h-9 rounded-md border border-line bg-sunken px-2 text-sm text-fg"
                  maxLength={200}
                  placeholder="Ex.: trauma na cena do porto; terapia da semana"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              <Button
                size="sm"
                loading={busy}
                disabled={!reason.trim() || !changed}
                title={!reason.trim() ? 'Escreva o motivo do ajuste' : undefined}
                onClick={() => void apply()}
              >
                {busy ? 'Salvando…' : 'Aplicar'}
              </Button>
              {account.manual ? (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy || !reason.trim()}
                  title={!reason.trim() ? 'Escreva o motivo do ajuste' : undefined}
                  onClick={() => void apply(true)}
                >
                  Voltar ao cálculo do livro ({account.book})
                </Button>
              ) : null}
              <p className="basis-full text-xs text-fg-muted">{account.origin}</p>
            </fieldset>
          ) : null}
          <details
            className="mt-2 text-xs"
            open={sheet.humanity.log.length > 0 && sheet.humanity.log.length <= 3}
          >
            <summary className="cursor-pointer text-fg-secondary">
              Histórico de ajustes ({sheet.humanity.log.length})
            </summary>
            {sheet.humanity.log.length ? (
              <ul className="mt-1 flex flex-col gap-0.5 text-fg-muted">
                {sheet.humanity.log.map((item, index) => (
                  <li key={`${item.at}-${index}`}>
                    {new Date(item.at).toLocaleString('pt-BR', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                    : {item.text}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-fg-muted">Nenhum ajuste manual ainda.</p>
            )}
          </details>
        </div>
      </details>
    </li>
  );
}
