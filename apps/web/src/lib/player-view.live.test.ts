/**
 * Visão do jogador com segunda conta, ao vivo: entra no site com a sessão de um jogador temporário
 * e lê o que cada página da campanha entrega ao navegador dele (texto e dados embutidos). Não clica
 * em nada. Precisa das mesmas variáveis de `api.live.test.ts`; fora delas é ignorado. Cria contas e
 * dados temporários e apaga tudo no fim.
 */
import {
  acceptCampaignInvite,
  createCampaign,
  createCampaignInvite,
  createSession,
  createSessionMap,
  listMapTokens,
  getActiveMap,
  listDiceRolls,
  moveMyToken,
  rollDice,
  setActiveMap,
  setSessionStatus,
  updateCreatureGmData,
  type CodexveilClient,
  type Database,
} from '@codexveil/database';
import { cyberpunkSheetSchema } from '@codexveil/rpg-systems/cyberpunk-red';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const site = process.env.CODEXVEIL_LIVE_API_URL;
const url = process.env.CODEXVEIL_LIVE_SUPABASE_URL ?? '';
const publishableKey = process.env.CODEXVEIL_LIVE_PUBLISHABLE_KEY ?? '';
const secretKey = process.env.CODEXVEIL_LIVE_SECRET_KEY ?? '';
const live = Boolean(site && url && publishableKey && secretKey);

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const password = `Visao${runId}9x`;

/** Cliente com a sessão em cookies, como no navegador: os mesmos cookies abrem as páginas. */
async function signIn(admin: CodexveilClient, role: string) {
  const email = `codexveil-visao-${runId}-${role}@example.com`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: `[TESTE] ${role}` },
  });
  if (error) throw error;
  const jar = new Map<string, string>();
  const client = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => jar.set(name, value)),
    },
  });
  const signed = await client.auth.signInWithPassword({ email, password });
  if (signed.error) throw signed.error;
  const page = async (path: string) => {
    const response = await fetch(`${site}${path}`, {
      headers: { cookie: [...jar].map(([name, value]) => `${name}=${value}`).join('; ') },
    });
    const html = await response.text();
    const text = html
      .replace(/<script[\s\S]*?<\/script>/g, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ');
    return { status: response.status, html, text };
  };
  return { id: data.user.id, client, page };
}

async function insert(client: CodexveilClient, table: string, row: Record<string, unknown>) {
  const { data, error } = await client
    .from(table as never)
    .insert(row as never)
    .select('id')
    .single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return (data as { id: string }).id;
}

