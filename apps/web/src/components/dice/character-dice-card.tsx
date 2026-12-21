'use client';

import {
  getMyCampaignDice,
  listMyDice,
  setCharacterDice,
  setMyCampaignDice,
  signedMediaUrls,
  type SavedDice,
} from '@codexveil/database';
import { Dices } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Card, CardHeader } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { cx } from '@/lib/cx';
import { failureMessage } from '@/lib/client-errors';
import { routes } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { forgetCharacterLook } from './dice-look';
import { SkinPrompt } from './skin-prompt';

/** Miniatura de um dado salvo: a face desenhada sobre a cor do dado. */
export function DiceSwatch({
  color,
  imageUrl,
  className,
}: {
  color: string | null;
  imageUrl: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cx('block h-10 w-10 rounded-lg bg-cover bg-center ring-1 ring-line', className)}
      style={{
        backgroundColor: color ?? '#6b1d2a',
        backgroundImage: imageUrl ? `url(${imageUrl})` : undefined,
      }}
    />
  );
}

type DiceTarget = { characterId: string } | { campaignId: string };

/** Escolha de um dos dados salvos do dono, para um personagem ou para o mestre numa campanha. */
function DiceChoice({
  target,
  label,
  saved,
  disabled = false,
}: {
  target: DiceTarget;
  label: string;
  /** Avisos depois de gravar: com um dado escolhido e de volta ao padrão. */
  saved: { chosen: string; standard: string };
  disabled?: boolean;
}) {
  const characterId = 'characterId' in target ? target.characterId : null;
  const campaignId = 'campaignId' in target ? target.campaignId : null;
  const { toast } = useToast();
  const [dice, setDice] = useState<SavedDice[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [current, setCurrent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const client = getSupabaseBrowserClient();
    void (async () => {
      const { data: auth } = await client.auth.getUser();
      if (!auth.user) return;
      const [list, chosen] = await Promise.all([
        listMyDice(client, auth.user.id),
        characterId
          ? client
              .from('characters')
              .select('dice_id')
              .eq('id', characterId)
              .maybeSingle()
              .then(({ data }) => data?.dice_id ?? null)
          : getMyCampaignDice(client, campaignId!, auth.user.id),
      ]);
      const signed = await signedMediaUrls(
        client,
        list.map((entry) => entry.look.image),
      );
      if (!active) return;
      setDice(list);
      setUrls(signed);
      setCurrent(chosen);
    })().catch(() => {
      if (active) setDice([]);
    });
    return () => {
      active = false;
    };
  }, [characterId, campaignId]);

  const choose = async (id: string | null) => {
    const previous = current;
    setCurrent(id);
    setBusy(true);
    try {
      if (characterId) {
        await setCharacterDice(getSupabaseBrowserClient(), characterId, id);
        forgetCharacterLook(characterId);
      } else await setMyCampaignDice(getSupabaseBrowserClient(), campaignId!, id);
      toast({
        tone: 'success',
        title: id ? saved.chosen : saved.standard,
      });
    } catch (error) {
      setCurrent(previous);
      toast({
        tone: 'danger',
        title: 'O dado não foi vinculado',
        description: failureMessage(error, 'Tente de novo.'),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {dice === null ? (
        <p className="text-sm text-fg-muted">Carregando seus dados…</p>
      ) : (
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
          <button
            type="button"
            role="radio"
            aria-checked={current === null}
            disabled={busy || disabled}
            onClick={() => void choose(null)}
            className={cx(
              'flex items-center gap-2 rounded-lg border p-2 pr-3 text-sm transition-colors',
              current === null
                ? 'border-fg-brand bg-hover text-fg'
                : 'border-line text-fg-secondary hover:bg-hover',
            )}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sunken text-fg-muted ring-1 ring-line">
              <Dices className="h-5 w-5" aria-hidden="true" />
            </span>
            Meu dado padrão
          </button>
          {dice.map((entry) => (
            <button
              key={entry.id}
              type="button"
              role="radio"
              aria-checked={current === entry.id}
              disabled={busy || disabled}
              onClick={() => void choose(entry.id)}
              className={cx(
                'flex items-center gap-2 rounded-lg border p-2 pr-3 text-sm transition-colors',
                current === entry.id
                  ? 'border-fg-brand bg-hover text-fg'
                  : 'border-line text-fg-secondary hover:bg-hover',
              )}
            >
              <DiceSwatch
                color={entry.look.color}
                imageUrl={entry.look.image ? (urls[entry.look.image] ?? null) : null}
              />
              {entry.name}
            </button>
          ))}
        </div>
      )}
      {dice?.length === 0 ? (
        <p className="mt-2 text-xs text-fg-muted">
          Você ainda não salvou dados na coleção.{' '}
          <Link href={routes.myDice} className="text-fg-accent underline-offset-4 hover:underline">
            Criar em Meus dados
          </Link>
          .
        </p>
      ) : null}
    </>
  );
}

/**
 * Dado do personagem: o dono escolhe um dos dados salvos em "Meus dados" (a mesa desenha as
 * rolagens desse personagem com ele) e tem um prompt para gerar uma skin que combine com o
 * personagem.
 */
export function CharacterDiceCard({
  characterId,
  characterSummary,
}: {
  characterId: string;
  /** Quem é o personagem, em texto (entra no prompt da skin). */
  characterSummary: string;
}) {
  return (
    <Card>
      <CardHeader
        icon={<Dices className="h-5 w-5" aria-hidden="true" />}
        title="Dado do personagem"
        description="Escolha um dos seus dados salvos: as rolagens deste personagem aparecem com ele para toda a mesa."
      />
      <DiceChoice
        target={{ characterId }}
        label="Dado do personagem"
        saved={{
          chosen: 'Dado vinculado ao personagem.',
          standard: 'Personagem usa o seu dado padrão.',
        }}
      />
      <details className="mt-4 rounded-lg border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium text-fg">
          Prompt para criar a textura do dado deste personagem
        </summary>
        <div className="mt-3">
          <SkinPrompt context={characterSummary} />
        </div>
      </details>
    </Card>
  );
}

/** Dado do mestre: o que aparece nas rolagens dele nesta campanha (Configurações da campanha). */
export function GmDiceCard({ campaignId, disabled }: { campaignId: string; disabled: boolean }) {
  return (
    <Card>
      <CardHeader
        icon={<Dices className="h-5 w-5" aria-hidden="true" />}
        title="Dado do mestre"
        description="O dado que a mesa vê quando você rola nesta campanha, no lugar do seu padrão. Rolagem feita pela ficha de um personagem usa o dado escolhido nessa ficha, se houver."
      />
      <DiceChoice
        target={{ campaignId }}
        label="Dado do mestre"
        saved={{
          chosen: 'Pronto: suas rolagens nesta campanha usam este dado.',
          standard: 'Suas rolagens aqui voltaram ao seu dado padrão.',
        }}
        disabled={disabled}
      />
    </Card>
  );
}
