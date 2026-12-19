import { PARTY_CARDS, PARTY_HEROES, findPartyCard, partyCombatTurn } from '@codexveil/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { admin, expectSqlError, TestDatabase, type TestUser } from '../support/pglite';

let db: TestDatabase;

beforeAll(async () => {
  db = await TestDatabase.create();
});

afterAll(async () => {
  await db.close();
});

interface Option {
  id: string;
  text?: string;
  mine?: boolean;
  hidden?: boolean;
  authorId?: string | null;
  votes?: number | null;
}
interface State {
  isGm: boolean;
  room: { status: string; code: string; enemyHp: number | null; mode: string };
  players: {
    userId: string;
    hero: string | null;
    points: number;
    hp: number;
    maxHp: number;
    submitted: boolean;
    voted: boolean;
  }[];
  round: {
    id: string;
    kind: string;
    revealed: boolean;
    tied: string[];
    winnerId: string | null;
    roll: number | null;
    outcome: string | null;
    enemyDamage: number | null;
    heroDamage: number | null;
  } | null;
  options: Option[];
  mySubmission: string | null;
  myVote: string | null;
  history: {
    number: number;
    winnerText: string | null;
    winnerName: string | null;
    roll: number | null;
  }[];
}

/** Chama uma função `party_*` como a pessoa; devolve o primeiro valor. */
async function call<T = unknown>(user: TestUser, fn: string, ...args: unknown[]): Promise<T> {
  const params = args.map((_, index) => `$${index + 1}`).join(', ');
  const row = await db.as(user, (s) =>
    s.one<Record<string, T>>(`select public.${fn}(${params}) as value`, args),
  );
  return row.value as T;
}
const state = (user: TestUser, room: string) => call<State>(user, 'party_state', room);
const select = <T>(user: TestUser, sql: string, params: unknown[] = []) =>
  db.as(user, (s) => s.query<T>(sql, params));

async function setupRoom(players: number) {
  const gm = await db.createUser('Mestre da Festa');
  const users: TestUser[] = [];
  const room = await call<string>(gm, 'party_create_room', 'Festa de teste', 60);
  const { code } = (await state(gm, room)).room;
  for (let index = 0; index < players; index += 1) {
    const user = await db.createUser(`Jogador ${index + 1}`);
    expect(await call(user, 'party_join', code.toLowerCase())).toBe(room);
    await call(user, 'party_pick_hero', room, PARTY_HEROES[index]!.key);
    users.push(user);
  }
  return { gm, users, room, code };
}

async function storyRound(
  gm: TestUser,
  room: string,
  users: TestUser[],
  scene = 'Uma ponte caiu.',
) {
  await call(gm, 'party_start_scene', room, scene);
  await call(gm, 'party_open_writing', room, 60);
  for (const [index, user] of users.entries()) {
    await call(user, 'party_submit', room, `Ação de ${index + 1}`);
  }
  await call(gm, 'party_open_voting', room, 60);
  return state(gm, room);
}

