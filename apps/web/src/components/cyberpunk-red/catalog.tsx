'use client';

import {
  CP_ITEM_TERMS,
  buildCpCatalog,
  chromeImagePath,
  catalogGroupHelp,
  purchaseDetail,
  type CpBook,
  type CpCartLine,
  type CpCatalogItem,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Plus } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { chromeItemSrc } from '@/components/sheets/cyberpunk-red/body-map';

const PAGE = 24;
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

/** Loja do livro: busca, grupo e a escolha que a compra exige (local, calibre ou perícia). */
export function CyberpunkCatalog({
  book,
  skip = [],
  onAdd,
  disabled = false,
  addLabel = 'Adicionar',
  limit,
  fashionLimit = 0,
  showHumanity = false,
}: {
  book: CpBook;
  /** Grupos que não aparecem (na criação: serviços, moradia e estilo de vida). */
  skip?: readonly string[];
  onAdd: (line: CpCartLine, item: CpCatalogItem) => void;
  disabled?: boolean;
  addLabel?: string;
  /** Dinheiro disponível: itens mais caros ficam desligados. */
  limit?: number;
  /** Verba de moda ainda livre (roupas e Fashionware podem usar as duas). */
  fashionLimit?: number;
  /** Perda de Humanidade dos implantes: só a vista do mestre mostra. */
  showHumanity?: boolean;
}) {
  const id = useId();
  const catalog = useMemo(
    () => buildCpCatalog(book).filter((item) => !skip.includes(item.group)),
    [book, skip],
  );
  const groups = useMemo(
    () => [...new Map(catalog.map((item) => [item.group, item.groupLabel]))],
    [catalog],
  );
  const [group, setGroup] = useState('weapon');
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [details, setDetails] = useState<Record<string, string>>({});
  const search = plain(query.trim());
  const found = catalog.filter((item) =>
    search ? plain(item.name).includes(search) : item.group === group,
  );
  const groupHelp = search ? '' : catalogGroupHelp(group);
  return (
    <div className="flex flex-col gap-3">
      <details className="text-xs text-fg-muted">
        <summary className="cursor-pointer">Termos dos itens (SMG, CH, slots…)</summary>
        <ul className="mt-1 list-disc pl-4">
          {CP_ITEM_TERMS.map((term) => (
            <li key={term}>{term}</li>
          ))}
        </ul>
      </details>
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField
          id={`${id}-group`}
          label="Grupo"
          value={group}
          onChange={(event) => {
            setGroup(event.target.value);
            setQuery('');
            setShown(PAGE);
          }}
        >
          {groups.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField
          id={`${id}-search`}
          label="Buscar em tudo"
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setShown(PAGE);
          }}
        />
      </div>
      {groupHelp ? <p className="text-sm text-fg-secondary">{groupHelp}</p> : null}
      {found.length === 0 ? <p className="text-sm text-fg-muted">Nada encontrado.</p> : null}
      <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
        {found.slice(0, shown).map((item) => {
          const itemId = `${item.kind}:${item.key}`;
          const need = purchaseDetail(book, item);
          const detail = details[itemId] ?? need?.options[0]?.value;
          const money = limit === undefined ? Infinity : limit + (item.fashion ? fashionLimit : 0);
          const tooExpensive = item.cost > money;
          const facts = [
            item.facts,
            item.skill && `usa ${item.skill}`,
            showHumanity && item.humanity,
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <li key={itemId} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
              {item.kind === 'cp_cyberware' || chromeImagePath(item.key.replace(/^gear-/, '')) ? (
                // eslint-disable-next-line @next/next/no-img-element -- imagem estática
                <img
                  src={
                    item.kind === 'cp_cyberware'
                      ? chromeItemSrc(item.key, item.group.replace(/^cyber-/, ''))
                      : chromeImagePath(item.key.replace(/^gear-/, ''))!
                  }
                  alt=""
                  aria-hidden="true"
                  width={48}
                  height={48}
                  loading="lazy"
                  className="h-12 w-12 shrink-0 rounded-md bg-black object-cover mix-blend-screen"
                />
              ) : null}
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-sm font-medium text-fg">
                  {item.name}{' '}
                  <span className="tabular font-normal text-fg-accent">
                    {item.cost.toLocaleString('pt-BR')}eb
                  </span>
                </p>
                {facts ? <p className="text-xs text-fg-muted">{facts}</p> : null}
                {tooExpensive ? (
                  <p className="text-xs text-fg-brand">Acima do dinheiro que sobra.</p>
                ) : null}
                <details className="mt-1 text-xs text-fg-secondary">
                  <summary className="cursor-pointer text-fg-muted">O que é</summary>
                  <p className="mt-1 whitespace-pre-wrap">
                    {item.text || catalogGroupHelp(item.group) || 'O livro não traz descrição.'}
                  </p>
                </details>
              </div>
              {need ? (
                <SelectField
                  id={`${id}-${item.kind}-${item.key}`}
                  label={need.label}
                  value={detail ?? ''}
                  onChange={(event) => setDetails({ ...details, [itemId]: event.target.value })}
                  fieldClassName="w-52"
                >
                  {need.options.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </SelectField>
              ) : null}
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                aria-label={`${addLabel} ${item.name}`}
                disabled={disabled || tooExpensive}
                onClick={() =>
                  onAdd(
                    { kind: item.kind, key: item.key, quantity: 1, ...(detail ? { detail } : {}) },
                    item,
                  )
                }
              >
                {addLabel}
              </Button>
            </li>
          );
        })}
      </ul>
      {found.length > shown ? (
        <Button
          size="sm"
          variant="ghost"
          className="self-center"
          onClick={() => setShown(shown + PAGE)}
        >
          Mostrar mais ({found.length - shown})
        </Button>
      ) : null}
    </div>
  );
}
