/**
 * Teste ao vivo da API do Muse pela HTTP: um site rodando (`CODEXVEIL_LIVE_API_URL`, ex.:
 * http://localhost:3100) ligado ao Supabase real, mais as variáveis do teste ao vivo do banco
 * (`CODEXVEIL_LIVE_SUPABASE_URL`, `_PUBLISHABLE_KEY`, `_SECRET_KEY`). Fora delas é ignorado.
 * Cria contas e dados temporários e apaga tudo no fim; nenhuma chave é impressa.
 */
import { createClient } from '@supabase/supabase-js';
import {
  API_SCOPES,
  acceptCampaignInvite,
  listCampaignCharacters,
  createApiKey,
  listApiAudit,
  revokeApiKey,
  setCharacterNpcCampaign,
  type CodexveilClient,
  type Database,
} from '@codexveil/database';
import { createDefaultAssimilacaoSheet } from '@codexveil/rpg-systems/assimilacao';
import { cyberpunkSheetSchema } from '@codexveil/rpg-systems/cyberpunk-red';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { linkCharacterToCampaign, unlinkCharacter } from '@/lib/character-link';

const api = process.env.CODEXVEIL_LIVE_API_URL;
const url = process.env.CODEXVEIL_LIVE_SUPABASE_URL;
const publishableKey = process.env.CODEXVEIL_LIVE_PUBLISHABLE_KEY;
const secretKey = process.env.CODEXVEIL_LIVE_SECRET_KEY;
const live = Boolean(api && url && publishableKey && secretKey);

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const password = `Http${runId}9x`;
const createdUserIds: string[] = [];
const createdCampaigns: string[] = [];
const createdImages: string[] = [];
/** PNG de 1×1 pixel. */
const PNG =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

