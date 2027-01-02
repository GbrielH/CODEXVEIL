'use client';

import { setCampaignAura } from '@codexveil/database';
import {
  aurasForSystem,
  CAMPAIGN_AURA_NONE,
  campaignAuraFor,
  type CampaignAuraChoice,
} from '@codexveil/ui';
import { Check } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Card, CardHeader } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { cx } from '@/lib/cx';
import { failureMessage } from '@/lib/client-errors';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { CampaignAura } from './campaign-aura';
import { CampaignCover } from './campaign-cover';

/** Escolha da aura do cartão: só o mestre vê esta seção (página de Configurações). */
export function CampaignAuraCard({
  campaignId,
  name,
  systemId,
  aura,
  coverUrl,
  disabled,
}: {
  campaignId: string;
  name: string;
  systemId: string;
  aura: string | null;
  coverUrl: string | null;
  disabled: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [chosen, setChosen] = useState<CampaignAuraChoice>(
    // Sem escolha gravada, a marcada é a do sistema: é ela que aparece na campanha.
    campaignAuraFor(aura, systemId)?.id ?? CAMPAIGN_AURA_NONE,
  );
  const [busy, setBusy] = useState(false);
  const choose = async (next: CampaignAuraChoice) => {
    if (busy || next === chosen) return;
    const before = chosen;
    setChosen(next);
    setBusy(true);
    try {
      await setCampaignAura(getSupabaseBrowserClient(), campaignId, next);
      toast({
        tone: 'success',
        title: next === CAMPAIGN_AURA_NONE ? 'Efeito retirado.' : 'Aura da campanha trocada.',
      });
      router.refresh();
    } catch (cause) {
      setChosen(before);
      toast({ tone: 'danger', title: failureMessage(cause, 'A aura não foi salva.') });
    } finally {
      setBusy(false);
    }
  };
  const options = [
    ...aurasForSystem(systemId),
    {
      id: CAMPAIGN_AURA_NONE,
      name: 'Sem efeito',
      description: 'Só a capa, parada.',
      systemId: '',
    } as const,
  ];
  const cover = (
    <CampaignCover
      url={coverUrl}
      name={name}
      systemId={systemId}
      className="absolute inset-0 -z-20 h-full w-full"
    />
  );
  return (
    <Card>
      <CardHeader
        title="Aura da campanha"
        description="Aura é um efeito animado no cartão e no topo da campanha, visto por todos. Cada sistema já vem com a sua. Toque numa para trocar na hora. Quem desligou os efeitos no Perfil vê tudo parado."
      />
      <div
        className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3"
        role="radiogroup"
        aria-label="Aura da campanha"
      >
        {options.map((option) => {
          const active = chosen === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled || busy}
              onClick={() => void choose(option.id)}
              className={cx(
                'flex min-w-0 flex-col overflow-hidden rounded-lg border bg-sunken text-left',
                'whitespace-normal transition-colors disabled:opacity-60',
                active ? 'border-wine-400' : 'border-line hover:border-line-strong',
              )}
            >
              <span
                aria-hidden="true"
                className="relative isolate block h-24 w-full shrink-0 overflow-hidden"
              >
                {cover}
                <CampaignAura aura={option.id} systemId={systemId} cover={cover} />
              </span>
              <span className="flex w-full min-w-0 flex-col gap-1 p-3 [overflow-wrap:anywhere]">
                <span className="flex items-start gap-1.5 text-sm font-medium text-fg">
                  {active ? <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> : null}
                  <span className="min-w-0">{option.name}</span>
                </span>
                {option.systemId === systemId ? (
                  <span className="text-xs text-fg-accent">Padrão do seu sistema</span>
                ) : null}
                <span className="text-xs leading-relaxed text-fg-secondary">
                  {option.description}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
