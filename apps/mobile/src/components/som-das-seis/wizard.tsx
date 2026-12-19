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
  SDS_MANEUVERS,
  SDS_MAX_BACKGROUND_AT_LEVEL_1,
  SDS_MAX_SCORE,
  createDefaultSdsSheet,
  creationIssues,
  defaultRandom,
  hpRollFromD6,
  sdsAttributeHints,
  sdsAttributeLabels,
  sdsBackgroundLabels,
  sdsDefaultResources,
  sdsDerived,
  tormentText,
  type SdsSheet,
} from '@codexveil/rpg-systems/som-das-seis';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, View } from 'react-native';
import {
  CreationAnswersCard,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { pickImage, type PickedImage } from '@/lib/images';
import { getSupabase } from '@/lib/supabase';
import { colors, spacing } from '@/lib/theme';

/**
 * Criação de personagem de O Som das Seis no app: atributos, PV (1d6+2 por Físico), Antecedentes,
 * 2 habilidades e o Tormento. Compras, montaria e armas ficam para a ficha (site ou app); o
 * dinheiro inicial ($150) entra intacto.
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
  const questions = campaign?.questions ?? [];
  const derived = sdsDerived(sheet, backgroundPoints);
  const issues = creationIssues(sheet, { backgroundPoints });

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

  const submit = async () => {
    setBusy(true);
    try {
      const id = await createCharacter(getSupabase(), {
        name: name.trim(),
        systemId: 'som-das-seis',
        campaignId: campaign?.id ?? null,
        sheet,
        resources: sdsDefaultResources(sheet),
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
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.canvas }}
      contentContainerStyle={{ padding: spacing[4], gap: spacing[4] }}
    >
      <AppText variant="eyebrow">
        {campaign ? `Campanha: ${campaign.name}` : 'Ficha pessoal · O Som das Seis'}
      </AppText>
      <AppText variant="title">Nova personagem</AppText>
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

      <Card>
        <AppText variant="heading">Pontos de Vida · {derived.hpMax}</AppText>
        <AppText variant="muted">
          6 + 1d6+2 por ponto de Físico. Rolagens: {sheet.hpRolls.join(', ') || 'nenhuma'}.
        </AppText>
        {derived.missingHpRolls > 0 ? (
          <Button label={`Rolar 1d6+2 (faltam ${derived.missingHpRolls})`} onPress={rollHp} />
        ) : null}
      </Card>

      <Card>
        <AppText variant="heading">
          Antecedentes · {derived.backgroundSpent}/{derived.backgroundBudget}
        </AppText>
        <AppText variant="small">
          {backgroundPoints} + Intelecto; no 1º nível, no máximo {SDS_MAX_BACKGROUND_AT_LEVEL_1} em
          cada.
        </AppText>
        {SDS_BACKGROUNDS.map((key) => (
          <View
            key={key}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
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
              {entry ? <AppText variant="small">{ability.summary}</AppText> : null}
              {entry && ability.repeatable ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {SDS_MANEUVERS.map((maneuver) => (
                    <Chip
                      key={maneuver.key}
                      label={maneuver.name}
                      selected={entry.maneuver === maneuver.key}
                      onPress={() =>
                        setSheet({
                          ...sheet,
                          abilities: sheet.abilities.map((item) =>
                            item.key === ability.key ? { ...item, maneuver: maneuver.key } : item,
                          ),
                        })
                      }
                    />
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}
      </Card>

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

      <Card>
        <AppText variant="muted">
          Dinheiro inicial: $150. Compras, armas e montaria você faz depois, na ficha.
        </AppText>
      </Card>

      <CreationAnswersCard questions={questions} values={answers} onChange={setAnswers} />
      {issues.map((issue) => (
        <AppText key={issue} style={{ color: colors.danger }}>
          • {issue}
        </AppText>
      ))}
      <Button
        label="Criar personagem"
        loading={busy}
        disabled={!name.trim() || issues.length > 0 || !answersComplete(questions, answers)}
        onPress={() => void submit()}
      />
    </ScrollView>
  );
}
