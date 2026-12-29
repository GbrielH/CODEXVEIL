/** Sistemas (arquiteturas NET) do Cyberpunk RED na Biblioteca. O RLS só entrega ao mestre. */
import { AppError } from '@codexveil/domain';
import { parseNetSystem, type CpNetSystemData } from '@codexveil/rpg-systems/cyberpunk-red';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import type { Json, Tables } from '../types.gen';

export interface CpNetSystem {
  id: string;
  campaignId: string;
  name: string;
  data: CpNetSystemData;
  version: number;
  updatedAt: string;
}

const COLUMNS = 'id, campaign_id, name, data, version, updated_at' as const;
type Row = Pick<
  Tables<'cp_net_systems'>,
  'id' | 'campaign_id' | 'name' | 'data' | 'version' | 'updated_at'
>;
const toSystem = (row: Row): CpNetSystem => ({
  id: row.id,
  campaignId: row.campaign_id,
  name: row.name,
  data: parseNetSystem(row.data),
  version: row.version,
  updatedAt: row.updated_at,
});

export async function listCpNetSystems(
  client: CodexveilClient,
  campaignId: string,
): Promise<CpNetSystem[]> {
  const { data, error } = await client
    .from('cp_net_systems')
    .select(COLUMNS)
    .eq('campaign_id', campaignId)
    .order('name');
  if (error) throw toAppError(error);
  return data.map(toSystem);
}

export async function getCpNetSystem(
  client: CodexveilClient,
  systemId: string,
): Promise<CpNetSystem | null> {
  const { data, error } = await client
    .from('cp_net_systems')
    .select(COLUMNS)
    .eq('id', systemId)
    .maybeSingle();
  if (error) throw toAppError(error);
  return data && toSystem(data);
}

export async function createCpNetSystem(
  client: CodexveilClient,
  campaignId: string,
  input: { name: string; data?: CpNetSystemData },
): Promise<CpNetSystem> {
  const { data, error } = await client
    .from('cp_net_systems')
    .insert({
      campaign_id: campaignId,
      name: input.name.trim(),
      data: (input.data ?? parseNetSystem({})) as unknown as Json,
    })
    .select(COLUMNS)
    .single();
  if (error) throw toAppError(error);
  return toSystem(data);
}

/** Grava só se ninguém mudou o sistema desde a leitura (`version`); senão lança `conflict`. */
export async function saveCpNetSystem(
  client: CodexveilClient,
  system: Pick<CpNetSystem, 'id' | 'version'>,
  patch: { name?: string; data?: CpNetSystemData },
): Promise<CpNetSystem> {
  const { data, error } = await client
    .from('cp_net_systems')
    .update({
      ...(patch.name === undefined ? {} : { name: patch.name.trim() }),
      ...(patch.data === undefined ? {} : { data: patch.data }),
    })
    .eq('id', system.id)
    .eq('version', system.version)
    .select(COLUMNS);
  if (error) throw toAppError(error);
  const saved = data[0];
  if (saved) return toSystem(saved);
  const current = await getCpNetSystem(client, system.id);
  if (!current) throw new AppError('not_found');
  if (current.version !== system.version)
    throw new AppError(
      'conflict',
      'O sistema mudou em outro lugar. Abra de novo e refaça a mudança.',
      { details: { currentVersion: current.version } },
    );
  throw new AppError('forbidden');
}

/**
 * Aplica uma mudança e grava. Se outra pessoa gravou antes, lê de novo e refaz a mudança por cima:
 * as mudanças acham andar e componente pelo id, então nada do que a outra fez se perde.
 */
export async function changeCpNetSystem(
  client: CodexveilClient,
  system: CpNetSystem,
  patch: { name?: string; data?: (data: CpNetSystemData) => CpNetSystemData },
): Promise<CpNetSystem> {
  const save = (from: CpNetSystem) =>
    saveCpNetSystem(client, from, {
      ...(patch.name === undefined ? {} : { name: patch.name }),
      ...(patch.data === undefined ? {} : { data: patch.data(from.data) }),
    });
  try {
    return await save(system);
  } catch (error) {
    if (!(error instanceof AppError) || error.code !== 'conflict') throw error;
    const fresh = await getCpNetSystem(client, system.id);
    if (!fresh) throw new AppError('not_found');
    return save(fresh);
  }
}

export async function deleteCpNetSystem(client: CodexveilClient, systemId: string): Promise<void> {
  const { data, error } = await client
    .from('cp_net_systems')
    .delete()
    .eq('id', systemId)
    .select('id');
  if (error) throw toAppError(error);
  if (!data.length) throw new AppError('not_found');
}

/**
 * Soma (valor positivo) ou tira edinhos na hora, com descrição, por qualquer ficha que a pessoa
 * joga ou mestra. Vale o saldo do momento: não depende da ficha que está na tela.
 */
export async function moveCpMoney(
  client: CodexveilClient,
  characterId: string,
  amount: number,
  description: string,
  allowDebt = false,
): Promise<{ money: number; version: number }> {
  const { data, error } = await client.rpc('cp_move_money', {
    p_character_id: characterId,
    p_amount: amount,
    p_description: description,
    p_allow_debt: allowDebt,
  });
  if (error) throw toAppError(error);
  return data as unknown as { money: number; version: number };
}
