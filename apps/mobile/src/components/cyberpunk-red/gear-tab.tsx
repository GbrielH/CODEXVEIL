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
  type CpCatalogItem,
  type CpGearType,
  type CpHandPlace,
  type CpQuality,
  type CyberpunkSheet,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { PickerField } from '@/components/ui/picker';
import { AppText, Badge } from '@/components/ui/primitives';
import { fonts } from '@/lib/theme';
import { CyberpunkCatalog } from './catalog';
import { CollapsibleGroup, useOpenSections } from './collapsible';
import { MoneyPanel } from './money-panel';
import { usePurchase } from './purchase';
import { WeaponPicture } from './weapon-picture';
import { Box, NeonCard, Row, SavedField, SavedNumberField, type CpMobileApi } from './ui';

type Weapon = CyberpunkSheet['weapons'][number];
type Item = CyberpunkSheet['inventory'][number];
const qualityOptions = CP_QUALITIES.map((item) => ({ value: item, label: cpQualityLabels[item] }));
/** Implantes ficam só na loja da aba Cromo. */
const notChrome = (item: CpCatalogItem) => item.kind !== 'cp_cyberware';
const magazineNames = ['padrão', 'estendido', 'tambor'];

export function GearTab({ api }: { api: CpMobileApi }) {
  const { sheet, canPlay, busy } = api;
  const purchase = usePurchase(api);
  const [quality, setQuality] = useState<CpQuality>('padrao');
  const [shopOpen, setShopOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [opened, setOpen] = useOpenSections(api.characterId);
  const locked = !canPlay || busy;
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
    <>
      {purchase.extras}
      <MoneyPanel api={api} />

      <NeonCard
        title="Armas"
        description="Excelente soma 1 no ataque; Má qualidade trava na falha crítica."
      >
        {sheet.weapons.length === 0 ? (
          <AppText variant="muted">Nenhuma arma carregada.</AppText>
        ) : null}
        {sheet.weapons.map((weapon, index) => (
          <Box key={index}>
            <AppText style={{ fontFamily: fonts.sansSemiBold }}>{weapon.name}</AppText>
            <WeaponPicture weapon={weapon} />
            {weapon.host ? <Badge label="Dentro do cyberbraço" /> : null}
            <AppText variant="small">
              {weapon.damage} · {findCpSkill(weapon.skill)?.label} · CDT {weapon.rof} (ataques por
              Ação)
              {weapon.ammo ? ` · ${weapon.ammo}` : ''} · {cpQualityLabels[weapon.quality]}
            </AppText>
            {canPlay ? (
              <PickerField
                label="Qualidade"
                value={weapon.quality}
                options={qualityOptions}
                onChange={(value) => setWeapon(index, { quality: value as CpQuality })}
              />
            ) : null}
            {canPlay && weapon.magazines.length > 1 ? (
              <PickerField
                label="Carregador"
                value={String(weapon.magazine)}
                options={[...new Set(weapon.magazines)].map((size, position) => ({
                  value: String(size),
                  label: `${size} (${magazineNames[position] ?? 'outro'})`,
                }))}
                onChange={(value) => {
                  const magazine = Number(value);
                  setWeapon(index, { magazine, loaded: Math.min(weapon.loaded, magazine) });
                }}
              />
            ) : null}
            {weapon.magazine ? (
              <SavedNumberField
                label={`Balas no carregador (de ${weapon.magazine})`}
                value={weapon.loaded}
                max={weapon.magazine}
                disabled={locked}
                onSave={(loaded) => setWeapon(index, { loaded })}
              />
            ) : null}
            <SavedField
              label="Acessórios e notas"
              value={weapon.notes}
              max={1000}
              disabled={locked}
              onSave={(notes) => setWeapon(index, { notes })}
            />
            <Button
              compact
              variant="ghost"
              label="Remover"
              accessibilityLabel={`Remover ${weapon.name}`}
              disabled={locked}
              onPress={() =>
                void api.update((current) => ({
                  ...current,
                  weapons: current.weapons.filter((_, position) => position !== index),
                }))
              }
            />
          </Box>
        ))}
      </NeonCard>

      <NeonCard
        title="Armadura"
        description="SP é a proteção: o dano acima dela passa, e cada acerto que fura a armadura tira 1 ponto da SP (ablação). Corpo e cabeça são peças separadas; vale a maior SP de cada local. Blindagem implantada fica na aba Cromo."
      >
        {(['body', 'head'] as const).map((location) => {
          const piece = sheet.armor[location];
          return (
            <Box key={location}>
              <AppText>
                {location === 'body' ? 'Corpo' : 'Cabeça'}: {piece?.name ?? 'nada'}
              </AppText>
              {piece ? (
                <>
                  <SavedNumberField
                    label={`SP (máximo ${piece.maxSp})`}
                    value={piece.sp}
                    max={piece.maxSp}
                    disabled={locked}
                    onSave={(sp) => setArmor(location, { ...piece, sp })}
                  />
                  <Button
                    compact
                    variant="ghost"
                    label="Descartar"
                    accessibilityLabel={`Descartar ${piece.name}`}
                    disabled={locked}
                    onPress={() => setArmor(location, null)}
                  />
                </>
              ) : null}
            </Box>
          );
        })}
        {sheet.armor.shield ? (
          <Button
            compact
            variant="ghost"
            label={`Descartar ${sheet.armor.shield.name}`}
            disabled={locked}
            onPress={() =>
              void api.update((current) => ({
                ...current,
                armor: { ...current.armor, shield: null },
              }))
            }
          />
        ) : null}
      </NeonCard>

      <NeonCard
        title="Inventário"
        description={`${inventorySummary(sheet)} ${CP_INVENTORY_LIMIT_HELP}`}
      >
        {adding ? (
          <HandItemForm
            api={api}
            onDone={(type) => {
              setAdding(false);
              if (type) setOpen(`inv-${type}`, true);
            }}
          />
        ) : (
          <Button
            compact
            variant="secondary"
            label="Item à mão"
            disabled={locked || sheet.inventory.length >= 200}
            onPress={() => setAdding(true)}
          />
        )}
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
              {items.map(({ item, index }) => (
                <Box key={index}>
                  <AppText style={{ fontFamily: fonts.sansSemiBold }}>{item.name}</AppText>
                  <SavedNumberField
                    label="Quantidade"
                    value={item.quantity}
                    max={100000}
                    disabled={locked}
                    onSave={(quantity) => setItem(index, { quantity })}
                  />
                  <SavedField
                    label="Nota"
                    value={item.notes}
                    max={1000}
                    disabled={locked}
                    onSave={(notes) => setItem(index, { notes })}
                  />
                  <Button
                    compact
                    variant="ghost"
                    label="Remover"
                    accessibilityLabel={`Remover ${item.name}`}
                    disabled={locked}
                    onPress={() =>
                      void api.update((current) => ({
                        ...current,
                        inventory: current.inventory.filter((_, position) => position !== index),
                      }))
                    }
                  />
                </Box>
              ))}
            </CollapsibleGroup>
          );
        })}
      </NeonCard>

      {api.book.gear.length ? (
        <NeonCard
          title="Mercado noturno"
          description="Armas, armadura, munição, veículos e o resto, descontando do dinheiro (eb = eurodólares). Implantes são comprados na aba Cromo, no próprio corpo."
        >
          <Button
            compact
            variant="ghost"
            label="Comprar implantes"
            onPress={() => api.goTo('cromo')}
          />
          <Button
            compact
            variant={shopOpen ? 'ghost' : 'secondary'}
            label={shopOpen ? 'Fechar o mercado' : 'Abrir o mercado'}
            onPress={() => setShopOpen((open) => !open)}
          />
          {shopOpen ? (
            <>
              <PickerField
                label="Qualidade das armas compradas"
                value={quality}
                options={qualityOptions}
                onChange={(value) => setQuality(value as CpQuality)}
              />
              <CyberpunkCatalog
                book={api.book}
                addLabel="Comprar"
                disabled={locked}
                limit={sheet.money}
                filter={notChrome}
                onAdd={(line, item) => void purchase.buy(line, item, null, { quality })}
              />
            </>
          ) : null}
        </NeonCard>
      ) : null}
    </>
  );
}