describe('Modo Festa: sala e lobby', () => {
  it('código legível, entrada sem duplicar e herói sem repetir', async () => {
    const { gm, users, room, code } = await setupRoom(2);
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{5}$/);
    // Reconectar volta para a mesma sala, sem outra linha.
    expect(await call(users[0]!, 'party_join', ` ${code.slice(0, 2)}-${code.slice(2)} `)).toBe(
      room,
    );
    expect((await state(gm, room)).players).toHaveLength(2);
    expect(
      await expectSqlError(call(users[1]!, 'party_pick_hero', room, PARTY_HEROES[0]!.key), '23505'),
    ).toContain('já escolheu');
    const stranger = await db.createUser('Estranho');
    await expectSqlError(state(stranger, room), '42501');
    expect(await select(stranger, 'select id from public.party_rooms')).toEqual([]);
    expect(await select(stranger, 'select user_id from public.party_players')).toEqual([]);
  });

  it('até 8 jogadores, todos com herói para começar, e removido não volta', async () => {
    const { gm, users, room, code } = await setupRoom(8);
    const late = await db.createUser('Atrasado');
    expect(await expectSqlError(call(late, 'party_join', code), '22023')).toContain('cheia');
    await call(gm, 'party_remove_player', room, users[7]!.id);
    await expectSqlError(call(users[7]!, 'party_join', code), '42501');
    await expectSqlError(state(users[7]!, room), '42501');
    await call(late, 'party_join', code);
    expect(await expectSqlError(call(gm, 'party_start_scene', room, 'Começa'), '22023')).toContain(
      'herói',
    );
    await call(late, 'party_pick_hero', room, PARTY_HEROES[7]!.key);
    await call(gm, 'party_start_scene', room, 'Começa');
    expect(
      await expectSqlError(call(await db.createUser('Tarde'), 'party_join', code), '22023'),
    ).toContain('começou');
    // Jogador não manda na fase.
    await expectSqlError(call(users[0]!, 'party_open_writing', room, 60), '42501');
    await expectSqlError(call(users[0]!, 'party_close_room', room), '42501');
  });

  it('os números do banco são os mesmos do pacote de regras', async () => {
    for (const hero of PARTY_HEROES) {
      const row = await db.as(admin, (s) =>
        s.one<{ hp: number }>(`select private.party_hero_hp($1) as hp`, [hero.key]),
      );
      expect(row.hp).toBe(hero.hp);
    }
    for (const card of PARTY_CARDS) {
      const row = await db.as(admin, (s) =>
        s.one<{ values: number[] }>(`select private.party_card($1) as values`, [card.key]),
      );
      expect(row.values).toEqual([card.attack, card.damage, card.reduce, card.heal]);
    }
  });
});

