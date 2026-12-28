import type { CampaignSummary, SessionSummary, UpcomingSession } from '@codexveil/database';
import Storage from '@/lib/storage';

/** O que o Painel põe em destaque: uma campanha e, se houver, a sessão dela que pede atenção. */
export interface DashboardFocus {
  campaign: CampaignSummary;
  session: Pick<SessionSummary, 'id' | 'number' | 'title' | 'status' | 'scheduledAt'> | null;
}

/**
 * "O que eu faço agora?": a sessão acontecendo; sem nenhuma, a próxima com data; senão, a última
 * campanha aberta neste aparelho; por fim, a que mudou por último. `campaigns` são só as ativas.
 */
export function pickFocus(
  campaigns: readonly CampaignSummary[],
  sessions: Readonly<Record<string, readonly SessionSummary[]>>,
  upcoming: readonly UpcomingSession[],
  lastCampaignId: string | null,
): DashboardFocus | null {
  const live = campaigns
    .flatMap((campaign) =>
      (sessions[campaign.id] ?? [])
        .filter((session) => session.status === 'in_progress')
        .map((session) => ({ campaign, session })),
    )
    // Duas mesas abertas ao mesmo tempo: vale a que a pessoa usou por último, depois a mais nova.
    .sort(
      (a, b) =>
        Number(b.campaign.id === lastCampaignId) - Number(a.campaign.id === lastCampaignId) ||
        b.session.updatedAt.localeCompare(a.session.updatedAt),
    )[0];
  if (live) return live;
  for (const session of upcoming) {
    const campaign = campaigns.find((entry) => entry.id === session.campaignId);
    if (campaign) return { campaign, session };
  }
  const campaign =
    campaigns.find((entry) => entry.id === lastCampaignId) ??
    [...campaigns].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  return campaign ? { campaign, session: null } : null;
}

const lastKey = (userId: string) => `codexveil:ultima-campanha:${userId}`;
const seenKey = (userId: string, campaignId: string) =>
  `codexveil:revelacoes-vistas:${userId}:${campaignId}`;

function read(key: string): string | null {
  try {
    return Storage.getItemSync(key);
  } catch {
    // Sem o armazenamento do aparelho, o Painel segue pela campanha mais recente.
    return null;
  }
}
const write = (key: string, value: string) =>
  void Storage.setItem(key, value).catch(() => undefined);

export const lastCampaign = (userId: string) => read(lastKey(userId));
export const rememberLastCampaign = (userId: string, campaignId: string) =>
  write(lastKey(userId), campaignId);

/** A pessoa abriu as Revelações da campanha: o que veio até aqui deixa de ser novidade. */
export const markHandoutsSeen = (userId: string, campaignId: string) =>
  write(seenKey(userId, campaignId), new Date().toISOString());

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** Revelações ainda não vistas neste aparelho; sem registro, conta só as da última semana. */
export function countNewHandouts(
  handouts: readonly { isRevealed: boolean; revealedAt: string | null }[],
  seenAt: string | null,
  now = Date.now(),
): number {
  const since = seenAt ? Date.parse(seenAt) : now - WEEK;
  return handouts.filter(
    (handout) =>
      handout.isRevealed && handout.revealedAt !== null && Date.parse(handout.revealedAt) > since,
  ).length;
}
export const handoutsSeenAt = (userId: string, campaignId: string) =>
  read(seenKey(userId, campaignId));
