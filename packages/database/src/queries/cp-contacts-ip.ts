import { AppError } from '@codexveil/domain';
import type { CodexveilClient } from '../client';
import { toAppError } from '../errors';
import { signedMediaUrls } from './storage';

export interface CpPerson {
  id: string;
  name: string;
}

export interface CpContact extends CpPerson {
  photo: string | null;
  line: string;
  sentBy: string | null;
  personal: boolean;
}

export interface CpAgenda {
  contacts: CpContact[];
  people: CpPerson[];
}

export interface CpContactSource {
  id: string;
  full: boolean;
  line: string | null;
  everyone: boolean;
  recipients: string[];
}

export interface CpIpEntry {
  id: string;
  name: string;
  amount: number;
  balance: number;
  reason: string;
  at: string;
}

export interface CpDesk {
  people: (CpPerson & { points: number })[];
  sources: CpContactSource[];
  history: CpIpEntry[];
}

export const CP_CONTACT_TAB = {
  value: 'contatos',
  label: 'Contatos',
  hint: 'Guarde contatos e passe seu número ou o de outra pessoa para alguém da mesa.',
} as const;

export async function getCpDesk(
  client: CodexveilClient,
  campaignId: string,
  library = false,
): Promise<CpDesk | null> {
  const { data, error } = await client.rpc('cp_desk', {
    p_campaign_id: campaignId,
    p_library: library,
  });
  if (error) throw toAppError(error);
  if (!data) return null;
  return data as unknown as CpDesk;
}

export async function getCpContacts(
  client: CodexveilClient,
  characterId: string,
): Promise<CpAgenda> {
  const { data, error } = await client.rpc('cp_contacts', { p_character_id: characterId });
  if (error) throw toAppError(error);
  if (!data) throw new AppError('forbidden');
  const agenda = data as unknown as CpAgenda;
  const photos = await signedMediaUrls(
    client,
    agenda.contacts.map((contact) => contact.photo),
    60,
  );
  return {
    people: agenda.people.map(({ id, name }) => ({ id, name })),
    contacts: agenda.contacts.map(({ id, name, photo, line, sentBy, personal }) => ({
      id,
      name,
      photo: photo ? (photos[photo] ?? null) : null,
      line,
      sentBy,
      personal,
    })),
  };
}

export async function setCpContact(
  client: CodexveilClient,
  campaignId: string,
  source: CpContactSource,
  remove = false,
): Promise<void> {
  const { error } = await client.rpc('cp_release_contact', {
    p_campaign_id: campaignId,
    p_source_id: source.id,
    p_full: source.full,
    p_line: source.line?.trim() ?? '',
    p_everyone: source.everyone,
    p_recipients: source.everyone ? [] : source.recipients,
    p_remove: remove,
  });
  if (error) throw toAppError(error);
}

export async function sendCpContact(
  client: CodexveilClient,
  from: string,
  to: string,
  contact: string,
): Promise<void> {
  const { error } = await client.rpc('cp_send_contact', {
    p_from: from,
    p_to: to,
    p_contact: contact,
  });
  if (error) throw toAppError(error);
}

export function cpAwardValues(
  people: readonly CpPerson[],
  values: Readonly<Record<string, string>>,
): Record<string, number> | null {
  const result: Record<string, number> = {};
  for (const person of people) {
    const value = values[person.id]?.trim();
    if (!value) continue;
    if (!/^\d+$/.test(value)) return null;
    const amount = Number(value);
    if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000) return null;
    result[person.id] = amount;
  }
  return Object.keys(result).length ? result : null;
}

export async function awardCpIp(
  client: CodexveilClient,
  campaignId: string,
  awards: Record<string, number>,
  reason: string,
): Promise<void> {
  if (
    !reason.trim() ||
    reason.trim().length > 200 ||
    !Object.keys(awards).length ||
    Object.values(awards).some(
      (amount) => !Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000,
    )
  )
    throw new AppError('validation', 'Informe os PM e o motivo.');
  const { error } = await client.rpc('cp_award_ip', {
    p_campaign_id: campaignId,
    p_awards: awards,
    p_reason: reason.trim(),
  });
  if (error) throw toAppError(error);
}
