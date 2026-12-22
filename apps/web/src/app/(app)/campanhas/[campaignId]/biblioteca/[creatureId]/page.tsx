import { sessionLabel } from '@codexveil/domain';
import { parseCyberpunkStatBlock } from '@codexveil/rpg-systems/cyberpunk-red';
import { CyberpunkEnemyEditor, CyberpunkEnemyView } from '@/components/library/cyberpunk-enemy';
import { parseOrdem2CampaignRules, parseOrdem2StatBlock } from '@codexveil/rpg-systems/ordem2';
import { Ordem2CreatureView } from '@/components/library/ordem2-creature';
import {
  getCreature,
  getCreatureRevealedStats,
  listSessionsReferencingCreature,
  sessionStatusLabels,
  signedMediaUrls,
  type SessionStatus,
} from '@codexveil/database';
import { RevealPanel } from '@/components/library/reveal-panel';
import { parseDnd5eStatBlock } from '@codexveil/rpg-systems/dnd5e';
import { buildT20Content, parseT20StatBlock } from '@codexveil/rpg-systems/tormenta20';
import { T20ThreatEditor, T20ThreatView } from '@/components/library/t20-threat';
import {
  AssimilacaoThreatEditor,
  AssimilacaoThreatView,
} from '@/components/library/assimilacao-threat';
import { parseAssimilacaoStatBlock } from '@codexveil/rpg-systems/assimilacao';
import { T20TreasureRoller } from '@/components/library/t20-treasure';
import { campaignBookPacks, loadBookSources, packsOfSystem } from '@/lib/books';
import { creatureKindLabels, uuidSchema } from '@codexveil/validation';
import { CalendarClock, EyeOff, Skull, UserRound } from 'lucide-react';
import { Card, CardHeader } from '@/components/ui/card';
import { sessionPath } from '@/lib/routes';
import type { Metadata, Route } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CreatureEditor } from '@/components/library/creature-editor';
import { StatBlockView } from '@/components/library/stat-block-view';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { ZoomableImage } from '@/components/ui/zoomable-image';
import { loadCampaignOrNotFound } from '@/lib/campaigns';
import { campaignPath } from '@/lib/routes';
import { createSupabaseServerClient } from '@/lib/supabase/server';

type Props = PageProps<'/campanhas/[campaignId]/biblioteca/[creatureId]'>;

async function load(campaignId: string, creatureId: string) {
  const { campaign } = await loadCampaignOrNotFound(campaignId);
  if (!uuidSchema.safeParse(creatureId).success) notFound();
  const supabase = await createSupabaseServerClient();
  const creature = await getCreature(supabase, creatureId, campaign.role === 'gm');
  if (!creature || creature.campaignId !== campaign.id) notFound();
  return { campaign, creature, supabase };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { campaignId, creatureId } = await params;
  const { creature } = await load(campaignId, creatureId);
  return { title: creature.name };
}

