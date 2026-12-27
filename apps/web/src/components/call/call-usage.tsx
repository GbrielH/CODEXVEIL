'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { cx } from '@/lib/cx';

export interface CallUsageState {
  nearLimit: boolean;
  exhausted: boolean;
  usedMinutes?: number;
  limitMinutes?: number;
  percentage?: number;
}

export function useCallUsage(roomId?: string, enabled = true): CallUsageState | null {
  const [usage, setUsage] = useState<CallUsageState | null>(null);
  const load = useCallback(() => {
    if (!enabled) return;
    const query = roomId ? `?roomId=${encodeURIComponent(roomId)}` : '';
    void fetch(`/api/call/usage${query}`, { cache: 'no-store' })
      .then(async (response) => (response.ok ? ((await response.json()) as CallUsageState) : null))
      .then((next) => {
        if (next) setUsage(next);
      })
      .catch(() => undefined);
  }, [enabled, roomId]);

  useEffect(() => {
    if (!enabled) return;
    load();
    const timer = window.setInterval(load, 60_000);
    return () => window.clearInterval(timer);
  }, [enabled, load]);
  return usage;
}

export function CallUsageMeter({ usage }: { usage: CallUsageState | null }) {
  if (!usage) return null;
  if (usage.percentage === undefined) {
    return usage.nearLimit ? (
      <Alert tone="warning">
        {usage.exhausted
          ? 'O tempo de call deste mês acabou. A call pode cair ou não abrir até o dia 1º.'
          : 'O tempo de call deste mês está quase no fim.'}
      </Alert>
    ) : null;
  }

  const percentage = Math.max(0, usage.percentage);
  const color = percentage >= 95 ? 'bg-danger' : percentage >= 80 ? 'bg-amber-400' : 'bg-success';
  return (
    <div className="rounded-lg border border-line bg-sunken px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium text-fg">Tempo de call usado neste mês: {percentage}%</span>
        <span className="text-xs text-fg-muted">
          {(usage.usedMinutes ?? 0).toLocaleString('pt-BR')} de{' '}
          {(usage.limitMinutes ?? 0).toLocaleString('pt-BR')} minutos por mês
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised">
        <div
          className={cx('h-full rounded-full transition-[width]', color)}
          style={{ width: `${Math.min(100, percentage)}%` }}
        />
      </div>
      <details className="mt-1 text-fg-secondary">
        <summary className="flex min-h-11 cursor-pointer items-center text-xs text-fg-muted hover:text-fg">
          Como esta conta funciona
        </summary>
        <ul className="flex list-disc flex-col gap-1 pb-1 pl-5 text-xs">
          <li>
            Soma o tempo de cada pessoa conectada: 4 pessoas durante 1 hora gastam 240 minutos.
          </li>
          <li>O limite é um só para as calls de todas as mesas do site, não só da sua.</li>
          <li>A contagem volta a zero no dia 1º de cada mês, no horário de Brasília.</li>
          <li>
            O limite vem do plano do LiveKit, o serviço que transmite a voz e o vídeo. O número
            daqui é uma estimativa; se o plano acabar, a call pode cair ou não abrir.
          </li>
        </ul>
      </details>
    </div>
  );
}
