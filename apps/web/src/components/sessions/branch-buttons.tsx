'use client';

import {
  MAX_BRANCH_BUTTONS,
  MAX_BRANCH_LABEL,
  parseBranchTarget,
  type BranchButton,
} from '@codexveil/domain';
import { CornerDownRight, GitBranch, Plus, Undo2, X } from 'lucide-react';
import type { Route } from 'next';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { branchHref, focusBlock, type BranchOption } from '@/lib/branches';
import {
  openBoard,
  popStep,
  pushStep,
  stepHref,
  useBranchDepth,
  type BranchOrigin,
} from '@/lib/branch-history';
import { cx } from '@/lib/cx';

/**
 * Botões de ramificação de um bloco ("aceitaram" → cartão X). Só o mestre vê: levam direto ao
 * destino e não liberam nada aos jogadores.
 */
export function BranchButtons({
  campaignId,
  sessionId,
  buttons,
  from,
  className,
}: {
  campaignId: string;
  sessionId: string;
  buttons: readonly BranchButton[];
  /** Onde os botões estão: é para lá que "Voltar" leva. */
  from: BranchOrigin;
  className?: string;
}) {
  const router = useRouter();
  if (buttons.length === 0) return null;
  const go = (target: string) => {
    const to = parseBranchTarget(target);
    if (!to) return;
    const board = openBoard();
    const step = {
      from,
      page: `${window.location.pathname}${window.location.search}`,
      view: from.kind === 'cartao' && board?.boardId === from.boardId ? board.view() : null,
    };
    const here =
      to.kind === 'bloco'
        ? focusBlock(to.blockId)
        : board?.boardId === to.boardId && board.show(to.itemId);
    const href = here ? null : branchHref(campaignId, sessionId, target);
    if (!here && !href) return;
    pushStep(sessionId, step);
    if (href) router.push(href);
  };
  return (
    <div
      className={cx('flex flex-wrap items-center gap-1.5', className)}
      role="group"
      aria-label="Ramificações (só você vê)"
    >
      {buttons.map((button) => (
        <button
          key={button.id}
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            go(button.target);
          }}
          title="Ir para o cartão desta escolha (não libera nada aos jogadores)"
          className="inline-flex items-center gap-1 rounded-full border border-fg-brand/60 bg-raised px-3 py-1 text-xs font-semibold text-fg-accent shadow hover:bg-hover"
        >
          <CornerDownRight className="h-3.5 w-3.5" aria-hidden="true" />
          {button.label}
        </button>
      ))}
    </div>
  );
}

/** Desfaz o último pulo de ramificação. Some quando não há para onde voltar. */
export function BranchBack({ sessionId, className }: { sessionId: string; className?: string }) {
  const router = useRouter();
  const depth = useBranchDepth(sessionId);
  if (depth === 0) return null;
  const back = () => {
    const step = popStep(sessionId);
    if (!step) return;
    const { from, view } = step;
    const board = openBoard();
    if (
      from.kind === 'bloco'
        ? focusBlock(from.blockId)
        : board?.boardId === from.boardId && board.show(from.itemId, view)
    )
      return;
    router.push(stepHref(step) as Route);
  };
  return (
    <button
      type="button"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={back}
      title="Voltar para onde você estava antes da ramificação"
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full border border-fg-brand/60 bg-raised px-3 py-1.5 text-sm font-semibold text-fg-accent shadow-lg hover:bg-hover',
        className,
      )}
    >
      <Undo2 className="h-4 w-4" aria-hidden="true" />
      Voltar{depth > 1 ? ` (${depth})` : ''}
    </button>
  );
}

/** Cria, edita e remove os botões de um bloco: rótulo livre e destino escolhido na lista. */
export function BranchEditor({
  buttons,
  options,
  onChange,
}: {
  /** Pode conter botões ainda sem rótulo ou destino (só os completos são gravados). */
  buttons: readonly BranchButton[];
  options: readonly BranchOption[];
  onChange: (next: BranchButton[]) => void;
}) {
  const groups = [...new Set(options.map((option) => option.group))];
  const known = new Set(options.map((option) => option.target));
  const patch = (id: string, values: Partial<BranchButton>) =>
    onChange(buttons.map((button) => (button.id === id ? { ...button, ...values } : button)));
  return (
    <div className="flex flex-col gap-2 rounded-md border border-dashed border-line p-3">
      <p className="flex items-center gap-1.5 text-xs text-fg-muted">
        <GitBranch className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        Botões de ramificação: dê um nome à escolha dos jogadores (“aceitaram”, “perderam”) e diga
        para qual cartão ela leva você. Só você vê, e clicar não libera nada.
      </p>
      {buttons.map((button) => (
        <div key={button.id} className="flex flex-wrap items-center gap-2">
          <input
            aria-label="Texto do botão"
            value={button.label}
            maxLength={MAX_BRANCH_LABEL}
            placeholder="Ex.: Aceitaram"
            onChange={(event) => patch(button.id, { label: event.target.value })}
            className="h-9 w-40 min-w-0 flex-1 rounded-md border border-line-strong bg-sunken px-3 text-sm text-fg sm:flex-none"
          />
          <span className="text-xs text-fg-muted">leva para</span>
          <Select
            size="sm"
            aria-label={`Destino do botão ${button.label || 'novo'}`}
            value={button.target}
            onChange={(event) => patch(button.id, { target: event.target.value })}
            className="min-w-56 flex-1"
          >
            <option value="">Escolha o cartão…</option>
            {button.target && !known.has(button.target) ? (
              <option value={button.target}>Destino que não existe mais</option>
            ) : null}
            {groups.map((group) => (
              <optgroup key={group} label={group}>
                {options
                  .filter((option) => option.group === group)
                  .map((option) => (
                    <option key={option.target} value={option.target}>
                      {option.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </Select>
          <Button
            size="icon"
            variant="ghost"
            aria-label={`Remover o botão ${button.label || 'novo'}`}
            onClick={() => onChange(buttons.filter((entry) => entry.id !== button.id))}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      ))}
      <Button
        size="sm"
        variant="ghost"
        className="self-start"
        disabled={buttons.length >= MAX_BRANCH_BUTTONS}
        icon={<Plus className="h-4 w-4" aria-hidden="true" />}
        onClick={() => onChange([...buttons, { id: crypto.randomUUID(), label: '', target: '' }])}
      >
        Botão de ramificação
      </Button>
    </div>
  );
}
