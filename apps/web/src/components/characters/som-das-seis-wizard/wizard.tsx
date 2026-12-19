'use client';

import {
  SDS_ABILITIES,
  SDS_ATTRIBUTES,
  SDS_BACKGROUNDS,
  SDS_CREATION_ABILITIES,
  SDS_CREATION_ATTRIBUTE_POINTS,
  SDS_HOUSE_RULES,
  SDS_MANEUVERS,
  SDS_MAX_BACKGROUND_AT_LEVEL_1,
  SDS_MOUNT_POINTS,
  SDS_SHOP,
  SDS_START_MONEY_CENTS,
  SDS_TORMENTS,
  SDS_WEAPONS,
  createDefaultSdsSheet,
  creationIssues,
  formatBreakdown,
  hpRollFromD6,
  mountLifeRollFromD6,
  sdsAttributeHints,
  sdsAttributeLabels,
  sdsBackgroundHints,
  sdsBackgroundLabels,
  sdsCartCents,
  sdsCartChangeAllowed,
  sdsDerived,
  sdsDerivedBreakdown,
  sdsShopCategoryLabels,
  tormentText,
  type SdsShopCategory,
  type SdsSheet,
} from '@codexveil/rpg-systems/som-das-seis';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  CAMPAIGN_MEDIA_BUCKET,
  setCharacterPortrait,
  uploadCharacterImage,
} from '@codexveil/database';
import { IMAGE_EXTENSIONS } from '@codexveil/validation';
import { useState } from 'react';
import { createSomDasSeisCharacterAction } from '@/app/(app)/personagens/actions-som-das-seis';
import {
  CreationAnswersFields,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import {
  HouseRule,
  Pips,
  formatMoney,
  SdsConsentNotice,
  SdsCredit,
  rollD6,
} from '@/components/som-das-seis/ui';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectField, TextareaField, TextField } from '@/components/ui/field';
import { prepareImage } from '@/lib/images';
import { characterPath } from '@/lib/routes';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';

interface CampaignInfo {
  id: string;
  name: string;
  backgroundPoints: 4 | 5;
  questions: readonly string[];
}

const SHOP_CATEGORIES = Object.keys(sdsShopCategoryLabels) as SdsShopCategory[];

