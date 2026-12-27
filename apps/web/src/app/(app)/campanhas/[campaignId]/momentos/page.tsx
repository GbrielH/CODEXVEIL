import { callsEnabled } from '@/lib/env';
import { notFound } from 'next/navigation';
import {
  listCampaignCharacters,
  listCampaignHighlights,
  signedMediaUrls,
} from '@codexveil/database';
import { Sparkles } from 'lucide-react';
import type { Metadata } from 'next';
import { CampaignHighlights } from '@/components/call/session-highlights';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Melhores Momentos' };

/** Galeria da campanha: os melhores momentos de todas as sessões. */
export default async function CampaignMomentsPage({
  params,
}: PageProps<'/campanhas/[campaignId]/momentos'>) {
  if (!callsEnabled()) notFound();
  const { campaignId } = await params;
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  const supabase = await createSupabaseServerClient();
  const [highlights, party] = await Promise.all([
    listCampaignHighlights(supabase, campaign.id).catch(() => null),
    listCampaignCharacters(supabase, campaign.id).catch(() => []),
  ]);
  if (!highlights)
    return (
      <ErrorState
        title="Os momentos não carregaram"
        description="Nada foi apagado. Atualize a página para tentar de novo."
      />
    );
  const urls = await signedMediaUrls(supabase, [
    ...highlights.map((highlight) => highlight.imagePath),
    ...party.map((character) => character.portraitPath),
  ]);
  if (!highlights.length)
    return (
      <EmptyState
        icon={<Sparkles className="h-8 w-8" aria-hidden="true" />}
        title="Nenhum momento ainda"
        description={
          campaign.role === 'gm'
            ? 'São as melhores falas e cenas de cada sessão. Para criar: jogue pela Call com a transcrição ligada, abra a sessão na aba Sessão e gere os melhores momentos.'
            : 'São as melhores falas e cenas de cada sessão. Aparecem aqui quando o mestre gerar os de uma sessão jogada pela Call.'
        }
      />
    );
  return (
    <CampaignHighlights
      campaignId={campaign.id}
      highlights={highlights.map((highlight) => ({
        ...highlight,
        imageUrl: highlight.imagePath ? (urls[highlight.imagePath] ?? null) : null,
      }))}
      characters={party.map((character) => ({
        id: character.id,
        name: character.name,
        portraitUrl: character.portraitPath ? (urls[character.portraitPath] ?? null) : null,
      }))}
    />
  );
}