describe('Modo Festa: ações e votos ocultos', () => {
  it('ninguém lê a ação nem o voto de outro antes da revelação, nem pela API', async () => {
    const { gm, users, room } = await setupRoom(3);
    const [a, b, c] = users as [TestUser, TestUser, TestUser];
    await call(gm, 'party_start_scene', room, 'O portão está trancado.');
    await call(gm, 'party_open_writing', room, 60);
    await call(a, 'party_submit', room, 'Escalo o muro.');
    await call(a, 'party_submit', room, 'Escalo o muro em silêncio.');
    await call(b, 'party_submit', room, 'Bato na porta.');

    // Escrita: B só vê a própria; o mestre não vê texto nenhum, só quem já mandou.
    expect(await select<{ text: string }>(b, 'select text from public.party_submissions')).toEqual([
      { text: 'Bato na porta.' },
    ]);
    const gmView = await state(gm, room);
    expect(gmView.options).toEqual([]);
    expect(gmView.players.map((player) => player.submitted)).toEqual([true, true, false]);
    expect((await state(b, room)).mySubmission).toBe('Bato na porta.');

    await call(gm, 'party_open_voting', room, 60);
    // Late: escrita fechada.
    await expectSqlError(call(c, 'party_submit', room, 'Atrasado'), '22023');

    const ballot = (await state(b, room)).options;
    expect(ballot).toHaveLength(2);
    expect(ballot.every((option) => option.authorId == null && option.votes == null)).toBe(true);
    const mineForB = ballot.find((option) => option.mine)!;
    const fromA = ballot.find((option) => !option.mine)!;
    expect(fromA.text).toBe('Escalo o muro em silêncio.');
    // Pela tabela, B continua lendo só a própria ação, e nenhum autor aparece.
    expect(await select(b, 'select user_id from public.party_submissions')).toEqual([
      { user_id: b.id },
    ]);
    expect(await expectSqlError(call(b, 'party_vote', room, mineForB.id), '22023')).toContain(
      'própria',
    );
    await call(b, 'party_vote', room, fromA.id);
    await call(c, 'party_vote', room, mineForB.id);
    await call(c, 'party_vote', room, fromA.id);
    expect(await select(c, 'select voter_id from public.party_votes')).toEqual([
      { voter_id: c.id },
    ]);
    expect(await select(gm, 'select voter_id from public.party_votes')).toEqual([]);
    expect((await state(c, room)).myVote).toBe(fromA.id);
    // B não fecha a votação pela API.
    await expectSqlError(call(b, 'party_reveal', room), '42501');

    await call(gm, 'party_reveal', room);
    const revealed = await state(b, room);
    expect(revealed.round?.winnerId).toBe(fromA.id);
    expect(revealed.options.find((option) => option.id === fromA.id)).toMatchObject({
      authorId: a.id,
      votes: 2,
    });
    expect(await select(b, 'select voter_id from public.party_votes')).toHaveLength(2);
    expect(await select(b, 'select user_id from public.party_submissions')).toHaveLength(2);
    await expectSqlError(call(b, 'party_vote', room, fromA.id), '22023');

    const roll = await call<number>(gm, 'party_roll', room);
    expect(roll).toBeGreaterThanOrEqual(1);
    expect(roll).toBeLessThanOrEqual(20);
    const after = await state(a, room);
    expect(after.players.find((player) => player.userId === a.id)?.points).toBe(1);
    expect(after.round?.outcome).toBeTruthy();
  });

  it('o servidor recusa ação e voto depois do tempo', async () => {
    const { gm, users, room } = await setupRoom(2);
    await call(gm, 'party_start_scene', room, 'Corre!');
    await call(gm, 'party_open_writing', room, 15);
    await db.as(admin, (s) =>
      s.query(
        `update public.party_rooms set phase_ends_at = now() - interval '5 seconds' where id = $1`,
        [room],
      ),
    );
    expect(
      await expectSqlError(call(users[0]!, 'party_submit', room, 'Tarde demais'), '22023'),
    ).toContain('tempo');
  });

  it('empate: o mestre escolhe entre as empatadas, e o dado só rola depois', async () => {
    const { gm, users, room } = await setupRoom(2);
    const [a, b] = users as [TestUser, TestUser];
    const view = await storyRound(gm, room, users);
    const ofA = (await state(b, room)).options.find((option) => !option.mine)!;
    const ofB = view.options.find((option) => option.id !== ofA.id)!;
    await call(b, 'party_vote', room, ofA.id);
    await call(a, 'party_vote', room, ofB.id);
    await call(gm, 'party_reveal', room);
    const tied = await state(gm, room);
    expect(tied.round?.winnerId).toBeNull();
    expect([...tied.round!.tied].sort()).toEqual([ofA.id, ofB.id].sort());
    await expectSqlError(call(gm, 'party_roll', room), '22023');
    await expectSqlError(call(a, 'party_choose_winner', room, ofA.id), '42501');
    await expectSqlError(call(gm, 'party_choose_winner', room, crypto.randomUUID()), '22023');
    await call(gm, 'party_choose_winner', room, ofB.id);
    await call(gm, 'party_roll', room);
    const points = (await state(gm, room)).players.map((player) => [player.userId, player.points]);
    expect(points).toEqual([
      [a.id, 0],
      [b.id, 1],
    ]);
  });

  it('ação ocultada pelo mestre sai da votação, perde os votos e fica no registro', async () => {
    const { gm, users, room } = await setupRoom(3);
    const [a, b, c] = users as [TestUser, TestUser, TestUser];
    await storyRound(gm, room, users);
    const ofA = (await state(b, room)).options.find((option) => option.text === 'Ação de 1')!;
    await call(b, 'party_vote', room, ofA.id);
    await expectSqlError(call(b, 'party_hide_submission', ofA.id, true, 'ofensiva'), '42501');
    await call(gm, 'party_hide_submission', ofA.id, true, 'ofensiva');
    expect((await state(c, room)).options.map((option) => option.text)).not.toContain('Ação de 1');
    expect((await state(b, room)).myVote).toBeNull();
    expect((await state(a, room)).options.find((option) => option.mine)).toMatchObject({
      hidden: true,
      hiddenReason: 'ofensiva',
    });
    await expectSqlError(call(c, 'party_vote', room, ofA.id), '22023');
    await call(gm, 'party_reveal', room);
    // Depois da revelação, a ação oculta continua fora para os jogadores; o mestre ainda a vê.
    expect(
      await select<{ text: string }>(c, 'select text from public.party_submissions order by text'),
    ).toEqual([{ text: 'Ação de 2' }, { text: 'Ação de 3' }]);
    expect(await select(gm, 'select id from public.party_submissions where hidden')).toHaveLength(
      1,
    );
  });
});

