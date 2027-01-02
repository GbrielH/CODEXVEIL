'use client';

import {
  CP_CHROME_EFFECTS,
  CP_DECK_ITEM,
  CP_ITEM_TERMS,
  CP_MEDICAL_HELP,
  CP_MEDICAL_SEAL,
  CP_VEHICLE_TERMS,
  bookWeapon,
  buildCpCatalog,
  cpCatalogDescription,
  cpDeckPicker,
  cpExplain,
  weaponPhoto,
  vehicleModelPhoto,
  canBeMedical,
  catalogKindLabel,
  chromeImagePath,
  chromePurchaseCheck,
  catalogGroupHelp,
  detailForHost,
  lineCost,
  purchaseDetail,
  searchCatalog,
  suggestedDetail,
  vehicleShopFacts,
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
import { VehiclePhotoCredit, VehiclePhotoNotice, VehiclePicture } from './vehicle-picture';
import { WeaponPicture } from './weapon-picture';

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
  filter,
  host,
  hideTerms = false,
  hasPhotoNotice = false,
}: {
  /** A tela já mostra o aviso junto das armas do personagem. */
  hasPhotoNotice?: boolean;
  /** Passos guiados da loja (a criação usa `CP_SHOP_SECTIONS`): botões por seção, em ordem. */
  sections?: readonly { title: string; groups: readonly string[] }[];
  book: CpBook;
  /** Só estes itens aparecem (loja de cromo, opções de uma peça…). Use uma função estável. */
  filter?: (item: CpCatalogItem) => boolean;
  /** `id` da peça instalada: a compra entra num espaço dela, no lado dela. */
  host?: string;
  hideTerms?: boolean;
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
    () =>
      buildCpCatalog(book).filter(
        (item) => !skip.includes(item.group) && (!filter || filter(item)),
      ),
    [book, skip, filter],
  );
  const groups = useMemo(
    () => [...new Map(catalog.map((item) => [item.group, item.groupLabel]))],
    [catalog],
  );
  const [chosenGroup, setGroup] = useState(sections?.[0]?.groups[0] ?? 'weapon');
  const group = groups.some(([key]) => key === chosenGroup) ? chosenGroup : (groups[0]?.[0] ?? '');
  const [medical, setMedical] = useState<Record<string, boolean>>({});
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
    : host
      ? catalog
      : catalog.filter((item) => item.group === group);
  const groupHelp = search || host ? '' : catalogGroupHelp(group);
  const onlyVehicles = found.length > 0 && found.every((item) => item.group === 'vehicle');
  return (
    <div className="flex flex-col gap-3">
      <details className="text-xs text-fg-muted" hidden={hideTerms || onlyVehicles}>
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
                      className="min-h-9 max-w-full h-auto! py-2 whitespace-normal! [overflow-wrap:anywhere]"
                      variant={group === value && !search ? 'primary' : 'secondary'}
                      aria-pressed={group === value && !search}
                      onClick={() => pick(value)}
                    >
                      {cpExplain(
                        groups.find(([key]) => key === value)![1].replace(/^Cyberware: /, ''),
                      )}
                    </Button>
                  ))}
              </div>
            </div>
          ))}
        </nav>
      ) : null}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {sections || host ? null : (
          <SelectField
            id={`${id}-group`}
            label="Grupo"
            value={group}
            onChange={(event) => pick(event.target.value)}
          >
            {groups.map(([value, label]) => (
              <option key={value} value={value}>
                {cpExplain(label)}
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
      {groupHelp ? <p className="text-sm text-fg-secondary">{cpExplain(groupHelp)}</p> : null}
      {onlyVehicles && !hideTerms ? (
        <details open className="rounded-md border border-line p-3 text-xs text-fg-secondary">
          <summary className="cursor-pointer text-sm font-medium text-fg">
            Como ler cada veículo
          </summary>
          <ul className="mt-2 flex list-disc flex-col gap-1 pl-4">
            {CP_VEHICLE_TERMS.map((term) => (
              <li key={term}>{term}</li>
            ))}
          </ul>
          <p className="mt-2">
            A imagem é o modelo de fábrica: clique nela para ampliar. Depois de comprar, você troca
            a cor e a marca na ficha, sem mudar os números.
          </p>
        </details>
      ) : null}
      {found.length === 0 ? <p className="text-sm text-fg-muted">Nada encontrado.</p> : null}
      <ul className="flex flex-col divide-y divide-line rounded-md border border-line">
        {found.slice(0, shown).map((item) => {
          const itemId = `${item.kind}:${item.key}`;
          const isDeck = item.key === CP_DECK_ITEM;
          // Na criação o livro só vende o deck básico.
          const all = isDeck && sections ? null : purchaseDetail(book, item);
          // Comprada por um espaço: o lado já é o da peça.
          const fixed = host && sheet ? detailForHost(sheet, book, host, item.key) : undefined;
          const need = fixed ? null : all;
          const detail =
            fixed ?? details[itemId] ?? (need ? suggestedDetail(sheet, book, item) : undefined);
          const deckPicker = isDeck && need ? cpDeckPicker(detail) : null;
          const asMedical = item.kind === 'cp_cyberware' && Boolean(medical[item.key]);
          const extra = {
            ...(host ? { host } : {}),
            ...(asMedical ? { grade: 'medica' as const } : {}),
          };
          const money = limit === undefined ? Infinity : limit + (item.fashion ? fashionLimit : 0);
          const check =
            sheet && item.kind === 'cp_cyberware'
              ? chromePurchaseCheck(
                  sheet,
                  book,
                  { key: item.key, ...(detail ? { detail } : {}), ...extra },
                  { gm },
                )
              : null;
          const total =
            item.group === 'vehicle' || isDeck
              ? lineCost(book, {
                  kind: item.kind,
                  key: item.key,
                  quantity: 1,
                  ...(detail ? { detail } : {}),
                })
              : item.cost * (item.kind === 'cp_cyberware' && detail === 'par' ? 2 : 1);
          const tooExpensive = !asMedical && total > money;
          const costsMind =
            item.kind === 'cp_cyberware' &&
            book.cyberware.some(
              (entry) =>
                entry.key === item.key && (entry.data.costsHumanity || entry.data.humanity > 0),
            );
          const isVehicle = item.group === 'vehicle';
          const vehicle = isVehicle && book.gear.find((entry) => entry.key === item.key);
          const facts = [
            item.facts,
            item.skill && `usa ${item.skill}`,
            ...(vehicle ? vehicleShopFacts(vehicle.data) : []),
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <li key={itemId} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3">
              {isVehicle ? (
                <div className="aspect-video w-28 shrink-0 overflow-hidden rounded-md border border-line sm:w-44">
                  <VehiclePicture vehicle={{ key: item.key, name: item.name }} />
                </div>
              ) : item.group === 'weapon' ? (
                <div className="w-full min-w-0 sm:w-44">
                  <WeaponPicture weapon={bookWeapon(book, item)} />
                </div>
              ) : item.kind === 'cp_cyberware' ||
                chromeImagePath(item.key.replace(/^gear-/, '')) ? (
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
              <div className={`min-w-0 flex-1 ${isVehicle ? 'basis-32' : 'basis-56'}`}>
                <p className="text-sm font-medium text-fg">
                  {cpExplain(item.name)}{' '}
                  <span className="tabular font-normal text-fg-accent">
                    {asMedical
                      ? 'incluída no tratamento'
                      : `${(isVehicle || isDeck ? total : item.cost).toLocaleString('pt-BR')}eb`}
                  </span>
                </p>
                <div className="mt-0.5 flex flex-wrap gap-1">
                  <Badge tone={item.kind === 'cp_cyberware' ? 'info' : 'neutral'}>
                    {isVehicle ? 'Veículo' : catalogKindLabel(item)}
                  </Badge>
                  {item.kind === 'cp_cyberware' ? (
                    <Badge tone={asMedical ? 'success' : costsMind ? 'danger' : 'neutral'}>
                      {asMedical
                        ? CP_MEDICAL_SEAL
                        : costsMind
                          ? showHumanity && item.humanity
                            ? item.humanity
                            : 'Custa Humanidade'
                          : 'Sem custo de Humanidade'}
                    </Badge>
                  ) : null}
                  {check?.installed ? (
                    <Badge tone="success">
                      Já instalado{check.installed > 1 ? ` (${check.installed})` : ''}
                    </Badge>
                  ) : null}
                </div>
                {facts && !asMedical ? (
                  <p className="text-xs text-fg-muted">{cpExplain(facts)}</p>
                ) : null}
                {isVehicle ? <VehiclePhotoCredit vehicle={{ key: item.key }} /> : null}
                {item.kind === 'cp_cyberware' && CP_CHROME_EFFECTS[item.key] && !asMedical ? (
                  <p className="text-xs text-fg-secondary">
                    {cpExplain(CP_CHROME_EFFECTS[item.key]!.text)}
                  </p>
                ) : null}
                {asMedical ? <p className="text-xs text-fg-secondary">{CP_MEDICAL_HELP}</p> : null}
                {check?.blocked ? (
                  <p className="text-xs text-fg-brand">
                    {cpExplain(check.blocked)}{' '}
                    {check.needs ? (
                      <button
                        type="button"
                        className="underline"
                        onClick={() => {
                          setQuery(check.needs!.name);
                          setShown(PAGE);
                        }}
                      >
                        Ver {cpExplain(check.needs.name)}
                      </button>
                    ) : null}
                  </p>
                ) : null}
                {!check?.blocked && check?.duplicate ? (
                  <p className="text-xs text-fg-accent">
                    {cpExplain(check.duplicate)} A compra pede confirmação.
                  </p>
                ) : null}
                {tooExpensive ? (
                  <p className="text-xs text-fg-brand">Acima do dinheiro que sobra.</p>
                ) : null}
                {!asMedical &&
                !(
                  item.kind === 'cp_cyberware' &&
                  CP_CHROME_EFFECTS[item.key] &&
                  cpCatalogDescription(item) === cpExplain(CP_CHROME_EFFECTS[item.key]!.text)
                ) ? (
                  <p className="mt-1 whitespace-pre-wrap text-xs text-fg-secondary">
                    {cpCatalogDescription(item) ||
                      cpExplain(catalogGroupHelp(item.group)) ||
                      'Sem outros efeitos ou restrições informados.'}
                  </p>
                ) : null}
              </div>
              {item.kind === 'cp_cyberware' && canBeMedical(item.key) && !host ? (
                <SelectField
                  id={`${id}-grade-${item.key}`}
                  label="Classe"
                  value={asMedical ? 'medica' : 'comum'}
                  onChange={(event) =>
                    setMedical({ ...medical, [item.key]: event.target.value === 'medica' })
                  }
                  fieldClassName="w-52"
                >
                  <option value="comum">Comum (custa Humanidade)</option>
                  <option value="medica">Médica (prótese, sem opções)</option>
                </SelectField>
              ) : null}
              {need ? (
                <SelectField
                  id={`${id}-${item.kind}-${item.key}`}
                  label={need.label}
                  value={detail ?? ''}
                  hint={deckPicker?.hint}
                  onChange={(event) => setDetails({ ...details, [itemId]: event.target.value })}
                  fieldClassName={deckPicker ? 'w-full min-w-0 sm:w-52' : 'w-52'}
                >
                  {(deckPicker?.options ?? need.options).map((option) => (
                    <option key={option.value} value={option.value}>
                      {deckPicker ? option.label : cpExplain(option.label)}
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
                    {
                      kind: item.kind,
                      key: item.key,
                      quantity: 1,
                      ...(detail ? { detail } : {}),
                      ...extra,
                    },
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
      {!hasPhotoNotice &&
      found
        .slice(0, shown)
        .some(
          (item) =>
            (item.group === 'weapon' && weaponPhoto(item.key)) ||
            (item.group === 'vehicle' && vehicleModelPhoto({ key: item.key })),
        ) ? (
        <VehiclePhotoNotice />
      ) : null}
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