export default async function CreaturePage({ params }: Props) {
  const { campaignId, creatureId } = await params;
  const { campaign, creature, supabase } = await load(campaignId, creatureId);
  const images = await signedMediaUrls(supabase, [creature.imagePath]);
  const imageUrl = creature.imagePath ? (images[creature.imagePath] ?? null) : null;
  const isGm = campaign.role === 'gm';
  const canManage = isGm && campaign.status === 'active';
  // Onde a criatura aparece nos roteiros (só o mestre vê os roteiros inteiros).
  const appearances = isGm
    ? await listSessionsReferencingCreature(supabase, campaign.id, creature.id).catch(() => [])
    : [];
  // Tabelas de tesouro dos livros T20 liberados (só o mestre lê).
  // Também magias, poderes e equipamentos, para escolher na ficha da ameaça.
  const t20Content =
    isGm && campaign.systemId === 'tormenta20'
      ? buildT20Content(
          await loadBookSources(
            supabase,
            packsOfSystem(await campaignBookPacks(supabase, campaign), 'tormenta20'),
            ['table', 'spell', 'feat', 'equipment'],
          ),
        )
      : null;
  const treasureTables = t20Content?.tables ?? [];
  const t20Book = t20Content
    ? {
        spells: t20Content.spells.map((spell) => ({
          name: spell.name,
          text: `${spell.circle}º círculo. ${spell.text ?? ''}`.trim(),
        })),
        powers: t20Content.powers.map((power) => ({ name: power.name, text: power.text ?? '' })),
        equipment: t20Content.equipment
          .filter((item) => item.group !== 'melhoria')
          .map((item) => ({ name: item.name, text: item.price ?? '' })),
      }
    : { spells: [], powers: [], equipment: [] };

  // Jogadores: só as partes da ficha que o mestre liberou (o banco filtra).
  const revealed =
    !isGm && creature.revealedStats.length > 0
      ? await getCreatureRevealedStats(supabase, creature.id)
      : {};
  const revealedKeys = new Set(Object.keys(revealed));

  let statBlock = null;
  let statBlockInvalid = false;
  if (creature.gm && campaign.systemId === 'dnd5e') {
    try {
      statBlock = parseDnd5eStatBlock(creature.gm.stats);
    } catch {
      statBlockInvalid = true;
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        href={campaignPath(campaign.id, '/biblioteca') as Route}
        className="text-sm text-fg-muted hover:text-fg"
      >
        ← Biblioteca
      </Link>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <span className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-parchment-400/30 bg-wine-950 text-parchment-300 shadow-card">
          {imageUrl ? (
            <ZoomableImage
              src={imageUrl}
              alt={`Imagem de ${creature.name}`}
              className="h-full w-full object-cover"
            />
          ) : creature.kind === 'npc' ? (
            <UserRound className="h-12 w-12" aria-hidden="true" />
          ) : (
            <Skull className="h-12 w-12" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap gap-2">
            <Badge tone="neutral">{creatureKindLabels[creature.kind]}</Badge>
            {isGm && creature.visibility === 'gm' ? (
              <Badge tone="warning" icon={<EyeOff className="h-3 w-3" aria-hidden="true" />}>
                Oculto dos jogadores
              </Badge>
            ) : null}
          </div>
          <h2 className="mt-2 text-3xl leading-tight">{creature.name}</h2>
          {creature.subtitle ? <p className="text-fg-secondary">{creature.subtitle}</p> : null}
          {creature.description ? (
            <p className="mt-3 max-w-3xl whitespace-pre-line font-serif text-lg leading-relaxed text-fg">
              {creature.description}
            </p>
          ) : null}
        </div>
      </header>

      {statBlockInvalid ? (
        <Alert tone="warning">
          As estatísticas deste registro não seguem o formato esperado. Salve-as novamente pelo
          editor.
        </Alert>
      ) : null}

      {canManage ? (
        <RevealPanel
          creatureId={creature.id}
          systemId={campaign.systemId}
          revealed={creature.revealedStats}
          creatureVisible={creature.visibility === 'members'}
        />
      ) : null}

      {!isGm && revealedKeys.size > 0 ? (
        campaign.systemId === 'ordem2' ? (
          <Ordem2CreatureView
            name={creature.name}
            stats={parseOrdem2StatBlock(revealed)}
            setting={parseOrdem2CampaignRules(campaign.characterRules).setting}
            only={revealedKeys}
          />
        ) : campaign.systemId === 'cyberpunk-red' ? (
          <CyberpunkEnemyView
            name={creature.name}
            stats={parseCyberpunkStatBlock(revealed)}
            only={revealedKeys}
          />
        ) : campaign.systemId === 'assimilacao' ? (
          <AssimilacaoThreatView name={creature.name} stats={parseAssimilacaoStatBlock(revealed)} />
        ) : campaign.systemId === 'tormenta20' ? (
          <T20ThreatView
            name={creature.name}
            stats={parseT20StatBlock(revealed)}
            only={revealedKeys}
          />
        ) : (
          <StatBlockView
            name={creature.name}
            statBlock={parseDnd5eStatBlock(revealed)}
            only={revealedKeys}
          />
        )
      ) : null}

      {isGm && creature.gm ? (
        canManage ? (
          <CreatureEditor
            campaignId={campaign.id}
            creature={{
              id: creature.id,
              kind: creature.kind,
              name: creature.name,
              subtitle: creature.subtitle,
              description: creature.description,
              visibility: creature.visibility,
              imagePath: creature.imagePath,
              imageUrl,
              size: creature.size,
            }}
            systemId={campaign.systemId}
            gm={{ notes: creature.gm.notes, secrets: creature.gm.secrets }}
            statBlock={
              campaign.systemId === 'dnd5e' ? (statBlock ?? parseDnd5eStatBlock({})) : null
            }
          />
        ) : statBlock ? (
          <StatBlockView name={creature.name} statBlock={statBlock} />
        ) : null
      ) : null}

      {isGm && creature.gm && campaign.systemId === 'ordem2' ? (
        <Ordem2CreatureView
          name={creature.name}
          stats={parseOrdem2StatBlock(creature.gm.stats)}
          setting={parseOrdem2CampaignRules(campaign.characterRules).setting}
        />
      ) : null}

      {isGm && creature.gm && campaign.systemId === 'cyberpunk-red' ? (
        <>
          <CyberpunkEnemyView
            name={creature.name}
            stats={parseCyberpunkStatBlock(creature.gm.stats)}
          />
          {canManage ? (
            <CyberpunkEnemyEditor
              creatureId={creature.id}
              stats={parseCyberpunkStatBlock(creature.gm.stats)}
              gm={{ notes: creature.gm.notes, secrets: creature.gm.secrets }}
            />
          ) : null}
        </>
      ) : null}

      {isGm && creature.gm && campaign.systemId === 'assimilacao' ? (
        <>
          <AssimilacaoThreatView
            name={creature.name}
            stats={parseAssimilacaoStatBlock(creature.gm.stats)}
          />
          {canManage ? (
            <AssimilacaoThreatEditor
              creatureId={creature.id}
              stats={parseAssimilacaoStatBlock(creature.gm.stats)}
              gm={{ notes: creature.gm.notes, secrets: creature.gm.secrets }}
            />
          ) : null}
        </>
      ) : null}

      {isGm && creature.gm && campaign.systemId === 'tormenta20' ? (
        <>
          <T20ThreatView name={creature.name} stats={parseT20StatBlock(creature.gm.stats)} />
          <T20TreasureRoller
            tables={treasureTables}
            defaultNd={parseT20StatBlock(creature.gm.stats).challenge}
          />
          {canManage ? (
            <T20ThreatEditor
              creatureId={creature.id}
              stats={parseT20StatBlock(creature.gm.stats)}
              gm={{ notes: creature.gm.notes, secrets: creature.gm.secrets }}
              book={t20Book}
            />
          ) : null}
        </>
      ) : null}
      {isGm ? (
        <Card>
          <CardHeader
            icon={<CalendarClock className="h-5 w-5" aria-hidden="true" />}
            title="Aparece nas sessões"
            description="Roteiros que citam esta criatura em um bloco de NPC ou monstro."
          />
          {appearances.length === 0 ? (
            <p className="text-sm text-fg-muted">Nenhum roteiro cita esta criatura ainda.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {appearances.map((session) => (
                <li key={session.id}>
                  <Link
                    href={sessionPath(campaign.id, session.id, '/editar') as Route}
                    className="flex items-center justify-between gap-3 py-2 text-sm hover:text-fg-accent"
                  >
                    <span>
                      {sessionLabel(session)}: {session.title}
                    </span>
                    <span className="text-xs text-fg-muted">
                      {sessionStatusLabels[session.status as SessionStatus] ?? session.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      ) : null}
    </div>
  );
}
