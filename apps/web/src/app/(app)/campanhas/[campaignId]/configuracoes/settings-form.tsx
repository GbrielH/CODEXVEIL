'use client';

import { useActionState } from 'react';
import {
  CampaignRulesFields,
  type CampaignBookOption,
} from '@/components/campaigns/campaign-rules-fields';
import { QuestionsEditor } from '@/components/campaigns/questions-editor';
import { Alert } from '@/components/ui/alert';
import { CheckboxField, TextareaField, TextField } from '@/components/ui/field';
import { StickySaveBar } from '@/components/ui/sticky-save-bar';
import { SubmitButton } from '@/components/ui/submit-button';
import type { FormState } from '@/lib/actions';
import { updateCampaignAction } from '../../actions';

interface SettingsFormProps {
  campaignId: string;
  systemId: string;
  disabled: boolean;
  books: CampaignBookOption[];
  initial: {
    name: string;
    description: string;
    partySheetsVisible: boolean;
    playersCanEditSheets: boolean;
    characterRules: unknown;
    creationQuestions: string[];
  };
}

export function CampaignSettingsForm({
  campaignId,
  systemId,
  disabled,
  books,
  initial,
}: SettingsFormProps) {
  const [state, action] = useActionState<FormState, FormData>(
    updateCampaignAction.bind(null, campaignId),
    {
      status: 'idle',
    },
  );

  return (
    // O React limpa o formulário depois do envio; com erro, as opções marcadas voltariam atrás.
    <form
      action={action}
      onReset={(event) => event.preventDefault()}
      noValidate
      className="flex flex-col gap-5"
    >
      <fieldset disabled={disabled} className="flex flex-col gap-5 disabled:opacity-70">
        <input type="hidden" name="systemId" value={systemId} />
        <TextField
          id="name"
          name="name"
          label="Nome da campanha"
          maxLength={80}
          required
          defaultValue={state.values?.name ?? initial.name}
          error={state.fieldErrors?.name}
        />
        <TextareaField
          id="description"
          name="description"
          label="Descrição"
          maxLength={2000}
          rows={5}
          defaultValue={state.values?.description ?? initial.description}
          error={state.fieldErrors?.description}
        />
        <CheckboxField
          id="partySheetsVisible"
          name="partySheetsVisible"
          label="Jogadores podem consultar as fichas uns dos outros"
          description="Somente leitura. Mestres sempre veem todas as fichas da campanha."
          defaultChecked={initial.partySheetsVisible}
        />
        <CheckboxField
          id="playersCanEditSheets"
          name="playersCanEditSheets"
          label="Jogadores podem editar a própria ficha"
          description="Desmarcado, só mestres alteram atributos, perícias e dados básicos. Vida, recursos e inventário continuam editáveis pelo jogador."
          defaultChecked={initial.playersCanEditSheets}
        />
        <CampaignRulesFields
          systemId={systemId}
          initial={initial.characterRules}
          errors={state.fieldErrors}
          books={books}
        />
        <QuestionsEditor
          bare
          initial={initial.creationQuestions}
          error={state.fieldErrors?.creationQuestions}
        />
      </fieldset>
      {state.message ? (
        <Alert tone={state.status === 'success' ? 'success' : 'danger'}>{state.message}</Alert>
      ) : null}
      {disabled ? null : (
        <StickySaveBar
          hint={
            state.fieldErrors ? (
              <span role="alert" className="text-danger">
                Nada foi salvo. Confira os campos marcados em vermelho.
              </span>
            ) : (
              'Salva só este quadro: nome, descrição, fichas, regras, livros e perguntas.'
            )
          }
        >
          <SubmitButton pendingLabel="Salvando…">Salvar dados e regras</SubmitButton>
        </StickySaveBar>
      )}
    </form>
  );
}
