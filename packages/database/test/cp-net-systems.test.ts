import { parseNetSystem } from '@codexveil/rpg-systems/cyberpunk-red';
import { describe, expect, it } from 'vitest';
import type { CodexveilClient } from '../src/client';
import { changeCpNetSystem, type CpNetSystem } from '../src/queries/cp-net-systems';

/** Uma linha só, com a mesma condição de versão que o banco usa ao gravar. */
function fakeClient(row: Record<string, unknown>) {
  const query = (patch?: Record<string, unknown>) => {
    const where: Record<string, unknown> = {};
    const hit = () => Object.entries(where).every(([key, value]) => row[key] === value);
    const builder = {
      eq: (key: string, value: unknown) => ((where[key] = value), builder),
      maybeSingle: () => Promise.resolve({ data: hit() ? { ...row } : null, error: null }),
      select: () => {
        if (!patch) return builder;
        const saved = hit();
        if (saved) Object.assign(row, patch, { version: Number(row.version) + 1 });
        return Promise.resolve({ data: saved ? [{ ...row }] : [], error: null });
      },
    };
    return builder;
  };
  return {
    from: () => ({
      select: () => query(),
      update: (patch: Record<string, unknown>) => query(patch),
    }),
  } as unknown as CodexveilClient;
}

describe('sistemas NET: duas telas ao mesmo tempo', () => {
  it('refaz a mudança sobre o que a outra pessoa gravou, sem perder nada', async () => {
    const row = {
      id: 's',
      campaign_id: 'c',
      name: 'Porto',
      data: { ...parseNetSystem({}), notes: 'Escrito em outra tela' },
      version: 2,
      updated_at: '',
    };
    const old: CpNetSystem = {
      id: 's',
      campaignId: 'c',
      name: 'Porto',
      data: parseNetSystem({}),
      version: 1,
      updatedAt: '',
    };
    const saved = await changeCpNetSystem(fakeClient(row), old, {
      data: (data) => ({ ...data, description: 'Servidor' }),
    });
    expect(saved).toMatchObject({
      version: 3,
      data: { notes: 'Escrito em outra tela', description: 'Servidor' },
    });
  });
});
