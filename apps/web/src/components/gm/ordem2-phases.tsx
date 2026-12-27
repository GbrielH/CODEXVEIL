'use client';

import {
  ORDEM2_COMBAT_PHASES,
  ordem2NextPhase,
  parseOrdem2Sheet,
} from '@codexveil/rpg-systems/ordem2';
import type { PartyCharacter } from '@codexveil/database';
import { Skull } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cx } from '@/lib/cx';

/**
 * Rodada do Ordem Paranormal 2 (playtest Beta): sem iniciativa, em três fases. O mestre avança a
 * fase; os jogadores veem a mesma fase no resumo do turno. Ao lado, o Dado de Pavor de cada
 * agente (todo dado menor que ele é anulado).
 */
export function Ordem2Phases({
  round,
  phase,
  party,
  canManage,
  busy,
  onAdvance,
}: {
  round: number;
  phase: number;
  party?: readonly PartyCharacter[];
  canManage: boolean;
  busy?: boolean;
  onAdvance?: (next: { round: number; phase: number }) => void;
}) {
  const fear = (party ?? [])
    .filter((character) => character.systemId === 'ordem2')
    .map((character) => ({ name: character.name, die: parseOrdem2Sheet(character.sheet).fearDie }));
  return (
    <section
      aria-label="Fases da rodada"
      className="flex flex-col gap-3 rounded-md border border-line bg-sunken/50 p-3"
    >
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {ORDEM2_COMBAT_PHASES.map((entry, index) => (
          <li
            key={entry.key}
            aria-current={index === phase ? 'step' : undefined}
            className={cx(
              'rounded-md border px-3 py-2 text-sm',
              index === phase
                ? 'border-wine-400/70 bg-wine-900/40 text-fg'
                : 'border-line text-fg-muted',
            )}
          >
            <p className="font-medium">{entry.label}</p>
            <p className="text-xs">{entry.text}</p>
          </li>
        ))}
      </ol>
      {fear.length ? (
        <ul className="flex flex-wrap gap-2" aria-label="Dado de Pavor dos agentes">
          {fear.map((entry) => (
            <li
              key={entry.name}
              className={cx(
                'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs',
                entry.die ? 'border-ember-400/50 text-ember-300' : 'border-line text-fg-muted',
              )}
            >
              <Skull className="h-3.5 w-3.5" aria-hidden="true" />
              {entry.name}: {entry.die ? `pavor d${entry.die}` : 'sem pavor'}
            </li>
          ))}
        </ul>
      ) : null}
      {canManage && onAdvance ? (
        <div>
          <Button size="sm" loading={busy} onClick={() => onAdvance(ordem2NextPhase(round, phase))}>
            {phase >= ORDEM2_COMBAT_PHASES.length - 1 ? 'Nova rodada (fase geral)' : 'Próxima fase'}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
