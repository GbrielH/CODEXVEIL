'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';

/** Veículo que veio da história: pede o modelo uma vez, antes de criar. */
export function VehicleForm({
  busy,
  onCreate,
  onClose,
}: {
  busy: boolean;
  onCreate: (model: string) => void;
  onClose: () => void;
}) {
  const id = useId();
  const [model, setModel] = useState('');
  return (
    <Modal
      open
      onClose={onClose}
      busy={busy}
      title="Veículo à mão"
      description="Para um veículo que veio da história. Não desconta dinheiro e já sai com placa."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (model.trim()) onCreate(model.trim());
        }}
      >
        <TextField
          id={`${id}-modelo`}
          label="Modelo do veículo"
          required
          maxLength={160}
          placeholder="Ex.: Quadra Type-66"
          hint="Confira antes de criar: o modelo não muda depois. Um nome seu vai no apelido."
          value={model}
          onChange={(event) => setModel(event.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={busy} disabled={!model.trim()}>
            Criar veículo
          </Button>
        </div>
      </form>
    </Modal>
  );
}
