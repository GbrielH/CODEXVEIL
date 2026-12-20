import type { Route } from 'next';
import { redirect } from 'next/navigation';
import { campaignPath } from '@/lib/routes';

/** "Sessões" e "Sessão" viraram uma aba só: o endereço antigo leva para a aba Sessão. */
export default async function SessionsPage({ params, searchParams }: PageProps<'/campanhas/[campaignId]/sessoes'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const aviso = typeof query.aviso === 'string' ? `?aviso=${encodeURIComponent(query.aviso)}` : '';
  redirect(`${campaignPath(campaignId, '/sessao')}${aviso}` as Route);
}
