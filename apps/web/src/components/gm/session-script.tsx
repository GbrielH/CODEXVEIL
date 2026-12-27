'use client';

import type { BranchButton, SharedVisibility } from '@codexveil/domain';
import { Dices, Eye, EyeOff, Lock, ScrollText } from 'lucide-react';
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { useDice } from '@/components/dice/dice-roller';
import { BranchBack, BranchButtons } from '@/components/sessions/branch-buttons';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { useContextMenu } from '@/components/ui/context-menu';
import type { MenuItem } from '@/components/ui/menu';
import { focusBlock } from '@/lib/branches';
import { cx } from '@/lib/cx';
import type { RevealBlock } from './reveal-panel';
import { useBlockReveal } from './use-block-reveal';

export interface ScriptBlock extends RevealBlock {
  /** Nota do mestre e separador: aparecem no roteiro, mas nunca vão aos jogadores. */
  privateOnly: boolean;
  /** O bloco já desenhado (como no roteiro), vindo do servidor. */
  content: ReactNode;
}

/**
 * Roteiro inteiro da sessão para o mestre, na aba Sessão: todos os blocos em ordem, mesmo com
 * nada liberado. Cada trecho mostra se está oculto ou liberado e libera/oculta ali mesmo, pelo
 * botão ou pelo botão direito (os não marcados "Para liberar na mesa" pedem confirmação).
 */
