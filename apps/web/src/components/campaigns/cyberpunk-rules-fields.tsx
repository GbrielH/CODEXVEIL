'use client';

import {
  CP_METHODS,
  CP_STAT_POINT_OPTIONS,
  cpMethodLabels,
  parseCyberpunkCampaignRules,
} from '@codexveil/rpg-systems/cyberpunk-red';
import type { FieldErrors } from '@codexveil/validation';
import { useId, useState } from 'react';
import { CheckboxField, SelectField } from '@/components/ui/field';
import { ReleasedBooks } from './released-books';
import type { CampaignBookOption } from './sourcebook-picker';

/** Cyberpunk RED: métodos de criação, pontos de STAT do Pacote Completo e o livro liberado. */
export function CyberpunkRulesFields({
  initial,
  errors,
  books,
}: {
  initial: unknown;
  errors?: FieldErrors | undefined;
  books: CampaignBookOption[];
}) {
  const id = useId();
  const [rules, setRules] = useState(() => parseCyberpunkCampaignRules(initial));
  const toggle = <T,>(list: readonly T[], value: T, on: boolean) =>
    on ? [...new Set([...list, value])] : list.filter((item) => item !== value);
  return (
    <fieldset className="cp-theme flex flex-col gap-5 rounded-md border border-line p-4 sm:p-5">
      <legend className="eyebrow px-1">Regras da mesa · Cyberpunk RED</legend>
      <div className="flex flex-col gap-3">
        <p className="text-sm font-medium">Métodos de criação</p>
        <p className="-mt-2 text-xs text-fg-muted">
          Como os jogadores podem montar o personagem. Marque pelo menos um.
        </p>
        {CP_METHODS.map((method) => (
          <CheckboxField
            key={method}
            id={`${id}-${method}`}
            name="rules.methods"
            value={method}
            label={cpMethodLabels[method].name}
            description={cpMethodLabels[method].summary}
            checked={rules.methods.includes(method)}
            onChange={(event) =>
              setRules({ ...rules, methods: toggle(rules.methods, method, event.target.checked) })
            }
          />
        ))}
        {errors?.['rules.methods'] ? (
          <p className="text-xs font-medium text-danger" role="alert">
            Escolha pelo menos um método.
          </p>
        ) : null}
      </div>
      <SelectField
        id={`${id}-points`}
        name="rules.statPoints"
        label="Pontos de atributo no método Pacote Completo"
        hint="Atributos (STAT) são as capacidades básicas, como Reflexos e Inteligência. Mais pontos, personagem mais forte."
        value={String(rules.statPoints)}
        onChange={(event) => setRules({ ...rules, statPoints: Number(event.target.value) })}
        error={errors?.['rules.statPoints']}
      >
        {CP_STAT_POINT_OPTIONS.map((item) => (
          <option key={item.points} value={item.points}>
            {item.points} · {item.label}
          </option>
        ))}
      </SelectField>
      <ReleasedBooks
        books={books}
        selected={rules.sourcebooks}
        onChange={(sourcebooks) => setRules({ ...rules, sourcebooks })}
        empty="Sem ele, os jogadores não conseguem criar personagens: modelos, itens e preços vêm do livro."
        unreleased="Sem o livro liberado, os jogadores não conseguem criar personagens nesta campanha."
      />
    </fieldset>
  );
}
