'use client';

import { dropBlankRelationships } from '@/lib/sheet-errors';
import {
  TRIANGLE_ANOMALIES,
  TRIANGLE_COMPETENCIES,
  TRIANGLE_QUALITIES,
  TRIANGLE_REALITIES,
  TRIANGLE_TERMS,
  creationIssues,
  createDefaultTriangleAgencySheet,
  triangleAnomalyHelp,
  triangleCompetencyHelp,
  triangleQualityHelp,
  triangleQualityLabels,
  triangleRealityHelp,
  type TriangleAgencySheet,
} from '@codexveil/rpg-systems/triangle-agency';
import { pendingItems } from '@codexveil/rpg-systems';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { createTriangleAgencyCharacterAction } from '@/app/(app)/personagens/actions-triangle-agency';
import {
  CreationAnswersFields,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import { CreationMap } from '@/components/characters/creation-map';
import { PendingList } from '@/components/characters/pending-list';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectField, TextareaField, TextField } from '@/components/ui/field';
import { characterPath } from '@/lib/routes';

interface CampaignInfo {
  id: string;
  name: string;
  questions: readonly string[];
}

export function TriangleAgencyCreationWizard({ campaign }: { campaign: CampaignInfo | null }) {
  const router = useRouter();
  const query = useSearchParams();
  const npcCampaignId = query.get('npc');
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
  const [error, setError] = useState<string | null>(null);
  const questions = campaign?.questions ?? [];
  // Linhas em branco não contam: o servidor as descarta antes de conferir Relacionamentos e Habilidades.
  const issues = creationIssues(dropBlankRelationships(sheet));
  const pending = pendingItems('triangle-agency', {
    issues,
    nameMissing: !name.trim() && 'Dê um nome ao Agente.',
    answersMissing: !answersComplete(questions, answers),
  });
  const gqTotal = Object.values(sheet.qualityAssurances.maximum).reduce(
    (sum, value) => sum + value,
    0,
  );

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await createTriangleAgencyCharacterAction({
      npcCampaignId,
      npcKind: query.get('tipo') === 'inimigo' ? 'monster' : 'npc',
      campaignId: campaign?.id ?? null,
      name,
      sheet,
      answers: answersFor(questions, answers),
    });
    setBusy(false);
    if (!result.ok) return setError(result.message);
    router.push(
      (npcCampaignId
        ? `/campanhas/${npcCampaignId}/biblioteca`
        : `${characterPath(result.characterId)}?aviso=personagem-criado`) as Route,
    );
  };

  return (
    <div className="flex flex-col gap-7">
      <header>
        <p className="eyebrow">Integração da Agência</p>
        <h2 className="mt-1 text-2xl">Construa o ARC do Agente</h2>
        <p className="mt-2 text-sm text-fg-secondary">{TRIANGLE_TERMS.arc}</p>
        <p className="mt-1 text-xs text-fg-muted">
          Siga os 5 passos na ordem. Embaixo de cada campo está o que a escolha faz no jogo.
        </p>
      </header>
      <CreationMap
        pending={pending}
        steps={[
          { label: 'Quem é o Agente', ids: ['nome', 'anomalia', 'realidade', 'competencia'] },
          { label: 'Habilidades Anômalas', ids: ['habilidades'] },
          { label: 'Garantias de Qualidade', ids: ['garantias'] },
          { label: 'Relacionamentos', ids: ['relacionamentos'] },
          { label: 'História', ids: ['historia', 'perguntas'] },
        ]}
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <h3 className="font-display text-xl">1. Quem é o Agente</h3>
          <p className="text-sm text-fg-muted">
            O ARC é a soma de Anomalia (o poder estranho), Realidade (a vida fora do trabalho) e
            Competência (a função na Agência).
          </p>
        </div>
        <div id="etapa-nome" className="scroll-mt-24">
          <TextField
            id="triangle-name"
            label="Nome do Agente"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={80}
            required
          />
        </div>
        <TextField
          id="triangle-pronouns"
          label="Pronomes"
          value={sheet.identity.pronouns}
          onChange={(event) =>
            setSheet({ ...sheet, identity: { ...sheet.identity, pronouns: event.target.value } })
          }
          maxLength={80}
        />
        <div id="etapa-anomalia" className="scroll-mt-24">
          <SelectField
            id="triangle-anomaly"
            label="Anomalia"
            hint={
              triangleAnomalyHelp[sheet.arc.anomaly as keyof typeof triangleAnomalyHelp] ??
              TRIANGLE_TERMS.anomaly
            }
            value={sheet.arc.anomaly}
            onChange={(event) =>
              setSheet({ ...sheet, arc: { ...sheet.arc, anomaly: event.target.value } })
            }
          >
            <option value="">Selecione</option>
            {TRIANGLE_ANOMALIES.map((value) => (
              <option key={value} value={value}>
                {value}: {triangleAnomalyHelp[value]}
              </option>
            ))}
          </SelectField>
        </div>
        <div id="etapa-realidade" className="scroll-mt-24">
          <SelectField
            id="triangle-reality"
            label="Realidade"
            hint={
              triangleRealityHelp[sheet.arc.reality as keyof typeof triangleRealityHelp] ??
              TRIANGLE_TERMS.reality
            }
            value={sheet.arc.reality}
            onChange={(event) =>
              setSheet({ ...sheet, arc: { ...sheet.arc, reality: event.target.value } })
            }
          >
            <option value="">Selecione</option>
            {TRIANGLE_REALITIES.map((value) => (
              <option key={value} value={value}>
                {value}: {triangleRealityHelp[value]}
              </option>
            ))}
          </SelectField>
        </div>
        <div id="etapa-competencia" className="scroll-mt-24">
          <SelectField
            id="triangle-competency"
            label="Competência"
            hint={
              triangleCompetencyHelp[sheet.arc.competency as keyof typeof triangleCompetencyHelp] ??
              TRIANGLE_TERMS.competency
            }
            value={sheet.arc.competency}
            onChange={(event) =>
              setSheet({
                ...sheet,
                arc: {
                  ...sheet.arc,
                  competency: event.target.value,
                  competencyTitle: event.target.value,
                },
              })
            }
          >
            <option value="">Selecione</option>
            {TRIANGLE_COMPETENCIES.map((value) => (
              <option key={value} value={value}>
                {value}: {triangleCompetencyHelp[value]}
              </option>
            ))}
          </SelectField>
        </div>
        <TextField
          id="triangle-salary"
          label="Salário anual"
          value={sheet.identity.annualSalary}
          onChange={(event) =>
            setSheet({
              ...sheet,
              identity: { ...sheet.identity, annualSalary: event.target.value },
            })
          }
          maxLength={120}
        />
      </section>

      <section
        id="etapa-habilidades"
        className="scroll-mt-24 flex flex-col gap-4 border-t border-line pt-5"
      >
        <h3 className="font-display text-xl">2. Habilidades Anômalas</h3>
        <p className="text-sm text-fg-muted">Três coisas impossíveis que a sua Anomalia permite. Dê um nome a cada uma e diga qual Qualidade ela usa nos testes.</p>
        {sheet.anomalousAbilities.map((ability, index) => (
          <div
            key={index}
            className="grid grid-cols-1 gap-3 rounded-md border border-line p-4 sm:grid-cols-[1fr_14rem]"
          >
            <TextField
              id={`triangle-ability-${index}`}
              label={`Habilidade ${index + 1}`}
              required
              value={ability.name}
              onChange={(event) =>
                setSheet({
                  ...sheet,
                  anomalousAbilities: sheet.anomalousAbilities.map((item, position) =>
                    position === index ? { ...item, name: event.target.value } : item,
                  ),
                })
              }
            />
            <SelectField
              id={`triangle-ability-quality-${index}`}
              label="Qualidade"
              value={ability.quality}
              onChange={(event) =>
                setSheet({
                  ...sheet,
                  anomalousAbilities: sheet.anomalousAbilities.map((item, position) =>
                    position === index
                      ? { ...item, quality: event.target.value as typeof item.quality }
                      : item,
                  ),
                })
              }
            >
              {TRIANGLE_QUALITIES.map((quality) => (
                <option key={quality} value={quality}>
                  {triangleQualityLabels[quality]}: {triangleQualityHelp[quality]}
                </option>
              ))}
            </SelectField>
          </div>
        ))}
      </section>

      <section
        id="etapa-garantias"
        className="scroll-mt-24 flex flex-col gap-4 border-t border-line pt-5"
      >
        <div>
          <h3 className="font-display text-xl">3. Garantias de Qualidade</h3>
          <p className="text-sm text-fg-muted">
            Distribua 9 GQs entre exatamente 3 Qualidades. Total: {gqTotal}/9.
          </p>
          <p className="mt-1 text-xs text-fg-muted">
            {TRIANGLE_TERMS.gq} {TRIANGLE_TERMS.quality}
          </p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {TRIANGLE_QUALITIES.map((quality) => (
            <SelectField
              id={`triangle-gq-${quality}`}
              key={quality}
              label={triangleQualityLabels[quality]}
              hint={triangleQualityHelp[quality]}
              value={String(sheet.qualityAssurances.maximum[quality])}
              onChange={(event) => {
                const value = Number(event.target.value);
                setSheet({
                  ...sheet,
                  qualityAssurances: {
                    maximum: { ...sheet.qualityAssurances.maximum, [quality]: value },
                    current: { ...sheet.qualityAssurances.current, [quality]: value },
                  },
                });
              }}
            >
              {Array.from({ length: 10 }, (_, value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </SelectField>
          ))}
        </div>
      </section>

      <section
        id="etapa-relacionamentos"
        className="scroll-mt-24 flex flex-col gap-4 border-t border-line pt-5"
      >
        <h3 className="font-display text-xl">4. Relacionamentos</h3>
        <p className="text-sm text-fg-muted">
          Três pessoas importantes na vida do Agente. O nome é obrigatório; a descrição pode ficar para depois.
        </p>
        {sheet.relationships.map((relationship, index) => (
          <div key={index} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField
              id={`triangle-relationship-${index}`}
              label={`Relacionamento ${index + 1}`}
              required
              value={relationship.name}
              onChange={(event) =>
                setSheet({
                  ...sheet,
                  relationships: sheet.relationships.map((item, position) =>
                    position === index ? { ...item, name: event.target.value } : item,
                  ),
                })
              }
            />
            <TextField
              id={`triangle-relationship-description-${index}`}
              label="Quem é / vínculo"
              value={relationship.description}
              onChange={(event) =>
                setSheet({
                  ...sheet,
                  relationships: sheet.relationships.map((item, position) =>
                    position === index ? { ...item, description: event.target.value } : item,
                  ),
                })
              }
            />
          </div>
        ))}
      </section>

      <section
        id="etapa-historia"
        className="grid grid-cols-1 scroll-mt-24 gap-4 border-t border-line pt-5 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <h3 className="font-display text-xl">5. História</h3>
          <p className="text-sm text-fg-muted">Opcional: dá para escrever depois, na ficha.</p>
        </div>
        <TextareaField
          id="triangle-anomaly-contact"
          label="Como entrou em contato com a Anomalia?"
          value={sheet.identity.anomalyContact}
          onChange={(event) =>
            setSheet({
              ...sheet,
              identity: { ...sheet.identity, anomalyContact: event.target.value },
            })
          }
        />
        <TextareaField
          id="triangle-agency-contact"
          label="Como a Agência encontrou o Agente?"
          value={sheet.identity.agencyContact}
          onChange={(event) =>
            setSheet({
              ...sheet,
              identity: { ...sheet.identity, agencyContact: event.target.value },
            })
          }
        />
        <TextareaField
          id="triangle-appearance"
          label="Aparência"
          value={sheet.identity.appearance}
          onChange={(event) =>
            setSheet({ ...sheet, identity: { ...sheet.identity, appearance: event.target.value } })
          }
        />
      </section>
      {questions.length ? (
        <div id="etapa-perguntas" className="scroll-mt-24">
          <CreationAnswersFields questions={questions} values={answers} onChange={setAnswers} />
        </div>
      ) : null}
      <PendingList
        title="Integração pendente"
        items={pending}
      />
      <div className="flex justify-end">
        <Button
          onClick={() => void submit()}
          loading={busy}
          disabled={
            busy || !name.trim() || issues.length > 0 || !answersComplete(questions, answers)
          }
        >
          Concluir integração
        </Button>
      </div>
    </div>
  );
}
