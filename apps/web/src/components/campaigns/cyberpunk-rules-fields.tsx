'use client';

import {
  CP_METHODS,
  CP_STAT_POINT_OPTIONS,
  cpMethodLabels,
  parseCyberpunkCampaignRules,
} from '@codexveil/rpg-systems/cyberpunk-red';
import type { FieldErrors } from '@codexveil/validation';
import Link from 'next/link';
import { useId, useState } from 'react';
import { CheckboxField, SelectField } from '@/components/ui/field';
import { routes } from '@/lib/routes';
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
        label="Pontos de STAT no Pacote Completo"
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
      <div className="flex flex-col gap-3 border-t border-line pt-4">
        <p className="text-sm font-medium">Livro liberado</p>
        {books.length ? (
          books.map((book) => (
            <CheckboxField
              key={book.bookKey}
              id={`${id}-book-${book.bookKey}`}
              name="rules.sourcebooks"
              value={book.bookKey}
              label={book.name}
              description={book.edition}
              checked={rules.sourcebooks.includes(book.bookKey)}
              onChange={(event) =>
                setRules({
                  ...rules,
                  sourcebooks: toggle(rules.sourcebooks, book.bookKey, event.target.checked),
                })
              }
            />
          ))
        ) : (
          <p className="text-sm text-fg-muted">
            Importe o seu exemplar do Cyberpunk RED em{' '}
            <Link href={routes.books} className="text-fg-brand underline-offset-2 hover:underline">
              Meus livros
            </Link>
            . Sem o livro liberado, os jogadores não conseguem criar personagens nesta campanha.
          </p>
        )}
      </div>
    </fieldset>
  );
}
