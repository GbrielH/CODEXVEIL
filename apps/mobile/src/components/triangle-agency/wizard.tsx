import { createCharacter } from '@codexveil/database';
import {
  TRIANGLE_ANOMALIES,
  TRIANGLE_COMPETENCIES,
  TRIANGLE_QUALITIES,
  TRIANGLE_REALITIES,
  TRIANGLE_TERMS,
  creationIssues,
  createDefaultTriangleAgencySheet,
  triangleAgencyDefaultResources,
  triangleAnomalyHelp,
  triangleCompetencyHelp,
  triangleQualityHelp,
  triangleQualityLabels,
  triangleRealityHelp,
  type TriangleAgencySheet,
} from '@codexveil/rpg-systems/triangle-agency';
import { pendingItems } from '@codexveil/rpg-systems';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  CreationAnswersCard,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import { PendingList, Step, StepScrollView } from '@/components/characters/pending-steps';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/controls';
import { Field } from '@/components/ui/field';
import { AppText, Card } from '@/components/ui/primitives';
import { useToast } from '@/components/ui/toast';
import { failureMessage } from '@/lib/errors';
import { getSupabase } from '@/lib/supabase';
import { spacing } from '@/lib/theme';

export function TriangleAgencyMobileWizard({
  campaign,
}: {
  campaign: { id: string; name: string; questions: readonly string[] } | null;
}) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [sheet, setSheet] = useState<TriangleAgencySheet>(() => {
    const base = createDefaultTriangleAgencySheet();
    return {
      ...base,
      anomalousAbilities: TRIANGLE_QUALITIES.slice(0, 3).map((quality) => ({
        name: '',
        quality,
        notes: '',
      })),
      relationships: [1, 2, 3].map(() => ({ name: '', description: '', connection: 0, bonus: '' })),
    };
  });
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const questions = campaign?.questions ?? [];
  // Linhas sem nome não entram na ficha e contam como faltando (sem isso a ficha seria gravada
  // com nomes vazios e depois não abriria).
  const clean: TriangleAgencySheet = {
    ...sheet,
    anomalousAbilities: sheet.anomalousAbilities.filter((entry) => entry.name.trim()),
    relationships: sheet.relationships.filter((entry) => entry.name.trim()),
  };
  const issues = creationIssues(clean);
  const pending = pendingItems('triangle-agency', {
    issues,
    nameMissing: !name.trim() && 'Dê um nome ao Agente.',
    answersMissing: !answersComplete(questions, answers),
  });

  const submit = async () => {
    setBusy(true);
    try {
      const id = await createCharacter(getSupabase(), {
        name: name.trim(),
        systemId: 'triangle-agency',
        campaignId: campaign?.id ?? null,
        sheet: clean,
        resources: triangleAgencyDefaultResources(clean),
        ...(campaign ? { answers: answersFor(questions, answers) } : {}),
      });
      toast({ tone: 'success', title: 'Agente integrado' });
      router.replace(`/personagem/${id}`);
    } catch (error) {
      toast({
        tone: 'danger',
        title: 'Não foi possível integrar',
        description: failureMessage(error),
      });
    } finally {
      setBusy(false);
    }
  };
  const choose = (field: 'anomaly' | 'reality' | 'competency', value: string) =>
    setSheet({
      ...sheet,
      arc: {
        ...sheet.arc,
        [field]: value,
        ...(field === 'competency' ? { competencyTitle: value } : {}),
      },
    });
  return (
    <StepScrollView>
      <AppText variant="eyebrow">
        {campaign ? `Campanha: ${campaign.name}` : 'Ficha pessoal · Triangle Agency'}
      </AppText>
      <AppText variant="title">Integração do Agente</AppText>
      <AppText variant="muted">{TRIANGLE_TERMS.arc}</AppText>
      <Step name="nome">
        <Card>
          <Field label="Nome do Agente" value={name} onChangeText={setName} maxLength={80} />
          <Field
            label="Pronomes"
            value={sheet.identity.pronouns}
            onChangeText={(pronouns) =>
              setSheet({ ...sheet, identity: { ...sheet.identity, pronouns } })
            }
          />
        </Card>
      </Step>
      {(
        [
          [
            'Anomalia',
            'anomalia',
            'anomaly',
            TRIANGLE_ANOMALIES,
            triangleAnomalyHelp,
            TRIANGLE_TERMS.anomaly,
          ],
          [
            'Realidade',
            'realidade',
            'reality',
            TRIANGLE_REALITIES,
            triangleRealityHelp,
            TRIANGLE_TERMS.reality,
          ],
          [
            'Competência',
            'competencia',
            'competency',
            TRIANGLE_COMPETENCIES,
            triangleCompetencyHelp,
            TRIANGLE_TERMS.competency,
          ],
        ] as const
      ).map(([label, step, field, values, help, intro]) => (
        <Step key={field} name={step}>
          <Card>
            <AppText variant="heading">{label}</AppText>
            <AppText variant="small">{intro}</AppText>
            {/* A descrição de cada opção aparece antes de escolher, como no site. */}
            {values.map((value) => (
              <View key={value} style={{ gap: 2 }}>
                <Chip
                  label={value}
                  selected={sheet.arc[field] === value}
                  onPress={() => choose(field, value)}
                />
                <AppText variant="small">{(help as Record<string, string>)[value]}</AppText>
              </View>
            ))}
          </Card>
        </Step>
      ))}
      <Step name="habilidades">
        <Card>
          <AppText variant="heading">3 Habilidades Anômalas</AppText>
          <AppText variant="muted">Obrigatório: dê nome às 3.</AppText>
          {sheet.anomalousAbilities.map((ability, index) => (
            <View key={index} style={{ gap: spacing[2] }}>
              <Field
                label={`Habilidade ${index + 1}`}
                value={ability.name}
                onChangeText={(value) =>
                  setSheet({
                    ...sheet,
                    anomalousAbilities: sheet.anomalousAbilities.map((item, position) =>
                      position === index ? { ...item, name: value } : item,
                    ),
                  })
                }
              />
              <AppText variant="small">Qualidade</AppText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {TRIANGLE_QUALITIES.map((quality) => (
                  <Chip
                    key={quality}
                    label={triangleQualityLabels[quality]}
                    selected={ability.quality === quality}
                    onPress={() =>
                      setSheet({
                        ...sheet,
                        anomalousAbilities: sheet.anomalousAbilities.map((item, position) =>
                          position === index ? { ...item, quality } : item,
                        ),
                      })
                    }
                  />
                ))}
              </View>
            </View>
          ))}
        </Card>
      </Step>
      <Step name="garantias">
        <Card>
          <AppText variant="heading">Garantias de Qualidade · 9 em 3 Qualidades</AppText>
          <AppText variant="small">
            {TRIANGLE_TERMS.gq} {TRIANGLE_TERMS.quality}
          </AppText>
          {TRIANGLE_QUALITIES.map((quality) => {
            const value = sheet.qualityAssurances.maximum[quality];
            return (
              <View
                key={quality}
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <View style={{ flex: 1 }}>
                  <AppText>{triangleQualityLabels[quality]}</AppText>
                  <AppText variant="small">{triangleQualityHelp[quality]}</AppText>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Button
                    label="−"
                    compact
                    variant="ghost"
                    disabled={value <= 0}
                    onPress={() =>
                      setSheet({
                        ...sheet,
                        qualityAssurances: {
                          maximum: { ...sheet.qualityAssurances.maximum, [quality]: value - 1 },
                          current: { ...sheet.qualityAssurances.current, [quality]: value - 1 },
                        },
                      })
                    }
                  />
                  <AppText variant="number">{value}</AppText>
                  <Button
                    label="+"
                    compact
                    variant="ghost"
                    disabled={value >= 9}
                    onPress={() =>
                      setSheet({
                        ...sheet,
                        qualityAssurances: {
                          maximum: { ...sheet.qualityAssurances.maximum, [quality]: value + 1 },
                          current: { ...sheet.qualityAssurances.current, [quality]: value + 1 },
                        },
                      })
                    }
                  />
                </View>
              </View>
            );
          })}
        </Card>
      </Step>
      <Step name="relacionamentos">
        <Card>
          <AppText variant="heading">3 Relacionamentos</AppText>
          <AppText variant="muted">
            Obrigatório: dê nome aos 3. A descrição pode ficar para depois.
          </AppText>
          {sheet.relationships.map((relationship, index) => (
            <Field
              key={index}
              label={`Relacionamento ${index + 1}`}
              value={relationship.name}
              onChangeText={(value) =>
                setSheet({
                  ...sheet,
                  relationships: sheet.relationships.map((item, position) =>
                    position === index ? { ...item, name: value } : item,
                  ),
                })
              }
            />
          ))}
        </Card>
      </Step>
      <Card>
        <Field
          label="Como entrou em contato com a Anomalia?"
          multiline
          value={sheet.identity.anomalyContact}
          onChangeText={(anomalyContact) =>
            setSheet({ ...sheet, identity: { ...sheet.identity, anomalyContact } })
          }
        />
        <Field
          label="Como a Agência encontrou o Agente?"
          multiline
          value={sheet.identity.agencyContact}
          onChangeText={(agencyContact) =>
            setSheet({ ...sheet, identity: { ...sheet.identity, agencyContact } })
          }
        />
      </Card>
      <Step name="perguntas">
        <CreationAnswersCard questions={questions} values={answers} onChange={setAnswers} />
      </Step>
      <PendingList title="Falta para criar" items={pending} />
      <Button
        label="Concluir integração"
        loading={busy}
        disabled={pending.length > 0}
        onPress={() => void submit()}
      />
    </StepScrollView>
  );
}
