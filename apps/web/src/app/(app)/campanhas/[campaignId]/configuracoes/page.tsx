import { signedMediaUrls } from '@codexveil/database';
import { Settings, ShieldAlert, Swords } from 'lucide-react';
import type { Metadata } from 'next';
import { CampaignAuraCard } from '@/components/campaigns/aura-card';
import { CampaignCoverCard } from '@/components/campaigns/cover-card';
import { GmDiceCard } from '@/components/dice/character-dice-card';
import { Card, CardHeader } from '@/components/ui/card';
import { ForbiddenState } from '@/components/ui/states';
import { campaignBookPacks, ownReadyBookPacks } from '@/lib/books';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { DangerZone } from './danger-zone';
import { CampaignSettingsForm } from './settings-form';
import { CustomActionsForm } from './custom-actions-form';
import { TurnSettingsForm } from './turn-settings-form';

export const metadata: Metadata = { title: 'Configurações da campanha' };

export default async function CampaignSettingsPage({
  params,
}: PageProps<'/campanhas/[campaignId]/configuracoes'>) {
  const { campaignId } = await params;
  const { campaign, user } = await loadCampaignOrNotFound(campaignId);

  if (campaign.role !== 'gm') {
    return (
      <ForbiddenState description="Somente mestres alteram as configurações desta campanha." />
    );
  }

  const archived = campaign.status === 'archived';
  const supabase = await createSupabaseServerClient();
  const covers = await signedMediaUrls(supabase, [campaign.coverPath]);
  const packs = campaign.isOwner
    ? await ownReadyBookPacks(supabase, user.id)
    : await campaignBookPacks(supabase, campaign);
  const books = packs.map((pack) => ({
    systemId: pack.systemId,
    bookKey: pack.bookKey,
    name: pack.name,
    category: pack.category,
    edition: pack.edition,
    entryCounts: pack.entryCounts,
  }));

  const sections = [
    ['dados-e-regras', 'Dados e regras'],
    ['capa', 'Capa'],
    ['aura', 'Aura'],
    ['dado-do-mestre', 'Dado do mestre'],
    ['turnos', 'Turnos'],
    ['acoes', 'Ações de combate'],
    ...(campaign.isOwner ? [['arquivar-ou-excluir', 'Arquivar ou excluir']] : []),
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Nesta página" className="flex flex-col gap-2">
        <ul className="flex flex-wrap gap-2">
          {sections.map(([id, label]) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="inline-flex min-h-11 items-center rounded-full border border-line px-4 text-sm text-fg-secondary hover:border-line-strong hover:bg-hover hover:text-fg"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-sm text-fg-muted">
          Cada quadro salva só o que está nele. Capa, aura, dado do mestre e ações valem na hora.
        </p>
      </nav>
      {/* Telas largas: regras da mesa à esquerda (formulário longo) e o resto numa coluna ao lado. */}
      <div className="grid w-full min-w-0 grid-cols-1 items-start gap-6">
        <Card ornate id="dados-e-regras" className="min-w-0 scroll-mt-24">
          <CardHeader
            icon={<Settings className="h-5 w-5" aria-hidden="true" />}
            title="Dados e regras da mesa"
            description={
              archived ? 'Reabra a campanha para editar.' : 'Visíveis para todos os participantes.'
            }
          />
          <CampaignSettingsForm
            campaignId={campaign.id}
            systemId={campaign.systemId}
            disabled={archived}
            books={books}
            initial={{
              name: campaign.name,
              description: campaign.description,
              partySheetsVisible: campaign.settings.partySheetsVisible,
              playersCanEditSheets: campaign.settings.playersCanEditSheets,
              characterRules: campaign.characterRules,
              creationQuestions: campaign.creationQuestions,
            }}
          />
        </Card>

        <div className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,26rem),1fr))] items-start gap-6 [&>*]:min-w-0">
          <div id="capa" className="scroll-mt-24">
            <CampaignCoverCard
              campaignId={campaign.id}
              name={campaign.name}
              systemId={campaign.systemId}
              coverPath={campaign.coverPath}
              coverUrl={campaign.coverPath ? (covers[campaign.coverPath] ?? null) : null}
              disabled={archived}
            />
          </div>
          <div id="aura" className="scroll-mt-24">
            <CampaignAuraCard
              campaignId={campaign.id}
              name={campaign.name}
              systemId={campaign.systemId}
              aura={campaign.aura}
              coverUrl={campaign.coverPath ? (covers[campaign.coverPath] ?? null) : null}
              disabled={archived}
            />
          </div>
          <div id="dado-do-mestre" className="scroll-mt-24">
            <GmDiceCard campaignId={campaign.id} disabled={archived} />
          </div>

          <Card id="turnos" className="scroll-mt-24">
            <CardHeader
              icon={<Swords className="h-5 w-5" aria-hidden="true" />}
              title="Turnos"
              description="Turno é a vez de cada um agir. Aqui você escolhe como eles começam e o que os jogadores veem."
            />
            <TurnSettingsForm
              campaignId={campaign.id}
              initial={campaign.turnSettings}
              disabled={archived}
            />
          </Card>

          <Card id="acoes" className="scroll-mt-24">
            <CardHeader
              title="Ações de combate personalizadas"
              description="Crie ações próprias da sua mesa (nome, tipo, descrição e dado opcional). Elas aparecem para os jogadores na hora do turno."
            />
            <CustomActionsForm
              campaignId={campaign.id}
              initial={campaign.customActions}
              disabled={archived}
            />
          </Card>

          {campaign.isOwner ? (
            <Card id="arquivar-ou-excluir" className="scroll-mt-24 border-ember-400/30">
              <CardHeader
                icon={<ShieldAlert className="h-5 w-5" aria-hidden="true" />}
                title="Arquivar ou excluir"
                description="Só você, o mestre responsável, vê este quadro. As duas opções pedem confirmação."
              />
              <DangerZone
                campaignId={campaign.id}
                campaignName={campaign.name}
                archived={archived}
              />
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
