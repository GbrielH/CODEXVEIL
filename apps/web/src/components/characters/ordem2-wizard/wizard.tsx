'use client';

import {
  createDefaultOrdem2Sheet,
  ORDEM2_GUIDE,
  ORDEM2_TERMS,
  ordem2CreationIssues,
  ordem2VitalsAreDefaults,
  type Ordem2Setting,
  type Ordem2Sheet,
} from '@codexveil/rpg-systems/ordem2';
import { pendingItems } from '@codexveil/rpg-systems';
import type { Route } from 'next';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { createOrdem2CharacterAction } from '@/app/(app)/personagens/actions-ordem2';
import {
  CreationAnswersFields,
  answersComplete,
  answersFor,
} from '@/components/characters/creation-answers';
import {
  Ordem2GearEditor,
  Ordem2IdentityEditor,
  Ordem2RelationsEditor,
  Ordem2StatsEditor,
} from '@/components/sheets/ordem2/editor';
import { CreationMap } from '@/components/characters/creation-map';
import { PendingList } from '@/components/characters/pending-list';
import { Ordem2Example } from '@/components/sheets/ordem2/example';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { CheckboxField, TextareaField, TextField } from '@/components/ui/field';
import { characterPath } from '@/lib/routes';

interface CampaignInfo {
  id: string;
  name: string;
  setting: Ordem2Setting;
  questions: readonly string[];
}

/**
 * Criação de agente do Ordem Paranormal 2. O playtest não traz regras de criação (só personagens
 * prontos): o jogador copia a ficha pronta que escolheu ou monta uma com o mestre.
 */
export function Ordem2CreationWizard({ campaign }: { campaign: CampaignInfo | null }) {
  const router = useRouter();
  const query = useSearchParams();
  const npcCampaignId = query.get('npc');
  const [name, setName] = useState('');
  const [sheet, setSheet] = useState<Ordem2Sheet>(() =>
    createDefaultOrdem2Sheet(campaign?.setting ?? 'moderno'),
  );
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const questions = campaign?.questions ?? [];
  const [vitalsConfirmed, setVitalsConfirmed] = useState(false);
  const issues = ordem2CreationIssues(sheet, { vitalsConfirmed });

  const pending = pendingItems('ordem2', {
    issues,
    nameMissing: !name.trim() && 'Dê um nome ao agente.',
    answersMissing: !answersComplete(questions, answers),
  });

  const submit = async () => {
    setBusy(true);
    setError(null);
    const result = await createOrdem2CharacterAction({
      npcCampaignId,
      npcKind: query.get('tipo') === 'inimigo' ? 'monster' : 'npc',
      campaignId: campaign?.id ?? null,
      name,
      sheet,
      answers: answersFor(questions, answers),
      vitalsConfirmed,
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
        <p className="eyebrow">Ordo Realitas</p>
        <h2 className="mt-1 text-2xl">Ficha do agente</h2>
        <p className="mt-2 text-sm text-fg-muted">
          O playtest traz personagens prontos: copie aqui a ficha escolhida (perfil, vocação, dados
          de atributos e perícias, PV, PD, habilidades e equipamento) ou monte uma com o mestre.
        </p>
        <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-fg-muted">
          {ORDEM2_GUIDE.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <details className="mt-3 rounded-lg border border-line bg-raised/40 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Como funcionam os dados e o dano</summary>
          <ul className="mt-2 space-y-1.5 text-fg-muted">
            {Object.values(ORDEM2_TERMS).map((term) => (
              <li key={term}>{term}</li>
            ))}
          </ul>
        </details>
      </header>
      <Ordem2Example />
      <CreationMap
        pending={pending}
        steps={[
          { label: 'Quem é o agente', ids: ['nome', 'identidade'] },
          { label: 'Atributos, perícias, PV e PD', ids: ['numeros', 'vitais'] },
          { label: 'Equipamento', ids: ['equipamento'] },
          { label: 'Relações e histórico', ids: ['relacoes', 'perguntas'] },
        ]}
      />
      <div id="etapa-nome" className="flex scroll-mt-24 flex-col gap-3">
        <h3 className="font-display text-xl">1. Quem é o agente</h3>
        <TextField
          id="ordem2-name"
          label="Nome"
          required
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <div id="etapa-identidade" className="scroll-mt-24">
        <Ordem2IdentityEditor sheet={sheet} onChange={setSheet} lockSetting={Boolean(campaign)} />
      </div>
      <div id="etapa-numeros" className="scroll-mt-24 border-t border-line pt-5">
        <h3 className="font-display text-xl">2. Atributos, perícias, PV e PD</h3>
        <p className="text-sm text-fg-muted">
          PV são os pontos de vida; PD, os de determinação. Cada atributo e perícia é um dado: quanto
          maior o dado, melhor o agente é naquilo.
        </p>
      </div>
      <div id="etapa-vitais" className="scroll-mt-24 empty:hidden">
        {ordem2VitalsAreDefaults(sheet) ? (
          <Alert tone="warning" title="PV e PD ainda são os valores iniciais (20 e 12)">
            <p>
              O playtest não traz regra para calcular PV e PD: copie os números da ficha pronta
              escolhida (ou combine com o mestre).
            </p>
            <CheckboxField
              id="ordem2-vitals-confirmed"
              className="mt-2"
              label="A ficha pronta tem mesmo PV 20 e PD 12"
              checked={vitalsConfirmed}
              onChange={(event) => setVitalsConfirmed(event.target.checked)}
            />
          </Alert>
        ) : null}
      </div>
      <Ordem2StatsEditor sheet={sheet} onChange={setSheet} />
      <div id="etapa-equipamento" className="scroll-mt-24 border-t border-line pt-5">
        <h3 className="font-display text-xl">3. Equipamento</h3>
        <p className="text-sm text-fg-muted">Habilidades, armas e itens que o agente carrega.</p>
      </div>
      <Ordem2GearEditor sheet={sheet} onChange={setSheet} />
      <section
        id="etapa-relacoes"
        className="flex scroll-mt-24 flex-col gap-3 border-t border-line pt-5"
      >
        <h3 className="font-display text-xl">4. Relações e histórico</h3>
        <Ordem2RelationsEditor sheet={sheet} onChange={setSheet} />
      </section>
      <TextareaField
        id="ordem2-history"
        label="Histórico"
        rows={5}
        maxLength={12000}
        value={sheet.identity.history}
        onChange={(event) =>
          setSheet({ ...sheet, identity: { ...sheet.identity, history: event.target.value } })
        }
      />
      {questions.length ? (
        <div id="etapa-perguntas" className="scroll-mt-24">
          <CreationAnswersFields questions={questions} values={answers} onChange={setAnswers} />
        </div>
      ) : null}
      <PendingList
        title="Falta pouco"
        items={pending}
      />
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex justify-end">
        <Button
          onClick={() => void submit()}
          loading={busy}
          disabled={
            busy || !name.trim() || issues.length > 0 || !answersComplete(questions, answers)
          }
        >
          Criar agente
        </Button>
      </div>
    </div>
  );
}
