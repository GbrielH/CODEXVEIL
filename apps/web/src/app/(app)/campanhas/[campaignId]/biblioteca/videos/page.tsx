import { listSessions } from '@codexveil/database';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LibraryNav } from '@/components/library/library-nav';
import { VideoLibrary } from '@/components/videos/video-library';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Vídeos da campanha' };

/** Todos os vídeos (cutscenes) da campanha. Só o mestre. */
export default async function VideosPage({
  params,
}: PageProps<'/campanhas/[campaignId]/biblioteca/videos'>) {
  const { campaignId } = await params;
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  if (campaign.role !== 'gm') notFound();
  const sessions = await listSessions(await createSupabaseServerClient(), campaign.id);
  return (
    <section aria-label="Vídeos da campanha" className="flex flex-col gap-4">
      <LibraryNav campaignId={campaign.id} active="videos" isGm systemId={campaign.systemId} />
      <VideoLibrary
        campaignId={campaign.id}
        sessions={sessions.map(({ id, number, title }) => ({ id, number, title }))}
        canManage={campaign.status === 'active'}
      />
    </section>
  );
}
