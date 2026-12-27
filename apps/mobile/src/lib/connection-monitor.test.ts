import { expect, it, vi } from 'vitest';
import { ConnectionMonitor, isNetworkFailure, retryDelay } from './connection-monitor';

it('a espera cresce e para em 30 s', () => {
  expect([0, 1, 2, 3, 4, 50].map(retryDelay)).toEqual([
    3_000, 6_000, 12_000, 24_000, 30_000, 30_000,
  ]);
});

it('pedido cancelado não conta como falta de internet', () => {
  const aborted = new Error('cancelado');
  aborted.name = 'AbortError';
  expect(isNetworkFailure(aborted)).toBe(false);
  expect(isNetworkFailure(new TypeError('Network request failed'))).toBe(true);
});

it('avisa que caiu, tenta sozinho e refaz o que falhou quando volta', async () => {
  vi.useFakeTimers();
  let up = false;
  let probes = 0;
  let returns = 0;
  const seen: boolean[] = [];
  const monitor = new ConnectionMonitor(() => {
    probes++;
    return up ? Promise.resolve() : Promise.reject(new TypeError('Network request failed'));
  });
  monitor.watch(() => seen.push(monitor.isOffline()));
  monitor.onReturn(() => returns++);

  await monitor.check();
  expect(monitor.isOffline()).toBe(true);
  up = true;
  await vi.advanceTimersByTimeAsync(2_999);
  expect(probes).toBe(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(probes).toBe(2);
  expect(seen).toEqual([true, false]);
  expect(returns).toBe(1);
  vi.useRealTimers();
});

it('falha isolada com o servidor de pé não mostra o aviso', async () => {
  let notices = 0;
  const monitor = new ConnectionMonitor(() => Promise.resolve());
  monitor.watch(() => notices++);
  await monitor.check();
  expect(monitor.isOffline()).toBe(false);
  expect(notices).toBe(0);
});