describe('Modo Festa: combate e fim', () => {
  it('cartas de apoio e defesa mexem nos PV do inimigo e dos heróis como na regra', async () => {
    const { gm, users, room } = await setupRoom(3);
    await call(gm, 'party_start_scene', room, 'Um monstro aparece.');
    await call(gm, 'party_start_combat', room, 'Guardião', 30, 3);
    for (const card of ['grito', 'muralha']) {
      const before = await state(gm, room);
      await call(gm, 'party_combat_turn', room, 30);
      for (const user of users) await call(user, 'party_vote', room, card);
      await call(gm, 'party_reveal', room);
      const roll = await call<number>(gm, 'party_roll', room);
      const after = await state(gm, room);
      const expected = partyCombatTurn(roll, findPartyCard(card), {
        hp: before.room.enemyHp!,
        damage: 3,
      });
      expect(after.round).toMatchObject({
        winnerId: card,
        enemyDamage: expected.enemyDamage,
        heroDamage: expected.heroDamage,
      });
      expect(after.room.enemyHp).toBe(before.room.enemyHp! - expected.enemyDamage);
      after.players.forEach((player, index) => {
        const was = before.players[index]!;
        expect(player.hp).toBe(Math.min(was.maxHp, Math.max(0, was.hp - expected.heroDamage)));
      });
    }
    await expectSqlError(call(users[0]!, 'party_vote', room, 'grito'), '22023');
    await call(gm, 'party_end_combat', room);
    expect((await state(gm, room)).room.mode).toBe('historia');
  });

  it('sala encerrada não aceita nada novo e o histórico continua legível', async () => {
    const { gm, users, room, code } = await setupRoom(2);
    await storyRound(gm, room, users);
    const option = (await state(users[1]!, room)).options.find((item) => !item.mine)!;
    await call(users[1]!, 'party_vote', room, option.id);
    await call(gm, 'party_reveal', room);
    await call(gm, 'party_roll', room);
    await call(gm, 'party_set_result', room, 'A ponte aguentou.');
    await call(gm, 'party_close_room', room);
    const final = await state(users[0]!, room);
    expect(final.room.status).toBe('fim');
    expect(final.history).toEqual([
      expect.objectContaining({ number: 1, winnerText: 'Ação de 1', winnerName: 'Jogador 1' }),
    ]);
    await expectSqlError(call(await db.createUser('Novo'), 'party_join', code), 'P0002');
    await expectSqlError(call(gm, 'party_start_scene', room, 'De novo'), '22023');
    await expectSqlError(call(users[0]!, 'party_submit', room, 'Mais uma'), '22023');
  });

  it('só o mestre apaga a sala, e só depois de encerrada; tudo sai junto', async () => {
    const { gm, users, room } = await setupRoom(2);
    await storyRound(gm, room, users);
    await expectSqlError(call(gm, 'party_delete_room', room), '22023');
    await call(gm, 'party_close_room', room);
    await expectSqlError(call(users[0]!, 'party_delete_room', room), '42501');
    await call(gm, 'party_delete_room', room);
    const left = await db.as(admin, (s) =>
      s.query(
        `select (select count(*) from public.party_rooms where id = $1)::int as rooms,
                (select count(*) from public.party_players where room_id = $1)::int as players,
                (select count(*) from public.party_rounds where room_id = $1)::int as rounds,
                (select count(*) from public.party_submissions where room_id = $1)::int as actions`,
        [room],
      ),
    );
    expect(left).toEqual([{ rooms: 0, players: 0, rounds: 0, actions: 0 }]);
    await expectSqlError(call(gm, 'party_delete_room', room), '42501');
  });
});

