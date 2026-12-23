import {
  CP_PLATE_COST,
  changePlate,
  type CpVehicle,
  type PlateChange,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { RefreshCw } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { useConfirm } from '@/components/ui/dialog';
import { AppText } from '@/components/ui/primitives';
import { isoToBrasilia } from '@/lib/dates';
import { colors, fonts, spacing } from '@/lib/theme';
import { Row, eb, neon, type CpMobileApi } from './ui';

/** A placa do veículo, o serviço que a troca e as placas que ele já teve (igual ao site). */
export function VehiclePlate({ vehicle, api }: { vehicle: CpVehicle; api: CpMobileApi }) {
  const confirm = useConfirm();
  const [historyOpen, setHistoryOpen] = useState(false);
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
        message: [
          `Um despachante registra ${vehicle.name} com uma placa nova, sorteada. A atual, ${vehicle.plate}, vai para o histórico e não volta.`,
          '',
          `Dinheiro na ficha: ${eb(money)}`,
          `Custo da placa nova: −${eb(CP_PLATE_COST)}`,
          `Sobra: ${eb(money - CP_PLATE_COST)}`,
          '',
          'eb é a sigla do eurodólar, o dinheiro do jogo.',
        ].join('\n'),
        confirmLabel: 'Pagar e trocar',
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
    <View style={{ gap: spacing[2] }}>
      <Row>
        <View
          accessible
          accessibilityLabel={`Placa ${vehicle.plate}`}
          accessibilityLiveRegion="polite"
          style={{
            alignItems: 'center',
            paddingHorizontal: spacing[3],
            paddingVertical: 3,
            borderWidth: 2,
            borderColor: '#3a3510',
            borderRadius: 6,
            backgroundColor: '#f4e04d',
          }}
        >
          <AppText
            style={{
              color: '#000',
              fontFamily: fonts.sansSemiBold,
              fontSize: 9,
              lineHeight: 11,
              letterSpacing: 2,
            }}
          >
            NIGHT CITY
          </AppText>
          <AppText
            style={{
              color: '#000',
              fontFamily: fonts.sansSemiBold,
              fontSize: 19,
              lineHeight: 23,
              letterSpacing: 2,
            }}
          >
            {vehicle.plate}
          </AppText>
        </View>
        {api.canPlay ? (
          <Button
            compact
            variant="ghost"
            label={`Trocar a placa (${eb(CP_PLATE_COST)})`}
            accessibilityLabel={`Trocar a placa (${eb(CP_PLATE_COST)}) de ${vehicle.name}`}
            disabled={api.busy}
            icon={<RefreshCw size={14} color={colors.fgSecondary} />}
            onPress={() => void change()}
          />
        ) : null}
      </Row>
      {vehicle.plates.length ? (
        <>
          <Button
            compact
            variant="ghost"
            label={`${historyOpen ? 'Fechar as placas anteriores' : 'Placas anteriores'} (${vehicle.plates.length})`}
            onPress={() => setHistoryOpen((open) => !open)}
            style={{ alignSelf: 'flex-start' }}
          />
          {historyOpen ? (
            <View
              style={{
                gap: 4,
                paddingLeft: spacing[3],
                borderLeftWidth: 1,
                borderColor: neon.line,
              }}
            >
              {[...vehicle.plates].reverse().map((old) => {
                const { date } = isoToBrasilia(old.at);
                return (
                  <AppText key={`${old.plate}-${old.at}`} variant="small">
                    {old.plate}
                    {date ? ` até ${date}` : ''}. A troca custou {eb(old.cost)}.
                  </AppText>
                );
              })}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}
