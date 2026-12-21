import {
  getCharacterAnswers,
  getCampaign,
  characterAccessInput,
  listCharacterAbilities,
  listCharacterConditions,
  listCharacterItems,
  listCharacterResources,
  listMyCampaigns,
  signedMediaUrls,
} from '@codexveil/database';
import { DeleteCharacterCard } from '@/components/characters/delete-character';
import { canEditCharacterPlayState, canEditCharacterSheet } from '@codexveil/domain';
import { findSystem } from '@codexveil/rpg-systems';
import { parseDnd5eSheet } from '@codexveil/rpg-systems/dnd5e';
import { parseT20Sheet } from '@codexveil/rpg-systems/tormenta20';
import {
  parseAssimilacaoCampaignRules,
  parseAssimilacaoSheet,
} from '@codexveil/rpg-systems/assimilacao';
import { parseTriangleAgencySheet } from '@codexveil/rpg-systems/triangle-agency';
import { parseCyberpunkSheet } from '@codexveil/rpg-systems/cyberpunk-red';
import { parseOrdem2Sheet } from '@codexveil/rpg-systems/ordem2';
import { parseSdsCampaignRules, parseSdsSheet } from '@codexveil/rpg-systems/som-das-seis';
import { Dnd5eSheetScreen } from '@/components/sheets/dnd5e/sheet-screen';
import { T20SheetScreen } from '@/components/sheets/t20/sheet-screen';
import { AssimilacaoSheetScreen } from '@/components/sheets/assimilacao/sheet-screen';
import { TriangleAgencySheetScreen } from '@/components/sheets/triangle-agency/sheet-screen';
import { CyberpunkSheetScreen } from '@/components/sheets/cyberpunk-red/sheet-screen';
import { Ordem2SheetScreen } from '@/components/sheets/ordem2/sheet-screen';
import { SomDasSeisSheetScreen } from '@/components/sheets/som-das-seis/sheet-screen';
import type { Route } from 'next';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { ErrorState } from '@/components/ui/states';
import { campaignPath } from '@/lib/routes';
import { Card } from '@/components/ui/card';
import { CreationAnswersView } from '@/components/characters/creation-answers';
import { ShareCharacterCard } from '@/components/friends/share-character-card';
import { PortraitShareToggle } from '@/components/characters/portrait-share-toggle';
import { ItemCatalogProvider } from '@/components/sheets/item-catalog';
import {
  campaignBookPacks,
  loadAssimilacaoSources,
  loadCyberpunkBook,
  loadBookSources,
  loadT20Sources,
  ownReadyBookPacks,
  packsOfSystem,
} from '@/lib/books';
import { loadCharacterOrNotFound } from '@/lib/characters';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/** O que a ficha do Cyberpunk RED usa do livro (a criação lê também papéis e lifepath). */
const CP_SHEET_BOOK_KINDS = ['cp_gear', 'cp_cyberware', 'cp_program', 'cp_injury', 'cp_table'];

/**
 * Ficha completa (aba "Personagens") ou de mesa (aba "Meu personagem" da campanha), carregada
 * no servidor com as mesmas regras de acesso.
 */
