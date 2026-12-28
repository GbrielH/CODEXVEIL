import { useState } from 'react';
import { useUnsavedWork } from '@/lib/campaign-nav';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/primitives';
import { fonts } from '@/lib/theme';
import { Box, Row } from './ui';

/** Veículo que veio da história (igual ao site): pede o modelo uma vez, antes de criar. */
export function VehicleForm({
  busy,
  onCreate,
  onClose,
}: {
  busy: boolean;
  onCreate: (model: string) => void;
  onClose: () => void;
}) {
  const [model, setModel] = useState('');
  useUnsavedWork(model.trim() !== '');
  return (
    <Box>
      <AppText accessibilityRole="header" style={{ fontFamily: fonts.sansSemiBold }}>
        Veículo à mão
      </AppText>
      <AppText variant="small">
        Para um veículo que veio da história. Não desconta dinheiro e já sai com placa.
      </AppText>
      <Field
        label="Modelo do veículo"
        value={model}
        maxLength={160}
        editable={!busy}
        placeholder="Ex.: Quadra Type-66"
        hint="Confira antes de criar: o modelo não muda depois. Um nome seu vai no apelido."
        onChangeText={setModel}
      />
      <Row>
        <Button
          compact
          label="Criar veículo"
          loading={busy}
          disabled={!model.trim()}
          onPress={() => onCreate(model.trim())}
        />
        <Button compact variant="ghost" label="Cancelar" disabled={busy} onPress={onClose} />
      </Row>
    </Box>
  );
}
