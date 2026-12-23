'use client';

import {
  CP_PLATE_COST,
  changePlate,
  type CpVehicle,
  type PlateChange,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { useConfirm } from '@/components/ui/use-confirm';
import { formatDate } from '@/lib/format';
import type { CpSheetApi } from './api';

const eb = (value: number) => `${value.toLocaleString('pt-BR')}eb`;

/** A placa do veículo, o serviço que a troca e as placas que ele já teve. */
export function VehiclePlate({
  vehicle,
  api,
  confirm,
}: {
  vehicle: CpVehicle;
  api: CpSheetApi;
  confirm: ReturnType<typeof useConfirm>[0];
}) {
  const refuse = (money: number) =>
    api.notify(
      'warning',
      'Falta dinheiro para a placa nova',
      `Ela custa ${eb(CP_PLATE_COST)} e você tem ${eb(money)}: faltam ${eb(CP_PLATE_COST - money)}. A placa continua a mesma.`,
    );

  const change = () =>
    api.run(async () => {
      const { money } = api.sheet;
      if (money < CP_PLATE_COST) return refuse(money);
      const ok = await confirm({
        title: 'Trocar a placa?',
        description: (
          <div className="flex flex-col gap-3">
            <p>
              Um despachante registra {vehicle.name} com uma placa nova, sorteada. A atual,{' '}
              {vehicle.plate}, vai para o histórico e não volta.
            </p>
            <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 rounded-md border border-line bg-sunken p-3">
              <dt>Dinheiro na ficha</dt>
              <dd className="tabular text-right">{eb(money)}</dd>
              <dt>Custo da placa nova</dt>
              <dd className="tabular text-right">−{eb(CP_PLATE_COST)}</dd>
              <dt className="font-medium text-fg">Sobra</dt>
              <dd className="tabular text-right font-medium text-fg">
                {eb(money - CP_PLATE_COST)}
              </dd>
            </dl>
            <p className="text-xs text-fg-muted">eb é a sigla do eurodólar, o dinheiro do jogo.</p>
          </div>
        ),
        confirmLabel: 'Pagar e trocar',
        tone: 'primary',
      });
      if (!ok) return;
      // A conta é feita sobre a ficha do momento: outro gasto pode ter entrado antes.
      let result = null as PlateChange | null;
      let left = money;
      const saved = await api.update((current) => {
        left = current.money;
        result = changePlate(current, vehicle.id, new Date().toISOString());
        return result.ok ? result.sheet : current;
      });
      if (!saved || !result) return;
      if (result.ok)
        api.notify(
          'success',
          `Placa nova: ${result.plate}`,
          `−${eb(CP_PLATE_COST)}.${vehicle.notes.includes(result.before) ? ' As notas ainda citam a placa antiga.' : ''}`,
        );
      else if (result.reason === 'sem_dinheiro') refuse(left);
      else api.notify('warning', 'O veículo não está mais nesta ficha');
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p
          aria-live="polite"
          className="inline-flex flex-col items-center rounded-md border-2 border-black/70 bg-[#f4e04d] px-3 pt-0.5 pb-1 text-black shadow-card ring-1 ring-[#f4e04d]/60"
        >
          <span
            aria-hidden="true"
            className="text-[0.55rem] leading-tight font-bold tracking-[0.2em]"
          >
            NIGHT CITY
          </span>
          <span className="sr-only">Placa </span>
          <span className="font-mono text-lg leading-none font-bold tracking-widest">
            {vehicle.plate}
          </span>
        </p>
        {api.canPlay ? (
          <Button
            size="sm"
            variant="ghost"
            disabled={api.busy}
            icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
            aria-label={`Trocar a placa (${eb(CP_PLATE_COST)}) de ${vehicle.name}`}
            onClick={() => void change()}
          >
            Trocar a placa ({eb(CP_PLATE_COST)})
          </Button>
        ) : null}
      </div>
      {vehicle.plates.length ? (
        <details className="text-sm text-fg-muted">
          <summary className="w-fit cursor-pointer rounded-sm py-1 hover:text-fg">
            Placas anteriores ({vehicle.plates.length})
          </summary>
          <ul className="mt-1 flex flex-col gap-1 border-l border-line pl-3">
            {vehicle.plates.toReversed().map((old) => (
              <li key={`${old.plate}-${old.at}`}>
                <span className="font-mono text-fg">{old.plate}</span>
                {Number.isNaN(Date.parse(old.at)) ? '' : ` até ${formatDate(old.at)}`}. A troca
                custou {eb(old.cost)}.
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
