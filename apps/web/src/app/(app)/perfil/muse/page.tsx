import { listApiAudit, listApiKeys } from '@codexveil/database';
import type { Metadata } from 'next';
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
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Conta"
        title="Conectar o Muse"
        description="O Muse é o seu assistente de IA. Com uma chave, ele monta campanhas, sessões, NPCs, mapas e personagens na sua conta, sem você clicar. Ele só faz o que você faria clicando."
      />
      <MuseConnect keys={keys} audit={audit} apiBase={`${siteUrl()}/api/v1`} />
    </div>
  );
}
