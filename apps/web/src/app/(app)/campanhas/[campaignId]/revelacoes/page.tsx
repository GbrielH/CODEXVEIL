import type { Route } from 'next';
import { redirect } from 'next/navigation';
import { campaignPath } from '@/lib/routes';

/** As Revelações agora ficam na aba Sessão (seção "Revelações e anexos"). */
export default async function HandoutsPage({ params }: PageProps<'/campanhas/[campaignId]/revelacoes'>) {
  const { campaignId } = await params;
  redirect(`${campaignPath(campaignId, '/sessao')}#revelacoes` as Route);
}
