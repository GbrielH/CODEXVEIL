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
}

/**
 * Liberar e ocultar trechos do roteiro (aba Jogo e aba Sessão): o trecho não marcado pede
 * confirmação, o primeiro liberado publica a sessão e o NPC citado entra na Biblioteca dos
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
      block.marked === false &&
      !(await confirm({
        title: 'Liberar um trecho não marcado?',
        description:
          'Este trecho não está marcado "Para liberar na mesa": era roteiro só seu. Os jogadores vão vê-lo na aba Sessão assim que você liberar.',
        confirmLabel: 'Liberar mesmo assim',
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
