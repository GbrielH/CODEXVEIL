import { getCamp } from '@codexveil/database';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CampPanel } from '@/components/som-das-seis/camp-panel';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Acampamento' };

export default async function CampPage({ params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  const { campaign, user } = await loadCampaignOrNotFound(campaignId);
  if (campaign.systemId !== 'som-das-seis') notFound();

  const camp = await getCamp(await createSupabaseServerClient(), campaign.id, user.id);
  if (!camp) notFound();
  return <CampPanel key={campaign.id} camp={camp} />;
}
