import {
  listBlockBranches,
  listBoardsWithItems,
  listCampaignCharacters,
  listCampaignNotes,
  listCreatures,
  listSessionBlocks,
  listSessions,
  signedMediaUrls,
  type CodexveilClient,
  type SessionDetail,
} from '@codexveil/database';
import type { ComponentProps } from 'react';
import { parseBoardItems } from '@/components/boards/board-items';
import type { SessionEditor } from '@/components/sessions/session-editor';
import { boardOptions } from './branches';

/** Tudo que o editor de roteiro precisa (a página própria e o painel do Quadro usam o mesmo). */
export async function loadSessionEditor(
  client: CodexveilClient,
  campaignId: string,
  session: SessionDetail,
): Promise<{ coverUrl: string | null; props: ComponentProps<typeof SessionEditor> }> {
  const [blocks, creatures, characters, sessions, notes, boards] = await Promise.all([
    listSessionBlocks(client, session.id),
    listCreatures(client, campaignId),
    listCampaignCharacters(client, campaignId),
    listSessions(client, campaignId),
    listCampaignNotes(client, campaignId),
    listBoardsWithItems(client, session.id),
  ]);
  const [branches, imageUrls] = await Promise.all([
    listBlockBranches(
      client,
      blocks.map((block) => block.id),
    ),
    signedMediaUrls(client, [
      ...blocks.map((block) => (block.content?.type === 'image' ? block.content.data.path : null)),
      session.coverPath,
    ]),
  ]);
  return {
    coverUrl: session.coverPath ? (imageUrls[session.coverPath] ?? null) : null,
    props: {
      campaignId,
      session,
      initialBlocks: blocks,
      initialImageUrls: imageUrls,
      branches,
      boardTargets: boards.flatMap((board) => boardOptions(board, parseBoardItems(board.items))),
      options: {
        creatures: creatures.map(({ id, name, subtitle, kind }) => ({ id, name, subtitle, kind })),
        characters: characters.map(({ id, name }) => ({ id, name })),
        sessions: sessions
          .filter((entry) => entry.id !== session.id)
          .map(({ id, number, title }) => ({ id, number, title })),
        notes: notes.map(({ id, title }) => ({ id, title })),
      },
    },
  };
}
