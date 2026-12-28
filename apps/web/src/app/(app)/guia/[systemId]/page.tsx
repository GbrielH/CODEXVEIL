import { getSystem, isSystemId } from '@codexveil/rpg-systems';
import { SYSTEM_QUICK_GUIDES } from '@codexveil/rpg-systems/guides';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SystemGuideView } from '@/components/guide/system-guide-view';
import { requireSessionUser } from '@/lib/auth';
import { routes } from '@/lib/routes';

export const metadata: Metadata = { title: 'Guia do sistema' };

export default async function SystemGuidePage({
  params,
  searchParams,
}: PageProps<'/guia/[systemId]'>) {
  const [{ systemId }, query] = await Promise.all([params, searchParams]);
  if (!isSystemId(systemId)) notFound();
  await requireSessionUser(`${routes.guides}/${systemId}`);
  return (
    <div className="flex flex-col gap-4">
      <Link
        href={routes.guides}
        className="inline-flex min-h-11 items-center text-sm text-fg-accent underline-offset-4 hover:underline"
      >
        Todos os sistemas
      </Link>
      <SystemGuideView
        guide={SYSTEM_QUICK_GUIDES[systemId]}
        systemName={getSystem(systemId).name}
        initial={typeof query.tema === 'string' ? query.tema : undefined}
      />
    </div>
  );
}
