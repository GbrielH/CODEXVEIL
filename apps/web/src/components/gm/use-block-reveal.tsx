'use client';

import { publishSession, setCreatureVisibility, updateSessionBlock } from '@codexveil/database';
import type { SharedVisibility } from '@codexveil/domain';
import { useState, type ReactNode } from 'react';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/use-confirm';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

export interface RevealTarget {
  id: string;
  visibility: SharedVisibility;
  /** Marcado "Para liberar na mesa" no roteiro; o resto pede confirmação para liberar. */
  marked?: boolean;
  /** NPC ou criatura da Biblioteca citada no trecho: liberar o trecho libera o registro também. */
  creatureId?: string;
  /** O que o trecho é e o começo dele: a confirmação mostra exatamente o que vai aparecer. */
  label?: string;
  preview?: string;
  imageUrl?: string | null;
}

/**
 * Liberar e ocultar trechos do roteiro (aba Jogo e aba Sessão): o trecho não marcado e o que ainda
 * vai publicar a sessão pedem confirmação, o primeiro liberado publica a sessão e o NPC citado entra na Biblioteca dos
 * jogadores. `onChange` recebe a visibilidade nova depois que o banco aceitou.
 */
export function useBlockReveal({
  sessionId,
  isPublished,
  onChange,
}: {
  sessionId: string;
  isPublished: boolean;
  onChange: (blockId: string, visibility: SharedVisibility) => void;
}): {
  toggle: (block: RevealTarget) => Promise<void>;
  busy: string | null;
  dialog: ReactNode;
} {
  const { toast } = useToast();
  const [published, setPublished] = useState(isPublished);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, dialog] = useConfirm();

  const toggle = async (block: RevealTarget) => {
    const next: SharedVisibility = block.visibility === 'gm' ? 'members' : 'gm';
    if (
      next === 'members' &&
      (block.marked === false || !published) &&
      !(await confirm({
        title:
          block.marked === false
            ? 'Liberar um trecho não marcado?'
            : 'Liberar e publicar a sessão?',
        description: (
          <div className="flex flex-col gap-3">
            <div>
              <p>Os jogadores vão ver agora, na aba Sessão:</p>
              <blockquote className="mt-1 max-h-48 overflow-y-auto rounded-md border border-line bg-sunken/50 p-3 text-fg">
                {block.label ? (
                  <strong className="block text-xs text-fg-muted">{block.label}</strong>
                ) : null}
                {block.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- URL assinada temporária.
                  <img src={block.imageUrl} alt="" className="mb-1 max-h-32 rounded" />
                ) : null}
                <span className="break-words whitespace-pre-wrap">
                  {block.preview || (block.imageUrl ? '' : 'Trecho sem texto')}
                </span>
              </blockquote>
            </div>
            {block.creatureId ? <p>A pessoa citada também entra na Biblioteca deles.</p> : null}
            {block.marked === false ? (
              <p>Você não marcou este trecho com “Para liberar na mesa”: ele era só seu.</p>
            ) : null}
            {published ? null : (
              <p>É o primeiro trecho: o nome desta sessão também passa a aparecer para eles.</p>
            )}
          </div>
        ),
        confirmLabel: 'Liberar para os jogadores',
        tone: 'primary',
      }))
    )
      return;
    setBusy(block.id);
    try {
      const client = getSupabaseBrowserClient();
      await updateSessionBlock(client, block.id, { visibility: next });
      // Os jogadores só enxergam sessões publicadas: o primeiro trecho liberado publica a sessão.
      if (next === 'members' && !published) {
        await publishSession(client, sessionId);
        setPublished(true);
      }
      onChange(block.id, next);
      // NPC/inimigo citado no trecho entra na Biblioteca dos jogadores junto (ocultar o trecho
      // não o esconde de novo: o que já foi visto continua na Biblioteca).
      let inLibrary = false;
      if (next === 'members' && block.creatureId) {
        try {
          await setCreatureVisibility(client, block.creatureId, 'members');
          inLibrary = true;
        } catch {
          // Sem permissão ou registro apagado: o trecho já foi liberado; a Biblioteca fica como estava.
        }
      }
      toast({
        tone: 'success',
        title: next === 'members' ? 'Liberado para os jogadores.' : 'Ocultado dos jogadores.',
        ...(inLibrary
          ? { description: 'O registro citado também apareceu na Biblioteca deles.' }
          : {}),
      });
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'Não foi possível mudar o trecho',
        description: failureMessage(error, 'Tente novamente.'),
      });
    } finally {
      setBusy(null);
    }
  };

  return { toggle, busy, dialog };
}
