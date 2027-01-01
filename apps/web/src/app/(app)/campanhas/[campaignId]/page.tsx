import {
  getCampaignTurn,
  listCampaignCharacters,
  listCampaignMembers,
  listMyCharacters,
  listPartyFaces,
  signedMediaUrls,
} from '@codexveil/database';
import { OwnPortraitShareRow } from '@/components/characters/portrait-share-toggle';
import { findSystem } from '@codexveil/rpg-systems';
import { parseSdsCampaignRules } from '@codexveil/rpg-systems/som-das-seis';
import { Eye, EyeOff, Lock, PenLine, ScrollText, Swords, Users } from 'lucide-react';
import type { Metadata, Route } from 'next';
import {
  LinkExistingCharacter,
  OwnCampaignCharacter,
} from '@/components/campaigns/link-existing-character';
import { MemberList } from '@/components/campaigns/member-list';
import { ScheduleCard } from '@/components/campaigns/schedule-card';
import { loadTurnLive } from '@/components/campaigns/turn-live';
import { TurnStatus } from '@/components/campaigns/turn-status';
import { PartyFaces, PartyList } from '@/components/campaigns/party-list';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { formatDate, pluralize } from '@/lib/format';
import { routes } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function generateMetadata({
  params,
}: PageProps<'/campanhas/[campaignId]'>): Promise<Metadata> {
  const { campaignId } = await params;
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  return { title: campaign.name };
}

const isGmRole = (role: string) => role === 'gm';

