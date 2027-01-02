import { AppError } from '@codexveil/domain';
import {
  CP_ROLES,
  cpRoleLabels,
  findCpSkill,
  improveRole,
  improveSkill,
  roleRank,
  roleUpgradeCost,
  roleUpgradeIssues,
  skillUpgradeCost,
  type CpRole,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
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

export interface CpPendingIp {
  slot: string;
  kind: 'skill' | 'role';
  code: string;
  specialty: string;
  before: number;
  after: number;
  remove: boolean;
}

export interface CpIpState {
  characterId: string;
  version: number;
  balance: number;
  loose: boolean;
  canUndo: boolean;
  awardCampaignId: string | null;
  pending: CpPendingIp[];
  history: CpIpEntry[];
}

export const CP_IP_HELP =
  'PM são Pontos de Melhoria que o mestre concede para subir perícias e papéis.';

export const CP_FREE_IP_HELP =
  'Fora de campanha, se faltarem PM, você pode subir sem gastar. Antes de entrar numa campanha, desfaça esses aumentos.';

function cpIpName(kind: CpPendingIp['kind'], code: string): string {
  if (kind === 'skill') return findCpSkill(code)?.label ?? code;
  const role = CP_ROLES.find((item) => item === code);
  return role ? cpRoleLabels[role].name : code;
}

export function cpPendingIpLabel(item: CpPendingIp): string {
  const name = cpIpName(item.kind, item.code);
  const specialty = item.specialty ? ` (${item.specialty})` : '';
  return `${name}${specialty} · ${item.before} → ${item.after}`;
}

function cpIpHistoryEntry(entry: CpIpEntry): CpIpEntry {
  if (entry.amount >= 0) return entry;
  const reason = entry.reason.replace(
    /^(Papel|Perícia) ([a-z-]+)(?= |$)/,
    (_match: string, kind: string, code: string) =>
      `${kind} ${cpIpName(kind === 'Papel' ? 'role' : 'skill', code)}`,
  );
  return { ...entry, reason };
}

export function cpIpAmount(amount: number): string {
  return `${amount > 0 ? '+' : ''}${amount} PM`;
}

export async function getCpIpState(
  client: CodexveilClient,
  characterId: string,
): Promise<CpIpState | null> {
  const { data, error } = await client.rpc('cp_ip_state', { p_character_id: characterId });
  if (error) throw toAppError(error);
  if (!data) return null;
  const state = data as unknown as CpIpState;
  if (!Number.isInteger(state.balance) || state.balance < 0 || state.balance > 1_000_000) {
    throw new Error('Não foi possível consultar o saldo de PM. Abra a ficha de novo.');
  }
  return { ...state, history: state.history.map(cpIpHistoryEntry) };
}

export async function undoCpIp(
  client: CodexveilClient,
  state: CpIpState,
  slot: string,
): Promise<number> {
  const { data, error } = await client.rpc('cp_undo_ip', {
    p_character_id: state.characterId,
    p_version: state.version,
    p_slot: slot,
  });
  if (error?.code === '40001') {
    throw new AppError('conflict', 'A ficha mudou. Confira os aumentos de novo.', {
      cause: error,
    });
  }
  if (error?.code === '22023') {
    throw new AppError('validation', error.message, { cause: error });
  }
  if (error) throw toAppError(error);
  if (data === null) throw new AppError('conflict');
  return data;
}

type CpIpTarget = { role: CpRole } | { skill: string; specialty: string };

export interface CpIpPlan {
  label: string;
  preview: string;
  warning: string;
  next: CyberpunkSheet | null;
}

export function cpIpPlan(
  sheet: CyberpunkSheet,
  state: CpIpState | null,
  target: CpIpTarget,
): CpIpPlan {
  const blocked = (label: string): CpIpPlan => ({ label, preview: '', warning: '', next: null });
  if (!state) return blocked('Aguardando os dados de PM');
  const points = state.balance;
  if (sheet.improvementPoints !== undefined && sheet.improvementPoints !== points) {
    return blocked('O saldo mudou. Abra a ficha de novo.');
  }
  let name: string;
  let level: number;
  let cost: number;
  let slot: string;
  let advance: (source: CyberpunkSheet) => CyberpunkSheet | null;

  if ('role' in target) {
    const role = target.role;
    name = cpRoleLabels[role].name;
    level = roleRank(sheet, role);
    cost = roleUpgradeCost(level + 1);
    const index = sheet.roles.findIndex((item) => item.role === role);
    slot = `r${index < 0 ? sheet.roles.length + 1 : index + 1}`;
    const issues = roleUpgradeIssues({ ...sheet, improvementPoints: Math.max(points, cost) }, role);
    if (issues.length) return blocked(issues.join(' '));
    if (index < 0 && sheet.roles.length >= 10) return blocked('Limite de papéis atingido');
    if (
      index < 0 &&
      state?.pending.some((item) => item.slot === `r${sheet.roles.length}` && item.before < 4)
    ) {
      return blocked('O último papel precisa chegar ao posto 4 com PM.');
    }
    advance = (source) => improveRole(source, role);
  } else {
    const definition = findCpSkill(target.skill);
    if (!definition) return blocked('Escolha uma perícia');
    const specialty = target.specialty.trim();
    if (definition.specialty && !specialty) return blocked('Informe a especialidade');
    const index = sheet.skills.findIndex(
      (item) => item.skill === target.skill && item.specialty === specialty,
    );
    if (index < 0 && sheet.skills.length >= 120) return blocked('Limite de perícias atingido');
    level = sheet.skills[index]?.level ?? 0;
    if (level >= 10) return blocked('Nível máximo');
    name = `${definition.label}${specialty ? ` (${specialty})` : ''}`;
    cost = skillUpgradeCost(target.skill, level + 1);
    slot = `s${index < 0 ? sheet.skills.length + 1 : index + 1}`;
    advance = (source) => improveSkill(source, target.skill, specialty);
  }

  const free = cost > points && state.loose;
  if (cost > points && !free) return blocked(`Faltam ${cost - points} PM`);
  if (!free && state.pending.some((item) => item.slot === slot)) {
    return blocked('Desfaça o aumento sem PM deste item antes de gastar pontos nele.');
  }

  // A simulação usa as mesmas regras de nível, especialidade e abertura de papel.
  const improved = advance({ ...sheet, improvementPoints: free ? cost : points });
  if (!improved) return blocked('Confira o aumento escolhido');
  const change = `${name} · ${level} → ${level + 1}`;
  return {
    label: free ? `Subir para ${level + 1} sem PM` : `Subir para ${level + 1} por ${cost} PM`,
    preview: free
      ? `${change}. Você tem ${points} PM. O saldo não muda. Desfaça antes de entrar numa campanha.`
      : `${change}. Custa ${cost} PM, você tem ${points} e fica com ${points - cost}.`,
    warning: free ? `${change}. Desfaça antes de entrar numa campanha.` : '',
    next: free ? { ...improved, improvementPoints: points } : improved,
  };
}

interface CpProgressApi {
  characterId: string;
  sheet: CyberpunkSheet;
  notify: (tone: 'success' | 'warning', title: string, description?: string) => void;
  update: (change: (current: CyberpunkSheet) => CyberpunkSheet) => Promise<boolean>;
  run: (action: () => Promise<void>) => Promise<void>;
}

export async function saveCpIpPlan(
  api: CpProgressApi,
  plan: CpIpPlan,
  reload: () => void,
): Promise<void> {
  const next = plan.next;
  if (!next) return;
  await api.run(async () => {
    let applied = false;
    const saved = await api.update((current) => {
      // Um clique antigo nunca compra outro nível nem gasta um saldo diferente.
      applied = current === api.sheet;
      return applied ? next : current;
    });
    reload();
    if (!saved) return;
    if (!applied) {
      api.notify('warning', 'A ficha mudou', 'Confira o custo e tente de novo.');
    } else if (plan.warning) {
      api.notify('warning', 'Aumento sem PM salvo', plan.warning);
    } else {
      api.notify('success', 'Aumento salvo', plan.preview);
    }
  });
}

export async function saveCpOrigin(
  client: CodexveilClient,
  api: CpProgressApi,
  change: (current: CyberpunkSheet) => CyberpunkSheet,
): Promise<void> {
  let before: CyberpunkSheet = api.sheet;
  let after: CyberpunkSheet = api.sheet;
  const saved = await api.update((current) => {
    before = current;
    after = change(current);
    return after;
  });
  if (!saved || before.skills === after.skills) return;
  const language = after.skills.at(-1);
  if (!language || language.skill !== 'language') return;

  try {
    const state = await getCpIpState(client, api.characterId);
    const item = state?.pending.find(
      (entry) =>
        entry.kind === 'skill' &&
        entry.code === 'language' &&
        entry.specialty === language.specialty &&
        entry.after === language.level,
    );
    if (!item) return;
    const previous = before.skills.find(
      (entry) => entry.skill === 'language' && entry.specialty === language.specialty,
    );
    if (previous?.level === language.level) return;
    api.notify(
      'warning',
      'Idioma com aumento sem PM',
      `${cpPendingIpLabel(item)}. Desfaça na aba Evolução antes de entrar numa campanha.`,
    );
  } catch {
    api.notify('warning', 'Origem salva', 'Confira os aumentos sem PM na aba Evolução.');
  }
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
  const desk = data as unknown as CpDesk;
  return { ...desk, history: desk.history.map(cpIpHistoryEntry) };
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
