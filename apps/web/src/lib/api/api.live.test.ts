/**
 * Teste ao vivo da API do Muse pela HTTP: um site rodando (`CODEXVEIL_LIVE_API_URL`, ex.:
 * http://localhost:3100) ligado ao Supabase real, mais as variáveis do teste ao vivo do banco
 * (`CODEXVEIL_LIVE_SUPABASE_URL`, `_PUBLISHABLE_KEY`, `_SECRET_KEY`). Fora delas é ignorado.
 * Cria contas e dados temporários e apaga tudo no fim; nenhuma chave é impressa.
 */
import { createClient } from '@supabase/supabase-js';
import {
  acceptCampaignInvite,
  createApiKey,
  listApiAudit,
  revokeApiKey,
  type CodexveilClient,
  type Database,
} from '@codexveil/database';
import { createDefaultAssimilacaoSheet } from '@codexveil/rpg-systems/assimilacao';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const api = process.env.CODEXVEIL_LIVE_API_URL;
const url = process.env.CODEXVEIL_LIVE_SUPABASE_URL;
const publishableKey = process.env.CODEXVEIL_LIVE_PUBLISHABLE_KEY;
const secretKey = process.env.CODEXVEIL_LIVE_SECRET_KEY;
const live = Boolean(api && url && publishableKey && secretKey);

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const password = `Http${runId}9x`;
const createdUserIds: string[] = [];
const createdCampaigns: string[] = [];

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
    const all = ['ler', 'campanhas', 'sessoes', 'biblioteca', 'mapas', 'personagens'] as const;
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
});
