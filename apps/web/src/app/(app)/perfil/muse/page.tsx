import { listApiAudit, listApiKeys } from '@codexveil/database';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { MuseConnect } from '@/components/muse/muse-connect';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState } from '@/components/ui/states';
import { requireSessionUser } from '@/lib/auth';
import { siteUrl } from '@/lib/env';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Conectar o Muse' };

export default async function MusePage() {
  await requireSessionUser(routes.muse);
  const supabase = await createSupabaseServerClient();
  let keys;
  let audit;
  try {
    [keys, audit] = await Promise.all([
      listApiKeys(supabase),
      listApiAudit(supabase, { limit: 50 }),
    ]);
  } catch {
    return (
      <ErrorState description="Não foi possível carregar as suas conexões agora. Recarregue a página." />
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <Link
        href={routes.profile}
        className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-fg-secondary hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Voltar ao Perfil
      </Link>
      <PageHeader
        eyebrow="Conta"
        title="Conectar o Muse"
        description="O Muse é um assistente de IA de fora do Codexveil. Com uma chave, ele monta campanhas, sessões, mapas e personagens na sua conta, sem você clicar."
      />
      <MuseConnect keys={keys} audit={audit} apiBase={`${siteUrl()}/api/v1`} />
    </div>
  );
}
