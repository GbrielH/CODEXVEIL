import { AppError, type PartyOutcome, type PartyStatus } from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { isPostgrestLikeError, toAppError } from '../errors';
import type { Database } from '../types.gen';

/** Modo Festa: tudo passa pelas funções `party_*` do banco, que conferem fase, papel e prazo. */

export interface PartyOption {
  /** Ação (uuid) ou carta (chave). */
  id: string;
  text?: string;
  mine?: boolean;
  hidden?: boolean;
  hiddenReason?: string | null;
  /** Só depois da revelação. */
  authorId?: string | null;
  authorName?: string | null;
  votes?: number | null;
}

export interface PartyPlayer {
  userId: string;
  name: string;
  hero: string | null;
  points: number;
  hp: number;
  maxHp: number;
  submitted: boolean;
  voted: boolean;
}

export interface PartyRound {
  id: string;
  number: number;
  kind: 'cena' | 'combate';
  scene: string;
  revealed: boolean;
  tied: string[];
  winnerId: string | null;
  roll: number | null;
  outcome: PartyOutcome | null;
  attackTotal: number | null;
  enemyDamage: number | null;
  heroDamage: number | null;
  heal: number | null;
  resultText: string;
}

export interface PartyHistoryItem {
  number: number;
  kind: 'cena' | 'combate';
  scene: string;
  winnerText: string | null;
  winnerName: string | null;
  card: string | null;
  roll: number | null;
  outcome: PartyOutcome | null;
  enemyDamage: number | null;
  heroDamage: number | null;
  resultText: string;
}

export interface PartyState {
  /** Relógio do servidor no momento da leitura (para o timer não depender do relógio do aparelho). */
  now: string;
  me: string;
  isGm: boolean;
  room: {
    id: string;
    code: string;
    title: string;
    status: PartyStatus;
    mode: 'historia' | 'combate';
    timerSeconds: number;
    phaseEndsAt: string | null;
    enemyName: string | null;
    enemyHp: number | null;
    enemyMaxHp: number | null;
    enemyDamage: number | null;
    expiresAt: string;
    version: number;
    gmName: string;
  };
  players: PartyPlayer[];
  round: PartyRound | null;
  options: PartyOption[];
  /** Texto da sua ação nesta rodada (só você vê antes da revelação). */
  mySubmission: string | null;
  myVote: string | null;
  history: PartyHistoryItem[];
}

export interface PartyRoomSummary {
  id: string;
  code: string;
  title: string;
  status: PartyStatus;
  isGm: boolean;
  hero: string | null;
  updatedAt: string;
}

/** As mensagens das funções da festa são escritas para o jogador; mantém o texto delas. */
function partyError(error: unknown): AppError {
  if (isPostgrestLikeError(error) && error.message) {
    if (error.code === '22023') return new AppError('validation', error.message, { cause: error });
    if (error.code === '42501') return new AppError('forbidden', error.message, { cause: error });
    if (error.code === 'P0002') return new AppError('not_found', error.message, { cause: error });
    if (error.code === '23505') return new AppError('conflict', error.message, { cause: error });
  }
  return toAppError(error);
}

type PartyFunctions = Database['public']['Functions'];
type PartyFunction = Extract<keyof PartyFunctions, `party_${string}`>;

async function rpc<T>(
  client: CodexveilClient,
  fn: PartyFunction,
  args: PartyFunctions[PartyFunction]['Args'],
): Promise<T> {
  const { data, error } = await client.rpc(fn, args as never);
  if (error) throw partyError(error);
  return data as T;
}

export const createPartyRoom = (client: CodexveilClient, title: string, timerSeconds: number) =>
  rpc<string>(client, 'party_create_room', { p_title: title, p_timer: timerSeconds });

export const joinPartyRoom = (client: CodexveilClient, code: string) =>
  rpc<string>(client, 'party_join', { p_code: code });

export const getPartyState = (client: CodexveilClient, roomId: string) =>
  rpc<PartyState>(client, 'party_state', { p_room_id: roomId });