export function SomDasSeisCreationWizard({ campaign }: { campaign: CampaignInfo | null }) {
  const router = useRouter();
  const npcCampaignId = useSearchParams().get('npc');
  const [name, setName] = useState('');
  const [sheet, setSheet] = useState<SdsSheet>(() => createDefaultSdsSheet());
  const [personalPoints, setPersonalPoints] = useState<4 | 5>(4);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [weaponCart, setWeaponCart] = useState<Record<string, number>>({});
  const [horsePrice, setHorsePrice] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [photo, setPhotoState] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const setPhoto = (file: File | null) => {
    setPhotoState(file);
    setPhotoPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return file ? URL.createObjectURL(file) : null;
    });
  };
  const [error, setError] = useState<string | null>(null);
  const [shopTab, setShopTab] = useState<SdsShopCategory>('roupas');
  const questions = campaign?.questions ?? [];
  const backgroundPoints = campaign?.backgroundPoints ?? personalPoints;

  const [shopError, setShopError] = useState<string | null>(null);
  const currentCart = {
    items: cart,
    weapons: weaponCart,
    horse: sheet.mount.has ? horsePrice : 0,
  };
  const spentCents = sdsCartCents(currentCart);
  /** Só aceita a compra se couber nos $150; senão avisa na hora e não põe no carrinho. */
  const changeCart = (next: Partial<typeof currentCart>) => {
    const after = { ...currentCart, ...next };
    if (!sdsCartChangeAllowed(currentCart, after)) {
      setShopError(
        `Não dá: o total ficaria ${formatMoney(sdsCartCents(after))}, acima dos $150. Tire algo antes.`,
      );
      return;
    }
    setShopError(null);
    if (next.items) setCart(next.items);
    if (next.weapons) setWeaponCart(next.weapons);
    if (next.horse !== undefined) setHorsePrice(next.horse);
  };

  // A ficha final junta as compras (dinheiro, equipamento, armas).
  const finalSheet: SdsSheet = (() => {
    const derived = sdsDerived(sheet, backgroundPoints);
    const weapons = Object.entries(weaponCart).flatMap(([key, quantity]) => {
      const weapon = SDS_WEAPONS.find((entry) => entry.key === key)!;
      return Array.from({ length: quantity }, (_, index) => ({
        id: `${key}-${index + 1}`,
        key,
        name: weapon.name,
        damage: weapon.damage,
        ammo: weapon.ammo,
        loaded: weapon.ammo ?? 0,
        mods: [],
        broken: false,
        notes: weapon.notes ?? '',
      }));
    });
    return {
      ...sheet,
      hp: derived.hpMax,
      moneyCents: SDS_START_MONEY_CENTS - spentCents,
      equipment: Object.entries(cart)
        .filter(([, quantity]) => quantity > 0)
        .map(([itemName, quantity]) => ({ name: itemName, quantity, notes: '' })),
      weapons,
      mount: sheet.mount.has
        ? {
            ...sheet.mount,
            life: sheet.mount.lifeRolls.reduce((sum, value) => sum + value, 0),
            loyalty: sheet.mount.name.trim() ? Math.max(1, sheet.mount.loyalty) : 0,
          }
        : { ...sheet.mount, potencia: 0, vigor: 0, lifeRolls: [], life: 0, loyalty: 0 },
    };
  })();
  const breakdown = sdsDerivedBreakdown(finalSheet);

  const derived = sdsDerived(finalSheet, backgroundPoints);
  const issues = creationIssues(finalSheet, { backgroundPoints });

  const setAttribute = (key: (typeof SDS_ATTRIBUTES)[number], value: number) =>
    setSheet((current) => {
      const attributes = { ...current.attributes, [key]: value };
      const spent = SDS_ATTRIBUTES.reduce((sum, entry) => sum + attributes[entry], 0);
      if (spent > SDS_CREATION_ATTRIBUTE_POINTS) return current;
      return { ...current, attributes, hpRolls: current.hpRolls.slice(0, attributes.fisico) };
    });

  const setBackground = (key: (typeof SDS_BACKGROUNDS)[number], value: number) =>
    setSheet((current) => {
      const backgrounds = { ...current.backgrounds, [key]: value };
      const spent = SDS_BACKGROUNDS.reduce((sum, entry) => sum + backgrounds[entry], 0);
      if (spent > backgroundPoints + current.attributes.intelecto) return current;
      return { ...current, backgrounds };
    });

  const toggleAbility = (key: string) =>
    setSheet((current) => {
      const index = current.abilities.findIndex((entry) => entry.key === key);
      if (index >= 0)
        return {
          ...current,
          abilities: current.abilities.filter((_, position) => position !== index),
        };
      if (current.abilities.length >= SDS_CREATION_ABILITIES) return current;
      return { ...current, abilities: [...current.abilities, { key, maneuver: '', notes: '' }] };
    });

  const rollTorment = () => {
    const column = rollD6();
    const row = rollD6();
    setSheet((current) => ({
      ...current,
      torment: { ...current.torment, column, row, text: tormentText(column, row) },
    }));
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await createSomDasSeisCharacterAction({
      npcCampaignId,
      campaignId: campaign?.id ?? null,
      name,
      sheet: finalSheet,
      backgroundPoints,
      answers: answersFor(questions, answers),
    });
    if (!result.ok) {
      setBusy(false);
      return setError(result.message);
    }
    if (photo && !npcCampaignId) {
      // Mesmo caminho do retrato da ficha: pasta do personagem no armazenamento privado.
      try {
        const client = getSupabaseBrowserClient();
        const prepared = await prepareImage(photo, 'portrait');
        if (prepared.ok) {
          const path = await uploadCharacterImage(
            client,
            result.characterId,
            prepared.file,
            prepared.mimeType,
            IMAGE_EXTENSIONS[prepared.mimeType],
            'retrato',
          );
          await setCharacterPortrait(client, result.characterId, path).catch(async (cause) => {
            await client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([path]);
            throw cause;
          });
        }
      } catch {
        // A personagem já existe; a foto pode ser enviada de novo na aba Retrato da ficha.
      }
    }
    setBusy(false);
    router.push(
      (npcCampaignId
        ? `/campanhas/${npcCampaignId}/biblioteca`
        : `${characterPath(result.characterId)}?aviso=personagem-criado`) as Route,
    );
  };

  return (
    <div className="sds-theme sds-sky -m-2 flex flex-col gap-7 p-2 sm:-m-4 sm:p-4">
      <header>
        <p className="eyebrow">O Som das Seis · Velho Oeste</p>
        <h2 className="mt-1 text-2xl">Quem chega à cidade ao pôr do sol?</h2>
        <p className="mt-2 text-sm text-fg-muted">
          Todas começam com 6 PV, Defesa 5, Iniciativa 1, 1 ação em combate e $150 no bolso.
        </p>
      </header>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <SdsConsentNotice compact />

      <section className="grid gap-5 sm:grid-cols-2">
        <TextField
          id="sds-name"
          label="Nome da personagem"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={80}
          required
        />
        <div className="flex items-center gap-3 sm:col-span-2">
          {photoPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoPreview}
              alt="Prévia da foto da personagem"
              className="h-20 w-16 rounded-t-full rounded-b-md border border-line object-cover"
            />
          ) : null}
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Foto da personagem (opcional)</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="text-xs"
              onChange={(event) => {
                const file = event.target.files?.[0];
                setPhotoError(null);
                if (!file) return;
                // Os mesmos limites e a mesma redução do retrato da ficha.
                void prepareImage(file, 'portrait').then((prepared) => {
                  if (prepared.ok) setPhoto(prepared.file);
                  else setPhotoError(prepared.message);
                });
              }}
            />
            <span className="text-xs text-fg-muted">
              PNG, JPEG ou WebP. Aparece na ficha, na lista e na mesa; dá para trocar ou tirar depois,
              na aba Retrato da ficha.
            </span>
            {photoError ? <span className="text-xs text-danger">{photoError}</span> : null}
          </label>
          {photo ? (
            <Button size="sm" variant="ghost" onClick={() => setPhoto(null)}>
              Tirar foto
            </Button>
          ) : null}
        </div>
        <TextareaField
          id="sds-appearance"
          label="Aparência e passado"
          rows={2}
          value={sheet.appearance}
          onChange={(event) => setSheet({ ...sheet, appearance: event.target.value })}
        />
      </section>

      <section className="flex flex-col gap-4 border-t border-line pt-5">
        <div>
          <h3 className="text-xl">1. Atributos</h3>
          <p className="text-sm text-fg-muted">
            Distribua {SDS_CREATION_ATTRIBUTE_POINTS} pontos ({derived.attributeSpent}/
            {SDS_CREATION_ATTRIBUTE_POINTS}).
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {SDS_ATTRIBUTES.map((key) => (
            <div key={key} className="rounded-md border border-line bg-card p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{sdsAttributeLabels[key]}</span>
                <Pips
                  label={sdsAttributeLabels[key]}
                  value={sheet.attributes[key]}
                  onChange={(value) => setAttribute(key, value)}
                />
              </div>
              <p className="mt-1 text-xs text-fg-muted">{sdsAttributeHints[key]}</p>
            </div>
          ))}
        </div>
        {sheet.attributes.fisico > 0 ? (
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-line p-3">
            <span className="text-sm">
              PV por Físico (1d6+2 cada):{' '}
              {sheet.hpRolls.length ? sheet.hpRolls.join(' + ') : 'ainda não rolados'}
            </span>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setSheet({
                  ...sheet,
                  hpRolls: Array.from({ length: sheet.attributes.fisico }, () =>
                    hpRollFromD6(rollD6()),
                  ),
                })
              }
            >
              {sheet.hpRolls.length ? 'Rolar de novo' : `Rolar ${sheet.attributes.fisico}× 1d6+2`}
            </Button>
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="PV" value={derived.missingHpRolls ? '—' : derived.hpMax} />
          <Stat label="Defesa" value={derived.defense} />
          <Stat label="Iniciativa" value={derived.initiative} />
          <Stat label="Ações" value={derived.actions} />
        </div>
        <ul className="text-xs text-fg-muted">
          <li>
            Iniciativa {derived.initiative} = {formatBreakdown(breakdown.initiative)}
          </li>
          <li>
            Defesa {derived.defense} = {formatBreakdown(breakdown.defense)}
          </li>
          <li>
            Ações {derived.actions} = {formatBreakdown(breakdown.actions)}
          </li>
          {derived.missingHpRolls ? null : (
            <li>
              PV {derived.hpMax} = {formatBreakdown(breakdown.hpMax)}
            </li>
          )}
        </ul>
      </section>

      <section className="flex flex-col gap-4 border-t border-line pt-5">
        <div>
          <h3 className="text-xl">2. Antecedentes</h3>
          <p className="text-sm text-fg-muted">
            {backgroundPoints} pontos + {sheet.attributes.intelecto} do Intelecto (
            {derived.backgroundSpent}/{derived.backgroundBudget}), no máximo{' '}
            {SDS_MAX_BACKGROUND_AT_LEVEL_1} por Antecedente no 1º nível.
          </p>
        </div>
        {campaign ? null : (
          <SelectField
            id="sds-background-points"
            label="Pontos de Antecedentes na criação"
            value={String(personalPoints)}
            onChange={(event) => setPersonalPoints(event.target.value === '5' ? 5 : 4)}
          >
            <option value="4">4 pontos (texto do capítulo)</option>
            <option value="5">5 pontos (resumo da p. 47)</option>
          </SelectField>
        )}
        <HouseRule>{SDS_HOUSE_RULES.backgroundPoints}</HouseRule>
        <div className="grid gap-3 sm:grid-cols-2">
          {SDS_BACKGROUNDS.map((key) => (
            <div key={key} className="rounded-md border border-line bg-card p-3">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{sdsBackgroundLabels[key]}</span>
                <Pips
                  label={sdsBackgroundLabels[key]}
                  value={sheet.backgrounds[key]}
                  disabledAbove={SDS_MAX_BACKGROUND_AT_LEVEL_1}
                  onChange={(value) => setBackground(key, value)}
                />
              </div>
              <p className="mt-1 text-xs text-fg-muted">{sdsBackgroundHints[key]}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4 border-t border-line pt-5">
        <div>
          <h3 className="text-xl">3. Duas habilidades</h3>
          <p className="text-sm text-fg-muted">
            Todas têm nome de música ({sheet.abilities.length}/{SDS_CREATION_ABILITIES}).
          </p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SDS_ABILITIES.map((ability) => {
            const chosen = sheet.abilities.find((entry) => entry.key === ability.key);
            return (
              <div
                key={ability.key}
                className={`rounded-md border p-3 ${chosen ? 'border-[#e9a35a] bg-hover' : 'border-line bg-card'}`}
              >
                <button
                  type="button"
                  onClick={() => toggleAbility(ability.key)}
                  className="w-full text-left"
                  aria-pressed={Boolean(chosen)}
                >
                  <span className="font-serif text-base font-semibold text-fg-accent">
                    ♪ {ability.name}
                  </span>
                  <span className="mt-1 block text-xs text-fg-muted">{ability.text}</span>
                </button>
                {chosen && ability.repeatable ? (
                  <SelectField
                    id={`sds-maneuver-${ability.key}`}
                    label="Manobra"
                    value={chosen.maneuver}
                    onChange={(event) =>
                      setSheet({
                        ...sheet,
                        abilities: sheet.abilities.map((entry) =>
                          entry.key === ability.key
                            ? { ...entry, maneuver: event.target.value }
                            : entry,
                        ),
                      })
                    }
                  >
                    <option value="">Escolha</option>
                    {SDS_MANEUVERS.map((maneuver) => (
                      <option key={maneuver.key} value={maneuver.key}>
                        {maneuver.name} — {maneuver.text}
                      </option>
                    ))}
                  </SelectField>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-4 border-t border-line pt-5">
        <div>
          <h3 className="text-xl">4. Tormento</h3>
          <p className="text-sm text-fg-muted">
            A mácula que nunca deixa a personagem em paz. Interpretado de forma dramática, rende
            Cartas de Sina.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Button onClick={rollTorment}>Sortear (1d6 coluna, 1d6 linha)</Button>
          <SelectField
            id="sds-torment-column"
            label="Coluna"
            value={String(sheet.torment.column ?? '')}
            onChange={(event) => {
              const column = Number(event.target.value) || null;
              const row = sheet.torment.row ?? 1;
              setSheet({
                ...sheet,
                torment: {
                  ...sheet.torment,
                  column,
                  row: column ? row : null,
                  text: column ? tormentText(column, row) : '',
                },
              });
            }}
          >
            <option value="">—</option>
            {SDS_TORMENTS.map((entry, index) => (
              <option key={entry.column} value={index + 1}>
                {index + 1} · {entry.column}
              </option>
            ))}
          </SelectField>
          {sheet.torment.column ? (
            <SelectField
              id="sds-torment-row"
              label="Linha"
              value={String(sheet.torment.row ?? 1)}
              onChange={(event) => {
                const row = Number(event.target.value);
                setSheet({
                  ...sheet,
                  torment: { ...sheet.torment, row, text: tormentText(sheet.torment.column!, row) },
                });
              }}
            >
              {SDS_TORMENTS[sheet.torment.column - 1]!.rows.map((row, index) => (
                <option key={row} value={index + 1}>
                  {index + 1} · {row}
                </option>
              ))}
            </SelectField>
          ) : null}
        </div>
        <TextField
          id="sds-torment-text"
          label="Tormento (pode reescrever com suas palavras)"
          value={sheet.torment.text}
          maxLength={300}
          onChange={(event) =>
            setSheet({ ...sheet, torment: { ...sheet.torment, text: event.target.value } })
          }
        />
      </section>

      <section className="flex flex-col gap-4 border-t border-line pt-5">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h3 className="text-xl">5. Equipamento</h3>
          <p
            className={`font-serif text-lg ${spentCents > SDS_START_MONEY_CENTS ? 'text-danger' : 'text-fg-accent'}`}
          >
            Sobra {formatMoney(SDS_START_MONEY_CENTS - spentCents)} de $150
          </p>
        </div>
        {shopError ? (
          <p role="alert" className="text-sm text-danger">
            {shopError}
          </p>
        ) : null}
        <div className="overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-[34rem] text-sm">
            <caption className="px-3 py-2 text-left font-serif text-fg-accent">
              Jimmy Page’s Gun Store
            </caption>
            <thead className="text-left text-xs text-fg-muted">
              <tr>
                <th className="px-3 py-1">Arma</th>
                <th className="px-3 py-1">Custo</th>
                <th className="px-3 py-1">Munição</th>
                <th className="px-3 py-1">Recarga</th>
                <th className="px-3 py-1">Dano</th>
                <th className="px-3 py-1">Qtd.</th>
              </tr>
            </thead>
            <tbody>
              {SDS_WEAPONS.map((weapon) => (
                <tr key={weapon.key} className="border-t border-line">
                  <td className="px-3 py-1.5">{weapon.name}</td>
                  <td className="px-3 py-1.5">${weapon.price}</td>
                  <td className="px-3 py-1.5">
                    {weapon.ammoText ?? (weapon.ammo ? `${weapon.ammo} balas` : '—')}
                  </td>
                  <td className="px-3 py-1.5">
                    {weapon.reload === 'turn'
                      ? '1 turno'
                      : weapon.reload
                        ? `${weapon.reload} ações`
                        : '—'}
                  </td>
                  <td className="px-3 py-1.5">
                    {weapon.damage}
                    {weapon.farDamage ? ` perto / ${weapon.farDamage} longe` : ''}
                    {weapon.area ? ' / área' : ''}
                    {weapon.notes ? ` (${weapon.notes})` : ''}
                  </td>
                  <td className="px-3 py-1.5">
                    <Quantity
                      value={weaponCart[weapon.key] ?? 0}
                      onChange={(value) =>
                        changeCart({ weapons: { ...weaponCart, [weapon.key]: value } })
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap gap-2">
          {SHOP_CATEGORIES.map((category) => (
            <Button
              key={category}
              size="sm"
              variant={shopTab === category ? 'primary' : 'secondary'}
              onClick={() => setShopTab(category)}
            >
              {sdsShopCategoryLabels[category].split(' (')[0]}
            </Button>
          ))}
        </div>
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {SDS_SHOP.filter((item) => item.category === shopTab).map((item) => (
            <li
              key={item.name}
              className="flex items-center justify-between gap-2 rounded-md border border-line bg-card px-3 py-2 text-sm"
            >
              <span>
                {item.name}{' '}
                <span className="text-fg-muted">
                  {item.price !== null ? formatMoney(Math.round(item.price * 100)) : item.priceText}
                </span>
                {item.effect ? (
                  <span className="block text-xs text-fg-subtle">{item.effect}</span>
                ) : null}
              </span>
              {item.price !== null ? (
                <Quantity
                  value={cart[item.name] ?? 0}
                  onChange={(value) => changeCart({ items: { ...cart, [item.name]: value } })}
                />
              ) : (
                <span className="text-xs text-fg-subtle">combine com a Juíza</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-4 border-t border-line pt-5">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={sheet.mount.has}
            onChange={(event) =>
              setSheet({ ...sheet, mount: { ...sheet.mount, has: event.target.checked } })
            }
          />
          <span className="font-serif text-xl text-fg-accent">6. Montaria (opcional)</span>
        </label>
        {sheet.mount.has ? (
          <p className="text-xs text-fg-muted">
            A foto do cavalo você envia depois de criar, na ficha, aba Montaria e bolsa.
          </p>
        ) : null}
        {sheet.mount.has ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="sds-mount-name"
              label="Nome (Fidelidade 1: ele sabe quando você fala com ele)"
              value={sheet.mount.name}
              onChange={(event) =>
                setSheet({ ...sheet, mount: { ...sheet.mount, name: event.target.value } })
              }
            />
            <TextField
              id="sds-mount-price"
              label="Preço pago ($10 a $500, combine com a Juíza)"
              type="number"
              min={0}
              max={500}
              value={String(horsePrice)}
              onChange={(event) =>
                changeCart({ horse: Math.max(0, Math.min(500, Number(event.target.value) || 0)) })
              }
            />
            <div className="rounded-md border border-line bg-card p-3">
              <p className="text-sm">
                Distribua {SDS_MOUNT_POINTS} pontos ({sheet.mount.potencia + sheet.mount.vigor}/
                {SDS_MOUNT_POINTS})
              </p>
              {(['potencia', 'vigor'] as const).map((key) => (
                <div key={key} className="mt-2 flex items-center justify-between">
                  <span>{key === 'potencia' ? 'Potência' : 'Vigor'}</span>
                  <Pips
                    label={key}
                    value={sheet.mount[key]}
                    max={3}
                    onChange={(value) => {
                      const other = key === 'potencia' ? sheet.mount.vigor : sheet.mount.potencia;
                      if (value + other > SDS_MOUNT_POINTS) return;
                      setSheet({
                        ...sheet,
                        mount: {
                          ...sheet.mount,
                          [key]: value,
                          lifeRolls:
                            key === 'vigor'
                              ? sheet.mount.lifeRolls.slice(0, value)
                              : sheet.mount.lifeRolls,
                        },
                      });
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2 rounded-md border border-line bg-card p-3 text-sm">
              <span>
                Vida (1d6+6 por Vigor):{' '}
                {sheet.mount.lifeRolls.length
                  ? `${sheet.mount.lifeRolls.join(' + ')} = ${sheet.mount.lifeRolls.reduce((a, b) => a + b, 0)}`
                  : '—'}
              </span>
              <span>
                Defesa {5 + sheet.mount.vigor} · Dano {6 + sheet.mount.potencia}
              </span>
              {sheet.mount.vigor > 0 ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setSheet({
                      ...sheet,
                      mount: {
                        ...sheet.mount,
                        lifeRolls: Array.from({ length: sheet.mount.vigor }, () =>
                          mountLifeRollFromD6(rollD6()),
                        ),
                      },
                    })
                  }
                >
                  Rolar vida
                </Button>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <HouseRule>{SDS_HOUSE_RULES.mount}</HouseRule>
            </div>
          </div>
        ) : null}
      </section>

      {questions.length ? (
        <CreationAnswersFields questions={questions} values={answers} onChange={setAnswers} />
      ) : null}
      {issues.length || !name.trim() ? (
        <Alert tone="warning" title="Falta pouco para selar o cavalo">
          <ul className="list-disc pl-4">
            {!name.trim() ? <li>Dê um nome à personagem.</li> : null}
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </Alert>
      ) : null}
      <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <SdsCredit />
        <Button
          onClick={() => void submit()}
          loading={busy}
          disabled={
            busy || !name.trim() || issues.length > 0 || !answersComplete(questions, answers)
          }
        >
          Cavalgar para o Oeste
        </Button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md border border-line bg-card p-3 text-center">
      <p className="text-xs uppercase tracking-wider text-fg-muted">{label}</p>
      <p className="font-serif text-2xl text-fg-accent">{value}</p>
    </div>
  );
}

function Quantity({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      <Button
        size="sm"
        variant="ghost"
        onClick={() => onChange(Math.max(0, value - 1))}
        aria-label="Menos"
      >
        −
      </Button>
      <span className="w-5 text-center tabular">{value}</span>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => onChange(Math.min(99, value + 1))}
        aria-label="Mais"
      >
        +
      </Button>
    </div>
  );
}
