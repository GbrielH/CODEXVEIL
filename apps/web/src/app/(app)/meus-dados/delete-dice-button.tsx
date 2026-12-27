'use client';

import { CAMPAIGN_MEDIA_BUCKET, deleteDice } from '@codexveil/database';
import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useToast } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/use-confirm';
import { failureMessage } from '@/lib/client-errors';
import { routes } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

/** Apaga um dado da coleção (os personagens que o usavam voltam ao dado padrão). */
export function DeleteDiceButton({
  id,
  name,
  image,
}: {
  id: string;
  name: string;
  image: string | null;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  return (
    <>
      {confirmDialog}
      <button
        type="button"
        disabled={busy}
        aria-label={`Apagar o dado ${name}`}
        title="Apagar"
        onClick={async () => {
          const ok = await confirm({
            title: 'Apagar o dado?',
            description: `"${name}" sai da coleção. Os personagens que o usam voltam ao dado padrão.`,
            confirmLabel: 'Apagar',
          });
          if (!ok) return;
          setBusy(true);
          const client = getSupabaseBrowserClient();
          try {
            await deleteDice(client, id);
            if (image) await client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([image]);
            router.replace(routes.myDice);
            router.refresh();
          } catch (cause) {
            toast({ tone: 'danger', title: failureMessage(cause, 'O dado não foi apagado.') });
          } finally {
            setBusy(false);
          }
        }}
        className="flex h-11 w-11 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-ember-300"
      >
        <Trash2 className="h-5 w-5" aria-hidden="true" />
      </button>
    </>
  );
}
