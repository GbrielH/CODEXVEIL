'use client';

import {
  CP_CHROME_WARNING,
  CP_GEAR_TYPES,
  CP_QUALITIES,
  buyItem,
  chromeConfirmCopy,
  chromeLook,
  cpGearTypeLabels,
  cpQualityLabels,
  findCpSkill,
  humanitySign,
  purchaseCost,
  withPieceSide,
  type CpQuality,
  type CyberpunkSheet,
  type CpCyberware,
} from '@codexveil/rpg-systems/cyberpunk-red';
import { Plus, Trash2 } from 'lucide-react';
import { useId, useState } from 'react';
import { CyberpunkCatalog } from '@/components/cyberpunk-red/catalog';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { SelectField, TextField } from '@/components/ui/field';
import { useConfirm } from '@/components/ui/use-confirm';
import { SavedNumber, SavedText, type CpSheetApi } from './api';
import { ChromePromptCard } from './chrome-prompt';

type Weapon = CyberpunkSheet['weapons'][number];
type Item = CyberpunkSheet['inventory'][number];

export function GearTab({ api }: { api: CpSheetApi }) {
  const id = useId();
  const { sheet, canPlay, busy } = api;
  const [cash, setCash] = useState(0);
  const [quality, setQuality] = useState<CpQuality>('padrao');
  const [shopOpen, setShopOpen] = useState(false);
  /** Último cromo visível instalado: oferece o prompt para pôr na foto. */
  const [installed, setInstalled] = useState<CpCyberware | null>(null);
  const locked = !canPlay || busy;
  const [confirm, confirmDialog] = useConfirm();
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
  const pay = (sign: 1 | -1) =>
    void api.update((current) => ({ ...current, money: current.money + sign * cash }));

  return (
    <div className="flex flex-col gap-6">
      {confirmDialog}
      <Card ornate>
        <CardHeader
          title={`${sheet.money.toLocaleString('pt-BR')}eb`}
          description="Eurodólares (eb), o dinheiro do personagem."
        />
        <div className="flex flex-wrap items-end gap-3">
          <TextField
            id={`${id}-cash`}
            label="Valor"
            type="number"
            min={0}
            max={1_000_000}
            value={cash}
            onChange={(event) =>
              setCash(Math.min(1_000_000, Math.max(0, Math.trunc(Number(event.target.value) || 0))))
            }
            fieldClassName="w-36"
          />
          <Button variant="secondary" disabled={locked || !cash} onClick={() => pay(1)}>
            Receber
          </Button>
          <Button variant="ghost" disabled={locked || !cash} onClick={() => pay(-1)}>
            Gastar
          </Button>
        </div>
      </Card>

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
              <div className="mt-2 grid items-end gap-3 sm:grid-cols-4">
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
      </Card>

      <Card>
        <CardHeader
          title="Armadura"
          description="SP é a proteção: o dano acima dela passa, e cada acerto que fura a armadura tira 1 ponto da SP (ablação). Corpo e cabeça são peças separadas; vale a maior SP de cada local. Blindagem implantada fica na aba Cromo."
        />
        <div className="grid gap-4 sm:grid-cols-2">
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
          action={
            <Button
              size="sm"
              variant="secondary"
              disabled={locked || sheet.inventory.length >= 200}
              icon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() =>
                void api.update((current) => ({
                  ...current,
                  inventory: [
                    ...current.inventory,
                    { name: 'Novo item', key: '', type: 'gear', quantity: 1, cost: 0, notes: '' },
                  ],
                }))
              }
            >
              Item à mão
            </Button>
          }
        />
        {CP_GEAR_TYPES.map((type) => {
          const items = sheet.inventory
            .map((item, index) => ({ item, index }))
            .filter(({ item }) => item.type === type);
          if (!items.length) return null;
          return (
            <section key={type} className="mb-4">
              <h3 className="eyebrow mb-2">{cpGearTypeLabels[type]}</h3>
              <ul className="flex flex-col gap-2">
                {items.map(({ item, index }) => (
                  <li
                    key={index}
                    className="grid items-end gap-3 rounded-md border border-line p-3 sm:grid-cols-[1fr_6rem_1fr_auto]"
                  >
                    <SavedText
                      id={`${id}-item-${index}`}
                      label="Nome"
                      value={item.name}
                      max={160}
                      disabled={locked}
                      onSave={(name) => {
                        if (name.trim()) setItem(index, { name: name.trim() });
                      }}
                    />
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
                      label="Notas"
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
                          inventory: current.inventory.filter((_, position) => position !== index),
                        }))
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </Card>

      {api.book.gear.length ? (
        <Card>
          <CardHeader
            title="Mercado noturno"
            description={
              api.showHumanity
                ? 'Compra descontando do dinheiro. Cyberware rola a perda de Humanidade (em segredo, só você vê) e já fica instalado.'
                : 'Compra descontando do dinheiro (eb = eurodólares). Implantes já ficam instalados; o preço na mente você sente, não vê.'
            }
            action={
              <Button
                size="sm"
                variant={shopOpen ? 'ghost' : 'secondary'}
                aria-expanded={shopOpen}
                onClick={() => setShopOpen((open) => !open)}
              >
                {shopOpen ? 'Fechar o mercado' : 'Abrir o mercado'}
              </Button>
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
                showHumanity={api.showHumanity}
                limit={sheet.money}
                sheet={sheet}
                gm={api.showHumanity}
                onAdd={(line, item, check) =>
                  void api.run(async () => {
                    const copy = chromeConfirmCopy(item.name, check);
                    if (
                      line.kind === 'cp_cyberware' &&
                      !(await confirm({
                        title: copy.title,
                        description: (
                          <div className="flex flex-col gap-2">
                            {copy.warning ? (
                              <p className="font-medium text-fg-brand">{copy.warning}</p>
                            ) : null}
                            {check?.lines.length ? (
                              <ul className="list-disc pl-5">
                                {check.lines.map((text) => (
                                  <li key={text}>{text}</li>
                                ))}
                              </ul>
                            ) : null}
                            {api.showHumanity ? null : <p>{CP_CHROME_WARNING}</p>}
                          </div>
                        ),
                        confirmLabel: copy.confirmLabel,
                      }))
                    )
                      return;
                    const cost = purchaseCost(api.book, line, quality);
                    if (cost > sheet.money) {
                      api.notify(
                        'warning',
                        'Dinheiro insuficiente',
                        `${item.name} custa ${cost.toLocaleString('pt-BR')}eb.`,
                      );
                      return;
                    }
                    const bought = await buyItem(
                      line.kind === 'cp_cyberware' ? api.hiddenRoll : api.roll,
                      sheet,
                      api.book,
                      line,
                      quality,
                    );
                    if (!bought || !(await api.update(() => bought.sheet))) return;
                    const before = new Set(sheet.cyberware.map((piece) => piece.id));
                    const fresh = bought.sheet.cyberware.find(
                      (piece) => !before.has(piece.id) && chromeLook(piece),
                    );
                    if (fresh) setInstalled(withPieceSide(bought.sheet, fresh));
                    api.notify(
                      'success',
                      `${item.name}: −${bought.cost.toLocaleString('pt-BR')}eb`,
                      !bought.humanity
                        ? undefined
                        : api.showHumanity
                          ? `Humanidade −${bought.humanity}.`
                          : humanitySign(bought.sheet).text,
                    );
                  })
                }
              />
              {installed ? (
                <ChromePromptCard piece={installed} mode="add" onClose={() => setInstalled(null)} />
              ) : null}
            </>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
