import type { Route } from 'next';
import { redirect } from 'next/navigation';
import { boardPath } from '@/lib/routes';

/** Endereço antigo: os quadros têm tela própria em `/quadro`. */
export default async function BoardsRedirect({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/quadros'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  redirect(
    boardPath(
      campaignId,
      typeof query.quadro === 'string' ? { quadro: query.quadro } : {},
    ) as Route,
  );
}
