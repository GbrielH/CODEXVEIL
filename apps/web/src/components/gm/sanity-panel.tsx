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
  gmAdjustHumanity,
  humanityBand,
  humanityBandsForGm,
  humanitySign,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Lock } from 'lucide-react';
import type { Route } from 'next';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NumberInput } from '@/components/ui/number-input';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { characterPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export interface SanityEntry {
  character: PartyCharacter;
  kind: 'pc' | 'npc';
}

const parse = (sheet: unknown): CyberpunkSheet | null => {
  const parsed = cyberpunkSheetSchema.safeParse(sheet);
  return parsed.success ? parsed.data : null;
};

/**
 * Painel de sanidade do mestre (Cyberpunk RED): Humanidade atual e máxima, EMP, PV, SP, Sorte e
 * o cromo de cada personagem do grupo e de cada NPC de ficha completa da campanha, com o ajuste
 * manual (motivo obrigatório) e o histórico. Só aparece na vista do mestre; o jogador continua
 * vendo só a frase "como você se sente".
 */
export function SanityPanel({
  entries,
  canManage,
}: {
  entries: SanityEntry[];
  canManage: boolean;
}) {
  if (!entries.length)
    return (
      <p className="text-sm text-fg-muted">
        Nenhum personagem vinculado à campanha e nenhum NPC de ficha completa guardado nela. Vincule
        personagens em Convites (cada jogador escolhe o dele) ou guarde um NPC de ficha completa na
        Biblioteca.
      </p>
    );
  return (
    <div className="flex flex-col gap-3">
      <p className="flex items-start gap-2 rounded-md border border-line bg-sunken/50 p-2 text-xs text-fg-secondary">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fg-accent" aria-hidden="true" />
        <span>{CP_HUMANITY_GM_HELP}</span>
      </p>
      <ul className="flex flex-col gap-3">
        {entries.map((entry) => (
          <SanityRow key={entry.character.id} entry={entry} canManage={canManage} />
        ))}
      </ul>
    </div>
  );
}

function SanityRow({ entry, canManage }: { entry: SanityEntry; canManage: boolean }) {
  const id = useId();
  const router = useRouter();
  const { toast } = useToast();
  const { character } = entry;
  // Depois de salvar, vale a ficha gravada até a página trazer a versão nova.
  const [saved, setSaved] = useState<{ from: unknown; sheet: CyberpunkSheet } | null>(null);
  const parsed = saved && saved.from === character.sheet ? saved.sheet : parse(character.sheet);
  const [current, setCurrent] = useState<number | null>(parsed?.humanity.current ?? null);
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
  const band = humanityBand(sheet);
  const sign = humanitySign(sheet);
  const bands = humanityBandsForGm(sheet.stats.emp);
  const wantedMax = max ?? derived.humanityMax;
  const changed = current !== sheet.humanity.current || wantedMax !== derived.humanityMax;

  const apply = async () => {
    const client = getSupabaseBrowserClient();
    setBusy(true);
    try {
      // Lê a ficha atual (alguém pode ter mexido) e grava com a versão dela.
      const state = await getCharacterSheetState(client, character.id);
      const fresh = state ? parse(state.sheet) : null;
      if (!state || !fresh) throw new Error('Ficha não encontrada.');
      const next = gmAdjustHumanity(fresh, {
        ...(current === null ? {} : { current }),
        ...(max === null ? {} : { max }),
        reason,
      });
      if (next === fresh) {
        toast({ tone: 'info', title: 'Nada mudou', description: 'Os valores já eram esses.' });
        return;
      }
      await saveCharacterSheet(client, character.id, state.version, { sheet: next });
      setSaved({ from: character.sheet, sheet: next });
      setCurrent(next.humanity.current);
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
    <li className="rounded-lg border border-line bg-raised/60 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={characterPath(character.id) as Route}
          className="font-medium text-fg hover:text-fg-accent"
        >
          {character.name}
        </Link>
        <Badge tone={entry.kind === 'pc' ? 'info' : 'neutral'}>
          {entry.kind === 'pc' ? `Jogador: ${character.ownerName}` : 'NPC de ficha completa'}
        </Badge>
        <Badge
          tone={sign.tone === 'danger' ? 'danger' : sign.tone === 'uneasy' ? 'warning' : 'success'}
        >
          {derived.cyberpsycho ? 'Cyberpsicose' : `Faixa ${band} de 5`}
        </Badge>
      </div>
      <dl className="mt-2 grid grid-cols-3 gap-2 text-sm sm:grid-cols-6">
        {[
          ['Humanidade', `${sheet.humanity.current} / ${derived.humanityMax}`],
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
            .map((piece) => `${piece.name}${piece.humanityLost ? ` (−${piece.humanityLost})` : ''}`)
            .join(' · ')}
        </p>
      ) : null}
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-fg-secondary">
          Faixas da frase para EMP {sheet.stats.emp} (só o mestre vê)
        </summary>
        <ol className="mt-1 flex flex-col gap-0.5 text-fg-muted">
          {bands.map((item, index) => (
            <li key={item.text} className={index === band ? 'font-semibold text-fg' : undefined}>
              {index === 0 ? `Acima de ${bands[1]?.from ?? 0}` : `Humanidade ${item.from} ou menos`}
              : “{item.text}”
            </li>
          ))}
          <li>Abaixo de 0: cyberpsicose (o mestre conduz o personagem).</li>
        </ol>
      </details>
      {canManage ? (
        <fieldset className="mt-3 grid gap-2 rounded-md border border-line p-2 sm:grid-cols-[6rem_6rem_minmax(0,1fr)_auto] sm:items-end">
          <legend className="px-1 text-xs text-fg-muted">Ajuste manual do mestre</legend>
          <label className="flex flex-col gap-1 text-xs text-fg-secondary" htmlFor={`${id}-atual`}>
            Atual
            <NumberInput
              id={`${id}-atual`}
              value={current}
              min={-200}
              max={wantedMax}
              onCommit={(value) => setCurrent(value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-fg-secondary" htmlFor={`${id}-max`}>
            Máxima
            <NumberInput
              id={`${id}-max`}
              value={wantedMax}
              min={0}
              max={derived.humanityMax + sheet.humanity.permanentLoss}
              onCommit={(value) => setMax(value)}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-fg-secondary" htmlFor={`${id}-motivo`}>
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
    </li>
  );
}
