import { VEHICLE_IMAGE_PREFIX } from '@codexveil/database';
import {
  CP_VEHICLE_EMBLEMS,
  cpVehicleEmblemLabels,
  type CpVehicle,
  type CpVehicleLook,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Check, RotateCcw, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable } from 'react-native';
import { Button } from '@/components/ui/button';
import { CheckRow, Chip } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { ImageUploadButtons } from '@/components/ui/image-upload';
import { PickerField } from '@/components/ui/picker';
import { AppText } from '@/components/ui/primitives';
import { colors as theme, fonts, minTouchTarget } from '@/lib/theme';
import { Box, Row } from './ui';
import { VehiclePicture } from './vehicle-picture';

/** Cores prontas da lataria (as mesmas do site). `dark` pede a marca de escolhida em branco. */
const colors = [
  { name: 'Preto', value: '#16181d', dark: true },
  { name: 'Branco', value: '#e9eaee', dark: false },
  { name: 'Prata', value: '#9aa3b2', dark: false },
  { name: 'Vermelho', value: '#b3202c', dark: true },
  { name: 'Laranja', value: '#d9661f', dark: false },
  { name: 'Amarelo', value: '#e8c21a', dark: false },
  { name: 'Verde', value: '#2f7a46', dark: true },
  { name: 'Azul', value: '#1f56b0', dark: true },
  { name: 'Roxo', value: '#6a35a8', dark: true },
  { name: 'Rosa', value: '#d94a8c', dark: false },
] as const;

const groupTitle = { fontFamily: fonts.sansMedium, fontSize: 14 } as const;

/** Cor livre pelo código: grava ao sair do campo, se for uma cor válida. */
function FreeColor({
  value,
  disabled,
  onPick,
}: {
  value: string;
  disabled: boolean;
  onPick: (color: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const typed = (draft ?? '').trim().replace(/^#?/, '#');
  const valid = /^#[0-9a-f]{6}$/i.test(typed);
  return (
    <Field
      label="Outra cor (código)"
      value={draft ?? value}
      maxLength={7}
      editable={!disabled}
      autoCapitalize="none"
      autoCorrect={false}
      placeholder="#1f56b0"
      hint="Um # e seis letras ou números, como #1f56b0."
      error={
        draft && typed.length === 7 && !valid
          ? 'Este código não é uma cor. Use só números e letras de A a F.'
          : undefined
      }
      onChangeText={setDraft}
      onBlur={() => {
        if (draft !== null && valid && typed.toLowerCase() !== value) onPick(typed.toLowerCase());
        setDraft(null);
      }}
    />
  );
}

/** Aparência do veículo (igual ao site): cor, emblema, descaracterizado e foto do dono. */
export function VehicleLookPanel({
  vehicle,
  characterId,
  disabled,
  onLook,
  onPhoto,
  onPhotoDone,
  onRemovePhoto,
  onReset,
}: {
  vehicle: CpVehicle;
  characterId: string;
  disabled: boolean;
  onLook: (values: Partial<CpVehicleLook>) => void;
  /** Grava o caminho da foto enviada; falha se a ficha não foi salva. */
  onPhoto: (image: string) => Promise<void>;
  onPhotoDone: () => void;
  onRemovePhoto: () => void;
  onReset: () => void;
}) {
  const { look } = vehicle;
  const color = look.color.toLowerCase();
  const changed = Boolean(vehicle.image || look.color || look.emblem || look.plain);
  return (
    <Box>
      <AppText variant="small">
        É só aparência: o que o veículo faz no jogo continua igual ao do modelo. Cada escolha já
        fica salva.
      </AppText>
      <VehiclePicture vehicle={vehicle} />
      <AppText variant="small">
        {vehicle.image
          ? 'Desenho do modelo. Na ficha aparece a sua foto; para usar o desenho, tire a foto.'
          : 'É assim que o veículo aparece na ficha.'}
      </AppText>
      <AppText style={groupTitle}>Cor</AppText>
      <Row>
        <Chip
          label="Cor de fábrica"
          selected={!color}
          disabled={disabled}
          onPress={() => onLook({ color: '' })}
        />
        {colors.map((item) => (
          <Pressable
            key={item.value}
            onPress={() => onLook({ color: item.value })}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityLabel={`Cor ${item.name.toLowerCase()}`}
            accessibilityState={{
              selected: color === item.value,
              disabled: disabled,
            }}
            style={{
              width: minTouchTarget,
              height: minTouchTarget,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: minTouchTarget / 2,
              borderWidth: 2,
              borderColor: color === item.value ? theme.fg : theme.lineStrong,
              backgroundColor: item.value,
              opacity: disabled ? 0.5 : 1,
            }}
          >
            {color === item.value ? (
              <Check size={16} color={item.dark ? '#ffffff' : '#000000'} />
            ) : null}
          </Pressable>
        ))}
      </Row>
      <FreeColor value={color} disabled={disabled} onPick={(next) => onLook({ color: next })} />
      {look.plain ? (
        <AppText variant="small">
          O emblema fica guardado, mas não aparece enquanto “Descaracterizado” estiver ligado.
        </AppText>
      ) : (
        <>
          <PickerField
            label="Emblema"
            value={look.emblem}
            options={[
              { value: '', label: 'Sem emblema' },
              ...CP_VEHICLE_EMBLEMS.map((item) => ({
                value: item,
                label: cpVehicleEmblemLabels[item],
              })),
            ]}
            onChange={(value) => {
              if (!disabled)
                onLook({ emblem: CP_VEHICLE_EMBLEMS.find((item) => item === value) ?? '' });
            }}
          />
          <AppText variant="small">
            A marca de quem é o dono: corporação, gangue ou grupo. Com “Cor de fábrica”, a pintura
            segue a marca.
          </AppText>
        </>
      )}
      <CheckRow
        label="Descaracterizado"
        description="Tira a marca de quem é o dono, para vender, leiloar ou não chamar atenção. A cor escolhida continua; sem escolha, fica cinza."
        checked={look.plain}
        disabled={disabled}
        onChange={(plain) => onLook({ plain })}
      />
      <AppText style={groupTitle}>Foto sua</AppText>
      {/* Sem `currentPath`: a foto anterior pode ter vindo de outra ficha, e a limpeza automática cuida dela. */}
      <ImageUploadButtons
        preset="creature"
        label={vehicle.image ? 'Trocar a foto' : 'Enviar uma foto'}
        currentPath={null}
        pathFor={(file) => `characters/${characterId}/${VEHICLE_IMAGE_PREFIX}-${file}`}
        apply={(image) => onPhoto(image ?? '')}
        onDone={onPhotoDone}
      />
      <AppText variant="small">A foto aparece no lugar do desenho do modelo.</AppText>
      {vehicle.image ? (
        <Button
          compact
          variant="ghost"
          label="Tirar a foto"
          disabled={disabled}
          icon={<Trash2 size={14} color={theme.fgSecondary} />}
          onPress={onRemovePhoto}
        />
      ) : null}
      {changed ? (
        <Button
          compact
          variant="secondary"
          label="Voltar à imagem do modelo"
          disabled={disabled}
          icon={<RotateCcw size={14} color={theme.fg} />}
          onPress={onReset}
        />
      ) : null}
    </Box>
  );
}