describe('Modo Festa: 8 jogadores', () => {
  it('apuração, pontos e PV fecham sem voto nem ponto duplicado', async () => {
    const { gm, users, room } = await setupRoom(8);
    const expectedPoints = new Map(users.map((user) => [user.id, 0]));
    for (let round = 0; round < 4; round += 1) {
      await storyRound(gm, room, users, `Cena ${round + 1}`);
      const ballots = await Promise.all(users.map((user) => state(user, room)));
      // Cada um vota duas vezes (muda de ideia); só o último voto conta.
      for (const [index, user] of users.entries()) {
        const others = ballots[index]!.options.filter((option) => !option.mine);
        await call(user, 'party_vote', room, others[(index + round) % others.length]!.id);
        await call(user, 'party_vote', room, others[round % others.length]!.id);
      }
      const votes = await db.as(admin, (s) =>
        s.query<{ submission_id: string; total: number }>(
          `select submission_id, count(*)::int as total from public.party_votes
           where round_id = (select id from public.party_rounds where room_id = $1 order by number desc limit 1)
           group by submission_id`,
          [room],
        ),
      );
      expect(votes.reduce((sum, row) => sum + row.total, 0)).toBe(8);
      await call(gm, 'party_reveal', room);
      let view = await state(gm, room);
      const counted = new Map(votes.map((row) => [row.submission_id, row.total]));
      for (const option of view.options) expect(option.votes).toBe(counted.get(option.id) ?? 0);
      const top = Math.max(...view.options.map((option) => option.votes ?? 0));
      const leaders = view.options.filter((option) => option.votes === top);
      if (leaders.length > 1) {
        expect(view.round?.winnerId).toBeNull();
        await call(gm, 'party_choose_winner', room, leaders[0]!.id);
      }
      view = await state(gm, room);
      const winner = view.options.find((option) => option.id === view.round?.winnerId)!;
      await call(gm, 'party_roll', room);
      await expectSqlError(call(gm, 'party_roll', room), '22023');
      expectedPoints.set(winner.authorId!, expectedPoints.get(winner.authorId!)! + 1);
    }
    const scored = (await state(gm, room)).players;
    expect(scored.map((player) => player.points)).toEqual(
      users.map((user) => expectedPoints.get(user.id)),
    );
    expect(scored.reduce((sum, player) => sum + player.points, 0)).toBe(4);

    // Combate com 8 heróis: a carta mais votada vale, e todos levam o mesmo dano.
    await call(gm, 'party_start_combat', room, 'Colosso', 60, 5);
    await call(gm, 'party_combat_turn', room, 30);
    for (const [index, user] of users.entries()) {
      await call(user, 'party_vote', room, index < 5 ? 'muralha' : 'grito');
    }
    await call(gm, 'party_reveal', room);
    const roll = await call<number>(gm, 'party_roll', room);
    const expected = partyCombatTurn(roll, findPartyCard('muralha'), { hp: 60, damage: 5 });
    const end = await state(gm, room);
    expect(end.round?.winnerId).toBe('muralha');
    expect(end.room.enemyHp).toBe(60 - expected.enemyDamage);
    for (const player of end.players) {
      expect(player.hp).toBe(Math.max(0, player.maxHp - expected.heroDamage));
    }
    expect((await state(gm, room)).history.filter((item) => item.roll !== null)).toHaveLength(5);
  });
});
