import { getProfile, listMyCampaigns } from '@codexveil/database';
import { campaignRoleLabels } from '@codexveil/domain';
import { PlugZap, ScrollText, ShieldCheck, UserRound } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SpotifyConnect } from '@/components/call/spotify-connect';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/page-header';
import { ErrorState } from '@/components/ui/states';
import { requireSessionUser } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DeleteAccount } from './delete-account';
import { PasswordReset } from './password-reset';
import { googlePhotoFrom } from '@codexveil/validation';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = { title: 'Perfil' };

export default async function ProfilePage() {
  const user = await requireSessionUser(routes.profile);
  const supabase = await createSupabaseServerClient();
  const [profile, campaigns] = await Promise.all([
    getProfile(supabase, user.id),
    listMyCampaigns(supabase, user.id),
  ]);

  if (!profile) {
    return (
      <ErrorState description="Não encontramos o seu perfil. Saia da conta e entre de novo. Se continuar, espere alguns minutos e recarregue a página." />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow="Conta"
        title="Perfil"
        description="O seu nome, o seu retrato e as suas conexões."
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Card ornate>
          <CardHeader
            icon={<UserRound className="h-5 w-5" aria-hidden="true" />}
            title="Como os outros veem você"
          />
          <ProfileForm
            initial={{
              displayName: profile.displayName,
              bio: profile.bio,
              preferences: profile.preferences,
            }}
            googlePhoto={googlePhotoFrom(user.user_metadata)}
          />
        </Card>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader
              icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
              title="Acesso"
            />
            <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-fg-muted">E-mail</dt>
              <dd className="break-all">{user.email ?? '—'}</dd>
              <dt className="text-fg-muted">Conta criada</dt>
              <dd>{formatDate(profile.createdAt)}</dd>
            </dl>
            <PasswordReset />
          </Card>

          <Card>
            <CardHeader
              icon={<ScrollText className="h-5 w-5" aria-hidden="true" />}
              title="Minhas campanhas"
            />
            {campaigns.length === 0 ? (
              <p className="text-sm text-fg-muted">Você ainda não participa de nenhuma campanha.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {campaigns.map((campaign) => (
                  <li key={campaign.id}>
                    <Link
                      href={`/campanhas/${campaign.id}`}
                      className="flex items-center justify-between gap-3 rounded-md px-2 py-2 hover:bg-hover"
                    >
                      <span className="min-w-0 text-sm break-words">{campaign.name}</span>
                      <Badge tone={campaign.role === 'gm' ? 'brand' : 'neutral'}>
                        {campaignRoleLabels[campaign.role]}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              icon={<PlugZap className="h-5 w-5" aria-hidden="true" />}
              title="Conectar o Muse"
            />
            <p className="mb-3 text-sm text-fg-muted">
              O Muse é um assistente de IA de fora do Codexveil. Com uma chave, que funciona como
              uma senha só dele, ele monta campanhas, sessões e mapas na sua conta.
            </p>
            <Link
              href={routes.muse}
              className="inline-flex min-h-11 items-center text-sm font-medium text-fg-accent underline underline-offset-4"
            >
              Abrir as chaves do Muse
            </Link>
          </Card>

          <SpotifyConnect returnTo={routes.profile} />
        </div>
      </div>

      <details className="rounded-lg border border-line px-5 py-1 sm:px-6">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm text-fg-muted hover:text-fg">
          Excluir conta
        </summary>
        <div className="pt-1 pb-4">
          <DeleteAccount />
        </div>
      </details>
    </div>
  );
}
