import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CodexveilClient } from './client';
import { watchHiddenRows } from './hidden-rows';

type Reply = { data: { id: string }[] | null; error: unknown };

function clientWith(replies: Reply[]) {
  const eq = vi.fn(() => Promise.resolve(replies.shift() ?? { data: [], error: null }));
  const client = { from: () => ({ select: () => ({ eq }) }) } as unknown as CodexveilClient;
  return { client, eq };
}
const rows = (...ids: string[]): Reply => ({ data: ids.map((id) => ({ id })), error: null });
const target = { table: 'campaign_handouts', column: 'campaign_id', value: 'c1' } as const;

describe('watchHiddenRows', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('acompanha a entrada e a saída de cartões da Biblioteca', async () => {
    const onHidden = vi.fn();
    const { client } = clientWith([rows(), rows('npc'), rows('npc'), rows()]);
    const stop = watchHiddenRows(
      client,
      { table: 'creatures', column: 'campaign_id', value: 'c1' },
      { onHidden, intervalMs: 1000 },
    );
    await vi.advanceTimersByTimeAsync(1000);
    expect(onHidden).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(onHidden).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(onHidden).toHaveBeenCalledTimes(2);
    stop();
  });

  it('avisa só quando uma linha que estava à vista some', async () => {
    const onHidden = vi.fn();
    const { client } = clientWith([rows('a'), rows('a', 'b'), rows('b'), rows('b')]);
    const stop = watchHiddenRows(client, target, { onHidden, intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(1000);
    expect(onHidden).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(onHidden).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(onHidden).toHaveBeenCalledTimes(1);
    stop();
  });

  it('erro de leitura não conta como linha escondida', async () => {
    const onHidden = vi.fn();
    const { client } = clientWith([rows('a'), { data: null, error: new Error('rede') }, rows('a')]);
    const stop = watchHiddenRows(client, target, { onHidden, intervalMs: 1000 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(onHidden).not.toHaveBeenCalled();
    stop();
  });

  it('não lê com a tela em segundo plano nem depois de encerrado', async () => {
    let active = false;
    const { client, eq } = clientWith([]);
    const stop = watchHiddenRows(client, target, {
      onHidden: vi.fn(),
      isActive: () => active,
      intervalMs: 1000,
    });
    await vi.advanceTimersByTimeAsync(1000);
    expect(eq).not.toHaveBeenCalled();
    active = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(eq).toHaveBeenCalledTimes(1);
    stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(eq).toHaveBeenCalledTimes(1);
  });
});
