'use client';

import type { SystemId } from '@codexveil/rpg-systems';
import { CircleCheck } from 'lucide-react';
import { useActionState, useState } from 'react';
import {
  CampaignRulesFields,
  type CampaignBookOption,
} from '@/components/campaigns/campaign-rules-fields';
import { QuestionsEditor } from '@/components/campaigns/questions-editor';
import type { SYSTEM_GUIDE } from '@/components/campaigns/system-guide';
import { CoverPicker } from '@/components/campaigns/cover-picker';
import { SystemSymbol } from '@/components/brand/symbol-svg';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { TextareaField, TextField } from '@/components/ui/field';
import { StickySaveBar } from '@/components/ui/sticky-save-bar';
import { SubmitButton } from '@/components/ui/submit-button';
import { idleFormState } from '@/lib/actions';
import { routes } from '@/lib/routes';
import { createCampaignAction } from '../actions';

interface SystemOption {
  id: string;
  name: string;
  guide: (typeof SYSTEM_GUIDE)[SystemId];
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
  const [switched, setSwitched] = useState(false);
  const system = systems.find((entry) => entry.id === systemId);
  return (
    // O React limpa o formulário depois do envio; com erro, isso apagaria a capa e as opções marcadas.
    <form
      action={action}
      onReset={(event) => event.preventDefault()}
      noValidate
      className="flex flex-col gap-6"
    >
      {state.message ? <Alert tone="danger">{state.message}</Alert> : null}
      <Card ornate>
        <CardHeader
          title="A campanha"
          description="Nome, capa e sistema. Tudo pode ser alterado depois, menos o sistema."
        />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-8">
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
            depois de criar. Nunca jogou? Comece por um dos marcados com “Pronto para jogar”.
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {systems.map((option) => {
              const chosen = systemId === option.id;
              return (
                <label
                  key={option.id}
                  className="flex cursor-pointer items-start gap-3 rounded-md border border-line p-3 transition-colors hover:border-line-strong hover:bg-hover has-checked:border-wine-400 has-checked:bg-wine-900/40 has-checked:ring-1 has-checked:ring-wine-400 has-focus-visible:outline-2 has-focus-visible:outline-wine-400"
                >
                  <input
                    type="radio"
                    name="systemId"
                    value={option.id}
                    checked={chosen}
                    onChange={() => {
                      setSystemId(option.id);
                      setSwitched(true);
                    }}
                    className="sr-only"
                  />
                  <SystemSymbol systemId={option.id} className="h-11 w-11 shrink-0" />
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-medium text-fg">{option.name}</span>
                      {chosen ? (
                        <Badge
                          tone="brand"
                          icon={<CircleCheck className="h-3.5 w-3.5" aria-hidden="true" />}
                        >
                          Escolhido
                        </Badge>
                      ) : null}
                      <Badge tone={option.guide.ready ? 'success' : 'warning'}>
                        {option.guide.ready ? 'Pronto para jogar' : 'Precisa do livro'}
                      </Badge>
                    </span>
                    <span className="text-sm text-fg-secondary">{option.guide.forWhom}</span>
                    <span className="text-xs text-fg-muted">{option.guide.needs}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {state.fieldErrors?.systemId ? (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              {state.fieldErrors.systemId}
            </p>
          ) : null}
        </fieldset>
      </Card>
      <div className="flex flex-col gap-3">
        <p role="status" className="text-sm text-fg-secondary">
          {switched ? (
            <strong className="text-fg">
              Você escolheu {system?.name}: os campos abaixo mudaram e voltaram ao padrão dele.{' '}
            </strong>
          ) : null}
          Cada sistema tem as próprias regras. Aqui você define: {system?.guide.rules}. Se não
          souber, deixe como está; dá para mudar depois em Configurações.
        </p>
        <CampaignRulesFields
          key={systemId}
          systemId={systemId}
          errors={state.fieldErrors}
          books={books}
        />
      </div>
      <QuestionsEditor error={state.fieldErrors?.creationQuestions} />
      <StickySaveBar
        hint={
          state.fieldErrors ? (
            <span role="alert" className="text-danger">
              A campanha não foi criada. Confira os campos marcados em vermelho.
            </span>
          ) : name.trim() ? (
            `Criar “${name.trim()}” em ${system?.name}.`
          ) : (
            'Dê um nome à campanha para poder criar.'
          )
        }
      >
        <ButtonLink href={routes.campaigns} variant="ghost">
          Cancelar
        </ButtonLink>
        <SubmitButton pendingLabel="Criando…" disabled={!name.trim()}>
          Criar campanha
        </SubmitButton>
      </StickySaveBar>
    </form>
  );
}