export async function listMyPartyRooms(client: CodexveilClient): Promise<PartyRoomSummary[]> {
  const rows = await rpc<
    {
      id: string;
      code: string;
      title: string;
      status: PartyStatus;
      is_gm: boolean;
      hero: string | null;
      updated_at: string;
    }[]
  >(client, 'party_my_rooms', {});
  return rows.map((row) => ({
    id: row.id,
    code: row.code,
    title: row.title,
    status: row.status,
    isGm: row.is_gm,
    hero: row.hero,
    updatedAt: row.updated_at,
  }));
}

export const pickPartyHero = (client: CodexveilClient, roomId: string, hero: string) =>
  rpc<null>(client, 'party_pick_hero', { p_room_id: roomId, p_hero: hero });

export const removePartyPlayer = (client: CodexveilClient, roomId: string, userId: string) =>
  rpc<null>(client, 'party_remove_player', { p_room_id: roomId, p_user_id: userId });

export const closePartyRoom = (client: CodexveilClient, roomId: string) =>
  rpc<null>(client, 'party_close_room', { p_room_id: roomId });

/** Apaga uma sala encerrada (só o mestre); some da lista de todos. */
export const deletePartyRoom = (client: CodexveilClient, roomId: string) =>
  rpc<null>(client, 'party_delete_room', { p_room_id: roomId });

export const startPartyScene = (client: CodexveilClient, roomId: string, scene: string) =>
  rpc<null>(client, 'party_start_scene', { p_room_id: roomId, p_scene: scene });

export const openPartyWriting = (client: CodexveilClient, roomId: string, seconds: number) =>
  rpc<null>(client, 'party_open_writing', { p_room_id: roomId, p_seconds: seconds });

export const submitPartyAction = (client: CodexveilClient, roomId: string, text: string) =>
  rpc<null>(client, 'party_submit', { p_room_id: roomId, p_text: text });

export const openPartyVoting = (client: CodexveilClient, roomId: string, seconds: number) =>
  rpc<null>(client, 'party_open_voting', { p_room_id: roomId, p_seconds: seconds });

export const hidePartyAction = (
  client: CodexveilClient,
  submissionId: string,
  hidden: boolean,
  reason = '',
) =>
  rpc<null>(client, 'party_hide_submission', {
    p_submission_id: submissionId,
    p_hidden: hidden,
    p_reason: reason,
  });

export const votePartyOption = (client: CodexveilClient, roomId: string, option: string) =>
  rpc<null>(client, 'party_vote', { p_room_id: roomId, p_option: option });

export const revealPartyVotes = (client: CodexveilClient, roomId: string) =>
  rpc<null>(client, 'party_reveal', { p_room_id: roomId });

export const choosePartyWinner = (client: CodexveilClient, roomId: string, option: string) =>
  rpc<null>(client, 'party_choose_winner', { p_room_id: roomId, p_option: option });

export const rollPartyDie = (client: CodexveilClient, roomId: string) =>
  rpc<number>(client, 'party_roll', { p_room_id: roomId });

export const setPartyResult = (client: CodexveilClient, roomId: string, text: string) =>
  rpc<null>(client, 'party_set_result', { p_room_id: roomId, p_text: text });

export const startPartyCombat = (
  client: CodexveilClient,
  roomId: string,
  enemy: { name: string; hp: number; damage: number },
) =>
  rpc<null>(client, 'party_start_combat', {
    p_room_id: roomId,
    p_enemy: enemy.name,
    p_hp: enemy.hp,
    p_damage: enemy.damage,
  });

export const nextPartyCombatTurn = (client: CodexveilClient, roomId: string, seconds: number) =>
  rpc<null>(client, 'party_combat_turn', { p_room_id: roomId, p_seconds: seconds });

export const endPartyCombat = (client: CodexveilClient, roomId: string) =>
  rpc<null>(client, 'party_end_combat', { p_room_id: roomId });

/** Segundos que faltam na fase, pelo relógio do servidor (`offsetMs` = servidor − aparelho). */
export function partySecondsLeft(
  state: PartyState,
  offsetMs: number,
  nowMs = Date.now(),
): number | null {
  if (!state.room.phaseEndsAt) return null;
  const left = new Date(state.room.phaseEndsAt).getTime() - (nowMs + offsetMs);
  return Math.max(0, Math.ceil(left / 1000));
}