/** Onde achar o item que acabou de entrar. */
const PLACE_TEXT: Record<CpHandPlace, string> = {
  armas: 'Está em Armas, nesta aba.',
  armadura: 'Está vestida, em Armadura, nesta aba.',
  deck: 'Já é o deck em uso, na aba Net.',
  inventario: 'Está no Inventário, nesta aba.',
};

/** Item achado ou ganho: escolhido no catálogo e só entra na ficha ao confirmar (igual ao site). */
function HandItemForm({
  api,
  onDone,
}: {
  api: CpMobileApi;
  /** Grupo do inventário em que o item entrou, para abrir a lista certa. */
  onDone: (type: CpGearType | null) => void;
}) {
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
    <Box>
      <AppText variant="small">
        Para o que você achou ou ganhou: não desconta dinheiro. Para pagar, use o Mercado noturno.
      </AppText>
      {items.length ? (
        <>
          <PickerField
            label="Item"
            placeholder="Escolha no catálogo"
            value={key}
            options={items.map((item) => ({
              value: item.key,
              label: item.name,
              description: cpGearTypeLabels[item.data.type],
            }))}
            onChange={(value) => {
              setKey(value);
              setPicked('');
            }}
          />
          {chosen?.data.text ? (
            <AppText variant="small" numberOfLines={3}>
              {chosen.data.text}
            </AppText>
          ) : null}
          {choice ? (
            <>
              <PickerField
                label={choice.label}
                value={detail}
                options={
                  deckPicker?.options ??
                  choice.options.map((option) => ({
                    value: option.value,
                    label: chosen?.data.type === 'ammo' ? option.value : option.label,
                  }))
                }
                onChange={setPicked}
              />
              {deckPicker ? <AppText variant="small">{deckPicker.hint}</AppText> : null}
            </>
          ) : null}
          <Field
            label={chosen?.data.type === 'ammo' ? 'Quantidade (por bala)' : 'Quantidade'}
            keyboardType="number-pad"
            maxLength={6}
            value={quantity}
            error={valid ? undefined : 'Use um número inteiro a partir de 1.'}
            onChangeText={setQuantity}
          />
          {hasNotes ? (
            <Field
              label="Nota (opcional)"
              placeholder="Ex.: presente do Rico"
              maxLength={1000}
              value={notes}
              onChangeText={setNotes}
            />
          ) : null}
        </>
      ) : (
        <AppText variant="muted">
          O catálogo vem do livro de Cyberpunk RED. Peça ao mestre para liberar o livro na campanha
          ou importe o seu no site, em Meus livros.
        </AppText>
      )}
      <Row>
        <Button
          compact
          label="Pôr na ficha"
          disabled={!chosen || !valid || api.busy}
          onPress={() => void save()}
        />
        <Button compact variant="ghost" label="Cancelar" onPress={() => onDone(null)} />
      </Row>
    </Box>
  );
}
