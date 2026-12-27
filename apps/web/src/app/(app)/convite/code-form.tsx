'use client';

import { useActionState, useState } from 'react';
import { TextField } from '@/components/ui/field';
import { SubmitButton } from '@/components/ui/submit-button';
import { idleFormState } from '@/lib/actions';
import { goToInviteAction } from './actions';

export function InviteCodeForm() {
  const [state, action] = useActionState(goToInviteAction, idleFormState);
  const [code, setCode] = useState(state.values?.code ?? '');
  return (
    <form action={action} noValidate className="flex flex-col gap-4">
      <TextField
        id="code"
        name="code"
        label="Código do convite"
        placeholder="ABCD-EFGH-JKLM"
        hint="São 12 letras e números. O mestre copia o código na aba Convites da campanha."
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        required
        className="font-display tracking-[0.18em] uppercase"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        error={state.fieldErrors?.code}
      />
      <SubmitButton pendingLabel="Procurando…" disabled={!code.trim()}>
        Continuar
      </SubmitButton>
    </form>
  );
}
