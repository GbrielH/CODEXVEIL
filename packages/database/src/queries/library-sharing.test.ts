import { describe, expect, it, vi } from 'vitest';
import type { CodexveilClient } from '../client';
import type { CampaignHandout } from './handouts';
import type { LibraryEntry, LibraryFolder } from './library-folders';
import {
  changeLibraryBatch,
  changeLibraryShare,
  libraryBatch,
  libraryBatchMessage,
  libraryImageHandout,
  libraryShareStatus,
  libraryShares,
  npcLibraryShare,
  type LibraryShare,
} from './library-sharing';

const campaignId = 'campanha';
const photo: LibraryEntry = {
  id: 'foto',
  folderId: 'pasta',
  creatureId: null,
  characterId: null,
  itemId: null,
  mapId: null,
  imagePath: 'campaigns/campanha/maps/original.webp',
  title: 'Título privado',
  body: 'Segredo do mestre',
  sortOrder: 0,
};

const folder: LibraryFolder = {
  id: 'pasta',
  campaignId,
  kind: 'pasta',
  parentId: null,
  name: 'Cena',
  sortOrder: 0,
  entries: [photo, { ...photo, id: 'nota', imagePath: null }],
};

const restricted: CampaignHandout = {
  id: 'copia',
  campaignId,
  title: 'Imagem da Biblioteca',
  body: '',
  imagePath: 'campaigns/campanha/handouts/copia/biblioteca-foto.webp',
  filePath: null,
  fileName: null,
  audience: 'characters',
  characterIds: ['escolhido'],
  speechColor: null,
  isRevealed: false,
  revealedAt: null,
  createdAt: '',
  updatedAt: '',
};

describe('visibilidade rápida da Biblioteca', () => {
  it('começa escondida e não leva a anotação nem o título privado', () => {
    const shares = libraryShares(campaignId, [], [], [], [folder], [], []);
    expect(shares.foto).toMatchObject({ kind: 'image', visible: false, handoutId: null });
    expect(shares.nota).toBeUndefined();
    expect(JSON.stringify(shares)).not.toContain(photo.body);
    expect(JSON.stringify(shares)).not.toContain(photo.title);
  });

  it('localiza a cópia pelo cartão e pela campanha, sem depender do nome da pasta', () => {
    expect(libraryImageHandout([restricted], campaignId, 'foto')).toBe(restricted);
    expect(libraryImageHandout([restricted], 'outra', 'foto')).toBeUndefined();
    expect(libraryImageHandout([restricted], campaignId, 'fot')).toBeUndefined();
    expect(
      libraryImageHandout([{ ...restricted, id: 'outra' }], campaignId, 'foto'),
    ).toBeUndefined();
  });

  it('preserva o público restrito e avisa quem vê', () => {
    const shares = libraryShares(campaignId, [], [], [], [folder], [], [restricted]);
    const share = shares.foto;
    if (!share) throw new Error('Faltou a imagem');
    expect(share).toMatchObject({ restricted: true, handoutId: 'copia' });
    expect(libraryShareStatus(share)).toBe('Escondida');
    expect(libraryShareStatus(share, true)).toBe('Jogadores escolhidos veem');
    expect(libraryBatchMessage([share], true)).toContain('jogadores escolhidos');
  });

  it('não inclui uma revelação editada no lote de imagens', () => {
    const shares = libraryShares(
      campaignId,
      [],
      [],
      [],
      [folder],
      [],
      [{ ...restricted, body: 'Texto acrescentado pelo mestre' }],
    );
    expect(libraryBatch([shares.foto], true)).toEqual([]);
  });

  it('conta uma vez cada cartão que precisa mudar', () => {
    const item: LibraryShare = { kind: 'item', id: 'item', visible: false };
    const npc: LibraryShare = { kind: 'creature', id: 'npc', visible: true };
    const entries = [undefined, item, item, npc];
    expect(libraryBatch(entries, true)).toEqual([item]);
    expect(libraryBatch(entries, false)).toEqual([npc]);
    expect(libraryBatchMessage([item], true)).toContain('1 cartão');
  });

  it('a ficha completa não envia seu conteúdo nem o resumo automático', () => {
    const sheet = {
      id: 'npc',
      name: 'A viajante',
      npcKind: 'npc' as const,
      portraitPath: 'characters/npc/foto.webp',
      sheet: { level: 15, secret: 'espiã' },
    };
    const share = npcLibraryShare(sheet);
    expect(share).toMatchObject({ visible: false, cardId: null });
    expect(share).not.toHaveProperty('sheet');
    expect(share).not.toHaveProperty('subtitle');
    expect(JSON.stringify(share)).not.toContain('espiã');
  });

  it('libera o cartão e limpa atributos no mesmo comando', async () => {
    const select = vi.fn().mockResolvedValue({ data: [{ id: 'npc' }], error: null });
    const eq = vi.fn(() => ({ select }));
    const update = vi.fn(() => ({ eq }));
    const client = { from: () => ({ update }) } as unknown as CodexveilClient;
    const share: LibraryShare = { kind: 'creature', id: 'npc', visible: false };
    const saved = await changeLibraryShare(client, campaignId, share, true);
    expect(update).toHaveBeenCalledWith({ visibility: 'members', revealed_stats: [] });
    expect(saved.visible).toBe(true);
    expect(share.visible).toBe(false);
    await changeLibraryShare(client, campaignId, saved, false);
    expect(update).toHaveBeenLastCalledWith({ visibility: 'gm' });
  });

  it('devolve só as mudanças confirmadas quando parte do lote falha', async () => {
    const select = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ id: 'um' }], error: null })
      .mockResolvedValueOnce({ data: [], error: null });
    const client = {
      from: () => ({ update: () => ({ eq: () => ({ select }) }) }),
    } as unknown as CodexveilClient;
    const result = await changeLibraryBatch(
      client,
      campaignId,
      [
        { kind: 'item', id: 'um', visible: false },
        { kind: 'item', id: 'dois', visible: false },
      ],
      true,
    );
    expect(result.saved.um?.visible).toBe(true);
    expect(result.saved.dois).toBeUndefined();
    expect(result.failures).toHaveLength(1);
  });
});
