'use client';

import {
  CP_VEHICLE_EMBLEMS,
  cpVehicleEmblemLabels,
  vehicleModelPhoto,
  type CpVehicle,
  type CpVehicleLook,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Check, ImagePlus, RotateCcw, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { VehiclePhotoCredit, VehiclePicture } from '@/components/cyberpunk-red/vehicle-picture';
import { Button } from '@/components/ui/button';
import { SelectField } from '@/components/ui/field';

/** Cores prontas da lataria (as mesmas no app). */
const colors = [
  { name: 'Preto', value: '#16181d' },
  { name: 'Branco', value: '#e9eaee' },
  { name: 'Prata', value: '#9aa3b2' },
  { name: 'Vermelho', value: '#b3202c' },
  { name: 'Laranja', value: '#d9661f' },
  { name: 'Amarelo', value: '#e8c21a' },
  { name: 'Verde', value: '#2f7a46' },
  { name: 'Azul', value: '#1f56b0' },
  { name: 'Roxo', value: '#6a35a8' },
  { name: 'Rosa', value: '#d94a8c' },
] as const;

/** Cor livre: acompanha o seletor do navegador e só grava quando ele confirma a cor. */
function FreeColor({
  value,
  disabled,
  onPick,
}: {
  value: string;
  disabled: boolean;
  onPick: (color: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    // O `onChange` do React dispara a cada arrasto; o evento nativo `change`, só no fim.
    const commit = () => {
      onPick(element.value);
      setDraft(null);
    };
    element.addEventListener('change', commit);
    return () => element.removeEventListener('change', commit);
  }, [onPick]);
  return (
    <label className="flex items-center gap-2 text-sm text-fg">
      Outra cor
      <input
        ref={input}
        type="color"
        disabled={disabled}
        value={draft ?? (value || '#8a93a6')}
        onChange={(event) => setDraft(event.target.value)}
        className="h-9 w-12 cursor-pointer rounded border border-line bg-transparent disabled:opacity-50"
      />
    </label>
  );
}

/** Aparência do veículo: cor, emblema, descaracterizado e foto do dono. Nunca muda números. */
export function VehicleLookPanel({
  vehicle,
  disabled,
  onLook,
  onPhoto,
  onRemovePhoto,
  onReset,
}: {
  vehicle: CpVehicle;
  disabled: boolean;
  onLook: (values: Partial<CpVehicleLook>) => void;
  onPhoto: (file: File) => void;
  onRemovePhoto: () => void;
  onReset: () => void;
}) {
  const id = useId();
  const { look } = vehicle;
  const color = look.color.toLowerCase();
  const changed = Boolean(vehicle.image || look.color || look.emblem || look.plain);
  return (
    <section
      aria-label={`Visual de ${vehicle.name}`}
      className="flex flex-col gap-4 rounded-md border border-line bg-sunken p-3"
    >
      <p className="text-sm text-fg-muted">
        É só aparência: o que o veículo faz no jogo continua igual ao do modelo. Cada escolha já
        fica salva.
      </p>
      <figure className="flex flex-col gap-1">
        <div className="aspect-video max-w-64 overflow-hidden rounded-md border border-line">
          <VehiclePicture vehicle={vehicle} />
        </div>
        <figcaption className="text-xs text-fg-muted">
          {vehicle.image
            ? 'Imagem do modelo. Na ficha aparece a sua foto; para usar esta, tire a foto.'
            : 'É assim que o veículo aparece na ficha.'}
          {vehicleModelPhoto(vehicle)
            ? ' Esta captura do jogo tem cor fixa. Ao escolher cor, emblema ou “Descaracterizado”, entra um desenho pintado do seu jeito.'
            : ''}
        </figcaption>
        <VehiclePhotoCredit vehicle={vehicle} />
      </figure>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-fg">Cor</legend>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={disabled}
            aria-pressed={!color}
            onClick={() => onLook({ color: '' })}
            className={`h-9 rounded-md border px-3 text-sm disabled:opacity-50 ${color ? 'border-line text-fg-secondary hover:bg-hover' : 'border-fg-brand bg-hover text-fg'}`}
          >
            Cor de fábrica
          </button>
          {colors.map((item) => (
            <button
              key={item.value}
              type="button"
              disabled={disabled}
              title={item.name}
              aria-label={`Cor ${item.name.toLowerCase()}`}
              aria-pressed={color === item.value}
              onClick={() => onLook({ color: item.value })}
              style={{ backgroundColor: item.value }}
              className={`flex h-9 w-9 items-center justify-center rounded-full border-2 disabled:opacity-50 ${color === item.value ? 'border-fg' : 'border-line-strong hover:border-fg-muted'}`}
            >
              {color === item.value ? (
                <Check className="h-4 w-4 text-white mix-blend-difference" aria-hidden="true" />
              ) : null}
            </button>
          ))}
          <FreeColor
            value={look.color}
            disabled={disabled}
            onPick={(next) => onLook({ color: next })}
          />
        </div>
      </fieldset>
      <SelectField
        id={`${id}-emblema`}
        label="Emblema"
        hint={
          look.plain
            ? 'O emblema fica guardado, mas não aparece enquanto “Descaracterizado” estiver ligado.'
            : 'A marca de quem é o dono: corporação, gangue ou grupo. Com “Cor de fábrica”, a pintura segue a marca.'
        }
        value={look.emblem}
        disabled={disabled || look.plain}
        onChange={(event) =>
          onLook({ emblem: CP_VEHICLE_EMBLEMS.find((item) => item === event.target.value) ?? '' })
        }
      >
        <option value="">Sem emblema</option>
        {CP_VEHICLE_EMBLEMS.map((item) => (
          <option key={item} value={item}>
            {cpVehicleEmblemLabels[item]}
          </option>
        ))}
      </SelectField>
      <label className="flex items-start gap-2 text-sm text-fg">
        <input
          type="checkbox"
          checked={look.plain}
          disabled={disabled}
          onChange={(event) => onLook({ plain: event.target.checked })}
          className="mt-0.5 h-4 w-4"
        />
        <span>
          Descaracterizado
          <span className="block text-xs text-fg-muted">
            Tira a marca de quem é o dono, para vender, leiloar ou não chamar atenção. A cor
            escolhida continua; sem escolha, fica cinza.
          </span>
        </span>
      </label>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-fg">Foto sua</p>
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-line-strong bg-raised px-3 text-sm text-fg focus-within:ring-2 focus-within:ring-fg-brand hover:bg-hover ${disabled ? 'pointer-events-none opacity-50' : ''}`}
          >
            <ImagePlus className="h-4 w-4" aria-hidden="true" />
            {vehicle.image ? 'Trocar a foto' : 'Enviar uma foto'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={disabled}
              className="sr-only"
              aria-label={`Foto de ${vehicle.name}`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) onPhoto(file);
              }}
            />
          </label>
          {vehicle.image ? (
            <Button
              size="sm"
              variant="ghost"
              disabled={disabled}
              icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
              onClick={onRemovePhoto}
            >
              Tirar a foto
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-fg-muted">
          PNG, JPG ou WebP. A foto aparece no lugar da imagem do modelo.
        </p>
      </div>
      {changed ? (
        <Button
          size="sm"
          variant="secondary"
          className="self-start"
          disabled={disabled}
          icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
          onClick={onReset}
        >
          Voltar à imagem do modelo
        </Button>
      ) : null}
    </section>
  );
}
