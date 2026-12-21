import {
  CAMPAIGN_MEDIA_BUCKET,
  createCharacter,
  setCharacterPortrait,
  uploadCharacterImage,
} from '@codexveil/database';
import {
  SDS_ABILITIES,
  SDS_ATTRIBUTES,
  SDS_BACKGROUNDS,
  SDS_CREATION_ABILITIES,
  SDS_CREATION_ATTRIBUTE_POINTS,
  SDS_HOUSE_RULES,
  SDS_MANEUVERS,
  SDS_MAX_BACKGROUND_AT_LEVEL_1,
  SDS_MAX_SCORE,
  SDS_MOUNT_POINTS,
  SDS_SHOP,
  SDS_START_MONEY_CENTS,
  SDS_WEAPONS,
  createDefaultSdsSheet,
  creationIssues,
  defaultRandom,
  hpRollFromD6,
  mountLifeRollFromD6,
  sdsApplyCart,
  sdsAttributeHints,
  sdsAttributeLabels,
  sdsBackgroundLabels,
  sdsCartCents,
  sdsCartChangeAllowed,
  sdsDefaultResources,
  sdsDerived,
  sdsShopCategoryLabels,
  tormentText,
  type SdsCart,
  type SdsShopCategory,
  type SdsSheet,
  SDS_TERMS,
} from '@codexveil/rpg-systems/som-das-seis';
import { pendingItems } from '@codexveil/rpg-systems';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';
import {
  CreationAnswersCard,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import { PendingList, Step, StepScrollView } from '@/components/characters/pending-steps';
import { Button } from '@/components/ui/button';
import { Chip, CheckRow } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { AppText, Card } from '@/components/ui/primitives';
import { Segmented } from '@/components/ui/segmented';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { pickImage, type PickedImage } from '@/lib/images';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

const SHOP_CATEGORIES = Object.keys(sdsShopCategoryLabels) as SdsShopCategory[];
const money = (cents: number) =>
  `$${(cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: cents % 100 ? 2 : 0 })}`;

/**
 * Criação de personagem de O Som das Seis no app, na mesma ordem do site: atributos, PV (1d6+2 por
 * Físico), Antecedentes, 2 habilidades, Tormento, compras com os $150 (armas e loja) e a montaria.
 * A ficha final sai de `sdsApplyCart`, a mesma função do site.
 */
export function SomDasSeisMobileWizard({
  campaign,
  backgroundPoints,
}: {
  campaign: { id: string; name: string; questions: readonly string[] } | null;
  /** 4 + Intelecto (regra da casa) ou 5, como a Juíza definir na campanha. */
  backgroundPoints: number;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [sheet, setSheet] = useState<SdsSheet>(() => createDefaultSdsSheet());
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<Extract<PickedImage, { ok: true }> | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [cart, setCart] = useState<SdsCart>({ items: {}, weapons: {}, horse: 0 });
  const [shopTab, setShopTab] = useState<SdsShopCategory>(SHOP_CATEGORIES[0]!);
  const [shopError, setShopError] = useState<string | null>(null);
  const questions = campaign?.questions ?? [];
  const currentCart: SdsCart = { ...cart, horse: sheet.mount.has ? cart.horse : 0 };
  const spentCents = sdsCartCents(currentCart);
  /** Só aceita a compra se couber nos $150; senão avisa na hora. */
  const changeCart = (next: Partial<SdsCart>) => {
    const after = { ...currentCart, ...next };
    if (!sdsCartChangeAllowed(currentCart, after)) {
      setShopError(
        `Não dá: o total ficaria ${money(sdsCartCents(after))}, acima dos $150. Tire algo antes.`,
      );
      return;
    }
    setShopError(null);
    setCart({ ...cart, ...next });
  };
  const finalSheet = sdsApplyCart(sheet, currentCart, backgroundPoints);
  const derived = sdsDerived(finalSheet, backgroundPoints);
  const issues = creationIssues(finalSheet, { backgroundPoints });

  const setAttribute = (key: (typeof SDS_ATTRIBUTES)[number], value: number) => {
    const attributes = { ...sheet.attributes, [key]: value };
    // Físico manda nos PV: rolagens além dos pontos saem.
    const hpRolls = sheet.hpRolls.slice(0, attributes.fisico);
    const next = { ...sheet, attributes, hpRolls };
    setSheet({ ...next, hp: sdsDerived(next, backgroundPoints).hpMax });
  };
  const rollHp = () => {
    const hpRolls = [...sheet.hpRolls, hpRollFromD6(defaultRandom(6))];
    const next = { ...sheet, hpRolls };
    setSheet({ ...next, hp: sdsDerived(next, backgroundPoints).hpMax });
  };
  const toggleAbility = (key: string) => {
    const chosen = sheet.abilities.some((entry) => entry.key === key);
    setSheet({
      ...sheet,
      abilities: chosen
        ? sheet.abilities.filter((entry) => entry.key !== key)
        : [...sheet.abilities, { key, maneuver: '', notes: '' }],
    });
  };
  const rollTorment = () => {
    const column = defaultRandom(6);
    const row = defaultRandom(6);
    setSheet({
      ...sheet,
      torment: { ...sheet.torment, column, row, text: tormentText(column, row) },
    });
  };

  const pending = pendingItems('som-das-seis', {
    issues,
    nameMissing: !name.trim() && 'Dê um nome à personagem.',
    answersMissing: !answersComplete(questions, answers),
  });

  const submit = async () => {
    setBusy(true);
    try {
      const id = await createCharacter(getSupabase(), {
        name: name.trim(),
        systemId: 'som-das-seis',
        campaignId: campaign?.id ?? null,
        sheet: finalSheet,
        resources: sdsDefaultResources(finalSheet),
        ...(campaign ? { answers: answersFor(questions, answers) } : {}),
      });
      if (photo) {
        // Mesmo caminho do retrato da ficha: pasta do personagem no armazenamento privado.
        const client = getSupabase();
        try {
          const path = await uploadCharacterImage(
            client,
            id,
            photo.bytes,
            photo.mimeType,
            photo.extension,
            'retrato',
          );
          await setCharacterPortrait(client, id, path).catch(async (cause) => {
            await client.storage.from(CAMPAIGN_MEDIA_BUCKET).remove([path]);
            throw cause;
          });
        } catch {
          toast({
            tone: 'warning',
            title: 'A foto não foi enviada',
            description: 'A personagem foi criada; envie a foto de novo na ficha.',
          });
        }
      }
      toast({ tone: 'success', title: 'Personagem criada' });
      router.replace(`/personagem/${id}`);
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'Não foi possível criar',
        description: failureMessage(error),
      });
    } finally {
      setBusy(false);
    }
  };

  const stepper = (value: number, onChange: (next: number) => void, max: number, min = 0) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Button
        label="−"
        compact
        variant="ghost"
        disabled={value <= min}
        onPress={() => onChange(value - 1)}
      />
      <AppText variant="number">{value}</AppText>
      <Button
        label="+"
        compact
        variant="ghost"
        disabled={value >= max}
        onPress={() => onChange(value + 1)}
      />
    </View>
  );

  return (
    <StepScrollView>
      <AppText variant="eyebrow">
        {campaign ? `Campanha: ${campaign.name}` : 'Ficha pessoal · O Som das Seis'}
      </AppText>
      <AppText variant="title">Nova personagem</AppText>
      <AppText variant="small">
        Todas começam com 6 PV, Defesa 5, Iniciativa 1, 1 ação em combate e $150 no bolso.
      </AppText>
      {Object.values(SDS_TERMS).map((term) => (
        <AppText key={term} variant="small">
          • {term}
        </AppText>
      ))}
      <Step name="nome">
        <Card>
          <Field label="Nome" value={name} onChangeText={setName} maxLength={80} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}>
            {photo ? (
              <Image
                source={{ uri: photo.uri }}
                accessibilityLabel="Prévia da foto da personagem"
                style={{ width: 64, height: 64, borderRadius: 32 }}
              />
            ) : null}
            <View style={{ flex: 1, gap: spacing[1] }}>
              <Button
                compact
                variant="secondary"
                label={photo ? 'Trocar foto' : 'Escolher foto (opcional)'}
                onPress={() =>
                  void pickImage('portrait').then((picked) => {
                    if (!picked) return;
                    if (picked.ok) {
                      setPhoto(picked);
                      setPhotoError(null);
                    } else setPhotoError(picked.message);
                  })
                }
              />
              {photo ? (
                <Button compact variant="ghost" label="Tirar foto" onPress={() => setPhoto(null)} />
              ) : null}
              <AppText variant="small">
                {photoError ??
                  'Aparece na ficha, na lista e na mesa. Dá para trocar depois, na ficha. A foto do cavalo vai na aba Montaria e bolsa.'}
              </AppText>
            </View>
          </View>
        </Card>
      </Step>

      <Step name="atributos">
        <Card>
          <AppText variant="heading">
            Atributos · {derived.attributeSpent}/{SDS_CREATION_ATTRIBUTE_POINTS}
          </AppText>
          {SDS_ATTRIBUTES.map((key) => (
            <View key={key} style={{ gap: 2 }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <AppText>{sdsAttributeLabels[key]}</AppText>
                {stepper(
                  sheet.attributes[key],
                  (value) => setAttribute(key, value),
                  Math.min(
                    SDS_MAX_SCORE,
                    sheet.attributes[key] +
                      Math.max(0, SDS_CREATION_ATTRIBUTE_POINTS - derived.attributeSpent),
                  ),
                )}
              </View>
              <AppText variant="small">{sdsAttributeHints[key]}</AppText>
            </View>
          ))}
        </Card>
      </Step>

      <Step name="pv">
        <Card>
          <AppText variant="heading">Pontos de Vida · {derived.hpMax}</AppText>
          <AppText variant="muted">
            6 + 1d6+2 por ponto de Físico. Rolagens: {sheet.hpRolls.join(', ') || 'nenhuma'}.
          </AppText>
          {derived.missingHpRolls > 0 ? (
            <Button label={`Rolar 1d6+2 (faltam ${derived.missingHpRolls})`} onPress={rollHp} />
          ) : null}
        </Card>
      </Step>

      <Step name="antecedentes">
        <Card>
          <AppText variant="heading">
            Antecedentes · {derived.backgroundSpent}/{derived.backgroundBudget}
          </AppText>
          <AppText variant="small">
            {backgroundPoints} + Intelecto; no 1º nível, no máximo {SDS_MAX_BACKGROUND_AT_LEVEL_1}{' '}
            em cada.
          </AppText>
          {SDS_BACKGROUNDS.map((key) => (
            <View
              key={key}
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <AppText>{sdsBackgroundLabels[key]}</AppText>
              {stepper(
                sheet.backgrounds[key],
                (value) =>
                  setSheet({ ...sheet, backgrounds: { ...sheet.backgrounds, [key]: value } }),
                derived.backgroundSpent >= derived.backgroundBudget
                  ? sheet.backgrounds[key]
                  : SDS_MAX_BACKGROUND_AT_LEVEL_1,
              )}
            </View>
          ))}
        </Card>
      </Step>

      <Step name="habilidades">
        <Card>
          <AppText variant="heading">
            Habilidades · {sheet.abilities.length}/{SDS_CREATION_ABILITIES}
          </AppText>
          {SDS_ABILITIES.map((ability) => {
            const entry = sheet.abilities.find((item) => item.key === ability.key);
            const full = sheet.abilities.length >= SDS_CREATION_ABILITIES;
            return (
              <View key={ability.key} style={{ gap: 4 }}>
                <Chip
                  role="checkbox"
                  label={ability.name}
                  selected={Boolean(entry)}
                  disabled={!entry && full}
                  onPress={() => toggleAbility(ability.key)}
                />
                {/* A descrição aparece antes de escolher, como no site. */}
                <AppText variant="small">{ability.summary}</AppText>
                {entry && ability.repeatable ? (
                  <View style={{ gap: 6 }}>
                    <AppText variant="small">Escolha a manobra:</AppText>
                    {SDS_MANEUVERS.map((maneuver) => (
                      <View key={maneuver.key} style={{ gap: 2 }}>
                        <Chip
                          label={maneuver.name}
                          selected={entry.maneuver === maneuver.key}
                          onPress={() =>
                            setSheet({
                              ...sheet,
                              abilities: sheet.abilities.map((item) =>
                                item.key === ability.key
                                  ? { ...item, maneuver: maneuver.key }
                                  : item,
                              ),
                            })
                          }
                        />
                        <AppText variant="small">{maneuver.text}</AppText>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </Card>
      </Step>

      <Step name="tormento">
        <Card>
          <AppText variant="heading">Tormento</AppText>
          <AppText>{sheet.torment.text || 'Ainda sem Tormento.'}</AppText>
          <Button label="Sortear (d6 × d6)" variant="secondary" onPress={rollTorment} />
          <Field
            label="Ou escreva o seu"
            value={sheet.torment.text}
            maxLength={300}
            onChangeText={(text) => setSheet({ ...sheet, torment: { ...sheet.torment, text } })}
          />
        </Card>
      </Step>

      <Step name="equipamento">
        <Card>
          <AppText variant="heading">
            Equipamento · sobra {money(SDS_START_MONEY_CENTS - spentCents)} de $150
          </AppText>
          <AppText variant="small">
            Gaste os $150 iniciais aqui ou guarde. O que sobrar vira dinheiro na ficha.
          </AppText>
          {shopError ? (
            <AppText style={{ color: colors.danger }} accessibilityLiveRegion="polite">
              {shopError}
            </AppText>
          ) : null}
          <AppText variant="eyebrow">Armas</AppText>
          {SDS_WEAPONS.map((weapon) => (
            <View key={weapon.key} style={{ gap: 2 }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <AppText style={{ flex: 1 }}>
                  {weapon.name} · ${weapon.price}
                </AppText>
                {stepper(
                  cart.weapons[weapon.key] ?? 0,
                  (value) => changeCart({ weapons: { ...cart.weapons, [weapon.key]: value } }),
                  9,
                )}
              </View>
              <AppText variant="small">
                Dano {weapon.damage}
                {weapon.farDamage ? ` perto / ${weapon.farDamage} longe` : ''}
                {weapon.area ? ' / área' : ''} ·{' '}
                {weapon.ammoText ?? (weapon.ammo ? `${weapon.ammo} balas` : 'sem munição')} ·
                recarga{' '}
                {weapon.reload === 'turn'
                  ? '1 turno'
                  : weapon.reload
                    ? `${weapon.reload} ações`
                    : '—'}
                {weapon.notes ? ` (${weapon.notes})` : ''}
              </AppText>
            </View>
          ))}
          <AppText variant="eyebrow">Loja</AppText>
          <Segmented
            value={shopTab}
            options={SHOP_CATEGORIES.map((category) => ({
              value: category,
              label: sdsShopCategoryLabels[category].split(' (')[0]!,
            }))}
            onChange={setShopTab}
            accessibilityLabel="Seções da loja"
          />
          {SDS_SHOP.filter((item) => item.category === shopTab).map((item) => (
            <View key={item.name} style={{ gap: 2 }}>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <AppText style={{ flex: 1 }}>
                  {item.name} ·{' '}
                  {item.price !== null ? money(Math.round(item.price * 100)) : item.priceText}
                </AppText>
                {item.price !== null ? (
                  stepper(
                    cart.items[item.name] ?? 0,
                    (value) => changeCart({ items: { ...cart.items, [item.name]: value } }),
                    20,
                  )
                ) : (
                  <AppText variant="small">combine com a Juíza</AppText>
                )}
              </View>
              {item.effect ? <AppText variant="small">{item.effect}</AppText> : null}
            </View>
          ))}
        </Card>
      </Step>

      <Step name="montaria">
        <Card>
          <CheckRow
            label="Montaria (opcional)"
            checked={sheet.mount.has}
            onChange={(has) => setSheet({ ...sheet, mount: { ...sheet.mount, has } })}
          />
          {sheet.mount.has ? (
            <>
              <AppText variant="small">
                A foto do cavalo você envia depois de criar, na ficha, aba Montaria e bolsa.
              </AppText>
              <Field
                label="Nome (Fidelidade 1: ele sabe quando você fala com ele)"
                value={sheet.mount.name}
                maxLength={80}
                onChangeText={(mountName) =>
                  setSheet({ ...sheet, mount: { ...sheet.mount, name: mountName } })
                }
              />
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <AppText style={{ flex: 1 }}>Preço pago ($10 a $500, combine com a Juíza)</AppText>
                {stepper(cart.horse, (value) => changeCart({ horse: value }), 500)}
              </View>
              <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                {[10, 50, 100].map((step) => (
                  <Button
                    key={step}
                    compact
                    variant="ghost"
                    label={`+$${step}`}
                    onPress={() => changeCart({ horse: Math.min(500, cart.horse + step) })}
                  />
                ))}
                <Button
                  compact
                  variant="ghost"
                  label="Zerar"
                  onPress={() => changeCart({ horse: 0 })}
                />
              </View>
              <AppText>
                Distribua {SDS_MOUNT_POINTS} pontos ({sheet.mount.potencia + sheet.mount.vigor}/
                {SDS_MOUNT_POINTS})
              </AppText>
              {(['potencia', 'vigor'] as const).map((key) => (
                <View
                  key={key}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <AppText>{key === 'potencia' ? 'Potência' : 'Vigor'}</AppText>
                  {stepper(
                    sheet.mount[key],
                    (value) => {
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
                    },
                    3,
                  )}
                </View>
              ))}
              <AppText variant="small">
                Vida (1d6+6 por Vigor):{' '}
                {sheet.mount.lifeRolls.length
                  ? `${sheet.mount.lifeRolls.join(' + ')} = ${sheet.mount.lifeRolls.reduce((a, b) => a + b, 0)}`
                  : '—'}{' '}
                · Defesa {5 + sheet.mount.vigor} · Dano {6 + sheet.mount.potencia}
              </AppText>
              {sheet.mount.vigor > 0 ? (
                <Button
                  compact
                  variant="secondary"
                  label="Rolar vida"
                  onPress={() =>
                    setSheet({
                      ...sheet,
                      mount: {
                        ...sheet.mount,
                        lifeRolls: Array.from({ length: sheet.mount.vigor }, () =>
                          mountLifeRollFromD6(defaultRandom(6)),
                        ),
                      },
                    })
                  }
                />
              ) : null}
              <AppText variant="small">Regra da casa: {SDS_HOUSE_RULES.mount}</AppText>
            </>
          ) : null}
        </Card>
      </Step>

      <Step name="perguntas">
        <CreationAnswersCard questions={questions} values={answers} onChange={setAnswers} />
      </Step>
      <PendingList title="Falta para criar" items={pending} />
      <Button
        label="Criar personagem"
        loading={busy}
        disabled={pending.length > 0}
        onPress={() => void submit()}
      />
    </StepScrollView>
  );
}
