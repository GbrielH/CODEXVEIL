'use client';

import { releaseNpcSheet, setCreatureVisibility } from '@codexveil/database';
import { Eye, EyeOff } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

/**
 * Liberar (ou ocultar) um NPC de ficha completa na Biblioteca dos jogadores. Liberar cria o cartão
 * público (nome e linha curta); a ficha, com Humanidade, segredos e números, continua só do mestre.
 */
export function NpcSheetRelease({
  campaignId,
  characterId,
  name,
  subtitle,
  creatureId,
  released,
}: {
  campaignId: string;
  characterId: string;
  name: string;
  subtitle: string;
  creatureId: string | null;
  released: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  const toggle = async () => {
    const client = getSupabaseBrowserClient();
    setBusy(true);
    try {
      if (released && creatureId) await setCreatureVisibility(client, creatureId, 'gm');
      else await releaseNpcSheet(client, campaignId, { characterId, name, subtitle });
      toast({
        tone: 'success',
        title: released
          ? `${name} foi ocultado dos jogadores.`
          : `${name} foi liberado: aparece na Biblioteca dos jogadores (só nome e descrição).`,
      });
      router.refresh();
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'A visibilidade não mudou',
        description: failureMessage(error, 'Tente novamente.'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      size="sm"
      variant={released ? 'ghost' : 'secondary'}
      loading={busy}
      icon={
        released ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )
      }
      aria-label={`${released ? 'Ocultar' : 'Liberar'} ${name} ${released ? 'dos' : 'aos'} jogadores`}
      onClick={() => void toggle()}
    >
      {released ? 'Ocultar' : 'Liberar'}
    </Button>
  );
}