describe.skipIf(!live)('visão do jogador com segunda conta (site + Supabase real)', () => {
  let admin: CodexveilClient;
  let gm: Awaited<ReturnType<typeof signIn>>;
  let player: Awaited<ReturnType<typeof signIn>>;
  let campaignId = '';
  let mapId = '';
  let characterId = '';
  const users: string[] = [];
  const tokens = { mine: '', npc: '', hidden: '' };
  let base = '';

  beforeAll(async () => {
    admin = createClient<Database>(url, secretKey, { auth: { persistSession: false } });
    gm = await signIn(admin, 'mestre');
    users.push(gm.id);
    player = await signIn(admin, 'jogador');
    users.push(player.id);

    campaignId = await createCampaign(gm.client, {
      name: `[TESTE] Visão ${runId}`,
      description: '',
      systemId: 'cyberpunk-red',
      characterRules: {},
      creationQuestions: [],
    } as never);
    base = `/campanhas/${campaignId}`;
    const invite = await createCampaignInvite(gm.client, campaignId, {
      maxUses: 1,
      expiresInDays: 1,
    } as never);
    await acceptCampaignInvite(player.client, invite.code);

    const sheet = cyberpunkSheetSchema.parse({
      stats: { emp: 6 },
      humanity: { current: 37, log: [{ at: '2026-12-20', text: 'Ajuste secreto' }] },
    });
    const character = await player.client.rpc('create_character', {
      p_system_id: 'cyberpunk-red',
      p_name: '[TESTE] Cromada',
      p_campaign_id: campaignId,
      p_sheet: sheet as never,
      p_resources: [] as never,
    } as never);
    if (character.error) throw character.error;
    characterId = String(character.data);
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;
    if (campaignId) await admin.from('campaigns').delete().eq('id', campaignId);
    for (const id of users) await admin.auth.admin.deleteUser(id);
  }, 60_000);

  it('Sessão: só o trecho liberado; o oculto e a nota do mestre não chegam ao navegador', async () => {
    const sessionId = await createSession(gm.client, campaignId, {
      title: 'Noite de teste',
      scheduledAt: null,
      isPublished: true,
      isExtra: false,
      mode: 'online',
      physicalDice: false,
    } as never);
    await setSessionStatus(gm.client, sessionId, 'in_progress');
    const block = (position: number, type: string, text: string, visibility: string) =>
      insert(gm.client, 'session_blocks', {
        session_id: sessionId,
        campaign_id: campaignId,
        position,
        type,
        data: { text },
        visibility,
      });
    await block(1, 'paragraph', 'LoreLiberadaUm', 'members');
    await block(2, 'paragraph', 'LoreOcultaDois', 'gm');
    await block(3, 'gm_note', 'NotaDoMestreTres', 'gm');

    const seen = await player.page(`${base}/sessao`);
    expect(seen.status).toBe(200);
    expect(seen.html).toContain('LoreLiberadaUm');
    expect(seen.html).not.toContain('LoreOcultaDois');
    expect(seen.html).not.toContain('NotaDoMestreTres');
    expect((await gm.page(`${base}/sessao`)).html).toContain('NotaDoMestreTres');

    // O último trecho do roteiro é liberado antes do quarto: a lista segue a liberação.
    const early = await block(4, 'paragraph', 'LoreQuatro', 'gm');
    const late = await block(5, 'paragraph', 'LoreCinco', 'gm');
    for (const id of [late, early]) {
      const { error } = await gm.client
        .from('session_blocks')
        .update({ visibility: 'members' })
        .eq('id', id);
      expect(error).toBeNull();
    }
    const { text } = await player.page(`${base}/sessao`);
    const order = ['LoreLiberadaUm', 'LoreCinco', 'LoreQuatro'].map((word) => text.indexOf(word));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);

    mapId = await createSessionMap(gm.client, {
      campaignId,
      sessionId,
      name: 'Beco',
      showGrid: true,
    });
  }, 90_000);

  it('Biblioteca: NPC liberado sem o segredo; o escondido não aparece', async () => {
    const npc = (name: string, visibility: string) =>
      insert(gm.client, 'creatures', {
        campaign_id: campaignId,
        kind: 'npc',
        name,
        visibility,
      });
    const shown = await npc('NpcLiberado', 'members');
    await npc('NpcEscondido', 'gm');
    await updateCreatureGmData(gm.client, shown, { stats: {}, notes: '', secrets: 'SegredoDoNpc' });
    const list = await player.page(`${base}/biblioteca`);
    expect(list.html).toContain('NpcLiberado');
    expect(list.html).not.toContain('NpcEscondido');
    const detail = await player.page(`${base}/biblioteca/${shown}`);
    expect(detail.status).toBe(200);
    expect(detail.html).not.toContain('SegredoDoNpc');
    expect((await gm.page(`${base}/biblioteca/${shown}`)).html).toContain('SegredoDoNpc');
  }, 90_000);

  it('Mapa: token oculto não chega; move só o próprio', async () => {
    const token = (label: string, extra: Record<string, unknown>) =>
      insert(gm.client, 'map_tokens', {
        map_id: mapId,
        campaign_id: campaignId,
        kind: 'marker',
        label,
        x: 1,
        y: 1,
        ...extra,
      });
    tokens.mine = await token('Cromada', { kind: 'character', character_id: characterId });
    tokens.npc = await token('Vigia', { x: 5 });
    tokens.hidden = await token('EmboscadaOculta', { x: 7, is_hidden: true });
    await setActiveMap(gm.client, campaignId, mapId);

    expect((await getActiveMap(player.client, campaignId))?.id).toBe(mapId);
    const seen = (await listMapTokens(player.client, mapId)).map((entry) => entry.label);
    expect(seen).toContain('Vigia');
    expect(seen).not.toContain('EmboscadaOculta');
    await moveMyToken(player.client, tokens.mine, 2, 2);
    await expect(moveMyToken(player.client, tokens.npc, 2, 2)).rejects.toThrow();
    const page = await player.page(`${base}/mapa`);
    expect(page.status).toBe(200);
    expect(page.html).not.toContain('EmboscadaOculta');
  }, 90_000);

  it('Dados: a rolagem secreta do mestre some; a da ficha do jogador vai ao mural', async () => {
    await rollDice(gm.client, {
      campaignId,
      expression: '1d10',
      label: 'RolagemSecreta',
      visibility: 'gm',
    });
    await rollDice(player.client, {
      campaignId,
      expression: '1d10',
      label: 'RolagemDaFicha',
      characterId,
    });
    const mine = await player.page(`${base}/dados`);
    expect(mine.html).toContain('RolagemDaFicha');
    expect(mine.html).not.toContain('RolagemSecreta');
    const wall = (await listDiceRolls(gm.client, campaignId)).map((roll) => roll.label);
    expect(wall).toEqual(expect.arrayContaining(['RolagemSecreta', 'RolagemDaFicha']));
  }, 90_000);

  it('Jogo e ficha: sem painel de Sanidade nem número de Humanidade na tela do jogador', async () => {
    const [game, sheet, gmGame] = await Promise.all([
      player.page(`${base}/jogo`),
      player.page(`${base}/personagem`),
      gm.page(`${base}/jogo`),
    ]);
    expect([game.status, sheet.status]).toEqual([200, 200]);
    expect(gmGame.html).toContain('Sanidade');
    expect(game.html).not.toContain('Sanidade');
    expect(sheet.text).toContain('Cromada');
    expect(sheet.text).not.toMatch(/Humanidade\D{0,20}37|37\s*\/\s*60|Ajuste secreto/);
  }, 90_000);
});
