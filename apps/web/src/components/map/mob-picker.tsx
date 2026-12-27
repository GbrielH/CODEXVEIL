'use client';

import {
  getSessionCast,
  listSessionCastReferences,
  setSessionCastMember,
  type SessionCast,
} from '@codexveil/database';
import type { TokenSize } from '@codexveil/domain';
import { Plus, Search, Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { cx } from '@/lib/cx';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export interface MobEntry {
  /** `creature`: registro da biblioteca; `character`: NPC com ficha completa. */
  kind: 'creature' | 'character';
  id: string;
  name: string;
  size: TokenSize;
}

const EMPTY: SessionCast = { creatureIds: [], characterIds: [] };

/**
 * NPCs e inimigos para pôr no mapa. Por padrão mostra só os da sessão: os separados à mão (estrela)
 * e os que têm card no quadro ou bloco no roteiro dela. "Todos" abre a biblioteca inteira, com busca pelo nome.
 */
export function MobPicker({
  campaignId,
  sessionId,
  mobs,
  onAdd,
}: {
  campaignId: string;
  sessionId: string;
  mobs: MobEntry[];
  onAdd: (mob: MobEntry) => void;
}) {
  const { toast } = useToast();
  const [cast, setCast] = useState<SessionCast>(EMPTY);
  const [referenced, setReferenced] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let alive = true;
    const client = getSupabaseBrowserClient();
    Promise.all([
      getSessionCast(client, sessionId),
      listSessionCastReferences(client, sessionId).catch(() => ({ script: [], board: [] })),
    ])
      .then(([value, references]) => {
        const placed = [...references.script, ...references.board];
        if (!alive) return;
        setCast(value);
        setReferenced(placed);
        // Sessão sem elenco ainda: começa mostrando todos.
        setShowAll(value.creatureIds.length + value.characterIds.length + placed.length === 0);
      })
      .catch(() => alive && setShowAll(true))
      .finally(() => alive && setLoaded(true));
    return () => {
      alive = false;
    };
  }, [sessionId]);

  const inCast = (mob: MobEntry) =>
    (mob.kind === 'creature' ? cast.creatureIds : cast.characterIds).includes(mob.id);

  const shown = useMemo(() => {
    const term = query.trim().toLocaleLowerCase('pt-BR');
    const inSession = (mob: MobEntry) => inCast(mob) || referenced.includes(mob.id);
    return mobs
      .filter(
        (mob) =>
          (showAll || term || inSession(mob)) &&
          (!term || mob.name.toLocaleLowerCase('pt-BR').includes(term)),
      )
      .sort((a, b) => Number(inSession(b)) - Number(inSession(a)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobs, query, showAll, cast, referenced]);

  const toggleCast = async (mob: MobEntry) => {
    const included = !inCast(mob);
    const key = mob.kind === 'creature' ? 'creatureIds' : 'characterIds';
    setCast((current) => ({
      ...current,
      [key]: included ? [...current[key], mob.id] : current[key].filter((id) => id !== mob.id),
    }));
    try {
      await setSessionCastMember(getSupabaseBrowserClient(), {
        sessionId,
        campaignId,
        ...(mob.kind === 'creature' ? { creatureId: mob.id } : { characterId: mob.id }),
        included,
      });
    } catch (error) {
      setCast((current) => ({
        ...current,
        [key]: included ? current[key].filter((id) => id !== mob.id) : [...current[key], mob.id],
      }));
      toast({
        tone: 'danger',
        title: 'O elenco da sessão não mudou',
        description: failureMessage(error, 'Tente novamente.'),
      });
    }
  };

  if (!mobs.length) {
    return (
      <p className="text-xs text-fg-muted">
        Sem NPCs ou inimigos na biblioteca: crie-os na aba Biblioteca para colocá-los aqui.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-fg">NPCs e inimigos</span>
        <div className="flex rounded-md border border-line text-xs" role="group" aria-label="Lista">
          {(
            [
              [false, 'Da sessão'],
              [true, 'Todos'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={showAll === value}
              onClick={() => setShowAll(value)}
              className={cx(
                'px-2 py-1 transition-colors first:rounded-l-md last:rounded-r-md',
                showAll === value
                  ? 'bg-wine-900/60 text-fg-accent'
                  : 'text-fg-secondary hover:bg-hover',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="relative">
        <Search
          className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted"
          aria-hidden="true"
        />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar pelo nome"
          aria-label="Buscar NPCs e inimigos"
          className="h-8 w-full rounded-md border border-line bg-sunken pr-2 pl-8 text-sm text-fg placeholder:text-fg-muted focus:border-fg-brand focus:outline-none"
        />
      </div>
      {loaded && !shown.length ? (
        <p className="text-xs text-fg-muted">
          {query.trim()
            ? 'Nada encontrado.'
            : 'Ninguém nesta sessão ainda. Ponha um card de personagem no Quadro ou toque na estrela ao lado do nome em “Todos”.'}
        </p>
      ) : null}
      <p className="text-xs text-fg-muted">
        <strong className="text-fg-secondary">Pôr</strong> coloca no mapa, oculto dos jogadores;
        para eles verem nome e foto, selecione o token e desmarque “Oculto dos jogadores”. A{' '}
        <strong className="text-fg-secondary">estrela</strong> só separa a pessoa para esta sessão:
        ela fica em “Da sessão” e no topo das suas listas.
      </p>
      <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
        {shown.map((mob) => {
          const starred = inCast(mob);
          return (
            <li key={`${mob.kind}:${mob.id}`} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void toggleCast(mob)}
                aria-pressed={starred}
                aria-label={
                  starred ? `Tirar ${mob.name} da sessão` : `Separar ${mob.name} para a sessão`
                }
                title={starred ? 'Tirar da sessão' : 'Separar para a sessão'}
                className="flex h-11 w-9 shrink-0 items-center justify-center rounded hover:bg-hover"
              >
                <Star
                  className={cx(
                    'h-4 w-4',
                    starred ? 'fill-current text-fg-accent' : 'text-fg-muted',
                  )}
                  aria-hidden="true"
                />
              </button>
              <button
                type="button"
                onClick={() => onAdd(mob)}
                aria-label={`Pôr ${mob.name} no mapa`}
                className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded px-2 py-1 text-left text-sm text-fg hover:bg-hover"
              >
                <span className="min-w-0 flex-1 break-words">
                  {mob.name}
                  {mob.kind === 'character' ? (
                    <span className="ml-1 text-xs text-fg-muted">(ficha completa)</span>
                  ) : null}
                  {!starred && referenced.includes(mob.id) ? (
                    <span className="ml-1 text-xs text-fg-accent">no quadro ou roteiro</span>
                  ) : null}
                </span>
                <span className="flex shrink-0 items-center gap-1 text-xs text-fg-accent">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Pôr
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
