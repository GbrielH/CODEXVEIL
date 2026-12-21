'use client';

import {
  CP_ITEM_TERMS,
  buildCpCatalog,
  catalogKindLabel,
  chromeImagePath,
  chromePurchaseCheck,
  catalogGroupHelp,
  purchaseDetail,
  searchCatalog,
  suggestedDetail,
  type CpBook,
  type CpCartLine,
  type CpCatalogItem,
  type CpChromeCheck,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Plus } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { SelectField, TextField } from '@/components/ui/field';
import { Badge } from '@/components/ui/badge';
import { chromeItemSrc } from '@/components/sheets/cyberpunk-red/body-map';

const PAGE = 24;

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
  sheet,
  gm = false,
  sections,
}: {
  /** Passos guiados da loja (a criação usa `CP_SHOP_SECTIONS`): botões por seção, em ordem. */
  sections?: readonly { title: string; groups: readonly string[] }[];
  book: CpBook;
  /** Ficha (ou prévia da criação): barra cromo duplicado, sem base ou sem espaço antes de gastar. */
  sheet?: CyberpunkSheet | null;
  /** Mestre: pode instalar mesmo com o personagem em cyberpsicose (com aviso). */
  gm?: boolean;
  /** Grupos que não aparecem (na criação: serviços, moradia e estilo de vida). */
  skip?: readonly string[];
  onAdd: (line: CpCartLine, item: CpCatalogItem, check: CpChromeCheck | null) => void;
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
  const [group, setGroup] = useState(sections?.[0]?.groups[0] ?? 'weapon');
  const pick = (value: string) => {
    setGroup(value);
    setQuery('');
    setShown(PAGE);
  };
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [details, setDetails] = useState<Record<string, string>>({});
  const search = query.trim();
  const found = search
    ? searchCatalog(catalog, search)
    : catalog.filter((item) => item.group === group);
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
      {sections ? (
        <nav aria-label="Passos da loja" className="flex flex-col gap-2">
          {sections.map((section) => (
            <div key={section.title} className="flex flex-col gap-1">
              <p className="text-xs font-medium text-fg-secondary">{section.title}</p>
              <div className="flex flex-wrap gap-1.5">
                {section.groups
                  .filter((value) => groups.some(([key]) => key === value))
                  .map((value) => (
                    <Button
                      key={value}
                      size="sm"
                      variant={group === value && !search ? 'primary' : 'secondary'}
                      aria-pressed={group === value && !search}
                      onClick={() => pick(value)}
                    >
                      {groups.find(([key]) => key === value)![1].replace(/^Cyberware: /, '')}
                    </Button>
                  ))}
              </div>
            </div>
          ))}
        </nav>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {sections ? null : (
          <SelectField
            id={`${id}-group`}
            label="Grupo"
            value={group}
            onChange={(event) => pick(event.target.value)}
          >
            {groups.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
        )}
        <TextField
          id={`${id}-search`}
          label="Buscar em tudo"
          hint="Vale o nome do livro ou o apelido: acelerador, garras, visão noturna, colete…"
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
          const detail = details[itemId] ?? (need ? suggestedDetail(sheet, book, item) : undefined);
          const money = limit === undefined ? Infinity : limit + (item.fashion ? fashionLimit : 0);
          const check =
            sheet && item.kind === 'cp_cyberware'
              ? chromePurchaseCheck(sheet, book, { key: item.key, detail }, { gm })
              : null;
          const pairCost = item.kind === 'cp_cyberware' && detail === 'par' ? 2 : 1;
          const tooExpensive = item.cost * pairCost > money;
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
                <div className="mt-0.5 flex flex-wrap gap-1">
                  <Badge tone={item.kind === 'cp_cyberware' ? 'info' : 'neutral'}>
                    {catalogKindLabel(item)}
                  </Badge>
                  {check?.installed ? (
                    <Badge tone="success">
                      Já instalado{check.installed > 1 ? ` (${check.installed})` : ''}
                    </Badge>
                  ) : null}
                </div>
                {facts ? <p className="text-xs text-fg-muted">{facts}</p> : null}
                {check?.blocked ? (
                  <p className="text-xs text-fg-brand">
                    {check.blocked}{' '}
                    {check.needs ? (
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          setQuery(check.needs!.name);
                          setShown(PAGE);
                        }}
                      >
                        Ver {check.needs.name}
                      </button>
                    ) : null}
                  </p>
                ) : null}
                {!check?.blocked && check?.duplicate ? (
                  <p className="text-xs text-fg-accent">
                    {check.duplicate} A compra pede confirmação.
                  </p>
                ) : null}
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
                disabled={disabled || tooExpensive || Boolean(check?.blocked)}
                onClick={() =>
                  onAdd(
                    { kind: item.kind, key: item.key, quantity: 1, ...(detail ? { detail } : {}) },
                    item,
                    check,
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
