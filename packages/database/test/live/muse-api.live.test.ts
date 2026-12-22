/**
 * API do Muse contra o Supabase REAL: chave gerada pela sessão normal, bilhete pelo
 * `api_key_begin`, gancho do PostgREST trocando para o dono, permissões por chave, isolamento entre
 * contas, mestre × jogador, auditoria, idempotência, revogação, expiração e limite por minuto.
 * Mesmas variáveis do `supabase.live.test.ts` (fora delas é ignorado). Contas e dados temporários
 * são apagados no fim; nenhuma chave é impressa.
 */
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CodexveilClient } from '../../src/client';
import {
  acceptCampaignInvite,
  addMapToken,
  beginApiCall,
  createApiKey,
  createCampaign,
  createCampaignInvite,
  createCreature,
  createSession,
  createSessionBlock,
  createSessionMap,
  createTicketClient,
  getCampaign,
  getCreature,
  getIdempotentResponse,
  listApiAudit,
  listApiKeys,
  listMapTokens,
  listMyCampaigns,
  listSessionBlocks,
  logApiAction,
  publishSession,
  revokeApiKey,
  saveIdempotentResponse,
  updateCampaign,
  updateCreatureGmData,
  updateSessionBlock,
  type ApiBeginOk,
} from '../../src/index';
import type { Database } from '../../src/types.gen';

const url = process.env.CODEXVEIL_LIVE_SUPABASE_URL;
const publishableKey = process.env.CODEXVEIL_LIVE_PUBLISHABLE_KEY;
const secretKey = process.env.CODEXVEIL_LIVE_SECRET_KEY;
const live = Boolean(url && publishableKey && secretKey);

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const password = `Muse${runId}9x`;
const createdUserIds: string[] = [];

