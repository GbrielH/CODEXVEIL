'use client';

import { diceAuraLabels, type DiceAura } from '@codexveil/validation';
import { TextField } from '@/components/ui/field';
import { pluralize } from '@/lib/format';

const plain = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR').trim();

/** Auras cujo nome contém o texto, sem diferenciar acento nem maiúscula. */
export function findAuras(auras: readonly DiceAura[], query: string): DiceAura[] {
  const wanted = plain(query);
  return auras.filter((aura) => plain(diceAuraLabels[aura].name).includes(wanted));
}

export function AuraSearch({
  id,
  value,
  onChange,
  found,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Quantas auras a busca achou. */
  found: number;
}) {
  return (
    <div>
      <TextField
        id={id}
        type="search"
        label="Procurar aura"
        placeholder="Ex.: fogo"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <p role="status" className="mt-1 text-xs text-fg-muted">
        {value.trim() ? (found ? pluralize(found, 'aura encontrada', 'auras encontradas') : 'Nenhuma aura com esse nome.') : ''}
      </p>
    </div>
  );
}