export default async function CampaignOverviewPage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { user, campaign } = await loadCampaignOrNotFound(campaignId);
  const supabase = await createSupabaseServerClient();
  const [members, party, { turn, turnLive }] = await Promise.all([
    listCampaignMembers(supabase, campaign.id, campaign.ownerId),
    listCampaignCharacters(supabase, campaign.id),
    getCampaignTurn(supabase, campaign.id).then(async (loaded) => ({
      turn: loaded,
      turnLive: loaded ? await loadTurnLive(supabase, loaded) : false,
    })),
  ]);
  // Fichas ocultas: o jogador ainda vê o nome e o retrato de cada personagem do grupo.
  const faces =
    !isGmRole(campaign.role) && !campaign.settings.partySheetsVisible
      ? (await listPartyFaces(supabase, campaign.id)).filter((face) => face.ownerId !== user.id)
      : [];
  const portraits = await signedMediaUrls(supabase, [
    ...party.map((character) => character.portraitPath),
    ...faces.map((face) => face.portraitPath),
  ]);
  const system = findSystem(campaign.systemId);
  const isGm = campaign.role === 'gm';
  const isActive = campaign.status === 'active';
  // Participante e personagem são coisas diferentes: a contagem do grupo só tem fichas vinculadas.
  const playersWithoutCharacter = members.filter(
    (member) =>
      member.role === 'player' && !party.some((character) => character.ownerId === member.userId),
  );
  const hasOwnCharacter = party.some((character) => character.ownerId === user.id);
  // O jogador liga ou desliga, aqui mesmo, o retrato que o grupo vê (útil com as fichas ocultas).
  const ownForPortrait = isGmRole(campaign.role)
    ? null
    : (party.find((character) => character.ownerId === user.id) ?? null);
  // O jogador usa a aba "Meu personagem"; aqui aparecem só os outros (se o mestre liberar as fichas).
  const others = isGm ? party : party.filter((character) => character.ownerId !== user.id);
  // Jogador sem personagem aqui: as fichas dele do mesmo sistema (livres ou em outra campanha).
  const showLink = isActive && !isGm && !hasOwnCharacter;
  const linkable = showLink
    ? (await listMyCharacters(supabase, user.id))
        .filter((character) => character.systemId === campaign.systemId)
        .map((character) => ({
          id: character.id,
          name: character.name,
          campaignName: character.campaignId ? (character.campaignName ?? 'outra campanha') : null,
        }))
    : [];
  const creationRules = system
    ? system.describeCampaignRules(system.parseCampaignRules(campaign.characterRules))
    : [];
  const offLimits =
    campaign.systemId === 'som-das-seis'
      ? parseSdsCampaignRules(campaign.characterRules).lines.trim()
      : '';

  return (
    <div className="flex flex-col gap-6">
      <Notice value={query.aviso} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-6">
          <TurnStatus
            campaignId={campaign.id}
            initialTurn={turn}
            initialLive={turnLive}
            viewerIsGm={isGm}
            ownCharacterId={party.find((character) => character.ownerId === user.id)?.id ?? null}
            systemId={campaign.systemId}
          />
          <Card ornate>
            <CardHeader
              icon={<Swords className="h-5 w-5" aria-hidden="true" />}
              title="Grupo"
              description={
                isGm
                  ? party.length === 0
                    ? 'As fichas que os jogadores vincularem a esta campanha.'
                    : pluralize(party.length, 'ficha vinculada', 'fichas vinculadas')
                  : campaign.settings.partySheetsVisible
                    ? 'Os personagens dos outros jogadores. O seu fica na aba “Meu personagem”.'
                    : 'O mestre deixou as fichas dos outros jogadores ocultas: aparecem só o nome e o retrato. O seu personagem fica na aba “Meu personagem”.'
              }
              action={
                isActive && !isGm && !hasOwnCharacter ? (
                  <ButtonLink
                    href={`${routes.newCharacter}?campanha=${campaign.id}` as Route}
                    size="sm"
                    variant="secondary"
                  >
                    Criar personagem
                  </ButtonLink>
                ) : undefined
              }
            />
            {showLink ? (
              <LinkExistingCharacter
                campaignId={campaign.id}
                campaignName={campaign.name}
                cyberpunk={campaign.systemId === 'cyberpunk-red'}
                characters={linkable}
                questions={campaign.creationQuestions}
              />
            ) : null}
            {ownForPortrait && isActive ? (
              <OwnCampaignCharacter
                campaignId={campaign.id}
                characterId={ownForPortrait.id}
                name={ownForPortrait.name}
              />
            ) : null}
            {ownForPortrait && !ownForPortrait.portraitPath ? (
              <p className="mb-3 text-sm text-fg-muted">
                {ownForPortrait.name} ainda não tem retrato: o grupo vê o token do mapa ou as
                iniciais do nome. Você põe a imagem na ficha, em “Meu personagem”.
              </p>
            ) : null}
            {ownForPortrait?.portraitPath ? (
              <OwnPortraitShareRow
                characterId={ownForPortrait.id}
                name={ownForPortrait.name}
                portraitUrl={portraits[ownForPortrait.portraitPath] ?? null}
                initial={ownForPortrait.sharePortrait}
              />
            ) : null}
            {others.length === 0 && (isGm || campaign.settings.partySheetsVisible) ? (
              <p className="text-sm text-fg-muted">
                {isGm
                  ? members.some((member) => member.role === 'player')
                    ? 'Nenhuma ficha vinculada ainda. Entrar na campanha não cria personagem: cada jogador abre esta página na conta dele e escolhe “Criar personagem” ou usa uma ficha que já tem.'
                    : 'Nenhuma ficha vinculada ainda. Convide os jogadores: cada um cria o próprio personagem. Os seus NPCs e monstros ficam na Biblioteca.'
                  : 'Ainda não há personagens de outros jogadores.'}
              </p>
            ) : others.length > 0 ? (
              <PartyList characters={others} portraits={portraits} currentUserId={user.id} />
            ) : null}
            {isGm && party.length > 0 && playersWithoutCharacter.length > 0 ? (
              <p className="mt-3 text-sm text-fg-muted">
                Ainda sem personagem:{' '}
                {playersWithoutCharacter.map((member) => member.displayName).join(', ')}.
              </p>
            ) : null}
            {faces.length > 0 ? <PartyFaces faces={faces} portraits={portraits} /> : null}
          </Card>
          <Card ornate>
            <CardHeader
              icon={<Users className="h-5 w-5" aria-hidden="true" />}
              title="Participantes"
              description={`${pluralize(members.length, 'pessoa', 'pessoas')} nesta mesa, contando o mestre.`}
              action={
                isGm && isActive ? (
                  <ButtonLink
                    href={`/campanhas/${campaign.id}/convites`}
                    size="sm"
                    variant="secondary"
                  >
                    Convidar jogadores
                  </ButtonLink>
                ) : undefined
              }
            />
            <MemberList
              campaignId={campaign.id}
              campaignName={campaign.name}
              members={members}
              characterNames={
                isGm
                  ? members.map((member) => ({
                      userId: member.userId,
                      names: party
                        .filter((character) => character.ownerId === member.userId)
                        .map((character) => character.name),
                    }))
                  : []
              }
              currentUserId={user.id}
              viewerIsOwner={campaign.isOwner}
              viewerIsGm={isGm}
              isActive={isActive}
            />
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          {isActive ? (
            <ScheduleCard campaignId={campaign.id} userId={user.id} canManage={isGm} />
          ) : null}
          <Card>
            <h2 className="text-lg">Sobre a campanha</h2>
            {campaign.description ? (
              <p className="mt-2 whitespace-pre-line font-serif leading-relaxed text-fg-secondary">
                {campaign.description}
              </p>
            ) : (
              <p className="mt-2 text-sm text-fg-muted">Sem descrição.</p>
            )}
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-fg-muted">Sistema</dt>
              <dd>{system ? `${system.name} (${system.rulesReference})` : campaign.systemId}</dd>
              <dt className="text-fg-muted">Mestre responsável</dt>
              <dd>{campaign.ownerName}</dd>
              <dt className="text-fg-muted">Criada em</dt>
              <dd>{formatDate(campaign.createdAt)}</dd>
            </dl>
          </Card>

          <Card>
            <h2 className="text-lg">Regras da mesa</h2>
            <ul className="mt-3 flex flex-col gap-3 text-sm">
              <li className="flex gap-3">
                {campaign.settings.partySheetsVisible ? (
                  <Eye className="mt-0.5 h-4 w-4 shrink-0 text-fg-brand" aria-hidden="true" />
                ) : (
                  <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
                )}
                <span>
                  {campaign.settings.partySheetsVisible
                    ? 'Jogadores podem consultar as fichas uns dos outros.'
                    : 'Cada jogador vê apenas a própria ficha.'}
                </span>
              </li>
              <li className="flex gap-3">
                {campaign.settings.playersCanEditSheets ? (
                  <PenLine className="mt-0.5 h-4 w-4 shrink-0 text-fg-brand" aria-hidden="true" />
                ) : (
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
                )}
                <span>
                  {campaign.settings.playersCanEditSheets
                    ? 'Jogadores editam a própria ficha.'
                    : 'Fichas travadas pelo mestre (vida, recursos e inventário seguem editáveis).'}
                </span>
              </li>
              {creationRules.map((rule) => (
                <li key={rule} className="flex gap-3">
                  <ScrollText
                    className="mt-0.5 h-4 w-4 shrink-0 text-fg-brand"
                    aria-hidden="true"
                  />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
            {offLimits ? (
              <div className="mt-4 border-t border-line pt-3 text-sm">
                <p className="font-medium text-fg">Temas que ficam fora da mesa</p>
                <p className="mt-1 break-words whitespace-pre-line text-fg-secondary">
                  {offLimits}
                </p>
              </div>
            ) : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