const newClient = (key: string): CodexveilClient =>
  createClient<Database>(url ?? '', key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

async function createLiveUser(admin: CodexveilClient, role: string) {
  const email = `codexveil-muse-http-${runId}-${role}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: `[TESTE] ${role}` },
  });
  if (error) throw error;
  createdUserIds.push(data.user.id);
  const client = newClient(publishableKey ?? '');
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, client };
}

type Json = Record<string, unknown> & {
  erro?: { codigo: string; mensagem: string; campo?: string };
};

async function call(
  key: string | null,
  method: string,
  path: string,
  body?: unknown,
  headers = {},
) {
  const response = await fetch(`${api}/api/v1/${path}`, {
    method,
    headers: {
      ...(key ? { authorization: `Bearer ${key}` } : {}),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? null : JSON.stringify(body),
  });
  const text = await response.text();
  return {
    status: response.status,
    headers: response.headers,
    body: (text ? JSON.parse(text) : null) as Json,
  };
}

describe.skipIf(!live)('API do Muse pela HTTP (site + Supabase real)', () => {
  let admin: CodexveilClient;
  let gm: Awaited<ReturnType<typeof createLiveUser>>;
  let player: Awaited<ReturnType<typeof createLiveUser>>;
  const key = { gm: '', read: '', player: '' };
  let readKeyId = '';
  let campaignId = '';
  let campaignName = '';
  let sessionId = '';

  beforeAll(async () => {
    admin = newClient(secretKey ?? '');
    gm = await createLiveUser(admin, 'mestre');
    player = await createLiveUser(admin, 'jogador');
    const all = API_SCOPES;
    key.gm = (
      await createApiKey(gm.client, { name: '[TESTE] Muse', scopes: all, expiresAt: null })
    ).key;
    const read = await createApiKey(gm.client, {
      name: '[TESTE] leitura',
      scopes: ['ler'],
      expiresAt: null,
    });
    key.read = read.key;
    readKeyId = read.id;
    key.player = (
      await createApiKey(player.client, { name: '[TESTE] jogador', scopes: all, expiresAt: null })
    ).key;
  }, 120_000);

  afterAll(async () => {
    if (!admin) return;
    if (createdImages.length) await admin.storage.from('campaign-media').remove(createdImages);
    for (const id of createdCampaigns) await admin.from('campaigns').delete().eq('id', id);
    for (const id of createdUserIds) await admin.auth.admin.deleteUser(id);
  }, 120_000);

  it('health, whoami e erros de chave', async () => {
    expect((await call(null, 'GET', 'health')).body).toMatchObject({ status: 'ok' });
    const who = await call(key.gm, 'GET', 'whoami');
    expect(who.status).toBe(200);
    expect(who.body).toMatchObject({ dono: { id: gm.id }, chave: { nome: '[TESTE] Muse' } });
    expect((await call(null, 'GET', 'whoami')).body.erro?.codigo).toBe('chave_invalida');
    const wrong = await call(`cvk_${'z'.repeat(48)}`, 'GET', 'whoami');
    expect([wrong.status, wrong.body.erro?.codigo]).toEqual([401, 'chave_invalida']);
  }, 120_000);

  it('campanha: validação, idempotência, leitura, convite', async () => {
    const bad = await call(key.gm, 'POST', 'campanhas', { name: 'a', systemId: 'dnd5e' });
    expect([bad.status, bad.body.erro?.campo]).toEqual([422, 'name']);
    campaignName = `[TESTE] Muse HTTP ${runId}`;
    const body = { name: campaignName, systemId: 'assimilacao', description: 'Teste da API.' };
    const first = await call(key.gm, 'POST', 'campanhas', body, {
      'idempotency-key': `c-${runId}`,
    });
    expect(first.status).toBe(201);
    campaignId = String(first.body.id);
    createdCampaigns.push(campaignId);
    const again = await call(key.gm, 'POST', 'campanhas', body, {
      'idempotency-key': `c-${runId}`,
    });
    expect(again.body.id).toBe(campaignId);
    expect(again.headers.get('idempotent-replayed')).toBe('true');
    expect((await call(key.gm, 'GET', `campanhas/${campaignId}`)).status).toBe(200);
    expect(
      (await call(key.gm, 'GET', 'campanhas/11111111-1111-4111-8111-111111111111')).status,
    ).toBe(404);
    const denied = await call(key.read, 'POST', 'campanhas', body);
    expect([denied.status, denied.body.erro?.codigo]).toEqual([403, 'sem_permissao']);
    const invite = await call(key.gm, 'POST', `campanhas/${campaignId}/convites`, { maxUses: 1 });
    expect(invite.status).toBe(201);
    expect(String(invite.body.link)).toContain(`/convite/${String(invite.body.codigo)}`);
    await acceptCampaignInvite(player.client, String(invite.body.codigo));
  }, 120_000);

  it('sessão, roteiro e liberar com confirmação de trecho não marcado', async () => {
    const session = await call(key.gm, 'POST', `campanhas/${campaignId}/sessoes`, {
      title: 'Sessão 1',
    });
    expect(session.status).toBe(201);
    sessionId = String(session.body.id);
    const block = (text: string, extra = {}) =>
      call(key.gm, 'POST', `sessoes/${sessionId}/roteiro`, {
        content: { type: 'paragraph', data: { text } },
        ...extra,
      });
    const marked = await block('Marcado', { revealable: true });
    const unmarked = await block('Não marcado');
    await call(key.gm, 'POST', `sessoes/${sessionId}/roteiro`, {
      content: { type: 'gm_note', data: { text: 'Só do mestre' } },
    });
    const ids = [marked.body.id, unmarked.body.id];
    const refused = await call(key.gm, 'POST', `sessoes/${sessionId}/liberar`, { blocos: ids });
    expect([refused.status, refused.body.erro?.campo]).toEqual([422, 'confirmar_nao_marcados']);
    const released = await call(key.gm, 'POST', `sessoes/${sessionId}/liberar`, {
      blocos: ids,
      confirmar_nao_marcados: true,
    });
    expect(released.body.liberados).toEqual(ids);
    const seen = await call(key.player, 'GET', `sessoes/${sessionId}/roteiro`);
    expect((seen.body.itens as { id: string }[]).map((entry) => entry.id)).toEqual(ids);
    const hijack = await call(key.player, 'POST', `sessoes/${sessionId}/ocultar`, { blocos: ids });
    expect(hijack.status).toBeGreaterThanOrEqual(400);
  }, 120_000);

  it('NPC com segredo, liberar, quadro, mapa com névoa e token', async () => {
    const npc = await call(key.gm, 'POST', `campanhas/${campaignId}/npcs`, {
      name: 'Velha do farol',
      mestre: { segredos: 'Apagou a luz.' },
    });
    expect(npc.status).toBe(201);
    const npcId = String(npc.body.id);
    expect((await call(key.player, 'GET', `npcs/${npcId}`)).status).toBe(404);
    await call(key.gm, 'POST', `npcs/${npcId}/liberar`);
    const shown = await call(key.player, 'GET', `npcs/${npcId}`);
    expect(shown.status).toBe(200);
    expect(JSON.stringify(shown.body)).not.toContain('Apagou a luz.');

    const badBoard = await call(key.gm, 'POST', `sessoes/${sessionId}/quadros`, {
      titulo: 'Plano',
      itens: [{ id: 'a', type: 'circle' }],
    });
    expect([badBoard.status, badBoard.body.erro?.campo]).toEqual([422, 'itens.0']);
    const board = await call(key.gm, 'POST', `sessoes/${sessionId}/quadros`, {
      titulo: 'Plano',
      itens: [
        { id: 'a', type: 'note', x: 0, y: 0, w: 200, h: 140, color: 'amber', text: 'Farol' },
        { id: 'b', type: 'text', x: 300, y: 0, w: 200, h: 80, text: 'Praia', size: 'md' },
        { id: 'c', type: 'arrow', from: 'a', to: 'b' },
      ],
    });
    expect(board.status).toBe(201);
    expect(board.body.items).toHaveLength(3);

    const map = await call(key.gm, 'POST', `sessoes/${sessionId}/mapas`, {
      name: 'Praia',
      showGrid: true,
      cols: 10,
      rows: 8,
    });
    const mapId = String(map.body.id);
    const token = await call(key.gm, 'POST', `mapas/${mapId}/tokens`, {
      kind: 'creature',
      creatureId: npcId,
      label: 'Velha',
      x: 2,
      y: 3,
    });
    expect(token.status).toBe(201);
    const outside = await call(key.gm, 'PATCH', `mapas/${mapId}`, { fogRevealed: [[8, 0, 5, 2]] });
    expect([outside.status, outside.body.erro?.campo]).toEqual([422, 'fogRevealed']);
    const fog = await call(key.gm, 'PATCH', `mapas/${mapId}`, {
      fogEnabled: true,
      fogRevealed: [[0, 0, 4, 4]],
    });
    expect(fog.body).toMatchObject({ fogEnabled: true, fogRevealed: [[0, 0, 4, 4]] });
    expect(
      (await call(key.gm, 'PUT', `campanhas/${campaignId}/mapa-ativo`, { mapa_id: mapId })).status,
    ).toBe(200);
    const read = await call(key.gm, 'GET', `mapas/${mapId}`);
    expect(read.body.tokens).toHaveLength(1);
    expect((await call(key.gm, 'GET', `sessoes/${sessionId}/combate`)).body).toEqual({
      encontro: null,
    });
  }, 120_000);

  it('Quadro: card de personagem, quem fala, bloqueio, elenco e liberar', async () => {
    const npc = await call(key.gm, 'POST', `campanhas/${campaignId}/npcs`, { name: 'Faroleiro' });
    const npcId = String(npc.body.id);
    const created = await call(key.gm, 'POST', `sessoes/${sessionId}/quadros`, {
      titulo: 'Narração',
      itens: [
        {
          id: 'card',
          type: 'character',
          x: 0,
          y: 0,
          w: 260,
          h: 96,
          creatureId: npcId,
          locked: true,
        },
        {
          id: 'fala',
          type: 'speech',
          x: 0,
          y: 200,
          w: 300,
          h: 140,
          color: 'rose',
          speaker: 'Faroleiro',
          text: 'Quem vem lá?',
          creatureId: npcId,
        },
        {
          id: 'nota',
          type: 'note',
          x: 400,
          y: 0,
          w: 200,
          h: 140,
          color: 'amber',
          text: 'Velha do farol',
        },
      ],
    });
    expect(created.status).toBe(201);
    const boardId = String(created.body.id);
    const items = (await call(key.gm, 'GET', `quadros/${boardId}`)).body.items as Json[];
    const person = { id: npcId, nome: 'Faroleiro', tipo: 'npc', liberado: false };
    expect(items[0]).toMatchObject({ locked: true, personagem: person });
    expect(items[1]).toMatchObject({ personagem: person });

    // Só o card entra no elenco; o nome escrito na nota não.
    const cast = await call(key.gm, 'GET', `sessoes/${sessionId}/elenco`);
    expect(JSON.stringify(cast.body)).toContain('Faroleiro');
    expect(JSON.stringify(cast.body)).not.toContain('Velha do farol');
    expect((await call(key.player, 'GET', `sessoes/${sessionId}/elenco`)).status).not.toBe(200);

    const stranger = await call(key.gm, 'POST', `sessoes/${sessionId}/quadros`, {
      titulo: 'Errado',
      itens: [{ id: 'x', type: 'character', x: 0, y: 0, w: 260, h: 96, creatureId: sessionId }],
    });
    expect([stranger.status, stranger.body.erro?.campo]).toEqual([422, 'itens.0']);

    const itemPath = `quadros/${boardId}/itens`;
    expect((await call(key.player, 'POST', `${itemPath}/card/liberar`)).status).not.toBe(200);
    expect((await call(key.player, 'GET', `npcs/${npcId}`)).status).toBe(404);
    expect((await call(key.gm, 'POST', `${itemPath}/card/liberar`)).status).toBe(200);
    expect((await call(key.player, 'GET', `npcs/${npcId}`)).status).toBe(200);
    expect((await call(key.gm, 'POST', `${itemPath}/card/ocultar`)).status).toBe(200);
    expect((await call(key.player, 'GET', `npcs/${npcId}`)).status).toBe(404);

    const unsure = await call(key.gm, 'POST', `${itemPath}/fala/liberar`);
    expect([unsure.status, unsure.body.erro?.campo]).toEqual([422, 'confirmar']);
    const speech = await call(key.gm, 'POST', `${itemPath}/fala/liberar`, { confirmar: true });
    expect(speech.body).toMatchObject({ item_id: 'fala', liberado: true });
    expect((await call(key.gm, 'POST', `${itemPath}/fala/ocultar`)).status).toBe(200);
  }, 120_000);

  it('personagem com a validação do assistente, edição e exclusão', async () => {
    const invalid = await call(key.player, 'POST', 'personagens', {
      sistema: 'assimilacao',
      campaignId: null,
      name: 'Sem ficha',
      // Campo desconhecido some e o resto vem do padrão (como na tela); tipo errado é recusado.
      sheet: 'não é uma ficha',
    });
    expect(invalid.status).toBe(422);
    expect(invalid.body.erro).toMatchObject({ codigo: 'validacao' });
    const created = await call(key.player, 'POST', 'personagens', {
      sistema: 'assimilacao',
      campaignId: null,
      name: '[TESTE] Infectada',
      sheet: createDefaultAssimilacaoSheet(),
    });
    expect(created.status).toBe(201);
    const characterId = String(created.body.id);
    const read = await call(key.player, 'GET', `personagens/${characterId}`);
    const renamed = await call(key.player, 'PATCH', `personagens/${characterId}`, {
      versao: read.body.version,
      nome: '[TESTE] Infectada 2',
    });
    expect(renamed.status).toBe(200);
    expect((await call(key.gm, 'GET', `personagens/${characterId}`)).status).toBe(404);
    expect((await call(key.player, 'DELETE', `personagens/${characterId}`)).status).toBe(204);
  }, 120_000);

  it('jogador convidado vincula ficha já criada (tela e API), aparece no Grupo e desvincula', async () => {
    const created = await call(key.player, 'POST', 'personagens', {
      sistema: 'assimilacao',
      campaignId: null,
      name: '[TESTE] Ficha pronta',
      sheet: createDefaultAssimilacaoSheet(),
    });
    expect(created.status).toBe(201);
    const characterId = String(created.body.id);
    const party = async () =>
      (await listCampaignCharacters(gm.client, campaignId)).map((entry) => entry.id);

    // Caminho do botão "Vincular" da tela (a ação do servidor chama esta função com a sessão).
    const viaScreen = await linkCharacterToCampaign(player.client, player.id, {
      characterId,
      campaignId,
    });
    expect(viaScreen).toMatchObject({ ok: true, campaignId });
    expect(await party()).toContain(characterId);
    expect((await unlinkCharacter(player.client, player.id, characterId)).ok).toBe(true);
    expect(await party()).not.toContain(characterId);

    // Mesmo fluxo pela API do Muse, com dono e papel conferidos.
    const path = `personagens/${characterId}/vincular`;
    const byGm = await call(key.gm, 'POST', path, { campanha_id: campaignId });
    expect([byGm.status, byGm.body.erro?.codigo]).toEqual([404, 'nao_encontrado']);
    const noCampaign = await call(key.player, 'POST', path, {});
    expect([noCampaign.status, noCampaign.body.erro?.campo]).toEqual([422, 'campanha_id']);
    const linked = await call(key.player, 'POST', path, { campanha_id: campaignId });
    expect(linked.status).toBe(200);
    expect(linked.body).toMatchObject({ id: characterId, campanha_id: campaignId });
    const listed = await call(key.gm, 'GET', `campanhas/${campaignId}/personagens`);
    expect(JSON.stringify(listed.body)).toContain(characterId);

    const second = await call(key.player, 'POST', 'personagens', {
      sistema: 'assimilacao',
      campaignId: null,
      name: '[TESTE] Segunda ficha',
      sheet: createDefaultAssimilacaoSheet(),
    });
    const secondId = String(second.body.id);
    const clash = await call(key.player, 'POST', `personagens/${secondId}/vincular`, {
      campanha_id: campaignId,
    });
    expect([clash.status, clash.body.erro?.codigo]).toEqual([409, 'conflito']);

    const unlinked = await call(key.player, 'DELETE', path);
    expect([unlinked.status, unlinked.body.campanha_id]).toEqual([200, null]);
    expect(await party()).not.toContain(characterId);
    const audit = (await listApiAudit(player.client)).map((entry) => entry.action);
    expect(audit).toEqual(
      expect.arrayContaining(['personagem.vincular', 'personagem.desvincular']),
    );
    for (const id of [characterId, secondId])
      expect((await call(key.player, 'DELETE', `personagens/${id}`)).status).toBe(204);
  }, 120_000);

  it('imagem: envia pura e em base64, vira a do NPC e do mapa, e o jogador não a alcança', async () => {
    const npc = await call(key.gm, 'POST', `campanhas/${campaignId}/npcs`, {
      name: '[TESTE] NPC com imagem',
    });
    const npcId = String(npc.body.id);
    const raw = await fetch(`${api}/api/v1/imagens?uso=npc&id=${npcId}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key.gm}`, 'content-type': 'image/png' },
      body: Buffer.from(PNG, 'base64'),
    });
    const sent = (await raw.json()) as Json;
    expect([raw.status, sent.erro]).toEqual([201, undefined]);
    expect(sent).toMatchObject({ aplicada: true, tipo: 'image/png' });
    createdImages.push(String(sent.caminho));
    const file = await fetch(String(sent.url));
    expect([file.status, file.headers.get('content-type')]).toEqual([200, 'image/png']);
    expect((await call(key.gm, 'GET', `npcs/${npcId}`)).body.imagePath).toBe(sent.caminho);

    const map = await call(key.gm, 'POST', `sessoes/${sessionId}/mapas`, {
      name: '[TESTE] Fundo',
      showGrid: false,
    });
    const background = await call(key.gm, 'POST', 'imagens', {
      uso: 'mapa',
      id: map.body.id,
      arquivo: PNG,
    });
    expect(background.status).toBe(201);
    createdImages.push(String(background.body.caminho));
    expect((await call(key.gm, 'GET', `mapas/${String(map.body.id)}`)).body.imagePath).toBe(
      background.body.caminho,
    );

    const again = `imagens?caminho=${encodeURIComponent(String(sent.caminho))}`;
    expect((await call(key.gm, 'GET', again)).status).toBe(200);
    // O NPC está oculto: a imagem dele não existe para o jogador, nem pela URL direta do arquivo.
    expect((await call(key.player, 'GET', again)).status).toBe(404);
    const direct = await fetch(`${url}/storage/v1/object/campaign-media/${String(sent.caminho)}`, {
      headers: { apikey: publishableKey ?? '' },
    });
    expect(direct.ok).toBe(false);
    const byPlayer = await call(key.player, 'POST', 'imagens', {
      uso: 'capa_campanha',
      id: campaignId,
      arquivo: PNG,
    });
    expect([byPlayer.status, byPlayer.body.erro?.codigo]).toEqual([403, 'sem_permissao']);
    const svg = await call(key.gm, 'POST', 'imagens', {
      uso: 'npc',
      id: npcId,
      arquivo: Buffer.from('<svg/>').toString('base64'),
    });
    expect([svg.status, svg.body.erro?.campo]).toEqual([422, 'arquivo']);
    const noScope = await call(key.read, 'POST', 'imagens', {
      uso: 'npc',
      id: npcId,
      arquivo: PNG,
    });
    expect(noScope.status).toBe(403);
  }, 120_000);

  it('combate inteiro pela API: preparar, iniciativa, turnos, dano, cura e encerrar', async () => {
    const base = `sessoes/${sessionId}/combate`;
    type Fight = {
      encontro: {
        rodada: number;
        vez_de: string | null;
        participantes: { id: string; nome: string; pv: { atual: number } | null }[];
      };
    };
    const fight = (reply: { body: Json }) => (reply.body as unknown as Fight).encontro;
    expect((await call(key.player, 'POST', base, {})).status).toBe(403);
    expect((await call(key.gm, 'POST', `${base}/proximo`)).status).toBe(409);
    const headers = { 'idempotency-key': `luta-${runId}` };
    const first = await call(key.gm, 'POST', base, { incluir_cena: false }, headers);
    expect(first.status).toBe(201);
    const repeated = await call(key.gm, 'POST', base, { incluir_cena: false }, headers);
    expect(repeated.headers.get('idempotent-replayed')).toBe('true');
    expect((await call(key.gm, 'POST', base, {})).status).toBe(409);
    for (const [nome, iniciativa] of [
      ['Capanga', 5],
      ['Chefe', 18],
    ] as const)
      expect(
        (
          await call(key.gm, 'POST', `${base}/participantes`, {
            nome,
            pv_max: 20,
            iniciativa,
          })
        ).status,
      ).toBe(201);
    const started = await call(key.gm, 'POST', `${base}/comecar`);
    const [boss, thug] = fight(started).participantes;
    expect([boss?.nome, thug?.nome]).toEqual(['Chefe', 'Capanga']);
    expect(fight(started).vez_de).toBe(boss?.id);
    const second = fight(await call(key.gm, 'POST', `${base}/proximo`));
    expect([second.vez_de, second.rodada]).toEqual([thug?.id, 1]);
    const round2 = fight(await call(key.gm, 'POST', `${base}/proximo`));
    expect([round2.vez_de, round2.rodada]).toEqual([boss?.id, 2]);
    const hp = async (operacao: string, valor: number) =>
      fight(
        await call(key.gm, 'POST', `participantes/${thug?.id}/pv`, { operacao, valor }),
      ).participantes.find((entry) => entry.id === thug?.id)?.pv?.atual;
    expect(await hp('dano', 12)).toBe(8);
    expect(await hp('cura', 5)).toBe(13);
    expect(
      (
        await call(key.player, 'POST', `participantes/${thug?.id}/pv`, {
          operacao: 'dano',
          valor: 1,
        })
      ).status,
    ).toBe(404);
    const reordered = await call(key.gm, 'PATCH', `participantes/${thug?.id}`, { iniciativa: 30 });
    expect(fight(reordered).participantes[0]?.id).toBe(thug?.id);
    expect((await call(key.gm, 'DELETE', `participantes/${thug?.id}`)).status).toBe(204);
    expect((await call(key.gm, 'POST', `${base}/encerrar`)).status).toBe(200);
    expect((await call(key.gm, 'GET', base)).body.encontro).toBeNull();
  }, 120_000);

  it('transcrição: "sem transcrição" claro para o mestre, 403 para o jogador', async () => {
    const none = await call(key.gm, 'GET', `sessoes/${sessionId}/transcricao`);
    expect([none.status, none.body.situacao]).toEqual([200, 'sem_transcricao']);
    const denied = await call(key.player, 'GET', `sessoes/${sessionId}/transcricao`);
    expect([403, 404]).toContain(denied.status);
  }, 60_000);

  it('Cyberpunk: a chave do dono jogador não entrega a Humanidade, e salvar não a muda', async () => {
    // Ficha direto no banco: o assistente exige o livro importado, que a conta de teste não tem.
    const sheet = cyberpunkSheetSchema.parse({
      stats: { emp: 6 },
      humanity: { current: 37, log: [{ at: '2026-12-20', text: 'Ajuste secreto' }] },
      cyberware: [{ id: 'x', key: 'teste', name: 'Peça de teste', humanityLost: 9 }],
    });
    const { data, error } = await player.client.rpc('create_character', {
      p_system_id: 'cyberpunk-red',
      p_name: '[TESTE] Cromado',
      p_sheet: sheet as never,
      p_resources: [] as never,
    } as never);
    expect(error).toBeNull();
    const characterId = String(data);
    const read = await call(key.player, 'GET', `personagens/${characterId}`);
    expect(read.status).toBe(200);
    expect(JSON.stringify(read.body)).not.toMatch(/"humanity|Ajuste secreto|humanityLost/);
    expect(read.body).toMatchObject({ emp_atual: 3 });
    const saved = await call(key.player, 'PATCH', `personagens/${characterId}`, {
      versao: read.body.version,
      ficha: { ...(read.body.sheet as object), humanity: { current: 60 } },
    });
    expect([saved.status, JSON.stringify(saved.body)]).toEqual([
      200,
      expect.not.stringMatching(/"humanity/),
    ]);
    // Os números moram na tabela do mestre: a conta do jogador não os lê nem pelo banco.
    const secret = (client: CodexveilClient) =>
      client.from('character_secrets').select('data').eq('character_id', characterId);
    expect((await secret(player.client)).data).toEqual([]);
    expect((await secret(admin)).data).toMatchObject([{ data: { current: 37, lost: { x: 9 } } }]);
    expect((await call(key.player, 'DELETE', `personagens/${characterId}`)).status).toBe(204);
  }, 60_000);

  it('Cyberpunk: corpo projetado, veículos, subgrupos, música e lore do mestre', async () => {
    const created = await call(key.gm, 'POST', 'campanhas', {
      name: `[TESTE] Corpo ${runId}`,
      systemId: 'cyberpunk-red',
    });
    const home = String(created.body.id);
    createdCampaigns.push(home);
    const invite = await call(key.gm, 'POST', `campanhas/${home}/convites`, { maxUses: 1 });
    await acceptCampaignInvite(player.client, String(invite.body.codigo));
    const make = async (client: CodexveilClient, name: string, raw: object, camp?: string) => {
      const { data, error } = await client.rpc('create_character', {
        p_system_id: 'cyberpunk-red',
        p_name: name,
        ...(camp ? { p_campaign_id: camp } : {}),
        p_sheet: cyberpunkSheetSchema.parse(raw) as never,
        p_resources: [] as never,
      } as never);
      expect(error).toBeNull();
      return String(data);
    };
    const mind = { int: 8, cool: 7, will: 6, luck: 5, emp: 6, ref: 3, dex: 3, move: 4, body: 4 };
    const vega = await make(player.client, '[TESTE] Vega', { stats: mind, money: 500 }, home);
    const shell = await make(gm.client, '[TESTE] Casco', {
      stats: { ...mind, int: 2, emp: 3, ref: 10, dex: 9, move: 8, body: 12 },
      cyberware: [{ id: 'c1', key: 'teste', name: 'Peça de teste', humanityLost: 20 }],
    });
    await setCharacterNpcCampaign(gm.client, shell, home);

    // Corpo: prévia não grava; o jogador não pode; aplicar e desfazer.
    const swap = `personagens/${vega}/corpo`;
    const stats = async () =>
      (await call(key.gm, 'GET', `personagens/${vega}`)).body.sheet as never;
    const preview = await call(key.gm, 'POST', swap, { corpo_id: shell, previa: true });
    expect([preview.status, preview.body.transferencia_id]).toEqual([200, null]);
    expect(await stats()).toMatchObject({ stats: mind });
    expect([403, 404]).toContain(
      (await call(key.player, 'POST', swap, { corpo_id: shell })).status,
    );
    const applied = await call(key.gm, 'POST', swap, { corpo_id: shell, limite_extra: 10 });
    expect(applied.status).toBe(201);
    expect(applied.body).toMatchObject({ humanidade: { atual: 70, maxima: 70 } });
    expect((await call(key.player, 'GET', swap)).status).toBe(403);
    expect((await call(key.gm, 'GET', swap)).status).toBe(200);
    const privateView = await call(key.player, 'GET', `personagens/${vega}`);
    expect(JSON.stringify(privateView.body)).not.toMatch(
      /humanityLost|humanityDice|humanityBonus|Casco/,
    );
    expect(await stats()).toMatchObject({
      stats: { int: 8, emp: 6, ref: 10, dex: 9, move: 8, body: 12 },
      cyberware: [{ name: 'Peça de teste' }],
      vessel: { name: '[TESTE] Casco' },
    });
    expect((await call(key.gm, 'DELETE', swap)).status).toBe(200);
    expect(await stats()).toMatchObject({ stats: mind, cyberware: [], vessel: null });
    expect((await call(key.gm, 'DELETE', swap)).status).toBe(422);

    // Veículos: criar, foto e passar adiante sem mexer no dinheiro.
    const car = await call(key.gm, 'POST', `personagens/${shell}/veiculos`, { nome: 'Carro' });
    expect(car.status).toBe(201);
    const carId = (car.body.veiculos as { id: string }[])[0]!.id;
    const photo = await call(key.gm, 'POST', 'imagens', {
      uso: 'veiculo',
      id: shell,
      veiculo: carId,
      arquivo: PNG,
    });
    expect(photo.status).toBe(201);
    createdImages.push(String(photo.body.caminho));
    const styled = await call(key.gm, 'PATCH', `personagens/${shell}/veiculos/${carId}`, {
      apelido: 'Fantasma',
      visual: { cor: '#101014', emblema: 'arasaka' },
    });
    const [{ placa, visual }] = styled.body.veiculos as [{ placa: string; visual: object }];
    const given = await call(key.gm, 'POST', `personagens/${shell}/veiculos/${carId}/transferir`, {
      para: vega,
    });
    expect(given.body).toMatchObject({ nome: 'Carro', para: '[TESTE] Vega' });
    const garage = await call(key.player, 'GET', `personagens/${vega}/veiculos`);
    expect(garage.body).toMatchObject({
      dinheiro: 500,
      veiculos: [
        {
          nome: 'Carro',
          apelido: 'Fantasma',
          imagem: photo.body.caminho,
          placa,
          placas: [],
          visual,
        },
      ],
    });
    expect((await call(key.gm, 'GET', `personagens/${shell}/veiculos`)).body.veiculos).toEqual([]);

    // Subgrupo: um nível só.
    const group = (body: object) => call(key.gm, 'POST', `campanhas/${home}/pastas`, body);
    const main = await group({ tipo: 'grupo', nome: 'Arasaka' });
    const sub = await group({ tipo: 'grupo', nome: 'Elite', dentro_de: main.body.id });
    expect([sub.status, sub.body.dentro_de]).toEqual([201, main.body.id]);
    const deep = await group({ tipo: 'grupo', nome: 'Fundo', dentro_de: sub.body.id });
    expect([deep.status, deep.body.erro?.campo]).toEqual([422, 'dentro_de']);

    // Música no quadro.
    const session = await call(key.gm, 'POST', `campanhas/${home}/sessoes`, { title: 'Noite' });
    const boards = `sessoes/${String(session.body.id)}/quadros`;
    const box = { id: 'm', type: 'music', x: 0, y: 0, w: 260, h: 96 };
    const board = await call(key.gm, 'POST', boards, {
      titulo: 'Trilha',
      itens: [{ ...box, name: 'Perseguição' }],
    });
    expect(board.body.items).toMatchObject([{ comando: 'm!p Perseguição' }]);
    const silent = await call(key.gm, 'POST', boards, { titulo: 'Vazia', itens: [box] });
    expect([silent.status, silent.body.erro?.campo]).toEqual([422, 'itens.0']);

    // Lore do mestre e sessão não publicada: o jogador não recebe nem o nome.
    const lore = await call(key.gm, 'POST', `campanhas/${home}/anotacoes`, {
      title: 'Segredo da torre',
      visibility: 'gm',
    });
    expect([lore.status, lore.body.selo]).toEqual([201, 'Só mestre']);
    const edited = await call(key.gm, 'PATCH', `anotacoes/${String(lore.body.id)}`, { body: 'x' });
    expect(edited.body.visibility).toBe('gm');
    const playerNotes = await call(key.player, 'GET', `campanhas/${home}/anotacoes`);
    expect(playerNotes.body.itens).toEqual([]);
    const playerSessions = await call(key.player, 'GET', `campanhas/${home}/sessoes`);
    expect(JSON.stringify(playerSessions.body)).not.toContain('Noite');
    const forged = await call(key.player, 'POST', `campanhas/${home}/anotacoes`, {
      title: 'Forjada',
      visibility: 'gm',
    });
    expect(forged.status).toBe(403);
    for (const characterId of [vega, shell])
      await admin.from('characters').delete().eq('id', characterId);
  }, 180_000);

  it('veículo: nome fixo, apelido, visual e troca de placa com custo', async () => {
    const make = async (client: CodexveilClient, name: string, money: number) => {
      const { data, error } = await client.rpc('create_character', {
        p_system_id: 'cyberpunk-red',
        p_name: name,
        p_sheet: cyberpunkSheetSchema.parse({ money }) as never,
        p_resources: [] as never,
      } as never);
      expect(error).toBeNull();
      return String(data);
    };
    const rider = await make(player.client, `[TESTE] Piloto ${runId}`, 150);
    const garage = `personagens/${rider}/veiculos`;
    const added = await call(key.player, 'POST', garage, { nome: 'Carro da família' });
    expect(added.status).toBe(201);
    const [car] = added.body.veiculos as { id: string; placa: string }[];
    expect(car).toMatchObject({
      nome: 'Carro da família',
      apelido: '',
      placas: [],
      visual: { cor: '', emblema: '', descaracterizado: false },
    });
    expect(car!.placa).toMatch(/^[A-Z]{3}-\d{4}$/);
    const one = `${garage}/${car!.id}`;

    // O nome é o do modelo: nem na compra pelo livro, nem depois.
    for (const refused of [
      await call(key.player, 'PATCH', one, { nome: 'Outro' }),
      await call(key.player, 'POST', garage, { chave: 'qualquer', nome: 'Outro' }),
    ]) {
      expect([refused.status, refused.body.erro?.campo]).toEqual([422, 'nome']);
      expect(refused.body.erro?.mensagem).toContain('apelido');
    }
    const badColor = await call(key.player, 'PATCH', one, { visual: { cor: 'preto' } });
    expect([badColor.status, badColor.body.erro?.campo]).toEqual([422, 'visual.cor']);

    // Apelido e visual mudam sem tocar na placa; o que não vai no `visual` fica como estava.
    await call(key.player, 'PATCH', one, {
      apelido: 'Fantasma',
      visual: { cor: '#101014', emblema: 'arasaka' },
    });
    const styled = await call(key.player, 'PATCH', one, { visual: { descaracterizado: true } });
    expect(styled.body.veiculos).toMatchObject([
      {
        nome: 'Carro da família',
        apelido: 'Fantasma',
        placa: car!.placa,
        visual: { cor: '#101014', emblema: 'arasaka', descaracterizado: true },
      },
    ]);

    // Placa: preço à vista, troca cobra uma vez (mesmo repetida com a mesma chave) e guarda a antiga.
    const before = await call(key.player, 'GET', `${one}/placa`);
    expect(before.body).toMatchObject({
      placa: car!.placa,
      placas: [],
      custo_da_troca: 100,
      dinheiro: 150,
    });
    for (const chosen of [
      await call(key.player, 'POST', `${one}/placa`, { placa: 'AAA-0001' }),
      await call(key.player, 'PATCH', one, { placa: 'AAA-0001' }),
    ])
      expect([chosen.status, chosen.body.erro?.campo]).toEqual([422, 'placa']);
    const idem = { 'idempotency-key': `placa-${runId}` };
    const swapped = await call(key.player, 'POST', `${one}/placa`, {}, idem);
    expect(swapped.status).toBe(200);
    expect(swapped.body).toMatchObject({
      placa_anterior: car!.placa,
      placas: [{ placa: car!.placa, custo: 100 }],
      dinheiro: 50,
    });
    expect(swapped.body.placa).not.toBe(car!.placa);
    const repeated = await call(key.player, 'POST', `${one}/placa`, {}, idem);
    expect(repeated.body).toMatchObject({ placa: swapped.body.placa, dinheiro: 50 });

    // Sem dinheiro: recusa clara e nada muda.
    const poor = await call(key.player, 'POST', `${one}/placa`, {});
    expect([poor.status, poor.body.erro?.mensagem]).toEqual([
      422,
      expect.stringContaining('custa 100eb e a ficha tem 50eb'),
    ]);
    const after = await call(key.player, 'GET', `${one}/placa`);
    expect(after.body).toMatchObject({ placa: swapped.body.placa, dinheiro: 50 });

    // Regravar a ficha inteira com o veículo sem os campos novos (como um texto antigo) não os perde.
    const read = await call(key.player, 'GET', `personagens/${rider}`);
    const sheet = read.body.sheet as { vehicles: Record<string, unknown>[] };
    const bare = sheet.vehicles.map(({ id, name, cost }) => ({ id, name, cost }));
    const resaved = await call(key.player, 'PATCH', `personagens/${rider}`, {
      versao: read.body.version,
      ficha: { ...sheet, vehicles: bare },
    });
    expect(resaved.status).toBe(200);
    const kept = await call(key.player, 'GET', `${one}/placa`);
    expect(kept.body).toMatchObject({
      placa: swapped.body.placa,
      placas: [{ placa: car!.placa, custo: 100 }],
    });
    expect((await call(key.player, 'GET', garage)).body.veiculos).toMatchObject([
      { apelido: 'Fantasma', visual: { cor: '#101014', emblema: 'arasaka' } },
    ]);

    // Quem não alcança a ficha não lê nem troca.
    expect((await call(key.gm, 'GET', `${one}/placa`)).status).toBe(404);
    expect((await call(key.gm, 'POST', `${one}/placa`, {})).status).toBe(404);
    expect((await call(key.player, 'DELETE', `personagens/${rider}`)).status).toBe(204);
  }, 90_000);

  it('auditoria, revogação na hora e apagar com confirmação', async () => {
    const audit = await listApiAudit(gm.client);
    expect(audit.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['campanha.criar', 'roteiro.liberar', 'npc.liberar', 'mapa.editar']),
    );
    await revokeApiKey(gm.client, readKeyId);
    const revoked = await call(key.read, 'GET', 'whoami');
    expect([revoked.status, revoked.body.erro?.codigo]).toEqual([401, 'chave_invalida']);
    const noConfirm = await call(key.gm, 'DELETE', `campanhas/${campaignId}`);
    expect([noConfirm.status, noConfirm.body.erro?.campo]).toEqual([422, 'confirmar']);
    const deleted = await call(
      key.gm,
      'DELETE',
      `campanhas/${campaignId}?confirmar=${encodeURIComponent(campaignName)}`,
    );
    expect(deleted.status).toBe(204);
  }, 120_000);

  it('grupos com itens, NPC <-> inimigo e PDF do quadro do envio à exclusão', async () => {
    const created = await call(key.gm, 'POST', 'campanhas', {
      name: `[TESTE] Dossiê ${runId}`,
      systemId: 'cyberpunk-red',
    });
    const home = String(created.body.id);
    createdCampaigns.push(home);
    const invite = await call(key.gm, 'POST', `campanhas/${home}/convites`, { maxUses: 1 });
    await acceptCampaignInvite(player.client, String(invite.body.codigo));

    // O mesmo grupo guarda NPC e item.
    const folder = await call(key.gm, 'POST', `campanhas/${home}/pastas`, {
      tipo: 'grupo',
      nome: 'Maleta',
    });
    const { data: npc } = await gm.client
      .from('creatures')
      .insert({ campaign_id: home, kind: 'npc', name: '[TESTE] Cobaia' })
      .select('id')
      .single();
    const { data: item } = await gm.client
      .from('campaign_items')
      .insert({ campaign_id: home, name: '[TESTE] Chave' })
      .select('id')
      .single();
    const content = `pastas/${String(folder.body.id)}/conteudo`;
    expect((await call(key.gm, 'POST', content, { npc_id: npc!.id })).status).toBe(201);
    const both = await call(key.gm, 'POST', content, { item_id: item!.id });
    expect([both.status, (both.body.conteudo as Json[]).length]).toEqual([201, 2]);
    const loose = await call(key.gm, 'POST', content, { titulo: 'Nota' });
    expect(loose.status).toBe(422);

    // NPC básico vira inimigo e volta, morto e agrupado.
    const state = `npcs/${npc!.id}/estado`;
    expect((await call(key.gm, 'PUT', state, { morto: true })).status).toBe(200);
    const enemy = await call(key.gm, 'PUT', state, { tipo: 'monster' });
    expect(enemy.body).toMatchObject({ id: npc!.id, kind: 'monster', name: '[TESTE] Cobaia' });
    expect(enemy.body.archivedAt).toBeTruthy();
    const kept = await call(key.gm, 'GET', `campanhas/${home}/pastas`);
    expect(JSON.stringify(kept.body)).toContain(npc!.id);
    expect((await call(key.gm, 'PUT', state, { tipo: 'npc' })).body.kind).toBe('npc');
    expect([403, 404]).toContain(
      (await call(key.player, 'PUT', state, { tipo: 'monster' })).status,
    );

    // PDF de uma vez: só PDF de verdade.
    const session = await call(key.gm, 'POST', `campanhas/${home}/sessoes`, { title: 'Dossiê' });
    const board = await call(key.gm, 'POST', `sessoes/${String(session.body.id)}/quadros`, {
      titulo: 'Quadro',
    });
    const pdfs = `quadros/${String(board.body.id)}/pdf`;
    const send = async (owner: string, body: string, name = 'Dossiê da maleta.pdf') => {
      const reply = await fetch(`${api}/api/v1/${pdfs}?nome=${encodeURIComponent(name)}`, {
        method: 'POST',
        headers: { authorization: `Bearer ${owner}`, 'content-type': 'application/pdf' },
        body,
      });
      return { status: reply.status, body: (await reply.json()) as Json };
    };
    const PDF = '%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF';
    expect((await send(key.gm, 'não sou um pdf')).status).toBe(422);
    expect([403, 404]).toContain((await send(key.player, PDF)).status);
    const sent = await send(key.gm, PDF);
    expect(sent.status).toBe(201);
    expect(sent.body).toMatchObject({ nome: 'Dossiê da maleta', liberado: false });
    expect(await (await fetch(String(sent.body.url))).text()).toBe(PDF);

    // Em duas etapas (para os maiores que 4 MB).
    const step = await call(key.gm, 'POST', pdfs, { nome: 'Grande', tamanho: 9_000_000 });
    expect(step.status).toBe(202);
    const early = await call(key.gm, 'POST', pdfs, { nome: 'Grande', arquivo: step.body.arquivo });
    expect(early.status).toBe(404);
    const put = await fetch(String(step.body.enviar_para), {
      method: 'PUT',
      headers: { 'content-type': 'application/pdf' },
      body: PDF,
    });
    expect(put.status).toBe(200);
    const big = await call(key.gm, 'POST', pdfs, { nome: 'Grande', arquivo: step.body.arquivo });
    expect([big.status, big.body.tamanho]).toEqual([201, PDF.length]);
    const huge = await call(key.gm, 'POST', pdfs, { nome: 'Enorme', tamanho: 30_000_000 });
    expect(huge.body.erro?.mensagem).toContain('20 MB');
    expect((await call(key.gm, 'GET', pdfs)).body).toHaveLength(2);

    // Oculto, o jogador não sabe que existe; liberado, lê; oculto de novo, não lê.
    const handouts = async () =>
      JSON.stringify((await call(key.player, 'GET', `campanhas/${home}/revelacoes`)).body);
    expect(await handouts()).not.toContain('Dossiê');
    expect([403, 404]).toContain((await call(key.player, 'GET', pdfs)).status);
    const one = `quadros/${String(board.body.id)}/itens/${String(sent.body.item_id)}`;
    expect((await call(key.gm, 'POST', `${one}/liberar`, {})).status).toBe(422);
    const shown = await call(key.gm, 'POST', `${one}/liberar`, { confirmar: true });
    const reading = `revelacoes/${String(shown.body.revelacao_id)}/pdf`;
    expect(await handouts()).toContain('Dossiê da maleta');
    const read = await call(key.player, 'GET', reading);
    expect(await (await fetch(String(read.body.url))).text()).toBe(PDF);
    await call(key.gm, 'POST', `${one}/ocultar`, {});
    expect((await call(key.player, 'GET', reading)).status).toBe(404);
    expect(await handouts()).not.toContain('Dossiê');

    // Apagar leva o arquivo e a Revelação.
    const erased = await call(key.gm, 'DELETE', one);
    expect(erased.body).toMatchObject({ arquivo_apagado: true });
    expect((await call(key.gm, 'GET', `campanhas/${home}/revelacoes`)).body.itens).toEqual([]);
    await call(key.gm, 'DELETE', `quadros/${String(board.body.id)}`);
    const { data: left } = await admin.storage
      .from('campaign-files')
      .list(`campaigns/${home}/files`);
    expect(left).toEqual([]);

    // A ficha pessoal também não dá acesso à transferência de corpo.
    const { data: alone } = await player.client.rpc('create_character', {
      p_system_id: 'cyberpunk-red',
      p_name: '[TESTE] Avulso',
      p_sheet: cyberpunkSheetSchema.parse({}) as never,
      p_resources: [] as never,
    } as never);
    const body = `personagens/${String(alone)}/corpo`;
    expect((await call(key.player, 'GET', body)).status).toBe(403);
    const denied = await call(key.player, 'POST', body, { corpo_id: String(alone) });
    expect(denied.status).toBe(403);
    expect(denied.body.erro?.mensagem).toContain('transfere o corpo');
    await admin.from('characters').delete().eq('id', String(alone));
  }, 180_000);

  it('sessão extra, imagem do quadro no grid e música da mesa', async () => {
    const created = await call(key.gm, 'POST', 'campanhas', {
      name: `[TESTE] Extra ${runId}`,
      systemId: 'dnd5e',
    });
    const home = String(created.body.id);
    createdCampaigns.push(home);
    const invite = await call(key.gm, 'POST', `campanhas/${home}/convites`, { maxUses: 1 });
    await acceptCampaignInvite(player.client, String(invite.body.codigo));

    // A extra não gasta número: a próxima comum segue a contagem.
    const add = (body: Json) => call(key.gm, 'POST', `campanhas/${home}/sessoes`, body);
    const first = await add({ title: 'Um' });
    const extra = await add({ title: 'Flashback', isExtra: true });
    const second = await add({ title: 'Dois' });
    expect([first.body.number, extra.body.number, second.body.number]).toEqual([1, null, 2]);
    expect(extra.body.isExtra).toBe(true);

    // Imagem do quadro vira mapa com grade, já à vista dos jogadores.
    const session = String(first.body.id);
    const board = await call(key.gm, 'POST', `sessoes/${session}/quadros`, { titulo: 'Quadro' });
    const path = `campaigns/${home}/boards/ponte-${runId}.png`;
    createdImages.push(path);
    const upload = await admin.storage
      .from('campaign-media')
      .upload(path, Buffer.from(PNG, 'base64'), { contentType: 'image/png' });
    expect(upload.error).toBeNull();
    const saved = await call(key.gm, 'PUT', `quadros/${String(board.body.id)}`, {
      versao: board.body.version,
      itens: [
        { id: 'img', type: 'image', x: 0, y: 0, w: 480, h: 270, path },
        { id: 'nota', type: 'note', x: 0, y: 300, w: 200, h: 100, color: 'amber', text: 'Oi' },
      ],
    });
    expect(saved.status).toBe(200);
    const grid = (item: string) => `quadros/${String(board.body.id)}/itens/${item}/grid`;
    const map = await call(key.gm, 'POST', grid('img'), { nome: 'A Ponte' });
    expect(map.status).toBe(201);
    expect(map.body).toMatchObject({ name: 'A Ponte', cols: 30, rows: 17, showGrid: true });
    const { data: seen } = await player.client
      .from('session_maps')
      .select('id, is_active')
      .eq('campaign_id', home);
    expect(seen).toEqual([{ id: map.body.id, is_active: true }]);
    expect((await call(key.gm, 'POST', grid('nota'), {})).status).toBe(422);
    expect([403, 404]).toContain((await call(key.player, 'POST', grid('img'), {})).status);

    // Música: o estado é da mesa. Tocar depende do Spotify ligado no servidor.
    const music = `sessoes/${session}/musica`;
    // Sessão não publicada não existe para o jogador.
    expect((await call(key.player, 'GET', music)).status).toBe(404);
    await admin.from('sessions').update({ is_published: true }).eq('id', session);
    const silence = await call(key.gm, 'GET', music);
    expect(silence.status).toBe(200);
    expect((await call(key.gm, 'POST', music, { acao: 'dançar' })).status).toBe(422);
    expect((await call(key.gm, 'POST', music, { acao: 'tocar' })).status).toBe(422);
    expect((await call(key.player, 'POST', music, { acao: 'parar' })).status).toBe(403);
    const link = 'https://open.spotify.com/track/0123456789abcdefghijAB';
    const play = await call(key.gm, 'POST', music, { acao: 'tocar', musica: link });
    expect([200, 404, 503]).toContain(play.status);
    if (play.status === 200) {
      expect(JSON.stringify((await call(key.player, 'GET', music)).body)).toContain('tocando');
      const paused = await call(key.gm, 'POST', music, { acao: 'pausar' });
      expect(JSON.stringify(paused.body)).toContain('pausad');
      await call(key.gm, 'POST', music, { acao: 'retomar' });
    }
    const stopped = await call(key.gm, 'POST', music, { acao: 'parar' });
    expect(stopped.status).toBe(200);
    expect(JSON.stringify(stopped.body)).not.toMatch(/token|sealed|refresh/i);

    // Vídeo no quadro: enviar, tocar, pausar, fechar e apagar. Sem R2 no servidor, responde 503.
    const boardPath = `quadros/${String(board.body.id)}`;
    const videos = `${boardPath}/videos`;
    const file = Buffer.alloc(2048, 7);
    const start = { nome: 'Cena [TESTE]', tipo: 'video/mp4', tamanho: file.length };
    expect([403, 404]).toContain((await call(key.player, 'POST', videos, start)).status);
    expect((await call(key.gm, 'POST', videos, { ...start, tipo: 'image/png' })).status).toBe(422);
    const sending = await call(key.gm, 'POST', videos, start);
    expect([202, 503]).toContain(sending.status);
    if (sending.status === 202) {
      const target = sending.body.envio as { url: string; cabecalhos: Record<string, string> };
      const put = await fetch(target.url, {
        method: 'PUT',
        headers: target.cabecalhos,
        body: file,
      });
      expect(put.status).toBe(200);
      const videoId = String(sending.body.video_id);
      const card = await call(key.gm, 'POST', videos, { video_id: videoId, duracao: 3 });
      expect([card.status, card.body.type, card.body.videoId]).toEqual([201, 'video', videoId]);
      const item = `${boardPath}/itens/${String(card.body.id)}`;
      const scene = async () =>
        (await player.client.rpc('current_cutscene', { p_campaign_id: home })).data;
      const rows = await player.client.from('campaign_videos').select('id').eq('id', videoId);
      expect(rows.data ?? []).toEqual([]);
      expect(await scene()).toBeNull();
      const act = (acao: string) => call(key.gm, 'POST', `${item}/video`, { acao });
      expect((await act('pausar')).status).toBe(409);
      expect((await call(key.gm, 'POST', `${item}/liberar`, { confirmar: true })).status).toBe(422);
      expect((await act('tocar')).status).toBe(200);
      expect(await scene()).toMatchObject({ state: 'tocando' });
      for (const acao of ['pausar', 'retomar', 'fechar'])
        expect((await act(acao)).status).toBe(200);
      const gone = await call(key.gm, 'DELETE', item);
      expect(gone.body.arquivo_apagado).toBe(true);
      expect((await call(key.gm, 'PATCH', `videos/${videoId}`, { nome: 'x' })).status).toBe(404);
    }
  }, 120_000);
});
