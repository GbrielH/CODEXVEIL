import {
  CAMP_AREAS,
  initialCamp,
  type CampAction,
  type CampAreas,
  type CampId,
} from '@codexveil/rpg-systems/som-das-seis';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';

export interface CampEvent {
  userId: string;
  name: string;
  at: string;
  area: CampId | null;
  detail: string;
}

export interface CampaignCamp {
  campaignId: string;
  campaignName: string;
  isGm: boolean;
  active: boolean;
  playersEnabled: boolean;
  areas: CampAreas;
  history: CampEvent[];
}

/** A campanha é a raiz da consulta para distinguir acesso negado de árvore inicial. */
export async function getCamp(
  client: CodexveilClient,
  campaignId: string,
  userId: string,
): Promise<CampaignCamp | null> {
  const { data, error } = await client
    .from('campaigns')
    .select(
      'id, name, status, membership:campaign_members!inner(user_id, role), camp:sds_camps(players_enabled, areas, history)',
    )
    .eq('id', campaignId)
    .eq('system_id', 'som-das-seis')
    .eq('membership.user_id', userId)
    .maybeSingle();
  if (error) throw toAppError(error);
  if (!data || !data.membership[0]) return null;

  const row = data.camp;
  return {
    campaignId: data.id,
    campaignName: data.name,
    isGm: data.membership[0].role === 'gm',
    active: data.status === 'active',
    playersEnabled: row?.players_enabled ?? true,
    areas: row ? (row.areas as CampAreas) : initialCamp(),
    history: row ? (row.history as unknown as CampEvent[]) : [],
  };
}

/** O servidor identifica o autor e aplica cada ajuste ao valor atual. */
export async function changeCamp(
  client: CodexveilClient,
  campaignId: string,
  action: CampAction,
): Promise<void> {
  const { error } = await client.rpc('sds_change_camp', {
    p_campaign_id: campaignId,
    p_action: action,
  });
  if (!error) return;
  if (error.code === '40001') {
    throw new Error('A área mudou em outra tela. Confira os materiais antes de tentar de novo.');
  }
  if (error.code === '42501') {
    throw new Error('Você não tem permissão para alterar o acampamento.');
  }
  if (error.code === '22023') {
    throw new Error('Confira os materiais e as quantidades da reforma.');
  }
  throw toAppError(error);
}

export function campEventLabel(event: CampEvent): string {
  const area = CAMP_AREAS.find((node) => node.id === event.area);
  return `${event.name} · ${area ? `${area.name} · ` : ''}${event.detail}`;
}
