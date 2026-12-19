/**
 * Modo Festa contra o Supabase REAL: segurança com dois usuários pela API direta, Realtime e uma
 * partida simulada com 8 jogadores. Mesmas variáveis do `supabase.live.test.ts` (fora delas é
 * ignorado). As contas temporárias são apagadas no fim, o que remove a sala em cascata.
 */
import { PARTY_HEROES, findPartyCard, partyCombatTurn } from '@codexveil/domain';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { CodexveilClient } from '../../src/client';
import {
  choosePartyWinner,
  closePartyRoom,
  createCampaign,
  deleteCampaign,
  deletePartyRoom,
  listMyPartyRooms,
  createPartyRoom,
  getPartyState,
  joinPartyRoom,
  nextPartyCombatTurn,
  openPartyVoting,
  openPartyWriting,
  pickPartyHero,
  revealPartyVotes,
  rollPartyDie,
  startPartyCombat,
  startPartyScene,
  submitPartyAction,
  subscribeToChanges,
  votePartyOption,
  type PartyState,
} from '../../src/index';
import type { Database } from '../../src/types.gen';

const url = process.env.CODEXVEIL_LIVE_SUPABASE_URL;
const publishableKey = process.env.CODEXVEIL_LIVE_PUBLISHABLE_KEY;
const secretKey = process.env.CODEXVEIL_LIVE_SECRET_KEY;
const live = Boolean(url && publishableKey && secretKey);

interface LiveUser {
  id: string;
  client: CodexveilClient;
}

const runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const password = `Festa${runId}9x`;
const createdUserIds: string[] = [];

