import {
  listCampaignNpcSheets,
  listCreatures,
  signedMediaUrls,
  type CreatureSummary,
} from '@codexveil/database';
import { summarizeSheet } from '@codexveil/rpg-systems';
import { ZoomableImage } from '@/components/ui/zoomable-image';
import { creatureKindLabels } from '@codexveil/validation';
import { BookOpen, EyeOff, Search, Skull, UserRound } from 'lucide-react';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { LibraryNav } from '@/components/library/library-nav';
import { NpcSheetRelease } from '@/components/library/npc-sheet-release';
import { VisibilityToggle } from '@/components/library/visibility-toggle';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader } from '@/components/ui/card';
import { Notice } from '@/components/ui/notice';
import { EmptyState } from '@/components/ui/states';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { campaignPath, characterPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { libraryTerms } from '@/lib/library-terms';
import { NewCreatureForm } from './new-creature-form';
import { QuickMonster } from './quick-monster';
import { QuickNpc } from './quick-npc';

export const metadata: Metadata = { title: 'Biblioteca' };

interface CreatureCardProps {
  creature: CreatureSummary;
  imageUrl: string | null;
  campaignId: string;
  isGm: boolean;
  /** Mostra o botão de ocultar/liberar (mestre de campanha ativa). */
  canManage: boolean;
}

function CreatureCard({ creature, imageUrl, campaignId, isGm, canManage }: CreatureCardProps) {
  return (
    <div className="flex h-full items-start gap-1 rounded-lg border border-line bg-card shadow-card transition-colors hover:border-parchment-400/40 hover:bg-raised">
      <Link
        href={campaignPath(campaignId, `/biblioteca/${creature.id}`) as Route}
        className="flex min-w-0 flex-1 gap-3 rounded-lg p-3"
      >
        <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-wine-950 text-parchment-300">
          {imageUrl ? (
            <ZoomableImage
              src={imageUrl}
              alt={creature.name}
              className="h-full w-full object-cover"
            />
          ) : creature.kind === 'npc' ? (
            <UserRound className="h-7 w-7" aria-hidden="true" />
          ) : (
            <Skull className="h-7 w-7" aria-hidden="true" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg text-fg-accent">
            {creature.name}
          </span>
          {creature.subtitle ? (
            <span className="block truncate text-sm text-fg-secondary">{creature.subtitle}</span>
          ) : null}
          <span className="mt-1 flex flex-wrap gap-1.5">
            <Badge tone="neutral">{creatureKindLabels[creature.kind]}</Badge>
            {isGm && creature.visibility === 'gm' ? (
              <Badge tone="warning" icon={<EyeOff className="h-3 w-3" aria-hidden="true" />}>
                Oculto
              </Badge>
            ) : null}
          </span>
        </span>
      </Link>
      {canManage ? (
        <div className="shrink-0 p-2">
          <VisibilityToggle
            creatureId={creature.id}
            name={creature.name}
            visibility={creature.visibility}
          />
        </div>
      ) : null}
    </div>
  );
}

export default async function LibraryPage({
  params,
  searchParams,
}: PageProps<'/campanhas/[campaignId]/biblioteca'>) {
  const [{ campaignId }, query] = await Promise.all([params, searchParams]);
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  const terms = libraryTerms(campaign.systemId);
  const kind = query.tipo === 'monstros' ? 'monster' : query.tipo === 'npcs' ? 'npc' : undefined;
  const supabase = await createSupabaseServerClient();
  // Busca por nome (a biblioteca do mestre acumula muitos registros).
  const search = typeof query.busca === 'string' ? query.busca.trim() : '';
  const term = search.toLocaleLowerCase('pt-BR');
  const isGm = campaign.role === 'gm';
  const canManage = isGm && campaign.status === 'active';
  const everyCreature = await listCreatures(supabase, campaign.id, kind);
  // Para o mestre, o cartão público de um NPC de ficha completa aparece junto da ficha (abaixo).
  const creatures = everyCreature.filter(
    (creature) =>
      !(isGm && creature.npcCharacterId) &&
      (!term ||
        creature.name.toLocaleLowerCase('pt-BR').includes(term) ||
        creature.subtitle.toLocaleLowerCase('pt-BR').includes(term)),
  );
  const images = await signedMediaUrls(
    supabase,
    creatures.map((creature) => creature.imagePath),
  );
  // NPCs de ficha completa (fichas pessoais do mestre guardadas nesta campanha): só o dono vê.
  const npcSheets =
    isGm && (!kind || kind === 'npc')
      ? (await listCampaignNpcSheets(supabase, campaign.id).catch(() => [])).filter(
          (sheet) => !term || sheet.name.toLocaleLowerCase('pt-BR').includes(term),
        )
      : [];
  const sheetPortraits = await signedMediaUrls(
    supabase,
    npcSheets.map((sheet) => sheet.portraitPath),
  );
  const linked = (characterId: string) =>
    everyCreature.find((creature) => creature.npcCharacterId === characterId) ?? null;
  const released = (characterId: string) => linked(characterId)?.visibility === 'members';

  return (
    <div className="flex flex-col gap-6">
      <Notice value={query.aviso} />
      <div className={canManage ? 'grid gap-6 lg:grid-cols-[1fr_20rem]' : 'flex flex-col gap-6'}>
        <section aria-label="Registros da biblioteca" className="flex flex-col gap-4">
          <LibraryNav
            campaignId={campaign.id}
            active={kind ?? 'all'}
            isGm={isGm}
            systemId={campaign.systemId}
          />
          <form role="search" className="relative">
            {kind ? (
              <input type="hidden" name="tipo" value={kind === 'monster' ? 'monstros' : 'npcs'} />
            ) : null}
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-fg-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              name="busca"
              defaultValue={search}
              placeholder={`Buscar NPCs e ${terms.monstersLower} pelo nome`}
              aria-label={`Buscar NPCs e ${terms.monstersLower}`}
              className="h-10 w-full rounded-md border border-line bg-sunken pr-3 pl-9 text-sm text-fg placeholder:text-fg-muted focus:border-fg-brand focus:outline-none"
            />
          </form>
          {!isGm ? (
            <p className="text-sm text-fg-muted">
              Personagens e criaturas que o mestre já revelou ao grupo.
            </p>
          ) : null}
          {creatures.length === 0 && npcSheets.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
              title={search ? 'Nada encontrado' : isGm ? 'Biblioteca vazia' : 'Nada revelado ainda'}
              description={
                search
                  ? `Nenhum registro com “${search}”.`
                  : isGm
                    ? `Cadastre NPCs e ${terms.monstersLower} uma vez e reutilize-os em qualquer sessão, sem precisar recriá-los.`
                    : 'Quando o mestre revelar NPCs ou criaturas, eles aparecerão aqui.'
              }
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {npcSheets.map((sheet) => (
                <li key={sheet.id}>
                  <div className="flex h-full items-start gap-1 rounded-lg border border-line bg-card shadow-card transition-colors hover:border-parchment-400/40 hover:bg-raised">
                    <Link
                      href={characterPath(sheet.id) as Route}
                      className="flex min-w-0 flex-1 gap-3 rounded-lg p-3"
                    >
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-wine-950 text-parchment-300">
                        {sheet.portraitPath && sheetPortraits[sheet.portraitPath] ? (
                          // eslint-disable-next-line @next/next/no-img-element -- URL assinada do Storage.
                          <img
                            src={sheetPortraits[sheet.portraitPath]}
                            alt={sheet.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <UserRound className="h-7 w-7" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-display text-lg text-fg-accent">
                          {sheet.name}
                        </span>
                        <span className="mt-1 flex flex-wrap gap-1.5">
                          <Badge tone="neutral">NPC</Badge>
                          <Badge tone="neutral">Ficha completa</Badge>
                          {released(sheet.id) ? (
                            <Badge tone="success">Liberado (só nome e descrição)</Badge>
                          ) : (
                            <Badge
                              tone="warning"
                              icon={<EyeOff className="h-3 w-3" aria-hidden="true" />}
                            >
                              Oculto
                            </Badge>
                          )}
                        </span>
                      </span>
                    </Link>
                    {canManage ? (
                      <div className="shrink-0 p-2">
                        <NpcSheetRelease
                          campaignId={campaign.id}
                          characterId={sheet.id}
                          name={sheet.name}
                          subtitle={summarizeSheet(campaign.systemId, sheet.sheet).subtitle}
                          creatureId={linked(sheet.id)?.id ?? null}
                          released={released(sheet.id)}
                        />
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
              {creatures.map((creature) => (
                <li key={creature.id}>
                  <CreatureCard
                    creature={creature}
                    imageUrl={creature.imagePath ? (images[creature.imagePath] ?? null) : null}
                    campaignId={campaign.id}
                    isGm={isGm}
                    canManage={canManage}
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
        {canManage ? (
          <aside className="flex flex-col gap-6">
            <Card ornate>
              <CardHeader
                title="Novo registro"
                description="Estatísticas e segredos são preenchidos na página do registro."
              />
              <NewCreatureForm
                campaignId={campaign.id}
                systemId={campaign.systemId}
                defaultKind={kind ?? 'npc'}
              />
            </Card>
            {/* Geradores de fantasia: fora das mesas em que não combinam (Cyberpunk RED). */}
            {terms.quickGenerators ? (
              <Card>
                <CardHeader
                  title="NPC rápido"
                  description="Nome, aparência, jeito de falar, motivação e segredo num clique."
                />
                <QuickNpc campaignId={campaign.id} />
              </Card>
            ) : null}
            {terms.quickGenerators ? (
              <Card>
                <CardHeader
                  title="Monstro rápido"
                  description="Aparência, comportamento, habilidade e fraqueza num clique."
                />
                <QuickMonster campaignId={campaign.id} />
              </Card>
            ) : null}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
