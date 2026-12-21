'use client';

import { Ear, MicOff, RotateCcw, Square } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useActiveCall } from '@/components/call/active-call';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { mediaErrorMessage } from '@/lib/call-errors';
import { cx } from '@/lib/cx';
import { VOICE_EFFECTS, startVoicePreview, type VoiceEffectId } from '@/lib/voice-effects';

/**
 * Efeitos de voz do mestre na call. Só a página da call de quem é mestre monta este cartão; os
 * jogadores ouvem a voz processada e não veem controle nenhum. Aparece mesmo com o microfone
 * bloqueado, dizendo o que falta.
 */
export function VoiceEffectsCard() {
  const audio = useActiveCall()?.audio;
  /** Voz em teste (só o mestre ouve); `null` = sem prévia. */
  const [trial, setTrial] = useState<VoiceEffectId | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const setPreviewing = audio?.setPreviewing;

  useEffect(() => {
    if (!trial || !setPreviewing) return;
    let stop: (() => void) | null = null;
    let cancelled = false;
    setPreviewing(true);
    startVoicePreview(trial)
      .then((end) => {
        if (cancelled) end();
        else stop = end;
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setProblem(mediaErrorMessage(error, 'microfone'));
        setTrial(null);
      });
    return () => {
      cancelled = true;
      stop?.();
      setPreviewing(false);
    };
  }, [trial, setPreviewing]);

  if (!audio) return null;
  const current = VOICE_EFFECTS.find((effect) => effect.id === audio.voiceEffect);
  const selected = trial ?? audio.voiceEffect;

  const choose = (id: VoiceEffectId) => {
    setProblem(null);
    if (trial) setTrial(id);
    else audio.setVoiceEffect(id);
  };

  return (
    <Card>
      <CardHeader
        title="Efeitos de voz"
        description="Só você, mestre, vê isto. Os jogadores apenas ouvem a voz mudada."
      />
      <div className="flex flex-col gap-3">
        {audio.micState === 'blocked' ? (
          <Alert tone="warning">
            {audio.micMessage ?? 'O navegador bloqueou o microfone.'} Você já pode escolher a voz: ela
            passa a valer quando o microfone ligar.
          </Alert>
        ) : audio.micState !== 'ok' && !trial ? (
          <p className="flex items-start gap-2 text-sm text-fg-muted">
            <MicOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            Seu microfone está desligado. A voz escolhida passa a valer quando você ligar.
          </p>
        ) : null}
        {problem ? <Alert tone="danger">{problem}</Alert> : null}

        <p className="text-sm text-fg" aria-live="polite">
          {trial ? 'Testando (só você ouve): ' : 'Os jogadores ouvem: '}
          <strong>{VOICE_EFFECTS.find((effect) => effect.id === selected)?.label}</strong>
        </p>

        <div role="group" aria-label="Escolher a voz" className="grid grid-cols-2 gap-2">
          {VOICE_EFFECTS.map((effect) => (
            <button
              key={effect.id}
              type="button"
              aria-pressed={selected === effect.id}
              onClick={() => choose(effect.id)}
              className={cx(
                'rounded-lg border px-2 py-1.5 text-left text-sm transition-colors focus-visible:outline-2',
                selected === effect.id
                  ? 'border-line-accent bg-surface-raised text-fg-accent'
                  : 'border-line text-fg hover:bg-surface-raised',
              )}
            >
              <span className="block">{effect.label}</span>
              <span className="block text-xs text-fg-muted">{effect.hint}</span>
            </button>
          ))}
        </div>

        {trial ? (
          <>
            <p className="text-xs text-fg-muted">
              Fale e ouça como fica; toque em outra voz para comparar. Seu microfone está mudo para os
              jogadores durante o teste. Use fone para não dar microfonia.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => {
                  audio.setVoiceEffect(trial);
                  setTrial(null);
                }}
              >
                Usar esta voz
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<Square className="h-4 w-4" />}
                onClick={() => setTrial(null)}
              >
                Parar o teste
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<Ear className="h-4 w-4" />}
              onClick={() => {
                setProblem(null);
                setTrial(audio.voiceEffect);
              }}
            >
              Ouvir antes de usar
            </Button>
            {current && current.id !== 'normal' ? (
              <Button
                size="sm"
                icon={<RotateCcw className="h-4 w-4" />}
                onClick={() => audio.setVoiceEffect('normal')}
              >
                Voltar à voz normal
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </Card>
  );
}
