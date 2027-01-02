'use client';

import {
  CP_DECK_ITEM,
  CP_GEAR_TYPES,
  CP_INVENTORY_LIMIT_HELP,
  CP_QUALITIES,
  addHandItem,
  cpDeckPicker,
  cpGearTypeLabels,
  cpQualityLabels,
  findCpSkill,
  inventorySummary,
  purchaseDetail,
  weaponPhoto,
  type CpCatalogItem,
  type CpGearType,
  type CpHandPlace,
  type CpQuality,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { CyberpunkCatalog } from '@/components/cyberpunk-red/catalog';
import { WeaponPhotoNotice, WeaponPicture } from '@/components/cyberpunk-red/weapon-picture';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField, TextField } from '@/components/ui/field';
import { SavedNumber, SavedText, type CpSheetApi } from './api';
import { CollapsibleGroup, useOpenSections } from './collapsible';
import { MoneyPanel } from './money-panel';
import { usePurchase } from './purchase';

type Weapon = CyberpunkSheet['weapons'][number];
type Item = CyberpunkSheet['inventory'][number];
const notChrome = (item: CpCatalogItem) => item.kind !== 'cp_cyberware';

export function GearTab({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, canPlay, busy } = api;
  const [quality, setQuality] = useState<CpQuality>('padrao');
  const [shopOpen, setShopOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [opened, setOpen] = useOpenSections(api.characterId);
  const locked = !canPlay || busy;
  const purchase = usePurchase(api);
  const setWeapon = (index: number, values: Partial<Weapon>) =>
    void api.update((current) => ({
      ...current,
      weapons: current.weapons.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    }));
  const setItem = (index: number, values: Partial<Item>) =>
    void api.update((current) => ({
      ...current,
      inventory: current.inventory.map((item, position) =>
        position === index ? { ...item, ...values } : item,
      ),
    }));
  const setArmor = (location: 'body' | 'head', value: CyberpunkSheet['armor']['body']) =>
    void api.update((current) => ({
      ...current,
      armor: { ...current.armor, [location]: value },
    }));

  return (
    <div className="flex flex-col gap-6">
      {purchase.extras}
      <MoneyPanel api={api} />

      <Card>
        <CardHeader
          title="Armas"
          description="Excelente soma 1 no ataque; Má qualidade trava na falha crítica."
        />
        {sheet.weapons.length === 0 ? (
          <p className="text-sm text-fg-muted">Nenhuma arma carregada.</p>
        ) : null}
        <ul className="flex flex-col gap-3">
          {sheet.weapons.map((weapon, index) => (
            <li key={index} className="rounded-md border border-line p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm">
                  <span className="font-medium text-fg">{weapon.name}</span>{' '}
                  {weapon.host ? <Badge tone="info">Dentro do cyberbraço</Badge> : null}{' '}
                  <span className="text-fg-muted">
                    {weapon.damage} · {findCpSkill(weapon.skill)?.label} · CDT {weapon.rof} (ataques
                    por Ação)
                    {weapon.ammo ? ` · ${weapon.ammo}` : ''}
                  </span>
                </p>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-9 w-9"
                  aria-label={`Remover ${weapon.name}`}
                  disabled={locked}
                  onClick={() =>
                    void api.update((current) => ({
                      ...current,
                      weapons: current.weapons.filter((_, position) => position !== index),
                    }))
                  }
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <div className="mt-2 empty:hidden">
                <WeaponPicture weapon={weapon} />
              </div>
              <div className="mt-2 grid grid-cols-1 items-end gap-3 sm:grid-cols-4">
                <SelectField
                  id={`${id}-quality-${index}`}
                  label="Qualidade"
                  value={weapon.quality}
                  disabled={locked}
                  onChange={(event) =>
                    setWeapon(index, { quality: event.target.value as CpQuality })
                  }
                >
                  {CP_QUALITIES.map((item) => (
                    <option key={item} value={item}>
                      {cpQualityLabels[item]}
                    </option>
                  ))}
                </SelectField>
                {weapon.magazines.length > 1 ? (
                  <SelectField
                    id={`${id}-magazine-${index}`}
                    label="Carregador"
                    value={String(weapon.magazine)}
                    disabled={locked}
                    onChange={(event) => {
                      const magazine = Number(event.target.value);
                      setWeapon(index, { magazine, loaded: Math.min(weapon.loaded, magazine) });
                    }}
                  >
                    {[...new Set(weapon.magazines)].map((size, position) => (
                      <option key={size} value={size}>
                        {size} ({['padrão', 'estendido', 'tambor'][position] ?? 'outro'})
                      </option>
                    ))}
                  </SelectField>
                ) : null}
                {weapon.magazine ? (
                  <SavedNumber
                    id={`${id}-loaded-${index}`}
                    label="Balas no carregador"
                    value={weapon.loaded}
                    max={weapon.magazine}
                    disabled={locked}
                    onSave={(loaded) => setWeapon(index, { loaded })}
                  />
                ) : null}
                <SavedText
                  id={`${id}-notes-${index}`}
                  label="Acessórios e notas"
                  value={weapon.notes}
                  max={1000}
                  disabled={locked}
                  onSave={(notes) => setWeapon(index, { notes })}
                />
              </div>
            </li>
          ))}
        </ul>
        <WeaponPhotoNotice weapons={sheet.weapons} />
      </Card>

      <Card>
        <CardHeader
          title="Armadura"
          description="SP é a proteção: o dano acima dela passa, e cada acerto que fura a armadura tira 1 ponto da SP (ablação). Corpo e cabeça são peças separadas; vale a maior SP de cada local. Blindagem implantada fica na aba Cromo."
        />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {(['body', 'head'] as const).map((location) => {
            const piece = sheet.armor[location];
            return (
              <div key={location} className="rounded-md border border-line p-3">
                <p className="mb-2 text-sm font-medium text-fg">
                  {location === 'body' ? 'Corpo' : 'Cabeça'}: {piece?.name ?? 'nada'}
                </p>
                {piece ? (
                  <div className="flex flex-wrap items-end gap-3">
                    <SavedNumber
                      id={`${id}-sp-${location}`}
                      label={`SP (máximo ${piece.maxSp})`}
                      value={piece.sp}
                      max={piece.maxSp}
                      disabled={locked}
                      onSave={(sp) => setArmor(location, { ...piece, sp })}
                      className="w-32"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={locked}
                      onClick={() => setArmor(location, null)}
                    >
                      Descartar
                    </Button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {sheet.armor.shield ? (
          <Button
            size="sm"
            variant="ghost"
            className="mt-3"
            disabled={locked}
            onClick={() =>
              void api.update((current) => ({
                ...current,
                armor: { ...current.armor, shield: null },
              }))
            }
          >
            Descartar {sheet.armor.shield.name}
          </Button>
        ) : null}
      </Card>

      <Card>
        <CardHeader
          title="Inventário"
          description={
            <>
              <strong className="text-fg">{inventorySummary(sheet)}</strong>{' '}
              {CP_INVENTORY_LIMIT_HELP}
            </>
          }
          action={
            <Button
              size="sm"
              variant="secondary"
              disabled={locked || adding || sheet.inventory.length >= 200}
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setAdding(true)}
            >
              Item à mão
            </Button>
          }
        />
        {adding ? (
          <HandItemForm
            api={api}
            onDone={(type) => {
              setAdding(false);
              if (type) setOpen(`inv-${type}`, true);
            }}
          />
        ) : null}
        <div className="flex flex-col gap-2">
          {CP_GEAR_TYPES.map((type) => {
            const items = sheet.inventory
              .map((item, index) => ({ item, index }))
              .filter(({ item }) => item.type === type);
            if (!items.length) return null;
            return (
              <CollapsibleGroup
                key={type}
                title={cpGearTypeLabels[type]}
                count={`${items.length} ${items.length === 1 ? 'item' : 'itens'}`}
                open={Boolean(opened[`inv-${type}`])}
                onToggle={(open) => setOpen(`inv-${type}`, open)}
              >
                <ul className="flex flex-col gap-2">
                  {items.map(({ item, index }) => (
                    <li
                      key={index}
                      className="grid grid-cols-1 items-end gap-3 rounded-md border border-line p-3 sm:grid-cols-[1fr_6rem_1fr_auto]"
                    >
                      <p className="min-w-0 self-center font-medium break-words text-fg">
                        {item.name}
                      </p>
                      <SavedNumber
                        id={`${id}-quantity-${index}`}
                        label="Quantidade"
                        value={item.quantity}
                        max={100000}
                        disabled={locked}
                        onSave={(quantity) => setItem(index, { quantity })}
                      />
                      <SavedText
                        id={`${id}-item-notes-${index}`}
                        label="Nota"
                        value={item.notes}
                        max={1000}
                        disabled={locked}
                        onSave={(notes) => setItem(index, { notes })}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Remover ${item.name}`}
                        disabled={locked}
                        onClick={() =>
                          void api.update((current) => ({
                            ...current,
                            inventory: current.inventory.filter(
                              (_, position) => position !== index,
                            ),
                          }))
                        }
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </CollapsibleGroup>
            );
          })}
        </div>
      </Card>

      {api.book.gear.length ? (
        <Card>
          <CardHeader
            title="Mercado noturno"
            description="Armas, armadura, munição, veículos e o resto. Ao confirmar uma compra, o preço sai na hora do seu dinheiro (eb = eurodólares). Implantes são comprados na aba Cromo, no próprio corpo."
            action={
              <span className="flex flex-wrap gap-2">
                <Button size="sm" variant="ghost" onClick={() => api.goTo('cromo')}>
                  Comprar implantes
                </Button>
                <Button
                  size="sm"
                  variant={shopOpen ? 'ghost' : 'secondary'}
                  aria-expanded={shopOpen}
                  onClick={() => setShopOpen((open) => !open)}
                >
                  {shopOpen ? 'Fechar o mercado' : 'Abrir o mercado'}
                </Button>
              </span>
            }
          />
          {shopOpen ? (
            <>
              <SelectField
                id={`${id}-buy-quality`}
                label="Qualidade das armas compradas"
                value={quality}
                onChange={(event) => setQuality(event.target.value as CpQuality)}
                fieldClassName="mb-4 w-60"
              >
                {CP_QUALITIES.map((item) => (
                  <option key={item} value={item}>
                    {cpQualityLabels[item]}
                  </option>
                ))}
              </SelectField>
              <CyberpunkCatalog
                book={api.book}
                addLabel="Comprar"
                disabled={locked}
                limit={sheet.money}
                filter={notChrome}
                hasPhotoNotice={sheet.weapons.some((weapon) => Boolean(weaponPhoto(weapon.key)))}
                onAdd={(line, item) => void purchase.buy(line, item, null, { quality })}
              />
            </>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}

/** Onde achar o item que acabou de entrar. */
const PLACE_TEXT: Record<CpHandPlace, string> = {
  armas: 'Está em Armas, nesta aba.',
  armadura: 'Está vestida, em Armadura, nesta aba.',
  deck: 'Já é o deck em uso, na aba Net.',
  inventario: 'Está no Inventário, nesta aba.',
};

/** Item achado ou ganho: escolhido no catálogo e só entra na ficha ao confirmar. */
function HandItemForm({
  api,
  onDone,
}: {
  api: CpSheetApi;
  /** Grupo do inventário em que o item entrou, para abrir a lista certa. */
  onDone: (type: CpGearType | null) => void;
}) {
  const id = useId();
  const { book } = api;
  const [key, setKey] = useState('');
  const [picked, setPicked] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [notes, setNotes] = useState('');
  const items = book.gear.filter((item) => item.data.type !== 'vehicle');
  const chosen = items.find((item) => item.key === key);
  const choice = chosen ? purchaseDetail(book, { kind: 'cp_gear', key }) : null;
  const detail = choice ? picked || choice.options[0]!.value : '';
  const deckPicker = choice && key === CP_DECK_ITEM ? cpDeckPicker(detail) : null;
  const hasNotes = Boolean(chosen) && chosen!.data.type !== 'armor' && key !== CP_DECK_ITEM;
  const amount = Number(quantity);
  const valid = Number.isInteger(amount) && amount >= 1 && amount <= 100000;
  const save = async () => {
    const item = {
      key,
      quantity: amount,
      notes: hasNotes ? notes : '',
      ...(detail ? { detail } : {}),
    };
    let place: CpHandPlace | null = null;
    const saved = await api.update((current) => {
      const added = addHandItem(current, book, item);
      place = added?.place ?? null;
      return added?.sheet ?? current;
    });
    if (!saved) return;
    if (!place) {
      api.notify(
        'warning',
        'O item não entrou',
        'A lista está cheia. Remova algo e tente de novo.',
      );
      return;
    }
    api.notify('success', `${chosen?.name ?? 'Item'} na ficha`, PLACE_TEXT[place]);
    onDone(place === 'inventario' ? (chosen?.data.type ?? null) : null);
  };

  return (
    <form
      aria-label="Pôr item à mão"
      className="mb-4 flex flex-col gap-3 rounded-md border border-line-strong bg-sunken p-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (chosen && valid && !api.busy) void save();
      }}
    >
      <p className="text-sm text-fg-secondary">
        Para o que você achou ou ganhou: não desconta dinheiro. Para pagar, use o Mercado noturno.
      </p>
      {items.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField
            id={`${id}-item`}
            label="Item"
            value={key}
            hint={
              chosen?.data.text ? chosen.data.text.slice(0, 160) : 'Digite na lista para buscar.'
            }
            onChange={(event) => {
              setKey(event.target.value);
              setPicked('');
            }}
          >
            <option value="" disabled>
              Escolha no catálogo
            </option>
            {items.map((item) => (
              <option key={item.key} value={item.key}>
                {item.name} ({cpGearTypeLabels[item.data.type]})
              </option>
            ))}
          </SelectField>
          {choice ? (
            <SelectField
              id={`${id}-detail`}
              label={choice.label}
              value={detail}
              hint={deckPicker?.hint}
              onChange={(event) => setPicked(event.target.value)}
            >
              {(deckPicker?.options ?? choice.options).map((option) => (
                <option key={option.value} value={option.value}>
                  {chosen?.data.type === 'ammo' ? option.value : option.label}
                </option>
              ))}
            </SelectField>
          ) : null}
          <TextField
            id={`${id}-quantity`}
            label="Quantidade"
            type="number"
            min={1}
            max={100000}
            value={quantity}
            error={valid ? undefined : 'Use um número inteiro a partir de 1.'}
            hint={chosen?.data.type === 'ammo' ? 'Conta por bala.' : undefined}
            onChange={(event) => setQuantity(event.target.value)}
          />
          {hasNotes ? (
            <TextField
              id={`${id}-notes`}
              label="Nota (opcional)"
              placeholder="Ex.: presente do Rico"
              maxLength={1000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          ) : null}
        </div>
      ) : (
        <p className="text-sm text-fg-muted">
          O catálogo vem do livro de Cyberpunk RED. Peça ao mestre para liberar o livro na campanha
          ou importe o seu em Meus livros.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={!chosen || !valid || api.busy}>
          Pôr na ficha
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => onDone(null)}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