export function SessionScript({
  campaignId,
  branches,
  sessionId,
  isPublished,
  isActive,
  blocks: initial,
  editHref,
  boardCards,
}: {
  campaignId: string;
  /** Botões que levam a outro cartão, por bloco (só o mestre recebe). */
  branches: Record<string, BranchButton[]>;
  sessionId: string;
  isPublished: boolean;
  isActive: boolean;
  blocks: ScriptBlock[];
  /** Editor do roteiro (quando o mestre pode editar). */
  editHref: string | null;
  /** Cartões no quadro aberto ao lado: eles não são o roteiro, e a mensagem de vazio explica. */
  boardCards?: number;
}) {
  const [blocks, setBlocks] = useState(initial);
  // A página se recarregou (bloco novo, vindo do editor, da API ou de outra pessoa).
  const [source, setSource] = useState(initial);
  if (source !== initial) {
    setSource(initial);
    setBlocks(initial);
  }
  const dice = useDice();
  const [rolls, setRolls] = useState<Record<string, { total: number; passed: boolean | null }>>({});
  const { toggle, busy, dialog } = useBlockReveal({
    sessionId,
    isPublished,
    onChange: (id, visibility: SharedVisibility) =>
      setBlocks((current) =>
        current.map((entry) => (entry.id === id ? { ...entry, visibility } : entry)),
      ),
  });
  const [openMenu, menuElement] = useContextMenu();
  // Veio de um botão de ramificação de outra página: leva ao bloco e o destaca.
  useEffect(() => {
    const id = /^#bloco-(.+)$/.exec(window.location.hash)?.[1];
    if (!id) return;
    const timer = window.setTimeout(() => focusBlock(id), 150);
    return () => window.clearTimeout(timer);
  }, []);

  const rollCheck = async (block: ScriptBlock) => {
    const check = block.check;
    if (!dice || !check?.expression) return;
    const shown = await dice.roll({
      expression: check.expression,
      label: `Teste: ${check.skill || 'sem perícia'}${check.dc !== null ? ` (DT ${check.dc})` : ''}`,
      mode: 'normal',
      secret: true,
    });
    if (!shown) return;
    setRolls((current) => ({
      ...current,
      [block.id]: {
        total: shown.total,
        passed: check.dc === null ? null : shown.total >= check.dc,
      },
    }));
  };

  const menuFor = (event: MouseEvent, block: ScriptBlock) => {
    if (!isActive || block.privateOnly) return;
    const open = block.visibility === 'members';
    const items: MenuItem[] = [
      {
        label: open ? 'Ocultar dos jogadores' : 'Liberar para os jogadores',
        icon: open ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        ),
        onSelect: () => void toggle(block),
      },
    ];
    if (block.check?.expression && dice)
      items.push({
        label: `Rolar ${block.check.expression} em segredo`,
        icon: <Dices className="h-4 w-4" aria-hidden="true" />,
        onSelect: () => void rollCheck(block),
      });
    openMenu(event, items, block.label);
  };

  const releasable = blocks.filter((block) => !block.privateOnly);
  const released = releasable.filter((block) => block.visibility === 'members').length;

  return (
    <Card>
      {dialog}
      {menuElement}
      {/* Com quadro na página, o "Voltar" fica nele. */}
      {boardCards === undefined ? (
        <BranchBack sessionId={sessionId} className="fixed bottom-20 left-4 z-30" />
      ) : null}
      <CardHeader
        icon={<ScrollText className="h-5 w-5" aria-hidden="true" />}
        title="Roteiro da sessão"
        description={
          blocks.length
            ? `O roteiro inteiro, na ordem em que você escreveu. Nada começa liberado: quando os jogadores chegarem num trecho (NPC, lugar, pista), use o botão “Liberar” dele. ${released} de ${releasable.length} trechos liberados.`
            : 'O texto da sessão, escrito em blocos, para ler e liberar aos poucos. É opcional.'
        }
      />
      {blocks.length === 0 ? (
        <p className="text-sm text-fg-muted">
          {boardCards
            ? `Seu quadro está guardado: ${boardCards === 1 ? 'o cartão dele aparece' : `os ${boardCards} cartões dele aparecem`} ao lado e você libera por lá mesmo, clicando no cartão e em “Liberar para os jogadores”. Só este texto da sessão é que ainda não foi escrito.`
            : 'O texto desta sessão ainda está em branco.'}{' '}
          {editHref ? (
            <a href={editHref} className="text-fg-accent underline underline-offset-4">
              Escreva o primeiro bloco
            </a>
          ) : (
            'Peça a quem gerencia a campanha para escrever o roteiro'
          )}{' '}
          e ele aparece aqui, oculto, pronto para liberar.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {blocks.map((block) => {
            const open = block.visibility === 'members';
            const roll = rolls[block.id];
            return (
              <li
                key={block.id}
                onContextMenu={(event) => menuFor(event, block)}
                className={cx(
                  'rounded-lg border p-3 transition-colors',
                  block.privateOnly
                    ? 'border-dashed border-line'
                    : open
                      ? 'border-verdigris-400/50 bg-verdigris-400/5'
                      : 'border-line bg-raised/40',
                )}
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-fg-muted">{block.label}</span>
                  {block.privateOnly ? (
                    <Badge tone="neutral" icon={<Lock className="h-3 w-3" aria-hidden="true" />}>
                      Só você
                    </Badge>
                  ) : open ? (
                    <Badge tone="success" icon={<Eye className="h-3 w-3" aria-hidden="true" />}>
                      Liberado
                    </Badge>
                  ) : (
                    <Badge tone="neutral" icon={<EyeOff className="h-3 w-3" aria-hidden="true" />}>
                      Oculto
                    </Badge>
                  )}
                  {!block.privateOnly && block.marked ? (
                    <Badge tone="parchment">Marcado para a mesa</Badge>
                  ) : null}
                  {roll ? (
                    <span
                      className={cx(
                        'text-xs font-semibold',
                        roll.passed === null
                          ? 'text-fg-secondary'
                          : roll.passed
                            ? 'text-verdigris-300'
                            : 'text-ember-300',
                      )}
                    >
                      Rolou {roll.total}
                      {roll.passed === null ? '' : roll.passed ? ' · passou' : ' · não passou'}
                    </span>
                  ) : null}
                  <span className="ml-auto flex gap-1">
                    {block.check?.expression && dice ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={!isActive}
                        icon={<Dices className="h-4 w-4" aria-hidden="true" />}
                        onClick={() => void rollCheck(block)}
                        title={`Rolar ${block.check.expression} em segredo`}
                      >
                        Rolar
                      </Button>
                    ) : null}
                    {block.privateOnly ? null : (
                      <Button
                        size="sm"
                        variant={open ? 'ghost' : 'secondary'}
                        disabled={!isActive}
                        loading={busy === block.id}
                        icon={
                          open ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )
                        }
                        onClick={() => void toggle(block)}
                      >
                        {open ? 'Ocultar' : block.check ? 'Liberar achado' : 'Liberar'}
                      </Button>
                    )}
                  </span>
                </div>
                <div className={cx(!open && !block.privateOnly && 'opacity-80')}>
                  {block.content}
                </div>
                <BranchButtons
                  campaignId={campaignId}
                  sessionId={sessionId}
                  buttons={branches[block.id] ?? []}
                  from={{ kind: 'bloco', blockId: block.id }}
                  className="mt-3"
                />
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
