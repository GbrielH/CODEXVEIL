'use client';

import {
  CAMPAIGN_MEDIA_BUCKET,
  characterPortraitPath,
  setCharacterPortrait,
} from '@codexveil/database';
import { IMAGE_EXTENSIONS } from '@codexveil/validation';
import { ImageUp, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useId, useRef, useState } from 'react';
import { Portrait } from '@/components/characters/portrait';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/client-errors';
import { prepareImage } from '@/lib/images';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

/**
 * Retrato do personagem (a imagem da ficha, não a do grid). Comum às fichas de todos os sistemas;
 * `version` é a versão da ficha aberta na tela (se ela mudou em outro lugar, a troca avisa em vez de
 * gravar) e `onVersion` recebe a nova depois de gravar. Com `save`, o mesmo cartão guarda
 * outra imagem da pasta do personagem (ex.: a foto da montaria, gravada na ficha).
 */
export function PortraitCard({
  characterId,
  name,
  portraitPath,
  portraitUrl,
  version,
  onVersion,
  save,
  title = 'Retrato',
  description = 'A imagem da ficha. Visível para quem pode ver a ficha. PNG, JPEG ou WebP, até 5 MB.',
  noun = 'retrato',
  filePrefix = '',
}: {
  characterId: string;
  name: string;
  portraitPath: string | null;
  portraitUrl: string | null;
  version?: number | (() => number);
  onVersion?: (version: number) => void;
  /** Grava o caminho (ou `null`) em outro lugar que não o retrato do personagem. */
  save?: (path: string | null) => Promise<void>;
  title?: string;
  description?: string;
  /** Como a imagem é chamada nos botões e avisos ("retrato", "foto da montaria"). */
  noun?: string;
  filePrefix?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const store = async (path: string | null) => {
    if (save) return save(path);
    const saved = await setCharacterPortrait(
      getSupabaseBrowserClient(),
      characterId,
      path,
      typeof version === 'function' ? version() : version,
    );
    onVersion?.(saved);
  };
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);

  const upload = async (original: File) => {
    setError(null);
    setBusy(true);
    const client = getSupabaseBrowserClient();
    try {
      const prepared = await prepareImage(original, 'portrait');
      if (!prepared.ok) {
        setError(prepared.message);
        return;
      }
      const path = characterPortraitPath(
        characterId,
        `${filePrefix}${crypto.randomUUID()}.${IMAGE_EXTENSIONS[prepared.mimeType]}`,
      );
      const { error: uploadError } = await client.storage
        .from(CAMPAIGN_MEDIA_BUCKET)
        .upload(path, prepared.file, { contentType: prepared.mimeType, upsert: false });
      if (uploadError) throw uploadError;
      try {
        await store(path);
      } catch (cause) {
        await client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([path]);
        throw cause;
      }
      if (portraitPath) await client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([portraitPath]);
      toast({ tone: 'success', title: `${Noun}: imagem salva.` });
      router.refresh();
    } catch (cause) {
      setError(failureMessage(cause, 'Não foi possível enviar a imagem.'));
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = async () => {
    if (!portraitPath) return;
    setBusy(true);
    const client = getSupabaseBrowserClient();
    try {
      await store(null);
      await client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([portraitPath]);
      toast({ tone: 'success', title: `${Noun}: imagem removida.` });
      router.refresh();
    } catch (cause) {
      setError(failureMessage(cause, `Não foi possível remover: ${noun}.`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader title={title} description={description} />
      <div className="flex items-center gap-4">
        <Portrait name={name} url={portraitUrl} size="lg" />
        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <Button
            size="sm"
            variant="secondary"
            loading={busy}
            onClick={() => inputRef.current?.click()}
            icon={<ImageUp className="h-4 w-4" aria-hidden="true" />}
          >
            {portraitPath ? `Trocar ${noun}` : `Enviar ${noun}`}
          </Button>
          {portraitPath ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => void remove()}
              icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            >
              Remover
            </Button>
          ) : null}
          {error ? (
            <p className="text-xs font-medium text-danger" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
