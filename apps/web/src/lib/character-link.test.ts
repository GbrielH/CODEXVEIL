import { AppError } from '@codexveil/domain';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  getCharacter: vi.fn(),
  getCampaign: vi.fn(),
  listCampaignCharacters: vi.fn(),
  setCharacterCampaign: vi.fn(),
  setCharacterCampaignWithAnswers: vi.fn(),
}));

vi.mock('@codexveil/database', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...db,
}));

const { linkCharacterToCampaign, unlinkCharacter } = await import('./character-link');

const client = {} as never;
const PLAYER = 'player-1';
const CHAR = '11111111-1111-4111-8111-111111111111';
const CAMP = '22222222-2222-4222-8222-222222222222';

const character = (extra: object = {}) => ({
  id: CHAR,
  ownerId: PLAYER,
  name: 'Tomás de Teste',
  systemId: 'cyberpunk-red',
  sheet: {},
  campaign: null,
  ...extra,
});
const campaign = (extra: object = {}) => ({
  id: CAMP,
  name: 'Campanha de Teste',
  systemId: 'cyberpunk-red',
  status: 'active',
  role: 'player',
  creationQuestions: [] as string[],
  characterRules: null,
  ...extra,
});

describe('vincular personagem já criado a uma campanha', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.getCharacter.mockResolvedValue(character());
    db.getCampaign.mockResolvedValue(campaign());
    db.listCampaignCharacters.mockResolvedValue([]);
  });

  it('jogador convidado vincula de verdade a própria ficha', async () => {
    const result = await linkCharacterToCampaign(client, PLAYER, {
      characterId: CHAR,
      campaignId: CAMP,
    });
    expect(result).toEqual({
      ok: true,
      characterId: CHAR,
      campaignId: CAMP,
      characterName: 'Tomás de Teste',
    });
    expect(db.setCharacterCampaign).toHaveBeenCalledWith(client, CHAR, CAMP);
  });

  it('ficha de outra pessoa não é encontrada', async () => {
    db.getCharacter.mockResolvedValue(character({ ownerId: 'outra-pessoa' }));
    const result = await linkCharacterToCampaign(client, PLAYER, {
      characterId: CHAR,
      campaignId: CAMP,
    });
    expect(result).toMatchObject({ ok: false, code: 'nao_encontrado' });
    expect(db.setCharacterCampaign).not.toHaveBeenCalled();
  });

  it('mestre não vincula personagem de jogador; campanha arquivada não recebe', async () => {
    db.getCampaign.mockResolvedValue(campaign({ role: 'gm' }));
    expect(
      await linkCharacterToCampaign(client, PLAYER, { characterId: CHAR, campaignId: CAMP }),
    ).toMatchObject({ ok: false, code: 'sem_permissao' });
    db.getCampaign.mockResolvedValue(campaign({ status: 'archived' }));
    expect(
      await linkCharacterToCampaign(client, PLAYER, { characterId: CHAR, campaignId: CAMP }),
    ).toMatchObject({ ok: false, code: 'validacao' });
    expect(db.setCharacterCampaign).not.toHaveBeenCalled();
  });

  it('sistema diferente e segundo personagem na mesma campanha são recusados', async () => {
    db.getCampaign.mockResolvedValue(campaign({ systemId: 'dnd5e' }));
    expect(
      await linkCharacterToCampaign(client, PLAYER, { characterId: CHAR, campaignId: CAMP }),
    ).toMatchObject({ ok: false, code: 'validacao' });
    db.getCampaign.mockResolvedValue(campaign());
    db.listCampaignCharacters.mockResolvedValue([{ id: 'outro', ownerId: PLAYER, name: 'Outro' }]);
    expect(
      await linkCharacterToCampaign(client, PLAYER, { characterId: CHAR, campaignId: CAMP }),
    ).toMatchObject({ ok: false, code: 'conflito' });
  });

  it('perguntas do mestre: sem resposta lista o que falta; respondidas vão junto', async () => {
    db.getCampaign.mockResolvedValue(campaign({ creationQuestions: ['De onde você vem?'] }));
    expect(
      await linkCharacterToCampaign(client, PLAYER, { characterId: CHAR, campaignId: CAMP }),
    ).toMatchObject({ ok: false, code: 'validacao', issues: ['De onde você vem?'] });
    const result = await linkCharacterToCampaign(client, PLAYER, {
      characterId: CHAR,
      campaignId: CAMP,
      answers: [{ question: 'De onde você vem?', answer: ' Do porto ' }],
    });
    expect(result.ok).toBe(true);
    expect(db.setCharacterCampaignWithAnswers).toHaveBeenCalledWith(client, CHAR, CAMP, [
      { question: 'De onde você vem?', answer: 'Do porto' },
    ]);
  });

  it('recusa do banco mantém o motivo; falha inesperada não vira "ficha inválida"', async () => {
    const input = { characterId: CHAR, campaignId: CAMP };
    db.setCharacterCampaign.mockRejectedValueOnce(new AppError('forbidden'));
    expect(await linkCharacterToCampaign(client, PLAYER, input)).toMatchObject({
      ok: false,
      code: 'sem_permissao',
    });
    db.setCharacterCampaign.mockRejectedValueOnce(new AppError('network'));
    await expect(linkCharacterToCampaign(client, PLAYER, input)).rejects.toMatchObject({
      code: 'network',
    });
  });

  it('já vinculado responde ok sem gravar de novo; desvincular tira da campanha', async () => {
    db.getCharacter.mockResolvedValue(character({ campaign: { id: CAMP } }));
    expect(
      (await linkCharacterToCampaign(client, PLAYER, { characterId: CHAR, campaignId: CAMP })).ok,
    ).toBe(true);
    expect(db.setCharacterCampaign).not.toHaveBeenCalled();
    expect(await unlinkCharacter(client, PLAYER, CHAR)).toMatchObject({
      ok: true,
      campaignId: null,
    });
    expect(db.setCharacterCampaign).toHaveBeenCalledWith(client, CHAR, null);
  });
});
