'use client';

import {
  changeLibraryBatch,
  libraryBatch,
  libraryBatchMessage,
  libraryShareHint,
  libraryShareLabel,
  libraryShareStatus,
  type LibraryShare,
} from '@codexveil/database';
import { Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useOptimistic, useRef, useTransition } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/use-confirm';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

import { useContactRelease } from './contact-release';

export function useQuickShare(campaignId: string) {
  const contact = useContactRelease(campaignId);
  const router = useRouter();
  const { toast } = useToast();
  const [confirm, dialog] = useConfirm();
  const lock = useRef(false);
  const [busy, start] = useTransition();
  const [pending, setPending] = useOptimistic<Record<string, boolean>>({});

  const change = async (shares: LibraryShare[], visible: boolean, batch: boolean) => {
    if (busy || lock.current || !shares.length) return;
    lock.current = true;
    if (batch) {
      const accepted = await confirm({
        title: visible ? 'Mostrar todas?' : 'Esconder todas?',
        description: libraryBatchMessage(shares, visible),
        confirmLabel: visible ? 'Mostrar todas' : 'Esconder todas',
        tone: visible ? 'primary' : 'danger',
      });
      if (!accepted) {
        lock.current = false;
        return;
      }
    }
    start(async () => {
      setPending(Object.fromEntries(shares.map((share) => [share.id, visible])));
      try {
        const { saved, failures } = await changeLibraryBatch(
          getSupabaseBrowserClient(),
          campaignId,
          shares,
          visible,
        );
        if (failures.length) {
          toast({
            tone: 'danger',
            title:
              shares.length === 1
                ? 'A visibilidade não mudou'
                : `${Object.keys(saved).length} de ${shares.length} cartões atualizados`,
            description: failureMessage(
              failures[0],
              'Confira a imagem e o público em Revelações e tente novamente.',
            ),
          });
        }
        start(() => router.refresh());
      } catch (error) {
        toast({
          tone: 'danger',
          title: 'A visibilidade não mudou',
          description: failureMessage(error, 'Tente novamente.'),
        });
      } finally {
        lock.current = false;
      }
    });
  };

  const control = (share: LibraryShare | undefined, name: string) => {
    if (!share) return null;
    const visible = pending[share.id] ?? share.visible;
    const blocked = !visible && 'edited' in share && share.edited;
    const Icon = visible ? Eye : EyeOff;
    return (
      <div className="relative flex w-full min-w-0 flex-col gap-2 px-3 pb-3">
        <div aria-live="polite">
          <Badge tone={visible ? 'success' : 'warning'}>{libraryShareStatus(share, visible)}</Badge>
        </div>
        <p className="text-xs text-fg-secondary">{libraryShareHint(share)}</p>
        <Button
          type="button"
          variant={visible ? 'ghost' : 'secondary'}
          className="min-h-11 w-full whitespace-normal"
          disabled={busy || blocked}
          aria-label={`${libraryShareLabel(visible)} — ${name}`}
          icon={<Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void change([share], !visible, false);
          }}
        >
          {libraryShareLabel(visible)}
        </Button>
        {contact(share)}
      </div>
    );
  };

  const batch = (shares: (LibraryShare | undefined)[]) => {
    const show = libraryBatch(shares, true);
    const hide = libraryBatch(shares, false);
    if (show.length + hide.length < 2) return null;
    return (
      <div className="flex flex-wrap gap-2">
        {show.length ? (
          <Button
            variant="secondary"
            className="min-h-11"
            disabled={busy}
            onClick={() => void change(show, true, true)}
          >
            Mostrar todas ({show.length})
          </Button>
        ) : null}
        {hide.length ? (
          <Button
            variant="ghost"
            className="min-h-11"
            disabled={busy}
            onClick={() => void change(hide, false, true)}
          >
            Esconder todas ({hide.length})
          </Button>
        ) : null}
      </div>
    );
  };

  return { control, batch, dialog };
}
