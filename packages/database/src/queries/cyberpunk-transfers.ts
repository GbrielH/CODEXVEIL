/** Cyberpunk RED: transferência de corpo (mestre) e de veículo (mestre ou dono). */
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { Json } from '../types.gen';
import { withSecrets } from './characters';

export interface HpValue {
  current: number;
  max: number;
}

export interface BodyTransfer {
  id: string;
  characterId: string;
  bodyId: string | null;
  bodyName: string;
  appliedAt: string;
  revertedAt: string | null;
  /** Ficha completa e PV de antes da troca, para desfazer. */
  before: { sheet: unknown; hp: HpValue | null };
}

const hpOf = (value: Json): HpValue | null =>
  value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  typeof value.current === 'number' &&
  typeof value.max === 'number'
    ? { current: value.current, max: value.max }
    : null;

/** Histórico do personagem, da mais nova à mais antiga. Só o mestre recebe linhas. */
export async function listBodyTransfers(
  client: CodexveilClient,
  characterId: string,
): Promise<BodyTransfer[]> {
  const { data, error } = await client
    .from('body_transfers')
    .select(
      'id, character_id, body_id, body_name, before_sheet, before_secrets, before_hp, applied_at, reverted_at',
    )
    .eq('character_id', characterId)
    .order('applied_at', { ascending: false })
    .limit(50);
  if (error) throw toAppError(error);
  return data.map((row) => ({
    id: row.id,
    characterId: row.character_id,
    bodyId: row.body_id,
    bodyName: row.body_name,
    appliedAt: row.applied_at,
    revertedAt: row.reverted_at,
    before: {
      sheet: withSecrets(row.before_sheet, { data: row.before_secrets }),
      hp: hpOf(row.before_hp),
    },
  }));
}

/** Grava a ficha calculada por `transferBody` e guarda a de antes, tudo junto. */
export async function applyBodyTransfer(
  client: CodexveilClient,
  input: { characterId: string; bodyId: string; version: number; sheet: unknown; hp: HpValue },
): Promise<string> {
  const { data, error } = await client.rpc('apply_body_transfer', {
    p_character_id: input.characterId,
    p_body_id: input.bodyId,
    p_expected_version: input.version,
    p_sheet: input.sheet as Json,
    p_hp_current: input.hp.current,
    p_hp_max: input.hp.max,
  });
  if (error) throw toAppError(error);
  return data;
}

/** Desfaz a transferência mais recente com a ficha calculada por `revertBody`. */
export async function revertBodyTransfer(
  client: CodexveilClient,
  input: { transferId: string; version: number; sheet: unknown; hp: HpValue },
): Promise<void> {
  const { error } = await client.rpc('revert_body_transfer', {
    p_transfer_id: input.transferId,
    p_expected_version: input.version,
    p_sheet: input.sheet as Json,
    p_hp_current: input.hp.current,
    p_hp_max: input.hp.max,
  });
  if (error) throw toAppError(error);
}

export interface VehicleRecipient {
  id: string;
  name: string;
  isNpc: boolean;
}

/** Para quem esta pessoa pode passar um veículo da ficha (vazio fora de campanha). */
export async function listVehicleRecipients(
  client: CodexveilClient,
  characterId: string,
): Promise<VehicleRecipient[]> {
  const { data, error } = await client.rpc('list_vehicle_recipients', {
    p_character_id: characterId,
  });
  if (error) throw toAppError(error);
  const rows = (data ?? []) as { id: string; name: string; is_npc: boolean }[];
  return rows.map((row) => ({ id: row.id, name: row.name, isNpc: row.is_npc }));
}

/** Passa o veículo para outra ficha, sem mexer em dinheiro. Devolve o id dele na ficha nova. */
export async function transferVehicle(
  client: CodexveilClient,
  fromId: string,
  vehicleId: string,
  toId: string,
): Promise<string> {
  const { data, error } = await client.rpc('transfer_vehicle', {
    p_from: fromId,
    p_vehicle_id: vehicleId,
    p_to: toId,
  });
  if (error) throw toAppError(error);
  return data;
}
