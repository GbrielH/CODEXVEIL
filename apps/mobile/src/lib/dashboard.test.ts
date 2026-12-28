import type { CampaignSummary, SessionSummary, UpcomingSession } from '@codexveil/database';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/storage', () => ({ default: { getItemSync: () => null, setItem: async () => {} } }));
const { countNewHandouts, pickFocus } = await import('./dashboard');

const campaign = (id: string, updatedAt = '2026-01-01') => ({ id, updatedAt }) as CampaignSummary;
const session = (id: string, status: SessionSummary['status'], updatedAt = '2026-01-01') =>
  ({ id, status, updatedAt }) as SessionSummary;
const upcoming = (id: string, campaignId: string) => ({ id, campaignId }) as UpcomingSession;

describe('pickFocus', () => {
  const both = [campaign('a', '2026-02-01'), campaign('b')];

  it('a sessão acontecendo vence a próxima e a última campanha aberta', () => {
    const focus = pickFocus(
      both,
      { b: [session('x', 'planned'), session('y', 'in_progress')] },
      [upcoming('z', 'a')],
      'a',
    );
    expect([focus?.campaign.id, focus?.session?.id]).toEqual(['b', 'y']);
  });

  it('com duas acontecendo, vale a mesa usada por último', () => {
    const sessions = {
      a: [session('x', 'in_progress', '2026-03-01')],
      b: [session('y', 'in_progress', '2026-01-01')],
    };
    expect(pickFocus(both, sessions, [], 'b')?.session?.id).toBe('y');
    expect(pickFocus(both, sessions, [], null)?.session?.id).toBe('x');
  });

  it('sem nada acontecendo: a próxima com data, a última aberta, a mais recente', () => {
    expect(pickFocus(both, {}, [upcoming('z', 'b')], 'a')?.campaign.id).toBe('b');
    expect(pickFocus(both, {}, [upcoming('z', 'outra')], 'b')?.campaign.id).toBe('b');
    expect(pickFocus(both, {}, [], 'arquivada')?.campaign.id).toBe('a');
    expect(pickFocus([], {}, [], 'a')).toBeNull();
  });
});

describe('countNewHandouts', () => {
  const now = Date.parse('2026-05-10T00:00:00Z');
  const given = (revealedAt: string | null, isRevealed = true) => ({ revealedAt, isRevealed });

  it('conta o que chegou depois da última visita', () => {
    const list = [given('2026-05-09T00:00:00Z'), given('2026-05-07T00:00:00Z')];
    expect(countNewHandouts(list, '2026-05-08T00:00:00Z', now)).toBe(1);
  });

  it('sem visita registrada, só a última semana; o oculto nunca conta', () => {
    const list = [
      given('2026-05-09T00:00:00Z'),
      given('2026-04-01T00:00:00Z'),
      given('2026-05-09T00:00:00Z', false),
      given(null),
    ];
    expect(countNewHandouts(list, null, now)).toBe(1);
  });
});