function newClient(key: string): CodexveilClient {
  return createClient<Database>(url ?? '', key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function createLiveUser(admin: CodexveilClient, role: string) {
  const email = `codexveil-muse-${runId}-${role}@example.com`;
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

describe.skipIf(!live)('API do Muse no Supabase real', () => {
  let admin: CodexveilClient;
  let anon: CodexveilClient;
  let gm: Awaited<ReturnType<typeof createLiveUser>>;
  let player: Awaited<ReturnType<typeof createLiveUser>>;
  const keys = { gm: '', gmRead: '', player: '' };
  const keyIds = { gm: '', gmRead: '', player: '' };
  let campaignId = '';
  let sessionId = '';

  const begin = async (key: string) => {
    const result = await beginApiCall(anon, key, '203.0.113.7');
    if ('error' in result) throw new Error(`begin falhou: ${result.error}`);
    return result;
  };
  const ticketClient = (begun: ApiBeginOk) =>
    createTicketClient(url ?? '', publishableKey ?? '', begun.ticket);

  beforeAll(async () => {
    admin = newClient(secretKey ?? '');
    anon = newClient(publishableKey ?? '');
    gm = await createLiveUser(admin, 'mestre');
    player = await createLiveUser(admin, 'jogador');
    const all = ['ler', 'campanhas', 'sessoes', 'biblioteca', 'mapas', 'personagens'] as const;
    const a = await createApiKey(gm.client, { name: '[TESTE] Muse', scopes: all, expiresAt: null });
    const r = await createApiKey(gm.client, {
      name: '[TESTE] só ler',
      scopes: ['ler'],
      expiresAt: null,
    });
    const p = await createApiKey(player.client, {
      name: '[TESTE] Muse do jogador',
      scopes: all,
      expiresAt: null,
    });
    Object.assign(keys, { gm: a.key, gmRead: r.key, player: p.key });
    Object.assign(keyIds, { gm: a.id, gmRead: r.id, player: p.id });
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;
    if (campaignId) await admin.from('campaigns').delete().eq('id', campaignId);
    for (const id of createdUserIds) await admin.auth.admin.deleteUser(id);
  }, 60_000);

  it('guarda só o hash e o prefixo; a chave tem o formato cvk_', async () => {
    expect(keys.gm).toMatch(/^cvk_[A-Za-z0-9_-]{48}$/);
    const listed = await listApiKeys(gm.client);
    expect(listed.map((key) => key.id).sort()).toEqual([keyIds.gm, keyIds.gmRead].sort());
    expect(JSON.stringify(listed)).not.toContain(keys.gm);
    // A coluna do hash nem é legível pela conta.
    const { error } = await gm.client.from('api_keys').select('key_hash').limit(1);
    expect(error).not.toBeNull();
    // Sempre inclui "ler".
    expect(listed.find((key) => key.id === keyIds.gm)?.scopes).toContain('ler');
  });

  it('recusa chave errada e deixa a sessão normal intacta', async () => {
    expect(await beginApiCall(anon, `cvk_${'x'.repeat(48)}`, null)).toEqual({
      error: 'chave_invalida',
    });
    expect(await beginApiCall(anon, 'qualquer-coisa', null)).toEqual({ error: 'chave_invalida' });
    // Sem o cabeçalho do bilhete o gancho não faz nada: a conta segue lendo normalmente.
    expect(Array.isArray(await listMyCampaigns(gm.client, gm.id))).toBe(true);
  });

  it('monta campanha, sessão, roteiro, NPC, mapa e convite pela chave do mestre', async () => {
    const begun = await begin(keys.gm);
    expect(begun.owner.id).toBe(gm.id);
    expect(begun.key.firstUsedAt).toBeTruthy();
    const client = ticketClient(begun);
    campaignId = await createCampaign(client, {
      name: `[TESTE] Muse ${runId}`,
      description: 'Criada pela API do Muse no teste ao vivo.',
      systemId: 'dnd5e',
      characterRules: {},
      creationQuestions: [],
    });
    const campaign = await getCampaign(client, campaignId, gm.id);
    expect(campaign?.ownerId).toBe(gm.id);
    sessionId = await createSession(client, campaignId, {
      title: 'Sessão 1',
      scheduledAt: null,
      isPublished: false,
      isExtra: false,
      mode: 'presencial',
      physicalDice: false,
    });
    await createSessionBlock(client, {
      sessionId,
      campaignId,
      position: 0,
      visibility: 'gm',
      content: { type: 'paragraph', data: { text: 'Segredo do roteiro' } },
    });
    const open = await createSessionBlock(client, {
      sessionId,
      campaignId,
      position: 1,
      visibility: 'members',
      content: { type: 'paragraph', data: { text: 'Trecho liberado' } },
    });
    expect(open.visibility).toBe('members');
    await publishSession(client, sessionId);
    const npcId = await createCreature(client, campaignId, {
      kind: 'npc',
      name: '[TESTE] Taverneiro',
      subtitle: '',
      description: '',
      visibility: 'members',
      size: 'medium',
    });
    await updateCreatureGmData(client, npcId, {
      stats: {},
      notes: '',
      secrets: 'Segredo do mestre',
    });
    const mapId = await createSessionMap(client, {
      campaignId,
      sessionId,
      name: 'Taverna',
      showGrid: true,
    });
    await addMapToken(client, {
      mapId,
      campaignId,
      kind: 'marker',
      label: 'Porta',
      x: 1,
      y: 1,
      size: 'medium',
    });
    expect(await listMapTokens(client, mapId)).toHaveLength(1);
    const invite = await createCampaignInvite(client, campaignId, {
      expiresInDays: 7,
      maxUses: 1,
      invitedEmail: null,
    });
    // O jogador entra pela própria sessão normal.
    await acceptCampaignInvite(player.client, invite.code);
    await logApiAction(client, 'campanha.criar', 'campanha', campaignId);
  }, 60_000);

  it('chave só de leitura lê, mas não cria', async () => {
    const client = ticketClient(await begin(keys.gmRead));
    expect((await listMyCampaigns(client, gm.id)).map((entry) => entry.id)).toContain(campaignId);
    await expect(
      createCampaign(client, {
        name: '[TESTE] não pode',
        description: '',
        systemId: 'dnd5e',
        characterRules: {},
        creationQuestions: [],
      }),
    ).rejects.toMatchObject({ code: 'forbidden' });
  });

  it('a chave não vê nem mexe em chaves', async () => {
    const client = ticketClient(await begin(keys.gm));
    expect(await listApiKeys(client)).toEqual([]);
    await expect(revokeApiKey(client, keyIds.gmRead)).rejects.toBeTruthy();
    await expect(
      createApiKey(client, { name: 'x', scopes: ['ler'], expiresAt: null }),
    ).rejects.toBeTruthy();
    expect(await listApiAudit(client)).toEqual([]);
  });

  it('jogador age como jogador: sem segredo do mestre e sem editar o que é do mestre', async () => {
    const client = ticketClient(await begin(keys.player));
    const blocks = await listSessionBlocks(client, sessionId);
    expect(blocks.map((block) => block.visibility)).toEqual(['members']);
    await expect(
      updateSessionBlock(client, blocks[0]?.id ?? '', { visibility: 'gm' }),
    ).rejects.toMatchObject({ code: 'forbidden' });
    await expect(
      updateCampaign(client, campaignId, {
        name: '[TESTE] tomada',
        description: '',
        partySheetsVisible: true,
        playersCanEditSheets: true,
      }),
    ).rejects.toBeTruthy();
    const { data: npcs } = await client
      .from('creatures')
      .select('id')
      .eq('campaign_id', campaignId);
    const npc = await getCreature(client, npcs?.[0]?.id ?? '', true);
    expect(npc?.name).toBe('[TESTE] Taverneiro');
    expect(JSON.stringify(npc)).not.toContain('Segredo do mestre');
  });

  it('isolamento: outra conta não enxerga a campanha', async () => {
    const outsider = await createLiveUser(admin, 'estranho');
    const created = await createApiKey(outsider.client, {
      name: '[TESTE] estranho',
      scopes: ['ler', 'campanhas'],
      expiresAt: null,
    });
    const client = ticketClient(await begin(created.key));
    expect(await getCampaign(client, campaignId, outsider.id)).toBeNull();
    const { data } = await client
      .from('campaigns')
      .update({ name: 'x' })
      .eq('id', campaignId)
      .select('id');
    expect(data ?? []).toEqual([]);
  });

  it('auditoria: o dono vê o que a chave fez, sem corpo nem chave', async () => {
    const entries = await listApiAudit(gm.client);
    const entry = entries.find((item) => item.targetId === campaignId);
    expect(entry).toMatchObject({ action: 'campanha.criar', keyName: '[TESTE] Muse' });
    expect(JSON.stringify(entries)).not.toContain(keys.gm);
  });

  it('idempotência: a mesma Idempotency-Key devolve a primeira resposta, só para a mesma chave', async () => {
    const mine = ticketClient(await begin(keys.gm));
    await saveIdempotentResponse(mine, `idem-${runId}`, 'POST', 'campanhas', 201, {
      id: campaignId,
    });
    const again = await getIdempotentResponse(mine, `idem-${runId}`, 'POST', 'campanhas');
    expect(again).toEqual({ status: 201, body: { id: campaignId }, sameRoute: true });
    const other = ticketClient(await begin(keys.player));
    expect(await getIdempotentResponse(other, `idem-${runId}`, 'POST', 'campanhas')).toBeNull();
  });

  it('expirada e revogada param na hora (inclusive o bilhete já emitido)', async () => {
    await admin
      .from('api_keys')
      .update({ expires_at: new Date(Date.now() - 60_000).toISOString() })
      .eq('id', keyIds.gmRead);
    expect(await beginApiCall(anon, keys.gmRead, null)).toEqual({ error: 'chave_expirada' });

    const issued = ticketClient(await begin(keys.gm));
    await revokeApiKey(gm.client, keyIds.gm);
    expect(await beginApiCall(anon, keys.gm, null)).toEqual({ error: 'chave_revogada' });
    await expect(listMyCampaigns(issued, gm.id)).rejects.toMatchObject({ code: 'session_expired' });
  });

  it('limite por minuto devolve limite_excedido com tempo de espera', async () => {
    let limited: { error: string; retryAfter?: number } | null = null;
    for (let batch = 0; batch < 8 && !limited; batch += 1) {
      const results = await Promise.all(
        Array.from({ length: 50 }, () => beginApiCall(anon, keys.player, null)),
      );
      limited =
        (results.find((result) => 'error' in result) as { error: string; retryAfter?: number }) ??
        null;
    }
    expect(limited?.error).toBe('limite_excedido');
    expect(limited?.retryAfter).toBeGreaterThan(0);
  }, 120_000);
});