export async function CharacterSheet({
  characterId,
  variant = 'full',
}: {
  characterId: string;
  variant?: 'full' | 'campaign';
}) {
  const { user, character } = await loadCharacterOrNotFound(characterId);
  const supabase = await createSupabaseServerClient();
  const [resources, conditions, items, abilities, campaigns, portraits] = await Promise.all([
    listCharacterResources(supabase, character.id),
    listCharacterConditions(supabase, character.id),
    listCharacterItems(supabase, character.id),
    listCharacterAbilities(supabase, character.id),
    character.viewer.isOwner ? listMyCampaigns(supabase, user.id) : Promise.resolve([]),
    signedMediaUrls(supabase, [character.portraitPath]),
  ]);

  const access = characterAccessInput(character);
  const permissions = {
    canEditSheet: canEditCharacterSheet(access),
    canEditPlay: canEditCharacterPlayState(access),
    isOwner: character.viewer.isOwner,
    // Quem cuida da ficha de um NPC é o mestre: vê o que o jogador não vê (Humanidade em números).
    isGm: character.viewer.membership?.role === 'gm' || character.npc !== null,
  };

  // Livros para a subida de nível: os liberados na campanha do personagem ou, em fichas pessoais, só os
  // livros escolhidos na criação (gravados na ficha) entre os importados pelo dono.
  const identity = (character.sheet as { identity?: { sourcebooks?: unknown } } | null)?.identity;
  const sheetBooks = Array.isArray(identity?.sourcebooks)
    ? identity.sourcebooks.filter((id): id is string => typeof id === 'string')
    : [];
  // Mesmos livros alimentam o catálogo "Escolher do livro" do inventário.
  const homeCampaignId = character.campaign?.id ?? character.npc?.campaignId ?? null;
  const campaign =
    (permissions.canEditSheet || permissions.canEditPlay) && homeCampaignId
      ? await getCampaign(supabase, homeCampaignId, user.id)
      : null;
  const activePacks = !(permissions.canEditSheet || permissions.canEditPlay)
    ? []
    : campaign
      ? await campaignBookPacks(supabase, campaign)
      : character.viewer.isOwner
        ? (await ownReadyBookPacks(supabase, user.id)).filter((pack) =>
            sheetBooks.includes(pack.bookKey),
          )
        : [];
  const catalogBooks = {
    systemId: character.systemId,
    packs: packsOfSystem(activePacks, character.systemId).map((pack) => ({
      id: pack.id,
      name: pack.name,
    })),
  };
  let books: Awaited<ReturnType<typeof loadBookSources>> = [];
  if (permissions.canEditSheet && character.systemId === 'dnd5e') {
    books = await loadBookSources(supabase, activePacks);
  }

  const system = findSystem(character.systemId);
  // Excluir a ficha fica numa aba só (Evolução; onde não há, a última), nunca embaixo de todas.
  const ownerDeleteCard =
    variant === 'full' && permissions.isOwner ? (
      <DeleteCharacterCard
        characterId={character.id}
        name={character.name}
        portraitPath={character.portraitPath}
        className="border-ember-400/40"
      />
    ) : null;
  let content;
  if (system?.id === 'dnd5e') {
    let sheet;
    try {
      sheet = parseDnd5eSheet(character.sheet);
    } catch (error) {
      console.error('[codexveil] ficha D&D 5e inválida', character.id, error);
    }
    content = sheet ? (
      <Dnd5eSheetScreen
        character={{
          id: character.id,
          name: character.name,
          ownerName: character.ownerName,
          version: character.version,
          portraitPath: character.portraitPath,
          portraitUrl: character.portraitPath ? (portraits[character.portraitPath] ?? null) : null,
          campaign: character.campaign
            ? {
                id: character.campaign.id,
                name: character.campaign.name,
                status: character.campaign.status,
              }
            : null,
          grantedLevel: character.grantedLevel,
        }}
        sheet={sheet}
        resources={resources}
        conditions={conditions}
        items={items}
        abilities={abilities}
        permissions={permissions}
        variant={variant}
        books={books}
        shareCard={
          character.viewer.isOwner ? (
            <>
              <ShareCharacterCard characterId={character.id} ownerId={character.ownerId} />
              {character.campaign ? (
                <PortraitShareToggle characterId={character.id} initial={character.sharePortrait} />
              ) : null}
            </>
          ) : null
        }
        campaigns={campaigns
          // Só campanhas em que o dono é jogador: mestres não vinculam personagens às próprias mesas.
          .filter(
            (campaign) =>
              campaign.status === 'active' &&
              campaign.role === 'player' &&
              campaign.systemId === character.systemId,
          )
          .map((campaign) => ({
            id: campaign.id,
            name: campaign.name,
            characterRules: campaign.characterRules,
            creationQuestions: campaign.creationQuestions,
          }))}
      />
    ) : (
      <ErrorState
        title="Não foi possível abrir a ficha"
        description="Os dados desta ficha não seguem o formato esperado. Nada foi alterado; contate o suporte informando o personagem."
      />
    );
  } else if (system?.id === 'tormenta20') {
    // Livros para a subida de nível: os da campanha do personagem ou, em fichas pessoais, os do dono.
    // Também para quem só joga: os ataques usam as armas do livro (dano e crítico).
    let t20Sources: Awaited<ReturnType<typeof loadT20Sources>> = [];
    if (permissions.canEditSheet || permissions.canEditPlay) {
      t20Sources = await loadT20Sources(supabase, activePacks);
    }
    let sheet;
    try {
      sheet = parseT20Sheet(character.sheet);
    } catch (error) {
      console.error('[codexveil] ficha Tormenta20 inválida', character.id, error);
    }
    content = sheet ? (
      <T20SheetScreen
        shareCard={
          character.viewer.isOwner ? (
            <>
              <ShareCharacterCard characterId={character.id} ownerId={character.ownerId} />
              {character.campaign ? (
                <PortraitShareToggle characterId={character.id} initial={character.sharePortrait} />
              ) : null}
            </>
          ) : null
        }
        campaigns={campaigns
          .filter(
            (campaign) =>
              campaign.status === 'active' &&
              campaign.role === 'player' &&
              campaign.systemId === character.systemId,
          )
          .map((campaign) => ({
            id: campaign.id,
            name: campaign.name,
            characterRules: campaign.characterRules,
            creationQuestions: campaign.creationQuestions,
          }))}
        character={{
          id: character.id,
          name: character.name,
          ownerName: character.ownerName,
          version: character.version,
          portraitUrl: character.portraitPath ? (portraits[character.portraitPath] ?? null) : null,
          campaign: character.campaign
            ? { id: character.campaign.id, name: character.campaign.name }
            : null,
          grantedLevel: character.grantedLevel,
          portraitPath: character.portraitPath,
        }}
        sheet={sheet}
        resources={resources}
        conditions={conditions}
        items={items}
        abilities={abilities}
        permissions={{
          canEditSheet: permissions.canEditSheet,
          canEditPlay: permissions.canEditPlay,
          isGm: permissions.isGm,
          isOwner: permissions.isOwner,
        }}
        sources={t20Sources}
        variant={variant}
      />
    ) : (
      <ErrorState
        title="Não foi possível abrir a ficha"
        description="Os dados desta ficha não seguem o formato do Tormenta20. Nada foi alterado."
      />
    );
  } else if (system?.id === 'assimilacao') {
    // Ficha pessoal: todos os livros prontos do dono (a criação não grava a lista na ficha).
    const assimPacks = campaign
      ? activePacks
      : character.viewer.isOwner
        ? await ownReadyBookPacks(supabase, user.id)
        : [];
    const assimSources =
      permissions.canEditSheet || permissions.canEditPlay
        ? await loadAssimilacaoSources(supabase, assimPacks)
        : [];
    let sheet;
    try {
      sheet = parseAssimilacaoSheet(character.sheet);
    } catch (error) {
      console.error('[codexveil] ficha Assimilação inválida', character.id, error);
    }
    content = sheet ? (
      <AssimilacaoSheetScreen
        shareCard={
          character.viewer.isOwner ? (
            <>
              <ShareCharacterCard characterId={character.id} ownerId={character.ownerId} />
              {character.campaign ? (
                <PortraitShareToggle characterId={character.id} initial={character.sharePortrait} />
              ) : null}
            </>
          ) : null
        }
        campaigns={campaigns
          .filter(
            (campaign) =>
              campaign.status === 'active' &&
              campaign.role === 'player' &&
              campaign.systemId === character.systemId,
          )
          .map((campaign) => ({
            id: campaign.id,
            name: campaign.name,
            characterRules: campaign.characterRules,
            creationQuestions: campaign.creationQuestions,
          }))}
        character={{
          id: character.id,
          name: character.name,
          ownerName: character.ownerName,
          version: character.version,
          portraitUrl: character.portraitPath ? (portraits[character.portraitPath] ?? null) : null,
          portraitPath: character.portraitPath,
          campaign: character.campaign
            ? { id: character.campaign.id, name: character.campaign.name }
            : null,
        }}
        scarcityCap={
          character.campaign
            ? parseAssimilacaoCampaignRules(
                campaigns.find((campaign) => campaign.id === character.campaign?.id)
                  ?.characterRules,
              ).scarcityCap
            : null
        }
        sheet={sheet}
        resources={resources}
        permissions={{
          canEditSheet: permissions.canEditSheet,
          canEditPlay: permissions.canEditPlay,
          isGm: permissions.isGm,
          isOwner: permissions.isOwner,
        }}
        sources={assimSources}
        variant={variant}
      />
    ) : (
      <ErrorState
        title="Não foi possível abrir a ficha"
        description="Os dados desta ficha não seguem o formato do Assimilação RPG. Nada foi alterado."
      />
    );
  } else if (system?.id === 'cyberpunk-red') {
    // Na campanha, o livro que o mestre liberou; na ficha pessoal, o do próprio dono.
    const cyberpunkPacks = campaign
      ? // NPC feito com o livro do mestre antes de ele ser liberado na campanha: vale o dele.
        character.npc && !packsOfSystem(activePacks, 'cyberpunk-red').length
        ? await ownReadyBookPacks(supabase, user.id)
        : activePacks
      : character.viewer.isOwner
        ? await ownReadyBookPacks(supabase, user.id)
        : [];
    const cyberpunkBook = await loadCyberpunkBook(supabase, cyberpunkPacks, CP_SHEET_BOOK_KINDS);
    let sheet;
    try {
      sheet = parseCyberpunkSheet(character.sheet);
    } catch (error) {
      console.error('[codexveil] ficha Cyberpunk RED inválida', character.id, error);
    }
    content = sheet ? (
      <>
        <CyberpunkSheetScreen
          character={{
            id: character.id,
            name: character.name,
            version: character.version,
            campaign: character.campaign
              ? { id: character.campaign.id, name: character.campaign.name }
              : null,
            portraitPath: character.portraitPath,
            portraitUrl: character.portraitPath ? (portraits[character.portraitPath] ?? null) : null,
          }}
          sheet={sheet}
          resources={resources}
          book={cyberpunkBook}
          permissions={permissions}
          variant={variant}
          npc={character.npc}
          deleteCard={ownerDeleteCard}
        />
      </>
    ) : (
      <ErrorState
        title="Não foi possível abrir a ficha"
        description="Os dados desta ficha não seguem o formato do Cyberpunk RED. Nada foi alterado."
      />
    );
  } else if (system?.id === 'ordem2') {
    let sheet;
    try {
      sheet = parseOrdem2Sheet(character.sheet);
    } catch (error) {
      console.error('[codexveil] ficha Ordem Paranormal 2 inválida', character.id, error);
    }
    content = sheet ? (
      <>
        <Ordem2SheetScreen
          character={{
            id: character.id,
            name: character.name,
            version: character.version,
            campaign: character.campaign
              ? { id: character.campaign.id, name: character.campaign.name }
              : null,
          }}
          sheet={sheet}
          resources={resources}
          permissions={permissions}
          variant={variant}
          deleteCard={ownerDeleteCard}
        />
      </>
    ) : (
      <ErrorState
        title="Não foi possível abrir a ficha"
        description="Os dados desta ficha não seguem o formato do Ordem Paranormal 2. Nada foi alterado."
      />
    );
  } else if (system?.id === 'triangle-agency') {
    let sheet;
    try {
      sheet = parseTriangleAgencySheet(character.sheet);
    } catch (error) {
      console.error('[codexveil] ficha Triangle Agency inválida', character.id, error);
    }
    content = sheet ? (
      <>
        <TriangleAgencySheetScreen
          character={{
            id: character.id,
            name: character.name,
            version: character.version,
            campaign: character.campaign
              ? { id: character.campaign.id, name: character.campaign.name }
              : null,
          }}
          sheet={sheet}
          permissions={permissions}
          variant={variant}
          deleteCard={ownerDeleteCard}
        />
      </>
    ) : (
      <ErrorState
        title="Não foi possível abrir a ficha"
        description="Os dados desta ficha não seguem o formato do Triangle Agency. Nada foi alterado."
      />
    );
  } else if (system?.id === 'som-das-seis') {
    let sheet;
    try {
      sheet = parseSdsSheet(character.sheet);
    } catch (error) {
      console.error('[codexveil] ficha O Som das Seis inválida', character.id, error);
    }
    content = sheet ? (
      <>
        <SomDasSeisSheetScreen
          character={{
            id: character.id,
            name: character.name,
            version: character.version,
            campaign: character.campaign
              ? { id: character.campaign.id, name: character.campaign.name }
              : null,
            portraitPath: character.portraitPath,
            portraitUrl: character.portraitPath ? (portraits[character.portraitPath] ?? null) : null,
          }}
          sheet={sheet}
          rules={parseSdsCampaignRules(campaign?.characterRules)}
          permissions={permissions}
          variant={variant}
          deleteCard={ownerDeleteCard}
        />
      </>
    ) : (
      <ErrorState
        title="Não foi possível abrir a ficha"
        description="Os dados desta ficha não seguem o formato de O Som das Seis. Nada foi alterado."
      />
    );
  } else {
    content = (
      <ErrorState
        title="Sistema não suportado"
        description={`Esta versão do Codexveil ainda não tem fichas para o sistema “${character.systemId}”.`}
      />
    );
  }

  // Respostas às perguntas do mestre: o banco só entrega ao dono e ao mestre.
  const answers = character.campaign
    ? await getCharacterAnswers(supabase, character.id).catch(() => null)
    : null;
  return (
    <ItemCatalogProvider value={catalogBooks}>
      {variant === 'full' && character.campaign && character.viewer.isOwner ? (
        // Fora da campanha a ficha rola só para você: sem trava de sessão e sem ir ao mural.
        <Alert tone="info" className="mb-4">
          As rolagens feitas aqui ficam só com você e não vão ao mural do mestre. Para rolar na
          mesa, abra a ficha pela campanha{' '}
          <Link
            href={campaignPath(character.campaign.id, '/personagem') as Route}
            className="font-medium underline underline-offset-2"
          >
            {character.campaign.name} → Meu personagem
          </Link>
          .
        </Alert>
      ) : null}
      {content}
      {answers?.length ? (
        <Card className="mt-6">
          <CreationAnswersView
            answers={answers}
            editable={
              character.viewer.isOwner && character.campaign
                ? { characterId: character.id, campaignId: character.campaign.id }
                : null
            }
          />
        </Card>
      ) : null}
    </ItemCatalogProvider>
  );
}