function newClient(key: string): CodexveilClient {
  return createClient<Database>(url ?? '', key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function createLiveUser(admin: CodexveilClient, role: string): Promise<LiveUser> {
  const email = `codexveil-festa-${runId}-${role}@example.com`;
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

const rejects = async (promise: Promise<unknown>) => {
  await expect(promise).rejects.toBeDefined();
};

describe.skipIf(!live)('Modo Festa no Supabase real', () => {
  let admin: CodexveilClient;
  let gm: LiveUser;
  let stranger: LiveUser;
  const players: LiveUser[] = [];
  let roomId: string;
  let code: string;

  beforeAll(async () => {
    admin = newClient(secretKey ?? '');
    gm = await createLiveUser(admin, 'mestre');
    stranger = await createLiveUser(admin, 'estranho');
    for (let index = 0; index < 8; index += 1) {
      players.push(await createLiveUser(admin, `jogador${index + 1}`));
    }
  }, 120_000);

  afterAll(async () => {
    if (!admin) return;
    for (const id of createdUserIds) await admin.auth.admin.deleteUser(id);
    // Confere que a limpeza levou a sala junto.
    if (roomId) {
      const { data } = await admin.from('party_rooms').select('id').eq('id', roomId);
      expect(data ?? []).toHaveLength(0);
    }
  }, 120_000);

  const [a, b] = [() => players[0]!, () => players[1]!];
  const state = (user: LiveUser) => getPartyState(user.client, roomId);

  it('sala, código, 8 jogadores, heróis únicos e reconexão sem duplicar', async () => {
    roomId = await createPartyRoom(gm.client, '[TESTE] Festa', 60);
    code = (await state(gm)).room.code;
    for (const [index, player] of players.entries()) {
      expect(await joinPartyRoom(player.client, code)).toBe(roomId);
      await pickPartyHero(player.client, roomId, PARTY_HEROES[index]!.key);
    }
    // Herói ocupado e nono jogador recusados; reentrar devolve a mesma sala e o mesmo herói.
    await rejects(pickPartyHero(b().client, roomId, PARTY_HEROES[0]!.key));
    await rejects(joinPartyRoom(stranger.client, code));
    expect(await joinPartyRoom(a().client, code)).toBe(roomId);
    const lobby = await state(a());
    expect(lobby.players).toHaveLength(8);
    expect(lobby.players.find((player) => player.userId === a().id)?.hero).toBe(
      PARTY_HEROES[0]!.key,
    );
    // Quem não está na sala não lê nada, nem pelas tabelas.
    await rejects(state(stranger));
    const { data: rooms } = await stranger.client.from('party_rooms').select('id');
    expect(rooms ?? []).toHaveLength(0);
  });

  it('jogador não avança fase nem escreve direto nas tabelas', async () => {
    await rejects(startPartyScene(b().client, roomId, 'Golpe'));
    await startPartyScene(gm.client, roomId, '[TESTE] Cena 1');
    await rejects(openPartyWriting(b().client, roomId, 60));
    await openPartyWriting(gm.client, roomId, 60);
    const round = (await state(gm)).round!;
    const { error } = await b().client.from('party_submissions').insert({
      round_id: round.id,
      room_id: roomId,
      user_id: b().id,
      text: 'direto',
      sort_key: 1,
    });
    expect(error).not.toBeNull();
    const { error: update } = await b()
      .client.from('party_rooms')
      .update({ status: 'votando' })
      .eq('id', roomId);
    // Sem permissão de escrita: ou erro, ou nenhuma linha alterada.
    expect(update !== null || (await state(gm)).room.status === 'escrevendo').toBe(true);
    expect((await state(gm)).room.status).toBe('escrevendo');
  });

  it('ação e voto ocultos de verdade pela API direta (jogador A × jogador B)', async () => {
    for (const [index, player] of players.entries()) {
      await submitPartyAction(player.client, roomId, `[TESTE] ação secreta ${index + 1}`);
    }
    const { data: seen } = await b().client.from('party_submissions').select('user_id, text');
    expect(seen?.map((row) => row.user_id)).toEqual([b().id]);
    const bState = await state(b());
    expect(JSON.stringify(bState)).not.toContain('ação secreta 1');
    await rejects(openPartyVoting(b().client, roomId, 60));

    await openPartyVoting(gm.client, roomId, 60);
    const ballot = await state(b());
    expect(ballot.options).toHaveLength(8);
    for (const option of ballot.options) {
      expect(option.authorId ?? null).toBeNull();
      expect(option.authorName ?? null).toBeNull();
    }
    const own = ballot.options.find((option) => option.mine)!;
    await rejects(votePartyOption(b().client, roomId, own.id));

    // Todos votam na ação do jogador 1 (ele vota na do jogador 2): vencedora sem empate.
    const target = (await state(a())).options.find((option) => !option.mine)!;
    const ofA = ballot.options.find((option) => option.text === '[TESTE] ação secreta 1')!;
    await votePartyOption(a().client, roomId, target.id);
    for (const player of players.slice(1)) {
      await votePartyOption(player.client, roomId, ofA.id);
      // Votar de novo troca o voto, sem duplicar.
      await votePartyOption(player.client, roomId, ofA.id);
    }
    const { data: votes } = await b().client.from('party_votes').select('voter_id');
    expect(votes?.map((row) => row.voter_id)).toEqual([b().id]);
    // Antes da revelação, ninguém vê autor nem contagem de votos (a lista de jogadores é da sala).
    for (const option of (await state(b())).options) {
      expect(option.authorId ?? null).toBeNull();
      expect(option.votes ?? null).toBeNull();
    }
  });

  it('revelação, d20 e ponto ao autor, avisando pelo Realtime', async () => {
    let changes = 0;
    let resolveLive: () => void = () => undefined;
    const isLive = new Promise<void>((resolve) => {
      resolveLive = resolve;
    });
    const unsubscribe = subscribeToChanges(
      b().client,
      `festa-live-${runId}`,
      [{ table: 'party_rooms', filter: `id=eq.${roomId}` }],
      {
        onChange: () => {
          changes += 1;
        },
        onStatus: (status) => {
          if (status === 'live') resolveLive();
        },
        debounceMs: 50,
      },
    );
    try {
      await isLive;
      await new Promise((resolve) => setTimeout(resolve, 300));
      changes = 0;
      await revealPartyVotes(gm.client, roomId);
      const deadline = Date.now() + 15_000;
      while (changes === 0 && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      expect(changes).toBeGreaterThan(0);
    } finally {
      unsubscribe();
    }
    const revealed = await state(b());
    const winner = revealed.options.find((option) => option.id === revealed.round!.winnerId)!;
    expect(winner.authorId).toBe(a().id);
    expect(winner.votes).toBe(7);
    expect(revealed.options.reduce((sum, option) => sum + (option.votes ?? 0), 0)).toBe(8);
    await rejects(rollPartyDie(b().client, roomId));
    const roll = await rollPartyDie(gm.client, roomId);
    expect(roll).toBeGreaterThanOrEqual(1);
    expect(roll).toBeLessThanOrEqual(20);
    await rejects(rollPartyDie(gm.client, roomId));
    const points = (await state(gm)).players.map((player) => player.points);
    expect(points.reduce((sum, value) => sum + value, 0)).toBe(1);
    expect((await state(gm)).players.find((player) => player.userId === a().id)?.points).toBe(1);
  });

  it('empate: o mestre escolhe; ninguém ganha ponto duplicado', async () => {
    await startPartyScene(gm.client, roomId, '[TESTE] Cena 2');
    await openPartyWriting(gm.client, roomId, 0);
    for (const [index, player] of players.entries()) {
      await submitPartyAction(player.client, roomId, `[TESTE] empate ${index + 1}`);
    }
    await openPartyVoting(gm.client, roomId, 0);
    // Cada um vota na ação do próximo: 8 opções empatadas com 1 voto.
    const texts = (await state(gm)).options;
    for (const [index, player] of players.entries()) {
      const next = `[TESTE] empate ${((index + 1) % 8) + 1}`;
      await votePartyOption(player.client, roomId, texts.find((o) => o.text === next)!.id);
    }
    await revealPartyVotes(gm.client, roomId);
    const tied = (await state(gm)).round!;
    expect(tied.tied).toHaveLength(8);
    expect(tied.winnerId).toBeNull();
    await rejects(choosePartyWinner(b().client, roomId, tied.tied[0]!));
    await choosePartyWinner(gm.client, roomId, tied.tied[0]!);
    await rollPartyDie(gm.client, roomId);
    const total = (await state(gm)).players.reduce((sum, player) => sum + player.points, 0);
    expect(total).toBe(2);
  });

  it('combate com carta de apoio e de defesa confere com as regras', async () => {
    await startPartyCombat(gm.client, roomId, { name: '[TESTE] Golem', hp: 30, damage: 3 });
    const before: PartyState = await state(gm);
    const hp = new Map(before.players.map((player) => [player.userId, player.hp]));
    for (const cardKey of ['grito', 'muralha']) {
      await nextPartyCombatTurn(gm.client, roomId, 0);
      for (const player of players) await votePartyOption(player.client, roomId, cardKey);
      await revealPartyVotes(gm.client, roomId);
      const enemyBefore = (await state(gm)).room.enemyHp!;
      const roll = await rollPartyDie(gm.client, roomId);
      const after = await state(gm);
      const expected = partyCombatTurn(roll, findPartyCard(cardKey), {
        hp: enemyBefore,
        damage: 3,
      });
      expect(after.room.enemyHp).toBe(enemyBefore - expected.enemyDamage);
      for (const player of after.players) {
        const previous = hp.get(player.userId)!;
        const next = Math.min(
          player.maxHp,
          Math.max(0, previous - expected.heroDamage) + expected.heal,
        );
        expect(player.hp).toBe(next);
        hp.set(player.userId, player.hp);
      }
      if (after.room.enemyHp === 0) break;
    }
  });

  it('sala encerrada não aceita nada e o histórico fica legível', async () => {
    await closePartyRoom(gm.client, roomId);
    await rejects(joinPartyRoom(stranger.client, code));
    await rejects(submitPartyAction(b().client, roomId, 'tarde'));
    await rejects(startPartyScene(gm.client, roomId, 'de novo'));
    const final = await state(b());
    expect(final.room.status).toBe('fim');
    expect(final.history.length).toBeGreaterThanOrEqual(3);
  });

  it('o mestre apaga a sala encerrada; some da lista de todos', async () => {
    await rejects(deletePartyRoom(b().client, roomId));
    await deletePartyRoom(gm.client, roomId);
    expect((await listMyPartyRooms(gm.client)).map((room) => room.id)).not.toContain(roomId);
    expect((await listMyPartyRooms(b().client)).map((room) => room.id)).not.toContain(roomId);
    await rejects(state(b()));
  });

  it('mestre sozinho não começa; com 1 jogador pelo código, começa', async () => {
    const solo = await createPartyRoom(gm.client, '[TESTE] Festa solo', 60);
    await expect(startPartyScene(gm.client, solo, 'Cena')).rejects.toThrow(/jogador/i);
    await joinPartyRoom(a().client, (await getPartyState(gm.client, solo)).room.code);
    await pickPartyHero(a().client, solo, PARTY_HEROES[0]!.key);
    await startPartyScene(gm.client, solo, '[TESTE] Cena solo');
    expect((await getPartyState(gm.client, solo)).room.status).toBe('cena');
    await closePartyRoom(gm.client, solo);
    await deletePartyRoom(gm.client, solo);
  });
});

describe.skipIf(!live)('Excluir campanha no Supabase real', () => {
  it('o dono exclui sem aviso falso; repetir não acusa falta de permissão; outro não exclui', async () => {
    const admin = newClient(secretKey ?? '');
    const owner = await createLiveUser(admin, 'dono');
    const other = await createLiveUser(admin, 'outro');
    try {
      const create = () =>
        createCampaign(owner.client, {
          name: `[TESTE] Campanha ${runId}`,
          description: '',
          creationQuestions: [],
          systemId: 'dnd5e',
          characterRules: {
            startingLevel: 1,
            abilityScoreMethods: ['point_buy'],
            allowEvilAlignments: false,
          },
        });
      const first = await create();
      await expect(deleteCampaign(other.client, first)).rejects.toMatchObject({
        code: 'not_found',
      });
      await deleteCampaign(owner.client, first);
      await expect(deleteCampaign(owner.client, first)).rejects.toMatchObject({
        code: 'not_found',
      });
      const { data } = await admin.from('campaigns').select('id').eq('id', first);
      expect(data ?? []).toHaveLength(0);
    } finally {
      await admin.auth.admin.deleteUser(owner.id);
      await admin.auth.admin.deleteUser(other.id);
    }
  });
});
