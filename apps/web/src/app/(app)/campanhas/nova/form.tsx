'use client';

import { useActionState, useState } from 'react';
import {
  CampaignRulesFields,
  type CampaignBookOption,
} from '@/components/campaigns/campaign-rules-fields';
import { QuestionsEditor } from '@/components/campaigns/questions-editor';
import { CoverPicker } from '@/components/campaigns/cover-picker';
import { SystemSymbol } from '@/components/brand/symbol-svg';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { TextareaField, TextField } from '@/components/ui/field';
import { SubmitButton } from '@/components/ui/submit-button';
import { idleFormState } from '@/lib/actions';
import { routes } from '@/lib/routes';
import { createCampaignAction } from '../actions';

interface SystemOption {
  id: string;
  name: string;
  description: string;
}

export function CreateCampaignForm({
  systems,
  books,
}: {
  systems: SystemOption[];
  books: CampaignBookOption[];
}) {
  const [state, action] = useActionState(createCampaignAction, idleFormState);
  const [systemId, setSystemId] = useState(state.values?.systemId ?? systems[0]?.id ?? 'dnd5e');
  const [name, setName] = useState(state.values?.name ?? '');
  return (
    <form action={action} noValidate className="flex flex-col gap-6">
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <Card ornate>
        <CardHeader
          title="A campanha"
          description="Nome, capa e sistema. Tudo pode ser alterado depois, menos o sistema."
        />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-8">
          <CoverPicker name={name} systemId={systemId} />
          <div className="flex flex-col gap-5">
            <TextField
              id="name"
              name="name"
              label="Nome da campanha"
              maxLength={80}
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
              error={state.fieldErrors?.name}
            />
            <TextareaField
              id="description"
              name="description"
              label="Descrição"
              hint="Opcional. Visível para todos os participantes."
              maxLength={2000}
              rows={6}
              defaultValue={state.values?.description}
              error={state.fieldErrors?.description}
            />
          </div>
        </div>
        <fieldset className="mt-6">
          <legend className="text-sm font-medium text-fg">Sistema de RPG</legend>
          <p className="mt-1 mb-3 text-xs text-fg-muted">
            O jogo que a mesa vai usar. Ele define as fichas e as regras e não pode ser trocado
            depois.
          </p>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {systems.map((system) => (
              <label
                key={system.id}
                className="flex cursor-pointer items-center gap-3 rounded-md border border-line p-3 transition-colors hover:border-line-strong hover:bg-hover has-checked:border-wine-400 has-checked:bg-wine-900/30 has-focus-visible:outline-2 has-focus-visible:outline-wine-400"
              >
                <input
                  type="radio"
                  name="systemId"
                  value={system.id}
                  checked={systemId === system.id}
                  onChange={() => setSystemId(system.id)}
                  className="sr-only"
                />
                <SystemSymbol systemId={system.id} className="h-11 w-11" />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-fg">{system.name}</span>
                  <span className="block text-xs text-fg-muted">{system.description}</span>
                </span>
              </label>
            ))}
          </div>
          {state.fieldErrors?.systemId ? (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              {state.fieldErrors.systemId}
            </p>
          ) : null}
        </fieldset>
      </Card>
      <CampaignRulesFields systemId={systemId} errors={state.fieldErrors} books={books} />
      <QuestionsEditor error={state.fieldErrors?.creationQuestions} />
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-5 sm:flex-row sm:justify-end">
        <ButtonLink href={routes.campaigns} variant="ghost">
          Cancelar
        </ButtonLink>
        <SubmitButton pendingLabel="Criando…">Criar campanha</SubmitButton>
      </div>
    </form>
  );
}
