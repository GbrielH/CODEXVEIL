import type { Route } from 'next';
import { redirect } from 'next/navigation';
import { campaignPath } from '@/lib/routes';

/** A Mesa do mestre agora faz parte da aba Jogo (organização C): o endereço antigo leva para lá. */
export default async function GmTablePage({ params }: PageProps<'/campanhas/[campaignId]/mesa'>) {
  const { campaignId } = await params;
  redirect(campaignPath(campaignId, '/jogo') as Route);
}
