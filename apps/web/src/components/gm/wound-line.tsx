'use client';

import { Dices, Skull } from 'lucide-react';
import {
  signed,
  type CpCombatState,
  type CyberpunkStatBlock,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useDice } from '@/components/dice/dice-roller';
import { Badge } from '@/components/ui/badge';

/** Estado, penalidade e movimento de agora, com a origem de cada número. */
export function WoundLine({ status }: { status: CpCombatState }) {
  if (!status.parts.length && !status.move.reduced) return null;
  return (
    <p className="mt-1 flex flex-wrap items-center gap-1 text-xs">
      {status.parts.map((part) => (
        <Badge key={part.label} tone="danger">
          {part.label}: {signed(part.value)} em tudo
        </Badge>
      ))}
      {status.move.reduced ? (
        <Badge tone="warning">
          Movimento {status.move.move} ({status.move.meters} m)
        </Badge>
      ) : null}
    </p>
  );
}

/** Lembrete no início do turno de quem está com menos de 1 PV. */
export function DeathSaveNote({ status, self = false }: { status: CpCombatState; self?: boolean }) {
  const save = status.deathSave;
  if (!save) return null;
  return (
    <p
      role="status"
      className="mt-2 flex items-start gap-2 rounded-md border border-ember-400/60 bg-danger-bg px-3 py-2 text-sm text-fg"
    >
      <Skull className="mt-0.5 h-4 w-4 shrink-0 text-ember-300" aria-hidden="true" />
      <span>
        <strong>Teste de Morte no início do turno</strong>
        {save.target
          ? `: ${self ? 'role' : 'rola'} 1d10${save.penalty ? ` + ${save.penalty}` : ''} e precisa ficar abaixo de ${save.target} (CORPO). `
          : ': rola 1d10 e precisa ficar abaixo do CORPO. '}
        10 no dado sempre falha. Cada dano sofrido assim causa uma Lesão Crítica e deixa o próximo
        teste 1 ponto mais difícil.
        {self ? ' O botão fica na aba Jogo da sua ficha.' : ''}
      </span>
    </p>
  );
}

/** Ataques do inimigo básico, já com o ferimento descontado; o mestre rola em segredo. */
export function EnemyAttacks({
  name,
  block,
  status,
}: {
  name: string;
  block: CyberpunkStatBlock;
  status: CpCombatState;
}) {
  const dice = useDice();
  if (!dice || !block.attacks.length) return null;
  const why = status.parts.map((part) => `${signed(part.value)} ${part.label.toLowerCase()}`);
  const roll = (label: string, value: number) =>
    void dice.roll({
      expression: `1d10${value ? (value > 0 ? `+${value}` : `${value}`) : ''}`,
      label,
      secret: true,
    });
  return (
    <ul className="mt-2 flex flex-col gap-1 text-xs" aria-label={`Ataques de ${name}`}>
      {block.attacks.map((attack, index) => {
        const total = attack.bonus + status.penalty;
        const math = [`base ${attack.bonus}`, ...why].join(', ');
        return (
          <li key={index} className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => roll(`${name}: ${attack.name} (${math})`, total)}
              title={math}
              className="inline-flex items-center gap-1 rounded-md border border-line px-2 py-1 font-medium text-fg hover:bg-hover"
            >
              <Dices className="h-3.5 w-3.5" aria-hidden="true" />
              {attack.name} 1d10 {signed(total)}
            </button>
            {why.length ? <span className="text-fg-muted">({math})</span> : null}
            {/^\d+d\d+/i.test(attack.damage) ? (
              <button
                type="button"
                onClick={() =>
                  void dice.roll({
                    expression: /^\d+d\d+(\s*[+-]\s*\d+)?/i
                      .exec(attack.damage)![0]
                      .replace(/\s+/g, ''),
                    label: `${name}: dano de ${attack.name}`,
                    secret: true,
                  })
                }
                className="rounded-md border border-line px-2 py-1 text-fg-secondary hover:bg-hover"
              >
                Dano {attack.damage}
              </button>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
