'use client';

import {
  AVATAR_ICONS,
  AVATAR_LABELS,
  MOTION_PREFERENCES,
  motionLabels,
  type AvatarPhoto,
  type Preferences,
} from '@codexveil/validation';
import { Avatar } from '@/components/ui/avatar';
import { AvatarIconArt } from '@/components/ui/avatar-icons';
import { useActionState } from 'react';
import { TextareaField, TextField } from '@/components/ui/field';
import { StickySaveBar } from '@/components/ui/sticky-save-bar';
import { SubmitButton } from '@/components/ui/submit-button';
import { idleFormState } from '@/lib/actions';
import { updateProfileAction } from './actions';

interface ProfileFormProps {
  initial: { displayName: string; bio: string; preferences: Preferences };
  /** Foto da conta Google, quando a pessoa entrou com o Google. */
  googlePhoto: AvatarPhoto | null;
}

const portraitOption =
  'flex min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-lg border border-line bg-raised p-2 text-center text-xs text-fg-secondary has-[:checked]:border-wine-300 has-[:checked]:bg-wine-900/60 has-[:checked]:text-fg has-[:checked]:ring-1 has-[:checked]:ring-wine-300 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-parchment-300';

export function ProfileForm({ initial, googlePhoto }: ProfileFormProps) {
  const [state, action] = useActionState(updateProfileAction, idleFormState);
  // Depois de um erro, o formulário volta com o que a pessoa escolheu, não com o que estava salvo.
  const motion = state.values?.motion || initial.preferences.motion;
  const avatar = state.values?.avatar ?? initial.preferences.avatar ?? '';
  return (
    <form action={action} noValidate className="flex flex-col gap-5">
      <TextField
        id="displayName"
        name="displayName"
        label="Nome de exibição"
        hint="Visível para quem participa das mesmas campanhas que você."
        maxLength={40}
        required
        defaultValue={state.values?.displayName ?? initial.displayName}
        error={state.fieldErrors?.displayName}
      />
      <TextareaField
        id="bio"
        name="bio"
        label="Sobre você"
        hint="Opcional. Ex.: estilo de jogo preferido, disponibilidade."
        maxLength={500}
        rows={3}
        defaultValue={state.values?.bio ?? initial.bio}
        error={state.fieldErrors?.bio}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-fg">Efeitos visuais</legend>
        <p className="text-xs text-fg-muted">
          Clima no mapa, faíscas ao subir de nível e animações da mesa. Se o seu aparelho estiver
          configurado para reduzir movimento, os efeitos ficam desligados de qualquer jeito.
        </p>
        <div className="flex flex-col">
          {MOTION_PREFERENCES.map((option) => (
            <label
              key={option}
              className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-fg-secondary"
            >
              <input
                type="radio"
                name="motion"
                value={option}
                defaultChecked={motion === option}
                className="accent-wine-400"
              />
              {motionLabels[option]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm font-medium text-fg">Retrato</legend>
        <p className="text-xs text-fg-muted">
          Aparece na mesa e no menu. Sem retrato, ficam as iniciais.
        </p>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-6">
          <label className={portraitOption}>
            <input
              type="radio"
              name="avatar"
              value=""
              defaultChecked={!avatar}
              className="sr-only"
            />
            <Avatar name={initial.displayName} size="lg" />
            Iniciais
          </label>
          {googlePhoto ? (
            <label className={portraitOption}>
              <input
                type="radio"
                name="avatar"
                value={googlePhoto}
                defaultChecked={avatar === googlePhoto}
                className="sr-only"
              />
              <Avatar name={initial.displayName} icon={googlePhoto} size="lg" />
              Foto do Google
            </label>
          ) : null}
          {AVATAR_ICONS.map((icon) => (
            <label key={icon} className={portraitOption}>
              <input
                type="radio"
                name="avatar"
                value={icon}
                defaultChecked={avatar === icon}
                className="sr-only"
              />
              <AvatarIconArt
                icon={icon}
                className="h-16 w-16 rounded-full brightness-150 contrast-110 ring-1 ring-parchment-400/50"
              />
              {AVATAR_LABELS[icon]}
            </label>
          ))}
        </div>
      </fieldset>
      <StickySaveBar
        hint={
          state.status === 'success' ? (
            <span role="status" className="text-verdigris-300">
              {state.message}
            </span>
          ) : state.status === 'error' ? (
            <span role="alert" className="text-danger">
              {state.message ?? 'Nada foi salvo. Corrija o campo marcado em vermelho.'}
            </span>
          ) : (
            'Salva o nome, o texto sobre você, os efeitos e o retrato.'
          )
        }
      >
        <SubmitButton pendingLabel="Salvando…">Salvar perfil</SubmitButton>
      </StickySaveBar>
    </form>
  );
}
